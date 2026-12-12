/* Theme button: auto, light, dark. Shared setting bt.theme with the toolkit. */
(function(){ const b=document.getElementById('themeBtn'); if(!b) return;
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
})();
