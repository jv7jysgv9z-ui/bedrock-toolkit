/* TNT flight model for the railgun check (node only, not part of the page).
   Primed TNT follows Java's published physics, since Bedrock's aren't published: each game tick
   gravity -0.04, move with block collisions, drag x0.98, on the ground x0.7 sideways; flowing water
   pushes it 0.014 a tick along the flow. An explosion (power 4) pushes each entity within 8 blocks
   by (1 - distance/8) x exposure, away from the blast, where exposure is the share of 27 rays from
   the entity's box to the blast that no block stops. The fuse is 80 ticks (Mojang's Bedrock entity
   file: fuse_length 4 seconds, power 4).
   The parts that may differ in Bedrock are options, so the check can run every reading:
   hop (sideways speed a dispenser gives TNT; Java 0.02), push (water strength multiplier),
   order ('chain': charges blow one after another and push the rest first, as in Java;
   'together': all at once), ref ('feet' or 'middle': the point of the TNT the blast pushes on). */
const FUSE=80, POWER=4, W=0.98;

function shapesOf(c){ // collision boxes of a plan cell, in block units [x0,y0,z0,x1,y1,z1]
  if(!c) return [];
  switch(c.id){
    case 'water': case 'flow': case 'dust': case 'button': case 'lever': case 'torch': case 'keep': case 'stand': case 'start': return [];
    case 'slab': case 'sslab': return [[0,0,0,1,.5,1]];
    case 'tslab': return [[0,.5,0,1,1,1]];
    case 'repeater': case 'comparator': return [[0,0,0,1,.125,1]];
    case 'tnt': return []; // the projectile block turns into primed TNT before anything flies
  }
  return [[0,0,0,1,1,1]];
}
function rng(seed){ let s=seed>>>0||1; return ()=>{ s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return s/4294967296; }; }

function makeWorld(v,L){
  const flow=L.waterFlow(v);
  const cell=(x,y,z)=>x>=0&&y>=0&&z>=0&&x<v.X&&y<v.Y&&z<v.Z?v.c[(y*v.Z+z)*v.X+x]:(y<=0?{id:'solid'}:null); // flat ground outside the plan
  const boxes=(x,y,z)=>shapesOf(cell(x,y,z)).map(b=>[b[0]+x,b[1]+y,b[2]+z,b[3]+x,b[4]+y,b[5]+z]);
  const wet=(x,y,z)=>flow.get(x,y,z)>0;
  const level=(x,y,z)=>flow.get(x,y,z)||0;
  return {cell,boxes,wet,level};
}

function hits(Wd,bx){ // block boxes overlapping the entity box
  const out=[];
  for(let x=Math.floor(bx[0]);x<=Math.floor(bx[3]-1e-9);x++) for(let y=Math.floor(bx[1]);y<=Math.floor(bx[4]-1e-9);y++) for(let z=Math.floor(bx[2]);z<=Math.floor(bx[5]-1e-9);z++)
    for(const b of Wd.boxes(x,y,z)) if(b[0]<bx[3]&&b[3]>bx[0]&&b[1]<bx[4]&&b[4]>bx[1]&&b[2]<bx[5]&&b[5]>bx[2]) out.push(b);
  return out;
}
const boxOf=e=>[e.p[0]-W/2,e.p[1],e.p[2]-W/2,e.p[0]+W/2,e.p[1]+W,e.p[2]+W/2];
function moveAxis(Wd,e,ax,d){
  if(!d) return 0;
  const b=boxOf(e), lo=ax, hi=ax+3, nb=b.slice(); if(d>0) nb[hi]+=d; else nb[lo]+=d;
  let m=d;
  for(const k of hits(Wd,nb)){ if(d>0&&k[lo]>=b[hi]-1e-7) m=Math.min(m,k[lo]-b[hi]); else if(d<0&&k[hi]<=b[lo]+1e-7) m=Math.max(m,k[hi]-b[lo]); }
  e.p[ax]+=m; return m;
}
function move(Wd,e){
  const v=e.v, my=moveAxis(Wd,e,1,v[1]);
  e.ground=v[1]<0&&my>v[1]+1e-9; if(my!==v[1]) v[1]=0;
  for(const ax of Math.abs(v[0])>=Math.abs(v[2])?[0,2]:[2,0]){ const m=moveAxis(Wd,e,ax,v[ax]); if(Math.abs(m-v[ax])>1e-9) v[ax]=0; }
}
function waterPush(Wd,e,mult){
  const b=boxOf(e); let fx=0,fz=0,n=0;
  for(let x=Math.floor(b[0]+.001);x<=Math.floor(b[3]-.001);x++) for(let y=Math.floor(b[1]+.001);y<=Math.floor(b[4]-.001);y++) for(let z=Math.floor(b[2]+.001);z<=Math.floor(b[5]-.001);z++){
    const s=Wd.level(x,y,z); if(!s||y+s/9<b[1]) continue;
    let vx=0,vz=0; for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){ const t=Wd.level(x+dx,y,z+dz); if(t) { vx+=dx*(s-t); vz+=dz*(s-t); } }
    const l=Math.hypot(vx,vz); if(l){ fx+=vx/l; fz+=vz/l; } n++;
  }
  e.inWater=n>0; const l=Math.hypot(fx,fz); if(!l) return;
  e.v[0]+=fx/l*0.014*mult; e.v[2]+=fz/l*0.014*mult;
}
function rayBlocked(Wd,a,c){ // a ray from a to c that runs into a block box
  const lo=[0,1,2].map(i=>Math.floor(Math.min(a[i],c[i]))), hi=[0,1,2].map(i=>Math.floor(Math.max(a[i],c[i])));
  for(let x=lo[0];x<=hi[0];x++) for(let y=lo[1];y<=hi[1];y++) for(let z=lo[2];z<=hi[2];z++) for(const b of Wd.boxes(x,y,z)){
    let t0=0,t1=1, ok=true;
    for(let i=0;i<3&&ok;i++){ const d=c[i]-a[i];
      if(Math.abs(d)<1e-12){ if(a[i]<b[i]||a[i]>b[i+3]) ok=false; continue; }
      let u=(b[i]-a[i])/d, w=(b[i+3]-a[i])/d; if(u>w) [u,w]=[w,u]; t0=Math.max(t0,u); t1=Math.min(t1,w); if(t0>t1) ok=false; }
    if(ok&&t1>1e-9) return true;
  }
  return false;
}
function exposure(Wd,e,c){ // Java's getSeenPercent
  const b=boxOf(e), d=1/(W*2+1), g=(1-Math.floor(1/d)*d)/2; let hit=0,all=0;
  for(let i=0;i<=1;i+=d) for(let j=0;j<=1;j+=d) for(let k=0;k<=1;k+=d){
    const p=[b[0]+i*(b[3]-b[0])+g,b[1]+j*(b[4]-b[1]),b[2]+k*(b[5]-b[2])+g]; if(!rayBlocked(Wd,p,c)) hit++; all++; }
  return hit/all;
}
function blast(Wd,src,ents,o,log){
  if(log&&!log.before){ const sh=ents.find(e=>e.kind==='shot'&&!e.gone); log.before=sh?{p:sh.p.slice(),ground:sh.ground}:{p:null}; }
  const c=[src.p[0],src.p[1]+W*0.0625,src.p[2]];
  for(const e of ents){ if(e===src||e.gone) continue;
    const dx=e.p[0]-c[0], dy=e.p[1]-c[1], dz=e.p[2]-c[2], dist=Math.hypot(dx,dy,dz)/(2*POWER); if(dist>1) continue;
    const ry=o.ref==='middle'?dy+W/2:dy, l=Math.hypot(dx,ry,dz); if(!l) continue;
    const k=(1-dist)*exposure(Wd,e,c); e.v[0]+=dx/l*k; e.v[1]+=ry/l*k; e.v[2]+=dz/l*k; }
  return {at:c,water:Wd.wet(Math.floor(c[0]),Math.floor(c[1]),Math.floor(c[2]))};
}

/* Fire the cannon in plan v. charges: [{p,at}] spawn spots and game ticks; shot: {p,at}.
   Returns where each charge blew, the shot's launch speed and where it blew. */
function fire(v,L,charges,shot,o){
  o=Object.assign({hop:0.02,push:1,order:'chain',ref:'feet',seed:1,max:400},o);
  const Wd=makeWorld(v,L), R=rng(o.seed), ents=[], log={charges:[],shot:null,launch:null,path:[]};
  const spawn=(p,kind,hop)=>{ const a=R()*Math.PI*2; ents.push({p:p.slice(),v:[-Math.sin(a)*hop,0.2,-Math.cos(a)*hop],fuse:FUSE,kind,inWater:false}); };
  for(let t=0;t<o.max;t++){
    for(const c of charges) if(c.at===t) spawn(c.p,'charge',o.hop);
    if(shot.at===t) spawn(shot.p,'shot',0.02);
    const due=ents.filter(e=>!e.gone&&e.fuse===1);
    if(o.order==='together'&&due.length>1){ // everything due this tick blows where it stands
      for(const e of due){ const r=blast(Wd,e,ents.filter(x=>!due.includes(x)),o,e.kind==='charge'&&log); e.gone=true; (e.kind==='shot'?(log.shot={t,at:r.at,water:r.water}):log.charges.push(r)); } }
    for(const e of ents){ if(e.gone) continue;
      e.v[1]-=0.04; move(Wd,e); e.v=e.v.map(x=>x*0.98); if(e.ground){ e.v[0]*=0.7; e.v[2]*=0.7; e.v[1]*=-0.5; }
      if(--e.fuse<=0){ const r=blast(Wd,e,ents,o,e.kind==='charge'&&log); e.gone=true; if(e.kind==='shot'){ log.shot={t,at:r.at,water:r.water,airborne:!e.ground}; } else log.charges.push(r); continue; }
      if(e.kind==='shot'&&e.ground&&log.firstGround==null) log.firstGround=t;
      waterPush(Wd,e,o.push);
      if(e.kind==='shot'){ if(!log.launch&&Math.hypot(...e.v)>0.5) log.launch={t,v:e.v.slice(),from:e.p.slice()}; if(log.launch) log.path.push(e.p.slice()); }
    }
    if(log.shot) break;
  }
  return log;
}
module.exports={fire,exposure,makeWorld,FUSE};
