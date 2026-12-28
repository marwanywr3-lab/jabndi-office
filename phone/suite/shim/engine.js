// Runs the Excel engine inside the page. It believes it is a program with files, a clock and nothing else.
const EventEmitter = require('events')
const fs = require('./fs')
let engine
const E = { BADF: 8, EXIST: 20, INVAL: 28, IO: 29, ISDIR: 31, NOENT: 44, NOSYS: 52, NOTDIR: 54 }
const code = (e) => ({ ENOENT: E.NOENT, EEXIST: E.EXIST, EISDIR: E.ISDIR, ENOTDIR: E.NOTDIR, EBADF: E.BADF })[e?.code] || E.IO
async function load() {
  let mem; const v = () => new DataView(mem.buffer), u8 = (p, n) => new Uint8Array(mem.buffer, p, n)
  const text = (p, n) => new TextDecoder().decode(u8(p, n)), full = (f, p, n) => { const s = text(p, n), base = fds.get(f)?.path || '/'; return s.startsWith('/') ? s : (base === '/' ? '' : base) + '/' + s }
  const fds = new Map([[0, { std: 1 }], [1, { std: 1 }], [2, { std: 1 }], [3, { path: '/', dir: 1 }]]); let next = 4, err = ''
  const env = ['GENOFFICE_TIME_ZONE=' + Intl.DateTimeFormat().resolvedOptions().timeZone].map((s) => new TextEncoder().encode(s + '\0'))
  const iov = (p, n) => Array.from({ length: n }, (_, i) => [v().getUint32(p + i * 8, true), v().getUint32(p + i * 8 + 4, true)])
  const stat = (p, s) => { const d = v(); for (let i = 0; i < 64; i += 8) d.setBigUint64(p + i, 0n, true); d.setBigUint64(p + 8, BigInt(s.ino || 1), true); d.setUint8(p + 16, s.isDirectory() ? 3 : 4); d.setBigUint64(p + 24, 1n, true); d.setBigUint64(p + 32, BigInt(s.size), true); for (const [o, t] of [[40, s.atimeMs], [48, s.mtimeMs], [56, s.ctimeMs]]) d.setBigUint64(p + o, BigInt(Math.floor(t)) * 1000000n, true) }
  const safe = (f) => (...a) => { try { return f(...a) ?? 0 } catch (e) { return code(e) } }
  const wasi = {
    random_get: (p, n) => { for (let i = 0; i < n; i += 65536) crypto.getRandomValues(u8(p + i, Math.min(65536, n - i))); return 0 },
    environ_sizes_get: (c, s) => { v().setUint32(c, env.length, true); v().setUint32(s, env.reduce((a, e) => a + e.length, 0), true); return 0 },
    environ_get: (p, b) => { for (const e of env) { v().setUint32(p, b, true); u8(b, e.length).set(e); p += 4; b += e.length } return 0 },
    clock_time_get: (id, _p, out) => { v().setBigUint64(out, id === 0 ? BigInt(Date.now()) * 1000000n : BigInt(Math.round(performance.now() * 1e6)), true); return 0 },
    fd_close: (f) => { const d = fds.get(f); if (!d) return E.BADF; if (d.fd !== undefined) fs.closeSync(d.fd); fds.delete(f); return 0 },
    fd_fdstat_get: (f, p) => { const d = fds.get(f); if (!d) return E.BADF; u8(p, 24).fill(0); v().setUint8(p, d.std ? 2 : d.dir ? 3 : 4); v().setUint16(p + 2, d.append ? 1 : 0, true); v().setBigUint64(p + 8, (1n << 30n) - 1n, true); v().setBigUint64(p + 16, (1n << 30n) - 1n, true); return 0 },
    fd_filestat_get: (f, p) => { const d = fds.get(f); if (!d || d.std) return E.BADF; stat(p, d.dir ? fs.statSync(d.path) : fs.fstatSync(d.fd)) },
    fd_prestat_get: (f, p) => { if (f !== 3) return E.BADF; v().setUint32(p, 0, true); v().setUint32(p + 4, 1, true); return 0 },
    fd_prestat_dir_name: (_f, p) => { u8(p, 1)[0] = 47; return 0 },
    fd_read: (f, p, n, out) => { const d = fds.get(f); if (!d) return E.BADF; let t = 0; if (!d.std) for (const [b, l] of iov(p, n)) { if (!l) continue; const r = fs.readSync(d.fd, u8(b, l), 0, l, d.at); d.at += r; t += r; if (r < l) break } v().setUint32(out, t, true); return 0 },
    fd_write: (f, p, n, out) => { const d = fds.get(f); if (!d) return E.BADF; let t = 0; for (const [b, l] of iov(p, n)) { if (!l) continue; if (d.std) err = (err + text(b, l)).slice(-4000); else { if (d.append) d.at = fs.fstatSync(d.fd).size; let w = 0; while (w < l) w += fs.writeSync(d.fd, u8(b + w, l - w), 0, l - w, d.at + w); d.at += l } t += l } v().setUint32(out, t, true); return 0 },
    fd_seek: (f, off, how, out) => { const d = fds.get(f); if (!d || d.std) return E.BADF; const at = Number(off) + (how === 0 ? 0 : how === 1 ? d.at : fs.fstatSync(d.fd).size); if (at < 0) return E.INVAL; d.at = at; v().setBigUint64(out, BigInt(at), true); return 0 },
    fd_sync: () => 0,
    fd_readdir: (f, buf, len, cookie, out) => { const d = fds.get(f); if (!d?.dir) return E.BADF; const names = fs.readdirSync(d.path); let at = 0; for (let i = Number(cookie); i < names.length && at < len; i++) { const n = new TextEncoder().encode(names[i]), e = new Uint8Array(24 + n.length), x = new DataView(e.buffer); x.setBigUint64(0, BigInt(i + 1), true); x.setBigUint64(8, 1n, true); x.setUint32(16, n.length, true); x.setUint8(20, fs.statSync(d.path + '/' + names[i]).isDirectory() ? 3 : 4); e.set(n, 24); const part = e.subarray(0, len - at); u8(buf + at, part.length).set(part); at += part.length } v().setUint32(out, at, true); return 0 },
    path_create_directory: (f, p, n) => { fs.mkdirSync(full(f, p, n)) },
    path_filestat_get: (f, _l, p, n, out) => { stat(out, fs.statSync(full(f, p, n))) },
    path_open: (f, _l, p, n, o, rights, _i, flags, out) => {
      const path = full(f, p, n), make = o & 1, dir = o & 2, excl = o & 4, trunc = o & 8, has = fs.existsSync(path)
      if (!has && !make) return E.NOENT; if (has && make && excl) return E.EXIST
      if (has && fs.statSync(path).isDirectory()) { fds.set(next, { path, dir: 1 }); v().setUint32(out, next++, true); return 0 } if (dir) return E.NOTDIR
      const write = (BigInt(rights) >> 6n) & 1n
      fds.set(next, { path, at: 0, append: flags & 1, fd: fs.openSync(path, trunc || !has ? 'w+' : write ? 'r+' : 'r') }); v().setUint32(out, next++, true); return 0
    },
    path_remove_directory: (f, p, n) => { fs.rmdirSync(full(f, p, n)) }, path_unlink_file: (f, p, n) => { fs.unlinkSync(full(f, p, n)) },
    poll_oneoff: (_a, _b, n, out) => { v().setUint32(out, n, true); return 0 }, proc_exit: (c) => { throw new Error('engine stopped ' + c + ' ' + err) },
  }
  for (const k in wasi) wasi[k] = safe(wasi[k]); wasi.proc_exit = (c) => { throw new Error('engine stopped ' + c + ' ' + err) }
  const imports = { wasi_snapshot_preview1: wasi, env: Object.fromEntries(['attr_init', 'attr_setstacksize', 'attr_destroy', 'create', 'join', 'detach'].map((k) => ['pthread_' + k, () => 11])) }
  const { instance } = await WebAssembly.instantiate(await (await fetch('engine.wasm')).arrayBuffer(), imports)
  const x = instance.exports; mem = x.memory; x.__wasm_call_ctors()
  return (line) => { const b = new TextEncoder().encode(line), p = x.phone_alloc(b.length); u8(p, b.length).set(b); const n = x.phone_handle(p, b.length); return new TextDecoder().decode(u8(x.phone_reply(), n)) }
}
exports.spawn = () => {
  const child = new EventEmitter(), out = new EventEmitter(); let gone = false, line = Promise.resolve()
  Object.assign(child, { pid: 2, killed: false, stdout: out, stderr: Object.assign(new EventEmitter(), { setEncoding() {} }), kill() { child.killed = gone = true } })
  child.stdin = Object.assign(new EventEmitter(), { write(s, cb) {
    cb?.()
    line = line.then(async () => { engine ||= load(); const run = await engine; await new Promise((r) => setTimeout(r)); if (gone) return; const reply = run(s.trim()); if (reply) out.emit('line', reply) })
      .catch((e) => { console.error('[phone] engine', e); engine = undefined; gone = true; line = Promise.resolve(); child.stderr.emit('data', String(e)); child.emit('exit', 1, null) })
    return true
  } })
  return child
}
exports.createInterface = ({ input }) => Object.assign(input, { close() {} })
exports.execFile = (_f, ...a) => a.at(-1)(new Error('not on a phone'))
