/* ---------- Page ---------- */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MEM={}; // used when the browser or viewer blocks saving
// Java keeps its own ticked steps, materials and options: some builds have a different Java plan.
const edKey=k=>FS_JAVA&&/^fs\.(steps|got|opts)\./.test(k)?'fs.java.'+k.slice(3):k;
function store(k,v){ k=edKey(k); try{ if(v===undefined){ const r=localStorage.getItem(k); return r?JSON.parse(r):null; } localStorage.setItem(k,JSON.stringify(v)); }catch(e){ if(v===undefined) return k in MEM?MEM[k]:null; MEM[k]=v; } }
const cssVar=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
const plural=(n,w,ws)=>n+' '+(n===1?w:(ws||w+'s'));

const ST={f:null,v:null,flow:null,groups:[],g:0,sel:null,hl:null,rot:0,opts:{}};
// Opened inside a file viewer (like the Claude app) the page has no real address: the address
// bar can't change and links to files next to it can't open.
const VIEWER=/^(about|blob|data):/.test(location.href), HASH0=location.hash.slice(1);
function setHash(id){ if(VIEWER||location.hash==='#'+id) return; try{ history.replaceState(null,'','#'+id); }catch(e){} }
const CELL=10, M=8; // plan cell size and margin for the numbers
// Block textures (blocktex.js). Off falls back to the flat colors.
const TEX={on:store('fs.tex')!==false&&typeof BTX!=='undefined',urls:new Map()};
function texKeys(id){ return typeof BTX!=='undefined'&&BTX.FARM[id]||null; }
function texURL(key){ let u=TEX.urls.get(key); if(!u){ u=BTX.dataURL(key); TEX.urls.set(key,u); } return u; }
function texDefs(ids){ return '<defs>'+[...ids].filter(texKeys).map(id=>`<pattern id="tx_${id}" width="1" height="1" patternContentUnits="objectBoundingBox"><image href="${texURL(texKeys(id)[0])}" width="1" height="1" preserveAspectRatio="none" style="image-rendering:pixelated"/></pattern>`).join('')+'</defs>'; }

/* Darken or lighten a hex color */
function shade(hex,k){ const n=parseInt(hex.slice(1),16); let r=n>>16,g=n>>8&255,b=n&255; const f=v=>Math.max(0,Math.min(255,Math.round(k<1?v*k:v+(255-v)*(k-1)))); return 'rgb('+f(r)+','+f(g)+','+f(b)+')'; }
function inkOn(hex){ const n=parseInt(hex.slice(1),16); const l=(0.299*(n>>16)+0.587*(n>>8&255)+0.114*(n&255))/255; return l>0.6?'#1C201D':'#F4F4F0'; }

/* ---------- Top-down plan ---------- */
function arrow(f,cx,cy,ink){
  if(f==='u') return `<circle cx="${cx}" cy="${cy}" r="2.6" fill="none" stroke="${ink}" stroke-width=".8"/><circle cx="${cx}" cy="${cy}" r=".9" fill="${ink}"/>`;
  if(f==='d') return `<circle cx="${cx}" cy="${cy}" r="2.6" fill="none" stroke="${ink}" stroke-width=".8"/><path d="M${cx-1.6} ${cy-1.6}L${cx+1.6} ${cy+1.6}M${cx+1.6} ${cy-1.6}L${cx-1.6} ${cy+1.6}" stroke="${ink}" stroke-width=".8"/>`;
  const a={n:0,e:90,s:180,w:270}[f];
  return `<path d="M${cx} ${cy-3.2}L${cx+2.6} ${cy+.6}H${cx+1}V${cy+3}H${cx-1}V${cy+.6}H${cx-2.6}Z" fill="${ink}" transform="rotate(${a} ${cx} ${cy})"/>`;
}
function glyph(c,px,py,flowDir){
  const B=BLOCKS[c.id], col=B.c, ink=inkOn(col), cx=px+5, cy=py+5;
  const r=(fill,extra)=>`<rect x="${px+.3}" y="${py+.3}" width="9.4" height="9.4" fill="${TEX.on&&fill===col&&texKeys(c.id)?'url(#tx_'+c.id+')':fill}" ${extra||''}/>`;
  switch(c.id){
    case 'flow': return r(col)+(flowDir?arrow(flowDir,cx,cy,'#1F4FB8'):'');
    case 'water': return r(col)+`<path d="M${px+2} ${cy}q1.5 -1.6 3 0t3 0" fill="none" stroke="#DCE7FF" stroke-width=".9"/>`;
    case 'lava': return r(col)+`<path d="M${px+2} ${cy}q1.5 -1.6 3 0t3 0" fill="none" stroke="#FFD27A" stroke-width=".9"/>`;
    case 'glass': return r(col)+`<path d="M${px+2.5} ${py+6.5}l4 -4M${px+4.5} ${py+7.5}l3 -3" stroke="#fff" stroke-width=".7"/>`;
    case 'slab': return r(col)+`<rect x="${px+.3}" y="${cy}" width="9.4" height="4.7" fill="${shade(col,.75)}"/>`;
    case 'tslab': return r(col)+`<rect x="${px+.3}" y="${py+.3}" width="9.4" height="4.7" fill="${shade(col,.75)}"/>`;
    case 'fence': return `<rect x="${cx-1.4}" y="${cy-1.4}" width="2.8" height="2.8" fill="${col}"/><path d="M${px} ${cy}H${px+10}M${cx} ${py}V${py+10}" stroke="${col}" stroke-width=".9"/>`;
    case 'sign': { // the board sits against the wall it hangs on
      const w=OPP[c.f], hz=w==='n'||w==='s', bx=w==='w'?px+.8:w==='e'?px+6.8:px+1.5, by=w==='n'?py+.8:w==='s'?py+6.8:hz?cy-1.5:py+1.5;
      return `<rect x="${bx}" y="${by}" width="${c.f?(hz?7:2.4):7}" height="${c.f?(hz?2.4:7):3}" fill="${col}" stroke="${shade(col,.6)}" stroke-width=".4"/>`; }
    case 'dust': return `<path d="M${px+1.5} ${cy}H${px+8.5}M${cx} ${py+1.5}V${py+8.5}" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="1.4" fill="${col}"/>`;
    case 'rail': return r('#C9C3B8')+`<path d="M${px+2.5} ${py}V${py+10}M${px+7.5} ${py}V${py+10}" stroke="#6E6A64" stroke-width=".8"/><rect x="${px+2}" y="${py+2}" width="6" height="6" rx=".6" fill="#4C5056"/><rect x="${px+3.4}" y="${py+3.4}" width="3.2" height="3.2" fill="#2C2F33"/>`;
    case 'bed': return r(col)+(c.part==='head'?`<rect x="${px+1.6}" y="${py+1.6}" width="6.8" height="6.8" rx="1" fill="#F2EEE6" transform="${{n:`translate(0 -1)`,s:`translate(0 1)`,e:`translate(1 0)`,w:`translate(-1 0)`}[c.f]}"/>`:'')+arrow(c.f,cx,cy,c.part==='head'?'#8A1C1F':ink);
    case 'chest': return r(col)+`<path d="M${px+.3} ${py+4}H${px+9.7}" stroke="${shade(col,.6)}" stroke-width=".9"/><rect x="${cx-1}" y="${py+3.2}" width="2" height="2.4" fill="#E8E3D6"/>`;
    case 'job': return r(col)+`<rect x="${px+2}" y="${py+2}" width="6" height="6" fill="${shade(col,1.35)}"/><path d="M${px+2} ${cy}H${px+8}" stroke="${col}" stroke-width=".8"/>`;
    case 'farmland': return r(col)+`<path d="M${px+.3} ${py+3}H${px+9.7}M${px+.3} ${py+5.5}H${px+9.7}M${px+.3} ${py+8}H${px+9.7}" stroke="${shade(col,1.4)}" stroke-width=".6"/>`;
    case 'sand': return r(col)+`<circle cx="${px+3}" cy="${py+3}" r=".5" fill="${shade(col,.7)}"/><circle cx="${px+7}" cy="${py+5}" r=".5" fill="${shade(col,.7)}"/><circle cx="${px+4}" cy="${py+7.5}" r=".5" fill="${shade(col,.7)}"/>`;
    case 'cane': case 'stem': return r(shade(col,1.5))+`<path d="M${cx} ${py+8.5}V${py+2.5}M${cx} ${py+5.5}l-2.4 -2M${cx} ${py+4.5}l2.4 -2" stroke="${shade(col,.7)}" stroke-width="1" stroke-linecap="round"/>`;
    case 'grow': return `<rect x="${px+1}" y="${py+1}" width="8" height="8" fill="${col}" fill-opacity=".45" stroke="#6B9A3A" stroke-width=".5" stroke-dasharray="1.2 1"/>`;
    case 'fruit': return `<circle cx="${cx}" cy="${cy}" r="3.4" fill="${col}" fill-opacity=".35" stroke="#C47A12" stroke-width=".6" stroke-dasharray="1.2 1"/>`;
    case 'zombie': return `<circle cx="${cx}" cy="${py+3}" r="1.6" fill="#3E7A2A"/><path d="M${cx-2.6} ${py+8.6}q2.6 -5 5.2 0Z" fill="#3E7A2A"/><path d="M${cx-1.6} ${py+5.6}h-2.2M${cx+1.6} ${py+5.6}h2.2" stroke="#3E7A2A" stroke-width=".9"/>`;
    case 'stand': return `<circle cx="${cx}" cy="${py+3}" r="1.5" fill="#6A3FC8"/><path d="M${cx-2.6} ${py+8.6}q2.6 -5 5.2 0Z" fill="#6A3FC8"/>`;
    case 'keep': return `<path d="M${px+2} ${py+2}L${px+8} ${py+8}M${px+8} ${py+2}L${px+2} ${py+8}" stroke="#9AA096" stroke-width=".6" stroke-dasharray="1 1"/>`;
    case 'grass': return r(shade(col,.62))+`<rect x="${px+.3}" y="${py+.3}" width="9.4" height="6" fill="${col}"/><path d="M${px+2} ${py+6.3}v1.6M${px+5} ${py+6.3}v2.2M${px+8} ${py+6.3}v1.4" stroke="${col}" stroke-width=".8"/>`;
    case 'flower': return r('#D9EBC4')+`<path d="M${cx} ${py+9}V${cy}" stroke="#4E8A2E" stroke-width=".9"/>`+[0,72,144,216,288].map(a=>`<circle cx="${cx+2*Math.sin(a*Math.PI/180)}" cy="${cy-1.4-2*Math.cos(a*Math.PI/180)}" r="1.3" fill="${col}"/>`).join('')+`<circle cx="${cx}" cy="${cy-1.4}" r="1" fill="#B5651D"/>`;
    case 'composter': return r(col)+`<rect x="${px+1.8}" y="${py+1.8}" width="6.4" height="6.4" fill="#5C4424"/><path d="M${px+.3} ${py+3.5}H${px+9.7}M${px+.3} ${py+6.5}H${px+9.7}" stroke="${shade(col,1.3)}" stroke-width=".6" opacity=".7"/>`;
    case 'dispenser': return r(col)+`<rect x="${px+2.2}" y="${py+2.2}" width="5.6" height="5.6" fill="${shade(col,.7)}"/>`+arrow(c.f,cx,cy,'#F4F4F0');
    case 'torch': { const d=DIRS[OPP[c.f]]||[0,0,0], bx=cx+d[0]*3, by=cy+d[2]*3; return `<path d="M${bx} ${by}L${cx} ${cy}" stroke="#7A5530" stroke-width="1.4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="1.9" fill="${col}"/>`; }
    case 'repeater': return r('#B9BCB5')+`<rect x="${px+1.5}" y="${py+3.8}" width="7" height="2.4" fill="${col}" opacity=".35"/>`+arrow(c.f,cx,cy,col)+(c.delay>1?`<text x="${px+1.1}" y="${py+3.5}" font-size="3" font-family="monospace" font-weight="700" fill="#1C201D">${c.delay}</text>`:'');
    case 'glazed': return r(col)+`<path d="M${px+.3} ${py+.3}L${cx} ${cy}L${px+9.7} ${py+.3}M${px+.3} ${py+9.7}L${cx} ${cy}L${px+9.7} ${py+9.7}" fill="none" stroke="${shade(col,1.5)}" stroke-width=".7"/><circle cx="${cx}" cy="${cy}" r="1.3" fill="${shade(col,.6)}"/>`;
    case 'honey': return r(col)+`<rect x="${px+2.2}" y="${py+2.2}" width="5.6" height="5.6" rx="1.2" fill="${shade(col,1.25)}" opacity=".8"/>`;
    case 'slime': return r(col)+`<rect x="${px+2.6}" y="${py+2.6}" width="4.8" height="4.8" fill="${shade(col,.75)}" opacity=".6"/>`;
    case 'start': return `<rect x="${px+1.5}" y="${py+1.5}" width="7" height="7" fill="${col}" fill-opacity=".4" stroke="#C47A12" stroke-width=".6" stroke-dasharray="1.2 1"/><path d="M${px+3.5} ${py+3}L${px+7} ${cy}L${px+3.5} ${py+7}Z" fill="#C47A12"/>`;
    case 'doorblock': return r(col)+`<rect x="${px+1.6}" y="${py+1.6}" width="6.8" height="6.8" fill="none" stroke="${shade(col,1.45)}" stroke-width=".7"/>`;
    case 'bulb': return r(col)+`<circle cx="${cx}" cy="${cy}" r="2.6" fill="#F6D27A" stroke="${shade(col,.6)}" stroke-width=".5"/>`;
    case 'comparator': { const d=DIRS[c.f]||[0,0,0]; return r('#B9BCB5')+arrow(c.f,cx,cy,col)+`<circle cx="${cx+d[0]*3.4}" cy="${cy+d[2]*3.4}" r="1.1" fill="${c.mode==='s'?'#FF5A3C':'#6E2A2A'}" stroke="#3B1F1F" stroke-width=".3"/>`; }
    case 'button': case 'lever': { if(c.f==='u') return `<rect x="${cx-1.8}" y="${cy-1.3}" width="3.6" height="2.6" fill="${col}" stroke="${shade(col,.55)}" stroke-width=".4"/>`;
      const d=DIRS[OPP[c.f]]||[0,0,0], hz=!d[0], bx=cx+d[0]*3.6, by=cy+d[2]*3.6, w=hz?4.4:1.8, h=hz?1.8:4.4;
      return `<rect x="${bx-w/2}" y="${by-h/2}" width="${w}" height="${h}" fill="${col}" stroke="${shade(col,.55)}" stroke-width=".4"/>`+(c.id==='lever'?`<path d="M${bx} ${by}L${cx-d[0]*.6+(hz?1.6:0)} ${cy-d[2]*.6+(hz?0:1.6)}" stroke="#5A4630" stroke-width=".9" stroke-linecap="round"/>`:''); }
    case 'stairs': { const d=DIRS[c.f]||[0,0,0]; return r(shade(col,1.2))+`<rect x="${px+.3+(d[0]>0?4.7:0)}" y="${py+.3+(d[2]>0?4.7:0)}" width="${d[0]?4.7:9.4}" height="${d[2]?4.7:9.4}" fill="${shade(col,.8)}"/>`+arrow(c.f,cx,cy,'#3A2A18'); }
    case 'crafter': return r(col)+`<path d="M${px+3.4} ${py+1.5}V${py+8.5}M${px+6.6} ${py+1.5}V${py+8.5}M${px+1.5} ${py+3.4}H${px+8.5}M${px+1.5} ${py+6.6}H${px+8.5}" stroke="${shade(col,1.4)}" stroke-width=".5"/>`+arrow(c.f,cx,cy,'#F4F4F0');
    case 'soulsand': return r(col)+`<circle cx="${px+3.2}" cy="${py+4}" r=".8" fill="#3A2C22"/><circle cx="${px+6.8}" cy="${py+4}" r=".8" fill="#3A2C22"/><path d="M${px+3.4} ${py+7}q1.6 -1.4 3.2 0" fill="none" stroke="#3A2C22" stroke-width=".6"/>`;
    case 'door': return r(c.part==='head'?shade(col,1.15):col)+`<rect x="${px+2.2}" y="${py+2.2}" width="5.6" height="5.6" fill="none" stroke="${shade(col,.6)}" stroke-width=".5"/>`+(c.part==='head'?'':`<circle cx="${px+7}" cy="${cy}" r=".7" fill="#E8D6A0"/>`);
    case 'sslab': return r(col)+`<rect x="${px+.3}" y="${cy}" width="9.4" height="4.7" fill="${shade(col,.75)}"/>`;
    case 'wall': return `<rect x="${cx-2}" y="${cy-2}" width="4" height="4" fill="${col}" stroke="${shade(col,.6)}" stroke-width=".4"/><path d="M${cx} ${py}V${cy-2}" stroke="${col}" stroke-width="2"/>`;
    case 'debris': return r(col)+`<path d="M${px+2} ${py+3}q3 -2 6 0M${px+2} ${py+6}q3 2 6 0" fill="none" stroke="${shade(col,1.5)}" stroke-width=".7"/>`;
    case 'froglight': return r(col)+`<rect x="${px+2.2}" y="${py+2.2}" width="5.6" height="5.6" fill="${shade(col,1.3)}"/>`;
    case 'obsidian': return r(col)+`<path d="M${px+2.5} ${py+3}l1.5 1M${px+6} ${py+6.5}l1.5 -1M${px+5} ${py+2.5}l-.8 1.2" stroke="#7B5FB0" stroke-width=".7"/>`;
    case 'trapdoor': return `<rect x="${px+1}" y="${py+1}" width="8" height="8" fill="${col}" stroke="${shade(col,.6)}" stroke-width=".5"/><path d="M${px+1} ${py+3.7}H${px+9}M${px+1} ${py+6.3}H${px+9}" stroke="${shade(col,.65)}" stroke-width=".5"/>`;
    case 'solid': return r(col)+`<path d="M${px+.8} ${py+9.2}V${py+.8}H${px+9.2}" fill="none" stroke="${shade(col,1.25)}" stroke-width=".6"/>`;
    case 'tnt': return r(col)+`<rect x="${px+.3}" y="${py+3.6}" width="9.4" height="2.8" fill="#F4F0E6"/><path d="M${px+2.4} ${cy}h5.2" stroke="#1C201D" stroke-width=".9"/>`;
    case 'cmdr': case 'cmdc': return r(col)+`<rect x="${px+1.6}" y="${py+1.6}" width="6.8" height="6.8" fill="none" stroke="${shade(col,1.45)}" stroke-width=".5"/>`+arrow(c.f,cx,cy,'#F4F4F0')+(c.n?`<text x="${px+1.4}" y="${py+3.6}" font-size="2.8" font-family="monospace" font-weight="700" fill="#F4F4F0">${c.n}</text>`:'');
  }
  return r(col)+(B.dir&&c.f?arrow(c.f,cx,cy,ink):'');
}
function flowDirAt(x,y,z){
  const s=ST.flow.get(x,y,z); if(!s) return null; let best=null, bs=s;
  for(const f of ['n','s','e','w']){ const [a,,b]=step([x,0,z],f); const t=ST.flow.get(a,y,b), c=at(ST.v,a,y,b), hole=inb(ST.v,a,y,b)&&isAir(c)&&!t&&y>0&&isAir(at(ST.v,a,y-1,b));
    if(hole&&!(c&&c.id==='stand')){ return f; } if(t&&t<bs){ bs=t; best=f; } }
  return best;
}
function cellAt(v,x,y,z){ const c=at(v,x,y,z); if(c) return c; if(ST.flow&&v===ST.v&&ST.flow.get(x,y,z)&&!(at(v,x,y,z))) return {id:'flow',s:ST.flow.get(x,y,z)}; return null; }
function planSVG(v,y,o){
  o=o||{};
  const W=M+v.X*CELL+2, H=M+v.Z*CELL+2; let s='';
  for(let x=0;x<v.X;x++) if(v.X<=24||x%2===0) s+=`<text class="ax" x="${M+x*CELL+5}" y="5.5" text-anchor="middle">${x+1}</text>`;
  for(let z=0;z<v.Z;z++) if(v.Z<=24||z%2===0) s+=`<text class="ax" x="${M-1.5}" y="${M+z*CELL+6.5}" text-anchor="end">${z+1}</text>`;
  for(let z=0;z<v.Z;z++) for(let x=0;x<v.X;x++){
    const px=M+x*CELL, py=M+z*CELL, c=cellAt(v,x,y,z);
    s+=`<rect class="gl" x="${px}" y="${py}" width="${CELL}" height="${CELL}"/>`;
    if(c) s+=glyph(c,px,py,c.id==='flow'?flowDirAt(x,y,z):null);
    else if(o.ghost&&y>0){ const g=cellAt(v,x,y-1,z); if(g&&!BLOCKS[g.id].marker) s+=`<g opacity=".22">${glyph(g,px,py,null)}</g>`; }
    if(o.hl&&c&&c.id===o.hl) s+=`<rect class="hl" x="${px+.6}" y="${py+.6}" width="${CELL-1.2}" height="${CELL-1.2}"/>`;
  }
  if(o.sel&&o.sel[1]===y) s+=`<rect class="sel" x="${M+o.sel[0]*CELL+.7}" y="${M+o.sel[2]*CELL+.7}" width="${CELL-1.4}" height="${CELL-1.4}"/>`;
  if(TEX.on){ const ids=new Set(); for(let z=0;z<v.Z;z++) for(let x=0;x<v.X;x++){ const c=cellAt(v,x,y,z); if(c) ids.add(c.id); if(o.ghost&&y>0){ const g=cellAt(v,x,y-1,z); if(g) ids.add(g.id); } } s=texDefs(ids)+s; }
  return {vb:`0 0 ${W} ${H}`,svg:s};
}

/* ---------- 3D view ---------- */
function boxesFor(c,flowS){
  const B=BLOCKS[c.id], col=B.c, full=[0,1,0,1,0,1];
  const bx=(x0,x1,z0,z1,y0,y1,color,alpha)=>({x0,x1,z0,z1,y0,y1,color:color||col,alpha:alpha||1});
  switch(c.id){
    case 'slab': return [bx(0,1,0,1,0,.5)];
    case 'tslab': return [bx(0,1,0,1,.5,1)];
    case 'fence': return [bx(.375,.625,.375,.625,0,1.5)];
    case 'sslab': return [bx(0,1,0,1,0,.5)];
    case 'wall': return [bx(.25,.75,.25,.75,0,1)];
    case 'trapdoor': return [bx(0,1,0,1,0,.1875)];
    case 'sign': return [bx(.15,.85,.4,.6,.35,.85)];
    case 'dust': return [bx(.1,.9,.1,.9,0,.06)];
    case 'rail': return [bx(0,1,0,1,0,.08,'#8E8A84'),bx(.12,.88,.12,.88,.08,.68,'#4C5056')];
    case 'bed': return [bx(0,1,0,1,0,.5625),...(c.part==='head'?[bx(.15,.85,.15,.85,.5625,.68,'#F2EEE6')]:[])];
    case 'chest': return [bx(.06,.94,.06,.94,0,.875)];
    case 'cane': return [bx(.3,.7,.3,.7,0,1)];
    case 'stem': return [bx(.4,.6,.4,.6,0,.55)];
    case 'water': return [bx(0,1,0,1,0,.88,col,.62)];
    case 'flow': return [bx(0,1,0,1,0,Math.max(.12,(flowS||1)/9),'#5F8FEA',.5)];
    case 'lava': return [bx(0,1,0,1,0,.88,col,.92)];
    case 'glass': return [bx(0,1,0,1,0,1,col,.45)];
    case 'hopper': return [bx(0,1,0,1,.6,1),bx(.25,.75,.25,.75,0,.6)];
    case 'flower': return [bx(.44,.56,.44,.56,0,.5,'#4E8A2E'),bx(.3,.7,.3,.7,.5,.75)];
    case 'torch': return [bx(.44,.56,.44,.56,0,.6,'#7A5530'),bx(.4,.6,.4,.6,.6,.75)];
    case 'repeater': return [bx(0,1,0,1,0,.125,'#B9BCB5'),bx(.4,.6,.2,.8,.125,.3)];
    case 'composter': return [bx(0,1,0,1,0,1),bx(.12,.88,.12,.88,.62,1.01,'#5C4424')];
    case 'comparator': return [bx(0,1,0,1,0,.125,'#B9BCB5'),bx(.42,.58,.42,.58,.125,.3)];
    case 'button': case 'lever': { if(c.f==='u') return [bx(.32,.68,.36,.64,0,.14)]; const a=OPP[c.f], t=.12;
      const x0=a==='w'?0:a==='e'?1-t:.32, x1=a==='w'?t:a==='e'?1:.68, z0=a==='n'?0:a==='s'?1-t:.32, z1=a==='n'?t:a==='s'?1:.68;
      return [bx(x0,x1,z0,z1,.36,.62)]; }
    case 'stairs': { const f=c.f; return [bx(0,1,0,1,0,.5),bx(f==='e'?.5:0,f==='w'?.5:1,f==='s'?.5:0,f==='n'?.5:1,.5,1)]; }
    case 'door': return [(c.f==='n'||c.f==='s')?bx(0,1,.41,.59,0,1):bx(.41,.59,0,1,0,1)];
  }
  if(B.marker) return [];
  return [bx(...full)];
}
function rotXZ(x,z,X,Z,r){ return r===0?[x,z]:r===1?[Z-1-z,x]:r===2?[X-1-x,Z-1-z]:[z,X-1-x]; }
function drawIso(){
  const cv=$('#iso'), v=ST.v; if(!v) return;
  const top=ST.groups[ST.g].to, r=ST.rot, X=v.X, Z=v.Z, RX=r%2?Z:X, RZ=r%2?X:Z;
  const hw=1, hh=.5, vh=1.15;
  const proj=(x,y,z)=>[(x-z)*hw,(x+z)*hh-y*vh];
  // fit the whole farm so turning it doesn't jump
  let minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9;
  for(const [x,z] of [[0,0],[RX,0],[0,RZ],[RX,RZ]]) for(const y of [0,v.Y+.5]){ const [a,b]=proj(x,y,z); minx=Math.min(minx,a); maxx=Math.max(maxx,a); miny=Math.min(miny,b); maxy=Math.max(maxy,b); }
  const dpr=window.devicePixelRatio||1, Wc=cv.clientWidth||400, pad=10;
  let sc=(Wc-2*pad)/(maxx-minx); let Hc=(maxy-miny)*sc+2*pad;
  const maxH=Math.min(560,Math.max(260,window.innerHeight*.7)); if(Hc>maxH){ sc=(maxH-2*pad)/(maxy-miny); Hc=maxH; }
  cv.style.height=Hc+'px'; cv.width=Math.round(Wc*dpr); cv.height=Math.round(Hc*dpr);
  const ctx=cv.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,Wc,Hc);
  const ox=(Wc-(maxx-minx)*sc)/2-minx*sc, oy=pad-miny*sc;
  const P=(x,y,z)=>{ const [a,b]=proj(x,y,z); return [ox+a*sc,oy+b*sc]; };
  // gather boxes in rotated space
  const full=new Set(), items=[];
  for(let y=0;y<=top;y++) for(let z=0;z<Z;z++) for(let x=0;x<X;x++){
    const c=cellAt(v,x,y,z); if(!c) continue;
    const [rx,rz]=rotXZ(x,z,X,Z,r);
    const bxs=boxesFor(c,c.s);
    if(bxs.length===1&&bxs[0].alpha===1&&bxs[0].x0===0&&bxs[0].x1===1&&bxs[0].y1===1&&bxs[0].y0===0) full.add(rx+','+y+','+rz);
    for(const b of bxs){
      // rotate the box inside its cell
      let [x0,z0]=rotXZ(b.x0,b.z0,1,1,r), [x1,z1]=rotXZ(b.x1,b.z1,1,1,r);
      if(r===1){ [x0,z0]=[1-b.z0,b.x0]; [x1,z1]=[1-b.z1,b.x1]; } if(r===2){ [x0,z0]=[1-b.x0,1-b.z0]; [x1,z1]=[1-b.x1,1-b.z1]; } if(r===3){ [x0,z0]=[b.z0,1-b.x0]; [x1,z1]=[b.z1,1-b.x1]; } if(r===0){ [x0,z0]=[b.x0,b.z0]; [x1,z1]=[b.x1,b.z1]; }
      const ax0=rx+Math.min(x0,x1), ax1=rx+Math.max(x0,x1), az0=rz+Math.min(z0,z1), az1=rz+Math.max(z0,z1);
      items.push({x0:ax0,x1:ax1,z0:az0,z1:az1,y0:y+b.y0,y1:y+b.y1,color:b.color,alpha:b.alpha,cell:[rx,y,rz],cur:y===top||y>=ST.groups[ST.g].from,id:b.color===BLOCKS[c.id].c?c.id:null});
    }
  }
  items.sort((a,b)=>(a.x0+a.x1+a.z0+a.z1)/2+(a.y0+a.y1)/2-((b.x0+b.x1+b.z0+b.z1)/2+(b.y0+b.y1)/2));
  ctx.lineJoin='round'; ctx.lineWidth=Math.max(.5,sc*.04);
  const poly=(pts,fill,alpha)=>{ ctx.beginPath(); pts.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b)); ctx.closePath(); ctx.globalAlpha=alpha; ctx.fillStyle=fill; ctx.fill(); ctx.globalAlpha=Math.min(1,alpha+.2); ctx.strokeStyle='rgba(0,0,0,.28)'; ctx.stroke(); ctx.globalAlpha=1; };
  ctx.imageSmoothingEnabled=false;
  // o = top-left corner of the face, u = top-right, v = bottom-left; (sx,sy,sw,sh) = the part of the 16x16 texture it shows, in 0..1
  const texFace=(o,u,v,key,shadeK,alpha,sx,sy,sw,sh)=>{
    const S=BTX.S, cv2=BTX.canvas(key,Math.round(shadeK*100)/100), x0=Math.max(0,Math.min(S-1,Math.floor(sx*S))), y0=Math.max(0,Math.min(S-1,Math.floor(sy*S))), w=Math.max(1,Math.min(S-x0,Math.round(sw*S))), h=Math.max(1,Math.min(S-y0,Math.round(sh*S)));
    ctx.globalAlpha=alpha; ctx.setTransform(dpr*(u[0]-o[0])/w,dpr*(u[1]-o[1])/w,dpr*(v[0]-o[0])/h,dpr*(v[1]-o[1])/h,dpr*o[0],dpr*o[1]);
    ctx.drawImage(cv2,x0,y0,w,h,0,0,w,h); ctx.setTransform(dpr,0,0,dpr,0,0);
    const q=[u[0]+v[0]-o[0],u[1]+v[1]-o[1]]; ctx.beginPath(); ctx.moveTo(o[0],o[1]); ctx.lineTo(u[0],u[1]); ctx.lineTo(q[0],q[1]); ctx.lineTo(v[0],v[1]); ctx.closePath();
    ctx.globalAlpha=Math.min(1,alpha+.2); ctx.strokeStyle='rgba(0,0,0,.28)'; ctx.stroke(); ctx.globalAlpha=1; };
  for(const it of items){
    const [cx,cy,cz]=it.cell, isFullBox=it.x1-it.x0===1&&it.z1-it.z0===1&&it.y1-it.y0===1&&it.alpha===1;
    const hideTop=isFullBox&&full.has(cx+','+(cy+1)+','+cz)&&cy+1<=top, hideR=isFullBox&&full.has((cx+1)+','+cy+','+cz), hideL=isFullBox&&full.has(cx+','+cy+','+(cz+1));
    const k=it.cur?1:.92, tk=TEX.on&&it.id?texKeys(it.id):null;
    if(tk){ // textured faces: the texture is mapped onto each face with an affine transform, then outlined
      const fx=it.x0-Math.floor(it.x0+1e-6), fz=it.z0-Math.floor(it.z0+1e-6), fy=it.y0-Math.floor(it.y0+1e-6), w=Math.max(.01,it.x1-it.x0), d=Math.max(.01,it.z1-it.z0), h=Math.max(.01,it.y1-it.y0);
      if(!hideL) texFace(P(it.x0,it.y1,it.z1),P(it.x1,it.y1,it.z1),P(it.x0,it.y0,it.z1),tk[1]||tk[0],.78*k,it.alpha,fx,1-fy-h,w,h);
      if(!hideR) texFace(P(it.x1,it.y1,it.z1),P(it.x1,it.y1,it.z0),P(it.x1,it.y0,it.z1),tk[1]||tk[0],.62*k,it.alpha,1-fz-d,1-fy-h,d,h);
      if(!hideTop) texFace(P(it.x0,it.y1,it.z0),P(it.x1,it.y1,it.z0),P(it.x0,it.y1,it.z1),tk[0],it.cur?1:.95,it.alpha,fx,fz,w,d);
      continue; }
    if(!hideL) poly([P(it.x0,it.y1,it.z1),P(it.x1,it.y1,it.z1),P(it.x1,it.y0,it.z1),P(it.x0,it.y0,it.z1)],shade(it.color,.78*k),it.alpha);
    if(!hideR) poly([P(it.x1,it.y1,it.z0),P(it.x1,it.y1,it.z1),P(it.x1,it.y0,it.z1),P(it.x1,it.y0,it.z0)],shade(it.color,.62*k),it.alpha);
    if(!hideTop) poly([P(it.x0,it.y1,it.z0),P(it.x1,it.y1,it.z0),P(it.x1,it.y1,it.z1),P(it.x0,it.y1,it.z1)],it.cur?it.color:shade(it.color,.95),it.alpha);
  }
  const face=['south-east','south-west','north-west','north-east'][r];
  $('#isoFace').textContent='Looking from the '+face;
}

/* ---------- Render ---------- */
function groupLabel(g){ return g.from===g.to?'Layer '+(g.from+1):'Layers '+(g.from+1)+' to '+(g.to+1); }
function renderLayer(){
  const v=ST.v, g=ST.groups[ST.g], y=g.to;
  $('#lyNum').textContent=groupLabel(g)+' of '+v.Y;
  $('#lyName').textContent=g.name+(g.to>g.from?' · build this '+(g.to-g.from+1)+' times, one on top of the other':'');
  $('#lyRange').value=ST.g; $('#lyPrev').disabled=ST.g===0; $('#lyNext').disabled=ST.g===ST.groups.length-1;
  const p=planSVG(v,y,{ghost:$('#ghost').checked,sel:ST.sel,hl:ST.hl});
  const svg=$('#plan'); svg.setAttribute('viewBox',p.vb); svg.innerHTML=p.svg;
  svg.setAttribute('aria-label','Top-down plan of '+groupLabel(g).toLowerCase()+': '+g.name);
  // legend for this layer
  const counts={}; for(let z=0;z<v.Z;z++) for(let x=0;x<v.X;x++){ const c=cellAt(v,x,y,z); if(c) counts[c.id]=(counts[c.id]||0)+(c.id==='bed'&&c.part!=='head'||c.id==='door'&&c.part==='head'?0:1); }
  const reps=g.to-g.from+1;
  $('#legend').innerHTML=Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([id,n])=>{ const B=BLOCKS[id];
    const sw=`<svg class="sw${B.marker?' mk':''}" viewBox="0 0 10 10" aria-hidden="true">${glyph({id,f:B.dir?'n':null,part:id==='door'?'foot':'head'},0,0,null)}</svg>`;
    const cnt=B.marker||id==='flow'?'':(reps>1?n+' × '+reps:n);
    return `<li><button type="button" data-hl="${id}" aria-pressed="${ST.hl===id}" title="${esc(hintFor(id))}">${sw}${esc(B.n)}${cnt!==''?` <small>${cnt}</small>`:''}</button></li>`; }).join('')||'<li class="hint">Nothing goes in this layer. Leave it empty.</li>';
  showCell();
  drawIso();
}
function showCell(){
  const el=$('#cellInfo'), s=ST.sel, g=ST.groups[ST.g];
  if(!s||s[1]!==g.to){ el.innerHTML='Tap a block to see what it is and where it goes. The numbers along the edges help you count.'; return; }
  const [x,y,z]=s, c=cellAt(ST.v,x,y,z), where=`column ${x+1}, row ${z+1}`;
  if(!c){ el.innerHTML=`<b>Air</b> at ${where}. Leave it empty.`; return; }
  const B=BLOCKS[c.id];
  let what=B.n;
  if(c.id==='flow') what+=` (strength ${c.s-1} of 7)`;
  if(B.dir&&c.f){ const d=DIR_NAME[c.f], on=c.f==='u'?'on top of the block below':`on the block to the ${DIR_NAME[OPP[c.f]]}`;
    what+=c.id==='observer'?`, face looking ${d}`:c.id==='piston'||c.id==='spiston'?`, pushing ${d}`:c.id==='hopper'||c.id==='repeater'||c.id==='comparator'?`, pointing ${d}`:c.id==='bed'?`, ${c.part==='head'?'pillow end':'foot end'}, pillow to the ${d}`:
      c.id==='torch'||c.id==='button'||c.id==='lever'?`, ${on}`:c.id==='stairs'?`, going up to the ${d}`:c.id==='crafter'?`, dropping items out to the ${d}`:`, facing ${d}`; }
  if(c.id==='comparator'&&c.mode==='s') what+=', subtract mode (front torch lit)';
  if(c.id==='repeater'&&c.delay>1) what+=`, set to ${c.delay} ticks (use it ${c.delay-1} times after placing it)`;
  if(c.id==='door') what+=c.part==='head'?', top half':', bottom half';
  if(c.id==='sign'&&c.f) what+=`, on the wall to the ${DIR_NAME[OPP[c.f]]}`;
  if(c.cmd){ el.innerHTML=`<b>Block ${c.n}: ${esc(BLOCKS[c.id].n.toLowerCase())}, pointing ${DIR_NAME[c.f]}</b> at ${where}. Set it to ${esc(c.mode)}. Its command:<code class="cmdline">${esc(c.cmd)}</code>`; return; }
  el.innerHTML=`<b>${esc(what)}</b> at ${where}. ${esc(hintFor(c.id))}`;
}
function hintFor(id){ return ST.f&&ST.f.hints&&ST.f.hints[id]||BLOCKS[id].hint||''; }
function setGroup(i){ ST.g=Math.max(0,Math.min(ST.groups.length-1,i)); renderLayer(); }
function groupOf(y){ return ST.groups.findIndex(g=>y>=g.from&&y<=g.to); }

function renderFarm(){
  const f=ST.f, v=ST.v, m=materials(v), raw=rawCost(m);
  $('#fName').textContent=f.name; const lv=$('#fLevel'); lv.textContent=f.level; lv.className='tag '+f.level.toLowerCase();
  const js=$('#fJava'), j=FS_JAVA&&f.java; js.hidden=!j;
  if(j){ js.className='jstat ed-j s-'+j.s; js.innerHTML='<b>'+esc(JLABEL[j.s])+'.</b>'+esc(cap(j.why.replace(/^(Bedrock only( for now)?|Works (the same )?in Java( too)?|Should work the same in Java|Java has its own (plan|version|commands)( here)?)[:.] ?/,''))); }
  const rs=!!f.kind; $('#fMakesL').textContent=rs?'What it does':'Makes'; $('#fRateL').textContent=rs?'Using it':'How much';
  $('#fMakes').textContent=f.makes; $('#fRate').textContent=f.rate;
  $('#fSize').textContent=v.X+' × '+v.Z+' blocks, '+v.Y+' tall';
  $('#fIron').textContent=plural(raw.iron,'ingot');
  $('#fHow').textContent=f.how; $('#fWhere').textContent=f.where;
  $('#fOpts').innerHTML=(f.options||[]).map(o=>`<label class="check"><input type="checkbox" data-opt="${o.key}"${ST.opts[o.key]?' checked':''}> ${esc(o.label)}</label>`).join('');
  // materials
  const got=new Set(store('fs.got.'+f.id)||[]);
  $('#mats').innerHTML=m.map(r=>{ const B=BLOCKS[r.id];
    const n=B.liquid?plural(r.n,'spot'):r.n, st=B.stack===64&&r.n>=64?Math.floor(r.n/64)+' st'+(r.n%64?' + '+r.n%64:''):B.stack===16&&r.n>16?Math.ceil(r.n/16)+' stacks of 16':'';
    const sw=`<svg class="sw" viewBox="0 0 10 10" aria-hidden="true">${glyph({id:r.id,f:B.dir?'n':null,part:'head'},0,0,null)}</svg>`;
    return `<tr class="${got.has(r.id)?'got':''}"><td class="ck"><input type="checkbox" data-got="${r.id}" aria-label="I have the ${esc(r.name)}"${got.has(r.id)?' checked':''}></td><td><span class="nm">${sw}${esc(r.name)}</span></td><td class="n">${n}</td><td class="st">${st}</td></tr>`; }).join('');
  const nd=(m.find(r=>r.id==='dispenser')||{n:0}).n;
  const has=id=>m.some(r=>r.id===id), and=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
  const parts=[has('hopper')&&'hoppers',has('rail')&&'minecarts',has('rail')&&'rails',has('piston')&&'pistons',has('spiston')&&'sticky pistons',has('crafter')&&'crafter'].filter(Boolean);
  const lines=[]; if(raw.iron) lines.push(`<span><b>${raw.iron}</b> iron ingots for the ${and(parts)}</span>`);
  if(raw.redstone) lines.push(`<span><b>${raw.redstone}</b> redstone dust, counting what goes into the ${and([(has('piston')||has('spiston'))&&'pistons',has('observer')&&'observers',has('repeater')&&'repeaters',has('comparator')&&'comparators',has('torch')&&'torches',has('dispenser')&&(nd>1?'dispensers':'dispenser'),has('crafter')&&'crafter',has('bulb')&&'copper bulb'].filter(Boolean))}</span>`);
  if(nd) lines.push('<span>'+(nd>1?'Each dispenser':'The dispenser')+' also needs a bow'+(has('repeater')?', and the repeaters need smooth stone or stone':'')+'.</span>');
  if(nd&&has('tnt')) lines.push(`<span><b>${nd+1}</b> TNT a shot: one in each dispenser and the shot on the slab. Fill the dispensers with as many as you like.</span>`);
  if(has('cmdr')||has('cmdc')) lines.push('<span>Command blocks only come from commands, in a world with cheats on: <code>/give @s repeating_command_block</code> and <code>/give @s chain_command_block '+(m.find(r=>r.id==='cmdc')||{n:0}).n+'</code>.</span>');
  if(raw.quartz) lines.push(`<span><b>${raw.quartz}</b> nether quartz for the ${and([has('observer')&&'observers',has('comparator')&&'comparators'].filter(Boolean))}</span>`);
  if(has('spiston')) lines.push('<span>Each sticky piston is a piston and a slime ball.</span>');
  if(has('bulb')) lines.push('<span>Copper bulbs: 3 copper blocks, a blaze rod and a redstone dust make 4.</span>');
  if(has('crafter')) lines.push('<span>The crafter also takes a crafting table and a dropper.</span>');
  if(m.some(r=>r.id==='water')) lines.push('<span>Water: fill a bucket from a 2 by 2 pool you dug, it never runs out.</span>');
  if(m.some(r=>r.id==='lava')) lines.push('<span>Lava: one bucket per lava spot.</span>');
  $('#raw').innerHTML=lines.join('')||'<span>No iron needed.</span>'; $('#raw').hidden=!lines.length;
  // steps
  const done=new Set(store('fs.steps.'+f.id)||[]);
  $('#steps').innerHTML=f.steps.map(([t,ly],i)=>{ const y=ly<0?v.Y+ly:ly; return `<li class="${done.has(i)?'done':''}"><input type="checkbox" class="sck" data-step="${i}" aria-label="Step ${i+1} done"${done.has(i)?' checked':''}><span class="t">${esc(t)}</span><button type="button" class="linkbtn" data-goto="${y}">Show ${groupLabel(ST.groups[groupOf(y)]).toLowerCase()}</button></li>`; }).join('');
  $('#prog').textContent=done.size+' of '+f.steps.length+' steps done';
  $('#notes').innerHTML=f.notes.map(n=>`<li>${esc(n)}</li>`).join('');
  const cmds=v.c.filter(c=>c&&c.cmd).sort((a,b)=>a.n-b.n);
  $('#cmdPane').hidden=!cmds.length;
  $('#cmds').innerHTML=cmds.map(c=>`<li><div class="ch"><b>Block ${c.n}</b><span>${esc(c.mode)}</span><button type="button" class="btn small" data-copy="${c.n}">Copy</button></div><code class="cmdline" id="cmd${c.n}">${esc(c.cmd)}</code></li>`).join('');
  $('#lyRange').max=ST.groups.length-1;
}
function rebuild(keepLayer){
  const f=ST.f; ST.v=farmBuild(f,ST.opts); ST.flow=waterFlow(ST.v); ST.groups=layerGroups(ST.v);
  if(!keepLayer) ST.g=0; ST.g=Math.min(ST.g,ST.groups.length-1); ST.sel=null;
  renderFarm(); renderLayer();
}
/* In Java the farm's text comes from its Java entry where that differs (logic.js, JAVA). */
const JLABEL={same:'Works in Java',changed:'Java: build it a little differently',java:'Java version',bedrock:'Bedrock only'};
const JBADGE={same:'Works in Java',changed:'Java: changes',java:'Java version',bedrock:'Bedrock only'};
function edView(f){ const j=FS_JAVA&&f.java; if(!j) return f;
  return Object.assign({},f,{rate:j.rate||f.rate,where:j.where||f.where,how:j.how||f.how,steps:j.steps||f.steps,notes:j.notes||f.notes,hints:Object.assign({},f.hints||{},j.hints||{})}); }
function pickFarm(id){
  ST.f=edView(FARMS.find(f=>f.id===id)||FARMS[0]); store('fs.farm',ST.f.id);
  const saved=store('fs.opts.'+ST.f.id)||{}; ST.opts={}; (ST.f.options||[]).forEach(o=>ST.opts[o.key]=o.key in saved?!!saved[o.key]:o.def);
  ST.hl=null;
  $$('#pickers button').forEach(b=>b.setAttribute('aria-selected',b.dataset.farm===ST.f.id));
  setHash(ST.f.id);
  document.title='Farm Schematics · '+ST.f.name;
  rebuild();
}

/* ---------- Print every layer ---------- */
function printPlans(){
  const f=ST.f, v=ST.v, m=materials(v);
  const cmds=v.c.filter(c=>c&&c.cmd).sort((a,b)=>a.n-b.n);
  let h=`<h1>${esc(f.name)}</h1><p>${esc(f.how)}</p><p><b>Where:</b> ${esc(f.where)}</p><h2>Materials</h2><p>${m.map(r=>esc(r.name)+': '+r.n).join(' · ')}</p><h2>Steps</h2><ol>${f.steps.map(([t])=>`<li>${esc(t)}</li>`).join('')}</ol>`+(cmds.length?`<h2>Commands</h2><ol>${cmds.map(c=>`<li>${esc(c.mode)}: <code>${esc(c.cmd)}</code></li>`).join('')}</ol>`:'')+`<div class="pgrid">`;
  for(const g of ST.groups){ const p=planSVG(v,g.to,{}); h+=`<div class="pblock"><h3>${esc(groupLabel(g))}: ${esc(g.name)}</h3><svg viewBox="${p.vb}" xmlns="http://www.w3.org/2000/svg"><style>.gl{stroke:#bbb;stroke-width:.4;fill:none}.ax{font:600 4.4px monospace;fill:#555}</style>${p.svg}</svg></div>`; }
  $('#printAll').innerHTML=h+'</div>';
  window.print();
}

/* ---------- Wiring ---------- */
const pickBtn=f=>{ const j=FS_JAVA&&f.java;
  return `<button type="button" role="tab" data-farm="${f.id}" aria-selected="false"${j?` class="s-${j.s}" title="${esc(JLABEL[j.s])}"`:''}><span class="pn">${esc(f.name)}</span><span class="pm">${esc(f.makes)}</span><span class="tags"><span class="tag ${f.level.toLowerCase()}">${esc(f.level)}</span>${j?`<span class="jb s-${j.s}">${esc(JBADGE[j.s])}</span>`:''}</span></button>`; };
$('#picker').innerHTML=FARMS.filter(f=>!f.kind).map(pickBtn).join('');
$('#picker2').innerHTML=FARMS.filter(f=>f.kind==='redstone').map(pickBtn).join('');
$('#picker3').innerHTML=FARMS.filter(f=>f.kind==='weapon').map(pickBtn).join('');
$('#pickers').addEventListener('click',e=>{ const b=e.target.closest('[data-farm]'); if(b) pickFarm(b.dataset.farm); });
/* The Bedrock / Java switch: shared with the toolkit (bt.edition). The plans read it once, so switching reloads. */
const EDITION=FS_JAVA?'java':'bedrock';
function setEdition(ed){ ed=ed==='java'?'java':'bedrock'; store('bt.edition',ed); if(ed===EDITION) return;
  if(VIEWER){ location.reload(); return; } const u=new URL(location.href); u.searchParams.delete('edition'); if(u.href!==location.href) location.replace(u.href); else location.reload(); }
$$('.edsw [data-edition]').forEach(b=>{ b.setAttribute('aria-checked',String(b.dataset.edition===EDITION)); b.addEventListener('click',()=>setEdition(b.dataset.edition)); });
window.addEventListener('storage',e=>{ if(e.key==='bt.edition'){ let v='bedrock'; try{ v=JSON.parse(e.newValue)==='java'?'java':'bedrock'; }catch(x){} if(v!==EDITION) location.reload(); } });
$('#lyPrev').addEventListener('click',()=>setGroup(ST.g-1));
$('#lyNext').addEventListener('click',()=>setGroup(ST.g+1));
$('#lyRange').addEventListener('input',e=>setGroup(+e.target.value));
$('#ghost').addEventListener('change',()=>{ store('fs.ghost',$('#ghost').checked); renderLayer(); });
if($('#texOn')){ $('#texOn').checked=TEX.on; $('#texOn').addEventListener('change',()=>{ TEX.on=$('#texOn').checked; store('fs.tex',TEX.on); renderLayer(); drawIso(); }); }
$('#fOpts').addEventListener('change',e=>{ const k=e.target.dataset.opt; if(!k) return; ST.opts[k]=e.target.checked; store('fs.opts.'+ST.f.id,ST.opts); rebuild(true); });
$('#legend').addEventListener('click',e=>{ const b=e.target.closest('[data-hl]'); if(!b) return; ST.hl=ST.hl===b.dataset.hl?null:b.dataset.hl; renderLayer(); });
$('#plan').addEventListener('click',e=>{
  const svg=$('#plan'), r=svg.getBoundingClientRect(), vb=svg.viewBox.baseVal;
  const sx=vb.width/r.width, x=Math.floor(((e.clientX-r.left)*sx-M)/CELL), z=Math.floor(((e.clientY-r.top)*(vb.height/r.height)-M)/CELL);
  if(x<0||z<0||x>=ST.v.X||z>=ST.v.Z) return;
  ST.sel=[x,ST.groups[ST.g].to,z]; renderLayer();
});
$('#plan').addEventListener('keydown',e=>{
  const s=ST.sel||[0,ST.groups[ST.g].to,0], d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(d){ e.preventDefault(); ST.sel=[Math.max(0,Math.min(ST.v.X-1,s[0]+d[0])),ST.groups[ST.g].to,Math.max(0,Math.min(ST.v.Z-1,s[2]+d[1]))]; renderLayer(); }
  else if(e.key==='PageUp'||e.key===']'){ e.preventDefault(); setGroup(ST.g+1); } else if(e.key==='PageDown'||e.key==='['){ e.preventDefault(); setGroup(ST.g-1); }
});
$$('[data-rot]').forEach(b=>b.addEventListener('click',()=>{ ST.rot=(ST.rot+ +b.dataset.rot+4)%4; drawIso(); }));
{ let sx=null; const cv=$('#iso');
  cv.addEventListener('pointerdown',e=>{ sx=e.clientX; try{ cv.setPointerCapture(e.pointerId); }catch(err){} });
  cv.addEventListener('pointermove',e=>{ if(sx===null) return; const dx=e.clientX-sx; if(Math.abs(dx)>50){ ST.rot=(ST.rot+(dx>0?1:-1)+4)%4; sx=e.clientX; drawIso(); } });
  cv.addEventListener('pointerup',()=>{ sx=null; }); cv.addEventListener('pointercancel',()=>{ sx=null; }); }
$('#mats').addEventListener('change',e=>{ const id=e.target.dataset.got; if(!id) return; const s=new Set(store('fs.got.'+ST.f.id)||[]); e.target.checked?s.add(id):s.delete(id); store('fs.got.'+ST.f.id,[...s]); e.target.closest('tr').classList.toggle('got',e.target.checked); });
$('#steps').addEventListener('change',e=>{ const i=e.target.dataset.step; if(i===undefined) return; const s=new Set(store('fs.steps.'+ST.f.id)||[]); e.target.checked?s.add(+i):s.delete(+i); store('fs.steps.'+ST.f.id,[...s]); e.target.closest('li').classList.toggle('done',e.target.checked); $('#prog').textContent=s.size+' of '+ST.f.steps.length+' steps done'; });
$('#steps').addEventListener('click',e=>{ const b=e.target.closest('[data-goto]'); if(!b) return; setGroup(groupOf(+b.dataset.goto)); $('#plan').closest('.pane').scrollIntoView({behavior:'smooth',block:'start'}); });
$('#stepReset').addEventListener('click',()=>{ store('fs.steps.'+ST.f.id,[]); renderFarm(); });
$('#cmds').addEventListener('click',e=>{ const b=e.target.closest('[data-copy]'); if(!b) return; const code=$('#cmd'+b.dataset.copy), text=code.textContent;
  const done=ok=>{ b.textContent=ok?'Copied':'Press Ctrl+C'; setTimeout(()=>{ b.textContent='Copy'; },1600); };
  const pick=()=>{ try{ const r=document.createRange(); r.selectNodeContents(code); const sel=getSelection(); sel.removeAllRanges(); sel.addRange(r); return document.execCommand('copy'); }catch(err){ return false; } };
  try{ navigator.clipboard.writeText(text).then(()=>done(true),()=>done(pick())); }catch(err){ done(pick()); } });
$('#printBtn').addEventListener('click',()=>{ printPlans(); if(VIEWER) $('#printHint').hidden=false; });
if(VIEWER){ const a=$('a.back'), s=document.createElement('p'); s.className='back viewer'; s.textContent='To go back to Hotbar Tools, open Bedrock Toolkit.html on its own. It sits next to this file, and this viewer can\'t open other files.'; a.replaceWith(s); }
window.addEventListener('hashchange',()=>{ const id=location.hash.slice(1); if(FARMS.some(f=>f.id===id)&&id!==ST.f.id) pickFarm(id); });
let rz=null; window.addEventListener('resize',()=>{ clearTimeout(rz); rz=setTimeout(drawIso,120); });
new MutationObserver(drawIso).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
{ const g=store('fs.ghost'); if(g===false) $('#ghost').checked=false; }
pickFarm(FARMS.some(f=>f.id===location.hash.slice(1))?location.hash.slice(1):(store('fs.farm')||'iron'));
// Sections that aren't farms (like #bore): jump there once the farm above has been drawn
if(HASH0&&!FARMS.some(f=>f.id===HASH0)){ const t=document.getElementById(HASH0); if(t) requestAnimationFrame(()=>t.scrollIntoView()); }
