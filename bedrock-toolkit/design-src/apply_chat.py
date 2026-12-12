"""Adds the "Chat & titles" command builder (tellraw / titleraw with § colors and a live preview) to the toolkit.
Usage: python3 apply_chat.py <toolkit.html>"""
import sys
from pathlib import Path

p = Path(sys.argv[1])
html = p.read_text(encoding="utf-8")
if "id=\"syKind\"" in html:
    sys.exit("chat builder already present")


def once(h, old, new, label):
    n = h.count(old)
    if n != 1:
        sys.exit(f"stopped: {label}: expected 1 match, found {n}")
    return h.replace(old, new)


CSS = """/* Chat and title builder */
.sycolors{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:5px}
.sycolors button{font:inherit;font-size:.74rem;font-weight:600;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-sm);padding:5px 6px 5px 5px;display:flex;align-items:center;gap:6px;cursor:var(--cur-point);min-width:0}
.sycolors button:hover{border-color:var(--line-strong);background:var(--sunk)}
.sycolors button i{display:block;width:16px;height:16px;border-radius:4px;flex:none;box-shadow:inset 0 0 0 1px rgba(128,128,128,.45)}
.sycolors button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sypre{background:#1B1B1B;color:#FFFFFF;border-radius:var(--r-sm);padding:12px 14px;font-family:var(--f-mono);font-size:1rem;line-height:1.5;min-height:2.6em;overflow-wrap:anywhere;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.sypre.title{text-align:center;font-size:1.6rem;padding:22px 14px}
.sypre.sub{text-align:center;font-size:1.1rem}
.sypre.bar{text-align:center;font-size:.95rem}
.sypre .k{opacity:.75;letter-spacing:.08em}
.sypre:empty::before{content:"The preview shows up here.";color:#888;font-family:var(--f-body)}
"""
html = once(html, "/* BT-GEN-CSS:START */", CSS + "/* BT-GEN-CSS:START */", "css anchor")

FORM = """        <div class="form" data-cmd="say" hidden>
          <div class="row2">
            <label class="field"><span>Send as</span>
              <select id="syKind">
                <option value="chat">Chat message (/tellraw)</option>
                <option value="title">Big title on screen (/titleraw)</option>
                <option value="subtitle">Subtitle under the title (/titleraw)</option>
                <option value="actionbar">Action bar, above the hotbar (/titleraw)</option>
                <option value="times">How long titles stay (/title times)</option>
                <option value="clear">Clear titles from the screen (/title clear)</option>
              </select>
            </label>
            <label class="field" id="syTextField"><span>Text</span><input id="syText" type="text" maxlength="500" value="§6Welcome §fto my world§r, have fun!" autocomplete="off" spellcheck="false"></label>
          </div>
          <div class="row3" id="syTimes" hidden>
            <label class="field"><span>Fade in (seconds)</span><input id="syIn" type="number" min="0" max="600" step="0.5" value="0.5"></label>
            <label class="field"><span>Stay (seconds)</span><input id="syStay" type="number" min="0" max="600" step="0.5" value="3.5"></label>
            <label class="field"><span>Fade out (seconds)</span><input id="syOut" type="number" min="0" max="600" step="0.5" value="1"></label>
          </div>
          <div class="form" id="syTools">
            <p class="field"><span>Colors: click one to put its code where the cursor is</span></p>
            <div class="sycolors" id="syColors"></div>
            <div class="row-btns">
              <button type="button" class="btn small" data-sy="§l"><b>Bold</b></button>
              <button type="button" class="btn small" data-sy="§o"><i>Italic</i></button>
              <button type="button" class="btn small" data-sy="§k">Scrambled</button>
              <button type="button" class="btn small" data-sy="§r">Back to plain</button>
            </div>
            <div class="sypre" id="syPre" aria-live="polite"></div>
            <p class="fine" id="syNote"></p>
          </div>
        </div>
"""
html = once(html, '        <div class="form" data-cmd="tp" hidden>', FORM + '        <div class="form" data-cmd="tp" hidden>', "tp form")

html = once(html, "  {id:'tp',label:'Teleport',",
            "  {id:'say',label:'Chat & titles',title:'Send a colored message or a title',hint:'Colors and styles are § codes, which Bedrock reads in chat, titles, signs and name tags. Pick a color to add its code where the cursor is; the preview shows how the text will look. Players need chat turned on to see chat messages.',target:true},\n  {id:'tp',label:'Teleport',",
            "cmd types")

JS = r"""
/* Chat & titles: Bedrock's § color and style codes, with a preview */
const SY_COLORS=[['0','Black','#000000'],['1','Dark blue','#0000AA'],['2','Dark green','#00AA00'],['3','Dark aqua','#00AAAA'],['4','Dark red','#AA0000'],['5','Dark purple','#AA00AA'],['6','Gold','#FFAA00'],['7','Gray','#AAAAAA'],['8','Dark gray','#555555'],['9','Blue','#5555FF'],['a','Green','#55FF55'],['b','Aqua','#55FFFF'],['c','Red','#FF5555'],['d','Light purple','#FF55FF'],['e','Yellow','#FFFF55'],['f','White','#FFFFFF'],['g','Minecoin gold','#DDD605'],['h','Quartz','#E3D4D1'],['i','Iron','#CECACA'],['j','Netherite','#443A3B'],['m','Redstone','#971607'],['n','Copper','#B4684D'],['p','Gold block','#DEB12D'],['q','Emerald','#47A036'],['s','Diamond','#2CBAA8'],['t','Lapis','#21497B'],['u','Amethyst','#9A5CC6'],['v','Resin','#EB7114']];
$('#syColors').innerHTML=SY_COLORS.map(([c,n,h])=>'<button type="button" data-sy="§'+c+'" title="§'+c+'"><i style="background:'+h+'"></i><span>'+esc(n)+'</span></button>').join('');
function syInsert(code){ const i=$('#syText'), s=i.selectionStart||0, e=i.selectionEnd||0; i.value=i.value.slice(0,s)+code+i.value.slice(e); i.focus(); i.setSelectionRange(s+code.length,s+code.length); renderCmd(); }
$('[data-cmd="say"]').addEventListener('click',e=>{ const b=e.target.closest('[data-sy]'); if(b) syInsert(b.dataset.sy); });
function syPreview(txt){
  const col=new Map(SY_COLORS.map(([c,,h])=>[c,h])); let color='#FFFFFF', bold=false, ital=false, obf=false, out='';
  const parts=txt.split(/(§.)/);
  for(const p of parts){ if(/^§./.test(p)){ const c=p[1].toLowerCase(); if(col.has(c)){ color=col.get(c); bold=ital=obf=false; } else if(c==='l') bold=true; else if(c==='o') ital=true; else if(c==='k') obf=true; else if(c==='r'){ color='#FFFFFF'; bold=ital=obf=false; } continue; }
    if(!p) continue; out+='<span style="color:'+color+(bold?';font-weight:700':'')+(ital?';font-style:italic':'')+'"'+(obf?' class="k" title="Scrambled letters that keep changing in-game"':'')+'>'+esc(obf?p.replace(/\S/g,'▒'):p)+'</span>'; }
  return out;
}
"""
html = once(html, "\nlet cmd='give';\nfunction setCmd(id){", JS + "\nlet cmd='give';\nfunction setCmd(id){", "setCmd")

BRANCH = """  if(cmd==='say'){
    const k=$('#syKind').value, txt=$('#syText').value, plain=k==='times'||k==='clear';
    $('#syTextField').hidden=plain; $('#syTools').hidden=plain; $('#syTimes').hidden=k!=='times';
    const raw=JSON.stringify({rawtext:[{text:txt}]});
    if(k==='chat') out='/tellraw '+T+' '+raw;
    else if(k==='times'){ const tk=s=>Math.round(Math.max(0,parseFloat($(s).value)||0)*20); out='/title '+T+' times '+tk('#syIn')+' '+tk('#syStay')+' '+tk('#syOut'); }
    else if(k==='clear') out='/title '+T+' clear';
    else out='/titleraw '+T+' '+k+' '+raw;
    if(!plain&&!txt.trim()) err='Type the text to show.';
    const pre=$('#syPre'); pre.className='sypre'+(k==='title'?' title':k==='subtitle'?' sub':k==='actionbar'?' bar':''); pre.innerHTML=syPreview(txt);
    $('#syNote').textContent=k==='subtitle'?'A subtitle only shows while a title is on screen: send the title right after it (or send the subtitle first, then the title).':k==='actionbar'?'The action bar text sits above the hotbar for a few seconds.':k==='title'?'Titles fade in, stay and fade out for the times set with "How long titles stay" (0.5 s, 3.5 s and 1 s unless you change them).':k==='chat'?'Shows in chat for the players you pick, with no name in front of it. Use /say for a plain message with your name.':'';
  }
"""
html = once(html, "  if(cmd==='xp'){\n", BRANCH + "  if(cmd==='xp'){\n", "xp branch")
p.write_text(html, encoding="utf-8")
print("chat builder added", len(html))
