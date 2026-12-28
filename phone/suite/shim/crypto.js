const real = require('crypto-browserify')
module.exports = Object.assign({}, real, { randomUUID: () => crypto.randomUUID(), webcrypto: crypto, getRandomValues: (a) => crypto.getRandomValues(a), timingSafeEqual: (a, b) => a.length === b.length && a.every((x, i) => x === b[i]) })
