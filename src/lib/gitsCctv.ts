import { timedFetch } from "./fetcher";
import { isInsideAnyang } from "./geo";
import { fetchWithSharedCache } from "./sharedCache";
import type { Cctv, CctvStreamPayload } from "./cctvTypes";

/**
 * 경기도교통정보센터(GITS, gits.gg.go.kr) 실시간 CCTV 기본 연동.
 *
 * - 별도 인증키 없이 안양시 시내 교차로(안양시청사거리·범계역사거리·인덕원사거리·
 *   안양역삼거리·박달우회도로·석수IC·일직JC·평촌IC 등) 56대를 통합 제공한다.
 * - AWS/Vercel 클라우드 환경에서도 안정적으로 HTTPS HLS(.m3u8, CORS 허용) 실시간
 *   동영상을 수신할 수 있으며, 15분 공용 L1+L2 캐시로 동시 접속 부하를 흡수한다.
 */

const GITS_LIST_URL = "https://gits.gg.go.kr/web/map/webLoadCCTVData.do";
const GITS_POPUP_BASE = "https://gits.gg.go.kr/web/popup/webCctvPopup.do";
const UA = "Mozilla/5.0 (compatible; AnyangInside/1.0)";

interface RawGitsCam {
  gitsId: string;
  name: string;
  lat: number;
  lng: number;
}

/** gits.gg.go.kr 안양시 경계 내 실측 검증 완료 56대 스냅샷 (상류 일시 지연 시 즉시 폴백) */
const FALLBACK_RAW: RawGitsCam[] = [
  { gitsId: "60064", name: "안양시청사거리", lat: 37.392807, lng: 126.955223 },
  { gitsId: "60056", name: "범계역사거리", lat: 37.388935, lng: 126.951889 },
  { gitsId: "60079", name: "범계사거리", lat: 37.389149, lng: 126.948525 },
  { gitsId: "60063", name: "평촌역사거리", lat: 37.395355, lng: 126.96386 },
  { gitsId: "60077", name: "인덕원사거리", lat: 37.402252, lng: 126.976242 },
  { gitsId: "1797", name: "인덕원사거리(광역)", lat: 37.402199, lng: 126.976686 },
  { gitsId: "1714", name: "인덕원사거리(과천)", lat: 37.40243, lng: 126.976585 },
  { gitsId: "60041", name: "안양역삼거리", lat: 37.400482, lng: 126.923004 },
  { gitsId: "60042", name: "중앙사거리", lat: 37.400227, lng: 126.920464 },
  { gitsId: "60107", name: "안양여고사거리", lat: 37.402765, lng: 126.918103 },
  { gitsId: "60074", name: "비산사거리", lat: 37.398491, lng: 126.933189 },
  { gitsId: "60054", name: "운동장사거리", lat: 37.40189, lng: 126.94957 },
  { gitsId: "60055", name: "관양사거리", lat: 37.403015, lng: 126.956918 },
  { gitsId: "60071", name: "관양택지지구사거리", lat: 37.406147, lng: 126.969696 },
  { gitsId: "60057", name: "방축사거리", lat: 37.399418, lng: 126.952362 },
  { gitsId: "60068", name: "학운교사거리", lat: 37.398819, lng: 126.944992 },
  { gitsId: "60044", name: "한양스포츠", lat: 37.395253, lng: 126.948799 },
  { gitsId: "60043", name: "부영아파트", lat: 37.398334, lng: 126.956993 },
  { gitsId: "60078", name: "벌말오거리", lat: 37.396729, lng: 126.976776 },
  { gitsId: "60065", name: "민백마을사거리", lat: 37.388294, lng: 126.972359 },
  { gitsId: "60058", name: "백영고교사거리", lat: 37.386585, lng: 126.963379 },
  { gitsId: "60059", name: "자유공원사거리", lat: 37.381268, lng: 126.961426 },
  { gitsId: "60062", name: "호계사거리", lat: 37.370197, lng: 126.957581 },
  { gitsId: "60067", name: "호계구사거리", lat: 37.369011, lng: 126.953194 },
  { gitsId: "60080", name: "현대홈타운사거리", lat: 37.365033, lng: 126.958356 },
  { gitsId: "60061", name: "덕고개사거리", lat: 37.372517, lng: 126.964653 },
  { gitsId: "60069", name: "명학대교사거리", lat: 37.383862, lng: 126.940704 },
  { gitsId: "60076", name: "성결대사거리", lat: 37.383606, lng: 126.934334 },
  { gitsId: "60066", name: "마하주유소", lat: 37.380222, lng: 126.938797 },
  { gitsId: "60075", name: "우체국사거리", lat: 37.394138, lng: 126.924919 },
  { gitsId: "60045", name: "양지1교사거리", lat: 37.395607, lng: 126.914719 },
  { gitsId: "60038", name: "안양대교사거리", lat: 37.408527, lng: 126.913025 },
  { gitsId: "60039", name: "예술공원사거리", lat: 37.415302, lng: 126.917175 },
  { gitsId: "60047", name: "경인교대", lat: 37.42976, lng: 126.916084 },
  { gitsId: "60046", name: "석수육교", lat: 37.434258, lng: 126.90313 },
  { gitsId: "60073", name: "안양육교삼거리", lat: 37.425026, lng: 126.906006 },
  { gitsId: "60040", name: "석수주유소삼거리", lat: 37.421101, lng: 126.906647 },
  { gitsId: "60049", name: "하수종말처리장", lat: 37.419449, lng: 126.894966 },
  { gitsId: "60048", name: "박달우회도로", lat: 37.410709, lng: 126.921631 },
  { gitsId: "60053", name: "박달사거리", lat: 37.402481, lng: 126.91062 },
  { gitsId: "60070", name: "배수지고갯길", lat: 37.399918, lng: 126.910912 },
  { gitsId: "60051", name: "박달동범고개", lat: 37.403248, lng: 126.881706 },
  { gitsId: "60072", name: "충훈2교삼거리", lat: 37.403089, lng: 126.895389 },
  { gitsId: "60050", name: "호현삼거리", lat: 37.405502, lng: 126.887306 },
  { gitsId: "2845", name: "충훈대교", lat: 37.409416, lng: 126.888206 },
  { gitsId: "2165", name: "안양터널", lat: 37.37748, lng: 126.952179 },
  { gitsId: "2579", name: "평촌고가교", lat: 37.382019, lng: 126.966429 },
  { gitsId: "2582", name: "평촌IC", lat: 37.380683, lng: 126.96993 },
  { gitsId: "8467", name: "[일산]수리터널(일산외부2)", lat: 37.372886, lng: 126.905336 },
  { gitsId: "8229", name: "[일산]수암터널(일산 외부1)", lat: 37.37204, lng: 126.90079 },
  { gitsId: "8466", name: "[판교]수리터널(판교외부1)", lat: 37.372359, lng: 126.905572 },
  { gitsId: "8462", name: "[판교]수암터널(판교외부2)", lat: 37.371653, lng: 126.900487 },
  { gitsId: "597", name: "석수IC", lat: 37.424248, lng: 126.90724 },
  { gitsId: "45", name: "일직JC", lat: 37.42361, lng: 126.89556 },
  { gitsId: "47", name: "광명역IC", lat: 37.40389, lng: 126.87889 },
  { gitsId: "94937", name: "광명역2", lat: 37.405303, lng: 126.881794 },
];

const ROAD_PRIORITY: Record<string, number> = {
  "안양 시내 교차로": 0,
  "교량 · 터널 · 우회도로": 1,
  "수도권제1순환선": 2,
  "제2경인 · 서해안고속도로": 3,
};

function classifyGitsCamera(name: string): {
  road: string;
  category: "city" | "expressway" | "highway";
} {
  if (/평촌IC|수리터널|수암터널/.test(name)) {
    return { road: "수도권제1순환선", category: "highway" };
  }
  if (/석수IC|일직JC|광명역IC|^광명역2$/.test(name)) {
    return { road: "제2경인 · 서해안고속도로", category: "highway" };
  }
  if (/안양터널|박달우회도로|범고개|고갯길|충훈대교|평촌고가교|석수육교/.test(name)) {
    return { road: "교량 · 터널 · 우회도로", category: "expressway" };
  }
  return { road: "안양 시내 교차로", category: "city" };
}

function toCctv(raw: RawGitsCam): Cctv {
  const { road, category } = classifyGitsCamera(raw.name);
  const displayName =
    raw.gitsId === "1797" && raw.name === "인덕원사거리" ? "인덕원사거리(광역)" : raw.name;
  return {
    id: `gits:${raw.gitsId}`,
    gitsId: raw.gitsId,
    name: displayName,
    road,
    category,
    lat: raw.lat,
    lng: raw.lng,
  };
}

function sortCameras(list: Cctv[]): Cctv[] {
  return [...list].sort(
    (a, b) =>
      (ROAD_PRIORITY[a.road] ?? 9) - (ROAD_PRIORITY[b.road] ?? 9) ||
      a.name.localeCompare(b.name, "ko"),
  );
}

export const ANYANG_GITS_FALLBACK: Cctv[] = sortCameras(FALLBACK_RAW.map(toCctv));

/** 안양시 경계 내 경기도교통정보센터(GITS) CCTV 전체 목록 조회 (12시간 공용 캐시 + 정적 폴백) */
export async function fetchAnyangGitsCctvs(): Promise<Cctv[]> {
  try {
    const cached = await fetchWithSharedCache<Cctv[]>({
      key: "gits:anyang-cctv-list:v2",
      ttlMs: 12 * 3600_000,
      staleMaxMs: 7 * 24 * 3600_000,
      failCooldownMs: 5 * 60_000,
      provider: "gits",
      fetcher: async () => {
        const res = await timedFetch(GITS_LIST_URL, { headers: { "User-Agent": UA } }, 7_000);
        if (!res.ok) throw new Error(`gits list ${res.status}`);
        const text = await res.text();
        const found: Cctv[] = [];
        const seen = new Set<string>();
        for (const row of text.trim().split("@")) {
          const parts = row.trim().split("/");
          if (parts.length < 4) continue;
          const gitsId = parts[0].trim();
          const name = parts[1].trim();
          const lng = Number(parts[2]);
          const lat = Number(parts[3]);
          if (
            !/^\d{1,10}$/.test(gitsId) ||
            !name ||
            !Number.isFinite(lat) ||
            !Number.isFinite(lng)
          ) {
            continue;
          }
          if (seen.has(gitsId) || !isInsideAnyang(lat, lng)) continue;
          seen.add(gitsId);
          found.push(
            toCctv({
              gitsId,
              name,
              lat: Number(lat.toFixed(6)),
              lng: Number(lng.toFixed(6)),
            }),
          );
        }
        if (found.length < 10) throw new Error("gits list too small");
        return { value: sortCameras(found) };
      },
    });
    return cached.value;
  } catch (e) {
    console.warn("[gits:list:fallback]", e instanceof Error ? e.message : e);
    return ANYANG_GITS_FALLBACK;
  }
}

function isAllowedStreamHost(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase();
    return (
      h === "gitsview.gg.go.kr" ||
      h.endsWith(".gg.go.kr") ||
      h.endsWith(".ktict.co.kr") ||
      h.endsWith(".its.go.kr")
    );
  } catch {
    return false;
  }
}

interface GitsPopupMeta {
  hlsEp?: string;
  directUrl?: string;
  provider: string;
}

/**
 * 카메라 ID → gitsview HLS 엔드포인트/제공처 매핑을 24시간 공용 캐시로 보관한다.
 * 카메라의 gitsview 엔드포인트 경로는 고정되어 있으므로 팝업 HTML 재요청을 없애
 * 응답 속도와 안정성을 크게 높인다.
 */
async function resolveGitsPopupMeta(gitsId: string, popupUrl: string): Promise<GitsPopupMeta> {
  const cached = await fetchWithSharedCache<GitsPopupMeta>({
    key: `gits:popup:${gitsId}`,
    ttlMs: 24 * 3600_000,
    staleMaxMs: 7 * 24 * 3600_000,
    failCooldownMs: 5_000,
    fetcher: async () => {
      const popupRes = await timedFetch(
        popupUrl,
        { headers: { "User-Agent": UA, Referer: "https://gits.gg.go.kr/" } },
        12_000,
      );
      if (!popupRes.ok) throw new Error(`gits popup ${popupRes.status}`);
      const html = await popupRes.text();

      const provMatch = html.match(/<span>([^<]{2,40}제공[^<]{0,20})<\/span>/);
      const provider = provMatch ? provMatch[1].trim() : "경기도교통정보센터 제공";

      const hlsMatch = html.match(/(?:https?:)?\/\/gitsview\.gg\.go\.kr\/[^"'\s<>]+!hls/);
      const hlsEp = hlsMatch
        ? hlsMatch[0].startsWith("//")
          ? `https:${hlsMatch[0]}`
          : hlsMatch[0]
        : undefined;

      const vidMatch = html.match(/var\s+videoUrl\s*=\s*["']([^"']+)["']/);
      const directUrl = vidMatch ? vidMatch[1].replace(/^http:/, "https:") : undefined;

      if (!hlsEp && !directUrl) {
        throw new Error("경기 CCTV 스트림 엔드포인트를 찾지 못했습니다.");
      }
      return { value: { hlsEp, directUrl, provider } };
    },
  });
  return cached.value;
}

/**
 * 경기도교통정보센터(GITS) 카메라 ID 의 실시간 HLS(.m3u8) 스트림 주소를 해석한다.
 * 발급된 서명 URL 은 약 120분 유효하므로 15분 공용 L1+L2 캐시로 다중 접속을 병합한다.
 */
export async function resolveGitsStream(cam: Cctv): Promise<CctvStreamPayload> {
  const gitsId = cam.gitsId;
  if (!gitsId || !/^\d{1,10}$/.test(gitsId)) {
    throw new Error("유효한 경기 CCTV ID가 아닙니다.");
  }

  const popupUrl = `${GITS_POPUP_BASE}?cctvId=${encodeURIComponent(gitsId)}`;

  const cached = await fetchWithSharedCache<CctvStreamPayload>({
    key: `gits:stream:${gitsId}`,
    ttlMs: 15 * 60_000,
    staleMaxMs: 90 * 60_000,
    failCooldownMs: 5_000,
    fetcher: async () => {
      const meta = await resolveGitsPopupMeta(gitsId, popupUrl);

      // 1) HLS(.m3u8) 서명 스트림 주소 조회
      if (meta.hlsEp) {
        const m3u8Res = await timedFetch(
          meta.hlsEp,
          { headers: { "User-Agent": UA, Referer: "https://gits.gg.go.kr/" } },
          12_000,
        );
        if (!m3u8Res.ok) throw new Error(`gits hls ${m3u8Res.status}`);
        let streamUrl = (await m3u8Res.text()).trim();
        if (streamUrl.startsWith("http://cctvsec.ktict.co.kr")) {
          streamUrl = streamUrl.replace(/^http:\/\//, "https://");
        }
        if (isAllowedStreamHost(streamUrl) && streamUrl.includes(".m3u8")) {
          return {
            value: {
              id: cam.id,
              name: cam.name,
              road: cam.road,
              streamUrl,
              format: "hls",
              provider: meta.provider,
              popupUrl,
            },
          };
        }
      }

      // 2) 보조: 직접 videoUrl(MP4/HLS)
      if (meta.directUrl && isAllowedStreamHost(meta.directUrl)) {
        return {
          value: {
            id: cam.id,
            name: cam.name,
            road: cam.road,
            streamUrl: meta.directUrl,
            format: meta.directUrl.includes(".m3u8") ? "hls" : "mp4",
            provider: meta.provider,
            popupUrl,
          },
        };
      }

      throw new Error("경기 CCTV 스트림 주소를 찾지 못했습니다.");
    },
  });

  return cached.value;
}
