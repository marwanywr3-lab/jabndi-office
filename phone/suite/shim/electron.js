// Just enough of Electron for the editors' own main and preload code to run inside one web page.
const EventEmitter = require('events')
const quiet = () => {}
const nothing = (name) => new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => name : nothing(name + '.' + String(k))), apply: () => undefined, construct: () => nothing(name) })
const copy = (v) => { try { return structuredClone(v) } catch { return v } }
const ipcRenderer = new EventEmitter(); ipcRenderer.setMaxListeners(0)
const handlers = new Map()
const ipcMain = Object.assign(new EventEmitter(), {
  handle: (c, f) => handlers.set(c, f), handleOnce: (c, f) => handlers.set(c, f), removeHandler: (c) => handlers.delete(c),
})
ipcMain.setMaxListeners(0)
const frame = { url: location.href, send: (c, ...a) => wc.send(c, ...a), routingId: 1, processId: 1 }
const wc = Object.assign(new EventEmitter(), {
  id: 1, mainFrame: frame, session: null, isDestroyed: () => false, isLoading: () => false, isCrashed: () => false, isFocused: () => true, getURL: () => location.href, getType: () => 'window', focus: quiet,
  send(channel, ...args) { const a = copy(args); setTimeout(() => ipcRenderer.emit(channel, { sender: ipcRenderer }, ...a)) },
  postMessage: quiet, setWindowOpenHandler: quiet, setZoomFactor: quiet, getZoomFactor: () => 1, setZoomLevel: quiet, setVisualZoomLevelLimits: () => Promise.resolve(), setBackgroundThrottling: quiet, setIgnoreMenuShortcuts: quiet,
  executeJavaScript: async (code) => (0, eval)(code), insertCSS: async () => '', capturePage: async () => null,
  undo: () => document.execCommand('undo'), redo: () => document.execCommand('redo'), cut: () => document.execCommand('cut'), copy: () => document.execCommand('copy'), paste: quiet, selectAll: () => document.execCommand('selectAll'),
  getPrintersAsync: async () => [], printToPDF: async () => { throw new Error('not on a phone') }, sendInputEvent: quiet, ipc: ipcMain, navigationHistory: nothing('nav'), openDevTools: quiet, reload: quiet, close: quiet, setWebRTCIPHandlingPolicy: quiet, loadURL: async () => {}, getOSProcessId: () => 1,
})
const event = () => ({ sender: wc, senderFrame: frame, processId: 1, frameId: 1, ports: [], preventDefault: quiet, reply: wc.send })
const missing = new Set(), calls = new Map(); let count = 0
Object.assign(ipcRenderer, {
  async invoke(channel, ...args) {
    await window.phoneReady
    const f = handlers.get(channel)
    if (!f) { if (!missing.has(channel)) { missing.add(channel); console.info('[phone] nothing answers', channel) } return undefined }
    const n = count++; calls.set(n, channel)
    try { return copy(await f(event(), ...copy(args))) } catch (e) { console.warn('[phone]', channel, e); if (/open|workbook:select/.test(channel)) window.phoneOpenFailed?.(e); throw e } finally { calls.delete(n) }
  },
  send(channel, ...args) { const a = copy(args); setTimeout(() => ipcMain.emit(channel, event(), ...a)) },
  sendSync(channel, ...args) { const e = event(); ipcMain.emit(channel, e, ...args); return e.returnValue },
  postMessage(channel, m) { setTimeout(() => ipcMain.emit(channel, event(), m)) }, sendToHost: quiet,
})
const windows = []
class BrowserWindow extends EventEmitter {
  constructor() { super(); this.id = windows.length + 1; this.webContents = wc; this.contentView = { addChildView: quiet, removeChildView: quiet, children: [] }; windows.push(this) }
  static getAllWindows() { return windows } static getFocusedWindow() { return windows[0] || null } static fromWebContents() { return windows[0] || null } static fromId() { return windows[0] }
  getBounds() { return { x: 0, y: 0, width: innerWidth, height: innerHeight } } getContentBounds() { return this.getBounds() } getContentSize() { return [innerWidth, innerHeight] } getSize() { return [innerWidth, innerHeight] } getNormalBounds() { return this.getBounds() }
  isDestroyed() { return false } isVisible() { return true } isFocused() { return true } isMinimized() { return false } isMaximized() { return true } isFullScreen() { return false } isSimpleFullScreen() { return false } isAlwaysOnTop() { return false } getTitle() { return document.title }
  async loadURL() {} async loadFile() {} close() {} destroy() {}
}
for (const k of 'show hide focus blur restore maximize unmaximize minimize setTitle setMenu setMenuBarVisibility setAutoHideMenuBar setBounds setSize setContentSize setMinimumSize setFullScreen setDocumentEdited setRepresentedFilename setTitleBarOverlay setBackgroundColor setAlwaysOnTop setProgressBar moveTop center setIcon setVisibleOnAllWorkspaces setOpacity setIgnoreMouseEvents setSimpleFullScreen setAspectRatio flashFrame showInactive'.split(' ')) BrowserWindow.prototype[k] = quiet
const app = Object.assign(new EventEmitter(), {
  isPackaged: true, name: document.title, commandLine: { appendSwitch: quiet, hasSwitch: () => false, getSwitchValue: () => '' }, dock: undefined, isReady: () => true, whenReady: () => Promise.resolve(),
  getPath: (n) => ({ temp: '/tmp', home: '/home', userData: '/home/data', documents: '/docs', downloads: '/docs', desktop: '/docs' })[n] || '/home/' + n, setPath: quiet, getAppPath: () => '/app', getVersion: () => '0.1.0', getName: () => 'Jabndi',
  getLocale: () => window.phoneLang || navigator.language, getSystemLocale: () => navigator.language, getPreferredSystemLanguages: () => [navigator.language], requestSingleInstanceLock: () => true, hasSingleInstanceLock: () => true, quit: quiet, exit: quiet, relaunch: quiet, focus: quiet, setName: quiet, setAppUserModelId: quiet, setAsDefaultProtocolClient: quiet, addRecentDocument: quiet, clearRecentDocuments: quiet, setJumpList: quiet, setAboutPanelOptions: quiet, getFileIcon: async () => nativeImage.createEmpty(), getGPUInfo: async () => ({}), getAppMetrics: () => [], enableSandbox: quiet, disableHardwareAcceleration: quiet,
})
app.setMaxListeners(0)
const image = (url = '') => ({ isEmpty: () => !url, toDataURL: () => url, toPNG: () => Buffer.alloc(0), toJPEG: () => Buffer.alloc(0), getSize: () => ({ width: 0, height: 0 }), resize() { return this }, crop() { return this }, addRepresentation: quiet, setTemplateImage: quiet, toBitmap: () => Buffer.alloc(0) })
const nativeImage = { createEmpty: () => image(), createFromPath: () => image(), createFromBuffer: () => image(), createFromDataURL: image, createFromBitmap: () => image() }
const dialog = {
  // the app around the editor picks files; `phoneAsk` lets it answer the editors' own questions
  showOpenDialog: async (...a) => (await window.phoneOpen?.(a.at(-1))) || { canceled: true, filePaths: [] }, showOpenDialogSync: () => undefined,
  showSaveDialog: async (...a) => (await window.phoneSave?.(a.at(-1))) || { canceled: true, filePath: '' }, showSaveDialogSync: () => undefined,
  showMessageBox: async (...a) => (await window.phoneAsk?.(a.at(-1))) || { response: a.at(-1).defaultId ?? 0, checkboxChecked: false }, showMessageBoxSync: (...a) => a.at(-1).defaultId ?? 0, showErrorBox: (t, m) => window.phoneError?.(t, m), showCertificateTrustDialog: quiet,
}
const session = { defaultSession: Object.assign(new EventEmitter(), { protocol: { registerSchemesAsPrivileged: quiet, handle: (scheme, f) => { (window.phoneSchemes ||= {})[scheme] = f }, unhandle: quiet, isProtocolHandled: () => false }, webRequest: nothing('webRequest'), resolveProxy: async () => 'DIRECT', setPermissionRequestHandler: quiet, setPermissionCheckHandler: quiet, setDevicePermissionHandler: quiet, setSpellCheckerLanguages: quiet, setSpellCheckerEnabled: quiet, availableSpellCheckerLanguages: [], getSpellCheckerLanguages: () => [], addWordToSpellCheckerDictionary: quiet, listWordsInSpellCheckerDictionary: async () => [], clearCache: async () => {}, setDisplayMediaRequestHandler: quiet, fetch: (...a) => fetch(...a) }), fromPartition: () => session.defaultSession }
wc.session = session.defaultSession
let clip = { text: '', html: '' }
const known = {
  app, BrowserWindow, BaseWindow: BrowserWindow, WebContentsView: class { constructor() { this.webContents = wc } setBounds() {} getBounds() { return { x: 0, y: 0, width: innerWidth, height: innerHeight } } setVisible() {} setBackgroundColor() {} }, ipcMain, ipcRenderer, dialog, session, nativeImage,
  webContents: { getAllWebContents: () => [wc], fromId: () => wc, getFocusedWebContents: () => wc, fromFrame: () => wc },
  contextBridge: { exposeInMainWorld: (k, v) => { window[k] = v } }, webFrame: { isWordMisspelled: () => false, getWordSuggestions: () => [], setZoomFactor: quiet, getZoomFactor: () => 1, setZoomLevel: quiet, setSpellCheckProvider: quiet, clearCache: quiet, setVisualZoomLevelLimits: quiet, insertCSS: () => '' }, webUtils: { getPathForFile: () => '' },
  Menu: { setApplicationMenu: quiet, getApplicationMenu: () => null, buildFromTemplate: () => ({ popup: quiet, items: [], getMenuItemById: () => null, append: quiet, closePopup: quiet, on: quiet, once: quiet }), sendActionToFirstResponder: quiet }, MenuItem: class {},
  shell: { openExternal: async (u) => window.phoneLink?.(u), openPath: async () => '', showItemInFolder: quiet, trashItem: async () => {}, beep: quiet },
  clipboard: { readText: () => clip.text, writeText: (t) => { clip = { text: t, html: '' }; navigator.clipboard?.writeText(t).catch(quiet) }, readHTML: () => clip.html, writeHTML: (h) => { clip.html = h }, write: (d) => { clip = { text: d.text || '', html: d.html || '' }; if (d.text) navigator.clipboard?.writeText(d.text).catch(quiet) }, readImage: () => image(), writeImage: quiet, availableFormats: () => [], readBuffer: () => Buffer.alloc(0), writeBuffer: quiet, has: () => false, clear: quiet, read: () => '' },
  screen: Object.assign(new EventEmitter(), { getPrimaryDisplay: () => display, getAllDisplays: () => [display], getDisplayMatching: () => display, getDisplayNearestPoint: () => display, getCursorScreenPoint: () => ({ x: 0, y: 0 }) }),
  nativeTheme: Object.assign(new EventEmitter(), { shouldUseDarkColors: false, themeSource: 'light' }), systemPreferences: Object.assign(new EventEmitter(), { getUserDefault: quiet, getMediaAccessStatus: () => 'denied', askForMediaAccess: async () => false, getAccentColor: () => '' }),
  net: { fetch: (...a) => fetch(...a), isOnline: () => navigator.onLine }, protocol: { registerSchemesAsPrivileged: quiet, handle: (scheme, f) => { (window.phoneSchemes ||= {})[scheme] = f }, unhandle: quiet, isProtocolHandled: () => false }, safeStorage: { isEncryptionAvailable: () => false, encryptString: (s) => Buffer.from(s), decryptString: String }, powerMonitor: new EventEmitter(), powerSaveBlocker: { start: () => 0, stop: quiet }, globalShortcut: { register: quiet, unregister: quiet, unregisterAll: quiet },
  autoUpdater: Object.assign(new EventEmitter(), { checkForUpdates: async () => {}, quitAndInstall: quiet, setFeedURL: quiet }), utilityProcess: nothing('utilityProcess'), desktopCapturer: { getSources: async () => [] },
}
const display = { id: 1, scaleFactor: devicePixelRatio, size: { width: innerWidth, height: innerHeight }, bounds: { x: 0, y: 0, width: innerWidth, height: innerHeight }, workArea: { x: 0, y: 0, width: innerWidth, height: innerHeight }, workAreaSize: { width: innerWidth, height: innerHeight }, rotation: 0, internal: true }
window.phoneIpc = { handlers, send: wc.send.bind(wc), missing, invoke: ipcRenderer.invoke }
module.exports = Object.assign(Object.create(new Proxy({}, { get: (_t, k) => (k === 'then' || k === '__esModule' || typeof k === 'symbol' ? undefined : nothing(String(k))) })), known)
window.phoneIpc.calls = calls
window.phoneIpc.listen = (c, f) => ipcMain.on(c, f)
