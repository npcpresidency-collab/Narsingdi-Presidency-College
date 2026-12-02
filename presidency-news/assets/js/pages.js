/* Presidency News — public pages */
(function () {
  'use strict';
  const { esc, bn, fmtDate, fmtFull, ago, sanitize, C } = window.PN;
  const $ = (s, r) => (r || document).querySelector(s);
  const params = new URLSearchParams(location.search);
  const aUrl = (id) => 'article.html?id=' + encodeURIComponent(id);
  const cUrl = (s) => 'category.html?c=' + encodeURIComponent(s);
  const app = () => $('#app');

  const media = (a, cls) => a.image_url
    ? `<img class="${cls || ''}" src="${esc(a.image_url)}" alt="${esc(a.image_caption || a.title)}" loading="lazy" decoding="async">`
    : `<span class="noimg ${cls || ''}"><img src="assets/img/logo.png" alt=""></span>`;
  const tag = (a) => { const n = window.PN.catName(a.category); return n ? `<a class="tag" href="${cUrl(a.category)}">${esc(n)}</a>` : ''; };
  const when = (a) => `<time datetime="${esc(a.published_at)}">${ago(a.published_at)}</time>`;

  const lead = (a) => `<article class="lead">
      <a class="lead-media" href="${aUrl(a.id)}" tabindex="-1" aria-hidden="true">${media(a)}</a>
      <div class="lead-card">${tag(a)}<h2><a href="${aUrl(a.id)}">${esc(a.title)}</a></h2>${a.summary ? `<p>${esc(a.summary)}</p>` : ''}${when(a)}</div></article>`;
  const feature = (a) => `<article class="feature"><a class="feature-media" href="${aUrl(a.id)}" tabindex="-1" aria-hidden="true">${media(a)}</a><h3><a href="${aUrl(a.id)}">${esc(a.title)}</a></h3>${when(a)}</article>`;
  const row = (a) => `<article class="row"><div><h4><a href="${aUrl(a.id)}">${esc(a.title)}</a></h4>${when(a)}</div><a class="row-thumb" href="${aUrl(a.id)}" tabindex="-1" aria-hidden="true">${media(a)}</a></article>`;
  const card = (a) => `<article class="card"><a class="card-media" href="${aUrl(a.id)}" tabindex="-1" aria-hidden="true">${media(a)}</a>${tag(a)}<h3><a href="${aUrl(a.id)}">${esc(a.title)}</a></h3>${a.summary ? `<p>${esc(a.summary)}</p>` : ''}${when(a)}</article>`;
  const plain = (a) => `<li><a href="${aUrl(a.id)}">${esc(a.title)}</a><time datetime="${esc(a.published_at)}">${fmtDate(a.published_at)}</time></li>`;
  const sectionHead = (name, slug) => `<div class="sec-head"><h2>${slug ? `<a href="${cUrl(slug)}">${esc(name)}</a>` : esc(name)}</h2>${slug ? `<a class="more" href="${cUrl(slug)}">সব দেখুন</a>` : ''}</div>`;
  const empty = (msg) => `<div class="empty"><img src="assets/img/logo.png" alt="" width="56" height="78"><p>${esc(msg)}</p></div>`;
  const failed = (e) => `<div class="empty"><p>সংবাদ লোড করা যায়নি।</p><small>${esc(e && e.message ? e.message : e)}</small></div>`;

  /* ---------- home ---------- */
  async function home() {
    const root = app();
    root.innerHTML = '<p class="loading">লোড হচ্ছে…</p>';
    try {
      const [latest, popular, feat] = await Promise.all([
        window.PN.listArticles({ limit: 30 }),
        window.PN.listArticles({ limit: 6, sort: 'views' }),
        window.PN.listArticles({ limit: 1, featured: true })
      ]);
      const rows = latest.rows;
      if (!rows.length) { root.innerHTML = empty('এখনও কোনো সংবাদ প্রকাশিত হয়নি। অ্যাডমিন প্যানেল থেকে প্রথম সংবাদ প্রকাশ করুন।'); return; }
      const lead_ = feat.rows[0] || rows[0];
      const rest = rows.filter((a) => a.id !== lead_.id);
      const withImg = rest.find((x) => x.image_url);
      const mid = withImg ? [withImg].concat(rest.filter((x) => x !== withImg)).slice(0, 4) : rest.slice(0, 4);
      const tabLatest = rest.slice(0, 8);
      const F = C.FOUNDER;

      const cats = await window.PN.getCategories();
      const want = ['college-news', 'education', 'culture', 'sports', 'campus', 'achievement'].filter((s) => cats.some((c) => c.slug === s));
      const blocks = (await Promise.all(want.map((s) => window.PN.listArticles({ category: s, limit: 4 }).then((r) => ({ s, rows: r.rows }))))).filter((b) => b.rows.length).slice(0, 3);
      const notices = await window.PN.listArticles({ category: 'notice', limit: 6 });
      const memories = await window.PN.listArticles({ category: 'memories', limit: 3 });

      root.innerHTML = `
      <section class="top-grid" aria-label="প্রধান খবর">
        <div class="lead-col">${lead(lead_)}</div>
        <div class="mid-col">${mid[0] ? feature(mid[0]) : ''}${mid.slice(1).map(row).join('')}</div>
        <aside class="side-col tabs" aria-label="সর্বশেষ ও পঠিত">
          <div class="tab-bar" role="tablist"><button role="tab" aria-selected="true" data-tab="latest">সর্বশেষ</button><button role="tab" aria-selected="false" data-tab="popular">পঠিত</button></div>
          <ol class="tab-list" id="tab-latest">${tabLatest.map((a) => `<li><a href="${aUrl(a.id)}">${esc(a.title)}</a><time>${ago(a.published_at)}</time></li>`).join('')}</ol>
          <ol class="tab-list ranked" id="tab-popular" hidden>${popular.rows.map((a) => `<li><a href="${aUrl(a.id)}">${esc(a.title)}</a><time>${bn(a.views)} বার পঠিত</time></li>`).join('')}</ol>
        </aside>
      </section>

      <section class="founder-band" id="founder-band" aria-labelledby="fb-h">
        <div class="fb-portrait"><img src="${esc(F.image)}" alt="${esc(F.name)}" width="300" height="380" loading="lazy"></div>
        <div class="fb-text">
          <p class="fb-role">${esc(F.tagline)}</p>
          <h2 id="fb-h">${esc(F.name)}</h2>
          <p>${esc(F.blurb)}</p>
          <a class="btn-light" href="about.html#founder">প্রতিষ্ঠাতার পরিচয়</a>
        </div>
        <div class="fb-logo"><img src="assets/img/logo.png" alt="${esc(C.COLLEGE_NAME)} এর লোগো" width="150" height="207" loading="lazy"><span>স্থাপিত ${esc(C.ESTABLISHED)}</span></div>
      </section>

      ${blocks.length ? `<section class="blocks">${blocks.map((b) => `<div class="block">${sectionHead(window.PN.catName(b.s), b.s)}${feature(b.rows[0])}${b.rows.slice(1).map(row).join('')}</div>`).join('')}</section>` : ''}

      <section class="bottom-grid">
        <div class="all-col">
          ${sectionHead('সব খবর')}
          <div class="card-grid two" id="all-grid"></div>
          <div class="more-wrap"><button class="btn" id="more" hidden>আরও খবর দেখুন</button></div>
        </div>
        <aside class="aside-col">
          <div class="panel">${sectionHead('নোটিশ বোর্ড', 'notice')}${notices.rows.length ? `<ul class="plain">${notices.rows.map(plain).join('')}</ul>` : '<p class="muted">কোনো নোটিশ নেই।</p>'}</div>
          ${memories.rows.length ? `<div class="panel">${sectionHead('স্মৃতির পাতা', 'memories')}${memories.rows.map(row).join('')}</div>` : ''}
          <div class="panel principal"><img src="${esc(C.PRINCIPAL.image)}" alt="${esc(C.PRINCIPAL.name)}" width="88" height="111" loading="lazy"><div><small>${esc(C.PRINCIPAL.title)}</small><strong>${esc(C.PRINCIPAL.name)}</strong><a href="about.html#principal">পরিচিতি</a></div></div>
        </aside>
      </section>`;

      $('.tab-bar', root).addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        root.querySelectorAll('.tab-bar button').forEach((x) => x.setAttribute('aria-selected', x === b ? 'true' : 'false'));
        $('#tab-latest').hidden = b.dataset.tab !== 'latest'; $('#tab-popular').hidden = b.dataset.tab !== 'popular';
      });
      pager($('#all-grid'), $('#more'), { exclude: null }, 8, card);
    } catch (e) { root.innerHTML = failed(e); }
  }

  /* generic "load more" grid */
  async function pager(grid, btn, opts, size, tpl) {
    let offset = 0, total = 0;
    async function load() {
      btn.disabled = true;
      try {
        const r = await window.PN.listArticles(Object.assign({}, opts, { limit: size, offset }));
        total = r.total; offset += r.rows.length;
        grid.insertAdjacentHTML('beforeend', r.rows.map(tpl).join(''));
        if (!offset) grid.innerHTML = empty('এখানে এখনও কোনো সংবাদ নেই।');
      } catch (e) { grid.insertAdjacentHTML('beforeend', failed(e)); }
      btn.disabled = false; btn.hidden = offset >= total;
    }
    btn.addEventListener('click', load);
    await load();
  }

  /* ---------- category ---------- */
  async function category() {
    const slug = params.get('c') || '';
    const cats = await window.PN.getCategories().catch(() => []);
    const c = cats.find((x) => x.slug === slug);
    document.title = (c ? c.name : 'বিভাগ') + ' | ' + C.SITE_NAME_BN;
    app().innerHTML = `${sectionHead(c ? c.name : 'বিভাগ পাওয়া যায়নি')}<div class="card-grid three" id="grid"></div><div class="more-wrap"><button class="btn" id="more" hidden>আরও খবর দেখুন</button></div>`;
    if (!c) { $('#grid').innerHTML = empty('এই বিভাগটি পাওয়া যায়নি। উপরের মেনু থেকে অন্য বিভাগ বেছে নিন।'); return; }
    pager($('#grid'), $('#more'), { category: slug }, 12, card);
  }

  /* ---------- search ---------- */
  async function search() {
    const q = (params.get('q') || '').trim();
    document.title = (q ? `“${q}” — ` : '') + 'খোঁজ | ' + C.SITE_NAME_BN;
    app().innerHTML = `${sectionHead(q ? `“${esc(q)}” এর ফলাফল` : 'খোঁজ')}<form class="search big" action="search.html" role="search"><input type="search" name="q" value="${esc(q)}" placeholder="শিরোনাম বা বিষয় লিখুন" aria-label="সংবাদ খুঁজুন"><button class="btn" type="submit">খুঁজুন</button></form><div class="card-grid three" id="grid"></div><div class="more-wrap"><button class="btn" id="more" hidden>আরও দেখুন</button></div>`;
    if (!q) { $('#grid').innerHTML = empty('কী খুঁজতে চান লিখুন।'); return; }
    pager($('#grid'), $('#more'), { q }, 12, card);
  }

  /* ---------- article ---------- */
  function setMeta(name, val, prop) {
    const sel = prop ? `meta[property="${name}"]` : `meta[name="${name}"]`;
    let m = $(sel); if (!m) { m = document.createElement('meta'); m.setAttribute(prop ? 'property' : 'name', name); document.head.appendChild(m); }
    m.setAttribute('content', val);
  }
  async function article() {
    const id = params.get('id');
    const root = app();
    root.innerHTML = '<p class="loading">লোড হচ্ছে…</p>';
    try {
      const a = id ? await window.PN.getArticle(id) : null;
      if (!a || a.status !== 'published') { root.innerHTML = empty('সংবাদটি খুঁজে পাওয়া যায়নি। এটি সরানো হয়ে থাকতে পারে।') + '<p class="center"><a class="btn" href="index.html">প্রথম পাতায় ফিরুন</a></p>'; return; }
      document.title = a.title + ' | ' + C.SITE_NAME_BN;
      setMeta('description', a.summary || a.title);
      setMeta('og:title', a.title, true); setMeta('og:description', a.summary || '', true); setMeta('og:type', 'article', true);
      if (a.image_url) setMeta('og:image', new URL(a.image_url, location.href).href, true);
      const catN = window.PN.catName(a.category);
      const url = location.href;
      const [rel, latest] = await Promise.all([
        a.category ? window.PN.listArticles({ category: a.category, exclude: a.id, limit: 4 }) : Promise.resolve({ rows: [] }),
        window.PN.listArticles({ exclude: a.id, limit: 6 })
      ]);
      root.innerHTML = `
      <div class="article-grid">
        <article class="article">
          <nav class="crumbs" aria-label="পথ"><a href="index.html">প্রথম পাতা</a>${catN ? `<span aria-hidden="true">›</span><a href="${cUrl(a.category)}">${esc(catN)}</a>` : ''}</nav>
          <h1>${esc(a.title)}</h1>
          ${a.summary ? `<p class="standfirst">${esc(a.summary)}</p>` : ''}
          <div class="byline"><span><strong>${esc(a.author)}</strong></span><time datetime="${esc(a.published_at)}">প্রকাশ: ${fmtFull(a.published_at)}</time>${a.updated_at && new Date(a.updated_at) - new Date(a.published_at) > 3600e3 ? `<span>আপডেট: ${fmtFull(a.updated_at)}</span>` : ''}</div>
          ${a.image_url ? `<figure class="hero-fig"><img src="${esc(a.image_url)}" alt="${esc(a.image_caption || a.title)}">${a.image_caption ? `<figcaption>${esc(a.image_caption)}</figcaption>` : ''}</figure>` : ''}
          <div class="share"><span>শেয়ার</span>
            <a target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}">ফেসবুক</a>
            <a target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(a.title + ' ' + url)}">হোয়াটসঅ্যাপ</a>
            <button type="button" id="copy">লিংক কপি</button></div>
          <div class="body">${sanitize(a.body)}</div>
          ${rel.rows.length ? `<section class="related">${sectionHead('এই বিভাগের আরও খবর')}<div class="card-grid two">${rel.rows.map(card).join('')}</div></section>` : ''}
        </article>
        <aside class="aside-col">
          <div class="panel">${sectionHead('সর্বশেষ')}${latest.rows.map(row).join('')}</div>
          <div class="panel founder-card"><img src="${esc(C.FOUNDER.image)}" alt="${esc(C.FOUNDER.name)}" width="110" height="139" loading="lazy"><div><small>${esc(C.FOUNDER.title)}</small><strong>${esc(C.FOUNDER.name)}</strong><a href="about.html#founder">পরিচিতি</a></div></div>
        </aside>
      </div>`;
      $('#copy').addEventListener('click', async (e) => {
        try { await navigator.clipboard.writeText(url); e.target.textContent = 'কপি হয়েছে'; } catch (x) { e.target.textContent = 'কপি করা যায়নি'; }
        setTimeout(() => (e.target.textContent = 'লিংক কপি'), 2000);
      });
      window.PN.countView(a.id);
    } catch (e) { root.innerHTML = failed(e); }
  }

  /* ---------- about ---------- */
  function about() {
    const F = C.FOUNDER, P = C.PRINCIPAL, K = C.CONTACT;
    document.title = 'কলেজ পরিচিতি | ' + C.SITE_NAME_BN;
    app().innerHTML = `
    <section class="about-hero"><img src="assets/img/logo.png" alt="${esc(C.COLLEGE_NAME)} এর লোগো" width="170" height="235">
      <div><h1>${esc(C.COLLEGE_NAME)}</h1><p>স্থাপিত: ${esc(C.ESTABLISHED)} খ্রি.</p><p>“Read in the Name of thy Creator” — এই বাণী বুকে নিয়ে ${esc(C.ESTABLISHED)} সালে যাত্রা শুরু করে প্রতিষ্ঠানটি। ${esc(C.SITE_NAME_BN)} কলেজের খবর, নোটিশ ও অর্জন সবার কাছে পৌঁছে দেয়।</p></div></section>
    <section class="about-person" id="founder"><div class="ap-photo"><img src="${esc(F.image)}" alt="${esc(F.name)}" width="300" height="380"></div>
      <div><p class="fb-role">${esc(F.tagline)}</p><h2>${esc(F.name)}</h2><p>${esc(F.blurb)}</p></div></section>
    <section class="about-person alt" id="principal"><div class="ap-photo"><img src="${esc(P.image)}" alt="${esc(P.name)}" width="300" height="380"></div>
      <div><p class="fb-role">${esc(P.title)}</p><h2>${esc(P.name)}</h2><p>অধ্যক্ষ ${esc(P.name)}-এর নেতৃত্বে কলেজ এগিয়ে চলছে।</p></div></section>
    <section class="about-contact" id="contact"><h2>যোগাযোগ</h2><ul>
      ${K.address ? `<li><strong>ঠিকানা</strong>${esc(K.address)}</li>` : ''}${K.phone ? `<li><strong>ফোন</strong><a href="tel:${esc(K.phone)}">${esc(K.phone)}</a></li>` : ''}${K.email ? `<li><strong>ইমেইল</strong><a href="mailto:${esc(K.email)}">${esc(K.email)}</a></li>` : ''}${K.facebook ? `<li><strong>ফেসবুক</strong><a href="${esc(K.facebook)}" target="_blank" rel="noopener">${esc(K.facebook)}</a></li>` : ''}</ul></section>`;
  }

  function notfound() {
    document.title = 'পাতাটি পাওয়া যায়নি | ' + C.SITE_NAME_BN;
    app().innerHTML = empty('আপনি যে পাতাটি খুঁজছেন সেটি পাওয়া যায়নি।') + '<p class="center"><a class="btn" href="index.html">প্রথম পাতায় ফিরুন</a></p>';
  }

  /* ---------- boot ---------- */
  const page = document.body.dataset.page;
  const active = page === 'category' ? params.get('c') : '';
  window.PN.mountLayout(active).then(() => {
    ({ home, category, search, article, about, notfound }[page] || (() => {}))();
  });
})();
