// Figurstile auf demselben Skelett. Die App verwendet D (Anatomie); A bis C sind die Alternativen aus dem Vergleich.
const ST={
 A:{name:'Athlet',thr:'.006,.012',body:'#c08d6e',hot:'#e8281e',warm:'#f0836c',mus:.9,k:.03,bk:.05,shorts:'#45205a',shoe:'#f2ecf5',hair:'#35232b',face:1,head:1,abs:1},
 B:{name:'Puppe',body:'#b4abba',hot:'#f0382b',warm:'#f3a796',paint:1,bk:.06,head:.96,slim:.9},
 C:{name:'Comic',body:'#d69f7c',hot:'#f0382b',warm:'#ffab98',paint:1,bk:.05,shirt:'#f4eff6',shorts:'#45205a',shoe:'#ffcf24',hair:'#5b3424',face:2,head:1.28,slim:1},
 D:{name:'Anatomie',body:'#656874',light:'#c2c5ce',hot:'#f0281c',warm:'#f59b84',mus:1.12,k:.004,bk:.04,thin:.86,thr:'.0055,.0095',head:.98,abs:1,extra:1,anat:1}};
// Weibliche Figur: schmalere Schultern, breitere Hüfte, weichere Muskeln, Haare zum Zopf
const F0={body:'#b9bcc6',paint:1,mus:.95,bk:.05,thin:.9,slim:.83,head:.93,thr:'-.001,.016',anat:0,extra:0,hair:'#3f424d'},STYLES_FS={
 A:{...F0,fem:{hair:'side',wear:'set'},shirt:'#5a5d69',cloth:'#5a5d69'},
 B:{...F0,fem:{hair:'bun',wear:'body'},cloth:'#5a5d69'},
 C:{...F0,fem:{hair:'bob',wear:'legs'},shirt:'#5a5d69',cloth:'#5a5d69'},
 D:{...F0,fem:{hair:'',wear:''},joints:'#8b8e9a'}};
let STYLES_F=STYLES_FS.A;
let STY=ST.D;
Object.assign(MAT,{cloth:'#45205a',shirt:'#f4eff6',shoe:'#ffffff',hair:'#35232b',eye:'#22102a',joint:'#8d7a98'});for(const k of Object.keys(MAT))if(!MID.includes(k))MID.push(k);
const Scene0=Scene;
Scene=function(){const S=Scene0();S.G={cloth:[],shirt:[],shoe:[],hair:[],joint:[],eye:[]};S.sty=STY;
 const Y=STY;
 S.man=o=>{const up=V.norm(o.up||[0,1,0]),f=V.perp(o.fwd||[0,0,1],up),sx=V.cross(up,f),w=Y.slim||1,G=S.G;
  // bend: Krümmung des Rückens (rad je Meter, positiv = nach vorne rund). at() liegt auf dem Bogen, turn() dreht Achsen mit
  const K=o.bend||0;let A0=0;const turn=(v,a)=>{const c=Math.cos(a),n=Math.sin(a),y=V.dot(v,up),z=V.dot(v,f);return V.add(V.mul(sx,V.dot(v,sx)),V.add(V.mul(up,y*c-z*n),V.mul(f,y*n+z*c)))};
  const at=(u,s,z)=>{A0=K*u;const c=Math.cos(A0),n=Math.sin(A0),a=Math.abs(K)>1e-4?n/K:u,b=Math.abs(K)>1e-4?(1-c)/K:0;return V.add(V.add(o.pelvis,V.mul(sx,s)),V.add(V.mul(up,a-z*n),V.mul(f,b+z*c)))};
  const ik=(a,t,l1,l2,hint)=>{let d=V.sub(t,a),L=Math.min(V.len(d),l1+l2-.004);const n=V.norm(d),x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x)),e=V.add(V.add(a,V.mul(n,x)),V.mul(V.perp(hint,n),h));return[e,V.add(a,V.mul(n,L))]};
  let tag='T';const th_=Y.thin||1,el=(c,r,A=S.B,X=sx,U=up)=>{const a=A0;A0=0;const x=V.norm(turn(X,a)),y=V.perp(turn(U,a),x),q=A===S.B&&tag!='H'?th_:1;A.push({c,rad:r.map(v=>v*q),x,y,z:V.cross(x,y),tag})},cone=(a,b,ra,rb,A=S.B)=>{const q=A===S.B?th_:1;A.push({a,b,ra:ra*q,rb:rb*q,tag})};
  const M=(n,c,r,x,y)=>{const a=A0;A0=0;S.mus(n,c,r.map(v=>v*(Y.mus||1)),a?turn(x,a):x,a?turn(y,a):y)};
  // Rumpf: V-Form, schmale Taille, Schultergürtel
  el(at(.345,0,-.012),[.15*w,.185,.102]);el(at(.17,0,0),[.118*w,.16,.086]);el(at(.005,0,-.008),[.13*w,.105,.097]);cone(at(.445,-.13*w,-.018),at(.445,.13*w,-.018),.056,.056);
  tag='H';const hd=o.head||[0,0],hs=Y.head||1,ha=K*.62+(o.nod||0),uh=turn(up,ha),fh=turn(f,ha),hc=V.add(at(.56,0,.01),V.add(V.mul(uh,.125+hd[1]+(hs-1)*.09),V.mul(fh,.012+hd[0])));A0=0;cone(at(.46,0,-.014),at(.6,0,.006+hd[0]*.5),.06*Math.min(w,1),.05);
  A0=0;el(V.add(hc,V.mul(uh,.012*hs)),[.073*hs,.088*hs,.09*hs],S.B,sx,uh);el(V.add(V.add(hc,V.mul(uh,-.05*hs)),V.mul(fh,.022*hs)),[.05*hs,.056*hs,.058*hs],S.B,sx,uh);
  const H=(u,s,z)=>V.add(V.add(V.add(hc,V.mul(uh,u*hs)),V.mul(sx,s*hs)),V.mul(fh,z*hs));
  if(Y.fem){const h=Y.fem.hair,hr=(c,r)=>el(c,r.map(v=>v*hs),G.hair,sx,uh);
   if(h)hr(H(.03,0,-.02),h=='bob'||h=='long'?[.086,.088,.09]:[.0785,.084,.086]);
   if(h=='bun'){hr(H(.112,0,-.045),[.05,.046,.05])}
   if(h=='bob'){hr(H(-.03,0,-.045),[.094,.092,.066]);for(const s of[1,-1])hr(H(-.04,s*.068,.0),[.027,.08,.055])}
   if(h=='long'){hr(H(-.05,0,-.055),[.094,.13,.05]);hr(H(-.15,0,-.07),[.1,.09,.036]);for(const s of[1,-1]){hr(H(-.05,s*.07,-.012),[.025,.1,.045]);hr(H(-.15,s*.078,-.02),[.03,.075,.036])}}
   if(h=='side'){const L=[H(-.02,.02,-.09),H(-.09,.065,-.06),at(.52,.098,.01),at(.45,.1,.075),at(.37,.088,.118),at(.3,.08,.105)],R=[.036,.036,.034,.033,.028,.012];for(let i=1;i<6;i++)cone(L[i-1],L[i],R[i-1],R[i],G.hair)}
   tag='T';el(at(-.01,0,-.008),[.152,.1,.098]);el(at(-.03,0,-.05),[.13,.085,.085]);for(const s of[1,-1])el(at(.362,s*.06,.046),[.066,.066,.06]);
   const W=Y.fem.wear;if(W=='set'||W=='legs'){el(at(.355,0,0),[.142,.082,.24],G.shirt);for(const s of[1,-1]){cone(at(.4,s*.082,.1),at(.5,s*.088,.02),.02,.017,G.shirt);cone(at(.5,s*.088,.02),at(.4,s*.07,-.11),.017,.02,G.shirt)}}if(W=='set')el(at(-.03,0,0),[.2,.085,.24],G.cloth);if(W=='legs')el(at(-.02,0,0),[.3,.1,.24],G.cloth);if(W=='body'){el(at(.2,0,0),[.19,.235,.24],G.cloth);el(at(-.03,0,0),[.13,.14,.2],G.cloth)}}
  if(Y.face){el(H(-.014,0,.09),[.0095*hs,.019*hs,.0125*hs]);for(const s of[1,-1]){el(H(-.008,s*.074,.0),[.012*hs,.026*hs,.018*hs]);el(H(.012,s*.03,.083-(Y.face>1?0:.003)),Y.face>1?[.0095*hs,.0135*hs,.009*hs]:[.0085*hs,.0055*hs,.007*hs],G.eye)}
   el(H(.034,0,-.014),[.08*hs,.083*hs,.088*hs],G.hair);if(Y.face>1)el(H(.088,.018,.05),[.05*hs,.026*hs,.04*hs],G.hair)}
  for(const s of[1,-1]){const sh=at(.45,s*.192*w,-.008),hp=at(0,s*(Y.fem?.088:.08),0),T=o.hands[s>0?0:1],E=(o.elbows||[[s,-1,0],[s,-1,0]])[s>0?0:1],F=o.feet[s>0?0:1],K=(o.knees||[[0,0,1],[0,0,1]])[s>0?0:1];A0=0;
   const[e,wr]=ik(sh,T,.295,.275,E),[kn,an]=ik(hp,F,.44,.43,K),hnd=V.norm(V.sub(wr,e));
   tag='U';cone(sh,sh,.062*w,.062*w);cone(sh,V.mix(sh,e,.5),.05*w,.047*w);cone(V.mix(sh,e,.5),e,.047*w,.037*w);tag='A';cone(e,V.mix(e,wr,.3),.038*w,.043*w);cone(V.mix(e,wr,.3),wr,.043*w,.026*w);
   cone(V.add(wr,V.mul(hnd,.02)),V.add(wr,V.mul(hnd,.07)),.031,.033);const th0=V.perp(V.mul(sx,-s),hnd);cone(V.add(wr,V.mul(hnd,.035)),V.add(V.add(wr,V.mul(hnd,.075)),V.mul(th0,.036)),.015,.012);
   tag='L';cone(at(.0,s*.055,0),hp,.092*w,.084*w);cone(hp,V.mix(hp,kn,.4),.082*w,.073*w);cone(V.mix(hp,kn,.4),kn,.076*w,.05*w);cone(kn,V.mix(kn,an,.3),.049*w,.052*w);cone(V.mix(kn,an,.3),an,.052*w,.031*w);
   const toe=V.norm(V.add(o.toe||[0,-.05,1],V.mul(sx,s*.22))),an2=V.add(an,V.mul(V.norm(V.sub(an,kn)),.03)),ft=(A,g)=>{const q=1/(A===S.B?th_:1);cone(V.add(an2,V.mul(toe,-.035)),V.add(an2,V.mul(toe,.07)),.038*q+g,.035*q+g,A);cone(V.add(an2,V.mul(toe,.07)),V.add(an2,V.mul(toe,.155)),.037*q+g,.029*q+g,A)};ft(S.B,0);if(Y.shoe){ft(G.shoe,.01);cone(an,V.add(an,V.mul(V.norm(V.sub(kn,an)),.045)),.04,.039,G.shoe)}
   const ua=V.norm(V.sub(e,sh)),fl=V.perp(V.sub(wr,e),ua),th=V.norm(V.sub(kn,hp)),kf=V.perp(V.sub(an,kn),th),sk=V.norm(V.sub(an,kn)),cf=V.perp(V.sub(hp,kn),sk),out=V.perp(V.mul(sx,s),th),outS=V.perp(V.mul(sx,s),sk),fa=V.sub(wr,e),on=(a,b,t,d,k)=>V.add(V.mix(a,b,t),V.mul(d,k));
   if(Y.fem){tag='L';cone(V.mix(hp,kn,.02),V.mix(hp,kn,.5),.098*w,.083*w);el(on(kn,an,.28,cf,.012),[.046,.1,.046],S.B,outS,sk);if(Y.fem.wear=='set')cone(hp,V.mix(hp,kn,.2),.13,.12,G.cloth);if(Y.fem.wear=='legs'){cone(hp,kn,.17,.12,G.cloth);cone(kn,V.mix(kn,an,.86),.12,.07,G.cloth)}}
   if(Y.joints)for(const[c,r]of[[sh,.058],[e,.043],[wr,.033],[kn,.055],[an,.037]])G.joint.push({a:c,b:V.add(c,[0,.0001,0]),ra:r*w+.011,rb:r*w+.011});
   if(Y.shorts){cone(hp,V.mix(hp,kn,.46),.15,.13,G.cloth)}
   if(Y.shirt&&!Y.fem){cone(sh,V.mix(sh,e,.42),.11,.1,G.shirt)}
   M('Nacken',at(.5,s*.072*w,-.03),[.088,.03,.042],V.add(sx,V.mul(up,-s*.45)),up);
   if(Y.extra)M('Nacken',at(.38,s*.035,-.088),[.035,.1,.022],V.add(sx,V.mul(up,s*.3)),up);
   if(Y.fem){if(s>0)M('Bauch',at(.185,0,.062),[.078,.115,.034],sx,up)}else for(const[u,ww,h]of[[.255,.034,.029],[.193,.034,.029],[.12,.033,.042]])M('Bauch',at(u,s*(Y.fem?.031:.0365),.083-(u<.15?.004:0)-(Y.fem?.006:0)),Y.fem?[.034,h+.006,.018]:[ww,h,.02],sx,up);
   if(!Y.fem)M('Bauch',at(.165,s*.096*w,.03),[.03,.1,.056],V.add(sx,V.mul(up,s*.15)),up);if(Y.extra&&!Y.fem)for(const q of[0,1,2])M('x',at(.29+q*.035,s*(.125+q*.007),.045),[.02,.02,.034],sx,V.add(up,V.mul(sx,-s*.5)));
   if(!Y.fem)M('Brust',at(.392,s*.078*w,.066),[.088*w,.068,.038],V.add(sx,V.mul(up,s*.24)),up);
   M('Schultern',V.add(sh,V.add(V.mul(sx,s*.014),V.mul(up,.006))),[.09,.062,.066],ua,sx);
   M('Bizeps',on(sh,e,.58,fl,.022),[.092,.034,.036],ua,fl);M('Trizeps',on(sh,e,.5,fl,-.024),[.108,.037,.04],ua,fl);
   M('Unterarme',on(e,wr,.3,V.perp(ua,V.norm(fa)),.006),[.098,.046,.042],fa,ua);
   M('Rücken',at(.3,s*.096*w,-.052),[.062,.15,.05],V.add(sx,V.mul(up,-s*.36)),up);M('Rücken',at(.12,s*.033,-.073),[.026,.11,.026],sx,up);
   if(Y.extra)M('Rücken',at(.4,s*.1*w,-.07),[.06,.04,.03],V.add(sx,V.mul(up,-s*.3)),up);
   if(Y.extra){M('Quadrizeps',on(hp,kn,.45,V.add(V.mul(kf,-.052),V.mul(out,.006)),1),[.17,.034,.034],th,kf);M('Quadrizeps',on(hp,kn,.52,V.add(V.mul(kf,-.028),V.mul(out,.046)),1),[.16,.042,.033],th,kf);M('Quadrizeps',on(hp,kn,.7,V.add(V.mul(kf,-.03),V.mul(out,-.034)),1),[.085,.032,.03],th,kf);
     M('x',on(hp,kn,.26,V.add(V.mul(kf,.0),V.mul(out,-.05)),1),[.12,.045,.035],th,kf);M('Beinbeuger',on(hp,kn,.56,V.add(V.mul(kf,.042),V.mul(out,.025)),1),[.155,.035,.029],th,kf);M('Beinbeuger',on(hp,kn,.56,V.add(V.mul(kf,.042),V.mul(out,-.025)),1),[.155,.035,.029],th,kf);
     for(const q of[1,-1])M('Waden',on(kn,an,.26+(q>0?.02:0),V.add(V.mul(cf,.03),V.mul(outS,q*.02)),1),[.11,.034,.026],sk,cf);M('x',on(kn,an,.36,V.add(V.mul(cf,-.02),V.mul(outS,.018)),1),[.15,.025,.022],sk,cf)}
   else{M('Quadrizeps',on(hp,kn,.5,kf,-.034),[.172,.05,.066],th,kf);M('Beinbeuger',on(hp,kn,.56,kf,.036),[.155,.046,.058],th,kf);M('Waden',on(kn,an,.27,cf,.022),[.112,.042,.045],sk,cf)}
   M('Gesäß',at(-.012,s*(Y.fem?.066:.062),-.066),Y.fem?[.084,.088,.07]:[.072,.08,.055],sx,up);
  }
  if(Y.shorts)el(at(.0,0,0),[.24,.1,.22],G.cloth);
  if(Y.shirt&&!Y.fem){el(at(.27,0,0),[.3,.235,.24],G.shirt)}
  return S};
 return S};
// Shader erweitern: Kleidung, Haare, Gelenke; Markierung auch auf Stoff
const glsl0=glsl;
glsl=function(S,hot,warm,cam){const Y=S.sty;let s=glsl0(Object.assign(Object.create(S),{B:[],M:[]}),hot,warm,cam);
 const prim=b=>b.rad?`sdEll(p-${v3(b.c)},${v3(b.x)},${v3(b.y)},${v3(b.z)},${v3(b.rad)})`:`sdCone(p,${v3(b.a)},${v3(b.b)},${f(b.ra)},${f(b.rb)})`,chain=(L,k)=>L.map((b,i)=>`d=${i?`smin(d,${prim(b)},${f(k)})`:prim(b)};`).join('\n');
 let body=chain(S.B,Y.bk)+'\n'+S.M.map(m=>{const k=hot.includes(m.name)?'h':warm.includes(m.name)?'w':'';if(Y.paint&&!k)return'';return`e=${prim({c:m.c,x:m.x,y:m.y,z:m.z,rad:m.rad})};${Y.paint?'':`d=smin(d,e,${f(Y.k)});mm=min(mm,e);`}${k?`${k}=min(${k},e);`:''}`}).join('\n');
 const id=m=>f(MID.indexOf(m)),part=t=>S.B.filter(b=>t.includes(b.tag)),grp=Object.entries(S.G).filter(([n,L])=>L.length).map(([n,L])=>n=='cloth'||n=='shirt'?`${chain(L,.04)}{float q=d;${chain([...part(n=='cloth'?'TL':'TU'),...(Y.paint||n!='cloth'?[]:S.M.filter(m=>['Quadrizeps','Beinbeuger','Gesäß','Bauch'].includes(m.name)))],Y.bk)}d=max(d-${n=='cloth'?'.012':'.009'},q);}u(r,d*.8,${id(n)});`:`${chain(L,{shoe:.03,hair:.02}[n]||.002)}u(r,d*.9,${id(n)});`).join('\n');
 s=s.replace(/float d=1e3,e,h=1e3,w=1e3;[\s\S]*?return r;\}/,`float d=1e3,e,h=1e3,w=1e3,mm=1e3;\n${body}\nfloat bd=d;u(r,d*.9,${id('body')});\n${grp}\nH=h;W=w;Q=mm-bd;return r;}`).replace('float H,W;','float H,W,Q;');
 const lo=Y.thr||'-.002,.006',cl='.007,.015';
 s=s.replace('float hh=H,ww=W;','float hh=H,ww=W,qq=Q;').replace(/if\(m==\d+\)\{c=mix[^}]*\}/,`if(m==${MID.indexOf('body')}||m==${MID.indexOf('cloth')}||m==${MID.indexOf('shirt')}){bool b=m==${MID.indexOf('body')};${Y.anat?`if(b)c=mix(${v3(hex(Y.light))},c,smoothstep(.0003,.0035,qq));`:''}c=mix(C[${MID.indexOf('warm')}],c,b?smoothstep(${lo},ww):smoothstep(${cl},ww));c=mix(C[${MID.indexOf('hot')}],c,b?smoothstep(${lo},hh):smoothstep(${cl},hh));}`);
 const cols={body:Y.body,hot:Y.hot,warm:Y.warm,cloth:Y.shorts||Y.cloth,shirt:Y.shirt,shoe:Y.shoe,hair:Y.hair,joint:Y.joints};const M2=MID.map(m=>v3(hex(cols[m]||MAT[m]))).join(',');
 return s.replace(/vec3 C\[\d+\]=vec3\[\]\([\s\S]*?\);\nfloat smin/,`vec3 C[${MID.length}]=vec3[](${M2});\nfloat smin`)};
