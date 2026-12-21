/**
 * 2단계 지하철·미래철도 진정한 음수 깊이(-z) WebGL2 3D 지하 공간 엔진.
 *
 * MapLibre GL JS v6 `CustomLayerInterface` (`renderingMode: "3d"`) 위에서
 * 도로·건물 아래 실제 음수 고도(-z)에 다음 요소를 60fps로 직접 렌더링한다.
 *   1) 10각 반투명 3D 원통형 터널 튜브 + 내부 발광 레일 코어
 *   2) 다층 지하 정거장 플랫폼 캐번 (인덕원 4중 환승 허브 B2/B3/B4 적층)
 *   3) 지상↔지하 수직 환승 샤프트(수직 코어) 및 층별 깊이 링
 *   4) 실시간 8량 편성 3D 지하 전동차 (차체·유리창·노선 띠·전조등 원뿔 빔·미등)
 *
 * Float32 정밀도 떨림 방지를 위해 모든 버텍스는 안양 중심 앵커 기준 로컬 미터 좌표계에 저장하고,
 * 매 프레임 JS Float64로 `mainMatrix * localToMercator` 를 계산한 뒤 `u_matrix` 로 업로드한다.
 */

import type { CustomLayerInterface, CustomRenderMethodInput, Map as MlMap } from "maplibre-gl";
import { bearingDeg, type LatLng } from "./busPath";
import { FUTURE_RAIL_LINE_MAP, FUTURE_RAIL_STATIONS, type FutureRailLineId } from "./futureRail";
import type { SyncedSubwayTrain } from "./subwaySync";
import {
  LINE1_STATIONS,
  LINE1_TRACK,
  LINE4_PORTAL_RAMP_M,
  LINE4_STATIONS,
  LINE4_TRACK_DOWN,
  LINE4_TUNNEL_PORTAL_M,
  sampleLine1,
  sampleLine4,
} from "./transit3d";

/** 안양시 중심부 로컬 미터 좌표계 기준 앵커 */
const ANCHOR_LAT = 37.395;
const ANCHOR_LNG = 126.95;
const EARTH_RADIUS_M = 6_371_008.8;
const EARTH_CIRCUMFERENCE_M = 2 * Math.PI * EARTH_RADIUS_M;

/** 시각적 가독성을 높인 지하 심도 (실제 B2 -18m / B3 -30m / B4 -45m 순서 유지) */
export const DEPTH_LINE1_M = 24;
export const DEPTH_LINE4_M = 26;
export const DEPTH_B3_M = 48;
export const DEPTH_GTXC_M = 74;

/** DEM 타일 로딩 전 안양 도심 평균 지반고 폴백 (m) */
const FALLBACK_TERRAIN_GROUND_M = 45;

/** 인터리브드 버텍스 레이아웃: pos(3) + normal(3) + rgba(4) = 10 floats (40 bytes) */
const FLOATS_PER_VERTEX = 10;
const BYTES_PER_VERTEX = FLOATS_PER_VERTEX * 4;

const SUBWAY_CAR_COUNT = 8;
const PORTAL_RAMP_TOP_M = LINE4_TUNNEL_PORTAL_M + LINE4_PORTAL_RAMP_M;
const PORTAL_RAMP_BOTTOM_M = LINE4_TUNNEL_PORTAL_M - 120;

export interface UndergroundWebGLState {
  showXray: boolean;
  showLine1Underground: boolean;
  isDark: boolean;
  selectedFutureRailLineId: FutureRailLineId | null;
}

export interface UndergroundLiveTrains {
  line1: SyncedSubwayTrain[];
  line4: SyncedSubwayTrain[];
  zoomScale: number;
}

type Rgba = readonly [number, number, number, number];
type Vec3 = readonly [number, number, number];

interface MeshBuffer {
  solid: number[];
  glass: number[];
}

function createMeshBuffer(): MeshBuffer {
  return { solid: [], glass: [] };
}

function hexToRgba(hex: string, alpha = 1): Rgba {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [0.5, 0.7, 1.0, alpha];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha];
}

function mercX(lng: number): number {
  return (180 + lng) / 360;
}

function mercY(lat: number): number {
  const rad = (lat * Math.PI) / 180;
  return 0.5 - Math.log(Math.tan(Math.PI / 4 + rad / 2)) / (2 * Math.PI);
}

const ANCHOR_MERC_X = mercX(ANCHOR_LNG);
const ANCHOR_MERC_Y = mercY(ANCHOR_LAT);
const ANCHOR_METER_SCALE = 1 / (EARTH_CIRCUMFERENCE_M * Math.cos((ANCHOR_LAT * Math.PI) / 180));

function toLocal(lat: number, lng: number, altM: number): Vec3 {
  const lx = (mercX(lng) - ANCHOR_MERC_X) / ANCHOR_METER_SCALE;
  const ly = -(mercY(lat) - ANCHOR_MERC_Y) / ANCHOR_METER_SCALE;
  return [lx, ly, altM];
}

/** 앵커 로컬 미터(+East, +North, +Up) → Web Mercator(0..1, +South, +Up) 변환 행렬 */
function buildLocalToMercatorMatrix(anchorX: number, anchorY: number, scale: number): Float64Array {
  return new Float64Array([
    scale,
    0,
    0,
    0,
    0,
    -scale,
    0,
    0,
    0,
    0,
    scale,
    0,
    anchorX,
    anchorY,
    0,
    1,
  ]);
}

/** 컬럼-메이저 4×4 행렬 곱셈 (Float64 정밀도 유지) */
function mulMat4F64(a: ArrayLike<number>, b: ArrayLike<number>, out: Float32Array): Float32Array {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4];
    const b1 = b[c * 4 + 1];
    const b2 = b[c * 4 + 2];
    const b3 = b[c * 4 + 3];
    out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function pushVertex(target: number[], p: Vec3, n: Vec3, c: Rgba): void {
  target.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], c[3]);
}

function computeNormal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-6) return [0, 0, 1];
  return [nx / len, ny / len, nz / len];
}

function pushTri(target: number[], a: Vec3, b: Vec3, c: Vec3, color: Rgba, normal?: Vec3): void {
  const n = normal ?? computeNormal(a, b, c);
  pushVertex(target, a, n, color);
  pushVertex(target, b, n, color);
  pushVertex(target, c, n, color);
}

function pushQuad(
  target: number[],
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  color: Rgba,
  normal?: Vec3,
): void {
  const n = normal ?? computeNormal(a, b, c);
  pushTri(target, a, b, c, color, n);
  pushTri(target, a, c, d, color, n);
}

/** 수평 단위 직각 벡터 계산 (방위각 0=북, 90=동) */
function headingVectors(headingDeg: number): {
  fx: number;
  fy: number;
  rx: number;
  ry: number;
} {
  const rad = (headingDeg * Math.PI) / 180;
  const fx = Math.sin(rad);
  const fy = Math.cos(rad);
  return { fx, fy, rx: fy, ry: -fx };
}

/**
 * 3D 폴리라인을 따라 반투명 10각 원통형 터널 튜브(glass),
 * 터널 바닥 복선(Twin Parallel) 발광 레일(solid),
 * 95m 간격 구조 늑골(Rib Arch) 링(solid),
 * 340m 간격 지상↔터널 수직 심도선(glass) + 지상 앵커 링(solid)을 생성한다.
 */
function appendTube(
  buf: MeshBuffer,
  points: Vec3[],
  groundZs: number[],
  stationXYs: ReadonlyArray<readonly [number, number]>,
  radiusM: number,
  sides: number,
  shellColor: Rgba,
  coreColor: Rgba,
  ribColor: Rgba,
): void {
  if (points.length < 2) return;

  const rings: Vec3[][] = [];
  const ringNormals: Vec3[][] = [];

  const railOffset = radiusM * 0.36;
  const railHalfW = radiusM * 0.11; // width = radiusM * 0.22
  const railHeight = 1.15;
  const railPairL: Array<{ l: Vec3[]; r: Vec3[]; lt: Vec3[]; rt: Vec3[] }> = [
    { l: [], r: [], lt: [], rt: [] },
    { l: [], r: [], lt: [], rt: [] },
  ];

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];

    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    let tz = next[2] - prev[2];
    const tLen = Math.hypot(tx, ty, tz);
    if (tLen < 1e-5) {
      tx = 0;
      ty = 1;
      tz = 0;
    } else {
      tx /= tLen;
      ty /= tLen;
      tz /= tLen;
    }

    // 수직 벡터(0,0,1) 기준 직교 프레임 구성
    let rx = ty;
    let ry = -tx;
    let rz = 0;
    const rLen = Math.hypot(rx, ry, rz);
    if (rLen < 1e-4) {
      rx = 1;
      ry = 0;
      rz = 0;
    } else {
      rx /= rLen;
      ry /= rLen;
    }

    // up = right x tangent
    let ux = ry * tz - rz * ty;
    let uy = rz * tx - rx * tz;
    let uz = rx * ty - ry * tx;
    const uLen = Math.hypot(ux, uy, uz);
    if (uLen > 1e-5) {
      ux /= uLen;
      uy /= uLen;
      uz /= uLen;
    } else {
      ux = 0;
      uy = 0;
      uz = 1;
    }

    // 코너 급회전 시 과도한 마이터 팽창 방지
    let miter = 1;
    if (i > 0 && i < points.length - 1) {
      const d0x = p[0] - prev[0];
      const d0y = p[1] - prev[1];
      const d0z = p[2] - prev[2];
      const l0 = Math.hypot(d0x, d0y, d0z);
      const d1x = next[0] - p[0];
      const d1y = next[1] - p[1];
      const d1z = next[2] - p[2];
      const l1 = Math.hypot(d1x, d1y, d1z);
      if (l0 > 1e-4 && l1 > 1e-4) {
        const dot = (d0x * d1x + d0y * d1y + d0z * d1z) / (l0 * l1);
        const halfCos = Math.sqrt(Math.max(0.25, (1 + Math.max(-1, Math.min(1, dot))) / 2));
        miter = Math.min(1.45, 1 / halfCos);
      }
    }

    const rScaled = radiusM * (i === 0 || i === points.length - 1 ? 1 : miter);
    const ring: Vec3[] = [];
    const normals: Vec3[] = [];
    for (let s = 0; s < sides; s++) {
      const ang = (s / sides) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const nx = rx * ca + ux * sa;
      const ny = ry * ca + uy * sa;
      const nz = rz * ca + uz * sa;
      normals.push([nx, ny, nz]);
      ring.push([p[0] + nx * rScaled, p[1] + ny * rScaled, p[2] + nz * radiusM]);
    }
    rings.push(ring);
    ringNormals.push(normals);

    // 복선(좌/우 평행 3D 레일)
    const mScale = i === 0 || i === points.length - 1 ? 1 : miter;
    const zBase = p[2] - radiusM * 0.32;
    const offsets = [-railOffset, railOffset];
    for (let k = 0; k < 2; k++) {
      const cOff = offsets[k] * mScale;
      const hw = railHalfW * mScale;
      const cx = p[0] + rx * cOff;
      const cy = p[1] + ry * cOff;
      railPairL[k].l.push([cx - rx * hw, cy - ry * hw, zBase]);
      railPairL[k].r.push([cx + rx * hw, cy + ry * hw, zBase]);
      railPairL[k].lt.push([cx - rx * hw, cy - ry * hw, zBase + railHeight]);
      railPairL[k].rt.push([cx + rx * hw, cy + ry * hw, zBase + railHeight]);
    }
  }

  for (let i = 0; i < points.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    const n0 = ringNormals[i];
    const n1 = ringNormals[i + 1];
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      pushVertex(buf.glass, r0[s], n0[s], shellColor);
      pushVertex(buf.glass, r1[s], n1[s], shellColor);
      pushVertex(buf.glass, r1[sn], n1[sn], shellColor);

      pushVertex(buf.glass, r0[s], n0[s], shellColor);
      pushVertex(buf.glass, r1[sn], n1[sn], shellColor);
      pushVertex(buf.glass, r0[sn], n0[sn], shellColor);
    }

    // 복선 레일 2줄 (상·좌·우 면)
    for (let k = 0; k < 2; k++) {
      const rp = railPairL[k];
      pushQuad(buf.solid, rp.lt[i], rp.rt[i], rp.rt[i + 1], rp.lt[i + 1], coreColor);
      pushQuad(buf.solid, rp.l[i], rp.lt[i], rp.lt[i + 1], rp.l[i + 1], coreColor);
      pushQuad(buf.solid, rp.rt[i], rp.r[i], rp.r[i + 1], rp.rt[i + 1], coreColor);
    }
  }

  // 세그먼트 누적 거리 기반 95m 구조 늑골(Rib Arch) + 340m 지상↔터널 수직 심도선
  const ribSpacingM = 95;
  const ribRadius = radiusM * 1.07;
  const ribHalfThick = 1.2; // total 2.4m
  const plumbSpacingM = 340;
  const plumbColor: Rgba = [ribColor[0], ribColor[1], ribColor[2], 0.42];
  const anchorColor: Rgba = [coreColor[0], coreColor[1], coreColor[2], 0.82];

  let accDist = 0;
  let nextRibAt = ribSpacingM * 0.5;
  let nextPlumbAt = plumbSpacingM * 0.5;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const ga = groundZs[i] ?? a[2];
    const gb = groundZs[i + 1] ?? b[2];
    const sx = b[0] - a[0];
    const sy = b[1] - a[1];
    const sz = b[2] - a[2];
    const segLen = Math.hypot(sx, sy, sz);
    if (segLen < 1e-4) continue;

    const tx = sx / segLen;
    const ty = sy / segLen;
    const tz = sz / segLen;
    let rx = ty;
    let ry = -tx;
    const rLen = Math.hypot(rx, ry);
    if (rLen < 1e-4) {
      rx = 1;
      ry = 0;
    } else {
      rx /= rLen;
      ry /= rLen;
    }
    let ux = ry * tz;
    let uy = -rx * tz;
    let uz = rx * ty - ry * tx;
    const uLen = Math.hypot(ux, uy, uz);
    if (uLen > 1e-5) {
      ux /= uLen;
      uy /= uLen;
      uz /= uLen;
    } else {
      ux = 0;
      uy = 0;
      uz = 1;
    }

    // 95m 간격 10각 구조 늑골 링
    while (nextRibAt <= accDist + segLen) {
      const t = (nextRibAt - accDist) / segLen;
      const px = a[0] + sx * t;
      const py = a[1] + sy * t;
      const pz = a[2] + sz * t;
      const gz = ga + (gb - ga) * t;
      if (gz - pz >= 6) {
        const backPts: Vec3[] = [];
        const frontPts: Vec3[] = [];
        const norms: Vec3[] = [];
        for (let s = 0; s < sides; s++) {
          const ang = (s / sides) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const nx = rx * ca + ux * sa;
          const ny = ry * ca + uy * sa;
          const nz = uz * sa;
          norms.push([nx, ny, nz]);
          backPts.push([
            px + nx * ribRadius - tx * ribHalfThick,
            py + ny * ribRadius - ty * ribHalfThick,
            pz + nz * ribRadius - tz * ribHalfThick,
          ]);
          frontPts.push([
            px + nx * ribRadius + tx * ribHalfThick,
            py + ny * ribRadius + ty * ribHalfThick,
            pz + nz * ribRadius + tz * ribHalfThick,
          ]);
        }
        for (let s = 0; s < sides; s++) {
          const sn = (s + 1) % sides;
          const nAvg: Vec3 = [
            (norms[s][0] + norms[sn][0]) * 0.5,
            (norms[s][1] + norms[sn][1]) * 0.5,
            (norms[s][2] + norms[sn][2]) * 0.5,
          ];
          pushQuad(buf.solid, backPts[s], frontPts[s], frontPts[sn], backPts[sn], ribColor, nAvg);
        }
      }
      nextRibAt += ribSpacingM;
    }

    // 340m 간격 지상↔터널 수직 심도선 + 지상 앵커 링 (정거장 반경 135m 이내 제외)
    while (nextPlumbAt <= accDist + segLen) {
      const t = (nextPlumbAt - accDist) / segLen;
      const px = a[0] + sx * t;
      const py = a[1] + sy * t;
      const pz = a[2] + sz * t;
      const gz = ga + (gb - ga) * t;
      if (gz - pz >= 12) {
        let nearStation = false;
        for (let j = 0; j < stationXYs.length; j++) {
          const dx = px - stationXYs[j][0];
          const dy = py - stationXYs[j][1];
          if (dx * dx + dy * dy <= 135 * 135) {
            nearStation = true;
            break;
          }
        }
        if (!nearStation) {
          const topZ = gz + 0.4;
          const botZ = pz + radiusM;
          if (topZ > botZ + 0.5) {
            const rodR = 0.85;
            const rodSides = 4;
            for (let s = 0; s < rodSides; s++) {
              const a0 = (s / rodSides) * Math.PI * 2;
              const a1 = ((s + 1) / rodSides) * Math.PI * 2;
              const c0 = Math.cos(a0);
              const s0 = Math.sin(a0);
              const c1 = Math.cos(a1);
              const s1 = Math.sin(a1);
              const nx = Math.cos((a0 + a1) / 2);
              const ny = Math.sin((a0 + a1) / 2);
              pushQuad(
                buf.glass,
                [px + c0 * rodR, py + s0 * rodR, botZ],
                [px + c1 * rodR, py + s1 * rodR, botZ],
                [px + c1 * rodR, py + s1 * rodR, topZ],
                [px + c0 * rodR, py + s0 * rodR, topZ],
                plumbColor,
                [nx, ny, 0],
              );
            }
            appendHorizontalRing(buf.solid, px, py, gz + 0.6, 1.8, 3.6, 16, anchorColor);
          }
        }
      }
      nextPlumbAt += plumbSpacingM;
    }

    accDist += segLen;
  }
}

/** 회전된 6면 3D 박스 (지하 정거장 캐번, 수직 코어, 지하 전동차 객차 공용) */
function appendOrientedBox(
  target: number[],
  cx: number,
  cy: number,
  zBottom: number,
  zTop: number,
  lengthM: number,
  widthM: number,
  headingDeg: number,
  color: Rgba,
): void {
  const { fx, fy, rx, ry } = headingVectors(headingDeg);
  const hl = lengthM / 2;
  const hw = widthM / 2;

  const p = (f: number, r: number, z: number): Vec3 => [cx + fx * f + rx * r, cy + fy * f + ry * r, z];

  const flb = p(hl, -hw, zBottom);
  const frb = p(hl, hw, zBottom);
  const blb = p(-hl, -hw, zBottom);
  const brb = p(-hl, hw, zBottom);
  const flt = p(hl, -hw, zTop);
  const frt = p(hl, hw, zTop);
  const blt = p(-hl, -hw, zTop);
  const brt = p(-hl, hw, zTop);

  pushQuad(target, flt, frt, brt, blt, color, [0, 0, 1]); // 상면
  pushQuad(target, blb, brb, frb, flb, color, [0, 0, -1]); // 하면
  pushQuad(target, flb, frb, frt, flt, color, [fx, fy, 0]); // 전면
  pushQuad(target, brb, blb, blt, brt, color, [-fx, -fy, 0]); // 후면
  pushQuad(target, blb, flb, flt, blt, color, [-rx, -ry, 0]); // 좌측
  pushQuad(target, frb, brb, brt, frt, color, [rx, ry, 0]); // 우측
}

/** 특정 고도에 수평 3D 원형 링(도넛) 생성 */
function appendHorizontalRing(
  target: number[],
  cx: number,
  cy: number,
  z: number,
  innerR: number,
  outerR: number,
  segments: number,
  color: Rgba,
): void {
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const i0: Vec3 = [cx + c0 * innerR, cy + s0 * innerR, z];
    const o0: Vec3 = [cx + c0 * outerR, cy + s0 * outerR, z];
    const o1: Vec3 = [cx + c1 * outerR, cy + s1 * outerR, z];
    const i1: Vec3 = [cx + c1 * innerR, cy + s1 * innerR, z];
    pushQuad(target, i0, o0, o1, i1, color, [0, 0, 1]);
  }
}

/** 지상↔지하 승강장을 수직으로 관통하는 환승 샤프트 + 층별 칼라 링 */
function appendVerticalShaft(
  buf: MeshBuffer,
  cx: number,
  cy: number,
  groundZ: number,
  bottomZ: number,
  radiusM: number,
  colorHex: string,
  ringAltitudes: number[],
  glassAlpha = 0.28,
): void {
  const topZ = groundZ + 2.5;
  const sides = 8;
  const coreR = Math.max(1.8, radiusM * 0.42);
  const coreColor = hexToRgba(colorHex, 0.9);
  const glassColor = hexToRgba(colorHex, glassAlpha);
  const collarColor = hexToRgba(colorHex, 0.95);

  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const nx = Math.cos((a0 + a1) / 2);
    const ny = Math.sin((a0 + a1) / 2);

    // 내부 솔리드 코어 기둥
    pushQuad(
      buf.solid,
      [cx + c0 * coreR, cy + s0 * coreR, bottomZ],
      [cx + c1 * coreR, cy + s1 * coreR, bottomZ],
      [cx + c1 * coreR, cy + s1 * coreR, topZ],
      [cx + c0 * coreR, cy + s0 * coreR, topZ],
      coreColor,
      [nx, ny, 0],
    );

    // 외곽 반투명 수직 유리 샤프트
    pushQuad(
      buf.glass,
      [cx + c0 * radiusM, cy + s0 * radiusM, bottomZ],
      [cx + c1 * radiusM, cy + s1 * radiusM, bottomZ],
      [cx + c1 * radiusM, cy + s1 * radiusM, topZ],
      [cx + c0 * radiusM, cy + s0 * radiusM, topZ],
      glassColor,
      [nx, ny, 0],
    );
  }

  // 지상 포털 칼라 링 및 층별 수평 칼라
  appendHorizontalRing(buf.solid, cx, cy, groundZ + 1.4, radiusM * 0.72, radiusM * 1.45, 20, collarColor);
  for (const z of ringAltitudes) {
    appendHorizontalRing(buf.solid, cx, cy, z, radiusM * 0.85, radiusM * 1.65, 20, hexToRgba(colorHex, 0.88));
  }
}

/** 지하 전동차 선두차 전방 3D 원뿔형 전조등 빔 (glass 패스) */
function appendHeadlightCone(
  target: number[],
  cx: number,
  cy: number,
  z: number,
  headingDeg: number,
  startFwdM: number,
  endFwdM: number,
  nearHalfW: number,
  farHalfW: number,
  heightM: number,
  color: Rgba,
): void {
  const { fx, fy, rx, ry } = headingVectors(headingDeg);
  const p = (f: number, r: number, dz: number): Vec3 => [cx + fx * f + rx * r, cy + fy * f + ry * r, z + dz];

  const nl = p(startFwdM, -nearHalfW, 0);
  const nr = p(startFwdM, nearHalfW, 0);
  const fl = p(endFwdM, -farHalfW, -0.5);
  const fr = p(endFwdM, farHalfW, -0.5);
  const nlt = p(startFwdM, -nearHalfW, heightM);
  const nrt = p(startFwdM, nearHalfW, heightM);
  const flt = p(endFwdM, -farHalfW, heightM * 1.6);
  const frt = p(endFwdM, farHalfW, heightM * 1.6);

  pushQuad(target, nl, nr, fr, fl, color, [0, 0, -1]);
  pushQuad(target, nlt, nrt, frt, flt, color, [0, 0, 1]);
  pushQuad(target, nl, nlt, flt, fl, color, [-rx, -ry, 0]);
  pushQuad(target, nrt, nr, fr, frt, color, [rx, ry, 0]);
}

function nearestTangentHeading(path: LatLng[], lat: number, lng: number): number {
  let bestIdx = 0;
  let bestD = Infinity;
  for (let i = 0; i < path.length; i++) {
    const d = Math.hypot((path[i][0] - lat) * 111_132, (path[i][1] - lng) * 88_650);
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  }
  const a = path[Math.max(0, bestIdx - 1)];
  const b = path[Math.min(path.length - 1, bestIdx + 1)];
  return bearingDeg(a, b);
}

/** 4호선 터널 포털 경사 깊이 (남측 지상 0m ↔ 북측 지하 -26m) */
export function line4TunnelDepthAt(distM: number): number {
  if (distM <= PORTAL_RAMP_BOTTOM_M) return DEPTH_LINE4_M;
  if (distM >= PORTAL_RAMP_TOP_M) return 0;
  const t = (distM - PORTAL_RAMP_BOTTOM_M) / (PORTAL_RAMP_TOP_M - PORTAL_RAMP_BOTTOM_M);
  // 부드러운 S-커브 램프
  const smooth = t * t * (3 - 2 * t);
  return DEPTH_LINE4_M * (1 - smooth);
}

/** 정적 지하 터널·역사 캐번·수직 환승 코어 메시 생성 (순수 함수 — Node tsx 검증 가능) */
export function buildStaticUndergroundMesh(
  state: UndergroundWebGLState,
  sampleGround: (lat: number, lng: number) => number,
): MeshBuffer {
  const buf = createMeshBuffer();
  const dark = state.isDark;
  const sel = state.selectedFutureRailLineId;

  if (state.showXray) {
    // 정거장 주변(135m 이내) 수직 심도선 중복 방지용 로컬 좌표 목록
    const xrayStationXYs: Array<readonly [number, number]> = [
      ...LINE4_STATIONS.filter((st) => st.query !== "금정").map((st) => {
        const [x, y] = toLocal(st.lat, st.lng, 0);
        return [x, y] as const;
      }),
      ...FUTURE_RAIL_STATIONS.map((st) => {
        const [x, y] = toLocal(st.lat, st.lng, 0);
        return [x, y] as const;
      }),
    ];

    // 1) 4호선 과천선 (B2 -26m ~ 금정 북측 터널 포털 지상 0m 램프)
    const l4Pts: Vec3[] = [];
    const l4Grounds: number[] = [];
    const stepM = 120;
    for (let d = 0; d <= PORTAL_RAMP_TOP_M; d += stepM) {
      const s = sampleLine4(d);
      if (!s) continue;
      const g = sampleGround(s.pos[0], s.pos[1]);
      l4Pts.push(toLocal(s.pos[0], s.pos[1], g - line4TunnelDepthAt(d)));
      l4Grounds.push(g);
    }
    const endS = sampleLine4(PORTAL_RAMP_TOP_M);
    if (endS) {
      const g = sampleGround(endS.pos[0], endS.pos[1]);
      l4Pts.push(toLocal(endS.pos[0], endS.pos[1], g - line4TunnelDepthAt(PORTAL_RAMP_TOP_M)));
      l4Grounds.push(g);
    }
    appendTube(
      buf,
      l4Pts,
      l4Grounds,
      xrayStationXYs,
      5.6,
      10,
      hexToRgba("#00a5de", dark ? 0.36 : 0.3),
      hexToRgba("#38bdf8", 0.96),
      hexToRgba("#0284c7", 0.92),
    );

    // 4호선 지하 정거장 캐번 & 수직 샤프트 (금정역은 지상이라 제외)
    for (const st of LINE4_STATIONS) {
      if (st.query === "금정" || st.query === "인덕원") continue;
      const g = sampleGround(st.lat, st.lng);
      const [cx, cy] = toLocal(st.lat, st.lng, g);
      const zFloor = g - DEPTH_LINE4_M - 3.5;
      const hdg = nearestTangentHeading(LINE4_TRACK_DOWN, st.lat, st.lng);
      appendOrientedBox(buf.solid, cx, cy, zFloor, zFloor + 9.2, 145, 24, hdg, hexToRgba("#0369a1", 0.88));
      appendOrientedBox(buf.solid, cx, cy, zFloor + 9.2, zFloor + 11.4, 138, 19, hdg, hexToRgba("#38bdf8", 0.96));
      appendVerticalShaft(buf, cx, cy, g, zFloor, 7.2, "#00a5de", [g - DEPTH_LINE4_M]);
    }

    // 2) 미래 광역철도 3개 노선 (B3 -48m: 인동선·월판선 / B4 -74m: GTX-C)
    const railSpecs: Array<{ id: FutureRailLineId; depth: number; radius: number }> = [
      { id: "indong", depth: DEPTH_B3_M, radius: 5.0 },
      { id: "wolpan", depth: DEPTH_B3_M, radius: 5.0 },
      { id: "gtxc", depth: DEPTH_GTXC_M, radius: 5.8 },
    ];
    for (const spec of railSpecs) {
      const line = FUTURE_RAIL_LINE_MAP[spec.id];
      const isDim = sel !== null && sel !== spec.id;
      const grounds = line.path.map(([lat, lng]) => sampleGround(lat, lng));
      const pts = line.path.map(([lat, lng], idx) => toLocal(lat, lng, grounds[idx] - spec.depth));
      const shellAlpha = isDim ? 0.14 : dark ? 0.4 : 0.34;
      const coreAlpha = isDim ? 0.45 : 0.98;
      const ribAlpha = isDim ? 0.25 : 0.92;
      appendTube(
        buf,
        pts,
        grounds,
        xrayStationXYs,
        sel === spec.id ? spec.radius * 1.2 : spec.radius,
        10,
        hexToRgba(line.color, shellAlpha),
        hexToRgba(line.glowColor, coreAlpha),
        hexToRgba(line.color, ribAlpha),
      );
    }

    // 3) 미래철도 지하 정거장 캐번 & 수직 환승 샤프트
    for (const st of FUTURE_RAIL_STATIONS) {
      const g = sampleGround(st.lat, st.lng);
      const [cx, cy] = toLocal(st.lat, st.lng, g);

      if (st.id === "st-indeogwon") {
        // 인덕원 4중 환승 허브: B2(4호선) · B3(인동+월판 교차) · B4(GTX-C) 적층 캐번 + 수직 코어 + 동심 링
        const zB2 = g - DEPTH_LINE4_M;
        const zB3 = g - DEPTH_B3_M;
        const zB4 = g - DEPTH_GTXC_M;

        const hdg4 = nearestTangentHeading(LINE4_TRACK_DOWN, st.lat, st.lng);
        const hdgInd = nearestTangentHeading(FUTURE_RAIL_LINE_MAP.indong.path, st.lat, st.lng);
        const hdgWp = nearestTangentHeading(FUTURE_RAIL_LINE_MAP.wolpan.path, st.lat, st.lng);
        const hdgGtx = nearestTangentHeading(FUTURE_RAIL_LINE_MAP.gtxc.path, st.lat, st.lng);

        // B2: 4호선
        appendOrientedBox(buf.solid, cx, cy, zB2 - 3.5, zB2 + 6, 155, 28, hdg4, hexToRgba("#0284c7", 0.9));
        appendHorizontalRing(buf.glass, cx, cy, zB2 - 1, 36, 56, 36, hexToRgba("#38bdf8", 0.48));
        appendHorizontalRing(buf.solid, cx, cy, zB2 - 0.6, 54, 58, 36, hexToRgba("#7dd3fc", 0.94));

        // B3: 인동선 + 월판선 교차 플랫폼
        appendOrientedBox(buf.solid, cx, cy, zB3 - 3.5, zB3 + 6, 165, 26, hdgInd, hexToRgba("#ea580c", 0.9));
        appendOrientedBox(buf.solid, cx, cy, zB3 - 3.0, zB3 + 6.5, 165, 26, hdgWp, hexToRgba("#0891b2", 0.9));
        appendHorizontalRing(buf.glass, cx, cy, zB3 - 1, 56, 80, 40, hexToRgba("#22d3ee", 0.36));
        appendHorizontalRing(buf.solid, cx, cy, zB3 - 0.6, 77, 81, 40, hexToRgba("#fdba74", 0.94));

        // B4: GTX-C 대심도
        appendOrientedBox(buf.solid, cx, cy, zB4 - 4.0, zB4 + 7, 195, 34, hdgGtx, hexToRgba("#6d28d9", 0.92));
        appendHorizontalRing(buf.glass, cx, cy, zB4 - 1, 78, 108, 44, hexToRgba("#a78bfa", 0.36));
        appendHorizontalRing(buf.solid, cx, cy, zB4 - 0.6, 104, 109, 44, hexToRgba("#c4b5fd", 0.95));

        // 지상~B4 관통 대형 수직 환승 코어
        appendVerticalShaft(buf, cx, cy, g, zB4 - 5, 13, "#38bdf8", [zB2, zB3, zB4], 0.34);
        continue;
      }

      const primaryLine = FUTURE_RAIL_LINE_MAP[st.primaryLineId];
      const depth = st.primaryLineId === "gtxc" ? DEPTH_GTXC_M : DEPTH_B3_M;
      const zFloor = g - depth - 3.5;
      const hdg = nearestTangentHeading(primaryLine.path, st.lat, st.lng);
      appendOrientedBox(buf.solid, cx, cy, zFloor, zFloor + 9.5, 145, 24, hdg, hexToRgba(primaryLine.color, 0.88));
      appendOrientedBox(buf.solid, cx, cy, zFloor + 9.5, zFloor + 11.8, 138, 19, hdg, hexToRgba(primaryLine.glowColor, 0.95));
      appendVerticalShaft(buf, cx, cy, g, zFloor, 7.6, primaryLine.color, [g - depth]);
    }
  }

  if (state.showLine1Underground) {
    // 4) 경부선 1호선 지하화 (-24m)
    const l1StationXYs: Array<readonly [number, number]> = LINE1_STATIONS.map((st) => {
      const [x, y] = toLocal(st.lat, st.lng, 0);
      return [x, y] as const;
    });
    const l1Grounds = LINE1_TRACK.map(([lat, lng]) => sampleGround(lat, lng));
    const l1Pts = LINE1_TRACK.map(([lat, lng], idx) => toLocal(lat, lng, l1Grounds[idx] - DEPTH_LINE1_M));
    appendTube(
      buf,
      l1Pts,
      l1Grounds,
      l1StationXYs,
      6.0,
      10,
      hexToRgba("#0052a4", dark ? 0.42 : 0.34),
      hexToRgba("#60a5fa", 0.98),
      hexToRgba("#2563eb", 0.92),
    );

    for (const st of LINE1_STATIONS) {
      const g = sampleGround(st.lat, st.lng);
      const [cx, cy] = toLocal(st.lat, st.lng, g);
      const zFloor = g - DEPTH_LINE1_M - 3.8;
      const hdg = nearestTangentHeading(LINE1_TRACK, st.lat, st.lng);
      appendOrientedBox(buf.solid, cx, cy, zFloor, zFloor + 9.6, 162, 26, hdg, hexToRgba("#1d4ed8", 0.88));
      appendOrientedBox(buf.solid, cx, cy, zFloor + 9.6, zFloor + 11.8, 154, 21, hdg, hexToRgba("#93c5fd", 0.96));
      appendVerticalShaft(buf, cx, cy, g, zFloor, 7.6, "#3b82f6", [g - DEPTH_LINE1_M]);
    }
  }

  return buf;
}

/** 실시간 8량 편성 3D 지하 전동차 동적 메시 생성 */
function buildTrainsMesh(
  state: UndergroundWebGLState,
  trains: UndergroundLiveTrains,
  sampleGround: (lat: number, lng: number) => number,
): MeshBuffer {
  const buf = createMeshBuffer();
  const s = Math.max(0.85, Math.min(3.2, trains.zoomScale)) * 1.5;
  const carL = 19.2 * s;
  const carW = 4.9 * s;
  const carGap = 21.2 * s;
  const H = 1.05 * s;
  const trackOffsetM = -Math.max(4.5, carW * 0.66);

  const renderLine = (
    list: SyncedSubwayTrain[],
    sampleFn: (d: number) => { pos: LatLng; headingDown: number } | null,
    defaultStripeHex: string,
    getDepth: (d: number) => number,
  ) => {
    for (const t of list) {
      const isUp = t.direction === "up";
      const isExpress = /급행|특급|ITX/i.test(t.trainType);
      const stripe = hexToRgba(isExpress ? "#ef4444" : defaultStripeHex, 1);
      const body = hexToRgba("#e0f2fe", 0.98);
      const win = hexToRgba("#0f172a", 0.96);
      const headlight = hexToRgba("#fef08a", 1);
      const taillight = hexToRgba("#fb7185", 1);
      const beam = hexToRgba("#bae6fd", 0.34);

      for (let c = 0; c < SUBWAY_CAR_COUNT; c++) {
        const carDistM = isUp ? t.headDistM + c * carGap : t.headDistM - c * carGap;
        const depth = getDepth(carDistM);
        // 지상 노출 구간(포털 바깥)은 MapLibre vehicles-3d 가 그리므로 이중 렌더 방지
        if (depth <= 0.8) continue;

        const smp = sampleFn(carDistM);
        if (!smp) continue;

        const heading = isUp ? (smp.headingDown + 180) % 360 : smp.headingDown;
        const groundZ = sampleGround(smp.pos[0], smp.pos[1]);
        const zBase = groundZ - depth - 1.6;
        const [tx, ty] = toLocal(smp.pos[0], smp.pos[1], zBase);
        const { fx, fy, rx, ry } = headingVectors(heading);
        const cx = tx + rx * trackOffsetM;
        const cy = ty + ry * trackOffsetM;

        // 차체 본체
        appendOrientedBox(buf.solid, cx, cy, zBase, zBase + 4.8 * H, carL, carW, heading, body);
        // 측면 객실 유리창 띠
        appendOrientedBox(buf.solid, cx, cy, zBase + 2.1 * H, zBase + 3.9 * H, carL * 0.9, carW * 1.05, heading, win);
        // 노선색 발광 지붕 띠
        appendOrientedBox(buf.solid, cx, cy, zBase + 4.8 * H, zBase + 6.1 * H, carL * 0.94, carW * 0.9, heading, stripe);

        if (c === 0) {
          const hx = cx + fx * carL * 0.48;
          const hy = cy + fy * carL * 0.48;
          appendOrientedBox(buf.solid, hx, hy, zBase + 1.3 * H, zBase + 3.5 * H, carL * 0.16, carW * 0.96, heading, headlight);
          appendHeadlightCone(
            buf.glass,
            cx,
            cy,
            zBase + 1.0 * H,
            heading,
            carL * 0.52,
            carL * 2.7,
            carW * 0.45,
            carW * 1.45,
            2.6 * H,
            beam,
          );
        } else if (c === SUBWAY_CAR_COUNT - 1) {
          const bx = cx - fx * carL * 0.48;
          const by = cy - fy * carL * 0.48;
          appendOrientedBox(buf.solid, bx, by, zBase + 1.4 * H, zBase + 3.2 * H, carL * 0.14, carW * 0.92, heading, taillight);
        }
      }
    }
  };

  if (state.showXray && trains.line4.length > 0) {
    renderLine(trains.line4, sampleLine4, "#00a5de", line4TunnelDepthAt);
  }
  if (state.showLine1Underground && trains.line1.length > 0) {
    renderLine(trains.line1, sampleLine1, "#0052a4", () => DEPTH_LINE1_M);
  }

  return buf;
}

/** Node `tsx` 환경에서 기하학·깊이 정렬·NaN 여부를 검증하기 위한 프리뷰 헬퍼 */
export function buildUndergroundGeometryPreview(
  state: UndergroundWebGLState,
  groundM = 45,
): {
  solidVertices: number;
  glassVertices: number;
  minZ: number;
  maxZ: number;
  hasNaN: boolean;
} {
  const buf = buildStaticUndergroundMesh(state, () => groundM);
  let minZ = Infinity;
  let maxZ = -Infinity;
  let hasNaN = false;
  for (const arr of [buf.solid, buf.glass]) {
    for (let i = 0; i < arr.length; i += FLOATS_PER_VERTEX) {
      for (let k = 0; k < FLOATS_PER_VERTEX; k++) {
        if (!Number.isFinite(arr[i + k])) hasNaN = true;
      }
      const z = arr[i + 2];
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  return {
    solidVertices: buf.solid.length / FLOATS_PER_VERTEX,
    glassVertices: buf.glass.length / FLOATS_PER_VERTEX,
    minZ,
    maxZ,
    hasNaN,
  };
}

const VERT_SRC = `#version 300 es
precision highp float;
uniform mat4 u_matrix;
in vec3 a_pos;
in vec3 a_normal;
in vec4 a_color;
out vec3 v_normal;
out vec4 v_color;
void main() {
  gl_Position = u_matrix * vec4(a_pos, 1.0);
  v_normal = a_normal;
  v_color = a_color;
}
`;

const FRAG_SRC = `#version 300 es
precision mediump float;
uniform float u_emissive;
uniform float u_dark;
in vec3 v_normal;
in vec4 v_color;
out vec4 fragColor;
void main() {
  vec3 n = normalize(v_normal);
  vec3 lightDir = normalize(vec3(0.45, 0.55, 0.70));
  float ndl = abs(dot(n, lightDir));
  float hemi = 0.5 + 0.5 * n.z;
  float shade = mix(0.68, 1.05, 0.55 * ndl + 0.45 * hemi);
  float glowBoost = mix(1.0, 1.18, u_dark);
  vec3 lit = v_color.rgb * (shade + u_emissive) * glowBoost;
  lit = clamp(lit, 0.0, 1.0);
  float a = v_color.a;
  fragColor = vec4(lit * a, a);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error("[UndergroundWebGL] shader error:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface BufferPair {
  vao: WebGLVertexArrayObject | null;
  vbo: WebGLBuffer | null;
  count: number;
}

export class UndergroundWebGLLayer implements CustomLayerInterface {
  readonly id = "underground-webgl-3d";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  private map: MlMap | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private uMatrix: WebGLUniformLocation | null = null;
  private uEmissive: WebGLUniformLocation | null = null;
  private uDark: WebGLUniformLocation | null = null;
  private aPos = -1;
  private aNormal = -1;
  private aColor = -1;

  private staticSolid: BufferPair = { vao: null, vbo: null, count: 0 };
  private staticGlass: BufferPair = { vao: null, vbo: null, count: 0 };
  private trainSolid: BufferPair = { vao: null, vbo: null, count: 0 };
  private trainGlass: BufferPair = { vao: null, vbo: null, count: 0 };

  private localToMercator = buildLocalToMercatorMatrix(ANCHOR_MERC_X, ANCHOR_MERC_Y, ANCHOR_METER_SCALE);
  private mvpOut = new Float32Array(16);

  private state: UndergroundWebGLState = {
    showXray: false,
    showLine1Underground: false,
    isDark: false,
    selectedFutureRailLineId: null,
  };
  private trains: UndergroundLiveTrains = { line1: [], line4: [], zoomScale: 1 };

  private staticDirty = true;
  private trainsDirty = true;
  private lastTerrainEnabled: boolean | null = null;
  private hasRealTerrain = false;
  private lastTerrainCheckMs = 0;

  isActive(): boolean {
    return this.state.showXray || this.state.showLine1Underground;
  }

  setState(next: Partial<UndergroundWebGLState>): void {
    const merged: UndergroundWebGLState = { ...this.state, ...next };
    const changed =
      merged.showXray !== this.state.showXray ||
      merged.showLine1Underground !== this.state.showLine1Underground ||
      merged.isDark !== this.state.isDark ||
      merged.selectedFutureRailLineId !== this.state.selectedFutureRailLineId;
    if (!changed) return;
    this.state = merged;
    this.staticDirty = true;
    this.trainsDirty = true;
    this.map?.triggerRepaint();
  }

  setLiveTrains(next: UndergroundLiveTrains): void {
    this.trains = next;
    this.trainsDirty = true;
  }

  onAdd(map: MlMap, gl: WebGL2RenderingContext): void {
    this.map = map;
    if (typeof gl.createVertexArray !== "function") return;
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }
    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("[UndergroundWebGL] link error:", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return;
    }

    this.program = program;
    this.uMatrix = gl.getUniformLocation(program, "u_matrix");
    this.uEmissive = gl.getUniformLocation(program, "u_emissive");
    this.uDark = gl.getUniformLocation(program, "u_dark");
    this.aPos = gl.getAttribLocation(program, "a_pos");
    this.aNormal = gl.getAttribLocation(program, "a_normal");
    this.aColor = gl.getAttribLocation(program, "a_color");

    this.staticSolid = this.createPair(gl);
    this.staticGlass = this.createPair(gl);
    this.trainSolid = this.createPair(gl);
    this.trainGlass = this.createPair(gl);

    this.staticDirty = true;
    this.trainsDirty = true;
  }

  private createPair(gl: WebGL2RenderingContext): BufferPair {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    if (this.aPos >= 0) {
      gl.enableVertexAttribArray(this.aPos);
      gl.vertexAttribPointer(this.aPos, 3, gl.FLOAT, false, BYTES_PER_VERTEX, 0);
    }
    if (this.aNormal >= 0) {
      gl.enableVertexAttribArray(this.aNormal);
      gl.vertexAttribPointer(this.aNormal, 3, gl.FLOAT, false, BYTES_PER_VERTEX, 12);
    }
    if (this.aColor >= 0) {
      gl.enableVertexAttribArray(this.aColor);
      gl.vertexAttribPointer(this.aColor, 4, gl.FLOAT, false, BYTES_PER_VERTEX, 24);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return { vao, vbo, count: 0 };
  }

  private uploadPair(
    gl: WebGL2RenderingContext,
    pair: BufferPair,
    data: number[],
    usage: number,
  ): void {
    pair.count = data.length / FLOATS_PER_VERTEX;
    if (!pair.vbo || pair.count === 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, pair.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), usage);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  private sampleGroundM(lat: number, lng: number): number {
    const map = this.map;
    if (!map || !map.getTerrain()) return 0;
    const elev = map.queryTerrainElevation({ lng, lat });
    if (typeof elev === "number" && Number.isFinite(elev)) return elev;
    return FALLBACK_TERRAIN_GROUND_M;
  }

  private checkTerrainChange(): void {
    const map = this.map;
    if (!map) return;
    const terrainOn = Boolean(map.getTerrain());
    if (this.lastTerrainEnabled !== terrainOn) {
      this.lastTerrainEnabled = terrainOn;
      this.hasRealTerrain = false;
      this.staticDirty = true;
      this.trainsDirty = true;
    }
    if (terrainOn && !this.hasRealTerrain) {
      const now = performance.now();
      if (now - this.lastTerrainCheckMs > 500) {
        this.lastTerrainCheckMs = now;
        const probe = map.queryTerrainElevation({ lng: 126.97697, lat: 37.40163 });
        if (typeof probe === "number" && Number.isFinite(probe)) {
          this.hasRealTerrain = true;
          this.staticDirty = true;
          this.trainsDirty = true;
        }
      }
    }
  }

  render(gl: WebGL2RenderingContext, options: CustomRenderMethodInput): void {
    if (!this.isActive() || !this.program || !this.gl) return;
    const mainMatrix = options.defaultProjectionData?.mainMatrix;
    if (!mainMatrix) return;

    this.checkTerrainChange();

    const groundSampler = (lat: number, lng: number) => this.sampleGroundM(lat, lng);

    if (this.staticDirty) {
      this.staticDirty = false;
      const mesh = buildStaticUndergroundMesh(this.state, groundSampler);
      this.uploadPair(gl, this.staticSolid, mesh.solid, gl.STATIC_DRAW);
      this.uploadPair(gl, this.staticGlass, mesh.glass, gl.STATIC_DRAW);
    }

    if (this.trainsDirty) {
      this.trainsDirty = false;
      const mesh = buildTrainsMesh(this.state, this.trains, groundSampler);
      this.uploadPair(gl, this.trainSolid, mesh.solid, gl.DYNAMIC_DRAW);
      this.uploadPair(gl, this.trainGlass, mesh.glass, gl.DYNAMIC_DRAW);
    }

    if (
      this.staticSolid.count === 0 &&
      this.staticGlass.count === 0 &&
      this.trainSolid.count === 0 &&
      this.trainGlass.count === 0
    ) {
      return;
    }

    mulMat4F64(mainMatrix, this.localToMercator, this.mvpOut);

    // 지형·건물 지면 깊이 버퍼를 초기화해 음수 깊이(-z) 구조물들이 서로 정확히 깊이 테스트되도록 함
    gl.enable(gl.DEPTH_TEST);
    gl.depthRange(0, 1);
    gl.clearDepth(1.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.program);
    if (this.uMatrix) gl.uniformMatrix4fv(this.uMatrix, false, this.mvpOut);
    if (this.uDark) gl.uniform1f(this.uDark, this.state.isDark ? 1.0 : 0.0);

    // Pass 1: 불투명 코어 (터널 내부 레일 코어·역사 캐번·수직 샤프트 코어·실시간 3D 전동차)
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    if (this.uEmissive) gl.uniform1f(this.uEmissive, 0.28);
    if (this.staticSolid.vao && this.staticSolid.count > 0) {
      gl.bindVertexArray(this.staticSolid.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.staticSolid.count);
    }
    if (this.uEmissive) gl.uniform1f(this.uEmissive, 0.42);
    if (this.trainSolid.vao && this.trainSolid.count > 0) {
      gl.bindVertexArray(this.trainSolid.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.trainSolid.count);
    }

    // Pass 2: 반투명 셸 (10각 유리 터널·인덕원 층별 깊이 링·수직 외곽 유리·전조등 원뿔 빔)
    gl.depthMask(false);
    gl.depthFunc(gl.LEQUAL);
    if (this.uEmissive) gl.uniform1f(this.uEmissive, 0.34);
    if (this.staticGlass.vao && this.staticGlass.count > 0) {
      gl.bindVertexArray(this.staticGlass.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.staticGlass.count);
    }
    if (this.uEmissive) gl.uniform1f(this.uEmissive, 0.55);
    if (this.trainGlass.vao && this.trainGlass.count > 0) {
      gl.bindVertexArray(this.trainGlass.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.trainGlass.count);
    }

    // 후속 2D 심볼/라벨 패스를 위해 GL 상태 복원
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.useProgram(null);
  }

  onRemove(_map: MlMap, gl: WebGL2RenderingContext): void {
    for (const pair of [this.staticSolid, this.staticGlass, this.trainSolid, this.trainGlass]) {
      if (pair.vao) gl.deleteVertexArray(pair.vao);
      if (pair.vbo) gl.deleteBuffer(pair.vbo);
      pair.vao = null;
      pair.vbo = null;
      pair.count = 0;
    }
    if (this.program) {
      gl.deleteProgram(this.program);
      this.program = null;
    }
    this.gl = null;
    this.map = null;
  }
}
