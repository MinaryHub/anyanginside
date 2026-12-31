import { ok } from "@/lib/fetcher";
import { ANYANG_COLD_SHELTERS_FALLBACK } from "@/lib/anyangSpecial";
import { fetchAnyangShelters } from "@/lib/shelters";
import { fetchWithSharedCache } from "@/lib/sharedCache";
import type { SheltersPayload } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

const FALLBACK_NOTICE =
  "안양시 주요 관공서·행정복지센터 지정 한파쉼터 기본 목록을 표시 중입니다.";

const FALLBACK_PAYLOAD = (): SheltersPayload => ({
  shelters: ANYANG_COLD_SHELTERS_FALLBACK,
  source: "anyang-fallback",
  updatedAt: new Date().toISOString(),
});

export async function GET() {
  const safetyKey = process.env.SAFETY_DATA_KEY;

  if (!safetyKey) {
    return ok(FALLBACK_PAYLOAD(), FALLBACK_NOTICE, 3600);
  }

  try {
    const cached = await fetchWithSharedCache<SheltersPayload>({
      key: "shelters",
      ttlMs: 6 * 3600_000,
      staleMaxMs: 48 * 3600_000,
      failCooldownMs: 120_000,
      fetcher: async () => ({ value: await fetchAnyangShelters({ safetyKey }) }),
    });
    if (cached.value.shelters.length === 0) {
      return ok(FALLBACK_PAYLOAD(), FALLBACK_NOTICE, 600);
    }
    return ok(cached.value, cached.notice, cached.stale ? 300 : 3600);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return ok(
      FALLBACK_PAYLOAD(),
      `${FALLBACK_NOTICE} (상류 API 지연: ${message})`,
      300,
    );
  }
}
