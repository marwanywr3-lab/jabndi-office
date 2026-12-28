const { Volume, createFsFromVolume } = require('memfs')
const vol = (window.phoneVol ||= Volume.fromJSON({}))
if (!window.phoneFs) { window.phoneFs = createFsFromVolume(vol); for (const d of ['/tmp', '/docs', '/home/data', '/app']) window.phoneFs.mkdirSync(d, { recursive: true }) }
const fs = window.phoneFs
const quiet = { close() {}, on() { return this }, once() { return this }, unref() { return this }, ref() { return this }, off() { return this } }
const out = Object.assign(Object.create(null), fs, { watch: () => quiet, watchFile: () => quiet, unwatchFile() {}, fsyncSync() {}, fsync: (_f, cb) => cb(null) })
const strip = (o) => (o && typeof o === 'object' && 'flush' in o ? (({ flush, ...r }) => r)(o) : o)
out.writeFileSync = (p, d, o) => fs.writeFileSync(p, d, strip(o))
const real = fs.promises
out.promises = new Proxy(real, { get(t, k) {
  if (k === 'writeFile') return (p, d, o) => t.writeFile(p, d, strip(o))
  if (k === 'open') return async (...a) => { const h = await t.open(...a); h.sync ||= async () => {}; h.datasync ||= async () => {}; return h }
  const v = t[k]; return typeof v === 'function' ? v.bind(t) : v } })
out.constants = fs.constants
module.exports = out
