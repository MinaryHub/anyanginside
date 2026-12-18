/**
 * 행정경계 대비 좌표 검증 (안양시).
 *   npm run verify:geo
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function parseBoundary() {
  const src = readFileSync(join(root, "src/lib/anyang-boundary.ts"), "utf8");
  const body = src.split("ANYANG_BOUNDARY")[1].split("];")[0];
  return [...body.matchAll(/\[(-?[\d.]+), (-?[\d.]+)\]/g)].map((m) => [
    Number(m[1]),
    Number(m[2]),
  ]);
}

function parsePoints(file, exportName) {
  const src = readFileSync(join(root, file), "utf8");
  const body = src.split(`export const ${exportName}`)[1].split("];")[0];
  return [...body.matchAll(/\{[\s\S]*?\}/g)]
    .map((m) => {
      const name = m[0].match(/name:\s*"([^"]+)"/)?.[1];
      const lat = m[0].match(/lat:\s*(-?[\d.]+)/)?.[1];
      const lng = m[0].match(/lng:\s*(-?[\d.]+)/)?.[1];
      return name && lat && lng ? { name, lat: Number(lat), lng: Number(lng) } : null;
    })
    .filter(Boolean);
}

function parseDongRings() {
  const src = readFileSync(join(root, "src/lib/dong-boundaries.ts"), "utf8");
  const body = src.split("DONG_BOUNDARIES")[1];
  const rings = {};
  for (const m of body.matchAll(/"([^"]+)":\s*\[((?:\[[-\d.,]+\],?)+)\]/g)) {
    rings[m[1]] = [...m[2].matchAll(/\[(-?[\d.]+),(-?[\d.]+)\]/g)].map((p) => [
      Number(p[1]),
      Number(p[2]),
    ]);
  }
  return rings;
}

function centroid(ring) {
  let a = 0, cx = 0, cy = 0;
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

function inside(lat, lng, poly) {
  let c = false;
  for (let i = 0, n = poly.length; i < n; i++) {
    const [y1, x1] = poly[i];
    const [y2, x2] = poly[(i + 1) % n];
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) c = !c;
  }
  return c;
}

const ring = parseBoundary();
const OUTSIDE = [
  { name: "의왕시청", lat: 37.3448, lng: 126.9683 },
  { name: "군포시청", lat: 37.3617, lng: 126.9352 },
  { name: "과천시청", lat: 37.4292, lng: 126.9877 },
  { name: "광명시청", lat: 37.4785, lng: 126.8643 },
  { name: "수원시청", lat: 37.2636, lng: 127.0286 },
];

let failed = 0;
const check = (label, ok, detail) => {
  if (!ok) failed++;
  console.log(`  ${ok ? "✓" : "✗"} ${label}${detail ? `  ${detail}` : ""}`);
};

console.log(`경계 꼭짓점 ${ring.length}개\n`);
console.log("경계 내부여야 하는 좌표 (랜드마크 + 31개동 대표점)");
const dongRings = parseDongRings();
const dongPoints = Object.entries(dongRings).map(([name, r]) => ({
  name,
  ...centroid(r),
}));
const landmarks = parsePoints("src/lib/anyang.ts", "LANDMARKS");
for (const p of landmarks) {
  check(p.name, inside(p.lat, p.lng, ring), `${p.lat}, ${p.lng}`);
}

console.log("\n경계 외부여야 하는 좌표");
for (const p of OUTSIDE) check(p.name, !inside(p.lat, p.lng, ring));

console.log("\n행정동 경계 (31개동)");
{
  const names = Object.keys(dongRings);
  check(`경계 31개`, names.length === 31, `${names.length}개`);

  for (const d of dongPoints) {
    const own = dongRings[d.name];
    const inOwn = inside(d.lat, d.lng, own);
    const alsoIn = names.filter((n) => n !== d.name && inside(d.lat, d.lng, dongRings[n]));
    check(
      `${d.name} (${own.length}점)`,
      inOwn && alsoIn.length === 0,
      inOwn ? (alsoIn.length ? `다른 동에도 포함: ${alsoIn.join(",")}` : "") : "자기 동 밖",
    );
  }

  const outsideCity = dongPoints.filter((d) => !inside(d.lat, d.lng, ring));
  check(
    `대표점 전부 시 경계 내부`,
    outsideCity.length === 0,
    outsideCity.map((d) => d.name).join(",") || "",
  );

  const popNames = [
    ...readFileSync(join(root, "src/lib/population.ts"), "utf8").matchAll(
      /name:\s*"([^"]+)"/g,
    ),
  ].map((m) => m[1]);
  const missing = popNames.filter((n) => !names.includes(n));
  check(`인구 데이터의 동 이름과 경계 키 일치`, missing.length === 0, missing.join(","));
}

console.log("\n인구 데이터");
{
  const src = readFileSync(join(root, "src/lib/population.ts"), "utf8");
  const body = src.split("const RAW")[1].split("];")[0];
  const pops = [...body.matchAll(/population:\s*([\d_]+)/g)].map((m) =>
    Number(m[1].replace(/_/g, "")),
  );
  const areas = [...body.matchAll(/area:\s*([\d.]+)/g)].map((m) => Number(m[1]));
  const total = pops.reduce((a, b) => a + b, 0);
  const areaSum = areas.reduce((a, b) => a + b, 0);

  check(`행정동 31개`, pops.length === 31, `${pops.length}개`);
  check(`인구 전부 양수`, pops.every((p) => p > 0));
  check(
    `합계 ${total.toLocaleString("ko-KR")}명 (54만~59만 범위)`,
    total > 540_000 && total < 590_000,
  );
  check(
    `면적 합 ${areaSum.toFixed(2)}km² ≈ 공식 58.48km²`,
    Math.abs(areaSum - 58.48) < 1.0,
  );
}

console.log(failed === 0 ? "\n전부 통과" : `\n${failed}건 실패`);
process.exit(failed === 0 ? 0 : 1);
