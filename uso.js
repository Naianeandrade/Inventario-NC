/* Item 12 (dez/2026): estimativa do consumo do Firebase, para o painel do Administrador.
   - Cada aparelho conta o que recebe do servidor e o que grava, do jeito que o Google cobra:
     leitura = cada documento entregue a uma escuta (a 1a resposta do servidor conta todos os documentos;
     depois, cada documento novo ou alterado). O que vem da cópia guardada no aparelho não conta.
   - Escutas iguais no mesmo aparelho são uma só para o Firebase: só a primeira de cada consulta conta.
   - A cada 15 min (e ao esconder o app) soma o que contou no total do dia em uso/{dia}, com o dia do Google
     (horário do Pacífico, quando a cota renova). O que não foi somado fica guardado no aparelho.
   - É uma ESTIMATIVA: o número oficial fica no console do Firebase (Firestore Database > Uso). */
(function (G) {
  var CH = "nc-uso-pend", INTERVALO = 15 * 60000;
  var P = { l: 0, g: 0, e: 0, b: 0 };
  try { var s = JSON.parse(G.localStorage.getItem(CH) || "null"); if (s && typeof s === "object") ["l", "g", "e", "b"].forEach(function (k) { P[k] = Math.max(0, +s[k] || 0); }); } catch (e) {}
  function guarda() { try { G.localStorage.setItem(CH, JSON.stringify(P)); } catch (e) {} }
  var tGuarda = 0; function anota() { clearTimeout(tGuarda); tGuarda = setTimeout(guarda, 2000); }
  function dia(t) { return new Date(t || Date.now()).toLocaleDateString("sv-SE", { timeZone: "America/Los_Angeles" }); }
  function tam(d) { try { return JSON.stringify(d).length; } catch (e) { return 0; } }
  var LIDER = {}, seq = 0;
  // Embrulha o retorno de onSnapshot: conta só a primeira escuta de cada consulta (chave).
  function escuta(chave, ehDoc, registrar, args) {
    var tok = ++seq, primeira = true; if (!LIDER[chave]) LIDER[chave] = tok;
    args = Array.prototype.slice.call(args);
    var i = args.findIndex(function (a) { return typeof a === "function"; });
    if (i >= 0) {
      var cb = args[i];
      args[i] = function (sn) {
        try {
          if (LIDER[chave] === tok && sn && sn.metadata && !sn.metadata.fromCache && !sn.metadata.hasPendingWrites) {
            if (ehDoc) { if (primeira || sn.exists) { P.l += 1; if (sn.exists) P.b += tam(sn.data()); } }
            else if (primeira) { P.l += Math.max(1, sn.size || 0); (sn.docs || []).forEach(function (d) { P.b += tam(d.data()); }); }
            else sn.docChanges().forEach(function (c) { if (c.type !== "removed") { P.l += 1; P.b += tam(c.doc.data()); } });
            primeira = false; anota();
          }
        } catch (e) {}
        return cb.apply(this, arguments);
      };
    }
    var des = registrar(args);
    return function () { if (LIDER[chave] === tok) delete LIDER[chave]; return des(); };
  }
  function grava(n) { P.g += n || 1; anota(); }
  function apaga(n) { P.e += n || 1; anota(); }
  // Soma no total do dia. enviar(dia, mes, {l,g,e,b}) -> Promise<bool>
  var enviando = false;
  function soma(enviar) {
    if (enviando || !(P.l || P.g || P.e)) return Promise.resolve(false);
    var x = { l: P.l, g: P.g + 1, e: P.e, b: P.b }, d = dia();
    enviando = true;
    return Promise.resolve(enviar(d, d.slice(0, 7), x)).then(function (ok) {
      enviando = false;
      if (ok) { P.l -= x.l; P.g = Math.max(0, P.g - x.g + 1) ; P.e -= x.e; P.b -= x.b; guarda(); }
      return ok;
    }, function () { enviando = false; return false; });
  }
  function liga(enviar) {
    setInterval(function () { soma(enviar); }, INTERVALO);
    G.document.addEventListener("visibilitychange", function () { if (G.document.hidden) { guarda(); soma(enviar); } });
  }
  G.NC_USO = { escuta: escuta, grava: grava, apaga: apaga, soma: soma, liga: liga, dia: dia, pendente: function () { return { l: P.l, g: P.g, e: P.e, b: P.b }; },
    LIMITES: { l: 50000, g: 20000, e: 20000, b: 10 * 1073741824 } };
})(window);
