#!/usr/bin/env python3
"""Extract 수도권 4호선 (과천선) Anyang centerline from Overture Maps 2026-11-18.0."""
import json
import math
import duckdb

STATIONS = [
    ("금정역", 37.37156, 126.94383),
    ("범계역", 37.38982, 126.95070),
    ("평촌역", 37.39427, 126.96387),
    ("인덕원역", 37.40163, 126.97697),
]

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


def min_dist_to_polyline(p, line):
    return min(point_to_seg_m(p, line[i], line[i + 1]) for i in range(len(line) - 1))


def simplify_rdp(pts, eps_m=15.0):
    if len(pts) <= 2:
        return pts
    max_d = -1.0
    idx = 0
    for i in range(1, len(pts) - 1):
        d = point_to_seg_m(pts[i], pts[0], pts[-1])
        if d > max_d:
            max_d = d
            idx = i
    if max_d > eps_m:
        left = simplify_rdp(pts[: idx + 1], eps_m)
        right = simplify_rdp(pts[idx:], eps_m)
        return left[:-1] + right
    return [pts[0], pts[-1]]


def main():
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2';")
    rows = con.execute("""
        SELECT names.primary AS name, class, ST_AsGeoJSON(geometry) AS gj
        FROM read_parquet('s3://overturemaps-us-west-2/release/2026-11-18.0/theme=transportation/type=segment/*', filename=true, hive_partitioning=1)
        WHERE bbox.xmin <= 126.995 AND bbox.xmax >= 126.935 AND bbox.ymin <= 37.415 AND bbox.ymax >= 37.365
          AND subtype = 'rail'
          AND (names.primary IN ('4호선', '과천선') OR class = 'subway')
    """).fetchall()

    print(f"Fetched {len(rows)} candidate segments")
    candidates = []
    for name, cls, gj in rows:
        geom = json.loads(gj)
        coords = geom.get("coordinates", [])
        if geom.get("type") == "LineString" and coords:
            pts = [[c[1], c[0]] for c in coords]  # [lat, lng]
            # Clip strictly to Anyang-Gwacheon border box around Geumjeong..Indeogwon..south Gwacheon
            clipped = [p for p in pts if 37.3705 <= p[0] <= 37.4120 and 126.9420 <= p[1] <= 126.9860]
            if len(clipped) >= 2:
                # Orient south-west -> north-east (from Geumjeong to Indeogwon/Gwacheon)
                if clipped[0][0] + clipped[0][1] > clipped[-1][0] + clipped[-1][1]:
                    clipped.reverse()
                span = dist_m(clipped[0], clipped[-1])
                print(f"  - name={name!r} class={cls!r} total={len(pts)} clipped={len(clipped)} span={span:.0f}m start={clipped[0]} end={clipped[-1]}")
                candidates.append((name, cls, span, clipped))

    if not candidates:
        raise RuntimeError("No Line 4 segments found in clipped bbox")

    # Prefer the longest segment covering Geumjeong->Indeogwon (usually '과천선' or '4호선')
    best_name, best_cls, best_span, best_pts = max(candidates, key=lambda x: x[2])
    print(f"\nSelected base: name={best_name!r} class={best_cls!r} span={best_span:.0f}m pts={len(best_pts)}")

    # Check distance from each station
    for st_name, lat, lng in STATIONS:
        d = min_dist_to_polyline((lat, lng), best_pts)
        print(f"  station {st_name}: min_dist={d:.1f}m")
        if d > 120:
            print(f"  WARNING: {st_name} is {d:.1f}m away from base segment")

    # Ensure it covers all 4 stations; if needed inspect all candidates
    simplified = simplify_rdp(best_pts, eps_m=18.0)
    rounded = [[round(p[0], 5), round(p[1], 5)] for p in simplified]
    print(f"\nSimplified to {len(rounded)} vertices:")
    for st_name, lat, lng in STATIONS:
        d = min_dist_to_polyline((lat, lng), rounded)
        print(f"  after simplify {st_name}: min_dist={d:.1f}m")
        assert d <= 120, f"{st_name} too far from Line 4 track: {d:.1f}m"

    print("\nLINE4_TRACK_JSON:")
    print(json.dumps(rounded, ensure_ascii=False))


if __name__ == "__main__":
    main()
