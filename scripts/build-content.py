#!/usr/bin/env python3
"""AROPL build step — STRICT PRESERVATION build.

Renders public/index.html and public/study.html FROM the pristine templates in
templates/ (byte-identical copies of the original working ZIP) using the JSON
content that TinaCMS edits in content/.

Guarantees:
  * CSS, JS behaviour files, images, PDFs come from the original ZIP untouched
    (only config.js / tiktok-accounts.js are regenerated with the same globals).
  * HTML edits are value substitutions INSIDE the existing markup: same tags,
    same classes, same order. No new wrappers, no client-side templating, no
    visible data blobs.
  * The public site is plain static HTML + the original JS; it never depends
    on Tina. Tina only edits content/*.json.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "public")
TPL = os.path.join(ROOT, "templates")
CONTENT = os.path.join(ROOT, "content")
BR = "\n"

# Dedicated pages (SEO content expansion). The book detail pages live under
# /books/<slug>/, the index at /library/ and the religion overview under /the-ahmadi-religion-of-peace-and-light/.
# Publication dates are verified: Goal Dec 2022 (study page, §07);
# Manifesto Nov 2024 (its PDF CreationDate). Keep these in sync with the
# TinaCMS book/religion collections when a slug or date changes.
SITE_URL = "https://aroplfarsi.pages.dev"
RELIGION_PATH = "/the-ahmadi-religion-of-peace-and-light/"
BOOK_PAGE_PATHS = {
    "goal": "/books/the-goal-of-the-wise/",
    "manifesto": "/books/the-mahdis-manifesto/",
    "haft": "/books/al-haft-al-sharif/",
}
BOOKS_PATH = "/library/"
READER_PATH = "/books/read/"


def book_slug(b):
    return b.get("slug") or b.get("variant", "")


def reader_id(b):
    """Reader id = the book page's folder name (the-goal-of-the-wise)."""
    path = BOOK_PAGE_PATHS.get(book_slug(b))
    return path.strip("/").split("/")[-1] if path else book_slug(b)


def reader_url(b):
    """Every 'read' button opens the site's own reader, not the raw PDF."""
    return READER_PATH + "?b=" + reader_id(b) if b.get("pdfUrl") else "/#books"


BOOK_PUBLISHED = {
    "goal": "2022-12",
    "manifesto": "2024",
}
BOOK_EN_TITLES = {
    "goal": "The Goal of the Wise",
    "manifesto": "The Mahdi's Manifesto",
    "haft": "Al-Haft Al-Shareef",
}
SPINES = {"manifesto": "gold", "goal": "black", "haft": "black"}
AUTHOR_FA = "عبدالله هاشم ابا الصادق"
# Books not written by Aba Al-Sadiq: (Persian line, schema.org author, translator)
BOOK_AUTHORS = {
    "haft": ("امام جعفر صادق (ع)، به روایت مفضّل بن عمر — ترجمهٔ عبدالله هاشم ابا الصادق",
             "Ja'far al-Sadiq", "Abdullah Hashem Aba Al-Sadiq"),
}


def author_fa(b):
    return BOOK_AUTHORS.get(book_slug(b), (AUTHOR_FA,))[0]


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def load_dir(sub):
    d = os.path.join(CONTENT, sub)
    return [load(os.path.join(d, n)) for n in sorted(os.listdir(d)) if n.endswith(".json")]


def esc(s):
    return (str(s if s is not None else "")
            .replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;"))


def allow_title_html(s):
    """Book titles only: escape everything, then restore <br> and <em>.

    esc() runs first, so anything else (script, img onerror, ...) stays
    escaped. A literal "&lt;br&gt;" typed in Tina becomes "&amp;lt;br&amp;gt;"
    and is not restored, so there is no way to smuggle a tag through.
    """
    text = esc(s)
    for tag in ("<br>", "<br/>", "<br />", "<em>", "</em>"):
        text = text.replace(esc(tag), tag)
    return text


# Canonical study section ids per language (template TOC anchors).
# Tina may drop a section 'id' on save; the article and the TOC both use
# this one fallback, so their anchors can never disagree.
CANON_IDS = ["prophecies", "platform", "west", "king", "banners", "age", "soul", "duties"]


def section_id(sec, lang, i):
    return sec.get("id") or f"{lang}-{CANON_IDS[i] if i < len(CANON_IDS) else i + 1}"


def must_search(pat, s, what, flags=0):
    """re.search that names the missing template marker instead of dying
    with a bare AttributeError."""
    m = re.search(pat, s, flags)
    if not m:
        raise SystemExit(f"[build-content] template marker missing: {what}")
    return m


# --- card templates: VERBATIM markup from the original index.html; only data differs ---
BOOK_TPL = """        <article class="book-card book-card--{variant} reveal">
          <div class="book-stage spine-{spine}" style="--ratio:{ratio}" data-ry="{ry}" data-rx="{rx}" data-page="{pageUrl}">
            <div class="stage-glow" aria-hidden="true"></div>
            <div class="book-float"><div class="book3d">
              <div class="face face-front"><img src="{cover}" alt="{coverAlt}" width="{coverWidth}" height="1280" loading="lazy" draggable="false"></div>
              <div class="face face-back"></div>
              <div class="face face-spine"><span>{spineLabel}</span></div>
              <div class="face face-pages"></div><div class="face face-top"></div><div class="face face-bottom"></div>
            </div></div>{award}
            <div class="book-shadow" aria-hidden="true"></div>
            <p class="stage-hint" aria-hidden="true">برای چرخاندن بکشید</p>
          </div>
          <div class="book-body">
{blank}
            <h3><a href="{pageUrl}">{titleFa}</a></h3>
            <p>{descriptionFa}</p>
            <div class="book-actions">
              <a class="gold-button small" href="{readUrl}">مطالعه کتاب</a>
              <a class="outline-button small" href="{audioUrl}" target="_blank" rel="noopener">خوانش صوتی ↗</a>
              <a class="text-link" href="{officialUrl}" target="_blank" rel="noopener">دانلود رسمی ↗</a>
            </div>
          </div>
        </article>"""

VIDEO_TPL = ('          <article class="video-card reveal"><a href="{url}" target="_blank" rel="noopener"{auto}>'
             '<div class="video-thumb"><img src="{thumb}" alt="{thumbAlt}" loading="lazy"></div>'
             '<div class="video-meta"><span>{channelLabel}</span><h3>{title}</h3><p>{ctaLabel}</p></div></a></article>')

CHANNEL_TPL = """          <article class="video-card channel-card reveal">
            <a href="{channelUrl}" target="_blank" rel="noopener" aria-label="{channelAriaLabel}">
              <div class="channel-hero-card"><img src="{channelImage}" alt="{channelImageAlt}" loading="lazy"><span class="channel-overlay"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.5 31.5 0 0 0 0 12a31.5 31.5 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.5 31.5 0 0 0 24 12a31.5 31.5 0 0 0-.5-5.8Z" fill="currentColor"/><path d="m9.6 15.5 6.2-3.5-6.2-3.5v7Z" fill="#111"/></svg><span>{channelCta}</span></span></div>
            </a>
          </article>"""

LIVECARD_PLAIN = """        <a class="live-card reveal" data-username="{username}" data-state="loading" href="{profileUrl}" target="_blank" rel="noopener" aria-label="{ariaLabel}">
          <span class="live-avatar" aria-hidden="true"><span class="live-avatar-ring"></span><img src="{avatar}" alt="" width="58" height="58" loading="lazy" decoding="async"><span class="live-avatar-live"></span></span>
          <span class="live-body">
            <strong class="live-name" dir="auto">{displayName}</strong>
            <span class="live-handle" dir="ltr">@{username}</span>
            <span class="live-badge"><i class="live-dot" aria-hidden="true"></i><span class="live-badge-text">در حال بررسی</span></span>
          </span>
          <b class="net-arrow" aria-hidden="true">↗</b>
        </a>"""

LIVECARD_FEATURED = """        <a class="live-card live-card--featured reveal" data-username="{username}" data-featured="1" data-state="loading" href="{profileUrl}" target="_blank" rel="noopener" aria-label="{ariaLabel}">
          <span class="live-avatar" aria-hidden="true">
            <span class="live-avatar-ring"></span>
            <img src="{avatar}" alt="" width="128" height="128" loading="lazy" decoding="async">
            <span class="live-avatar-live"></span>
          </span>
          <span class="live-body">
            <span class="live-role"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.6 2.6 6.1 6.6.5-5 4.3 1.5 6.5L12 16.6 6.3 20l1.5-6.5-5-4.3 6.6-.5L12 2.6Z"/></svg>کانال رسمی فارسی</span>
            <strong class="live-name" dir="auto">{displayName}</strong>
            <span class="live-handle" dir="ltr">@{username}</span>
            <span class="live-badge"><i class="live-dot" aria-hidden="true"></i><span class="live-badge-text">در حال بررسی</span></span>
          </span>
          <span class="live-action"><span class="live-action-text">مشاهده پروفایل</span><b class="net-arrow" aria-hidden="true">↗</b></span>
        </a>"""

# Award badge for the Goal of the Wise (Winner — Italy International Book
# Award 2025). Rendered only for variant "goal", as a direct child of
# .book-stage — OUTSIDE .book-float/.book3d — so it never rotates or bobs
# with the book. The art is transparent (black background removed by
# flood-fill from the borders; the medallion centre and trophy base survive
# because the gold ring/trim encloses them).
AWARD_BADGE = ('<img class="book-award" src="/assets/images/award-italy-2025.webp" '
               'alt="Winner — Italy International Book Award 2025" '
               'width="480" height="384" loading="lazy" draggable="false">')

STUDY_SECTION_TPL = """      <section class="article-section" id="{sid}">
        <h2><i class="sec-num">{num}</i><span>{title}</span></h2>
{blocks}
      </section>"""

STUDY_BLOCK_TPLS = {
    "paragraph": "        <p>{text}</p>",
    "finalNote": '        <p class="final-note">{text}</p>',
    "subheading": "        <h3>{text}</h3>",
    "quote": '        <blockquote><p>{text}</p><small>{source}</small></blockquote>',
}


def render_books(books):
    out = []
    for b in sorted(books, key=lambda x: (x.get("order", 0), x.get("variant", ""))):
        if b.get("showOnHome") is False:  # library-only book: not on the homepage or the religion page
            continue
        # The card is rendered on the homepage (root) AND on the religion
        # page (a subdirectory), so its asset/link paths must be
        # root-relative; a book without a dedicated page falls back to #books.
        out.append(BOOK_TPL.format(
            variant=esc(b.get("variant", "")),
            spine=SPINES.get(b.get("variant", ""), "gold"),
            ratio=b.get("coverRatio", 0.65), coverWidth=b.get("coverWidth", 826), ry=b.get("restRotateY", -24), rx=b.get("restRotateX", 4),
            cover=esc(root_rel(b.get("coverImage", ""))), coverAlt=esc(b.get("coverAlt", "")),
            award=AWARD_BADGE if b.get("variant") == "goal" else "",
            spineLabel=esc(b.get("spineLabel", "")),
            pageUrl=BOOK_PAGE_PATHS.get(b.get("slug") or b.get("variant", ""), "/#books"),
            titleFa=allow_title_html(b.get("titleFa", "")),  # only <br> and <em> survive; the rest is escaped
            descriptionFa=esc(b.get("descriptionFa", "")),
            readUrl=esc(reader_url(b)), audioUrl=esc(b.get("audioUrl", "")),
            officialUrl=esc(b.get("officialUrl", "")), blank="            "))
    return BR.join(out)


def plain_title(title_html):
    """Strip the <br>/<em> from a book titleFa for plain-text contexts
    (SEO title, breadcrumb, JSON-LD name)."""
    text = re.sub(r"<br\s*/?>", " ", title_html or "")
    text = re.sub(r"</?em>", "", text)
    return re.sub(r"\s+", " ", text).strip()


def root_rel(path):
    """Make a repo-relative asset path root-relative, so it works from a
    page in a subdirectory too. Absolute URLs and anchors pass through."""
    p = (path or "").strip()
    if not p or p.startswith(("http://", "https://", "/", "#", "data:")):
        return p
    return "/" + p.lstrip("/")


def render_paragraphs(text):
    """Split text on blank lines into <p> elements; single newlines become <br>."""
    paras = []
    for chunk in re.split(r"\n\s*\n", (text or "").strip()):
        chunk = chunk.strip()
        if not chunk:
            continue
        lines = chunk.split("\n")
        if all(l.startswith("- ") for l in lines):  # a block of "- item" lines is a list
            paras.append("<ul>" + "".join("<li>" + esc(l[2:].strip()) + "</li>" for l in lines) + "</ul>")
            continue
        paras.append("<p>" + esc(chunk).replace("\n", "<br>") + "</p>")
    return BR.join(paras)


def render_page_sections(sections):
    """Render [{heading, text}] as .article-section blocks (h2 + paragraphs)."""
    out = []
    for s in sections or []:
        out.append('    <section class="article-section">\n      <h2><span>{}</span></h2>\n{}\n    </section>'.format(
            esc(s.get("heading", "")), render_paragraphs(s.get("text", ""))))
    return BR.join(out)


def fill_token(html, name, value):
    """Replace every <!-- NAME --> inline token with value (same value in
    <title>, og:title, twitter:title, ...)."""
    token = "<!-- " + name + " -->"
    if token not in html:
        raise SystemExit(f"[build-content] template token missing: {name}")
    return html.replace(token, value)


def fill_region(html, name, content):
    """Replace the <!-- NAME --> ... <!-- /NAME --> region (markers removed)
    with content."""
    pat = re.compile(r"<!-- " + re.escape(name) + r" -->.*?<!-- /" + re.escape(name) + r" -->", re.S)
    m = pat.search(html)
    if not m:
        raise SystemExit(f"[build-content] template marker missing: {name}")
    return html[:m.start()] + content + html[m.end():]


# Book detail-page hero: the same 3D book stage as the homepage card, with
# the title, intro and download actions beside it. All asset paths are
# root-relative because the page lives under /books/<slug>/.
BOOK_HERO_TPL = """  <section class="book-hero books-stack reveal">
    <div class="book-hero-stage">
      <div class="book-stage spine-{spine}" style="--ratio:{ratio}" data-ry="{ry}" data-rx="{rx}">
        <div class="stage-glow" aria-hidden="true"></div>
        <div class="book-float"><div class="book3d">
          <div class="face face-front"><img src="{cover}" alt="{coverAlt}" width="{coverWidth}" height="1280" loading="lazy" draggable="false"></div>
          <div class="face face-back"></div>
          <div class="face face-spine"><span>{spineLabel}</span></div>
          <div class="face face-pages"></div><div class="face face-top"></div><div class="face face-bottom"></div>
        </div></div>{award}
        <div class="book-shadow" aria-hidden="true"></div>
        <p class="stage-hint" aria-hidden="true">برای چرخاندن بکشید</p>
      </div>
    </div>
    <div class="book-hero-body">
      <span class="kicker">کتاب</span>
      <h1>{titleFa}</h1>
      <p class="book-hero-author">{author}</p>
{intro}
      <div class="book-actions">
        <a class="gold-button small" href="{readUrl}">مطالعه کتاب</a>
{audio}        <a class="text-link" href="{officialUrl}" target="_blank" rel="noopener">{officialLabel}</a>
      </div>
    </div>
  </section>"""


# /library/ card: the homepage's 3D book held still (data-static). Only the
# cover and the spine face the viewer in that pose; the other faces were never
# seen, and the bottom one showed as a flickering line while the book bobbed.
BOOKS_INDEX_TPL = """      <a class="books-index-card reveal" href="{path}">
        <div class="book-stage spine-{spine}" data-static style="--ratio:{ratio}" data-ry="{ry}" data-rx="{rx}">
          <div class="stage-glow" aria-hidden="true"></div>
          <div class="book-float"><div class="book3d">
            <div class="face face-front"><img src="{cover}" alt="{coverAlt}" width="{coverWidth}" height="1280" loading="lazy" draggable="false"></div>
            <div class="face face-spine"><span>{spineLabel}</span></div>
          </div></div>{award}
          <div class="book-shadow" aria-hidden="true"></div>
        </div>
        <span class="books-index-title">{title}</span>
      </a>"""


def render_book_hero(book):
    return BOOK_HERO_TPL.format(
        spine=SPINES.get(book.get("variant", ""), "gold"),
        ratio=book.get("coverRatio", 0.65), coverWidth=book.get("coverWidth", 826),
        ry=book.get("restRotateY", -24), rx=book.get("restRotateX", 4),
        cover=esc(root_rel(book.get("coverImage", ""))), coverAlt=esc(book.get("coverAlt", "")),
        award=AWARD_BADGE if book.get("variant") == "goal" else "",
        spineLabel=esc(book.get("spineLabel", "")),
        titleFa=allow_title_html(book.get("titleFa", "")),
        intro=render_paragraphs(book.get("pageIntro") or book.get("descriptionFa", "")),
        author=esc(author_fa(book)), readUrl=esc(reader_url(book)),
        # no audio reading -> that slot offers the PDF download instead
        audio=('        <a class="outline-button small" href="%s" target="_blank" rel="noopener">خوانش صوتی ↗</a>\n'
               % esc(book["audioUrl"])) if book.get("audioUrl") else
              ('        <a class="outline-button small" href="%s" download>دانلود PDF</a>\n'
               % esc(root_rel(book["pdfUrl"]))) if book.get("pdfUrl") else "",
        officialUrl=esc(book.get("officialUrl", "")),
        officialLabel=esc(book.get("officialLabel") or "دانلود رسمی ↗"))


def render_book_related(book, books):
    """Links from one book page to the other book, the religion overview
    and the study page."""
    others = [o for o in books if (o.get("slug") or o.get("variant", "")) != (book.get("slug") or book.get("variant", ""))]
    links = []
    for o in others:
        path = BOOK_PAGE_PATHS.get(o.get("slug") or o.get("variant", ""), "/#books")
        links.append('        <a class="outline-button" href="%s">%s ↗</a>' % (path, esc(plain_title(o.get("titleFa", "")))))
    links.append('        <a class="outline-button" href="%s">دین صلح و نور احمدی ↗</a>' % RELIGION_PATH)
    links.append('        <a class="outline-button" href="/study">مطالعه و آشنایی ↗</a>')
    return ('    <section class="article-section">\n'
            '      <h2><span>بیشتر بخوان</span></h2>\n'
            '      <p>کتاب دیگر و منابع مطالعه را از اینجا ادامه بده.</p>\n'
            '      <div class="cta-actions">\n' + BR.join(links) + '\n      </div>\n'
            '    </section>')


def book_jsonld(book, page_url):
    """WebPage + BreadcrumbList + Book. Only verified properties: the
    author, language, format, publication date (see BOOK_PUBLISHED) and,
    for the Goal book, the award named in the site's own content."""
    slug = book.get("slug") or book.get("variant", "")
    plain = plain_title(book.get("titleFa", ""))
    book_entity = {
        "@type": "Book",
        "@id": page_url + "#book",
        "name": plain,
        "alternateName": BOOK_EN_TITLES.get(slug, ""),
        "author": {"@type": "Person", "name": BOOK_AUTHORS.get(slug, (0, "Abdullah Hashem Aba Al-Sadiq"))[1]},
        "inLanguage": "fa",
        "bookFormat": "https://schema.org/EBook",
        "url": page_url,
        "description": book.get("pageMetaDescription") or book.get("descriptionFa", ""),
        "datePublished": BOOK_PUBLISHED.get(slug, ""),
    }
    if not book_entity["datePublished"]:
        del book_entity["datePublished"]
    if slug in BOOK_AUTHORS:
        book_entity["translator"] = {"@type": "Person", "name": BOOK_AUTHORS[slug][2]}
    if slug == "goal":
        book_entity["award"] = "Italy International Book Award 2025"
    data = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebPage",
                "@id": page_url + "#webpage",
                "url": page_url,
                "name": book.get("pageTitle") or plain,
                "inLanguage": "fa",
                "isPartOf": {"@id": SITE_URL + "/#website"},
                "about": {"@id": SITE_URL + "/#organization"},
                "breadcrumb": {"@id": page_url + "#breadcrumb"},
            },
            {
                "@type": "BreadcrumbList",
                "@id": page_url + "#breadcrumb",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "دین صلح و نور احمدی", "item": SITE_URL + "/"},
                    {"@type": "ListItem", "position": 2, "name": "کتابخانه", "item": SITE_URL + BOOKS_PATH},
                    {"@type": "ListItem", "position": 3, "name": plain, "item": page_url},
                ],
            },
            book_entity,
        ],
    }
    return json.dumps(data, ensure_ascii=False, indent=2)


def religion_jsonld(doc):
    """WebPage + BreadcrumbList for the religion overview; the Organization
    itself is defined on the homepage and referenced here by @id."""
    page_url = SITE_URL + RELIGION_PATH
    data = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebPage",
                "@id": page_url + "#webpage",
                "url": page_url,
                "name": doc.get("pageTitle", ""),
                "inLanguage": "fa",
                "isPartOf": {"@id": SITE_URL + "/#website"},
                "about": {"@id": SITE_URL + "/#organization"},
                "breadcrumb": {"@id": page_url + "#breadcrumb"},
            },
            {
                "@type": "BreadcrumbList",
                "@id": page_url + "#breadcrumb",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "دین صلح و نور احمدی", "item": SITE_URL + "/"},
                    {"@type": "ListItem", "position": 2, "name": "دین صلح و نور احمدی", "item": page_url},
                ],
            },
        ],
    }
    return json.dumps(data, ensure_ascii=False, indent=2)


YT_DEFAULTS = {
    "fa": {"thumbAlt": "ویدیوی منتخب فارسی", "channelLabel": "ویدیو منتخب",
           "title": "ویدیوی منتخب فارسی", "ctaLabel": "مشاهده در YouTube ↗"},
    "en": {"thumbAlt": "Featured video", "channelLabel": "THE MAHDI HAS APPEARED",
           "title": "Featured video", "ctaLabel": "Watch on YouTube ↗"},
}


def apply_video_defaults(vids, lang):
    """Fill empty video fields with per-language defaults (user only pastes the URL)."""
    d = YT_DEFAULTS.get(lang, YT_DEFAULTS["en"])
    for v in vids:
        for k, dv in d.items():
            if not (v.get(k) or "").strip():
                v[k] = dv
    return vids


def normalize_youtube(v):
    """Auto-fix any YouTube URL form (youtu.be/..., watch?v=..., with ?si=... etc.)
    to canonical watch URL and derive the thumbnail if missing/blank."""
    raw = (v.get("url") or "").strip()
    m = (re.search(r"youtu\.be/([A-Za-z0-9_-]{6,})", raw)
         or re.search(r"[?&]v=([A-Za-z0-9_-]{6,})", raw)
         or re.search(r"youtube\.com/(?:embed|shorts|live)/([A-Za-z0-9_-]{6,})", raw))
    if m:
        vid = m.group(1)
        v["url"] = "https://www.youtube.com/watch?v=" + vid
        if not (v.get("thumb") or "").strip():
            v["thumb"] = "https://i.ytimg.com/vi/" + vid + "/hqdefault.jpg"
    return v


def render_videos(vids):
    # Storage order = newest last (Tina appends at end); display = newest first.
    vids = [dict(v) for v in reversed(vids)]
    for v in vids:
        normalize_youtube(v)
    # Thumbnail alt = the video's real title (thumbAlt holds the old generic
    # default); fall back to thumbAlt if the title is ever empty.
    return BR.join(VIDEO_TPL.format(
        url=esc(v.get("url", "")), auto=' data-auto-title' if v.get("autoTitle") else '',
        thumb=esc(v.get("thumb", "")), thumbAlt=esc((v.get("title") or "").strip() or v.get("thumbAlt", "")),
        channelLabel=esc(v.get("channelLabel", "")), title=esc(v.get("title", "")),
        ctaLabel=esc(v.get("ctaLabel", ""))) for v in vids)


def render_channel(blk):
    return CHANNEL_TPL.format(channelUrl=esc(blk.get("channelUrl", "")),
                              channelAriaLabel=esc(blk.get("channelAriaLabel", "")),
                              channelImage=esc(blk.get("channelImage", "")),
                              channelImageAlt=esc(blk.get("channelImageAlt", "")),
                              channelCta=esc(blk.get("channelCta", "")))


def render_livecards(accounts):
    out = []
    for a in sorted([a for a in accounts if a.get("username")],
                    key=lambda x: (x.get("order", 0), x.get("username", ""))):
        av = (a.get("avatar") or "").lstrip("/")
        if not av or not os.path.exists(os.path.join(PUB, av)):
            av = "assets/images/tiktok/%s.webp" % a.get("username", "")
        data = dict(username=esc(a.get("username", "")), profileUrl=esc(a.get("profileUrl", "")),
                    ariaLabel=esc(a.get("ariaLabel", "")), avatar=esc(av),
                    displayName=esc(a.get("displayName", "")))
        out.append((LIVECARD_FEATURED if (a.get("official") or a.get("featured")) else LIVECARD_PLAIN).format(**data))
    return BR.join(out)


def render_study_article(doc, lang):
    parts = []
    for i, sec in enumerate(doc.get("sections", [])):
        sid = section_id(sec, lang, i)
        blocks = []
        for b in sec.get("blocks", []):
            btype = b.get("_template") or b.get("type") or "paragraph"
            # Quote sources are safe HTML from render_source_line (it escapes
            # every field itself); other blocks use a plain escaped string.
            src = render_source_line(b) if btype == "quote" else esc(b.get("source", ""))
            blocks.append(STUDY_BLOCK_TPLS.get(btype, STUDY_BLOCK_TPLS["paragraph"])
                          .format(text=esc(b.get("text", "")), source=src))
        parts.append(STUDY_SECTION_TPL.format(sid=sid, num=esc(sec.get("num", "")),
                                              title=esc(sec.get("title") or sec.get("heading") or sec.get("headingFa") or ""), blocks=BR.join(blocks)))
    return ("\n\n").join(parts)


def study_intro(html, lang, doc=None):
    art = must_search(r'<article class="article-wrap study-version" id="study-' + lang + r'"[^>]*>(.*?)</article>', html, f"study-{lang} article", re.S)
    intro = re.search(r'[ \t]*<div class="article-intro">.*?</div>\s*</div>', art.group(1), re.S)
    block = intro.group(0) if intro else ""
    if not doc:
        return block
    d = doc.get("intro") or {}
    def sub(pat, val, s, flags=0):
        if val is None:
            return s
        return re.sub(pat, lambda m: m.group(1) + val + m.group(2), s, count=1, flags=flags)
    block = re.sub(r'(<div class="intro-media"><img src=")[^"]*(" alt=")[^"]*(")',
                   lambda m: m.group(1) + esc(d.get("image") or "") + m.group(2) + esc(d.get("imageAlt") or "") + m.group(3),
                   block, count=1)
    block = sub(r'(<span class="intro-badge">)[^<]*(</span>)', esc(d.get("badge")), block)
    block = sub(r'(<div class="intro-body">\s*<span class="kicker">)[^<]*(</span>)', esc(d.get("kicker")), block)
    block = sub(r'(<span class="kicker">[^<]*</span>\s*<h2>).*?(</h2>)', esc(d.get("title")), block, re.S)
    block = sub(r'(<p class="lead">).*?(</p>)', esc(d.get("lead")), block, re.S)
    block = sub(r'(<span class="titles-label">)[^<]*(</span>)', esc(d.get("titlesLabel")), block)
    if d.get("titleChips"):
        chips = BR.join("              <li>%s %s</li>" % (
            esc(c.get("name", "")), ("<small>%s</small>" % esc(c["meaning"])) if c.get("meaning") else "")
            for c in d["titleChips"])
        block = re.sub(r'(<ul class="title-chips">\s*\n).*?(\n\s*</ul>)',
                       lambda m: m.group(1) + chips + m.group(2), block, count=1, flags=re.S)
    block = sub(r'(<p class="intro-note">).*?(</p>)', esc(d.get("note")), block, re.S)
    return block



NET_ICONS = {
    "globe": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.8 3 2.8 16 0 19M12 2.5c-2.8 3-2.8 16 0 19"/></svg>',
    "telegram": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 3.6 2.7 11c-1.2.5-1.2 1.2-.2 1.5l4.9 1.5 1.9 5.8c.2.6.1.8.7.8.4 0 .6-.2.9-.4l2.4-2.3 4.9 3.6c.9.5 1.5.2 1.7-.8L23 5c.3-1.3-.5-1.900-1.100-1.400ZM8.500 13.500l9.500-6c.4-.3.9-.1.5.2l-7.700 7-.3 3.200-2-4.400Z"/></svg>',
    "tiktok": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.600 3c.3 2.400 1.700 4 4 4.200v3.100a7 7 0 0 1-4-1.300v6.200a5.600 5.600 0 1 1-5.600-5.600c.3 0 .6 0 .9.100v3.200a2.500 2.500 0 1 0 1.600 2.300V3h3.100Z"/></svg>',
    "youtube": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.5 31.5 0 0 0 0 12a31.5 31.5 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.5 31.5 0 0 0 24 12a31.5 31.5 0 0 0-.5-5.8ZM9.600 15.500v-7l6.200 3.500-6.200 3.500Z"/></svg>',
}
NET_CARD_TPL = ('<a class="net-card{cls} reveal" href="{url}" target="_blank" rel="noopener">'
                '<span class="net-icon" aria-hidden="true">{icon}</span>'
                '<span class="net-text"><strong>{label}</strong><small>{sublabel}</small></span>'
                '<b class="net-arrow" aria-hidden="true">↗</b></a>')


def render_net_cards(links, st_icons=None):
    out = []
    for l in links or []:
        size = l.get("size") or "normal"
        cls = " net-wide" if size == "wide" else (" net-half" if size == "half" else " ")
        out.append(NET_CARD_TPL.format(cls=cls, url=esc(l.get("url", "")),
                                       icon=(st_icons or NET_ICONS).get(l.get("icon", "globe"), (st_icons or NET_ICONS)["globe"]),
                                       label=esc(l.get("label", "")), sublabel=esc(l.get("sublabel", ""))))
    return BR.join(["        " + x for x in out])


def render_footer_links(links):
    return "".join('<a href="%s"%s>%s</a>' % (
        esc(l.get("url", "")),
        ' target="_blank" rel="noopener"' if l.get("url", "").startswith("http") else "",
        esc(l.get("label", ""))) for l in links or [])


def render_source_line(quote):
    """Render the <small> source as safe HTML; structured sources[] if present.

    Every user-supplied field is escaped here; the only literal markup is
    the <a> built for a source URL, so callers must NOT escape the result.
    """
    srcs = quote.get("sources")
    if srcs:
        parts = []
        for s2 in srcs:
            # "extra" replaces the automatic line (see its Tina label).
            if s2.get("extra"):
                text = esc(s2["extra"])
            else:
                bits = [s2.get("book"), s2.get("author")]
                if s2.get("volume"):
                    bits.append("جلد " + s2["volume"])
                if s2.get("page"):
                    bits.append("ص. " + s2["page"])
                if s2.get("hadithNo"):
                    bits.append("حدیث " + s2["hadithNo"])
                if s2.get("chapter"):
                    bits.append("باب " + s2["chapter"])
                text = esc("، ".join(x for x in bits if x))
            if s2.get("url"):
                text += ' <a href="' + esc(s2["url"]) + '" target="_blank" rel="noopener">مشاهده منبع ↗</a>'
            if text:
                parts.append(text)
        return "؛ ".join(parts)
    return esc(quote.get("source", ""))


def render_toc(html, fa_doc, en_doc):
    """Rebuild the study TOC labels/anchors from Tina section titles (FA visible + data-fa, EN data-en)."""
    def grab(doc, lang):
        return [(esc(section_id(s, lang, i)), esc(s.get("num") or ""), esc(s.get("title") or "")) for i, s in enumerate(doc.get("sections", []))]
    fa, en = grab(fa_doc, "fa"), grab(en_doc, "en")
    n = min(len(fa), len(en), 8)
    if n == 0:
        return html
    lis = []
    for i in range(n):
        fid, fnum, ftitle = fa[i]
        eid, enum, etitle = en[i]
        num = fnum or enum
        lis.append(
            '        <li><a class="toc-link" href="#{fid}" data-href-fa="#{fid}" data-href-en="#{eid}">'
            '<i data-fa="{num}" data-en="{enum}">{num}</i>'
            '<span data-fa="{ftitle}" data-en="{etitle}">{ftitle}</span></a></li>'.format(
                fid=fid, eid=eid, num=num, enum=enum, ftitle=ftitle, etitle=etitle))
    new_block = "\n".join(lis)
    return re.sub(r'(      <ol class="toc-list">\n).*?(\n      </ol>)',
                  lambda m: m.group(1) + new_block + m.group(2), html, count=1, flags=re.S)


def apply_shell_copy(html, st):
    """1:1 value substitutions inside the original shell markup."""
    # Site logo (Tina-managed): swap header/footer <img> when siteLogo is set.
    _logo = (st.get("siteLogo") or "").strip()
    if _logo:
        html = html.replace('src="assets/images/logo.webp"', 'src="' + esc(_logo) + '"')
    def gv(key):
        # missing key -> None (keep template default); empty string -> "" (explicitly clear)
        v = st.get(key)
        return None if v is None else esc(v)

    def sub(pat, val, s, flags=0):
        if val is None:
            return s
        return re.sub(pat, lambda m: m.group(1) + val + m.group(2), s, count=1, flags=flags)

    html = sub(r'(<meta name="description" content=")[^"]*(">)', gv("metaDescriptionFa"), html)
    html = sub(r'(<div class="eyebrow">)[^<]*(</div>)', gv("heroKicker"), html)
    # Tina-managed hero: unified responsive controls (scale factor + vertical shift, all viewports)
    _ht = []
    _size_map = {"small": "0.8", "medium": "0.9", "large": "1.15"}
    _sv = (st.get("heroTitleSizeMobile") or "default").strip()
    if _sv in _size_map:
        _ht.append("--ht-scale-m:" + _size_map[_sv])
    else:
        _sd = (st.get("heroTitleSizeDesktop") or "default").strip()
        if _sd in _size_map:
            _ht.append("--ht-scale-d:" + _size_map[_sd])
    try:
        _shift = float(st.get("heroTitleShiftMobile") or 0)
    except (TypeError, ValueError):
        _shift = 0.0
    if _shift:
        _ht.append("--ht-shift-m:%gpx" % _shift)
    else:
        try:
            _shift_d = float(st.get("heroTitleShiftDesktop") or 0)
        except (TypeError, ValueError):
            _shift_d = 0.0
        if _shift_d:
            _ht.append("--ht-shift-d:%gpx" % _shift_d)
    if _ht:
        html = re.sub(r'(<div class="section-content hero-content")',
                      lambda m: m.group(1) + ' style="' + ";".join(_ht) + '"', html, count=1)

    html = sub(r'(<h1 id="hero-title">)[^<]*(<br>)', gv("heroTitle"), html)
    html = sub(r'(<h1 id="hero-title">[^<]*<br><span>)\([^<]*\)(</span></h1>)',
               hero_title_suffix_repl(gv("heroTitleSuffix")), html)
    # hero paragraph: preserve <br> structure from JSON newlines
    hp = esc(st.get("heroParagraph") or "").replace("\n", "<br>")
    html = sub(r'(<h1 id="hero-title">.*?</h1>\s*\n\s*<p>).*?(</p>)', hp, html, re.S)
    html = sub(r'(<a class="gold-button" href="study.html">)[^<]*(</a>)', gv("heroCtaLabel"), html)
    html = re.sub(r'(<small>)(?:اسکرول کنید|Scroll)(</small>)',
                  lambda m: m.group(1) + esc(st.get("scrollCueText") or "اسکرول کنید") + m.group(2), html, count=1)
    # CTA section (ending)
    def _cta(m):
        return (m.group(1) + esc(st.get("ctaKicker") or "KEEP EXPLORING") + m.group(2) +
                esc(st.get("ctaTitle") or "") + m.group(3) + esc(st.get("ctaParagraph") or "") + m.group(4))
    html = re.sub(r'(<section class="cta-section[^"]*">.*?<span class="kicker">)[^<]*(</span><h2>)[^<]*(</h2><p>)[^<]*(</p>)',
                  _cta, html, count=1, flags=re.S)
    for sec_id, prefix in (("about", "about"), ("books", "books"), ("videos", "videos"),
                           ("live", "live"), ("channels", "channels")):
        blk = re.search(r'<section[^>]*\sid="' + sec_id + r'"[^>]*>(.*?)</section>', html, re.S)
        if not blk:
            continue
        inner = blk.group(1)
        new_inner = re.sub(r'(<span class="kicker">)[^<]*(</span>)',
                           lambda m: m.group(1) + esc(st.get(prefix + "Kicker") or "") + m.group(2), inner, count=1)
        new_inner = re.sub(r'(<h2[^>]*>)[^<]*(</h2>)',
                           lambda m: m.group(1) + esc(st.get(prefix + "Title") or "") + m.group(2), new_inner, count=1)
        new_inner = re.sub(r'(<h2[^>]*>[^<]*</h2>\s*<p>).*?(</p>)',
                           lambda m: m.group(1) + esc(st.get(prefix + "Paragraph") or "") + m.group(2), new_inner, count=1)
        html = html.replace(inner, new_inner)
    return html


def write_roster(accounts):
    ordered = sorted([a for a in accounts if a.get("username")],
                     key=lambda a: (a.get("order", 0), a.get("username", "")))
    lines = [
        "/* Official TikTok accounts — GENERATED from content/tiktok/*.json (names must stay in sync with the #live cards).",
        "   Static profile metadata only; LIVE/OFFLINE status comes from the backend. */",
        "window.AROPL_TIKTOK_ACCOUNTS = [",
    ]
    for i, a in enumerate(ordered):
        off = a.get("official")
        fields = ["username: %s" % json.dumps(a["username"], ensure_ascii=False),
                  "name: %s" % json.dumps(a.get("displayName", ""), ensure_ascii=False),
                  "avatar: %s" % json.dumps((a.get("avatar") or "assets/images/tiktok/%s.webp" % a["username"]).lstrip("/"), ensure_ascii=False)]
        if off:
            fields.append("official: true")
        lines.append("  { %s }%s" % (", ".join(fields), "," if i < len(ordered) - 1 else ""))
    lines.append("];")
    with open(os.path.join(PUB, "assets", "js", "tiktok-accounts.js"), "w", encoding="utf-8") as fh:
        fh.write(BR.join(lines) + BR)


def hero_title_suffix_repl(value):
    """Replacement for the hero title suffix: None keeps the template
    default, "" clears the parentheses, otherwise wrap it in parens."""
    if value is None:
        return None
    return "(" + value + ")" if value else ""


def normalize_avatar(a, pub_dir):
    """Convert one TikTok avatar to WebP, unless the target already exists
    and is at least as new as the source. Returns True if it converted."""
    u = (a.get("username") or "").strip()
    if not u:
        return False
    target = os.path.join(pub_dir, "assets", "images", "tiktok", u + ".webp")
    src = (a.get("avatar") or "").lstrip("/")
    srcp = os.path.join(pub_dir, src) if src else ""
    if not srcp or not os.path.isfile(srcp) or srcp.endswith(u + ".webp"):
        return False
    if os.path.isfile(target) and os.path.getmtime(target) >= os.path.getmtime(srcp):
        a["avatar"] = "assets/images/tiktok/%s.webp" % u
        return False
    os.makedirs(os.path.dirname(target), exist_ok=True)
    try:
        from PIL import Image
        Image.open(srcp).convert("RGBA").save(target, "WEBP", quality=88)
        a["avatar"] = "assets/images/tiktok/%s.webp" % u
        print("[build-content] avatar normalized:", u)
        return True
    except Exception as e:
        print("[build-content] avatar convert failed for", u, e)
        return False


def main():
    st = load(os.path.join(CONTENT, "settings", "site.json"))
    books = load_dir("books")
    youtube = {b["slug"]: b for b in load_dir("youtube")}
    accounts = load_dir("tiktok")
    # Auto-normalize avatars: whatever Tina uploaded becomes assets/images/tiktok/<username>.webp
    for a in accounts:
        normalize_avatar(a, PUB)
    study_fa = load(os.path.join(CONTENT, "study", "study-fa.json"))
    study_en = load(os.path.join(CONTENT, "study", "study-en.json"))

    write_roster(accounts)
    with open(os.path.join(PUB, "assets", "js", "config.js"), "w", encoding="utf-8") as fh:
        fh.write(
            "/* Site configuration — GENERATED from content/settings/site.json.\n"
            "   TIKTOK_API_BASE is the public base URL of the tiktok-live-monitor backend\n"
            "   (no trailing slash). LIVE/OFFLINE detection always comes from that backend. */\n"
            "window.AROPL_CONFIG = {\n"
            "  TIKTOK_API_BASE: %s,\n"
            "  TIKTOK_REFRESH_MS: %s%s\n"
            "};\n" % (json.dumps(st.get("tiktokApiBase", "")), json.dumps(st.get("tiktokRefreshMs", 30000)),
                      (",\n  SUPABASE_URL: %s,\n  SUPABASE_ANON_KEY: %s\n" % (json.dumps(st.get("supabaseUrl", "")), json.dumps(st.get("supabaseAnonKey", "")))) if st.get("supabaseUrl") else ""))

    # ================= index.html =================
    idx = open(os.path.join(TPL, "index.html"), encoding="utf-8").read()

    m = must_search(r'(<div class="books-stack">\n).*?(\n      </div>\n    </section>)', idx, "books-stack", re.S)
    idx = idx[:m.start(1) + len(m.group(1))] + render_books(books) + idx[m.start(2):]

    for label, slug in (("youtube-fa-title", "youtube-fa"), ("youtube-en-title", "youtube-en")):
        blk = must_search(r'(aria-labelledby="' + label + r'">\s*\n\s*<div class="youtube-block-heading">.*?<div class="video-scroller youtube-scroller">\s*\n).*?(\n        </div>\n      </div>\n)(?=\s*\n?\s*(?:<div class="youtube-block|</section>))', idx, f"youtube block {label}", re.S)
        data = youtube.get(slug)
        if data is None:
            raise SystemExit(f"[build-content] missing content file: content/youtube/{slug}.json")
        lang = "en" if slug.endswith("-en") else "fa"
        vids = apply_video_defaults([dict(v) for v in data.get("videos", [])], lang)
        inner = render_channel(data) + BR + render_videos(vids)
        idx = idx[:blk.start(1) + len(blk.group(1))] + inner + idx[blk.start(2):]

    m3 = must_search(r'(<div class="live-grid">\s*\n).*?(\n      </div>\n\n      <p class="live-note")', idx, "live-grid", re.S)
    idx = idx[:m3.start(1) + len(m3.group(1))] + render_livecards(accounts) + idx[m3.start(2):]

    idx = apply_shell_copy(idx, st)

    # --- net-cards (social links) ---
    mnc = re.search(r'(<div class="net-grid">\s*\n).*?(\n\s*</section>)', idx, re.S)
    if mnc and st.get("socialLinks"):
        idx = idx[:mnc.start(1) + len(mnc.group(1))] + render_net_cards(st["socialLinks"], st.get("socialIcons")) + idx[mnc.start(2):]
    # --- footer links + brand ---
    mfl = re.search(r'(<nav class="footer-links"[^>]*>).*?(</nav>)', idx, re.S)
    if mfl and st.get("footerLinks"):
        idx = idx[:mfl.start(1) + len(mfl.group(1))] + render_footer_links(st["footerLinks"]) + idx[mfl.start(2):]
    fb = st.get("footerBrand") or {}
    if fb:
        idx = re.sub(r'(<footer class="site-footer">.*?<strong>)[^<]*(</strong><small>)[^<]*(</small>)',
                     lambda m: m.group(1) + esc(fb.get("name") or "") + m.group(2) + esc(fb.get("sub") or "") + m.group(3),
                     idx, count=1, flags=re.S)
        idx = re.sub(r'(footer-brand"><img src=")[^"]*(" alt="[^"]*")',
                     lambda m: m.group(1) + esc(fb.get("logo") or "assets/images/logo.webp") + m.group(2), idx, count=1)
    mfn = re.search(r'(<div class="footer-note"><p>).*?(</p>)', idx, re.S)
    if mfn:
        idx = idx[:mfn.start(1) + len(mfn.group(1))] + esc(st.get("footerNote") or "") + idx[mfn.start(2):]
    # --- official-site URLs inside books CTA + CTA section (single source of truth: officialUrl) ---
    if st.get("officialUrl"):
        idx = idx.replace('href="https://theahmadireligion.org/" target="_blank"',
                          'href="%s" target="_blank"' % esc(st["officialUrl"]))
    home_title = st.get("homeTitle") or st.get("siteName")
    idx = re.sub(r'(<title>)[^<]*(</title>)', lambda m: m.group(1) + esc(home_title) + m.group(2), idx, count=1)
    with open(os.path.join(PUB, "index.html"), "w", encoding="utf-8") as fh:
        fh.write(idx)

    # ================= study.html =================
    std = open(os.path.join(TPL, "study.html"), encoding="utf-8").read()
    fa = must_search(r'(<article class="article-wrap study-version" id="study-fa"[^>]*>\s*\n)(.*?)(\n    </article>)', std, "study-fa article", re.S)
    std = std[:fa.start(2)] + study_intro(std, "fa", study_fa) + BR + BR + render_study_article(study_fa, "fa") + std[fa.end(2):]
    en = must_search(r'(<article class="article-wrap study-version" id="study-en"[^>]*>\s*\n)(.*?)(\n    </article>)', std, "study-en article", re.S)
    std = std[:en.start(2)] + study_intro(std, "en", study_en) + BR + BR + render_study_article(study_en, "en") + std[en.end(2):]
    std = render_toc(std, study_fa, study_en)
    std = apply_shell_copy(std, st)
    std = re.sub(r'(<meta name="description" content=")[^"]*(">)',
                 lambda m: m.group(1) + esc(study_fa.get("metaDescription") or st.get("metaDescriptionFa")) + m.group(2), std, count=1)
    # <title> stays the baseline Persian one; study.js swaps it per language at runtime.
    fa_title = study_fa.get("pageTitle")
    if fa_title:
        std = re.sub(r'(<title>)[^<]*(</title>)', lambda m: m.group(1) + esc(fa_title) + m.group(2), std, count=1)
    with open(os.path.join(PUB, "study.html"), "w", encoding="utf-8") as fh:
        fh.write(std)

    # ================= book pages =================
    book_tpl = open(os.path.join(TPL, "book.html"), encoding="utf-8").read()
    for b in books:
        slug = b.get("slug") or b.get("variant", "")
        path = BOOK_PAGE_PATHS.get(slug)
        if not path:
            continue
        page_url = SITE_URL + path
        html = book_tpl
        html = fill_token(html, "BOOK_TITLE", esc(b.get("pageTitle") or plain_title(b.get("titleFa", ""))))
        html = fill_token(html, "BOOK_META", esc(b.get("pageMetaDescription") or b.get("descriptionFa", "")))
        html = fill_token(html, "BOOK_CANONICAL", page_url)
        html = fill_token(html, "BOOK_COVER_ABS", SITE_URL + root_rel(b.get("coverImage", "")))
        html = fill_token(html, "BOOK_CRUMB", esc(plain_title(b.get("titleFa", ""))))
        html = fill_region(html, "BOOK_JSONLD",
                           '  <script type="application/ld+json">\n' + book_jsonld(b, page_url) + '\n  </script>')
        html = fill_region(html, "BOOK_HERO", render_book_hero(b))
        html = fill_region(html, "BOOK_SECTIONS", render_page_sections(b.get("pageSections", [])))
        html = fill_region(html, "BOOK_RELATED", render_book_related(b, books))
        out_path = os.path.join(PUB, path.strip("/"), "index.html")
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with open(out_path, "w", encoding="utf-8") as fh:
            fh.write(html)

    # ================= religion overview =================
    rel = load(os.path.join(CONTENT, "religion", "religion.json"))
    rel_html = open(os.path.join(TPL, "religion.html"), encoding="utf-8").read()
    rel_html = fill_token(rel_html, "RELIGION_TITLE", esc(rel.get("pageTitle", "")))
    rel_html = fill_token(rel_html, "RELIGION_META", esc(rel.get("metaDescription", "")))
    rel_html = fill_token(rel_html, "RELIGION_KICKER", esc(rel.get("kicker", "")))
    rel_html = fill_token(rel_html, "RELIGION_H1", esc(rel.get("title", "")))
    rel_html = fill_region(rel_html, "RELIGION_JSONLD",
                           '  <script type="application/ld+json">\n' + religion_jsonld(rel) + '\n  </script>')
    rel_html = fill_region(rel_html, "RELIGION_LEAD", render_paragraphs(rel.get("lead", "")))
    rel_html = fill_region(rel_html, "RELIGION_SECTIONS", render_page_sections(rel.get("sections", [])))
    books_block = ('    <section class="article-section religion-books">\n'
                   '      <h2><span>کتاب‌های دین صلح و نور احمدی</span></h2>\n'
                   '      <p>دو کتاب اصلی دین صلح و نور احمدی را از همین سایت بخوان و دانلود کن.</p>\n'
                   '      <div class="books-stack">\n' + render_books(books) + '\n      </div>\n'
                   '    </section>')
    rel_html = fill_region(rel_html, "RELIGION_BOOKS", books_block)
    rel_out = os.path.join(PUB, RELIGION_PATH.strip("/"), "index.html")
    os.makedirs(os.path.dirname(rel_out), exist_ok=True)
    with open(rel_out, "w", encoding="utf-8") as fh:
        fh.write(rel_html)

    # ================= /books/ index: cover + title only =================
    ordered = sorted(books, key=lambda x: (x.get("order", 0), x.get("variant", "")))
    cards = []
    for b in ordered:
        path = BOOK_PAGE_PATHS.get(book_slug(b))
        if not path:
            continue
        title = esc(plain_title(b.get("titleFa", "")))
        cards.append(BOOKS_INDEX_TPL.format(
            path=path, title=title, spine=SPINES.get(b.get("variant", ""), "gold"),
            ratio=b.get("coverRatio", 0.65), coverWidth=b.get("coverWidth", 826),
            ry=b.get("restRotateY", -24), rx=b.get("restRotateX", 4),
            cover=esc(root_rel(b.get("coverImage", ""))), coverAlt=esc(b.get("coverAlt", "")),
            award=AWARD_BADGE if b.get("variant") == "goal" else "",
            spineLabel=esc(b.get("spineLabel", ""))))
    bi = open(os.path.join(TPL, "books.html"), encoding="utf-8").read()
    bi = fill_region(bi, "BOOKS_GRID", BR.join(cards))
    os.makedirs(os.path.join(PUB, BOOKS_PATH.strip("/")), exist_ok=True)
    with open(os.path.join(PUB, BOOKS_PATH.strip("/"), "index.html"), "w", encoding="utf-8") as fh:
        fh.write(bi)

    # ================= /books/read/ reader =================
    data = [{"id": reader_id(b), "title": plain_title(b.get("titleFa", "")),
             "author": author_fa(b), "src": root_rel(b.get("pdfUrl", "")),
             "page": BOOK_PAGE_PATHS.get(book_slug(b), BOOKS_PATH)}
            for b in ordered if b.get("pdfUrl")]
    rd = open(os.path.join(TPL, "reader.html"), encoding="utf-8").read()
    rd = re.sub(r"/\* BOOKS_DATA \*/.*?/\* /BOOKS_DATA \*/",
                lambda m: "const BOOKS = " + json.dumps(data, ensure_ascii=False).replace("</", "<\\/") + ";",
                rd, count=1, flags=re.S)
    os.makedirs(os.path.join(PUB, "books", "read"), exist_ok=True)
    with open(os.path.join(PUB, "books", "read", "index.html"), "w", encoding="utf-8") as fh:
        fh.write(rd)

    # ================= /calendar/ (static page; template is copied as-is) =================
    os.makedirs(os.path.join(PUB, "calendar"), exist_ok=True)
    with open(os.path.join(TPL, "calendar.html"), encoding="utf-8") as src, \
         open(os.path.join(PUB, "calendar", "index.html"), "w", encoding="utf-8") as fh:
        fh.write(src.read())

    print("[build-content] books=%d youtube=%d accounts=%d study_fa=%d study_en=%d"
          % (len(books), len(youtube), len(accounts), len(study_fa["sections"]), len(study_en["sections"])))


if __name__ == "__main__":
    sys.exit(main())


if __name__ == "__main__":
    sys.exit(main())
