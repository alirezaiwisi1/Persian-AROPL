/* Cloudflare Pages Function: /api/youtube/<fa|en> (same code as the Worker). */
import { youtubeFresh } from "../../../worker/youtube.js";

export const onRequestGet = ({ request, waitUntil }) => youtubeFresh(new URL(request.url), { waitUntil });
