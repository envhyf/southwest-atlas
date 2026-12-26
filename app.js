(()=>{
'use strict';
const A=window.ATLAS,$=s=>document.querySelector(s),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const COL=['#6093cd','#b28729','#4ca33f','#7343a9','#bd4c65','#a63e30','#4d650f','#42b1a5'];   // neighbours validated for colour-blind separation
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.substr(i,2),16)*(1-t)+parseInt(b.substr(i,2),16)*t).toString(16).padStart(2,'0')).join('');
const TXT=COL.map((c,i)=>mix(c,'#14242e',[.45,.36,.42,.18,.24,.18,.1,.5][i]));
const OCHRE='#96502a',OCHTXT='#75391b';   // roads: one earth colour, never a basin hue
const PAPER='#f1f5f6',INK='#20313c';
const map=$('#map'),flow=$('#flow'),cx=map.getContext('2d'),fx=flow.getContext('2d'),tip=$('#tip');
const img=new Image();let ready=false;
let w=0,h=0,dpr=1,k=.4,tx=0,ty=0,k0=.4,grow=still?1:0,dim=0;
let sel=null,layers={山:true,水:true,城:true,道:false};

/* ---------- decode the river network ---------- */
const bytes=Uint8Array.from(atob(A.net),c=>c.charCodeAt(0));let bi=0;
const vi=()=>{let r=0,s=0,b;do{b=bytes[bi++];r|=(b&127)<<s;s+=7}while(b&128);return(r>>>1)^-(r&1)};
const NET=A.heads.map(([b,c,n])=>{const p=new Path2D();let x=0,y=0;for(let i=0;i<n;i++){const m=vi();for(let j=0;j<m;j++){x+=vi();y+=vi();j?p.lineTo(x/4,y/4):p.moveTo(x/4,y/4)}}return{b,c,p}}).sort((a,b)=>a.c-b.c);
const poly=(gs)=>{const p=new Path2D();for(const g of gs){for(let i=0;i<g.length;i+=2)i?p.lineTo(g[i],g[i+1]):p.moveTo(g[i],g[i+1]);p.closePath()}return p};
const pair=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i],a[i+1]]);return o};
A.basins.forEach((b,i)=>{b.path=poly(b.g);b.i=i;b.pts=pair(b.p);b.kind='basin';b.box=box(b.g.flat())});
A.lakes.forEach(l=>{l.path=poly(l.g);l.kind='lake';l.p=[l.x,l.y]});
A.rivers.forEach(r=>{r.pts=pair(r.p);r.box=box(r.p);r.path=new Path2D();r.pts.forEach((q,i)=>i?r.path.lineTo(...q):r.path.moveTo(...q));r.kind='river';
  r.len=[0];for(let i=1;i<r.pts.length;i++)r.len.push(r.len[i-1]+Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]));
  r.s=({'黑惠江（漾濞江）':'黑惠江','把边江—李仙江':'李仙江','独龙江—恩梅开江':'独龙江','元江（红河）':'元江','榕江（平江河）':'平江河'})[r.n]||r.n.replace(/（.*/,'')});
// canals of the Dujiangyan fan join the drawn network as mid-sized rivers
A.rivers.forEach(r=>{if(r.f)NET.push({b:r.b,c:3.6,p:r.path})});
const ROADS=(window.ROADS||[]).map(r=>{const o={...r,kind:'road',s:r.n,r:2,c:OCHTXT,pts:pair(r.p),qs:pair(r.q),box:box(r.p),path:new Path2D()};o.pts.forEach((q,i)=>i?o.path.lineTo(...q):o.path.moveTo(...q));o.len=[0];for(let i=1;i<o.pts.length;i++)o.len.push(o.len[i-1]+Math.hypot(o.pts[i][0]-o.pts[i-1][0],o.pts[i][1]-o.pts[i-1][1]));o.top=Math.max(...o.e);return o});
// towns born where rivers meet belong on the first view
const MEET=['泸州','涪陵','宜宾','乐山','攀枝花','景洪'];
A.peaks.forEach(p=>p.kind='peak');A.cities.forEach(p=>p.kind='city');A.junc.forEach(p=>p.kind='junc');A.ranges.forEach(r=>{r.kind='range';r.pts=pair(r.p);{const a=r.pts[0],b=r.pts[r.pts.length-1];if(b[1]<a[1]&&a[1]-b[1]>Math.abs(b[0]-a[0])*.8)r.pts.reverse()}r.box=box(r.p)});
function box(a){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<a.length;i+=2){x0=Math.min(x0,a[i]);x1=Math.max(x1,a[i]);y0=Math.min(y0,a[i+1]);y1=Math.max(y1,a[i+1])}return[x0,y0,x1,y1]}

/* ---------- view ---------- */
const phone=matchMedia('(max-width:760px),(max-height:500px)'),mobile=()=>phone.matches,wide=()=>w>h;
// phones: one sheet with three stops (title / summary / profile); the map keeps whatever the sheet leaves
const sheet=$('#sheet'),grip=$('#grip');let stop=1,vis=[0,0,0];
function setSheet(n=stop){stop=n;if(!mobile()){sheet.style.transform='';sheet.removeAttribute('data-stop');return}
  const H=$('#head'),safe=parseFloat(getComputedStyle(sheet).paddingBottom)||0,at=e=>{let y=e.offsetHeight;for(;e&&e!==sheet;e=e.offsetParent)y+=e.offsetTop;return y};
  sheet.scrollTop=0;sheet.classList.toggle('one',!!sel&&sel.kind!=='basin');const full=sheet.offsetHeight;vis=[at(H.querySelector('h1'))+8+safe,at(sel||layers.道?H:$('#basins'))+10+safe,full].map(v=>Math.min(v,full));
  sheet.dataset.stop=n;sheet.style.transform=`translateY(${full-vis[n]}px)`;document.documentElement.style.setProperty('--sheet',vis[n]+'px');
  grip.setAttribute('aria-expanded',n===2);grip.setAttribute('aria-label',n===2?'收起剖面':n?'展开剖面':'展开说明')}
const area=()=>wide()?[62,64,30,sheet.offsetWidth+16]:[66,10,vis[stop]+40,10];
function fitBox(b,pad){const[p0,p1,p2,p3]=pad,kk=Math.min((w-p3-p1)/(b[2]-b[0]),(h-p0-p2)/(b[3]-b[1]));return{k:kk,x:p3+(w-p3-p1)/2-kk*(b[0]+b[2])/2,y:p0+(h-p0-p2)/2-kk*(b[1]+b[3])/2}}
function home(){return mobile()?fitBox(A.bb,area()):fitBox(A.bb,[Math.min(54,h*.06),w*.025,h*.035,w*.035])}
function pads(){return mobile()?area().map((v,i)=>v+(i%2?24:14)):[90,w*.08,90,w*.36]}
const clampK=v=>Math.max(k0*.8,Math.min(Math.max(2.4,k0*14),v));
let anim=0;
function go(v,ms=900){cancelAnimationFrame(anim);tip.style.opacity=0;v.k=clampK(v.k);if(still||!ms){k=v.k;tx=v.x;ty=v.y;return paint()}
  const a={k,cx:(w/2-tx)/k,cy:(h/2-ty)/k},b={k:v.k,cx:(w/2-v.x)/v.k,cy:(h/2-v.y)/v.k},t0=performance.now();
  const f=t=>{const u=Math.min(1,(t-t0)/ms),e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;k=a.k*Math.pow(b.k/a.k,e);const m=Math.abs(b.k-a.k)<1e-4?e:(1/a.k-1/k)/(1/a.k-1/b.k);
    tx=w/2-k*(a.cx+(b.cx-a.cx)*m);ty=h/2-k*(a.cy+(b.cy-a.cy)*m);paint();if(u<1)anim=requestAnimationFrame(f)};anim=requestAnimationFrame(f)}
function zoomAt(x,y,f){const n=clampK(k*f);tx=x-(x-tx)*n/k;ty=y-(y-ty)*n/k;k=n;paint()}
function resize(){const first=!w,wasHome=Math.abs(k-k0)<1e-3;w=innerWidth;h=innerHeight;setSheet();dpr=Math.min(2,devicePixelRatio||1);for(const c of[map,flow]){c.width=w*dpr;c.height=h*dpr}
  const v=home();k0=v.k;if(first||wasHome){k=v.k;tx=v.x;ty=v.y}drawChart();paint()}
let q=0;function paint(){if(!q)q=requestAnimationFrame(()=>{q=0;render()})}

/* ---------- drawing ---------- */
const LW=[.3,.42,.6,.85,1.2,1.7,2.35,3.1,3.9],LA=[.34,.46,.6,.74,.86,.95,1,1,1];
const active=()=>!sel?-1:sel.kind==='basin'?sel.i:sel.kind==='river'?sel.b:-1;
function render(){
  document.body.classList.toggle('in',k>k0*1.12);
  const z=k/k0,g=cx,ab=active();g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=PAPER;g.fillRect(0,0,w,h);
  g.setTransform(k*dpr,0,0,k*dpr,tx*dpr,ty*dpr);g.imageSmoothingQuality='high';if(ready)g.drawImage(img,0,0);
  if(ab>=0&&dim>0){const m=new Path2D();m.rect(-9e3,-9e3,3e4,3e4);m.addPath(A.basins[ab].path);g.fillStyle=PAPER;g.globalAlpha=.66*dim;g.fill(m,'evenodd');g.globalAlpha=1}
  g.lineJoin=g.lineCap='round';
  if(layers.水){
    const ws=Math.pow(z,.36)*Math.max(.62,Math.min(1.12,k0/.36))/k;
    for(const n of NET){const u=Math.max(0,Math.min(1,grow*2.4-(8-n.c)*.18));if(!u)continue;
      let a=(LA[n.c]??.8)*Math.min(1,.86+.14*z)*(layers.道?.42:1);if(ab>=0&&n.b!==ab)a*=1-.86*dim;if(sel?.kind==='river'&&n.b===ab)a*=1-.5*dim;
      if(a*u<.02)continue;g.globalAlpha=a*u;g.strokeStyle=COL[n.b];g.lineWidth=(LW[n.c]??1.05)*ws;g.stroke(n.p)}
    g.globalAlpha=grow;
    for(const l of A.lakes){g.fillStyle='#8fbfd6';g.strokeStyle='#5f9cba';g.lineWidth=.6/k;g.fill(l.path);g.stroke(l.path)}
    if(sel?.kind==='river'){g.globalAlpha=dim;g.strokeStyle='#fff';g.lineWidth=7/k;g.stroke(sel.path);g.strokeStyle=COL[sel.b];g.lineWidth=3.4/k;g.stroke(sel.path)}
    g.globalAlpha=1;
  }
  if(layers.道)for(const r of ROADS){const on=sel===r,a=grow*(sel?.kind==='road'&&!on?1-.78*dim:1);
    g.setLineDash([]);g.globalAlpha=a*.72;g.strokeStyle='#fbfaf6';g.lineWidth=(on?6.4:4.6)/k;g.stroke(r.path);
    g.globalAlpha=a;g.strokeStyle=OCHRE;g.lineWidth=(on?3.4:2.4)/k;g.setLineDash([0,(on?6.2:5.4)/k]);g.stroke(r.path);g.setLineDash([]);g.globalAlpha=1}
  g.setTransform(dpr,0,0,dpr,0,0);labels(z,ab);
}
let occ=[];
const hitBox=(x,y,W,H)=>occ.some(o=>x<o[2]&&x+W>o[0]&&y<o[3]&&y+H>o[1]);
const S=p=>[p[0]*k+tx,p[1]*k+ty];
function uiBoxes(){occ=[];if(mobile())occ.push([0,h-vis[stop]-6,sheet.offsetWidth+6,h]);for(const id of mobile()?['#regions','#search','#layers','#credit']:['#head','#regions','#search','#foot','#layers','#zoom','#credit']){const r=$(id).getBoundingClientRect();occ.push([r.left-6,r.top-6,r.right+6,r.bottom+6])}}
function halo(t,x,y,fill,a=1,hw=3.4){cx.lineJoin='round';cx.lineWidth=hw;cx.strokeStyle='rgba(246,249,249,.82)';cx.globalAlpha=a;cx.strokeText(t,x,y);cx.fillStyle=fill;cx.fillText(t,x,y);cx.globalAlpha=1}
function labels(z,ab){
  uiBoxes();if(grow<.55)return;const ga=Math.min(1,(grow-.55)/.45),base=mobile()?.84:Math.max(.92,Math.min(1.14,w/1440));
  const lv=z>2.9?3:z>1.55?2:1,off=b=>(ab>=0&&b!==ab?1-.8*dim:1)*(layers.道?.6:1);
  // point marks first: their dots claim space, then text finds a free side
  const point=(o,mark,txt,font,fs,color,sub,force)=>{const[x,y]=S(o.p);if(x<8||x>w-8||y<8||y>h-8)return;if(hitBox(x-4,y-4,8,8)&&!force)return;
    cx.font=font;const tw=cx.measureText(txt).width;let sw=0;if(sub){cx.font=`${fs*.8}px Hei`;sw=cx.measureText(sub).width+5}const W=tw+sw;
    for(const[ax,ay]of[[x+(force?14:8),y+fs*.36],[x-8-W,y+fs*.36],[x-W/2,y-9],[x-W/2,y+fs+7]]){if(hitBox(ax-3,ay-fs,W+6,fs+5)&&!force)continue;
      occ.push([ax-3,ay-fs,ax+W+3,ay+5],[x-5,y-5,x+5,y+5]);mark(x,y);cx.textAlign='left';cx.font=font;halo(txt,ax,ay,color,ga);if(sub){cx.font=`${fs*.8}px Hei`;halo(sub,ax+tw+5,ay,'#526570',ga)}return true}};
  const peak=(x,y)=>{cx.globalAlpha=ga;cx.beginPath();cx.moveTo(x,y-5);cx.lineTo(x+4.6,y+3.4);cx.lineTo(x-4.6,y+3.4);cx.closePath();cx.fillStyle=INK;cx.strokeStyle='#fff';cx.lineWidth=2;cx.stroke();cx.fill();cx.globalAlpha=1};
  const ring=r=>(x,y)=>{cx.globalAlpha=ga;cx.beginPath();cx.arc(x,y,r,0,7);cx.fillStyle='#fff';cx.fill();cx.lineWidth=1.3;cx.strokeStyle=INK;cx.stroke();cx.globalAlpha=1};
  const dot=c=>(x,y)=>{cx.globalAlpha=ga;cx.beginPath();cx.arc(x,y,3,0,7);cx.fillStyle=c;cx.strokeStyle='#fff';cx.lineWidth=1.6;cx.stroke();cx.fill();cx.globalAlpha=1};
  const f1=13.5*base,f2=12.5*base;
  if(sel&&sel.p&&['peak','city','junc','lake'].includes(sel.kind))point(sel,(x,y)=>{cx.beginPath();cx.arc(x,y,9,0,7);cx.lineWidth=1.5;cx.strokeStyle=INK;cx.stroke();(sel.kind==='peak'?peak:sel.kind==='lake'?()=>{}:dot(INK))(x,y)},sel.n,`${f1+2}px SongB`,f1+2,INK,sel.kind==='peak'?sel.e+' m':'',true);
  const way=(x,y)=>{cx.beginPath();cx.arc(x,y,3,0,7);cx.fillStyle='#fff';cx.fill();cx.lineWidth=1.6;cx.strokeStyle=OCHRE;cx.stroke()};
  if(sel?.kind==='road'){const n=sel.st.length-1;sel.st.map((o,i)=>[o,i%n?1:0]).sort((a,b)=>a[1]-b[1]).forEach(([o])=>point(o,way,o.n,`${f1}px Hei`,f1,OCHTXT))}
  if(layers.道)for(const r of ROADS)if(!(sel?.kind==='road'&&sel!==r))riverName(r,13*base*Math.min(1.18,Math.pow(z,.12)),ga,z);
  const ranges=()=>{if(!layers.山)return;for(const r of A.ranges)if(r.r<=lv||r===sel)range(r,base,ga,z)};
  const riv=m=>{if(!layers.水)return;for(const r of RS){if(r!==sel&&r.r!==m)continue;if(r===sel&&m!==1)continue;if(m>lv&&!(ab===r.b&&m<=lv+1)&&!(lv===2&&r.km>150))continue;riverName(r,(m===1?14.5:12.5)*base*Math.min(1.18,Math.pow(z,.12)),ga*off(r.b),z)}};
  if(layers.城)for(const c of A.cities)if(c.r===1&&c!==sel)point(c,ring(3.2),c.n,`${f1}px Hei`,f1,INK);
  if(layers.水&&lv===1&&!layers.道)for(const n of MEET){const j=A.junc.find(j=>j.n===n);if(j!==sel)point(j,dot(INK),j.n,`${f2}px Hei`,f2,'#33505f')}
  riv(1);ranges();
  if(layers.山)for(const p of A.peaks)if(p.r<=lv&&p!==sel)point(p,peak,p.n,`${f2}px SongB`,f2,INK,z>1.3||p.r===1?String(Math.round(p.e)):'' );
  if(layers.水&&lv>1)for(const l of A.lakes)if(l.r<lv&&l!==sel)point(l,()=>{},l.n,`${f2}px SongB`,f2,'#2c627c');
  if(layers.城&&lv>1)for(const c of A.cities)if(c.r===2&&c!==sel)point(c,ring(2.6),c.n,`${f2}px Hei`,f2,INK);
  riv(2);
  if(layers.水&&lv>1)for(const j of A.junc)if(j!==sel&&j.r<=lv)point(j,dot(INK),j.n,`${f2}px Hei`,f2,'#33505f');
  if(layers.道&&lv>1)for(const r of ROADS)if(r!==sel&&sel?.kind!=='road')for(const o of r.st)point(o,way,o.n,`${f2}px Hei`,f2,OCHTXT);
  riv(3);
  if(layers.城&&lv>2)for(const c of A.cities)if(c.r===3&&c!==sel)point(c,ring(2.3),c.n,`${f2}px Hei`,f2,'#3b4e59');
}
const RS=[...A.rivers].sort((a,b)=>a.r-b.r||b.km-a.km);
function at(r,d){let lo=0,hi=r.len.length-1;while(hi-lo>1){const m=lo+hi>>1;r.len[m]<=d?lo=m:hi=m}const u=(d-r.len[lo])/((r.len[hi]-r.len[lo])||1);return[r.pts[lo][0]+(r.pts[hi][0]-r.pts[lo][0])*u,r.pts[lo][1]+(r.pts[hi][1]-r.pts[lo][1])*u]}
function riverName(r,fs,a,z){
  const L=r.len[r.len.length-1],n=r.s.length,gap=fs*(r.r===1?1.42:1.16),need=gap*(n+.4)/k;if(L<need*1.15)return;
  const b=r.box;if(b[2]*k+tx<0||b[0]*k+tx>w||b[3]*k+ty<0||b[1]*k+ty>h)return;
  let done=0;const max=r===sel||L*k>1500?Math.max(2,Math.min(6,Math.round(L*k/900))):1,used=[];
  const cand=r.r===1?[.5,.36,.64,.26,.76,.42,.58,.16,.86,.08,.93]:[.5,.34,.68,.22,.8,.12,.9];
  const N=Math.min(255,Math.ceil(L/need*2));for(let i=1;i<=N;i++){let f=1,v=0,j=i;while(j){f/=2;v+=f*(j&1);j>>=1}cand.push(v)}
  for(const fit of[.8,.5,.22]){if(done)break;for(const c of cand){if(done>=max)break;const mid=c*L;if(mid<need/2||mid>L-need/2||used.some(u=>Math.abs(u-mid)*k<560))continue;
    const m0=S(at(r,mid));if(m0[0]<0||m0[0]>w||m0[1]<0||m0[1]>h)continue;
    const p=[];for(let i=0;i<=8;i++)p.push(S(at(r,mid+(i/8-.5)*need)));
    const chord=Math.hypot(p[8][0]-p[0][0],p[8][1]-p[0][1]);if(chord<need*k*fit||used.some(u=>Math.abs(u-mid)*k<560))continue;
    // straight baseline fitted to this reach keeps the characters calm; the river may wander beside it
    let ux=(p[8][0]-p[0][0])/chord,uy=(p[8][1]-p[0][1])/chord;const horiz=Math.abs(ux)>=Math.abs(uy)*.95;
    if(horiz?ux<0:uy<0){ux=-ux;uy=-uy}
    const mx=(p[0][0]+p[8][0])/2,my=(p[0][1]+p[8][1])/2;let lo=0,hi=0;for(const s of p){const d=(s[0]-mx)*-uy+(s[1]-my)*ux;lo=Math.min(lo,d);hi=Math.max(hi,d)}
    const rot=horiz?Math.atan2(uy,ux):Math.atan2(uy,ux)-Math.PI/2;
    for(const o of[lo-fs*.72-2,hi+fs*.72+2]){if(Math.abs(o)>fs*3.2)continue;const cs=[];let ok=true;for(let i=0;i<n;i++){const t=(i-(n-1)/2)*gap,x=mx+ux*t-uy*o,y=my+uy*t+ux*o;if(x<fs||x>w-fs||y<fs||y>h-fs||hitBox(x-fs*.56,y-fs*.56,fs*1.12,fs*1.12)){ok=false;break}cs.push([x,y])}
      if(!ok)continue;cx.font=`${fs}px SongB`;cx.textAlign='center';cx.textBaseline='middle';
      cs.forEach(([x,y],i)=>{cx.save();cx.translate(x,y);cx.rotate(rot);halo(r.s[i],0,0,r.c||TXT[r.b],a);cx.restore();occ.push([x-fs*.6,y-fs*.6,x+fs*.6,y+fs*.6])});
      cx.textBaseline='alphabetic';used.push(mid);done++;break}
  }}
}
function range(r,base,ga,z){
  const P=r.pts.map(S),l=[0];for(let i=1;i<P.length;i++)l.push(l[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  const L=l[l.length-1],n=r.n.length,fs=(r.r===1?14:12.5)*base*Math.min(1.35,Math.pow(z,.22));if(L<fs*n*1.02)return;
  const gap=Math.min(L/(n-.2),fs*4),cs=[];
  for(let i=0;i<n;i++){const d=L/2+(i-(n-1)/2)*gap;let j=1;while(j<l.length-1&&l[j]<d)j++;const u=(d-l[j-1])/(l[j]-l[j-1]);cs.push([P[j-1][0]+(P[j][0]-P[j-1][0])*u,P[j-1][1]+(P[j][1]-P[j-1][1])*u])}
  for(const[dx,dy]of[[0,0],[fs*.8,0],[-fs*.8,0],[0,-fs*.9],[0,fs*.9],[fs*1.5,0],[-fs*1.5,0]]){
    if(cs.some(([x,y])=>hitBox(x+dx-fs*.55,y+dy-fs*.55,fs*1.1,fs*1.1)))continue;
    cx.font=`${fs}px SongL`;cx.textAlign='center';cx.textBaseline='middle';cs.forEach(([x,y],i)=>{halo(r.n[i],x+dx,y+dy,'#22343f',ga*(r===sel?1:.92),3);occ.push([x+dx-fs*.6,y+dy-fs*.6,x+dx+fs*.6,y+dy+fs*.6])});cx.textBaseline='alphabetic';return}
}

/* ---------- water in motion: motes drift from source to sea ---------- */
const MO=[];A.basins.forEach(b=>{const p=b.pts,l=[0];for(let i=1;i<p.length;i++)l.push(l[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const r={pts:p,len:l,b:b.i},n=Math.round(l[l.length-1]/120);for(let i=0;i<n;i++)MO.push({r,d:(i+Math.random()*.7)/n*l[l.length-1],v:9+Math.random()*7})});
let last=0,mark=null;
function motes(t){requestAnimationFrame(motes);const dt=Math.min(.05,(t-last)/1000);last=t;fx.setTransform(dpr,0,0,dpr,0,0);fx.clearRect(0,0,w,h);
  if(layers.水&&!still&&grow>=1){const ab=active(),R=Math.min(1.5,.8*Math.pow(k/k0,.35));
    for(const m of MO){const L=m.r.len[m.r.len.length-1];m.d+=m.v*dt/Math.pow(k/k0,.5);if(m.d>L)m.d=0;const s=S(at(m.r,m.d));if(s[0]<0||s[1]<0||s[0]>w||s[1]>h)continue;
      fx.globalAlpha=Math.min(1,m.d/60,(L-m.d)/60)*(ab<0||ab===m.r.b?.8:.1)*(layers.道?.4:1);fx.fillStyle='#fff';fx.beginPath();fx.arc(s[0],s[1],R,0,7);fx.fill()}fx.globalAlpha=1}
  if(mark){const s=S(mark.p);fx.beginPath();fx.arc(s[0],s[1],6,0,7);fx.fillStyle='#fff';fx.fill();fx.lineWidth=3;fx.strokeStyle=COL[mark.b]||OCHRE;fx.stroke()}}

/* ---------- profile ---------- */
const NS='http://www.w3.org/2000/svg',ch=$('#chart');let CW=0,CH=0;let KM=4500;const EM=5600,road=()=>sel?.kind==='road'?sel:null;
const X=v=>v/KM*(CW-34)+34,Y=v=>(CH-18)-(v/EM)*(CH-24);
const el=(t,a,p=ch)=>{const e=document.createElementNS(NS,t);for(const i in a)e.setAttribute(i,a[i]);p.append(e);return e};
function drawChart(){CW=ch.clientWidth;CH=ch.clientHeight;ch.setAttribute('viewBox',`0 0 ${CW} ${CH}`);ch.replaceChildren();const R=road();KM=R?R.km:4500;
  ch.setAttribute('aria-label',R?`${R.n}沿途海拔变化`:'八条大河从源头到图幅边缘的海拔变化');
  for(const e of[0,2500,5000]){el('line',{x1:34,x2:CW,y1:Y(e),y2:Y(e),stroke:'#20313c','stroke-opacity':e?.1:.3});const t=el('text',{x:28,y:Y(e)+4,'text-anchor':'end'});t.textContent=e}
  if(R){const step=[50,100,200,250,500].find(v=>R.km/v<5.2)||500;
    for(let d=step;d<R.km*.9;d+=step){const t=el('text',{x:X(d),y:CH-3,'text-anchor':'middle'});t.textContent=d}
    for(const[i,a]of[[0,'start'],[R.st.length-1,'end']]){const t=el('text',{x:i?CW:34,y:CH-3,'text-anchor':a});t.textContent=R.st[i].n}
    const d=R.e.map((e,i)=>X(R.km*i/320).toFixed(1)+' '+Y(e).toFixed(1)).join('L');el('path',{d:'M'+d+`L${CW} ${Y(0)}L34 ${Y(0)}Z`,style:`fill:${OCHRE}`,'fill-opacity':.1});el('path',{d:'M'+d,stroke:OCHRE,'stroke-width':2});
    const i=R.e.indexOf(R.top),x=X(R.km*i/320);el('circle',{cx:x,cy:Y(R.top),r:3,fill:OCHRE,stroke:'#fff','stroke-width':1.5});const t=el('text',{x:Math.max(56,Math.min(CW-24,x)),y:Y(R.top)-7,'text-anchor':'middle'});t.textContent=R.top+' 米';
    cur=el('g',{});return cap()}
  for(const d of[0,1000,2000,3000,4000]){const t=el('text',{x:X(d),y:CH-3,'text-anchor':'middle'});t.textContent=d||'源头'}
  const ab=active(),ord=[...A.basins].sort((a,b)=>(a.i===ab)-(b.i===ab));
  for(const b of ord){const n=b.e.length-1;el('path',{d:'M'+b.e.map((e,i)=>X(b.km*i/n).toFixed(1)+' '+Y(e).toFixed(1)).join('L'),stroke:COL[b.i],'stroke-width':b.i===ab?2.6:2,opacity:ab<0||b.i===ab?1:.2})}
  cur=el('g',{});cap()}
let cur;
function cap(b,i){const c=$('#pcap'),ab=active(),R=road();if(R){c.textContent=b?`距${R.st[0].n} ${Math.round(R.km*i/320)} 公里　海拔 ${R.e[i]} 米`:`水一路往下，路一路翻山：最低 ${Math.min(...R.e)} 米，最高 ${R.top} 米`;return}if(b){c.textContent=`${b.n}　距源头 ${Math.round(b.km*i/320)} 公里　海拔 ${b.e[i]} 米`;return}
  c.textContent=ab<0?'大河如何走下高原（横轴：离源头公里数；纵轴：海拔米数）':`${A.basins[ab].n}干流：从 ${A.basins[ab].e[0]} 米降到 ${A.basins[ab].e[320]} 米`}
let finger=false;const trace=e=>{finger=e.pointerType!=='mouse';const r=ch.getBoundingClientRect(),d=Math.max(0,(e.clientX-r.left-34)/(CW-34)*KM),y=e.clientY-r.top,ab=active(),R=road();let best=null,bd=1e9;
  if(R)best=[R,Math.min(320,Math.round(d/R.km*320))];else
  for(const b of A.basins){if(ab>=0&&b.i!==ab)continue;const i=Math.min(320,Math.round(d/b.km*320));if(d>b.km*1.03&&ab<0)continue;const q=Math.abs(Y(b.e[i])-y);if(q<bd){bd=q;best=[b,i]}}
  cur.replaceChildren();if(!best){mark=null;return cap()}const[b,i]=best,x=X(b.km*i/320),yy=Y(b.e[i]);el('line',{x1:x,x2:x,y1:6,y2:Y(0),stroke:'#20313c','stroke-opacity':.25},cur);el('circle',{cx:x,cy:yy,r:4.5,fill:COL[b.i]||OCHRE,stroke:'#fff','stroke-width':2},cur);mark={p:R?R.qs[i]:b.pts[i],b:b.i};hoverB=R?null:b;cap(b,i)};ch.addEventListener('pointermove',trace);ch.addEventListener('pointerdown',trace);
let hoverB=null;ch.addEventListener('pointerleave',()=>{if(finger)return;cur.replaceChildren();mark=null;cap()});ch.addEventListener('click',()=>!finger&&hoverB&&mark&&select(A.basins[hoverB.i]));

/* ---------- selection ---------- */
const num=n=>n.toLocaleString('en-US'),esc=s=>s.replace(/</g,'&lt;');
function head(){const H=$('#head'),s=sel;H.style.setProperty('--c',s&&(s.kind==='basin'||s.kind==='river')?COL[s.kind==='basin'?s.i:s.b]:layers.道&&(!s||s.kind==='road')?OCHRE:INK);H.classList.toggle('weir',!!s&&s.n==='都江堰');H.classList.toggle('list',!s&&layers.道);
  const dl=a=>'<dl>'+a.map(([t,v,u])=>`<div><dt>${t}</dt><dd>${v}<small>${u}</small></dd></div>`).join('')+'</dl>',back=`<button type="button" id="back">${s?.kind==='road'?'返回古道':'返回全图'}</button>`;
  if(!s&&layers.道){H.innerHTML='<h1><i></i>古道</h1><p>水往低处走，人往山外走。站点定在沿途城镇，站间按地形推算，走向为示意。</p><div id="roads">'+ROADS.map((r,i)=>`<button type="button" data-i="${i}">${r.n}</button>`).join('')+'</div>';H.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>select(ROADS[b.dataset.i]))}
  else if(!s)H.innerHTML='<h1>西南山河</h1><p>八条大河从青藏高原与云贵高原散开。以它们的分水岭为界，看山怎样让水转身。</p>';
  else if(s.kind==='basin')H.innerHTML=`<h1><i></i>${s.n}</h1><p>${s.t}</p>`+dl([['图内流域',(s.a/1e4).toFixed(1),'万 km²'],['图内干流',num(s.km),'km']])+back;
  else if(s.kind==='river')H.innerHTML=`<h1><i></i>${esc(s.n.replace(/（.*/,''))}</h1><p>${esc(s.t)}</p>`+dl([['图内河长',num(s.km),'km'],['落差',num(Math.max(0,s.e[0]-s.e[1])),'m']])+back;
  else if(s.kind==='road')H.innerHTML=`<h1><i></i>${s.n}</h1><p>${s.t}</p>`+dl([['推算里程',num(s.km),'km'],['最高处',num(s.top),'m']])+back;
  else if(s.n==='都江堰')H.innerHTML='<h1>都江堰</h1><p>古称灌县。公元前三世纪李冰率众修堰，鱼嘴把岷江分成内外两江，内江穿过宝瓶口，再散成一把扇子，向东南铺满成都平原。</p>'+WEIR+back;
  else if(s.kind==='peak')H.innerHTML=`<h1>${s.n}</h1><p>${s.t}</p>`+dl([['海拔',num(s.e),'m']])+back;
  else if(s.kind==='lake')H.innerHTML=`<h1>${s.n}</h1>`+dl([['湖面海拔（高程数据）',num(s.e),'m']])+back;
  else if(s.kind==='junc')H.innerHTML=`<h1>${s.n}</h1><p>${s.t}</p>`+back;
  else H.innerHTML=`<h1>${s.n}</h1>`+back;
  $('#back')?.addEventListener('click',()=>{select(null);go(home())})}
const WEIR=`<svg id="weir" viewBox="0 0 300 206" role="img" aria-label="都江堰示意：鱼嘴分水，飞沙堰泄洪，宝瓶口引水，四条干渠向东南散开"><g fill="none" stroke="#6093cd" stroke-linecap="round" stroke-linejoin="round">
<path stroke-width="13" d="M34 6C40 26 48 38 58 50"/><path stroke-width="9" d="M55 48C56 84 60 130 82 200"/><path stroke-width="8" d="M60 50C84 62 98 76 112 90"/><path stroke-width="3" stroke-dasharray="1 5.5" d="M90 76C84 88 74 94 64 98"/><path stroke-width="5" d="M112 90L128 98"/>
<path stroke-width="3.2" d="M128 98C160 84 206 80 236 82"/><path stroke-width="3.2" d="M128 98C166 100 200 112 236 122"/><path stroke-width="3.2" d="M128 98C160 112 192 134 220 160"/><path stroke-width="3.2" d="M128 98C142 122 154 154 166 188"/></g>
<path d="M112 72L122 88M106 102L116 107" stroke="#20313c" stroke-width="3.4" stroke-linecap="round"/>
<g><text x="54" y="14">岷江</text><text x="72" y="47" class="k">鱼嘴</text><text x="52" y="152" text-anchor="end">外江</text><text x="70" y="126" class="k">飞沙堰</text><text x="116" y="66" class="k">宝瓶口</text><text x="242" y="86">蒲阳河</text><text x="242" y="127">柏条河</text><text x="226" y="167">走马河</text><text x="172" y="196">江安河</text></g></svg>`;
let fade=0;
function select(s,move=true){sel=s;if(s?.kind==='road'&&!layers.道)setLayer('道',true);region=null;head();syncUI();setSheet(1);drawChart();
  cancelAnimationFrame(fade);dim=still?1:0;const t0=performance.now();if(s&&!still){const f=t=>{dim=Math.min(1,(t-t0)/420);paint();if(dim<1)fade=requestAnimationFrame(f)};fade=requestAnimationFrame(f)}
  if(s&&move){if(s.box){const v=fitBox(s.box,pads());const m=s.f?clampK(4.4):2.4;v.k>m&&recentre(v,s.box,m);go(v)}else if(s.n==='都江堰'){const f=A.rivers.filter(r=>r.f).map(r=>r.box),b=[s.p[0]-6,Math.min(...f.map(b=>b[1])),Math.max(...f.map(b=>b[2])),Math.max(...f.map(b=>b[3]))];const P=mobile()?area():[70,w*.06,70,w*.06+340],v=fitBox(b,P);v.k=clampK(v.k);v.x=(P[3]+w-P[1])/2-v.k*(b[0]+b[2])/2;v.y=(P[0]+h-P[2])/2-v.k*(b[1]+b[3])/2;go(v)}else{const kk=Math.max(k,k0*3.2),P=area(),c=mobile()?[(P[3]+w-P[1])/2,(P[0]+h-P[2])/2]:[w*.58,h*.5];go({k:kk,x:c[0]-kk*s.p[0],y:c[1]-kk*s.p[1]})}}paint()}
function recentre(v,b,m){const P=pads(),c=mobile()?[(P[3]+w-P[1])/2,(P[0]+h-P[2])/2]:[(w*.36+w*.92)/2,h/2];v.k=m;v.x=c[0]-m*(b[0]+b[2])/2;v.y=c[1]-m*(b[1]+b[3])/2}
function setLayer(key,on){layers[key]=on;$(`#layers [data-k=${key}]`).setAttribute('aria-pressed',on)}
let region='全域';
function syncUI(){const ab=active();$('#basins').classList.toggle('has',ab>=0);document.querySelectorAll('#basins button').forEach((b,i)=>b.setAttribute('aria-pressed',i===ab));document.querySelectorAll('#regions button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===region))}
[7,0,1,2,3,4,5,6].sort((a,b)=>a-b).forEach(i=>{const b=document.createElement('button');b.type='button';b.style.setProperty('--b',COL[i]);b.innerHTML='<i></i>'+A.basins[i].n;b.onclick=()=>sel===A.basins[i]?(select(null),go(home())):select(A.basins[i]);$('#basins').append(b)});
[{n:'全域'},...A.regions].forEach(r=>{const b=document.createElement('button');b.type='button';b.textContent=r.n;b.onclick=()=>{select(null);region=r.n;syncUI();if(r.b)setSheet(0);go(r.b?fitBox([Math.min(r.b[0],r.b[2]),Math.min(r.b[1],r.b[3]),Math.max(r.b[0],r.b[2]),Math.max(r.b[1],r.b[3])],mobile()?area():[70,30,30,w*.2]):home())};$('#regions').append(b)});
[['山','山脉'],['水','水系'],['城','城镇'],['道','古道']].forEach(([key,t])=>{const b=document.createElement('button');b.type='button';b.innerHTML=[...t].map(c=>c===key?`<b>${c}</b>`:`<span>${c}</span>`).join('');b.setAttribute('aria-label',t);b.dataset.k=key;b.setAttribute('aria-pressed',layers[key]);b.onclick=()=>{setLayer(key,!layers[key]);if(key==='道'){if(sel&&(sel.kind==='road'||layers.道)){select(null);go(home())}else{head();const at=k<k0*1.12;setSheet(1);if(mobile()&&at)go(home())}}paint()};$('#layers').append(b)});
$('#zi').onclick=()=>go({k:clampK(k*1.7),x:w/2-(w/2-tx)*clampK(k*1.7)/k,y:h/2-(h/2-ty)*clampK(k*1.7)/k},350);$('#zo').onclick=()=>go({k:clampK(k/1.7),x:w/2-(w/2-tx)*clampK(k/1.7)/k,y:h/2-(h/2-ty)*clampK(k/1.7)/k},350);

/* ---------- pointer ---------- */
function near(list,mx,my,bd){let best=null;for(const r of list){const b=r.box;if(mx<b[0]-bd||mx>b[2]+bd||my<b[1]-bd||my>b[3]+bd)continue;for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],c=r.pts[i],vx=c[0]-a[0],vy=c[1]-a[1],t=Math.max(0,Math.min(1,((mx-a[0])*vx+(my-a[1])*vy)/((vx*vx+vy*vy)||1))),d=Math.hypot(a[0]+vx*t-mx,a[1]+vy*t-my);if(d<bd){bd=d;best=r}}}return best}
function pick(x,y,f=1){const lv=k/k0>2.9?3:k/k0>1.55?2:1;let best=null,bd=12*f;
  const pt=(o,r)=>{const s=S(o.p),d=Math.hypot(s[0]-x,s[1]-y);if(d<bd&&d<r*f){bd=d;best=o}};
  if(layers.山)A.peaks.forEach(p=>p.r<=lv&&pt(p,11));if(layers.城)A.cities.forEach(p=>p.r<=lv&&pt(p,10));if(layers.水&&lv>1)A.junc.forEach(p=>p.r<=lv&&pt(p,10));else if(layers.水&&!layers.道)A.junc.forEach(p=>MEET.includes(p.n)&&pt(p,10));if(best)return best;
  if(layers.道){const mx=(x-tx)/k,my=(y-ty)/k;best=near(ROADS,mx,my,8*f/k);if(best)return best}
  const mx=(x-tx)/k,my=(y-ty)/k;if(layers.水){for(const l of A.lakes)if(cx.isPointInPath(l.path,...raw(mx,my)))return l;
  best=near(A.rivers,mx,my,9*f/k)}
  return best}
const raw=(x,y)=>{cx.setTransform(1,0,0,1,0,0);return[x,y]};
const basinAt=(x,y)=>A.basins.find(b=>cx.isPointInPath(b.path,...raw((x-tx)/k,(y-ty)/k)));
const ptr=new Map();let moved=0,pinch=0,hov=null,mid=null,vel=[0,0],lt=0,tap=null;
// the middle of the free map area always stays over the map
const hold=()=>{if(!mobile())return;const P=area(),x=(P[3]+w-P[1])/2,y=(P[0]+h-P[2])/2,b=A.bb;tx=Math.max(x-b[2]*k,Math.min(x-b[0]*k,tx));ty=Math.max(y-b[3]*k,Math.min(y-b[1]*k,ty))};
function glide(){let t0=performance.now();const f=t=>{const d=Math.min(40,t-t0);t0=t;tx+=vel[0]*d;ty+=vel[1]*d;const c=Math.exp(-d/260);vel=[vel[0]*c,vel[1]*c];hold();paint();if(Math.hypot(...vel)>.02)anim=requestAnimationFrame(f)};anim=requestAnimationFrame(f)}
map.addEventListener('pointerdown',e=>{map.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);moved=ptr.size>1?99:0;pinch=0;mid=null;vel=[0,0];lt=e.timeStamp;cancelAnimationFrame(anim);tip.style.opacity=0;if(mark&&e.pointerType!=='mouse'){mark=null;cur.replaceChildren();cap()}});
map.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);
  if(!p){const o=pick(e.clientX,e.clientY);hov=o;map.classList.toggle('hit',!!o);if(o){const s={river:()=>A.basins[o.b].n+'水系',peak:()=>o.e+' 米',lake:()=>'湖泊',junc:()=>o.t,city:()=>'',road:()=>o.g===o.n?'':o.g}[o.kind]();tip.innerHTML=`<b>${o.n}</b><span>${s}</span>`;const W=tip.offsetWidth;tip.style.transform=`translate(${Math.min(w-W-10,e.clientX+14)}px,${Math.max(8,e.clientY-38)}px)`}tip.style.opacity=o?1:0;return}
  const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);ptr.set(e.pointerId,[e.clientX,e.clientY]);
  const slack=e.pointerType==='mouse'?4:9;if(moved>slack&&stop&&mobile())setSheet(0);
  if(ptr.size===1){if(moved>slack){map.classList.add('drag');tx+=dx;ty+=dy;hold();paint();const d=Math.max(1,e.timeStamp-lt);vel=[vel[0]*.6+dx/d*.4,vel[1]*.6+dy/d*.4];lt=e.timeStamp}}
  else{const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pinch){tx+=m[0]-mid[0];ty+=m[1]-mid[1];zoomAt(...m,d/pinch);hold()}pinch=d;mid=m;moved=99;vel=[0,0]}});
const up=e=>{const was=ptr.delete(e.pointerId);map.classList.remove('drag');pinch=0;if(!was||e.type!=='pointerup')return;const x=e.clientX,y=e.clientY,touch=e.pointerType!=='mouse';
  if(moved>(touch?9:4)){if(touch&&!still&&!ptr.size&&e.timeStamp-lt<60&&Math.hypot(...vel)>.15)glide();return}
  const hit=()=>{tap=null;const o=pick(x,y,touch?1.9:1)||basinAt(x,y);o?select(o,o.kind==='basin'||k<k0*1.2):sel&&select(null,false)};
  if(!touch)return hit();
  // touch: a second tap close by zooms in instead of selecting
  if(tap&&Math.hypot(tap.x-x,tap.y-y)<36){clearTimeout(tap.t);tap=null;const n=clampK(k*2);setSheet(0);return go({k:n,x:x-(x-tx)*n/k,y:y-(y-ty)*n/k},320)}
  if(tap)clearTimeout(tap.t);tap={x,y,t:setTimeout(hit,230)}};
map.addEventListener('pointerup',up);map.addEventListener('pointercancel',up);map.addEventListener('pointerleave',()=>tip.style.opacity=0);
map.addEventListener('wheel',e=>{e.preventDefault();cancelAnimationFrame(anim);zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*(e.ctrlKey?.01:.0016)))},{passive:false});
map.addEventListener('keydown',e=>{const d={ArrowLeft:[80,0],ArrowRight:[-80,0],ArrowUp:[0,80],ArrowDown:[0,-80]}[e.key];if(d){tx+=d[0];ty+=d[1];paint();e.preventDefault()}else if(e.key==='+'||e.key==='=')$('#zi').click();else if(e.key==='-')$('#zo').click()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.activeElement!==qi){select(null);go(home())}});

/* ---------- sheet: drag the handle or the title, or tap it ---------- */
let sd=null;
sheet.addEventListener('pointerdown',e=>{if(!mobile()||e.target.closest('#chart,#basins,#roads,#back,a')||stop===2&&sheet.scrollHeight>sheet.clientHeight+1&&!e.target.closest('#grip,h1'))return;sd={y:e.clientY,t:e.timeStamp,d:0,id:e.pointerId}});
addEventListener('pointermove',e=>{if(!sd||e.pointerId!==sd.id)return;sd.d=e.clientY-sd.y;if(Math.abs(sd.d)<6&&!sd.on)return;sd.on=true;sheet.classList.add('pull');const v=Math.max(vis[0],Math.min(vis[2],vis[stop]-sd.d));sd.v=v;sheet.style.transform=`translateY(${vis[2]-v}px)`});
const drop=e=>{if(!sd||e.pointerId!==sd.id)return;const s=sd;sd=null;sheet.classList.remove('pull');
  if(s.on){const sp=s.d/Math.max(1,e.timeStamp-s.t);let n=[0,1,2].sort((a,b)=>Math.abs(vis[a]-s.v)-Math.abs(vis[b]-s.v))[0];if(Math.abs(sp)>.35&&n===stop)n=Math.max(0,Math.min(2,stop+(sp<0?1:-1)));setSheet(n);settle();lift=e.timeStamp}
  else if(e.type==='pointerup'&&e.target.closest('h1'))step()};
let lift=-1e3;const step=()=>{setSheet(stop===2?1:stop+1);settle()};
const settle=()=>{if(k<k0*1.02&&!sel)return go(home(),340);if(stop===2&&sel?.box){const v=fitBox(sel.box,pads()),m=sel.f?clampK(4.4):2.4;v.k>m&&recentre(v,sel.box,m);return go(v,340)}paint()};sheet.addEventListener('transitionend',e=>e.target===sheet&&paint());
addEventListener('pointerup',drop);addEventListener('pointercancel',drop);
grip.addEventListener('click',e=>{if(e.timeStamp-lift>80)step()});

/* ---------- search ---------- */
const qi=$('#q'),hits=$('#hits'),TYPE={basin:'流域',river:'河流',peak:'山峰',range:'山脉',lake:'湖泊',junc:'汇流处',city:'城镇',road:'古道'};
const ALL=[...A.basins,...RS,...A.ranges,...A.peaks,...A.lakes,...A.cities,...A.junc,...ROADS];let cand=[],ci=0;
function find(){const s=qi.value.trim();cand=s?ALL.filter(o=>o.n.includes(s) ||
    (o.kind==='road' && (o.g.includes(s) || (o.n==='成渝东大路' && '成渝古驿道'.includes(s)) || o.st.some(stop=>stop.n.includes(s)) || (o.n==='阆剑古道' && '阆剑古驿道'.includes(s))))).sort((a,b)=>b.n.startsWith(s)-a.n.startsWith(s)).slice(0,30):[];ci=0;hits.hidden=!s;qi.setAttribute('aria-expanded',!!s);
  hits.innerHTML=cand.length?cand.map((o,i)=>`<li role="option" id="h${i}" aria-selected="${!i}">${o.n}<span>${TYPE[o.kind]}${o.kind==='river'?' · '+A.basins[o.b].n:''}</span></li>`).join(''):'<li>图中没有这个名字</li>'}
qi.addEventListener('input',find);
const pickHit=i=>{const o=cand[i];if(!o)return;qi.value='';hits.hidden=true;qi.setAttribute('aria-expanded',false);qi.blur();select(o)};
qi.addEventListener('keydown',e=>{if(e.key==='Enter')pickHit(ci);else if(e.key==='Escape'){hits.hidden=true;qi.value='';qi.blur()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();ci=Math.max(0,Math.min(cand.length-1,ci+(e.key==='ArrowDown'?1:-1)));[...hits.children].forEach((l,i)=>{l.setAttribute('aria-selected',i===ci);i===ci&&l.scrollIntoView({block:'nearest'})});qi.setAttribute('aria-activedescendant','h'+ci)}});
hits.addEventListener('pointerdown',e=>{e.preventDefault();const l=e.target.closest('li[id]');l&&pickHit(+l.id.slice(1))});qi.addEventListener('blur',()=>hits.hidden=true);

/* ---------- start ---------- */
head();syncUI();resize();addEventListener('resize',resize);requestAnimationFrame(motes);
const begin=()=>{ready=true;if(still)return paint();const t0=performance.now(),f=t=>{grow=Math.max(0,Math.min(1,(t-t0)/2200));paint();if(grow<1)requestAnimationFrame(f)};requestAnimationFrame(f)};
img.onload=()=>Promise.race([Promise.all(['SongL','SongB','Hei'].map(f=>document.fonts.load('14px '+f,'山'))),new Promise(r=>setTimeout(r,1500))]).then(begin,begin);img.src='relief.webp';
window.__atlas={select,go,home,find:n=>ALL.find(o=>o.n===n),state:()=>({k,k0,grow,sel:sel?.n})};
})();
