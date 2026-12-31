import type { ExpressionSpecification } from "maplibre-gl";
import { getRedevDistrictForPoint } from "./anyangSpecial";
import type { ResolvedMood } from "./map3d";

/**
 * 안양시 Overture Maps 3D 건축물 델타 인코딩 페이로드 디코더 및
 * LoD 1.5 옥상 코어(기계실·옥탑) 기하학 생성기.
 */

export type BuildingCatCode = "a" | "r" | "c" | "s" | "i" | "o";

export const BUILDING_CAT_LABEL: Record<BuildingCatCode, string> = {
  a: "아파트·공동주택",
  r: "주거·주택",
  c: "상업·업무",
  s: "학교·공공",
  i: "산업·물류",
  o: "일반 건축물",
};

type CompactBuildingTuple =
  | [number[], number, BuildingCatCode, number]
  | [number[], number, BuildingCatCode, number, number]
  | [number[], number, BuildingCatCode, number, number, string];

export interface CompactBuildingsPayload {
  v: number;
  release: string;
  origin: [number, number];
  scale: number;
  clip: [number, number][];
  count: number;
  buildings: CompactBuildingTuple[];
}

export interface DecodedBuildings3D {
  buildings: GeoJSON.FeatureCollection;
  roofs: GeoJSON.FeatureCollection;
  clipPolygon: GeoJSON.Feature<GeoJSON.Polygon>;
  count: number;
  release: string;
}

const METERS_PER_LNG = 88_650;
const METERS_PER_LAT = 111_132;

/** 볼록하고 일정 면적 이상인 고층 건물에 한해 지붕 안쪽으로 수렴한 옥탑 코어 링을 생성한다 */
function buildRooftopCoreRing(ring: [number, number][]): [number, number][] | null {
  const n = ring.length - 1;
  if (n < 4 || n > 14) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let area2 = 0;
  let cx = 0;
  let cy = 0;

  for (let i = 0; i < n; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    if (x0 < minX) minX = x0;
    if (x0 > maxX) maxX = x0;
    if (y0 < minY) minY = y0;
    if (y0 > maxY) maxY = y0;
    const cross = x0 * y1 - x1 * y0;
    area2 += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }

  if (Math.abs(area2) < 1e-12) return null;
  const areaM2 = Math.abs(area2) * 0.5 * METERS_PER_LNG * METERS_PER_LAT;
  if (areaM2 < 210) return null;

  const bboxAreaM2 = (maxX - minX) * METERS_PER_LNG * (maxY - minY) * METERS_PER_LAT;
  if (bboxAreaM2 <= 0 || areaM2 / bboxAreaM2 < 0.62) return null;

  // 볼록성 검사: ㄱ자/ㄷ자 건물에서 옥탑이 지붕 밖으로 튀어나가지 않도록 보장
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const p0 = ring[i];
    const p1 = ring[(i + 1) % n];
    const p2 = ring[(i + 2) % n];
    const z = (p1[0] - p0[0]) * (p2[1] - p1[1]) - (p1[1] - p0[1]) * (p2[0] - p1[0]);
    if (Math.abs(z) < 1e-13) continue;
    const s = z > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return null;
  }

  const centerX = cx / (3 * area2);
  const centerY = cy / (3 * area2);
  const insetScale = 0.56;

  const core: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = ring[i];
    core.push([
      centerX + (x - centerX) * insetScale,
      centerY + (y - centerY) * insetScale,
    ]);
  }
  core.push(core[0]);
  return core;
}

export function decodeBuildings3D(payload: CompactBuildingsPayload): DecodedBuildings3D {
  const [ox, oy] = payload.origin;
  const invScale = 1 / payload.scale;
  const buildings: GeoJSON.Feature[] = [];
  const roofs: GeoJSON.Feature[] = [];

  for (let idx = 0; idx < payload.buildings.length; idx++) {
    const tuple = payload.buildings[idx];
    const flat = tuple[0];
    const h = tuple[1];
    const c = tuple[2];
    const f = tuple[3];
    const mh = tuple.length >= 5 ? (tuple[4] as number) : 0;
    const n = tuple.length >= 6 ? (tuple[5] as string) : "";

    if (!flat || flat.length < 6) continue;
    const ring: [number, number][] = [];
    let x = flat[0];
    let y = flat[1];
    ring.push([ox + x * invScale, oy + y * invScale]);
    for (let i = 2; i < flat.length; i += 2) {
      x += flat[i];
      y += flat[i + 1];
      ring.push([ox + x * invScale, oy + y * invScale]);
    }
    ring.push(ring[0]);

    const vertexCount = ring.length - 1;
    let sumLng = 0;
    let sumLat = 0;
    for (let i = 0; i < vertexCount; i++) {
      sumLng += ring[i][0];
      sumLat += ring[i][1];
    }
    const cx = sumLng / vertexCount;
    const cy = sumLat / vertexCount;
    const redev = getRedevDistrictForPoint(cy, cx);
    const redevId = redev ? redev.id : "";
    const redevH = redev
      ? Math.min(redev.targetHeightM, Math.max(Math.round(h * redev.scaleFactor), 36))
      : h;

    buildings.push({
      type: "Feature",
      id: idx + 1,
      properties: {
        h,
        mh,
        c,
        f,
        n,
        redev: redevId,
        redevH,
      },
      geometry: {
        type: "Polygon",
        coordinates: [ring],
      },
    });

    // 22m 이상(약 7층+) 중·고층 아파트/타워/공공건물에 입체 옥상 기계실(코어) 디테일 추가
    if (h >= 22) {
      const coreRing = buildRooftopCoreRing(ring);
      if (coreRing) {
        const capAdd = Math.min(3.4, Math.max(2.0, Math.round(h * 0.055 * 10) / 10));
        roofs.push({
          type: "Feature",
          properties: {
            base: h,
            h: h + capAdd,
            c,
            redev: redevId,
          },
          geometry: {
            type: "Polygon",
            coordinates: [coreRing],
          },
        });
      }
    }
  }

  return {
    buildings: { type: "FeatureCollection", features: buildings },
    roofs: { type: "FeatureCollection", features: roofs },
    clipPolygon: {
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [payload.clip],
      },
    },
    count: buildings.length,
    release: payload.release,
  };
}

let cachedBuildingsPromise: Promise<DecodedBuildings3D> | null = null;

export function loadAnyangBuildings3D(): Promise<DecodedBuildings3D> {
  if (!cachedBuildingsPromise) {
    cachedBuildingsPromise = fetch("/geo/anyang-buildings.json")
      .then((res) => {
        if (!res.ok) throw new Error(`건축물 데이터 로드 실패 (${res.status})`);
        return res.json() as Promise<CompactBuildingsPayload>;
      })
      .then(decodeBuildings3D)
      .catch((err) => {
        cachedBuildingsPromise = null;
        throw err;
      });
  }
  return cachedBuildingsPromise;
}

/**
 * 건축 용도(c: 아파트·주거·상업·학교/공공·산업·일반)와 높이(h)를 결합한
 * 시간대별(낮·노을·야경) 고디테일 3D 건축 자재 팔레트 표현식.
 */
export function buildArchitecturalColorExpr(mood: ResolvedMood): ExpressionSpecification {
  if (mood === "twin") {
    // 디지털 트윈: 짙은 유리 매스. 높을수록 시안이 차오른다. 용도 차이는 아주 약하게만 둔다
    return [
      "match",
      ["get", "c"],
      "a",
      ["interpolate", ["linear"], ["get", "h"], 15, "#0b2236", 45, "#0f3a5a", 90, "#1a6b96"],
      "r",
      ["interpolate", ["linear"], ["get", "h"], 4, "#081a2a", 18, "#0c2638"],
      "c",
      ["interpolate", ["linear"], ["get", "h"], 8, "#0b2a40", 35, "#0f4c70", 70, "#1b86b8"],
      "s",
      ["interpolate", ["linear"], ["get", "h"], 6, "#0a2a33", 24, "#0e4250"],
      "i",
      ["interpolate", ["linear"], ["get", "h"], 5, "#091a26", 20, "#0d2534"],
      ["interpolate", ["linear"], ["get", "h"], 4, "#0a1d2e", 22, "#0f3350", 60, "#1a5f8a"],
    ];
  }

  if (mood === "night") {
    return [
      "match",
      ["get", "c"],
      "a",
      ["interpolate", ["linear"], ["get", "h"], 15, "#324d78", 45, "#4574ae", 80, "#63a5e8"],
      "r",
      ["interpolate", ["linear"], ["get", "h"], 4, "#293c5c", 18, "#355078"],
      "c",
      ["interpolate", ["linear"], ["get", "h"], 8, "#25608a", 35, "#2f92c7", 70, "#46c8f5"],
      "s",
      ["interpolate", ["linear"], ["get", "h"], 6, "#265d63", 24, "#31858a"],
      "i",
      ["interpolate", ["linear"], ["get", "h"], 5, "#26384f", 20, "#314d6e"],
      ["interpolate", ["linear"], ["get", "h"], 4, "#293f5f", 22, "#3b5e8c", 60, "#5a93ce"],
    ];
  }

  if (mood === "sunset") {
    return [
      "match",
      ["get", "c"],
      "a",
      ["interpolate", ["linear"], ["get", "h"], 15, "#efe8e6", 40, "#dbe4ef", 75, "#aec9ec"],
      "r",
      ["interpolate", ["linear"], ["get", "h"], 4, "#f2e6df", 18, "#e6dad6"],
      "c",
      ["interpolate", ["linear"], ["get", "h"], 8, "#cce4f5", 35, "#96c7ec", 70, "#6bb2e5"],
      "s",
      ["interpolate", ["linear"], ["get", "h"], 6, "#d7efe8", 24, "#b8dfd4"],
      "i",
      ["interpolate", ["linear"], ["get", "h"], 5, "#d2dde8", 20, "#b8cadc"],
      ["interpolate", ["linear"], ["get", "h"], 4, "#efe7e2", 22, "#d8e1ee", 60, "#a6c2e6"],
    ];
  }

  // 낮(day): 청명한 펄 화이트 건축 모형 — 스마트 코발트(상업)·에코 틸(공공)이 은은하게 배어든다.
  return [
    "match",
    ["get", "c"],
    "a",
    ["interpolate", ["linear"], ["get", "h"], 15, "#f8fbfe", 40, "#e9f2fa", 80, "#cde4f6"],
    "r",
    ["interpolate", ["linear"], ["get", "h"], 4, "#fbfcfe", 20, "#eff4f9"],
    // 상업·오피스: 스마트시티 유리 느낌으로 맑은 블루-시안 강조
    "c",
    ["interpolate", ["linear"], ["get", "h"], 8, "#edf5fc", 30, "#cfe8fa", 70, "#9fd1f2"],
    // 학교·공공: 에코 틸이 은은히 도는 화이트 스톤
    "s",
    ["interpolate", ["linear"], ["get", "h"], 6, "#f0f9f7", 24, "#d7eee9"],
    "i",
    ["interpolate", ["linear"], ["get", "h"], 5, "#ecf2f7", 20, "#dce6f0"],
    ["interpolate", ["linear"], ["get", "h"], 4, "#f9fbfd", 25, "#ebf2f8", 60, "#d2e5f5"],
  ];
}

export function buildRoofColorExpr(
  mood: ResolvedMood,
  isSnowy = false,
): ExpressionSpecification | string {
  if (isSnowy) {
    if (mood === "twin") return "#bae6fd";
    if (mood === "night") {
      return ["match", ["get", "c"], "c", "#d8e6f5", "a", "#e2ebf5", "s", "#d5e8ea", "#dce6f2"];
    }
    if (mood === "sunset") {
      return ["match", ["get", "c"], "c", "#f5e1d8", "a", "#fff1e6", "s", "#f3e8e2", "#faeadd"];
    }
    return "#ffffff";
  }
  if (mood === "twin") {
    // 옥탑은 발광 포인트 — 트윈 장면에서 스마트 블루·에메랄드 빛점으로 도시 스카이라인을 읽게 한다
    return ["match", ["get", "c"], "c", "#67e8f9", "a", "#38bdf8", "s", "#34d399", "#22d3ee"];
  }
  if (mood === "night") {
    return ["match", ["get", "c"], "c", "#2d4c68", "a", "#30405d", "s", "#274d54", "#2d3a54"];
  }
  if (mood === "sunset") {
    return [
      "match",
      ["get", "c"],
      "c",
      "#8ac0eb",
      "a",
      "#cfdced",
      "s",
      "#c5dfd7",
      "#dce2ea",
    ];
  }
  return ["match", ["get", "c"], "c", "#c8e3f8", "a", "#ffffff", "s", "#e2f2ee", "#f7fafd"];
}

/** 2D 컨벡스 헐(Andrew's monotone chain) — 건물 풋프린트 + 높이 투영 지붕의 깔끔한 단일 그림자 폴리곤 생성 */
function convexHull2D(pts: [number, number][]): [number, number][] {
  const n = pts.length;
  if (n <= 3) return pts;
  const sorted = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p = sorted[i];
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = n - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/**
 * 안양시 Overture 3D 건축물(14,000+동)의 실제 높이(`h`)와 태양/달 그림자 벡터(`eastPerM`, `northPerM`)로
 * 물리적 투영 그림자 폴리곤 GeoJSON 을 생성한다.
 * - 자기 교차·이중 알파 이음새 없는 단일 컨벡스 헐 폴리곤
 * - 저고도 일출·일몰 시 과도한 그림자 연장은 `maxShadowLenM` 으로 자연스럽게 클램프
 */
export function buildSolarShadowsGeoJSON(
  buildingsFC: GeoJSON.FeatureCollection,
  eastPerM: number,
  northPerM: number,
  maxShadowLenM = 150,
): GeoJSON.FeatureCollection {
  const mag = Math.hypot(eastPerM, northPerM);
  if (mag < 0.05) {
    return { type: "FeatureCollection", features: [] };
  }
  const features: GeoJSON.Feature[] = [];
  for (let i = 0; i < buildingsFC.features.length; i++) {
    const f = buildingsFC.features[i];
    if (f.geometry.type !== "Polygon") continue;
    const h = Number((f.properties as { h?: number } | null)?.h ?? 0);
    if (h < 3.5) continue;
    const ring = f.geometry.coordinates[0];
    if (!ring || ring.length < 4) continue;

    const rawLen = h * mag;
    const scale = rawLen > maxShadowLenM ? maxShadowLenM / rawLen : 1;
    const dLng = (h * eastPerM * scale) / METERS_PER_LNG;
    const dLat = (h * northPerM * scale) / METERS_PER_LAT;

    const count = ring.length - 1;
    const combined: [number, number][] = new Array(count * 2);
    for (let j = 0; j < count; j++) {
      const [lng, lat] = ring[j];
      combined[j] = [lng, lat];
      combined[j + count] = [lng + dLng, lat + dLat];
    }
    const hull = convexHull2D(combined);
    if (hull.length < 3) continue;
    hull.push(hull[0]);
    features.push({
      type: "Feature",
      properties: { h },
      geometry: {
        type: "Polygon",
        coordinates: [hull],
      },
    });
  }
  return { type: "FeatureCollection", features };
}
