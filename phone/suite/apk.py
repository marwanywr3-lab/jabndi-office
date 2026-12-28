#!/usr/bin/env python3
"""Builds one phone app. apk.py <washi|tatami|shoji> <out.apk> [debug]"""
import json,os,shutil,subprocess,sys,tempfile
from PIL import Image
APPS={'washi':('Washi','docs','docx','wordprocessingml.document','#3f4e63'),'tatami':('Tatami','sheets','xlsx','spreadsheetml.sheet','#5a6b4d'),'shoji':('Shoji','slides','pptx','presentationml.presentation','#97543a')}
id=sys.argv[1]; name,dir,ext,kind,color=APPS[id]; mime='application/vnd.openxmlformats-officedocument.'+kind
here=os.path.dirname(os.path.abspath(__file__)); W=tempfile.mkdtemp(); fill=lambda s:s.replace('@ID@',id).replace('@NAME@',name).replace('@EXT@',ext).replace('@MIME@',mime)
pkg=f'{W}/java/com/marwanbarbood/jabndi/{id}'; os.makedirs(pkg)
for f in ('MainActivity','ShareProvider'): open(f'{pkg}/{f}.java','w').write(fill(open(f'{here}/android/{f}.java').read()))
open(f'{W}/AndroidManifest.xml','w').write(fill(open(f'{here}/android/AndroidManifest.xml').read()))
shutil.copytree(f'{here}/../hanko/res',f'{W}/res'); v=f'{W}/res/values/values.xml'; t=open(v).read().replace('#9e3d32',color); open(v,'w').write(t)
art=Image.open(f'/home/claude/icons/out/png/jabndi-{id}-512.png').convert('RGBA')
for d in os.listdir(f'{W}/res'):
    for f in ('icon','icon_front'):
        p=f'{W}/res/{d}/{f}.png'
        if not os.path.exists(p): continue
        n=Image.open(p).size[0]
        # the adaptive foreground keeps the drawing inside Android's safe circle
        k=n if f=='icon' else round(n*2/3); c=Image.new('RGBA',(n,n)); c.paste(art.resize((k,k),Image.LANCZOS),((n-k)//2,)*2); c.save(p)
w=f'{W}/www'; os.makedirs(w)
for f in ('index.html','home.css','home.js','old.js','phone.js','phone.css','fonts',dir,'blank.'+ext):
    (shutil.copytree if os.path.isdir(f'{here}/www/{f}') else shutil.copy)(f'{here}/www/{f}',f'{w}/{f}')
os.makedirs(w+'/img'); shutil.copy(f'{here}/www/img/jabndi-{id}.svg',w+'/img/')
for f in ('LICENSE','NOTICE'): shutil.copy(f'/home/claude/src/go/{f}',f'{w}/{f}.txt')
open(w+'/app.config.js','w').write('window.APP='+json.dumps(dict(id=id,dir=dir,name=name,ext=ext,mime=mime,color=color)))
shutil.copy(f'{here}/../hanko/build.sh',W); s=open(W+'/build.sh').read().replace('jabndi/hanko/',f'jabndi/{id}/'); open(W+'/build.sh','w').write(s)
subprocess.run(['bash',W+'/build.sh',os.path.abspath(sys.argv[2])]+sys.argv[3:],check=True); shutil.rmtree(W)
