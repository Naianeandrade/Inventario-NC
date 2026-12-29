/* Item 11 (dez/2026): ao sair da conta, os dados guardados neste aparelho são apagados dele.
   - Nada pendente é perdido: se alguma alteração ainda não chegou ao servidor, a pessoa escolhe entre
     aguardar o envio (a saída acontece sozinha quando tudo for enviado) ou cancelar a saída. Não existe "sair e perder".
   - Depois de tudo enviado: sai da conta, apaga a cópia do banco guardada no aparelho (IndexedDB do Firestore) e as
     anotações do app (nível de acesso, lojas liberadas, inventário aberto, mensagens vistas, aviso do celular, foto pendente).
   - Mantém só preferências da tela (cores, tamanho de etiqueta, emojis recentes), que não são dados da equipe.
   - Se o navegador não deixar apagar na hora (outra aba aberta), fica marcado e é apagado ao abrir o app de novo,
     antes de qualquer dado ser carregado.
   - Ao abrir o app sem ninguém conectado (por exemplo, depois de sair numa versão antiga), a cópia que sobrou é apagada
     antes de a próxima pessoa entrar, a menos que ainda tenha alteração da conta anterior esperando envio.
   - No servidor nada é apagado. */
(function (G) {
  var MARCA = "nc-limpar-aparelho";
  var FILA = "nc-saida-v1"; // fila de envio do item 8 (PR 18), quando existir
  var APAGA = /^nc-(ok-|vl-|ver$|push-tk$|foto-pend$|seen-|vis-seen$|cur$|inventario-v6$)/;
  function tempo(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function apagaAnotacoes(ls) {
    var n = 0; ls = ls || G.localStorage;
    try { Object.keys(ls).forEach(function (k) { if (APAGA.test(k)) { ls.removeItem(k); n++; } }); } catch (e) {}
    return n;
  }
  // Fila própria do app (item 8) com alterações ainda não enviadas.
  function filaVazia() {
    try { var v = JSON.parse(G.localStorage.getItem(FILA) || "null"); if (!v) return true; if (Array.isArray(v)) return !v.length; return !Object.keys(v).length; }
    catch (e) { return true; }
  }
  // true = tudo o que foi feito neste aparelho já chegou ao servidor; false = ainda falta enviar.
  function tudoEnviado(fs, ms) {
    return Promise.race([fs.waitForPendingWrites().then(function () { return true; }, function () { return true; }), tempo(ms || 4000).then(function () { return false; })])
      .then(function (ok) { return ok && filaVazia(); });
  }
  // Apaga a cópia do banco. Devolve true se apagou agora; false se ficou marcado para a próxima abertura.
  function apagaBanco(fs) {
    try { G.localStorage.setItem(MARCA, "1"); } catch (e) {}
    return Promise.resolve().then(function () { return fs.terminate(); })
      .then(function () { return fs.clearPersistence(); })
      .then(function () { try { G.localStorage.removeItem(MARCA); } catch (e) {} return true; }, function () { return false; });
  }
  // Confere, sem abrir o Firestore, se a cópia do aparelho tem alterações esperando envio. Na dúvida, responde true (não apaga).
  function temPendentes(projeto) {
    var I = G.indexedDB; if (!I || !I.databases) return Promise.resolve(true);
    var nome = "firestore/[DEFAULT]/" + projeto + "/main";
    return I.databases().then(function (L) {
      if (!L.some(function (d) { return d.name === nome; })) return false;
      return new Promise(function (r) {
        var q; try { q = I.open(nome); } catch (e) { return r(true); }
        q.onblocked = function () { r(true); }; q.onerror = function () { r(true); };
        q.onsuccess = function () {
          var db = q.result;
          try {
            if (!db.objectStoreNames.contains("mutations")) { db.close(); return r(false); }
            var c = db.transaction("mutations", "readonly").objectStore("mutations").count();
            c.onsuccess = function () { db.close(); r(c.result > 0); }; c.onerror = function () { db.close(); r(true); };
          } catch (e) { db.close(); r(true); }
        };
      });
    }, function () { return true; });
  }
  /* Na abertura do app, antes de ligar a cópia no aparelho. o = { conta: Promise<usuário|null>, projeto }.
     1) termina uma limpeza que ficou pendente; 2) sem ninguém conectado, apaga a cópia que sobrou (se não tiver nada esperando envio).
     Devolve true se pode ligar a cópia. */
  function naAbertura(fs, o) {
    o = o || {};
    var m = false; try { m = G.localStorage.getItem(MARCA) === "1"; } catch (e) {}
    var limpa = function () { apagaAnotacoes(); return fs.clearPersistence().then(function () { try { G.localStorage.removeItem(MARCA); } catch (e) {} return true; }, function () { return false; }); };
    if (m) return limpa();
    if (!o.conta) return Promise.resolve(true);
    return Promise.resolve(o.conta).then(function (u) {
      if (u) return true;
      return temPendentes(o.projeto).then(function (p) { return p ? true : limpa(); });
    }, function () { return true; });
  }
  /* Sair: o = { fs, auth, pergunta(texto, opcoes) -> Promise<bool>, aguardando() -> {cancelado: Promise, texto(t), fecha()},
     aviso(texto), antesDeSair() -> Promise, recarrega() }. Devolve "saiu" ou "cancelou". */
  function sair(o) {
    var ok = o.aviso || function () {};
    var passo = o.passo || 3000;
    function espera() {
      var w = o.aguardando ? o.aguardando() : { cancelado: new Promise(function () {}), texto: function () {}, fecha: function () {} };
      var parou = false; w.cancelado.then(function () { parou = true; });
      function volta() {
        if (parou) return "cancelou";
        w.texto(G.navigator.onLine === false ? "Você está sem internet. Assim que a conexão voltar, as alterações serão enviadas e a saída acontece sozinha." : "Enviando as alterações para o servidor. A saída acontece sozinha quando terminar.");
        return Promise.race([tudoEnviado(o.fs, passo), w.cancelado.then(function () { return "cancelou"; })]).then(function (r) {
          if (r === "cancelou" || parou) return "cancelou";
          return r ? "enviado" : volta();
        });
      }
      return volta().then(function (r) { w.fecha(); return r === "enviado"; });
    }
    return tudoEnviado(o.fs, o.espera).then(function (enviado) {
      if (enviado) return true;
      return o.pergunta(
        (G.navigator.onLine === false ? "Você está sem internet e há alterações feitas neste aparelho que ainda não foram enviadas." : "Algumas alterações feitas neste aparelho ainda não chegaram ao servidor.") +
        "\nPara não perder nada, a saída só acontece depois que tudo for enviado.",
        { titulo: "Há alterações não enviadas", ok: "Aguardar envio e sair", nao: "Cancelar saída", seguro: true })
        .then(function (aguardar) { return aguardar ? espera() : false; });
    }).then(function (seguir) {
      if (!seguir) return "cancelou";
      ok("Saindo… apagando os dados guardados neste aparelho.");
      return Promise.resolve(o.antesDeSair ? o.antesDeSair() : null).catch(function () {})
        .then(function () { return o.auth.signOut(); })
        .then(function () { return apagaBanco(o.fs); }, function () { return apagaBanco(o.fs); })
        .then(function () { apagaAnotacoes(); if (o.recarrega) o.recarrega(); return "saiu"; });
    });
  }
  /* Janela "Enviando alterações" com o botão Cancelar saída (mesmo visual da janela de confirmação do app). */
  function janelaEspera() {
    var m = document.getElementById("md3"); if (!m) { m = document.createElement("div"); m.id = "md3"; document.body.appendChild(m); }
    m.innerHTML = '<div class="fm" role="dialog" aria-modal="true"><h2>Aguardando envio para sair</h2><div data-t style="line-height:1.5;color:#d1d5db"></div>' +
      '<div class="fa"><span class="sp"></span><button data-q="0">Cancelar saída</button></div></div>';
    m.classList.add("on");
    var fim, cancelado = new Promise(function (r) { fim = r; });
    var kd = function (e) { if (e.key === "Escape") { e.stopPropagation(); fim(); } else if (e.key === "Enter") e.preventDefault(); };
    document.addEventListener("keydown", kd, true);
    m.onclick = function (e) { if (e.target.closest && e.target.closest("[data-q]")) fim(); };
    setTimeout(function () { var b = m.querySelector("[data-q]"); if (b) b.focus(); }, 30);
    var fecha = function () { m.classList.remove("on"); m.onclick = null; document.removeEventListener("keydown", kd, true); };
    cancelado.then(fecha);
    return { cancelado: cancelado, texto: function (t) { var d = m.querySelector("[data-t]"); if (d) d.textContent = t; }, fecha: fecha };
  }
  G.NC_LIMPEZA = { sair: sair, naAbertura: naAbertura, tudoEnviado: tudoEnviado, apagaAnotacoes: apagaAnotacoes, apagaBanco: apagaBanco, temPendentes: temPendentes, janelaEspera: janelaEspera, MARCA: MARCA };
})(window);
