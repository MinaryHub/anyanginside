"use client";

import { useEffect, useRef } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { CATEGORY_MAP, type CategoryKey } from "./anyang";
import {
  DEFAULT_SPECIAL_VISUAL,
  type AnyangSpecialVisualState,
  type LifeRhythmMode,
  type RiverSeasonMode,
  type WeatherPreviewMode,
  type WinterSafetyMode,
} from "./anyangSpecial";
import { DONG_BOUNDARIES } from "./dong-boundaries";
import {
  ALL_MAP_FILTER_IDS,
  type LightingMood,
  type MapEngineMode,
  type MapFilterId,
} from "./map3d";
import { isModeId, type ModeId } from "./modes";

/**
 * 지도·3D 시점·필터·특색 연출 상태를 URL 쿼리로 주고받는다.
 * 상태가 컴포넌트 안에만 있으면 새로고침이나 링크 공유 때 보던 3D 화면을 잃는다.
 */

export const DEFAULT_ACTIVE_FILTERS: MapFilterId[] = ALL_MAP_FILTER_IDS.filter(
  (id) => id !== "anyang9" && id !== "redev" && id !== "futureRail" && id !== "trails",
);

const VALID_FILTER_SET = new Set<string>(ALL_MAP_FILTER_IDS);
const VALID_MOODS = new Set<LightingMood>(["auto", "day", "sunset", "night", "twin"]);
const VALID_RIVER = new Set<RiverSeasonMode>(["auto", "spring", "summer", "autumn", "winter"]);
const VALID_RHYTHM = new Set<LifeRhythmMode>([
  "auto",
  "off",
  "commute",
  "academy",
  "market",
  "matchday",
]);
const VALID_WX = new Set<WeatherPreviewMode>(["auto", "clear", "rain", "snow"]);
const VALID_WS = new Set<WinterSafetyMode>(["auto", "on", "off"]);

export interface UrlState {
  /** null = 둘러보기 (아무 모드도 고르지 않은 기본 상태) */
  mode: ModeId | null;
  lat: number;
  lng: number;
  level: number;
  dong: string | null;
  only: CategoryKey | null;
  /** URL 에 시점 파라미터가 직접 지정되었는지 (기본 진입 시 안양 전체 자동 맞춤 유지용) */
  hasExplicitView?: boolean;
  /** 3D WebGL 연속 줌 (10.5~19) */
  zoom3d?: number | null;
  /** 3D 카메라 기울기 (0~64°) */
  pitch?: number;
  /** 3D 카메라 방위각 (-180~180°) */
  bearing?: number;
  /** 3D/2D 엔진 */
  engine?: MapEngineMode;
  /** 3D 조명 모드 */
  mood?: LightingMood;
  /** 활성 카테고리 필터 */
  filters?: MapFilterId[];
  /** 안양 특색 3D 연출 상태 */
  specialVisual?: AnyangSpecialVisualState;
}

export const DEFAULT_STATE: UrlState = {
  mode: null,
  lat: 37.396,
  lng: 126.938,
  level: 9,
  dong: null,
  only: null,
  hasExplicitView: false,
  zoom3d: null,
  pitch: 42,
  bearing: -16,
  engine: "3d",
  mood: "auto",
  filters: DEFAULT_ACTIVE_FILTERS,
  specialVisual: DEFAULT_SPECIAL_VISUAL,
};

function numOr(raw: string | null, fallback: number, min: number, max: number) {
  const n = Number(raw);
  return raw !== null && Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

function parseFilters(raw: string | null): MapFilterId[] {
  if (!raw) return [...DEFAULT_ACTIVE_FILTERS];
  const cur = new Set<MapFilterId>(DEFAULT_ACTIVE_FILTERS);
  for (const token of raw.split(",")) {
    const t = token.trim();
    if (!t) continue;
    if (t.startsWith("+")) {
      const id = t.slice(1);
      if (VALID_FILTER_SET.has(id)) cur.add(id as MapFilterId);
    } else if (t.startsWith("-")) {
      const id = t.slice(1);
      if (VALID_FILTER_SET.has(id)) cur.delete(id as MapFilterId);
    }
  }
  return ALL_MAP_FILTER_IDS.filter((id) => cur.has(id));
}

function encodeFiltersDiff(filters: MapFilterId[] | undefined): string {
  if (!filters) return "";
  const defSet = new Set<MapFilterId>(DEFAULT_ACTIVE_FILTERS);
  const curSet = new Set<MapFilterId>(filters);
  const tokens: string[] = [];
  for (const id of ALL_MAP_FILTER_IDS) {
    if (curSet.has(id) && !defSet.has(id)) tokens.push(`+${id}`);
    else if (!curSet.has(id) && defSet.has(id)) tokens.push(`-${id}`);
  }
  return tokens.join(",");
}

function parseSpecialVisual(raw: string | null): AnyangSpecialVisualState {
  const out: AnyangSpecialVisualState = { ...DEFAULT_SPECIAL_VISUAL };
  if (!raw) return out;
  for (const part of raw.split(",")) {
    const t = part.trim();
    if (!t) continue;
    if (t === "contrast") out.districtContrast = true;
    else if (t === "ug") out.railUnderground = true;
    else if (t === "xray") out.railXray = true;
    else if (t === "safe") out.safeHome = true;
    else if (t === "apap") out.apapZone = true;
    else if (t.startsWith("redev:")) {
      const pct = Number(t.slice(6));
      if (Number.isFinite(pct) && pct >= 0 && pct <= 100) {
        out.redevMassProgress = Math.round(pct) / 100;
      }
    } else if (t.startsWith("river:")) {
      const v = t.slice(6) as RiverSeasonMode;
      if (VALID_RIVER.has(v)) out.riverSeason = v;
    } else if (t.startsWith("rhythm:")) {
      const v = t.slice(7) as LifeRhythmMode;
      if (VALID_RHYTHM.has(v)) out.lifeRhythm = v;
    } else if (t.startsWith("wx:")) {
      const v = t.slice(3) as WeatherPreviewMode;
      if (VALID_WX.has(v)) out.weatherPreview = v;
    } else if (t.startsWith("ws:")) {
      const v = t.slice(3) as WinterSafetyMode;
      if (VALID_WS.has(v)) out.winterSafety = v;
    }
  }
  return out;
}

function encodeSpecialVisual(sv: AnyangSpecialVisualState | undefined): string {
  if (!sv) return "";
  const tokens: string[] = [];
  if (sv.districtContrast) tokens.push("contrast");
  if (sv.railUnderground) tokens.push("ug");
  if (sv.railXray) tokens.push("xray");
  if (sv.safeHome) tokens.push("safe");
  if (sv.apapZone) tokens.push("apap");
  if (sv.redevMassProgress > 0.005) {
    tokens.push(`redev:${Math.round(Math.min(1, sv.redevMassProgress) * 100)}`);
  }
  if (sv.riverSeason !== DEFAULT_SPECIAL_VISUAL.riverSeason) {
    tokens.push(`river:${sv.riverSeason}`);
  }
  if (sv.lifeRhythm !== DEFAULT_SPECIAL_VISUAL.lifeRhythm) {
    tokens.push(`rhythm:${sv.lifeRhythm}`);
  }
  if (sv.weatherPreview !== DEFAULT_SPECIAL_VISUAL.weatherPreview) {
    tokens.push(`wx:${sv.weatherPreview}`);
  }
  if (sv.winterSafety !== DEFAULT_SPECIAL_VISUAL.winterSafety) {
    tokens.push(`ws:${sv.winterSafety}`);
  }
  return tokens.join(",");
}

/** URL → 상태. 잘못된 값은 조용히 기본값으로 되돌린다 (링크가 깨져도 화면은 떠야 한다) */
export function parseUrlState(sp: ReadonlyURLSearchParams | URLSearchParams): UrlState {
  const m = sp.get("m");
  const d = sp.get("d");
  const c = sp.get("c");
  const rawEngine = sp.get("e");
  const rawMood = sp.get("mood") as LightingMood | null;
  const rawZf = sp.get("zf");
  const parsedZf = rawZf !== null ? Number(rawZf) : NaN;
  const zoom3d =
    rawZf !== null && Number.isFinite(parsedZf) && parsedZf >= 10.5 && parsedZf <= 19
      ? Number(parsedZf.toFixed(2))
      : null;
  const hasExplicitView = Boolean(
    sp.has("lat") || sp.has("lng") || sp.has("z") || sp.has("zf") || sp.has("p") || sp.has("b"),
  );

  return {
    mode: isModeId(m) ? m : null,
    lat: numOr(sp.get("lat"), DEFAULT_STATE.lat, 33, 39),
    lng: numOr(sp.get("lng"), DEFAULT_STATE.lng, 124, 132),
    level: numOr(sp.get("z"), DEFAULT_STATE.level, 1, 12),
    dong: d && d in DONG_BOUNDARIES ? d : null,
    only: c && c in CATEGORY_MAP ? (c as CategoryKey) : null,
    hasExplicitView,
    zoom3d,
    pitch: Math.round(numOr(sp.get("p"), DEFAULT_STATE.pitch ?? 42, 0, 64)),
    bearing: Math.round(numOr(sp.get("b"), DEFAULT_STATE.bearing ?? -16, -180, 180)),
    engine: rawEngine === "2d" ? "2d" : "3d",
    mood: rawMood && VALID_MOODS.has(rawMood) ? rawMood : "auto",
    filters: parseFilters(sp.get("f")),
    specialVisual: parseSpecialVisual(sp.get("fx")),
  };
}

export function toQuery(s: UrlState, forceCamera = false): string {
  const p = new URLSearchParams();
  // 기본값과 같은 항목은 URL 에 넣지 않아 링크를 짧게 유지한다 (forceCamera=true 는 공유 링크용)
  const includeLat = forceCamera || s.lat.toFixed(4) !== DEFAULT_STATE.lat.toFixed(4);
  const includeLng = forceCamera || s.lng.toFixed(4) !== DEFAULT_STATE.lng.toFixed(4);
  if (includeLat) p.set("lat", s.lat.toFixed(4));
  if (includeLng) p.set("lng", s.lng.toFixed(4));
  if (s.zoom3d != null && Number.isFinite(s.zoom3d)) {
    if (forceCamera || Math.abs(s.zoom3d - 12.1) >= 0.08) {
      p.set("zf", s.zoom3d.toFixed(2));
    }
  } else if (s.level !== DEFAULT_STATE.level) {
    p.set("z", String(s.level));
  }
  const pitch = Math.round(s.pitch ?? 42);
  const bearing = Math.round(s.bearing ?? -16);
  if (forceCamera || pitch !== (DEFAULT_STATE.pitch ?? 42)) p.set("p", String(pitch));
  if (forceCamera || bearing !== (DEFAULT_STATE.bearing ?? -16)) p.set("b", String(bearing));
  if (s.engine && s.engine !== "3d") p.set("e", s.engine);
  if (s.mood && s.mood !== "auto") p.set("mood", s.mood);
  if (s.mode && s.mode !== "news") p.set("m", s.mode);
  if (s.dong) p.set("d", s.dong);
  if (s.only) p.set("c", s.only);
  const fDiff = encodeFiltersDiff(s.filters);
  if (fDiff) p.set("f", fDiff);
  const fx = encodeSpecialVisual(s.specialVisual);
  if (fx) p.set("fx", fx);
  return p.toString();
}

/** 현재 3D 카메라·필터·특색 연출을 그대로 재현하는 공유 URL 을 생성한다 */
export function buildShareUrl(state: UrlState, originAndPath: string): string {
  const qs = toQuery(state, true);
  return qs ? `${originAndPath}?${qs}` : originAndPath;
}

/**
 * 상태가 바뀌면 주소창을 갱신한다.
 * router.replace 는 렌더를 다시 태우므로 history API 를 직접 쓴다.
 * 지도 조작 중 히스토리가 폭주하지 않도록 지연을 둔다.
 */
export function useSyncUrl(state: UrlState, delay = 600) {
  const last = useRef("");

  useEffect(() => {
    const t = setTimeout(() => {
      const qs = toQuery(state, false);
      if (qs === last.current) return;
      last.current = qs;
      const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", url);
    }, delay);
    return () => clearTimeout(t);
  }, [state, delay]);
}
