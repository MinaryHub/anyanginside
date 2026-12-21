/**
 * 안양시 미래 광역철도망 (GTX-C · 동탄인덕원선 · 월곶~판교선) 3D 오버레이 데이터.
 */

import type { LatLng } from "./busPath";

export type FutureRailLineId = "gtxc" | "indong" | "wolpan";

export interface FutureRailLine {
  id: FutureRailLineId;
  name: string;
  shortName: string;
  badge: string;
  color: string;
  glowColor: string;
  status: string;
  startedAt: string;
  targetOpen: string;
  progressPct: number;
  corridor: string;
  lengthKm: number;
  anyangHighlight: string;
  commuteEffect: string;
  note: string;
  path: LatLng[];
}

export interface FutureRailStation {
  id: string;
  name: string;
  tentative?: boolean;
  lineIds: FutureRailLineId[];
  primaryLineId: FutureRailLineId;
  lat: number;
  lng: number;
  dong: string;
  inAnyang: boolean;
  transfers: string[];
  locationHint: string;
  summary: string;
  commuteNote: string;
}

export const FUTURE_RAIL_LINES: FutureRailLine[] = [
  {
    id: "gtxc",
    name: "GTX-C (수도권 광역급행철도 C노선)",
    shortName: "GTX-C",
    badge: "GTX-C",
    color: "#8b5cf6",
    glowColor: "#c4b5fd",
    status: "실착공 (공사 중)",
    startedAt: "2026년 9월 실착공",
    targetOpen: "2031년 하반기 목표",
    progressPct: 38,
    corridor: "양주 덕정 ~ 삼성 ~ 과천 ~ 인덕원 ~ 금정 ~ 의왕 ~ 수원",
    lengthKm: 86.5,
    anyangHighlight: "인덕원역 정차 확정 (4호선·인동선·월판선 쿼드러플 환승)",
    commuteEffect: "인덕원역 → 삼성역 약 15분대 · 양재·청량리 직통",
    note: "기존 4호선 인덕원역에 GTX-C 급행이 정차하며, 강남·도심 20분대 생활권을 엽니다.",
    path: [
      [37.42195, 126.98517],
      [37.41985, 126.98325],
      [37.41545, 126.9808],
      [37.40979, 126.97919],
      [37.40163, 126.97697],
      [37.39755, 126.97367],
      [37.39431, 126.96386],
      [37.39039, 126.95228],
      [37.38545, 126.94356],
      [37.38176, 126.93926],
      [37.37655, 126.94151],
      [37.37231, 126.9434],
      [37.36771, 126.94567],
      [37.3625, 126.9481],
    ],
  },
  {
    id: "indong",
    name: "동탄인덕원선 (인동선 복선전철)",
    shortName: "인동선",
    badge: "인동선",
    color: "#f97316",
    glowColor: "#fdba74",
    status: "공사 중 (안양 구간)",
    startedAt: "2024년 8월 착공",
    targetOpen: "2029년 하반기 목표",
    progressPct: 54,
    corridor: "인덕원 ~ 안양농수산물시장 ~ 호계사거리 ~ 오전 ~ 북수원 ~ 동탄",
    lengthKm: 34.6,
    anyangHighlight: "인덕원·안양농수산물시장(가칭)·호계사거리(가칭) 남북 관통",
    commuteEffect: "호계·평촌 남부 → 인덕원 약 5분대 · 동탄 SRT 환승",
    note: "동안구 남북 축(흥안대로·경수대로)을 지하로 관통해 평촌·호계와 인덕원·수원·동탄을 직결합니다.",
    path: [
      [37.4094, 126.97813],
      [37.40163, 126.97697],
      [37.39661, 126.97656],
      [37.38941, 126.97345],
      [37.3865, 126.9725],
      [37.38071, 126.97168],
      [37.37623, 126.96887],
      [37.37122, 126.96145],
      [37.37032, 126.95921],
      [37.36509, 126.95872],
      [37.35821, 126.96591],
      [37.35153, 126.97211],
      [37.34523, 126.97568],
    ],
  },
  {
    id: "wolpan",
    name: "월곶~판교선 (경강선 복선전철)",
    shortName: "월판선",
    badge: "월판선",
    color: "#06b6d4",
    glowColor: "#67e8f9",
    status: "공사 중 (안양 구간)",
    startedAt: "2024년 8월 착공",
    targetOpen: "2029년 목표",
    progressPct: 56,
    corridor: "시흥 월곶 ~ KTX 광명 ~ 만안 ~ 안양 ~ 안양운동장 ~ 인덕원 ~ 판교",
    lengthKm: 39.8,
    anyangHighlight: "만안·안양·안양운동장·인덕원 4개역 안양 동서 횡단",
    commuteEffect: "안양역 → 판교 약 20분대 · KTX 광명역 직통",
    note: "만안구와 동안구를 동서로 잇는 핵심 노선으로 광명 KTX역과 판교 테크노밸리를 직결합니다.",
    path: [
      [37.4059, 126.8935],
      [37.4045, 126.9065],
      [37.4019, 126.9228],
      [37.4024, 126.9352],
      [37.4038, 126.9495],
      [37.40449, 126.9649],
      [37.4029, 126.97546],
      [37.40163, 126.97697],
      [37.39879, 126.97998],
      [37.39434, 126.98594],
      [37.3904, 126.99186],
      [37.38832, 127.0006],
      [37.38747, 127.01033],
      [37.38815, 127.02886],
    ],
  },
];

export const FUTURE_RAIL_LINE_MAP: Record<FutureRailLineId, FutureRailLine> = Object.fromEntries(
  FUTURE_RAIL_LINES.map((l) => [l.id, l]),
) as Record<FutureRailLineId, FutureRailLine>;

export const FUTURE_RAIL_STATIONS: FutureRailStation[] = [
  {
    id: "st-indeogwon",
    name: "인덕원역",
    lineIds: ["gtxc", "indong", "wolpan"],
    primaryLineId: "gtxc",
    lat: 37.40163,
    lng: 126.97697,
    dong: "인덕원동",
    inAnyang: true,
    transfers: ["4호선", "GTX-C", "인동선", "월판선"],
    locationHint: "동안구 인덕원사거리 일대",
    summary: "4호선에 GTX-C·인동선·월판선이 모두 교차하는 수도권 남부 쿼드러플 환승 허브입니다.",
    commuteNote: "삼성·양재·판교·수원·광명을 환승 없이 직통 연결",
  },
  {
    id: "st-hogye",
    name: "호계사거리역",
    tentative: true,
    lineIds: ["indong"],
    primaryLineId: "indong",
    lat: 37.37032,
    lng: 126.95921,
    dong: "호계1동",
    inAnyang: true,
    transfers: [],
    locationHint: "동안구 경수대로 호계사거리",
    summary: "호계동 주거·산업 밀집지와 평촌 남부를 잇는 인동선 핵심 신설역입니다.",
    commuteNote: "호계사거리 → 인덕원 약 5~6분대",
  },
  {
    id: "st-nongsu",
    name: "안양농수산물시장역",
    tentative: true,
    lineIds: ["indong"],
    primaryLineId: "indong",
    lat: 37.3865,
    lng: 126.9725,
    dong: "평촌동",
    inAnyang: true,
    transfers: [],
    locationHint: "동안구 흥안대로 · 안양농수산물도매시장 앞",
    summary: "평촌동·내손 생활권과 농수산물도매시장을 연결하는 인동선 신설 역사입니다.",
    commuteNote: "평촌 남동부 → 인덕원 1정거장(약 3분)",
  },
  {
    id: "st-anyang-wp",
    name: "안양역 (월판선)",
    lineIds: ["wolpan"],
    primaryLineId: "wolpan",
    lat: 37.4019,
    lng: 126.9228,
    dong: "안양1동",
    inAnyang: true,
    transfers: ["수도권 1호선", "월판선"],
    locationHint: "만안구 안양역 · 안양일번가",
    summary: "기존 1호선 안양역에 월판선이 연결되어 만안구 도심의 동서 광역 접근성이 대폭 강화됩니다.",
    commuteNote: "안양역 → KTX 광명역 · 판교역 직통 연결",
  },
  {
    id: "st-anyang-stadium",
    name: "안양운동장역",
    tentative: true,
    lineIds: ["wolpan"],
    primaryLineId: "wolpan",
    lat: 37.4038,
    lng: 126.9495,
    dong: "비산3동",
    inAnyang: true,
    transfers: [],
    locationHint: "동안구 비산동 · 안양종합운동장 사거리",
    summary: "안양종합운동장과 비산3동 대단지 아파트 생활권을 직접 잇는 월판선 신설 역사입니다.",
    commuteNote: "비산3동 → 인덕원 1정거장 · 안양역 1정거장",
  },
  {
    id: "st-manan",
    name: "만안역",
    tentative: true,
    lineIds: ["wolpan"],
    primaryLineId: "wolpan",
    lat: 37.4045,
    lng: 126.9065,
    dong: "박달동",
    inAnyang: true,
    transfers: [],
    locationHint: "만안구 박달동·안양3동 경계 일대",
    summary: "박달·충훈권 등 철도 소외지역과 광명·안양 도심을 잇는 월판선 서측 신설역입니다.",
    commuteNote: "만안·박달 → 광명 KTX역 1정거장",
  },
  {
    id: "st-geumjeong",
    name: "금정역",
    lineIds: ["gtxc"],
    primaryLineId: "gtxc",
    lat: 37.37231,
    lng: 126.9434,
    dong: "인접 환승거점 (군포)",
    inAnyang: false,
    transfers: ["1호선", "4호선", "GTX-C"],
    locationHint: "군포 금정동 · 호계 남측 인접",
    summary: "1·4호선과 GTX-C가 만나는 서남권 트리플 환승역으로 명학·호계 생활권과 인접합니다.",
    commuteNote: "금정역 ↔ 인덕원역 GTX-C 약 3~4분대",
  },
];

export const ANYANG_FUTURE_STATION_COUNT = FUTURE_RAIL_STATIONS.filter((s) => s.inAnyang).length;

export function getFutureRailStationById(id: string): FutureRailStation | undefined {
  return FUTURE_RAIL_STATIONS.find((s) => s.id === id);
}

const FUTURE_RAIL_DEPTH_LABEL: Record<FutureRailLineId, string> = {
  gtxc: "GTX-C 대심도 · B4 -45m",
  indong: "인동선 지하 · B3 -30m",
  wolpan: "월판선 지하 · B3 -30m",
};

export function buildFutureRailLinesGeoJSON(
  selectedLineId?: FutureRailLineId | null,
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: FUTURE_RAIL_LINES.map((line) => ({
      type: "Feature",
      properties: {
        id: line.id,
        name: line.shortName,
        badge: line.badge,
        depthLabel: FUTURE_RAIL_DEPTH_LABEL[line.id],
        color: line.color,
        glowColor: line.glowColor,
        selected: selectedLineId === line.id ? 1 : 0,
      },
      geometry: {
        type: "LineString",
        coordinates: line.path.map(([lat, lng]) => [lng, lat]),
      },
    })),
  };
}

export function buildFutureRailStationsGeoJSON(
  selectedStationId?: string | null,
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: FUTURE_RAIL_STATIONS.map((st) => {
      const line = FUTURE_RAIL_LINE_MAP[st.primaryLineId];
      return {
        type: "Feature",
        properties: {
          id: st.id,
          name: st.tentative ? `${st.name}(가칭)` : st.name,
          shortName: st.name,
          color: line?.color ?? "#8b5cf6",
          inAnyang: st.inAnyang ? 1 : 0,
          selected: selectedStationId === st.id ? 1 : 0,
          transferCount: st.transfers.length,
        },
        geometry: {
          type: "Point",
          coordinates: [st.lng, st.lat],
        },
      };
    }),
  };
}
