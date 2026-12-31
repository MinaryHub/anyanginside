import { after } from "next/server";
import { ok } from "@/lib/fetcher";
import {
  ANYANG_STATIONS_LIST,
  buildScheduleEstimatedSubway,
  fetchAnyangSubway,
  isQuotaOrUpstreamSubwayError,
} from "@/lib/subway";
import { fetchWithSharedCache } from "@/lib/sharedCache";
import type { SubwayPayload } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

/** 서울시 지하철 OpenAPI 일일 한도(ERROR-337) 도달 시 15분간 시간표 추정으로 우회 */
let seoulQuotaCooldownUntil = 0;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const reqStation = (sp.get("station") ?? "안양").trim().replace(/역$/, "");
  const meta = ANYANG_STATIONS_LIST.find((s) => s.query === reqStation) ?? ANYANG_STATIONS_LIST[2];
  const key = process.env.SEOUL_SUBWAY_KEY;

  if (!key) {
    return ok(
      buildScheduleEstimatedSubway(meta.query, Date.now()),
      "SEOUL_SUBWAY_KEY 미설정으로 시간표 기반 추정 열차를 표시 중입니다.",
      20,
      10,
    );
  }

  if (Date.now() < seoulQuotaCooldownUntil) {
    return ok(
      buildScheduleEstimatedSubway(meta.query, Date.now()),
      "서울시 지하철 실시간 API 일일 호출 한도(ERROR-337) 도달로 시간표 기반 추정 운행을 표시 중입니다.",
      20,
      10,
    );
  }

  try {
    const cached = await fetchWithSharedCache<SubwayPayload>({
      key: `subway:anyang:v1:${meta.query}`,
      ttlMs: 25_000,
      staleWhileRevalidateMs: 60_000,
      scheduleBackground: (task) => after(() => task.then(() => undefined, () => undefined)),
      staleMaxMs: 3 * 60_000,
      failCooldownMs: 25_000,
      provider: "seoul",
      fetcher: async () => {
        const data = await fetchAnyangSubway(key, meta.query);
        const notice =
          data.source === "seoul-sample"
            ? "서울 열린데이터광장 샘플 키(최대 5건)로 조회 중 — SEOUL_SUBWAY_KEY 등록 시 전체 열차 표시"
            : undefined;
        return { value: data, notice };
      },
    });
    return ok(cached.value, cached.notice, cached.stale ? 12 : 20, 10);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/ERROR-337/i.test(message)) {
      seoulQuotaCooldownUntil = Date.now() + 15 * 60_000;
    }
    const notice = /ERROR-337/i.test(message)
      ? "서울시 지하철 실시간 API 일일 호출 한도(ERROR-337) 도달로 시간표 기반 추정 운행을 표시 중입니다."
      : isQuotaOrUpstreamSubwayError(err)
        ? `실시간 지하철 API 일시 지연으로 시간표 기반 추정 운행을 표시 중입니다 (${message}).`
        : `실시간 조회 일시 오류로 시간표 기반 추정 운행을 표시 중입니다 (${message}).`;
    return ok(buildScheduleEstimatedSubway(meta.query, Date.now()), notice, 20, 10);
  }
}
