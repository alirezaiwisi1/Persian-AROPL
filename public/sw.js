/* Service Worker — فقط برای «اشتراک‌گذاری» PDF به اپ نصب‌شده (manifest.json → share_target).
   فایل همین‌جا در IndexedDB گوشی ذخیره می‌شود و به هیچ سروری نمی‌رود؛ بعد Reader باز می‌شود.
   هیچ درخواست دیگری را لمس نمی‌کند (بدون کش آفلاین). */
importScripts('/assets/js/my-books.js');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || u.pathname !== '/books/open/') return;
  e.respondWith((async () => {
    let last;
    try {
      const files = (await e.request.formData()).getAll('pdf').filter(f => f && f.size);
      for (const f of files) last = await self.myBooks.add(f);
    } catch { /* حالت خصوصی یا فضای پر: به کتابخانه برگرد */ }
    return Response.redirect(last ? '/books/read/?u=' + encodeURIComponent(last.id) : '/library/#my-library', 303);
  })());
});
