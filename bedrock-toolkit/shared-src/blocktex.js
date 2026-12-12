/* ---------- Block textures ----------
   Every texture here is drawn by code: 16 by 16 pixel art made from noise, bricks, boards, rings and
   so on, in each block's usual color. No game texture files are used. The same code runs on the
   toolkit, the Farm Schematics page and the World Viewer, so a block looks the same everywhere.
   BTX.tex(key) -> {px (RGBA), avg [r,g,b], mode 'opaque'|'cutout'|'blend'}
   BTX.block(name, states) -> how a game block looks: textures per face, shape, tint, light
   BTX.mapColor(name, states) -> [r,g,b] for top-down maps */
const BTX=(()=>{
'use strict';
const S=16;
/* ---------- colors and randomness ---------- */
const hex=h=>{ const n=parseInt(String(h).replace('#',''),16); return [n>>16&255,n>>8&255,n&255]; };
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const mul=(c,k)=>k<=1?[c[0]*k,c[1]*k,c[2]*k]:[c[0]+(255-c[0])*(k-1),c[1]+(255-c[1])*(k-1),c[2]+(255-c[2])*(k-1)];
function hash(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rng(seed){ let s=(seed>>>0)||0x9E3779B9; return ()=>{ s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return s/4294967296; }; }

/* ---------- a 16x16 image ---------- */
function img(){ return {d:new Float32Array(S*S*4)}; }
function px(I,x,y,c,a){ x=((x%S)+S)%S; y=((y%S)+S)%S; const i=(y*S+x)*4; I.d[i]=c[0]; I.d[i+1]=c[1]; I.d[i+2]=c[2]; I.d[i+3]=a===undefined?255:a; }
function get(I,x,y){ x=((x%S)+S)%S; y=((y%S)+S)%S; const i=(y*S+x)*4; return [I.d[i],I.d[i+1],I.d[i+2],I.d[i+3]]; }
function shadePx(I,x,y,k){ const c=get(I,x,y); px(I,x,y,mul(c,k),c[3]); }
// tileable smooth noise in 0..1
function smooth(r,cells){ const g=[]; for(let i=0;i<cells*cells;i++) g.push(r()); const f=t=>t*t*(3-2*t);
  return (x,y)=>{ const fx=x/S*cells, fy=y/S*cells, x0=Math.floor(fx), y0=Math.floor(fy), tx=f(fx-x0), ty=f(fy-y0), G=(a,b)=>g[((b%cells+cells)%cells)*cells+((a%cells+cells)%cells)];
    const a=G(x0,y0)+(G(x0+1,y0)-G(x0,y0))*tx, b=G(x0,y0+1)+(G(x0+1,y0+1)-G(x0,y0+1))*tx; return a+(b-a)*ty; }; }
function noisy(I,r,base,amt,clump,cells){ const n=smooth(r,cells||4); clump=clump===undefined?.5:clump;
  for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const v=((r()-.5)*(1-clump)+(n(x,y)-.5)*clump)*2*amt; px(I,x,y,mul(base,1+v)); } }
function specks(I,r,c,count,len){ for(let i=0;i<count;i++){ const x=Math.floor(r()*S), y=Math.floor(r()*S), l=1+Math.floor(r()*(len||1)); for(let k=0;k<l;k++) px(I,x+k,y,c); } }
// Worley cells: returns per-pixel {id, edge}
function cells(r,n){ const pts=[]; for(let i=0;i<n;i++) pts.push([r()*S,r()*S]);
  const out=[]; for(let y=0;y<S;y++) for(let x=0;x<S;x++){ let d1=1e9,d2=1e9,id=0;
    for(let i=0;i<n;i++) for(const ox of [-S,0,S]) for(const oy of [-S,0,S]){ const dx=x+.5-pts[i][0]-ox, dy=y+.5-pts[i][1]-oy, d=Math.sqrt(dx*dx+dy*dy); if(d<d1){ d2=d1; d1=d; id=i; } else if(d<d2) d2=d; }
    out.push({id,edge:d2-d1}); } return out; }

/* ---------- patterns ---------- */
const P={
  flat(I,r,c){ noisy(I,r,c,.035,.3); },
  stone(I,r,c){ noisy(I,r,c,.13,.65,4); for(let i=0;i<7;i++){ const x=Math.floor(r()*S), y=Math.floor(r()*S), l=1+Math.floor(r()*3); for(let k=0;k<l;k++) shadePx(I,x+k,y,.84); } for(let i=0;i<5;i++) shadePx(I,Math.floor(r()*S),Math.floor(r()*S),1.1); },
  rough(I,r,c){ noisy(I,r,c,.24,.55,5); },
  speckled(I,r,c,o){ noisy(I,r,c,.1,.5); specks(I,r,hex(o.a||'#000'),o.n||14,1); if(o.b) specks(I,r,hex(o.b),o.m||10,1); },
  dirt(I,r,c){ noisy(I,r,c,.2,.45,5); for(let i=0;i<14;i++) shadePx(I,Math.floor(r()*S),Math.floor(r()*S),r()<.5?.78:1.16); },
  sand(I,r,c){ noisy(I,r,c,.07,.35,4); for(let i=0;i<16;i++) shadePx(I,Math.floor(r()*S),Math.floor(r()*S),r()<.5?.9:1.07); },
  cobble(I,r,c){ const C=cells(r,9), sh=[]; for(let i=0;i<9;i++) sh.push(.84+r()*.3);
    C.forEach((p,i)=>{ const x=i%S, y=i/S|0; px(I,x,y,p.edge<1.05?mul(c,.64):mul(c,sh[p.id]*(1+(r()-.5)*.12))); });
    for(let y=S-1;y>=1;y--) for(let x=0;x<S;x++){ if(C[(y-1)*S+x].edge<1.1&&C[y*S+x].edge>=1.1) shadePx(I,x,y,1.14); } },
  gravel(I,r,c){ const C=cells(r,14), tone=[]; for(let i=0;i<14;i++) tone.push(r()<.2?mix(c,[120,95,80],.4):mul(c,.75+r()*.45));
    C.forEach((p,i)=>px(I,i%S,i/S|0,p.edge<.8?mul(c,.55):mul(tone[p.id],1+(r()-.5)*.1))); },
  bricks(I,r,c,o){ const rh=o.rh||4, bw=o.bw||8, m=hex(o.m||'#9b9488');
    for(let y=0;y<S;y++){ const row=Math.floor(y/rh), sh=(row%2)*(bw/2); for(let x=0;x<S;x++){ const bx=Math.floor((x+sh)/bw), k=.86+((hash(row+','+bx+o.k)%100)/100)*.24;
      if(y%rh===rh-1||(x+sh)%bw===bw-1) px(I,x,y,mul(m,.95+r()*.1)); else px(I,x,y,mul(c,k*(y%rh===0?1.08:1)*(1+(r()-.5)*.12))); } } },
  stonebricks(I,r,c){ for(let y=0;y<S;y++){ const row=y>>3, sh=row?4:0; for(let x=0;x<S;x++){ const lx=(x+sh)%8, ly=y%8, xr=(x+sh)%S;
      const k=.92+((hash(row+':'+((x+sh)>>3))%100)/100)*.14; let v=k*(1+(r()-.5)*.14);
      if(ly===7||lx===7&&xr!==15) v=.6; else if(ly===0||lx===0) v*=1.12; else if(ly===6||lx===6) v*=.86;
      px(I,x,y,mul(c,v)); } } },
  tiles(I,r,c){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const lx=x%8, ly=y%8; let v=1+(r()-.5)*.1; if(lx===7||ly===7) v=.62; else if(lx===0||ly===0) v*=1.12; px(I,x,y,mul(c,v)); } },
  polished(I,r,c){ noisy(I,r,c,.05,.6); for(let i=0;i<S;i++){ shadePx(I,i,0,1.14); shadePx(I,0,i,1.14); shadePx(I,i,15,.78); shadePx(I,15,i,.78); } },
  smoothedge(I,r,c){ noisy(I,r,c,.035,.5); for(let i=0;i<S;i++){ shadePx(I,i,0,.84); shadePx(I,i,15,.84); shadePx(I,0,i,.84); shadePx(I,15,i,.84); } },
  chiseled(I,r,c){ P.polished(I,r,c); for(let i=3;i<13;i++){ shadePx(I,i,3,.8); shadePx(I,i,12,.8); shadePx(I,3,i,.8); shadePx(I,12,i,.8); } for(let y=6;y<10;y++) for(let x=6;x<10;x++) shadePx(I,x,y,.86); },
  pillar(I,r,c){ noisy(I,r,c,.05,.5); for(let y=0;y<S;y++){ shadePx(I,1,y,.82); shadePx(I,14,y,.82); shadePx(I,2,y,1.1); } },
  pillarTop(I,r,c){ P.polished(I,r,c); for(let i=4;i<12;i++){ shadePx(I,i,4,.85); shadePx(I,i,11,.85); shadePx(I,4,i,.85); shadePx(I,11,i,.85); } },
  planks(I,r,c){ for(let b=0;b<4;b++){ const seam=Math.floor(r()*14)+1, bk=.92+r()*.14;
      for(let y=b*4;y<b*4+4;y++) for(let x=0;x<S;x++){ let v=bk*(1+(r()-.5)*.08); if(y%4===3) v=.66; else if(x===seam) v*=.72; else if(y%4===0) v*=1.06; if(r()<.07) v*=.88; px(I,x,y,mul(c,v)); } } },
  logSide(I,r,c,o){ const col=[]; for(let x=0;x<S;x++) col.push(.82+r()*.3);
    for(let y=0;y<S;y++) for(let x=0;x<S;x++){ let v=col[x]*(1+(r()-.5)*.1); if(r()<.06) v*=.75; px(I,x,y,mul(c,v)); }
    if(o.birch){ for(let i=0;i<9;i++){ const x=Math.floor(r()*S), y=Math.floor(r()*S), l=2+Math.floor(r()*4); for(let k=0;k<l;k++) px(I,x+k,y,mul(hex('#2E2B26'),1+(r()-.5)*.2)); } } },
  logTop(I,r,c,o){ const bark=hex(o.bark||'#6B5130');
    for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const d=Math.max(Math.abs(x-7.5),Math.abs(y-7.5)); if(d>6.6){ px(I,x,y,mul(bark,.9+r()*.2)); continue; }
      const ring=Math.floor(d*1.1+(r()*.4)); px(I,x,y,mul(c,(ring%2?.9:1.05)*(1+(r()-.5)*.06))); } },
  leaves(I,r,c,o){ const n=smooth(r,4); for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const v=(n(x,y)-.5)*.5+(r()-.5)*.3; const hole=r()<(o.holes===undefined?.16:o.holes);
      px(I,x,y,mul(c,1+v),hole?0:255); } if(o.dots) for(let i=0;i<o.dotn;i++){ const x=Math.floor(r()*14)+1, y=Math.floor(r()*14)+1, d=hex(o.dots); px(I,x,y,d); px(I,x+1,y,mul(d,.85)); } },
  grassTop(I,r,c){ noisy(I,r,c,.17,.4,5); for(let i=0;i<12;i++) shadePx(I,Math.floor(r()*S),Math.floor(r()*S),r()<.5?.86:1.1); },
  grassSide(I,r,c,o){ P.dirt(I,r,hex(o.dirt||'#866043')); const g=c;
    for(let x=0;x<S;x++){ const h=3+(r()<.5?1:0)+(r()<.25?1:0); for(let y=0;y<h;y++) px(I,x,y,mul(g,1+(r()-.5)*.25)); } },
  snowSide(I,r,c,o){ P.dirt(I,r,hex('#866043')); for(let x=0;x<S;x++){ const h=4+(r()<.5?1:0)+(r()<.3?1:0); for(let y=0;y<h;y++) px(I,x,y,mul(c,1+(r()-.5)*.06)); } },
  ore(I,r,c,o){ P[o.base||'stone'](I,r,hex(o.stone||'#7D7D7D'),{}); const oc=c;
    for(let b=0;b<4;b++){ const cx=2+Math.floor(r()*12), cy=2+Math.floor(r()*12); const shape=[[0,0],[1,0],[0,1],[1,1],[-1,0],[0,-1]].slice(0,3+Math.floor(r()*3));
      shape.forEach(([dx,dy],i)=>px(I,cx+dx,cy+dy,mul(oc,i===0?1.25:i===shape.length-1?.75:1+(r()-.5)*.15))); } },
  wool(I,r,c){ noisy(I,r,c,.06,.4); for(let y=0;y<S;y++) for(let x=0;x<S;x++){ if((x+y)%4===0) shadePx(I,x,y,.93); else if((x-y+16)%4===1) shadePx(I,x,y,1.04); } },
  powder(I,r,c){ noisy(I,r,c,.12,.25,6); },
  terracotta(I,r,c){ noisy(I,r,c,.06,.7,3); for(let i=0;i<10;i++) shadePx(I,Math.floor(r()*S),Math.floor(r()*S),r()<.5?.92:1.06); },
  glazed(I,r,c){ const a=mul(c,1.32), b=mul(c,.7);
    for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const dx=x-7.5, dy=y-7.5, d=Math.max(Math.abs(dx),Math.abs(dy)), t=Math.abs(dx)+Math.abs(dy);
      let v=c; if(d>6.5) v=b; else if(Math.abs(t-7)<1) v=a; else if(d<2) v=a; else if(Math.abs(dx)<1||Math.abs(dy)<1) v=b; px(I,x,y,mul(v,1+(r()-.5)*.06)); } },
  glass(I,r,c,o){ const a=o.alpha===undefined?0:o.alpha;
    for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const edge=x===0||y===0||x===15||y===15; px(I,x,y,edge?mul(c,.86):c,edge?235:a); }
    for(const [x,y] of [[3,10],[4,9],[5,8],[6,7],[7,6],[9,11],[10,10],[11,9],[12,4],[13,3]]) px(I,x,y,mul(c,1.35),Math.max(a,150)); },
  water(I,r,c){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const w=Math.sin((x*.55+y*1.35+Math.sin(y*.7)*1.6)); px(I,x,y,mul(c,1+w*.08+(r()-.5)*.05),190); } },
  lava(I,r,c){ const C=cells(r,7); C.forEach((p,i)=>{ const x=i%S, y=i/S|0; px(I,x,y,p.edge<1.2?mul(c,.62):p.edge>3?mul(hex('#FFD34A'),1+(r()-.5)*.08):mul(c,1.1+(r()-.5)*.1)); }); },
  metal(I,r,c){ noisy(I,r,c,.04,.6); for(let i=0;i<S;i++){ shadePx(I,i,0,1.16); shadePx(I,0,i,1.16); shadePx(I,i,15,.72); shadePx(I,15,i,.72); }
    for(let i=2;i<6;i++) shadePx(I,i,2,1.22); shadePx(I,2,3,1.18); for(let i=11;i<14;i++) shadePx(I,i,13,.86); },
  gem(I,r,c){ P.metal(I,r,c); for(let y=3;y<13;y++) for(let x=3;x<13;x++){ if((x+y)%5===0) shadePx(I,x,y,1.2); } },
  mineralBlock(I,r,c){ noisy(I,r,c,.16,.5,5); for(let i=0;i<S;i++){ shadePx(I,i,15,.85); shadePx(I,15,i,.85); } },
  sandstone(I,r,c){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ let v=1+(r()-.5)*.07; if(y<3) v*=1.07; else if(y>12) v*=.86; else if(y%3===0&&r()<.6) v*=.94; px(I,x,y,mul(c,v)); } },
  sandstoneTop(I,r,c){ noisy(I,r,c,.05,.5); },
  snow(I,r,c){ noisy(I,r,c,.03,.5); for(let i=0;i<6;i++) px(I,Math.floor(r()*S),Math.floor(r()*S),mix(c,[200,220,255],.5)); },
  ice(I,r,c,o){ noisy(I,r,c,.05,.6); let x=Math.floor(r()*S), y=0; for(let k=0;k<22;k++){ px(I,x,y,mul(c,1.25)); if(r()<.5) x+=r()<.5?1:-1; else y++; }
    for(let k=0;k<S*S;k++) I.d[k*4+3]=o.alpha||255; },
  obsidian(I,r,c){ noisy(I,r,c,.18,.6,4); for(let i=0;i<12;i++){ const x=Math.floor(r()*S), y=Math.floor(r()*S); px(I,x,y,hex('#4D3A75')); if(r()<.5) px(I,x+1,y,hex('#36275A')); } },
  netherrack(I,r,c){ noisy(I,r,c,.22,.6,5); for(let i=0;i<14;i++) shadePx(I,Math.floor(r()*S),Math.floor(r()*S),.7); },
  deepslate(I,r,c){ for(let y=0;y<S;y++){ const k=.9+r()*.16; for(let x=0;x<S;x++){ let v=k*(1+(r()-.5)*.1); if(r()<.08) v*=.82; px(I,x,y,mul(c,v)); } } for(let i=0;i<6;i++){ const y=Math.floor(r()*S), x=Math.floor(r()*12); for(let k=0;k<4;k++) shadePx(I,x+k,y,1.12); } },
  bedrock(I,r,c){ const C=cells(r,12); C.forEach((p,i)=>px(I,i%S,i/S|0,mul(c,p.edge<1?.45:.75+(hash(p.id+'b')%60)/100))); },
  basaltSide(I,r,c){ for(let x=0;x<S;x++){ const k=.85+r()*.25; for(let y=0;y<S;y++) px(I,x,y,mul(c,k*(1+(r()-.5)*.08))); } },
  crafting(I,r,c){ P.planks(I,r,c); for(let i=0;i<S;i++){ shadePx(I,i,0,.6); shadePx(I,0,i,.6); shadePx(I,i,15,.6); shadePx(I,15,i,.6); shadePx(I,5,i,.72); shadePx(I,10,i,.72); shadePx(I,i,5,.72); shadePx(I,i,10,.72); } },
  bookshelf(I,r,c){ P.planks(I,r,c); const book=['#7A2222','#2D4E8A','#2F6B2F','#8A6D24','#5B2F6E','#8A4A1E','#3B3B3B'];
    for(const [y0,y1] of [[2,7],[9,14]]){ let x=1; while(x<15){ const w=1+(r()<.3?1:0), col=hex(book[Math.floor(r()*book.length)]); const top=y0+(r()<.3?1:0); for(let k=0;k<w&&x<15;k++,x++) for(let y=top;y<=y1;y++) px(I,x,y,mul(col,y===top?1.2:1)); } for(let x2=1;x2<15;x2++) shadePx(I,x2,y1+1,.6); } },
  furnace(I,r,c,o){ P.stone(I,r,c); for(let y=9;y<14;y++) for(let x=4;x<12;x++) px(I,x,y,o.lit?hex(y>11?'#FF9B2F':'#C2410F'):hex('#1E1E1E')); for(let x=3;x<13;x++){ shadePx(I,x,8,.7); shadePx(I,x,3,.75); } },
  chest(I,r,c){ P.planks(I,r,c); for(let x=0;x<S;x++){ shadePx(I,x,5,.55); shadePx(I,x,6,.75); } for(let y=4;y<9;y++) for(let x=7;x<9;x++) px(I,x,y,hex('#D8D3C5')); },
  tnt(I,r,c){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const band=y>=5&&y<=10; px(I,x,y,band?hex('#ECE7DD'):mul(c,(x%4===0?.85:1)*(1+(r()-.5)*.08))); }
    const F={T:['111','010','010','010','010'],N:['1001','1101','1011','1001','1001']}; let x0=2; for(const ch of 'TNT'){ F[ch].forEach((row,yy)=>[...row].forEach((b,xx)=>{ if(b==='1') px(I,x0+xx,y0t+yy,hex('#222')); })); x0+=F[ch][0].length+1; } },
  hay(I,r,c){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ let v=1+(r()-.5)*.2; if(y===3||y===12) v=.62; if(r()<.12) v*=1.15; px(I,x,y,mul(c,v)); } },
  ribs(I,r,c,o){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ let v=1+(r()-.5)*.08; if(x%(o.w||4)===0) v*=.78; if(x%(o.w||4)===1) v*=1.08; px(I,x,y,mul(c,v)); } if(o.spines) for(let i=0;i<8;i++) px(I,Math.floor(r()*S),Math.floor(r()*S),hex('#E9E3B8')); },
  stemTop(I,r,c){ noisy(I,r,c,.06,.5); for(let y=6;y<10;y++) for(let x=6;x<10;x++) px(I,x,y,hex('#6B5A2A')); },
  slime(I,r,c,o){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const edge=x===0||y===0||x===15||y===15, inner=x>=4&&x<=11&&y>=4&&y<=11, innerEdge=inner&&(x===4||x===11||y===4||y===11);
      px(I,x,y,edge?mul(c,.8):innerEdge?mul(c,.7):inner?mul(c,.9):mul(c,1.12),edge||inner?235:o.alpha||170); } },
  pistonTop(I,r,c,o){ P.planks(I,r,hex('#B5945A')); for(let y=5;y<11;y++) for(let x=5;x<11;x++) px(I,x,y,o.sticky?hex('#86C25B'):hex('#9C9C9C')); },
  pistonSide(I,r,c){ P.cobble(I,r,hex('#7E7E7E')); for(let y=0;y<4;y++) for(let x=0;x<S;x++) px(I,x,y,mul(hex('#B5945A'),y===3?.7:1+(r()-.5)*.1)); for(let y=5;y<16;y++) for(let x=6;x<10;x++) px(I,x,y,mul(hex('#9C8C6C'),1+(r()-.5)*.1)); },
  observer(I,r,c){ P.smoothedge(I,r,hex('#6B6B6B')); for(let y=4;y<12;y++) for(let x=2;x<14;x++) px(I,x,y,hex('#2A2A2A')); for(const x of [4,10]) for(let y=6;y<10;y++){ px(I,x,y,hex('#5A5A5A')); px(I,x+1,y,hex('#5A5A5A')); } },
  dispenser(I,r,c){ P.stone(I,r,c); for(let y=4;y<12;y++) for(let x=4;x<12;x++){ const d=Math.hypot(x-7.5,y-7.5); if(d<3.6) px(I,x,y,hex(d<2.2?'#141414':'#2B2B2B')); } },
  hopper(I,r,c){ P.metal(I,r,c); for(let y=4;y<12;y++) for(let x=4;x<12;x++) px(I,x,y,hex('#2C2D30')); },
  lamp(I,r,c,o){ const on=o.on; P.smoothedge(I,r,hex(on?'#B9732D':'#5C3B22')); const C=cells(r,6); C.forEach((p,i)=>{ const x=i%S, y=i/S|0; if(x>1&&x<14&&y>1&&y<14&&p.edge>1) px(I,x,y,mul(hex(on?'#FFD27A':'#8A5A33'),1+(r()-.5)*.1)); }); },
  glow(I,r,c){ const C=cells(r,10); C.forEach((p,i)=>px(I,i%S,i/S|0,p.edge<.9?mul(c,.6):mul(c,.9+(hash(p.id+'g')%40)/100))); },
  lantern(I,r,c){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const lx=x%8, ly=y%8; px(I,x,y,lx===0||ly===0?mul(c,.8):mul(c,1.12+(r()-.5)*.06)); } },
  froglight(I,r,c){ noisy(I,r,mul(c,1.1),.05,.6); for(let i=0;i<S;i++){ shadePx(I,i,0,.8); shadePx(I,0,i,.8); shadePx(I,i,15,.8); shadePx(I,15,i,.8); } },
  copper(I,r,c,o){ if(o.cut){ P.stonebricks(I,r,c); return; } P.metal(I,r,c); for(let i=0;i<10;i++) shadePx(I,Math.floor(r()*S),Math.floor(r()*S),r()<.5?.9:1.1); },
  bulb(I,r,c,o){ P.metal(I,r,c); for(let y=3;y<13;y++) for(let x=3;x<13;x++) px(I,x,y,o.on?hex(Math.hypot(x-7.5,y-7.5)<3?'#FFF2B0':'#F2C058'):hex(Math.hypot(x-7.5,y-7.5)<3?'#7A5A3A':'#4D3828')); },
  crafter(I,r,c){ P.smoothedge(I,r,hex('#7B7B7B')); for(let y=3;y<13;y++) for(let x=3;x<13;x++){ const g=(x-3)%4===3||(y-3)%4===3; px(I,x,y,g?hex('#3F3F3F'):hex('#9E7B55')); } },
  command(I,r,c){ P.metal(I,r,c); for(let y=3;y<13;y++) for(let x=3;x<13;x++) px(I,x,y,mul(c,.62+((x+y)%3===0?.1:0))); for(let i=0;i<5;i++){ px(I,5+i,7,hex('#F4F4F0')); } px(I,8,6,hex('#F4F4F0')); px(I,8,8,hex('#F4F4F0')); },
  composter(I,r,c){ P.planks(I,r,c); for(let y=2;y<14;y++) for(let x=2;x<14;x++) px(I,x,y,mul(hex('#5C4424'),1+(r()-.5)*.25)); },
  farmland(I,r,c,o){ P.dirt(I,r,c); for(let y=0;y<S;y++) if(y%4===1) for(let x=0;x<S;x++) shadePx(I,x,y,.7); if(o.wet) for(let k=0;k<S*S;k++){ I.d[k*4]*=.8; I.d[k*4+1]*=.8; I.d[k*4+2]*=.8; } },
  target(I,r,c){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const d=Math.hypot(x-7.5,y-7.5); px(I,x,y,(Math.floor(d/2)%2===0)?hex('#C0362C'):hex('#E8DED0')); } },
  sponge(I,r,c){ noisy(I,r,c,.08,.5); for(let i=0;i<14;i++){ const x=Math.floor(r()*15), y=Math.floor(r()*15); px(I,x,y,mul(c,.62)); } },
  mushroomBlock(I,r,c,o){ noisy(I,r,c,.06,.5); if(o.spots) for(let i=0;i<5;i++){ const x=Math.floor(r()*13), y=Math.floor(r()*13); for(let a=0;a<3;a++) for(let b=0;b<2;b++) px(I,x+a,y+b,hex('#E8E2D4')); } },
  amethyst(I,r,c){ const C=cells(r,8); C.forEach((p,i)=>px(I,i%S,i/S|0,mul(c,p.edge<1?.8:.95+(hash(p.id+'a')%40)/100))); },
  soul(I,r,c){ P.sand(I,r,c); for(let i=0;i<3;i++){ const x=1+Math.floor(r()*11), y=1+Math.floor(r()*11); for(const [a,b] of [[0,0],[2,0],[1,2],[0,2],[2,2]]) px(I,x+a,y+b,mul(c,.55)); } },
  magma(I,r,c){ const C=cells(r,9); C.forEach((p,i)=>px(I,i%S,i/S|0,p.edge<.9?hex('#F28A1F'):mul(c,.85+(hash(p.id+'m')%30)/100))); },
  nylium(I,r,c){ noisy(I,r,c,.18,.4,5); for(let i=0;i<10;i++) shadePx(I,Math.floor(r()*S),Math.floor(r()*S),1.25); },
  nyliumSide(I,r,c){ P.netherrack(I,r,hex('#6F3534')); for(let x=0;x<S;x++){ const h=3+(r()<.5?1:0)+(r()<.3?1:0); for(let y=0;y<h;y++) px(I,x,y,mul(c,1+(r()-.5)*.2)); } },
  sculk(I,r,c){ noisy(I,r,c,.15,.5); for(let i=0;i<8;i++) px(I,Math.floor(r()*S),Math.floor(r()*S),hex('#2FB9C2')); },
  /* see-through shapes (cutout, drawn on a clear background) */
  plant(I,r,c,o){ const k=o.kind||'grass';
    if(k==='grass'||k==='fern'){ for(let b=0;b<7;b++){ let x=1+Math.floor(r()*14); const h=6+Math.floor(r()*9); for(let y=15;y>15-h;y--){ px(I,x,y,mul(c,.8+((15-y)/h)*.4)); if(r()<.18) x+=r()<.5?1:-1; } } }
    else if(k==='flower'){ const st=hex('#3F7A2A'); for(let y=8;y<16;y++) px(I,7,y,st); px(I,6,11,st); px(I,8,12,st); const h=hex(o.head||'#E8C53A'); for(const [a,b] of [[7,4],[6,5],[8,5],[7,6],[6,4],[8,6],[6,6],[8,4]]) px(I,a,b,mul(h,1+(r()-.5)*.15)); px(I,7,5,hex(o.eye||'#B5651D')); }
    else if(k==='tall'){ for(let b=0;b<5;b++){ let x=2+Math.floor(r()*12); for(let y=15;y>=0;y--){ px(I,x,y,mul(c,.8+r()*.3)); if(r()<.12) x+=r()<.5?1:-1; } } }
    else if(k==='cane'){ for(const x of [3,7,11]) for(let y=0;y<S;y++) px(I,x+(y%8<4?0:0),y,mul(c,y%5===0?.75:1+(r()-.5)*.1)); for(const x of [3,7,11]) for(let y=0;y<S;y+=5) px(I,x+1,y+2,mul(c,.9)); }
    else if(k==='sapling'){ const tr=hex('#6B4A2A'); for(let y=9;y<16;y++) px(I,7,y,tr); for(let y=2;y<10;y++) for(let x=3;x<12;x++){ if(Math.hypot(x-7,y-6)<4.2&&r()<.85) px(I,x,y,mul(c,.8+r()*.4)); } }
    else if(k==='mushroom'){ for(let y=9;y<15;y++) for(let x=7;x<9;x++) px(I,x,y,hex('#E3D9C6')); for(let y=6;y<10;y++) for(let x=4;x<12;x++){ if(y===6&&(x<5||x>10)) continue; px(I,x,y,mul(c,1+(r()-.5)*.15)); } }
    else if(k==='crop'){ for(let b=0;b<6;b++){ const x=1+b*2+Math.floor(r()*2); const h=8+Math.floor(r()*7); for(let y=15;y>15-h;y--) px(I,x,y,mul(c,.8+r()*.3)); px(I,x,15-h,hex(o.head||'#C9B24A')); } }
    else if(k==='kelp'){ let x=7; for(let y=15;y>=0;y--){ px(I,x,y,mul(c,.9+r()*.2)); px(I,x+1,y,mul(c,.75)); if(y%3===0) px(I,x+(y%6?2:-1),y,mul(c,1.1)); if(r()<.2) x+=r()<.5?1:-1; x=Math.max(3,Math.min(11,x)); } }
    else if(k==='bush'){ for(let y=4;y<16;y++) for(let x=1;x<15;x++){ if(Math.hypot(x-7.5,(y-10)*1.2)<6.5&&r()<.75) px(I,x,y,mul(c,.75+r()*.45)); } if(o.head) for(let i=0;i<6;i++) px(I,2+Math.floor(r()*12),6+Math.floor(r()*8),hex(o.head)); }
    else if(k==='dead'){ const t=hex('#7B5A34'); let x=7; for(let y=15;y>4;y--){ px(I,x,y,t); if(y%3===0){ px(I,x-1-(y%2),y-1,t); px(I,x+1+(y%2),y-1,t); } } }
    else if(k==='torch'){ for(let y=6;y<16;y++){ px(I,7,y,hex('#7A5530')); px(I,8,y,hex('#6A4826')); } px(I,7,5,c); px(I,8,5,c); px(I,7,4,mul(c,1.3)); px(I,8,4,mul(c,1.2)); }
    else if(k==='vine'){ for(let i=0;i<70;i++){ const x=Math.floor(r()*S), y=Math.floor(r()*S); px(I,x,y,mul(c,.75+r()*.45)); } }
  },
  rail(I,r,c,o){ for(let y=1;y<S;y+=3) for(let x=1;x<15;x++) px(I,x,y,mul(hex('#6B5130'),1+(r()-.5)*.15)); for(let y=0;y<S;y++){ px(I,3,y,hex(o.gold?'#D9A520':'#9A9A9A')); px(I,12,y,hex(o.gold?'#D9A520':'#9A9A9A')); px(I,4,y,hex('#6E6E6E')); px(I,11,y,hex('#6E6E6E')); } },
  dust(I,r,c){ for(let i=0;i<S;i++){ for(const w of [7,8]){ px(I,i,w,mul(c,.9+r()*.2)); px(I,w,i,mul(c,.9+r()*.2)); } } },
  litter(I,r,c,o){ const cols=(o.cols||['#A0602A','#C98A3A','#7A4A22']).map(hex); for(let i=0;i<34;i++){ const x=Math.floor(r()*15), y=Math.floor(r()*15), cc=cols[Math.floor(r()*cols.length)]; px(I,x,y,cc); if(r()<.5) px(I,x+1,y,mul(cc,.85)); } },
  lily(I,r,c){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const d=Math.hypot(x-7.5,y-7.5), ang=Math.atan2(y-7.5,x-7.5); if(d<7.2&&!(ang>-.25&&ang<.25&&d>1.5)) px(I,x,y,mul(c,.85+r()*.3)); } },
  door(I,r,c,o){ P.planks(I,r,c); if(o.window) for(let y=2;y<7;y++) for(let x=3;x<13;x++) if(x!==7&&x!==8) px(I,x,y,[0,0,0],0); for(let i=0;i<S;i++){ shadePx(I,i,0,.7); shadePx(I,0,i,.7); shadePx(I,15,i,.7); shadePx(I,i,15,.7); } },
  trapdoor(I,r,c){ P.planks(I,r,c); for(const [x,y] of [[4,4],[11,4],[4,11],[11,11]]) for(let a=0;a<2;a++) for(let b=0;b<2;b++) px(I,x+a-1,y+b-1,[0,0,0],0); },
  bars(I,r,c){ for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const on=x%4===1||y===0||y===15; px(I,x,y,on?mul(c,x%4===1?1.1:.9):[0,0,0],on?255:0); } },
};
const y0t=6; // TNT letters row

/* ---------- named colors ---------- */
const DYE={white:'#E9ECEC',orange:'#F07613',magenta:'#BD44B3',light_blue:'#3AAFD9',yellow:'#F8C527',lime:'#70B919',pink:'#ED8DAC',gray:'#3E4447',light_gray:'#8E8E86',silver:'#8E8E86',cyan:'#158991',purple:'#792AAC',blue:'#35399D',brown:'#724728',green:'#546D1B',red:'#A12722',black:'#141519'};
const CONCRETE={white:'#CFD5D6',orange:'#E06101',magenta:'#A9309F',light_blue:'#2389C7',yellow:'#F1AF15',lime:'#5EA918',pink:'#D5658E',gray:'#36393D',light_gray:'#7D7D73',silver:'#7D7D73',cyan:'#157788',purple:'#64209C',blue:'#2C2E8F',brown:'#603B1F',green:'#495B24',red:'#8E2121',black:'#080A0F'};
const TERRA={white:'#D1B1A1',orange:'#A15325',magenta:'#95576C',light_blue:'#716C89',yellow:'#BA8523',lime:'#677534',pink:'#A14E4E',gray:'#392A23',light_gray:'#876A61',silver:'#876A61',cyan:'#565B5B',purple:'#764656',blue:'#4A3B5B',brown:'#4D3323',green:'#4C532A',red:'#8F3D2E',black:'#251610'};
const WOOD={oak:['#A2834F','#6B5130','#B8945F'],spruce:['#735531','#3B2912','#7A5A35'],birch:['#C0AF79','#D8D7D2','#C8B77A'],jungle:['#A07351','#554419','#AA7954'],acacia:['#A85A32','#676157','#AE6038'],dark_oak:['#42301A','#3C2E1A','#4D371E'],mangrove:['#763631','#54443A','#7A3A34'],cherry:['#E2B3AC','#35202A','#E8BFB7'],pale_oak:['#E6DCD5','#6E625C','#E0D6CE'],bamboo:['#C9B45A','#B9A548','#D0BB60'],crimson:['#653147','#5C1D1E','#6B3349'],warped:['#2B6963','#3A3A4D','#2E7068'],poplar:['#C69A63','#7C6A55','#CBA068']};
const LEAF={oak:'#4E9A2A',spruce:'#3F6E3F',birch:'#6F9A43',jungle:'#3E9A1E',acacia:'#5C8F23',dark_oak:'#3E7A1A',mangrove:'#6B9A22',cherry:'#F2B8CB',azalea:'#5E7C27',flowering_azalea:'#5E7C27',pale_oak:'#A0A69C',orange_poplar:'#D9822B',red_poplar:'#B8402E',yellow_poplar:'#D8B23A',poplar:'#7A9A3A'};
const STONE={stone:['stone','#7D7D7D'],cobblestone:['cobble','#7A7A7A'],mossy_cobblestone:['cobble','#6E7A5C'],granite:['stone','#9A6B57'],diorite:['speckled','#BCBCBD',{a:'#8E8E8E',n:20}],andesite:['stone','#888889'],polished_granite:['polished','#9A6A55'],polished_diorite:['polished','#C3C3C4'],polished_andesite:['polished','#848786'],
  deepslate:['deepslate','#505055'],cobbled_deepslate:['cobble','#4D4D51'],polished_deepslate:['polished','#48484B'],deepslate_bricks:['stonebricks','#4A4A4D'],cracked_deepslate_bricks:['stonebricks','#454548'],deepslate_tiles:['tiles','#3A3A3C'],cracked_deepslate_tiles:['tiles','#36363A'],chiseled_deepslate:['chiseled','#3F3F42'],
  tuff:['stone','#6C6D66'],polished_tuff:['polished','#62645E'],tuff_bricks:['stonebricks','#626660'],chiseled_tuff:['chiseled','#5F625C'],chiseled_tuff_bricks:['chiseled','#636660'],calcite:['stone','#DFE0DC'],dripstone_block:['basaltSide','#866B5C'],
  stone_bricks:['stonebricks','#7A7A7A'],mossy_stone_bricks:['stonebricks','#717A63'],cracked_stone_bricks:['stonebricks','#747474'],chiseled_stone_bricks:['chiseled','#767676'],smooth_stone:['smoothedge','#9E9E9E'],
  bricks:['bricks','#966455',{m:'#A89E94'}],brick_block:['bricks','#966455',{m:'#A89E94'}],mud_bricks:['bricks','#8A6A50',{m:'#6E5440',rh:4,bw:8}],packed_mud:['terracotta','#8E6B50'],mud:['flat','#3C393D'],
  sandstone:['sandstone','#D8CB9B'],cut_sandstone:['smoothedge','#D9CE9E'],chiseled_sandstone:['chiseled','#D6C994'],smooth_sandstone:['sandstoneTop','#DCD0A0'],
  red_sandstone:['sandstone','#B7612A'],cut_red_sandstone:['smoothedge','#B8622B'],chiseled_red_sandstone:['chiseled','#B45E28'],smooth_red_sandstone:['sandstoneTop','#B8642C'],
  netherrack:['netherrack','#6F3534'],nether_bricks:['bricks','#2C161A',{m:'#1C0D10',rh:4,bw:8}],nether_brick:['bricks','#2C161A',{m:'#1C0D10'}],red_nether_bricks:['bricks','#470708',{m:'#2A0405'}],red_nether_brick:['bricks','#470708',{m:'#2A0405'}],cracked_nether_bricks:['bricks','#2A1418',{m:'#1A0B0E'}],chiseled_nether_bricks:['chiseled','#2E171B'],
  blackstone:['speckled','#2B2328',{a:'#3E3439',n:22}],polished_blackstone:['polished','#36303A'],polished_blackstone_bricks:['stonebricks','#302A30'],cracked_polished_blackstone_bricks:['stonebricks','#2C262C'],chiseled_polished_blackstone:['chiseled','#35303A'],gilded_blackstone:['ore','#E3A12F',{base:'speckled',stone:'#2B2328'}],
  basalt:['basaltSide','#4F4F55'],polished_basalt:['pillar','#5A5A5F'],smooth_basalt:['flat','#48484E'],end_stone:['speckled','#DCDE9E',{a:'#C7C98A',n:20,b:'#E8EAB0'}],end_stone_bricks:['bricks','#DBE0A2',{m:'#C2C68A',rh:4,bw:8}],end_bricks:['bricks','#DBE0A2',{m:'#C2C68A'}],
  purpur_block:['tiles','#A97CA9'],purpur_pillar:['pillar','#AB80AB'],prismarine:['rough','#63A08F'],prismarine_bricks:['bricks','#63AB9E',{m:'#4F8A80',rh:4,bw:8}],dark_prismarine:['tiles','#335C4C'],
  quartz_block:['flat','#EBE5DE'],smooth_quartz:['flat','#EDE7E0'],chiseled_quartz_block:['chiseled','#E6E0D8'],quartz_pillar:['pillar','#E8E2DA'],quartz_bricks:['stonebricks','#EAE4DC'],
  obsidian:['obsidian','#14101E'],crying_obsidian:['obsidian','#1E0F33'],bedrock:['bedrock','#5A5A5A'],clay:['flat','#A0A6B3'],
  terracotta:['terracotta','#985E43'],hardened_clay:['terracotta','#985E43'],
  cobbled_deepslate_bricks:['stonebricks','#4A4A4D'],resin_bricks:['bricks','#D06A1E',{m:'#A44E12'}],chiseled_resin_bricks:['chiseled','#D06A1E'],resin_block:['rough','#D9701F'],
  copper_block:['copper','#C0683A'],exposed_copper:['copper','#A1806A'],weathered_copper:['copper','#6C9A6D'],oxidized_copper:['copper','#52A285'],
  iron_block:['metal','#DCDCDC'],gold_block:['metal','#F5D84A'],diamond_block:['gem','#62DED6'],emerald_block:['gem','#2FC45F'],netherite_block:['metal','#433E3F'],lapis_block:['mineralBlock','#264A9E'],redstone_block:['mineralBlock','#A51A0C'],coal_block:['mineralBlock','#151515'],raw_iron_block:['rough','#A5876C'],raw_gold_block:['rough','#DDA530'],raw_copper_block:['rough','#9A5A3E'],amethyst_block:['amethyst','#8662BF'],budding_amethyst:['amethyst','#7E58B8'],
  snow:['snow','#F3FBFB'],powder_snow:['snow','#F7FCFF'],packed_ice:['ice','#8DB4F2',{alpha:255}],blue_ice:['ice','#74A8F7',{alpha:255}],ice:['ice','#9CC2F7',{alpha:200}],
  glowstone:['glow','#D7AE5E'],sea_lantern:['lantern','#C2D9D0'],shroomlight:['glow','#F19A47'],magma:['magma','#8E3B12'],
  sponge:['sponge','#C9C24A'],wet_sponge:['sponge','#A9A23C'],honeycomb_block:['tiles','#E39C2C'],bone_block:['pillar','#E3DFCB'],dried_kelp_block:['basaltSide','#3D4A2A'],
  moss_block:['rough','#596E2D'],pale_moss_block:['rough','#929A8E'],sculk:['sculk','#0D2A30'],soul_sand:['soul','#5A4536'],soul_soil:['dirt','#4C3A2E'],
  pumpkin:['ribs','#C9761A'],carved_pumpkin:['ribs','#C9761A'],lit_pumpkin:['ribs','#D9862A'],melon_block:['ribs','#7FA23C',{w:3}],melon:['ribs','#7FA23C',{w:3}],hay_block:['hay','#C9A82A'],
  slime:['slime','#7CC75B',{alpha:190}],slime_block:['slime','#7CC75B',{alpha:190}],honey_block:['slime','#E8A33A',{alpha:200}],
  ochre_froglight:['froglight','#F2D27A'],verdant_froglight:['froglight','#CDE6B3'],pearlescent_froglight:['froglight','#E8D2E3'],
  red_mushroom_block:['mushroomBlock','#B32B26',{spots:1}],brown_mushroom_block:['mushroomBlock','#956A4D'],mushroom_stem:['mushroomBlock','#CFC6B2'],
  nether_wart_block:['rough','#7A0B0B'],warped_wart_block:['rough','#167A7A'],target:['target','#C0362C'],
  ancient_debris:['basaltSide','#5E4339'],lodestone:['chiseled','#9A9A9E'],respawn_anchor:['obsidian','#211534'],reinforced_deepslate:['tiles','#5A5E5A'],
  coarse_dirt:['dirt','#77553B'],rooted_dirt:['dirt','#8E6B4E'],dirt:['dirt','#866043'],gravel:['gravel','#837F7E'],sand:['sand','#DBCFA3'],red_sand:['sand','#BE6621'],suspicious_sand:['sand','#D6C99A'],suspicious_gravel:['gravel','#80797A'],
  farmland:['farmland','#6E4A2D'],grass_path:['flat','#94793F'],dirt_path:['flat','#94793F'],mycelium:['speckled','#6F6369',{a:'#8A7C8A',n:20}],podzol:['dirt','#5A3D1C'],
  crimson_nylium:['nylium','#8B1A1A'],warped_nylium:['nylium','#2B7265'],
  stripped:['planks','#A2834F'],
  bookshelf:['bookshelf','#A2834F'],chiseled_bookshelf:['bookshelf','#A2834F'],crafting_table:['crafting','#8E6B42'],fletching_table:['crafting','#C8B77A'],cartography_table:['crafting','#6E5A44'],smithing_table:['crafting','#3D3E4A'],loom:['planks','#B19A73'],barrel:['planks','#8E6B42'],
  furnace:['furnace','#7D7D7D'],lit_furnace:['furnace','#7D7D7D',{lit:1}],blast_furnace:['furnace','#6E6E70'],smoker:['furnace','#6B5B4A'],chest:['chest','#A4762E'],trapped_chest:['chest','#A4762E'],ender_chest:['chest','#24333A'],
  tnt:['tnt','#C33A2C'],observer:['observer','#6B6B6B'],dispenser:['dispenser','#7D7D7D'],dropper:['dispenser','#7D7D7D'],hopper:['hopper','#4F545C'],crafter:['crafter','#7B7B7B'],
  redstone_lamp:['lamp','#5C3B22',{on:0}],lit_redstone_lamp:['lamp','#B9732D',{on:1}],composter:['composter','#8B6A3E'],note_block:['chiseled','#7A5638'],jukebox:['chiseled','#6B4430'],
  command_block:['command','#C08A5A'],repeating_command_block:['command','#7C5BB5'],chain_command_block:['command','#4F9E78'],
  cactus:['ribs','#5B8E2E',{spines:1}],
  piston:['pistonSide','#7E7E7E'],sticky_piston:['pistonSide','#7E7E7E'],beacon:['glass','#9FE6E0',{alpha:120}],glass:['glass','#D7EEF4',{alpha:0}],tinted_glass:['glass','#2E2633',{alpha:200}],
};
const ORES={coal:'#2B2B2B',iron:'#D8A982',copper:'#E07A4A',gold:'#F2D23A',redstone:'#E8261A',lapis:'#2A4FC2',diamond:'#5DE9DD',emerald:'#2FCF66',quartz:'#E8E0D4',nether_gold:'#F2D23A'};

/* ---------- texture cache ---------- */
const CACHE=new Map();
function make(key,fn){ let t=CACHE.get(key); if(t) return t; const I=img(), r=rng(hash(key)); fn(I,r);
  const out=new Uint8ClampedArray(S*S*4); let sr=0,sg=0,sb=0,sa=0, clear=0, part=0;
  for(let i=0;i<S*S;i++){ for(let k=0;k<4;k++) out[i*4+k]=I.d[i*4+k]; const a=out[i*4+3]/255; sr+=out[i*4]*a; sg+=out[i*4+1]*a; sb+=out[i*4+2]*a; sa+=a; if(out[i*4+3]===0) clear++; else if(out[i*4+3]<250) part++; }
  t={key,px:out,avg:sa?[sr/sa,sg/sa,sb/sa]:[128,128,128],cover:sa/(S*S),mode:part>8?'blend':clear?'cutout':'opaque'};
  CACHE.set(key,t); return t; }
// texture by key: "pattern:#color[:json opts]" or a named key below
function tex(key){ let t=CACHE.get(key); if(t) return t;
  const m=/^([a-zA-Z]+):(#[0-9A-Fa-f]{6})(?::(.*))?$/.exec(key);
  if(m){ const o=m[3]?JSON.parse(m[3]):{}; return make(key,(I,r)=>P[m[1]](I,r,hex(m[2]),o)); }
  return make(key,(I,r)=>P.flat(I,r,hex('#FF00FF')));
}
const T=(pat,col,o)=>pat+':'+col+(o&&Object.keys(o).length?':'+JSON.stringify(o):'');

/* ---------- what a game block looks like ---------- */
// Shapes: cube, slab (b/t), stairs, cross, flat (h = height/16), post (w = width/16, joins neighbors),
// pane, liquid, door, trapdoor, carpet, none. Boxes are in 0..16 units.
const DESC=new Map();
const BIOTINT=new Set(['grass_block','short_grass','tall_grass','fern','large_fern','vine','oak_leaves','jungle_leaves','acacia_leaves','dark_oak_leaves','mangrove_leaves','bush','water','flowing_water','sugar_cane','reeds']);
function block(name,states){
  const full=name+'|'+(states||''); let d=DESC.get(full); if(d) return d;
  d=resolve(String(name).replace(/^minecraft:/,''),states||''); DESC.set(full,d); return d;
}
function st(states,k){ const m=new RegExp('(?:^|,)(?:minecraft:)?'+k+'=([^,]*)').exec(states); return m?m[1]:null; }
const cube=(t,s,b,extra)=>Object.assign({shape:'cube',top:t,side:s||t,bottom:b||t},extra||{});
function woodOf(n){ for(const w of Object.keys(WOOD).sort((a,b)=>b.length-a.length)) if(n.indexOf(w)>=0) return w; return null; }
function colorOf(n){ for(const c of Object.keys(DYE).sort((a,b)=>b.length-a.length)) if(n.indexOf(c+'_')===0||n.indexOf('_'+c+'_')>=0) return c; return null; }
function materialCube(n){
  // n is a full-block material name; returns a cube description or null
  if(STONE[n]){ const [p,c,o]=STONE[n]; if(n==='piston'||n==='sticky_piston') return cube(T('pistonTop',c,{sticky:n==='sticky_piston'?1:0}),T(p,c),T('stone','#6E6E6E'));
    if(/pillar|bone_block|basalt$|^polished_basalt|purpur_pillar/.test(n)) return cube(T(n==='basalt'||n==='polished_basalt'?'logTop':'pillarTop',c,{bark:c}),T(p,c,o));
    if(/sandstone$/.test(n)&&!/cut_|smooth_|chiseled_/.test(n)) return cube(T('sandstoneTop',c),T(p,c),T('sandstoneTop',c));
    if(/pumpkin|melon/.test(n)) return cube(T('stemTop',c),T(p,c,o));
    if(n==='cactus') return cube(T('ribs',c,{w:5}),T(p,c,o));
    if(/hay_block/.test(n)) return cube(T('powder','#C9A82A'),T(p,c,o));
    if(/furnace|smoker|dispenser|dropper|observer|crafter|chest|composter|tnt|crafting|table|bookshelf|loom|barrel|note_block|jukebox|command/.test(n)){
      const topC=/crafting|table/.test(n)?T('crafting',c):/bookshelf|tnt|chest|composter|barrel|loom/.test(n)?T(n==='tnt'?'flat':'planks',n==='tnt'?'#C33A2C':c):T('smoothedge','#6E6E6E');
      return Object.assign(cube(topC,T(p,c,o),/bookshelf|chest|composter|barrel|loom/.test(n)?T('planks',c):undefined),n==='chest'||n==='trapped_chest'||n==='ender_chest'?{boxes:[[1,0,1,15,14,15]]}:{}); }
    return cube(T(p,c,o));
  }
  return null;
}
function resolve(n,s){
  let m;
  if(n==='air'||n==='cave_air'||n==='void_air'||n==='structure_void'||n==='barrier'||n==='light_block'||/^light_block_/.test(n)||n==='unknown'||n==='moving_block'||n==='piston_arm_collision'||n==='sticky_piston_arm_collision') return {shape:'none'};
  // liquids
  if(/^(flowing_)?water$/.test(n)||n==='bubble_column'){ const dep=+st(s,'liquid_depth')||0; return {shape:'liquid',top:T('water','#3F76E4'),side:T('water','#3F76E4'),bottom:T('water','#3F76E4'),level:dep,tint:'water',render:'blend',water:1}; }
  if(/^(flowing_)?lava$/.test(n)){ const dep=+st(s,'liquid_depth')||0; return {shape:'liquid',top:T('lava','#D85A12'),side:T('lava','#D85A12'),bottom:T('lava','#D85A12'),level:dep,light:15}; }
  // grass, dirt and other ground with a different top
  if(n==='grass_block'||n==='grass') return cube(T('grassTop','#7FB24A'),T('grassSide','#7FB24A'),T('dirt','#866043'),{tint:'grass',tintFace:'top'});
  if(n==='mycelium') return cube(T('speckled','#6F6369',{a:'#8A7C8A',n:20}),T('grassSide','#6F6369'),T('dirt','#866043'));
  if(n==='podzol') return cube(T('dirt','#5A3D1C'),T('grassSide','#5A3D1C'),T('dirt','#866043'));
  if(n==='crimson_nylium'||n==='warped_nylium'){ const c=n==='crimson_nylium'?'#8B1A1A':'#2B7265'; return cube(T('nylium',c),T('nyliumSide',c),T('netherrack','#6F3534')); }
  if(n==='farmland'){ const wet=(+st(s,'moisturized_amount')||0)>0; return Object.assign(cube(T('farmland','#6E4A2D',{wet:wet?1:0}),T('dirt','#866043')),{boxes:[[0,0,0,16,15,16]]}); }
  if(n==='grass_path'||n==='dirt_path') return Object.assign(cube(T('flat','#94793F'),T('dirt','#866043')),{boxes:[[0,0,0,16,15,16]]});
  if(n==='snow') return cube(T('snow','#F3FBFB'));
  if(n==='snow_layer'){ const h=(+st(s,'height')||0)+1; return {shape:'flat',h:h*2,top:T('snow','#F3FBFB'),side:T('snow','#F3FBFB'),bottom:T('snow','#F3FBFB')}; }
  // ores
  if((m=/^(deepslate_)?(coal|iron|copper|gold|redstone|lapis|diamond|emerald)_ore$|^lit_(deepslate_)?redstone_ore$/.exec(n))){ const deep=/deepslate/.test(n), o=m[2]||'redstone'; return cube(T('ore',ORES[o],deep?{base:'deepslate',stone:'#505055'}:{})); }
  if(n==='nether_gold_ore') return cube(T('ore',ORES.gold,{base:'netherrack',stone:'#6F3534'}));
  if(n==='quartz_ore'||n==='nether_quartz_ore') return cube(T('ore',ORES.quartz,{base:'netherrack',stone:'#6F3534'}));
  // wood
  const w=woodOf(n);
  if(w){ const [pl,bark,str]=WOOD[w];
    if(/_leaves$/.test(n)) {}
    else if(/_(log|wood|stem|hyphae)$|_block$/.test(n)&&!/planks/.test(n)&&(/stripped_/.test(n)||/_(log|stem)$/.test(n)||/_(wood|hyphae)$/.test(n)||n==='bamboo_block')){
      const stripped=/stripped_/.test(n), side=stripped?T('logSide',str):T('logSide',bark,{birch:w==='birch'?1:0}), top=/_(wood|hyphae)$/.test(n)?side:T('logTop',stripped?str:pl,{bark:stripped?str:bark});
      return Object.assign(cube(top,side),{axis:st(s,'pillar_axis')||'y'}); }
    else if(/_planks$/.test(n)||n==='planks'||n==='bamboo_mosaic') return cube(T('planks',pl));
  }
  if(n==='planks'||n==='wood'||n==='log'||n==='log2'){ const t=st(s,'wood_type')||st(s,'old_log_type')||st(s,'new_log_type')||'oak'; return resolve(n==='planks'?t+'_planks':t+'_log',s); }
  if((m=/^(.*)_leaves$/.exec(n))||n==='leaves'||n==='leaves2'){ const k=m?m[1]:(st(s,'old_leaf_type')||st(s,'new_leaf_type')||'oak'); const c=LEAF[k]||'#4E9A2A';
    const o=k==='flowering_azalea'?{dots:'#D97BC4',dotn:7}:k==='cherry'?{holes:.1}:{}; return cube(T('leaves',c,o),undefined,undefined,{render:'cutout',tint:/^(oak|jungle|acacia|dark_oak|mangrove|leaves)/.test(k)?'foliage':null}); }
  // colored families
  const col=colorOf(n);
  if(col){
    if(/_wool$/.test(n)) return cube(T('wool',DYE[col]));
    if(/_carpet$/.test(n)) return {shape:'flat',h:1,top:T('wool',DYE[col]),side:T('wool',DYE[col]),bottom:T('wool',DYE[col])};
    if(/_concrete_powder$/.test(n)) return cube(T('powder',mix3(CONCRETE[col],'#ffffff',.18)));
    if(/_concrete$/.test(n)) return cube(T('flat',CONCRETE[col]));
    if(/_glazed_terracotta$/.test(n)) return cube(T('glazed',DYE[col]));
    if(/_terracotta$/.test(n)) return cube(T('terracotta',TERRA[col]));
    if(/_stained_glass_pane$/.test(n)) return {shape:'pane',top:T('glass',DYE[col],{alpha:110}),side:T('glass',DYE[col],{alpha:110}),bottom:T('glass',DYE[col],{alpha:110}),render:'blend'};
    if(/_stained_glass$/.test(n)) return cube(T('glass',DYE[col],{alpha:110}),undefined,undefined,{render:'blend'});
    if(/_shulker_box$/.test(n)) return cube(T('smoothedge',DYE[col]));
    if(/_bed$/.test(n)) return {shape:'cube',boxes:[[0,0,0,16,9,16]],top:T('wool',DYE[col]),side:T('planks','#A2834F'),bottom:T('planks','#A2834F')};
    if(/_candle$/.test(n)) return {shape:'post',w:2,h:6,top:T('wool',DYE[col]),side:T('wool',DYE[col]),bottom:T('wool',DYE[col]),noJoin:1};
    if(/_banner$/.test(n)) return {shape:'post',w:2,h:16,top:T('wool',DYE[col]),side:T('wool',DYE[col]),bottom:T('wool',DYE[col]),noJoin:1};
  }
  // older worlds: color as a state
  if(n==='wool'||n==='carpet'||n==='concrete'||n==='concrete_powder'||n==='stained_glass'||n==='stained_glass_pane'||n==='stained_hardened_clay'||n==='shulker_box'){
    const c=(st(s,'color')||'white').replace('silver','light_gray'); const base=n==='stained_hardened_clay'?'terracotta':n; return resolve(c+'_'+base,''); }
  if(n==='stone'&&st(s,'stone_type')&&st(s,'stone_type')!=='stone') return resolve(st(s,'stone_type').replace('_smooth','').replace(/^(granite|diorite|andesite)$/,'$1').replace('andesite_smooth','polished_andesite'),'');
  if(n==='sand'&&st(s,'sand_type')==='red') return resolve('red_sand','');
  if(n==='dirt'&&st(s,'dirt_type')==='coarse') return resolve('coarse_dirt','');
  if(n==='sandstone'&&st(s,'sand_stone_type')&&st(s,'sand_stone_type')!=='default') return resolve((st(s,'sand_stone_type')==='heiroglyphs'?'chiseled':st(s,'sand_stone_type'))+'_sandstone','');
  if(n==='stonebrick'&&st(s,'stone_brick_type')) return resolve((st(s,'stone_brick_type')==='default'?'':st(s,'stone_brick_type')+'_')+'stone_bricks','');
  if(n==='prismarine'&&st(s,'prismarine_block_type')) return resolve({default:'prismarine',dark:'dark_prismarine',bricks:'prismarine_bricks'}[st(s,'prismarine_block_type')]||'prismarine','');
  // shaped variants of a material: slabs, stairs, walls, fences, plates, buttons, doors...
  if((m=/^(.*?)_?(double_slab|slab\d?)$/.exec(n))){ const base=matName(m[1]); const b=materialCube(base)||resolve(base,'');
    if(/double/.test(m[2])) return Object.assign({},b,{shape:'cube',boxes:null});
    const top=st(s,'vertical_half')==='top'||st(s,'top_slot_bit')==='1'||st(s,'top_slot_bit')==='true';
    if(n==='stone_slab'||n==='double_stone_slab'||/^stone_slab\d$/.test(n)){ return Object.assign({},materialCube(slabType(s))||cube(T('smoothedge','#9E9E9E')),{shape:'cube',boxes:[top?[0,8,0,16,16,16]:[0,0,0,16,8,16]]}); }
    return Object.assign({},b,{shape:'cube',boxes:[top?[0,8,0,16,16,16]:[0,0,0,16,8,16]]}); }
  if((m=/^(.*)_stairs$/.exec(n))){ const b=materialCube(matName(m[1]))||resolve(matName(m[1]),''); return Object.assign({},b,{shape:'stairs',dir:+st(s,'weirdo_direction')||0,up:st(s,'upside_down_bit')==='1'||st(s,'upside_down_bit')==='true'}); }
  if((m=/^(.*)_wall$/.exec(n))||n==='cobblestone_wall'){ const base=m?matName(m[1]):(st(s,'wall_block_type')||'cobblestone'); const b=materialCube(base)||resolve(base,''); return Object.assign({},b,{shape:'post',w:8,h:16,arm:6,armH:14}); }
  if((m=/^(.*)_fence_gate$/.exec(n))||n==='fence_gate'){ const b=resolve((m?m[1]:'oak')+'_planks',''); return Object.assign({},b,{shape:'post',w:2,h:16,noJoin:1,gate:1}); }
  if((m=/^(.*)_fence$/.exec(n))||n==='fence'){ const base=m?m[1]:(st(s,'wood_type')||'oak'); const b=base==='nether_brick'?resolve('nether_bricks',''):resolve(base+'_planks',''); return Object.assign({},b,{shape:'post',w:4,h:16,arm:2,armH:15}); }
  if(/_pressure_plate$/.test(n)){ const b=resolve(plateMat(n),''); return Object.assign({},b,{shape:'flat',h:1,inset:1}); }
  if(/_button$/.test(n)){ const b=resolve(plateMat(n),''); return Object.assign({},b,{shape:'small',boxes:[[5,0,6,11,2,10]]}); }
  if((m=/^(.*)_trapdoor$/.exec(n))||n==='trapdoor'){ const b=m&&m[1]==='iron'?{top:T('metal','#C8C8C8')}:resolve((m?m[1]:'oak')+'_planks',''); const t=T('trapdoor',hexOfTex(b.top)); const top=st(s,'upside_down_bit')==='1'||st(s,'upside_down_bit')==='true'; return {shape:'cube',boxes:[top?[0,13,0,16,16,16]:[0,0,0,16,3,16]],top:t,side:t,bottom:t,render:'cutout'}; }
  if((m=/^(.*)_door$/.exec(n))||n==='wooden_door'){ const b=m&&m[1]==='iron'?{top:T('metal','#C8C8C8')}:resolve((m?m[1]:'oak')+'_planks',''); const t=T('door',hexOfTex(b.top),{window:st(s,'upper_block_bit')==='1'||st(s,'upper_block_bit')==='true'?1:0}); return {shape:'door',top:t,side:t,bottom:t,render:'cutout',dir:(()=>{ const cd=st(s,'cardinal_direction'); return cd?({east:0,south:1,west:2,north:3}[cd]||0):(+st(s,'direction')||0); })()}; }
  if(/(_hanging)?_sign$|^standing_sign$|^wall_sign$/.test(n)){ const b=resolve((woodOf(n)||'oak')+'_planks',''); return Object.assign({},b,{shape:'small',boxes:[[1,6,7,15,14,9]]}); }
  // glass, panes, bars, chains
  if(n==='glass') return cube(T('glass','#D7EEF4',{alpha:0}),undefined,undefined,{render:'cutout'});
  if(n==='glass_pane') return {shape:'pane',top:T('glass','#D7EEF4',{alpha:0}),side:T('glass','#D7EEF4',{alpha:0}),bottom:T('glass','#D7EEF4',{alpha:0}),render:'cutout'};
  if(n==='iron_bars') return {shape:'pane',top:T('bars','#8E8E8E'),side:T('bars','#8E8E8E'),bottom:T('bars','#8E8E8E'),render:'cutout'};
  if(/chain$/.test(n)) return {shape:'post',w:2,h:16,noJoin:1,top:T('metal','#3E4450'),side:T('metal','#3E4450'),bottom:T('metal','#3E4450')};
  // plants
  const plant=(kind,c,o)=>({shape:'cross',top:T('plant',c,Object.assign({kind},o||{})),render:'cutout'});
  if(/^(short_grass|tallgrass|tall_grass|grass_plant)$/.test(n)) return Object.assign(plant(n==='tall_grass'?'tall':'grass','#6E9E3A'),{tint:'grass'});
  if(/^(fern|large_fern)$/.test(n)) return Object.assign(plant('fern','#5E8E36'),{tint:'grass'});
  if(n==='bush') return Object.assign(plant('bush','#5E8E36'),{tint:'grass'});
  if(n==='firefly_bush') return plant('bush','#55703A',{head:'#E6E07A'});
  if(n==='sweet_berry_bush') return plant('bush','#3E6A33',{head:'#B5232E'});
  if(/^(dead_?bush)$/.test(n)) return plant('dead','#7B5A34');
  if(/sapling|propagule/.test(n)) return plant('sapling',LEAF[woodOf(n)||'oak']||'#4E9A2A');
  if(/^(red|brown)_mushroom$/.test(n)) return plant('mushroom',n[0]==='r'?'#C2302A':'#9A6E4E');
  if(/^(crimson|warped)_fungus$/.test(n)) return plant('mushroom',n[0]==='c'?'#A42A2A':'#2A8A7A');
  if(/^(crimson|warped)_roots$|nether_sprouts|twisting_vines|weeping_vines/.test(n)) return plant('grass',/crimson|weeping/.test(n)?'#A42A2A':'#2A9A8A');
  if(n==='reeds'||n==='sugar_cane') return plant('cane','#86C24F');
  if(n==='bamboo') return {shape:'post',w:3,h:16,noJoin:1,top:T('flat','#5E9A2A'),side:T('ribs','#6EA832',{w:4}),bottom:T('flat','#5E9A2A')};
  if(/^(kelp|kelp_plant|seagrass|tall_seagrass)$/.test(n)) return plant('kelp','#3D7A2A');
  if(/^(wheat|carrots|potatoes|beetroot|nether_wart|torchflower_crop|pitcher_crop|melon_stem|pumpkin_stem)$/.test(n)) return plant('crop',n==='nether_wart'?'#8A1E1E':'#5E9A2A',{head:n==='wheat'?'#C9B24A':n==='carrots'?'#E0802A':n==='beetroot'?'#9A2A3A':n==='potatoes'?'#C9A54A':'#5E9A2A'});
  if(/vine$/.test(n)&&n!=='vine') return plant('grass','#3E8A2A');
  if(n==='vine'||n==='glow_lichen'||n==='sculk_vein') return {shape:'flat',h:1,top:T('plant',n==='vine'?'#3E7A1E':n==='glow_lichen'?'#6E8A7A':'#1E4A50',{kind:'vine'}),side:T('plant','#3E7A1E',{kind:'vine'}),bottom:T('plant','#3E7A1E',{kind:'vine'}),render:'cutout',tint:n==='vine'?'foliage':null};
  if(n==='waterlily'||n==='lily_pad') return {shape:'flat',h:.5,top:T('lily','#2E7A2A'),side:T('lily','#2E7A2A'),bottom:T('lily','#2E7A2A'),render:'cutout'};
  if(n==='leaf_litter') return {shape:'flat',h:.5,top:T('litter','#A0602A'),side:T('litter','#A0602A'),bottom:T('litter','#A0602A'),render:'cutout',thin:1};
  if(n==='wildflowers'||n==='pink_petals') return {shape:'flat',h:.5,top:T('litter',n==='pink_petals'?'#F2A2C0':'#F2E27A',{cols:n==='pink_petals'?['#F2A2C0','#E88AB0','#6E9E3A']:['#F2E27A','#FFFFFF','#B48AE0','#6E9E3A']}),side:T('litter','#F2E27A'),bottom:T('litter','#F2E27A'),render:'cutout',thin:1};
  if(n==='moss_carpet'||n==='pale_moss_carpet') return {shape:'flat',h:1,top:T('rough',n==='moss_carpet'?'#596E2D':'#929A8E'),side:T('rough','#596E2D'),bottom:T('rough','#596E2D')};
  const FLOWERS={dandelion:'#F2D23A',poppy:'#D22A2A',red_flower:'#D22A2A',blue_orchid:'#2AA8E0',allium:'#B470E0',azure_bluet:'#E8EEF2',red_tulip:'#D2382A',orange_tulip:'#F07A2A',white_tulip:'#F2F2EE',pink_tulip:'#F2A2C0',oxeye_daisy:'#F2F2EA',cornflower:'#4A6AE0',lily_of_the_valley:'#F4F4F0',wither_rose:'#2A2A2A',torchflower:'#F28A2A',sunflower:'#F2D23A',lilac:'#C49AD9',rose_bush:'#C22A2A',peony:'#E8A2C8',pitcher_plant:'#6A8AD0',open_eyeblossom:'#F2A23A',closed_eyeblossom:'#6A6A7A',cactus_flower:'#F27AA2',spore_blossom:'#E86AA2',double_plant:'#C49AD9',cactus_flower2:'#F27AA2'};
  if(FLOWERS[n]) return plant('flower','#3F7A2A',{head:FLOWERS[n],eye:n==='oxeye_daisy'||n==='azure_bluet'?'#E8C53A':'#B5651D'});
  if(/torch$/.test(n)||n==='lantern'||n==='soul_lantern'||n==='end_rod'||n==='lightning_rod'||n==='candle'){
    if(/lantern/.test(n)) return {shape:'small',boxes:[[5,0,5,11,7,11]],top:T('metal','#3E4450'),side:T('lantern',n==='lantern'?'#E8A84A':'#6AD0E0'),bottom:T('metal','#3E4450'),light:15};
    if(n==='end_rod'||n==='lightning_rod'||n==='candle') return {shape:'post',w:2,h:16,noJoin:1,top:T('flat',n==='lightning_rod'?'#C0683A':'#F2EEE6'),side:T('flat',n==='lightning_rod'?'#C0683A':'#F2EEE6'),bottom:T('flat','#F2EEE6'),light:n==='end_rod'?14:0};
    return Object.assign(plant('torch',/redstone/.test(n)?'#E8301A':/soul/.test(n)?'#6AD0E0':/copper/.test(n)?'#7AE0A0':'#F2C04A'),{light:/redstone/.test(n)?7:14}); }
  // rails, redstone bits
  if(/rail$/.test(n)) return {shape:'flat',h:1,top:T('rail','#9A9A9A',{gold:/golden|powered/.test(n)?1:0}),side:T('rail','#9A9A9A'),bottom:T('rail','#9A9A9A'),render:'cutout'};
  if(n==='redstone_wire') return {shape:'flat',h:.5,top:T('dust','#B5140C'),side:T('dust','#B5140C'),bottom:T('dust','#B5140C'),render:'cutout'};
  if(/repeater|comparator/.test(n)) return {shape:'flat',h:2,top:T('smoothedge','#B9BCB5'),side:T('smoothedge','#A9ACA5'),bottom:T('smoothedge','#A9ACA5')};
  if(n==='lever') return {shape:'small',boxes:[[5,0,4,11,3,12]],top:T('stone','#7D7D7D'),side:T('stone','#7D7D7D'),bottom:T('stone','#7D7D7D')};
  if(/copper_bulb$/.test(n)){ const lit=st(s,'lit')==='1'||st(s,'lit')==='true'; return cube(T('bulb','#C0683A',{on:lit?1:0}),undefined,undefined,lit?{light:15}:{}); }
  if(/(waxed_)?(exposed_|weathered_|oxidized_)?cut_copper$/.test(n)||/(exposed_|weathered_|oxidized_)?copper$/.test(n)||/copper_block$/.test(n)||/chiseled_copper|copper_grate/.test(n)){
    const st2=/oxidized/.test(n)?'#52A285':/weathered/.test(n)?'#6C9A6D':/exposed/.test(n)?'#A1806A':'#C0683A'; return cube(T('copper',st2,/cut|chiseled|grate/.test(n)?{cut:1}:{}),undefined,undefined,/grate/.test(n)?{render:'cutout'}:{}); }
  if(/froglight$/.test(n)) return Object.assign(materialCube(n)||cube(T('froglight','#F2D27A')),{light:15});
  if(/^(stained_)?hardened_clay$/.test(n)) return resolve('terracotta','');
  if(/^(chain_|repeating_)?command_block$/.test(n)) return materialCube(n);
  if(/shulker_box$/.test(n)) return cube(T('smoothedge','#976997'));
  if(n==='cauldron') return {shape:'cube',boxes:[[0,3,0,16,16,16]],top:T('hopper','#3A3A3E'),side:T('metal','#4A4A4E'),bottom:T('metal','#4A4A4E')};
  if(/anvil$/.test(n)) return {shape:'cube',boxes:[[2,0,2,14,4,14],[4,4,5,12,10,11],[0,10,3,16,16,13]],top:T('metal','#4A4A4E'),side:T('metal','#4A4A4E'),bottom:T('metal','#4A4A4E')};
  if(n==='enchanting_table') return {shape:'cube',boxes:[[0,0,0,16,12,16]],top:T('wool','#A12722'),side:T('obsidian','#14101E'),bottom:T('obsidian','#14101E'),light:7};
  if(n==='brewing_stand') return {shape:'post',w:2,h:14,noJoin:1,top:T('metal','#8E7A3A'),side:T('metal','#8E7A3A'),bottom:T('stone','#7D7D7D')};
  if(/campfire/.test(n)) return {shape:'cube',boxes:[[1,0,1,15,7,15]],top:T('lava','#E8701A'),side:T('logSide','#6B5130'),bottom:T('logSide','#6B5130'),light:15};
  if(n==='bell') return {shape:'small',boxes:[[4,4,4,12,13,12]],top:T('metal','#F5D84A'),side:T('metal','#F5D84A'),bottom:T('metal','#F5D84A')};
  if(/(_head|_skull)$|^skull$/.test(n)) return {shape:'small',boxes:[[4,0,4,12,8,12]],top:T('flat','#C8C2B0'),side:T('flat','#C8C2B0'),bottom:T('flat','#C8C2B0')};
  if(n==='flower_pot'||n==='decorated_pot') return {shape:'small',boxes:[[5,0,5,11,6,11]],top:T('terracotta','#985E43'),side:T('terracotta','#985E43'),bottom:T('terracotta','#985E43')};
  if(n==='scaffolding') return {shape:'cube',top:T('trapdoor','#C9B45A'),side:T('bars','#C9B45A'),bottom:T('trapdoor','#C9B45A'),render:'cutout'};
  if(n==='cobweb'||n==='web') return {shape:'cross',top:T('bars','#E8E8E8'),render:'cutout'};
  if(n==='ladder') return {shape:'flat',h:1,top:T('bars','#8E6B42'),side:T('bars','#8E6B42'),bottom:T('bars','#8E6B42'),render:'cutout'};
  if(/coral$/.test(n)||/coral_fan/.test(n)) return plant('bush',/dead/.test(n)?'#8A847A':/tube/.test(n)?'#3A5AD0':/brain/.test(n)?'#D06AA0':/bubble/.test(n)?'#A02AA0':/fire/.test(n)?'#C02A2A':'#D0C02A');
  if(/coral_block$/.test(n)) return cube(T('rough',/dead/.test(n)?'#7A746A':/tube/.test(n)?'#3150C4':/brain/.test(n)?'#C85A9A':/bubble/.test(n)?'#A01EA0':/fire/.test(n)?'#B82A2A':'#C8B82A'));
  if(n==='pointed_dripstone') return {shape:'post',w:6,h:16,noJoin:1,top:T('basaltSide','#866B5C'),side:T('basaltSide','#866B5C'),bottom:T('basaltSide','#866B5C')};
  if(/amethyst_bud|amethyst_cluster/.test(n)) return plant('bush','#A27AE0');
  if(/^(cake|.*_cake)$/.test(n)) return {shape:'small',boxes:[[1,0,1,15,8,15]],top:T('flat','#F2EEE6'),side:T('flat','#C8A27A'),bottom:T('flat','#C8A27A')};
  if(/bed$/.test(n)) return {shape:'cube',boxes:[[0,0,0,16,9,16]],top:T('wool','#A12722'),side:T('planks','#A2834F'),bottom:T('planks','#A2834F')};
  // full blocks named in the table, including "stripped" and generic ones
  const mc=materialCube(n); if(mc) return mc;
  // things named after a material with a suffix we don't model (e.g. "_block")
  const base=n.replace(/_block$/,'');
  if(base!==n&&(STONE[base]||STONE[base+'s'])) return materialCube(STONE[base]?base:base+'s');
  // fall back to a plain block in a color guessed from the name
  return cube(T('rough',guessColor(n)));
}
function mix3(a,b,t){ const c=mix(hex(a),hex(b),t); return '#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''); }
function hexOfTex(key){ const m=/#([0-9A-Fa-f]{6})/.exec(key||''); return m?'#'+m[1]:'#A2834F'; }
function matName(m){ // stair/slab prefix -> full block material
  const MAP={stone:'stone',cobblestone:'cobblestone',normal_stone:'stone',stone_brick:'stone_bricks',mossy_stone_brick:'mossy_stone_bricks',brick:'bricks',nether_brick:'nether_bricks',red_nether_brick:'red_nether_bricks',quartz:'quartz_block',smooth_quartz:'smooth_quartz',purpur:'purpur_block',prismarine_brick:'prismarine_bricks',prismarine_bricks:'prismarine_bricks',end_stone_brick:'end_stone_bricks',end_brick:'end_stone_bricks',deepslate_brick:'deepslate_bricks',deepslate_tile:'deepslate_tiles',polished_blackstone_brick:'polished_blackstone_bricks',mud_brick:'mud_bricks',tuff_brick:'tuff_bricks',resin_brick:'resin_bricks',smooth_stone:'smooth_stone',petrified_oak:'oak_planks',bamboo_mosaic:'bamboo_mosaic'};
  if(MAP[m]) return MAP[m];
  const w=woodOf(m); if(w&&!/stone|brick/.test(m)) return w+'_planks';
  if(/copper/.test(m)) return m.replace(/^waxed_/,'');
  if(STONE[m]) return m;
  if(STONE[m+'s']) return m+'s';
  return m;
}
function slabType(s){ const t=st(s,'stone_slab_type')||st(s,'stone_slab_type_2')||st(s,'stone_slab_type_3')||st(s,'stone_slab_type_4')||'smooth_stone';
  return {smooth_stone:'smooth_stone',sandstone:'sandstone',wood:'oak_planks',cobblestone:'cobblestone',brick:'bricks',stone_brick:'stone_bricks',quartz:'quartz_block',nether_brick:'nether_bricks',red_sandstone:'red_sandstone',purpur:'purpur_block',prismarine_rough:'prismarine',prismarine_dark:'dark_prismarine',prismarine_brick:'prismarine_bricks',mossy_cobblestone:'mossy_cobblestone',smooth_sandstone:'smooth_sandstone',red_nether_brick:'red_nether_bricks',end_stone_brick:'end_stone_bricks',smooth_red_sandstone:'smooth_red_sandstone',polished_andesite:'polished_andesite',andesite:'andesite',diorite:'diorite',polished_diorite:'polished_diorite',granite:'granite',polished_granite:'polished_granite',mossy_stone_brick:'mossy_stone_bricks',smooth_quartz:'smooth_quartz',stone:'stone',cut_sandstone:'cut_sandstone',cut_red_sandstone:'cut_red_sandstone'}[t]||'smooth_stone'; }
function plateMat(n){ if(/^light_weighted/.test(n)) return 'gold_block'; if(/^heavy_weighted/.test(n)) return 'iron_block'; if(/^(stone|polished_blackstone)_/.test(n)) return /blackstone/.test(n)?'polished_blackstone':'stone'; const w=woodOf(n); return (w||'oak')+'_planks'; }
function guessColor(n){
  const c=colorOf(n+'_'); if(c) return DYE[c];
  const K=[[/gold/,'#E8C440'],[/iron|metal|anvil/,'#A8A8A8'],[/copper/,'#C0683A'],[/diamond/,'#62DED6'],[/emerald/,'#2FC45F'],[/redstone|red/,'#A33A2A'],[/nether|crimson/,'#6E2A2A'],[/warped/,'#2B6963'],[/end_|purpur|chorus/,'#A97CA9'],[/sand/,'#D8CB9B'],[/snow|ice|quartz|white|bone|calcite/,'#E6E8E8'],[/dirt|mud|soil/,'#7A5A3E'],[/moss|leaf|grass|plant|vine|green|lime/,'#5E8E36'],[/wood|plank|log|oak|spruce|birch|barrel|table|book|chest/,'#A2834F'],[/blue|water|lapis|prismarine/,'#3A5AB0'],[/black|obsidian|coal|blackstone|basalt|deepslate|sculk/,'#2E2E32'],[/brown/,'#724728'],[/purple|amethyst/,'#7E58B8'],[/orange|pumpkin/,'#D9822B'],[/yellow|honey|hay/,'#D9B23A'],[/pink|cherry/,'#E2A2B4'],[/stone|cobble|gravel|rock|ore|slab|stair|wall/,'#808080']];
  for(const [re,col] of K) if(re.test(n)) return col; return '#8A8A84'; }

/* ---------- biome tints (Bedrock biome ids) ---------- */
// [grass, foliage, water]
const BIOME={0:['#8EB971','#71A74D','#1787D4'],1:['#91BD59','#77AB2F','#44AFF5'],2:['#BFB755','#AEA42A','#32A598'],3:['#8AB689','#6DA36B','#007BF7'],4:['#79C05A','#59AE30','#1E97F2'],5:['#86B783','#68A464','#287082'],6:['#6A7039','#6A7039','#4C6559'],7:['#8EB971','#71A74D','#0084FF'],8:['#BFB755','#AEA42A','#905957'],9:['#8EB971','#71A74D','#62529E'],10:['#80B497','#60A17B','#2570B5'],11:['#80B497','#60A17B','#185390'],12:['#80B497','#60A17B','#14559B'],13:['#80B497','#60A17B','#1156A7'],14:['#55C93F','#2BBB0F','#8A8997'],15:['#55C93F','#2BBB0F','#818193'],16:['#91BD59','#77AB2F','#157CAB'],17:['#BFB755','#AEA42A','#1A7AA1'],18:['#79C05A','#59AE30','#056BD1'],19:['#86B783','#68A464','#236583'],20:['#8AB689','#6DA36B','#045CD5'],21:['#59C93C','#30BB0B','#14A2C5'],22:['#59C93C','#30BB0B','#1B9ED8'],23:['#64C73F','#3EB80F','#0D8AE3'],24:['#8EB971','#71A74D','#1787D4'],25:['#8AB689','#6DA36B','#0D67BB'],26:['#80B497','#60A17B','#1463A5'],27:['#88BB67','#6BA941','#0677CE'],28:['#88BB67','#6BA941','#0A74C4'],29:['#507A32','#59AE30','#3B6CD1'],30:['#80B497','#60A17B','#205E83'],31:['#80B497','#60A17B','#245B78'],32:['#86B87F','#68A55F','#2D6D77'],33:['#86B87F','#68A55F','#286378'],34:['#8AB689','#6DA36B','#0E63AB'],35:['#BFB755','#AEA42A','#2C8B9C'],36:['#BFB755','#AEA42A','#2590A8'],37:['#90814D','#9E814D','#4E7F81'],38:['#90814D','#9E814D','#55809E'],39:['#90814D','#9E814D','#497F99'],40:['#8EB971','#71A74D','#02B0E5'],41:['#8EB971','#71A74D','#0790D2'],42:['#8EB971','#71A74D','#0D96DB'],43:['#8EB971','#71A74D','#0D96DB'],44:['#8EB971','#71A74D','#2080C9'],45:['#8EB971','#71A74D','#2080C9'],46:['#80B497','#60A17B','#2570B5'],47:['#80B497','#60A17B','#2570B5'],48:['#59C93C','#30BB0B','#14A2C5'],49:['#59C93C','#30BB0B','#1B9ED8'],129:['#91BD59','#77AB2F','#44AFF5'],132:['#79C05A','#59AE30','#20A3CC'],140:['#80B497','#60A17B','#14559B'],155:['#88BB67','#6BA941','#0677CE'],157:['#507A32','#59AE30','#3B6CD1'],163:['#BFB755','#AEA42A','#2C8B9C'],165:['#90814D','#9E814D','#497F99'],182:['#80B497','#60A17B','#3D57D6'],183:['#80B497','#60A17B','#3D57D6'],184:['#80B497','#60A17B','#3D57D6'],185:['#80B497','#60A17B','#3D57D6'],186:['#83BB6D','#63A948','#0E4ECF'],187:['#91BD59','#77AB2F','#44AFF5'],189:['#8AB689','#6DA36B','#3D57D6'],191:['#6A7039','#8DB127','#3A7A6A'],192:['#B6DB61','#B6DB61','#5DB7EF'],193:['#778272','#878D76','#76889D']};
function tint(kind,biome){ const b=BIOME[biome]||BIOME[1]; return hex(kind==='grass'?b[0]:kind==='foliage'?b[1]:b[2]); }

/* ---------- map colors ---------- */
const MAPC=new Map();
function mapColor(name,states,biome){
  const k=name+'|'+(states||'')+'|'+(biome===undefined?-1:biome); let c=MAPC.get(k); if(c) return c;
  const d=block(name,states); if(d.shape==='none') c=null;
  else { const t=tex(d.top||d.side); c=t.avg.slice();
    if(d.tint&&biome!==undefined&&biome>=0){ const tc=tint(d.tint,biome), base=tint(d.tint,1), l=(c[0]+c[1]+c[2])/(base[0]+base[1]+base[2]||1); c=[tc[0]*l,tc[1]*l,tc[2]*l]; } }
  MAPC.set(k,c); return c;
}
/* ---------- browser helpers ---------- */
const CANV=new Map();
function canvas(key,shadeK){
  const ck=key+'|'+(shadeK||1); let cv=CANV.get(ck); if(cv) return cv;
  const t=tex(key); cv=document.createElement('canvas'); cv.width=S; cv.height=S; const g=cv.getContext('2d'), id=g.createImageData(S,S);
  const k=shadeK||1; for(let i=0;i<S*S*4;i+=4){ id.data[i]=t.px[i]*k; id.data[i+1]=t.px[i+1]*k; id.data[i+2]=t.px[i+2]*k; id.data[i+3]=t.px[i+3]; }
  g.putImageData(id,0,0); CANV.set(ck,cv); return cv;
}
function dataURL(key){ return canvas(key).toDataURL(); }

/* Farm Schematics block ids -> textures [top, side, bottom] */
const FARM={solid:[T('stone','#8C8F89')],glass:[T('glass','#CFEAF2',{alpha:60})],slab:[T('smoothedge','#B4B7B0')],tslab:[T('smoothedge','#B4B7B0')],sslab:[T('smoothedge','#C3C5C0')],fence:[T('planks','#A27C4B')],
  water:[T('water','#3B6FE0')],flow:[T('water','#7FA6EE')],lava:[T('lava','#E2621B')],sign:[T('planks','#C99A5B')],hopper:[T('hopper','#4F545C'),T('metal','#4F545C')],chest:[T('planks','#B5762A'),T('chest','#B5762A')],
  bed:[T('wool','#C9363A'),T('planks','#A2834F')],job:[T('crafting','#8A6440'),T('planks','#8A6440')],observer:[T('smoothedge','#6B7077'),T('observer','#6B7077')],piston:[T('pistonTop','#B39556',{sticky:0}),T('pistonSide','#7E7E7E')],spiston:[T('pistonTop','#B39556',{sticky:1}),T('pistonSide','#7E7E7E')],
  dust:[T('dust','#D3261E')],rail:[T('rail','#9A9A9A')],sand:[T('sand','#E3D39A')],dirt:[T('dirt','#8A5B38')],farmland:[T('farmland','#5B3A21',{wet:1}),T('dirt','#8A5B38')],cane:[T('ribs','#86C24F',{w:4})],stem:[T('ribs','#5F9F34',{w:3})],
  grass:[T('grassTop','#6FA845'),T('grassSide','#6FA845'),T('dirt','#866043')],flower:[T('wool','#F2C53D')],dispenser:[T('smoothedge','#7B7F86'),T('dispenser','#7B7F86')],composter:[T('composter','#8B6A3E'),T('planks','#8B6A3E')],
  torch:[T('flat','#E0402F')],slime:[T('slime','#7CC75B',{alpha:200})],repeater:[T('smoothedge','#B9BCB5')],comparator:[T('smoothedge','#B9BCB5')],doorblock:[T('polished','#5E7FA3')],bulb:[T('bulb','#D07A3C',{on:1}),T('copper','#C0683A')],
  button:[T('stone','#9A9A96')],lever:[T('stone','#9A9A96')],stairs:[T('planks','#A88A64')],soulsand:[T('soul','#6B5444')],door:[T('door','#9C6B3C',{window:0})],debris:[T('logTop','#6E4B3F',{bark:'#5E4339'}),T('basaltSide','#6E4B3F')],froglight:[T('froglight','#F2D27A')],
  wall:[T('cobble','#8E8F8A')],glazed:[T('glazed','#3E8C9E')],honey:[T('slime','#E8A33A',{alpha:210})],obsidian:[T('obsidian','#2E2440')],trapdoor:[T('trapdoor','#9A4E3C')],crafter:[T('crafter','#8D6E4C'),T('crafter','#8D6E4C')],tnt:[T('flat','#C33A2C'),T('tnt','#C33A2C')],
  cmdr:[T('command','#7C5BB5')],cmdc:[T('command','#4F9E78')]};

return {S,tex,block,mapColor,canvas,dataURL,tint,T,FARM,DYE,hash,rng,BIOME,hex};
})();
if(typeof module!=='undefined') module.exports=BTX;
