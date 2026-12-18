#!/usr/bin/env node
/**
 * Build real Anyang bus routes & stops from OSM Overpass + existing Overture stops.
 * Outputs:
 *   - src/lib/anyangTransitData.ts
 *   - public/geo/anyang-bus-routes.json
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OVERPASS_URL = "https://overpass.openstreetmap.fr/api/interpreter";
const UA = "AnyangInside/1.0 (+https://github.com/knoxxr/anyanginside)";
const METERS_PER_LAT = 111_132;
const METERS_PER_LNG = 88_650;

// Clip bbox slightly outside Anyang so routes cross the border cleanly
const CLIP_BBOX = { minLat: 37.340, maxLat: 37.465, minLng: 126.850, maxLng: 127.002 };

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function loadAnyangBoundary() {
  const txt = fs.readFileSync(path.join(ROOT, "src/lib/anyang-boundary.ts"), "utf8");
  const m = txt.match(/ANYANG_BOUNDARY[^=]*=\s*(\[[\s\S]*?\]);/);
  if (!m) throw new Error("Failed to parse ANYANG_BOUNDARY");
  return JSON.parse(m[1].replace(/,\s*]/g, "]"));
}

function pointInRing(ring, lat, lng) {
  let inside = false;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [y1, x1] = ring[i];
    const [y2, x2] = ring[(i + 1) % n];
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) {
      inside = !inside;
    }
  }
  return inside;
}

function loadExistingOvertureStops() {
  const txt = fs.readFileSync(path.join(ROOT, "src/lib/anyangTransitData.ts"), "utf8");
  const m = txt.match(/ANYANG_BUS_STOPS[^=]*=\s*(\[[\s\S]*?\]);/);
  if (!m) return [];
  try {
    return JSON.parse(m[1]);
  } catch {
    return [];
  }
}

async function overpassQuery(query, label) {
  console.log(`[overpass] fetching ${label}...`);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(OVERPASS_URL, {
        method: "POST",
        headers: {
          "User-Agent": UA,
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          Accept: "application/json",
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}: ${body.slice(0, 160)}`);
      }
      const json = await res.json();
      console.log(`[overpass] ${label}: ${json.elements?.length ?? 0} elements`);
      return json.elements ?? [];
    } catch (err) {
      console.warn(`[overpass] ${label} attempt ${attempt} failed:`, err.message);
      if (attempt < 3) await sleep(3500 * attempt);
      else throw err;
    }
  }
}

function distM(a, b) {
  return Math.hypot((a[0] - b[0]) * METERS_PER_LAT, (a[1] - b[1]) * METERS_PER_LNG);
}

function pointToSegM(p, a, b) {
  const py = p[0] * METERS_PER_LAT;
  const px = p[1] * METERS_PER_LNG;
  const ay = a[0] * METERS_PER_LAT;
  const ax = a[1] * METERS_PER_LNG;
  const by = b[0] * METERS_PER_LAT;
  const bx = b[1] * METERS_PER_LNG;
  const dy = by - ay;
  const dx = bx - ax;
  const denom = dy * dy + dx * dx;
  if (denom === 0) return Math.hypot(py - ay, px - ax);
  const t = Math.max(0, Math.min(1, ((py - ay) * dy + (px - ax) * dx) / denom));
  return Math.hypot(py - (ay + t * dy), px - (ax + t * dx));
}

function rdp(pts, epsM = 12) {
  if (pts.length <= 2) return pts;
  let maxD = -1;
  let idx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = pointToSegM(pts[i], first, last);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > epsM) {
    const left = rdp(pts.slice(0, idx + 1), epsM);
    const right = rdp(pts.slice(idx), epsM);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

function inClipBox(lat, lng) {
  return (
    lat >= CLIP_BBOX.minLat &&
    lat <= CLIP_BBOX.maxLat &&
    lng >= CLIP_BBOX.minLng &&
    lng <= CLIP_BBOX.maxLng
  );
}

function classifyRoute(ref, name, network) {
  const combo = `${name ?? ""} ${network ?? ""}`;
  if (/공항|리무진|Airport/i.test(combo)) return "airport";
  if (/마을|Town/i.test(combo)) return "village";
  if (
    /직행|광역|급행|좌석|Express/i.test(combo) ||
    /^(M|G|P)\d/i.test(ref) ||
    /^[13489]\d{3}$/.test(ref)
  ) {
    return "express";
  }
  return "city";
}

function normalizeRef(raw) {
  return String(raw ?? "").trim().replace(/\s+/g, "");
}

function routeDisplayName(ref, tags) {
  const r = normalizeRef(ref);
  return r || String(tags?.name ?? "").trim();
}

function buildRouteId(ref, network, name) {
  const r = normalizeRef(ref);
  // Distinguish same number operated by different cities only when clearly separate
  const combo = `${network ?? ""} ${name ?? ""}`;
  let prefix = "";
  if (/안양/.test(combo)) prefix = "";
  else if (/군포/.test(combo) && /^(1|2|3|5|7|9)$/.test(r)) prefix = "gunpo-";
  else if (/광명/.test(combo) && /^(1|2|3|11|12|17)$/.test(r)) prefix = "gm-";
  else if (/의왕/.test(combo) && /^(03|05|06)$/.test(r)) prefix = "uw-";
  return `osm-bus:${prefix}${r}`;
}

function mergeSegments(rawChunks) {
  const chunks = rawChunks.filter((c) => c.length >= 2);
  if (chunks.length <= 1) return chunks;
  const used = new Array(chunks.length).fill(false);
  const merged = [];

  for (let i = 0; i < chunks.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    let chain = chunks[i].slice();
    let grew = true;
    while (grew) {
      grew = false;
      const start = chain[0];
      const end = chain[chain.length - 1];
      let bestIdx = -1;
      let bestMode = "";
      let bestDist = 30; // meters
      for (let j = 0; j < chunks.length; j++) {
        if (used[j]) continue;
        const c = chunks[j];
        const cs = c[0];
        const ce = c[c.length - 1];
        const dEE = distM(end, cs);
        if (dEE < bestDist) {
          bestDist = dEE;
          bestIdx = j;
          bestMode = "end-start";
        }
        const dER = distM(end, ce);
        if (dER < bestDist) {
          bestDist = dER;
          bestIdx = j;
          bestMode = "end-end";
        }
        const dSE = distM(start, ce);
        if (dSE < bestDist) {
          bestDist = dSE;
          bestIdx = j;
          bestMode = "start-end";
        }
        const dSS = distM(start, cs);
        if (dSS < bestDist) {
          bestDist = dSS;
          bestIdx = j;
          bestMode = "start-start";
        }
      }
      if (bestIdx >= 0) {
        used[bestIdx] = true;
        const c = chunks[bestIdx];
        if (bestMode === "end-start") chain = chain.concat(c.slice(1));
        else if (bestMode === "end-end") chain = chain.concat(c.slice(0, -1).reverse());
        else if (bestMode === "start-end") chain = c.slice(0, -1).concat(chain);
        else chain = c.slice().reverse().slice(0, -1).concat(chain);
        grew = true;
      }
    }
    merged.push(chain);
  }
  return merged;
}

function dedupeChunks(chunks) {
  const seen = new Set();
  const out = [];
  for (const ch of chunks) {
    if (ch.length < 2) continue;
    const rounded = rdp(ch, 13).map(([la, ln]) => [
      Number(la.toFixed(5)),
      Number(ln.toFixed(5)),
    ]);
    if (rounded.length < 2) continue;
    // Signature for both directions to skip exact duplicates
    const sigPts = [
      rounded[0],
      rounded[Math.floor(rounded.length / 2)],
      rounded[rounded.length - 1],
    ];
    const sigF = sigPts.map(([a, b]) => `${a.toFixed(3)},${b.toFixed(3)}`).join("|");
    const sigR = sigPts.slice().reverse().map(([a, b]) => `${a.toFixed(3)},${b.toFixed(3)}`).join("|");
    if (seen.has(sigF) || seen.has(sigR)) continue;
    seen.add(sigF);
    seen.add(sigR);
    out.push(rounded);
  }
  return out;
}

function sortRouteNames(a, b) {
  const an = Number.parseFloat(a);
  const bn = Number.parseFloat(b);
  if (Number.isFinite(an) && Number.isFinite(bn) && an !== bn) return an - bn;
  return a.localeCompare(b, "ko");
}

async function main() {
  const boundary = loadAnyangBoundary();
  const existingStops = loadExistingOvertureStops();
  console.log(`Loaded boundary (${boundary.length} pts) and ${existingStops.length} existing Overture stops`);

  const routeQuery = `[out:json][timeout:45];relation["type"="route"]["route"="bus"](37.345,126.855,37.462,126.995);out body;>;out skel qt;`;
  const routeElements = await overpassQuery(routeQuery, "bus relations");

  await sleep(2500);

  const stopQuery = `[out:json][timeout:35];node["highway"="bus_stop"](37.345,126.855,37.462,126.995);out body;`;
  const stopElements = await overpassQuery(stopQuery, "bus stops");

  const nodes = new Map();
  const ways = new Map();
  const relations = [];
  for (const el of routeElements) {
    if (el.type === "node") nodes.set(el.id, [el.lat, el.lon]);
    else if (el.type === "way") ways.set(el.id, el.nodes ?? []);
    else if (el.type === "relation") relations.push(el);
  }

  // Group relations by routeId
  const routeMap = new Map();
  const nodeToRoutes = new Map(); // osm node id -> Set<routeName>

  for (const rel of relations) {
    const tags = rel.tags ?? {};
    const ref = normalizeRef(tags.ref);
    if (!ref) continue;
    const dispName = routeDisplayName(ref, tags);
    const id = buildRouteId(ref, tags.network, tags.name);
    const category = classifyRoute(ref, tags.name, tags.network);

    const wayChunks = [];
    const memberStopIds = [];
    for (const m of rel.members ?? []) {
      if (m.type === "node" && /stop|platform/i.test(m.role ?? "")) {
        memberStopIds.push(m.ref);
      } else if (m.type === "way") {
        const nds = ways.get(m.ref);
        if (!nds || nds.length < 2) continue;
        // Split way by CLIP_BBOX
        let cur = [];
        for (const nid of nds) {
          const coord = nodes.get(nid);
          if (coord && inClipBox(coord[0], coord[1])) {
            cur.push(coord);
          } else {
            if (cur.length >= 2) wayChunks.push(cur);
            cur = [];
          }
        }
        if (cur.length >= 2) wayChunks.push(cur);
      }
    }

    // Check if relation passes inside Anyang boundary
    let hitsAnyang = false;
    for (const ch of wayChunks) {
      for (const pt of ch) {
        if (pointInRing(boundary, pt[0], pt[1])) {
          hitsAnyang = true;
          break;
        }
      }
      if (hitsAnyang) break;
    }
    if (!hitsAnyang) continue;

    for (const sid of memberStopIds) {
      let set = nodeToRoutes.get(sid);
      if (!set) {
        set = new Set();
        nodeToRoutes.set(sid, set);
      }
      set.add(dispName);
    }

    const existing = routeMap.get(id);
    if (existing) {
      existing.rawChunks.push(...wayChunks);
      for (const sid of memberStopIds) existing.seqSet.add(String(sid));
      // Upgrade category only if more specific
      if (existing.category === "city" && category !== "city") existing.category = category;
    } else {
      routeMap.set(id, {
        id,
        name: dispName,
        category,
        rawChunks: wayChunks,
        seqSet: new Set(memberStopIds.map(String)),
        network: tags.network ?? "",
      });
    }
  }

  // Merge & simplify route segments
  const routesOut = {};
  const routeMetas = [];
  const routeBboxes = []; // for fast proximity matching with stops

  for (const r of routeMap.values()) {
    const merged = mergeSegments(r.rawChunks);
    const cleaned = dedupeChunks(merged);
    if (cleaned.length === 0) continue;

    routesOut[r.id] = cleaned;
    routeMetas.push({
      id: r.id,
      name: r.name,
      category: r.category,
      seq: [...r.seqSet].slice(0, 60),
    });

    let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
    for (const ch of cleaned) {
      for (const [la, ln] of ch) {
        if (la < minLat) minLat = la;
        if (la > maxLat) maxLat = la;
        if (ln < minLng) minLng = ln;
        if (ln > maxLng) maxLng = ln;
      }
    }
    routeBboxes.push({
      name: r.name,
      id: r.id,
      chunks: cleaned,
      minLat: minLat - 0.0006,
      maxLat: maxLat + 0.0006,
      minLng: minLng - 0.0007,
      maxLng: maxLng + 0.0007,
    });
  }

  // Sort route metas: village/city/express/airport or numeric
  routeMetas.sort((a, b) => sortRouteNames(a.name, b.name));

  // Build stops from OSM + fill gaps from Overture
  const stopsOut = [];
  const usedOsmIds = new Set();

  for (const el of stopElements) {
    if (el.type !== "node") continue;
    const lat = el.lat;
    const lng = el.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (!pointInRing(boundary, lat, lng)) continue;
    const tags = el.tags ?? {};
    const name = String(tags.name ?? tags["name:ko"] ?? "").trim();
    if (!name) continue;
    usedOsmIds.add(el.id);

    const ars = String(tags.ref ?? tags["ref:kr:gbis"] ?? "").trim();
    const rSet = new Set();
    const relSet = nodeToRoutes.get(el.id);
    if (relSet) {
      for (const rn of relSet) rSet.add(rn);
    }
    const routeRef = String(tags.route_ref ?? "").trim();
    if (routeRef) {
      for (const part of routeRef.split(/[;,/]/)) {
        const cleaned = normalizeRef(part);
        if (cleaned) rSet.add(cleaned);
      }
    }

    stopsOut.push({
      stationId: `osm:${el.id}`,
      name,
      ars,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      routes: [...rSet],
    });
  }

  // Add Overture stops that are >30m from any OSM stop
  let ovAdded = 0;
  for (const ov of existingStops) {
    if (!pointInRing(boundary, ov.lat, ov.lng)) continue;
    let close = false;
    for (const s of stopsOut) {
      if (Math.abs(s.lat - ov.lat) < 0.0004 && Math.abs(s.lng - ov.lng) < 0.0005) {
        if (distM([s.lat, s.lng], [ov.lat, ov.lng]) <= 30) {
          close = true;
          break;
        }
      }
    }
    if (!close) {
      stopsOut.push({
        stationId: ov.stationId,
        name: ov.name,
        ars: ov.ars ?? "",
        lat: Number(Number(ov.lat).toFixed(6)),
        lng: Number(Number(ov.lng).toFixed(6)),
        routes: Array.isArray(ov.routes) ? [...ov.routes] : [],
      });
      ovAdded++;
    }
  }

  // Proximity-match every stop to route polylines (<= 45m)
  let matchedStops = 0;
  for (const stop of stopsOut) {
    const rSet = new Set(stop.routes);
    for (const rb of routeBboxes) {
      if (
        stop.lat < rb.minLat ||
        stop.lat > rb.maxLat ||
        stop.lng < rb.minLng ||
        stop.lng > rb.maxLng
      ) {
        continue;
      }
      if (rSet.has(rb.name)) continue;
      let hit = false;
      for (const ch of rb.chunks) {
        for (let i = 0; i < ch.length - 1; i++) {
          if (pointToSegM([stop.lat, stop.lng], ch[i], ch[i + 1]) <= 45) {
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
      if (hit) rSet.add(rb.name);
    }
    stop.routes = [...rSet].sort(sortRouteNames);
    if (stop.routes.length > 0) matchedStops++;
  }

  // Write public/geo/anyang-bus-routes.json
  const routesPayload = {
    updatedAt: new Date().toISOString(),
    routeCount: routeMetas.length,
    routes: routesOut,
  };
  const routesJsonPath = path.join(ROOT, "public/geo/anyang-bus-routes.json");
  const routesJsonStr = JSON.stringify(routesPayload);
  fs.writeFileSync(routesJsonPath, routesJsonStr);

  // Write src/lib/anyangTransitData.ts
  const tsPath = path.join(ROOT, "src/lib/anyangTransitData.ts");
  const byCat = { city: 0, village: 0, express: 0, airport: 0 };
  for (const r of routeMetas) byCat[r.category]++;

  const tsContent = `/**
 * 안양시 정류소·노선 카탈로그 (OSM Overpass + Overture Maps 2026-11-18.0 실측).
 *
 * - 안양시 경계 통과 버스 노선 ${routeMetas.length}개 (시내 ${byCat.city} · 마을 ${byCat.village} · 광역/직행 ${byCat.express} · 공항 ${byCat.airport})
 * - 안양시 경계 내부 정류소 ${stopsOut.length}곳 (경유 노선 매칭 ${matchedStops}곳)
 * - GG_DATA_KEY / GBIS_SERVICE_KEY 설정 시 실시간 도착·위치 정보와 자동 병합된다.
 *
 * 생성: node scripts/build-anyang-transit-osm.mjs
 */

export type BusRouteCategory = "city" | "village" | "express" | "airport";

export interface AnyangBusRouteMeta {
  id: string;
  name: string;
  category: BusRouteCategory;
  seq: string[];
}

export interface AnyangBusStopStatic {
  stationId: string;
  name: string;
  ars: string;
  lat: number;
  lng: number;
  routes: string[];
}

export const ANYANG_BUS_ROUTES: readonly AnyangBusRouteMeta[] = ${JSON.stringify(routeMetas)};

export const ANYANG_BUS_STOPS: readonly AnyangBusStopStatic[] = ${JSON.stringify(stopsOut)};

export const ANYANG_BORDER_STATIONS: Readonly<Record<string, readonly [number, number, string]>> = {};
`;
  fs.writeFileSync(tsPath, tsContent);

  console.log(`\n=== SUMMARY ===`);
  console.log(`Routes: ${routeMetas.length} (city=${byCat.city}, village=${byCat.village}, express=${byCat.express}, airport=${byCat.airport})`);
  console.log(`Stops:  ${stopsOut.length} (OSM=${stopsOut.length - ovAdded}, OvertureAdded=${ovAdded}, withRoutes=${matchedStops})`);
  console.log(`Route JSON size: ${(Buffer.byteLength(routesJsonStr) / 1024).toFixed(1)} KB`);
  console.log(`TS data size:    ${(Buffer.byteLength(tsContent) / 1024).toFixed(1)} KB`);
  console.log(`Sample routes:`, routeMetas.slice(0, 12).map((r) => `${r.name}(${r.category})`).join(", "));
}

main().catch((err) => {
  console.error("FAILED:", err);
  process.exit(1);
});
