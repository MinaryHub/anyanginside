import { ok, nowISO } from "@/lib/fetcher";
import { fetchAnyangGitsCctvs } from "@/lib/gitsCctv";
import type { CctvPayload } from "@/lib/cctvTypes";

export const dynamic = "force-dynamic";

/** 경기도교통정보센터(GITS) 안양시 전체 도로 CCTV (시내 교차로·봉담과천로·고속도로 57대) */
const CACHE_SEC = 6 * 60 * 60;

export async function GET() {
  const cameras = await fetchAnyangGitsCctvs();
  return ok(
    { cameras, source: "gits", updatedAt: nowISO() } satisfies CctvPayload,
    undefined,
    CACHE_SEC,
  );
}
