// The first screen: pick a file, start a new one, and keep it saved. The editor itself runs in a frame.
const APP = window.APP // { id, dir, name, ext, mime }
const TEXT = {
  en: { other: 'العربية', open: 'Open a file', new: { docs: 'New document', sheets: 'New sheet', slides: 'New slides' }[APP.dir], recent: 'Recent', none: 'The files you open will be listed here.', loading: 'Opening', saving: 'Saving', untitled: 'Untitled',
    saveTitle: 'Save your file', over: 'Save', copy: 'Save a copy', share: 'Share', saved: 'Saved', failed: 'It could not be saved. Try “Save a copy”.', bad: 'This file could not be opened.', type: `Jabndi ${APP.name} opens ${APP.ext.toUpperCase()} files.`, gone: 'This file was moved or deleted. Open it again.', leaveTitle: 'Leave without saving?', leave: 'Leave', stay: 'Save first' },
  ar: { other: 'English', open: 'افتح ملف', new: { docs: 'مستند جديد', sheets: 'جدول جديد', slides: 'عرض جديد' }[APP.dir], recent: 'الأخيرة', none: 'الملفات اللي تفتحها تظهر هنا.', loading: 'جاري الفتح', saving: 'جاري الحفظ', untitled: 'بدون عنوان',
    saveTitle: 'احفظ ملفك', over: 'حفظ', copy: 'احفظ نسخة', share: 'مشاركة', saved: 'تم الحفظ', failed: 'تعذّر الحفظ. جرّب «احفظ نسخة».', bad: 'تعذّر فتح هذا الملف.', type: `هذا التطبيق يفتح ملفات ${APP.ext.toUpperCase()}.`, gone: 'الملف انتقل أو انحذف. افتحه من جديد.', leaveTitle: 'تطلع بدون حفظ؟', leave: 'اطلع', stay: 'احفظ أول' },
}
const $ = (s) => document.querySelector(s)
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
const phone = window.Phone
let lang = store.get('lang', navigator.language.startsWith('ar') ? 'ar' : 'en'), t = TEXT[lang], file = null, onClose = null, working = false
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const editor = () => $('#stage iframe')?.contentWindow?.phoneEditor

function toast(text) { const e = $('#toast'); e.textContent = text; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (e.hidden = true), 3000) }
const busy = (text) => { $('#wait').hidden = !text; $('#wait p').textContent = text || '' }
function closeSheet() { $('#sheet').hidden = $('#shade').hidden = true; const f = onClose; onClose = null; f?.() }
function ask(title, list) {
  const box = $('#sheet'); box.innerHTML = `<h3>${title}</h3><div class="stack"></div>`
  for (const [label, act, cls] of list) { const b = document.createElement('button'); b.textContent = label; b.className = cls || ''; b.onclick = () => { onClose = null; closeSheet(); act() }; box.lastChild.append(b) }
  box.hidden = $('#shade').hidden = false
}
$('#shade').onclick = closeSheet

function words() {
  t = TEXT[lang]; document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = 'Jabndi ' + APP.name
  document.documentElement.style.setProperty('--seal', APP.color); $('#logo').src = `img/jabndi-${APP.id}.svg`; $('h1 bdi').textContent = 'Jabndi ' + APP.name
  $('#lang').textContent = t.other; $('#open span').textContent = t.open; $('#new span').textContent = t.new; $('#rt').textContent = t.recent
  const list = store.get('recent', [])
  $('#recent').innerHTML = list.length ? list.map((r, i) => `<li><button data-i="${i}"><b>${esc(r.name)}</b><small>${new Date(r.at).toLocaleDateString(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en', { day: 'numeric', month: 'long' })}</small></button></li>`).join('') : `<p>${t.none}</p>`
  $('#recent').querySelectorAll('button').forEach((b) => (b.onclick = () => { busy(t.loading); phone?.load(list[b.dataset.i].uri) }))
}
const remember = (name, uri) => { store.set('recent', [{ name, uri, at: Date.now() }, ...store.get('recent', []).filter((r) => r.uri !== uri)].slice(0, 20)); words() }

function start(bytes, name, uri, write) {
  const ext = name.split('.').pop().toLowerCase()
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b)) { busy(); return toast(t.type) }
  if (ext !== APP.ext) name += '.' + APP.ext
  file = { name, uri, write }
  window.phoneFile = { name: name.replace(/[/\\]/g, '_'), bytes, lang }
  busy(t.loading); $('#stage').innerHTML = ''; $('#stage').hidden = false; $('#home').hidden = true
  const f = document.createElement('iframe'); f.src = APP.dir + '/index.html'; $('#stage').append(f)
}
window.shell = { opened() { busy(); if (file?.keep) remember(file.name, file.uri) }, failed() { shut(); toast(t.bad) }, save, back: leave }
function shut() { $('#stage').innerHTML = ''; $('#stage').hidden = true; $('#home').hidden = false; file = window.phoneFile = null; busy(); words() }

async function save() {
  if (working || !file) return
  working = true; busy(t.saving); let ok = false
  try { await editor().write(); ok = true } catch (e) { console.error(e) } finally { busy(); working = false }
  if (!ok) return toast(t.failed)
  const list = [[t.copy, () => send('copy'), file.write ? 'quiet' : ''], [t.share, () => send('share'), 'quiet']]
  if (file.write) list.unshift([t.over, () => send('over')])
  ask(t.saveTitle, list)
}
let after = null
async function send(how) {
  const b = editor().bytes(); if (b.length < 100) return toast(t.failed)
  if (!phone) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b])); a.download = file.name; a.click(); return }
  busy(t.saving); await new Promise((r) => setTimeout(r, 30)); phone.begin()
  for (let i = 0; i < b.length; i += 393216) { let s = ''; const p = b.subarray(i, i + 393216); for (let k = 0; k < p.length; k += 8192) s += String.fromCharCode.apply(null, p.subarray(k, k + 8192)); if (!phone.append(btoa(s))) { busy(); return toast(t.failed) } }
  if (how === 'share') busy()
  phone.finish(how, file.name)
}
async function leave() {
  if (working || !file) return
  working = true; let changed = false
  try { changed = await editor().changed() } catch {} finally { working = false }
  if (!changed) return shut()
  ask(t.leaveTitle, [[t.stay, save], [t.leave, shut, 'quiet']])
}

/* ---------- called by Android ---------- */
window.onFile = async ({ name, uri, keep, write }) => {
  const go = async () => {
    busy(t.loading)
    try { const r = await fetch('/doc?' + Date.now()); if (!r.ok) throw 0; start(new Uint8Array(await r.arrayBuffer()), name, uri, write); if (keep && file) file.keep = true } catch { busy(); toast(t.bad) }
  }
  if (!file) return go()
  let changed = true; try { changed = await editor().changed() } catch {}
  if (changed) { ask(t.leaveTitle, [[t.stay, save], [t.leave, () => { shut(); go() }, 'quiet']]) } else { shut(); go() }
}
window.onGone = (uri) => { busy(); store.set('recent', store.get('recent', []).filter((r) => r.uri !== uri)); words(); toast(t.gone) }
window.onSaved = (ok, name, uri) => {
  busy(); if (ok === null) return
  toast(ok ? t.saved : t.failed)
  if (ok && file) { editor()?.kept(); if (uri) { file.name = name; file.uri = uri; file.write = true; const w = $('#stage iframe')?.contentDocument.querySelector('#ptop bdi'); if (w) w.textContent = name } if (file.uri) remember(file.name, file.uri) }
}
window.onBack = () => { if (!$('#sheet').hidden) { closeSheet(); return true } if (!file) return false; if (!$('#wait').hidden) return true; if (!editor()?.back()) leave(); return true }

$('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; store.set('lang', lang); words() }
$('#open').onclick = () => {
  if (phone) return phone.open()
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.' + APP.ext }); i.onchange = async () => i.files[0] && start(new Uint8Array(await i.files[0].arrayBuffer()), i.files[0].name); i.click()
}
$('#new').onclick = async () => { busy(t.loading); start(new Uint8Array(await (await fetch('blank.' + APP.ext)).arrayBuffer()), t.untitled + '.' + APP.ext, null, false) }
words(); phone?.ready()
