// The touch layer around an editor: top bar, bottom tools, and what replaces Windows dialogs.
(() => {
  const app = /\/(docs|sheets|slides)\//.exec(location.pathname)[1]
  const file = window.phoneFile, shell = window.parent !== window ? window.parent.shell : null
  const ar = file?.lang === 'ar', L = (en, a) => (ar ? a : en)
  const html = document.documentElement
  html.classList.add('phone', 'p-' + app); html.dir ||= 'ltr'
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
  const menu = (id, ...a) => window.phoneIpc.send(app === 'slides' ? 'slides:menu' : 'menu:command', id, ...a)
  const sheet = (c) => window.phoneCommand?.(c)
  const editing = () => { const a = document.activeElement; return !!a && (a.isContentEditable || a.tagName === 'TEXTAREA') }

  const P = {
    back: '<path d="M16 5l-8 8 8 8"/>', fwd: '<path d="M10 5l8 8-8 8"/>', undo: '<path d="M9 6L4 11l5 5M4 11h11a6 6 0 010 12h-3"/>', redo: '<path d="M17 6l5 5-5 5M22 11H11a6 6 0 000 12h3"/>',
    bold: '<path d="M8 5h6a4 4 0 010 8H8zM8 13h7a4 4 0 010 8H8z"/>', italic: '<path d="M11 5h8M7 21h8M15 5l-4 16"/>', under: '<path d="M8 4v8a5 5 0 0010 0V4M6 22h14"/>',
    head: '<path d="M6 5v16M18 5v16M6 13h12"/>', list: '<path d="M10 7h12M10 13h12M10 19h12"/><circle cx="5" cy="7" r="1"/><circle cx="5" cy="13" r="1"/><circle cx="5" cy="19" r="1"/>',
    al: '<path d="M4 6h18M4 11h11M4 16h18M4 21h11"/>', ac: '<path d="M4 6h18M8 11h10M4 16h18M8 21h10"/>', ar: '<path d="M4 6h18M11 11h11M4 16h18M11 21h11"/>', aj: '<path d="M4 6h18M4 11h18M4 16h18M4 21h18"/>',
    color: '<path d="M8 17L13 5l5 12M10 13h6"/><path d="M5 22h16" stroke-width="4" stroke="#9e3d32"/>', mark: '<path d="M5 22h16M8 17l-1-4 9-9 5 5-9 9z"/>', fill: '<path d="M5 13l8-8 8 8-8 8zM5 13h16"/>',
    pic: '<rect x="4" y="5" width="18" height="16" rx="2"/><path d="M4 18l5-5 4 4 3-3 6 5"/><circle cx="16" cy="10" r="1.5"/>', table: '<rect x="4" y="5" width="18" height="16" rx="1"/><path d="M4 10h18M4 15.500h18M10 5v16M16 5v16"/>',
    view: '<rect x="8" y="3" width="10" height="20" rx="2"/><path d="M11 8h4M11 12h4"/>', page: '<path d="M6 3h10l5 5v15H6zM16 3v5h5"/>', find: '<circle cx="11" cy="11" r="7"/><path d="M16 16l6 6"/>',
    sum: '<path d="M19 6V4H7l7 9-7 9h12v-2"/>', cells: '<rect x="4" y="4" width="18" height="6"/><path d="M13 14v9M8.500 18.500h9"/>', merge: '<rect x="4" y="7" width="18" height="12"/><path d="M8 13h3M18 13h-3M10 11l2 2-2 2M16 11l-2 2 2 2"/>',
    sort: '<path d="M8 5v16M4 17l4 4 4-4M15 7h7M15 13h5M15 19h3"/>', filter: '<path d="M4 5h18l-7 9v7l-4-2v-5z"/>', freeze: '<rect x="4" y="4" width="18" height="18"/><path d="M4 9h18M9 4v18"/>', num: '<path d="M7 9l3-3v14M15 8a3 3 0 116 1c0 3-6 6-6 11h6"/>',
    add: '<rect x="4" y="6" width="18" height="14" rx="1"/><path d="M13 10v6M10 13h6"/>', dup: '<rect x="4" y="4" width="13" height="11"/><path d="M9 19v3h13V11h-3"/>', del: '<path d="M5 7h16M10 7V4h6v3M7 7l1 15h10l1-15M11 11v7M15 11v7"/>', box: '<rect x="3" y="5" width="20" height="16" stroke-dasharray="3 3"/><path d="M9 10h8M13 10v7"/>',
    big: '<path d="M3 21l6-15 6 15M5 16h8M20 6v6M17 9h6"/>', small: '<path d="M3 21l6-15 6 15M5 16h8M17 9h6"/>', play: '<path d="M8 4l13 9-13 9z"/>', more: '<path d="M4 7h18M4 13h18M4 19h18"/>', dir: '<path d="M11 4v12M16 4v12M19 4h-9a4 4 0 000 8h1M5 21h16M8 18l-3 3 3 3"/>', ok: '<path d="M5 14l5 5L21 7"/>', shape: '<circle cx="10" cy="16" r="6"/><rect x="12" y="4" width="11" height="11"/>',
  }
  const icon = (n) => `<svg viewBox="0 0 26 26" aria-hidden="true">${P[n]}</svg>`
  const hold = (e) => { e.preventDefault() } // pressing a tool must not take the caret away
  const button = (n, label, act, cls = '') => { const b = el('button', { type: 'button', className: cls, innerHTML: icon(n) + `<span>${label}</span>`, onmousedown: hold, onclick: act }); b.dataset.t = n; return b }

  // text is measured and drawn with these, so they must be in before the first page is
  const faces = app === 'slides' ? ['Arial', 'Times New Roman', 'Carlito GO', 'Noto Sans Arabic', 'Noto Naskh Arabic', 'Calibri', 'Tahoma', 'Segoe UI'] : app === 'sheets' ? ['Calibri', 'Arial'] : ['Arial']
  const inHead = new Promise((r) => (app === 'sheets' ? addEventListener('DOMContentLoaded', () => setTimeout(r)) : r()))
  window.phoneReady = Promise.race([inHead.then(() => Promise.all(faces.flatMap((f) => ['', 'bold '].map((w) => document.fonts.load(`${w}16px '${f}'`, 'aا').catch(() => {}))))), new Promise((r) => setTimeout(r, 4000))])

  // Arabic letters hang lower than Latin ones; the grid cuts text at the font's stated depth
  // (added last: the editor's own font list would win otherwise)
  if (app === 'sheets') document.addEventListener('DOMContentLoaded', () => { document.head.append(el('style', { textContent: ['Arial', 'Helvetica', 'Noto Sans Arabic', 'Cairo', 'Tajawal', 'Tahoma', 'Segoe UI'].flatMap((f) => [['', 400], ['bd', 700]].map(([s, w]) => `@font-face{font-family:'${f}';src:url(../fonts/arial${s}.ttf);font-weight:${w};font-display:block;descent-override:43%}`)).join('') + ['Calibri', 'Calibri Light', 'Carlito'].flatMap((f) => [['Regular', 400], ['Bold', 700]].map(([s, w]) => `@font-face{font-family:'${f}';src:url(../fonts/Carlito-${s}.ttf);font-weight:${w};font-display:block;descent-override:43%}@font-face{font-family:'${f}';src:url(../fonts/arial${w > 400 ? 'bd' : ''}.ttf);font-weight:${w};unicode-range:U+600-6FF,U+750-77F,U+FB50-FDFF,U+FE70-FEFF}`)).join('') })) })

  /* ---------- tools per app ---------- */
  const INK = ['#2b2a27', '#3f4e63', '#5a6b4d', '#97543a', '#9e3d32', '#0b63c5', '#c00000', '#ffffff'], SOFT = ['none', '#ffe680', '#cfe8c5', '#cfe0f5', '#f8cfcf', '#e6dfd1', '#3f4e63', '#5a6b4d']
  const pick = (title, list) => (e) => pop(e.currentTarget, title, list)
  const colors = (title, set, act) => (e) => pop(e.currentTarget, title, set.map((c) => ({ c, act: () => act(c) })))
  let web = true
  const slideText = (kind) => () => { if (editing()) document.execCommand(kind); else window.phoneFormat?.onTextToggle(kind) }
  const slideSize = (step) => () => { const b = [...document.querySelectorAll('.ribbon [aria-label]')]; void b; const c = window.phoneContext?.current; const run = c?.slide?.nodes?.find((n) => n.sourceId === c.selectedIds[0]); const r = findRun(run); if (r) window.phoneFormat.onFontSize(Math.max(6, Math.round(r / (c.slide.scale || 1) * 0.75) + step)) }
  const findRun = (n) => { const l = n?.text?.lines?.flatMap((x) => x.runs) || []; return l.find((r) => r.text?.trim())?.fontSizePx || l[0]?.fontSizePx || 0 }
  const aligns = (go) => pick(L('Align', 'المحاذاة'), [['ar', L('Right', 'يمين'), 'right'], ['ac', L('Centre', 'وسط'), 'center'], ['al', L('Left', 'يسار'), 'left']].map(([i, t, v]) => ({ i, t, act: () => go(v) })))
  const TOOLS = {
    docs: [
      ['bold', L('Bold', 'عريض'), () => menu('bold')], ['italic', L('Italic', 'مائل'), () => menu('italic')], ['under', L('Underline', 'تسطير'), () => menu('underline')],
      ['head', L('Heading', 'عنوان'), pick(L('Text style', 'نوع النص'), [['Title', L('Title', 'العنوان الرئيسي')], ['Heading1', L('Heading 1', 'عنوان ١')], ['Heading2', L('Heading 2', 'عنوان ٢')], ['', L('Body text', 'نص عادي')]].map(([v, t]) => ({ t, act: () => (v ? menu('apply-style', v) : menu('style-normal')) })))],
      ['list', L('List', 'قائمة'), pick(L('List', 'قائمة'), [{ t: L('Bullets', 'نقاط'), i: 'list', act: () => menu('bullets') }, { t: L('Numbers', 'أرقام'), i: 'num', act: () => menu('numbering') }])],
      ['ar', L('Align', 'محاذاة'), aligns((v) => menu('align-' + v))],
      ['dir', L('Direction', 'الاتجاه'), pick(L('Direction', 'الاتجاه'), [{ t: L('Right to left', 'من اليمين لليسار'), act: () => menu('direction-rtl') }, { t: L('Left to right', 'من اليسار لليمين'), act: () => menu('direction-ltr') }])],
      ['color', L('Colour', 'لون'), colors(L('Text colour', 'لون النص'), INK, (c) => menu('font-color', c))], ['mark', L('Highlight', 'تمييز'), colors(L('Highlight', 'تمييز'), ['none', 'yellow', 'green', 'cyan', 'magenta', 'lightGray'], (c) => menu('highlight', c))],
      ['big', L('Bigger', 'أكبر'), () => menu('font-grow')], ['small', L('Smaller', 'أصغر'), () => menu('font-shrink')],
      ['pic', L('Picture', 'صورة'), () => menu('insert-image')], ['table', L('Table', 'جدول'), () => menu('insert-table-grid', '3x3')],
      ['page', L('Page', 'صفحة'), (e) => { web = !web; menu(web ? 'view-web-layout' : 'view-print-layout'); const b = e.currentTarget; b.innerHTML = icon(web ? 'page' : 'view') + `<span>${web ? L('Page', 'صفحة') : L('Phone', 'جوال')}</span>`; html.classList.toggle('web', web); setTimeout(() => menu(web ? 'zoom-100' : 'zoom-page-width'), 300) }],
      ['find', L('Find', 'بحث'), () => menu('find')],
    ],
    sheets: [
      ['bold', L('Bold', 'عريض'), () => sheet('bold')], ['fill', L('Fill', 'تعبئة'), colors(L('Cell colour', 'لون الخلية'), SOFT, (c) => sheet('fill:' + c))], ['color', L('Colour', 'لون'), colors(L('Text colour', 'لون النص'), INK, (c) => sheet('font-color:' + c))],
      ['sum', L('Sum', 'دالة'), pick(L('Quick formula', 'معادلة سريعة'), [['SUM', L('Sum', 'المجموع')], ['AVERAGE', L('Average', 'المتوسط')], ['COUNT', L('Count', 'العدد')], ['MAX', L('Largest', 'الأكبر')], ['MIN', L('Smallest', 'الأصغر')]].map(([f, t]) => ({ t, act: () => sheet('autofn:' + f) })))],
      ['num', L('Number', 'رقم'), pick(L('Number format', 'شكل الرقم'), [['General', L('Plain', 'عادي')], ['#,##0', '1,000'], ['#,##0.00', '1,000.00'], ['0%', '10%'], ['yyyy-mm-dd', L('Date', 'تاريخ')]].map(([f, t]) => ({ t, act: () => sheet('format:' + f) })))],
      ['ar', L('Align', 'محاذاة'), aligns((v) => sheet('align:' + v))],
      ['cells', L('Rows', 'صفوف'), pick(L('Rows and columns', 'الصفوف والأعمدة'), [['insert-row-here', L('Insert row', 'أضف صف')], ['insert-col-here', L('Insert column', 'أضف عمود')], ['delete-row-here', L('Delete row', 'احذف الصف')], ['delete-col-here', L('Delete column', 'احذف العمود')]].map(([c, t]) => ({ t, act: () => sheet(c) })))],
      ['sort', L('Sort', 'ترتيب'), pick(L('Sort', 'ترتيب'), [{ t: L('Smallest first', 'من الأصغر'), act: () => sheet('sort:asc') }, { t: L('Largest first', 'من الأكبر'), act: () => sheet('sort:desc') }])],
      ['filter', L('Filter', 'تصفية'), () => sheet('filter-toggle')], ['freeze', L('Freeze', 'تثبيت'), pick(L('Freeze', 'تثبيت'), [['freeze-top-row', L('Top row', 'أول صف')], ['freeze-first-col', L('First column', 'أول عمود')], ['unfreeze', L('Unfreeze', 'إلغاء التثبيت')]].map(([c, t]) => ({ t, act: () => sheet(c) })))],
      ['del', L('Clear', 'مسح'), () => sheet('clear-contents')],
    ],
    slides: [
      ['add', L('New slide', 'شريحة'), () => menu('new-slide')], ['box', L('Text box', 'مربع نص'), () => menu('insert-text-box')], ['pic', L('Picture', 'صورة'), () => menu('insert-picture')],
      ['bold', L('Bold', 'عريض'), slideText('bold')], ['italic', L('Italic', 'مائل'), slideText('italic')], ['under', L('Underline', 'تسطير'), slideText('underline')],
      ['color', L('Colour', 'لون'), colors(L('Text colour', 'لون النص'), INK, (c) => (editing() ? window.phoneFormat?.onTextColor(c) : window.phoneFormat?.onElementTextColor(c)))],
      ['big', L('Bigger', 'أكبر'), slideSize(4)], ['small', L('Smaller', 'أصغر'), slideSize(-4)],
      ['ar', L('Align', 'محاذاة'), aligns((v) => window.phoneFormat?.onAlign(v))],
      ['dup', L('Duplicate', 'تكرار'), () => menu('duplicate-slide')], ['del', L('Delete', 'حذف'), pick(L('Delete', 'حذف'), [{ t: L('Delete selected item', 'احذف العنصر المحدد'), act: () => menu('clear') }, { t: L('Delete this slide', 'احذف هذه الشريحة'), act: () => menu('delete-slide') }])],
      ['play', L('Present', 'عرض'), () => present()],
    ],
  }[app]

  /* ---------- bars ---------- */
  const top = el('header', { id: 'ptop' }), nav = el('nav', { id: 'pnav' }), strip = el('div', { id: 'pstrip' })
  const save = el('button', { type: 'button', id: 'psave', textContent: L('Save', 'حفظ'), onmousedown: hold, onclick: () => shell?.save() })
  const plain = (n, label, act) => el('button', { type: 'button', className: 'pic', ariaLabel: label, innerHTML: icon(n), onmousedown: hold, onclick: act })
  const undo = (c) => () => (app === 'sheets' ? sheet(c) : menu(c))
  top.append(plain(ar ? 'fwd' : 'back', L('Back', 'رجوع'), () => shell?.back()), el('b', {}, el('bdi', { textContent: file?.name || '' })), plain('undo', L('Undo', 'تراجع'), undo('undo')), plain('redo', L('Redo', 'إعادة'), undo('redo')), save)
  strip.append(...TOOLS.map(([n, t, f]) => button(n, t, f)))
  const all = button('more', L('All tools', 'كل الأدوات'), () => { html.classList.toggle('tools'); all.classList.toggle('on', html.classList.contains('tools')); setTimeout(() => dispatchEvent(new Event('resize')), 30) }, 'pall')
  nav.append(strip, all); top.dir = nav.dir = ar ? 'rtl' : 'ltr'

  /* ---------- pop-ups ---------- */
  const shade = el('div', { id: 'pshade', hidden: true }), box = el('section', { id: 'pbox', hidden: true, dir: ar ? 'rtl' : 'ltr' })
  let closed = null
  const shut = (v) => { box.hidden = shade.hidden = true; const f = closed; closed = null; f?.(v) }
  shade.onmousedown = hold; shade.onclick = () => shut()
  function pop(_from, title, list) {
    box.replaceChildren(el('h3', { textContent: title }))
    if (list[0].c) box.append(el('div', { className: 'pc' }, ...list.map((x) => { const b = el('button', { type: 'button', onmousedown: hold, ariaLabel: x.c, onclick: () => { shut(); x.act() } }); x.c === 'none' ? b.classList.add('none') : (b.style.background = x.c); return b })))
    else box.append(...list.map((x) => el('button', { type: 'button', className: 'pr', onmousedown: hold, innerHTML: (x.i ? icon(x.i) : '') + `<span>${x.t}</span>`, onclick: () => { shut(); x.act() } })))
    box.hidden = shade.hidden = false
  }
  // questions the editor would ask in a Windows message box
  window.phoneAsk = (o) => new Promise((done) => {
    const n = o.cancelId ?? (o.buttons?.length || 1) - 1
    closed = (v) => done({ response: v ?? n, checkboxChecked: false })
    box.replaceChildren(el('h3', { textContent: o.message || '' }), ...(o.detail ? [el('p', { textContent: o.detail })] : []), ...(o.buttons?.length ? o.buttons : ['OK']).map((t, i) => el('button', { type: 'button', className: 'pr' + (i === (o.defaultId ?? 0) ? ' main' : ''), textContent: t.replace(/&(?=\w)/, ''), onclick: () => shut(i) })))
    box.hidden = shade.hidden = false
  })
  window.phoneError = (t, m) => window.phoneAsk({ message: t, detail: m, buttons: [L('Close', 'إغلاق')] })
  window.phoneLink = (u) => /^https?:/.test(u) && window.parent.Phone?.link?.(u)
  window.phoneSave = (o) => { const ext = file.name.split('.').pop(); const f = '/docs/' + (o?.defaultPath || file.name).split('/').pop(); return Promise.resolve(f.endsWith('.' + ext) ? { canceled: false, filePath: file.path } : { canceled: true, filePath: '' }) }
  window.phoneOpen = (o) => new Promise((done) => {
    const want = (o?.filters || []).flatMap((f) => f.extensions || []), pics = want.some((x) => /^(png|jpe?g)$/i.test(x))
    const i = el('input', { type: 'file', accept: pics || !want.length ? 'image/*' : '*/*' }); i.style.display = 'none'; document.body.append(i)
    i.oncancel = () => { i.remove(); done(null) }
    i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return done(null); const p = '/tmp/' + Date.now() + '-' + f.name.replace(/[^\w.\u0600-\u06ff -]/g, '_'); window.phoneFs.writeFileSync(p, new Uint8Array(await f.arrayBuffer())); done({ canceled: false, filePaths: [p] }) }
    i.click()
  })

  /* ---------- save ---------- */
  const fs = window.phoneFs, at = () => { try { return fs.statSync(file.path).mtimeMs } catch { return 0 } }
  let trouble = null; const complain = console.error
  console.error = (...a) => { complain(...a); if (/save failed/i.test(String(a[0]))) trouble = String(a[1] || a[0]) }
  let sent = at(), touched = false, edits = 0
  window.phoneIpc.listen('workbook:pending-edits', (_e, n) => (edits = n))
  if (app === 'docs') setInterval(() => { const e = document.querySelector('.editor-scroll .ProseMirror')?.editor; if (e && !e.phone) { e.phone = true; e.on('transaction', ({ transaction: t }) => { if (t.docChanged && window.phoneOpened) touched = true }) } }, 300)
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  window.phoneEditor = {
    /** Has the editor write the file; true when it differs from what the phone has. */
    async write() {
      if (!window.phoneOpened) throw new Error('nothing open')
      if (app === 'sheets') await commit()
      const need = await this.changed()
      document.activeElement?.blur?.(); await wait(60)
      const before = at(); trouble = null
      app === 'sheets' ? window.phoneIpc.send('menu:action', 'save') : menu('save')
      const busy = () => [...window.phoneIpc.calls.values()].some((c) => /save|write|export/i.test(c))
      for (let t = 0, still = 0; t < 90000; t += 50) { await wait(50); still = busy() ? 0 : still + 50; if (trouble) break; if (still >= (at() > before ? 150 : need ? 20000 : 700)) break }

      if (trouble || (need && at() === before && before === sent)) throw new Error(trouble || 'the editor did not write the file')
      return at() !== sent
    },
    /** Whether anything was changed since the phone last got the file. */
    async changed() {
      if (!window.phoneOpened) return false
      if (app === 'sheets') await commit()
      if (at() !== sent) return true // written by the editor, not handed over yet
      if (app === 'slides') { document.activeElement?.blur?.(); await wait(400); return window.slidesApi.isDirty() }
      if (app === 'sheets') { await wait(250); return edits > 0 }
      return touched
    },
    bytes: () => new Uint8Array(fs.readFileSync(file.path)),
    kept() { sent = at(); touched = false },
    back() { if (!box.hidden) { shut(); return true } if (document.querySelector('#pshow')) { endShow(); return true } if (html.classList.contains('tools')) { all.click(); return true } return false },
  }

  /* ---------- Tatami: touch on the grid, and a bar to type in ---------- */
  let commit = async () => {}
  if (app === 'sheets') {
    const ref = el('b'), input = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, dir: 'auto', enterKeyHint: 'next', ariaLabel: L('Cell content', 'محتوى الخلية') }), ok = plain('ok', L('Enter', 'إدخال'), () => commit(true))
    const bar = el('form', { id: 'pcell', onsubmit: (e) => { e.preventDefault(); commit(true) } }, ref, input, ok); input.setAttribute('autocapitalize', 'off')
    document.addEventListener('DOMContentLoaded', () => document.body.append(bar)); let cell = null, typed = false, gone = document.createElement('i')
    const book = () => window.phoneUniver?.univerAPI.getActiveWorkbook()
    const col = (c) => { let s = ''; for (c++; c; c = (c - 1) / 26 | 0) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s }
    const now = () => { const s = book()?.getActiveSheet(), r = s?.getActiveRange?.() || book()?.getActiveRange?.(); return r ? { s, r: r.getRow(), c: r.getColumn(), id: s.getSheetId() } : null }
    const show = () => { const r = cell.s.getRange(cell.r, cell.c), f = r.getFormula?.(), v = r.getValue(), z = r.getNumberFormat?.() || ''; input.value = f || (v == null ? '' : typeof v === 'number' && /[ymdhs%]/i.test(z) && !/general/i.test(z) ? r.getDisplayValue() : String(v)); ref.textContent = col(cell.c) + (cell.r + 1); typed = false }
    input.oninput = () => (typed = true)
    commit = async (next) => {
      const c = cell
      if (typed && c) { typed = false; const r = c.s.getRange(c.r, c.c); r.setValue(window.phoneCell(input.value, r.getNumberFormat?.())); await wait(30) }
      if (next && c) { c.s.setActiveSelection?.(c.s.getRange(c.r + 1, c.c)); setTimeout(() => { tick(); input.focus(); input.select() }, 40) }
    }
    const tick = () => { try { const n = now(); if (!n) return; if (!cell || n.r !== cell.r || n.c !== cell.c || n.id !== cell.id) { if (typed) commit(); cell = n; show() } else if (!typed && document.activeElement !== input) show() } catch {} }
    setInterval(tick, 200)
    // the grid keeps a hidden text field focused; without this the keyboard opens on every tap
    const mute = () => document.querySelectorAll('#univer-container [contenteditable],#univer-container textarea').forEach((e) => { if (e.inputMode !== 'none') e.inputMode = 'none' })
    new MutationObserver(mute).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['contenteditable'] })
    // finger: drag moves the sheet, tap picks a cell, second tap types in it, hold then drag selects many
    let t = null, last = { time: 0 }, glide = 0
    const page = () => document.querySelector('canvas[id^=univer-sheet]')
    const touchable = (n) => !!n.closest?.('#univer-container') && !n.closest('button') && (n.id?.startsWith('univer-sheet') || !!n.closest('.shape-editable'))
    const onGrid = (e) => e.pointerType === 'touch' && e.isTrusted && touchable(e.target)
    const mouse = (type, e, target, down) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: e.x, clientY: e.y, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: down ? 1 : 0, detail: 1, view: window }))
    const roll = (x, y, dx, dy, target) => target.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaX: dx, deltaY: dy }))
    const stop = (e) => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault() }
    const fingers = new Map(); let pinch = 0
    addEventListener('pointerdown', (e) => {
      if (!onGrid(e)) return
      stop(e); cancelAnimationFrame(glide); fingers.set(e.pointerId, e)
      if (fingers.size === 2) { clearTimeout(t?.hold); t = null; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); return }
      const p = { x: e.clientX, y: e.clientY, at: e.target, mode: 'tap', vx: 0, vy: 0, time: e.timeStamp }
      p.hold = setTimeout(() => { p.mode = 'pick'; mouse('pointerdown', p, p.at, true); navigator.vibrate?.(15) }, 380); t = p
    }, true)
    addEventListener('pointermove', (e) => {
      if (!onGrid(e) && !(t && e.isTrusted && e.pointerType === 'touch')) return
      stop(e); if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e)
      if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (Math.abs(d / pinch - 1) > 0.09) { const s = book()?.getActiveSheet(); const z = Math.min(3, Math.max(0.4, (s?.getZoom?.() || 1) * d / pinch)); s?.zoom?.(+z.toFixed(2)); pinch = d } return }
      if (!t) return
      const dx = e.clientX - t.x, dy = e.clientY - t.y
      if (t.mode === 'tap' && Math.hypot(dx, dy) > 9) { clearTimeout(t.hold); t.mode = 'roll' }
      if (t.mode === 'roll') { roll(t.x, t.y, -dx, -dy, page()); const k = Math.max(1, e.timeStamp - t.time); t.vx = -dx / k; t.vy = -dy / k; t.time = e.timeStamp; t.x = e.clientX; t.y = e.clientY }
      if (t.mode === 'pick') mouse('pointermove', { x: e.clientX, y: e.clientY }, t.at, true)
    }, true)
    const up = (e) => {
      if (!fingers.has(e.pointerId)) return
      stop(e); fingers.delete(e.pointerId); const p = t; t = null; if (!p) return; clearTimeout(p.hold)
      const here = { x: e.clientX, y: e.clientY }
      if (p.mode === 'tap' && e.type === 'pointerup') {
        // the same cell again: type in it (sent on, it would open the desktop editor inside the cell)
        if (p.at === page() && e.timeStamp - last.time < 1500 && Math.hypot(here.x - last.x, here.y - last.y) < 14) { last.time = 0; input.focus(); input.select(); return }
        if (typed) commit()
        mouse('pointermove', here, p.at, false); mouse('pointerdown', here, p.at, true); mouse('pointerup', here, p.at, false)
        tick(); last = { time: e.timeStamp, ...here }
      } else if (p.mode === 'pick') mouse('pointerup', here, p.at, false)
      else if (p.mode === 'roll' && e.timeStamp - p.time < 60) { let { vx, vy } = p, prev = performance.now(); const go = (n) => { const k = n - prev; prev = n; vx *= 0.995 ** k; vy *= 0.995 ** k; roll(p.x, p.y, vx * k, vy * k, page()); if (Math.hypot(vx, vy) > 0.03) glide = requestAnimationFrame(go) }; glide = requestAnimationFrame(go) }
    }
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true)
    for (const n of ['touchstart', 'touchmove', 'touchend']) addEventListener(n, (e) => { if (touchable(e.target)) stop(e) }, { capture: true, passive: false })
  }

  /* ---------- pinch for Washi and Shoji ---------- */
  if (app !== 'sheets') {
    let d0 = 0
    const span = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
    addEventListener('touchstart', (e) => { if (e.touches.length === 2) d0 = span(e) }, { capture: true, passive: true })
    addEventListener('touchmove', (e) => { if (e.touches.length !== 2 || !d0) return; e.preventDefault(); e.stopPropagation(); const d = span(e); if (Math.abs(d - d0) < 6) return; e.target.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: (d0 - d) * 0.9, clientX: (e.touches[0].clientX + e.touches[1].clientX) / 2, clientY: (e.touches[0].clientY + e.touches[1].clientY) / 2 })); d0 = d }, { capture: true, passive: false })
  }

  /* ---------- Shoji: a second tap on selected text types in it, however slow ---------- */
  if (app === 'slides') {
    let from = null
    const one = () => { const c = window.phoneContext?.current; return c && c.selectedIds.length === 1 && !c.editing && !c.editingCell ? c.selectedIds[0] : null }
    addEventListener('pointerdown', (e) => { from = e.pointerType === 'touch' && e.target.tagName === 'CANVAS' && e.target.closest('.stage-col') ? { id: one(), x: e.clientX, y: e.clientY } : null }, true)
    addEventListener('pointerup', (e) => {
      const f = from; from = null
      if (!f?.id || Math.hypot(e.clientX - f.x, e.clientY - f.y) > 10) return
      setTimeout(() => { if (one() === f.id) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', code: 'F2', keyCode: 113, bubbles: true, cancelable: true })) }, 330)
    }, true)
  }

  /* ---------- Shoji: present ---------- */
  // The stage itself fills the screen: same drawing, sharp at any size.
  let endShow = () => {}
  function present() {
    const thumbs = () => [...document.querySelectorAll('.slide-list .thumb')]
    document.activeElement?.blur?.(); html.classList.remove('tools'); all.classList.remove('on')
    const veil = el('div', { id: 'pshow' }), fit = () => { menu('zoom-fit') }
    const go = (n) => { const list = thumbs(), i = Math.max(0, list.findIndex((t) => t.classList.contains('active'))), next = list[i + n]; if (next) next.click(); else if (n > 0) endShow() }
    let x = 0; veil.onpointerdown = (e) => (x = e.clientX)
    veil.onpointerup = (e) => { const d = e.clientX - x; go(Math.abs(d) > 40 ? (d < 0 ? 1 : -1) * (ar ? -1 : 1) : (e.clientX > innerWidth / 2) !== ar ? 1 : -1) }
    endShow = () => { veil.remove(); html.classList.remove('show'); window.parent.Phone?.full?.(false); setTimeout(fit, 200) }
    html.classList.add('show'); window.parent.Phone?.full?.(true); document.body.append(veil); setTimeout(fit, 200); setTimeout(fit, 700)
  }

  const opened = () => { if (window.phoneFailed) return; window.phoneOpened = true; shell?.opened() }
  addEventListener('DOMContentLoaded', () => {
    document.body.append(top, nav, shade, box)
    if (app === 'docs') { html.classList.add('web'); const t0 = Date.now(); const go = setInterval(() => { if ((document.querySelector('.editor-scroll .ProseMirror') && document.title.includes(file.name.replace(/\.\w+$/, ''))) || Date.now() - t0 > 30000) { clearInterval(go); setTimeout(() => { menu('view-web-layout'); menu('zoom-100'); setTimeout(() => { document.querySelector('.editor-scroll').scrollTop = 0; opened() }, 500) }, 250) } }, 100) }
    else { const t0 = Date.now(), ready = () => (app === 'slides' ? document.querySelector('.thumb') : window.phoneUniver && document.querySelector('#univer-container canvas')); const go = setInterval(() => { if (ready() || Date.now() - t0 > 20000) { clearInterval(go); setTimeout(() => opened(), 500) } }, 100) }
  })
})()
