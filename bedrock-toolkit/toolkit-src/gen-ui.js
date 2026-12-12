/* ===== Build: city and maze generator =====
   Uses LGEN (layoutgen.js) for the layout, BTX (blocktex.js) for textures and V3D (voxel3d.js) for 3D.
   The plan is drawn to an off-screen canvas once per change, then panned and zoomed. */
(()=>{
const GEN_COLORS={0:'transparent',1:'#6F7378',2:'#B9BCB5',3:'#7B4FD9',4:'#E08A2E',5:'#2E6FC0',6:'#4B3FA8',7:'#4C951E',8:'#C9B98F',9:'#A3C93A',10:'#C33A2C',11:'#B5327B',12:'#4A4A4A',13:'#8C6B48'};
const GEN_NAMES={1:'Road',2:'Sidewalk',3:'House',4:'Shop',5:'Apartments',6:'Tower',7:'Park',8:'Plaza',9:'Farm',10:'Market',11:'Landmark',12:'City wall',13:'Courtyard'};
const MAX_CELLS=48e6; // blocks the browser holds for one layout
const randSeed=()=>{ const w=['oak','birch','maple','river','stone','ember','frost','moss','amber','cedar','harbor','summit','willow','copper','lantern'];
  return w[Math.floor(Math.random()*w.length)]+'-'+(100+Math.floor(Math.random()*900)); };
const saved=store('bt.gen')||{};
const GEN={kind:saved.kind==='maze'?'maze':'city',view:['plan','zones','3d'].includes(saved.view)?saved.view:'plan',
  city:Object.assign({},LGEN.CITY_DEFAULTS,saved.city||{}),maze:Object.assign({},LGEN.MAZE_DEFAULTS,saved.maze||{}),
  ox:Number.isFinite(saved.ox)?saved.ox:0,oy:Number.isFinite(saved.oy)?saved.oy:64,oz:Number.isFinite(saved.oz)?saved.oz:0,clear:saved.clear!==false};
GEN.city.mix=Object.assign({},LGEN.CITY_DEFAULTS.mix,(saved.city||{}).mix||{});
if(!GEN.city.seed) GEN.city.seed=randSeed(); if(!GEN.maze.seed) GEN.maze.seed=randSeed();
const P=()=>GEN[GEN.kind];
function saveGen(){ store('bt.gen',{kind:GEN.kind,view:GEN.view,city:GEN.city,maze:GEN.maze,ox:GEN.ox,oy:GEN.oy,oz:GEN.oz,clear:GEN.clear}); }
const stStr=s=>Object.keys(s||{}).sort().map(k=>k+'='+(s[k]===true?'1':s[k]===false?'0':s[k])).join(',');

/* ---------- form ---------- */
$('#gTheme').innerHTML=Object.entries(LGEN.THEMES).map(([k,t])=>'<option value="'+k+'">'+esc(t.label)+'</option>').join('');
$('#gMTheme').innerHTML=Object.entries(LGEN.MAZE_THEMES).map(([k,t])=>'<option value="'+k+'">'+esc(t.label)+'</option>').join('');
const MIX_COL={house:3,shop:4,apartment:5,tower:6,park:7,plaza:8,farm:9,market:10};
$('#gMix').innerHTML=Object.entries(LGEN.TYPES).map(([k,label])=>'<label><span><i style="background:'+GEN_COLORS[MIX_COL[k]]+'"></i>'+esc(label)+'</span><b id="gMixV_'+k+'"></b><input type="range" min="0" max="10" step="1" data-gmix="'+k+'" aria-label="How many '+esc(label.toLowerCase())+'"></label>').join('');
function fillForm(){
  segPick('gKind','gk',GEN.kind); $('#gCity').hidden=GEN.kind!=='city'; $('#gMaze').hidden=GEN.kind!=='maze';
  $('#gSeed').value=P().seed;
  $$('[data-gc]').forEach(el=>{ const v=GEN.city[el.dataset.gc]; if(el.type==='checkbox') el.checked=!!v; else el.value=v; });
  $$('[data-gm]').forEach(el=>{ const v=GEN.maze[el.dataset.gm]; if(el.type==='checkbox') el.checked=!!v; else el.value=v; });
  $$('[data-gmix]').forEach(el=>{ el.value=GEN.city.mix[el.dataset.gmix]; $('#gMixV_'+el.dataset.gmix).textContent=el.value; });
  $('#gLoopsF').hidden=GEN.city.style!=='organic';
  $('#gDownLabel').textContent='Downtown: taller buildings toward the middle ('+GEN.city.downtown+'%)';
  $('#gOx').value=GEN.ox; $('#gOy').value=GEN.oy; $('#gOz').value=GEN.oz; $('#gClear').checked=GEN.clear;
}
function readField(el){ if(el.type==='checkbox') return el.checked; if(el.type==='number'||el.type==='range'){ const n=parseInt(el.value,10); return Number.isFinite(n)?n:null; } return el.value; }
let genTimer=0;
function later(ms){ clearTimeout(genTimer); genTimer=setTimeout(generate,ms===undefined?160:ms); }
$('#genPane').addEventListener('input',e=>{
  const el=e.target;
  if(el.dataset.gc){ const v=readField(el); if(v===null) return; GEN.city[el.dataset.gc]=v; if(el.dataset.gc==='downtown') $('#gDownLabel').textContent='Downtown: taller buildings toward the middle ('+v+'%)'; if(el.dataset.gc==='style') $('#gLoopsF').hidden=v!=='organic'; later(); }
  else if(el.dataset.gm){ const v=readField(el); if(v===null) return; GEN.maze[el.dataset.gm]=v; later(); }
  else if(el.dataset.gmix){ GEN.city.mix[el.dataset.gmix]=+el.value; $('#gMixV_'+el.dataset.gmix).textContent=el.value; later(); }
  else if(el.id==='gSeed'){ P().seed=el.value; later(250); }
  else if(el.id==='gCut'){ setCut(+el.value); }
  else if(el.id==='gOx'||el.id==='gOy'||el.id==='gOz'){ const n=parseInt(el.value,10); if(Number.isFinite(n)){ GEN[el.id.slice(1).toLowerCase()]=n; saveGen(); cmdsDirty=true; renderCmds(); drawPlan(); } }
  else if(el.id==='gClear'){ GEN.clear=el.checked; saveGen(); cmdsDirty=true; renderCmds(); }
});
$('#gKind').addEventListener('click',e=>{ const b=e.target.closest('[data-gk]'); if(!b||b.dataset.gk===GEN.kind) return; GEN.kind=b.dataset.gk; fillForm(); generate(); });
$('#gReroll').addEventListener('click',()=>{ P().seed=randSeed(); $('#gSeed').value=P().seed; generate(); });
$('#gDefaults').addEventListener('click',()=>{ const seed=P().seed; if(GEN.kind==='city'){ GEN.city=Object.assign({},LGEN.CITY_DEFAULTS,{seed}); GEN.city.mix=Object.assign({},LGEN.CITY_DEFAULTS.mix); } else GEN.maze=Object.assign({},LGEN.MAZE_DEFAULTS,{seed}); fillForm(); generate(); });

/* ---------- generate ---------- */
let cur=null, descs=[], cutY=0, cmdsDirty=true, cmdParts=[], partSel=0, cmdAll=false, planImg=null, planH=null;
function generate(){
  clearTimeout(genTimer);
  const t0=performance.now(); let res, warn='';
  try{
    if(GEN.kind==='city'){ const p=Object.assign({},GEN.city,{mix:Object.assign({},GEN.city.mix)});
      p.width=Math.max(24,Math.min(512,p.width|0)); p.length=Math.max(24,Math.min(512,p.length|0)); p.maxFloors=Math.max(p.minFloors|0,p.maxFloors|0);
      const fh=Math.max(3,Math.min(8,p.floorH|0)), room=Math.floor(MAX_CELLS/(p.width*p.length))-30-(p.foundation|0);
      const fit=Math.max(1,Math.floor(room/fh)); if(p.maxFloors>fit){ p.maxFloors=fit; p.minFloors=Math.min(p.minFloors,fit); warn='Most floors was lowered to '+fit+' so a city this wide fits in memory.'; }
      if(p.lotMax<p.lotMin+1) p.lotMax=p.lotMin+1;
      res=LGEN.city(p); }
    else res=LGEN.maze(GEN.maze);
  }catch(err){ $('#gMsg').textContent=err.message||String(err); $('#gStats').innerHTML=''; return; }
  cur=res; cur.ms=Math.round(performance.now()-t0); cur.warn=warn;
  const L=cur.layout; descs=L.palette.map(e=>BTX.block(e.name,stStr(e.states)));
  cutY=L.SY-1; const cut=$('#gCut'); cut.max=String(L.SY-1); cut.value=String(cutY);
  cmdsDirty=true; partSel=0; cmdAll=false; saveGen();
  renderStats(); renderGenMats(); buildPlan(); fitPlan(); drawPlan(); renderLegend(); renderCmds(); renderNotes();
  if(GEN.view==='3d') load3d(false);
  $('#gMsg').textContent=warn; $('#gRead').textContent='Point at the layout to see what\'s there.'+(cur.kind==='maze'?' The way through is '+fmt(cur.stats.solution)+' cells long.':'');
}
function blockCount(L){ let n=0; for(let i=0;i<L.data.length;i++) if(L.data[i]) n++; return n; }
function renderStats(){
  const L=cur.layout, n=blockCount(L); cur.blocks=n;
  const box=(k,v)=>'<div><span>'+k+'</span><b>'+v+'</b></div>';
  let extra;
  if(cur.kind==='city'){ const bld=cur.lots.filter(l=>/house|shop|apartment|tower|landmark/.test(l.type)).length; extra=box('Buildings',fmt(bld)); }
  else extra=box('Dead ends',fmt(cur.stats.deadEnds));
  $('#gStats').innerHTML=box('Size',L.SX+' × '+L.SZ)+box('Height',L.SY+' layers')+box('Blocks',fmt(n))+extra;
}
function renderLegend(){
  if(!cur) return;
  if(cur.kind==='maze'){ $('#gLegend').innerHTML='<span><i style="background:#E8E2C8"></i>Path</span><span><i style="background:#3F6B2A"></i>Wall</span><span><i style="background:#E0A82E"></i>Way through</span><span><i style="background:#2E6FC0"></i>Start</span><span><i style="background:#C33A2C"></i>Goal</span>'; return; }
  const n={}; for(let i=0;i<cur.plan.length;i++) n[cur.plan[i]]=(n[cur.plan[i]]||0)+1;
  const c=cur.counts; $('#gLegend').innerHTML=Object.keys(GEN_NAMES).filter(k=>n[k]).map(k=>{ const t=Object.keys(LGEN.PLAN).find(q=>LGEN.PLAN[q]===+k); return '<span><i style="background:'+GEN_COLORS[k]+'"></i>'+GEN_NAMES[k]+(c[t]?' ('+c[t]+')':'')+'</span>'; }).join('');
}
function renderNotes(){
  const notes=(cur.notes||[]).slice();
  notes.push('Untested in-game: the layouts, block states and commands are checked here but haven\'t been built in a real world yet.');
  notes.push('Bedrock only changes blocks in loaded chunks, so the commands come in parts of up to 64 by 64 blocks. Stand in each part before you run it.');
  if(cur.kind==='city') notes.push('Lots of blocks: a city this size is about '+fmt(Math.ceil(cur.blocks/1728))+' shulker boxes of materials if you build it in survival.');
  $('#gNotes').innerHTML=notes.map(t=>'<li'+(/^Untested/.test(t)?' class="warn"':'')+'>'+esc(t)+'</li>').join('');
}

/* ---------- materials ---------- */
function renderGenMats(){
  const m=LGEN.materials(cur.layout); cur.mats=m;
  $('#gMats').innerHTML=m.map(([k,v])=>'<li><span>'+esc(pretty(k))+'</span><b>'+fmt(v)+(v>=64?' <small>('+stackTxt(v,64)+')</small>':'')+'</b></li>').join('');
}
$('#gToMats').addEventListener('click',()=>{
  if(!cur) return; let n=0;
  for(const [k,v] of cur.mats){ const id=k.replace(' (bucket)',''); if(id==='water'||id==='lava') continue; const ex=matLines.find(l=>l[0]===id); if(ex) ex[1]+=v; else matLines.push([id,v]); n++; }
  renderMats(); // the toolkit's Raw materials list
  $('#gMsg').textContent='Added '+n+' kinds of block to Raw materials below.';
});

/* ---------- plan (2D) ---------- */
const pc=$('#gPlan'); let view={k:4,x:0,z:0}, pdrag=null; const ptrs=new Map();
function topOf(L,x,z,cut){ const A=L.SX*L.SZ, i0=z*L.SX+x; for(let y=Math.min(cut,L.SY-1);y>=0;y--){ const v=L.data[y*A+i0]; if(v&&descs[v].shape!=='none') return y; } return -1; }
function texOf(d){ if(!d||d.shape==='none') return null; return d.axis&&d.axis!=='y'?(d.side||d.top):(d.top||d.side); }
const SMALL={cross:1,small:1,post:1,pane:1,door:1,flat:1};
function buildPlan(){
  const L=cur.layout, SX=L.SX, SZ=L.SZ, A=SX*SZ, ppb=Math.max(2,Math.min(16,Math.floor(2048/Math.max(SX,SZ))));
  const cv=planImg&&planImg.width===SX*ppb&&planImg.height===SZ*ppb?planImg:document.createElement('canvas'); cv.width=SX*ppb; cv.height=SZ*ppb;
  const g=cv.getContext('2d'); g.imageSmoothingEnabled=ppb<16; g.clearRect(0,0,cv.width,cv.height);
  const H=new Int16Array(A).fill(-1), mode=GEN.view==='zones'?'zones':'blocks';
  for(let z=0;z<SZ;z++) for(let x=0;x<SX;x++) H[z*SX+x]=topOf(L,x,z,cutY);
  let lo=1e9, hi=-1e9; for(const h of H) if(h>=0){ lo=Math.min(lo,h); hi=Math.max(hi,h); }
  if(mode==='zones'){
    for(let z=0;z<SZ;z++) for(let x=0;x<SX;x++){ const i=z*SX+x; let col;
      if(cur.kind==='maze') col=cur.plan[i]?'#E8E2C8':'#3F6B2A'; else col=GEN_COLORS[cur.plan[i]]||'#8C6B48';
      if(col==='transparent') col='#9DB07A'; g.fillStyle=col; g.fillRect(x*ppb,z*ppb,ppb,ppb); }
    if(cur.kind==='maze'){ const s=cur.stats, U=s.unit, w=s.ww, pw=s.pw; g.fillStyle='#E0A82E';
      cur.solution.forEach(([i,j],k)=>{ const x=w+i*U, z=w+j*U; g.fillRect(x*ppb,z*ppb,pw*ppb,pw*ppb); const nx=cur.solution[k+1]; if(nx){ const dx=nx[0]-i, dz=nx[1]-j; g.fillRect((x+(dx>0?pw:dx<0?-w:0))*ppb,(z+(dz>0?pw:dz<0?-w:0))*ppb,(dx?w:pw)*ppb,(dz?w:pw)*ppb); } });
      const st=cur.solution[0], en=cur.solution[cur.solution.length-1];
      g.fillStyle='#2E6FC0'; g.fillRect((w+st[0]*U)*ppb,(w+st[1]*U)*ppb,pw*ppb,pw*ppb); g.fillStyle='#C33A2C'; g.fillRect((w+en[0]*U)*ppb,(w+en[1]*U)*ppb,pw*ppb,pw*ppb); }
  } else {
    const A2=A;
    for(let z=0;z<SZ;z++) for(let x=0;x<SX;x++){ const i=z*SX+x, h=H[i]; if(h<0) continue;
      const v=L.data[h*A2+i], d=descs[v], t=texOf(d);
      const opaque=d.shape==='cube'&&!d.render&&!d.boxes;
      if(!opaque){ // what's under see-through or small blocks
        for(let y=h-1;y>=0;y--){ const u=L.data[y*A2+i]; if(u&&descs[u].shape!=='none'){ const tu=texOf(descs[u]); if(tu) g.drawImage(BTX.canvas(tu),x*ppb,z*ppb,ppb,ppb); break; } } }
      if(!t) continue;
      if(SMALL[d.shape]&&d.shape!=='flat'){ const s=Math.max(1,Math.round(ppb*(d.shape==='pane'||d.shape==='post'?.45:.7))), o=(ppb-s)/2; g.drawImage(BTX.canvas(t),x*ppb+o,z*ppb+o,s,s); }
      else g.drawImage(BTX.canvas(t),x*ppb,z*ppb,ppb,ppb);
    }
    // depth and shadows: lower is darker, taller neighbours to the north-west cast a shadow
    for(let z=0;z<SZ;z++) for(let x=0;x<SX;x++){ const i=z*SX+x, h=H[i]; if(h<0) continue;
      let a=hi>lo?.16*(1-(h-lo)/(hi-lo)):0;
      for(let k=1;k<=4;k++){ const X=x-k, Z=z-k; if(X<0||Z<0) break; if(H[Z*SX+X]>h+k*1.2){ a+=.2; break; } }
      // a light edge on the sunny side of anything that stands up
      if(x>0&&z>0&&H[i-1]<h-1&&H[i-SX]<h-1&&ppb>=4){ g.fillStyle='rgba(255,255,255,.18)'; g.fillRect(x*ppb,z*ppb,ppb,Math.max(1,ppb/8)); g.fillRect(x*ppb,z*ppb,Math.max(1,ppb/8),ppb); }
      if(a>.01){ g.fillStyle='rgba(0,0,0,'+Math.min(.55,a).toFixed(3)+')'; g.fillRect(x*ppb,z*ppb,ppb,ppb); } }
  }
  planImg=cv; planImg.ppb=ppb; planH=H;
}
function fitPlan(){ if(!cur) return; const W=pc.clientWidth||600, Hh=pc.clientHeight||W, L=cur.layout; view.k=Math.min((W-16)/L.SX,(Hh-16)/L.SZ); view.x=L.SX/2-W/2/view.k; view.z=L.SZ/2-Hh/2/view.k; }
function drawPlan(){
  if(!cur||pc.hidden) return;
  const dpr=window.devicePixelRatio||1, W=pc.clientWidth, Hh=pc.clientHeight; if(!W) return;
  if(pc.width!==Math.round(W*dpr)||pc.height!==Math.round(Hh*dpr)){ pc.width=Math.round(W*dpr); pc.height=Math.round(Hh*dpr); }
  const g=pc.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0); g.fillStyle=cssVar('--map-bg'); g.fillRect(0,0,W,Hh);
  const L=cur.layout, k=view.k, sx=x=>(x-view.x)*k, sz=z=>(z-view.z)*k;
  g.imageSmoothingEnabled=k<planImg.ppb; g.drawImage(planImg,sx(0),sz(0),L.SX*k,L.SZ*k);
  // block grid when zoomed in, chunk lines (lined up with the real world corner) always
  g.lineWidth=1;
  if(k>=9){ g.strokeStyle='rgba(0,0,0,.12)'; g.beginPath(); const x0=Math.max(0,Math.floor(view.x)), x1=Math.min(L.SX,Math.ceil(view.x+W/k)), z0=Math.max(0,Math.floor(view.z)), z1=Math.min(L.SZ,Math.ceil(view.z+Hh/k));
    for(let x=x0;x<=x1;x++){ const X=Math.round(sx(x))+.5; g.moveTo(X,sz(z0)); g.lineTo(X,sz(z1)); } for(let z=z0;z<=z1;z++){ const Z=Math.round(sz(z))+.5; g.moveTo(sx(x0),Z); g.lineTo(sx(x1),Z); } g.stroke(); }
  g.strokeStyle='rgba(106,63,200,.55)'; g.setLineDash([5,4]); g.beginPath();
  for(let x=((16-((GEN.ox%16)+16)%16)%16);x<=L.SX;x+=16){ const X=Math.round(sx(x))+.5; g.moveTo(X,sz(0)); g.lineTo(X,sz(L.SZ)); }
  for(let z=((16-((GEN.oz%16)+16)%16)%16);z<=L.SZ;z+=16){ const Z=Math.round(sz(z))+.5; g.moveTo(sx(0),Z); g.lineTo(sx(L.SX),Z); }
  g.stroke(); g.setLineDash([]);
  g.strokeStyle=cssVar('--ink'); g.globalAlpha=.6; g.strokeRect(Math.round(sx(0))+.5,Math.round(sz(0))+.5,Math.round(L.SX*k),Math.round(L.SZ*k)); g.globalAlpha=1;
  // compass
  g.fillStyle=cssVar('--ink'); g.font='600 12px '+cssVar('--f-body'); g.fillText('N ↑',W-34,18);
  if(hoverCell){ const [x,z]=hoverCell; g.strokeStyle='#fff'; g.lineWidth=2; g.strokeRect(sx(x),sz(z),k,k); g.strokeStyle='#000'; g.lineWidth=1; g.strokeRect(sx(x)-1,sz(z)-1,k+2,k+2); }
}
let hoverCell=null;
function cellAt(e){ const r=pc.getBoundingClientRect(); return [Math.floor(view.x+(e.clientX-r.left)/view.k),Math.floor(view.z+(e.clientY-r.top)/view.k)]; }
function readCell(x,y,z,id){
  const L=cur.layout; if(x<0||z<0||x>=L.SX||z>=L.SZ){ $('#gRead').textContent='Outside the layout.'; return; }
  const i=z*L.SX+x; if(y===undefined) y=planH?planH[i]:topOf(L,x,z,cutY); const v=id!==undefined?id:(y>=0?L.data[(y*L.SZ+z)*L.SX+x]:0), e=L.palette[v];
  const lot=cur.kind==='city'?GEN_NAMES[cur.plan[i]]:(cur.plan[i]?'Path':'Wall');
  $('#gRead').textContent='x '+x+', z '+z+' from the corner · world X '+(GEN.ox+x)+', Z '+(GEN.oz+z)+(y>=0?' · '+pretty(e.name.replace('minecraft:',''))+' on layer '+(y+1)+' (Y '+(GEN.oy-cur.ground+y)+')':'')+(lot?' · '+lot:'');
}
pc.addEventListener('pointerdown',e=>{ pc.setPointerCapture(e.pointerId); ptrs.set(e.pointerId,[e.clientX,e.clientY]); pdrag={x:e.clientX,y:e.clientY}; pc.classList.add('grabbing'); });
pc.addEventListener('pointermove',e=>{
  if(!cur) return; const prev=ptrs.get(e.pointerId);
  if(ptrs.size===2&&prev){ const [a,b]=[...ptrs.values()], d0=Math.hypot(a[0]-b[0],a[1]-b[1]); ptrs.set(e.pointerId,[e.clientX,e.clientY]); const [c,d]=[...ptrs.values()], d1=Math.hypot(c[0]-d[0],c[1]-d[1]);
    const r=pc.getBoundingClientRect(); if(d0>0&&d1>0) zoomAt((c[0]+d[0])/2-r.left,(c[1]+d[1])/2-r.top,d1/d0); return; }
  if(prev) ptrs.set(e.pointerId,[e.clientX,e.clientY]);
  if(pdrag){ view.x-=(e.clientX-pdrag.x)/view.k; view.z-=(e.clientY-pdrag.y)/view.k; pdrag={x:e.clientX,y:e.clientY}; drawPlan(); return; }
  const [x,z]=cellAt(e); hoverCell=[x,z]; readCell(x,undefined,z); drawPlan(); });
const pend=e=>{ ptrs.delete(e.pointerId); if(!ptrs.size){ pdrag=null; pc.classList.remove('grabbing'); } };
pc.addEventListener('pointerup',pend); pc.addEventListener('pointercancel',pend);
pc.addEventListener('pointerleave',()=>{ hoverCell=null; drawPlan(); });
function zoomAt(px,py,f){ const k2=Math.max(.25,Math.min(64,view.k*f)); view.x+=px/view.k-px/k2; view.z+=py/view.k-py/k2; view.k=k2; drawPlan(); }
pc.addEventListener('wheel',e=>{ e.preventDefault(); const r=pc.getBoundingClientRect(); zoomAt(e.clientX-r.left,e.clientY-r.top,Math.exp(-e.deltaY*.0015)); },{passive:false});
pc.addEventListener('keydown',e=>{ const s=(e.shiftKey?64:16)/view.k*4;
  if(e.key==='ArrowLeft') view.x-=s; else if(e.key==='ArrowRight') view.x+=s; else if(e.key==='ArrowUp') view.z-=s; else if(e.key==='ArrowDown') view.z+=s;
  else if(e.key==='+'||e.key==='=') zoomAt(pc.clientWidth/2,pc.clientHeight/2,1.25); else if(e.key==='-') zoomAt(pc.clientWidth/2,pc.clientHeight/2,.8); else if(e.key==='0') fitPlan(); else return;
  e.preventDefault(); drawPlan(); });
pc.addEventListener('dblclick',()=>{ fitPlan(); drawPlan(); });
new ResizeObserver(()=>{ if(cur&&planImg){ drawPlan(); } }).observe(pc);
let cutRaf=0;
function setCut(y){ cutY=y; const L=cur.layout; $('#gCutLabel').textContent=y>=L.SY-1?'Show layers up to: all '+L.SY:'Show layers up to '+(y+1)+' of '+L.SY;
  if(GEN.view==='3d'){ if(V) V.setCut(y>=L.SY-1?null:y); return; }
  if(cutRaf) return; cutRaf=requestAnimationFrame(()=>{ cutRaf=0; buildPlan(); drawPlan(); }); }

/* ---------- 3D ---------- */
let V=null, v3Key='';
function load3d(keep){
  const cv=$('#g3d'); if(!V){ try{ V=V3D.create(cv,{onHover:e=>{ const p=V.pick(e.clientX,e.clientY); if(p) readCell(p.x,p.y,p.z,p.id); }}); }catch(err){ V=null; }
    if(!V){ $('#gRead').textContent='3D needs WebGL, which this browser has turned off. The plan view still works.'; return; } }
  const L=cur.layout, key=L.SX+'x'+L.SY+'x'+L.SZ;
  V.load({data:L.data,SX:L.SX,SY:L.SY,SZ:L.SZ,palette:L.palette.map(e=>({name:e.name,states:stStr(e.states)})),origin:[GEN.ox,GEN.oy-cur.ground,GEN.oz],keepCamera:keep&&key===v3Key,focusY:cur.ground+4});
  if(!(keep&&key===v3Key)) V.focus(L.SX/2,cur.ground+2,L.SZ/2,Math.max(L.SX,L.SZ)*1.45+12);
  v3Key=key; V.setCut(cutY>=L.SY-1?null:cutY);
}
$('#g3dBtns').addEventListener('click',e=>{ const b=e.target.closest('[data-g3]'); if(b&&V) V.view(b.dataset.g3); });
$('#gView').addEventListener('click',e=>{ const b=e.target.closest('[data-gv]'); if(!b) return; setView(b.dataset.gv); });
function setView(v){ GEN.view=v; saveGen(); segPick('gView','gv',v); const is3=v==='3d'; pc.hidden=is3; $('#g3d').hidden=!is3; $('#g3dBtns').hidden=!is3;
  if(!cur) return; if(is3) load3d(true); else { buildPlan(); drawPlan(); } }

/* ---------- commands and behavior pack ---------- */
function ensureCmds(){ if(!cmdsDirty) return; const L=cur.layout; cmdParts=LGEN.commands(L,[GEN.ox,GEN.oy-cur.ground,GEN.oz],{part:64,clear:GEN.clear,clearFrom:cur.ground+1,clearTo:L.SY+8}); cmdsDirty=false; if(partSel>=cmdParts.length) partSel=0; }
function renderCmds(){
  if(!cur||!$('#gCmdBox').open){ return; }
  ensureCmds(); const total=cmdParts.reduce((a,p)=>a+p.cmds.length,0), L=cur.layout;
  $('#gCmdInfo').textContent=fmt(total)+' commands in '+cmdParts.length+' part'+(cmdParts.length===1?'':'s')+'. The ground layer goes at Y '+GEN.oy+' and the top reaches Y '+(GEN.oy-cur.ground+L.SY-1)+'. Chat runs one command at a time, so use the behavior pack: it runs a whole part with one /function command.';
  $('#gPart').innerHTML=cmdParts.map((p,i)=>'<option value="'+i+'">Part '+(i+1)+': X '+p.x0+' to '+p.x1+', Z '+p.z0+' to '+p.z1+' ('+fmt(p.cmds.length)+' commands)</option>').join('');
  $('#gPart').value=String(partSel);
  const p=cmdParts[partSel]; if(!p){ $('#gCmdList').innerHTML=''; $('#gTp').textContent=''; return; }
  $('#gTp').textContent='/tp @s '+p.center[0]+' '+(GEN.oy-cur.ground+L.SY+2)+' '+p.center[1];
  listWithMore('#gCmdList',p.cmds,'gcmd',cmdAll,'gCmdMore');
}
$('#gCmdBox').addEventListener('toggle',renderCmds);
$('#gPart').addEventListener('change',e=>{ partSel=+e.target.value; cmdAll=false; renderCmds(); });
$('#gCmdList').addEventListener('click',e=>{ const b=e.target.closest('[data-gcmd]'); if(b){ copyText(cmdParts[partSel].cmds[+b.dataset.gcmd],b); return; } if(e.target.id==='gCmdMore'){ cmdAll=true; renderCmds(); } });
$('#gTpCopy').addEventListener('click',e=>copyText($('#gTp').textContent,e.currentTarget));
$('#gPack').addEventListener('click',()=>{
  if(!cur) return; ensureCmds();
  const slug=((cur.kind==='city'?'city_':'maze_')+String(P().seed)).toLowerCase().replace(/[^a-z0-9_]+/g,'_').replace(/^_|_$/g,'').slice(0,40)||'layout';
  const files=[], L=cur.layout, lines=[];
  cmdParts.forEach((p,i)=>{ const body=p.cmds.map(c=>c.replace(/^\//,''));
    for(let k=0,j=0;k<body.length;k+=9000,j++){ const nm='part_'+(i+1)+(j?'_'+String.fromCharCode(97+j):''); files.push({name:'functions/toolkit/'+slug+'/'+nm+'.mcfunction',text:body.slice(k,k+9000).join('\n')+'\n'}); lines.push('/function toolkit/'+slug+'/'+nm+'   (stand near X '+p.center[0]+', Z '+p.center[1]+')'); } });
  const manifest={format_version:2,header:{name:'Toolkit: '+cur.name,description:'Made with Bedrock Toolkit. Seed '+P().seed+'. Run /function toolkit/'+slug+'/part_1 and so on.',uuid:uuid(),version:[1,0,0],min_engine_version:[1,21,40]},modules:[{type:'data',uuid:uuid(),version:[1,0,0]}]};
  files.unshift({name:'manifest.json',text:JSON.stringify(manifest,null,2)});
  const blob=zipStore(files), a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='toolkit-'+slug+'.mcpack'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  $('#gPackMsg').innerHTML='Open the downloaded file to import it into Minecraft, then turn the pack on under Behavior Packs in your world\'s settings (this turns off achievements for that world). Go to each part with its /tp and run:<br><code class="mini">'+lines.map(esc).join('<br>')+'</code>';
});

/* ---------- hand-off to the World Viewer ---------- */
function packedLayout(){ const L=cur.layout; return LGEN.pack(L,{type:'bedrock-toolkit-layout',name:cur.name+' · '+P().seed,kind:cur.kind,seed:P().seed,ground:cur.ground,params:P(),created:Date.now()}); }
$('#gSave').addEventListener('click',()=>{
  if(!cur) return; const o=packedLayout(), blob=new Blob([JSON.stringify(o)],{type:'application/json'}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=(o.name.replace(/[^A-Za-z0-9 _-]+/g,'').replace(/\s+/g,'-').toLowerCase()||'layout')+'.layout.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  $('#gMsg').textContent='Saved. In the World Viewer, use Add a layout file to place it.';
});
$('#gToViewer').addEventListener('click',()=>{
  if(!cur) return; const o=packedLayout(), id='L'+Date.now().toString(36); o.id=id;
  let list; try{ list=JSON.parse(localStorage.getItem('bt.layouts')||'[]'); }catch(e){ list=[]; } if(!Array.isArray(list)) list=[];
  list.unshift(o); while(list.length>6) list.pop();
  let ok=false; for(let n=list.length;n>=1&&!ok;n--){ try{ localStorage.setItem('bt.layouts',JSON.stringify(list.slice(0,n))); ok=true; }catch(e){} }
  if(!ok){ $('#gMsg').textContent='This layout is too big to hand over directly. Use Download layout file, then open it in the World Viewer.'; return; }
  const w=window.open('World%20Viewer.html#layout='+id,'_blank');
  $('#gMsg').textContent=w?'Opened the World Viewer in a new tab. The layout is in its Layouts list.':'Open World Viewer.html from the same folder as this file. The layout is waiting in its Layouts list.';
});

/* ---------- from the zoning map ---------- */
const zeBtn=$('#zeGen');
if(zeBtn) zeBtn.addEventListener('click',()=>{
  const z=typeof selZone==='function'?selZone():null; if(!z) return;
  const w=z.x2-z.x1+1, l=z.z2-z.z1+1; GEN.ox=z.x1; GEN.oz=z.z1;
  if(GEN.kind==='city'){ GEN.city.width=Math.max(24,Math.min(512,w)); GEN.city.length=Math.max(24,Math.min(512,l)); }
  else { const m=GEN.maze, U=(m.path|0)+(m.wallW|0); m.cellsX=Math.max(2,Math.floor((w-m.wallW)/U)); m.cellsZ=Math.max(2,Math.floor((l-m.wallW)/U)); }
  fillForm(); generate(); const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches; $('#genPane').scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});
  $('#gMsg').textContent='Sized to the zone "'+z.name+'"'+(w<24||l<24?' (a city is at least 24 blocks on each side)':'')+'. Its north-west corner is set as the build spot.';
});

fillForm(); setView(GEN.view);
// build once the Build tab is first shown (it's hidden at load, so the canvas has no size yet)
let started=false; const start=()=>{ if(started||$('#panel-build').hidden) return; started=true; generate(); };
new MutationObserver(start).observe($('#panel-build'),{attributes:true,attributeFilter:['hidden']}); start();
window.btGen={generate,get cur(){ return cur; },GEN};
})();
