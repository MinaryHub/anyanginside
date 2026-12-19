#!/usr/bin/env node
/**
 * 안양시 실측 GBIS v2 버스 노선·정류소·경계 인접 정류소·도로 선형 카탈로그 빌더.
 *
 * 사용:
 *   GG_DATA_KEY=... GBIS_SERVICE_KEY=... node scripts/build-anyang-transit-gbis.mjs
 *
 * 출력:
 *   - src/lib/anyangTransitData.ts (ANYANG_BUS_ROUTES, ANYANG_BUS_STOPS, ANYANG_BORDER_STATIONS)
 *   - public/geo/anyang-bus-routes.json (GBIS v2 실측 도로 선형)
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const GG_KEY = (process.env.GG_DATA_KEY ?? "").trim();
const GBIS_KEY = (process.env.GBIS_SERVICE_KEY ?? "").trim();

if (!GG_KEY || !GBIS_KEY) {
  console.error("GG_DATA_KEY and GBIS_SERVICE_KEY environment variables are required.");
  process.exit(1);
}

const encKey = (k) => (/%[0-9A-Fa-f]{2}/.test(k) ? k : encodeURIComponent(k));
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0 Safari/537.36";

// ── 안양시 행정경계 폴리곤 로드 ──
const boundarySrc = fs.readFileSync(path.join(ROOT, "src/lib/anyang-boundary.ts"), "utf8");
const BOUNDARY = [...boundarySrc.matchAll(/\[\s*(37\.\d+)\s*,\s*(126\.\d+)\s*\]/g)].map((m) => [
  Number(m[1]),
  Number(m[2]),
]);
if (BOUNDARY.length < 20) {
  throw new Error(`Failed to parse ANYANG_BOUNDARY (got ${BOUNDARY.length} points)`);
}

function isInsideAnyang(lat, lng) {
  let inside = false;
  for (let i = 0, j = BOUNDARY.length - 1; i < BOUNDARY.length; j = i++) {
    const [yi, xi] = BOUNDARY[i];
    const [yj, xj] = BOUNDARY[j];
    const hit = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

const CLIP_BBOX = { minLat: 37.335, maxLat: 37.455, minLng: 126.855, maxLng: 127.015 };
function inClipBbox(lat, lng) {
  return (
    lat >= CLIP_BBOX.minLat &&
    lat <= CLIP_BBOX.maxLat &&
    lng >= CLIP_BBOX.minLng &&
    lng <= CLIP_BBOX.maxLng
  );
}

function approxDistM(a, b) {
  return Math.hypot((a[0] - b[0]) * 111_132, (a[1] - b[1]) * 88_650);
}

// ── Ramer–Douglas–Peucker 선형 단순화 ──
function perpDistSq(p, a, b) {
  const dx = b[1] - a[1];
  const dy = b[0] - a[0];
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2;
  let t = ((p[1] - a[1]) * dx + (p[0] - a[0]) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projLng = a[1] + t * dx;
  const projLat = a[0] + t * dy;
  return (p[0] - projLat) ** 2 + (p[1] - projLng) ** 2;
}

function rdp(pts, eps) {
  if (pts.length <= 2) return pts;
  const epsSq = eps * eps;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop();
    let maxD = -1;
    let idx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpDistSq(pts[i], pts[start], pts[end]);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > epsSq && idx !== -1) {
      keep[idx] = 1;
      if (idx - start > 1) stack.push([start, idx]);
      if (end - idx > 1) stack.push([idx, end]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

function roundPt(p) {
  return [Math.round(p[0] * 100000) / 100000, Math.round(p[1] * 100000) / 100000];
}

function asArray(v) {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function classifyRouteType(routeTypeName, routeTypeCd, routeName) {
  const s = String(routeTypeName ?? "");
  const n = String(routeName ?? "");
  if (s.includes("공항") || /^A\d/.test(n) || /^N\d{4}/.test(n)) return "airport";
  if (
    s.includes("직행") ||
    s.includes("광역") ||
    s.includes("좌석") ||
    /^(M|G|P)\d/.test(n) ||
    [11, 12, 14, 16, 21, 22, 23].includes(Number(routeTypeCd))
  ) {
    return "express";
  }
  if (s.includes("마을") || Number(routeTypeCd) === 30) return "village";
  return "city";
}

async function fetchJson(url, opts = {}, retries = 1) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 14_000);
      const res = await fetch(url, { ...opts, signal: ctrl.signal });
      clearTimeout(timer);
      const text = await res.text();
      if (text.includes("LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR") || text.includes('"returnReasonCode": "22"')) {
        const err = new Error("QUOTA_EXCEEDED");
        err.quota = true;
        throw err;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return JSON.parse(text);
    } catch (e) {
      if (e?.quota || attempt === retries) throw e;
      await new Promise((r) => setTimeout(r, 350));
    }
  }
}

async function mapPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

// 1) GG_DATA_KEY로 안양시 전체 정류소 확보
async function loadAnyangStations() {
  const all = new Map();
  for (let page = 1; page <= 5; page++) {
    const url =
      `https://openapi.gg.go.kr/BusStation?KEY=${encodeURIComponent(GG_KEY)}` +
      `&Type=json&pIndex=${page}&pSize=1000&SIGUN_NM=${encodeURIComponent("안양시")}`;
    const json = await fetchJson(url, { headers: { "User-Agent": UA } });
    const blocks = json?.BusStation ?? [];
    const rowBlock = blocks.find((b) => Array.isArray(b?.row));
    const rows = rowBlock?.row ?? [];
    if (rows.length === 0) break;
    for (const r of rows) {
      const sid = String(r.STATION_ID ?? "").trim();
      const name = String(r.STATION_NM_INFO ?? "").trim();
      const ars = String(r.STATION_MANAGE_NO ?? "").trim();
      const lat = Number(r.WGS84_LAT);
      const lng = Number(r.WGS84_LOGT);
      if (!/^\d+$/.test(sid) || !name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      if (!isInsideAnyang(lat, lng)) continue;
      all.set(sid, {
        stationId: sid,
        name,
        ars: ars && ars !== "0" ? ars : "",
        lat: Math.round(lat * 1e6) / 1e6,
        lng: Math.round(lng * 1e6) / 1e6,
        routes: new Set(),
      });
    }
    if (rows.length < 1000) break;
  }
  return all;
}

// 2) TAGO 안양시 등록 노선 + GBIS 주요 거점 정류소 도착 API 경유 노선 수집
async function discoverRoutes(stopsMap) {
  const discovered = new Map(); // routeId -> { id, name, category }

  // 2a) TAGO cityCode=31040 (안양시 등록 노선 전체)
  try {
    const url =
      `https://apis.data.go.kr/1613000/BusRouteInfoInqireService/getRouteNoList` +
      `?serviceKey=${encKey(GBIS_KEY)}&cityCode=31040&numOfRows=500&pageNo=1&_type=json`;
    const json = await fetchJson(url);
    for (const r of asArray(json?.response?.body?.items?.item)) {
      const rawId = String(r.routeid ?? "");
      const id = rawId.startsWith("GGB") ? rawId.slice(3) : rawId;
      const name = String(r.routeno ?? "").trim();
      if (!/^\d+$/.test(id) || !name) continue;
      discovered.set(id, {
        id,
        name,
        category: classifyRouteType(r.routetp, null, name),
      });
    }
    console.log(`TAGO cityCode=31040 discovered: ${discovered.size} routes`);
  } catch (e) {
    console.warn("TAGO discovery warning:", e.message);
  }

  // 2b) 안양 전역 주요 허브 좌표 주변 최인접 정류소 22곳 도착 API로 타 시군 통과 광역/시내 노선 발굴
  const hubs = [
    [37.4015, 126.9225], // 안양역
    [37.3989, 126.9213], // 안양1번가
    [37.3977, 126.9221], // 안양중앙시장
    [37.3896, 126.9516], // 범계역
    [37.3943, 126.9639], // 평촌역
    [37.4016, 126.9768], // 인덕원역
    [37.3855, 126.9351], // 명학역
    [37.4197, 126.9097], // 관악역
    [37.4342, 126.9032], // 석수역
    [37.3708, 126.9585], // 호계사거리
    [37.3988, 126.9356], // 비산사거리
    [37.3932, 126.9575], // 안양시청
    [37.3871, 126.9311], // 만안구청
    [37.4021, 126.9512], // 종합운동장
    [37.4166, 126.9143], // 안양예술공원
    [37.4071, 126.9035], // 박달동
    [37.3826, 126.9605], // 평촌학원가
    [37.3672, 126.9584], // 호계3동
    [37.3785, 126.9699], // 평촌남부/안양남초
    [37.4051, 126.9716], // 동편마을
    [37.4125, 126.8965], // 충훈부
    [37.3935, 126.9261], // 서안양우체국
  ];
  const stopsArr = [...stopsMap.values()];
  const hubIds = new Set();
  for (const [hLat, hLng] of hubs) {
    // 각 거점에서 가까운 상위 2개 정류소(상/하행 방향 모두 확보)
    const sorted = stopsArr
      .map((s) => ({ s, d: approxDistM([hLat, hLng], [s.lat, s.lng]) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    for (const item of sorted) {
      if (item.d < 600) hubIds.add(item.s.stationId);
    }
  }
  console.log(`Querying GBIS arrivals across ${hubIds.size} hub stops for passing routes...`);
  await mapPool([...hubIds], 4, async (sid) => {
    try {
      const url =
        `https://apis.data.go.kr/6410000/busarrivalservice/v2/getBusArrivalListv2` +
        `?serviceKey=${encKey(GBIS_KEY)}&stationId=${sid}&format=json`;
      const json = await fetchJson(url);
      for (const a of asArray(json?.response?.msgBody?.busArrivalList)) {
        const id = String(a.routeId ?? "").trim();
        const name = String(a.routeName ?? "").trim();
        if (!/^\d+$/.test(id) || !name || discovered.has(id)) continue;
        discovered.set(id, {
          id,
          name,
          category: classifyRouteType(a.routeTypeName, a.routeTypeCd, name),
        });
      }
    } catch {
      // ignore individual hub errors
    }
  });
  console.log(`Total discovered unique GBIS routes: ${discovered.size}`);
  return discovered;
}

// 3) 각 노선의 정류소 순번 + 실측 도로 선형 수집
async function main() {
  console.log("1/3 Fetching Anyang stops from GG_DATA_KEY...");
  const stopsMap = await loadAnyangStations();
  console.log(`Loaded ${stopsMap.size} Anyang stops inside boundary.`);

  console.log("2/3 Discovering Anyang GBIS routes...");
  const discovered = await discoverRoutes(stopsMap);

  console.log("3/3 Fetching route stations & polylines from GBIS v2...");
  const borderStations = {};
  const validRoutes = [];
  const rawRouteLines = new Map(); // routeId -> LatLng[][]
  let quotaHit = false;
  let processed = 0;

  await mapPool([...discovered.values()], 4, async (meta) => {
    if (quotaHit) return;
    try {
      const stUrl =
        `https://apis.data.go.kr/6410000/busrouteservice/v2/getBusRouteStationListv2` +
        `?serviceKey=${encKey(GBIS_KEY)}&routeId=${meta.id}&format=json`;
      const stJson = await fetchJson(stUrl);
      const stList = asArray(stJson?.response?.msgBody?.busRouteStationList);
      if (stList.length === 0) return;

      const seq = [];
      const insideIdx = [];
      for (let i = 0; i < stList.length; i++) {
        const item = stList[i];
        const sid = String(item.stationId ?? "").trim();
        if (!/^\d+$/.test(sid)) continue;
        seq.push(sid);
        const lat = Number(item.y);
        const lng = Number(item.x);
        const inCity = stopsMap.has(sid) || (Number.isFinite(lat) && Number.isFinite(lng) && isInsideAnyang(lat, lng));
        if (inCity) {
          insideIdx.push(i);
          if (stopsMap.has(sid)) {
            stopsMap.get(sid).routes.add(meta.name);
          }
        }
      }
      if (insideIdx.length < 2) return;

      // 안양 경계 직전/직후 인접 정류소(±2 정거장) 보관
      for (const idx of insideIdx) {
        for (let off = -2; off <= 2; off++) {
          const j = idx + off;
          if (j < 0 || j >= stList.length) continue;
          const nb = stList[j];
          const nSid = String(nb.stationId ?? "").trim();
          if (!/^\d+$/.test(nSid) || stopsMap.has(nSid) || borderStations[nSid]) continue;
          const nLat = Number(nb.y);
          const nLng = Number(nb.x);
          const nName = String(nb.stationName ?? "").trim();
          if (Number.isFinite(nLat) && Number.isFinite(nLng) && nName) {
            borderStations[nSid] = [
              Math.round(nLat * 1e6) / 1e6,
              Math.round(nLng * 1e6) / 1e6,
              nName,
            ];
          }
        }
      }

      // 노선 선형(polyline)
      const lnUrl =
        `https://apis.data.go.kr/6410000/busrouteservice/v2/getBusRouteLineListv2` +
        `?serviceKey=${encKey(GBIS_KEY)}&routeId=${meta.id}&format=json`;
      const lnJson = await fetchJson(lnUrl);
      const lnList = asArray(lnJson?.response?.msgBody?.busRouteLineList);
      const chunks = [];
      let cur = [];
      for (const pt of lnList) {
        const lat = Number(pt.y);
        const lng = Number(pt.x);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inClipBbox(lat, lng)) {
          if (cur.length >= 2) chunks.push(cur);
          cur = [];
          continue;
        }
        const p = [lat, lng];
        if (cur.length > 0 && approxDistM(cur[cur.length - 1], p) > 1200) {
          if (cur.length >= 2) chunks.push(cur);
          cur = [];
        }
        cur.push(p);
      }
      if (cur.length >= 2) chunks.push(cur);

      validRoutes.push({ id: meta.id, name: meta.name, category: meta.category, seq });
      if (chunks.length > 0) rawRouteLines.set(meta.id, chunks);
    } catch (e) {
      if (e?.quota) {
        quotaHit = true;
        console.warn("Quota hit during GBIS route fetch; finishing with collected routes.");
      }
    } finally {
      processed++;
      if (processed % 20 === 0) {
        console.log(`  processed ${processed}/${discovered.size} (valid: ${validRoutes.length})`);
      }
    }
  });

  // 정렬 (숫자 순)
  validRoutes.sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }));

  // RDP 단순화 — JSON 크기가 290 KB 이하가 될 때까지 허용 오차 점진 증가
  let eps = 0.00014;
  let routeJsonStr = "";
  let routesObj = {};
  for (let attempt = 0; attempt < 5; attempt++) {
    routesObj = {};
    for (const r of validRoutes) {
      const chunks = rawRouteLines.get(r.id);
      if (!chunks?.length) continue;
      const simplified = chunks
        .map((ch) => rdp(ch, eps).map(roundPt))
        .filter((ch) => ch.length >= 2);
      if (simplified.length > 0) routesObj[r.id] = simplified;
    }
    const payload = {
      generatedAt: new Date().toISOString(),
      source: "GBIS v2",
      totalRoutes: Object.keys(routesObj).length,
      routes: routesObj,
    };
    routeJsonStr = JSON.stringify(payload);
    if (Buffer.byteLength(routeJsonStr, "utf8") <= 290_000) break;
    eps *= 1.4;
  }

  const catCounts = { city: 0, village: 0, express: 0, airport: 0 };
  for (const r of validRoutes) catCounts[r.category]++;

  const stopsOut = [...stopsMap.values()]
    .map((s) => ({
      stationId: s.stationId,
      name: s.name,
      ars: s.ars,
      lat: s.lat,
      lng: s.lng,
      routes: [...s.routes].sort((a, b) => a.localeCompare(b, "ko", { numeric: true })),
    }))
    .sort((a, b) => a.stationId.localeCompare(b.stationId));
  const matchedStops = stopsOut.filter((s) => s.routes.length > 0).length;

  const tsContent = `/**
 * 안양시 정류소·노선 카탈로그 (GG_DATA_KEY + GBIS v2 실측).
 *
 * - 안양시 경계 통과 버스 노선 ${validRoutes.length}개 (시내 ${catCounts.city} · 마을 ${catCounts.village} · 광역/직행 ${catCounts.express} · 공항 ${catCounts.airport})
 * - 안양시 경계 내부 정류소 ${stopsOut.length}곳 (경유 노선 매칭 ${matchedStops}곳)
 * - 경계 직전/직후 인접 정류소 ${Object.keys(borderStations).length}곳
 *
 * 생성: node scripts/build-anyang-transit-gbis.mjs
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

export const ANYANG_BUS_ROUTES: readonly AnyangBusRouteMeta[] = ${JSON.stringify(validRoutes)};

export const ANYANG_BUS_STOPS: readonly AnyangBusStopStatic[] = ${JSON.stringify(stopsOut)};

export const ANYANG_BORDER_STATIONS: Readonly<Record<string, readonly [number, number, string]>> = ${JSON.stringify(borderStations)};
`;

  fs.writeFileSync(path.join(ROOT, "src/lib/anyangTransitData.ts"), tsContent, "utf8");
  fs.writeFileSync(path.join(ROOT, "public/geo/anyang-bus-routes.json"), routeJsonStr, "utf8");

  console.log("DONE!");
  console.log(
    `Routes: ${validRoutes.length} (city=${catCounts.city}, village=${catCounts.village}, express=${catCounts.express}, airport=${catCounts.airport})`,
  );
  console.log(`Stops: ${stopsOut.length} (matched=${matchedStops}), Border stations: ${Object.keys(borderStations).length}`);
  console.log(
    `Polylines: ${Object.keys(routesObj).length} routes, eps=${eps.toFixed(5)}, size=${(Buffer.byteLength(routeJsonStr, "utf8") / 1024).toFixed(1)} KB`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
