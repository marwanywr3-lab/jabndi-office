// Drives the real APK on an emulator: open a PDF, highlight, stamp, save a copy, share, go back.
import pw from 'playwright-core'
import fs from 'fs'
import { execSync } from 'child_process'
const PKG = 'com.marwanbarbood.jabndi.hanko'
const sh = (c) => execSync(c, { encoding: 'utf8' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++ }
const shot = (n) => { fs.mkdirSync('shots', { recursive: true }); fs.writeFileSync(`shots/${n}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 5e7 })) }
const ui = () => { sh('adb shell uiautomator dump /sdcard/ui.xml'); return sh('adb shell cat /sdcard/ui.xml') }
const tapText = (re) => { const x = ui(); for (const n of x.matchAll(/<node [^>]*>/g)) { const m = n[0].match(/(?:text|content-desc)="([^"]*)"/g) || []; if (m.some((q) => re.test(q.replace(/^[^"]*"|"$/g, '')))) { const [, a, b, c, d] = n[0].match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/).map(Number); sh(`adb shell input tap ${(a + c) >> 1} ${(b + d) >> 1}`); return true } } return false }
const front = () => sh('adb shell "dumpsys activity activities | grep -E \'(topResumedActivity|mResumedActivity)\' | head -1"').trim()
sh('adb install -r debug.apk')
sh('adb push sample.pdf /sdcard/Download/sample.pdf')
sh(`adb shell am start -W -n ${PKG}/.MainActivity`); await wait(6000); shot('1-home')
const [device] = await pw._android.devices()
const wv = await device.webView({ pkg: PKG }); const p = await wv.page()
p.on('pageerror', (e) => console.log('page error', e.message))
console.log(await p.evaluate(() => navigator.userAgent))
if (+(await p.evaluate(() => /Chrome\/(\d+)/.exec(navigator.userAgent)[1])) < 115) { check(await p.evaluate(() => !!document.querySelector('#old')), 'an old engine gets a clear message'); process.exit(bad ? 1 : 0) }
check(await p.evaluate(() => !!window.Phone && !document.querySelector('#home').hidden), 'home screen runs in the app')
// the real system picker
await p.evaluate(() => document.querySelector('#open').click()); await wait(5000); shot('2-picker')
let picked = tapText(/^sample(\.pdf)?$/)
if (!picked) { tapText(/Show roots/); await wait(1500); tapText(/^Downloads$/); await wait(2500); picked = tapText(/^sample(\.pdf)?$/) }
await wait(6000); shot('3-open')
check(picked && (await p.evaluate(() => window.hanko.doc?.pages.length === 1)), 'opens a PDF from the system picker')
check(await p.evaluate(() => !!window.hanko.doc?.pages[0].canvas), 'the page is drawn')
check(await p.evaluate(() => JSON.parse(localStorage.recent || '[]').length === 1), 'it is remembered as recent')
const g = await p.evaluate(() => { const r = window.hanko.doc.pages[0].el.getBoundingClientRect(), s = window.hanko.doc.scale; return { l: r.left, t: r.top, s, d: devicePixelRatio } })
const inset = Number((ui().match(/class="android\.webkit\.WebView"[^>]*bounds="\[\d+,(\d+)\]/) || [0, 0])[1])
const px = (x, y) => `${Math.round((g.l + x * g.s) * g.d)} ${Math.round((g.t + y * g.s) * g.d + inset)}`
await p.evaluate(() => document.querySelector('[data-n=mark]').click())
sh(`adb shell input swipe ${px(330, 98)} ${px(500, 100)} 500`); await wait(800)
check(await p.evaluate(() => window.hanko.doc.pages[0].items.length === 1), 'a finger draws a highlight')
await p.evaluate(() => { document.querySelector('[data-n=sign]').click(); document.querySelector('[data-t=seal]').click(); const n = document.querySelector('#nm'); n.value = 'مروان باربود'; n.oninput() }); await wait(2500); shot('4-seal')
await p.evaluate(() => document.querySelector('#yes').click()); await wait(1500); shot('5-signed')
await p.evaluate(() => { document.querySelector('#save').click(); document.querySelector('#cp').click() }); await wait(6000); shot('6-save')
check(tapText(/^save$/i), 'the system asks where to save'); await wait(5000); shot('7-saved')
const files = sh('adb shell ls /sdcard/Download').split('\n').map((s) => s.trim()); console.log(files.join(' | '))
const f = files.find((n) => /^sample - /.test(n)); check(!!f, 'a copy is in Downloads')
if (f) { fs.writeFileSync('shots/saved.pdf', execSync(`adb exec-out "cat '/sdcard/Download/${f}'"`, { maxBuffer: 5e7 })); check(fs.readFileSync('shots/saved.pdf').subarray(0, 5).toString() === '%PDF-', 'the copy is a PDF') }
await p.evaluate(() => { document.querySelector('#save').click(); document.querySelector('#sh').click() }); await wait(5000); shot('8-share')
check(/chooser|resolver|intentresolver/i.test(front()), 'the share sheet opens: ' + front()); sh('adb shell input keyevent 4'); await wait(1500)
sh('adb shell input keyevent 4'); await wait(1500); if (await p.evaluate(() => !document.querySelector('#view').hidden)) { sh('adb shell input keyevent 4'); await wait(1500) }
check(await p.evaluate(() => document.querySelectorAll('#recent button').length === 1 && document.querySelector('#view').hidden), 'back returns to the home screen'); shot('9-recent')
await p.evaluate(() => document.querySelector('#recent button').click()); await wait(3500)
check(await p.evaluate(() => window.hanko.doc?.name === 'sample.pdf'), 'a recent file opens again')
await p.evaluate(() => window.onBack()); await wait(500)
sh(`adb uninstall ${PKG}`); sh('adb install Jabndi-Hanko.apk'); sh(`adb shell am start -W -n ${PKG}/.MainActivity`); await wait(5000)
check(front().includes(PKG), 'the release APK installs and starts'); shot('10-release')
process.exit(bad ? 1 : 0)
