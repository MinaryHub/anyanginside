/**
 * 안양의 시간 — 인구·고령화·산업 변화와 행정 연혁.
 */
import {
  CITY_HISTORY_KEY,
  HISTORY_FETCHED_AT,
  HISTORY_YEARS,
  POPULATION_HISTORY,
  type RegionHistory,
} from "./anyang-history-data";

export { HISTORY_YEARS, HISTORY_FETCHED_AT, POPULATION_HISTORY, type RegionHistory };

export const CITY_HISTORY: RegionHistory = POPULATION_HISTORY[CITY_HISTORY_KEY];

export const POP_HISTORY_SOURCE =
  "행정안전부 주민등록 인구통계 (매년 12월 말, 외국인 제외)";

/** 비율(%) — 소수 첫째 자리 */
export function share(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}

/** 시작 대비 증감률(%) */
export function changePct(from: number, to: number): number {
  return from > 0 ? Math.round(((to - from) / from) * 1000) / 10 : 0;
}

/**
 * 사업체·종사자 수 (안양시, 매년 말 기준).
 *
 * 출처: 안산시 통계 「경기도 시군별 통계 — 사업체」 표의 안양시 행
 *   https://www.ansan.go.kr/stat/common/cntnts/selectContents.do?cntnts_id=C0001017
 * 2020년부터 사업체조사가 행정자료를 쓰는 등록 기반 조사로 바뀌어,
 * 2019년과 2020년 사이 급증은 실제 변화가 아니라 조사 방식 차이다.
 */
export const INDUSTRY_HISTORY = {
  years: [2019, 2020, 2021, 2022, 2023],
  establishments: [45_375, 63_348, 63_452, 65_722, 66_594],
  workers: [261_491, 267_279, 272_065, 276_105, 282_736],
  /** 이 연도부터 조사 방식이 다르다 */
  methodBreakYear: 2020,
  source: "안산시 통계 「경기도 시군별 통계 — 사업체」",
  sourceUrl:
    "https://www.ansan.go.kr/stat/common/cntnts/selectContents.do?cntnts_id=C0001017",
} as const;

export interface TimelineEvent {
  when: string;
  title: string;
  detail?: string;
}

/**
 * 행정 연혁.
 * 출처: 한국민족문화대백과사전 「안양시」 (E0034886) · 안양시청 행정구역 연혁
 */
export const TIMELINE: TimelineEvent[] = [
  {
    when: "1914",
    title: "시흥군 서이면 출범",
    detail: "행정구역 개편으로 과천군 상서면·하서면 등이 합쳐져 서이면이 됨",
  },
  {
    when: "1941",
    title: "시흥군 안양면으로 개칭",
    detail: "안양사(安養寺)에서 유래한 공식 지명 정착",
  },
  { when: "1949.8", title: "안양읍 승격" },
  {
    when: "1963",
    title: "신안양·박달 편입",
    detail: "동면 신안양리·서면 박달리가 안양읍에 편입",
  },
  {
    when: "1973.7.1",
    title: "안양시 승격",
    detail: "시흥군 안양읍이 분리·승격되어 12개 행정동으로 출범",
  },
  {
    when: "1989.5.1",
    title: "만안·동안 출장소 설치 & 평촌신도시 착공",
    detail: "1기 신도시 개발과 함께 동·서 생활권 분화",
  },
  {
    when: "1992.10.1",
    title: "만안구·동안구 승격",
    detail: "두 출장소가 각각 일반구로 승격",
  },
  {
    when: "1994.7.1",
    title: "31개 행정동 체제 완성",
    detail: "안양9동·박달1·2동·귀인동 분동으로 현행 2구 31동 골격 확립",
  },
  {
    when: "2024~2026",
    title: "행정동 명칭 개편",
    detail: "충훈동·관양동·인덕원동(2024), 박달동·호현동(2025), 명학동·병목안동(2026)",
  },
];

export const TIMELINE_SOURCE = "한국민족문화대백과사전 「안양시」";
export const TIMELINE_SOURCE_URL = "https://encykorea.aks.ac.kr/Article/E0034886";
