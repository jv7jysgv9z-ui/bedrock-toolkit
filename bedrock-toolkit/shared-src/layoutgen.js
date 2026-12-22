/* ---------- Layout generator: cities and mazes ----------
   Both make a box of real Bedrock block names (a "layout") from a seed and a few settings.
   The same layout drives the 2D plan, the 3D view, the materials list, the /fill commands,
   the behavior pack and the World Viewer. No DOM. */
const LGEN=(()=>{
'use strict';
function rng(seed){ let a=(seed>>>0)||1; const r=()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
  r.int=(lo,hi)=>lo+Math.floor(r()*(hi-lo+1)); r.pick=a=>a[Math.floor(r()*a.length)]; r.chance=p=>r()<p;
  r.weighted=list=>{ let t=0; for(const [,w] of list) t+=Math.max(0,w); if(t<=0) return null; let x=r()*t; for(const [v,w] of list){ x-=Math.max(0,w); if(x<0) return v; } return list[list.length-1][0]; };
  return r; }
function seedOf(s){ s=String(s===undefined?'':s).trim(); if(/^-?\d+$/.test(s)) return (parseInt(s,10)>>>0)||1; let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }

/* ---------- a box of blocks ---------- */
function stKey(st){ if(!st) return ''; return Object.keys(st).sort().map(k=>k+'='+st[k]).join(','); }
function makeLayout(SX,SY,SZ){
  const L={SX,SY,SZ,data:new Uint16Array(SX*SY*SZ),palette:[{name:'minecraft:air',states:{}}],key:new Map([['minecraft:air|',0]])};
  L.id=(name,states)=>{ name=name.indexOf(':')<0?'minecraft:'+name:name; const k=name+'|'+stKey(states); let i=L.key.get(k); if(i===undefined){ i=L.palette.length; L.palette.push({name,states:states||{}}); L.key.set(k,i); } return i; };
  L.in=(x,y,z)=>x>=0&&y>=0&&z>=0&&x<L.SX&&y<L.SY&&z<L.SZ;
  L.set=(x,y,z,id)=>{ if(typeof id==='string') id=L.id(id); if(L.in(x,y,z)) L.data[(y*L.SZ+z)*L.SX+x]=id; };
  L.get=(x,y,z)=>L.in(x,y,z)?L.data[(y*L.SZ+z)*L.SX+x]:0;
  L.box=(x0,y0,z0,x1,y1,z1,id)=>{ if(typeof id==='string') id=L.id(id); for(let y=Math.max(0,Math.min(y0,y1));y<=Math.min(L.SY-1,Math.max(y0,y1));y++) for(let z=Math.max(0,Math.min(z0,z1));z<=Math.min(L.SZ-1,Math.max(z0,z1));z++) for(let x=Math.max(0,Math.min(x0,x1));x<=Math.min(L.SX-1,Math.max(x0,x1));x++) L.data[(y*L.SZ+z)*L.SX+x]=id; };
  L.ring=(x0,z0,x1,z1,y0,y1,id)=>{ L.box(x0,y0,z0,x1,y1,z0,id); L.box(x0,y0,z1,x1,y1,z1,id); L.box(x0,y0,z0,x0,y1,z1,id); L.box(x1,y0,z0,x1,y1,z1,id); };
  return L;
}
// cut off empty layers at the top
function trim(L){ let top=0; for(let y=L.SY-1;y>=0;y--){ const o=y*L.SX*L.SZ; let any=false; for(let i=0;i<L.SX*L.SZ;i++) if(L.data[o+i]){ any=true; break; } if(any){ top=y; break; } }
  const SY=top+1; if(SY===L.SY) return L; L.data=L.data.slice(0,SY*L.SX*L.SZ); L.SY=SY; return L; }

/* ---------- themes: which block plays which part ---------- */
const THEMES={
  modern:{label:'Modern',ground:'grass_block',under:'dirt',road:'gray_concrete',road2:'gray_concrete',line:'yellow_concrete',walk:'smooth_stone',curb:'polished_andesite',
    walls:['white_concrete','light_gray_concrete','quartz_block','smooth_stone','polished_andesite','cyan_terracotta','white_terracotta','gray_concrete'],trim:['gray_concrete','polished_deepslate','light_gray_concrete','black_concrete'],
    glass:['light_blue_stained_glass','glass','gray_stained_glass','cyan_stained_glass'],floor:'polished_andesite',roof:['light_gray_concrete','smooth_stone','gray_concrete','white_concrete','polished_andesite'],roofStair:null,light:'sea_lantern',post:'iron_bars',lamp:'sea_lantern',
    door:'birch_door',path:'smooth_stone',plaza:['smooth_stone','polished_andesite'],rim:'quartz_block',fence:'iron_bars',tree:'oak',hedge:'oak_leaves',awning:['white_wool','red_wool','blue_wool','lime_wool','orange_wool'],wall:'stone_bricks',foundation:'stone'},
  medieval:{cap:5,label:'Medieval',ground:'grass_block',under:'dirt',road:'cobblestone',road2:'mossy_cobblestone',line:null,walk:'stone_bricks',curb:'stone_bricks',
    walls:['white_terracotta','oak_planks','spruce_planks','calcite','stripped_birch_wood'],trim:['dark_oak_log','spruce_log','stripped_dark_oak_log'],base:['cobblestone','stone_bricks'],
    glass:['glass_pane'],floor:'spruce_planks',roof:'dark_oak_planks',roofStair:['dark_oak_stairs','spruce_stairs','brick_stairs','deepslate_tile_stairs'],light:'lantern',post:'spruce_fence',lamp:'lantern',
    door:'spruce_door',path:'coarse_dirt',plaza:['stone_bricks','cobblestone'],rim:'stone_bricks',fence:'oak_fence',tree:'oak',hedge:'oak_leaves',awning:['red_wool','white_wool','yellow_wool','green_wool'],wall:'stone_bricks',foundation:'stone'},
  desert:{cap:6,label:'Desert',ground:'sand',under:'sandstone',road:'smooth_sandstone',road2:'cut_sandstone',line:null,walk:'cut_sandstone',curb:'smooth_sandstone',
    walls:['sandstone','smooth_sandstone','cut_sandstone','orange_terracotta','white_terracotta'],trim:['cut_red_sandstone','smooth_red_sandstone','terracotta'],
    glass:['orange_stained_glass','glass'],floor:'smooth_sandstone',roof:'smooth_sandstone',roofStair:null,light:'glowstone',post:'sandstone_wall',lamp:'lantern',
    door:'jungle_door',path:'cut_sandstone',plaza:['cut_sandstone','smooth_red_sandstone'],rim:'cut_red_sandstone',fence:'acacia_fence',tree:'acacia',hedge:'acacia_leaves',awning:['white_wool','orange_wool','red_wool','cyan_wool'],wall:'sandstone',foundation:'sandstone'},
  nordic:{cap:4,label:'Nordic (snowy)',ground:'snow',under:'dirt',road:'stone_bricks',road2:'gravel',line:null,walk:'cobblestone',curb:'cobblestone',
    walls:['spruce_planks','stripped_spruce_wood','dark_oak_planks'],trim:['spruce_log','stripped_spruce_log'],base:['cobblestone','mossy_cobblestone'],
    glass:['glass_pane'],floor:'spruce_planks',roof:'dark_oak_planks',roofStair:['dark_oak_stairs','deepslate_tile_stairs','spruce_stairs'],light:'lantern',post:'spruce_fence',lamp:'lantern',
    door:'spruce_door',path:'gravel',plaza:['stone_bricks','polished_andesite'],rim:'stone_bricks',fence:'spruce_fence',tree:'spruce',hedge:'spruce_leaves',awning:['red_wool','white_wool','blue_wool'],wall:'stone_bricks',foundation:'stone'},
  cherry:{cap:5,label:'Cherry blossom',ground:'grass_block',under:'dirt',road:'packed_mud',road2:'gravel',line:null,walk:'mud_bricks',curb:'mud_bricks',
    walls:['white_concrete','cherry_planks','calcite','birch_planks'],trim:['dark_oak_log','stripped_cherry_log','cherry_log'],base:['stone_bricks','mud_bricks'],
    glass:['white_stained_glass_pane','glass_pane'],floor:'cherry_planks',roof:'deepslate_tiles',roofStair:['deepslate_tile_stairs','dark_oak_stairs','cherry_stairs'],light:'lantern',post:'dark_oak_fence',lamp:'lantern',
    door:'cherry_door',path:'gravel',plaza:['mud_bricks','stone_bricks'],rim:'stone_bricks',fence:'cherry_fence',tree:'cherry',hedge:'azalea_leaves',awning:['pink_wool','white_wool','red_wool'],wall:'stone_bricks',foundation:'stone'}
};
const TYPES={house:'Houses',shop:'Shops',apartment:'Apartments',tower:'Towers',park:'Parks',plaza:'Plazas',farm:'Farms',market:'Market stalls'};
const PLAN={empty:0,road:1,walk:2,house:3,shop:4,apartment:5,tower:6,park:7,plaza:8,farm:9,market:10,landmark:11,wall:12,court:13};

/* ---------- streets ---------- */
// returns grid Uint8 (0 land, 1 road, 2 main road) and a list of road strips
function streets(p,r,W,D){
  const g=new Uint8Array(W*D), R=p.road, M=Math.max(R,p.main||R);
  const strip=(x0,z0,x1,z1,v)=>{ for(let z=Math.max(0,z0);z<=Math.min(D-1,z1);z++) for(let x=Math.max(0,x0);x<=Math.min(W-1,x1);x++) g[z*W+x]=Math.max(g[z*W+x],v); };
  if(p.style==='grid'){
    const lines=(len)=>{ const n=Math.max(1,Math.round((len-R)/(p.block+R))); const out=[]; let pos=0; const free=len-R*(n+1); for(let i=0;i<=n;i++){ out.push(pos); pos+=R+Math.floor(free/n)+(i<free%n?1:0); } return out; };
    const xs=lines(W), zs=lines(D), mx=xs[Math.floor(xs.length/2)], mz=zs[Math.floor(zs.length/2)];
    for(const x of xs){ const main=p.main>R&&x===mx; strip(x-(main?Math.floor((M-R)/2):0),0,x+R-1+(main?Math.ceil((M-R)/2):0),D-1,main?2:1); }
    for(const z of zs){ const main=p.main>R&&z===mz; strip(0,z-(main?Math.floor((M-R)/2):0),W-1,z+R-1+(main?Math.ceil((M-R)/2):0),main?2:1); }
  } else if(p.style==='districts'){
    strip(0,0,W-1,R-1,1); strip(0,D-R,W-1,D-1,1); strip(0,0,R-1,D-1,1); strip(W-R,0,W-1,D-1,1);
    const min=Math.max(6,Math.round(p.block*.55)), max=Math.round(p.block*1.6);
    const split=(x0,z0,x1,z1,depth)=>{ const w=x1-x0+1, d=z1-z0+1, long=Math.max(w,d), rw=depth<2&&p.main>R?M:R;
      if(long<=max&&(long<min*2+rw||r()<.45)) return;
      if(long<min*2+rw) return;
      const alongX=w>=d, len=alongX?w:d, at=r.int(min,len-min-rw);
      if(alongX){ strip(x0+at,z0,x0+at+rw-1,z1,rw>R?2:1); split(x0,z0,x0+at-1,z1,depth+1); split(x0+at+rw,z0,x1,z1,depth+1); }
      else { strip(x0,z0+at,x1,z0+at+rw-1,rw>R?2:1); split(x0,z0,x1,z0+at-1,depth+1); split(x0,z0+at+rw,x1,z1,depth+1); } };
    split(R,R,W-R-1,D-R-1,0);
  } else { // organic: streets carved like a maze, with extra loops
    const B=Math.max(6,p.block), U=B+R, nx=Math.max(2,Math.floor((W-R)/U)+1), nz=Math.max(2,Math.floor((D-R)/U)+1);
    const node=(i,j)=>[Math.min(W-R,i*U),Math.min(D-R,j*U)];
    const seen=new Uint8Array(nx*nz), stack=[[r.int(0,nx-1),r.int(0,nz-1)]]; seen[stack[0][1]*nx+stack[0][0]]=1;
    const link=(a,b)=>{ const [x0,z0]=node(...a), [x1,z1]=node(...b); strip(Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1)+R-1,Math.max(z0,z1)+R-1,1); };
    for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ const [x,z]=node(i,j); strip(x,z,x+R-1,z+R-1,1); }
    while(stack.length){ const [i,j]=stack[stack.length-1], nb=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[i+a,j+b]).filter(([a,b])=>a>=0&&b>=0&&a<nx&&b<nz&&!seen[b*nx+a]);
      if(!nb.length){ stack.pop(); continue; } const n=r.pick(nb); seen[n[1]*nx+n[0]]=1; link([i,j],n); stack.push(n); }
    const loops=(p.loops||0)/100; for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ if(i<nx-1&&r()<loops) link([i,j],[i+1,j]); if(j<nz-1&&r()<loops) link([i,j],[i,j+1]); }
    if(p.main>R){ const mj=Math.floor(nz/2); for(let i=0;i<nx-1;i++){ const [x0,z0]=node(i,mj), [x1]=node(i+1,mj); strip(x0,z0-Math.floor((M-R)/2),x1+R-1,z0+R-1+Math.ceil((M-R)/2),2); } }
  }
  return g;
}
// split the land between roads into rectangles (city blocks)
function landRects(g,W,D){
  const used=new Uint8Array(W*D), out=[];
  for(let z=0;z<D;z++) for(let x=0;x<W;x++){ const i=z*W+x; if(g[i]||used[i]) continue;
    let w=1; while(x+w<W&&!g[i+w]&&!used[i+w]) w++;
    let d=1; outer: while(z+d<D){ for(let k=0;k<w;k++){ const j=(z+d)*W+x+k; if(g[j]||used[j]) break outer; } d++; }
    for(let a=0;a<d;a++) for(let b=0;b<w;b++) used[(z+a)*W+x+b]=1; out.push({x0:x,z0:z,x1:x+w-1,z1:z+d-1}); }
  return out;
}

/* ---------- the city ---------- */
const CITY_DEFAULTS={seed:'',width:128,length:128,style:'grid',road:5,main:7,walk:1,block:26,lotMin:7,lotMax:16,loops:25,theme:'modern',
  minFloors:1,maxFloors:12,floorH:4,downtown:70,lamps:true,trees:true,wall:false,landmark:true,interiors:true,foundation:2,
  mix:{house:6,shop:4,apartment:5,tower:3,park:2,plaza:1,farm:1,market:1}};
function city(opts){
  const p=Object.assign({},CITY_DEFAULTS,opts||{}); p.mix=Object.assign({},CITY_DEFAULTS.mix,(opts||{}).mix||{});
  const W=Math.max(24,Math.min(512,p.width|0)), D=Math.max(24,Math.min(512,p.length|0));
  const seed=seedOf(p.seed), r=rng(seed), T=THEMES[p.theme]||THEMES.modern;
  p.road=Math.max(1,Math.min(15,p.road|0)); p.main=Math.max(p.road,Math.min(21,p.main|0)); p.walk=Math.max(0,Math.min(4,p.walk|0)); p.block=Math.max(10,Math.min(96,p.block|0));
  p.minFloors=Math.max(1,p.minFloors|0); p.maxFloors=Math.max(p.minFloors,Math.min(60,p.maxFloors|0)); p.floorH=Math.max(3,Math.min(8,p.floorH|0));
  const F=Math.max(0,Math.min(8,p.foundation|0)), G=F; // ground layer y
  const maxH=G+1+p.maxFloors*p.floorH+14+(p.wall?10:0);
  const L=makeLayout(W,Math.min(384,maxH),D);
  const plan=new Uint8Array(W*D);
  const B=n=>L.id(n), pick=a=>Array.isArray(a)?r.pick(a):a;
  // streets and sidewalks
  const g=streets(p,r,W,D);
  const walk=new Uint8Array(W*D);
  if(p.walk>0){ let front=[]; for(let i=0;i<W*D;i++) if(g[i]){ front.push(i); }
    const dist=new Uint8Array(W*D).fill(255); for(const i of front) dist[i]=0;
    for(let k=0;k<p.walk;k++){ const nf=[]; for(const i of front){ const x=i%W, z=(i/W)|0; for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){ const a=x+dx, b=z+dz; if(a<0||b<0||a>=W||b>=D) continue; const j=b*W+a; if(dist[j]===255){ dist[j]=k+1; nf.push(j); } } } front=nf; }
    for(let i=0;i<W*D;i++) if(!g[i]&&dist[i]<=p.walk) walk[i]=1; }
  // ground, foundation
  const ground=B(T.ground), under=B(T.under), road=B(T.road), road2=B(T.road2), walkB=B(T.walk), fnd=B(T.foundation);
  for(let z=0;z<D;z++) for(let x=0;x<W;x++){ const i=z*W+x;
    if(F) L.box(x,0,z,x,G-1,z,g[i]||walk[i]?fnd:under);
    if(g[i]){ L.set(x,G,z,r()<.12&&T.road2!==T.road?road2:road); plan[i]=PLAN.road; }
    else if(walk[i]){ L.set(x,G,z,walkB); plan[i]=PLAN.walk; }
    else L.set(x,G,z,ground); }
  // center lines on wide roads
  if(T.line){ const line=B(T.line);
    for(let z=0;z<D;z++) for(let x=0;x<W;x++){ const i=z*W+x; if(!g[i]) continue;
      // a run of road across x at this z, and down z at this x
      let a=x; while(a>0&&g[z*W+a-1]) a--; let b=x; while(b<W-1&&g[z*W+b+1]) b++;
      let c=z; while(c>0&&g[(c-1)*W+x]) c--; let d=z; while(d<D-1&&g[(d+1)*W+x]) d++;
      const wx=b-a+1, wz=d-c+1;
      if(wz<=Math.max(p.road,p.main)&&wx>wz&&wz>=4&&z===c+Math.floor(wz/2)&&x%4<2) L.set(x,G,z,line);
      else if(wx<=Math.max(p.road,p.main)&&wz>wx&&wx>=4&&x===a+Math.floor(wx/2)&&z%4<2) L.set(x,G,z,line); } }
  // city wall
  const wallT=p.wall?2:0;
  if(p.wall){ const wb=B(T.wall), h=7;
    for(let z=0;z<D;z++) for(let x=0;x<W;x++){ if(x>=wallT&&z>=wallT&&x<W-wallT&&z<D-wallT) continue; const i=z*W+x;
      // a gate only where a street runs on into the city (deeper than a road along the wall would)
      const deep=wallT+p.road+2, side=x<wallT||x>=W-wallT;
      const gate=g[i]&&(side?(x<wallT?g[z*W+Math.min(W-1,deep)]:g[z*W+Math.max(0,W-1-deep)]):(z<wallT?g[Math.min(D-1,deep)*W+x]:g[Math.max(0,D-1-deep)*W+x]));
      if(gate){ L.box(x,G+5,z,x,G+h,z,wb); continue; }
      L.box(x,G,z,x,G+h,z,wb); if((x+z)%2===0&&(x===0||z===0||x===W-1||z===D-1)) L.set(x,G+h+1,z,wb); plan[i]=PLAN.wall; }
    for(const [cx,cz] of [[0,0],[W-5,0],[0,D-5],[W-5,D-5]]){ L.box(cx,G,cz,cx+4,G+h+3,cz+4,wb); for(let k=0;k<5;k+=2){ L.set(cx+k,G+h+4,cz,wb); L.set(cx+k,G+h+4,cz+4,wb); L.set(cx,G+h+4,cz+k,wb); L.set(cx+4,G+h+4,cz+k,wb); }
      for(let a=0;a<5;a++) for(let b=0;b<5;b++) plan[(cz+b)*W+cx+a]=PLAN.wall; } }
  // blocks -> lots
  const land=new Uint8Array(W*D); for(let i=0;i<W*D;i++) land[i]=g[i]||walk[i]||plan[i]===PLAN.wall?1:0;
  const blocks=landRects(land,W,D).filter(b=>b.x1-b.x0>=2&&b.z1-b.z0>=2);
  const cx=W/2, cz=D/2, maxR=Math.hypot(W/2,D/2);
  const lots=[]; let landmarkBlock=null;
  if(p.landmark&&blocks.length){ let best=1e9; for(const b of blocks){ const w=b.x1-b.x0+1, d=b.z1-b.z0+1; if(w<11||d<11) continue; const dd=Math.hypot((b.x0+b.x1)/2-cx,(b.z0+b.z1)/2-cz); if(dd<best){ best=dd; landmarkBlock=b; } } }
  for(const b of blocks){
    if(b===landmarkBlock){ lots.push(Object.assign({type:'landmark'},b)); continue; }
    subdivide(b,p,r,lots);
  }
  // lot types
  const mix=p.mix, peak=p.downtown/100;
  for(const lot of lots){
    lot.front=frontOf(lot,land,W,D);
    if(lot.type) continue;
    const w=lot.x1-lot.x0+1, d=lot.z1-lot.z0+1, area=w*d, dd=Math.min(1,Math.hypot((lot.x0+lot.x1)/2-cx,(lot.z0+lot.z1)/2-cz)/maxR), core=1-dd;
    if(lot.inner){ lot.type=r.weighted([['park',2+mix.park],['plaza',mix.plaza],['farm',mix.farm*.5]])||'park'; continue; }
    const opts=[['house',mix.house*(.4+1.4*dd)*(Math.min(w,d)<=15?1:.3)],['shop',mix.shop*(.6+core)],['apartment',mix.apartment*(.5+core*peak*1.4)*(Math.min(w,d)>=8?1:.2)],
      ['tower',mix.tower*(core*peak*2.2+.05)*(Math.min(w,d)>=9?1:0)],['park',mix.park*.8],['plaza',mix.plaza*.6*(area>=49?1:.2)],['farm',mix.farm*dd*dd*1.6*(area>=80?1:.1)],['market',mix.market*.7*(area>=64?1:.2)]];
    lot.type=r.weighted(opts)||'park';
  }
  // build
  const ctx={L,r,T,G,p,pick,plan,W,D,g,walk};
  for(const lot of lots){ lot.core=1-Math.min(1,Math.hypot((lot.x0+lot.x1)/2-cx,(lot.z0+lot.z1)/2-cz)/maxR); BUILD[lot.type](ctx,lot); for(let z=lot.z0;z<=lot.z1;z++) for(let x=lot.x0;x<=lot.x1;x++) if(!plan[z*W+x]||plan[z*W+x]===PLAN.empty) plan[z*W+x]=PLAN[lot.type]||PLAN.court; }
  // street lamps and trees along sidewalks
  if(p.lamps||p.trees) streetFurniture(ctx);
  trim(L);
  const counts={}; for(const l of lots) counts[l.type]=(counts[l.type]||0)+1;
  return {kind:'city',name:(T.label+' city '+W+'×'+D),layout:L,plan,lots,counts,params:p,seed,ground:G,notes:cityNotes(p,T)};
}
function cityNotes(p,T){ return ['Ground level is layer '+(p.foundation+1)+' of the plan'+(p.foundation?' (the '+p.foundation+' layer'+(p.foundation>1?'s':'')+' under it fill dips in the land)':'')+'.','Doors, stairs and slabs are placed with their facing, so roofs and doors point the right way.']; }
function subdivide(b,p,r,lots){
  const w=b.x1-b.x0+1, d=b.z1-b.z0+1, mn=p.lotMin, mx=p.lotMax;
  // deep blocks: a row of lots on each long side and a courtyard between
  const alongX=w>=d, depth=alongX?d:w;
  if(depth>mx*2+4){ const t=r.int(mn+2,mx), inner=alongX?{x0:b.x0,x1:b.x1,z0:b.z0+t,z1:b.z1-t,inner:1}:{x0:b.x0+t,x1:b.x1-t,z0:b.z0,z1:b.z1,inner:1};
    const a=alongX?{x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z0+t-1}:{x0:b.x0,x1:b.x0+t-1,z0:b.z0,z1:b.z1}, c=alongX?{x0:b.x0,x1:b.x1,z0:b.z1-t+1,z1:b.z1}:{x0:b.x1-t+1,x1:b.x1,z0:b.z0,z1:b.z1};
    split(a); split(c); lots.push(inner); return; }
  if(depth>mx+2&&depth>=mn*2){ const t=Math.floor(depth/2); if(alongX){ split({x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z0+t-1}); split({x0:b.x0,x1:b.x1,z0:b.z0+t,z1:b.z1}); } else { split({x0:b.x0,x1:b.x0+t-1,z0:b.z0,z1:b.z1}); split({x0:b.x0+t,x1:b.x1,z0:b.z0,z1:b.z1}); } return; }
  split(b);
  function split(q){ const qw=q.x1-q.x0+1, qd=q.z1-q.z0+1, long=Math.max(qw,qd);
    if(long<=mx||long<mn*2){ lots.push(q); return; }
    const at=r.int(mn,Math.min(mx,long-mn)); if(qw>=qd){ split({x0:q.x0,x1:q.x0+at-1,z0:q.z0,z1:q.z1}); split({x0:q.x0+at,x1:q.x1,z0:q.z0,z1:q.z1}); } else { split({x0:q.x0,x1:q.x1,z0:q.z0,z1:q.z0+at-1}); split({x0:q.x0,x1:q.x1,z0:q.z0+at,z1:q.z1}); } }
}
// which side of a lot faces a street: 'n','s','e','w'
function frontOf(l,land,W,D){ const score={n:0,s:0,e:0,w:0};
  for(let x=l.x0;x<=l.x1;x++){ if(l.z0>0&&land[(l.z0-1)*W+x]) score.n++; if(l.z1<D-1&&land[(l.z1+1)*W+x]) score.s++; }
  for(let z=l.z0;z<=l.z1;z++){ if(l.x0>0&&land[z*W+l.x0-1]) score.w++; if(l.x1<W-1&&land[z*W+l.x1+1]) score.e++; }
  let best='s', bv=-1; for(const k of ['s','n','e','w']) if(score[k]>bv){ bv=score[k]; best=k; } return best; }

/* ---------- building parts ---------- */
const STAIR_DIR={e:0,w:1,s:2,n:3}; // Bedrock weirdo_direction: the way the stairs go up
function stairs(L,name,up,upside){ return L.id(name,{weirdo_direction:STAIR_DIR[up],upside_down_bit:!!upside}); }
function door(ctx,x,y,z,face){ const {L,T}=ctx; if(!T.door){ L.set(x,y,z,0); L.set(x,y+1,z,0); return; }
  // Bedrock 1.21.40+ doors face a minecraft:cardinal_direction: the way you face walking in
  const cd={s:'north',n:'south',e:'west',w:'east'}[face], st=up=>({'minecraft:cardinal_direction':cd,door_hinge_bit:false,open_bit:false,upper_block_bit:up});
  L.set(x,y,z,L.id(T.door,st(false))); L.set(x,y+1,z,L.id(T.door,st(true))); }
function frontCell(l,face,off){ // middle of the front wall, and the outward step
  const mx=Math.floor((l.x0+l.x1)/2), mz=Math.floor((l.z0+l.z1)/2);
  return face==='s'?[mx,l.z1,0,1]:face==='n'?[mx,l.z0,0,-1]:face==='e'?[l.x1,mz,1,0]:[l.x0,mz,-1,0]; }
function inset(l,k){ return {x0:l.x0+k,z0:l.z0+k,x1:l.x1-k,z1:l.z1-k,front:l.front}; }
function setback(l,k){ const o=Object.assign({},l); if(l.front==='s') o.z1-=k; else if(l.front==='n') o.z0+=k; else if(l.front==='e') o.x1-=k; else o.x0+=k; return o; }
// walls with windows, floors inside, a door at the front
function shell(ctx,b,floors,fh,o){
  const {L,G,r,T}=ctx; o=o||{};
  const wall=L.id(o.wall), trim=o.trim?L.id(o.trim,/log|wood/.test(o.trim)?{pillar_axis:'y'}:undefined):wall, glass=L.id(o.glass), floor=L.id(o.floor||T.floor), base=o.base?L.id(o.base):wall;
  const top=G+floors*fh, w=b.x1-b.x0+1, d=b.z1-b.z0+1;
  L.box(b.x0,G,b.z0,b.x1,G,b.z1,floor);
  for(let y=G+1;y<=top;y++){ const fy=(y-G-1)%fh, lvl=Math.floor((y-G-1)/fh), band=fy===fh-1&&o.band;
    L.ring(b.x0,b.z0,b.x1,b.z1,y,y,lvl===0&&o.base?base:band?trim:wall); }
  // corner posts
  for(const [x,z] of [[b.x0,b.z0],[b.x1,b.z0],[b.x0,b.z1],[b.x1,b.z1]]) L.box(x,G+1,z,x,top,z,trim);
  if(o.pillars) for(let x=b.x0;x<=b.x1;x+=o.pillars){ L.box(x,G+1,b.z0,x,top,b.z0,trim); L.box(x,G+1,b.z1,x,top,b.z1,trim); }
  if(o.pillars) for(let z=b.z0;z<=b.z1;z+=o.pillars){ L.box(b.x0,G+1,z,b.x0,top,z,trim); L.box(b.x1,G+1,z,b.x1,top,z,trim); }
  // floors and lights
  const light=L.id(o.light||T.light);
  for(let k=1;k<floors;k++) L.box(b.x0+1,G+k*fh,b.z0+1,b.x1-1,G+k*fh,b.z1-1,floor);
  if(ctx.p.interiors) for(let k=0;k<floors;k++){ const cx=Math.floor((b.x0+b.x1)/2), cz=Math.floor((b.z0+b.z1)/2); if(w>=5&&d>=5) L.set(cx,G+k*fh+(k?0:0),cz,light); }
  // windows
  const win=(x,z,y)=>{ const c=L.get(x,y,z); if(c===trim&&o.pillars) return; L.set(x,y,z,glass); };
  for(let k=0;k<floors;k++){ const y0=G+k*fh+2, y1=G+k*fh+Math.min(fh-1,o.tall?fh-1:2);
    for(let y=y0;y<=y1;y++){
      for(let x=b.x0+1;x<b.x1;x++){ if(o.strip||((x-b.x0)%(o.every||2)===0)){ win(x,b.z0,y); win(x,b.z1,y); } }
      for(let z=b.z0+1;z<b.z1;z++){ if(o.strip||((z-b.z0)%(o.every||2)===0)){ win(b.x0,z,y); win(b.x1,z,y); } } } }
  // door
  const [fx,fz,dx,dz]=frontCell(b,b.front||'s');
  door(ctx,fx,G+1,fz,b.front||'s');
  if(o.shopfront){ const y1=G+Math.min(fh-1,3); for(let y=G+1;y<=y1;y++){ if(dx===0){ for(let x=b.x0+1;x<b.x1;x++) if(Math.abs(x-fx)>0) L.set(x,y,fz,glass); } else { for(let z=b.z0+1;z<b.z1;z++) if(Math.abs(z-fz)>0) L.set(fx,y,z,glass); } } }
  return top;
}
function flatRoof(ctx,b,top,o){ const {L}=ctx; o=o||{}; L.box(b.x0,top+1,b.z0,b.x1,top+1,b.z1,L.id(Array.isArray(o.roof)?ctx.pick(o.roof):o.roof)); if(o.parapet) L.ring(b.x0,b.z0,b.x1,b.z1,top+2,top+2,L.id(o.parapet)); return top+(o.parapet?2:1); }
function gableRoof(ctx,b,top,o){
  const {L}=ctx, w=b.x1-b.x0+1, d=b.z1-b.z0+1, alongX=w>=d, wall=L.id(o.wall), name=o.stair, fill=L.id(Array.isArray(o.roof)?o.roof[0]:o.roof);
  const span=alongX?d:w; let y=top+1;
  for(let i=0;;i++,y++){
    const a=i-1, c=span-i; // slope rows from both edges, with a one block overhang
    if(a>c) break;
    if(alongX){ const z0=b.z0+a, z1=b.z0+c;
      if(z0===z1){ L.box(b.x0-1,y,z0,b.x1+1,y,z0,L.id(name.replace('_stairs','_slab').replace('brick_slab','brick_slab'),{'minecraft:vertical_half':'bottom'})); break; }
      if(z1-z0===1){ L.box(b.x0-1,y,z0,b.x1+1,y,z0,stairs(L,name,'s')); L.box(b.x0-1,y,z1,b.x1+1,y,z1,stairs(L,name,'n')); break; }
      L.box(b.x0-1,y,z0,b.x1+1,y,z0,stairs(L,name,'s')); L.box(b.x0-1,y,z1,b.x1+1,y,z1,stairs(L,name,'n'));
      if(z1-z0>1){ L.box(b.x0,y,z0+1,b.x0,y,z1-1,wall); L.box(b.x1,y,z0+1,b.x1,y,z1-1,wall); }
    } else { const x0=b.x0+a, x1=b.x0+c;
      if(x0===x1){ L.box(x0,y,b.z0-1,x0,y,b.z1+1,L.id(name.replace('_stairs','_slab'),{'minecraft:vertical_half':'bottom'})); break; }
      if(x1-x0===1){ L.box(x0,y,b.z0-1,x0,y,b.z1+1,stairs(L,name,'e')); L.box(x1,y,b.z0-1,x1,y,b.z1+1,stairs(L,name,'w')); break; }
      L.box(x0,y,b.z0-1,x0,y,b.z1+1,stairs(L,name,'e')); L.box(x1,y,b.z0-1,x1,y,b.z1+1,stairs(L,name,'w'));
      if(x1-x0>1){ L.box(x0+1,y,b.z0,x1-1,y,b.z0,wall); L.box(x0+1,y,b.z1,x1-1,y,b.z1,wall); } }
  }
  // a ceiling under the roof so it reads as an attic floor
  L.box(b.x0+1,top+1,b.z0+1,b.x1-1,top+1,b.z1-1,fill);
  return y;
}
// the theme's roof: pitched where the theme has roof stairs, flat with a low wall otherwise
function roofFor(ctx,b,top,o){ const {T}=ctx; if(T.roofStair&&!o.flat) return gableRoof(ctx,b,top,{stair:o.stair||ctx.pick(T.roofStair),wall:o.wall,roof:T.roof}); return flatRoof(ctx,b,top,{roof:T.roof,parapet:o.trim}); }
function capFloors(ctx,n){ const c=ctx.T.cap; return c?Math.min(n,c):n; }
function tree(ctx,x,z,kind,h){
  const {L,G,r}=ctx; kind=kind||ctx.T.tree; h=h||r.int(4,6);
  const log=L.id(kind+'_log',{pillar_axis:'y'}), leaves=L.id(kind==='azalea'?'azalea_leaves':kind+'_leaves');
  if(kind==='spruce'){ L.box(x,G+1,z,x,G+h+1,z,log); for(let y=G+2,rad=2;y<=G+h+2;y++){ const rr=y>=G+h+1?(y===G+h+2?0:1):((y-G)%2?2:1);
      for(let a=-rr;a<=rr;a++) for(let b=-rr;b<=rr;b++) if(Math.abs(a)+Math.abs(b)<=rr+(rr>1?1:0)&&(a||b||y>G+h+1)&&!L.get(x+a,y,z+b)) L.set(x+a,y,z+b,leaves); } return; }
  L.box(x,G+1,z,x,G+h,z,log);
  const cy=G+h, rad=kind==='cherry'?3:2;
  for(let y=cy-1;y<=cy+2;y++) for(let a=-rad;a<=rad;a++) for(let b=-rad;b<=rad;b++){ const rr=y>=cy+1?rad-1:rad; if(Math.abs(a)>rr||Math.abs(b)>rr) continue; if(Math.abs(a)===rr&&Math.abs(b)===rr&&r()<.6) continue; if(y===cy+2&&(Math.abs(a)+Math.abs(b)>1)) continue; if(!L.get(x+a,y,z+b)) L.set(x+a,y,z+b,leaves); }
}
function lamp(ctx,x,z,h){ const {L,G,T}=ctx; L.box(x,G+1,z,x,G+h,z,L.id(T.post)); L.set(x,G+h+1,z,L.id(T.lamp)); }
function streetFurniture(ctx){
  const {L,G,W,D,g,walk,p,r,plan}=ctx, step=10;
  for(let z=0;z<D;z++) for(let x=0;x<W;x++){ const i=z*W+x; if(!walk[i]) continue;
    // sidewalk cells right next to a road, spaced out along the street
    const nearRoad=[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>{ const X=x+a, Z=z+b; return X>=0&&Z>=0&&X<W&&Z<D&&g[Z*W+X]; }); if(!nearRoad) continue;
    if(L.get(x,G+1,z)) continue;
    const corner=[[1,0],[-1,0]].some(([a])=>{ const X=x+a; return X>=0&&X<W&&g[z*W+X]; })&&[[0,1],[0,-1]].some(([,b])=>{ const Z=z+b; return Z>=0&&Z<D&&g[Z*W+x]; });
    if(p.lamps&&(x+z)%step===0&&!corner){ lamp(ctx,x,z,3); continue; }
    if(p.trees&&p.walk>=2&&(x+z)%step===5&&!corner){ const ok=[[1,0],[-1,0],[0,1],[0,-1]].every(([a,b])=>!L.get(x+a,G+1,z+b)); if(ok) tree(ctx,x,z,null,3); } }
}
/* ---------- each kind of lot ---------- */
const BUILD={
  house(ctx,l){ const {r,T,p}=ctx; const b=setback(inset(l,1),1); b.front=l.front; if(b.x1-b.x0<3||b.z1-b.z0<3) return BUILD.park(ctx,l);
    const floors=Math.max(1,Math.min(p.maxFloors,r.int(1,2))), fh=Math.max(3,Math.min(p.floorH,4));
    const wall=ctx.pick(T.walls), trim=ctx.pick(T.trim);
    const top=shell(ctx,b,floors,fh,{wall,trim,glass:ctx.pick(T.glass),base:T.base?ctx.pick(T.base):null,every:2});
    roofFor(ctx,b,top,{wall,trim});
    // garden fence and a path to the door
    const [fx,fz,dx,dz]=frontCell(b,b.front); for(let k=1;k<=3;k++){ const x=fx+dx*k, z=fz+dz*k; if(x<l.x0||x>l.x1||z<l.z0||z>l.z1) break; ctx.L.set(x,ctx.G,z,ctx.L.id(T.path)); }
    if(r()<.5) for(const [x,z] of [[l.x0,l.z0],[l.x1,l.z1]]) if(!ctx.L.get(x,ctx.G+1,z)) ctx.L.set(x,ctx.G+1,z,ctx.L.id(r.pick(['poppy','dandelion','cornflower','oxeye_daisy'])));
  },
  shop(ctx,l){ const {r,T,p,L,G}=ctx; const b=setback(inset(l,0),1); b.front=l.front; if(b.x1-b.x0<4||b.z1-b.z0<4) return BUILD.house(ctx,l);
    const floors=capFloors(ctx,Math.max(1,Math.min(p.maxFloors,r.int(1,3)))), fh=p.floorH, trim=ctx.pick(T.trim), wall=ctx.pick(T.walls);
    const top=shell(ctx,b,floors,fh,{wall,trim,glass:ctx.pick(T.glass),shopfront:true,band:true,base:T.base?ctx.pick(T.base):null});
    roofFor(ctx,b,top,{wall,trim});
    // awning over the front
    const [fx,fz,dx,dz]=frontCell(b,b.front), a1=L.id(ctx.pick(T.awning)), a2=L.id(ctx.pick(T.awning));
    const y=G+Math.min(fh,4);
    if(dx===0) for(let x=b.x0;x<=b.x1;x++) L.set(x,y,fz+dz,(x%2)?a1:a2); else for(let z=b.z0;z<=b.z1;z++) L.set(fx+dx,y,z,(z%2)?a1:a2);
  },
  apartment(ctx,l){ const {r,T,p}=ctx; const b=inset(l,1); b.front=l.front; if(b.x1-b.x0<5||b.z1-b.z0<5) return BUILD.shop(ctx,l);
    const span=Math.max(0,p.maxFloors-Math.max(3,p.minFloors)), floors=capFloors(ctx,Math.max(p.minFloors,Math.min(p.maxFloors,3+Math.round(span*Math.min(1,.25+l.core*p.downtown/100*.6)*r())))), trim=ctx.pick(T.trim), wall=ctx.pick(T.walls);
    const top=shell(ctx,b,floors,p.floorH,{wall,trim,glass:ctx.pick(T.glass),band:true,every:2,base:T.base?ctx.pick(T.base):null});
    roofFor(ctx,b,top,{wall,trim});
    // a stair hut on flat roofs
    if(!T.roofStair){ const cx=Math.floor((b.x0+b.x1)/2), cz=Math.floor((b.z0+b.z1)/2); ctx.L.box(cx-1,top+2,cz-1,cx+1,top+3,cz+1,ctx.L.id(trim)); }
  },
  tower(ctx,l){ const {r,T,p,L}=ctx; const b=inset(l,1); b.front=l.front; if(b.x1-b.x0<7||b.z1-b.z0<7) return BUILD.apartment(ctx,l);
    if(ctx.p.theme!=='modern'){ // a stone tower: thick walls, narrow windows, the theme's roof
      const floors=Math.max(3,Math.min(p.maxFloors,(T.cap||6)+2+r.int(0,2))), trim=ctx.pick(T.trim), glass=ctx.pick(T.glass);
      const t=inset(b,Math.max(0,Math.floor((Math.min(b.x1-b.x0,b.z1-b.z0)-8)/2))); t.front=b.front;
      const top=shell(ctx,t,floors,Math.max(4,p.floorH),{wall:T.wall,trim,glass,band:true,every:3,base:T.foundation});
      if(T.roofStair) return roofFor(ctx,t,top,{wall:T.wall,trim});
      const y=flatRoof(ctx,t,top,{roof:T.wall}); for(let x=t.x0;x<=t.x1;x++) for(const z of [t.z0,t.z1]) if((x-t.x0)%2===0) L.set(x,y+1,z,L.id(T.wall)); for(let z=t.z0;z<=t.z1;z++) for(const x of [t.x0,t.x1]) if((z-t.z0)%2===0) L.set(x,y+1,z,L.id(T.wall)); return; }
    const lo=Math.max(p.minFloors,Math.round(p.maxFloors*.45)), floors=Math.max(lo,Math.min(p.maxFloors,Math.round(lo+(p.maxFloors-lo)*(.3+.7*l.core*p.downtown/100)*(0.6+.4*r())))), trim=ctx.pick(T.trim), glass=ctx.pick(T.glass);
    const crown=Math.min(3,Math.max(1,Math.floor(floors/6))), body=floors-crown;
    let top=shell(ctx,b,body,p.floorH,{wall:glass,trim,glass,pillars:4,band:true,tall:true,strip:true});
    const c=inset(b,1); c.front=b.front; ctx.L.box(b.x0,top+1,b.z0,b.x1,top+1,b.z1,L.id(trim));
    const G0=ctx.G; ctx.G=top+1; const t2=shell(ctx,c,crown,p.floorH,{wall:glass,trim,glass,pillars:3,band:true,tall:true,strip:true}); ctx.G=G0;
    // the crown sits on the body: no door up there
    const [fx,fz]=frontCell(c,c.front); ctx.L.set(fx,top+2,fz,L.id(glass)); ctx.L.set(fx,top+3,fz,L.id(glass));
    flatRoof(ctx,c,t2,{roof:T.roof,parapet:trim});
    const cx=Math.floor((c.x0+c.x1)/2), cz=Math.floor((c.z0+c.z1)/2), ah=r.int(3,7); ctx.L.box(cx,t2+2,cz,cx,t2+1+ah,cz,L.id('lightning_rod')); ctx.L.set(cx,t2+1,cz,L.id(T.light));
  },
  park(ctx,l){ const {L,G,r,T}=ctx; const w=l.x1-l.x0+1, d=l.z1-l.z0+1, grass=L.id(T.ground==='sand'?'sand':T.ground==='snow'?'snow':'grass_block'), path=L.id(T.path);
    L.box(l.x0,G,l.z0,l.x1,G,l.z1,grass);
    const mx=Math.floor((l.x0+l.x1)/2), mz=Math.floor((l.z0+l.z1)/2);
    if(w>=7) L.box(l.x0,G,mz,l.x1,G,mz,path); if(d>=7) L.box(mx,G,l.z0,mx,G,l.z1,path);
    if(w>=12&&d>=12&&r()<.55){ const rx=Math.floor(w/5), rz=Math.floor(d/5), qx=l.x0+Math.floor(w/4), qz=l.z0+Math.floor(d/4);
      for(let a=-rx;a<=rx;a++) for(let b=-rz;b<=rz;b++){ const q=(a*a)/(rx*rx)+(b*b)/(rz*rz); if(q<=1) L.set(qx+a,G,qz+b,L.id(q>.6?'sand':'water')); } }
    const n=Math.max(1,Math.floor(w*d/40));
    for(let k=0;k<n*3;k++){ const x=r.int(l.x0+2,l.x1-2), z=r.int(l.z0+2,l.z1-2); if(L.get(x,G,z)!==grass) continue; if(Math.abs(x-mx)<2||Math.abs(z-mz)<2) continue;
      let ok=true; for(let a=-2;a<=2&&ok;a++) for(let b=-2;b<=2;b++) if(L.get(x+a,G+1,z+b)){ ok=false; break; } if(ok) tree(ctx,x,z); }
    for(let k=0;k<w*d/12;k++){ const x=r.int(l.x0,l.x1), z=r.int(l.z0,l.z1); if(L.get(x,G,z)===grass&&!L.get(x,G+1,z)) L.set(x,G+1,z,L.id(T.ground==='sand'?'dead_bush':T.ground==='snow'?'snow_layer':r.pick(['short_grass','short_grass','poppy','dandelion','cornflower','azure_bluet']))); }
    if(T.hedge) for(let x=l.x0;x<=l.x1;x++) for(const z of [l.z0,l.z1]) if(Math.abs(x-mx)>1&&!L.get(x,G+1,z)&&r()<.85) L.set(x,G+1,z,L.id(T.hedge));
  },
  plaza(ctx,l){ const {L,G,T,r}=ctx; const a=L.id(T.plaza[0]), b=L.id(T.plaza[1]);
    for(let z=l.z0;z<=l.z1;z++) for(let x=l.x0;x<=l.x1;x++) L.set(x,G,z,((x-l.x0)>>1)%2===((z-l.z0)>>1)%2?a:b);
    const mx=Math.floor((l.x0+l.x1)/2), mz=Math.floor((l.z0+l.z1)/2), w=l.x1-l.x0+1, d=l.z1-l.z0+1, R=Math.max(1,Math.min(3,Math.floor(Math.min(w,d)/5)));
    const rim=L.id(T.rim), water=L.id('water');
    for(let x=mx-R-1;x<=mx+R+1;x++) for(let z=mz-R-1;z<=mz+R+1;z++){ const edge=Math.abs(x-mx)===R+1||Math.abs(z-mz)===R+1; L.set(x,G+1,z,edge?rim:water); L.set(x,G,z,rim); }
    L.box(mx,G+1,mz,mx,G+3,mz,rim); L.set(mx,G+4,mz,water);
    for(const [x,z] of [[l.x0+1,l.z0+1],[l.x1-1,l.z0+1],[l.x0+1,l.z1-1],[l.x1-1,l.z1-1]]) if(Math.abs(x-mx)>R+2||Math.abs(z-mz)>R+2) lamp(ctx,x,z,3);
  },
  farm(ctx,l){ const {L,G,T,r}=ctx; const crop=r.pick(['wheat','carrots','potatoes','beetroot']), soil=L.id('farmland',{moisturized_amount:7}), water=L.id('water'), plant=L.id(crop,{growth:7});
    const f=inset(l,1); for(let z=f.z0;z<=f.z1;z++) for(let x=f.x0;x<=f.x1;x++){ const row=(f.z1-f.z0>=f.x1-f.x0)?(x-f.x0):(z-f.z0); if(row%5===4){ L.set(x,G,z,water); } else { L.set(x,G,z,soil); L.set(x,G+1,z,plant); } }
    const fence=L.id(T.fence); L.ring(l.x0,l.z0,l.x1,l.z1,G+1,G+1,fence);
    const [fx,fz]=frontCell(l,l.front); L.set(fx,G+1,fz,0);
    for(const [x,z] of [[l.x0,l.z0],[l.x1,l.z1]]) L.set(x,G+2,z,L.id(T.lamp));
  },
  market(ctx,l){ const {L,G,T,r}=ctx; BUILD.plaza(ctx,Object.assign({},l,{noFountain:1}));
    // clear the fountain the plaza made, then set out stalls
    L.box(l.x0,G+1,l.z0,l.x1,G+6,l.z1,0); const a=L.id(T.plaza[0]); L.box(l.x0,G,l.z0,l.x1,G,l.z1,a);
    const post=L.id(T.fence); for(let x=l.x0+1;x+2<=l.x1-1;x+=5) for(let z=l.z0+1;z+2<=l.z1-1;z+=5){ const roof=L.id(r.pick(T.awning));
      for(const [px,pz] of [[x,z],[x+2,z],[x,z+2],[x+2,z+2]]) L.box(px,G+1,pz,px,G+2,pz,post); L.box(x,G+3,z,x+2,G+3,z+2,roof); L.set(x+1,G+1,z+1,L.id(r.pick(['barrel','composter','crafting_table','hay_block','chest']))); }
  },
  landmark(ctx,l){ const {T,p,L,G,r}=ctx; const b=inset(l,1); b.front=l.front;
    if(p.theme==='modern'){ const save=p.maxFloors; p.maxFloors=Math.max(save,Math.round(save*1.4)); BUILD.tower(ctx,Object.assign({},l,{core:1})); p.maxFloors=save; return; }
    // a stone keep with battlements (or a temple in the desert), on a plaza
    BUILD.plaza(ctx,l); L.box(l.x0,G+1,l.z0,l.x1,G+6,l.z1,0);
    const k=inset(l,Math.max(2,Math.floor(Math.min(l.x1-l.x0,l.z1-l.z0)/5))); k.front=l.front;
    const wallB=T.wall, floors=Math.max(3,Math.min(8,Math.round(p.maxFloors*.6))), top=shell(ctx,k,floors,Math.max(4,p.floorH),{wall:wallB,trim:ctx.pick(T.trim),glass:ctx.pick(T.glass),band:false,every:3});
    const y=flatRoof(ctx,k,top,{roof:wallB}); for(let x=k.x0;x<=k.x1;x++) for(const z of [k.z0,k.z1]) if((x-k.x0)%2===0) L.set(x,y+1,z,L.id(wallB)); for(let z=k.z0;z<=k.z1;z++) for(const x of [k.x0,k.x1]) if((z-k.z0)%2===0) L.set(x,y+1,z,L.id(wallB));
    if(T.roofStair){ const c=inset(k,2); c.front=k.front; if(c.x1-c.x0>=2&&c.z1-c.z0>=2){ L.box(c.x0,y,c.z0,c.x1,y+3,c.z1,L.id(wallB)); gableRoof(ctx,c,y+3,{stair:ctx.pick(T.roofStair),wall:wallB,roof:T.roof}); } }
  }
};

/* ---------- mazes ---------- */
const MAZE_THEMES={hedge:{label:'Hedge',wall:'oak_leaves',floor:'grass_block',light:'lantern',lightIn:'shroomlight',roof:'glass'},stone:{label:'Stone brick',wall:'stone_bricks',floor:'polished_andesite',light:'lantern',lightIn:'glowstone',roof:'glass'},
  sandstone:{label:'Sandstone',wall:'cut_sandstone',floor:'smooth_sandstone',light:'lantern',lightIn:'glowstone',roof:'glass'},deepslate:{label:'Deepslate',wall:'deepslate_bricks',floor:'polished_deepslate',light:'soul_lantern',lightIn:'sea_lantern',roof:'tinted_glass'},
  glass:{label:'Glass (see-through)',wall:'light_blue_stained_glass',floor:'quartz_block',light:'lantern',lightIn:'sea_lantern',roof:null},quartz:{label:'Quartz',wall:'quartz_block',floor:'smooth_stone',light:'lantern',lightIn:'sea_lantern',roof:'glass'},
  nether:{label:'Nether',wall:'nether_bricks',floor:'blackstone',light:'soul_lantern',lightIn:'shroomlight',roof:null}};
const MAZE_DEFAULTS={seed:'',cellsX:15,cellsZ:15,path:2,wallW:1,wallH:3,algo:'backtrack',loops:0,theme:'hedge',roof:false,lights:true,markPath:false,goal:'edge',foundation:0};
function maze(opts){
  const p=Object.assign({},MAZE_DEFAULTS,opts||{}), seed=seedOf(p.seed), r=rng(seed), T=MAZE_THEMES[p.theme]||MAZE_THEMES.hedge;
  const nx=Math.max(2,Math.min(120,p.cellsX|0)), nz=Math.max(2,Math.min(120,p.cellsZ|0)), pw=Math.max(1,Math.min(6,p.path|0)), ww=Math.max(1,Math.min(4,p.wallW|0)), wh=Math.max(1,Math.min(20,p.wallH|0)), U=pw+ww;
  const SX=nx*U+ww, SZ=nz*U+ww, F=Math.max(0,Math.min(6,p.foundation|0)), G=F, SY=G+1+wh+(p.roof&&T.roof?1:0)+1;
  if(SX>512||SZ>512) throw new Error('That maze would be '+SX+' by '+SZ+' blocks. Keep it within 512 by 512.');
  // passages: east[i][j], south[i][j]
  const E=new Uint8Array(nx*nz), S=new Uint8Array(nx*nz), id=(i,j)=>j*nx+i;
  if(p.algo==='prim'){ const inM=new Uint8Array(nx*nz), front=[]; const add=(i,j)=>{ inM[id(i,j)]=1; for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){ const x=i+a, z=j+b; if(x>=0&&z>=0&&x<nx&&z<nz&&!inM[id(x,z)]) front.push([x,z]); } };
    add(r.int(0,nx-1),r.int(0,nz-1));
    while(front.length){ const k=r.int(0,front.length-1), [i,j]=front[k]; front.splice(k,1); if(inM[id(i,j)]) continue;
      const nb=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[i+a,j+b]).filter(([x,z])=>x>=0&&z>=0&&x<nx&&z<nz&&inM[id(x,z)]); const [x,z]=r.pick(nb); open(i,j,x,z); add(i,j); } }
  else if(p.algo==='division'){ for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ if(i<nx-1) E[id(i,j)]=1; if(j<nz-1) S[id(i,j)]=1; }
    const div=(x0,z0,x1,z1)=>{ const w=x1-x0+1, d=z1-z0+1; if(w<2||d<2) return; const horiz=w<d?true:w>d?false:r()<.5;
      if(horiz){ const at=r.int(z0,z1-1), gap=r.int(x0,x1); for(let i=x0;i<=x1;i++) if(i!==gap) S[id(i,at)]=0; div(x0,z0,x1,at); div(x0,at+1,x1,z1); }
      else { const at=r.int(x0,x1-1), gap=r.int(z0,z1); for(let j=z0;j<=z1;j++) if(j!==gap) E[id(at,j)]=0; div(x0,z0,at,z1); div(at+1,z0,x1,z1); } };
    div(0,0,nx-1,nz-1); }
  else { const seen=new Uint8Array(nx*nz), st=[[r.int(0,nx-1),r.int(0,nz-1)]]; seen[id(...st[0])]=1;
    while(st.length){ const [i,j]=st[st.length-1], nb=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[i+a,j+b]).filter(([x,z])=>x>=0&&z>=0&&x<nx&&z<nz&&!seen[id(x,z)]);
      if(!nb.length){ st.pop(); continue; } const [x,z]=r.pick(nb); open(i,j,x,z); seen[id(x,z)]=1; st.push([x,z]); } }
  function open(i,j,x,z){ if(x===i+1) E[id(i,j)]=1; else if(x===i-1) E[id(x,z)]=1; else if(z===j+1) S[id(i,j)]=1; else S[id(x,z)]=1; }
  const loops=(p.loops||0)/100; if(loops) for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ if(i<nx-1&&!E[id(i,j)]&&r()<loops) E[id(i,j)]=1; if(j<nz-1&&!S[id(i,j)]&&r()<loops) S[id(i,j)]=1; }
  // start and goal
  const start=[r.int(0,nx-1),0], goal=p.goal==='center'?[Math.floor(nx/2),Math.floor(nz/2)]:[r.int(0,nx-1),nz-1];
  // solve (breadth first)
  const prev=new Int32Array(nx*nz).fill(-1), q=[id(...start)]; prev[q[0]]=q[0];
  while(q.length){ const c=q.shift(), i=c%nx, j=(c/nx)|0; for(const [a,b,ok] of [[1,0,i<nx-1&&E[c]],[-1,0,i>0&&E[c-1]],[0,1,j<nz-1&&S[c]],[0,-1,j>0&&S[c-nx]]]){ if(!ok) continue; const n=id(i+a,j+b); if(prev[n]<0){ prev[n]=c; q.push(n); } } }
  const sol=[]; for(let c=id(...goal);;c=prev[c]){ sol.push([c%nx,(c/nx)|0]); if(c===prev[c]||prev[c]<0) break; } sol.reverse();
  // blocks
  const L=makeLayout(SX,SY,SZ), wall=L.id(T.wall), floor=L.id(T.floor), plan=new Uint8Array(SX*SZ);
  if(F) L.box(0,0,0,SX-1,G-1,SZ-1,L.id('stone'));
  L.box(0,G,0,SX-1,G,SZ-1,floor);
  L.box(0,G+1,0,SX-1,G+wh,SZ-1,wall);
  const carve=(x0,z0,x1,z1)=>{ L.box(x0,G+1,z0,x1,G+wh,z1,0); for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++) plan[z*SX+x]=1; };
  for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ const x=ww+i*U, z=ww+j*U; carve(x,z,x+pw-1,z+pw-1); if(E[id(i,j)]) carve(x+pw,z,x+U-1,z+pw-1); if(S[id(i,j)]) carve(x,z+pw,x+pw-1,z+U-1); }
  // openings: entrance on the north edge, exit on the south edge (or a goal room in the middle)
  const sx=ww+start[0]*U; carve(sx,0,sx+pw-1,ww-1);
  if(p.goal!=='center'){ const gx=ww+goal[0]*U; carve(gx,SZ-ww,gx+pw-1,SZ-1); }
  else { const gx=ww+goal[0]*U, gz=ww+goal[1]*U; L.set(gx,G,gz,L.id('gold_block')); L.set(gx,G+1,gz,L.id('chest')); }
  if(p.markPath){ const mark=L.id(p.theme==='nether'?'gold_block':'glowstone'); for(let k=0;k<sol.length;k++){ const [i,j]=sol[k], x=ww+i*U+Math.floor(pw/2), z=ww+j*U+Math.floor(pw/2); L.set(x,G,z,mark);
      if(k+1<sol.length){ const [a,b]=sol[k+1]; for(let t=1;t<U;t++) L.set(x+(a-i)*t,G,z+(b-j)*t,mark); } } }
  if(p.lights){ const li=L.id(T.lightIn); let n=0; for(let z=0;z<SZ;z++) for(let x=0;x<SX;x++){ if(L.get(x,G+1,z)!==wall) continue; const open=[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>L.in(x+a,G+1,z+b)&&!L.get(x+a,G+1,z+b)); if(open&&((x*7+z*13)%11===0)){ L.set(x,G+Math.min(2,wh),z,li); n++; } } }
  if(p.roof&&T.roof) L.box(0,G+wh+1,0,SX-1,G+wh+1,SZ-1,L.id(T.roof));
  trim(L);
  const deadEnds=(()=>{ let n=0; for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ const c=id(i,j); const k=(i<nx-1&&E[c]?1:0)+(i>0&&E[c-1]?1:0)+(j<nz-1&&S[c]?1:0)+(j>0&&S[c-nx]?1:0); if(k===1) n++; } return n; })();
  return {kind:'maze',name:T.label+' maze '+nx+'×'+nz,layout:L,plan,solution:sol,params:p,seed,ground:G,stats:{deadEnds,solution:sol.length,cells:nx*nz,unit:U,ww,pw},notes:['The way in is on the north side (top of the plan)'+(p.goal==='center'?' and the goal is a chest in the middle.':', the way out on the south side.')]};
}

/* ---------- commands ---------- */
// greedy cuboids per block type
function cuboids(L,x0,z0,x1,z1){
  x0=x0||0; z0=z0||0; x1=x1===undefined?L.SX-1:x1; z1=z1===undefined?L.SZ-1:z1;
  const SX=L.SX, SZ=L.SZ, used=new Uint8Array(SX*L.SY*SZ), out=[], at=(x,y,z)=>(y*SZ+z)*SX+x;
  for(let y=0;y<L.SY;y++) for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++){
    const i=at(x,y,z), v=L.data[i]; if(!v||used[i]) continue;
    let w=1; while(x+w<=x1&&L.data[i+w]===v&&!used[i+w]) w++;
    let d=1; grow: while(z+d<=z1){ for(let k=0;k<w;k++){ const j=at(x+k,y,z+d); if(L.data[j]!==v||used[j]) break grow; } d++; }
    let h=1; up: while(y+h<L.SY){ for(let c=0;c<d;c++) for(let k=0;k<w;k++){ const j=at(x+k,y+h,z+c); if(L.data[j]!==v||used[j]) break up; } h++; }
    for(let a=0;a<h;a++) for(let c=0;c<d;c++) for(let k=0;k<w;k++) used[at(x+k,y+a,z+c)]=1;
    out.push({x0:x,y0:y,z0:z,x1:x+w-1,y1:y+h-1,z1:z+d-1,id:v}); }
  return out;
}
function blockSpec(e){ const n=e.name.replace(/^minecraft:/,''); const ks=Object.keys(e.states||{}); if(!ks.length) return n;
  return n+' ['+ks.map(k=>'"'+k+'"='+(typeof e.states[k]==='string'?'"'+e.states[k]+'"':String(e.states[k]))).join(',')+']'; }
/* Java Edition: the same blocks under Java's names and block states ("oak_stairs[facing=east,half=bottom]"). */
const JAVA_NAME={hardened_clay:'terracotta',magma:'magma_block',melon_block:'melon',snow:'snow_block',snow_layer:'snow',lit_pumpkin:'jack_o_lantern',
  brick_block:'bricks',undyed_shulker_box:'shulker_box',web:'cobweb',waterlily:'lily_pad',reeds:'sugar_cane',slime:'slime_block',quartz_ore:'nether_quartz_ore',
  noteblock:'note_block',golden_rail:'powered_rail',yellow_flower:'dandelion',stonecutter_block:'stonecutter',grass_path:'dirt_path'};
const STAIR_FACING=['east','west','south','north'];  // weirdo_direction 0-3, the way the stairs go up = Java's facing
function javaName(n){ n=String(n).replace(/^minecraft:/,''); return JAVA_NAME[n]||n; }
function javaSpec(e){
  const n=e.name.replace(/^minecraft:/,''), s=e.states||{}, o={};
  const lb=/^light_block_(\d+)$/.exec(n); if(lb) return 'light[level='+lb[1]+']';
  if('weirdo_direction' in s) o.facing=STAIR_FACING[s.weirdo_direction]||'east';
  if('upside_down_bit' in s) o.half=s.upside_down_bit?'top':'bottom';
  if('minecraft:cardinal_direction' in s) o.facing=s['minecraft:cardinal_direction'];
  if('upper_block_bit' in s) o.half=s.upper_block_bit?'upper':'lower';
  if('door_hinge_bit' in s) o.hinge=s.door_hinge_bit?'right':'left';
  if('open_bit' in s) o.open=!!s.open_bit;
  if('pillar_axis' in s) o.axis=s.pillar_axis;
  if('moisturized_amount' in s) o.moisture=s.moisturized_amount;
  if('growth' in s) o.age=n==='beetroot'?Math.min(3,Math.round(s.growth*3/7)):s.growth;   // Java beetroots have 4 stages, not 8
  if(n==='snow_layer') o.layers=Math.min(8,(+s.height||0)+1);
  if(/_leaves$/.test(n)) o.persistent=true;   // leaves placed by commands would otherwise decay away from logs
  const ks=Object.keys(o); return javaName(n)+(ks.length?'['+ks.map(k=>k+'='+o[k]).join(',')+']':'');
}
const LATE=/door|torch|lantern|carpet|rail|button|pressure_plate|sapling|flower|poppy|dandelion|cornflower|bluet|tulip|daisy|short_grass|fern|bush|wheat|carrots|potatoes|beetroot|snow_layer|lightning_rod/;
// split a /fill box so no command is more than 32,768 blocks
function splitBox(b){ const out=[], max=32768; const w=b.x1-b.x0+1, d=b.z1-b.z0+1, h=b.y1-b.y0+1; if(w*d*h<=max) return [b];
  const layers=Math.max(1,Math.floor(max/(w*d))); if(layers>=1&&w*d<=max){ for(let y=b.y0;y<=b.y1;y+=layers) out.push(Object.assign({},b,{y0:y,y1:Math.min(b.y1,y+layers-1)})); return out; }
  const rows=Math.max(1,Math.floor(max/w)); for(let y=b.y0;y<=b.y1;y++) for(let z=b.z0;z<=b.z1;z+=rows) out.push(Object.assign({},b,{y0:y,y1:y,z0:z,z1:Math.min(b.z1,z+rows-1)})); return out; }
// Commands in parts of up to 64 by 64 columns; each part runs while you stand in it.
function commands(L,origin,o){
  o=o||{}; const part=o.part||64, out=[], ox=origin[0], oy=origin[1], oz=origin[2];
  for(let pz=0;pz<L.SZ;pz+=part) for(let px=0;px<L.SX;px+=part){
    const x1=Math.min(L.SX-1,px+part-1), z1=Math.min(L.SZ-1,pz+part-1), cmds=[];
    if(o.clear){ const yb=(o.clearFrom||0); const top=Math.max(L.SY+4,o.clearTo||0); for(const b of splitBox({x0:px,y0:yb,z0:pz,x1,y1:top,z1})) cmds.push('/fill '+(ox+b.x0)+' '+(oy+b.y0)+' '+(oz+b.z0)+' '+(ox+b.x1)+' '+(oy+b.y1)+' '+(oz+b.z1)+' air'); }
    const bx=cuboids(L,px,pz,x1,z1); const early=[], late=[];
    for(const b of bx){ const e=L.palette[b.id]; (LATE.test(e.name)?late:early).push(b); }
    for(const b of early.concat(late)) for(const s of splitBox(b)){ const spec=(o.java?javaSpec:blockSpec)(L.palette[b.id]);
      cmds.push(s.x0===s.x1&&s.y0===s.y1&&s.z0===s.z1?'/setblock '+(ox+s.x0)+' '+(oy+s.y0)+' '+(oz+s.z0)+' '+spec:'/fill '+(ox+s.x0)+' '+(oy+s.y0)+' '+(oz+s.z0)+' '+(ox+s.x1)+' '+(oy+s.y1)+' '+(oz+s.z1)+' '+spec); }
    if(cmds.length) out.push({x0:ox+px,z0:oz+pz,x1:ox+x1,z1:oz+z1,center:[ox+Math.floor((px+x1)/2),oz+Math.floor((pz+z1)/2)],cmds});
  }
  return out;
}
function materials(L){ const n=new Array(L.palette.length).fill(0); for(let i=0;i<L.data.length;i++) n[L.data[i]]++; const m=new Map();
  L.palette.forEach((e,i)=>{ if(!i||!n[i]) return; let k=e.name.replace(/^minecraft:/,''); if(/_door$/.test(k)&&e.states&&e.states.upper_block_bit) return; if(k==='water'||k==='lava') k=k+' (bucket)'; m.set(k,(m.get(k)||0)+n[i]); });
  return [...m].sort((a,b)=>b[1]-a[1]); }

/* ---------- moving a layout between pages ---------- */
function b64(u8){ let s=''; for(let i=0;i<u8.length;i+=0x8000) s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000)); return (typeof btoa!=='undefined'?btoa(s):Buffer.from(s,'binary').toString('base64')); }
function unb64(s){ const t=typeof atob!=='undefined'?atob(s):Buffer.from(s,'base64').toString('binary'); const u=new Uint8Array(t.length); for(let i=0;i<t.length;i++) u[i]=t.charCodeAt(i); return u; }
function pack(L,meta){ // run-length + varints
  const bytes=[]; const vi=v=>{ while(v>=128){ bytes.push((v&127)|128); v=Math.floor(v/128); } bytes.push(v); };
  for(let i=0;i<L.data.length;){ const v=L.data[i]; let n=1; while(i+n<L.data.length&&L.data[i+n]===v) n++; vi(v); vi(n); i+=n; }
  return Object.assign({v:1,SX:L.SX,SY:L.SY,SZ:L.SZ,palette:L.palette.map(e=>[e.name,e.states||{}]),data:b64(new Uint8Array(bytes))},meta||{}); }
function unpack(o){ const L=makeLayout(o.SX,o.SY,o.SZ); L.palette=[]; L.key=new Map(); for(const [n,s] of o.palette) L.id(n,s); const b=unb64(o.data); let p=0, i=0;
  const vi=()=>{ let v=0, m=1, x; do{ x=b[p++]; v+=(x&127)*m; m*=128; }while(x>=128); return v; };
  while(p<b.length&&i<L.data.length){ const v=vi(), n=vi(); L.data.fill(v,i,i+n); i+=n; } return L; }
function rotate(L,turns){ // quarter turns clockwise seen from above
  turns=((turns%4)+4)%4; if(!turns) return L; let A=L;
  for(let t=0;t<turns;t++){ const B=makeLayout(A.SZ,A.SY,A.SX); B.palette=[]; B.key=new Map();
    const map=A.palette.map(e=>B.id(e.name,turnStates(e.states)));
    for(let y=0;y<A.SY;y++) for(let z=0;z<A.SZ;z++) for(let x=0;x<A.SX;x++){ const v=A.data[(y*A.SZ+z)*A.SX+x]; if(v) B.data[(y*B.SZ+x)*B.SX+(A.SZ-1-z)]=map[v]; }
    A=B; }
  return A; }
function turnStates(s){ if(!s) return s; const o=Object.assign({},s);
  if('weirdo_direction' in o) o.weirdo_direction={0:2,2:1,1:3,3:0}[o.weirdo_direction];
  if('direction' in o) o.direction=(o.direction+1)%4;
  const CD='minecraft:cardinal_direction'; if(CD in o) o[CD]={north:'east',east:'south',south:'west',west:'north'}[o[CD]]||o[CD];
  if(o.pillar_axis==='x') o.pillar_axis='z'; else if(o.pillar_axis==='z') o.pillar_axis='x';
  return o; }

return {city,maze,commands,cuboids,materials,pack,unpack,rotate,blockSpec,javaSpec,javaName,THEMES,MAZE_THEMES,TYPES,PLAN,CITY_DEFAULTS,MAZE_DEFAULTS,seedOf,makeLayout};
})();
if(typeof module!=='undefined') module.exports=LGEN;
