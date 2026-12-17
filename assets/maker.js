/* ろかぽり ツール共通：文字の配置・縦書き・写真の移動・背景の柄・保存 */
(()=>{
"use strict";
const MK=window.MK={};

/* ---------- 書体 ---------- */
const F=MK.F={
  goth:'"Zen Kaku Gothic New","Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP",sans-serif',
  maru:'"Zen Maru Gothic","Hiragino Maru Gothic ProN","Zen Kaku Gothic New","Noto Sans CJK JP",sans-serif',
  min:'"Zen Old Mincho","Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif',
  fude:'"Yuji Syuku","Zen Old Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif',
  num:'"Oswald","Zen Kaku Gothic New","Hiragino Sans","Noto Sans CJK JP",sans-serif'
};
MK.font=(w,s,f)=>`${w} ${Math.max(1,Math.round(s))}px ${F[f]||f}`;

/* 使った文字だけ取り寄せ、届いたら描き直す */
const want=new Map(),got=new Map();
MK.need=(font,text)=>{
  if(!document.fonts||!text)return;
  const key=font.replace(/\b\d+(\.\d+)?px/,"16px");
  let s=want.get(key);if(!s)want.set(key,s=new Set());
  for(const c of String(text))s.add(c);
};
MK.loadFonts=cb=>{
  if(!document.fonts)return;
  const jobs=[];
  for(const [key,set] of want){
    let g=got.get(key);if(!g)got.set(key,g=new Set());
    let t="";for(const c of set)if(!g.has(c)){g.add(c);t+=c}
    if(t)jobs.push(document.fonts.load(key,t).catch(()=>{}));
  }
  want.clear();
  if(jobs.length)Promise.all(jobs).then(()=>{cb&&cb()});
};

/* ---------- 文字 ---------- */
MK.set=(ctx,st,text)=>{ctx.font=MK.font(st.w,st.s,st.f);MK.need(ctx.font,text)};
MK.tw=(ctx,st,text)=>{MK.set(ctx,st,text);return ctx.measureText(String(text)).width};
MK.fitW=(ctx,text,maxW,st,min=8)=>{const w=MK.tw(ctx,st,text);return w>maxW&&w>0?{...st,s:Math.max(min,st.s*maxW/w)}:st};
MK.draw=(ctx,text,x,y,st,align="left",base="alphabetic")=>{
  text=String(text);if(!text)return;
  MK.set(ctx,st,text);ctx.textAlign=align;ctx.textBaseline=base;
  if(st.shadow){ctx.fillStyle=st.shadow;ctx.fillText(text,x+(st.sx??st.s*.07),y+(st.sy??st.s*.07))}
  if(st.stroke){ctx.save();ctx.lineJoin="round";ctx.miterLimit=2;ctx.strokeStyle=st.stroke;ctx.lineWidth=st.sw??st.s*.16;ctx.strokeText(text,x,y);ctx.restore()}
  ctx.fillStyle=st.fill||"#000";ctx.fillText(text,x,y);
};
const NOHEAD="、。，．,.・：；？！?!ー〜～）」』】〕〉》”’ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々…‥";
MK.wrap=(ctx,text,maxW,st)=>{
  MK.set(ctx,st,text);const out=[];
  for(const para of String(text).split("\n")){
    let line="";
    for(const ch of para){
      if(line&&ctx.measureText(line+ch).width>maxW){
        if(NOHEAD.includes(ch)&&line.length>1){out.push(line.slice(0,-1));line=line.slice(-1)+ch}
        else{out.push(line);line=ch}
      }else line+=ch;
    }
    out.push(line);
  }
  return out;
};
/* 枠に収まるまで文字を小さくして折り返す */
MK.fitBox=(ctx,text,maxW,maxH,st,lh=1.3,min=10)=>{
  let s=st.s,lines=[];
  for(let i=0;i<60;i++){
    const t={...st,s};lines=MK.wrap(ctx,text,maxW,t);
    if(lines.length*s*lh<=maxH||s<=min)break;
    s=Math.max(min,s*.94);
  }
  return {st:{...st,s},lines};
};
/* 数字だけ英字書体にした行 */
MK.segs=(text,st,numW)=>{
  const out=[];const re=/([0-9０-９][0-9０-９:：.\/／〜~\-－]*)/g;let last=0,m;text=String(text);
  while((m=re.exec(text))){
    if(m.index>last)out.push({t:text.slice(last,m.index),st});
    out.push({t:m[1].replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/：/g,":").replace(/／/g,"/").replace(/～/g,"〜"),st:{...st,f:"num",w:numW||700,s:st.s*1.08}});
    last=m.index+m[1].length;
  }
  if(last<text.length)out.push({t:text.slice(last),st});
  return out;
};
MK.richW=(ctx,segs)=>segs.reduce((a,g)=>a+MK.tw(ctx,g.st,g.t)+(g.gap||0),0);
MK.scale=(segs,k)=>segs.map(g=>({...g,st:{...g.st,s:g.st.s*k},gap:(g.gap||0)*k,dy:(g.dy||0)*k}));
MK.rich=(ctx,segs,x,y,align="left")=>{
  const ws=segs.map(g=>MK.tw(ctx,g.st,g.t)+(g.gap||0));const W=ws.reduce((a,b)=>a+b,0);
  let xx=align==="center"?x-W/2:align==="right"?x-W:x;
  segs.forEach((g,i)=>{MK.draw(ctx,g.t,xx,y+(g.dy||0),g.st,"left","alphabetic");xx+=ws[i]});
  return W;
};
/* 幅に収まるよう縮めて描く（数字は英字書体） */
MK.line=(ctx,text,x,y,st,maxW,align="left",numW)=>{
  let sg=MK.segs(text,st,numW);const w=MK.richW(ctx,sg);
  if(maxW&&w>maxW)sg=MK.scale(sg,maxW/w);
  return MK.rich(ctx,sg,x,y,align);
};

/* ---------- 縦書き ---------- */
const ROT="ー－―‐-〜～…‥（）「」『』【】〔〕〈〉《》()[]{}＝=→←";
const SMALL="ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ";
const PUNC="、。，．";
const units=text=>{
  const u=[],a=[...String(text)];
  for(let i=0;i<a.length;i++){
    const c=a[i];
    if(/[0-9A-Za-z!?]/.test(c)){let j=i;while(j<a.length&&/[0-9A-Za-z!?.:]/.test(a[j]))j++;const run=a.slice(i,j).join("");u.push({t:run,k:run.length<=2?"h":"r"});i=j-1;continue}
    if(c===" "||c==="　"){u.push({t:c,k:"sp"});continue}
    u.push({t:c,k:ROT.includes(c)?"r":SMALL.includes(c)?"s":PUNC.includes(c)?"p":"c"});
  }
  return u;
};
MK.vh=(ctx,text,st,lh=1.02)=>{
  MK.set(ctx,st,text);let h=0;
  for(const u of units(text))h+=u.k==="r"&&u.t.length>1?ctx.measureText(u.t).width+st.s*.12:u.k==="sp"?st.s*.5:st.s*lh;
  return h;
};
MK.vfit=(ctx,text,maxH,st,min=10,lh=1.02)=>{const h=MK.vh(ctx,text,st,lh);return h>maxH&&h>0?{...st,s:Math.max(min,st.s*maxH/h)}:st};
MK.vdraw=(ctx,text,cx,y,st,lh=1.02)=>{
  MK.set(ctx,st,text);ctx.textAlign="center";ctx.textBaseline="middle";
  const s=st.s;let yy=y;
  const put=(t,x,yc,rot,sx)=>{
    ctx.save();ctx.translate(x,yc);if(rot)ctx.rotate(Math.PI/2);if(sx)ctx.scale(sx,1);
    if(st.shadow){ctx.fillStyle=st.shadow;ctx.fillText(t,s*.06,s*.06)}
    if(st.stroke){ctx.lineJoin="round";ctx.strokeStyle=st.stroke;ctx.lineWidth=st.sw??s*.16;ctx.strokeText(t,0,0)}
    ctx.fillStyle=st.fill||"#000";ctx.fillText(t,0,0);ctx.restore();
  };
  for(const u of units(text)){
    if(u.k==="sp"){yy+=s*.5;continue}
    if(u.k==="r"&&u.t.length>1){const w=ctx.measureText(u.t).width;put(u.t,cx,yy+w/2+s*.06,true);yy+=w+s*.12;continue}
    const yc=yy+s*lh/2;
    if(u.k==="r")put(u.t,cx,yc,true);
    else if(u.k==="h"){const w=ctx.measureText(u.t).width;put(u.t,cx,yc,false,w>s*.96?s*.96/w:0)}
    else if(u.k==="s")put(u.t,cx+s*.1,yc-s*.1);
    else if(u.k==="p")put(u.t,cx+s*.56,yc-s*.56);
    else put(u.t,cx,yc);
    yy+=s*lh;
  }
  return yy-y;
};

/* ---------- 日付 ---------- */
MK.date=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||"");return m?new Date(+m[1],+m[2]-1,+m[3]):null};
MK.wd=d=>"日月火水木金土"[d.getDay()];
MK.md=d=>`${d.getMonth()+1}/${d.getDate()}`;
MK.iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
MK.add=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
MK.today=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())};
MK.hm=v=>v?String(v).replace(/^0(\d)/,"$1"):"";
MK.wdColor=(d,base,sat="#2F7FD8",sun="#E0464F")=>d.getDay()===0?sun:d.getDay()===6?sat:base;

/* ---------- 図形・色 ---------- */
MK.rr=(ctx,x,y,w,h,r)=>{r=Math.max(0,Math.min(r,w/2,h/2));ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()};
MK.rgba=(c,a)=>{const n=parseInt(String(c).slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`};
MK.light=c=>{const n=parseInt(String(c).slice(1),16);return .299*(n>>16&255)+.587*(n>>8&255)+.114*(n&255)>165};
MK.checker=(ctx,x,y,w,h,sz=24)=>{ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle="#F4F6F9";ctx.fillRect(x,y,w,h);ctx.fillStyle="#DDE3EA";for(let j=0;j*sz<h;j++)for(let i=(j%2);i*sz<w;i+=2)ctx.fillRect(x+i*sz,y+j*sz,sz,sz);ctx.restore()};
MK.silhouette=(ctx,x,y,w,h,col)=>{
  const s=Math.min(w/1.25,h),cx=x+w/2,by=y+h;
  ctx.save();ctx.fillStyle=col;
  ctx.beginPath();ctx.arc(cx,by-s*.66,s*.2,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.moveTo(cx-s*.46,by);ctx.bezierCurveTo(cx-s*.46,by-s*.3,cx-s*.3,by-s*.42,cx,by-s*.42);ctx.bezierCurveTo(cx+s*.3,by-s*.42,cx+s*.46,by-s*.3,cx+s*.46,by);ctx.closePath();ctx.fill();
  ctx.restore();
};
/* ろかぽりのだるま（片目＝願かけ／両目＝にっこり） */
const DB=typeof Path2D!=="undefined"?new Path2D("M32 4C18 4 9 16 9 32c0 15 10 28 23 28s23-13 23-28C55 16 46 4 32 4z"):null;
MK.daruma=(ctx,cx,bottom,h,pose,col="#2068B0")=>{
  if(!DB)return;const s=h/62;
  ctx.save();ctx.translate(cx-32*s,bottom-61*s);ctx.scale(s,s);
  ctx.fillStyle="rgba(0,0,0,.16)";ctx.beginPath();ctx.ellipse(32,60,19,2.6,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=col;ctx.fill(DB);ctx.lineWidth=1.6;ctx.strokeStyle="#fff";ctx.stroke(DB);
  ctx.fillStyle="#fff";ctx.beginPath();ctx.ellipse(32,28,14,11.5,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#0B0E14";ctx.beginPath();ctx.arc(26.5,27.5,3.6,0,Math.PI*2);ctx.fill();
  if(pose==="ryo"){ctx.beginPath();ctx.arc(37.5,27.5,3.6,0,Math.PI*2);ctx.fill()}
  else{ctx.strokeStyle="#0B0E14";ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(37.5,27.5,3.2,0,Math.PI*2);ctx.stroke()}
  ctx.strokeStyle="#0B0E14";ctx.lineWidth=2;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(27,34);ctx.quadraticCurveTo(32,pose==="ryo"?38.5:36.8,37,34);ctx.stroke();
  ctx.strokeStyle="#FFD23F";ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(21,47);ctx.quadraticCurveTo(32,53,43,47);ctx.stroke();
  ctx.restore();
};
/* 吹き出し（しっぽの向き：down/left/right） */
MK.bubble=(ctx,text,x,y,maxW,st,tail="down",fill="#fff",ink="#0B0E14")=>{
  if(!text)return null;
  const pad=st.s*.55,lh=1.3;
  const fb=MK.fitBox(ctx,text,maxW-pad*2,st.s*lh*2.05,{...st,fill:ink},lh,st.s*.6);
  const w=Math.min(maxW,Math.max(...fb.lines.map(l=>MK.tw(ctx,fb.st,l)))+pad*2),h=fb.lines.length*fb.st.s*lh+pad*1.5;
  ctx.save();ctx.shadowColor="rgba(0,0,0,.18)";ctx.shadowBlur=st.s*.4;ctx.shadowOffsetY=st.s*.12;
  ctx.fillStyle=fill;MK.rr(ctx,x,y,w,h,Math.min(h/2,st.s*.9));ctx.fill();
  const t=st.s*.7;ctx.beginPath();
  if(tail==="down"){ctx.moveTo(x+w*.3,y+h-1);ctx.lineTo(x+w*.3+t*.4,y+h+t*1.1);ctx.lineTo(x+w*.3+t*1.3,y+h-1)}
  else if(tail==="left"){ctx.moveTo(x+1,y+h*.45);ctx.lineTo(x-t*1.1,y+h*.75);ctx.lineTo(x+1,y+h*.75)}
  else{ctx.moveTo(x+w-1,y+h*.45);ctx.lineTo(x+w+t*1.1,y+h*.75);ctx.lineTo(x+w-1,y+h*.75)}
  ctx.fill();ctx.restore();
  fb.lines.forEach((l,i)=>MK.draw(ctx,l,x+w/2,y+pad*.75+i*fb.st.s*lh,fb.st,"center","top"));
  return {x,y,w,h};
};
/* QRコード（qrcode.js を使う） */
MK.qr=(ctx,text,x,y,size,dark="#0B0E14",light="#FFFFFF")=>{
  if(!window.qrcode||!text)return false;
  try{
    window.qrcode.stringToBytes=window.qrcode.stringToBytesFuncs["UTF-8"]||window.qrcode.stringToBytes;
    const q=window.qrcode(0,"M");q.addData(String(text),"Byte");q.make();
    const n=q.getModuleCount(),qz=3,cell=size/(n+qz*2);
    ctx.fillStyle=light;ctx.fillRect(x,y,size,size);ctx.fillStyle=dark;
    for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))ctx.fillRect(Math.floor(x+(c+qz)*cell),Math.floor(y+(r+qz)*cell),Math.ceil(cell),Math.ceil(cell));
    return true;
  }catch(e){return false}
};

/* ---------- 配色 ---------- */
MK.PAL={
  blue:{name:"ろかぽりブルー",bg:"#2068B0",bg2:"#4FA8E8",ac:"#FFD23F",ink:"#FFFFFF",dark:"#0B2A4F",sub:"#DDF0FF",band:"#0B3D73",bandInk:"#FFFFFF",tag:"#FFD23F",tagInk:"#0B2A4F",plate:"#FFFFFF",plateInk:"#0B2A4F",hi:"#FFD23F"},
  sky:{name:"青空と黄色",bg:"#2E9DEB",bg2:"#A9DCFB",ac:"#FFE03A",ink:"#FFFFFF",dark:"#0B2C55",sub:"#F0FAFF",band:"#0B5CA8",bandInk:"#FFFFFF",tag:"#FFE03A",tagInk:"#0B2C55",plate:"#FFFFFF",plateInk:"#0B2C55",hi:"#FFE03A"},
  navy:{name:"紺とオレンジ",bg:"#0F2B5B",bg2:"#2E5FA8",ac:"#FF8A1F",ink:"#FFFFFF",dark:"#0F2B5B",sub:"#D6E4FA",band:"#FF8A1F",bandInk:"#FFFFFF",tag:"#FF8A1F",tagInk:"#FFFFFF",plate:"#FFFFFF",plateInk:"#0F2B5B",hi:"#FF8A1F"},
  clean:{name:"すっきり白",bg:"#FFFFFF",bg2:"#CFE5F7",ac:"#2068B0",ink:"#0B2A4F",dark:"#0B2A4F",sub:"#3D5878",band:"#2068B0",bandInk:"#FFFFFF",tag:"#2068B0",tagInk:"#FFFFFF",plate:"#2068B0",plateInk:"#FFFFFF",hi:"#A6DBFF"},
  soft:{name:"やわらか",bg:"#FFF3E2",bg2:"#FFD6BF",ac:"#2E9DEB",ink:"#33295A",dark:"#33295A",sub:"#655A85",band:"#2E9DEB",bandInk:"#FFFFFF",tag:"#FF6F7D",tagInk:"#FFFFFF",plate:"#FFFFFF",plateInk:"#33295A",hi:"#FFE03A"},
  red:{name:"紅白",bg:"#D7263D",bg2:"#F35B6D",ac:"#FFFFFF",ink:"#FFFFFF",dark:"#6E0B19",sub:"#FFE3E7",band:"#1C1C1C",bandInk:"#FFFFFF",tag:"#FFFFFF",tagInk:"#D7263D",plate:"#FFFFFF",plateInk:"#1C1C1C",hi:"#FFD23F"}
};

/* ---------- 背景の柄 ---------- */
const rnd=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
MK.BG=[["wave","ウェーブ"],["flow","流線"],["diag","斜めライン"],["dots","ドット"],["burst","放射"],["poly","幾何学"],["circle","サークル"],["hex","ヘキサゴン"],["speed","集中線"],["ring","リング"],["stripe","ストライプ"],["check","チェック"],["sky","やわらかい空"],["grad","グラデーション"],["plain","単色"],["white","白（柄なし）"],["clear","透過（合成用）"]];
MK.bg=(ctx,k,x,y,w,h,P)=>{
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  if(k==="clear"){ctx.restore();return}
  const u=Math.min(w,h)/100,r=rnd(11),A=MK.rgba,c2=P.bg2,ac=P.ac,X2=x+w,Y2=y+h,cx=x+w/2,L=Math.hypot(w,h),lt=MK.light(P.bg),wh=lt?A(c2,.55):"rgba(255,255,255,.14)";
  ctx.fillStyle=k==="white"?"#FFFFFF":P.bg;ctx.fillRect(x,y,w,h);
  const blob=(bx,by,br,col)=>{const g=ctx.createRadialGradient(bx,by,0,bx,by,br);g.addColorStop(0,col);g.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=g;ctx.fillRect(bx-br,by-br,br*2,br*2)};
  switch(k){
  case "wave":
    for(let i=0;i<3;i++){const yy=y+h*(.6+i*.12);ctx.beginPath();ctx.moveTo(x,Y2);ctx.lineTo(x,yy);for(let t=0;t<=1.0001;t+=.01)ctx.lineTo(x+w*t,yy+Math.sin(t*Math.PI*2*(1.1+i*.35)+i*1.7)*u*(4.2-i));ctx.lineTo(X2,Y2);ctx.closePath();ctx.fillStyle=i===2?A(c2,.5):i===1?wh:A(c2,.28);ctx.fill()}
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+h*.1);for(let t=0;t<=1.0001;t+=.01)ctx.lineTo(x+w*t,y+h*.1+Math.sin(t*Math.PI*2.3+1)*u*2.4);ctx.lineTo(X2,y);ctx.closePath();ctx.fillStyle=A(c2,.3);ctx.fill();break;
  case "flow":
    for(let i=0;i<7;i++){ctx.beginPath();const y0=y+h*(.15+i*.13),amp=h*(.12+r()*.1);ctx.moveTo(x-w*.05,y0);ctx.bezierCurveTo(x+w*.3,y0-amp,x+w*.6,y0+amp,X2+w*.05,y0-amp*.4);ctx.lineWidth=u*(1.2+r()*5);ctx.strokeStyle=i===3?A(ac,.85):i%2?wh:A(c2,.4);ctx.stroke()}break;
  case "diag":
    ctx.translate(cx,y+h/2);ctx.rotate(-Math.PI/6);
    ctx.fillStyle=A(c2,lt?.5:.3);for(let i=-L;i<L;i+=u*10)ctx.fillRect(i,-L,u*3.2,2*L);
    ctx.fillStyle=ac;ctx.fillRect(-L,L*.24,2*L,u*2.2);ctx.fillStyle=A(c2,.55);ctx.fillRect(-L,-L*.3,2*L,u*1.2);break;
  case "dots":{
    const sp=u*4.2;for(let yy=y+sp/2;yy<Y2;yy+=sp)for(let xx=x+sp/2;xx<X2;xx+=sp){const d=Math.hypot(xx-X2,yy-Y2)/L,rr=sp*.42*Math.max(0,1-d*1.6);if(rr>.6){ctx.fillStyle=A(c2,lt?.75:.5);ctx.beginPath();ctx.arc(xx,yy,rr,0,Math.PI*2);ctx.fill()}const d2=Math.hypot(xx-x,yy-y)/L,r2=sp*.3*Math.max(0,1-d2*2.6);if(r2>.6){ctx.fillStyle=A(ac,.8);ctx.beginPath();ctx.arc(xx,yy,r2,0,Math.PI*2);ctx.fill()}}
    break}
  case "burst":{
    const ox=cx,oy=y+h*.42,n=28;for(let i=0;i<n;i+=2){ctx.beginPath();ctx.moveTo(ox,oy);ctx.arc(ox,oy,L,i/n*Math.PI*2,(i+1)/n*Math.PI*2);ctx.closePath();ctx.fillStyle=A(c2,lt?.4:.22);ctx.fill()}
    blob(ox,oy,Math.min(w,h)*.45,lt?"rgba(255,255,255,.9)":"rgba(255,255,255,.22)");break}
  case "poly":
    for(let i=0;i<16;i++){ctx.beginPath();const px=x+r()*w,py=y+r()*h,s=u*(14+r()*26);ctx.moveTo(px,py-s);ctx.lineTo(px+s*(.6+r()*.5),py+s*.6);ctx.lineTo(px-s*(.6+r()*.5),py+s*(.3+r()*.5));ctx.closePath();ctx.fillStyle=i%7===0?A(ac,.75):i%2?wh:A(c2,lt?.45:.24);ctx.fill()}break;
  case "circle":
    for(let i=0;i<7;i++){ctx.beginPath();ctx.arc(x+r()*w,y+r()*h,u*(10+r()*30),0,Math.PI*2);ctx.fillStyle=i%2?wh:A(c2,lt?.5:.28);ctx.fill()}
    ctx.beginPath();ctx.arc(x+w*.86,y+h*.16,u*9,0,Math.PI*2);ctx.lineWidth=u*1.6;ctx.strokeStyle=ac;ctx.stroke();break;
  case "hex":{
    const R=u*6.5,dx=R*Math.sqrt(3),dy=R*1.5;let k2=0;
    for(let row=-1;row*dy<h+R;row++)for(let col=-1;col*dx<w+dx;col++){const hx=x+col*dx+(row%2?dx/2:0),hy=y+row*dy;ctx.beginPath();for(let a=0;a<6;a++){const t=Math.PI/3*a+Math.PI/6;ctx.lineTo(hx+R*.92*Math.cos(t),hy+R*.92*Math.sin(t))}ctx.closePath();const f=r();k2++;if(f<.12){ctx.fillStyle=A(c2,lt?.6:.35);ctx.fill()}else if(f>.985){ctx.fillStyle=A(ac,.85);ctx.fill()}else{ctx.lineWidth=u*.25;ctx.strokeStyle=lt?A(c2,.8):"rgba(255,255,255,.16)";ctx.stroke()}}
    break}
  case "speed":{
    const ox=cx,oy=y+h/2,R0=Math.min(w,h)*.42;for(let i=0;i<150;i++){const t=r()*Math.PI*2,wd=.004+r()*.012;ctx.beginPath();ctx.moveTo(ox+Math.cos(t)*R0*(1+r()*.4),oy+Math.sin(t)*R0*(1+r()*.4));ctx.lineTo(ox+Math.cos(t-wd)*L,oy+Math.sin(t-wd)*L);ctx.lineTo(ox+Math.cos(t+wd)*L,oy+Math.sin(t+wd)*L);ctx.closePath();ctx.fillStyle=lt?A(c2,.9):"rgba(255,255,255,.3)";ctx.fill()}
    break}
  case "ring":
    for(const [ox,oy] of [[x,Y2],[X2,y]])for(let i=1;i<9;i++){ctx.beginPath();ctx.arc(ox,oy,u*6.5*i,0,Math.PI*2);ctx.lineWidth=u*(i%3===0?1.8:.9);ctx.strokeStyle=i===4?A(ac,.9):lt?A(c2,.9):A(c2,.42);ctx.stroke()}break;
  case "stripe":
    for(let i=0;x+i*u*12<X2;i++){ctx.fillStyle=lt?A(c2,.45):A(c2,.22);ctx.fillRect(x+i*u*12,y,u*6,h)}
    ctx.fillStyle=ac;ctx.fillRect(x,Y2-u*1.6,w,u*1.6);break;
  case "check":
    ctx.fillStyle=lt?A(c2,.4):A(c2,.2);for(let i=0;x+i*u*16<X2;i++)ctx.fillRect(x+i*u*16,y,u*8,h);for(let j=0;y+j*u*16<Y2;j++)ctx.fillRect(x,y+j*u*16,w,u*8);break;
  case "sky":{
    const g=ctx.createLinearGradient(x,y,x,Y2);g.addColorStop(0,P.bg);g.addColorStop(1,lt?P.bg:c2);ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
    for(let i=0;i<9;i++)blob(x+r()*w,y+r()*h,u*(14+r()*26),lt?A(c2,.55):"rgba(255,255,255,.32)");break}
  case "grad":{
    const g=ctx.createLinearGradient(x,y,X2,Y2);g.addColorStop(0,P.bg);g.addColorStop(1,c2);ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
    blob(x+w*.2,y+h*.15,Math.min(w,h)*.6,"rgba(255,255,255,.18)");break}
  }
  ctx.restore();
};

/* ---------- 写真 ---------- */
MK.readImg=file=>new Promise((res,rej)=>{
  const url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const k=Math.min(1,2400/Math.max(im.naturalWidth,im.naturalHeight));if(k>=1)return res(im);const c=document.createElement("canvas");c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);res(c)};
  im.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("image"))};
  im.src=url;
});
MK.slot=()=>({img:null,px:0,py:0,z:1,r:null});
const dims=im=>[im.naturalWidth||im.width,im.naturalHeight||im.height];
/* mode: cover（枠いっぱい）／fit（切り抜き写真を下にそろえる） */
MK.photo=(ctx,sl,x,y,w,h,o={})=>{
  sl.r={x:o.hx??x,y:o.hy??y,w:o.hw??w,h:o.hh??h};
  if(!sl.img)return false;
  const [iw,ih]=dims(sl.img),mode=o.mode||"cover";let s,dw,dh,dx,dy;
  if(mode==="cover"){
    s=Math.max(w/iw,h/ih)*Math.max(1,sl.z);dw=iw*s;dh=ih*s;
    const bx=x+(w-dw)/2,by=y+(h-dh)*(o.fy??.22);
    sl.px=Math.min(x-bx,Math.max(x+w-dw-bx,sl.px));sl.py=Math.min(y-by,Math.max(y+h-dh-by,sl.py));
    dx=bx+sl.px;dy=by+sl.py;
  }else{
    s=Math.min(w/iw,h/ih)*sl.z;dw=iw*s;dh=ih*s;
    sl.px=Math.max(-w,Math.min(w,sl.px));sl.py=Math.max(-h,Math.min(h,sl.py));
    dx=x+(w-dw)/2+sl.px;dy=y+h-dh+sl.py;
  }
  ctx.drawImage(sl.img,dx,dy,dw,dh);return true;
};
/* 端を溶かす写真（t/b/l/r＝上下左右を溶かす幅の割合） */
MK.photoFade=(ctx,sl,x,y,w,h,o={})=>{
  if(!sl.img){sl.r={x,y,w,h};return false}
  const c=sl.off||(sl.off=document.createElement("canvas"));c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));
  const g=c.getContext("2d");g.clearRect(0,0,c.width,c.height);
  MK.photo(g,sl,0,0,c.width,c.height,{mode:o.mode||"cover",fy:o.fy});
  const t=o.t||0,b=o.b??.28,l=o.l||0,r=o.r||0,Z="rgba(0,0,0,0)";
  const mask=(gr,a0,a1)=>{gr.addColorStop(0,a0?Z:"#000");if(a0)gr.addColorStop(Math.min(.49,a0),"#000");if(a1)gr.addColorStop(Math.max(.51,1-a1),"#000");gr.addColorStop(1,a1?Z:"#000");g.fillStyle=gr;g.fillRect(0,0,c.width,c.height)};
  g.globalCompositeOperation="destination-in";
  if(t||b)mask(g.createLinearGradient(0,0,0,c.height),t,b);
  if(l||r)mask(g.createLinearGradient(0,0,c.width,0),l,r);
  g.globalCompositeOperation="source-over";
  ctx.drawImage(c,x,y,w,h);sl.r={x,y,w,h};return true;
};
MK.bindSlot=(sl,ids,redraw)=>{
  const g=id=>id?document.getElementById(id):null,f=g(ids.file),z=g(ids.zoom),r=g(ids.reset),x=g(ids.clear);
  f&&f.addEventListener("change",async()=>{const file=f.files&&f.files[0];if(!file)return;try{sl.img=await MK.readImg(file);sl.px=sl.py=0;sl.z=1;if(z)z.value=100;redraw()}catch(e){MK.toast("この画像は読み込めませんでした（JPEG・PNGでお試しください）")}});
  z&&z.addEventListener("input",()=>{sl.z=z.value/100;redraw()});
  r&&r.addEventListener("click",()=>{sl.px=sl.py=0;sl.z=1;if(z)z.value=100;redraw()});
  x&&x.addEventListener("click",()=>{sl.img=null;if(f)f.value="";redraw()});
  sl.sync=()=>{if(z)z.value=Math.round(sl.z*100)};
};
/* プレビューの上でドラッグ＝位置、ホイール・2本指＝大きさ */
MK.pan=(cv,getSlots,redraw)=>{
  const pts=new Map();let act=null;
  const P=e=>{const b=cv.getBoundingClientRect();return{x:(e.clientX-b.left)*cv.width/b.width,y:(e.clientY-b.top)*cv.height/b.height}};
  const hit=p=>{const ss=getSlots();for(let i=ss.length-1;i>=0;i--){const s=ss[i];if(s&&s.img&&s.r&&p.x>=s.r.x&&p.x<=s.r.x+s.r.w&&p.y>=s.r.y&&p.y<=s.r.y+s.r.h)return s}return null};
  cv.addEventListener("pointerdown",e=>{const p=P(e);if(!pts.size){act=hit(p);if(!act)return}pts.set(e.pointerId,p);try{cv.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()});
  cv.addEventListener("pointermove",e=>{
    if(!act||!pts.has(e.pointerId))return;const p=P(e),q=pts.get(e.pointerId);
    if(pts.size===1){act.px+=p.x-q.x;act.py+=p.y-q.y}
    else{let o=null;for(const [k,v] of pts)if(k!==e.pointerId)o=v;const d0=Math.hypot(q.x-o.x,q.y-o.y),d1=Math.hypot(p.x-o.x,p.y-o.y);if(d0>4){act.z=Math.max(.3,Math.min(5,act.z*d1/d0));act.sync&&act.sync()}}
    pts.set(e.pointerId,p);redraw();e.preventDefault();
  });
  const up=e=>{pts.delete(e.pointerId);if(!pts.size&&act){act=null;MK.onPan&&MK.onPan()}};
  cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
  cv.addEventListener("wheel",e=>{const s=hit(P(e));if(!s)return;e.preventDefault();s.z=Math.max(.3,Math.min(5,s.z*Math.exp(-e.deltaY*.0015)));s.sync&&s.sync();redraw()},{passive:false});
  return ()=>{const on=getSlots().some(s=>s&&s.img);cv.style.touchAction=on?"none":"auto";cv.style.cursor=on?"grab":"default"};
};

/* ---------- 入力の読み書き ---------- */
MK.vals=root=>{
  const o={};
  root.querySelectorAll("[data-k]").forEach(el=>{
    const k=el.dataset.k;
    if(el.classList.contains("seg")||el.classList.contains("sw")){const b=el.querySelector("[aria-pressed=true]");o[k]=b?b.dataset.v:""}
    else if(el.type==="checkbox")o[k]=el.checked;
    else if(el.type!=="file")o[k]=el.value;
  });
  return o;
};
MK.fill=(root,o)=>{
  if(!o)return;
  root.querySelectorAll("[data-k]").forEach(el=>{
    const k=el.dataset.k;if(!(k in o))return;const v=o[k];
    if(el.classList.contains("seg")||el.classList.contains("sw")){if(el.querySelector(`[data-v="${CSS.escape(String(v))}"]`))el.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.v===String(v))))}
    else if(el.type==="checkbox")el.checked=!!v;
    else if(el.type!=="file")el.value=v;
  });
};
MK.pick=(g,v)=>{g.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.v===String(v))))};
MK.onSeg=(root,cb)=>{root.addEventListener("click",e=>{const b=e.target.closest(".seg button,.sw button");if(!b||b.disabled||!root.contains(b))return;const g=b.parentElement;if(!g.dataset.k)return;MK.pick(g,b.dataset.v);cb(g.dataset.k,b.dataset.v,b)})};
MK.opts=(el,list,cur)=>{el.innerHTML=list.map(([v,t,sub])=>`<button type="button" data-v="${v}" aria-pressed="${v===cur}">${t}${sub?`<small>${sub}</small>`:""}</button>`).join("")};
MK.store=key=>({get(){try{return JSON.parse(localStorage.getItem(key)||"null")}catch(e){return null}},set(v){try{localStorage.setItem(key,JSON.stringify(v))}catch(e){}},del(){try{localStorage.removeItem(key)}catch(e){}}});
MK.later=fn=>{let q=false;return()=>{if(q)return;q=true;requestAnimationFrame(()=>{q=false;fn()})}};

/* ---------- 保存 ---------- */
let DL=null;
try{if(window.claude&&typeof window.claude.use==="function")window.claude.use("downloads").then(d=>{DL=d}).catch(()=>{})}catch(e){}
MK.toast=(t,ms=2800)=>{let el=document.querySelector(".toast");if(!el){el=document.createElement("div");el.className="toast";el.setAttribute("role","status");document.body.appendChild(el)}el.textContent=t;el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>{el.hidden=true},ms)};
MK.sheet=(url,kind,label)=>{
  const s=document.createElement("div");s.className="sheet";
  s.innerHTML=`<div role="dialog" aria-modal="true" aria-label="できあがり"><b>できあがりました</b><p class="sub">保存されない時は、${kind==="video"?"下の動画のメニュー（︙）から保存してください。":"画像を長押し（パソコンは右クリック）して保存してください。"}</p>${kind==="video"?"<video controls playsinline></video>":"<img alt=\"\">"}<button class="btn" type="button">閉じる</button></div>`;
  const m=s.querySelector(kind==="video"?"video":"img");m.src=url;if(kind!=="video")m.alt=label||"できあがった画像";
  const close=()=>s.remove();s.querySelector("button").onclick=close;s.addEventListener("click",e=>{if(e.target===s)close()});
  document.body.appendChild(s);s.querySelector("button").focus();
};
MK.saveBlob=async(blob,name)=>{
  if(DL){
    try{await DL.save({filename:name,data:blob});MK.toast("保存しました");return true}
    catch(e){const c=e&&e.code;if(c==="declined")return false;if(c==="rate_limited"){MK.toast("少し待ってから、もう一度押してください");return false}}
  }
  const url=URL.createObjectURL(blob);
  try{const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove()}catch(e){}
  if(/^(image|video)\//.test(blob.type))MK.sheet(url,blob.type.startsWith("video")?"video":"image",name);
  return true;
};
MK.savePNG=(cv,name)=>new Promise(res=>cv.toBlob(b=>{if(!b){MK.toast("画像を作れませんでした");res(false);return}res(MK.saveBlob(b,name))},"image/png"));
MK.fname=(s,ext)=>(String(s||"").trim().replace(/[\\/:*?"<>|#&'%()（）「」［］\[\]\s]+/g,"_").replace(/^_+|_+$/g,"").slice(0,40)||"locapoli")+"."+ext;
/* 設定ファイル（写真も含めて保存・読み込み） */
MK.slotData=sl=>{if(!sl||!sl.img)return null;const [iw,ih]=dims(sl.img),k=Math.min(1,1400/Math.max(iw,ih)),c=document.createElement("canvas");c.width=Math.round(iw*k);c.height=Math.round(ih*k);c.getContext("2d").drawImage(sl.img,0,0,c.width,c.height);return{src:c.toDataURL("image/png"),px:sl.px,py:sl.py,z:sl.z}};
MK.slotLoad=(sl,d)=>new Promise(res=>{if(!d||!d.src){sl.img=null;res();return}const im=new Image();im.onload=()=>{sl.img=im;sl.px=d.px||0;sl.py=d.py||0;sl.z=d.z||1;sl.sync&&sl.sync();res()};im.onerror=()=>res();im.src=d.src});
MK.saveJSON=(obj,name)=>MK.saveBlob(new Blob([JSON.stringify(obj)],{type:"application/json"}),name);
MK.readJSON=file=>file.text().then(t=>JSON.parse(t));

/* ---------- ツール一覧（ナビとフッターはここから作る） ---------- */
MK.TOOLS=[
  ["thumbnail","バナー・サムネ","バナー・サムネメーカー"],
  ["profile","Xプロフィール","Xプロフィール一式メーカー"],
  ["post","投稿文テンプレート","投稿文テンプレート"],
  ["cards","政策カード","政策カードメーカー"],
  ["report","議会報告カード","議会報告カードメーカー"],
  ["richmenu","LINEリッチメニュー","LINE公式のリッチメニューメーカー"],
  ["frame","動画フレーム","動画フレームメーカー"],
  ["video","ショート動画編集","ショート動画 自動編集"],
  ["opening","動画オープニング","動画オープニングメーカー"],
  ["prompter","撮影用カンペ","動画撮影用カンペ"],
  ["speech","演説原稿","演説原稿メーカー"],
  ["neta","動画ネタおみくじ","動画ネタおみくじ"],
  ["schedule","日程とSNSルール","選挙日程とSNSルール早見表"],
  ["line","当選ライン計算","当選ラインの目安計算"],
  ["cost","選挙運動費用の上限","選挙運動費用の上限計算"],
  ["bira","ビラ・はがき早見表","ビラ・はがきの枚数早見表"],
  ["prep","立候補の準備リスト","立候補の準備チェックリスト"],
  ["poster","掲示場チェック表","ポスター掲示場チェック表"],
  ["day","1日の街頭予定","1日の街頭予定メーカー"],
  ["week","週間予定表","週間活動予定表メーカー"],
  ["ouen","応援アイコン","応援アイコンフレーム"],
  ["yosegaki","寄せ書き","寄せ書きメーカー"],
  ["boshu","ボランティア募集","ボランティア募集カードメーカー"],
  ["shift","シフト表","ボランティアのシフト表"],
  ["tamegaki","為書き","為書きメーカー"],
  ["ballot","投票用紙の書き方","投票用紙の書き方メーカー"],
  ["qrcard","QR付きカード","QR付き配布カードメーカー"],
  ["sheet","プロフィールシート","プロフィールシート（A4）メーカー"]
];
(function(){
  const nav=document.querySelector(".tnav[data-cur]");
  if(nav){
    const cur=nav.dataset.cur;
    if(!nav.querySelector("a"))nav.innerHTML=MK.TOOLS.map(([k,s])=>`<a href="../${k}/index.html"${k===cur?' aria-current="page"':""}>${s}</a>`).join("");
    const a=nav.querySelector("[aria-current]");
    if(a)requestAnimationFrame(()=>{nav.scrollLeft=Math.max(0,a.offsetLeft-nav.offsetLeft-(nav.clientWidth-a.offsetWidth)/2)});
  }
  document.querySelectorAll(".ftools").forEach(ft=>ft.querySelector("a")||ft.insertAdjacentHTML("beforeend",MK.TOOLS.map(([k,,l])=>`<a href="../${k}/index.html">${l}</a>`).join("")));
})();

/* ---------- 1分アンケート（回答はGoogleスプレッドシートに集まる） ---------- */
MK.SURVEY="https://docs.google.com/forms/d/e/1FAIpQLSctbti9hg2DHS56H-XqQgWyDi-I2zYOTl9J85f6mNx0PnfFyw/viewform";
/* そのツールにチェックが入った状態でフォームを開く */
MK.surveyURL=slug=>{
  const t=MK.TOOLS.find(x=>x[0]===slug);
  return t?MK.SURVEY+"?usp=pp_url&entry.2130093822="+encodeURIComponent(t[2]):MK.SURVEY;
};
(function(){
  const nav=document.querySelector(".tnav[data-cur]"),gf=document.querySelector("footer.gf");
  if(!nav||!gf||document.querySelector(".svy"))return;
  gf.insertAdjacentHTML("beforebegin",`<section class="svy"><div class="wrap"><div class="svy-in"><div class="svy-t"><p class="svy-k">1分アンケート</p><h2>使ってみて、どうでしたか？</h2><p>感想や「こんなツールがほしい」を聞かせてください。いただいた声をもとに、ツールを直したり増やしたりします。</p></div><a class="btn p" href="${MK.surveyURL(nav.dataset.cur)}" target="_blank" rel="noopener">感想を送る</a></div>${nav.dataset.cur==="guide"?"":`<p class="svy-g">どのツールを使えばいいか迷ったら、<a href="../guide/index.html">チャットで探せます →</a></p>`}</div></section>`);
})();


/* ---------- 円に沿った文字（top=true で上側、ふだんは下側） ---------- */
MK.arcText=(g,text,cx,cy,r,st,fill,top)=>{
  const chars=[...String(text||"")];if(!chars.length)return;
  MK.set(g,st,text);
  const sp=st.s*.08,ws=chars.map(c=>g.measureText(c).width),tot=ws.reduce((a,b)=>a+b,0)+sp*(chars.length-1);
  g.save();g.fillStyle=fill;g.textAlign="center";g.textBaseline="middle";
  if(top){let a=-Math.PI/2-tot/r/2;chars.forEach((c,i)=>{const am=a+ws[i]/(2*r);g.save();g.translate(cx+Math.cos(am)*r,cy+Math.sin(am)*r);g.rotate(am+Math.PI/2);g.fillText(c,0,0);g.restore();a+=(ws[i]+sp)/r})}
  else{let a=Math.PI/2+tot/r/2;chars.forEach((c,i)=>{const am=a-ws[i]/(2*r);g.save();g.translate(cx+Math.cos(am)*r,cy+Math.sin(am)*r);g.rotate(am-Math.PI/2);g.fillText(c,0,0);g.restore();a-=(ws[i]+sp)/r})}
  g.restore();
};
MK.arcFit=(g,text,r,span,st,min=14)=>{let s=st.s;for(;s>min;s-=1){MK.set(g,{...st,s},text);const w=g.measureText(text).width*1.08;if(w<=r*span)break}return {...st,s}};

/* ---------- PDF（キャンバスを1ページずつ。A4なら pw=595.28, ph=841.89） ---------- */
MK.pdf=async(canvases,pw=595.28,ph=841.89)=>{
  const enc=new TextEncoder(),parts=[],off=[];let len=0;
  const put=x=>{const b=typeof x==="string"?enc.encode(x):x;parts.push(b);len+=b.length};
  const obj=(n,head,stream)=>{off[n]=len;put(`${n} 0 obj\n${head}\n`);if(stream){put("stream\n");put(stream);put("\nendstream\n")}put("endobj\n")};
  const n=canvases.length,kids=[];
  put("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
  for(let i=0;i<n;i++)kids.push(`${3+i*3} 0 R`);
  obj(2,`<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${n} >>`);
  for(let i=0;i<n;i++){
    const c=canvases[i],W=c.width,H=c.height,pg=3+i*3;let img=null,filter;
    if(window.CompressionStream){try{const px=c.getContext("2d").getImageData(0,0,W,H).data,rgb=new Uint8Array(W*H*3);for(let a=0,b=0;a<px.length;a+=4){rgb[b++]=px[a];rgb[b++]=px[a+1];rgb[b++]=px[a+2]}img=new Uint8Array(await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());filter="/FlateDecode"}catch(e){img=null}}
    if(!img){img=new Uint8Array(await (await new Promise(r=>c.toBlob(r,"image/jpeg",.95))).arrayBuffer());filter="/DCTDecode"}
    const cs=enc.encode(`q ${pw} 0 0 ${ph} 0 0 cm /Im${i} Do Q\n`);
    obj(pg,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im${i} ${pg+1} 0 R >> >> /Contents ${pg+2} 0 R >>`);
    obj(pg+1,`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter ${filter} /Length ${img.length} >>`,img);
    obj(pg+2,`<< /Length ${cs.length} >>`,cs);
  }
  const total=3+n*3,xr=len;let x=`xref\n0 ${total}\n0000000000 65535 f \n`;
  for(let k=1;k<total;k++)x+=String(off[k]).padStart(10,"0")+" 00000 n \n";
  put(x+`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF\n`);
  return new Blob(parts,{type:"application/pdf"});
};
/* 動画の書き出し形式（MP4が使えればMP4） */
MK.recMime=()=>window.MediaRecorder?(["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4;codecs=avc1","video/mp4","video/webm;codecs=vp9","video/webm"].find(t=>MediaRecorder.isTypeSupported(t))||""):"";
/* 線のアイコン（24×24の線画） */
MK.ICON={
  user:"M12 12.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.3-3.6 4.2-5.5 7.5-5.5s6.2 1.9 7.5 5.5",
  doc:"M7 3h7l4 4v14H7zM14 3v4h4M9.5 11h6M9.5 14.5h6M9.5 18h4",
  cal:"M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4",
  mic:"M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5M8.5 20.5h7",
  mail:"M3.5 6h17v12h-17zM3.5 6.5l8.5 7 8.5-7",
  chat:"M4 5h16v11H10l-4.5 3.5V16H4z",
  home:"M4 11l8-6.5 8 6.5M6 9.5V20h12V9.5M10 20v-5.5h4V20",
  heart:"M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z",
  star:"M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z",
  play:"M4 5.5h16v13H4zM10 9v6l5-3z",
  x:"M5 4.5l14 15M19 4.5l-14 15",
  insta:"M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM16.8 7.2h.01",
  pin:"M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.2a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z",
  hand:"M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11.5V7a1.5 1.5 0 0 1 3 0v7c0 4-2.5 6.5-6 6.5-2.6 0-4.4-1.3-5.6-3.5L4 13.8a1.5 1.5 0 0 1 2.6-1.5L8 14",
  phone:"M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16.5 16.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2z",
  flyer:"M5 3.5h14v17H5zM8 7.5h8M8 11h8M8 14.5h5",
  camera:"M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  pen:"M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  people:"M8.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19.5c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M16 11a2.5 2.5 0 1 0 0-5M17.5 15c1.8.4 3 1.8 3.5 4",
  qr:"M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM18.5 18.5H20V20h-1.5zM14 18.5h2v1.5h-2zM18 14h2v2.5",
  check:"M4.5 12.5l5 5 10-11"
};
MK.icon=(g,name,x,y,size,color,lw=1.9)=>{const d=MK.ICON[name];if(!d)return;g.save();g.translate(x,y);g.scale(size/24,size/24);g.strokeStyle=color;g.lineWidth=lw;g.lineCap="round";g.lineJoin="round";g.stroke(new Path2D(d));g.restore()};

/* ---------- Xの文字数（日本語・絵文字は2、URLは23として数える） ---------- */
MK.xlen=text=>{
  let t=String(text||"").normalize("NFC"),n=0;
  t=t.replace(/https?:\/\/[^\s　]+/g,()=>{n+=23;return ""});
  const seg=window.Intl&&Intl.Segmenter?[...new Intl.Segmenter("ja",{granularity:"grapheme"}).segment(t)].map(x=>x.segment):[...t];
  for(const g of seg){
    if(/\p{Extended_Pictographic}/u.test(g)){n+=2;continue}
    for(const ch of g){const c=ch.codePointAt(0);n+=(c<=4351||(c>=8192&&c<=8205)||(c>=8208&&c<=8223)||(c>=8242&&c<=8247))?1:2}
  }
  return n;
};
MK.clen=text=>[...String(text||"")].length;

/* ---------- コピー ---------- */
MK.copy=async text=>{
  try{await navigator.clipboard.writeText(text);MK.toast("コピーしました");return true}catch(e){}
  try{const ta=document.createElement("textarea");ta.value=text;ta.setAttribute("readonly","");ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();const ok=document.execCommand("copy");ta.remove();if(ok){MK.toast("コピーしました");return true}}catch(e){}
  MK.toast("コピーできませんでした。文章を長押しして選んでください");return false;
};

/* ---------- ZIP（無圧縮） ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[i]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0};
MK.zip=async files=>{
  const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  const now=new Date(),dt=((now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1))&0xFFFF,dd=(((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate())&0xFFFF;
  for(const f of files){
    const data=new Uint8Array(await f.blob.arrayBuffer()),name=enc.encode(f.name),crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);
    h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);h.setUint16(28,0,true);
    parts.push(h,name,data);
    const c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);
    c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);
    c.setUint32(42,off,true);cen.push(c,name);
    off+=30+name.length+data.length;
  }
  const csize=cen.reduce((a,x)=>a+x.byteLength,0),e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,csize,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cen,e],{type:"application/zip"});
};
MK.toBlob=cv=>new Promise(r=>cv.toBlob(r,"image/png"));

/* ---------- マイページ：名前・肩書きなどを自動で入れる（見本のままの欄だけ） ---------- */
(function(){
  let me=null;try{me=JSON.parse(localStorage.getItem("lp_me")||"null")}catch(e){}
  let standalone=false;try{standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}catch(e){}
  if(me||standalone){const nav=document.querySelector(".gh .gnav");if(nav&&!nav.querySelector('a[href*="my/"]'))nav.insertAdjacentHTML("afterbegin",'<a href="../my/index.html">マイページ</a>')}
  if(!me||!me.name)return;
  const seg=(location.pathname.match(/\/kokumin\/([^/]+)\//)||[])[1]||"";
  if(/^(tamegaki|yosegaki)$/.test(seg))return;
  const h=String(me.h||"").replace(/^[@＠]/,""),todayJ=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
  const vote=me.vote&&me.vote>=todayJ?me.vote:"";
  const RULES=[
    [/^ろかぽり 太郎$/,me.name],
    [/^ろかぽり太郎$/,String(me.name).replace(/[\s\u3000]/g,"")],
    [/^〇〇市議会議員$/,me.title],
    [/^locapoli$/,h],
    [/^@locapoli$/,h?"@"+h:""],
    [/^〇〇市$/,me.area],
    [/^〇〇県〇〇市$/,me.pref&&me.area?me.pref+me.area:""],
    [/^〇〇市議会議員選挙$/,vote?me.elec:""],
    [/^2027-04-25$/,vote]
  ];
  const run=()=>{
    let n=0;
    document.querySelectorAll("input,textarea").forEach(el=>{
      if(el.closest(".gh,.gf,.svy")||/^(file|checkbox|radio|hidden|button|submit|color|range)$/.test(el.type))return;
      const v0=el.value;let v=null;
      if(!v0&&el.dataset.m==="name")v=me.name;
      else if(!v0&&el.dataset.m==="role")v=me.title;
      else for(const [re,val] of RULES){if(re.test(v0)){v=val;break}}
      if(v&&v!==v0){el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));n++}
    });
    if(n)MK.toast("マイページの名前・肩書きを入れました（書きかえられます）",3600);
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(run,0));else setTimeout(run,0);
})();
})();
