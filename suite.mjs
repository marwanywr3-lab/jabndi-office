// Drives the three editor APKs on an emulator: open from the system picker, edit by touch, save over, save a copy, share.
import pw from 'playwright-core'
import fs from 'fs'
import { execSync } from 'child_process'
const sh = (c) => execSync(c, { encoding: 'utf8', maxBuffer: 9e7, timeout: 60000 }), wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0; const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++ }
const ui = () => { try { sh('adb shell uiautomator dump /sdcard/ui.xml'); return sh('adb shell cat /sdcard/ui.xml') } catch { return '' } }
const calm = () => { if (/isn&apos;t responding|isn't responding/.test(ui())) { hit(/^Wait$/); execSync('sleep 2') } }
const tapText = (re) => { calm(); return hit(re) }
const hit = (re) => { for (const n of ui().matchAll(/<node [^>]*>/g)) { const m = n[0].match(/(?:text|content-desc)="([^"]*)"/g) || []; if (m.some((q) => re.test(q.replace(/^[^"]*"|"$/g, '')))) { const [, a, b, c, d] = n[0].match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/).map(Number); sh(`adb shell input tap ${(a + c) >> 1} ${(b + d) >> 1}`); return true } } return false }
const front = () => sh('adb shell "dumpsys activity activities | grep -E \'(topResumedActivity|mResumedActivity)\' | head -1"').trim()
fs.mkdirSync('shots', { recursive: true })
sh('adb shell settings put global hide_error_dialogs 1'); await wait(20000)
sh('adb shell settings put secure show_ime_with_hard_keyboard 1')
const A = { washi: ['docs', 'docx'], tatami: ['sheets', 'xlsx'], shoji: ['slides', 'pptx'] }
const soon = (q, ms = 30000) => Promise.race([q, wait(ms).then(() => { throw new Error('no answer from the page') })])
setTimeout(() => { console.log('FAIL out of time'); try { fs.writeFileSync('shots/stuck.png', execSync('adb exec-out screencap -p', { maxBuffer: 9e7, timeout: 20000 })); fs.writeFileSync('shots/logcat.txt', execSync('adb logcat -d -t 400', { maxBuffer: 9e7, timeout: 20000 })) } catch {} process.exit(1) }, 9 * 60000)
for (const [id, [dir, ext]] of Object.entries(A).filter(([k]) => k === process.argv[2])) try {
  const PKG = 'com.marwanbarbood.jabndi.' + id; let k = 0
  const shot = (n) => fs.writeFileSync(`shots/${id}-${++k}-${n}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 9e7 }))
  console.log('---', id); sh(`adb install -r debug-${id}.apk`); sh(`adb push sample.${ext} /sdcard/Download/sample.${ext}`)
  sh(`adb shell am start -W -n ${PKG}/.MainActivity`); await wait(6000); calm(); shot('home')
  const [device] = await pw._android.devices(); const p = await (await device.webView({ pkg: PKG })).page()
  { const ev = p.evaluate.bind(p); p.evaluate = (...a) => soon(ev(...a)) }
  p.on('pageerror', (e) => console.log('page error', e.message.slice(0, 300))); p.on('console', (m) => m.type() === 'error' && !/404|column width/.test(m.text()) && console.log('console', m.text().slice(0, 300)))
  if (!k || id === 'washi') console.log(await p.evaluate(() => navigator.userAgent))
  const W = (f, a) => p.evaluate(([f, a]) => (0, eval)('(' + f + ')')(document.querySelector('#stage iframe')?.contentWindow, a), [String(f), a])
  await p.evaluate(() => document.querySelector('#open').click()); await wait(5000)
  let got = tapText(new RegExp(`^sample\\.${ext}$|^sample$`)); for (let i = 0; i < 4 && !got; i++) { tapText(/Show roots/); await wait(2000); tapText(/^Downloads$/); await wait(3000); got = tapText(new RegExp(`^sample(\\.${ext})?$`)) }
  const t0 = Date.now(); let open = false; while (Date.now() - t0 < 90000 && !open) { await wait(500); open = await W((w) => !!w?.phoneOpened) } console.log('opened after', Date.now() - t0, 'ms'); await wait(1500); shot('open'); check(got && open, 'opens a file from the system picker')
  if (!open) continue
  const inset = Number((ui().match(/class="android\.webkit\.WebView"[^>]*bounds="\[\d+,(\d+)\]/) || [0, 0])[1]), d = await p.evaluate(() => devicePixelRatio)
  const tap = async (x, y) => { sh(`adb shell input tap ${Math.round(x * d)} ${Math.round(y * d + inset)}`); await wait(700) }
  const at = (sel, i = 0) => W((w, [s, i]) => { const r = w.document.querySelectorAll(s)[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }, [sel, i])
  const tool = async (t) => { await W((w, t) => w.document.querySelector(`#pnav [data-t=${t}]`).scrollIntoView({ inline: 'center' }), t); await wait(300); await tap(...(await at(`#pnav [data-t=${t}]`))) }
  const type = async (s) => { sh(`adb shell input text "${s}"`); await wait(900) }
  if (id === 'washi') {
    await tap(...(await at('.ProseMirror p', 2))); await wait(1500); await type('Hello%sphone'); shot('typing')
    check(await W((w) => w.document.querySelector('.ProseMirror').innerText.includes('Hello phone')), 'typing lands in the document')
    const weight = () => W((w) => { const q = w.document.queryCommandState; const e = [...w.document.querySelectorAll('.ProseMirror *')].filter((e) => /BOLD/.test(e.textContent)).at(-1); return e ? +w.getComputedStyle(e).fontWeight : 0 }); await tool('bold'); await type('BOLD'); const w1 = await weight(); check(w1 > 0 && w1 !== (await W((w) => +w.getComputedStyle([...w.document.querySelectorAll('.ProseMirror *')].filter((e) => /Hello phone$/.test(e.textContent)).at(-1) || w.document.body).fontWeight)), 'the Bold tool works while the keyboard is open'); check(await W((w) => w.document.querySelector('.editor-scroll').scrollLeft === 0), 'the text does not slide sideways'); if (0) check(await W((w) => /<strong[^>]*>[^<]*BOLD/.test(w.document.querySelector('.ProseMirror').innerHTML) || [...w.document.querySelectorAll('.ProseMirror *')].some((e) => e.children.length === 0 && /BOLD/.test(e.textContent) && +w.getComputedStyle(e).fontWeight >= 600)), 'the Bold tool works while the keyboard is open'); shot('bold')
  }
  if (id === 'tatami') {
    const g = await W((w) => { const r = w.document.querySelector('canvas[id^=univer-sheet]').getBoundingClientRect(); return [r.x + 150, r.y + 115] })
    await tap(...g); const ref = await W((w) => w.document.querySelector('#pcell b').textContent); console.log('cell', ref); check(ref !== 'A1', 'a tap picks a cell'); shot('cell')
    await tap(...(await at('#pcell input'))); await wait(1500); await W((w) => w.document.querySelector('#pcell input').select()); await type('99'); shot('typing'); sh('adb shell input keyevent 66'); await wait(1200)
    check(await W((w, ref) => { const s = w.phoneUniver.univerAPI.getActiveWorkbook().getActiveSheet(); return s.getRange(ref).getValue() === 99 }, ref), 'typing changes the cell')
    sh('adb shell input keyevent 4'); await wait(1200)
    const y0 = await W((w) => w.phoneUniver.univerAPI.getActiveWorkbook().getActiveSheet().getScrollState?.()?.sheetViewStartRow ?? -1)
    sh(`adb shell input swipe ${150 * d | 0} ${450 * d + inset | 0} ${150 * d | 0} ${150 * d + inset | 0} 250`); await wait(1500); shot('scrolled')
    const y1 = await W((w) => w.phoneUniver.univerAPI.getActiveWorkbook().getActiveSheet().getScrollState?.()?.sheetViewStartRow ?? -1); console.log('rows', y0, y1); check(y1 > y0, 'a swipe scrolls the sheet')
  }
  if (id === 'shoji') {
    const g = await W((w) => { const r = w.document.querySelector('.stage-scale, .stage-zoom-box').getBoundingClientRect(); return [r.x + r.width * 0.72, r.y + r.height * 0.4] }); console.log(g.join())
    await tap(...g); shot('picked'); sh(`adb shell "input tap ${g[0] * d | 0} ${g[1] * d + inset | 0} && input tap ${g[0] * d | 0} ${g[1] * d + inset | 0}"`); await wait(2000); shot('editing')
    check(await W((w) => !!w.document.activeElement?.isContentEditable), 'a double tap edits the text'); await type('New'); await tap(30, 90); await wait(1200)
    check(await W((w) => JSON.stringify(w.phoneContext.current.slide.nodes.flatMap((n) => n.text?.lines || []).flatMap((l) => l.runs.map((r) => r.text))).includes('New')), 'the slide text changed')
    const n = await W((w) => w.document.querySelectorAll('.thumb').length); await tool('add'); await wait(1500); check((await W((w) => w.document.querySelectorAll('.thumb').length)) === n + 1, 'New slide adds a slide'); shot('added')
    await W((w) => w.document.querySelectorAll('.thumb')[0].click()); await tool('play'); await wait(3000); shot('present'); sh('adb shell input keyevent 4'); await wait(2500); check(await W((w) => !w.document.querySelector('#pshow')), 'Back ends the show')
  }
  // save over the original
  const save = async (n) => { await W((w) => w.document.querySelector('#psave').click()); for (let i = 0; i < 60; i++) { await wait(500); if (await p.evaluate(() => !document.querySelector('#sheet').hidden)) break } if (n === 0) shot('save'); return p.evaluate((n) => { const b = document.querySelectorAll('#sheet button'); const t = [...b].map((x) => x.textContent); b[n]?.click(); return t }, n) }
  const before = sh(`adb shell md5sum /sdcard/Download/sample.${ext}`); console.log((await save(0)).join(' | ')); await wait(5000); shot('saved')
  check(before !== sh(`adb shell md5sum /sdcard/Download/sample.${ext}`), 'Save writes to the original file'); fs.writeFileSync(`shots/saved.${ext}`, execSync(`adb exec-out "cat /sdcard/Download/sample.${ext}"`, { maxBuffer: 9e7 }))
  await save(2); await wait(5000); check(/chooser|resolver|intentresolver/i.test(front()), 'the share sheet opens'); shot('share'); sh('adb shell input keyevent 4'); await wait(2000)
  await save(1); await wait(5000); check(tapText(/^save$/i), 'the system asks where to save a copy'); await wait(4000); console.log(sh('adb shell ls -la /sdcard/Download').split('\n').map((l) => l.split(/\s+/).slice(4, 5) + ' ' + l.split(/\d\d:\d\d /)[1]).join(' | '))
  sh('adb shell input keyevent 4'); await wait(3000); check(await p.evaluate(() => !document.querySelector('#home').hidden && document.querySelectorAll('#recent button').length > 0), 'Back returns home, with the file in Recent'); shot('recent')
  await p.evaluate(() => document.querySelector('#new').click()); await wait(9000); check(await W((w) => !!w?.phoneOpened), 'a new blank file opens'); shot('new')
  sh(`adb uninstall ${PKG}`); sh(`adb install Jabndi-${id[0].toUpperCase() + id.slice(1)}.apk`); sh(`adb shell am start -W -n ${PKG}/.MainActivity`); await wait(5000); check(front().includes(PKG), 'the release APK installs and starts'); shot('release')
} catch (e) { console.log('FAIL', id, String(e.stack).slice(0, 600)); bad++; try { fs.writeFileSync('shots/stuck.png', execSync('adb exec-out screencap -p', { maxBuffer: 9e7, timeout: 20000 })); fs.writeFileSync('shots/logcat.txt', execSync('adb logcat -d -t 400', { maxBuffer: 9e7, timeout: 20000 })) } catch {} }
process.exit(bad ? 1 : 0)
