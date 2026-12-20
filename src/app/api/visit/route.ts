import { getSql, ensureSchema, hasDb } from "@/lib/db";
import { createTtlCache } from "@/lib/fetcher";

export const dynamic = "force-dynamic";

const BOT = /bot|crawler|spider|crawling|preview|facebookexternalhit|slurp|monitor|lighthouse|headless/i;

const DEVICES = ["mobile", "tablet", "desktop"] as const;
type Device = (typeof DEVICES)[number];

/** 동일 방문자·경로 단기 도배 차단 (인스턴스당 경량 쓰로틀) */
const recentVisits = createTtlCache<number>(10_000, 2000);

function isDevice(v: unknown): v is Device {
  return typeof v === "string" && (DEVICES as readonly string[]).includes(v);
}

function clamp(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s ? s.slice(0, max) : null;
}

function requestHost(req: Request): string {
  const fwd = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (fwd) return fwd.split(",")[0].trim().replace(/:\d+$/, "").toLowerCase();
  try {
    return new URL(req.url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function redactStatsPath(rawPath: string | null): string | null {
  if (!rawPath) return null;
  const normalized = rawPath.replace(/^\/+/, "/");
  if (/^\/(?:api\/)?stats(?:\/|$)/i.test(normalized)) return "/stats/[token]";
  return normalized;
}

const NO_CONTENT = { status: 204, headers: { "Cache-Control": "no-store" } } as const;

/**
 * 화면 구석에 보여 줄 방문자 수 (오늘·누적, 서로 다른 방문자 기준).
 *
 * 누구나 부를 수 있는 공개 값이라 개수만 내보낸다. 매 요청 DB 를 세면
 * 표가 커질수록 느려지므로 인스턴스마다 1분 묶어 둔다.
 */
type VisitorCount = { today: number; total: number };
/** 안양 인사이드 자체 누적 기준치 (의왕 템플릿 값 제거) */
const TOTAL_BASELINE = 0;
const COUNT_TTL_MS = 60_000;
let countCache: { at: number; value: VisitorCount } | null = null;
let counting: Promise<VisitorCount | null> | null = null;

/** DB(DATABASE_URL) 미설정 시 사용하는 인스턴스 내 경량 메모리 집계 (한국 시각 자정 기준 일자 롤오버) */
const MEM_TODAY_CAP = 20_000;
const MEM_TOTAL_CAP = 50_000;
let memDayKey = "";
const memTodayVisitors = new Set<string>();
const memTotalVisitors = new Set<string>();
let memTotalOverflow = 0;

function currentKstDayKey(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

function rollMemDayIfNeeded(): void {
  const today = currentKstDayKey();
  if (memDayKey !== today) {
    memDayKey = today;
    memTodayVisitors.clear();
  }
}

function getMemoryCount(): VisitorCount {
  rollMemDayIfNeeded();
  return {
    today: memTodayVisitors.size,
    total: TOTAL_BASELINE + memTotalVisitors.size + memTotalOverflow,
  };
}

function recordMemoryVisit(visitorId: string): VisitorCount {
  rollMemDayIfNeeded();
  if (memTodayVisitors.size < MEM_TODAY_CAP || memTodayVisitors.has(visitorId)) {
    memTodayVisitors.add(visitorId);
  }
  if (!memTotalVisitors.has(visitorId)) {
    if (memTotalVisitors.size < MEM_TOTAL_CAP) {
      memTotalVisitors.add(visitorId);
    } else {
      memTotalOverflow += 1;
    }
  }
  return getMemoryCount();
}

async function countVisitors(): Promise<VisitorCount | null> {
  try {
    await ensureSchema();
    const sql = getSql();
    // '오늘' 은 한국 시각 자정부터 센다
    const rows = (await sql`
      SELECT
        COUNT(DISTINCT visitor_id) FILTER (
          WHERE at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul')
        )::int AS today,
        COUNT(DISTINCT visitor_id)::int AS total
      FROM visits
    `) as { today: number; total: number }[];
    const r = rows[0];
    return {
      today: Number(r?.today ?? 0),
      total: TOTAL_BASELINE + Number(r?.total ?? 0),
    };
  } catch (e) {
    console.error("[visit:count]", e);
    return null;
  }
}

export async function GET() {
  if (!hasDb()) {
    return Response.json(getMemoryCount(), { headers: { "Cache-Control": "no-store" } });
  }

  const headers = { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" };
  if (countCache && Date.now() - countCache.at < COUNT_TTL_MS) {
    return Response.json(countCache.value, { headers });
  }
  // 동시에 몰린 요청이 같은 집계를 겹쳐 돌리지 않게 한다
  counting ??= countVisitors().finally(() => {
    counting = null;
  });
  const value = await counting;
  if (value) countCache = { at: Date.now(), value };
  return Response.json(value ?? countCache?.value ?? null, { headers });
}

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (BOT.test(ua)) return new Response(null, NO_CONTENT);

  // 타 출처에서의 직접 쓰기 남용을 막는다
  const selfHost = requestHost(req);
  const origin = req.headers.get("origin");
  if (origin && selfHost) {
    try {
      const originHost = new URL(origin).hostname.toLowerCase();
      if (originHost !== selfHost) return new Response(null, NO_CONTENT);
    } catch {
      return new Response(null, NO_CONTENT);
    }
  }

  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return new Response(null, NO_CONTENT);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return new Response(null, NO_CONTENT);
  }
  const body = parsed as Record<string, unknown>;

  const path = redactStatsPath(clamp(body.path, 120));
  const visitorId = clamp(body.visitorId, 64);
  const sessionId = clamp(body.sessionId, 64);
  if (!path || !visitorId || !sessionId) return new Response(null, NO_CONTENT);

  const mode = clamp(body.mode, 20);
  const throttleKey = `${visitorId}|${path}|${mode ?? ""}`;
  const throttled = Boolean(recentVisits.get(throttleKey));
  if (!throttled) recentVisits.set(throttleKey, 1);

  if (!hasDb()) {
    const count = throttled ? getMemoryCount() : recordMemoryVisit(visitorId);
    return Response.json(count, { headers: { "Cache-Control": "no-store" } });
  }

  if (throttled) {
    return Response.json(countCache?.value ?? (await countVisitors()), {
      headers: { "Cache-Control": "no-store" },
    });
  }

  // 리퍼러는 호스트만 남긴다. 리버스 프록시 뒤에서도 자기 도메인을 정확히 제외한다.
  let referrer: string | null = null;
  const raw = clamp(body.referrer, 300);
  if (raw) {
    try {
      const h = new URL(raw).hostname.toLowerCase();
      referrer = h && h !== selfHost ? h.slice(0, 80) : null;
    } catch {
      referrer = null;
    }
  }

  try {
    await ensureSchema();
    const sql = getSql();
    await sql`
      INSERT INTO visits (path, mode, referrer, device, visitor_id, session_id)
      VALUES (${path}, ${mode}, ${referrer},
              ${isDevice(body.device) ? body.device : "unknown"},
              ${visitorId}, ${sessionId})
    `;
    countCache = null;
    const value = await countVisitors();
    if (value) countCache = { at: Date.now(), value };
    return Response.json(value ?? null, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[visit]", e);
    return new Response(null, NO_CONTENT);
  }
}
