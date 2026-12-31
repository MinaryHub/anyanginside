"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type {
  ExpressionSpecification,
  GeoJSONSource,
  Map as MlMap,
  Marker as MlMarker,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { CATEGORY_MAP, NEIGHBOR_BBOX, NEIGHBOR_POLYGON, clampToNeighbor } from "@/lib/anyang";
import { ANYANG_BBOX, ANYANG_BOUNDARY } from "@/lib/anyang-boundary";
import { DONG_BOUNDARIES } from "@/lib/dong-boundaries";
import { DONG_POPULATION, density as calcDensity } from "@/lib/population";
import { dongFor, isInsideAnyang } from "@/lib/geo";
import { LEVEL_COLOR, type TrafficSegment } from "@/lib/traffic";
import { fadeSegments } from "@/lib/edgeFade";
import { TRAFFIC_FADE_PROTOCOL, registerTrafficFadeProtocol } from "@/lib/trafficTileFade";
import {
  NIGHT_ROOF_COLOR,
  NIGHT_WINDOW_PATTERN,
  addNightLightLayers,
  registerWindowPatterns,
  setNightBuildingLights,
  setNightLightsVisible,
} from "@/lib/nightCity";
import { FACADE_PATTERN, registerFacadePatterns } from "@/lib/facades";
import {
  bearingDeg,
  collapseCenterlineForDisplay,
  distM,
  planRun,
  snapWithHeading,
  stepAngleDeg,
  type LatLng,
  type PathAnchor,
  type RouteSegments,
} from "@/lib/busPath";
import {
  appendBus3D,
  appendLine4Trains3D,
  appendSubwayTrains3D,
  buildLine1StationsGeoJSON,
  buildLine1TrackGeoJSON,
  buildLine4StationsGeoJSON,
  buildLine4TrackGeoJSON,
  buildLine4TunnelPortalGeoJSON,
  headingToKoreanDir,
  type Vehicle3DBatch,
} from "@/lib/transit3d";
import {
  ANYANG_9_VIEWS,
  ANYANG_ICY_HOTSPOTS,
  ANYANG_LIFE_ZONES,
  ANYANG_RIVER_POINTS,
  ANYANG_SAFE_HOME_ROUTES,
  ANYANG_SNOW_BOXES,
  APAP_ARTWORKS,
  DEFAULT_SPECIAL_VISUAL,
  PYEONGCHON_REDEV_DISTRICTS,
  RIVER_SEASON_PALETTES,
  SMART_CITY_CENTER,
  buildAnyang9GeoJSON,
  buildApapArtworksGeoJSON,
  buildApapZoneGeoJSON,
  buildDistrictContrastGeoJSON,
  buildIndeogwonQuadNodeGeoJSON,
  buildLifeRhythmGeoJSON,
  buildRailUndergroundParkGeoJSON,
  buildRedevDistrictsGeoJSON,
  buildRiverPointsGeoJSON,
  buildSafeHomeGeoJSON,
  buildWinterSafetyGeoJSON,
  deriveRiverSafetyStatus,
  isSnowPrecip,
  isWinterSafetyActive,
  resolveRiverSeason,
  type AnyangSpecialSelection,
  type AnyangSpecialVisualState,
} from "@/lib/anyangSpecial";
import { SubwayTrackSync, type SyncedSubwayTrain } from "@/lib/subwaySync";
import { UndergroundWebGLLayer } from "@/lib/undergroundWebgl";
import { buildDataPillarsGeoJSON } from "@/lib/data3d";
import { industryGroup } from "@/lib/factories";
import {
  computeLiveArrivalEtaSec,
  formatKstClock,
  selectNextArrival,
  SUBWAY_APPROACH_SEC,
  SUBWAY_PLATFORM_DWELL_SEC,
  ANYANG_STATION,
} from "@/lib/subway";
import {
  FUTURE_RAIL_LINE_MAP,
  buildFutureRailLinesGeoJSON,
  buildFutureRailStationsGeoJSON,
  getFutureRailStationById,
  type FutureRailLineId,
  type FutureRailStation,
} from "@/lib/futureRail";
import {
  buildTrailAnchorsGeoJSON,
  buildTrailsLinesGeoJSON,
  getAnyangTrailById,
  type AnyangTrail,
} from "@/lib/anyang-trails";
import {
  buildVisionBeacons3DGeoJSON,
  buildVisionEcoCorridorGeoJSON,
  buildVisionHubPointsGeoJSON,
  buildVisionSmartAxisGeoJSON,
  buildVisionZonesGeoJSON,
  getAnyangVisionHubById,
  type AnyangVisionHub,
} from "@/lib/anyangVision";
import {
  DONG_METRIC_META,
  MOOD_SPECS,
  isWebGLSupported,
  kakaoLevelToZoom,
  resolveLightingMood,
  resolvePowerBudget,
  resolveQuality,
  zoomToKakaoLevel,
  type CameraPreset,
  type Dong3DMetric,
  type FocusTarget3D,
  type LightingMood,
  type PickedBuilding,
  type PublicLayerState,
  type QualityTier,
  type BasePalette,
  type ResolvedMood,
} from "@/lib/map3d";
import {
  BUILDING_CAT_LABEL,
  buildArchitecturalColorExpr,
  buildRoofColorExpr,
  buildSolarShadowsGeoJSON,
  loadAnyangBuildings3D,
  type BuildingCatCode,
} from "@/lib/buildings3d";
import { kstMinutesToTodayDate, resolveCelestialScene } from "@/lib/astronomy";
import {
  buildTrafficSpeedGrid,
  computeCalibratedBusPos,
  defaultBusSpeedMps,
  maxPhysicalSpeedMps,
  recordBusSpeedSample,
  resolveObservedAtMs,
  sampleTrafficSpeedFactor,
  stepElasticBusPhysics,
  type BusSpeedSample,
  type TrafficSpeedGrid,
} from "@/lib/busCalibration";
import type { Cctv } from "@/lib/cctvTypes";
import type { LandmarkItem } from "@/components/KakaoMap";
import AnyangWeatherOverlay from "@/components/AnyangWeatherOverlay";
import type {
  Aircraft,
  AirGrade,
  BusPositionsPayload,
  BusStop,
  EmergencyRoom,
  EvStation,
  FactoryItem,
  Incident,
  LibraryItem,
  LocalCurrencyMerchant,
  MedicalPlace,
  Place,
  ShelterItem,
  SubwayPayload,
  WeatherNow,
} from "@/lib/types";

const OPENFREEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const TERRARIUM_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const STYLE_LS_KEY = "anyang:ofm-liberty-style:v1";
const STYLE_LS_TTL_MS = 24 * 60 * 60_000;

let cachedStylePromise: Promise<StyleSpecification> | null = null;

function readCachedStyle(): { style: StyleSpecification; fresh: boolean } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STYLE_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; style?: StyleSpecification };
    if (!parsed?.style?.layers || !Array.isArray(parsed.style.layers)) return null;
    const age = Date.now() - (parsed.savedAt ?? 0);
    return { style: parsed.style, fresh: age <= STYLE_LS_TTL_MS };
  } catch {
    return null;
  }
}

function writeCachedStyle(style: StyleSpecification) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STYLE_LS_KEY, JSON.stringify({ savedAt: Date.now(), style }));
  } catch {
    // ignore storage quota errors
  }
}

/** 배경 지도에서 아예 빼는 레이어 — 도로 번호판·일방통행 화살표·잡다한 POI·빗금 무늬 */
const BASE_DROP_LAYERS = new Set([
  "natural_earth",
  "road_area_pattern",
  "road_one_way_arrow",
  "road_one_way_arrow_opposite",
  "highway-shield-non-us",
  "highway-shield-us-interstate",
  "road_shield_us",
  "poi_r20",
  "poi_r7",
  "poi_transit",
]);

/** 안양 안에서만 보이는 글자 */
const ANYANG_ONLY_LABELS = new Set([
  "highway-name-path",
  "highway-name-minor",
  "highway-name-major",
  "label_other",
  "label_village",
  "water_name_point_label",
  "water_name_line_label",
  "waterway_line_label",
  "poi_r1",
]);

/** 인접 시 범위 안에서만 보이는 글자 (서울·인천 같은 먼 지명은 지운다) */
const NEIGHBOR_ONLY_LABELS = new Set([
  "label_town",
  "label_city",
  "label_city_capital",
  "label_state",
  "label_country_1",
  "label_country_2",
  "label_country_3",
  "airport",
]);

/**
 * 기존 필터에 within 조건을 덧붙인다.
 * 옛 문법(["==", "class", "x"])은 표현식과 섞을 수 없으므로 건드리지 않는다(null).
 */
function andWithin(
  filter: unknown,
  poly: GeoJSON.Feature<GeoJSON.Polygon>,
): ExpressionSpecification | null {
  const within = ["within", poly] as ExpressionSpecification;
  if (filter == null) return within;
  const text = JSON.stringify(filter);
  const isExpression = text.includes('["get"') || text.includes("geometry-type") || text.includes('["has"');
  if (!isExpression) return null;
  return ["all", filter as ExpressionSpecification, within] as ExpressionSpecification;
}

const ROAD_MAJOR = [
  "road_motorway", "road_motorway_link", "bridge_motorway", "bridge_motorway_link",
  "tunnel_motorway", "tunnel_motorway_link", "road_trunk_primary", "bridge_trunk_primary",
  "tunnel_trunk_primary",
];
const ROAD_MID = [
  "road_secondary_tertiary", "bridge_secondary_tertiary", "tunnel_secondary_tertiary",
  "road_link", "bridge_link", "tunnel_link", "aeroway_runway", "aeroway_taxiway",
];
const ROAD_MINOR = [
  "road_minor", "bridge_street", "tunnel_minor", "road_service_track", "bridge_service_track",
  "tunnel_service_track",
];
const ROAD_PATH = ["road_path_pedestrian", "bridge_path_pedestrian", "tunnel_path_pedestrian"];
const RAIL = [
  "road_major_rail", "road_transit_rail", "bridge_major_rail", "bridge_transit_rail",
  "tunnel_major_rail", "tunnel_transit_rail",
];
const LAND_MISC = [
  "landuse_school", "landuse_hospital", "landuse_pitch", "landuse_track", "landuse_cemetery",
  "landcover_sand", "landcover_wetland", "landcover_ice", "aeroway_fill",
];
const LABELS_PLACE = [
  "label_town", "label_city", "label_city_capital", "label_state",
  "label_country_1", "label_country_2", "label_country_3",
];
const LABELS_WATER = ["water_name_point_label", "water_name_line_label", "waterway_line_label"];
const LABELS_PLAIN = [
  "highway-name-path", "highway-name-minor", "highway-name-major", "label_other",
  "label_village", "poi_r1", "airport",
];

/**
 * 배경 지도 레이어 하나의 색. 스타일 JSON 을 처음 다듬을 때와 조명 모드를
 * 바꿀 때 똑같이 쓴다 — 첫 화면부터 모드 색으로 떠서 노란 도로가 번쩍이지 않는다.
 */
function basePaintFor(id: string, pal: BasePalette): Record<string, unknown> | null {
  if (id === "background") return { "background-color": pal.background };
  if (id === "landuse_residential") return { "fill-color": pal.residential };
  if (LAND_MISC.includes(id)) return { "fill-color": pal.landMisc };
  if (id === "landcover_wood") return { "fill-color": pal.wood, "fill-opacity": 0.9 };
  if (id === "landcover_grass") return { "fill-color": pal.grass, "fill-opacity": 0.85 };
  if (id === "park") return { "fill-color": pal.park, "fill-opacity": 0.9 };
  if (id === "park_outline") return { "line-color": pal.park, "line-opacity": 0 };
  if (id === "water") return { "fill-color": pal.water, "fill-outline-color": pal.water };
  if (id.startsWith("waterway_") && !id.endsWith("_label")) return { "line-color": pal.waterLine };
  if (id.endsWith("_casing")) {
    const core = id.replace(/_casing$/, "");
    if (ROAD_MAJOR.includes(core)) return { "line-color": pal.roadMajorCasing };
    if (ROAD_MID.includes(core)) return { "line-color": pal.roadMidCasing };
    if (ROAD_MINOR.includes(core) || ROAD_PATH.includes(core)) {
      return { "line-color": pal.roadMinorCasing };
    }
    return null;
  }
  if (ROAD_MAJOR.includes(id)) return { "line-color": pal.roadMajor };
  if (ROAD_MID.includes(id)) return { "line-color": pal.roadMid };
  if (ROAD_MINOR.includes(id)) return { "line-color": pal.roadMinor };
  if (ROAD_PATH.includes(id)) return { "line-color": pal.path };
  if (RAIL.includes(id)) return { "line-color": pal.rail };
  if (id.startsWith("boundary_")) return { "line-color": pal.boundary };
  if (LABELS_PLACE.includes(id)) {
    return { "text-color": pal.placeText, "text-halo-color": pal.labelHalo, "text-halo-width": 1.2 };
  }
  if (LABELS_WATER.includes(id)) {
    return { "text-color": pal.waterLabel, "text-halo-color": pal.labelHalo };
  }
  if (LABELS_PLAIN.includes(id)) {
    return { "text-color": pal.labelText, "text-halo-color": pal.labelHalo };
  }
  return null;
}

/** 강설 시 지면·공원·관악산/삼성산/수리산 산림 팔레트를 눈 덮인 톤으로 변환한다 */
function buildSnowBasePalette(pal: BasePalette, mood: ResolvedMood): BasePalette {
  if (mood === "twin") return pal;
  if (mood === "night") {
    return {
      ...pal,
      background: "#1c2a44",
      residential: "#21314f",
      landMisc: "#20304c",
      wood: "#263a52",
      grass: "#293f57",
      park: "#283e56",
      path: "#3b4d6b",
    };
  }
  if (mood === "sunset") {
    return {
      ...pal,
      background: "#f2eceb",
      residential: "#efe8e8",
      landMisc: "#ede7e8",
      wood: "#e9e5ea",
      grass: "#eee9ed",
      park: "#ece7ec",
    };
  }
  return {
    ...pal,
    background: "#f4f8fc",
    residential: "#eff4fa",
    landMisc: "#edf3f9",
    wood: "#e1ecf5",
    grass: "#eaf2f9",
    park: "#e5eff8",
    water: "#8cc8eb",
  };
}

/** 지금 지도에 배경 팔레트를 다시 칠한다 */
function applyBasePalette(map: MlMap, pal: BasePalette) {
  for (const layer of map.getStyle().layers) {
    const paint = basePaintFor(layer.id, pal);
    if (!paint) continue;
    for (const [prop, value] of Object.entries(paint)) {
      map.setPaintProperty(
        layer.id,
        prop as Parameters<MlMap["setPaintProperty"]>[1],
        value as Parameters<MlMap["setPaintProperty"]>[2],
      );
    }
  }
}

/** OpenFreeMap Liberty 스타일을 localStorage(24h)로 즉시 복원해 리프레쉬 시 0ms 로 3D 지도를 띄운다 */
async function loadBaseStyle(mood: ResolvedMood): Promise<StyleSpecification> {
  if (!cachedStylePromise) {
    const stored = readCachedStyle();
    if (stored) {
      cachedStylePromise = Promise.resolve(stored.style);
      if (!stored.fresh) {
        // 만료된 캐시도 0ms 로 즉시 사용하고 백그라운드에서 조용히 최신 스타일을 갱신
        void fetch(OPENFREEMAP_STYLE_URL)
          .then((res) => (res.ok ? (res.json() as Promise<StyleSpecification>) : null))
          .then((fresh) => {
            if (fresh?.layers) writeCachedStyle(fresh);
          })
          .catch(() => undefined);
      }
    } else {
      cachedStylePromise = fetch(OPENFREEMAP_STYLE_URL)
        .then((res) => {
          if (!res.ok) throw new Error(`스타일 로드 실패 (${res.status})`);
          return res.json() as Promise<StyleSpecification>;
        })
        .then((json) => {
          writeCachedStyle(json);
          return json;
        })
        .catch((err) => {
          cachedStylePromise = null;
          throw err;
        });
    }
  }
  const raw = await cachedStylePromise;
  const cloned = structuredClone(raw);

  // 지도를 깨끗하게: 안양 데이터와 겹치거나 잡음만 되는 기본 레이어를 걷어낸다
  cloned.layers = cloned.layers.filter((l) => !BASE_DROP_LAYERS.has(l.id) && !l.id.endsWith("_hatching"));

  const anyangPoly: GeoJSON.Feature<GeoJSON.Polygon> = {
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: [ringToLngLat(ANYANG_BOUNDARY)] },
  };
  const palette = MOOD_SPECS[mood].base;

  for (const layer of cloned.layers) {
    // 모든 글자는 한글(name:ko / name:nonlatin)을 먼저 쓴다
    if (layer.type === "symbol" && layer.layout && "text-field" in layer.layout) {
      const tf = (layer.layout as Record<string, unknown>)["text-field"];
      if (tf && JSON.stringify(tf).includes("name")) {
        (layer.layout as Record<string, unknown>)["text-field"] = [
          "coalesce",
          ["get", "name:ko"],
          ["get", "name:nonlatin"],
          ["get", "name"],
          ["get", "name:latin"],
        ];
      }
    }

    // 도로명·동네 이름·물 이름은 안양 안에서만, 시·군 이름은 인접 시 범위 안에서만 쓴다
    if (layer.type === "symbol") {
      const scope = ANYANG_ONLY_LABELS.has(layer.id)
        ? anyangPoly
        : NEIGHBOR_ONLY_LABELS.has(layer.id)
          ? NEIGHBOR_POLYGON
          : null;
      if (scope) {
        const merged = andWithin(layer.filter, scope);
        if (merged) layer.filter = merged;
      }
    }
    if (layer.id === "poi_r1") {
      // 기본 POI 는 아주 가까이에서만 — 앱의 카테고리 핀과 겹치지 않게
      layer.minzoom = 16;
    }

    const paint = basePaintFor(layer.id, palette);
    if (paint) {
      layer.paint = { ...(layer.paint ?? {}), ...paint } as typeof layer.paint;
    }
  }

  // 기존 단순 회색 3D 건물 레이어를 제거하고 높이별 건축 톤을 입힌 커스텀 레이어로 교체한다
  cloned.layers = cloned.layers.filter((l) => l.id !== "building-3d");

  // 안양시 경계 내부는 Overture 100% 불투명 3D 건물만 표시하고, 경계 밖 인접 시(안양·군포·수원·과천)만
  // 첫 프레임부터 즉시 반투명 배경 톤으로 분리한다 (로딩 중 안양 내부가 반투명하게 비치는 현상 차단).
  const initialAnyangPoly: GeoJSON.Feature<GeoJSON.Polygon> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [ringToLngLat(ANYANG_BOUNDARY)],
    },
  };
  const initialOutsideFilter = ["!", ["within", initialAnyangPoly]] as ExpressionSpecification;

  // 바닥 건물 풋프린트 윤곽을 또렷하게 다듬고, 바로 아래에 부드러운 접지 그림자 레이어를 삽입한다
  const buildingFillIdx = cloned.layers.findIndex(
    (l) => l.id === "building" && l.type === "fill",
  );
  if (buildingFillIdx >= 0) {
    const bLayer = cloned.layers[buildingFillIdx];
    bLayer.minzoom = 12.0;
    if ("filter" in bLayer) {
      bLayer.filter = initialOutsideFilter;
    }
    bLayer.paint = {
      ...(bLayer.paint ?? {}),
      "fill-color": "#dbe3ec",
      "fill-opacity": 0.42,
      "fill-outline-color": "rgba(100, 116, 139, 0.14)",
    };
    const buildingShadowLayer: StyleSpecification["layers"][number] = {
      id: "anyang-buildings-shadow",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 12.2,
      filter: initialOutsideFilter,
      paint: {
        "fill-color": "#0f172a",
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 12.2, 0, 13.6, 0.05],
        "fill-translate": [2.8, 2.8],
        "fill-translate-anchor": "map",
      },
    };
    cloned.layers.splice(buildingFillIdx, 0, buildingShadowLayer);
  }

  // SRTM 고도 타일(AWS Terrarium) — 청계산·백운산·삼성산·광교산 실측 지형
  // maxzoom 12(원본 ~30m 해상도)로 제한해 도심 지붕 위 거친 DEM 계단 노이즈를 방지한다
  cloned.sources["terrain-dem"] = {
    type: "raster-dem",
    tiles: [TERRARIUM_TILES],
    encoding: "terrarium",
    tileSize: 256,
    maxzoom: 12,
  };

  // 산악 음영(hillshade)은 도로·건물 아래에 깔아 지형 기복이 조각처럼 또렷이 비치게 한다
  const firstRoadIdx = cloned.layers.findIndex(
    (l) => l.id.includes("road") || l.id.includes("tunnel") || l.id === "anyang-buildings-shadow",
  );
  const hillshadeLayer: StyleSpecification["layers"][number] = {
    id: "anyang-hillshade",
    type: "hillshade",
    source: "terrain-dem",
    paint: {
      "hillshade-exaggeration": 0.62,
      "hillshade-illumination-anchor": "map",
      "hillshade-illumination-direction": 315,
      "hillshade-highlight-color": "#fffdf5",
      "hillshade-shadow-color": "#3e536b",
      "hillshade-accent-color": "#5c738c",
    },
  };
  if (firstRoadIdx >= 0) {
    cloned.layers.splice(firstRoadIdx, 0, hillshadeLayer);
  } else {
    cloned.layers.push(hillshadeLayer);
  }

  // 안양시 경계 밖 인접 지역(안양·군포·수원·과천) 3D 배경 건물 레이어.
  // 안양시 내부 건물(anyang-overture-buildings-3d)이 주인공으로 부각되도록 저채도·반투명으로 억제한다.
  // OpenFreeMap 스타일에는 road_one_way_arrow(symbol) 뒤에 교량·2D 건물 풋프린트(building)·경계선(line)이
  // 이어진다. 반드시 모든 바닥 fill/line 레이어보다 뒤에 배치해야 3D 지형(RTT) 패스가 3D 건물을 덮지 않는다.
  let lastGroundIdx = -1;
  for (let i = 0; i < cloned.layers.length; i++) {
    const t = cloned.layers[i].type;
    if (t === "background" || t === "fill" || t === "line" || t === "raster" || t === "hillshade") {
      lastGroundIdx = i;
    }
  }
  const building3dLayer: StyleSpecification["layers"][number] = {
    id: "anyang-buildings-3d",
    type: "fill-extrusion",
    source: "openmaptiles",
    "source-layer": "building",
    minzoom: 12.0,
    filter: ["all", ["!", ["has", "hide_3d"]], NEIGHBOR_3D_FILTER, initialOutsideFilter],
    paint: {
      // 안양시 경계 밖은 저채도 슬레이트 톤 + 낮은 불투명도로 억제해 안양시 내부 3D 건축물이 또렷하게 부각되게 한다
      "fill-extrusion-color": [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", "render_height"], 10],
        0,
        "#8d9fb3",
        10,
        "#8395aa",
        22,
        "#788aa0",
        42,
        "#6d8096",
        70,
        "#62758c",
      ],
      "fill-extrusion-base": [
        "interpolate",
        ["linear"],
        ["zoom"],
        12.0,
        0,
        13.0,
        ["coalesce", ["get", "render_min_height"], 0],
      ],
      "fill-extrusion-height": [
        "interpolate",
        ["linear"],
        ["zoom"],
        12.0,
        0,
        13.0,
        ["max", ["coalesce", ["get", "render_height"], 10], 8],
      ],
      "fill-extrusion-opacity": 0.22,
      "fill-extrusion-vertical-gradient": true,
    },
  };

  if (lastGroundIdx >= 0) {
    cloned.layers.splice(lastGroundIdx + 1, 0, building3dLayer);
  } else {
    cloned.layers.push(building3dLayer);
  }

  return cloned;
}

/**
 * 3D 건물은 의왕과 맞닿은 시까지만 세운다 (NEIGHBOR_BBOX).
 * 그 바깥은 평면 풋프린트만 남아 지평선 쪽이 깨끗하게 비워진다.
 */
const NEIGHBOR_3D_FILTER = ["within", NEIGHBOR_POLYGON] as ExpressionSpecification;
/**
 * 장소 우선순위 — 핀끼리 겹치면 낮은 숫자가 남고, 가려진 곳은 점으로 남는다.
 *   0 길잡이가 되는 곳 (병원·공공기관·학교·지하철역)
 *   1 생활 거점 (마트·약국·은행·문화시설·공원)
 *   2 그 밖 (음식점·카페·편의점 …)
 */
const PLACE_RANK: Record<string, number> = {
  HP8: 0,
  PO3: 0,
  SC4: 0,
  SW8: 0,
  MT1: 1,
  PM9: 1,
  BK9: 1,
  CT1: 1,
  PARK: 1,
};
/** 핀 이름표 — 핀과 함께 놓이고, 자리가 없으면 이름만 빠진다 */
const PLACE_PIN_TEXT: SymbolLayerSpecification["layout"] = {
  "text-field": ["step", ["zoom"], "", 15, ["get", "name"]],
  "text-size": 11.5,
  "text-offset": [0, 1.3],
  "text-anchor": "top",
  "text-font": ["Noto Sans Regular"],
  "text-optional": true,
};
const PLACE_PIN_TEXT_PAINT: SymbolLayerSpecification["paint"] = {
  "text-color": "#0f172a",
  "text-halo-color": "rgba(255,255,255,0.96)",
  "text-halo-width": 2.1,
};

/** 같은 대상을 다른 모양으로 그리는 레이어 — 클릭·호버는 원래 레이어처럼 다룬다 */
const LAYER_ALIAS: Record<string, string> = {
  "vehicles-dots": "vehicles-labels",
  "places-selected": "places-points",
  "places-points-key": "places-points",
  "places-dots": "places-points",
};

/**
 * 빛줄기 대시 애니메이션 프레임. [선, 빈칸, 선, ...] 의 시작점을 조금씩 밀어
 * 선이 진행 방향으로 흐르는 것처럼 보이게 한다 (MapLibre 에는 dash offset 이 없다).
 */
function buildDashFrames(dash: number, gap: number, step: number): number[][] {
  const frames: number[][] = [];
  for (let t = 0; t <= dash + 1e-9; t += step) frames.push([t, gap, dash - t]);
  for (let t = step; t < gap - 1e-9; t += step) frames.push([0, t, dash, gap - t]);
  return frames;
}
const FLOW_DASH_FRAMES = buildDashFrames(2.5, 7.5, 0.5);
const FLOW_FRAME_MS = 70;

/** 지도 축소 한계. 이보다 멀어지면 인접 시 바깥이 화면 대부분을 차지한다 */
const MAP_MIN_ZOOM = 11.6;
const MAP_MAX_ZOOM = 18.8;

/**
 * 카메라 중심을 인접 시 범위(NEIGHBOR_BBOX) 안에 묶는다.
 *
 * maxBounds 를 쓰지 않는 이유: maxBounds 는 "화면 전체"가 범위 안에 들도록
 * 확대를 강제한다. 넓은 데스크톱 화면에서는 안양 전경(줌 ~13)조차 범위를
 * 넘어 강제로 확대돼 버린다. 중심만 묶으면 전경은 그대로 두고, 끌어서
 * 인접 시 밖으로 나가는 것만 막는다.
 */
function constrainToNeighbor(lngLat: maplibregl.LngLat, zoom: number) {
  const c = clampToNeighbor(lngLat.lat, lngLat.lng);
  return {
    center: new maplibregl.LngLat(c.lng, c.lat),
    zoom: Math.min(MAP_MAX_ZOOM, Math.max(MAP_MIN_ZOOM, zoom)),
  };
}

function emptyFC(): GeoJSON.FeatureCollection {
  return { type: "FeatureCollection", features: [] };
}

function ringToLngLat(ring: readonly (readonly [number, number])[]): [number, number][] {
  const pts: [number, number][] = ring.map(([lat, lng]) => [lng, lat]);
  if (pts.length > 0) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) pts.push([first[0], first[1]]);
  }
  return pts;
}

function buildMaskGeoJSON(): GeoJSON.FeatureCollection {
  const outer: [number, number][] = [
    [125.0, 36.0],
    [129.0, 36.0],
    [129.0, 38.8],
    [125.0, 38.8],
    [125.0, 36.0],
  ];
  const hole = ringToLngLat(ANYANG_BOUNDARY);
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          coordinates: [outer, hole],
        },
      },
    ],
  };
}

function buildCityBorderGeoJSON(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: ringToLngLat(ANYANG_BOUNDARY),
        },
      },
    ],
  };
}

/**
 * 인접 시 범위 바깥을 단계적으로 덮는 고리들 (원경 안개).
 * 범위 끝에서 바깥으로 갈수록 진해져, 지도가 칼로 자른 듯 끝나지 않고
 * 안개 속으로 스며들듯 사라진다. 각 고리의 불투명도는 o 속성에 둔다.
 */
function buildFarFadeGeoJSON(): GeoJSON.FeatureCollection {
  const { minX, maxX, minY, maxY } = NEIGHBOR_BBOX;
  const rect = (d: number): [number, number][] => [
    [minX - d, minY - d],
    [maxX + d, minY - d],
    [maxX + d, maxY + d],
    [minX - d, maxY + d],
    [minX - d, minY - d],
  ];
  // 바깥 고리에서 안쪽 구멍 방향은 반대로 돌린다
  const hole = (d: number) => rect(d).slice().reverse();
  const steps: { from: number; to: number; o: number }[] = [
    { from: 0, to: 0.01, o: 0.3 },
    { from: 0.01, to: 0.022, o: 0.55 },
    { from: 0.022, to: 0.04, o: 0.78 },
    { from: 0.04, to: 3, o: 0.94 },
  ];
  return {
    type: "FeatureCollection",
    features: steps.map(({ from, to, o }) => ({
      type: "Feature",
      properties: { o },
      geometry: { type: "Polygon", coordinates: [rect(to), hole(from)] },
    })),
  };
}

function interpolateHex(hexLow: string, hexHigh: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const parse = (h: string) => [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
  ];
  const [r1, g1, b1] = parse(hexLow);
  const [r2, g2, b2] = parse(hexHigh);
  const r = Math.round(r1 + (r2 - r1) * clamped);
  const g = Math.round(g1 + (g2 - g1) * clamped);
  const b = Math.round(b1 + (b2 - b1) * clamped);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

const MARKER_SVG = {
  train:
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4.5" width="12" height="13" rx="2.8"/><path d="M6 11.5h12M9 17.5 7 20.5M15 17.5l2 3"/></svg>',
  cross:
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>',
  landmark:
    '<span style="width:6px;height:6px;border-radius:999px;background:#7c3aed;display:inline-block" aria-hidden="true"></span>',
} as const;

function formatSubwayBadgeEtaText(
  subway: SubwayPayload | null,
  nowMs: number,
  syncedUpEta?: number | null,
  syncedDownEta?: number | null,
): string {
  const isCompact = typeof window !== "undefined" && window.innerWidth < 640;
  const upItem = selectNextArrival(subway?.up, nowMs);
  const downItem = selectNextArrival(subway?.down, nowMs);
  const upRem = syncedUpEta ?? (upItem ? computeLiveArrivalEtaSec(upItem, nowMs) : null);
  const downRem = syncedDownEta ?? (downItem ? computeLiveArrivalEtaSec(downItem, nowMs) : null);

  const fmtRem = (rem: number | null, item?: SubwayPayload["up"][number]) => {
    if (rem != null) {
      if (rem <= 6 && rem >= -SUBWAY_PLATFORM_DWELL_SEC) return "정차";
      if (rem < -SUBWAY_PLATFORM_DWELL_SEC) return "출발";
      const clock = formatKstClock(nowMs + rem * 1000);
      if (rem <= SUBWAY_APPROACH_SEC + 5) return isCompact ? "진입" : `진입(${clock})`;
      if (rem < 55) return isCompact ? "곧도착" : `곧도착(${clock})`;
      const min = Math.max(1, Math.round(rem / 60));
      return isCompact ? `${min}분` : `${min}분(${clock})`;
    }
    if (item?.arvlMsg) return item.arvlMsg.slice(0, 6);
    return "";
  };

  const parts: string[] = [];
  const upText = fmtRem(upRem, upItem);
  const downText = fmtRem(downRem, downItem);
  if (upText) parts.push(`▲ ${upText}`);
  if (downText) parts.push(`▼ ${downText}`);
  return parts.join(" · ");
}

function createSubwayBadgeEl(
  subway: SubwayPayload | null,
  syncedUpEta?: number | null,
  syncedDownEta?: number | null,
): { el: HTMLDivElement; etaSpan: HTMLSpanElement } {
  const el = document.createElement("div");
  el.style.cssText = `
    display:flex;align-items:center;gap:5px;
    padding:4px 8px 4px 7px;border-radius:999px;
    background:#0052a4;color:#fff;border:1px solid rgba(255,255,255,0.45);cursor:pointer;
    box-shadow:0 2px 8px rgba(15,23,42,0.28);
    font-size:11px;font-weight:700;white-space:nowrap;
    font-family:Pretendard,-apple-system,"Apple SD Gothic Neo",sans-serif;`;

  const ico = document.createElement("span");
  ico.style.cssText = "display:inline-flex;align-items:center";
  ico.innerHTML = MARKER_SVG.train;
  const badge = document.createElement("span");
  badge.textContent = "안양역 1호선";
  el.append(ico, badge);

  const etaSpan = document.createElement("span");
  etaSpan.style.cssText =
    "font-weight:700;font-size:10.5px;padding:1px 6px;border-radius:999px;background:rgba(255,255,255,0.18);font-variant-numeric:tabular-nums;";
  const initialText = formatSubwayBadgeEtaText(subway, Date.now(), syncedUpEta, syncedDownEta);
  etaSpan.textContent = initialText;
  etaSpan.style.display = initialText ? "" : "none";
  el.append(etaSpan);

  return { el, etaSpan };
}

function createRailStationPillEl(
  label: string,
  lines: ("1" | "4")[],
): HTMLDivElement {
  const isTransfer = lines.length === 2;
  const bg = isTransfer ? "#1e293b" : lines[0] === "4" ? "#00a5de" : "#0052a4";
  const el = document.createElement("div");
  el.style.cssText = `
    display:inline-flex;align-items:center;gap:4px;
    padding:3px 7px 3px 5px;border-radius:999px;
    background:${bg};color:#fff;border:1.5px solid rgba(255,255,255,0.88);cursor:pointer;
    box-shadow:0 2px 7px rgba(15,23,42,0.28);
    font-size:10.5px;font-weight:800;white-space:nowrap;line-height:1.1;
    font-family:Pretendard,-apple-system,"Apple SD Gothic Neo",sans-serif;`;
  for (const ln of lines) {
    const dot = document.createElement("span");
    dot.textContent = ln;
    dot.style.cssText = `
      display:inline-grid;place-items:center;width:14px;height:14px;border-radius:999px;
      background:${ln === "4" ? "#00a5de" : "#0052a4"};color:#fff;
      font-size:9px;font-weight:900;border:1px solid rgba(255,255,255,0.85);`;
    el.append(dot);
  }
  const txt = document.createElement("span");
  txt.textContent = label;
  el.append(txt);
  return el;
}

function createMeEl(): HTMLDivElement {
  const el = document.createElement("div");
  el.title = "내 위치";
  el.style.cssText = `
    width:18px;height:18px;border-radius:999px;background:#1a5fb4;
    border:3px solid #fff;box-shadow:0 0 0 4px rgba(26,95,180,.32),0 2px 8px rgba(16,32,43,.4);`;
  return el;
}

export interface Map3DProps {
  center: { lat: number; lng: number };
  level: number;
  places: Place[];
  incidents: Incident[];
  busStops: BusStop[];
  medicalOpen: MedicalPlace[];
  emergencyRooms: EmergencyRoom[];
  busPositions: BusPositionsPayload[];
  busPaths: Record<string, RouteSegments>;
  trackedRoutePath?: RouteSegments | null;
  landmarks: LandmarkItem[];
  evStations: EvStation[];
  shelters: ShelterItem[];
  libraries: LibraryItem[];
  factories: FactoryItem[];
  localCurrency: LocalCurrencyMerchant[];
  subway: SubwayPayload | null;
  trafficSegments: TrafficSegment[];
  me: { lat: number; lng: number } | null;
  cctvs: Cctv[];
  activeDong: string | null;
  dongFactoryCounts: Record<string, number>;
  dongEvCounts: Record<string, number>;
  fitBounds: { minLat: number; maxLat: number; minLng: number; maxLng: number } | null;
  dimOutside: boolean;
  sheetOpen: boolean;
  selectedPlaceId: string | null;
  activeLayers: PublicLayerState;
  dong3dMetric: Dong3DMetric;
  quality: QualityTier;
  lightingMood: LightingMood;
  sunTimeMinutes?: number | null;
  airGrade: AirGrade | null;
  weatherPrecip: string | null;
  weatherNow?: WeatherNow | null;
  aircraft?: Aircraft[];
  cameraPreset: { preset: CameraPreset; seq: number } | null;
  cameraCommand: { kind: "pitch" | "resetNorth"; value?: number; seq: number } | null;
  focusTarget: FocusTarget3D | null;
  initialCamera?: {
    hasExplicitView: boolean;
    zoom3d: number | null;
    pitch: number;
    bearing: number;
  };
  pickedBuilding: PickedBuilding | null;
  selectedFutureRailLineId?: FutureRailLineId | null;
  selectedFutureRailStationId?: string | null;
  selectedTrailId?: string | null;
  selectedVisionHubId?: string | null;
  specialVisual?: AnyangSpecialVisualState;
  weatherRain1h?: number | null;
  weatherAlertsCount?: number;
  onSelectPlace: (p: Place) => void;
  onSelectMedical?: (m: MedicalPlace) => void;
  onSelectEmergency?: (r: EmergencyRoom) => void;
  onSelectLandmark?: (l: LandmarkItem) => void;
  onSelectEv?: (s: EvStation) => void;
  onSelectShelter?: (s: ShelterItem) => void;
  onSelectLibrary?: (l: LibraryItem) => void;
  onSelectCurrency?: (m: LocalCurrencyMerchant) => void;
  onSelectFactory?: (f: FactoryItem) => void;
  onSelectDong?: (dongName: string) => void;
  onSelectSubway?: (stationQuery?: string) => void;
  onSelectBus?: (routeId: string, routeName: string) => void;
  onSelectAircraft?: (a: Aircraft) => void;
  onSelectFutureRailStation?: (st: FutureRailStation) => void;
  onSelectFutureRailLine?: (id: FutureRailLineId) => void;
  onSelectTrail?: (trail: AnyangTrail) => void;
  onSelectVisionHub?: (hub: AnyangVisionHub) => void;
  onSelectSpecial?: (item: AnyangSpecialSelection) => void;
  onClearTrack?: () => void;
  onSelectStop: (s: BusStop) => void;
  onSelectIncident: (i: Incident) => void;
  onSelectCctv: (c: Cctv) => void;
  onPickBuilding?: (b: PickedBuilding) => void;
  onMapMoved: (c: { lat: number; lng: number }) => void;
  onBoundsChanged: (rect: string, center: { lat: number; lng: number }, level: number) => void;
  onViewFitted: (center: { lat: number; lng: number }, level: number) => void;
  onCameraPose?: (pose: { pitch: number; bearing: number; zoom: number }) => void;
  onWebGLFallback?: (reason: string) => void;
}

type CameraPad = { top: number; right: number; bottom: number; left: number };

/** 뉴스 패널·상단 검색/필터 바·우측 컨트롤을 제외한 가시 영역에 안양시 전체가 온전히 들어오도록 여백을 확보한다 */
function cityFillPadding(sheetOpen: boolean): CameraPad {
  if (typeof window === "undefined") {
    return { top: 108, left: sheetOpen ? 380 : 24, right: 64, bottom: 28 };
  }
  if (window.innerWidth >= 1280) {
    return {
      top: 108,
      left: sheetOpen ? 380 : 24,
      right: 64,
      bottom: 28,
    };
  }
  if (window.innerWidth >= 640) {
    return {
      top: 108,
      left: sheetOpen ? 372 : 20,
      right: 56,
      bottom: 26,
    };
  }
  return {
    top: 144,
    left: 12,
    right: 12,
    bottom: sheetOpen ? Math.round(window.innerHeight * 0.42) : 28,
  };
}

/**
 * 사각형 BBOX 대신 실제 안양시 행정경계 꼭짓점을 3D 원근(pitch·bearing)으로 직접 투영해
 * 가시 영역(pad 내부)에 안양시 전체가 잘리지 않고 꽉 차는 정확한 중심·줌을 계산한다.
 */
function solveTightAnyangCamera(
  map: MlMap,
  pad: CameraPad,
  pitch: number,
  bearing: number,
  guardRef: { current: boolean },
  applyDirectly: boolean,
): { center: [number, number]; zoom: number; pitch: number; bearing: number } {
  const canvas = map.getCanvas();
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  const targetW = Math.max(80, w - pad.left - pad.right);
  const targetH = Math.max(80, h - pad.top - pad.bottom);
  const targetCx = pad.left + targetW / 2;
  const targetCy = pad.top + targetH / 2;

  const prev = applyDirectly
    ? null
    : {
        center: map.getCenter(),
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
        padding: map.getPadding(),
      };

  guardRef.current = true;
  try {
    map.jumpTo({
      center: [126.928, 37.403],
      zoom: 11.9,
      pitch,
      bearing,
      padding: { top: 0, right: 0, bottom: 0, left: 0 },
    });

    for (let iter = 0; iter < 6; iter++) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const [lat, lng] of ANYANG_BOUNDARY) {
        const pt = map.project([lng, lat]);
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      const curW = Math.max(1, maxX - minX);
      const curH = Math.max(1, maxY - minY);
      const curCx = (minX + maxX) / 2;
      const curCy = (minY + maxY) / 2;
      const scale = Math.min(targetW / curW, targetH / curH);
      const nextZoom = Math.max(MAP_MIN_ZOOM, Math.min(14.8, map.getZoom() + Math.log2(scale)));
      const curCenterPx = map.project(map.getCenter());
      const shifted = map.unproject([
        curCenterPx.x + (curCx - targetCx),
        curCenterPx.y + (curCy - targetCy),
      ]);
      map.jumpTo({
        center: [shifted.lng, shifted.lat],
        zoom: nextZoom,
        pitch,
        bearing,
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
      });
    }

    const finalCenter = map.getCenter();
    const result = {
      center: [finalCenter.lng, finalCenter.lat] as [number, number],
      zoom: map.getZoom(),
      pitch,
      bearing,
    };

    if (prev) {
      map.jumpTo(prev);
    }
    return result;
  } finally {
    guardRef.current = false;
  }
}

export default function Map3D(props: Map3DProps) {
  const {
    center,
    level,
    places,
    incidents,
    busStops,
    medicalOpen,
    emergencyRooms,
    busPositions,
    busPaths,
    trackedRoutePath,
    landmarks,
    evStations,
    shelters,
    libraries,
    factories,
    localCurrency,
    subway,
    trafficSegments,
    me,
    cctvs,
    activeDong,
    dongFactoryCounts,
    dongEvCounts,
    fitBounds,
    dimOutside,
    sheetOpen,
    selectedPlaceId,
    activeLayers,
    dong3dMetric,
    quality,
    lightingMood,
    sunTimeMinutes = null,
    airGrade,
    weatherPrecip,
    weatherNow,
    aircraft,
    cameraPreset,
    cameraCommand,
    focusTarget,
    pickedBuilding,
    selectedFutureRailLineId,
    selectedFutureRailStationId,
    selectedTrailId,
    selectedVisionHubId,
    specialVisual = DEFAULT_SPECIAL_VISUAL,
    weatherRain1h = null,
    weatherAlertsCount = 0,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  /** 배경 지도를 마지막으로 어느 모드·설경 색으로 칠했는지 — 같은 조합이면 다시 칠하지 않는다 */
  const appliedBaseMoodRef = useRef<string | null>(null);
  const decodedBuildingsRef = useRef<GeoJSON.FeatureCollection | null>(null);
  const lastShadowKeyRef = useRef<string>("");
  const celestialShadowRef = useRef<{ eastPerM: number; northPerM: number }>({
    eastPerM: 0,
    northPerM: 0,
  });
  const [mapInstance, setMapInstance] = useState<MlMap | null>(null);
  const readyRef = useRef(false);
  const ownViewRef = useRef<{ lat: number; lng: number; level: number } | null>(null);
  const solvingCameraRef = useRef(false);
  const sheetRef = useRef(sheetOpen);

  // 클릭 핸들러가 최신 props/데이터를 읽도록 ref 로 보관
  const latestRef = useRef(props);
  useEffect(() => {
    latestRef.current = props;
    sheetRef.current = sheetOpen;
  });

  // DOM 마커 참조 (안양역 1호선, 내 위치, 랜드마크, 응급실) — 버스·1호선 열차는 WebGL 3D 입체 모델로 렌더
  const meMarkerRef = useRef<MlMarker | null>(null);
  const subwayMarkerRef = useRef<MlMarker | null>(null);
  const subwayEtaSpanRef = useRef<HTMLSpanElement | null>(null);
  const stationMarkersRef = useRef<MlMarker[]>([]);
  const lastSubwayBadgeMsRef = useRef<number>(0);
  const landmarkMarkersRef = useRef<MlMarker[]>([]);
  const emergencyMarkersRef = useRef<MlMarker[]>([]);
  const busMarksRef = useRef(
    new Map<
      string,
      {
        routeId: string;
        routeName: string;
        category?: "city" | "village" | "express" | "airport";
        crowded: number | null;
        lowPlate: boolean;
        nodeName: string;
        nodeOrder: number | null;
        rawTo: LatLng;
        /** 폴리라인 미수신 시 폴백 목표 좌표 */
        fallbackTarget: LatLng;
        /** 현재 화면에 표시 중인 실제 좌표 */
        shown: LatLng;
        /** 확인된 정류소 도로 스냅 좌표 (지연 보정 기준점) */
        stopPos: LatLng;
        /** 확인된 정류소 도로 앵커 */
        stopAnchor: PathAnchor | null;
        heading: number;
        preferredHeading: number | null;
        /** 현재 화면에 표시 중인 버스의 도로 앵커 */
        anchor: PathAnchor | null;
        snappedToRoad: boolean;
        /** 상류 관측 시각 (Unix ms) */
        observedAtMs: number;
        /** 직전 폴링에서 확인한 관측 시각 (같은 정류소 정체 판별용) */
        lastPollObsMs: number;
        /** 동일 정류소 연속 정체 횟수 */
        stallCount: number;
        /** 현재 정류소 기준 이미 달성한 최대 전진 거리(m) — stallCount 증가 시 목표 되감기 방지 */
        maxForwardM: number;
        /** 마지막으로 실제 정류소/좌표 이동이 확인된 벽시계 시각 (장기 정차 고스트 버스 정리용) */
        lastMovedWallMs: number;
        /** 이동 없이 동일 정류소가 반복 관측된 신규 폴링 횟수 */
        consecutiveSamePolls: number;
        /** 일시적 1회 폴링 누락 시 부드러운 관성 주행을 위한 유예 시작 시각 */
        missedSinceWallMs: number | null;
        /** 노선 안양 구간 말단(경계 이탈) 도달 시각 */
        reachedEndWallMs: number | null;
        /** GBIS 차량 상태 코드 (0=통과, 1=도착, 2=출발) */
        stateCd: number | null;
        /** 다음 정류소까지 간격 (m) */
        stopGapM: number | null;
        /** 차량별 다중 구간 누적 표정속도 EMA (m/s) */
        speedMps: number;
        /** 최근 정류소 간 실측 거리·시간 샘플 (최대 3개) */
        speedSamples: BusSpeedSample[];
        /** 현재 화면 표시 순간 속도 (m/s, 물리 가감속 제한 적용) */
        curSpeedMps: number;
        /** 직전 물리 프레임 시각 (performance.now()) */
        lastFrameMs: number;
      }
    >(),
  );
  const trafficGridRef = useRef<TrafficSpeedGrid | null>(null);
  useEffect(() => {
    trafficGridRef.current =
      trafficSegments.length > 0 ? buildTrafficSpeedGrid(trafficSegments) : null;
  }, [trafficSegments]);
  const subwaySyncRef = useRef<SubwayTrackSync | null>(null);
  const subwaySync4Ref = useRef<SubwayTrackSync | null>(null);
  const undergroundWebglRef = useRef<UndergroundWebGLLayer | null>(null);
  const busRafRef = useRef<number | null>(null);
  const lastVehicleDrawRef = useRef<number>(0);
  const lowBatteryRef = useRef<boolean>(false);
  const renderVehiclesRef = useRef<(() => void) | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [hoverTip, setHoverTip] = useState<{
    x: number;
    y: number;
    title: string;
    subtitle?: string;
    accent?: string;
  } | null>(null);

  useEffect(() => {
    type BatteryLike = {
      charging: boolean;
      level: number;
      addEventListener?: (type: string, fn: () => void) => void;
      removeEventListener?: (type: string, fn: () => void) => void;
    };
    const nav =
      typeof navigator !== "undefined"
        ? (navigator as Navigator & { getBattery?: () => Promise<BatteryLike> })
        : null;
    if (!nav?.getBattery) return;
    let disposed = false;
    let cleanup: (() => void) | null = null;
    nav
      .getBattery()
      .then((bat) => {
        if (disposed) return;
        const sync = () => {
          lowBatteryRef.current = !bat.charging && bat.level <= 0.22;
        };
        sync();
        bat.addEventListener?.("chargingchange", sync);
        bat.addEventListener?.("levelchange", sync);
        cleanup = () => {
          bat.removeEventListener?.("chargingchange", sync);
          bat.removeEventListener?.("levelchange", sync);
        };
      })
      .catch(() => {});
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  // ── 1. MapLibre GL 초기화 ──────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    if (!isWebGLSupported()) {
      latestRef.current.onWebGLFallback?.("이 브라우저에서는 WebGL 3D 지도를 지원하지 않아 2D 지도로 전환했습니다.");
      return;
    }

    let cancelled = false;
    let map: MlMap | null = null;
    const busMarks = busMarksRef.current;

    (async () => {
      try {
        // 스타일과 안양시 전역 Overture 3D 건축물(5,800+동)을 병렬로 내려받아 초기 로딩 지연을 없앤다
        const overturePromise = loadAnyangBuildings3D().catch((err) => {
          console.warn("[Map3D] Overture 3D 건물 데이터 로드 생략(기본 OSM 유지):", err);
          return null;
        });
        const style = await loadBaseStyle(resolveLightingMood(latestRef.current.lightingMood));
        if (cancelled || !containerRef.current) return;

        const initSpec = resolveQuality(latestRef.current.quality);
        const initialCenter = latestRef.current.center;
        const initCam = latestRef.current.initialCamera;
        const initialZoom = initCam?.zoom3d ?? kakaoLevelToZoom(latestRef.current.level);
        const initPitch = initCam?.pitch ?? 42;
        const initBearing = initCam?.bearing ?? -16;
        const isCityOverview =
          !initCam?.hasExplicitView &&
          !latestRef.current.fitBounds &&
          Math.abs(initialCenter.lat - 37.396) < 0.002 &&
          Math.abs(initialCenter.lng - 126.938) < 0.002 &&
          latestRef.current.level === 9;
        const initSheet = latestRef.current.sheetOpen;

        // Next.js Turbopack 번들링 환경에서 MapLibre v6 워커 경로가 깨지지 않도록
        // public/maplibre-gl-worker.mjs 정적 워커 URL 을 명시적으로 지정한다.
        maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

        const mlMap = new maplibregl.Map({
          container: containerRef.current,
          style,
          center: [initialCenter.lng, initialCenter.lat],
          zoom: initialZoom,
          pitch: initPitch,
          bearing: initBearing,
          maxPitch: 64,
          minZoom: MAP_MIN_ZOOM,
          maxZoom: MAP_MAX_ZOOM,
          transformConstrain: constrainToNeighbor,
          pixelRatio: Math.min(window.devicePixelRatio || 1, initSpec.maxPixelRatio),
          localIdeographFontFamily:
            'Pretendard, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif',
          attributionControl: false,
        });
        if (isCityOverview) {
          solveTightAnyangCamera(
            mlMap,
            cityFillPadding(initSheet),
            42,
            -16,
            solvingCameraRef,
            true,
          );
        }
        map = mlMap;

        mlMap.addControl(
          new maplibregl.AttributionControl({
            compact: true,
            customAttribution: "안양시 공공데이터 · Overture Maps · OpenFreeMap · OSM · SRTM",
          }),
          "bottom-left",
        );
        if (window.innerWidth < 640) {
          const attribEl = containerRef.current?.querySelector(".maplibregl-ctrl-attrib");
          attribEl?.classList.remove("maplibregl-compact-show");
          attribEl?.removeAttribute("open");
        }

        let layersMounted = false;
        const mountCustomLayers = () => {
          if (layersMounted || cancelled || !map) return;
          layersMounted = true;

          // 고해상도 RGBA 카테고리 핀 스프라이트 등록 (3D 건물 위 GPU 심볼 핀 · 선명한 흰 테두리 + 그림자)
          const registerPinSprite = (imgId: string, fillHex: string, ringHex = "#ffffff") => {
            if (map!.hasImage(imgId)) return;
            const sz = 44;
            const cx = sz / 2;
            const cy = sz / 2;
            const c = document.createElement("canvas");
            c.width = sz;
            c.height = sz;
            const ctx = c.getContext("2d");
            if (!ctx) return;
            // 부드러운 입체 그림자
            ctx.save();
            ctx.shadowColor = "rgba(15, 23, 42, 0.34)";
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, 14, 0, Math.PI * 2);
            ctx.fillStyle = ringHex;
            ctx.fill();
            ctx.restore();
            // 선명한 컬러 코어
            ctx.beginPath();
            ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
            ctx.fillStyle = fillHex;
            ctx.fill();
            // 상단 미세 광택
            ctx.beginPath();
            ctx.arc(cx - 3, cy - 3.2, 3, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
            ctx.fill();
            const imgData = ctx.getImageData(0, 0, sz, sz);
            map!.addImage(
              imgId,
              { width: sz, height: sz, data: new Uint8Array(imgData.data.buffer) },
              { pixelRatio: 2 },
            );
          };

          registerPinSprite("pin-FD6", "#ea580c"); // 음식점
          registerPinSprite("pin-CE7", "#b45309"); // 카페
          registerPinSprite("pin-HP8", "#e11d48"); // 병원
          registerPinSprite("pin-PM9", "#0d9488"); // 약국
          registerPinSprite("pin-PO3", "#0369a1"); // 관공서
          registerPinSprite("pin-SC4", "#0f766e"); // 학교
          registerPinSprite("pin-MT1", "#0284c7"); // 마트
          registerPinSprite("pin-LIB", "#2563eb"); // 도서관
          registerPinSprite("pin-default", "#0284c7");
          registerPinSprite("pin-selected", "#0284c7", "#38bdf8");
          // 야경 창문 불빛 무늬
          registerWindowPatterns(map);
          // 낮·노을 외벽 무늬
          registerFacadePatterns(map);

          // 버스 정류소 표지 — 장소 핀(둥근 점)과 모양부터 다르게: 둥근 사각 표지판 안에 버스
          if (!map.hasImage("stop-bus")) {
            const sz = 48;
            const c = document.createElement("canvas");
            c.width = sz;
            c.height = sz;
            const ctx = c.getContext("2d");
            if (ctx) {
              const rr = (x: number, y: number, w: number, h: number, r: number) => {
                ctx.beginPath();
                ctx.moveTo(x + r, y);
                ctx.arcTo(x + w, y, x + w, y + h, r);
                ctx.arcTo(x + w, y + h, x, y + h, r);
                ctx.arcTo(x, y + h, x, y, r);
                ctx.arcTo(x, y, x + w, y, r);
                ctx.closePath();
              };
              // 흰 테 + 그림자
              ctx.save();
              ctx.shadowColor = "rgba(15, 23, 42, 0.34)";
              ctx.shadowBlur = 5;
              ctx.shadowOffsetY = 2;
              rr(6, 5, 36, 36, 10);
              ctx.fillStyle = "#ffffff";
              ctx.fill();
              ctx.restore();
              // 표지판 바탕
              rr(9, 8, 30, 30, 8);
              ctx.fillStyle = "#0369a1";
              ctx.fill();
              // 버스 몸체
              rr(16, 13, 16, 18, 3.5);
              ctx.fillStyle = "#ffffff";
              ctx.fill();
              // 앞유리
              rr(18, 15.5, 12, 7, 1.5);
              ctx.fillStyle = "#0369a1";
              ctx.fill();
              // 전조등
              ctx.fillStyle = "#0369a1";
              for (const hx of [19.6, 28.4]) {
                ctx.beginPath();
                ctx.arc(hx, 27, 1.4, 0, Math.PI * 2);
                ctx.fill();
              }
              // 바퀴
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(17, 30, 3.2, 3.6);
              ctx.fillRect(27.8, 30, 3.2, 3.6);
              const img = ctx.getImageData(0, 0, sz, sz);
              map.addImage(
                "stop-bus",
                { width: sz, height: sz, data: new Uint8Array(img.data.buffer) },
                { pixelRatio: 2 },
              );
            }
          }

          // 버스 노선 경로 진행 방향 화살표 스프라이트 (은은하고 심플한 얇은 셰브론)
          if (!map.hasImage("route-dir-arrow")) {
            const aw = 24;
            const ah = 24;
            const ac = document.createElement("canvas");
            ac.width = aw;
            ac.height = ah;
            const actx = ac.getContext("2d");
            if (actx) {
              actx.lineCap = "round";
              actx.lineJoin = "round";
              actx.beginPath();
              actx.moveTo(9, 7.5);
              actx.lineTo(15.5, 12);
              actx.lineTo(9, 16.5);
              actx.strokeStyle = "rgba(15, 23, 42, 0.28)";
              actx.lineWidth = 3.6;
              actx.stroke();
              actx.strokeStyle = "rgba(255, 255, 255, 0.92)";
              actx.lineWidth = 2.0;
              actx.stroke();
              const img = actx.getImageData(0, 0, aw, ah);
              map.addImage(
                "route-dir-arrow",
                { width: aw, height: ah, data: new Uint8Array(img.data.buffer) },
                { pixelRatio: 2 },
              );
            }
          }

          // 안양 상공 실시간 항공기(제트기 실루엣 + 고도 그림자) 2x 고해상도 스프라이트 등록
          if (!map.hasImage("aircraft-jet")) {
            const sz = 64;
            const drawPlane = (shadow: boolean) => {
              const c = document.createElement("canvas");
              c.width = sz;
              c.height = sz;
              const cx = c.getContext("2d");
              if (!cx) return null;
              cx.save();
              cx.translate(sz / 2, sz / 2);
              // 북쪽(0°)을 향하는 세련된 여객기 실루엣
              cx.beginPath();
              cx.moveTo(0, -24); // 기수
              cx.quadraticCurveTo(3.4, -18, 3.4, -7);
              cx.lineTo(24, 5); // 우측 주익 앞전
              cx.lineTo(24, 9.5);
              cx.lineTo(3.6, 4.5); // 우측 동체 합류
              cx.lineTo(3.0, 15);
              cx.lineTo(10.5, 20.5); // 우측 수평미익
              cx.lineTo(10.5, 23.5);
              cx.lineTo(2.2, 20.5);
              cx.lineTo(0, 23.5); // 꼬리 끝
              cx.lineTo(-2.2, 20.5);
              cx.lineTo(-10.5, 23.5); // 좌측 수평미익
              cx.lineTo(-10.5, 20.5);
              cx.lineTo(-3.0, 15);
              cx.lineTo(-3.6, 4.5);
              cx.lineTo(-24, 9.5); // 좌측 주익
              cx.lineTo(-24, 5);
              cx.lineTo(-3.4, -7);
              cx.quadraticCurveTo(-3.4, -18, 0, -24);
              cx.closePath();

              if (shadow) {
                cx.fillStyle = "rgba(15, 23, 42, 0.34)";
                cx.fill();
              } else {
                const grad = cx.createLinearGradient(0, -24, 0, 24);
                grad.addColorStop(0, "#ffffff");
                grad.addColorStop(0.55, "#e0f2fe");
                grad.addColorStop(1, "#bae6fd");
                cx.fillStyle = grad;
                cx.fill();
                cx.lineWidth = 2.2;
                cx.strokeStyle = "#0369a1";
                cx.lineJoin = "round";
                cx.stroke();
                // 조종석 콕핏 글래스 포인트
                cx.beginPath();
                cx.arc(0, -14.5, 1.8, 0, Math.PI * 2);
                cx.fillStyle = "#0284c7";
                cx.fill();
              }
              cx.restore();
              return cx.getImageData(0, 0, sz, sz);
            };
            const jetImg = drawPlane(false);
            if (jetImg) {
              map.addImage(
                "aircraft-jet",
                { width: sz, height: sz, data: new Uint8Array(jetImg.data.buffer) },
                { pixelRatio: 2 },
              );
            }
            const shImg = drawPlane(true);
            if (shImg) {
              map.addImage(
                "aircraft-shadow",
                { width: sz, height: sz, data: new Uint8Array(shImg.data.buffer) },
                { pixelRatio: 2 },
              );
            }
          }

          // 실시간 해·달 방향광으로 첫 프레임부터 3D 건물 벽면·지붕 명암 동기화
          const initSunMins = latestRef.current.sunTimeMinutes ?? null;
          const initSunDate = initSunMins != null ? kstMinutesToTodayDate(initSunMins) : new Date();
          const initMoodId = resolveLightingMood(latestRef.current.lightingMood, initSunDate);
          const initCelestial = resolveCelestialScene(
            initMoodId,
            latestRef.current.lightingMood === "auto" && initSunMins == null,
            initSunDate,
          );
          celestialShadowRef.current = {
            eastPerM: initCelestial.shadowEastPerM,
            northPerM: initCelestial.shadowNorthPerM,
          };
          map.setLight({
            anchor: "map",
            color: initCelestial.lightColor,
            intensity: initCelestial.lightIntensity,
            position: initCelestial.lightPosition,
          });

          // ── 공용 GeoJSON 소스 등록 ──
          map.addSource("anyang-overture-buildings-src", {
            type: "geojson",
            data: emptyFC(),
            maxzoom: 16,
            tolerance: 0.45,
          });
          map.addSource("anyang-solar-shadows-src", {
            type: "geojson",
            data: emptyFC(),
            maxzoom: 16,
            tolerance: 0.45,
          });
          map.addSource("anyang-overture-roofs-src", {
            type: "geojson",
            data: emptyFC(),
            maxzoom: 16,
            tolerance: 0.5,
          });
          map.addSource("anyang-mask-src", { type: "geojson", data: buildMaskGeoJSON() });
          map.addSource("anyang-border-src", { type: "geojson", data: buildCityBorderGeoJSON() });
          map.addSource("dong-polys-src", { type: "geojson", data: emptyFC() });
          map.addSource("dong-labels-src", { type: "geojson", data: emptyFC() });
          map.addSource("picked-building-src", { type: "geojson", data: emptyFC() });
          map.addSource("hover-building-src", { type: "geojson", data: emptyFC() });
          map.addSource("traffic-src", { type: "geojson", data: emptyFC() });
          map.addSource("tracked-route-src", { type: "geojson", data: emptyFC() });
          map.addSource("line1-track-src", { type: "geojson", data: buildLine1TrackGeoJSON() });
          map.addSource("line1-stations-src", { type: "geojson", data: buildLine1StationsGeoJSON() });
          map.addSource("line4-track-src", { type: "geojson", data: buildLine4TrackGeoJSON() });
          map.addSource("line4-stations-src", { type: "geojson", data: buildLine4StationsGeoJSON() });
          map.addSource("future-rail-lines-src", {
            type: "geojson",
            data: buildFutureRailLinesGeoJSON(latestRef.current.selectedFutureRailLineId),
          });
          map.addSource("future-rail-stations-src", {
            type: "geojson",
            data: buildFutureRailStationsGeoJSON(latestRef.current.selectedFutureRailStationId),
          });
          map.addSource("trails-lines-src", {
            type: "geojson",
            data: buildTrailsLinesGeoJSON(latestRef.current.selectedTrailId),
          });
          map.addSource("trails-anchors-src", {
            type: "geojson",
            data: buildTrailAnchorsGeoJSON(latestRef.current.selectedTrailId),
          });
          map.addSource("vision-eco-src", {
            type: "geojson",
            data: buildVisionEcoCorridorGeoJSON(),
          });
          map.addSource("vision-axis-src", {
            type: "geojson",
            data: buildVisionSmartAxisGeoJSON(),
          });
          map.addSource("vision-zones-src", {
            type: "geojson",
            data: buildVisionZonesGeoJSON(latestRef.current.selectedVisionHubId),
          });
          map.addSource("vision-beacons-src", {
            type: "geojson",
            data: buildVisionBeacons3DGeoJSON(latestRef.current.selectedVisionHubId),
          });
          map.addSource("vision-hubs-src", {
            type: "geojson",
            data: buildVisionHubPointsGeoJSON(latestRef.current.selectedVisionHubId),
          });
          map.addSource("district-contrast-src", {
            type: "geojson",
            data: buildDistrictContrastGeoJSON(),
          });
          map.addSource("rail-underground-park-src", {
            type: "geojson",
            data: buildRailUndergroundParkGeoJSON(),
          });
          map.addSource("indeogwon-quad-src", {
            type: "geojson",
            data: buildIndeogwonQuadNodeGeoJSON(),
          });
          map.addSource("anyang9-src", {
            type: "geojson",
            data: buildAnyang9GeoJSON(),
          });
          map.addSource("apap-zone-src", {
            type: "geojson",
            data: buildApapZoneGeoJSON(),
          });
          map.addSource("apap-artworks-src", {
            type: "geojson",
            data: buildApapArtworksGeoJSON(),
          });
          map.addSource("redev-districts-src", {
            type: "geojson",
            data: buildRedevDistrictsGeoJSON(),
          });
          map.addSource("life-rhythm-src", {
            type: "geojson",
            data: buildLifeRhythmGeoJSON(
              (latestRef.current.specialVisual ?? DEFAULT_SPECIAL_VISUAL).lifeRhythm,
            ),
          });
          map.addSource("safe-home-src", {
            type: "geojson",
            data: buildSafeHomeGeoJSON(),
          });
          map.addSource("river-points-src", {
            type: "geojson",
            data: buildRiverPointsGeoJSON(),
          });
          map.addSource("winter-safety-src", {
            type: "geojson",
            data: buildWinterSafetyGeoJSON(),
          });
          map.addSource("bus-routes-src", { type: "geojson", data: emptyFC() });
          map.addSource("vehicles-shadow-src", { type: "geojson", data: emptyFC() });
          map.addSource("vehicles-3d-src", { type: "geojson", data: emptyFC() });
          map.addSource("vehicles-labels-src", { type: "geojson", data: emptyFC() });
          map.addSource("vehicles-underground-glow-src", { type: "geojson", data: emptyFC() });
          map.addSource("vehicles-underground-3d-src", { type: "geojson", data: emptyFC() });
          map.addSource("vehicles-underground-labels-src", { type: "geojson", data: emptyFC() });
          map.addSource("line4-portal-3d-src", {
            type: "geojson",
            data: buildLine4TunnelPortalGeoJSON(),
          });
          map.addSource("aircraft-trail-src", { type: "geojson", data: emptyFC() });
          map.addSource("aircraft-shadow-src", { type: "geojson", data: emptyFC() });
          map.addSource("aircraft-icon-src", { type: "geojson", data: emptyFC() });
          map.addSource("data-pillars-3d-src", { type: "geojson", data: emptyFC() });
          map.addSource("stops-src", { type: "geojson", data: emptyFC() });
          map.addSource("incidents-src", { type: "geojson", data: emptyFC() });
          map.addSource("cctv-src", { type: "geojson", data: emptyFC() });
          map.addSource("medical-open-src", { type: "geojson", data: emptyFC() });
          map.addSource("shelters-src", { type: "geojson", data: emptyFC() });
          map.addSource("libraries-src", { type: "geojson", data: emptyFC() });
          map.addSource("places-src", { type: "geojson", data: emptyFC() });
          // 선택한 장소는 겹침 판정과 상관없이 늘 보이게 따로 둔다
          map.addSource("places-selected-src", { type: "geojson", data: emptyFC() });

          // 밀집 레이어(전기차 충전소·제조업 공장·안양사랑페이)는 WebGL 클러스터로 60fps 유지
          map.addSource("ev-src", {
            type: "geojson",
            data: emptyFC(),
            cluster: true,
            clusterMaxZoom: 14,
            clusterRadius: 38,
          });
          map.addSource("factories-src", {
            type: "geojson",
            data: emptyFC(),
            cluster: true,
            clusterMaxZoom: 14,
            clusterRadius: 42,
          });
          map.addSource("currency-src", {
            type: "geojson",
            data: emptyFC(),
            cluster: true,
            clusterMaxZoom: 15,
            clusterRadius: 42,
          });

          const beforeBuildings = map.getLayer("anyang-buildings-3d")
            ? "anyang-buildings-3d"
            : undefined;

          // ── 시간대 분위기 지면 베일 (노을·야경 시 지면을 자연스럽게 어둡혀 3D 건물·데이터 레이어 강조) ──
          map.addSource("anyang-world-src", {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features: [
                {
                  type: "Feature",
                  properties: {},
                  geometry: {
                    type: "Polygon",
                    coordinates: [
                      [
                        [124, 34],
                        [131, 34],
                        [131, 40],
                        [124, 40],
                        [124, 34],
                      ],
                    ],
                  },
                },
              ],
            },
          });
          map.addLayer(
            {
              id: "anyang-mood-veil",
              type: "fill",
              source: "anyang-world-src",
              paint: {
                "fill-color": "#0b1324",
                "fill-opacity": 0,
              },
            },
            beforeBuildings,
          );

          // ── 시 경계 바깥 스포트라이트 음영 & 입체 부각 안양시 외곽 경계 ──
          map.addLayer(
            {
              id: "anyang-mask-fill",
              type: "fill",
              source: "anyang-mask-src",
              paint: {
                "fill-color": "#0a182c",
                "fill-opacity": latestRef.current.dimOutside ? 0.58 : 0.46,
              },
            },
            beforeBuildings,
          );

          // ── 원경 안개: 인접 시 범위 밖을 단계적으로 덮어 지도 끝을 부드럽게 지운다 ──
          map.addSource("anyang-far-fade-src", { type: "geojson", data: buildFarFadeGeoJSON() });
          map.addLayer(
            {
              id: "anyang-far-fade",
              type: "fill",
              source: "anyang-far-fade-src",
              paint: {
                "fill-color": "#e8edf3",
                "fill-opacity": ["get", "o"],
                "fill-antialias": false,
              },
            },
            beforeBuildings,
          );

          // 안양시가 주변 시·군 위로 살짝 떠 보이게 하는 외곽 그림자 (은은하게)
          map.addLayer(
            {
              id: "anyang-border-shadow",
              type: "line",
              source: "anyang-border-src",
              layout: { "line-join": "round", "line-cap": "round" },
              paint: {
                "line-color": "#040c1a",
                "line-width": ["interpolate", ["linear"], ["zoom"], 10, 14, 14, 22, 17, 28],
                "line-blur": 14,
                "line-opacity": 0.3,
              },
            },
            beforeBuildings,
          );

          map.addLayer(
            {
              id: "anyang-border-outer-glow",
              type: "line",
              source: "anyang-border-src",
              layout: { "line-join": "round", "line-cap": "round" },
              paint: {
                "line-color": "#38bdf8",
                "line-width": ["interpolate", ["linear"], ["zoom"], 10, 6, 14, 10, 17, 14],
                "line-blur": 6,
                "line-opacity": 0.38,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "anyang-border-line",
              type: "line",
              source: "anyang-border-src",
              layout: { "line-join": "round", "line-cap": "round" },
              paint: {
                "line-color": "#0ea5e9",
                "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.6, 14, 2.4, 17, 3.2],
                "line-opacity": 0.95,
              },
            },
            beforeBuildings,
          );

          // ── 6개 행정동 경계 & 3D 프리즘 ──
          map.addLayer(
            {
              id: "dong-active-fill",
              type: "fill",
              source: "dong-polys-src",
              paint: {
                "fill-color": "#ff922b",
                "fill-opacity": ["case", ["get", "active"], 0.16, 0.0],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "dong-outline-casing",
              type: "line",
              source: "dong-polys-src",
              paint: {
                "line-color": "#ffffff",
                "line-width": ["case", ["get", "active"], 5.5, 3.2],
                "line-opacity": ["case", ["get", "active"], 0.9, 0.55],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "dong-outline",
              type: "line",
              source: "dong-polys-src",
              paint: {
                "line-color": ["case", ["get", "active"], "#d9480f", "#475569"],
                "line-width": ["case", ["get", "active"], 3.2, 1.6],
                "line-dasharray": [4, 2.5],
                "line-opacity": ["case", ["get", "active"], 0.98, 0.58],
              },
            },
            beforeBuildings,
          );

          // ── 안양시 전역 Overture 3D 건축물 태양 위치 투영 그림자·풋프린트·윤곽선 ──
          const initBldVis = latestRef.current.activeLayers.buildings ? "visible" : "none";
          map.addLayer(
            {
              id: "anyang-solar-shadows",
              type: "fill",
              source: "anyang-solar-shadows-src",
              minzoom: 11.6,
              layout: {
                visibility:
                  initBldVis === "visible" && initCelestial.castShadowOpacity > 0.01
                    ? "visible"
                    : "none",
              },
              paint: {
                "fill-color": initCelestial.castShadowColor,
                "fill-opacity": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  11.6,
                  0,
                  12.6,
                  initCelestial.castShadowOpacity,
                ],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "anyang-overture-footprint",
              type: "fill",
              source: "anyang-overture-buildings-src",
              minzoom: 11.4,
              layout: { visibility: initBldVis },
              paint: {
                "fill-color": "#eae4da",
                "fill-opacity": ["interpolate", ["linear"], ["zoom"], 11.4, 0.72, 12.6, 1],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "anyang-overture-outline",
              type: "line",
              source: "anyang-overture-buildings-src",
              minzoom: 13.4,
              layout: { visibility: initBldVis },
              paint: {
                "line-color": "rgba(51, 65, 85, 0.44)",
                "line-width": ["interpolate", ["linear"], ["zoom"], 13.4, 0.6, 16.5, 1.3],
              },
            },
            beforeBuildings,
          );
          // 디지털 트윈 전용: 건물 바닥 윤곽 주위의 시안 발광 (평소엔 꺼 둔다)
          map.addLayer(
            {
              id: "anyang-twin-edge-glow",
              type: "line",
              source: "anyang-overture-buildings-src",
              minzoom: 13,
              layout: { visibility: "none", "line-join": "round" },
              paint: {
                "line-color": "#22d3ee",
                "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1.5, 16.5, 5],
                "line-blur": ["interpolate", ["linear"], ["zoom"], 13, 1.2, 16.5, 4],
                "line-opacity": 0.42,
              },
            },
            beforeBuildings,
          );

          // ── 안양시 전역 Overture 3D 건축물 본체 & 고층 옥탑 코어 (LoD 1.5, 안양 시내는 항상 100% 불투명) ──
          map.addLayer({
            id: "anyang-overture-buildings-3d",
            type: "fill-extrusion",
            source: "anyang-overture-buildings-src",
            minzoom: initSpec.buildingMinZoom,
            layout: { visibility: initBldVis },
            paint: {
              "fill-extrusion-color": buildArchitecturalColorExpr(
                resolveLightingMood(latestRef.current.lightingMood),
              ),
              "fill-extrusion-base": [
                "interpolate",
                ["linear"],
                ["zoom"],
                initSpec.buildingMinZoom,
                0,
                initSpec.buildingFadeZoom,
                ["coalesce", ["get", "mh"], 0],
              ],
              "fill-extrusion-height": [
                "interpolate",
                ["linear"],
                ["zoom"],
                initSpec.buildingMinZoom,
                0,
                initSpec.buildingFadeZoom,
                ["coalesce", ["get", "h"], 9],
              ],
              "fill-extrusion-opacity": 1,
              "fill-extrusion-vertical-gradient": true,
            },
          });
          // 옥상 덮개 — 벽 무늬(야경 창문·낮 외벽)는 옥상 면에도 칠해지므로, 지붕 바로 위에
          // 얇은 판을 얹어 가린다. 판의 옆면(0.75m)은 옥상 난간처럼 보인다. 벽 무늬가 있을 때만 보인다.
          map.addLayer({
            id: "anyang-overture-roof-cap",
            type: "fill-extrusion",
            source: "anyang-overture-buildings-src",
            minzoom: initSpec.buildingMinZoom,
            layout: { visibility: "none" },
            paint: {
              "fill-extrusion-color": NIGHT_ROOF_COLOR,
              "fill-extrusion-opacity": 1,
              "fill-extrusion-vertical-gradient": false,
            },
          });
          map.addLayer({
            id: "anyang-overture-roofs-3d",
            type: "fill-extrusion",
            source: "anyang-overture-roofs-src",
            minzoom: 13.8,
            layout: { visibility: initBldVis },
            paint: {
              "fill-extrusion-color": buildRoofColorExpr(
                resolveLightingMood(latestRef.current.lightingMood),
              ),
              "fill-extrusion-base": ["coalesce", ["get", "base"], 22],
              "fill-extrusion-height": ["coalesce", ["get", "h"], 24.5],
              "fill-extrusion-opacity": 1,
              "fill-extrusion-vertical-gradient": true,
            },
          });

          // Overture 건축물 데이터 주입 및 안양 경계 내부 openmaptiles 중복 건물 제거(Z-fighting 차단)
          let overtureFallbackActive = false;
          overturePromise.then((decoded) => {
            if (cancelled || !map) return;
            if (!decoded) {
              overtureFallbackActive = true;
              // Overture 데이터를 못 불러온 예외 상황에는 안양 내부 건물이 비지 않도록 기본 OSM 건물을 불투명으로 복원
              if (map.getLayer("anyang-buildings-3d")) {
                map.setFilter("anyang-buildings-3d", [
                  "all",
                  ["!", ["has", "hide_3d"]],
                  NEIGHBOR_3D_FILTER,
                ]);
                map.setPaintProperty("anyang-buildings-3d", "fill-extrusion-opacity", 1);
              }
              if (map.getLayer("anyang-buildings-shadow")) {
                map.setFilter("anyang-buildings-shadow", null);
              }
              if (map.getLayer("building")) {
                map.setFilter("building", null);
              }
              return;
            }
            const bSrc = map.getSource("anyang-overture-buildings-src") as GeoJSONSource | undefined;
            const rSrc = map.getSource("anyang-overture-roofs-src") as GeoJSONSource | undefined;
            const shSrc = map.getSource("anyang-solar-shadows-src") as GeoJSONSource | undefined;
            decodedBuildingsRef.current = decoded.buildings;
            bSrc?.setData(decoded.buildings);
            rSrc?.setData(decoded.roofs);
            const curSunMins = latestRef.current.sunTimeMinutes ?? null;
            const curSunDate = curSunMins != null ? kstMinutesToTodayDate(curSunMins) : new Date();
            const curMood = resolveLightingMood(latestRef.current.lightingMood, curSunDate);
            const curCel = resolveCelestialScene(
              curMood,
              latestRef.current.lightingMood === "auto" && curSunMins == null,
              curSunDate,
            );
            celestialShadowRef.current = {
              eastPerM: curCel.shadowEastPerM,
              northPerM: curCel.shadowNorthPerM,
            };
            lastShadowKeyRef.current = `${curCel.shadowEastPerM}:${curCel.shadowNorthPerM}`;
            shSrc?.setData(
              buildSolarShadowsGeoJSON(
                decoded.buildings,
                curCel.shadowEastPerM,
                curCel.shadowNorthPerM,
              ),
            );
            // 야경 — 멀리서도 보이는 건물 불빛 점
            setNightBuildingLights(map, decoded.buildings);

            const outsideClipFilter = ["!", ["within", decoded.clipPolygon]] as ExpressionSpecification;
            if (map.getLayer("anyang-buildings-3d")) {
              map.setFilter("anyang-buildings-3d", [
                "all",
                ["!", ["has", "hide_3d"]],
                NEIGHBOR_3D_FILTER,
                outsideClipFilter,
              ]);
            }
            if (map.getLayer("anyang-buildings-shadow")) {
              map.setFilter("anyang-buildings-shadow", outsideClipFilter);
            }
            if (map.getLayer("building")) {
              map.setFilter("building", outsideClipFilter);
            }
          });

          map.addLayer({
            id: "dong-3d-prism",
            type: "fill-extrusion",
            source: "dong-polys-src",
            layout: { visibility: "none" },
            paint: {
              "fill-extrusion-color": ["get", "color"],
              "fill-extrusion-height": ["get", "height"],
              "fill-extrusion-base": 0,
              "fill-extrusion-opacity": 0.44,
              "fill-extrusion-vertical-gradient": true,
            },
          });

          map.addLayer({
            id: "dong-3d-label",
            type: "symbol",
            source: "dong-labels-src",
            layout: {
              visibility: "none",
              "text-field": ["get", "label"],
              "text-size": 12.5,
              "text-font": ["Noto Sans Regular"],
              "text-anchor": "center",
              "text-allow-overlap": true,
            },
            paint: {
              "text-color": "#0f172a",
              "text-halo-color": "rgba(255,255,255,0.96)",
              "text-halo-width": 2.4,
            },
          });

          // ── 6개 행정동 상시 위치 라벨 (광역 줌에서 안양 지명 직관 파악) ──
          map.addLayer({
            id: "dong-overview-labels",
            type: "symbol",
            source: "dong-labels-src",
            minzoom: 10.5,
            maxzoom: 14.3,
            layout: {
              visibility: latestRef.current.activeLayers.dong3d ? "none" : "visible",
              "text-field": ["get", "name"],
              "text-size": 12,
              "text-font": ["Noto Sans Regular"],
              "text-anchor": "center",
            },
            paint: {
              "text-color": "#1e3a5f",
              "text-halo-color": "rgba(248,251,255,0.94)",
              "text-halo-width": 2.2,
              "text-opacity": 0.9,
            },
          });

          // ── 호버·클릭된 3D 건물 강조 하이라이트 (미래형 시안 발광) ──
          map.addLayer({
            id: "anyang-building-hover",
            type: "fill-extrusion",
            source: "hover-building-src",
            paint: {
              "fill-extrusion-color": "#38bdf8",
              "fill-extrusion-base": ["coalesce", ["get", "minHeight"], 0],
              "fill-extrusion-height": ["coalesce", ["get", "height"], 11],
              "fill-extrusion-opacity": 0.44,
            },
          });
          map.addLayer({
            id: "anyang-building-picked",
            type: "fill-extrusion",
            source: "picked-building-src",
            paint: {
              "fill-extrusion-color": "#0284c7",
              "fill-extrusion-base": ["coalesce", ["get", "minHeight"], 0],
              "fill-extrusion-height": ["coalesce", ["get", "height"], 12],
              "fill-extrusion-opacity": 0.86,
            },
          });

          // ── 실시간 도로 정체·소통 래스터 타일 (경기도교통정보센터 GITS) ──
          // 3D 건물(anyang-buildings-3d) 아래에 삽입해 정체선이 도로 위에 선명하게 깔리면서도 건물을 가리지 않는다
          // 야경 가로등·도시 광채 — 교통 소통선보다 아래, 건물보다 아래
          addNightLightLayers(map, NEIGHBOR_POLYGON, beforeBuildings);

          registerTrafficFadeProtocol();
          map.addSource("gits-traffic-raster", {
            type: "raster",
            // 관외로 갈수록 옅어지게 받자마자 알파를 깎는다 (lib/trafficTileFade)
            tiles: [`${TRAFFIC_FADE_PROTOCOL}://{z}/{x}/{y}`],
            tileSize: 256,
            minzoom: 11,
            maxzoom: 16,
            bounds: [126.84, 37.33, 127.03, 37.47],
          });
          // ── 4호선(과천선) 지하 터널 회랑 — GITS 교통혼잡도 아래·3D 건물 아래에 배치해 도로 혼잡도 가림 없음 ──
          const initTransitPre = latestRef.current.activeLayers.transit ? "visible" : "none";
          const darkInitPre =
            resolveLightingMood(latestRef.current.lightingMood) === "night" ||
            resolveLightingMood(latestRef.current.lightingMood) === "twin";
          map.addLayer(
            {
              id: "line4-underground-glow",
              type: "line",
              source: "line4-track-src",
              filter: ["==", ["get", "underground"], true],
              layout: {
                visibility: initTransitPre,
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": "#0284c7",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 11, 14, 16, 16, 22],
                "line-blur": 7,
                "line-opacity": darkInitPre ? 0.34 : 0.22,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "line4-underground-wall",
              type: "line",
              source: "line4-track-src",
              filter: ["==", ["get", "underground"], true],
              layout: {
                visibility: initTransitPre,
                "line-cap": "butt",
                "line-join": "round",
              },
              paint: {
                "line-color": "#0f172a",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 5.4, 16, 9.6],
                "line-dasharray": [2.4, 2.0],
                "line-opacity": 0.52,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "line4-underground-core",
              type: "line",
              source: "line4-track-src",
              filter: ["==", ["get", "underground"], true],
              layout: {
                visibility: initTransitPre,
                "line-cap": "butt",
                "line-join": "round",
              },
              paint: {
                "line-color": "#38bdf8",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2.8, 16, 5.0],
                "line-dasharray": [2.4, 2.0],
                "line-opacity": darkInitPre ? 0.88 : 0.78,
              },
            },
            beforeBuildings,
          );
          const initTrafficVis = latestRef.current.activeLayers.traffic ? "visible" : "none";
          map.addLayer(
            {
              id: "gits-traffic-layer",
              type: "raster",
              source: "gits-traffic-raster",
              minzoom: 11,
              maxzoom: 19,
              layout: { visibility: initTrafficVis },
              paint: {
                "raster-opacity": 0.9,
                "raster-fade-duration": 150,
              },
            },
            beforeBuildings,
          );

          // ── 실시간 도로 소통 리본 (ITS 보강) ──
          map.addLayer(
            {
              id: "traffic-casing",
              type: "line",
              source: "traffic-src",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#23201c",
                "line-width": [
                  "match",
                  ["get", "level"],
                  "congested",
                  9,
                  "slow",
                  7.5,
                  5.5,
                ],
                "line-opacity": [
                  "*",
                  ["coalesce", ["get", "fade"], 1],
                  ["match", ["get", "level"], "congested", 0.6, "slow", 0.45, 0.2],
                ],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "traffic-line",
              type: "line",
              source: "traffic-src",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": [
                  "match",
                  ["get", "level"],
                  "congested",
                  LEVEL_COLOR.congested,
                  "slow",
                  LEVEL_COLOR.slow,
                  LEVEL_COLOR.smooth,
                ],
                "line-width": [
                  "match",
                  ["get", "level"],
                  "congested",
                  6.2,
                  "slow",
                  5,
                  3.6,
                ],
                "line-opacity": [
                  "*",
                  ["coalesce", ["get", "fade"], 1],
                  ["match", ["get", "level"], "congested", 0.92, "slow", 0.85, 0.52],
                ],
              },
            },
            beforeBuildings,
          );

          // 디지털 트윈 전용: 소통선 위를 흐르는 빛줄기 (대시 무늬를 돌려 움직임을 만든다)
          map.addLayer(
            {
              id: "traffic-flow",
              type: "line",
              source: "traffic-src",
              layout: { visibility: "none", "line-cap": "butt", "line-join": "round" },
              paint: {
                "line-color": [
                  "match",
                  ["get", "level"],
                  "congested",
                  "#fecaca",
                  "slow",
                  "#fef3c7",
                  "#e0f7ff",
                ],
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.2, 15, 2.6, 18, 4],
                "line-blur": 0.8,
                "line-opacity": ["*", ["coalesce", ["get", "fade"], 1], 0.95],
                "line-dasharray": FLOW_DASH_FRAMES[0],
              },
            },
            beforeBuildings,
          );

          // 디지털 트윈 전용: 인접 시 범위 간선도로망 위를 흐르는 시안 빛줄기.
          // 실시간 소통 데이터가 비어 있어도 도시가 살아 움직이는 느낌을 준다.
          map.addLayer(
            {
              id: "twin-road-flow",
              type: "line",
              source: "openmaptiles",
              "source-layer": "transportation",
              minzoom: 11,
              filter: [
                "all",
                ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], true, false],
                ["within", NEIGHBOR_POLYGON],
              ],
              layout: { visibility: "none", "line-cap": "butt", "line-join": "round" },
              paint: {
                "line-color": "#67e8f9",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.8, 14, 1.6, 17, 2.8],
                "line-blur": 0.6,
                "line-opacity": 0.7,
                "line-dasharray": FLOW_DASH_FRAMES[0],
              },
            },
            beforeBuildings,
          );

          // ── 안양 4대 산 · 2대 호수 3D 등산·산책로 (지형 밀착 라인) ──
          const initTransitVis = latestRef.current.activeLayers.transit ? "visible" : "none";
          const initTrailsVis = latestRef.current.activeLayers.trails ? "visible" : "none";
          map.addLayer(
            {
              id: "trails-casing",
              type: "line",
              source: "trails-lines-src",
              layout: {
                visibility: initTrailsVis,
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": ["case", ["==", ["get", "selected"], 1], "#ffffff", "rgba(255,255,255,0.88)"],
                "line-width": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  11,
                  ["case", ["==", ["get", "selected"], 1], 6.4, 4.4],
                  16,
                  ["case", ["==", ["get", "selected"], 1], 10.5, 7.6],
                ],
                "line-opacity": ["case", ["==", ["get", "selected"], 1], 0.95, 0.72],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "trails-line",
              type: "line",
              source: "trails-lines-src",
              layout: {
                visibility: initTrailsVis,
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": ["get", "color"],
                "line-width": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  11,
                  ["case", ["==", ["get", "selected"], 1], 4.2, 2.6],
                  16,
                  ["case", ["==", ["get", "selected"], 1], 7.0, 4.8],
                ],
                "line-opacity": ["case", ["==", ["get", "selected"], 1], 1.0, 0.88],
              },
            },
            beforeBuildings,
          );

          // ── 안양 미래 광역철도망 (GTX-C · 동탄인덕원선 · 월곶~판교선) ──
          const initFutureRailVis = latestRef.current.activeLayers.futureRail ? "visible" : "none";
          map.addLayer(
            {
              id: "future-rail-glow",
              type: "line",
              source: "future-rail-lines-src",
              layout: {
                visibility: initFutureRailVis,
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": ["get", "glowColor"],
                "line-width": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  11,
                  ["case", ["==", ["get", "selected"], 1], 12, 8],
                  16,
                  ["case", ["==", ["get", "selected"], 1], 20, 14],
                ],
                "line-blur": 4,
                "line-opacity": ["case", ["==", ["get", "selected"], 1], 0.56, 0.24],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "future-rail-casing",
              type: "line",
              source: "future-rail-lines-src",
              layout: {
                visibility: initFutureRailVis,
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": "#ffffff",
                "line-width": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  11,
                  ["case", ["==", ["get", "selected"], 1], 6.4, 4.8],
                  16,
                  ["case", ["==", ["get", "selected"], 1], 11.2, 8.6],
                ],
                "line-opacity": 0.86,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "future-rail-line",
              type: "line",
              source: "future-rail-lines-src",
              layout: {
                visibility: initFutureRailVis,
                "line-cap": "butt",
                "line-join": "round",
              },
              paint: {
                "line-color": ["get", "color"],
                "line-width": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  11,
                  ["case", ["==", ["get", "selected"], 1], 4.2, 3.0],
                  16,
                  ["case", ["==", ["get", "selected"], 1], 7.4, 5.4],
                ],
                "line-dasharray": [2.2, 1.15],
                "line-opacity": 0.96,
              },
            },
            beforeBuildings,
          );

          // ── 안양시청 비전: 안양천·학의천 국가정원 생태축 · 만안·동안 동반성장 혁신축 · 6대 거점 구역 ──
          const initVisionVis = latestRef.current.activeLayers.vision ? "visible" : "none";
          map.addLayer(
            {
              id: "vision-eco-glow",
              type: "line",
              source: "vision-eco-src",
              layout: { visibility: initVisionVis, "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#34d399",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 9, 16, 18],
                "line-blur": 6,
                "line-opacity": 0.32,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "vision-eco-line",
              type: "line",
              source: "vision-eco-src",
              layout: { visibility: initVisionVis, "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#10b981",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2.6, 16, 5.4],
                "line-opacity": 0.86,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "vision-eco-shimmer",
              type: "line",
              source: "vision-eco-src",
              layout: { visibility: initVisionVis, "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#a7f3d0",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.4, 16, 2.8],
                "line-dasharray": [2, 3],
                "line-opacity": 0.72,
              },
            },
            beforeBuildings,
          );
          const initSv = latestRef.current.specialVisual ?? DEFAULT_SPECIAL_VISUAL;
          map.addLayer(
            {
              id: "district-contrast-fill",
              type: "fill",
              source: "district-contrast-src",
              layout: { visibility: initSv.districtContrast ? "visible" : "none" },
              paint: {
                "fill-color": ["get", "color"],
                "fill-opacity": 0.16,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "district-contrast-line",
              type: "line",
              source: "district-contrast-src",
              layout: { visibility: initSv.districtContrast ? "visible" : "none" },
              paint: {
                "line-color": ["get", "color"],
                "line-width": 1.5,
                "line-opacity": 0.55,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "rail-underground-park-glow",
              type: "line",
              source: "rail-underground-park-src",
              layout: {
                visibility: initSv.railUnderground ? "visible" : "none",
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": "#22c55e",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 18, 16, 44],
                "line-blur": 8,
                "line-opacity": 0.35,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "rail-underground-park-core",
              type: "line",
              source: "rail-underground-park-src",
              layout: {
                visibility: initSv.railUnderground ? "visible" : "none",
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": "#16a34a",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 7, 16, 18],
                "line-opacity": 0.72,
              },
            },
            beforeBuildings,
          );
          const initQuadVis =
            initSv.railXray || latestRef.current.activeLayers.futureRail ? "visible" : "none";
          map.addLayer(
            {
              id: "indeogwon-quad-rings",
              type: "line",
              source: "indeogwon-quad-src",
              filter: ["==", ["get", "kind"], "ring"],
              layout: { visibility: initQuadVis, "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": ["get", "color"],
                "line-width": 2.6,
                "line-dasharray": [2, 1.5],
                "line-opacity": 0.85,
              },
            },
            beforeBuildings,
          );
          const initApapVis =
            latestRef.current.activeLayers.anyang9 || initSv.apapZone ? "visible" : "none";
          map.addLayer(
            {
              id: "apap-zone-fill",
              type: "fill",
              source: "apap-zone-src",
              filter: ["==", ["get", "kind"], "zone"],
              layout: { visibility: initApapVis },
              paint: {
                "fill-color": "#d946ef",
                "fill-opacity": 0.14,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "apap-walk-line",
              type: "line",
              source: "apap-zone-src",
              filter: ["==", ["get", "kind"], "walk"],
              layout: { visibility: initApapVis, "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#e879f9",
                "line-width": 3.2,
                "line-dasharray": [2, 1.4],
                "line-opacity": 0.9,
              },
            },
            beforeBuildings,
          );
          const initRedevVis =
            latestRef.current.activeLayers.redev || initSv.redevMassProgress > 0 ? "visible" : "none";
          map.addLayer(
            {
              id: "redev-districts-fill",
              type: "fill",
              source: "redev-districts-src",
              filter: ["==", ["get", "kind"], "poly"],
              layout: { visibility: initRedevVis },
              paint: {
                "fill-color": ["get", "color"],
                "fill-opacity": 0.18,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "redev-districts-outline",
              type: "line",
              source: "redev-districts-src",
              filter: ["==", ["get", "kind"], "poly"],
              layout: { visibility: initRedevVis },
              paint: {
                "line-color": ["get", "color"],
                "line-width": 2.6,
                "line-opacity": 0.9,
              },
            },
            beforeBuildings,
          );
          const initLifeVis = initSv.lifeRhythm !== "off" ? "visible" : "none";
          map.addLayer(
            {
              id: "life-rhythm-fill",
              type: "fill",
              source: "life-rhythm-src",
              filter: ["==", ["get", "kind"], "zone"],
              layout: { visibility: initLifeVis },
              paint: {
                "fill-color": ["get", "color"],
                "fill-opacity": 0.22,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "life-rhythm-ring",
              type: "line",
              source: "life-rhythm-src",
              filter: ["==", ["get", "kind"], "zone"],
              layout: { visibility: initLifeVis },
              paint: {
                "line-color": ["get", "color"],
                "line-width": 2.5,
                "line-opacity": 0.85,
              },
            },
            beforeBuildings,
          );
          const initSafeVis = initSv.safeHome ? "visible" : "none";
          map.addLayer(
            {
              id: "safe-home-glow",
              type: "line",
              source: "safe-home-src",
              filter: ["==", ["get", "kind"], "route"],
              layout: { visibility: initSafeVis, "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#fde047",
                "line-width": 10,
                "line-blur": 5,
                "line-opacity": 0.36,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "safe-home-line",
              type: "line",
              source: "safe-home-src",
              filter: ["==", ["get", "kind"], "route"],
              layout: { visibility: initSafeVis, "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#facc15",
                "line-width": 3.4,
                "line-opacity": 0.95,
              },
            },
            beforeBuildings,
          );
          const initWinterSafetyVis = isWinterSafetyActive(
            initSv.winterSafety,
            latestRef.current.weatherPrecip,
            latestRef.current.weatherNow?.temp,
            latestRef.current.weatherRain1h,
          )
            ? "visible"
            : "none";
          map.addLayer(
            {
              id: "winter-safety-glow",
              type: "line",
              source: "winter-safety-src",
              filter: ["==", ["get", "kind"], "corridor"],
              layout: { visibility: initWinterSafetyVis, "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#38bdf8",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 9, 16, 15],
                "line-blur": 5,
                "line-opacity": 0.44,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "winter-safety-line",
              type: "line",
              source: "winter-safety-src",
              filter: ["==", ["get", "kind"], "corridor"],
              layout: { visibility: initWinterSafetyVis, "line-cap": "butt", "line-join": "round" },
              paint: {
                "line-color": "#f59e0b",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 3.0, 16, 5.0],
                "line-dasharray": [2.0, 1.3],
                "line-opacity": 0.95,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "vision-axis-glow",
              type: "line",
              source: "vision-axis-src",
              layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#38bdf8",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 8, 16, 14],
                "line-blur": 5,
                "line-opacity": 0.22,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "vision-axis-line",
              type: "line",
              source: "vision-axis-src",
              layout: { visibility: "none", "line-cap": "butt", "line-join": "round" },
              paint: {
                "line-color": "#0284c7",
                "line-dasharray": [2.6, 1.8],
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2.0, 16, 3.8],
                "line-opacity": 0.7,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "vision-zone-fill",
              type: "fill",
              source: "vision-zones-src",
              layout: { visibility: initVisionVis },
              paint: {
                "fill-color": ["get", "color"],
                "fill-opacity": ["case", ["==", ["get", "selected"], 1], 0.24, 0.1],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "vision-zone-ring",
              type: "line",
              source: "vision-zones-src",
              layout: { visibility: initVisionVis, "line-join": "round" },
              paint: {
                "line-color": ["get", "color"],
                "line-dasharray": [2, 1.5],
                "line-width": ["case", ["==", ["get", "selected"], 1], 2.4, 1.6],
                "line-opacity": ["case", ["==", ["get", "selected"], 1], 0.9, 0.62],
              },
            },
            beforeBuildings,
          );

          // ── 대중교통 실측 노선망 (기본 숨김 — 도로 위에는 교통혼잡도만 표시, 개별 버스 추적 시 tracked-route 로 표시) ──
          map.addLayer(
            {
              id: "bus-routes-casing",
              type: "line",
              source: "bus-routes-src",
              layout: {
                visibility: "none",
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": "#ffffff",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11.5, 4.4, 14, 6.2, 16, 8.6],
                "line-opacity": ["coalesce", ["get", "casingOpacity"], 0.88],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "bus-routes-line",
              type: "line",
              source: "bus-routes-src",
              layout: {
                visibility: "none",
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": ["coalesce", ["get", "color"], "#1c7ed6"],
                "line-width": ["interpolate", ["linear"], ["zoom"], 11.5, 2.5, 14, 3.8, 16, 5.6],
                "line-opacity": ["coalesce", ["get", "opacity"], 0.86],
              },
            },
            beforeBuildings,
          );

          // ── 수도권 1호선(경부선 지상 전용철도) · 4호선(과천선 지상/지하 분리 실측 선로) ──
          map.addLayer(
            {
              id: "line1-track-casing",
              type: "line",
              source: "line1-track-src",
              layout: {
                visibility: initTransitVis,
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": "#ffffff",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 6.8, 16, 12.2],
                "line-opacity": 0.9,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "line1-track-line",
              type: "line",
              source: "line1-track-src",
              layout: {
                visibility: initTransitVis,
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": "#0052a4",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 3.8, 16, 7.4],
                "line-opacity": 0.96,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "line4-track-casing",
              type: "line",
              source: "line4-track-src",
              filter: ["==", ["get", "underground"], false],
              layout: {
                visibility: initTransitVis,
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": "#ffffff",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 6.8, 16, 12.2],
                "line-opacity": 0.9,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "line4-track-line",
              type: "line",
              source: "line4-track-src",
              filter: ["==", ["get", "underground"], false],
              layout: {
                visibility: initTransitVis,
                "line-cap": "round",
                "line-join": "round",
              },
              paint: {
                "line-color": "#00a5de",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 3.8, 16, 7.4],
                "line-opacity": 0.96,
              },
            },
            beforeBuildings,
          );
          // 교통혼잡도 위에서 4호선 지하 경로를 얇은 반투명 점선으로만 보조 연결 (케이싱 없음)
          map.addLayer(
            {
              id: "line4-underground-over-dash",
              type: "line",
              source: "line4-track-src",
              filter: ["==", ["get", "underground"], true],
              layout: {
                visibility: initTransitVis,
                "line-cap": "butt",
                "line-join": "round",
              },
              paint: {
                "line-color": "#38bdf8",
                "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.8, 16, 3.0],
                "line-dasharray": [2.0, 2.8],
                "line-opacity": 0.46,
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "line4-underground-station-ring",
              type: "circle",
              source: "line4-stations-src",
              filter: ["==", ["get", "underground"], true],
              layout: { visibility: initTransitVis },
              paint: {
                "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 9, 15, 17],
                "circle-color": "rgba(14, 165, 233, 0.14)",
                "circle-stroke-width": 2,
                "circle-stroke-color": "rgba(56, 189, 248, 0.72)",
              },
            },
            beforeBuildings,
          );

          // ── 추적 중인 버스 노선 경로선 (항상 최상단 강조) ──
          map.addLayer(
            {
              id: "tracked-route-casing",
              type: "line",
              source: "tracked-route-src",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: { "line-color": "#ffffff", "line-width": 9.5, "line-opacity": 0.95 },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "tracked-route-line",
              type: "line",
              source: "tracked-route-src",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: { "line-color": "#1c7ed6", "line-width": 5.5, "line-opacity": 0.98 },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "vehicles-shadow",
              type: "fill",
              source: "vehicles-shadow-src",
              paint: {
                "fill-color": "#0f172a",
                "fill-opacity": 0.42,
              },
            },
            beforeBuildings,
          );
          // ── 지하 주행 전동차 (건물·지상 버스 아래 배치해 도로 혼잡도·버스와 분리) ──
          map.addLayer(
            {
              id: "vehicles-underground-glow",
              type: "fill",
              source: "vehicles-underground-glow-src",
              paint: {
                "fill-color": ["get", "color"],
                "fill-opacity": ["case", ["==", ["get", "kind"], "beam"], 0.3, 0.18],
              },
            },
            beforeBuildings,
          );
          map.addLayer(
            {
              id: "vehicles-underground-3d",
              type: "fill-extrusion",
              source: "vehicles-underground-3d-src",
              paint: {
                "fill-extrusion-color": ["get", "color"],
                "fill-extrusion-base": ["get", "base"],
                "fill-extrusion-height": ["get", "height"],
                "fill-extrusion-vertical-gradient": true,
                "fill-extrusion-opacity": 0.44,
              },
            },
            beforeBuildings,
          );
          // ── 4호선 금정역 북측 지하 터널 포털 3D 구조물 ──
          map.addLayer(
            {
              id: "line4-portal-3d",
              type: "fill-extrusion",
              source: "line4-portal-3d-src",
              filter: ["==", ["geometry-type"], "Polygon"],
              layout: { visibility: initTransitVis },
              paint: {
                "fill-extrusion-color": ["get", "color"],
                "fill-extrusion-base": ["get", "base"],
                "fill-extrusion-height": ["get", "height"],
                "fill-extrusion-vertical-gradient": true,
                "fill-extrusion-opacity": 0.96,
              },
            },
            beforeBuildings,
          );

          // ── 제조업·공장 GPU 클러스터 ──
          map.addLayer({
            id: "factories-clusters",
            type: "circle",
            source: "factories-src",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": [
                "step",
                ["get", "point_count"],
                "#fb923c",
                15,
                "#ea580c",
                50,
                "#c2410c",
              ],
              "circle-radius": ["step", ["get", "point_count"], 15, 15, 19, 50, 24],
              "circle-stroke-width": 2,
              "circle-stroke-color": "#23201c",
              "circle-opacity": 0.9,
            },
          });
          map.addLayer({
            id: "factories-cluster-count",
            type: "symbol",
            source: "factories-src",
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["concat", "공장 ", ["get", "point_count_abbreviated"]],
              "text-size": 10.5,
              "text-font": ["Noto Sans Regular"],
            },
            paint: { "text-color": "#ffffff" },
          });
          map.addLayer({
            id: "factories-points",
            type: "circle",
            source: "factories-src",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": ["coalesce", ["get", "color"], "#ea580c"],
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 4.5, 16, 7.5],
              "circle-stroke-width": 1.6,
              "circle-stroke-color": "#ffffff",
            },
          });

          // ── 안양사랑페이 가맹점 GPU 클러스터 (동네 줌에서 자동 노출로 전경 시인성 확보) ──
          map.addLayer({
            id: "currency-clusters",
            type: "circle",
            source: "currency-src",
            minzoom: 13.7,
            filter: ["has", "point_count"],
            paint: {
              "circle-color": "#0d9488",
              "circle-radius": ["step", ["get", "point_count"], 12, 20, 15, 60, 18],
              "circle-stroke-width": 1.6,
              "circle-stroke-color": "#ffffff",
              "circle-opacity": 0.88,
            },
          });
          map.addLayer({
            id: "currency-cluster-count",
            type: "symbol",
            source: "currency-src",
            minzoom: 13.7,
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["get", "point_count_abbreviated"],
              "text-size": 10,
              "text-font": ["Noto Sans Regular"],
            },
            paint: { "text-color": "#ffffff" },
          });
          map.addLayer({
            id: "currency-points",
            type: "circle",
            source: "currency-src",
            minzoom: 14.5,
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": "#0d9488",
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 14.5, 4.5, 16.5, 7],
              "circle-stroke-width": 1.5,
              "circle-stroke-color": "#ffffff",
            },
          });

          // ── 쉼터 & 도서관 ──
          map.addLayer({
            id: "shelters-points",
            type: "circle",
            source: "shelters-src",
            minzoom: 13.4,
            paint: {
              "circle-color": "#2563eb",
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 13.4, 4.5, 16, 7.8],
              "circle-stroke-width": 1.8,
              "circle-stroke-color": "#ffffff",
            },
          });
          map.addLayer({
            id: "shelters-labels",
            type: "symbol",
            source: "shelters-src",
            minzoom: 14.5,
            layout: {
              "text-field": ["get", "name"],
              "text-size": 10.5,
              "text-offset": [0, 1.3],
              "text-anchor": "top",
              "text-allow-overlap": false,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": "#1e3a8a",
              "text-halo-color": "#ffffff",
              "text-halo-width": 1.8,
            },
          });

          map.addLayer({
            id: "libraries-points",
            type: "symbol",
            source: "libraries-src",
            layout: {
              "icon-image": "pin-LIB",
              "icon-size": ["interpolate", ["linear"], ["zoom"], 11.5, 0.85, 15.5, 1.15],
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
            },
          });
          map.addLayer({
            id: "libraries-labels",
            type: "symbol",
            source: "libraries-src",
            minzoom: 11.6,
            layout: {
              "text-field": ["get", "name"],
              "text-size": 11.5,
              "text-offset": [0, 1.35],
              "text-anchor": "top",
              "text-allow-overlap": false,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": "#1e3a8a",
              "text-halo-color": "rgba(255,255,255,0.96)",
              "text-halo-width": 2.1,
            },
          });

          // ── 전기차 충전소 GPU 클러스터 ──
          map.addLayer({
            id: "ev-clusters",
            type: "circle",
            source: "ev-src",
            minzoom: 12.2,
            filter: ["has", "point_count"],
            paint: {
              "circle-color": "#0891b2",
              "circle-radius": ["step", ["get", "point_count"], 12, 12, 15, 30, 18],
              "circle-stroke-width": 1.6,
              "circle-stroke-color": "#ffffff",
              "circle-opacity": 0.9,
            },
          });
          map.addLayer({
            id: "ev-cluster-count",
            type: "symbol",
            source: "ev-src",
            minzoom: 12.2,
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["concat", "EV ", ["get", "point_count_abbreviated"]],
              "text-size": 10,
              "text-font": ["Noto Sans Regular"],
            },
            paint: { "text-color": "#ffffff" },
          });
          map.addLayer({
            id: "ev-points",
            type: "circle",
            source: "ev-src",
            minzoom: 13.5,
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": [
                "case",
                [">", ["get", "available"], 0],
                "#16a34a",
                "#64748b",
              ],
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 13.5, 7, 16, 9.5],
              "circle-stroke-width": 1.8,
              "circle-stroke-color": "#ffffff",
            },
          });
          map.addLayer({
            id: "ev-points-label",
            type: "symbol",
            source: "ev-src",
            minzoom: 13.5,
            filter: ["!", ["has", "point_count"]],
            layout: {
              "text-field": ["to-string", ["get", "available"]],
              "text-size": 10,
              "text-font": ["Noto Sans Regular"],
              "text-allow-overlap": true,
            },
            paint: { "text-color": "#ffffff" },
          });

          // ── 진료중 병원·약국 ──
          map.addLayer({
            id: "medical-open-points",
            type: "circle",
            source: "medical-open-src",
            paint: {
              "circle-color": [
                "match",
                ["get", "kind"],
                "pharmacy",
                "#16a34a",
                "#e03131",
              ],
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 5.5, 16, 8.8],
              "circle-stroke-width": 2,
              "circle-stroke-color": "#ffffff",
            },
          });
          map.addLayer({
            id: "medical-open-labels",
            type: "symbol",
            source: "medical-open-src",
            minzoom: 14.0,
            layout: {
              "text-field": ["get", "name"],
              "text-size": 10.5,
              "text-offset": [0, 1.3],
              "text-anchor": "top",
              "text-allow-overlap": false,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": "#23201c",
              "text-halo-color": "#ffffff",
              "text-halo-width": 1.8,
            },
          });

          // ── 안양시 전체 버스 정류소 600곳+ (원거리 점 표시 → 근접 아이콘·이름 전환) ──
          map.addLayer({
            id: "stops-dots",
            type: "circle",
            source: "stops-src",
            minzoom: 10.8,
            maxzoom: 13.8,
            layout: { visibility: initTransitVis },
            paint: {
              "circle-color": "#0284c7",
              "circle-stroke-color": "#ffffff",
              "circle-stroke-width": 1.4,
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 11.0, 2.8, 13.4, 4.4],
              "circle-opacity": ["interpolate", ["linear"], ["zoom"], 11.0, 0.85, 13.2, 0.92, 13.7, 0],
              "circle-stroke-opacity": ["interpolate", ["linear"], ["zoom"], 11.0, 0.92, 13.7, 0],
            },
          });
          map.addLayer({
            id: "stops-points",
            type: "symbol",
            source: "stops-src",
            minzoom: 13.0,
            layout: {
              visibility: initTransitVis,
              "icon-image": "stop-bus",
              "icon-size": ["interpolate", ["linear"], ["zoom"], 13.0, 0.74, 15.0, 0.94, 17, 1.12],
              // 길 양쪽 정류소처럼 겹치면 하나만 — 가까이 가면 둘 다 보인다
              "icon-allow-overlap": false,
              "icon-padding": 1,
            },
            paint: {
              "icon-opacity": ["interpolate", ["linear"], ["zoom"], 13.0, 0, 13.5, 1],
            },
          });
          map.addLayer({
            id: "stops-labels",
            type: "symbol",
            source: "stops-src",
            minzoom: 14.6,
            layout: {
              visibility: initTransitVis,
              "text-field": ["get", "name"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 14.6, 10, 17, 11.5],
              "text-offset": [0, 1.35],
              "text-anchor": "top",
              "text-padding": 3,
              "text-allow-overlap": false,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": "#0c4a6e",
              "text-halo-color": "#ffffff",
              "text-halo-width": 2.0,
            },
          });

          // ── 카테고리 장소 핀 (음식점·카페·병원·관공서·학교·마트: 3D 건물 위 고해상도 RGBA 심볼 핀) ──
          // 멀리서는 수백 개 핀이 지도를 덮는다. 장소는 하나도 빼지 않되 무게를 줌에 따라 나눈다.
          //   ~13.5  업종 색의 작은 점 — 밤 도시의 불빛처럼 상권의 밀도만 읽힌다
          //   13.5~  점에 얇은 흰 테
          //   13.2~  길잡이·생활 거점 핀 (겹치면 중요한 곳이 남는다)
          //   15~    나머지 핀과 이름. 자리가 없어 가려진 곳은 점으로 남는다
          map.addLayer({
            id: "places-dots",
            type: "circle",
            source: "places-src",
            paint: {
              "circle-color": ["get", "color"],
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 11.5, 1.7, 13.5, 2.6, 15, 3.6],
              "circle-opacity": ["interpolate", ["linear"], ["zoom"], 11.5, 0.7, 13.5, 0.9],
              "circle-stroke-color": "#ffffff",
              "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, 1.2],
            },
          });
          map.addLayer({
            id: "places-points",
            type: "symbol",
            source: "places-src",
            minzoom: 15,
            filter: ["==", ["get", "rank"], 2],
            layout: {
              "icon-image": ["coalesce", ["get", "iconKey"], "pin-default"],
              "icon-size": ["interpolate", ["linear"], ["zoom"], 15, 0.92, 17, 1.18],
              "icon-padding": 1,
              ...PLACE_PIN_TEXT,
            },
            paint: PLACE_PIN_TEXT_PAINT,
          });
          // 위 레이어가 먼저 자리를 잡는다 — 길잡이 핀이 음식점·카페 핀에 가리지 않는다
          map.addLayer({
            id: "places-points-key",
            type: "symbol",
            source: "places-src",
            minzoom: 13.2,
            filter: ["<", ["get", "rank"], 2],
            layout: {
              "icon-image": ["coalesce", ["get", "iconKey"], "pin-default"],
              "icon-size": ["interpolate", ["linear"], ["zoom"], 13.2, 0.8, 15, 0.98, 17, 1.18],
              "icon-padding": 1,
              "symbol-sort-key": ["get", "rank"],
              ...PLACE_PIN_TEXT,
            },
            paint: PLACE_PIN_TEXT_PAINT,
          });
          map.addLayer({
            id: "places-selected",
            type: "symbol",
            source: "places-selected-src",
            layout: {
              "icon-image": "pin-selected",
              "icon-size": ["interpolate", ["linear"], ["zoom"], 11.5, 1.15, 14.5, 1.32, 17, 1.48],
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
              "text-field": ["get", "name"],
              "text-size": 12,
              "text-offset": [0, 1.4],
              "text-anchor": "top",
              "text-font": ["Noto Sans Regular"],
              "text-optional": true,
            },
            paint: {
              "text-color": "#0f172a",
              "text-halo-color": "rgba(255,255,255,0.96)",
              "text-halo-width": 2.1,
            },
          });

          // ── 고속도로 CCTV & 돌발 사고 ──
          map.addLayer({
            id: "cctv-points",
            type: "circle",
            source: "cctv-src",
            paint: {
              "circle-color": "#0f172a",
              // 고속도로를 따라 55곳이 줄지어 있어 멀리서는 점 사슬처럼 보인다 — 작고 옅게 두었다가 다가가면 커진다
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 2.2, 13, 3.2, 14.5, 7.5, 16, 10.5],
              "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 11, 0.8, 13, 1, 14.5, 2.2],
              "circle-stroke-color": "#38bdf8",
              "circle-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0.55, 14, 1],
              "circle-stroke-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0.55, 14, 1],
            },
          });
          map.addLayer({
            id: "cctv-labels",
            type: "symbol",
            source: "cctv-src",
            minzoom: 14.2,
            layout: {
              "text-field": ["concat", "CCTV · ", ["get", "name"]],
              "text-size": ["interpolate", ["linear"], ["zoom"], 13, 9.5, 16, 11],
              "text-font": ["Noto Sans Regular"],
              "text-offset": [0, 1.4],
              "text-anchor": "top",
              "text-allow-overlap": false,
            },
            paint: {
              "text-color": "#f8fafc",
              "text-halo-color": "#0f172a",
              "text-halo-width": 2.0,
            },
          });

          map.addLayer({
            id: "incidents-points",
            type: "circle",
            source: "incidents-src",
            paint: {
              "circle-color": "#dc2626",
              "circle-radius": 11,
              "circle-stroke-width": 2.5,
              "circle-stroke-color": "#fef08a",
            },
          });
          map.addLayer({
            id: "incidents-labels",
            type: "symbol",
            source: "incidents-src",
            layout: {
              "text-field": "!",
              "text-size": 13,
              "text-font": ["Noto Sans Regular"],
              "text-allow-overlap": true,
            },
            paint: { "text-color": "#ffffff" },
          });

          // ── 수도권 1호선 역 노드 (군포·당정·안양·성균관대) ──
          map.addLayer({
            id: "line1-stations-dots",
            type: "circle",
            source: "line1-stations-src",
            layout: { visibility: initTransitVis },
            paint: {
              "circle-color": "#ffffff",
              "circle-radius": ["case", ["get", "isAnyang"], 7.5, 5],
              "circle-stroke-width": ["case", ["get", "isAnyang"], 3.5, 2.5],
              "circle-stroke-color": "#0052a4",
            },
          });
          map.addLayer({
            id: "line1-stations-labels",
            type: "symbol",
            source: "line1-stations-src",
            layout: {
              visibility: initTransitVis,
              "text-field": ["get", "name"],
              "text-size": ["case", ["get", "isAnyang"], 12, 10.5],
              "text-offset": [0, 1.35],
              "text-anchor": "top",
              "text-padding": 4,
              "symbol-sort-key": 0,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": "#003974",
              "text-halo-color": "rgba(255,255,255,0.96)",
              "text-halo-width": 2.2,
            },
          });

          // ── 수도권 4호선 역 노드 (금정·범계·평촌·인덕원) ──
          map.addLayer({
            id: "line4-stations-dots",
            type: "circle",
            source: "line4-stations-src",
            layout: { visibility: initTransitVis },
            paint: {
              "circle-color": "#ffffff",
              "circle-radius": ["case", ["get", "isAnyang"], 7.5, 5],
              "circle-stroke-width": ["case", ["get", "isAnyang"], 3.5, 2.5],
              "circle-stroke-color": "#00a5de",
            },
          });
          map.addLayer({
            id: "line4-stations-labels",
            type: "symbol",
            source: "line4-stations-src",
            layout: {
              visibility: initTransitVis,
              "text-field": ["get", "name"],
              "text-size": ["case", ["get", "isAnyang"], 12, 10.5],
              "text-offset": [0, 1.35],
              "text-anchor": "top",
              "text-padding": 4,
              "symbol-sort-key": 0,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": "#006d94",
              "text-halo-color": "rgba(255,255,255,0.96)",
              "text-halo-width": 2.2,
            },
          });

          // ── 미래 철도망 정차역 노드 · 이름표 (GTX-C · 인동선 · 월판선) ──
          const darkInitMood =
            resolveLightingMood(latestRef.current.lightingMood) === "night" ||
            resolveLightingMood(latestRef.current.lightingMood) === "twin";
          const labelHaloInit = darkInitMood ? "rgba(15, 23, 42, 0.94)" : "rgba(255, 255, 255, 0.96)";
          map.addLayer({
            id: "line4-underground-label",
            type: "symbol",
            source: "line4-track-src",
            filter: ["==", ["get", "underground"], true],
            minzoom: 13.4,
            layout: {
              visibility: initTransitVis,
              "symbol-placement": "line",
              "symbol-spacing": 520,
              "text-field": ["get", "depthLabel"],
              "text-font": ["Noto Sans Regular"],
              "text-size": 10.5,
            },
            paint: {
              "text-color": darkInitMood ? "#7dd3fc" : "#0369a1",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.0,
            },
          });
          map.addLayer({
            id: "future-rail-station-halo",
            type: "circle",
            source: "future-rail-stations-src",
            layout: { visibility: initFutureRailVis },
            paint: {
              "circle-color": ["get", "color"],
              "circle-radius": [
                "case",
                ["==", ["get", "selected"], 1],
                15,
                ["==", ["get", "inAnyang"], 1],
                11.5,
                8.5,
              ],
              "circle-opacity": ["case", ["==", ["get", "selected"], 1], 0.34, 0.2],
            },
          });
          map.addLayer({
            id: "future-rail-stations-dots",
            type: "circle",
            source: "future-rail-stations-src",
            layout: { visibility: initFutureRailVis },
            paint: {
              "circle-color": "#ffffff",
              "circle-radius": [
                "case",
                ["==", ["get", "selected"], 1],
                7.6,
                ["==", ["get", "inAnyang"], 1],
                6.2,
                4.8,
              ],
              "circle-stroke-width": [
                "case",
                ["==", ["get", "selected"], 1],
                3.6,
                ["==", ["get", "inAnyang"], 1],
                3.0,
                2.2,
              ],
              "circle-stroke-color": ["get", "color"],
            },
          });
          map.addLayer({
            id: "future-rail-stations-labels",
            type: "symbol",
            source: "future-rail-stations-src",
            layout: {
              visibility: initFutureRailVis,
              "text-field": ["get", "label"],
              "text-size": [
                "case",
                ["==", ["get", "selected"], 1],
                12.5,
                ["==", ["get", "inAnyang"], 1],
                11.2,
                10,
              ],
              "text-offset": [0, 1.3],
              "text-anchor": "top",
              "text-padding": 4,
              "text-font": ["Noto Sans Regular"],
              "symbol-sort-key": ["case", ["==", ["get", "inAnyang"], 1], 1, 2],
            },
            paint: {
              "text-color": darkInitMood ? "#f8fafc" : ["get", "color"],
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.2,
            },
          });
          map.addLayer({
            id: "future-rail-line-labels",
            type: "symbol",
            source: "future-rail-lines-src",
            minzoom: 13.0,
            layout: {
              visibility: initFutureRailVis,
              "symbol-placement": "line",
              "symbol-spacing": 520,
              "text-field": ["get", "depthLabel"],
              "text-font": ["Noto Sans Regular"],
              "text-size": 10.5,
            },
            paint: {
              "text-color": ["get", "color"],
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.0,
            },
          });

          // ── 안양시청 비전 3D 빛기둥 비콘 · 거점 마커 · 라벨 ──
          map.addLayer({
            id: "vision-beacons-3d",
            type: "fill-extrusion",
            source: "vision-beacons-src",
            layout: { visibility: initVisionVis },
            paint: {
              "fill-extrusion-color": ["get", "color"],
              "fill-extrusion-base": ["get", "base"],
              "fill-extrusion-height": ["get", "height"],
              "fill-extrusion-opacity": ["case", ["==", ["get", "selected"], 1], 0.78, 0.46],
              "fill-extrusion-vertical-gradient": true,
            },
          });
          map.addLayer({
            id: "vision-hubs-dots",
            type: "circle",
            source: "vision-hubs-src",
            layout: { visibility: initVisionVis },
            paint: {
              "circle-color": "#ffffff",
              "circle-radius": ["case", ["==", ["get", "selected"], 1], 8.2, 6.2],
              "circle-stroke-width": ["case", ["==", ["get", "selected"], 1], 3.8, 3.2],
              "circle-stroke-color": ["get", "color"],
            },
          });
          map.addLayer({
            id: "vision-hubs-labels",
            type: "symbol",
            source: "vision-hubs-src",
            minzoom: 11.4,
            layout: {
              visibility: initVisionVis,
              "text-field": ["get", "title"],
              "text-size": ["case", ["==", ["get", "selected"], 1], 12.6, 11.5],
              "text-offset": [0, 1.4],
              "text-anchor": "top",
              "text-padding": 6,
              "text-font": ["Noto Sans Regular"],
              "symbol-sort-key": ["case", ["==", ["get", "selected"], 1], 0, 1],
            },
            paint: {
              "text-color": darkInitMood ? "#f8fafc" : ["get", "labelColor"],
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.2,
            },
          });

          // ── 안양 특색 레이어 포인트·라벨 (인덕원 4중 링 · APAP · 안양9경 · 선도지구 · 생활리듬 · 안심귀갓길 · 수변) ──
          map.addLayer({
            id: "indeogwon-quad-label",
            type: "symbol",
            source: "indeogwon-quad-src",
            filter: ["==", ["get", "kind"], "center"],
            minzoom: 13.2,
            layout: {
              visibility: initQuadVis,
              "text-field": ["get", "name"],
              "text-size": 11.4,
              "text-offset": [0, -1.9],
              "text-anchor": "bottom",
              "text-padding": 5,
              "text-optional": true,
              "symbol-sort-key": 2,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#67e8f9" : "#0e7490",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.2,
            },
          });
          map.addLayer({
            id: "apap-artworks-dots",
            type: "circle",
            source: "apap-artworks-src",
            layout: { visibility: initApapVis },
            paint: {
              "circle-color": "#ffffff",
              "circle-radius": 5.5,
              "circle-stroke-width": 2.6,
              "circle-stroke-color": "#c026d3",
            },
          });
          map.addLayer({
            id: "apap-artworks-labels",
            type: "symbol",
            source: "apap-artworks-src",
            minzoom: 14.1,
            layout: {
              visibility: initApapVis,
              "text-field": ["get", "title"],
              "text-size": 10.6,
              "text-offset": [0, 1.15],
              "text-anchor": "top",
              "text-padding": 3,
              "symbol-sort-key": 3,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#f5d0fe" : "#86198f",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.0,
            },
          });
          const initAnyang9Vis = latestRef.current.activeLayers.anyang9 ? "visible" : "none";
          map.addLayer({
            id: "anyang9-dots",
            type: "circle",
            source: "anyang9-src",
            layout: { visibility: initAnyang9Vis },
            paint: {
              "circle-color": ["get", "color"],
              "circle-radius": 7,
              "circle-stroke-width": 2.4,
              "circle-stroke-color": "#ffffff",
            },
          });
          map.addLayer({
            id: "anyang9-labels",
            type: "symbol",
            source: "anyang9-src",
            minzoom: 12.0,
            layout: {
              visibility: initAnyang9Vis,
              "text-field": ["get", "shortName"],
              "text-size": 11.2,
              "text-offset": [0, 1.2],
              "text-anchor": "top",
              "text-padding": 4,
              "symbol-sort-key": 2,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#f8fafc" : "#1e293b",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.2,
            },
          });
          map.addLayer({
            id: "redev-districts-labels",
            type: "symbol",
            source: "redev-districts-src",
            filter: ["==", ["get", "kind"], "label"],
            minzoom: 12.6,
            layout: {
              visibility: initRedevVis,
              "text-field": ["get", "label"],
              "text-size": 11.5,
              "text-padding": 4,
              "symbol-sort-key": 2,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#fde68a" : "#92400e",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.4,
            },
          });
          map.addLayer({
            id: "life-rhythm-labels",
            type: "symbol",
            source: "life-rhythm-src",
            filter: ["==", ["get", "kind"], "label"],
            minzoom: 12.8,
            layout: {
              visibility: initLifeVis,
              "text-field": ["get", "name"],
              "text-size": 11.2,
              "text-padding": 5,
              "symbol-sort-key": 3,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#f8fafc" : "#0f172a",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.2,
            },
          });
          map.addLayer({
            id: "safe-home-center",
            type: "circle",
            source: "safe-home-src",
            filter: ["==", ["get", "kind"], "center"],
            layout: { visibility: initSafeVis },
            paint: {
              "circle-color": "#38bdf8",
              "circle-radius": 8,
              "circle-stroke-width": 2.6,
              "circle-stroke-color": "#ffffff",
            },
          });
          map.addLayer({
            id: "safe-home-center-label",
            type: "symbol",
            source: "safe-home-src",
            filter: ["==", ["get", "kind"], "center"],
            minzoom: 11.8,
            layout: {
              visibility: initSafeVis,
              "text-field": ["get", "name"],
              "text-size": 11.0,
              "text-offset": [0, 1.3],
              "text-anchor": "top",
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#e0f2fe" : "#0369a1",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.2,
            },
          });
          const initRiverPtsVis =
            latestRef.current.activeLayers.vision || initSv.riverSeason !== "auto"
              ? "visible"
              : "none";
          map.addLayer({
            id: "river-points-dots",
            type: "circle",
            source: "river-points-src",
            layout: { visibility: initRiverPtsVis },
            paint: {
              "circle-color": "#0ea5e9",
              "circle-radius": 5.5,
              "circle-stroke-width": 2,
              "circle-stroke-color": "#ffffff",
            },
          });
          map.addLayer({
            id: "river-points-labels",
            type: "symbol",
            source: "river-points-src",
            minzoom: 13.2,
            layout: {
              visibility: initRiverPtsVis,
              "text-field": ["get", "name"],
              "text-size": 10.6,
              "text-offset": [0, 1.15],
              "text-anchor": "top",
              "text-padding": 4,
              "symbol-sort-key": 3,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#bae6fd" : "#075985",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.0,
            },
          });
          map.addLayer({
            id: "winter-safety-snowbox",
            type: "circle",
            source: "winter-safety-src",
            filter: ["==", ["get", "kind"], "snowbox"],
            minzoom: 12.8,
            layout: { visibility: initWinterSafetyVis },
            paint: {
              "circle-color": "#f97316",
              "circle-radius": 4.5,
              "circle-stroke-width": 1.8,
              "circle-stroke-color": "#ffffff",
            },
          });
          map.addLayer({
            id: "winter-safety-points",
            type: "circle",
            source: "winter-safety-src",
            filter: ["==", ["get", "kind"], "hotspot"],
            layout: { visibility: initWinterSafetyVis },
            paint: {
              "circle-color": "#0284c7",
              "circle-radius": 6.8,
              "circle-stroke-width": 2.4,
              "circle-stroke-color": "#fde047",
            },
          });
          map.addLayer({
            id: "winter-safety-labels",
            type: "symbol",
            source: "winter-safety-src",
            filter: ["==", ["get", "kind"], "hotspot"],
            minzoom: 12.2,
            layout: {
              visibility: initWinterSafetyVis,
              "text-field": ["concat", "❄️ 결빙주의 · ", ["get", "name"]],
              "text-size": 10.8,
              "text-offset": [0, 1.25],
              "text-anchor": "top",
              "text-padding": 4,
              "symbol-sort-key": 1,
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#fde68a" : "#92400e",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.2,
            },
          });

          // ── 안양 4대 산 · 2대 호수 등산·산책로 거점 마커 · 이름표 ──
          map.addLayer({
            id: "trails-anchors-halo",
            type: "circle",
            source: "trails-anchors-src",
            layout: { visibility: initTrailsVis },
            paint: {
              "circle-color": ["get", "color"],
              "circle-radius": ["case", ["==", ["get", "selected"], 1], 14, 10],
              "circle-opacity": ["case", ["==", ["get", "selected"], 1], 0.34, 0.2],
            },
          });
          map.addLayer({
            id: "trails-anchors-dots",
            type: "circle",
            source: "trails-anchors-src",
            layout: { visibility: initTrailsVis },
            paint: {
              "circle-color": ["get", "color"],
              "circle-radius": ["case", ["==", ["get", "selected"], 1], 6.8, 5.2],
              "circle-stroke-width": 2.2,
              "circle-stroke-color": "#ffffff",
            },
          });
          map.addLayer({
            id: "trails-anchors-labels",
            type: "symbol",
            source: "trails-anchors-src",
            layout: {
              visibility: initTrailsVis,
              "text-field": ["get", "name"],
              "text-size": ["case", ["==", ["get", "selected"], 1], 12.2, 10.8],
              "text-offset": [0, 1.2],
              "text-anchor": "top",
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#ecfdf5" : "#065f46",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.2,
            },
          });

          // ── 공공데이터 3D 입체 기둥·비콘 (충전 타워 · 의료 비콘 · 도서관/쉼터 타워) ──
          map.addLayer({
            id: "data-pillars-3d",
            type: "fill-extrusion",
            source: "data-pillars-3d-src",
            minzoom: 12.2,
            paint: {
              "fill-extrusion-color": ["get", "color"],
              "fill-extrusion-base": ["get", "base"],
              "fill-extrusion-height": ["get", "height"],
              "fill-extrusion-vertical-gradient": true,
              "fill-extrusion-opacity": 0.94,
            },
          });

          // ── 추적 중인 버스 노선 경로 진행 방향 화살표 ──
          map.addLayer({
            id: "tracked-route-arrows",
            type: "symbol",
            source: "tracked-route-src",
            layout: {
              "symbol-placement": "line",
              "symbol-spacing": 112,
              "icon-image": "route-dir-arrow",
              "icon-size": ["interpolate", ["linear"], ["zoom"], 11.5, 0.52, 15, 0.72],
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
              "icon-rotation-alignment": "map",
              "icon-pitch-alignment": "map",
            },
            paint: {
              "icon-opacity": 0.76,
            },
          });

          // ── 실시간 3D 입체 버스 · 8량 편성 1호선 전동차 ──
          map.addLayer({
            id: "vehicles-3d",
            type: "fill-extrusion",
            source: "vehicles-3d-src",
            paint: {
              "fill-extrusion-color": ["get", "color"],
              "fill-extrusion-base": ["get", "base"],
              "fill-extrusion-height": ["get", "height"],
              "fill-extrusion-vertical-gradient": true,
              "fill-extrusion-opacity": 1.0,
            },
          });
          // ── 2단계: 진정한 음수 깊이(-z) WebGL2 3D 지하 공간 (터널·역사 캐번·수직 환승 코어·3D 지하 열차) ──
          if (!map.getLayer("underground-webgl-3d")) {
            const ugLayer = new UndergroundWebGLLayer();
            undergroundWebglRef.current = ugLayer;
            map.addLayer(ugLayer);
          }
          // 초원거리(z < 11.8)에서만 색 점으로 보조 표시하고, 도시·동네 줌(z >= 11.8)에서는 3D 버스 모델링을 가리지 않는다
          map.addLayer({
            id: "vehicles-dots",
            type: "circle",
            source: "vehicles-labels-src",
            maxzoom: 11.8,
            paint: {
              "circle-color": ["coalesce", ["get", "bg"], "#1c7ed6"],
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 10.5, 3.2, 11.6, 4.0],
              "circle-stroke-width": 1.5,
              "circle-stroke-color": "#ffffff",
              "circle-opacity": ["interpolate", ["linear"], ["zoom"], 11.2, 0.9, 11.8, 0],
              "circle-stroke-opacity": ["interpolate", ["linear"], ["zoom"], 11.2, 0.9, 11.8, 0],
            },
          });
          map.addLayer({
            id: "vehicles-labels",
            type: "symbol",
            source: "vehicles-labels-src",
            layout: {
              "text-field": ["get", "label"],
              "text-font": ["Noto Sans Regular"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 12, 11, 14.5, 12.5],
              "text-offset": [0, -2.5],
              "text-anchor": "bottom",
              "text-padding": 2,
              "text-allow-overlap": false,
            },
            paint: {
              "text-color": "#ffffff",
              "text-halo-color": ["coalesce", ["get", "bg"], "#1e293b"],
              "text-halo-width": 2.4,
            },
          });
          map.addLayer({
            id: "vehicles-underground-labels",
            type: "symbol",
            source: "vehicles-underground-labels-src",
            layout: {
              "text-field": ["get", "label"],
              "text-font": ["Noto Sans Regular"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10.2, 14.5, 11.6],
              "text-offset": [0, -1.6],
              "text-anchor": "bottom",
              "text-padding": 2,
              "text-allow-overlap": false,
            },
            paint: {
              "text-color": "#e0f2fe",
              "text-halo-color": "rgba(15, 23, 42, 0.88)",
              "text-halo-width": 2.2,
              "text-opacity": 0.85,
            },
          });
          map.addLayer({
            id: "line4-portal-label",
            type: "symbol",
            source: "line4-portal-3d-src",
            filter: ["==", ["get", "kind"], "portal-label"],
            minzoom: 13.8,
            layout: {
              visibility: initTransitVis,
              "text-field": ["get", "name"],
              "text-size": 10.5,
              "text-offset": [0, 1.4],
              "text-anchor": "top",
              "text-font": ["Noto Sans Regular"],
            },
            paint: {
              "text-color": darkInitMood ? "#7dd3fc" : "#0369a1",
              "text-halo-color": labelHaloInit,
              "text-halo-width": 2.0,
            },
          });

          // ── 안양시 관내 상공 실시간 항공기 (비행운 항적 · 지면 그림자 · 고도 입체 아이콘 · 편명/고도 라벨) ──
          map.addLayer({
            id: "aircraft-trail",
            type: "line",
            source: "aircraft-trail-src",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: {
              "line-color": [
                "case",
                ["==", ["get", "segKind"], "future"],
                "#38bdf8",
                "#e0f2fe",
              ],
              "line-width": [
                "case",
                ["==", ["get", "segKind"], "future"],
                1.6,
                ["interpolate", ["linear"], ["zoom"], 11, 2.2, 15, 3.6],
              ],
              "line-opacity": [
                "case",
                ["==", ["get", "segKind"], "future"],
                0.42,
                0.72,
              ],
              "line-dasharray": [2.2, 2.0],
            },
          });
          map.addLayer({
            id: "aircraft-shadow",
            type: "symbol",
            source: "aircraft-shadow-src",
            layout: {
              "icon-image": "aircraft-shadow",
              "icon-size": ["interpolate", ["linear"], ["zoom"], 10.5, 0.52, 14.5, 0.85],
              "icon-rotate": ["get", "heading"],
              "icon-rotation-alignment": "map",
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
            },
            paint: {
              "icon-opacity": 0.58,
            },
          });
          map.addLayer({
            id: "aircraft-icons",
            type: "symbol",
            source: "aircraft-icon-src",
            layout: {
              "icon-image": "aircraft-jet",
              "icon-size": ["interpolate", ["linear"], ["zoom"], 10.5, 0.72, 14.5, 1.1],
              "icon-rotate": ["get", "heading"],
              "icon-rotation-alignment": "map",
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
              "text-field": ["get", "label"],
              "text-font": ["Noto Sans Regular"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 11, 10, 14.5, 11.5],
              "text-offset": [0, 1.65],
              "text-anchor": "top",
              "text-allow-overlap": true,
              "text-optional": true,
            },
            paint: {
              "text-color": "#f0f9ff",
              "text-halo-color": "#0c4a6e",
              "text-halo-width": 2.2,
            },
          });

          // ── 통합 클릭·호버 우선순위 레이어 (1순위: 항공기·장소·라벨·차량·공공핀 → 2순위: 3D 건물·행정동) ──
          // 음식점·카페 등 장소 핀이나 이름표를 클릭할 때 뒤쪽 3D 건물이 먼저 잡히지 않도록
          // 1순위 인터랙티브 피처를 여유 있는 터치 반경으로 먼저 검사한 뒤, 없을 때만 3D 건물을 판정한다.
          const priorityLayers = [
            "aircraft-icons",
            "places-selected",
            "places-points-key",
            "places-points",
            "places-dots",
            "libraries-points",
            "libraries-labels",
            "medical-open-points",
            "medical-open-labels",
            "vehicles-3d",
            "vehicles-dots",
            "vehicles-labels",
            "vehicles-underground-3d",
            "vehicles-underground-labels",
            "line1-stations-dots",
            "line1-stations-labels",
            "line4-stations-dots",
            "line4-stations-labels",
            "future-rail-stations-dots",
            "future-rail-stations-labels",
            "vision-hubs-dots",
            "vision-hubs-labels",
            "vision-beacons-3d",
            "anyang9-dots",
            "anyang9-labels",
            "apap-artworks-dots",
            "apap-artworks-labels",
            "redev-districts-labels",
            "life-rhythm-labels",
            "safe-home-center",
            "safe-home-center-label",
            "winter-safety-points",
            "winter-safety-labels",
            "winter-safety-snowbox",
            "river-points-dots",
            "river-points-labels",
            "trails-anchors-dots",
            "trails-anchors-labels",
            "incidents-points",
            "incidents-labels",
            "cctv-points",
            "cctv-labels",
            "stops-points",
            "stops-dots",
            "stops-labels",
            "data-pillars-3d",
            "ev-points",
            "ev-clusters",
            "shelters-points",
            "shelters-labels",
            "currency-points",
            "currency-clusters",
            "factories-points",
            "factories-clusters",
            "future-rail-line",
            "trails-line",
            "safe-home-line",
            "winter-safety-line",
            "redev-districts-fill",
          ];
          const priorityRank = new Map<string, number>(
            priorityLayers.map((id, idx) => [id, idx]),
          );
          const buildingLayers = [
            "anyang-overture-buildings-3d",
            "anyang-buildings-3d",
            "dong-3d-prism",
          ];

          const isOutsideAnyangBuilding = (
            f: maplibregl.MapGeoJSONFeature,
            fallbackLngLat?: { lat: number; lng: number },
          ): boolean => {
            if (f.layer.id !== "anyang-buildings-3d") return false;
            // 기본 상태에서는 anyang-buildings-3d 가 안양 경계 외부 건물만 표시한다
            if (!overtureFallbackActive) return true;
            const geom = f.geometry;
            const ring =
              geom.type === "Polygon"
                ? geom.coordinates[0]
                : geom.type === "MultiPolygon"
                  ? geom.coordinates[0]?.[0]
                  : undefined;
            if (ring && ring.length > 0) {
              let sumLng = 0;
              let sumLat = 0;
              for (const [lng, lat] of ring) {
                sumLng += lng;
                sumLat += lat;
              }
              return !isInsideAnyang(sumLat / ring.length, sumLng / ring.length);
            }
            return fallbackLngLat ? !isInsideAnyang(fallbackLngLat.lat, fallbackLngLat.lng) : true;
          };

          const pickTopFeature = (
            pt: { x: number; y: number },
            padPx: number,
            ignoreOutsideBuildings = false,
            lngLat?: { lat: number; lng: number },
          ): maplibregl.MapGeoJSONFeature | undefined => {
            if (!map) return undefined;
            const activePri = priorityLayers.filter((id) => map!.getLayer(id));
            const sortPriHits = (hits: maplibregl.MapGeoJSONFeature[]) => {
              if (hits.length <= 1) return hits[0];
              const distSq = (f: maplibregl.MapGeoJSONFeature) => {
                if (f.geometry.type === "Point") {
                  const [lng, lat] = f.geometry.coordinates as [number, number];
                  const proj = map!.project([lng, lat]);
                  return (proj.x - pt.x) ** 2 + (proj.y - pt.y) ** 2;
                }
                return 0;
              };
              hits.sort((a, b) => {
                const ra = priorityRank.get(a.layer.id) ?? 999;
                const rb = priorityRank.get(b.layer.id) ?? 999;
                const da = distSq(a);
                const db = distSq(b);
                if (Math.abs(da - db) > 36) return da - db;
                return ra - rb;
              });
              return hits[0];
            };

            if (activePri.length > 0) {
              // 1A: 정확한 클릭/터치 좌표 위 1순위 피처 (버스 번호판·장소 이름표·핀) 최우선
              const exactHits = map.queryRenderedFeatures([pt.x, pt.y], { layers: activePri });
              if (exactHits.length > 0) return sortPriHits(exactHits);

              // 1B: 손가락 터치 오차를 보완하는 여유 반경 내 가장 가까운 1순위 피처
              if (padPx > 0) {
                const bbox: [maplibregl.PointLike, maplibregl.PointLike] = [
                  [pt.x - padPx, pt.y - padPx],
                  [pt.x + padPx, pt.y + padPx],
                ];
                const nearHits = map.queryRenderedFeatures(bbox, { layers: activePri });
                if (nearHits.length > 0) return sortPriHits(nearHits);
              }
            }

            // 2순위: 장소·핀·차량이 전혀 없을 때만 3D 건물·행정동 선택
            const activeBld = buildingLayers.filter((id) => map!.getLayer(id));
            if (activeBld.length === 0) return undefined;
            const bldHits = map.queryRenderedFeatures([pt.x, pt.y], { layers: activeBld });
            if (ignoreOutsideBuildings) {
              return bldHits.find((f) => !isOutsideAnyangBuilding(f, lngLat));
            }
            return bldHits[0];
          };

          const finePointer =
            typeof window !== "undefined" && window.matchMedia?.("(pointer: fine)").matches;
          let lastHoverId: string | number | null = null;
          let lastHoverCheck = 0;

          map.on("mouseout", () => {
            setHoverTip(null);
            if (lastHoverId !== null) {
              lastHoverId = null;
              (map?.getSource("hover-building-src") as GeoJSONSource | undefined)?.setData(
                emptyFC(),
              );
            }
          });
          map.on("movestart", () => setHoverTip(null));

          map.on("mousemove", (e) => {
            if (!map) return;
            const nowMs = performance.now();
            if (nowMs - lastHoverCheck < 50) return;
            lastHoverCheck = nowMs;

            const top = pickTopFeature(e.point, 8, true, e.lngLat);
            map.getCanvas().style.cursor = top ? "pointer" : "";

            if (!finePointer) return;
            const hoverSrc = map.getSource("hover-building-src") as GeoJSONSource | undefined;
            if (
              hoverSrc &&
              top &&
              (top.layer.id === "anyang-overture-buildings-3d" ||
                top.layer.id === "anyang-buildings-3d") &&
              (top.geometry.type === "Polygon" || top.geometry.type === "MultiPolygon")
            ) {
              const fid =
                `${top.layer.id}:${top.id ?? `${e.lngLat.lat.toFixed(4)},${e.lngLat.lng.toFixed(4)}`}`;
              if (fid !== lastHoverId) {
                lastHoverId = fid;
                const propsObj = (top.properties ?? {}) as Record<string, unknown>;
                const h = Number(propsObj.h ?? propsObj.render_height ?? propsObj.height);
                const minH = Number(
                  propsObj.mh ?? propsObj.render_min_height ?? propsObj.min_height,
                );
                hoverSrc.setData({
                  type: "FeatureCollection",
                  features: [
                    {
                      type: "Feature",
                      properties: {
                        height: (Number.isFinite(h) && h > 0 ? h : 10) + 0.4,
                        minHeight: Number.isFinite(minH) && minH >= 0 ? minH : 0,
                      },
                      geometry: top.geometry,
                    },
                  ],
                });
              }
            } else if (hoverSrc && lastHoverId !== null) {
              lastHoverId = null;
              hoverSrc.setData(emptyFC());
            }

            // 데스크톱 즉각 호버 프리뷰 툴팁 (클릭 전에 핵심 수치를 바로 파악)
            if (!top) {
              setHoverTip(null);
              return;
            }
            const lid = LAYER_ALIAS[top.layer.id] ?? top.layer.id;
            const propsObj = (top.properties ?? {}) as Record<string, unknown>;
            const x = e.point.x;
            const y = e.point.y;
            if (lid === "data-pillars-3d") {
              setHoverTip({
                x,
                y,
                title: String(propsObj.name ?? ""),
                subtitle: propsObj.subtitle ? String(propsObj.subtitle) : undefined,
                accent: typeof propsObj.accent === "string" ? propsObj.accent : undefined,
              });
            } else if (lid === "aircraft-icons") {
              const airline = String(propsObj.airline ?? "");
              const cs = String(propsObj.callsign ?? "");
              const altM = Number(propsObj.altM ?? 0);
              const spd = Number(propsObj.speedKmh ?? 0);
              const inCity = Boolean(propsObj.inAnyang);
              setHoverTip({
                x,
                y,
                title: `✈ ${airline ? `${airline} ` : ""}${cs}`,
                subtitle: `${inCity ? "안양 상공 통과 중" : "안양 상공 진입 항로"} · 고도 ${altM.toLocaleString("ko-KR")}m · ${spd}km/h`,
                accent: "#0284c7",
              });
            } else if (
              lid === "vehicles-3d" ||
              lid === "vehicles-labels" ||
              lid === "vehicles-underground-3d" ||
              lid === "vehicles-underground-labels"
            ) {
              if (propsObj.kind === "bus") {
                const nodeName = typeof propsObj.nodeName === "string" ? propsObj.nodeName : "";
                const rawHeading = Number(propsObj.heading);
                const dirText = Number.isFinite(rawHeading)
                  ? ` · ${headingToKoreanDir(rawHeading)} 진행`
                  : "";
                setHoverTip({
                  x,
                  y,
                  title: `${String(propsObj.routeName ?? "")}번 버스${dirText}`,
                  subtitle: `${nodeName ? `${nodeName} 부근 · ` : ""}클릭해 노선 경로 보기`,
                  accent: "#0284c7",
                });
              } else if (propsObj.kind === "subway") {
                const lineName = String(propsObj.lineName ?? "1호선");
                const isUnder = Boolean(propsObj.underground);
                const tType =
                  typeof propsObj.trainType === "string" && propsObj.trainType !== "일반"
                    ? ` ${propsObj.trainType}`
                    : "";
                const dest =
                  typeof propsObj.destination === "string" && propsObj.destination
                    ? ` · ${propsObj.destination.endsWith("행") ? propsObj.destination : `${propsObj.destination}행`}`
                    : "";
                const stLabel =
                  typeof propsObj.statusLabel === "string" && propsObj.statusLabel
                    ? `${propsObj.statusLabel} · `
                    : "";
                const stationTarget = lineName === "4호선" ? "범계역" : "안양역";
                setHoverTip({
                  x,
                  y,
                  title: `${lineName}${isUnder ? " (지하)" : ""}${tType} ${propsObj.direction === "up" ? "상행" : "하행"}${dest}`,
                  subtitle: `${stLabel}클릭해 ${stationTarget} 실시간 도착 확인`,
                  accent: tType ? "#e11d48" : lineName === "4호선" ? "#00a5de" : "#0052a4",
                });
              }
            } else if (lid === "stops-points" || lid === "stops-dots" || lid === "stops-labels") {
              setHoverTip({
                x,
                y,
                title: String(propsObj.name ?? "버스 정류소"),
                subtitle: "클릭해 경유 노선·도착 정보 보기",
                accent: "#0284c7",
              });
            } else if (
              lid === "line1-stations-dots" ||
              lid === "line1-stations-labels" ||
              lid === "line4-stations-dots" ||
              lid === "line4-stations-labels"
            ) {
              const isLine4 = lid.startsWith("line4-") || propsObj.lineName === "4호선";
              setHoverTip({
                x,
                y,
                title: String(propsObj.name ?? "전철역"),
                subtitle: `${isLine4 ? "4호선(과천선)" : "1호선(경부선)"} · 클릭해 역 정보 보기`,
                accent: isLine4 ? "#00a5de" : "#0052a4",
              });
            } else if (lid === "bus-routes-line") {
              setHoverTip({
                x,
                y,
                title: `${String(propsObj.routeName ?? "")}번 버스`,
                subtitle: "클릭해 이 노선 경로 강조",
                accent: String(propsObj.color ?? "#1c7ed6"),
              });
            } else if (
              lid === "places-points" ||
              lid === "libraries-points" ||
              lid === "libraries-labels" ||
              lid === "shelters-points" ||
              lid === "shelters-labels" ||
              lid === "medical-open-points" ||
              lid === "medical-open-labels" ||
              lid === "currency-points" ||
              lid === "factories-points"
            ) {
              setHoverTip({
                x,
                y,
                title: String(propsObj.name ?? ""),
                subtitle: "클릭해 상세 정보 보기",
                accent: typeof propsObj.color === "string" ? propsObj.color : "#0284c7",
              });
            } else if (lid === "ev-points") {
              const av = Number(propsObj.available ?? 0);
              setHoverTip({
                x,
                y,
                title: String(propsObj.name ?? "전기차 충전소"),
                subtitle: av > 0 ? `지금 충전 가능 ${av}기` : "현재 전부 사용 중",
                accent: av > 0 ? "#0891b2" : "#64748b",
              });
            } else if (lid === "cctv-points" || lid === "cctv-labels") {
              const road = typeof propsObj.road === "string" && propsObj.road ? `${propsObj.road} · ` : "";
              setHoverTip({
                x,
                y,
                title: `${String(propsObj.name ?? "도로")} CCTV`,
                subtitle: `${road}클릭해 실시간 도로 영상 보기`,
                accent: "#0891b2",
              });
            } else if (
              lid === "future-rail-stations-dots" ||
              lid === "future-rail-stations-labels"
            ) {
              setHoverTip({
                x,
                y,
                title: String(propsObj.label ?? propsObj.name ?? "미래 철도역"),
                subtitle: `${String(propsObj.badge ?? "미래철도")} · 클릭해 개통·환승 정보 보기`,
                accent: typeof propsObj.color === "string" ? propsObj.color : "#8b5cf6",
              });
            } else if (lid === "future-rail-line") {
              const line = FUTURE_RAIL_LINE_MAP[propsObj.id as FutureRailLineId];
              setHoverTip({
                x,
                y,
                title: line ? line.name : String(propsObj.name ?? "미래 철도 노선"),
                subtitle: line ? `${line.status} · ${line.targetOpen}` : "클릭해 노선 상세 보기",
                accent: typeof propsObj.color === "string" ? propsObj.color : "#8b5cf6",
              });
            } else if (
              lid === "vision-hubs-dots" ||
              lid === "vision-hubs-labels" ||
              lid === "vision-beacons-3d"
            ) {
              const hub = getAnyangVisionHubById(String(propsObj.id ?? ""));
              setHoverTip({
                x,
                y,
                title: hub ? hub.title : String(propsObj.fullTitle ?? propsObj.title ?? "안양 비전 거점"),
                subtitle: hub ? `${hub.tagline} · 클릭해 핵심사업 보기` : "클릭해 안양 비전 상세 보기",
                accent: hub ? hub.color : "#0d9488",
              });
            } else if (lid === "anyang9-dots" || lid === "anyang9-labels") {
              const v = ANYANG_9_VIEWS.find((it) => it.id === propsObj.id);
              setHoverTip({
                x,
                y,
                title: v ? `안양9경 · ${v.name}` : String(propsObj.name ?? "안양9경"),
                subtitle: v ? `${v.dong} · 클릭해 상세 보기` : undefined,
                accent: v?.color ?? "#d946ef",
              });
            } else if (lid === "apap-artworks-dots" || lid === "apap-artworks-labels") {
              const a = APAP_ARTWORKS.find((it) => it.id === propsObj.id);
              setHoverTip({
                x,
                y,
                title: a ? a.title : String(propsObj.title ?? "APAP 작품"),
                subtitle: a ? `${a.artist} · ${a.edition}` : undefined,
                accent: "#c026d3",
              });
            } else if (lid === "redev-districts-labels" || lid === "redev-districts-fill") {
              const d = PYEONGCHON_REDEV_DISTRICTS.find((it) => it.id === propsObj.id);
              setHoverTip({
                x,
                y,
                title: d ? d.name : String(propsObj.name ?? "선도지구"),
                subtitle: d ? `${d.complexes} · 최고 ${d.maxFloors}층` : undefined,
                accent: d?.color ?? "#f59e0b",
              });
            } else if (lid === "life-rhythm-labels") {
              const z = ANYANG_LIFE_ZONES.find((it) => it.id === propsObj.id);
              setHoverTip({
                x,
                y,
                title: z ? z.name : String(propsObj.name ?? "생활 리듬 구역"),
                subtitle: z ? z.peakHours : undefined,
                accent: z?.color ?? "#0ea5e9",
              });
            } else if (lid === "safe-home-center" || lid === "safe-home-center-label") {
              setHoverTip({
                x,
                y,
                title: SMART_CITY_CENTER.name,
                subtitle: `${SMART_CITY_CENTER.dong} · 24시간 통합 관제`,
                accent: "#38bdf8",
              });
            } else if (lid === "safe-home-line") {
              const r = ANYANG_SAFE_HOME_ROUTES.find((it) => it.id === propsObj.id);
              setHoverTip({
                x,
                y,
                title: r ? r.name : String(propsObj.name ?? "안심귀갓길"),
                subtitle: r ? r.dong : undefined,
                accent: "#eab308",
              });
            } else if (lid === "river-points-dots" || lid === "river-points-labels") {
              const rv = ANYANG_RIVER_POINTS.find((it) => it.id === propsObj.id);
              setHoverTip({
                x,
                y,
                title: rv ? rv.name : String(propsObj.name ?? "수변 지점"),
                subtitle: rv ? `${rv.stream} · 클릭해 안내 보기` : undefined,
                accent: "#0ea5e9",
              });
            } else if (
              lid === "winter-safety-points" ||
              lid === "winter-safety-labels" ||
              lid === "winter-safety-line"
            ) {
              const spot = ANYANG_ICY_HOTSPOTS.find((it) => it.id === propsObj.id);
              setHoverTip({
                x,
                y,
                title: spot ? `❄️ 결빙주의 · ${spot.name}` : String(propsObj.name ?? "결빙 취약구간"),
                subtitle: spot
                  ? `${spot.riskType} · 클릭해 결빙 정보·${spot.cctvName} CCTV 보기`
                  : "클릭해 결빙 위험 요인·노면 CCTV 보기",
                accent: "#f59e0b",
              });
            } else if (lid === "winter-safety-snowbox") {
              setHoverTip({
                x,
                y,
                title: String(propsObj.name ?? "제설함"),
                subtitle: "염화칼슘 제설함 · 클릭해 인근 결빙구간·노면 CCTV 보기",
                accent: "#f97316",
              });
            } else if (
              lid === "trails-anchors-dots" ||
              lid === "trails-anchors-labels" ||
              lid === "trails-line"
            ) {
              const trail = getAnyangTrailById(String(propsObj.id ?? ""));
              setHoverTip({
                x,
                y,
                title: trail ? trail.name : String(propsObj.name ?? "안양 등산·산책로"),
                subtitle: trail
                  ? `${trail.distanceKm}km · 최고 ${trail.summitEleM}m · 클릭해 고도 단면 보기`
                  : "클릭해 코스 상세 보기",
                accent: typeof propsObj.color === "string" ? propsObj.color : "#16a34a",
              });
            } else if (lid === "incidents-points" || lid === "incidents-labels") {
              setHoverTip({
                x,
                y,
                title: String(propsObj.type ?? "도로 돌발상황"),
                subtitle: "클릭해 상세 안내 확인",
                accent: "#e11d48",
              });
            } else if (lid === "anyang-overture-buildings-3d" || lid === "anyang-buildings-3d") {
              const rawH = Number(propsObj.h ?? propsObj.render_height ?? propsObj.height);
              const hM = Number.isFinite(rawH) && rawH > 0 ? Math.round(rawH) : 10;
              const rawF = Number(propsObj.f);
              const floors =
                Number.isFinite(rawF) && rawF > 0 ? Math.round(rawF) : Math.max(1, Math.round(hM / 3.1));
              const catCode = typeof propsObj.c === "string" ? (propsObj.c as BuildingCatCode) : null;
              const catLabel = catCode && catCode in BUILDING_CAT_LABEL ? BUILDING_CAT_LABEL[catCode] : null;
              const overtureName = typeof propsObj.n === "string" && propsObj.n ? propsObj.n : null;
              const bName =
                overtureName ??
                (typeof propsObj["name:ko"] === "string"
                  ? propsObj["name:ko"]
                  : typeof propsObj.name === "string"
                    ? propsObj.name
                    : `${dongFor(e.lngLat.lat, e.lngLat.lng) ?? "안양시"} ${catLabel ?? "건물"}`);
              setHoverTip({
                x,
                y,
                title: bName,
                subtitle: `${catLabel ? `${catLabel} · ` : ""}약 ${floors}층 (${hM}m) · 클릭해 상세 조회`,
                accent: "#0284c7",
              });
            } else if (lid === "dong-3d-prism") {
              const dName = String(propsObj.name ?? "");
              const dVal = Number(propsObj.value ?? 0);
              const meta = DONG_METRIC_META[latestRef.current.dong3dMetric];
              setHoverTip({
                x,
                y,
                title: dName,
                subtitle: `${meta.label} ${dVal.toLocaleString("ko-KR")}${meta.unit}`,
                accent: "#0284c7",
              });
            } else {
              setHoverTip(null);
            }
          });

          map.on("click", (e) => {
            if (!map) return;
            setHoverTip(null);
            const p = latestRef.current;
            // 터치·클릭 모두 장소 핀·이름표를 정확히 잡도록 12px 여유 반경으로 1순위 피처를 먼저 판정한다
            const top = pickTopFeature(e.point, 12);
            if (!top) {
              // 빈 지도를 터치/클릭하면 버스 노선 경로 표시를 즉시 해제한다
              p.onClearTrack?.();
              return;
            }

            const lid = LAYER_ALIAS[top.layer.id] ?? top.layer.id;
            const propsObj = (top.properties ?? {}) as Record<string, unknown>;

            if (lid === "aircraft-icons") {
              p.onClearTrack?.();
              const found = (p.aircraft ?? []).find((a) => a.icao === propsObj.icao);
              if (found) p.onSelectAircraft?.(found);
              return;
            }

            if (
              lid === "vehicles-3d" ||
              lid === "vehicles-labels" ||
              lid === "vehicles-underground-3d" ||
              lid === "vehicles-underground-labels"
            ) {
              if (propsObj.kind === "bus" && typeof propsObj.routeId === "string") {
                p.onSelectBus?.(propsObj.routeId, String(propsObj.routeName ?? ""));
              } else if (propsObj.kind === "subway") {
                p.onClearTrack?.();
                const lineName = String(propsObj.lineName ?? "1호선");
                p.onSelectSubway?.(lineName === "4호선" ? "범계" : "안양");
              }
              return;
            }

            if (lid === "bus-routes-line") {
              if (typeof propsObj.routeId === "string") {
                p.onSelectBus?.(propsObj.routeId, String(propsObj.routeName ?? ""));
              }
              return;
            }

            // 버스 이외의 다른 곳을 누르면 표시 중인 버스 노선 경로를 자동으로 닫는다
            p.onClearTrack?.();

            if (lid === "places-points") {
              const found = p.places.find((x) => x.id === propsObj.id);
              if (found) p.onSelectPlace(found);
              return;
            }
            if (lid === "libraries-points" || lid === "libraries-labels") {
              const found = p.libraries.find((x) => x.id === propsObj.id);
              if (found) p.onSelectLibrary?.(found);
              return;
            }
            if (lid === "medical-open-points" || lid === "medical-open-labels") {
              const found = p.medicalOpen.find((x) => x.id === propsObj.id);
              if (found) p.onSelectMedical?.(found);
              return;
            }
            if (
              lid === "line1-stations-dots" ||
              lid === "line1-stations-labels" ||
              lid === "line4-stations-dots" ||
              lid === "line4-stations-labels"
            ) {
              p.onSelectSubway?.(String(propsObj.query ?? "안양"));
              return;
            }
            if (lid === "future-rail-stations-dots" || lid === "future-rail-stations-labels") {
              const st = getFutureRailStationById(String(propsObj.id ?? ""));
              if (st) p.onSelectFutureRailStation?.(st);
              return;
            }
            if (lid === "future-rail-line") {
              const id = String(propsObj.id ?? "") as FutureRailLineId;
              if (id in FUTURE_RAIL_LINE_MAP) p.onSelectFutureRailLine?.(id);
              return;
            }
            if (
              lid === "vision-hubs-dots" ||
              lid === "vision-hubs-labels" ||
              lid === "vision-beacons-3d"
            ) {
              const hub = getAnyangVisionHubById(String(propsObj.id ?? ""));
              if (hub) p.onSelectVisionHub?.(hub);
              return;
            }
            if (lid === "anyang9-dots" || lid === "anyang9-labels") {
              const v = ANYANG_9_VIEWS.find((it) => it.id === propsObj.id);
              if (v) p.onSelectSpecial?.({ kind: "anyang9", item: v });
              return;
            }
            if (lid === "apap-artworks-dots" || lid === "apap-artworks-labels") {
              const a = APAP_ARTWORKS.find((it) => it.id === propsObj.id);
              if (a) p.onSelectSpecial?.({ kind: "apap", item: a });
              return;
            }
            if (lid === "redev-districts-labels" || lid === "redev-districts-fill") {
              const d = PYEONGCHON_REDEV_DISTRICTS.find((it) => it.id === propsObj.id);
              if (d) p.onSelectSpecial?.({ kind: "redev", item: d });
              return;
            }
            if (lid === "life-rhythm-labels") {
              const z = ANYANG_LIFE_ZONES.find((it) => it.id === propsObj.id);
              if (z) p.onSelectSpecial?.({ kind: "life", item: z });
              return;
            }
            if (lid === "safe-home-center" || lid === "safe-home-center-label") {
              p.onSelectSpecial?.({ kind: "smartcenter" });
              return;
            }
            if (lid === "safe-home-line") {
              const r = ANYANG_SAFE_HOME_ROUTES.find((it) => it.id === propsObj.id);
              if (r) p.onSelectSpecial?.({ kind: "safe", item: r });
              return;
            }
            if (lid === "river-points-dots" || lid === "river-points-labels") {
              const rv = ANYANG_RIVER_POINTS.find((it) => it.id === propsObj.id);
              if (rv) p.onSelectSpecial?.({ kind: "river", item: rv });
              return;
            }
            if (
              lid === "winter-safety-points" ||
              lid === "winter-safety-labels" ||
              lid === "winter-safety-line" ||
              lid === "winter-safety-snowbox"
            ) {
              const direct = ANYANG_ICY_HOTSPOTS.find((it) => it.id === propsObj.id);
              if (direct) {
                p.onSelectSpecial?.({ kind: "winter", item: direct });
                return;
              }
              const box = ANYANG_SNOW_BOXES.find((it) => it.id === propsObj.id);
              if (box) {
                let nearest = ANYANG_ICY_HOTSPOTS[0];
                let bestD = Infinity;
                for (const h of ANYANG_ICY_HOTSPOTS) {
                  const d = (h.lat - box.lat) ** 2 + (h.lng - box.lng) ** 2;
                  if (d < bestD) {
                    bestD = d;
                    nearest = h;
                  }
                }
                if (nearest) p.onSelectSpecial?.({ kind: "winter", item: nearest });
              }
              return;
            }
            if (
              lid === "trails-anchors-dots" ||
              lid === "trails-anchors-labels" ||
              lid === "trails-line"
            ) {
              const trail = getAnyangTrailById(String(propsObj.id ?? ""));
              if (trail) p.onSelectTrail?.(trail);
              return;
            }
            if (lid === "data-pillars-3d") {
              const kind = String(propsObj.kind ?? "");
              const id = String(propsObj.id ?? "");
              if (kind === "ev") {
                const found = p.evStations.find((x) => x.id === id);
                if (found) p.onSelectEv?.(found);
              } else if (kind === "medical") {
                const found = p.medicalOpen.find((x) => x.id === id);
                if (found) p.onSelectMedical?.(found);
              } else if (kind === "emergency") {
                const found = p.emergencyRooms.find((x) => x.id === id);
                if (found) p.onSelectEmergency?.(found);
              } else if (kind === "library") {
                const found = p.libraries.find((x) => x.id === id);
                if (found) p.onSelectLibrary?.(found);
              } else if (kind === "shelter") {
                const found = p.shelters.find((x) => x.id === id);
                if (found) p.onSelectShelter?.(found);
              } else if (kind === "cctv") {
                const found = p.cctvs.find((x) => x.id === id);
                if (found) p.onSelectCctv(found);
              }
              return;
            }

            if (lid === "incidents-points" || lid === "incidents-labels") {
              const found = p.incidents.find((x) => x.id === propsObj.id);
              if (found) p.onSelectIncident(found);
              return;
            }
            if (lid === "cctv-points" || lid === "cctv-labels") {
              const found = p.cctvs.find((x) => x.id === propsObj.id);
              if (found) p.onSelectCctv(found);
              return;
            }
            if (lid === "stops-points" || lid === "stops-dots" || lid === "stops-labels") {
              const found = p.busStops.find((x) => x.stationId === propsObj.id);
              if (found) p.onSelectStop(found);
              return;
            }
            if (lid === "ev-points") {
              const found = p.evStations.find((x) => x.id === propsObj.id);
              if (found) p.onSelectEv?.(found);
              return;
            }
            if (lid === "shelters-points" || lid === "shelters-labels") {
              const found = p.shelters.find((x) => x.id === propsObj.id);
              if (found) p.onSelectShelter?.(found);
              return;
            }
            if (lid === "currency-points") {
              const found = p.localCurrency.find((x) => x.id === propsObj.id);
              if (found) p.onSelectCurrency?.(found);
              return;
            }
            if (lid === "factories-points") {
              const found = p.factories.find((x) => x.name === propsObj.name);
              if (found) p.onSelectFactory?.(found);
              return;
            }

            // 클러스터 클릭 시 해당 클러스터로 부드럽게 확대
            if (lid === "ev-clusters" || lid === "factories-clusters" || lid === "currency-clusters") {
              const srcId =
                lid === "ev-clusters"
                  ? "ev-src"
                  : lid === "factories-clusters"
                    ? "factories-src"
                    : "currency-src";
              const src = map.getSource(srcId) as GeoJSONSource | undefined;
              const clusterId = Number(propsObj.cluster_id);
              if (src && Number.isFinite(clusterId) && top.geometry.type === "Point") {
                const coords = top.geometry.coordinates as [number, number];
                src
                  .getClusterExpansionZoom(clusterId)
                  .then((zoom) => {
                    map?.easeTo({ center: coords, zoom: Math.min(17.5, zoom + 0.5), duration: 480 });
                  })
                  .catch(() => {});
              }
              return;
            }

            // 3D 건물 클릭 → 건물 실측 높이·층수·해발고도·주소·주변 공공시설 카드 표시
            if (lid === "anyang-overture-buildings-3d" || lid === "anyang-buildings-3d") {
              const rawH = Number(propsObj.h ?? propsObj.render_height ?? propsObj.height);
              const rawMinH = Number(
                propsObj.mh ?? propsObj.render_min_height ?? propsObj.min_height,
              );
              const heightM = Number.isFinite(rawH) && rawH > 0 ? rawH : 8;
              const minHeightM = Number.isFinite(rawMinH) && rawMinH >= 0 ? rawMinH : 0;
              const rawF = Number(propsObj.f);
              const estimatedFloors =
                Number.isFinite(rawF) && rawF > 0
                  ? Math.round(rawF)
                  : Math.max(1, Math.round((heightM - minHeightM) / 3.1));
              const elev = map.queryTerrainElevation?.(e.lngLat);
              const catCode = typeof propsObj.c === "string" ? (propsObj.c as BuildingCatCode) : null;
              const catLabel =
                catCode && catCode in BUILDING_CAT_LABEL ? BUILDING_CAT_LABEL[catCode] : null;
              const overtureName =
                typeof propsObj.n === "string" && propsObj.n ? propsObj.n : null;
              const building: PickedBuilding = {
                lat: e.lngLat.lat,
                lng: e.lngLat.lng,
                heightM,
                minHeightM,
                estimatedFloors,
                elevationM: typeof elev === "number" && Number.isFinite(elev) ? elev : null,
                dong: dongFor(e.lngLat.lat, e.lngLat.lng),
                osmName:
                  overtureName ??
                  (typeof propsObj["name:ko"] === "string"
                    ? propsObj["name:ko"]
                    : typeof propsObj.name === "string"
                      ? propsObj.name
                      : null),
                buildingClass:
                  catLabel ??
                  (typeof propsObj.class === "string"
                    ? propsObj.class
                    : typeof propsObj.type === "string"
                      ? propsObj.type
                      : null),
                featureId: top.id ?? null,
              };

              // 클릭한 건물 폴리곤을 시안색으로 하이라이트
              const pickedSrc = map.getSource("picked-building-src") as GeoJSONSource | undefined;
              if (pickedSrc && (top.geometry.type === "Polygon" || top.geometry.type === "MultiPolygon")) {
                pickedSrc.setData({
                  type: "FeatureCollection",
                  features: [
                    {
                      type: "Feature",
                      properties: { height: heightM + 0.8, minHeight: minHeightM },
                      geometry: top.geometry,
                    },
                  ],
                });
              }
              p.onPickBuilding?.(building);
              return;
            }

            if (lid === "dong-3d-prism" && typeof propsObj.name === "string") {
              p.onSelectDong?.(propsObj.name);
            }
          });

          // ── 이동·회전·줌 이벤트 동기화 ──
          const reportBounds = () => {
            if (!map || solvingCameraRef.current) return;
            const c = map.getCenter();
            const b = map.getBounds();
            const lv = zoomToKakaoLevel(map.getZoom());
            ownViewRef.current = { lat: c.lat, lng: c.lng, level: lv };
            const rect = `${b.getWest().toFixed(4)},${b.getSouth().toFixed(4)},${b.getEast().toFixed(4)},${b.getNorth().toFixed(4)}`;
            latestRef.current.onMapMoved({ lat: c.lat, lng: c.lng });
            latestRef.current.onBoundsChanged(rect, { lat: c.lat, lng: c.lng }, lv);
          };

          const reportPose = () => {
            if (!map || solvingCameraRef.current) return;
            latestRef.current.onCameraPose?.({
              pitch: Math.round(map.getPitch()),
              bearing: Math.round(map.getBearing()),
              zoom: map.getZoom(),
            });
          };

          map.on("moveend", () => {
            if (solvingCameraRef.current) return;
            reportBounds();
            reportPose();
          });
          let lastZoomRenderMs = 0;
          map.on("zoom", () => {
            if (solvingCameraRef.current) return;
            const now = performance.now();
            if (now - lastZoomRenderMs < 120) return;
            lastZoomRenderMs = now;
            renderVehiclesRef.current?.();
          });
          map.on("zoomend", () => {
            if (solvingCameraRef.current) return;
            renderVehiclesRef.current?.();
          });
          map.on("rotate", reportPose);
          map.on("pitch", reportPose);

          mapRef.current = map;
          readyRef.current = true;
          setMapInstance(map);
          setMapReady(true);

          reportBounds();
          reportPose();
        };

        // style.load 시점에 즉시 커스텀 레이어(안양 건물·버스·정류소·1호선)를 올려 원격 지형 타일 대기를 없앤다
        mlMap.on("style.load", mountCustomLayers);
        mlMap.on("load", mountCustomLayers);
        if (mlMap.isStyleLoaded()) {
          mountCustomLayers();
        }

        mlMap.on("error", (ev) => {
          const msg = ev?.error?.message ?? "";
          if (msg.includes("WebGL")) {
            latestRef.current.onWebGLFallback?.("WebGL 초기화에 실패해 2D 지도로 전환했습니다.");
          }
        });
      } catch (err) {
        if (!cancelled) {
          latestRef.current.onWebGLFallback?.(
            err instanceof Error ? err.message : "3D 지도 스타일을 불러오지 못했습니다.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      readyRef.current = false;
      if (busRafRef.current != null) cancelAnimationFrame(busRafRef.current);
      busRafRef.current = null;
      renderVehiclesRef.current = null;
      meMarkerRef.current?.remove();
      subwayMarkerRef.current?.remove();
      for (const m of stationMarkersRef.current) m.remove();
      stationMarkersRef.current = [];
      for (const m of landmarkMarkersRef.current) m.remove();
      for (const m of emergencyMarkersRef.current) m.remove();
      busMarks.clear();
      subwaySyncRef.current?.clear();
      subwaySync4Ref.current?.clear();
      undergroundWebglRef.current = null;
      map?.remove();
      mapRef.current = null;
      setMapInstance(null);
    };
  }, []);

  // ── 2. 품질·조명·지형·대기·3D 건물 레이어 가시성 동기화 ───────────
  const applyQualityAndEnv = () => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const p = latestRef.current;
    const spec = resolveQuality(p.quality);
    const sunMins = p.sunTimeMinutes ?? null;
    const sunDate = sunMins != null ? kstMinutesToTodayDate(sunMins) : new Date();
    const resolvedMoodId = resolveLightingMood(p.lightingMood, sunDate);
    const moodSpec = MOOD_SPECS[resolvedMoodId];
    const celestial = resolveCelestialScene(
      resolvedMoodId,
      p.lightingMood === "auto" && sunMins == null,
      sunDate,
    );
    celestialShadowRef.current = {
      eastPerM: celestial.shadowEastPerM,
      northPerM: celestial.shadowNorthPerM,
    };

    // 1) PixelRatio 동적 조정 (성능 최적화)
    const targetPr = Math.min(window.devicePixelRatio || 1, spec.maxPixelRatio);
    if (Math.abs(map.getPixelRatio() - targetPr) > 0.05) {
      map.setPixelRatio(targetPr);
    }

    // 2) 실시간 해·달 방향광 (anchor: "map" — 지도를 회전해도 실제 동서남북 일조·월광 방향 유지)
    map.setLight({
      anchor: "map",
      color: celestial.lightColor,
      intensity: celestial.lightIntensity,
      position: celestial.lightPosition,
    });

    const isSnowy = isSnowPrecip(p.weatherPrecip);
    const isRainy = !isSnowy && Boolean(p.weatherPrecip && p.weatherPrecip !== "없음");

    // 2-1) 배경 지도를 모드·설경 색으로 다시 칠한다 (조합이 바뀔 때만)
    const baseKey = `${moodSpec.id}:${isSnowy ? "snow" : "normal"}`;
    if (appliedBaseMoodRef.current !== baseKey) {
      applyBasePalette(
        map,
        isSnowy ? buildSnowBasePalette(moodSpec.base, moodSpec.id) : moodSpec.base,
      );
      appliedBaseMoodRef.current = baseKey;
    }

    const terrainOn = p.activeLayers.terrain && spec.terrain;
    const terrainLiftM = terrainOn ? 3.5 : 0;

    // 3) 3D 건물 가시성 · 줌 임계값 · 조명별 건축 팔레트
    // MapLibre 는 건물 중심점(centroid) 고도 하나를 기준으로 지붕 높이를 계산한다.
    // 경사면 넓은 건물(시청·도서관·학교 등)이 오르막 지형에 파묻히지 않도록
    // 3D 지형 활성 시 지붕 여유고(+3.5m)를 두고 바닥 base=0 으로 -10m 스커트를 유지한다.
    if (map.getLayer("anyang-buildings-3d")) {
      map.setLayoutProperty(
        "anyang-buildings-3d",
        "visibility",
        p.activeLayers.buildings ? "visible" : "none",
      );
      map.setLayerZoomRange("anyang-buildings-3d", spec.buildingMinZoom, 24);
      const targetHeight: ExpressionSpecification =
        terrainLiftM > 0
          ? ["+", ["max", ["coalesce", ["get", "render_height"], 10], 8], terrainLiftM]
          : ["max", ["coalesce", ["get", "render_height"], 10], 6];
      const hExpr: ExpressionSpecification = [
        "interpolate",
        ["linear"],
        ["zoom"],
        spec.buildingMinZoom,
        0,
        spec.buildingFadeZoom,
        targetHeight,
      ];
      map.setPaintProperty("anyang-buildings-3d", "fill-extrusion-height", hExpr);
      map.setPaintProperty(
        "anyang-buildings-3d",
        "fill-extrusion-base",
        terrainOn
          ? 0
          : [
              "interpolate",
              ["linear"],
              ["zoom"],
              spec.buildingMinZoom,
              0,
              spec.buildingFadeZoom,
              ["coalesce", ["get", "render_min_height"], 0],
            ],
      );
      const [c0, c1, c2, c3, c4] = moodSpec.outsideBuildingColors;
      const colorExpr: ExpressionSpecification = [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", "render_height"], 10],
        0,
        c0,
        10,
        c1,
        22,
        c2,
        42,
        c3,
        70,
        c4,
      ];
      map.setPaintProperty("anyang-buildings-3d", "fill-extrusion-color", colorExpr);
      map.setPaintProperty(
        "anyang-buildings-3d",
        "fill-extrusion-opacity",
        moodSpec.outsideBuildingOpacity,
      );
    }
    const sv = p.specialVisual ?? DEFAULT_SPECIAL_VISUAL;
    const redevProg = Math.max(0, Math.min(1, sv.redevMassProgress));
    const redevActive = redevProg > 0.001;
    const xrayActive = sv.railXray;
    if (map.getLayer("anyang-overture-buildings-3d")) {
      map.setLayoutProperty(
        "anyang-overture-buildings-3d",
        "visibility",
        p.activeLayers.buildings ? "visible" : "none",
      );
      map.setLayerZoomRange("anyang-overture-buildings-3d", spec.buildingMinZoom, 24);
      const baseH: ExpressionSpecification = ["max", ["coalesce", ["get", "h"], 9], 4];
      const targetRedevH: ExpressionSpecification = [
        "coalesce",
        ["get", "redevH"],
        ["coalesce", ["get", "h"], 9],
      ];
      const massH: ExpressionSpecification = redevActive
        ? ["+", baseH, ["*", ["-", targetRedevH, baseH], redevProg]]
        : baseH;
      const ovHeight: ExpressionSpecification =
        terrainLiftM > 0 ? ["+", ["max", massH, 5], terrainLiftM] : massH;
      map.setPaintProperty("anyang-overture-buildings-3d", "fill-extrusion-height", [
        "interpolate",
        ["linear"],
        ["zoom"],
        spec.buildingMinZoom,
        0,
        spec.buildingFadeZoom,
        ovHeight,
      ]);
      map.setPaintProperty(
        "anyang-overture-buildings-3d",
        "fill-extrusion-base",
        terrainOn
          ? 0
          : [
              "interpolate",
              ["linear"],
              ["zoom"],
              spec.buildingMinZoom,
              0,
              spec.buildingFadeZoom,
              ["coalesce", ["get", "mh"], 0],
            ],
      );
      const baseColorExpr = buildArchitecturalColorExpr(moodSpec.id);
      map.setPaintProperty(
        "anyang-overture-buildings-3d",
        "fill-extrusion-color",
        redevActive
          ? ([
              "case",
              ["!=", ["coalesce", ["get", "redev"], ""], ""],
              "#f59e0b",
              baseColorExpr,
            ] as ExpressionSpecification)
          : baseColorExpr,
      );
      // 벽 무늬 (X-Ray 또는 재건축 매스 프리뷰 시 단색 반투명/강조 모형으로 표시해 가독성 유지)
      const nightWindows = moodSpec.id === "night" && !xrayActive && !redevActive;
      const facades =
        (moodSpec.id === "day" || moodSpec.id === "sunset") &&
        spec.id !== "low" &&
        !xrayActive &&
        !redevActive;
      const wallPattern = nightWindows || facades;
      map.setPaintProperty(
        "anyang-overture-buildings-3d",
        "fill-extrusion-pattern",
        nightWindows ? NIGHT_WINDOW_PATTERN : facades ? FACADE_PATTERN : undefined,
      );
      if (map.getLayer("anyang-overture-roof-cap")) {
        const snowCapColor =
          moodSpec.id === "night"
            ? "#d6e2f0"
            : moodSpec.id === "sunset"
              ? "#fff1e6"
              : moodSpec.id === "twin"
                ? "#bae6fd"
                : "#ffffff";
        map.setLayoutProperty(
          "anyang-overture-roof-cap",
          "visibility",
          (wallPattern || isSnowy) && p.activeLayers.buildings && !xrayActive && !redevActive
            ? "visible"
            : "none",
        );
        map.setPaintProperty(
          "anyang-overture-roof-cap",
          "fill-extrusion-color",
          isSnowy ? snowCapColor : nightWindows ? NIGHT_ROOF_COLOR : baseColorExpr,
        );
        map.setLayerZoomRange("anyang-overture-roof-cap", spec.buildingMinZoom, 24);
        const grow = (v: ExpressionSpecification): ExpressionSpecification => [
          "interpolate",
          ["linear"],
          ["zoom"],
          spec.buildingMinZoom,
          0,
          spec.buildingFadeZoom,
          v,
        ];
        map.setPaintProperty(
          "anyang-overture-roof-cap",
          "fill-extrusion-height",
          grow(["+", ovHeight, isSnowy ? 0.35 : 0.15]),
        );
        map.setPaintProperty(
          "anyang-overture-roof-cap",
          "fill-extrusion-base",
          grow(["-", ovHeight, isSnowy ? 0.55 : 0.6]),
        );
      }
      // X-Ray 투시 모드일 때는 반투명(0.36)으로 지하 철도망·인덕원 4중 링 노출
      map.setPaintProperty(
        "anyang-overture-buildings-3d",
        "fill-extrusion-opacity",
        xrayActive ? 0.36 : moodSpec.twin ? 0.93 : 1,
      );
    }
    if (map.getLayer("anyang-overture-roofs-3d")) {
      const showRoofs =
        p.activeLayers.buildings && spec.id !== "low" && !xrayActive && !redevActive;
      map.setLayoutProperty(
        "anyang-overture-roofs-3d",
        "visibility",
        showRoofs ? "visible" : "none",
      );
      map.setPaintProperty(
        "anyang-overture-roofs-3d",
        "fill-extrusion-base",
        terrainLiftM > 0
          ? ["+", ["coalesce", ["get", "base"], 22], terrainLiftM]
          : ["coalesce", ["get", "base"], 22],
      );
      map.setPaintProperty(
        "anyang-overture-roofs-3d",
        "fill-extrusion-height",
        terrainLiftM > 0
          ? ["+", ["coalesce", ["get", "h"], 24.5], terrainLiftM]
          : ["coalesce", ["get", "h"], 24.5],
      );
      map.setPaintProperty(
        "anyang-overture-roofs-3d",
        "fill-extrusion-color",
        buildRoofColorExpr(moodSpec.id, isSnowy),
      );
    }
    // 2단계: 진정한 음수 깊이(-z) WebGL2 3D 지하 공간 동기화
    undergroundWebglRef.current?.setState({
      showXray: xrayActive,
      showLine1Underground: sv.railUnderground,
      isDark: moodSpec.id === "night" || moodSpec.id === "twin",
      selectedFutureRailLineId: p.selectedFutureRailLineId ?? null,
    });
    const ugWebglActive = xrayActive || sv.railUnderground;

    // 미래철도 지하 투시 시 평면 2D 선로는 보조 가이드로 낮춰 3D 지하 터널 시인성 확보
    if (map.getLayer("future-rail-glow")) {
      map.setPaintProperty("future-rail-glow", "line-opacity", xrayActive ? 0.22 : 0.34);
    }
    if (map.getLayer("future-rail-line")) {
      map.setPaintProperty("future-rail-line", "line-opacity", xrayActive ? 0.34 : 0.94);
    }
    if (map.getLayer("line4-track-line")) {
      map.setPaintProperty("line4-track-line", "line-opacity", 0.95);
    }
    const isDarkMood = moodSpec.id === "night" || moodSpec.id === "twin";
    if (map.getLayer("line4-underground-glow")) {
      map.setPaintProperty(
        "line4-underground-glow",
        "line-opacity",
        xrayActive ? 0.14 : isDarkMood ? 0.34 : 0.22,
      );
    }
    if (map.getLayer("line4-underground-wall")) {
      map.setPaintProperty("line4-underground-wall", "line-opacity", xrayActive ? 0.22 : 0.52);
    }
    if (map.getLayer("line4-underground-core")) {
      map.setPaintProperty(
        "line4-underground-core",
        "line-opacity",
        xrayActive ? 0.28 : isDarkMood ? 0.88 : 0.78,
      );
    }
    if (map.getLayer("line4-underground-over-dash")) {
      map.setPaintProperty("line4-underground-over-dash", "line-opacity", xrayActive ? 0.22 : 0.46);
    }
    // 1단계 평면 지하 전동차: WebGL2 3D 지하 열차가 그리는 노선은 필터링해 이중 렌더 방지
    for (const ugId of ["vehicles-underground-3d", "vehicles-underground-glow"]) {
      if (!map.getLayer(ugId)) continue;
      if (xrayActive && sv.railUnderground) {
        map.setLayoutProperty(ugId, "visibility", "none");
      } else {
        map.setLayoutProperty(ugId, "visibility", "visible");
        if (xrayActive) {
          map.setFilter(ugId, ["!=", ["get", "lineName"], "4호선"]);
        } else if (sv.railUnderground) {
          map.setFilter(ugId, ["!=", ["get", "lineName"], "1호선"]);
        } else {
          map.setFilter(ugId, null);
        }
      }
    }
    if (map.getLayer("vehicles-underground-3d")) {
      map.setPaintProperty(
        "vehicles-underground-3d",
        "fill-extrusion-opacity",
        xrayActive ? 0.88 : 0.44,
      );
    }
    if (map.getLayer("vehicles-underground-glow")) {
      map.setPaintProperty(
        "vehicles-underground-glow",
        "fill-opacity",
        xrayActive
          ? ["case", ["==", ["get", "kind"], "beam"], 0.52, 0.34]
          : ["case", ["==", ["get", "kind"], "beam"], 0.3, 0.18],
      );
    }
    if (map.getLayer("vehicles-underground-labels")) {
      map.setPaintProperty(
        "vehicles-underground-labels",
        "text-opacity",
        ugWebglActive ? 1.0 : 0.85,
      );
    }
    // 경부선(1호선) 지하화 프리뷰 시 점선 지하 선로 & 투시 가능한 상부 선형공원 표현
    if (map.getLayer("line1-track-line")) {
      map.setPaintProperty(
        "line1-track-line",
        "line-dasharray",
        sv.railUnderground ? [2.2, 2.2] : [1, 0],
      );
      map.setPaintProperty("line1-track-line", "line-opacity", sv.railUnderground ? 0.32 : 0.95);
    }
    if (map.getLayer("rail-underground-park-core")) {
      map.setPaintProperty(
        "rail-underground-park-core",
        "line-opacity",
        sv.railUnderground ? 0.44 : 0.72,
      );
    }
    if (ugWebglActive) {
      map.triggerRepaint();
    }
    // 살아있는 계절·기상 반응형 안양천·학의천
    const effectiveRiverSeason =
      sv.riverSeason === "auto" && isSnowy ? "winter" : resolveRiverSeason(sv.riverSeason);
    const riverPalette = RIVER_SEASON_PALETTES[effectiveRiverSeason];
    const riverSafety = deriveRiverSafetyStatus(
      p.weatherRain1h,
      p.weatherAlertsCount,
      p.weatherPrecip,
      p.weatherNow?.temp,
    );
    const isNightRiver = moodSpec.id === "night" || moodSpec.id === "twin";
    const riverOuter = riverSafety.level !== "normal" ? riverSafety.color : riverPalette.outerColor;
    const riverCore = riverSafety.level === "warning" ? "#ef4444" : riverPalette.coreColor;
    if (map.getLayer("vision-eco-glow")) {
      map.setPaintProperty("vision-eco-glow", "line-color", riverOuter);
      map.setPaintProperty(
        "vision-eco-glow",
        "line-opacity",
        riverSafety.level !== "normal" ? 0.58 : isNightRiver ? 0.48 : 0.34,
      );
    }
    if (map.getLayer("vision-eco-line")) {
      map.setPaintProperty("vision-eco-line", "line-color", riverCore);
      map.setPaintProperty("vision-eco-line", "line-opacity", riverPalette.opacity + 0.14);
    }
    if (map.getLayer("vision-eco-shimmer")) {
      map.setPaintProperty("vision-eco-shimmer", "line-color", riverPalette.shimmerColor);
      map.setPaintProperty(
        "vision-eco-shimmer",
        "line-opacity",
        riverSafety.level !== "normal" ? 0.9 : isNightRiver ? 0.78 : 0.62,
      );
    }
    if (map.getLayer("anyang-solar-shadows")) {
      const shVis =
        p.activeLayers.buildings && celestial.castShadowOpacity > 0.01 ? "visible" : "none";
      map.setLayoutProperty("anyang-solar-shadows", "visibility", shVis);
      map.setPaintProperty("anyang-solar-shadows", "fill-color", celestial.castShadowColor);
      map.setPaintProperty("anyang-solar-shadows", "fill-opacity", [
        "interpolate",
        ["linear"],
        ["zoom"],
        11.6,
        0,
        12.6,
        celestial.castShadowOpacity,
      ]);
      const shadowKey = `${celestial.shadowEastPerM}:${celestial.shadowNorthPerM}`;
      if (decodedBuildingsRef.current && lastShadowKeyRef.current !== shadowKey) {
        lastShadowKeyRef.current = shadowKey;
        const shSrc = map.getSource("anyang-solar-shadows-src") as GeoJSONSource | undefined;
        shSrc?.setData(
          buildSolarShadowsGeoJSON(
            decodedBuildingsRef.current,
            celestial.shadowEastPerM,
            celestial.shadowNorthPerM,
          ),
        );
      }
      renderVehiclesRef.current?.();
    }
    if (map.getLayer("anyang-overture-footprint")) {
      map.setLayoutProperty(
        "anyang-overture-footprint",
        "visibility",
        p.activeLayers.buildings ? "visible" : "none",
      );
      map.setPaintProperty(
        "anyang-overture-footprint",
        "fill-color",
        isSnowy && !moodSpec.twin
          ? moodSpec.id === "night"
            ? "#2a3d5e"
            : "#f1f6fb"
          : moodSpec.footprintFill,
      );
    }
    if (map.getLayer("anyang-overture-outline")) {
      map.setLayoutProperty(
        "anyang-overture-outline",
        "visibility",
        p.activeLayers.buildings && spec.id !== "low" ? "visible" : "none",
      );
      map.setPaintProperty("anyang-overture-outline", "line-color", moodSpec.footprintOutline);
      map.setPaintProperty(
        "anyang-overture-outline",
        "line-width",
        moodSpec.twin
          ? ["interpolate", ["linear"], ["zoom"], 13.4, 0.9, 16.5, 1.8]
          : ["interpolate", ["linear"], ["zoom"], 13.4, 0.6, 16.5, 1.3],
      );
    }
    if (map.getLayer("anyang-twin-edge-glow")) {
      map.setLayoutProperty(
        "anyang-twin-edge-glow",
        "visibility",
        moodSpec.twin && p.activeLayers.buildings && spec.id !== "low" ? "visible" : "none",
      );
    }
    if (map.getLayer("traffic-flow")) {
      map.setLayoutProperty("traffic-flow", "visibility", moodSpec.twin ? "visible" : "none");
    }
    setNightLightsVisible(map, moodSpec.id === "night");
    if (map.getLayer("twin-road-flow")) {
      map.setLayoutProperty("twin-road-flow", "visibility", moodSpec.twin ? "visible" : "none");
    }
    if (map.getLayer("gits-traffic-layer")) {
      map.setPaintProperty("gits-traffic-layer", "raster-opacity", moodSpec.twin ? 0.6 : 0.9);
    }
    if (map.getLayer("traffic-casing")) {
      map.setLayoutProperty("traffic-casing", "visibility", moodSpec.twin ? "none" : "visible");
    }
    if (map.getLayer("traffic-line")) {
      const k = moodSpec.twin ? 0.55 : 1;
      map.setPaintProperty("traffic-line", "line-width", [
        "match",
        ["get", "level"],
        "congested",
        6.2 * k,
        "slow",
        5 * k,
        3.6 * k,
      ]);
      // 트윈에서는 소통 색을 한 단계 눌러 위를 흐르는 빛줄기가 주인공이 되게 한다
      map.setPaintProperty("traffic-line", "line-opacity", [
        "*",
        ["coalesce", ["get", "fade"], 1],
        [
          "match",
          ["get", "level"],
          "congested",
          moodSpec.twin ? 0.7 : 0.92,
          "slow",
          moodSpec.twin ? 0.6 : 0.85,
          moodSpec.twin ? 0.32 : 0.52,
        ],
      ]);
    }
    if (map.getLayer("anyang-building-hover")) {
      map.setPaintProperty(
        "anyang-building-hover",
        "fill-extrusion-height",
        terrainLiftM > 0
          ? ["+", ["max", ["coalesce", ["get", "height"], 11], 8], terrainLiftM + 0.4]
          : ["coalesce", ["get", "height"], 11],
      );
      map.setPaintProperty(
        "anyang-building-hover",
        "fill-extrusion-base",
        terrainOn ? 0 : ["coalesce", ["get", "minHeight"], 0],
      );
    }
    if (map.getLayer("anyang-building-picked")) {
      map.setPaintProperty(
        "anyang-building-picked",
        "fill-extrusion-height",
        terrainLiftM > 0
          ? ["+", ["max", ["coalesce", ["get", "height"], 12], 8], terrainLiftM + 0.6]
          : ["coalesce", ["get", "height"], 12],
      );
      map.setPaintProperty(
        "anyang-building-picked",
        "fill-extrusion-base",
        terrainOn ? 0 : ["coalesce", ["get", "minHeight"], 0],
      );
    }
    if (map.getLayer("building")) {
      map.setPaintProperty("building", "fill-color", moodSpec.outsideFootprintFill);
      map.setPaintProperty("building", "fill-opacity", 0.42);
      map.setPaintProperty("building", "fill-outline-color", moodSpec.outsideFootprintOutline);
    }
    if (map.getLayer("anyang-buildings-shadow")) {
      map.setLayoutProperty(
        "anyang-buildings-shadow",
        "visibility",
        p.activeLayers.buildings ? "visible" : "none",
      );
      map.setPaintProperty("anyang-buildings-shadow", "fill-translate", celestial.shadowTranslate);
      map.setPaintProperty("anyang-buildings-shadow", "fill-opacity", [
        "interpolate",
        ["linear"],
        ["zoom"],
        12.2,
        0,
        13.6,
        Number((celestial.shadowOpacity * 0.38).toFixed(3)),
      ]);
    }

    // 4) 산악 3D 지형(Terrain) & 음영(Hillshade)
    // 과도한 과장(1.45)은 경사면 건물을 파묻으므로 0.85 로 자연스러운 산악 입체감과 건물 정합을 균형 있게 유지
    const currentTerrain = map.getTerrain();
    if (terrainOn && !currentTerrain) {
      map.setTerrain({ source: "terrain-dem", exaggeration: 0.85 });
    } else if (!terrainOn && currentTerrain) {
      map.setTerrain(null);
    }

    if (map.getLayer("anyang-hillshade")) {
      map.setLayoutProperty(
        "anyang-hillshade",
        "visibility",
        p.activeLayers.terrain && spec.hillshade ? "visible" : "none",
      );
      map.setPaintProperty("anyang-hillshade", "hillshade-illumination-direction", celestial.hillshadeDirection);
      map.setPaintProperty(
        "anyang-hillshade",
        "hillshade-highlight-color",
        isSnowy && !moodSpec.twin
          ? moodSpec.id === "night"
            ? "#7ea4d4"
            : "#ffffff"
          : moodSpec.hillshadeHighlight,
      );
      map.setPaintProperty(
        "anyang-hillshade",
        "hillshade-shadow-color",
        isSnowy && !moodSpec.twin
          ? moodSpec.id === "night"
            ? "#132038"
            : "#4b6785"
          : moodSpec.hillshadeShadow,
      );
      map.setPaintProperty("anyang-hillshade", "hillshade-accent-color", moodSpec.hillshadeAccent);
    }

    // 5) 실시간 날씨·미세먼지·시간대 조명을 반영한 대기 스카이 톤
    let farFadeColor = moodSpec.farFadeColor;
    try {
      if (spec.sky) {
        const isDay = moodSpec.id === "day";
        const badAir = isDay && (p.airGrade === "나쁨" || p.airGrade === "매우나쁨");
        const rainy = isDay && isRainy;
        let skyColor = moodSpec.skyColor;
        let horizonColor = moodSpec.horizonColor;
        let fogColor = moodSpec.fogColor;
        if (isSnowy && !moodSpec.twin) {
          if (moodSpec.id === "night") {
            skyColor = "#162645";
            horizonColor = "#4a5d82";
            fogColor = "#2b3958";
            farFadeColor = "#213358";
          } else if (moodSpec.id === "sunset") {
            skyColor = "#556996";
            horizonColor = "#e6bcc0";
            fogColor = "#efe3e6";
            farFadeColor = "#efe4e7";
          } else {
            skyColor = "#aebfd4";
            horizonColor = "#eef4fa";
            fogColor = "#f1f6fb";
            farFadeColor = "#edf3f9";
          }
        } else if (rainy) {
          skyColor = "#8fa1b3";
          horizonColor = "#cfd8e3";
          fogColor = "#d8e0e8";
        } else if (badAir) {
          skyColor = "#c9b89c";
          horizonColor = "#e8d6b9";
          fogColor = "#ede0cb";
        }
        map.setSky({
          "sky-color": skyColor,
          "horizon-color": horizonColor,
          "fog-color": fogColor,
          "sky-horizon-blend": moodSpec.twin ? 0.5 : 0.62,
          "horizon-fog-blend": 0.72,
          "fog-ground-blend": moodSpec.fogGroundBlend,
        });
      } else {
        map.setSky({ "atmosphere-blend": 0 });
      }
    } catch {
      /* 구형 WebGL 컨텍스트에서 스카이 미지원 시 무시 */
    }

    // 6) 시간대 지면 베일 · 원경 안개 · 시 경계 스포트라이트 음영 · 경계선 동기화
    if (map.getLayer("anyang-mood-veil")) {
      map.setPaintProperty(
        "anyang-mood-veil",
        "fill-color",
        moodSpec.id === "sunset" ? "#d97742" : "#0b1324",
      );
      // 밤·트윈은 바탕을 직접 어둡게 칠하므로 베일이 필요 없다. 노을만 엷은 노을빛을 얹는다
      map.setPaintProperty("anyang-mood-veil", "fill-opacity", moodSpec.id === "sunset" ? 0.05 : 0);
    }
    if (map.getLayer("anyang-far-fade")) {
      map.setPaintProperty("anyang-far-fade", "fill-color", farFadeColor);
    }
    if (map.getLayer("anyang-mask-fill")) {
      map.setPaintProperty("anyang-mask-fill", "fill-color", moodSpec.maskColor);
      map.setPaintProperty(
        "anyang-mask-fill",
        "fill-opacity",
        p.dimOutside ? moodSpec.maskOpacityDim : moodSpec.maskOpacitySoft,
      );
    }
    if (map.getLayer("anyang-border-outer-glow")) {
      map.setPaintProperty("anyang-border-outer-glow", "line-color", moodSpec.borderGlow);
    }
    if (map.getLayer("anyang-border-line")) {
      map.setPaintProperty("anyang-border-line", "line-color", moodSpec.borderCore);
    }

    // 7) 겨울철 상습 결빙 취약구간 · 제설함 안전 레이어 가시성 동기화
    const winterSafetyVis = isWinterSafetyActive(
      sv.winterSafety,
      p.weatherPrecip,
      p.weatherNow?.temp,
      p.weatherRain1h,
    )
      ? "visible"
      : "none";
    for (const lid of [
      "winter-safety-glow",
      "winter-safety-line",
      "winter-safety-snowbox",
      "winter-safety-points",
      "winter-safety-labels",
    ]) {
      if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", winterSafetyVis);
    }
  };

  // ── 3. 모든 공공데이터 레이어 GeoJSON 동기화 ──────────────────────
  const syncDataLayers = () => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const p = latestRef.current;

    const setSrc = (id: string, data: GeoJSON.FeatureCollection) => {
      const src = map.getSource(id) as GeoJSONSource | undefined;
      if (src) src.setData(data);
    };

    // 3-1) 행정동 경계 & 3D 프리즘
    const metricMeta = DONG_METRIC_META[p.dong3dMetric];
    const metricValue = (d: (typeof DONG_POPULATION)[number]) => {
      if (p.dong3dMetric === "population") return d.population;
      if (p.dong3dMetric === "density") return calcDensity(d.population, d.area);
      if (p.dong3dMetric === "factories") return p.dongFactoryCounts[d.name] ?? 0;
      return p.dongEvCounts[d.name] ?? 0;
    };
    const vals = DONG_POPULATION.map(metricValue);
    const maxVal = Math.max(1, ...vals);
    const minVal = Math.min(...vals);

    setSrc("dong-polys-src", {
      type: "FeatureCollection",
      features: DONG_POPULATION.map((d) => {
        const v = metricValue(d);
        const ratio = maxVal === minVal ? 0.5 : (v - minVal) / (maxVal - minVal);
        return {
          type: "Feature",
          properties: {
            name: d.name,
            active: p.activeDong === d.name,
            value: v,
            height: Math.round(45 + ratio * 220),
            color: interpolateHex(metricMeta.colorLow, metricMeta.colorHigh, ratio),
          },
          geometry: {
            type: "Polygon",
            coordinates: [ringToLngLat(DONG_BOUNDARIES[d.name])],
          },
        };
      }),
    });

    setSrc("dong-labels-src", {
      type: "FeatureCollection",
      features: DONG_POPULATION.map((d) => {
        const v = metricValue(d);
        return {
          type: "Feature",
          properties: {
            name: d.name,
            label: `${d.name}\n${v.toLocaleString("ko-KR")}${metricMeta.unit}`,
          },
          geometry: { type: "Point", coordinates: [d.lng, d.lat] },
        };
      }),
    });

    const dongVis = p.activeLayers.dong3d ? "visible" : "none";
    if (map.getLayer("dong-3d-prism")) map.setLayoutProperty("dong-3d-prism", "visibility", dongVis);
    if (map.getLayer("dong-3d-label")) map.setLayoutProperty("dong-3d-label", "visibility", dongVis);
    if (map.getLayer("dong-overview-labels")) {
      map.setLayoutProperty(
        "dong-overview-labels",
        "visibility",
        p.activeLayers.dong3d ? "none" : "visible",
      );
    }

    // 3-1b) 전기차 충전 타워 · 진료중 병원/약국/응급실 비콘 · 도서관 · 쉼터 · 도로 CCTV 3D 입체 기둥
    setSrc(
      "data-pillars-3d-src",
      buildDataPillarsGeoJSON({
        evEnabled: p.activeLayers.ev,
        evStations: p.evStations,
        medicalEnabled: p.activeLayers.medical,
        medicalOpen: p.medicalOpen,
        emergencyRooms: p.emergencyRooms,
        libraryEnabled: p.activeLayers.library,
        civicEnabled: p.activeLayers.civic,
        libraries: p.libraries,
        shelters: p.shelters,
        cctvEnabled: p.activeLayers.cctv,
        cctvs: p.cctvs,
      }),
    );

    // 3-2) 선택 해제 시 건물 하이라이트 비우기
    if (!p.pickedBuilding) {
      setSrc("picked-building-src", emptyFC());
    }

    // 3-3) 실시간 도로 소통 & 돌발 (교통상황 단독) & CCTV (CCTV 단독)
    if (map.getLayer("gits-traffic-layer")) {
      map.setLayoutProperty(
        "gits-traffic-layer",
        "visibility",
        p.activeLayers.traffic ? "visible" : "none",
      );
    }
    setSrc(
      "traffic-src",
      p.activeLayers.traffic
        ? {
            type: "FeatureCollection",
            // 관외 구간은 짧게 잘라 경계에서 멀수록 옅게 (fade 0..1)
            features: p.trafficSegments.flatMap((seg) =>
              fadeSegments(seg.path).map((part, i) => ({
                type: "Feature" as const,
                properties: { id: `${seg.key}:${i}`, level: seg.level, speed: seg.speed, fade: part.fade },
                geometry: { type: "LineString" as const, coordinates: part.coords },
              })),
            ),
          }
        : emptyFC(),
    );

    setSrc(
      "incidents-src",
      p.activeLayers.traffic
        ? {
            type: "FeatureCollection",
            features: p.incidents
              .filter((inc) => inc.lat != null && inc.lng != null)
              .map((inc) => ({
                type: "Feature",
                properties: { id: inc.id, type: inc.type },
                geometry: { type: "Point", coordinates: [inc.lng!, inc.lat!] },
              })),
          }
        : emptyFC(),
    );

    setSrc(
      "cctv-src",
      p.activeLayers.cctv
        ? {
            type: "FeatureCollection",
            features: p.cctvs.map((c) => ({
              type: "Feature",
              properties: { id: c.id, name: c.name, road: c.road },
              geometry: { type: "Point", coordinates: [c.lng, c.lat] },
            })),
          }
        : emptyFC(),
    );

    // 3-4) 추적 버스 노선 & 정류소 (양방향 X자 꼬임 제거 + 연속 구간별 LineString 분리)
    const displayTrackedChunks = collapseCenterlineForDisplay(p.trackedRoutePath);
    setSrc(
      "tracked-route-src",
      displayTrackedChunks.length > 0
        ? {
            type: "FeatureCollection",
            features: displayTrackedChunks
              .filter((chunk) => chunk.length >= 2)
              .map((chunk, idx) => ({
                type: "Feature",
                properties: { idx },
                geometry: {
                  type: "LineString",
                  coordinates: chunk.map(([lat, lng]) => [lng, lat]),
                },
              })),
          }
        : emptyFC(),
    );

    setSrc(
      "stops-src",
      p.activeLayers.transit
        ? {
            type: "FeatureCollection",
            features: p.busStops.map((s) => ({
              type: "Feature",
              properties: { id: s.stationId, name: s.name },
              geometry: { type: "Point", coordinates: [s.lng, s.lat] },
            })),
          }
        : emptyFC(),
    );

    // 3-5) 진료중 병원·약국
    setSrc(
      "medical-open-src",
      p.activeLayers.medical
        ? {
            type: "FeatureCollection",
            features: p.medicalOpen
              .filter((m) => m.lat != null && m.lng != null)
              .map((m) => ({
                type: "Feature",
                properties: { id: m.id, name: m.name, kind: m.kind },
                geometry: { type: "Point", coordinates: [m.lng!, m.lat!] },
              })),
          }
        : emptyFC(),
    );

    // 3-6) 전기차 충전소
    setSrc(
      "ev-src",
      p.activeLayers.ev
        ? {
            type: "FeatureCollection",
            features: p.evStations.map((ev) => ({
              type: "Feature",
              properties: { id: ev.id, name: ev.name, available: ev.available },
              geometry: { type: "Point", coordinates: [ev.lng, ev.lat] },
            })),
          }
        : emptyFC(),
    );

    // 3-7) 제조업·공장 분포
    setSrc(
      "factories-src",
      p.activeLayers.factories
        ? {
            type: "FeatureCollection",
            features: p.factories
              .filter((f) => f.lat != null && f.lng != null)
              .map((f) => ({
                type: "Feature",
                properties: {
                  name: f.name,
                  color: industryGroup(f.industry).color,
                },
                geometry: { type: "Point", coordinates: [f.lng!, f.lat!] },
              })),
          }
        : emptyFC(),
    );

    // 3-8) 쉼터·도서관·안양사랑페이 (도서관은 단독 필터 activeLayers.library 로 제어, 강설·한파 시 한파쉼터 자동 표시)
    const winterSafetyOn = isWinterSafetyActive(
      p.specialVisual?.winterSafety,
      p.weatherPrecip,
      p.weatherNow?.temp,
      p.weatherRain1h,
    );
    const visibleShelters = p.activeLayers.civic
      ? p.shelters
      : winterSafetyOn
        ? p.shelters.filter((s) => s.kind === "cold")
        : [];
    setSrc(
      "shelters-src",
      visibleShelters.length > 0
        ? {
            type: "FeatureCollection",
            features: visibleShelters.map((s) => ({
              type: "Feature",
              properties: { id: s.id, name: s.name },
              geometry: { type: "Point", coordinates: [s.lng, s.lat] },
            })),
          }
        : emptyFC(),
    );

    setSrc(
      "libraries-src",
      p.activeLayers.library
        ? {
            type: "FeatureCollection",
            features: p.libraries
              .filter((l) => l.lat != null && l.lng != null)
              .map((l) => ({
                type: "Feature",
                properties: { id: l.id, name: l.name },
                geometry: { type: "Point", coordinates: [l.lng!, l.lat!] },
              })),
          }
        : emptyFC(),
    );

    setSrc(
      "currency-src",
      p.activeLayers.civic
        ? {
            type: "FeatureCollection",
            features: p.localCurrency
              .filter((c) => c.lat != null && c.lng != null)
              .map((c) => ({
                type: "Feature",
                properties: { id: c.id, name: c.name },
                geometry: { type: "Point", coordinates: [c.lng!, c.lat!] },
              })),
          }
        : emptyFC(),
    );

    // 3-9) 카테고리 장소 (음식점·카페·병원·관공서·학교·마트 등)
    const KNOWN_PINS = new Set(["FD6", "CE7", "HP8", "PM9", "PO3", "SC4", "MT1"]);
    const selectedPlace = p.places.find((pl) => pl.id === p.selectedPlaceId);
    setSrc("places-selected-src", {
      type: "FeatureCollection",
      features: selectedPlace
        ? [
            {
              type: "Feature",
              properties: { id: selectedPlace.id, name: selectedPlace.name },
              geometry: { type: "Point", coordinates: [selectedPlace.lng, selectedPlace.lat] },
            },
          ]
        : [],
    });
    setSrc("places-src", {
      type: "FeatureCollection",
      features: p.places.filter((pl) => pl.id !== p.selectedPlaceId).map((pl) => ({
        type: "Feature",
        properties: {
          id: pl.id,
          name: pl.name,
          color: CATEGORY_MAP[pl.category]?.color ?? "#0284c7",
          iconKey: KNOWN_PINS.has(pl.category) ? `pin-${pl.category}` : "pin-default",
          rank: PLACE_RANK[pl.category] ?? 2,
        },
        geometry: { type: "Point", coordinates: [pl.lng, pl.lat] },
      })),
    });

    // 3-10) 1·4호선 8개역 배지 마커 (안양역은 실시간 ETA 포함, 나머지 7개역은 노선색 알약 배지)
    subwayMarkerRef.current?.remove();
    subwayMarkerRef.current = null;
    subwayEtaSpanRef.current = null;
    for (const m of stationMarkersRef.current) m.remove();
    stationMarkersRef.current = [];
    if (p.activeLayers.transit) {
      const { el, etaSpan } = createSubwayBadgeEl(
        p.subway,
        subwaySyncRef.current?.getNextArrivalEtaSec("up"),
        subwaySyncRef.current?.getNextArrivalEtaSec("down"),
      );
      subwayEtaSpanRef.current = etaSpan;
      lastSubwayBadgeMsRef.current = Date.now();
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        latestRef.current.onSelectSubway?.("안양");
      });
      subwayMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([ANYANG_STATION.lng, ANYANG_STATION.lat])
        .addTo(map);

      const otherStations: Array<{
        query: string;
        label: string;
        lines: ("1" | "4")[];
        lat: number;
        lng: number;
      }> = [
        { query: "석수", label: "석수역", lines: ["1"], lat: 37.43454, lng: 126.90256 },
        { query: "관악", label: "관악역", lines: ["1"], lat: 37.41912, lng: 126.90901 },
        { query: "명학", label: "명학역", lines: ["1"], lat: 37.38598, lng: 126.93517 },
        { query: "금정", label: "금정역", lines: ["1", "4"], lat: 37.37156, lng: 126.94383 },
        { query: "범계", label: "범계역", lines: ["4"], lat: 37.38982, lng: 126.9507 },
        { query: "평촌", label: "평촌역", lines: ["4"], lat: 37.39427, lng: 126.96387 },
        { query: "인덕원", label: "인덕원역", lines: ["4"], lat: 37.40163, lng: 126.97697 },
      ];
      for (const st of otherStations) {
        const pill = createRailStationPillEl(st.label, st.lines);
        pill.addEventListener("click", (ev) => {
          ev.stopPropagation();
          latestRef.current.onSelectSubway?.(st.query);
        });
        stationMarkersRef.current.push(
          new maplibregl.Marker({ element: pill, anchor: "bottom" })
            .setLngLat([st.lng, st.lat])
            .addTo(map),
        );
      }
    }

    // 3-11) 응급실 실시간 가용 병상 배지 마커 (소수 3~5곳이라 DOM 배지로 시인성 극대화)
    for (const m of emergencyMarkersRef.current) m.remove();
    emergencyMarkersRef.current = [];
    if (p.activeLayers.medical) {
      for (const room of p.emergencyRooms) {
        const el = document.createElement("div");
        const bedsText =
          room.beds == null ? "응급" : room.beds <= 0 ? "포화" : `${room.beds}병상`;
        const bg =
          room.beds == null ? "#64748b" : room.beds <= 0 ? "#dc2626" : room.beds <= 2 ? "#d97706" : "#15803d";
        el.style.cssText = `
          display:flex;align-items:center;gap:4px;
          padding:3px 8px 3px 6px;border-radius:999px;
          background:${bg};color:#fff;border:1px solid rgba(255,255,255,0.45);cursor:pointer;
          box-shadow:0 2px 8px rgba(15,23,42,0.26);font-size:11px;font-weight:700;white-space:nowrap;
          font-family:Pretendard,-apple-system,"Apple SD Gothic Neo",sans-serif;`;
        const ico = document.createElement("span");
        ico.style.cssText = "display:inline-flex;align-items:center";
        ico.innerHTML = MARKER_SVG.cross;
        const txt = document.createElement("span");
        txt.textContent = `${room.name.slice(0, 8)} · ${bedsText}`;
        el.append(ico, txt);
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          latestRef.current.onSelectEmergency?.(room);
        });
        emergencyMarkersRef.current.push(
          new maplibregl.Marker({ element: el, anchor: "bottom" })
            .setLngLat([room.lng, room.lat])
            .addTo(map),
        );
      }
    }

    // 3-12) 대표 명소 마커 (둘러보기 모드)
    for (const m of landmarkMarkersRef.current) m.remove();
    landmarkMarkersRef.current = [];
    for (const lm of p.landmarks) {
      const el = document.createElement("div");
      el.style.cssText = `
        display:flex;align-items:center;gap:5px;
        padding:3px 9px 3px 7px;border-radius:999px;
        background:rgba(255,255,255,0.94);color:#1e293b;border:1px solid rgba(15,23,42,0.14);
        box-shadow:0 2px 8px rgba(15,23,42,0.14);cursor:pointer;
        font-size:11px;font-weight:700;white-space:nowrap;
        font-family:Pretendard,-apple-system,"Apple SD Gothic Neo",sans-serif;`;
      const ico = document.createElement("span");
      ico.style.cssText = "display:inline-flex;align-items:center";
      ico.innerHTML = MARKER_SVG.landmark;
      const txt = document.createElement("span");
      txt.textContent = lm.name;
      el.append(ico, txt);
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        latestRef.current.onSelectLandmark?.(lm);
      });
      landmarkMarkersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: "bottom" })
          .setLngLat([lm.lng, lm.lat])
          .addTo(map),
      );
    }

    // 3-13) 내 위치 마커
    meMarkerRef.current?.remove();
    meMarkerRef.current = null;
    if (p.me) {
      meMarkerRef.current = new maplibregl.Marker({ element: createMeEl(), anchor: "center" })
        .setLngLat([p.me.lng, p.me.lat])
        .addTo(map);
    }
  };

  // ── 4. 실시간 3D 버스 · 6량 1호선 전동차 · 안양 상공 항공기 동기화 엔진 ────────
  const syncTransit3D = () => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const p = latestRef.current;
    const marks = busMarksRef.current;
    const keep = new Set<string>();
    const now = performance.now();
    const nowWallMs = Date.now();

    const transitVis = p.activeLayers.transit ? "visible" : "none";
    for (const lid of [
      "line1-track-casing",
      "line1-track-line",
      "line4-track-casing",
      "line4-track-line",
      "line4-underground-glow",
      "line4-underground-wall",
      "line4-underground-core",
      "line4-underground-over-dash",
      "line4-underground-station-ring",
      "line4-underground-label",
      "line1-stations-dots",
      "line1-stations-labels",
      "line4-stations-dots",
      "line4-stations-labels",
      "line4-portal-3d",
      "line4-portal-label",
      "stops-dots",
      "stops-points",
      "stops-labels",
    ]) {
      if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", transitVis);
    }
    for (const lid of ["bus-routes-casing", "bus-routes-line"]) {
      if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", "none");
    }

    const flightsVis = p.activeLayers.flights ? "visible" : "none";
    for (const lid of ["aircraft-trail", "aircraft-shadow", "aircraft-icons"]) {
      if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", flightsVis);
    }

    const setSrc = (id: string, data: GeoJSON.FeatureCollection) => {
      const src = map.getSource(id) as GeoJSONSource | undefined;
      if (src) src.setData(data);
    };

    // 도로 위에는 교통혼잡도만 표시되도록 전체 버스 노선망은 비워 둔다.
    // (개별 버스/노선 선택 시 tracked-route-src 로 단일 경로만 표시)
    setSrc("bus-routes-src", emptyFC());

    /** 1회 폴링 누락(허브 간 공백 등) 시 급작스러운 점멸을 막는 관성 유예 (ms) */
    const GRACE_COAST_MS = 24_000;
    /** 기점·종점 장기 정차/고스트 단말 판정 기준 (신규 폴링 4회 연속 정지 & 140초 이상) */
    const GHOST_PARKED_POLLS = 4;
    const GHOST_PARKED_MS = 140_000;
    /** 안양 경계 이탈(폴리라인 말단 도달) 후 정리 대기 (ms) */
    const BORDER_EXIT_EVICT_MS = 26_000;

    if (p.activeLayers.transit) {
      for (const route of p.busPositions) {
        const segs = p.busPaths[route.routeId];
        const hasSegs = Boolean(segs && segs.length > 0);
        const routeObsMs = resolveObservedAtMs(route.observedAt, route.updatedAt, nowWallMs);

        for (const b of route.positions) {
          const key = `${route.routeId}:${b.vehicleNo || `${b.lat.toFixed(4)},${b.lng.toFixed(4)}`}`;
          keep.add(key);
          const to: LatLng = [b.lat, b.lng];
          const prefHeading = b.heading ?? null;
          const stateCd = b.stateCd ?? null;
          const stopGapM = b.stopGapM ?? null;
          const prev = marks.get(key);

          if (!prev) {
            const snapped = hasSegs ? snapWithHeading(segs!, to, prefHeading) : null;
            const stopPos = snapped ? snapped.pos : to;
            const stopAnchor = snapped ? snapped.anchor : null;
            const initSpeed = defaultBusSpeedMps(route.category);
            const trafficFactor = sampleTrafficSpeedFactor(stopPos, trafficGridRef.current);
            const cal =
              hasSegs && stopAnchor
                ? computeCalibratedBusPos({
                    segs: segs!,
                    stopPos,
                    anchor: stopAnchor,
                    preferredHeading: prefHeading,
                    observedAtMs: routeObsMs,
                    nowWallMs,
                    speedMps: initSpeed,
                    category: route.category,
                    stateCd,
                    stopGapM,
                    trafficFactor,
                  })
                : null;
            const startPos = cal ? cal.pos : stopPos;
            const startAnchor = cal ? cal.anchor : stopAnchor;
            marks.set(key, {
              routeId: route.routeId,
              routeName: route.routeName,
              category: route.category,
              crowded: b.crowded ?? null,
              lowPlate: Boolean(b.lowPlate),
              nodeName: b.nodeName ?? "",
              nodeOrder: b.nodeOrder ?? null,
              rawTo: to,
              fallbackTarget: startPos,
              shown: startPos,
              stopPos,
              stopAnchor,
              heading: cal ? cal.heading : snapped ? snapped.heading : (prefHeading ?? 0),
              preferredHeading: prefHeading,
              anchor: startAnchor,
              snappedToRoad: Boolean(snapped),
              observedAtMs: routeObsMs,
              lastPollObsMs: routeObsMs,
              stallCount: 0,
              maxForwardM: cal?.forwardM ?? 0,
              lastMovedWallMs: nowWallMs,
              consecutiveSamePolls: 0,
              missedSinceWallMs: null,
              reachedEndWallMs: cal?.reachedEnd ? nowWallMs : null,
              stateCd,
              stopGapM,
              speedMps: initSpeed,
              speedSamples: [],
              curSpeedMps: cal?.saturated || stateCd === 1 ? 0 : initSpeed * trafficFactor * 0.85,
              lastFrameMs: now,
            });
          } else {
            const nextNodeName = b.nodeName ?? "";
            const nextNodeOrder = b.nodeOrder ?? null;
            const moved =
              Math.hypot(to[0] - prev.rawTo[0], to[1] - prev.rawTo[1]) > 0.00014 ||
              (nextNodeOrder != null && prev.nodeOrder != null && nextNodeOrder !== prev.nodeOrder);

            prev.routeName = route.routeName;
            prev.category = route.category ?? prev.category;
            prev.crowded = b.crowded ?? null;
            prev.lowPlate = Boolean(b.lowPlate);
            prev.nodeName = nextNodeName;
            prev.nodeOrder = nextNodeOrder ?? prev.nodeOrder;
            prev.stateCd = stateCd;
            prev.stopGapM = stopGapM ?? prev.stopGapM;
            prev.missedSinceWallMs = null;
            if (prefHeading != null) prev.preferredHeading = prefHeading;

            if (moved) {
              const snapped = hasSegs
                ? snapWithHeading(segs!, to, prev.preferredHeading, prev.stopAnchor ?? prev.anchor)
                : null;
              const newStopPos = snapped ? snapped.pos : to;
              const newStopAnchor = snapped ? snapped.anchor : null;

              // 직전 확인 정류소 → 새 정류소 간 실측 도로 거리를 최근 3구간 누적 표정속도에 반영
              const dtObsSec = Math.max(1, (routeObsMs - prev.observedAtMs) / 1000);
              const stopToStopRun =
                hasSegs && prev.stopAnchor
                  ? planRun(segs!, prev.stopPos, newStopPos, {
                      preferredHeading: prev.preferredHeading,
                      prevAnchor: prev.stopAnchor,
                    })
                  : null;
              const measuredRoadM = stopToStopRun
                ? stopToStopRun.length
                : distM(prev.stopPos, newStopPos);
              const speedUpdate = recordBusSpeedSample(
                prev.speedMps,
                prev.speedSamples,
                measuredRoadM,
                dtObsSec,
                prev.category,
              );
              prev.speedMps = speedUpdate.speedMps;
              prev.speedSamples = speedUpdate.samples;

              prev.rawTo = to;
              prev.fallbackTarget = newStopPos;
              prev.stopPos = newStopPos;
              prev.stopAnchor = newStopAnchor;
              prev.observedAtMs = routeObsMs;
              prev.lastPollObsMs = routeObsMs;
              prev.stallCount = 0;
              prev.maxForwardM = 0;
              prev.lastMovedWallMs = nowWallMs;
              prev.consecutiveSamePolls = 0;
              prev.reachedEndWallMs = null;
              prev.snappedToRoad = Boolean(snapped);

              // 아직 도로 앵커가 없던 경우(폴리라인 지연 로드)만 현재 위치를 도로에 안착시킨다.
              // 이미 도로 위를 주행 중이면 탄성 속도 제어기가 물리 속도·가감속 한계 내에서 부드럽게 합류한다.
              if (hasSegs && newStopAnchor && !prev.anchor) {
                const trafficFactor = sampleTrafficSpeedFactor(newStopPos, trafficGridRef.current);
                const cal = computeCalibratedBusPos({
                  segs: segs!,
                  stopPos: newStopPos,
                  anchor: newStopAnchor,
                  preferredHeading: prev.preferredHeading,
                  observedAtMs: routeObsMs,
                  nowWallMs,
                  speedMps: prev.speedMps,
                  category: prev.category,
                  stateCd,
                  stopGapM: prev.stopGapM,
                  stallCount: 0,
                  trafficFactor,
                });
                prev.shown = cal.pos;
                prev.heading = cal.heading;
                prev.anchor = cal.anchor;
                prev.maxForwardM = cal.forwardM;
                prev.lastFrameMs = now;
              }
            } else {
              // 동일 정류소 유지: 신규 상류 폴링에서도 이동이 없으면 정체 카운트만 완만히 올리고
              // 이미 도달한 maxForwardM 뒤로 되감지 않아 도로 위 급정지(멈춤) 현상을 차단한다.
              if (routeObsMs > prev.lastPollObsMs + 5_000) {
                prev.lastPollObsMs = routeObsMs;
                prev.stallCount = Math.min(6, prev.stallCount + 1);
                prev.consecutiveSamePolls += 1;
              }
              // 차고지·종점 장기 정차 또는 멈춘 고스트 단말 차량은 한참 뒤 갑자기 사라지지 않도록 조기 정리
              if (
                prev.consecutiveSamePolls >= GHOST_PARKED_POLLS &&
                nowWallMs - prev.lastMovedWallMs >= GHOST_PARKED_MS
              ) {
                marks.delete(key);
                keep.delete(key);
                continue;
              }
              if (hasSegs && !prev.snappedToRoad) {
                // 노선 폴리라인이 버스 위치보다 늦게 도착한 경우 즉시 도로 차선과 지연 보정 좌표에 안착
                const snapped = snapWithHeading(segs!, prev.rawTo, prev.preferredHeading);
                if (snapped) {
                  const trafficFactor = sampleTrafficSpeedFactor(snapped.pos, trafficGridRef.current);
                  const cal = computeCalibratedBusPos({
                    segs: segs!,
                    stopPos: snapped.pos,
                    anchor: snapped.anchor,
                    preferredHeading: prev.preferredHeading,
                    observedAtMs: prev.observedAtMs,
                    nowWallMs,
                    speedMps: prev.speedMps,
                    category: prev.category,
                    stateCd: prev.stateCd,
                    stopGapM: prev.stopGapM,
                    stallCount: prev.stallCount,
                    trafficFactor,
                    minForwardM: prev.maxForwardM,
                  });
                  prev.stopPos = snapped.pos;
                  prev.stopAnchor = snapped.anchor;
                  prev.fallbackTarget = cal.pos;
                  prev.shown = cal.pos;
                  prev.heading = cal.heading;
                  prev.anchor = cal.anchor;
                  prev.maxForwardM = Math.max(prev.maxForwardM, cal.forwardM);
                  prev.snappedToRoad = true;
                  prev.lastFrameMs = now;
                }
              }
            }
          }
        }
      }
    }

    for (const [k, item] of marks.entries()) {
      if (!p.activeLayers.transit) {
        marks.delete(k);
        continue;
      }
      if (!keep.has(k)) {
        // 경계 말단에 도달했거나 정차 중이던 버스는 즉시 제거하고,
        // 시내 정상 주행 중 일시 누락된 차량만 최대 24초(1폴링 유예) 부드럽게 관성 주행한다.
        if (item.reachedEndWallMs != null || item.consecutiveSamePolls >= 2) {
          marks.delete(k);
        } else if (item.missedSinceWallMs == null) {
          item.missedSinceWallMs = nowWallMs;
        } else if (nowWallMs - item.missedSinceWallMs >= GRACE_COAST_MS) {
          marks.delete(k);
        }
      }
    }

    const renderVehiclesFrame = (perfNow: number): boolean => {
      const m = mapRef.current;
      if (!m || !readyRef.current) return false;
      const cur = latestRef.current;
      const batch: Vehicle3DBatch = {
        shadows: [],
        extrusions: [],
        labels: [],
        undergroundGlows: [],
        undergroundExtrusions: [],
        undergroundLabels: [],
      };
      const frameWallMs = Date.now();
      let anyBusMoving = false;

      if (cur.activeLayers.transit) {
        const z = m.getZoom();
        const busZoomScale = Math.max(0.85, Math.min(2.8, Math.pow(2, 14.9 - z) * 0.92));
        const trainZoomScale = Math.max(0.95, Math.min(3.4, Math.pow(2, 15.6 - z) * 0.95));
        const compactFleet = marks.size > 60 && z < 13.8;
        const trafficGrid = trafficGridRef.current;
        const toEvict: string[] = [];

        for (const [key, item] of marks.entries()) {
          // 1회 폴링 누락 유예 만료 시 깔끔히 제거
          if (item.missedSinceWallMs != null && frameWallMs - item.missedSinceWallMs >= GRACE_COAST_MS) {
            toEvict.push(key);
            continue;
          }

          const segs = cur.busPaths[item.routeId];
          const hasSegs = Boolean(segs && segs.length > 0);
          const dtSec = Math.max(0.016, Math.min(0.45, (perfNow - item.lastFrameMs) / 1000));
          item.lastFrameMs = perfNow;

          const trafficFactor = sampleTrafficSpeedFactor(item.shown, trafficGrid);

          if (hasSegs && item.stopAnchor && item.anchor) {
            // 단일 연속 탄성 속도 제어: maxForwardM 하한으로 목표 되감기(급정지 멈춤)를 원천 차단
            const cal = computeCalibratedBusPos({
              segs: segs!,
              stopPos: item.stopPos,
              anchor: item.stopAnchor,
              preferredHeading: item.preferredHeading,
              observedAtMs: item.observedAtMs,
              nowWallMs: frameWallMs,
              speedMps: item.speedMps,
              category: item.category,
              stateCd: item.stateCd,
              stopGapM: item.stopGapM,
              stallCount: item.stallCount,
              trafficFactor,
              minForwardM: item.maxForwardM,
            });
            item.maxForwardM = Math.max(item.maxForwardM, cal.forwardM);

            // 노선 안양 구간 말단(시 경계)에 도달한 채 26초 이상 새 정류소가 없으면 시외 이탈로 정리
            if (cal.reachedEnd) {
              if (item.reachedEndWallMs == null) {
                item.reachedEndWallMs = frameWallMs;
              } else if (frameWallMs - item.reachedEndWallMs >= BORDER_EXIT_EVICT_MS) {
                toEvict.push(key);
                continue;
              }
            } else {
              item.reachedEndWallMs = null;
            }

            const step = stepElasticBusPhysics({
              segs: segs!,
              currentAnchor: item.anchor,
              currentPos: item.shown,
              currentHeading: item.heading,
              currentSpeedMps: item.curSpeedMps,
              targetAnchor: cal.anchor,
              targetPos: cal.pos,
              targetHeading: cal.heading,
              targetSaturated: cal.saturated,
              cruiseSpeedMps: item.speedMps,
              trafficFactor,
              category: item.category,
              dtSec,
            });
            item.shown = step.pos;
            item.heading = step.snapped
              ? step.heading
              : stepAngleDeg(item.heading, step.heading, 200 * dtSec);
            item.anchor = step.anchor;
            item.curSpeedMps = step.speedMps;
            // 정류소 승하차 체류(stateCd=1) 중인 버스도 체류 종료 후 즉시 재출발하도록 루프 유지
            const inDwell = item.stateCd === 1 && frameWallMs - item.observedAtMs < 10_000;
            if (step.moving || inDwell) {
              anyBusMoving = true;
            }
          } else {
            // 도로 폴리라인이 아직 없는 예외 노선 폴백:
            // 장거리(>55m)는 건물을 사선으로 가로지르지 않도록 즉시 목표 정류소에 안착하고,
            // 근거리(<=55m) 이동 시에는 실제 이동 벡터(bearingDeg)와 차체 각도를 일치시켜 게걸음 사선 주행을 차단한다.
            const directDist = distM(item.shown, item.fallbackTarget);
            if (directDist > 55) {
              item.shown = item.fallbackTarget;
              if (item.preferredHeading != null) item.heading = item.preferredHeading;
              item.curSpeedMps = 0;
            } else if (directDist > 1.2) {
              const capV = Math.min(12, maxPhysicalSpeedMps(item.category));
              const stepM = Math.min(directDist, capV * dtSec);
              const ratio = stepM / directDist;
              const nextPos: LatLng = [
                item.shown[0] + (item.fallbackTarget[0] - item.shown[0]) * ratio,
                item.shown[1] + (item.fallbackTarget[1] - item.shown[1]) * ratio,
              ];
              const moveHeading = bearingDeg(item.shown, nextPos);
              item.heading = stepAngleDeg(item.heading, moveHeading, 200 * dtSec);
              item.shown = nextPos;
              if (directDist - stepM > 1.0) {
                anyBusMoving = true;
              }
            }
          }

          appendBus3D(
            batch,
            {
              key,
              routeId: item.routeId,
              routeName: item.routeName,
              category: item.category,
              lat: item.shown[0],
              lng: item.shown[1],
              heading: item.heading,
              crowded: item.crowded,
              lowPlate: item.lowPlate,
              nodeName: item.nodeName,
            },
            busZoomScale,
            compactFleet,
            celestialShadowRef.current,
          );
        }

        for (const k of toEvict) marks.delete(k);

        if (!subwaySyncRef.current) subwaySyncRef.current = new SubwayTrackSync();
        if (!subwaySync4Ref.current) subwaySync4Ref.current = new SubwayTrackSync();
        const subNowMs = Date.now();
        const railUnder = (cur.specialVisual ?? DEFAULT_SPECIAL_VISUAL).railUnderground;
        const synced1: SyncedSubwayTrain[] = appendSubwayTrains3D(
          batch,
          cur.subway,
          subNowMs,
          trainZoomScale,
          subwaySyncRef.current,
          railUnder,
        );
        const synced4: SyncedSubwayTrain[] = appendLine4Trains3D(
          batch,
          cur.subway,
          subNowMs,
          trainZoomScale,
          subwaySync4Ref.current,
        );
        const ugLayer = undergroundWebglRef.current;
        if (ugLayer) {
          ugLayer.setLiveTrains({ line1: synced1, line4: synced4, zoomScale: trainZoomScale });
          if (ugLayer.isActive()) m.triggerRepaint();
        }

        // 안양역 1호선 배지 도착시간을 3D 열차 실제 선로 위치와 2초 주기로 실시간 동기화
        if (subwayEtaSpanRef.current && subNowMs - lastSubwayBadgeMsRef.current >= 2_000) {
          lastSubwayBadgeMsRef.current = subNowMs;
          const nextText = formatSubwayBadgeEtaText(
            cur.subway,
            subNowMs,
            subwaySyncRef.current.getNextArrivalEtaSec("up"),
            subwaySyncRef.current.getNextArrivalEtaSec("down"),
          );
          if (subwayEtaSpanRef.current.textContent !== nextText) {
            subwayEtaSpanRef.current.textContent = nextText;
            subwayEtaSpanRef.current.style.display = nextText ? "" : "none";
          }
        }
      } else {
        const ugLayer = undergroundWebglRef.current;
        if (ugLayer) {
          ugLayer.setLiveTrains({ line1: [], line4: [], zoomScale: 1 });
          if (ugLayer.isActive()) m.triggerRepaint();
        }
      }

      const shadowSrc = m.getSource("vehicles-shadow-src") as GeoJSONSource | undefined;
      const extrudeSrc = m.getSource("vehicles-3d-src") as GeoJSONSource | undefined;
      const labelSrc = m.getSource("vehicles-labels-src") as GeoJSONSource | undefined;
      const ugGlowSrc = m.getSource("vehicles-underground-glow-src") as GeoJSONSource | undefined;
      const ugExtrudeSrc = m.getSource("vehicles-underground-3d-src") as GeoJSONSource | undefined;
      const ugLabelSrc = m.getSource("vehicles-underground-labels-src") as GeoJSONSource | undefined;
      if (shadowSrc) shadowSrc.setData({ type: "FeatureCollection", features: batch.shadows });
      if (extrudeSrc) extrudeSrc.setData({ type: "FeatureCollection", features: batch.extrusions });
      if (labelSrc) labelSrc.setData({ type: "FeatureCollection", features: batch.labels });
      if (ugGlowSrc) {
        ugGlowSrc.setData({ type: "FeatureCollection", features: batch.undergroundGlows ?? [] });
      }
      if (ugExtrudeSrc) {
        ugExtrudeSrc.setData({
          type: "FeatureCollection",
          features: batch.undergroundExtrusions ?? [],
        });
      }
      if (ugLabelSrc) {
        ugLabelSrc.setData({ type: "FeatureCollection", features: batch.undergroundLabels ?? [] });
      }

      // ── 안양시 관내 상공 실시간 항공기 60fps 항적 보간 + 고도 그림자 시차 렌더 ──
      const trailFeatures: GeoJSON.Feature[] = [];
      const airShadowFeatures: GeoJSON.Feature[] = [];
      const airIconFeatures: GeoJSON.Feature[] = [];
      const liveFlights = cur.activeLayers.flights ? (cur.aircraft ?? []) : [];

      if (liveFlights.length > 0) {
        const pitchRatio = Math.sin((m.getPitch() * Math.PI) / 180);
        for (const a of liveFlights) {
          const dtFlight = Math.max(0, Math.min(35, (frameWallMs - a.observedAt) / 1000));
          const speedMps = (a.speedKmh * 1000) / 3600;
          const rad = (a.heading * Math.PI) / 180;
          const cosLat = Math.max(0.2, Math.cos((a.lat * Math.PI) / 180));
          const curLat = a.lat + (Math.cos(rad) * speedMps * dtFlight) / 111_132;
          const curLng = a.lng + (Math.sin(rad) * speedMps * dtFlight) / (111_320 * cosLat);

          // 고도(altM)와 3D 기울기(pitch)에 따른 항공기-지면 그림자 시차 오프셋
          const altNorm = Math.min(1, Math.max(0.12, a.altM / 9_000));
          const shadowLat = curLat - 0.0022 * altNorm * (0.55 + pitchRatio);
          const shadowLng = curLng + 0.0028 * altNorm;

          // 뒤쪽 비행운 항적 (~1.6km)
          const trailM = Math.min(2_200, Math.max(900, speedMps * 12));
          const tailLat = curLat - (Math.cos(rad) * trailM) / 111_132;
          const tailLng = curLng - (Math.sin(rad) * trailM) / (111_320 * cosLat);
          trailFeatures.push({
            type: "Feature",
            geometry: {
              type: "LineString",
              coordinates: [
                [tailLng, tailLat],
                [curLng, curLat],
              ],
            },
            properties: { icao: a.icao, segKind: "past" },
          });

          // 안양 진입 예정 항공기는 전방 예상 항로도 점선으로 미리 표시
          if (!a.inAnyang) {
            const leadM = Math.min(3_200, Math.max(1_400, speedMps * 18));
            const leadLat = curLat + (Math.cos(rad) * leadM) / 111_132;
            const leadLng = curLng + (Math.sin(rad) * leadM) / (111_320 * cosLat);
            trailFeatures.push({
              type: "Feature",
              geometry: {
                type: "LineString",
                coordinates: [
                  [curLng, curLat],
                  [leadLng, leadLat],
                ],
              },
              properties: { icao: a.icao, segKind: "future" },
            });
          }

          airShadowFeatures.push({
            type: "Feature",
            geometry: { type: "Point", coordinates: [shadowLng, shadowLat] },
            properties: { icao: a.icao, heading: a.heading },
          });

          const vArrow =
            a.verticalStatus === "climbing"
              ? " ↗"
              : a.verticalStatus === "descending"
                ? " ↘"
                : "";
          const altKm = a.altM >= 1000 ? `${(a.altM / 1000).toFixed(1)}km` : `${a.altM}m`;
          const shortAirline =
            a.airline && a.airline !== "민간/국제 항공편" && a.airline !== "국내 등록 항공기"
              ? a.airline.replace(/항공$/, "")
              : "";
          const label = shortAirline
            ? `${shortAirline} ${a.callsign}\n${altKm}${vArrow}`
            : `${a.callsign}\n${altKm}${vArrow}`;

          airIconFeatures.push({
            type: "Feature",
            geometry: { type: "Point", coordinates: [curLng, curLat] },
            properties: {
              icao: a.icao,
              callsign: a.callsign,
              airline: a.airline,
              altM: a.altM,
              speedKmh: a.speedKmh,
              inAnyang: a.inAnyang,
              heading: a.heading,
              label,
            },
          });
        }
      }

      const trailSrc = m.getSource("aircraft-trail-src") as GeoJSONSource | undefined;
      const airShSrc = m.getSource("aircraft-shadow-src") as GeoJSONSource | undefined;
      const airIcSrc = m.getSource("aircraft-icon-src") as GeoJSONSource | undefined;
      if (trailSrc) trailSrc.setData({ type: "FeatureCollection", features: trailFeatures });
      if (airShSrc) airShSrc.setData({ type: "FeatureCollection", features: airShadowFeatures });
      if (airIcSrc) airIcSrc.setData({ type: "FeatureCollection", features: airIconFeatures });

      return anyBusMoving || liveFlights.length > 0;
    };

    renderVehiclesRef.current = () => {
      renderVehiclesFrame(performance.now());
    };

    // 즉시 1프레임 갱신
    const initiallyMoving = renderVehiclesFrame(now);
    lastVehicleDrawRef.current = now;

    const hasSubwayData = (s: SubwayPayload | null) =>
      Boolean(
        s &&
          ((s.trains && s.trains.length > 0) ||
            (s.trainsLine4 && s.trainsLine4.length > 0) ||
            s.up.length > 0 ||
            s.down.length > 0),
      );
    const hasLiveSubway = Boolean(
      p.activeLayers.transit &&
        (hasSubwayData(p.subway) ||
          subwaySyncRef.current?.hasActive() ||
          subwaySync4Ref.current?.hasActive()),
    );
    const hasLiveFlights = Boolean(p.activeLayers.flights && (p.aircraft?.length ?? 0) > 0);

    if (
      (!p.activeLayers.transit && !hasLiveFlights) ||
      (!initiallyMoving && !hasLiveSubway && !hasLiveFlights)
    ) {
      if (busRafRef.current != null) {
        cancelAnimationFrame(busRafRef.current);
        busRafRef.current = null;
      }
      return;
    }

    // 이동 중인 3D 버스 · 1·4호선 전동차 · 안양 상공 항공기가 있으면 GPU 애니메이션 루프 가동
    if (busRafRef.current == null) {
      const tick = (t: number) => {
        const cur = latestRef.current;
        const flightsActive = Boolean(cur.activeLayers.flights && (cur.aircraft?.length ?? 0) > 0);
        if ((!cur.activeLayers.transit && !flightsActive) || !readyRef.current) {
          busRafRef.current = null;
          return;
        }
        const subwayActive = Boolean(
          cur.activeLayers.transit &&
            (hasSubwayData(cur.subway) ||
              subwaySyncRef.current?.hasActive() ||
              subwaySync4Ref.current?.hasActive()),
        );
        if (document.hidden) {
          busRafRef.current = requestAnimationFrame(tick);
          return;
        }
        const budget = resolvePowerBudget(cur.quality, lowBatteryRef.current);
        const minInterval =
          busMarksRef.current.size > 80
            ? budget.vehicleBusyIntervalMs
            : budget.vehicleMinIntervalMs;
        if (t - lastVehicleDrawRef.current < minInterval) {
          busRafRef.current = requestAnimationFrame(tick);
          return;
        }
        lastVehicleDrawRef.current = t;
        const stillMoving = renderVehiclesFrame(t);
        busRafRef.current =
          stillMoving || subwayActive || flightsActive ? requestAnimationFrame(tick) : null;
      };
      busRafRef.current = requestAnimationFrame(tick);
    }
  };

  // 품질·조명·환경·레이어 가시성 변경 반영
  useEffect(() => {
    if (!mapReady) return;
    applyQualityAndEnv();
  }, [
    mapReady,
    quality,
    lightingMood,
    sunTimeMinutes,
    activeLayers.buildings,
    activeLayers.terrain,
    activeLayers.anyang9,
    activeLayers.redev,
    airGrade,
    weatherPrecip,
    weatherNow,
    weatherRain1h,
    weatherAlertsCount,
    specialVisual,
    dimOutside,
  ]);

  // 보는 내내 태양·달 위치와 일출·일몰 조명이 실시간 경과에 따라 움직이도록 60초마다 재동기화
  useEffect(() => {
    if (!mapReady || sunTimeMinutes != null) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) applyQualityAndEnv();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [mapReady, sunTimeMinutes]);

  // 디지털 트윈: 간선도로와 (켜져 있으면) 소통선 위로 빛줄기를 흘린다. 트윈일 때만 돈다
  useEffect(() => {
    if (!mapReady || lightingMood !== "twin") return;
    const layers = activeLayers.traffic ? ["twin-road-flow", "traffic-flow"] : ["twin-road-flow"];
    let frame = 0;
    const timer = window.setInterval(() => {
      const map = mapRef.current;
      if (!map || document.hidden) return;
      frame = (frame + 1) % FLOW_DASH_FRAMES.length;
      for (const id of layers) {
        if (map.getLayer(id)) map.setPaintProperty(id, "line-dasharray", FLOW_DASH_FRAMES[frame]);
      }
    }, FLOW_FRAME_MS);
    return () => window.clearInterval(timer);
  }, [mapReady, lightingMood, activeLayers.traffic]);

  // 안양천·학의천 수변 물결 흐름(shimmer) 연출
  useEffect(() => {
    if (!mapReady || !activeLayers.vision) return;
    let frame = 0;
    const timer = window.setInterval(() => {
      const map = mapRef.current;
      if (!map || document.hidden) return;
      frame = (frame + 1) % FLOW_DASH_FRAMES.length;
      if (map.getLayer("vision-eco-shimmer")) {
        map.setPaintProperty("vision-eco-shimmer", "line-dasharray", FLOW_DASH_FRAMES[frame]);
      }
    }, Math.max(260, FLOW_FRAME_MS * 2));
    return () => window.clearInterval(timer);
  }, [mapReady, activeLayers.vision]);

  // 미래 철도망(GTX-C·인동선·월판선) 및 4대 산·2대 호수 등산·산책로 가시성·선택 강조·야간 라벨 대비 동기화
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const railVis = activeLayers.futureRail ? "visible" : "none";
    for (const lid of [
      "future-rail-glow",
      "future-rail-casing",
      "future-rail-line",
      "future-rail-line-labels",
      "future-rail-station-halo",
      "future-rail-stations-dots",
      "future-rail-stations-labels",
    ]) {
      if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", railVis);
    }

    const trailVis = activeLayers.trails ? "visible" : "none";
    for (const lid of [
      "trails-casing",
      "trails-line",
      "trails-anchors-halo",
      "trails-anchors-dots",
      "trails-anchors-labels",
    ]) {
      if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", trailVis);
    }

    const visionVis = activeLayers.vision ? "visible" : "none";
    for (const lid of [
      "vision-eco-glow",
      "vision-eco-line",
      "vision-eco-shimmer",
      "vision-zone-fill",
      "vision-zone-ring",
      "vision-beacons-3d",
      "vision-hubs-dots",
      "vision-hubs-labels",
    ]) {
      if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", visionVis);
    }
    for (const lid of ["vision-axis-glow", "vision-axis-line"]) {
      if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", "none");
    }

    const sv = specialVisual ?? DEFAULT_SPECIAL_VISUAL;
    const setVis = (ids: string[], on: boolean) => {
      const vis = on ? "visible" : "none";
      for (const lid of ids) {
        if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", vis);
      }
    };
    setVis(
      [
        "line4-track-casing",
        "line4-track-line",
        "line4-underground-glow",
        "line4-underground-wall",
        "line4-underground-core",
        "line4-underground-over-dash",
        "line4-underground-station-ring",
        "line4-underground-label",
      ],
      activeLayers.transit,
    );
    setVis(["district-contrast-fill", "district-contrast-line"], sv.districtContrast);
    setVis(["rail-underground-park-glow", "rail-underground-park-core"], sv.railUnderground);
    setVis(["indeogwon-quad-rings", "indeogwon-quad-label"], sv.railXray || activeLayers.futureRail);
    setVis(
      ["apap-zone-fill", "apap-walk-line", "apap-artworks-dots", "apap-artworks-labels"],
      activeLayers.anyang9 || sv.apapZone,
    );
    setVis(["anyang9-dots", "anyang9-labels"], activeLayers.anyang9);
    setVis(
      ["redev-districts-fill", "redev-districts-outline", "redev-districts-labels"],
      activeLayers.redev || sv.redevMassProgress > 0,
    );
    setVis(["life-rhythm-fill", "life-rhythm-ring", "life-rhythm-labels"], sv.lifeRhythm !== "off");
    setVis(
      ["safe-home-glow", "safe-home-line", "safe-home-center", "safe-home-center-label"],
      sv.safeHome,
    );
    setVis(
      ["river-points-dots", "river-points-labels"],
      activeLayers.vision || sv.riverSeason !== "auto",
    );

    (map.getSource("life-rhythm-src") as GeoJSONSource | undefined)?.setData(
      buildLifeRhythmGeoJSON(sv.lifeRhythm),
    );
    (map.getSource("future-rail-lines-src") as GeoJSONSource | undefined)?.setData(
      buildFutureRailLinesGeoJSON(selectedFutureRailLineId),
    );
    (map.getSource("future-rail-stations-src") as GeoJSONSource | undefined)?.setData(
      buildFutureRailStationsGeoJSON(selectedFutureRailStationId),
    );
    (map.getSource("trails-lines-src") as GeoJSONSource | undefined)?.setData(
      buildTrailsLinesGeoJSON(selectedTrailId),
    );
    (map.getSource("trails-anchors-src") as GeoJSONSource | undefined)?.setData(
      buildTrailAnchorsGeoJSON(selectedTrailId),
    );
    (map.getSource("vision-zones-src") as GeoJSONSource | undefined)?.setData(
      buildVisionZonesGeoJSON(selectedVisionHubId),
    );
    (map.getSource("vision-beacons-src") as GeoJSONSource | undefined)?.setData(
      buildVisionBeacons3DGeoJSON(selectedVisionHubId),
    );
    (map.getSource("vision-hubs-src") as GeoJSONSource | undefined)?.setData(
      buildVisionHubPointsGeoJSON(selectedVisionHubId),
    );

    const resolvedMood = resolveLightingMood(lightingMood);
    const isDark = resolvedMood === "night" || resolvedMood === "twin";
    const halo = isDark ? "rgba(15, 23, 42, 0.94)" : "rgba(255, 255, 255, 0.96)";
    if (map.getLayer("future-rail-stations-labels")) {
      map.setPaintProperty(
        "future-rail-stations-labels",
        "text-color",
        isDark ? "#f8fafc" : (["get", "color"] as ExpressionSpecification),
      );
      map.setPaintProperty("future-rail-stations-labels", "text-halo-color", halo);
    }
    if (map.getLayer("future-rail-line-labels")) {
      map.setPaintProperty("future-rail-line-labels", "text-halo-color", halo);
    }
    if (map.getLayer("trails-anchors-labels")) {
      map.setPaintProperty("trails-anchors-labels", "text-color", isDark ? "#ecfdf5" : "#065f46");
      map.setPaintProperty("trails-anchors-labels", "text-halo-color", halo);
    }
    if (map.getLayer("vision-hubs-labels")) {
      map.setPaintProperty(
        "vision-hubs-labels",
        "text-color",
        isDark ? "#f8fafc" : (["get", "labelColor"] as ExpressionSpecification),
      );
      map.setPaintProperty("vision-hubs-labels", "text-halo-color", halo);
    }
    const labelColorPairs: [string, string, string][] = [
      ["indeogwon-quad-label", "#67e8f9", "#0e7490"],
      ["apap-artworks-labels", "#f5d0fe", "#86198f"],
      ["anyang9-labels", "#f8fafc", "#1e293b"],
      ["redev-districts-labels", "#fde68a", "#92400e"],
      ["life-rhythm-labels", "#f8fafc", "#0f172a"],
      ["safe-home-center-label", "#e0f2fe", "#0369a1"],
      ["river-points-labels", "#bae6fd", "#075985"],
      ["winter-safety-labels", "#fde68a", "#92400e"],
      ["line4-portal-label", "#7dd3fc", "#0369a1"],
      ["line4-underground-label", "#7dd3fc", "#0369a1"],
    ];
    for (const [lid, darkCol, lightCol] of labelColorPairs) {
      if (map.getLayer(lid)) {
        map.setPaintProperty(lid, "text-color", isDark ? darkCol : lightCol);
        map.setPaintProperty(lid, "text-halo-color", halo);
      }
    }
    undergroundWebglRef.current?.setState({
      showXray: sv.railXray,
      showLine1Underground: sv.railUnderground,
      isDark,
      selectedFutureRailLineId: selectedFutureRailLineId ?? null,
    });
  }, [
    mapReady,
    activeLayers.transit,
    activeLayers.futureRail,
    activeLayers.trails,
    activeLayers.vision,
    activeLayers.anyang9,
    activeLayers.redev,
    selectedFutureRailLineId,
    selectedFutureRailStationId,
    selectedTrailId,
    selectedVisionHubId,
    specialVisual,
    lightingMood,
  ]);

  // 공공데이터 소스 갱신 반영
  useEffect(() => {
    if (!mapReady) return;
    syncDataLayers();
  }, [
    mapReady,
    places,
    incidents,
    busStops,
    medicalOpen,
    emergencyRooms,
    trackedRoutePath,
    landmarks,
    evStations,
    shelters,
    libraries,
    factories,
    localCurrency,
    subway,
    trafficSegments,
    me,
    cctvs,
    activeDong,
    dongFactoryCounts,
    dongEvCounts,
    selectedPlaceId,
    activeLayers,
    dong3dMetric,
    pickedBuilding,
    specialVisual.winterSafety,
    weatherPrecip,
    weatherNow,
    weatherRain1h,
  ]);

  // 실시간 3D 버스 · 1·4호선 전동차 · 안양 상공 항공기 위치·경로 갱신 반영
  useEffect(() => {
    if (!mapReady) return;
    syncTransit3D();
  }, [
    mapReady,
    busPositions,
    busPaths,
    trackedRoutePath,
    subway,
    aircraft,
    activeLayers.transit,
    activeLayers.flights,
    specialVisual.railUnderground,
  ]);

  // WASD 키보드 네비게이션 (한글 IME 무관하게 물리 키코드 KeyW/A/S/D 지원, Q/E 시점 회전, Shift 고속 이동)
  useEffect(() => {
    if (!mapReady) return;
    const pressed = new Set<string>();
    let rafId: number | null = null;
    let lastMs = 0;
    let vx = 0;
    let vy = 0;
    let vRot = 0;

    const NAV_CODES = new Set([
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "KeyQ",
      "KeyE",
      "ShiftLeft",
      "ShiftRight",
    ]);

    const isEditableTarget = (target: EventTarget | null): boolean => {
      const el = (target instanceof HTMLElement ? target : document.activeElement) as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (el.isContentEditable) return true;
      const role = el.getAttribute("role");
      return role === "textbox" || role === "searchbox" || role === "combobox";
    };

    const tick = (now: number) => {
      const map = mapRef.current;
      if (!map || !readyRef.current) {
        rafId = null;
        return;
      }
      const dt = lastMs > 0 ? Math.max(0.004, Math.min(0.05, (now - lastMs) / 1000)) : 0.016;
      lastMs = now;

      let ix = 0;
      let iy = 0;
      if (pressed.has("KeyW")) iy -= 1;
      if (pressed.has("KeyS")) iy += 1;
      if (pressed.has("KeyA")) ix -= 1;
      if (pressed.has("KeyD")) ix += 1;

      const len = Math.hypot(ix, iy);
      if (len > 0) {
        ix /= len;
        iy /= len;
      }

      const boost = pressed.has("ShiftLeft") || pressed.has("ShiftRight") ? 1.85 : 1;
      const pitchBoost = 1 + (map.getPitch() / 64) * 0.25;
      const baseSpeed = 520 * boost * pitchBoost;

      const targetVx = ix * baseSpeed;
      const targetVy = iy * baseSpeed;
      const rotDir = (pressed.has("KeyE") ? 1 : 0) - (pressed.has("KeyQ") ? 1 : 0);
      const targetVRot = rotDir * 58 * (boost > 1 ? 1.4 : 1);

      const alpha = 1 - Math.exp(-15 * dt);
      vx += (targetVx - vx) * alpha;
      vy += (targetVy - vy) * alpha;
      vRot += (targetVRot - vRot) * alpha;

      const moving = Math.hypot(vx, vy) > 1.2;
      const rotating = Math.abs(vRot) > 0.25;

      if (moving) {
        map.panBy([vx * dt, vy * dt], { animate: false });
      }
      if (rotating) {
        map.setBearing(map.getBearing() + vRot * dt);
      }

      const anyActiveKey =
        pressed.has("KeyW") ||
        pressed.has("KeyA") ||
        pressed.has("KeyS") ||
        pressed.has("KeyD") ||
        pressed.has("KeyQ") ||
        pressed.has("KeyE");

      if (anyActiveKey || moving || rotating) {
        rafId = requestAnimationFrame(tick);
      } else {
        vx = 0;
        vy = 0;
        vRot = 0;
        rafId = null;
        lastMs = 0;
      }
    };

    const startLoop = () => {
      if (rafId == null) {
        lastMs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!NAV_CODES.has(e.code)) return;
      if (isEditableTarget(e.target)) return;

      const isMoveKey = e.code !== "ShiftLeft" && e.code !== "ShiftRight";
      if (isMoveKey) {
        // 스크롤·버튼 기본 동작 간섭 없이 지도를 부드럽게 이동
        e.preventDefault();
        mapRef.current?.stop();
      }
      pressed.add(e.code);
      if (isMoveKey) startLoop();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressed.delete(e.code);
    };

    const resetKeys = () => {
      pressed.clear();
    };

    const onVisibility = () => {
      if (document.hidden) pressed.clear();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", resetKeys);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", resetKeys);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [mapReady]);

  // ── 5. 외부 카메라 이동 명령 동기화 (center / level / fitBounds / focusTarget / preset / angle) ──
  const viewPadding = () =>
    window.innerWidth >= 640
      ? {
          top: 112,
          left: sheetRef.current ? 384 : 32,
          right: 56,
          bottom: 44,
        }
      : {
          top: 138,
          left: 16,
          right: 16,
          bottom: sheetRef.current ? Math.round(window.innerHeight * 0.4) : 48,
        };

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const own = ownViewRef.current;
    if (
      own &&
      Math.abs(own.lat - center.lat) < 0.0005 &&
      Math.abs(own.lng - center.lng) < 0.0005 &&
      own.level === level
    ) {
      return;
    }
    map.easeTo({
      center: [center.lng, center.lat],
      zoom: kakaoLevelToZoom(level),
      duration: 420,
    });
  }, [center.lat, center.lng, level]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current || !fitBounds) return;
    const isFullCity =
      Math.abs(fitBounds.minLat - ANYANG_BBOX.minLat) < 0.001 &&
      Math.abs(fitBounds.maxLat - ANYANG_BBOX.maxLat) < 0.001 &&
      Math.abs(fitBounds.minLng - ANYANG_BBOX.minLng) < 0.001 &&
      Math.abs(fitBounds.maxLng - ANYANG_BBOX.maxLng) < 0.001;
    if (isFullCity) {
      const target = solveTightAnyangCamera(
        map,
        cityFillPadding(sheetRef.current),
        42,
        -16,
        solvingCameraRef,
        false,
      );
      map.flyTo({
        ...target,
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        duration: 720,
        essential: true,
      });
    } else {
      map.fitBounds(
        [
          [fitBounds.minLng, fitBounds.minLat],
          [fitBounds.maxLng, fitBounds.maxLat],
        ],
        {
          padding: viewPadding(),
          maxZoom: 16.4,
          duration: 650,
        },
      );
    }
    map.once("moveend", () => {
      const c = map.getCenter();
      const lv = zoomToKakaoLevel(map.getZoom());
      ownViewRef.current = { lat: c.lat, lng: c.lng, level: lv };
      latestRef.current.onViewFitted({ lat: c.lat, lng: c.lng }, lv);
    });
  }, [fitBounds]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current || !focusTarget) return;
    const targetPitch = focusTarget.pitch ?? Math.max(52, Math.round(map.getPitch()));
    map.flyTo({
      center: [focusTarget.lng, focusTarget.lat],
      zoom: focusTarget.zoom,
      pitch: targetPitch,
      ...(focusTarget.bearing != null ? { bearing: focusTarget.bearing } : {}),
      padding: viewPadding(),
      duration: 780,
      essential: true,
    });
    map.once("moveend", () => {
      const c = map.getCenter();
      const lv = zoomToKakaoLevel(map.getZoom());
      ownViewRef.current = { lat: c.lat, lng: c.lng, level: lv };
      latestRef.current.onViewFitted({ lat: c.lat, lng: c.lng }, lv);
    });
  }, [focusTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current || !cameraPreset) return;
    const { preset } = cameraPreset;
    if (preset.id === "city") {
      const target = solveTightAnyangCamera(
        map,
        cityFillPadding(sheetRef.current),
        preset.pitch,
        preset.bearing,
        solvingCameraRef,
        false,
      );
      map.flyTo({
        ...target,
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        duration: 950,
        essential: true,
      });
      return;
    }
    map.flyTo({
      center: [preset.lng, preset.lat],
      zoom: preset.zoom,
      pitch: preset.pitch,
      bearing: preset.bearing,
      padding: viewPadding(),
      duration: 1050,
      essential: true,
    });
  }, [cameraPreset]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current || !cameraCommand) return;
    if (cameraCommand.kind === "pitch" && cameraCommand.value != null) {
      map.easeTo({ pitch: cameraCommand.value, duration: 420 });
    } else if (cameraCommand.kind === "resetNorth") {
      map.easeTo({ bearing: 0, duration: 420 });
    }
  }, [cameraCommand]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const t = setTimeout(() => map.resize(), 180);
    return () => clearTimeout(t);
  }, [sheetOpen]);

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="안양시 3D 인터랙티브 지도"
      />
      <AnyangWeatherOverlay
        map={mapInstance}
        enabled={activeLayers.weatherFx}
        weather={weatherNow ?? null}
        resolvedMood={(() => {
          const d = sunTimeMinutes != null ? kstMinutesToTodayDate(sunTimeMinutes) : new Date();
          const m = resolveLightingMood(lightingMood, d);
          // 날씨 연출은 트윈을 밤과 같이 그린다
          return m === "twin" ? "night" : m;
        })()}
        lightingMood={lightingMood}
        sunTimeMinutes={sunTimeMinutes}
        sheetOpen={sheetOpen}
        quality={quality}
      />
      {hoverTip && (
        <div
          aria-hidden
          className="glass pointer-events-none absolute z-30 hidden max-w-[260px] -translate-x-1/2 -translate-y-full rounded-[var(--radius)] px-2.5 py-1.5 sm:block"
          style={{
            left: Math.max(120, hoverTip.x),
            top: Math.max(76, hoverTip.y - 14),
          }}
        >
          <div className="flex items-center gap-1.5">
            {hoverTip.accent && (
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/20"
                style={{ background: hoverTip.accent }}
              />
            )}
            <p className="truncate text-[12px] font-extrabold leading-tight text-[var(--text)]">
              {hoverTip.title}
            </p>
          </div>
          {hoverTip.subtitle && (
            <p className="mt-0.5 truncate text-[10.5px] font-semibold leading-tight text-[var(--text-muted)]">
              {hoverTip.subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
