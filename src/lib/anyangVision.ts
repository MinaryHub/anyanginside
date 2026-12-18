/**
 * 안양시청 공식 시정비전 「시민과 함께하는 스마트 행복도시 안양」 3D 공간 데이터.
 *
 * 출처:
 * - 안양시청 시정목표와 비전(5대 핵심공약): https://www.anyang.go.kr/mayor/contents.do?key=1664
 * - 안양시 상징(CI) · 비전브랜드(VI): 태양·사방발전·새싹(자연)·청색(평화)·백색(순결)
 * - 수변 생태축(안양천·학의천): Overture Maps 2026-11-18.0 실측 선형 (약 21.9km)
 */

import type { LatLng } from "./busPath";

export const ANYANG_VISION_SLOGAN = "시민과 함께하는 스마트 행복도시 안양";
export const ANYANG_VISION_VALUES = ["시민 CITIZEN", "스마트 SMART", "행복 HAPPINESS"] as const;

export type VisionPillar = "smart" | "eco" | "mobility" | "culture";

export interface VisionPillarMeta {
  id: VisionPillar;
  label: string;
  color: string;
  glowColor: string;
}

export const VISION_PILLAR_META: Record<VisionPillar, VisionPillarMeta> = {
  smart: { id: "smart", label: "스마트 미래도시", color: "#0284c7", glowColor: "#38bdf8" },
  eco: { id: "eco", label: "녹색 생태도시", color: "#10b981", glowColor: "#34d399" },
  mobility: { id: "mobility", label: "광역 교통도시", color: "#06b6d4", glowColor: "#67e8f9" },
  culture: { id: "culture", label: "청년·문화 행복도시", color: "#f59e0b", glowColor: "#fcd34d" },
};

export interface AnyangVisionHub {
  id: string;
  title: string;
  shortTitle: string;
  pillar: VisionPillar;
  color: string;
  glowColor: string;
  labelColor: string;
  lat: number;
  lng: number;
  radiusM: number;
  beaconHeightM: number;
  dong: string;
  tagline: string;
  summary: string;
  projects: string[];
}

export const ANYANG_VISION_HUBS: AnyangVisionHub[] = [
  {
    id: "pyeongchon-reborn",
    title: "평촌 명품신도시",
    shortTitle: "평촌신도시",
    pillar: "smart",
    color: "#0284c7",
    glowColor: "#38bdf8",
    labelColor: "#0369a1",
    lat: 37.3943,
    lng: 126.9568,
    radiusM: 460,
    beaconHeightM: 112,
    dong: "관양동·평촌동·범계동",
    tagline: "1기 신도시 특별법 재창조 · AI 스마트 행정 중심",
    summary:
      "노후계획도시 정비 특별법을 바탕으로 평촌을 미래형 명품 신도시로 재창조하고, 안양시청 일대를 AI·데이터 기반 스마트 행정 거점으로 고도화합니다.",
    projects: [
      "1기 평촌신도시 재건축·리모델링 선도지구 추진",
      "AI·데이터 기반 스마트시티 통합 행정 플랫폼 고도화",
      "평촌중앙공원·범계 로데오 생활·녹지 축 연계",
    ],
  },
  {
    id: "bakdal-smartcity",
    title: "박달 스마트시티",
    shortTitle: "박달스마트시티",
    pillar: "smart",
    color: "#6366f1",
    glowColor: "#a5b4fc",
    labelColor: "#4338ca",
    lat: 37.4038,
    lng: 126.8935,
    radiusM: 480,
    beaconHeightM: 104,
    dong: "박달동·충훈동",
    tagline: "박달스마트밸리 확대 · 만안 원도심 신성장 거점",
    summary:
      "서안양 일대 군 탄약시설 지하화·이전을 기반으로 4차산업·복합문화·첨단일자리 중심의 박달스마트시티를 조성해 만안·동안 동반성장을 견인합니다.",
    projects: [
      "박달스마트시티 복합 문화·첨단산업단지 조성",
      "만안구 원도심 주거·교통 인프라 동반 정비",
      "유망 창업기업 및 4차산업 첨단기업 유치",
    ],
  },
  {
    id: "indeogwon-quad",
    title: "인덕원 4중역세권",
    shortTitle: "인덕원 허브",
    pillar: "mobility",
    color: "#06b6d4",
    glowColor: "#67e8f9",
    labelColor: "#0e7490",
    lat: 37.4016,
    lng: 126.977,
    radiusM: 420,
    beaconHeightM: 118,
    dong: "인덕원동·관양동",
    tagline: "4호선 · GTX-C · 인동선 · 월판선 쿼드러플 환승",
    summary:
      "기존 4호선에 GTX-C, 동탄인덕원선, 월곶~판교선이 교차하는 사통팔달 광역철도 허브로서 강남·판교·수원을 20분대로 연결하는 경제 관문을 완성합니다.",
    projects: [
      "GTX-C 인덕원역 정차 및 복합환승센터 조성",
      "동탄~인덕원선 · 월곶~판교선 복선전철 연계",
      "역세권 컴팩트시티 청년주택·첨단 업무지구 육성",
    ],
  },
  {
    id: "anyangcheon-garden",
    title: "안양천 국가정원",
    shortTitle: "안양천 국가정원",
    pillar: "eco",
    color: "#10b981",
    glowColor: "#34d399",
    labelColor: "#047857",
    lat: 37.3972,
    lng: 126.9318,
    radiusM: 400,
    beaconHeightM: 94,
    dong: "비산1동·안양1동",
    tagline: "안양천·학의천 생태 수변 · 탄소중립 ESG 선도",
    summary:
      "안양천과 학의천이 만나는 수변축을 국가정원 수준으로 가꾸어 사계절 꽃길·산책로·생태 습지가 어우러진 시민 건강·문화 녹색 벨트를 구현합니다.",
    projects: [
      "안양천·학의천 국가정원 지정 및 생태복원 추진",
      "제1차 탄소중립 녹색성장 기본계획·ESG 실천",
      "안양예술공원·병목안 녹지축과의 친환경 보행 연결",
    ],
  },
  {
    id: "prison-greencity",
    title: "안양교도소 녹색도시",
    shortTitle: "호계 녹색도시",
    pillar: "eco",
    color: "#14b8a6",
    glowColor: "#5eead4",
    labelColor: "#0f766e",
    lat: 37.372,
    lng: 126.9635,
    radiusM: 390,
    beaconHeightM: 88,
    dong: "호계1동·호계3동",
    tagline: "이전 부지 복합 문화·녹색 상생 공간 조성",
    summary:
      "안양교도소 이전 마무리 후 남는 대규모 도심 부지를 시민에게 열린 복합 문화·녹색도시로 돌려주어 남부 생활권의 균형 발전을 이끕니다.",
    projects: [
      "안양교도소 부지 복합 문화·녹색도시 마스터플랜",
      "기후 에코그린센터 및 생활체육·복지 거점 확충",
      "인동선 호계사거리(가칭) 역세권 연계 정비",
    ],
  },
  {
    id: "anyangst-youth",
    title: "안양역·청년문화축",
    shortTitle: "안양역 청년축",
    pillar: "culture",
    color: "#f59e0b",
    glowColor: "#fcd34d",
    labelColor: "#b45309",
    lat: 37.4019,
    lng: 126.9228,
    radiusM: 360,
    beaconHeightM: 98,
    dong: "안양1동·안양2동·안양4동",
    tagline: "경부선 지하화 · 청년특별도시 · 문화 상권 활성화",
    summary:
      "경부선 철도 지하화로 단절된 동서를 잇고 상부 공간에 청년 주거·녹지를 조성하며, 안양1번가와 안양예술공원을 잇는 청년·문화 중심축을 살립니다.",
    projects: [
      "경부선 철도 지하화 및 상부 청년 주거·녹지 조성",
      "청년창업펀드·청년주택 등 청년특별도시 지원",
      "안양1번가·중앙시장·안양예술공원 문화 관광 연계",
    ],
  },
];

const HUB_MAP = new Map(ANYANG_VISION_HUBS.map((h) => [h.id, h]));

export function getAnyangVisionHubById(id: string): AnyangVisionHub | null {
  return HUB_MAP.get(id) ?? null;
}

/**
 * 안양천·학의천 실측 수변 생태축 (Overture Maps 2026-11-18.0 추출, 총 21.9km).
 * 생성: /tmp/duckdb-venv/bin/python scripts/extract-anyang-water.py
 */
export const ANYANG_ECO_SPINE: { name: string; pts: LatLng[] }[] = [
  {
    name: "학의천",
    pts: [
      [37.38589, 126.99465],
      [37.38666, 126.99137],
      [37.38777, 126.99036],
      [37.38932, 126.98796],
      [37.39205, 126.98531],
      [37.39322, 126.98299],
      [37.39509, 126.98126],
      [37.39857, 126.97305],
      [37.40138, 126.97152],
      [37.40274, 126.96831],
      [37.40273, 126.96694],
      [37.40183, 126.96431],
      [37.40166, 126.96247],
      [37.4021, 126.95716],
      [37.4009, 126.95376],
      [37.40064, 126.94992],
      [37.4, 126.94773],
      [37.39523, 126.93946],
      [37.39455, 126.93769],
    ],
  },
  {
    name: "안양천",
    pts: [
      [37.35085, 126.97049],
      [37.35329, 126.96861],
      [37.35406, 126.96659],
      [37.35527, 126.96479],
      [37.35573, 126.96174],
      [37.35818, 126.95764],
      [37.36047, 126.95617],
      [37.36298, 126.95631],
      [37.36566, 126.95579],
      [37.36605, 126.95504],
      [37.36621, 126.95166],
      [37.36993, 126.94705],
      [37.37101, 126.94701],
      [37.37334, 126.94548],
      [37.37529, 126.94658],
      [37.37608, 126.94638],
      [37.37782, 126.94399],
      [37.37997, 126.93966],
      [37.38073, 126.93903],
      [37.38586, 126.94125],
      [37.38802, 126.94083],
      [37.39007, 126.94133],
      [37.39202, 126.94085],
      [37.39402, 126.93898],
      [37.39729, 126.93162],
      [37.40078, 126.92801],
      [37.4055, 126.92165],
      [37.40949, 126.91727],
      [37.40982, 126.91645],
      [37.40968, 126.91465],
      [37.40752, 126.90688],
      [37.40495, 126.90337],
      [37.40337, 126.89768],
      [37.40339, 126.89677],
      [37.40404, 126.89548],
      [37.40768, 126.89413],
      [37.41075, 126.89056],
      [37.41483, 126.89234],
      [37.41964, 126.89642],
      [37.42324, 126.89832],
      [37.42978, 126.89765],
      [37.43441, 126.8999],
      [37.43753, 126.90026],
      [37.44271, 126.89844],
    ],
  },
];

/** 만안·동안 동반성장 스마트 혁신축 (박달 스마트시티 → 안양역 → 안양천 → 평촌 → 인덕원) */
export const ANYANG_SMART_AXIS: LatLng[] = [
  [37.4038, 126.8935],
  [37.4019, 126.9228],
  [37.3972, 126.9318],
  [37.3943, 126.9568],
  [37.4016, 126.977],
];

const METERS_PER_LAT = 111_132;
const METERS_PER_LNG = 88_650;

function regularPolygonRing(
  lat: number,
  lng: number,
  radiusM: number,
  sides: number,
): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i < sides; i++) {
    const theta = (i / sides) * Math.PI * 2;
    const dx = Math.cos(theta) * radiusM;
    const dy = Math.sin(theta) * radiusM;
    ring.push([lng + dx / METERS_PER_LNG, lat + dy / METERS_PER_LAT]);
  }
  ring.push(ring[0]);
  return ring;
}

export function buildVisionEcoCorridorGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ANYANG_ECO_SPINE.map((ch) => ({
      type: "Feature",
      properties: { name: `${ch.name} 생태 국가정원 축` },
      geometry: {
        type: "LineString",
        coordinates: ch.pts.map(([lat, lng]) => [lng, lat]),
      },
    })),
  };
}

export function buildVisionSmartAxisGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { name: "만안·동안 동반성장 스마트 혁신축" },
        geometry: {
          type: "LineString",
          coordinates: ANYANG_SMART_AXIS.map(([lat, lng]) => [lng, lat]),
        },
      },
    ],
  };
}

export function buildVisionZonesGeoJSON(selectedId?: string | null): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ANYANG_VISION_HUBS.map((hub) => ({
      type: "Feature",
      properties: {
        id: hub.id,
        title: hub.title,
        color: hub.color,
        selected: selectedId === hub.id ? 1 : 0,
      },
      geometry: {
        type: "Polygon",
        coordinates: [regularPolygonRing(hub.lat, hub.lng, hub.radiusM, 24)],
      },
    })),
  };
}

export function buildVisionBeacons3DGeoJSON(selectedId?: string | null): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const hub of ANYANG_VISION_HUBS) {
    const selected = selectedId === hub.id ? 1 : 0;
    const h = hub.beaconHeightM + (selected ? 25 : 0);
    // 하단 링 받침대
    features.push({
      type: "Feature",
      properties: {
        id: hub.id,
        title: hub.title,
        color: hub.glowColor,
        base: 0,
        height: selected ? 14 : 9,
        selected,
      },
      geometry: {
        type: "Polygon",
        coordinates: [regularPolygonRing(hub.lat, hub.lng, selected ? 76 : 62, 12)],
      },
    });
    // 중앙 3D 빛기둥
    features.push({
      type: "Feature",
      properties: {
        id: hub.id,
        title: hub.title,
        color: hub.color,
        base: 0,
        height: h,
        selected,
      },
      geometry: {
        type: "Polygon",
        coordinates: [regularPolygonRing(hub.lat, hub.lng, selected ? 38 : 29, 8)],
      },
    });
  }
  return { type: "FeatureCollection", features };
}

export function buildVisionHubPointsGeoJSON(selectedId?: string | null): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ANYANG_VISION_HUBS.map((hub) => ({
      type: "Feature",
      properties: {
        id: hub.id,
        title: hub.shortTitle,
        fullTitle: hub.title,
        pillarLabel: VISION_PILLAR_META[hub.pillar].label,
        tagline: hub.tagline,
        color: hub.color,
        labelColor: hub.labelColor,
        selected: selectedId === hub.id ? 1 : 0,
      },
      geometry: {
        type: "Point",
        coordinates: [hub.lng, hub.lat],
      },
    })),
  };
}
