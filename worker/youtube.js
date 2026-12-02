/* ---------------------------------------------------------------------------
 * /api/youtube/<fa|en> — newest regular (non-Short) uploads from the public
 * channel RSS feed: {"videos":[{"id","title"}]}, newest first, at most 15.
 * Shared by the Worker (worker/index.js) and Cloudflare Pages
 * (functions/api/youtube/[lang].js). The front-end (assets/js/youtube-fresh.js) adds any id that is not already
 * on the page. The GitHub watcher still commits videos into the JSON for the
 * static HTML/SEO; this endpoint only covers the gap until that lands.
 * Cached at the edge for 10 minutes; each Short/regular verdict is cached
 * for 30 days so a feed refresh costs at most one HEAD per new video.
 * ------------------------------------------------------------------------- */
const YT_CHANNELS = {
  fa: "UCVcoPlC8eaMcpkqareJShcQ", // @ahmadireligion_fa
  en: "UCyZ9Sq0VhcRYC6Yo9kvZiug", // @themahdihasappeared
};
const YT_TTL = 600;

export async function youtubeFresh(url, ctx) {
  const lang = url.pathname.slice("/api/youtube/".length).replace(/\/$/, "");
  const channel = YT_CHANNELS[lang];
  if (!channel) return new Response("not found", { status: 404 });

  const cache = caches.default;
  const key = new Request(`${url.origin}/api/youtube/${lang}`);
  const hit = await cache.match(key);
  if (hit) return hit;

  let videos = [];
  try {
    const feed = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channel}`, {
      headers: { "User-Agent": "aropl-site/1.0" },
    });
    if (!feed.ok) throw new Error(`feed ${feed.status}`);
    const entries = parseFeed(await feed.text());
    const kinds = await Promise.all(entries.map((e) => videoKind(e.id, url.origin, ctx)));
    videos = entries.filter((e, i) => kinds[i] === "regular").slice(0, 15);
  } catch (err) {
    // Feed down: answer empty and short-lived; the page keeps its static list.
    return json({ videos: [], error: "feed-unavailable" }, 60);
  }

  const res = json({ videos }, YT_TTL);
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/* "regular" | "short" | "unknown". /shorts/<id> answers 200 for a Short and
   redirects to /watch for a regular upload. Unknown is not cached and is
   left off the page (better to wait than to show a Short). */
async function videoKind(id, origin, ctx) {
  const cache = caches.default;
  const key = new Request(`${origin}/__yt-kind/${id}`);
  const hit = await cache.match(key);
  if (hit) return hit.text();
  let kind = "unknown";
  try {
    const r = await fetch(`https://www.youtube.com/shorts/${id}`, {
      method: "HEAD",
      redirect: "manual",
      // SOCS=CAI: consent already answered, so EU edges get the real answer
      // instead of a redirect to consent.youtube.com.
      headers: { "User-Agent": "aropl-site/1.0", Cookie: "SOCS=CAI" },
    });
    kind = kindFromHead(r.status, r.headers.get("location"));
  } catch {
    /* unknown */
  }
  if (kind !== "unknown") {
    ctx.waitUntil(cache.put(key, new Response(kind, {
      headers: { "Cache-Control": "public, max-age=2592000" },
    })));
  }
  return kind;
}

/* Feed XML -> [{id, title}], in feed order (newest first). */
export function parseFeed(xml) {
  return [...String(xml).matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
    const id = (m[1].match(/<yt:videoId>([A-Za-z0-9_-]{6,})<\/yt:videoId>/) || [])[1];
    const title = (m[1].match(/<title>([\s\S]*?)<\/title>/) || [])[1];
    // views="0" = a scheduled Premiere or live that has not started yet.
    if (/<media:statistics views="0"/.test(m[1])) return null;
    return id && title ? { id, title: unescapeXml(title.trim()) } : null;
  }).filter(Boolean);
}

/* HEAD /shorts/<id>: 200 = Short; a redirect to /watch = regular. Any other
   redirect (the EU cookie-consent page, a sign-in wall) is unknown, so a
   Short is never shown by mistake. */
export function kindFromHead(status, location) {
  if (status === 200) return "short";
  if (status >= 300 && status < 400) {
    const loc = location || "";
    if (/^(https:\/\/(www\.)?youtube\.com)?\/shorts\//.test(loc)) return "short";
    if (/^(https:\/\/(www\.)?youtube\.com)?\/watch\?/.test(loc)) return "regular";
  }
  return "unknown";
}

export function unescapeXml(s) {
  return s
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&amp;/g, "&");
}

function json(body, ttl) {
  return new Response(JSON.stringify(body), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=${ttl}`,
    },
  });
}
