// Download, verify and find the Jabndi apps. No Electron here, so it can be tested with plain Node.
const fs = require('fs')
const path = require('path')
const { createHash } = require('crypto')
const { execFile } = require('child_process')

const APPS = { washi: 'Jabndi Washi', tatami: 'Jabndi Tatami', shoji: 'Jabndi Shoji', hanko: 'Jabndi Hanko' }

const run = (file, args) =>
  new Promise((resolve) =>
    execFile(file, args, { windowsHide: true, maxBuffer: 4e6 }, (error, stdout) =>
      resolve({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0, stdout: String(stdout || '') }),
    ),
  )

function newer(a, b) {
  const [x, y] = [a, b].map((v) => String(v || '0').split('.').map((n) => parseInt(n, 10) || 0))
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}

/** The manifest comes from the network: accept only what the launcher understands. */
function readManifest(raw, base) {
  const out = { launcher: String(raw?.launcher?.version || ''), apps: {} }
  for (const id of Object.keys(APPS)) {
    const a = raw?.apps?.[id]
    if (!a || !/^\d+\.\d+\.\d+$/.test(a.version) || !/^[0-9a-f]{64}$/.test(a.sha256)) continue
    if (!/^[\w.-]+\.exe$/.test(a.file) || !(a.size > 0)) continue
    out.apps[id] = { version: a.version, sha256: a.sha256, size: a.size, url: `${base}/${a.file}`, file: a.file }
  }
  return out
}

/** Streams to disk and hashes on the way. A file that is not byte-for-byte the released one is deleted. */
async function download(fetchFn, app, dir, onProgress, signal) {
  fs.mkdirSync(dir, { recursive: true })
  const target = path.join(dir, app.file)
  const hash = createHash('sha256')
  const out = fs.createWriteStream(target)
  const failed = new Promise((_, reject) => out.once('error', reject))
  failed.catch(() => {})
  try {
    const res = await fetchFn(app.url, { signal })
    if (!res.ok || !res.body) throw new Error('network')
    let got = 0
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      got += value.length
      if (got > app.size) throw new Error('verify')
      hash.update(value)
      if (!out.write(value)) await Promise.race([new Promise((r) => out.once('drain', r)), failed])
      onProgress(got / app.size)
    }
    await Promise.race([new Promise((r) => out.end(r)), failed])
    if (got !== app.size || hash.digest('hex') !== app.sha256) throw new Error('verify')
    return target
  } catch (error) {
    out.destroy()
    fs.rmSync(target, { force: true })
    throw error
  }
}

const exeIn = (dir, id) => path.join(dir, `${APPS[id]}.exe`)

/** Folders of installs whose place the person changed in the installer. */
async function customFolders() {
  if (process.platform !== 'win32') return {}
  const script =
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8;" +
    "Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' -ErrorAction SilentlyContinue |" +
    " Where-Object { $_.DisplayName -like 'Jabndi *' } | ForEach-Object { $_.DisplayName + '|' + $_.UninstallString }"
  const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script])
  const found = {}
  for (const line of stdout.split(/\r?\n/)) {
    const [name, command = ''] = line.split('|')
    const exe = /"([^"]+\.exe)"/i.exec(command)?.[1]
    const id = Object.keys(APPS).find((k) => name.startsWith(APPS[k]))
    if (id && exe) found[id] = path.win32.dirname(exe)
  }
  return found
}

/** { dir, version } of an installed app, or null. `readVersion` reads package.json out of the app's archive. */
function installedAt(id, dir) {
  if (!dir || !fs.existsSync(exeIn(dir, id))) return null
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'resources', 'app.asar', 'package.json'), 'utf8'))
    return { dir, version: String(pkg.version) }
  } catch {
    return { dir, version: '0.0.0' }
  }
}

async function findInstalled(programs) {
  const found = {}
  const missing = []
  for (const id of Object.keys(APPS)) {
    found[id] = installedAt(id, path.join(programs, APPS[id]))
    if (!found[id]) missing.push(id)
  }
  if (missing.length) {
    const custom = await customFolders()
    for (const id of missing) found[id] = installedAt(id, custom[id])
  }
  return found
}

async function isRunning(id) {
  if (process.platform !== 'win32') return false
  const { stdout } = await run('tasklist.exe', ['/FI', `IMAGENAME eq ${APPS[id]}.exe`, '/NH', '/FO', 'CSV'])
  return stdout.includes(APPS[id])
}

module.exports = { APPS, run, newer, readManifest, download, exeIn, findInstalled, isRunning }
