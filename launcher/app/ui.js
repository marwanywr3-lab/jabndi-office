const APPS = { washi: 'Jabndi Washi', tatami: 'Jabndi Tatami', shoji: 'Jabndi Shoji', hanko: 'Jabndi Hanko' }
const TEXT = {
  en: {
    other: 'العربية', all: 'Install all', allUpdate: 'Update all',
    washi: 'Write documents, letters and reports.', tatami: 'Tables, formulas and charts.',
    shoji: 'Build and present slides.', hanko: 'Read, mark up and edit PDFs.',
    install: 'Install', open: 'Open', update: 'Update', cancel: 'Cancel', retry: 'Try again', remove: 'Remove',
    size: (n) => `${n} MB`, have: (v) => `Installed, version ${v}`, next: (v) => `Version ${v} is ready`,
    wait: 'Waiting its turn', download: (p) => `Downloading ${p}%`, installing: 'Installing', removing: 'Removing',
    unknown: 'Not installed',
    network: 'The download stopped. Check your internet.', verify: 'The file arrived damaged. Nothing was installed.',
    failed: 'Windows did not finish the installation.', running: 'Close the app first, then try again.',
    offline: 'Can’t reach the download server. Installed apps still open.', again: 'Try again',
    launcher: 'A new version of this launcher is out.', get: 'Download it',
    ask: (n) => `Remove ${n}? Your files stay where they are.`, keep: 'Keep it', more: (n) => `Remove ${n}`,
  },
  ar: {
    other: 'English', all: 'تثبيت الكل', allUpdate: 'تحديث الكل',
    washi: 'اكتب المستندات والرسائل والتقارير.', tatami: 'جداول ومعادلات ورسوم بيانية.',
    shoji: 'صمّم العروض وقدّمها.', hanko: 'اقرأ ملفات PDF وعلّم عليها وعدّلها.',
    install: 'تثبيت', open: 'فتح', update: 'تحديث', cancel: 'إلغاء', retry: 'حاول مرة ثانية', remove: 'إزالة',
    size: (n) => `${n} ميجابايت`, have: (v) => `مثبّت، الإصدار ${v}`, next: (v) => `الإصدار ${v} جاهز`,
    wait: 'ينتظر دوره', download: (p) => `جاري التحميل ${p}%`, installing: 'جاري التثبيت', removing: 'جاري الإزالة',
    unknown: 'غير مثبّت',
    network: 'توقف التحميل. تأكد من الإنترنت.', verify: 'وصل الملف تالفًا، ولم يُثبَّت شيء.',
    failed: 'لم يكمل ويندوز التثبيت.', running: 'أغلق التطبيق أولًا ثم حاول مرة ثانية.',
    offline: 'تعذّر الوصول لخادم التحميل. التطبيقات المثبّتة تفتح عادي.', again: 'حاول مرة ثانية',
    launcher: 'صدر إصدار جديد من المشغّل.', get: 'حمّله',
    ask: (n) => `تزيل ${n}؟ ملفاتك تبقى مكانها.`, keep: 'خلّه', more: (n) => `إزالة ${n}`,
  },
}
const FILES = { washi: 'DOCX', tatami: 'XLSX, CSV', shoji: 'PPTX', hanko: 'PDF' }
const $ = (s, root = document) => root.querySelector(s)
const api = window.jabndi
let state = null
let t = TEXT.en

$('main').innerHTML = Object.keys(APPS)
  .map((id) => `<section id="${id}"><div class="fill"></div><img src="icons/jabndi-${id}.svg" alt="">
    <h2><bdi>${APPS[id]}</bdi></h2><p class="what"></p><p class="kind"><bdi>${FILES[id]}</bdi></p>
    <p class="status" aria-live="polite"></p>
    <div class="act"><button class="go"></button><button class="more" hidden><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h12M7 5V3h4v2M5 5l.7 10h6.6L13 5"/></svg></button></div></section>`)
  .join('')

/** What the panel says and what its button does. */
function panel(a) {
  if (a.job?.phase === 'wait') return [t.wait, t.cancel, 'cancel']
  if (a.job?.phase === 'download') return [t.download(Math.floor(a.job.progress * 100)), t.cancel, 'cancel']
  if (a.job?.phase === 'install') return [t.installing, t.install, null]
  if (a.job?.phase === 'remove') return [t.removing, t.open, null]
  if (a.error) {
    const text = a.error === 'install' ? t.failed : t[a.error]
    return a.installed && !a.update ? [text, t.open, 'open'] : [text, t.retry, 'install']
  }
  if (a.update) return [t.next(a.latest), t.update, 'install']
  if (a.installed) return [t.have(a.installed), t.open, 'open']
  if (a.latest) return [t.size(Math.round(a.size / 1048576)), t.install, 'install']
  return [t.unknown, t.install, null]
}
const todo = () => Object.entries(state.apps).filter(([, a]) => a.latest && !a.job && (!a.installed || a.update))

function draw(next) {
  state = next
  t = TEXT[state.lang]
  document.documentElement.lang = state.lang
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr'
  $('#lang').textContent = t.other
  const left = todo()
  $('#all').textContent = left.length && left.every(([, a]) => a.update) ? t.allUpdate : t.all
  $('#all').hidden = left.length < 2
  const note = state.offline ? [t.offline, t.again, api.refresh] : state.launcherUpdate ? [t.launcher, t.get, api.getLauncher] : null
  $('#note').hidden = !note
  if (note) {
    $('#note span').textContent = note[0]
    $('#note button').textContent = note[1]
    $('#note button').onclick = () => note[2]()
  }
  for (const [id, a] of Object.entries(state.apps)) {
    const box = $(`#${id}`)
    const [status, label, act] = panel(a)
    $('.what', box).textContent = t[id]
    $('.status', box).textContent = status
    const go = $('.go', box)
    go.textContent = label
    go.disabled = !act
    go.onclick = () => act && api[act](id)
    const more = $('.more', box)
    more.hidden = !a.installed || !!a.job
    more.title = t.more(APPS[id])
    more.setAttribute('aria-label', t.more(APPS[id]))
    more.onclick = () => ask(id)
    const p = a.job?.phase === 'download' ? a.job.progress : a.job?.phase === 'install' ? 1 : 0
    $('.fill', box).style.height = `${p * 100}%`
  }
}
function ask(id) {
  const d = $('dialog')
  $('p', d).textContent = t.ask(APPS[id])
  $('#yes').textContent = t.remove
  $('#no').textContent = t.keep
  $('#yes').onclick = () => (d.close(), api.remove(id))
  $('#no').onclick = () => d.close()
  d.showModal()
  $('#no').focus()
}
$('#lang').onclick = () => api.lang(state.lang === 'ar' ? 'en' : 'ar')
$('#all').onclick = () => todo().forEach(([id]) => api.install(id))
api.onState(draw)
api.state().then(draw)
