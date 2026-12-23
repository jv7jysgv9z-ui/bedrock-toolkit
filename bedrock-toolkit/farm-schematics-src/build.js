const fs=require('fs'), d=__dirname+'/';
const base=fs.readFileSync(d+'base.css','utf8'), tokens=base.slice(base.indexOf(':root{'),base.indexOf('*{box-sizing:border-box}')).trim();
const html=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Farm Schematics</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Manrope:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<style>
/* Same colors and fonts as the Bedrock Toolkit, so the two pages feel like one tool. */
${tokens}
${fs.readFileSync(d+'style.css','utf8').trim()}
</style>
</head>
<body>
<script>try{var t=JSON.parse(localStorage.getItem("bt.theme"));if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);}catch(e){}</script>
<script>(function(){var e="bedrock";try{var q=/[?&]edition=(java|bedrock)\\b/i.exec(location.search);if(q){e=q[1].toLowerCase();localStorage.setItem("bt.edition",JSON.stringify(e));var u=new URL(location.href);u.searchParams.delete("edition");history.replaceState(history.state,"",u.href);}else if(JSON.parse(localStorage.getItem("bt.edition"))==="java")e="java";}catch(x){}document.documentElement.setAttribute("data-edition",e);})();</script>
<script>(function(){if(!/[?&]widget=[\\w-]/.test(location.search))return;var d=document.documentElement;d.classList.add("bt-widget");var s=document.createElement("style");s.textContent="html.bt-widget:not(.bt-wready) body{visibility:hidden}";(document.head||d).appendChild(s);setTimeout(function(){d.classList.add("bt-wready")},5000);})();</script>
${fs.readFileSync(d+'body.html','utf8').trim()}
<script>
${fs.readFileSync(d+'../shared-src/blocktex.js','utf8').trim()}
</script>
<script>
${fs.readFileSync(d+'logic.js','utf8').trim()}

${fs.readFileSync(d+'ui.js','utf8').trim()}

${fs.readFileSync(d+'theme.js','utf8').trim()}

${fs.readFileSync(d+'../shared-src/popout.js','utf8').trim()}
</script>
</body>
</html>
`;
fs.writeFileSync(d+'../Farm Schematics.html',html);
console.log('wrote',html.length,'bytes');
