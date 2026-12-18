import { fail, ok, timedFetch } from "@/lib/fetcher";
import { fetchWithSharedCache } from "@/lib/sharedCache";
import type { CityNoticeItem, CityNoticeKind, NoticesPayload } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0 Safari/537.36";

function stripHtml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function classify(title: string, desc: string): CityNoticeKind {
  const text = `${title} ${desc}`;
  if (/모집|채용|지원금|신청|접수|공모|장학|수강|강좌/.test(text)) return "recruit";
  if (/축제|행사|공연|전시|음악회|체험|박람회|마라톤|걷기/.test(text)) return "event";
  return "notice";
}

function safeIso(raw: string): string {
  const t = Date.parse(raw);
  return Number.isFinite(t) ? new Date(t).toISOString() : new Date().toISOString();
}

function extractXmlTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return m ? stripHtml(m[1]) : "";
}

async function fetchGoogleNoticesRss(): Promise<CityNoticeItem[]> {
  const query = "안양시 행사 OR 모집 OR 공고 OR 축제";
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ko&gl=KR&ceid=KR:ko`;
  const res = await timedFetch(
    url,
    { headers: { "User-Agent": "anyanginside/1.0 (+https://anyanginside.minary.studio)" } },
    8_000,
  );
  if (!res.ok) throw new Error(`Google RSS HTTP ${res.status}`);
  const xml = await res.text();
  const matches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  const seen = new Set<string>();
  const out: CityNoticeItem[] = [];

  for (let i = 0; i < matches.length && out.length < 15; i++) {
    const raw = matches[i];
    const rawTitle = extractXmlTag(raw, "title");
    const link = extractXmlTag(raw, "link") || "https://www.anyang.go.kr";
    const pubDate = extractXmlTag(raw, "pubDate");
    const sourceTag = extractXmlTag(raw, "source");
    const rawDesc = extractXmlTag(raw, "description");
    if (!rawTitle) continue;

    let title = rawTitle;
    let source = sourceTag;
    const dashIdx = rawTitle.lastIndexOf(" - ");
    if (dashIdx > 6) {
      title = rawTitle.slice(0, dashIdx).trim();
      if (!source) source = rawTitle.slice(dashIdx + 3).trim();
    }
    const key = title.slice(0, 20);
    if (seen.has(key)) continue;
    seen.add(key);

    let host = source || "안양시 소식";
    if (!source) {
      try {
        host = new URL(link).hostname.replace(/^www\./, "");
      } catch {
        /* ignore */
      }
    }
    const desc =
      !rawDesc || rawDesc === rawTitle || rawDesc === title || rawDesc.startsWith(title)
        ? ""
        : rawDesc;
    out.push({
      id: `rss:notice:${i}:${key}`,
      kind: classify(title, desc),
      title,
      summary: desc,
      period: "",
      place: "",
      fee: "",
      source: host,
      publishedAt: safeIso(pubDate),
      url: /^https?:\/\//i.test(link) ? link : "https://www.anyang.go.kr",
    });
  }
  return out;
}

interface NaverItem {
  title: string;
  originallink: string;
  link: string;
  description: string;
  pubDate: string;
}

const NCP_NEWS = "https://naverapihub.apigw.ntruss.com/search/v1/news";
const LEGACY_NEWS = "https://openapi.naver.com/v1/search/news.json";

async function fetchMunicipalNews(clientId: string, clientSecret: string): Promise<CityNoticeItem[]> {
  const query = "안양시 (모집 OR 행사 OR 공고 OR 지원 OR 개관 OR 축제)";
  const useNcp = clientSecret.length > 20 || clientId.length === 10;
  const url = useNcp
    ? `${NCP_NEWS}?query=${encodeURIComponent(query)}&display=18&sort=date&format=json`
    : `${LEGACY_NEWS}?query=${encodeURIComponent(query)}&display=18&sort=date`;
  const res = await timedFetch(
    url,
    {
      headers: useNcp
        ? {
            "X-NCP-APIGW-API-KEY-ID": clientId,
            "X-NCP-APIGW-API-KEY": clientSecret,
            "User-Agent": UA,
          }
        : {
            "X-Naver-Client-Id": clientId,
            "X-Naver-Client-Secret": clientSecret,
            "User-Agent": UA,
          },
    },
    8_000,
  );
  if (!res.ok) throw new Error(`네이버 검색 HTTP ${res.status}`);
  const data = (await res.json()) as { items?: NaverItem[] };
  const items = data.items ?? [];
  return items.map((it, i) => {
    const title = stripHtml(it.title);
    const desc = stripHtml(it.description);
    const link = it.originallink || it.link;
    let host = "뉴스";
    try {
      host = new URL(link).hostname.replace(/^www\./, "");
    } catch {
      /* ignore */
    }
    return {
      id: `naver:${i}:${title.slice(0, 16)}`,
      kind: classify(title, desc),
      title,
      summary: desc,
      period: "",
      place: "",
      fee: "",
      source: host,
      publishedAt: safeIso(it.pubDate),
      url: link,
    };
  });
}

const EMPTY: NoticesPayload = { items: [], source: "google-rss", updatedAt: new Date(0).toISOString() };

export async function GET() {
  const clientId = process.env.NAVER_CLIENT_ID;
  const clientSecret = process.env.NAVER_CLIENT_SECRET;

  try {
    const cached = await fetchWithSharedCache<NoticesPayload>({
      key: "notices:anyang:v1",
      ttlMs: 5 * 60_000,
      staleMaxMs: 2 * 3600_000,
      failCooldownMs: 60_000,
      fetcher: async () => {
        if (clientId && clientSecret) {
          try {
            const naverItems = await fetchMunicipalNews(clientId, clientSecret);
            if (naverItems.length > 0) {
              return {
                value: { items: naverItems, source: "naver", updatedAt: new Date().toISOString() },
              };
            }
          } catch (e) {
            console.warn("[notices:naver-fallback]", e instanceof Error ? e.message : e);
          }
        }
        const rssItems = await fetchGoogleNoticesRss();
        return {
          value: {
            items: rssItems,
            source: "google-rss",
            updatedAt: new Date().toISOString(),
          },
        };
      },
    });
    return ok(cached.value, cached.notice, 300);
  } catch (e) {
    console.error("[notices]", e);
    return fail(EMPTY, `안양 소식 조회 실패: ${e instanceof Error ? e.message : e}`);
  }
}
