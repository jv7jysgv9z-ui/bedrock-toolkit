/* Tiny flying-machine model with Bedrock-style rules:
   - an observer pulses 2 game ticks after the block it faces changes, or after it is moved;
     the pulse lasts 2 ticks and powers the block behind it
   - a powered piston extends (pushes up to 12 blocks, slime drags its neighbours);
     unpowered it retracts; a sticky one pulls the block in front of its head (no block dropping in Bedrock)
   - obsidian and extended pistons can't move; the moving piston itself is never dragged
   opts.java: Java's block dropping. A sticky piston that pushed blocks and loses power within 2 game
   ticks leaves them and pulls nothing (PistonBaseBlock skips the pull while the pushed block is still
   moving). One whose head went out into air still pulls the block beyond it. Java observers also fire
   when a piston moves them (the moved block gets a shape update from its face side). */
const D={n:[0,0,-1],s:[0,0,1],e:[1,0,0],w:[-1,0,0],u:[0,1,0],d:[0,-1,0]}, O={n:'s',s:'n',e:'w',w:'e',u:'d',d:'u'};
const K=p=>p.join(','), add=(p,f,n=1)=>[p[0]+D[f][0]*n,p[1]+D[f][1]*n,p[2]+D[f][2]*n];
function world(blocks){ const W=new Map(); for(const b of blocks) W.set(K(b.p),{...b}); return W; }
const immovable=b=>!b||b.id==='obsidian'||b.id==='head'||(b.id==='piston'&&b.ext)||b.id==='bedrock';
function moveSet(W,start,dir,pusher){ // blocks that move when `start` is pushed/pulled toward dir
  const set=new Map(), q=[start];
  while(q.length){ const p=q.pop(), k=K(p), b=W.get(k); if(!b||set.has(k)||k===K(pusher)) continue;
    if(immovable(b)) return null; set.set(k,p);
    if(set.size>12) return null;
    q.push(add(p,dir)); // whatever is in front gets pushed
    if(b.id==='slime') for(const f in D){ const n=add(p,f), c=W.get(K(n)); if(c&&!immovable(c)&&K(n)!==K(pusher)&&!(c.id==='head')) q.push(n); else if(c&&c.id==='head'&&false) q.push(n); }
  }
  return [...set.values()];
}
function shift(W,cells,dir){ const bs=cells.map(p=>W.get(K(p))); cells.forEach(p=>W.delete(K(p))); const moved=[]; bs.forEach(b=>{ b.p=add(b.p,dir); W.set(K(b.p),b); moved.push(b.p); }); return moved; }
function run(blocks,start,ticks,log,conductors,opts){
  opts=opts||{};
  const COND=new Set(conductors||[]);
  const W=world(blocks), ev=[], hist=[]; let t=0;
  const sched=(dt,fn)=>ev.push({t:t+dt,fn});
  const power=new Map(); // key -> count of observers powering it
  const changed=p=>{ for(const f in D){ const o=add(p,O[f]), b=W.get(K(o)); if(b&&b.id==='observer'&&b.f===f) fire(b); } };
  const fire=b=>{ if(b.busy) return; b.busy=true; sched(2,()=>{ b.busy=false; const out=add(b.p,O[b.f]); pulse(out); }); };
  const pulse=pos=>{ const k=K(pos); power.set(k,(power.get(k)||0)+1); upd(pos); sched(2,()=>{ power.set(k,power.get(k)-1); upd(pos); });
    const c=W.get(k); if(c&&COND.has(c.id)) for(const f in D){ const n=add(pos,f), nb=W.get(K(n)); if(nb&&nb.id==='piston'&&K(add(n,nb.f))!==k) pulse(n); else if(nb&&nb.id==='disp') { log&&log.push(t+' dispenser at '+n+' fires'); } } else if(c&&c.id==='disp') log&&log.push(t+' dispenser at '+pos+' fires'); };
  const upd=pos=>{ const b=W.get(K(pos)); if(!b||b.id!=='piston') return; const on=(power.get(K(pos))||0)>0;
    if(on&&!b.ext){ const h=add(b.p,b.f), cells=W.get(K(h))?moveSet(W,h,b.f,b.p):[]; if(cells===null){ log&&log.push(t+' piston at '+b.p+' blocked'); return; }
      const moved=shift(W,cells,b.f); b.ext=true; b.pushed=moved.length>0; b.pwT=t; W.set(K(h),{id:'head',p:h,of:b}); log&&log.push(t+' push '+b.p+' moved '+moved.length);
      changed(h); moved.forEach(m=>{ const mb=W.get(K(m)); if(mb.id==='observer') fire(mb); changed(m); }); cells.forEach(changed); changed(b.p); }
    else if(!on&&b.ext){ const h=add(b.p,b.f); W.delete(K(h)); b.ext=false; changed(h); changed(b.p);
      if(b.sticky&&opts.java&&b.pushed&&t-b.pwT<=2){ log&&log.push(t+' sticky piston at '+b.p+' dropped its block (Java, short pulse)'); if(opts.drops) opts.drops.push(t); }
      else if(b.sticky){ const f=add(h,b.f), fb=W.get(K(f)); if(fb&&!immovable(fb)){ const cells=moveSet(W,f,O[b.f],b.p); if(cells){ const moved=shift(W,cells,O[b.f]); log&&log.push(t+' pull '+b.p+' moved '+moved.length); moved.forEach(m=>{ const mb=W.get(K(m)); if(mb.id==='observer') fire(mb); changed(m); }); cells.forEach(changed); } } } } };
  start(W,{fire,changed,sched});
  while(t<ticks){ ev.sort((a,b)=>a.t-b.t); const now=ev.filter(e=>e.t===t); for(const e of now){ ev.splice(ev.indexOf(e),1); e.fn(); }
    if(!ev.some(e=>e.t===t)) { t++; hist.push([...W.values()].filter(b=>b.id!=='head').map(b=>b.p[0])); } }
  return {W,hist};
}
module.exports={run,K,add,D,O,moveSet};
