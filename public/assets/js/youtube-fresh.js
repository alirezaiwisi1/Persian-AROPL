/* Fresh YouTube uploads: asks the site's own Worker (/api/youtube/<lang>,
   which reads the channel RSS feed, Shorts filtered out, cached 10 min) and
   adds any video that is not on the page yet right after the channel card,
   newest first. The static list built from content/youtube/*.json stays the
   base; this only fills the gap until the GitHub watcher commits the video.
   Rails announce the change with a "rail:grow" event so the counter,
   progress bar and mobile autoplay in main.js pick up the new cards. */
(() => {
  const RAILS = [
    { lang: 'fa', channel: '@ahmadireligion_fa', label: 'ویدیوی فارسی', cta: 'مشاهده در YouTube ↗' },
    { lang: 'en', channel: '@themahdihasappeared', label: 'Featured video', cta: 'Watch on YouTube ↗' },
  ];
  const idOf = href => {
    const m = String(href).match(/(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : '';
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  RAILS.forEach(cfg => {
    const sc = [...document.querySelectorAll('.youtube-scroller')]
      .find(el => el.querySelector(`a[href*="${cfg.channel}"]`));
    if (!sc) return;
    fetch('/api/youtube/' + cfg.lang, { headers: { Accept: 'application/json' } })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(({ videos }) => {
        if (!Array.isArray(videos) || !videos.length) return;
        const have = new Set([...sc.querySelectorAll('a[href]')].map(a => idOf(a.href)).filter(Boolean));
        /* Only uploads newer than the newest one already on the page (the feed
           is newest first), so a video an editor removed does not come back. */
        const stop = videos.findIndex(v => v && have.has(v.id));
        const fresh = (stop < 0 ? videos : videos.slice(0, stop)).filter(v => v && /^[A-Za-z0-9_-]{6,}$/.test(v.id));
        if (!fresh.length) return;
        const html = fresh.map(v => {
          const t = esc(v.title || '');
          return `<article class="video-card reveal visible" data-fresh="1"><a href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener"><div class="video-thumb"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="${t}" loading="lazy"></div><div class="video-meta"><span>${esc(cfg.label)}</span><h3>${t}</h3><p>${esc(cfg.cta)}</p></div></a></article>`;
        }).join('');
        const first = sc.firstElementChild; /* the channel-entry card stays first */
        if (first) first.insertAdjacentHTML('afterend', html); else sc.insertAdjacentHTML('afterbegin', html);
        sc.dispatchEvent(new CustomEvent('rail:grow'));
      })
      .catch(() => { /* offline or feed down: static list stays as is */ });
  });
})();
