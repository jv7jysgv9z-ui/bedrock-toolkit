/* ===== Pixel art and map art (Build tab) =====
   Turns a picture into a grid of blocks. Colors come from the page's own block textures (BTX) for walls and floors,
   and from the published map palette (one shade per color, the flat "normal" shade) for map art. */
(function(){
const PX={mode:'wall',sets:{wool:true,concrete:true,terracotta:true,planks:false,stone:false,nature:false,nether:false,shiny:false,light:false},dither:true,w:64,h:64,lock:true,bright:0,contrast:0,trans:false,face:'south',ox:0,oy:64,oz:0};
try{ Object.assign(PX,store('bt.pixel')||{}); PX.sets=Object.assign({wool:true,concrete:true,terracotta:true},PX.sets||{}); }catch(e){}
function savePx(){ store('bt.pixel',{mode:PX.mode,sets:PX.sets,dither:PX.dither,w:PX.w,h:PX.h,lock:PX.lock,bright:PX.bright,contrast:PX.contrast,trans:PX.trans,face:PX.face,ox:PX.ox,oy:PX.oy,oz:PX.oz}); }

// The map palette: base colors maps can show. Flat art shows each at its normal shade (x220/255).
const MAPC={GRASS:[127,178,56],SAND:[247,233,163],WOOL:[199,199,199],FIRE:[255,0,0],ICE:[160,160,255],METAL:[167,167,167],PLANT:[0,124,0],SNOW:[255,255,255],CLAY:[164,168,184],DIRT:[151,109,77],STONE:[112,112,112],WATER:[64,64,255],WOOD:[143,119,72],QUARTZ:[255,252,245],
  ORANGE:[216,127,51],MAGENTA:[178,76,216],LIGHT_BLUE:[102,153,216],YELLOW:[229,229,51],LIME:[127,204,25],PINK:[242,127,165],GRAY:[76,76,76],LIGHT_GRAY:[153,153,153],CYAN:[76,127,153],PURPLE:[127,63,178],BLUE:[51,76,178],BROWN:[102,76,51],GREEN:[102,127,51],RED:[153,51,51],BLACK:[25,25,25],
  GOLD:[250,238,77],DIAMOND:[92,219,213],LAPIS:[74,128,255],EMERALD:[0,217,58],PODZOL:[129,86,49],NETHER:[112,2,0],
  T_WHITE:[209,177,161],T_ORANGE:[159,82,36],T_MAGENTA:[149,87,108],T_LIGHT_BLUE:[112,108,138],T_YELLOW:[186,133,36],T_LIME:[103,117,53],T_PINK:[160,77,78],T_GRAY:[57,41,35],T_LIGHT_GRAY:[135,107,98],T_CYAN:[87,92,92],T_PURPLE:[122,73,88],T_BLUE:[76,62,92],T_BROWN:[76,50,35],T_GREEN:[76,82,42],T_RED:[142,60,46],T_BLACK:[37,22,16],
  CRIMSON_NYLIUM:[189,48,49],CRIMSON_STEM:[148,63,97],CRIMSON_HYPHAE:[92,25,29],WARPED_NYLIUM:[22,126,134],WARPED_STEM:[58,142,140],WARPED_HYPHAE:[86,44,62],WARPED_WART:[20,180,133],DEEPSLATE:[100,100,100],RAW_IRON:[216,175,147],GLOW_LICHEN:[127,167,150]};
const DYES=['white','orange','magenta','light_blue','yellow','lime','pink','gray','light_gray','cyan','purple','blue','brown','green','red','black'];
const dyeKey=c=>c==='white'?'SNOW':c.toUpperCase();
const SETS=[
  {id:'wool',label:'Wool',note:'16 colors, cheap from sheep',blocks:DYES.map(c=>[c+'_wool',dyeKey(c)])},
  {id:'concrete',label:'Concrete',note:'16 bold colors',blocks:DYES.map(c=>[c+'_concrete',dyeKey(c)])},
  {id:'terracotta',label:'Terracotta',note:'17 earthy colors',blocks:DYES.map(c=>[c+'_terracotta','T_'+c.toUpperCase()]).concat([['hardened_clay','ORANGE']])},
  {id:'planks',label:'Planks',note:'11 kinds of wood',blocks:[['oak_planks','WOOD'],['spruce_planks','PODZOL'],['birch_planks','SAND'],['jungle_planks','DIRT'],['acacia_planks','ORANGE'],['dark_oak_planks','BROWN'],['mangrove_planks','RED'],['cherry_planks','T_WHITE'],['bamboo_planks','YELLOW'],['crimson_planks','CRIMSON_STEM'],['warped_planks','WARPED_STEM']]},
  {id:'stone',label:'Stone and bricks',note:'grays, sandstone, bricks',blocks:[['stone','STONE'],['cobblestone','STONE'],['stone_bricks','STONE'],['smooth_stone','STONE'],['andesite','STONE'],['diorite','QUARTZ'],['granite','DIRT'],['deepslate','DEEPSLATE'],['cobbled_deepslate','DEEPSLATE'],['deepslate_tiles','DEEPSLATE'],['polished_blackstone','BLACK'],['tuff','T_GRAY'],['calcite','T_WHITE'],['sandstone','SAND'],['smooth_sandstone','SAND'],['red_sandstone','ORANGE'],['bricks','RED'],['mud_bricks','T_LIGHT_GRAY'],['quartz_block','QUARTZ'],['dripstone_block','T_BROWN'],['smooth_basalt','BLACK'],['mossy_cobblestone','STONE']]},
  {id:'nature',label:'Dirt, sand, snow, plants',note:'natural blocks',blocks:[['dirt','DIRT'],['grass_block','GRASS'],['podzol','PODZOL'],['mycelium','PURPLE'],['sand','SAND'],['red_sand','ORANGE'],['gravel','STONE'],['clay','CLAY'],['snow_block','SNOW'],['packed_ice','ICE'],['blue_ice','ICE'],['moss_block','GREEN'],['hay_block','YELLOW'],['sponge','YELLOW'],['pumpkin','ORANGE'],['melon_block','LIME'],['bone_block','SAND'],['mushroom_stem','WOOL'],['brown_mushroom_block','DIRT'],['red_mushroom_block','RED'],['honey_block','ORANGE']]},
  {id:'nether',label:'Nether and End',note:'netherrack, basalt, purpur…',blocks:[['netherrack','NETHER'],['nether_bricks','NETHER'],['red_nether_bricks','NETHER'],['basalt','BLACK'],['blackstone','BLACK'],['soul_sand','BROWN'],['soul_soil','BROWN'],['magma','NETHER'],['warped_wart_block','WARPED_WART'],['nether_wart_block','RED'],['crimson_nylium','CRIMSON_NYLIUM'],['warped_nylium','WARPED_NYLIUM'],['crimson_hyphae','CRIMSON_HYPHAE'],['warped_hyphae','WARPED_HYPHAE'],['end_stone','SAND'],['purpur_block','MAGENTA'],['obsidian','BLACK'],['crying_obsidian','BLACK']]},
  {id:'shiny',label:'Metal, gem and copper blocks',note:'expensive but bright',blocks:[['gold_block','GOLD'],['iron_block','METAL'],['copper_block','ORANGE'],['cut_copper','ORANGE'],['exposed_copper','T_LIGHT_GRAY'],['weathered_copper','WARPED_STEM'],['oxidized_copper','WARPED_NYLIUM'],['diamond_block','DIAMOND'],['emerald_block','EMERALD'],['lapis_block','LAPIS'],['redstone_block','FIRE'],['coal_block','BLACK'],['netherite_block','BLACK'],['raw_iron_block','RAW_IRON'],['raw_copper_block','ORANGE'],['raw_gold_block','GOLD'],['amethyst_block','PURPLE'],['prismarine','CYAN'],['prismarine_bricks','DIAMOND'],['dark_prismarine','DIAMOND'],['sculk','BLACK']]},
  {id:'light',label:'Glowing blocks',note:'light up at night',blocks:[['glowstone','SAND'],['sea_lantern','QUARTZ'],['shroomlight','RED'],['ochre_froglight',null],['verdant_froglight',null],['pearlescent_froglight',null]]}
];
const MODE_HINT={wall:'Blocks stand up in a wall, so each block shows its side texture. Rows run top to bottom.',
  floor:'Blocks lie flat on the ground and show their top texture. North is the top of the picture.',
  map:'Blocks lie flat and the picture is what a map of the area shows. A map covers 128 × 128 blocks and uses one shade per color here, so pick 128 × 128 for a single framed map.'};

/* ---------- color maths ---------- */
function lab(c){ let r=c[0]/255,g=c[1]/255,b=c[2]/255; const f=v=>v>.04045?Math.pow((v+.055)/1.055,2.4):v/12.92; r=f(r); g=f(g); b=f(b);
  let x=(r*.4124+g*.3576+b*.1805)/.95047, y=(r*.2126+g*.7152+b*.0722), z=(r*.0193+g*.1192+b*.9505)/1.08883;
  const h=t=>t>.008856?Math.cbrt(t):7.787*t+16/116; x=h(x); y=h(y); z=h(z); return [116*y-16,500*(x-y),200*(y-z)]; }
const dE=(a,b)=>{ const l=a[0]-b[0], m=a[1]-b[1], n=a[2]-b[2]; return l*l+m*m+n*n; };
function colorOf(name,key){ if(PX.mode==='map'){ if(!key||!MAPC[key]) return null; return MAPC[key].map(v=>Math.round(v*220/255)); }
  const d=BTX.block(name,''); if(!d||d.shape==='none') return null; const t=BTX.tex(PX.mode==='wall'?(d.side||d.top):(d.top||d.side)); return t.avg.map(Math.round); }
function texKey(name){ const d=BTX.block(name,''); return d?(PX.mode==='wall'?(d.side||d.top):(d.top||d.side)):null; }
let PAL=[]; // [{name,key,rgb,lab}]
function buildPalette(){ PAL=[]; const seen=new Set();
  for(const s of SETS){ if(!PX.sets[s.id]) continue; for(const [name,key] of s.blocks){ if(seen.has(name)) continue; const rgb=colorOf(name,key); if(!rgb) continue; seen.add(name); PAL.push({name,key,rgb,lab:lab(rgb)}); } }
  // in map mode, blocks with the same map color look the same: keep the first of each color
  if(PX.mode==='map'){ const byKey=new Map(); for(const p of PAL) if(!byKey.has(p.key)) byKey.set(p.key,p); PAL=[...byKey.values()]; } }
function nearest(rgb){ const l=lab(rgb); let best=0, bd=1e18; for(let i=0;i<PAL.length;i++){ const d=dE(l,PAL[i].lab); if(d<bd){ bd=d; best=i; } } return best; }

/* ---------- the picture ---------- */
let IMG=null, imgName='', cur=null; // cur: {w,h,cells:Uint16Array (palette index+1, 0=air), pal:PAL copy, counts}
const cv=$('#pxCanvas'), g=cv.getContext('2d');
function sizeFromImage(){ if(!IMG) return; if(PX.lock){ const ar=IMG.naturalWidth/IMG.naturalHeight; if(PX.mode==='map'&&PX.w===128&&PX.h===128) return; PX.h=Math.max(4,Math.min(256,Math.round(PX.w/ar))); $('#pxH').value=PX.h; } }
function render(){
  buildPalette();
  if(!IMG||!PAL.length){ cur=null; draw(); renderOut(); return; }
  const W=PX.w, H=PX.h, off=document.createElement('canvas'); off.width=W; off.height=H; const og=off.getContext('2d');
  og.imageSmoothingEnabled=true; og.imageSmoothingQuality='high';
  // scale in two steps for big shrinks (looks much better than one jump)
  let src=IMG, sw=IMG.naturalWidth, sh=IMG.naturalHeight;
  while(sw/2>W*2&&sh/2>H*2){ const t=document.createElement('canvas'); t.width=Math.floor(sw/2); t.height=Math.floor(sh/2); const tg=t.getContext('2d'); tg.imageSmoothingEnabled=true; tg.imageSmoothingQuality='high'; tg.drawImage(src,0,0,t.width,t.height); src=t; sw=t.width; sh=t.height; }
  og.drawImage(src,0,0,W,H);
  const px=og.getImageData(0,0,W,H).data, n=W*H, cells=new Uint16Array(n);
  const br=PX.bright, ct=(100+PX.contrast)/100, cf=ct*ct;
  const adj=v=>{ v=(v-128)*cf+128+br; return v<0?0:v>255?255:v; };
  const err=PX.dither?new Float32Array(n*3):null; const counts=new Map();
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x, a=px[i*4+3];
    if(a<128&&PX.trans){ cells[i]=0; continue; }
    let r=px[i*4], gg=px[i*4+1], b=px[i*4+2];
    if(a<255){ const k=a/255; r=r*k+255*(1-k); gg=gg*k+255*(1-k); b=b*k+255*(1-k); }
    r=adj(r); gg=adj(gg); b=adj(b);
    if(err){ r+=err[i*3]; gg+=err[i*3+1]; b+=err[i*3+2]; }
    const c=[r<0?0:r>255?255:r,gg<0?0:gg>255?255:gg,b<0?0:b>255?255:b];
    const k=nearest(c); cells[i]=k+1; counts.set(k,(counts.get(k)||0)+1);
    if(err){ const q=PAL[k].rgb, e=[c[0]-q[0],c[1]-q[1],c[2]-q[2]]; const spread=(dx,dy,f)=>{ const xx=x+dx, yy=y+dy; if(xx<0||xx>=W||yy>=H) return; const j=(yy*W+xx)*3; err[j]+=e[0]*f; err[j+1]+=e[1]*f; err[j+2]+=e[2]*f; };
      spread(1,0,7/20); spread(-1,1,3/20); spread(0,1,5/20); spread(1,1,1/20); } } // 80% of Floyd-Steinberg: smoother, less speckle
  cur={w:W,h:H,cells,pal:PAL.slice(),counts}; draw(); renderOut();
}

/* ---------- preview ---------- */
let hoverCell=null;
function draw(){
  const box=cv.parentElement, Wpx=Math.max(200,box.clientWidth||600);
  $('#pxEmpty').hidden=!!cur;
  if(!cur){ cv.width=Wpx; cv.height=Math.round(Wpx*.6); g.clearRect(0,0,cv.width,cv.height); return; }
  const cell=Math.max(1,Math.floor(Wpx/cur.w)), W=cur.w*cell, H=cur.h*cell; cv.width=W; cv.height=H; cv.style.aspectRatio=cur.w+' / '+cur.h;
  g.imageSmoothingEnabled=false; g.clearRect(0,0,W,H);
  const useTex=PX.mode!=='map'&&cell>=6, keys=cur.pal.map(p=>useTex?texKey(p.name):null);
  for(let y=0;y<cur.h;y++) for(let x=0;x<cur.w;x++){ const v=cur.cells[y*cur.w+x]; if(!v) continue; const p=cur.pal[v-1];
    if(keys[v-1]){ g.drawImage(BTX.canvas(keys[v-1]),x*cell,y*cell,cell,cell); } else { g.fillStyle='rgb('+p.rgb.join(',')+')'; g.fillRect(x*cell,y*cell,cell,cell); } }
  if(PX.mode==='map'&&(cur.w>128||cur.h>128)){ g.strokeStyle='rgba(255,255,255,.8)'; g.lineWidth=2; g.setLineDash([6,4]); for(let x=128;x<cur.w;x+=128){ g.beginPath(); g.moveTo(x*cell,0); g.lineTo(x*cell,H); g.stroke(); } for(let y=128;y<cur.h;y+=128){ g.beginPath(); g.moveTo(0,y*cell); g.lineTo(W,y*cell); g.stroke(); } g.setLineDash([]); }
  if(hoverCell){ g.strokeStyle='#fff'; g.lineWidth=2; g.strokeRect(hoverCell[0]*cell+1,hoverCell[1]*cell+1,cell-2,cell-2); g.strokeStyle='#000'; g.lineWidth=1; g.strokeRect(hoverCell[0]*cell+.5,hoverCell[1]*cell+.5,cell-1,cell-1); }
}
cv.addEventListener('pointermove',e=>{ if(!cur) return; const r=cv.getBoundingClientRect(), x=Math.floor((e.clientX-r.left)/r.width*cur.w), y=Math.floor((e.clientY-r.top)/r.height*cur.h);
  if(x<0||y<0||x>=cur.w||y>=cur.h) return; hoverCell=[x,y]; const v=cur.cells[y*cur.w+x];
  $('#pxRead').textContent=(v?pretty(cur.pal[v-1].name):'Empty (air)')+' · column '+(x+1)+' of '+cur.w+', row '+(y+1)+' of '+cur.h+(PX.mode==='wall'?' from the top':' from the north'); draw(); });
cv.addEventListener('pointerleave',()=>{ hoverCell=null; draw(); });

/* ---------- output: stats, materials, commands, notes ---------- */
function mats(){ if(!cur) return []; return [...cur.counts].map(([k,n])=>[cur.pal[k].name,n]).sort((a,b)=>b[1]-a[1]); }
function renderOut(){
  const st=$('#pxStats');
  if(!cur){ st.innerHTML=''; $('#pxMats').innerHTML=''; $('#pxNotes').innerHTML=''; $('#pxCmdList').innerHTML=''; $('#pxCmdInfo').textContent=''; return; }
  const m=mats(), total=m.reduce((a,x)=>a+x[1],0), maps=Math.ceil(cur.w/128)*Math.ceil(cur.h/128);
  st.innerHTML='<div><span>Size</span><b>'+cur.w+' × '+cur.h+'</b></div><div><span>Blocks</span><b>'+fmt(total)+'</b></div><div><span>Kinds</span><b>'+m.length+'</b></div><div><span>'+(PX.mode==='map'?'Maps':'Stacks')+'</span><b>'+(PX.mode==='map'?maps:fmt(Math.ceil(total/64)))+'</b></div>';
  $('#pxMats').innerHTML=m.map(([k,v])=>'<li><span>'+esc(pretty(k))+'</span><b>'+fmt(v)+(v>=64?' <small>('+stackTxt(v,64)+')</small>':'')+'</b></li>').join('');
  const notes=[];
  if(PX.mode==='map') notes.push('Map colors here are the published map palette at one shade per color. Bedrock draws maps with the same base colors as far as the Minecraft Wiki documents, but this hasn\'t been checked in-game yet, so test a small piece first.');
  else notes.push('Block colors come from this page\'s own textures, which are close to the game\'s but not identical. Hold the real blocks next to each other before you build a big one.');
  if(PX.mode==='map'&&(cur.w>128||cur.h>128)) notes.push('Bigger than one map: the dashed lines show where each 128 × 128 map ends. Each map is a separate item to frame.');
  if(PX.mode==='map') notes.push('To draw the map: stand on the finished art and use an empty map (or a locator map). Maps snap to a 128-block grid, so the Snap button in Build it with commands lines the corner up.');
  if(PX.mode==='wall') notes.push('Rows go from the top down, so the bottom-left block of the picture sits at Left edge X, Bottom Y.');
  if(total>2000) notes.push('That\'s a lot of blocks. The behavior pack builds it all at once in survival-free creative worlds; by hand, print the Blocks needed list and build one row at a time.');
  $('#pxNotes').innerHTML=notes.map(n=>'<li>'+esc(n)+'</li>').join('');
  renderCmds();
}
let cmdParts=[], showAll=false;
function spot(c,r){ // world x,y,z for picture column c (from the left) and row r (from the top)
  const W=cur.w, H=cur.h;
  if(PX.mode!=='wall') return [PX.ox+c,PX.oy,PX.oz+r];
  const y=PX.oy+(H-1-r);
  if(PX.face==='south') return [PX.ox+c,y,PX.oz]; if(PX.face==='north') return [PX.ox-c,y,PX.oz];
  if(PX.face==='east') return [PX.ox,y,PX.oz-c]; return [PX.ox,y,PX.oz+c]; }
function buildCmds(){
  cmdParts=[]; if(!cur) return; const W=cur.w, H=cur.h, part=64;
  for(let c0=0;c0<W;c0+=part){ const c1=Math.min(W-1,c0+part-1), cmds=[];
    for(let r=0;r<H;r++){ let c=c0; while(c<=c1){ const v=cur.cells[r*W+c]; let e=c; while(e+1<=c1&&cur.cells[r*W+e+1]===v) e++;
        if(v){ const a=spot(c,r), b=spot(e,r), name=cur.pal[v-1].name; cmds.push(c===e?'/setblock '+a.join(' ')+' '+name:'/fill '+a.join(' ')+' '+b.join(' ')+' '+name); } c=e+1; } }
    const mid=spot(Math.floor((c0+c1)/2),Math.floor(H/2)); cmdParts.push({c0,c1,cmds,center:mid}); }
}
function renderCmds(){
  buildCmds(); const list=$('#pxCmdList'); if(!cmdParts.length){ list.innerHTML=''; return; }
  const total=cmdParts.reduce((a,p)=>a+p.cmds.length,0);
  $('#pxCmdInfo').textContent=fmt(total)+' commands'+(cmdParts.length>1?' in '+cmdParts.length+' parts of up to 64 columns, so every part is in loaded chunks while you stand in it':'')+'. Each row is drawn with /fill runs, one per stretch of the same block.';
  const sel=$('#pxPart'); $('#pxPartField').hidden=cmdParts.length<2; sel.innerHTML=cmdParts.map((p,i)=>'<option value="'+i+'">Part '+(i+1)+': columns '+(p.c0+1)+' to '+(p.c1+1)+' ('+fmt(p.cmds.length)+' commands)</option>').join('');
  const i=Math.min(cmdParts.length-1,+sel.value||0); sel.value=String(i); const p=cmdParts[i];
  $('#pxTpWrap').hidden=false; $('#pxTp').textContent='/tp @s '+p.center[0]+' '+(p.center[1]+(PX.mode==='wall'?0:2))+' '+p.center[2];
  const lim=showAll?400:12, show=p.cmds.slice(0,lim);
  list.innerHTML=cmdListHTML(show,'pxc')+(p.cmds.length>lim?'<li class="more">'+(showAll?'… and '+fmt(p.cmds.length-lim)+' more in the behavior pack.':'<button type="button" class="linkbtn" id="pxShowAll">Show '+(p.cmds.length>400?'the first 400':'all '+p.cmds.length)+'</button>')+'</li>':'');
}
$('#pxPart').addEventListener('change',()=>{ showAll=false; renderCmds(); });
$('#pxCmdList').addEventListener('click',e=>{ if(e.target.id==='pxShowAll'){ showAll=true; renderCmds(); return; } const b=e.target.closest('[data-pxc]'); if(b){ const p=cmdParts[+$('#pxPart').value||0]; copyText(p.cmds[+b.dataset.pxc],b); b.closest('li').classList.add('done'); } });
$('#pxTpCopy').addEventListener('click',e=>copyText($('#pxTp').textContent,e.currentTarget));
$('#pxPack').addEventListener('click',()=>{
  if(!cur||!cmdParts.length) return; const slug=('pixel_'+(imgName||'art')).toLowerCase().replace(/\.[a-z0-9]+$/,'').replace(/[^a-z0-9_]+/g,'_').replace(/^_|_$/g,'').slice(0,40)||'pixel_art';
  const files=cmdParts.map((p,i)=>({name:'functions/toolkit/'+slug+'/part_'+(i+1)+'.mcfunction',text:p.cmds.map(c=>c.replace(/^\//,'')).join('\n')+'\n'}));
  const lines=cmdParts.map((p,i)=>'/tp @s '+p.center[0]+' '+(p.center[1]+(PX.mode==='wall'?0:2))+' '+p.center[2]+'   then   /function toolkit/'+slug+'/part_'+(i+1));
  const manifest={format_version:2,header:{name:'Toolkit: pixel art '+cur.w+'x'+cur.h,description:'Made with Bedrock Toolkit. Run /function toolkit/'+slug+'/part_1 and so on.',uuid:uuid(),version:[1,0,0],min_engine_version:[1,21,40]},modules:[{type:'data',uuid:uuid(),version:[1,0,0]}]};
  files.unshift({name:'manifest.json',text:JSON.stringify(manifest,null,2)});
  const blob=zipStore(files), a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='toolkit-'+slug+'.mcpack'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  $('#pxPackMsg').innerHTML='Open the downloaded file to import it into Minecraft, then turn the pack on under Behavior Packs in your world\'s settings (this turns off achievements for that world). '+(cmdParts.length>1?'Go to each part with its /tp and run:':'Stand near the spot and run:')+'<br><code class="mini">'+lines.map(esc).join('<br>')+'</code>';
});

/* ---------- layout hand-off (World Viewer) and files ---------- */
function toLayout(){
  const W=cur.w, H=cur.h; let L;
  if(PX.mode==='wall'){ L=LGEN.makeLayout(W,H,1); for(let r=0;r<H;r++) for(let c=0;c<W;c++){ const v=cur.cells[r*W+c]; if(v) L.set(c,H-1-r,0,cur.pal[v-1].name); }
    const turns={south:0,west:1,north:2,east:3}[PX.face]||0; if(turns) L=LGEN.rotate(L,turns); }
  else { L=LGEN.makeLayout(W,1,H); for(let r=0;r<H;r++) for(let c=0;c<W;c++){ const v=cur.cells[r*W+c]; if(v) L.set(c,0,r,cur.pal[v-1].name); } }
  return LGEN.pack(L,{type:'bedrock-toolkit-layout',name:(PX.mode==='map'?'Map art ':'Pixel art ')+W+'×'+H+(imgName?' · '+imgName:''),kind:'pixel',ground:0,created:Date.now()});
}
$('#pxSave').addEventListener('click',()=>{ if(!cur) return; const o=toLayout(), blob=new Blob([JSON.stringify(o)],{type:'application/json'}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=(o.name.replace(/[^A-Za-z0-9 _-]+/g,'').replace(/\s+/g,'-').toLowerCase()||'pixel-art')+'.layout.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  $('#pxMsg').textContent='Saved. In the World Viewer, use Add a layout file to place it.'; });
$('#pxToViewer').addEventListener('click',()=>{
  if(!cur){ $('#pxMsg').textContent='Choose a picture first.'; return; } const o=toLayout(), id='L'+Date.now().toString(36); o.id=id;
  let list; try{ list=JSON.parse(localStorage.getItem('bt.layouts')||'[]'); }catch(e){ list=[]; } if(!Array.isArray(list)) list=[];
  list.unshift(o); while(list.length>6) list.pop();
  let ok=false; for(let n=list.length;n>=1&&!ok;n--){ try{ localStorage.setItem('bt.layouts',JSON.stringify(list.slice(0,n))); ok=true; }catch(e){} }
  if(!ok){ $('#pxMsg').textContent='This picture is too big to hand over directly. Use Download layout file, then open it in the World Viewer.'; return; }
  const w=window.open('World%20Viewer.html#layout='+id,'_blank');
  $('#pxMsg').textContent=w?'Opened the World Viewer in a new tab. The art is in its Layouts list.':'Open World Viewer.html from the same folder as this file. The art is waiting in its Layouts list.';
});
$('#pxToMats').addEventListener('click',()=>{ if(!cur) return; let n=0; for(const [id,v] of mats()){ const ex=matLines.find(l=>l[0]===id); if(ex) ex[1]+=v; else matLines.push([id,v]); n++; } renderMats(); $('#pxMsg').textContent='Added '+n+' kinds of block to Raw materials below.'; });
$('#pxPng').addEventListener('click',()=>{ if(!cur) return; const a=document.createElement('a'); a.download='pixel-art-'+cur.w+'x'+cur.h+'.png'; a.href=cv.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove(); });

/* ---------- loading pictures ---------- */
function loadFile(file){ if(!file||!/^image\//.test(file.type)){ $('#pxMsg').textContent='That isn\'t a picture file.'; return; }
  const url=URL.createObjectURL(file), im=new Image(); im.onload=()=>{ IMG=im; imgName=file.name; $('#pxFileName').textContent=file.name+' · '+im.naturalWidth+' × '+im.naturalHeight+' pixels'; sizeFromImage(); render(); URL.revokeObjectURL(url); };
  im.onerror=()=>{ $('#pxMsg').textContent='Couldn\'t read that picture.'; URL.revokeObjectURL(url); }; im.src=url; }
$('#pxFile').addEventListener('change',e=>loadFile(e.target.files[0]));
const drop=$('#pxDrop');
['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{ e.preventDefault(); drop.classList.add('over'); }));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{ e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop',e=>{ const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0]; if(f) loadFile(f); });
document.addEventListener('paste',e=>{ if(!$('#panel-build')||$('#panel-build').hidden) return; const it=[...(e.clipboardData&&e.clipboardData.items||[])].find(i=>/^image\//.test(i.type)); if(it){ const f=it.getAsFile(); if(f){ f.name||(imgName='pasted'); loadFile(f); } } });
$('#pxSample').addEventListener('click',()=>{ // a little landscape drawn here, so there is nothing to download
  const c=document.createElement('canvas'); c.width=256; c.height=192; const x=c.getContext('2d');
  const sky=x.createLinearGradient(0,0,0,130); sky.addColorStop(0,'#2b3f8f'); sky.addColorStop(.55,'#e2736a'); sky.addColorStop(1,'#f6c27a'); x.fillStyle=sky; x.fillRect(0,0,256,192);
  x.fillStyle='#ffd27a'; x.beginPath(); x.arc(176,112,34,0,Math.PI*2); x.fill(); x.fillStyle='#fff1b8'; x.beginPath(); x.arc(176,112,22,0,Math.PI*2); x.fill();
  x.fillStyle='#4e6b3a'; x.beginPath(); x.moveTo(0,150); for(let i=0;i<=256;i+=8) x.lineTo(i,140+Math.sin(i/22)*10+Math.sin(i/7)*3); x.lineTo(256,192); x.lineTo(0,192); x.fill();
  x.fillStyle='#2f4a2a'; x.beginPath(); x.moveTo(0,170); for(let i=0;i<=256;i+=8) x.lineTo(i,160+Math.cos(i/30)*9); x.lineTo(256,192); x.lineTo(0,192); x.fill();
  x.fillStyle='#1d2a1b'; for(let i=0;i<9;i++){ const tx=18+i*28, h=18+(i%3)*8; x.beginPath(); x.moveTo(tx,172); x.lineTo(tx+9,172-h); x.lineTo(tx+18,172); x.fill(); x.fillRect(tx+8,172,2,6); }
  const im=new Image(); im.onload=()=>{ IMG=im; imgName='sunset'; $('#pxFileName').textContent='Sample: a sunset over hills, 256 × 192 pixels.'; sizeFromImage(); render(); }; im.src=c.toDataURL();
});

/* ---------- form ---------- */
function fillPx(){
  segPick('pxMode','pm',PX.mode); $('#pxModeHint').textContent=MODE_HINT[PX.mode];
  $('#pxW').value=PX.w; $('#pxH').value=PX.h; $('#pxLock').checked=PX.lock; $('#pxDither').checked=PX.dither; $('#pxBright').value=PX.bright; $('#pxContrast').value=PX.contrast; $('#pxTrans').checked=PX.trans;
  $('#pxOneMap').hidden=PX.mode!=='map'; $('#pxSnapRow').hidden=PX.mode!=='map'; $('#pxFaceField').hidden=PX.mode!=='wall'; $('#pxFace').value=PX.face;
  $('#pxOx').value=PX.ox; $('#pxOy').value=PX.oy; $('#pxOz').value=PX.oz;
  $('#pxOxL').textContent=PX.mode==='wall'?(PX.face==='south'||PX.face==='north'?'Left edge X':'X'):'West edge X';
  $('#pxOyL').textContent=PX.mode==='wall'?'Bottom Y':'Y (the blocks\' height)';
  $('#pxOzL').textContent=PX.mode==='wall'?(PX.face==='east'||PX.face==='west'?'Left edge Z':'Z'):'North edge Z';
  $('#pxSets').innerHTML=SETS.map(s=>'<label class="check"><input type="checkbox" data-pxset="'+s.id+'"'+(PX.sets[s.id]?' checked':'')+'><span>'+esc(s.label)+'<small>'+esc(s.note)+'</small></span></label>').join('');
}
$$('#pxMode [data-pm]').forEach(b=>b.addEventListener('click',()=>{ PX.mode=b.dataset.pm; if(PX.mode==='map'&&PX.lock&&IMG) sizeFromImage(); fillPx(); savePx(); render(); }));
$('#pxSets').addEventListener('change',e=>{ const c=e.target.closest('[data-pxset]'); if(!c) return; PX.sets[c.dataset.pxset]=c.checked; if(!Object.values(PX.sets).some(Boolean)){ PX.sets[c.dataset.pxset]=true; c.checked=true; $('#pxMsg').textContent='Keep at least one set of blocks.'; } savePx(); render(); });
let pxTimer=null; const soon=()=>{ clearTimeout(pxTimer); pxTimer=setTimeout(render,120); };
$('#pxW').addEventListener('input',()=>{ const v=Math.max(4,Math.min(256,parseInt($('#pxW').value,10)||64)); PX.w=v; if(PX.lock&&IMG){ PX.h=Math.max(4,Math.min(256,Math.round(v*IMG.naturalHeight/IMG.naturalWidth))); $('#pxH').value=PX.h; } savePx(); soon(); });
$('#pxH').addEventListener('input',()=>{ const v=Math.max(4,Math.min(256,parseInt($('#pxH').value,10)||64)); PX.h=v; if(PX.lock&&IMG){ PX.w=Math.max(4,Math.min(256,Math.round(v*IMG.naturalWidth/IMG.naturalHeight))); $('#pxW').value=PX.w; } savePx(); soon(); });
$('#pxLock').addEventListener('change',()=>{ PX.lock=$('#pxLock').checked; if(PX.lock) sizeFromImage(); savePx(); soon(); });
$('#pxOneMap').addEventListener('click',()=>{ PX.w=128; PX.h=128; PX.lock=false; fillPx(); savePx(); render(); });
$('#pxDither').addEventListener('change',()=>{ PX.dither=$('#pxDither').checked; savePx(); render(); });
$('#pxBright').addEventListener('input',()=>{ PX.bright=+$('#pxBright').value; savePx(); soon(); });
$('#pxContrast').addEventListener('input',()=>{ PX.contrast=+$('#pxContrast').value; savePx(); soon(); });
$('#pxTrans').addEventListener('change',()=>{ PX.trans=$('#pxTrans').checked; savePx(); render(); });
$('#pxFace').addEventListener('change',()=>{ PX.face=$('#pxFace').value; fillPx(); savePx(); renderCmds(); });
['pxOx','pxOy','pxOz'].forEach(id=>$('#'+id).addEventListener('input',()=>{ PX[id.slice(2).toLowerCase()]=parseInt($('#'+id).value,10)||0; savePx(); renderCmds(); }));
$('#pxSnap').addEventListener('click',()=>{ const snap=v=>64+128*Math.round((v-64)/128); PX.ox=snap(PX.ox); PX.oz=snap(PX.oz); $('#pxOx').value=PX.ox; $('#pxOz').value=PX.oz; savePx(); renderCmds(); $('#pxMsg').textContent='Corner moved to X '+PX.ox+', Z '+PX.oz+', a map edge.'; });
fillPx();
if('ResizeObserver' in window) new ResizeObserver(()=>draw()).observe(cv.parentElement); else window.addEventListener('resize',draw);
})();
