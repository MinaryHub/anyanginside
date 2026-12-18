#!/usr/bin/env python3
"""
안양시 행정경계 및 31개 행정동(만안구 14 + 동안구 17) 경계를
통계청 SGIS 행정동 경계(vuski/admdongkor)에서 내려받아 TypeScript 모듈로 굳힌다.

실행:
  /tmp/duckdb-venv/bin/python scripts/fetch-boundaries.py
"""
from __future__ import annotations

import json
import urllib.request
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
ADMDONG_URL = (
    "https://raw.githubusercontent.com/vuski/admdongkor/master/"
    "ver20261001/HangJeongDong_ver20261001.geojson"
)
UA = "anyanginside/1.0 (https://anyanginside.minary.studio)"

# 2024~2026년 안양시 행정동 명칭 개편 매핑 (구 명칭 -> 최신 공식 명칭)
RENAME_MAP = {
    "석수3동": "충훈동",
    "관양1동": "관양동",
    "관양2동": "인덕원동",
    "박달1동": "박달동",
    "박달2동": "호현동",
    "안양8동": "명학동",
    "안양9동": "병목안동",
}

EXPECTED_DONGS = [
    # 만안구 14개동
    "안양1동", "안양2동", "안양3동", "안양4동", "안양5동", "안양6동", "안양7동",
    "명학동", "병목안동", "석수1동", "석수2동", "충훈동", "박달동", "호현동",
    # 동안구 17개동
    "비산1동", "비산2동", "비산3동", "부흥동", "달안동",
    "관양동", "인덕원동", "부림동",
    "평촌동", "평안동", "귀인동",
    "호계1동", "호계2동", "호계3동", "범계동", "신촌동", "갈산동",
]


def fetch_json(url: str) -> object:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=45) as resp:
        return json.loads(resp.read().decode("utf-8"))


def ring_area_lnglat(ring: list[list[float]]) -> float:
    a = 0.0
    for i in range(len(ring)):
        x1, y1 = ring[i][0], ring[i][1]
        x2, y2 = ring[(i + 1) % len(ring)][0], ring[(i + 1) % len(ring)][1]
        a += x1 * y2 - x2 * y1
    return abs(a * 0.5)


def outer_ring_latlng(geom_json: str) -> list[list[float]]:
    g = json.loads(geom_json)
    gtype = g["type"]
    if gtype == "Polygon":
        coords = g["coordinates"][0]
    elif gtype == "MultiPolygon":
        coords = max((p[0] for p in g["coordinates"]), key=ring_area_lnglat)
    else:
        raise ValueError(f"Unsupported geometry type: {gtype}")

    pts = [[round(float(lat), 6), round(float(lng), 6)] for lng, lat in coords]
    if len(pts) >= 2 and pts[0] == pts[-1]:
        pts.pop()
    return pts


def main() -> None:
    print("1. SGIS HangJeongDong_ver20261001.geojson 다운로드 중...")
    fc = fetch_json(ADMDONG_URL)
    assert isinstance(fc, dict)
    features = [
        f
        for f in fc["features"]
        if str(f.get("properties", {}).get("sgg", "")) in ("41171", "41173")
    ]
    print(f"  안양시(41171 만안구 + 41173 동안구) 피처 {len(features)}개 발견")
    if len(features) != 31:
        names = [f["properties"].get("adm_nm") for f in features]
        raise RuntimeError(f"31개 행정동이 아닙니다: {len(features)} — {names}")

    con = duckdb.connect()
    con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy=true;")

    dong_rings: dict[str, list[list[float]]] = {}
    adm_codes: list[str] = []
    geom_sql_parts: list[str] = []

    for f in features:
        props = f["properties"]
        sgg = str(props.get("sgg", ""))
        raw_name = str(props["adm_nm"]).split()[-1]
        short_name = RENAME_MAP.get(raw_name, raw_name)
        adm_codes.append(f"{short_name}({props.get('adm_cd2', '')})")
        g_str = json.dumps(f["geometry"])
        simp_json = con.execute(
            "SELECT ST_AsGeoJSON(ST_SimplifyPreserveTopology(ST_GeomFromGeoJSON(?), 0.00025))",
            [g_str],
        ).fetchone()[0]
        dong_rings[short_name] = outer_ring_latlng(simp_json)
        escaped = g_str.replace("'", "''")
        geom_sql_parts.append(f"SELECT ST_GeomFromGeoJSON('{escaped}') AS g")

    missing = [n for n in EXPECTED_DONGS if n not in dong_rings]
    extra = [n for n in dong_rings if n not in EXPECTED_DONGS]
    if missing or extra:
        raise RuntimeError(f"행정동 불일치 — 누락: {missing}, 초과: {extra}")

    # Union all 31 dong polygons to produce a topologically consistent city ring
    union_sql = " UNION ALL ".join(geom_sql_parts)
    city_json = con.execute(
        f"""
        SELECT ST_AsGeoJSON(
          ST_SimplifyPreserveTopology(
            ST_Buffer(ST_Union_Agg(g), 0.00001),
            0.00025
          )
        )
        FROM ({union_sql}) t
        """
    ).fetchone()[0]
    city_ring = outer_ring_latlng(city_json)

    # Compute exact bbox
    lats = [p[0] for p in city_ring]
    lngs = [p[1] for p in city_ring]
    min_lat, max_lat = min(lats), max(lats)
    min_lng, max_lng = min(lngs), max(lngs)

    # Write src/lib/anyang-boundary.ts
    city_lines = ",\n".join(f"  [{lat}, {lng}]" for lat, lng in city_ring)
    (ROOT / "src/lib/anyang-boundary.ts").write_text(
        f"""/**
 * 안양시 행정경계 폴리곤 ([위도, 경도]).
 *
 * 출처: 통계청 SGIS 행정동 경계 (vuski/admdongkor HangJeongDong_ver20261001.geojson)
 * 만안구(41171, 14개동) + 동안구(41173, 17개동) = 31개 행정동 통합 경계.
 * 꼭짓점 {len(city_ring)}개.
 *
 * 생성: /tmp/duckdb-venv/bin/python scripts/fetch-boundaries.py
 */
export const ANYANG_BOUNDARY: [number, number][] = [
{city_lines}
];
""",
        encoding="utf-8",
    )

    # Write src/lib/dong-boundaries.ts preserving canonical gu order
    dong_entries = []
    for name in EXPECTED_DONGS:
        pts_str = ",".join(f"[{lat},{lng}]" for lat, lng in dong_rings[name])
        dong_entries.append(f'  "{name}": [{pts_str}]')
    dong_body = ",\n".join(dong_entries)
    (ROOT / "src/lib/dong-boundaries.ts").write_text(
        f"""/**
 * 안양시 31개 행정동 경계 폴리곤 ([위도, 경도]).
 *
 * 출처: 통계청 SGIS 행정동 경계 (vuski/admdongkor HangJeongDong_ver20261001.geojson)
 * 2024~2026년 행정동 명칭 개편(충훈동·관양동·인덕원동·박달동·호현동·명학동·병목안동) 반영.
 *
 * 생성: /tmp/duckdb-venv/bin/python scripts/fetch-boundaries.py
 */
export const DONG_BOUNDARIES: Record<string, [number, number][]> = {{
{dong_body}
}};
""",
        encoding="utf-8",
    )

    print(f"✓ src/lib/anyang-boundary.ts ({len(city_ring)}점)")
    print(f"✓ src/lib/dong-boundaries.ts (31개동)")
    print(
        f"  실측 BBOX: minX={min_lng:.4f}, maxX={max_lng:.4f}, "
        f"minY={min_lat:.4f}, maxY={max_lat:.4f}"
    )
    print(
        f"  ±0.01° 여유 BBOX: minX={min_lng - 0.01:.3f}, maxX={max_lng + 0.01:.3f}, "
        f"minY={min_lat - 0.01:.3f}, maxY={max_lat + 0.01:.3f}"
    )


if __name__ == "__main__":
    main()
