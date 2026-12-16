/* Acompanha cada gravação até o servidor confirmar (item 7 da auditoria, dez/2026).
   - O app só diz "salvo" quando o Firestore confirma a gravação no servidor.
   - Sem internet, a gravação fica guardada no aparelho (IndexedDB) e é enviada sozinha quando a conexão volta,
     mesmo que o app seja fechado e aberto de novo. Enquanto isso o registro aparece como "aguardando envio".
   - Se o servidor recusar (sem permissão, regra, erro), a falha fica registrada e o app mostra um aviso fixo. */
(function (G) {
  "use strict";
  var pend = 0, porCam = {}, falhas = [], ouv = [], persiste = null, antigos = false;
  function online() { return typeof navigator === "undefined" || navigator.onLine !== false; }
  function estado() { return { pend: pend, online: online(), persiste: persiste, antigos: antigos, falha: falhas.length ? falhas[falhas.length - 1] : null, nFalhas: falhas.length }; }
  function muda() { var e = estado(); ouv.slice().forEach(function (f) { try { f(e); } catch (x) {} }); }
  function fim(cam) { pend--; if (!--porCam[cam]) delete porCam[cam]; muda(); }
  // p = a promessa de gravação do Firestore (só termina quando o servidor confirma ou recusa).
  function acompanha(cam, p) {
    pend++; porCam[cam] = (porCam[cam] || 0) + 1; muda();
    return p.then(function (r) { fim(cam); return r; }, function (e) {
      falhas.push({ cam: cam, code: (e && e.code) || "", msg: (e && e.message) || String(e), em: Date.now() });
      fim(cam); throw e;
    });
  }
  // Liga ao Firestore: sabe se o aparelho guarda as gravações e espera as que ficaram de antes (app fechado sem internet).
  function liga(fs, persistPromise) {
    if (persistPromise && persistPromise.then) persistPromise.then(function (ok) { persiste = ok !== false; muda(); });
    if (fs && fs.waitForPendingWrites) {
      antigos = true; muda();
      fs.waitForPendingWrites().then(function () { antigos = false; muda(); }, function () { antigos = false; muda(); });
    }
    if (typeof addEventListener === "function") {
      addEventListener("online", muda); addEventListener("offline", muda);
      // Fechar o app com algo ainda não confirmado: o navegador pergunta antes de sair.
      addEventListener("beforeunload", function (ev) { if (pend > 0) { ev.preventDefault(); ev.returnValue = ""; } });
    }
  }
  var API = {
    acompanha: acompanha, liga: liga, estado: estado,
    pendente: function (cam) { return !!porCam[cam]; },
    ao: function (f) { ouv.push(f); return function () { ouv = ouv.filter(function (x) { return x !== f; }); }; },
    limpaFalhas: function () { falhas = []; muda(); }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else G.NC_ENVIO = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
