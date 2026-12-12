/* ---------- Bedrock world reader ----------
   Reads a Bedrock world (.mcworld zip or the world folder's files): Mojang's LevelDB (zlib-compressed
   tables and the write-ahead log), little-endian NBT and the paletted sub-chunk format.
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
function worldInfo(W,levelDat,levelName){
  const info={name:levelName||'',spawn:null,seed:null,version:null,player:null,portals:[],chunks:W.dims.map(s=>s.size),errors:W.errors};
  if(levelDat){ try{ const d=readLevelDat(levelDat); info.name=info.name||d.LevelName||''; info.spawn=[d.SpawnX,d.SpawnY,d.SpawnZ]; info.seed=d.RandomSeed!==undefined?String(d.RandomSeed):null;
    if(Array.isArray(d.lastOpenedWithVersion)) info.version=d.lastOpenedWithVersion.slice(0,3).join('.'); info.gameType=d.GameType; info.flat=d.Generator===2; info.time=d.Time!==undefined?Number(d.Time):null; }catch(e){} }
  const lp=W.special['~local_player'];
  if(lp&&lp.val&&lp.val.v){ try{ const d=nbtRead(lp.val.v,0); if(Array.isArray(d.Pos)) info.player={pos:d.Pos.map(Number),dim:d.DimensionId|0}; }catch(e){} }
  for(const k in W.special){ if(!/^player_/.test(k)) continue; const s=W.special[k]; if(!s.val||!s.val.v) continue; try{ const d=nbtRead(s.val.v,0); if(Array.isArray(d.Pos)) info.players=(info.players||[]).concat([{pos:d.Pos.map(Number),dim:d.DimensionId|0}]); }catch(e){} }
  const pt=W.special.portals;
  if(pt&&pt.val&&pt.val.v){ try{ const d=nbtRead(pt.val.v,0); const recs=(d.data&&d.data.PortalRecords)||[]; info.portals=recs.map(r=>({dim:r.DimId|0,x:r.TpX,y:r.TpY,z:r.TpZ,span:r.Span,xa:r.Xa,za:r.Za})); }catch(e){} }
  return info;
}

/* ---------- surface map ---------- */
// For every chunk in a dimension: the highest block in each column (at or below cutY when given), what it is,
// how deep the water above the floor is, and the biome there.
// Returns packed arrays: cx,cz (Int32Array n), top (Int16Array n*256), id (Uint16Array n*256), depth (Uint8Array n*256), biome (Int16Array n*256)
function surfaceMap(W,dim,cutY,progress){
  progress=progress||(()=>{});
  const P=W.palette, see=seeThrough(P);
  const list=[...W.dims[dim]], n=list.length;
  const cx=new Int32Array(n), cz=new Int32Array(n), top=new Int16Array(n*256).fill(-32768), id=new Uint16Array(n*256), floor=new Int16Array(n*256).fill(-32768), biome=new Int16Array(n*256).fill(-1);
  const cut=cutY===undefined||cutY===null?32767:cutY;
  const byChunk=new Map(); list.forEach((s,i)=>{ const [x,z]=s.split(',').map(Number); cx[i]=x; cz[i]=z; byChunk.set(s,i); });
  // gather sub-chunk entries per chunk, sorted top-down so most columns are done after one or two
  const subs=new Map();
  for(const [k,e] of W.keys){ if(e.del||e.ck.dim!==dim||e.ck.tag!==TAG.SUB) continue; const s=e.ck.x+','+e.ck.z; let a=subs.get(s); if(!a){ a=[]; subs.set(s,a); } a.push(e); }
  let ci=0;
  for(const [s,arr] of subs){
    const i=byChunk.get(s); if(i===undefined) continue;
    arr.sort((a,b)=>b.ck.idx-a.ck.idx);
    const base=i*256; let todo=256;
    const doneTop=new Uint8Array(256), doneFloor=new Uint8Array(256); let todoF=256;
    for(const e of arr){
      if(todo===0&&todoF===0) break;
      const y0=e.ck.idx*16; if(y0>cut) continue;
      let sc; try{ sc=decodeSubChunk(P,valueOf(W,e.loc),e.ck.idx); }catch(err){ W.errors++; continue; }
      if(!sc.layers.length) continue;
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
    // biome at the top block
    const d3=getVal(W,dim,cx[i],cz[i],TAG.DATA3D);
    if(d3){ const bs=decodeBiomes(d3); if(bs){ const minY=dim===0?(bs.length>=24?-64:0):0;
      for(let c=0;c<256;c++){ const t=top[base+c]; if(t===-32768) continue; const si=Math.floor((t-minY)/16), st=bs[Math.max(0,Math.min(bs.length-1,si))]; if(!st) continue;
        const x=c&15, z=c>>4; biome[base+c]=st.ids?st.pal[st.ids[x*256+z*16+((t-minY)&15)]]:st.pal[0]; } } }
    if(++ci%64===0) progress(ci/subs.size,'Drawing the map');
  }
  const depth=new Uint8Array(n*256);
  for(let k=0;k<n*256;k++){ if(top[k]!==-32768&&floor[k]!==-32768&&see.water.has(id[k])) depth[k]=Math.min(255,top[k]-floor[k]); else if(see.water.has(id[k])) depth[k]=255; }
  return {cx,cz,top,id,depth,biome,n};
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
      if(!sc.layers.length) continue;
      const L0=sc.layers[0], L1=sc.layers[1], yb=sc.y*16;
      for(let lx=0;lx<16;lx++){ const x=cx*16+lx; if(x<x0||x>x1) continue;
        for(let lz=0;lz<16;lz++){ const z=cz*16+lz; if(z<z0||z>z1) continue;
          for(let ly=0;ly<16;ly++){ const y=yb+ly; if(y<y0||y>y1) continue;
            const k=lx*256+lz*16+ly; let b=L0[k]; if(b===0&&L1&&L1[k]&&see.water.has(L1[k])) b=L1[k];
            vol[((y-y0)*SZ+(z-z0))*SX+(x-x0)]=b; } } }
    }
  }
  return {vol,SX,SY,SZ};
}
// Lowest and highest sub-chunk with data in an area, for picking a sensible height range
function yRange(W,dim,x0,z0,x1,z1){
  let lo=1e9, hi=-1e9;
  for(const [k,e] of W.keys){ const c=e.ck; if(e.del||c.dim!==dim||c.tag!==TAG.SUB) continue; if(c.x*16+15<x0||c.x*16>x1||c.z*16+15<z0||c.z*16>z1) continue; lo=Math.min(lo,c.idx); hi=Math.max(hi,c.idx); }
  return lo>hi?null:[lo*16,hi*16+15];
}

return {inflate,unsnappy,zipList,zipRead,tableBlocks,blockContents,eachEntry,eachLogRecord,nbtRead,readLevelDat,decodeSubChunk,decodeBiomes,chunkKey,openWorld,worldInfo,surfaceMap,readVolume,yRange,getVal,TAG};
})();
if(typeof module!=='undefined') module.exports=WR;
