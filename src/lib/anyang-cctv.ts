/**
 * 안양시 도로 CCTV — 국가교통정보센터(ITS).
 * `ITS_API_KEY=... npm run cctv:fetch` 또는 런타임 `/api/cctv` 로 조회한다.
 */
import type { Cctv } from "./cctvTypes";

export const ANYANG_CCTV: (Cctv & { raw: string })[] = [];
