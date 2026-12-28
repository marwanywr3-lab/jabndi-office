import esbuild from 'esbuild'
import path from 'path'
const GO = '/home/claude/src/go', here = import.meta.dirname
const S = (f) => path.join(here, 'shim', f + '.js'), M = (m) => path.join(here, 'node_modules', m)
const map = { jszip: path.join(GO, 'node_modules/jszip/lib/index.js'), 'readable-stream': M('stream-browserify/index.js'), electron: S('electron'), fs: S('fs'), 'fs/promises': S('fsp'), os: S('os'), crypto: S('crypto'), url: S('url'), path: S('path'), events: M('events/events.js'), buffer: M('buffer/index.js'), stream: M('stream-browserify/index.js'), 'stream/promises': S('stream-promises'), util: M('util/util.js'), assert: M('assert/build/assert.js'), zlib: M('browserify-zlib/lib/index.js'), string_decoder: M('string_decoder/lib/string_decoder.js') }
const off = /^(electron-updater|child_process|worker_threads|net|http|https|tls|dns|dns\/promises|readline|readline\/promises|module|vm|perf_hooks|async_hooks|sqlite|http2|dgram|cluster|v8|tty|timers|timers\/promises|inspector|diagnostics_channel|constants|punycode|querystring|undici|jsdom|@napi-rs\/canvas|@genspark\/cli)$/
export async function host(app, extra = {}) {
  const r = await esbuild.build({
    entryPoints: [path.join(here, 'entry', app + '.ts')], bundle: true, format: 'iife', outfile: path.join(here, 'www', app, 'host.js'), platform: 'browser', target: 'chrome115', minify: true, metafile: true, logLevel: 'error', legalComments: 'none',
    inject: [S('globals')], define: { __dirname: '"/app/out/main"', __filename: '"/app/out/main/index.js"', 'import.meta.url': '"file:///app/out/main/index.js"', 'process.env.NODE_ENV': '"production"' },
    loader: { '.wasm': 'file', '.ttf': 'file', '.md': 'text' }, nodePaths: [path.join(GO, 'node_modules')], conditions: ['browser', 'import', 'module'],
    plugins: [{ name: 'phone', setup(b) {
      b.onResolve({ filter: /^(node:)?[\w@/.-]+$/ }, (a) => { const n = a.path.replace(/^node:/, ''); if (app === 'sheets' && (n === 'child_process' || n === 'readline')) return { path: S('engine') }; if (map[n] && !(extra.keep || []).includes(n)) return { path: map[n] }; if (off.test(n)) return { path: S('none') } })
      b.onResolve({ filter: /\/font-scan$/ }, () => ({ path: S('font-scan') }))
      b.onResolve({ filter: /\?(asset|raw|nodeWorker|modulePath)/ }, (a) => { const [f, q] = a.path.split('?'); return { path: path.resolve(a.resolveDir, f), namespace: q.startsWith('raw') ? 'raw' : 'asset', pluginData: a } })
      b.onResolve({ filter: /^@genoffice\/.*\?asset$/ }, (a) => ({ path: a.path, namespace: 'asset' }))
      b.onLoad({ filter: /harfbuzz\.js$/ }, async (a) => ({ contents: (await import('fs')).readFileSync(a.path, 'utf8').replace('process.type!="renderer"', 'false') }))
      b.onLoad({ filter: /.*/, namespace: 'asset' }, (a) => ({ contents: `module.exports=${JSON.stringify('/app/assets/' + path.basename(a.path.split('?')[0]))}` }))
      b.onLoad({ filter: /.*/, namespace: 'raw' }, async (a) => ({ contents: (await import('fs')).readFileSync(a.path, 'utf8'), loader: 'text' }))
    } }],
  })
  const o = Object.values(r.metafile.outputs)[0]; console.log(app, (o.bytes / 1e6).toFixed(1) + ' MB'); return r
}
if (process.argv[2]) await host(process.argv[2])
