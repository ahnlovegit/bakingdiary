/* Sổ tay làm bánh – giao diện "Bếp nhà" */
(function () {
  'use strict';

  /* ---------- Hằng số & tiện ích ---------- */
  const RCATS = { Bread: 'Bánh mì', Pastry: 'Bánh ngọt', Cake: 'Bánh kem', Other: 'Khác' };
  const LTOPICS = { Starter: 'Men starter', Preferment: 'Bột ủ', Ingredients: 'Nguyên liệu', Techniques: 'Kỹ thuật', Tips: 'Mẹo hay' };
  const DIFF = { Easy: 'Dễ', Medium: 'Vừa', Hard: 'Khó' };
  const MAX_PHOTOS = 6;

  const svg = (d, w = 20) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 18),
    plus: svg('<path d="M12 5v14M5 12h14"/>', 18),
    list: svg('<path d="M4 5h16M4 12h16M4 19h10"/>', 22),
    book: svg('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/>', 22),
    timer: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>', 22),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>', 22),
    back: svg('<path d="m15 5-7 7 7 7"/>', 18),
    x: svg('<path d="M6 6l12 12M18 6 6 18"/>', 20),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', 14),
    edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>', 16),
    whisk: svg('<path d="M4 14c0-5 3.6-9 8-9s8 4 8 9v4H4z"/><path d="M8 11v3M12 10v4M16 11v3"/>', 56)
  };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    const s = String(v == null ? '' : v).trim().replace(',', '.');
    return /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
  };
  const fmt = (v, d = 1) => Number(v).toLocaleString('vi-VN', { maximumFractionDigits: d });
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const initial = (n) => (String(n || '?').trim()[0] || '?').toUpperCase();
  const safeImg = (u) => (typeof u === 'string' && (/^https:\/\//i.test(u) || /^data:image\/(jpeg|png|webp);base64,/i.test(u)) ? u : '');

  function ago(iso) {
    const t = new Date(iso).getTime();
    if (!t) return '';
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'vừa xong';
    if (s < 3600) return Math.floor(s / 60) + ' phút trước';
    if (s < 86400) return Math.floor(s / 3600) + ' giờ trước';
    if (s < 172800) return 'hôm qua';
    if (s < 7 * 86400) return Math.floor(s / 86400) + ' ngày trước';
    return new Date(t).toLocaleDateString('vi-VN');
  }

  /* Hộp thoại trong trang (thay cho confirm/prompt của trình duyệt) */
  function ask(o) {
    return new Promise((res) => {
      const back = document.activeElement;
      const d = document.createElement('div');
      d.className = 'modal';
      d.innerHTML = `<form class="sheet" role="dialog" aria-modal="true" aria-labelledby="m-t">
        <h2 id="m-t">${esc(o.title)}</h2>${o.text ? `<p>${esc(o.text)}</p>` : ''}
        ${o.input ? `<input class="input" id="m-i" inputmode="decimal" value="${esc(o.value || '')}" aria-label="${esc(o.title)}">` : ''}
        <div class="m-acts"><button type="button" class="btn" data-m="no">Thôi</button><button type="submit" class="btn ${o.danger ? 'danger-fill' : 'pri'}">${esc(o.ok || 'Đồng ý')}</button></div></form>`;
      const done = (v) => { d.remove(); if (back && back.focus) back.focus(); res(v); };
      d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-m=no]')) done(null); });
      d.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(null); });
      d.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); done(o.input ? $('#m-i', d).value : true); });
      document.body.appendChild(d);
      setTimeout(() => ($('#m-i', d) || $('[type=submit]', d)).focus(), 30);
    });
  }

  function toast(msg) {
    const e = $('#toast');
    e.textContent = msg;
    e.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => e.classList.remove('on'), 2800);
  }

  /* Văn bản đơn giản: ## tiêu đề, - gạch đầu dòng, 1. đánh số, ! lưu ý, **đậm**, *nghiêng* */
  const inline = (z) => esc(z).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  function md(t) {
    let o = '', open = '';
    const close = () => { if (open) { o += '</' + open + '>'; open = ''; } };
    for (const line of String(t || '').split('\n')) {
      const z = line.trim();
      const b = z.startsWith('- ') ? 'ul' : /^\d+[.)]\s/.test(z) ? 'ol' : '';
      if (open && open !== b) close();
      if (b) { if (!open) { o += '<' + b + '>'; open = b; } o += '<li>' + inline(z.replace(/^(- |\d+[.)]\s)/, '')) + '</li>'; }
      else if (z.startsWith('## ')) o += '<h3>' + inline(z.slice(3)) + '</h3>';
      else if (z.startsWith('! ')) o += '<div class="warn">' + inline(z.slice(2)) + '</div>';
      else if (z) o += '<p>' + inline(z) + '</p>';
    }
    close();
    return o;
  }

  /* Các bước: mỗi dòng một bước; "## " là tiêu đề nhóm; "! " là lưu ý */
  function parseSteps(text) {
    return String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      if (l.startsWith('## ')) return { h: l.slice(3) };
      if (l.startsWith('! ')) return { w: l.slice(2) };
      return { t: l.replace(/^(bước\s*\d+\s*[:.)-]\s*|\d+[.)]\s*|-\s+)/i, '') };
    });
  }
  function stepsHtml(text) {
    const s = parseSteps(text);
    if (!s.length) return '<p class="hint">Chưa có bước nào.</p>';
    return '<ol class="steps">' + s.map((x) => x.h ? `<li class="h"><h3>${inline(x.h)}</h3></li>`
      : x.w ? `<li class="w"><div class="warn">${inline(x.w)}</div></li>`
      : `<li><span>${inline(x.t)}</span></li>`).join('') + '</ol>';
  }
  function cookSteps(r) {
    const out = [];
    for (const x of parseSteps(r.steps)) {
      if (x.t) out.push({ t: x.t, notes: [] });
      else if (x.w && out.length) out[out.length - 1].notes.push(x.w);
    }
    return out;
  }
  function detectMinutes(text) {
    const m = String(text).match(/(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(giờ|tiếng|hours?|hrs?|h|phút|minutes?|mins?|ph|p)(?![\p{L}])/iu);
    if (!m) return 0;
    const v = parseFloat(m[1].replace(',', '.'));
    const mins = /^(giờ|tiếng|hour|hours|hr|hrs|h)$/i.test(m[2]) ? v * 60 : v;
    return mins > 0 && mins <= 24 * 60 ? Math.round(mins) : 0;
  }

  /* Nguyên liệu & tỉ lệ */
  const flourTotal = (r) => (r.ingredients || []).filter((i) => i.flour).reduce((a, i) => a + (num(i.a) || 0), 0);
  function factorFor(r) {
    const fl = flourTotal(r), g = ui.scale[r.id];
    return fl > 0 && g > 0 ? g / fl : 1;
  }
  function scaled(i, f) {
    const a = num(i.a);
    if (isNaN(a)) return esc(i.a);
    const v = a * f;
    if (/^(g|ml|kg|l|gr|gram)$/i.test(String(i.u || '').trim())) return fmt(v, v < 10 ? 1 : 0);
    return fmt(Math.round(v * 2) / 2, 1);
  }

  /* ---------- Trạng thái ---------- */
  let api;
  const S = { me: null, recipes: [], lessons: [] };
  const ui = { filter: { recipes: 'all', lessons: 'all' }, q: { recipes: '', lessons: '' }, sort: 'updated', pane: 'ing', scale: {}, draft: null, draftKey: '', saving: false, uploading: 0, lastKey: '' };

  // Dữ liệu riêng từng máy: đang làm dở, số lần đã làm, giao diện sáng/tối
  const LKEY = 'baking-local-v1';
  const L = (() => { try { return Object.assign({ cook: {}, made: {}, theme: 'auto' }, JSON.parse(BakingApi.store.getItem(LKEY))); } catch (e) { return { cook: {}, made: {}, theme: 'auto' }; } })();
  const saveL = () => { try { BakingApi.store.setItem(LKEY, JSON.stringify(L)); } catch (e) { /* bộ nhớ đầy: bỏ qua */ } };

  const canEdit = (row) => Boolean(S.me && row && (row.owner_id === S.me.id || S.me.admin));
  const ownerName = (row) => (S.me && row.owner_id === S.me.id ? 'Bạn' : (row.owner && row.owner.name) || 'Ai đó');
  const findRecipe = (id) => S.recipes.find((x) => x.id === id);
  const findLesson = (id) => S.lessons.find((x) => x.id === id);

  function applyTheme() {
    const t = L.theme || 'auto';
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = t;
    const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    $('meta[name=theme-color]').setAttribute('content', dark ? '#1B1612' : '#FBF8F3');
  }

  /* ---------- Điều hướng ---------- */
  function parseRoute() {
    const [a, b, c] = (location.hash || '#/recipes').replace(/^#\/?/, '').split('/');
    if (a === 'recipe' && b) return { name: c === 'edit' ? 'recipe-edit' : 'recipe', id: b, sec: 'recipes' };
    if (a === 'lesson' && b) return { name: c === 'edit' ? 'lesson-edit' : 'lesson', id: b, sec: 'lessons' };
    if (a === 'new') return b === 'lesson' ? { name: 'lesson-new', sec: 'lessons' } : { name: 'recipe-new', sec: 'recipes' };
    if (a === 'cook' && b) return { name: 'cook', id: b, sec: 'cooking' };
    if (['recipes', 'lessons', 'cooking', 'me'].includes(a)) return { name: a, sec: a };
    return { name: 'recipes', sec: 'recipes' };
  }
  const go = (h) => { if (location.hash === h) render(); else location.hash = h; };

  function render() {
    const r = parseRoute();
    $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === r.sec));
    document.body.classList.toggle('cooking', r.name === 'cook');
    const lessonSec = r.sec === 'lessons';
    const nb = $('#side-new');
    nb.href = lessonSec ? '#/new/lesson' : '#/new/recipe';
    nb.innerHTML = I.plus + (lessonSec ? ' Bài học mới' : ' Công thức mới');
    updateCounts();

    if (!/-(new|edit)$/.test(r.name)) { ui.draft = null; ui.draftKey = ''; }
    let html;
    switch (r.name) {
      case 'recipes': case 'lessons': html = vList(r.name); break;
      case 'recipe': html = vRecipe(r.id); break;
      case 'lesson': html = vLesson(r.id); break;
      case 'recipe-new': case 'recipe-edit': html = vRecipeForm(r.id); break;
      case 'lesson-new': case 'lesson-edit': html = vLessonForm(r.id); break;
      case 'cook': html = vCook(r.id); break;
      case 'cooking': html = vCooking(); break;
      case 'me': html = vMe(); break;
    }
    $('#app').innerHTML = html;
    $('#sort') && ($('#sort').value = ui.sort);

    const key = r.name + (r.id || '');
    if (key !== ui.lastKey) { ui.lastKey = key; scrollTo(0, 0); }
    wake(r.name === 'cook');
  }

  function updateCounts() {
    const active = Object.keys(L.cook).filter((id) => findRecipe(id));
    $('#n-recipes').textContent = S.recipes.length || '';
    $('#n-lessons').textContent = S.lessons.length || '';
    $('#n-cooking').textContent = active.length || '';
    $('#dot-cooking').hidden = !active.length;
  }

  /* ---------- Danh sách ---------- */
  function filtered(kind) {
    const f = ui.filter[kind], q = ui.q[kind].trim().toLowerCase();
    const rec = kind === 'recipes';
    const a = S[kind].filter((x) => {
      if (f === 'mine' && x.owner_id !== S.me.id) return false;
      if (f !== 'all' && f !== 'mine' && (rec ? x.category : x.topic) !== f) return false;
      if (!q) return true;
      const hay = rec ? x.name + ' ' + (x.ingredients || []).map((i) => i.n).join(' ') + ' ' + ownerName(x)
        : x.title + ' ' + x.body + ' ' + ownerName(x);
      return hay.toLowerCase().includes(q);
    });
    const by = ui.sort === 'az' ? (x, y) => (x.name || x.title).localeCompare(y.name || y.title, 'vi')
      : ui.sort === 'created' ? (x, y) => String(y.created_at).localeCompare(String(x.created_at))
      : (x, y) => String(y.updated_at).localeCompare(String(x.updated_at));
    return a.sort(by);
  }

  function subText(kind) {
    const all = S[kind], people = new Set(all.map((x) => x.owner_id)).size;
    const n = filtered(kind).length;
    const word = kind === 'recipes' ? 'công thức' : 'bài học';
    if (!all.length) return 'Chưa có ' + word + ' nào';
    return (n !== all.length ? n + ' / ' : '') + all.length + ' ' + word + ' từ ' + people + ' người';
  }

  function card(kind, x) {
    const rec = kind === 'recipes';
    const img = safeImg((x.photos || [])[0]);
    const label = rec ? RCATS[x.category] || 'Khác' : LTOPICS[x.topic] || 'Bài học';
    const meta = rec ? [label, x.total_time, DIFF[x.difficulty]].filter(Boolean).join(' · ') : label;
    const made = rec ? (L.made[x.id] || []).length : 0;
    const mine = S.me && x.owner_id === S.me.id;
    return `<a class="card" href="#/${rec ? 'recipe' : 'lesson'}/${esc(x.id)}">
      <div class="thumb ${rec ? 't-' + esc(x.category) : 't-lesson'}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : esc(label)}</div>
      <div class="cbody"><h3>${esc(rec ? x.name : x.title)}</h3><div class="meta">${esc(meta)}</div>
      <div class="by${mine ? ' mine' : ''}">${esc(ownerName(x))} tạo · ${ago(x.updated_at)}${made ? ' · đã làm ' + made + ' lần' : ''}</div></div></a>`;
  }

  function cardsHtml(kind) {
    const a = filtered(kind), rec = kind === 'recipes';
    if (a.length) return a.map((x) => card(kind, x)).join('');
    if (!S[kind].length) return `<div class="empty"><b>Chưa có ${rec ? 'công thức' : 'bài học'} nào</b>Bấm “${rec ? 'Công thức mới' : 'Bài học mới'}” để thêm cái đầu tiên.</div>`;
    if (ui.filter[kind] === 'mine' && !ui.q[kind].trim()) return `<div class="empty"><b>Bạn chưa tạo ${rec ? 'công thức' : 'bài học'} nào</b><a href="#/new/${rec ? 'recipe' : 'lesson'}">Tạo ${rec ? 'công thức' : 'bài học'} đầu tiên</a></div>`;
    return `<div class="empty"><b>Không tìm thấy</b>Thử từ khoá khác hoặc bỏ bộ lọc.</div>`;
  }

  function vList(kind) {
    const rec = kind === 'recipes', f = ui.filter[kind];
    const opts = [['all', 'Tất cả'], ['mine', 'Của tôi']].concat(Object.entries(rec ? RCATS : LTOPICS));
    return `<div class="page">
      <header class="page-head"><div><div class="eyebrow mob">Sổ tay làm bánh</div><h1>${rec ? 'Công thức' : 'Bài học'}</h1><p class="sub" id="sub">${esc(subText(kind))}</p></div>
        <a class="avatar mob" href="#/me" aria-label="Trang của bạn" style="width:44px;height:44px">${esc(initial(S.me.name))}</a></header>
      <div class="tools">
        <label class="search">${I.search}<input id="q" type="search" value="${esc(ui.q[kind])}" placeholder="${rec ? 'Tìm món, nguyên liệu…' : 'Tìm bài học'}" aria-label="Tìm kiếm"></label>
        <select id="sort" aria-label="Sắp xếp"><option value="updated">Mới cập nhật</option><option value="created">Mới tạo</option><option value="az">A → Z</option></select>
      </div>
      <div class="chips" role="group" aria-label="Lọc">${opts.map(([v, l]) => `<button class="chip${v === f ? ' on' : ''}" data-a="filter" data-kind="${kind}" data-v="${v}" aria-pressed="${v === f}">${esc(l)}</button>`).join('')}</div>
      <div class="cards" id="cards">${cardsHtml(kind)}</div>
      <a class="btn pri fab mob" href="#/new/${rec ? 'recipe' : 'lesson'}">${I.plus} ${rec ? 'Công thức mới' : 'Bài học mới'}</a>
    </div>`;
  }

  /* ---------- Chi tiết ---------- */
  function photosHtml(x) {
    const ps = (x.photos || []).map(safeImg).filter(Boolean);
    return ps.length ? `<figure class="photos">${ps.map((p, i) => `<img src="${esc(p)}" alt="${i ? '' : 'Ảnh ' + esc(x.name || x.title)}" loading="lazy">`).join('')}</figure>` : '';
  }
  function videoHtml(url) {
    if (!url) return '';
    const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/);
    if (m) return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="Video hướng dẫn" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
    if (/^https?:\/\//i.test(url)) return `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Xem video hướng dẫn</a>`;
    return '';
  }
  function ownerLine(x) {
    return `${esc(ownerName(x))} tạo · cập nhật ${ago(x.updated_at)}`;
  }
  function actions(kind, x) {
    const path = kind === 'recipes' ? 'recipe' : 'lesson';
    if (canEdit(x)) return `<div class="d-actions"><a class="btn" href="#/${path}/${esc(x.id)}/edit">${I.edit} Sửa</a><button class="btn ghost danger" data-a="delete" data-kind="${kind}" data-id="${esc(x.id)}">Xóa</button></div>`;
    return `<div class="lock">${I.lock} Chỉ ${esc(ownerName(x))} và admin sửa được</div>`;
  }
  function notFound(kind) {
    return `<div class="page"><div class="empty"><b>Không tìm thấy</b>Mục này có thể đã bị xóa. <a href="#/${kind}">Quay lại danh sách</a></div></div>`;
  }

  function factsHtml(r) {
    const f = factorFor(r);
    const facts = [
      ['Thời gian', r.total_time],
      ['Nhiệt độ', num(r.oven_temp) ? fmt(r.oven_temp) + '°C' : ''],
      ['Ra được', num(r.yield_amount) ? (f !== 1 ? '≈ ' : '') + fmt(Math.round(r.yield_amount * f * 2) / 2) + ' ' + (r.yield_unit || '') : '']
    ].filter((x) => x[1]);
    if (!facts.length) return '';
    return `<div class="facts" style="grid-template-columns:repeat(${facts.length},minmax(0,1fr))">${facts.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>`;
  }

  function ingHtml(r) {
    const ings = r.ingredients || [];
    if (!ings.length) return '<p class="hint">Chưa có nguyên liệu.</p>';
    const fl = flourTotal(r), f = factorFor(r);
    return `<table class="ings"><tbody>${ings.map((i) => {
      const a = num(i.a);
      const pct = fl > 0 && !isNaN(a) && /^(g|ml|gr|gram)$/i.test(String(i.u || '').trim()) ? fmt(a / fl * 100) + '%' : '';
      return `<tr><td>${esc(i.n)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</td><td class="n">${scaled(i, f)} ${esc(i.u)}</td>${fl > 0 ? `<td class="p">${pct}</td>` : ''}</tr>`;
    }).join('')}</tbody></table>${fl > 0 ? '<p class="hint">Cột % là Baker’s %: so với tổng lượng bột.</p>' : ''}`;
  }

  function vRecipe(id) {
    const r = findRecipe(id);
    if (!r) return notFound('recipes');
    const fl = flourTotal(r), g = ui.scale[id] || fl;
    const made = (L.made[id] || []).length, sess = L.cook[id];
    const lessons = (r.lesson_ids || []).map(findLesson).filter(Boolean);
    const hasNotes = Boolean(String(r.tips || '').trim() || lessons.length);
    if (ui.pane === 'notes' && !hasNotes) ui.pane = 'ing';
    const on = (p) => (ui.pane === p ? ' on' : '');
    const cat = RCATS[r.category] || 'Khác';
    const startLabel = sess ? 'Tiếp tục làm' : 'Bắt đầu làm';
    const tabs = [['ing', 'Nguyên liệu'], ['steps', 'Các bước']].concat(hasNotes ? [['notes', 'Ghi chú']] : []);
    return `<div class="page">
      <div class="crumb"><a href="#/recipes">${I.back} Công thức</a><span class="desk">/ ${esc(cat)}</span></div>
      <header class="d-head"><div>
        <div class="eyebrow">${esc(cat)}${DIFF[r.difficulty] ? ' · ' + DIFF[r.difficulty] : ''}</div>
        <h1>${esc(r.name)}</h1>
        <div class="meta">${ownerLine(r)}${made ? ' · bạn đã làm ' + made + ' lần' : ''}</div>
      </div>${actions('recipes', r)}</header>
      <div id="facts">${factsHtml(r)}</div>
      <div class="d-grid">
        <div class="d-main">
          ${photosHtml(r) || `<div class="hero-ph t-${esc(r.category)} desk">${esc(cat)}</div>`}
          ${videoHtml(r.video_url)}
          <div class="seg" role="tablist">${tabs.map(([v, l]) => `<button role="tab" aria-selected="${ui.pane === v}" class="${ui.pane === v ? 'on' : ''}" data-a="pane" data-v="${v}">${l}</button>`).join('')}</div>
          <section class="pane${on('steps')}"><h2>Các bước</h2>${stepsHtml(r.steps)}</section>
          ${hasNotes ? `<section class="pane${on('notes')}"><h2>Mẹo và lưu ý</h2><div class="prose">${md(r.tips)}</div>
            ${lessons.length ? `<h2>Bài học liên quan</h2><div class="chips">${lessons.map((l) => `<a class="chip" href="#/lesson/${esc(l.id)}">${esc(l.title)}</a>`).join('')}</div>` : ''}</section>` : ''}
        </div>
        <aside class="d-side pane${on('ing')}">
          <div class="box">
            <div class="scaler"><h2>Nguyên liệu</h2>${fl > 0 ? `<div class="stepper">
              <button data-a="scale" data-d="-1" aria-label="Giảm lượng bột">−</button>
              <label class="sr" for="scale-g">Lượng bột (g)</label><input id="scale-g" inputmode="decimal" value="${fmt(g, 0).replace(/\./g, '')}">
              <button data-a="scale" data-d="1" aria-label="Tăng lượng bột">+</button></div>` : ''}</div>
            ${fl > 0 ? `<div class="hint" id="scale-note">${g !== fl ? `Tính theo ${fmt(g, 0)} g bột (gốc ${fmt(fl, 0)} g). <button class="btn ghost" style="min-height:32px;padding:0 6px" data-a="scale-reset">Về gốc</button>` : 'Đổi lượng bột, các nguyên liệu khác tự tính lại.'}</div>` : ''}
            <div id="ings">${ingHtml(r)}</div>
          </div>
          <a class="btn pri lg block desk" href="#/cook/${esc(id)}">${startLabel}</a>
        </aside>
      </div>
      <div class="mob" style="height:76px"></div>
      <div class="d-bar mob">${canEdit(r) ? `<a class="btn lg" href="#/recipe/${esc(id)}/edit">Sửa</a>` : ''}<a class="btn pri lg" href="#/cook/${esc(id)}">${startLabel}</a></div>
    </div>`;
  }

  function vLesson(id) {
    const l = findLesson(id);
    if (!l) return notFound('lessons');
    const rows = String(l.compare || '').split('\n').filter((x) => x.includes('|')).map((x) => x.split('|').map((c) => c.trim()));
    const used = S.recipes.filter((r) => (r.lesson_ids || []).includes(id));
    return `<div class="page" style="max-width:820px">
      <div class="crumb"><a href="#/lessons">${I.back} Bài học</a></div>
      <header class="d-head"><div><div class="eyebrow">${esc(LTOPICS[l.topic] || 'Bài học')}</div><h1>${esc(l.title)}</h1><div class="meta">${ownerLine(l)}</div></div>${actions('lessons', l)}</header>
      ${photosHtml(l)}${videoHtml(l.video_url)}
      <div class="prose">${md(l.body) || '<p class="hint">Chưa có nội dung.</p>'}</div>
      ${rows.length ? `<h2>So sánh</h2><div class="tw"><table class="cmp"><thead><tr>${rows[0].map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${used.length ? `<h2>Dùng trong công thức</h2><div class="chips">${used.map((r) => `<a class="chip" href="#/recipe/${esc(r.id)}">${esc(r.name)}</a>`).join('')}</div>` : ''}
    </div>`;
  }

  /* ---------- Form ---------- */
  const BLANK_RECIPE = () => ({
    name: '', category: 'Bread', difficulty: '', total_time: '', oven_temp: '', yield_amount: '', yield_unit: '',
    ingredients: [{ n: 'Bột mì', a: '', u: 'g', flour: true }, { n: 'Nước', a: '', u: 'g' }, { n: 'Muối', a: '', u: 'g' }],
    steps: '', tips: '', photos: [], video_url: '', lesson_ids: []
  });
  const BLANK_LESSON = () => ({ title: '', topic: 'Techniques', body: '', compare: '', photos: [], video_url: '' });

  function draft(kind, id) {
    const key = kind + ':' + (id || 'new');
    if (ui.draftKey !== key) {
      const src = id ? (kind === 'recipes' ? findRecipe(id) : findLesson(id)) : null;
      ui.draft = src ? clone(src) : (kind === 'recipes' ? BLANK_RECIPE() : BLANK_LESSON());
      ui.draftKey = key;
    }
    return ui.draft;
  }
  const opt = (obj, v, empty) => (empty ? `<option value="">${empty}</option>` : '') + Object.entries(obj).map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${l}</option>`).join('');
  const field = (label, inner, hint) => `<label class="field"><span>${label}</span>${inner}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;

  function photosField(d) {
    return `<div class="field"><span class="label">Ảnh</span>
      <div class="thumbs">${(d.photos || []).map((p, i) => `<div><img src="${esc(safeImg(p))}" alt=""><button type="button" data-a="photo-del" data-i="${i}" aria-label="Bỏ ảnh">×</button></div>`).join('')}</div>
      ${(d.photos || []).length < MAX_PHOTOS ? `<label class="btn" style="align-self:flex-start">${I.plus} Thêm ảnh<input type="file" id="photo-input" accept="image/*" multiple hidden></label>` : ''}
      <span class="hint">Tối đa ${MAX_PHOTOS} ảnh, tự nén nhỏ trước khi tải lên. Ảnh đầu tiên là ảnh bìa.</span></div>
      ${field('Link video (tuỳ chọn)', `<input name="video_url" type="url" inputmode="url" value="${esc(d.video_url)}" placeholder="https://youtu.be/...">`, 'Dán link YouTube hoặc Google Drive thay vì tải video lên.')}`;
  }
  function formBar(cancel) {
    return `<div class="form-bar"><a class="btn lg" href="${cancel}">Hủy</a><button class="btn pri lg" type="submit"${ui.saving || ui.uploading ? ' disabled' : ''}>${ui.uploading ? 'Đang tải ảnh…' : ui.saving ? 'Đang lưu…' : 'Lưu'}</button></div>`;
  }
  function noPermission(kind, id) {
    return `<div class="page"><div class="empty"><b>Bạn không sửa được mục này</b>Chỉ người tạo và admin mới sửa được. <a href="#/${kind === 'recipes' ? 'recipe' : 'lesson'}/${esc(id)}">Quay lại</a></div></div>`;
  }

  function ingRow(i, k) {
    return `<div class="ing-row">
      <input data-f="n" value="${esc(i.n)}" placeholder="Tên nguyên liệu" aria-label="Tên nguyên liệu ${k + 1}">
      <input data-f="a" value="${esc(i.a)}" inputmode="decimal" placeholder="SL" aria-label="Số lượng">
      <input data-f="u" value="${esc(i.u)}" placeholder="g" aria-label="Đơn vị">
      <button type="button" class="x" data-a="ing-del" data-i="${k}" aria-label="Xoá nguyên liệu ${k + 1}">${I.x}</button>
      <input class="note" data-f="note" value="${esc(i.note)}" placeholder="Ghi chú (tuỳ chọn)" aria-label="Ghi chú">
      <label class="flour" title="Đây là bột chính (dùng để tính tỉ lệ)"><input type="checkbox" data-f="flour"${i.flour ? ' checked' : ''}>Bột</label>
    </div>`;
  }

  function vRecipeForm(id) {
    if (id && !findRecipe(id)) return notFound('recipes');
    if (id && !canEdit(findRecipe(id))) return noPermission('recipes', id);
    const d = draft('recipes', id);
    const cancel = id ? '#/recipe/' + esc(id) : '#/recipes';
    return `<div class="page">
      <div class="crumb"><a href="${cancel}">${I.back} Hủy</a></div>
      <h1>${id ? 'Sửa công thức' : 'Công thức mới'}</h1>
      <form class="form" id="form" data-kind="recipes" novalidate>
        ${field('Tên món *', `<input name="name" required maxlength="120" value="${esc(d.name)}" placeholder="Ví dụ: Baguette">`)}
        <div class="row2">${field('Loại bánh', `<select name="category">${opt(RCATS, d.category)}</select>`)}${field('Độ khó', `<select name="difficulty">${opt(DIFF, d.difficulty, 'Chưa chọn')}</select>`)}</div>
        <div class="row2">${field('Tổng thời gian', `<input name="total_time" value="${esc(d.total_time)}" placeholder="4 giờ">`)}${field('Nhiệt độ lò (°C)', `<input name="oven_temp" inputmode="decimal" value="${esc(d.oven_temp)}" placeholder="240">`)}</div>
        <div class="row2">${field('Ra được (số lượng)', `<input name="yield_amount" inputmode="decimal" value="${esc(d.yield_amount)}" placeholder="2">`)}${field('Đơn vị', `<input name="yield_unit" value="${esc(d.yield_unit)}" placeholder="ổ">`)}</div>
        <div class="field"><span class="label">Nguyên liệu</span>
          <span class="hint">Tick “Bột” cho các loại bột chính: trang sẽ tự tính Baker’s % và cho đổi lượng bột.</span>
          <div id="ing-rows">${d.ingredients.map(ingRow).join('')}</div>
          <button type="button" class="btn" style="align-self:flex-start" data-a="ing-add">${I.plus} Thêm nguyên liệu</button></div>
        ${field('Các bước', `<textarea name="steps" rows="8" placeholder="Trộn bột và nước, nghỉ 30 phút.&#10;Thêm muối và men, nhồi 10 phút.">${esc(d.steps)}</textarea>`, 'Mỗi dòng là một bước. Dòng bắt đầu bằng “## ” là tiêu đề nhóm, “! ” là lưu ý. Ghi “45 phút” thì chế độ làm sẽ gợi ý hẹn giờ.')}
        ${field('Mẹo và lưu ý', `<textarea name="tips" rows="4">${esc(d.tips)}</textarea>`, 'Dòng bắt đầu bằng “! ” sẽ hiện thành ô lưu ý.')}
        ${photosField(d)}
        <div class="field"><span class="label">Bài học liên quan</span>${S.lessons.length ? `<div class="checks">${S.lessons.map((l) => `<label><input type="checkbox" data-lesson="${esc(l.id)}"${(d.lesson_ids || []).includes(l.id) ? ' checked' : ''}>${esc(l.title)}</label>`).join('')}</div>` : '<span class="hint">Chưa có bài học nào.</span>'}</div>
        ${formBar(cancel)}
      </form></div>`;
  }

  function vLessonForm(id) {
    if (id && !findLesson(id)) return notFound('lessons');
    if (id && !canEdit(findLesson(id))) return noPermission('lessons', id);
    const d = draft('lessons', id);
    const cancel = id ? '#/lesson/' + esc(id) : '#/lessons';
    return `<div class="page">
      <div class="crumb"><a href="${cancel}">${I.back} Hủy</a></div>
      <h1>${id ? 'Sửa bài học' : 'Bài học mới'}</h1>
      <form class="form" id="form" data-kind="lessons" novalidate>
        ${field('Tiêu đề *', `<input name="title" required maxlength="160" value="${esc(d.title)}" placeholder="Ví dụ: Cách nuôi men starter">`)}
        ${field('Chủ đề', `<select name="topic">${opt(LTOPICS, d.topic)}</select>`)}
        ${field('Nội dung', `<textarea name="body" rows="12">${esc(d.body)}</textarea>`, '“## ” tiêu đề · “- ” gạch đầu dòng · “1. ” đánh số · “! ” lưu ý · **đậm** · *nghiêng*')}
        ${field('Bảng so sánh (tuỳ chọn)', `<textarea name="compare" rows="4" placeholder="Tiêu chí|A|B&#10;Tốc độ|Nhanh|Chậm">${esc(d.compare)}</textarea>`, 'Mỗi dòng một hàng, các cột cách nhau bằng dấu |. Dòng đầu là tiêu đề.')}
        ${photosField(d)}
        ${formBar(cancel)}
      </form></div>`;
  }

  function syncForm() {
    const form = $('#form');
    if (!form || !ui.draft) return;
    const d = ui.draft;
    $$('[name]', form).forEach((e) => { d[e.name] = e.value; });
    if (form.dataset.kind === 'recipes') {
      d.ingredients = $$('.ing-row', form).map((row) => {
        const g = (f) => $(`[data-f="${f}"]`, row);
        return { n: g('n').value, a: g('a').value, u: g('u').value, note: g('note').value, flour: g('flour').checked };
      });
      d.lesson_ids = $$('[data-lesson]', form).filter((e) => e.checked).map((e) => e.dataset.lesson);
    }
  }

  async function submitForm(form) {
    syncForm();
    const kind = form.dataset.kind, d = ui.draft;
    const nameKey = kind === 'recipes' ? 'name' : 'title';
    if (!String(d[nameKey] || '').trim()) { toast('Hãy đặt tên trước nhé'); $(`[name=${nameKey}]`, form).focus(); return; }
    let row;
    if (kind === 'recipes') {
      const n = (v) => (isNaN(num(v)) ? null : num(v));
      row = {
        name: d.name.trim(), category: d.category, difficulty: d.difficulty || null, total_time: d.total_time.trim() || null,
        oven_temp: n(d.oven_temp), yield_amount: n(d.yield_amount), yield_unit: d.yield_unit.trim() || null,
        ingredients: d.ingredients.filter((i) => i.n.trim()).map((i) => {
          const o = { n: i.n.trim(), a: isNaN(num(i.a)) ? i.a.trim() : num(i.a), u: i.u.trim() };
          if (i.note && i.note.trim()) o.note = i.note.trim();
          if (i.flour) o.flour = true;
          return o;
        }),
        steps: d.steps, tips: d.tips, photos: d.photos, video_url: d.video_url.trim() || null, lesson_ids: d.lesson_ids || []
      };
    } else {
      row = { title: d.title.trim(), topic: d.topic, body: d.body, compare: d.compare, photos: d.photos, video_url: d.video_url.trim() || null };
    }
    if (d.id) row.id = d.id;
    ui.saving = true; render();
    try {
      const saved = await api.save(kind, row);
      const list = S[kind], i = list.findIndex((x) => x.id === saved.id);
      if (i >= 0) list[i] = saved; else list.unshift(saved);
      ui.draft = null; ui.draftKey = '';
      ui.saving = false;
      toast('Đã lưu');
      go('#/' + (kind === 'recipes' ? 'recipe' : 'lesson') + '/' + saved.id);
    } catch (e) {
      ui.saving = false; render();
      toast(BakingApi.viError(e));
    }
  }

  /* ---------- Nhập dữ liệu từ bản cũ (IndexedDB / file sao lưu) ---------- */
  function dataUrlBlob(u) {
    const [head, b64] = u.split(',');
    const bin = atob(b64), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: (head.match(/data:([^;,]+)/) || [])[1] || 'image/jpeg' });
  }
  const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  function oldTopic(l) {
    if (LTOPICS[l.tag]) return l.tag;
    if (/starter|levain/i.test(l.title)) return 'Starter';
    if (/polish|poolish|biga|sponge/i.test(l.title)) return 'Preferment';
    return 'Techniques';
  }
  async function oldPhotos(media) {
    const out = [];
    for (const m of (media || []).filter((x) => x && x.type === 'image').slice(0, MAX_PHOTOS)) {
      try {
        if (/^data:image\//.test(m.src)) out.push(await api.upload(await shrink(dataUrlBlob(m.src))));
        else if (/^https:\/\//.test(m.src)) out.push(m.src);
      } catch (e) { /* bỏ ảnh lỗi, giữ phần còn lại */ }
    }
    return out;
  }
  async function importOld(file) {
    const say = (t) => { const e = $('#import-status'); if (e) e.textContent = t; };
    let d;
    try { d = JSON.parse(await file.text()); } catch (e) { return toast('Không đọc được file này'); }
    const oldR = Array.isArray(d.recipes) ? d.recipes : [], oldL = Array.isArray(d.lessons) ? d.lessons : [];
    if (!oldR.length && !oldL.length) return toast('File không có công thức hay bài học nào');
    if (!(await ask({ title: `Nhập ${oldR.length} công thức và ${oldL.length} bài học?`, text: 'Mục trùng tên sẽ được bỏ qua. Các mục nhập vào sẽ đứng tên bạn; ảnh được nén rồi tải lên.', ok: 'Nhập' }))) return;
    const idMap = {}, total = oldR.length + oldL.length;
    let n = 0, added = 0, skipped = 0, failed = 0;
    for (const l of oldL) {
      say(`Đang nhập ${++n}/${total}: ${l.title || ''}`);
      const ex = S.lessons.find((x) => sameName(x.title, l.title));
      if (!String(l.title || '').trim() || ex) { if (ex) idMap[l.id] = ex.id; skipped++; continue; }
      try {
        const saved = await api.save('lessons', { title: String(l.title).trim().slice(0, 160), topic: oldTopic(l), body: l.body || '', compare: l.cmp || '', photos: await oldPhotos(l.media), video_url: null });
        S.lessons.unshift(saved); idMap[l.id] = saved.id; added++;
      } catch (e) { failed++; }
    }
    for (const r of oldR) {
      say(`Đang nhập ${++n}/${total}: ${r.name || ''}`);
      if (!String(r.name || '').trim() || S.recipes.some((x) => sameName(x.name, r.name))) { skipped++; continue; }
      const nn = (v) => (isNaN(num(v)) ? null : num(v));
      try {
        const saved = await api.save('recipes', {
          name: String(r.name).trim().slice(0, 120), category: RCATS[r.cat] ? r.cat : 'Other', difficulty: DIFF[r.diff] ? r.diff : null,
          total_time: r.time || null, oven_temp: nn(r.oven), yield_amount: nn(r.yn), yield_unit: r.yu || null,
          ingredients: (r.ings || []).filter((i) => String(i.n || '').trim()).map((i) => {
            const o = { n: String(i.n).trim(), a: isNaN(num(i.a)) ? String(i.a || '') : num(i.a), u: i.u || '' };
            if (i.note) o.note = i.note;
            if (/flour|bột mì|bột bánh/i.test(i.n)) o.flour = true;
            return o;
          }),
          steps: r.steps || '', tips: r.tips || '', photos: await oldPhotos(r.media), video_url: null,
          lesson_ids: (r.links || []).map((id) => idMap[id]).filter(Boolean)
        });
        S.recipes.unshift(saved); added++;
      } catch (e) { failed++; }
    }
    const msg = `Xong: thêm ${added} mục, bỏ qua ${skipped} mục trùng tên${failed ? `, lỗi ${failed} mục` : ''}.`;
    await reload().catch(() => {});
    render(); say(msg); toast(msg);
  }

  function shrink(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const s = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? res(b) : rej(new Error('Không nén được ảnh'))), 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Không đọc được ảnh này')); };
      img.src = url;
    });
  }

  async function addPhotos(files) {
    syncForm();
    const d = ui.draft;
    const room = MAX_PHOTOS - d.photos.length;
    const list = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, room);
    if (!list.length) return;
    ui.uploading += list.length; render();
    for (const f of list) {
      try { d.photos.push(await api.upload(await shrink(f))); }
      catch (e) { toast(BakingApi.viError(e)); }
      ui.uploading--;
      if (ui.draft === d) render();
    }
  }

  /* ---------- Chế độ làm ---------- */
  function session(r) {
    let s = L.cook[r.id];
    if (!s) { s = L.cook[r.id] = { step: 0, f: factorFor(r), checked: {}, timer: null, ts: Date.now() }; saveL(); updateCounts(); }
    return s;
  }
  const leftMs = (t) => (t.end ? Math.max(0, t.end - Date.now()) : t.left || 0);
  const mmss = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

  function timerHtml(s, stepIdx, text) {
    const t = s.timer;
    if (t && t.step === stepIdx) {
      const ms = leftMs(t), done = ms <= 0;
      return `<div class="timer${done ? ' done' : ''}"><b data-timer="${esc(s.rid)}">${done ? 'Hết giờ!' : mmss(ms)}</b><div class="acts">
        ${done ? '' : t.end ? '<button class="btn" data-a="t-pause">Tạm dừng</button>' : '<button class="btn pri" data-a="t-resume">Chạy tiếp</button>'}
        <button class="btn" data-a="t-add">+5 phút</button><button class="btn ghost" data-a="t-stop">${done ? 'Tắt' : 'Hủy hẹn giờ'}</button></div></div>`;
    }
    const mins = detectMinutes(text);
    return `<div class="timer"><div class="acts">${mins ? `<button class="btn pri" data-a="t-start" data-m="${mins}">${I.timer.replace(/22/g, '18')} Hẹn giờ ${mins} phút</button>` : ''}
      <button class="btn" data-a="t-custom">${mins ? 'Hẹn giờ khác' : 'Hẹn giờ'}</button></div>
      ${t && t.step !== stepIdx ? `<span class="hint">Đang hẹn giờ ở bước ${t.step}: <b data-timer="${esc(s.rid)}">${mmss(leftMs(t))}</b></span>` : ''}</div>`;
  }

  function vCook(id) {
    const r = findRecipe(id);
    if (!r) return notFound('recipes');
    const s = session(r);
    s.rid = id;
    const steps = cookSteps(r), total = steps.length + 1;
    const i = Math.min(s.step, total - 1);
    const fl = flourTotal(r);
    let body;
    if (i === 0) {
      body = `<div><div class="cook-label">Chuẩn bị</div><h1 class="cook-text">Cân và chuẩn bị nguyên liệu</h1></div>
        <div>${(r.ingredients || []).map((g, k) => `<label class="ck"><input type="checkbox" data-a="check" data-k="${k}"${s.checked[k] ? ' checked' : ''}><span><b>${scaled(g, s.f)} ${esc(g.u)}</b> ${esc(g.n)}${g.note ? `<br><small class="hint">${esc(g.note)}</small>` : ''}</span></label>`).join('') || '<p class="hint">Công thức chưa có nguyên liệu.</p>'}</div>`;
    } else {
      const st = steps[i - 1];
      body = `<div><div class="cook-label">Bước ${i}</div><h1 class="cook-text">${inline(st.t)}</h1></div>
        ${st.notes.map((n) => `<div class="warn">${inline(n)}</div>`).join('')}
        ${timerHtml(s, i, st.t)}`;
    }
    return `<div class="cook">
      <div class="cook-top">
        <a class="iconbtn" href="#/recipe/${esc(id)}" aria-label="Tạm dừng, quay lại công thức">${I.x}</a>
        <div><small>${esc(r.name)}${fl > 0 ? ' · ' + fmt(fl * s.f, 0) + ' g bột' : ''}</small><b>${i === 0 ? 'Chuẩn bị' : 'Bước ' + i + ' trên ' + (total - 1)}</b></div>
        <button class="btn ghost" data-a="cook-cancel">Hủy lần làm</button>
      </div>
      <div class="segs" aria-hidden="true">${Array.from({ length: total }, (_, k) => `<i class="${k <= i ? 'done' : ''}"></i>`).join('')}</div>
      ${body}
      <div class="cook-bar">
        <button class="btn" data-a="cook-prev"${i === 0 ? ' disabled' : ''}>Bước trước</button>
        <button class="btn pri" data-a="cook-next">${i < total - 1 ? (i === 0 ? 'Bắt đầu bước 1' : 'Xong, bước tiếp') : 'Hoàn thành'}</button>
      </div>
    </div>`;
  }

  function vCooking() {
    const items = Object.entries(L.cook).map(([id, s]) => ({ r: findRecipe(id), s })).filter((x) => x.r).sort((a, b) => b.s.ts - a.s.ts);
    return `<div class="page" style="max-width:720px">
      <header class="page-head"><div><h1>Đang làm</h1><p class="sub">Các mẻ bánh bạn đang làm dở trên máy này</p></div></header>
      ${items.length ? `<div class="cards" style="display:flex;flex-direction:column;gap:0">${items.map(({ r, s }) => {
        const total = cookSteps(r).length;
        return `<a class="card" href="#/cook/${esc(r.id)}" style="flex-direction:row;align-items:center;gap:14px;padding:12px 0;border:0;border-bottom:1px solid var(--line);border-radius:0;background:none">
          <div class="thumb t-${esc(r.category)}">${safeImg((r.photos || [])[0]) ? `<img src="${esc(safeImg(r.photos[0]))}" alt="">` : esc(RCATS[r.category] || '')}</div>
          <div class="cbody" style="padding:0"><h3>${esc(r.name)}</h3><div class="meta">${s.step ? 'Bước ' + Math.min(s.step, total) + ' / ' + total : 'Đang chuẩn bị'}</div>
          ${s.timer ? `<div class="by mine">Hẹn giờ: <span data-timer="${esc(r.id)}">${leftMs(s.timer) > 0 ? mmss(leftMs(s.timer)) : 'Hết giờ!'}</span></div>` : ''}</div>
          <span class="btn pri">Tiếp tục</span></a>`;
      }).join('')}</div>` : '<div class="empty"><b>Chưa làm dở mẻ nào</b>Mở một công thức và bấm “Bắt đầu làm”. Màn hình sẽ giữ sáng và có hẹn giờ cho từng bước.</div>'}
    </div>`;
  }

  // Âm báo hết giờ (AudioContext được tạo khi bấm hẹn giờ để trình duyệt cho phép phát)
  let audio;
  function beep() {
    try {
      if (!audio) return;
      [0, 0.45, 0.9].forEach((t) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.0001, audio.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.4, audio.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.35);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.4);
      });
    } catch (e) { /* không phát được âm thanh */ }
  }
  function tick() {
    for (const [id, s] of Object.entries(L.cook)) {
      const t = s.timer;
      if (!t) continue;
      const ms = leftMs(t);
      $$(`[data-timer="${CSS.escape(id)}"]`).forEach((e) => { e.textContent = ms > 0 ? mmss(ms) : 'Hết giờ!'; });
      if (ms <= 0 && t.end && !t.fired) {
        t.fired = true; saveL();
        beep();
        if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
        const r = findRecipe(id);
        toast('Hết giờ' + (r ? ': ' + r.name + ', bước ' + t.step : '') + '!');
        if (parseRoute().name === 'cook' || parseRoute().name === 'cooking') render();
      }
    }
  }

  let lock = null;
  async function wake(on) {
    try {
      if (on && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { lock = null; });
      } else if (!on && lock) { await lock.release(); lock = null; }
    } catch (e) { lock = null; }
  }

  /* ---------- Tôi ---------- */
  function vMe() {
    const me = S.me;
    const nr = S.recipes.filter((x) => x.owner_id === me.id).length, nl = S.lessons.filter((x) => x.owner_id === me.id).length;
    const th = L.theme || 'auto';
    return `<div class="page" style="max-width:640px">
      <header class="page-head"><h1>Tôi</h1></header>
      <section class="box">
        <div class="me-card"><span class="avatar">${esc(initial(me.name))}</span><div><b style="font-size:18px">${esc(me.name)}</b><div><span class="badge${me.admin ? ' admin' : ''}">${me.admin ? 'Admin' : 'Thành viên'}</span></div></div></div>
        <form id="rename" class="field"><span>Tên hiển thị</span><div style="display:flex;gap:8px"><input class="input" name="name" maxlength="40" required value="${esc(me.name)}" aria-label="Tên hiển thị"><button class="btn pri" type="submit">Lưu</button></div></form>
        <p class="hint" style="margin:0">Bạn đã tạo ${nr} công thức và ${nl} bài học. ${me.admin ? 'Là admin, bạn sửa và xoá được mọi mục.' : 'Bạn sửa và xoá được những mục do chính mình tạo.'}</p>
      </section>
      ${me.admin ? `<section class="box"><h2>Nhập từ sổ tay cũ</h2>
        <p class="hint" style="margin:0">Chọn file sao lưu (.json) của bản sổ tay cũ, ví dụ file <code>data/so-tay-cu.json</code> hoặc file tạo bằng nút “Xuất bản sao lưu” ở bản cũ. Mục nào trùng tên với mục đã có sẽ được bỏ qua, nên nhập lại nhiều lần cũng không bị trùng.</p>
        <label class="btn" style="align-self:flex-start">Chọn file .json<input type="file" id="import-file" accept=".json,application/json" hidden></label>
        <p class="hint" id="import-status" style="margin:0" aria-live="polite"></p></section>` : ''}
      <section class="box"><h2>Giao diện</h2>
        <div class="chips" style="margin:0;padding:0">${[['auto', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']].map(([v, l]) => `<button class="chip${th === v ? ' on' : ''}" data-a="theme" data-v="${v}" aria-pressed="${th === v}">${l}</button>`).join('')}</div></section>
      <section class="box"><h2>Tài khoản trên máy này</h2>
        <p class="hint" style="margin:0">Bạn được nhận ra nhờ trình duyệt này, không cần mật khẩu. Nếu đổi máy hoặc xoá dữ liệu trình duyệt, hãy gửi mã mới cho admin để chuyển các công thức cũ sang.</p>
        <div class="field"><span>Mã người dùng</span><code id="my-id">${esc(me.id)}</code></div>
        <button class="btn" style="align-self:flex-start" data-a="copy-id">Sao chép mã</button></section>
      ${api.live ? '' : `<section class="box"><h2>Chế độ thử</h2>
        <p class="hint" style="margin:0">Dữ liệu đang lưu trên trình duyệt này. Điền <code>config.js</code> để cả nhóm dùng chung.</p>
        <div class="checks"><label><input type="checkbox" data-a="demo-admin"${me.admin ? ' checked' : ''}> Đóng vai admin</label></div>
        <button class="btn danger" style="align-self:flex-start" data-a="demo-reset">Xoá dữ liệu thử</button></section>`}
    </div>`;
  }

  /* ---------- Màn chào ---------- */
  function showGate() {
    $('#shell').hidden = true; $('#tabbar').hidden = true;
    const g = $('#gate');
    g.hidden = false;
    g.innerHTML = `<div class="gate"><form class="gate-card" id="join">
      <span style="color:var(--accent)">${I.whisk}</span>
      <div><h1>Chào bạn đến với Sổ tay làm bánh</h1>
      <p>Mọi người trong nhóm đều xem được công thức của nhau. Bạn chỉ sửa và xoá được công thức do chính mình tạo.</p></div>
      <label class="field"><span>Tên hiển thị của bạn</span><input name="name" maxlength="40" required autocomplete="nickname" placeholder="Ví dụ: Lan">
      <span class="hint">Tên này hiện bên cạnh các công thức bạn tạo. Đổi được sau.</span></label>
      <button class="btn pri lg" type="submit">Vào sổ tay</button>
      <div class="gate-note">Bạn được nhận ra nhờ trình duyệt này. Nếu đổi máy hoặc xoá dữ liệu trình duyệt, hãy nhờ admin chuyển công thức cũ sang tài khoản mới.</div>
    </form></div>`;
    setTimeout(() => $('#join [name=name]').focus(), 50);
  }

  function fatal(e) {
    $('#shell').hidden = true; $('#tabbar').hidden = true;
    const g = $('#gate'); g.hidden = false;
    g.innerHTML = `<div class="gate"><div class="gate-card"><h1>Chưa mở được sổ tay</h1><p>${esc(BakingApi.viError(e))}</p><button class="btn pri lg" onclick="location.reload()">Thử lại</button></div></div>`;
  }

  function fillMe() {
    $('#side-avatar').textContent = initial(S.me.name);
    $('#side-name').textContent = S.me.name;
    $('#side-role').textContent = S.me.admin ? 'Admin' : 'Thành viên';
  }

  /* ---------- Dữ liệu ---------- */
  async function reload() {
    const d = await api.load();
    S.recipes = d.recipes; S.lessons = d.lessons;
  }
  let refreshing = false;
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try { await reload(); } catch (e) { refreshing = false; return; }
    refreshing = false;
    const r = parseRoute();
    if (r.name === 'recipes' || r.name === 'lessons') {
      $('#cards').innerHTML = cardsHtml(r.name);
      $('#sub').textContent = subText(r.name);
      updateCounts();
    } else if (['recipe', 'lesson', 'cooking', 'me'].includes(r.name) && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && $('#app').contains(document.activeElement))) {
      render();
    } else updateCounts();
  }
  const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };

  /* ---------- Sự kiện ---------- */
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a, r = parseRoute();
    const rec = r.id && findRecipe(r.id);

    if (a === 'filter') { ui.filter[t.dataset.kind] = t.dataset.v; render(); }
    else if (a === 'pane') { ui.pane = t.dataset.v; render(); }
    else if (a === 'scale') {
      const fl = flourTotal(rec), cur = ui.scale[rec.id] || fl;
      const step = fl >= 1000 ? 100 : 50;
      ui.scale[rec.id] = Math.max(step, Math.round(cur / step) * step + Number(t.dataset.d) * step);
      render();
    }
    else if (a === 'scale-reset') { delete ui.scale[rec.id]; render(); }
    else if (a === 'delete') {
      const kind = t.dataset.kind, x = (kind === 'recipes' ? findRecipe : findLesson)(t.dataset.id);
      if (!x || !(await ask({ title: `Xoá “${x.name || x.title}”?`, text: 'Không hoàn tác được.', ok: 'Xoá', danger: true }))) return;
      try {
        await api.remove(kind, x.id);
        S[kind] = S[kind].filter((y) => y.id !== x.id);
        if (kind === 'recipes') { delete L.cook[x.id]; saveL(); }
        toast('Đã xoá');
        go('#/' + kind);
      } catch (err) { toast(BakingApi.viError(err)); }
    }
    else if (a === 'ing-add') { syncForm(); ui.draft.ingredients.push({ n: '', a: '', u: 'g' }); render(); $$('.ing-row [data-f=n]').pop().focus(); }
    else if (a === 'ing-del') { syncForm(); ui.draft.ingredients.splice(Number(t.dataset.i), 1); render(); }
    else if (a === 'photo-del') { syncForm(); ui.draft.photos.splice(Number(t.dataset.i), 1); render(); }
    else if (a === 'check') { const s = L.cook[r.id]; s.checked[t.dataset.k] = t.checked; saveL(); }
    else if (a === 'cook-prev' || a === 'cook-next') {
      const s = L.cook[r.id], total = cookSteps(rec).length + 1;
      if (a === 'cook-prev') s.step = Math.max(0, s.step - 1);
      else if (s.step < total - 1) s.step++;
      else {
        (L.made[rec.id] = L.made[rec.id] || []).push(Date.now());
        delete L.cook[rec.id]; saveL();
        toast('Tuyệt! Đây là lần thứ ' + L.made[rec.id].length + ' bạn làm món này.');
        return go('#/recipe/' + rec.id);
      }
      saveL(); render();
    }
    else if (a === 'cook-cancel') {
      if (!(await ask({ title: 'Huỷ lần làm này?', text: 'Tiến độ và hẹn giờ sẽ bị xoá, lần này không được tính.', ok: 'Huỷ lần làm', danger: true }))) return;
      delete L.cook[r.id]; saveL(); go('#/recipe/' + r.id);
    }
    else if (a === 't-start' || a === 't-custom') {
      try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (err) { /* bỏ qua */ }
      let m = Number(t.dataset.m);
      if (a === 't-custom') { m = parseFloat(String((await ask({ title: 'Hẹn giờ bao nhiêu phút?', input: true, value: '10', ok: 'Bắt đầu' })) || '').replace(',', '.')); if (!(m > 0)) return; }
      const s = L.cook[r.id];
      s.timer = { step: s.step, end: Date.now() + m * 60000, left: null, fired: false };
      saveL(); render();
    }
    else if (a === 't-pause') { const tm = L.cook[r.id].timer; tm.left = leftMs(tm); tm.end = null; saveL(); render(); }
    else if (a === 't-resume') { const tm = L.cook[r.id].timer; tm.end = Date.now() + tm.left; tm.left = null; saveL(); render(); }
    else if (a === 't-add') { const tm = L.cook[r.id].timer; if (tm.end && !tm.fired) tm.end += 300000; else if (tm.end) { tm.end = Date.now() + 300000; tm.fired = false; } else tm.left += 300000; saveL(); render(); }
    else if (a === 't-stop') { L.cook[r.id].timer = null; saveL(); render(); }
    else if (a === 'theme') { L.theme = t.dataset.v; saveL(); applyTheme(); render(); }
    else if (a === 'copy-id') {
      try { await navigator.clipboard.writeText(S.me.id); toast('Đã sao chép mã'); }
      catch (err) { const sel = getSelection(), rg = document.createRange(); rg.selectNodeContents($('#my-id')); sel.removeAllRanges(); sel.addRange(rg); toast('Hãy bấm sao chép thủ công'); }
    }
    else if (a === 'demo-admin') { api.setAdminMode(t.checked); S.me = await api.session(); fillMe(); render(); }
    else if (a === 'demo-reset') { if (await ask({ title: 'Xoá toàn bộ dữ liệu thử?', text: 'Chỉ xoá dữ liệu trên trình duyệt này.', ok: 'Xoá', danger: true })) { api.reset(); BakingApi.store.removeItem(LKEY); location.hash = ''; location.reload(); } }
  });

  document.addEventListener('input', (e) => {
    const t = e.target, r = parseRoute();
    if (t.id === 'q') {
      ui.q[r.name] = t.value;
      $('#cards').innerHTML = cardsHtml(r.name);
      $('#sub').textContent = subText(r.name);
    } else if (t.id === 'scale-g') {
      const rec = findRecipe(r.id), v = num(t.value.replace(/\./g, ''));
      if (v > 0) ui.scale[rec.id] = v; else delete ui.scale[rec.id];
      $('#ings').innerHTML = ingHtml(rec);
      $('#facts').innerHTML = factsHtml(rec);
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'sort') {
      ui.sort = t.value;
      const r = parseRoute();
      $('#cards').innerHTML = cardsHtml(r.name);
    } else if (t.id === 'import-file') {
      if (t.files[0]) importOld(t.files[0]);
      t.value = '';
    } else if (t.id === 'photo-input') {
      addPhotos(t.files);
    } else if (t.id === 'scale-g') render();
  });

  document.addEventListener('submit', async (e) => {
    const f = e.target;
    e.preventDefault();
    if (f.id === 'form') return submitForm(f);
    const name = String(new FormData(f).get('name') || '').trim().slice(0, 40);
    if (!name) { toast('Hãy nhập tên của bạn'); return; }
    const btn = $('button[type=submit]', f);
    btn.disabled = true;
    try {
      if (f.id === 'join') {
        S.me = await api.join(name);
        await enter();
      } else if (f.id === 'rename') {
        await api.rename(name);
        S.me.name = name; fillMe();
        await reload(); render();
        toast('Đã đổi tên');
      }
    } catch (err) {
      toast(BakingApi.viError(err));
      btn.disabled = false;
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !S.me) return;
    if (parseRoute().name === 'cook') wake(true);
    if (Date.now() - (refresh.last || 0) > 15000) { refresh.last = Date.now(); refresh(); }
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  /* ---------- Khởi động ---------- */
  let entered = false;
  async function enter() {
    $('#gate').hidden = true; $('#gate').innerHTML = '';
    $('#shell').hidden = false; $('#tabbar').hidden = false;
    $$('[data-icon]').forEach((e) => { e.outerHTML = I[e.dataset.icon]; });
    fillMe();
    $('#app').innerHTML = '<div class="page"><p class="hint">Đang tải…</p></div>';
    try { await reload(); } catch (e) { return fatal(e); }
    if (!entered) {
      entered = true;
      api.subscribe(debounce(refresh, 400));
      addEventListener('hashchange', render);
      setInterval(tick, 1000);
    }
    render();
  }

  async function boot() {
    applyTheme();
    if (!BakingApi.LIVE) $('#demo').hidden = false;
    try {
      api = BakingApi.create();
      S.me = await api.session();
    } catch (e) { return fatal(e); }
    if (!S.me || !S.me.name) return showGate();
    enter();
  }
  boot();
})();
