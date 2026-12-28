"""Turns a clean GenOffice checkout into Jabndi Office (names, palette, icons). Run once from the repo root."""
import re,glob,os,sys,colorsys
root=sys.argv[1]; os.chdir(root)
rd=lambda p:open(p,encoding="utf-8").read()
def wr(p,s):open(p,"w",encoding="utf-8").write(s)
def sub(p,a,b,n=1):
    s=rd(p); assert a in s,(p,a[:60]); wr(p,s.replace(a,b,n) if n else s.replace(a,b))
# 1. names
files=[f for d in("apps/*/src","packages/*/src") for e in("ts","tsx","html") for f in glob.glob(f"{d}/**/*.{e}",recursive=True)]
N={"AI Docs":"Jabndi Washi","AI Sheets":"Jabndi Tatami","AI Slides":"Jabndi Shoji","AI PDF":"Jabndi Hanko"}
for f in files:
    s=o=rd(f)
    s=re.sub(r"GenOffice (Docs|Sheets|Slides|PDF)\b(?! Dev)",lambda m:N["AI "+m[1]],s)
    s=re.sub(r"\bGenOffice\b(?![-/_.\w])(?! Dev)","Jabndi Office",s)
    s=re.sub(r"(?<=['\"`])AI (Docs|Sheets|Slides|PDF)(?=['\"`])",lambda m:N[m[0]],s)
    if s!=o: wr(f,s)
# 2. palette
def hx(h):
    h=h[1:]; h="".join(c*2 for c in h) if len(h)==3 else h
    return [int(h[i:i+2],16) for i in(0,2,4)]
def warm(m):
    h=m[0]; r,g,b=hx(h)
    if max(r,g,b)-min(r,g,b)>22 or max(r,g,b)<12: return h
    v=(r+g+b)/3; k=4*v/255*(1-v/255)
    return "#%02x%02x%02x"%tuple(round(max(0,min(255,x))) for x in(v*(.985+.01*k),v*(.971-.012*k),v*(.940-.055*k)))
def mute(m):
    r,g,b=[x/255 for x in hx(m[0])]; h,l,s=colorsys.rgb_to_hls(r,g,b)
    return "#%02x%02x%02x"%tuple(round(x*255) for x in colorsys.hls_to_rgb(h,l,s*.5))
HEX=r"#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b"
KEEP=re.compile(r"paper|rev-color|swatch|-ins-|-del-|highlight|search|spell|grammar|revision|page-|cell|slide-bg|white|black|on-accent")
css=[f for a in("docs","sheets","slides","pdf","markdown","html","whiteboard") for f in glob.glob(f"apps/{a}/src/renderer/**/*.css",recursive=True)]
css+=glob.glob("apps/shell/src/renderer/src/*.css")+["packages/ui/src/tokens.css"]
css=[f for f in css if "markdown-themes" not in f]
for f in css:
    L=rd(f).split("\n")
    for i,l in enumerate(L):
        m=re.match(r"\s*(--[\w-]+):",l)
        if not m or KEEP.search(m[1]): continue
        L[i]=re.sub(HEX,mute if m[1].startswith("--wd-ico") else warm,l)
    wr(f,"\n".join(L))
t="packages/ui/src/tokens.css"; s=rd(t)
for a,b in(("#0f7fff","#3f4e63"),("rgb(15 127 255 / 10%)","rgb(63 78 99 / 14%)"),("#1a73e8","#56708f"),("#4a9eff","#93a8c4"),("rgb(74 158 255","rgb(147 168 196"),("rgb(74 141 246","rgb(86 112 143"),("#d13438","#9e3d32")): s=s.replace(a,b)
s+="""
/* Jabndi: the AI entry stays out of the ribbon in this first release */
.ribbon-ai-card,
.ribbon:has(> .rb-ai-group),
.rb-ai-group {
  display: none !important;
}
.ribbon-tabs .ribbon-tab.ribbon-tab-file {
  color: var(--color-ai-action-text) !important;
}
"""
wr(t,s)
A={"docs":("#3f4e63","#313e50","#e4e6e8","#93a8c4","#7f95b3","#2f3845"),
   "sheets":("#5f7052","#4c5b41","#e6e8dd","#9db08d","#889c78","#313a2b"),
   "slides":("#a65f43","#8a4d35","#f2e3da","#d39376","#c07f62","#43302a"),
   "pdf":("#9e3d32","#833128","#f3dfda","#d3857a","#bf7065","#432b28")}
OLD={"docs":("#3276cd","#2862b0","#e8f1fb","#4a9eff","#3a8eef","#1e3a5f"),
     "sheets":("#4fa16b","#43895b","#e9f3ed","#34a853","#58b380","#1d3328"),
     "slides":("#d33922","#b3301d","#fbeae5","#e8663f","#d4552f","#43261d"),
     "pdf":("#ef4444","#cb3a3a","#fdecec","#e8663f","#d4552f","#43261d")}
for a in A:
    for f in glob.glob(f"apps/{a}/src/renderer/**/*",recursive=True):
        if not f.endswith((".css",".ts",".tsx")) : continue
        s=o=rd(f)
        for x,y in zip(OLD[a],A[a]):
            if f.endswith(".css"): s="\n".join(l if re.match(r"\s*--[\w-]*paper",l) else re.sub(x,y,l,flags=re.I) for l in s.split("\n"))
        if s!=o: wr(f,s)
h="apps/shell/src/renderer/src/home.css"; s=rd(h)
for a,b in(("#0f7fff","#3f4e63"),("#0e72e5","#313e50"),("#eaf0fd","#e8e2d6"),("#3f99ff","#93a8c4"),("#5ba5ff","#a9bbd3"),("#24354d","#39352e"),("#2a3a4a","#39352e")): s=s.replace(a,b)
wr(h,s)
p="apps/shell/src/main/title-bar-overlay.ts"; s=rd(p)
wr(p,s.replace("#ebebeb","#e8e2d6").replace("#454746","#4b463d").replace("#2a2a2a","#2a2926").replace("#e4e4e4","#e3dfd6"))
p="apps/shell/src/main/window-background.ts"; s=rd(p); wr(p,s.replace("'#ffffff'","'#fbf8f0'").replace("'#1e1e1e'","'#1e1d1b'"))
# 3. icons
I="/home/claude/icons/out"; R="apps/shell/src/renderer/src/assets/"
for e,n in(("docx","washi"),("xlsx","tatami"),("pptx","shoji"),("pdf","hanko")):
    wr(R+f"file-{e}.svg",rd(f"{I}/svg/jabndi-{n}.svg"))
# 4. quiet defaults: no AI pane, no star prompt, no onboarding slides for another project's community
p="packages/ui/src/ai-panel-prefs.ts"
sub(p,"openInNewDocs: true","openInNewDocs: false"); sub(p,"showAiSidebar: true","showAiSidebar: false"); sub(p,"showAiAskTrigger: true","showAiAskTrigger: false")
m="apps/shell/src/main/index.ts"
sub(m,"HOME_CHANNELS.starPromptShouldShow, (): StarPromptShow => {","HOME_CHANNELS.starPromptShouldShow, (): StarPromptShow => {\n    if (JABNDI_KINDS) return { show: false, docOpens: 0 }")
sub(m,"(): boolean => readAppSettings(APP_SETTINGS_PATH()).onboardingSeen === true,","(): boolean => true,")
sub("apps/shell/src/main/updater.ts","https://github.com/genspark-ai/genoffice/releases/latest","https://marwanbarbood.com")
# 5. one app per install. scripts/make-app replaces the marker in the built files.
wr("apps/shell/src/shared/jabndi.ts",'''/** Which Jabndi app this build is. The packaging step swaps the marker for washi, tatami, shoji or hanko. */
export type JabndiApp = 'washi' | 'tatami' | 'shoji' | 'hanko'
const RAW: string = '__JABNDI_APP__'
export const JABNDI_APP: JabndiApp | null = RAW.startsWith('__') ? null : (RAW as JabndiApp)
const ALL = {
  washi: { kind: 'docs', ext: 'docx' },
  tatami: { kind: 'sheets', ext: 'xlsx' },
  shoji: { kind: 'slides', ext: 'pptx' },
  hanko: { kind: 'pdf', ext: 'pdf' },
} as const
const active = JABNDI_APP ? [ALL[JABNDI_APP]] : Object.values(ALL)
export const JABNDI_KINDS: readonly string[] = active.map((a) => a.kind)
/** the file families this app creates and lists */
export const JABNDI_EXTS: readonly string[] = active.map((a) => a.ext)
''')
s=rd(m); s=s.replace("import { randomUUID","import { JABNDI_KINDS, JABNDI_EXTS } from '../shared/jabndi'\nimport { randomUUID",1)
if "shared/jabndi" not in s: s="import { JABNDI_KINDS, JABNDI_EXTS } from '../shared/jabndi'\n"+s
s=s.replace("const OPEN_DIALOG_EXTENSIONS = [...OPENABLE_EXTENSIONS]","const OPEN_DIALOG_EXTENSIONS = OPENABLE_EXTENSIONS.filter((ext) =>\n  JABNDI_KINDS.includes(appForPath(`x.${ext}`) ?? ''),\n)",1)
s=s.replace("  if (!existsSync(filePath)) return false\n  // a detached","  if (!existsSync(filePath)) return false\n  // another app's file: hand it to whatever opens that type on this computer\n  const owner = appForPath(filePath)\n  if (owner && !JABNDI_KINDS.includes(owner)) {\n    void shell.openPath(filePath)\n    return true\n  }\n  // a detached",1)
s=re.sub(r"\n        \{ name: tm\('filterWord'\).*?VISIO_EXTENSIONS\] \},","",s,flags=re.S)
s=re.sub(r"\n\} from './app-routing'","\n  appForPath,\n} from './app-routing'",s,count=1) if "\n  appForPath," not in s else s
wr(m,s)
# 6. home screen
H="apps/shell/src/renderer/src/Home.tsx"; s=rd(H)
s=s.replace("import logoLockup from './assets/genoffice-logo.svg'","import { JabndiLogo } from './JabndiLogo'\nimport { JABNDI_EXTS } from '../../shared/jabndi'")
s=re.sub(r'<img className="logo-lockup" src=\{logoLockup\}[^>]*/>',"<JabndiLogo />",s)
s=s.replace("const FILTERS: { key: string; label: StringKey }[] = [","const ALL_FILTERS: { key: string; label: StringKey }[] = [",1)
s=s.replace("  { key: 'whiteboard', label: 'newWhiteboard' },\n]","  { key: 'whiteboard', label: 'newWhiteboard' },\n]\nconst FILTERS =\n  JABNDI_EXTS.length === 1\n    ? []\n    : ALL_FILTERS.filter((f) => f.key === 'all' || JABNDI_EXTS.includes(f.key))",1)
s=s.replace("  const NEW_ITEMS = [","  const ALL_NEW_ITEMS = [",1)
s=s.replace("      action: () => window.aiOffice.newPdf(newFileOpts),\n    },\n  ]","      action: () => window.aiOffice.newPdf(newFileOpts),\n    },\n  ]\n  const NEW_ITEMS = ALL_NEW_ITEMS.filter((item) => JABNDI_EXTS.includes(item.ext))",1)
wr(H,s)
wr("apps/shell/src/renderer/src/JabndiLogo.tsx",'''import office from './assets/jabndi-office.svg'
import washi from './assets/file-docx.svg'
import tatami from './assets/file-xlsx.svg'
import shoji from './assets/file-pptx.svg'
import hanko from './assets/file-pdf.svg'
import { JABNDI_APP } from '../../shared/jabndi'

const ICONS = { washi, tatami, shoji, hanko }

export function JabndiLogo() {
  const icon = JABNDI_APP ? ICONS[JABNDI_APP] : office
  return (
    <span className="jabndi-logo" dir="ltr">
      <img src={icon} width={30} height={30} alt="" />
      <span>Jabndi Office</span>
    </span>
  )
}
''')
wr(R+"jabndi-office.svg",rd(f"{I}/svg/jabndi-office.svg"))
s=rd(h); s+='''
.jabndi-logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text-primary);
}

.nav-item[hidden] {
  display: none;
}
'''; wr(h,s)
import shutil
for n in("icon.png",): shutil.copy(f"{I}/png/jabndi-office-512.png","apps/shell/build/"+n); shutil.copy(f"{I}/png/jabndi-office-512.png",R+"app-icon.png")
shutil.copy(f"{I}/ico/jabndi-office.ico","apps/shell/build/icon.ico")
for e,n in(("docx","washi"),("xlsx","tatami"),("pptx","shoji"),("pdf","hanko")): shutil.copy(f"{I}/ico/jabndi-{n}.ico",f"apps/shell/build/{e}.ico")
# 7. leftovers
for f in glob.glob("apps/docs/src/renderer/i18n/app/*.ts"):
    s=rd(f)
    def cut(m):
        v=m[3]; w=v.split(" ")[0] if f.endswith("th.ts") else re.split(r"(?<=[.。।])\s*|[,，](?=可)",v)[0]
        return m[1]+m[2]+w+m[2]
    wr(f,re.sub(r"(appNewDocCreated:\s*)(['\"])((?:(?!\2).)*)\2",cut,s))
s=rd(H)
s=s.replace("                : t('login')}","                : t('settings')}",1)
s=s.replace("          <button\n            className={`nav-item${activeNav === 'ask' ? ' active' : ''}`}","          <button\n            hidden\n            className={`nav-item${activeNav === 'ask' ? ' active' : ''}`}",1)
wr(H,s)
S="apps/sheets/src/renderer/"
for f in("header-echo.ts","styles.css","WorkbookVisuals.tsx"):
    s=rd(S+f); wr(S+f,re.sub("#107c41","#5f7052",s,flags=re.I))
MOSS={50:"#f1f3ec",100:"#e2e6d8",200:"#c9d1ba",300:"#acb898",400:"#8b9b78",500:"#75876a",600:"#5f7052",700:"#4c5b41",800:"#3b4732",900:"#2a3324"}
wr(S+"jabndi-theme.ts","import { greenTheme } from '@univerjs/themes'\n\n/** Univer's grid theme with the moss accent of Jabndi Tatami */\nexport const jabndiTheme: typeof greenTheme = {\n  ...greenTheme,\n  primary: {\n    ...greenTheme.primary,\n"+"".join(f"    {k}: '{v}',\n" for k,v in MOSS.items())+"  },\n}\n")
s=rd(S+"App.tsx"); wr(S+"App.tsx",s.replace("import { greenTheme } from '@univerjs/themes'","import { jabndiTheme } from './jabndi-theme'").replace("theme: greenTheme","theme: jabndiTheme"))
# 8. Arabic sheets: the vertical scrollbar goes to the free side, off column A
G=S+"rtl-grid-mirror.ts"
sub(G,"  patchHeaderResize()\n}","  patchHeaderResize()\n  patchVerticalScrollBar()\n}")
sub(G,"  Font,\n","  Font,\n  ScrollBar,\n")
s=rd(G)+"""
/** Mirrored, column A sits under the stock scrollbar (right edge): dock the bar on the left. */
function patchVerticalScrollBar(): void {
  const proto = ScrollBar.prototype as any
  const orig = proto._resizeVertical
  proto._resizeVertical = function () {
    orig.call(this)
    const viewport = this._viewport
    if (!this._enableVertical || !viewport || !rtlScenes.has(viewport.scene)) return
    this.verticalScrollTrack?.transformByState({ left: 0 })
    this.verticalThumbRect?.transformByState({ left: this._vThumbMargin })
  }
}
"""
wr(G,s)
print(len(files),"files")
