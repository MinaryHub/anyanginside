import {
  timedFetch,
  ok,
  fail,
  nowISO,
  normalizeServiceKey,
  kstDateParts,
  parseDataGoKr,
  asArray,
} from "@/lib/fetcher";
import { fetchWithSharedCache } from "@/lib/sharedCache";
import { ANYANG } from "@/lib/anyang";
import { fetchAlerts } from "@/lib/alerts";
import type { WeatherPayload, WeatherForecastItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const CACHE_SEC = 600;
const KMA_BASE = "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0";

const SKY: Record<string, string> = { "1": "맑음", "3": "구름많음", "4": "흐림" };
const PTY: Record<string, string> = {
  "0": "없음",
  "1": "비",
  "2": "비/눈",
  "3": "눈",
  "4": "소나기",
  "5": "빗방울",
  "6": "빗방울/눈날림",
  "7": "눈날림",
};

interface KmaItem {
  category: string;
  obsrValue?: string;
  fcstValue?: string;
  fcstDate?: string;
  fcstTime?: string;
}

function ncstBaseTime() {
  const { minute } = kstDateParts();
  const offsetMin = minute < 45 ? 60 + minute : minute;
  const base = kstDateParts(-offsetMin * 60_000);
  return { date: base.ymd, hour: base.hh };
}

function vilageBase() {
  const slots = [2, 5, 8, 11, 14, 17, 20, 23];
  const { ymd, hour, minute } = kstDateParts();
  const usable = slots.filter((s) => hour > s || (hour === s && minute >= 15));
  if (usable.length === 0) {
    const yesterday = kstDateParts(-86_400_000);
    return { date: yesterday.ymd, time: "2300" };
  }
  return { date: ymd, time: `${String(usable[usable.length - 1]).padStart(2, "0")}00` };
}

async function callKma(path: string, params: Record<string, string>, key: string) {
  const qs = new URLSearchParams({
    dataType: "JSON",
    numOfRows: "1000",
    pageNo: "1",
    nx: String(ANYANG.grid.nx),
    ny: String(ANYANG.grid.ny),
    ...params,
  });
  const res = await timedFetch(`${KMA_BASE}/${path}?serviceKey=${normalizeServiceKey(key)}&${qs}`);
  const json = parseDataGoKr(await res.text()) as {
    response?: { body?: { items?: { item?: KmaItem | KmaItem[] } } };
  };
  return asArray<KmaItem>(json?.response?.body?.items?.item);
}

function parseNum(v: string | null | undefined): number | null {
  if (v == null || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseHumidity(v: string | null | undefined): number | null {
  const n = parseNum(v);
  if (n == null || n < 0 || n > 100) return null;
  return Math.round(n);
}

export function parseKmaSnowCm(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "적설없음" || trimmed === "0" || trimmed === "0.0" || trimmed === "-") {
    return null;
  }
  if (/미만/.test(trimmed)) {
    const m = trimmed.match(/[0-9]+(?:\.[0-9]+)?/);
    const n = m ? Number.parseFloat(m[0]) : NaN;
    return Number.isFinite(n) && n > 0 ? Math.round(n * 5) / 10 : 0.3;
  }
  const n = Number.parseFloat(trimmed.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
}

const EMPTY: WeatherPayload = {
  now: null,
  forecast: [],
  alerts: [],
  source: "kma",
  updatedAt: "",
};

const OPEN_METEO_WEATHER =
  `https://api.open-meteo.com/v1/forecast?latitude=${ANYANG.center.lat}&longitude=${ANYANG.center.lng}` +
  `&current=temperature_2m,relative_humidity_2m,precipitation,snowfall,weather_code,wind_speed_10m,wind_direction_10m` +
  `&hourly=temperature_2m,precipitation_probability,snowfall,weather_code&timezone=Asia%2FSeoul&forecast_days=2`;

function decodeWmoCode(code: number | null | undefined): { sky: string; precipitation: string } {
  if (code == null || !Number.isFinite(code)) return { sky: "-", precipitation: "없음" };
  if (code === 0) return { sky: "맑음", precipitation: "없음" };
  if (code === 1 || code === 2) return { sky: "구름많음", precipitation: "없음" };
  if (code === 3 || code === 45 || code === 48) return { sky: "흐림", precipitation: "없음" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { sky: "흐림", precipitation: "비" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { sky: "흐림", precipitation: "눈" };
  if (code >= 95 && code <= 99) return { sky: "흐림", precipitation: "소나기" };
  return { sky: "흐림", precipitation: "없음" };
}

function kstIsoToUtc(raw?: string): string {
  if (!raw) return nowISO();
  const norm = raw.length === 16 ? `${raw}:00+09:00` : `${raw}+09:00`;
  const ts = Date.parse(norm);
  return Number.isFinite(ts) ? new Date(ts).toISOString() : nowISO();
}

async function fetchOpenMeteoWeather(): Promise<WeatherPayload> {
  const cached = await fetchWithSharedCache<WeatherPayload>({
    key: "weather:open-meteo:anyang:v2",
    ttlMs: 5 * 60_000,
    staleMaxMs: 2 * 3600_000,
    failCooldownMs: 30_000,
    fetcher: async () => {
      const [res, alerts] = await Promise.all([
        timedFetch(OPEN_METEO_WEATHER, {}, 8_000),
        fetchAlerts().catch(() => []),
      ]);
      if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
      const j = (await res.json()) as {
        current?: {
          time?: string;
          temperature_2m?: number | null;
          relative_humidity_2m?: number | null;
          precipitation?: number | null;
          snowfall?: number | null;
          weather_code?: number | null;
          wind_speed_10m?: number | null;
          wind_direction_10m?: number | null;
        };
        hourly?: {
          time?: string[];
          temperature_2m?: (number | null)[];
          precipitation_probability?: (number | null)[];
          snowfall?: (number | null)[];
          weather_code?: (number | null)[];
        };
      };
      const cur = j.current;
      const curCode = decodeWmoCode(cur?.weather_code);
      const times = j.hourly?.time ?? [];
      const temps = j.hourly?.temperature_2m ?? [];
      const pops = j.hourly?.precipitation_probability ?? [];
      const snows = j.hourly?.snowfall ?? [];
      const codes = j.hourly?.weather_code ?? [];
      const cutoff = Date.now() - 30 * 60_000;
      const forecast: WeatherForecastItem[] = [];
      for (let i = 0; i < times.length && forecast.length < 12; i++) {
        const timeIso = kstIsoToUtc(times[i]);
        if (Date.parse(timeIso) < cutoff) continue;
        const w = decodeWmoCode(codes[i]);
        const sVal = snows[i];
        forecast.push({
          time: timeIso,
          temp: temps[i] != null ? Math.round(temps[i]! * 10) / 10 : null,
          humidity: null,
          sky: w.sky,
          precipitation: w.precipitation,
          pop: pops[i] ?? null,
          snow: typeof sVal === "number" && Number.isFinite(sVal) && sVal > 0 ? Math.round(sVal * 10) / 10 : null,
        });
      }
      const curSnow = cur?.snowfall;
      return {
        value: {
          now: cur
            ? {
                temp: cur.temperature_2m != null ? Math.round(cur.temperature_2m * 10) / 10 : null,
                humidity:
                  cur.relative_humidity_2m != null ? Math.round(cur.relative_humidity_2m) : null,
                rain1h: cur.precipitation ?? null,
                snow1h:
                  typeof curSnow === "number" && Number.isFinite(curSnow) && curSnow > 0
                    ? Math.round(curSnow * 10) / 10
                    : null,
                windSpeed:
                  cur.wind_speed_10m != null ? Math.round((cur.wind_speed_10m / 3.6) * 10) / 10 : null,
                windDir: cur.wind_direction_10m ?? null,
                precipitation: curCode.precipitation,
                sky: curCode.sky,
                observedAt: kstIsoToUtc(cur.time),
              }
            : null,
          forecast,
          alerts,
          source: "open-meteo",
          updatedAt: nowISO(),
        },
      };
    },
  });
  return cached.value;
}

export async function GET() {
  const key = process.env.KMA_SERVICE_KEY;
  if (!key) {
    try {
      const om = await fetchOpenMeteoWeather();
      return ok(om, undefined, CACHE_SEC);
    } catch (e) {
      console.error("[weather:open-meteo]", e);
      return fail(EMPTY, "기상청 인증키가 설정되지 않았습니다.");
    }
  }

  try {
    const cached = await fetchWithSharedCache<WeatherPayload>({
      key: "weather:anyang:v2",
      ttlMs: 5 * 60_000,
      staleMaxMs: 2 * 3600_000,
      failCooldownMs: 60_000,
      fetcher: async () => {
        const nb = ncstBaseTime();
        const vb = vilageBase();

        const [ncstRes, fcstRes, alerts] = await Promise.all([
          callKma("getUltraSrtNcst", { base_date: nb.date, base_time: `${nb.hour}00` }, key).then(
            (v) => ({ ok: true as const, value: v }),
            (e) => ({ ok: false as const, error: e }),
          ),
          callKma("getVilageFcst", { base_date: vb.date, base_time: vb.time }, key).then(
            (v) => ({ ok: true as const, value: v }),
            (e) => ({ ok: false as const, error: e }),
          ),
          fetchAlerts().catch((e) => {
            console.error("[weather:alerts]", e);
            return [];
          }),
        ]);

        if (!ncstRes.ok && !fcstRes.ok) throw ncstRes.error;

        const ncst = ncstRes.ok ? ncstRes.value : [];
        const fcst = fcstRes.ok ? fcstRes.value : [];
        const pick = (cat: string) => ncst.find((i) => i.category === cat)?.obsrValue ?? null;

        const buckets = new Map<string, Record<string, string>>();
        for (const it of fcst) {
          if (!it.fcstDate || !it.fcstTime) continue;
          const k = `${it.fcstDate}${it.fcstTime}`;
          const b = buckets.get(k) ?? {};
          b[it.category] = it.fcstValue ?? "";
          buckets.set(k, b);
        }
        const cutoff = Date.now() - 30 * 60_000;
        const forecast: WeatherForecastItem[] = [...buckets.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => {
            const iso = `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}T${k.slice(8, 10)}:00:00+09:00`;
            const ts = Date.parse(iso);
            return {
              time: Number.isFinite(ts) ? new Date(ts).toISOString() : nowISO(),
              temp: parseNum(v.TMP),
              humidity: parseHumidity(v.REH),
              sky: SKY[v.SKY] ?? "-",
              precipitation: PTY[v.PTY] ?? "없음",
              pop: parseNum(v.POP),
              snow: parseKmaSnowCm(v.SNO),
            };
          })
          .filter((f) => new Date(f.time).getTime() >= cutoff)
          .slice(0, 8);

        const obsIso = `${nb.date.slice(0, 4)}-${nb.date.slice(4, 6)}-${nb.date.slice(6, 8)}T${nb.hour}:00:00+09:00`;
        const obsTs = Date.parse(obsIso);

        const payload: WeatherPayload = {
          now: ncstRes.ok
            ? {
                temp: parseNum(pick("T1H")),
                humidity: parseHumidity(pick("REH")) ?? forecast[0]?.humidity ?? null,
                rain1h: parseNum(pick("RN1")),
                snow1h: forecast[0]?.snow ?? null,
                windSpeed: parseNum(pick("WSD")),
                windDir: parseNum(pick("VEC")),
                precipitation: PTY[pick("PTY") ?? "0"] ?? "없음",
                sky: forecast[0]?.sky ?? "-",
                observedAt: Number.isFinite(obsTs) ? new Date(obsTs).toISOString() : nowISO(),
              }
            : null,
          forecast,
          alerts,
          source: "kma",
          updatedAt: nowISO(),
        };
        const partial = !ncstRes.ok || !fcstRes.ok;
        return {
          value: payload,
          notice: !fcstRes.ok
            ? "단기예보를 일시적으로 불러오지 못해 현재 날씨만 표시합니다."
            : undefined,
          customTtlMs: partial ? 60_000 : undefined,
        };
      },
    });
    return ok(cached.value, cached.notice, cached.stale || cached.notice ? 60 : CACHE_SEC);
  } catch (e) {
    console.error("[weather]", e);
    try {
      const om = await fetchOpenMeteoWeather();
      return ok(om, undefined, CACHE_SEC);
    } catch (omErr) {
      console.error("[weather:open-meteo-fallback]", omErr);
      return fail(EMPTY, `기상청 API 호출 실패: ${e instanceof Error ? e.message : e}`);
    }
  }
}
