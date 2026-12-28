/* ---------- Minecraft world reader ----------
   Reads a Bedrock world (.mcworld zip or the world folder's files): Mojang's LevelDB (zlib-compressed
   tables and the write-ahead log), little-endian NBT and the paletted sub-chunk format.
   Reads a Java world folder too (Anvil region files, big-endian NBT): see "Java Edition worlds" below.
   No DOM. Runs inside a Web Worker on the World Viewer page, and in node for the tests. */
const WR=(()=>{
'use strict';

/* ---------- inflate (RFC 1951), synchronous ---------- */
const LBASE=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
const LEXT=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
const DBASE=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
const DEXT=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
const CLORD=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
function huff(lens,n){
  let max=0; for(let i=0;i<n;i++) if(lens[i]>max) max=lens[i];
  if(!max) return {t:new Int32Array(2),bits:1};
  const count=new Uint16Array(16); for(let i=0;i<n;i++) count[lens[i]]++; count[0]=0;
  const next=new Uint16Array(16); let code=0;
  for(let b=1;b<=max;b++){ code=(code+count[b-1])<<1; next[b]=code; }
  const size=1<<max, t=new Int32Array(size);
  for(let s=0;s<n;s++){ const l=lens[s]; if(!l) continue; const c=next[l]++; let r=0; for(let k=0;k<l;k++) r|=((c>>k)&1)<<(l-1-k);
    for(let j=r;j<size;j+=1<<l) t[j]=(s<<4)|l; }
  return {t,bits:max};
}
let FIXL=null, FIXD=null;
function fixed(){ if(FIXL) return; const l=new Uint8Array(288); l.fill(8,0,144); l.fill(9,144,256); l.fill(7,256,280); l.fill(8,280,288); FIXL=huff(l,288); const d=new Uint8Array(30).fill(5); FIXD=huff(d,30); }
function inflate(src,zlib,hint){
  let p=0, bb=0, bc=0; const n=src.length;
  if(zlib){ if((src[0]&15)!==8) throw new Error('not zlib'); p=2; }
  let out=new Uint8Array(Math.max(1024,hint||n*4)), o=0;
  const need=k=>{ if(o+k>out.length){ let m=out.length*2; while(m<o+k) m*=2; const t=new Uint8Array(m); t.set(out.subarray(0,o)); out=t; } };
  const bits=k=>{ while(bc<k){ bb|=(p<n?src[p]:0)<<bc; p++; bc+=8; } const v=bb&((1<<k)-1); bb>>>=k; bc-=k; return v; };
  const sym=h=>{ while(bc<h.bits){ bb|=(p<n?src[p]:0)<<bc; p++; bc+=8; } const e=h.t[bb&((1<<h.bits)-1)]; const l=e&15; if(!l) throw new Error('bad code'); bb>>>=l; bc-=l; return e>>4; };
  let last=0;
  while(!last){
    last=bits(1); const type=bits(2);
    if(type===0){
      p-=bc>>3; bb=0; bc=0; // to a byte boundary, giving back whole bytes the decoder read ahead
      if(p+4>n) throw new Error('truncated');
      const len=src[p]|src[p+1]<<8; p+=4;
      need(len); out.set(src.subarray(p,p+len),o); o+=len; p+=len;
      continue;
    }
    let L,D;
    if(type===1){ fixed(); L=FIXL; D=FIXD; }
    else if(type===2){
      const hl=bits(5)+257, hd=bits(5)+1, hc=bits(4)+4, cl=new Uint8Array(19);
      for(let i=0;i<hc;i++) cl[CLORD[i]]=bits(3);
      const C=huff(cl,19), lens=new Uint8Array(hl+hd);
      for(let i=0;i<hl+hd;){
        const s=sym(C);
        if(s<16) lens[i++]=s;
        else if(s===16){ const prev=lens[i-1], r=3+bits(2); for(let k=0;k<r;k++) lens[i++]=prev; }
        else if(s===17){ i+=3+bits(3); }
        else { i+=11+bits(7); }
      }
      L=huff(lens.subarray(0,hl),hl); D=huff(lens.subarray(hl),hd);
    } else throw new Error('bad block type');
    for(;;){
      const s=sym(L);
      if(s<256){ if(o>=out.length) need(1); out[o++]=s; continue; }
      if(s===256) break;
      const li=s-257, len=LBASE[li]+(LEXT[li]?bits(LEXT[li]):0);
      const ds=sym(D), dist=DBASE[ds]+(DEXT[ds]?bits(DEXT[ds]):0);
      if(dist>o) throw new Error('bad distance');
      need(len);
      let f=o-dist; for(let k=0;k<len;k++) out[o++]=out[f++];
    }
  }
  return out.subarray(0,o);
}

/* ---------- snappy (LevelDB compression type 1; Bedrock doesn't use it, but other tools might) ---------- */
function unsnappy(s){
  let p=0, len=0, sh=0; for(;;){ const b=s[p++]; len|=(b&127)<<sh; if(b<128) break; sh+=7; }
  const out=new Uint8Array(len); let o=0;
  while(p<s.length){
    const t=s[p++], k=t&3;
    if(k===0){ let l=t>>2; if(l>=60){ const nb=l-59; l=0; for(let i=0;i<nb;i++) l|=s[p++]<<(8*i); } l++; out.set(s.subarray(p,p+l),o); o+=l; p+=l; continue; }
    let l, off;
    if(k===1){ l=((t>>2)&7)+4; off=((t>>5)<<8)|s[p++]; }
    else if(k===2){ l=(t>>2)+1; off=s[p]|s[p+1]<<8; p+=2; }
    else { l=(t>>2)+1; off=(s[p]|s[p+1]<<8|s[p+2]<<16|s[p+3]<<24)>>>0; p+=4; }
    for(let i=0;i<l;i++,o++) out[o]=out[o-off];
  }
  return out;
}

/* ---------- small readers ---------- */
const u32=(b,p)=>(b[p]|b[p+1]<<8|b[p+2]<<16|b[p+3]<<24)>>>0;
const i32=(b,p)=>b[p]|b[p+1]<<8|b[p+2]<<16|b[p+3]<<24;
const u16=(b,p)=>b[p]|b[p+1]<<8;
const TD=new TextDecoder();
function varint(b,p){ let v=0, m=1, x; do{ x=b[p++]; v+=(x&127)*m; m*=128; }while(x>=128); return [v,p]; }

/* ---------- zip (.mcworld) ---------- */
// readAt(offset,length) -> Promise<Uint8Array>
async function zipList(readAt,size){
  const tailLen=Math.min(size,65557), tail=await readAt(size-tailLen,tailLen);
  let e=-1; for(let i=tailLen-22;i>=0;i--) if(u32(tail,i)===0x06054b50){ e=i; break; }
  if(e<0) throw new Error('This is not a zip file. A .mcworld file is a zip; export the world again from Minecraft.');
  let count=u16(tail,e+10), cdSize=u32(tail,e+12), cdOff=u32(tail,e+16);
  if(cdOff===0xFFFFFFFF||count===0xFFFF){ // zip64
    const l=e-20; if(l>=0&&u32(tail,l)===0x07064b50){ const off64=u32(tail,l+8)+u32(tail,l+12)*4294967296; const z=await readAt(off64,56); count=u32(z,32); cdSize=u32(z,40); cdOff=u32(z,48)+u32(z,52)*4294967296; }
  }
  const cd=await readAt(cdOff,cdSize), out=[];
  for(let p=0;p+46<=cd.length&&u32(cd,p)===0x02014b50;){
    const method=u16(cd,p+10), nl=u16(cd,p+28), xl=u16(cd,p+30), cl=u16(cd,p+32);
    let csize=u32(cd,p+20), usize=u32(cd,p+24), loff=u32(cd,p+42);
    const name=TD.decode(cd.subarray(p+46,p+46+nl)).replace(/\\/g,'/');
    if(csize===0xFFFFFFFF||usize===0xFFFFFFFF||loff===0xFFFFFFFF){
      for(let q=p+46+nl;q<p+46+nl+xl;){ const id=u16(cd,q), sz=u16(cd,q+2); if(id===1){ let r=q+4; const rd=()=>{ const v=u32(cd,r)+u32(cd,r+4)*4294967296; r+=8; return v; };
        if(usize===0xFFFFFFFF) usize=rd(); if(csize===0xFFFFFFFF) csize=rd(); if(loff===0xFFFFFFFF) loff=rd(); } q+=4+sz; }
    }
    out.push({name,method,csize,usize,loff});
    p+=46+nl+xl+cl;
  }
  return out;
}
async function zipRead(readAt,ent){
  const h=await readAt(ent.loff,30), start=ent.loff+30+u16(h,26)+u16(h,28);
  const data=await readAt(start,ent.csize);
  if(ent.method===0) return data;
  if(ent.method===8) return inflate(data,false,ent.usize);
  throw new Error('Unsupported zip compression in '+ent.name);
}

/* ---------- LevelDB ---------- */
function blockContents(buf,off,size){
  const type=buf[off+size], raw=buf.subarray(off,off+size);
  if(type===0) return raw;
  if(type===2) return inflate(raw,true,size*6);
  if(type===4) return inflate(raw,false,size*6);
  if(type===1) return unsnappy(raw);
  throw new Error('Unknown LevelDB compression '+type);
}
// calls fn(keyBytes, valueStart, valueLen, block) for each entry; the key buffer is reused
function eachEntry(blk,fn){
  const nr=u32(blk,blk.length-4), lim=blk.length-4-4*nr;
  let key=new Uint8Array(64), kl=0, p=0;
  while(p<lim){
    let sh,ns,vl; [sh,p]=varint(blk,p); [ns,p]=varint(blk,p); [vl,p]=varint(blk,p);
    if(sh+ns>key.length){ const k2=new Uint8Array((sh+ns)*2); k2.set(key.subarray(0,sh)); key=k2; }
    key.set(blk.subarray(p,p+ns),sh); kl=sh+ns; p+=ns;
    fn(key.subarray(0,kl),p,vl,blk); p+=vl;
  }
}
function tableBlocks(buf){
  if(buf.length<48) return [];
  const f=buf.length-48;
  let p=f, mo,ms,io,is; [mo,p]=varint(buf,p); [ms,p]=varint(buf,p); [io,p]=varint(buf,p); [is,p]=varint(buf,p);
  if(u32(buf,buf.length-8)!==0x8b80fb57||u32(buf,buf.length-4)!==0xdb477524) throw new Error('bad table');
  const idx=blockContents(buf,io,is), out=[];
  eachEntry(idx,(k,vp,vl,b)=>{ let q=vp, off, size; [off,q]=varint(b,q); [size,q]=varint(b,q); out.push([off,size]); });
  return out;
}
// write-ahead log: calls fn(userKey, seq, isValue, value)
function eachLogRecord(buf,fn){
  const BS=32768; let p=0, parts=[];
  while(p+7<=buf.length){
    const left=BS-(p%BS); if(left<7){ p+=left; continue; }
    const len=u16(buf,p+4), type=buf[p+6];
    if(type===0&&len===0){ p+=left; continue; } // zero padding
    const data=buf.subarray(p+7,p+7+len); p+=7+len;
    if(type===1){ batch(data); parts=[]; }
    else if(type===2) parts=[data];
    else if(type===3) parts.push(data);
    else if(type===4){ parts.push(data); let t=0; for(const x of parts) t+=x.length; const all=new Uint8Array(t); let o=0; for(const x of parts){ all.set(x,o); o+=x.length; } batch(all); parts=[]; }
    else break;
  }
  function batch(b){
    if(b.length<12) return;
    let seq=u32(b,0)+u32(b,4)*4294967296; const count=u32(b,8); let q=12;
    for(let i=0;i<count&&q<b.length;i++,seq++){
      const tag=b[q++]; let kl; [kl,q]=varint(b,q); const key=b.subarray(q,q+kl); q+=kl;
      if(tag===1){ let vl; [vl,q]=varint(b,q); fn(key,seq,true,b.subarray(q,q+vl)); q+=vl; }
      else if(tag===0) fn(key,seq,false,null);
      else break;
    }
  }
}

/* ---------- NBT (little-endian) ---------- */
function nbtRead(b,p,root){
  const st={p}; const tag=b[st.p++]; if(tag!==10) throw new Error('NBT root is not a compound');
  const nl=u16(b,st.p); st.p+=2+nl;
  const v=nbtVal(b,st,10); return root?{value:v,end:st.p}:v;
}
function nbtVal(b,st,t){
  const dv=()=>new DataView(b.buffer,b.byteOffset+st.p);
  switch(t){
    case 1: { const v=(b[st.p]<<24)>>24; st.p+=1; return v; }
    case 2: { const v=(u16(b,st.p)<<16)>>16; st.p+=2; return v; }
    case 3: { const v=i32(b,st.p); st.p+=4; return v; }
    case 4: { const lo=u32(b,st.p), hi=i32(b,st.p+4); st.p+=8; return (BigInt(hi)<<32n)|BigInt(lo); }
    case 5: { const v=dv().getFloat32(0,true); st.p+=4; return v; }
    case 6: { const v=dv().getFloat64(0,true); st.p+=8; return v; }
    case 7: { const n=i32(b,st.p); st.p+=4; const v=b.slice(st.p,st.p+n); st.p+=n; return v; }
    case 8: { const n=u16(b,st.p); st.p+=2; const v=TD.decode(b.subarray(st.p,st.p+n)); st.p+=n; return v; }
    case 9: { const et=b[st.p++], n=i32(b,st.p); st.p+=4; const a=[]; for(let i=0;i<n;i++) a.push(nbtVal(b,st,et)); return a; }
    case 10: { const o={}; for(;;){ const ct=b[st.p++]; if(ct===0||ct===undefined) break; const n=u16(b,st.p); st.p+=2; const k=TD.decode(b.subarray(st.p,st.p+n)); st.p+=n; o[k]=nbtVal(b,st,ct); } return o; }
    case 11: { const n=i32(b,st.p); st.p+=4; const a=[]; for(let i=0;i<n;i++){ a.push(i32(b,st.p)); st.p+=4; } return a; }
    case 12: { const n=i32(b,st.p); st.p+=4; const a=[]; for(let i=0;i<n;i++){ a.push((BigInt(i32(b,st.p+4))<<32n)|BigInt(u32(b,st.p))); st.p+=8; } return a; }
  }
  throw new Error('bad NBT tag '+t);
}
function readLevelDat(b){
  // 8-byte header (storage version, length), then NBT
  try{ return nbtRead(b,8); }catch(e){ return nbtRead(b,0); }
}

/* ---------- block palette (shared by every chunk) ---------- */
// Only the states that change how a block looks are kept, so most worlds end up with a few hundred entries.
const KEEP=/(_type$|^color$|^(minecraft:)?(vertical_half|top_slot_bit|pillar_axis|liquid_depth|height|upper_block_bit|open_bit|upside_down_bit|weirdo_direction|lit|facing_direction|direction|cardinal_direction|age|growth|stripped_bit|dead_bit|head_piece_bit|moisturized_amount|block_face)$)/;
function makePalette(){
  const P={names:['minecraft:air'],states:[''],key:new Map([['minecraft:air|',0]])};
  P.id=(name,states)=>{ const k=name+'|'+states; let i=P.key.get(k); if(i===undefined){ i=P.names.length; P.names.push(name); P.states.push(states); P.key.set(k,i); } return i; };
  return P;
}
// one palette entry: compound {name, states:{...}, version} -> palette id. Returns [id, end]
function paletteEntry(P,b,p,cache){
  // fast path: identical bytes seen before
  const st={p}; const tag=b[st.p++]; if(tag!==10) throw new Error('bad palette entry');
  const nl=u16(b,st.p); st.p+=2+nl;
  const start=st.p; const o=nbtVal(b,st,10); const end=st.p;
  const name=String(o.name||'minecraft:unknown'); let s='';
  if(o.states&&typeof o.states==='object'){ const ks=Object.keys(o.states).filter(k=>KEEP.test(k)).sort(); s=ks.map(k=>k+'='+o.states[k]).join(','); }
  else if(o.val!==undefined) s='val='+o.val; // pre-1.13 palettes
  return [P.id(name.indexOf(':')<0?'minecraft:'+name:name,s),end];
}

/* ---------- sub-chunks ---------- */
// Returns {y, layers:[Uint16Array(4096) of palette ids]} with index x*256+z*16+y (Bedrock's XZY order)
function decodeSubChunk(P,b,keyY){
  let p=0; const ver=b[p++]; let n=1, y=keyY;
  if(ver===8||ver===9){ n=b[p++]; if(ver===9){ y=(b[p++]<<24)>>24; } }
  else if(ver===1){ n=1; }
  else return legacySubChunk(P,b,ver,keyY);
  const layers=[];
  for(let l=0;l<n&&p<b.length;l++){
    const hdr=b[p++], bits=hdr>>1, ids=new Uint16Array(4096);
    if(hdr&1) throw new Error('runtime palette on disk');
    let words=0, bpw=0;
    if(bits){ bpw=Math.floor(32/bits); words=Math.ceil(4096/bpw); }
    const wp=p; p+=words*4;
    let psize=1;
    if(bits||b[p]!==10){ psize=i32(b,p); p+=4; }
    if(psize<1||psize>4096) throw new Error('bad palette size');
    const pal=new Uint16Array(psize);
    for(let i=0;i<psize;i++){ const r=paletteEntry(P,b,p); pal[i]=r[0]; p=r[1]; }
    if(!bits){ ids.fill(pal[0]); }
    else {
      const mask=(1<<bits)-1; let i=0;
      for(let w=0;w<words;w++){ let word=u32(b,wp+w*4); for(let k=0;k<bpw&&i<4096;k++,i++){ const v=word&mask; word>>>=bits; ids[i]=v<psize?pal[v]:0; } }
    }
    layers.push(ids);
  }
  return {y,layers};
}
// Very old (pre-1.2.13) sub-chunks store numeric block ids. Only the common ones are named here.
const LEGACY={0:'air',1:'stone',2:'grass_block',3:'dirt',4:'cobblestone',5:'oak_planks',7:'bedrock',8:'flowing_water',9:'water',10:'flowing_lava',11:'lava',12:'sand',13:'gravel',14:'gold_ore',15:'iron_ore',16:'coal_ore',17:'oak_log',18:'oak_leaves',20:'glass',21:'lapis_ore',24:'sandstone',31:'short_grass',32:'deadbush',35:'white_wool',37:'dandelion',38:'poppy',39:'brown_mushroom',40:'red_mushroom',43:'smooth_stone_double_slab',44:'smooth_stone_slab',45:'brick_block',48:'mossy_cobblestone',49:'obsidian',50:'torch',53:'oak_stairs',54:'chest',56:'diamond_ore',58:'crafting_table',60:'farmland',61:'furnace',73:'redstone_ore',78:'snow_layer',79:'ice',80:'snow',81:'cactus',82:'clay',83:'reeds',85:'oak_fence',86:'pumpkin',87:'netherrack',88:'soul_sand',89:'glowstone',98:'stone_bricks',103:'melon_block',106:'vine',110:'mycelium',111:'waterlily',112:'nether_brick',121:'end_stone',129:'emerald_ore',155:'quartz_block',159:'white_terracotta',161:'acacia_leaves',162:'acacia_log',172:'hardened_clay',174:'packed_ice',175:'tall_grass',198:'grass_path',243:'podzol'};
function legacySubChunk(P,b,ver,keyY){
  if(b.length<4096+2048+1) return {y:keyY,layers:[]};
  const ids=new Uint16Array(4096), map=new Map();
  for(let i=0;i<4096;i++){ const v=b[1+i]; let id=map.get(v); if(id===undefined){ id=P.id('minecraft:'+(LEGACY[v]||'legacy_'+v),''); map.set(v,id); } ids[i]=id; }
  return {y:keyY,layers:[ids]};
}

/* ---------- Data3D biomes ---------- */
// returns array of {pal:Int32Array, ids:Uint16Array|null} per sub-chunk from the bottom, or null
function decodeBiomes(b){
  try{
    let p=512; const out=[]; let prev=null;
    while(p<b.length&&out.length<32){
      const hdr=b[p++];
      if(hdr===0xFF){ out.push(prev); continue; }
      const bits=hdr>>1; let ids=null, bpw=0, words=0;
      if(bits){ bpw=Math.floor(32/bits); words=Math.ceil(4096/bpw); ids=new Uint16Array(4096); const mask=(1<<bits)-1; let i=0;
        for(let w=0;w<words;w++){ let word=u32(b,p+w*4); for(let k=0;k<bpw&&i<4096;k++,i++){ ids[i]=word&mask; word>>>=bits; } }
        p+=words*4; }
      let ps=1; if(bits){ ps=i32(b,p); p+=4; }
      if(ps<1||ps>4096) return out.length?out:null;
      const pal=new Int32Array(ps); for(let i=0;i<ps;i++){ pal[i]=i32(b,p); p+=4; }
      prev={pal,ids}; out.push(prev);
    }
    return out;
  }catch(e){ return null; }
}

/* ---------- keys ---------- */
const TAG={DATA3D:43,VERSION:44,DATA2D:45,SUB:47,LEGACY:48,FINAL:54,OLDVER:118};
// chunk key -> {x,z,dim,tag,idx} or null
function chunkKey(k){
  const n=k.length;
  if(n!==9&&n!==10&&n!==13&&n!==14) return null;
  const x=i32(k,0), z=i32(k,4); let dim=0, t=8;
  if(n>=13){ dim=i32(k,8); t=12; if(dim!==1&&dim!==2) return null; }
  const tag=k[t];
  if(tag===TAG.SUB){ if(n!==t+2) return null; return {x,z,dim,tag,idx:(k[t+1]<<24)>>24}; }
  if(n!==t+1) return null;
  if(tag===TAG.DATA3D||tag===TAG.DATA2D||tag===TAG.VERSION||tag===TAG.LEGACY||tag===TAG.OLDVER||tag===TAG.FINAL) return {x,z,dim,tag,idx:0};
  return null;
}
const SPECIAL=new Set(['~local_player','portals','LevelChunkMetaDataDictionary']);

/* ---------- the world ---------- */
// files: [{name, bytes:Uint8Array}] for the db folder (*.ldb, *.log); progress(fraction, text)
function openWorld(files,progress){
  progress=progress||(()=>{});
  const W={files:[],keys:new Map(),special:{},players:[],palette:makePalette(),dims:[new Set(),new Set(),new Set()],errors:0,blockCache:new Map()};
  const tables=files.filter(f=>/\.(ldb|sst)$/i.test(f.name)), logs=files.filter(f=>/\.log$/i.test(f.name)&&!/LOG(\.old)?$/.test(f.name));
  let total=0; for(const f of [...tables,...logs]) total+=f.bytes.length; let done=0;
  const consider=(key,seq,isVal,loc)=>{
    const ck=chunkKey(key);
    if(!ck){
      let s=null; if(key.length<64){ s=TD.decode(key); }
      if(s&&(SPECIAL.has(s)||/^player_/.test(s))){ const old=W.special[s]; if(!old||old.seq<seq) W.special[s]={seq,val:isVal?loc():null}; }
      return;
    }
    const id=ck.dim+','+ck.x+','+ck.z+','+ck.tag+','+ck.idx, old=W.keys.get(id);
    if(old&&old.seq>=seq) return;
    W.keys.set(id,{seq,del:!isVal,ck,loc:isVal?loc():null});
  };
  tables.forEach((f,fi)=>{
    W.files.push(f);
    let blocks; try{ blocks=tableBlocks(f.bytes); }catch(e){ W.errors++; return; }
    f.blocks=blocks;
    blocks.forEach(([off,size],bi)=>{
      let blk; try{ blk=blockContents(f.bytes,off,size); }catch(e){ W.errors++; return; }
      eachEntry(blk,(k,vp,vl)=>{
        const n=k.length-8; if(n<0) return;
        const lo=u32(k,n), hi=u32(k,n+4), type=lo&255, seq=hi*16777216+(lo>>>8);
        const uk=k.subarray(0,n);
        consider(uk,seq,type===1,()=>({f:W.files.length-1,b:bi,o:vp,n:vl}));
      });
      done+=size; if(bi%8===0) progress(done/total*.5,'Reading '+f.name);
    });
  });
  logs.forEach(f=>{
    try{ eachLogRecord(f.bytes,(k,seq,isVal,v)=>consider(k,seq,isVal,()=>({v:v.slice()}))); }catch(e){ W.errors++; }
    done+=f.bytes.length; progress(done/total*.5,'Reading '+f.name);
  });
  // resolve special values that live in tables
  for(const k in W.special){ const s=W.special[k]; if(s.val&&!s.val.v) s.val={v:valueOf(W,s.val)}; else if(s.val) s.val=s.val; }
  for(const [id,e] of W.keys){ if(!e.del) W.dims[e.ck.dim].add(e.ck.x+','+e.ck.z); }
  return W;
}
function valueOf(W,loc){
  if(loc.v) return loc.v;
  const f=W.files[loc.f], ck=loc.f+':'+loc.b;
  let blk=W.blockCache.get(ck);
  if(!blk){ const [off,size]=f.blocks[loc.b]; blk=blockContents(f.bytes,off,size); W.blockCache.set(ck,blk); if(W.blockCache.size>48) W.blockCache.delete(W.blockCache.keys().next().value); }
  return blk.subarray(loc.o,loc.o+loc.n);
}
function getVal(W,dim,x,z,tag,idx){ const e=W.keys.get(dim+','+x+','+z+','+tag+','+(idx||0)); if(!e||e.del) return null; return valueOf(W,e.loc); }

/* ---------- world info ---------- */
// Coordinates from a world file must be numbers (a doctored level.dat could hold text there); null if they aren't.
function coords(a){ if(!Array.isArray(a)||a.length<3) return null; const v=a.slice(0,3).map(Number); return v.every(Number.isFinite)?v.map(Math.floor):null; }
function worldInfo(W,levelDat,levelName){
  const info={name:levelName||'',spawn:null,seed:null,version:null,player:null,portals:[],chunks:W.dims.map(s=>s.size),errors:W.errors};
  if(levelDat){ try{ const d=readLevelDat(levelDat); info.name=info.name||d.LevelName||''; info.spawn=coords([d.SpawnX,d.SpawnY,d.SpawnZ]); info.seed=d.RandomSeed!==undefined?String(d.RandomSeed):null;
    if(Array.isArray(d.lastOpenedWithVersion)) info.version=d.lastOpenedWithVersion.slice(0,3).join('.'); info.gameType=d.GameType; info.flat=d.Generator===2; info.time=d.Time!==undefined?Number(d.Time):null; }catch(e){} }
  const lp=W.special['~local_player'];
  if(lp&&lp.val&&lp.val.v){ try{ const d=nbtRead(lp.val.v,0); if(Array.isArray(d.Pos)) info.player={pos:d.Pos.map(Number),dim:d.DimensionId|0}; }catch(e){} }
  for(const k in W.special){ if(!/^player_/.test(k)) continue; const s=W.special[k]; if(!s.val||!s.val.v) continue; try{ const d=nbtRead(s.val.v,0); if(Array.isArray(d.Pos)) info.players=(info.players||[]).concat([{pos:d.Pos.map(Number),dim:d.DimensionId|0}]); }catch(e){} }
  const pt=W.special.portals;
  if(pt&&pt.val&&pt.val.v){ try{ const d=nbtRead(pt.val.v,0); const recs=(d.data&&d.data.PortalRecords)||[]; info.portals=(Array.isArray(recs)?recs:[]).map(r=>({dim:r.DimId|0,x:+r.TpX,y:+r.TpY,z:+r.TpZ,span:r.Span|0,xa:r.Xa|0,za:r.Za|0})).filter(r=>Number.isFinite(r.x)&&Number.isFinite(r.y)&&Number.isFinite(r.z)); }catch(e){} }
  return info;
}

/* ---------- surface map ---------- */
// For every chunk in a dimension: the highest block in each column (at or below cutY when given), what it is,
// how deep the water above the floor is, and the biome there.
// Returns packed arrays: cx,cz (Int32Array n), top (Int16Array n*256), id (Uint16Array n*256), depth (Uint8Array n*256), biome (Int16Array n*256)
function surfaceMap(W,dim,cutY,progress){
  progress=progress||(()=>{});
  const P=W.palette, see=seeThrough(P);
  const M=mapArrays([...W.dims[dim]]), cut=cutY===undefined||cutY===null?32767:cutY;
  // gather sub-chunk entries per chunk, sorted top-down so most columns are done after one or two
  const subs=new Map();
  for(const [k,e] of W.keys){ if(e.del||e.ck.dim!==dim||e.ck.tag!==TAG.SUB) continue; const s=e.ck.x+','+e.ck.z; let a=subs.get(s); if(!a){ a=[]; subs.set(s,a); } a.push(e); }
  let ci=0;
  for(const [s,arr] of subs){
    const i=M.byChunk.get(s); if(i===undefined) continue;
    arr.sort((a,b)=>b.ck.idx-a.ck.idx);
    scanChunk(W,arr.map(e=>({y0:e.ck.idx*16,get:()=>decodeSubChunk(P,valueOf(W,e.loc),e.ck.idx)})),cut,see,M,i*256);
    // biome at the top block
    const d3=getVal(W,dim,M.cx[i],M.cz[i],TAG.DATA3D);
    if(d3){ const bs=decodeBiomes(d3); if(bs){ const minY=dim===0?(bs.length>=24?-64:0):0, base=i*256;
      for(let c=0;c<256;c++){ const t=M.top[base+c]; if(t===-32768) continue; const si=Math.floor((t-minY)/16), st=bs[Math.max(0,Math.min(bs.length-1,si))]; if(!st) continue;
        const x=c&15, z=c>>4; M.biome[base+c]=st.ids?st.pal[st.ids[x*256+z*16+((t-minY)&15)]]:st.pal[0]; } } }
    if(++ci%64===0) progress(ci/subs.size,'Drawing the map');
  }
  return finishMap(M,see);
}
function mapArrays(list){
  const n=list.length, M={n,cx:new Int32Array(n),cz:new Int32Array(n),top:new Int16Array(n*256).fill(-32768),id:new Uint16Array(n*256),floor:new Int16Array(n*256).fill(-32768),biome:new Int16Array(n*256).fill(-1),byChunk:new Map()};
  list.forEach((s,i)=>{ const [x,z]=s.split(',').map(Number); M.cx[i]=x; M.cz[i]=z; M.byChunk.set(s,i); });
  return M;
}
function finishMap(M,see){
  const n=M.n, depth=new Uint8Array(n*256), {top,floor,id}=M;
  for(let k=0;k<n*256;k++){ if(top[k]!==-32768&&floor[k]!==-32768&&see.water.has(id[k])) depth[k]=Math.min(255,top[k]-floor[k]); else if(see.water.has(id[k])) depth[k]=255; }
  return {cx:M.cx,cz:M.cz,top,id,depth,biome:M.biome,n};
}
// One chunk's columns: the highest block (at or below cut) and the floor under any water.
// list: [{y0, get()->{y, layers:[Uint16Array(4096) XZY]}}], top sub-chunk first.
function scanChunk(W,list,cut,see,M,base){
  const {top,id,floor}=M;
  let todo=256, todoF=256; const doneTop=new Uint8Array(256), doneFloor=new Uint8Array(256);
  for(const e of list){
    if(todo===0&&todoF===0) break;
    if(e.y0>cut) continue;
    let sc; try{ sc=e.get(); }catch(err){ W.errors++; continue; }
    if(!sc||!sc.layers.length) continue;
    const L0=sc.layers[0], L1=sc.layers[1], yb=sc.y*16;
    for(let c=0;c<256;c++){
      if(doneTop[c]&&doneFloor[c]) continue;
      const x=c&15, z=c>>4, col=x*256+z*16;
      for(let ly=Math.min(15,cut-yb);ly>=0;ly--){
        let b=L0[col+ly]; const w=L1?L1[col+ly]:0;
        if(b===0&&w) b=w;
        if(b===0) continue;
        if(see.cover.has(b)&&!w) continue; // grass tufts, flowers and leaf litter: show the ground under them
        const wet=w&&see.water.has(w)||see.water.has(b);
        if(!doneTop[c]){ doneTop[c]=1; todo--; top[base+c]=yb+ly; id[base+c]=wet&&!see.solidTop.has(b)?(see.water.has(b)?b:w):b; }
        if(!doneFloor[c]&&!wet&&!see.water.has(b)){ doneFloor[c]=1; todoF--; floor[base+c]=yb+ly; break; }
        if(doneFloor[c]) break;
      }
    }
  }
}
// which palette ids are water, which "wet" blocks still show on top (lily pads), and which are ground cover.
// The palette grows while sub-chunks are decoded, so each id is sorted out the first time it's asked about.
const WATER_RE=/:(flowing_)?water$|:bubble_column$/, LILY_RE=/lily|waterlily/,
  COVER_RE=/:(short_grass|tallgrass|tall_grass|fern|large_fern|dead_bush|deadbush|bush|firefly_bush|short_dry_grass|tall_dry_grass|leaf_litter|wildflowers|pink_petals|dandelion|poppy|red_flower|yellow_flower|blue_orchid|allium|azure_bluet|[a-z]+_tulip|oxeye_daisy|cornflower|lily_of_the_valley|torchflower|sunflower|lilac|rose_bush|peony|double_plant|(open|closed)_eyeblossom|cactus_flower|vine|glow_lichen|sculk_vein|resin_clump|brown_mushroom|red_mushroom|sweet_berry_bush|torch|pale_hanging_moss|hanging_roots|spore_blossom|seagrass|kelp|kelp_plant)$/;
function seeThrough(P){
  const cls=[]; const kind=id=>{ let k=cls[id]; if(k===undefined){ const nm=P.names[id]||''; k=WATER_RE.test(nm)?1:LILY_RE.test(nm)?2:COVER_RE.test(nm)?3:4; cls[id]=k; } return k; };
  return {water:{has:id=>kind(id)===1},solidTop:{has:id=>kind(id)===2},cover:{has:id=>kind(id)===3}};
}

/* ---------- a block of the world, for the 3D view ---------- */
// Returns Uint16Array palette ids, index ((y-y0)*SZ + (z-z0))*SX + (x-x0), inclusive bounds
function readVolume(W,dim,x0,z0,x1,z1,y0,y1){
  const SX=x1-x0+1, SZ=z1-z0+1, SY=y1-y0+1, vol=new Uint16Array(SX*SY*SZ), P=W.palette, see=seeThrough(P);
  for(let cx=Math.floor(x0/16);cx<=Math.floor(x1/16);cx++) for(let cz=Math.floor(z0/16);cz<=Math.floor(z1/16);cz++){
    for(let si=Math.floor(y0/16);si<=Math.floor(y1/16);si++){
      const v=getVal(W,dim,cx,cz,TAG.SUB,si); if(!v) continue;
      let sc; try{ sc=decodeSubChunk(P,v,si); }catch(e){ W.errors++; continue; }
      putSection(vol,sc,cx,cz,x0,z0,x1,z1,y0,y1,SX,SZ,see);
    }
  }
  return {vol,SX,SY,SZ};
}
function putSection(vol,sc,cx,cz,x0,z0,x1,z1,y0,y1,SX,SZ,see){
  if(!sc.layers.length) return;
  const L0=sc.layers[0], L1=sc.layers[1], yb=sc.y*16;
  for(let lx=0;lx<16;lx++){ const x=cx*16+lx; if(x<x0||x>x1) continue;
    for(let lz=0;lz<16;lz++){ const z=cz*16+lz; if(z<z0||z>z1) continue;
      for(let ly=0;ly<16;ly++){ const y=yb+ly; if(y<y0||y>y1) continue;
        const k=lx*256+lz*16+ly; let b=L0[k]; if(b===0&&L1&&L1[k]&&see.water.has(L1[k])) b=L1[k];
        vol[((y-y0)*SZ+(z-z0))*SX+(x-x0)]=b; } } }
}
// Lowest and highest sub-chunk with data in an area, for picking a sensible height range
function yRange(W,dim,x0,z0,x1,z1){
  let lo=1e9, hi=-1e9;
  for(const [k,e] of W.keys){ const c=e.ck; if(e.del||c.dim!==dim||c.tag!==TAG.SUB) continue; if(c.x*16+15<x0||c.x*16>x1||c.z*16+15<z0||c.z*16>z1) continue; lo=Math.min(lo,c.idx); hi=Math.max(hi,c.idx); }
  return lo>hi?null:[lo*16,hi*16+15];
}

/* ---------- Java Edition worlds ----------
   A Java world folder: level.dat (gzip, big-endian NBT), region/r.X.Z.mca for each dimension (Anvil:
   an 8 KiB table of chunk offsets, then each chunk as zlib, gzip, LZ4 or plain big-endian NBT), poi/ for
   portals and the player's file. Since Java 26.1 the dimensions live in dimensions/minecraft/<name>/ and
   players in players/data/. Chunks from 1.13 on are read (block palettes); older chunks are skipped.
   Region files are read only when needed, so big worlds don't have to fit in memory at once. */
const u32be=(b,p)=>(b[p]<<24|b[p+1]<<16|b[p+2]<<8|b[p+3])>>>0;
const i32be=(b,p)=>b[p]<<24|b[p+1]<<16|b[p+2]<<8|b[p+3];
function gunzip(b){
  if(b[0]!==0x1f||b[1]!==0x8b) throw new Error('not gzip');
  const flg=b[3]; let p=10;
  if(flg&4) p+=2+(b[p]|b[p+1]<<8);
  if(flg&8){ while(b[p]) p++; p++; }
  if(flg&16){ while(b[p]) p++; p++; }
  if(flg&2) p+=2;
  return inflate(b.subarray(p),false,b.length*6);
}
// lz4-java's block stream ("LZ4Block" + token, lengths and checksum per block), as Minecraft writes it
function unlz4(b){
  const parts=[]; let p=0, total=0;
  while(p+21<=b.length&&b[p]===0x4c&&b[p+1]===0x5a&&b[p+2]===0x34){
    const tok=b[p+8], clen=u32(b,p+9), dlen=u32(b,p+13); p+=21;
    if(!dlen&&!clen) break;
    const src=b.subarray(p,p+clen); p+=clen;
    if((tok&0xF0)===0x10){ parts.push(src); total+=src.length; continue; }
    const out=new Uint8Array(dlen); let s=0, o=0;
    while(s<src.length){
      const t=src[s++]; let lit=t>>4;
      if(lit===15){ let k; do{ k=src[s++]; lit+=k; }while(k===255); }
      out.set(src.subarray(s,s+lit),o); o+=lit; s+=lit;
      if(s>=src.length) break;
      const off=src[s]|src[s+1]<<8; s+=2; let ml=t&15;
      if(ml===15){ let k; do{ k=src[s++]; ml+=k; }while(k===255); }
      ml+=4; if(!off||off>o) throw new Error('bad lz4 offset');
      for(let k=0;k<ml;k++,o++) out[o]=out[o-off];
    }
    parts.push(out.subarray(0,o)); total+=o;
  }
  if(parts.length===1) return parts[0];
  const all=new Uint8Array(total); let o=0; for(const x of parts){ all.set(x,o); o+=x.length; } return all;
}
/* big-endian NBT. Long arrays stay as bytes ({L: Uint8Array, n}) so packed block data needs no BigInt. */
function nbtBE(b,p){
  const st={p:p||0}; const tag=b[st.p++]; if(tag!==10) throw new Error('NBT root is not a compound');
  const nl=b[st.p]<<8|b[st.p+1]; st.p+=2+nl;
  return beVal(b,st,10);
}
function beVal(b,st,t){
  let p=st.p;
  switch(t){
    case 1: st.p=p+1; return (b[p]<<24)>>24;
    case 2: st.p=p+2; return ((b[p]<<8|b[p+1])<<16)>>16;
    case 3: st.p=p+4; return i32be(b,p);
    case 4: st.p=p+8; return (BigInt(i32be(b,p))<<32n)|BigInt(u32be(b,p+4));
    case 5: st.p=p+4; return new DataView(b.buffer,b.byteOffset+p,4).getFloat32(0,false);
    case 6: st.p=p+8; return new DataView(b.buffer,b.byteOffset+p,8).getFloat64(0,false);
    case 7: { const n=i32be(b,p); st.p=p+4+n; return b.subarray(p+4,p+4+n); }
    case 8: { const n=b[p]<<8|b[p+1]; st.p=p+2+n; return TD.decode(b.subarray(p+2,p+2+n)); }
    case 9: { const et=b[p], n=i32be(b,p+1); st.p=p+5; const a=new Array(Math.max(0,n)); for(let i=0;i<n;i++) a[i]=beVal(b,st,et); return a; }
    case 10: { const o={}; for(;;){ const ct=b[st.p++]; if(ct===0||ct===undefined) break; const n=b[st.p]<<8|b[st.p+1]; const k=TD.decode(b.subarray(st.p+2,st.p+2+n)); st.p+=2+n; o[k]=beVal(b,st,ct); } return o; }
    case 11: { const n=i32be(b,p); st.p=p+4+n*4; const a=new Array(n); for(let i=0;i<n;i++) a[i]=i32be(b,p+4+i*4); return a; }
    case 12: { const n=i32be(b,p); st.p=p+4+n*8; return {L:b.subarray(p+4,p+4+n*8),n}; }
  }
  throw new Error('bad NBT tag '+t);
}
// value number i of a packed long array, entries of `bits` bits. Since 1.16 (data version 2529) entries
// don't cross from one long into the next; before that they do.
function packedGet(L,i,bits,per){
  let bit;
  if(per){ const w=Math.floor(i/per); bit=w*64+(i-w*per)*bits; } else bit=i*bits;
  let v=0, got=0;
  while(got<bits){
    const w32=bit>>5, off=bit&31, lw=w32>>1, word=(w32&1)?u32be(L,lw*8):u32be(L,lw*8+4); // low half of each long first
    const take=Math.min(bits-got,32-off);
    v|=((word>>>off)&((1<<take)-1))<<got; got+=take; bit+=take;
  }
  return v;
}
function packedBits(len,n,minBits,spans){ // bits per entry for `len` entries in n longs
  if(spans) return Math.round(n*64/len);
  for(let b=minBits;b<=16;b++) if(Math.ceil(len/Math.floor(64/b))===n) return b;
  return Math.max(minBits,Math.ceil(Math.log2(len)));
}
const JAVA_RENAME={grass:'short_grass',snow:'snow_layer',snow_block:'snow',jack_o_lantern:'lit_pumpkin',beetroots:'beetroot',cave_air:'air',void_air:'air'};
const JAVA_WET=/^(seagrass|tall_seagrass|kelp|kelp_plant)$/;
const STAIR_DIR={east:0,west:1,south:2,north:3};
// a Java palette entry {Name, Properties} -> [palette id, holds water]
function javaBlock(W,e){
  const props=e.Properties||null, nm=String(e.Name||'minecraft:air');
  const key=props?nm+'|'+Object.keys(props).sort().map(k=>k+'='+props[k]).join(','):nm;
  let r=W.jcache.get(key); if(r) return r;
  let n=nm.replace(/^minecraft:/,''); const ns=nm.indexOf(':')>0?nm.slice(0,nm.indexOf(':')):'minecraft';
  n=JAVA_RENAME[n]||n; const s=[]; const q=props||{};
  if(q.axis) s.push('pillar_axis='+q.axis);
  if((n==='water'||n==='lava')&&q.level!==undefined) s.push('liquid_depth='+q.level);
  if(/_slab$/.test(n)){ if(q.type==='double') n=n.replace(/_slab$/,'_double_slab'); else if(q.type==='top') s.push('vertical_half=top'); }
  if(/_stairs$/.test(n)){ if(q.half==='top') s.push('upside_down_bit=1'); s.push('weirdo_direction='+(STAIR_DIR[q.facing]||0)); }
  if(/_door$/.test(n)&&!/trapdoor/.test(n)){ if(q.half==='upper') s.push('upper_block_bit=1'); if(q.open==='true') s.push('open_bit=1'); }
  if(/_trapdoor$/.test(n)){ if(q.half==='top') s.push('upside_down_bit=1'); if(q.open==='true') s.push('open_bit=1'); }
  if(q.age!==undefined&&/^(wheat|carrots|potatoes|beetroot)$/.test(n)) s.push('growth='+(n==='beetroot'?Math.round(+q.age*7/3):q.age));
  if(n==='snow_layer'&&q.layers) s.push('height='+(+q.layers-1));
  if(q.lit==='true') s.push('lit=1');
  const id=n==='air'?0:W.palette.id(ns+':'+n,s.sort().join(','));
  r=[id,q.waterlogged==='true'||JAVA_WET.test(n)?1:0]; W.jcache.set(key,r); return r;
}
// one section -> {y, layers:[blocks, water]} in Bedrock's XZY order, so the map and 3D code work for both
function javaSection(W,sec,spans){
  const bs=sec.block_states, pal=bs?bs.palette:sec.Palette, data=bs?bs.data:sec.BlockStates;
  if(!pal||!pal.length) return null;
  const ids=new Uint16Array(pal.length), wet=new Uint8Array(pal.length); let anyWet=0, solid=0;
  for(let i=0;i<pal.length;i++){ const r=javaBlock(W,pal[i]); ids[i]=r[0]; wet[i]=r[1]; anyWet|=r[1]; if(r[0]) solid=1; }
  if(!solid&&!anyWet) return {y:sec.Y,layers:[]};
  const L0=new Uint16Array(4096), L1=anyWet?new Uint16Array(4096):null, water=W.waterId;
  if(pal.length===1||!data||!data.n){ L0.fill(ids[0]); if(L1&&wet[0]) L1.fill(water); }
  else {
    const bits=packedBits(4096,data.n,4,spans), per=spans?0:Math.floor(64/bits), L=data.L;
    for(let i=0;i<4096;i++){
      const v=packedGet(L,i,bits,per), j=(i&15)*256+((i>>4)&15)*16+(i>>8); // Java YZX -> XZY
      if(v<ids.length){ L0[j]=ids[v]; if(L1&&wet[v]) L1[j]=water; }
    }
  }
  return {y:sec.Y,layers:L1?[L0,L1]:[L0]};
}
const JAVA_BIOME={ocean:0,plains:1,desert:2,windswept_hills:3,mountains:3,forest:4,taiga:5,swamp:6,river:7,nether_wastes:8,nether:8,the_end:9,small_end_islands:9,end_midlands:9,end_highlands:9,end_barrens:9,
  frozen_river:11,snowy_plains:12,snowy_tundra:12,mushroom_fields:14,beach:16,jungle:21,sparse_jungle:23,jungle_edge:23,deep_ocean:24,stony_shore:25,stone_shore:25,snowy_beach:26,birch_forest:27,dark_forest:29,
  snowy_taiga:30,old_growth_pine_taiga:32,giant_tree_taiga:32,windswept_forest:34,wooded_mountains:34,savanna:35,savanna_plateau:36,badlands:37,wooded_badlands:38,wooded_badlands_plateau:38,warm_ocean:40,deep_warm_ocean:41,lukewarm_ocean:42,
  deep_lukewarm_ocean:43,cold_ocean:44,deep_cold_ocean:45,frozen_ocean:46,deep_frozen_ocean:47,bamboo_jungle:48,sunflower_plains:129,windswept_gravelly_hills:131,gravelly_mountains:131,flower_forest:132,ice_spikes:140,
  old_growth_birch_forest:155,tall_birch_forest:155,old_growth_spruce_taiga:160,giant_spruce_taiga:160,windswept_savanna:163,shattered_savanna:163,eroded_badlands:165,soul_sand_valley:178,crimson_forest:179,warped_forest:180,basalt_deltas:181,
  jagged_peaks:182,frozen_peaks:183,snowy_slopes:184,grove:185,meadow:186,lush_caves:187,dripstone_caves:188,stony_peaks:189,deep_dark:190,mangrove_swamp:191,cherry_grove:192,pale_garden:193};
const JAVA_OLD_BIOME={170:178,171:179,172:180,173:181}; // numeric ids before 1.18; the rest match Bedrock's
const javaBiomeId=v=>typeof v==='number'?(JAVA_OLD_BIOME[v]!==undefined?JAVA_OLD_BIOME[v]:v):(JAVA_BIOME[String(v).replace(/^minecraft:/,'')]!==undefined?JAVA_BIOME[String(v).replace(/^minecraft:/,'')]:-1);
// a chunk's NBT -> {sections:[{y0, get}] top-down, biome(x,y,z)} or null when it isn't generated far enough or is too old
const JAVA_DONE=/^(minecraft:)?(features|initialize_light|light|spawn|heightmaps|full|decorated|lighted|mobs_spawned|finalized|fullchunk|postprocessed)$/;
function javaChunk(W,root){
  const lv=root.Level||root, secs=lv.sections||lv.Sections, dv=root.DataVersion|0;
  if(!Array.isArray(secs)) return null;
  if(lv.Status!==undefined&&!JAVA_DONE.test(String(lv.Status))) return null;
  if(secs.some(s=>s.Blocks&&!s.Palette&&!s.block_states)){ W.old++; return null; }
  const spans=dv>0&&dv<2529, list=[];
  for(const sec of secs){ if(typeof sec.Y!=='number') continue; if(!(sec.block_states||sec.Palette)) continue; let sc;
    list.push({y0:sec.Y*16,sec,get:()=>sc!==undefined?sc:(sc=javaSection(W,sec,spans))}); }
  list.sort((a,b)=>b.y0-a.y0);
  let biome;
  if(secs.some(s=>s.biomes)){ const by=new Map(); for(const s of secs) if(s.biomes) by.set(s.Y,s.biomes);
    biome=(x,y,z)=>{ const b=by.get(Math.floor(y/16)); if(!b||!b.palette||!b.palette.length) return -1; if(b.palette.length===1||!b.data) return javaBiomeId(b.palette[0]);
      const bits=packedBits(64,b.data.n,1,false), i=(((y&15)>>2)<<4)|((z>>2)<<2)|(x>>2), v=packedGet(b.data.L,i,bits,Math.floor(64/bits)); return v<b.palette.length?javaBiomeId(b.palette[v]):-1; }; }
  else if(Array.isArray(lv.Biomes)||lv.Biomes&&lv.Biomes.length){ const a=lv.Biomes;
    biome=a.length>=1024?(x,y,z)=>javaBiomeId(a[(Math.max(0,Math.min(a.length/16-1,y>>2))<<4)|((z>>2)<<2)|(x>>2)]):(x,y,z)=>javaBiomeId(a[z*16+x]); }
  else biome=()=>-1;
  return {sections:list,biome};
}
// where a region file sits: [dim, rx, rz, kind] or null. kind: 'region' or 'poi'
function javaRegionPath(name){
  const seg=name.replace(/\\/g,'/').split('/'), f=seg[seg.length-1], m=/^[rc]\.(-?\d+)\.(-?\d+)\.mc([ac])$/.exec(f);
  if(!m) return null; const kind=seg[seg.length-2]; if(kind!=='region'&&kind!=='poi') return null;
  const up=seg[seg.length-3]||'', up2=seg[seg.length-4]||'', up3=seg[seg.length-5]||'';
  let dim=0;
  if(up3==='dimensions'){ if(up2!=='minecraft') return null; dim={overworld:0,the_nether:1,the_end:2}[up]; if(dim===undefined) return null; }
  else if(up==='DIM-1') dim=1; else if(up==='DIM1') dim=2;
  return {dim,rx:+m[1],rz:+m[2],kind,ext:m[3]==='c'};
}
function isJavaFile(name){ return /(^|\/)level\.dat$/i.test(name)||!!javaRegionPath(name)||/(^|\/)(players\/data|playerdata)\/[^/]+\.dat$/.test(name)||/(^|\/)data\/minecraft\/world_gen_settings\.dat$/.test(name); }
// files: [{name, size, read(offset,length)->Promise<Uint8Array>}]
async function openJava(files,progress){
  progress=progress||(()=>{});
  const W={java:true,palette:makePalette(),dims:[new Set(),new Set(),new Set()],regions:new Map(),poi:[],mcc:new Map(),errors:0,old:0,jcache:new Map()};
  W.waterId=W.palette.id('minecraft:water','liquid_depth=0');
  const regs=[];
  for(const f of files){ const r=javaRegionPath(f.name); if(!r) continue;
    if(r.ext){ W.mcc.set(r.dim+','+r.kind+','+f.name.split('/').pop(),f); continue; }
    if(r.kind==='poi'){ W.poi.push({f,r}); continue; }
    if(f.size<8192) continue; regs.push({f,r}); }
  let done=0;
  for(const {f,r} of regs){
    let head; try{ head=await f.read(0,4096); }catch(e){ W.errors++; continue; }
    const R={f,dim:r.dim,rx:r.rx,rz:r.rz,head,name:f.name.split('/').pop()}; W.regions.set(r.dim+','+r.rx+','+r.rz,R);
    for(let i=0;i<1024;i++){ if(head[i*4+3]&&(head[i*4]|head[i*4+1]|head[i*4+2])) W.dims[r.dim].add((r.rx*32+(i&31))+','+(r.rz*32+(i>>5))); }
    if(++done%16===0) progress(done/regs.length*.5,'Reading '+R.name);
  }
  if(!regs.length) throw new Error('There\'s no region folder in what you picked. Pick the Java world\'s own folder (the one with level.dat and a region folder inside it).');
  return W;
}
// one chunk's NBT from a region (bytes: the whole region file when it's already read)
async function javaChunkNBT(W,R,lx,lz,bytes){
  const i=lz*32+lx, h=R.head, off=(h[i*4]<<16|h[i*4+1]<<8|h[i*4+2])*4096, cnt=h[i*4+3];
  if(!off||!cnt) return null;
  const raw=bytes?bytes.subarray(off,off+cnt*4096):await R.f.read(off,cnt*4096);
  if(raw.length<5) return null;
  const len=u32be(raw,0), type=raw[4]; let data=raw.subarray(5,4+len);
  if(type&128){ const ext=W.mcc.get(R.dim+',region,c.'+(R.rx*32+lx)+'.'+(R.rz*32+lz)+'.mcc'); if(!ext) return null; data=await ext.read(0,ext.size); }
  const t=type&127;
  const nbt=t===2?inflate(data,true,data.length*5):t===1?gunzip(data):t===3?data:t===4?unlz4(data):null;
  if(!nbt) throw new Error('unknown chunk compression '+t);
  return nbtBE(nbt,0);
}
// chunks of one dimension grouped by region, each region read once
function byRegion(W,dim,keys){
  const g=new Map();
  for(const s of keys){ const c=s.indexOf(','), x=+s.slice(0,c), z=+s.slice(c+1), k=dim+','+(x>>5)+','+(z>>5); let a=g.get(k); if(!a){ a=[]; g.set(k,a); } a.push([x,z,s]); }
  return g;
}
async function javaSurfaceMap(W,dim,cutY,progress){
  progress=progress||(()=>{});
  const P=W.palette, see=seeThrough(P), M=mapArrays([...W.dims[dim]]), cut=cutY===undefined||cutY===null?32767:cutY;
  const groups=byRegion(W,dim,W.dims[dim]); let gi=0;
  for(const [k,list] of groups){
    const R=W.regions.get(k); gi++; if(!R) continue;
    let bytes; try{ bytes=await R.f.read(0,R.f.size); }catch(e){ W.errors++; continue; }
    for(const [x,z,s] of list){
      let ch; try{ const nbt=await javaChunkNBT(W,R,x&31,z&31,bytes); ch=nbt&&javaChunk(W,nbt); }catch(e){ W.errors++; continue; }
      if(!ch) continue;
      const i=M.byChunk.get(s), base=i*256;
      scanChunk(W,ch.sections,cut,see,M,base);
      for(let c=0;c<256;c++){ const t=M.top[base+c]; if(t!==-32768) M.biome[base+c]=ch.biome(c&15,t,c>>4); }
    }
    progress(gi/groups.size,'Drawing the map');
  }
  return finishMap(M,see);
}
async function javaReadVolume(W,dim,x0,z0,x1,z1,y0,y1){
  const SX=x1-x0+1, SZ=z1-z0+1, SY=y1-y0+1, vol=new Uint16Array(SX*SY*SZ), see=seeThrough(W.palette);
  for(let cx=Math.floor(x0/16);cx<=Math.floor(x1/16);cx++) for(let cz=Math.floor(z0/16);cz<=Math.floor(z1/16);cz++){
    const R=W.regions.get(dim+','+(cx>>5)+','+(cz>>5)); if(!R) continue;
    let ch; try{ const nbt=await javaChunkNBT(W,R,cx&31,cz&31); ch=nbt&&javaChunk(W,nbt); }catch(e){ W.errors++; continue; }
    if(!ch) continue;
    for(const e of ch.sections){ if(e.y0+15<y0||e.y0>y1) continue; let sc; try{ sc=e.get(); }catch(err){ W.errors++; continue; } if(sc) putSection(vol,sc,cx,cz,x0,z0,x1,z1,y0,y1,SX,SZ,see); }
  }
  return {vol,SX,SY,SZ};
}
// portals from the poi files: every portal block is a record there, so neighbours are grouped into one portal
async function javaPortals(W){
  const pts=[];
  for(const {f,r} of W.poi){
    let bytes; try{ bytes=await f.read(0,f.size); }catch(e){ continue; } if(bytes.length<8192) continue;
    const R={f,dim:r.dim,rx:r.rx,rz:r.rz,head:bytes.subarray(0,4096)};
    for(let i=0;i<1024;i++){ let nbt; try{ nbt=await javaChunkNBT(W,R,i&31,i>>5,bytes); }catch(e){ continue; } if(!nbt) continue;
      const secs=nbt.Sections||{}; for(const y in secs){ const rec=secs[y].Records||[]; for(const q of rec){ if(String(q.type).replace(/^minecraft:/,'')==='nether_portal'){ const c=coords(q.pos); if(c) pts.push([r.dim,c[0],c[1],c[2]]); } } } }
  }
  const seen=new Set(), key=p=>p.join(','), all=new Map(pts.map(p=>[key(p),p])), out=[];
  for(const p of pts){ if(seen.has(key(p))) continue; const grp=[p], st=[p]; seen.add(key(p));
    while(st.length){ const [d,x,y,z]=st.pop(); for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){ const k=[d,x+a,y+b,z+c].join(','); if(all.has(k)&&!seen.has(k)){ seen.add(k); const q=all.get(k); grp.push(q); st.push(q); } } }
    let lx=1e9,ly=1e9,lz=1e9,hx=-1e9,hz=-1e9; for(const q of grp){ lx=Math.min(lx,q[1]); ly=Math.min(ly,q[2]); lz=Math.min(lz,q[3]); hx=Math.max(hx,q[1]); hz=Math.max(hz,q[3]); }
    out.push({dim:p[0],x:Math.floor((lx+hx)/2),y:ly,z:Math.floor((lz+hz)/2),span:Math.max(hx-lx,hz-lz)+1,xa:hx>lx?1:0,za:hz>lz?1:0}); }
  return out;
}
const JAVA_DIM=d=>typeof d==='number'?(d===-1?1:d===1?2:0):({'minecraft:the_nether':1,'minecraft:the_end':2}[String(d)]||0);
const uuidStr=a=>Array.isArray(a)&&a.length===4?a.map(v=>(v>>>0).toString(16).padStart(8,'0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5'):null;
function findKey(o,k,depth){ if(!o||typeof o!=='object'||depth<0) return undefined; if(k in o) return o[k]; for(const v of Object.values(o)){ if(v&&typeof v==='object'&&!(v instanceof Uint8Array)&&!v.L){ const r=findKey(v,k,depth-1); if(r!==undefined) return r; } } return undefined; }
async function javaInfo(W,files){
  const info={name:'',spawn:null,seed:null,version:null,player:null,players:[],portals:[],chunks:W.dims.map(s=>s.size),errors:W.errors,edition:'java'};
  const readNBT=async f=>{ const b=await f.read(0,f.size); return nbtBE(b[0]===0x1f?gunzip(b):b,0); };
  const ld=files.filter(f=>/(^|\/)level\.dat$/i.test(f.name)).sort((a,b)=>a.name.split('/').length-b.name.split('/').length)[0];
  let D=null;
  if(ld){ try{ const r=await readNBT(ld); D=r.Data||r; }catch(e){ W.errors++; } }
  if(D){
    info.name=D.LevelName||'';
    if(D.Version&&D.Version.Name) info.version=String(D.Version.Name);
    const seed=D.WorldGenSettings&&D.WorldGenSettings.seed!==undefined?D.WorldGenSettings.seed:D.RandomSeed; if(seed!==undefined) info.seed=String(seed);
    if(D.SpawnX!==undefined) info.spawn=coords([D.SpawnX,D.SpawnY,D.SpawnZ]);
    else if(D.spawn&&Array.isArray(D.spawn.pos)) info.spawn=coords(D.spawn.pos);
    info.gameType=D.GameType; info.time=D.Time!==undefined?Number(D.Time):null;
    const gen=findKey(D.WorldGenSettings,'generator',3); info.flat=!!(gen&&/flat/.test(String(gen.type)));
    if(D.Player&&Array.isArray(D.Player.Pos)) info.player={pos:D.Player.Pos.map(Number),dim:JAVA_DIM(D.Player.Dimension)};
  }
  if(!info.seed){ const wg=files.find(f=>/(^|\/)data\/minecraft\/world_gen_settings\.dat$/.test(f.name)); if(wg){ try{ const s=findKey(await readNBT(wg),'seed',3); if(s!==undefined) info.seed=String(s); }catch(e){} } }
  const pf=files.filter(f=>/(^|\/)(players\/data|playerdata)\/[^/]+\.dat$/.test(f.name));
  const mine=D&&uuidStr(D.singleplayer_uuid);
  for(const f of pf){ try{ const p=await readNBT(f); if(!Array.isArray(p.Pos)) continue; const one={pos:p.Pos.map(Number),dim:JAVA_DIM(p.Dimension)};
    if(mine&&f.name.split('/').pop().toLowerCase()===mine+'.dat') info.player=one; else info.players.push(one); }catch(e){} }
  if(!info.player&&info.players.length===1) info.player=info.players.shift();
  try{ info.portals=await javaPortals(W); }catch(e){}
  info.errors=W.errors; info.old=W.old;
  return info;
}

return {inflate,unsnappy,zipList,zipRead,tableBlocks,blockContents,eachEntry,eachLogRecord,nbtRead,readLevelDat,decodeSubChunk,decodeBiomes,chunkKey,openWorld,worldInfo,surfaceMap,readVolume,yRange,getVal,TAG,
  gunzip,unlz4,nbtBE,packedGet,javaRegionPath,isJavaFile,openJava,javaChunkNBT,javaChunk,javaSection,javaSurfaceMap,javaReadVolume,javaInfo,javaPortals};
})();
if(typeof module!=='undefined') module.exports=WR;
