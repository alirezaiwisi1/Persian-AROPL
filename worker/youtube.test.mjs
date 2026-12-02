// node --test worker/youtube.test.mjs — feed parsing and the Short check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFeed, kindFromHead } from "./youtube.js";

const entry = (id, title) =>
  `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><title>${title}</title></entry>`;

test("parseFeed reads id and title, newest first, and decodes entities", () => {
  const xml = `<feed><title>Channel</title>${entry("AAAAAAAAAAA", "Q &amp; A &#x2019;s &#39;x&#39;")}${entry("BBBBBBBBBBB", "دوم")}</feed>`;
  assert.deepEqual(parseFeed(xml), [
    { id: "AAAAAAAAAAA", title: "Q & A \u2019s 'x'" },
    { id: "BBBBBBBBBBB", title: "دوم" },
  ]);
});

test("parseFeed skips Premieres that have not started (views=0)", () => {
  const xml = `<entry><yt:videoId>CCCCCCCCCCC</yt:videoId><title>soon</title><media:group><media:community><media:statistics views="0"/></media:community></media:group></entry>`;
  assert.deepEqual(parseFeed(xml), []);
});

test("parseFeed skips entries without an id", () => {
  assert.deepEqual(parseFeed(`<entry><title>x</title></entry>`), []);
});

test("kindFromHead: only /watch is regular; consent redirects are unknown", () => {
  assert.equal(kindFromHead(200, null), "short");
  assert.equal(kindFromHead(303, "https://www.youtube.com/watch?v=AAAAAAAAAAA"), "regular");
  assert.equal(kindFromHead(302, "/shorts/AAAAAAAAAAA"), "short");
  assert.equal(kindFromHead(302, "https://consent.youtube.com/ml?continue=https://www.youtube.com/shorts/AAAAAAAAAAA"), "unknown");
  assert.equal(kindFromHead(429, null), "unknown");
});
