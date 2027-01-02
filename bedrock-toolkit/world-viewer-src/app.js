/* ---------- World Viewer ----------
   Reads a Bedrock or Java world in a Web Worker (worldread.js), draws a top-down map from the highest block in each
   column, opens any area in 3D (voxel3d.js), measures, and places cities and mazes (layoutgen.js). */
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-US');
const pretty=id=>{ const s=String(id).replace(/^minecraft:/,'').replace(/_/g,' '); return s.charAt(0).toUpperCase()+s.slice(1); };
const cssVar=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function store(k,v){ try{ if(v===undefined){ const r=localStorage.getItem(k); return r?JSON.parse(r):null; } localStorage.setItem(k,JSON.stringify(v)); }catch(e){ return null; } }
function copyText(text,btn){ const old=btn.textContent, done=m=>{ btn.textContent=m; setTimeout(()=>{ btn.textContent=old; },1400); };
  const fb=()=>{ const ta=document.createElement('textarea'); ta.value=text; ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); let ok=false; try{ ok=document.execCommand('copy'); }catch(e){} ta.remove(); done(ok?'Copied':'Select and copy'); };
  try{ navigator.clipboard.writeText(text).then(()=>done('Copied'),fb); }catch(e){ fb(); } }
const BIOME_NAMES={0:'Ocean',1:'Plains',2:'Desert',3:'Windswept hills',4:'Forest',5:'Taiga',6:'Swamp',7:'River',8:'Nether wastes',9:'The End',10:'Legacy frozen ocean',11:'Frozen river',12:'Snowy plains',13:'Snowy mountains',14:'Mushroom fields',15:'Mushroom shore',16:'Beach',17:'Desert hills',18:'Wooded hills',19:'Taiga hills',20:'Mountain edge',21:'Jungle',22:'Jungle hills',23:'Sparse jungle',24:'Deep ocean',25:'Stony shore',26:'Snowy beach',27:'Birch forest',28:'Birch forest hills',29:'Dark forest',30:'Snowy taiga',31:'Snowy taiga hills',32:'Old growth pine taiga',33:'Giant tree taiga hills',34:'Windswept forest',35:'Savanna',36:'Savanna plateau',37:'Badlands',38:'Wooded badlands',39:'Badlands plateau',40:'Warm ocean',41:'Deep warm ocean',42:'Lukewarm ocean',43:'Deep lukewarm ocean',44:'Cold ocean',45:'Deep cold ocean',46:'Frozen ocean',47:'Deep frozen ocean',48:'Bamboo jungle',49:'Bamboo jungle hills',129:'Sunflower plains',130:'Desert lakes',131:'Windswept gravelly hills',132:'Flower forest',133:'Taiga mountains',134:'Swamp hills',140:'Ice spikes',149:'Modified jungle',151:'Modified jungle edge',155:'Old growth birch forest',156:'Tall birch hills',157:'Dark forest hills',158:'Snowy taiga mountains',160:'Old growth spruce taiga',161:'Giant spruce taiga hills',162:'Windswept gravelly hills+',163:'Windswept savanna',164:'Shattered savanna plateau',165:'Eroded badlands',166:'Modified wooded badlands',167:'Modified badlands plateau',178:'Soul sand valley',179:'Crimson forest',180:'Warped forest',181:'Basalt deltas',182:'Jagged peaks',183:'Frozen peaks',184:'Snowy slopes',185:'Grove',186:'Meadow',187:'Lush caves',188:'Dripstone caves',189:'Stony peaks',190:'Deep dark',191:'Mangrove swamp',192:'Cherry grove',193:'Pale garden'};
const DIMS=['Overworld','Nether','End'];
// the edition picked on the toolkit (or here): help text, and which commands the sample land gets. Worlds open either way.
let JAVA=document.documentElement.getAttribute('data-edition')==='java';
const NONE=-32768;

/* ---------- the reader runs in a worker when it can ---------- */
function makeHandler(WR,send){
  let W=null; const td=new TextDecoder();
  const bytesOf=async f=>f.bytes||new Uint8Array(await f.file.arrayBuffer());
  // a Java world's files are read in pieces when needed: [{name, size, read(offset,length)}]
  const javaFiles=(entries,zip)=>entries.filter(e=>WR.isJavaFile(e.name)).map(e=>{
    if(e.file) return {name:e.name,size:e.file.size,read:async(o,n)=>new Uint8Array(await e.file.slice(o,o+n).arrayBuffer())};
    if(e.bytes) return {name:e.name,size:e.bytes.length,read:async(o,n)=>e.bytes.subarray(o,o+n)};
    // inside a zip: unpack the file on first use, and keep the last few
    return {name:e.name,size:e.zip.usize,read:async(o,n)=>{ let b=zip.cache.get(e.name); if(!b){ b=await WR.zipRead(zip.readAt,e.zip); zip.cache.set(e.name,b); if(zip.cache.size>6) zip.cache.delete(zip.cache.keys().next().value); } return b.subarray(o,o+n); }};
  });
  const bounds=dims=>dims.map(s=>{ if(!s.size) return null; let a=1e9,b=-1e9,c=1e9,d=-1e9; for(const k of s){ const i=k.indexOf(','), x=+k.slice(0,i), z=+k.slice(i+1); if(x<a)a=x; if(x>b)b=x; if(z<c)c=z; if(z>d)d=z; } return [a,c,b,d]; });
  return async function(m){ try{
    if(m.op==='open'){
      let entries=m.files.map(f=>({name:(f.path||f.name).replace(/\\/g,'/'),file:f.file})), zip=null;
      if(entries.length===1&&/\.(mcworld|zip)$/i.test(entries[0].name)){ const file=entries[0].file;
        const readAt=async(o,n)=>new Uint8Array(await file.slice(o,o+n).arrayBuffer());
        send({op:'progress',id:m.id,p:0,t:'Unpacking '+entries[0].name});
        const list=(await WR.zipList(readAt,file.size)).filter(e=>!/\/$/.test(e.name));
        if(!list.some(e=>/(^|\/)db\/[^/]+$/i.test(e.name))&&list.some(e=>WR.isJavaFile(e.name))){ zip={readAt,cache:new Map()}; entries=list.map(e=>({name:e.name,zip:e})); }
        else {
        const want=list.filter(e=>/(^|\/)(db\/[^/]+|level\.dat|levelname\.txt)$/i.test(e.name)); let done=0;
        entries=[]; for(const e of want){ entries.push({name:e.name,bytes:await WR.zipRead(readAt,e)}); done+=e.csize; send({op:'progress',id:m.id,p:.25*done/Math.max(1,want.reduce((a,b)=>a+b.csize,0)),t:'Unpacking '+e.name.split('/').pop()}); } } }
      const dbe=entries.filter(f=>/(^|\/)db\/[^/]+$/i.test(f.name)&&/\.(ldb|sst|log)$/i.test(f.name));
      if(!dbe.length&&entries.some(e=>{ const r=WR.javaRegionPath(e.name); return r&&r.kind==='region'; })){
        const files=javaFiles(entries,zip);
        W=await WR.openJava(files,(p,t)=>send({op:'progress',id:m.id,p:p*.5,t}));
        send({op:'progress',id:m.id,p:.5,t:'Reading level.dat and portals'});
        const info=await WR.javaInfo(W,files); info.bounds=bounds(W.dims);
        send({op:'opened',id:m.id,info}); return;
      }
      if(!dbe.length) throw new Error('There\'s no world in what you picked. For Bedrock, pick a .mcworld file or the world\'s folder (it has a db folder inside). For Java, pick the world\'s folder from .minecraft\\saves (it has level.dat and a region folder inside).');
      const db=[]; for(const f of dbe) db.push({name:f.name.split('/').pop(),bytes:await bytesOf(f)});
      const ld=entries.find(f=>/(^|\/)level\.dat$/i.test(f.name)), ln=entries.find(f=>/(^|\/)levelname\.txt$/i.test(f.name));
      W=WR.openWorld(db,(p,t)=>send({op:'progress',id:m.id,p:.25+p*1.3,t}));
      const info=WR.worldInfo(W,ld?await bytesOf(ld):null,ln?td.decode(await bytesOf(ln)).trim():'');
      info.edition='bedrock'; info.bounds=bounds(W.dims);
      send({op:'opened',id:m.id,info});
    } else if(m.op==='map'){
      const r=await (W.java?WR.javaSurfaceMap:WR.surfaceMap)(W,m.dim,m.cut,(p,t)=>send({op:'progress',id:m.id,p,t}));
      send({op:'map',id:m.id,r,names:W.palette.names.slice(),states:W.palette.states.slice()},[r.cx.buffer,r.cz.buffer,r.top.buffer,r.id.buffer,r.depth.buffer,r.biome.buffer]);
    } else if(m.op==='volume'){
      const r=await (W.java?WR.javaReadVolume:WR.readVolume)(W,m.dim,m.x0,m.z0,m.x1,m.z1,m.y0,m.y1);
      send({op:'volume',id:m.id,r,names:W.palette.names.slice(),states:W.palette.states.slice()},[r.vol.buffer]);
    }
  }catch(err){ send({op:'error',id:m.id,message:String(err&&err.message||err)}); } };
}
const SRC={w:null,local:null,seq:0,wait:new Map(),onProgress:null};
function startReader(){
  if(SRC.w||SRC.local) return;
  try{
    const code=document.getElementById('wr-src').textContent+'\n;const __h=('+makeHandler.toString()+')(WR,(m,t)=>self.postMessage(m,t||[]));self.onmessage=e=>__h(e.data);';
    SRC.w=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
    SRC.w.onmessage=e=>gotMsg(e.data); SRC.w.onerror=e=>{ e.preventDefault&&e.preventDefault(); try{ SRC.w.terminate(); }catch(x){} useLocal(); for(const w of SRC.wait.values()) SRC.local(w.msg); };
  }catch(e){ useLocal(); }
}
function useLocal(){ SRC.w=null; SRC.local=makeHandler(WR,m=>setTimeout(()=>gotMsg(m),0)); }
function gotMsg(m){ if(m.op==='progress'){ progress(m.p,m.t); return; } const w=SRC.wait.get(m.id); if(!w) return; SRC.wait.delete(m.id); if(m.op==='error') w.no(new Error(m.message)); else w.ok(m); }
function ask(op,o){ const id=++SRC.seq; return new Promise((ok,no)=>{ const msg=Object.assign({op,id},o); SRC.wait.set(id,{ok,no,msg});
  if(S.demo){ setTimeout(()=>{ try{ gotMsg(DEMO.handle(msg)); }catch(err){ gotMsg({op:'error',id,message:err.message}); } },0); return; }
  if(SRC.w) SRC.w.postMessage(msg); else SRC.local(msg); }); }

/* ---------- a made-up sample world, so the page works without a world file ---------- */
const DEMO=(()=>{
  const names=['minecraft:air','minecraft:stone','minecraft:dirt','minecraft:grass_block','minecraft:sand','minecraft:water','minecraft:oak_log','minecraft:oak_leaves','minecraft:snow','minecraft:gravel','minecraft:birch_log','minecraft:birch_leaves'];
  const states=['','','','','','liquid_depth=0','pillar_axis=y','','','','pillar_axis=y',''];
  const R=16, SEA=62;
  const hsh=(x,z)=>{ let h=Math.imul(x|0,374761393)^Math.imul(z|0,668265263); h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
  const sm=t=>t*t*(3-2*t);
  const vn=(x,z,s)=>{ const X=Math.floor(x/s), Z=Math.floor(z/s), fx=sm(x/s-X), fz=sm(z/s-Z); const a=hsh(X,Z), b=hsh(X+1,Z), c=hsh(X,Z+1), d=hsh(X+1,Z+1); return a+(b-a)*fx+(c-a)*fz+(a-b-c+d)*fx*fz; };
  const H=new Map();
  const height=(x,z)=>{ const k=x+','+z; let h=H.get(k); if(h!==undefined) return h; const n=vn(x,z,96)*.6+vn(x,z,40)*.3+vn(x,z,13)*.1, m=vn(x+999,z-333,220);
    h=Math.round(50+n*30+(m>.62?(m-.62)*90:0)-(Math.abs(vn(x-4000,z,70)-.5)<.03?6:0)); if(H.size>600000) H.clear(); H.set(k,h); return h; };
  const tree=(x,z)=>{ const h=height(x,z); return h>SEA+1&&h<88&&hsh(x*3+7,z*5-11)<.018&&vn(x+50,z+50,60)>.45?(hsh(x,z+1)<.3?2:1):0; };
  function column(x,z){ // [top, id, depth, biome]
    const h=height(x,z);
    for(let a=-2;a<=2;a++) for(let b=-2;b<=2;b++){ const t=tree(x+a,z+b); if(!t) continue; const th=height(x+a,z+b)+5; if(Math.abs(a)+Math.abs(b)<=3) return [th+(a||b?0:1),t===2?11:7,0,t===2?27:4]; }
    if(h<SEA) return [SEA,5,SEA-h,h<SEA-8?24:0];
    const id=h<=SEA+1?4:h>92?8:h>84?1:3; return [h,id,0,h<=SEA+1?16:h>84?3:1];
  }
  function handle(m){
    if(m.op==='open'){ const sh=height(0,0); return {op:'opened',id:m.id,info:{name:'Sample land (made up)',seed:null,version:null,spawn:[0,Math.max(sh,SEA)+1,0],player:{pos:[8,Math.max(height(8,8),SEA)+1,8],dim:0},portals:[],chunks:[(2*R)*(2*R),0,0],errors:0,bounds:[[-R,-R,R-1,R-1],null,null],demo:true}}; }
    if(m.op==='map'){ if(m.dim) return {op:'map',id:m.id,r:{cx:new Int32Array(0),cz:new Int32Array(0),top:new Int16Array(0),id:new Uint16Array(0),depth:new Uint8Array(0),biome:new Int16Array(0),n:0},names,states};
      const n=4*R*R, cx=new Int32Array(n), cz=new Int32Array(n), top=new Int16Array(n*256), id=new Uint16Array(n*256), depth=new Uint8Array(n*256), biome=new Int16Array(n*256); let i=0;
      for(let a=-R;a<R;a++) for(let b=-R;b<R;b++,i++){ cx[i]=a; cz[i]=b; for(let c=0;c<256;c++){ const x=a*16+(c&15), z=b*16+(c>>4), col=column(x,z); top[i*256+c]=col[0]; id[i*256+c]=col[1]; depth[i*256+c]=col[2]; biome[i*256+c]=col[3]; } }
      return {op:'map',id:m.id,r:{cx,cz,top,id,depth,biome,n},names,states}; }
    if(m.op==='volume'){ const SX=m.x1-m.x0+1, SY=m.y1-m.y0+1, SZ=m.z1-m.z0+1, vol=new Uint16Array(SX*SY*SZ);
      const set=(x,y,z,v)=>{ x-=m.x0; y-=m.y0; z-=m.z0; if(x>=0&&y>=0&&z>=0&&x<SX&&y<SY&&z<SZ) vol[(y*SZ+z)*SX+x]=v; };
      for(let z=m.z0;z<=m.z1;z++) for(let x=m.x0;x<=m.x1;x++){ if(x<-R*16||z<-R*16||x>=R*16||z>=R*16) continue; const h=height(x,z);
        for(let y=Math.max(m.y0,h-40);y<=Math.min(m.y1,Math.max(h,SEA));y++){ let v=0; if(y<h-3) v=1; else if(y<h) v=h<=SEA+1?4:2; else if(y===h) v=h<SEA?(h<SEA-4?9:4):h<=SEA+1?4:h>92?8:h>84?1:3; else if(y<=SEA) v=5; if(v) set(x,y,z,v); } }
      for(let z=m.z0-2;z<=m.z1+2;z++) for(let x=m.x0-2;x<=m.x1+2;x++){ const t=tree(x,z); if(!t) continue; const h=height(x,z), log=t===2?10:6, lf=t===2?11:7;
        for(let y=h+1;y<=h+5;y++) set(x,y,z,log); for(let y=h+4;y<=h+6;y++){ const r=y>=h+6?1:2; for(let a=-r;a<=r;a++) for(let b=-r;b<=r;b++){ if((a||b)&&Math.abs(a)+Math.abs(b)<=r+1&&!(Math.abs(a)===2&&Math.abs(b)===2)) set(x+a,y,z+b,lf); } } set(x,h+6,z,lf); }
      return {op:'volume',id:m.id,r:{vol,SX,SY,SZ},names,states}; }
  }
  return {handle,height};
})();

/* ---------- state ---------- */
const S={info:null,dim:0,map:null,view:{k:1,x:0,z:0},tool:'move',mode:'map',meas:[],measA:null,area:null,place:null,hover:null,demo:false,cut:null,layouts:[],busy:false,vol:null};
const cv=$('#map'), g=cv.getContext('2d');

/* ---------- opening a world ---------- */
function progress(p,t){ const box=$('#prog'); if(p===null){ box.hidden=true; return; } box.hidden=false; $('#progBar').style.width=Math.round(Math.max(0,Math.min(1,p))*100)+'%'; if(t) $('#progText').textContent=t; }
async function openFiles(list){
  const files=[...list].filter(f=>{ const p=(f.webkitRelativePath||f.relPath||f.name).replace(/\\/g,'/'); return /\.(mcworld|zip)$/i.test(p)||/(^|\/)(db\/[^/]+|level\.dat|levelname\.txt)$/i.test(p)||WR.isJavaFile(p); });
  if(!files.length){ showOpenErr(JAVA?'That doesn\'t look like a Java world. Pick the world\'s folder from .minecraft\\saves (it has level.dat and a region folder inside), or a .zip of it.':'That doesn\'t look like a Bedrock world. Pick a .mcworld file, or the world\'s folder (it has a db folder and level.dat inside).'); return; }
  S.demo=false; startReader(); await openWith(files.map(f=>({name:f.name,path:f.webkitRelativePath||f.relPath||f.name,file:f})));
}
async function openWith(files){
  showOpenErr(''); $('#open').hidden=true; $('#app').hidden=false; progress(0,'Opening the world…'); S.busy=true;
  try{
    const r=await ask('open',{files}); S.info=r.info; S.meas=[]; S.measA=null; S.area=null; S.mode='map'; setMode('map');
    const pd=S.info.player&&S.info.player.dim; S.dim=Number.isFinite(pd)&&S.info.bounds[pd]?pd:0;
    renderInfo(); await loadMap(true);
  }catch(err){ progress(null); $('#open').hidden=false; $('#app').hidden=true; showOpenErr(err.message); }
  S.busy=false;
}
function showOpenErr(t){ const e=$('#openErr'); e.textContent=t; e.hidden=!t; }
async function loadMap(center){
  progress(0,'Drawing the '+DIMS[S.dim]+' map…'); S.busy=true;
  try{
    const r=await ask('map',{dim:S.dim,cut:S.cut});
    setMap(r); progress(null);
    if(center){ const b=S.info.bounds[S.dim], W=cv.clientWidth||900, H=cv.clientHeight||600;
      if(b&&(b[2]-b[0]+1)*16<=9000&&(b[3]-b[1]+1)*16<=9000){ const sw=(b[2]-b[0]+1)*16, sh=(b[3]-b[1]+1)*16; centerOn([(b[0]+b[2]+1)*8,(b[1]+b[3]+1)*8],Math.max(.05,Math.min(3,Math.min((W-60)/sw,(H-30)/sh)))); }
      else centerOn(defaultCenter(),1); }
    renderSide(); draw();
    $('#mapEmpty').hidden=S.map.r.n>0;
  }catch(err){ progress(null); $('#mapEmpty').hidden=false; $('#mapEmpty').textContent=err.message; }
  S.busy=false;
}
function defaultCenter(){ const p=S.info.player; if(p&&p.dim===S.dim) return [p.pos[0],p.pos[2]]; if(S.dim===0&&S.info.spawn&&S.info.spawn[1]<32000) return [S.info.spawn[0],S.info.spawn[2]];
  const b=S.info.bounds[S.dim]; return b?[(b[0]+b[2]+1)*8,(b[1]+b[3]+1)*8]:[0,0]; }

/* ---------- map data ---------- */
function setMap(m){
  const r=m.r, chunks=new Map(); for(let i=0;i<r.n;i++) chunks.set(r.cx[i]+','+r.cz[i],i);
  const regions=new Map(); for(let i=0;i<r.n;i++){ const k=(r.cx[i]>>5)+','+(r.cz[i]>>5); let a=regions.get(k); if(!a){ a=[]; regions.set(k,a); } a.push(i); }
  S.map={r,chunks,names:m.names,states:m.states,colors:new Map(),descs:[],regionChunks:regions,regionImg:new Map(),chunkImg:new Map()};
}
function col(x,z){ const i=S.map.chunks.get((x>>4)+','+(z>>4)); return i===undefined?-1:i*256+((z&15)<<4)+(x&15); }
function topAt(x,z){ const i=col(x,z); return i<0?NONE:S.map.r.top[i]; }
function colorOf(id,b){ const key=id*4096+(b+1); let c=S.map.colors.get(key); if(!c){ c=BTX.mapColor(S.map.names[id],S.map.states[id],b<0?undefined:b)||[110,110,110]; S.map.colors.set(key,c); } return c; }
function descOf(id){ let d=S.map.descs[id]; if(!d){ d=BTX.block(S.map.names[id],S.map.states[id]); S.map.descs[id]=d; } return d; }
function texOf(d){ if(!d||d.shape==='none') return null; return d.axis&&d.axis!=='y'?(d.side||d.top):(d.top||d.side); }
function shadeAt(i,x,z){ // hillshade from the north-west, and water depth
  const r=S.map.r, t=r.top[i]; let f=1; const j=col(x-1,z-1); if(j>=0&&r.top[j]!==NONE) f=1+Math.max(-4,Math.min(4,t-r.top[j]))*.075; return f; }
const RS=512;
function regionImg(rx,rz){
  const key=rx+','+rz; let c=S.map.regionImg.get(key); if(c!==undefined) return c;
  const list=S.map.regionChunks.get(key); if(!list){ S.map.regionImg.set(key,null); return null; }
  c=document.createElement('canvas'); c.width=RS; c.height=RS; const gg=c.getContext('2d'), img=gg.createImageData(RS,RS), d=img.data, r=S.map.r;
  for(const i of list){ const bx=(r.cx[i]-rx*32)*16, bz=(r.cz[i]-rz*32)*16;
    for(let cc=0;cc<256;cc++){ const k=i*256+cc, t=r.top[k]; if(t===NONE) continue; const lx=cc&15, lz=cc>>4, x=r.cx[i]*16+lx, z=r.cz[i]*16+lz;
      const base=colorOf(r.id[k],r.biome[k]), f=shadeAt(k,x,z); let R=base[0]*f, G=base[1]*f, B=base[2]*f; const dep=r.depth[k];
      if(dep){ const w=Math.min(1,dep/16); R*=1-w*.55; G*=1-w*.4; B*=1-w*.2; }
      const o=((bz+lz)*RS+bx+lx)*4; d[o]=R; d[o+1]=G; d[o+2]=B; d[o+3]=255; } }
  gg.putImageData(img,0,0); S.map.regionImg.set(key,c); return c;
}
function chunkImg(i){ // 16 px per block, for close zoom
  let c=S.map.chunkImg.get(i); if(c){ S.map.chunkImg.delete(i); S.map.chunkImg.set(i,c); return c; }
  c=document.createElement('canvas'); c.width=256; c.height=256; const gg=c.getContext('2d'), r=S.map.r; gg.imageSmoothingEnabled=false;
  for(let cc=0;cc<256;cc++){ const k=i*256+cc, t=r.top[k]; if(t===NONE) continue; const lx=cc&15, lz=cc>>4, x=r.cx[i]*16+lx, z=r.cz[i]*16+lz;
    const d=descOf(r.id[k]), tx=texOf(d);
    if(tx){ gg.drawImage(BTX.canvas(tx),lx*16,lz*16,16,16); if(d.tint&&r.biome[k]>=0&&r.biome[k]!==1){ const a=BTX.tint(d.tint,r.biome[k]), b=BTX.tint(d.tint,1); gg.globalCompositeOperation='multiply'; gg.fillStyle='rgb('+[0,1,2].map(q=>Math.min(255,Math.round(255*a[q]/(b[q]||1)))).join(',')+')'; gg.fillRect(lx*16,lz*16,16,16); gg.globalCompositeOperation='source-over'; } }
    else { const cl=colorOf(r.id[k],r.biome[k]); gg.fillStyle='rgb('+cl.map(Math.round).join(',')+')'; gg.fillRect(lx*16,lz*16,16,16); }
    const f=shadeAt(k,x,z), dep=r.depth[k];
    if(f<1){ gg.fillStyle='rgba(0,0,0,'+((1-f)*.9).toFixed(3)+')'; gg.fillRect(lx*16,lz*16,16,16); } else if(f>1){ gg.fillStyle='rgba(255,255,255,'+((f-1)*.6).toFixed(3)+')'; gg.fillRect(lx*16,lz*16,16,16); }
    if(dep){ gg.fillStyle='rgba(8,30,70,'+Math.min(.6,dep/22).toFixed(3)+')'; gg.fillRect(lx*16,lz*16,16,16); } }
  S.map.chunkImg.set(i,c); if(S.map.chunkImg.size>320) S.map.chunkImg.delete(S.map.chunkImg.keys().next().value); return c;
}

/* ---------- drawing the map ---------- */
let rafId=0; function draw(){ if(!rafId) rafId=requestAnimationFrame(paint); }
const sx=x=>(x-S.view.x)*S.view.k, sz=z=>(z-S.view.z)*S.view.k;
function paint(){
  rafId=0; if(S.mode!=='map'||!S.map) return;
  const dpr=Math.min(2,window.devicePixelRatio||1), W=cv.clientWidth, H=cv.clientHeight; if(!W) return;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); }
  g.setTransform(dpr,0,0,dpr,0,0); g.fillStyle=cssVar('--map-bg'); g.fillRect(0,0,W,H);
  const k=S.view.k, x0=S.view.x, z0=S.view.z, x1=x0+W/k, z1=z0+H/k;
  if(k<5){ g.imageSmoothingEnabled=k<1;
    for(let rx=Math.floor(x0/RS);rx<=Math.floor(x1/RS);rx++) for(let rz=Math.floor(z0/RS);rz<=Math.floor(z1/RS);rz++){ const c=regionImg(rx,rz); if(c) g.drawImage(c,sx(rx*RS),sz(rz*RS),RS*k,RS*k); } }
  else { g.imageSmoothingEnabled=k<16;
    for(let cx=Math.floor(x0/16);cx<=Math.floor(x1/16);cx++) for(let cz=Math.floor(z0/16);cz<=Math.floor(z1/16);cz++){ const i=S.map.chunks.get(cx+','+cz); if(i===undefined) continue; g.drawImage(chunkImg(i),sx(cx*16),sz(cz*16),16*k+.5,16*k+.5); } }
  // grid: chunks when close, blocks when very close
  g.lineWidth=1;
  if(k>=12){ g.strokeStyle='rgba(0,0,0,.14)'; g.beginPath(); for(let x=Math.floor(x0);x<=x1;x++){ const X=Math.round(sx(x))+.5; g.moveTo(X,0); g.lineTo(X,H); } for(let z=Math.floor(z0);z<=z1;z++){ const Z=Math.round(sz(z))+.5; g.moveTo(0,Z); g.lineTo(W,Z); } g.stroke(); }
  if(k>=1.5&&$('#gridOn').checked){ g.strokeStyle=k>=12?'rgba(106,63,200,.6)':'rgba(0,0,0,.22)'; g.beginPath(); for(let x=Math.floor(x0/16)*16;x<=x1;x+=16){ const X=Math.round(sx(x))+.5; g.moveTo(X,0); g.lineTo(X,H); } for(let z=Math.floor(z0/16)*16;z<=z1;z+=16){ const Z=Math.round(sz(z))+.5; g.moveTo(0,Z); g.lineTo(W,Z); } g.stroke(); }
  drawRulers(W,H);
  drawPlace(); drawArea(); drawMarkers(); drawMeasures();
  if(S.hover){ const [x,z]=S.hover; if(k>=3){ g.strokeStyle='#fff'; g.lineWidth=2; g.strokeRect(sx(x),sz(z),k,k); } }
  $('#zoomOut').disabled=k<=.06; $('#zoomIn').disabled=k>=48;
}
function drawRulers(W,H){
  const k=S.view.k, steps=[1,2,4,8,16,32,64,128,256,512,1024,2048,4096,8192]; const step=steps.find(s=>s*k>=90)||8192;
  g.font='600 11px '+cssVar('--f-mono'); g.fillStyle='rgba(20,20,24,.62)'; g.fillRect(0,0,W,16); g.fillRect(0,16,46,H-16);
  g.fillStyle='#fff'; g.textBaseline='middle';
  for(let x=Math.ceil(S.view.x/step)*step;x<=S.view.x+W/k;x+=step){ const X=sx(x); if(X<50) continue; g.fillText('X '+x,X+3,8); g.fillRect(X,10,1,6); }
  for(let z=Math.ceil(S.view.z/step)*step;z<=S.view.z+H/k;z+=step){ const Z=sz(z); if(Z<24) continue; g.save(); g.translate(8,Z+3); g.rotate(Math.PI/2); g.fillText('Z '+z,0,0); g.restore(); g.fillRect(40,Z,6,1); }
  g.fillStyle='rgba(20,20,24,.62)'; g.fillRect(W-34,22,26,22); g.fillStyle='#fff'; g.textAlign='center'; g.fillText('N↑',W-21,33); g.textAlign='left'; g.textBaseline='alphabetic';
}
function markers(){
  const out=[], info=S.info; if(!info) return out;
  if(info.player&&info.player.dim===S.dim) out.push({x:info.player.pos[0],z:info.player.pos[2],y:info.player.pos[1],kind:'player',label:'You (last saved)'});
  if(S.dim===0&&info.spawn&&info.spawn[1]<32000) out.push({x:info.spawn[0],z:info.spawn[2],y:info.spawn[1],kind:'spawn',label:'World spawn'});
  for(const p of info.portals||[]) if(p.dim===S.dim) out.push({x:p.x,z:p.z,y:p.y,kind:'portal',label:'Nether portal'});
  if($('#tkOn').checked){ const tp=store('bt.portals'); if(Array.isArray(tp)) for(const p of tp){ if(!p||!p.ow) continue;
    if(S.dim===0) out.push({x:p.ow.x,z:p.ow.z,y:p.ow.y,kind:'saved',label:p.name||'Saved place'});
    else if(S.dim===1){ const n=p.ne||{x:Math.floor(p.ow.x/8),y:p.ow.y,z:Math.floor(p.ow.z/8)}; out.push({x:n.x,z:n.z,y:n.y,kind:'saved',label:(p.name||'Saved place')+(p.ne?'':' (planned)')}); } } }
  return out;
}
function drawMarkers(){
  const k=S.view.k; g.font='600 12px '+cssVar('--f-body');
  for(const m of markers()){ const X=sx(m.x+.5), Z=sz(m.z+.5); if(X<-20||Z<-20||X>cv.clientWidth+20||Z>cv.clientHeight+20) continue;
    g.lineWidth=2; g.strokeStyle='#fff';
    if(m.kind==='player'){ g.fillStyle='#6A3FC8'; g.beginPath(); g.arc(X,Z,7,0,7); g.fill(); g.stroke(); }
    else if(m.kind==='spawn'){ g.fillStyle='#D9A520'; star(X,Z,8); g.fill(); g.stroke(); }
    else if(m.kind==='portal'){ g.fillStyle='#8A3FD0'; g.beginPath(); g.moveTo(X,Z-8); g.lineTo(X+6,Z); g.lineTo(X,Z+8); g.lineTo(X-6,Z); g.closePath(); g.fill(); g.stroke(); }
    else { g.fillStyle='#128A87'; g.beginPath(); g.rect(X-5,Z-5,10,10); g.fill(); g.stroke(); }
    if(k>=.5||m.kind==='player'){ g.lineWidth=3; g.strokeStyle='rgba(0,0,0,.7)'; g.strokeText(m.label,X+10,Z+4); g.fillStyle='#fff'; g.fillText(m.label,X+10,Z+4); } }
}
function star(x,y,r){ g.beginPath(); for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, rr=i%2?r*.45:r; g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr); } g.closePath(); }
function drawMeasures(){
  const all=S.meas.slice(); if(S.measA&&S.hover) all.push({a:S.measA,b:[S.hover[0],topAt(S.hover[0],S.hover[1]),S.hover[1]],live:true});
  g.font='700 12px '+cssVar('--f-mono');
  all.forEach((m,n)=>{ const ax=sx(m.a[0]+.5), az=sz(m.a[2]+.5), bx=sx(m.b[0]+.5), bz=sz(m.b[2]+.5);
    g.lineWidth=4; g.strokeStyle='rgba(0,0,0,.55)'; g.beginPath(); g.moveTo(ax,az); g.lineTo(bx,bz); g.stroke();
    g.lineWidth=2; g.strokeStyle=m.live?'#FFD54A':'#FFB000'; g.setLineDash(m.live?[6,4]:[]); g.beginPath(); g.moveTo(ax,az); g.lineTo(bx,bz); g.stroke(); g.setLineDash([]);
    for(const [x,z] of [[ax,az],[bx,bz]]){ g.fillStyle='#FFB000'; g.beginPath(); g.arc(x,z,4,0,7); g.fill(); }
    const d=dist(m), t=fmt(Math.round(d.flat*10)/10)+' blocks'; const mx=(ax+bx)/2, mz=(az+bz)/2; const w=g.measureText(t).width+10;
    g.fillStyle='rgba(20,20,24,.82)'; g.fillRect(mx-w/2,mz-20,w,18); g.fillStyle='#fff'; g.textAlign='center'; g.fillText(t,mx,mz-7); g.textAlign='left'; });
  if(S.measA&&!S.hover){ const ax=sx(S.measA[0]+.5), az=sz(S.measA[2]+.5); g.fillStyle='#FFB000'; g.beginPath(); g.arc(ax,az,5,0,7); g.fill(); }
}
function dist(m){ const dx=m.b[0]-m.a[0], dz=m.b[2]-m.a[2], dy=(m.b[1]!==NONE&&m.a[1]!==NONE)?m.b[1]-m.a[1]:0; return {dx,dz,dy,flat:Math.hypot(dx,dz),full:Math.hypot(dx,dz,dy)}; }
function drawArea(){ const a=S.area; if(!a) return; const x0=Math.min(a.x0,a.x1), x1=Math.max(a.x0,a.x1), z0=Math.min(a.z0,a.z1), z1=Math.max(a.z0,a.z1);
  g.fillStyle='rgba(106,63,200,.14)'; g.fillRect(sx(x0),sz(z0),(x1-x0+1)*S.view.k,(z1-z0+1)*S.view.k);
  g.lineWidth=2; g.strokeStyle='#fff'; g.strokeRect(sx(x0),sz(z0),(x1-x0+1)*S.view.k,(z1-z0+1)*S.view.k); g.setLineDash([6,4]); g.strokeStyle='#6A3FC8'; g.strokeRect(sx(x0),sz(z0),(x1-x0+1)*S.view.k,(z1-z0+1)*S.view.k); g.setLineDash([]);
  const t=(x1-x0+1)+' × '+(z1-z0+1); g.font='700 12px '+cssVar('--f-mono'); const w=g.measureText(t).width+10; g.fillStyle='rgba(20,20,24,.82)'; g.fillRect(sx(x0),sz(z0)-20,w,18); g.fillStyle='#fff'; g.fillText(t,sx(x0)+5,sz(z0)-7); }
function drawPlace(){ const P=S.place; if(!P||!P.img) return; const L=P.L, k=S.view.k;
  g.globalAlpha=.92; g.imageSmoothingEnabled=k<P.img.ppb; g.drawImage(P.img,sx(P.x),sz(P.z),L.SX*k,L.SZ*k); g.globalAlpha=1;
  g.lineWidth=2; g.strokeStyle='#fff'; g.strokeRect(sx(P.x),sz(P.z),L.SX*k,L.SZ*k); g.setLineDash([8,5]); g.strokeStyle='#E0402F'; g.strokeRect(sx(P.x),sz(P.z),L.SX*k,L.SZ*k); g.setLineDash([]); }
function centerOn(c,k){ const W=cv.clientWidth||800, H=cv.clientHeight||600; if(k) S.view.k=k; S.view.x=c[0]-W/2/S.view.k; S.view.z=c[1]-H/2/S.view.k; draw(); }
function zoomAt(px,py,f){ const k2=Math.max(.05,Math.min(48,S.view.k*f)); S.view.x+=px/S.view.k-px/k2; S.view.z+=py/S.view.k-py/k2; S.view.k=k2; draw(); }

/* ---------- pointer on the map ---------- */
const ptrs=new Map(); let drag=null;
function blockAt(e){ const r=cv.getBoundingClientRect(); return [Math.floor(S.view.x+(e.clientX-r.left)/S.view.k),Math.floor(S.view.z+(e.clientY-r.top)/S.view.k)]; }
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{ if(!S.map) return; cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId,[e.clientX,e.clientY]); cv.focus();
  const b=blockAt(e), pan=S.tool==='move'||e.button===1||e.button===2||e.shiftKey||ptrs.size>1;
  drag={sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,moved:0,pan,start:b};
  if(!pan&&S.tool==='area'){ S.area={x0:b[0],z0:b[1],x1:b[0],z1:b[1],live:true}; }
  if(!pan&&S.tool==='place'&&S.place&&inPlace(b)){ drag.moveP=[b[0]-S.place.x,b[1]-S.place.z]; }
  cv.classList.add('dragging'); });
cv.addEventListener('pointermove',e=>{ if(!S.map) return; const prev=ptrs.get(e.pointerId);
  if(ptrs.size===2&&prev){ const [a,b]=[...ptrs.values()], d0=Math.hypot(a[0]-b[0],a[1]-b[1]), m0=[(a[0]+b[0])/2,(a[1]+b[1])/2]; ptrs.set(e.pointerId,[e.clientX,e.clientY]); const [c,d]=[...ptrs.values()], d1=Math.hypot(c[0]-d[0],c[1]-d[1]), m1=[(c[0]+d[0])/2,(c[1]+d[1])/2];
    const r=cv.getBoundingClientRect(); S.view.x-=(m1[0]-m0[0])/S.view.k; S.view.z-=(m1[1]-m0[1])/S.view.k; if(d0>0&&d1>0) zoomAt(m1[0]-r.left,m1[1]-r.top,d1/d0); if(drag){ drag.moved+=99; drag.pan=true; if(S.area&&S.area.live) S.area=null; } return; }
  if(prev) ptrs.set(e.pointerId,[e.clientX,e.clientY]);
  const b=blockAt(e); S.hover=b; readout(b);
  if(drag){ const dx=e.clientX-drag.x, dy=e.clientY-drag.y; drag.x=e.clientX; drag.y=e.clientY; drag.moved+=Math.abs(dx)+Math.abs(dy);
    if(drag.pan){ S.view.x-=dx/S.view.k; S.view.z-=dy/S.view.k; }
    else if(S.tool==='area'&&S.area){ S.area.x1=b[0]; S.area.z1=b[1]; areaInfo(); }
    else if(S.tool==='place'&&drag.moveP){ S.place.x=b[0]-drag.moveP[0]; S.place.z=b[1]-drag.moveP[1]; placeMoved(true); } }
  draw(); });
function endPtr(e){ ptrs.delete(e.pointerId); if(!drag||ptrs.size) return; const d=drag; drag=null; cv.classList.remove('dragging'); const b=blockAt(e);
  if(d.moved<5) click(b);
  else if(S.tool==='area'&&S.area&&S.area.live){ S.area.live=false; areaInfo(); }
  else if(S.tool==='place'&&d.moveP) placeMoved(false);
  draw(); }
cv.addEventListener('pointerup',endPtr); cv.addEventListener('pointercancel',e=>{ ptrs.delete(e.pointerId); drag=null; cv.classList.remove('dragging'); });
cv.addEventListener('pointerleave',()=>{ if(!drag){ S.hover=null; draw(); } });
cv.addEventListener('wheel',e=>{ e.preventDefault(); const r=cv.getBoundingClientRect(); zoomAt(e.clientX-r.left,e.clientY-r.top,Math.exp(-e.deltaY*.0016)); },{passive:false});
cv.addEventListener('keydown',e=>{ const s=(e.shiftKey?160:40)/S.view.k;
  if(e.key==='ArrowLeft') S.view.x-=s; else if(e.key==='ArrowRight') S.view.x+=s; else if(e.key==='ArrowUp') S.view.z-=s; else if(e.key==='ArrowDown') S.view.z+=s;
  else if(e.key==='+'||e.key==='=') return zoomAt(cv.clientWidth/2,cv.clientHeight/2,1.4); else if(e.key==='-') return zoomAt(cv.clientWidth/2,cv.clientHeight/2,1/1.4);
  else if(e.key==='Escape'){ S.measA=null; if(S.area&&S.area.live) S.area=null; } else return; e.preventDefault(); draw(); });
new ResizeObserver(()=>draw()).observe(cv);
function click(b){
  const y=topAt(b[0],b[1]);
  if(S.tool==='measure'){ if(!S.measA){ S.measA=[b[0],y,b[1]]; } else { S.meas.push({a:S.measA,b:[b[0],y,b[1]]}); S.measA=null; renderMeasures(); } draw(); return; }
  if(S.tool==='place'&&S.place){ S.place.x=b[0]-Math.floor(S.place.L.SX/2); S.place.z=b[1]-Math.floor(S.place.L.SZ/2); placeMoved(false); return; }
  if(S.tool==='area'){ S.area=null; areaInfo(); return; }
  pinned=b; readout(b,true);
}
let pinned=null;
function readout(b,pin){
  if(!S.map) return; const i=col(b[0],b[1]); let t='X '+b[0]+'  Z '+b[1];
  if(i<0||S.map.r.top[i]===NONE) t+='  ·  not explored yet';
  else { const r=S.map.r, id=r.id[i], dep=r.depth[i], bi=r.biome[i]; t+='  ·  top Y '+r.top[i]+'  ·  '+pretty(S.map.names[id])+(dep?(dep===255?' (deep water)':' ('+dep+' deep)'):'')+(bi>=0?'  ·  '+(BIOME_NAMES[bi]||'Biome '+bi):'')+'  ·  chunk '+(b[0]>>4)+', '+(b[1]>>4);
    if(S.dim===0) t+='  ·  Nether '+Math.floor(b[0]/8)+', '+Math.floor(b[1]/8); else if(S.dim===1) t+='  ·  Overworld '+b[0]*8+', '+b[1]*8; }
  if(S.measA&&S.tool==='measure'){ const d=dist({a:S.measA,b:[b[0],topAt(b[0],b[1]),b[1]]}); t+='  ·  ruler '+(Math.round(d.flat*10)/10)+' blocks'; }
  $('#read').textContent=t;
}

/* ---------- side panels ---------- */
function renderInfo(){
  const i=S.info; $('#wName').textContent=i.name||'Your world';
  const rows=[]; if(i.seed) rows.push(['Seed','<span class="mono">'+esc(i.seed)+'</span> <button type="button" class="linkbtn" id="copySeed">copy</button>']);
  if(i.version) rows.push(['Last played on',(i.edition==='java'?'Java ':'Bedrock ')+esc(i.version)]);
  if(i.edition==='java') rows.push(['Edition','Java'+(JAVA?'':' (places and commands below use Java\'s syntax for this world)')]);
  rows.push(['Saved chunks',i.chunks.map((n,d)=>n?DIMS[d]+' '+fmt(n):'').filter(Boolean).join(', ')||'none']);
  if(i.spawn&&i.spawn[1]<32000) rows.push(['World spawn','<span class="mono">'+esc(i.spawn.join(' '))+'</span>']);
  if(i.player) rows.push(['You were at','<span class="mono">'+esc(i.player.pos.map(v=>Math.floor(v)).join(' '))+'</span> in the '+esc(DIMS[i.player.dim]||'world')]);
  if(i.errors) rows.push(['Unreadable parts',fmt(i.errors)+' (skipped)']);
  if(i.old) rows.push(['Chunks from before Java 1.13',fmt(i.old)+' (skipped). Walk through them in a newer Java version and they update.']);
  $('#wInfo').innerHTML=rows.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('');
  $$('#dimSeg [data-dim]').forEach(b=>{ const d=+b.dataset.dim; b.disabled=!i.bounds[d]; b.setAttribute('aria-checked',String(d===S.dim)); });
  const cs=$('#copySeed'); if(cs) cs.addEventListener('click',e=>copyText(i.seed,e.target));
  const jumps=[['','Jump to…']]; if(i.player) jumps.push(['player','Where you were']); if(i.spawn&&i.spawn[1]<32000) jumps.push(['spawn','World spawn']); (i.portals||[]).forEach((p,n)=>jumps.push(['portal'+n,DIMS[p.dim]+' portal at '+p.x+', '+p.z]));
  $('#jump').innerHTML=jumps.map(([v,t])=>'<option value="'+v+'">'+esc(t)+'</option>').join('');
  $('#demoNote').hidden=!S.demo;
}
function renderSide(){ $$('#toolSeg [data-tool]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.tool===S.tool))); $$('.toolpane').forEach(p=>p.hidden=p.dataset.for!==S.tool);
  $('#toolHelp').textContent={move:'Drag to move around. Scroll or pinch to zoom. Click a spot to read it.',measure:'Click two spots to measure between them. Heights come from the top block at each end.',area:'Drag out a rectangle to measure an area, see what\'s in it, open it in 3D or build a city or maze there.',place:'Pick a layout, then click the map to put it there. Drag it to move it.'}[S.tool];
  renderMeasures(); areaInfo(); renderPlace(); }
$('#toolSeg').addEventListener('click',e=>{ const b=e.target.closest('[data-tool]'); if(!b) return; S.tool=b.dataset.tool; S.measA=null; cv.dataset.tool=S.tool; renderSide(); draw(); });
$('#dimSeg').addEventListener('click',async e=>{ const b=e.target.closest('[data-dim]'); if(!b||b.disabled||S.busy) return; const d=+b.dataset.dim; if(d===S.dim) return;
  const c=[S.view.x+cv.clientWidth/2/S.view.k,S.view.z+cv.clientHeight/2/S.view.k], f=d===1&&S.dim===0?1/8:d===0&&S.dim===1?8:null;
  S.dim=d; S.cut=null; $('#cutOn').checked=false; $('#cutY').disabled=true; S.meas=[]; S.measA=null; S.area=null; if(S.place) S.place.stats=null; renderInfo(); await loadMap(!f); if(f) centerOn([c[0]*f,c[1]*f]); if(S.mode==='3d') setMode('map'); });
$('#jump').addEventListener('change',e=>{ const v=e.target.value, i=S.info; e.target.value=''; let p=null, d=S.dim;
  if(v==='player'){ p=[i.player.pos[0],i.player.pos[2]]; d=i.player.dim; } else if(v==='spawn'){ p=[i.spawn[0],i.spawn[2]]; d=0; } else if(/^portal/.test(v)){ const q=i.portals[+v.slice(6)]; p=[q.x,q.z]; d=q.dim; }
  if(!p) return; if(d!==S.dim){ S.dim=d; renderInfo(); loadMap(false).then(()=>centerOn(p,Math.max(2,S.view.k))); } else centerOn(p,Math.max(2,S.view.k)); });
$('#goForm').addEventListener('submit',e=>{ e.preventDefault(); const m=$('#goTo').value.trim().split(/[\s,]+/).map(Number).filter(Number.isFinite); if(m.length<2) return; const x=m[0], z=m.length>=3?m[2]:m[1]; centerOn([x,z],Math.max(4,S.view.k)); S.hover=[Math.floor(x),Math.floor(z)]; readout(S.hover); });
$('#zoomIn').addEventListener('click',()=>zoomAt(cv.clientWidth/2,cv.clientHeight/2,1.5));
$('#zoomOut').addEventListener('click',()=>zoomAt(cv.clientWidth/2,cv.clientHeight/2,1/1.5));
$('#gridOn').addEventListener('change',draw); $('#tkOn').addEventListener('change',draw);
$('#cutOn').addEventListener('change',e=>{ $('#cutY').disabled=!e.target.checked; S.cut=e.target.checked?(+$('#cutY').value):null; loadMap(false); });
$('#cutY').addEventListener('change',e=>{ if(!$('#cutOn').checked) return; S.cut=+e.target.value; loadMap(false); });

/* ---------- measuring ---------- */
function renderMeasures(){
  const box=$('#measList'); if(!S.meas.length){ box.innerHTML='<li class="empty">No measurements yet.</li>'; $('#measClear').hidden=true; return; }
  $('#measClear').hidden=false;
  box.innerHTML=S.meas.map((m,n)=>{ const d=dist(m), nether=S.dim===0?' · '+fmt(Math.round(d.flat/8*10)/10)+' in the Nether':'';
    return '<li><b>'+fmt(Math.round(d.flat*10)/10)+' blocks</b> <small>across'+nether+'</small><span class="mono">'+m.a[0]+', '+m.a[2]+' → '+m.b[0]+', '+m.b[2]+'</span><span>X '+(d.dx>=0?'+':'')+d.dx+' · Z '+(d.dz>=0?'+':'')+d.dz+(m.a[1]!==NONE&&m.b[1]!==NONE?' · height '+(d.dy>=0?'+':'')+d.dy+' (Y '+m.a[1]+' to '+m.b[1]+') · straight line '+fmt(Math.round(d.full*10)/10):'')+'</span><span>About '+Math.max(1,Math.round(d.flat/5.6))+' s sprinting, '+Math.max(1,Math.round(d.flat/4.3))+' s walking</span><button type="button" class="linkbtn" data-mdel="'+n+'">remove</button></li>'; }).join('');
}
$('#measList').addEventListener('click',e=>{ const b=e.target.closest('[data-mdel]'); if(b){ S.meas.splice(+b.dataset.mdel,1); renderMeasures(); draw(); } });
$('#measClear').addEventListener('click',()=>{ S.meas=[]; S.measA=null; renderMeasures(); draw(); });

/* ---------- area ---------- */
function areaBox(){ const a=S.area; if(!a) return null; return {x0:Math.min(a.x0,a.x1),x1:Math.max(a.x0,a.x1),z0:Math.min(a.z0,a.z1),z1:Math.max(a.z0,a.z1)}; }
function terrainStats(b){ const r=S.map.r, n={}, hs=[], fl=[]; let water=0, missing=0;
  for(let z=b.z0;z<=b.z1;z++) for(let x=b.x0;x<=b.x1;x++){ const i=col(x,z); if(i<0||r.top[i]===NONE){ missing++; continue; } hs.push(r.top[i]); const dp=r.depth[i]; fl.push(dp?r.top[i]-(dp===255?32:dp):r.top[i]); if(dp) water++; const nm=S.map.names[r.id[i]]; n[nm]=(n[nm]||0)+1; }
  const sorted=hs.slice().sort((a,b)=>a-b), tot=(b.x1-b.x0+1)*(b.z1-b.z0+1);
  return {tot,missing,water,lo:hs.length?sorted[0]:null,hi:hs.length?sorted[hs.length-1]:null,mid:hs.length?sorted[hs.length>>1]:null,avg:hs.length?hs.reduce((a,c)=>a+c,0)/hs.length:null,top:Object.entries(n).sort((a,b)=>b[1]-a[1]).slice(0,5),hs,fl}; }
function areaInfo(){
  const box=$('#areaOut'), b=areaBox(); $('#areaBtns').hidden=!b||!!(S.area&&S.area.live);
  if(!b||!S.map){ box.innerHTML='<p class="empty">Drag on the map to mark an area.</p>'; return; }
  const w=b.x1-b.x0+1, l=b.z1-b.z0+1, st=terrainStats(b), cks=(Math.floor(b.x1/16)-Math.floor(b.x0/16)+1)*(Math.floor(b.z1/16)-Math.floor(b.z0/16)+1);
  box.innerHTML='<div class="kv"><div><dt>Size</dt><dd>'+w+' × '+l+' = '+fmt(w*l)+' blocks</dd></div><div><dt>Corners</dt><dd class="mono">'+b.x0+', '+b.z0+' → '+b.x1+', '+b.z1+'</dd></div><div><dt>Chunks it touches</dt><dd>'+fmt(cks)+'</dd></div>'+
    (st.lo!==null?'<div><dt>Ground height</dt><dd>Y '+st.lo+' to '+st.hi+', middle '+st.mid+'</dd></div>':'')+(st.water?'<div><dt>Water</dt><dd>'+Math.round(st.water/st.tot*100)+'% of it</dd></div>':'')+(st.missing?'<div><dt>Not explored</dt><dd>'+Math.round(st.missing/st.tot*100)+'%</dd></div>':'')+'</div>'+
    (st.top.length?'<p class="fine">On top: '+st.top.map(([k,v])=>esc(pretty(k).toLowerCase())+' '+Math.round(v/st.tot*100)+'%').join(', ')+'.</p>':'')+
    (st.lo!==null&&st.hi>st.lo?'<p class="fine">Levelling it at Y '+st.mid+' means filling about '+fmt(st.hs.reduce((a,h)=>a+Math.max(0,st.mid-h),0))+' blocks and digging out about '+fmt(st.hs.reduce((a,h)=>a+Math.max(0,h-st.mid),0))+'.</p>':'');
}
$('#area3d').addEventListener('click',()=>{ const b=areaBox(); if(b) open3d(b,null); });
$('#areaClear').addEventListener('click',()=>{ S.area=null; areaInfo(); draw(); });
$('#areaCopy').addEventListener('click',e=>{ const b=areaBox(); if(b) copyText(b.x0+' '+b.z0+' '+b.x1+' '+b.z1,e.currentTarget); });
$('#areaGen').addEventListener('click',()=>{ const b=areaBox(); if(!b) return; S.tool='place'; renderSide(); $('#genBox').open=true; const w=b.x1-b.x0+1, l=b.z1-b.z0+1; $('#gnW').value=Math.max(24,Math.min(512,w)); $('#gnL').value=Math.max(24,Math.min(512,l)); S.genAt=[b.x0,b.z0]; $('#genBox').scrollIntoView({block:'nearest'}); });

/* ---------- layouts ---------- */
// Layouts come from the toolkit, but also from layout files and backups that other people send, so only what a
// real layout holds gets in: whole-number sizes, and block names and states made of plain letters, digits and _ : . -
// (anything else could break out of the page's HTML, or add lines to the commands and behavior pack made from it).
const LY_NAME=/^[a-z0-9_.:-]{1,80}$/i, LY_VAL=/^[a-z0-9_.:-]{0,80}$/i;
function okLayout(o){
  if(!o||typeof o!=='object'||typeof o.data!=='string'||!Array.isArray(o.palette)||!o.palette.length||o.palette.length>4096) return false;
  for(const k of ['SX','SY','SZ']) if(!Number.isInteger(o[k])||o[k]<1||o[k]>4096) return false;
  if(o.SX*o.SY*o.SZ>33554432) return false;
  if(o.name!==undefined&&typeof o.name!=='string') return false;
  if(o.ground!==undefined&&!Number.isInteger(o.ground)) return false;
  const okState=st=>st==null||(typeof st==='object'&&!Array.isArray(st)&&Object.entries(st).every(([k,v])=>LY_NAME.test(k)&&(typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v))||(typeof v==='string'&&LY_VAL.test(v)))));
  return o.palette.every(e=>Array.isArray(e)&&typeof e[0]==='string'&&LY_NAME.test(e[0])&&okState(e[1]));
}
function loadLayouts(){ let a; try{ a=JSON.parse(localStorage.getItem('bt.layouts')||'[]'); }catch(e){ a=[]; } S.layouts=(Array.isArray(a)?a:[]).filter(okLayout); renderLayouts(); }
function renderLayouts(){ const sel=$('#lySel'); const cur=S.place&&S.place.src;
  sel.innerHTML='<option value="">'+(S.layouts.length?'Pick a layout…':'No layouts yet')+'</option>'+S.layouts.map((o,i)=>'<option value="'+i+'"'+(cur===o?' selected':'')+'>'+esc(o.name||'Layout')+' ('+esc(o.SX)+'×'+esc(o.SZ)+')</option>').join(''); }
$('#lySel').addEventListener('change',e=>{ const o=S.layouts[+e.target.value]; if(o) usePacked(o); });
$('#lyFile').addEventListener('change',async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; try{ const o=JSON.parse(await f.text()); if(!okLayout(o)) throw new Error('bad'); S.layouts.unshift(o); renderLayouts(); usePacked(o); }catch(err){ $('#placeMsg').textContent='That file isn\'t a layout from the toolkit. Use Download layout file in the Build tab to make one.'; } });
function usePacked(o,at){
  const L=LGEN.unpack(o); S.place={src:o,base:L,L,rot:0,x:0,z:0,y:null,autoY:true,clear:true,ground:o.ground|0,name:o.name||'Layout'};
  const c=at||[S.view.x+cv.clientWidth/2/S.view.k,S.view.z+cv.clientHeight/2/S.view.k];
  if(at){ S.place.x=at[0]; S.place.z=at[1]; } else { S.place.x=Math.round(c[0]-L.SX/2); S.place.z=Math.round(c[1]-L.SZ/2); }
  S.tool='place'; renderLayouts(); buildPlaceImg(); placeMoved(false); renderSide();
  if(S.place.L.SX*S.view.k>cv.clientWidth*.9) centerOn([S.place.x+L.SX/2,S.place.z+L.SZ/2],Math.max(.25,Math.min(cv.clientWidth,cv.clientHeight)*.7/Math.max(L.SX,L.SZ)));
  draw(); }
function inPlace(b){ const P=S.place; return P&&b[0]>=P.x&&b[1]>=P.z&&b[0]<P.x+P.L.SX&&b[1]<P.z+P.L.SZ; }
function buildPlaceImg(){ // the layout seen from above, textured
  const L=S.place.L, A=L.SX*L.SZ, ppb=Math.max(1,Math.min(16,Math.floor(2048/Math.max(L.SX,L.SZ)))), c=document.createElement('canvas'); c.width=L.SX*ppb; c.height=L.SZ*ppb;
  const gg=c.getContext('2d'); gg.imageSmoothingEnabled=ppb<16; const ds=L.palette.map(e=>BTX.block(e.name,Object.keys(e.states||{}).sort().map(k=>k+'='+(e.states[k]===true?'1':e.states[k]===false?'0':e.states[k])).join(',')));
  const H=new Int16Array(A).fill(-1); let lo=1e9, hi=-1e9;
  for(let i=0;i<A;i++) for(let y=L.SY-1;y>=0;y--){ const v=L.data[y*A+i]; if(v&&ds[v].shape!=='none'){ H[i]=y; if(y<lo) lo=y; if(y>hi) hi=y; break; } }
  for(let i=0;i<A;i++){ const h=H[i]; if(h<0) continue; const x=i%L.SX, z=(i/L.SX)|0, d=ds[L.data[h*A+i]], t=texOf(d);
    if(!(d.shape==='cube'&&!d.render&&!d.boxes)) for(let y=h-1;y>=0;y--){ const u=L.data[y*A+i]; if(u&&ds[u].shape!=='none'){ const tu=texOf(ds[u]); if(tu) gg.drawImage(BTX.canvas(tu),x*ppb,z*ppb,ppb,ppb); break; } }
    if(t) gg.drawImage(BTX.canvas(t),x*ppb,z*ppb,ppb,ppb);
    let a=hi>lo?.16*(1-(h-lo)/(hi-lo)):0; for(let k=1;k<=4;k++){ const X=x-k, Z=z-k; if(X<0||Z<0) break; if(H[Z*L.SX+X]>h+k*1.2){ a+=.2; break; } }
    if(a>.01){ gg.fillStyle='rgba(0,0,0,'+a.toFixed(3)+')'; gg.fillRect(x*ppb,z*ppb,ppb,ppb); } }
  c.ppb=ppb; S.place.img=c; }
function placeMoved(live){ const P=S.place; if(!P) return; if(live){ draw(); return; }
  const b={x0:P.x,z0:P.z,x1:P.x+P.L.SX-1,z1:P.z+P.L.SZ-1}; P.stats=S.map?terrainStats(b):null;
  if(P.autoY&&P.stats&&P.stats.mid!==null) P.y=P.stats.mid; if(P.y===null) P.y=S.dim===1?64:64;
  P.cmds=null; renderPlace(); draw(); }
function renderPlace(){
  const P=S.place, box=$('#placeOut'); $('#placeBtns').hidden=!P;
  if(!P){ box.innerHTML='<p class="empty">Pick a layout from the list, add a layout file, or make a city or maze below.</p>'; return; }
  const L=P.L, st=P.stats, G=P.ground, gy=P.y, base=gy-G;
  let html='<p><b>'+esc(P.name)+'</b><br><span class="fine">'+L.SX+' × '+L.SZ+' blocks, '+L.SY+' layers tall. Turned '+(P.rot*90)+'°.</span></p>'+
    '<div class="row3"><label class="field"><span>West X</span><input id="plX" type="number" class="mono" value="'+P.x+'"></label><label class="field"><span>Ground Y</span><input id="plY" type="number" class="mono" value="'+gy+'"></label><label class="field"><span>North Z</span><input id="plZ" type="number" class="mono" value="'+P.z+'"></label></div>'+
    '<label class="check"><input type="checkbox" id="plAuto"'+(P.autoY?' checked':'')+'> Set the ground Y from the land under it</label>'+
    '<label class="check"><input type="checkbox" id="plClear"'+(P.clear?' checked':'')+'> Clear the land above the ground first</label>';
  if(st&&st.lo!==null){ const fill=st.fl.reduce((a,h)=>a+Math.max(0,(gy-1)-h),0), dig=st.hs.reduce((a,h)=>a+Math.max(0,h-gy),0), deep=st.fl.filter(h=>h<gy-1-G).length;
    html+='<div class="kv"><div><dt>Land under it</dt><dd>Y '+st.lo+' to '+st.hi+' (middle '+st.mid+')</dd></div>'+(st.water?'<div><dt>Water under it</dt><dd>'+Math.round(st.water/st.tot*100)+'%</dd></div>':'')+(st.missing?'<div><dt>Not explored</dt><dd>'+Math.round(st.missing/st.tot*100)+'%</dd></div>':'')+'<div><dt>Land above the ground</dt><dd>about '+fmt(dig)+' blocks'+(P.clear?' (cleared)':' (left in place)')+'</dd></div><div><dt>Dips and water under it</dt><dd>about '+fmt(fill)+' blocks'+(G?', the '+G+' foundation layer'+(G>1?'s':'')+' fill the shallow ones':'')+'</dd></div></div>'+
      (deep?'<p class="fine warn">'+fmt(deep)+' columns'+(st.water?' (most of them under water)':'')+' go deeper than the foundation, so there will be air or water under the build there. Lower the ground Y, raise the foundation in the generator, or fill them first.</p>':''); }
  box.innerHTML=html; P.cmds=null; renderPlaceCmds();
}
$('#placeOut').addEventListener('change',e=>{ const P=S.place; if(!P) return; const id=e.target.id;
  if(id==='plAuto'){ P.autoY=e.target.checked; placeMoved(false); return; } if(id==='plClear'){ P.clear=e.target.checked; renderPlace(); return; }
  const v=parseInt(e.target.value,10); if(!Number.isFinite(v)) return; if(id==='plX') P.x=v; else if(id==='plZ') P.z=v; else if(id==='plY'){ P.y=v; P.autoY=false; }
  placeMoved(false); });
$('#plRot').addEventListener('click',()=>{ const P=S.place; if(!P) return; const cx=P.x+P.L.SX/2, cz=P.z+P.L.SZ/2; P.rot=(P.rot+1)%4; P.L=LGEN.rotate(P.base,P.rot); P.x=Math.round(cx-P.L.SX/2); P.z=Math.round(cz-P.L.SZ/2); buildPlaceImg(); placeMoved(false); });
$('#plRemove').addEventListener('click',()=>{ S.place=null; renderPlace(); draw(); });
$('#pl3d').addEventListener('click',()=>{ const P=S.place; if(!P) return; const m=12; open3d({x0:P.x-m,z0:P.z-m,x1:P.x+P.L.SX-1+m,z1:P.z+P.L.SZ-1+m},P); });
function placeCmds(){ const P=S.place; if(P.cmds) return P.cmds; const L=P.L, base=P.y-P.ground, top=P.stats&&P.stats.hi!==null?Math.max(L.SY+8,P.stats.hi-base+2):L.SY+8;
  P.cmds=LGEN.commands(L,[P.x,base,P.z],{part:64,clear:P.clear,clearFrom:P.ground+1,clearTo:top,java:worldJava()}); return P.cmds; }
// commands follow the world that's open (a Java world gets Java commands), or the page's edition for the sample land
function worldJava(){ return S.info&&!S.demo&&S.info.edition?S.info.edition==='java':JAVA; }
function renderPlaceCmds(){ const P=S.place; $('#plPack').textContent=worldJava()?'Download as a data pack':'Download as a behavior pack'; if(!P||!$('#plCmdBox').open) return; const parts=placeCmds(), n=parts.reduce((a,p)=>a+p.cmds.length,0);
  $('#plCmdInfo').textContent=fmt(n)+' commands in '+parts.length+' part'+(parts.length===1?'':'s')+', at the real coordinates above. The '+(worldJava()?'data pack':'behavior pack')+' runs each part with one /function command while you stand in it.';
  $('#plCmdList').innerHTML=parts.map((p,i)=>'<li><span>Part '+(i+1)+': X '+p.x0+' to '+p.x1+', Z '+p.z0+' to '+p.z1+' · '+fmt(p.cmds.length)+' commands</span><code class="out">/tp @s '+p.center[0]+' '+(P.y-P.ground+P.L.SY+2)+' '+p.center[1]+'</code><button type="button" class="btn small" data-ptp="'+i+'">Copy /tp</button></li>').join(''); }
$('#plCmdBox').addEventListener('toggle',renderPlaceCmds);
$('#plCmdList').addEventListener('click',e=>{ const b=e.target.closest('[data-ptp]'); if(b) copyText(b.parentNode.querySelector('code').textContent,b); });
$('#plPack').addEventListener('click',()=>{ const P=S.place; if(!P) return; const parts=placeCmds(); const slug=(P.name.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,32)||'layout')+'_'+Math.abs(P.x)+'_'+Math.abs(P.z);
  const java=worldJava(), files=[], lines=[];
  parts.forEach((p,i)=>{ const body=p.cmds.map(c=>c.replace(/^\//,'')); for(let k=0,j=0;k<body.length;k+=9000,j++){ const nm='part_'+(i+1)+(j?'_'+String.fromCharCode(97+j):'');
    files.push({name:(java?'data/toolkit/function/':'functions/toolkit/')+slug+'/'+nm+'.mcfunction',text:body.slice(k,k+9000).join('\n')+'\n'}); lines.push('/function toolkit'+(java?':':'/')+slug+'/'+nm); } });
  if(java) files.unshift({name:'pack.mcmeta',text:JSON.stringify({pack:{description:'Hotbar Tools: '+P.name+'. Placed at '+P.x+' '+P.y+' '+P.z+'.',pack_format:48,supported_formats:[48,999],min_format:48,max_format:999}},null,2)});
  else files.unshift({name:'manifest.json',text:JSON.stringify({format_version:2,header:{name:'Hotbar Tools: '+P.name,description:'Made with the Hotbar Tools World Viewer. Placed at '+P.x+' '+P.y+' '+P.z+'.',uuid:uuid(),version:[1,0,0],min_engine_version:[1,21,40]},modules:[{type:'data',uuid:uuid(),version:[1,0,0]}]},null,2)});
  const a=document.createElement('a'); a.href=URL.createObjectURL(zipStore(files)); a.download='toolkit-'+slug+(java?'-datapack.zip':'.mcpack'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  $('#placeMsg').innerHTML=(java?'Put the .zip in the world\'s datapacks folder (Singleplayer, select the world, Edit, Open World Folder, then datapacks), open the world with cheats on and run /reload. Then stand in each part and run:':'Open the file to import it, turn it on under Behavior Packs in the world\'s settings (achievements turn off for that world), then stand in each part and run:')+'<br><code class="mini">'+lines.map(esc).join('<br>')+'</code>'; });
// make a city or maze right here
$('#genBox').addEventListener('toggle',()=>{ if($('#genBox').open&&!$('#gnSeed').value) $('#gnSeed').value='here-'+(100+Math.floor(Math.random()*900)); });
$('#gnKind').addEventListener('change',e=>{ const m=e.target.value==='maze'; $$('.gn-city').forEach(x=>x.hidden=m); $$('.gn-maze').forEach(x=>x.hidden=!m); });
$('#gnTheme').innerHTML=Object.entries(LGEN.THEMES).map(([k,t])=>'<option value="'+k+'">'+esc(t.label)+'</option>').join('');
$('#gnMTheme').innerHTML=Object.entries(LGEN.MAZE_THEMES).map(([k,t])=>'<option value="'+k+'">'+esc(t.label)+'</option>').join('');
$('#gnGo').addEventListener('click',()=>{
  const kind=$('#gnKind').value, seed=$('#gnSeed').value||'here', w=Math.max(24,Math.min(512,+$('#gnW').value||64)), l=Math.max(24,Math.min(512,+$('#gnL').value||64)); let res;
  try{ if(kind==='city') res=LGEN.city({seed,width:w,length:l,theme:$('#gnTheme').value,style:$('#gnStyle').value,road:+$('#gnRoad').value||5,main:Math.max(+$('#gnRoad').value||5,7),maxFloors:+$('#gnFloors').value||10,wall:$('#gnWall').checked});
    else { const pw=+$('#gnPath').value||2, U=pw+1; res=LGEN.maze({seed,cellsX:Math.max(2,Math.floor((w-1)/U)),cellsZ:Math.max(2,Math.floor((l-1)/U)),path:pw,wallH:+$('#gnWallH').value||3,theme:$('#gnMTheme').value,markPath:false}); } }
  catch(err){ $('#placeMsg').textContent=err.message; return; }
  const o=LGEN.pack(res.layout,{type:'bedrock-toolkit-layout',name:res.name+' · '+seed,kind,seed,ground:res.ground,created:Date.now()});
  S.layouts.unshift(o); renderLayouts(); const at=S.genAt||[Math.round(S.view.x+cv.clientWidth/2/S.view.k-res.layout.SX/2),Math.round(S.view.z+cv.clientHeight/2/S.view.k-res.layout.SZ/2)]; S.genAt=null; usePacked(o,at);
  $('#placeMsg').textContent='Made '+res.name+'. For every setting (building mix, floors, roofs and more) use the generator in the toolkit\'s Build tab.'; });

/* ---------- 3D ---------- */
let V=null;
function setMode(m){ S.mode=m; $$('#modeSeg [data-mode]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.mode===m))); $('#map').hidden=m!=='map'; $('#v3').hidden=m!=='3d'; $('#v3bar').hidden=m!=='3d'; $('#mapbar').hidden=m!=='map'; if(m==='map') draw(); }
$('#modeSeg').addEventListener('click',e=>{ const b=e.target.closest('[data-mode]'); if(!b) return; if(b.dataset.mode==='3d'){ if(S.vol) setMode('3d'); else { const c=[Math.round(S.view.x+cv.clientWidth/2/S.view.k),Math.round(S.view.z+cv.clientHeight/2/S.view.k)]; open3d({x0:c[0]-48,z0:c[1]-48,x1:c[0]+47,z1:c[1]+47},S.place); } } else setMode('map'); });
async function open3d(b,P){
  const MAXS=256; if(b.x1-b.x0+1>MAXS){ const c=Math.floor((b.x0+b.x1)/2); b.x0=c-MAXS/2; b.x1=c+MAXS/2-1; } if(b.z1-b.z0+1>MAXS){ const c=Math.floor((b.z0+b.z1)/2); b.z0=c-MAXS/2; b.z1=c+MAXS/2-1; }
  const st=terrainStats(b), depth=+$('#v3depth').value; let y0, y1;
  if(st.lo===null){ y0=S.dim===1?0:-64; y1=S.dim===1?127:319; }
  else { y0=depth>=999?(S.dim===0?-64:0):st.lo-depth; y1=st.hi+2; }
  if(P){ const base=P.y-P.ground; y0=Math.min(y0,base-4); y1=Math.max(y1,base+P.L.SY+2); }
  y0=Math.max(S.dim===0?-64:0,y0); y1=Math.min(S.dim===0?319:(S.dim===1?127:255),y1); if(S.cut!==null) y1=Math.min(y1,S.cut);
  progress(.1,'Reading blocks for 3D…'); S.busy=true;
  try{
    const r=await ask('volume',{dim:S.dim,x0:b.x0,z0:b.z0,x1:b.x1,z1:b.z1,y0,y1}); progress(.6,'Building the 3D view…');
    if(!V){ try{ V=V3D.create($('#v3'),{onHover:e=>hover3d(e),onPick:(p,e)=>pick3d(p),onProgress:p=>{ if(p>=1) progress(null); else progress(.6+p*.4,'Building the 3D view…'); },pickThroughWater:true}); }catch(err){ V=null; }
      if(!V){ progress(null); $('#read').textContent='3D needs WebGL, which this browser has turned off.'; return; } }
    const biome=new Int16Array(r.r.SX*r.r.SZ); for(let z=0;z<r.r.SZ;z++) for(let x=0;x<r.r.SX;x++){ const i=col(b.x0+x,b.z0+z); biome[z*r.r.SX+x]=i>=0?S.map.r.biome[i]:-1; }
    S.vol={b,y0,SX:r.r.SX,SY:r.r.SY,SZ:r.r.SZ,names:r.names,states:r.states};
    setMode('3d');
    V.load({data:r.r.vol,SX:r.r.SX,SY:r.r.SY,SZ:r.r.SZ,palette:r.names.map((n,i)=>({name:n,states:r.states[i]})),origin:[b.x0,y0,b.z0],biome,focusY:(st.mid!==null?st.mid:64)-y0});
    if(P){ const L=P.L; V.setOverlay({data:L.data,SX:L.SX,SY:L.SY,SZ:L.SZ,palette:L.palette.map(e=>({name:e.name,states:Object.keys(e.states||{}).sort().map(k=>k+'='+(e.states[k]===true?'1':e.states[k]===false?'0':e.states[k])).join(',')})),at:[P.x-b.x0,P.y-P.ground-y0,P.z-b.z0],clear:P.clear});
      V.setLines(V.boxLines(P.x-b.x0,P.y-P.ground-y0,P.z-b.z0,P.x-b.x0+L.SX,P.y-P.ground-y0+L.SY,P.z-b.z0+L.SZ,[.88,.25,.18,1])); }
    else V.setLines([]);
    S.m3=[]; $('#v3cut').max=String(r.r.SY-1); $('#v3cut').value=String(r.r.SY-1); $('#v3cutLabel').textContent='All layers';
    $('#v3info').textContent=(b.x1-b.x0+1)+' × '+(b.z1-b.z0+1)+' blocks from X '+b.x0+', Z '+b.z0+', Y '+y0+' to '+y1+(P?' with '+P.name+' placed':'')+'.';
  }catch(err){ progress(null); $('#read').textContent=err.message; }
  S.busy=false;
}
function hover3d(e){ if(!V||!S.vol) return; const p=V.pick(e.clientX,e.clientY); if(!p) return; const w=p.world, nm=p.desc&&p.id<S.vol.names.length?S.vol.names[p.id]:(p.desc?'(placed layout)':'');
  let t='X '+w[0]+'  Y '+w[1]+'  Z '+w[2]+'  ·  '+pretty(nm||'');
  if(S.m3&&S.m3.length===1){ const a=S.m3[0]; t+='  ·  ruler '+(Math.round(Math.hypot(w[0]-a[0],w[1]-a[1],w[2]-a[2])*10)/10)+' blocks'; }
  $('#read').textContent=t; }
function pick3d(p){ if(!p||!V) return; if(S.tool!=='measure'){ $('#read').textContent='X '+p.world.join('  ')+' (picked)'; return; }
  S.m3=S.m3&&S.m3.length<2?S.m3:[]; S.m3.push(p.world); if(S.m3.length===2){ const [a,b]=S.m3, o=V.origin(); const A=[a[0]-o[0]+.5,a[1]-o[1]+1,a[2]-o[2]+.5], B=[b[0]-o[0]+.5,b[1]-o[1]+1,b[2]-o[2]+.5];
    V.setLines([{a:A,b:B,c:[1,.75,0,1]}]); S.meas.push({a:[a[0],a[1],a[2]],b:[b[0],b[1],b[2]]}); renderMeasures(); $('#read').textContent='Measured '+(Math.round(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*10)/10)+' blocks in a straight line (added to the Measure list).'; } }
$('#v3bar').addEventListener('click',e=>{ const b=e.target.closest('[data-v3]'); if(b&&V) V.view(b.dataset.v3); });
$('#v3cut').addEventListener('input',e=>{ if(!V||!S.vol) return; const y=+e.target.value; V.setCut(y>=S.vol.SY-1?null:y); $('#v3cutLabel').textContent=y>=S.vol.SY-1?'All layers':'Up to Y '+(S.vol.y0+y); });
$('#v3back').addEventListener('click',()=>setMode('map'));

/* ---------- behavior pack zip (same format as the toolkit) ---------- */
const CRC_T=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0; } return t; })();
function crc32(b){ let c=0xFFFFFFFF; for(let i=0;i<b.length;i++) c=CRC_T[(c^b[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
function zipStore(files){ const enc=new TextEncoder(), parts=[], central=[]; let off=0;
  for(const f of files){ const name=enc.encode(f.name), data=enc.encode(f.text), crc=crc32(data); const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint32(14,crc,true); h.setUint32(18,data.length,true); h.setUint32(22,data.length,true); h.setUint16(26,name.length,true); parts.push(h,name,data);
    const c=new DataView(new ArrayBuffer(46)); c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true); c.setUint16(28,name.length,true); c.setUint32(42,off,true); central.push(c,name); off+=30+name.length+data.length; }
  const cs=central.reduce((a,p)=>a+p.byteLength,0), e=new DataView(new ArrayBuffer(22)); e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,cs,true); e.setUint32(16,off,true);
  return new Blob([...parts,...central,e],{type:'application/zip'}); }
function uuid(){ try{ if(crypto.randomUUID) return crypto.randomUUID(); }catch(e){} const b=crypto.getRandomValues(new Uint8Array(16)); b[6]=(b[6]&15)|64; b[8]=(b[8]&63)|128; const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join(''); return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20); }

/* ---------- opening screen ---------- */
$('#pickFile').addEventListener('change',e=>{ if(e.target.files.length) openFiles(e.target.files); e.target.value=''; });
$('#pickDir').addEventListener('change',e=>{ if(e.target.files.length) openFiles(e.target.files); e.target.value=''; });
['#pickFileJ','#pickDirJ'].forEach(s=>$(s).addEventListener('change',e=>{ if(e.target.files.length) openFiles(e.target.files); e.target.value=''; }));
// switching edition here needs no reload, so an open world stays open
function useEdition(ed){ JAVA=ed==='java'; document.documentElement.setAttribute('data-edition',JAVA?'java':'bedrock');
  $$('.edsw [data-edition]').forEach(b=>b.setAttribute('aria-checked',String((b.dataset.edition==='java')===JAVA)));
  if(S.info&&!$('#app').hidden) renderInfo(); if(S.place){ S.place.cmds=null; renderPlaceCmds(); } }
$$('.edsw [data-edition]').forEach(b=>b.addEventListener('click',()=>{ store('bt.edition',b.dataset.edition); useEdition(b.dataset.edition); }));
window.addEventListener('storage',e=>{ if(e.key==='bt.edition'){ let v='bedrock'; try{ v=JSON.parse(e.newValue)==='java'?'java':'bedrock'; }catch(x){} useEdition(v); } });
useEdition(JAVA?'java':'bedrock');
$('#again').addEventListener('click',()=>{ $('#app').hidden=true; $('#open').hidden=false; });
$('#demo').addEventListener('click',()=>{ S.demo=true; openWith([]); });
const drop=document.body;
drop.addEventListener('dragover',e=>{ e.preventDefault(); $('#open').classList.add('over'); });
drop.addEventListener('dragleave',e=>{ if(e.target===drop||!drop.contains(e.relatedTarget)) $('#open').classList.remove('over'); });
drop.addEventListener('drop',async e=>{ e.preventDefault(); $('#open').classList.remove('over'); const items=[...(e.dataTransfer.items||[])].map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
  if(items.some(i=>i.isDirectory)){ const out=[]; const walk=(ent,path)=>new Promise(res=>{ if(ent.isFile){ ent.file(f=>{ f.relPath=path+f.name; out.push(f); res(); },()=>res()); return; }
      const rd=ent.createReader(), all=[]; const more=()=>rd.readEntries(es=>{ if(!es.length){ Promise.all(all.map(c=>walk(c,path+ent.name+'/'))).then(res); return; } all.push(...es); more(); },()=>res()); more(); });
    for(const it of items) await walk(it,''); openFiles(out); }
  else if(e.dataTransfer.files.length) openFiles(e.dataTransfer.files); });
window.addEventListener('storage',e=>{ if(e.key==='bt.layouts') loadLayouts(); });
loadLayouts();
const want=/#layout=([\w-]+)/.exec(location.hash); if(want){ const o=S.layouts.find(l=>l.id===want[1]); if(o){ $('#pendingLayout').hidden=false; $('#pendingLayout').textContent='Your layout "'+(o.name||'Layout')+'" is ready. Open your world (or the sample land) and it will be waiting in Place.'; S.pending=o; } }
// when a world opens with a layout waiting, put it in the middle of the view
const _open=openWith; openWith=async f=>{ await _open(f); if(S.pending&&S.map){ const o=S.pending; S.pending=null; $('#pendingLayout').hidden=true; usePacked(o); } };
window.WV=S;
