/**
 * 안양시 인구 통계 (정적 스냅샷).
 *
 * 출처
 * - 동별 인구·세대수: 안양시청 주민등록인구현황 2026년 11월말 기준 (외국인 제외)
 *   https://www.anyang.go.kr/main/ayPopulaion.do?bbsNo=56&key=247
 * - 면적: 위키백과 안양시의 행정 구역 (만안구 36.53km² · 동안구 21.93km² · 시 합계 58.48km²)
 * - 행정동 명칭: 2024~2026년 명칭 개편(충훈·관양·인덕원·박달·호현·명학·병목안) 반영
 */

import { DONG_BOUNDARIES } from "./dong-boundaries";

function centroid(ring: readonly (readonly [number, number])[]) {
  let a = 0;
  let cy = 0;
  let cx = 0;
  for (let i = 0; i < ring.length; i++) {
    const [y1, x1] = ring[i];
    const [y2, x2] = ring[(i + 1) % ring.length];
    const cross = x1 * y2 - x2 * y1;
    a += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  a *= 0.5;
  return { lat: cy / (6 * a), lng: cx / (6 * a) };
}

export interface DongPopulation {
  name: string;
  gu: "만안구" | "동안구";
  population: number;
  /** km² */
  area: number;
  /** 소속 법정동 */
  legalDongs: string[];
  lat: number;
  lng: number;
}

/** 동별 인구 기준 시점 — UI 에 반드시 함께 표시한다 */
export const POPULATION_AS_OF = "2026년 11월";

const RAW: Omit<DongPopulation, "lat" | "lng">[] = [
  // 만안구 14개동 (234,069명 / 36.53km²)
  { name: "안양1동", gu: "만안구", population: 18_970, area: 0.68, legalDongs: ["안양동"] },
  { name: "안양2동", gu: "만안구", population: 21_907, area: 2.85, legalDongs: ["안양동"] },
  { name: "안양3동", gu: "만안구", population: 14_576, area: 1.02, legalDongs: ["안양동"] },
  { name: "안양4동", gu: "만안구", population: 6_571, area: 0.31, legalDongs: ["안양동"] },
  { name: "안양5동", gu: "만안구", population: 14_697, area: 0.51, legalDongs: ["안양동"] },
  { name: "안양6동", gu: "만안구", population: 27_321, area: 1.47, legalDongs: ["안양동"] },
  { name: "안양7동", gu: "만안구", population: 14_985, area: 1.04, legalDongs: ["안양동"] },
  { name: "명학동", gu: "만안구", population: 7_769, area: 1.09, legalDongs: ["안양동"] },
  { name: "병목안동", gu: "만안구", population: 15_362, area: 6.42, legalDongs: ["안양동"] },
  { name: "석수1동", gu: "만안구", population: 18_067, area: 9.21, legalDongs: ["석수동"] },
  { name: "석수2동", gu: "만안구", population: 29_413, area: 3.43, legalDongs: ["석수동"] },
  { name: "충훈동", gu: "만안구", population: 11_525, area: 0.7, legalDongs: ["석수동"] },
  { name: "박달동", gu: "만안구", population: 13_122, area: 0.93, legalDongs: ["박달동"] },
  { name: "호현동", gu: "만안구", population: 19_784, area: 6.89, legalDongs: ["박달동"] },
  // 동안구 17개동 (328,150명 / 21.93km²)
  { name: "비산1동", gu: "동안구", population: 27_997, area: 1.82, legalDongs: ["비산동"] },
  { name: "비산2동", gu: "동안구", population: 12_828, area: 0.46, legalDongs: ["비산동"] },
  { name: "비산3동", gu: "동안구", population: 17_752, area: 5.56, legalDongs: ["비산동"] },
  { name: "부흥동", gu: "동안구", population: 15_676, area: 0.5, legalDongs: ["비산동"] },
  { name: "달안동", gu: "동안구", population: 9_291, area: 0.44, legalDongs: ["비산동"] },
  { name: "관양동", gu: "동안구", population: 31_641, area: 3.19, legalDongs: ["관양동"] },
  { name: "인덕원동", gu: "동안구", population: 17_807, area: 1.79, legalDongs: ["관양동"] },
  { name: "부림동", gu: "동안구", population: 26_432, area: 0.86, legalDongs: ["관양동"] },
  { name: "평촌동", gu: "동안구", population: 14_648, area: 0.82, legalDongs: ["평촌동"] },
  { name: "평안동", gu: "동안구", population: 22_085, area: 0.64, legalDongs: ["평촌동"] },
  { name: "귀인동", gu: "동안구", population: 15_856, area: 0.64, legalDongs: ["평촌동"] },
  { name: "호계1동", gu: "동안구", population: 27_820, area: 1.03, legalDongs: ["호계동"] },
  { name: "호계2동", gu: "동안구", population: 27_214, area: 1.43, legalDongs: ["호계동"] },
  { name: "호계3동", gu: "동안구", population: 23_837, area: 0.75, legalDongs: ["호계동"] },
  { name: "범계동", gu: "동안구", population: 14_881, area: 0.64, legalDongs: ["호계동"] },
  { name: "신촌동", gu: "동안구", population: 12_097, area: 0.66, legalDongs: ["호계동"] },
  { name: "갈산동", gu: "동안구", population: 10_288, area: 0.69, legalDongs: ["호계동"] },
];

/** 좌표는 행정동 경계에서 유도한다 (하드코딩하지 않는다) */
export const DONG_POPULATION: DongPopulation[] = RAW.map((d) => ({
  ...d,
  ...centroid(DONG_BOUNDARIES[d.name]),
}));

/** 시 세대수 — 안양시청 2026년 11월말 기준 (외국인 제외) */
export const HOUSEHOLDS = {
  count: 241_596,
  asOf: "2026년 11월",
  source: "안양시청 주민등록인구현황",
} as const;

/** 안양시 공식 면적 (km²) */
export const CITY_AREA = 58.48;

export const TOTAL_POPULATION = DONG_POPULATION.reduce(
  (sum, d) => sum + d.population,
  0,
);

/** 명/km² */
export function density(population: number, area: number) {
  return Math.round(population / area);
}
