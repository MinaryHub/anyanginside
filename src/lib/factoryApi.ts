import {
  timedFetch,
  normalizeServiceKey,
  createTtlCache,
  createInFlight,
  nowISO,
} from "./fetcher";
import { dongFor, isInsideAnyang } from "./geo";
import { ANYANG_FACTORIES, FACTORIES_AS_OF } from "./anyang-factories";
import { getSql, ensureSchema, hasDb } from "./db";
import type { FactoriesPayload, FactoryItem } from "./types";

/**
 * 경기도 안양시 공장 현황 — 공공데이터포털 파일데이터 오픈API (ODCloud 15126591).
 *
 * 1) 정적 스냅샷(anyang-factories.ts)이 채워져 있으면 즉시 그것을 돌려준다.
 * 2) 비어 있으면 공공데이터포털 ODCloud API 에서 실시간(24시간 캐시)으로 받아온다.
 *    OAS 명세(infuser.odcloud.kr)에서 최신 uddi 경로를 자동 탐색해 연 1회 갱신에도
 *    엔드포인트가 끊기지 않게 한다.
 * 3) 원본에는 좌표가 없어 KAKAO_REST_KEY 가 있으면 건물 단위로 중복을 줄여 지오코딩하고
 *    Neon DB(factory_coords)에 캐시한다. 좌표가 아직 없는 항목도 주소의 법정동으로
 *    행정동을 판정해 동별·업종별 통계를 즉시 제공한다.
 */

export const ODCLOUD_NAMESPACE = "3037255/v1";
const OAS_URL = `https://infuser.odcloud.kr/oas/docs?namespace=${ODCLOUD_NAMESPACE}`;
const FALLBACK_PATH = "/3037255/v1/uddi:factory-anyang-fallback";
const FALLBACK_AS_OF = "2025-12-31";

const cache = createTtlCache<FactoriesPayload>(24 * 3600_000, 2);
const inFlight = createInFlight<FactoriesPayload>();
const coordMem = new Map<string, { lat: number | null; lng: number | null; dong: string | null }>();

/** 건물 단위 대표주소로 정규화 (층·호·괄호 제거) */
export function cleanBuildingAddress(addr: string): string {
  return addr
    .replace(/\(.*?\)/g, " ")
    .replace(/,.*$/, "")
    .replace(/\s+\d+층.*$/, "")
    .replace(/\s+[A-Za-z가-힣]동\s+\d+.*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** 주소의 법정동/행정동 문자열로 안양 행정동을 추정한다 */
function inferDongFromAddress(addr: string): string {
  for (const m of addr.match(/(안양[1-7]동|명학동|병목안동|석수[12]동|충훈동|박달동|호현동|비산[1-3]동|부흥동|달안동|관양동|인덕원동|부림동|평촌동|평안동|귀인동|호계[1-3]동|범계동|신촌동|갈산동)/) ?? []) {
    return m;
  }
  if (/석수동/.test(addr)) return "석수2동";
  if (/박달동/.test(addr)) return "박달동";
  if (/안양동/.test(addr)) return "안양6동";
  if (/비산동/.test(addr)) return "비산1동";
  if (/관양동/.test(addr)) return "관양동";
  if (/평촌동/.test(addr)) return "평촌동";
  if (/호계동/.test(addr)) return "호계1동";
  return "";
}

/** OAS 명세에서 최신 uddi 경로와 기준일(YYYY-MM-DD)을 찾는다 */
export async function resolveOdcloudEndpoint(): Promise<{ path: string; asOf: string }> {
  try {
    const res = await timedFetch(OAS_URL, {}, 6_000);
    if (res.ok) {
      const spec = (await res.json()) as {
        paths?: Record<string, { get?: { summary?: string } }>;
      };
      const entries = Object.entries(spec.paths ?? {}).filter(([p]) =>
        p.includes("/3037255/v1/uddi:"),
      );
      if (entries.length > 0) {
        entries.sort((a, b) => {
          const da = a[1]?.get?.summary?.match(/(\d{8})/)?.[1] ?? "";
          const db = b[1]?.get?.summary?.match(/(\d{8})/)?.[1] ?? "";
          return db.localeCompare(da);
        });
        const [path, def] = entries[0];
        const rawDate = def?.get?.summary?.match(/(\d{4})(\d{2})(\d{2})/);
        const asOf = rawDate ? `${rawDate[1]}-${rawDate[2]}-${rawDate[3]}` : FALLBACK_AS_OF;
        return { path, asOf };
      }
    }
  } catch (e) {
    console.warn("[factories:oas]", e instanceof Error ? e.message : e);
  }
  return { path: FALLBACK_PATH, asOf: FALLBACK_AS_OF };
}

interface RawFactoryRow {
  회사명?: string;
  "공장대표주소(도로명)"?: string;
  "공장대표주소(지번)"?: string;
  업종명?: string;
  종업원수?: string | number;
  생산품?: string;
  [k: string]: unknown;
}

function pickCol(row: RawFactoryRow, ...patterns: RegExp[]): string {
  for (const p of patterns) {
    for (const [k, v] of Object.entries(row)) {
      if (p.test(k) && v != null && String(v).trim() !== "") return String(v).trim();
    }
  }
  return "";
}

async function fetchOdcloudRows(key: string): Promise<{ rows: RawFactoryRow[]; asOf: string }> {
  const { path, asOf } = await resolveOdcloudEndpoint();
  const encodedKey = normalizeServiceKey(key);
  const perPage = 1000;
  const rows: RawFactoryRow[] = [];

  for (let page = 1; page <= 5; page++) {
    const url =
      `https://api.odcloud.kr/api${path}` +
      `?page=${page}&perPage=${perPage}&serviceKey=${encodedKey}`;
    const res = await timedFetch(url, {}, 12_000);
    if (!res.ok) {
      throw new Error(`odcloud ${res.status}: ${(await res.text()).slice(0, 140)}`);
    }
    const json = (await res.json()) as {
      data?: RawFactoryRow[];
      currentCount?: number;
      totalCount?: number;
    };
    const batch = json.data ?? [];
    rows.push(...batch);
    if (batch.length < perPage || (json.totalCount != null && rows.length >= json.totalCount)) {
      break;
    }
  }
  return { rows, asOf };
}

async function loadCoordsFromDb(addrs: string[]) {
  if (!hasDb() || addrs.length === 0) return;
  try {
    await ensureSchema();
    const sql = getSql();
    const rows = (await sql`
      SELECT addr, lat, lng, dong FROM factory_coords WHERE addr = ANY(${addrs}::text[])
    `) as { addr: string; lat: number | null; lng: number | null; dong: string | null }[];
    for (const r of rows) {
      coordMem.set(r.addr, { lat: r.lat, lng: r.lng, dong: r.dong });
    }
  } catch (e) {
    console.error("[factories:db-load]", e);
  }
}

async function saveCoordsToDb(
  entries: { addr: string; lat: number | null; lng: number | null; dong: string | null }[],
) {
  if (!hasDb() || entries.length === 0) return;
  try {
    await ensureSchema();
    const sql = getSql();
    const addrs = entries.map((e) => e.addr);
    const lats = entries.map((e) => e.lat);
    const lngs = entries.map((e) => e.lng);
    const dongs = entries.map((e) => e.dong);
    await sql`
      INSERT INTO factory_coords (addr, lat, lng, dong, at)
      SELECT addr, lat, lng, dong, now()
      FROM unnest(${addrs}::text[], ${lats}::double precision[], ${lngs}::double precision[], ${dongs}::text[])
        AS t(addr, lat, lng, dong)
      ON CONFLICT (addr) DO UPDATE
        SET lat = EXCLUDED.lat, lng = EXCLUDED.lng, dong = EXCLUDED.dong, at = now()
    `;
  } catch (e) {
    console.error("[factories:db-save]", e);
  }
}

async function geocodeOne(
  kakaoKey: string,
  addr: string,
): Promise<{ lat: number | null; lng: number | null; dong: string | null }> {
  const query = addr.includes("안양") ? addr : `경기도 안양시 ${addr}`;
  try {
    const res = await timedFetch(
      `https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(query)}`,
      { headers: { Authorization: `KakaoAK ${kakaoKey}` } },
      4_000,
    );
    if (!res.ok) return { lat: null, lng: null, dong: null };
    const doc = ((await res.json()) as { documents?: { x: string; y: string }[] }).documents?.[0];
    if (!doc) return { lat: null, lng: null, dong: null };
    const lat = Math.round(Number(doc.y) * 1e6) / 1e6;
    const lng = Math.round(Number(doc.x) * 1e6) / 1e6;
    if (!isInsideAnyang(lat, lng)) return { lat: null, lng: null, dong: null };
    return { lat, lng, dong: dongFor(lat, lng) };
  } catch {
    return { lat: null, lng: null, dong: null };
  }
}

/**
 * 한 번의 요청이 타임아웃되지 않도록 미변환 건물 주소 중 상위 N개만 지오코딩한다.
 * 안양 공장은 인덕원IT밸리·의왕테크노파크 등 지식산업센터에 밀집해 있어,
 * 공장이 많은 건물부터 먼저 변환하면 소수의 호출로도 대다수 공장이 지도에 올라온다.
 */
const GEOCODE_BUDGET_PER_REQ = 30;

export async function loadFactories(
  schedule?: (work: () => Promise<void>) => void,
): Promise<FactoriesPayload> {
  if (ANYANG_FACTORIES.length > 0) {
    return {
      asOf: FACTORIES_AS_OF,
      factories: ANYANG_FACTORIES,
      source: "snapshot",
      updatedAt: nowISO(),
    };
  }

  const cached = cache.get("factories");
  if (cached) return cached;

  const key = process.env.FACTORY_SERVICE_KEY ?? process.env.KMA_SERVICE_KEY;
  if (!key) {
    throw new Error("공장 현황 API 인증키(FACTORY_SERVICE_KEY 또는 KMA_SERVICE_KEY)가 설정되지 않았습니다.");
  }

  return inFlight("factories", async () => {
    const { rows, asOf } = await fetchOdcloudRows(key);

    // 건물 주소 빈도 계산 — 공장이 많이 입주한 건물부터 지오코딩
    const freq = new Map<string, number>();
    const parsed = rows
      .map((r) => {
        const name = pickCol(r, /^회사명/, /회사|업체|상호/);
        if (!name) return null;
        const road = pickCol(r, /도로명/, /공장대표주소/, /주소/);
        const jibun = pickCol(r, /지번/);
        const address = road || jibun;
        const clean = address ? cleanBuildingAddress(address) : "";
        if (clean) freq.set(clean, (freq.get(clean) ?? 0) + 1);
        const empRaw = pickCol(r, /종업원/, /근로자|직원/).replace(/[^\d]/g, "");
        const emp = empRaw !== "" ? Number(empRaw) : null;
        const industry = pickCol(r, /업종명/, /업종/).split(/[/|\n]/)[0].trim();
        const product = pickCol(r, /생산품/, /제품/).slice(0, 40);
        return {
          name,
          address,
          jibun,
          clean,
          industry,
          employees: emp != null && Number.isFinite(emp) ? emp : null,
          product,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const uniqueAddrs = [...freq.keys()];
    const unknownAddrs = uniqueAddrs.filter((a) => !coordMem.has(a));
    if (unknownAddrs.length > 0) {
      await loadCoordsFromDb(unknownAddrs);
    }

    const kakaoKey = process.env.KAKAO_REST_KEY;
    const toGeocode = uniqueAddrs
      .filter((a) => !coordMem.has(a))
      .sort((a, b) => (freq.get(b) ?? 0) - (freq.get(a) ?? 0))
      .slice(0, GEOCODE_BUDGET_PER_REQ);

    if (kakaoKey && toGeocode.length > 0) {
      const newlyGeocoded: { addr: string; lat: number | null; lng: number | null; dong: string | null }[] = [];
      for (let i = 0; i < toGeocode.length; i += 6) {
        const batch = toGeocode.slice(i, i + 6);
        const res = await Promise.all(batch.map(async (addr) => ({ addr, ...(await geocodeOne(kakaoKey, addr)) })));
        for (const item of res) {
          coordMem.set(item.addr, { lat: item.lat, lng: item.lng, dong: item.dong });
          newlyGeocoded.push(item);
        }
      }
      if (newlyGeocoded.length > 0) {
        if (schedule) schedule(() => saveCoordsToDb(newlyGeocoded));
        else await saveCoordsToDb(newlyGeocoded);
      }
    }

    const factories: FactoryItem[] = parsed.map((p) => {
      const geo = p.clean ? coordMem.get(p.clean) : undefined;
      const dong =
        geo?.dong || inferDongFromAddress(`${p.address} ${p.jibun}`) || "안양시";
      return {
        name: p.name,
        industry: p.industry,
        employees: p.employees,
        product: p.product,
        address: p.address,
        dong,
        lat: geo?.lat ?? null,
        lng: geo?.lng ?? null,
      };
    });

    const payload: FactoriesPayload = {
      asOf,
      factories,
      source: "odcloud",
      updatedAt: nowISO(),
    };
    // 아직 지오코딩 남은 건물이 있으면 캐시를 짧게 두어 다음 요청에서 이어 채운다
    const remaining = uniqueAddrs.some((a) => !coordMem.has(a));
    cache.set("factories", payload, remaining && kakaoKey ? 5 * 60_000 : undefined);
    return payload;
  });
}
