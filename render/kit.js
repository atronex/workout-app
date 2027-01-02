/* Kleiner 3D-Baukasten: Szenen bestehen aus runden Kästen, Zylindern und Kapseln,
   die ein Shader per Raymarching rendert. Einheit Meter, y oben, Figur schaut nach +z. */
const V={add:(a,b)=>a.map((x,i)=>x+b[i]),sub:(a,b)=>a.map((x,i)=>x-b[i]),mul:(a,k)=>a.map(x=>x*k),dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
 len:a=>Math.hypot(...a),cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix:(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)};
V.norm=a=>{const l=V.len(a)||1;return V.mul(a,1/l)};V.perp=(d,n)=>V.norm(V.sub(d,V.mul(n,V.dot(d,n))));
const MAT={bg:'#efeff2',frame:'#6a6d78',frame2:'#878b96',pad:'#43454e',steel:'#a6a9b3',rubber:'#4a4c55',red:'#e5382f',blue:'#3b7cf0',yellow:'#ffcf24',green:'#2fae6b',white:'#d6d8de',body:'#aeb2bd',hot:'#f0382b',warm:'#f2a08c',short:'#8d78a0'};
const MID=Object.keys(MAT);
var Scene=function(){
  const P=[],B=[],M=[];
  const S={P,B,M,
    box(c,h,mat='frame',r=.02,ax=[1,0,0],up=[0,1,0]){const x=V.norm(ax),y=V.perp(up,x),z=V.cross(x,y);P.push({t:0,c,h,r,x,y,z,mat});return S},
    beam(a,b,w=.035,d=.035,mat='frame',up=[0,1,0]){const x=V.norm(V.sub(b,a));let u=Math.abs(V.dot(x,up))>.95?[0,0,1]:up;return S.box(V.mix(a,b,.5),[V.len(V.sub(b,a))/2+w*.6,w,d],mat,.014,x,u)},
    rod(a,b,r,mat='steel'){P.push({t:1,a,b,r,mat});return S},          // Kapsel
    cyl(a,b,r,mat='steel',e=.008){P.push({t:2,a,b,r,e,mat});return S}, // Zylinder mit Kante
    path(pts,r,mat){for(let i=1;i<pts.length;i++)S.rod(pts[i-1],pts[i],r,mat);return S},
    sym(f){f(1);f(-1);return S},
    plates(p,dir,list){let q=p;for(const[k,r,w]of list){const e=V.add(q,V.mul(dir,w));S.cyl(q,e,r,k,.012);S.cyl(V.sub(q,V.mul(dir,-w+.004)),V.add(e,V.mul(dir,.004)),r*.72,k=='white'?'steel':'rubber',.004);S.cyl(q,V.add(e,V.mul(dir,.012)),.045,'steel',.006);q=V.add(e,V.mul(dir,.006))}return S},
    stack(c,n,sel,w=.13,d=.075){const h=.042;for(let i=0;i<n;i++)S.box([c[0],c[1]+h*(n-1-i)+h/2,c[2]],[w,h/2-.004,d],i<sel?'white':'frame2',.006);
      S.cyl([c[0],c[1]+h*(n-sel)+h/2,c[2]+d-.01],[c[0],c[1]+h*(n-sel)+h/2,c[2]+d+.07],.016,'yellow',.006);S.rod([c[0],c[1]+h*n,c[2]],[c[0],c[1]+1.75,c[2]],.007);
      S.sym(s=>S.rod([c[0]+s*(w-.03),c[1],c[2]],[c[0]+s*(w-.03),c[1]+1.75,c[2]],.011));return S},
    // ---------- Figur ----------
    bone(a,b,ra,rb){B.push({a,b,ra,rb});return S},
    mus(name,c,rad,x,y){const X=V.norm(x),Y=V.perp(y,X);M.push({name,c,rad,x:X,y:Y,z:V.cross(X,Y)});return S},
    man(o){ // pelvis, up (Rumpfrichtung), fwd, hands, elbows(Hinweis), feet, knees(Hinweis)
      const up=V.norm(o.up||[0,1,0]),f=V.perp(o.fwd||[0,0,1],up),sx=V.cross(up,f),at=(p,u,s,z)=>V.add(V.add(V.add(p,V.mul(up,u)),V.mul(sx,s)),V.mul(f,z)),pl=o.pelvis;
      const ik=(a,t,l1,l2,hint)=>{let d=V.sub(t,a),L=Math.min(V.len(d),l1+l2-.004);const n=V.norm(d),x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x)),e=V.add(V.add(a,V.mul(n,x)),V.mul(V.perp(hint,n),h));return[e,V.add(a,V.mul(n,L))]};
      const el=(c,r)=>B.push({c,rad:r,x:sx,y:up,z:f});
      el(at(pl,.35,0,-.012),[.158,.2,.108]);el(at(pl,.15,0,0),[.128,.17,.092]);el(at(pl,0,0,-.012),[.134,.11,.1]);
      const hd=o.head||[0,0];S.bone(at(pl,.47,0,-.012),at(pl,.6,0,.008+hd[0]*.5),.066,.058);el(at(pl,.69+hd[1],0,.022+hd[0]),[.076,.108,.092]);el(at(pl,.645+hd[1],0,.05+hd[0]),[.052,.062,.058]);
      for(const s of[1,-1]){S.mus('Nacken',at(pl,.515,s*.08,-.03),[.095,.034,.045],V.add(sx,V.mul(up,-s*.42)),up);
        for(const[u,w,h]of[[.26,.036,.03],[.195,.036,.03],[.12,.036,.042]])S.mus('Bauch',at(pl,u,s*.037,.088-(u<.15?.004:0)),[w,h,.022],sx,up);S.mus('Bauch',at(pl,.17,s*.1,.028),[.032,.1,.055],V.add(sx,V.mul(up,s*.15)),up);}
      for(const s of[1,-1]){
        const sh=at(pl,.46,s*.2,-.005),hp=at(pl,0,s*.09,0),H=o.hands[s>0?0:1],E=(o.elbows||[[s,-1,0],[s,-1,0]])[s>0?0:1],F=o.feet[s>0?0:1],K=(o.knees||[[0,0,1],[0,0,1]])[s>0?0:1];
        const[el,wr]=ik(sh,H,.295,.275,E),[kn,an]=ik(hp,F,.44,.43,K);
        S.bone(at(pl,.455,s*.1,-.01),sh,.06,.06).bone(sh,el,.05,.04).bone(el,wr,.043,.029).bone(wr,V.add(wr,V.mul(V.norm(V.sub(wr,el)),.055)),.037,.034);
        S.bone(at(pl,.01,s*.06,0),hp,.1,.09).bone(hp,kn,.082,.053).bone(kn,an,.053,.036);
        const toe=V.norm(o.toe||[0,-.05,1]);S.bone(V.add(an,V.mul(toe,-.03)),V.add(an,V.mul(toe,.15)),.04,.033);
        const ua=V.norm(V.sub(el,sh)),fl=V.perp(V.sub(wr,el),ua),th=V.norm(V.sub(kn,hp)),kf=V.perp(V.sub(an,kn),th),sk=V.norm(V.sub(an,kn)),cf=V.perp(V.sub(hp,kn),sk),on=(a,b,t,d,k)=>V.add(V.mix(a,b,t),V.mul(d,k)),out=V.perp(V.mul(sx,s),th);
        S.mus('Brust',at(pl,.4,s*.083,.07),[.096,.074,.04],V.add(sx,V.mul(up,s*.22)),up);
        S.mus('Schultern',V.add(sh,V.add(V.mul(sx,s*.02),V.mul(up,.012))),[.088,.07,.07],ua,sx);
        S.mus('Bizeps',on(sh,el,.56,fl,.026),[.098,.04,.042],ua,fl).mus('Trizeps',on(sh,el,.5,fl,-.027),[.112,.042,.046],ua,fl);
        S.mus('Unterarme',on(el,wr,.3,V.perp(ua,V.norm(V.sub(wr,el))),.006),[.1,.05,.047],V.sub(wr,el),ua);
        S.mus('Rücken',at(pl,.31,s*.1,-.06),[.07,.155,.052],V.add(sx,V.mul(up,-s*.34)),up).mus('Rücken',at(pl,.14,s*.035,-.078),[.028,.11,.03],sx,up);
        S.mus('Quadrizeps',on(hp,kn,.52,kf,-.036),[.17,.06,.07],th,kf).mus('Beinbeuger',on(hp,kn,.56,kf,.04),[.155,.05,.062],th,kf);
        S.mus('Gesäß',V.add(at(pl,-.015,s*.066,-.072),[0,0,0]),[.076,.084,.058],sx,up).mus('Waden',on(kn,an,.28,cf,.026),[.115,.044,.046],sk,cf);
      }
      return S}
  };return S}
const f=x=>{const s=x.toFixed(4);return s},v3=a=>`vec3(${a.map(f).join(',')})`,hex=h=>{const n=parseInt(h.slice(1),16);return[n>>16&255,n>>8&255,n&255].map(c=>(c/255)**2.2)};
var glsl=function(S,hot,warm,cam){
  const mid=m=>f(MID.indexOf(m));
  const obj=S.P.map(p=>p.t==0?`u(r,sdBox(p-${v3(p.c)},${v3(p.x)},${v3(p.y)},${v3(p.z)},${v3(p.h)},${f(Math.min(p.r,...p.h.map(h=>h*.98)))}),${mid(p.mat)});`:p.t==1?`u(r,sdCap(p,${v3(p.a)},${v3(p.b)},${f(p.r)}),${mid(p.mat)});`:`u(r,sdCyl(p,${v3(p.a)},${v3(p.b)},${f(p.r)},${f(p.e)}),${mid(p.mat)});`).join('\n');
  const body=S.B.map((b,i)=>`d=${i?'smin(d,':'('}${b.rad?`sdEll(p-${v3(b.c)},${v3(b.x)},${v3(b.y)},${v3(b.z)},${v3(b.rad)})`:`sdCone(p,${v3(b.a)},${v3(b.b)},${f(b.ra)},${f(b.rb)})`}${i?',.045)':')'};`).join('\n')+'\n'+S.M.map(m=>{const k=hot.includes(m.name)?'h':warm.includes(m.name)?'w':'';return `e=sdEll(p-${v3(m.c)},${v3(m.x)},${v3(m.y)},${v3(m.z)},${v3(m.rad)});d=smin(d,e,.011);${k?`${k}=min(${k},e);`:''}`}).join('\n');
  return `#version 300 es
precision highp float;out vec4 O;uniform vec2 R,T;uniform float AA;
vec3 C[${MID.length}]=vec3[](${MID.map(m=>v3(hex(MAT[m]))).join(',')});
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float sdBox(vec3 p,vec3 x,vec3 y,vec3 z,vec3 h,float r){vec3 q=abs(vec3(dot(p,x),dot(p,y),dot(p,z)))-h+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r;}
float sdCone(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(ra,rb,h);}
float sdCyl(vec3 p,vec3 a,vec3 b,float r,float e){vec3 ba=b-a;float l=length(ba);ba/=l;vec3 c=p-(a+b)*.5;float y=dot(c,ba);vec2 d=vec2(length(c-ba*y)-r+e,abs(y)-l*.5+e);return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float sdEll(vec3 p,vec3 x,vec3 y,vec3 z,vec3 r){vec3 q=vec3(dot(p,x),dot(p,y),dot(p,z));float a=length(q/r),b=length(q/(r*r));return a*(a-1.)/max(b,1e-4);}
void u(inout vec2 r,float d,float m){if(d<r.x)r=vec2(d,m);}
float H,W;
vec2 map(vec3 p){vec2 r=vec2(1e3,0.);
${obj}
float d=1e3,e,h=1e3,w=1e3;
${body}
H=h-d;W=w-d;u(r,d*.9,${mid('body')});return r;}
float md(vec3 p){return min(map(p).x,p.y);}
float sh(vec3 o,vec3 d){float r=1.,t=.02;for(int i=0;i<40;i++){float h=md(o+d*t);r=min(r,9.*h/t);t+=clamp(h,.015,.14);if(r<.01||t>3.)break;}return clamp(r,0.,1.);}
vec3 shade(vec2 uv){vec3 ro=${v3(cam.pos)},ta=${v3(cam.at)},w=normalize(ta-ro),x=normalize(cross(w,vec3(0,1,0))),y=cross(x,w),rd=normalize(uv.x*x+uv.y*y+${f(cam.z||4.2)}*w);
float t=max(length(ta-ro)-2.6,.1);vec2 h;bool hit=false;for(int i=0;i<190;i++){h=map(ro+rd*t);if(h.x<.00025*t){hit=true;break;}t+=h.x*.92;if(t>14.)break;}
vec3 bg=C[0],L=normalize(${v3(cam.light||[.55,1.1,.5])});float tg=-ro.y/rd.y;
if(!hit){if(tg>0.&&tg<14.){vec3 g=ro+rd*tg;float s=sh(g+vec3(0,.004,0),L),a=1.;for(int i=1;i<5;i++){float q=.06*float(i);a-=(q-min(q,map(g+vec3(0,q,0)).x))*.9;}
 float fd=smoothstep(1.9,.7,length(g.xz-ta.xz));return bg*mix(1.,mix(.66,1.,s)*clamp(a,.55,1.),fd);}return bg;}
vec3 p=ro+rd*t;float hh=H,ww=W;vec2 e=vec2(.0012,0);vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));
int m=int(h.y+.5);vec3 c=C[m];float sp=m==4||m==5?.55:.16;if(m==${MID.indexOf('body')}){c=mix(C[${MID.indexOf('warm')}],c,smoothstep(.002,.011,ww));c=mix(C[${MID.indexOf('hot')}],c,smoothstep(.002,.011,hh));}
float a=1.;for(int i=1;i<6;i++){float q=.035*float(i);a-=(q-min(q,md(p+n*q)))*1.5/float(i)*1.2;}a=clamp(a,.25,1.);
float df=max(dot(n,L),0.)*sh(p+n*.006,L),sk=.5+.5*n.y,rim=pow(1.-max(dot(n,-rd),0.),3.);vec3 hv=normalize(L-rd);
vec3 col=c*(df*vec3(1.22,1.16,1.1)+sk*a*vec3(.51,.5,.55)+a*.16)+sp*pow(max(dot(n,hv),0.),38.)*df+rim*a*.14*vec3(.85,.87,1.);
return col;}
void main(){vec3 c=vec3(0);for(float i=0.;i<AA;i++)for(float j=0.;j<AA;j++){vec2 q=gl_FragCoord.xy+T+(vec2(i,j)+.5)/AA-.5;c+=pow(clamp(shade((2.*q-R)/R.y),0.,1.),vec3(1./2.2));}O=vec4(c/(AA*AA),1);}`}

function fit(sc,asp=1,pad=.9){const c=sc.cam,pts=[];
 for(const S of sc.also||[sc.S]){for(const p of S.P){if(p.t==0)for(const i of[1,-1])for(const j of[1,-1])for(const k of[1,-1])pts.push(V.add(p.c,V.add(V.mul(p.x,i*p.h[0]),V.add(V.mul(p.y,j*p.h[1]),V.mul(p.z,k*p.h[2])))));else for(const e of[p.a,p.b]){const n=V.norm(V.sub(p.b,p.a));if(p.t==1||p.r<.05)pts.push(e);else for(let i=0;i<8;i++){const r=V.perp([Math.sin(i*.785)+.01,Math.cos(i*.785),Math.sin(i*.785+.4)],n);pts.push(V.add(e,V.mul(r,p.r)))}}}
 for(const b of S.B)if(b.rad)for(const[x,r]of[[b.x,b.rad[0]],[b.y,b.rad[1]],[b.z,b.rad[2]]])pts.push(V.add(b.c,V.mul(x,r)),V.sub(b.c,V.mul(x,r)));else pts.push(b.a,b.b)}
 for(let it=0;it<5;it++){const w=V.norm(V.sub(c.at,c.pos)),x=V.norm(V.cross(w,[0,1,0])),y=V.cross(x,w),q=pts.map(p=>{const r=V.sub(p,c.pos),d=V.dot(r,w);return[V.dot(r,x)/d,V.dot(r,y)/d]}),mm=i=>[Math.min(...q.map(a=>a[i])),Math.max(...q.map(a=>a[i]))],X=mm(0),Y=mm(1),D=V.len(V.sub(c.at,c.pos)),o=V.add(V.mul(x,(X[0]+X[1])/2*D),V.mul(y,(Y[0]+Y[1])/2*D));c.at=V.add(c.at,o);c.pos=V.add(c.pos,o);c.z=2*pad/Math.max((X[1]-X[0])/asp,Y[1]-Y[0])}
 return sc}
