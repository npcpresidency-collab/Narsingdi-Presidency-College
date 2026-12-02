/* Presidency News — admin panel */
(function () {
  'use strict';
  const P = window.PN, esc = P.esc, bn = P.bn;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  let cats = [];
  const PAGE = 15;

  function toast(msg, kind) {
    const t = $('#toast'); t.textContent = msg; t.className = 'toast show ' + (kind || '');
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = 'toast'), 3200);
  }
  const catOpts = (sel, withAll) => (withAll ? '<option value="">সব ক্যাটাগরি</option>' : '<option value="">— বেছে নিন —</option>') + cats.map((c) => `<option value="${esc(c.slug)}"${c.slug === sel ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
  const toLocalInput = (iso) => { const d = new Date(iso || Date.now()); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

  /* ---------- auth ---------- */
  async function boot() {
    $('#demoHint').hidden = P.LIVE; $('#demoBar').hidden = P.LIVE;
    if (await P.isAdmin()) return enter();
    $('#login').hidden = false; $('#app').hidden = true;
  }
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true; $('#loginErr').textContent = '';
    try { await P.signIn($('#email').value.trim(), $('#password').value); $('#password').value = ''; await enter(); }
    catch (x) { $('#loginErr').textContent = x.message; }
    btn.disabled = false;
  });
  $('#logout').addEventListener('click', async () => { await P.signOut(); location.hash = ''; location.reload(); });
  $('#resetDemo').addEventListener('click', () => { if (confirm('নমুনা ডেটা আগের অবস্থায় ফিরিয়ে আনবেন? ডেমোতে করা পরিবর্তন মুছে যাবে।')) { P.resetDemo(); location.reload(); } });
  async function enter() {
    $('#login').hidden = true; $('#app').hidden = false;
    $('#who').textContent = await P.adminEmail();
    try { cats = await P.getCategories(true); } catch (e) { toast('ক্যাটাগরি লোড হয়নি: ' + e.message, 'bad'); }
    route();
  }

  /* ---------- router ---------- */
  const views = ['dash', 'list', 'edit', 'cats'];
  async function route() {
    const [v, id] = (location.hash.replace('#', '') || 'dash').split('/');
    const view = views.includes(v) ? v : 'dash';
    views.forEach((n) => { $('#v-' + n).hidden = n !== view; });
    $$('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
    ({ dash, list: () => list(), edit: () => edit(id), cats: catsView }[view])();
  }
  window.addEventListener('hashchange', () => { if (!$('#app').hidden) route(); });
  $('#nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) location.hash = b.dataset.view; });

  /* ---------- dashboard ---------- */
  async function dash() {
    const box = $('#v-dash'); box.innerHTML = '<h2>ড্যাশবোর্ড</h2><p>লোড হচ্ছে…</p>';
    try {
      const all = await P.listArticles({ status: 'all', limit: 1000 });
      const rows = all.rows;
      const pub = rows.filter((a) => a.status === 'published').length;
      const views = rows.reduce((s, a) => s + (a.views || 0), 0);
      const recent = rows.slice(0, 6);
      box.innerHTML = `<h2>ড্যাশবোর্ড</h2>
        <div class="stats">
          <div class="stat"><strong>${bn(rows.length)}</strong><span>মোট সংবাদ</span></div>
          <div class="stat"><strong>${bn(pub)}</strong><span>প্রকাশিত</span></div>
          <div class="stat"><strong>${bn(rows.length - pub)}</strong><span>খসড়া</span></div>
          <div class="stat"><strong>${bn(views)}</strong><span>মোট পাঠ</span></div>
        </div>
        <div class="panel"><div class="toolbar"><strong style="flex:1;align-self:center">সাম্প্রতিক সংবাদ</strong><a class="btn primary" href="#edit">নতুন সংবাদ লিখুন</a></div>${table(recent)}</div>`;
      bindTable(box, () => dash());
    } catch (e) { box.innerHTML = `<h2>ড্যাশবোর্ড</h2><p class="empty">লোড করা যায়নি: ${esc(e.message)}</p>`; }
  }

  /* ---------- list ---------- */
  const state = { q: '', status: '', category: '', page: 0 };
  function table(rows) {
    if (!rows.length) return '<p class="empty">কোনো সংবাদ নেই।</p>';
    return `<table class="tbl"><thead><tr><th></th><th>শিরোনাম</th><th class="hide-s">ক্যাটাগরি</th><th>অবস্থা</th><th class="hide-s">তারিখ</th><th class="hide-s">পাঠ</th><th></th></tr></thead><tbody>${rows.map((a) => `
      <tr data-id="${esc(a.id)}">
        <td>${a.image_url ? `<img class="thumb" src="${esc(a.image_url.startsWith('/') ? '..' + a.image_url : a.image_url)}" alt="">` : '<span class="thumb" style="display:block"></span>'}</td>
        <td class="t-title">${esc(a.title)}${a.is_featured ? '<span class="badge flag">প্রধান</span>' : ''}${a.is_breaking ? '<span class="badge flag">ব্রেকিং</span>' : ''}</td>
        <td class="hide-s">${esc((cats.find((c) => c.slug === a.category) || {}).name || '—')}</td>
        <td><span class="badge ${a.status === 'published' ? 'pub' : 'draft'}">${a.status === 'published' ? 'প্রকাশিত' : 'খসড়া'}</span></td>
        <td class="hide-s">${P.fmtDate(a.published_at)}</td><td class="hide-s">${bn(a.views || 0)}</td>
        <td class="acts"><a class="btn small" href="#edit/${encodeURIComponent(a.id)}">সম্পাদনা</a>
          <button class="btn small" data-act="toggle" data-status="${a.status}">${a.status === 'published' ? 'খসড়া করুন' : 'প্রকাশ করুন'}</button>
          <a class="btn small" href="../article.html?id=${encodeURIComponent(a.id)}" target="_blank" rel="noopener">দেখুন</a>
          <button class="btn small danger" data-act="del">মুছুন</button></td></tr>`).join('')}</tbody></table>`;
  }
  function bindTable(root, reload) {
    root._pnReload = reload;
    if (root._pnBound) return;
    root._pnBound = true;
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const id = b.closest('tr').dataset.id;
      try {
        if (b.dataset.act === 'del') {
          const t = b.closest('tr').querySelector('.t-title').textContent;
          if (!confirm(`“${t}” মুছে ফেলবেন? এটি আর ফেরানো যাবে না।`)) return;
          await P.deleteArticle(id); toast('সংবাদ মুছে ফেলা হয়েছে', 'ok');
        } else {
          const next = b.dataset.status === 'published' ? 'draft' : 'published';
          await P.setStatus(id, next); toast(next === 'published' ? 'প্রকাশ করা হয়েছে' : 'খসড়ায় নেওয়া হয়েছে', 'ok');
        }
        root._pnReload();
      } catch (x) { toast(x.message, 'bad'); }
    });
  }
  async function list() {
    const box = $('#v-list');
    if (!box.dataset.ready) {
      box.dataset.ready = '1';
      box.innerHTML = `<h2>সব সংবাদ</h2><div class="panel">
        <div class="toolbar"><input type="search" id="fq" placeholder="শিরোনাম খুঁজুন" aria-label="খুঁজুন">
          <select id="fs" aria-label="অবস্থা"><option value="">সব অবস্থা</option><option value="published">প্রকাশিত</option><option value="draft">খসড়া</option></select>
          <select id="fc" aria-label="ক্যাটাগরি"></select><a class="btn primary" href="#edit">নতুন সংবাদ</a></div>
        <div id="tb"></div><div class="pager" id="pg"></div></div>`;
      let tm; $('#fq').addEventListener('input', (e) => { clearTimeout(tm); tm = setTimeout(() => { state.q = e.target.value.trim(); state.page = 0; load(); }, 300); });
      $('#fs').addEventListener('change', (e) => { state.status = e.target.value; state.page = 0; load(); });
      $('#fc').addEventListener('change', (e) => { state.category = e.target.value; state.page = 0; load(); });
    }
    $('#fc').innerHTML = catOpts(state.category, true);
    load();
    async function load() {
      const tb = $('#tb'); tb.innerHTML = '<p class="empty">লোড হচ্ছে…</p>';
      try {
        const r = await P.listArticles({ status: 'all', statusIs: state.status || undefined, category: state.category || undefined, q: state.q || undefined, limit: PAGE, offset: state.page * PAGE });
        tb.innerHTML = table(r.rows); bindTable(tb, load);
        const pages = Math.max(1, Math.ceil(r.total / PAGE));
        $('#pg').innerHTML = `<button class="btn small" id="pp" ${state.page ? '' : 'disabled'}>আগের</button><span>${bn(state.page + 1)} / ${bn(pages)} (মোট ${bn(r.total)})</span><button class="btn small" id="pn" ${state.page + 1 < pages ? '' : 'disabled'}>পরের</button>`;
        $('#pp').onclick = () => { state.page--; load(); }; $('#pn').onclick = () => { state.page++; load(); };
      } catch (e) { tb.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
    }
  }

  /* ---------- editor ---------- */
  async function edit(id) {
    const box = $('#v-edit');
    let a = { title: '', summary: '', body: '', image_url: '', image_caption: '', category: '', author: 'নিউজ ডেস্ক', status: 'draft', is_featured: false, is_breaking: false, published_at: new Date().toISOString() };
    box.innerHTML = '<h2>লোড হচ্ছে…</h2>';
    if (id) {
      try { const got = await P.getArticle(decodeURIComponent(id)); if (!got) { box.innerHTML = '<h2>সংবাদ পাওয়া যায়নি</h2><p><a href="#list">তালিকায় ফিরুন</a></p>'; return; } a = got; }
      catch (e) { box.innerHTML = `<h2>লোড করা যায়নি</h2><p>${esc(e.message)}</p>`; return; }
    }
    const imgSrc = (u) => (u && u.startsWith('/') ? '..' + u : u || '');
    box.innerHTML = `<h2>${id ? 'সংবাদ সম্পাদনা' : 'নতুন সংবাদ'}</h2>
    <div class="edit-grid">
      <div class="panel">
        <div class="field"><label for="f-title">শিরোনাম</label><input type="text" id="f-title" class="title-in" maxlength="200" value="${esc(a.title)}" placeholder="সংবাদের শিরোনাম"></div>
        <div class="field"><label for="f-sum">সারসংক্ষেপ (হোমপেজ ও শেয়ারে দেখাবে)</label><textarea id="f-sum" maxlength="400">${esc(a.summary)}</textarea></div>
        <div class="field"><span>বিস্তারিত</span>
          <div class="toolbar-ed" role="toolbar" aria-label="লেখার টুল">
            <button type="button" data-cmd="bold" title="গাঢ়">B</button><button type="button" data-cmd="italic" title="বাঁকা"><i>I</i></button>
            <button type="button" data-block="h2" title="বড় উপশিরোনাম">H2</button><button type="button" data-block="h3" title="ছোট উপশিরোনাম">H3</button>
            <button type="button" data-block="blockquote" title="উদ্ধৃতি">“ ”</button><button type="button" data-block="p" title="সাধারণ অনুচ্ছেদ">¶</button>
            <button type="button" data-cmd="insertUnorderedList" title="তালিকা">• তালিকা</button><button type="button" data-cmd="insertOrderedList" title="ক্রমিক তালিকা">১. তালিকা</button>
            <button type="button" id="b-link" title="লিংক">লিংক</button><button type="button" id="b-img" title="ছবি যোগ করুন">ছবি</button><button type="button" data-cmd="removeFormat" title="ফরম্যাট মুছুন">মুছুন</button>
            <input type="file" id="f-inline" accept="image/*" hidden></div>
          <div class="editor" id="f-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="সংবাদের বিস্তারিত">${P.sanitize(a.body)}</div>
        </div>
      </div>
      <div>
        <div class="panel">
          <div class="field"><label for="f-cat">ক্যাটাগরি</label><select id="f-cat">${catOpts(a.category)}</select></div>
          <div class="field"><label for="f-author">লেখক / সূত্র</label><input type="text" id="f-author" value="${esc(a.author)}"></div>
          <div class="field"><label for="f-date">প্রকাশের সময়</label><input type="datetime-local" id="f-date" value="${toLocalInput(a.published_at)}"></div>
          <div class="field checks"><label><input type="checkbox" id="f-feat" ${a.is_featured ? 'checked' : ''}> প্রধান খবর (হোমপেজের লিড)</label><label><input type="checkbox" id="f-brk" ${a.is_breaking ? 'checked' : ''}> ব্রেকিং টিকারে দেখান</label></div>
        </div>
        <div class="panel">
          <div class="field"><span>প্রধান ছবি</span>
            <img class="preview" id="f-prev" alt="" ${a.image_url ? `src="${esc(imgSrc(a.image_url))}"` : 'hidden'}>
            <input type="file" id="f-file" accept="image/*">
            <input type="text" id="f-imgurl" placeholder="অথবা ছবির লিংক বসান" value="${esc(a.image_url || '')}"></div>
          <div class="field"><label for="f-cap">ছবির ক্যাপশন</label><input type="text" id="f-cap" value="${esc(a.image_caption)}"></div>
        </div>
        <div class="form-actions">
          <button class="btn primary" id="b-pub">${a.status === 'published' ? 'হালনাগাদ করুন' : 'প্রকাশ করুন'}</button>
          <button class="btn" id="b-draft">খসড়া সংরক্ষণ</button>
          <a class="btn" href="#list">বাতিল</a>
        </div>
      </div>
    </div>`;

    const body = $('#f-body', box);
    // toolbar
    $('.toolbar-ed', box).addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    $('.toolbar-ed', box).addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; body.focus();
      if (b.dataset.cmd) document.execCommand(b.dataset.cmd, false, null);
      if (b.dataset.block) document.execCommand('formatBlock', false, b.dataset.block);
    });
    $('#b-link', box).addEventListener('click', () => {
      const u = prompt('লিংক (https://… ) লিখুন'); if (!u) return;
      body.focus(); document.execCommand('createLink', false, /^(https?:|mailto:|\/)/i.test(u) ? u : 'https://' + u);
    });
    $('#b-img', box).addEventListener('click', () => $('#f-inline', box).click());
    $('#f-inline', box).addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { toast('ছবি আপলোড হচ্ছে…'); const url = await P.uploadImage(f); body.focus(); document.execCommand('insertImage', false, url); toast('ছবি যোগ হয়েছে', 'ok'); }
      catch (x) { toast(x.message, 'bad'); }
      e.target.value = '';
    });
    body.addEventListener('paste', (e) => { // paste as plain paragraphs: keeps formatting clean
      e.preventDefault();
      const t = (e.clipboardData || window.clipboardData).getData('text/plain');
      const html = t.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
      document.execCommand('insertHTML', false, html);
    });
    // featured image
    const prev = $('#f-prev', box), url = $('#f-imgurl', box);
    const show = (u) => { if (u) { prev.src = imgSrc(u); prev.hidden = false; } else prev.hidden = true; };
    url.addEventListener('change', () => show(url.value.trim()));
    $('#f-file', box).addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { toast('ছবি আপলোড হচ্ছে…'); const u = await P.uploadImage(f); url.value = u; show(u); toast('ছবি যোগ হয়েছে', 'ok'); }
      catch (x) { toast(x.message, 'bad'); }
    });

    async function save(status) {
      const btns = $$('.form-actions .btn', box); btns.forEach((b) => (b.disabled = true));
      try {
        const saved = await P.saveArticle({
          id: a.id, title: $('#f-title', box).value, summary: $('#f-sum', box).value, body: body.innerHTML,
          image_url: url.value.trim(), image_caption: $('#f-cap', box).value, category: $('#f-cat', box).value,
          author: $('#f-author', box).value, status, is_featured: $('#f-feat', box).checked, is_breaking: $('#f-brk', box).checked,
          published_at: $('#f-date', box).value ? new Date($('#f-date', box).value).toISOString() : new Date().toISOString()
        });
        toast(status === 'published' ? 'প্রকাশ করা হয়েছে' : 'খসড়া সংরক্ষিত হয়েছে', 'ok');
        a = saved; location.hash = 'edit/' + encodeURIComponent(saved.id);
      } catch (x) { toast(x.message, 'bad'); }
      btns.forEach((b) => (b.disabled = false));
    }
    $('#b-pub', box).addEventListener('click', () => save('published'));
    $('#b-draft', box).addEventListener('click', () => save('draft'));
  }

  /* ---------- categories ---------- */
  async function catsView() {
    const box = $('#v-cats');
    try { cats = await P.getCategories(true); } catch (e) { /* keep old */ }
    box.innerHTML = `<h2>ক্যাটাগরি</h2><div class="panel">
      <form class="cat-add" id="catForm"><input id="c-name" placeholder="নাম (যেমন: নোটিশ)" required><input id="c-slug" placeholder="স্লাগ (ইংরেজিতে, যেমন: notice)" required pattern="[a-z0-9\\-]+"><input id="c-sort" type="number" placeholder="ক্রম" value="${cats.length}"><button class="btn primary" type="submit">যোগ করুন</button></form>
      <table class="tbl"><thead><tr><th>ক্রম</th><th>নাম</th><th>স্লাগ</th><th></th></tr></thead><tbody>${cats.map((c) => `<tr data-slug="${esc(c.slug)}"><td>${bn(c.sort)}</td><td>${esc(c.name)}</td><td><code>${esc(c.slug)}</code></td><td class="acts"><button class="btn small" data-act="rename">নাম বদলান</button><button class="btn small danger" data-act="del">মুছুন</button></td></tr>`).join('')}</tbody></table>
      <p class="empty" style="text-align:left;padding:10px 0 0">ক্যাটাগরি মুছলে তার সংবাদগুলো মুছবে না, শুধু ক্যাটাগরিবিহীন হবে। “নোটিশ” ও “স্মৃতির পাতা” হোমপেজের ডান পাশে আলাদা বক্সে দেখায়, তাই এদের স্লাগ বদলাবেন না।</p></div>`;
    $('#catForm', box).addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await P.saveCategory({ slug: $('#c-slug', box).value, name: $('#c-name', box).value, sort: $('#c-sort', box).value }); toast('ক্যাটাগরি যোগ হয়েছে', 'ok'); catsView(); }
      catch (x) { toast(x.message, 'bad'); }
    });
    box.querySelector('tbody').addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const tr = b.closest('tr'), slug = tr.dataset.slug, c = cats.find((x) => x.slug === slug);
      try {
        if (b.dataset.act === 'rename') { const n = prompt('নতুন নাম', c.name); if (!n) return; await P.saveCategory({ slug, name: n, sort: c.sort }); toast('নাম বদলানো হয়েছে', 'ok'); }
        else { if (!confirm(`“${c.name}” ক্যাটাগরি মুছবেন?`)) return; await P.deleteCategory(slug); toast('মুছে ফেলা হয়েছে', 'ok'); }
        catsView();
      } catch (x) { toast(x.message, 'bad'); }
    });
  }

  boot();
})();
