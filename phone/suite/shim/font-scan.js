const fs = require('./fs')
const list = (d) => { try { return fs.readdirSync(d) } catch { return [] } }
exports.scanFontDirs = (tasks) => tasks.map((t) => (t.kind === 'flat' ? { kind: 'flat', files: list(t.dir).filter((n) => /\.(ttf|otf)$/i.test(n)) } : { kind: 'cloud', roots: [] }))
