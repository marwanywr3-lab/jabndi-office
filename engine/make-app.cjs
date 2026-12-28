/* Packs one Jabndi app as its own Windows installer. Usage: node make-app.cjs <repo> <washi|tatami|shoji|hanko> <outDir> [dir] */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const [,,repo,id,out,target='nsis']=process.argv
const APPS={washi:{n:'Jabndi Washi',mod:'docs',ext:['docx','doc','dot','odt','ott'],main:'docx',type:'Jabndi Washi Document'},
 tatami:{n:'Jabndi Tatami',mod:'sheets',ext:['xlsx','xlsm','xls','csv','tsv','ods','ots'],main:'xlsx',type:'Jabndi Tatami Workbook'},
 shoji:{n:'Jabndi Shoji',mod:'slides',ext:['pptx','ppt','odp','otp'],main:'pptx',type:'Jabndi Shoji Presentation'},
 hanko:{n:'Jabndi Hanko',mod:'pdf',ext:['pdf'],main:'pdf',type:'Jabndi Hanko PDF'}}
const A=APPS[id], shell=path.join(repo,'apps/shell'), stage=path.join(out,'stage-'+id), app=path.join(stage,'app')
fs.rmSync(stage,{recursive:true,force:true}); fs.mkdirSync(app,{recursive:true})
fs.cpSync(path.join(shell,'out'),path.join(app,'out'),{recursive:true}); fs.cpSync(path.join(repo,'apps',A.mod,'out'),path.join(stage,'module'),{recursive:true})
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)])
for(const f of [...walk(path.join(app,'out')),...walk(path.join(stage,'module'))]) if(/\.(js|cjs|mjs|html)$/.test(f)){const s=fs.readFileSync(f,'utf8');const r=s.replaceAll('__JABNDI_APP__',id).replaceAll('Jabndi Office',A.n);if(r!==s)fs.writeFileSync(f,r)}
fs.writeFileSync(path.join(app,'package.json'),JSON.stringify({name:'jabndi-'+id,productName:A.n,version:'0.1.0',description:A.n,author:'Marwan Barbood',main:'out/main/index.js',license:'Apache-2.0'},null,2))
const build=path.join(stage,'build'); fs.mkdirSync(build); fs.cpSync(path.join(shell,'build/shell-new'),path.join(build,'shell-new'),{recursive:true})
fs.copyFileSync(`/home/claude/icons/out/ico/jabndi-${id}.ico`,path.join(build,'icon.ico'))
let nsh=fs.readFileSync(path.join(shell,'build/installer.nsh'),'utf8')
nsh=nsh.slice(0,nsh.indexOf('!ifndef BUILD_UNINSTALLER\n${StrStr}'))
 .replace(/  Push "\$INSTDIR\\resources\\cli"\n  Call .*\n/g,'').replace(/!include "StrFunc.nsh"\n/,'')
 .replace(/  !insertmacro GenOffice(Un)?[rR]egisterShellNew "(\w+)" "[^"]+"\n/g,(l,u,e)=>e===A.main?`  !insertmacro GenOffice${u?'Unregister':'Register'}ShellNew "${e}" "${A.type}"\n`:'')
 .replace(/  !insertmacro GenOfficeOpenWithOnly "(\w+)" "[^"]+" ("[^"]*")\n/g,(l,e,c)=>A.ext.includes(e)?`  !insertmacro GenOfficeOpenWithOnly "${e}" "${A.type} (${e})" ${c}\n`:'')
fs.writeFileSync(path.join(build,'installer.nsh'),nsh)
const nm=path.join(repo,'node_modules'), rel=path.join(repo,'apps/sheets/native')
const cfg={appId:'com.marwanbarbood.jabndi.'+id,productName:A.n,copyright:'Based on GenOffice, Copyright 2026 Mainfunc, Inc. (Apache-2.0)',
 electronVersion:require(path.join(nm,'electron/package.json')).version,
 directories:{app,output:path.join(out,id),buildResources:build},files:['out/**','package.json','!node_modules/**'],npmRebuild:false,publish:null,
 extraResources:[{from:path.join(stage,'module'),to:'modules/'+A.mod},
  {from:path.join(shell,'build/THIRD-PARTY-NOTICES.txt'),to:'THIRD-PARTY-NOTICES.txt'},{from:path.join(repo,'NOTICE'),to:'NOTICE.txt'},{from:path.join(repo,'LICENSE'),to:'LICENSE.txt'},
  {from:path.join(nm,'electron/dist/LICENSES.chromium.html'),to:'LICENSES.chromium.html'},
  {from:path.join(nm,'@embedpdf/pdfium/dist/pdfium.wasm'),to:'wasm/pdfium.wasm'},{from:path.join(repo,'apps/pdf/node_modules/harfbuzzjs/hb-subset.wasm'),to:'wasm/hb-subset.wasm'},
  {from:path.join(nm,'@rhwp/core/rhwp_bg.wasm'),to:'wasm/rhwp_bg.wasm'},
  {from:path.join(rel,'xlsx-engine/target/x86_64-pc-windows-gnu/release/xlsx-sidecar.exe'),to:'native/xlsx-sidecar.exe'},
  {from:path.join(rel,'win-clipboard-helper/target/x86_64-pc-windows-gnu/release/win-clipboard-helper.exe'),to:'native/win-clipboard-helper.exe'},
  ...(id==='hanko'?[]:[{from:path.join(build,'shell-new/blank.'+A.main),to:'shell-new/blank.'+A.main}])],
 fileAssociations:A.ext.map(e=>({ext:e,name:e===A.main?A.type:`${A.type} (${e})`,description:A.type,role:'Editor',icon:'icon.ico'})),
 win:{target:[{target,arch:['x64']}],icon:path.join(build,'icon.ico')},
 nsis:{oneClick:false,allowToChangeInstallationDirectory:true,artifactName:A.n.replace(' ','-')+'-Setup.${ext}',shortcutName:A.n}}
fs.writeFileSync(path.join(stage,'builder.json'),JSON.stringify(cfg,null,2))
execFileSync(process.execPath,[path.join(nm,'electron-builder/cli.js'),'--win','--x64','--config',path.join(stage,'builder.json'),'--projectDir',shell,'--publish','never'],{stdio:'inherit',cwd:shell})
