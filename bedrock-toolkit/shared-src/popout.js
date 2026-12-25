/* Pop-out cards (BTPOP): any card on the toolkit, and the build plan cards on Farm Schematics, can float
   in a small window of its own, on top of the game.

   - Every card gets a pop-out button (top right). In the desktop app it opens an overlay window that stays
     on top of Minecraft, can be see-through and can let clicks pass through to the game. In Chrome, Edge and
     Firefox it opens a floating picture-in-picture window (also on top of everything); other browsers get a
     small popup window.
   - A widget is the same page opened with ?widget=<card>: only that card shows, under a slim bar with its
     name and buttons. Tips (the grey help text) are hidden there unless you turn them on.
   - Windows keep each other up to date: when one changes saved data (a portal, ticked steps), the others
     reload while you aren't using them, or offer a Refresh button when you are.

   Works on the toolkit and the farm page; anything else (like the World Viewer) is left alone. */
(function(){
'use strict';
const D=document, html=D.documentElement;
const PAGE=D.getElementById('tab-portal')?'toolkit':D.getElementById('lyPrev')?'farm':null;
if(!PAGE||window.BTPOP) return;
const VIEWER=/^(about|blob|data):/.test(location.href); // inside a file viewer nothing can open
const APP=window.btApp&&window.btApp.overlay?window.btApp:null; // the desktop app (preload.js)
const Q=new URLSearchParams(location.search);
const WKEY=Q.has('widget')?((Q.get('widget')||'').replace(/[^\w-]/g,'').slice(0,64)||'none'):null;
const OVERLAY=!!(WKEY&&APP&&Q.get('overlay')==='1'); // the app's frameless window over the game
const PIP=!!(WKEY&&Q.get('pip')==='1');
const ED=()=>html.getAttribute('data-edition')==='java'?'java':'bedrock';
const TAB_NAMES={portal:'Portals',commands:'Commands',anvil:'Anvil',build:'Build',villagers:'Trades',brewing:'Brewing',farms:'Farms',mining:'Mining',combat:'Combat',redstone:'Redstone',world:'World'};

const I=(d,extra)=>'<svg viewBox="0 0 24 24" aria-hidden="true"'+(extra||'')+'>'+d+'</svg>';
const ICON={
  pop:I('<rect x="3.5" y="8.5" width="12" height="12" rx="2"/><path d="M9.5 4.5H19a.5.5 0 0 1 .5.5v9.5M13.5 10.5l6-6M15 4.5h4.5V9"/>'),
  tips:I('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.1"/>'),
  fade:I('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" stroke="none"/>'),
  pin:I('<path d="M9 3.5h6M10 3.5v5.5l-3.5 3.5v1.5h11V12.5L14 9V3.5M12 14v6.5"/>'),
  through:I('<path d="M6.5 3.5 18 12.3l-5.3 1 2.9 5.6-2.3 1.2-2.9-5.6-3.9 3.7Z"/>'),
  full:I('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9h17M7 6.8h.1M9.5 6.8h.1"/>'),
  close:I('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
};

/* ---------- the cards ---------- */
const slug=s=>String(s).toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'card';
// A heading's words for one edition (headings can hold both: <span class="ed-b">..</span><span class="ed-j">..</span>).
function edText(el,ed){
  if(!el) return '';
  const c=el.cloneNode(true);
  c.querySelectorAll((ed==='java'?'.ed-b':'.ed-j')+',button,.tag,.bt-popbtn,.mini').forEach(x=>x.remove());
  return c.textContent.replace(/\s+/g,' ').trim();
}
function headingOf(p){ return p.querySelector(':scope>h2,:scope>.zhead>h2,:scope>.zhead>div>h2,:scope>.fhead>h2'); }

function toolkitCards(){
  const cards=[], seen=new Set(); let last=null;
  D.querySelectorAll('main .panel').forEach(panel=>{
    const tab=panel.id.replace(/^panel-/,'');
    panel.querySelectorAll('.pane').forEach(p=>{
      if(p.parentElement.closest('.pane')) return;
      const h=headingOf(p);
      // A results card (no heading in the page source, filled in as you go, like the anvil planner's
      // combining order) belongs to the card before it.
      if((!h||p.hasAttribute('aria-live'))&&last&&last.tab===tab&&last.els.length<3){ last.els.push(p); return; }
      if(!h) return;
      let key=p.id||slug(edText(h,'bedrock')), root=p, title=()=>edText(h,ED());
      if(p.parentElement.classList.contains('cmd-layout')){ root=p.parentElement; key='commands'; title=()=>'Command builder'; }
      while(seen.has(key)) key+='-2';
      seen.add(key);
      last={key,tab,els:[root],host:p,title,group:TAB_NAMES[tab]||tab};
      cards.push(last);
    });
  });
  return cards;
}
function farmCards(){
  const defs=[['info','#fName','Build info'],['layers','#lyPrev','Build plan'],['commands','#cmdPane','Commands'],
    ['materials','#matH','Materials'],['steps','#stepH','Build steps'],['notes','#noteH','Good to know']];
  return defs.map(([key,sel,title])=>{ const el=D.querySelector(sel), p=el&&(el.classList.contains('pane')?el:el.closest('.pane'));
    return p?{key,tab:null,els:[p],host:p,title:()=>title,group:'Farm Schematics'}:null; }).filter(Boolean);
}
const CARDS=PAGE==='toolkit'?toolkitCards():farmCards();
const farmName=()=>{ const n=D.getElementById('fName'); return n?n.textContent.trim():''; };
const farmId=()=>{ const b=D.querySelector('#pickers [data-farm][aria-selected="true"]'); return b?b.dataset.farm:location.hash.slice(1); };

/* ---------- small helpers ---------- */
function el(tag,attrs,htmlText){ const e=D.createElement(tag); for(const k in attrs||{}) e.setAttribute(k,attrs[k]); if(htmlText!==undefined) e.innerHTML=htmlText; return e; }
function addCss(){
  if(D.getElementById('btPopCss')) return;
  const s=el('style',{id:'btPopCss'});
  s.textContent=STYLE;
  (D.head||html).appendChild(s);
}
// Widget settings in a browser (the app keeps its own): {"toolkit:hubPane":{"tips":true}, ...}
function wget(id){ try{ const all=JSON.parse(localStorage.getItem('bt.widgets'))||{}; return all[id]||{}; }catch(e){ return {}; } }
function wset(id,k,v){ try{ const all=JSON.parse(localStorage.getItem('bt.widgets'))||{}; all[id]=Object.assign(all[id]||{},{[k]:v}); localStorage.setItem('bt.widgets',JSON.stringify(all)); }catch(e){} }
function widgetUrl(key,hash,extra){
  const u=new URL(location.href); u.search=''; u.searchParams.set('widget',key);
  for(const k in extra||{}) u.searchParams.set(k,extra[k]);
  u.hash=hash||''; return u.href;
}

/* ---------- popping a card out ---------- */
let pipWin=null;
function popOut(card,btn,size){
  const r=card.els[0].getBoundingClientRect(), tall=card.els.reduce((t,e)=>t+e.getBoundingClientRect().height,0);
  const w=size?size.w:Math.round(Math.min(Math.max(r.width*.72,360),560)), h=size?size.h:Math.round(Math.min(Math.max(tall*.8+46,240),720));
  const hash=PAGE==='toolkit'?card.tab:farmId();
  const title=card.title()+(PAGE==='farm'&&farmName()?' · '+farmName():'');
  if(APP&&APP.popOut){ APP.popOut({page:PAGE,key:card.key,title,hash,w,h}); return; }
  const url=widgetUrl(card.key,hash);
  if('documentPictureInPicture' in window&&window.isSecureContext&&!/^file:/.test(location.href)&&!/Electron\//.test(navigator.userAgent)){
    let p;
    try{ p=window.documentPictureInPicture.requestWindow({width:w,height:h}); }catch(e){ p=null; }
    if(p){
      p.then(win=>{
        pipWin=win;
        win.document.title=title+' · '+(PAGE==='toolkit'?'Bedrock Toolkit':'Farm Schematics');
        const st=win.document.createElement('style');
        st.textContent='html,body{margin:0;height:100%;background:'+getComputedStyle(D.body).backgroundColor+'}iframe{display:block;border:0;width:100%;height:100%}';
        const f=win.document.createElement('iframe');
        f.src=widgetUrl(card.key,hash,{pip:'1'}); f.title=title; f.allow='clipboard-write';
        win.document.head.append(st); win.document.body.append(f);
        win.addEventListener('pagehide',()=>{ if(pipWin===win) pipWin=null; });
      },()=>popup(url,w,h,card));
      return;
    }
  }
  popup(url,w,h,card,btn);
}
function popup(url,w,h,card,btn){
  const left=Math.max(0,(screen.availLeft||0)+(screen.availWidth||1280)-w-40), top=Math.max(0,(screen.availTop||0)+80);
  const win=window.open(url,'btw-'+PAGE+'-'+card.key,'popup=yes,width='+w+',height='+h+',left='+left+',top='+top);
  if(!win&&btn){ const old=btn.title; btn.title='Your browser blocked the window. Allow popups for this page.'; btn.classList.add('bt-blocked'); setTimeout(()=>{ btn.title=old; btn.classList.remove('bt-blocked'); },4000); }
}
function addButtons(){
  if(VIEWER) return;
  const coarse=matchMedia('(hover: none) and (pointer: coarse)').matches;
  if(!APP&&coarse&&!('documentPictureInPicture' in window)) return; // phones can't float windows
  for(const card of CARDS){
    const t=card.title();
    const b=el('button',{type:'button',class:'bt-popbtn','aria-label':'Pop out '+t,
      title:APP?'Pop out: float "'+t+'" over your game':'Pop out "'+t+'" into a small floating window'},ICON.pop);
    b.addEventListener('click',()=>popOut(card,b));
    card.host.classList.add('bt-pophost');
    const first=card.host.firstElementChild; if(first) first.classList.add('bt-popgap');
    card.host.append(b);
  }
  if(APP&&APP.widgets) APP.widgets(PAGE,CARDS.map(c=>({key:c.key,title:c.title(),group:c.group,hash:c.tab||''})));
}

/* ---------- widget mode: one card in its own window ---------- */
// Buttons that only fill in another card (hidden in a pop-out, where that card isn't).
const ELSEWHERE={'your-portal-network':'#pList [data-load]','base-zoning-map':'#zeCount,#zeGen'};
function widgetMode(){
  const card=CARDS.find(c=>c.key===WKEY);
  const id=PAGE+':'+WKEY;
  html.classList.add('bt-widget');
  if(OVERLAY) html.classList.add('bt-overlay');
  if(!card){ missing(); return; }
  const stop=PAGE==='toolkit'?D.querySelector('main'):D.querySelector('.wrap');
  const keep=new Set(card.els);
  for(const e of card.els){ e.classList.add('bt-wcard'); for(let a=e.parentElement;a&&a!==stop.parentElement;a=a.parentElement) a.classList.add('bt-wpath'); }
  D.querySelectorAll('.bt-wpath').forEach(a=>{ for(const c of a.children) if(!c.classList.contains('bt-wpath')&&!keep.has(c)&&!/^(SCRIPT|STYLE|TEMPLATE|DATALIST)$/.test(c.tagName)) c.setAttribute('data-bt-whide',''); });
  if(PAGE==='toolkit'&&ELSEWHERE[WKEY]){ const s=el('style'); s.textContent=ELSEWHERE[WKEY]+'{display:none!important}'; D.head.append(s); }

  // The toolkit: stay on this card's tool. A link or button that goes to another tool opens the full toolkit there.
  if(PAGE==='toolkit'&&typeof window.showTab==='function'){
    const show=window.showTab;
    window.showTab=t=>{ if(t&&t!==card.tab&&TAB_NAMES[t]) openFull(t); show(card.tab); named(); };
    // 1-9, 0, - and / switch tools on the full page; here they would only hide the card.
    window.addEventListener('keydown',e=>{ if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[0-9\-/]$/.test(e.key)&&!/^(INPUT|SELECT|TEXTAREA)$/.test((D.activeElement||{}).tagName||'')) e.stopImmediatePropagation(); },true);
    show(card.tab);
  }

  // The bar: name (and on the farm page, which build), then the buttons.
  const bar=el('header',{class:'bt-wbar'});
  const name=el('div',{class:'bt-wname'});
  const mark='<span class="bt-wmark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg></span>';
  let sel=null;
  if(PAGE==='farm'){
    sel=el('select',{class:'bt-wsel','aria-label':'Build'});
    [['#picker','Farms'],['#picker2','Redstone builds'],['#picker3','TNT weapons']].forEach(([s,label])=>{
      const bs=D.querySelectorAll(s+' [data-farm]'); if(!bs.length) return;
      const g=el('optgroup',{label});
      bs.forEach(b=>{ const o=el('option',{value:b.dataset.farm}); o.textContent=(b.querySelector('.pn')||b).textContent.trim(); g.append(o); });
      sel.append(g);
    });
    sel.addEventListener('change',()=>{ const b=D.querySelector('#pickers [data-farm="'+CSS.escape(sel.value)+'"]'); if(b) b.click(); });
    name.innerHTML=mark+'<h1></h1>'; name.querySelector('h1').textContent=card.title(); name.append(sel);
  }else{
    name.innerHTML=mark+'<h1></h1>'; name.querySelector('h1').textContent=card.title();
  }
  const btns=el('div',{class:'bt-wbtns',role:'toolbar','aria-label':'Pop-out window'});
  const mk=(cls,label,icon)=>{ const b=el('button',{type:'button',class:'bt-wb '+cls,title:label,'aria-label':label},icon); btns.append(b); return b; };
  const tipsB=mk('bt-wtips','Show tips',ICON.tips);
  let fadeB=null,pinB=null,thruB=null;
  if(OVERLAY){
    fadeB=mk('bt-wfade','See-through: click or scroll to change',ICON.fade+'<span></span>');
    pinB=mk('bt-wpin','Keep on top of the game',ICON.pin);
    thruB=mk('bt-wthru','Click-through: clicks go to the game',ICON.through);
  }
  const fullB=mk('bt-wfull',PAGE==='toolkit'?'Open in the toolkit':'Open in Farm Schematics',ICON.full);
  if(PIP&&!opener()) fullB.hidden=true;
  let closeB=null;
  if(OVERLAY) closeB=mk('bt-wclose','Close',ICON.close);
  bar.append(name,btns);
  D.body.prepend(bar);

  let st=OVERLAY?{opacity:1,onTop:true,through:false,tips:false}:Object.assign({tips:false},wget(id));
  function render(){
    html.classList.toggle('bt-tips-off',!st.tips);
    tipsB.setAttribute('aria-pressed',String(!!st.tips)); tipsB.title=st.tips?'Hide tips':'Show tips'; tipsB.setAttribute('aria-label',tipsB.title);
    if(OVERLAY){
      fadeB.querySelector('span').textContent=Math.round(st.opacity*100)+'%';
      fadeB.setAttribute('aria-pressed',String(st.opacity<1));
      pinB.setAttribute('aria-pressed',String(!!st.onTop));
      pinB.title=st.onTop?'On top of the game (click to let other windows cover it)':'Keep on top of the game';
      thruB.setAttribute('aria-pressed',String(!!st.through));
      thruB.title=st.through?'Click-through is on: clicks go to the game. Click here to use this window again.':'Click-through: let clicks go to the game';
      html.classList.toggle('bt-through',!!st.through);
    }
  }
  function set(k,v){ st[k]=v; render(); if(OVERLAY) return APP.overlay.set(k,v); wset(id,k,v); return Promise.resolve(); }
  tipsB.addEventListener('click',()=>set('tips',!st.tips));
  fullB.addEventListener('click',()=>openFull(PAGE==='toolkit'?card.tab:farmId()));
  if(OVERLAY){
    const STEPS=[1,.85,.7,.55,.4];
    fadeB.addEventListener('click',()=>{ const i=STEPS.findIndex(s=>s<st.opacity-.01); set('opacity',i<0?1:STEPS[i]); });
    fadeB.addEventListener('wheel',e=>{ e.preventDefault(); set('opacity',Math.round(Math.min(1,Math.max(.2,st.opacity+(e.deltaY<0?.05:-.05)))*100)/100); },{passive:false});
    pinB.addEventListener('click',()=>set('onTop',!st.onTop));
    // With click-through on, the window ignores the mouse except while it is over this button.
    thruB.addEventListener('click',()=>{ set('through',!st.through).then(()=>{ if(st.through) APP.overlay.passThrough(false); }); });
    thruB.addEventListener('mouseenter',()=>{ if(st.through) APP.overlay.passThrough(false); });
    thruB.addEventListener('mouseleave',()=>{ if(st.through) APP.overlay.passThrough(true); });
    closeB.addEventListener('click',()=>APP.overlay.close());
    APP.overlay.state().then(s=>{ if(s){ st=Object.assign(st,s); render(); } });
    if(APP.overlay.onState) APP.overlay.onState(s=>{ st=Object.assign(st,s); render(); });
  }
  render();

  // The farm page: the bar's build list follows the build shown, and the window is named after it.
  function named(){ D.title=card.title()+(PAGE==='farm'&&farmName()?' · '+farmName():'')+' · '+(PAGE==='toolkit'?'Bedrock Toolkit':'Farm Schematics'); if(sel) sel.value=farmId(); }
  if(PAGE==='farm'&&typeof window.pickFarm==='function'){ const pick=window.pickFarm; window.pickFarm=id=>{ pick(id); named(); }; }
  named();
  html.classList.add('bt-wready');
  // Canvases and maps size themselves to the card's new width.
  requestAnimationFrame(()=>{ window.dispatchEvent(new Event('resize')); if(PAGE==='farm'&&typeof window.drawIso==='function') try{ window.drawIso(); }catch(e){} });
}
function missing(){
  const box=el('div',{class:'bt-wmissing'});
  box.innerHTML='<p><b>This card isn\'t in this version of the page.</b></p><p>It may have been renamed. Open the full page and pop it out again.</p>';
  const row=el('div',{class:'row-btns'});
  const b=el('button',{type:'button',class:'btn primary'}); b.textContent=PAGE==='toolkit'?'Open the toolkit':'Open Farm Schematics';
  b.addEventListener('click',()=>openFull(''));
  row.append(b);
  if(OVERLAY){ const x=el('button',{type:'button',class:'btn'}); x.textContent='Close'; x.addEventListener('click',()=>APP.overlay.close()); row.append(x); }
  box.append(row); D.body.prepend(box); html.classList.add('bt-wready','bt-wgone');
}
function opener(){
  try{ let o=window.opener||(window.parent!==window&&window.parent.opener)||null; if(!o||o.closed) return null; void o.location.href; return o; }catch(e){ return null; }
}
// Shows the full page at a tool (toolkit) or build (farm page): the app's main window, the page that opened
// this one, or a new tab.
function openFull(where){
  if(OVERLAY&&APP.overlay.openFull){ APP.overlay.openFull({page:PAGE,hash:where||''}); return; }
  const o=opener();
  if(o){ try{ if(PAGE==='toolkit'&&typeof o.showTab==='function'&&where) o.showTab(where); else if(where) o.location.hash=where; o.focus(); return; }catch(e){} }
  const u=new URL(location.href); u.search=''; u.hash=where||''; window.open(u.href,'_blank');
}

/* ---------- keeping windows in step ---------- */
// Settings that only change how a window looks never need a reload.
const VIEW_ONLY=/^(bt\.(theme|edition|layouts|migrated|widgets|currentMap|java\.currentMap)|fs\.(farm|ghost|tex|layerReq))$/;
let staleT=null, toast=null;
window.addEventListener('storage',e=>{
  if(!e.key||!/^(bt|fs)\./.test(e.key)||VIEW_ONLY.test(e.key)) return;
  clearTimeout(staleT); staleT=setTimeout(stale,700);
});
function stale(){
  if(!D.hasFocus()&&mayReload()){ reload(); return; }
  showToast();
}
function mayReload(){
  if(pipWin&&!pipWin.closed) return false; // reloading would close the floating window
  // A picture or backup picked from the PC can't come back after a reload.
  return ![...D.querySelectorAll('input[type=file]')].some(i=>i.files&&i.files.length);
}
function reload(){
  try{ sessionStorage.setItem('bt.scroll',JSON.stringify({u:location.href,y:scrollY})); }catch(e){}
  location.reload();
}
function showToast(){
  if(toast){ toast.hidden=false; return; }
  toast=el('div',{class:'bt-toast',role:'status'});
  toast.innerHTML='<span>Changed in another window.</span>';
  const r=el('button',{type:'button',class:'btn small primary'}); r.textContent='Refresh';
  const x=el('button',{type:'button',class:'btn small ghost','aria-label':'Dismiss'}); x.textContent='Not now';
  r.addEventListener('click',reload); x.addEventListener('click',()=>{ toast.hidden=true; });
  toast.append(r,x); D.body.append(toast);
}
function restoreScroll(){
  try{ const s=JSON.parse(sessionStorage.getItem('bt.scroll')); sessionStorage.removeItem('bt.scroll');
    if(s&&s.u===location.href&&s.y>0) requestAnimationFrame(()=>scrollTo(0,s.y)); }catch(e){}
}

const STYLE=`
.bt-pophost{position:relative}
.bt-popgap{padding-right:40px!important}
.bt-popbtn{position:absolute;top:15px;right:15px;width:32px;height:32px;display:grid;place-items:center;padding:0;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--muted);cursor:var(--cur-point,pointer);opacity:.8;transition:background .12s,color .12s,border-color .12s,opacity .12s}
.bt-popbtn svg,.bt-wb svg,.bt-wmark svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.bt-popbtn:hover,.bt-popbtn:focus-visible{opacity:1;color:var(--accent);background:var(--sunk);border-color:var(--line)}
.bt-popbtn:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.bt-popbtn.bt-blocked{color:var(--danger);border-color:var(--danger)}
.bt-toast{position:fixed;right:14px;bottom:14px;z-index:90;display:flex;align-items:center;gap:8px;flex-wrap:wrap;max-width:calc(100vw - 28px);background:var(--surface);color:var(--ink);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:var(--r-sm,7px);padding:8px 10px 8px 12px;box-shadow:0 18px 40px -16px rgba(0,0,0,.45);font-size:.9rem;font-weight:600}
.bt-toast[hidden]{display:none}
html.bt-widget body{background:var(--surface);background-image:none;min-height:100vh}
html.bt-widget .wrap{max-width:none!important;margin:0!important;padding:0!important}
html.bt-widget .shell{display:block!important}
html.bt-widget .shell>.top,html.bt-widget .hotbar,html.bt-widget .wrap>footer,html.bt-widget .wrap>header.top,html.bt-widget #pickers,html.bt-widget .shell>footer{display:none!important}
html.bt-widget [data-bt-whide]{display:none!important}
html.bt-widget .bt-wpath{display:block!important;gap:0!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;background:none!important;max-width:none!important;position:static}
html.bt-widget .bt-wcard{border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;padding:12px 14px 16px!important;gap:12px;margin:0!important;max-width:none!important}
html.bt-widget .bt-wcard+.bt-wcard{border-top:1px solid var(--line)!important}
html.bt-widget .bt-wcard>.pane{border:0;box-shadow:none;padding:0;background:transparent}
html.bt-widget .bt-popbtn,html.bt-widget .bt-popgap>.bt-popbtn{display:none}
html.bt-widget .bt-wcard .cmd-types{display:flex!important;flex-wrap:nowrap;overflow-x:auto;gap:4px;padding-bottom:4px;scrollbar-width:thin}
html.bt-widget .bt-wcard .cmd-types button{flex:none;white-space:nowrap;padding:6px 10px}
html.bt-widget .bt-popgap{padding-right:0!important}
html.bt-tips-off .bt-wcard .hint,html.bt-tips-off .bt-wcard .fine,html.bt-tips-off .bt-wcard .lede,html.bt-tips-off .bt-wcard>h2:first-child,html.bt-tips-off .bt-wcard>.zhead>h2,html.bt-tips-off .bt-wcard>.pane>h2:first-child,html.bt-tips-off .bt-wcard .vtools,html.bt-tips-off .bt-wcard .cellinfo{display:none!important}
.bt-wbar{position:sticky;top:0;z-index:60;display:flex;align-items:center;gap:6px;min-height:38px;padding:3px 4px 3px 10px;background:var(--surface);border-bottom:1px solid var(--line);font-family:var(--f-body,system-ui);user-select:none}
html.bt-overlay .bt-wbar{-webkit-app-region:drag;app-region:drag;background:color-mix(in srgb,var(--surface) 82%,var(--accent) 18%)}
.bt-wname{display:flex;align-items:center;gap:8px;min-width:0;flex:1 1 auto}
.bt-wname h1{margin:0;font:700 .9rem var(--f-display,system-ui);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto}
.bt-wmark{flex:none;width:22px;height:22px;border-radius:6px;display:grid;place-items:center;background:var(--accent);color:var(--accent-ink)}
.bt-wmark svg{width:15px;height:15px;stroke-width:2}
.bt-wsel{flex:1 1 90px;min-width:70px;max-width:220px;width:auto!important;padding:3px 26px 3px 8px!important;font-size:.82rem!important;-webkit-app-region:no-drag;app-region:no-drag}
.bt-wbtns{display:flex;align-items:center;gap:1px;flex:none}
.bt-wb{-webkit-app-region:no-drag;app-region:no-drag;height:28px;min-width:28px;display:inline-flex;align-items:center;justify-content:center;gap:3px;padding:0 5px;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--muted);font:700 .72rem var(--f-mono,monospace);cursor:var(--cur-point,pointer)}
.bt-wb:hover{background:var(--sunk);color:var(--ink)}
.bt-wb[aria-pressed="true"]{color:var(--accent);background:var(--accent-soft);border-color:color-mix(in srgb,var(--accent) 35%,transparent)}
.bt-wb:focus-visible{outline:2px solid var(--accent);outline-offset:-1px}
.bt-wclose:hover{background:var(--danger);color:var(--danger-ink)}
.bt-wfade span:empty{display:none}
html.bt-through .bt-wbar{opacity:.75}
html.bt-through .bt-wthru{opacity:1;color:var(--accent-ink);background:var(--accent)}
html.bt-through body{cursor:default}
@media (max-width:420px){.bt-wfade span{display:none}.bt-wmark{display:none}}
@media (max-width:300px){.bt-wname h1{display:none}}
html.bt-widget{scrollbar-width:thin;scrollbar-color:var(--line-strong) transparent}
.bt-wmissing{padding:18px;display:grid;gap:10px;justify-items:start;min-height:100vh;align-content:start}
html.bt-overlay .bt-wmissing{-webkit-app-region:drag;app-region:drag}
html.bt-overlay .bt-wmissing button{-webkit-app-region:no-drag;app-region:no-drag}
html.bt-wgone .wrap{display:none}
@media print{.bt-popbtn,.bt-toast,.bt-wbar{display:none!important}}
`;

/* ---------- farm page: "Show layer" reaches the build plan in any window ---------- */
// A build step's "Show layer" link moves the build plan: in this window, the full page or a pop-out of the plan.
// In a pop-out without the plan, if no window with the plan answers, the plan pops out at that layer.
function farmLayers(){
  if(PAGE!=='farm'||typeof window.setGroup!=='function'||typeof window.groupOf!=='function') return;
  let chan=null; try{ chan=new BroadcastChannel('bt-farm'); }catch(e){ return; }
  const showsPlan=!WKEY||WKEY==='layers';
  chan.addEventListener('message',e=>{ const m=e.data||{};
    if(m.type==='layer'&&showsPlan&&m.farm===farmId()){ window.setGroup(m.g); chan.postMessage({type:'ack',id:m.id}); } });
  if(WKEY==='layers'){ // opened by a "Show layer" link a moment ago
    try{ const r=JSON.parse(localStorage.getItem('fs.layerReq')); if(r&&r.farm===farmId()&&Date.now()-r.t<10000){ localStorage.removeItem('fs.layerReq'); window.setGroup(r.g); } }catch(e){}
  }
  D.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('[data-goto]'); if(!b) return;
    const g=window.groupOf(+b.dataset.goto), farm=farmId(), id=Math.random().toString(36).slice(2);
    chan.postMessage({type:'layer',farm,g,id});
    if(!WKEY||WKEY==='layers') return; // this window has the plan: its own link handler shows the layer
    e.preventDefault(); e.stopImmediatePropagation();
    let got=false; const ack=ev=>{ if(ev.data&&ev.data.type==='ack'&&ev.data.id===id) got=true; };
    chan.addEventListener('message',ack);
    setTimeout(()=>{ chan.removeEventListener('message',ack); if(got) return;
      try{ localStorage.setItem('fs.layerReq',JSON.stringify({farm,g,t:Date.now()})); }catch(err){}
      const plan=CARDS.find(c=>c.key==='layers'); if(plan) popOut(plan,null,{w:540,h:720}); },300);
  },true);
}

addCss();
if(WKEY) widgetMode(); else addButtons();
farmLayers();
restoreScroll();
window.BTPOP={cards:CARDS,popOut,page:PAGE,widget:WKEY};
})();
