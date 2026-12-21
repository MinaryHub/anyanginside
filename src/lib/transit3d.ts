/**
 * 3D 실시간 대중교통(3D 버스 · 3D 수도권 1호선 전동차) 기하학 엔진.
 *
 * OpenFreeMap z14 벡터 타일에서 직접 추출한 경부선(1호선) 실측 선로 폴리라인과
 * 도로·선로 접선 방향에 정확히 정렬되는 WebGL fill-extrusion 3D 차량 모델을 생성한다.
 * DOM 마커 대신 단일 GPU GeoJSON 소스로 그려 수십 대의 버스와 6량 편성 열차가
 * 3D 건물 사이를 실제 경로를 따라 부드럽게 이동해도 60fps 를 유지한다.
 */

import { bearingDeg, type LatLng } from "./busPath";
import {
  computeTruthTrackState,
  extractLiveTrains,
  type CorridorAnchors,
  type SubwayTrackSync,
  type SyncedSubwayTrain,
} from "./subwaySync";
import type { SubwayPayload } from "./types";

const METERS_PER_LAT = 111_132;
const METERS_PER_LNG = 88_650;

/**
 * 수도권 1호선(경부선) 안양 구간 실측 선로 중심선 (북: 석수역 → 관악역 → 안양역 → 명학역 → 남: 금정역).
 * Overture Maps (2026-11-18.0) 경부선 실측 선로에서 추출.
 */
export const LINE1_TRACK: LatLng[] = [
  [37.43454, 126.90256], // 석수역
  [37.43212, 126.90301],
  [37.43029, 126.90333],
  [37.4285, 126.90368],
  [37.42682, 126.90421],
  [37.42487, 126.90527],
  [37.42167, 126.907],
  [37.41912, 126.90901], // 관악역
  [37.41759, 126.91019],
  [37.41615, 126.91134],
  [37.41329, 126.91367],
  [37.41036, 126.91599],
  [37.40572, 126.9197],
  [37.40409, 126.92105],
  [37.40067, 126.92383], // 안양역
  [37.39757, 126.92635],
  [37.39587, 126.92823],
  [37.3933, 126.93147],
  [37.3918, 126.93283],
  [37.38647, 126.93498],
  [37.38598, 126.93517], // 명학역
  [37.38375, 126.93601],
  [37.38195, 126.93672],
  [37.3784, 126.93993],
  [37.37671, 126.94129],
  [37.37331, 126.943],
  [37.37156, 126.94383], // 금정역
];

export interface Line1StationNode {
  name: string;
  query: string;
  lineName: "1호선" | "4호선";
  lat: number;
  lng: number;
  isAnyang?: boolean;
}

export const LINE1_STATIONS: Line1StationNode[] = [
  { name: "석수역", query: "석수", lineName: "1호선", lat: 37.43454, lng: 126.90256, isAnyang: true },
  { name: "관악역", query: "관악", lineName: "1호선", lat: 37.41912, lng: 126.90901, isAnyang: true },
  { name: "안양역", query: "안양", lineName: "1호선", lat: 37.40067, lng: 126.92383, isAnyang: true },
  { name: "명학역", query: "명학", lineName: "1호선", lat: 37.38598, lng: 126.93517, isAnyang: true },
  { name: "금정역", query: "금정", lineName: "1호선", lat: 37.37156, lng: 126.94383 },
];

/**
 * 수도권 4호선(과천선) 안양 구간 실측 선로 중심선 (남서: 금정역 → 범계역 → 평촌역 → 인덕원역 → 북동: 과천 방면).
 * Overture Maps (2026-11-18.0) 4호선 실측 선로에서 추출 (33정점).
 */
export const LINE4_TRACK: LatLng[] = [
  [37.37057, 126.94397],
  [37.37113, 126.94371],
  [37.37307, 126.94281],
  [37.37347, 126.94262],
  [37.37418, 126.94229],
  [37.38478, 126.94246],
  [37.38882, 126.94785],
  [37.38901, 126.94819],
  [37.38993, 126.9509],
  [37.38995, 126.95099],
  [37.39015, 126.95155],
  [37.39039, 126.95228],
  [37.39431, 126.96386],
  [37.39598, 126.96881],
  [37.3976, 126.97356],
  [37.39789, 126.97436],
  [37.39808, 126.97475],
  [37.39867, 126.97559],
  [37.39899, 126.97595],
  [37.39943, 126.97631],
  [37.39946, 126.97633],
  [37.39967, 126.97652],
  [37.39988, 126.97666],
  [37.40009, 126.97676],
  [37.40022, 126.97679],
  [37.40042, 126.97683],
  [37.40137, 126.97691],
  [37.40223, 126.977],
  [37.40279, 126.9771],
  [37.40317, 126.97717],
  [37.40711, 126.97831],
  [37.40956, 126.97888],
  [37.41172, 126.97938],
];

export const LINE4_STATIONS: Line1StationNode[] = [
  { name: "금정역", query: "금정", lineName: "4호선", lat: 37.37156, lng: 126.94383 },
  { name: "범계역", query: "범계", lineName: "4호선", lat: 37.38982, lng: 126.9507, isAnyang: true },
  { name: "평촌역", query: "평촌", lineName: "4호선", lat: 37.39427, lng: 126.96387, isAnyang: true },
  { name: "인덕원역", query: "인덕원", lineName: "4호선", lat: 37.40163, lng: 126.97697, isAnyang: true },
];

function distM(a: LatLng, b: LatLng): number {
  return Math.hypot((a[0] - b[0]) * METERS_PER_LAT, (a[1] - b[1]) * METERS_PER_LNG);
}

/** 선로 각 꼭짓점의 누적 거리 (m) */
const LINE1_CUM_M: number[] = (() => {
  const out = [0];
  for (let i = 1; i < LINE1_TRACK.length; i++) {
    out.push(out[i - 1] + distM(LINE1_TRACK[i - 1], LINE1_TRACK[i]));
  }
  return out;
})();

export const LINE1_TOTAL_M = LINE1_CUM_M[LINE1_CUM_M.length - 1];
/** 안양역의 선로 상 누적 거리 (index 14) */
export const ANYANG_STATION_M = LINE1_CUM_M[14];

/** 경부선 안양 구간 6개역 실측 선로 누적 거리 앵커 (m) */
export const LINE1_CORRIDOR_ANCHORS: CorridorAnchors = {
  stationM: {
    금천구청: -2300,
    석수: LINE1_CUM_M[0],
    관악: LINE1_CUM_M[7],
    안양: LINE1_CUM_M[14],
    명학: LINE1_CUM_M[20],
    금정: LINE1_TOTAL_M,
  },
  trackTotalM: LINE1_TOTAL_M,
  anyangM: ANYANG_STATION_M,
};

/** 선로 누적 거리 d(m)에 해당하는 좌표와 남행(군포→성균관대) 기준 접선 방위각 */
export function sampleLine1(distanceM: number): { pos: LatLng; headingDown: number } | null {
  if (distanceM < 0 || distanceM > LINE1_TOTAL_M) return null;
  for (let i = 0; i < LINE1_CUM_M.length - 1; i++) {
    const d0 = LINE1_CUM_M[i];
    const d1 = LINE1_CUM_M[i + 1];
    if (distanceM <= d1 || i === LINE1_CUM_M.length - 2) {
      const span = d1 - d0;
      const t = span <= 0 ? 0 : Math.max(0, Math.min(1, (distanceM - d0) / span));
      const a = LINE1_TRACK[i];
      const b = LINE1_TRACK[i + 1];
      return {
        pos: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        headingDown: bearingDeg(a, b),
      };
    }
  }
  return null;
}

/**
 * 수도권 4호선(과천선) 하행(북동 과천·인덕원 → 남서 평촌·범계·금정) 방향 선로 중심선.
 * `subwaySync`의 북→남(`down` 증가 / `up` 감소) 규격에 맞추기 위해 `LINE4_TRACK`을 역순으로 사용한다.
 */
export const LINE4_TRACK_DOWN: LatLng[] = [...LINE4_TRACK].reverse();

const LINE4_CUM_M: number[] = (() => {
  const out = [0];
  for (let i = 1; i < LINE4_TRACK_DOWN.length; i++) {
    out.push(out[i - 1] + distM(LINE4_TRACK_DOWN[i - 1], LINE4_TRACK_DOWN[i]));
  }
  return out;
})();

export const LINE4_TOTAL_M = LINE4_CUM_M[LINE4_CUM_M.length - 1];
/** 금정역 북측 4호선 지하 터널 포털 누적 거리 (m, 인덕원~포털: 지하 / 포털~금정: 지상) */
export const LINE4_TUNNEL_PORTAL_M = 5820;
/** 포털 통과 시 지상↔지하 경사 전환 구간 길이 (m) */
export const LINE4_PORTAL_RAMP_M = 160;

function nearestLine4CumM(lat: number, lng: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < LINE4_TRACK_DOWN.length; i++) {
    const d = distM(LINE4_TRACK_DOWN[i], [lat, lng]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return LINE4_CUM_M[bestIdx];
}

const LINE4_STATION_M: Record<string, number> = (() => {
  const map: Record<string, number> = {
    과천: -4400,
    정부과천청사: -2100,
    산본: LINE4_TOTAL_M + 2300,
  };
  for (const st of LINE4_STATIONS) {
    map[st.query] = nearestLine4CumM(st.lat, st.lng);
  }
  return map;
})();

/** 과천선(4호선) 안양 구간 7개역 실측 선로 누적 거리 앵커 (m) */
export const LINE4_CORRIDOR_ANCHORS: CorridorAnchors = {
  stationM: LINE4_STATION_M,
  trackTotalM: LINE4_TOTAL_M,
  anyangM: LINE4_STATION_M["범계"] ?? LINE4_TOTAL_M * 0.6,
  stationOrder: ["과천", "정부과천청사", "인덕원", "평촌", "범계", "금정", "산본"],
  legTimeLocal: {
    "과천:정부과천청사": 140,
    "정부과천청사:인덕원": 210,
    "인덕원:평촌": 150,
    "평촌:범계": 130,
    "범계:금정": 195,
    "금정:산본": 175,
  },
  expressPassStations: new Set(["평촌", "범계"]),
  anchorStation: "범계",
  upFallbackLabel: "인덕원 방면",
  downFallbackLabel: "금정 방면",
};

/** 4호선 하행(인덕원→금정) 누적 거리 d(m)에 해당하는 좌표와 접선 방위각 */
export function sampleLine4(distanceM: number): { pos: LatLng; headingDown: number } | null {
  if (distanceM < 0 || distanceM > LINE4_TOTAL_M) return null;
  for (let i = 0; i < LINE4_CUM_M.length - 1; i++) {
    const d0 = LINE4_CUM_M[i];
    const d1 = LINE4_CUM_M[i + 1];
    if (distanceM <= d1 || i === LINE4_CUM_M.length - 2) {
      const span = d1 - d0;
      const t = span <= 0 ? 0 : Math.max(0, Math.min(1, (distanceM - d0) / span));
      const a = LINE4_TRACK_DOWN[i];
      const b = LINE4_TRACK_DOWN[i + 1];
      return {
        pos: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        headingDown: bearingDeg(a, b),
      };
    }
  }
  return null;
}

/**
 * 중심 좌표·방위각(북=0° 시계방향)·길이(m)·폭(m)·전후/좌우 오프셋(m)으로
 * 정확히 회전된 GeoJSON 직사각형 링([lng, lat][])을 만든다.
 */
export function orientedBoxRing(
  lat: number,
  lng: number,
  headingDeg: number,
  lengthM: number,
  widthM: number,
  forwardOffsetM = 0,
  rightOffsetM = 0,
): [number, number][] {
  const rad = (headingDeg * Math.PI) / 180;
  const sinH = Math.sin(rad);
  const cosH = Math.cos(rad);
  // 진행 방향 단위벡터 (east=sinH, north=cosH), 오른쪽 단위벡터 (east=cosH, north=-sinH)
  const halfL = lengthM * 0.5;
  const halfW = widthM * 0.5;

  const corners: [number, number][] = [
    [forwardOffsetM + halfL, rightOffsetM - halfW],
    [forwardOffsetM + halfL, rightOffsetM + halfW],
    [forwardOffsetM - halfL, rightOffsetM + halfW],
    [forwardOffsetM - halfL, rightOffsetM - halfW],
  ];

  const ring: [number, number][] = corners.map(([f, r]) => {
    const eastM = f * sinH + r * cosH;
    const northM = f * cosH - r * sinH;
    return [lng + eastM / METERS_PER_LNG, lat + northM / METERS_PER_LAT];
  });
  ring.push(ring[0]);
  return ring;
}

/**
 * 진행 방향(headingDeg, 북=0° 시계방향)을 정면으로 가리키는 뾰족한 3D 화살촉(Chevron) 링을 생성한다.
 * tipForwardM(꼭짓점), tailForwardM(양 날개 끝), notchForwardM(안쪽 오목점), halfWidthM(좌우 반폭)
 */
export function orientedChevronRing(
  lat: number,
  lng: number,
  headingDeg: number,
  tipForwardM: number,
  tailForwardM: number,
  notchForwardM: number,
  halfWidthM: number,
): [number, number][] {
  const rad = (headingDeg * Math.PI) / 180;
  const sinH = Math.sin(rad);
  const cosH = Math.cos(rad);
  const pts: [number, number][] = [
    [tipForwardM, 0], // 정면 화살촉 끝
    [tailForwardM, halfWidthM], // 우측 날개
    [notchForwardM, 0], // 후면 중앙 오목부
    [tailForwardM, -halfWidthM], // 좌측 날개
  ];
  const ring: [number, number][] = pts.map(([f, r]) => {
    const eastM = f * sinH + r * cosH;
    const northM = f * cosH - r * sinH;
    return [lng + eastM / METERS_PER_LNG, lat + northM / METERS_PER_LAT];
  });
  ring.push(ring[0]);
  return ring;
}

/**
 * 진행 방향(headingDeg)으로 퍼져나가는 사다리꼴 전조등 원뿔 빔 링을 생성한다.
 */
export function orientedBeamRing(
  lat: number,
  lng: number,
  headingDeg: number,
  startForwardM: number,
  endForwardM: number,
  startWidthM: number,
  endWidthM: number,
  rightOffsetM = 0,
): [number, number][] {
  const rad = (headingDeg * Math.PI) / 180;
  const sinH = Math.sin(rad);
  const cosH = Math.cos(rad);
  const sHalf = startWidthM * 0.5;
  const eHalf = endWidthM * 0.5;
  const pts: [number, number][] = [
    [startForwardM, rightOffsetM - sHalf],
    [startForwardM, rightOffsetM + sHalf],
    [endForwardM, rightOffsetM + eHalf],
    [endForwardM, rightOffsetM - eHalf],
  ];
  const ring: [number, number][] = pts.map(([f, r]) => {
    const eastM = f * sinH + r * cosH;
    const northM = f * cosH - r * sinH;
    return [lng + eastM / METERS_PER_LNG, lat + northM / METERS_PER_LAT];
  });
  ring.push(ring[0]);
  return ring;
}

const COMPASS_KO = ["북쪽", "북동쪽", "동쪽", "남동쪽", "남쪽", "남서쪽", "서쪽", "북서쪽"] as const;

/** 방위각(0~360°, 북=0° 시계방향)을 한글 8방위 진행 방향으로 변환한다 */
export function headingToKoreanDir(headingDeg: number): string {
  const norm = ((headingDeg % 360) + 360) % 360;
  const idx = Math.round(norm / 45) % 8;
  return COMPASS_KO[idx];
}

/** 한국 버스 노선 분류·혼잡도에 맞춘 실제 도색 색상 */
export function busBodyColor(
  routeName: string,
  crowded?: number | null,
  category?: "city" | "village" | "express" | "airport",
): string {
  if (category === "village") return "#16a34a"; // 마을버스 초록
  if (category === "express") return "#dc2626"; // 광역·직행 빨강
  if (category === "airport") return "#d97706"; // 공항버스 앰버
  if (category === "city") return "#1c7ed6"; // 경기 시내 파랑
  if (crowded === 4) return "#e11d48"; // 매우혼잡 강조
  if (crowded === 3) return "#ea580c"; // 혼잡
  if (/^(M|G|P)\d|^3\d{3}|^4\d{2}|^7\d{2}|^3030|^441|^502|^777/.test(routeName)) {
    return "#dc2626"; // 광역·간선 빨강
  }
  if (/^0\d|마을/.test(routeName)) {
    return "#16a34a"; // 마을버스 초록
  }
  return "#1c7ed6"; // 경기 시내 파랑
}

export interface Bus3DInput {
  key: string;
  routeId: string;
  routeName: string;
  category?: "city" | "village" | "express" | "airport";
  lat: number;
  lng: number;
  heading: number;
  crowded?: number | null;
  lowPlate?: boolean;
  nodeName?: string;
}

export interface Vehicle3DBatch {
  shadows: GeoJSON.Feature[];
  extrusions: GeoJSON.Feature[];
  labels: GeoJSON.Feature[];
  undergroundGlows?: GeoJSON.Feature[];
  undergroundExtrusions?: GeoJSON.Feature[];
  undergroundLabels?: GeoJSON.Feature[];
}

/**
 * 실시간 버스 1대를 실제 미니어처 3D 버스(그림자 + 차체 + 지붕 에어컨 + 전면 유리 + 진행방향 화살표 + 노선 라벨)로 변환한다.
 * 도시 전체(150대+) 동시 렌더링 시에는 compact 모드로 하부 스커트를 생략해 폴리곤 수를 절감하면서도
 * 차체·전면유리·지붕 포드·진행방향 화살표를 그대로 유지한다.
 */
export function appendBus3D(
  batch: Vehicle3DBatch,
  b: Bus3DInput,
  zoomScale = 1,
  compact = false,
  shadowVec?: { eastPerM: number; northPerM: number },
): void {
  const s = Math.max(0.8, Math.min(2.8, zoomScale)) * 1.5;
  const L = (compact ? 11.2 : 11.8) * s;
  const W = (compact ? 3.1 : 3.4) * s;
  const H = 0.95 * s;
  const bodyColor = busBodyColor(b.routeName, b.crowded, b.category);
  const headingRounded = Math.round(((b.heading % 360) + 360) % 360);

  // 한국 도로 우측통행 규격: 진행 방향 오른쪽(+) 차선으로 이동시켜 교행 버스 겹침을 방지한다.
  // (그림자·차체·전조등·지붕 포드·화살촉·라벨을 동일 차선 기준 좌표로 함께 이동)
  const laneOffsetM = Math.max(4.2, W * 0.68 + 1.1);
  const hRad = (b.heading * Math.PI) / 180;
  const busLat = b.lat + (-laneOffsetM * Math.sin(hRad)) / METERS_PER_LAT;
  const busLng = b.lng + (laneOffsetM * Math.cos(hRad)) / METERS_PER_LNG;

  const meta = {
    kind: "bus",
    routeId: b.routeId,
    routeName: b.routeName,
    nodeName: b.nodeName ?? "",
    heading: headingRounded,
    key: b.key,
  };

  // 1) 태양 위치 기반 노면 그림자 (방위각·고도에 맞춰 차체 진행/측면 축으로 투영)
  let shForward = -0.35 * s;
  let shRight = 0.55 * s;
  let shLen = L * 1.08;
  let shWid = W * 1.18;
  if (shadowVec) {
    const mag = Math.hypot(shadowVec.eastPerM, shadowVec.northPerM);
    if (mag >= 0.05) {
      const busH = 5.5 * H;
      const castLen = Math.min(9 * s, busH * mag);
      const eastOff = (shadowVec.eastPerM / mag) * castLen;
      const northOff = (shadowVec.northPerM / mag) * castLen;
      const sinH = Math.sin(hRad);
      const cosH = Math.cos(hRad);
      const projF = eastOff * sinH + northOff * cosH;
      const projR = eastOff * cosH - northOff * sinH;
      shForward = projF * 0.52;
      shRight = projR * 0.52;
      shLen = L * 1.04 + Math.abs(projF) * 0.6;
      shWid = W * 1.1 + Math.abs(projR) * 0.6;
    }
  }
  batch.shadows.push({
    type: "Feature",
    properties: meta,
    geometry: {
      type: "Polygon",
      coordinates: [orientedBoxRing(busLat, busLng, b.heading, shLen, shWid, shForward, shRight)],
    },
  });

  // 2) 하부 휠베이스/범퍼 스커트 (원거리·근접 공통으로 실차 접지감 강조)
  batch.extrusions.push({
    type: "Feature",
    properties: { ...meta, color: "#0f172a", base: 0.15, height: 1.45 * H },
    geometry: {
      type: "Polygon",
      coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.96, W * 0.95)],
    },
  });

  // 3) 메인 3D 버스 차체
  batch.extrusions.push({
    type: "Feature",
    properties: { ...meta, color: bodyColor, base: 1.15 * H, height: 5.05 * H },
    geometry: {
      type: "Polygon",
      coordinates: [orientedBoxRing(busLat, busLng, b.heading, L, W)],
    },
  });

  // 4) 파노라마 측면·전면 유리창 밴드 + 헤드라이트 / 테일램프
  if (!compact) {
    batch.extrusions.push({
      type: "Feature",
      properties: { ...meta, color: "#0f172a", base: 2.55 * H, height: 4.45 * H },
      geometry: {
        type: "Polygon",
        coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.9, W * 1.05, L * 0.04, 0)],
      },
    });
    // 전면 LED 헤드라이트 바
    batch.extrusions.push({
      type: "Feature",
      properties: { ...meta, color: "#fef08a", base: 1.4 * H, height: 2.25 * H },
      geometry: {
        type: "Polygon",
        coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.08, W * 0.92, L * 0.49, 0)],
      },
    });
    // 후면 테일램프 바
    batch.extrusions.push({
      type: "Feature",
      properties: { ...meta, color: "#ef4444", base: 1.45 * H, height: 2.2 * H },
      geometry: {
        type: "Polygon",
        coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.07, W * 0.9, -L * 0.49, 0)],
      },
    });
  } else {
    // 원거리 모드: 랩어라운드 상단 유리창 밴드 + 전면 헤드라이트 포인트
    batch.extrusions.push({
      type: "Feature",
      properties: { ...meta, color: "#0f172a", base: 2.55 * H, height: 4.45 * H },
      geometry: {
        type: "Polygon",
        coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.86, W * 1.04, L * 0.05, 0)],
      },
    });
    batch.extrusions.push({
      type: "Feature",
      properties: { ...meta, color: "#fef08a", base: 1.45 * H, height: 2.2 * H },
      geometry: {
        type: "Polygon",
        coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.08, W * 0.88, L * 0.49, 0)],
      },
    });
  }

  // 5) 밝은 화이트 루프 데크 (45° 항공 시점에서 도로 위 버스 윤곽을 또렷하게 부각)
  batch.extrusions.push({
    type: "Feature",
    properties: { ...meta, color: "#ffffff", base: 5.05 * H, height: 5.5 * H },
    geometry: {
      type: "Polygon",
      coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.94, W * 0.92)],
    },
  });

  // 6) 지붕 에어컨·전기배터리 포드 (저상·전기버스는 이중 루프 포드로 구분)
  if (!compact && b.lowPlate) {
    batch.extrusions.push({
      type: "Feature",
      properties: { ...meta, color: "#f8fafc", base: 5.5 * H, height: 6.45 * H },
      geometry: {
        type: "Polygon",
        coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.34, W * 0.68, L * 0.16, 0)],
      },
    });
    batch.extrusions.push({
      type: "Feature",
      properties: { ...meta, color: "#e2e8f0", base: 5.5 * H, height: 6.35 * H },
      geometry: {
        type: "Polygon",
        coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.28, W * 0.64, -L * 0.24, 0)],
      },
    });
  } else {
    batch.extrusions.push({
      type: "Feature",
      properties: { ...meta, color: "#e2e8f0", base: 5.5 * H, height: 6.45 * H },
      geometry: {
        type: "Polygon",
        coordinates: [orientedBoxRing(busLat, busLng, b.heading, L * 0.52, W * 0.66, -L * 0.04, 0)],
      },
    });
  }

  // 7) 전면 진행 방향 미니 화살촉 (앞차와 겹치지 않도록 컴팩트하게 배치)
  batch.extrusions.push({
    type: "Feature",
    properties: { ...meta, color: bodyColor, base: 0.2 * H, height: 0.95 * H },
    geometry: {
      type: "Polygon",
      coordinates: [
        orientedChevronRing(busLat, busLng, b.heading, L * 0.78, L * 0.54, L * 0.6, W * 0.32),
      ],
    },
  });

  // 8) 상단 노선번호 라벨 (OpenFreeMap Noto Sans 폰트에 없는 이모지 제외해 404 방지)
  batch.labels.push({
    type: "Feature",
    properties: {
      ...meta,
      label: !compact && b.lowPlate ? `${b.routeName} 저상` : b.routeName,
      bg: bodyColor,
    },
    geometry: { type: "Point", coordinates: [busLng, busLat] },
  });
}

/**
 * 실시간 안양역 · 경부선 1호선 열차 위치·도착정보(`realtimePosition` + `realtimeStationArrival`)를
 * 실측 역간 물리·시간표(`SubwayTrackSync`)로 동기화해 경부선 복선 선로 위를 달리는
 * 8량 편성 3D 전동차로 생성한다.
 *
 * - 한국 철도 좌측통행 규격 적용: 상행(남→북, 서울 방면)은 서쪽 선로, 하행(북→남, 수원 방면)은 동쪽 선로
 * - `recptnDt` 관측 시각 보정 + 역별 승강장 정차(24초)·가감속 S-커브·급행 무정차 통과·역행 방지 반영
 */
const SUBWAY_CAR_COUNT = 8;

type TrainUndergroundMode = "none" | "all" | "line4-portal";

function renderTrainCars3D(
  batch: Vehicle3DBatch,
  synced: SyncedSubwayTrain[],
  sampleFn: (distanceM: number) => { pos: LatLng; headingDown: number } | null,
  lineName: "1호선" | "4호선",
  defaultStripeColor: string,
  zoomScale = 1,
  undergroundMode: TrainUndergroundMode = "none",
): void {
  if (synced.length === 0) return;

  const s = Math.max(0.85, Math.min(3.2, zoomScale)) * 1.5;
  const carL = 19.2 * s;
  const carW = 4.9 * s;
  const carGap = 21.2 * s;
  const H = 1.15 * s;

  // 한국 철도 좌측통행: 진행 방향 왼쪽(-)으로 복선 오프셋 배치
  const trackOffsetM = -Math.max(4.5, carW * 0.66);

  for (const t of synced) {
    const isUp = t.direction === "up";
    const isExpress = /급행|특급|ITX/i.test(t.trainType);
    const roofStripeColor = isExpress ? "#dc2626" : defaultStripeColor;
    const bodyColor = "#f1f5f9";

    const baseMeta = {
      kind: "subway",
      lineName,
      trainId: t.id,
      trainNo: t.trainNo,
      direction: t.direction,
      trainType: t.trainType,
      destination: t.destination,
      statusLabel: t.statusLabel,
    };

    let leadPos: LatLng | null = null;
    let leadUnderground = false;
    let firstVisible = true;

    for (let c = 0; c < SUBWAY_CAR_COUNT; c++) {
      // 뒤따르는 객차는 선두차 뒤쪽에 순차 배치 → 곡선 선로를 따라 자연스럽게 휘어짐
      const carDistM = isUp ? t.headDistM + c * carGap : t.headDistM - c * carGap;
      const sample = sampleFn(carDistM);
      if (!sample) continue;

      let carUnderground = false;
      let heightScale = 1;
      if (undergroundMode === "all") {
        carUnderground = true;
        heightScale = 0.58;
      } else if (undergroundMode === "line4-portal") {
        if (carDistM <= LINE4_TUNNEL_PORTAL_M) {
          carUnderground = true;
          heightScale = 0.58;
        } else {
          carUnderground = false;
          const rampT = Math.min(1, (carDistM - LINE4_TUNNEL_PORTAL_M) / LINE4_PORTAL_RAMP_M);
          heightScale = 0.48 + 0.52 * rampT;
        }
      }

      const heading = isUp ? (sample.headingDown + 180) % 360 : sample.headingDown;
      const [lat, lng] = sample.pos;
      if (firstVisible) {
        leadPos = [lat, lng];
        leadUnderground = carUnderground;
        firstVisible = false;
      }

      const meta = { ...baseMeta, underground: carUnderground };

      if (carUnderground) {
        const ugGlows = (batch.undergroundGlows ??= []);
        const ugExtrusions = (batch.undergroundExtrusions ??= []);
        const Hu = H * heightScale;

        // 1) 지하 터널 노선색 은은한 글로우 할로
        ugGlows.push({
          type: "Feature",
          properties: { ...meta, kind: "glow", color: roofStripeColor },
          geometry: {
            type: "Polygon",
            coordinates: [orientedBoxRing(lat, lng, heading, carL * 1.18, carW * 1.45, 0, trackOffsetM)],
          },
        });

        // 2) 선두차 진행 방향 전조등 원뿔 빔 (지하 주행 방향 시인성 극대화)
        if (c === 0) {
          ugGlows.push({
            type: "Feature",
            properties: { ...meta, kind: "beam", color: "#bae6fd" },
            geometry: {
              type: "Polygon",
              coordinates: [
                orientedBeamRing(
                  lat,
                  lng,
                  heading,
                  carL * 0.45,
                  carL * 2.15,
                  carW * 0.72,
                  carW * 2.1,
                  trackOffsetM,
                ),
              ],
            },
          });
        }

        // 3) 반투명 홀로그램 고스트 3D 차체
        ugExtrusions.push({
          type: "Feature",
          properties: { ...meta, color: "#bae6fd", base: 0.4 * Hu, height: 4.8 * Hu },
          geometry: {
            type: "Polygon",
            coordinates: [orientedBoxRing(lat, lng, heading, carL, carW, 0, trackOffsetM)],
          },
        });

        // 4) 노선색 지붕 띠
        ugExtrusions.push({
          type: "Feature",
          properties: { ...meta, color: roofStripeColor, base: 4.8 * Hu, height: 6.1 * Hu },
          geometry: {
            type: "Polygon",
            coordinates: [orientedBoxRing(lat, lng, heading, carL * 0.94, carW * 0.88, 0, trackOffsetM)],
          },
        });

        // 5) 선두차 전조등 / 후미차 미등
        if (c === 0) {
          ugExtrusions.push({
            type: "Feature",
            properties: { ...meta, color: "#fef08a", base: 1.4 * Hu, height: 3.4 * Hu },
            geometry: {
              type: "Polygon",
              coordinates: [
                orientedBoxRing(lat, lng, heading, carL * 0.16, carW * 0.94, carL * 0.48, trackOffsetM),
              ],
            },
          });
        } else if (c === SUBWAY_CAR_COUNT - 1) {
          ugExtrusions.push({
            type: "Feature",
            properties: { ...meta, color: "#fb7185", base: 1.5 * Hu, height: 3.1 * Hu },
            geometry: {
              type: "Polygon",
              coordinates: [
                orientedBoxRing(lat, lng, heading, carL * 0.14, carW * 0.9, -carL * 0.48, trackOffsetM),
              ],
            },
          });
        }
      } else {
        const Hs = H * heightScale;

        // 1) 선로 위 그림자
        batch.shadows.push({
          type: "Feature",
          properties: meta,
          geometry: {
            type: "Polygon",
            coordinates: [
              orientedBoxRing(lat, lng, heading, carL * 1.06, carW * 1.16, 0, trackOffsetM + 0.8 * s),
            ],
          },
        });

        // 2) 은백색 3D 전동차 차체
        batch.extrusions.push({
          type: "Feature",
          properties: { ...meta, color: bodyColor, base: 0.7 * Hs, height: 5.0 * Hs },
          geometry: {
            type: "Polygon",
            coordinates: [orientedBoxRing(lat, lng, heading, carL, carW, 0, trackOffsetM)],
          },
        });

        // 3) 측면 객실 유리창 띠
        batch.extrusions.push({
          type: "Feature",
          properties: { ...meta, color: "#1e293b", base: 2.4 * Hs, height: 4.15 * Hs },
          geometry: {
            type: "Polygon",
            coordinates: [orientedBoxRing(lat, lng, heading, carL * 0.9, carW * 1.03, 0, trackOffsetM)],
          },
        });

        // 4) 노선색 지붕 띠 및 냉방기 유닛
        batch.extrusions.push({
          type: "Feature",
          properties: { ...meta, color: roofStripeColor, base: 5.0 * Hs, height: 6.1 * Hs },
          geometry: {
            type: "Polygon",
            coordinates: [
              orientedBoxRing(lat, lng, heading, carL * 0.94, carW * 0.88, 0, trackOffsetM),
            ],
          },
        });
        batch.extrusions.push({
          type: "Feature",
          properties: { ...meta, color: "#e2e8f0", base: 6.1 * Hs, height: 6.8 * Hs },
          geometry: {
            type: "Polygon",
            coordinates: [
              orientedBoxRing(lat, lng, heading, carL * 0.42, carW * 0.56, 0, trackOffsetM),
            ],
          },
        });

        // 5) 선두차 전조등 / 후미차 붉은 미등
        if (c === 0) {
          batch.extrusions.push({
            type: "Feature",
            properties: { ...meta, color: "#fde047", base: 1.5 * Hs, height: 3.4 * Hs },
            geometry: {
              type: "Polygon",
              coordinates: [
                orientedBoxRing(lat, lng, heading, carL * 0.14, carW * 0.92, carL * 0.48, trackOffsetM),
              ],
            },
          });
        } else if (c === SUBWAY_CAR_COUNT - 1) {
          batch.extrusions.push({
            type: "Feature",
            properties: { ...meta, color: "#ef4444", base: 1.6 * Hs, height: 3.1 * Hs },
            geometry: {
              type: "Polygon",
              coordinates: [
                orientedBoxRing(lat, lng, heading, carL * 0.12, carW * 0.88, -carL * 0.48, trackOffsetM),
              ],
            },
          });
        }
      }
    }

    if (leadPos) {
      const dirLabel = isUp ? "상행" : "하행";
      const prefix = isExpress ? `${lineName} 급행` : lineName;
      if (leadUnderground && batch.undergroundLabels) {
        batch.undergroundLabels.push({
          type: "Feature",
          properties: {
            ...baseMeta,
            underground: true,
            label: `${prefix} 지하 · ${t.statusLabel}`,
            bg: roofStripeColor,
          },
          geometry: { type: "Point", coordinates: [leadPos[1], leadPos[0]] },
        });
      } else {
        batch.labels.push({
          type: "Feature",
          properties: {
            ...baseMeta,
            underground: leadUnderground,
            label: `${prefix} ${dirLabel} · ${t.statusLabel}`,
            bg: roofStripeColor,
          },
          geometry: { type: "Point", coordinates: [leadPos[1], leadPos[0]] },
        });
      }
    }
  }
}

export function appendSubwayTrains3D(
  batch: Vehicle3DBatch,
  subway: SubwayPayload | null,
  nowMs: number,
  zoomScale = 1,
  tracker?: SubwayTrackSync,
  railUnderground = false,
): SyncedSubwayTrain[] {
  let synced: SyncedSubwayTrain[];
  if (tracker) {
    synced = tracker.step(subway, LINE1_CORRIDOR_ANCHORS, nowMs);
  } else {
    const raw = extractLiveTrains(subway);
    synced = raw
      .map((t) => {
        const st = computeTruthTrackState(t, LINE1_CORRIDOR_ANCHORS, nowMs);
        if (st.expired) return null;
        return {
          id: t.id,
          trainNo: t.trainNo,
          direction: t.direction,
          trainType: t.trainType,
          destination: t.destination,
          headDistM: st.distM,
          remEtaSec: st.remEtaSec,
          statusLabel: st.statusLabel,
          dwelling: st.dwelling,
        };
      })
      .filter((t): t is SyncedSubwayTrain => t !== null && t.headDistM >= -350 && t.headDistM <= LINE1_TOTAL_M + 350);
  }

  renderTrainCars3D(
    batch,
    synced,
    sampleLine1,
    "1호선",
    "#0052a4",
    zoomScale,
    railUnderground ? "all" : "none",
  );
  return synced;
}

/**
 * 실시간 4호선(과천선) 열차 위치(`trainsLine4`)를 `LINE4_TRACK_DOWN` 실측 선로 위
 * 하늘색(`#00a5de`) 지붕 띠 8량 편성 3D 전동차로 렌더링한다.
 * 금정역 북측 터널 포털(`LINE4_TUNNEL_PORTAL_M`) 이북 구간은 지하 고스트 레이어로 분리한다.
 */
export function appendLine4Trains3D(
  batch: Vehicle3DBatch,
  subway: SubwayPayload | null,
  nowMs: number,
  zoomScale = 1,
  tracker?: SubwayTrackSync,
): SyncedSubwayTrain[] {
  const raw4 = subway?.trainsLine4 ?? [];
  let synced: SyncedSubwayTrain[];
  if (tracker) {
    synced = tracker.step(subway, LINE4_CORRIDOR_ANCHORS, nowMs, raw4);
  } else {
    synced = raw4
      .map((t) => {
        const st = computeTruthTrackState(t, LINE4_CORRIDOR_ANCHORS, nowMs);
        if (st.expired) return null;
        return {
          id: t.id,
          trainNo: t.trainNo,
          direction: t.direction,
          trainType: t.trainType,
          destination: t.destination,
          headDistM: st.distM,
          remEtaSec: st.remEtaSec,
          statusLabel: st.statusLabel,
          dwelling: st.dwelling,
        };
      })
      .filter((t): t is SyncedSubwayTrain => t !== null && t.headDistM >= -350 && t.headDistM <= LINE4_TOTAL_M + 350);
  }

  renderTrainCars3D(batch, synced, sampleLine4, "4호선", "#00a5de", zoomScale, "line4-portal");
  return synced;
}

/**
 * 금정역 북측 4호선(과천선) 지하 터널 포털 3D 구조물 및 라벨 GeoJSON.
 */
export function buildLine4TunnelPortalGeoJSON(): GeoJSON.FeatureCollection {
  const sample = sampleLine4(LINE4_TUNNEL_PORTAL_M);
  if (!sample) return { type: "FeatureCollection", features: [] };
  const [lat, lng] = sample.pos;
  const h = sample.headingDown;
  return {
    type: "FeatureCollection",
    features: [
      // 어두운 터널 내부 입구면
      {
        type: "Feature",
        properties: { kind: "portal-mouth", color: "#0f172a", base: 0.1, height: 6.2 },
        geometry: {
          type: "Polygon",
          coordinates: [orientedBoxRing(lat, lng, h, 14, 16, -6, 0)],
        },
      },
      // 좌측 콘크리트 날개벽
      {
        type: "Feature",
        properties: { kind: "portal-wall", color: "#64748b", base: 0, height: 9.6 },
        geometry: {
          type: "Polygon",
          coordinates: [orientedBoxRing(lat, lng, h, 18, 2.6, 0, -9.2)],
        },
      },
      // 우측 콘크리트 날개벽
      {
        type: "Feature",
        properties: { kind: "portal-wall", color: "#64748b", base: 0, height: 9.6 },
        geometry: {
          type: "Polygon",
          coordinates: [orientedBoxRing(lat, lng, h, 18, 2.6, 0, 9.2)],
        },
      },
      // 상부 콘크리트 문형(린텔) 지붕
      {
        type: "Feature",
        properties: { kind: "portal-roof", color: "#475569", base: 6.2, height: 9.6 },
        geometry: {
          type: "Polygon",
          coordinates: [orientedBoxRing(lat, lng, h, 16, 21, 0, 0)],
        },
      },
      // 4호선 하늘색 상단 띠
      {
        type: "Feature",
        properties: { kind: "portal-stripe", color: "#00a5de", base: 9.6, height: 10.5 },
        geometry: {
          type: "Polygon",
          coordinates: [orientedBoxRing(lat, lng, h, 15.5, 21.2, 0, 0)],
        },
      },
      // 포털 안내 라벨
      {
        type: "Feature",
        properties: { kind: "portal-label", name: "4호선 지하 터널 입구" },
        geometry: { type: "Point", coordinates: [lng, lat] },
      },
    ],
  };
}

export function buildLine1TrackGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { name: "수도권 전철 1호선 (경부선)" },
        geometry: {
          type: "LineString",
          coordinates: LINE1_TRACK.map(([lat, lng]) => [lng, lat]),
        },
      },
    ],
  };
}

export function buildLine1StationsGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: LINE1_STATIONS.map((st) => ({
      type: "Feature",
      properties: {
        name: st.name,
        query: st.query,
        lineName: st.lineName,
        isAnyang: !!st.isAnyang,
      },
      geometry: { type: "Point", coordinates: [st.lng, st.lat] },
    })),
  };
}

export function buildLine4TrackGeoJSON(): GeoJSON.FeatureCollection {
  const portalSample = sampleLine4(LINE4_TUNNEL_PORTAL_M);
  const portalLngLat: [number, number] | null = portalSample
    ? [portalSample.pos[1], portalSample.pos[0]]
    : null;

  const undergroundCoords: [number, number][] = [];
  const surfaceCoords: [number, number][] = [];

  for (let i = 0; i < LINE4_TRACK_DOWN.length; i++) {
    const [lat, lng] = LINE4_TRACK_DOWN[i];
    const d = LINE4_CUM_M[i];
    if (d <= LINE4_TUNNEL_PORTAL_M) {
      undergroundCoords.push([lng, lat]);
    } else {
      surfaceCoords.push([lng, lat]);
    }
  }

  if (portalLngLat) {
    const lastU = undergroundCoords[undergroundCoords.length - 1];
    if (!lastU || lastU[0] !== portalLngLat[0] || lastU[1] !== portalLngLat[1]) {
      undergroundCoords.push(portalLngLat);
    }
    const firstS = surfaceCoords[0];
    if (!firstS || firstS[0] !== portalLngLat[0] || firstS[1] !== portalLngLat[1]) {
      surfaceCoords.unshift(portalLngLat);
    }
  }

  const features: GeoJSON.Feature[] = [];
  if (undergroundCoords.length >= 2) {
    features.push({
      type: "Feature",
      properties: {
        name: "수도권 전철 4호선 (과천선 지하)",
        underground: true,
        section: "underground",
        depthLabel: "4호선 지하 · B2 -18m",
      },
      geometry: {
        type: "LineString",
        coordinates: undergroundCoords,
      },
    });
  }
  if (surfaceCoords.length >= 2) {
    features.push({
      type: "Feature",
      properties: {
        name: "수도권 전철 4호선 (과천선 지상)",
        underground: false,
        section: "surface",
        depthLabel: "4호선 지상",
      },
      geometry: {
        type: "LineString",
        coordinates: surfaceCoords,
      },
    });
  }

  return { type: "FeatureCollection", features };
}

export function buildLine4StationsGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: LINE4_STATIONS.map((st) => ({
      type: "Feature",
      properties: {
        name: st.name,
        query: st.query,
        lineName: st.lineName,
        isAnyang: !!st.isAnyang,
        underground: st.query !== "금정",
      },
      geometry: { type: "Point", coordinates: [st.lng, st.lat] },
    })),
  };
}
