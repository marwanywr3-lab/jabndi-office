// Drives the real launcher and the real installers on Windows, then opens a file in each installed app.
import pw from 'playwright-core'
import http from 'http'
import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'
import electron from 'electron'
const { _electron } = pw
const APPS = { washi: ['Jabndi Washi', 'docx', 'docs'], tatami: ['Jabndi Tatami', 'xlsx', 'sheets'], shoji: ['Jabndi Shoji', 'pptx', 'slides'], hanko: ['Jabndi Hanko', 'pdf', 'pdf'] }
const programs = path.join(process.env.LOCALAPPDATA, 'Programs')
const exe = (id) => path.join(programs, APPS[id][0], APPS[id][0] + '.exe')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++ }
fs.mkdirSync('shots', { recursive: true })
http.createServer((q, r) => { const f = path.join('dist', path.basename(q.url)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200); fs.createReadStream(f).pipe(r) }).listen(8123)

const app = await _electron.launch({ executablePath: electron, args: ['--lang=en', path.resolve('launcher/app')], env: { ...process.env, JABNDI_BASE: 'http://127.0.0.1:8123' } })
const w = await app.firstWindow()
const status = (id) => w.locator(`#${id} .status`).textContent()
const until = (id, re, ms) => w.waitForFunction(([i, s]) => new RegExp(s).test(document.querySelector(`#${i} .status`).textContent), [id, re], { timeout: ms })
await until('hanko', 'MB', 60000)
await w.click('#all')
for (const id of Object.keys(APPS)) {
  await until(id, 'Installed|did not|damaged|stopped|Close', 400000)
  check(/^Installed, version 0\.1\.0/.test(await status(id)) && fs.existsSync(exe(id)), `launcher installs ${id}: ${await status(id)}`)
}
await w.screenshot({ path: 'shots/launcher.png' })
await w.locator('#washi .go').click()
await wait(10000)
check(execSync('tasklist /FI "IMAGENAME eq Jabndi Washi.exe"').toString().includes('Jabndi'), 'launcher opens washi')
await w.locator('#washi .more').click(); await w.click('#yes'); await wait(4000)
check(/Close the app/.test(await status('washi')) && fs.existsSync(exe('washi')), 'a running app is not removed')
execSync('taskkill /F /IM "Jabndi Washi.exe"'); await wait(2000)

for (const [id, [, ext, kind]] of Object.entries(APPS)) {
  try {
    const a = await _electron.launch({ executablePath: exe(id), args: [path.resolve(`test/samples/${id}-ar.${ext}`)], timeout: 90000 })
    await a.firstWindow(); await wait(15000)
    const shots = await a.evaluate(async ({ webContents }) => { const o = []; for (const c of webContents.getAllWebContents()) { const i = await c.capturePage().catch(() => null); if (i && !i.isEmpty()) o.push([c.getURL(), i.toPNG().toString('base64'), await c.executeJavaScript('document.body.innerText').catch(() => '')]) } return o })
    const doc = shots.find(([u]) => u.includes(`://${kind}`))
    if (doc) fs.writeFileSync(`shots/${id}.png`, Buffer.from(doc[1], 'base64'))
    // words that are on screen only once the sample file itself was read
    const proof = { washi: /دليل الورشة/, tatami: /المخزون/, shoji: /\b1 of 4\b/, hanko: /of\s*1\b/ }[id]
    const text = doc?.[2] || ''
    check(proof.test(text), `${id} opens its file`)
    if (!proof.test(text)) console.log(JSON.stringify(text.slice(-600)))
    await a.close().catch(() => {})
  } catch (e) { check(false, `${id}: ${e.message.slice(0, 300)}`) }
  try { execSync(`taskkill /F /T /IM "${APPS[id][0]}.exe"`, { stdio: 'ignore' }) } catch {}
}
await wait(3000)
await w.locator('#hanko .more').click(); await w.click('#yes'); await until('hanko', 'MB|Close', 60000)
check(!fs.existsSync(exe('hanko')), 'launcher removes hanko')
await app.close().catch(() => {})
process.exit(bad ? 1 : 0)
