"use client";

import { useState } from "react";
import {
  ANYANG_9_VIEWS,
  ANYANG_ICY_HOTSPOTS,
  ANYANG_RIVER_POINTS,
  ANYANG_SAFE_HOME_ROUTES,
  APAP_ARTWORKS,
  PYEONGCHON_REDEV_DISTRICTS,
  RIVER_SEASON_PALETTES,
  SMART_CITY_CENTER,
  deriveRiverSafetyStatus,
  isSnowPrecip,
  isWinterSafetyActive,
  resolveRiverSeason,
  type AnyangSpecialSelection,
  type AnyangSpecialVisualState,
  type LifeRhythmMode,
  type RiverSeasonMode,
} from "@/lib/anyangSpecial";
import { getAnyangAstronomy } from "@/lib/astronomy";
import Icon from "./Icon";

type ShowcaseTab = "views" | "redev" | "river" | "fx";

const SEASON_OPTIONS: { id: RiverSeasonMode; label: string }[] = [
  { id: "auto", label: "자동" },
  { id: "spring", label: "봄" },
  { id: "summer", label: "여름" },
  { id: "autumn", label: "가을" },
  { id: "winter", label: "겨울" },
];

const RHYTHM_OPTIONS: { id: LifeRhythmMode; label: string }[] = [
  { id: "off", label: "끄기" },
  { id: "auto", label: "자동" },
  { id: "commute", label: "출퇴근" },
  { id: "academy", label: "학원가" },
  { id: "market", label: "시장·상권" },
  { id: "matchday", label: "FC안양" },
];

function kstMinutesFromDate(d: Date): number {
  const kstMs = d.getTime() + 9 * 3600_000;
  const k = new Date(kstMs);
  return k.getUTCHours() * 60 + k.getUTCMinutes();
}

export interface AnyangShowcaseDrawerProps {
  open: boolean;
  onClose: () => void;
  visual: AnyangSpecialVisualState;
  onChangeVisual: (patch: Partial<AnyangSpecialVisualState>) => void;
  onFlyTo: (opts: {
    lat: number;
    lng: number;
    zoom: number;
    pitch?: number;
    bearing?: number;
  }) => void;
  onSetSunTimeMinutes: (minutes: number | null) => void;
  onEnableFilter: (id: "anyang9" | "redev" | "futureRail" | "vision" | "transit") => void;
  onSelectSpecial: (item: AnyangSpecialSelection) => void;
  onOpenCctvByGitsId?: (gitsId: string) => void;
  rain1hMm?: number | null;
  alertsCount?: number;
  weatherPrecip?: string | null;
  weatherTemp?: number | null;
  line4TrainCount?: number;
}

export default function AnyangShowcaseDrawer({
  open,
  onClose,
  visual,
  onChangeVisual,
  onFlyTo,
  onSetSunTimeMinutes,
  onEnableFilter,
  onSelectSpecial,
  onOpenCctvByGitsId,
  rain1hMm = null,
  alertsCount = 0,
  weatherPrecip = null,
  weatherTemp = null,
  line4TrainCount = 0,
}: AnyangShowcaseDrawerProps) {
  const [tab, setTab] = useState<ShowcaseTab>("views");
  if (!open) return null;

  const resolvedSeason =
    visual.riverSeason === "auto" && isSnowPrecip(weatherPrecip)
      ? "winter"
      : resolveRiverSeason(visual.riverSeason);
  const seasonMeta = RIVER_SEASON_PALETTES[resolvedSeason];
  const safety = deriveRiverSafetyStatus(rain1hMm, alertsCount, weatherPrecip, weatherTemp);
  const winterSafetyOn = isWinterSafetyActive(
    visual.winterSafety,
    weatherPrecip,
    weatherTemp,
    rain1hMm,
  );

  const handleManghaeamSunset = () => {
    const mang = ANYANG_9_VIEWS.find((v) => v.isSunsetView) ?? ANYANG_9_VIEWS[3];
    const astro = getAnyangAstronomy(new Date());
    const setDate = astro.sunEvents.set;
    const sunsetMinus18 = setDate
      ? Math.max(330, Math.min(1200, kstMinutesFromDate(new Date(setDate.getTime() - 18 * 60_000))))
      : 1030;
    onEnableFilter("anyang9");
    onSetSunTimeMinutes(sunsetMinus18);
    onFlyTo({
      lat: mang.lat,
      lng: mang.lng,
      zoom: mang.camera?.zoom ?? 15.2,
      pitch: mang.camera?.pitch ?? 62,
      bearing: mang.camera?.bearing ?? -82,
    });
    onSelectSpecial({ kind: "anyang9", item: mang });
  };

  const tabs: { id: ShowcaseTab; label: string }[] = [
    { id: "views", label: "9경·APAP" },
    { id: "redev", label: "선도지구" },
    { id: "river", label: "수변·안전" },
    { id: "fx", label: "3D 연출" },
  ];

  return (
    <section
      aria-label="안양 특색"
      className="glass pop-in absolute bottom-[calc(var(--dock-h)+68px)] left-2.5 z-40 flex max-h-[min(64vh,520px)] w-[min(360px,calc(100vw-20px))] flex-col overflow-hidden rounded-[var(--radius-xl)] sm:bottom-[calc(var(--dock-h)+66px)] sm:left-3"
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <Icon name="sparkles" size={15} className="text-[#d946ef]" />
          <h2 className="text-[13.5px] font-extrabold text-[var(--text)]">안양 특색</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="안양 특색 패널 닫기"
          className="press flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          <Icon name="close" size={15} />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1 border-b border-[var(--border)] bg-[var(--surface-2)]/70 p-1.5">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`press rounded-lg py-1.5 text-[11.5px] font-bold transition ${
                active
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {tab === "views" && (
          <>
            <button
              type="button"
              onClick={handleManghaeamSunset}
              className="press flex w-full items-center justify-between rounded-[var(--radius-lg)] bg-gradient-to-r from-[#ea580c] via-[#f97316] to-[#f59e0b] px-3.5 py-2.5 text-left text-white shadow-sm"
            >
              <div>
                <div className="text-[12.5px] font-extrabold">망해암 일몰 타임 뷰</div>
                <div className="text-[10.5px] font-medium text-white/90">
                  서쪽 능선 각도 · 오늘 실제 일몰 18분 전
                </div>
              </div>
              <Icon name="sunset" size={20} className="shrink-0" />
            </button>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-bold text-[var(--text-faint)]">안양 9경 (공식)</span>
                <button
                  type="button"
                  onClick={() => onEnableFilter("anyang9")}
                  className="text-[10.5px] font-bold text-[#0284c7] hover:underline"
                >
                  지도에 모두 표시
                </button>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {ANYANG_9_VIEWS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      onEnableFilter("anyang9");
                      onFlyTo({
                        lat: v.lat,
                        lng: v.lng,
                        zoom: v.camera?.zoom ?? 15.5,
                        pitch: v.camera?.pitch ?? 56,
                        bearing: v.camera?.bearing ?? -12,
                      });
                      onSelectSpecial({ kind: "anyang9", item: v });
                    }}
                    className="press flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)]/80 px-2.5 py-2 text-left hover:border-[#d946ef]/50"
                  >
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: v.color }}
                    >
                      {v.order}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-bold text-[var(--text)]">
                        {v.name}
                      </div>
                      <div className="truncate text-[10.5px] text-[var(--text-muted)]">
                        {v.dong} · {v.address}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-bold text-[var(--text-faint)]">
                  APAP 야외 작품 ({APAP_ARTWORKS.length}점)
                </span>
                <button
                  type="button"
                  onClick={() => onChangeVisual({ apapZone: !visual.apapZone })}
                  aria-pressed={visual.apapZone}
                  className={`press rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                    visual.apapZone
                      ? "bg-[#c026d3] text-white"
                      : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                  }`}
                >
                  {visual.apapZone ? "아트존 켜짐" : "아트존 켜기"}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {APAP_ARTWORKS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      onChangeVisual({ apapZone: true });
                      onFlyTo({ lat: a.lat, lng: a.lng, zoom: 16.5, pitch: 58, bearing: 16 });
                      onSelectSpecial({ kind: "apap", item: a });
                    }}
                    className="press flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)]/80 px-2.5 py-1.5 text-left hover:border-[#c026d3]/50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[11.5px] font-bold text-[var(--text)]">
                        {a.title}
                      </div>
                      <div className="truncate text-[10px] text-[var(--text-muted)]">
                        {a.artist} · {a.edition}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === "redev" && (
          <>
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-2)]/60 p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[12px] font-extrabold text-[var(--text)]">
                  3D 매스 프리뷰
                </span>
                <span className="text-[11px] font-bold tabular-nums text-[#d97706]">
                  {Math.round(visual.redevMassProgress * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(visual.redevMassProgress * 100)}
                aria-label="평촌 선도지구 3D 매스 프리뷰"
                onChange={(e) => {
                  const pct = Number(e.target.value);
                  if (pct > 0) onEnableFilter("redev");
                  onChangeVisual({ redevMassProgress: pct / 100 });
                }}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--surface)] accent-[#f59e0b]"
              />
              <div className="mt-1.5 flex justify-between text-[10px] font-semibold text-[var(--text-faint)]">
                <span>현재 높이</span>
                <span>재건축 목표 매스</span>
              </div>
            </div>

            <div className="space-y-2">
              {PYEONGCHON_REDEV_DISTRICTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    onEnableFilter("redev");
                    if (visual.redevMassProgress < 0.5) {
                      onChangeVisual({ redevMassProgress: 1 });
                    }
                    onFlyTo({
                      lat: d.center[0],
                      lng: d.center[1],
                      zoom: 15.6,
                      pitch: 58,
                      bearing: -16,
                    });
                    onSelectSpecial({ kind: "redev", item: d });
                  }}
                  className="press w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]/85 p-3 text-left hover:border-[#f59e0b]/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-extrabold text-[var(--text)]">
                      {d.name}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: d.color }}
                    >
                      최고 {d.maxFloors}층
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    {d.complexes}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-[var(--text-faint)]">
                    <span className="tabular-nums">
                      {d.currentHouseholds.toLocaleString()} → {d.targetHouseholds.toLocaleString()}세대
                    </span>
                    <span>{d.status}</span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {tab === "river" && (
          <>
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-2)]/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-[var(--text)]">
                  안양천·학의천 안전 상태
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                  style={{ backgroundColor: safety.color }}
                >
                  {safety.label}
                </span>
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                근거: {safety.basis} (기상청 실측 기반 · 임의 수위 수치 미사용)
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-bold text-[var(--text-faint)]">
                  수변 계절 팔레트
                </span>
                <span className="text-[10.5px] font-semibold text-[var(--text-muted)]">
                  {seasonMeta.label}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1 rounded-[var(--radius)] bg-[var(--surface-2)] p-1">
                {SEASON_OPTIONS.map((opt) => {
                  const active = visual.riverSeason === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onEnableFilter("vision");
                        onChangeVisual({ riverSeason: opt.id });
                      }}
                      className={`press rounded-lg py-1.5 text-[11px] font-bold transition ${
                        active
                          ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                          : "text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-bold text-[var(--text-faint)]">
                  안심귀갓길 · 스마트도시통합센터
                </span>
                <button
                  type="button"
                  aria-pressed={visual.safeHome}
                  onClick={() => onChangeVisual({ safeHome: !visual.safeHome })}
                  className={`press rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                    visual.safeHome
                      ? "bg-[#eab308] text-slate-950"
                      : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                  }`}
                >
                  {visual.safeHome ? "켜짐" : "켜기"}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onChangeVisual({ safeHome: true });
                  onFlyTo({
                    lat: SMART_CITY_CENTER.lat,
                    lng: SMART_CITY_CENTER.lng,
                    zoom: 15.6,
                    pitch: 55,
                  });
                  onSelectSpecial({ kind: "smartcenter" });
                }}
                className="press mb-1.5 w-full rounded-xl border border-[#38bdf8]/40 bg-[#0284c7]/10 px-2.5 py-2 text-left"
              >
                <div className="text-[11.5px] font-extrabold text-[var(--text)]">
                  {SMART_CITY_CENTER.name}
                </div>
                <div className="text-[10.5px] text-[var(--text-muted)]">
                  {SMART_CITY_CENTER.dong} · 야간 안심귀갓길 {ANYANG_SAFE_HOME_ROUTES.length}개 구간
                </div>
              </button>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold text-[var(--text-faint)]">
                안양 생활 리듬 펄스
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-[var(--radius)] bg-[var(--surface-2)] p-1">
                {RHYTHM_OPTIONS.map((opt) => {
                  const active = visual.lifeRhythm === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeVisual({ lifeRhythm: opt.id })}
                      className={`press rounded-lg py-1.5 text-[11px] font-bold transition ${
                        active
                          ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                          : "text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-bold text-[var(--text-faint)]">
                  ❄️ 겨울철 상습 결빙구간 · 제설함 · 노면 CCTV
                </span>
                <span className="text-[10px] font-bold text-[var(--text-muted)]">
                  {winterSafetyOn ? "표시 중" : "대기"}
                </span>
              </div>
              <div className="mb-2 grid grid-cols-3 gap-1 rounded-[var(--radius)] bg-[var(--surface-2)] p-1">
                {(
                  [
                    { id: "auto", label: "자동(강설시)" },
                    { id: "on", label: "항상 표시" },
                    { id: "off", label: "끄기" },
                  ] as const
                ).map((opt) => {
                  const active = (visual.winterSafety ?? "auto") === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeVisual({ winterSafety: opt.id })}
                      className={`press rounded-lg py-1.5 text-[10.5px] font-bold transition ${
                        active
                          ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                          : "text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {ANYANG_ICY_HOTSPOTS.map((spot) => (
                  <div
                    key={spot.id}
                    className="flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-[var(--surface)]/85 px-2.5 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChangeVisual({ winterSafety: "on" });
                        onFlyTo({ lat: spot.lat, lng: spot.lng, zoom: 15.2, pitch: 55 });
                        onSelectSpecial({ kind: "winter", item: spot });
                      }}
                      className="press min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-[11.5px] font-extrabold text-[var(--text)]">
                        {spot.name}
                      </div>
                      <div className="truncate text-[10px] text-[var(--text-muted)]">
                        {spot.dong} · {spot.riskType}
                      </div>
                    </button>
                    {onOpenCctvByGitsId && (
                      <button
                        type="button"
                        onClick={() => onOpenCctvByGitsId(spot.cctvGitsId)}
                        className="press shrink-0 rounded-full border border-sky-400/50 bg-sky-500/12 px-2 py-1 text-[10px] font-extrabold text-sky-700 dark:text-sky-300"
                      >
                        📹 노면 CCTV
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold text-[var(--text-faint)]">
                주요 수변 지점
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {ANYANG_RIVER_POINTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onEnableFilter("vision");
                      onFlyTo({ lat: p.lat, lng: p.lng, zoom: 15.6, pitch: 54 });
                      onSelectSpecial({ kind: "river", item: p });
                    }}
                    className="press rounded-xl border border-[var(--border)] bg-[var(--surface)]/80 px-2.5 py-1.5 text-left"
                  >
                    <div className="text-[11.5px] font-bold text-[var(--text)]">{p.name}</div>
                    <div className="truncate text-[10px] text-[var(--text-muted)]">{p.note}</div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === "fx" && (
          <div className="space-y-2">
            <button
              type="button"
              aria-pressed={visual.districtContrast}
              onClick={() => onChangeVisual({ districtContrast: !visual.districtContrast })}
              className={`press w-full rounded-[var(--radius-lg)] border p-3 text-left transition ${
                visual.districtContrast
                  ? "border-[#f59e0b] bg-[#f59e0b]/12"
                  : "border-[var(--border)] bg-[var(--surface)]/85"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-extrabold text-[var(--text)]">
                  만안구 vs 동안구 대비
                </span>
                <span className="text-[10.5px] font-bold text-[var(--text-muted)]">
                  {visual.districtContrast ? "ON" : "OFF"}
                </span>
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                SGIS 31개 행정동 실측 경계 · 만안구(웜톤 14동) vs 동안구(쿨톤 17동)
              </div>
            </button>

            <button
              type="button"
              aria-pressed={visual.railUnderground}
              onClick={() => {
                const next = !visual.railUnderground;
                onChangeVisual({ railUnderground: next });
                if (next) {
                  onEnableFilter("transit");
                  onFlyTo({ lat: 37.40067, lng: 126.92383, zoom: 14.3, pitch: 54, bearing: -14 });
                }
              }}
              className={`press w-full rounded-[var(--radius-lg)] border p-3 text-left transition ${
                visual.railUnderground
                  ? "border-[#16a34a] bg-[#16a34a]/12"
                  : "border-[var(--border)] bg-[var(--surface)]/85"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-extrabold text-[var(--text)]">
                  경부선 지하화 상부공원
                </span>
                <span className="text-[10.5px] font-bold text-[var(--text-muted)]">
                  {visual.railUnderground ? "ON" : "OFF"}
                </span>
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                상부 선형 녹지공원 + 지하 -24m 3D WebGL 터널·역사·실시간 1호선 입체 주행
              </div>
            </button>

            <button
              type="button"
              aria-pressed={visual.railXray}
              onClick={() => {
                const next = !visual.railXray;
                onChangeVisual({ railXray: next });
                if (next) {
                  onEnableFilter("futureRail");
                  onFlyTo({ lat: 37.40163, lng: 126.97697, zoom: 14.8, pitch: 58, bearing: -20 });
                }
              }}
              className={`press w-full rounded-[var(--radius-lg)] border p-3 text-left transition ${
                visual.railXray
                  ? "border-[#06b6d4] bg-[#06b6d4]/12"
                  : "border-[var(--border)] bg-[var(--surface)]/85"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-extrabold text-[var(--text)]">
                  미래철도 지하 투시 (X-Ray)
                </span>
                <span className="text-[10.5px] font-bold text-[var(--text-muted)]">
                  {visual.railXray ? "ON" : "OFF"}
                </span>
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                건물 반투명 · B2(4호선)·B3(인동·월판)·B4(GTX-C) 3D 지하 터널·수직 환승코어·실시간 3D 열차
              </div>
            </button>

            <button
              type="button"
              aria-pressed={visual.weatherPreview === "snow"}
              onClick={() =>
                onChangeVisual({
                  weatherPreview: visual.weatherPreview === "snow" ? "auto" : "snow",
                })
              }
              className={`press w-full rounded-[var(--radius-lg)] border p-3 text-left transition ${
                visual.weatherPreview === "snow"
                  ? "border-[#38bdf8] bg-[#38bdf8]/12"
                  : "border-[var(--border)] bg-[var(--surface)]/85"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-extrabold text-[var(--text)]">
                  ❄️ 겨울 강설 · 3D 설경 연출
                </span>
                <span className="text-[10.5px] font-bold text-[var(--text-muted)]">
                  {visual.weatherPreview === "snow" ? "ON" : "OFF"}
                </span>
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                함박눈 결정 파티클 · 3D 건물 옥상 적설 · 관악·삼성·수리산 설경
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onEnableFilter("transit");
                onFlyTo({ lat: 37.39427, lng: 126.96387, zoom: 14.1, pitch: 52, bearing: -15 });
              }}
              className="press w-full rounded-[var(--radius-lg)] border border-[#00a5de]/50 bg-[#00a5de]/10 p-3 text-left"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-extrabold text-[var(--text)]">
                  4호선 과천선 3D 열차 보기
                </span>
                <span className="rounded-full bg-[#00a5de] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {line4TrainCount > 0 ? `실시간 ${line4TrainCount}편` : "범계~인덕원"}
                </span>
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                범계·평촌·인덕원 하늘색 8량 편성 3D 전동차 구간으로 이동
              </div>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
