// Document model, vector maths and 2D drawing shared by the flat artboards, the 3D textures and every export.
export const uid=()=>Math.random().toString(36).slice(2,9);
export const clone=o=>JSON.parse(JSON.stringify(o));
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const D2R=Math.PI/180;
export const CM=.095;                       // one pattern unit in centimetres (62 cm chest on a size M tee)
export const images=new Map();              // id -> {img,w,h,blob,name,asset}
const ALLOWED=['image/png','image/jpeg','image/webp','image/gif','image/svg+xml'];

export function mk(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}

/* ---------- patterns ---------- */
const rnd=s=>()=>((s=Math.imul(s^s>>>15,1|s))^(s=s+Math.imul(s^s>>>7,61|s)^s))>>>0;
const wrapDraw=(g,n,f)=>{for(const x of[-n,0,n])for(const y of[-n,0,n]){g.save();g.translate(x,y);f(g);g.restore()}};
export const PATTERNS={
 plaid:{name:'Plaid',c:['#101c40','#e3142b','#e9ecf5'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.globalAlpha=.8;
  for(const v of[0,1]){const L=(p,w,k,a)=>{g.globalAlpha=a;g.fillStyle=k;v?g.fillRect(0,p,n,w):g.fillRect(p,0,w,n)};
   L(58,5,c[2],.55);L(68,3,c[2],.85);L(76,5,c[2],.55);L(170,4,c[1],.85);L(190,3,c[2],.7);L(208,4,c[1],.85)}g.globalAlpha=1}},
 tartan:{name:'Tartan',c:['#b3122a','#101010','#f0c419'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);for(const v of[0,1]){const L=(p,w,k,a)=>{g.globalAlpha=a;g.fillStyle=k;v?g.fillRect(0,p,n,w):g.fillRect(p,0,w,n)};L(20,52,c[1],.5);L(100,52,c[1],.5);L(84,4,c[2],.9);L(196,5,c[2],.9);L(216,12,c[1],.4)}g.globalAlpha=1}},
 gingham:{name:'Gingham',c:['#ffffff','#1c53c9'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.fillStyle=c[1];g.globalAlpha=.5;for(let i=0;i<4;i++){g.fillRect(i*64,0,32,n);g.fillRect(0,i*64,n,32)}g.globalAlpha=1}},
 stripes:{name:'Stripes',c:['#f5f3ec','#16224f'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.fillStyle=c[1];for(let i=0;i<4;i++)g.fillRect(0,i*64,n,30)}},
 pin:{name:'Pinstripe',c:['#1b1d23','#d8dbe2'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.fillStyle=c[1];for(let i=0;i<4;i++)g.fillRect(i*64+30,0,3,n)}},
 check:{name:'Checkerboard',c:['#ffffff','#111111'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.fillStyle=c[1];for(let y=0;y<4;y++)for(let x=0;x<4;x++)if((x+y)&1)g.fillRect(x*64,y*64,64,64)}},
 dots:{name:'Polka dots',c:['#d9243c','#fff3ee'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.fillStyle=c[1];for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.beginPath();g.arc(x*64+(y&1?48:16),y*64+32,12,0,7);g.fill()}}},
 hound:{name:'Houndstooth',c:['#f4f1ea','#15161a'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.fillStyle=c[1];const u=16;for(let Y=0;Y<n;Y+=u*4)for(let X=0;X<n;X+=u*4){const r=(x,y,w,h)=>g.fillRect(X+x*u,Y+y*u,w*u,h*u);r(0,0,2,2);const p=a=>{g.beginPath();a.forEach(([x,y],i)=>i?g.lineTo(X+x*u,Y+y*u):g.moveTo(X+x*u,Y+y*u));g.fill()};p([[2,0],[3,0],[2,1]]);p([[3,0],[4,0],[2,2],[2,1]]);p([[0,2],[1,2],[0,3]]);p([[1,2],[2,2],[0,4],[0,3]])}}},
 camo:{name:'Camo',c:['#8a8a63','#4c5a36','#2b2f22','#b9ad84'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);const r=rnd(77);const R=()=>r()/4294967296;for(let k=0;k<30;k++){const x=R()*n,y=R()*n,a=[...Array(9)].map(()=>[18+R()*34,12+R()*20]),t=R()*3,col=c[1+k%3];wrapDraw(g,n,q=>{q.fillStyle=col;q.translate(x,y);q.rotate(t);q.beginPath();for(let i=0;i<=9;i++){const w=i%9/9*6.283,p=a[i%9],px=Math.cos(w)*p[0],py=Math.sin(w)*p[1],w0=(i-.5)/9*6.283,m=a[(i+4)%9];i?q.quadraticCurveTo(Math.cos(w0)*(m[0]+12),Math.sin(w0)*(m[1]+8),px,py):q.moveTo(px,py)}q.fill()})}}},
 argyle:{name:'Argyle',c:['#22356f','#7f95d8','#f6d94c'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.fillStyle=c[1];for(const[X,Y]of[[64,64],[192,192]])wrapDraw(g,n,q=>{q.beginPath();q.moveTo(X,Y-64);q.lineTo(X+64,Y);q.lineTo(X,Y+64);q.lineTo(X-64,Y);q.fill()});g.strokeStyle=c[2];g.lineWidth=3;g.setLineDash([9,7]);wrapDraw(g,n,q=>{q.beginPath();q.moveTo(0,0);q.lineTo(n,n);q.moveTo(n,0);q.lineTo(0,n);q.moveTo(n/2,-n/2);q.lineTo(n*1.5,n/2);q.stroke()});g.setLineDash([])}},
 leopard:{name:'Leopard',c:['#d9a05b','#8a5526','#1d130c'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);const r=rnd(11);const R=()=>r()/4294967296;for(let y=0;y<6;y++)for(let x=0;x<6;x++){const X=x*42.6+(y&1?21:0)+R()*12,Y=y*42.6+R()*12,s=9+R()*6,t=R()*6;wrapDraw(g,n,q=>{q.translate(X,Y);q.rotate(t);q.fillStyle=c[1];q.beginPath();q.ellipse(0,0,s*.9,s*.7,0,0,7);q.fill();q.strokeStyle=c[2];q.lineWidth=6;q.lineCap='round';for(const[a,b]of[[.2,1.5],[2,3.6],[4.2,5.6]]){q.beginPath();q.ellipse(0,0,s*1.1,s*.95,0,a,b);q.stroke()}})}}},
 stars:{name:'Stars',c:['#10131f','#ffd60a'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.fillStyle=c[1];for(const[X,Y,s]of[[64,64,34],[192,192,34],[192,64,14],[64,192,14]]){g.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,q=i&1?s*.42:s;g.lineTo(X+Math.cos(a)*q,Y+Math.sin(a)*q)}g.fill()}}},
 waves:{name:'Waves',c:['#0e4d92','#eaf4ff'],f(g,n,c){g.fillStyle=c[0];g.fillRect(0,0,n,n);g.strokeStyle=c[1];g.lineWidth=7;for(let j=-1;j<9;j++){g.beginPath();for(let x=-4;x<=n+4;x+=4)g.lineTo(x,j*32+Math.sin(x/n*4*Math.PI)*13);g.stroke()}}},
 tiedye:{name:'Tie-dye',c:['#ff4f8b','#ffd23f','#3bc9db','#6b4eff'],f(g,n,c){const d=g.createImageData(n,n),C=c.map(hex);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=x/n*6.283,Y=y/n*6.283;let v=Math.sin(X+Math.sin(Y*2)*.8)+Math.sin(Y+Math.cos(X*2)*.9)+Math.sin(X*2+Y)*.6;v=((v+2.6)/5.2*4+8)%4;const i=v|0,f=v-i,a=C[i%4],b=C[(i+1)%4],o=(y*n+x)*4;for(let k=0;k<3;k++)d.data[o+k]=a[k]+(b[k]-a[k])*f;d.data[o+3]=255}g.putImageData(d,0,0)}},
};
export const hex=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255]};
export const toHex=(r,g,b)=>'#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const tiles=new Map();
export function tile(p){const k=p.p+p.c.join();let t=tiles.get(k);if(!t){t=mk(256,256);PATTERNS[p.p].f(t.getContext('2d'),256,p.c);if(tiles.size>40)tiles.delete(tiles.keys().next().value);tiles.set(k,t)}return t}
// fill = {t:'color',c} {t:'grad',c1,c2,a,k} {t:'pattern',p,c[],s,r} {t:'image',id,s,r}
export function style(ctx,f,b){
 if(!f)return'rgba(0,0,0,0)';
 if(f.t==='color')return f.c;
 if(f.t==='grad'){const cx=b.x+b.w/2,cy=b.y+b.h/2;let g;if(f.k==='radial')g=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(b.w,b.h)/2);else{const a=(f.a||0)*D2R,L=(Math.abs(Math.sin(a))*b.h+Math.abs(Math.cos(a))*b.w)/2,x=Math.cos(a)*L,y=Math.sin(a)*L;g=ctx.createLinearGradient(cx-x,cy-y,cx+x,cy+y)}g.addColorStop(0,f.c1);g.addColorStop(1,f.c2);return g}
 let src,s;if(f.t==='pattern'){src=tile(f);s=(f.s||1)*.5}else{const i=images.get(f.id);if(!i)return'#8888';src=i.img;s=(f.s||1)*220/i.w}
 const p=ctx.createPattern(src,'repeat');p.setTransform(new DOMMatrix().rotate(f.r||0).scale(s));return p}

/* ---------- paths ---------- */
// layer.subs=[{c:closed,p:[[x,y,inDx,inDy,outDx,outDy],...]}]
export function trace(ctx,subs){for(const s of subs){const p=s.p;if(!p.length)continue;ctx.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length+(s.c?1:0);i++){const a=p[i-1],b=p[i%p.length];ctx.bezierCurveTo(a[0]+a[4],a[1]+a[5],b[0]+b[2],b[1]+b[3],b[0],b[1])}if(s.c)ctx.closePath()}}
const F=n=>+n.toFixed(2);
export function toD(subs){return subs.map(s=>{const p=s.p;if(!p.length)return'';let d=`M${F(p[0][0])} ${F(p[0][1])}`;for(let i=1;i<p.length+(s.c?1:0);i++){const a=p[i-1],b=p[i%p.length];d+=`C${F(a[0]+a[4])} ${F(a[1]+a[5])} ${F(b[0]+b[2])} ${F(b[1]+b[3])} ${F(b[0])} ${F(b[1])}`}return d+(s.c?'Z':'')}).join('')}
export function bez(a,b,t){const u=1-t,A=u*u*u,B=3*u*u*t,C=3*u*t*t,D=t*t*t;return[A*a[0]+B*(a[0]+a[4])+C*(b[0]+b[2])+D*b[0],A*a[1]+B*(a[1]+a[5])+C*(b[1]+b[3])+D*b[1]]}
export function pathBounds(subs){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const q=(x,y)=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)};for(const s of subs){const p=s.p;p.forEach(a=>q(a[0],a[1]));for(let i=1;i<p.length+(s.c?1:0);i++){const a=p[i-1],b=p[i%p.length];if(a[4]||a[5]||b[2]||b[3])for(let t=.1;t<1;t+=.1)q(...bez(a,b,t))}}return x1<x0?{x:0,y:0,w:0,h:0}:{x:x0,y:y0,w:x1-x0,h:y1-y0}}
export function recenter(L){const b=pathBounds(L.subs),cx=b.x+b.w/2,cy=b.y+b.h/2;for(const s of L.subs)for(const p of s.p){p[0]-=cx;p[1]-=cy}const c=Math.cos(L.r),s=Math.sin(L.r),X=cx*L.sx,Y=cy*L.sy;L.x+=X*c-Y*s;L.y+=X*s+Y*c}
// put the anchors of a layer into panel coordinates
export function bake(L){const c=Math.cos(L.r),s=Math.sin(L.r),v=(x,y)=>{x*=L.sx;y*=L.sy;return[x*c-y*s,x*s+y*c]};return L.subs.map(S=>({c:S.c,p:S.p.map(p=>{const a=v(p[0],p[1]),i=v(p[2],p[3]),o=v(p[4],p[5]);return[a[0]+L.x,a[1]+L.y,...i,...o]})}))}
export const SHAPES={
 rect:['Rectangle',()=>poly([[-90,-60],[90,-60],[90,60],[-90,60]])],
 round:['Rounded box',()=>{const w=90,h=60,r=22,k=r*.552;return[{c:1,p:[[-w+r,-h,-k,0,0,0],[w-r,-h,0,0,k,0],[w,-h+r,0,-k,0,0],[w,h-r,0,0,0,k],[w-r,h,k,0,0,0],[-w+r,h,0,0,-k,0],[-w,h-r,0,k,0,0],[-w,-h+r,0,0,0,-k]]}]}],
 ellipse:['Ellipse',()=>circ(80)],
 ring:['Ring',()=>[...circ(80),...circ(52,1)]],
 tri:['Triangle',()=>ngon(3,86)],hex:['Hexagon',()=>ngon(6,82)],
 star:['Star',()=>star(5,88,.42)],burst:['Burst',()=>star(16,88,.72)],nova:['Sharp star',()=>star(4,100,.2)],
 heart:['Heart',()=>[{c:1,p:[[0,-28,0,-34,0,-34].map((v,i)=>i<2?v:[0,0,-14,-34,14,-34][i]),[78,-34,0,-40,0,46],[0,80,34,-34,-34,-34],[-78,-34,0,46,0,-40]]}]],
 bolt:['Bolt',()=>poly([[18,-96],[-54,14],[-8,14],[-22,96],[54,-22],[8,-22]])],
 arrow:['Arrow',()=>poly([[-90,-20],[20,-20],[20,-58],[94,0],[20,58],[20,20],[-90,20]])],
 shield:['Shield',()=>[{c:1,p:[[0,-90,0,0,0,0],[74,-64,-40,0,0,0],[74,4,0,0,0,52],[0,94,44,-22,-44,-22],[-74,4,0,52,0,0],[-74,-64,0,0,40,0]]}]],
 line:['Line',()=>[{c:0,p:[[-100,0,0,0,0,0],[100,0,0,0,0,0]]}]],
 wave:['Curve',()=>[{c:0,p:[[-110,0,0,0,40,-70],[0,0,-40,-70,40,70],[110,0,-40,70,0,0]]}]],
};
function poly(a){return[{c:1,p:a.map(([x,y])=>[x,y,0,0,0,0])}]}
function ngon(n,r){return poly([...Array(n)].map((_,i)=>{const a=i/n*2*Math.PI-Math.PI/2;return[Math.cos(a)*r,Math.sin(a)*r]}))}
function star(n,r,k){return poly([...Array(n*2)].map((_,i)=>{const a=i/n*Math.PI-Math.PI/2,q=i&1?r*k:r;return[Math.cos(a)*q,Math.sin(a)*q]}))}
function circ(r,rev){const k=r*.5523,p=[[0,-r,-k,0,k,0],[r,0,0,-k,0,k],[0,r,k,0,-k,0],[-r,0,0,k,0,-k]];if(rev)p.reverse().forEach(a=>{[a[2],a[3],a[4],a[5]]=[a[4],a[5],a[2],a[3]]});return[{c:1,p}]}

/* ---------- text ---------- */
export const FONTS=['Archivo Black','Anton','Bebas Neue','Oswald','Teko','Staatliches','Russo One','Black Ops One','Orbitron','Michroma','Syne','Space Grotesk','Playfair Display','Cinzel','UnifrakturCook','UnifrakturMaguntia','Pirata One','New Rocker','Metal Mania','Bungee','Monoton','Faster One','Rubik Mono One','Rubik Wet Paint','Permanent Marker','Rock Salt','Caveat','Pacifico','Lobster','Press Start 2P'];
const meas=mk(4,4).getContext('2d');
const fontOf=L=>`${L.italic?'italic ':''}${L.weight||400} 100px "${L.font}", sans-serif`;
export function layout(L){ // glyph positions at 100px size, centred
 meas.font=fontOf(L);const lines=String(L.text||' ').split('\n'),ls=(L.spacing||0),lh=100*(L.lh||1.05),out=[];let W=1;
 const rows=lines.map(t=>{const ch=[...t];let x=0;const g=ch.map((c,i)=>{const w=i<ch.length-1?meas.measureText(c+ch[i+1]).width-meas.measureText(ch[i+1]).width:meas.measureText(c).width,r={c,x,w};x+=w+ls;return r});const w=Math.max(1,x-ls);W=Math.max(W,w);return{g,w}});
 const H=lh*rows.length;let bb={x0:1e9,y0:1e9,x1:-1e9,y1:-1e9};const arc=(L.arc||0)/100;
 rows.forEach((r,j)=>{const ox=L.align==='left'?-W/2:L.align==='right'?W/2-r.w:-r.w/2,y=(j+.5)*lh-H/2;for(const g of r.g){let gx=ox+g.x+g.w/2,gy=y,a=0;if(Math.abs(arc)>.01){const th=arc*Math.PI*1.6,R=W/th;a=gx/R;const rr=R-gy;gx=Math.sin(a)*rr;gy=R-Math.cos(a)*rr}out.push([g.c,gx,gy,a,g.w]);const m=Math.max(g.w/2,8);for(const[u,v]of[[-m,-46],[m,-46],[m,42],[-m,42]]){const c=Math.cos(a),s=Math.sin(a),X=gx+u*c-v*s,Y=gy+u*s+v*c;bb.x0=Math.min(bb.x0,X);bb.x1=Math.max(bb.x1,X);bb.y0=Math.min(bb.y0,Y);bb.y1=Math.max(bb.y1,Y)}}});
 return{g:out,b:bb.x1<bb.x0?{x:-50,y:-50,w:100,h:100}:{x:bb.x0,y:bb.y0,w:bb.x1-bb.x0,h:bb.y1-bb.y0}}}

/* ---------- layers ---------- */
export function bounds(L){ // local, before the layer transform
 if(L.t==='image'){const i=images.get(L.img),w=i?i.w:200,h=i?i.h:200;return{x:-w/2,y:-h/2,w,h}}
 if(L.t==='text')return layout(L).b;
 return pathBounds(L.subs)}
export function newLayer(t,o){return{id:uid(),t,name:'',side:'f',x:0,y:0,r:0,sx:1,sy:1,op:1,blend:'source-over',clip:0,finish:'print',depth:.6,rep:'none',repX:20,repY:20,hidden:false,lock:false,...o}}
const tint=new Map();
export function imageOf(L){const i=images.get(L.img);if(!i)return null;if(!L.mono&&!L.key)return i.img;
 const k=[L.img,L.mono||'',L.key?L.key.c+L.key.t:''].join('|');let c=tint.get(k);if(c)return c;
 const m=Math.min(1,1600/Math.max(i.w,i.h));c=mk(i.w*m,i.h*m);const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i.img,0,0,c.width,c.height);
 try{const d=g.getImageData(0,0,c.width,c.height),a=d.data;
 if(L.key){const[r,G,b]=hex(L.key.c),t=L.key.t*4.4,W=c.width,H=c.height,near=o=>Math.hypot(a[o]-r,a[o+1]-G,a[o+2]-b);
  if(L.key.all)for(let o=0;o<a.length;o+=4){const q=near(o);if(q<t)a[o+3]=0;else if(q<t+26)a[o+3]*=(q-t)/26}
  else{const seen=new Uint8Array(W*H),st=[];for(let x=0;x<W;x++)st.push(x,x+(H-1)*W);for(let y=0;y<H;y++)st.push(y*W,y*W+W-1);
   while(st.length){const p=st.pop();if(seen[p])continue;const o=p*4,q=near(o);if(q>=t+26&&a[o+3]>10)continue;seen[p]=1;if(q<t||a[o+3]<=10){a[o+3]=0;const x=p%W;if(x)st.push(p-1);if(x<W-1)st.push(p+1);if(p>=W)st.push(p-W);if(p<W*H-W)st.push(p+W)}else a[o+3]*=(q-t)/26}}}
 if(L.mono){const[r,G,b]=hex(L.mono);let lum=0,n=0;for(let o=0;o<a.length;o+=64)if(a[o+3]>128){lum+=a[o]*.3+a[o+1]*.59+a[o+2]*.11;n++}lum=n?lum/n:0;for(let o=0;o<a.length;o+=4){a[o]=r;a[o+1]=G;a[o+2]=b}}
 g.putImageData(d,0,0)}catch(e){}
 if(tint.size>30)tint.delete(tint.keys().next().value);tint.set(k,c);return c}
function shape(ctx,L,mask){
 const b=bounds(L);ctx.lineJoin=L.join||'round';ctx.lineCap=L.cap||'round';
 const sw=(L.sw||0),k=Math.sqrt(Math.abs(L.sx*L.sy))||1;
 if(L.t==='image'){const i=imageOf(L);if(!i)return;if(mask){ctx.drawImage(i,b.x,b.y,b.w,b.h)}else ctx.drawImage(i,b.x,b.y,b.w,b.h);return}
 const fill=mask?(L.fill?'#fff':null):(L.fill&&style(ctx,L.fill,b)),str=sw>0&&L.stroke?(mask?'#fff':L.stroke):null;
 if(L.t==='text'){ctx.font=fontOf(L);ctx.textAlign='center';ctx.textBaseline='middle';const{g}=layout(L);ctx.lineWidth=sw/k;
  if(str){ctx.strokeStyle=str;for(const q of g){ctx.save();ctx.translate(q[1],q[2]);ctx.rotate(q[3]);ctx.strokeText(q[0],0,0);ctx.restore()}}
  if(fill){ctx.fillStyle=fill;for(const q of g){ctx.save();ctx.translate(q[1],q[2]);ctx.rotate(q[3]);ctx.fillText(q[0],0,0);ctx.restore()}}return}
 ctx.beginPath();trace(ctx,L.subs);if(fill){ctx.fillStyle=fill;ctx.fill('evenodd')}
 if(str){ctx.strokeStyle=str;ctx.lineWidth=sw/k;ctx.setLineDash(L.dash?[L.dash/k,L.dash*(L.gap||1)/k]:[]);ctx.stroke();ctx.setLineDash([])}}
export function reps(L,W,H){ // offsets for repeats, in panel units
 if(L.rep==='none'||!L.rep)return[[0,0]];
 const b=bounds(L),c=Math.abs(Math.cos(L.r)),s=Math.abs(Math.sin(L.r)),w=b.w*Math.abs(L.sx),h=b.h*Math.abs(L.sy),px=Math.max(12,w*c+h*s+L.repX),py=Math.max(12,w*s+h*c+L.repY),o=[];
 const nx=Math.min(40,Math.ceil(W/px)+1),ny=Math.min(40,Math.ceil(H/py)+1);
 for(let j=-ny;j<=ny;j++)for(let i=-nx;i<=nx;i++){const x=i*px+(L.rep==='brick'&&j&1?px/2:0),y=j*py+(L.rep==='drop'&&i&1?py/2:0);if(L.x+x>-px&&L.x+x<W+px&&L.y+y>-py&&L.y+y<H+py)o.push([x,y])}return o}
export function drawLayer(ctx,L,W,H,mask){for(const[dx,dy]of reps(L,W,H)){ctx.save();ctx.translate(L.x+dx,L.y+dy);ctx.rotate(L.r);ctx.scale(L.sx||.001,L.sy||.001);shape(ctx,L,mask);ctx.restore()}}
export function local(L,x,y){x-=L.x;y-=L.y;const c=Math.cos(L.r),s=Math.sin(L.r);return[(x*c+y*s)/(L.sx||.001),(-x*s+y*c)/(L.sy||.001)]}
export function world(L,x,y){x*=L.sx;y*=L.sy;const c=Math.cos(L.r),s=Math.sin(L.r);return[L.x+x*c-y*s,L.y+x*s+y*c]}
const hc=mk(2,2).getContext('2d');
export function hits(L,x,y,tol){for(const[dx,dy]of reps(L,1400,1600)){const[a,b]=local(L,x-dx,y-dy),k=Math.sqrt(Math.abs(L.sx*L.sy))||1,t=tol/k;
 if(L.t==='path'){hc.beginPath();trace(hc,L.subs);if(L.fill&&hc.isPointInPath(a,b,'evenodd'))return true;hc.lineWidth=(L.sw||0)/k+t*2;if(hc.isPointInStroke(a,b))return true}
 else{const q=bounds(L);if(a>q.x-t&&a<q.x+q.w+t&&b>q.y-t&&b<q.y+q.h+t)return true}}return false}

/* ---------- a garment's printed surface ---------- */
export class Surface{
 constructor(meta,assets,k){this.m=meta;this.a=assets;this.k=k;const W=meta.W*k,H=meta.H*k;this.s={};for(const s of'fb')this.s[s]={base:mk(W,H),tex:mk(W,H),fin:mk(meta.W*.62,meta.H*.62),hasFin:false};
  this.tmp=mk(W,H);this.mask=mk(meta.W,meta.H);this.maskKey=''}
 // alpha mask of one part, at pattern size
 maskOf(side,id){const key=side+id;if(this.maskKey===key)return this.mask;const g=this.mask.getContext('2d',{willReadFrequently:true}),p=this.a.pid[side],d=g.createImageData(this.m.W,this.m.H),u=new Uint32Array(d.data.buffer);for(let i=0;i<p.length;i++)if(p[i]===id)u[i]=0xff000000;g.putImageData(d,0,0);this.maskKey=key;return this.mask}
 part(doc,side,id){const S=this.s[side],g=S.base.getContext('2d'),t=this.tmp.getContext('2d'),W=S.base.width,H=S.base.height,{m,a,k}=this,f=doc.parts[id+side];
  t.setTransform(1,0,0,1,0,0);t.globalCompositeOperation='source-over';t.clearRect(0,0,W,H);
  if(!f&&a.photo)t.drawImage(a.photo[side],0,0,W,H);else{t.setTransform(k,0,0,k,0,0);t.fillStyle=style(t,f||{t:'color',c:doc.base||'#f1efe9'},{x:0,y:0,w:m.W,h:m.H});t.fillRect(0,0,m.W,m.H);t.setTransform(1,0,0,1,0,0)}
  t.globalCompositeOperation='destination-in';t.drawImage(this.maskOf(side,id),0,0,W,H);t.globalCompositeOperation='source-over';g.drawImage(this.tmp,0,0)}
 base(doc,side,only){const S=this.s[side],g=S.base.getContext('2d'),W=S.base.width,H=S.base.height,a=this.a;g.setTransform(1,0,0,1,0,0);
  if(!only){if(a.photo)g.drawImage(a.photo[side],0,0,W,H);else{g.fillStyle=(doc.parts['1'+side]?.t==='color'&&doc.parts['1'+side].c)||doc.base||'#f1efe9';g.fillRect(0,0,W,H)}
   for(const p of this.m.parts)if(!a.photo||doc.parts[p.id+side])this.part(doc,side,p.id)}
  else for(const id of only)this.part(doc,side,id);
  if(a.trim&&doc.art!==false&&(doc.trim||Object.keys(doc.parts).some(q=>q.endsWith(side)))){const t=this.tmp.getContext('2d');t.clearRect(0,0,W,H);if(doc.trim){t.fillStyle=doc.trim;t.fillRect(0,0,W,H)}else t.drawImage(a.photo[side],0,0,W,H);t.globalCompositeOperation='destination-in';t.drawImage(a.trim[side],0,0,W,H);t.globalCompositeOperation='source-over';g.drawImage(this.tmp,0,0)}}
 layer(g,L,k,side,mask){const{W,H}=this.m;if(L.clip){const t=this.tmp.getContext('2d'),w=g.canvas.width,h=g.canvas.height;t.setTransform(1,0,0,1,0,0);t.clearRect(0,0,this.tmp.width,this.tmp.height);t.setTransform(k,0,0,k,0,0);drawLayer(t,L,W,H,mask);t.setTransform(1,0,0,1,0,0);t.globalCompositeOperation='destination-in';t.drawImage(this.maskOf(side,L.clip),0,0,w,h);t.globalCompositeOperation='source-over';g.setTransform(1,0,0,1,0,0);g.drawImage(this.tmp,0,0,w,h,0,0,w,h)}
  else{g.setTransform(k,0,0,k,0,0);drawLayer(g,L,W,H,mask)}}
 compose(doc,side,art){const S=this.s[side],g=(art||S.tex).getContext('2d'),k=art?art.width/this.m.W:this.k;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';if(art)g.clearRect(0,0,art.width,art.height);else g.drawImage(S.base,0,0);
  for(const L of doc.layers)if(L.side===side&&!L.hidden&&L.finish!=='emboss'){g.globalAlpha=L.op;g.globalCompositeOperation=L.blend;this.layer(g,L,k,side)}
  g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over'}
 // red = height, green = metal, blue = thread
 finish(doc,side){const S=this.s[side],c=S.fin,g=c.getContext('2d'),k=c.width/this.m.W,on=doc.layers.filter(L=>L.side===side&&!L.hidden&&L.finish!=='print');const had=S.hasFin;S.hasFin=on.length>0;if(!on.length&&!had)return false;
  g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);const o=mk(c.width,c.height),q=o.getContext('2d'),sm=mk(c.width/6,c.height/6),z=sm.getContext('2d');
  for(const L of on){q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='source-over';q.clearRect(0,0,o.width,o.height);this.layer(q,L,k,side,1);q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='source-in';
   const h=Math.round(255*clamp(L.depth,0,1));q.fillStyle={puff:`rgb(${h},0,0)`,emboss:`rgb(${h},0,0)`,thread:`rgb(${Math.round(h*.45)},0,255)`,foil:`rgb(20,255,0)`}[L.finish]||'#200';q.fillRect(0,0,o.width,o.height);
   g.globalCompositeOperation='source-over';g.drawImage(o,0,0);
   if(L.finish==='puff'||L.finish==='emboss'){z.globalCompositeOperation='source-over';z.fillStyle='#000';z.fillRect(0,0,sm.width,sm.height);z.imageSmoothingQuality='high';z.drawImage(o,0,0,sm.width,sm.height);q.globalCompositeOperation='source-atop';q.imageSmoothingQuality='high';q.drawImage(sm,0,0,o.width,o.height);g.drawImage(o,0,0)}}
  g.globalCompositeOperation='source-over';return true}
}

/* ---------- SVG export ---------- */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function toSVG(doc,meta,side){let defs='',body='',n=0;const paint=(f,b)=>{if(!f)return'none';if(f.t==='color')return f.c;const id='p'+n++;if(f.t==='grad'){const a=(f.a||0)*D2R,x=Math.cos(a)/2,y=Math.sin(a)/2;defs+=f.k==='radial'?`<radialGradient id="${id}"><stop offset="0" stop-color="${f.c1}"/><stop offset="1" stop-color="${f.c2}"/></radialGradient>`:`<linearGradient id="${id}" x1="${F(.5-x)}" y1="${F(.5-y)}" x2="${F(.5+x)}" y2="${F(.5+y)}"><stop offset="0" stop-color="${f.c1}"/><stop offset="1" stop-color="${f.c2}"/></linearGradient>`}
  else{let src='',w=256,h=256,s;if(f.t==='pattern'){src=tile(f).toDataURL();s=(f.s||1)*.5}else{const i=images.get(f.id);if(!i)return'none';w=i.w;h=i.h;src=imgURL(i.img,w,h);s=(f.s||1)*220/w}defs+=`<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="rotate(${f.r||0}) scale(${F(s)})"><image href="${src}" width="${w}" height="${h}"/></pattern>`}return`url(#${id})`};
 for(const L of doc.layers){if(L.side!==side||L.hidden)continue;const b=bounds(L),k=Math.sqrt(Math.abs(L.sx*L.sy))||1,st=L.sw>0&&L.stroke?` stroke="${L.stroke}" stroke-width="${F(L.sw/k)}" stroke-linejoin="${L.join||'round'}" stroke-linecap="${L.cap||'round'}"${L.dash?` stroke-dasharray="${F(L.dash/k)} ${F(L.dash*(L.gap||1)/k)}"`:''}`:'';let e='';
  if(L.t==='path')e=`<path d="${toD(L.subs)}" fill="${paint(L.fill,b)}" fill-rule="evenodd"${st}/>`;
  else if(L.t==='text'){const f=paint(L.fill,b);e=`<g font-family="${esc(L.font)}" font-size="100" font-weight="${L.weight||400}"${L.italic?' font-style="italic"':''} text-anchor="middle" dominant-baseline="central" fill="${f}" paint-order="stroke"${st}>`+layout(L).g.map(q=>q[0].trim()?`<text transform="translate(${F(q[1])} ${F(q[2])}) rotate(${F(q[3]/D2R)})">${esc(q[0])}</text>`:'').join('')+'</g>'}
  else{const i=imageOf(L);if(i)e=`<image x="${F(b.x)}" y="${F(b.y)}" width="${F(b.w)}" height="${F(b.h)}" href="${imgURL(i,b.w,b.h)}"/>`}
  const id='l'+n++;defs+=`<g id="${id}">${e}</g>`;body+=`<g id="${esc(L.name||L.t)}-${n}" opacity="${L.op}"${L.blend!=='source-over'?` style="mix-blend-mode:${L.blend}"`:''}>`+reps(L,meta.W,meta.H).map(([x,y])=>`<use href="#${id}" transform="translate(${F(L.x+x)} ${F(L.y+y)}) rotate(${F(L.r/D2R)}) scale(${F(L.sx)} ${F(L.sy)})"/>`).join('')+'</g>'}
 return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${meta.W} ${meta.H}" width="${F(meta.W*CM)}cm" height="${F(meta.H*CM)}cm"><defs>${defs}<clipPath id="cut"><path d="${meta.outs[side==='f'?0:1]}"/></clipPath></defs><g clip-path="url(#cut)">${body}</g></svg>`}
function imgURL(i,w,h){const m=Math.min(1,2000/Math.max(w,h)),c=mk(w*m,h*m);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/png')}

/* ---------- image intake ---------- */
export async function addImage(blob,name,id=uid(),asset){
 if(!ALLOWED.includes(blob.type))throw Error('Use a PNG, JPG, WebP, GIF or SVG file.');
 const url=await new Promise((r,j)=>{const f=new FileReader;f.onload=()=>r(f.result);f.onerror=()=>j(Error('That file could not be read.'));f.readAsDataURL(blob)});
 const im=new Image;im.src=url;await im.decode().catch(()=>{throw Error('That image could not be opened.')});
 let w=im.naturalWidth||600,h=im.naturalHeight||600;const svg=blob.type==='image/svg+xml',m=svg?Math.max(1,1600/Math.max(w,h)):Math.min(1,2600/Math.max(w,h));
 const c=mk(w*m,h*m);c.getContext('2d').drawImage(im,0,0,c.width,c.height);const o={img:c,w:c.width,h:c.height,blob,name:name||'Image',asset};images.set(id,o);return id}
