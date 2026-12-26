// ShopFlow service worker — la app abre SIN internet (mecánico móvil = señal mala).
// Estrategia: index.html va red-primero (siempre fresco online, cache offline);
// CDN y assets van cache-primero. Sube CACHE_V cuando cambie la estrategia.
var CACHE_V='shopflow-v64';

self.addEventListener('install',function(e){
  e.waitUntil(
    caches.open(CACHE_V)
      .then(function(c){return c.addAll(['./','./index.html','./manifest.json']);})
      .then(function(){return self.skipWaiting();})
  );
});

// El botón "Buscar actualización y recargar" (Ajustes) manda esto cuando hay un worker esperando.
self.addEventListener('message',function(e){
  if(e&&e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();
});

self.addEventListener('activate',function(e){
  e.waitUntil(
    caches.keys()
      .then(function(keys){return Promise.all(keys.filter(function(k){return k!==CACHE_V;}).map(function(k){return caches.delete(k);}));})
      .then(function(){return self.clients.claim();})
  );
});

self.addEventListener('fetch',function(e){
  var req=e.request;
  if(req.method!=='GET')return;
  var url=new URL(req.url);

  // API de GitHub (respaldo en la nube): SIEMPRE red directa, nunca caché.
  // Cachearlo dejaba el "sha" viejo y todo respaldo daba HTTP 409. NO tocar.
  if(url.hostname==='api.github.com'){e.respondWith(fetch(req));return;}

  // Supabase (la nube del taller: datos, sesión, fotos): SIEMPRE red directa, nunca caché.
  // 19-nov: caía en "cache primero" de abajo, así que cada equipo leía para siempre la PRIMERA
  // copia de la fila del taller (syncPull) y no veía lo que guardaba el otro equipo. NO tocar.
  // (Codex 19-nov #2: las FOTOS de Storage /storage/v1/... siguen en cache para verlas sin señal.)
  if((url.hostname==='supabase.co'||url.hostname.slice(-12)==='.supabase.co')&&url.pathname.indexOf('/storage/')!==0)return;

  // Portal del técnico (tecnico.html#token): siempre red, nunca caché. Sin esto, abrirlo en un
  // equipo del taller lo guardaba como './index.html' (la rama de abajo) y la app abría el portal.
  // (Codex 10-dic #20: con un simple `return` el navegador podía servirlo de SU caché HTTP, viejo.)
  if(url.origin===location.origin&&url.pathname.slice(-13)==='/tecnico.html'){
    e.respondWith(fetch(req,{cache:'no-store'}).catch(function(){
      return new Response('<meta name=viewport content="width=device-width"><p style="font:16px sans-serif;padding:40px;text-align:center">Sin señal. Conéctate y vuelve a abrir ShopFlow Técnico.</p>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
    }));
    return;
  }

  // Historial del cliente (historial/): lo mismo que el portal, nunca se guarda como './index.html' ni se cachea
  if(url.origin===location.origin&&/\/historial(\/|$)/.test(url.pathname)){
    if(req.mode==='navigate')e.respondWith(fetch(req,{cache:'no-store'}));
    return;
  }

  // App shell: red primero (deploy de GitHub Pages llega al instante), cache si no hay señal
  if(url.origin===location.origin&&(req.mode==='navigate'||url.pathname.endsWith('/index.html')||url.pathname.endsWith('/'))){
    e.respondWith(
      fetch(req).then(function(r){
        // Codex 16-nov (#11): solo una respuesta BUENA reemplaza el shell. Un 503/404 pasajero
        // antes se guardaba como index.html y la app offline abria la pagina de error.
        var ct=(r&&r.headers&&r.headers.get('content-type'))||'';
        if(r&&r.ok&&r.type!=='opaque'&&ct.indexOf('text/html')!==-1){
          var cp=r.clone();
          caches.open(CACHE_V).then(function(c){c.put('./index.html',cp);});
        }
        return r;
      }).catch(function(){return caches.match('./index.html');})
    );
    return;
  }

  // Todo lo demás (jsPDF/ZXing CDN, iconos, fuentes): cache primero, red de respaldo
  e.respondWith(
    caches.match(req).then(function(hit){
      if(hit)return hit;
      return fetch(req).then(function(r){
        if(r&&(r.ok||r.type==='opaque')){
          var cp=r.clone();
          caches.open(CACHE_V).then(function(c){c.put(req,cp);});
        }
        return r;
      });
    })
  );
});
