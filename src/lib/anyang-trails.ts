/**
 * 안양시 대표 5대 산·하천 탐방로 (안양천·학의천·삼성산·수리산·관악산) 3D 데이터.
 */

import type { LatLng } from "./busPath";

export type TrailKind = "lake" | "mountain";
export type TrailDifficulty = "산책" | "초급" | "중급";

export interface AnyangTrail {
  id: string;
  name: string;
  shortName: string;
  kind: TrailKind;
  difficulty: TrailDifficulty;
  color: string;
  dong: string;
  distanceKm: number;
  durationMin: number;
  summitEleM: number;
  minEleM: number;
  maxEleM: number;
  gainM: number;
  summary: string;
  highlights: string[];
  accessTip: string;
  anchor: { lat: number; lng: number };
  camera: { lat: number; lng: number; zoom: number; pitch: number; bearing: number };
  path: LatLng[];
  profile: [number, number][];
}

export const ANYANG_TRAILS: AnyangTrail[] = [
  {
    id: "anyangcheon",
    name: "안양천 생태산책로 (석수~비산~호계)",
    shortName: "안양천 산책로",
    kind: "lake",
    difficulty: "산책",
    color: "#0ea5e9",
    dong: "석수2동 · 비산1동 · 호계동",
    distanceKm: 5.8,
    durationMin: 80,
    summitEleM: 48,
    minEleM: 28,
    maxEleM: 48,
    gainM: 26,
    summary: "안양 중심을 남북으로 가로지르는 대표 수변 생태하천길로 자전거도로와 산책로가 잘 정비되어 있습니다.",
    highlights: ["벚꽃·억새 명소", "평탄한 자전거길", "야간 경관조명"],
    accessTip: "1호선 석수·관악·안양·명학역에서 도보 5~10분 진입",
    anchor: { lat: 37.394, lng: 126.9355 },
    camera: { lat: 37.394, lng: 126.9355, zoom: 13.8, pitch: 52, bearing: -14 },
    path: [
      [37.417, 126.9125],
      [37.4112, 126.9172],
      [37.4058, 126.9245],
      [37.4008, 126.9312],
      [37.394, 126.9355],
      [37.3878, 126.9422],
      [37.3812, 126.9478],
      [37.3755, 126.9535],
    ],
    profile: [[0.0, 28], [1.0, 31], [2.2, 34], [3.5, 38], [4.6, 43], [5.8, 48]],
  },
  {
    id: "haguicheon",
    name: "학의천 수변산책로 (인덕원~비산교)",
    shortName: "학의천 산책로",
    kind: "lake",
    difficulty: "산책",
    color: "#06b6d4",
    dong: "인덕원동 · 부림동 · 비산1동",
    distanceKm: 3.9,
    durationMin: 55,
    summitEleM: 56,
    minEleM: 36,
    maxEleM: 56,
    gainM: 22,
    summary: "백운호수에서 흘러 내려와 안양천과 만나는 도심 친수공간으로 사계절 시민 산책 코스로 인기입니다.",
    highlights: ["도심 수변 데크", "인덕원~안양천 연결", "평촌 카페거리 인접"],
    accessTip: "4호선 인덕원·평촌·범계역에서 도보 10분 이내",
    anchor: { lat: 37.3955, lng: 126.9565 },
    camera: { lat: 37.3965, lng: 126.956, zoom: 14.3, pitch: 52, bearing: 10 },
    path: [
      [37.3995, 126.975],
      [37.3976, 126.9688],
      [37.3962, 126.9622],
      [37.3955, 126.9565],
      [37.3968, 126.9498],
      [37.3982, 126.9425],
      [37.4005, 126.9365],
    ],
    profile: [[0.0, 56], [0.8, 52], [1.6, 48], [2.4, 44], [3.2, 40], [3.9, 36]],
  },
  {
    id: "samseongsan",
    name: "삼성산 · 안양예술공원 계곡 코스",
    shortName: "삼성산 481m",
    kind: "mountain",
    difficulty: "초급",
    color: "#16a34a",
    dong: "석수1동 · 안양2동",
    distanceKm: 3.4,
    durationMin: 95,
    summitEleM: 481,
    minEleM: 92,
    maxEleM: 481,
    gainM: 410,
    summary: "APAP 공공예술작품과 계곡을 따라 올라 삼성산 정상과 삼막사 전망대에 이르는 안양 대표 힐링 산행길입니다.",
    highlights: ["안양예술공원·APAP", "삼막사 전통사찰", "서남권 전망대"],
    accessTip: "1호선 관악역 하차 후 안양예술공원 방면 도보/버스 진입",
    anchor: { lat: 37.4285, lng: 126.9365 },
    camera: { lat: 37.4245, lng: 126.933, zoom: 14.3, pitch: 58, bearing: -26 },
    path: [
      [37.4193, 126.9255],
      [37.4222, 126.9292],
      [37.4254, 126.9331],
      [37.4285, 126.9365],
      [37.4316, 126.9398],
      [37.4342, 126.9428],
    ],
    profile: [[0.0, 92], [0.7, 154], [1.4, 245], [2.1, 338], [2.8, 418], [3.4, 481]],
  },
  {
    id: "surisan",
    name: "수리산 병목안 · 태을봉 코스",
    shortName: "수리산 489m",
    kind: "mountain",
    difficulty: "중급",
    color: "#15803d",
    dong: "병목안동",
    distanceKm: 3.8,
    durationMin: 115,
    summitEleM: 489,
    minEleM: 108,
    maxEleM: 489,
    gainM: 430,
    summary: "병목안시민공원 인공폭포와 캠핑장에서 출발해 수리산 주봉 태을봉(489m)을 오르는 울창한 숲길 코스입니다.",
    highlights: ["병목안 인공폭포", "수리산 삼림욕장", "태을봉 조망"],
    accessTip: "안양역에서 마을버스 2번·15번 병목안시민공원 하차",
    anchor: { lat: 37.3762, lng: 126.9025 },
    camera: { lat: 37.3775, lng: 126.9055, zoom: 14.3, pitch: 58, bearing: -34 },
    path: [
      [37.3845, 126.9068],
      [37.3812, 126.9054],
      [37.3785, 126.9038],
      [37.3762, 126.9025],
      [37.3718, 126.9036],
      [37.3672, 126.9052],
    ],
    profile: [[0.0, 108], [0.8, 178], [1.6, 268], [2.4, 342], [3.1, 425], [3.8, 489]],
  },
  {
    id: "gwanaksan",
    name: "관악산 비산 · 망해암 능선길",
    shortName: "관악산 632m",
    kind: "mountain",
    difficulty: "중급",
    color: "#d97706",
    dong: "비산3동 · 관양동",
    distanceKm: 4.1,
    durationMin: 125,
    summitEleM: 632,
    minEleM: 112,
    maxEleM: 582,
    gainM: 515,
    summary: "비산동·관양동 북측에서 출발해 망해암 전망대와 관악산 주능선으로 오르는 조망 우수 코스입니다.",
    highlights: ["망해암 일몰 조망", "관악산 산림욕장", "안양 시가지 파노라마"],
    accessTip: "안양종합운동장·대림대 방면 등산로 입구 진입",
    anchor: { lat: 37.4212, lng: 126.9518 },
    camera: { lat: 37.419, lng: 126.9515, zoom: 14.0, pitch: 58, bearing: -20 },
    path: [
      [37.4115, 126.9465],
      [37.4148, 126.9482],
      [37.4182, 126.9499],
      [37.4212, 126.9518],
      [37.4272, 126.9545],
      [37.4335, 126.9572],
    ],
    profile: [[0.0, 112], [0.8, 198], [1.6, 296], [2.4, 392], [3.2, 495], [4.1, 582]],
  },
];

export function getAnyangTrailById(id: string): AnyangTrail | undefined {
  return ANYANG_TRAILS.find((t) => t.id === id);
}

export function buildTrailsLinesGeoJSON(
  selectedTrailId?: string | null,
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ANYANG_TRAILS.map((t) => ({
      type: "Feature",
      properties: {
        id: t.id,
        name: t.shortName,
        kind: t.kind,
        color: t.color,
        selected: selectedTrailId === t.id ? 1 : 0,
      },
      geometry: {
        type: "LineString",
        coordinates: t.path.map(([lat, lng]) => [lng, lat]),
      },
    })),
  };
}

export function buildTrailAnchorsGeoJSON(
  selectedTrailId?: string | null,
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ANYANG_TRAILS.map((t) => ({
      type: "Feature",
      properties: {
        id: t.id,
        name: t.shortName,
        kind: t.kind,
        color: t.color,
        ele: t.summitEleM,
        selected: selectedTrailId === t.id ? 1 : 0,
      },
      geometry: {
        type: "Point",
        coordinates: [t.anchor.lng, t.anchor.lat],
      },
    })),
  };
}
