#!/usr/bin/env python3
"""Extract real Anyangcheon & Haguicheon centerlines from Overture Maps 2026-11-18.0."""
import json
import math
import duckdb

CLIP_MIN_LAT, CLIP_MAX_LAT = 37.350, 37.450
CLIP_MIN_LNG, CLIP_MAX_LNG = 126.875, 126.995
METERS_PER_LAT = 111_132.0
METERS_PER_LNG = 88_650.0


def dist_m(a, b):
    return math.hypot((a[0] - b[0]) * METERS_PER_LAT, (a[1] - b[1]) * METERS_PER_LNG)


def point_to_seg_m(p, a, b):
    py, px = p[0] * METERS_PER_LAT, p[1] * METERS_PER_LNG
    ay, ax = a[0] * METERS_PER_LAT, a[1] * METERS_PER_LNG
    by, bx = b[0] * METERS_PER_LAT, b[1] * METERS_PER_LNG
    dy, dx = by - ay, bx - ax
    denom = dy * dy + dx * dx
    if denom == 0:
        return math.hypot(py - ay, px - ax)
    t = max(0.0, min(1.0, ((py - ay) * dy + (px - ax) * dx) / denom))
    return math.hypot(py - (ay + t * dy), px - (ax + t * dx))


def rdp(pts, eps_m=25.0):
    if len(pts) <= 2:
        return pts
    max_d, idx = -1.0, 0
    for i in range(1, len(pts) - 1):
        d = point_to_seg_m(pts[i], pts[0], pts[-1])
        if d > max_d:
            max_d, idx = d, i
    if max_d > eps_m:
        return rdp(pts[: idx + 1], eps_m)[:-1] + rdp(pts[idx:], eps_m)
    return [pts[0], pts[-1]]


def clip_line(coords):
    chunks = []
    cur = []
    for c in coords:
        lat, lng = c[1], c[0]
        if CLIP_MIN_LAT <= lat <= CLIP_MAX_LAT and CLIP_MIN_LNG <= lng <= CLIP_MAX_LNG:
            cur.append([lat, lng])
        else:
            if len(cur) >= 2:
                chunks.append(cur)
            cur = []
    if len(cur) >= 2:
        chunks.append(cur)
    return chunks


def polyline_len_m(pts):
    return sum(dist_m(pts[i], pts[i + 1]) for i in range(len(pts) - 1))


def main():
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2';")
    rows = con.execute("""
        SELECT names.primary AS name, subtype, class, ST_AsGeoJSON(geometry) AS gj
        FROM read_parquet('s3://overturemaps-us-west-2/release/2026-11-18.0/theme=base/type=water/*', filename=true, hive_partitioning=1)
        WHERE bbox.xmin <= 127.00 AND bbox.xmax >= 126.86 AND bbox.ymin <= 37.46 AND bbox.ymax >= 37.35
          AND names.primary IN ('안양천', '학의천')
    """).fetchall()

    print(f"Fetched {len(rows)} rows")
    lines = []
    for name, subtype, cls, gj in rows:
        geom = json.loads(gj)
        gtype = geom.get("type")
        print(f"  {name} ({subtype}/{cls}) {gtype}")
        if gtype == "LineString":
            for ch in clip_line(geom["coordinates"]):
                simp = [[round(p[0], 5), round(p[1], 5)] for p in rdp(ch, 25.0)]
                if len(simp) >= 2:
                    length = polyline_len_m(simp)
                    print(f"    -> chunk {len(simp)} pts, {length:.0f}m, start={simp[0]}, end={simp[-1]}")
                    lines.append((name, length, simp))
        elif gtype == "MultiLineString":
            for part in geom["coordinates"]:
                for ch in clip_line(part):
                    simp = [[round(p[0], 5), round(p[1], 5)] for p in rdp(ch, 25.0)]
                    if len(simp) >= 2:
                        length = polyline_len_m(simp)
                        print(f"    -> multi chunk {len(simp)} pts, {length:.0f}m")
                        lines.append((name, length, simp))

    total_m = sum(x[1] for x in lines)
    print(f"\nTotal extracted river length: {total_m:.0f}m across {len(lines)} chunks")
    print("ANYANG_ECO_SPINE_JSON:")
    print(json.dumps([{"name": n, "pts": p} for n, _, p in lines], ensure_ascii=False))


if __name__ == "__main__":
    main()
