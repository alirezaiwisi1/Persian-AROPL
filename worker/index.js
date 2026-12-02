/**
 * Persian-AROPL — Cloudflare Worker entrypoint (when deployed as a Worker;
 * the live site runs on Cloudflare Pages, which uses functions/ instead).
 *
 * Static files come from public/ through the assets binding. Redirects live
 * in public/_redirects and unknown URLs get public/404.html with a real 404
 * (wrangler.jsonc: not_found_handling = "404-page"); both Workers assets and
 * Pages read the same files, so there is one copy of each rule.
 */
import { youtubeFresh } from "./youtube.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return new Response("ok");
    if (url.pathname.startsWith("/api/youtube/")) return youtubeFresh(url, ctx);
    return env.ASSETS.fetch(request);
  },
};
