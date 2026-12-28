const done = (s) => new Promise((ok, no) => { s.once('finish', ok); s.once('error', no) })
exports.finished = done
exports.pipeline = async (...s) => { const last = done(s.at(-1)), fail = new Promise((_, no) => s.forEach((x) => x.once('error', no))); fail.catch(() => {}); s.reduce((a, b) => a.pipe(b)); await Promise.race([last, fail]) }
