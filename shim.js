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
  // Item 11: se a última saída não conseguiu apagar a cópia do aparelho, apaga agora, antes de carregar qualquer dado.
  // Também: abrindo sem ninguém conectado, apaga a cópia que sobrou de uma conta anterior antes de a próxima pessoa entrar.
  var auth = firebase.auth();
  var LIMPA = window.NC_LIMPEZA;
  var contaNaAbertura = new Promise(function (r) { var des = auth.onAuthStateChanged(function (u) { des(); r(u); }, function () { r(true); }); });
  var persist = (LIMPA ? LIMPA.naAbertura(fs, { conta: contaNaAbertura, projeto: F.projectId }) : Promise.resolve(true)).then(function (pode) {
    if (pode) return fs.enablePersistence({ synchronizeTabs: true }).then(function () { return true; }, function () { return false; });
    return false;
  }).catch(function () { return false; });
  // Item 7: acompanha cada gravação até o servidor confirmar (envio.js).
  var ENV = window.NC_ENVIO || null;
  // (junção com o item 11) só liga depois de decidir a cópia do aparelho: antes disso o banco não pode ser usado.
  if (ENV) persist.then(function () { ENV.liga(fs, persist); });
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
  var tela = null, modo = "entrar", fotoNova = "";
  function escH(t) { return String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  var CSSI = "width:100%;padding:12px;font-size:16px;border-radius:10px;border:1.5px solid #3f3f46;background:#131316;color:#f3f4f6;margin-top:10px;box-sizing:border-box";
  var CSSB = "width:100%;padding:13px;font-size:16px;font-weight:700;border-radius:12px;border:0;background:#cfae6b;color:#111;cursor:pointer;margin-top:14px";
  var CSSL = "background:none;border:0;color:#cfae6b;cursor:pointer;font-size:14px;padding:6px";
  function erroAuth(e) {
    var c = (e && e.code) || "";
    var M = { "auth/invalid-credential": "E-mail ou senha incorretos.", "auth/wrong-password": "E-mail ou senha incorretos.", "auth/user-not-found": "Não existe conta com esse e-mail. Toque em Criar conta.",
      "auth/invalid-email": "E-mail inválido.", "auth/email-already-in-use": "Esse e-mail já tem conta. Use Entrar.", "auth/weak-password": "Senha fraca. Use pelo menos 8 caracteres, com letras e números.", "auth/password-does-not-meet-requirements": "Senha fraca. Use pelo menos 8 caracteres, com letras e números.",
      "auth/too-many-requests": "Muitas tentativas. Espere alguns minutos e tente de novo.", "auth/network-request-failed": "Sem internet. Conecte para entrar.",
      "auth/operation-not-allowed": "Entrar com e-mail e senha ainda não foi ativado no Firebase." };
    return M[c] || ("Não foi possível: " + ((e && e.message) || c));
  }
  function encolheFoto(file) {
    return createImageBitmap(file).then(function (bmp) {
      var t = 256, k = Math.max(t / bmp.width, t / bmp.height), c = document.createElement("canvas"); c.width = t; c.height = t;
      var w = bmp.width * k, h = bmp.height * k; c.getContext("2d").drawImage(bmp, (t - w) / 2, (t - h) / 2, w, h);
      return c.toDataURL("image/jpeg", 0.8);
    });
  }
  window.NC_ENCOLHE_FOTO = encolheFoto;
  function mostraLogin(msg, m) {
    if (m) modo = m;
    if (!tela) {
      tela = document.createElement("div");
      tela.style.cssText = "position:fixed;inset:0;z-index:50;background:#09090b;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto";
      document.body.appendChild(tela);
    }
    var cab = '<img src="logo-app-192.png" alt="NC Inventário" width="96" height="96" style="border-radius:20px;box-shadow:0 0 0 2px #cfae6b"><h1 style="font-size:22px;margin:14px 0 4px">NC Inventário</h1>';
    var h;
    if (modo === "criar") {
      h = cab + '<div style="color:#9ca3af">Criar conta</div>' +
        '<label style="display:block;margin:14px auto 0;width:96px;height:96px;border-radius:50%;border:2px dashed #cfae6b;cursor:pointer;overflow:hidden;position:relative;background:#131316">' +
        (fotoNova ? '<img src="' + fotoNova + '" alt="Foto" style="width:100%;height:100%;object-fit:cover">' : '<span style="position:absolute;inset:0;display:grid;place-items:center;color:#cfae6b;font-size:13px;line-height:1.3">📷<br>Foto</span>') +
        '<input id="ncFoto" type="file" accept="image/*" capture="user" style="display:none"></label>' +
        '<input id="ncNome" placeholder="Seu nome completo" autocomplete="name" style="' + CSSI + '">' +
        '<input id="ncEmail" type="email" placeholder="E-mail" autocomplete="email" style="' + CSSI + '">' +
        '<input id="ncSenha" type="password" placeholder="Senha (mínimo 8 caracteres, com letra e número)" autocomplete="new-password" style="' + CSSI + '">' +
        '<input id="ncSenha2" type="password" placeholder="Repita a senha" autocomplete="new-password" style="' + CSSI + '">' +
        '<button id="ncCriar" style="' + CSSB + '">Criar conta</button>' +
        '<div style="margin-top:10px"><button id="ncVoltar" style="' + CSSL + '">Já tenho conta · Entrar</button></div>';
    } else if (modo === "esqueci") {
      h = cab + '<div style="color:#9ca3af;margin-bottom:6px">Digite seu e-mail e enviaremos um link para criar uma senha nova.</div>' +
        '<input id="ncEmail" type="email" placeholder="E-mail" autocomplete="email" style="' + CSSI + '">' +
        '<button id="ncReset" style="' + CSSB + '">Enviar link</button>' +
        '<div style="margin-top:10px"><button id="ncVoltar" style="' + CSSL + '">Voltar</button></div>';
    } else {
      h = cab + '<div style="color:#9ca3af">Entre com seu e-mail e senha</div>' +
        '<input id="ncEmail" type="email" placeholder="E-mail" autocomplete="email" style="' + CSSI + '">' +
        '<input id="ncSenha" type="password" placeholder="Senha" autocomplete="current-password" style="' + CSSI + '">' +
        '<button id="ncEntrarS" style="' + CSSB + '">Entrar</button>' +
        '<div style="display:flex;justify-content:space-between;margin-top:8px"><button id="ncEsq" style="' + CSSL + '">Esqueci a senha</button><button id="ncNova" style="' + CSSL + '">Criar conta</button></div>' +
        '<div style="display:flex;align-items:center;gap:10px;color:#6b7280;margin:14px 0 4px;font-size:12px"><span style="flex:1;height:1px;background:#27272a"></span>ou<span style="flex:1;height:1px;background:#27272a"></span></div>' +
        '<button id="ncEntrar" style="' + CSSB + ';background:transparent;color:#f3f4f6;border:1.5px solid #3f3f46;margin-top:6px">Entrar com Google</button>';
    }
    tela.innerHTML = '<div style="max-width:360px;width:100%;text-align:center;color:#f3f4f6;font:15px system-ui,sans-serif">' + h +
      '<div id="ncLoginMsg" style="color:#fca5a5;margin-top:12px;font-size:13px">' + escH(msg) + '</div>' +
      '<div style="color:#6b7280;margin-top:14px;font-size:12px">Só precisa de internet no primeiro acesso.</div></div>';
    tela.style.display = "flex";
    var on = function (id, f) { var x = el(id); if (x) x.onclick = f; };
    on("ncEntrar", entrar);
    on("ncNova", function () { mostraLogin("", "criar"); });
    on("ncEsq", function () { mostraLogin("", "esqueci"); });
    on("ncVoltar", function () { mostraLogin("", "entrar"); });
    on("ncEntrarS", function () {
      var em = el("ncEmail").value.trim(), se = el("ncSenha").value;
      if (!em || !se) return msgL("Digite e-mail e senha.");
      msgL("Entrando…", true);
      auth.signInWithEmailAndPassword(em, se).catch(function (e) { msgL(erroAuth(e)); });
    });
    on("ncCriar", function () {
      var nome = el("ncNome").value.trim(), em = el("ncEmail").value.trim(), se = el("ncSenha").value, se2 = el("ncSenha2").value;
      if (!nome) return msgL("Digite seu nome.");
      if (!em) return msgL("Digite seu e-mail.");
      // Item 15 (dez/2026): conta nova precisa de senha com 8 ou mais caracteres, com letras e números. Quem já tem conta entra como antes.
      if (se.length < 8 || !/[A-Za-zÀ-ÿ]/.test(se) || !/[0-9]/.test(se)) return msgL("A senha precisa ter pelo menos 8 caracteres, com letras e números.");
      if (se !== se2) return msgL("As duas senhas não são iguais.");
      if (!navigator.onLine) return msgL("Conecte na internet para criar a conta.");
      try { if (fotoNova) localStorage.setItem("nc-foto-pend", fotoNova); } catch (e) {}
      msgL("Criando conta…", true);
      auth.createUserWithEmailAndPassword(em, se).then(function (cr) {
        return cr.user.updateProfile({ displayName: nome })
          .then(function () { return cr.user.sendEmailVerification().catch(function () {}); })
          .then(function () { return cr.user.reload(); }).then(function () { location.reload(); });
      }).catch(function (e) { msgL(erroAuth(e)); });
    });
    on("ncReset", function () {
      var em = el("ncEmail").value.trim(); if (!em) return msgL("Digite seu e-mail.");
      auth.sendPasswordResetEmail(em).then(function () { msgL("Pronto! Veja seu e-mail (e a caixa de spam) para criar a senha nova.", true); }).catch(function (e) { msgL(erroAuth(e)); });
    });
    var fi = el("ncFoto");
    if (fi) fi.onchange = function () {
      var f = fi.files && fi.files[0]; if (!f) return;
      var keep = { n: el("ncNome").value, e: el("ncEmail").value };
      encolheFoto(f).then(function (d) { fotoNova = d; mostraLogin("", "criar"); el("ncNome").value = keep.n; el("ncEmail").value = keep.e; })
        .catch(function () { msgL("Não consegui usar essa foto."); });
    };
  }
  function msgL(t, ok) { var m = el("ncLoginMsg"); if (m) { m.textContent = t; m.style.color = ok ? "#86efac" : "#fca5a5"; } }
  function entrar() {
    if (!navigator.onLine) { msgL("Conecte na internet para entrar pela primeira vez."); return; }
    var p = new firebase.auth.GoogleAuthProvider();
    p.setCustomParameters({ prompt: "select_account" });
    auth.signInWithPopup(p).catch(function (e) {
      var c = e && e.code || "";
      if (c === "auth/popup-blocked" || c === "auth/operation-not-supported-in-this-environment") return auth.signInWithRedirect(p);
      if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return;
      msgL(erroAuth(e));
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
      '<img src="logo-app-192.png" alt="NC Inventário" width="110" height="110" style="border-radius:20px;box-shadow:0 0 0 2px #cfae6b">' +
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
    // Item 21: os administradores fixos não ficam mais escritos no app (config.js é público). Cada um tem um
    // documento admins/{e-mail} criado no console do Firebase; a pessoa só consegue ler o próprio.
    var chA = "nc-adm-" + u.uid, admCache = false;
    function viraAdm() { window.NC_EH_ADMIN = true; window.NC_NIVEL = 4; window.NC_VER = false; window.NC_LOJAS = []; libera(); }
    if (ehAdmin(u)) return viraAdm();
    try { admCache = localStorage.getItem(chA) === "1"; } catch (e) {}
    if (admCache) viraAdm();
    fs.doc("admins/" + em).get().then(function (s) {
      if (s.exists) { try { localStorage.setItem(chA, "1"); } catch (e) {} if (!admCache) viraAdm(); return; }
      try { localStorage.removeItem(chA); } catch (e) {}
      if (admCache) { location.reload(); return; }
      segue();
    }, function () { if (!admCache) segue(); });
    function segue() {
      // Quem só visualiza: guarda as lojas liberadas para abrir rápido (e sem internet).
      var chVL = "nc-vl-" + u.uid, vl = null;
      function usaVL(x) { vl = x; window.NC_VER = x.charAt(0) === "1"; try { window.NC_LOJAS = JSON.parse(x.slice(1)); } catch (e) { window.NC_LOJAS = []; } }
      try { var vc = localStorage.getItem(chVL); usaVL(vc || ((localStorage.getItem("nc-ver") === "1" ? "1" : "0") + "[]")); } catch (e) { usaVL("0[]"); }
      try { var nvc = +localStorage.getItem(chave); if (nvc) { window.NC_NIVEL = nvc; libera(); } } catch (e) {}
      var pediu = false;
      fs.doc("acesso/" + em).onSnapshot({ includeMetadataChanges: true }, function (s) {
        if (s.exists) {
          var dd = s.data() || {}, nv = Math.min(4, Math.max(1, +dd.nivel || 1));
          var nvl = (dd.ver && nv < 2 ? "1" : "0") + JSON.stringify(Array.isArray(dd.lojas) ? dd.lojas : []);
          try { localStorage.setItem(chave, String(nv)); localStorage.setItem(chVL, nvl); localStorage.setItem("nc-ver", nvl.charAt(0)); } catch (e) {}
          if (liberou && (window.NC_NIVEL !== nv || vl !== nvl)) { location.reload(); return; }
          window.NC_NIVEL = nv; usaVL(nvl); libera(); return;
        }
        if (s.metadata.fromCache) { if (!liberou) mostraEspera(u, !navigator.onLine); return; }
        try { localStorage.removeItem(chave); } catch (e) {}
        mostraEspera(u, false);
        if (!pediu) { pediu = true; var fp = ""; try { fp = localStorage.getItem("nc-foto-pend") || ""; } catch (e) {} fs.doc("pedidos/" + u.uid).set({ nome: u.displayName || "", email: em, foto: fp, em: new Date().toISOString() }).catch(function () {}); }
      }, function () { if (!liberou) mostraEspera(u, !navigator.onLine); });
}
  }

  /* ---------- confirmação de e-mail (contas com e-mail e senha) ---------- */
  var verif = null, verifTimer = 0;
  function precisaVerificar(u) {
    return !u.emailVerified && (u.providerData || []).some(function (p) { return p && p.providerId === "password"; });
  }
  function mostraVerificar(u, msg, ok) {
    if (!verif) {
      verif = document.createElement("div");
      verif.style.cssText = "position:fixed;inset:0;z-index:65;background:#09090b;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto";
      document.body.appendChild(verif);
    }
    var bt = "width:100%;padding:12px;font-size:15px;font-weight:700;border-radius:12px;cursor:pointer;margin-top:10px;";
    verif.innerHTML = '<div style="max-width:380px;width:100%;text-align:center;color:#f3f4f6;font:15px system-ui,sans-serif">' +
      '<img src="logo-app-192.png" alt="NC Inventário" width="96" height="96" style="border-radius:20px;box-shadow:0 0 0 2px #cfae6b">' +
      '<h1 style="font-size:22px;margin:16px 0 8px">Confirme seu e-mail</h1>' +
      '<div style="color:#9ca3af;line-height:1.5">Enviamos um link de confirmação para:</div>' +
      '<div style="margin:10px 0;padding:10px;border:1px solid #3f3f46;border-radius:10px;color:#cfae6b;font-weight:700;overflow-wrap:anywhere">' + escH(u.email) + '</div>' +
      '<div style="color:#9ca3af;line-height:1.5;font-size:13px">Abra o e-mail (olhe também o spam), toque no link e volte aqui. O app abre sozinho.</div>' +
      '<button id="ncJaConf" style="' + bt + 'border:0;background:#cfae6b;color:#111">Já confirmei</button>' +
      '<button id="ncReenv" style="' + bt + 'border:1.5px solid #3f3f46;background:transparent;color:#f3f4f6">Reenviar e-mail</button>' +
      '<div id="ncVerMsg" style="margin-top:12px;font-size:13px;color:' + (ok ? "#86efac" : "#fca5a5") + '">' + escH(msg || "") + '</div>' +
      '<button id="ncVerSair" style="' + CSSL + ';margin-top:8px">Entrar com outra conta</button></div>';
    verif.style.display = "flex";
    function confere(avisa) {
      return u.reload().then(function () {
        if (auth.currentUser && auth.currentUser.emailVerified) {
          clearInterval(verifTimer);
          return auth.currentUser.getIdToken(true).then(function () { location.reload(); });
        }
        if (avisa) mostraVerificar(u, "Ainda não confirmado. Toque no link do e-mail primeiro.");
      }).catch(function () { if (avisa) mostraVerificar(u, "Sem internet. Conecte e tente de novo."); });
    }
    el("ncJaConf").onclick = function () { confere(true); };
    el("ncReenv").onclick = function () {
      u.sendEmailVerification().then(function () { mostraVerificar(u, "E-mail reenviado ✓ Veja a caixa de entrada e o spam.", true); })
        .catch(function (e) { mostraVerificar(u, (e && e.code === "auth/too-many-requests") ? "Muitos envios. Espere alguns minutos." : erroAuth(e)); });
    };
    el("ncVerSair").onclick = function () { window.NC_SAIR(); };
    clearInterval(verifTimer);
    verifTimer = setInterval(function () { if (!document.hidden) confere(false); }, 5000);
  }

  auth.languageCode = "pt-BR";
  auth.getRedirectResult().catch(function (e) { mostraLogin("Não foi possível entrar: " + (e && e.message || "")); });
  auth.onAuthStateChanged(function (u) {
    if (u && precisaVerificar(u)) {
      if (tela) tela.style.display = "none";
      if (document.body) mostraVerificar(u); else document.addEventListener("DOMContentLoaded", function () { mostraVerificar(u); });
      return;
    }
    if (u) {
      if (tela) tela.style.display = "none"; resolveUser(u);
      if (DB && DB.fila) DB.fila.roda(); // item 8: envia o que ficou guardado desta conta
      // Item 11: só lê o banco depois de decidir se a cópia do aparelho pode ser ligada.
      persist.then(function () { if (document.body) checaAcesso(u); else document.addEventListener("DOMContentLoaded", function () { checaAcesso(u); }); });
    }
    else {
      if (document.body) mostraLogin();
      else document.addEventListener("DOMContentLoaded", function () { mostraLogin(); });
    }
  });
  /* Item 11: sair confere se ficou algo sem enviar, desliga o aviso deste aparelho e apaga os dados guardados nele. */
  window.NC_SAIR = function () {
    if (!LIMPA) { auth.signOut().then(function () { location.reload(); }); return; }
    var tempo = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    LIMPA.sair({
      fs: fs, auth: auth,
      pergunta: function (t, o) { return window.NC_PERG ? window.NC_PERG(t, o) : Promise.resolve(false); },
      aguardando: LIMPA.janelaEspera,
      aviso: function (t) { var e = el("er"); if (e) { e.textContent = t; e.style.display = "block"; e.style.background = "#3b2f0a"; e.style.color = "#f5b400"; } },
      antesDeSair: function () {
        var tk = ""; try { tk = localStorage.getItem("nc-push-tk") || ""; } catch (e) {}
        return tk ? Promise.race([fs.doc("avisos/" + tk).delete(), tempo(3000)]) : null;
      },
      recarrega: function () { location.reload(); }
    });
  };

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
    var m = (e && e.code === "permission-denied") ? "Não foi salvo: sem permissão para esta alteração. Confira se você entrou com a conta certa." : ("Não foi salvo: " + (e && e.message || e));
    // Aviso fixo: só some quando a pessoa toca nele (o app escuta NC_ENVIO e mostra o aviso).
    if (!ENV) mostraErro(m);
  }
  // Grava e acompanha até o servidor confirmar. Não trava a tela: a promessa devolvida termina na hora.
  function grava(cam, p) { if (ENV) ENV.acompanha(cam, p).catch(falha); else p.catch(falha); return Promise.resolve(); }
  function colRef(q) { return { where: function (f, o, v) { return colRef(q.where(f, o, v)); }, onSnapshot: function () { return q.onSnapshot.apply(q, arguments); } }; }
  // Item 8: gravação conferida campo a campo (saida.js). Sem o arquivo, segue o jeito antigo.
  var DB = window.NC_SAIDA_BANCO ? null : {
    collection: function (p) { return colRef(fs.collection(p)); },
    doc: function (p) {
      var r = fs.doc(p);
      var conta = function (n) { if (USO) USO.grava(n); };
      return {
        set: function (o) { return grava(p, r.set(o)); },
        update: function (o) {
          var a = achata(o, [], []); if (!a.length) return Promise.resolve();
          return grava(p, r.update.apply(r, a));
        },
        delete: function () { return grava(p, r.delete()); },
        onSnapshot: function () { return r.onSnapshot.apply(r, arguments); }
      };
    },
    /* item 20: grava a alteração e o registro do histórico juntos (ou nenhum dos dois) */
    lote: function (ops) {
      var b = fs.batch();
      ops.forEach(function (x) {
        var r = fs.doc(x.p);
        if (x.t === "del") b.delete(r);
        else if (x.t === "set") b.set(r, x.o);
        else { var a = achata(x.o, [], []); if (a.length) b.update.apply(b, [r].concat(a)); }
      });
      b.commit().catch(falha); return Promise.resolve();
    }
  };
  if (!DB) DB = window.NC_SAIDA_BANCO(fs, firebase, { falha: falha, chave: "nc-saida-v1", uid: function () { return auth.currentUser ? auth.currentUser.uid : ""; } });
  // Item 12 (junto com os itens 7 e 8): as escutas e gravações passam pelo contador de consumo (uso.js), quando ele existe,
  // e o sinal de presença grava direto, sem aviso de erro (responde false se o servidor recusar).
  var USO = window.NC_USO;
  (function () {
    var col0 = DB.collection, doc0 = DB.doc, lote0 = DB.lote;
    function embCol(c, chave) {
      return {
        where: function (f, o, v) { return embCol(c.where(f, o, v), chave + "|" + f + o + JSON.stringify(v)); },
        onSnapshot: function () {
          if (!USO) return c.onSnapshot.apply(c, arguments);
          return USO.escuta(chave, false, function (a) { return c.onSnapshot.apply(c, a); }, arguments);
        }
      };
    }
    DB.collection = function (p) { return embCol(col0.call(DB, p), "c:" + p); };
    DB.doc = function (p) {
      var d = doc0.call(DB, p), r = fs.doc(p);
      return {
        set: function (o, opt) { if (USO) USO.grava(); return d.set(o, opt); },
        update: function (o, opt) { if (USO) USO.grava(); return d.update(o, opt); },
        delete: function () { if (USO) USO.apaga(); return d.delete(); },
        sinal: function (o) { if (USO) USO.grava(); return r.set(o).then(function () { return true; }, function () { return false; }); },
        onSnapshot: function () {
          if (!USO) return d.onSnapshot.apply(d, arguments);
          return USO.escuta("d:" + p, true, function (a) { return d.onSnapshot.apply(d, a); }, arguments);
        }
      };
    };
    if (lote0) DB.lote = function (ops) { if (USO) ops.forEach(function (x) { if (x.t === "del") USO.apaga(); else USO.grava(); }); return lote0.call(DB, ops); };
  })();
  // Cópia de segurança (só Administrador): lê uma coleção inteira direto do servidor.
  DB.ler = function (p) {
    return fs.collection(p).get({ source: "server" }).then(function (sn) {
      return sn.docs.map(function (d) { return { id: d.id, data: d.data() }; });
    });
  };
  // Registra quem baixou a cópia. A hora é a do servidor. Devolve o erro de verdade (não só o aviso na tela).
  DB.registraCopia = function (o) {
    var u = auth.currentUser; if (!u) return Promise.reject(new Error("Entre de novo na conta."));
    return fs.collection("copias").add({ uid: u.uid, email: String(u.email || "").toLowerCase(), nome: String(o.nome || "").slice(0, 80),
      em: firebase.firestore.FieldValue.serverTimestamp(), docs: +o.docs || 0, bytes: +o.bytes || 0, app: String(o.app || "").slice(0, 20), sha: String(o.sha || "") });
  };
  function ehAdmin(u) { return admins.indexOf(String(u.email || "").toLowerCase()) >= 0; }
  var USER = {
    me: function () { return userReady.then(function (u) { return { id: u.uid, name: u.displayName || u.email || "", email: String(u.email || "").toLowerCase() }; }); },
    isOwner: function () { return userReady.then(function (u) { return accReady.then(function () { return !!window.NC_EH_ADMIN || ehAdmin(u); }); }); },
    canEdit: function () { return userReady.then(function (u) { return accReady.then(function () { return !!window.NC_EH_ADMIN || ehAdmin(u); }); }); },
    can: function () { return Promise.resolve(true); },
    nivel: function () { return accReady.then(function () { return window.NC_NIVEL || 1; }); }
  };
  // Soma o consumo estimado deste aparelho no total do dia (uso/{dia}); se o servidor recusar (regras antigas), tenta depois.
  if (USO) USO.liga(function (d, m, x) {
    if (!auth.currentUser) return false;
    var inc = firebase.firestore.FieldValue.increment;
    return fs.doc("uso/" + d).set({ m: m, l: inc(x.l), g: inc(x.g), e: inc(x.e), b: inc(x.b) }, { merge: true }).then(function () { return true; }, function () { return false; });
  });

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
