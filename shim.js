/* Liga o app ao Firebase (banco Firestore com cache offline + login Google). */
(function () {
  var C = window.NC_CONFIG || {};
  var F = C.firebase || {};
  var configurado = !!(window.firebase && F.apiKey && F.projectId && !/COLE/i.test(F.apiKey));

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }

  function el(id) { return document.getElementById(id); }
  function mostraErro(m) {
    var e = el("er"); if (!e) return;
    e.textContent = m; e.style.display = "block";
    setTimeout(function () { if (e.textContent === m) e.style.display = "none"; }, 6000);
  }

  if (!configurado) { window.claude = null; return; }

  firebase.initializeApp(F);
  var fs = firebase.firestore();
  fs.settings({ ignoreUndefinedProperties: true, cacheSizeBytes: firebase.firestore.CACHE_SIZE_UNLIMITED });
  var persist = fs.enablePersistence({ synchronizeTabs: true }).catch(function () {});
  var auth = firebase.auth();
  var admins = (C.admins || []).map(function (s) { return String(s).toLowerCase().trim(); });

  /* ---------- aviso de internet ---------- */
  function rede() {
    var n = el("net"); if (!n) return;
    if (!navigator.onLine) {
      n.textContent = "Sem internet. Pode continuar marcando: tudo fica guardado no aparelho e é enviado quando a conexão voltar.";
      n.classList.add("on");
    } else if (n.classList.contains("on")) {
      n.textContent = "Internet de volta. Enviando as alterações…";
      fs.waitForPendingWrites().then(function () {
        n.textContent = "Tudo enviado ✓";
        setTimeout(function () { if (navigator.onLine) n.classList.remove("on"); }, 2500);
      });
    }
  }
  window.addEventListener("online", rede);
  window.addEventListener("offline", rede);
  document.addEventListener("DOMContentLoaded", rede);

  /* ---------- login ---------- */
  var resolveUser; var userReady = new Promise(function (r) { resolveUser = r; });
  var tela = null;
  function mostraLogin(msg) {
    if (!tela) {
      tela = document.createElement("div");
      tela.style.cssText = "position:fixed;inset:0;z-index:50;background:#09090b;display:flex;align-items:center;justify-content:center;padding:20px";
      tela.innerHTML = '<div style="max-width:360px;width:100%;text-align:center;color:#f3f4f6;font:15px system-ui,sans-serif">' +
        '<img src="icon-192.png" alt="NC Inventário" width="120" height="120" style="border-radius:20px;box-shadow:0 0 0 2px #f5b400">' +
        '<h1 style="font-size:24px;margin:18px 0 6px">Controle de Inventário</h1>' +
        '<div style="color:#9ca3af;margin-bottom:22px">Entre com sua conta Google para acessar.</div>' +
        '<button id="ncEntrar" style="width:100%;padding:14px;font-size:16px;font-weight:700;border-radius:12px;border:0;background:#f5b400;color:#111;cursor:pointer">Entrar com Google</button>' +
        '<div id="ncLoginMsg" style="color:#fca5a5;margin-top:14px;font-size:13px"></div>' +
        '<div style="color:#6b7280;margin-top:18px;font-size:12px">Só precisa de internet no primeiro acesso.</div></div>';
      document.body.appendChild(tela);
      el("ncEntrar").onclick = entrar;
    }
    tela.style.display = "flex";
    el("ncLoginMsg").textContent = msg || "";
  }
  function entrar() {
    if (!navigator.onLine) { el("ncLoginMsg").textContent = "Conecte na internet para entrar pela primeira vez."; return; }
    var p = new firebase.auth.GoogleAuthProvider();
    p.setCustomParameters({ prompt: "select_account" });
    auth.signInWithPopup(p).catch(function (e) {
      var c = e && e.code || "";
      if (c === "auth/popup-blocked" || c === "auth/operation-not-supported-in-this-environment") return auth.signInWithRedirect(p);
      if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return;
      el("ncLoginMsg").textContent = "Não foi possível entrar: " + (e && e.message || c);
    });
  }
  /* ---------- autorização: só entra quem a administração liberou ---------- */
  var resolveAcc; var accReady = new Promise(function (r) { resolveAcc = r; });
  var espera = null;
  function mostraEspera(u, semNet) {
    if (!espera) {
      espera = document.createElement("div");
      espera.style.cssText = "position:fixed;inset:0;z-index:60;background:#09090b;display:flex;align-items:center;justify-content:center;padding:20px";
      document.body.appendChild(espera);
    }
    espera.innerHTML = '<div style="max-width:380px;width:100%;text-align:center;color:#f3f4f6;font:15px system-ui,sans-serif">' +
      '<img src="icon-192.png" alt="NC Inventário" width="110" height="110" style="border-radius:20px;box-shadow:0 0 0 2px #f5b400">' +
      '<h1 style="font-size:22px;margin:18px 0 8px">' + (semNet ? "Conecte na internet" : "Aguardando autorização") + '</h1>' +
      '<div style="color:#9ca3af;line-height:1.5">' + (semNet ? "No primeiro acesso é preciso internet para conferir sua autorização." :
        "Seu pedido de acesso foi enviado para a administração. Assim que for aprovado, o app abre sozinho.") + '</div>' +
      '<div style="margin:16px 0;padding:10px;border:1px solid #3f3f46;border-radius:10px;color:#d1d5db;font-size:13px">' +
      String(u.displayName || "").replace(/</g, "&lt;") + '<br><span style="color:#9ca3af">' + String(u.email || "").replace(/</g, "&lt;") + '</span></div>' +
      '<button id="ncTroca" style="padding:10px 16px;border-radius:10px;border:1.5px solid #3f3f46;background:transparent;color:#f3f4f6;cursor:pointer">Entrar com outra conta</button></div>';
    espera.style.display = "flex";
    el("ncTroca").onclick = function () { window.NC_SAIR(); };
  }
  function checaAcesso(u) {
    var em = String(u.email || "").toLowerCase(), chave = "nc-ok-" + u.uid, liberou = false;
    function libera() { if (espera) espera.style.display = "none"; if (!liberou) { liberou = true; resolveAcc(); } }
    if (ehAdmin(u)) return libera();
    try { if (localStorage.getItem(chave)) libera(); } catch (e) {}
    var pediu = false;
    fs.doc("acesso/" + em).onSnapshot({ includeMetadataChanges: true }, function (s) {
      if (s.exists) { try { localStorage.setItem(chave, "1"); } catch (e) {} libera(); return; }
      if (s.metadata.fromCache) { if (!liberou) mostraEspera(u, !navigator.onLine); return; }
      try { localStorage.removeItem(chave); } catch (e) {}
      mostraEspera(u, false);
      if (!pediu) { pediu = true; fs.doc("pedidos/" + u.uid).set({ nome: u.displayName || "", email: em, em: new Date().toISOString() }).catch(function () {}); }
    }, function () { if (!liberou) mostraEspera(u, !navigator.onLine); });
  }

  auth.getRedirectResult().catch(function (e) { mostraLogin("Não foi possível entrar: " + (e && e.message || "")); });
  auth.onAuthStateChanged(function (u) {
    if (u) {
      if (tela) tela.style.display = "none"; resolveUser(u);
      if (document.body) checaAcesso(u); else document.addEventListener("DOMContentLoaded", function () { checaAcesso(u); });
    }
    else {
      if (document.body) mostraLogin();
      else document.addEventListener("DOMContentLoaded", function () { mostraLogin(); });
    }
  });
  window.NC_SAIR = function () { auth.signOut().then(function () { location.reload(); }); };

  /* ---------- banco: mesma interface que o app já usa ---------- */
  function simples(v) { return v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype; }
  function achata(o, pre, out) {
    Object.keys(o).forEach(function (k) {
      var v = o[k], p = pre.concat([String(k)]);
      if (simples(v) && Object.keys(v).length) achata(v, p, out);
      else { out.push(new firebase.firestore.FieldPath(...p)); out.push(v); }
    });
    return out;
  }
  function falha(e) {
    var m = (e && e.code === "permission-denied") ? "Sem permissão para salvar. Confira se você entrou com a conta certa." : ("Não foi possível salvar: " + (e && e.message || e));
    mostraErro(m);
  }
  var DB = {
    collection: function (p) { return { onSnapshot: function (cb, er) { return fs.collection(p).onSnapshot(cb, er); } }; },
    doc: function (p) {
      var r = fs.doc(p);
      return {
        set: function (o) { r.set(o).catch(falha); return Promise.resolve(); },
        update: function (o) {
          var a = achata(o, [], []); if (!a.length) return Promise.resolve();
          r.update.apply(r, a).catch(falha); return Promise.resolve();
        },
        delete: function () { r.delete().catch(falha); return Promise.resolve(); },
        onSnapshot: function (cb, er) { return r.onSnapshot(cb, er); }
      };
    }
  };
  function ehAdmin(u) { return admins.indexOf(String(u.email || "").toLowerCase()) >= 0; }
  var USER = {
    me: function () { return userReady.then(function (u) { return { id: u.uid, name: u.displayName || u.email || "" }; }); },
    isOwner: function () { return userReady.then(ehAdmin); },
    canEdit: function () { return userReady.then(ehAdmin); },
    can: function () { return Promise.resolve(true); }
  };
  window.claude = {
    use: function (k) {
      return persist.then(function () { return userReady; }).then(function () { return accReady; }).then(function () {
        if (k === "db") return DB;
        if (k === "user") return USER;
        return null;
      });
    }
  };
})();
