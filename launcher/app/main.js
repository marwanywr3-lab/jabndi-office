const { app, BrowserWindow, ipcMain, net, shell, Menu } = require('electron')
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const core = require('./core')

const dev = !app.isPackaged
const RELEASE = (dev && process.env.JABNDI_BASE) || 'https://github.com/marwanywr3-lab/jabndi-office/releases/latest/download'
const PROGRAMS = (dev && process.env.JABNDI_PROGRAMS) || path.join(process.env.LOCALAPPDATA || app.getPath('home'), 'Programs')

let win = null
let manifest = null
let offline = false
let installed = {}
const jobs = {} // id -> { phase: 'wait' | 'download' | 'install' | 'remove', progress, abort }
const errors = {} // id -> 'network' | 'verify' | 'install' | 'running'
let queue = Promise.resolve()

const prefsFile = () => path.join(app.getPath('userData'), 'prefs.json')
const readPrefs = () => {
  try {
    return JSON.parse(fs.readFileSync(prefsFile(), 'utf8'))
  } catch {
    return {}
  }
}

function view() {
  const apps = {}
  for (const id of Object.keys(core.APPS)) {
    const latest = manifest?.apps[id]
    const have = installed[id]
    apps[id] = {
      installed: have?.version || null,
      latest: latest?.version || null,
      size: latest?.size || null,
      update: !!(have && latest && core.newer(latest.version, have.version)),
      job: jobs[id] ? { phase: jobs[id].phase, progress: jobs[id].progress } : null,
      error: errors[id] || null,
    }
  }
  return {
    apps,
    offline,
    launcherUpdate: !!manifest && core.newer(manifest.launcher, app.getVersion()),
    lang: readPrefs().lang || (app.getLocale().startsWith('ar') ? 'ar' : 'en'),
  }
}
let last = 0
function push(force = true) {
  if (!force && Date.now() - last < 80) return
  last = Date.now()
  if (win && !win.isDestroyed()) win.webContents.send('state', view())
}

async function refresh() {
  installed = await core.findInstalled(PROGRAMS)
  try {
    const res = await net.fetch(`${RELEASE}/apps.json`, { cache: 'no-store' })
    if (!res.ok) throw new Error('network')
    manifest = core.readManifest(await res.json(), RELEASE)
    offline = false
  } catch {
    offline = true
  }
  push()
}

/** Runs the released installer without its window, for this Windows user only. */
async function runInstaller(id, file) {
  if (process.platform === 'win32') return (await core.run(file, ['/S', '/currentuser'])).code === 0
  if (!dev) return false
  fs.cpSync(path.join(process.env.JABNDI_FAKE, core.APPS[id]), path.join(PROGRAMS, core.APPS[id]), { recursive: true })
  return true
}

function install(id) {
  if (jobs[id] || !manifest?.apps[id]) return
  const job = (jobs[id] = { phase: 'wait', progress: 0, abort: new AbortController() })
  delete errors[id]
  push()
  // one at a time: Windows installers do not like company
  queue = queue.then(async () => {
    try {
      if (job.abort.signal.aborted) return
      if (await core.isRunning(id)) throw new Error('running')
      job.phase = 'download'
      const dir = path.join(app.getPath('temp'), 'jabndi-office')
      const file = await core.download(
        (url, options) => net.fetch(url, options),
        manifest.apps[id],
        dir,
        (p) => {
          job.progress = p
          push(false)
        },
        job.abort.signal,
      )
      job.phase = 'install'
      push()
      // it may have been opened while the download ran
      if (await core.isRunning(id)) throw new Error('running')
      const ok = await runInstaller(id, file)
      fs.rmSync(file, { force: true })
      installed = await core.findInstalled(PROGRAMS)
      if (!ok || !installed[id]) throw new Error('install')
    } catch (error) {
      if (!job.abort.signal.aborted)
        errors[id] = ['verify', 'install', 'running'].includes(error.message) ? error.message : 'network'
    } finally {
      delete jobs[id]
      push()
    }
  })
}

async function remove(id) {
  const have = installed[id]
  if (jobs[id] || !have) return
  delete errors[id]
  jobs[id] = { phase: 'remove', progress: 0 }
  push()
  if (await core.isRunning(id)) errors[id] = 'running'
  else {
    await core.run(path.join(have.dir, `Uninstall ${core.APPS[id]}.exe`), ['/S', '/currentuser'])
    // the uninstaller hands over to a copy of itself and returns early
    for (let i = 0; i < 40 && fs.existsSync(core.exeIn(have.dir, id)); i++) await new Promise((r) => setTimeout(r, 500))
  }
  installed = await core.findInstalled(PROGRAMS)
  delete jobs[id]
  push()
}

function openApp(id) {
  const have = installed[id]
  if (!have) return
  const child = spawn(core.exeIn(have.dir, id), [], { detached: true, stdio: 'ignore', cwd: have.dir })
  child.on('error', () => {
    errors[id] = 'install'
    void refresh()
  })
  child.unref()
}

const known = (fn) => (event, id) => {
  if (event.sender === win?.webContents && Object.hasOwn(core.APPS, id)) return fn(id)
}
ipcMain.handle('state', () => view())
ipcMain.handle('refresh', () => refresh())
ipcMain.handle('install', known(install))
ipcMain.handle('remove', known(remove))
ipcMain.handle('open', known(openApp))
ipcMain.handle('cancel', known((id) => jobs[id]?.phase !== 'install' && jobs[id]?.abort?.abort()))
ipcMain.handle('lang', (_e, lang) => {
  if (lang !== 'ar' && lang !== 'en') return
  fs.writeFileSync(prefsFile(), JSON.stringify({ ...readPrefs(), lang }))
  push()
})
ipcMain.handle('get-launcher', () => shell.openExternal(`${RELEASE}/Jabndi-Office-Setup.exe`))

function createWindow() {
  win = new BrowserWindow({
    width: 1040,
    height: 680,
    minWidth: 760,
    minHeight: 560,
    backgroundColor: '#f4efe6',
    title: 'Jabndi Office',
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.once('ready-to-show', () => win.show())
  win.on('focus', () => {
    // an app may have been installed or removed outside the launcher
    if (!Object.keys(jobs).length) core.findInstalled(PROGRAMS).then((found) => ((installed = found), push()))
  })
  win.on('closed', () => (win = null))
  void win.loadFile('index.html')
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    createWindow()
    void refresh()
  })
  app.on('window-all-closed', () => {
    for (const job of Object.values(jobs)) if (job.phase !== 'install') job.abort?.abort()
    void queue.finally(() => app.quit())
  })
}
