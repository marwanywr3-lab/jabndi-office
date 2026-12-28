// The page around the editor leaves the document here before the editor starts.
import fs from 'fs'
const f = (window.phoneFile = window.parent !== window ? window.parent.phoneFile : window.phoneFile)
window.phoneLang = f?.lang
if (f?.bytes) { f.path = '/docs/' + f.name; fs.writeFileSync(f.path, Uint8Array.from(f.bytes)) }
if (f?.path) process.argv.push(f.path)
fs.writeFileSync('/home/data/app-settings.json', JSON.stringify({ onboardingSeen: true, theme: 'light', language: f?.lang }))

// If the file does not open, the editor shows an empty page. Saving that would wipe the file, so say so instead.
const failed = (e) => { if (!window.phoneOpened) { window.phoneFailed = true; window.parent !== window && window.parent.shell?.failed(String(e)) } }
window.phoneOpenFailed = failed
const complain = console.error.bind(console)
console.error = (...a) => { complain(...a); if (/open failed/.test(String(a[0]))) failed(a[1]) }

// Slides measures its text with real font files; they ship with the app.
if (/\/slides\//.test(location.pathname)) {
  const get = (url) => { const x = new XMLHttpRequest(); x.open('GET', url, false); x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(); const s = x.responseText, b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b }
  fs.mkdirSync('/usr/share/fonts', { recursive: true }); fs.mkdirSync('/app/assets', { recursive: true })
  for (const n of ['arial', 'arialbd', 'ariali', 'arialbi', 'times', 'timesbd', 'timesi', 'timesbi']) fs.writeFileSync(`/usr/share/fonts/${n}.ttf`, get(`../fonts/${n}.ttf`))
  for (const n of ['Carlito-Regular.ttf', 'Carlito-Bold.ttf', 'Carlito-Italic.ttf', 'Carlito-BoldItalic.ttf', 'harfbuzz.wasm']) fs.writeFileSync('/app/assets/' + n, get('../fonts/' + n))
}
// what the Windows home window answers
import { ipcMain } from 'electron'
const answers = { 'app:get-language': () => f?.lang || 'en', 'app:get-theme': () => 'light', 'app:get-document-theme': () => 'light', 'app:get-ai-panel-prefs': () => ({ side: 'left', fontSize: 'default', customFontSize: 14, spellcheck: false, openInNewDocs: false, showAiSidebar: false, showAiAskTrigger: false, replyStyle: 'default' }), 'app:get-author-name': () => '', 'app:get-auto-save-default': () => 'off', 'docs:key-overrides': () => ({}), 'slides:key-overrides': () => ({}) }
for (const [k, v] of Object.entries(answers)) ipcMain.handle(k, v)
ipcMain.handle('app:get-measurement-unit', () => 'cm')
ipcMain.handle('kb:list', () => [])
// The editors read files and pictures through links only Windows understands: answer them here.
const mine = (u) => { const m = /^([a-z][a-z0-9-]+):\/\//i.exec(u || ''); return m && window.phoneSchemes?.[m[1]] }
const answer = async (u, init = {}) => mine(u)({ url: u, method: init.method || 'GET', headers: new Headers(init.headers), signal: init.signal || new AbortController().signal })
const realFetch = window.fetch.bind(window)
window.fetch = (input, init) => { const u = typeof input === 'string' ? input : input?.url || String(input); return mine(u) ? answer(u, init) : realFetch(input, init) }
const blobs = new Map()
const blobFor = (u) => { if (!blobs.has(u)) blobs.set(u, answer(u).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then(URL.createObjectURL)); return blobs.get(u) }
for (const [C, attr] of [[HTMLImageElement, 'src'], [HTMLSourceElement, 'src'], [HTMLMediaElement, 'src'], [SVGImageElement, 'href']]) {
  const d = Object.getOwnPropertyDescriptor(C.prototype, attr), set = C.prototype.setAttribute, setNS = C.prototype.setAttributeNS
  const swap = (el, u, put) => { el.__want = u; blobFor(u).then((b) => el.__want === u && put(b), () => el.dispatchEvent(new Event('error'))) }
  if (C !== SVGImageElement) Object.defineProperty(C.prototype, attr, { ...d, set(v) { mine(v) ? swap(this, v, (b) => d.set.call(this, b)) : ((this.__want = v), d.set.call(this, v)) } })
  C.prototype.setAttribute = function (n, v) { n === attr && mine(v) ? swap(this, v, (b) => set.call(this, n, b)) : set.call(this, n, v) }
  C.prototype.setAttributeNS = function (s, n, v) { /href$/.test(n) && mine(v) ? swap(this, v, (b) => setNS.call(this, s, n, b)) : setNS.call(this, s, n, v) }
}
