/* Small Bedrock redstone model for the build checks (node only, not part of the page).
   Time runs in redstone ticks (0.1 s). Rules follow the Minecraft Wiki's Bedrock notes:
   - no quasi-connectivity; a sticky piston always pulls its block back (no block dropping)
   - torches, comparators, observers and copper bulbs react 1 tick after their input changes,
     repeaters after their delay, pistons start moving 1 tick after they're powered
   - dust powers the block under it and whatever it points at; Bedrock dust bends toward pistons
   - a torch standing on a powered piston turns off (Bedrock's soft inversion)
   Rules we aren't sure of are options, so a check can run a build both ways and only pass it
   if it works either way: dustAll (dust powers every side, whatever its shape) and cond (extra
   block ids that conduct power, like copper bulbs or crafters). Dust that would climb past a
   block whose effect on dust isn't known throws, so the plans never depend on it.
   opts.java switches to Java's rules where they differ: dust doesn't bend toward pistons, a torch on
   a piston stays lit, and pistons, dispensers and droppers have quasi-connectivity (anything that
   would switch on a mechanism in the space above one switches it on too), and a sticky piston
   powered for only 1 redstone tick drops the block it pushed instead of pulling it back (Java's
   PistonBaseBlock only skips the pull when the pushed block is still moving; a head that went out
   into air pulls the block beyond it as usual) (not before tick
   opts.settle, since a plan placed all at once starts with a jolt no real build order has). S.qc counts the ticks
   where quasi-connectivity alone powered something, so a check can tell if a build depends on it. */
const D={n:[0,0,-1],s:[0,0,1],e:[1,0,0],w:[-1,0,0],u:[0,1,0],d:[0,-1,0]}, O={n:'s',s:'n',e:'w',w:'e',u:'d',d:'u'}, H=['n','s','e','w'], SIDES=Object.keys(D);
const K=p=>p.join(','), add=(p,f,n=1)=>[p[0]+D[f][0]*n,p[1]+D[f][1]*n,p[2]+D[f][2]*n], eq=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2];
const COND=new Set(['solid','doorblock','sand','dirt','grass','soulsand','glazed']);
const MECH=new Set(['piston','spiston','hopper','bulb','crafter','lamp','dispenser','tnt']);
const UNSURE=new Set(['piston','spiston','observer','crafter','bulb','barrel','dispenser','lamp','glass','slime']);
const BREAKS=new Set(['dust','torch','repeater','comparator','lever','button','frame','ladder']);
const IMMOVABLE=new Set(['obsidian','head']);
const SLOTS={hopper:5,chest:27,barrel:27,crafter:9};
const QC=new Set(['piston','spiston','dispenser','dropper']);
const isPiston=b=>b&&(b.id==='piston'||b.id==='spiston');

function create(v,opts){
  opts=opts||{};
  const W=new Map();
  for(let y=0;y<v.Y;y++) for(let z=0;z<v.Z;z++) for(let x=0;x<v.X;x++){
    const c=v.c[(y*v.Z+z)*v.X+x]; if(!c) continue;
    if(['keep','stand','flow','start','grow','fruit','walk'].includes(c.id)) continue;
    const b=Object.assign({},c,{p:[x,y,z]});
    if(b.id==='torch') b.lit=true;
    if(b.id==='repeater'){ b.on=false; b.delay=b.delay||1; }
    if(b.id==='comparator'){ b.out=0; b.mode=b.mode||'c'; }
    if(b.id==='lever') b.on=!!b.on;
    if(b.id==='button') b.on=false;
    if(b.id==='bulb') b.lit=!!b.lit;
    if(isPiston(b)) b.ext=false;
    if(SLOTS[b.id]) b.inv=b.inv?b.inv.map(s=>s?Object.assign({},s):null):new Array(SLOTS[b.id]).fill(null);
    if(b.id==='hopper') b.cd=0;
    W.set(K(b.p),b);
  }
  const S={W,t:0,ev:[],opts,log:[],sig:new Map(),errors:[]};
  S.cond=new Set([...COND,...(opts.cond||[])]);
  S.stack=opts.stack||{};
  return S;
}
const get=(S,p)=>S.W.get(K(p));
const isCond=(S,b)=>!!b&&S.cond.has(b.id);
const attachOf=b=>add(b.p,O[b.f]); // torches, levers and buttons: f points away from the block they hang on
const maxStack=(S,item)=>S.stack[item]||64;

/* ---------- containers ---------- */
function signal(S,b){
  if(b.id==='bulb') return b.lit?15:0;
  if(b.id==='crafter') return b.inv.filter((s,i)=>s||(b.off&&b.off.includes(i))).length;
  if(!b.inv) return 0;
  let full=0, any=false; for(const s of b.inv) if(s){ any=true; full+=s.n/maxStack(S,s.item); }
  return any?Math.min(15,Math.floor(1+14*full/b.inv.length)):0;
}
function canTake(S,b,item){ // index of the slot `item` would go into, or -1
  if(b.id==='crafter'){
    for(let i=0;i<9;i++) if(!b.inv[i]&&!(b.off&&b.off.includes(i))) return i;
    let best=-1; for(let i=0;i<9;i++){ const s=b.inv[i]; if(s&&s.item===item&&s.n<maxStack(S,item)&&(best<0||s.n<b.inv[best].n)) best=i; } return best;
  }
  for(let i=0;i<b.inv.length;i++){ const s=b.inv[i]; if(!s||(s.item===item&&s.n<maxStack(S,item))) return i; }
  return -1;
}
function moveOne(S,from,to){ // first item `to` accepts; true if one moved
  for(let i=0;i<from.inv.length;i++){ const s=from.inv[i]; if(!s) continue; const j=canTake(S,to,s.item); if(j<0) continue;
    if(to.inv[j]) to.inv[j].n++; else to.inv[j]={item:s.item,n:1};
    if(--s.n===0) from.inv[i]=null; return true; }
  return false;
}

/* ---------- power ---------- */
function dustLinks(S,p){ // [direction, neighbour dust position] pairs, plus components the dust bends toward
  const links=[], comps=[];
  for(const f of H){
    const q=add(p,f), b=get(S,q);
    if(b&&b.id==='dust'){ links.push([f,q]); continue; }
    const up=add(q,'u'), above=get(S,add(p,'u')), bu=get(S,up);
    if(bu&&bu.id==='dust'&&b&&isCond(S,b)){ // climb onto the block next to it
      if(above&&UNSURE.has(above.id)) throw new Error('dust at '+p+' climbs under '+above.id+': unclear in Bedrock');
      if(!isCond(S,above)){ links.push([f,up]); continue; } }
    const dn=add(q,'d'), bd=get(S,dn);
    if(bd&&bd.id==='dust'&&(!b||!isCond(S,b))){
      if(b&&UNSURE.has(b.id)) throw new Error('dust at '+p+' steps down past '+b.id+': unclear in Bedrock');
      links.push([f,dn]); continue; }
    if(!b) continue;
    if(b.id==='repeater'&&(b.f===f||b.f===O[f])) comps.push(f);
    else if(['comparator','torch','lever','button'].includes(b.id)) comps.push(f);
    else if(b.id==='observer'&&eq(add(q,O[b.f]),p)) comps.push(f);
    else if(isPiston(b)&&!eq(add(q,b.f),p)&&!S.opts.java) comps.push(f);
  }
  return {links,comps};
}
function power(S){
  const W=S.W, strong=new Map(), weak=new Map(), lvl=new Map(), act=new Set(), near=new Map();
  const mech=(q,from)=>{
    if(S.opts.java){ const kq=K(q); if(!near.has(kq)) near.set(kq,new Set()); near.get(kq).add(K(from)); }
    const b=get(S,q); if(!b||!MECH.has(b.id)) return; if(isPiston(b)&&eq(add(q,b.f),from)) return; act.add(K(q)); };
  const hit=(q,l,from)=>{ const b=get(S,q); if(isCond(S,b)) strong.set(K(q),Math.max(strong.get(K(q))||0,l)); else mech(q,from); };
  for(const b of W.values()){
    if(b.id==='torch'&&b.lit){ const a=attachOf(b); for(const f of SIDES){ const q=add(b.p,f); if(eq(q,a)) continue; if(f==='u') hit(q,15,b.p); else mech(q,b.p); } }
    if(b.id==='repeater'&&b.on) hit(add(b.p,b.f),15,b.p);
    if(b.id==='comparator'&&b.out>0) hit(add(b.p,b.f),b.out,b.p);
    if((b.id==='lever'||b.id==='button')&&b.on){ hit(attachOf(b),15,b.p); for(const f of SIDES) mech(add(b.p,f),b.p); }
    if(b.id==='observer'&&b.on) hit(add(b.p,O[b.f]),15,b.p);
  }
  // dust strength: sources next to each dust, then spread with -1 a block
  const dust=[...W.values()].filter(b=>b.id==='dust'), links=new Map();
  for(const d of dust) links.set(K(d.p),dustLinks(S,d.p));
  const q=[];
  const feed=(p,l)=>{ if(l>(lvl.get(K(p))||0)){ lvl.set(K(p),l); q.push(p); } };
  for(const d of dust){
    let l=0; const p=d.p;
    const below=strong.get(K(add(p,'d'))); if(below) l=Math.max(l,below);
    for(const f of H){ const n=add(p,f), b=get(S,n); if(!b) continue;
      if(isCond(S,b)&&strong.get(K(n))) l=Math.max(l,strong.get(K(n)));
      if(b.id==='torch'&&b.lit) l=15;
      if((b.id==='lever'||b.id==='button')&&b.on) l=15;
      if(b.id==='repeater'&&b.on&&eq(add(n,b.f),p)) l=15;
      if(b.id==='comparator'&&eq(add(n,b.f),p)) l=Math.max(l,b.out);
      if(b.id==='observer'&&b.on&&eq(add(n,O[b.f]),p)) l=15; }
    if(l) feed(p,l);
  }
  while(q.length){ const p=q.shift(), l=lvl.get(K(p)); for(const [,n] of links.get(K(p)).links) feed(n,l-1); }
  for(const d of dust){
    const l=lvl.get(K(d.p))||0; d.lvl=l; if(!l) continue;
    const {links:ls,comps}=links.get(K(d.p)), con=[...new Set([...ls.map(x=>x[0]),...comps])];
    const point=S.opts.dustAll||con.length===0?H:con.length===1?[con[0],O[con[0]]]:con;
    const under=add(d.p,'d'), ub=get(S,under);
    if(isCond(S,ub)) weak.set(K(under),Math.max(weak.get(K(under))||0,l)); else mech(under,d.p);
    for(const f of point){ const n=add(d.p,f), b=get(S,n); if(isCond(S,b)) weak.set(K(n),Math.max(weak.get(K(n))||0,l)); else mech(n,d.p); }
  }
  // powered blocks switch on the mechanisms next to them
  for(const k of new Set([...strong.keys(),...weak.keys()])){ const p=k.split(',').map(Number), b=get(S,p); if(b&&MECH.has(b.id)) act.add(k); for(const f of SIDES) mech(add(p,f),p); }
  // Java: quasi-connectivity
  const qc=[];
  if(S.opts.java) for(const b of W.values()){ if(!QC.has(b.id)) continue; const k=K(b.p); if(act.has(k)) continue;
    const from=near.get(K(add(b.p,'u'))); if(from&&[...from].some(f=>f!==k)){ act.add(k); qc.push(k); } }
  return {strong,weak,lvl,act,qc};
}
function blockLevel(P,p){ return Math.max(P.strong.get(K(p))||0,P.weak.get(K(p))||0); }
function inputBehind(S,P,b){ // what a repeater or comparator sees at its back
  const p=add(b.p,O[b.f]), c=get(S,p); if(!c) return 0;
  if(c.id==='dust') return c.lvl||0;
  if(isCond(S,c)){ let l=blockLevel(P,p); if(b.id==='comparator'){ if(SLOTS[c.id]||c.id==='bulb') l=Math.max(l,signal(S,c)); else { const c2=get(S,add(p,O[b.f])); if(c2&&(SLOTS[c2.id]||c2.id==='bulb')) l=Math.max(l,signal(S,c2)); } } return l; }
  if(b.id==='comparator'&&(SLOTS[c.id]||c.id==='bulb')) return signal(S,c);
  if(c.id==='torch'&&c.lit) return 15;
  if((c.id==='lever'||c.id==='button')&&c.on) return 15;
  if(c.id==='repeater'&&c.on&&eq(add(p,c.f),b.p)) return 15;
  if(c.id==='comparator'&&eq(add(p,c.f),b.p)) return c.out;
  if(c.id==='observer'&&c.on&&eq(add(p,O[c.f]),b.p)) return 15;
  return 0;
}
function sideInput(S,b){
  let l=0;
  for(const f of H){ if(f===b.f||f===O[b.f]) continue; const p=add(b.p,f), c=get(S,p); if(!c) continue;
    if(c.id==='dust') l=Math.max(l,c.lvl||0);
    if((c.id==='repeater'&&c.on||c.id==='comparator')&&eq(add(p,c.f),b.p)){ if(b.id==='repeater') throw new Error('repeater at '+b.p+' is locked from the side'); l=Math.max(l,c.id==='repeater'?15:c.out); } }
  return l;
}

/* ---------- pistons ---------- */
function moveSet(S,start,dir,pusher){
  const set=new Map(), q=[start];
  while(q.length){ const p=q.pop(), k=K(p), b=get(S,p); if(!b||set.has(k)||eq(p,pusher)) continue;
    if(IMMOVABLE.has(b.id)||(isPiston(b)&&b.ext)) return {blocked:b.id+' at '+p};
    if(BREAKS.has(b.id)) return {blocked:'it would break the '+b.id+' at '+p};
    set.set(k,p); if(set.size>12) return {blocked:'more than 12 blocks'};
    q.push(add(p,dir));
    if(b.id==='slime'||b.id==='honey') for(const f of SIDES){ const n=add(p,f), c=get(S,n); if(!c||eq(n,pusher)) continue; if(c.id==='head'||(c.id==='slime'&&b.id==='honey')||(c.id==='honey'&&b.id==='slime')||c.id==='glazed') continue; if(f!==dir) q.push(n); }
  }
  return {cells:[...set.values()]};
}
function shift(S,cells,dir){ const bs=cells.map(p=>get(S,p)); cells.forEach(p=>S.W.delete(K(p))); for(const b of bs){ b.p=add(b.p,dir); S.W.set(K(b.p),b); } }
function movePiston(S,b,out){
  const h=add(b.p,b.f);
  if(out){ let cells=[]; if(get(S,h)){ const m=moveSet(S,h,b.f,b.p); if(m.blocked){ S.errors.push(S.t+': piston at '+b.p+' blocked, '+m.blocked); return; } cells=m.cells; }
    shift(S,cells,b.f); b.ext=true; b.pushed=cells.length>0; S.W.set(K(h),{id:'head',p:h,of:b}); S.log.push(S.t+' extend '+b.p); }
  else { const hb=get(S,h); if(hb&&hb.id==='head'&&hb.of===b) S.W.delete(K(h)); b.ext=false; S.log.push(S.t+' retract '+b.p);
    // Java drops the block only when the piston pushed one that's still moving; a head that went out into air still pulls
    const spit=b.spit&&b.pushed; b.spit=false; b.pushed=false;
    if(spit){ S.spits=(S.spits||0)+1; S.errors.push(S.t+': sticky piston at '+b.p+' got a pulse too short for Java and dropped its block'); return; }
    if(b.id==='spiston'){ const f=add(h,b.f), fb=get(S,f); if(fb&&!IMMOVABLE.has(fb.id)&&!(isPiston(fb)&&fb.ext)){ const m=moveSet(S,f,O[b.f],b.p); if(m.blocked) S.errors.push(S.t+': sticky piston at '+b.p+' can\'t pull, '+m.blocked); else shift(S,m.cells,O[b.f]); } } }
}

/* ---------- one redstone tick ---------- */
function sigOf(S,p){ const b=get(S,p); if(!b) return '-'; return [b.id,b.f,b.ext,b.lit,b.on,b.out,b.lvl,b.inv?JSON.stringify(b.inv):''].join('|'); }
function schedule(S,dt,fn){ S.ev.push({t:S.t+dt,fn}); }
function tick(S){
  S.t++;
  const now=S.ev.filter(e=>e.t===S.t); S.ev=S.ev.filter(e=>e.t!==S.t); for(const e of now) e.fn();
  const P=power(S); S.P=P; if(P.qc.length){ S.qc=(S.qc||0)+1; S.qcAt=S.qcAt||P.qc[0]; }
  // observers see changes since the last tick
  for(const b of S.W.values()){ if(b.id!=='observer') continue; const w=add(b.p,b.f), s=sigOf(S,w), k=K(b.p);
    if(S.sig.has(k)&&S.sig.get(k)!==s&&!b.firing){ b.firing=true; schedule(S,1,()=>{ b.on=true; }); schedule(S,2,()=>{ b.on=false; b.firing=false; }); }
    S.sig.set(k,s); }
  for(const b of [...S.W.values()]){
    const k=K(b.p);
    if(b.id==='torch'){ const a=attachOf(b), ab=get(S,a); const off=blockLevel(P,a)>0||(!S.opts.java&&isPiston(ab)&&P.act.has(K(a))); const want=!off;
      if(want!==b.lit&&b.want!==want){ b.want=want; schedule(S,1,()=>{ if(b.want===want){ b.lit=want; b.want=undefined; } }); } else if(want===b.lit) b.want=undefined; }
    if(b.id==='repeater'){ const want=inputBehind(S,P,b)>0; sideInput(S,b); if(want!==b.on&&b.want!==want){ b.want=want; schedule(S,b.delay,()=>{ b.on=want; if(b.want===want) b.want=undefined; }); } }
    if(b.id==='comparator'){ const r=inputBehind(S,P,b), s=sideInput(S,b), out=b.mode==='s'?Math.max(0,r-s):(r>=s?r:0);
      if(out!==b.out&&b.want!==out){ b.want=out; schedule(S,1,()=>{ if(b.want===out){ b.out=out; b.want=undefined; } }); } else if(out===b.out) b.want=undefined; }
    if(isPiston(b)){ const on=P.act.has(k);
      // Java: a sticky piston powered for under 3 game ticks (1 redstone tick here) drops its block
      if(on&&!b.pwOn){ b.pwOn=true; b.pwT=S.t; } else if(!on&&b.pwOn){ b.pwOn=false; if(S.opts.java&&b.id==='spiston'&&S.t-b.pwT<=1&&S.t>(S.opts.settle||0)) b.spit=true; }
      if(on!==b.ext&&!b.moving){ b.moving=true; schedule(S,1,()=>{ b.moving=false; if(b.ext!==on) movePiston(S,b,on); }); } }
    if(b.id==='bulb'){ const on=P.act.has(k); if(on&&!b.pw) schedule(S,1,()=>{ b.lit=!b.lit; }); b.pw=on; }
    if(b.id==='crafter'){ const on=P.act.has(k); if(on&&!b.pw) schedule(S,2,()=>craft(S,b)); b.pw=on; }
    if(b.id==='hopper'){ b.locked=P.act.has(k); if(b.cd>0){ b.cd--; continue; } if(b.locked) continue;
      let did=false; const to=get(S,add(b.p,b.f)); if(to&&to.inv) did=moveOne(S,b,to)||did;
      const from=get(S,add(b.p,'u')); if(from&&from.inv) did=moveOne(S,from,b)||did;
      if(did) b.cd=3; }
  }
}
function craft(S,b){
  if(!b.recipe) return; const need=b.recipe;
  for(let i=0;i<9;i++){ const s=b.inv[i]; if(need[i]?!(s&&s.item===need[i]):s) { S.log.push(S.t+' crafter fizzles'); S.fizzles=(S.fizzles||0)+1; return; } }
  for(let i=0;i<9;i++) if(need[i]){ if(--b.inv[i].n===0) b.inv[i]=null; }
  const to=get(S,add(b.p,b.f)); S.crafted=(S.crafted||0)+1;
  for(let k=0;k<(b.yield||1);k++){ // each crafted item goes into the container in front, or onto the floor
    const j=to&&to.inv?canTake(S,to,b.makes):-1;
    if(j<0){ S.dropped=(S.dropped||0)+1; continue; }
    if(to.inv[j]) to.inv[j].n++; else to.inv[j]={item:b.makes,n:1}; }
}
function run(S,n){ for(let i=0;i<n;i++) tick(S); return S; }
function press(S,p){ const b=get(S,p); if(!b||b.id!=='button') throw new Error('no button at '+p); b.on=true; schedule(S,b.wood?15:10,()=>{ b.on=false; }); }
function flip(S,p){ const b=get(S,p); if(!b||b.id!=='lever') throw new Error('no lever at '+p); b.on=!b.on; }
function idAt(S,p){ const b=get(S,p); return b?b.id:null; }

module.exports={create,tick,run,press,flip,get,idAt,power,signal,K,add,D,O};
