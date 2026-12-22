const L=require(process.argv[2]||'./logic.js'), assert=require('assert');
const {DIRS,OPP,at,step,FARMS,waterFlow,fireObserver,cellsOf,followHopper,materials,rawCost,layerGroups,ironSpawnCover,farmBuild,BLOCKS,isFull}=L;
const k=p=>p.join(',');

for(const f of FARMS){
  for(const opt of [{},...(f.options||[]).map(o=>({[o.key]:!o.def}))]){
    const v=farmBuild(f,opt);
    assert.strictEqual(v.names.length,v.Y,f.id+' layer names');
    // every hopper ends in a chest
    if(f.kind!=='redstone') for(const h of cellsOf(v,'hopper')) assert.ok(followHopper(v,h),f.id+' hopper at '+h+' goes nowhere');
    // every step points at a real layer
    f.steps.forEach(([t,i])=>{ const y=i<0?v.Y+i:i; assert.ok(y>=0&&y<v.Y,f.id+' step layer '+i); });
    const m=materials(v), raw=rawCost(m);
    console.log(f.id,JSON.stringify(opt),'size',v.X+'x'+v.Z+'x'+v.Y,'layers',layerGroups(v).length,'| '+m.map(x=>x.n+' '+x.id).join(', '),'| iron',raw.iron,'redstone',raw.redstone,'quartz',raw.quartz);
  }
}

// Java: every build has a Java entry; Java plans pass the same basic checks; Java steps and hints fit them
for(const f of FARMS){
  const j=f.java; assert.ok(j&&['same','changed','java','bedrock'].includes(j.s)&&j.why,f.id+': no Java status');
  assert.ok(!!j.build===(j.s==='java'),f.id+': a Java version needs its own plan, and only then');
  const v=farmBuild(f,{},true);
  if(f.kind!=='redstone') for(const h of cellsOf(v,'hopper')) assert.ok(followHopper(v,h),f.id+' (Java) hopper at '+h+' goes nowhere');
  (j.steps||f.steps).forEach(([t,i])=>{ const y=i<0?v.Y+i:i; assert.ok(y>=0&&y<v.Y,f.id+' Java step layer '+i); });
  for(const k of Object.keys(j.hints||{})) assert.ok(BLOCKS[k]&&cellsOf(v,k).length,f.id+': Java hint for '+k+' which the plan doesn\'t use');
  assert.strictEqual(v.names.length,v.Y,f.id+' Java layer names');
  for(const n of j.notes||[]) assert.ok(!/Bedrock's rules checked/.test(n),f.id+': Java note still says Bedrock\'s rules: '+n.slice(0,60));
}
console.log('java entries ok:',FARMS.map(f=>f.id+'='+f.java.s).join(' '));

/* Iron farm */
{
  const v=L.buildIron(), w=waterFlow(v), P=5, K=0;
  assert.strictEqual(w.falls.length,0,'water must not pour into the hole');
  let dry=0, wet=0;
  for(let x=1;x<=18;x++) for(let z=1;z<=18;z++){ if(x>=9&&x<=10&&z>=9&&z<=10) continue; if(w.get(x,P+1,z)) wet++; else dry++; }
  const edge=[]; for(const [x,z] of [[8,9],[8,10],[11,9],[11,10],[9,8],[10,8],[9,11],[10,11]]) edge.push(w.get(x,P+1,z));
  console.log('iron water: wet',wet,'dry',dry,'next to hole',edge.join(' '));
  assert.ok(edge.every(s=>s===1),'water next to the hole should be at its weakest');
  assert.strictEqual(dry,0,'whole platform should be wet');
  // golem headroom: feet at P+1, 2.9 tall, nothing solid until P+4
  for(let x=1;x<=18;x++) for(let z=1;z<=18;z++) for(let y=P+1;y<=P+3;y++){ const c=at(v,x,y,z); assert.ok(!c||c.id==='water'||BLOCKS[c.id].marker,'headroom blocked at '+[x,y,z]); }
  // kill shaft: golem stands on hoppers (feet K+1), head reaches K+3.9, lava at K+3, signs at K+2
  for(const x of [9,10]) for(const z of [9,10]){ assert.strictEqual(at(v,x,K,z).id,'hopper'); assert.strictEqual(at(v,x,K+1,z),null); assert.strictEqual(at(v,x,K+2,z).id,'sign'); assert.strictEqual(at(v,x,K+3,z).id,'lava'); assert.strictEqual(at(v,x,K+4,z),null); assert.strictEqual(at(v,x,P,z),null); }
  const feet=K+1, head=feet+2.9; assert.ok(head>K+3&&feet+0.5<K+3,'head in lava, drops below it');
  // lava can't leak sideways
  for(const x of [9,10]) for(const z of [9,10]) for(const f of ['n','s','e','w']){ const q=step([x,K+3,z],f); const c=at(v,...q); assert.ok(c&&(c.id==='lava'||isFull(c)),'lava leaks at '+q); }
  // beds and villagers
  assert.strictEqual(cellsOf(v,'bed').length,40); assert.strictEqual(cellsOf(v,'job').length,20);
  for(const b of cellsOf(v,'bed')){ assert.strictEqual(at(v,b[0],b[1]+1,b[2]),null); assert.strictEqual(at(v,b[0],b[1]+2,b[2]),null); }
  // every bed touches a walkable bed or wall; every workstation touches a bed space at villager height
  for(const j of cellsOf(v,'job')){ const near=['n','s','e','w'].some(f=>{ const q=step(j,f); return at(v,q[0],q[1]-1,q[2])&&at(v,q[0],q[1]-1,q[2]).id==='bed'; }); assert.ok(near,'workstation not next to the villagers '+j); }
  const cover=ironSpawnCover(v);
  const lo=Math.min(...cover.map(c=>c.water)), hi=Math.max(...cover.map(c=>c.water));
  console.log('iron spawn columns on water: worst pillow',(lo*100).toFixed(0)+'%','best',(hi*100).toFixed(0)+'%','elsewhere',Math.max(...cover.map(c=>c.elsewhere)));
  assert.ok(cover.every(c=>c.elsewhere===0),'golems could spawn somewhere other than the water');
  assert.ok(lo>0.5,'too little of the spawn area is platform');
}

/* Iron farm, Java plan: same kill shaft and platform; golems can only land in the water; the villagers
   see the zombie through open air; nobody can get out; the sun can't reach the zombie */
{
  const v=L.buildIronJava(), w=waterFlow(v), P=5, K=0, B=10;
  assert.strictEqual(w.falls.length,0,'java iron: water must not pour into the hole');
  for(const x of [9,10]) for(const z of [9,10]){ assert.strictEqual(at(v,x,K,z).id,'hopper'); assert.strictEqual(at(v,x,K+3,z).id,'lava'); }
  for(let x=1;x<=18;x++) for(let z=1;z<=18;z++) for(let y=P+1;y<=P+3;y++){ const c=at(v,x,y,z); assert.ok(!c||c.id==='water'||BLOCKS[c.id].marker,'java iron: headroom blocked at '+[x,y,z]); }
  const beds=cellsOf(v,'bed'); assert.strictEqual(beds.length,6,'java iron: 3 beds');
  const spawns=L.javaGolemSpawns(v);
  assert.ok(spawns.every(r=>!r.bad.length),'java iron: a golem could land somewhere other than the water: '+spawns.flatMap(r=>r.bad).slice(0,3).join(' '));
  const share=Math.min(...spawns.map(r=>r.water/289)); assert.ok(share>0.8,'java iron: too many tries wasted');
  // line of sight: from villager eyes (standing on a bed) to the zombie's eyes, through air only
  const [zx,zy,zz]=cellsOf(v,'zombie')[0], ze=[zx+0.5,zy+1.74,zz+0.5]; let rays=0;
  const clear=(a,b)=>{ for(let i=0;i<=400;i++){ const t=i/400, p=a.map((q,k)=>q+(b[k]-q)*t), c=at(v,Math.floor(p[0]),Math.floor(p[1]),Math.floor(p[2])); if(c&&!BLOCKS[c.id].marker) return false; } return true; };
  for(const [bx,by,bz] of beds) for(const dx of [0.25,0.5,0.75]) for(const dz of [0.25,0.5,0.75]){ const eye=[bx+dx,by+0.5625+1.62,bz+dz]; assert.ok(clear(eye,ze),'java iron: a villager at '+eye.map(n=>n.toFixed(2))+' can\'t see the zombie'); rays++;
    assert.ok(Math.hypot(eye[0]-ze[0],eye[2]-ze[2])<8,'java iron: zombie more than 8 blocks away'); assert.ok(Math.abs(eye[2]-ze[2])>2.4,'java iron: zombie close enough to hit a villager'); }
  // villagers and zombie are shut in: every opening out of their space is at most 1 block tall
  const room=new Set(); for(const [bx,by,bz] of beds) for(const y of [by+1,by+2]) room.add([bx,y,bz].join());
  for(const k of room){ const [x,y,z]=k.split(',').map(Number); for(const f of ['n','s','e','w']){ const q=step([x,y,z],f); if(room.has(q.join())) continue; const c=at(v,...q);
    if(!c||BLOCKS[c.id].marker){ const above=at(v,q[0],q[1]+1,q[2]), below=at(v,q[0],q[1]-1,q[2]); assert.ok(isFull(above)&&(isFull(below)||below&&below.id==='bed'),'java iron: villagers could walk out at '+q); } } }
  for(const f of ['n','s','e','w']){ const q=step([zx,zy,zz],f); assert.ok(isFull(at(v,...q)),'java iron: zombie cell open at '+q); }
  assert.ok(at(v,zx,zy+2,zz).id==='solid','java iron: the sun can reach the zombie');
  console.log('java iron: golems land in water on',Math.round(share*100)+'% of tries or more, none anywhere else;',rays,'sight lines to the zombie clear; villagers and zombie shut in');
}

/* Mob farm */
for(const autokill of [false,true]){
  const v=L.buildMob({autokill}), w=waterFlow(v), S=v.Y-5, K=1;
  assert.strictEqual(S-K,autokill?29:22,'drop height');
  assert.strictEqual(w.falls.length,0,'water must not pour into the hole');
  const edge=[[8,9],[8,10],[11,9],[11,10],[9,8],[10,8],[9,11],[10,11]].map(([x,z])=>w.get(x,S+1,z));
  assert.ok(edge.every(s=>s===1),'channels should end just short of the hole: '+edge);
  let chan=0; for(let x=1;x<=18;x++) for(let z=1;z<=18;z++){ if((x===9||x===10)!==(z===9||z===10)&&!(x>=9&&x<=10&&z>=9&&z<=10)) { if(!(x===9||x===10)||!(z===9||z===10)) assert.ok(w.get(x,S+1,z)>0||!((x===9||x===10)||(z===9||z===10)),'dry channel '+[x,z]); } if(w.get(x,S+1,z)) chan++; }
  // spawning floors: solid at S+1 with two air blocks above and a ceiling at S+4
  const floors=[]; for(let x=1;x<=18;x++) for(let z=1;z<=18;z++){ const c=at(v,x,S+1,z); if(c&&c.id==='solid'){ assert.strictEqual(at(v,x,S+2,z),null); assert.strictEqual(at(v,x,S+3,z),null); assert.strictEqual(at(v,x,S+4,z).id,'solid'); floors.push([x,S+2,z]); } }
  const stand=cellsOf(v,'stand'); let dmin=1e9,dmax=0;
  for(const p of stand) for(const q of floors){ const d=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]); dmin=Math.min(dmin,d); dmax=Math.max(dmax,d); }
  console.log('mob farm',autokill?'auto':'xp','water cells',chan,'floor spots',floors.length,'distance from you',dmin.toFixed(1),'to',dmax.toFixed(1));
  if(!autokill){ assert.ok(dmin>=24,'mobs would not spawn on the nearest floor'); assert.ok(dmax<=44,'farthest floor out of range'); }
  // the hole goes all the way down to the hoppers
  for(let y=K+1;y<=S;y++) for(const x of [9,10]) for(const z of [9,10]) assert.ok(!at(v,x,y,z)||at(v,x,y,z).id==='water'&&false,'shaft blocked at '+[x,y,z]);
}

/* Pumpkin farm */
{
  const v=L.buildPumpkin(), obs=cellsOf(v,'observer'), pis=cellsOf(v,'piston');
  const watch=new Set(obs.map(o=>k(step(o,at(v,...o).f))));
  for(const p of pis) assert.ok(!watch.has(k(step(p,at(v,...p).f))),'a piston head moves into a watched block: endless loop');
  for(const o of obs){ const r=fireObserver(v,o); assert.strictEqual(at(v,...r.watch).id,'stem'); assert.strictEqual(r.moved.length,pis.length,'not every piston fires from observer '+o); }
  for(const p of pis){ const h=step(p,at(v,...p).f); assert.strictEqual(at(v,...h).id,'fruit'); const below=at(v,h[0],h[1]-1,h[2]); assert.strictEqual(below.id,'dirt'); assert.strictEqual(at(v,h[0],h[1]-2,h[2]).id,'rail','minecart under the dirt'); }
  // each stem has exactly one spot for fruit
  for(const s of cellsOf(v,'stem')){ const spots=['n','s','e','w'].map(f=>step(s,f)).filter(q=>{ const c=at(v,...q); const b=at(v,q[0],q[1]-1,q[2]); return (!c||c.id==='fruit')&&b&&['dirt','farmland'].includes(b.id); }); assert.strictEqual(spots.length,1,'stem '+s+' has '+spots.length+' fruit spots'); }
  // water within 4 of every farmland, at the same height
  const water=cellsOf(v,'water'); for(const f of cellsOf(v,'farmland')) assert.ok(water.some(w=>w[1]===f[1]&&Math.abs(w[0]-f[0])<=4&&Math.abs(w[2]-f[2])<=4),'dry farmland '+f);
  // light: sky reaches each stem through the glass next to it
  for(const s of cellsOf(v,'stem')){ const g=step(s,'n'); for(let y=g[1];y<v.Y;y++){ const c=at(v,g[0],y,g[2]); assert.ok(!c||c.id==='glass','no light for stem '+s); } }
  console.log('pumpkin: every observer fires all',pis.length,'pistons; no loops; light and water ok');
}

/* Sugar cane farm */
for(const carts of [true,false]){
  const v=L.buildCane({carts}), w=waterFlow(v), obs=cellsOf(v,'observer'), pis=cellsOf(v,'piston');
  for(let x=2;x<=8;x++) assert.strictEqual(w.get(x,2,3),9-x,'stream strength at x='+x);
  assert.strictEqual(at(v,8,1,3).id,'hopper','hopper under the end of the stream');
  const watch=new Set(obs.map(o=>k(step(o,at(v,...o).f))));
  for(const p of pis) assert.ok(!watch.has(k(step(p,at(v,...p).f))),'loop');
  for(const o of obs){ const r=fireObserver(v,o); const row=pis.filter(p=>p[2]===(o[2]===1?1:5)); assert.strictEqual(r.moved.length,row.length,'observer '+o+' fires '+r.moved.length); assert.ok(r.moved.every(m=>row.some(p=>k(p)===k(m)))); const c=at(v,...r.watch); assert.ok(c.id==='grow'&&r.watch[1]===5,'observer watches the third block'); }
  for(const p of pis){ const h=step(p,at(v,...p).f); assert.ok(at(v,...h).id==='grow'&&h[1]===4,'piston breaks the second block'); const past=step(h,at(v,...p).f); assert.ok(!at(v,...past)&&w.get(past[0],2,past[2])>0,'pushed into the stream'); }
  for(const s of cellsOf(v,'sand')) assert.ok(['n','s','e','w'].some(f=>{ const q=step(s,f); return w.get(...q)>0; }),'sand without water '+s);
  for(const d of cellsOf(v,'dust')) assert.strictEqual(at(v,d[0],d[1]-1,d[2]).id,'solid','dust needs a solid block under it');
  console.log('cane carts='+carts+': observers fire their row of',pis.length/2,'pistons, stream reaches the hopper');
}
console.log('farm checks ok');

/* Bone meal farm */
{
  const v=L.buildBone(), w=waterFlow(v), [cx,P,cz]=v.center, G=P-1;
  assert.strictEqual(w.falls.length,0,'water must not pour anywhere');
  assert.strictEqual(w.get(cx,P,cz),0,'the middle flower must stay dry');
  assert.strictEqual(at(v,cx,P,cz).id,'flower'); assert.strictEqual(at(v,cx,P+1,cz).id,'dispenser'); assert.strictEqual(at(v,cx,P+1,cz).f,'d');
  // every field cell is wet, and water in the middle ring is at its weakest
  for(let dx=-3;dx<=3;dx++) for(let dz=-3;dz<=3;dz++){ if(!dx&&!dz) continue; assert.strictEqual(at(v,cx+dx,G,cz+dz).id,'grass'); assert.ok(w.get(cx+dx,P,cz+dz)>0,'dry field cell '+[dx,dz]); }
  for(const f of ['n','s','e','w']){ const q=step([cx,P,cz],f); assert.strictEqual(w.get(...q),1,'water next to the flower should be at its weakest'); }
  // items: follow the push of the water (away from stronger neighbours) from every field cell; they must reach the middle
  const push=(x,z)=>{ const s=w.get(x,P,z); let vx=0,vz=0; for(const f of ['n','s','e','w']){ const d=DIRS[f], t=w.get(x+d[0],P,z+d[2]); if(t){ vx+=d[0]*(s-t); vz+=d[2]*(s-t); } else if(x+d[0]===cx&&z+d[2]===cz){ vx+=d[0]*s; vz+=d[2]*s; } } return [vx,vz]; };
  let worst=0;
  for(let dx=-3;dx<=3;dx++) for(let dz=-3;dz<=3;dz++){ if(!dx&&!dz) continue; let x=cx+dx,z=cz+dz,n=0;
    while(!(x===cx&&z===cz)){ const [vx,vz]=push(x,z); assert.ok(vx||vz,'items stall at '+[x-cx,z-cz]+' from '+[dx,dz]); if(Math.abs(vx)>=Math.abs(vz)&&vx) x+=Math.sign(vx); else z+=Math.sign(vz); assert.ok(Math.max(Math.abs(x-cx),Math.abs(z-cz))<=3,'items pushed off the field from '+[dx,dz]); assert.ok(++n<20,'items go round in circles from '+[dx,dz]); }
    worst=Math.max(worst,n); }
  // gates shut: put the piston heads in the gaps and the field dries
  const shut=JSON.parse(JSON.stringify(v)); Object.setPrototypeOf(shut,Object.getPrototypeOf(v));
  for(const g of v.gates) L.put(shut,...g,'solid');
  const w2=waterFlow(shut); for(let dx=-4;dx<=4;dx++) for(let dz=-4;dz<=4;dz++) assert.strictEqual(w2.get(cx+dx,P,cz+dz),0,'water left on the field with the gates shut at '+[dx,dz]);
  for(const g of v.gates){ const pz=at(v,g[0],P+1,g[2]); assert.ok(pz&&pz.id==='piston'&&pz.f==='d','piston above gate '+g); }
  // collection: minecart under the middle grass, hopper into the composter, hopper out to the chest
  assert.strictEqual(at(v,cx,G-1,cz).id,'rail'); assert.ok(followHopper(v,[cx,G-2,cz]),'bone meal reaches the chest');
  assert.strictEqual(at(v,cx,G-3,cz).id,'composter');
  // redstone: walk the dust from the torch (gates) and from the clock block (dispenser)
  const torch=cellsOf(v,'torch')[0], B=step(torch,OPP[at(v,...torch).f]);
  const walk=starts=>{ const str=new Map(), q=starts.map(p=>[p,15]); while(q.length){ const [p,s]=q.shift(); const c=at(v,...p); if(!c||s<=0||(str.get(k(p))||0)>=s) continue; str.set(k(p),s);
      if(c.id==='dust') for(const f of ['n','s','e','w']){ const n=step(p,f), d=at(v,...n); if(d&&d.id==='dust') q.push([n,s-1]); else if(d&&d.id==='repeater'&&k(step(n,OPP[d.f]))===k(p)) q.push([n,15]); }
      if(c.id==='repeater'){ const n=step(p,c.f), d=at(v,...n); if(d&&(d.id==='dust'||d.id==='repeater')) q.push([n,15]); } }
    return str; };
  const S=walk(['n','s','e','w'].map(f=>step(torch,f)).filter(p=>{ const c=at(v,...p); return c&&c.id==='dust'; }));
  const E=walk(['n','s','e','w'].map(f=>step(B,f)).filter(p=>{ const c=at(v,...p); return c&&c.id==='dust'; }));
  for(const g of v.gates) assert.ok(S.has(k([g[0],P+2,g[2]])),'gate piston '+g+' gets no power');
  assert.ok(E.has(k([cx,P+2,cz])),'dispenser gets no power');
  for(const p of S.keys()) assert.ok(!E.has(p),'gate and dispenser wires touch at '+p);
  // the clock loop: torch -> repeaters -> back into the block the torch hangs on
  const reps=cellsOf(v,'repeater').filter(r=>S.has(k(r))&&r[2]<cz-5);
  assert.ok(reps.some(r=>k(step(r,at(v,...r).f))===k(B)),'clock does not loop back');
  assert.ok(!['n','s','e','w'].some(f=>{ const n=step(B,f); return S.has(k(n))&&at(v,...n).id==='dust'; }),'gate wire touches the clock block');
  const half=reps.length*0.4+0.1;
  for(const p of [...S.keys(),...E.keys()].map(s=>s.split(",").map(Number))){ const c=at(v,...p); if(c.id==='dust') assert.ok(isFull(at(v,p[0],p[1]-1,p[2]))||['piston','dispenser'].includes(at(v,p[0],p[1]-1,p[2]).id),'dust floating at '+p); }
  console.log('bone: field wet, middle dry, items reach the middle in at most',worst,'cells; gates dry the field; clock',reps.length,'repeaters, about',half.toFixed(1),'s dry +',half.toFixed(1),'s wash');
}
console.log('bone checks ok');

/* Fishing hut: the water stays in a 1 by 1 hole open to the sky, right in front of a hopper you stand on;
   you and the hole are closed in apart from the sky; the chest can open; the odds on the page match the loot weights. */
{
  const v=L.buildFish(), w=waterFlow(v), water=cellsOf(v,'water'), [wx,wy,wz]=water[0], [sx,sy,sz]=cellsOf(v,'stand')[0];
  assert.strictEqual(water.length,1,'one water block');
  assert.strictEqual(w.falls.length,0,'fishing water pours out'); assert.ok([...w.S.values()].every(s=>s===8),'fishing water flows out of the hole');
  for(let y=wy+1;y<v.Y;y++){ const c=at(v,wx,y,wz); assert.ok(!c||BLOCKS[c.id].marker,'something over the hole at layer '+(y+1)); }
  assert.strictEqual(at(v,sx,sy-1,sz).id,'hopper','you stand on the hopper');
  assert.ok(Math.abs(sx-wx)+Math.abs(sz-wz)===1&&sy===wy+1,'the hole is right in front of you');
  const closed=c=>!!c&&(c.id==='door'||isFull(c));
  for(const [px,py,pz,ox,oz] of [[sx,sy,sz,wx,wz],[wx,wy+1,wz,sx,sz]]) for(const y of [py,py+1]) for(const f of ['n','s','e','w']){
    const q=step([px,y,pz],f); if(q[0]===ox&&q[2]===oz) continue; assert.ok(closed(at(v,...q)),'gap in the walls at '+q); }
  assert.strictEqual(at(v,sx,sy+2,sz).id,'slab','roof over you');
  for(const c of cellsOf(v,'chest')){ const a=at(v,c[0],c[1]+1,c[2]); assert.ok(!a||BLOCKS[a.id].marker,'a block on top of the chest at '+c); }
  const odds=[0,1,2,3].map(l=>Math.round(1/L.bookChance(l))), note=FARMS.find(f=>f.id==='fish').notes.find(n=>/1 in \d+/.test(n));
  assert.deepStrictEqual(note.match(/1 in \d+/g).map(s=>+s.slice(5)),odds,'book odds on the page');
  console.log('fish: water stays in the 1x1 hole under open sky, you stand on the hopper beside it, walls closed, chest opens; books 1 in',odds.join(' / '),'(Luck of the Sea 0 to III)');
}

/* Fishing hut, Java plan: the pool is still water 2 deep, the middle 3 by 3 is open water, your window
   looks at it, the book odds on the page match Java's loot table */
{
  const v=L.buildFishJava(), w=waterFlow(v), [sx,sy,sz]=cellsOf(v,'stand')[0];
  assert.strictEqual(w.falls.length,0,'java fish: water pours out');
  const open=[]; for(let x=0;x<v.X;x++) for(let z=0;z<v.Z;z++) if(at(v,x,1,z)&&at(v,x,1,z).id==='water'&&L.openWater(v,x,1,z)) open.push([x,z]);
  assert.strictEqual(open.length,9,'java fish: '+open.length+' open-water spots');
  assert.strictEqual(at(v,sx,sy-1,sz).id,'hopper','java fish: you stand on the hopper');
  const win=step([sx,sy+1,sz],'n'); assert.ok(!at(v,...win)||BLOCKS[at(v,...win).id].marker,'java fish: no window in front of your face');
  assert.ok(open.every(([x,z])=>z<sz&&Math.abs(x-sx)<=1&&sz-z>=4&&sz-z<=6),'java fish: the target is not straight ahead, 4 to 6 out');
  const closed=c=>!!c&&(c.id==='door'||isFull(c));
  for(const f of ['s','e','w']) for(const y of [sy,sy+1]) assert.ok(closed(at(v,...step([sx,y,sz],f))),'java fish: gap in the walls');
  assert.ok(closed(at(v,...step([sx,sy,sz],'n'))),'java fish: open below the window');
  for(const c of cellsOf(v,'chest')){ const a=at(v,c[0],c[1]+1,c[2]); assert.ok(!a||BLOCKS[a.id].marker,'java fish: block on top of the chest'); }
  assert.ok(L.followHopper(v,[sx,sy-1,sz]),'java fish: the hopper goes nowhere');
  const odds=[0,1,2,3].map(l=>Math.round(1/L.bookChanceJava(l))), note=FARMS.find(f=>f.id==='fish').java.notes.find(n=>/1 in \d+/.test(n));
  assert.deepStrictEqual(note.match(/1 in \d+/g).map(s=>+s.slice(5)),odds,'java fish: book odds on the page');
  console.log('java fish: 7x7 pool 2 deep, 9 open-water spots straight ahead 4 to 6 out, window at your face, walls closed; books 1 in',odds.join(' / '));
}

/* Flying machine: run the piston and observer model on the plan */
{
  const sim=require('./flysim.js'), v=L.buildFly(), bl=[];
  for(let x=0;x<v.X;x++) for(let y=0;y<v.Y;y++){ const c=at(v,x,y,0); if(!c||BLOCKS[c.id].marker) continue; bl.push({id:c.id==='spiston'?'piston':c.id,sticky:c.id==='spiston',f:c.f,p:[x,y,0]}); }
  const st=cellsOf(v,'start')[0], obs=bl.find(b=>b.id==='observer'&&k(step(b.p,b.f))===k(st));
  assert.ok(obs,'the start block must sit in front of an observer face');
  for(const java of [false,true]) for(const wall of [null,20]){
    const drops=[], r=sim.run(bl.concat(wall?[{id:'obsidian',p:[wall,0,0]}]:[]),(W,a)=>a.changed(st),600,[],null,{java,drops});
    assert.strictEqual(drops.length,0,'a sticky piston dropped its block');
    const parts=[...r.W.values()].filter(b=>b.id!=='head'&&b.id!=='obsidian'), xs=parts.map(b=>b.p[0]);
    assert.strictEqual(parts.length,bl.length,'machine lost blocks');
    assert.ok([3,4].includes(Math.max(...xs)-Math.min(...xs)),'machine came apart');
    if(wall){ assert.strictEqual(Math.max(...xs),wall-1,'should stop against the obsidian'); }
    else assert.ok(Math.min(...xs)>40,'machine should keep going');
    console.log('fly'+(java?' (Java rules)':''),wall?'stops at obsidian, front at x='+Math.max(...xs):'keeps going, moved '+(Math.min(...xs)-1)+' blocks in the model');
  }
}
console.log('machine checks ok');

/* Redstone builds: run the Bedrock redstone model (rssim.js) on each plan. A plan only passes if it
   works under every reading of the rules the wiki isn't clear on: dust powering the blocks beside it
   whatever its shape (dustAll), copper bulbs and crafters passing power on (cond), and the ground
   around an underground part left solid or dug out. */
{
const R=require('./rssim.js'), B=L;
let fails=0; const ok=(c,m)=>{ if(!c){ fails++; console.log('FAIL',m); } };

// fill every empty cell below `belowY` with ground, so a check also covers digging only what the plan shows
function fillGround(v,belowY){ const w={X:v.X,Y:v.Y,Z:v.Z,c:v.c.slice(),names:v.names}; for(let y=0;y<belowY;y++) for(let z=0;z<v.Z;z++) for(let x=0;x<v.X;x++){ const i=(y*v.Z+z)*v.X+x; if(!w.c[i]) w.c[i]={id:'solid'}; } return w; }
const BEDROCK=[['plain',{}],['dustAll',{dustAll:true}],['bulb/crafter conduct',{cond:['bulb','crafter']}],['both',{dustAll:true,cond:['bulb','crafter']}]];
// Java pass: the same checks with Java's redstone rules. Java dust has clear shape rules, so no dustAll.
const JAVA_V=[['java',{java:true,settle:25}],['java, bulb/crafter conduct',{java:true,settle:25,cond:['bulb','crafter']}]];
let variants=BEDROCK, qcUsed=false;
function eachVariant(v0,groundY,fn){ for(const ground of groundY?[false,true]:[false]) for(const [name,opts] of variants){ const tag=name+(ground?' +ground':''); try{ const S=R.create(ground?fillGround(v0,groundY):v0,opts); fn(S,tag); if(S.qc) qcUsed=true; }catch(e){ ok(false,tag+': '+e.message); } } }

// every placed part has something to stand on or hang from
function supports(v,name){
  const solidish=c=>c&&L.isFull(c)||c&&['hopper','chest','bulb','crafter','doorblock'].includes(c.id);
  for(let y=0;y<v.Y;y++) for(let z=0;z<v.Z;z++) for(let x=0;x<v.X;x++){ const c=L.at(v,x,y,z); if(!c) continue;
    if(['dust','repeater','comparator'].includes(c.id)) ok(y>0&&solidish(L.at(v,x,y-1,z)),name+': '+c.id+' at '+[x,y,z]+' has nothing under it');
    if(['torch','lever','button'].includes(c.id)){ const a=L.step([x,y,z],L.OPP[c.f]); ok(solidish(L.at(v,...a)),name+': '+c.id+' at '+[x,y,z]+' hangs on nothing'); } }
}

function door2(){
  const v0=B.buildDoor2(); supports(v0,'door');
  eachVariant(v0,2,(S,tag)=>{
    R.run(S,30);
    const at=(x,y)=>R.idAt(S,[x+6,y+2,2]);
    const closed=()=>[1,2].every(y=>at(4,y)==='doorblock'&&at(5,y)==='doorblock'&&at(3,y)==='head'&&at(6,y)==='head');
    const open=()=>[1,2].every(y=>at(3,y)==='doorblock'&&at(6,y)==='doorblock'&&!at(4,y)&&!at(5,y));
    ok(closed(),'door '+tag+': closed after building');
    let want='open';
    for(const z of [0,0,4,4,0,4]){ R.press(S,[4,4,z]); R.run(S,40); ok(want==='open'?open():closed(),'door '+tag+': '+want+' after the button at z='+z); want=want==='open'?'closed':'open'; }
    ok(!S.errors.length,'door '+tag+': '+S.errors.join('; '));
  });
}
// Jeb doors: the back pistons pull the door blocks in, and only then do the side pistons pull everything
// sideways (and the other way round to close), each set waiting at least 0.4 s for the other
function jeb(){
  for(const half of [false,true]){
    const v0=B.buildJeb({half}), {OX,OY,OZ,xs,buttons}=v0.jeb, name=half?'half jeb':'jeb'; supports(v0,name);
    eachVariant(v0,OY,(S,tag)=>{
      const P=(x,y,z)=>[x+OX,y+OY,z+OZ], id=(x,y,z)=>R.idAt(S,P(x,y,z)), pockets=half?[-1]:[-1,2];
      const closed=()=>xs.every(x=>[1,2].every(y=>id(x,y,0)==='doorblock'&&id(x,y,1)==='head'&&id(x,y,2)==='spiston'));
      const open=()=>[1,2].every(y=>pockets.every(x=>id(x,y,1)==='doorblock'&&id(x,y,2)==='spiston')&&xs.every(x=>[0,1,2,3].every(z=>!id(x,y,z))));
      R.run(S,60); ok(closed(),name+' '+tag+': shut after building');
      const backs=new Set(xs.flatMap(x=>[1,2].map(y=>R.K(P(x,y,2))))); let want='open';
      for(const b of [0,0,1,1,0,1]){
        S.log=[]; R.press(S,P(...buttons[b])); R.run(S,80);
        ok(want==='open'?open():closed(),name+' '+tag+': '+want+' after button '+b);
        const ev=S.log.map(l=>l.split(' ')).filter(a=>a[1]==='extend'||a[1]==='retract').map(([t,what,p])=>({t:+t,back:backs.has(p),what}));
        const bt=ev.filter(e=>e.back).map(e=>e.t), st=ev.filter(e=>!e.back).map(e=>e.t);
        ok(bt.length===xs.length*2&&st.length===(half?4:8),name+' '+tag+': '+bt.length+' back and '+st.length+' side piston moves');
        const gap=want==='open'?Math.min(...st)-Math.max(...bt):Math.min(...bt)-Math.max(...st);
        ok(gap>=4,name+' '+tag+': only '+gap+' redstone ticks between the two sets of pistons');
        ok(ev.every(e=>e.what===(want==='open'?'retract':'extend')),name+' '+tag+': a piston moved the wrong way');
        want=want==='open'?'closed':'open';
      }
      ok(!S.errors.length,name+' '+tag+': '+S.errors.join('; '));
    });
  }
}
function door3(){
  const v0=B.buildDoor3(), {OX,OY,OZ,buttons}=v0.d3, name='3x3 door'; supports(v0,name);
  const MOVING=new Set(['spiston','doorblock','slime']); let k=0;
  eachVariant(v0,OY,(S,tag)=>{
    const P=(x,y,z)=>[x+OX,y+OY,z+OZ], id=(x,y,z)=>R.idAt(S,P(x,y,z)), at=(p,x,y,z)=>p[0]===x+OX&&p[1]===y+OY&&p[2]===z+OZ;
    const closed=()=>[0,1,2].every(x=>[1,2,3].every(y=>id(x,y,1)==='doorblock'));
    const open=()=>[0,1,2].every(x=>[1,2,3].every(y=>[0,1,2,3].every(z=>!id(x,y,z))));
    // the plan's build order: wiring first, one press lights the bulb, then the lift column (lower piston
    // first, the rest a few ticks later so the observer's pulse lands at every point), then the rest
    const held=[]; for(const [key,b] of [...S.W]) if(MOVING.has(b.id)){ held.push(b); S.W.delete(key); }
    const lowP=held.find(b=>at(b.p,1,-4,2)), column=held.filter(b=>b!==lowP&&b.p[0]===1+OX&&b.p[1]<=OY), rest=held.filter(b=>b!==lowP&&!column.includes(b));
    const put=bs=>bs.forEach(b=>S.W.set(R.K(b.p),b));
    R.run(S,40); R.press(S,P(...buttons[0])); R.run(S,60);
    S.log=[]; put([lowP]); R.run(S,[1,4,5,6,7,8,12,30][k++%8]); put(column); R.run(S,40); put(rest); R.run(S,60);
    const pos=new Map(held.map(b=>[b,R.K(b.p)]));
    ok(open()&&held.every(b=>R.get(S,b.p)===b&&!b.ext),name+' '+tag+': something moved while building with the bulb lit');
    ok(S.log.every(l=>{ const q=l.split(' ')[2]; return q===R.K(P(1,-3,2)); }),name+' '+tag+': only the upper lift piston may twitch while building');
    const low=R.K(P(1,-4,2)), mid=R.K(P(1,-3,2)), up=R.K(P(1,-2,2)); let want='closed';
    for(const b of [0,1,1,0,0,1,1]){
      S.log=[]; R.press(S,P(...buttons[b])); R.run(S,80);
      ok(want==='open'?open():closed(),name+' '+tag+': '+want+' after button '+b);
      const ev=S.log.map(l=>l.split(' ')).filter(a=>a[1]==='extend'||a[1]==='retract').map(([t,what,p])=>({t:+t,what,p}));
      const lift=ev.filter(e=>e.p===low||e.p===mid||e.p===up), single=ev.filter(e=>!lift.includes(e));
      const seq=lift.map(e=>(e.p===low?'L':e.p===mid?'M':'U')+e.what[0]).join(' ');
      ok(single.length===7&&single.every(e=>e.what===(want==='open'?'retract':'extend')),name+' '+tag+': '+single.length+' side and top piston moves when '+want);
      ok(seq===(want==='open'?'Ur Lr Me Mr':'Le Ue'),name+' '+tag+': lift pistons went '+seq+' when '+want);
      const ts=lift.map(e=>e.t), gap=Math.min(...ts.slice(1).map((t,i)=>t-ts[i])), first=Math.min(...single.map(e=>e.t));
      ok(gap>=4,name+' '+tag+': only '+gap+' redstone ticks between lift piston moves');
      ok(want==='open'?ts[0]>=first:ts[0]-Math.max(...single.map(e=>e.t))>=4,name+' '+tag+': the middle moved before the sides were clear');
      want=want==='open'?'closed':'open';
    }
    ok(!S.errors.length,name+' '+tag+': '+S.errors.join('; '));
  });
}
function vault(){
  const v0=B.buildVault(), {OX,OY,OZ,buttons}=v0.vault, name='vault door'; supports(v0,name);
  const MOVING=new Set(['spiston','doorblock','slime']); let k=0;
  eachVariant(v0,OY,(S,tag)=>{
    const P=(x,y,z)=>[x+OX,y+OY,z+OZ], id=(x,y,z)=>R.idAt(S,P(x,y,z)), at=(p,x,y,z)=>p[0]===x+OX&&p[1]===y+OY&&p[2]===z+OZ;
    const closed=()=>[0,1].every(x=>[1,2].every(y=>id(x,y,0)==='doorblock'&&id(x,y,1)==='slime'));
    const open=()=>[0,1].every(x=>[1,2].every(y=>[0,1,2,3,4].every(z=>!id(x,y,z))));
    // the plan's build order: wiring first, one press lights the bulb, then the moving parts with the
    // observer already in (rear side piston first, the rest a few ticks later so its pulse lands anywhere)
    const held=[]; for(const [key,b] of [...S.W]) if(MOVING.has(b.id)){ held.push(b); S.W.delete(key); }
    const rearP=held.find(b=>at(b.p,-4,1,2)), rest=held.filter(b=>b!==rearP);
    const put=bs=>bs.forEach(b=>S.W.set(R.K(b.p),b));
    R.run(S,40); R.press(S,P(...buttons[0])); R.run(S,60);
    S.log=[]; put([rearP]); R.run(S,[1,4,5,6,7,8,12,30][k++%8]); put(rest); R.run(S,60);
    ok(open()&&held.every(b=>R.get(S,b.p)===b&&!b.ext),name+' '+tag+': something moved while building with the bulb lit');
    ok(S.log.every(l=>l.split(' ')[2]===R.K(P(-3,1,2))),name+' '+tag+': only the front side piston may twitch while building');
    const back=R.K(P(1,1,3)), rear=R.K(P(-4,1,2)), mid=R.K(P(-3,1,2)), front=R.K(P(-2,1,2)); let want='closed';
    for(const b of [0,1,1,0,0,1,1]){
      S.log=[]; R.press(S,P(...buttons[b])); R.run(S,80);
      ok(want==='open'?open():closed(),name+' '+tag+': '+want+' after button '+b);
      const ev=S.log.map(l=>l.split(' ')).filter(a=>a[1]==='extend'||a[1]==='retract').map(([t,what,p])=>({t:+t,what,p}));
      const seq=ev.map(e=>(e.p===back?'B':e.p===rear?'R':e.p===mid?'M':e.p===front?'F':'?')+e.what[0]).join(' ');
      ok(seq===(want==='open'?'Br Fr Rr Me Mr':'Re Fe Be'),name+' '+tag+': pistons went '+seq+' when '+want);
      const ts=ev.map(e=>e.t), gap=Math.min(...ts.slice(1).map((t,i)=>t-ts[i]));
      ok(gap>=4,name+' '+tag+': only '+gap+' redstone ticks between piston moves');
      want=want==='open'?'closed':'open';
    }
    ok(!S.errors.length,name+' '+tag+': '+S.errors.join('; '));
  });
}
function lock(){
  const v0=B.buildLock(); supports(v0,'lock');
  eachVariant(v0,0,(S,tag)=>{
    const at=y=>R.idAt(S,[9+1,y,3]);
    const closed=()=>[1,2].every(y=>at(y)==='doorblock'), open=()=>[1,2].every(y=>!at(y)&&R.idAt(S,[8+1,y,3])==='doorblock');
    R.run(S,30); ok(closed(),'lock '+tag+': closed after building');
    for(let m=0;m<16;m++){
      for(let i=0;i<4;i++){ const lv=R.get(S,[i+1,2,0]); if(lv.on!==!!(m>>i&1)) R.flip(S,[i+1,2,0]); }
      R.run(S,20); const right=B.LOCK_CODE.every((c,i)=>!!c===!!(m>>i&1));
      ok(right?open():closed(),'lock '+tag+': levers '+m.toString(2).padStart(4,'0').split('').reverse().join('')+' should '+(right?'open':'stay shut'));
      if(!right&&m===0){ R.press(S,[5+1,2,5]); R.run(S,5); ok(open(),'lock '+tag+': inside button opens it'); R.run(S,30); ok(closed(),'lock '+tag+': shuts again after the inside button'); }
    }
    ok(!S.errors.length,'lock '+tag+': '+S.errors.join('; '));
  });
}
function hatch(){
  const v0=B.buildHatch({java:variants!==BEDROCK}); supports(v0,'hatch');
  eachVariant(v0,5,(S,tag)=>{
    const P=(x,y,z)=>[x+3,y+5,z+1];
    const closed=()=>[1,2,3].every(x=>R.idAt(S,P(x,0,2))==='doorblock'), open=()=>[1,2,3].every(x=>!R.idAt(S,P(x,0,2))&&R.idAt(S,P(x,0,1))==='doorblock');
    R.run(S,30); ok(closed(),'hatch '+tag+': closed after building');
    let want='open';
    for(const b of [[0,1,2],[0,1,2],[3,-1,2],[3,-1,2],[3,-1,2],[0,1,2]]){ R.press(S,P(...b)); R.run(S,40); ok(want==='open'?open():closed(),'hatch '+tag+': '+want+' after the button at '+b); want=want==='open'?'closed':'open'; }
    ok(!S.errors.length,'hatch '+tag+': '+S.errors.join('; '));
  });
}
function sorter(){
  const v0=B.buildSorter(); supports(v0,'sorter');
  eachVariant(v0,2,(S,tag)=>{
    const P=(x,y,z)=>[x+1,y+1,z+1], inp=R.get(S,P(7,4,0));
    const load=[['iron',64],['cobble',64],['gold',64],['iron',64],['redstone',50],['dirt',30],['coal',64],['gold',20],['coal',7]];
    load.forEach(([item,n],i)=>inp.inv[i]={item,n});
    R.run(S,4000);
    const count=(b,item)=>b.inv.reduce((s,x)=>s+(x&&(!item||x.item===item)?x.n:0),0);
    ok(count(inp)===0,'sorter '+tag+': input chest emptied ('+count(inp)+' left)');
    B.SORT_ITEMS.forEach((item,i)=>{ const x=2*i, ch=[R.get(S,P(x,1,-1)),R.get(S,P(x+1,1,-1))], f=R.get(S,P(x,2,0)), lo=R.get(S,P(x,1,0));
      const want=load.filter(l=>l[0]===item).reduce((s,l)=>s+l[1],0), got=ch.reduce((s,c)=>s+count(c,item),0)+count(lo,item);
      ok(ch.every(c=>count(c)===count(c,item)),'sorter '+tag+': '+item+' chest has other items');
      ok(count(f,item)===41&&count(f,'junk')===4,'sorter '+tag+': '+item+' filter hopper holds '+count(f,item)+' + '+count(f,'junk'));
      ok(got===want,'sorter '+tag+': '+item+' '+got+' sorted of '+want); });
    const over=R.get(S,P(-1,3,0)); ok(count(over)===94&&count(over,'cobble')===64,'sorter '+tag+': overflow has '+count(over)+' ('+JSON.stringify(over.inv.filter(Boolean))+')');
    ok(!S.errors.length,'sorter '+tag+': '+S.errors.join('; '));
  });
}
function crafter(){
  const v0=B.buildCrafter(); supports(v0,'crafter');
  for(const [name,recipe,off,item,n,blocks,left] of [['iron block',Array(9).fill('iron'),[],'iron',64,7,1],['2x2 quartz',['quartz','quartz',null,'quartz','quartz',null,null,null,null],[2,5,6,7,8],'quartz',66,16,2]])
  eachVariant(v0,0,(S,tag)=>{
    const P=(x,y,z)=>[x+1,y,z+1], c=R.get(S,P(0,1,0)); c.recipe=recipe; c.makes=name; c.off=off;
    R.get(S,P(0,3,0)).inv[0]={item,n:Math.min(64,n)}; if(n>64) R.get(S,P(0,3,0)).inv[1]={item,n:n-64};
    R.run(S,n*4+60);
    const out=R.get(S,P(-1,1,0)).inv.reduce((s,x)=>s+(x&&x.item===name?x.n:0),0), inC=c.inv.reduce((s,x)=>s+(x?x.n:0),0);
    ok(!S.fizzles,'crafter '+name+' '+tag+': tried to craft '+S.fizzles+' times before it was full');
    ok(out===blocks&&inC===left&&!S.dropped,'crafter '+name+' '+tag+': made '+out+' (want '+blocks+'), '+inC+' left in it (want '+left+')'+(S.dropped?', dropped '+S.dropped:''));
  });
}
{ const v=B.buildCrafter(), S=R.create(v,{}), c=R.get(S,[1,1,1]); c.recipe=Array(9).fill('iron'); c.makes='blk'; R.get(S,[1,3,1]).inv[0]={item:'iron',n:8}; R.run(S,100); ok(!S.crafted&&!S.fizzles&&c.inv.filter(Boolean).length===8,'crafter: 8 ingots should wait'); }
{ const v=B.buildCrafter(), S=R.create(v,{}), c=R.get(S,[1,1,1]); c.recipe=['q','q',null,'q','q',null,null,null,null]; c.makes='blk'; R.get(S,[1,3,1]).inv[0]={item:'q',n:20}; R.run(S,150); ok(!S.crafted,'crafter: a 2x2 recipe with no slots switched off should not craft'); }
const count=(b,item)=>b.inv.reduce((s,x)=>s+(x&&(!item||x.item===item)?x.n:0),0);
function chain(){
  const v0=B.buildChain(); supports(v0,'chain');
  const nine=it=>Array(9).fill(it), one=it=>[it,null,null,null,null,null,null,null,null];
  // [name, first recipe, its switched-off slots, its yield, makes, second recipe, makes, input, how many, blocks, left in the first, left in the hopper and second]
  for(const [name,r1,off1,y1,m1,r2,m2,item,n,blocks,left1,left2] of [
    ['gold',nine('nugget'),[],1,'gold',nine('gold'),'gold block','nugget',200,2,2,4],
    ['bone',one('bone'),[1,2,3,4,5,6,7,8],3,'bone meal',nine('bone meal'),'bone block','bone',64,21,0,3]])
  eachVariant(v0,0,(S,tag)=>{
    const P=(x,y,z)=>[x+3,y,z+3], a=R.get(S,P(0,1,0)), b=R.get(S,P(2,1,0)), h=R.get(S,P(1,1,0)), out=R.get(S,P(3,1,0)), inp=R.get(S,P(0,3,0));
    Object.assign(a,{recipe:r1,off:off1,yield:y1,makes:m1}); Object.assign(b,{recipe:r2,makes:m2});
    for(let i=0,k=n;k>0;i++,k-=64) inp.inv[i]={item,n:Math.min(64,k)};
    R.run(S,n*y1*4+400);
    ok(!S.fizzles,'chain '+name+' '+tag+': tried to craft '+S.fizzles+' times before a crafter was full');
    ok(count(out,m2)===blocks&&count(out)===blocks,'chain '+name+' '+tag+': made '+count(out,m2)+' blocks (want '+blocks+')');
    ok(count(a)===left1&&count(b)+count(h)===left2&&!S.dropped,'chain '+name+' '+tag+': '+count(a)+' left in the first crafter (want '+left1+'), '+(count(b)+count(h))+' in the hopper and second (want '+left2+')'+(S.dropped?', dropped '+S.dropped:''));
    ok(!S.errors.length,'chain '+name+' '+tag+': '+S.errors.join('; '));
  });
}
function filterCrafter(){
  const v0=B.buildFilterCrafter(); supports(v0,'filtered crafter');
  eachVariant(v0,2,(S,tag)=>{
    const P=(x,y,z)=>[x+1,y+1,z+4], inp=R.get(S,P(1,4,0)), c=R.get(S,P(0,1,-1)), lo=R.get(S,P(0,1,0)), f=R.get(S,P(0,2,0)), out=R.get(S,P(0,1,-2)), over=R.get(S,P(-1,3,0));
    Object.assign(c,{recipe:Array(9).fill(B.FILTER_ITEM),makes:'block'});
    [['iron',64],['poppy',20],['iron',64],['poppy',15],['iron',64]].forEach(([item,n],i)=>inp.inv[i]={item,n});
    R.run(S,3000);
    ok(count(inp)===0,'filtered crafter '+tag+': input chest emptied ('+count(inp)+' left)');
    ok(count(f,'iron')===41&&count(f,'junk')===4,'filtered crafter '+tag+': filter holds '+count(f,'iron')+' + '+count(f,'junk'));
    ok(count(over)===35&&count(over,'poppy')===35,'filtered crafter '+tag+': overflow has '+JSON.stringify(over.inv.filter(Boolean)));
    ok(!S.fizzles&&count(out,'block')===21&&count(out)===21,'filtered crafter '+tag+': made '+count(out,'block')+' blocks (want 21), '+(S.fizzles||0)+' early tries');
    ok(count(c)+count(lo)===3&&!S.dropped,'filtered crafter '+tag+': '+(count(c)+count(lo))+' ingots waiting (want 3)');
    ok(!S.errors.length,'filtered crafter '+tag+': '+S.errors.join('; '));
  });
}
// TNT railgun: one press fires every dispenser at once and lights the shot 8 repeaters later, nothing earlier
function railgun(){
  for(const long of [true,false]){
    const v0=B.buildRailgun({long}), name='railgun '+(long?'long':'short'), disp=L.cellsOf(v0,'dispenser'); supports(v0,name);
    ok(disp.length===(long?11:7),name+': '+disp.length+' dispensers');
    for(const [tag,opts] of variants===BEDROCK?[['plain',{}],['dustAll',{dustAll:true}],['dispensers conduct',{cond:['dispenser']}],['both',{dustAll:true,cond:['dispenser']}]]:[['java',{java:true,settle:4}],['java, dispensers conduct',{java:true,settle:4,cond:['dispenser']}]]){
      const S=R.create(v0,opts), first=new Map(), shot=K(v0.cannon.shot);
      R.run(S,5); ok(!S.P.act.size,name+' '+tag+': something is powered before the button');
      R.press(S,v0.cannon.button);
      for(let t=0;t<60;t++){ R.tick(S); for(const k of S.P.act) if(!first.has(k)) first.set(k,S.t); }
      const at=disp.map(p=>first.get(K(p)));
      ok(at.every(t=>t!==undefined&&t===at[0]),name+' '+tag+': dispensers fire at '+at.join('/'));
      ok(first.get(shot)-at[0]===32,name+' '+tag+': shot lit '+(first.get(shot)-at[0])+' redstone ticks after the charges (want 32)');
      ok([...first.keys()].every(k=>k===shot||disp.some(p=>K(p)===k)),name+' '+tag+': powers something else: '+[...first.keys()].join(' '));
      ok(!S.errors.length,name+' '+tag+': '+S.errors.join('; '));
    }
  }
}
const K=p=>p.join(',');
const CHECKS={door2,jeb,door3,vault,lock,hatch,sorter,autocraft:crafter,chain,filtercraft:filterCrafter,railgun};
for(const fn of Object.values(CHECKS)) fn();
assert.strictEqual(fails,0,fails+' redstone checks failed');
// Java pass: which builds also work under Java's rules, and did any lean on quasi-connectivity?
{
  const quiet=console.log, res={}; variants=JAVA_V;
  for(const [id,fn] of Object.entries(CHECKS)){ fails=0; qcUsed=false; const msgs=[]; console.log=(...a)=>msgs.push(a.join(' ')); try{ fn(); }finally{ console.log=quiet; }
    res[id]={ok:!fails,qc:qcUsed,why:msgs.filter(m=>m.startsWith('FAIL')).slice(0,3)}; }
  if(res.jeb){ res.halfjeb=res.jeb; } // jeb() checks both Jeb doors
  const st=id=>(FARMS.find(f=>f.id===id).java||{}).s;
  console.log('java redstone model:',Object.entries(res).map(([id,r])=>id+(r.ok?' ok':' fails, marked '+st(id))+(r.qc?' (quasi-connectivity fired)':'')).join(', '));
  for(const [id,r] of Object.entries(res)) if(!r.ok) console.log('  '+id+' in Java: '+r.why.join(' | ').replace(/FAIL /g,''));
  for(const f of FARMS.filter(f=>f.java)){ const r=res[f.id]; if(!r) continue;
    if(f.java.s==='same') assert.ok(r.ok,f.id+' is marked as working in Java but fails the Java redstone model: '+r.why.join(' | '));
    if(!r.ok) assert.ok(f.java.s!=='same',f.id+' fails the Java model'); }
  variants=BEDROCK; fails=0;
}
console.log('redstone checks ok: door, Jeb doors (2x2, 1x2), 3x3 piston door and vault door (built with the bulb lit, 7 presses), code lock (16 lever settings), hatch, sorter, auto-crafter, crafter chain (gold, bones), filtered crafter, railgun (long, short), all rule variants');
}

/* Elevator: every block of the up shaft is a water source over soul sand, and no water escapes */
{
  const v=L.buildElevator(), w=waterFlow(v), sand=cellsOf(v,'soulsand')[0];
  assert.strictEqual(w.falls.length,0,'elevator water pours out');
  assert.ok([...w.S.values()].every(s=>s===8),'elevator water flows somewhere');
  let y=sand[1]+1; while(at(v,sand[0],y,sand[2])&&at(v,sand[0],y,sand[2]).id==='water') y++;
  const top=y-1, landing=cellsOf(v,'water').find(p=>p[0]!==sand[0]);
  assert.ok(top>=10,'bubble column too short'); assert.ok(!at(v,sand[0],top+1,sand[2])||BLOCKS[at(v,sand[0],top+1,sand[2]).id].marker,'nothing to pop out into');
  for(let y2=landing[1]+1;y2<v.Y;y2++){ const c=at(v,landing[0],y2,landing[2]); assert.ok(!c||BLOCKS[c.id].marker,'drop shaft blocked at '+y2); }
  console.log('elevator: bubble column',top,'blocks over the soul sand, drop shaft clear to the water, no leaks');
}

/* TNT tunnel bore: the plan must match the creator's structure file, turned to dig east */
{
  const v=L.buildBore(), need={slime:8,observer:7,piston:6,sslab:3+2,froglight:5,spiston:2,dispenser:1,debris:1,obsidian:1,trapdoor:1,wall:1};
  const got={}; v.c.forEach(c=>{ if(c) got[c.id]=(got[c.id]||0)+1; });
  assert.deepStrictEqual(got,need,'bore block counts differ from the original');
  assert.strictEqual(L.AKI_BORE.length,38);
  for(const p of cellsOf(v,'piston')) assert.strictEqual(at(v,...p).f,'e','every piston pushes toward the front');
  for(const p of cellsOf(v,'spiston')) assert.strictEqual(at(v,...p).f,'w','sticky pistons face the back');
  assert.strictEqual(at(v,...cellsOf(v,'dispenser')[0]).f,'u');
  const deb=cellsOf(v,'debris')[0]; assert.strictEqual(deb[0],v.X-1,'ancient debris is at the very front');
  const td=cellsOf(v,'trapdoor')[0], watcher=cellsOf(v,'observer').find(o=>k(step(o,at(v,...o).f))===k(td));
  assert.ok(watcher,'an observer watches the trapdoor');
  // the model: flick the trapdoor (obsidian broken) and the machine's first push moves its body toward the front
  const sim=require('./flysim.js'), bl=[];
  v.c.forEach((c,i)=>{ if(!c||c.id==='obsidian') return; const x=i%v.X, z=Math.floor(i/v.X)%v.Z, y=Math.floor(i/(v.X*v.Z));
    bl.push({id:c.id==='spiston'?'piston':c.id,sticky:c.id==='spiston',f:c.f,p:[x,y,z]}); });
  const log=[]; sim.run(bl,(W,a)=>a.changed(td),40,log,['froglight']);
  const first=log.find(l=>/ push /.test(l)); assert.ok(first&&/moved (\d+)/.exec(first)[1]>=8,'first push should move the machine body: '+first);
  console.log('bore: 38 blocks match the original, pistons push east, debris at the front, trapdoor start ->',first);
}
console.log('bore checks ok');

/* TNT railgun: water stays in the channel, glass caps every water spot, and in the TNT flight model
   every charge blows up in water and the shot lands where the page says, under every rule reading */
{
  const T=require('./tntsim.js'), f=FARMS.find(x=>x.id==='railgun');
  const quote=f.notes.find(n=>/long barrel lands/.test(n)), nums=quote.match(/about (\d+) to (\d+) blocks away \(most runs (\d+) to (\d+)\), the short barrel about (\d+) to (\d+)/).slice(1).map(Number);
  assert.ok(f.rate.includes(nums[0]+' to '+nums[1])&&f.rate.includes(nums[4]+' to '+nums[5]),'railgun rate and notes quote different ranges');
  for(const long of [true,false]){
    const v=L.buildRailgun({long}), w=waterFlow(v), name=long?'long':'short', c=v.cannon;
    assert.strictEqual(w.falls.length,0,'railgun water pours out');
    const wet=[]; for(let x=0;x<v.X;x++) if(w.get(x,1,2)) wet.push(x);
    const back=cellsOf(v,'dispenser').find(p=>at(v,...p).f==='e');
    assert.deepStrictEqual(wet,[...Array(c.front[0]-back[0]).keys()].map(i=>back[0]+1+i),'railgun water should fill the channel from the back dispenser to the front cell: '+wet);
    for(const x of wet){ assert.strictEqual(at(v,x,2,2).id,'glass','no glass over water at '+x); for(const z of [1,3]){ const s=at(v,x,1,z); assert.ok(s&&(s.id==='dispenser'&&s.f===(z===1?'s':'n')||s.id==='slab'&&x===c.front[0]),'channel side at '+[x,1,z]); } }
    const [sx,sy,sz]=c.shot; assert.strictEqual(at(v,sx,sy-1,sz).id,'slab'); assert.strictEqual(at(v,sx,sy,sz-1).id,'solid'); assert.strictEqual(at(v,sx,sy,sz+1).id,'glass'); assert.strictEqual(at(v,sx-1,sy,sz).id,'glass');
    for(let x=sx+1;x<v.X;x++) assert.ok(!at(v,x,sy,sz)||BLOCKS[at(v,x,sy,sz).id].marker,'something in front of the shot');
    // light the charges and the shot when the redstone model says (2 game ticks per redstone tick)
    const R=require('./rssim.js'), S=R.create(v,{}), first=new Map(); R.press(S,c.button);
    for(let t=0;t<60;t++){ R.tick(S); for(const k of S.P.act) if(!first.has(k)) first.set(k,S.t); }
    const disp=cellsOf(v,'dispenser'), dAt=first.get(disp[0].join(','))*2, sAt=first.get(c.shot.join(','))*2, out=[];
    for(const lag of [0,2,4]) for(const order of ['chain','together']) for(const push of [0.5,1,2]) for(const hop of [0.02,0.1]) for(const ref of ['feet','middle']) for(let seed=1;seed<=3;seed++){
      const charges=disp.map(p=>{ const q=step(p,at(v,...p).f); return {p:[q[0]+.5,q[1],q[2]+.5],at:dAt+lag}; });
      const r=T.fire(v,L,charges,{p:[sx+.5,sy,sz+.5],at:sAt},{order,push,hop,ref,seed});
      assert.ok(r.charges.length===disp.length&&r.charges.every(x=>x.water),name+' railgun: a charge blew up out of the water ('+[lag,order,push,hop,ref,seed]+')');
      assert.ok(r.before.p&&Math.abs(r.before.p[1]-(sy-.5))<.01&&r.before.ground,name+' railgun: the shot should rest on the slab when the charges blow');
      out.push({d:r.shot.at[0]-(sx+.5),side:r.shot.at[2]-(sz+.5)});
    }
    const ds=out.map(o=>o.d).sort((a,b)=>a-b), q=k=>ds[Math.floor(k*(ds.length-1))], lo=long?nums[0]:nums[4], hi=long?nums[1]:nums[5];
    assert.ok(ds[0]>=30,name+' railgun: a shot landed only '+ds[0].toFixed(0)+' blocks out');
    assert.ok(Math.abs(q(.1)-lo)<=5&&Math.abs(q(.9)-hi)<=5,name+' railgun: simulated range '+q(.1).toFixed(0)+' to '+q(.9).toFixed(0)+' but the page says '+lo+' to '+hi);
    if(long) assert.ok(Math.abs(q(.25)-nums[2])<=5&&Math.abs(q(.75)-nums[3])<=5,'long railgun: most runs '+q(.25).toFixed(0)+' to '+q(.75).toFixed(0)+' but the page says '+nums[2]+' to '+nums[3]);
    assert.ok(out.every(o=>Math.abs(o.side)<=2),name+' railgun: a shot went more than 2 blocks sideways');
    console.log('railgun',name+': water fills the channel under glass;',out.length,'flight runs, every charge in water, shot on the slab, lands',ds[0].toFixed(0),'to',ds[ds.length-1].toFixed(0),'blocks (10% to 90%:',q(.1).toFixed(0),'to',q(.9).toFixed(0)+'), within',Math.max(...out.map(o=>Math.abs(o.side))).toFixed(1),'blocks of straight');
  }
}

/* TNT fishing rod: the row runs in order, the commands are well formed Bedrock commands, and the
   TNT lands before it blows */
{
  const f=FARMS.find(x=>x.id==='tntrod'), ENT=new Set(['tnt','fishing_hook']), KEYS=new Set(['type','tag','r','name','c']);
  const coord=t=>/^~(-?\d+(\.\d+)?)?$/.test(t)||/^-?\d+(\.\d+)?$/.test(t);
  const sel=t=>{ const m=/^@[aesrp](\[(.*)\])?$/.exec(t); if(!m) return false; if(!m[2]) return true;
    return m[2].split(',').every(kv=>{ const [k,val]=kv.split('='); if(!KEYS.has(k)||val===undefined||val==='') return false; if(k==='type') return ENT.has(val.replace(/^!/,'')); if(k==='r') return /^\d+$/.test(val); return /^!?[a-z_]+$/.test(val); }); };
  function cmd(tk){ // returns true if the tokens are one valid command
    const [h,...r]=tk;
    if(h==='tag') return r.length===3&&sel(r[0])&&['add','remove'].includes(r[1])&&/^[a-z_]+$/.test(r[2]);
    if(h==='summon') return r.length===4&&ENT.has(r[0])&&r.slice(1).every(coord);
    if(h!=='execute') return false;
    let i=0; while(i<r.length){ const s=r[i];
      if(s==='as'||s==='at'){ if(!sel(r[i+1])) return false; i+=2; }
      else if(s==='positioned'){ if(!r.slice(i+1,i+4).every(coord)) return false; i+=4; }
      else if(s==='if'||s==='unless'){ if(r[i+1]!=='block'||!r.slice(i+2,i+5).every(coord)||!/^[a-z_]+$/.test(r[i+5]||'')) return false; i+=6; }
      else if(s==='run') return cmd(r.slice(i+1));
      else return false; }
    return false; }
  for(const big of [true,false]){
    const v=L.buildTntRod({big}), row=[]; for(let x=0;x<v.X;x++){ const c=at(v,x,0,0); if(c&&c.cmd) row.push(c); }
    const spots=L.rodCommands(big).filter(c=>c.spot).map(c=>c.spot);
    assert.strictEqual(row.length,spots.length+2,'rod: one block per TNT plus the first and last');
    assert.strictEqual(row[0].id,'cmdr'); assert.ok(row.slice(1).every(c=>c.id==='cmdc'),'rod: the rest are chain blocks');
    row.forEach((c,i)=>{ assert.strictEqual(c.n,i+1,'rod: block numbers run along the row'); assert.strictEqual(c.f,'e','rod: every block points east into the next'); assert.ok(cmd(c.cmd.split(' ')),'rod: bad command '+c.cmd); });
    const after=at(v,row.length,0,0); assert.ok(!after||BLOCKS[after.id].marker,'rod: the last block points into another block');
    assert.strictEqual(at(v,0,1,0).id,'lever','rod: lever on top of block 1');
    assert.ok(/tag=!boom\].*unless block ~ ~-0\.3 ~ air run tag @s add boom$/.test(row[0].cmd),'rod: first block should tag landed bobbers');
    assert.ok(row.slice(1,-1).every(c=>/tag=boom,tag=!done\] run summon tnt /.test(c.cmd)),'rod: summons only at new strikes');
    assert.ok(/^tag @e\[type=fishing_hook,tag=boom\] add done$/.test(row[row.length-1].cmd),'rod: last block marks the bobber done');
    assert.strictEqual(new Set(spots.map(s=>s.join())).size,spots.length,'rod: two TNT in one spot');
    const far=Math.max(...spots.map(([a,b])=>Math.hypot(a,b))); assert.ok(far<=(big?8.6:4.3),'rod: outer ring '+far.toFixed(1));
    assert.ok(f.rate.includes(big?'21 TNT':'(9 with'),'rod: rate text');
    assert.strictEqual(spots.length,big?21:9);
  }
  // Java: same row, Java's names (fishing_bobber, distance=..64)
  { const JENT=new Set(['tnt','fishing_bobber']);
    const jsel=t=>{ const m=/^@[aesrp](\[(.*)\])?$/.exec(t); if(!m) return false; if(!m[2]) return true;
      return m[2].split(',').every(kv=>{ const [k,val]=kv.split('='); if(!['type','tag','distance','name'].includes(k)||!val) return false; if(k==='type') return JENT.has(val.replace(/^!/,'')); if(k==='distance') return /^\.\.\d+$/.test(val); return /^!?[a-z_]+$/.test(val); }); };
    const jcmd=tk=>{ const [h,...r]=tk;
      if(h==='tag') return r.length===3&&jsel(r[0])&&['add','remove'].includes(r[1]);
      if(h==='summon') return r.length===4&&JENT.has(r[0])&&r.slice(1).every(coord);
      if(h!=='execute') return false;
      let i=0; while(i<r.length){ const s=r[i]; if(s==='as'||s==='at'){ if(!jsel(r[i+1])) return false; i+=2; } else if(s==='unless'||s==='if'){ if(r[i+1]!=='block'||!r.slice(i+2,i+5).every(coord)) return false; i+=6; } else if(s==='run') return jcmd(r.slice(i+1)); else return false; } return false; };
    for(const big of [true,false]){ const v=L.farmBuild(f,{big},true), row=[]; for(let x=0;x<v.X;x++){ const c=at(v,x,0,0); if(c&&c.cmd) row.push(c); }
      assert.strictEqual(row.length,L.rodCommands(big).length,'rod java: row length');
      row.forEach(c=>{ assert.ok(jcmd(c.cmd.split(' ')),'rod java: bad command '+c.cmd); assert.ok(!/fishing_hook|r=64/.test(c.cmd),'rod java: Bedrock name in '+c.cmd); }); } }
  // how long a TNT summoned ROD_HEIGHT up takes to land, against its 4 second fuse
  const T=require('./tntsim.js'), v=L.vol(1,1,1), r=T.fire(v,L,[],{p:[5.5,1+L.ROD_HEIGHT,0.5],at:0},{});
  assert.ok(r.firstGround<T.FUSE-20,'rod: TNT still falling when it blows ('+r.firstGround+' ticks)');
  assert.ok(Math.abs(r.firstGround/20-2)<=0.5&&/lands about 2 seconds later/.test(f.how),'rod: fall time '+r.firstGround+' ticks');
  console.log('tnt rod: 23 and 11 blocks in order, every command well formed, outer ring',Math.max(...L.ROD_RINGS.outer.map(([a,b])=>Math.hypot(a,b))).toFixed(1),'blocks out, TNT lands after',(r.firstGround/20).toFixed(1),'s and blows at 4 s');
}
console.log('tnt weapon checks ok');
