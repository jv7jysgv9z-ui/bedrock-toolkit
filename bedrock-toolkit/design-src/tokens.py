"""Shared design tokens for the Bedrock Toolkit redesign (toolkit, farm page, world viewer, website).
Run as a module: tokens.light_block(), tokens.dark_block(), tokens.cursor_url()."""
import urllib.parse

# Original "player map marker" cursor: a white kite arrow with a dark outline, tip at the top.
CURSOR_SVG = ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="28" viewBox="0 0 24 28">'
              '<path d="M12 2L22 25L12 19L2 25Z" fill="#FFFFFF"/>'
              '<path d="M12 2L12 19L2 25Z" fill="#D6DAE0"/>'
              '<path d="M12 2L22 25L12 19L2 25Z" fill="none" stroke="#1A1D22" stroke-width="2" stroke-linejoin="round"/>'
              '</svg>')


def cursor_url():
    enc = urllib.parse.quote(CURSOR_SVG, safe="=:/ ,")
    return 'url("data:image/svg+xml,' + enc + '") 12 2,pointer'


LIGHT = {
    "bg": "#F3F1EC", "surface": "#FFFFFF", "sunk": "#ECE8E0", "ink": "#17191D", "muted": "#5E646D",
    "line": "#DAD6CD", "line-strong": "#C2BDB2", "dot": "rgba(23,25,29,.08)",
    "accent": "#B4530A", "accent-ink": "#FFFFFF", "accent-soft": "#FBEBDC", "accent-glow": "rgba(180,83,10,.22)",
    "xp": "#2A721B", "danger": "#C0392B", "danger-ink": "#FFFFFF", "warn": "#8A5A00", "warn-soft": "#F9EDCF", "ok-soft": "#E3F2D9",
    "ow": "#2E7D1E", "ne": "#B42A22",
    "slot": "#E7E3DB", "slot-hi": "#FFFFFF", "slot-lo": "#B9B3A7",
    "bar": "#1B2028", "bar-slot": "#2F3640", "bar-ink": "#EEF1F5", "bar-sel": "#F2B544",
    "map-bg": "#EEEBE3", "sim": "rgba(180,83,10,.12)",
    "z-housing": "#7B4FD9", "z-farm": "#4C951E", "z-animals": "#B37A12", "z-storage": "#2E6FC0", "z-mobfarm": "#C33A2C",
    "z-redstone": "#B5327B", "z-path": "#757A73", "z-portal": "#128A87", "z-other": "#8C6B48",
    "slime": "rgba(76,180,60,.30)",
    "o-coal": "#3B3B3B", "o-copper": "#C0683A", "o-iron": "#C99A7A", "o-lapis": "#2A57BF", "o-gold": "#D9A520", "o-redstone": "#C42F27",
    "o-diamond": "#2BB3AA", "o-emerald": "#239A50", "o-nether_quartz": "#B9AD9E", "o-nether_gold": "#E0962A", "o-ancient_debris": "#6E4B3B",
    "sky-day": "#E9B949", "sky-dusk": "#D9774A", "sky-night": "#33406F", "moon-lit": "#F1EBD2", "moon-dark": "#3A3F4A",
    "shadow": "0 1px 2px rgba(23,25,29,.05),0 12px 32px -20px rgba(23,25,29,.28)",
}
DARK = {
    "bg": "#0F1216", "surface": "#171B21", "sunk": "#1F252D", "ink": "#E8EBEF", "muted": "#9AA3AE",
    "line": "#2B333D", "line-strong": "#3C4652", "dot": "rgba(232,235,239,.06)",
    "accent": "#F2B544", "accent-ink": "#1A1206", "accent-soft": "#372B12", "accent-glow": "rgba(242,181,68,.22)",
    "xp": "#8CD65A", "danger": "#FF7B6B", "danger-ink": "#1A0F0E", "warn": "#F2C24D", "warn-soft": "#3A3017", "ok-soft": "#203318",
    "ow": "#8CD65A", "ne": "#FF8A7A",
    "slot": "#232931", "slot-hi": "#343C47", "slot-lo": "#0A0C0F",
    "bar": "#0A0C0F", "bar-slot": "#2A313B", "bar-ink": "#E8EBEF", "bar-sel": "#F2B544",
    "map-bg": "#12161B", "sim": "rgba(242,181,68,.14)",
    "z-housing": "#A88BFF", "z-farm": "#86D24C", "z-animals": "#E3B04B", "z-storage": "#6AA6F2", "z-mobfarm": "#FF7366",
    "z-redstone": "#F07AB8", "z-path": "#9A96A3", "z-portal": "#4FD1C5", "z-other": "#C9A27E",
    "slime": "rgba(120,220,90,.26)",
    "o-coal": "#9A9A9A", "o-copper": "#E08A5C", "o-iron": "#E0B897", "o-lapis": "#6E93F0", "o-gold": "#F2C44B", "o-redstone": "#FF6B5E",
    "o-diamond": "#5FE3D9", "o-emerald": "#4FD07E", "o-nether_quartz": "#E6DDD0", "o-nether_gold": "#F5B24E", "o-ancient_debris": "#B98A70",
    "sky-day": "#E5B84E", "sky-dusk": "#E08A5C", "sky-night": "#5161A0", "moon-lit": "#F1EBD2", "moon-dark": "#2A2E37",
    "shadow": "0 1px 2px rgba(0,0,0,.3),0 12px 32px -20px rgba(0,0,0,.7)",
}
FONTS = {
    "f-display": "'Bricolage Grotesque','Segoe UI',system-ui,sans-serif",
    "f-body": "'Manrope',system-ui,-apple-system,'Segoe UI',sans-serif",
    "f-mono": "'JetBrains Mono',ui-monospace,'Cascadia Mono',Consolas,monospace",
    "r": "10px", "r-sm": "7px", "r-lg": "14px",
}
FONT_LINK = ('<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800'
             '&family=Manrope:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">')


def _vars(d, indent="  "):
    return "\n".join(indent + "--" + k + ":" + v + ";" for k, v in d.items())


def light_block():
    return ":root{\n" + _vars(LIGHT) + "\n" + _vars(FONTS) + "\n  --cur-point:" + cursor_url() + ";\n  color-scheme:light;\n}"


def dark_block():
    body = _vars(DARK, "    ") + "\n    color-scheme:dark;"
    return ("@media (prefers-color-scheme: dark){\n  :root:not([data-theme=\"light\"]){\n" + body + "\n  }\n}\n"
            ":root[data-theme=\"dark\"]{\n" + body + "\n}")


def tokens_css():
    return light_block() + "\n" + dark_block() + "\n"


# Early theme set so the page never flashes the wrong colors; the toolkit stores bt.theme as JSON.
THEME_BOOT = ('<script>try{var t=JSON.parse(localStorage.getItem("bt.theme"));'
              'if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);}catch(e){}</script>')

# Theme button behaviour (auto -> light -> dark). Needs a #themeBtn in the page.
THEME_JS = r"""(function(){ const b=document.getElementById('themeBtn'); if(!b) return;
  const ICONS={auto:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4v16A8 8 0 0 0 12 4Z" fill="currentColor" stroke="none"/></svg>',
    light:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
    dark:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z"/></svg>'};
  const NAMES={auto:'Theme: follows your device. Click for light.',light:'Theme: light. Click for dark.',dark:'Theme: dark. Click to follow your device.'};
  function read(){ try{ const t=JSON.parse(localStorage.getItem('bt.theme')); return t==='light'||t==='dark'?t:'auto'; }catch(e){ return 'auto'; } }
  function apply(t){ if(t==='auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme',t);
    b.innerHTML=ICONS[t]; b.setAttribute('aria-label',NAMES[t]); b.title=NAMES[t]; }
  apply(read());
  b.addEventListener('click',()=>{ const t={auto:'light',light:'dark',dark:'auto'}[read()]; try{ localStorage.setItem('bt.theme',JSON.stringify(t)); }catch(e){} apply(t); });
  window.addEventListener('storage',e=>{ if(e.key==='bt.theme') apply(read()); });
})();"""

THEME_BTN = '<button type="button" class="btn ghost icon" id="themeBtn" aria-label="Theme"></button>'

if __name__ == "__main__":
    print(tokens_css())
