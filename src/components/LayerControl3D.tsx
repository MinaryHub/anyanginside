"use client";

import { useState } from "react";
import Icon, { LAYER_ICON } from "@/components/Icon";
import type { AnyangSpecialVisualState } from "@/lib/anyangSpecial";
import {
  azimuthToCardinal8Ko,
  getSunPosition,
  kstMinutesToTodayDate,
} from "@/lib/astronomy";
import {
  MOOD_SPECS,
  PUBLIC_LAYERS,
  resolveLightingMood,
  resolveQuality,
  type LightingMood,
  type MapEngineMode,
  type PublicLayerId,
  type PublicLayerState,
  type QualityTier,
} from "@/lib/map3d";

export interface LayerCounts {
  traffic?: number;
  transit?: number;
  medical?: number;
  ev?: number;
  factories?: number;
  civic?: number;
}

const QUALITY_OPTIONS: { id: QualityTier; label: string }[] = [
  { id: "auto", label: "자동" },
  { id: "high", label: "고화질" },
  { id: "medium", label: "표준" },
  { id: "low", label: "절전" },
];

const MOOD_OPTIONS: { id: LightingMood; label: string }[] = [
  { id: "auto", label: "자동" },
  { id: "day", label: "낮" },
  { id: "sunset", label: "노을" },
  { id: "night", label: "야경" },
  { id: "twin", label: "트윈" },
];

const SUN_PRESETS: { label: string; minutes: number | null }[] = [
  { label: "아침", minutes: 510 },
  { label: "정오", minutes: 750 },
  { label: "오후", minutes: 960 },
  { label: "실시간", minutes: null },
];

function formatMinutesHm(mins: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.round(mins)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function currentKstMinutes(): number {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 3600_000);
  return kst.getUTCHours() * 60 + kst.getUTCMinutes();
}

const EXTRA_LAYER_IDS: PublicLayerId[] = ["buildings", "terrain", "weatherFx", "dong3d", "factories"];

/**
 * 지도 표시 설정 팝오버.
 *
 * 검색 메뉴와 중복되던 '명소 시점 바로가기'를 제거하고,
 * 3D/2D 전환 · 3D 표현 레이어 · 조명 · 태양 시간(그림자) · 화질 등 순수 지도 설정만 간결하게 모았다.
 */
export default function LayerControl3D({
  open,
  onClose,
  layers,
  onToggleLayer,
  mood,
  onChangeMood,
  sunTimeMinutes = null,
  onChangeSunTimeMinutes,
  specialVisual,
  onChangeSpecialVisual,
  quality,
  onChangeQuality,
  mapEngine,
  onChangeMapEngine,
  onCopyShareUrl,
}: {
  open: boolean;
  onClose: () => void;
  layers?: PublicLayerState;
  onToggleLayer?: (id: PublicLayerId) => void;
  mood: LightingMood;
  onChangeMood: (m: LightingMood) => void;
  sunTimeMinutes?: number | null;
  onChangeSunTimeMinutes?: (minutes: number | null) => void;
  specialVisual?: AnyangSpecialVisualState;
  onChangeSpecialVisual?: (patch: Partial<AnyangSpecialVisualState>) => void;
  quality: QualityTier;
  onChangeQuality: (q: QualityTier) => void;
  mapEngine: MapEngineMode;
  onChangeMapEngine: (next: MapEngineMode) => void;
  onCopyShareUrl?: () => Promise<boolean> | boolean;
}) {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const sunDate = sunTimeMinutes != null ? kstMinutesToTodayDate(sunTimeMinutes) : new Date();
  const activeSun = getSunPosition(sunDate);
  const sliderVal = Math.max(330, Math.min(1200, sunTimeMinutes ?? currentKstMinutes()));
  const sunSummary = `${sunTimeMinutes != null ? formatMinutesHm(sunTimeMinutes) : "실시간"} · ${azimuthToCardinal8Ko(activeSun.azimuthDeg)} ${Math.round(activeSun.azimuthDeg)}° · ${Math.round(activeSun.altitudeDeg)}°`;
  const resolvedQuality = resolveQuality(quality);
  const resolvedMood = resolveLightingMood(mood, sunDate);
  const extraLayers = EXTRA_LAYER_IDS.map((id) => PUBLIC_LAYERS.find((l) => l.id === id)!).filter(
    Boolean,
  );

  return (
    <section
      aria-label="지도 설정"
      className="glass pop-in absolute right-2.5 top-[calc(58px+env(safe-area-inset-top,0px))] z-40 w-[min(300px,calc(100vw-20px))] overflow-hidden rounded-[var(--radius-xl)] sm:right-3 sm:top-[64px]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5">
        <h2 className="text-[13.5px] font-extrabold text-[var(--text)]">지도 설정</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="설정 닫기"
          className="press grid h-8 w-8 place-items-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
        >
          <Icon name="close" size={15} />
        </button>
      </div>

      <div className="thin-scroll max-h-[min(65dvh,440px)] space-y-3.5 overflow-y-auto overscroll-contain p-3.5">
        {/* 1. 3D / 2D 지도 모드 */}
        <div>
          <span className="mb-1.5 block text-[11px] font-bold text-[var(--text-faint)]">
            지도 보기
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-[var(--radius)] bg-[var(--surface-2)] p-1">
            {(
              [
                { id: "3d", label: "3D 입체" },
                { id: "2d", label: "2D 평면" },
              ] as const
            ).map((opt) => {
              const active = mapEngine === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeMapEngine(opt.id)}
                  className={`press rounded-lg py-1.5 text-[12px] font-bold transition ${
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

        {/* 2. 3D 전용 표현 설정 */}
        {mapEngine === "3d" && (
          <>
            {layers && onToggleLayer && (
              <div>
                <span className="mb-1.5 block text-[11px] font-bold text-[var(--text-faint)]">
                  3D 표현
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {extraLayers.map((l) => {
                    const on = layers[l.id];
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => onToggleLayer(l.id)}
                        aria-pressed={on}
                        className={`press flex items-center gap-2 rounded-[var(--radius)] border px-2.5 py-2 text-left text-[12px] font-bold transition ${
                          on
                            ? "brand-fill"
                            : "border-[var(--border)] bg-[var(--surface-2)]/70 text-[var(--text)] hover:border-[var(--text-faint)]"
                        }`}
                      >
                        <Icon name={LAYER_ICON[l.id]} size={14} className="shrink-0" />
                        <span className="truncate">{l.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-bold text-[var(--text-faint)]">조명</span>
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {mood === "auto"
                    ? `자동(${MOOD_SPECS[resolvedMood].label})`
                    : MOOD_SPECS[resolvedMood].label}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1 rounded-[var(--radius)] bg-[var(--surface-2)] p-1">
                {MOOD_OPTIONS.map((opt) => {
                  const active = mood === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeMood(opt.id)}
                      className={`press rounded-lg py-1.5 text-[11.5px] font-bold transition ${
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

            {onChangeSunTimeMinutes && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--text-faint)]">
                    태양 시간 · 그림자
                  </span>
                  <span className="tnum truncate text-[10.5px] font-semibold text-[var(--text-muted)]">
                    {sunSummary}
                  </span>
                </div>
                <input
                  type="range"
                  min={330}
                  max={1200}
                  step={10}
                  value={sliderVal}
                  aria-label="태양 시간 조절"
                  onChange={(e) => onChangeSunTimeMinutes(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--surface-2)] accent-[#0284c7]"
                />
                <div className="mt-1.5 flex justify-between text-[9.5px] font-semibold text-[var(--text-faint)]">
                  <span>05:30</span>
                  <span>12:30</span>
                  <span>20:00</span>
                </div>
                <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-[var(--radius)] bg-[var(--surface-2)] p-1">
                  {SUN_PRESETS.map((preset) => {
                    const active = sunTimeMinutes === preset.minutes;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeSunTimeMinutes(preset.minutes)}
                        className={`press rounded-lg py-1.5 text-[11px] font-bold transition ${
                          active
                            ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                            : "text-[var(--text-muted)] hover:text-[var(--text)]"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {specialVisual && onChangeSpecialVisual && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[var(--text-faint)]">날씨 연출</span>
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {specialVisual.weatherPreview === "auto"
                      ? "실시간"
                      : specialVisual.weatherPreview === "snow"
                        ? "설경 미리보기"
                        : specialVisual.weatherPreview === "rain"
                          ? "우천 미리보기"
                          : "맑음 미리보기"}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 rounded-[var(--radius)] bg-[var(--surface-2)] p-1">
                  {(
                    [
                      { id: "auto", label: "실시간" },
                      { id: "clear", label: "맑음" },
                      { id: "rain", label: "비" },
                      { id: "snow", label: "눈" },
                    ] as const
                  ).map((opt) => {
                    const active = specialVisual.weatherPreview === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeSpecialVisual({ weatherPreview: opt.id })}
                        className={`press rounded-lg py-1.5 text-[11.5px] font-bold transition ${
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
            )}

            {specialVisual && onChangeSpecialVisual && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[var(--text-faint)]">안양 3D 연출</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ["districtContrast", "만안/동안", "#f59e0b"],
                      ["railUnderground", "경부선 지하화", "#16a34a"],
                      ["railXray", "철도 X-Ray", "#06b6d4"],
                      ["safeHome", "안심귀갓길", "#eab308"],
                    ] as const
                  ).map(([key, label, color]) => {
                    const active = specialVisual[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeSpecialVisual({ [key]: !active })}
                        className={`press rounded-lg border px-2 py-1.5 text-[11px] font-bold transition ${
                          active
                            ? "border-transparent text-white shadow-sm"
                            : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
                        }`}
                        style={active ? { backgroundColor: color } : undefined}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-bold text-[var(--text-faint)]">화질</span>
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {quality === "auto" ? `자동(${resolvedQuality.label})` : resolvedQuality.label}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 rounded-[var(--radius)] bg-[var(--surface-2)] p-1">
                {QUALITY_OPTIONS.map((opt) => {
                  const active = quality === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeQuality(opt.id)}
                      className={`press rounded-lg py-1.5 text-[11.5px] font-bold transition ${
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
          </>
        )}

        {onCopyShareUrl && (
          <div className="border-t border-[var(--border)] pt-3">
            <button
              type="button"
              onClick={async () => {
                const ok = await onCopyShareUrl();
                if (ok) {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2200);
                }
              }}
              className={`press flex w-full items-center justify-center gap-1.5 rounded-[var(--radius)] border px-3 py-2 text-[12px] font-extrabold transition ${
                copied
                  ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--brand)]"
              }`}
            >
              <span>{copied ? "✓" : "🔗"}</span>
              <span>{copied ? "현재 3D 시점 링크 복사됨" : "현재 3D 시점 링크 복사"}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
