# K3TEL video kit. python3 reel.py still p1 p2  -> o.jpg preview | python3 reel.py make p1 slides -> posts/
# Needs: pip install opencv-python-headless numpy pillow, and ffmpeg. Copy a v1..v5 function to make a new video.
import cv2,numpy as np,subprocess,sys,functools
from PIL import Image,ImageDraw,ImageFont
import os
HERE=os.path.dirname(os.path.abspath(__file__))+'/';D=HERE+'fonts/';W,H,FPS=1080,1920,30
X=lambda s:ImageFont.truetype(D+'x.ttf',s);M=lambda s:ImageFont.truetype(D+'m.ttf',s)
@functools.lru_cache(6)
def turn(id): # 120 pictures, 3 degrees apart: color in one file, cut-out in the other
  r=[]
  for k in('','-cut'):
    c=cv2.VideoCapture(f'{HERE}turns/{id}{k}.mp4');v=[]
    while 1:
      ok,f=c.read()
      if not ok:break
      v.append(f)
    r.append(v)
  return[np.dstack([a,b[...,1]]) for a,b in zip(*r)]
def fr(id,a):return turn(id)[a]
SITE=HERE+'../projects/k3tel-division/img/'
@functools.lru_cache(8)
def hi(id,side):
  h=cv2.imread(f'{SITE}{id}-{side}.webp',-1);f=fr(id,0 if side=='front' else 60)
  bb=lambda a:(lambda y,x:(x.min(),y.min(),x.max()+1,y.max()+1))(*np.where(a[...,3]>60));a,b=bb(h),bb(f);k=(b[3]-b[1])/(a[3]-a[1]);return h,np.float32([[k,0,(b[0]+b[2])/2-k*(a[0]+a[2])/2],[0,k,b[1]-k*a[1]]])
def put(bg,id,deg,cx,cy,s,shadow=True,fx=560,fy=680):
  a=round(deg/3)%120;side={0:'front',60:'back'}.get(a)
  A=np.float32([[s,0,cx-fx*s],[0,s,cy-fy*s]])
  if side and s>1.05:
    src,B=hi(id,side);A=(np.vstack([A,[0,0,1]])@np.vstack([B,[0,0,1]]))[:2]
  else:src=fr(id,a)
  g=cv2.warpAffine(src,A.astype(np.float32),(W,H),flags=cv2.INTER_AREA if s<.6 else cv2.INTER_LINEAR);al=g[...,3]
  if shadow:
    sm=cv2.resize(al,(135,240));sm=cv2.GaussianBlur(sm,(0,0),6);sm=cv2.warpAffine(sm,np.float32([[1,0,3],[0,1,6]]),(135,240),borderMode=cv2.BORDER_REPLICATE);sh=cv2.resize(sm,(W,H));k=cv2.merge([255-(sh*.38).astype(np.uint8)]*3);bg=cv2.multiply(bg,k,scale=1/255)
  m=cv2.merge([al]*3);return cv2.add(cv2.multiply(bg,255-m,scale=1/255),cv2.multiply(g[...,:3],m,scale=1/255))
def grad(c0,c1):
  y,x=np.mgrid[:240,:135];r=np.clip(np.hypot((x-67)/110,(y-110)/170),0,1)[...,None];return cv2.resize((np.array(c0)*(1-r)+np.array(c1)*r).astype(np.uint8)[...,::-1].copy(),(W,H),interpolation=cv2.INTER_CUBIC)
def text(items):
  im=Image.new('RGBA',(W,H));d=ImageDraw.Draw(im)
  for t,y,f,c,*x in items:
    cx=x[0] if x else W/2;d.text((cx,y),t,font=f,fill=c,anchor='mm')
  a=np.array(im);return a[...,2::-1].copy(),cv2.merge([a[...,3]]*3)
def lay(bg,t,o=1):m=cv2.convertScaleAbs(t[1],alpha=o);return cv2.add(cv2.multiply(bg,255-m,scale=1/255),cv2.multiply(t[0],m,scale=1/255))
E=lambda t:0 if t<0 else 1 if t>1 else t*t*(3-2*t)
def out(name,n,f):
  p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-shortest','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-c:a','aac','-movflags','+faststart',f'posts/{name}.mp4'],stdin=-3 if 0 else subprocess.PIPE)
  for i in range(n):p.stdin.write(f(i/FPS)[...,::-1].tobytes())
  p.stdin.close();p.wait()
K=(13,13,14,255);G=(80,80,76,255)
YB=grad((255,220,60),(250,196,10));LB=grad((255,255,255),(226,226,222))
sp=lambda t,a,b:E((t-a)/(b-a))
T1=text([('K3 PLAID JACKET',300,X(84),K),('CONCEPT 01',385,M(38),K)])
def v1(t): # macro, pull out, full turn, dive back in so it loops
  z=1-sp(t,.7,1.5)+sp(t,6.5,7.0);s=.93*(3.4/.93)**z;fx=560+60*z;fy=680+30*z;deg=360*sp(t,1.6,5.8)
  return lay(put(YB,'plaid-jacket',deg,540,930,s,fx=fx,fy=fy),T1,sp(t,1.3,1.7)*(1-sp(t,6.3,6.6)))
T2=text([('WHICH ONE',235,X(104),K),('GETS MADE FIRST?',340,X(74),K)]);T2b=text([('1',1330,X(150),K,270),('2',1330,X(150),K,810),('COMMENT 1 OR 2',1500,M(48),K)])
SB=np.hstack([YB[:,:540],LB[:,540:]])
def v2(t):
  q=360*sp(t,1.0,5.6);b=put(SB,'plaid-jacket',q,270,880,.5);b=put(b,'navy-jacket',-q,810,880,.5);return lay(lay(b,T2,1),T2b,sp(t,.5,.9))
T4=text([('THE FULL SET',250,X(100),K),('CONCEPT 01',340,M(38),K)])
def v4(t):
  d=0;u=1-sp(t,.25,.75);q=360*sp(t,1.3,5.9);b=put(YB,'plaid-pants',q,540,1190+1100*d,.60);return lay(put(b,'plaid-jacket',q,540,720-1300*u,.60),T4,sp(t,.9,1.2))
T5=text([('K3 NAVY JACKET',300,X(88),K),('CONCEPT 02',385,M(38),K)])
def v5(t):
  z=1-sp(t,.9,1.7);s=.93*(3.0/.93)**z;q=180+180*sp(t,2.0,4.6);fy=680-430*z;return lay(put(LB,'navy-jacket',q,540,930,s,fy=fy),T5,sp(t,1.5,1.9))
V=dict(p1=('1-plaid-jacket-turn',210,v1),p2=('2-vote',210,v2),p4=('4-full-set',210,v4),p5=('5-navy-hood',180,v5))
def slides():
  global H;o=H;H=1350
  y=cv2.resize(YB,(W,H));l=cv2.resize(LB,(W,H));n='posts/3-plaid-set-'
  t=lambda a,b:text([(a,110,X(66),K)]+([(b,175,M(32),K)] if b else []))
  I=[lay(put(y,'plaid-jacket',0,540,735,.92),t('K3 PLAID JACKET','CONCEPT 01')),put(y,'plaid-jacket',0,540,675,3.0,fx=610,fy=700),lay(put(l,'plaid-pants',0,540,760,.88),t('K3 PLAID PANTS','CONCEPT 01')),lay(put(y,'plaid-jacket',180,540,735,.92),t('THE BACK',''))]
  for i,a in enumerate(I):cv2.imwrite(f'{n}{i+1}.jpg',a,[1,93])
  H=o
if __name__=='__main__':
  os.makedirs('posts',exist_ok=True)
  if sys.argv[1]=='still':
    r=[]
    for k in sys.argv[2:]:
      n,N,f=V[k];r+=[cv2.resize(f(x*N/FPS),(270,480),interpolation=3) for x in(.02,.18,.3,.45,.6,.75,.97)]
    c=7;cv2.imwrite('o.jpg',np.vstack([np.hstack(r[i:i+c]) for i in range(0,len(r),c)]))
  else:
    for k in sys.argv[2:]:
      if k=='slides':slides()
      else:out(*V[k]);print(k,flush=True)
