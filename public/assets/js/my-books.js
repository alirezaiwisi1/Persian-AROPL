/* کتابخانه شخصی: PDFهای کاربر فقط روی همین دستگاه (IndexedDB «books-library»).
   هم صفحه‌ها (/library/ و Reader) و هم Service Worker (/sw.js، برای «اشتراک‌گذاری» اندروید) از همین فایل استفاده می‌کنند. */
self.myBooks = (() => {
  const dbp = new Promise((res, rej) => {
    try {
      const r = indexedDB.open('books-library', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
  const store = async (mode, fn) => {
    const d = await dbp;
    return new Promise((res, rej) => {
      const t = d.transaction('files', mode); const q = fn(t.objectStore('files'));
      t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error);
    });
  };
  return {
    all: async () => ((await store('readonly', s => s.getAll())) || []).sort((a, b) => b.added - a.added),
    get: id => store('readonly', s => s.get(id)),
    del: id => store('readwrite', s => s.delete(id)),
    /* یک فایل PDF را ذخیره می‌کند و رکوردش را برمی‌گرداند */
    add: async f => {
      const it = { id: 'u' + Date.now() + Math.random().toString(36).slice(2, 6), title: String(f.name || 'PDF').replace(/\.pdf$/i, ''), size: f.size, added: Date.now(), blob: f };
      await store('readwrite', s => s.put(it));
      return it;
    },
  };
})();

/* بخش «کتابخانه شخصی شما» در /books/ */
(() => {
  if (!self.document) return; // داخل Service Worker
  const grid = document.getElementById('my-books');
  if (!grid) return;
  const input = document.getElementById('my-books-file'), msg = document.getElementById('my-books-msg');
  const fa = n => Number(n).toLocaleString('fa-IR');
  const say = t => { msg.textContent = t; };
  const tile = it => {
    /* div، نه a: دکمهٔ حذف نباید داخل لینک باشد؛ لینکِ عنوان با ::after کل کاشی را می‌پوشاند */
    const a = document.createElement('div');
    a.className = 'my-book';
    a.innerHTML = '<span class="my-book-cover" aria-hidden="true"></span><a class="my-book-title"></a><span class="my-book-size"></span>'
      + '<button class="my-book-del" type="button" aria-label="حذف کتاب" title="حذف">×</button>';
    a.querySelector('.my-book-title').href = '/books/read/?u=' + encodeURIComponent(it.id);
    a.querySelector('.my-book-cover').textContent = (it.title || '؟').trim().charAt(0);
    a.querySelector('.my-book-title').textContent = it.title;
    a.querySelector('.my-book-size').textContent = fa(Math.max(.1, Math.round(it.size / 1048576 * 10) / 10)) + ' مگابایت';
    a.querySelector('.my-book-del').onclick = async e => {
      e.preventDefault(); e.stopPropagation();
      if (confirm('«' + it.title + '» از این دستگاه حذف شود؟')) { await myBooks.del(it.id); try { localStorage.removeItem('pos:' + it.id); } catch {} render(); }
    };
    return a;
  };
  async function render() {
    let items = [];
    try { items = await myBooks.all(); } catch { say('مرورگر شما ذخیره‌سازی محلی را اجازه نمی‌دهد (مثلاً حالت خصوصی).'); }
    grid.querySelectorAll('div.my-book').forEach(n => n.remove());
    items.forEach(it => grid.append(tile(it)));
  }
  async function add(files) {
    const pdfs = [...files].filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
    if (!pdfs.length) return say('فقط فایل PDF پشتیبانی می‌شود.');
    let last;
    for (const f of pdfs) {
      try { last = await myBooks.add(f); } catch { return say('ذخیره نشد؛ احتمالاً فضای مرورگر پر است یا حالت خصوصی فعال است.'); }
    }
    say('');
    /* Safari دادهٔ سایتی را که ۷ روز باز نشده پاک می‌کند؛ درخواست نگهداری دائمی */
    try { navigator.storage && navigator.storage.persist && await navigator.storage.persist(); } catch {}
    if (pdfs.length === 1) location.href = '/books/read/?u=' + encodeURIComponent(last.id);
    else render();
  }
  input.onchange = e => { add(e.target.files); e.target.value = ''; };
  const zone = document.getElementById('my-library');
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('dragging'); });
  zone.addEventListener('dragleave', e => { if (!zone.contains(e.relatedTarget)) zone.classList.remove('dragging'); });
  zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('dragging'); if (e.dataTransfer.files.length) add(e.dataTransfer.files); });
  render();
})();

/* Service Worker: لازم برای «اشتراک‌گذاری» PDF از فایل‌های اندروید به اپ نصب‌شده */
if (self.document && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
