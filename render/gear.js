/* Leere Geräte für die Gewichtsgrafik im Training: ohne Figur und Scheiben, freigestellt, in hellem Grau.
   Die Scheiben zeichnet die App selbst darauf; dafür wird je Seite gespeichert, wo der Dorn im Bild liegt. */
const Scene1=Scene;let GEAR=false;
Scene=function(){const S=Scene1();if(GEAR){S.sl=[];S.man=()=>S;S.plates=(p,dir)=>{S.sl.push({p,dir});return S}}return S};
const GC=(az,el)=>cam([0,.8,0],az,el,6.2,4.2,[.5,1.1,.6]);
const GS={
 'ohp-pl':()=>({S:(S=>{S.sl=S.sl.filter(q=>q.p[1]>1.1);return S})(SC['ohp-pl']().S),cam:GC(28,12)}),
 'press-inc-pl':()=>({S:(S=>{S.P.splice(0,1e3,...S.P.filter(q=>!(q.t==0&&q.c[0]==0&&Math.abs(q.c[1]-.95)<.01&&q.mat=='frame')));return S})(SC['press-inc-pl']().S),cam:GC(28,12)}),
 'legpress-45':()=>({S:SC['legpress-45']().S,cam:GC(48,14)}),
 'press-pl':()=>{const S=Scene();seat(S,0,.5,8,.82);S.beam([0,.06,-.75],[0,.06,.55]).beam([0,.06,.1],[0,.45,.05]).beam([-.48,.04,.55],[.48,.04,.55]).beam([-.55,.04,-.75],[.55,.04,-.75]).beam([0,.06,-.6],[0,1.62,-.55]).beam([-.46,1.6,-.55],[.46,1.6,-.55]).beam([0,.95,-.56],[0,.95,-.3]);
  S.sym(s=>S.cyl([s*.4,1.6,-.55],[s*.52,1.6,-.55],.06,'steel').beam([s*.48,1.6,-.55],[s*.48,1.3,.08],.04,.03).beam([s*.48,1.3,.08],[s*.48,.98,.28],.035,.03).rod([s*.48,.98,.28],[s*.24,.98,.28],.02).rod([s*.34,.98,.28],[s*.34,.84,.3],.02).cyl([s*.5,1.34,0],[s*.88,1.34,0],.024).plates([s*.53,1.34,0],[s,0,0]).beam([s*.4,.06,-.75],[s*.28,1.58,-.57],.03,.03));return{S,cam:GC(28,12)}},
 'press-dec-pl':()=>{const S=Scene();seat(S,0,.5,14,.82);S.beam([0,.06,-.75],[0,.06,.55]).beam([0,.06,.1],[0,.45,.05]).beam([-.48,.04,.55],[.48,.04,.55]).beam([-.55,.04,-.75],[.55,.04,-.75]).beam([0,.06,-.6],[0,1.62,-.55]).beam([-.46,1.6,-.55],[.46,1.6,-.55]).beam([0,.95,-.56],[0,.95,-.35]);
  S.sym(s=>S.cyl([s*.4,1.6,-.55],[s*.52,1.6,-.55],.06,'steel').beam([s*.48,1.6,-.55],[s*.48,1.18,.1],.04,.03).beam([s*.48,1.18,.1],[s*.48,.8,.24],.035,.03).rod([s*.48,.8,.24],[s*.24,.76,.26],.02).cyl([s*.5,1.24,0],[s*.88,1.24,0],.024).plates([s*.53,1.24,0],[s,0,0]).beam([s*.4,.06,-.75],[s*.28,1.58,-.57],.03,.03));return{S,cam:GC(28,12)}},
 'row-pl':()=>{const S=Scene();S.box([0,.5,-.1],[.18,.04,.19],'pad',.03).beam([0,.06,-.35],[0,.06,.95]).beam([0,.06,-.1],[0,.46,-.1]).beam([-.36,.04,-.35],[.36,.04,-.35]).beam([-.5,.04,.95],[.5,.04,.95]).beam([0,.06,.5],[0,.95,.32]).box([0,1.02,.24],[.15,.19,.04],'pad',.03).beam([0,.06,.9],[0,1.0,.9]).beam([-.44,.98,.9],[.44,.98,.9]).beam([0,.6,.42],[0,.7,.9]);
  S.sym(s=>S.cyl([s*.36,.98,.9],[s*.5,.98,.9],.055,'steel').beam([s*.44,.98,.9],[s*.44,.62,.72],.04,.03).beam([s*.44,.62,.72],[s*.4,.92,.42],.032,.028).rod([s*.4,.92,.42],[s*.2,.92,.42],.02).rod([s*.3,.92,.42],[s*.3,1.06,.44],.02).cyl([s*.46,.7,.76],[s*.84,.7,.76],.024).plates([s*.5,.7,.76],[s,0,0]));return{S,cam:GC(150,14)}}
};
// Farben für den dunklen Trainingsbereich
const GMAT={frame:'#a3a6b0',frame2:'#888c97',pad:'#50535d',steel:'#dfe1e6'};
const LMAX=.3;
function renderGear(n,w,h,aa){GEAR=true;const sc=GS[n]();GEAR=false;const S=sc.S;S.P.splice(0,1e3,...S.P.filter(q=>!(q.t==2&&q.mat=='steel'&&q.r<.026&&V.len(V.sub(q.b,q.a))>.25)));const P0=S.P.length;
 for(const{p,dir}of S.sl)S.cyl(p,V.add(p,V.mul(dir,LMAX)),.225,'white');fit(sc,w/h);S.P.length=P0;sc.hot=[];sc.warm=[];
 const c=sc.cam,W=V.norm(V.sub(c.at,c.pos)),X=V.norm(V.cross(W,[0,1,0])),Y=V.cross(X,W),pr=q=>{const r=V.sub(q,c.pos),d=V.dot(r,W);return[(c.z*V.dot(r,X)/d*h+w)/2,(h-c.z*V.dot(r,Y)/d*h)/2]},R=x=>Math.round(x*10)/10;
 const meta=S.sl.map(({p,dir})=>{const o=pr(p),v=a=>{const q=pr(V.add(p,V.mul(a,.1)));return[R((q[0]-o[0])*10),R((q[1]-o[1])*10)]};return{o:o.map(R),a:v(dir),y:v([0,1,0]),z:v([0,0,1]),d:V.len(V.sub(p,c.pos))}}).sort((a,b)=>b.d-a.d).map(({d,...m})=>m);
 const keep={...MAT};Object.assign(MAT,GMAT);const g0=glsl;glsl=(...a)=>{let s=g0(...a);const t=(x,y)=>{if(!s.includes(x))throw'glsl '+x;s=s.replace(x,y)};t('if(!hit){','HT=hit?1.:0.;if(!hit){return vec3(0);');t('vec3 shade(vec2','float HT;vec3 shade(vec2');
  s=s.replace(/void main\(\)\{[\s\S]*$/,'void main(){vec4 c=vec4(0);for(float i=0.;i<AA;i++)for(float j=0.;j<AA;j++){vec2 q=gl_FragCoord.xy+T+(vec2(i,j)+.5)/AA-.5;vec3 k=pow(clamp(shade((2.*q-R)/R.y),0.,1.),vec3(1./2.2));c+=vec4(k*HT,HT);}O=c/(AA*AA);}');return s};
 const f=window.fit;fit=x=>x;const url=render(sc,w,h,aa);fit=f;glsl=g0;Object.assign(MAT,keep);return{url,meta}}
