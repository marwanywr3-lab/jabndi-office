// A module phones do not have. Everything can be read and called; nothing happens.
const none = () => { const p = new Proxy(function () {}, { get: (_t, k) => (k === 'then' || k === '__esModule' || typeof k === 'symbol' ? undefined : none()), apply: () => none(), construct: () => none() }); return p }
// bundled imports copy a module's own names and inherit the rest, so the rest lives on the prototype
module.exports = Object.create(new Proxy({}, { get: (_t, k) => (k === 'then' || k === '__esModule' || typeof k === 'symbol' ? undefined : none()) }))
