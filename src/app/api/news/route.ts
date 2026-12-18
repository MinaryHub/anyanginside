import { timedFetch, ok, fail, nowISO } from "@/lib/fetcher";
import { fetchWithSharedCache } from "@/lib/sharedCache";
import type { NewsPayload, NewsItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const CACHE_SEC = 300;

function stripTags(s: string) {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function hostOf(link: string) {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function safeIsoDate(raw?: string): string {
  if (!raw) return nowISO();
  const ts = Date.parse(raw);
  return Number.isFinite(ts) ? new Date(ts).toISOString() : nowISO();
}

const EMPTY: NewsPayload = { items: [], source: "naver", updatedAt: "" };
const NCP_NEWS = "https://naverapihub.apigw.ntruss.com/search/v1/news";
const LEGACY_NEWS = "https://openapi.naver.com/v1/search/news.json";

function isNcpCredential(id: string, secret: string) {
  return secret.length > 20 || id.length === 10;
}

class HttpStatusError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function extractXmlTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return m ? decodeXmlEntities(m[1]).trim() : "";
}

async function fetchGoogleNewsRss(query: string): Promise<NewsPayload> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ko&gl=KR&ceid=KR:ko`;
  const res = await timedFetch(
    url,
    { headers: { "User-Agent": "anyanginside/1.0 (+https://anyanginside.minary.studio)" } },
    7_000,
  );
  if (!res.ok) throw new HttpStatusError(res.status, `google-rss ${res.status}`);
  const xml = await res.text();
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  const items: NewsItem[] = [];
  for (const raw of itemMatches.slice(0, 20)) {
    const rawTitle = stripTags(extractXmlTag(raw, "title"));
    const link = extractXmlTag(raw, "link");
    const pubDate = extractXmlTag(raw, "pubDate");
    const sourceTag = stripTags(extractXmlTag(raw, "source"));
    if (!rawTitle || !link) continue;
    let title = rawTitle;
    let source = sourceTag;
    const dashIdx = rawTitle.lastIndexOf(" - ");
    if (dashIdx > 6) {
      title = rawTitle.slice(0, dashIdx).trim();
      if (!source) source = rawTitle.slice(dashIdx + 3).trim();
    }
    const rawDesc = stripTags(extractXmlTag(raw, "description"));
    const desc =
      !rawDesc || rawDesc === rawTitle || rawDesc === title || rawDesc.startsWith(title)
        ? ""
        : rawDesc;
    items.push({
      title,
      link,
      description: desc,
      publishedAt: safeIsoDate(pubDate),
      source: source || hostOf(link) || "Google 뉴스",
    });
  }
  return { items, source: "google-rss", updatedAt: nowISO() };
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const rawQuery = (sp.get("q") ?? "안양시").trim().slice(0, 40) || "안양시";
  const query = rawQuery.includes("안양") ? rawQuery : `안양 ${rawQuery}`;

  const id = process.env.NAVER_CLIENT_ID;
  const secret = process.env.NAVER_CLIENT_SECRET;
  const hasNaver = Boolean(id && secret);
  const useNcp = hasNaver && isNcpCredential(id!, secret!);
  const normKey = query.replace(/\s+/g, " ").toLowerCase();
  const isDefault = normKey === "안양시" || normKey === "안양";

  try {
    const cached = await fetchWithSharedCache<NewsPayload>({
      key: `news:anyang:v1:${normKey}`,
      ttlMs: CACHE_SEC * 1000,
      staleMaxMs: 2 * 3600_000,
      failCooldownMs: 60_000,
      useDb: isDefault,
      fetcher: async () => {
        if (hasNaver) {
          try {
            const url = useNcp
              ? `${NCP_NEWS}?query=${encodeURIComponent(query)}&display=20&sort=date&format=json`
              : `${LEGACY_NEWS}?query=${encodeURIComponent(query)}&display=20&sort=date`;
            const res = await timedFetch(url, {
              headers: useNcp
                ? { "X-NCP-APIGW-API-KEY-ID": id!, "X-NCP-APIGW-API-KEY": secret! }
                : { "X-Naver-Client-Id": id!, "X-Naver-Client-Secret": secret! },
            });
            if (!res.ok) {
              throw new HttpStatusError(res.status, `naver ${res.status}`);
            }
            const json = (await res.json()) as {
              items?: {
                title?: string;
                link?: string;
                originallink?: string;
                description?: string;
                pubDate?: string;
              }[];
            };
            const items: NewsItem[] = (json.items ?? []).map((it) => {
              const link = it.originallink || it.link || "";
              return {
                title: stripTags(it.title ?? ""),
                link,
                description: stripTags(it.description ?? ""),
                publishedAt: safeIsoDate(it.pubDate),
                source: hostOf(link),
              };
            });
            if (items.length > 0) {
              return { value: { items, source: "naver", updatedAt: nowISO() } };
            }
          } catch (naverErr) {
            console.warn("[news:naver-fallback]", naverErr instanceof Error ? naverErr.message : naverErr);
          }
        }
        const rss = await fetchGoogleNewsRss(query);
        return { value: rss };
      },
    });
    return ok(cached.value, cached.notice, cached.stale ? 60 : CACHE_SEC);
  } catch (e) {
    console.error("[news]", e);
    return fail(EMPTY, `뉴스 조회 실패: ${e instanceof Error ? e.message : e}`);
  }
}
