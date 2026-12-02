/* Presidency News — shared core: data layer (Supabase or demo), helpers, layout */
(function () {
  'use strict';
  const C = window.PN_CONFIG || {};
  const LIVE = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase);
  const sb = LIVE ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;

  /* ---------- formatting ---------- */
  const BN = '০১২৩৪৫৬৭৮৯';
  const bn = (n) => String(n).replace(/\d/g, (d) => BN[+d]);
  const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (d) => { d = new Date(d); return `${bn(d.getDate())} ${MONTHS[d.getMonth()]} ${bn(d.getFullYear())}`; };
  const fmtTime = (d) => { d = new Date(d); let h = d.getHours(); const m = d.getMinutes(); const ap = h >= 12 ? 'অপরাহ্ন' : 'পূর্বাহ্ন'; h = h % 12 || 12; return `${bn(h)}:${bn(String(m).padStart(2, '0'))} ${ap}`; };
  const fmtFull = (d) => `${fmtDate(d)}, ${fmtTime(d)}`;
  const today = () => { const d = new Date(); return `${DAYS[d.getDay()]}, ${fmtDate(d)}`; };
  function ago(d) {
    const s = (Date.now() - new Date(d).getTime()) / 1000;
    if (s < 60) return 'এইমাত্র';
    if (s < 3600) return `${bn(Math.floor(s / 60))} মিনিট আগে`;
    if (s < 86400) return `${bn(Math.floor(s / 3600))} ঘণ্টা আগে`;
    if (s < 86400 * 7) return `${bn(Math.floor(s / 86400))} দিন আগে`;
    return fmtDate(d);
  }

  /* ---------- HTML sanitiser for article bodies ---------- */
  const ALLOWED = { P: [], BR: [], STRONG: [], B: [], EM: [], I: [], U: [], H2: [], H3: [], H4: [], UL: [], OL: [], LI: [], BLOCKQUOTE: [], HR: [], FIGURE: [], FIGCAPTION: [], A: ['href', 'target', 'rel'], IMG: ['src', 'alt'] };
  const safeUrl = (u, img) => /^(https?:|mailto:|\/|\.\/|\.\.\/|#)/i.test(u) || /^[\w\-./]+$/.test(u) || (img && /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(u));
  function sanitize(html) {
    const doc = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
    (function clean(node) {
      Array.from(node.childNodes).forEach((ch) => {
        if (ch.nodeType === 3) return;
        if (ch.nodeType !== 1) { ch.remove(); return; }
        const rules = ALLOWED[ch.tagName];
        if (!rules) {
          if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'TEXTAREA', 'SELECT', 'LINK', 'META'].includes(ch.tagName)) { ch.remove(); return; }
          clean(ch);
          while (ch.firstChild) node.insertBefore(ch.firstChild, ch);
          ch.remove();
          return;
        }
        Array.from(ch.attributes).forEach((a) => {
          if (!rules.includes(a.name)) { ch.removeAttribute(a.name); return; }
          if ((a.name === 'href' && !safeUrl(a.value, false)) || (a.name === 'src' && !safeUrl(a.value, true))) ch.removeAttribute(a.name);
        });
        if (ch.tagName === 'A') { ch.setAttribute('rel', 'noopener noreferrer'); if (ch.getAttribute('target')) ch.setAttribute('target', '_blank'); }
        if (ch.tagName === 'IMG' && !ch.getAttribute('src')) { ch.remove(); return; }
        clean(ch);
      });
    })(doc.body);
    return doc.body.innerHTML;
  }

  /* ---------- demo store (browser only) ---------- */
  const DKEY = 'pn_demo_v1';
  let memStore = null;
  function dload() {
    if (memStore) return memStore;
    try { const raw = localStorage.getItem(DKEY); if (raw) { memStore = JSON.parse(raw); return memStore; } } catch (e) { /* ignore */ }
    memStore = JSON.parse(JSON.stringify(window.PN_SEED || { categories: [], articles: [] }));
    return memStore;
  }
  function dsave() { try { localStorage.setItem(DKEY, JSON.stringify(memStore)); } catch (e) { throw new Error('ব্রাউজারে জায়গা শেষ — ছোট ছবি ব্যবহার করুন'); } }
  const uid = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- categories ---------- */
  let catCache = null;
  async function getCategories(force) {
    if (catCache && !force) return catCache;
    if (LIVE) {
      const { data, error } = await sb.from('categories').select('slug,name,sort').order('sort');
      if (error) throw error;
      catCache = data || [];
    } else {
      catCache = dload().categories.slice().sort((a, b) => a.sort - b.sort);
    }
    return catCache;
  }
  const catName = (slug) => { const c = (catCache || []).find((x) => x.slug === slug); return c ? c.name : ''; };

  /* ---------- articles ---------- */
  const LIST_COLS = 'id,title,summary,image_url,image_caption,category,author,status,is_featured,is_breaking,views,published_at,updated_at';
  async function listArticles(o) {
    o = o || {};
    const limit = o.limit || 12, offset = o.offset || 0;
    if (LIVE) {
      let q = sb.from('articles').select(LIST_COLS, { count: 'exact' });
      if (o.status !== 'all') q = q.eq('status', 'published').lte('published_at', new Date().toISOString());
      else if (o.statusIs) q = q.eq('status', o.statusIs);
      if (o.category) q = q.eq('category', o.category);
      if (o.featured) q = q.eq('is_featured', true);
      if (o.breaking) q = q.eq('is_breaking', true);
      if (o.exclude) q = q.neq('id', o.exclude);
      if (o.q) { const t = o.q.replace(/[%,()*\\]/g, ' ').trim(); if (t) q = q.or(`title.ilike.%${t}%,summary.ilike.%${t}%`); }
      q = o.sort === 'views' ? q.order('views', { ascending: false }) : q.order('published_at', { ascending: false });
      const { data, error, count } = await q.range(offset, offset + limit - 1);
      if (error) throw error;
      return { rows: data || [], total: count || 0 };
    }
    let rows = dload().articles.slice();
    if (o.status !== 'all') rows = rows.filter((a) => a.status === 'published' && new Date(a.published_at) <= new Date());
    else if (o.statusIs) rows = rows.filter((a) => a.status === o.statusIs);
    if (o.category) rows = rows.filter((a) => a.category === o.category);
    if (o.featured) rows = rows.filter((a) => a.is_featured);
    if (o.breaking) rows = rows.filter((a) => a.is_breaking);
    if (o.exclude) rows = rows.filter((a) => a.id !== o.exclude);
    if (o.q) { const t = o.q.toLowerCase(); rows = rows.filter((a) => (a.title + ' ' + a.summary).toLowerCase().includes(t)); }
    rows.sort(o.sort === 'views' ? (a, b) => b.views - a.views : (a, b) => new Date(b.published_at) - new Date(a.published_at));
    return { rows: rows.slice(offset, offset + limit).map(({ body, ...r }) => r), total: rows.length };
  }
  async function getArticle(id) {
    if (LIVE) {
      const { data, error } = await sb.from('articles').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data;
    }
    const a = dload().articles.find((x) => x.id === id);
    return a ? JSON.parse(JSON.stringify(a)) : null;
  }
  async function countView(id) {
    try {
      const k = 'pn_seen_' + id;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
      if (LIVE) await sb.rpc('increment_views', { p_id: id });
      else { const a = dload().articles.find((x) => x.id === id); if (a) { a.views++; dsave(); } }
    } catch (e) { /* views are best-effort */ }
  }

  /* ---------- admin operations ---------- */
  const DEMO_SESSION = 'pn_demo_admin';
  async function signIn(email, password) {
    if (LIVE) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error('ইমেইল বা পাসওয়ার্ড ঠিক নয়');
      if (!(await isAdmin())) { await sb.auth.signOut(); throw new Error('এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই'); }
      return true;
    }
    if (password !== C.DEMO_ADMIN_PASSWORD) throw new Error('পাসওয়ার্ড ঠিক নয়');
    sessionStorage.setItem(DEMO_SESSION, '1');
    return true;
  }
  async function isAdmin() {
    if (!LIVE) return sessionStorage.getItem(DEMO_SESSION) === '1';
    const { data: s } = await sb.auth.getSession();
    if (!s.session) return false;
    const { data, error } = await sb.from('admins').select('email').limit(1);
    return !error && !!(data && data.length);
  }
  async function adminEmail() {
    if (!LIVE) return 'demo@local';
    const { data } = await sb.auth.getSession();
    return data.session ? data.session.user.email : '';
  }
  async function signOut() { if (LIVE) await sb.auth.signOut(); sessionStorage.removeItem(DEMO_SESSION); }

  async function saveArticle(a) {
    const row = {
      title: a.title.trim(), summary: (a.summary || '').trim(), body: sanitize(a.body || ''),
      image_url: a.image_url || null, image_caption: (a.image_caption || '').trim(),
      category: a.category || null, author: (a.author || 'নিউজ ডেস্ক').trim(),
      status: a.status === 'published' ? 'published' : 'draft',
      is_featured: !!a.is_featured, is_breaking: !!a.is_breaking,
      published_at: a.published_at || new Date().toISOString()
    };
    if (!row.title) throw new Error('শিরোনাম লিখুন');
    if (LIVE) {
      const q = a.id ? sb.from('articles').update(row).eq('id', a.id) : sb.from('articles').insert(row);
      const { data, error } = await q.select().single();
      if (error) throw new Error(error.message);
      return data;
    }
    const st = dload();
    if (a.id) {
      const i = st.articles.findIndex((x) => x.id === a.id);
      if (i < 0) throw new Error('সংবাদ পাওয়া যায়নি');
      st.articles[i] = Object.assign({}, st.articles[i], row, { updated_at: new Date().toISOString() });
      dsave(); return st.articles[i];
    }
    const n = Object.assign({ id: uid(), views: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, row);
    st.articles.unshift(n); dsave(); return n;
  }
  async function deleteArticle(id) {
    if (LIVE) { const { error } = await sb.from('articles').delete().eq('id', id); if (error) throw new Error(error.message); return; }
    const st = dload(); st.articles = st.articles.filter((x) => x.id !== id); dsave();
  }
  async function setStatus(id, status) {
    if (LIVE) { const { error } = await sb.from('articles').update({ status }).eq('id', id); if (error) throw new Error(error.message); return; }
    const a = dload().articles.find((x) => x.id === id); if (a) { a.status = status; dsave(); }
  }
  async function saveCategory(c) {
    const row = { slug: c.slug.trim().toLowerCase(), name: c.name.trim(), sort: +c.sort || 0 };
    if (!/^[a-z0-9-]+$/.test(row.slug)) throw new Error('স্লাগে শুধু ইংরেজি ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন ব্যবহার করুন');
    if (!row.name) throw new Error('ক্যাটাগরির নাম লিখুন');
    if (LIVE) { const { error } = await sb.from('categories').upsert(row); if (error) throw new Error(error.message); }
    else { const st = dload(); const i = st.categories.findIndex((x) => x.slug === row.slug); if (i >= 0) st.categories[i] = row; else st.categories.push(row); dsave(); }
    catCache = null;
  }
  async function deleteCategory(slug) {
    if (LIVE) { const { error } = await sb.from('categories').delete().eq('slug', slug); if (error) throw new Error(error.message); }
    else { const st = dload(); st.categories = st.categories.filter((x) => x.slug !== slug); st.articles.forEach((a) => { if (a.category === slug) a.category = null; }); dsave(); }
    catCache = null;
  }

  /* resize in the browser first: faster uploads, smaller storage */
  function resizeImage(file, max, quality) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('শুধু ছবি আপলোড করা যাবে'));
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * r); cv.height = Math.round(img.height * r);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob((b) => (b ? resolve(b) : reject(new Error('ছবি প্রক্রিয়া করা যায়নি'))), 'image/jpeg', quality);
      };
      img.onerror = () => reject(new Error('ছবি পড়া যায়নি'));
      img.src = url;
    });
  }
  const blobToDataUrl = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  async function uploadImage(file) {
    if (LIVE) {
      const blob = await resizeImage(file, 1600, 0.85);
      const path = `articles/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
      const { error } = await sb.storage.from(C.STORAGE_BUCKET || 'news-images').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (error) throw new Error('আপলোড ব্যর্থ: ' + error.message);
      return sb.storage.from(C.STORAGE_BUCKET || 'news-images').getPublicUrl(path).data.publicUrl;
    }
    return blobToDataUrl(await resizeImage(file, 1000, 0.72)); // demo: keep it small for localStorage
  }
  function resetDemo() { localStorage.removeItem(DKEY); memStore = null; }

  /* ---------- layout (public pages) ---------- */
  const icon = {
    search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    fb: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 22v-8h2.7l.5-3.2h-3.2V8.7c0-.9.4-1.7 1.8-1.7h1.5V4.2S15.5 4 14.3 4C11.8 4 10.2 5.5 10.2 8.1v2.7H7.5V14h2.7v8z"/></svg>',
    yt: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3z"/></svg>'
  };
  async function mountLayout(activeSlug) {
    let cats = [];
    try { cats = await getCategories(); } catch (e) { /* header still renders */ }
    const F = C.FOUNDER || {}, K = C.CONTACT || {};
    const nav = cats.map((c) => `<a href="category.html?c=${encodeURIComponent(c.slug)}"${c.slug === activeSlug ? ' class="on" aria-current="page"' : ''}>${esc(c.name)}</a>`).join('');
    const social = (K.facebook ? `<a href="${esc(K.facebook)}" target="_blank" rel="noopener" aria-label="ফেসবুক">${icon.fb}</a>` : '') + (K.youtube ? `<a href="${esc(K.youtube)}" target="_blank" rel="noopener" aria-label="ইউটিউব">${icon.yt}</a>` : '');
    const head = document.getElementById('site-header');
    if (head) head.innerHTML = `
      <a class="skip" href="#main">মূল অংশে যান</a>
      ${LIVE ? '' : '<div class="demo-bar">ডেমো মোড: নমুনা সংবাদ দেখানো হচ্ছে। Supabase যুক্ত করতে <code>assets/js/config.js</code> দেখুন।</div>'}
      <div class="topbar"><div class="wrap"><span>${today()}</span><span class="topbar-links"><a href="about.html">কলেজ পরিচিতি</a><a href="about.html#founder">প্রতিষ্ঠাতা</a><a href="about.html#contact">যোগাযোগ</a>${social}</span></div></div>
      <header class="masthead"><div class="wrap mast-grid">
        <a class="brand" href="index.html" aria-label="${esc(C.SITE_NAME_EN)} — প্রথম পাতা">
          <img class="brand-logo" src="assets/img/logo.png" alt="${esc(C.COLLEGE_NAME)} এর লোগো" width="86" height="119">
          <span class="brand-text"><span class="brand-bn">${esc(C.SITE_NAME_BN)}</span><span class="brand-en">${esc(C.SITE_NAME_EN)}</span><span class="brand-sub">${esc(C.TAGLINE)}</span></span>
        </a>
        <a class="founder-chip" href="about.html#founder"><img src="${esc(F.image)}" alt="${esc(F.name)}" width="64" height="81"><span><small>${esc(F.title)}</small><strong>${esc(F.name)}</strong></span></a>
        <form class="search" action="search.html" role="search"><input type="search" name="q" placeholder="সংবাদ খুঁজুন" aria-label="সংবাদ খুঁজুন" required><button type="submit" aria-label="খুঁজুন">${icon.search}</button></form>
      </div></header>
      <nav class="mainnav" aria-label="প্রধান মেনু"><div class="wrap"><a href="index.html"${!activeSlug ? ' class="on"' : ''}>প্রথম পাতা</a>${nav}</div></nav>
      <div class="ticker" id="ticker" hidden><div class="wrap"><span class="ticker-label">ব্রেকিং</span><a class="ticker-text" id="tickerText" href="#"></a></div></div>`;
    const foot = document.getElementById('site-footer');
    if (foot) foot.innerHTML = `
      <footer class="footer"><div class="wrap foot-grid">
        <div class="foot-brand"><img src="assets/img/logo.png" alt="" width="64" height="88"><div><strong>${esc(C.SITE_NAME_BN)}</strong><span>${esc(C.COLLEGE_NAME)} · স্থাপিত ${esc(C.ESTABLISHED)}</span></div></div>
        <div><h4>বিভাগ</h4><ul>${cats.slice(0, 6).map((c) => `<li><a href="category.html?c=${encodeURIComponent(c.slug)}">${esc(c.name)}</a></li>`).join('')}</ul></div>
        <div><h4>কলেজ</h4><ul><li><a href="about.html">কলেজ পরিচিতি</a></li><li><a href="about.html#founder">প্রতিষ্ঠাতার পরিচয়</a></li><li><a href="about.html#contact">যোগাযোগ</a></li></ul></div>
        <div><h4>প্রকাশক</h4><p>${esc(C.COLLEGE_NAME)}${K.address ? '<br>' + esc(K.address) : ''}</p><p class="foot-founder">${esc(C.FOUNDER.tagline)}<br><strong>${esc(C.FOUNDER.name)}</strong></p></div>
      </div><div class="wrap foot-base"><span>© ${bn(new Date().getFullYear())} ${esc(C.SITE_NAME_BN)}। সর্বস্বত্ব সংরক্ষিত।</span><a href="admin/">অ্যাডমিন লগইন</a></div></footer>`;
    loadTicker();
  }
  async function loadTicker() {
    const box = document.getElementById('ticker'); if (!box) return;
    try {
      let { rows } = await listArticles({ breaking: true, limit: 6 });
      if (!rows.length) rows = (await listArticles({ limit: 5 })).rows;
      if (!rows.length) return;
      const el = document.getElementById('tickerText'); let i = 0;
      const show = () => { el.textContent = rows[i].title; el.href = 'article.html?id=' + encodeURIComponent(rows[i].id); };
      show(); box.hidden = false;
      if (rows.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { i = (i + 1) % rows.length; el.classList.add('swap'); setTimeout(() => { show(); el.classList.remove('swap'); }, 250); }, 5000);
    } catch (e) { /* ticker is optional */ }
  }

  window.PN = { LIVE, C, sb, bn, esc, fmtDate, fmtTime, fmtFull, today, ago, sanitize, getCategories, catName, listArticles, getArticle, countView,
    signIn, isAdmin, adminEmail, signOut, saveArticle, deleteArticle, setStatus, saveCategory, deleteCategory, uploadImage, resetDemo, mountLayout, icon };
})();
