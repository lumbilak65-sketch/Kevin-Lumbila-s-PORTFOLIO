// Turns the owner's pictures into everything the public site needs. No servers, no AI.
import {Stage,FABRICS} from './engine/gl.js';
import {images,newLayer} from './engine/core.js';
export const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
export const ctx=c=>c.getContext('2d',{willReadFrequently:true});
let W,n=0;const wait=new Map;
export function webp(c,q=82){if(!W){W=new Worker(new URL('./webp-worker.js',import.meta.url),{type:'module'});W.onmessage=e=>{const[a,b]=wait.get(e.data.id);wait.delete(e.data.id);e.data.err?b(Error(e.data.err)):a(new Blob([e.data.out],{type:'image/webp'}))};W.onerror=()=>{for(const[,b]of wait.values())b(Error('The picture tool could not start. Refresh and try again.'));wait.clear();W=null}}
 const d=ctx(c).getImageData(0,0,c.width,c.height).data.buffer,id=++n;return new Promise((a,b)=>{wait.set(id,[a,b]);W.postMessage({id,buf:d,w:c.width,h:c.height,q},[d])})}
export async function open(file,max=2400){const u=URL.createObjectURL(file);try{const i=new Image;i.src=u;await i.decode().catch(()=>{throw Error('That picture could not be opened. Try a PNG or JPG.')});const k=Math.min(1,max/Math.max(i.naturalWidth,i.naturalHeight)),c=mk(i.naturalWidth*k,i.naturalHeight*k),g=ctx(c);g.imageSmoothingQuality='high';g.drawImage(i,0,0,c.width,c.height);return c}finally{URL.revokeObjectURL(u)}}
export function seeThrough(c){const s=mk(120,120),g=ctx(s);g.drawImage(c,0,0,120,120);const d=g.getImageData(0,0,120,120).data;let z=0;for(let i=3;i<d.length;i+=4)if(d[i]<40)z++;return z/14400>.03}
// clear a plain background, starting from the edges of the picture
export function cut(src,tol=26){const w=src.width,h=src.height,o=mk(w,h),g=ctx(o);g.drawImage(src,0,0);const I=g.getImageData(0,0,w,h),d=I.data,N=w*h,st=new Int32Array(N),m=new Uint8Array(N);let sp=0;
 const e=[];for(let x=0;x<w;x+=Math.max(1,w>>6))e.push(x,(h-1)*w+x);for(let y=0;y<h;y+=Math.max(1,h>>6))e.push(y*w,y*w+w-1);const med=k=>e.map(i=>d[i*4+k]).sort((a,b)=>a-b)[e.length>>1],R=med(0),G=med(1),B=med(2),T=tol*tol*3,T2=Math.max(9,tol*.55)**2*3;
 const ok=(i,j)=>{const a=i*4,r=d[a]-R,q=d[a+1]-G,b=d[a+2]-B,s=r*r+q*q+b*b;if(s>T)return false;if(s<T2)return true;const c=j*4,u=d[a]-d[c],v=d[a+1]-d[c+1],z=d[a+2]-d[c+2];return u*u+v*v+z*z<150};
 const add=(i,j)=>{if(!m[i]&&ok(i,j)){m[i]=1;st[sp++]=i}};for(let x=0;x<w;x++){add(x,x);add(N-w+x,N-w+x)}for(let y=0;y<h;y++){add(y*w,y*w);add(y*w+w-1,y*w+w-1)}
 while(sp){const i=st[--sp],x=i%w;if(x>0)add(i-1,i);if(x<w-1)add(i+1,i);if(i>=w)add(i-w,i);if(i<N-w)add(i+w,i)}
 // soft edge, one pixel in, so no halo of the old background is left
 for(let i=0;i<N;i++){if(m[i]){d[i*4+3]=0;continue}const x=i%w;let c=0;for(let q=-1;q<=1;q++)for(let p=-1;p<=1;p++){const X=x+p,j=i+q*w+p;if(X>=0&&X<w&&j>=0&&j<N&&m[j])c++}if(c)d[i*4+3]=c>=3?0:150}
 g.putImageData(I,0,0);return o}
export function box(c,pad=0){const k=Math.min(1,500/Math.max(c.width,c.height)),s=mk(c.width*k,c.height*k),g=ctx(s);g.drawImage(c,0,0,s.width,s.height);const d=g.getImageData(0,0,s.width,s.height).data;let a=1e9,b=1e9,e=-1,f=-1;for(let y=0;y<s.height;y++)for(let x=0;x<s.width;x++)if(d[(y*s.width+x)*4+3]>40){a=Math.min(a,x);e=Math.max(e,x);b=Math.min(b,y);f=Math.max(f,y)}if(e<0)return null;return{x:Math.max(0,a/k-pad),y:Math.max(0,b/k-pad),w:Math.min(c.width,(e-a+1)/k+2*pad),h:Math.min(c.height,(f-b+1)/k+2*pad)}}
export function crop(c,b=box(c,2)){if(!b)throw Error('Nothing is left in that picture. Turn down “Background” and try again.');const o=mk(b.w,b.h);ctx(o).drawImage(c,-b.x,-b.y);return o}
// spread the edge colors outward so a 3D shape is covered right to its seams
function spread(c){let l=c;const L=[];while(l.width>2&&l.height>2){const q=mk(Math.ceil(l.width/2),Math.ceil(l.height/2)),g=ctx(q);g.imageSmoothingQuality='high';g.drawImage(l,0,0,q.width,q.height);const I=g.getImageData(0,0,q.width,q.height),d=I.data;for(let i=3;i<d.length;i+=4)d[i]=d[i]>90?255:0;g.putImageData(I,0,0);L.push(q);l=q}
 const o=mk(c.width,c.height),g=ctx(o);for(const q of L.reverse())g.drawImage(q,0,0,o.width,o.height);g.drawImage(c,0,0);return o}

const fitTo=(c,w,h,H)=>{const k=H/c.height,o=mk(w,h),g=ctx(o);g.imageSmoothingQuality='high';g.drawImage(c,(w-c.width*k)/2,(h-H)/2,c.width*k,H);return o};
// exact picture: front and back share one frame
export async function flat(front,back,H,key,say){const r=c=>c?c.width/c.height:0;H=Math.round(Math.min(H,1080/Math.max(r(front),r(back))));const w=Math.round(Math.max(r(front),r(back))*H)+8,h=H+8,k=Math.min(2,Math.max(1,front.height/H)),F={};
 say('Saving the front');F[`${key}-front.webp`]=await webp(fitTo(front,w*k,h*k,H*k),88);F[`${key}-00.webp`]=await webp(fitTo(front,w,h,H),84);if(back){say('Saving the back');F[`${key}-back.webp`]=await webp(fitTo(back,w*k,h*k,H*k),88)}return{files:F,w,h}}

export {FABRICS};
export class Turner{ // live 3D preview and the full set of turned pictures
 constructor(canvas){this.st=new Stage(canvas);this.st.bg(null);this.st.floor.visible=false;this.on=true;const f=t=>{if(!this.on)return;if(!this.busy)this.st.tick(t);requestAnimationFrame(f)};requestAnimationFrame(f)}
 stop(){this.on=false;this.st.clear();this.st.R.dispose();this.st.R.forceContextLoss?.()}
 async shape(meta){this.meta=meta;this.st.clear();const A=await this.st.load(meta);this.doc={v:1,parts:{},fabric:'cotton',fab:{},base:'#e8e8e6',threads:1,bump:.6,shine:0,fuzz:0,lint:0,lin:null,trim:null,art:true,layers:[]};this.m=this.st.add(meta,A,this.doc);this.fit();this.st.reset();this.st.go(-.35)}
 fit(){const r=this.st.canvas.parentNode.getBoundingClientRect();if(r.width)this.st.size(r.width,r.height)}
 set(front,back,o){const d=this.doc,m=this.meta;d.base=o.base;d.fabric=o.fabric;d.layers=[];
  for(const[s,c]of[['f',front],['b',back]]){if(!c)continue;let q=this['_'+s];if(!q||q.src!==c){q=this['_'+s]={src:c,c:spread(c)};}images.set('art'+s,{img:q.c,w:q.c.width,h:q.c.height,name:s});
   const n=m.outs[s==='f'?0:1].match(/-?\d+/g).map(Number);let x0=1e9,y0=1e9,x1=0,y1=0;for(let i=0;i<n.length;i+=2){x0=Math.min(x0,n[i]);x1=Math.max(x1,n[i]);y0=Math.min(y0,n[i+1]);y1=Math.max(y1,n[i+1])}
   d.layers.push(newLayer('image',{side:s,img:'art'+s,x:(x0+x1)/2,y:(y0+y1)/2+o.move*(y1-y0),sx:(x1-x0)/q.c.width*o.wide,sy:(y1-y0)/q.c.height*o.tall}))}
  this.m.all();this.m.material();this.m.lining();this.m.flush();this.st.dirty=true}
 async make(key,H,say){const st=this.st,F={},rad=i=>-i*Math.PI/18;this.busy=true;try{let a=1,b=1,e=0,f=0;for(let i=0;i<36;i+=3){const c=await st.shot(280,340,{angle:rad(i),pitch:.02}),q=box(c);if(!q)continue;a=Math.min(a,q.x/280);b=Math.min(b,q.y/340);e=Math.max(e,(q.x+q.w)/280);f=Math.max(f,(q.y+q.h)/340)}
   const hw=Math.min(.5,Math.max(.5-a,e-.5)+.008),y0=Math.max(0,b-.008),y1=Math.min(1,f+.01),k=H/((y1-y0)*1360),SW=Math.round(1120*k),SH=Math.round(1360*k),w=Math.round(2*hw*SW),h=Math.round((y1-y0)*SH);
   const take=async(i,z)=>{const s=await st.shot(SW*z,SH*z,{angle:rad(i),pitch:.02}),o=mk(w*z,h*z);ctx(o).drawImage(s,-(.5-hw)*SW*z,-y0*SH*z);s.width=1;return o};
   const pack=[],rw=Math.round(w/2),rh=Math.round(h/2),R=mk(rw*10,rh),rg=ctx(R);rg.imageSmoothingQuality='high';for(let i=0;i<36;i++){say(`Turning it around: ${i+1} of 36`,(i+1)/40);const c=await take(i,1);if(i<10)rg.drawImage(c,i*rw,0,rw,rh);const z=await webp(c,80);if(!i)F[`${key}-00.webp`]=z;pack.push(new Uint8Array(await z.arrayBuffer()));c.width=1;await new Promise(r=>setTimeout(r))}
   say('Saving the close-ups',.95);F[`${key}-rail.webp`]=await webp(R,82);F[`${key}-front.webp`]=await webp(await take(0,2),86);F[`${key}-back.webp`]=await webp(await take(18,2),86);
   const hd=new Uint32Array(37);hd[0]=36;pack.forEach((p,i)=>hd[i+1]=p.length);F[`${key}-turn.bin`]=new Blob([hd,...pack]);return{files:F,w,h}}finally{this.busy=false;this.fit();st.reset()}}
}
