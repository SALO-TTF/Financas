const C="klaco-v1";self.addEventListener("install",e=>{self.skipWaiting();});self.addEventListener("activate",e=>{self.clients.claim();});self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));});

// ── Notificações Web Push ──────────────────────────────────────────────────────
// O servidor envia só {title, body, tag, url}; nunca valores nem dados financeiros. Aqui só se mostram textos simples
// e o destino é sempre uma página da própria Klaco (URLs externas são ignoradas).
self.addEventListener("push", function (event) {
  var dados = {};
  try { dados = event.data ? event.data.json() : {}; } catch (e) { dados = {}; }
  if (!dados || typeof dados !== "object") dados = {};
  // Conteúdo sempre genérico: o título é fixo e o texto só se usa se não parecer conter valores em Kz.
  var titulo = "KLACO";
  var corpo = typeof dados.body === "string" && dados.body.trim() && !/\d\s*(kz|aoa)\b|\b(kz|aoa)\s*\d/i.test(dados.body) ? dados.body.slice(0, 240) : "Tens uma nova notificação.";
  var opcoes = {
    body: corpo,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: destinoSeguro(dados.url) },
  };
  if (typeof dados.tag === "string" && dados.tag) opcoes.tag = dados.tag.slice(0, 100);
  event.waitUntil(self.registration.showNotification(titulo, opcoes));
});

// Só aceita caminhos da própria app (começam por «/», nunca «//» nem esquemas como https:).
function destinoSeguro(url) {
  if (typeof url !== "string" || url.charAt(0) !== "/" || url.charAt(1) === "/" || url.indexOf("\\") !== -1) return "/";
  try {
    var u = new URL(url, self.location.origin);
    return u.origin === self.location.origin ? u.pathname : "/";
  } catch (e) { return "/"; }
}

// Ao tocar na notificação: foca a app aberta (ou abre-a) e pede-lhe que mostre as notificações internas.
// É a app que decide, conforme a autenticação e as condições de acesso, se as pode mostrar.
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var destino = destinoSeguro(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (janelas) {
      for (var i = 0; i < janelas.length; i++) {
        var j = janelas[i];
        if (new URL(j.url).origin === self.location.origin && "focus" in j) {
          j.postMessage({ tipo: "klaco-abrir-notificacoes" });
          return j.focus();
        }
      }
      return self.clients.openWindow(destino + "?abrir=notificacoes");
    })
  );
});
