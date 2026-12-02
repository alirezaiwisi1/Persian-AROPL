/* TikTok LIVE — Supabase Realtime layer (ADDITIVE; tiktok-live.js untouched).
   Subscribes to public.tiktok_state changes and applies LIVE/OFFLINE state to
   the EXISTING live cards instantly — no page refresh. Official-account
   priority, spotlight, alert and all styling stay with the existing code
   (same DOM contract: .live-card[data-username], .live-badge-text,
   .live-action-text, data-state).

   Activation: window.AROPL_CONFIG.SUPABASE_URL (+ optional
   SUPABASE_ANON_KEY; defaults to the well-known public anon key is NOT
   assumed — must be provided). If not configured, this file does nothing and
   the original polling behaviour remains the only mechanism. */
(() => {
  'use strict';
  const cfg = window.AROPL_CONFIG || {};
  const url = cfg.SUPABASE_URL;
  const key = cfg.SUPABASE_ANON_KEY;
  if (!url || !key || !window.supabase) return; // silently inert when not enabled

  const section = document.getElementById('live');
  let client;
  try {
    client = window.supabase.createClient(url, key, {
      realtime: { params: { eventsPerSecond: 2 } },
    });
  } catch (e) { console.warn('live-rt: client init failed', e); return; }

  /* Compose the full live list and hand it to the polling engine's shared
     presentation path (AROPL_LIVE.apply): badges + summary + reorder + alert. */
  const rows = new Map(); // username -> latest tiktok_state row

  // The watcher rewrites updated_at every minute, so a row older than
  // 5 minutes means it has missed 5 runs: do not trust it. The 30-second
  // poller owns the state until a fresh row arrives.
  const STALE_AFTER_MS = 5 * 60 * 1000;
  const isFresh = (row) => {
    if (!row || !row.updated_at) return false;
    const t = Date.parse(row.updated_at);
    return !Number.isNaN(t) && (Date.now() - t) < STALE_AFTER_MS;
  };
  // fresh = this update came from a row written in the last 5 minutes, so the
  // engine may trust it and pause its backend polling.
  // Only rows written in the last 5 minutes count; an account with no fresh
  // row (the backend could not check it) shows as unknown, never offline.
  const pushToEngine = (fresh) => {
    if (window.AROPL_LIVE && window.AROPL_LIVE.apply) {
      const live = [], known = [];
      rows.forEach((r, u) => { if (isFresh(r)) { known.push(u); if (r.is_live) live.push(u); } });
      window.AROPL_LIVE.apply(live, !!fresh, known);
    }
  };

  const applyRow = (row) => {
    if (!row || !row.username) return;
    rows.set(String(row.username).toLowerCase(), row);
    pushToEngine(isFresh(row));
  };

  const bootstrap = async () => {
    // Initial snapshot so a fresh page load shows current state instantly.
    try {
      const { data, error } = await client
        .from('tiktok_state')
        .select('username, is_live, updated_at')
        .order('username');
      if (error) throw error;
      rows.clear();
      (data || []).forEach(r => { if (r && r.username) rows.set(String(r.username).toLowerCase(), r); });
      pushToEngine((data || []).some(isFresh));
    } catch (e) { console.warn('live-rt: bootstrap failed', e); }
  };

  // Channel subscription — realtime INSERT/UPDATE/DELETE on tiktok_state.
  const ch = client
    .channel('aropl-tiktok-live')
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'tiktok_state' },
      (payload) => {
        if (payload.eventType === 'DELETE' && payload.old && payload.old.username) {
          rows.delete(String(payload.old.username).toLowerCase());
          pushToEngine();
        } else if (payload.new) {
          applyRow(payload.new);
        }
      })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') bootstrap();
    });

  // Reconnect on wakeup (mobile tab return) — snapshot refresh.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ch.state === 'joined') bootstrap();
  });
})();
