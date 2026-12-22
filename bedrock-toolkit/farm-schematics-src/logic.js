/* ---------- Farm schematics: pure logic (no DOM) ----------
   A farm is a box of cells, x = east, y = up, z = south. Layer 0 is the bottom.
   Each cell is null (air) or {id, f, part, opt}. f is the way a block faces:
   n s e w u d. For observers f is the side the face looks at, for pistons the
   way the head moves, for hoppers the way items leave, for beds foot to head. */

const BLOCKS={
  solid:{n:'Solid block',hint:'Any full block that isn\'t glass: stone, cobblestone, planks, deepslate.',c:'#8C8F89',stack:64},
  glass:{n:'Glass',hint:'Lets light in so you can see the farm working.',c:'#A9D8E6',stack:64},
  slab:{n:'Bottom slab',hint:'A slab in the lower half of the block. Nothing can spawn on it.',c:'#B4B7B0',half:'b',stack:64},
  tslab:{n:'Top slab',hint:'A slab in the upper half of the block, so there\'s a gap under it.',c:'#B4B7B0',half:'t',stack:64},
  fence:{n:'Fence or wall',hint:'Too tall to jump and nothing spawns on top.',c:'#A27C4B',thin:1,stack:64},
  water:{n:'Water source',hint:'Pour a water bucket here.',c:'#3B6FE0',liquid:1,stack:1,item:'Water bucket (refill it)'},
  flow:{n:'Water flows here',hint:'Don\'t place anything here. The water spreads to this spot by itself.',c:'#9DBBF4',marker:1,liquid:1},
  lava:{n:'Lava source',hint:'Pour a lava bucket here, on top of the signs.',c:'#E2621B',liquid:1,stack:1,item:'Lava bucket'},
  sign:{n:'Sign',hint:'Holds the lava up. Mobs and items pass through it.',c:'#C99A5B',thin:1,stack:16},
  hopper:{n:'Hopper',hint:'Point it the way the arrow shows (crouch and click the next block).',c:'#4F545C',dir:1,stack:64},
  chest:{n:'Chest',hint:'The loot ends up here.',c:'#B5762A',stack:64},
  bed:{n:'Bed',hint:'Any color. The arrow points from the foot to the pillow.',c:'#C9363A',dir:1,stack:1},
  job:{n:'Workstation',hint:'Any villager job block. Fletching tables are the cheapest.',c:'#8A6440',stack:64},
  observer:{n:'Observer',hint:'The arrow shows where its face looks. The red dot (the output) is on the other side.',c:'#6B7077',dir:1,stack:64},
  piston:{n:'Piston',hint:'A normal piston, not sticky. The arrow shows where the head pushes.',c:'#B39556',dir:1,stack:64},
  dust:{n:'Redstone dust',hint:'One redstone per spot.',c:'#D3261E',thin:1,stack:64},
  rail:{n:'Rail with a hopper minecart',hint:'Place a rail, then a hopper minecart on it. It picks up items through the block above.',c:'#7E7A74',stack:64},
  sand:{n:'Sand',hint:'Sugar cane is planted on this.',c:'#E3D39A',stack:64},
  dirt:{n:'Dirt',hint:'A pumpkin or melon grows on top of this.',c:'#8A5B38',stack:64},
  farmland:{n:'Farmland',hint:'Dirt turned with a hoe.',c:'#5B3A21',stack:64,item:'Dirt (then use a hoe)'},
  cane:{n:'Sugar cane',hint:'Plant one piece of sugar cane.',c:'#86C24F',plant:1,stack:64},
  stem:{n:'Pumpkin or melon seeds',hint:'Plant the seeds on the farmland.',c:'#5F9F34',plant:1,stack:64},
  grow:{n:'Leave empty: it grows here',hint:'The plant grows into this space.',c:'#CFE6A8',marker:1},
  fruit:{n:'Leave empty: fruit grows here',hint:'A pumpkin or melon appears here.',c:'#F2B046',marker:1},
  stand:{n:'You stand here',hint:'Keep this space clear for yourself.',c:'#C7B8F2',marker:1},
  keep:{n:'Leave empty',hint:'Nothing goes here.',c:'#E7E9E4',marker:1},
  zombie:{n:'The zombie stands here',hint:'One zombie, with a name tag so it never despawns.',c:'#7DA45E',marker:1},
  grass:{n:'Grass block',hint:'The flowers grow on these. Dig them with Silk Touch, or lay dirt next to grass and wait for it to spread.',c:'#6FA845',stack:64},
  flower:{n:'Flower',hint:'One flower that is one block tall: a dandelion or poppy is easiest. Not a wither rose or torchflower, and not a tall flower.',c:'#F2C53D',plant:1,stack:64},
  dispenser:{n:'Dispenser',hint:'Facing down at the flower. Fill it with bone meal.',c:'#7B7F86',dir:1,stack:64},
  composter:{n:'Composter',hint:'Turns 7 layers of plants into 1 bone meal. Flowers add a layer 65% of the time.',c:'#8B6A3E',stack:64},
  torch:{n:'Redstone torch',hint:'On the side of the clock block. The arrow points away from that block. Place it last: the clock starts when it goes down.',c:'#E0402F',thin:1,dir:1,stack:64},
  slime:{n:'Slime block',hint:'Sticks to the blocks next to it and drags them along.',c:'#7CC75B',stack:64},
  spiston:{n:'Sticky piston',hint:'A sticky piston. The arrow shows where the head pushes.',c:'#8FB45A',dir:1,stack:64},
  start:{n:'Start block',hint:'Put any block here to start the machine, then break it.',c:'#F2B046',marker:1},
  repeater:{n:'Redstone repeater',hint:'The arrow shows where the signal goes. Set it to the longest delay (use it 3 times).',c:'#C0463A',thin:1,dir:1,stack:64},
  doorblock:{n:'Door block',hint:'Any full block a piston can move, to match your wall: stone, planks, deepslate. Not obsidian.',c:'#5E7FA3',stack:64},
  bulb:{n:'Copper bulb',hint:'Every redstone pulse switches it on or off. Wax it with honeycomb so it never rusts (rusty bulbs are dimmer but still work).',c:'#D07A3C',stack:64},
  comparator:{n:'Redstone comparator',hint:'The arrow shows where the signal goes, so its back faces the block it reads. Leave it in normal mode (front torch off).',c:'#9E3A50',thin:1,dir:1,stack:64},
  button:{n:'Button',hint:'Stone or wood, on the face of the block behind it. The arrow points out of that face.',c:'#F2C53D',thin:1,dir:1,stack:64},
  lever:{n:'Lever',hint:'On the face of the block behind it. The arrow points out of that face. Levers start in the off position.',c:'#A8834F',thin:1,dir:1,stack:64},
  stairs:{n:'Stairs',hint:'Any stairs. The arrow points the way you walk to go up.',c:'#A88A64',dir:1,stack:64},
  soulsand:{n:'Soul sand',hint:'Makes the water above it bubble upward. Soul soil doesn\'t work.',c:'#6B5444',stack:64},
  door:{n:'Door',hint:'Any wooden or iron door (an iron door needs a button, so wood is easier). It keeps the water in, open or shut.',c:'#9C6B3C',stack:64,item:'Door (one door fills both spots)'},
  debris:{n:'Ancient debris',hint:'TNT can\'t break it, so it takes the blasts at the front. Mine it in the Nether with a diamond or netherite pickaxe.',c:'#6E4B3F',stack:64},
  froglight:{n:'Ochre froglight',hint:'A froglight, as in the original design (ochre).',c:'#F2D27A',stack:64},
  sslab:{n:'Smooth stone slab',hint:'In the bottom half of the block, like the original.',c:'#C3C5C0',half:'b',stack:64},
  wall:{n:'Cobblestone wall',hint:'A cobblestone wall, as in the original design.',c:'#8E8F8A',thin:1,stack:64},
  glazed:{n:'Glazed terracotta',hint:'Any color. Slime and honey don\'t stick to it, so it can sit right next to the moving slime. It carries redstone power like any solid block.',c:'#3E8C9E',stack:64},
  honey:{n:'Honey block',hint:'Sticks to the blocks next to it and drags them along, like slime. Honey and slime don\'t stick to each other.',c:'#E8A33A',stack:64},
  obsidian:{n:'Obsidian',hint:'Pistons can\'t move it, so it holds the machine still while you build. Break it to start.',c:'#2E2440',stack:64},
  trapdoor:{n:'Trapdoor',hint:'Closed, in the bottom half of the block (the original uses mangrove). Open and close it to start the machine.',c:'#9A4E3C',thin:1,stack:64},
  crafter:{n:'Crafter',hint:'The arrow shows the side it drops the crafted items out of. Place it facing that way (look that way as you place it).',c:'#8D6E4C',dir:1,stack:64},
  tnt:{n:'TNT',hint:'One TNT block, placed by hand.',c:'#D2453B',stack:64},
  cmdr:{n:'Repeating command block',hint:'Runs its command every game tick while it is switched on. Tap it to type the command.',c:'#7C5BB5',dir:1,stack:64},
  cmdc:{n:'Chain command block',hint:'Runs right after the block whose arrow points into it, in the same tick. Tap it to type the command.',c:'#4F9E78',dir:1,stack:64}
};
const DIRS={n:[0,0,-1],s:[0,0,1],e:[1,0,0],w:[-1,0,0],u:[0,1,0],d:[0,-1,0]};
const DIR_NAME={n:'north',s:'south',e:'east',w:'west',u:'up',d:'down'};
const OPP={n:'s',s:'n',e:'w',w:'e',u:'d',d:'u'};

function vol(X,Y,Z){ return {X,Y,Z,c:new Array(X*Y*Z).fill(null),names:[]}; }
function inb(v,x,y,z){ return x>=0&&y>=0&&z>=0&&x<v.X&&y<v.Y&&z<v.Z; }
function at(v,x,y,z){ return inb(v,x,y,z)?v.c[(y*v.Z+z)*v.X+x]:undefined; }
function put(v,x,y,z,id,f,extra){
  if(!inb(v,x,y,z)) throw new Error('outside the farm: '+[x,y,z]+' '+id);
  if(id&&!BLOCKS[id]) throw new Error('unknown block '+id);
  v.c[(y*v.Z+z)*v.X+x]=id?Object.assign({id},f?{f}:{},extra||{}):null;
}
function box(v,x0,y0,z0,x1,y1,z1,id,f,extra){ for(let y=y0;y<=y1;y++) for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++) put(v,x,y,z,id,f,extra); }
function ring(v,x0,z0,x1,z1,y,id){ for(let x=x0;x<=x1;x++){ put(v,x,y,z0,id); put(v,x,y,z1,id); } for(let z=z0+1;z<z1;z++){ put(v,x0,y,z,id); put(v,x1,y,z,id); } }
const isAir=c=>!c||BLOCKS[c.id].marker;
const isFull=c=>!!c&&!BLOCKS[c.id].marker&&!BLOCKS[c.id].liquid&&!BLOCKS[c.id].thin&&!BLOCKS[c.id].half&&!BLOCKS[c.id].plant&&!['bed','rail','hopper','chest'].includes(c.id);
function step(p,f){ const d=DIRS[f]; return [p[0]+d[0],p[1]+d[1],p[2]+d[2]]; }

/* ---------- The farms ---------- */

/* Iron farm: 20 villagers sleep on beds in a pod over the middle of an 18 by 18 water platform.
   Bedrock spawns golems within 8 blocks sideways and 6 up or down of a villager's bed pillow,
   on the highest block of a random column. Water carries them to a 2 by 2 hole in the middle;
   they drop into a shaft, stand on hoppers and burn in lava held up by signs at head height. */
function buildIron(){
  const v=vol(20,14,20), K=0, P=5, B=10;
  // Kill shaft under the hole (cells 9..10, 9..10)
  for(let y=K;y<P;y++) ring(v,8,8,11,11,y,'solid');
  for(const y of [K+1]) ring(v,8,8,11,11,y,'glass');
  put(v,9,K,9,'hopper','e'); put(v,10,K,9,'hopper','s'); put(v,9,K,10,'hopper','e'); put(v,10,K,10,'hopper','e');
  put(v,11,K,10,'hopper','e'); put(v,12,K,10,'chest');
  put(v,13,K,10,'stand'); put(v,12,K+1,10,'keep');
  put(v,9,K+2,9,'sign','s'); put(v,10,K+2,9,'sign','s'); put(v,9,K+2,10,'sign','n'); put(v,10,K+2,10,'sign','n');
  box(v,9,K+3,9,10,K+3,10,'lava');
  // Platform with a 2 by 2 hole, rim and fences
  box(v,0,P,0,19,P,19,'solid'); box(v,9,P,9,10,P,10,null);
  ring(v,0,0,19,19,P+1,'solid'); ring(v,0,0,19,19,P+2,'fence');
  ring(v,1,1,18,18,P+1,'water');
  // Villager pod: floor, beds, workstations, roof of bottom slabs
  box(v,7,B-1,5,13,B-1,14,'solid');
  ring(v,7,5,13,14,B,'solid'); ring(v,7,5,13,14,B+2,'solid'); ring(v,7,5,13,14,B+1,'solid');
  const rows=[[6,7,'s'],[8,9,'s'],[11,10,'n'],[13,12,'n']]; // [foot z, pillow z, facing]
  for(let x=8;x<=12;x++) for(const [fz,hz,f] of rows){ put(v,x,B,fz,'bed',f,{part:'foot'}); put(v,x,B,hz,'bed',f,{part:'head'}); }
  for(let z=6;z<=13;z++){ put(v,7,B+1,z,'job'); put(v,13,B+1,z,'job'); }
  for(const x of [9,11]){ put(v,x,B+1,5,'job'); put(v,x,B+1,14,'job'); }
  box(v,7,B+3,5,13,B+3,14,'slab');
  v.names=['Hoppers and chest','Glass ring','Signs','Lava','Shaft','Platform','Water and rim','Fences','Golem headroom','Pod floor','Beds','Workstations','Pod walls','Pod roof'];
  return v;
}

/* Iron farm, Java version. Java villagers don't use Bedrock's village rule: 3 or more scared villagers
   that slept in the last 20 minutes summon a golem every 5 seconds or so, unless one of them saw a
   golem in the last 30 seconds. So 3 villagers on beds in a glass pod look through a 1-high slot at
   a zombie in a cell 3 blocks away. Golems spawn within 8 blocks sideways and 6 up or down of a
   villager, never on glass, so the only place they fit is the water platform from the Bedrock farm. */
function buildIronJava(){
  const v=vol(20,15,20), K=0, P=5, B=10;
  for(let y=K;y<P;y++) ring(v,8,8,11,11,y,'solid');
  ring(v,8,8,11,11,K+1,'glass');
  put(v,9,K,9,'hopper','e'); put(v,10,K,9,'hopper','s'); put(v,9,K,10,'hopper','e'); put(v,10,K,10,'hopper','e');
  put(v,11,K,10,'hopper','e'); put(v,12,K,10,'chest');
  put(v,13,K,10,'stand'); put(v,12,K+1,10,'keep');
  put(v,9,K+2,9,'sign','s'); put(v,10,K+2,9,'sign','s'); put(v,9,K+2,10,'sign','n'); put(v,10,K+2,10,'sign','n');
  box(v,9,K+3,9,10,K+3,10,'lava');
  box(v,0,P,0,19,P,19,'solid'); box(v,9,P,9,10,P,10,null);
  ring(v,0,0,19,19,P+1,'solid'); ring(v,0,0,19,19,P+2,'fence');
  ring(v,1,1,18,18,P+1,'water');
  // glass pod and zombie cell: floor, walls, roof
  box(v,8,B-1,8,12,B-1,14,'glass');
  box(v,8,B,8,12,B+2,14,'glass');
  box(v,8,B+3,8,12,B+3,14,'glass');
  for(let x=9;x<=11;x++){ put(v,x,B,9,'bed','s',{part:'foot'}); put(v,x,B,10,'bed','s',{part:'head'}); put(v,x,B+1,9,'keep'); put(v,x,B+1,10,'keep'); put(v,x,B+2,9,'keep'); put(v,x,B+2,10,'keep'); }
  for(let x=9;x<=11;x++){ put(v,x,B+2,11,'keep'); put(v,x,B+2,12,'keep'); } // the slot: open air from the villagers' eyes to the zombie's
  put(v,10,B+1,13,'zombie'); put(v,10,B+2,13,'keep'); // the zombie stands on the glass, a block higher than the villagers
  put(v,10,B+3,13,'solid'); put(v,10,B+4,13,'glass'); // stone keeps the sun off it; glass on top so no golem can spawn there
  v.names=['Hoppers and chest','Glass ring','Signs','Lava','Shaft','Platform','Water and rim','Fences','Golem headroom','Pod floor','Beds','Zombie','The slot','Roof','Over the zombie'];
  return v;
}

/* Mob and XP farm: a dark room with four water channels that end at a 2 by 2 hole.
   Mobs fall 22 blocks (or 29) onto hoppers. */
function buildMob(opts){
  const drop=opts&&opts.autokill?29:22;
  const K=1, S=K+drop, v=vol(20,S+5,20);
  // Player floor and kill chamber
  box(v,8,K-1,8,13,K-1,13,'solid');
  ring(v,8,8,11,11,K,'solid');
  put(v,9,K,9,'hopper','e'); put(v,10,K,9,'hopper','s'); put(v,9,K,10,'hopper','e'); put(v,10,K,10,'hopper','e');
  put(v,11,K,10,'hopper','e'); put(v,12,K,10,'chest');
  for(const [x,z] of [[9,12],[10,12],[11,12],[12,12],[12,11],[13,11],[13,12],[13,10]]) put(v,x,K,z,'stand');
  ring(v,8,8,11,11,K+1,'solid'); put(v,9,K+1,11,'tslab'); put(v,10,K+1,11,'tslab');
  ring(v,8,8,11,11,K+2,'solid'); put(v,9,K+2,11,'glass'); put(v,10,K+2,11,'glass');
  for(let y=K+3;y<S;y++) ring(v,8,8,11,11,y,'solid');
  // Room: floor with the hole, raised quadrants, channels, walls, ceiling
  box(v,0,S,0,19,S,19,'solid'); box(v,9,S,9,10,S,10,null);
  box(v,1,S+1,1,18,S+1,18,'solid');
  box(v,9,S+1,1,10,S+1,18,null); box(v,1,S+1,9,18,S+1,10,null);
  for(const [x,z] of [[9,1],[10,1],[9,18],[10,18],[1,9],[1,10],[18,9],[18,10]]) put(v,x,S+1,z,'water');
  for(let y=S+1;y<=S+3;y++) ring(v,0,0,19,19,y,'solid');
  box(v,0,S+4,0,19,S+4,19,'solid');
  const names=['Floor you stand on','Hoppers and chest','Slab gap','Glass'];
  for(let y=K+3;y<S;y++) names.push('Drop shaft');
  names.push('Room floor','Channels and spawning floor','Mob space','Mob space','Ceiling');
  v.names=names; v.drop=drop;
  return v;
}

/* Pumpkin and melon farm: observers watch the stems and power a line of dust that fires
   pistons down onto the fruit. Hopper minecarts under the dirt pick the drops up. */
function buildPumpkin(){
  const v=vol(12,6,5);
  for(let x=2;x<=9;x++){
    put(v,x,0,3,'hopper','e');
    put(v,x,1,2,'solid'); put(v,x,1,3,'rail');
    put(v,x,2,1,x===5?'water':'solid'); put(v,x,2,2,'farmland'); put(v,x,2,3,'dirt');
    put(v,x,3,1,'glass'); put(v,x,3,2,'stem'); put(v,x,3,3,'fruit'); put(v,x,3,4,'glass');
    put(v,x,4,1,'glass'); put(v,x,4,2,'observer','d'); put(v,x,4,3,'piston','d'); put(v,x,4,4,'glass');
    put(v,x,5,2,'dust'); put(v,x,5,3,'dust');
  }
  put(v,5,2,0,'solid'); put(v,5,1,1,'solid');
  for(const x of [1,10]) for(const z of [2,3]) for(const y of [3,4]) put(v,x,y,z,'glass');
  put(v,10,0,3,'chest'); put(v,10,1,3,'keep'); put(v,11,0,3,'stand'); put(v,11,1,3,'stand');
  v.names=['Hoppers and chest','Hopper minecarts','Soil and water','Stems','Observers and pistons','Redstone'];
  return v;
}

/* Sugar cane farm: two rows of cane face a shared water stream. When a cane grows its third
   block, the observer above the piston fires, dust on the block behind powers the piston,
   which breaks the second block and pushes it into the stream. */
function buildCane(opts){
  const carts=!!(opts&&opts.carts), v=vol(11,6,7);
  for(let x=2;x<=8;x++){
    for(const [cz,mz,dz,f] of [[2,1,0,'s'],[4,5,6,'n']]){
      put(v,x,2,cz,'sand'); put(v,x,3,cz,'cane'); put(v,x,4,cz,'grow'); put(v,x,5,cz,'grow');
      put(v,x,1,mz,'solid'); put(v,x,2,mz,'solid'); put(v,x,3,mz,'solid'); put(v,x,4,mz,'piston',f); put(v,x,5,mz,'observer',f);
      put(v,x,4,dz,'solid'); put(v,x,5,dz,'dust');
      if(carts){ put(v,x,1,cz,'rail'); put(v,x,0,cz,'hopper','e'); } else put(v,x,1,cz,'solid');
    }
    put(v,x,1,3,x===8?'hopper':'solid',x===8?'d':null);
  }
  put(v,8,0,3,'hopper','e');
  put(v,1,2,3,'water'); put(v,1,1,3,'solid'); put(v,1,2,2,'solid'); put(v,1,2,4,'solid'); put(v,0,2,3,'solid'); put(v,9,2,3,'solid');
  put(v,9,0,3,'chest'); if(carts){ put(v,9,0,2,'chest'); put(v,9,0,4,'chest'); }
  for(const z of [2,3,4]) put(v,9,1,z,'keep');
  put(v,10,0,3,'stand'); put(v,10,1,3,'stand');
  v.names=['Hoppers and chests',carts?'Hopper minecarts':'Floor','Sand and water','Sugar cane','Pistons','Observers and redstone'];
  return v;
}

/* Bone meal farm (Bedrock only): bone meal on a one-block flower makes copies of it grow on the
   grass around it. A 7 by 7 field has one flower in the middle and a dispenser above it. Four
   water sources sit in gaps in the wall, each 8 steps from the middle, so the water covers the
   whole field but never reaches the middle flower. Pistons above the gaps open and close them
   on a clock: closed, the field dries and the dispenser fires; open, the water breaks the new
   flowers and carries them to the middle, where a hopper minecart under the grass block takes
   them down to a composter. Layers: hoppers and composter under the field, field at 4, plants
   and water at 5, pistons and dispenser at 6, redstone at 7. */
function buildBone(){
  const v=vol(14,8,15), cx=6, cz=8, G=4, P=5;
  const p=(dx,y,dz,id,f,extra)=>put(v,cx+dx,y,cz+dz,id,f,extra);
  const cheb=(a,b)=>Math.max(Math.abs(a),Math.abs(b));
  const gates=[[3,4],[-3,-4],[4,-3],[-4,3]], srcs=[[3,5],[-3,-5],[5,-3],[-5,3]], backs=[[3,6],[-3,-6],[6,-3],[-6,3]];
  // Under the middle: hopper minecart, hopper, composter, hopper, chest
  p(0,0,0,'hopper','e'); p(1,0,0,'chest'); p(1,1,0,'keep'); p(2,0,0,'stand'); p(2,1,0,'stand');
  p(0,1,0,'composter'); p(0,2,0,'hopper','d'); p(0,3,0,'rail');
  // Field, ring floor, walls with four water gaps
  for(let dx=-5;dx<=5;dx++) for(let dz=-5;dz<=5;dz++){ const c=cheb(dx,dz);
    if(c<=3) p(dx,G,dz,'grass'); else p(dx,G,dz,'solid');
    if(c===5&&!srcs.some(s=>s[0]===dx&&s[1]===dz)) p(dx,P,dz,'solid');
    if(c===4&&!gates.some(g=>g[0]===dx&&g[1]===dz)) p(dx,P+1,dz,'solid'); }
  for(const [dx,dz] of srcs) p(dx,P,dz,'water');
  for(const [dx,dz] of backs){ p(dx,G,dz,'solid'); p(dx,P,dz,'solid'); }
  p(0,P,0,'flower');
  for(const [dx,dz] of gates) p(dx,P+1,dz,'piston','d');
  p(0,P+1,0,'dispenser','d');
  // Redstone on the ring: in at the north-west water gap, round the west and south sides, up the east side
  const ringDust=[[-3,-5],[-3,-4],[-4,-4],[-4,-3],[-4,-2],[-4,0],[-4,1],[-4,2],[-4,3],[-4,4],[-3,4],[-2,4],[-1,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[4,-1],[4,-2],[4,-3]];
  for(const [dx,dz] of ringDust) p(dx,P+2,dz,'dust');
  p(-4,P+2,-1,'repeater','s'); p(0,P+2,4,'repeater','e');
  p(-3,P+1,-5,'solid');
  // Line from the clock to the dispenser
  for(let dz=-6;dz<=0;dz++){ p(0,P+2,dz,'dust'); if(dz<0&&cheb(0,dz)!==4) p(0,P+1,dz,'solid'); }
  // Clock: a torch on block B, and 15 repeaters that lead from the torch back into B
  p(0,P+2,-7,'solid'); p(-1,P+2,-7,'torch','w');
  for(const [dx,dz] of [[-2,-7],[-3,-7],[-3,-6],[-3,-8],[7,-8],[7,-7]]) p(dx,P+2,dz,'dust');
  for(let dx=-2;dx<=6;dx++) p(dx,P+2,-8,'repeater','e');
  for(let dx=1;dx<=6;dx++) p(dx,P+2,-7,'repeater','w');
  for(let dx=-3;dx<=7;dx++) for(let dz=-8;dz<=-6;dz++){ const c=at(v,cx+dx,P+2,cz+dz); if(c&&c.id!=='solid'&&c.id!=='torch') p(dx,P+1,dz,'solid'); }
  v.names=['Hopper and chest','Composter','Hopper into the composter','Hopper minecart','Grass field and floor','Flower, water and walls','Pistons, dispenser and supports','Redstone and clock'];
  v.center=[cx,P,cz]; v.gates=gates.map(([dx,dz])=>[cx+dx,P,cz+dz]);
  return v;
}

/* Fishing hut: you stand on a hopper and fish into a 1 by 1 water hole right in front of you.
   Bedrock's loot files have no open-water check, so one water block rolls the same treasure as the
   ocean. The hole is open to the sky (under a roof fish take about twice as long). Glass, a door and
   a slab roof keep mobs out. Catches that don't fit in your inventory drop onto the hopper and go
   to the double chest behind the back wall, which opens from outside. */
function buildFish(){
  const v=vol(3,4,5), o=(x,y,z,id,f,e)=>put(v,x,y,z,id,f,e);
  for(const [x,z] of [[1,0],[0,1],[2,1],[0,2],[2,2]]) o(x,0,z,'solid');
  o(1,0,1,'water'); o(1,0,2,'hopper','s'); o(1,0,3,'hopper','s'); o(1,0,4,'chest'); o(2,0,4,'chest');
  for(const y of [1,2]){
    for(const [x,z] of [[1,0],[0,1],[2,1],[0,2],[1,3]]) o(x,y,z,'glass');
    o(1,y,1,'keep'); // open over the water
    o(1,y,2,y===1?'stand':'keep');
    o(2,y,2,'door','e',{part:y===1?'foot':'head'});
  }
  o(1,1,4,'keep'); o(2,1,4,'keep'); // air on top of the chest so it opens
  for(const [x,z] of [[1,0],[0,1],[2,1],[0,2],[1,2],[2,2],[1,3]]) o(x,3,z,'slab');
  o(1,3,1,'keep');
  v.names=['Floor, hole, hoppers and chest','Walls, door and your spot','Walls and top of the door','Roof, open over the water'];
  return v;
}
/* Fishing hut, Java version. Java only lets treasure come up in open water: every layer of the 5 by 5
   around the bobber, from 1 below it to 2 above, must be all still water or all air, water at the
   bottom. A 7 by 7 pool 2 deep gives a 3 by 3 target in the middle. You fish through a 1 by 1 window. */
function buildFishJava(){
  const v=vol(9,5,12), o=(x,y,z,id,f,e)=>put(v,x,y,z,id,f,e);
  for(let x=0;x<=8;x++) for(let z=0;z<=8;z++) for(const y of [0,1]) o(x,y,z,x>=1&&x<=7&&z>=1&&z<=7?'water':'solid');
  for(const [x,z] of [[3,9],[5,9],[3,10],[5,10]]) o(x,1,z,'solid');
  o(4,1,9,'hopper','s'); o(4,1,10,'hopper','s'); o(4,1,11,'chest'); o(5,1,11,'chest');
  for(const y of [2,3]){
    o(3,y,9,'glass'); o(4,y,10,'glass'); o(3,y,8,'glass'); o(5,y,8,'glass');
    o(4,y,9,y===2?'stand':'keep');
    o(5,y,9,'door','e',{part:y===2?'foot':'head'});
  }
  o(4,2,8,'glass'); o(4,3,8,'keep'); // the window you cast through, at head height
  o(4,2,11,'keep'); o(5,2,11,'keep');
  for(let x=3;x<=5;x++) for(let z=8;z<=10;z++) o(x,4,z,'slab');
  v.names=['Bottom of the pool','Top of the pool, floor, hoppers and chest','Walls, door and your spot','Walls and the window','Roof'];
  return v;
}
/* Java's fishing loot: fish 85 (-1 a level of Luck of the Sea), junk 10 (-2), treasure 5 (+2), and the
   book is 1 of the 6 treasures. Only in open water; anywhere else treasure turns into junk. */
const FISH_LOOT_JAVA={junk:[10,-2],treasure:[5,2],fish:[85,-1],book:1,treasureTotal:6};
function bookChanceJava(luck){
  const L=FISH_LOOT_JAVA, w=k=>Math.max(0,L[k][0]+L[k][1]*luck), t=w('treasure');
  return t/(w('junk')+t+w('fish'))*L.book/L.treasureTotal;
}
/* Is the bobber in open water? Java's check: layers from 1 below to 2 above the bobber's block, each
   a 5 by 5 that is all water or all air, starting with water and never water above air. */
function openWater(v,x,y,z){
  let prev=null;
  for(let dy=-1;dy<=2;dy++){
    let kind=null;
    for(let dx=-2;dx<=2;dx++) for(let dz=-2;dz<=2;dz++){ const c=at(v,x+dx,y+dy,z+dz), k=c&&c.id==='water'?'water':(!c||BLOCKS[c.id].marker)&&c?.id!=='stand'?'air':'bad'; if(kind===null) kind=k; else if(kind!==k) kind='bad'; }
    if(kind==='bad'||(prev===null&&kind!=='water')||(prev==='air'&&kind==='water')) return false;
    prev=kind;
  }
  return true;
}
/* Bedrock's own fishing loot (Mojang's bedrock-samples 1.26.50: gameplay/fishing.json and fishing/treasure.json):
   [weight, quality] per group, and each level of Luck of the Sea adds the quality once. The enchanted
   book has weight 6 of the treasure table's 31. There is no open-water condition, unlike Java. */
const FISH_LOOT={junk:[10,-2],treasure:[5,2],fish:[85,-1],book:6,treasureTotal:31};
function bookChance(luck){
  const w=k=>Math.max(0,FISH_LOOT[k][0]+FISH_LOOT[k][1]*luck), t=w('treasure');
  return t/(w('junk')+t+w('fish'))*FISH_LOOT.book/FISH_LOOT.treasureTotal;
}

/* Flying machine: two halves that take turns moving each other east. The back half's piston
   pushes the front half; the front observer is moved, fires the sticky piston, which reaches back
   and pulls the back half; the back observer is moved and fires the piston again. */
function buildFly(){
  const v=vol(9,2,1);
  put(v,0,0,0,'start');
  put(v,1,0,0,'observer','w'); put(v,2,0,0,'piston','e'); put(v,3,0,0,'slime'); put(v,4,0,0,'slime');
  put(v,1,1,0,'slime'); put(v,2,1,0,'slime'); put(v,3,1,0,'spiston','w'); put(v,4,1,0,'observer','e');
  for(let x=5;x<9;x++) for(let y=0;y<2;y++) put(v,x,y,0,'keep');
  v.names=['Bottom row','Top row'];
  return v;
}

/* TNT tunnel bore: akimitsu64's "Aki's Nether tunnel bore" (Structura Lab, July 2024), copied block
   for block from the creator's structure file. Each entry is [x, y, z, block, facing] as saved there
   (that file digs north); buildBore turns it a quarter turn so it digs east. In the file, pistons
   use facing 3 = north and sticky pistons 2 = south (Bedrock numbers piston facings the other way
   round from dispensers); the creator's screenshot shows the piston faces pointing at the front. */
const AKI_BORE=[[1,1,19,'slime'],[1,1,20,'observer','w'],[2,1,18,'observer','w'],[2,1,19,'slime'],[2,1,21,'piston','n'],[2,1,23,'piston','n'],[2,2,18,'observer','w'],
  [3,0,7,'debris'],[3,0,8,'froglight'],[3,0,9,'froglight'],[3,0,10,'wall'],[3,0,11,'sslab'],[3,0,12,'sslab'],[3,0,13,'sslab'],[3,0,15,'piston','n'],[3,0,16,'observer','s'],
  [3,1,16,'slime'],[3,1,17,'dispenser','u'],[3,1,18,'sslab'],[3,1,22,'observer','n'],[3,1,23,'slime'],[3,1,24,'spiston','s'],[3,1,25,'slime'],
  [3,2,18,'slime'],[3,2,20,'piston','n'],[3,2,21,'froglight'],[3,2,22,'obsidian'],[3,2,23,'piston','n'],[3,2,25,'slime'],
  [4,1,22,'sslab'],[4,1,23,'froglight'],[4,1,24,'slime'],[4,1,25,'piston','n'],[4,2,18,'spiston','s'],[4,2,19,'observer','e'],[4,2,23,'trapdoor'],[4,2,24,'observer','n'],[4,2,25,'froglight']];
function buildBore(){
  const v=vol(19,3,4), turn={n:'e',e:'s',s:'w',w:'n',u:'u',d:'d'};
  for(const [x,y,z,id,f] of AKI_BORE) put(v,25-z,y,x-1,id,f?turn[f]:null);
  v.names=['Bottom layer','Middle layer','Top layer'];
  return v;
}

/* TNT railgun: a Bedrock water cannon that fires one TNT in a straight line. Dispensers on both sides
   of a water channel fire lit TNT (the charges) into it; water carries them to the front cell, under
   glass so none can hop out. The shot is a TNT block on a bottom slab just ahead of the front cell,
   held straight by a solid block and a glass block either side. The repeaters along the north edge
   light the shot after the charges, so it is primed and resting on the slab when they blow. Their
   blast is in water, so it breaks nothing, but it still throws the shot. Checked with tntsim.js. */
function buildRailgun(o){
  const cells=o.long?5:3, B=o.long?1:3, F=B+cells+1, v=vol(F+3,4,4), p=(x,y,z,id,f,e)=>put(v,x,y,z,id,f,e); // the short one is as long, so its shot gets the same 8 repeaters
  for(let x=0;x<=F+1;x++) for(let z=0;z<4;z++) p(x,0,z,'solid');
  // barrel: back dispenser, side dispensers, water flowing to the front cell, the slab the shot sits on
  p(B,1,2,'dispenser','e');
  for(let x=B+1;x<F;x++){ p(x,1,1,'dispenser','s'); p(x,1,3,'dispenser','n'); p(x,1,2,x===B+1?'water':null); p(x,2,2,'glass'); }
  for(const z of [1,3]) p(B,1,z,'solid');
  p(F,1,1,'slab'); p(F,1,3,'slab'); p(F,2,2,'glass'); p(F+1,1,2,'slab'); p(F+1,2,2,'tnt'); p(F+1,2,3,'glass'); p(F+2,2,2,'keep');
  // the charges' wire: dust on every dispenser and round the back, fed by the button on the back pillar
  p(0,1,2,'solid'); p(0,2,2,'solid'); p(0,3,2,'button','u');
  for(let x=1;x<B;x++){ p(x,1,2,'solid'); p(x,2,2,'dust'); }
  p(B,2,2,'dust'); for(let x=B;x<F;x++){ p(x,2,1,'dust'); p(x,2,3,'dust'); }
  // the shot's wire: a repeater out of the pillar, then one per block along the north edge, all at 4 ticks
  for(let x=0;x<=F+1;x++) p(x,1,0,'solid'); p(0,1,1,'solid');
  p(0,2,1,'repeater','n',{delay:4}); p(0,2,0,'dust'); for(let x=1;x<=F;x++) p(x,2,0,'repeater','e',{delay:4});
  p(F+1,2,0,'dust'); p(F+1,2,1,'solid'); p(F+1,3,1,'dust'); // climbs onto the block beside the shot and powers it
  v.names=['Floor','Barrel: dispensers, water and the slab','Wiring, glass and the repeaters','Button and the last dust'];
  v.cannon={front:[F,1,2],shot:[F+1,2,2],button:[0,3,2]};
  return v;
}

/* TNT fishing rod (the "orbital strike" rod): command blocks in a row. The repeating block tags a
   fishing bobber once it has landed on a block or in water, if a player with the nuke tag is within
   64 blocks; each chain block summons one lit TNT 20 blocks above that bobber; the last one marks it
   done so each cast strikes once. Every block points east into the next. */
const ROD_HEIGHT=20;
const ROD_RINGS={small:[[0,0],[4,0],[3,3],[0,4],[-3,3],[-4,0],[-3,-3],[0,-4],[3,-3]],
  outer:[[8,0],[7,4],[4,7],[0,8],[-4,7],[-7,4],[-8,0],[-7,-4],[-4,-7],[0,-8],[4,-7],[7,-4]]};
function rodCommands(big,java){ // Java calls the bobber fishing_bobber and the range distance=..64
  const spots=ROD_RINGS.small.concat(big?ROD_RINGS.outer:[]), c=n=>n?'~'+n:'~', hook=java?'fishing_bobber':'fishing_hook', near=java?'distance=..64':'r=64';
  return [{type:'cmdr',cmd:'execute as @a[tag=nuke] at @s as @e[type='+hook+','+near+',tag=!boom] at @s unless block ~ ~-0.3 ~ air run tag @s add boom'},
    ...spots.map(([dx,dz])=>({type:'cmdc',cmd:'execute at @e[type='+hook+',tag=boom,tag=!done] run summon tnt '+c(dx)+' ~'+ROD_HEIGHT+' '+c(dz),spot:[dx,dz]})),
    {type:'cmdc',cmd:'tag @e[type='+hook+',tag=boom] add done'}];
}
function buildTntRod(o){
  const list=rodCommands(o.big,o.java), v=vol(list.length+1,2,1);
  list.forEach((c,i)=>put(v,i,0,0,c.type,'e',{cmd:c.cmd,n:i+1,mode:c.type==='cmdr'?'Repeat, Unconditional, Needs Redstone':'Chain, Unconditional, Always Active'}));
  put(v,0,1,0,'lever','u'); put(v,list.length,0,0,'keep');
  v.names=['The command blocks','The lever'];
  return v;
}

/* ---------- Water ----------
   Spreads like Bedrock water on flat ground: a source reaches 7 blocks. Flowing water only
   heads for the nearest drop within 4 blocks if there is one. Returns strength per cell
   (8 = source, 1 = weakest) and the cells where water would fall. */
/* ---------- Redstone builds ----------
   Checked with rssim.js, a small Bedrock redstone model (see t.js). Local coordinates in each
   builder are offset into the box; the comments say what each part does. */
/* 2 by 2 piston door that one button press opens and the next closes. A copper bulb remembers
   the state; comparators read it. Lit bulb: the torches behind the pistons go out, the sticky
   pistons pull the door blocks into the wall. The wall is 3 thick and everything hides inside it. */
function buildDoor2(){
  const v=vol(20,6,5), o=(x,y,z,id,f,e)=>put(v,x+6,y+2,z,id,f,e);
  for(let x=-6;x<=13;x++){
    for(let z=0;z<5;z++) o(x,0,z,'solid');
    for(let y=1;y<=3;y++) for(const z of [1,3]) if(!(x>=4&&x<=5&&y<=2)) o(x,y,z,'solid');
    o(x,3,2,'solid');
  }
  for(const y of [1,2]){ o(-6,y,2,'solid'); o(13,y,2,'solid'); }
  // left side, as built (door open)
  o(-5,1,2,'keep'); o(-4,1,2,'dust'); o(-3,1,2,'comparator','w'); o(-2,1,2,'bulb'); o(-1,1,2,'comparator','e'); o(0,1,2,'solid'); o(1,1,2,'torch','e');
  o(-5,2,2,'solid'); o(-4,2,2,'solid'); o(-3,2,2,'solid'); o(-2,2,2,'dust'); o(-1,2,2,'solid'); o(0,2,2,'solid'); o(1,2,2,'solid');
  for(const y of [1,2]){ o(2,y,2,'spiston','e'); o(3,y,2,'doorblock'); o(6,y,2,'doorblock'); o(7,y,2,'spiston','w'); for(const x of [4,5]) for(const z of [1,2,3]) o(x,y,z,'keep'); }
  // right side
  o(8,1,2,'torch','w'); o(9,1,2,'solid'); o(10,1,2,'dust'); o(11,1,2,'dust'); o(12,1,2,'keep');
  for(let x=8;x<=12;x++) o(x,2,2,'solid');
  // buttons on both faces of the wall
  o(-2,2,0,'button','n'); o(-2,2,4,'button','s');
  // wire under the floor from the left comparator to the right torch block
  o(-5,0,2,'dust'); o(-5,0,1,'keep'); o(12,0,2,'dust'); o(12,0,1,'keep');
  o(-5,-1,2,'solid'); o(12,-1,2,'solid');
  for(let x=-5;x<=12;x++){ o(x,-1,1,x===0||x===8?'repeater':'dust',x===0||x===8?'e':undefined); o(x,-2,1,'solid'); }
  v.names=['Wire supports','Wire under the floor','Floor','Bottom of the door','Top of the door','Top of the wall'];
  return v;
}


/* Code-lock door: 4 levers on the outside. Behind each lever is either a torch (that lever must be
   on) or dust (it must be off). Any wrong lever powers the line that holds the door shut. Inside,
   a button feeds a subtract-mode comparator that cancels the line so you can get out. */
const LOCK_CODE=[1,0,1,1];
function buildLock(){
  const v=vol(12,4,6), o=(x,y,z,id,f,e)=>put(v,x+1,y,z,id,f,e);
  for(let x=-1;x<=10;x++){ for(let z=0;z<6;z++) o(x,0,z,'solid'); for(let y=1;y<=3;y++) for(let z=1;z<=4;z++) o(x,y,z,'solid'); }
  LOCK_CODE.forEach((on,i)=>{ o(i,2,0,'lever','n'); o(i,2,2,on?'torch':'dust',on?'s':undefined); o(i,2,3,'dust'); });
  o(4,2,3,'dust'); o(5,2,3,'comparator','e',{mode:'s'}); o(6,2,3,'dust');
  for(const y of [1,2]){ o(7,y,3,'spiston','e'); o(8,y,3,'doorblock'); for(let z=1;z<=4;z++) o(9,y,z,'keep'); }
  o(5,2,4,'repeater','n'); o(5,1,5,'solid'); o(5,2,5,'button','u',{wood:true});
  v.names=['Floor','Bottom of the door','Levers and wiring','Top of the wall'];
  return v;
}

/* Hidden staircase: three floor blocks slide under a bench along the wall and open a stairwell.
   A copper bulb keeps the state: a button on the bench opens or closes it from the room, and a
   button on the stairwell wall works from below. */
function buildHatch(o0){
  const java=!!(o0&&o0.java), v=vol(11,7,5), o=(x,y,z,id,f,e)=>put(v,x+3,y+5,z+1,id,f,e);
  for(let x=-3;x<=7;x++) for(let z=-1;z<=3;z++) o(x,0,z,'solid');
  for(let x=-3;x<=4;x++) for(let z=-1;z<=1;z++) o(x,1,z,'solid');
  o(0,1,2,'button','s');
  // Bedrock: the dust row behind the pistons bends into them. Java dust doesn't, so there the row
  // runs along the back of the bench instead and powers the blocks behind the pistons.
  for(let x=-2;x<=3;x++){ if(java) o(x,1,-1,'dust'); else o(x,0,-1,'dust'); o(x,-1,-1,'solid'); }
  o(-2,0,0,'torch','n'); o(-2,0,1,'solid'); o(-1,0,1,'comparator','w'); o(-1,-1,1,'solid'); o(0,0,1,'bulb'); o(0,0,0,'keep');
  for(const x of [1,2,3]){ o(x,0,0,'spiston','s'); o(x,0,1,'doorblock'); o(x,0,2,'keep'); }
  o(1,-1,0,'keep'); o(2,-1,0,'keep');
  o(0,-1,1,'solid'); o(1,-1,1,'dust'); o(2,-1,1,'dust'); o(1,-2,1,'solid'); o(2,-2,1,'solid'); o(3,-1,1,'solid'); o(3,-1,2,'button','s');
  for(let k=1;k<=4;k++){ o(k,-k,2,'stairs','w'); for(let y=-k+1;y<=-k+3;y++) if(y<0&&!(k===3&&y===-1)) o(k,y,2,'keep'); }
  for(const x of [5,6,7]){ o(x,-5,2,'solid'); for(let y=-4;y<=(x===5?-2:-3);y++) o(x,y,2,'keep'); }
  v.names=['Bottom landing','Stairs','Stairs','Stairs','Stairs and the lower button','Floor, hatch and pistons','Bench over the pistons'];
  return v;
}

/* Jeb door, Bedrock version: the classic flush door with 12 sticky pistons (6 for the 1-wide half door).
   Back pistons sit right behind the door blocks and hold them flush with the outside face. Opening,
   they pull the door blocks in 1, then the side pistons pull the door blocks and the back pistons
   sideways into the wall. Java's version powers some pistons by quasi-connectivity, so here every
   piston has its own power: torches beside the side pistons (Od), torches under the floor and a
   wire over the ceiling for the back pistons (M = O or Od2, inverted). A copper bulb holds O; slow
   repeaters make Od (O 1.2 s later) and Od2 (0.9 s after that). Wall: z 0..3, outside is z<0. */
function buildJeb(o0){
  const half=!!(o0&&o0.half), xs=half?[0]:[0,1], right=!half, xr=half?2:7, xt=xr+1, xmin=-12, xmax=xt+1;
  const OX=-xmin, OY=2, OZ=1, v=vol(xmax-xmin+1,8,7), o=(x,y,z,id,f,e)=>put(v,x+OX,y+OY,z+OZ,id,f,e);
  for(let x=xmin;x<=xmax;x++){ // outside ground, the wall (y 0 is its foundation), the room floor
    o(x,0,-1,'solid'); for(const z of [4,5]) o(x,0,z,'solid');
    for(let z=0;z<=3;z++) for(let y=0;y<=5;y++) o(x,y,z,'solid');
  }
  // as built: door blocks one block in (z 1) with the back sticky pistons behind them; the pistons push them out flush
  for(const x of xs) for(const y of [1,2]){ o(x,y,0,'keep'); o(x,y,1,'doorblock'); o(x,y,2,'spiston','n'); o(x,y,3,'keep'); }
  for(const y of [1,2]) for(const z of [1,2]){ o(-1,y,z,'keep'); o(-2,y,z,'spiston','e'); if(right){ o(2,y,z,'keep'); o(3,y,z,'spiston','w'); } }
  // side torches hold the side pistons out; the block over each torch powers the top one (no quasi-connectivity)
  for(const z of [1,2]){ o(-3,1,z,'torch','u'); o(-4,0,z,'repeater','e'); o(-4,-1,z,'solid'); if(right){ o(4,1,z,'torch','u'); o(5,0,z,'repeater','w'); o(5,-1,z,'solid'); } }
  // bottom back pistons: a torch under the floor powers the floor block under each one
  for(const x of xs){ o(x,-1,2,'torch','n'); o(x,-1,3,'solid'); o(x,-1,4,'repeater','n'); o(x,-2,4,'solid'); }
  // top back pistons: a wire on top of the ceiling blocks over them, fed by the torch tower
  for(let x=0;x<xt;x++) o(x,4,2,'dust');
  if(right) o(3,3,2,'glass');
  // copper bulb toggle with a low button on each face
  o(-11,0,1,'bulb'); o(-11,1,1,'dust'); o(-11,1,2,'dust'); o(-11,1,-1,'button','n'); o(-11,1,4,'button','s');
  o(-10,0,1,'comparator','e'); o(-10,-1,1,'solid');
  // O goes into the M line through one repeater...
  o(-9,0,1,'dust'); o(-9,-1,1,'solid'); o(-9,0,2,'dust'); o(-9,-1,2,'solid'); o(-9,0,3,'keep'); o(-9,-1,3,'dust'); o(-9,-2,3,'solid');
  o(-9,-1,4,'repeater','s'); o(-9,-2,4,'solid');
  // ...and through 3 slow repeaters to the side torches (Od)
  for(const x of [-8,-7,-6]){ o(x,0,1,'repeater','e',{delay:4}); o(x,-1,1,'solid'); }
  o(-5,0,1,'dust'); o(-5,-1,1,'solid'); o(-5,0,2,'dust'); o(-5,-1,2,'solid'); o(-5,0,0,'keep');
  // Od under the doorway to the right side and to 2 more slow repeaters (Od2) that feed the M line
  for(let x=-5;x<=xr;x++){ o(x,-1,0,x===-3?'repeater':'dust',x===-3?'e':undefined); o(x,-2,0,'solid'); }
  if(right){ o(6,0,0,'keep'); o(6,-1,1,'solid'); o(6,0,1,'dust'); o(6,0,2,'dust'); o(6,-1,2,'solid'); }
  o(xr,-1,1,'dust'); o(xr,-2,1,'solid'); for(const z of [2,3]){ o(xr,-1,z,'repeater','s',{delay:4}); o(xr,-2,z,'solid'); } o(xr,-1,4,'dust'); o(xr,-2,4,'solid');
  for(let x=-9;x<=xt;x++){ o(x,-1,5,x===-2?'repeater':'dust',x===-2?'e':undefined); o(x,-2,5,'solid'); }
  // torch tower: M up to the ceiling wire, inverted
  o(xt,-1,4,'repeater','n'); o(xt,-2,4,'solid'); o(xt,-1,3,'repeater','n'); o(xt,-2,3,'solid'); o(xt,-1,2,'solid');
  o(xt,0,2,'torch','u'); o(xt,1,2,'solid'); o(xt,2,2,'torch','u'); o(xt,3,2,'solid'); o(xt,4,2,'torch','u');
  v.names=['Supports under the wiring','Wiring under the floor','Floor and the bottom of the wall','Bottom of the door','Top of the door','Ceiling over the door','Wire over the ceiling','Top of the wall'];
  v.jeb={OX,OY,OZ,xs,buttons:[[-11,1,-1],[-11,1,4]]};
  return v;
}

/* 3 by 3 piston door (Bedrock). Door-relative: x east, y up, z south (outside is z<0). The door
   blocks close in the plane z 1, a block back from the outside face. The top row drops from the
   ceiling, the sides of the bottom two rows slide in, and the middle column rides up 2 on slime
   pushed by a sticky double piston extender under the floor. Bedrock sticky pistons never drop
   their block, so the DPE never lets go: the upper piston P carries the slime, the lower one P2
   carries P. Opening (pull 2): P retracts, P2 retracts (pulling P down), P extends, P retracts.
   Closing (push 2): P2 extends, then P. Signals from the bulb comparator's output Q:
   sides and top = not Q (torch tower), P2 = not Q delayed 6, P holds = not (Q or Q delayed 10),
   and an observer on P2 gives P the short pulse that re-grabs the slime. Built open; it closes
   itself once the last torch is in. */
function buildDoor3(){
  const xmin=-9,xmax=7,ymin=-5,ymax=6,zmin=-1,zmax=5;
  const OX=-xmin,OY=-ymin,OZ=-zmin, v=vol(xmax-xmin+1,ymax-ymin+1,zmax-zmin+1), o=(x,y,z,id,f,e)=>put(v,x+OX,y+OY,z+OZ,id,f,e);
  for(let x=xmin;x<=xmax;x++){ o(x,0,-1,'solid'); for(const z of [4,5]) o(x,0,z,'solid'); for(let z=0;z<=3;z++) for(let y=0;y<=6;y++) o(x,y,z,'solid'); }
  for(let x=0;x<=2;x++) for(let y=1;y<=3;y++) for(let z=0;z<=3;z++) o(x,y,z,'keep');
  // the 7 single pistons, built with their door blocks pulled back (open)
  for(const x of [0,1,2]){ o(x,4,1,'doorblock'); o(x,5,1,'spiston','d'); }
  for(const y of [1,2]){ o(-1,y,1,'doorblock'); o(-2,y,1,'spiston','e'); o(3,y,1,'doorblock'); o(4,y,1,'spiston','w'); }
  // middle and bottom-middle ride on 3 slime blocks, pulled 2 down by a double piston extender
  o(1,0,1,'doorblock'); o(1,-1,1,'doorblock'); o(1,0,2,'slime'); o(1,-1,2,'slime'); o(1,-2,2,'slime');
  o(1,-3,2,'spiston','u'); o(1,-4,2,'spiston','u');
  o(0,0,2,'glazed'); o(2,0,2,'glazed'); o(1,0,3,'glazed');
  for(const p of [[0,-1,2],[2,-1,2],[1,-1,3],[2,-2,2],[1,-2,3],[1,-2,1]]) o(...p,'keep');
  // left singles: torch beside the bottom piston, the block over it powers the middle one
  o(-3,1,1,'torch','u'); o(-4,0,1,'repeater','e'); o(-4,-1,1,'solid');
  // right tower: torches alternate, so y 1 and y 5 are lit when the door is shut
  o(4,1,2,'torch','u'); o(4,3,2,'torch','u'); o(4,5,2,'torch','u');
  for(let x=0;x<=3;x++) o(x,5,2,'dust');
  o(5,0,2,'repeater','w'); o(5,-1,2,'solid');
  // P_hold: glazed block beside the upper piston, fed through a repeater by a torch that is off while M is on
  o(0,-2,2,'glazed'); o(-1,-2,2,'repeater','e'); o(-1,-3,2,'solid'); o(-2,-2,2,'torch','e'); o(-3,-2,2,'solid'); o(-2,-1,2,'keep');
  o(-3,-2,1,'repeater','s'); o(-3,-3,1,'solid'); o(-3,-2,3,'repeater','n'); o(-3,-3,3,'solid');
  // P2: repeater into the lower piston, fed by a torch that is off while Q6 is on
  o(0,-4,2,'repeater','e'); o(0,-5,2,'solid'); o(-1,-4,2,'torch','e'); o(-2,-4,2,'solid'); o(-2,-4,3,'repeater','n'); o(-2,-5,3,'solid');
  o(0,-3,2,'solid'); o(1,-3,1,'solid'); o(-2,-3,2,'solid');
  // pulse: an observer watches the lower piston; when it pulls the upper piston down, a 0.4 s pulse fires the upper one once
  o(2,-4,2,'observer','w'); o(3,-4,2,'repeater','e',{delay:4}); o(3,-5,2,'solid'); o(4,-4,2,'dust'); o(4,-5,2,'solid'); o(4,-4,3,'dust'); o(4,-5,3,'solid');
  o(4,-3,3,'keep'); o(3,-4,3,'solid'); o(3,-3,3,'dust'); o(2,-3,3,'dust'); o(2,-4,3,'solid'); o(1,-3,3,'solid'); o(2,-3,2,'solid'); o(3,-3,2,'solid');
  // copper bulb toggle on the left, a low button on each face
  o(-8,0,2,'bulb'); o(-8,1,1,'dust'); o(-8,1,2,'dust'); o(-8,1,-1,'button','n'); o(-8,1,4,'button','s');
  o(-7,0,2,'comparator','e'); o(-7,-1,2,'solid');
  o(-6,0,2,'dust'); o(-6,-1,2,'solid'); o(-5,0,2,'dust'); o(-5,-1,2,'solid'); o(-5,0,1,'dust'); o(-5,-1,1,'solid');
  // the line under the doorway to the right tower
  o(-5,0,0,'keep'); for(let x=-5;x<=6;x++){ o(x,-1,0,x===-2?'repeater':'dust',x===-2?'e':undefined); o(x,-2,0,'solid'); }
  o(6,0,0,'keep'); o(6,-1,1,'solid'); o(6,0,1,'dust'); o(6,0,2,'dust'); o(6,-1,2,'solid');
  // the delay chain under the room: O -> 0.4 s -> 0.2 s = Q6 -> 0.4 s -> Q10 (M), Q6 also down to P2
  o(-6,0,3,'dust'); o(-6,-1,3,'solid'); o(-7,0,3,'keep'); o(-7,-1,3,'dust'); o(-7,-2,3,'solid'); o(-7,-1,4,'dust'); o(-7,-2,4,'solid');
  o(-7,-1,5,'keep'); o(-7,-2,5,'dust'); o(-7,-3,5,'solid'); o(-6,-2,5,'dust'); o(-6,-3,5,'solid');
  o(-5,-2,5,'repeater','e',{delay:4}); o(-5,-3,5,'solid'); o(-4,-2,5,'repeater','e',{delay:2}); o(-4,-3,5,'solid');
  o(-3,-2,5,'dust'); o(-3,-3,5,'solid'); o(-3,-2,4,'repeater','n',{delay:4}); o(-3,-3,4,'solid');
  o(-2,-2,5,'keep'); o(-2,-3,5,'dust'); o(-2,-4,5,'solid'); o(-2,-3,4,'keep'); o(-2,-4,4,'dust'); o(-2,-5,4,'solid');
  v.names=['Deepest supports','Lower lift piston and its wiring','Upper lift piston and the pulse wire','Slime and the hold circuit','Wire under the doorway','Floor, copper bulb and the slime column','Bottom row of the door','Middle row of the door','Top row of the door','Top door blocks','Top pistons and wire','Top of the wall'];
  v.d3={OX,OY,OZ,buttons:[[-8,1,-1],[-8,1,4]]};
  return v;
}

/* Vault door (Bedrock). Door-relative: x east, y up, z south (outside is z<0); the wall is z 0 to 4.
   A 2 by 2 panel (door blocks at z 0, slime stuck to their back) is held flush by a back sticky
   piston B. Opening: B pulls the panel in 1 (B sticks to the slime and rides along), then a sticky
   double piston extender in the west wall (P in front, P2 behind) pulls it 2 west into a pocket:
   P retracts, P2 retracts (pulling P back), P extends to the slime again and retracts. An observer on
   P2 gives P that re-grab pulse. Closing: P2 pushes, P pushes, B pushes the panel out flush.
   Signals from the bulb comparator's output Q: B = not (Q or Q18), P holds = not (Q4 or Q14),
   P2 = not Q8, each a torch under the floor. Built open with the bulb lit, so nothing moves. */
function buildVault(){
  const xmin=-11,xmax=4,ymin=-3,ymax=4,zmin=-1,zmax=7;
  const OX=-xmin,OY=-ymin,OZ=-zmin, v=vol(xmax-xmin+1,ymax-ymin+1,zmax-zmin+1), o=(x,y,z,id,f,e)=>put(v,x+OX,y+OY,z+OZ,id,f,e);
  for(let x=xmin;x<=xmax;x++){ o(x,0,-1,'solid'); for(const z of [5,6,7]) o(x,0,z,'solid'); for(let z=0;z<=4;z++) for(let y=0;y<=4;y++) o(x,y,z,'solid'); }
  for(let x=0;x<=1;x++) for(let y=1;y<=2;y++) for(let z=0;z<=4;z++) o(x,y,z,'keep');
  // the panel, built open: door blocks and slime in the pocket west of the doorway, the back piston behind
  for(let x=-2;x<=-1;x++) for(let y=1;y<=2;y++){ o(x,y,1,'doorblock'); o(x,y,2,'slime'); }
  o(-1,1,3,'spiston','n'); o(-2,1,3,'keep'); o(-2,2,3,'keep'); o(-1,2,3,'keep');
  o(-3,1,2,'spiston','e'); o(-4,1,2,'spiston','e');
  for(let x=-2;x<=1;x++){ o(x,0,2,'glazed'); o(x,3,2,'glazed'); }
  for(let x=0;x<=1;x++){ o(x,0,1,'glazed'); o(x,3,1,'glazed'); }
  for(const y of [1,2]){ o(2,y,1,'glazed'); o(2,y,2,'glazed'); }
  o(-3,2,2,'glazed');
  // pulse: observer on the lower piston -> slow repeater -> wire in the wall -> block beside the upper piston's back spot
  o(-5,1,2,'observer','e'); o(-6,1,2,'repeater','w',{delay:4}); o(-7,1,2,'dust'); o(-7,1,3,'dust'); o(-6,1,3,'dust'); o(-5,1,3,'dust'); o(-4,1,3,'repeater','e');
  // control: copper bulb, comparator, buttons
  o(-10,0,2,'bulb'); o(-9,0,2,'comparator','e'); o(-9,-1,2,'solid'); for(const z of [1,2,3]){ o(-8,0,z,'dust'); o(-8,-1,z,'solid'); }
  for(const z of [1,2,3]) o(-10,1,z,'dust'); o(-10,1,-1,'button','n'); o(-10,1,5,'button','s');
  // fast line (outside, under the ground) -> back piston's torch base
  o(-8,0,0,'keep'); o(-8,-1,0,'dust'); o(-8,-2,0,'solid');
  for(let x=-8;x<=1;x++){ o(x,-1,-1,x===-3?'repeater':'dust',x===-3?'e':undefined); o(x,-2,-1,'solid'); }
  o(-7,-1,0,'keep'); for(let x=-6;x<=0;x++) o(x,-1,0,'solid');
  o(1,-1,0,'dust'); o(1,-2,0,'solid'); o(1,-1,1,'keep'); o(1,-2,1,'dust'); o(1,-3,1,'solid'); o(1,-2,2,'repeater','s'); o(1,-3,2,'solid');
  o(1,-2,3,'solid'); o(1,-1,3,'torch','u');
  // lower piston: Q8 line along z 0 -> base -> torch under the block under the piston
  o(-7,-2,0,'dust'); o(-6,-2,0,'repeater','e',{delay:4}); o(-5,-2,0,'repeater','e',{delay:4}); o(-4,-2,0,'dust'); for(let x=-7;x<=-4;x++) o(x,-3,0,'solid');
  o(-4,-2,1,'repeater','s',{delay:4}); o(-4,-3,1,'solid'); o(-4,-2,2,'solid'); o(-4,-1,2,'torch','u');
  // hold: base fed by Q4 (south) and Q14 (east), torch under the glazed block under the upper piston's front spot
  o(-2,-2,2,'solid'); o(-2,-1,2,'torch','u');
  o(-2,-2,3,'repeater','n',{delay:4}); o(-2,-3,3,'solid'); o(-2,-2,4,'dust'); o(-2,-3,4,'solid');
  o(-1,-2,2,'repeater','w'); o(-1,-3,2,'solid'); o(0,-2,2,'dust'); o(0,-2,3,'repeater','n'); o(0,-2,4,'dust'); for(const z of [2,3,4]) o(0,-3,z,'solid');
  // delay chain under the room
  o(-8,0,4,'keep'); o(-8,-1,4,'dust'); o(-8,-2,4,'solid'); o(-8,-1,5,'keep'); o(-8,-2,5,'dust'); o(-8,-3,5,'solid');
  o(-7,-2,5,'repeater','e',{delay:4}); o(-7,-3,5,'solid'); for(let x=-6;x<=-2;x++){ o(x,-2,5,'dust'); o(x,-3,5,'solid'); }
  o(-2,-2,6,'repeater','s',{delay:4}); o(-2,-3,6,'solid'); o(-2,-2,7,'dust'); o(-2,-3,7,'solid');
  o(-1,-2,7,'repeater','e',{delay:4}); o(-1,-3,7,'solid'); o(0,-2,7,'dust'); o(0,-3,7,'solid');
  o(0,-2,6,'repeater','n',{delay:2}); o(0,-3,6,'solid'); o(0,-2,5,'dust'); o(0,-3,5,'solid');
  o(1,-2,5,'repeater','e',{delay:4}); o(1,-3,5,'solid'); for(const [x,z] of [[2,5],[3,5],[3,4],[3,3]]){ o(x,-2,z,'dust'); o(x,-3,z,'solid'); }
  o(2,-2,3,'repeater','w',{delay:2}); o(2,-3,3,'solid');
  v.names=['Supports under the wiring','Wiring under the floor','Wire and torches','Floor and copper bulb','Bottom row: panel, pistons and pulse wire','Top row of the panel','Ceiling','Top of the wall'];
  v.vault={OX,OY,OZ,buttons:[[-10,1,-1],[-10,1,5]]};
  return v;
}

/* Item sorter: 4 slices, each with a double chest. A filter hopper holds 41 of its item plus 4
   renamed junk items, so a comparator reads 2. One more item makes it 3, which reaches the end of
   3 dust, switches the repeater on and the torch off, and unlocks the hopper underneath for a moment. */
const SORT_ITEMS=['iron','gold','redstone','coal'];
function buildSorter(){
  const v=vol(10,6,7), o=(x,y,z,id,f,e)=>put(v,x+1,y+1,z+1,id,f,e);
  for(let x=0;x<8;x++) o(x,3,0,'hopper','w');
  o(7,4,0,'chest'); o(-1,3,0,'chest');
  SORT_ITEMS.forEach((item,i)=>{ const x=2*i;
    o(x,1,-1,'chest'); o(x+1,1,-1,'chest');
    o(x,1,0,'hopper','n'); o(x,2,0,'hopper','s',{inv:[{item,n:41},{item:'junk',n:1},{item:'junk',n:1},{item:'junk',n:1},{item:'junk',n:1}]});
    o(x,2,1,'comparator','s'); for(const z of [1,2,3]) o(x,1,z,'solid');
    o(x,0,1,'torch','n'); o(x,0,2,'solid'); o(x,0,3,'repeater','n'); o(x,-1,3,'solid'); o(x,0,4,'solid');
    o(x,2,2,'dust'); o(x,2,3,'dust'); o(x,1,4,'dust'); o(x,2,4,'keep');
  });
  v.names=['Under the repeaters','Under the ground','Chests and the lower hoppers','Filter hoppers and comparators','Hopper line','Input chest'];
  return v;
}

/* Auto-crafter: a hopper fills the crafter one item at a time. A comparator reads how many of its
   9 slots are filled (or switched off). The signal has to get through 9 dust, so it only reaches
   the crafter when the reading is 9: every slot is ready, and it crafts once. */
function buildCrafter(){
  const v=vol(5,4,5), o=(x,y,z,id,f,e)=>put(v,x+1,y,z+1,id,f,e);
  for(let x=-1;x<=3;x++) for(let z=-1;z<=3;z++) o(x,0,z,'solid');
  o(0,1,0,'crafter','w'); o(-1,1,0,'chest'); o(0,2,0,'hopper','d'); o(0,3,0,'chest');
  o(1,1,0,'comparator','e');
  for(const [x,z] of [[2,0],[3,0],[3,1],[3,2],[3,3],[2,3],[1,3],[0,3],[0,2]]) o(x,1,z,'dust');
  o(0,1,1,'solid');
  v.names=['Floor','Crafter and wiring','Input hopper','Input chest'];
  return v;
}

/* Crafter chain: two auto-crafters in a row. The first crafts into a hopper that feeds the second
   (9 nuggets -> ingot -> block, or bone -> 3 bone meal -> bone block). Each crafter has its own
   comparator and 9-dust loop, on opposite sides so the loops never touch. */
function buildChain(){
  const v=vol(8,4,7), o=(x,y,z,id,f,e)=>put(v,x+3,y,z+3,id,f,e);
  for(let x=-3;x<=4;x++) for(let z=-3;z<=3;z++) o(x,0,z,'solid');
  o(0,1,0,'crafter','e'); o(1,1,0,'hopper','e'); o(2,1,0,'crafter','e'); o(3,1,0,'chest');
  o(0,2,0,'hopper','d'); o(0,3,0,'chest');
  // first crafter: comparator on the north side, loop round the northwest corner to the block west of it
  o(0,1,-1,'comparator','n'); o(-1,1,0,'solid');
  for(const [x,z] of [[0,-2],[0,-3],[-1,-3],[-2,-3],[-3,-3],[-3,-2],[-3,-1],[-3,0],[-2,0]]) o(x,1,z,'dust');
  // second crafter: comparator on the south side, loop round the east end to the block north of it
  o(2,1,1,'comparator','s'); o(2,1,-1,'solid');
  for(const [x,z] of [[2,2],[2,3],[3,3],[4,3],[4,2],[4,1],[4,0],[4,-1],[3,-1]]) o(x,1,z,'dust');
  v.names=['Floor','Crafters and wiring','Input hopper','Input chest'];
  return v;
}

/* Filtered auto-crafter: one item-sorter slice with a crafter where its chest would be. The
   filter hopper only takes its own item, each extra one is passed down to the crafter, and the
   crafter's own comparator and 9-dust loop craft when it's full. Everything else goes on to the
   overflow chest. */
const FILTER_ITEM='iron';
function buildFilterCrafter(){
  const v=vol(4,6,9), o=(x,y,z,id,f,e)=>put(v,x+1,y+1,z+4,id,f,e);
  for(let x=-1;x<=2;x++) for(let z=-4;z<=-1;z++) o(x,0,z,'solid');
  // the sorter slice
  o(0,3,0,'hopper','w'); o(1,3,0,'hopper','w'); o(1,4,0,'chest'); o(-1,3,0,'chest');
  o(0,2,0,'hopper','s',{inv:[{item:FILTER_ITEM,n:41},{item:'junk',n:1},{item:'junk',n:1},{item:'junk',n:1},{item:'junk',n:1}]});
  o(0,2,1,'comparator','s'); for(const z of [1,2,3]) o(0,1,z,'solid');
  o(0,0,1,'torch','n'); o(0,0,2,'solid'); o(0,0,3,'repeater','n'); o(0,-1,3,'solid'); o(0,0,4,'solid');
  o(0,2,2,'dust'); o(0,2,3,'dust'); o(0,1,4,'dust'); o(0,2,4,'keep');
  // the lower hopper feeds the crafter instead of a chest
  o(0,1,0,'hopper','n'); o(0,1,-1,'crafter','n'); o(0,1,-2,'chest');
  o(1,1,-1,'comparator','e'); o(-1,1,-1,'solid');
  for(const [x,z] of [[2,-1],[2,-2],[2,-3],[2,-4],[1,-4],[0,-4],[-1,-4],[-1,-3],[-1,-2]]) o(x,1,z,'dust');
  v.names=['Under the repeater','Trench and floor','Crafter, lower hopper and wiring','Filter hopper and comparator','Hopper line','Input chest'];
  return v;
}


/* Two-way elevator: water over soul sand bubbles you up; the shaft beside it is a plain drop into
   one block of water, which is faster than a magma column and doesn't burn you at the bottom. */
function buildElevator(){
  const T=10, v=vol(5,T+3,4), o=(x,y,z,id,f,e)=>put(v,x,y,z,id,f,e);
  for(let x=0;x<5;x++) for(let z=0;z<4;z++) o(x,0,z,'solid');
  o(1,0,1,'soulsand');
  for(let y=1;y<=T+2;y++){
    for(let x=0;x<5;x++){ o(x,y,0,'solid'); if(x%2===0){ o(x,y,1,'solid'); if(y<=T) o(x,y,2,'solid'); } }
    if(y<=T) o(1,y,1,'water'); else o(1,y,1,'keep');
    o(3,y,1,y===1?'water':'keep');
    for(const x of [1,3]){ if(y<=2) o(x,y,2,'door','n',{part:y===1?'foot':'head'}); else if(y<=T) o(x,y,2,'solid'); else o(x,y,2,'keep'); }
  }
  for(let x=0;x<5;x++) o(x,T,3,'solid');
  v.names=['Floor and soul sand','Doors and water','Door tops','Shaft','Shaft','Shaft','Shaft','Shaft','Shaft','Shaft','Top floor','Top exit','Top exit'];
  return v;
}

function waterFlow(v){
  const S=new Map(), key=(x,y,z)=>x+','+y+','+z, falls=[];
  const passable=(x,y,z)=>inb(v,x,y,z)&&isAir(at(v,x,y,z))&&!(at(v,x,y,z)&&at(v,x,y,z).id==='stand');
  const holeBelow=(x,y,z)=>y===0||passable(x,y-1,z);
  const dropDist=(x,y,z,max)=>{ // shortest steps from (x,z) to a cell with a hole below, within max
    if(holeBelow(x,y,z)) return 0;
    const seen=new Set([key(x,y,z)]); let fr=[[x,z]];
    for(let d=1;d<=max;d++){ const nx=[]; for(const [a,b] of fr) for(const f of ['n','s','e','w']){ const [p,,q]=step([a,0,b],f), k=key(p,y,q); if(seen.has(k)||!passable(p,y,q)) continue; seen.add(k); if(holeBelow(p,y,q)) return d; nx.push([p,q]); } fr=nx; }
    return Infinity;
  };
  let q=[];
  v.c.forEach((c,i)=>{ if(c&&c.id==='water'){ const x=i%v.X, z=Math.floor(i/v.X)%v.Z, y=Math.floor(i/(v.X*v.Z)); S.set(key(x,y,z),8); q.push([x,y,z]); } });
  for(let s=8;s>1;s--){
    const nq=[];
    for(const [x,y,z] of q){
      if(S.get(key(x,y,z))!==s) continue;
      if(!(at(v,x,y,z)&&at(v,x,y,z).id==='water')&&holeBelow(x,y,z)){ falls.push([x,y,z]); continue; }
      const opts=['n','s','e','w'].map(f=>{ const [a,,b]=step([x,0,z],f); return {a,b,ok:passable(a,y,b)}; }).filter(o=>o.ok);
      const dist=opts.map(o=>dropDist(o.a,y,o.b,4)), best=Math.min(...dist);
      opts.forEach((o,i)=>{ if(best!==Infinity&&dist[i]!==best) return; const k=key(o.a,y,o.b); if((S.get(k)||0)<s-1){ S.set(k,s-1); nq.push([o.a,y,o.b]); } });
    }
    q=q.filter(([x,y,z])=>S.get(key(x,y,z))<s).concat(nq);
  }
  return {S,falls,get:(x,y,z)=>S.get(key(x,y,z))||0};
}

/* ---------- Redstone ----------
   Fires one observer and works out which pistons move, with Bedrock rules: an observer powers
   what's behind it; dust powers the block under it and the pistons it touches; a powered solid
   block powers the pistons next to it. Dust loses 1 strength per block. */
function fireObserver(v,pos){
  const o=at(v,...pos); if(!o||o.id!=='observer') throw new Error('no observer at '+pos);
  const out=step(pos,OPP[o.f]), moved=new Set(), dust=new Map(), key=p=>p.join(',');
  const powerBlock=p=>{ const c=at(v,...p); if(!c) return; if(c.id==='piston') moved.add(key(p)); else if(c.id==='solid') for(const f of Object.keys(DIRS)){ const q=step(p,f), d=at(v,...q); if(d&&d.id==='piston'&&key(step(q,d.f))!==key(p)) moved.add(key(q)); } };
  const spread=(p,s)=>{ if(s<=0||(dust.get(key(p))||0)>=s) return; dust.set(key(p),s);
    powerBlock(step(p,'d'));
    for(const f of ['n','s','e','w']){ const q=step(p,f), c=at(v,...q); if(c&&c.id==='dust') spread(q,s-1); else if(c&&c.id==='piston'&&key(step(q,c.f))!==key(p)) moved.add(key(q)); } };
  const c=at(v,...out);
  if(c&&c.id==='dust') spread(out,15); else if(c&&c.id==='piston') moved.add(key(out)); else if(c&&c.id==='solid') powerBlock(out);
  return {watch:step(pos,o.f),moved:[...moved].map(s=>s.split(',').map(Number)),dust};
}
function cellsOf(v,id){ const r=[]; v.c.forEach((c,i)=>{ if(c&&c.id===id) r.push([i%v.X,Math.floor(i/(v.X*v.Z)),Math.floor(i/v.X)%v.Z]); }); return r; }
function followHopper(v,p){ // where items from this hopper end up
  const seen=new Set(); for(;;){ const c=at(v,...p); if(!c) return null; if(c.id==='chest') return p; if(c.id==='composter'){ p=step(p,'d'); continue; } if(c.id!=='hopper'||seen.has(p.join())) return null; seen.add(p.join()); p=step(p,c.f); }
}

/* ---------- Materials ---------- */
function materials(v){
  const m={};
  for(const c of v.c){ if(!c||BLOCKS[c.id].marker) continue; if(c.id==='bed'&&c.part!=='head') continue; if(c.id==='door'&&c.part==='head') continue; m[c.id]=(m[c.id]||0)+1; }
  return Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([id,n])=>({id,n,name:BLOCKS[id].item||BLOCKS[id].n,stacks:BLOCKS[id].stack>1?n/BLOCKS[id].stack:null}));
}
/* Iron, redstone and quartz for the redstone parts (recipes are the same in Bedrock). */
function rawCost(list){
  const g=id=>(list.find(m=>m.id===id)||{n:0}).n;
  const hoppers=g('hopper'), carts=g('rail'), iron=5*hoppers+10*carts+g('piston')+g('spiston')+Math.ceil(carts*6/16);
  return {iron:iron+5*g('crafter'),redstone:g('dust')+g('piston')+g('spiston')+2*g('observer')+3*g('repeater')+g('torch')+g('dispenser')+3*g('comparator')+3*g('crafter')+Math.ceil(g('bulb')/4),quartz:g('observer')+g('comparator'),buckets:g('water')||g('lava')?1:0};
}

/* Layers grouped so runs of identical layers show once. */
function layerGroups(v){
  const sig=y=>JSON.stringify(v.c.slice(y*v.X*v.Z,(y+1)*v.X*v.Z));
  const g=[]; for(let y=0;y<v.Y;y++){ const s=sig(y), last=g[g.length-1]; if(last&&last.sig===s&&last.name===v.names[y]) last.to=y; else g.push({from:y,to:y,sig:s,name:v.names[y]||''}); }
  return g.map(({from,to,name})=>({from,to,name}));
}
function layerCounts(v,y){ const m={}; for(let z=0;z<v.Z;z++) for(let x=0;x<v.X;x++){ const c=at(v,x,y,z); if(c) m[c.id]=(m[c.id]||0)+1; } return m; }

/* Iron farm check: for each bed pillow (any can become the village center), the share of the
   17 by 17 columns whose highest block inside the spawn box is a place golems can stand. */
/* Java golem summoning, per villager spot: Java scans each column of the 17 by 17 around the villager
   from 6 above down to 6 below for the first air or water block with a solid block under it that
   isn't glass, then checks the spot itself (see below). Counts columns where a golem lands
   in water (good), fails for lack of room (a wasted try), finds nothing, or lands anywhere else (bad). */
function javaGolemSpawns(v){
  const flow=waterFlow(v), wet=(x,y,z)=>{ const c=at(v,x,y,z); return !!(c&&c.id==='water')||!!flow.get(x,y,z); };
  const air=(x,y,z)=>{ const c=at(v,x,y,z); return !c||BLOCKS[c.id].marker; };
  const NOHIT=new Set(['sign','torch','dust','button','lever']), hard=(x,y,z)=>{ const c=at(v,x,y,z); return !!c&&!BLOCKS[c.id].marker&&!BLOCKS[c.id].liquid&&!NOHIT.has(c.id); };
  const NOSPAWN=new Set(['glass']);
  const spots=cellsOf(v,'bed');
  return spots.map(([vx,vy,vz])=>{
    const r={villager:[vx,vy,vz],water:0,wasted:0,none:0,bad:[]};
    for(let x=vx-8;x<=vx+8;x++) for(let z=vz-8;z<=vz+8;z++){
      let got=null;
      for(let y=vy+6;y>=vy-6;y--){ const below=at(v,x,y-1,z);
        if(!(air(x,y,z)||wet(x,y,z))) continue;
        if(!hard(x,y-1,z)||NOSPAWN.has(below.id)) continue;
        got=y; break; }
      if(got===null){ r.none++; continue; }
      // then the golem's own checks: it must be able to stand on the block below (a full top: not a bed
      // or a fence), and its block and the 2 above can't be full blocks; the 2 above can't be water.
      // Blocks beside it don't matter.
      const under=at(v,x,got-1,z); let room=isFull(under)&&under.id!=='fence';
      for(let y=got;y<=got+2;y++){ const c=at(v,x,y,z); if(isFull(c)||(y>got&&wet(x,y,z))) room=false; }
      if(!room) r.wasted++; else if(wet(x,got,z)) r.water++; else r.bad.push([x,got,z]);
    }
    return r;
  });
}
function ironSpawnCover(v){
  const pillows=v.c.map((c,i)=>c&&c.id==='bed'&&c.part==='head'?[i%v.X,Math.floor(i/(v.X*v.Z)),Math.floor(i/v.X)%v.Z]:null).filter(Boolean);
  const flow=waterFlow(v);
  return pillows.map(([cx,cy,cz])=>{
    let ok=0, wrong=0;
    for(let x=cx-8;x<=cx+8;x++) for(let z=cz-8;z<=cz+8;z++){
      let top=null;
      for(let y=Math.min(v.Y-1,cy+6);y>=Math.max(0,cy-6);y--){ const c=at(v,x,y,z); if(c&&!BLOCKS[c.id].marker){ top={y,c}; break; } if(flow.get(x,y,z)){ top={y,c:{id:'flow'}}; break; } }
      if(!top) continue;
      const id=top.c.id, spawnable=['solid','glass','water','flow','tslab'].includes(id);
      if(!spawnable) continue;
      let clear=true; for(let y=top.y+1;y<=top.y+3;y++) if(isFull(at(v,x,y,z))) clear=false;
      if(!clear) continue;
      if(id==='water'||id==='flow') ok++; else wrong++;
    }
    return {pillow:[cx,cy,cz],water:ok/289,elsewhere:wrong};
  });
}

const JEB_HINTS={spiston:'A sticky piston. The arrow shows where the head pushes. The side ones push toward the doorway; the back ones push north, out toward the door blocks.',
  repeater:'The arrow shows where the signal goes. Leave it at 1 tick unless this says to set it to 4.',
  torch:'Under the floor: on the north face of the block behind it. Everywhere else: on top of the block under it.',
  comparator:'Its back is against the copper bulb, pointing east. Leave it in normal mode (front torch off).',
  doorblock:'Any full block a piston can move, to match your wall: stone, planks, deepslate, bookshelves. Not obsidian. Put it in before the back piston behind it.',
  glass:'A glass block, so the wire on top of it doesn\'t power the piston under it.',
  button:'Low on the face of the wall, at knee height. Stone or wood.',
  keep:'Leave this empty. Door blocks and pistons slide through here, or a wire steps up or down through it.'};
const D3_HINTS={spiston:'A sticky piston. The arrow shows where the head pushes. A piston faces you when you place it: stand in the doorway for the side ones, look straight up from the doorway for the top 3, and look straight down for the 2 lift pistons under the floor.',
  slime:'A slime block. The 3 of them carry the 2 middle door blocks up and down. Everything touching them has to be air, a door block, the piston under them or glazed terracotta, or it gets dragged along.',
  glazed:'Glazed terracotta, any color. Slime doesn\'t stick to it, so it can sit right next to the moving slime. The one in layer 4 also carries power into the upper lift piston.',
  observer:'Its face looks west, at the lower lift piston. The red dot (the output) faces east, into the slow repeater.',
  repeater:'The arrow shows where the signal goes. A 4 on it means set it to 4 ticks (place it, then use it 3 times); a 2 means use it once. No number: leave it at 1 tick.',
  torch:'Under the floor (layers 2 and 4): on the east face of the block west of it. Everywhere else: on top of the block under it.',
  comparator:'Its back is against the copper bulb, pointing east. Leave it in normal mode (front torch off).',
  doorblock:'Any full block a piston can move, to match your wall: stone, planks, deepslate, bookshelves. Not obsidian, and not glazed terracotta (the slime can\'t hold it).',
  button:'Low on the face of the wall, at knee height. Stone or wood.',
  keep:'Leave this empty. Door blocks, slime and pistons slide through here, or a wire steps up or down through it.'};
const VAULT_HINTS={spiston:'A sticky piston. The arrow shows where the head pushes. A piston faces you when you place it: stand east of the 2 side pistons (in the pocket or the doorway) to place them, and north of the back piston for that one.',
  slime:'A slime block. The 4 of them hold the door blocks and the back piston together, so they move as one panel. Everything touching them has to be air, a door block, a piston or glazed terracotta, or it gets dragged along.',
  glazed:'Glazed terracotta, any color. Slime doesn\'t stick to it, so it can sit right next to the sliding panel. The one in layer 4, column 10 also carries power into the front side piston.',
  observer:'Its face looks east, at the rear side piston. The red dot (the output) faces west, into the slow repeater. Observers face you when you place them, so stand where that piston goes.',
  repeater:'The arrow shows where the signal goes. A 4 on it means set it to 4 ticks (place it, then use it 3 times); a 2 means use it once. No number: leave it at 1 tick.',
  torch:'On top of the block under it.',
  comparator:'Its back is against the copper bulb, pointing east. Leave it in normal mode (front torch off).',
  doorblock:'Any full block a piston can move, to match your wall: stone, deepslate, blocks of iron for a real vault look. Not obsidian, and not glazed terracotta (the slime can\'t hold it).',
  button:'Low on the face of the wall, at knee height. Stone or wood.',
  keep:'Leave this empty. The panel or a piston slides through here, or a wire steps up or down through it.'};
const FARMS=[
  {id:'iron',name:'Iron farm',makes:'Iron ingots and poppies',level:'Advanced',rate:'About 200 to 400 iron ingots an hour',
   build:buildIron,
   where:'Somewhere flat and open, at least 100 blocks from any other village or bed. Clear trees and buildings for 10 blocks around it, and light up the ground under the platform so no mobs spawn there.',
   how:'Twenty villagers stand on their beds in a sealed pod. In Bedrock a village with 20 beds and at least 10 villagers spawns a golem about every 35 seconds, within 8 blocks sideways and 6 up or down of a villager\'s pillow. The golem appears on the water platform under the pod, the water carries it to the hole in the middle, and it drops onto hoppers with its head in lava. The iron falls into the hoppers.',
   steps:[
     ['Build the hoppers, chest and the shaft ring (layers 1 to 5). Point every hopper the way its arrow shows.',0],
     ['Put the four signs on the shaft walls, then pour lava on top of them (layers 3 and 4).',2],
     ['Build the 20 by 20 platform with the 2 by 2 hole over the shaft (layer 6).',5],
     ['Build the rim with fences on top, then pour water into every spot along the inside of the rim (layers 7 and 8). The water should stop one block short of the hole.',6],
     ['Leave layer 9 empty: golems are almost 3 blocks tall.',8],
     ['Build the pod floor, walls, beds and 20 workstations (layers 10 to 13). Leave one wall block out as a door.',9],
     ['Bring in 20 villagers (minecarts on a ramp work well), close the door, and roof the pod with bottom slabs (layer 14).',13],
     ['Wait for a night and a day: every villager should claim a bed and a workstation. Then golems start to arrive.',13]
   ],
   notes:[
     'Every villager needs a bed it can reach, and at least 3 in 4 of them must work at a workstation each day.',
     'The village center is the pillow of one of the beds, so the beds are packed right over the hole.',
     'The pod roof is bottom slabs because golems can\'t spawn on them. A full block there would let golems spawn on the roof and get stuck.',
     'Golems can\'t drown and take no fall damage, so the lava does the work. The drops land at their feet, below the lava.',
     'You only need to be within your simulation distance for it to run. Stand by the chest.',
     'The wiki says golems can spawn on top of water in Bedrock. If none arrive after a full day, check that every villager is linked to a bed (they sleep in them at night) and that nothing else is inside the 17 by 17 area around the beds.'
   ]},
  {id:'mob',name:'Mob and XP farm',makes:'XP, bones, arrows, string, gunpowder, rotten flesh',level:'Medium',rate:'Depends on mob caps and how dark everything nearby is',
   build:buildMob,options:[{key:'autokill',label:'Kill the mobs too (taller drop, no XP)',def:false}],
   where:'High in the sky, with the spot you stand in at least 50 blocks above the ground (higher if your simulation distance is more than 4), or far out over the ocean. Mobs then only spawn in the dark room.',
   how:'The room is pitch dark, so zombies, skeletons, creepers, spiders and witches spawn on the four raised floors. They wander off the edge into the water channels, which carry them to the hole in the middle. They fall 22 blocks, which leaves zombies, skeletons and creepers on half a heart (spiders die from the fall), so one hit through the slab gap finishes them and you get the XP. With the kill option they fall 29 blocks and die on landing, but then they drop no XP.',
   steps:[
     ['Build the floor you stand on and the hoppers and chest (layers 1 and 2). Point every hopper the way its arrow shows.',0],
     ['Put the two top slabs in the wall facing your standing spot, and glass above them (layers 3 and 4).',2],
     ['Build the shaft walls straight up (the repeated layers).',4],
     ['Build the room floor with the 2 by 2 hole over the shaft.',-5],
     ['Build the raised spawning floors and the outer wall, leaving the 2-wide channels open, then pour the 8 water sources at the outer ends of the channels. The water should stop just short of the hole.',-4],
     ['Build the walls two more blocks up and put the ceiling on. Don\'t put any light inside.',-1]
   ],
   notes:[
     'The ceiling is 2 blocks above the spawning floors, so endermen can\'t spawn there.',
     'Mobs only drop XP when you kill them. Crouch in your spot and hit their feet through the gap under the top slabs.',
     'Hit creepers first: at half a heart they still explode if you leave them. Witches take a few hits.',
     'To let mobs pile up while you wait, stand next to the chest, out of sight of the gap. Creepers can\'t see you there, so they won\'t explode.',
     'Mobs spawn at least 24 blocks from you, and your spot is 24 blocks below the spawning floors.',
     'Light up any caves near the farm, or they use up the mob cap.'
   ]},
  {id:'pumpkin',name:'Pumpkin and melon farm',makes:'Pumpkins or melon slices',level:'Easy',rate:'About 7 pumpkins or 35 melon slices an hour (estimated from Bedrock\'s growth rules)',
   build:buildPumpkin,
   where:'Anywhere in a loaded chunk. Build layer 3 (soil) at ground level and dig the two layers below it into the ground.',
   how:'Each observer watches a stem. When a fruit grows, the stem bends toward it, the observer fires, and the dust on top powers every piston. The pistons push down on the fruit and break it. The hopper minecart under each dirt block picks the drop up through the dirt, and the hoppers under the minecarts carry it to the chest.',
   steps:[
     ['Dig out the area. Place the hoppers in a line pointing to the chest (layer 1).',0],
     ['Put a rail on each hopper and a hopper minecart on each rail (layer 2).',1],
     ['Place the dirt, the farmland row and the water source under the back wall (layer 3).',2],
     ['Plant the seeds, and build the glass back, front and end walls (layer 4). Leave the fruit spots empty.',3],
     ['Put an observer above each stem facing down, and a piston above each fruit spot facing down (layer 5).',4],
     ['Put redstone dust on top of every observer and piston (layer 6).',5]
   ],
   notes:[
     'The stems need light, which comes in through the glass back wall. Don\'t cover it.',
     'Each stem can only grow its fruit in the one empty spot in front of it, because glass blocks the other sides.',
     'Pistons fire a few times while the stems are growing. That\'s normal.',
     'Want more? Build a second copy beside it, or back to back.'
   ]},
  {id:'cane',name:'Sugar cane farm',makes:'Sugar cane (paper, rockets, sugar)',level:'Easy',rate:'About 11 sugar cane an hour, or 15 with the hopper minecarts (Bedrock cane grows about 3 times slower than in Java)',
   build:buildCane,options:[{key:'carts',label:'Hopper minecarts under the sand (catch every piece, costs about 220 more iron)',def:false}],
   where:'Anywhere in a loaded chunk. Build layer 3 (sand and water) at ground level and dig the two layers below it into the ground.',
   how:'When a cane grows its third block, the observer above the piston sees it and powers the dust behind the piston. The piston breaks the second block and pushes it into the water, which carries it to the hopper at the end. All the pistons in a row fire together, so most canes are taken at 2 blocks tall. Only the cane that set it off has a third block, which falls back onto the sand.',
   steps:[
     ['Dig out the area and place the hoppers and chests (layer 1). Point every hopper the way its arrow shows.',0],
     ['Build the floor, with a hopper under the far end of the channel pointing down (layer 2). With the minecart option, put rails and hopper minecarts under the sand rows instead.',1],
     ['Place the sand rows, the blocks behind them, and pour one water source at the start of the channel (layer 3).',2],
     ['Plant the sugar cane (layer 4).',3],
     ['Place the pistons facing the cane and the solid blocks behind them (layer 5).',4],
     ['Place the observers on top of the pistons facing the cane, and the redstone dust on the blocks behind (layer 6).',5]
   ],
   notes:[
     'The block under the redstone dust must be a full solid block like stone, not glass.',
     'In Bedrock each cane makes about 1 piece an hour, so a big supply needs several copies. They stack: build another on top.',
     'Without the hopper minecarts, about 1 piece in 4 (the top of the cane that set it off) stays on the sand. Grab those by hand now and then, or add the minecarts.'
   ]},
  {id:'bone',name:'Bone meal farm',makes:'Bone meal, plus flowers for dye',level:'Advanced',rate:'Uses 1 bone meal every 12 seconds (about 300 an hour). What comes back depends on how many flowers each one grows: 11 or more and you gain bone meal. My estimate is about 1.5 to 2 back for each one used, not yet measured in-game.',
   build:buildBone,
   where:'Outdoors in daylight, anywhere in a loaded chunk. Build the grass field (layer 5) at ground level and dig the 4 layers below the middle of it into the ground.',
   how:'This only works in Bedrock: bone meal on a one-block flower makes copies of it grow on the grass around it. A clock runs the farm every 12 seconds. First the 4 pistons push down into the gaps in the wall and cut off the water, so the field dries. Then the dispenser bone meals the middle flower and new flowers pop up all over the field. Then the pistons pull back, the water rushes in and breaks every new flower. The water is set up to reach every grass block but never the middle one, so it carries the flowers there and the first flower survives. A hopper minecart under the middle grass block picks them up, and a composter under it turns them into bone meal.',
   steps:[
     ['Dig a 1 by 1 hole 4 deep under the middle of where the field goes, plus a small room beside it. Put the chest and a hopper pointing into it at the bottom (layer 1).',0],
     ['Put the composter on that hopper, then a hopper pointing down into the composter (layers 2 and 3).',1],
     ['Put a rail on the top hopper and a hopper minecart on the rail (layer 4).',3],
     ['Lay the 7 by 7 grass field at ground level, with a ring of solid blocks around it and solid blocks under the 4 water gaps (layer 5).',4],
     ['Build the wall around the ring with its 4 gaps and the blocks behind them, pour water into each gap, and plant one flower on the middle grass block (layer 6).',5],
     ['Build the ring of blocks above the water, with a piston facing down over the gap next to each water source. Put the dispenser above the flower facing down, and the blocks for the wiring (layer 7).',6],
     ['Lay the redstone dust and repeaters (layer 8). Set every repeater to its longest delay. Put the clock block in last, then the redstone torch on its side: the clock starts by itself.',7],
     ['Fill the dispenser with bone meal. Collect bone meal from the chest and top the dispenser up now and then.',6]
   ],
   notes:[
     'Nobody has published how many flowers one bone meal makes in Bedrock. Build it in a creative copy first, bone meal the middle flower once with the water shut off, and count the flowers. 11 or more means it makes bone meal. Fewer means it still makes lots of flowers for dye, but uses more bone meal than it gives back.',
     'The flower that grows is always the same kind as the middle one, so choose the color of dye you want.',
     'Keep the field open to the sky. Flowers won\'t spread onto grass with a block on top, and not onto the stone ring.',
     'The dispenser holds 9 stacks, which lasts about 2 hours. Hoppers can\'t lift the bone meal back up to it, so move it from the chest by hand.',
     'If flowers pile up in the middle, the composter can\'t keep up: add 4 more repeaters to the clock to slow it down.',
     'The 4 water gaps are each 8 steps of water from the middle. Water only flows 7, which is what keeps the middle flower safe. Don\'t move them.'
   ]},
  {id:'fish',name:'Fishing hut for books',makes:'Enchanted books (Mending can show up), plus fish, saddles, name tags and nautilus shells',level:'Easy',rate:'About 5 to 7 enchanted books an hour with Luck of the Sea III and Lure III, about 1.5 with a plain rod. My estimate: Bedrock\'s fishing timer isn\'t published.',
   build:buildFish,
   hints:{hopper:'Point it the way the arrow shows (crouch and click the next block). Both point south, toward the chest.',door:'A wooden door on the east side of your spot. Zombies can break wooden doors on Hard, so close it behind you, or use an iron door with a button inside and out.',keep:'Leave this empty: the water needs open sky above it, and the chest needs air on top so it opens.',stand:'You stand here, on the hopper, facing north at the water.',glass:'So you can watch the bobber and see out. Mobs can\'t spawn on glass.',water:'One water bucket into the hole. A single block is enough in Bedrock.'},
   where:'Anywhere, in any biome: a jungle changes the fish and junk you catch, not the treasure. Build it on flat ground with open sky above the hole, and light up the ground around it so mobs don\'t gather.',
   how:'You stand on a hopper and fish into one block of water right in front of you. Bedrock has no open-water rule (Mojang\'s own loot files for Bedrock have no such check, unlike Java), so one water block rolls the same treasure as the open ocean, and the enchanted book is the most common treasure. The hole is open to the sky so fish bite at full speed. Catches go into your inventory; once it\'s full they drop onto the hopper under you and flow into the double chest behind the back wall. Glass walls, a door and a slab roof keep mobs off you, so you can fish right through the night.',
   steps:[
     ['Lay the floor (layer 1): solid blocks around a 1 by 1 hole at the front, two hoppers in a line from your spot to the back, both pointing south, and the double chest at the end. Pour one bucket of water into the hole.',0],
     ['Put up the glass walls around the hole and around your spot, with a wooden door on the east side (layer 2). Leave the space over the water empty, and the space on top of the chest.',1],
     ['Build the walls one block higher (layer 3).',2],
     ['Roof it with bottom slabs, leaving the spot over the water open to the sky (layer 4).',3],
     ['Stand on the front hopper facing the water, cast into the hole, and reel in the moment the bobber dips: Bedrock gives you about half a second.',1]
   ],
   notes:[
     'It doesn\'t fish by itself. Nobody has an AFK fishing machine confirmed to work in Bedrock 26.x: the Minecraft Wiki says the Java designs (note block, trapdoor, tripwire) don\'t work in Bedrock and that Mojang doesn\'t want AFK fishing there. Older Bedrock guides use an auto-clicker program, but that only catches a fish when a click happens to land in the half second it\'s on the hook.',
     'Odds of an enchanted book on each catch, from Bedrock\'s loot files: 1 in 103 with a plain rod, 1 in 73 with Luck of the Sea I, 1 in 56 with II and 1 in 46 with III. Lure doesn\'t change what you catch, only how fast fish bite.',
     'A fished book is like one from a level 30 enchanting table, except it can also be a treasure enchantment like Mending or Frost Walker. Fished bows and rods come enchanted too.',
     'Put Luck of the Sea III, Lure III, Unbreaking III and Mending on your rod (the Anvil tab in the toolkit works out the cheapest order). Fishing gives XP, so a Mending rod repairs itself as you fish. A plain Bedrock rod lasts about 384 catches.',
     'Keep the hole open to the sky: with a block over the bobber, fish take about twice as long. Rain speeds fishing up a little.',
     'For a long session, fill every empty inventory slot with a full stack of something (cobblestone works). Then every catch, books included, drops onto the hopper and goes into the chest.',
     'Want the books on their own? Run the chest into the Item sorter (under Redstone builds) with filters for cod, salmon, pufferfish and tropical fish. The fish go to their own chests, and books, other treasure and junk end up in its overflow chest. Books don\'t stack, so they can\'t have a filter of their own.',
     'For one exact book like Mending, a librarian villager is usually quicker: breaking and replacing its lectern rerolls the book, and the Trades tab in the toolkit checks the price.',
     'The water model checked that the water stays in its hole and that both hoppers lead to the chest. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'fly',kind:'redstone',name:'Flying machine',makes:'A machine that moves itself in a straight line',level:'Medium',rate:'Keeps going until something stops it',
   build:buildFly,
   where:'In the air, at least 1 block above the ground, with nothing touching the slime blocks. Slime grabs any block it touches and the machine stalls trying to drag it. Clear the path ahead, or build it high up.',
   how:'It is two halves that take turns moving each other. The piston in the back half pushes the front half 1 block east. Being moved makes the front observer fire, so the sticky piston reaches back and pulls the back half after it. That moves the back observer, which fires the piston again, and so on. It stops when it runs into something it can\'t push, like obsidian or a long wall.',
   steps:[
     ['Build the bottom row in the air: observer facing west (its face looks away from the piston), piston facing east, then two slime blocks (layer 1).',0],
     ['Build the top row: two slime blocks over the observer and piston, the sticky piston facing west over the first slime, and an observer facing east on the last block (layer 2).',1],
     ['Put an obsidian block where you want it to stop, in line with its bottom row.',0],
     ['Place any block on the start spot, in front of the back observer\'s face. The machine sets off east. Break the start block afterwards.',0]
   ],
   notes:[
     'Build it in a creative copy first. A simulation of the piston and observer rules checked it moves and stops at obsidian, but it hasn\'t been tested in-game. In Bedrock it relies on observers firing when a piston moves them.',
     'It only goes one way. The plan sends it east: to send it another way, build the whole thing turned to face that way.',
     'You can add up to 4 more blocks touching the slime (for example a seat or a chest) without going over the 12-block push limit. More than that and it stops.',
     'If it stops, look for anything touching a slime block from the side, above or below.'
   ]},
  {id:'bore',kind:'redstone',name:'TNT tunnel bore',makes:'Blasts its own tunnel through netherrack to uncover ancient debris',level:'Advanced',rate:'About 1 TNT for every 2 blocks it moves (the creator\'s figure)',
   build:buildBore,
   hints:{dispenser:'Facing up. Fill it with TNT.',observer:'The arrow shows where its face looks. The red dot (the output) is on the other side. Tap each one in the plan to check which way it faces.',piston:'A normal piston. The arrow shows where the head pushes: every piston here pushes toward the front (east).',spiston:'A sticky piston. Both of them face the back (west).'},
   where:'In the Nether at Y 15, the best height for ancient debris, on a flat netherrack floor. Point the ancient debris end the way you want to dig, and keep the space around and above the machine clear.',
   how:'This is akimitsu64\'s published Bedrock design ("Aki\'s Nether tunnel bore"). A slime block flying machine pushes a row of blocks with ancient debris at its tip, and the dispenser drops lit TNT as it goes. TNT can\'t break ancient debris, so the debris takes the blasts while the netherrack around it is blown away, and the machine moves on into the gap. Opening and closing the trapdoor makes the observer behind it fire, which starts the machine.',
   steps:[
     ['Pick your spot: the Nether at Y 15, a flat floor, and 3 blocks of headroom. The plan digs east, so face that way (or build the whole thing turned to face where you want to dig).',0],
     ['Bottom layer: ancient debris at the front (east end), 2 froglights, the cobblestone wall and 3 smooth stone slabs. Leave one gap, then the piston pushing east and the observer behind it with its face looking west.',0],
     ['Middle layer: build it as the plan shows. Tap each piston, sticky piston and observer to check which way it faces before you place it.',1],
     ['Top layer: build it as the plan shows, including the obsidian (it holds the machine still) and the closed trapdoor.',2],
     ['Fill the dispenser with TNT.',1],
     ['Stand behind the machine, break the obsidian, then open and close the trapdoor. The bore sets off east, blasting as it goes.',2]
   ],
   notes:[
     'Design by akimitsu64, shared on Structura Lab in July 2024. I drew it block for block from the creator\'s own structure file and checked the facings against their screenshot. I haven\'t built it in-game, so try it in a creative copy first.',
     'Stay behind it, never in front, and wait for the last blast before you walk up the tunnel.',
     'It\'s made for netherrack, which breaks easily. Stone and deepslate in the Overworld are much tougher, so it may stall there.',
     'Slime grabs any block it touches, so keep the sides and top of the machine clear.',
     'Obsidian can\'t be pushed, so a block of obsidian in its path stops it.',
     'Ancient debris shows up in the tunnel walls. Mine it with a diamond or netherite pickaxe and smelt it into netherite scrap.'
   ]},
  {id:'door2',kind:'redstone',name:'2x2 piston door',makes:'A hidden 2 by 2 door that one button opens and closes',level:'Advanced',rate:'A button on each side: press once to open, again to close',
   build:buildDoor2,
   hints:{comparator:'The arrow shows where the signal goes, so its back is against the copper bulb. Leave it in normal mode (front torch off).',repeater:'The arrow shows where the signal goes. Leave it at the delay it has when you place it.',torch:'On the side of the block next to it. The arrow points away from that block.',keep:'Leave this empty. The wire climbs through here.'},
   where:'In a wall that is 3 blocks thick, 20 long and 4 tall (the plan has the whole wall). Everything hides inside the wall and under the floor.',
   how:'A copper bulb remembers whether the door is open: each press of either button switches it on or off. Two comparators read it. While it\'s off, a redstone torch behind each side is lit and holds its two sticky pistons out, so the four door blocks fill the doorway. When the bulb lights up, the left comparator powers the block the left torch hangs on, and a wire under the floor takes the same signal to the right side. Both torches go out and the pistons pull the door blocks into the wall.',
   steps:[
     ['Dig a trench 2 deep under the outside face of the wall and lay the support blocks along row 2 (layer 1).',0],
     ['Lay the wire on the supports: redstone dust along row 2, with repeaters in columns 7 and 15 pointing east. Put a block in row 3 at columns 2 and 19 (layer 2).',1],
     ['Build the floor. Leave row 2 empty at columns 2 and 19, and put redstone dust on the floor in row 3 at those columns, so the wire can climb into the wall (layer 3).',2],
     ['Build the bottom row of the wall (layer 4). In the middle row, from column 3: dust, a comparator pointing west, the copper bulb, a comparator pointing east, a block, a redstone torch on its east face, a sticky piston facing east and a door block. On the right: a door block in column 13, a sticky piston facing west, a torch on the west face of the block in column 16, then dust in columns 17 and 18. Leave columns 2 and 19 empty in the middle row, and the doorway (columns 11 and 12) empty in all three rows.',3],
     ['Build the second row (layer 5): redstone dust on top of the copper bulb, a block above each torch, the top sticky pistons and door blocks, and a button on each face of the wall in column 5.',4],
     ['Close the top of the wall (layer 6).',5],
     ['The pistons push the door shut as soon as the torches go in. Press either button to open it and again to close it.',3]
   ],
   notes:[
     'The door sits in the middle of the wall, set back 1 block from both faces. Fill every spot the plan shows as a plain block with the block your wall is made of.',
     'Bedrock has no quasi-connectivity, so the top pistons can\'t be powered from the block above them the way Java doors do it. Each torch powers the bottom piston next to it and the block above it, and that block powers the top piston.',
     'The right side moves 0.2 seconds after the left because of the two repeaters. If one side never moves, check that both repeaters point east and that the wire climbs at columns 2 and 19.',
     'Wax the copper bulb with honeycomb so it never changes.',
     'A redstone simulation of Bedrock\'s rules checked it, including the cases the wiki isn\'t clear on (dust powering the blocks beside it, the bulb passing power on). It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'jeb',kind:'redstone',name:'Jeb door',makes:'The classic flush 2 by 2 piston door, rewired so it works in Bedrock',level:'Advanced',rate:'A low button on each side: press once to open, again to close. It opens in about 2 seconds and shuts in about 3',
   build:buildJeb,
   hints:JEB_HINTS,
   where:'In a wall 4 blocks thick, 22 long and 5 tall (the plan has the whole wall), with 2 blocks of digging room under the floor for the wiring. The north side of the plan is the outside: the door sits flush with that face. The doorway is columns 13 and 14.',
   how:'Like Jeb\'s original, it uses 12 sticky pistons. Four sit right behind the door blocks and hold them flush with the outside of the wall. When it opens, those four pull the door blocks in by one block, then 8 side pistons pull the door blocks and the four back pistons sideways into the wall, leaving a clear 2 by 2 doorway. A copper bulb remembers whether it\'s open (each button press switches it), and slow repeaters make each set of pistons wait for the other.',
   steps:[
     ['Dig 2 blocks down along the whole wall and under the first 2 rows of the room (rows 2 to 7 of the plan). Put in the support blocks of layer 1: they hold up the wiring in layer 2.',0],
     ['Wiring under the floor (layer 2). Row 2: redstone dust from column 8 to 20, with a repeater in column 10 pointing east. Row 7: dust from column 4 to 21, with a repeater in column 11 pointing east. Under the doorway: a redstone torch on the north face of each block in row 5 (columns 13 and 14), and a repeater in row 6 behind each block, pointing north. Left end: dust in column 4, row 5, and the repeater south of it in row 6, pointing south. Right end: dust in column 20, rows 3 and 6, with two slow repeaters between them pointing south, and two repeaters in column 21, rows 5 and 6, pointing north into the block in row 4. A slow repeater is set to 4 ticks: place it, then use it 3 times. Leave every other repeater at 1 tick.',1],
     ['Floor and the bottom of the wall (layer 3). Row 3, from the left: the copper bulb in column 2, a comparator pointing east, dust, 3 slow repeaters pointing east, dust, and a repeater pointing east in column 9. Row 4: dust in columns 4 and 8 and a repeater pointing east in column 9. On the right: repeaters pointing west in column 18 (rows 3 and 4) with dust behind them in column 19, and a redstone torch on top of the block in column 21, row 4. Leave the 3 marked spots empty (column 4 in row 5, columns 8 and 19 in row 2): the wires step up and down through them. Every other spot is a solid block, including the ground outside (row 1) and the room floor (rows 6 and 7).',2],
     ['Bottom of the door (layer 4). Put a redstone torch on top of the blocks in columns 10 and 17 (rows 3 and 4), and a sticky piston next to each one facing the doorway (columns 11 and 16). Put the 2 door blocks in row 3 (columns 13 and 14) first, then the 2 back sticky pistons behind them in row 4, facing north: each one pushes its door block out flush as soon as it goes down. Then redstone dust on the copper bulb and on the block behind it (column 2, rows 3 and 4), and a button low on each face of the wall in column 2. Leave the doorway and the spots beside it (columns 12 and 15) empty.',3],
     ['Top of the door (layer 5): the 4 top side pistons facing the doorway, the 2 top door blocks in row 3 and the 2 top back pistons behind them in row 4 (these push out later, once the wire over the ceiling is in), and a redstone torch on top of the block in column 21, row 4. Fill the rest of the wall.',4],
     ['Ceiling over the door (layer 6): solid blocks everywhere, except one glass block in column 16, row 4. It keeps the wire above from powering the piston under it.',5],
     ['Wire over the ceiling (layer 7): redstone dust in row 4 from column 13 to 20, and a redstone torch on top of the block in column 21. The top back pistons push their door blocks out now, and the door is shut.',6],
     ['Top of the wall (layer 8): cover the wire. Wax the copper bulb with honeycomb, then press either button to test it.',7]
   ],
   notes:[
     'Why the Java version doesn\'t work here: the classic Jeb door powers some of its pistons through quasi-connectivity, a Java-only quirk that Bedrock dropped in the Better Together update. Built from a Java tutorial, only part of the door moves. This version gives every piston its own power: torches beside the side pistons, and torches under the floor and a wire over the ceiling for the back ones.',
     'From outside (the north side of the plan) the shut door is flush with the wall and nothing else shows. From the inside you see the backs of the 4 back pistons in a 2 by 2 hole.',
     'Opening, the back pistons pull the door blocks in first, then 0.7 seconds later the side pistons pull the door blocks and the back pistons into the wall. Closing runs the other way round. The 5 slow repeaters make those waits: if a door block gets left behind or a piston sticks, check that every slow repeater is at 4 ticks.',
     'The buttons sit low on the wall, 11 blocks from the door, so nobody guesses which block opens it. Most of the solid blocks are the wall itself: use the block your wall is made of.',
     'Want it cheaper? The Half Jeb door (next in the list) is the same machine for a doorway 1 block wide, with 6 pistons.',
     'A redstone simulation of Bedrock\'s rules checked it, including the cases the wiki isn\'t clear on, and every set of pistons moves in the right order with at least 0.7 seconds to spare. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'halfjeb',kind:'redstone',name:'Half Jeb door',makes:'The Jeb door for a doorway 1 block wide, with 6 pistons instead of 12',level:'Advanced',rate:'A low button on each side: press once to open, again to close. It opens in about 2 seconds and shuts in about 3',
   build:()=>buildJeb({half:true}),
   hints:JEB_HINTS,
   where:'In a wall 4 blocks thick, 17 long and 5 tall, with 2 blocks of digging room under the floor. The north side of the plan is the outside, where the door sits flush. The doorway is column 13. It makes a good secret door in a library: use bookshelves for the door blocks and the wall.',
   how:'The same machine as the Jeb door, cut in half. Two back sticky pistons hold the door blocks flush with the outside of the wall. When it opens they pull the door blocks in by one block, then 4 side pistons pull the door blocks and the back pistons sideways into the wall. A copper bulb remembers whether it\'s open, and slow repeaters make each set of pistons wait for the other.',
   steps:[
     ['Dig 2 blocks down along the whole wall and under the first 2 rows of the room (rows 2 to 7 of the plan). Put in the support blocks of layer 1: they hold up the wiring in layer 2.',0],
     ['Wiring under the floor (layer 2). Row 2: redstone dust from column 8 to 15, with a repeater in column 10 pointing east. Row 7: dust from column 4 to 16, with a repeater in column 11 pointing east. Under the doorway: a redstone torch on the north face of the block in column 13, row 5, and a repeater in row 6 behind it, pointing north. Left end: dust in column 4, row 5, and the repeater south of it in row 6, pointing south. Right end: dust in column 15, rows 3 and 6, with two slow repeaters between them pointing south, and two repeaters in column 16, rows 5 and 6, pointing north into the block in row 4. A slow repeater is set to 4 ticks: place it, then use it 3 times. Leave every other repeater at 1 tick.',1],
     ['Floor and the bottom of the wall (layer 3). Row 3, from the left: the copper bulb in column 2, a comparator pointing east, dust, 3 slow repeaters pointing east, dust, and a repeater pointing east in column 9. Row 4: dust in columns 4 and 8, a repeater pointing east in column 9, and a redstone torch on top of the block in column 16. Leave the 2 marked spots empty (column 4 in row 5, column 8 in row 2): the wires step down through them. Every other spot is a solid block, including the ground outside (row 1) and the room floor (rows 6 and 7).',2],
     ['Bottom of the door (layer 4). Put a redstone torch on top of the block in column 10, rows 3 and 4, and a sticky piston facing east next to each one (column 11). Put the door block in row 3, column 13 first, then the back sticky piston behind it in row 4, facing north: it pushes the door block out flush as soon as it goes down. Then redstone dust on the copper bulb and on the block behind it (column 2, rows 3 and 4), and a button low on each face of the wall in column 2. Leave the doorway and the spots beside it (column 12) empty.',3],
     ['Top of the door (layer 5): the 2 top side pistons facing east, the top door block in row 3 and the top back piston behind it in row 4 (it pushes out later, once the wire over the ceiling is in), and a redstone torch on top of the block in column 16, row 4. Fill the rest of the wall.',4],
     ['Ceiling over the door (layer 6): solid blocks everywhere.',5],
     ['Wire over the ceiling (layer 7): redstone dust in row 4, columns 13 to 15, and a redstone torch on top of the block in column 16. The top back piston pushes its door block out now, and the door is shut.',6],
     ['Top of the wall (layer 8): cover the wire. Wax the copper bulb with honeycomb, then press either button to test it.',7]
   ],
   notes:[
     'This is the 1 wide "half Jeb door". Like the full one, the Java build relies on quasi-connectivity and only partly works in Bedrock, so this version powers every piston directly.',
     'From outside the shut door is flush with the wall and nothing else shows. From the inside you see the backs of the 2 back pistons.',
     'Opening, the back pistons pull the door blocks in first, then 0.7 seconds later the side pistons pull everything into the wall. If a door block gets left behind, check that every slow repeater is at 4 ticks.',
     'The buttons sit low on the wall, 11 blocks from the door. Most of the solid blocks are the wall itself.',
     'A redstone simulation of Bedrock\'s rules checked it, including the cases the wiki isn\'t clear on. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'door3',kind:'redstone',name:'3x3 piston door',makes:'A 3 by 3 doorway that closes with 9 blocks: the top row drops from the ceiling, the sides slide in and the middle rises out of the floor',level:'Expert',rate:'A low button on each side: press once to open, again to close. It opens in about 2.5 seconds and shuts in about 2',
   build:buildDoor3,
   hints:D3_HINTS,
   where:'In a wall 4 blocks thick, 17 long and 6 tall (the plan has the whole wall), with a pit 5 blocks deep under the floor for the lift pistons and the timing circuit. The north side of the plan is the outside. The doorway is columns 10 to 12, and the shut door sits 1 block back from the outside face of the wall.',
   how:'Nine door blocks close a 3 by 3 doorway. The top row hangs over the doorway and 3 sticky pistons push it down. The 4 blocks at the sides of the bottom two rows slide in from pockets in the wall. The middle column is the hard part: the bottom-middle and centre blocks come up 2 blocks out of the floor, riding on a column of 3 slime blocks pushed by 2 sticky pistons stacked under the floor (a double piston extender). In Bedrock a sticky piston never lets go of its block, so the slime keeps hold of the middle blocks, and an observer gives the upper piston the short extra push it needs to pull them back down. A copper bulb remembers whether the door is open, and a delay line under the room fires the two lift pistons in the right order.',
   steps:[
     ['Dig a pit 5 blocks deep under the floor, under the wall and the first 2 rows of the room (columns 3 to 16, rows 2 to 7). Blank spots in layers 1 to 5 don\'t matter: dirt, stone or air. Spots marked with an X must be air. Put in the 6 support blocks of layer 1: they hold up the wiring in layer 2.',0],
     ['Lower wiring (layer 2). Leave column 11, row 4 empty: the lift pistons go in at step 6, once the copper bulb is in. Row 4, from the left: the block in column 8, a redstone torch on its east face (column 9) and a repeater pointing east (column 10). Past the empty spot: an observer in column 12 with its face looking west, a slow repeater pointing east (column 13) and dust in column 14, rows 4 and 5. In column 8: a repeater in row 5 pointing north into the block, and dust in row 6.',1],
     ['Pulse wire (layer 3): dust in columns 12 and 13 of row 5. It climbs up from the dust below and powers the block in column 11, row 5, next to where the upper lift piston goes. Dust in column 8, row 7. Leave the 2 marked spots empty (column 14 in row 5, column 8 in row 6) so the wires can step through, and column 11, row 4. The rest are support blocks.',2],
     ['Hold circuit and delay line (layer 4). Glazed terracotta in column 10, row 4. The block in column 7, row 4, a redstone torch on its east face (column 8), and a repeater pointing east from the torch into the glazed terracotta (column 9). Into the block in column 7, row 4: a repeater pointing south from row 3, and two pointing north from rows 5 and 6 (the one in row 6 set to 4 ticks). Row 7, from the left: dust in columns 3 and 4, a repeater pointing east set to 4 ticks, one pointing east set to 2 ticks, and dust in column 7. Leave the 4 marked spots and column 11, row 4 empty.',3],
     ['Wire under the doorway (layer 5). Row 2: redstone dust from column 5 to 16, with a repeater pointing east in column 8. Dust in column 3, rows 5 and 6. Leave the 5 marked spots empty, and column 11 in rows 3 and 4 for the lift column.',4],
     ['Floor, copper bulb and the lift column (layer 6). First the control end on the left. Row 4: the copper bulb in column 2 (wax it with honeycomb now, it gets walled in), a comparator pointing east, and dust in columns 4 and 5. Dust in column 5, row 3, and a repeater pointing east in column 6. Dust in column 4, row 5. Then layer 7\'s dust on the bulb and on the block north of it (column 2, rows 3 and 4), and a button low on each face of the wall in column 2. Press a button once: the bulb lights, which tells the circuit the door is open, so nothing moves while you build the rest. Now the lift column, in column 11, row 4, from the bottom up, looking straight down as you place the pistons: the lower sticky piston (layer 2), the upper sticky piston on top of it (layer 3), then 3 slime blocks (layers 4 to 6). The 2 middle door blocks go in front of the top 2 slime blocks (row 3, layers 5 and 6). Glazed terracotta on both sides of the top slime block (columns 10 and 12) and behind it (row 5). Last, the right end: dust in column 16, rows 3 and 4, and a repeater pointing west in column 15, row 4. Leave the 3 marked spots empty. Every other spot is a solid block, including the ground outside (row 1) and the room floor (rows 6 and 7).',5],
     ['Bottom row of the door (layer 7). Left: a sticky piston facing east in column 8, row 3, the door block in front of it (column 9), and a redstone torch on top of the block in column 7. Right: a sticky piston facing west in column 14, the door block in front of it (column 13), and a redstone torch on top of the block in column 14, row 4. Both torches stay dark while the bulb is lit. Leave the doorway (columns 10 to 12, rows 2 to 5) empty and fill the rest of the wall.',6],
     ['Middle row of the door (layer 8): the sticky pistons in columns 8 (facing east) and 14 (facing west) of row 3, with a door block in front of each. Fill the rest of the wall.',7],
     ['Top row of the door (layer 9): a redstone torch on top of the block in column 14, row 4. Keep the doorway empty and fill the rest of the wall.',8],
     ['Over the doorway (layer 10): solid blocks everywhere except the 3 spots in row 3, columns 10 to 12. The top door blocks go there in the next step.',9],
     ['Top pistons and wire (layer 11). Solid blocks in row 2 and the rest of the wall, redstone dust in row 4 from column 10 to 13, and a redstone torch on top of the block in column 14, row 4. Then stand in the doorway and look straight up: put a sticky piston in each of the 3 spots in row 3 of this layer (they face down at you), then a door block under each one, in layer 10.',10],
     ['Top of the wall (layer 12): cover it all. Then press either button: the sides and the top row close, and a moment later the middle rises out of the floor. Press again to open.',11]
   ],
   notes:[
     'Why build it with the bulb lit: the lift pistons sit at the bottom of the pit, long before the rest of the wiring exists. With the bulb lit the whole circuit says "open", so every torch is dark and nothing moves while you place the pistons. If a piston does move while you build, the bulb isn\'t lit: press the button once.',
     'Opening, the side and top pistons pull back first, then the upper lift piston pulls the middle down 1, the lower one pulls the upper one down, and the upper one pushes up and pulls again to bring the middle down the second block. Closing is two pushes. The slow repeaters set those gaps: if the middle sticks halfway, check they show 4, 4, 2 and 4 ticks.',
     'If the middle doesn\'t come all the way up the first time, press the button twice (open, then shut) and it sorts itself out.',
     'From outside, the shut door is a flat 3 by 3 set 1 block into the wall, with no pistons showing. From inside you see 2 slime blocks behind the centre column. When it\'s open, the floor of the doorway has a slime tile and 3 glazed terracotta tiles in it.',
     'Only 6 blocks move on the slime at once, well under the 12 a piston can push.',
     'A redstone simulation of Bedrock\'s rules checked it, including the cases the wiki isn\'t clear on and this build order, and every stage of the lift has at least 0.4 seconds to spare. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'vault',kind:'redstone',name:'Vault door',makes:'A flush 2 by 2 door that sinks into the wall and slides away sideways, like a bank vault',level:'Expert',rate:'A low button on each side: press once to open, again to close. It opens in about 3 seconds and shuts in about 2.5',
   build:buildVault,
   hints:VAULT_HINTS,
   where:'In a wall 5 blocks thick, 16 long and 4 tall (the plan has the whole wall), with 3 blocks of digging room under the floor for the wiring. The north side of the plan (row 1) is the outside: the shut door is a flat 2 by 2 in that face. The doorway is columns 12 and 13. The wall has to be 5 thick so the panel can slide away inside it.',
   how:'The door is a panel: 4 door blocks with 4 slime blocks stuck to their back. When it opens, a sticky piston behind the panel pulls it 1 block into the wall. Then 2 sticky pistons in a row in the wall beside it (a double piston extender) pull it 2 blocks sideways into a hidden pocket, and the back piston rides along stuck to the slime. Closing runs the other way: the panel slides back across and the back piston pushes it out flush. In Bedrock a sticky piston never lets go of its block, so an observer gives the front side piston the extra push it needs to grab the panel a second time. A copper bulb remembers whether the door is open, and a delay line under the room runs the 3 stages in order.',
   steps:[
     ['Dig a pit 3 blocks deep under the wall, the ground just outside it and the first 3 rows of the room (columns 4 to 15, rows 1 to 9). Blank spots in layers 1 to 3 can be dirt, stone or air. Put in the support blocks of layer 1: they hold up the wiring in layer 2.',0],
     ['Wiring under the floor (layer 2). The solid blocks in column 8 row 4, column 10 row 4 and column 13 row 5 are the bases of the 3 torches in layer 3. Row 2: dust in column 5, two repeaters pointing east set to 4 ticks (columns 6 and 7) and dust in column 8, then a repeater pointing south set to 4 ticks below that in row 3. Into the middle base: a repeater pointing north set to 4 ticks from row 5 (column 10) with dust behind it in row 6, and a repeater pointing west from column 11, with dust in column 12, row 4, a repeater pointing north in column 12, row 5 and dust in column 12, row 6. Into the right base: a repeater pointing south in column 13, row 4 with dust behind it in row 3, and a repeater pointing west set to 2 ticks in column 14, row 5, with dust in column 15, rows 5 to 7. The delay line, row 7: dust in column 4, a repeater pointing east set to 4 ticks, dust from column 6 to 10, dust in column 12, a repeater pointing east set to 4 ticks (column 13) and dust in column 14. Rows 8 and 9: a repeater pointing south set to 4 ticks in column 10, row 8, dust below it in row 9, a repeater pointing east set to 4 ticks in column 11, row 9, dust in column 12, row 9, and a repeater pointing north set to 2 ticks in column 12, row 8. The solid blocks in row 1 hold up the wire in layer 3.',1],
     ['Wire and torches (layer 3). Row 1, under the ground outside: redstone dust from column 4 to 13, with a repeater pointing east in column 9. Dust in column 4, rows 2 and 6, and in column 13, row 2. The solid blocks in row 2 from column 6 to 12 keep the wire in row 1 apart from the one under it. A redstone torch on top of each of the 3 bases (column 8 row 4, column 10 row 4, column 13 row 5). Leave the 3 marked spots empty: wires step down through them.',2],
     ['Floor (layer 4). Row 4, from the left: the copper bulb in column 2 (wax it with honeycomb now, it gets walled in), a comparator pointing east, and dust in column 4, with more dust in column 4, rows 3 and 5. Glazed terracotta in row 4 from column 10 to 13 and in row 3, columns 12 and 13: the panel slides over them. Leave the 2 marked spots empty (column 4 in rows 2 and 6). Every other spot is a solid block, including the ground outside (row 1) and the room floor (rows 7 to 9).',3],
     ['Bottom row (layer 5). First put redstone dust on the copper bulb and on the blocks either side of it (column 2, rows 3 to 5), and a button low on each face of the wall in column 2. Press a button once: the bulb lights, which tells the circuit the door is open, so nothing moves while you build the rest. Then the pulse wire: a slow repeater pointing west in column 6, row 4, dust in column 5, rows 4 and 5 and in columns 6 and 7 of row 5, and a repeater pointing east in column 8, row 5. The observer in column 7, row 4, its face looking east. Then the moving parts: the 2 side sticky pistons facing east in columns 8 and 9 of row 4, the back sticky piston facing north in column 11, row 5, the 2 slime blocks in columns 10 and 11 of row 4, and the 2 door blocks in front of them in row 3. Glazed terracotta in column 14, rows 3 and 4. Keep the doorway (columns 12 and 13) and column 10, row 5 empty.',4],
     ['Top row (layer 6): the other 2 slime blocks on top of the first 2, the 2 top door blocks in front of them, and glazed terracotta in column 9, row 4 and in column 14, rows 3 and 4. Keep the doorway and the 2 spots in row 5 (columns 10 and 11) empty, and fill the rest of the wall.',5],
     ['Ceiling (layer 7): glazed terracotta in row 4 from column 10 to 13 and in row 3, columns 12 and 13. Solid blocks everywhere else.',6],
     ['Top of the wall (layer 8): cover it all. Then press either button: the panel slides back across the doorway and pushes out flush. Press again to open.',7]
   ],
   notes:[
     'From outside, the shut door is a flat 2 by 2 in the face of the wall, with no gap and nothing else showing. Opening, it sinks in 1 block, then slides 2 blocks sideways into the wall, like a bank vault. From inside, the hole shows the back piston and the slime behind the panel.',
     'Why build it with the bulb lit: the torches under the floor go in long before the pistons, and a lit bulb keeps them all dark, so nothing moves while you place the panel. If a piston moves while you build, the bulb isn\'t lit: press the button once. The front side piston may twitch once while you place the pistons; that\'s the observer, and it does no harm.',
     'Opening, the back piston pulls the panel in, the front side piston pulls it 1 block sideways, the rear side piston pulls the front one back, and the front one reaches out and pulls the panel the second block. Closing is two pushes sideways, then the back piston pushes the panel out. The slow repeaters set the gaps: if the panel sticks halfway, check every repeater that has a number on it in the plan.',
     'Everything touching the slime is air, a door block, a piston or glazed terracotta, so the panel drags nothing else along. At most 10 blocks move at once, under the 12 a piston can push.',
     'A redstone simulation of Bedrock\'s rules checked it, including the cases the wiki isn\'t clear on and this build order, with at least 0.4 seconds between every stage. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'lock',kind:'redstone',name:'Code-lock door',makes:'A door that only opens when 4 levers are set to your code',level:'Advanced',rate:'Set the levers outside; a wooden button inside lets you out',
   build:buildLock,
   hints:{comparator:'Put it down pointing east, then click it once so its front torch lights up (subtract mode). That lets the inside button cancel the lock.',button:'A wooden button on top of the block. It stays pressed longer than a stone one, so you have time to walk out.',torch:'On the inside face of the lever\'s block. The arrow points away from that block.',repeater:'Pointing north, into the side of the comparator. Leave it at the delay it has when you place it.'},
   where:'In a wall 4 blocks thick and 12 long, like the front of a vault. The levers go on the outside (the top of the plan).',
   how:'Behind each lever is a redstone torch or redstone dust. A torch means that lever has to be on: while it\'s off, the torch is lit. Dust means it has to be off: when it\'s on, the dust carries its signal. Any wrong lever powers the wire behind them, and that wire runs through a comparator to two sticky pistons that hold the door shut. With every lever right, the wire goes dead and the pistons pull the door open. Inside, a wooden button feeds the side of the comparator, which cancels the wire for a moment so you can walk out.',
   steps:[
     ['Build the floor on both sides of the wall (layer 1).',0],
     ['Build the bottom row of the wall (layer 2): a sticky piston facing east in row 4, column 9, and a door block in column 10. Leave column 11 empty in rows 2 to 5 for the doorway. Put the block for the inside button on the floor at row 6, column 7.',1],
     ['Build the lever row (layer 3). Levers on the outside face in columns 2 to 5, row 1. In row 3 behind each lever: a torch for a lever that must be on, dust for one that must be off. In row 4: dust from column 2 to 6, the comparator in column 7, dust in column 8, then the top sticky piston and door block. Then the repeater in row 5, column 7 pointing north, and the wooden button on the block behind it.',2],
     ['Close the top of the wall (layer 4).',3],
     ['Test it. With every lever off the door shuts. The plan\'s code is the levers in columns 2, 4 and 5 on and column 3 off.',2]
   ],
   notes:[
     'To change the code, swap the torch and the dust behind any lever. That gives 16 possible codes.',
     'After you go in, flip a lever or two so the code is wrong. The door shuts behind you.',
     'The inside button opens the door for about 1.5 seconds. Press it and walk straight out.',
     'Put a few levers that aren\'t wired to anything next to the real ones to make the code harder to guess.',
     'A redstone simulation of Bedrock\'s rules tried all 16 lever settings and the inside button, including the cases the wiki isn\'t clear on. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'hatch',kind:'redstone',name:'Hidden staircase',makes:'Three floor blocks slide away and open a staircase down',level:'Advanced',rate:'A button on the bench, and one on the stairwell wall for coming back up',
   build:buildHatch,
   hints:{doorblock:'Any full block a piston can move. Use your floor block so the hatch can\'t be seen.',torch:'On the north face of the block in row 3. The arrow points away from that block.',comparator:'Pointing west, with its back against the copper bulb. Leave it in normal mode.',stairs:'Any stairs. The arrow points uphill.'},
   where:'Along a wall inside your base, under a bench, counter or shelf of solid blocks 3 deep and 1 tall. The stairs go down 4 blocks to a landing where you can dig your secret room.',
   how:'Three sticky pistons under the bench hold the hatch blocks in the floor. A redstone torch powers them through the line of dust behind them. A copper bulb under the bench remembers whether the stairs are open. When a button lights it, a comparator switches the torch off, and the pistons pull the hatch blocks in under the bench. The lower button is on the stairwell wall and reaches the bulb through two dust under the hatch.',
   steps:[
     ['Dig the stairwell along row 4: 1 block wide, dropping 1 block for every block east, with the landing at the bottom (layers 1 to 5). Place the stairs facing uphill (west) and the landing floor. Put blocks under the two dust spots (layer 4, row 3, columns 5 and 6).',0],
     ['Layer 5, just under the floor: blocks under the dust row (row 1, columns 2 to 7), and under the comparator and bulb spots (row 3, columns 3 and 4). Leave row 2 empty in columns 5 and 6. Put redstone dust in row 3, columns 5 and 6, a block in column 7, and the lower button on its south face.',4],
     ['Layer 6, the floor: redstone dust along row 1 from column 2 to 7. In row 2: the torch in column 2, a block in column 3, an empty spot in column 4, and the three sticky pistons facing south. In row 3: the block the torch hangs on, the comparator pointing west, the copper bulb, and the three hatch blocks in front of the pistons. Leave the hatch opening (row 4, columns 5 to 7) empty for now.',5],
     ['Layer 7: build the bench over the whole mechanism (rows 1 to 3, columns 1 to 8) and put the upper button on its front face in column 4.',6],
     ['The pistons push the hatch shut as soon as the torch goes in. Press either button to open or close it.',5]
   ],
   notes:[
     'The bench can be anything solid: a counter, the base of a bookshelf, a step along the wall. The pistons and the hatch blocks slide around inside it.',
     'Coming up with the hatch shut, the third step from the top is as high as you can stand. The lower button is at head height there.',
     'Don\'t put carpet on the hatch blocks. Anything on top of them pops off when they move.',
     'Wax the copper bulb with honeycomb so it never changes.',
     'A redstone simulation of Bedrock\'s rules checked both buttons, including the cases the wiki isn\'t clear on. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'sorter',kind:'redstone',name:'Item sorter',makes:'Sorts 4 kinds of items into their own double chests',level:'Advanced',rate:'Drop items in the top chest. It sorts about 2.5 a second',
   build:buildSorter,
   hints:{hopper:'Point it the way the arrow shows (crouch and click the next block). The filter hoppers in layer 4 point south, into the comparators.',comparator:'Its back against the filter hopper, pointing south. Leave it in normal mode.',repeater:'Pointing north. Leave it at the delay it has when you place it.',torch:'On the north face of the block behind it. The arrow points away from that block.',keep:'Leave this empty so the dust below can climb up.'},
   where:'Anywhere you can dig a trench 1 deep behind it. Fill it from a chest, from a farm\'s hopper line, or with a water stream that ends on the input chest.',
   how:'Items travel along a line of hoppers. Under the line, each slice has a filter hopper holding 41 of its item in the first slot and one renamed junk item in each of the other four, so it only pulls in its own item. A comparator reads it as 2. One more item makes the reading 3, which is just enough to get through 3 redstone dust and switch on a repeater. The repeater turns off the torch that locks the hopper underneath, that hopper pulls one item out and drops it in the chest, and the filter is back to 41. Anything that isn\'t sorted ends in the overflow chest at the end of the line.',
   steps:[
     ['Dig a trench 1 deep behind each slice and put a block at the bottom of each repeater spot (layer 1).',0],
     ['In each trench (layer 2): a torch on the north face of a block, then a repeater pointing north, then a block.',1],
     ['Layer 3: the double chests along row 1, the lower hoppers in row 2 pointing north into them, three blocks behind each hopper, and redstone dust on the block at the back (row 6).',2],
     ['Layer 4: the filter hoppers in row 2 pointing south, a comparator behind each one pointing south, and dust in rows 4 and 5. Leave row 6 empty above the back dust.',3],
     ['Layer 5: the hopper line along row 2, every hopper pointing west, ending in the overflow chest in column 1. Then the input chest on the first hopper (layer 6).',4],
     ['Fill each filter hopper: slot 1 gets 41 of the item that slice sorts, and slots 2 to 5 get one renamed junk item each. Do this before any items go in.',3]
   ],
   notes:[
     'For items that stack to 16 (ender pearls, eggs, snowballs, signs, honey bottles) put 10 in slot 1 instead of 41. Items that don\'t stack can\'t be sorted this way.',
     'Rename the junk on an anvil (sticks named "filter" work) so nothing coming down the line ever matches it.',
     'Add more slices by repeating the 2-wide slice along the line. Keep them 2 apart: dust in slices right next to each other would join up and set each other off.',
     'One item usually waits in each lower hopper. It goes into the chest with the next one.',
     'Never take items out of a filter hopper. If its count changes it either stops sorting or empties into its chest. Put back exactly 41 to fix it.',
     'Bedrock hopper lines can let an item slip past its filter now and then, especially when items arrive very fast. They end in the overflow chest, so check it once in a while.',
     'A redstone simulation of Bedrock\'s rules sent 427 mixed items through it with nothing in the wrong chest, including the cases the wiki isn\'t clear on. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'autocraft',kind:'redstone',name:'Auto-crafter',makes:'Turns ingots, nuggets and other items into blocks by itself',level:'Medium',rate:'Fill the top chest. It crafts each time 9 items have gone in',
   build:buildCrafter,
   hints:{crafter:'Facing west, so the crafted blocks drop into the chest. Place it while looking west.',comparator:'Its back against the crafter, pointing east. Leave it in normal mode.',hopper:'Pointing down into the crafter.'},
   where:'Anywhere. Put it at the end of a farm\'s hopper line, or fill the top chest yourself.',
   how:'The hopper drops items into the crafter one at a time, and the crafter spreads them over its 9 slots. A comparator reads how many slots are filled, and slots you switched off count too. The signal has to get through 9 redstone dust to reach the block next to the crafter, and each dust takes 1 off. So only a reading of 9, with every slot ready, gets there. The crafter crafts once, its slots empty, and it starts filling again.',
   steps:[
     ['Build the floor (layer 1).',0],
     ['Layer 2: the output chest in column 1, the crafter facing west next to it, and the comparator pointing east. Then 9 redstone dust in a U shape that ends at the block south of the crafter (row 3, column 2).',1],
     ['Layer 3: a hopper on top of the crafter, pointing down.',2],
     ['Layer 4: the input chest on top of the hopper. Fill it and the blocks appear in the output chest.',3],
     ['For a 2 by 2 recipe (quartz, clay, snow, glowstone, amethyst, honeycomb, wool from string), open the crafter and click the 5 slots outside the top-left 2 by 2 to switch them off.',1],
     ['For 3 in a row (paper from sugar cane, bread from wheat), switch off the 6 slots below the top row. For a 1-item recipe (bone meal from bones, blaze powder from rods), switch off every slot except the top-left one.',1]
   ],
   notes:[
     '9-item recipes that work: iron, gold, copper, diamond, emerald, lapis, redstone and coal blocks, ingots from nuggets, bone blocks, hay bales, slime blocks, dried kelp blocks and melons.',
     'It only makes recipes that use one kind of item, because one hopper fills every open slot with the same thing.',
     'Feed it with the hopper, not by hand. If two items land in every slot, the reading stays at 9 after a craft and it stops. Take the items out of the crafter to restart it.',
     'If it stops after you reopen the world, break the last dust of the loop and put it back. Bedrock has a known bug (MCPE-179848) that can stall simple auto-crafters on a reload.',
     'Two crafters can be chained (nuggets to ingots to blocks): see the Crafter chain. For a farm that drops more than one item, see the Filtered auto-crafter.',
     'A crafter takes 5 iron ingots, a crafting table, a dropper and 2 redstone dust.',
     'A redstone simulation of Bedrock\'s rules checked that it never crafts early and handles 2 by 2 recipes with switched-off slots. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'chain',kind:'redstone',name:'Crafter chain',makes:'Turns nuggets into ingots and then blocks, or bones into bone meal and then bone blocks',level:'Advanced',rate:'One gold block for every 81 nuggets, about 2.5 items a second in',
   build:buildChain,
   hints:{crafter:'Both crafters face east. The first drops what it makes into the hopper in front of it, the second into the chest.',comparator:'Its back against the crafter it reads, pointing away from it. Leave it in normal mode.',hopper:'The one on top points down into the first crafter. The one between the crafters points east into the second.'},
   where:'At the end of a gold farm, a skeleton farm or any farm that gives one item. Put a filter in front if the farm drops anything else.',
   how:'Two auto-crafters in a row. The first turns 9 nuggets into an ingot and drops it into the hopper in front of it, and that hopper feeds the second crafter. Each crafter has its own comparator and its own loop of 9 redstone dust, so each one only crafts when all of its open slots are filled. The two loops sit on opposite sides and never touch, because dust from one would set off the other crafter.',
   steps:[
     ['Build the floor (layer 1).',0],
     ['Layer 2, the first crafter: the crafter in column 4 facing east, its comparator just north of it pointing north, then 9 redstone dust round the northwest corner ending in row 4, and a block between the last dust and the crafter.',1],
     ['Layer 2, the second crafter: a hopper east of the first crafter pointing east, the second crafter facing east, the output chest after it, and the comparator just south of it pointing south. Then 9 dust round the east end to the block just north of the crafter.',1],
     ['Layer 3: a hopper on top of the first crafter, pointing down. Layer 4: the input chest on top of it.',2],
     ['Set the recipes before anything goes in. Nuggets to blocks: leave all 9 slots open in both crafters. Bones: in the first crafter switch off every slot except the top-left one, so each bone makes 3 bone meal, and leave the second one open.',1]
   ],
   notes:[
     'Feed it only the one item. A gold farm also drops rotten flesh, gold swords and the odd ingot, and one wrong item in the first crafter stops it until you take it out. The Filtered auto-crafter or a slice of the Item sorter in front fixes that.',
     'Chains that work: gold nuggets to ingots to blocks, iron nuggets (from smelting old iron tools) to ingots to blocks, and bones to bone meal to bone blocks.',
     'If a crafter stops after you reopen the world, break the last dust of its loop and put it back. Bedrock has a known bug (MCPE-179848) that can stall simple auto-crafters on a reload.',
     'The crafters are never the slow part. Each craft takes 0.2 seconds, and the hopper feeding the first one moves about 2.5 items a second.',
     'A redstone simulation of Bedrock\'s rules ran 200 gold nuggets (2 blocks, with 2 nuggets and 4 ingots left waiting) and 64 bones (21 bone blocks) through it. Every craft was full and nothing landed on the floor. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'filtercraft',kind:'redstone',name:'Filtered auto-crafter',makes:'Picks one item out of a farm\'s mixed drops and crafts it into blocks',level:'Advanced',rate:'Iron farm: the ingots become blocks and the poppies go to the overflow chest',
   build:buildFilterCrafter,
   hints:{hopper:'The filter hopper (layer 4) points south into its comparator. The lower hopper points north into the crafter. The two line hoppers point west.',comparator:'The filter\'s comparator points south, the crafter\'s points east. Both stay in normal mode.',crafter:'Facing north, into the output chest.',repeater:'Pointing north. Leave it at the delay it has when you place it.',torch:'On the north face of the block behind it. The arrow points away from that block.',keep:'Leave this empty so the dust below can climb up.'},
   where:'At the end of a farm\'s hopper line. It needs a trench 1 deep behind the filter, and 2 deep under the repeater.',
   how:'It\'s one slice of the item sorter with a crafter where the chest would be. The filter hopper holds 41 of your item plus 4 renamed junk items, so only that item can get in, and a comparator reads it as 2. Each extra item makes it 3, which unlocks the hopper underneath for a moment, and that hopper passes one item into the crafter. The crafter has its own comparator and 9-dust loop, the same as the Auto-crafter, and crafts each time all 9 slots are filled. Everything else runs along the line into the overflow chest.',
   steps:[
     ['Dig the trench behind the filter: rows 6 to 9 one deep, and one block deeper under row 8. Put a block at the bottom of that deeper hole (layer 1).',0],
     ['Layer 2: in the trench, a torch on the north face of the block behind it (row 6), the block (row 7), a repeater pointing north (row 8) and a block (row 9). Rows 1 to 4 are plain ground.',1],
     ['Layer 3, the filter side: the lower hopper in row 5 pointing north, three blocks behind it in rows 6 to 8, and redstone dust on the block in row 9.',2],
     ['Layer 3, the crafter side: the crafter in row 4 facing north, the output chest in front of it, the comparator east of it pointing east, then 9 dust round the north end ending in column 1, and a block between the last dust and the crafter.',2],
     ['Layer 4: the filter hopper on top of the lower hopper, pointing south, the comparator behind it pointing south, and dust in rows 7 and 8. Leave row 9 empty above the back dust.',3],
     ['Layer 5: two hoppers pointing west into the overflow chest. Layer 6: the input chest on the east hopper, or run your farm\'s hopper line into that hopper instead.',4],
     ['Fill the filter hopper before any items go in: slot 1 gets 41 of the item you want crafted, and slots 2 to 5 get one renamed junk item each.',3]
   ],
   notes:[
     'Iron farm: 41 iron ingots in the filter, and the poppies end up in the overflow chest. Skeleton farm: 41 bones, and switch off every crafter slot except the top-left one to make bone meal; arrows go to overflow. Gold farm: 41 gold nuggets; flesh, swords and ingots go to overflow.',
     'For items that stack to 16, put 10 in slot 1 instead of 41.',
     'One item usually waits in the lower hopper. It goes into the crafter with the next one.',
     'Never take items out of the filter hopper. If its count changes, put back exactly 41.',
     'Bedrock hopper lines can let an item slip past the filter when items arrive very fast. They end up in the overflow chest, never in the crafter.',
     'If the crafter stops after you reopen the world, break the dust next to the block west of the crafter and put it back (Bedrock bug MCPE-179848).',
     'A redstone simulation of Bedrock\'s rules sent 192 iron ingots and 35 poppies through it: 21 iron blocks, 3 ingots left waiting, every poppy in the overflow chest. It hasn\'t been built in a real world yet, so try it in a creative copy first.'
   ]},
  {id:'elevator',kind:'redstone',name:'Two-way water elevator',makes:'A bubble column up 10 blocks, and a drop shaft back down',level:'Easy',rate:'Walk in at the bottom to shoot up; drop down the other shaft',
   build:buildElevator,
   hints:{water:'A water source block. Pour a bucket into each spot as you build the shaft up.',keep:'Leave this empty.',door:'One door fills both spots. Put it in from outside the shaft.'},
   where:'Between two floors of your base, 10 blocks apart. For a different height, build more or fewer shaft layers.',
   how:'Soul sand turns the water above it into a bubble column that pushes you up at about 14 blocks a second. Bubble columns only form through water source blocks, so every block of the left shaft needs its own source. The doors keep the water in. To go down, walk into the right shaft at the top: you fall into one block of water at the bottom, which stops all fall damage.',
   steps:[
     ['Build the floor with soul sand under the left shaft (layer 1).',0],
     ['Build the walls one layer at a time. In every layer of the left shaft, pour a water bucket against the inside of the wall so each block is a source (layers 2 to 11).',1],
     ['Put a door in front of each shaft at the bottom (layers 2 and 3), and pour one water source at the bottom of the right shaft to land in.',1],
     ['Build the top floor (layer 11) and the walls around the top openings (layers 12 and 13).',10],
     ['Go through the left door to go up. At the top, step into the right shaft to drop back down.',0]
   ],
   notes:[
     'If the bubbles stop partway up, that block isn\'t a source. Pour a new bucket there, or plant kelp in the water and break it, which turns the water into sources.',
     'A magma block column also takes you down, but at about 6 blocks a second, and the magma at the bottom burns you while you stand on it. The drop is faster and safe.',
     'You can breathe in a bubble column, so it can be as tall as you like: add one shaft layer for each extra block of height.',
     'The same water model the farms use checked that every block of the up shaft is a source and no water can escape. It hasn\'t been built in a real world yet.'
   ]},
  {id:'railgun',kind:'weapon',name:'TNT railgun',makes:'Fires a TNT in a dead straight line to blow up whatever is 50 to 110 blocks away',level:'Advanced',rate:'One press of the button per shot. Long barrel: lands about 70 to 110 blocks away. Short barrel: about 50 to 65.',
   build:buildRailgun,
   options:[{key:'long',label:'Long barrel: 11 dispensers instead of 7, for a much longer shot',def:true}],
   hints:{dispenser:'Facing into the channel, the way the arrow shows. Fill it with TNT: it fires one each time you press the button.',glass:'Keeps the charges down in the water so none can hop out and blow up the cannon. Next to the shot it keeps the shot dead straight.',slab:'A bottom slab. The water stops against it, and the shot sits on the one at the front.',tnt:'The shot. Put one TNT block on top of the front slab before each shot.',water:'One water bucket at the back of the channel. It flows to the front by itself, and that flow carries the charges forward.',repeater:'The arrow shows where the signal goes. Set every one to the longest delay (use it 3 times): together they give the charges a head start.',dust:'One redstone per spot. On top of the dispensers it fires them; the last two light the shot.',solid:'Any full block that isn\'t glass. The one next to the shot is what lights it, so it must be a normal block like stone.',button:'On top of the pillar at the back. Press it to fire.',keep:'Leave this clear: the shot flies out this way.'},
   where:'On flat open ground or a hilltop, pointing at what you want to hit, with nothing in the way for 150 blocks. The plan fires east: build the whole thing turned to face your target. Not next to your base, and never with anyone standing in front.',
   how:'Press the button and every dispenser fires a lit TNT into a water channel. The water carries these charges to the front, where they sit just behind and below the shot: a TNT block you put on the slab. Eight repeaters (3.2 seconds) later the shot is lit too, drops onto the slab and sits there. When the charges blow, they are in water, so they break nothing, but the blast still throws the lit shot forward and up. It flies for about 3 seconds and explodes where it lands. Glass over the channel keeps the charges in the water, and the blocks on either side of the slab keep the shot straight.',
   steps:[
     ['Lay the floor (layer 1): a full 9 by 4 floor of solid blocks. Build on flat ground, pointing the front (east end) at your target.',0],
     ['Barrel (layer 2): the solid blocks along the north edge and round the back, the dispensers on both sides of the channel facing into it, and the back dispenser facing the front. Put a bottom slab on each side of the front water spot and one at the very front. Pour one bucket of water into the back of the channel and let it flow to the front.',1],
     ['Wiring (layer 3): glass over every water spot, redstone dust on top of all the dispensers and round the back, the back pillar block, and the solid block and glass either side of the shot spot. Along the north edge: a repeater pointing north out of the pillar, dust at the corner, the repeaters pointing east, and dust at the far end. Set every repeater to 4 ticks.',2],
     ['Top (layer 4): the button on top of the back pillar, and redstone dust on top of the block next to the shot spot.',3],
     ['Fill every dispenser with TNT. Each shot uses one from each.',1],
     ['To fire: put one TNT on the front slab (layer 3 shows the spot), stand behind the cannon or off to the side, and press the button. About 7 seconds later the shot blows up far away. Wait until it has gone off before you load the next one.',2]
   ],
   notes:[
     'Not tested in-game yet: try it in a creative copy of your world first. Two simulations checked it: the redstone one (every dispenser fires at the same moment, the shot is lit 3.2 seconds later and nothing lights it early) and a TNT flight model. Bedrock\'s exact TNT physics aren\'t published, so the flight model uses Java\'s and runs every version of the unclear parts: how far a dispenser makes TNT hop, how hard water pushes, and whether the charges go off together or one by one. In every run all the charges blew up inside the water.',
     'In the simulation the long barrel lands the shot about 70 to 110 blocks away (most runs 80 to 100), the short barrel about 50 to 65, and both stay within about a block of straight ahead. Bedrock may well throw it a bit shorter or longer, so watch where the first shot lands. Now and then it bursts in the air just before it comes down.',
     'Why it isn\'t a Java railgun: the Java ones run on TNT duplication and exact tick tricks, and Bedrock has no TNT duplication, so those builds don\'t work here. This is a Bedrock water cannon built to shoot straight.',
     'Never press the button with empty dispensers while a shot is loaded. The shot gets lit with nothing to throw it, and it blows up the front of the cannon.',
     'The charges blow up in water, so they can\'t break the cannon, and Bedrock doesn\'t hurt you with a blast that goes off in water. You still get knocked back if you stand right next to it.',
     'For a shorter shot, leave some dispensers empty: fewer charges, less push. It can\'t be turned once it\'s built, so build it facing what you want to hit. A hill in the way stops the shot early, and a shot that lands in water breaks nothing.',
     'Ammo: the long barrel uses 12 TNT a shot (11 charges and the shot), the short one 8. A full dispenser holds 576 TNT, so it fires a long time before you refill.',
     'TNT is 5 gunpowder and 4 sand. Creepers drop the gunpowder, and the mob farm on this page collects it for you.'
   ]},
  {id:'tntrod',kind:'weapon',name:'TNT fishing rod',makes:'Cast a fishing rod and a ring of TNT rains down where the bobber lands',level:'Medium',rate:'Every cast: 21 TNT (9 with the smaller strike), blowing up 4 seconds after the bobber lands',
   build:buildTntRod,
   options:[{key:'big',label:'Big strike: 21 TNT in two rings (off: 9 TNT in one ring)',def:true}],
   hints:{cmdr:'Block 1. Tap it, set it to Repeat, Unconditional, Needs Redstone, and paste in command 1 from the list below.',cmdc:'Tap it, set it to Chain, Unconditional, Always Active, and paste in its command from the list below. Its arrow must point into the next block.',lever:'On top of the repeating command block. On = the rod is armed, off = normal fishing.',keep:'Leave this empty: the last block points here.'},
   where:'Anywhere in a world with cheats on. The command blocks do their work in the background, so tuck them away, for example under your base, and make that spot a ticking area so they keep working wherever you go.',
   how:'This is the "orbital strike" fishing rod that Wemmbu and FlameFrags made famous, rebuilt with Bedrock commands. A repeating command block checks every tick for a fishing bobber that has landed on a block or in water near a player with the nuke tag. The chain of command blocks behind it then summons lit TNT 20 blocks above that bobber: one in the middle and rings around it. The TNT falls, lands about 2 seconds later and blows up 4 seconds after the bobber landed. The last block marks that bobber as done, so each cast strikes once.',
   steps:[
     ['Turn on Activate Cheats in the world\'s settings. That switches achievements off in that world for good, so use a copy of your world if you care about them.',0],
     ['Switch to creative with /gamemode creative (you can only place and set up command blocks in creative). Get the blocks: /give @s repeating_command_block and /give @s chain_command_block 22 (10 for the smaller strike).',0],
     ['Place the row (layer 1): the repeating command block first, then the chain command blocks, with every arrow pointing east into the next block. A command block points back at you as you place it, so stand on the east side of each spot and look west.',0],
     ['Tap each block and set it up from the Commands list below: block 1 is Repeat, Unconditional, Needs Redstone; every other block is Chain, Unconditional, Always Active. Paste in each command with its Copy button.',0],
     ['Put the lever on top of block 1 (layer 2) and switch it on.',1],
     ['Stand on the row and type /tickingarea add circle ~ ~ ~ 1 tntrod, so it keeps running when you are far away. Then go back to survival if you like (/gamemode survival).',0],
     ['Arm yourself with /tag @s add nuke. Cast your fishing rod as far as you can, and step back: the outer ring lands about 8 blocks from the bobber. To fish normally again, flip the lever off or type /tag @s remove nuke.',0]
   ],
   notes:[
     'Not tested in-game yet: try it in a creative copy first. The commands are written for Bedrock 26.x (the newer execute with as, at, unless block and run), and a check here makes sure each one is well formed, the chain runs in order and the TNT lands before it blows. If nothing happens, check that cheats are on, /gamerule commandblocksenabled true, the lever is on, every chain block says Always Active and every arrow points down the row.',
     'There is no survival way to do this in Bedrock. The Java "orbital strike cannon" is a giant redstone machine that runs on TNT duplication and Java chunk loading tricks, which Bedrock doesn\'t have, so on Bedrock it takes command blocks.',
     'The big strike blows a crater about 20 blocks across, the smaller one about 15. TNT that lands in water breaks nothing, so a cast into the sea only makes a splash.',
     'You are in range: the outer ring lands about 8 blocks from the bobber and TNT hurts you up to about 8 blocks away. Cast far, then back off during the 4 seconds before it goes off. Blast Protection armor helps.',
     'Only bobbers within 64 blocks of a player with the nuke tag set it off, so friends far away can still fish normally. A friend fishing right next to you would set it off too.',
     'Want it bigger? Add more chain blocks before the last one, each with a summon command like the others but different numbers after the ~ (sideways east and south of the bobber). Every block adds one TNT. A few hundred TNT at once can make Bedrock lag badly.',
     'Bedrock calls the type Repeat in the command block screen. The blocks from /give already have the right type, so you only need to set Unconditional and Needs Redstone or Always Active.'
   ]}
];

/* ---------- Java Edition ----------
   Each build's Java status, shown when the page is switched to Java:
   s: 'same' (works as drawn), 'changed' (same plan, build it differently), 'java' (its own Java plan),
   'bedrock' (Bedrock only). why: one line on the status. The rest replace the Bedrock text where Java
   differs. The redstone builds marked 'same' or 'java' pass the redstone model with Java's rules too
   (t.js checks that). */
const JAVA_SIM="A redstone simulation of Java's rules checked it too: quasi-connectivity, how Java dust only powers what it points at, and sticky pistons dropping their block on very short pulses.";
const JAVA={
  iron:{s:'java',build:buildIronJava,
    why:"Java has its own plan here. Java villagers don't use Bedrock's 20-bed village rule: they call a golem when they're scared, so this version is 3 villagers on beds and a zombie they can see.",
    rate:"About 300 to 400 iron ingots an hour (my estimate from Java's summoning rules: one golem every 35 to 45 seconds)",
    where:"Somewhere flat and open, at least 100 blocks from any village, bed or other villager. Clear trees and buildings for 10 blocks around it, and light up the ground under the platform so no mobs spawn there.",
    how:"Three villagers stand on their beds in a sealed glass pod, and a zombie in the cell next to them stares at them through a slot. In Java, scared villagers that slept in the last 20 minutes call an iron golem every few seconds, as long as 3 of them are together and none has seen a golem in the last 30 seconds. The golem appears within 8 blocks sideways of a villager. Golems can't spawn on glass in Java, so the only place one fits is the water platform under the pod: the water carries it to the hole in the middle, and it drops onto hoppers with its head in lava.",
    hints:{zombie:"One zombie stands here, a block higher than the villagers. Give it a name tag so it never despawns.",keep:"Leave this empty. In layer 13 it's the slot the villagers look through at the zombie, so no glass there either.",bed:"Any color. The arrow points from the foot to the pillow. Each villager claims one.",glass:"Golems can't spawn on glass in Java, so the pod, the cell and the roof are all glass.",solid:"Any full block. The one over the zombie keeps the sun off it."},
    steps:[
      ["Build the hoppers, chest and the shaft ring (layers 1 to 5). Point every hopper the way its arrow shows.",0],
      ["Put the four signs on the shaft walls, then pour lava on top of them (layers 3 and 4).",2],
      ["Build the 20 by 20 platform with the 2 by 2 hole over the shaft (layer 6).",5],
      ["Build the rim with fences on top, then pour water into every spot along the inside of the rim (layers 7 and 8). The water should stop one block short of the hole.",6],
      ["Leave layer 9 empty: golems are almost 3 blocks tall.",8],
      ["Build the glass floor (layer 10), the 3 beds and the glass walls (layers 11 to 13). Leave the 3-wide slot in layer 13 open, and leave one wall of the pod open for now.",9],
      ["Bring in 3 villagers (minecarts on a ramp work well) and close the pod. Each one should claim a bed.",10],
      ["Get a zombie into its cell (lure it in at night, or bring it in a boat or minecart), name-tag it, and close the cell.",11],
      ["Roof it all with glass, with one solid block right over the zombie so the sun can't burn it, and a glass block on top of that (layers 14 and 15).",13],
      ["Golems start once the villagers have slept in their beds, so the first ones come after the first night.",13]],
    notes:[
      "The villagers must see the zombie through open air, so keep the slot clear. They can't climb through a gap 1 block high, and the zombie can't reach them from 3 blocks away.",
      "Villagers only call golems if they slept in the last 20 minutes. If golems stop coming, check at night that all 3 lie down in their beds. If the zombie keeps them awake, cover the slot at dusk and open it again in the morning.",
      "The game must be on Easy or harder: on Peaceful the zombie disappears.",
      "Golems can't drown and take no fall damage, so the lava does the work. The drops land at their feet, below the lava.",
      "A golem the villagers can see (up to 16 blocks away) stops new ones for 30 seconds, so keep other golems and villagers well away. That pause is what sets the rate.",
      "You only need to be within your simulation distance for it to run. Stand by the chest.",
      "A check here made sure golems can only land in the water (in at least 92% of tries; the rest fail and the villagers try again), that every villager can see the zombie and that nobody can get out. It hasn't been built in a real world yet."]},
  mob:{s:'changed',
    why:"The plan works in Java, but Java mobs spawn anywhere dark up to 128 blocks from you, so where you build it matters more.",
    rate:"Depends on the mob cap and how dark everything within 128 blocks of you is",
    where:"High in the sky over the ocean, with your spot at a height of 200 or more so the sea floor is over 128 blocks away, or somewhere with every cave and dark spot within 128 blocks lit up. Then mobs only spawn in the dark room.",
    keep:[0,1,2,3],
    notes:["Mobs spawn at least 24 blocks from you, and your spot is 24 blocks below the spawning floors. In Java they also spawn as far as 128 blocks away, and every one out there takes a place in the mob cap.",
      "Java mobs more than 32 blocks from you can vanish at random. Every floor is within 29 blocks of your spot, so they don't. With the kill option some floors are up to 35 away, so a few vanish before they drop.",
      "Light up any caves within 128 blocks, or they use up the mob cap."]},
  pumpkin:{s:'same',
    why:"It grows about 3 times faster than in Bedrock, because Java gives every block 3 random ticks for each one Bedrock gives.",
    rate:"About 20 pumpkins or 100 melon slices an hour (estimated from Java's growth rules)"},
  cane:{s:'same',
    why:"It grows about 3 times faster than in Bedrock, because Java gives every block 3 random ticks for each one Bedrock gives.",
    rate:"About 33 sugar cane an hour, or 45 with the hopper minecarts (Java cane grows about 3 times faster than Bedrock's)",
    keep:[0,2],notes:["In Java each cane makes about 3 pieces an hour. They stack: build another on top for more."]},
  bone:{s:'bedrock',
    why:"Bedrock only: in Java, bone meal on a one-block flower does nothing, so this farm can't work there. There's no Java bone meal farm I could check that makes more than it uses: bone meal on Java grass gives back only about half of what it costs in flowers, and Java moss farms need a TNT duplicator to break the moss automatically. The best Java source is skeleton bones: build the Mob and XP farm and send its bones through the Crafter chain set up for bones, so each bone makes 3 bone meal. A composter by the Sugar cane or Pumpkin farm also turns spare crops into bone meal, about 1 for every 11 to 14 crops."},
  fish:{s:'java',build:buildFishJava,
    why:"Java has its own plan here. Java only lets treasure like enchanted books come up in open water, so the hut looks out over a 7 by 7 pool, 2 deep, instead of Bedrock's single block of water.",
    rate:"About 7 to 9 enchanted books an hour with Luck of the Sea III and Lure III, about 1.5 with a plain rod (my estimate from Java's fishing timer and loot table)",
    where:"Anywhere, in any biome: a jungle changes the fish and junk you catch, not the treasure. Build it on flat ground with open sky over the pool, and light up the ground around it so mobs don't gather.",
    how:"You stand on a hopper in a small glass hut and fish through a window into the pool in front of you. Java only counts a catch as open water, and only then lets treasure like enchanted books come up, if the 5 by 5 square around the bobber is still water for 2 blocks down and open air for 2 blocks up. A 7 by 7 pool gives you a 3 by 3 target in the middle. Catches go into your inventory; once it's full they drop onto the hopper under you and flow into the chest behind you. Glass walls, a door and a slab roof keep mobs off you, so you can fish right through the night.",
    hints:{water:"Still water only: every block of the pool must be a source, with no flowing water.",stand:"You stand here, on the hopper, facing north at the pool.",keep:"Leave this empty: it's the window you cast through, or the air on top of the chest so it opens.",glass:"So you can watch the bobber and see out. Mobs can't spawn on glass.",hopper:"Point it the way the arrow shows (crouch and click the next block). Both point south, toward the chest.",door:"A wooden door on the east side of your spot. Zombies can break wooden doors on Hard, so close it behind you, or use an iron door with a button inside and out."},
    steps:[
      ["Dig the pool 7 by 7 and 2 deep (layers 1 and 2), leaving the ground around it as the rim. Fill both layers with still water: put buckets in a checkerboard on the bottom layer and the gaps fill in, then do the same on the top layer. Every block must be a source.",0],
      ["Hut floor (layer 2): the two hoppers under your spot and behind it, both pointing south, the double chest at the back, and solid blocks beside them.",1],
      ["Walls (layers 3 and 4): glass around your spot with a wooden door on the east side. In layer 4, leave the window in front of your face open: you cast through it.",2],
      ["Roof the hut with bottom slabs (layer 5). Nothing goes over the pool.",4],
      ["Stand on the front hopper facing north, cast straight ahead so the bobber lands 4 to 6 blocks out and no more than 1 block to either side, and reel in when it dips.",2]],
    notes:[
      "Open water is checked on every catch. If the bobber lands near the edge of the pool, or anything (a block, a boat, flowing water) is within 2 blocks of it, that catch can't be treasure and junk comes up instead.",
      "Odds of an enchanted book on each catch in open water, from Java's loot tables: 1 in 120 with a plain rod, 1 in 85 with Luck of the Sea I, 1 in 65 with II and 1 in 53 with III. Lure doesn't change what you catch, only how fast fish bite.",
      "A fished book is like one from a level 30 enchanting table, except it can also be a treasure enchantment like Mending or Frost Walker. Fished bows and rods come enchanted too.",
      "Put Luck of the Sea III, Lure III, Unbreaking III and Mending on your rod (the Anvil tab in the toolkit works out the cheapest order). A plain Java rod lasts only 64 catches, but fishing gives XP, so a Mending rod repairs itself as you fish.",
      "Keep the pool open to the sky: with a block over the bobber, fish take about twice as long. Rain speeds fishing up a little.",
      "For a long session, fill every empty inventory slot with a full stack of something (cobblestone works). Then every catch, books included, drops onto the hopper and goes into the chest.",
      "Want the books on their own? Run the chest into the Item sorter (under Redstone builds) with filters for cod, salmon, pufferfish and tropical fish. The fish go to their own chests, and books, other treasure and junk end up in its overflow chest.",
      "For one exact book like Mending, a librarian villager is usually quicker: breaking and replacing its lectern rerolls the book, and the Trades tab in the toolkit checks the price.",
      "Java does have AFK fishing machines, but this plan is for fishing by hand. A check here made sure the middle 3 by 3 of the pool counts as open water and that the hopper leads to the chest. It hasn't been built in a real world yet."]},
  fly:{s:'same',why:"Works the same in Java. A simulation of Java's piston and observer rules checked it: it kept going for the whole 99-block test and stopped at obsidian.",
    drop:[0],notes:["Java sticky pistons let go of their block on a very short pulse, but only a block they pushed on the way out. This sticky piston reaches into the empty gap and grabs the back half, so it keeps hold and pulls it along. Java observers also fire when a piston moves them, which is what keeps it going.","A simulation of Java's piston and observer rules checked it moves and stops at obsidian. It hasn't been built in a real world yet, so try it in a creative copy first."]},
  bore:{s:'bedrock',
    why:"Bedrock only: it's akimitsu64's Bedrock design, and whether it survives its own TNT depends on how Bedrock explosions work, which I can't check for Java. Java tunnel bores are built around TNT duplication instead. Without one, the quickest Java way to find ancient debris is the same spot, Y 15 in the Nether, blasting long tunnels with TNT or beds: a bed explodes when you try to sleep in the Nether, and neither TNT nor beds can break ancient debris."},
  door2:{s:'same',why:"Works the same in Java. "+JAVA_SIM,
    drop:[1,4],notes:["Each torch powers the bottom piston next to it and the block above it, and that block powers the top piston, so it doesn't need Java's quasi-connectivity.",JAVA_SIM+" It hasn't been built in a real world yet, so try it in a creative copy first."]},
  jeb:{s:'same',why:"Works in Java too. "+JAVA_SIM,
    drop:[0,5],notes:["This version gives every piston its own power, which is what makes it work in Bedrock. In Java, quasi-connectivity also powers each lower back piston from the one above it, so they pull back together: still 0.7 seconds before the side pistons move.",JAVA_SIM+" It hasn't been built in a real world yet, so try it in a creative copy first."]},
  halfjeb:{s:'same',why:"Works in Java too. "+JAVA_SIM,
    drop:[0,4],notes:["This is the 1 wide \"half Jeb door\", with every piston powered on its own. In Java, quasi-connectivity also powers the lower back piston from the one above it, so they pull back together.",JAVA_SIM+" It hasn't been built in a real world yet, so try it in a creative copy first."]},
  door3:{s:'bedrock',
    why:"Bedrock only: its middle column rides on 2 sticky pistons stacked on top of each other. In Java, quasi-connectivity switches on the lower one whenever the upper one gets power, so the middle column keeps bouncing instead of staying down. A Java version would have to time its pistons around block updates, which my redstone simulation can't check reliably, so there's no Java plan for it. The Vault door (a flush 2 by 2) and the Jeb door were checked and work in Java."},
  vault:{s:'same',why:"Works the same in Java. "+JAVA_SIM,
    how:"The door is a panel: 4 door blocks with 4 slime blocks stuck to their back. When it opens, a sticky piston behind the panel pulls it 1 block into the wall. Then 2 sticky pistons in a row in the wall beside it (a double piston extender) pull it 2 blocks sideways into a hidden pocket, and the back piston rides along stuck to the slime. Closing runs the other way: the panel slides back across and the back piston pushes it out flush. An observer gives the front side piston the extra push it needs to grab the panel a second time; that push lasts at least 0.4 seconds, long enough that a Java sticky piston keeps hold of its block. A copper bulb remembers whether the door is open, and a delay line under the room runs the 3 stages in order.",
    drop:[4],notes:[JAVA_SIM+" It hasn't been built in a real world yet, so try it in a creative copy first."]},
  lock:{s:'same',why:"Works the same in Java. "+JAVA_SIM,
    drop:[4],notes:[JAVA_SIM+" It tried all 16 lever settings and the inside button. It hasn't been built in a real world yet, so try it in a creative copy first."]},
  hatch:{s:'java',build:()=>buildHatch({java:true}),
    why:"Java has its own version: Bedrock's line of dust bends into the pistons beside it, Java's doesn't, so in Java the dust runs along the back of the bench and powers the blocks behind the pistons. "+JAVA_SIM,
    how:"Three sticky pistons under the bench hold the hatch blocks in the floor. A redstone torch powers the bench block above it, that powers the line of dust along the back of the bench, and the dust powers the blocks behind the pistons. A copper bulb under the bench remembers whether the stairs are open. When a button lights it, a comparator switches the torch off, and the pistons pull the hatch blocks in under the bench. The lower button is on the stairwell wall and reaches the bulb through two dust under the hatch.",
    steps:[
      ["Dig the stairwell along row 4: 1 block wide, dropping 1 block for every block east, with the landing at the bottom (layers 1 to 5). Place the stairs facing uphill (west) and the landing floor. Put blocks under the two dust spots (layer 4, row 3, columns 5 and 6).",0],
      ["Layer 5, just under the floor: blocks along row 1 (columns 2 to 7), and under the comparator and bulb spots (row 3, columns 3 and 4). Leave row 2 empty in columns 5 and 6. Put redstone dust in row 3, columns 5 and 6, a block in column 7, and the lower button on its south face.",4],
      ["Layer 6, the floor: solid blocks along row 1 from column 2 to 7 (the dust goes on top of them). In row 2: the torch in column 2, a block in column 3, an empty spot in column 4, and the three sticky pistons facing south. In row 3: the block the torch hangs on, the comparator pointing west, the copper bulb, and the three hatch blocks in front of the pistons. Leave the hatch opening (row 4, columns 5 to 7) empty for now.",5],
      ["Layer 7: the bench over the mechanism (rows 2 and 3, columns 1 to 8, and both ends of row 1), redstone dust along row 1 from column 2 to 7, and the upper button on the bench's front face in column 4.",6],
      ["The pistons push the hatch shut as soon as the torch goes in. Press either button to open or close it.",5]],
    drop:[4],notes:["The dust shows along the back of the bench. Put a row of blocks on top of it if you'd rather hide it: that doesn't change anything.",JAVA_SIM+" It hasn't been built in a real world yet, so try it in a creative copy first."]},
  sorter:{s:'same',why:"Works the same in Java. "+JAVA_SIM,
    drop:[5,6],notes:["Java's hoppers keep strictly to their order, and this filter design is the classic Java one, so items shouldn't slip past. Check the overflow chest now and then anyway.",JAVA_SIM+" It sent 427 mixed items through with nothing in the wrong chest. It hasn't been built in a real world yet, so try it in a creative copy first."]},
  autocraft:{s:'same',why:"Works the same in Java. "+JAVA_SIM,
    drop:[3,6],notes:[JAVA_SIM+" It never crafts early and handles 2 by 2 recipes with switched-off slots. It hasn't been built in a real world yet, so try it in a creative copy first."]},
  chain:{s:'same',why:"Works the same in Java. "+JAVA_SIM,
    drop:[2,4],notes:[JAVA_SIM+" It ran 200 gold nuggets and 64 bones through with every craft full. It hasn't been built in a real world yet, so try it in a creative copy first."]},
  filtercraft:{s:'same',why:"Works the same in Java. "+JAVA_SIM,
    drop:[4,5,6],notes:["Java's hoppers keep strictly to their order, so items shouldn't slip past the filter. Anything that does ends up in the overflow chest, never in the crafter.",JAVA_SIM+" It sent 192 iron ingots and 35 poppies through: 21 iron blocks, every poppy in the overflow chest. It hasn't been built in a real world yet, so try it in a creative copy first."]},
  elevator:{s:'same',why:"Works the same in Java: soul sand makes the same bubble column, and doors hold the water in the same way."},
  railgun:{s:'same',
    why:"Should work the same in Java. The TNT flight model already uses Java's published TNT physics, and the redstone checks pass with Java's rules too.",
    drop:[0,1,2,4],notes:[
      "Not tested in-game yet: try it in a creative copy of your world first. Two simulations checked it: the redstone one, with Java's rules (every dispenser fires at the same moment, the shot is lit 3.2 seconds later and nothing lights it early), and a TNT flight model built on Java's published TNT physics, run with every version of the parts that are hard to pin down. In every run all the charges blew up inside the water.",
      "In the simulation the long barrel lands the shot about 70 to 110 blocks away (most runs 80 to 100), the short barrel about 50 to 65, and both stay within about a block of straight ahead. Now and then it bursts in the air just before it comes down.",
      "This is a water cannon built to shoot straight. Java's big railguns and orbital cannons run on TNT duplication and exact tick timing, and are a different kind of machine.",
      "The charges blow up in water, so they can't break the cannon, but in Java a blast in water still hurts anyone close by. Stand back by the button."]},
  tntrod:{s:'java',build:o=>buildTntRod(Object.assign({},o,{java:true})),
    why:"Java has its own commands here: the same machine, with Java's names (fishing_bobber, distance=..64) and Java's steps for cheats and keeping the chunk loaded.",
    where:"Anywhere in a world with cheats on. The command blocks do their work in the background, so tuck them away, for example under your base, and force-load that chunk so they keep working wherever you go.",
    how:"This is the \"orbital strike\" fishing rod that Wemmbu and FlameFrags made famous, built with commands. A repeating command block checks every tick for a fishing bobber that has landed on a block or in water near a player with the nuke tag. The chain of command blocks behind it then summons lit TNT 20 blocks above that bobber: one in the middle and rings around it. The TNT falls, lands about 2 seconds later and blows up 4 seconds after the bobber landed. The last block marks that bobber as done, so each cast strikes once.",
    hints:{cmdr:"Block 1. Right-click it, set it to Repeat, Unconditional, Needs Redstone, and paste in command 1 from the list below.",cmdc:"Right-click it, set it to Chain, Unconditional, Always Active, and paste in its command from the list below. Its arrow must point into the next block.",lever:"On top of the repeating command block. On = the rod is armed, off = normal fishing.",keep:"Leave this empty: the last block points here."},
    steps:[
      ["Use a world with cheats on: in singleplayer, Open to LAN and turn Allow Cheats on, or make the world with cheats. On a server, enable-command-block must be true in server.properties and you need to be an operator.",0],
      ["Switch to creative with /gamemode creative (only creative players can set up command blocks). Get the blocks: /give @s repeating_command_block and /give @s chain_command_block 22 (10 for the smaller strike).",0],
      ["Place the row (layer 1): the repeating command block first, then the chain command blocks, with every arrow pointing east into the next block. A command block points back at you as you place it, so stand on the east side of each spot and look west.",0],
      ["Right-click each block and set it up from the Commands list below: block 1 is Repeat, Unconditional, Needs Redstone; every other block is Chain, Unconditional, Always Active. Paste in each command with its Copy button.",0],
      ["Put the lever on top of block 1 (layer 2) and switch it on.",1],
      ["Stand on the row and type /forceload add ~ ~, so the chunk keeps running when you are far away. Then go back to survival if you like (/gamemode survival).",0],
      ["Arm yourself with /tag @s add nuke. Cast your fishing rod as far as you can, and step back: the outer ring lands about 8 blocks from the bobber. To fish normally again, flip the lever off or type /tag @s remove nuke.",0]],
    drop:[0,1,5,6],notes:[
      "Not tested in-game yet: try it in a creative copy first. The commands use Java's names (fishing_bobber and distance=..64), and a check here makes sure each one is well formed, the chain runs in order and the TNT lands before it blows. If nothing happens, check that cheats are on, the lever is on, every chain block says Always Active and every arrow points down the row.",
      "Want it bigger? Add more chain blocks before the last one, each with a summon command like the others but different numbers after the ~ (sideways east and south of the bobber). Every block adds one TNT. A few hundred TNT at once can make the game lag badly.",
      "Java's survival \"orbital strike cannon\" is a giant redstone machine built on TNT duplication and chunk loading; this command version does the same job in a few blocks."]}
};
for(const f of FARMS){ const j=JAVA[f.id]; if(!j) continue;
  if(j.keep||j.drop){ const base=j.keep?j.keep.map(i=>f.notes[i]):f.notes.filter((n,i)=>!j.drop.includes(i)); j.notes=base.concat(j.notes||[]); }
  f.java=j; }

const FS_JAVA=typeof document!=='undefined'&&document.documentElement.getAttribute('data-edition')==='java';
/* The plan for a farm: Java gets its own version where the build has one (f.java.build). */
function farmBuild(f,opts,java){ const o={}; (f.options||[]).forEach(p=>o[p.key]=opts&&p.key in opts?opts[p.key]:p.def);
  if(java===undefined) java=FS_JAVA; return java&&f.java&&f.java.build?f.java.build(o):f.build(o); }

if(typeof module!=='undefined') module.exports={BLOCKS,DIRS,DIR_NAME,OPP,FARMS,vol,at,put,inb,isAir,isFull,step,buildIron,buildIronJava,buildMob,buildPumpkin,buildCane,buildBone,buildFish,buildFishJava,FISH_LOOT,bookChance,FISH_LOOT_JAVA,bookChanceJava,openWater,buildFly,buildBore,AKI_BORE,buildDoor2,buildJeb,buildDoor3,buildVault,buildLock,buildHatch,buildSorter,buildCrafter,buildChain,buildFilterCrafter,buildElevator,buildRailgun,buildTntRod,rodCommands,ROD_RINGS,ROD_HEIGHT,LOCK_CODE,SORT_ITEMS,FILTER_ITEM,waterFlow,fireObserver,cellsOf,followHopper,materials,rawCost,layerGroups,layerCounts,ironSpawnCover,javaGolemSpawns,farmBuild,FS_JAVA};
