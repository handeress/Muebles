/* comun.js 1.0 · lo que comparten Planos, Cuadros, Taller y Obra (28/12/2026). COPIA MAESTRA: Bitacora-datos/herramientas/comun/comun.js.
   No se edita en la app: se cambia aquí y `herramientas/comunes.py poner` lo lleva a todas. La revisión diaria avisa si alguna quedó distinta.
   Uso: <script src="comun.js"></script> antes del código de la app. No guarda ni conoce datos: todo se lo pasa la app. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 2400); }

  // Llave de la Bitácora, la misma para todas las apps de handeress.github.io. '' si no está.
  function llave() {
    return new Promise(res => {
      try {
        const r = indexedDB.open('bitacora'); r.onerror = () => res('');
        r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) { } res(''); };
        r.onsuccess = () => {
          const db = r.result, fin = v => { db.close(); res(v || ''); };
          try { if (!db.objectStoreNames.contains('meta')) return fin(''); const g = db.transaction('meta').objectStore('meta').get('token'); g.onsuccess = () => fin(g.result && g.result.v); g.onerror = () => fin(''); } catch (e) { fin(''); }
        };
      } catch (e) { res(''); }
    });
  }

  /* Archivos: primero lo guardado en el aparato; la red solo si no está o si se pide fresco.
     o = {cache:'planos-datos', dueno, repo:ruta=>'repo', token:()=>llave, demo:ruta=>Blob (solo en ?demo)} */
  function archivos(o) {
    let urls = {}; const est = { sin: false };   // sin: la última vez no hubo señal de verdad (aunque el celular diga que está conectado)
    const abrir = async () => { try { return await caches.open(o.cache); } catch (e) { return null; } };
    async function red(ruta) {
      let r; try { r = await fetch('https://api.github.com/repos/' + o.dueno + '/' + o.repo(ruta) + '/contents/' + ruta.split('/').map(encodeURIComponent).join('/'),
        { cache: 'no-store', headers: { 'Authorization': 'Bearer ' + o.token(), 'Accept': 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28' } }); est.sin = false; } catch (e) { est.sin = true; throw new Error('Sin señal: se muestra lo guardado.'); }
      if (!r.ok) { const e = new Error(r.status === 401 ? 'La llave no sirve o venció.' : 'No se pudo traer ' + ruta + ' (' + r.status + ').'); e.status = r.status; throw e; }
      return r.blob();
    }
    async function archivo(ruta, v, fresco) {
      if (o.demo) return o.demo(ruta);
      const k = 'https://datos.local/' + ruta + '?v=' + (v || ''), c = await abrir(), g = c && await c.match(k);
      if (g && !fresco) return g.blob();
      if (!o.token() || !navigator.onLine) { if (g) return g.blob(); throw new Error('sin señal'); }
      let b; try { b = await red(ruta); } catch (e) { if (g && !e.status) return g.blob(); throw e; } if (c) await c.put(k, new Response(b)); return b;
    }
    async function url(ruta, v) { const k = ruta + '|' + v; if (!urls[k]) urls[k] = URL.createObjectURL(await archivo(ruta, v)); return urls[k]; }
    return { cache: abrir, est, red, archivo, url, olvidar: () => { urls = {}; } };
  }

  // Recuerda dónde estabas para volver ahí al recargar o reabrir (hasta 12 h). Devuelve la función que guarda.
  function lugar(S, clave, campos, no) {
    try { const o = JSON.parse(localStorage.getItem(clave) || 'null'); if (o && Date.now() - o.t < 12 * 3600e3 && no.indexOf(o.vista) < 0) campos.forEach(k => { if (o[k] != null) S[k] = o[k]; }); } catch (e) { }
    return () => { try { const o = { t: Date.now() }; campos.forEach(k => { o[k] = S[k]; }); localStorage.setItem(clave, JSON.stringify(o)); } catch (e) { } };
  }

  // Atrás por niveles: sube de nivel = un paso más en el historial; mismo nivel = no apila; baja = retrocede.
  function historial(L) {
    const n = (history.state && history.state.n) || 0;
    if (L > n) { for (let i = n + 1; i <= L; i++) history.pushState({ n: i }, ''); } else if (L === n) history.replaceState({ n: L }, ''); else history.go(L - n);
  }

  // Aviso con botón Instalar (sale solo cuando el celular lo ofrece). Se pinta donde esté #instBar.
  let ev = null;
  function barra() {
    const b = $('#instBar'); if (!b) return; if (!ev) { b.innerHTML = ''; return; }
    b.innerHTML = '<div style="display:flex;gap:10px;align-items:center;margin:8px 12px 0;padding:10px 12px;background:#fffdf8;color:#1d1b18;border:1px solid #c2410c;border-radius:10px"><span style="flex:1">Instala ' + esc(document.title) + ' en la pantalla del celular.</span><button class="btn" aria-label="Instalar" style="background:#c2410c;color:#fff">Instalar</button></div>';
    b.querySelector('button').onclick = async () => { const e = ev; if (!e) return; e.prompt(); try { await e.userChoice; } catch (_) { } ev = null; barra(); };
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; barra(); });
  window.addEventListener('appinstalled', () => { ev = null; barra(); });

  // 3D: le agrega al visor el código que guarda la vista y lo recarga si el celular lo borró. extra = código propio de la app.
  const VISOR_JS = "/* Agregado por la app: recuerda la vista del 3D y lo recarga solo si el celular lo borr\u00f3 al cambiar de app. */\n(function(){\n  var K='visor3d:'+(window.__VK||location.pathname);\n  var cv=document.querySelector('canvas'), perdido=false;\n  if(cv)cv.addEventListener('webglcontextlost',function(){perdido=true;});\n  function glPerdido(){try{var g=cv&&(cv.getContext('webgl')||cv.getContext('experimental-webgl'));return perdido||(g&&g.isContextLost&&g.isContextLost());}catch(e){return perdido;}}\n  var V=window.__V||null,ok=!!(V&&V.cam&&V.state&&V.PARTS);\n  var cam=ok?V.cam:null,state=ok?V.state:null,PARTS=ok?V.PARTS:[],MOVS=ok?V.MOVS:[];\n  function leer(){if(!ok)return null;var M=MOVS||[];\n    return {cam:{t:cam.t.slice(),r:cam.r,yaw:cam.yaw,pitch:cam.pitch},f:state.f,clip:state.clip,cx:state.cx,ex:state.exT,\n      open:M.map(function(g){return g.oT;}),hid:PARTS.map(function(p){return p.hidden?1:0;}).join(''),vis:PARTS.map(function(p){return p.vis===false?0:1;}).join(''),t:Date.now()};}\n  var ult='';\n  function guardar(){var s=leer();if(!s)return;var j=JSON.stringify(Object.assign({},s,{t:0}));if(j===ult)return;ult=j;try{localStorage.setItem(K,JSON.stringify(s));}catch(e){}}\n  function poner(){var s;try{s=JSON.parse(localStorage.getItem(K)||'null');}catch(e){}\n    if(!s||!ok)return;\n    try{if(s.hid&&s.hid.length===PARTS.length)PARTS.forEach(function(p,i){p.hidden=s.hid[i]==='1';});}catch(e){}\n    try{if(s.vis&&s.vis.length===PARTS.length)PARTS.forEach(function(p,i){p.vis=s.vis[i]==='1';});}catch(e){}\n    try{if(s.f&&V.filtrar)V.filtrar(s.f);}catch(e){}\n    try{if(s.open&&s.open.length===MOVS.length&&MOVS.length){MOVS.forEach(function(g,i){g.oT=s.open[i];g.o=s.open[i];});if(V.syncOpen)V.syncOpen();}}catch(e){}\n    try{state.cx=s.cx||0;var cx=document.getElementById('cutX');if(cx)cx.value=state.cx;if(V.setClip)V.setClip(!!s.clip);}catch(e){}\n    try{state.exT=state.ex=s.ex||0;var ex=document.getElementById('exp');if(ex)ex.value=state.exT;}catch(e){}\n    try{if(s.cam){cam.t=s.cam.t;cam.r=s.cam.r;cam.yaw=s.cam.yaw;cam.pitch=s.cam.pitch;}if(V.markView)V.markView('');}catch(e){}\n    try{if(V.refresh)V.refresh();if(V.req)V.req();}catch(e){}\n    ult=JSON.stringify(Object.assign({},leer(),{t:0}));}\n  if(!window.__T_SIN_VISTA)poner();\n  if(ok)setInterval(guardar,1000);\n  document.addEventListener('visibilitychange',function(){if(document.hidden){guardar();}else if(glPerdido()){guardar();location.reload();}});\n  window.addEventListener('pagehide',guardar);\n  window.addEventListener('pageshow',function(){if(glPerdido())location.reload();});\n})();\n";
  const VISOR_EXP = ";try{window.__V={cam:cam,state:state,PARTS:PARTS,MOVS:(typeof MOVS!=='undefined'?MOVS:[]),filtrar:(typeof filtrar==='function'?filtrar:null),syncOpen:(typeof syncOpen==='function'?syncOpen:null),setClip:(typeof setClip==='function'?setClip:null),markView:(typeof markView==='function'?markView:null),refresh:(typeof refresh==='function'?refresh:null),req:(typeof req==='function'?req:null)};}catch(e){}\n";
  function visor(html, clave, extra) {
    let h = html; const a = h.indexOf('const cam=');
    if (a >= 0) { const fin = h.indexOf('</script', a), j = h.lastIndexOf('})();', fin); if (j > a) h = h.slice(0, j) + VISOR_EXP + (extra || '') + h.slice(j); }
    const t = '<script>window.__VK=' + JSON.stringify(clave) + ';' + VISOR_JS.replace(/<\/script/gi, '<\\/script') + '<\/script>', i = h.toLowerCase().lastIndexOf('</body>');
    return i >= 0 ? h.slice(0, i) + t + h.slice(i) : h + t;
  }

  window.Comun = { version: '1.0', esc, toast, llave, archivos, lugar, historial, visor };
})();
