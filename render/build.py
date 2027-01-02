"""Rendert alle Bilder der App nach ../img und schreibt ../images.js.
Aufruf: python3 build.py [nur diese Übungen ...]   (braucht Chrome und playwright)
Neue Übung: in scenes.js SC['<id aus data.js>'] ergänzen und hier starten."""
import sys,base64,json,subprocess,os,glob
from playwright.sync_api import sync_playwright
H=os.path.dirname(os.path.abspath(__file__));R=os.path.dirname(H);I=R+'/img/'
only=sys.argv[1:]
lib,mus=json.loads(subprocess.check_output(['node','-e',f"const d=new Function(require('fs').readFileSync('{R}/data.js','utf8')+';return [LIBRARY,MUSCLES]')();console.log(JSON.stringify(d))"]))
combos={():None};
for m in mus[:-1]: combos[(m,)]=None
for e in lib:
    if e['muscle']!='Sonstige': combos[(e['muscle'],*sorted(e['sec'],key=mus.index))]=None
key=lambda c:'m'+'-'.join(str(mus.index(x)) for x in c)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page();g.set_default_timeout(900000);g.goto('file://'+H+'/page.html')
    def out(js,arg,f):
        open(I+f,'wb').write(base64.b64decode(g.evaluate(js,arg).split(',')[1]))
    ids=g.evaluate('Object.keys(SC)');bad=[i for i in ids if not any(e['id']==i for e in lib)];assert not bad,bad
    for i in ids:
        if (not only or i in only) and (only or not os.path.exists(I+i+'.webp')): out('n=>render(SC[n](),440,440,2)',i,i+'.webp');print(i,flush=True)
    # Leere Geräte für die Gewichtsgrafik (gear.js)
    gear=json.load(open(H+'/gear.json')) if os.path.exists(H+'/gear.json') else {}
    for n in g.evaluate('Object.keys(GS)'):
        if 'g-'+n in only or (not only and not os.path.exists(I+'g-'+n+'.webp')):
            x=g.evaluate('n=>renderGear(n,480,360,2)',n);open(I+'g-'+n+'.webp','wb').write(base64.b64decode(x['url'].split(',')[1]));gear[n]=x['meta'];print('g-'+n,flush=True)
    json.dump(gear,open(H+'/gear.json','w'))
    if not only:
        for c in combos:
            for v in 'fb':
                f=key(c)+'-'+v+'.webp'
                if not os.path.exists(I+f): out('([h,w,b])=>render(mapScene(h,w,b),220,440,2)',[list(c[:1]),list(c[1:]),v=='b'],f)
        print('maps',len(combos),flush=True)
    b.close()
# Tippflächen: Unterschied zwischen neutraler und markierter Figur
import numpy as np
from PIL import Image
W,Ht=44,88;grid={}
for v in 'fb':
    im=lambda c:np.asarray(Image.open(I+key(c)+'-'+v+'.webp').convert('RGB').resize((W,Ht),Image.BOX),float)
    base=im(());best=np.full((Ht,W),14.);idx=np.full((Ht,W),-1)
    for k,m in enumerate(mus[:-1]):
        d=np.abs(im((m,))-base).sum(2);t=d>best;best[t]=d[t];idx[t]=k
    ys,xs=np.nonzero(idx>=0);rows=[]
    for y in range(Ht):
        r=''
        for x in range(W):
            q=(ys-y)**2+(xs-x)**2;j=q.argmin();r+='abcdefghijk'[idx[ys[j],xs[j]]] if q[j]<=12 else '.'
        rows.append(r)
    grid[v]=rows
open(R+'/images.js','w').write('/* Erzeugt von render/build.py, nicht von Hand ändern. */\nconst IMAGES = '+json.dumps({'ex':ids,'gear':gear,'maps':[key(c) for c in combos],'hit':grid},separators=(',',':'))+';\n')
print('\n'.join(a+'  '+b for a,b in zip(grid['f'][::3],grid['b'][::3])))
print(len(glob.glob(I+'*')),sum(map(os.path.getsize,glob.glob(I+'*')))//1024,'KB')
