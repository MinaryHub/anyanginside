/**
 * 안양시 특색 정보 레이어 및 3D 공간 연출 데이터 모듈.
 *
 * 출처·근거:
 * - 안양9경 (2021년 지정): 안양시청 문화관광 공식 안내 (anyang.go.kr/tour)
 * - APAP (안양공공예술프로젝트): 안양문화예술재단 / apap.or.kr
 * - 평촌 1기 신도시 재건축 선도지구 (A-17·A-18·A-19): 노후계획도시 정비 특별법 선도지구 발표·고시 자료
 * - 31개 행정동 경계(만안구 14동 / 동안구 17동): 통계청 SGIS (DONG_BOUNDARIES)
 * - 경부선(1호선) 선로: Overture Maps 실측 (LINE1_TRACK)
 * - 수변 방재 상태: 실시간 기상청 강수량·특보로부터만 산출 (가공 수위 수치 미표시)
 */

import { DONG_BOUNDARIES } from "./dong-boundaries";
import { LINE1_TRACK } from "./transit3d";
import type { ShelterItem, WeatherNow } from "./types";

export type RiverSeasonMode = "auto" | "spring" | "summer" | "autumn" | "winter";
export type ResolvedRiverSeason = Exclude<RiverSeasonMode, "auto">;
export type LifeRhythmMode = "auto" | "off" | "commute" | "academy" | "market" | "matchday";
export type WeatherPreviewMode = "auto" | "clear" | "rain" | "snow";
export type WinterSafetyMode = "auto" | "on" | "off";

export interface AnyangSpecialVisualState {
  /** 만안구(웜톤) vs 동안구(쿨톤) 구역 대비 오버레이 */
  districtContrast: boolean;
  /** 경부선(1호선) 지하화 & 상부 선형공원 프리뷰 */
  railUnderground: boolean;
  /** 미래철도 지하 투시(X-Ray) + 인덕원 4중 환승 링 */
  railXray: boolean;
  /** 평촌 선도지구 3D 매스 프리뷰 진행률 (0 = 현재 높이, 1 = 목표 재건축 매스) */
  redevMassProgress: number;
  /** 안양천·학의천 계절 팔레트 */
  riverSeason: RiverSeasonMode;
  /** 안양 생활 리듬(출퇴근·학원가·시장·경기일) 펄스 */
  lifeRhythm: LifeRhythmMode;
  /** 스마트도시통합센터 · 안심귀갓길 야간 경로 */
  safeHome: boolean;
  /** APAP 야외 작품 도감 & 예술공원 3D 존 */
  apapZone: boolean;
  /** 3D 지도 날씨 연출 프리뷰 (auto = 실시간 기상청/Open-Meteo 연동) */
  weatherPreview: WeatherPreviewMode;
  /** 겨울철 결빙 취약구간 · 제설함 · 한파쉼터 자동/수동 안전 레이어 */
  winterSafety: WinterSafetyMode;
}

export const DEFAULT_SPECIAL_VISUAL: AnyangSpecialVisualState = {
  districtContrast: false,
  railUnderground: false,
  railXray: false,
  redevMassProgress: 0,
  riverSeason: "auto",
  lifeRhythm: "off",
  safeHome: false,
  apapZone: false,
  weatherPreview: "auto",
  winterSafety: "auto",
};

export function isSnowPrecip(precip: string | null | undefined): boolean {
  return Boolean(precip && /눈|진눈깨비/.test(precip));
}

export function isRainPrecip(precip: string | null | undefined): boolean {
  return Boolean(precip && precip !== "없음" && !isSnowPrecip(precip));
}

export function isWinterSafetyActive(
  mode: WinterSafetyMode | undefined,
  precip?: string | null,
  tempC?: number | null,
  rain1hMm?: number | null,
): boolean {
  if (mode === "on") return true;
  if (mode === "off") return false;
  if (isSnowPrecip(precip)) return true;
  return typeof tempC === "number" && Number.isFinite(tempC) && tempC <= 0 && (rain1hMm ?? 0) > 0;
}

export function resolveEffectiveWeather(
  liveNow: WeatherNow | null | undefined,
  preview: WeatherPreviewMode = "auto",
): {
  weather: WeatherNow | null;
  isPreview: boolean;
  isSnowy: boolean;
  isRainy: boolean;
  previewLabel: string | null;
} {
  if (preview === "auto") {
    const precip = liveNow?.precipitation ?? null;
    return {
      weather: liveNow ?? null,
      isPreview: false,
      isSnowy: isSnowPrecip(precip),
      isRainy: isRainPrecip(precip),
      previewLabel: null,
    };
  }
  const observedAt = liveNow?.observedAt ?? new Date().toISOString();
  if (preview === "snow") {
    return {
      isPreview: true,
      isSnowy: true,
      isRainy: false,
      previewLabel: "설경 미리보기",
      weather: {
        temp: liveNow?.temp != null ? Math.min(liveNow.temp, -1.2) : -1.5,
        humidity: liveNow?.humidity ?? 78,
        rain1h: 1.4,
        snow1h: 1.8,
        windSpeed: liveNow?.windSpeed ?? 2.6,
        windDir: liveNow?.windDir ?? 315,
        precipitation: "눈",
        sky: "흐림",
        observedAt,
      },
    };
  }
  if (preview === "rain") {
    return {
      isPreview: true,
      isSnowy: false,
      isRainy: true,
      previewLabel: "우천 미리보기",
      weather: {
        temp: liveNow?.temp ?? 8.0,
        humidity: liveNow?.humidity ?? 88,
        rain1h: Math.max(liveNow?.rain1h ?? 0, 4.2),
        snow1h: null,
        windSpeed: liveNow?.windSpeed ?? 3.8,
        windDir: liveNow?.windDir ?? 235,
        precipitation: "비",
        sky: "흐림",
        observedAt,
      },
    };
  }
  return {
    isPreview: true,
    isSnowy: false,
    isRainy: false,
    previewLabel: "맑음 미리보기",
    weather: {
      temp: liveNow?.temp ?? 4.0,
      humidity: liveNow?.humidity ?? 45,
      rain1h: 0,
      snow1h: null,
      windSpeed: liveNow?.windSpeed ?? 2.0,
      windDir: liveNow?.windDir ?? 290,
      precipitation: "없음",
      sky: "맑음",
      observedAt,
    },
  };
}

export interface Anyang9View {
  id: string;
  order: number;
  name: string;
  shortName: string;
  dong: string;
  address: string;
  lat: number;
  lng: number;
  color: string;
  summary: string;
  tip: string;
  isSunsetView?: boolean;
  camera?: { zoom: number; pitch: number; bearing: number };
}

export const ANYANG_9_VIEWS: Anyang9View[] = [
  {
    id: "v1-artpark",
    order: 1,
    name: "안양예술공원",
    shortName: "예술공원",
    dong: "석수1동",
    address: "예술공원로 일대",
    lat: 37.4193,
    lng: 126.9255,
    color: "#d946ef",
    summary: "삼성산 계곡과 국내외 유명 건축가·예술가의 APAP 야외 작품이 어우러진 안양 대표 문화 휴식처입니다.",
    tip: "김중업건축박물관부터 안양파빌리온·전망대까지 도보 코스가 인기입니다.",
    camera: { zoom: 15.6, pitch: 58, bearing: 18 },
  },
  {
    id: "v2-anyangcheon",
    order: 2,
    name: "안양천",
    shortName: "안양천",
    dong: "비산1동·안양1동",
    address: "안양천 쌍개울 일대",
    lat: 37.3972,
    lng: 126.9318,
    color: "#10b981",
    summary: "안양천과 학의천이 합류하는 쌍개울을 중심으로 사계절 꽃길과 자전거길이 이어지는 생태 수변축입니다.",
    tip: "봄 벚꽃·여름 수변 산책·가을 억새가 계절마다 색다른 풍경을 만듭니다.",
    camera: { zoom: 15.0, pitch: 56, bearing: -12 },
  },
  {
    id: "v3-centralpark",
    order: 3,
    name: "평촌중앙공원",
    shortName: "평촌중앙공원",
    dong: "평안동",
    address: "관평로 149",
    lat: 37.3909,
    lng: 126.9565,
    color: "#22c55e",
    summary: "평촌 신도시 한가운데 자리한 대규모 도심 공원으로 분수·상징조형물·야외무대가 시민 쉼터 역할을 합니다.",
    tip: "주말 차 없는 거리와 평촌1번가 문화의거리까지 도보로 연결됩니다.",
    camera: { zoom: 15.5, pitch: 54, bearing: 8 },
  },
  {
    id: "v4-manghaeam",
    order: 4,
    name: "망해암 일몰",
    shortName: "망해암 일몰",
    dong: "안양2동",
    address: "임곡로 245",
    lat: 37.4116,
    lng: 126.9264,
    color: "#f97316",
    summary: "서쪽 안양 시가지와 수리산 능선 너머로 떨어지는 붉은 낙조가 한눈에 펼쳐지는 안양 최고의 일몰 명소입니다.",
    tip: "버튼을 누르면 서쪽(bearing -82°) 시선과 오늘 실제 일몰 18분 전 태양 각도로 즉시 이동합니다.",
    isSunsetView: true,
    camera: { zoom: 15.2, pitch: 62, bearing: -82 },
  },
  {
    id: "v5-1ststreet",
    order: 5,
    name: "안양1번가",
    shortName: "안양1번가",
    dong: "안양1동",
    address: "장내로·만안로 일대",
    lat: 37.39959,
    lng: 126.92019,
    color: "#f59e0b",
    summary: "안양역과 맞닿은 원도심 대표 청년·상권 거리로, 안양중앙시장과 함께 활기찬 로컬 문화를 이끕니다.",
    tip: "안양역 지하상가에서 나와 만안로·중앙시장까지 이어지는 도보 동선이 핵심입니다.",
    camera: { zoom: 16.0, pitch: 58, bearing: 20 },
  },
  {
    id: "v6-surisan",
    order: 6,
    name: "수리산성지(최경환 성인)",
    shortName: "수리산성지",
    dong: "병목안동",
    address: "병목안로 394",
    lat: 37.3812,
    lng: 126.9008,
    color: "#8b5cf6",
    summary: "수리산 자락에 자리한 천주교 성지로 한국 천주교 박해사와 고요한 숲길이 공존하는 역사 공간입니다.",
    tip: "병목안 시민공원과 이어져 가벼운 트레킹 코스로도 사랑받습니다.",
    camera: { zoom: 15.1, pitch: 60, bearing: -35 },
  },
  {
    id: "v7-beomgye",
    order: 7,
    name: "평촌1번가 문화의거리",
    shortName: "평촌1번가",
    dong: "범계동",
    address: "범계역 2번출구 일대",
    lat: 37.3904,
    lng: 126.9516,
    color: "#ec4899",
    summary: "범계역 앞 보행자 중심 상권으로 다양한 외식·공연·버스킹이 펼쳐지는 동안구 대표 야간 명소입니다.",
    tip: "평촌중앙공원과 직선 보행축으로 이어져 야간 산책 코스로도 좋습니다.",
    camera: { zoom: 16.0, pitch: 58, bearing: -14 },
  },
  {
    id: "v8-byeongmokan",
    order: 8,
    name: "병목안 시민공원",
    shortName: "병목안공원",
    dong: "병목안동",
    address: "병목안로 215",
    lat: 37.38469,
    lng: 126.90925,
    color: "#14b8a6",
    summary: "옛 채석장 절벽을 인공폭포와 잔디광장으로 되살린 생태·휴식 공원으로 수리산 등산의 관문입니다.",
    tip: "봄·여름 시원한 폭포와 캠핑장, 수리산 자락 산책로를 함께 즐길 수 있습니다.",
    camera: { zoom: 15.3, pitch: 58, bearing: -25 },
  },
  {
    id: "v9-manangyo",
    order: 9,
    name: "만안교",
    shortName: "만안교",
    dong: "석수2동",
    address: "석수동 679",
    lat: 37.41449,
    lng: 126.91162,
    color: "#b45309",
    summary: "조선 정조가 효행으로 수원 행차 때 놓은 경기도 유형문화재 석조 아치교로 안양의 역사를 상징합니다.",
    tip: "안양천 산책로와 바로 이어져 천년 역사와 수변 경관을 동시에 만날 수 있습니다.",
    camera: { zoom: 16.1, pitch: 56, bearing: 15 },
  },
];

export interface ApapArtwork {
  id: string;
  title: string;
  artist: string;
  edition: string;
  lat: number;
  lng: number;
  description: string;
}

export const APAP_ARTWORKS: ApapArtwork[] = [
  {
    id: "apap-pavilion",
    title: "안양파빌리온",
    artist: "알바루 시자 비에이라",
    edition: "APAP 1회 (2005)",
    lat: 37.41949,
    lng: 126.92564,
    description: "포르투갈 프리츠커상 수상 건축가 알바루 시자가 설계한 안양예술공원의 상징적 공공건축물입니다.",
  },
  {
    id: "apap-observatory",
    title: "전망대",
    artist: "MVRDV",
    edition: "APAP 1회 (2005)",
    lat: 37.42974,
    lng: 126.92634,
    description: "삼성산 능선 지형을 따라 나선형으로 뻗어 올라가는 MVRDV의 전망 구조물로 안양 전경을 조망합니다.",
  },
  {
    id: "apap-linear-house",
    title: "나무 위의 선으로 된 집",
    artist: "비토 아콘치 스튜디오",
    edition: "APAP 1회 (2005)",
    lat: 37.4209,
    lng: 126.9271,
    description: "계곡 숲속 나무 사이를 강철 프레임 선으로 연결해 자연과 공간의 경계를 허문 설치 작품입니다.",
  },
  {
    id: "apap-1pyeong-tower",
    title: "1평 타워",
    artist: "디디에르 피우자 파우스티노",
    edition: "APAP 1회 (2005)",
    lat: 37.4224,
    lng: 126.9292,
    description: "단 1평의 최소 공간으로 도시 주거와 개인 영역의 의미를 질문하는 수직 조형물입니다.",
  },
  {
    id: "apap-mirror-maze",
    title: "거울 미로",
    artist: "예페 하인",
    edition: "APAP 1회 (2005)",
    lat: 37.4199,
    lng: 126.9234,
    description: "주변 숲과 관람객을 반사하는 거울 기둥으로 이루어진 체험형 야외 공공미술 작품입니다.",
  },
  {
    id: "apap-open-school",
    title: "오픈 스쿨",
    artist: "롯-텍 (LOT-EK)",
    edition: "APAP 3회 (2010)",
    lat: 37.4189,
    lng: 126.9212,
    description: "해상 컨테이너를 재활용해 시민 강연·전시·휴식 공간으로 개방한 업사이클링 파빌리온입니다.",
  },
  {
    id: "apap-open-pavilion",
    title: "오픈파빌리온",
    artist: "매스스터디스",
    edition: "APAP 4회 (2013)",
    lat: 37.4201,
    lng: 126.9268,
    description: "계곡과 산책로 사이에서 시민의 휴식과 만남을 품는 열린 지붕 구조물입니다.",
  },
  {
    id: "apap-paradise",
    title: "지상의 낙원",
    artist: "APAP 6 참여작가",
    edition: "APAP 6회 (2019)",
    lat: 37.4216,
    lng: 126.9248,
    description: "공생의 도시라는 주제 아래 안양예술공원의 자연과 일상 풍경을 재해석한 설치 작품입니다.",
  },
  {
    id: "apap-vanishing-letters",
    title: "사라져가는 문자들의 정원",
    artist: "배영환",
    edition: "APAP 2회 (2007)",
    lat: 37.4185,
    lng: 126.9195,
    description: "사라질 위기에 놓인 세계 각지의 소수 문자를 화단과 돌 위에 새겨 기억을 환기하는 정원 작품입니다.",
  },
  {
    id: "apap-kim-museum",
    title: "김중업건축박물관 · 안양사지",
    artist: "김중업 (옛 유유산업)",
    edition: "APAP 거점",
    lat: 37.41838,
    lng: 126.91817,
    description: "한국 현대건축의 거장 김중업이 설계한 옛 유유산업 공장을 리모델링한 건축박물관이자 APAP 거점입니다.",
  },
];

export const APAP_WALK_PATH: [number, number][] = [
  [37.41838, 126.91817],
  [37.4185, 126.9195],
  [37.4189, 126.9212],
  [37.4199, 126.9234],
  [37.41949, 126.92564],
  [37.4201, 126.9268],
  [37.4209, 126.9271],
  [37.4224, 126.9292],
  [37.4258, 126.9278],
  [37.42974, 126.92634],
];

export const APAP_ART_PARK_POLYGON: [number, number][] = [
  [37.4168, 126.9168],
  [37.4225, 126.9178],
  [37.4312, 126.9242],
  [37.4315, 126.9308],
  [37.4222, 126.9325],
  [37.4169, 126.9276],
  [37.4168, 126.9168],
];

export interface PyeongchonRedevDistrict {
  id: "A-17" | "A-18" | "A-19";
  name: string;
  blockName: string;
  complexes: string;
  currentHouseholds: number;
  targetHouseholds: number;
  maxFloors: number;
  targetHeightM: number;
  scaleFactor: number;
  status: string;
  color: string;
  center: [number, number];
  /** [lat, lng] closing ring */
  polygon: [number, number][];
}

export const PYEONGCHON_REDEV_DISTRICTS: PyeongchonRedevDistrict[] = [
  {
    id: "A-17",
    name: "A-17 선도지구 (귀인블록)",
    blockName: "귀인블록",
    complexes: "꿈마을 금호·한신·라이프·현대",
    currentHouseholds: 1750,
    targetHouseholds: 2875,
    maxFloors: 49,
    targetHeightM: 147,
    scaleFactor: 2.15,
    status: "정비계획 수립 추진",
    color: "#f59e0b",
    center: [37.3855, 126.9682],
    polygon: [
      [37.3838, 126.9662],
      [37.3872, 126.9662],
      [37.3872, 126.9702],
      [37.3838, 126.9702],
      [37.3838, 126.9662],
    ],
  },
  {
    id: "A-18",
    name: "A-18 선도지구 (민백블록)",
    blockName: "민백블록",
    complexes: "꿈마을 우성·건영5·동아·건영3",
    currentHouseholds: 1376,
    targetHouseholds: 2375,
    maxFloors: 45,
    targetHeightM: 135,
    scaleFactor: 2.1,
    status: "특별정비구역 지정 고시 1호 (2025.12)",
    color: "#fb923c",
    center: [37.3838, 126.9638],
    polygon: [
      [37.3818, 126.9615],
      [37.3858, 126.9615],
      [37.3858, 126.9661],
      [37.3818, 126.9661],
      [37.3818, 126.9615],
    ],
  },
  {
    id: "A-19",
    name: "A-19 선도지구 (샘마을)",
    blockName: "샘마을",
    complexes: "샘마을 임광·우방·쌍용·대우·한양",
    currentHouseholds: 2334,
    targetHouseholds: 3600,
    maxFloors: 48,
    targetHeightM: 144,
    scaleFactor: 2.05,
    status: "특별정비구역 지정 추진",
    color: "#eab308",
    center: [37.3774, 126.9668],
    polygon: [
      [37.3745, 126.9635],
      [37.3802, 126.9635],
      [37.3802, 126.9700],
      [37.3745, 126.9700],
      [37.3745, 126.9635],
    ],
  },
];

function pointInRing(lat: number, lng: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function getRedevDistrictForPoint(lat: number, lng: number): PyeongchonRedevDistrict | null {
  for (const d of PYEONGCHON_REDEV_DISTRICTS) {
    if (pointInRing(lat, lng, d.polygon)) return d;
  }
  return null;
}

export interface AnyangLifeZone {
  id: string;
  name: string;
  category: "academy" | "market" | "rodeo" | "stadium" | "culture" | "commute";
  lat: number;
  lng: number;
  radiusM: number;
  color: string;
  peakHours: string;
  summary: string;
}

export const ANYANG_LIFE_ZONES: AnyangLifeZone[] = [
  {
    id: "lz-academy",
    name: "평촌 학원가",
    category: "academy",
    lat: 37.38395,
    lng: 126.96035,
    radiusM: 420,
    color: "#38bdf8",
    peakHours: "평일 16:00~22:30",
    summary: "수도권 남부 최대 학원 밀집지 중 하나로, 하교·귀가 시간대 셔틀·학원 수요가 집중됩니다.",
  },
  {
    id: "lz-market",
    name: "안양중앙시장 (곱창·떡볶이 골목)",
    category: "market",
    lat: 37.39757,
    lng: 126.91975,
    radiusM: 280,
    color: "#f59e0b",
    peakHours: "매일 11:00~21:00",
    summary: "곱창골목·떡볶이골목을 품은 안양 대표 전통시장으로 지역상권과 로컬 미식의 중심입니다.",
  },
  {
    id: "lz-1st",
    name: "안양1번가",
    category: "market",
    lat: 37.39959,
    lng: 126.92019,
    radiusM: 250,
    color: "#fb923c",
    peakHours: "오후 14:00~22:00",
    summary: "안양역과 이어진 원도심 청년·패션 상권 중심가입니다.",
  },
  {
    id: "lz-beomgye",
    name: "범계 로데오거리",
    category: "rodeo",
    lat: 37.3904,
    lng: 126.9516,
    radiusM: 310,
    color: "#ec4899",
    peakHours: "매일 17:00~23:30",
    summary: "4호선 범계역 앞 동안구 최대 상권·문화의거리입니다.",
  },
  {
    id: "lz-stadium",
    name: "FC안양 · 안양종합운동장",
    category: "stadium",
    lat: 37.40505,
    lng: 126.94626,
    radiusM: 390,
    color: "#7c3aed",
    peakHours: "홈경기일 13:00~21:00",
    summary: "시민구단 FC안양의 홈구장으로, 경기일마다 보라색 응원 열기가 도시를 채웁니다.",
  },
  {
    id: "lz-artscenter",
    name: "안양아트센터",
    category: "culture",
    lat: 37.3886,
    lng: 126.9301,
    radiusM: 240,
    color: "#14b8a6",
    peakHours: "공연일 14:00~21:30",
    summary: "수리홀·관악홀을 갖춘 안양의 대표 공연·전시 문화 복합시설입니다.",
  },
  {
    id: "lz-indeogwon",
    name: "인덕원 광역환승축",
    category: "commute",
    lat: 37.40163,
    lng: 126.97697,
    radiusM: 380,
    color: "#06b6d4",
    peakHours: "출퇴근 07:00~09:30 / 18:00~20:30",
    summary: "4호선과 향후 GTX-C·인동선·월판선이 모이는 안양 동부 광역교통 허브입니다.",
  },
  {
    id: "lz-anyangst",
    name: "안양역 광역환승축",
    category: "commute",
    lat: 37.40067,
    lng: 126.92383,
    radiusM: 340,
    color: "#0ea5e9",
    peakHours: "출퇴근 07:00~09:30 / 18:00~20:30",
    summary: "경부선 1호선과 만안·동안 버스 노선이 교차하는 서부 교통 관문입니다.",
  },
];

export interface RiverPalette {
  id: ResolvedRiverSeason;
  label: string;
  outerColor: string;
  coreColor: string;
  shimmerColor: string;
  opacity: number;
}

export const RIVER_SEASON_PALETTES: Record<ResolvedRiverSeason, RiverPalette> = {
  spring: {
    id: "spring",
    label: "봄 · 벚꽃 수변",
    outerColor: "#f9a8d4",
    coreColor: "#38bdf8",
    shimmerColor: "#fdf2f8",
    opacity: 0.72,
  },
  summer: {
    id: "summer",
    label: "여름 · 청록 생태수변",
    outerColor: "#10b981",
    coreColor: "#06b6d4",
    shimmerColor: "#a7f3d0",
    opacity: 0.78,
  },
  autumn: {
    id: "autumn",
    label: "가을 · 억새·단풍 수변",
    outerColor: "#f59e0b",
    coreColor: "#0284c7",
    shimmerColor: "#fef3c7",
    opacity: 0.74,
  },
  winter: {
    id: "winter",
    label: "겨울 · 빙결 블루",
    outerColor: "#93c5fd",
    coreColor: "#1d4ed8",
    shimmerColor: "#e0f2fe",
    opacity: 0.7,
  },
};

export function resolveRiverSeason(mode: RiverSeasonMode, date = new Date()): ResolvedRiverSeason {
  if (mode !== "auto") return mode;
  const month = date.getMonth() + 1;
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

export interface RiverSafetyStatus {
  level: "normal" | "caution" | "warning";
  label: string;
  color: string;
  basis: string;
  pulse: boolean;
}

/** 실제 기상청 강수량·강수형태·기온·특보 건수만으로 하천 안전 상태를 판별한다 (임의 수위 수치 금지) */
export function deriveRiverSafetyStatus(
  rain1hMm: number | null | undefined,
  alertsCount = 0,
  precip?: string | null,
  tempC?: number | null,
): RiverSafetyStatus {
  const rain = typeof rain1hMm === "number" && Number.isFinite(rain1hMm) ? rain1hMm : 0;
  if (rain >= 15 || (alertsCount > 0 && rain >= 5)) {
    return {
      level: "warning",
      label: "통제 주의 · 강한 강수",
      color: "#ef4444",
      basis: `실측 1시간 강수 ${rain.toFixed(1)}mm${alertsCount > 0 ? ` · 특보 ${alertsCount}건` : ""}`,
      pulse: true,
    };
  }
  if (rain >= 3 || alertsCount > 0) {
    return {
      level: "caution",
      label: "산책 주의 · 우천/특보",
      color: "#f59e0b",
      basis: `실측 1시간 강수 ${rain.toFixed(1)}mm${alertsCount > 0 ? ` · 특보 ${alertsCount}건` : ""}`,
      pulse: true,
    };
  }
  const hasTemp = typeof tempC === "number" && Number.isFinite(tempC);
  if (isSnowPrecip(precip) || (hasTemp && tempC <= 0 && rain > 0)) {
    return {
      level: "caution",
      label: "산책 주의 · 강설/결빙",
      color: "#0284c7",
      basis: isSnowPrecip(precip)
        ? `실측 ${precip}${hasTemp ? ` (${tempC}°C)` : ""} · 수변 산책로 미끄럼 유의`
        : `영하권 강수(${tempC}°C · ${rain.toFixed(1)}mm) · 결빙 유의`,
      pulse: true,
    };
  }
  return {
    level: "normal",
    label: "평상 · 산책 적합",
    color: "#10b981",
    basis: rain > 0 ? `실측 1시간 강수 ${rain.toFixed(1)}mm · 특보 없음` : "실측 강수 없음 · 기상특보 없음",
    pulse: false,
  };
}

export interface AnyangRiverPoint {
  id: string;
  name: string;
  stream: "안양천" | "학의천";
  lat: number;
  lng: number;
  note: string;
}

export const ANYANG_RIVER_POINTS: AnyangRiverPoint[] = [
  {
    id: "rv-ssanggaeul",
    name: "쌍개울 (안양천·학의천 합류)",
    stream: "안양천",
    lat: 37.39455,
    lng: 126.93769,
    note: "두 하천이 만나는 핵심 합류부로 집중호우 시 산책로 진입 통제 기준 지점입니다.",
  },
  {
    id: "rv-bisan-bridge",
    name: "비산교 하부 수변",
    stream: "안양천",
    lat: 37.40078,
    lng: 126.92801,
    note: "만안구·동안구를 잇는 핵심 교량 하부 자전거길·징검다리 구간입니다.",
  },
  {
    id: "rv-manangyo",
    name: "만안교 수변 구간",
    stream: "안양천",
    lat: 37.41449,
    lng: 126.91162,
    note: "역사적 석교와 안양천 생태 습지가 만나는 북부 수변 거점입니다.",
  },
  {
    id: "rv-seoksu",
    name: "석수 안양천 생태공원",
    stream: "안양천",
    lat: 37.4228,
    lng: 126.9012,
    note: "서울 경계로 이어지는 하류부 저류·산책 구간입니다.",
  },
  {
    id: "rv-hagui-burim",
    name: "학의천 부림·관양 구간",
    stream: "학의천",
    lat: 37.4021,
    lng: 126.95716,
    note: "평촌 주거지와 맞닿은 대표 도심 산책로·러닝 코스 구간입니다.",
  },
  {
    id: "rv-hagui-indeogwon",
    name: "학의천 인덕원 수변",
    stream: "학의천",
    lat: 37.39857,
    lng: 126.97305,
    note: "의왕·과천 방향에서 유입되는 학의천 상류부 구간입니다.",
  },
];

export const SMART_CITY_CENTER = {
  id: "smart-city-center",
  name: "안양시 스마트도시통합센터",
  lat: 37.3935,
  lng: 126.9542,
  dong: "부림동 (안양시청 옆)",
  summary: "방범 CCTV·교통·재난·안전귀가 앱을 24시간 통합 관제하는 대한민국 대표 스마트도시 허브입니다.",
};

export interface SafeHomeRoute {
  id: string;
  name: string;
  dong: string;
  summary: string;
  pts: [number, number][];
}

export const ANYANG_SAFE_HOME_ROUTES: SafeHomeRoute[] = [
  {
    id: "sh-anyang1",
    name: "안양역 → 안양1번가·중앙시장 안심귀갓길",
    dong: "안양1동·안양4동",
    summary: "비상벨·고조도 LED·스마트 CCTV 집중 관제 구간",
    pts: [
      [37.40067, 126.92383],
      [37.39959, 126.92019],
      [37.39757, 126.91975],
      [37.3948, 126.9182],
    ],
  },
  {
    id: "sh-myeonghak",
    name: "명학역 → 성결대·안양6동 안심귀갓길",
    dong: "명학동·안양6동",
    summary: "대학가·다세대 밀집 지역 야간 순찰 연계 구간",
    pts: [
      [37.38598, 126.93517],
      [37.3842, 126.9316],
      [37.3812, 126.9288],
      [37.3794, 126.9265],
    ],
  },
  {
    id: "sh-gwanak",
    name: "관악역 → 석수동·예술공원 입구 안심귀갓길",
    dong: "석수1동·석수2동",
    summary: "야간 통학·귀가 보행자 우선 CCTV 집중 구간",
    pts: [
      [37.41912, 126.90901],
      [37.4184, 126.9135],
      [37.41838, 126.91817],
      [37.41949, 126.92564],
    ],
  },
  {
    id: "sh-beomgye",
    name: "범계역 → 평촌중앙공원·학원가 안심귀갓길",
    dong: "범계동·평안동",
    summary: "야간 하원 학생·시민 보행 안전 집중 구간",
    pts: [
      [37.38982, 126.9507],
      [37.3904, 126.9542],
      [37.3886, 126.9585],
      [37.38395, 126.96035],
    ],
  },
  {
    id: "sh-pyeongchon",
    name: "평촌역 → 스마트도시통합센터·학의천 연결길",
    dong: "부림동·관양동",
    summary: "시청·스마트도시통합센터 인접 시범 안심 보행축",
    pts: [
      [37.39427, 126.96387],
      [37.3941, 126.9592],
      [37.3935, 126.9542],
      [37.3992, 126.9554],
    ],
  },
  {
    id: "sh-indeogwon",
    name: "인덕원역 → 관양동 주거지 안심귀갓길",
    dong: "인덕원동·관양동",
    summary: "역세권 귀가 동선·비상벨 연계 관제 구간",
    pts: [
      [37.40163, 126.97697],
      [37.4024, 126.9718],
      [37.4036, 126.9668],
      [37.4062, 126.9632],
    ],
  },
];

const MANAN_DONGS = new Set([
  "안양1동",
  "안양2동",
  "안양3동",
  "안양4동",
  "안양5동",
  "안양6동",
  "안양7동",
  "명학동",
  "병목안동",
  "석수1동",
  "석수2동",
  "충훈동",
  "박달동",
  "호현동",
]);

const DONGAN_DONGS = new Set([
  "비산1동",
  "비산2동",
  "비산3동",
  "부흥동",
  "달안동",
  "관양동",
  "인덕원동",
  "부림동",
  "평촌동",
  "평안동",
  "귀인동",
  "호계1동",
  "호계2동",
  "호계3동",
  "범계동",
  "신촌동",
  "갈산동",
]);

export type AnyangSpecialSelection =
  | { kind: "anyang9"; item: Anyang9View }
  | { kind: "apap"; item: ApapArtwork }
  | { kind: "redev"; item: PyeongchonRedevDistrict }
  | { kind: "life"; item: AnyangLifeZone }
  | { kind: "river"; item: AnyangRiverPoint }
  | { kind: "safe"; item: SafeHomeRoute }
  | { kind: "winter"; item: AnyangWinterHotspot }
  | { kind: "smartcenter" };

// ── GeoJSON builders ──────────────────────────────────────────────────────────

function makeCircleRing(lat: number, lng: number, radiusM: number, steps = 40): [number, number][] {
  const mPerLat = 111_132;
  const mPerLng = 88_650;
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const ang = (i / steps) * Math.PI * 2;
    out.push([lng + (Math.cos(ang) * radiusM) / mPerLng, lat + (Math.sin(ang) * radiusM) / mPerLat]);
  }
  return out;
}

export function buildAnyang9GeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ANYANG_9_VIEWS.map((v) => ({
      type: "Feature",
      properties: {
        id: v.id,
        order: v.order,
        name: v.name,
        shortName: `${v.order}. ${v.shortName}`,
        dong: v.dong,
        color: v.color,
        isSunsetView: !!v.isSunsetView,
      },
      geometry: { type: "Point", coordinates: [v.lng, v.lat] },
    })),
  };
}

export function buildApapArtworksGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: APAP_ARTWORKS.map((a) => ({
      type: "Feature",
      properties: {
        id: a.id,
        title: a.title,
        artist: a.artist,
        edition: a.edition,
      },
      geometry: { type: "Point", coordinates: [a.lng, a.lat] },
    })),
  };
}

export function buildApapZoneGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { kind: "zone", name: "안양예술공원 · APAP 아트존" },
        geometry: {
          type: "Polygon",
          coordinates: [APAP_ART_PARK_POLYGON.map(([lat, lng]) => [lng, lat])],
        },
      },
      {
        type: "Feature",
        properties: { kind: "walk", name: "APAP 야외 작품 산책 코스" },
        geometry: {
          type: "LineString",
          coordinates: APAP_WALK_PATH.map(([lat, lng]) => [lng, lat]),
        },
      },
    ],
  };
}

export function buildRedevDistrictsGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: [
      ...PYEONGCHON_REDEV_DISTRICTS.map((d) => ({
        type: "Feature" as const,
        properties: {
          kind: "poly",
          id: d.id,
          name: d.name,
          blockName: d.blockName,
          label: `${d.id} ${d.blockName} · 최고 ${d.maxFloors}층`,
          color: d.color,
          currentHouseholds: d.currentHouseholds,
          targetHouseholds: d.targetHouseholds,
          maxFloors: d.maxFloors,
        },
        geometry: {
          type: "Polygon" as const,
          coordinates: [d.polygon.map(([lat, lng]) => [lng, lat])],
        },
      })),
      ...PYEONGCHON_REDEV_DISTRICTS.map((d) => ({
        type: "Feature" as const,
        properties: {
          kind: "label",
          id: d.id,
          name: d.name,
          label: `${d.id} ${d.blockName} (${d.maxFloors}F)`,
          color: d.color,
        },
        geometry: { type: "Point" as const, coordinates: [d.center[1], d.center[0]] },
      })),
    ],
  };
}

export function resolveLifeRhythmMode(mode: LifeRhythmMode, date = new Date()): Exclude<LifeRhythmMode, "auto" | "off"> | null {
  if (mode === "off") return null;
  if (mode !== "auto") return mode;
  const h = date.getHours();
  if ((h >= 7 && h < 10) || (h >= 18 && h < 20)) return "commute";
  if (h >= 20 && h < 23) return "academy";
  if (h >= 11 && h < 18) return "market";
  return "matchday";
}

export function buildLifeRhythmGeoJSON(mode: LifeRhythmMode, now = new Date()): GeoJSON.FeatureCollection {
  const active = resolveLifeRhythmMode(mode, now);
  if (!active) return { type: "FeatureCollection", features: [] };

  const matchIds = (z: AnyangLifeZone): boolean => {
    if (active === "commute") return z.category === "commute";
    if (active === "academy") return z.category === "academy" || z.category === "rodeo";
    if (active === "market") return z.category === "market" || z.category === "rodeo";
    if (active === "matchday") return z.category === "stadium" || z.category === "culture";
    return false;
  };

  const zones = ANYANG_LIFE_ZONES.filter(matchIds);
  const features: GeoJSON.Feature[] = [];
  for (const z of zones) {
    features.push({
      type: "Feature",
      properties: { kind: "zone", id: z.id, name: z.name, color: z.color, peakHours: z.peakHours },
      geometry: { type: "Polygon", coordinates: [makeCircleRing(z.lat, z.lng, z.radiusM, 36)] },
    });
    features.push({
      type: "Feature",
      properties: { kind: "label", id: z.id, name: z.name, color: z.color },
      geometry: { type: "Point", coordinates: [z.lng, z.lat] },
    });
  }
  return { type: "FeatureCollection", features };
}

export function buildSafeHomeGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: [
      ...ANYANG_SAFE_HOME_ROUTES.map((r) => ({
        type: "Feature" as const,
        properties: { kind: "route", id: r.id, name: r.name, dong: r.dong },
        geometry: {
          type: "LineString" as const,
          coordinates: r.pts.map(([lat, lng]) => [lng, lat]),
        },
      })),
      {
        type: "Feature",
        properties: { kind: "center", id: SMART_CITY_CENTER.id, name: SMART_CITY_CENTER.name },
        geometry: {
          type: "Point",
          coordinates: [SMART_CITY_CENTER.lng, SMART_CITY_CENTER.lat],
        },
      },
    ],
  };
}

export function buildRiverPointsGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ANYANG_RIVER_POINTS.map((p) => ({
      type: "Feature",
      properties: { id: p.id, name: p.name, stream: p.stream },
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
    })),
  };
}

/** 31개 행정동 실측 경계(DONG_BOUNDARIES)를 만안구(웜톤) vs 동안구(쿨톤)로 구분한 GeoJSON */
export function buildDistrictContrastGeoJSON(): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const [dong, ring] of Object.entries(DONG_BOUNDARIES)) {
    const district = MANAN_DONGS.has(dong) ? "manan" : DONGAN_DONGS.has(dong) ? "dongan" : null;
    if (!district) continue;
    const coords: [number, number][] = ring.map(([lat, lng]) => [lng, lat]);
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first && last && (first[0] !== last[0] || first[1] !== last[1])) {
      coords.push(first);
    }
    features.push({
      type: "Feature",
      properties: {
        dong,
        district,
        color: district === "manan" ? "#f59e0b" : "#0ea5e9",
      },
      geometry: { type: "Polygon", coordinates: [coords] },
    });
  }
  return { type: "FeatureCollection", features };
}

/** 경부선 지하화 상부 선형공원 프리뷰(LINE1_TRACK 주변 녹지 회랑) */
export function buildRailUndergroundParkGeoJSON(): GeoJSON.FeatureCollection {
  const coords: [number, number][] = LINE1_TRACK.map(([lat, lng]) => [lng, lat]);
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { name: "경부선 지하화 상부 선형공원 프리뷰" },
        geometry: { type: "LineString", coordinates: coords },
      },
    ],
  };
}

/** 인덕원역(4호선·GTX-C·인동선·월판선) 4중 환승 링 GeoJSON */
export function buildIndeogwonQuadNodeGeoJSON(): GeoJSON.FeatureCollection {
  const lat = 37.40163;
  const lng = 126.97697;
  const rings: { name: string; color: string; radiusM: number }[] = [
    { name: "4호선 (과천선)", color: "#00a5de", radiusM: 120 },
    { name: "GTX-C", color: "#22c55e", radiusM: 210 },
    { name: "동탄~인덕원선", color: "#f97316", radiusM: 300 },
    { name: "월곶~판교선", color: "#a855f7", radiusM: 390 },
  ];
  return {
    type: "FeatureCollection",
    features: [
      ...rings.map((r) => ({
        type: "Feature" as const,
        properties: { kind: "ring", name: r.name, color: r.color },
        geometry: { type: "LineString" as const, coordinates: makeCircleRing(lat, lng, r.radiusM, 48) },
      })),
      {
        type: "Feature",
        properties: { kind: "center", name: "인덕원 4중 환승 허브", color: "#38bdf8" },
        geometry: { type: "Point", coordinates: [lng, lat] },
      },
    ],
  };
}

// ── 겨울철·악천후 시민 안전 레이어 (상습 결빙 취약구간 · 제설함 · 한파쉼터) ──

export interface AnyangWinterHotspot {
  id: string;
  name: string;
  dong: string;
  riskType: "급경사 고갯길" | "터널 입출구" | "하천 횡단교량" | "산악 응달도로";
  summary: string;
  snowBoxHint: string;
  cctvGitsId: string;
  cctvName: string;
  lat: number;
  lng: number;
  /** [lng, lat][] */
  coordinates: [number, number][];
}

export interface AnyangSnowBox {
  id: string;
  name: string;
  dong: string;
  lat: number;
  lng: number;
}

export const ANYANG_ICY_HOTSPOTS: AnyangWinterHotspot[] = [
  {
    id: "ws-bakdal-bypass",
    name: "박달우회도로 고갯길",
    dong: "박달동",
    riskType: "급경사 고갯길",
    summary: "경사도와 곡선 구간이 길어 강설·새벽 영하권 시 블랙아이스가 가장 먼저 형성되는 만안구 핵심 취약구간입니다.",
    snowBoxHint: "박달우회도로 고갯마루 · 박달사거리 방면 갓길 제설함 2개소",
    cctvGitsId: "60048",
    cctvName: "박달우회도로",
    lat: 37.4107,
    lng: 126.9216,
    coordinates: [
      [126.9178, 37.4078],
      [126.9201, 37.4095],
      [126.9216, 37.4107],
      [126.9234, 37.4126],
    ],
  },
  {
    id: "ws-beomgogae",
    name: "박달동 범고개·배수지고갯길",
    dong: "박달2동",
    riskType: "급경사 고갯길",
    summary: "광명 방면 연결 고갯길로 일조량이 적고 경사가 급해 적설 시 서행 및 월동장구 확인이 필요합니다.",
    snowBoxHint: "범고개 정상부 · 배수지 고갯길 입구 제설함",
    cctvGitsId: "60051",
    cctvName: "박달동범고개",
    lat: 37.4032,
    lng: 126.8817,
    coordinates: [
      [126.8789, 37.4038],
      [126.8817, 37.4032],
      [126.8852, 37.4043],
      [126.8873, 37.4055],
    ],
  },
  {
    id: "ws-manghaeam",
    name: "임곡로 · 망해암 진입 경사로",
    dong: "비산1동",
    riskType: "산악 응달도로",
    summary: "비봉산 북사면 응달 구간으로 낮에도 녹은 눈이 다시 얼어붙기 쉬워 보행·차량 모두 각별히 주의해야 합니다.",
    snowBoxHint: "임곡로 경사 초입 · 비산1동 오르막 구간 제설함",
    cctvGitsId: "60038",
    cctvName: "안양대교사거리",
    lat: 37.4148,
    lng: 126.9278,
    coordinates: [
      [126.9218, 37.4092],
      [126.9252, 37.4124],
      [126.9278, 37.4148],
      [126.9306, 37.4175],
    ],
  },
  {
    id: "ws-artpark",
    name: "안양예술공원로 계곡·교량 구간",
    dong: "석수1동",
    riskType: "산악 응달도로",
    summary: "삼성천 계곡 습기와 산악 그늘이 겹쳐 노면 살얼음이 잦으며, 관악산·삼성산 탐방객 차량 통행 시 감속이 필수입니다.",
    snowBoxHint: "예술공원사거리 · 삼성천 교량 입구 제설함",
    cctvGitsId: "60039",
    cctvName: "예술공원사거리",
    lat: 37.4174,
    lng: 126.9224,
    coordinates: [
      [126.9172, 37.4153],
      [126.9204, 37.4166],
      [126.9238, 37.4183],
      [126.9272, 37.4201],
    ],
  },
  {
    id: "ws-anyang-tunnel",
    name: "경수대로 안양터널 진·출입부",
    dong: "호계동",
    riskType: "터널 입출구",
    summary: "터널 내부와 외부의 급격한 기온 차로 진·출입구 노면 결빙이 빈번해 급제동을 피해야 합니다.",
    snowBoxHint: "안양터널 남·북측 입구 비상 제설함",
    cctvGitsId: "2165",
    cctvName: "안양터널",
    lat: 37.3775,
    lng: 126.9522,
    coordinates: [
      [126.9501, 37.3806],
      [126.9515, 37.3788],
      [126.9522, 37.3775],
      [126.9538, 37.3749],
    ],
  },
  {
    id: "ws-pyeongchon-overpass",
    name: "평촌고가교 · 덕고개 경사구간",
    dong: "호계3동",
    riskType: "급경사 고갯길",
    summary: "고가교 상판과 덕고개 접속부는 지열이 없어 일반 도로보다 빠르게 결빙됩니다.",
    snowBoxHint: "평촌고가교 진출부 · 덕고개사거리 제설함",
    cctvGitsId: "2579",
    cctvName: "평촌고가교",
    lat: 37.382,
    lng: 126.9664,
    coordinates: [
      [126.9635, 37.3834],
      [126.9664, 37.382],
      [126.9686, 37.3811],
      [126.9699, 37.3807],
    ],
  },
  {
    id: "ws-chunghun-bridge",
    name: "충훈대교 안양천 횡단교량",
    dong: "석수3동",
    riskType: "하천 횡단교량",
    summary: "안양천 하천풍과 습기가 직접 닿는 교량 상판으로 새벽·야간 살얼음 주의 구간입니다.",
    snowBoxHint: "충훈대교 양단 · 충훈2교삼거리 제설함",
    cctvGitsId: "2845",
    cctvName: "충훈대교",
    lat: 37.4094,
    lng: 126.8882,
    coordinates: [
      [126.8856, 37.4079],
      [126.8882, 37.4094],
      [126.8911, 37.411],
    ],
  },
];

export const ANYANG_SNOW_BOXES: AnyangSnowBox[] = [
  { id: "sb-1", name: "박달우회도로 정상 제설함", dong: "박달동", lat: 37.4109, lng: 126.9212 },
  { id: "sb-2", name: "박달동 범고개 제설함", dong: "박달2동", lat: 37.4035, lng: 126.8825 },
  { id: "sb-3", name: "배수지고갯길 제설함", dong: "박달1동", lat: 37.3999, lng: 126.9111 },
  { id: "sb-4", name: "임곡로 망해암 초입 제설함", dong: "비산1동", lat: 37.4131, lng: 126.9261 },
  { id: "sb-5", name: "예술공원로 계곡입구 제설함", dong: "석수1동", lat: 37.4169, lng: 126.9209 },
  { id: "sb-6", name: "안양터널 북측 제설함", dong: "호계동", lat: 37.3792, lng: 126.9512 },
  { id: "sb-7", name: "평촌고가교·덕고개 제설함", dong: "호계3동", lat: 37.3816, lng: 126.9672 },
  { id: "sb-8", name: "충훈대교 서단 제설함", dong: "석수3동", lat: 37.4084, lng: 126.8866 },
];

export const ANYANG_COLD_SHELTERS_FALLBACK: ShelterItem[] = [
  {
    id: "ay-cold-cityhall",
    kind: "cold",
    name: "안양시청 민원실 한파쉼터",
    facilityType: "시청사",
    address: "경기도 안양시 동안구 시민대로 235",
    lat: 37.3943,
    lng: 126.9568,
    dong: "관양동",
    capacity: 80,
    useHours: "평일 09:00~18:00",
    coolingInfo: "난방·온수 제공",
  },
  {
    id: "ay-cold-dongan",
    kind: "cold",
    name: "동안구청 한파쉼터",
    facilityType: "구청사",
    address: "경기도 안양시 동안구 동안로 158",
    lat: 37.3909,
    lng: 126.9472,
    dong: "비산3동",
    capacity: 60,
    useHours: "평일 09:00~18:00",
    coolingInfo: "난방·휴게공간",
  },
  {
    id: "ay-cold-manan",
    kind: "cold",
    name: "만안구청 한파쉼터",
    facilityType: "구청사",
    address: "경기도 안양시 만안구 안양로 128",
    lat: 37.3863,
    lng: 126.9327,
    dong: "안양6동",
    capacity: 60,
    useHours: "평일 09:00~18:00",
    coolingInfo: "난방·휴게공간",
  },
  {
    id: "ay-cold-seoksu1",
    kind: "cold",
    name: "석수1동 행정복지센터 한파쉼터",
    facilityType: "행정복지센터",
    address: "경기도 안양시 만안구 안양로 549",
    lat: 37.4204,
    lng: 126.9125,
    dong: "석수1동",
    capacity: 35,
    useHours: "평일 09:00~18:00",
    coolingInfo: "난방",
  },
  {
    id: "ay-cold-bakdal2",
    kind: "cold",
    name: "박달2동 행정복지센터 한파쉼터",
    facilityType: "행정복지센터",
    address: "경기도 안양시 만안구 박달로 452",
    lat: 37.4036,
    lng: 126.9016,
    dong: "박달2동",
    capacity: 35,
    useHours: "평일 09:00~18:00",
    coolingInfo: "난방",
  },
  {
    id: "ay-cold-bisan3",
    kind: "cold",
    name: "비산3동 행정복지센터 한파쉼터",
    facilityType: "행정복지센터",
    address: "경기도 안양시 동안구 관악대로 135번길 15",
    lat: 37.4017,
    lng: 126.9428,
    dong: "비산3동",
    capacity: 30,
    useHours: "평일 09:00~18:00",
    coolingInfo: "난방",
  },
  {
    id: "ay-cold-beomgye",
    kind: "cold",
    name: "범계동 행정복지센터 한파쉼터",
    facilityType: "행정복지센터",
    address: "경기도 안양시 동안구 평촌대로 179번길 42",
    lat: 37.3879,
    lng: 126.9532,
    dong: "범계동",
    capacity: 35,
    useHours: "평일 09:00~18:00",
    coolingInfo: "난방",
  },
  {
    id: "ay-cold-gwanyang2",
    kind: "cold",
    name: "관양2동 행정복지센터 한파쉼터",
    facilityType: "행정복지센터",
    address: "경기도 안양시 동안구 흥안대로 486",
    lat: 37.4005,
    lng: 126.9735,
    dong: "관양2동",
    capacity: 35,
    useHours: "평일 09:00~18:00",
    coolingInfo: "난방",
  },
];

export function buildWinterSafetyGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: [
      ...ANYANG_ICY_HOTSPOTS.map((h) => ({
        type: "Feature" as const,
        properties: {
          kind: "corridor",
          id: h.id,
          name: h.name,
          riskType: h.riskType,
          cctvName: h.cctvName,
        },
        geometry: {
          type: "LineString" as const,
          coordinates: h.coordinates,
        },
      })),
      ...ANYANG_ICY_HOTSPOTS.map((h) => ({
        type: "Feature" as const,
        properties: {
          kind: "hotspot",
          id: h.id,
          name: h.name,
          riskType: h.riskType,
          cctvName: h.cctvName,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [h.lng, h.lat],
        },
      })),
      ...ANYANG_SNOW_BOXES.map((b) => ({
        type: "Feature" as const,
        properties: {
          kind: "snowbox",
          id: b.id,
          name: b.name,
          dong: b.dong,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [b.lng, b.lat],
        },
      })),
    ],
  };
}
