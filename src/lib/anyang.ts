/** 안양시 기본 지리 정보 */

export const ANYANG = {
  name: "안양시",
  /** 안양시청 (경기 안양시 동안구 시민대로 235) */
  center: { lat: 37.3943, lng: 126.9568 },
  /** 기상청 동네예보 격자 좌표 */
  grid: { nx: 59, ny: 123 },
  /**
   * ITS 돌발/소통정보 조회 범위.
   * 실제 행정경계 bbox(anyang-boundary.ts: 126.8703~126.9826, 37.3568~37.4502)에 약 0.01도 여유를 둔 값.
   */
  bbox: { minX: 126.86, maxX: 126.993, minY: 37.347, maxY: 37.46 },
  /** 지도 기본 반경(m) */
  defaultRadius: 4000,
} as const;

/**
 * 지도가 다룰 수 있는 범위 — 안양시와 맞닿은 시·구(서울 금천·관악, 과천, 의왕, 군포, 안산, 시흥, 광명)까지.
 * 지도 이동(3D·2D 모두)은 화면 중심이 이 사각형을 벗어나지 못하게 묶는다.
 */
export const NEIGHBOR_BBOX = {
  minX: 126.8,
  maxX: 127.07,
  minY: 37.31,
  maxY: 37.49,
} as const;

/** 좌표를 인접 시·구 범위 안으로 끌어 넣는다 */
export function clampToNeighbor(lat: number, lng: number): { lat: number; lng: number } {
  return {
    lat: Math.min(NEIGHBOR_BBOX.maxY, Math.max(NEIGHBOR_BBOX.minY, lat)),
    lng: Math.min(NEIGHBOR_BBOX.maxX, Math.max(NEIGHBOR_BBOX.minX, lng)),
  };
}

/** 인접 시·구 범위 사각형 (GeoJSON, [경도, 위도]) — 3D 건물 within 필터용 */
export const NEIGHBOR_POLYGON: GeoJSON.Feature<GeoJSON.Polygon> = {
  type: "Feature",
  properties: {},
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [NEIGHBOR_BBOX.minX, NEIGHBOR_BBOX.minY],
        [NEIGHBOR_BBOX.maxX, NEIGHBOR_BBOX.minY],
        [NEIGHBOR_BBOX.maxX, NEIGHBOR_BBOX.maxY],
        [NEIGHBOR_BBOX.minX, NEIGHBOR_BBOX.maxY],
        [NEIGHBOR_BBOX.minX, NEIGHBOR_BBOX.minY],
      ],
    ],
  },
};

/**
 * 안양시 행정동.
 * 좌표·인구·면적의 단일 출처는 population.ts 의 DONG_POPULATION 이다.
 */
export { DONG_POPULATION as DONGS } from "./population";

/**
 * 주요 랜드마크 (전부 ANYANG_BOUNDARY 내부).
 */
export const LANDMARKS: { name: string; lat: number; lng: number; desc: string }[] = [
  { name: "안양시청", lat: 37.3943, lng: 126.9568, desc: "행정 중심 (동안구 시민대로 235)" },
  { name: "안양예술공원", lat: 37.4193, lng: 126.9255, desc: "삼성산 계곡·APAP 공공예술" },
  { name: "평촌중앙공원", lat: 37.3886, lng: 126.9592, desc: "평촌신도시 대표 도심 공원" },
  { name: "안양역", lat: 37.4019, lng: 126.9228, desc: "수도권 1호선·안양일번가" },
  { name: "범계역 로데오거리", lat: 37.3898, lng: 126.9507, desc: "수도권 4호선·동안 중심상권" },
  { name: "병목안시민공원", lat: 37.3845, lng: 126.9068, desc: "수리산 자락·인공폭포·캠핑장" },
  { name: "만안교", lat: 37.4139, lng: 126.9154, desc: "정조대왕 1795년 축조 석교·유형문화유산" },
  { name: "안양종합운동장", lat: 37.405, lng: 126.9462, desc: "FC안양·정관장 레드부스터스 홈구장" },
];

/** 카카오 로컬 카테고리 그룹 코드 */
export type CategoryKey =
  | "FD6"
  | "CE7"
  | "SC4"
  | "HP8"
  | "PM9"
  | "MT1"
  | "CS2"
  | "BK9"
  | "PK6"
  | "OL7"
  | "SW8"
  | "PO3"
  | "CT1"
  | "PARK"
  | "PKG"
  | "WC"
  | "SEC"
  /** 등록 공장 — 경기도 안양시 공장등록 현황 */
  | "MFG"
  /** 분류가 없는 곳 */
  | "ETC";

export interface CategoryDef {
  code: CategoryKey;
  label: string;
  emoji: string;
  color: string;
}

export const CATEGORIES: CategoryDef[] = [
  { code: "FD6", label: "음식점", emoji: "🍽️", color: "#e11d48" },
  { code: "CE7", label: "카페", emoji: "☕", color: "#a16207" },
  { code: "SC4", label: "학교", emoji: "🏫", color: "#2563eb" },
  { code: "HP8", label: "병원", emoji: "🏥", color: "#dc2626" },
  { code: "PM9", label: "약국", emoji: "💊", color: "#16a34a" },
  { code: "MT1", label: "마트", emoji: "🛒", color: "#ea580c" },
  { code: "CS2", label: "편의점", emoji: "🏪", color: "#0891b2" },
  { code: "BK9", label: "은행", emoji: "🏦", color: "#7c3aed" },
  { code: "PK6", label: "주차장", emoji: "🅿️", color: "#475569" },
  { code: "OL7", label: "주유소", emoji: "⛽", color: "#b45309" },
  { code: "SW8", label: "지하철역", emoji: "🚇", color: "#0d9488" },
  { code: "PO3", label: "공공기관", emoji: "🏛️", color: "#4f46e5" },
  { code: "CT1", label: "문화시설", emoji: "🎭", color: "#db2777" },
  { code: "PARK", label: "공원", emoji: "🌳", color: "#15803d" },
  { code: "PKG", label: "주차장", emoji: "🅿️", color: "#334155" },
  { code: "WC", label: "화장실", emoji: "🚻", color: "#0369a1" },
  { code: "SEC", label: "방범CCTV", emoji: "🎥", color: "#7c3aed" },
  { code: "MFG", label: "공장", emoji: "🏭", color: "#5f3dc4" },
  { code: "ETC", label: "장소", emoji: "📍", color: "#475569" },
];

export const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map((c) => [c.code, c]),
) as Record<CategoryKey, CategoryDef>;
