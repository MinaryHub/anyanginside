import { kstDateParts, timedFetch } from "./fetcher";
import type { SubwayArrival, SubwayLiveTrain, SubwayPayload } from "./types";

/**
 * 안양역 · 경부선(수도권 전철 1호선) 실시간 열차 도착 및 위치 통합 조회.
 *
 * 서울 열린데이터광장 두 가지 실시간 API 를 병렬 조회·융합한다:
 * 1) `realtimeStationArrival/0/16/의왕`: 안양역 상·하행 도착 예정 초(`barvlDt`),
 *    도착 상태 코드(`arvlCd`), 현재역(`arvlMsg3`), 열차번호(`btrainNo`), 생성시각(`recptnDt`)
 * 2) `realtimePosition/0/100/1호선`: 안양 인접 6개역(금정·군포·당정·안양·성균관대·화서)의
 *    실시간 열차 위치(`statnNm`, `trainSttus`: 0 진입 / 1 도착 / 2 출발 / 3 전역출발)와
 *    관측시각(`recptnDt`) — 안양역을 막 출발한 열차까지 끊김 없이 3D 선로에 추적한다.
 */
export const ANYANG_STATION = {
  name: "안양역",
  query: "안양",
  lineName: "1호선",
  lat: 37.40067,
  lng: 126.92383,
} as const;

export const ANYANG_STATIONS_LIST = [
  { name: "석수역", query: "석수", lineName: "1호선", subwayId: "1001", lat: 37.43454, lng: 126.90256 },
  { name: "관악역", query: "관악", lineName: "1호선", subwayId: "1001", lat: 37.41912, lng: 126.90901 },
  { name: "안양역", query: "안양", lineName: "1호선", subwayId: "1001", lat: 37.40067, lng: 126.92383 },
  { name: "명학역", query: "명학", lineName: "1호선", subwayId: "1001", lat: 37.38598, lng: 126.93517 },
  { name: "금정역", query: "금정", lineName: "1·4호선", subwayId: "1001", lat: 37.37156, lng: 126.94383 },
  { name: "범계역", query: "범계", lineName: "4호선", subwayId: "1004", lat: 37.38982, lng: 126.9507 },
  { name: "평촌역", query: "평촌", lineName: "4호선", subwayId: "1004", lat: 37.39427, lng: 126.96387 },
  { name: "인덕원역", query: "인덕원", lineName: "4호선", subwayId: "1004", lat: 37.40163, lng: 126.97697 },
] as const;

/** 안양 구간 및 전후 인접역 (경부선 북→남 순) */
const CORRIDOR_STATIONS = new Set(["금천구청", "석수", "관악", "안양", "명학", "금정"]);

/**
 * 수도권 1호선(경부선) 북→남 역 순서 및 인접 역간 실측 소요시간(초).
 * 코레일 관할역(안양 등)은 서울 열린데이터광장 `barvlDt`가 0으로 내려오는 경우가 많아
 * 현재역(`arvlMsg3`)·상태코드(`arvlCd`)·급행 여부로 안양역 도착 예정 초를 정밀 산출한다.
 */
const GYEONGBU_ORDER = [
  "청량리",
  "서울",
  "남영",
  "용산",
  "노량진",
  "대방",
  "신길",
  "영등포",
  "신도림",
  "구로",
  "가산디지털단지",
  "독산",
  "금천구청",
  "석수",
  "관악",
  "안양",
  "명학",
  "금정",
  "군포",
  "당정",
  "의왕",
  "성균관대",
  "화서",
  "수원",
  "세류",
  "병점",
  "세마",
  "오산대",
  "오산",
  "진위",
  "송탄",
  "서정리",
  "평택지제",
  "평택",
  "성환",
  "직산",
  "두정",
  "천안",
] as const;

const ANYANG_IDX = GYEONGBU_ORDER.indexOf("안양");

/** 각 구간(i → i+1)의 완행/급행 소요시간(초) */
const GYEONGBU_LEG_LOCAL: number[] = [
  540, 135, 110, 160, 125, 95, 100, 125, 110, 160, 135, 110, 145, 145, 150, 135, 115, 150, 92, 148,
  168, 150, 160, 160, 220, 165, 145, 170, 185, 190, 160, 190, 200, 340, 230, 190, 180,
];
const GYEONGBU_LEG_EXPRESS: number[] = [
  420, 105, 85, 125, 95, 70, 75, 95, 85, 120, 95, 75, 100, 100, 105, 95, 80, 108, 46, 104,
  140, 122, 130, 115, 165, 120, 105, 125, 135, 140, 120, 145, 155, 260, 180, 145, 145,
];

/** 표준 승강장 정차 시간(초) — subwaySync 물리 엔진과 동일 상수 공유 */
export const SUBWAY_PLATFORM_DWELL_SEC = 22;
/** 역 진입 감속 소요시간(초) — subwaySync 물리 엔진과 동일 상수 공유 */
export const SUBWAY_APPROACH_SEC = 17;
/** 상류 이벤트 없이 유지할 최대 유효 시간(초, 7분) — 유령 열차 자동 제거 기준 */
export const SUBWAY_MAX_STALE_SEC = 420;

/** 급행이 주로 정차하는 주요 역 (정차 시간 가산 기준) */
const EXPRESS_STOP_STATIONS = new Set([
  "서울",
  "용산",
  "노량진",
  "영등포",
  "신도림",
  "구로",
  "가산디지털단지",
  "금천구청",
  "안양",
  "금정",
  "의왕",
  "성균관대",
  "수원",
  "병점",
  "오산",
  "서정리",
  "평택",
  "성환",
  "두정",
  "천안",
]);

/** Unix ms 시각을 KST "HH:MM" 시계 문자열로 포맷한다 */
export function formatKstClock(epochMs: number): string {
  const kst = new Date(epochMs + 9 * 3600_000);
  const hh = String(kst.getUTCHours()).padStart(2, "0");
  const mm = String(kst.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * 실시간 도착 항목의 현재 시각(`nowMs`) 기준 남은 도착 예정 초를 계산한다.
 * 기존 120초 상한 캡을 제거해 `recptnDt` 가 2~4분 전인 코레일 1호선 구간에서도
 * 실제 도착 시각 및 3D 열차 위치와 정확히 일치하게 유지한다.
 */
export function computeLiveArrivalEtaSec(
  item: Pick<SubwayArrival, "etaSec" | "observedAt">,
  nowMs: number,
): number | null {
  if (item.etaSec == null || !Number.isFinite(item.etaSec)) return null;
  const ageSec =
    typeof item.observedAt === "number" && Number.isFinite(item.observedAt)
      ? Math.max(0, Math.min(SUBWAY_MAX_STALE_SEC, (nowMs - item.observedAt) / 1000))
      : 0;
  return Math.round(item.etaSec - ageSec);
}

/** 이미 안양역을 지나간 만료 열차(`rem < -26초`)를 제외하고 가장 먼저 도착할 열차를 고른다 */
export function selectNextArrival(
  items: SubwayArrival[] | undefined,
  nowMs: number,
): SubwayArrival | undefined {
  if (!items || items.length === 0) return undefined;
  let best: SubwayArrival | undefined;
  let bestRem = Infinity;
  for (const item of items) {
    const rem = computeLiveArrivalEtaSec(item, nowMs);
    if (rem != null) {
      if (rem < -26) continue;
      if (rem < bestRem) {
        bestRem = rem;
        best = item;
      }
    } else if (!best) {
      best = item;
    }
  }
  return best;
}

/**
 * 서울 열린데이터광장 `barvlDt`가 0으로 내려오는 코레일 1호선 열차의
 * 안양역 도착 예정 시간(초)을 현재역·상태코드·급행 여부로 정밀 추정한다.
 * (`subwaySync.ts` 의 역간 소요시간·정차시간·진입감속시간과 100% 동일 모델)
 */
export function estimateAnyangEtaSec(opts: {
  rawBarvlDt: number;
  statusCode: number | null;
  direction: "up" | "down";
  currentStation: string;
  arvlMsg: string;
  isExpress: boolean;
}): number | null {
  const { rawBarvlDt, statusCode, direction, currentStation, arvlMsg, isExpress } = opts;
  if (Number.isFinite(rawBarvlDt) && rawBarvlDt > 0) {
    return Math.round(rawBarvlDt);
  }

  const normSt = normalizeStationName(currentStation);

  // 안양역 직접 상태 코드 (currentStation 이 비었거나 의왕일 때만)
  if (!normSt || normSt === "안양") {
    if (statusCode === 0) return SUBWAY_APPROACH_SEC;
    if (statusCode === 1) return 0;
    if (statusCode === 2) return null;
  }

  // 직전 역(하행=당정, 상행=성균관대) 기준 상태 코드 (arvlCd 3/4/5)
  const prevStName = direction === "up" ? "명학" : "관악";
  const prevLeg =
    direction === "up"
      ? isExpress ? 95 : 135 : isExpress ? 105 : 150;
  const dwellAtPrev = !isExpress || EXPRESS_STOP_STATIONS.has(prevStName) ? SUBWAY_PLATFORM_DWELL_SEC : 0;
  if (statusCode === 3) return Math.round(prevLeg * 0.65);
  if (statusCode === 4) return prevLeg + SUBWAY_APPROACH_SEC + dwellAtPrev;
  if (statusCode === 5) return prevLeg + dwellAtPrev;

  // 현재역이 경부선 역 목록에 있고 안양역 접근 방향이면 역간 소요시간 + 정차시간 + 현재역 상태 보정
  const stIdx = GYEONGBU_ORDER.indexOf(normSt as (typeof GYEONGBU_ORDER)[number]);
  if (stIdx >= 0 && stIdx !== ANYANG_IDX) {
    // 상행(남→북)은 stIdx > ANYANG_IDX 에서 접근, 하행(북→남)은 stIdx < ANYANG_IDX 에서 접근
    const approaching = direction === "up" ? stIdx > ANYANG_IDX : stIdx < ANYANG_IDX;
    if (!approaching) return null;

    const legs = isExpress ? GYEONGBU_LEG_EXPRESS : GYEONGBU_LEG_LOCAL;
    const from = Math.min(stIdx, ANYANG_IDX);
    const to = Math.max(stIdx, ANYANG_IDX);
    let total = 0;
    for (let i = from; i < to; i++) {
      total += legs[i] ?? (isExpress ? 115 : 150);
      // 중간 정차역(양 끝 제외) 승강장 정차 시간 가산
      if (i > from) {
        const midSt = GYEONGBU_ORDER[i];
        if (!isExpress || EXPRESS_STOP_STATIONS.has(midSt)) {
          total += SUBWAY_PLATFORM_DWELL_SEC;
        }
      }
    }

    // 현재역에서의 상태(0 진입 / 1 도착 / 2 출발)까지 반영해 출발·정차·진입별 오차 제거
    const stopsAtCur = !isExpress || EXPRESS_STOP_STATIONS.has(normSt);
    if (statusCode === 0) {
      total += SUBWAY_APPROACH_SEC + (stopsAtCur ? SUBWAY_PLATFORM_DWELL_SEC : 0);
    } else if (statusCode === 1) {
      total += stopsAtCur ? SUBWAY_PLATFORM_DWELL_SEC : 0;
    } else if (statusCode === 99) {
      // arrival API 의 "[N]번째 전역"은 해당 역 진입~정차 부근이므로 반 정차 시간 가산
      total += stopsAtCur ? Math.round(SUBWAY_PLATFORM_DWELL_SEC * 0.5) : 0;
    }
    return Math.round(total);
  }

  // "[N]번째 전역" 패턴 폴백
  const m = /\[(\d+)\]\s*번째\s*전역/.exec(arvlMsg);
  if (m) {
    const hops = Number(m[1]);
    if (Number.isFinite(hops) && hops > 0 && hops <= 25) {
      return Math.round(hops * (isExpress ? 120 : 155));
    }
  }
  if (arvlMsg.includes("전역 출발")) return Math.round(prevLeg * 0.65);
  if (arvlMsg.includes("전역 진입")) return prevLeg + SUBWAY_APPROACH_SEC + dwellAtPrev;
  if (arvlMsg.includes("전역 도착")) return prevLeg + dwellAtPrev;
  if (arvlMsg.includes("안양 진입") || arvlMsg === "진입") return SUBWAY_APPROACH_SEC;
  if (arvlMsg.includes("안양 도착") || arvlMsg === "도착") return 0;
  return null;
}

interface RawArrival {
  subwayId?: string;
  updnLine?: string;
  trainLineNm?: string;
  arvlMsg2?: string;
  arvlMsg3?: string;
  barvlDt?: string;
  arvlCd?: string | number;
  btrainSttus?: string;
  lstcarAt?: string;
  recptnDt?: string;
  ordkey?: string;
  btrainNo?: string;
  bstatnNm?: string;
}

interface RawPosition {
  subwayId?: string;
  statnNm?: string;
  trainNo?: string;
  recptnDt?: string;
  updnLine?: string | number;
  statnTnm?: string;
  trainSttus?: string | number;
  directAt?: string | number;
  lstcarAt?: string | number;
}

interface SeoulSubwayResponse {
  errorMessage?: {
    status?: number;
    code?: string;
    message?: string;
  };
  status?: number;
  code?: string;
  message?: string;
  realtimeArrivalList?: RawArrival[];
  realtimePositionList?: RawPosition[];
}

/** SEOUL_SUBWAY_KEY 가 없을 때 던지는 고정 메시지 (호출부에서 "키 없음" 판별용) */
export const SUBWAY_MISSING_KEY = "SEOUL_SUBWAY_KEY 미설정";

export function hasSubwayKey(rawKey?: string): boolean {
  return !!rawKey?.trim();
}

/** 서울 열린데이터광장 KST 시각 문자열("YYYY-MM-DD HH:mm:ss" 또는 "YYYYMMDDHHmmss")을 Unix ms 로 변환 */
export function parseSeoulKstMs(raw: string | undefined, fallbackMs: number): number {
  if (!raw) return fallbackMs;
  const s = raw.trim();
  // "2026-12-13 23:45:08" 형태
  const m1 = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s);
  if (m1) {
    const parsed = Date.parse(`${m1[1]}-${m1[2]}-${m1[3]}T${m1[4]}:${m1[5]}:${m1[6]}+09:00`);
    if (Number.isFinite(parsed) && Math.abs(fallbackMs - parsed) < 6 * 3600_000) {
      return Math.min(fallbackMs, parsed);
    }
  }
  // "20261213234508" 형태
  const m2 = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(s);
  if (m2) {
    const parsed = Date.parse(`${m2[1]}-${m2[2]}-${m2[3]}T${m2[4]}:${m2[5]}:${m2[6]}+09:00`);
    if (Number.isFinite(parsed) && Math.abs(fallbackMs - parsed) < 6 * 3600_000) {
      return Math.min(fallbackMs, parsed);
    }
  }
  return fallbackMs;
}

function normalizeStationName(raw?: string): string {
  if (!raw) return "";
  return raw.trim().replace(/역$/, "").replace(/\s+/g, "");
}

function normalizeTrainNo(raw?: string): string {
  if (!raw) return "";
  const cleaned = raw.trim().replace(/^K/i, "").replace(/^0+/, "");
  return cleaned || raw.trim();
}

function extractStationFromMsg(msg2: string, msg3: string): string {
  const c3 = normalizeStationName(msg3);
  if (c3 && CORRIDOR_STATIONS.has(c3)) return c3;
  // arvlMsg2 안의 "(당정)" 또는 "군포 출발" 형태에서 역명 추출
  for (const st of CORRIDOR_STATIONS) {
    if (msg2.includes(st) || msg3.includes(st)) return st;
  }
  if (c3) return c3;
  const paren = /\(([^)]+)\)/.exec(msg2);
  return paren ? normalizeStationName(paren[1]) : "";
}

function mapPositionStatusLabel(station: string, sttus: number): string {
  if (sttus === 0) return `${station} 진입`;
  if (sttus === 1) return `${station} 도착`;
  if (sttus === 2) return `${station} 출발`;
  if (sttus === 3) return `${station} 전역 출발`;
  return `${station} 운행 중`;
}

function mapDirectAt(directAt?: string | number): string {
  const code = String(directAt ?? "0").trim();
  if (code === "1") return "급행";
  if (code === "7") return "특급";
  return "일반";
}

/** 1호선 심야 비운행 시간대(01:15 ~ 04:45 KST) 여부 — 불필요한 API 할당량 소진 방지 */
function isSubwayClosedHour(): boolean {
  const { hhmm } = kstDateParts();
  return hhmm >= 115 && hhmm < 445;
}

async function fetchArrivals(key: string, stationQuery: string, subwayId: string): Promise<RawArrival[]> {
  const url = `http://swopenAPI.seoul.go.kr/api/subway/${encodeURIComponent(key)}/json/realtimeStationArrival/0/16/${encodeURIComponent(stationQuery)}`;
  const res = await timedFetch(url, {}, 7_500);
  if (!res.ok) throw new Error(`지하철 도착 API HTTP ${res.status}`);

  const json = (await res.json()) as SeoulSubwayResponse;
  const code = json.errorMessage?.code ?? json.code;
  // INFO-200 = 막차 종료 등 현재 운행 열차 없음 (정상 빈 상태)
  if (code && code !== "INFO-000" && code !== "INFO-200") {
    throw new Error(`${code}: ${json.errorMessage?.message ?? json.message ?? "조회 오류"}`);
  }
  return (json.realtimeArrivalList ?? []).filter(
    (r) => !r.subwayId || r.subwayId === subwayId,
  );
}

const LINE4_CORRIDOR_STATIONS = new Set([
  "산본",
  "금정",
  "범계",
  "평촌",
  "인덕원",
  "정부과천청사",
  "과천",
]);

async function fetchLine4Positions(key: string): Promise<RawPosition[]> {
  const url = `http://swopenAPI.seoul.go.kr/api/subway/${encodeURIComponent(key)}/json/realtimePosition/0/100/${encodeURIComponent("4호선")}`;
  const res = await timedFetch(url, {}, 7_000);
  if (!res.ok) throw new Error(`4호선 위치 API HTTP ${res.status}`);

  const json = (await res.json()) as SeoulSubwayResponse;
  const code = json.errorMessage?.code ?? json.code;
  if (code && code !== "INFO-000" && code !== "INFO-200") {
    throw new Error(`${code}: ${json.errorMessage?.message ?? json.message ?? "조회 오류"}`);
  }
  return (json.realtimePositionList ?? []).filter(
    (r) => (!r.subwayId || r.subwayId === "1004") && LINE4_CORRIDOR_STATIONS.has(normalizeStationName(r.statnNm)),
  );
}

async function fetchLine1Positions(key: string): Promise<RawPosition[]> {
  const url = `http://swopenAPI.seoul.go.kr/api/subway/${encodeURIComponent(key)}/json/realtimePosition/0/100/${encodeURIComponent(ANYANG_STATION.lineName)}`;
  const res = await timedFetch(url, {}, 7_000);
  if (!res.ok) throw new Error(`지하철 위치 API HTTP ${res.status}`);

  const json = (await res.json()) as SeoulSubwayResponse;
  const code = json.errorMessage?.code ?? json.code;
  if (code && code !== "INFO-000" && code !== "INFO-200") {
    throw new Error(`${code}: ${json.errorMessage?.message ?? json.message ?? "조회 오류"}`);
  }
  return (json.realtimePositionList ?? []).filter(
    (r) => (!r.subwayId || r.subwayId === "1001") && CORRIDOR_STATIONS.has(normalizeStationName(r.statnNm)),
  );
}

export async function fetchAnyangSubway(rawKey?: string, stationQuery = "안양"): Promise<SubwayPayload> {
  const key = rawKey?.trim();
  if (!key) throw new Error(SUBWAY_MISSING_KEY);

  const stationMeta = ANYANG_STATIONS_LIST.find((x) => x.query === stationQuery) ?? ANYANG_STATIONS_LIST[2];
  const nowMs = Date.now();
  if (isSubwayClosedHour()) {
    return {
      stationName: stationMeta.name,
      lineName: stationMeta.lineName,
      lat: stationMeta.lat,
      lng: stationMeta.lng,
      up: [],
      down: [],
      trains: [],
      source: "seoul-live",
      observedAt: nowMs,
      updatedAt: new Date(nowMs).toISOString(),
    };
  }
  if (stationMeta.subwayId !== "1001") {
    const arrRows4 = await fetchArrivals(key, stationMeta.query, stationMeta.subwayId);
    const up4: SubwayArrival[] = [];
    const down4: SubwayArrival[] = [];
    for (let i = 0; i < arrRows4.length; i++) {
      const r = arrRows4[i];
      const updn = String(r.updnLine ?? "");
      const direction: "up" | "down" = updn.includes("상행") || updn.includes("내선") ? "up" : "down";
      const sec = Number(r.barvlDt);
      const arvlCd = Number(r.arvlCd);
      const recptnDt = String(r.recptnDt ?? "").trim();
      const item: SubwayArrival = {
        id: `${direction}:${r.btrainNo || i}:${r.ordkey ?? i}`,
        trainNo: String(r.btrainNo ?? "").trim() || undefined,
        direction,
        trainLineNm: String(r.trainLineNm ?? "").trim() || (direction === "up" ? "상행" : "하행"),
        arvlMsg: String(r.arvlMsg2 ?? r.arvlMsg3 ?? "").trim(),
        etaSec: Number.isFinite(sec) && sec > 0 ? Math.round(sec) : null,
        statusCode: Number.isFinite(arvlCd) ? arvlCd : null,
        currentStation: normalizeStationName(r.arvlMsg3) || undefined,
        trainType: String(r.btrainSttus ?? "일반").trim() || "일반",
        isLast: String(r.lstcarAt ?? "") === "1",
        receivedAt: recptnDt,
        observedAt: parseSeoulKstMs(recptnDt, nowMs),
      };
      if (direction === "up") up4.push(item);
      else down4.push(item);
    }
    return {
      stationName: stationMeta.name,
      lineName: stationMeta.lineName,
      lat: stationMeta.lat,
      lng: stationMeta.lng,
      up: up4.slice(0, 6),
      down: down4.slice(0, 6),
      trains: [],
      source: "seoul-live",
      observedAt: nowMs,
      updatedAt: new Date(nowMs).toISOString(),
    };
  }

  // 도착정보(안양역 ETA)와 실시간 열차위치(1호선 경부선 + 4호선 과천선)를 병렬 조회
  const [arrSettled, posSettled, pos4Settled] = await Promise.allSettled([
    fetchArrivals(key, stationMeta.query, stationMeta.subwayId),
    fetchLine1Positions(key),
    fetchLine4Positions(key),
  ]);

  if (
    arrSettled.status === "rejected" &&
    posSettled.status === "rejected" &&
    pos4Settled.status === "rejected"
  ) {
    throw arrSettled.reason;
  }

  const arrRows = arrSettled.status === "fulfilled" ? arrSettled.value : [];
  const posRows = posSettled.status === "fulfilled" ? posSettled.value : [];
  const pos4Rows = pos4Settled.status === "fulfilled" ? pos4Settled.value : [];

  /** 열차 진행 방향 기준 경부선 진척도 (클수록 더 진행함, 알 수 없으면 -1) */
  const stationProgress = (stationName: string | undefined, direction: "up" | "down"): number => {
    if (!stationName) return -1;
    const idx = GYEONGBU_ORDER.indexOf(normalizeStationName(stationName) as (typeof GYEONGBU_ORDER)[number]);
    if (idx < 0) return -1;
    // 하행(북→남)은 idx 증가가 진행, 상행(남→북)은 idx 감소가 진행
    return direction === "down" ? idx : GYEONGBU_ORDER.length - 1 - idx;
  };

  /** arrival API 상태코드(3/4/5)를 기준역(당정/성균관대) 로컬 상태코드(2/0/1)로 정규화 */
  const normalizeArrStatusForStation = (
    stationName: string,
    statusCode: number | null | undefined,
  ): number => {
    const code = statusCode ?? 99;
    if (stationName && stationName !== "안양") {
      if (code === 3) return 2;
      if (code === 4) return 0;
      if (code === 5) return 1;
    }
    return code;
  };

  const up: SubwayArrival[] = [];
  const down: SubwayArrival[] = [];
  const arrivalByTrain = new Map<string, SubwayArrival>();
  const droppedTrainKeys = new Set<string>();

  for (let i = 0; i < arrRows.length; i++) {
    const r = arrRows[i];
    const updn = String(r.updnLine ?? "");
    const direction: "up" | "down" = updn.includes("상행") || updn.includes("내선") ? "up" : "down";
    const sec = Number(r.barvlDt);
    const arvlCd = Number(r.arvlCd);
    const parsedStatus = Number.isFinite(arvlCd) ? arvlCd : null;
    const msg2 = String(r.arvlMsg2 ?? "").trim();
    const msg3 = String(r.arvlMsg3 ?? "").trim();
    const recptnDt = String(r.recptnDt ?? "").trim();
    const observedAt = parseSeoulKstMs(recptnDt, nowMs);
    const ageSec = Math.max(0, (nowMs - observedAt) / 1000);
    const trainNo = String(r.btrainNo ?? "").trim();
    const currentStation = extractStationFromMsg(msg2, msg3);
    const trainType = String(r.btrainSttus ?? "일반").trim() || "일반";
    const isExpress = /급행|특급|ITX/i.test(trainType);
    const arvlMsg = msg2 || msg3;
    const etaSec = estimateAnyangEtaSec({
      rawBarvlDt: sec,
      statusCode: parsedStatus,
      direction,
      currentStation,
      arvlMsg,
      isExpress,
    });

    // 서울 OpenAPI 잔존 유령 열차 차단 (예: 17분 전 '안양 도착' 상태로 굳은 급행 레코드)
    const isExpiredGhost =
      ageSec > SUBWAY_MAX_STALE_SEC ||
      (etaSec != null && etaSec - ageSec < -45) ||
      (parsedStatus != null && parsedStatus <= 2 && (!currentStation || currentStation === "안양") && ageSec > 180);
    if (isExpiredGhost) continue;

    const item: SubwayArrival = {
      id: `${direction}:${trainNo || i}:${r.ordkey ?? i}`,
      trainNo: trainNo || undefined,
      direction,
      trainLineNm: String(r.trainLineNm ?? "").trim() || (direction === "up" ? "상행" : "하행"),
      arvlMsg,
      etaSec,
      statusCode: parsedStatus,
      currentStation: currentStation || undefined,
      trainType,
      isLast: String(r.lstcarAt ?? "") === "1",
      receivedAt: recptnDt,
      observedAt,
    };

    if (direction === "up") up.push(item);
    else down.push(item);

    const normNo = normalizeTrainNo(trainNo);
    if (normNo) {
      const keyNo = `${direction}:${normNo}`;
      const existing = arrivalByTrain.get(keyNo);
      const curRem = computeLiveArrivalEtaSec(item, nowMs) ?? 99999;
      const prevRem = existing ? (computeLiveArrivalEtaSec(existing, nowMs) ?? 99999) : 99999;
      if (!existing || curRem < prevRem) {
        arrivalByTrain.set(keyNo, item);
      }
    }
  }

  // realtimePosition 과 realtimeStationArrival 을 trainNo 기준으로 융합한다.
  // 두 피드의 관측 시각·진행 역을 비교해 더 최신/앞선 정보를 채택하고,
  // realtimePosition 이 더 최신이면 안양역 도착목록(up/down)에도 동일 ETA 를 반영해
  // 3D 열차 위치 · 열차 라벨 · 안양역 배지 · 시간표 패널이 100% 일치하게 유지한다.
  const trainsMap = new Map<string, SubwayLiveTrain>();
  const matchedArrivalKeys = new Set<string>();
  const anyangUpProg = stationProgress("안양", "up");
  const anyangDownProg = stationProgress("안양", "down");

  for (const p of posRows) {
    const direction: "up" | "down" = String(p.updnLine ?? "") === "0" ? "up" : "down";
    const rawNo = String(p.trainNo ?? "").trim();
    const normNo = normalizeTrainNo(rawNo);
    const stationName = normalizeStationName(p.statnNm);
    if (!stationName) continue;

    const posObsMs = parseSeoulKstMs(p.recptnDt, nowMs);
    const posAgeSec = Math.max(0, (nowMs - posObsMs) / 1000);
    if (posAgeSec > SUBWAY_MAX_STALE_SEC) continue;

    const keyNo = normNo ? `${direction}:${normNo}` : `${direction}:pos:${stationName}`;
    const arr = normNo ? arrivalByTrain.get(keyNo) : undefined;
    if (arr && normNo) matchedArrivalKeys.add(keyNo);

    const posSttus = Number(p.trainSttus);
    const validPosSttus = Number.isFinite(posSttus) ? posSttus : 99;
    const trainType = arr?.trainType && arr.trainType !== "일반" ? arr.trainType : mapDirectAt(p.directAt);
    const isExpress = /급행|특급|ITX/i.test(trainType);
    const destination =
      String(p.statnTnm ?? "").trim() ||
      (arr?.trainLineNm ? arr.trainLineNm.split("-")[0]?.replace(/행$/, "").trim() : "") ||
      (direction === "up" ? "서울" : "수원");

    const posProg = stationProgress(stationName, direction);
    const arrStation = arr?.currentStation || (arr?.statusCode != null && arr.statusCode <= 2 ? "안양" : "");
    const arrProg = stationProgress(arrStation, direction);
    const arrObsMs = arr?.observedAt ?? 0;

    // 어느 피드가 실제로 더 앞선/최신 상태인지 판별
    const arrIsMoreProgressed = Boolean(
      arr &&
        ((arrProg >= 0 && posProg >= 0 && arrProg > posProg) ||
          (arrProg === posProg && arrObsMs > posObsMs + 8_000)),
    );

    if (arrIsMoreProgressed && arr) {
      const normArrStatus = normalizeArrStatusForStation(arrStation, arr.statusCode);
      trainsMap.set(keyNo, {
        id: keyNo,
        trainNo: rawNo || normNo || stationName,
        direction,
        destination,
        trainType,
        stationName: arrStation || stationName,
        statusCode: normArrStatus,
        etaSec: arr.etaSec,
        arvlMsg: arr.arvlMsg,
        isLast: String(p.lstcarAt ?? "") === "1" || Boolean(arr.isLast),
        observedAt: arrObsMs || posObsMs,
        source: "position+arrival",
      });
      continue;
    }

    // realtimePosition 이 더 최신/앞선 경우: pos 기준으로 ETA 를 새로 산출 (구형 arr.etaSec 재사용 금지!)
    const anyangProg = direction === "up" ? anyangUpProg : anyangDownProg;
    const alreadyPassedAnyang =
      (posProg >= 0 && posProg > anyangProg) || (stationName === "안양" && validPosSttus === 2);

    const freshEtaSec = alreadyPassedAnyang
      ? null
      : estimateAnyangEtaSec({
          rawBarvlDt: 0,
          statusCode: validPosSttus,
          direction,
          currentStation: stationName,
          arvlMsg: "",
          isExpress,
        });
    const freshMsg = mapPositionStatusLabel(stationName, validPosSttus);

    // 연결된 arrival 항목도 최신 position 상태로 동기화 (이미 통과했으면 도착목록에서 제거)
    if (arr) {
      if (alreadyPassedAnyang) {
        droppedTrainKeys.add(keyNo);
      } else {
        arr.currentStation = stationName;
        arr.statusCode = validPosSttus;
        arr.etaSec = freshEtaSec;
        arr.arvlMsg = freshMsg;
        arr.observedAt = posObsMs;
      }
    } else if (!alreadyPassedAnyang && freshEtaSec != null && freshEtaSec - posAgeSec >= -26) {
      // arrival API 에 누락됐지만 안양역으로 접근 중인 realtimePosition 열차도 도착목록에 자동 보강
      const synth: SubwayArrival = {
        id: `${keyNo}:pos`,
        trainNo: rawNo || normNo || undefined,
        direction,
        trainLineNm: `${destination}행 - ${direction === "up" ? "관악방면" : "명학방면"}${isExpress ? " (급행)" : ""}`,
        arvlMsg: freshMsg,
        etaSec: freshEtaSec,
        statusCode: validPosSttus,
        currentStation: stationName,
        trainType,
        isLast: String(p.lstcarAt ?? "") === "1",
        receivedAt: String(p.recptnDt ?? "").trim(),
        observedAt: posObsMs,
      };
      if (direction === "up") up.push(synth);
      else down.push(synth);
    }

    trainsMap.set(keyNo, {
      id: keyNo,
      trainNo: rawNo || normNo || stationName,
      direction,
      destination,
      trainType,
      stationName,
      statusCode: validPosSttus,
      etaSec: freshEtaSec,
      arvlMsg: freshMsg,
      isLast: String(p.lstcarAt ?? "") === "1" || Boolean(arr?.isLast),
      observedAt: posObsMs,
      source: arr ? "position+arrival" : "position",
    });
  }

  // 이미 안양역을 출발·통과한 것으로 realtimePosition 이 확인한 열차는 도착목록에서 제외
  const keepArrival = (a: SubwayArrival) => {
    const normNo = normalizeTrainNo(a.trainNo);
    if (normNo && droppedTrainKeys.has(`${a.direction}:${normNo}`)) return false;
    const rem = computeLiveArrivalEtaSec(a, nowMs);
    return rem == null || rem >= -30;
  };
  const liveUp = up.filter(keepArrival);
  const liveDown = down.filter(keepArrival);

  const sortByLiveEta = (a: SubwayArrival, b: SubwayArrival) =>
    (computeLiveArrivalEtaSec(a, nowMs) ?? 99999) - (computeLiveArrivalEtaSec(b, nowMs) ?? 99999);
  liveUp.sort(sortByLiveEta);
  liveDown.sort(sortByLiveEta);

  // realtimePosition 에 없거나 API 제한 시에도 realtimeStationArrival 열차를 빠짐없이 포함
  for (const arr of [...liveUp.slice(0, 6), ...liveDown.slice(0, 6)]) {
    const normNo = normalizeTrainNo(arr.trainNo);
    const keyNo = normNo ? `${arr.direction}:${normNo}` : arr.id;
    if (matchedArrivalKeys.has(keyNo) || trainsMap.has(keyNo)) continue;

    const stationName = arr.currentStation || (arr.statusCode != null && arr.statusCode <= 2 ? "안양" : "");
    const statusCode = normalizeArrStatusForStation(stationName, arr.statusCode);
    const destination =
      arr.trainLineNm.split("-")[0]?.replace(/행$/, "").trim() ||
      (arr.direction === "up" ? "서울" : "수원");

    trainsMap.set(keyNo, {
      id: keyNo,
      trainNo: arr.trainNo || arr.id,
      direction: arr.direction,
      destination,
      trainType: arr.trainType,
      stationName,
      statusCode,
      etaSec: arr.etaSec,
      arvlMsg: arr.arvlMsg,
      isLast: arr.isLast,
      observedAt: arr.observedAt ?? nowMs,
      source: "arrival",
    });
  }

  const trains = [...trainsMap.values()];

  const trainsLine4: SubwayLiveTrain[] = [];
  for (const p of pos4Rows) {
    const direction: "up" | "down" = String(p.updnLine ?? "") === "0" ? "up" : "down";
    const rawNo = String(p.trainNo ?? "").trim();
    const normNo = normalizeTrainNo(rawNo);
    const stationName = normalizeStationName(p.statnNm);
    if (!stationName) continue;
    const posObsMs = parseSeoulKstMs(p.recptnDt, nowMs);
    if (Math.max(0, (nowMs - posObsMs) / 1000) > SUBWAY_MAX_STALE_SEC) continue;
    const posSttus = Number(p.trainSttus);
    const validPosSttus = Number.isFinite(posSttus) ? posSttus : 99;
    trainsLine4.push({
      id: `l4:${direction}:${normNo || stationName}`,
      trainNo: rawNo || normNo || stationName,
      direction,
      destination: String(p.statnTnm ?? "").trim() || (direction === "up" ? "불암산" : "오이도"),
      trainType: mapDirectAt(p.directAt),
      stationName,
      statusCode: validPosSttus,
      etaSec: null,
      arvlMsg: mapPositionStatusLabel(stationName, validPosSttus),
      isLast: String(p.lstcarAt ?? "") === "1",
      observedAt: posObsMs,
      source: "position",
    });
  }

  return {
    stationName: ANYANG_STATION.name,
    lineName: ANYANG_STATION.lineName,
    lat: ANYANG_STATION.lat,
    lng: ANYANG_STATION.lng,
    up: liveUp.slice(0, 6),
    down: liveDown.slice(0, 6),
    trains,
    trainsLine4,
    source: "seoul-live",
    observedAt: nowMs,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

/** 서울 열린데이터광장 일일 호출 한도(ERROR-337) 또는 상류 오류 판별 */
export function isQuotaOrUpstreamSubwayError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /ERROR-337|INFO-300|ERROR-500|HTTP 429|HTTP 5\d\d|AbortError|timeout|fetch failed/i.test(msg);
}

const LINE1_CORRIDOR_LIST = ["금천구청", "석수", "관악", "안양", "명학", "금정"] as const;
const LINE1_CORRIDOR_LEGS = [145, 145, 150, 135, 115] as const;
const LINE4_CORRIDOR_LIST = ["산본", "금정", "범계", "평촌", "인덕원", "정부과천청사", "과천"] as const;
const LINE4_CORRIDOR_LEGS = [140, 145, 130, 150, 165, 125] as const;

function kstSecondsOfDay(nowMs: number): { secOfDay: number; hhmm: number } {
  const kst = new Date(nowMs + 9 * 3600_000);
  const h = kst.getUTCHours();
  const m = kst.getUTCMinutes();
  const s = kst.getUTCSeconds();
  return { secOfDay: h * 3600 + m * 60 + s, hhmm: h * 100 + m };
}

function headwaySecForHour(hhmm: number, isLine4: boolean): number {
  const isRush = (hhmm >= 700 && hhmm < 930) || (hhmm >= 1745 && hhmm < 2015);
  const isLate = hhmm >= 2230 || hhmm < 600;
  if (isLine4) return isRush ? 270 : isLate ? 540 : 390;
  return isRush ? 240 : isLate ? 510 : 360;
}

function buildLineScheduleTrains(opts: {
  linePrefix: string;
  stations: readonly string[];
  legs: readonly number[];
  direction: "up" | "down";
  nowMs: number;
  secOfDay: number;
  headwaySec: number;
  targetIdx: number;
  destination: string;
  nextHint: string;
}): { trains: SubwayLiveTrain[]; arrivals: SubwayArrival[] } {
  const {
    linePrefix,
    stations,
    legs,
    direction,
    nowMs,
    secOfDay,
    headwaySec,
    targetIdx,
    destination,
    nextHint,
  } = opts;
  // up: 남→북(역순), down: 북→남(정순)
  const ordered = direction === "down" ? [...stations] : [...stations].reverse();
  const orderedLegs = direction === "down" ? [...legs] : [...legs].reverse();
  const orderedTargetIdx = direction === "down" ? targetIdx : stations.length - 1 - targetIdx;

  // 각 역 도착/출발 누적 시각 테이블 (출발역 t=0 기준)
  const arrAt: number[] = [0];
  const depAt: number[] = [SUBWAY_PLATFORM_DWELL_SEC];
  for (let i = 0; i < orderedLegs.length; i++) {
    const a = depAt[i] + orderedLegs[i];
    arrAt.push(a);
    depAt.push(a + SUBWAY_PLATFORM_DWELL_SEC);
  }
  const totalRunSec = depAt[depAt.length - 1];
  const targetArrSec = arrAt[Math.max(0, Math.min(arrAt.length - 1, orderedTargetIdx))];

  const phaseOffset = direction === "up" ? Math.round(headwaySec * 0.42) : 0;
  const kMin = Math.floor((secOfDay - totalRunSec - phaseOffset) / headwaySec) - 1;
  const kMax = Math.ceil((secOfDay + headwaySec * 2 - phaseOffset) / headwaySec);

  const trains: SubwayLiveTrain[] = [];
  const arrivals: SubwayArrival[] = [];

  for (let k = kMin; k <= kMax; k++) {
    const originStartSec = k * headwaySec + phaseOffset;
    const elapsed = secOfDay - originStartSec;
    const etaToTarget = Math.round(targetArrSec - elapsed);
    const trainNo = `${linePrefix}${String(((k % 900) + 900) % 900 + 100)}`;

    // 현재 코리더 내 운행 중인 열차만 3D 선로에 배치
    if (elapsed >= 0 && elapsed <= totalRunSec) {
      let curIdx = 0;
      let statusCode = 1;
      for (let i = 0; i < ordered.length; i++) {
        if (elapsed <= depAt[i]) {
          curIdx = i;
          statusCode = elapsed < arrAt[i] - SUBWAY_APPROACH_SEC ? 2 : elapsed < arrAt[i] ? 0 : 1;
          break;
        }
        if (i < orderedLegs.length && elapsed < arrAt[i + 1]) {
          if (elapsed >= arrAt[i + 1] - SUBWAY_APPROACH_SEC) {
            curIdx = i + 1;
            statusCode = 0;
          } else {
            curIdx = i;
            statusCode = 2;
          }
          break;
        }
        curIdx = ordered.length - 1;
        statusCode = 2;
      }
      const stName = ordered[curIdx];
      const msg = `${mapPositionStatusLabel(stName, statusCode)} (시간표 추정)`;
      trains.push({
        id: `${linePrefix}:${direction}:${trainNo}`,
        trainNo,
        direction,
        destination,
        trainType: "일반",
        stationName: stName,
        statusCode,
        etaSec: etaToTarget >= -26 ? etaToTarget : null,
        arvlMsg: msg,
        isLast: false,
        observedAt: nowMs,
        source: "schedule",
      });
    }

    if (etaToTarget >= -20 && etaToTarget <= headwaySec * 2.5) {
      let approxIdx = 0;
      for (let i = 0; i < ordered.length; i++) {
        if (elapsed >= arrAt[i]) approxIdx = i;
      }
      const curSt = elapsed < 0 ? ordered[0] : ordered[approxIdx];
      const etaMin = Math.max(1, Math.round(etaToTarget / 60));
      arrivals.push({
        id: `est:${linePrefix}:${direction}:${trainNo}`,
        trainNo,
        direction,
        trainLineNm: `${destination}행 - ${nextHint}`,
        arvlMsg: etaToTarget <= 30 ? "곧 도착 (시간표 추정)" : `${etaMin}분 후 (${curSt} · 시간표 추정)`,
        etaSec: Math.max(0, etaToTarget),
        statusCode: etaToTarget <= SUBWAY_APPROACH_SEC ? 0 : 99,
        currentStation: curSt,
        trainType: "일반",
        isLast: false,
        receivedAt: formatKstClock(nowMs),
        observedAt: nowMs,
      });
    }
  }

  arrivals.sort((a, b) => (a.etaSec ?? 99999) - (b.etaSec ?? 99999));
  return { trains, arrivals: arrivals.slice(0, 4) };
}

/**
 * 서울시 실시간 지하철 API 일일 호출 한도(ERROR-337) 도달 또는 일시 장애 시
 * KST 시간대별 표준 배차간격과 역간 소요시간으로 1·4호선 추정 열차·도착정보를 생성한다.
 */
export function buildScheduleEstimatedSubway(
  stationQuery = "안양",
  nowMs = Date.now(),
): SubwayPayload {
  const stationMeta =
    ANYANG_STATIONS_LIST.find((x) => x.query === stationQuery) ?? ANYANG_STATIONS_LIST[2];
  const { secOfDay, hhmm } = kstSecondsOfDay(nowMs);
  if (hhmm >= 115 && hhmm < 445) {
    return {
      stationName: stationMeta.name,
      lineName: stationMeta.lineName,
      lat: stationMeta.lat,
      lng: stationMeta.lng,
      up: [],
      down: [],
      trains: [],
      trainsLine4: [],
      source: "schedule-est",
      observedAt: nowMs,
      updatedAt: new Date(nowMs).toISOString(),
    };
  }

  const hw1 = headwaySecForHour(hhmm, false);
  const hw4 = headwaySecForHour(hhmm, true);
  const idx1 = Math.max(0, LINE1_CORRIDOR_LIST.indexOf(stationMeta.query as (typeof LINE1_CORRIDOR_LIST)[number]));
  const idx4 = Math.max(0, LINE4_CORRIDOR_LIST.indexOf(stationMeta.query as (typeof LINE4_CORRIDOR_LIST)[number]));

  const l1Up = buildLineScheduleTrains({
    linePrefix: "E1",
    stations: LINE1_CORRIDOR_LIST,
    legs: LINE1_CORRIDOR_LEGS,
    direction: "up",
    nowMs,
    secOfDay,
    headwaySec: hw1,
    targetIdx: stationMeta.subwayId === "1001" ? idx1 : 3,
    destination: "광운대",
    nextHint: "관악·서울방면",
  });
  const l1Down = buildLineScheduleTrains({
    linePrefix: "E1",
    stations: LINE1_CORRIDOR_LIST,
    legs: LINE1_CORRIDOR_LEGS,
    direction: "down",
    nowMs,
    secOfDay,
    headwaySec: hw1,
    targetIdx: stationMeta.subwayId === "1001" ? idx1 : 3,
    destination: "수원",
    nextHint: "명학·수원방면",
  });

  const l4Up = buildLineScheduleTrains({
    linePrefix: "E4",
    stations: LINE4_CORRIDOR_LIST,
    legs: LINE4_CORRIDOR_LEGS,
    direction: "up",
    nowMs,
    secOfDay,
    headwaySec: hw4,
    targetIdx: stationMeta.subwayId === "1004" ? idx4 : 2,
    destination: "불암산",
    nextHint: "인덕원·사당방면",
  });
  const l4Down = buildLineScheduleTrains({
    linePrefix: "E4",
    stations: LINE4_CORRIDOR_LIST,
    legs: LINE4_CORRIDOR_LEGS,
    direction: "down",
    nowMs,
    secOfDay,
    headwaySec: hw4,
    targetIdx: stationMeta.subwayId === "1004" ? idx4 : 2,
    destination: "오이도",
    nextHint: "금정·안산방면",
  });

  const isLine4Station = stationMeta.subwayId === "1004";
  return {
    stationName: stationMeta.name,
    lineName: stationMeta.lineName,
    lat: stationMeta.lat,
    lng: stationMeta.lng,
    up: isLine4Station ? l4Up.arrivals : l1Up.arrivals,
    down: isLine4Station ? l4Down.arrivals : l1Down.arrivals,
    trains: [...l1Up.trains, ...l1Down.trains],
    trainsLine4: [...l4Up.trains, ...l4Down.trains],
    source: "schedule-est",
    observedAt: nowMs,
    updatedAt: new Date(nowMs).toISOString(),
  };
}
