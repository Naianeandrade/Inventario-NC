/* Item 11 (dez/2026): ao sair da conta, os dados guardados neste aparelho são apagados dele.
   - Antes de sair, confere se ficou alguma alteração sem chegar ao servidor (nada é perdido sem avisar).
   - Apaga a cópia do banco guardada no aparelho (IndexedDB do Firestore) e as anotações do app no navegador
     (nível de acesso, lojas liberadas, inventário aberto, mensagens vistas, aviso do celular, foto pendente).
   - Mantém só preferências da tela (cores, tamanho de etiqueta, emojis recentes), que não são dados da equipe.
   - Se o navegador não deixar apagar na hora (outra aba aberta), fica marcado e é apagado ao abrir o app de novo,
     antes de qualquer dado ser carregado. No servidor nada muda. */
(function (G) {
  var MARCA = "nc-limpar-aparelho";
  var APAGA = /^nc-(ok-|vl-|ver$|push-tk$|foto-pend$|seen-|vis-seen$|cur$|inventario-v6$)/;
  function tempo(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function apagaAnotacoes(ls) {
    var n = 0; ls = ls || G.localStorage;
    try { Object.keys(ls).forEach(function (k) { if (APAGA.test(k)) { ls.removeItem(k); n++; } }); } catch (e) {}
    return n;
  }
  // true = tudo o que foi feito neste aparelho já chegou ao servidor; false = ainda falta enviar.
  function tudoEnviado(fs, ms) {
    return Promise.race([fs.waitForPendingWrites().then(function () { return true; }, function () { return true; }), tempo(ms || 4000).then(function () { return false; })]);
  }
  // Apaga a cópia do banco. Devolve true se apagou agora; false se ficou marcado para a próxima abertura.
  function apagaBanco(fs) {
    try { G.localStorage.setItem(MARCA, "1"); } catch (e) {}
    return Promise.resolve().then(function () { return fs.terminate(); })
      .then(function () { return fs.clearPersistence(); })
      .then(function () { try { G.localStorage.removeItem(MARCA); } catch (e) {} return true; }, function () { return false; });
  }
  // Na abertura do app, antes de ligar a cópia no aparelho: termina uma limpeza que ficou pendente.
  // Devolve true se pode ligar a cópia (nada pendente ou limpou agora).
  function naAbertura(fs) {
    var m = false; try { m = G.localStorage.getItem(MARCA) === "1"; } catch (e) {}
    if (!m) return Promise.resolve(true);
    apagaAnotacoes();
    return fs.clearPersistence().then(function () { try { G.localStorage.removeItem(MARCA); } catch (e) {} return true; }, function () { return false; });
  }
  /* Sair: o = { fs, auth, pergunta(texto, opcoes) -> Promise<bool>, aviso(texto), antesDeSair() -> Promise, recarrega() }.
     Devolve "saiu", "cancelou". */
  function sair(o) {
    var ok = o.aviso || function () {};
    return tudoEnviado(o.fs, o.espera).then(function (enviado) {
      if (enviado) return true;
      return o.pergunta(
        (navigator.onLine ? "Algumas alterações feitas neste aparelho ainda não chegaram ao servidor." : "Você está sem internet e há alterações feitas neste aparelho que ainda não foram enviadas.") +
        "\nSe sair agora, elas serão perdidas. Volte, conecte à internet, espere alguns segundos e saia depois.",
        { titulo: "Há alterações não enviadas", ok: "Sair e perder as alterações", nao: "Voltar", perigo: true, seguro: true });
    }).then(function (seguir) {
      if (!seguir) return "cancelou";
      ok("Saindo… apagando os dados guardados neste aparelho.");
      return Promise.resolve(o.antesDeSair ? o.antesDeSair() : null).catch(function () {})
        .then(function () { return o.auth.signOut(); })
        .then(function () { return apagaBanco(o.fs); }, function () { return apagaBanco(o.fs); })
        .then(function () { apagaAnotacoes(); if (o.recarrega) o.recarrega(); return "saiu"; });
    });
  }
  G.NC_LIMPEZA = { sair: sair, naAbertura: naAbertura, tudoEnviado: tudoEnviado, apagaAnotacoes: apagaAnotacoes, apagaBanco: apagaBanco, MARCA: MARCA };
})(window);
