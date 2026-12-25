/* eslint-disable */
// 상주작가 작업실 — 픽셀 작업실 화면 전체(그리기·움직임·꾸미기·기록·커피타임).
// 한 번 mountStudio(root, init, api) 를 부르면 root 안을 채우고 돌아간다.
//   init = { seats:[{seat, uid, name, data}], me:'자리 id', shared:{posts,likes,coffee,joins,asks}, visitor?:true }
//   api  = { changed(): 뭔가 바뀜(저장할 때), exit(): 나가기 }
// 저장은 여기서 하지 않는다. snapshot() 으로 내 상태를 내주고, sync() 로 서버 상태를 받는다.
// ⚠️ 서버 값은 cleanRoom·applyShared 에서 모양을 확인한 뒤에만 화면(innerHTML)에 쓴다.
import { SC } from './scene.js'
import { MARKUP } from './markup.js'

export function mountStudio(root, init, api = {}) {
root.innerHTML = MARKUP
let dead = false

const $=i=>document.getElementById(i),dlg=$('dlg'),qa=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const p2=n=>String(n).padStart(2,'0'),key=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const add=(n,b=new Date())=>new Date(b.getFullYear(),b.getMonth(),b.getDate()+n);
const parse=k=>{const[a,b,c]=k.split('-').map(Number);return new Date(a,b-1,c)};
const WD='일월화수목금토',md=k=>{const d=parse(k);return d.getMonth()+1+'월 '+d.getDate()+'일'};
const ago=m=>{const d=new Date(Date.now()-m*6e4);return p2(d.getHours())+':'+p2(d.getMinutes())};
const stamp=t=>{if(!t)return'';const d=new Date(t),k=key(d),h=p2(d.getHours())+':'+p2(d.getMinutes());return(k==key(new Date())?'오늘':k==key(add(-1))?'어제':(d.getMonth()+1)+'월 '+d.getDate()+'일')+' '+h};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};

/* ---------- 자리와 사람: 자리는 고정, 사람과 내용은 서버에서 온다 ---------- */
const FL=[3,2,1],SEAT={sm:[3,0],da:[3,1],mo:[3,2],yd:[2,0],id:[2,1],eg:[2,2],mi:[2,3],ha:[1,1],su:[1,2],bo:[1,3]};
const A=[];
/* 프로필: 질문은 여기서 바꿉니다 */
const QS=['창작을 하는 이유와 직업적으로 작가를 선택한 이유가 있나요?','작업의 주제는 어디서 시작되나요?','무엇이 작업실로 다시 나오게 하나요?','작업하면서 가장 두려운 것은 무엇인가요?','작업하면서 가장 행복할 때는 언제인가요?','작업할 때 무엇을 듣나요?','앞으로 하고 싶은 작품, 또는 작품을 통해 실현하고 싶은 꿈은 무엇인가요?'];
/* 엉뚱한 질문: 골라서 답합니다. 답한 것만 프로필에 보입니다 */
const FQ=[['작업실과 고양이',['감자, 냥냥이, 유자 중 한 마리가 내 작업을 보고 한마디 한다면, 누가 뭐라고 할까요?','밤에 아무도 없는 작업실에서 내 그림들이 서로 이야기한다면, 무슨 얘기를 할까요?','작업실 고양이 한 마리와 하루 몸이 바뀐다면, 제일 먼저 어디로 갈까요?','내 자리에 딱 하나만 남기고 다 치워야 한다면, 무엇을 남길까요?']],
['내 그림 속 세계',['내 그림에 냄새가 난다면 어떤 냄새일까요?','내 그림 속 인물이나 사물이 나에게 불만을 말한다면, 뭐라고 할까요?','내 작업에 소리를 붙인다면, 어떤 소리가 날까요?']],
['시간 여행',['열 살의 내가 지금 내 작업을 본다면 뭐라고 할까요?','과거의 작가 한 명과 하루 자리를 바꾼다면, 누구의 작업실로 갈까요?','마지막 그림 한 장을 그릴 수 있다면, 무엇을 그릴까요?']],
['말도 안 되는 조건',['재료비가 무한이라면, 제일 먼저 무엇을 살까요?','손이 하나 더 생긴다면, 그 손으로 무엇을 할까요?','캔버스가 건물만큼 크다면, 거기에 무엇을 그릴까요?','일주일 동안 그림을 못 그린다면, 그 시간에 무엇을 할까요?']],
['바꿔 말하기',['내 작업을 날씨로 말한다면 어떤 날인가요?','내 작업을 동물 한 마리로 바꾼다면 무엇일까요?','내 작업에 제목 대신 경고 문구를 붙인다면, 뭐라고 쓸까요?']]],FUN=FQ.flatMap(g=>g[1]),KS=['hill','sea','still','block','portrait','line'];
let uid=1;const P={},nid=()=>crypto.randomUUID();
const by=i=>A.find(a=>a.id===i);
let me=init.me,tab='room',day=key(new Date()),logged=false,open=null,upk='work',vis=false,zf=0,zx=70;

/* ---------- 픽셀 그림 ---------- */
const rng=s=>()=>((s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0)>>>0)/4294967296;
const PAL=[['#f3d9b1','#e8604c','#2b2fd4','#f7b32b','#1d2b53'],['#cfe8ef','#3b8f7c','#f2a65a','#eef4d4','#23395b'],['#f7c6d0','#7b4bb7','#ffd166','#2d6a8a','#3a1f4d'],['#fbe8c8','#c8553d','#588b8b','#f28f3b','#2f2235']];
const cache={};
function art(k,s){const id=k+s;if(cache[id])return cache[id];
 const c=mk(32,32),g=c.getContext('2d'),r=rng(s*7919+3),C=PAL[Math.floor(r()*4)],R=(x,y,w,h,f)=>{g.fillStyle=f;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
 const O=(x,y,q,f)=>{for(let j=-q;j<=q;j++){const w=Math.floor(Math.sqrt(q*q-j*j+q*.6));R(x-w,y+j,w*2+1,1,f)}};
 R(0,0,32,32,C[0]);
 if(k=='hill'){O(23,8,4,C[3]);for(let l=0;l<3;l++){const a=r()*6;for(let x=0;x<32;x++){const y=14+l*5+Math.sin(x/(6-l)+a)*3;R(x,y,1,32,C[[2,1,4][l]])}}for(let i=0;i<5;i++)R(r()*30,24+r()*6,1,2,C[3])}
 if(k=='sea'){R(0,0,32,18,C[4]);O(10+r()*12,8,4,C[0]);R(0,18,32,14,C[2]);for(let i=0;i<26;i++){const y=18+r()*14;R(r()*28,y,2+r()*5,1,i%3?C[1]:C[0])}for(let i=0;i<9;i++)R(r()*31,r()*14,1,1,'#fff')}
 if(k=='still'){R(0,21,32,11,C[2]);R(0,21,32,1,C[4]);const x=7+Math.floor(r()*5);R(x+2,5,3,6,C[4]);R(x,10,7,13,C[1]);R(x+1,11,1,10,C[0]);R(x+5,10,2,13,C[4]);O(21,20,4,C[3]);R(19,18,2,1,'#fff');O(26,23,2,C[1])}
 if(k=='block')for(let i=0;i<13;i++){const w=4+r()*12;R(Math.floor(r()*8)*4,Math.floor(r()*8)*4,w,4+r()*12,C[1+Math.floor(r()*4)])}
 if(k=='portrait'){R(0,0,32,32,C[2]);R(6,24,20,8,C[1]);R(13,19,6,7,'#d9946c');O(16,13,7,'#f0b58d');R(18,8,5,11,'#d9946c');R(8,4,16,5,C[4]);R(7,6,3,10,C[4]);R(12,13,2,1,C[4]);R(18,13,2,1,C[4]);R(16,14,1,3,'#b8704c');R(14,18,4,1,'#a5423c')}
 if(k=='line'){R(0,0,32,32,'#faf6ea');for(let n=0;n<4;n++){let x=5+r()*22,y=4+r()*10,a=1.2+r();for(let i=0;i<34;i++){R(x,y,1,1,n==2?C[1]:'#23233a');a+=(r()-.5)*.7;x+=Math.cos(a);y+=Math.sin(a);if(x<2||x>29||y>29)break}}}
 if(k=='cat'){const i=s%3,vr=Math.floor(s/3)%3,[b,m,m2,w]=[['#f5a94f','#d67f2b','#d67f2b','#fff3df'],['#a89c8a','#5a5046','#5a5046','#e4dbcb'],['#fff8ec','#3a3640','#ee9440','#ffffff']][i];
  R(0,0,32,32,['#f3d9b1','#cfe8ef','#f7c6d0'][vr]);R(0,22,32,10,['#c8553d','#b98a63','#7b6bb7'][vr]);if(vr==1){R(3,3,12,12,'#fff');R(4,4,10,10,'#8fd3f5');R(8,4,1,10,'#fff')}
  R(4,17,2,5,b);R(5,21,5,2,b);O(15,21,6,b);R(9,22,14,6,b);O(22,14,5,b);R(18,7,3,4,b);R(24,7,3,4,b);R(19,8,1,2,'#f2a79a');R(25,8,1,2,'#f2a79a');
  if(i==2){O(12,20,3,m);R(18,7,3,5,m2);R(24,7,3,4,m);O(18,24,2,m2)}else{for(const x of[10,13,16])R(x,16,1,6,m);R(21,10,1,2,m);R(23,10,1,2,m);R(4,17,2,2,m)}
  R(20,13,1,2,'#2a2140');R(24,13,1,2,'#2a2140');R(22,15,1,1,'#ef8f84');R(11,26,10,2,w)}
 return cache[id]=c}
const photos={};
function photo(w){let i=photos[w.id];if(!i){i=photos[w.id]=new Image;i.crossOrigin='anonymous';i.src=w.src;i.onload=()=>{const c=mk(36,36),q=Math.min(i.width,i.height);c.getContext('2d').drawImage(i,(i.width-q)/2,(i.height-q)/2,q,q,0,0,36,36);i.mini=c}}return i.mini}
const src=w=>w.src||(w.url??=(()=>{const c=mk(256,256),g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(art(w.k,w.s),0,0,256,256);return c.toDataURL()})());
const pic=w=>`<img class="pic${w.src?' ph':''}" src="${src(w)}" alt="${esc(w.t)}">`;

/* 픽셀 그림은 scene.js 의 아틀라스에서 꺼내 씁니다 */
const S=SC.pos,IM={};
const load=()=>Promise.all(['atlas','bg_night','bg_day','bg_dusk','em_night','em_day','em_dusk'].map(k=>{const i=IM[k]=new Image;i.src=SC[k];return i.decode()}));
const spr=(c,n,x,y,fl)=>{const p=S[n];if(!p)return;const[sx,sy,w,h,ox,oy]=p;x=Math.round(x);y=Math.round(y);if(fl){c.save();c.translate(x,y);c.scale(-1,1);c.drawImage(IM.atlas,sx,sy,w,h,ox,oy,w,h);c.restore()}else c.drawImage(IM.atlas,sx,sy,w,h,x+ox,y+oy,w,h)};
const R=(c,x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
const hx=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),xh=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const mul=(c,k)=>xh(hx(c).map(v=>v*k)),mix=(a,b,t)=>{const q=hx(b);return xh(hx(a).map((v,i)=>v*(1-t)+q[i]*t))};
const El=(c,x,y,w,h,f)=>{c.fillStyle=f;for(let j=0;j<h;j++){const u=(j-(h-1)/2)/(h/2),d=Math.round(w*(1-Math.sqrt(Math.max(0,1-u*u)))/2);c.fillRect(x+d,y+j,w-2*d,1)}};
const Ln=(c,x,y,X,Y,w,f)=>{const n=Math.max(Math.abs(X-x),Math.abs(Y-y))|0;for(let i=0;i<=n;i++)R(c,x+(X-x)*i/n,y+(Y-y)*i/n,w,w,f)};
function finish(im,boost,line=1){const w=im.width,h=im.height,c=im.getContext('2d'),I=c.getImageData(0,0,w,h),D=I.data,o=new Uint8ClampedArray(D);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(D[i+3])for(let k=0;k<3;k++)o[i+k]=D[i+k]*boost;else if(line&&((x&&D[i-1])||(x<w-1&&D[i+7])||(y&&D[i-w*4+3])||(y<h-1&&D[i+w*4+3]))){o[i]=35*boost;o[i+1]=31*boost;o[i+2]=61*boost;o[i+3]=255}}
 c.putImageData(new ImageData(o,w,h),0,0);return im}

/* ---------- 캐릭터: 생김새(lk)대로 그때그때 그립니다 ---------- */
const OX=48,OY=84;
const GF={sq:'#3a3557',round:'#c98a1e',sun:'#15162e',half:'#15162e'},RED='#e8453c',TIE='#2b2fd4';
function man(L,v,o={},boost=1){const im=mk(96,96),q=im.getContext('2d'),k=o.k||1,A_=o.ar||0;
 const r=(x,y,w,h,c)=>{const a=Math.round(x*k),b=Math.round(y*k);R(q,OX+a,OY+b,Math.max(1,Math.round((x+w)*k)-a),Math.max(1,Math.round((y+h)*k)-b),c)};
 const e=(x,y,w,h,c)=>{const a=Math.round(x*k),b=Math.round(y*k);El(q,OX+a,OY+b,Math.round((x+w)*k)-a,Math.round((y+h)*k)-b,c)};
 const h=L.h,t=L.t,ap=L.ap,st=L.st,SK=L.sk,SKs=mul(SK,.86),hd=mul(h,.7),hl=mix(h,'#ffffff',.28),hb=mix(h,SK,.3),td=mul(t,.74),tl=mix(t,'#ffffff',.25),pt=L.pc||'#454a72',pd=mul(pt,.74),ph=mix(pt,'#ffffff',.2),acc=L.sc||'#2b2fd4',W_='#ffffff',G_='#d5d8ec',ek='#2a2140';
 const fit=L.o||'tee',sS=fit=='short',fa=sS?SK:t,fad=sS?SKs:td,sP=L.pt=='short',sn=sP?SK:pt,snd=sP?SKs:pd,gl=L.gl===true?'sq':L.gl,sf=L.sf,buzz=st=='buzz';
 const lg=(x,y,w,hh,c,far)=>{r(x,y,w,hh,c);if(sP)r(x,y+4,w,hh-4,far?SKs:SK)};
 const shoe=(x,w,far)=>{const s=L.sh||'snk';
  if(s=='snk'){r(x,-2,w,2,far?G_:W_);if(!far)r(x,-1,w,1,acc)}
  if(s=='boot'){r(x,-6,w-1,5,far?'#5a3521':'#7a4a2c');r(x,-6,w-1,1,'#a4673c');r(x,-2,w,2,'#3a2418')}
  if(s=='rain'){r(x,-7,w-1,6,far?'#d99a1c':'#f7b32b');r(x,-7,w-1,1,'#ffe08a');r(x,-2,w,2,far?'#c98a1e':'#e0a020')}
  if(s=='slip'){r(x,-2,w,1,far?SKs:SK);r(x+1,-3,3,2,far?mul(acc,.8):acc);r(x,-1,w,1,'#3a3d5c')}};
 const gls=(xs,y,bx,bw)=>{if(!gl)return 0;const f=GF[gl]||GF.sq;for(const x of xs){if(gl=='sun'){r(x,y,4,4,'#2a2140');r(x,y,1,1,'#8a8eff')}else{if(gl!='half')r(x,y,4,4,'#e4ecff');r(x+1,y+1,2,2,ek);if(gl=='half')r(x+1,y+1,1,1,W_)}r(x,y-1,4,1,f);if(gl=='round')r(x,y+4,4,1,f)}r(bx,y+1,bw,1,f);return 1};
 const wing=s=>{for(const d of s)[[26,W_],[22,'#eef1ff'],[17,'#d9deff'],[12,'#c3cbff']].forEach(([n,c],i)=>{for(let j=0;j<n;j+=2)r(d>0?6+j:-8-j,-29-j*.8+i*6+j*j*.012,2,7,c)})};
 const star=()=>{for(const[x,y]of[[-9,-20],[-6,-10],[6,-14],[9,-22],[0,-17],[3,-7]])r(x,y,2,2,'#ffd166')};
 const stripe=(x,w)=>{if(L.sp)for(let y=-24;y<-13;y+=4)r(x,y,w,2,W_)};
 const hat=(x,y,w)=>{if(L.hat=='beret'){e(x-3,y-6,w+4,12,'#e8453c');r(x,y+3,w-1,3,'#b8302b');r(x+w/2,y-8,2,3,'#b8302b');r(x+2,y-3,8,1,'#ff9a8c')}
  if(L.hat=='cap'){e(x,y-1,w,13,'#2b2fd4');r(x,y+7,w,3,'#1f22a6');r(x+4,y+1,7,1,'#8a8eff')}
  if(L.hat=='beanie'){e(x,y-2,w,15,'#f7b32b');r(x,y+6,w,4,'#e8604c');e(x+w/2-3,y-6,6,6,W_)}
  if(L.hat=='bucket'){e(x-1,y-2,w+2,12,'#3b8f7c');r(x-4,y+6,w+8,3,'#2f7d4f');r(x+3,y,7,1,'#69c985')}
  if(L.hat=='straw'){e(x-1,y-1,w+2,11,'#f0d58a');r(x-6,y+6,w+12,3,'#e0bf6a');r(x-6,y+6,w+12,1,'#f8e6a8');r(x,y+4,w,2,'#e8453c')}
  if(L.hat=='santa'){e(x-1,y-3,w+2,14,'#e8453c');r(x+w-6,y-5,6,6,'#e8453c');e(x+w-2,y-8,6,6,W_);r(x-2,y+6,w+4,4,W_);r(x-2,y+9,w+4,1,G_)}
  if(L.hat=='flower'){r(x,y+5,w,2,'#4cae6c');for(let i=0;i*5<w-3;i++){e(x+i*5,y+2,5,5,['#ff9ac0','#ffd166','#ffffff','#e8453c'][i%4]);r(x+2+i*5,y+4,1,1,'#f7b32b')}}
  if(L.hat=='wizard'){for(let i=0;i<15;i++){const ww=Math.max(2,w-2-i*1.4);r(x+(w-ww)/2+(i>10?2:0),y+5-i,ww,1,i%5==4?'#3a2f9c':'#4a3fb8')}r(x-4,y+6,w+8,3,'#3a2f9c');r(x,y+4,w,2,'#ffd166');r(x+w/2-3,y-3,2,2,'#ffd166');r(x+w/2+2,y+1,2,2,'#fff6c8')}
  if(L.hat=='crown'){r(x+2,y+2,w-4,6,'#ffd166');r(x+2,y+2,w-4,1,'#fff1b0');r(x+2,y+7,w-4,1,'#c98a1e');for(const q of[2,w/2-2,w-5]){r(x+q,y-2,3,4,'#ffd166');r(x+q+1,y-4,1,2,'#fff1b0')}r(x+w/2-1,y+4,2,2,RED);r(x+5,y+4,2,2,'#7ce8a4');r(x+w-7,y+4,2,2,'#7ce8a4')}};
 const apron=f=>{if(!ap)return;f()};
 if(v=='side'){const ps=o.pose||'paint',sit=ps=='paint';
  if(L.wg)wing([-1]);if(L.cp){e(-13,-25,13,sit?20:24,'#3a2f9c');r(-11,-14,3,2,'#ffd166');r(-9,-20,2,2,'#ffd166')}
  if(st=='long'||st=='wave')e(-10,-34,13,24,hd);if(st=='pony'){e(-13,-34,8,8,h);e(-13,-30,5,12,hd)}
  if(st=='twin'){e(-14,-33,7,16,h);e(-13,-21,5,5,hd)}
  if(st=='braid')for(let i=0;i<5;i++)e(-13+i%2,-31+i*4,6,5,i%2?hd:h);
  if(fit=='hood')e(-11,-28,9,9,td);
  if(sit){r(-5,-12,9,5,pd);r(-1,-12,9,5,pt);r(-1,-12,9,1,ph);r(4,-8,4,7,sn);r(1,-7,3,6,snd);shoe(1,4,1);shoe(4,6,0)}
  else{const g=ps=='w0'?[-3,3]:ps=='w1'?[4,-4]:[0,0];lg(-5+g[0],-10,4,9,pd,1);lg(1+g[1],-10,4,9,pt);shoe(-5+g[0],5,1);shoe(1+g[1],6,0)}
  e(-7,-23,13,12,t);r(-6,-17,12,7,t);stripe(-6,12);r(-7,-19,3,9,td);r(4,-19,2,8,tl);r(-4,-22,7,1,tl);
  if(fit=='knit'){for(const x of[-4,-1,2])r(x,-21,1,10,td);r(-3,-25,7,3,tl)}
  if(fit=='pad'){for(const y of[-19,-15,-12]){r(-7,y,13,1,td);r(-6,y-1,11,1,tl)}r(-3,-25,7,2,td)}
  if(fit=='cardi'){r(3,-23,3,12,W_);r(3,-23,1,12,G_);r(5,-19,1,1,td);r(5,-15,1,1,td)}
  if(fit=='hood')r(3,-22,1,5,W_);
  apron(()=>{r(0,-18,6,8,ap);r(0,-18,1,8,mul(ap,.82));r(2,-14,3,3,mul(ap,.88));r(-1,-22,1,5,mul(ap,.9))});
  if(L.cp)r(-5,-23,9,2,'#ffd166');
  if(sit){r(-1,-20,4,4,t);r(2,-19,6,4,fa);r(2,-16,6,1,fad);r(8,-19+A_,3,3,SK);r(8,-17+A_,3,1,SKs);r(10,-20+A_,5,1,'#a4673c');r(15,-20+A_,2,1,W_);r(-3,-14,5,3,fad);e(1,-13,8,4,'#c98d5a');r(3,-12,1,1,'#e8604c');r(5,-12,1,1,'#ffd166');r(6,-11,1,1,'#3b8f7c')}
  else if(ps=='cup'){r(-2,-19,5,4,t);r(2,-18,4,3,fad);r(6,-18,2,3,SK);r(7,-20,5,5,W_);r(12,-19,1,3,W_);r(7,-20,5,1,'#7a4a2c')}
  else if(ps=='work'){r(-1,-20,4,4,t);r(2,-20,8,4,fa);r(2,-17,8,1,fad);r(10,-21+A_,4,4,SK);r(2,-15,8,3,fad);r(9,-15,4,3,SKs)}
  else{r(-4,-19,4,8,t);r(-4,-19,1,8,td);if(sS)r(-4,-15,4,4,SK);r(-4,-11,3,3,SK)}
  r(-2,-24,5,3,SKs);e(-8,-38,18,16,SK);r(-6,-24,12,1,SKs);r(-5,-31,2,4,SKs);r(-5,-31,1,3,SK);
  if(sf){r(-5,-24,10,3,sf);r(-5,-24,10,1,mix(sf,'#ffffff',.3));r(-6,-23,3,9,sf);r(-6,-15,3,1,W_)}
  if(!gls([0,6],-31,4,2))for(const x of[1,7]){r(x,-31,2,3,ek);r(x,-31,1,1,W_)}
  r(0,-28,2,1,'#f29b8c');r(8,-28,1,1,'#f29b8c');r(4,-27,2,1,'#b8604c');
  if(buzz){e(-8,-40,18,8,hb);r(-8,-36,5,5,hb)}
  else{e(-9,-41,20,11,h);r(-9,-36,6,6,h);e(-10,-38,7,13,h);r(-1,-34,4,1,h);r(8,-36,3,3,h);r(4,-34,3,1,h);r(-5,-39,8,1,hl);r(-6,-38,3,1,hl);r(-9,-29,4,2,hd)}
  if(st=='bob'){e(-10,-34,8,13,h);r(-9,-24,5,2,hd)}if(st=='long'){e(-10,-35,7,20,h);r(-9,-18,4,2,hd)}if(st=='bun'){e(-10,-45,9,8,h);r(-8,-44,3,1,hl)}if(st=='pony')r(-9,-33,3,3,TIE);
  if(st=='curl'){for(const[x,y]of[[-11,-40],[-8,-43],[-3,-44],[3,-43],[7,-40],[-12,-35],[-11,-30]])e(x,y,7,7,h);r(-5,-41,3,1,hl)}
  if(st=='wave'){e(-10,-35,7,20,h);e(-12,-28,5,6,h);e(-11,-20,5,6,h);r(-9,-15,4,2,hd)}
  if(st=='mush'){r(-3,-35,13,3,h);r(-3,-33,13,1,hd);r(-9,-33,7,6,h)}
  if(st=='spiky'){r(-6,-44,3,4,h);r(-1,-45,3,5,h);r(4,-44,3,4,h);r(8,-42,2,3,h)}
  if(st=='twin')r(-11,-33,3,2,RED);if(st=='braid')r(-12,-12,4,2,RED);
  if(L.hat=='cap')r(8,-35,8,2,'#1f22a6');hat(-9,-42,19)}
 if(v=='back'){const u=o.turn;
  if(u){r(1,-14,12,5,pt);r(1,-14,12,1,ph);r(10,-10,4,9,sn);shoe(10,7,0)}else{r(-12,-12,4,5,pd);r(8,-12,4,5,pd)}
  e(-9,-16,18,8,pt);r(-8,-13,16,1,ph);e(-9,-28,18,14,t);r(-9,-21,18,8,t);stripe(-9,18);r(-9,-23,4,10,td);r(-5,-27,9,1,tl);r(6,-22,2,8,tl);r(-1,-22,1,7,td);
  if(fit=='knit')for(const x of[-6,-3,2,5])r(x,-25,1,12,td);
  if(fit=='pad')for(const y of[-22,-18,-14]){r(-9,y,18,1,td);r(-8,y-1,16,1,tl)}
  if(fit=='cardi')r(-9,-15,18,1,td);
  apron(()=>{r(-6,-27,2,9,ap);r(4,-27,2,9,ap);r(-9,-18,18,2,ap);r(-3,-19,6,4,mul(ap,.9));r(-3,-15,2,4,ap);r(1,-15,2,3,ap)});
  r(-11,-24,4,9,td);if(sS)r(-11,-19,4,4,SKs);r(-11,-16,4,2,SKs);r(7,-26,6,4,t);r(7,-23,6,1,td);r(12,-29+A_,4,5,fa);r(13,-32+A_,3,3,SK);r(14,-38+A_,1,7,'#a4673c');r(14,-40+A_,1,2,W_);
  if(L.cp){e(-12,-28,23,24,'#3a2f9c');r(-11,-14,21,8,'#3a2f9c');r(-11,-7,21,1,'#ffd166');star();r(-6,-28,12,2,'#ffd166')}if(L.wg)wing([-1,1]);
  if(fit=='hood'&&!L.cp){e(-7,-29,14,11,td);r(-5,-27,10,1,tl)}
  r(-3,-29,6,3,SKs);if(fit=='knit')r(-4,-30,8,3,tl);if(fit=='pad')r(-4,-30,8,2,td);
  if(u){e(-7,-42,18,17,SK);r(9,-34,1,3,ek);r(8,-31,2,1,'#f29b8c');r(3,-33,3,4,SKs);if(gl){const f=GF[gl]||GF.sq;r(7,-35,4,1,f);r(3,-34,5,1,f)}}
  if(buzz){if(!u)e(-10,-44,19,17,SK);e(-10,-44,u?18:19,14,hb);if(!u){r(-11,-34,2,3,SKs);r(9,-34,2,3,SKs)}}
  else{e(-11,-45,u?19:20,18,h);r(-10,-36,u?13:18,6,h);if(u){r(5,-41,5,3,h);r(6,-35,2,3,h)}else{r(-11,-34,2,3,SKs);r(9,-34,2,3,SKs)}
   r(-6,-43,9,1,hl);r(-8,-41,3,1,hl);for(const x of[-7,-3,2])r(x,-36,1,5,hd)}
  if(sf){r(-7,-29,14,3,sf);r(-7,-29,14,1,mix(sf,'#ffffff',.3));r(-5,-27,3,9,sf);r(-5,-19,3,1,W_)}
  if(st=='short')r(-7,-30,12,2,hd);
  if(st=='bob'){e(-12,-40,u?18:23,17,h);r(-9,-26,u?10:15,2,hd);r(-6,-43,9,1,hl)}
  if(st=='long'){e(-12,-40,u?18:23,26,h);r(-9,-17,u?11:16,2,hd);for(const x of[-6,-2,3])r(x,-33,1,14,hd);r(-6,-43,9,1,hl)}
  if(st=='bun'){e(-6,-52,11,10,h);r(-4,-50,4,1,hl);r(-4,-44,7,1,TIE)}if(st=='pony'){e(-5,-36,9,20,hd);e(-4,-37,8,17,h);r(-3,-37,6,2,TIE)}
  if(st=='curl'){for(const[x,y]of[[-13,-42],[-9,-46],[-3,-48],[3,-46],[6,-41],[-13,-36],[-10,-31],[-4,-30],[2,-31],[6,-36]])e(x,y,8,8,h);r(-5,-44,4,1,hl)}
  if(st=='wave'){e(-12,-40,u?18:23,26,h);e(-13,-21,7,7,h);e(-7,-19,7,7,h);e(-1,-19,7,7,h);if(!u)e(5,-21,7,7,h);for(const x of[-6,-2,3])r(x,-33,1,14,hd);r(-6,-43,9,1,hl)}
  if(st=='mush'){e(-12,-43,u?19:24,17,h);r(-10,-28,u?13:19,2,hd);r(-6,-43,9,1,hl)}
  if(st=='spiky'){r(-8,-48,3,4,h);r(-3,-49,3,5,h);r(2,-49,3,5,h);if(!u)r(6,-47,3,4,h)}
  if(st=='twin'){e(-16,-37,7,19,h);r(-13,-37,3,2,RED);if(u)e(3,-37,6,18,hd);else{e(9,-37,7,19,h);r(10,-37,3,2,RED)}}
  if(st=='braid'){for(let i=0;i<6;i++)e(-4+i%2,-33+i*4,7,5,i%2?hd:h);r(-3,-9,5,2,RED)}
  hat(-11,-46,20)}
 if(v=='front'){
  if(L.wg)wing([-1,1]);if(L.cp){e(-14,-28,28,27,'#3a2f9c');r(-13,-14,26,10,'#3a2f9c');r(-13,-5,26,1,'#ffd166');for(const[x,y]of[[-13,-18],[11,-15],[-12,-10],[11,-22]])r(x,y,2,2,'#ffd166')}
  if(st=='long'||st=='wave')e(-12,-38,24,28,hd);if(st=='pony')e(-15,-36,8,18,hd);if(st=='bun'){e(-6,-50,11,10,h);r(-4,-48,4,1,hl)}
  if(st=='twin'){e(-17,-38,7,18,h);e(10,-38,7,18,h)}
  if(fit=='hood')e(-10,-31,20,9,td);
  if(o.stand){lg(-6,-12,5,11,pd,1);lg(1,-12,5,11,pt);shoe(-7,6,1);shoe(1,6,0)}
  else{r(-8,-14,7,6,pd);r(1,-14,8,6,pt);r(1,-14,8,1,ph);r(-7,-9,5,8,snd);r(3,-9,5,8,sn);shoe(-8,6,1);shoe(3,7,0)}
  e(-9,-27,18,13,t);r(-9,-20,18,8,t);stripe(-9,18);r(-9,-22,3,10,td);r(6,-22,2,8,tl);
  if(fit=='knit'){for(const x of[-6,-3,0,3])r(x,-24,1,11,td);r(-4,-29,8,3,tl)}
  if(fit=='pad'){for(const y of[-21,-17,-14]){r(-9,y,18,1,td);r(-8,y-1,16,1,tl)}r(0,-26,1,13,G_);r(-4,-29,8,2,td)}
  if(fit=='cardi'){r(-2,-27,5,14,W_);r(-3,-27,1,14,td);r(3,-27,1,14,td);r(0,-23,1,1,G_);r(0,-19,1,1,G_)}
  if(fit=='hood'){r(-2,-26,1,5,W_);r(1,-26,1,5,W_);r(-4,-18,9,4,td)}
  apron(()=>{r(-5,-23,11,13,ap);r(-5,-23,2,13,mul(ap,.86));r(-4,-27,1,5,ap);r(4,-27,1,5,ap);r(-1,-17,5,4,mul(ap,.88));r(-2,-20,2,1,'#e8604c');r(3,-14,2,1,TIE)});
  if(L.cp){r(-8,-27,16,2,'#ffd166');r(-1,-26,3,3,'#e8453c')}
  r(-11,-23,4,7,td);if(sS)r(-11,-19,4,3,SKs);r(-10,-17,7,3,fad);r(-4,-17,3,3,SKs);e(-9,-16,11,5,'#c98d5a');r(-7,-15,1,1,'#e8604c');r(-5,-15,1,1,'#ffd166');r(-3,-14,1,1,'#3b8f7c');
  r(7,-24,5,4,t);r(10,-25,5,4,fa);r(10,-22,5,1,fad);r(14,-26+A_,3,4,SK);r(16,-31+A_,1,7,'#a4673c');r(16,-33+A_,1,2,W_);
  r(-3,-28,6,3,SKs);e(-9,-42,19,17,SK);r(-6,-27,13,1,SKs);r(-9,-34,2,4,SKs);
  if(sf){r(-7,-27,14,3,sf);r(-7,-27,14,1,mix(sf,'#ffffff',.3));r(2,-25,4,10,sf);r(2,-16,4,1,W_)}
  const a=-4+(o.look??1)*2;
  if(!gls([a-1,a+6],-34,a+3,3))for(const x of[a,a+7]){r(x,-34,2,3,ek);r(x,-34,1,1,W_)}
  r(a-2,-30,2,1,'#f29b8c');r(a+9,-30,2,1,'#f29b8c');r(a+4,-29,2,1,'#b8604c');r(a+4,-31,1,1,SKs);
  if(buzz){e(-10,-45,21,9,hb);r(-10,-41,2,5,hb);r(8,-41,2,5,hb)}
  else{e(-11,-46,22,12,h);r(-11,-40,4,8,h);r(8,-40,3,7,h);r(-7,-38,5,2,h);r(0,-38,4,1,h);r(6,-38,3,2,h);r(-6,-44,9,1,hl);r(-8,-42,3,1,hl)}
  if(st=='bob'){e(-12,-40,6,17,h);e(7,-40,5,17,h)}if(st=='long'){e(-12,-40,6,24,h);e(7,-40,5,24,h)}if(st=='pony')r(-11,-36,3,3,TIE);
  if(st=='curl'){for(const[x,y]of[[-14,-42],[-10,-47],[-4,-49],[3,-47],[7,-42],[-14,-36],[8,-36]])e(x,y,8,8,h);r(-5,-45,4,1,hl)}
  if(st=='wave'){e(-13,-40,7,24,h);e(7,-40,6,24,h);e(-15,-27,6,7,h);e(9,-25,6,7,h)}
  if(st=='mush'){r(-10,-41,21,5,h);r(-10,-37,21,1,hd);e(-12,-41,5,12,h);e(8,-41,5,12,h)}
  if(st=='spiky'){r(-8,-49,3,4,h);r(-3,-51,3,6,h);r(2,-50,3,5,h);r(6,-48,3,4,h)}
  if(st=='twin'){r(-14,-38,3,2,RED);r(12,-38,3,2,RED)}
  if(st=='braid'){e(7,-31,6,5,h);e(8,-27,6,5,hd);e(7,-23,6,5,h);e(8,-19,5,5,hd);r(9,-14,4,2,RED)}
  hat(-11,-47,22)}
 return finish(im,boost)}
const VW={sm:['front',{k:1.08}],da:['back',{k:.84}],mo:['back',{k:1.08,turn:1}],yd:['side',{k:.96},1],id:['back',{k:.84}],eg:['back',{k:1.2}],mi:['front',{k:.96,stand:1,look:0}],ha:['front',{k:.9,look:0}],su:['side',{k:.98,pose:'work'}],bo:['front',{k:1.14},1]};
const sc=a=>{const k=JSON.stringify(a.lk);if(a.sk!==k){a.sk=k;a.sc={}}return a.sc};
const get=(a,n,f)=>sc(a)[n]??=f();
const putMan=(c,im,x,y,fl)=>{x=Math.round(x);y=Math.round(y);if(fl){c.save();c.translate(x,y);c.scale(-1,1);c.drawImage(im,-OX,-OY);c.restore()}else c.drawImage(im,x-OX,y-OY)};
const frontMan=(a,sit)=>get(a,'f'+sit,()=>man(a.lk,'front',{stand:!sit,look:0}));
function face(a){return get(a,'fc',()=>{const c=mk(32,32);putMan(c.getContext('2d'),frontMan(a,0),16,52);return c.toDataURL()})}
const fimg=a=>`<img class="face" style="image-rendering:pixelated" src="${face(a)}" alt="">`;

/* ---------- 가구: 의자, 책상, 이젤 ---------- */
function chair(c,x,y,k,s,v,over){const C=s.c,D=mul(C,.66),Lt=mix(C,'#ffffff',.3),q=(a,b,w,h,f)=>R(c,x+Math.round(a*k),y+Math.round(b*k),Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)),f);
 const bk=v=='back',sd=v=='side',L=v=='sideL';
 if(over){if(!bk)return;if(s.t=='back'){q(-10,-24,20,3,C);q(-10,-24,20,1,Lt);q(-10,-18,20,2,C);q(-10,-24,2,16,D);q(8,-24,2,16,D)}if(s.t=='arm'){q(-13,-22,26,18,C);q(-13,-22,26,2,Lt);q(-11,-6,22,2,D);for(const a of[-7,0,6])q(a,-15,2,2,D)}if(s.t=='throne'){q(-12,-27,24,23,'#ffd166');q(-10,-25,20,19,'#b8302b');for(const a of[-6,0,5])q(a,-18,2,2,'#ffd166');q(-13,-30,3,5,'#ffe9a0');q(10,-30,3,5,'#ffe9a0')}return}
 if(s.t=='stool'){q(-9,-10,18,3,C);q(-9,-10,18,1,Lt);q(-9,-8,18,1,D);q(-7,-7,2,7,D);q(5,-7,2,7,D);return}
 if(s.t=='back'){if(sd||L){const m=L?6:-9;q(m,-27,3,20,D);q(m,-27,3,9,C)}else if(!bk){q(-11,-31,22,4,C);q(-11,-31,22,1,Lt);q(-11,-25,22,3,C);q(-11,-31,2,24,D);q(9,-31,2,24,D)}q(-9,-10,18,3,C);q(-9,-10,18,1,Lt);q(-9,-7,2,7,D);q(7,-7,2,7,D)}
 if(s.t=='arm'){if(sd||L){q(L?5:-12,-28,8,26,C);q(L?5:-12,-28,8,2,Lt)}else if(!bk){El(c,x-Math.round(15*k),y-Math.round(34*k),Math.round(30*k),Math.round(20*k),C);q(-15,-24,30,20,C);q(-8,-31,14,1,Lt)}q(-13,-12,26,9,C);q(-15,-16,5,14,D);q(10,-16,5,14,D);q(-15,-16,5,2,Lt);q(10,-16,5,2,Lt);q(-12,-3,3,3,'#5a3521');q(9,-3,3,3,'#5a3521')}
 if(s.t=='throne'){const Y='#ffd166',O='#c98a1e';if(sd||L){q(L?6:-11,-44,5,42,Y);q(L?6:-11,-44,5,2,'#fff1b0')}else if(!bk){q(-14,-50,28,46,O);q(-13,-49,26,44,Y);q(-10,-46,20,38,'#b8302b');for(const[a,b]of[[-6,-42],[4,-42],[-1,-37],[-6,-32],[4,-32]])q(a,b,2,2,Y);for(const a of[-15,-2,11])q(a,-56,4,8,Y);q(-1,-55,2,2,'#e8453c');q(-14,-54,2,2,'#7ce8a4');q(12,-54,2,2,'#7ce8a4')}q(-13,-12,26,5,'#d9453c');q(-13,-8,26,3,Y);q(-15,-17,4,17,Y);q(11,-17,4,17,Y);q(-15,-17,4,2,'#fff1b0');q(11,-17,4,2,'#fff1b0')}}
function desk(c,x,y,w,s){if(s.t=='none')return;const C=s.c,D=mul(C,.62),h=w>30?15:10,dp=w>30?9:6;/* x=가운데 */x=Math.round(x-w/2);
 if(s.t=='simple'){R(c,x+2,y-h,3,h,D);R(c,x+w-5,y-h,3,h,D)}
 if(s.t=='paint'){R(c,x+1,y-h,w-2,h-1,D);const n=w>30?3:2;for(let i=0;i<n;i++){const a=x+2+i*(w-3)/n;R(c,a,y-h+5,(w-3)/n-1,h-7,C);R(c,a+(w/n)/2-3,y-h+7,3,1,'#ffd166')}}
 if(s.t=='light'){R(c,x+2,y-h,3,h,'#d5d8ec');R(c,x+w-5,y-h,3,h,'#d5d8ec')}
 const T=s.t=='light'?'#dff4ff':mix(C,'#ffffff',.18);R(c,x,y-h-dp,w,dp,T);R(c,x,y-h,w,3,s.t=='light'?'#8a90b8':mul(C,.82));R(c,x,y-h-dp,w,1,'#ffffff');
 const z=y-h-dp+3,jar=X=>{R(c,X,z-5,6,6,'#dfe6f2');R(c,X,z-2,6,3,'#8fc7e8');['#a4673c','#e8604c','#ffd166'].forEach((k,i)=>R(c,X+1+i*2,z-11-i%2*2,1,7,k))};
 if(s.t=='light'){R(c,x+4,z-1,w-13,4,'#ffffff');Ln(c,x+6,z+1,x+w-14,z,1,'#7a80b0')}jar(x+w-9);
 if(s.t=='paint'){['#e8604c','#f7b32b','#2b2fd4','#3b8f7c','#d96a9b','#7b4bb7'].slice(0,w>30?6:3).forEach((k,i)=>{R(c,x+3+i*4,z-3-i%2,3,5,k);R(c,x+3+i*4,z-4-i%2,3,1,'#ffffff')})}
 else if(s.t=='simple'&&w>30){R(c,x+4,z-1,12,5,'#fffaf0');R(c,x+5,z,8,1,'#7a80b0')}}
function easel(c,x,y,w,h,m,kind,sk,leg,s){const g=s.t=='gold',C=g?'#ffd166':s.c,D=g?'#c98a1e':mul(C,.62),b=y-leg,hw=w>>1;
 for(const q of[-1,1])Ln(c,x+q*(hw-3),b-(h>>1),x+q*(hw+1),y+(sk?sk*q*3:0),2,D);
 if(s.t=='big'&&!sk){R(c,x-hw+3,b-h-9,3,h+9+leg,C);R(c,x+hw-6,b-h-9,3,h+9+leg,C);R(c,x-hw+3,b-h-6,w-6,3,D);R(c,x-hw-4,y-3,w+8,3,C);R(c,x+hw,b+5,5,2,'#8a90b8')}
 if(s.t=='big'&&sk){Ln(c,x-hw+4,b-h-6+(sk>0?0:8),x-hw+4,y-2,3,C);Ln(c,x+hw-6,b-h-6+(sk>0?8:0),x+hw-6,y-2,3,C)}
 if(kind=='front')R(c,x-1,b-h-(g?9:5),3,h+leg,C);
 const p=mk(w,h),q=p.getContext('2d');q.imageSmoothingEnabled=false;R(q,0,0,w,h,g?'#8a5a1c':'#2d2440');
 if(kind=='front'){R(q,1,1,w-2,h-2,g?'#ffd166':'#fffaf0');if(m)q.drawImage(m,2,2,w-4,h-4)}else{R(q,1,1,w-2,h-2,g?'#f0c050':'#d9b184');R(q,5,5,w-10,h-10,'#efe3cb');R(q,hw-1,1,3,h-2,'#c4976a');R(q,1,(h>>1)-1,w-2,3,'#c4976a')}
 if(sk){for(let i=0;i<w;i++)c.drawImage(p,i,0,1,h,x-hw+i,b-h-Math.floor(w*.15)+Math.floor((sk>0?i:w-1-i)*.3),1,h);const z=Math.floor(w*.15)*sk;Ln(c,x-hw-2,b-z,x+hw+2,b+z,3,mul(C,1.05))}
 else{c.drawImage(p,x-hw,b-h);R(c,x-hw-2,b,w+4,3,mix(C,'#ffffff',.12));R(c,x-hw-2,b+3,w+4,1,D)}
 if(kind=='back')R(c,x,b-h-4,3,h+leg+6,D);
 if(g){const z=sk?6:0;R(c,x-3,b-h-12+z,7,6,'#ffd166');R(c,x-1,b-h-14+z,3,10,'#fff1b0');R(c,x-1,b-h-10+z,3,3,'#e8453c')}}

const pp=a=>a.pf.ph?`<img class="pp" src="${a.pf.ph}" alt="${a.n} 프로필 사진">`:`<img class="pp px" style="--pb:${a.lk.t}55" src="${face(a)}" alt="${a.n} 캐릭터">`;
const tags=a=>a.pf.top.length?`<span class="tags">${a.pf.top.map(t=>`<i>${esc(t)}</i>`).join('')}</span>`:'';

/* ---------- 꾸미기: 출석 10일마다 하나, 뒤로 갈수록 좋은 것 ---------- */
const IT=[[10,'beret','빨간 베레모','hat'],[20,'back','등받이 의자','ch'],[30,'rug','둥근 러그','rm',[80,103]],[40,'straw','밀짚모자','hat'],[50,'paint','물감 서랍 책상','dk'],[60,'plant','큰 화분','rm',[147,88]],[70,'big','대형 이젤','ez'],[80,'santa','산타 모자','hat'],[90,'pot','커피포트','rm',[27,78]],[100,'sp','줄무늬 옷','me'],[110,'arm','안락의자','ch'],[120,'flower','꽃 화관','hat'],[130,'win','2호선 창문','rm',[42,52]],[140,'cat','감자 방석','rm',[50,109]],[150,'light','라이트박스 책상','dk'],[160,'star','별밤 벽지','rm'],[170,'wizard','마법사 모자','hat'],[180,'fire','벽난로','rm',[122,74]],[190,'wg','날개','me'],[200,'gold','금테 액자','rm'],[210,'gez','황금 이젤','ez'],[220,'throne','왕의 의자','ch'],[230,'crown','왕관','hat'],[240,'cp','별빛 망토','me'],[250,'aur','오로라와 금가루','rm']].map(([n,id,t,g,p])=>({n,id,t,g,p}));
const FREE={ch:[['stool','나무 스툴']],dk:[['none','책상 없음'],['simple','작은 책상']],ez:[['wood','기본 이젤']],rm:[]};
const WC={c0:['#dfe3ff','#c98d5a'],c1:['#ffd9c2','#9c9fb4'],c2:['#c9ecd8','#b98a63'],c3:['#f7d0e0','#a5673f'],st:['#fff3dc','#a5673f']};
const WOOD=['#b87b4a','#6e4526','#f4ead6','#3a3d5c','#2b2fd4','#e8604c','#4cae6c','#f0a9c4'];
const HC=['#2f2836','#5d3a2a','#8a4e2c','#c0502f','#e0ac4a','#f3e2b0','#a3a9c2','#5d3a72','#2b5a8a','#e58fb0'],TC=['#2b2fd4','#e8604c','#3b8f7c','#f0b63c','#8c7bd6','#d96a9b','#4a7fd1','#b9b2a2','#2a2a44','#ffffff'],SC_=['#ffe0c4','#f8cda8','#dca27a','#9c6644'],AP=['','#f6ecd8','#2a2a44','#e8604c','#7ce8a4','#ffd166'];
const STY=[['short','짧은 머리'],['bob','단발'],['long','긴 머리'],['bun','올림머리'],['pony','묶은 머리'],['curl','곱슬']];
const LK={sm:['#2f2836','short','#2b2fd4','gl',{o:'hood'}],da:['#8a4e2c','bob','#e8604c','wg cp',{o:'cardi',sh:'boot',hat:'crown'}],mo:['#e0ac4a','bun','#3b8f7c','sp',{hat:'straw'}],yd:['#5d3a72','wave','#4cae6c','wg',{gl:'round',o:'knit',hat:'flower'}],id:['#2f2836','spiky','#f0b63c','',{o:'pad',sf:'#e8453c'}],eg:['#2b5a8a','pony','#d96a9b','',{o:'hood',sh:'rain'}],mi:['#c0502f','curl','#4a7fd1','',{gl:'half',o:'knit',hat:'santa'}],ha:['#2f2836','braid','#8c7bd6','beret',{o:'cardi'}],su:['#5d3a2a','mush','#b9b2a2','',{o:'pad',sh:'boot'}],bo:['#a3a9c2','twin','#e58fb0','beanie',{o:'knit',sf:'#f7b32b'}]};
const DK={sm:[39,'c0',['rug'],'back 0','simple 0','wood 0'],da:[251,'star',['rug','fire','gold','aur'],'throne 0','light 2','gez 0'],mo:[112,'st',['plant','rug'],'arm 6','paint 0','big 1'],ha:[23,'c2',[],'back 1','simple 1','wood 0'],yd:[203,'star',['rug','win','cat','gold'],'arm 7','light 2','big 4'],id:[52,'c1',['rug'],'back 5','paint 5','wood 3'],eg:[8,'c3',[],'stool 7','simple 2','wood 2'],mi:[141,'st',['win','pot','rug','cat'],'arm 4','paint 2','big 0'],su:[31,'c1',['rug'],'back 3','none 0','wood 1'],bo:[93,'c3',['pot','rug','plant'],'back 2','paint 7','big 2']};
const part=s=>{const[t,c]=s.split(' ');return{t:t=='gez'?'gold':t,c:WOOD[c]}};
/* 서버에서 온 값은 그대로 믿지 않는다 — 색·주소·숫자는 모양을 확인하고, 아니면 기본값을 쓴다 */
const COL=/^#[0-9a-f]{6}$/i,col=(v,d)=>COL.test(v)?v:d,txt=(v,n=200)=>typeof v=='string'?v.slice(0,n):'',url=v=>typeof v=='string'&&/^https:\/\/[^"'<>\s]+$/.test(v)?v:'',nm=v=>txt(v,8).replace(/[<>&"']/g,''),hm=ts=>{const d=new Date(ts);return p2(d.getHours())+':'+p2(d.getMinutes())};
const blankPf=()=>({intro:'',top:[],qa:QS.map(()=>''),ph:'',fun:{},port:[]});
function cleanRoom(a,d={}){const[h,st,tc]=LK[a.id],L=d.lk||{},D=d.deco||{},F=d.pf||{},pt=(v,t0)=>({t:txt(v?.t,12)||t0,c:col(v?.c,WOOD[0])});
 a.med=txt(d.med,40);a.msg=txt(d.msg,40);a.sinceTs=+d.sinceTs||0;a.in=d.in===true&&key(new Date(a.sinceTs))==key(new Date());a.since=a.in?hm(a.sinceTs):'';a.cnt=Math.max(0,d.cnt|0);a.last=txt(d.last,10);
 a.lk={h:col(L.h,h),st:txt(L.st,10)||st,t:col(L.t,tc),sk:col(L.sk,'#f8cda8'),ap:L.ap===''?'':col(L.ap,'#f6ecd8'),gl:txt(L.gl,8),hat:txt(L.hat,10),sp:!!L.sp,wg:!!L.wg,cp:!!L.cp,o:txt(L.o,8)||'tee',pt:txt(L.pt,8)||'long',pc:col(L.pc,'#454a72'),sh:txt(L.sh,8)||'snk',sc:col(L.sc,'#2b2fd4'),sf:col(L.sf,'')};
 const pos={};for(const k in D.pos||{}){const v=D.pos[k];if(Array.isArray(v)&&v.length==2&&v.every(Number.isFinite))pos[txt(k,10)]=[v[0]|0,v[1]|0]}
 a.deco={w:WC[D.w]||D.w=='star'?D.w:'c0',on:(Array.isArray(D.on)?D.on:[]).filter(i=>IT.some(q=>q.id==i)),pos,ch:pt(D.ch,'stool'),dk:pt(D.dk,'simple'),ez:pt(D.ez,'wood')};
 const fun={};for(const k in F.fun||{})if(FUN[k]&&/^\d+$/.test(k)&&F.fun[k])fun[k]=txt(F.fun[k],200);
 a.pf={intro:txt(F.intro,60),top:(Array.isArray(F.top)?F.top:[]).map(v=>txt(v,20)).filter(Boolean).slice(0,6),qa:QS.map((_,i)=>txt(F.qa?.[i],300)),ph:url(F.ph),fun,port:(Array.isArray(F.port)?F.port:[]).map(w=>({id:txt(w?.id,40),src:url(w?.src),t:'대표 작품'})).filter(w=>w.src).slice(0,10)};
 const pl={};for(const k in d.plan||{}){const v=d.plan[k];if(/^\d{4}-\d\d-\d\d$/.test(k)&&Array.isArray(v)&&v.every(Number.isFinite))pl[k]=[v[0]|0,v[1]|0]}P[a.id]=pl}
function person(s){const[f,sl]=SEAT[s.seat],a={id:s.seat,uid:s.uid,f,s:sl,name:s.name,works:[],shows:[],memos:[],ask:[]};cleanRoom(a,s.data);a.n=nm(s.data?.n)||nm(s.name)||'작가';return a}
for(const s of init.seats)if(SEAT[s.seat])A.push(person(s));
/* 기록·좋아요·커피타임·질문은 표가 따로다. 받을 때마다 통째로 다시 맞춘다 */
function applyShared(S){const U=Object.fromEntries(A.map(a=>[a.uid,a])),L={},old=Object.fromEntries(cofs.map(c=>[c.id,c]));
 for(const l of S.likes||[]){const a=U[l.user_id];if(a)(L[l.post_id]||=[]).push(a.id)}
 for(const a of A){a.works=[];a.shows=[];a.memos=[];a.ask=[]}
 for(const p of S.posts||[]){const a=U[p.user_id];if(!a)continue;const b=p.body||{},o={id:p.id,t:txt(b.t,200),at:+new Date(p.created_at)||0};
  if(p.kind=='work'){o.src=url(p.photo_url);if(!o.src)continue;o.pub=b.pub===true;o.likes=L[p.id]||[];const c=(Array.isArray(b.cats)?b.cats:[]).filter(i=>i===0||i===1||i===2);if(c.length)o.cats=c;a.works.push(o)}
  else if(p.kind=='show'){o.src=url(p.photo_url);if(!o.src||!/^\d{4}-\d\d-\d\d$/.test(b.a)||!/^\d{4}-\d\d-\d\d$/.test(b.b))continue;o.w=txt(b.w,40);o.a=b.a;o.b=b.b;a.shows.push(o)}
  else a.memos.push(o)}
 for(const a of A)for(const k of['works','shows','memos'])a[k].sort((x,y)=>y.at-x.at);
 cofs=(S.coffee||[]).map(c=>{const h=U[c.user_id];return h&&{id:c.id,by:h.id,ts:+new Date(c.at)||0,t:txt(c.text,16)||'커피타임 할 사람!',join:[h.id,...(S.joins||[]).filter(j=>j.coffee_id==c.id&&U[j.user_id]&&U[j.user_id]!==h).map(j=>U[j.user_id].id)],done:old[c.id]?.done}}).filter(Boolean);
 for(const q of S.asks||[]){const a=U[q.to_user];if(a)a.ask.push({id:q.id,by:U[q.from_user]?.id||'',q:txt(q.q,200),a:txt(q.a,200)})}}
const SETP={me:[72,103],ez:[114,98],dk:[28,101]};
const at_=(a,i)=>a.deco.pos[i.id]||i.p||SETP[i.id],has=(a,id)=>a.deco.on.includes(id);
const RW=160,RH=112;
function glow(c,x,y,r,col){const q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,col);q.addColorStop(1,'transparent');c.fillStyle=q;c.fillRect(x-r,y-r,r*2,r*2)}
const steam=(c,x,y,T)=>{for(let i=0;i<5;i++){const u=(T*.45+i/5)%1;c.globalAlpha=(1-u)*.75;const s=u<.35?2:3;R(c,x+Math.sin(u*7+i)*3,y-u*24,s,s,'#fff')}c.globalAlpha=1};
const coach=(c,x,y)=>{R(c,x,y,60,11,'#eef1f5');R(c,x,y+7,60,2,'#1fa652');for(let k=0;k<6;k++)R(c,x+3+k*10,y+2,6,4,'#34406e')};
function room(cv,a,T,zoom){const c=cv.getContext('2d'),w=a.deco.w;cv.width=zoom?110:RW;cv.height=zoom?77:RH;c.imageSmoothingEnabled=false;if(zoom){const m=at_(a,{id:'me'});c.translate(Math.max(-50,Math.min(0,55-m[0])),Math.max(-35,Math.min(0,73-m[1])))}
 const[wl,fl]=WC[w]||['#1c1f5e','#5b4a8c'];R(c,0,0,RW,70,wl);
 if(w=='st')for(let x=0;x<RW;x+=16){R(c,x,0,8,70,'#f2a65a');R(c,x+3,0,2,70,'#ffd9a8')}
 if(w=='star'){for(let y=38;y<70;y+=4)R(c,0,y,RW,4,['#23266c','#2c2b7a','#3a3189','#4a3a98','#5c4aa8','#6f5bb6','#8470c2','#9a86ce'][(y-38)/4]);for(let i=0;i<56;i++){const b=Math.sin(T*2+i*1.7);R(c,(i*53)%RW,(i*31)%57,b>.6?2:1,b>.6?2:1,b>0?'#fff':'#a9a6ff')}const s=(T*.3)%1;if(s<.3)for(let i=0;i<10;i++)R(c,24+s*320-i*2,6+s*80-i,1,1,'#fff6c8');El(c,136,8,16,16,'#fff1cf')}
 R(c,0,66,RW,3,'#fff');R(c,0,69,RW,43,fl);for(let y=69,z=6;y<RH;y+=z,z+=2){R(c,0,y,RW,1,'rgba(20,15,50,.22)');for(let x=(y*13)%40;x<RW;x+=48)R(c,x,y,1,z,'rgba(20,15,50,.22)')}
 const p=k=>at_(a,{id:k}),sh=(x,y,q)=>El(c,Math.round(x-q/2),y-3,q,6,'rgba(20,15,50,.28)'),d=a.deco,M=p('me'),E_=p('ez'),K=p('dk'),D=[
  [M[1],()=>{sh(M[0],M[1],34);chair(c,M[0],M[1],1,d.ch,'front');putMan(c,frontMan(a,1),M[0],M[1]+(still?0:Math.floor(T*1.2)%2&&0))}],
  [E_[1],()=>{sh(E_[0],E_[1],40);easel(c,E_[0],E_[1],42,38,work(a),'front',0,16,d.ez);if(d.ez.t=='gold')for(let i=0;i<5;i++)if(Math.sin(T*4+i*2)>.3)R(c,E_[0]-22+i*10,E_[1]-60+(i*17)%44,2,2,'#fff6c8')}],
  [K[1],()=>{if(d.dk.t!='none')sh(K[0],K[1],46);desk(c,K[0],K[1],44,d.dk);if(d.dk.t=='light')glow(c,K[0]-4,K[1]-24,26,'rgba(170,225,255,.5)')}]];
 for(const i of IT)if(i.p&&has(a,i.id)){const[x,y]=at_(a,i);D.push([i.id=='win'?0:i.id=='rug'?1:y,()=>{
  if(i.id=='win'){c.save();c.beginPath();c.rect(x-23,y-32,45,29);c.clip();R(c,x-23,y-32,46,30,'#8fd3f5');for(let k=0;k<7;k++)R(c,x-23+k*7,y-10-(k*5)%7,6,20,'#8bb4cf');const t=(T*26)%200-90;coach(c,x+t,y-20);coach(c,x+t-62,y-20);R(c,x-23,y-8,46,2,'#5c61a8');c.restore()}
  spr(c,'it_'+i.id,x,y);
  if(i.id=='pot')steam(c,x-5,y-44,T);
  if(i.id=='fire'){for(let k=0;k<7;k++){const h=8+Math.sin(T*9+k*2)*4+(3-Math.abs(k-3))*3;R(c,x-10+k*3,y-8-h,3,h,'#ff7a3c');R(c,x-10+k*3,y-8-h*.55,3,h*.55,'#ffd166')}glow(c,x,y-10,40,`rgba(255,140,60,${.38+Math.sin(T*8)*.06})`)}}])}
 D.sort((p,q)=>p[0]-q[0]).forEach(d=>d[1]());
 if(has(a,'aur')){for(let x=0;x<RW;x+=2){const y=8+Math.sin(x/17+T*.8)*6+Math.sin(x/7-T)*2;[['124,232,164',.5],['120,200,255',.36],['196,130,255',.3]].forEach(([q,o],k)=>R(c,x,y+k*7,2,9,`rgba(${q},${o})`))}for(let i=0;i<26;i++){const u=(T*.2+i*.137)%1,b=Math.sin(T*5+i),x=(i*41)%RW,y=u*RH;R(c,x,y,1,1,'#ffe27a');if(b>.4){R(c,x-1,y,3,1,'#ffd166');R(c,x,y-1,1,3,'#fff6c8')}}}
 if(has(a,'gold')){for(const[q,k]of[[0,'#8a5a1c'],[1,'#ffd166'],[2,'#fff1b0'],[3,'#e0a030'],[4,'#8a5a1c']]){c.strokeStyle=k;c.strokeRect(q+.5,q+.5,RW-1-q*2,RH-1-q*2)}for(const[x,y]of[[0,0],[RW-10,0],[0,RH-10],[RW-10,RH-10]]){R(c,x,y,10,10,'#8a5a1c');R(c,x+1,y+1,8,8,'#ffd166');R(c,x+3,y+3,4,4,'#e8453c');R(c,x+3,y+3,2,2,'#ffb0a8')}R(c,(T*60)%520,1,9,2,'#fff')}}
const seats=()=>qa('canvas[data-seat]').forEach(c=>{const a=by(c.dataset.seat),h=HM[a.id],x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(low,Math.max(X0,Math.min(X0+200,X0+h.x-60)),Math.max(Y0(a.f)+4,WY(a.f)+h.y-70),120,84,0,0,120,84)});
const rooms=()=>qa('canvas[data-r]').forEach(c=>{if(c.offsetParent)room(c,by(c.dataset.r),still?0:performance.now()/1e3,c.id=='deco'&&ZC.includes(cat_))});

/* ---------- 건물 ---------- */
const W=360,H=566,ST=276,Y0=f=>58+(3-f)*142,WY=f=>Y0(f)+82,X0=20;
/* 작가마다 자리, 방향, 앞뒤 거리. pre/post 는 몸 뒤/앞에 놓이는 가구 */
const HM={sm:{x:44,y:43,l:[56,40]},da:{x:107,y:21,l:[112,14],a:[109,-24,26,24]},mo:{x:160,y:44,l:[182,38],sk:1,py:36},yd:{x:52,y:27,l:[52,22],b:[19,4,16,7]},id:{x:90,y:20,l:[96,18],a:[92,-23,24,22]},eg:{x:138,y:49,l:[144,44],a:[142,-11,36,34],py:38},mi:{x:222,y:24,l:[222,22],w:[156,-60,14,14],q:34,tx:14},ha:{x:95,y:17,l:[88,22],b:[82,12,22,6],q:26},su:{x:148,y:24,l:[158,20]},bo:{x:232,y:46,l:[224,44],w:[196,-62,16,16]}};
HM.sm.w=[68,-62,16,16];
/* 작업실 자리의 가구. e:이젤 c:의자 d:작은 책상 */
const FN={sm:{c:[44,43,1.1,'front'],E:[76,49,34,34,'back',-1,13],d:[13,48]},da:{e:[122,13,30,28,'front',0,11],c:[107,21,.85,'back'],d:[84,17]},mo:{e:[192,36,38,44,'front',1,12],c:[160,44,1.1,'back'],d:[131,45]},yd:{c:[52,27,1,'sideL']},id:{e:[104,12,28,26,'front',0,11],c:[90,20,.85,'back'],d:[68,17]},eg:{e:[160,38,40,38,'front',0,13],c:[138,50,1.2,'back'],d:[110,49]},ha:{c:[95,17,.9,'front']},su:{d:[124,22]},mi:{},bo:{c:[232,46,1.14,'front'],E:[198,50,34,32,'back',1,13],d:[260,48]}};
const FX=30,FY=100;
function furn(a){const d=a.deco,m=work(a),k=JSON.stringify([d.ch,d.dk,d.ez])+(m?m.width:0)+(a.works[0]?.id||0)+vis;if(a.fk===k)return a.fu;a.fk=k;const F=FN[a.id],L=()=>{const c=mk(380,170),x=c.getContext('2d');x.imageSmoothingEnabled=false;x.translate(FX,FY);return[c,x]};
 const[p,x]=L(),[q,y]=L();if(F.e)easel(x,...F.e.slice(0,4),m,...F.e.slice(4),d.ez);if(F.c){chair(x,F.c[0],F.c[1],F.c[2],d.ch,F.c[3]);chair(y,F.c[0],F.c[1],F.c[2],d.ch,F.c[3],1)}if(F.E)easel(y,...F.E.slice(0,4),m,...F.E.slice(4),d.ez);if(F.d)desk(y,F.d[0],F.d[1],22,d.dk);
 return a.fu=[finish(p,1.22,0),finish(q,1.22,0)]}
const low=mk(W,H),g=low.getContext('2d'),Lc=mk(W,H),lg=Lc.getContext('2d'),bg=mk(W,H),em=mk(W,H);
/* 서울의 월별 해 뜨고 지는 시각(대략, 분). 40분 전후로 노을이 섞입니다 */
const SUN=[[465,1055],[440,1090],[400,1120],[355,1145],[320,1175],[310,1195],[320,1190],[345,1165],[370,1120],[395,1075],[430,1040],[455,1035]];
let mode='지금',sky='',mixd=0;
function phase(){const d=new Date,[r,s]=SUN[d.getMonth()],m={지금:d.getHours()*60+d.getMinutes(),아침:r+12,낮:(r+s)/2,노을:s-6,밤:s+240}[mode]%1440;
 const e=m<(r+s)/2?m-r:s-m,cl=v=>Math.max(0,Math.min(1,v));return{n:cl(-e/40),d:cl(e/50),u:1-cl(-e/40)-cl(e/50),am:m<(r+s)/2,m,r,s}}
function mkSky(){const p=phase(),k=[p.n.toFixed(2),p.d.toFixed(2),p.am,Math.round(p.m/6)].join();if(k==sky)return;sky=k;lit='';mixd=p;
 for(const[c,q]of[[bg,'bg_'],[em,'em_']]){const x=c.getContext('2d');x.clearRect(0,0,W,H);let first=1;x.globalAlpha=1;const L=[['night',p.n],['dusk',p.u],['day',p.d]].filter(v=>v[1]>0);let sum=0;for(const[n,w]of L){sum+=w;x.globalAlpha=w/sum;x.drawImage(IM[q+n],0,0)}x.globalAlpha=1}
 if(p.n<.6){const x=bg.getContext('2d'),u=(p.m-p.r)/(p.s-p.r),sx=30+u*300,sy=34-Math.sin(Math.max(0,Math.min(1,u))*Math.PI)*20;if(sx>268||sx<36){x.fillStyle=p.d>.5?'#fff6c8':'#ffd98a';x.beginPath();x.arc(sx,sy+4,10,0,7);x.fill()}}}
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],lamps={};
function lampImg(id,Ls){return lamps[id]??=(()=>{const c=mk(320,136),x=c.getContext('2d'),I=x.createImageData(320,136),D=I.data;for(let y=0;y<136;y++)for(let X=0;X<320;X++){const o=(y*320+X)*4,b=BAY[(y%4)*4+X%4]/16;let r=0,G=0,B=0;for(const[lx,ly,R_,cr,cg,cb,ky,k]of Ls){let v=1-Math.hypot(X-lx,(y-ly)*ky)/R_;if(v<=0)continue;v=Math.floor(Math.pow(v,1.15)*k*7+b)/7;r+=v*cr;G+=v*cg;B+=v*cb}D[o]=r*209;D[o+1]=G*209;D[o+2]=B*209;D[o+3]=255}x.putImageData(I,0,0);return c})()}
const lampOf=a=>{const[x,y]=HM[a.id].l;return lampImg(a.id,[[x,62,70,.7,.53,.27,.8,1],[x,16,32,.4,.3,.14,1,1],[x,82+y,48,.45,.32,.15,2,.9]])};
const WN={3:[[14,44],[94,52]],2:[[10,48],[84,48]],1:[[140,48]]};let lit='';
function light(on){const k=on.join()+sky;if(k==lit)return;lit=k;const p=mixd,m=(a,b,c)=>Math.round((a*p.n+b*p.u+c*p.d)*209);
 lg.globalCompositeOperation='source-over';lg.globalAlpha=1;lg.fillStyle='#fff';lg.fillRect(0,0,W,H);
 for(const f of FL){lg.fillStyle=`rgb(${m(.5,.74,.92)},${m(.45,.6,.92)},${m(.68,.72,.98)})`;lg.fillRect(X0,Y0(f),320,136);lg.save();lg.beginPath();lg.rect(X0,Y0(f),320,136);lg.clip();lg.globalCompositeOperation='lighter';
  const pw=p.d*1+p.u*.9;if(pw>.05){lg.globalAlpha=Math.min(1,pw);lg.fillStyle=p.u>.5?'#6a3a14':'#40381c';const s=p.am?1:-1;for(const[x,w]of WN[f])for(const o of[0,w/2+1]){const q=X0+x+o,z=WY(f),v=w/2-3,t=p.u>.5?46:26;lg.beginPath();lg.moveTo(q+s*8,z+5);lg.lineTo(q+v+s*8,z+5);lg.lineTo(q+v+s*(8+t)+4,z+44);lg.lineTo(q+s*(8+t),z+44);lg.fill()}}
  lg.globalAlpha=1-p.d*.72;const ex={3:[[240,112,54,.5,.36,.2,1.3,1]],1:[[70,112,64,.42,.34,.3,1.3,1]]}[f];if(ex)lg.drawImage(lampImg('x'+f,ex),X0,Y0(f));
  for(const a of A)if(a.f==f&&on.includes(a.id))lg.drawImage(lampOf(a),X0,Y0(f));lg.restore()}}

const ag={},cats=[{x:236,f:3,y:2},{x:96,f:1,y:47},{x:200,f:2,y:48}].map((c,i)=>({...c,i,t:6+i*3,pose:i?'up':'zz',dir:1,tx:c.x}));
const home=a=>({f:a.f,x:HM[a.id].x,y:HM[a.id].y});
function put(a){ag[a.id]={...home(a),q:[],pose:'sit',dir:1,t:4+Math.random()*14,al:1,say:null}}
function to(c,f,x,y){const l=26+Math.random()*7;c.q.push({y:l});if(c.lf!==f){c.q.push({x:ST},{y:3});const s=Math.sign(f-c.lf);for(let i=c.lf;i!==f;i+=s)c.q.push({cl:s,t:0});c.q.push({y:l})}c.q.push({x},{y});c.lf=f}
const TALK=['물감 섞는 중','잠깐 쉬기','여기 색 어때요','붓 빨러 갑니다','눈 좀 풀고','화분 물 주기'];
function wander(a){const c=ag[a.id];c.lf=c.f;const o=A.filter(b=>b!==a&&ag[b.id]&&ag[b.id].pose=='sit'),z=Math.random();
 if(z<.45){to(c,3,212,46);c.q.push({w:4.5,pose:'cup',dir:1,say:Math.random()<.6?'커피 한 잔':''})}
 else if(z<.75&&o.length){const b=o[Math.floor(Math.random()*o.length)],h=home(b);to(c,b.f,Math.max(14,h.x-26),h.y+2);c.q.push({w:4,pose:'stand',dir:1,say:TALK[Math.floor(Math.random()*3)]})}
 else{to(c,a.f,a.f==1?40:a.f==2?238:30,a.f==1?46:44);c.q.push({w:3,pose:'stand',dir:a.f==2?1:-1,say:TALK[Math.random()<.6?5:4]})}
 back(a)}
function back(a){const c=ag[a.id],h=home(a);to(c,h.f,h.x,h.y);c.q.push({sit:1})}
function arrive(a){if(still)return put(a);ag[a.id]={f:1,lf:1,x:24,y:3,q:[{w:.5,pose:'stand'}],pose:'stand',dir:1,al:0,t:0};back(a);ag[a.id].q.push({say:'왔습니다'})}
function redirect(a){const c=ag[a.id],s=c.q[0];c.q=s&&'cl'in s?[s]:[];c.lf=c.f+(s&&'cl'in s?(s.cl>0?1:s.t?0:-1):0);return c}
function leave(a){const c=ag[a.id];if(!c)return;if(still){delete ag[a.id];return}redirect(a);c.say={s:'먼저 갈게요',t:2.5};to(c,1,24,3);c.q.push({bye:1})}
function step(dt){for(const a of A){const c=ag[a.id];if(!c)continue;c.al=Math.min(1,c.al+dt*3);if(c.say&&(c.say.t-=dt)<0)c.say=null;
  const s=c.q[0];if(!s){c.t-=dt;if(c.t<0)wander(a);continue}
  const go=(k,v)=>{const d=v-c[k],m=dt*(k=='x'?46:28);c.pose='walk';if(k=='x'&&d)c.dir=Math.sign(d);if(Math.abs(d)<=m){c[k]=v;c.q.shift()}else c[k]+=Math.sign(d)*m};
  if('x'in s)go('x',s.x);else if('y'in s)go('y',s.y);
  else if('cl'in s){if(!s.t&&s.cl<0)c.f--;s.t+=dt/1.7;const u=s.cl>0?s.t:1-s.t;c.pose='walk';c.dir=s.cl;c.x=ST+4+u*28;c.y=3-u*66;c.al=Math.min(1,(1-u)*4);if(s.t>=1){if(s.cl>0)c.f++;c.x=ST;c.y=3;c.al=s.cl>0?0:1;c.q.shift()}}
  else if('w'in s){c.pose=s.pose;if(s.dir)c.dir=s.dir;if(s.say){c.say={s:s.say,t:3};s.say=''}if((s.w-=dt)<0)c.q.shift()}
  else if(s.sit){c.pose='sit';c.dir=1;c.t=12+Math.random()*24;c.q.shift()}
  else if(s.say){c.say={s:s.say,t:3};c.q.shift()}
  else if(s.bye)delete ag[a.id]}
 for(const c of cats){if(c.say&&(c.say.t-=dt)<0)c.say=null;if(c.pose=='walk'){const d=c.tx-c.x;c.dir=Math.sign(d)||1;c.x+=c.dir*dt*20;c.y+=(47-c.y)*dt;if(Math.abs(d)<1){c.pose=Math.random()<.5?'zz':'up';c.t=5+Math.random()*9}}else if((c.t-=dt)<0){c.pose='walk';c.tx=24+Math.random()*180}}}

const map=$('map'),G=map.getContext('2d'),work=a=>{const w=vis?a.works.find(w=>w.pub):a.works[0];return w&&(w.src?photo(w):art(w.k,w.s))};
const flakes=Array.from({length:110},(_,i)=>[(i*137)%W,(i*89)%H,6+i%9,i%4?1:2]);
function paintScene(T,empty){mkSky();g.imageSmoothingEnabled=false;g.drawImage(bg,0,0);const on=empty?[]:A.filter(a=>ag[a.id]&&a.in).map(a=>a.id),D={3:[],2:[],1:[]};
 const pic=(m,x,y,w,h)=>m&&g.drawImage(m,X0+x,y,w,h);
 for(const a of A){const h=HM[a.id],z=WY(a.f),m=work(a),q=D[a.f];
  (vis?a.works.filter(w=>w.pub):a.works).slice(0,3).forEach((w,i)=>{const m2=w.src?photo(w):art(w.k,w.s),x=X0+h.x-18+i*12,y=z-23;R(g,x-1,y-1,12,12,'#fffaf0');if(m2)g.drawImage(m2,x,y,10,10);R(g,x+4,y-2,2,2,'#e8453c')});
  if(h.w)pic(m,h.w[0],z+h.w[1],h.w[2],h.w[3]);
  const[fp,fq]=furn(a);q.push([h.py||h.y-.5,()=>g.drawImage(fp,X0-FX,z-FY)],[h.y+.4,()=>g.drawImage(fq,X0-FX,z-FY)]);
  if(S[a.id+'1'])q.push([h.q||h.y+.5,()=>{spr(g,a.id+'1',X0,z);if(h.b)pic(m,h.b[0],z+h.b[1],h.b[2],h.b[3])}]);
  const c=!empty&&ag[a.id];if(!c||c.al<=0)continue;const i=A.indexOf(a);
  D[c.f].push([c.y,()=>{const y=WY(c.f)+c.y;g.globalAlpha=c.al;if(c.y>=0)R(g,X0+c.x-9,y-1,19,3,'rgba(20,15,50,.35)');
   if(c.pose=='sit'){const v=VW[a.id],n=still?0:[0,1,0,2][Math.floor(T*2.4+i*1.7)%4];putMan(g,get(a,'m'+n,()=>man(a.lk,v[0],{...v[1],ar:[0,-2,1][n]},1.22)),X0+c.x,y,v[2])}
   else{const n=c.pose=='walk'?['w0','stand','w1','stand'][Math.floor(T*7)%4]:c.pose;putMan(g,get(a,n,()=>man(a.lk,'side',{pose:n},1.22)),X0+c.x,y,c.dir<0)}g.globalAlpha=1}])}
 D[3].push([12,()=>spr(g,'pl3',X0,WY(3))],[49,()=>{spr(g,'cof',X0,WY(3));steam(g,X0+235,WY(3)+6,T)}]);D[2].push([47,()=>spr(g,'pl2',X0,WY(2))]);D[1].push([50,()=>spr(g,'pl1',X0,WY(1))]);
 if(!empty)for(const c of cats)D[c.f].push([c.y+8,()=>spr(g,'c'+c.i+(c.pose=='zz'?'zz':'up'),X0+c.x,WY(c.f)+c.y-(c.pose=='walk'?Math.floor(T*6)%2:0),c.dir<0)]);
 for(const f of FL)D[f].sort((a,b)=>a[0]-b[0]).forEach(d=>d[1]());
 light(on);g.globalCompositeOperation='multiply';g.drawImage(Lc,0,0);g.globalCompositeOperation='source-over';
 g.drawImage(em,0,0);for(const a of A)if(on.includes(a.id))R(g,X0+HM[a.id].l[0]-6,Y0(a.f)+14,13,2,'#fff0b8');
 /* 앞을 지나는 2호선 */
 const ty=522,tx=still?-20:((T*70)%1150)-440;R(g,0,560,W,6,'#4a4580');for(let c=0;c<2;c++){const x=tx+c*214;R(g,x,ty,210,40,'#e4e8f4');R(g,x,ty,210,3,'#fff');R(g,x,ty+24,210,6,'#1fa652');R(g,x,ty+35,210,5,'#8d90b4');R(g,x+210,ty+8,4,28,'#4a4f78');for(let i=0;i<6;i++){const X=x+8+i*33;if(i%2){R(g,X,ty+5,24,30,'#c5cadd');R(g,X+11,ty+5,1,30,'#6a6d94');R(g,X+2,ty+8,8,13,'#ffe2a0');R(g,X+13,ty+8,8,13,'#ffe2a0');R(g,X,ty+24,24,6,'#1fa652')}else{R(g,X-1,ty+7,28,15,'#4a4f78');R(g,X,ty+8,26,13,'#ffe2a0');for(const q of[4,15])if((i*3+q+c)%5){R(g,X+q,ty+11,7,6,['#4e2d22','#2a2636','#8a4e2c'][(i+q)%3]);R(g,X+q-1,ty+17,9,4,['#7b4bb7','#2d6a8a','#c8553d'][(i+q+c)%3])}}}}
 if(mixd.d<.5)for(const[x,y,v,z]of flakes){const Y=(y+(still?0:T*v))%H,X=(x+Math.sin(T*.5+y)*5+W)%W;if(X>14&&X<346&&Y>50&&Y<492)continue;R(g,X,Y,z,z,'#fff')}}
function draw(T){paintScene(T);const sx=zf?X0+Math.round(zx):0,sy=zf?Y0(zf)-4:0,sw=zf?180:W,sh=zf?146:H,k=map.width/sw,dp=map.width/map.clientWidth;G.imageSmoothingEnabled=false;G.drawImage(low,sx,sy,sw,sh,0,0,map.width,map.height);
 const fs=Math.max(12,Math.min(16,map.clientWidth/30))*dp;G.textBaseline='middle';G.textAlign='center';
 const tag=(s,x,y,b,c,B,q=1)=>{G.font=(B?'700 ':'')+fs*q+'px Galmuri11,sans-serif';const w=G.measureText(s).width+fs*.6,h=fs*q*1.3,rx=(X0+x-sx)*k,X=Math.max(w/2+2,Math.min(map.width-w/2-2,rx)),Y=(y-sy)*k;if(zf&&(rx<-10||rx>map.width+10||Y<0||Y>map.height))return;G.fillStyle=b;G.fillRect(X-w/2,Y-h/2,w,h);G.fillStyle=c;G.fillText(s,X,Y+fs*.05)};
 if(!zf)for(const f of FL)tag(f+'층',246,Y0(f)+9,'#fff','#1e2296',1);
 for(const a of A)if(!ag[a.id]){const h=HM[a.id];tag(a.n,h.x,WY(a.f)+Math.min(49,h.y+9),'rgba(60,55,120,.8)','#e4e1ff',1)}
 for(const c of cats)tag(CN[c.i],c.x,WY(c.f)+Math.min(51,c.y+7),'#ffd98a','#4a2f12',0,.85);
 for(const a of A){const c=ag[a.id];if(c&&c.al>.5)tag(a.n,c.x+(c.pose=='sit'&&HM[a.id].tx||0),WY(c.f)+Math.min(50,c.y+8),a.id==me?'#7ce8a4':'#fff',a.id==me?'#0c2a19':'#15162e',1)}
 hits=[];const heart=(x,y,s,f)=>{G.fillStyle=f;['0110110','1111111','1111111','0111110','0011100','0001000'].forEach((r,j)=>[...r].forEach((v,i)=>v>0&&G.fillRect(Math.round(x+i*s),Math.round(y+j*s),Math.ceil(s),Math.ceil(s))))};
 for(const c of cofs){const a=by(c.by),q=ag[c.by]&&a.in?ag[c.by]:null,h=q||{f:a.f,...HM[c.by]};if(q&&q.al<.5)continue;if(zf&&h.f!=zf)continue;const s=fs,l1=cday(c),n=c.join.length,mine=c.join.includes(me);G.font='700 '+s+'px Galmuri11,sans-serif';const w=Math.max(G.measureText(c.t).width,G.measureText(l1).width+s*3.1)+s*1.1,H_=s*3.3,bob=still?0:Math.round(Math.sin(T*2.4)*1.5)*k,cx=(X0+h.x-sx)*k,X=Math.max(4,Math.min(map.width-w-4,cx-w/2)),Y=Math.max(4,(WY(h.f)+h.y-(q?54:36)-sy)*k-H_-s*.5+bob),z=Math.round(k);
  G.fillStyle='#15162e';G.fillRect(X-z,Y,w+2*z,H_);G.fillRect(X,Y-z,w,H_+2*z);G.fillStyle='#fff';G.fillRect(X,Y,w,H_);const tx=Math.max(X+3*z,Math.min(X+w-6*z,cx-2*z));G.fillStyle='#15162e';G.fillRect(tx-z,Y+H_,5*z,3*z);G.fillRect(tx,Y+H_+3*z,3*z,z);G.fillStyle='#fff';G.fillRect(tx,Y+H_-z,3*z,4*z);
  G.textAlign='left';G.fillStyle='#2b2fd4';G.fillText(l1,X+s*.55,Y+s*.95);G.fillStyle='#15162e';G.fillText(c.t,X+s*.55,Y+s*2.35);const u=s/8;heart(X+w-s*2.45,Y+s*.55,u,mine?'#e8304f':'#c3c6dd');G.fillStyle=mine?'#a01c3a':'#575b78';G.fillText(n,X+w-s*1.25,Y+s*.97);G.textAlign='center';
  hits.push({id:c.id,x:X/k+sx,y:Y/k+sy,w:w/k,h:H_/k+4});for(const p of pops)if(p.id==c.id)for(let i=0;i<5;i++)heart(X+w-s*2.4+Math.sin(i*2.3+p.t*5)*s*.9,Y-p.t*s*3.2+i*s*.5,u*(1-p.t*.4),i%2?'#ff7a90':'#e8304f')}
 for(const p of pops)p.t+=.02;pops=pops.filter(p=>p.t<1);
 for(const c of [...A.map(a=>cofs.some(q=>q.by==a.id)?null:ag[a.id]),...cats])if(c?.say&&!(c.al<.5))tag(c.say.s,c.x,WY(c.f)+c.y-(c.i>=0?30:57),'#15162e','#fff')}
const CN=['감자','냥냥이','유자'];
let last=0,hits=[];
function size(){const d=Math.min(3,devicePixelRatio||1),w=map.clientWidth;if(!w||!logged)return;map.width=Math.round(w*d);const q=zf?146/180:H/W;map.height=Math.round(w*d*q);map.style.height=w*q+'px';draw(last/1e3)}
const ro=new ResizeObserver(size);ro.observe($('stage'));
let rt=0;function loop(t){if(dead)return;const dt=Math.min(.06,(t-last)/1e3);last=t;if(!document.hidden){if(logged){step(dt);const zs=dlg.open&&dlg.querySelector('[data-seat]');if(map.clientWidth&&(!dlg.open||innerWidth>=900))draw(t/1e3);else if(zs)paintScene(t/1e3);if(zs)seats()}else if(vis){step(dt);paintScene(t/1e3);om.drawImage(low,0,0,360,492,0,0,360,492)}if(!still&&t-rt>120){rt=t;rooms()}}requestAnimationFrame(loop)}
$('tm').onclick=()=>{const L=['지금','아침','낮','노을','밤'];mode=L[(L.indexOf(mode)+1)%5];$('tm').textContent='하늘: '+mode;draw(last/1e3)};
map.onclick=e=>{if(moved)return;const b=map.getBoundingClientRect(),u=(e.clientX-b.left)/b.width,v=(e.clientY-b.top)/b.height,x=zf?u*180+Math.round(zx):u*W-X0,y=zf?v*146+Y0(zf)-4:v*H;
 if(!zf){const lf=FL.find(f=>Math.abs(x-246)<24&&Math.abs(y-Y0(f)-9)<13);if(lf)return setFloor(lf)}
 const hb=hits.find(h=>x+X0>=h.x&&x+X0<=h.x+h.w&&y>=h.y&&y<=h.y+h.h);if(hb)return joinC(hb.id);
 for(const c of cats)if(Math.abs(c.x-x)<15&&Math.abs(WY(c.f)+c.y-8-y)<14){c.say={s:c.pose=='zz'?'쿨쿨':'야옹',t:2};if(still)draw(0);return catAlbum(c.i)}
 const hit=A.filter(a=>ag[a.id]).map(a=>[a,ag[a.id]]).filter(([,c])=>Math.abs(c.x-x)<13&&y>WY(c.f)+c.y-50&&y<WY(c.f)+c.y+14).sort((p,q)=>q[1].y-p[1].y)[0];if(hit)return show(hit[0].id);
 const f=FL.find(f=>y>=Y0(f)&&y<Y0(f)+142);if(!f)return;if(f==1&&x>52&&x<126&&y<Y0(1)+54){np='show';return go('news')};
 if(f==3&&x>205&&x<272)return toast('커피 내리는 중입니다. 쉬는 작가들이 여기로 옵니다.');
 const a=A.filter(a=>a.f==f).map(a=>[a,Math.abs(HM[a.id].x-x)]).sort((p,q)=>p[1]-q[1])[0];if(a[1]<32&&y>Y0(f)+50)show(a[0].id)};

/* ---------- 들어가기: 로그인은 앱이 한다. 여기서는 내 자리로 바로 들어간다 ---------- */
function enter(){logged=true;$('app').hidden=false;for(const a of A)if(a.in&&!ag[a.id])put(a);go(tab);size()}
$('out').onclick=()=>api.exit?.();
$('meBtn').onclick=()=>show(me);
/* 층 확대: 층을 골라 2배로 보고 옆으로 밀어 둘러봅니다 */
let hinted=false,pan=null,moved=false;
function setFloor(f){zf=f;if(f){zx=by(me).f==f?Math.max(0,Math.min(140,HM[me].x-90)):70;if(!hinted){hinted=true;toast('옆으로 밀면 층을 둘러볼 수 있습니다.')}}$('stage').classList.toggle('zf',!!f);map.style.touchAction=f?'pan-y':'manipulation';qa('#fl button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.f==f));size()}
$('fl').onclick=e=>{const b=e.target.closest('[data-f]');if(b)setFloor(+b.dataset.f)};
map.addEventListener('pointerdown',e=>{moved=false;if(zf){pan={x:e.clientX,z:zx};map.setPointerCapture(e.pointerId)}});
map.addEventListener('pointermove',e=>{if(!pan)return;const d=e.clientX-pan.x;if(Math.abs(d)>6)moved=true;zx=Math.max(0,Math.min(140,pan.z-d/map.clientWidth*180));if(still)draw(0)});
for(const n of['pointerup','pointercancel'])map.addEventListener(n,()=>pan=null);
/* 오픈 스튜디오: 로그인 없이 보는 화면. 이름표와 시각 없이, 공개로 고른 기록만 */
const om=$('omap').getContext('2d');
$('oback').onclick=()=>api.exit?.();
function renderOpen(){const t=key(new Date());$('onow').innerHTML=`<b>지금 ${A.filter(a=>a.in).length}명이 작업 중입니다.</b><br><span class="mut">작가들이 공개로 고른 기록만 보입니다.</span>`;
 $('ofeed').innerHTML=A.flatMap(a=>a.works.filter(w=>w.pub).map(w=>({w,a}))).sort((x,y)=>(y.w.at||0)-(x.w.at||0)).slice(0,20).map(({w,a})=>`<article class="log">${pic(w)}<div class="by">${fimg(a)}<b>${a.n}</b><time>${stamp(w.at).replace(/ [\d:]+$/,'')}</time></div><p>${esc(w.t)}</p></article>`).join('')||'<p class="mut">아직 공개한 기록이 없습니다.</p>';
 $('oshows').innerHTML=A.flatMap(a=>a.shows.map(s=>({...s,at:0,o:a}))).filter(s=>s.b>=t).sort((a,b)=>a.a.localeCompare(b.a)).map(s=>showCard(s,s.o)).join('')||'<p>예정된 전시가 없습니다.</p>';
 $('odir').innerHTML=A.map(a=>`<div class="pc"><canvas class="rm" data-r="${a.id}" width="160" height="112"></canvas><b>${a.n}</b>${a.med?`<small>${esc(a.med)}</small>`:''}${tags(a)}</div>`).join('');rooms()}

/* ---------- 화면 ---------- */
let tt;function toast(s){const e=$('toast');e.textContent=s;try{e.hidePopover()}catch{}try{e.showPopover()}catch{}clearTimeout(tt);tt=setTimeout(()=>{try{e.hidePopover()}catch{}},3200)}
const hrs=v=>v?`${v[0]}시~${v[1]}시`:'';
function next(a){const t=key(new Date());return Object.keys(P[a.id]).filter(k=>k>=t).sort()[0]}
function when(a){const t=key(new Date()),n=next(a);return !n?'예정 없음':n==t?'오늘 '+hrs(P[a.id][n]):n==key(add(1))?'내일 '+hrs(P[a.id][n]):`${md(n)}(${WD[parse(n).getDay()]}) `+hrs(P[a.id][n])}
$('chk').onclick=()=>{const a=by(me);a.in=!a.in;if(a.in){a.since=ago(0);a.sinceTs=Date.now();arrive(a);let s='출석했습니다. '+a.f+'층 자리로 갑니다.';const t=key(new Date());if(a.last!=t){a.last=t;s=gain(a,1)||s}toast(s)}else leave(a);render();if(still)draw(0)};
function gain(a,n){const b=a.cnt;a.cnt+=n;const g=IT.filter(i=>i.n>b&&i.n<=a.cnt);return g.length?`출석 ${a.cnt}일. '${g.map(i=>i.t).join(', ')}'를 받았습니다. 꾸미기에서 써 보세요.`:''}
function go(t){tab=t;$('app').classList.toggle('solo',t!='room');qa('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab==t));qa('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!=t);render();if(innerWidth<900)scrollTo(0,0)}
qa('nav button').forEach(b=>b.onclick=()=>go(b.dataset.tab));
const nextIt=a=>{const i=IT.find(i=>i.n>a.cnt);return i?`${i.t}까지 ${i.n-a.cnt}일`:'아이템을 모두 모았습니다'};
function render(){const m=by(me),IN=A.filter(a=>a.in),OFF=A.filter(a=>!a.in).sort((a,b)=>(next(a)||'z').localeCompare(next(b)||'z'));
 $('meBtn').innerHTML=fimg(m)+m.n;$('chk').textContent=m.in?'퇴근하기':'출석하기';
 $('attTxt').innerHTML=m.in?`<b>${m.since} 출석 · ${m.cnt}일째</b><br>${nextIt(m)}`:`<b>지금 ${IN.length}명 작업 중</b><br>출석하면 자리에 앉습니다`;
 const row=(a,e)=>`<button class="row" data-a="${a.id}">${fimg(a)}<span><b>${a.n}</b> · ${a.f}층<small>${esc(a.in?a.msg:when(a))}</small></span>${e}</button>`;
 $('inT').textContent=`지금 나와 있는 작가 ${IN.length}명`;$('inL').innerHTML=IN.map(a=>row(a,`<em>${a.since}부터</em>`)).join('');
 $('offL').innerHTML=OFF.map(a=>row(a,next(a)==key(new Date())?'<em class="no">오늘 예정</em>':'')).join('');
 plan();
 $('catL').innerHTML=CN.map((n,i)=>`<button class="row" data-cat="${i}"><img class="face" style="image-rendering:pixelated;width:45px;height:33px" src="${cface(i)}" alt=""><span><b>${n}</b> · ${CK[i]}<small>작가들이 찍은 사진 ${catPics(i).length}장</small></span></button>`).join('');
 $('dir').innerHTML=A.map(a=>`<button class="pc" data-a="${a.id}" data-pf><canvas class="rm" data-r="${a.id}" width="160" height="112"></canvas><b>${a.n}</b><small>${a.f}층 · 출석 ${a.cnt}일${a.med?'<br>'+esc(a.med):''}</small>${tags(a)||`<small>${a.id==me?'프로필을 작성해 주세요':'아직 작성 전'}</small>`}</button>`).join('');rooms();
 const t=key(new Date());$('shows').innerHTML=A.flatMap(a=>a.shows.map(s=>({...s,o:a}))).filter(s=>s.b>=t).sort((a,b)=>a.a.localeCompare(b.a)).map(s=>showCard(s,s.o)).join('')||'<p>예정된 전시가 없습니다.</p>';
 let dk='';$('feed').innerHTML=A.flatMap(a=>a.works.map(w=>({w,a}))).sort((x,y)=>(y.w.at||0)-(x.w.at||0)).slice(0,30).map(({w,a})=>{const s=stamp(w.at),d=s.replace(/ [\d:]+$/,''),h=d!=dk?`<h3>${dk=d}</h3>`:'';return h+`<article class="log">${pic(w)}<button data-a="${a.id}">${fimg(a)}<b>${a.n}</b><time>${s}</time></button><p>${esc(w.t)}${ctags(w)}</p>${likeUI(w,a)}</article>`}).join('');
 qa('#nseg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.n==np));qa('[data-np]').forEach(e=>e.hidden=e.dataset.np!=np);
 cofs=cofs.filter(c=>c.ts+36e5>Date.now());$('cofL').innerHTML=(cofs.length?'<h2>커피타임</h2>':'')+cofs.map(c=>{const h=by(c.by),j=c.join.includes(me),mine=c.by==me;return`<div class="cc"><div>${fimg(h)}<p><b>${cday(c)}</b><br>${esc(c.t)} <span class="mut">${h.n}</span></p>${mine?`<button class="b g" data-cg="${c.id}">지금 모이기</button>`:`<button class="hb" data-cj="${c.id}" aria-pressed="${j}"><i></i>${j?'참여 중':'참여하기'}</button>`}</div><div><span class="fs">${c.join.map(i=>fimg(by(i))).join('')}</span><span class="mut">${c.join.map(i=>by(i).n).join(', ')} ${c.join.length}명</span>${mine?`<button class="del" data-cx="${c.id}">취소</button>`:''}</div></div>`}).join('')}
/* 커피타임 */
let np='log',cofs=[];
const cday=c=>{const d=new Date(c.ts),k=key(d);return(k==key(new Date())?'오늘':k==key(add(1))?'내일':(d.getMonth()+1)+'/'+d.getDate()+'('+WD[d.getDay()]+')')+' '+p2(d.getHours())+':'+p2(d.getMinutes())};
let pops=[];
function joinC(id){const c=cofs.find(c=>c.id==id);if(!c)return;if(c.by==me)return toast(`내가 연 커피타임입니다. 지금 ${c.join.length}명`);const j=c.join.includes(me);c.join=j?c.join.filter(i=>i!=me):[...c.join,me];if(!j)pops.push({id,t:0});toast(j?'참여를 취소했습니다.':`${cday(c)} 커피타임에 참여합니다. ${c.join.length}명`);render();if(still)draw(0)}
const SPOT=[[212,46],[192,50],[176,30],[228,28],[156,50],[204,27],[140,30],[122,50],[250,26],[100,48]];
function gather(c){c.done=1;const L=c.join.map(by).filter(a=>a.in&&ag[a.id]);L.forEach((a,i)=>{if(still)return;const g=redirect(a);to(g,3,...SPOT[i]);g.q.push({w:14,pose:'cup',dir:i==3||i==8?-1:1,say:i?'':'모였습니다'});back(a)});return L.length}
$('cof').onclick=()=>{const d=new Date(Date.now()+36e5);d.setMinutes(Math.ceil(d.getMinutes()/30)*30,0,0);$('cd').min=key(new Date());$('cd').value=key(d);$('ch').value=p2(d.getHours())+':'+p2(d.getMinutes());$('cdlg').showModal()};
$('ccl').onclick=()=>$('cdlg').close();
$('cform').onsubmit=e=>{e.preventDefault();const d=parse($('cd').value),[h,m]=$('ch').value.split(':');d.setHours(+h,+m);if(d<Date.now())return toast('이미 지난 시간입니다.');cofs=[{id:nid(),by:me,ts:+d,t:$('cm').value.trim()||'커피타임 할 사람!',join:[me]},...cofs.filter(c=>c.by!=me)];$('cdlg').close();render();toast('말풍선을 띄웠습니다.');if(still)draw(0)};
$('cofL').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.cj)joinC(d.cj);if(d.cx){cofs=cofs.filter(c=>c.id!=d.cx);render();toast('커피타임을 취소했습니다.')}if(d.cg){const c=cofs.find(c=>c.id==d.cg),n=gather(c);toast(n?`${n}명이 커피포트로 모입니다.`:'작업실에 나와 있는 참여자가 없습니다.');if(n&&innerWidth<900)scrollTo(0,0)}};
const civ=setInterval(()=>{for(const c of cofs)if(logged&&!c.done&&c.ts<=Date.now()&&c.ts+6e5>Date.now())gather(c)},5000);
$('nseg').onclick=e=>{const b=e.target.closest('[data-n]');if(b){np=b.dataset.n;render()}};
$('logBtn').onclick=()=>{upk='work';show(me);$('up').scrollIntoView({block:'start'})};
/* 고양이 사진첩: 하루 기록에 고양이 이름을 태그하면 여기에 모입니다 */
const CK=['치즈','태비','삼색이'],cf=[],upcats=new Set;let uppub=false;
const cface=i=>cf[i]??=(()=>{const c=mk(30,22);spr(c.getContext('2d'),'c'+i+'up',15,21);return c.toDataURL()})();
const catPics=i=>A.flatMap(a=>a.works.filter(w=>w.cats?.includes(i)).map(w=>({w,a}))).sort((x,y)=>(y.w.at||0)-(x.w.at||0));
const ctags=w=>w.cats?.length?`<span class="tags2">${w.cats.map(i=>`<button class="ct on" data-cat="${i}">${CN[i]}</button>`).join('')}</span>`:'';
function catAlbum(i){curCat=i;const L=catPics(i);$('kh').innerHTML=`<img style="image-rendering:pixelated;width:60px;height:44px" src="${cface(i)}" alt=""><div><h2 id="kn">${CN[i]}</h2><small>${CK[i]} · 사진 ${L.length}장</small></div><button id="kcl">닫기</button>`;
 $('kb').innerHTML=`<button class="b g" data-kup="${i}">${CN[i]} 사진 올리기</button>`+(L.length?`<div class="works">${L.map(({w,a})=>`<figure>${pic(w)}<figcaption><b>${a.n}</b> <time>${stamp(w.at)}</time><br>${esc(w.t)}${likeUI(w,a)}</figcaption></figure>`).join('')}</div>`:`<p class="mut">아직 사진이 없습니다. 첫 사진을 올려 보세요.</p>`);
 const k=$('kdlg');if(!k.open)k.showModal();k.scrollTop=0}
$('kdlg').onclick=e=>{const b=e.target.closest('button');if(b?.dataset.like)return like(b.dataset.like);if(e.target.id=='kdlg'||b?.id=='kcl')return $('kdlg').close();if(b?.dataset.kup){$('kdlg').close();upk='work';upcats.clear();upcats.add(+b.dataset.kup);show(me);$('up').scrollIntoView({block:'start'})}};
/* 좋아요: 하루 기록에 서로 누릅니다. 내 기록에는 받은 수와 누른 사람만 보입니다 */
const findW=id=>{for(const a of A)for(const w of a.works)if(w.id==id)return w};
const likeUI=(w,a)=>{const L=w.likes||[],names=L.map(i=>by(i)?.n).filter(Boolean).join(', ');return`<div class="lk">${a.id==me?`<span class="hb" aria-pressed="${L.length>0}"><i></i>${L.length}</span>`:`<button class="hb" data-like="${w.id}" aria-pressed="${L.includes(me)}" aria-label="좋아요 ${L.length}개"><i></i>${L.length}</button>`}<span class="mut">${names}</span></div>`};
const liked=a=>a.works.reduce((n,w)=>n+(w.likes?.length||0),0);
let curCat=0;
function like(id){const w=findW(id);if(!w)return;const L=w.likes||=[],i=L.indexOf(me);i<0?L.push(me):L.splice(i,1);render();if(dlg.open){const s=dlg.scrollTop;paint();dlg.scrollTop=s}const k=$('kdlg');if(k.open){const s=k.scrollTop;catAlbum(curCat);k.scrollTop=s}}
function dday(s){const t=parse(key(new Date())),n=Math.round((parse(s.a)-t)/864e5);return n>0?'D-'+n:parse(s.b)>=t?'전시 중':'종료'}
const showCard=(s,o,x='')=>`<div class="show">${pic(s)}<div><span class="dd">${dday(s)}</span><h3>${esc(s.t)}</h3>${esc(s.w)}<br>${md(s.a)}~${md(s.b)}${s.at?`<br><time>${stamp(s.at)} 올림</time>`:''}${o?`<br><span class="mut">${o.n}</span>`:''}${x}</div></div>`;
$('app').addEventListener('click',e=>{const l=e.target.closest('[data-like]');if(l)return like(l.dataset.like);const k=e.target.closest('[data-cat]');if(k)return catAlbum(+k.dataset.cat);const b=e.target.closest('[data-a]');if(b)show(b.dataset.a,'pf'in b.dataset?'pf':'seat')});

function plan(){const t=key(new Date()),d0=add(-((new Date().getDay()+6)%7));let h='';
 for(let i=0;i<14;i++){const d=add(i,d0),k=key(d),n=A.filter(a=>P[a.id][k]).length;h+=`<button data-d="${k}" class="${P[me][k]?'mine ':''}${k<t?'past':''}" aria-pressed="${k==day}" aria-label="${md(k)} ${n}명">${k==t?'오늘':WD[d.getDay()]}<b>${d.getDate()}</b><small>${n}명</small></button>`}
 $('days').innerHTML=h;const v=P[me][day],o=(a,b,s)=>Array.from({length:b-a+1},(_,i)=>`<option value="${a+i}"${a+i==s?' selected':''}>${a+i}시</option>`).join('');
 const lab=`${md(day)}(${WD[parse(day).getDay()]})`;
 $('my').innerHTML=day<t?`<p>${lab}은 지난 날입니다.</p>`:v?`<b>${lab} 나옵니다</b><div><select id="s1" aria-label="시작">${o(7,21,v[0])}</select>부터<select id="s2" aria-label="끝">${o(v[0]+1,22,v[1])}</select>까지</div><div><button class="b q" id="rep" style="background:var(--surf)">다음 주에도 똑같이</button><button class="b q" id="off">취소</button></div>`:`<div><p style="flex:1">${lab}에 나오나요?</p><button class="b" id="onn">나와요</button></div>`;
 const L=A.filter(a=>P[a.id][day]).sort((a,b)=>P[a.id][day][0]-P[b.id][day][0]);
 $('dayT').textContent=`${lab} ${L.length}명`;
 $('bars').innerHTML=(L.length?`<div class="bar"><span></span><div class="ax"><span>7시</span><span>12시</span><span>17시</span><span>22시</span></div></div>`:'<p class="mut">아직 표시한 작가가 없습니다.</p>')+L.map(a=>{const[x,y]=P[a.id][day];return`<button class="bar${a.id==me?' me':''}" data-a="${a.id}"><b>${a.n} <span class="mut">${a.f}층</span></b><i><u style="left:${(x-7)/15*100}%;width:${(y-x)/15*100}%">${y-x>3?x+'~'+y+'시':x+'시'}</u></i></button>`}).join('')}
$('days').onclick=e=>{const b=e.target.closest('[data-d]');if(b){day=b.dataset.d;plan()}};
$('my').onclick=e=>{const i=e.target.id;if(i=='onn')P[me][day]=[10,18];else if(i=='off')delete P[me][day];else if(i=='rep'){const k=key(add(7,parse(day)));P[me][k]=[...P[me][day]];toast(md(k)+'에도 표시했습니다.')}else return;render()};
$('my').onchange=()=>{const a=+$('s1').value;P[me][day]=[a,Math.max(a+1,+$('s2').value)];render()};

/* ---------- 자리(작가) 창 ---------- */
let view='seat',edit=false;
function show(id,v='seat'){open=id;view=v;edit=false;paint();if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function paint(){const a=by(open),mine=open==me,x=(k,i)=>mine?`<br><button class="del" data-del="${k}" data-i="${i}">지우기</button>`:'';
 $('dh').innerHTML=`${fimg(a)}<div><h2 id="dn">${a.n}${mine?' (나)':''}</h2><small>${[a.f+'층',esc(a.med),a.in?a.since+'부터 작업 중':'지금은 없음'].filter(Boolean).join(' · ')}</small></div><button id="cl">닫기</button>`;
 const seg=`<div class="seg2"><button data-v="seat" aria-pressed="${view=='seat'}">자리</button><button data-v="pf" aria-pressed="${view=='pf'}">프로필</button>${mine?`<button data-v="deco" aria-pressed="${view=='deco'}">꾸미기</button>`:''}</div>`;
 if(view=='deco'&&mine){$('db').innerHTML=seg+deco(a);thumbs();rooms();return}
 if(view=='pf'){$('db').innerHTML=seg+profile(a,mine);rooms();bindCar();return}
 let w='';for(let i=0;i<7;i++){const d=add(i),v=P[a.id][key(d)];w+=`<span class="${v?'on':''}">${i?WD[d.getDay()]:'오늘'}<br><b>${d.getDate()}</b><br>${v?v[0]+'시':'·'}</span>`}
 $('db').innerHTML=seg+`<canvas class="rm" data-seat="${a.id}" width="120" height="84" role="img" aria-label="${a.n} 자리 확대"></canvas>`+(mine?`<label>한마디<input id="msg" maxlength="40" value="${esc(a.msg)}"></label>`:`<p class="say">${esc(a.msg)}</p>`)
 +`<h3>일주일 일정</h3><div class="wk">${w}</div>`
 +(a.memos.length?`<h3>자리 메모</h3>`+a.memos.map(m=>`<div class="memo">${esc(m.t)}<br><time>${stamp(m.at)}</time>${x('memos',m.id)}</div>`).join(''):'')
 +(a.works.length?`<h3>하루 기록</h3><div class="works">`+a.works.map(q=>`<figure><button class="im" data-big aria-label="${esc(q.t)} 크게 보기">${pic(q)}</button><figcaption><time>${stamp(q.at)}</time><br>${esc(q.t)}${ctags(q)}${likeUI(q,a)}${mine?`<button class="del" data-pub="${q.id}">${q.pub?'오픈 스튜디오 공개 중':'비공개'}</button>`:''}${x('works',q.id)}</figcaption></figure>`).join('')+'</div>':'')
 +(a.shows.length?`<h3>전시</h3>`+a.shows.map(s=>showCard(s,null,x('shows',s.id))).join(''):'')
 +(mine?form():'')}
let cat_='hair';const GR=[['hair','머리'],['hat','모자'],['face','얼굴'],['cl','옷'],['sh','신발'],['ch','의자'],['dk','책상'],['ez','이젤'],['rm','방']],ZC=['hair','hat','face','cl','sh'];
/* 캐릭터 선택지. 세 번째 값은 필요한 출석 일수 */
const CH={st:[['short','짧은 머리'],['mush','바가지'],['spiky','삐죽 머리'],['buzz','반삭'],['bob','단발'],['long','긴 머리'],['wave','긴 웨이브'],['pony','묶은 머리'],['twin','양갈래'],['braid','땋은 머리'],['bun','올림머리'],['curl','곱슬']],
 hat:[['','모자 없음'],['cap','야구 모자'],['beanie','털모자'],['bucket','벙거지'],['beret','빨간 베레모',10],['straw','밀짚모자',40],['santa','산타 모자',80],['flower','꽃 화관',120],['wizard','마법사 모자',170],['crown','왕관',230]],
 gl:[['','안경 없음'],['sq','뿔테'],['round','동그란 금테'],['half','하금테'],['sun','선글라스']],
 o:[['cardi','봄 가디건'],['short','여름 반팔'],['knit','가을 니트'],['pad','겨울 패딩'],['hood','후드티'],['tee','긴팔 티']],
 pt:[['long','긴바지'],['short','반바지']],sh:[['snk','운동화'],['boot','부츠'],['rain','장화'],['slip','슬리퍼']]};
const DEF={o:'tee',pt:'long',sh:'snk',st:'short'},PC=['#454a72','#2a2a44','#6b7a99','#8a6a4a','#c9b99a','#3b6b4f','#7a3a4a','#e8e4da'],SF=['','#e8453c','#f7b32b','#2b2fd4','#3b8f7c','#f4ead6','#2a2a44'];
const cur=(a,k)=>a.lk[k]===true?'sq':a.lk[k]||DEF[k]||'';
const chs=(k,n,a)=>`<h3>${n}</h3><div class="its">${CH[k].map(([id,t,need])=>{const l=need>a.cnt;return`<button data-lk="${k}" data-o="${id}" data-need="${need||0}" class="${l?'lock':''}" aria-pressed="${!l&&cur(a,k)==id}"><canvas data-th="lk:${k}:${id}" width="64" height="64"></canvas>${t}${l?`<small>출석 ${need}일</small>`:''}</button>`}).join('')}</div>`;
const isOn=(a,g,id)=>{const d=a.deco,L=a.lk;return g=='ch'?d.ch.t==id:g=='dk'?d.dk.t==id:g=='ez'?d.ez.t==(id=='gez'?'gold':id):g=='me'?!!L[id]:id=='star'?d.w=='star':has(a,id)};
function pick(a,g,id){const d=a.deco,L=a.lk;if(g=='ch'||g=='dk'||g=='ez')d[g].t=id=='gez'?'gold':id;else if(g=='me')L[id]=!L[id];else if(id=='star')d.w=d.w=='star'?'c0':'star';else d.on=has(a,id)?d.on.filter(q=>q!=id):[...d.on,id]}
const sws=(k,L,cur,n)=>`<h3>${n}</h3><div class="sw">${L.map((c,i)=>`<button data-sw="${k}" data-c="${c}" style="background:${(WC[c]||[c])[0]||'transparent'}" aria-label="${n} ${i+1}" aria-pressed="${cur==c}">${c?'':'없음'}</button>`).join('')}</div>`;
function deco(a){const n=IT.find(i=>i.n>a.cnt),L=a.lk,d=a.deco,g=cat_,ig=g=='cl'?'me':g;
 const cards=[...(FREE[g]||[]).map(([id,t])=>({id,t,n:0})),...IT.filter(i=>i.g==ig)].map(i=>{const l=i.n>a.cnt,o=isOn(a,ig,i.id);return`<button data-it="${i.id}" class="${l?'lock':''}" aria-pressed="${!l&&o}"><canvas data-th="${ig}:${i.id}" width="64" height="64"></canvas>${i.t}<small>${l?'출석 '+i.n+'일':o?'쓰는 중':'쓰기'}</small></button>`}).join(''),its=n=>`<h3>${n}</h3><div class="its">${cards}</div>`;
 const body={hair:chs('st','머리 모양',a)+sws('h',HC,L.h,'머리 색'),hat:chs('hat','모자',a),face:chs('gl','안경',a)+sws('sk',SC_,L.sk,'피부색'),
  cl:chs('o','옷',a)+sws('t',TC,L.t,'옷 색')+chs('pt','바지',a)+sws('pc',PC,cur(a,'pc')||PC[0],'바지 색')+sws('sf',SF,L.sf||'','목도리')+sws('ap',AP,L.ap,'앞치마')+its('출석 아이템'),
  sh:chs('sh','신발',a)+sws('sc',TC,L.sc||TC[0],'신발 색'),ch:its('의자')+sws('ch',WOOD,d.ch.c,'의자 색'),dk:its('책상')+sws('dk',WOOD,d.dk.c,'책상 색'),ez:its('이젤')+sws('ez',WOOD,d.ez.c,'이젤 색'),rm:its('방')+sws('w',Object.keys(WC),d.w,'벽지')}[g];
 return`<div id="stick"><canvas class="rm" id="deco" data-r="${a.id}" width="160" height="112" role="img" aria-label="내 캐릭터와 공간 미리보기"></canvas><div class="seg3">${GR.map(([k,n])=>`<button data-g="${k}" aria-pressed="${g==k}">${n}</button>`).join('')}</div></div>
 <p class="mut">${ZC.includes(g)?'고르면 바로 바뀝니다. 작업실 내 자리의 캐릭터도 같이 바뀝니다.':'캐릭터와 가구는 끌어서 옮깁니다. 의자, 책상, 이젤은 작업실 내 자리에도 보입니다.'}</p>${body}
 <div><b>출석 ${a.cnt}일</b> <span class="mut">${nextIt(a)}</span><div class="prog"><i style="width:${n?a.cnt%10*10:100}%"></i></div></div>
 `}
const CROP={st:[32,30,32,32,0],hat:[32,26,32,32,0],gl:[32,34,32,32,0],o:[32,52,32,32,0],pt:[32,54,32,32,0],sh:[32,62,32,24,8]};
function thumbs(){qa('canvas[data-th]').forEach(c=>{const x=c.getContext('2d'),[g,id,v='']=c.dataset.th.split(':'),a=by(me),t=id=='gez'?'gold':id;x.imageSmoothingEnabled=false;
 if(g=='lk'){const L={...a.lk,wg:0,cp:0,[id]:v};if(id=='st')L.hat='';if(id=='o'||id=='pt')L.ap='';const[sx,sy,sw,sh,dy]=CROP[id];x.drawImage(man(L,'front',{stand:1,look:0}),sx,sy,sw,sh,0,dy,64,sh*2);return}
 if(g=='me'){putMan(x,man({...a.lk,hat:'',wg:0,cp:0,sp:0,ap:'',[id]:1},'front',{stand:1,look:0}),32,59);return}
 if(g=='ch')return chair(x,32,60,1,{t,c:a.deco.ch.c},'front');if(g=='dk'){if(id=='none')return;return desk(x,32,54,44,{t,c:a.deco.dk.c})}if(g=='ez')return easel(x,32,62,36,30,work(a),'front',0,14,{t,c:a.deco.ez.c});
 const p=S['it_'+id];if(p){const s=Math.min(1,62/p[2],62/p[3]);x.drawImage(IM.atlas,p[0],p[1],p[2],p[3],32-p[2]*s/2,32-p[3]*s/2,p[2]*s,p[3]*s);return}
 const q=mk(RW,RH);room(q,{...a,deco:{...a.deco,w:id=='gold'?'c0':'star',on:id=='star'?[]:[id]}},2);x.drawImage(q,0,10,64,45)})}
let drag=null;const dp=e=>{const b=$('deco').getBoundingClientRect();return[(e.clientX-b.left)/b.width*RW,(e.clientY-b.top)/b.height*RH]};
dlg.addEventListener('pointerdown',e=>{if(e.target.id!='deco'||ZC.includes(cat_))return;const[x,y]=dp(e),a=by(me);drag=null;
 const L=[...IT.filter(i=>i.p&&has(a,i.id)).map(i=>{const p=S['it_'+i.id];return{i,b:[p[4],p[5],p[2],p[3]]}}),{i:{id:'me'},b:[-13,-50,28,51]},{i:{id:'ez'},b:[-22,-60,44,60]},...(a.deco.dk.t=='none'?[]:[{i:{id:'dk'},b:[-22,-34,44,34]}])].sort((p,q)=>(p.i.id=='rug'?-1:at_(a,p.i)[1])-(q.i.id=='rug'?-1:at_(a,q.i)[1]));
 for(const{i,b}of L){const[X,Y]=at_(a,i);if(x>=X+b[0]-1&&x<=X+b[0]+b[2]+1&&y>=Y+b[1]-1&&y<=Y+b[1]+b[3]+1)drag={i,dx:X-x,dy:Y-y}}if(drag)e.target.setPointerCapture(e.pointerId)});
dlg.addEventListener('pointermove',e=>{if(!drag)return;const[x,y]=dp(e),w=drag.i.id=='win',c=(v,a,b)=>Math.round(Math.max(a,Math.min(b,v)));by(me).deco.pos[drag.i.id]=[c(x+drag.dx,8,152),w?c(y+drag.dy,38,62):c(y+drag.dy,72,110)];rooms()});
for(const n of['pointerup','pointercancel'])dlg.addEventListener(n,()=>drag=null);
const car=port=>`<div class="car"><div class="trk" id="trk" tabindex="0" aria-label="대표 작품. 옆으로 넘겨 봅니다">${port.map(w=>`<figure>${pic(w)}${w.ex?'<figcaption>예시 그림</figcaption>':''}</figure>`).join('')}</div>${port.length>1?`<button class="cv pv" data-car="-1" aria-label="이전 작품">‹</button><button class="cv nx" data-car="1" aria-label="다음 작품">›</button>`:''}<span class="cn" id="cn">1 / ${port.length}</span></div>`;
function bindCar(){const k=$('trk');if(!k)return;const n=k.children.length,go=d=>k.scrollBy({left:d*k.clientWidth,behavior:still?'auto':'smooth'});k.onscroll=()=>$('cn').textContent=Math.min(n,Math.round(k.scrollLeft/k.clientWidth)+1)+' / '+n;k.onkeydown=e=>{if(e.key=='ArrowRight')go(1);if(e.key=='ArrowLeft')go(-1)};k.go=go}
function funAll(i){const L=A.filter(a=>a.pf.fun?.[i]);$('kh').innerHTML=`<div style="padding:0"><h2 id="kn">엉뚱한 질문</h2><small>답한 작가 ${L.length}명</small></div><button id="kcl">닫기</button>`;
 $('kb').innerHTML=`<p class="say">${FUN[i]}</p>`+L.map(a=>`<div class="memo"><span class="mut">${a.n}</span><br>${esc(a.pf.fun[i])}</div>`).join('')+(by(me).pf.fun?.[i]?'':'<p class="mut">아직 내 답이 없습니다. 내 프로필에서 답할 수 있습니다.</p>');const k=$('kdlg');if(!k.open)k.showModal();k.scrollTop=0}
function profile(a,mine){const f=a.pf,fun=f.fun||={},port=f.port||=[],fk=Object.keys(fun).filter(i=>fun[i]),empty=!f.intro&&!f.top.length&&!f.qa.some(Boolean)&&!fk.length;
 if(mine&&(edit||empty)){let n=0;return`<form id="pform" class="pf"><h3>내 프로필</h3><label>작가 이름 (필명으로 바꿔도 됩니다)<input id="pn" maxlength="8" value="${esc(a.n)}" required></label><div class="hero">${pp(a)}<label>프로필 사진<input type="file" id="pp" accept="image/*"></label></div>
 <h3>대표 작품</h3><p class="mut">5장에서 10장. 프로필 맨 위에 나오고, 옆으로 넘겨 봅니다. 지금 ${port.length}장${port.some(w=>w.ex)?' (예시 그림은 내 작품을 올리면 사라집니다)':''}.</p><div class="pts">${port.map(w=>`<figure>${pic(w)}<button type="button" class="del" data-pdel="${w.id}">지우기</button></figure>`).join('')}</div><label>작품 사진 고르기 (여러 장을 한 번에 고를 수 있습니다)<input type="file" id="pw" accept="image/*" multiple></label>
 <h3>소개</h3><label>한 줄 소개<input id="pi" maxlength="60" value="${esc(f.intro)}" placeholder="무엇을 그리는 사람인지"></label><label>재료<input id="pm" maxlength="40" value="${esc(a.med)}" placeholder="유화, 색연필"></label>
 <label>그리는 주제 (쉼표로 구분)<input id="pt" maxlength="60" value="${esc(f.top.join(', '))}" placeholder="인물, 도시, 밤"></label>
 <h3>인터뷰</h3>${QS.map((q,i)=>`<label>${q}<textarea id="pq${i}" rows="2" maxlength="300">${esc(f.qa[i]||'')}</textarea></label>`).join('')}
 <h3>엉뚱한 질문</h3><p class="mut">묶음을 열어 마음에 드는 것만 답하세요. 답한 질문만 프로필에 보입니다.</p>
 ${FQ.map(([g,L])=>{const s=n,h=L.map(q=>{const i=n++;return`<label>${q}<textarea id="fq${i}" rows="2" maxlength="200">${esc(fun[i]||'')}</textarea></label>`}).join('');return`<details ${L.some((q,j)=>fun[s+j])?'open':''}><summary>${g} <span class="mut">${L.length}개</span></summary>${h}</details>`}).join('')}
 <button class="b">저장</button></form>`}
 return(port.length?car(port):`<canvas class="rm" data-r="${a.id}" width="160" height="112" role="img" aria-label="${a.n}의 방"></canvas>`)+`<div class="${f.ph?'hero':''}">${f.ph?pp(a):''}<div><p>${esc(f.intro)||(empty?'아직 프로필을 쓰지 않았습니다.':'')}</p><p class="mut">${[esc(a.med),'출석 '+a.cnt+'일','받은 좋아요 '+liked(a)].filter(Boolean).join(' · ')}</p></div></div>${tags(a)}${f.qa.some(Boolean)?'<h3>인터뷰</h3>':''}<dl>${QS.map((q,i)=>f.qa[i]?`<div><dt>${q}</dt><dd>${esc(f.qa[i])}</dd></div>`:'').join('')}</dl>`
 +(fk.length?`<h3>엉뚱한 질문</h3><dl>${fk.map(i=>`<div><dt>${FUN[i]}</dt><dd>${esc(fun[i])}</dd><button class="del" data-fq="${i}">다른 작가들의 답 보기</button></div>`).join('')}</dl>`:'')
 +(mine?'<button class="b q" id="ped">프로필 고치기</button>':'')
 +`<h3>${mine?'받은 질문':a.n+'에게 질문하기'}</h3>`+a.ask.map(q=>`<div class="memo q"><p><span class="mut">${by(q.by)?.n||q.by}</span><br>${esc(q.q)}</p>${q.a?`<p><span class="mut">${a.n}</span><br>${esc(q.a)}</p>`:mine?`<form data-ans="${q.id}"><input maxlength="200" required aria-label="답" placeholder="답 쓰기"><button class="b">답하기</button></form>`:'<p class="mut">아직 답이 없습니다.</p>'}</div>`).join('')
 +(mine?(a.ask.length?'':'<p class="mut">아직 받은 질문이 없습니다.</p>'):`<form id="askf" class="pf"><label>질문<textarea id="aq" rows="2" maxlength="200" required placeholder="작업이나 재료에 대해 물어보세요"></textarea></label><button class="b">질문 남기기</button></form>`)}
function form(){const t=key(new Date());return`<form id="up"><h3>내 자리에 올리기</h3><div class="seg">${[['work','하루 기록'],['show','전시'],['memo','글']].map(([k,n])=>`<button type="button" data-k="${k}" aria-pressed="${upk==k}">${n}</button>`).join('')}</div>`
 +(upk=='memo'?`<label>내용<textarea id="ut" rows="3" maxlength="200" required></textarea></label>`:`<label>${upk=='work'?'사진':'포스터'}<input type="file" id="uf" accept="image/*" required></label><label>${upk=='work'?'오늘 한 줄 (비워도 됩니다)':'전시 제목'}<input id="ut" maxlength="40" ${upk=='work'?'':'required'}></label>${upk=='work'?`<div><span class="mut">고양이가 찍혔으면 이름을 눌러 주세요</span><div class="tags2">${CN.map((n,i)=>`<button type="button" class="ct" data-ct="${i}" aria-pressed="${upcats.has(i)}">${n}</button>`).join('')}</div></div><button type="button" class="ct" data-pubt="1" aria-pressed="${uppub}">오픈 스튜디오에도 공개</button>`:''}`)
 +(upk=='show'?`<label>장소<input id="uw" maxlength="40" required></label><div class="two"><label>시작일<input type="date" id="ua" value="${t}" required></label><label>종료일<input type="date" id="ub" value="${key(add(7))}" required></label></div>`:'')
 +`<button class="b">올리기</button><p class="mut">${upk=='memo'?'':'사진은 올릴 때 자동으로 줄입니다. 긴 쪽 1280px, 200KB 안팎. '}</p></form>`}
dlg.addEventListener('click',e=>{const t=e.target,b=t.closest('button');if(t==dlg||b?.id=='cl')return dlg.close();if(!b)return;
 const ds=b.dataset,ed=ds.sw||ds.it||ds.lk||ds.g||b.id=='p10';
 if(ds.ct){const i=+ds.ct;upcats.has(i)?upcats.delete(i):upcats.add(i);b.setAttribute('aria-pressed',upcats.has(i));return}if(ds.cat)return catAlbum(+ds.cat);if(ds.like)return like(ds.like);
 if(ds.car)return $('trk').go(+ds.car);if(ds.fq)return funAll(+ds.fq);if(ds.pdel){const f=by(me).pf;f.port=f.port.filter(w=>w.id!=ds.pdel);b.closest('figure').remove();return}
 if(ds.pubt){uppub=!uppub;b.setAttribute('aria-pressed',uppub);return}if(ds.pub){const w=by(me).works.find(w=>w.id==ds.pub);w.pub=!w.pub;const s=dlg.scrollTop;paint();dlg.scrollTop=s;return toast(w.pub?'오픈 스튜디오에 공개했습니다.':'비공개로 바꿨습니다.')}
 if(ds.g)cat_=ds.g;if(ds.lk){const a=by(me);if(+ds.need>a.cnt)return toast(`출석 ${ds.need}일에 받습니다. ${ds.need-a.cnt}일 남았습니다.`);a.lk[ds.lk]=ds.o}
 if(ds.sw){const a=by(me),k=ds.sw,c=ds.c;if(['ch','dk','ez'].includes(k)){a.deco[k].c=c;if(k=='ez'&&a.deco.ez.t=='gold')toast('황금 이젤은 색이 바뀌지 않습니다.');if(k=='ch'&&a.deco.ch.t=='throne')toast('왕의 의자는 색이 바뀌지 않습니다.')}else if(k=='w')a.deco.w=c;else a.lk[k]=c}
 if(ds.it){const a=by(me),i=IT.find(i=>i.id==ds.it);if(i&&i.n>a.cnt)return toast(`출석 ${i.n}일에 받습니다. ${i.n-a.cnt}일 남았습니다.`);pick(a,cat_=='cl'?'me':cat_,ds.it)}
 if(b.id=='p10')toast(gain(by(me),10)||'더 받을 아이템이 없습니다.');
 if(ed){const s=ds.g?0:dlg.scrollTop,sl=dlg.querySelector('.seg3')?.scrollLeft||0;paint();render();dlg.scrollTop=s;const z=dlg.querySelector('.seg3');if(z)z.scrollLeft=sl;return}
 if(b.dataset.v){view=b.dataset.v;edit=false;paint();return}if(b.id=='ped'){edit=true;paint();dlg.scrollTop=0;return}
 if('big'in b.dataset)b.parentNode.classList.toggle('big');
 if(b.dataset.k){upk=b.dataset.k;const s=dlg.scrollTop;paint();dlg.scrollTop=s}
 if(b.dataset.del){const a=by(me),k=b.dataset.del;a[k]=a[k].filter(q=>q.id!=b.dataset.i);paint();render()}});
dlg.addEventListener('change',e=>{if(e.target.id=='msg'){by(me).msg=e.target.value.trim()||'작업 중';if(ag[me])ag[me].say={s:by(me).msg,t:5};render();toast('한마디를 바꿨습니다.')}});
/* 사진은 올리기 전에 줄입니다: 긴 쪽 max px, JPEG 품질을 낮춰 가며 lim KB 안쪽으로 */
const kb=n=>n>=1048576?(n/1048576).toFixed(1)+'MB':Math.max(1,Math.round(n/1024))+'KB';let cut='';
const shrink=(f,max=1280,lim=200)=>new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(f);i.onerror=no;i.onload=()=>{const k=Math.min(1,max/Math.max(i.width,i.height)),c=mk(Math.round(i.width*k),Math.round(i.height*k)),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);let q=.8,d;do{d=c.toDataURL('image/jpeg',q);q-=.1}while(d.length*.75>lim*1024&&q>.35);const n=d.length*.75;cut=n<f.size?` 사진은 ${kb(f.size)}에서 ${kb(n)}로 줄였습니다.`:'';ok(d)};i.src=u});
dlg.addEventListener('submit',async e=>{e.preventDefault();const F=e.target,o=by(open),m=by(me);
 if(F.id=='askf'){o.ask.push({id:nid(),by:m.id,q:$('aq').value.trim(),a:''});paint();return toast(o.n+' 작가에게 질문을 남겼습니다.')}
 if(F.dataset.ans){m.ask.find(q=>q.id==F.dataset.ans).a=F.querySelector('input').value.trim();return paint()}
 if(F.id=='pform'){const v=i=>$(i).value.trim(),file=$('pp').files[0],n={intro:v('pi'),top:v('pt').split(',').map(s=>s.trim()).filter(Boolean).slice(0,6),qa:QS.map((_,i)=>v('pq'+i)),ph:m.pf.ph,fun:Object.fromEntries(FUN.map((_,i)=>[i,v('fq'+i)]).filter(q=>q[1])),port:m.pf.port||[]};const med=v('pm');
  const fs=[...$('pw').files];if(fs.length){n.port=n.port.filter(w=>!w.ex);if(n.port.length+fs.length>10)toast('대표 작품은 10장까지입니다. 앞에서부터 10장만 넣었습니다.');for(const q of fs.slice(0,10-n.port.length))try{n.port.push({id:'p'+uid++,src:await shrink(q),t:'대표 작품'})}catch{}}
  if(file)try{n.ph=await shrink(file,480,60)}catch{return toast('이 사진은 열 수 없습니다. JPG나 PNG로 올려 주세요.')}
  const nn=v('pn').replace(/[<>&"']/g,'');if(nn&&A.some(a=>a!==m&&a.n==nn))return toast('이미 다른 작가가 쓰는 이름입니다.');if(nn)m.n=nn;m.pf=n;m.med=med||m.med;edit=false;paint();render();dlg.scrollTop=0;return toast('프로필을 저장했습니다.')}
 const a=m,t=$('ut').value.trim(),k=upk;if(!t&&k!='work')return;
 if(k=='memo')a.memos.unshift({id:nid(),t,at:Date.now()});
 else{const o={id:nid(),t,at:Date.now()};if(k=='work'&&upcats.size){o.cats=[...upcats];upcats.clear()}if(k=='work'){o.pub=uppub;uppub=false}if(k=='show'){o.w=$('uw').value.trim();o.a=$('ua').value;o.b=$('ub').value;if(o.b<o.a)return toast('종료일이 시작일보다 빠릅니다.')}
  try{o.src=await shrink($('uf').files[0])}catch{return toast('이 사진은 열 수 없습니다. JPG나 PNG로 올려 주세요.')}
  a[k=='work'?'works':'shows'].unshift(o)}
 paint();render();dlg.scrollTop=0;toast('올렸습니다.'+(k=='memo'?'':cut))});

/* ---------- 서버와 맞추기: 바깥(lib/artistStudio.js)이 이 네 함수를 쓴다 ---------- */
const presence=()=>{if(!logged&&!vis)return;for(const a of A){if(a.id==me&&!vis)continue;if(a.in&&!ag[a.id])arrive(a);else if(!a.in&&ag[a.id])leave(a)}};
function sync(R){const M=Object.fromEntries(R.seats.map(s=>[s.seat,s]));for(const a of A){const s=M[a.id];if(s&&(a.id!=me||vis)){cleanRoom(a,s.data);a.n=nm(s.data?.n)||nm(s.name)||a.n}}applyShared(R.shared||{});presence();if(vis)renderOpen();else render();if(still)draw(0)}
function snapshot(){const m=by(me),mine=q=>q.by==me;return{
 room:{n:m.n,med:m.med,msg:m.msg,in:m.in,sinceTs:m.sinceTs,cnt:m.cnt,last:m.last,lk:m.lk,deco:m.deco,pf:{...m.pf,port:m.pf.port.map(w=>({id:w.id,src:w.src}))},plan:P[me]||{}},
 posts:[...m.works.map(w=>({id:w.id,kind:'work',src:w.src,at:w.at,body:{t:w.t,pub:!!w.pub,cats:w.cats||[]}})),...m.shows.map(s=>({id:s.id,kind:'show',src:s.src,at:s.at,body:{t:s.t,w:s.w,a:s.a,b:s.b}})),...m.memos.map(x=>({id:x.id,kind:'memo',src:null,at:x.at,body:{t:x.t}}))],
 likes:A.flatMap(a=>a.works.filter(w=>(w.likes||[]).includes(me)).map(w=>w.id)),
 coffee:cofs.filter(mine).map(c=>({id:c.id,at:c.ts,text:c.t})),joins:cofs.filter(c=>!mine(c)&&c.join.includes(me)).map(c=>c.id),
 asked:A.flatMap(a=>a.id==me?[]:a.ask.filter(mine).map(q=>({id:q.id,to:a.uid,q:q.q}))),answers:m.ask.filter(q=>q.a).map(q=>({id:q.id,a:q.a}))}}
/* 올린 사진은 처음엔 data: 주소다. 저장소에 올린 뒤 진짜 주소로 바꿔 끼운다 */
function replaceSrc(M){const m=by(me),f=o=>{if(o&&M[o.src])o.src=M[o.src]};m.works.forEach(f);m.shows.forEach(f);m.pf.port.forEach(f);if(M[m.pf.ph])m.pf.ph=M[m.pf.ph]}
applyShared(init.shared||{});
function start(){if(init.visitor){vis=true;$('open').hidden=false;for(const a of A)if(a.in&&!ag[a.id])put(a);renderOpen()}else enter();requestAnimationFrame(loop)}
for(const n of['click','change','submit','pointerup'])root.addEventListener(n,()=>setTimeout(()=>api.changed?.(),0));
load().then(()=>{if(!dead)start()});
document.fonts?.load('700 13px Galmuri11','층').then(()=>logged&&!dead&&draw(last/1e3)).catch(()=>{});
return{low,look:lk=>man(lk,'front',{stand:1,look:0}),opts:{CH,HC,TC,SK:SC_},OX,OY,sync,snapshot,replaceSrc,destroy(){dead=true;clearInterval(civ);ro.disconnect()}}

}
