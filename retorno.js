/* Ponte de retorno (dez/2026) — SÓ para uma reversão de emergência.
   Se a versão nova precisar sair do ar, volta o app antigo (nc-v80) COM esta ponte, e as regras NOVAS continuam no ar.
   A ponte fica entre o app antigo e o banco e faz o app antigo respeitar as regras novas, sem mudar nenhuma tela:
   1. Pessoas, Cadastro Geral e valores de pagamento: cada mudança grava junto o registro do histórico (quem, quando, antes, depois).
   2. "Tirar" pessoa vira "retirar" (com motivo); excluir faixa vira "arquivar" (com registro); nada é apagado.
   3. Gravar o registro inteiro de uma faixa vira gravar só os campos que mudaram (não cobre o trabalho de outro aparelho).
   4. O perfil da equipe não grava mais o e-mail (ele fica no lugar só da administração).
   5. Inventário arquivado não aparece; pessoa retirada não conta entre os escalados e só aparece, como "(retirado)",
      em Pagamentos e Relatórios quando tem ponto ou pagamento; foto nova inteira;
      para o Administrador, o e-mail da equipe aparece na aba Equipe. */
(function () {
  "use strict";
  var C0 = window.claude; if (!C0 || !window.firebase) return;
  var FV = firebase.firestore.FieldValue, FP = firebase.firestore.FieldPath;
  var AUD = /^(projects\/[^/]+\/people\/[^/]+|pessoas\/[^/]+|projects\/[^/]+\/meta\/pagamento)$/;
  var RANGE = /^projects\/[^/]+\/(ranges|obs)\/[^/]+$|^projects\/[^/]+$/;
  var MOT_TIRA = "Retirado(a) no app de retorno (antes: \"Tirar\")";
  var MOT_FAIXA = "Excluída no app de retorno (a faixa foi arquivada, nada foi apagado)";
  function fs() { return firebase.firestore(); }
  function eu() { var u = firebase.auth().currentUser; return u ? u.uid : ""; }
  function nomeEu() { var u = firebase.auth().currentUser; return String((u && (u.displayName || u.email)) || "").slice(0, 120); }
  function nivel() { return window.NC_NIVEL || 1; }
  function nid() { var a = "abcdefghijklmnopqrstuvwxyz0123456789", r = ""; for (var i = 0; i < 20; i++) r += a[Math.floor(Math.random() * a.length)]; return r; }
  function aviso(m) { var e = document.getElementById("er"); if (!e) return; e.textContent = m; e.style.display = "block"; setTimeout(function () { if (e.textContent === m) e.style.display = "none"; }, 6000); }
  function falha(e) { aviso(e && e.code === "permission-denied" ? "Sem permissão para salvar. Confira se você entrou com a conta certa." : "Não foi possível salvar: " + ((e && e.message) || e)); }
  function simples(v) { return v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype; }
  function ehTs(v) { return v && typeof v === "object" && (typeof v.toDate === "function" || (typeof v.seconds === "number" && typeof v.nanoseconds === "number")); }
  function seg(v) { return v && typeof v.seconds === "number" ? v.seconds : v && typeof v.toMillis === "function" ? Math.floor(v.toMillis() / 1000) : null; }
  function igual(a, b) { if (ehTs(a) || ehTs(b)) return ehTs(a) && ehTs(b) && seg(a) === seg(b); return JSON.stringify(ord(a)) === JSON.stringify(ord(b)); }
  function ord(v) { if (Array.isArray(v)) return v.map(ord); if (simples(v)) { var r = {}; Object.keys(v).sort().forEach(function (k) { r[k] = ord(v[k]); }); return r; } return v === undefined ? null : v; }
  // folhas que mudaram entre o que está no servidor (s) e o que o app antigo quer gravar (n); campos que o app antigo não conhece ficam como estão
  function difere(s, n, pre, out) {
    Object.keys(n).forEach(function (k) {
      var a = s ? s[k] : undefined, b = n[k], q = pre.concat([k]);
      if (ehTs(b) || ehTs(a)) { if (!igual(a, b)) out.push([q, b]); return; }
      if (simples(b) && simples(a)) { difere(a, b, q, out); return; }
      if (!igual(a, b)) out.push([q, b]);
    });
    return out;
  }
  // ---- histórico (mesmo formato do app novo) ----
  function audV(k, v) {
    if (v === undefined || v === null || v === "") return "";
    if (typeof v === "object" && !Array.isArray(v)) { if (typeof v.toDate === "function") return v.toDate().toISOString(); if (typeof v.isEqual === "function") return "(hora do servidor)"; }
    var s = Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v);
    if (k === "cpf") { var d = s.replace(/\D/g, ""); return d.length === 11 ? "***." + d.slice(3, 6) + "." + d.slice(6, 9) + "-**" : "***"; }
    if (k === "pix") { var a = s.indexOf("@"); return a > 0 ? s[0] + "***" + s.slice(a) : s.length <= 4 ? "****" : "****" + s.slice(-4); }
    if (k === "nasc") return "**/**/****";
    return s.slice(0, 120);
  }
  function audLog(p, o, t, a) {
    var ks = Object.keys(o || {}).concat(t !== "upd" && a ? Object.keys(a) : []).filter(function (k, i, L) { return L.indexOf(k) === i && k !== "id" && k !== "hist"; }).slice(0, 39), an = {}, de = {};
    ks.forEach(function (k) { an[k] = audV(k, a ? a[k] : ""); de[k] = t === "del" ? "" : audV(k, o[k]); });
    var m = /^projects\/([^/]+)\//.exec(p);
    return { uid: eu(), nome: nomeEu(), nivel: nivel(), em: FV.serverTimestamp(), acao: t === "del" ? "exclusao" : t === "set" && !a ? "criacao" : "alteracao",
      alvo: p, inv: m ? m[1] : "", ref: String((o && o.nome) || (a && a.nome) || "").slice(0, 120), campos: ks, antes: an, depois: de };
  }
  async function lido(p) { try { var s = await fs().doc(p).get(); return s.exists ? s.data() : null; } catch (e) { return null; } }
  function semMarca(p, o) { // o nome "(retirado)" é só para a tela; não volta para o banco
    if (!o || !/\/people\//.test(p) || typeof o.nome !== "string" || !/ \(retirado\)$/.test(o.nome)) return o;
    return Object.assign({}, o, { nome: o.nome.replace(/ \(retirado\)$/, "") });
  }
  async function anotado(p, o, t) {
    o = semMarca(p, o);
    var a = await lido(p), b = fs().batch(), ref = fs().doc(p);
    if (t === "del") {
      if (/\/people\//.test(p)) { // o app novo não apaga pessoa do inventário: retira, com motivo e histórico
        if (!a || a.ret === true) return;
        var r = { ret: true, retEm: FV.serverTimestamp(), retPor: eu(), retMot: MOT_TIRA }, h0 = nid();
        b.set(fs().doc("historico/" + h0), audLog(p, r, "upd", a)); r.hist = h0; b.update(ref, r); return b.commit();
      }
      var hx = "exc-" + p.split("/").join("-") + "-" + String((a || {}).hist || "0");
      b.set(fs().doc("historico/" + hx), audLog(p, {}, "del", a)); b.delete(ref); return b.commit();
    }
    if (a && a.ret === true && /\/people\//.test(p) && (t === "set" || nivel() < 4)) { aviso("Esta pessoa foi retirada deste inventário. Para trazê-la de volta, use a versão nova do app."); return; }
    var h = nid(), lg = audLog(p, o, a ? (t === "set" ? "set" : "upd") : "set", a);
    b.set(fs().doc("historico/" + h), lg);
    if (t === "upd" || (a && t === "set")) {
      var mud = t === "upd" ? Object.keys(o).map(function (k) { return [[k], o[k]]; }) : difere(a, o, [], []);
      if (!mud.length) return;
      var args = []; mud.forEach(function (f) { args.push(new FP(...f[0]), f[1]); }); args.push(new FP("hist"), h);
      b.update.apply(b, [ref].concat(args));
    } else b.set(ref, Object.assign({}, o, { hist: h }));
    return b.commit();
  }
  async function faixaArquiva(p) { // excluir faixa vira arquivar (só Coordenação/Administração, como no app novo)
    if (nivel() < 3) throw { code: "permission-denied" };
    var a = await lido(p); if (!a || a.arq === true) return;
    var m = /^projects\/([^/]+)\/ranges\/([^/]+)$/.exec(p), id = m[2] + "_" + Date.now().toString(36);
    await fs().doc("projects/" + m[1] + "/arquivo/" + id).set({ acao: "arquivar", tipo: "faixa", rid: m[2], faixa: String(a.a || "") + "-" + String(a.b || ""), area: a.area || "",
      desc: String(a.desc || "").slice(0, 120), mot: MOT_FAIXA, uid: eu(), nome: nomeEu(), em: FV.serverTimestamp() });
    return fs().doc(p).update({ arq: true, arqEm: FV.serverTimestamp(), arqPor: eu(), arqNm: nomeEu().slice(0, 80), arqMot: MOT_FAIXA, arqReg: id });
  }
  async function soMudou(p, o) { // registro inteiro -> só os campos que mudaram
    var a = await lido(p); if (!a) return fs().doc(p).set(o);
    var F = difere(a, o, [], []); if (!F.length) return;
    var args = []; F.forEach(function (f) { args.push(new FP(...f[0]), f[1]); });
    return fs().doc(p).update.apply(fs().doc(p), args);
  }
  function semEmail(p, o) { if (!/^team\/[^/]+$/.test(p) || !o || !("email" in o)) return o; var c = Object.assign({}, o); delete c.email; return c; }
  // ---- leitura: o que o app antigo não entende ----
  var CONTAS = null, FOTO = {};
  function ajusta(col, id, d) {
    if (!d) return d;
    if (/^projects\/[^/]+\/people$/.test(col) && d.ret === true) return Object.assign({}, d, { nome: String(d.nome || "") + " (retirado)" });
    if (/^projects\/[^/]+\/fotos$/.test(col) && !d.img) { var k = col + "_img/" + id; if (FOTO[k]) return Object.assign({}, d, { img: FOTO[k] }); if (d.mini) return Object.assign({}, d, { img: d.mini }); }
    if (col === "team" && CONTAS && CONTAS[id] && !d.email) return Object.assign({}, d, { email: CONTAS[id] });
    return d;
  }
  function vistaFin() { var v = function (id) { var e = document.getElementById(id); return !!e && e.style.display !== "none"; }; return v("v-pag") || v("v-rel"); }
  var REEMITE = [], ULT_FIN = null;
  document.addEventListener("click", function (e) { // troca de aba: as pessoas retiradas entram ou saem conforme a aba
    if (!e.target || !e.target.closest || !e.target.closest("#tabs")) return;
    setTimeout(function () { var f = vistaFin(); if (f === ULT_FIN) return; ULT_FIN = f; REEMITE.forEach(function (r) { r(); }); }, 0);
  }, true); // antes do app: ele redesenha as abas e o clique perde a referência
  function doc1(col, d) { var x = ajusta(col, d.id, d.data()); return { id: d.id, exists: true, ref: d.ref, metadata: d.metadata, data: function () { return x; } }; }
  function embrulha(col, sn) {
    var docs = sn.docs.filter(function (d) { var o = d.data() || {};
      if (col === "projects" && o.arq === true) return false;
      // como no app novo: retirado não conta entre os escalados (contagens, ponto, painel). Só aparece, marcado "(retirado)",
      // em Pagamentos e Relatórios, e só se tem ponto, hora extra ou pagamento (os registros continuam guardados como estão)
      if (/^projects\/[^/]+\/people$/.test(col) && o.ret === true && (!vistaFin() || (!o.ent && !o.sai && !o.pago && !(+o.extra)))) return false;
      return true; }).map(function (d) { return doc1(col, d); });
    return { docs: docs, empty: !docs.length, size: docs.length, metadata: sn.metadata, forEach: function (f) { docs.forEach(f); }, docChanges: function () { return []; } };
  }
  function extras(col, sn, reemite) {
    if (/^projects\/[^/]+\/fotos$/.test(col)) sn.docs.forEach(function (d) {
      var o = d.data() || {}, k = col + "_img/" + d.id; if (o.img || FOTO[k] !== undefined) return; FOTO[k] = "";
      fs().doc(k).get().then(function (s) { if (s.exists && s.data().img) { FOTO[k] = s.data().img; reemite(); } }).catch(function () {});
    });
    if (col === "team" && nivel() >= 4 && CONTAS === null) { CONTAS = {}; fs().collection("contas").get().then(function (q) { q.forEach(function (d) { var e = (d.data() || {}).email; if (e) CONTAS[d.id] = e; }); reemite(); }).catch(function () {}); }
  }
  function colRef(D0, col, q) {
    return {
      where: function (f, o, v) { return colRef(D0, col, q.where(f, o, v)); },
      onSnapshot: function () {
        var a = Array.prototype.slice.call(arguments), i = a.findIndex(function (x) { return typeof x === "function"; }); if (i < 0) return q.onSnapshot.apply(q, a);
        var cb = a[i], ult = null; var re = function () { if (ult) cb(embrulha(col, ult)); };
        a[i] = function (sn) { ult = sn; extras(col, sn, re); cb(embrulha(col, sn)); };
        var pess = /^projects\/[^/]+\/people$/.test(col); if (pess) { ULT_FIN = vistaFin(); REEMITE.push(re); }
        var un = q.onSnapshot.apply(q, a);
        return function () { if (pess) REEMITE = REEMITE.filter(function (r) { return r !== re; }); return un(); };
      }
    };
  }
  function ponte(D0) {
    return {
      collection: function (p) { return colRef(D0, p, D0.collection(p)); },
      doc: function (p) {
        var d0 = D0.doc(p);
        return {
          set: function (o) { if (AUD.test(p)) { anotado(p, o, "set").catch(falha); return Promise.resolve(); } if (RANGE.test(p)) { soMudou(p, o).catch(falha); return Promise.resolve(); } return d0.set(semEmail(p, o)); },
          update: function (o) { if (AUD.test(p)) { anotado(p, o, "upd").catch(falha); return Promise.resolve(); } return d0.update(semEmail(p, o)); },
          delete: function () { if (AUD.test(p)) { anotado(p, {}, "del").catch(falha); return Promise.resolve(); } if (/^projects\/[^/]+\/ranges\/[^/]+$/.test(p)) { faixaArquiva(p).catch(function (e) { if (nivel() < 3) aviso("Nesta versão, só a Coordenação e a Administração excluem (arquivam) faixas."); else falha(e); }); return Promise.resolve(); } return d0.delete(); },
          onSnapshot: function () { return d0.onSnapshot.apply(d0, arguments); }
        };
      }
    };
  }
  var P0 = null;
  window.claude = { use: function (k) { return C0.use(k).then(function (x) { if (k !== "db" || !x) return x; return P0 || (P0 = ponte(x)); }); } };
  window.NC_PONTE_RETORNO = true;
})();
