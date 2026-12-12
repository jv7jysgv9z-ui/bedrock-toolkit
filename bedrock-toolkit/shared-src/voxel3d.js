/* ---------- 3D block view (WebGL) ----------
   Draws a box of blocks with the textures from blocktex.js: hidden faces are skipped, corners get
   soft shadows (ambient occlusion), leaves and glass are see-through, water is clear.
   Turn: drag. Pan: right-drag or Shift+drag. Zoom: wheel or pinch. Move: W A S D, Q and E. */
const V3D=(()=>{
'use strict';
const CS=16; // columns per mesh chunk
const SH={top:1,bottom:.52,ew:.74,ns:.86};
// faces: normal, 4 corners (outside view, counter-clockwise), shade, texture slot
const FACES=[
  {n:[0,1,0],c:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]],sh:SH.top,t:'top'},
  {n:[0,-1,0],c:[[0,0,1],[0,0,0],[1,0,0],[1,0,1]],sh:SH.bottom,t:'bottom'},
  {n:[1,0,0],c:[[1,1,1],[1,0,1],[1,0,0],[1,1,0]],sh:SH.ew,t:'side'},
  {n:[-1,0,0],c:[[0,1,0],[0,0,0],[0,0,1],[0,1,1]],sh:SH.ew,t:'side'},
  {n:[0,0,1],c:[[0,1,1],[0,0,1],[1,0,1],[1,1,1]],sh:SH.ns,t:'side'},
  {n:[0,0,-1],c:[[1,1,0],[1,0,0],[0,0,0],[0,1,0]],sh:SH.ns,t:'side'}];
const AO=[.5,.68,.84,1];

/* ---------- small matrix kit ---------- */
function persp(f,a,n,fa){ const t=1/Math.tan(f/2); return [t/a,0,0,0, 0,t,0,0, 0,0,(fa+n)/(n-fa),-1, 0,0,2*fa*n/(n-fa),0]; }
function lookAt(e,c,u){ let z=[e[0]-c[0],e[1]-c[1],e[2]-c[2]]; let l=Math.hypot(...z); z=z.map(v=>v/l);
  let x=[u[1]*z[2]-u[2]*z[1],u[2]*z[0]-u[0]*z[2],u[0]*z[1]-u[1]*z[0]]; l=Math.hypot(...x)||1; x=x.map(v=>v/l);
  const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
  return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1]; }
function mmul(a,b){ const o=new Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++){ let s=0; for(let k=0;k<4;k++) s+=a[k*4+j]*b[i*4+k]; o[i*4+j]=s; } return o; }
function inv(m){ const a=m, o=new Array(16);
  const b00=a[0]*a[5]-a[1]*a[4], b01=a[0]*a[6]-a[2]*a[4], b02=a[0]*a[7]-a[3]*a[4], b03=a[1]*a[6]-a[2]*a[5], b04=a[1]*a[7]-a[3]*a[5], b05=a[2]*a[7]-a[3]*a[6],
        b06=a[8]*a[13]-a[9]*a[12], b07=a[8]*a[14]-a[10]*a[12], b08=a[8]*a[15]-a[11]*a[12], b09=a[9]*a[14]-a[10]*a[13], b10=a[9]*a[15]-a[11]*a[13], b11=a[10]*a[15]-a[11]*a[14];
  let d=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06; if(!d) return null; d=1/d;
  o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*d; o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*d; o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*d; o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*d;
  o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*d; o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*d; o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*d; o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*d;
  o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*d; o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*d; o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*d; o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*d;
  o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*d; o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*d; o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*d; o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*d; return o; }
function xf(m,p){ const x=p[0],y=p[1],z=p[2]; const w=m[3]*x+m[7]*y+m[11]*z+m[15]; return [(m[0]*x+m[4]*y+m[8]*z+m[12])/w,(m[1]*x+m[5]*y+m[9]*z+m[13])/w,(m[2]*x+m[6]*y+m[10]*z+m[14])/w,w]; }

/* ---------- growable vertex buffers ---------- */
function buf(){ return {v:new Float32Array(8*4096),i:new Uint32Array(6*1024),nv:0,ni:0}; }
function quad(B,P,U,C,flip){
  if((B.nv+4)*8>B.v.length){ const t=new Float32Array(B.v.length*2); t.set(B.v); B.v=t; }
  if(B.ni+6>B.i.length){ const t=new Uint32Array(B.i.length*2); t.set(B.i); B.i=t; }
  const b=B.nv;
  for(let k=0;k<4;k++){ const o=(b+k)*8; B.v[o]=P[k][0]; B.v[o+1]=P[k][1]; B.v[o+2]=P[k][2]; B.v[o+3]=U[k][0]; B.v[o+4]=U[k][1]; B.v[o+5]=C[k][0]; B.v[o+6]=C[k][1]; B.v[o+7]=C[k][2]; }
  const I=B.i, n=B.ni; if(flip){ I[n]=b+1; I[n+1]=b+2; I[n+2]=b+3; I[n+3]=b+1; I[n+4]=b+3; I[n+5]=b; } else { I[n]=b; I[n+1]=b+1; I[n+2]=b+2; I[n+3]=b; I[n+4]=b+2; I[n+5]=b+3; }
  B.nv+=4; B.ni+=6;
}

function create(canvas,opts){
  opts=opts||{};
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false})||canvas.getContext('webgl',{antialias:true,alpha:false});
  if(!gl) return null;
  const GL2=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext;
  if(!GL2&&!gl.getExtension('OES_element_index_uint')) return null;
  const sh=(t,s)=>{ const o=gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog=(vs,fs)=>{ const p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,vs)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
  const PB=prog(`attribute vec3 p;attribute vec2 u;attribute vec3 c;uniform mat4 m;varying vec2 vu;varying vec3 vc;varying float vd;void main(){vec4 q=m*vec4(p,1.);gl_Position=q;vu=u;vc=c;vd=q.w;}`,
    `precision mediump float;uniform sampler2D t;uniform vec3 fc;uniform vec2 fg;uniform float cut;uniform float al;varying vec2 vu;varying vec3 vc;varying float vd;
     void main(){vec4 x=texture2D(t,vu);if(x.a<cut)discard;float f=clamp((vd-fg.x)/(fg.y-fg.x),0.,1.);gl_FragColor=vec4(mix(x.rgb*vc,fc,f),al>0.?x.a*al:1.);}`);
  const PL=prog(`attribute vec3 p;attribute vec4 c;uniform mat4 m;varying vec4 vc;void main(){gl_Position=m*vec4(p,1.);gl_Position.z-=.0006*gl_Position.w;vc=c;}`,`precision mediump float;varying vec4 vc;void main(){gl_FragColor=vc;}`);
  const L={p:gl.getAttribLocation(PB,'p'),u:gl.getAttribLocation(PB,'u'),c:gl.getAttribLocation(PB,'c'),m:gl.getUniformLocation(PB,'m'),t:gl.getUniformLocation(PB,'t'),fc:gl.getUniformLocation(PB,'fc'),fg:gl.getUniformLocation(PB,'fg'),cut:gl.getUniformLocation(PB,'cut'),al:gl.getUniformLocation(PB,'al'),
    lp:gl.getAttribLocation(PL,'p'),lc:gl.getAttribLocation(PL,'c'),lm:gl.getUniformLocation(PL,'m')};
  const tex=gl.createTexture();
  const lineBuf=gl.createBuffer(); let lineCount=0;

  const ST={vol:null,base:null,SX:0,SY:0,SZ:0,origin:[0,0,0],descs:[],info:[],slots:new Map(),atlasN:0,chunks:new Map(),queue:[],cut:null,overlay:null,ovBox:null,biome:null,
    cam:{yaw:-.8,pitch:.62,dist:60,t:[0,0,0]},dirty:true,raf:0,busy:0,sky:[.72,.82,.93]};

  /* ---------- atlas ---------- */
  const A=1024, CELL=32, PER=A/CELL; let atlasCv=null, atlasG=null;
  function slot(key){
    let s=ST.slots.get(key); if(s!==undefined) return s;
    s=ST.atlasN++; ST.slots.set(key,s); if(s>=PER*PER) return 0;
    const cx=(s%PER)*CELL, cy=Math.floor(s/PER)*CELL, tc=BTX.canvas(key);
    atlasG.save(); atlasG.beginPath(); atlasG.rect(cx,cy,CELL,CELL); atlasG.clip();
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) atlasG.drawImage(tc,cx+8+dx*16,cy+8+dy*16);
    atlasG.restore(); ST.atlasDirty=true; return s;
  }
  function uvOf(s){ const cx=(s%PER)*CELL+8, cy=Math.floor(s/PER)*CELL+8; return [cx/A,cy/A,16/A]; }
  function uploadAtlas(){
    gl.bindTexture(gl.TEXTURE_2D,tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlasCv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_LINEAR);
    ST.atlasDirty=false; }

  /* ---------- block info ---------- */
  function hexRGB(h){ const n=parseInt(h.slice(1),16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; }
  function tintRatio(kind,biome){ if(!kind) return null; const a=BTX.tint(kind,biome===undefined?1:biome), b=BTX.tint(kind,1); return [a[0]/(b[0]||1),a[1]/(b[1]||1),a[2]/(b[2]||1)].map(v=>Math.max(.45,Math.min(1.7,v))); }
  function infoFor(d){
    const I={d,shape:d.shape,occ:false,ao:false,mode:'opaque',liq:0};
    if(d.shape==='none'){ I.skip=true; return I; }
    const tt=BTX.tex(d.top||d.side), ts=BTX.tex(d.side||d.top), tb=BTX.tex(d.bottom||d.top||d.side);
    I.mode=d.render||(tt.mode==='blend'||ts.mode==='blend'?'blend':tt.mode==='cutout'||ts.mode==='cutout'?'cutout':'opaque');
    I.uv={top:uvOf(slot(d.top||d.side)),side:uvOf(slot(d.side||d.top)),bottom:uvOf(slot(d.bottom||d.top||d.side))};
    if(d.axis==='x') I.uv={top:I.uv.side,bottom:I.uv.side,side:I.uv.side,ew:I.uv.top}; else if(d.axis==='z') I.uv={top:I.uv.side,bottom:I.uv.side,side:I.uv.side,ns:I.uv.top};
    if(d.shape==='cube'&&!d.boxes){ I.full=true; I.occ=I.mode==='opaque'; I.ao=true; }
    if(d.shape==='liquid'){ I.liq=d.water?1:2; I.mode=d.water?'blend':'opaque'; }
    if(d.shape==='cube'&&d.boxes) I.boxes=d.boxes;
    I.tint=d.tint||null; I.tintFace=d.tintFace||null; I.light=d.light||0;
    I.solidish=I.full&&!I.liq;
    return I;
  }
  function setPalette(pal){ // pal: [{name,states}] or descs
    ST.descs=pal.map(p=>p&&p.shape?p:BTX.block(p.name||p,p.states||'')); ST.info=ST.descs.map(infoFor); }

  /* ---------- meshing ---------- */
  function idAt(x,y,z){ if(x<0||y<0||z<0||x>=ST.SX||y>=ST.SY||z>=ST.SZ) return 0; if(ST.cut!==null&&y>ST.cut) return 0; return ST.vol[(y*ST.SZ+z)*ST.SX+x]; }
  function meshChunk(ci,cj){
    const O=buf(), T=buf(), info=ST.info, SX=ST.SX, SZ=ST.SZ, SY=ST.cut!==null?Math.min(ST.SY,ST.cut+1):ST.SY;
    const x0=ci*CS, z0=cj*CS, x1=Math.min(SX,x0+CS), z1=Math.min(SZ,z0+CS);
    const occ=(x,y,z)=>{ const i=info[idAt(x,y,z)]; return i&&i.occ; };
    const aoOcc=(x,y,z)=>{ const i=info[idAt(x,y,z)]; return i&&i.full&&!i.liq?1:0; };
    for(let y=0;y<SY;y++) for(let z=z0;z<z1;z++) for(let x=x0;x<x1;x++){
      const id=ST.vol[(y*SZ+z)*SX+x]; if(!id) continue; const I=info[id]; if(!I||I.skip) continue;
      const B=I.mode==='blend'?T:O;
      const tint=I.tint?tintRatio(I.tint,ST.biome?ST.biome[z*SX+x]:1):null, lt=I.light?1.12:1;
      if(I.full){
        for(let f=0;f<6;f++){ const F=FACES[f], nx=x+F.n[0], ny=y+F.n[1], nz=z+F.n[2], nid=idAt(nx,ny,nz), N=info[nid];
          if(N&&(N.occ||(nid===id&&I.mode!=='opaque'))) continue;
          const uv=I.uv[f>=2&&f<4&&I.uv.ew?'ew':f>=4&&I.uv.ns?'ns':F.t];
          const P=[],U=[],C=[],ao=[];
          for(let k=0;k<4;k++){ const c=F.c[k]; P.push([x+c[0],y+c[1],z+c[2]]);
            // texture coords from the corner position on this face
            let u,v; if(f<2){ u=c[0]; v=f===0?c[2]:1-c[2]; } else if(f<4){ u=f===2?1-c[2]:c[2]; v=1-c[1]; } else { u=f===4?c[0]:1-c[0]; v=1-c[1]; }
            U.push([uv[0]+u*uv[2],uv[1]+v*uv[2]]);
            // corner shadow from the 3 blocks around this corner on the face's outer side
            const ax=[0,0,0], bx=[0,0,0]; let ai=0;
            for(let a=0;a<3;a++){ if(F.n[a]) continue; const off=c[a]?1:-1; if(ai===0){ ax[a]=off; ai=1; } else bx[a]=off; }
            const s1=aoOcc(nx+ax[0],ny+ax[1],nz+ax[2]), s2=aoOcc(nx+bx[0],ny+bx[1],nz+bx[2]), s3=aoOcc(nx+ax[0]+bx[0],ny+ax[1]+bx[1],nz+ax[2]+bx[2]);
            const lv=s1&&s2?0:3-(s1+s2+s3); ao.push(lv);
            const k2=F.sh*AO[lv]*lt, tc=tint&&(!I.tintFace||F.t===I.tintFace)?tint:null;
            C.push(tc?[tc[0]*k2,tc[1]*k2,tc[2]*k2]:[k2,k2,k2]); }
          quad(B,P,U,C,ao[0]+ao[2]<ao[1]+ao[3]);
        }
        continue;
      }
      emitShape(B,I,x,y,z,id,tint,occ);
    }
    return {O,T};
  }
  function boxFaces(B,I,x,y,z,b,tint,occ,skipCull){
    const [x0,y0,z0,x1,y1,z1]=b.map(v=>v/16);
    for(let f=0;f<6;f++){ const F=FACES[f];
      const onEdge=f===0?y1>=1:f===1?y0<=0:f===2?x1>=1:f===3?x0<=0:f===4?z1>=1:z0<=0;
      if(!skipCull&&onEdge&&occ(x+F.n[0],y+F.n[1],z+F.n[2])) continue;
      const uv=I.uv[F.t]; const P=[],U=[],C=[];
      for(let k=0;k<4;k++){ const c=F.c[k], px=c[0]?x1:x0, py=c[1]?y1:y0, pz=c[2]?z1:z0; P.push([x+px,y+py,z+pz]);
        let u,v; if(f<2){ u=px; v=f===0?pz:1-pz; } else if(f<4){ u=f===2?1-pz:pz; v=1-py; } else { u=f===4?px:1-px; v=1-py; }
        U.push([uv[0]+u*uv[2],uv[1]+v*uv[2]]); const k2=F.sh*(I.light?1.12:1); C.push(tint?[tint[0]*k2,tint[1]*k2,tint[2]*k2]:[k2,k2,k2]); }
      quad(B,P,U,C,false); }
  }
  function emitShape(B,I,x,y,z,id,tint,occ){
    const d=I.d;
    if(I.boxes){ for(const b of I.boxes) boxFaces(B,I,x,y,z,b,tint,occ); return; }
    switch(I.shape){
      case 'cross': { const uv=I.uv.top, k=.92, C=tint?[[tint[0]*k,tint[1]*k,tint[2]*k]]:[[k,k,k]];
        for(const [a,b] of [[[.15,.15],[.85,.85]],[[.85,.15],[.15,.85]]]){
          const P=[[x+a[0],y+1,z+a[1]],[x+a[0],y,z+a[1]],[x+b[0],y,z+b[1]],[x+b[0],y+1,z+b[1]]], U=[[uv[0],uv[1]],[uv[0],uv[1]+uv[2]],[uv[0]+uv[2],uv[1]+uv[2]],[uv[0]+uv[2],uv[1]]];
          quad(B,P,U,[C[0],C[0],C[0],C[0]],false); }
        return; }
      case 'flat': { const h=d.h||1, i=d.inset||0; boxFaces(B,I,x,y,z,[i,0,i,16-i,h,16-i],tint,occ); return; }
      case 'small': for(const b of d.boxes) boxFaces(B,I,x,y,z,b,tint,occ); return;
      case 'stairs': { const up=d.up, half=up?[0,8,0,16,16,16]:[0,0,0,16,8,16]; boxFaces(B,I,x,y,z,half,tint,occ);
        const yy=up?[0,8]:[8,16], q=[[8,yy[0],0,16,yy[1],16],[0,yy[0],0,8,yy[1],16],[0,yy[0],8,16,yy[1],16],[0,yy[0],0,16,yy[1],8]][d.dir&3]; boxFaces(B,I,x,y,z,q,tint,occ); return; }
      case 'door': { const p=[[0,0,0,3,16,16],[0,0,13,16,16,16],[13,0,0,16,16,16],[0,0,0,16,16,3]][d.dir&3]; boxFaces(B,I,x,y,z,p,tint,occ); return; }
      case 'post': case 'pane': {
        const pane=I.shape==='pane', w=pane?2:(d.w||4), h=d.h||16, a=8-w/2, b=8+w/2;
        boxFaces(B,I,x,y,z,[a,0,a,b,h,b],tint,occ);
        if(d.noJoin) return;
        const rails=pane?[[0,16]]:d.arm===6?[[0,14]]:[[6,9],[12,15]], rw=pane?2:(d.arm||2), r0=8-rw/2, r1=8+rw/2;
        const joins=(nx,nz)=>{ const N=ST.info[idAt(nx,y,nz)]; return N&&!N.skip&&(N.occ||N.shape===I.shape||(pane&&N.shape==='pane')); };
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){ if(!joins(x+dx,z+dz)) continue;
          for(const [ry0,ry1] of rails){ const bx=dx>0?[b,ry0,r0,16,ry1,r1]:dx<0?[0,ry0,r0,a,ry1,r1]:dz>0?[r0,ry0,b,r1,ry1,16]:[r0,ry0,0,r1,ry1,a]; boxFaces(B,I,x,y,z,bx,tint,occ); } }
        return; }
      case 'liquid': {
        const above=ST.info[idAt(x,y+1,z)], same=n=>n&&n.liq===I.liq;
        const lv=d.level||0, h=same(above)?1:lv===0||lv>=8?.875:Math.max(.12,(8-lv)/9);
        const uv=I.uv.top, c=tint||[1,1,1];
        for(let f=0;f<6;f++){ const F=FACES[f], N=ST.info[idAt(x+F.n[0],y+F.n[1],z+F.n[2])];
          if(same(N)) continue; if(N&&N.occ) continue; if(f===1&&N&&!N.skip) continue;
          const P=[],U=[],C=[];
          for(let k=0;k<4;k++){ const q=F.c[k], py=q[1]?h:0; P.push([x+q[0],y+py,z+q[2]]);
            let u,v; if(f<2){ u=q[0]; v=q[2]; } else if(f<4){ u=q[2]; v=1-py; } else { u=q[0]; v=1-py; }
            U.push([uv[0]+u*uv[2],uv[1]+v*uv[2]]); const k2=F.sh*(I.liq===2?1.1:1); C.push([c[0]*k2,c[1]*k2,c[2]*k2]); }
          quad(B,P,U,C,false); }
        return; }
    }
    // anything else: a plain cube
    boxFaces(B,I,x,y,z,[0,0,0,16,16,16],tint,occ);
  }
  function upload(c,res){
    for(const k of ['O','T']){ const B=res[k]; if(!c[k]) c[k]={vb:gl.createBuffer(),ib:gl.createBuffer(),n:0};
      gl.bindBuffer(gl.ARRAY_BUFFER,c[k].vb); gl.bufferData(gl.ARRAY_BUFFER,B.v.subarray(0,B.nv*8),gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,c[k].ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,B.i.subarray(0,B.ni),gl.STATIC_DRAW); c[k].n=B.ni; }
  }
  function queueAll(){ ST.queue=[]; const nx=Math.ceil(ST.SX/CS), nz=Math.ceil(ST.SZ/CS);
    const cx=ST.cam.t[0]/CS, cz=ST.cam.t[2]/CS, list=[]; for(let i=0;i<nx;i++) for(let j=0;j<nz;j++) list.push([i,j,Math.hypot(i+.5-cx,j+.5-cz)]);
    list.sort((a,b)=>a[2]-b[2]); ST.queue=list.map(a=>a[0]+','+a[1]); ST.total=ST.queue.length; pump(); }
  function queueBox(x0,z0,x1,z1){ for(let i=Math.max(0,Math.floor((x0-1)/CS));i<=Math.min(Math.ceil(ST.SX/CS)-1,Math.floor((x1+1)/CS));i++) for(let j=Math.max(0,Math.floor((z0-1)/CS));j<=Math.min(Math.ceil(ST.SZ/CS)-1,Math.floor((z1+1)/CS));j++){ const k=i+','+j; if(!ST.queue.includes(k)) ST.queue.unshift(k); } ST.total=Math.max(ST.total||0,ST.queue.length); pump(); }
  function pump(){
    if(ST.busy) return; ST.busy=1;
    const step=()=>{ const t0=performance.now();
      while(ST.queue.length&&performance.now()-t0<14){ const k=ST.queue.shift(), [i,j]=k.split(',').map(Number); const res=meshChunk(i,j); let c=ST.chunks.get(k); if(!c){ c={}; ST.chunks.set(k,c); } upload(c,res); }
      if(ST.atlasDirty) uploadAtlas(); ST.dirty=true; frame();
      if(opts.onProgress) opts.onProgress(ST.queue.length?1-ST.queue.length/(ST.total||1):1);
      if(ST.queue.length) requestAnimationFrame(step); else ST.busy=0; };
    requestAnimationFrame(step);
  }

  /* ---------- camera and drawing ---------- */
  let M=null, MI=null;
  function camPos(){ const c=ST.cam, cp=Math.cos(c.pitch); return [c.t[0]+Math.cos(c.yaw)*cp*c.dist,c.t[1]+Math.sin(c.pitch)*c.dist,c.t[2]+Math.sin(c.yaw)*cp*c.dist]; }
  function frame(){ if(ST.raf) return; ST.raf=requestAnimationFrame(draw); }
  function draw(){
    ST.raf=0;
    const dpr=Math.min(2,window.devicePixelRatio||1), W=canvas.clientWidth||600, H=canvas.clientHeight||400;
    if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){ canvas.width=Math.round(W*dpr); canvas.height=Math.round(H*dpr); }
    gl.viewport(0,0,canvas.width,canvas.height);
    const sky=ST.sky; gl.clearColor(sky[0],sky[1],sky[2],1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const e=camPos(), far=Math.max(400,ST.cam.dist*4+Math.max(ST.SX,ST.SZ)*2);
    M=mmul(persp(.9,W/H,.3,far),lookAt(e,ST.cam.t,[0,1,0])); MI=inv(M);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.useProgram(PB); gl.uniformMatrix4fv(L.m,false,new Float32Array(M)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tex); gl.uniform1i(L.t,0);
    gl.uniform3f(L.fc,sky[0],sky[1],sky[2]); const fogStart=ST.cam.dist*1.2+Math.max(ST.SX,ST.SZ)*.6; gl.uniform2f(L.fg,fogStart,fogStart+Math.max(ST.SX,ST.SZ)*1.6+200);
    gl.enableVertexAttribArray(L.p); gl.enableVertexAttribArray(L.u); gl.enableVertexAttribArray(L.c);
    const pass=(k,cut,al)=>{ gl.uniform1f(L.cut,cut); gl.uniform1f(L.al,al);
      for(const c of ST.chunks.values()){ const b=c[k]; if(!b||!b.n) continue; gl.bindBuffer(gl.ARRAY_BUFFER,b.vb);
        gl.vertexAttribPointer(L.p,3,gl.FLOAT,false,32,0); gl.vertexAttribPointer(L.u,2,gl.FLOAT,false,32,12); gl.vertexAttribPointer(L.c,3,gl.FLOAT,false,32,20);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.ib); gl.drawElements(gl.TRIANGLES,b.n,gl.UNSIGNED_INT,0); } };
    gl.disable(gl.BLEND); gl.depthMask(true); pass('O',.4,0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); pass('T',.02,1); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.disableVertexAttribArray(L.u); gl.disableVertexAttribArray(L.c);
    if(lineCount){ gl.useProgram(PL); gl.uniformMatrix4fv(L.lm,false,new Float32Array(M)); gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);
      gl.enableVertexAttribArray(L.lp); gl.enableVertexAttribArray(L.lc); gl.vertexAttribPointer(L.lp,3,gl.FLOAT,false,28,0); gl.vertexAttribPointer(L.lc,4,gl.FLOAT,false,28,12);
      gl.enable(gl.BLEND); gl.drawArrays(gl.LINES,0,lineCount); gl.disable(gl.BLEND); gl.disableVertexAttribArray(L.lc); }
    if(opts.onDraw) opts.onDraw();
  }

  /* ---------- picking ---------- */
  function ray(sx,sy){ const r=canvas.getBoundingClientRect(), nx=(sx-r.left)/r.width*2-1, ny=1-(sy-r.top)/r.height*2;
    const a=xf(MI,[nx,ny,-1]), b=xf(MI,[nx,ny,1]); const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], l=Math.hypot(...d); return {o:a.slice(0,3),d:d.map(v=>v/l)}; }
  function pick(sx,sy){
    if(!MI) return null; const {o,d}=ray(sx,sy);
    // step into the box first
    let t0=0, t1=1e9; const lo=[0,0,0], hi=[ST.SX,ST.cut!==null?ST.cut+1:ST.SY,ST.SZ];
    for(let a=0;a<3;a++){ if(Math.abs(d[a])<1e-9){ if(o[a]<lo[a]||o[a]>hi[a]) return null; continue; } let ta=(lo[a]-o[a])/d[a], tb=(hi[a]-o[a])/d[a]; if(ta>tb) [ta,tb]=[tb,ta]; t0=Math.max(t0,ta); t1=Math.min(t1,tb); }
    if(t0>t1) return null;
    const p=[o[0]+d[0]*(t0+1e-4),o[1]+d[1]*(t0+1e-4),o[2]+d[2]*(t0+1e-4)]; let c=p.map(Math.floor);
    const stp=d.map(v=>v>0?1:-1), tMax=[0,1,2].map(a=>d[a]?((stp[a]>0?c[a]+1:c[a])-p[a])/d[a]:1e9), tD=d.map(v=>v?Math.abs(1/v):1e9); let face=null, t=t0;
    for(let n=0;n<2000;n++){
      if(c[0]<0||c[1]<0||c[2]<0||c[0]>=ST.SX||c[1]>=ST.SY||c[2]>=ST.SZ) return null;
      const id=idAt(c[0],c[1],c[2]), I=ST.info[id];
      if(id&&I&&!I.skip&&!(I.liq===1&&opts.pickThroughWater)) return {x:c[0],y:c[1],z:c[2],id,desc:ST.descs[id],face,world:[c[0]+ST.origin[0],c[1]+ST.origin[1],c[2]+ST.origin[2]]};
      const a=tMax[0]<tMax[1]?(tMax[0]<tMax[2]?0:2):(tMax[1]<tMax[2]?1:2); c[a]+=stp[a]; t=tMax[a]; tMax[a]+=tD[a]; face=[0,0,0]; face[a]=-stp[a];
    }
    return null;
  }
  function project(x,y,z){ if(!M) return null; const p=xf(M,[x,y,z]); if(p[3]<=0) return null; const W=canvas.clientWidth, H=canvas.clientHeight; return [(p[0]+1)/2*W,(1-p[1])/2*H]; }

  /* ---------- input ---------- */
  let drag=null; const pts=new Map();
  canvas.style.touchAction='none';
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{ canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId,[e.clientX,e.clientY]); drag={x:e.clientX,y:e.clientY,b:e.button,shift:e.shiftKey,moved:0,ctrl:e.ctrlKey||e.metaKey}; canvas.focus&&canvas.focus(); });
  canvas.addEventListener('pointermove',e=>{
    const prev=pts.get(e.pointerId);
    if(pts.size===2&&prev){ // pinch and two-finger pan
      const [a,b]=[...pts.values()], d0=Math.hypot(a[0]-b[0],a[1]-b[1]), m0=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      pts.set(e.pointerId,[e.clientX,e.clientY]); const [c2,d2]=[...pts.values()], d1=Math.hypot(c2[0]-d2[0],c2[1]-d2[1]), m1=[(c2[0]+d2[0])/2,(c2[1]+d2[1])/2];
      if(d0>0&&d1>0) zoom(d0/d1); pan(m1[0]-m0[0],m1[1]-m0[1]); if(drag) drag.moved+=9; return; }
    if(prev) pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(!drag){ if(opts.onHover) opts.onHover(e); return; }
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y; drag.x=e.clientX; drag.y=e.clientY; drag.moved+=Math.abs(dx)+Math.abs(dy);
    if(drag.b===2||drag.b===1||drag.shift) pan(dx,dy); else { ST.cam.yaw+=dx*.008; ST.cam.pitch=Math.max(-1.45,Math.min(1.53,ST.cam.pitch+dy*.008)); }
    ST.dirty=true; frame(); });
  const end=e=>{ pts.delete(e.pointerId); if(drag&&drag.moved<6&&opts.onPick&&pts.size===0){ opts.onPick(pick(e.clientX,e.clientY),e); } if(pts.size===0) drag=null; };
  canvas.addEventListener('pointerup',end); canvas.addEventListener('pointercancel',e=>{ pts.delete(e.pointerId); drag=null; });
  canvas.addEventListener('wheel',e=>{ e.preventDefault(); zoom(Math.exp(e.deltaY*.0012)); },{passive:false});
  canvas.tabIndex=0;
  canvas.addEventListener('keydown',e=>{ const k=e.key.toLowerCase(), s=(e.shiftKey?4:1)*Math.max(1,ST.cam.dist/25), c=ST.cam;
    const fx=-Math.cos(c.yaw), fz=-Math.sin(c.yaw);
    if(k==='w'){ c.t[0]+=fx*s; c.t[2]+=fz*s; } else if(k==='s'){ c.t[0]-=fx*s; c.t[2]-=fz*s; } else if(k==='a'){ c.t[0]+=fz*s; c.t[2]-=fx*s; } else if(k==='d'){ c.t[0]-=fz*s; c.t[2]+=fx*s; }
    else if(k==='q') c.t[1]-=s; else if(k==='e') c.t[1]+=s; else if(k==='+'||k==='=') zoom(.85); else if(k==='-') zoom(1.18);
    else if(k==='arrowleft') c.yaw-=.08; else if(k==='arrowright') c.yaw+=.08; else if(k==='arrowup') c.pitch=Math.min(1.53,c.pitch+.06); else if(k==='arrowdown') c.pitch=Math.max(-1.45,c.pitch-.06); else return;
    e.preventDefault(); ST.dirty=true; frame(); });
  function zoom(k){ ST.cam.dist=Math.max(3,Math.min(2400,ST.cam.dist*k)); ST.dirty=true; frame(); }
  function pan(dx,dy){ const c=ST.cam, s=c.dist*.0018, rx=Math.sin(c.yaw), rz=-Math.cos(c.yaw);
    c.t[0]-=(rx*dx)*s; c.t[2]-=(rz*dx)*s; const up=Math.cos(c.pitch); c.t[0]+=Math.cos(c.yaw)*dy*s*Math.sin(c.pitch); c.t[2]+=Math.sin(c.yaw)*dy*s*Math.sin(c.pitch); c.t[1]+=dy*s*up; ST.dirty=true; frame(); }
  new ResizeObserver(()=>{ ST.dirty=true; frame(); }).observe(canvas);

  /* ---------- public ---------- */
  function compose(){ // world + placed layout
    if(!ST.base) return; ST.vol=ST.base.slice(); const o=ST.overlay; if(!o) return;
    const off=ST.descs.length-o.pal.length;
    for(let y=0;y<o.SY;y++){ const wy=o.at[1]+y; if(wy<0||wy>=ST.SY) continue;
      for(let z=0;z<o.SZ;z++){ const wz=o.at[2]+z; if(wz<0||wz>=ST.SZ) continue;
        for(let x=0;x<o.SX;x++){ const wx=o.at[0]+x; if(wx<0||wx>=ST.SX) continue; const v=o.data[(y*o.SZ+z)*o.SX+x];
          if(v) ST.vol[(wy*ST.SZ+wz)*ST.SX+wx]=v+off; else if(o.clear) ST.vol[(wy*ST.SZ+wz)*ST.SX+wx]=0; } } }
    if(o.clear) for(let y=o.at[1]+o.SY;y<ST.SY;y++) for(let z=Math.max(0,o.at[2]);z<Math.min(ST.SZ,o.at[2]+o.SZ);z++) for(let x=Math.max(0,o.at[0]);x<Math.min(ST.SX,o.at[0]+o.SX);x++) ST.vol[(y*ST.SZ+z)*ST.SX+x]=0;
  }
  const api={
    gl,
    load(v){ // {data,SX,SY,SZ,palette,origin,biome}
      for(const c of ST.chunks.values()) for(const k of ['O','T']) if(c[k]){ gl.deleteBuffer(c[k].vb); gl.deleteBuffer(c[k].ib); }
      ST.chunks.clear(); ST.SX=v.SX; ST.SY=v.SY; ST.SZ=v.SZ; ST.origin=v.origin||[0,0,0]; ST.biome=v.biome||null; ST.base=v.data; ST.basePal=v.palette; ST.overlay=null;
      if(!atlasCv){ atlasCv=document.createElement('canvas'); atlasCv.width=A; atlasCv.height=A; atlasG=atlasCv.getContext('2d'); atlasG.imageSmoothingEnabled=false; }
      setPalette(v.palette); compose(); if(ST.atlasDirty) uploadAtlas();
      if(!v.keepCamera){ const big=Math.max(v.SX,v.SZ,v.SY*.8); ST.cam.t=[v.SX/2,v.focusY!==undefined?v.focusY:v.SY*.45,v.SZ/2]; ST.cam.dist=big*1.25+8; }
      queueAll(); },
    setOverlay(o){ // {data,SX,SY,SZ,palette,at:[x,y,z] local,clear}
      const old=ST.overlay;
      setPalette(o?ST.basePal.concat(o.palette):ST.basePal);
      ST.overlay=o?{data:o.data,SX:o.SX,SY:o.SY,SZ:o.SZ,pal:o.palette,at:o.at,clear:!!o.clear}:null; compose();
      for(const b of [old,ST.overlay]) if(b) queueBox(b.at[0],b.at[2],b.at[0]+b.SX,b.at[2]+b.SZ); },
    setCut(y){ ST.cut=y===null||y===undefined?null:Math.max(0,Math.min(ST.SY-1,y)); queueAll(); },
    setLines(list){ const a=[]; for(const l of list){ a.push(...l.a,...l.c,...l.b,...l.c); } gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.DYNAMIC_DRAW); lineCount=list.length*2; frame(); },
    boxLines(x0,y0,z0,x1,y1,z1,c){ const P=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]], E=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]; return E.map(([i,j])=>({a:P[i],b:P[j],c})); },
    view(kind){ const c=ST.cam; if(kind==='top'){ c.pitch=1.53; } else if(kind==='side'){ c.pitch=.12; } else { c.pitch=.62; c.yaw=-.8; } ST.dirty=true; frame(); },
    turn(d){ ST.cam.yaw+=d; frame(); },
    focus(x,y,z,dist){ ST.cam.t=[x,y,z]; if(dist) ST.cam.dist=dist; frame(); },
    zoom, pick, project, redraw:frame, camera:()=>ST.cam, size:()=>[ST.SX,ST.SY,ST.SZ], origin:()=>ST.origin, idAt, descs:()=>ST.descs,
    setSky(c){ ST.sky=c; frame(); }
  };
  return api;
}
return {create};
})();
