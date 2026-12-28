import * as pdfjs from './lib/pdf.min.mjs'
pdfjs.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.mjs'

const TEXT = {
  en: {
    other: 'العربية', open: 'Open a PDF', recent: 'Recent', none: 'The PDFs you open will be listed here.',
    read: 'Read', mark: 'Highlight', pen: 'Pen', text: 'Text', sign: 'Sign', save: 'Save', undo: 'Undo', back: 'Back', del: 'Delete',
    loading: 'Opening', saving: 'Saving', page: (a, b) => `${a} of ${b}`, go: 'Go to page', goBtn: 'Go',
    signTitle: 'Your signature', draw: 'Draw', seal: 'Name seal', clear: 'Clear', add: 'Add to page', name: 'Your name',
    textTitle: 'Add text', textHint: 'Write here', cancel: 'Cancel',
    saveTitle: 'Save your PDF', saveNote: 'The original file stays as it is.', copy: 'Save a copy', share: 'Share',
    saved: 'Saved', failed: 'It could not be saved. Try another place.', bad: 'This file could not be opened.',
    gone: 'This file was moved or deleted. Open it again.', locked: 'This PDF has a password', unlock: 'Open', wrong: 'Wrong password. Try again.',
    lockedSave: 'PDFs with a password can be read here, but not changed.', leaveTitle: 'Leave without saving?', leave: 'Leave', stay: 'Stay', empty: 'Nothing to save yet.',
  },
  ar: {
    other: 'English', open: 'افتح ملف PDF', recent: 'الأخيرة', none: 'الملفات اللي تفتحها تظهر هنا.',
    read: 'قراءة', mark: 'تمييز', pen: 'قلم', text: 'نص', sign: 'توقيع', save: 'حفظ', undo: 'تراجع', back: 'رجوع', del: 'حذف',
    loading: 'جاري الفتح', saving: 'جاري الحفظ', page: (a, b) => `${a} من ${b}`, go: 'انتقل إلى صفحة', goBtn: 'انتقل',
    signTitle: 'توقيعك', draw: 'ارسم', seal: 'ختم باسمك', clear: 'مسح', add: 'أضف للصفحة', name: 'اسمك',
    textTitle: 'أضف نصًا', textHint: 'اكتب هنا', cancel: 'إلغاء',
    saveTitle: 'احفظ ملفك', saveNote: 'الملف الأصلي يبقى مثل ما هو.', copy: 'احفظ نسخة', share: 'مشاركة',
    saved: 'تم الحفظ', failed: 'تعذّر الحفظ. جرّب مكانًا ثانيًا.', bad: 'تعذّر فتح هذا الملف.',
    gone: 'الملف انتقل أو انحذف. افتحه من جديد.', locked: 'هذا الملف عليه كلمة مرور', unlock: 'افتح', wrong: 'كلمة المرور غلط. حاول مرة ثانية.',
    lockedSave: 'الملف اللي عليه كلمة مرور تقدر تقراه هنا، بس ما تقدر تعدّله.', leaveTitle: 'تطلع بدون حفظ؟', leave: 'اطلع', stay: 'خلّك هنا', empty: 'ما فيه شيء ينحفظ للحين.',
  },
}
const ICON = {
  read: '<path d="M4 5c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1zM13 6v15"/>',
  mark: '<path d="M5 22h16M8 17l-1-4 9-9 5 5-9 9z"/>',
  pen: '<path d="M4 22l2-6L18 4l4 4L10 20z"/>',
  text: '<path d="M5 7V5h16v2M13 5v16M10 21h6"/>',
  sign: '<circle cx="13" cy="13" r="9"/><circle cx="13" cy="13" r="2.5" fill="currentColor"/>',
  undo: '<path d="M9 6L4 11l5 5M4 11h11a6 6 0 010 12h-3"/>',
  back: '<path d="M16 5l-8 8 8 8"/>', fwd: '<path d="M10 5l8 8-8 8"/>',
}
const svg = (n) => `<svg viewBox="0 0 26 26" aria-hidden="true">${ICON[n]}</svg>`
const $ = (s, r = document) => r.querySelector(s)
const NS = 'http://www.w3.org/2000/svg'
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} },
}
const phone = window.Phone // the Android side; absent in a plain browser
let lang = store.get('lang', navigator.language.startsWith('ar') ? 'ar' : 'en')
let t = TEXT[lang]
let doc = null // { pdf, bytes, name, uri, pages:[{w,h,vp,el,svg,items,x,y}], locked }
let zoom = 1
let tool = 'read'
let color = { mark: '#ffd23f', pen: '#3f4e63' }
let picked = null // { page, item }
let history = []
let dirty = false
let ticket = 0

/* ---------- small helpers ---------- */
function toast(text) {
  const e = $('#toast'); e.textContent = text; e.hidden = false
  clearTimeout(toast.t); toast.t = setTimeout(() => (e.hidden = true), 3200)
}
const busy = (text) => { $('#wait').hidden = !text; $('#wait p').textContent = text || '' }
function sheet(html) { $('#sheet').innerHTML = html; $('#sheet').hidden = $('#shade').hidden = false; return $('#sheet') }
let onClose = null
function closeSheet() { $('#sheet').hidden = $('#shade').hidden = true; const f = onClose; onClose = null; f?.() }
$('#shade').onclick = closeSheet
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/* ---------- words and home ---------- */
function words() {
  t = TEXT[lang]
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  $('#lang').textContent = t.other
  $('#open span').textContent = t.open
  $('#rt').textContent = t.recent
  const list = store.get('recent', [])
  $('#recent').innerHTML = list.length ? list.map((r, i) => `<li><button data-i="${i}"><b>${esc(r.name)}</b><small>${new Date(r.at).toLocaleDateString(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en', { day: 'numeric', month: 'long' })}</small></button></li>`).join('') : `<p>${t.none}</p>`
  $('#recent').querySelectorAll('button').forEach((b) => (b.onclick = () => { busy(t.loading); phone?.load(list[b.dataset.i].uri) }))
  $('#back').innerHTML = svg(lang === 'ar' ? 'fwd' : 'back'); $('#back').ariaLabel = t.back
  $('#undo').innerHTML = svg('undo'); $('#undo').ariaLabel = t.undo
  $('#save').textContent = t.save
  $('#tools').innerHTML = ['read', 'mark', 'pen', 'text', 'sign'].map((n) => `<button data-n="${n}">${svg(n)}${t[n]}</button>`).join('')
  $('#tools').querySelectorAll('button').forEach((b) => (b.onclick = () => choose(b.dataset.n)))
  showTool()
}
$('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; store.set('lang', lang); words() }
$('#open').onclick = () => {
  if (phone) return phone.open()
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/pdf' })
  i.onchange = async () => i.files[0] && start(new Uint8Array(await i.files[0].arrayBuffer()), i.files[0].name)
  i.click()
}

/* ---------- opening ---------- */
// called by Android once a file was picked, shared or tapped in another app
window.onFile = async (f) => {
  busy(t.loading)
  try {
    const res = await fetch('/doc?' + Date.now())
    if (!res.ok) throw 0
    await start(new Uint8Array(await res.arrayBuffer()), f.name, f.keep ? f.uri : null)
  } catch { busy(); toast(t.bad) }
}
window.onGone = (uri) => {
  busy(); store.set('recent', store.get('recent', []).filter((r) => r.uri !== uri)); words(); toast(t.gone)
}
async function start(bytes, name, uri) {
  busy(t.loading)
  const mine = ++ticket
  let locked = false
  const task = pdfjs.getDocument({ data: bytes.slice(), cMapUrl: 'lib/cmaps/', cMapPacked: true, standardFontDataUrl: 'lib/standard_fonts/', wasmUrl: 'lib/wasm/', iccUrl: 'lib/iccs/', isEvalSupported: false })
  task.onPassword = (give, why) => {
    locked = true; busy()
    const s = sheet(`<h3>${t.locked}</h3>${why === 2 ? `<p>${t.wrong}</p>` : ''}<input type="password" id="pw" autocomplete="off"><div class="row"><button class="quiet" id="no">${t.cancel}</button><button id="yes">${t.unlock}</button></div>`)
    onClose = () => task.destroy()
    $('#yes', s).onclick = () => { const v = $('#pw').value; onClose = null; closeSheet(); busy(t.loading); give(v) }
    $('#no', s).onclick = closeSheet
    $('#pw').focus()
  }
  let pdf
  try { pdf = await task.promise } catch { busy(); if ($('#view').hidden || mine === ticket) toast(t.bad); return }
  if (mine !== ticket) return task.destroy()
  doc?.task.destroy()
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const p = await pdf.getPage(i)
    const vp = p.getViewport({ scale: 1 })
    pages.push({ p, vp, w: vp.width, h: vp.height, items: [] })
  }
  doc = { pdf, task, bytes, name: name || 'document.pdf', locked, pages }
  history = []; dirty = false; picked = null; zoom = 1
  if (uri) store.set('recent', [{ uri, name: doc.name, at: Date.now() }, ...store.get('recent', []).filter((r) => r.uri !== uri)].slice(0, 12))
  $('#home').hidden = true; $('#view').hidden = false
  $('#name bdi').textContent = doc.name.replace(/\.pdf$/i, '')
  $('#pages').innerHTML = ''
  pages.forEach((g, i) => {
    g.el = Object.assign(document.createElement('div'), { className: 'page' }); g.el.dataset.i = i
    g.svg = document.createElementNS(NS, 'svg'); g.svg.setAttribute('viewBox', `0 0 ${g.w} ${g.h}`); g.svg.setAttribute('preserveAspectRatio', 'none')
    g.el.append(g.svg); $('#pages').append(g.el)
  })
  choose('read'); layout(); $('#scroll').scrollTop = 0; busy()
}

/* ---------- layout and drawing of pages ---------- */
const GAP = 10
function layout() {
  if (!doc) return
  const box = $('#scroll')
  const wide = Math.max(...doc.pages.map((g) => g.w))
  const fit = (box.clientWidth - GAP * 2) / wide
  const s = (doc.scale = fit * zoom)
  let y = GAP
  const full = Math.max(box.clientWidth, wide * s + GAP * 2)
  for (const g of doc.pages) {
    const w = g.w * s, h = g.h * s
    g.y = y; g.x = (full - w) / 2
    Object.assign(g.el.style, { left: g.x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' })
    y += h + GAP
  }
  Object.assign($('#pages').style, { width: full + 'px', height: y + 'px' })
  paint()
}
function paint() {
  if (!doc) return
  const box = $('#scroll'), top = box.scrollTop, bottom = top + box.clientHeight
  let now = 0
  doc.pages.forEach((g, i) => {
    const h = g.h * doc.scale
    if (g.y < top + box.clientHeight / 2) now = i
    if (g.y + h > top - 900 && g.y < bottom + 900) draw(g)
    else if (g.canvas) { g.job?.cancel(); g.canvas.width = 0; g.canvas.remove(); g.canvas = null; g.at = 0 }
  })
  doc.now = now
  $('#pageno').textContent = t.page(now + 1, doc.pages.length)
}
async function draw(g) {
  // a phone runs out of memory long before it runs out of zoom
  const want = Math.min(doc.scale * devicePixelRatio, Math.sqrt(9e6 / (g.w * g.h)))
  if (g.at === want) return
  g.at = want; g.job?.cancel()
  const vp = g.p.getViewport({ scale: want })
  const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height)
  const job = (g.job = g.p.render({ canvas: c, viewport: vp }))
  try { await job.promise } catch { return }
  if (g.job !== job || g.at !== want) return
  if (g.canvas) { g.canvas.width = 0; g.canvas.remove() }
  g.canvas = c; g.el.prepend(c)
}
let raf = 0
$('#scroll').addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint) }, { passive: true })
new ResizeObserver(() => doc && !$('#view').hidden && layout()).observe($('#scroll'))

/* ---------- marks on a page ---------- */
const line = (p) => p.length < 2 ? `M${p[0].x} ${p[0].y}l.01 0` : p.reduce((d, q, i) => i ? `${d}Q${p[i - 1].x} ${p[i - 1].y} ${(p[i - 1].x + q.x) / 2} ${(p[i - 1].y + q.y) / 2}` : `M${q.x} ${q.y}`, '') + `L${p.at(-1).x} ${p.at(-1).y}`
function show(g) {
  g.svg.innerHTML = g.items.map((m) => m.src
    ? `<image href="${m.src}" x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" preserveAspectRatio="none"/>`
    : `<path class="${m.kind}" d="${line(m.pts)}" stroke="${m.color}" stroke-width="${m.w}" fill="none"/>`).join('')
  g.el.classList.toggle('has', g.items.length > 0)
  if (picked?.page === g) {
    const m = picked.item, r = 11 / doc.scale
    g.svg.insertAdjacentHTML('beforeend', `<rect class="pick" x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}"/><circle class="knob" cx="${m.x + m.w}" cy="${m.y + m.h}" r="${r}"/>`)
  }
}
function change(g, items) { history.push([g, g.items]); g.items = items; dirty = true; show(g); $('#undo').disabled = false }
$('#undo').onclick = () => {
  const last = history.pop(); if (!last) return
  const old = picked?.page; picked = null
  last[0].items = last[1]; show(last[0]); if (old && old !== last[0]) show(old)
  dirty = history.length > 0; showTool()
}
function pick(page, item) {
  const old = picked; picked = item ? { page, item } : null
  if (old) show(old.page); if (picked) show(page)
  showTool()
}
const COLORS = { mark: ['#ffd23f', '#a9d18e', '#f2a7a0', '#9fc3e6'], pen: ['#3f4e63', '#2b2a27', '#9e3d32', '#5f7052'] }
function choose(n) {
  if (doc?.locked && n !== 'read') return toast(t.lockedSave)
  if (n === 'text') { tool = 'read'; pick(); return textSheet() }
  if (n === 'sign') { tool = 'read'; pick(); return signSheet() }
  tool = n; pick()
}
function showTool() {
  $('#tools').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.n === tool))
  $('#scroll').classList.toggle('draw', tool !== 'read')
  $('#undo').disabled = !history.length
  const o = $('#opts'); o.hidden = tool === 'read' && !picked
  if (picked) {
    o.innerHTML = `<button class="del">${t.del}</button>`
    $('.del', o).onclick = () => { const { page, item } = picked; picked = null; change(page, page.items.filter((m) => m !== item)); showTool() }
  } else if (COLORS[tool]) {
    o.innerHTML = COLORS[tool].map((c) => `<button class="c${c === color[tool] ? ' on' : ''}" style="--c:${c}" aria-label="${c}"></button>`).join('')
    o.querySelectorAll('.c').forEach((b, i) => (b.onclick = () => { color[tool] = COLORS[tool][i]; showTool() }))
  }
}

/* ---------- fingers ---------- */
const fingers = new Map()
let act = null // what the current touch is doing
const at = (e, g) => { const r = g.el.getBoundingClientRect(); return { x: (e.clientX - r.left) / doc.scale, y: (e.clientY - r.top) / doc.scale } }
const box = $('#scroll')
function pinchState() {
  const [a, b] = [...fingers.values()], r = box.getBoundingClientRect()
  return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top }
}
box.addEventListener('touchstart', (e) => { if (e.touches.length > 1 || act?.item || tool !== 'read') e.preventDefault() }, { passive: false })
box.addEventListener('touchmove', (e) => { if (act && act.kind !== 'tap') e.preventDefault() }, { passive: false })
box.addEventListener('pointerdown', (e) => {
  if (!doc) return
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (fingers.size === 2) {
    if (act?.path) act.path.remove()
    if (act?.item) { Object.assign(act.item, act.from); show(act.page) }
    const p = pinchState()
    act = { kind: 'pinch', ...p, sx: box.scrollLeft, sy: box.scrollTop, k: 1, nx: p.x, ny: p.y }
    return
  }
  if (fingers.size > 2) return
  const el = e.target.closest('.page'), g = el && doc.pages[el.dataset.i]
  if (tool !== 'read') {
    if (!g) return
    const path = document.createElementNS(NS, 'path')
    const w = tool === 'mark' ? 14 : 2.2
    path.setAttribute('class', tool); path.setAttribute('stroke', color[tool]); path.setAttribute('stroke-width', w)
    g.svg.append(path)
    act = { kind: 'ink', page: g, path, pts: [at(e, g)], w }
    path.setAttribute('d', line(act.pts))
    return
  }
  if (g && picked?.page === g) {
    const p = at(e, g), m = picked.item, r = 26 / doc.scale
    const knob = Math.hypot(p.x - m.x - m.w, p.y - m.y - m.h) < r
    if (knob || (p.x > m.x && p.x < m.x + m.w && p.y > m.y && p.y < m.y + m.h)) {
      act = { kind: knob ? 'size' : 'move', page: g, item: m, p, from: { x: m.x, y: m.y, w: m.w, h: m.h } }
      return
    }
  }
  act = { kind: 'tap', page: g, x: e.clientX, y: e.clientY, e }
})
box.addEventListener('pointermove', (e) => {
  if (!fingers.has(e.pointerId)) return
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (!act) return
  if (act.kind === 'pinch' && fingers.size >= 2) {
    const n = pinchState()
    act.k = Math.min(6 / zoom, Math.max(1 / zoom, n.d / act.d)); act.nx = n.x; act.ny = n.y
    const cx = act.sx + act.x, cy = act.sy + act.y
    $('#pages').style.transform = `translate(${n.x - act.x + cx * (1 - act.k)}px,${n.y - act.y + cy * (1 - act.k)}px) scale(${act.k})`
  } else if (act.kind === 'ink') {
    const p = at(e, act.page), q = act.pts.at(-1)
    if (Math.hypot(p.x - q.x, p.y - q.y) * doc.scale < 2) return
    act.pts.push(p); act.path.setAttribute('d', line(act.pts))
  } else if (act.kind === 'move') {
    const p = at(e, act.page); act.item.x = act.from.x + p.x - act.p.x; act.item.y = act.from.y + p.y - act.p.y; act.did = true; show(act.page)
  } else if (act.kind === 'size') {
    const p = at(e, act.page), k = Math.max(24 / act.from.w, (act.from.w + p.x - act.p.x) / act.from.w)
    act.item.w = act.from.w * k; act.item.h = act.from.h * k; act.did = true; show(act.page)
  } else if (act.kind === 'tap' && Math.hypot(e.clientX - act.x, e.clientY - act.y) > 9) act.moved = true
})
function up(e) {
  fingers.delete(e.pointerId)
  const a = act
  if (!a || (a.kind === 'pinch' && fingers.size)) { if (a?.kind === 'pinch' && fingers.size === 1) endPinch(a); return }
  act = null
  if (a.kind === 'pinch') return endPinch(a)
  if (a.kind === 'ink') {
    a.path.remove()
    if (e.type === 'pointercancel') return
    // a highlight that is nearly level becomes level, like a real marker along a ruler
    const f = a.pts[0], l = a.pts.at(-1)
    if (tool === 'mark' && Math.abs(l.x - f.x) > 20 && Math.max(...a.pts.map((p) => Math.abs(p.y - f.y))) < 14) { const y = (f.y + l.y) / 2; a.pts = [{ x: f.x, y }, { x: l.x, y }] }
    change(a.page, [...a.page.items, { kind: tool, color: color[tool], w: a.w, pts: a.pts }])
  } else if (a.item) {
    if (a.did) { const moved = { ...a.item }; Object.assign(a.item, a.from); const items = a.page.items.map((m) => (m === a.item ? moved : m)); picked = { page: a.page, item: moved }; change(a.page, items) }
  } else if (a.kind === 'tap' && !a.moved && e.type === 'pointerup') {
    if (a.page) {
      const p = at(e, a.page)
      const hit = a.page.items.findLast((m) => m.src && p.x > m.x && p.x < m.x + m.w && p.y > m.y && p.y < m.y + m.h)
      if (hit && !doc.locked) return pick(a.page, hit)
    }
    if (picked) pick()
  }
}
function endPinch(a) {
  act = null
  $('#pages').style.transform = ''
  const cx = a.sx + a.x, cy = a.sy + a.y
  const old = doc.scale
  // keep the point between the fingers where it is: gaps between pages do not scale, so go through the page
  const g = doc.pages.findLast((q) => q.y <= cy) || doc.pages[0]
  const px = (cx - g.x) / old, py = (cy - g.y) / old
  zoom = Math.min(6, Math.max(1, zoom * a.k)); layout()
  box.scrollLeft = g.x + px * doc.scale - a.nx; box.scrollTop = g.y + py * doc.scale - a.ny
  if (picked) show(picked.page)
  paint()
}
box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up)

/* ---------- text, signature, seal ---------- */
function place(src, w, h, share) {
  const g = doc.pages[doc.now], k = Math.min((g.w * share) / w, (g.h * 0.4) / h)
  const mid = (box.scrollTop + box.clientHeight / 2 - g.y) / doc.scale
  const midx = Math.min(g.w, Math.max(0, (box.scrollLeft + box.clientWidth / 2 - g.x) / doc.scale))
  const m = { src, w: w * k, h: h * k }
  m.x = Math.min(g.w - m.w, Math.max(0, midx - m.w / 2)); m.y = Math.min(g.h - m.h, Math.max(0, mid - m.h / 2))
  change(g, [...g.items, m]); pick(g, m)
}
function textSheet() {
  showTool()
  const s = sheet(`<h3>${t.textTitle}</h3><textarea id="tx" rows="3" dir="auto" placeholder="${t.textHint}"></textarea><div class="row"><button class="quiet" id="no">${t.cancel}</button><button id="yes">${t.add}</button></div>`)
  $('#tx').focus()
  $('#no', s).onclick = closeSheet
  $('#yes', s).onclick = async () => {
    const lines = $('#tx').value.replace(/\s+$/, '').split('\n'); closeSheet()
    if (!lines.join('').trim()) return
    await document.fonts.load('400 64px Plex', lines.join(' ')).catch(() => {})
    const c = document.createElement('canvas'), x = c.getContext('2d'), F = '400 64px Plex,sans-serif'
    x.font = F
    const w = Math.ceil(Math.max(...lines.map((l) => x.measureText(l).width))) + 24, h = lines.length * 92 + 16
    c.width = w; c.height = h; x.font = F; x.fillStyle = '#2b2a27'; x.textBaseline = 'middle'
    const rtl = /^[^A-Za-z]*[\u0590-\u08ff]/.test(lines.find((l) => l.trim()))
    x.direction = rtl ? 'rtl' : 'ltr'; x.textAlign = rtl ? 'right' : 'left'
    lines.forEach((l, i) => x.fillText(l, rtl ? w - 12 : 12, 54 + i * 92))
    place(c.toDataURL(), w, h, Math.min(0.8, w / 64 * 14 / doc.pages[doc.now].w))
  }
}
function sealCanvas(name) {
  const c = document.createElement('canvas'); c.width = c.height = 480
  const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = '#9e3d32'
  x.lineWidth = 22; x.beginPath(); x.arc(240, 240, 222, 0, 7); x.stroke()
  x.lineWidth = 5; x.beginPath(); x.arc(240, 240, 196, 0, 7); x.stroke()
  const ws = name.trim().split(/\s+/).filter(Boolean).slice(0, 3)
  if (!ws.length) return c
  let size = 150
  const fits = () => { x.font = `600 ${size}px Plex,sans-serif`; const lh = size * 1.18, top = -((ws.length - 1) * lh) / 2; return ws.every((w, i) => { const y = Math.abs(top + i * lh) + size * 0.42; return y < 176 && x.measureText(w).width / 2 < Math.sqrt(178 ** 2 - Math.min(y, 170) ** 2) }) }
  while (size > 26 && !fits()) size -= 4
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = /[\u0590-\u08ff]/.test(name) ? 'rtl' : 'ltr'
  ws.forEach((w, i) => x.fillText(w, 240, 246 + (i - (ws.length - 1) / 2) * size * 1.18))
  return c
}
function signSheet(tab = store.get('tab', 'draw')) {
  showTool(); store.set('tab', tab)
  const s = sheet(`<h3>${t.signTitle}</h3><div class="tabs"><button data-t="draw">${t.draw}</button><button data-t="seal">${t.seal}</button></div><div id="body"></div><div class="row"><button class="quiet" id="no">${tab === 'draw' ? t.clear : t.cancel}</button><button id="yes">${t.add}</button></div>`)
  s.querySelectorAll('[data-t]').forEach((b) => { b.classList.toggle('on', b.dataset.t === tab); b.onclick = () => signSheet(b.dataset.t) })
  if (tab === 'seal') {
    $('#body').innerHTML = `<canvas class="stamp" width="480" height="480"></canvas><input id="nm" dir="auto" maxlength="40" placeholder="${t.name}">`
    const inp = $('#nm'); inp.value = store.get('sealName', '')
    const show = async () => { await document.fonts.load('600 64px Plex', inp.value || 'a').catch(() => {}); const c = $('.stamp'); if (!c) return; const x = c.getContext('2d'); x.clearRect(0, 0, 480, 480); x.drawImage(sealCanvas(inp.value), 0, 0) }
    inp.oninput = show; show()
    $('#no').onclick = closeSheet
    $('#yes').onclick = () => { if (!inp.value.trim()) return inp.focus(); store.set('sealName', inp.value.trim()); closeSheet(); place(sealCanvas(inp.value).toDataURL(), 480, 480, 0.24) }
    return
  }
  $('#body').innerHTML = '<canvas id="pad"></canvas>'
  const c = $('#pad'), r = c.getBoundingClientRect(), k = 3
  c.width = r.width * k; c.height = r.height * k
  let strokes = store.get('ink', []), cur = null
  const all = () => {
    const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.lineWidth = 3.2 * k; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#2b2a27'
    for (const p of strokes) x.stroke(new Path2D(line(p.map((q) => ({ x: q.x * k, y: q.y * k })))))
    $('#yes').disabled = !strokes.length
  }
  const pt = (e) => { const b = c.getBoundingClientRect(); return { x: Math.round((e.clientX - b.left) * 10) / 10, y: Math.round((e.clientY - b.top) * 10) / 10 } }
  // no scroll or fling may start here, or the next tap is swallowed
  for (const n of ['touchstart', 'touchmove']) c.addEventListener(n, (e) => e.preventDefault(), { passive: false })
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); cur = [pt(e)]; strokes.push(cur); all() }
  c.onpointermove = (e) => { if (cur) { cur.push(pt(e)); all() } }
  c.onpointerup = c.onpointercancel = () => (cur = null)
  all()
  $('#no').onclick = () => { strokes = []; store.set('ink', []); all() }
  $('#yes').onclick = () => {
    store.set('ink', strokes)
    const p = strokes.flat(), x0 = Math.min(...p.map((q) => q.x)) - 4, y0 = Math.min(...p.map((q) => q.y)) - 4, w = Math.max(...p.map((q) => q.x)) + 4 - x0, h = Math.max(...p.map((q) => q.y)) + 4 - y0
    const o = document.createElement('canvas'); o.width = w * k; o.height = h * k
    o.getContext('2d').drawImage(c, -x0 * k, -y0 * k); closeSheet(); place(o.toDataURL(), w, h, 0.36)
  }
}

/* ---------- page jump ---------- */
$('#pageno').onclick = () => {
  const s = sheet(`<h3>${t.go}</h3><input id="pg" type="number" inputmode="numeric" min="1" max="${doc.pages.length}" value="${doc.now + 1}"><div class="row"><button class="quiet" id="no">${t.cancel}</button><button id="yes">${t.goBtn}</button></div>`)
  $('#pg').focus(); $('#pg').select()
  $('#no', s).onclick = closeSheet
  $('#yes', s).onclick = () => { const n = Math.min(doc.pages.length, Math.max(1, +$('#pg').value || 1)); closeSheet(); box.scrollTop = doc.pages[n - 1].y - GAP }
}

/* ---------- saving ---------- */
const rgb = (h) => PDFLib.rgb(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255))
export async function build() {
  const L = PDFLib
  if (!doc.pages.some((g) => g.items.length)) return doc.bytes
  const out = await L.PDFDocument.load(doc.bytes, { updateMetadata: false })
  const pics = new Map()
  for (const [i, g] of doc.pages.entries()) {
    if (!g.items.length) continue
    const page = out.getPage(i), pt = (x, y) => { const [a, b] = g.vp.convertToPdfPoint(x, y); return { x: a, y: b } }
    const unit = (() => { const a = pt(0, 0), b = pt(1, 0); return Math.hypot(a.x - b.x, a.y - b.y) })()
    const marker = page.node.newExtGState('JabndiMark', out.context.obj({ Type: 'ExtGState', BM: 'Multiply' }))
    for (const m of g.items) {
      if (m.src) {
        if (!pics.has(m.src)) pics.set(m.src, await out.embedPng(m.src))
        const a = pt(m.x, m.y + m.h), b = pt(m.x + m.w, m.y + m.h)
        page.drawImage(pics.get(m.src), { x: a.x, y: a.y, width: m.w * unit, height: m.h * unit, rotate: L.radians(Math.atan2(b.y - a.y, b.x - a.x)) })
        continue
      }
      const p = m.pts.map((q) => pt(q.x, q.y))
      const ops = [L.pushGraphicsState(), L.setLineWidth(m.w * unit), L.setLineCap(1), L.setLineJoin(1), L.setStrokingColor(rgb(m.color))]
      if (m.kind === 'mark') ops.push(L.setGraphicsState(marker))
      ops.push(L.moveTo(p[0].x, p[0].y))
      if (p.length < 2) ops.push(L.lineTo(p[0].x + 0.01, p[0].y))
      for (let k = 1; k < p.length; k++) ops.push(L.lineTo((p[k - 1].x + p[k].x) / 2, (p[k - 1].y + p[k].y) / 2), ...(k === p.length - 1 ? [L.lineTo(p[k].x, p[k].y)] : []))
      page.pushOperators(...ops, L.stroke(), L.popGraphicsState())
    }
  }
  return out.save()
}
$('#save').onclick = () => {
  if (doc.locked) return toast(t.lockedSave)
  pick()
  const s = sheet(`<h3>${t.saveTitle}</h3><p>${t.saveNote}</p><div class="stack"><button id="cp">${t.copy}</button><button id="sh" class="quiet">${t.share}</button></div>`)
  $('#cp', s).onclick = () => give('copy'); $('#sh', s).onclick = () => give('share')
}
async function give(how) {
  closeSheet(); busy(t.saving)
  await new Promise((r) => setTimeout(r, 30))
  try {
    const bytes = await build(), name = doc.name.replace(/\.pdf$/i, '') + (dirty ? (lang === 'ar' ? ' - معدّل' : ' - edited') : '') + '.pdf'
    if (!phone) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); a.download = name; a.click(); return onSaved(true) }
    phone.begin()
    for (let i = 0; i < bytes.length; i += 393216) { let s = ''; const part = bytes.subarray(i, i + 393216); for (let j = 0; j < part.length; j += 8192) s += String.fromCharCode(...part.subarray(j, j + 8192)); if (!phone.append(btoa(s))) throw 0 }
    phone.finish(how, name)
    if (how === 'share') busy()
  } catch { busy(); toast(t.failed) }
}
// ok: true saved, false failed, null the person closed the picker
window.onSaved = (ok) => { busy(); if (ok) { dirty = false; toast(t.saved) } else if (ok === false) toast(t.failed) }

/* ---------- leaving ---------- */
function leave() {
  ticket++; doc?.task.destroy(); doc = null; $('#pages').innerHTML = ''; $('#view').hidden = true; $('#home').hidden = false; words()
}
// Android's back gesture. True: handled here. False: close the app.
window.onBack = () => {
  if (!$('#sheet').hidden) { closeSheet(); return true }
  if ($('#view').hidden) return false
  if (picked) { pick(); return true }
  if (tool !== 'read') { choose('read'); return true }
  if (!dirty) { leave(); return true }
  const s = sheet(`<h3>${t.leaveTitle}</h3><div class="row"><button class="quiet" id="yes">${t.leave}</button><button id="no">${t.stay}</button></div>`)
  $('#yes', s).onclick = () => { closeSheet(); leave() }; $('#no', s).onclick = closeSheet
  return true
}
$('#back').onclick = () => window.onBack()
window.hanko = { start, build, get doc() { return doc } }
words()
phone?.ready()
