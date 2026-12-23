'use strict';
// Working titles. Confirm final names, prices and sizes before launch.
(async()=>{
const PRE=/[?&]preview/.test(location.search)&&parent!==window&&parent.K3DRAFT||null; // the editor's unpublished draft
let C;try{C=PRE?PRE.content:await window.K3C}catch{try{C=await(await fetch('content.json?'+Date.now())).json()}catch{document.body.insertAdjacentHTML('beforeend','<p style="padding:40px 20px;text-align:center">The collection could not load. Check your connection and refresh.</p>');return}}
const U=f=>PRE?.files[f]||'img/'+f,esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),X=C.text;
const ALL=C.pieces.filter(p=>!p.off).map(p=>({...p,ph:p.type==='photo'?p.photos||[]:null,flat:p.type==='flat',pants:p.bottom,tag:p.tag||String(p.c||'').split(/[\s/]+/)[0],sw:(p.sw||['#888','#ddd']).join()})).filter(p=>!p.ph||p.ph.length);
for(const p of ALL)p.set=ALL.filter(q=>q.n===p.n).length>1?p.n:null; // pieces that share a name are colors of one another
const G=ALL.filter(p=>!p.ph&&!p.norail),L=C.looks.filter(l=>!l.off).map(l=>({...l,s:(l.s||[]).filter(q=>ALL.some(p=>p.id===q[0]))}));
const $=s=>document.getElementById(s),by=id=>ALL.find(p=>p.id===id),src=(id,k)=>U(`${by(id).k}-${k}.webp`),look=U;
const N1=Math.max(1,G.length-1),A1=Math.max(1,ALL.length-1);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),calm=matchMedia('(prefers-reduced-motion: reduce)').matches,fine=matchMedia('(hover:hover) and (pointer:fine)').matches,vis=e=>{const r=e.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight};
const load=u=>{const i=new Image;i.decoding='async';i.src=u;return i},ok=i=>i&&i.complete&&i.naturalWidth;

document.documentElement.style.setProperty('--y',C.colors.bar);document.documentElement.style.setProperty('--bg',C.colors.page);document.querySelector('meta[name=theme-color]').content=C.colors.page;
{const m=document.querySelector('main');for(const k of C.order)if($(k))m.append($(k));for(const k of C.hide)if($(k))$(k).hidden=true;if(!L.length)$('looks').hidden=true;if(!ALL.length)$('all').hidden=true;if(!G.length)$('home').hidden=true;
 for(const[a,k]of[['#looks','looks'],['#all','all'],['#story','story']])if($(k).hidden)document.querySelector(`#top a[href="${a}"]`).hidden=true}
$('lt').textContent=X.looksTitle;$('ln').textContent=X.looksNote;$('vstat').textContent=X.status;$('foot').textContent=X.footer;$('ft').textContent=X.faqTitle;$('fl').innerHTML=X.faq.map(([a,b])=>`<details><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join('');
$('storytext').innerHTML=`<h2>${esc(X.storyTitle)}</h2>`+X.story.split(/\n\s*\n/).filter(t=>t.trim()).map(t=>`<p>${esc(t)}</p>`).join('')+(X.storyEnd?`<p><b>${esc(X.storyEnd)}</b></p>`:'');if(X.storyImg)$('board').innerHTML=`<img src="${U(X.storyImg)}" alt="" loading="lazy">`;else $('board').hidden=true;
// a flat picture turned in space: a = angle in radians, drawn into x,y,w,h
function card(g,f,b,a,x,y,w,h){const c=Math.cos(a),sn=Math.sin(a),im=c<0?(ok(b)?b:null):f,m=c<0&&!im,I=im||f;if(!ok(I))return;if(Math.abs(c)>.995){if(m){g.save();g.translate(x+w,y);g.scale(-1,1);g.drawImage(I,0,0,w,h);g.restore()}else g.drawImage(I,x,y,w,h);return}
 const n=Math.round(Math.min(180,Math.max(40,w/2.5))),iw=I.naturalWidth/n,ih=I.naturalHeight,p=q=>{const u=q*w/2,z=u*sn/w*.42;return[x+w/2+u*c/(1-z),1/(1-z)]};for(let k=0;k<n;k++){const j=c<0?n-1-k:k,l=p(k/n*2-1),r=p((k+1)/n*2-1),x0=Math.min(l[0],r[0]),dw=Math.abs(r[0]-l[0])+.7,s=(l[1]+r[1])/2;g.drawImage(I,(m?k:c<0?j:k)*iw,0,iw,ih,x0,y+h/2-h*s/2,dw,h*s)}}

/* ---------- clothing rail ---------- */
const rail=$('rail'),stage=$('stage'),rack=$('home');let S=1,near=0,far=0,cur=0,hover=-1,shown=-1;
const hook=p=>p.pants?`<svg width="1" height="1"><path d="M0 34V20c0-6 7-6 7-13S-6-3-6 5" fill="none" stroke="#8d8f90" stroke-width="2.6" stroke-linecap="round"/><path d="M-44 36H44" stroke="#8d8f90" stroke-width="3"/><path d="M-40 32v14M40 32v14" stroke="#26262a" stroke-width="7" stroke-linecap="round"/></svg>`:`<svg width="1" height="1"><path d="M0 56V20c0-6 7-6 7-13S-6-3-6 5" fill="none" stroke="#8d8f90" stroke-width="2.6" stroke-linecap="round"/></svg>`;
G.forEach((p,i)=>{const e=document.createElement('div');e.className='g';e.innerHTML='<div class="sh"></div>'+hook(p)+'<canvas></canvas>';rail.append(e);p.e=e;p.cv=e.querySelector('canvas');p.hk=e.querySelector('svg');p.s=e.querySelector('.sh');p.f=-1;
 p.sheet=load(src(p.id,p.flat?'00':'rail'));p.sheet.onload=()=>{p.f=-1;draw()};const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',p.n);b.onclick=()=>go(i);$('ticks').append(b);p.b=b});
function size(){const r=stage.getBoundingClientRect();S=Math.min((r.height-Math.max(84,r.height*.13)-40)/1268,innerWidth*(innerWidth<700?.84:.5)/1056);const bar=Math.max(84,(r.height-1200*S-34)*.55+20);stage.style.setProperty('--bar',bar+'px');
 near=Math.min(1056*S*.5+(innerWidth<700?18:46),innerWidth*.5+4);far=innerWidth<700?30:Math.min(84,innerWidth*.055);const d=Math.min(devicePixelRatio||1,3);
 for(const p of G){const w=p.w*S,h=p.h*S;p.cv.width=Math.round(w*d);p.cv.height=Math.round(h*d);p.cv.style.cssText=`width:${w}px;height:${h}px;left:${-w/2}px;top:${p.pants?32:24}px`;p.s.style.cssText=`left:${-w*.36}px;width:${w*.8}px;top:${h*.18}px;height:${h*.84}px`;p.f=-1}draw();arc()}
const off=()=>innerWidth<700?0:(cur-(G.length-1)/2)*far;
rack.style.setProperty('--g',G.length);
const span=()=>rack.offsetHeight-innerHeight,want=()=>hover>=0?hover:clamp((scrollY-rack.offsetTop)/span()*N1*1.06,0,G.length-1);
function draw(){if(!G.length)return;G.forEach((p,i)=>{const d=i-cur,a=Math.min(1,Math.abs(d)),x=Math.sign(d)*(a*near+Math.max(0,Math.abs(d)-1)*far)+off();p.e.style.transform=`translate3d(${x}px,0,0)`;p.e.style.zIndex=Math.round(100-Math.abs(d)*10);p.hk.style.transform=`scaleX(${Math.max(.16,Math.cos(a*1.5))})`;p.s.style.transform=`translate(${14-a*8}px,16px) scaleX(${1-.72*a})`;
  const f=p.flat?Math.round(a*60):Math.round(a*9),hi=f===0&&ok(p.front);if((f!==p.f||hi!==p.hi)&&ok(p.sheet)){p.f=f;p.hi=hi;const g=p.cv.getContext('2d'),W=p.cv.width,H=p.cv.height,sw=p.sheet.naturalWidth/10;g.clearRect(0,0,W,H);g.imageSmoothingQuality='high';if(p.flat)card(g,p.sheet,null,-a*1.24,0,0,W,H);else hi?g.drawImage(p.front,0,0,W,H):g.drawImage(p.sheet,f*sw,0,sw,p.sheet.naturalHeight,0,0,W,H)}});
 const n=Math.round(cur);if(n!==shown){shown=n;const p=G[n];$('capname').innerHTML=`<b>${esc(p.n)}</b> ${esc(p.c)}`;G.forEach((q,i)=>{q.b.classList.toggle('on',i===n);i===n?q.b.setAttribute('aria-current','true'):q.b.removeAttribute('aria-current')});[p,G[n+1]].forEach(q=>{if(q&&!q.front){q.front=load(src(q.id,'00'));q.front.onload=()=>{q.f=-1;wake()}}})}}
function go(i){hover=-1;scrollTo({top:rack.offsetTop+span()*clamp(i,0,G.length-1)/N1/1.06+1,behavior:calm?'instant':'smooth'})}
const hit=x=>{const r=stage.getBoundingClientRect(),m=x-r.left-r.width/2-off();let b=0,q=1e9;G.forEach((p,i)=>{const d=i-cur,X=Math.sign(d)*(Math.min(1,Math.abs(d))*near+Math.max(0,Math.abs(d)-1)*far),v=Math.abs(d)<.5?Math.max(0,Math.abs(m)-near*.72):Math.abs(m-X);if(v<q){q=v;b=i}});return b};
let dr=null;stage.onpointerdown=e=>{dr={x:e.clientX,y:e.clientY,s:scrollY,m:0,id:e.pointerId}};
addEventListener('pointermove',e=>{if(dr&&dr.id===e.pointerId){const dx=e.clientX-dr.x;if(Math.abs(dx)>8&&!dr.m){dr.m=1;hover=-1;try{stage.setPointerCapture(e.pointerId)}catch{}}if(dr.m)scrollTo({top:clamp(dr.s-dx*span()/N1/(innerWidth<700?150:260),rack.offsetTop,rack.offsetTop+span()),behavior:'instant'})}});
stage.onpointerup=e=>{if(!dr)return;const m=dr.m;dr=null;if(m){go(Math.round(want()));return}const i=hit(e.clientX);i===Math.round(cur)?open(G[i].id):(fine?open(G[i].id):go(i))};stage.onpointercancel=()=>{dr=null};
if(fine){let ht;stage.addEventListener('pointermove',e=>{if(dr)return;clearTimeout(ht);ht=setTimeout(()=>{hover=hit(e.clientX);wake()},60)});stage.onpointerleave=()=>{clearTimeout(ht);if(hover>=0){const h=hover;hover=-1;scrollTo({top:rack.offsetTop+span()*h/N1/1.06+1,behavior:'instant'})}}}
$('capgo').onclick=()=>open(G[Math.round(cur)].id);
const T=X.bar.filter(Boolean),TN=2*Math.ceil(110/Math.max(12,T.join('   ').length));$('tick').innerHTML=Array(TN).fill(T.map(t=>`<span>${esc(t)}</span><span>★</span>`).join('')).join('');

/* ---------- looks ---------- */
const strip=$('strip');strip.innerHTML=L.map((l,i)=>`<button type="button" data-i="${i}" aria-label="${esc(l.a||'Photo '+(i+1))}"><img src="${look(l.src)}" alt="" loading="lazy" width="1067" height="1600"></button>`).join('');let li=-1;
function looks(){const m=strip.scrollLeft+strip.clientWidth/2;let b=0,q=1e9;[...strip.children].forEach((c,i)=>{const d=Math.abs(c.offsetLeft-strip.offsetLeft+c.offsetWidth/2-m);if(d<q){q=d;b=i}});if(b!==li){li=b;[...strip.children].forEach((c,i)=>c.classList.toggle('on',i===b));$('prog').style.transform=`scaleX(${(b+1)/L.length})`}}
const toLook=i=>{const c=strip.children[clamp(i,0,L.length-1)];strip.scrollTo({left:c.offsetLeft-strip.offsetLeft+c.offsetWidth/2-strip.clientWidth/2,behavior:calm?'instant':'smooth'})};
strip.addEventListener('scroll',looks,{passive:true});strip.onclick=e=>{const b=e.target.closest('button');if(b)+b.dataset.i===li?open('look-'+L[li].id):toLook(+b.dataset.i)};document.querySelectorAll('.ctl .arr').forEach(b=>b.onclick=()=>toLook(li+ +b.dataset.s));
strip.onkeydown=e=>{if(e.target===strip&&/Arrow(Left|Right)/.test(e.key)){e.preventDefault();toLook(li+(e.key==='ArrowRight'?1:-1))}};

/* ---------- curved collection ---------- */
const wheel=$('wheel'),asec=$('all');asec.style.setProperty('--n',ALL.length);let ac=0,as=-1;
ALL.forEach((p,i)=>{const b=document.createElement('button');b.type='button';b.className=p.ph?'ph':'';b.setAttribute('aria-label',p.n+', '+p.c);b.innerHTML=`<img src="${p.ph?look(p.ph[0]):src(p.id,'00')}" alt="" loading="lazy">`;b.onclick=()=>i===as?open(p.id):toArc(i);b.onfocus=()=>{if(b.matches(':focus-visible')&&i!==as)toArc(i)};wheel.append(b);p.a=b});
const aspan=()=>asec.offsetHeight-innerHeight,toArc=i=>scrollTo({top:asec.offsetTop+aspan()*i/A1,behavior:calm?'instant':'smooth'});
function arc(){if(!ALL.length)return;const W=innerWidth,H=innerHeight,ph=W<700,h=Math.min(H*.46,ph?W*.92:560),R=ph?H*1.05:W*.95,st=ph?.33:.36,cy=H*(ph?.40:.40);
 ALL.forEach((p,i)=>{const d=i-ac,b=p.a;if(Math.abs(d)>2.6){b.style.visibility='hidden';return}const t=d*st,x=Math.sin(t)*R*(ph?.86:1),y=cy+(ph?-1:-1)*Math.sin(t)*R*.42+(1-Math.cos(t))*R*.5,s=1-Math.min(.42,Math.abs(d)*.26),w=p.ph?h*.68:Math.min(h*p.w/p.h,W*.86),hh=p.ph?h:w*p.h/p.w;b.style.cssText=`width:${w}px;height:${hh}px;transform:translate3d(${x-w/2}px,${y-hh/2}px,0) rotate(${t*(ph?16:14)}deg) scale(${s});z-index:${20-Math.round(Math.abs(d)*4)};opacity:${1-Math.min(.65,Math.abs(d)*.4)}`});
 const n=Math.round(ac);if(n!==as){as=n;const p=ALL[n];$('arcset').textContent=`${n+1} of ${ALL.length}`;$('arcname').textContent=p.n;$('arccol').textContent=p.c}}
$('arcgo').onclick=()=>open(ALL[as].id);let ad=null;wheel.onpointerdown=e=>{ad={x:e.clientX,s:scrollY,m:0}};wheel.onpointermove=e=>{if(!ad)return;const dx=e.clientX-ad.x;if(Math.abs(dx)>8&&!ad.m){ad.m=1;try{wheel.setPointerCapture(e.pointerId)}catch{}}if(ad.m)scrollTo({top:clamp(ad.s-dx*aspan()/A1/170,asec.offsetTop,asec.offsetTop+aspan()),behavior:'instant'})};wheel.onpointerup=()=>{if(ad?.m){toArc(Math.round(clamp((scrollY-asec.offsetTop)/aspan(),0,1)*(ALL.length-1)))}ad=null};wheel.onpointercancel=()=>{ad=null};wheel.addEventListener('dragstart',e=>e.preventDefault());

/* ---------- one loop for scroll motion, asleep when nothing moves ---------- */
let run=0,ly=0;function loop(){run=0;let more=false;const e=calm?1:.17,t=want();if(vis(rack)&&Math.abs(t-cur)>.0008){cur+=(t-cur)*e;if(Math.abs(t-cur)<.002)cur=t;draw();more=true}else if(vis(rack))draw();const u=clamp((scrollY-asec.offsetTop)/aspan(),0,1)*(ALL.length-1);if(Math.abs(u-ac)>.0008){ac+=(u-ac)*e;if(Math.abs(u-ac)<.002)ac=u;arc();more=true}if(more)wake()}
function wake(){if(!run)run=requestAnimationFrame(loop)}
addEventListener('scroll',()=>{wake();const y=scrollY;if(Math.abs(y-ly)>10){$('top').classList.toggle('up',y>ly&&y>rack.offsetTop+span()+60);ly=y}},{passive:true});
let rw=0;addEventListener('resize',()=>{if(innerWidth!==rw||fine){rw=innerWidth;size()}looks();if(V.on){fit();paint()}});

/* ---------- close-up viewer ---------- */
const V={on:false,z:1,x:0,y:0,a:0},cv=$('cv'),cx=cv.getContext('2d'),view=$('view'),cache={};let W=0,H=0,D=1,vr=0,last=null;
const frames=id=>cache[id]||(cache[id]={f:Array(36)});
function item(id){if(id==='board')return{board:1,n:X.storyTitle,c:'',list:['board']};if(id.startsWith('look-')){const i=L.findIndex(l=>l.id===id.slice(5));if(i<0)return;return{lk:L[i],i,n:'In this look',c:'',list:[L[i].src]}}const p=by(id);return p&&{p,n:p.n,c:p.c,list:p.ph||[]}}
function show(id){const it=item(id);if(!it)return false;V.id=id;V.it=it;V.pic=0;V.z=1;V.x=V.y=0;V.a=0;V.goal=null;V.v=0;V.spin=!!it.p&&!it.p.ph;view.classList.toggle('photo',!V.spin);view.classList.remove('z');
 $('vname').textContent=it.n;$('vcol').textContent=it.c;$('vcol').hidden=!it.c;$('vtext').textContent=it.p?.t||'';$('vtext').hidden=!it.p?.t;$('tog').hidden=!V.spin||(it.p.flat&&!it.p.back);$('vsave').parentNode.hidden=!it.p;$('hint').textContent=V.spin?'Drag to turn, pinch to zoom':(it.lk?'Tap + for the piece, pinch to zoom':'Pinch to zoom');
 $('vp').hidden=$('vn').hidden=!!it.board;$('tags').innerHTML='';if(it.p?.set)$('tags').innerHTML=ALL.filter(q=>q.set===it.p.set).map(q=>{const[c,e]=q.sw.split(',');return`<button type="button" data-t="${q.id}" class="${q.id===id?'on':''}" aria-label="${esc(q.n+', '+q.c)}"><i style="--c:${c};--e:${e}"></i><span>${esc(q.tag)}</span></button>`}).join('');
 const th=V.spin?L.filter(l=>l.s.some(z=>z[0]===id)).map(l=>[l.id,l.src]):it.list.length>1?it.list.map(k=>[k,k]):[];$('thumbs').innerHTML=th.map(([k,f],i)=>`<button type="button" data-k="${k}" data-i="${i}" class="${!V.spin&&!i?'on':''}" aria-label="${V.spin?'See it worn':'Photo '+(i+1)}"><img src="${look(f)}" alt=""></button>`).join('');
 $('spots').innerHTML=(it.lk?.s||[]).map(([k])=>`<button type="button" class="spot" data-t="${k}" aria-label="${esc(by(k).n+', '+by(k).c)}"></button>`).join('');save();
 if(V.spin){const c=frames(id),P=it.p;for(const k in cache)if(k!==id&&Object.keys(cache).length>3){cache[k].u?.forEach(URL.revokeObjectURL);delete cache[k]}
  c.hi||(c.hi=load(src(id,'front')),c.hi.onload=paint);if(!P.flat||P.back)c.bk||(c.bk=load(src(id,'back')),c.bk.onload=paint);
  if(!c.lo){c.lo=load(src(id,'00'));c.lo.onload=()=>{paint();if(!P.flat)turn(c,P)}}}
 else pic(0);fit();paint();return true}
async function turn(c,P){try{const b=await(await fetch(U(P.k+'-turn.bin'))).arrayBuffer(),d=new DataView(b),n=d.getUint32(0,true);let o=4+4*n;const at=[];for(let i=0;i<n;i++){const l=d.getUint32(4+4*i,true);at.push([o,l]);o+=l}c.u=at.map(([o,l])=>URL.createObjectURL(new Blob([new Uint8Array(b,o,l)],{type:'image/webp'})));
 const q=[18,9,27,4,31,13,22];for(let i=1;i<n;i++)if(!q.includes(i))q.push(i);for(const i of q){const im=load(c.u[i]);try{await im.decode()}catch{continue}c.f[i]=im;if(V.on)paint()}}catch(e){console.warn(e)}}
function pic(i){V.pic=i;const k=V.it.list[i];V.img=load(look(k==='board'?X.storyImg:k));V.img.onload=paint;V.z=1;V.x=V.y=0;[...$('thumbs').children].forEach((b,j)=>b.classList.toggle('on',!V.spin&&j===i));zc();paint()}
function fit(){W=view.clientWidth;H=view.clientHeight;D=Math.min(devicePixelRatio||1,3);cv.width=W*D;cv.height=H*D;const ih=$('info').offsetHeight;view.style.setProperty('--ih',(W>=860?48:ih)+'px');const top=V.spin&&V.it.p.set?(W<860?146:60):W<860?84:58;V.box=W>=860?{x:V.spin?W*.2:W*.3,y:40,w:V.spin?W*.62:W*.6,h:H-80}:V.spin?{x:14,y:top,w:W-28-(V.it.p.set?34:0),h:H-ih-top-6}:{x:0,y:0,w:W,h:H-ih+30}}
function frame(){if(!V.spin)return[V.img,V.img?.naturalWidth,V.img?.naturalHeight];const p=V.it.p,c=frames(p.id);if(p.flat)return[V.z>1.05&&ok(c.hi)?c.hi:ok(c.lo)?c.lo:c.hi,p.w,p.h];const k=((Math.round(V.a)%36)+36)%36;let im;if(k===0)im=V.z>1.05&&ok(c.hi)?c.hi:ok(c.lo)?c.lo:c.hi;else if(k===18&&ok(c.bk)&&V.z>1.05)im=c.bk;else{im=c.f[k];for(let d=1;!im&&d<19;d++)im=c.f[(k+d)%36]||c.f[(k+36-d)%36];im=im||c.lo}return[im,p.w,p.h]}
function rect(){const[im,w,h]=frame(),b=V.box;if(!w)return;const s=(V.spin?Math.min(b.w/w,b.h/h):W>=860?Math.min(b.w/w,b.h/h):Math.max(b.w/w,Math.min(b.h/h,b.w/w*1.35)))*V.z;return{im,w:w*s,h:h*s,x:b.x+b.w/2+V.x-w*s/2,y:b.y+b.h/2+V.y-h*s/2}}
function lim(){const r=rect();if(!r)return;const mx=Math.max(0,(r.w-W)/2+W*.3),my=Math.max(0,(r.h-H)/2+H*.3);if(V.z<=1.001){V.x=V.y=0}else{V.x=clamp(V.x,-mx,mx);V.y=clamp(V.y,-my,my)}}
function paint(){if(V.on&&!vr)vr=requestAnimationFrame(step)}
function step(){vr=0;if(!V.on)return;let more=false;if(V.goal!=null){const d=V.goal-V.a;if(Math.abs(d)<.3||calm){V.a=V.goal;V.goal=null}else{V.a+=d*.16+Math.sign(d)*.08}more=true}else if(V.v&&!V.dn){V.a+=V.v;V.v*=.93;if(Math.abs(V.v)<.03)V.v=0;more=true}
 if(V.zg){const k=calm?1:.22,q=V.zg;V.z+=(q.z-V.z)*k;V.x+=(q.x-V.x)*k;V.y+=(q.y-V.y)*k;if(Math.abs(q.z-V.z)<.004){V.z=q.z;V.x=q.x;V.y=q.y;V.zg=null}more=true}
 lim();const r=rect();cx.setTransform(D,0,0,D,0,0);cx.clearRect(0,0,W,H);if(r&&ok(r.im)){cx.imageSmoothingQuality='high';if(V.spin){const e=r.y+r.h,g=cx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#1a1c2447');g.addColorStop(1,'#1a1c2400');cx.save();cx.translate(r.x+r.w/2,e+6*V.z);cx.scale(r.w*.44*(V.it.p.flat?Math.max(.12,Math.abs(Math.cos(V.a*Math.PI/18))):1),13*V.z);cx.fillStyle=g;cx.beginPath();cx.arc(0,0,1,0,7);cx.fill();cx.restore();
   if(!V.it.p.pants){cx.strokeStyle='#8d8f90';cx.lineWidth=3*V.z;cx.lineCap='round';const X=r.x+r.w/2,Y=r.y+4*V.z,q=V.z*Math.max(.2,Math.abs(Math.cos(V.a*Math.PI/18)));cx.beginPath();cx.moveTo(X,Y);cx.lineTo(X,Y-9*V.z);cx.bezierCurveTo(X,Y-15*V.z,X+9*q,Y-15*V.z,X+9*q,Y-23*V.z);cx.bezierCurveTo(X+9*q,Y-34*V.z,X-8*q,Y-34*V.z,X-8*q,Y-25*V.z);cx.stroke()}}if(V.spin&&V.it.p.flat)card(cx,r.im,frames(V.id).bk,-V.a*Math.PI/18,r.x,r.y,r.w,r.h);else cx.drawImage(r.im,r.x,r.y,r.w,r.h);
  const s=V.it.lk?.s;if(s)[...$('spots').children].forEach((b,i)=>b.style.transform=`translate(${r.x+s[i][1]*r.w}px,${r.y+s[i][2]*r.h}px)`)}
 if(V.spin){const k=((Math.round(V.a)%36)+36)%36,b=k>9&&k<27,t=$('tog').children;t[0].classList.toggle('on',!b);t[1].classList.toggle('on',b)}if(more)paint()}
const zc=()=>view.classList.toggle('z',(V.zg?V.zg.z:V.z)>1.08);
function zoomAt(z,px,py,anim){z=clamp(z,1,7);const b=V.box,ox=px-(b.x+b.w/2),oy=py-(b.y+b.h/2),k=z/V.z,x=z===1?0:ox-(ox-V.x)*k,y=z===1?0:oy-(oy-V.y)*k;V.v=0;if(anim)V.zg={z,x,y};else{V.zg=null;V.z=z;V.x=x;V.y=y}$('hint').style.opacity=0;zc();paint()}
const P=new Map;let pin=null,tap=null,lt=0;
cv.onpointerdown=e=>{try{cv.setPointerCapture(e.pointerId)}catch{}P.set(e.pointerId,[e.clientX,e.clientY]);V.dn=1;V.v=0;V.goal=null;V.zg=null;if(P.size===1)tap={x:e.clientX,y:e.clientY,t:e.timeStamp};else{tap=null;pin=null}};
cv.onpointermove=e=>{const o=P.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];P.set(e.pointerId,n);if(tap&&Math.hypot(n[0]-tap.x,n[1]-tap.y)>9)tap=null;
 if(P.size>=2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pin){V.x+=m[0]-pin.m[0];V.y+=m[1]-pin.m[1];zoomAt(V.z*d/pin.d,m[0],m[1])}pin={d,m}}
 else if(V.z>1.02){V.x+=n[0]-o[0];V.y+=n[1]-o[1];paint()}else if(V.spin&&!tap){const s=-(n[0]-o[0])*36/Math.max(300,Math.min(W,620));V.a+=s;V.v=s*.7;$('hint').style.opacity=0;paint()}else if(!V.spin&&!tap)V.sw=(V.sw||0)+n[0]-o[0]};
function up(e){if(!P.delete(e.pointerId))return;pin=null;if(P.size)return;V.dn=0;if(V.z<1.06)zoomAt(1,0,0,true);if(tap&&e.type==='pointerup'&&e.timeStamp-tap.t<350){if(e.timeStamp-lt<330){V.z>1.3?zoomAt(1,0,0,true):zoomAt(2.8,e.clientX,e.clientY,true);lt=0}else lt=e.timeStamp}if(V.sw&&Math.abs(V.sw)>60&&V.z<1.06){const d=V.sw<0?1:-1;V.sw=0;V.it.list.length>1&&V.it.list[V.pic+d]?pic(V.pic+d):!V.it.board&&nxt(d)}V.sw=0;paint()}
cv.onpointerup=cv.onpointercancel=up;cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(V.z*Math.exp(-clamp(e.deltaY,-60,60)*(e.ctrlKey?.012:.005)),e.clientX,e.clientY)},{passive:false});['gesturestart','gesturechange'].forEach(t=>view.addEventListener(t,e=>e.preventDefault()));
const mid=()=>[V.box.x+V.box.w/2,V.box.y+V.box.h*.45];$('zi').onclick=()=>zoomAt((V.zg?.z||V.z)*1.7,...mid(),true);$('zo').onclick=()=>{const z=(V.zg?.z||V.z)/1.7;zoomAt(z<1.15?1:z,...mid(),true)};
$('tog').onclick=e=>{const b=e.target.closest('button');if(!b)return;const f=+b.dataset.f;V.v=0;V.goal=Math.round((V.a-f)/36)*36+f;if(V.goal===V.a)V.goal=null;paint()};
const nxt=d=>{if(V.it.lk)swap('look-'+L[(V.it.i+d+L.length)%L.length].id);else{const i=ALL.indexOf(V.it.p);swap(ALL[(i+d+ALL.length)%ALL.length].id)}};$('vp').onclick=()=>nxt(-1);$('vn').onclick=()=>nxt(1);
$('tags').onclick=$('spots').onclick=e=>{const b=e.target.closest('[data-t]');if(b)swap(b.dataset.t)};$('thumbs').onclick=e=>{const b=e.target.closest('button');if(b)V.spin?swap('look-'+b.dataset.k):pic(+b.dataset.i)};
const swap=id=>{history.replaceState({v:1},'','#'+(id.startsWith('look-')?id:'piece-'+id));show(id)};
function start(id){if(!item(id))return false;clearTimeout(ct);if(!V.on){last=document.activeElement;V.on=true;view.hidden=false;document.body.classList.add('lock');bg(true)}$('hint').style.opacity=1;show(id);$('vx').focus({preventScroll:true});return true}
const bg=o=>['main','header','footer'].forEach(s=>{const e=document.querySelector('body>'+s);if(e)e.inert=o});
function open(id){if(start(id))history[PRE?'replaceState':'pushState']({v:1},'','#'+(id.startsWith('look-')?id:'piece-'+id))}
function shut(){if(!V.on)return;V.on=false;view.hidden=true;P.clear();document.body.classList.remove('lock');bg(false);last?.focus?.({preventScroll:true})}
let ct=0;const close=()=>{if(history.state?.v&&!PRE){history.back();ct=setTimeout(()=>{if(V.on)shut()},400)}else{history.replaceState(null,'',location.pathname+location.search);shut()}};$('vx').onclick=close;
const idOf=()=>{const h=decodeURIComponent(location.hash.slice(1));return h.startsWith('piece-')?h.slice(6):h.startsWith('look-')?h:''};
addEventListener('popstate',()=>{const id=idOf();id?start(id):shut()});
addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('saved').hidden)bag(false);else if(V.on)close()}if(!V.on)return;if(e.key==='Tab'){const f=[...view.querySelectorAll('button,canvas')].filter(b=>b.offsetParent),i=f.indexOf(document.activeElement);if(e.shiftKey?i<=0:i===f.length-1){e.preventDefault();f[e.shiftKey?f.length-1:0].focus()}}if(document.activeElement===cv){if(/Arrow(Left|Right)/.test(e.key)&&V.spin){V.a+=e.key==='ArrowRight'?-1:1;paint()}if(e.key==='+'||e.key==='=')$('zi').click();if(e.key==='-')$('zo').click()}});
$('board').onclick=()=>open('board');document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>open(b.dataset.open));

/* ---------- saved pieces (this device only) ---------- */
let kept=[];const KEY='k3tel-preview-bag-v1';try{const s=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(s))kept=[...new Set(s)].filter(by)}catch{}
function save(){$('savedn').textContent=kept.length||'';const p=V.it?.p;if(p){const o=kept.includes(p.id);$('vsave').textContent=o?'Saved':'Save piece';$('vsave').classList.toggle('on',o);$('vsave').setAttribute('aria-pressed',o)}}
const flip=id=>{kept=kept.includes(id)?kept.filter(k=>k!==id):[...kept,id];try{localStorage.setItem(KEY,JSON.stringify(kept))}catch{}save()};$('vsave').onclick=()=>flip(V.it.p.id);
function list(){$('slist').innerHTML=kept.length?kept.map(id=>{const p=by(id);return`<div class="it"><img src="${p.ph?look(p.ph[0]):src(id,'00')}" alt=""><button type="button" data-v="${id}"><b>${esc(p.n)}</b>${esc(p.c)}</button><button type="button" data-r="${id}" aria-label="Remove ${esc(p.n+', '+p.c)}">Remove</button></div>`}).join(''):'<p>Nothing saved yet. Open a piece and tap “Save piece” to keep it here.</p>'}
function bag(o){$('saved').hidden=!o;document.body.classList.toggle('lock',o);bg(o);if(o){list();$('sx').focus()}else $('savedbtn').focus()}
$('savedbtn').onclick=()=>bag(true);$('sx').onclick=()=>bag(false);$('saved').onclick=e=>{if(e.target===$('saved'))return bag(false);const v=e.target.closest('[data-v]'),r=e.target.closest('[data-r]');if(v){bag(false);open(v.dataset.v)}if(r){flip(r.dataset.r);list();$('sx').focus()}};

$('year').textContent=new Date().getFullYear();rw=innerWidth;size();looks();save();wake();addEventListener('load',()=>{size();looks();wake()});
{const id=idOf();if(id)start(id)}
})();
