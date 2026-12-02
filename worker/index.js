/**
 * Persian-AROPL — Cloudflare Worker entrypoint.
 *
 * Serves the static site (public/) as Worker assets and exposes a /health
 * check. The TikTok LIVE detection lives 100% in the existing backend
 * (TikTok LIVE monitor), which the front-end calls directly.
 *
 * 404 handling (SEO P0 fix): unknown URLs return a real 404 with the
 * custom 404.html page. The worker NEVER falls through to the assets
 * binding for an unknown path — the binding serves index.html as a
 * fallback, which is a soft 404 (HTTP 200 with the homepage).
 *
 * Secrets (set with `wrangler secret put`):
 *   TINA_TOKEN, NEXT_PUBLIC_TINA_CLIENT_ID are build-time only and are NOT
 *   used at runtime. Nothing sensitive lives in this file.
 */

// Pages and files that exist at the site root. Anything else at the root
// is not a real URL and must 404. If a new root-level file is added
// (for example llms.txt), add its path here.
const KNOWN_PAGES = new Set([
  "/",
  "/index.html",
  "/study",
  "/books",
  "/study.html",
  "/robots.txt",
  "/sitemap.xml",
  "/llms.txt",
  "/manifest.json",
  "/404.html",
  "/admin",
]);

// Real directories under public/. /admin is the TinaCMS admin SPA
// (robots-disallowed); it handles its own client-side routing.
// /books/, /library/ and /the-ahmadi-religion-of-peace-and-light/ hold the dedicated SEO pages
// (book detail pages + religion overview); a missing file under them still
// 404s via the ASSETS fetch below.
const KNOWN_PREFIXES = ["/assets/", "/admin/", "/books/", "/library/", "/the-ahmadi-religion-of-peace-and-light/"];

// Moved pages (2026-12): old URLs keep working and pass their SEO weight.
const MOVED = { "/books": "/library/", "/books/": "/library/", "/books/index.html": "/library/" };
const OLD_RELIGION = "/religion-of-peace-and-light";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Health check
    if (url.pathname === "/health") {
      return new Response("ok", { status: 200 });
    }

    // Fresh YouTube uploads straight from the channel RSS feeds, so a new
    // video reaches the site within ~10 minutes with no commit or deploy.
    if (url.pathname.startsWith("/api/youtube/")) {
      return youtubeFresh(url, ctx);
    }

    // A malformed path (bad %-escape) is a 404, not a crash.
    let path;
    try {
      path = decodeURIComponent(url.pathname);
    } catch {
      return new Response("not found", { status: 404 });
    }

    const moved = MOVED[path] ||
      (path === OLD_RELIGION || path.startsWith(OLD_RELIGION + "/") ? "/the-ahmadi-religion-of-peace-and-light/" : "");
    if (moved) {
      return Response.redirect(new URL(moved + url.search + url.hash, url.origin), 301);
    }

    // Unknown path: return the custom 404 page with a real 404 status.
    // Do not fall through to the assets binding — it serves index.html
    // as a fallback (soft 404).
    const known =
      KNOWN_PAGES.has(path) ||
      KNOWN_PREFIXES.some((prefix) => path.startsWith(prefix));
    if (!known) {
      return serve404(env, url, request);
    }

    const asset = await env.ASSETS.fetch(request);
    if (asset.status === 404) {
      return serve404(env, url, request);
    }
    return asset;
  },
};

// Serve the custom 404 page (public/404.html) with a real 404 status.
// Falls back to a plain-text 404 if the page itself is missing.
async function serve404(env, url, request) {
  const page = await env.ASSETS.fetch(
    new Request(new URL("/404.html", url.origin), request),
  );
  if (page.status === 200) {
    return new Response(page.body, {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
  return new Response("not found", { status: 404 });
}

/* ---------------------------------------------------------------------------
 * /api/youtube/<fa|en> — newest regular (non-Short) uploads from the public
 * channel RSS feed: {"videos":[{"id","title"}]}, newest first, at most 15.
 * The front-end (assets/js/youtube-fresh.js) adds any id that is not already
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

async function youtubeFresh(url, ctx) {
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
    const xml = await feed.text();
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
      const id = (m[1].match(/<yt:videoId>([A-Za-z0-9_-]{6,})<\/yt:videoId>/) || [])[1];
      const title = (m[1].match(/<title>([\s\S]*?)<\/title>/) || [])[1];
      return id && title ? { id, title: unescapeXml(title.trim()) } : null;
    }).filter(Boolean);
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
      headers: { "User-Agent": "aropl-site/1.0" },
    });
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get("location") || "";
      kind = loc.includes("/shorts/") ? "short" : "regular";
    } else if (r.status === 200) {
      kind = "short";
    }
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

function unescapeXml(s) {
  return s
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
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
