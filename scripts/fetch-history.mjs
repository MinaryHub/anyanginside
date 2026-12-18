/**
 * 안양시 연도별 인구 이력을 행정안전부 원자료에서 받아 소스로 굳힌다.
 *   npm run history:fetch                 (2008년 ~ 지난해 연말 기준)
 *   npm run history:fetch -- --to 2025    (마지막 연도를 정해 받기)
 *
 * 원본: 행정안전부 주민등록 인구통계 (https://jumin.mois.go.kr)
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://jumin.mois.go.kr";
const SIDO = "4100000000"; // 경기도
const FROM = 2008;

const TARGETS = [
  { key: "안양시", code: "4117000000", keepSelf: true },
  { key: "만안구", code: "4117100000", keepSelf: false },
  { key: "동안구", code: "4117300000", keepSelf: false },
];

const RENAME_MAP = {
  석수3동: "충훈동",
  관양1동: "관양동",
  관양2동: "인덕원동",
  박달1동: "박달동",
  박달2동: "호현동",
  안양8동: "명학동",
  안양9동: "병목안동",
};

const args = process.argv.slice(2);
const toIdx = args.indexOf("--to");
const TO = toIdx >= 0 ? Number(args[toIdx + 1]) : new Date().getFullYear() - 1;
if (!Number.isInteger(TO) || TO < FROM) {
  console.error(`--to 는 ${FROM} 이상의 연도여야 합니다`);
  process.exit(1);
}

async function session() {
  const res = await fetch(`${BASE}/statMonth.do`, { signal: AbortSignal.timeout(15_000) });
  const cookies = res.headers.getSetCookie?.() ?? [];
  return cookies.map((c) => c.split(";")[0]).join("; ");
}

async function query(path, cookie, sigunguCode, extra) {
  const body = new URLSearchParams({
    sltOrgType: "2",
    sltOrgLvl1: SIDO,
    sltOrgLvl2: sigunguCode,
    sltUndefType: "",
    nowYear: String(new Date().getFullYear()),
    searchYearMonth: "year",
    searchYearStart: String(FROM),
    searchMonthStart: "12",
    searchYearEnd: String(TO),
    searchMonthEnd: "12",
    sltOrderType: "1",
    sltOrderValue: "ASC",
    category: "month",
    ...extra,
  });
  const res = await fetch(`${BASE}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", Cookie: cookie },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${path} 응답 ${res.status}`);
  return res.text();
}

function rows(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, "");
  return [...clean.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
    .map((m) =>
      [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) =>
        x[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(),
      ),
    )
    .filter((r) => r.length > 10);
}

const num = (s) => {
  const n = Number(String(s).replace(/,/g, ""));
  if (!Number.isFinite(n)) throw new Error(`숫자가 아닌 값: ${s}`);
  return n;
};

const regionName = (s) => {
  const cleaned = s.replace(/^\*\s*/, "").trim();
  const stripped = cleaned.replace(/^경기도\s+/, "").replace(/^안양시\s+/, "").trim();
  const base = stripped.replace(/^(만안구|동안구)\s+/, "").trim();
  if (base === "만안구" || base === "동안구" || base === "안양시") return base;
  return RENAME_MAP[base] ?? base;
};

function mergeSeries(prev, next) {
  if (!prev) return next;
  return {
    population: prev.population.map((v, i) => (v > 0 ? v : next.population[i])),
    households: prev.households.map((v, i) => (v > 0 ? v : next.households[i])),
    male: prev.male.map((v, i) => (v > 0 ? v : next.male[i])),
    female: prev.female.map((v, i) => (v > 0 ? v : next.female[i])),
    young: prev.young && next.young ? prev.young.map((v, i) => (v > 0 ? v : next.young[i])) : next.young || prev.young,
    working: prev.working && next.working ? prev.working.map((v, i) => (v > 0 ? v : next.working[i])) : next.working || prev.working,
    old: prev.old && next.old ? prev.old.map((v, i) => (v > 0 ? v : next.old[i])) : next.old || prev.old,
  };
}

const years = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i);
const cookie = await session();
const regions = new Map();

for (const t of TARGETS) {
  const popHtml = await query("statMonth.do", cookie, t.code, {
    gender: "gender",
    generation: "generation",
  });
  for (const r of rows(popHtml)) {
    const rawName = r[1];
    const name = regionName(rawName);
    if (!t.keepSelf && (name === "안양시" || name === "만안구" || name === "동안구")) {
      if (name !== t.key) continue;
    }
    if (t.keepSelf && name !== "안양시") continue;
    const cells = r.slice(2);
    if (cells.length !== years.length * 5) {
      throw new Error(`${name}: 인구 칸 수 ${cells.length} ≠ ${years.length * 5}`);
    }
    const at = (y, k) => num(cells[y * 5 + k]);
    const entry = {
      population: years.map((_, y) => at(y, 0)),
      households: years.map((_, y) => at(y, 1)),
      male: years.map((_, y) => at(y, 3)),
      female: years.map((_, y) => at(y, 4)),
    };
    regions.set(name, mergeSeries(regions.get(name), entry));
  }

  const ageHtml = await query("ageStatMonth.do", cookie, t.code, {
    sltArgTypes: "5",
    sltArgTypeA: "0",
    sltArgTypeB: "100",
    sum: "sum",
  });
  const sum = (a, from, to) => a.slice(from, to).reduce((s, v) => s + v, 0);
  for (const r of rows(ageHtml)) {
    const name = regionName(r[1]);
    const target = regions.get(name);
    if (!target) continue;
    const cells = r.slice(2).map(num);
    if (cells.length !== years.length * 23) continue;
    const young = [];
    const working = [];
    const old = [];
    years.forEach((_, y) => {
      const bands = cells.slice(y * 23 + 2, y * 23 + 23);
      young.push(sum(bands, 0, 3));
      working.push(sum(bands, 3, 13));
      old.push(sum(bands, 13, 21));
    });
    regions.set(name, mergeSeries(target, { ...target, young, working, old }));
  }
}

const city = regions.get("안양시");
if (!city?.old) throw new Error("안양시 행이 없습니다 — 사이트 응답 형식을 확인하세요");
const orderedKeys = ["안양시", ...[...regions.keys()].filter((k) => k !== "안양시" && regions.get(k)?.old)];

const fetchedAt = new Date().toISOString().slice(0, 10);
const series = (name) => {
  const r = regions.get(name);
  return `  ${JSON.stringify(name)}: {
    population: ${JSON.stringify(r.population)},
    households: ${JSON.stringify(r.households)},
    male: ${JSON.stringify(r.male)},
    female: ${JSON.stringify(r.female)},
    young: ${JSON.stringify(r.young)},
    working: ${JSON.stringify(r.working)},
    old: ${JSON.stringify(r.old)},
  },`;
};

const out = `/**
 * 안양시 연도별 인구 이력 (자동 생성 — 직접 고치지 말 것)
 *
 * 생성: npm run history:fetch (scripts/fetch-history.mjs), ${fetchedAt}
 * 출처: 행정안전부 주민등록 인구통계 — 주민등록 인구 및 세대현황 · 연령별 인구현황
 * 기준: 매년 12월 말, 등록구분 전체(거주자·거주불명자·재외국민, 외국인 제외)
 */

export interface RegionHistory {
  population: number[];
  households: number[];
  male: number[];
  female: number[];
  /** 0-14세 */
  young: number[];
  /** 15-64세 */
  working: number[];
  /** 65세 이상 */
  old: number[];
}

export const HISTORY_YEARS: number[] = ${JSON.stringify(years)};

export const HISTORY_FETCHED_AT = ${JSON.stringify(fetchedAt)};

export const CITY_HISTORY_KEY = "안양시";

export const POPULATION_HISTORY: Record<string, RegionHistory> = {
${orderedKeys.map(series).join("\n")}
};
`;

const dest = join(root, "src/lib/anyang-history-data.ts");
writeFileSync(dest, out);
console.log(`✓ ${FROM}~${TO}년 · 안양시 외 ${orderedKeys.length - 1}개 구·동 → ${dest}`);
console.log(`  ${FROM}년 ${city.population[0].toLocaleString()}명 → ${TO}년 ${city.population.at(-1).toLocaleString()}명`);
