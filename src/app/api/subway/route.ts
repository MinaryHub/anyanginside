import { after } from "next/server";
import { ok, fail } from "@/lib/fetcher";
import { ANYANG_STATION, ANYANG_STATIONS_LIST, fetchAnyangSubway } from "@/lib/subway";
import { fetchWithSharedCache } from "@/lib/sharedCache";
import type { SubwayPayload } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

const EMPTY = (stationName: string = ANYANG_STATION.name, lineName: string = ANYANG_STATION.lineName): SubwayPayload => ({
  stationName,
  lineName,
  lat: ANYANG_STATION.lat,
  lng: ANYANG_STATION.lng,
  up: [],
  down: [],
  source: "seoul-sample",
  updatedAt: new Date().toISOString(),
});

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const reqStation = (sp.get("station") ?? "안양").trim().replace(/역$/, "");
  const meta = ANYANG_STATIONS_LIST.find((s) => s.query === reqStation) ?? ANYANG_STATIONS_LIST[2];
  const key = process.env.SEOUL_SUBWAY_KEY;

  if (!key) {
    return fail(
      EMPTY(meta.name, meta.lineName),
      "SEOUL_SUBWAY_KEY 가 설정되지 않았습니다. data.seoul.go.kr 에서 실시간 지하철 도착정보 인증키를 발급(무료·즉시)해 등록해 주세요.",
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
    return fail(EMPTY(meta.name, meta.lineName), `${meta.name} ${meta.lineName} 도착정보 조회 실패: ${message}`);
  }
}
