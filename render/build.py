"""Rendert alle Bilder der App nach ../img und schreibt ../images.js.
Aufruf: python3 build.py [nur diese Übungen ...]   (braucht Chrome und playwright)
Neue Übung: in scenes.js SC['<id aus data.js>'] ergänzen und hier starten."""
import sys,base64,json,subprocess,os,glob,io,math
from PIL import Image
from playwright.sync_api import sync_playwright
H=os.path.dirname(os.path.abspath(__file__));R=os.path.dirname(H);I=R+'/img/'
only=sys.argv[1:]
lib,mus=json.loads(subprocess.check_output(['node','-e',f"const d=new Function(require('fs').readFileSync('{R}/data.js','utf8')+';return [LIBRARY,MUSCLES]')();console.log(JSON.stringify(d))"]))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page();g.set_default_timeout(900000);g.goto('file://'+H+'/page.html')
    def out(js,arg,f):
        open(I+f,'wb').write(base64.b64decode(g.evaluate(js,arg).split(',')[1]))
    ids=g.evaluate('Object.keys(SC)');bad=[i for i in ids if i[:2] not in ('c-','w-','s-') and not any(e['id']==i for e in lib)];assert not bad,bad
    for i in ids:
        if (not only or i in only) and (only or not os.path.exists(I+i+'.webp')): [out('([n,l])=>cut(SC[n](),440,440,l)',[i,l],i+('-m' if l else '')+'.webp') for l in (False,True)];print(i,flush=True)
    # Bewegungen: 30 Bilder je Sekunde, Beschleunigen und Abbremsen ist schon drin. Eng zugeschnitten, je 24 Bilder auf einem Bogen (6 Spalten), zwei Ebenen
    im=lambda n,t,l,z:Image.open(io.BytesIO(base64.b64decode(g.evaluate('([n,t,l,z])=>cut(anim(n,t),z,z,l)',[n,t,l,z]).split(',')[1]))).convert('RGBA')
    an=json.load(open(H+'/anim.json')) if os.path.exists(H+'/anim.json') else {}
    for i,n in g.evaluate('ANF').items():
        if 'a-'+i in only or (not only and i not in an):
            g.evaluate('CLIP=null');bb=[im(i,k/8,False,220).getchannel('A').point(lambda v:255 if v>5 else 0).getbbox() for k in range(9)]
            x,y=[max(0,min(b[q] for b in bb)*2-4) for q in (0,1)];w,h=min(440,max(b[2] for b in bb)*2+4)-x,min(440,max(b[3] for b in bb)*2+4)-y
            g.evaluate('c=>{CLIP=c}',[x,y,w,h])
            for p0 in range(0,n,24):
                m=min(24,n-p0)
                for l in (False,True):
                    sh=Image.new('RGBA',(w*6,h*math.ceil(m/6)))
                    for k in range(m): sh.paste(im(i,(1-math.cos(math.pi*(p0+k)/(n-1)))/2,l,440).crop((x,y,x+w,y+h)),(k%6*w,k//6*h))
                    sh.save(I+i+('-am' if l else '-a')+str(p0//24)+'.webp',quality=80,method=6)
                print('a-'+i,p0+m,'/',n,flush=True)
            g.evaluate('CLIP=null');an[i]=[n,x,y,w,h]
    json.dump(an,open(H+'/anim.json','w'))
    # Leere Geräte für die Gewichtsgrafik (gear.js)
    gear=json.load(open(H+'/gear.json')) if os.path.exists(H+'/gear.json') else {}
    for n in g.evaluate('Object.keys(GS)'):
        if 'g-'+n in only or (not only and not os.path.exists(I+'g-'+n+'.webp')):
            x=g.evaluate('n=>renderGear(n,480,360,2)',n);open(I+'g-'+n+'.webp','wb').write(base64.b64decode(x['url'].split(',')[1]));gear[n]=x['meta'];print('g-'+n,flush=True)
    json.dump(gear,open(H+'/gear.json','w'))
    if not only:
        for v in 'fb':
            for k,m in enumerate([None]+mus[:-1]):
                f=('m' if m is None else 'm%d'%(k-1))+'-'+v+'.webp'
                if not os.path.exists(I+f): out('([h,b,l])=>cut(mapScene(h,[],b),220,440,l)',[[m] if m else [],v=='b',bool(m)],f)
        print('maps',flush=True)
    b.close()
# Tippflächen: welcher Muskel an welcher Stelle der Figur liegt
import numpy as np
from PIL import Image
W,Ht=44,88;grid={};maps=[]
for v in 'fb':
    best=np.full((Ht,W),40.);idx=np.full((Ht,W),-1)
    for k,m in enumerate(mus[:-1]):
        f=I+'m%d-%s.webp'%(k,v)
        if not os.path.exists(f): continue
        d=np.asarray(Image.open(f).convert('RGBA').resize((W,Ht),Image.BOX),float)[...,3]
        if d.max()<40: os.remove(f);continue
        maps.append('m%d-%s'%(k,v));t=d>best;best[t]=d[t];idx[t]=k
    ys,xs=np.nonzero(idx>=0);rows=[]
    for y in range(Ht):
        r=''
        for x in range(W):
            q=(ys-y)**2+(xs-x)**2;j=q.argmin();r+='abcdefghijk'[idx[ys[j],xs[j]]] if q[j]<=12 else '.'
        rows.append(r)
    grid[v]=rows
open(R+'/images.js','w').write('/* Erzeugt von render/build.py, nicht von Hand ändern. */\nconst IMAGES = '+json.dumps({'ex':ids,'anim':an,'gear':gear,'maps':maps,'hit':grid},separators=(',',':'))+';\n')
print('\n'.join(a+'  '+b for a,b in zip(grid['f'][::3],grid['b'][::3])))
print(len(glob.glob(I+'*')),sum(map(os.path.getsize,glob.glob(I+'*')))//1024,'KB')
