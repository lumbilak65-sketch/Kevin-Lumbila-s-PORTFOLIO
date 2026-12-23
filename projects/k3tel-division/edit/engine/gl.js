// 3D stage: garments, fabrics, lint, lighting, picking and renders.
import * as THREE from './three.js';
import {OrbitControls} from './OrbitControls.js';
import {Surface,mk,hex,tile,clamp} from './core.js';
export {THREE};

/* weave: tile in the thread atlas, sc: threads per unit, ro: roughness, bu: thread depth, sh: thread shading, sn: sheen, co: coating, fz: fuzz, me: metal */
export const FABRICS={
 orig:{name:'As designed',w:-1},
 cotton:{name:'Cotton jersey',w:2,sc:4.4,ro:.88,bu:.34,sh:.22,sn:.25,co:0,fz:.12,me:0},
 heavy:{name:'Heavy cotton',w:0,sc:3.2,ro:.92,bu:.5,sh:.3,sn:.2,co:0,fz:.16,me:0},
 fleece:{name:'Fleece',w:4,sc:1.5,ro:1,bu:.85,sh:.34,sn:.5,co:0,fz:.65,me:0},
 denim:{name:'Denim',w:1,sc:3,ro:.9,bu:.75,sh:.6,sn:.1,co:0,fz:.08,me:0},
 canvas:{name:'Canvas',w:10,sc:2.4,ro:.94,bu:.8,sh:.42,sn:.08,co:0,fz:.05,me:0},
 nylon:{name:'Nylon shell',w:0,sc:4.6,ro:.46,bu:.14,sh:.08,sn:.3,co:.15,fz:0,me:0},
 ripstop:{name:'Ripstop',w:6,sc:1.7,ro:.5,bu:.5,sh:.18,sn:.25,co:.12,fz:0,me:0},
 satin:{name:'Satin',w:9,sc:3,ro:.4,bu:.1,sh:.06,sn:.7,co:.06,fz:0,me:.12},
 leather:{name:'Leather',w:5,sc:1.15,ro:.46,bu:.95,sh:.22,sn:0,co:.4,fz:0,me:0},
 velvet:{name:'Velvet',w:4,sc:3.4,ro:.95,bu:.3,sh:.16,sn:1,co:0,fz:.95,me:0},
 knit:{name:'Chunky knit',w:7,sc:1.05,ro:.96,bu:1.3,sh:.62,sn:.25,co:0,fz:.35,me:0},
 rib:{name:'Rib knit',w:3,sc:1.7,ro:.94,bu:1.05,sh:.5,sn:.2,co:0,fz:.2,me:0},
 cord:{name:'Corduroy',w:3,sc:.95,ro:.95,bu:1.2,sh:.55,sn:.6,co:0,fz:.4,me:0},
 mesh:{name:'Sports mesh',w:8,sc:1.7,ro:.66,bu:.8,sh:.85,sn:.15,co:0,fz:0,me:0},
 lame:{name:'Metallic',w:0,sc:3.4,ro:.26,bu:.4,sh:.12,sn:0,co:.3,fz:0,me:.85},
};
function atlas(){const n=128,N=11,d=new Uint8Array(n*n*4*N);const P=2*Math.PI;let seed=5;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const cells=[...Array(60)].map(()=>[R()*n,R()*n]),noise=(f=>{const g=[...Array(f*f)].map(R);return(x,y)=>{const X=x/n*f,Y=y/n*f,i=X|0,j=Y|0,u=X-i,v=Y-j,s=t=>t*t*(3-2*t),q=(a,b)=>g[(b%f)*f+a%f],A=q(i,j)+(q(i+1,j)-q(i,j))*s(u),B=q(i,j+1)+(q(i+1,j+1)-q(i,j+1))*s(u);return A+(B-A)*s(v)}});
 const n1=noise(16),n2=noise(40),n3=noise(64),hair=mk(n,n),hg=hair.getContext('2d');hg.fillStyle='#000';hg.fillRect(0,0,n,n);for(let i=0;i<900;i++){const x=R()*n,y=R()*n,a=R()*P,l=5+R()*9;hg.strokeStyle=`rgba(255,255,255,${.12+R()*.4})`;hg.lineWidth=.6+R()*.9;for(const X of[-n,0,n])for(const Y of[-n,0,n]){hg.beginPath();hg.moveTo(x+X,y+Y);hg.quadraticCurveTo(x+X+Math.cos(a)*l,y+Y+Math.sin(a)*l,x+X+Math.cos(a+1)*l*1.4,y+Y+Math.sin(a+1)*l*1.4);hg.stroke()}}
 const hd=hg.getImageData(0,0,n,n).data;
 const weave=(x,y,q,f)=>{const cx=Math.floor(x/q),cy=Math.floor(y/q),u=(x%q+.5)/q*2-1,v=(y%q+.5)/q*2-1;return f(cx,cy)?Math.sqrt(1-u*u*.9)*(1-.35*v*v):Math.sqrt(1-v*v*.9)*(1-.35*u*u)*.88};
 const vknit=(x,y,w,h)=>{const u=(x/w%1+1)%1,s=u<.5?1:-1,c=Math.abs((u*2)%1-.5)*2,t=((y+s*(u%.5)*w*1.1)/h%1+1)%1;return Math.sqrt(Math.max(0,1-c*c))*(.45+.55*Math.sin(t*Math.PI))};
 const H=[(x,y)=>weave(x,y,8,(a,b)=>(a+b)&1),(x,y)=>weave(x,y,8,(a,b)=>(a+b)%4<3&&(a+b)%4>0||0),(x,y)=>vknit(x,y,16,12.8),(x,y)=>Math.pow(Math.abs(Math.sin(x/n*Math.PI*4)),.6)*(.86+.14*Math.sin(y/n*P*16)),(x,y)=>hd[((y|0)*n+(x|0))*4]/255*.8+n3(x,y)*.2,
  (x,y)=>{let a=1e9,b=1e9;for(const c of cells){let X=Math.abs(c[0]-x),Y=Math.abs(c[1]-y);X=Math.min(X,n-X);Y=Math.min(Y,n-Y);const q=Math.hypot(X,Y);if(q<a){b=a;a=q}else if(q<b)b=q}return Math.min(1,(b-a)/5)**.6*.85+n2(x,y)*.15},
  (x,y)=>weave(x,y,4,(a,b)=>(a+b)&1)*.35+((x%64<6||y%64<6)?.65:.2),(x,y)=>vknit(x,y,32,25.6),(x,y)=>{const Y=Math.floor(y/16),X=(x+(Y&1?8:0))%16-8,q=y%16-8;return Math.min(1,Math.max(0,Math.hypot(X,q)-4)/3)},(x,y)=>.6+.25*n1(x*4%n,y)+.15*Math.sin(x/n*P*32),(x,y)=>weave(x,y,16,(a,b)=>(a+b)&1)*.8+weave(x,y,4,(a,b)=>(a+b)&1)*.2];
 for(let k=0;k<N;k++){const h=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++)h[y*n+x]=H[k](x,y);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const g=(a,b)=>h[((b+n)%n)*n+(a+n)%n],o=((k*n+y)*n+x)*4;d[o]=clamp(128+(g(x-1,y)-g(x+1,y))*90,0,255);d[o+1]=clamp(128+(g(x,y+1)-g(x,y-1))*90,0,255);d[o+2]=clamp(h[y*n+x]*255,0,255);d[o+3]=255}}
 const t=new THREE.DataArrayTexture(d,n,n,N);t.format=THREE.RGBAFormat;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}

const img=src=>new Promise((r,j)=>{const i=new Image;i.onload=()=>r(i);i.onerror=()=>j(Error('Could not load '+src));i.src=src});
const px=(i,w,h)=>{const c=mk(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0,w,h);return g.getImageData(0,0,w,h).data};

export class Stage{
 constructor(canvas){this.canvas=canvas;const R=this.R=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  this.small=Math.min(screen.width,screen.height)<700;R.setPixelRatio(Math.min(devicePixelRatio,2));R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1.08;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;
  const S=this.S=new THREE.Scene();this.cam=new THREE.PerspectiveCamera(26,1,.05,80);this.aniso=Math.min(this.small?8:16,R.capabilities.getMaxAnisotropy());
  const e=new THREE.Scene(),box=(w,h,x,y,z,k,col=0xffffff)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(col).multiplyScalar(k),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)};
  e.add(new THREE.Mesh(new THREE.SphereGeometry(20,24,16),new THREE.MeshBasicMaterial({color:new THREE.Color(.42,.42,.43),side:1})));box(6,8,-8,5,6,6);box(3,9,9,2,3,4.5,0xf2f6ff);box(9,3,0,10,0,6);box(3,8,-8,2,-7,5);box(3,8,8,3,-7,5);box(14,14,0,-9,0,.35);
  const p=new THREE.PMREMGenerator(R);S.environment=p.fromScene(e,.03).texture;S.environmentIntensity=.72;p.dispose();
  const key=this.key=new THREE.DirectionalLight(0xfffaf2,1.9);key.position.set(-2.6,3.6,3.6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:1,far:12});key.shadow.bias=-.0006;key.shadow.normalBias=.012;key.shadow.radius=5;
  this.rig=new THREE.Group();this.rig.add(key,key.target);const rim=this.rim=new THREE.DirectionalLight(0xffffff,.7);rim.position.set(3,2,-3);this.rig.add(rim);S.add(this.rig);
  const c=mk(256,256),g=c.getContext('2d'),r=g.createRadialGradient(128,128,8,128,128,128);for(const[a,b]of[[0,.5],[.35,.26],[.7,.07],[1,0]])r.addColorStop(a,`rgba(20,22,34,${b})`);g.fillStyle=r;g.fillRect(0,0,256,256);
  const f=this.floor=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,toneMapped:false}));f.rotation.x=-Math.PI/2;f.scale.set(3.6,1.9,1);S.add(f);
  this.weave=atlas();this.bg('#d9d8d4');
  const O=this.O=new OrbitControls(this.cam,canvas);Object.assign(O,{enableDamping:true,dampingFactor:.09,rotateSpeed:.75,zoomSpeed:1.1,minDistance:.35,maxDistance:34,zoomToCursor:true,autoRotateSpeed:1.1,minPolarAngle:.3,maxPolarAngle:2.3});O.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN};
  O.addEventListener('change',()=>{this.dirty=true;this.onmove?.()});this.models=[];this.ray=new THREE.Raycaster();this.cache=new Map();this.dirty=true;this.tw=null;this.was=0}
 bg(c){this.back=c;this.S.background=c?new THREE.Color(c):null;this.dirty=true}
 size(w,h){if(w<2||h<2)return;this.w=w;this.h=h;this.R.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();if(this.home&&this.models[0]){const f=this.fit();this.cam.position.sub(this.O.target).multiplyScalar(f/this.home).add(this.O.target);this.home=f}this.dirty=true}
 box(){let t=-9,b=9,w=.6;for(const m of this.models){t=Math.max(t,m.K.position.y+m.top);b=Math.min(b,m.K.position.y+m.bot);w=Math.max(w,m.meta.hw)}return{t,b,w,mid:(t+b)/2,hh:(t-b)/2}}
 fit(){const k=Math.tan(this.cam.fov*Math.PI/360),b=this.box();return Math.max((b.hh*1.13+.05)/k,(b.w*1.1)/(k*this.cam.aspect))+.35}
 place(t,a,p,d){this.O.target.copy(t);this.cam.position.setFromSphericalCoords(d,Math.PI/2-p,a).add(t);this.dirty=true}
 reset(){const b=this.box();this.home=this.fit();this.place(new THREE.Vector3(0,b.mid,0),-.35,.04,this.home);this.O.update()}
 go(a,p=.03,at,zoom=1){const b=this.box(),s=new THREE.Spherical().setFromVector3(this.cam.position.clone().sub(this.O.target));let da=(a-s.theta)%(2*Math.PI);if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;this.home=this.fit();this.O.autoRotate=false;
  this.tw={k:0,t0:this.O.target.clone(),t1:at||new THREE.Vector3(0,b.mid,0),a0:s.theta,da,p0:Math.PI/2-s.phi,p1:p,d0:s.radius,d1:this.home*zoom};this.dirty=true}
 tick(n){const dt=Math.min(.05,(n-this.was)/1000);this.was=n;const T=this.tw;if(T){T.k=Math.min(1,T.k+dt/.7);const k=T.k<.5?4*T.k**3:1-((2-2*T.k)**3)/2,l=(a,b)=>a+(b-a)*k;this.place(T.t0.clone().lerp(T.t1,k),T.a0+T.da*k,l(T.p0,T.p1),l(T.d0,T.d1));this.onmove?.();if(T.k===1)this.tw=null}
  this.O.update(dt);if(this.dirty){this.dirty=false;this.draw()}}
 draw(){const q=this.cam.position.clone().sub(this.O.target),y=Math.atan2(q.x,q.z)*.92;if(Math.abs(y-(this.ly??9))>.004||this.shadow){this.ly=y;this.shadow=false;this.rig.rotation.y=y;this.R.shadowMap.needsUpdate=true}this.R.render(this.S,this.cam)}
 async load(meta){if(this.cache.has(meta.id))return this.cache.get(meta.id);
  const ph=meta.photo,get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u+' '+r.status);return r.json()});const[M,D]=await Promise.all([get('../../k3tel-atelier/shape-'+meta.mesh+'.json'),get('../../k3tel-atelier/art-'+(meta.art||meta.id)+'.json')]);
  const[nf,nb,pf,pb,F,B,L]=await Promise.all([img(D.fn),img(D.bn),img(D.fp),img(D.bp),ph&&img(D.f),ph&&img(D.b),ph&&img(D.l)]);
  const pid={};for(const[s,i]of[['f',pf],['b',pb]]){const d=px(i,meta.W,meta.H),o=new Uint8Array(meta.W*meta.H);for(let k=0;k<o.length;k++)o[k]=Math.round(d[k*4]/10);pid[s]=o}
  const A={M,n:{f:nf,b:nb},pid};if(ph){A.photo={f:F,b:B};A.lining=L;A.trim={};for(const[s,i]of[['f',nf],['b',nb]]){const c=mk(meta.W,meta.H),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0,c.width,c.height);const d=g.getImageData(0,0,c.width,c.height),a=d.data;for(let k=0;k<a.length;k+=4){a[k+3]=clamp((a[k+2]-140)*4,0,255);a[k]=a[k+1]=a[k+2]=0}g.putImageData(d,0,0);A.trim[s]=c}}
  if(this.cache.size>=(this.small?3:7))this.cache.delete(this.cache.keys().next().value);this.cache.set(meta.id,A);return A}
 add(meta,A,doc){const m=new Model(this,meta,A,doc);this.models.push(m);this.S.add(m.K);this.arrange();return m}
 clear(){for(const m of this.models){this.S.remove(m.K);m.dispose()}this.models=[];this.dirty=true}
 arrange(){const[a,b]=this.models;if(!a)return;a.K.position.set(0,0,0);a.K.scale.set(1,1,1);if(b){const top=a.meta.bottom?b:a,bot=a.meta.bottom?a:b;top.K.position.y=0;bot.K.scale.set(.93,1,.8);const over=top.meta.mesh==='j1'?.32:.42;bot.K.position.set(0,top.bot+over-bot.top,-.01)}
  const x=this.box();this.floor.position.y=x.b-.14;const e=Math.max(2,x.hh+.6);Object.assign(this.key.shadow.camera,{left:-e,right:e,top:e+x.mid,bottom:-e+x.mid});this.key.shadow.camera.updateProjectionMatrix();this.shadow=true;this.dirty=true}
 pick(x,y){const m=this.models[0];if(!m)return null;this.ray.setFromCamera(new THREE.Vector2(x/this.w*2-1,1-y/this.h*2),this.cam);this.ray.firstHitOnly=true;const h=this.ray.intersectObjects([m.f,m.b,...(m.inn||[])],false);if(!h.length)return null;const q=h[0];if(q.object!==m.f&&q.object!==m.b)return null;return{s:q.object===m.f?'f':'b',x:q.uv.x*m.meta.W,y:q.uv.y*m.meta.H,p:q.point}}
 project(v){const q=v.clone().project(this.cam);return[(q.x+1)/2*this.w,(1-q.y)/2*this.h]}
 async shot(w,h,{angle,pitch=.03,back=null,zoom=1}={}){const s={w:this.w,h:this.h,b:this.S.background,p:this.cam.position.clone(),t:this.O.target.clone(),a:this.cam.aspect,pr:this.R.getPixelRatio(),home:this.home};
  this.R.setPixelRatio(1);this.R.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.S.background=back?new THREE.Color(back):null;const f=this.floor.visible;this.floor.visible=!!back;
  if(angle!=null){const b=this.box();this.place(new THREE.Vector3(0,b.mid,0),angle,pitch,this.fit()*zoom);this.cam.lookAt(this.O.target)}this.cam.updateMatrixWorld();this.shadow=true;this.draw();
  const c=mk(w,h);c.getContext('2d').drawImage(this.canvas,0,0);
  this.floor.visible=f;this.S.background=s.b;this.R.setPixelRatio(s.pr);this.R.setSize(s.w,s.h,false);this.cam.aspect=s.a;this.cam.updateProjectionMatrix();this.cam.position.copy(s.p);this.O.target.copy(s.t);this.cam.lookAt(s.t);this.home=s.home;this.shadow=true;this.draw();return c}
}

const VS=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 occ;varying vec2 vOcc;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOcc=occ;')};
class Model{
 constructor(st,meta,A,doc){this.st=st;this.meta=meta;this.A=A;this.doc=doc;this.top=meta.top;this.bot=meta.bot;this.sf=new Surface(meta,A,st.small?1.5:2);this.dirt={f:3,b:3};
  const K=this.K=new THREE.Group(),M=A.M,bin=atob(M.b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
  const geo=p=>{let o=p.o;const g=new THREE.BufferGeometry(),pad=n=>n+(-n&3);g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(new Int16Array(u8.buffer,o,p.v*3),v=>v/32767*2),3));o=pad(o+p.v*6);g.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(new Uint16Array(u8.buffer,o,p.v*2),v=>v/65535),2));o=pad(o+p.v*4);g.setIndex(new THREE.BufferAttribute(new Uint32Array(u8.buffer,o,p.i),1));o+=p.i*4;g.setAttribute('normal',new THREE.BufferAttribute(Float32Array.from(new Int8Array(u8.buffer,o,p.v*3),v=>v/127),3));o=pad(o+p.v*3);g.setAttribute('occ',new THREE.BufferAttribute(new Uint8Array(u8.buffer,o,p.v*2),2,true));return g};
  const[F,B,P]=M.parts.map(geo);{const a=B.attributes.uv.array;for(let i=0;i<a.length;i+=2)a[i]=1-a[i]}
  this.F=F;this.B=B;const tx=(c,srgb,mip=true)=>{const t=new THREE.CanvasTexture(c);t.flipY=false;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=st.aniso;t.generateMipmaps=mip;t.minFilter=mip?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;return t};
  this.t={};for(const s of'fb'){const n=new THREE.Texture(A.n[s]);n.flipY=false;n.anisotropy=st.aniso;n.needsUpdate=true;const p=new THREE.DataTexture(A.pid[s],meta.W,meta.H,THREE.RedFormat);p.unpackAlignment=1;p.minFilter=p.magFilter=THREE.NearestFilter;p.needsUpdate=true;this.t[s]={map:tx(this.sf.s[s].tex,1),fin:tx(this.sf.s[s].fin),n,p}}
  this.u={fa:{value:[...Array(12)].map(()=>new THREE.Vector4)},fb:{value:[...Array(12)].map(()=>new THREE.Vector4)},lintU:{value:new THREE.Vector4},weave:{value:st.weave},asp:{value:new THREE.Vector2(meta.W/50,meta.H/50)},hasFin:{value:0},hi:{value:0},hiOn:{value:0}};
  const add=(g,m,c=true)=>{const o=new THREE.Mesh(g,m);o.castShadow=c;o.receiveShadow=true;K.add(o);return o};
  const mf=this.cloth('f'),mb=this.cloth('b');this.f=add(F,mf);this.b=add(B,mb);if(P&&P.index.count&&!meta.core)this.p=add(P,mf);
  this.lc=mk(meta.photo?meta.W:512,meta.photo?meta.H:512);this.lt=tx(this.lc,1);this.lt.wrapS=this.lt.wrapT=THREE.RepeatWrapping;this.lb=this.lt.clone();this.inn=[add(F,this.inner(this.lt),false),add(B,this.inner(this.lb),false)];
  if(M.cords.length&&!meta.core){const ym=this.ym=new THREE.MeshPhysicalMaterial({color:0xf2c500,roughness:.5,sheen:.4,sheenColor:0x554400}),V=(x,y,z)=>new THREE.Vector3(x,y,z);for(let k=0;k<M.cords.length;k+=2){const a=V(...M.cords[k]),b=V(...M.cords[k+1]),c=a.clone().add(b).multiplyScalar(.5),y=c.y,w=.03;a.y+=.05;b.y+=.05;const tube=q=>add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q),40,.0062,10),ym);
   tube([a,V(c.x-w*.8,y-.01,c.z),V(c.x-w,y-.05,c.z),V(c.x-w*.5,y-.095,c.z+.004),V(c.x-.005,y-.118,c.z)]);tube([b,V(c.x+w*.8,y-.01,c.z),V(c.x+w,y-.05,c.z),V(c.x+w*.5,y-.095,c.z-.004),V(c.x+.005,y-.118,c.z)]);const t=add(new THREE.CapsuleGeometry(.0155,.02,8,18),ym);t.position.set(c.x,y-.126,c.z);t.scale.z=.8;const e=add(new THREE.CapsuleGeometry(.008,.022,6,12),ym);e.position.set(c.x+.002,y-.158,c.z)}}
  this.fibres();this.material();this.lining()}
 cloth(s){const u=this.u,t=this.t[s],m=new THREE.MeshPhysicalMaterial({map:t.map,normalMap:t.n,roughness:1,metalness:1,sheen:1,sheenRoughness:.5,sheenColor:new THREE.Color(1,1,1),clearcoat:1,clearcoatRoughness:.32,shadowSide:THREE.DoubleSide});
  m.onBeforeCompile=q=>{Object.assign(q.uniforms,u,{fin:{value:t.fin},pidT:{value:t.p}});VS(q);
   q.fragmentShader=q.fragmentShader.replace('#include <common>',`#include <common>
   precision highp sampler2DArray;uniform sampler2DArray weave;uniform sampler2D fin,pidT;uniform vec4 fa[12],fb[12],lintU;uniform vec2 asp;uniform float hasFin,hi,hiOn;varying vec2 vOcc;
   float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
   int id=int(texture2D(pidT,vMapUv).r*255.+.5);if(id<0||id>11)id=0;vec4 A4=fa[id],B4=fb[id];
   float kind=texture2D(normalMap,vNormalMapUv).b,trim=smoothstep(.65,.9,kind),plaid=smoothstep(.12,.42,kind)*(1.-trim);
   bool og=A4.x<0.;float lay=og?0.:A4.x,sc=og?mix(3.4,2.2,plaid)*1.0:A4.y;
   vec3 wv=texture(weave,vec3(vMapUv*asp*sc,lay)).rgb;
   float bu=og?mix(.22,.42,plaid)*(1.-.5*trim):A4.w*(1.-.5*trim),sh=og?mix(.55,1.,plaid)*(1.-.5*trim)*.32:B4.y,ro=og?mix(mix(.50,.80,plaid),.42,trim):A4.z,sn=og?.3:B4.x,co=og?0.:floor(B4.z)/100.,me=og?0.:fract(B4.z)/.99,fz=og?0.:B4.w;
   vec3 fi=vec3(0.);vec2 fg=vec2(0.);
   if(hasFin>.5){vec2 e=1.4/vec2(textureSize(fin,0));fi=texture2D(fin,vMapUv).rgb;fg=vec2(texture2D(fin,vMapUv+vec2(e.x,0.)).r-texture2D(fin,vMapUv-vec2(e.x,0.)).r,texture2D(fin,vMapUv+vec2(0.,e.y)).r-texture2D(fin,vMapUv-vec2(0.,e.y)).r);}
   float ink=clamp(max(fi.g,max(fi.b,fi.r*1.3)),0.,1.);bu*=1.-.8*ink;sh*=1.-.85*ink;
   diffuseColor.rgb*=1.-sh*.62+sh*wv.b;
   float th=fi.b*(.5+.5*sin((vMapUv.x*asp.x+vMapUv.y*asp.y)*44.));diffuseColor.rgb*=1.-fi.b*.34+th*.42;ro=mix(ro,.24,fi.g);me=mix(me,.95,fi.g);ro=mix(ro,.5,fi.b);
   if(hiOn>.01&&id==int(hi+.5)){float d=fract((gl_FragCoord.x+gl_FragCoord.y)/14.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.8,.05),hiOn*(.28+.3*step(.5,d)));}`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(ro+(1.-wv.b)*.1*(1.-ink),.12,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=me;')
   .replace('#include <normal_fragment_maps>',`vec3 mapN=vec3(texture2D(normalMap,vNormalMapUv).rg*2.-1.,0.);mapN.xy*=1.25;mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));mapN.xy+=(wv.rg*2.-1.)*bu;
   mapN.xy+=vec2(-fg.x,fg.y)*2.6;mapN.xy+=fi.b*.35*vec2(cos((vMapUv.x*asp.x+vMapUv.y*asp.y)*44.));normal=normalize(tbn*normalize(mapN));`)
   .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
   material.sheenColor=mix(vec3(.16,.18,.26),diffuseColor.rgb*.8+.05,.5)*sn*(1.-ink);material.clearcoat=co*(1.-fi.b);`)
   .replace('#include <opaque_fragment>',`{float nv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);float halo=pow(1.-nv,2.2)*fz;outgoingLight+=(diffuseColor.rgb*.8+.06)*halo*(.55+.45*wv.b)*vOcc.x;}
   #include <opaque_fragment>`)
   .replace('#include <aomap_fragment>','float ao=pow(vOcc.x,.85);reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directDiffuse*=mix(.55,1.,ao);')};
  return m}
 inner(map){const u=this.u,m=new THREE.MeshPhysicalMaterial({map,roughness:.5,side:THREE.BackSide,sheen:.3,sheenColor:new THREE.Color(.1,.13,.25)});m.onBeforeCompile=q=>{q.uniforms.weave=u.weave;VS(q);q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray weave;varying vec2 vOcc;').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=1.25*(.84+.25*texture(weave,vec3(vMapUv*vec2(89.,82.),0.)).b);').replace('#include <aomap_fragment>','float ao=clamp(vOcc.y*1.7+.10,0.,1.);reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao;reflectedLight.directDiffuse*=mix(.4,1.,ao);')};return m}
 // lint lies on the surface, fuzz stands up from it
 fibres(){const P=[],N=[],U=[],Q=[];const tri=(g,s)=>{const p=g.attributes.position.array,n=g.attributes.normal.array,u=g.attributes.uv.array,i=g.index.array,o=g.attributes.occ.array;const T=i.length/3;return{p,n,u,i,o,T}};let seed=9;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;const G=[tri(this.F),tri(this.B)];this.gt=G;
  const build=(count,lint)=>{const pos=new Float32Array(count*8*3),nor=new Float32Array(count*8*3),uv=new Float32Array(count*8*2),col=new Float32Array(count*8*3),ix=new Uint32Array(count*18);let c=0,guard=0;const a=new THREE.Vector3,b=new THREE.Vector3,t=new THREE.Vector3,v=new THREE.Vector3;
   while(c<count&&guard++<count*4){const s=R()<.5?0:1,g=G[s],k=(R()*g.T|0)*3,i0=g.i[k],i1=g.i[k+1],i2=g.i[k+2];if(g.o[i0*2]<70)continue;let r1=Math.sqrt(R()),r2=R(),w0=1-r1,w1=r1*(1-r2),w2=r1*r2;const L=(A,n,j)=>A[i0*n+j]*w0+A[i1*n+j]*w1+A[i2*n+j]*w2;a.set(L(g.n,3,0),L(g.n,3,1),L(g.n,3,2)).normalize();const X=L(g.p,3,0),Y=L(g.p,3,1),Z=L(g.p,3,2);t.set(R()-.5,R()-.5,R()-.5).cross(a).normalize();b.crossVectors(a,t);
    const len=lint?.014+R()*R()*.06:.007+R()*.013,wd=lint?.0007+R()*.0007:.0005,cv=(R()-.5)*(lint?2.6:1.2),sh=lint?.75+R()*.25:.9+R()*.35;const U0=L(g.u,2,0)*.5+(s?.5:0),V0=L(g.u,2,1);
    for(let q=0;q<4;q++){const f=q/3-.5*(lint?1:0),an=cv*f;v.copy(lint?t:a).multiplyScalar(Math.cos(an)*f*len).addScaledVector(lint?b:t,Math.sin(an)*f*len*(lint?1:1.3)).addScaledVector(a,lint?.0022+(q%3?.002*R():0):.0004);for(let e=0;e<2;e++){const o=(c*8+q*2+e),W=(e?1:-1)*wd*(q===0||q===3?.5:1),sd=lint?b:b;pos.set([X+v.x+sd.x*W,Y+v.y+sd.y*W,Z+v.z+sd.z*W],o*3);nor.set([a.x,a.y,a.z],o*3);uv.set([U0,V0],o*2);col.set([sh,sh,sh],o*3)}if(q<3){const z=c*8+q*2;ix.set([z,z+1,z+2,z+1,z+3,z+2],c*18+q*6)}}c++}
   const ge=new THREE.BufferGeometry;ge.setAttribute('position',new THREE.BufferAttribute(pos,3));ge.setAttribute('normal',new THREE.BufferAttribute(nor,3));ge.setAttribute('uv',new THREE.BufferAttribute(uv,2));ge.setAttribute('color',new THREE.BufferAttribute(col,3));ge.setIndex(new THREE.BufferAttribute(ix,1));return ge};
  this.mkF=build;this.lint=this.fuzz=null}
 setFibres(){const d=this.doc,L=Math.round((d.lint||0)*6000),Z=Math.round((d.fuzz||0)*(this.st.small?26000:42000));
  if(L&&!this.lint){this.lint=new THREE.Mesh(this.mkF(6000,1),new THREE.MeshStandardMaterial({vertexColors:true,side:2,roughness:1}));this.K.add(this.lint)}
  if(this.lint){this.lint.visible=L>0;this.lint.geometry.setDrawRange(0,L*18);this.lint.material.color.set(d.lintC||'#f4f2ea')}
  if(Z&&!this.fuzz){const c=this.fc=mk(512,256),t=this.ft=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;this.fuzz=new THREE.Mesh(this.mkF(this.st.small?26000:42000,0),new THREE.MeshStandardMaterial({map:t,vertexColors:true,side:2,roughness:1}));this.K.add(this.fuzz);this.fuzzTex()}
  if(this.fuzz){this.fuzz.visible=Z>0;this.fuzz.geometry.setDrawRange(0,Z*18)}this.st.dirty=true}
 fuzzTex(){if(!this.fuzz||!this.doc.fuzz)return;const g=this.fc.getContext('2d');g.drawImage(this.sf.s.f.tex,0,0,256,256);g.drawImage(this.sf.s.b.tex,256,0,256,256);this.ft.needsUpdate=true}
 material(){const d=this.doc,m=this.meta;for(let i=0;i<12;i++){const k=(d.fab&&d.fab[i])||d.fabric||(m.photo?'orig':'cotton'),f=FABRICS[k]||FABRICS.cotton;if(f.w<0){this.u.fa.value[i].set(-1,0,0,0);this.u.fb.value[i].set(0,0,0,0);continue}
   this.u.fa.value[i].set(f.w,f.sc/(d.threads||1)*.62,clamp(f.ro+(d.shine?-d.shine*.4:0),.12,1),f.bu*(d.bump??1)*.62);this.u.fb.value[i].set(f.sn,f.sh,Math.floor(clamp(f.co+(d.shine||0)*.7,0,1)*100)+clamp(f.me,0,.99)*.99,clamp(f.fz+(d.fuzz||0)*.5,0,1.4))}
  if(this.ym)this.ym.color.set(d.trim||'#f2c500');this.setFibres();this.st.dirty=true}
 lining(){const c=this.lc,g=c.getContext('2d'),l=this.doc.lin;g.setTransform(1,0,0,1,0,0);let rep=1;if(!l&&this.A.lining)g.drawImage(this.A.lining,0,0,c.width,c.height);else{const f=l||{t:'color',c:this.doc.base||'#e4e1d8'};if(f.t==='pattern'){g.drawImage(tile(f),0,0,c.width,c.height);rep=5/(f.s||1)}else{g.fillStyle=f.c;g.fillRect(0,0,c.width,c.height)}}
  this.lt.repeat.set(rep,rep);this.lb.repeat.set(-rep,rep);this.lb.offset.x=1;this.lt.needsUpdate=this.lb.needsUpdate=true;this.st.dirty=true}
 mark(s,what=1){this.dirt[s]|=what;this.st.dirty=true} // 1 artwork, 2 base
 all(){this.dirt={f:3,b:3};this.st.dirty=true}
 flush(fast){let did=false;for(const s of'fb'){const w=this.dirt[s];if(!w)continue;if(fast&&did)break;this.dirt[s]=0;if(w&2)this.sf.base(this.doc,s);this.sf.compose(this.doc,s);this.t[s].map.needsUpdate=true;if(!fast||this.sf.s[s].hasFin){if(this.sf.finish(this.doc,s))this.t[s].fin.needsUpdate=true}did=true}
  if(did){this.u.hasFin.value=this.sf.s.f.hasFin||this.sf.s.b.hasFin?1:0;this.fuzzTex();this.st.dirty=true}return did}
 // pattern position -> 3D point
 index(){const cs=40,I={};for(const[k,g]of[['f',this.gt[0]],['b',this.gt[1]]]){const m=new Map(),W=this.meta.W,H=this.meta.H;const n=this.A.M.parts[k==='f'?0:1].i/3;for(let t=0;t<n;t++){const a=g.i[t*3],b=g.i[t*3+1],c=g.i[t*3+2],xs=[g.u[a*2]*W,g.u[b*2]*W,g.u[c*2]*W],ys=[g.u[a*2+1]*H,g.u[b*2+1]*H,g.u[c*2+1]*H];const x0=Math.floor(Math.min(...xs)/cs),x1=Math.floor(Math.max(...xs)/cs),y0=Math.floor(Math.min(...ys)/cs),y1=Math.floor(Math.max(...ys)/cs);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const q=y*100+x;let l=m.get(q);if(!l)m.set(q,l=[]);l.push(t)}}I[k]=m}this.ix=I}
 at(s,x,y){if(!this.ix)this.index();const g=this.gt[s==='f'?0:1],W=this.meta.W,H=this.meta.H,l=this.ix[s].get(Math.floor(y/40)*100+Math.floor(x/40));if(!l)return null;for(const t of l){const a=g.i[t*3],b=g.i[t*3+1],c=g.i[t*3+2],ax=g.u[a*2]*W,ay=g.u[a*2+1]*H,bx=g.u[b*2]*W-ax,by=g.u[b*2+1]*H-ay,cx=g.u[c*2]*W-ax,cy=g.u[c*2+1]*H-ay,D=bx*cy-cx*by;if(Math.abs(D)<1e-6)continue;const u=((x-ax)*cy-cx*(y-ay))/D,v=(bx*(y-ay)-(x-ax)*by)/D;if(u>=-.02&&v>=-.02&&u+v<=1.02){const w=1-u-v,L=(A,j)=>A[a*3+j]*w+A[b*3+j]*u+A[c*3+j]*v;return{p:new THREE.Vector3(L(g.p,0),L(g.p,1),L(g.p,2)).applyMatrix4(this.K.matrixWorld),n:new THREE.Vector3(L(g.n,0),L(g.n,1),L(g.n,2))}}}return null}
 dispose(){this.K.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});for(const s of'fb')for(const k in this.t[s])this.t[s][k].dispose();this.lt.dispose();this.lb.dispose();this.ft?.dispose();for(const s of'fb')for(const k of['base','tex','fin']){this.sf.s[s][k].width=1}this.sf.tmp.width=1;this.sf.mask.width=1}
}
