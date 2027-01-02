// Weekly smoke test for the Hotbar Tools pages (called Bedrock Toolkit until 2027-01-01) (used by the Thursday update routine).
// Usage: node weekly-check.js [pages folder] [screenshot folder]
// Pages folder defaults to the folder above this one; screenshots are skipped without a folder.
// Checks, at desktop and phone width: every toolkit tab, every farm-page build (all layers, plan tap,
// 3D turns, options, step ticks), the World Viewer's sample land, no JS errors, no sideways scroll,
// once in the Bedrock edition and once in the Java edition (?edition=, added 2026-12-24);
// the same pages inside a sandboxed srcdoc frame like the Claude app viewer (Bedrock); and that every
// Farm Schematics link in the toolkit points at a real build.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'), http=require('http'), path=require('path');
const DIR=path.resolve(process.argv[2]||path.join(__dirname,'..')), SHOTS=process.argv[3];
const url=(f,ed,hash)=>'file://'+encodeURI(path.join(DIR,f))+(ed?'?edition='+ed:'')+(hash||'');
const EDITIONS=['bedrock','java'];
const edCheck=async(pg,want,tag)=>{ const got=await pg.evaluate(()=>document.documentElement.getAttribute('data-edition')); if(got!==want) errs.push(tag+' shows edition '+got+', wanted '+want); };
const KNOWN=/ResizeObserver loop/;   // one harmless notice when the Build tab opens (seen since 2026-11-10)
const SIZES=[[1200,900,'d',false],[390,844,'m',true]];
const errs=[], info=[];
const shot=async(pg,name)=>{ if(SHOTS){ fs.mkdirSync(SHOTS,{recursive:true}); await pg.screenshot({path:path.join(SHOTS,name+'.png')}); } };
const watch=(pg,tag)=>{ pg.on('pageerror',e=>{ if(!KNOWN.test(e.message)) errs.push(tag+': '+e.message); });
  pg.on('console',m=>{ const t=m.text(); if(/^ERR: /.test(t)){ if(!KNOWN.test(t)) errs.push(tag+' '+t); } else if(m.type()==='error'&&!/ERR_FAILED|ERR_NAME|net::/.test(t)) errs.push(tag+' console: '+t); }); };
const sideways=async(fr,tag)=>{ const sw=await fr.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth); if(sw>0) errs.push(tag+' sideways scroll '+sw+'px'); };
const probe='<script>window.addEventListener("error",e=>console.log("ERR: "+e.message))</script>';
const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
let current='';
const srv=http.createServer((q,r)=>{ r.setHeader('content-type','text/html'); r.end(`<!doctype html><body style="margin:0"><iframe style="border:0;width:100vw;height:100vh" sandbox="allow-scripts" srcdoc="${esc(current)}"></iframe>`); });

async function toolkitTabs(fr,pg,tag){
  const tabs=await fr.$$eval('[id^="tab-"]',l=>l.map(e=>e.id.slice(4)));
  for(const t of tabs){ await fr.click('#tab-'+t); await pg.waitForTimeout(150); await sideways(fr,tag+' '+t); }
  return tabs.length;
}
async function farmBuilds(fr,pg,tag){
  const ids=await fr.evaluate(()=>FARMS.map(f=>f.id));
  for(const id of ids){
    await fr.click(`[data-farm="${id}"]`); await pg.waitForTimeout(60);
    const n=await fr.evaluate(()=>ST.groups.length);
    for(let i=1;i<n;i++) await fr.click('#lyNext');
    await fr.locator('#plan').click();
    for(let r=0;r<4;r++) await fr.click('[data-rot="1"]');
    const no=await fr.locator('#fOpts input').count(); for(let i=0;i<no;i++){ await fr.locator('#fOpts input').nth(i).click(); await fr.locator('#fOpts input').nth(i).click(); }
    await fr.click('#steps input[data-step="0"]'); await fr.click('#steps input[data-step="0"]');
    if(await fr.$eval('#fName',e=>!e.textContent.trim())) errs.push(tag+' '+id+' has no name');
    await sideways(fr,tag+' '+id);
  }
  return ids;
}

(async()=>{
  await new Promise(r=>srv.listen(0,r));
  const b=await chromium.launch();
  const tk=fs.readFileSync(path.join(DIR,'Bedrock Toolkit.html'),'utf8');
  for(const [w,h,tag,mob] of SIZES){
    const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:mob,hasTouch:mob}); await ctx.route(/fonts\.|cloudflareinsights/,r=>r.abort());
    let pg;
    for(const ed of EDITIONS){
    const et=tag+(ed==='java'?' java':''), sn=tag+(ed==='java'?'-java':'');
    // Toolkit on its own
    pg=await ctx.newPage(); watch(pg,'toolkit '+et);
    await pg.goto(url('Bedrock Toolkit.html',ed)); await pg.waitForTimeout(600); await edCheck(pg,ed,'toolkit '+et);
    const nt=await toolkitTabs(pg.mainFrame(),pg,'toolkit '+et);
    await pg.click('#tab-farms'); await shot(pg,'toolkit-'+sn+'-farms');
    await pg.locator('#panel-farms a[href*="Farm%20Schematics.html#"]:visible').first().click(); await pg.waitForLoadState(); await pg.waitForTimeout(400);
    const opened=await pg.$eval('#fName',e=>e.textContent).catch(()=>null);
    if(!opened) errs.push(et+' farm link from the toolkit did not open a build');
    else await edCheck(pg,ed,'farm page from a toolkit link '+et);
    await pg.click('a.back'); await pg.waitForLoadState(); await pg.waitForTimeout(300);
    info.push(`${et}: toolkit ${nt} tabs, farm link opened "${opened}", back to "${await pg.title()}"`);
    await pg.close();
    // Farm page on its own
    pg=await ctx.newPage(); watch(pg,'farms '+et);
    await pg.goto(url('Farm Schematics.html',ed,'#iron')); await pg.waitForTimeout(500); await edCheck(pg,ed,'farms '+et);
    const ids=await farmBuilds(pg.mainFrame(),pg,'farms '+et); await shot(pg,'farms-'+sn);
    info.push(`${et}: farm page ${ids.length} builds stepped through`);
    if(tag==='d'&&ed==='bedrock'){ const links=[...new Set([...tk.matchAll(/Farm%20Schematics\.html#([a-z0-9]+)/g)].map(m=>m[1]))], miss=links.filter(l=>!ids.includes(l));
      info.push(`toolkit links to ${links.length} builds, missing: ${miss.join(', ')||'none'}`); if(miss.length) errs.push('toolkit links to missing builds: '+miss.join(', ')); }
    await pg.close();
    // World Viewer on its own
    if(fs.existsSync(path.join(DIR,'World Viewer.html'))){
      pg=await ctx.newPage(); watch(pg,'viewer '+et);
      await pg.goto(url('World Viewer.html',ed)); await pg.waitForTimeout(800); await edCheck(pg,ed,'viewer '+et);
      const sb=await pg.$('button:has-text("ample land")'); if(sb){ await sb.click(); await pg.waitForTimeout(2500); } else errs.push(et+' World Viewer has no Sample land button');
      await sideways(pg.mainFrame(),'viewer '+et); await shot(pg,'viewer-'+sn);
      info.push(`${et}: World Viewer sample land ${sb?'opened':'missing'}`); await pg.close();
    }
    }
    // Back to Bedrock for the srcdoc runs below (a sandboxed frame can't read the saved edition anyway)
    pg=await ctx.newPage(); await pg.goto(url('Bedrock Toolkit.html','bedrock')); await pg.close();
    // The same pages in a sandboxed srcdoc frame (Claude app viewer)
    for(const f of ['Bedrock Toolkit.html','Farm Schematics.html','World Viewer.html']){
      if(!fs.existsSync(path.join(DIR,f))) continue;
      current=fs.readFileSync(path.join(DIR,f),'utf8').replace('<head>','<head>'+probe);
      pg=await ctx.newPage(); watch(pg,'srcdoc '+f+' '+tag);
      await pg.goto(`http://127.0.0.1:${srv.address().port}/`); await pg.waitForTimeout(900);
      const fr=pg.frames()[1];
      if(f==='Bedrock Toolkit.html'){ await toolkitTabs(fr,pg,'srcdoc toolkit '+tag); await fr.click('#tab-farms'); await fr.click('#panel-farms a[href*="Farm%20Schematics.html#"]'); await pg.waitForTimeout(300);
        const note=await fr.$eval('.fsNote',e=>e.textContent).catch(()=>''); if(!/can't open other files/.test(note)) errs.push(tag+' srcdoc toolkit: no "open it on its own" note after a farm link'); }
      else if(f==='Farm Schematics.html') await farmBuilds(fr,pg,'srcdoc farms '+tag);
      else { const sb=await fr.$('button:has-text("ample land")'); if(sb){ await sb.click(); await pg.waitForTimeout(2500); } }
      await shot(pg,'srcdoc-'+f.split(' ')[0].toLowerCase()+'-'+tag);
      await pg.close();
    }
    info.push(`${tag}: srcdoc frame runs done`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(info.join('\n')); console.log(errs.length?'PROBLEMS:\n'+errs.join('\n'):'no errors');
  process.exit(errs.length?1:0);
})();
