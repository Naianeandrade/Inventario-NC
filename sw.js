// Guarda o app no aparelho para abrir sem internet.
const VERSAO = "nc-v113";
const APP = ["./", "./index.html", "./config.js", "./envio.js", "./saida.js", "./shim.js", "./uso.js", "./limpa.js", "./copia.js", "./manifest.webmanifest", "./manifest-visitante.webmanifest", "./robo-192.png", "./robo-512.png", "./robo-maskable-512.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./logo-app.png", "./logo-app-192.png", "./logo-nc.jpg", "./robo-splash.svg", "./logo-marca.jpg", "./fundo-marca.jpg", "./fundo-barra.jpg"];
const SDK = [
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(APP.concat(SDK))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  const proprio = u.origin === self.location.origin;
  const sdk = u.hostname === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/");
  if (!proprio && !sdk) return; // banco, login etc. passam direto

  if (sdk) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      const cp = res.clone(); caches.open(VERSAO).then(c => c.put(r, cp)); return res;
    })));
    return;
  }
  // Arquivos do app: tenta a internet primeiro (para pegar atualizações) e usa a cópia guardada se estiver offline.
  e.respondWith(
    fetch(r, { cache: "no-cache" }).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(VERSAO).then(c => c.put(r, cp)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match("./index.html")))
  );
});

// Aviso que chega com o app fechado (Firebase Cloud Messaging).
self.addEventListener("push", e => {
  let j = {};
  try { j = e.data ? e.data.json() : {}; } catch (er) { j = {}; }
  const d = Object.assign({}, j.notification || {}, j.data || {});
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    if (cs.some(c => c.visibilityState === "visible" && c.focused)) return; // o app já está na tela e mostra o aviso
    return self.registration.showNotification(d.title || "NC Inventário", {
      body: d.body || "", icon: "icon-192.png", badge: "icon-192.png",
      tag: d.tag || undefined, data: { go: d.go || "" }
    });
  }));
});
// Tocou no aviso: abre o app direto na mensagem ou no pedido.
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const go = (e.notification.data || {}).go || "";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    const c = cs[0];
    if (c) { c.postMessage({ nc: "go", go: go }); return c.focus(); }
    return self.clients.openWindow("./" + (go ? "?go=" + encodeURIComponent(go) : ""));
  }));
});
