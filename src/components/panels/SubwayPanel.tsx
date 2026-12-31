"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { Section, Skeleton, Empty, LiveDot, Notice, Unavailable } from "@/components/ui";
import {
  ANYANG_STATIONS_LIST,
  computeLiveArrivalEtaSec,
  formatKstClock,
  SUBWAY_APPROACH_SEC,
  SUBWAY_PLATFORM_DWELL_SEC,
} from "@/lib/subway";
import type { ApiEnvelope, SubwayArrival, SubwayPayload } from "@/lib/types";

function formatEta(item: SubwayArrival, nowMs: number, shortName: string): { text: string; urgent: boolean } {
  const rem = computeLiveArrivalEtaSec(item, nowMs);
  if (rem != null) {
    if (rem <= 6 && rem >= -SUBWAY_PLATFORM_DWELL_SEC) {
      return { text: `${shortName} 정차`, urgent: true };
    }
    if (rem < -SUBWAY_PLATFORM_DWELL_SEC) {
      return { text: `${shortName} 출발`, urgent: false };
    }
    const clock = formatKstClock(nowMs + rem * 1000);
    if (rem <= SUBWAY_APPROACH_SEC + 5) {
      return { text: `${shortName} 진입 · ${clock} 도착`, urgent: true };
    }
    if (rem < 55) {
      return { text: `곧 도착 · ${clock} 예정`, urgent: true };
    }
    const min = Math.max(1, Math.round(rem / 60));
    const stHint = item.currentStation ? ` (${item.currentStation})` : "";
    return { text: `${min}분 후 · ${clock} 도착${stHint}`, urgent: min <= 3 };
  }
  if (item.arvlMsg) {
    const urgent = /도착|진입|전역/.test(item.arvlMsg);
    return { text: item.arvlMsg, urgent };
  }
  return { text: "정보 없음", urgent: false };
}

function DirectionCol({
  title,
  sub,
  items,
  nowMs,
  shortName,
}: {
  title: string;
  sub: string;
  items: SubwayArrival[];
  nowMs: number;
  shortName: string;
}) {
  const visibleItems = items.filter((t) => {
    const rem = computeLiveArrivalEtaSec(t, nowMs);
    return rem == null || rem >= -30;
  });

  return (
    <div className="rounded-[var(--radius)] bg-[var(--surface-2)] p-2.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-1">
        <span className="text-[length:var(--text-xs)] font-extrabold text-[var(--info)]">
          {title}
        </span>
        <span className="truncate text-[length:var(--text-2xs)] text-[var(--text-muted)]">
          {sub}
        </span>
      </div>
      {visibleItems.length === 0 ? (
        <p className="py-1 text-[length:var(--text-2xs)] text-[var(--text-faint)]">
          도착 예정 없음
        </p>
      ) : (
        <ul className="space-y-1.5">
          {visibleItems.slice(0, 3).map((t) => {
            const eta = formatEta(t, nowMs, shortName);
            const dest = t.trainLineNm.split("-")[0]?.trim() || t.trainLineNm;
            const isExpress = t.trainType.includes("급행") || t.trainType.includes("특급") || t.trainType.includes("ITX");
            return (
              <li
                key={t.id}
                className="rounded-[8px] bg-[var(--surface)] px-2 py-1.5 text-[length:var(--text-xs)]"
              >
                <div className="flex items-center gap-1">
                  {isExpress && (
                    <span className="shrink-0 rounded bg-[var(--danger-soft)] px-1 text-[11px] font-extrabold text-[var(--danger)]">
                      급행
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate font-bold">{dest}</span>
                  {t.isLast && (
                    <span className="shrink-0 rounded bg-[var(--warn-soft)] px-1 text-[11px] font-bold text-[var(--warn)]">
                      막차
                    </span>
                  )}
                </div>
                <p
                  className="tnum mt-0.5 truncate text-[length:var(--text-2xs)] font-bold"
                  style={{ color: eta.urgent ? "var(--danger)" : "var(--text-muted)" }}
                >
                  {eta.text}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function SubwayPanel({
  res,
  isLoading,
  error,
  selectedStation,
  onChangeStation,
  onFocusStation,
}: {
  res?: ApiEnvelope<SubwayPayload>;
  isLoading: boolean;
  error?: unknown;
  selectedStation?: string;
  onChangeStation?: (query: string) => void;
  onFocusStation: (lat: number, lng: number) => void;
}) {
  const [innerQuery, setInnerQuery] = useState<string>("안양");
  const selectedQuery = selectedStation ?? innerQuery;
  const setSelectedQuery = (q: string) => {
    setInnerQuery(q);
    onChangeStation?.(q);
  };
  const selectedMeta =
    ANYANG_STATIONS_LIST.find((s) => s.query === selectedQuery) ?? ANYANG_STATIONS_LIST[2];
  const { data: altRes, isLoading: altLoading, error: altError } = useSWR<ApiEnvelope<SubwayPayload>>(
    selectedQuery === "안양" ? null : `/api/subway?station=${encodeURIComponent(selectedQuery)}`,
    fetcher,
    { refreshInterval: 30_000, revalidateOnFocus: false },
  );

  const activeRes = selectedQuery === "안양" ? res : altRes;
  const activeLoading = selectedQuery === "안양" ? isLoading : altLoading;
  const activeError = selectedQuery === "안양" ? error : altError;
  const d = activeRes?.data;

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 5_000);
    return () => clearInterval(t);
  }, []);
  const activeCount = d?.trains?.length ?? (d ? d.up.length + d.down.length : 0);
  const missingKey = Boolean(!activeRes?.ok && activeRes?.notice?.includes("SEOUL_SUBWAY_KEY"));
  const isTransfer = selectedMeta.lineName === "1·4호선";
  const isEstimated = d?.source === "schedule-est";
  const lineColor = selectedMeta.lineName === "4호선" ? "#00A5DE" : "#0052A4";
  const upSub = isTransfer
    ? "서울·사당 방면"
    : selectedMeta.lineName === "1호선"
      ? "서울·구로 방면"
      : "과천·사당 방면";
  const downSub = isTransfer
    ? "수원·오이도 방면"
    : selectedMeta.lineName === "1호선"
      ? "금정·수원 방면"
      : "금정·오이도 방면";

  return (
    <Section
      title={`${selectedMeta.lineName} ${selectedMeta.name}`}
      right={
        <div className="flex items-center gap-1.5">
          {isEstimated && (
            <span className="rounded-full bg-[var(--warn-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--warn)]">
              시간표 추정
            </span>
          )}
          {d && activeCount > 0 && (
            <span className="tnum text-[length:var(--text-2xs)] font-bold text-[var(--text-muted)]">
              구간 {activeCount}편성
            </span>
          )}
          <button
            type="button"
            onClick={() => onFocusStation(selectedMeta.lat, selectedMeta.lng)}
            className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[length:var(--text-2xs)] font-bold text-[var(--info)] hover:bg-[var(--surface-3)]"
          >
            역 위치 ↗
          </button>
          <LiveDot live={!!activeRes?.ok && activeCount > 0} stale={isEstimated || !!activeRes?.notice} />
        </div>
      }
    >
      <div className="mb-2 flex flex-wrap gap-1">
        {ANYANG_STATIONS_LIST.map((st) => {
          const on = st.query === selectedQuery;
          const badgeColor = st.lineName === "4호선" ? "#00A5DE" : "#0052A4";
          return (
            <button
              key={st.query}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setSelectedQuery(st.query);
                onFocusStation(st.lat, st.lng);
              }}
              className={`press inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold transition ${
                on
                  ? "border-transparent text-white"
                  : "border-[var(--line)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
              style={on ? { background: badgeColor } : undefined}
            >
              <span
                aria-hidden
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: on ? "#ffffff" : badgeColor }}
              />
              {st.query}
            </button>
          );
        })}
      </div>

      {activeLoading && !d ? (
        <Skeleton rows={2} />
      ) : missingKey ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[var(--radius)] bg-[var(--surface-2)] p-2.5">
              <div className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: lineColor }}
                />
                <span className="text-[length:var(--text-xs)] font-extrabold text-[var(--text)]">
                  ▲ 상행
                </span>
              </div>
              <p className="mt-1 text-[length:var(--text-2xs)] font-semibold text-[var(--text-muted)]">
                {upSub}
              </p>
            </div>
            <div className="rounded-[var(--radius)] bg-[var(--surface-2)] p-2.5">
              <div className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: lineColor }}
                />
                <span className="text-[length:var(--text-xs)] font-extrabold text-[var(--text)]">
                  ▼ 하행
                </span>
              </div>
              <p className="mt-1 text-[length:var(--text-2xs)] font-semibold text-[var(--text-muted)]">
                {downSub}
              </p>
            </div>
          </div>
          <Notice>
            지도에 1호선(석수·관악·안양·명학·금정)과 4호선(금정·범계·평촌·인덕원) 실측 선로를 표시 중입니다.
            실시간 열차 도착 시간은 <code className="font-mono text-[10px]">SEOUL_SUBWAY_KEY</code> 설정 시 활성화됩니다.
          </Notice>
        </div>
      ) : !activeRes?.ok ? (
        <Unavailable reason={activeRes?.notice} error={activeError} />
      ) : !d || (d.up.length === 0 && d.down.length === 0) ? (
        <Empty>지금 {selectedMeta.name}에 도착 예정인 열차가 없습니다.</Empty>
      ) : (
        <div className="space-y-2">
          {activeRes.notice && <Notice>{activeRes.notice}</Notice>}
          <div className="grid grid-cols-2 gap-2">
            <DirectionCol
              title="▲ 상행"
              sub={isTransfer ? "서울·사당" : selectedMeta.lineName === "1호선" ? "서울·구로" : "사당·당고개"}
              items={d.up}
              nowMs={nowMs}
              shortName={selectedMeta.query}
            />
            <DirectionCol
              title="▼ 하행"
              sub={isTransfer ? "수원·오이도" : selectedMeta.lineName === "1호선" ? "금정·수원" : "금정·오이도"}
              items={d.down}
              nowMs={nowMs}
              shortName={selectedMeta.query}
            />
          </div>
        </div>
      )}

      <StationDepthDiagram stationQuery={selectedMeta.query} />
    </Section>
  );
}

interface DepthLayer {
  level: string;
  label: string;
  depth?: string;
  color: string;
  planned?: boolean;
}

const STATION_DEPTH_MAP: Record<string, { note: string; layers: DepthLayer[] }> = {
  인덕원: {
    note: "지하 4중 환승 허브 (X-Ray 모드 권장)",
    layers: [
      { level: "지상", label: "인덕원사거리 · 도로", color: "#64748b" },
      { level: "B1", label: "대합실 · 환승 통로", depth: "-8m", color: "#94a3b8" },
      { level: "B2", label: "4호선 (과천선)", depth: "-18m", color: "#00a5de" },
      { level: "B3", label: "인동선 · 월판선", depth: "-30m", color: "#f97316", planned: true },
      { level: "B4", label: "GTX-C 대심도", depth: "-45m", color: "#8b5cf6", planned: true },
    ],
  },
  범계: {
    note: "시민대로 하부 지하 역사",
    layers: [
      { level: "지상", label: "시민대로 · 범계 로데오", color: "#64748b" },
      { level: "B1", label: "대합실 · 지하상가", depth: "-8m", color: "#94a3b8" },
      { level: "B2", label: "4호선 (과천선)", depth: "-18m", color: "#00a5de" },
    ],
  },
  평촌: {
    note: "시민대로 하부 지하 역사",
    layers: [
      { level: "지상", label: "시민대로 · 안양시청", color: "#64748b" },
      { level: "B1", label: "대합실 · 개찰구", depth: "-8m", color: "#94a3b8" },
      { level: "B2", label: "4호선 (과천선)", depth: "-18m", color: "#00a5de" },
    ],
  },
  금정: {
    note: "북측 터널 포털에서 4호선 지하 진입",
    layers: [
      { level: "지상", label: "1·4호선 환승 승강장 (북측 지하 진입)", color: "#0052a4" },
      { level: "B4", label: "GTX-C 대심도", depth: "-45m", color: "#8b5cf6", planned: true },
    ],
  },
  안양: {
    note: "경부선 지하화 추진 · 월판선 지하 예정",
    layers: [
      { level: "지상", label: "1호선 (경부선 · 지하화 추진)", color: "#0052a4" },
      { level: "B3", label: "월곶~판교선", depth: "-30m", color: "#06b6d4", planned: true },
    ],
  },
};

function StationDepthDiagram({ stationQuery }: { stationQuery: string }) {
  const info = STATION_DEPTH_MAP[stationQuery] ?? {
    note: "지상 경부선 전용 선로 운행",
    layers: [{ level: "지상", label: "1호선 (경부선 지상 승강장)", color: "#0052a4" }],
  };

  return (
    <div className="mt-2.5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface-2)]/70 p-2.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[length:var(--text-2xs)] font-extrabold text-[var(--text)]">
          역사·선로 수직 단면
        </span>
        <span className="truncate text-[10px] font-medium text-[var(--text-muted)]">
          {info.note}
        </span>
      </div>
      <div className="space-y-1">
        {info.layers.map((layer) => (
          <div
            key={`${layer.level}-${layer.label}`}
            className="flex items-center gap-2 rounded-md bg-[var(--surface)]/80 px-2 py-1"
          >
            <span
              className="w-8 shrink-0 rounded px-1 py-0.5 text-center text-[10px] font-extrabold text-white"
              style={{
                backgroundColor: layer.color,
                opacity: layer.planned ? 0.78 : 1,
              }}
            >
              {layer.level}
            </span>
            <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[var(--text)]">
              {layer.label}
              {layer.planned ? " (예정)" : ""}
            </span>
            {layer.depth && (
              <span className="tnum shrink-0 text-[10px] font-bold text-[var(--text-muted)]">
                {layer.depth}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
