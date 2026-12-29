/* Gravação conferida (item 8 da auditoria, dez/2026).
   Problema: dois aparelhos no mesmo inventário apagavam o trabalho um do outro (gravação do registro inteiro,
   dado antigo do aparelho cobrindo dado novo do servidor, aparelho sem internet sobrescrevendo ao voltar).
   Como funciona agora, para endereços, observações, inventariantes (presença, entrada, saída, hora extra,
   diária, pagamento) e Cadastro Geral:
   - Cada alteração vira uma lista de CAMPOS (ex.: "ov.5" = número 5 do endereço), com o valor que o aparelho
     tinha visto antes (base) e o valor novo.
   - A alteração entra numa fila guardada no aparelho (localStorage): sobrevive a falta de internet e ao app fechado.
   - Com internet, cada item da fila é gravado numa transação do Firestore: o servidor é lido e, campo a campo,
       servidor == base  -> grava o valor novo (ninguém mexeu nesse campo);
       servidor == novo  -> nada a fazer (já está igual);
       outro valor       -> CONFLITO: alguém salvou antes. O valor do servidor fica, o deste aparelho não é gravado
                            e a pessoa é avisada (nada some em silêncio).
     Campos diferentes nunca se atrapalham. Uma versão antiga nunca cobre uma mais nova.
   - A transação é atômica: se outro aparelho gravar no meio, o Firestore repete a conferência.
   - Enquanto a fila não for gravada, as telas mostram os valores da fila por cima do que veio do servidor. */
(function (G) {
  "use strict";
  function criar(o) {
    var fs = o.fs, FP = o.FieldPath, FV = o.FieldValue, chave = o.chave || "nc-saida-v1";
    var fila = [], rodando = false, espera = 0, timer = null, ouv = [];
    // Gravado e confirmado, mas a escuta ainda não trouxe do servidor: continua por cima até chegar (sem "piscar" o valor antigo).
    var conf = [];
    var APAGA = { __ncApaga: 1 };
    function ehApaga(v) { return v && v.__ncApaga === 1; }
    // A8: { __ncHora: 1 } = "hora do servidor" (guardado assim na fila do aparelho; vira serverTimestamp só na gravação).
    function ehHora(v) { return v && v.__ncHora === 1; }
    function val(v) { return ehApaga(v) ? FV.delete() : ehHora(v) ? FV.serverTimestamp() : v; }
    function valFundo(v) { if (ehHora(v)) return FV.serverTimestamp(); if (v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype) { var r = {}; Object.keys(v).forEach(function (k) { r[k] = valFundo(v[k]); }); return r; } return v; }
    function jc(v) { return JSON.stringify(v === undefined ? null : v, function (k, x) { return x && typeof x === "object" && !Array.isArray(x) ? Object.keys(x).sort().reduce(function (a, q) { a[q] = x[q]; return a; }, {}) : x; }); }
    function igual(a, b) { return jc(ehApaga(a) ? undefined : a) === jc(ehApaga(b) ? undefined : b); }
    function pega(obj, seg) { var v = obj; for (var i = 0; i < seg.length; i++) { if (!v || typeof v !== "object") return undefined; v = v[seg[i]]; } return v; }
    function poe(obj, seg, val) { var v = obj; for (var i = 0; i < seg.length - 1; i++) { if (!v[seg[i]] || typeof v[seg[i]] !== "object") v[seg[i]] = {}; v = v[seg[i]]; } if (ehApaga(val)) delete v[seg[seg.length - 1]]; else v[seg[seg.length - 1]] = val; }
    function copia(v) { if (Array.isArray(v)) return v.map(copia); if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) { var r = {}; Object.keys(v).forEach(function (k) { r[k] = copia(v[k]); }); return r; } return v; }
    function online() { return typeof navigator === "undefined" || navigator.onLine !== false; }
    function salva() { try { localStorage.setItem(chave, JSON.stringify(fila.map(function (x) { return { p: x.p, c: x.c, b: x.b, cria: x.cria || null, t: x.t, n: x.n || 0, u: x.u || "" }; }))); } catch (e) {} }
    function carrega() { try { var L = JSON.parse(localStorage.getItem(chave) || "[]"); if (Array.isArray(L)) fila = L.map(function (x) { return { p: x.p, c: x.c || {}, b: x.b || {}, cria: x.cria || null, t: x.t, n: x.n || 0, u: x.u || "", prs: [] }; }); } catch (e) {} }
    function avisa(p) { ouv.slice().forEach(function (f) { try { f(p); } catch (e) {} }); }
    // Campos: { '["ov","5"]': valor | APAGA }. base: { mesma chave: valor que o aparelho via } (sem a chave = não confere).
    function eu() { try { return (o.uid && o.uid()) || ""; } catch (e) { return ""; } }
    function enfileira(p, campos, base, cria) {
      var it = null, u = eu();
      for (var i = fila.length - 1; i >= 0; i--) { if (fila[i].p === p && !fila[i].voando && !cria && !fila[i].cria && fila[i].u === u) { it = fila[i]; break; } if (fila[i].p === p) break; }
      if (it) { Object.keys(campos).forEach(function (k) { if (!(k in it.c) && k in base) it.b[k] = base[k]; it.c[k] = campos[k]; }); }
      else { it = { p: p, c: campos, b: base, cria: cria || null, t: Date.now(), n: 0, u: u, prs: [] }; fila.push(it); }
      salva(); avisa(p);
      var pr = new Promise(function (ok, no) { it.prs.push([ok, no]); });
      agenda(0);
      return pr;
    }
    function agenda(ms) { clearTimeout(timer); timer = setTimeout(roda, ms); }
    function fim(it, erro, res) { (it.prs || []).forEach(function (x) { erro ? x[1](erro) : x[0](res); }); it.prs = []; }
    // item 20: o app diz se o caminho precisa de registro no histórico (null = não precisa; undefined = app ainda não pronto).
    function anotar(p, antes, depois, tipo) {
      if (!o.anota) return null;
      var lg = o.anota(p, antes, depois, tipo);
      if (lg === undefined) { var e = new Error("aguardando o app"); e.code = "nc-espera"; throw e; }
      return lg || null;
    }
    function nid() { var a = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", r = ""; for (var i = 0; i < 20; i++) r += a[Math.floor(Math.random() * a.length)]; return r; }
    async function umItem(it) {
      var ref = fs.doc(it.p), conflitos = [];
      await fs.runTransaction(async function (t) {
        conflitos = []; it.feito = null;
        var s = await t.get(ref);
        if (it.cria) {
          if (s.exists) { conflitos.push({ k: "*", servidor: "existe", meu: "novo" }); return; }
          var novo = JSON.parse(JSON.stringify(it.cria));
          Object.keys(it.c).forEach(function (k) { poe(novo, JSON.parse(k), it.c[k]); });
          var lg0 = anotar(it.p, null, novo, "set");
          if (lg0) { var h0 = nid(); novo.hist = h0; t.set(fs.doc("historico/" + h0), lg0); }
          t.set(ref, valFundo(novo)); it.feito = { cria: novo }; return;
        }
        if (!s.exists) { var e = new Error("registro ainda não existe no servidor"); e.code = "nc-sem-doc"; throw e; }
        var d = s.data() || {}, args = [], pulaQm = {}, mods = [];
        var ks = Object.keys(it.c);
        ks.forEach(function (k) {
          var seg = JSON.parse(k), srv = pega(d, seg), novo = it.c[k];
          if (seg[0] === "qm" || seg[0] === "qmu") return;
          if (igual(srv, novo)) return;
          if (!(k in it.b) || igual(srv, it.b[k])) { args.push(new FP(...seg), val(novo)); mods.push([seg, novo]); return; }
          conflitos.push({ k: k, seg: seg, servidor: srv, meu: ehApaga(novo) ? undefined : novo, base: it.b[k] });
          if (seg[0] === "ov") pulaQm[seg[1]] = 1;
        });
        // quem contou / horário (qm) segue o número (ov): se o número deu conflito, fica o do servidor.
        ks.forEach(function (k) {
          var seg = JSON.parse(k); if (seg[0] !== "qm" && seg[0] !== "qmu") return;
          var srv = pega(d, seg), novo = it.c[k];
          // item 5: qmu[conta][número] também segue o número
          if (pulaQm[seg[0] === "qm" ? seg[1] : seg[2]] || igual(srv, novo)) return;
          if (!(k in it.b) || igual(srv, it.b[k])) { args.push(new FP(...seg), val(novo)); mods.push([seg, novo]); }
        });
        if (args.length) {
          // item 20: registro do histórico na mesma transação (só nos caminhos que pedem histórico).
          var dep = copia(d), tops = {}, mud = {};
          mods.forEach(function (m) { poe(dep, m[0], m[1]); tops[m[0][0]] = 1; });
          Object.keys(tops).forEach(function (k) { mud[k] = dep[k] === undefined ? "" : dep[k]; });
          var lg = anotar(it.p, d, mud, "upd");
          if (lg) { var h = nid(); args.push(new FP("hist"), h); t.set(fs.doc("historico/" + h), lg); }
          t.update.apply(t, [ref].concat(args));
          var fa = {}, fn = {}; mods.forEach(function (m) { var k = JSON.stringify(m[0]); fa[k] = pega(d, m[0]); fn[k] = m[1]; });
          it.feito = { antes: fa, novo: fn };
        }
      });
      return conflitos;
    }
    async function roda() {
      if (rodando) return; if (!fila.length) return;
      if (!online()) { agenda(5000); return; }
      rodando = true;
      while (fila.length) {
        // Cada item é enviado só pela mesma conta que o fez (outra pessoa no mesmo aparelho não envia por ela).
        var u = eu(), it = fila.find(function (x) { return !x.u || x.u === u; });
        if (!it) break;
        it.voando = true;
        try {
          var c = await umItem(it);
          fila.splice(fila.indexOf(it), 1); salva(); espera = 0;
          if (it.feito) conf.push({ p: it.p, cria: it.feito.cria || null, antes: it.feito.antes || {}, novo: it.feito.novo || {}, ate: Date.now() + 30000 });
          avisa(it.p);
          if (c.length && o.aoConflito) o.aoConflito(it.p, c);
          fim(it, null, { conflitos: c });
        } catch (e) {
          it.voando = false;
          var code = (e && e.code) || "";
          // Muitos aparelhos gravando o mesmo registro ao mesmo tempo: a transação desiste depois de 5 tentativas
          // (failed-precondition/aborted). Não é recusa: espera um pouco e tenta de novo (até 30 vezes).
          var disputa = /failed-precondition|aborted/.test(code);
          var tenta = code === "nc-sem-doc" || disputa ? ++it.n < 30 : !/permission-denied|invalid-argument|out-of-range|unauthenticated/.test(code);
          if (!tenta) { fila.splice(fila.indexOf(it), 1); salva(); avisa(it.p); if (o.aoFalha) o.aoFalha(it.p, e); fim(it, e); continue; }
          salva(); espera = Math.min(30000, (espera || 500) * 2); rodando = false; agenda(Math.round(espera * (0.5 + Math.random()))); return;
        }
      }
      rodando = false;
    }
    // Valores da fila por cima do que veio do servidor (para a tela mostrar o que a pessoa fez).
    function sobre(p, dado) {
      var agora = Date.now(), C = conf.filter(function (x) { return x.p === p; });
      if (C.length) {
        // Só cobre enquanto o servidor ainda mostra o valor de antes da gravação; chegou o novo (ou o de outra pessoa), sai.
        var r0 = dado ? copia(dado) : null;
        C.forEach(function (x) {
          if (x.cria) { if (!dado) r0 = copia(x.cria); else x.fim = true; return; }
          if (!r0) return;
          Object.keys(x.novo).forEach(function (k) { var seg = JSON.parse(k); if (igual(pega(dado, seg), x.antes[k])) poe(r0, seg, x.novo[k]); else delete x.novo[k]; });
          if (!Object.keys(x.novo).length) x.fim = true;
        });
        conf = conf.filter(function (x) { return !x.fim && x.ate > agora; });
        dado = r0;
      }
      var L = fila.filter(function (x) { return x.p === p; }); if (!L.length) return dado;
      var r = dado ? copia(dado) : (L[0].cria ? copia(L[0].cria) : null);
      if (!r) return dado;
      L.forEach(function (x) { Object.keys(x.c).forEach(function (k) { poe(r, JSON.parse(k), x.c[k]); }); });
      return r;
    }
    function criados(col) { var v = {}; fila.concat(conf).forEach(function (x) { if (x.cria && !x.fim && x.p.slice(0, x.p.lastIndexOf("/")) === col) v[x.p.slice(x.p.lastIndexOf("/") + 1)] = 1; }); return Object.keys(v); }
    carrega();
    if (typeof addEventListener === "function") addEventListener("online", function () { espera = 0; agenda(0); });
    if (fila.length) agenda(500);
    return {
      APAGA: APAGA, enfileira: enfileira, sobre: sobre, criados: criados, roda: function () { espera = 0; agenda(0); },
      pendente: function (p) { return fila.some(function (x) { return x.p === p; }); },
      cobre: function (p) { var a = Date.now(); return fila.some(function (x) { return x.p === p; }) || conf.some(function (x) { return x.p === p && x.ate > a; }); },
      total: function () { return fila.length; },
      ao: function (f) { ouv.push(f); },
      chaveDe: function (seg) { return JSON.stringify(seg.map(String)); }
    };
  }

  /* Banco usado pelo app (shim.js): mesma interface de antes (collection/doc/set/update/delete/onSnapshot).
     Registros protegidos passam pela fila conferida; o resto grava direto, campo a campo. */
  function banco(fs, firebase, op) {
    op = op || {};
    // Caminhos com histórico obrigatório (item 20): pessoas do inventário, Cadastro Geral e valores de pagamento.
    var AUDR = /^projects\/[^\/]+\/people\/[^\/]+$|^pessoas\/[^\/]+$|^projects\/[^\/]+\/meta\/pagamento$/;
    var S = criar({ fs: fs, uid: op.uid, FieldPath: firebase.firestore.FieldPath, FieldValue: firebase.firestore.FieldValue, chave: op.chave,
      anota: function (p, a, d, t) { if (!AUDR.test(p)) return null; if (!G.NC_ANOTA) return (G.document && G.document.readyState === "loading") ? undefined : null; return G.NC_ANOTA(p, a, d, t); },
      aoConflito: function (p, c) { if (G.NC_AO_CONFLITO) G.NC_AO_CONFLITO(p, c); },
      aoFalha: function (p, e) { if (op.falha) op.falha(e); } });
    var CACHE = {}, LIS = [];
    // tarefas: concluir uma tarefa também vai pela fila guardada no aparelho (não se perde se o app fechar logo depois).
    var PROT = /^tarefas\/[^\/]+$|^projects\/[^\/]+$|^projects\/[^\/]+\/(ranges|obs|people)\/[^\/]+$|^projects\/[^\/]+\/meta\/pagamento$|^pessoas\/[^\/]+$/;
    function pai(p) { return p.slice(0, p.lastIndexOf("/")); }
    function simples(v) { return v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype && !v.__ncApaga && !v.__ncHora; }
    function folhas(o, pre, out) { Object.keys(o).forEach(function (k) { var v = o[k], q = pre.concat([String(k)]); if (simples(v) && Object.keys(v).length) folhas(v, q, out); else out.push([q, v]); }); return out; }
    function pega(obj, seg) { var v = obj; for (var i = 0; i < seg.length; i++) { if (!v || typeof v !== "object") return undefined; v = v[seg[i]]; } return v; }
    function fdoc(id, p, data, meta) { return { id: id, exists: data !== undefined && data !== null, metadata: meta, ref: { path: p }, data: function () { return data; } }; }
    function emb(sn, col, plano) {
      var vistos = {}, docs = sn.docs.map(function (d) { var p = col + "/" + d.id; vistos[d.id] = 1; CACHE[p] = d.data(); return S.cobre(p) ? fdoc(d.id, p, S.sobre(p, d.data()), d.metadata) : d; });
      if (plano) S.criados(col).forEach(function (id) { if (!vistos[id]) { var p = col + "/" + id; docs.push(fdoc(id, p, S.sobre(p, null), { fromCache: true, hasPendingWrites: true })); } });
      return { docs: docs, empty: !docs.length, size: docs.length, metadata: sn.metadata, forEach: function (f) { docs.forEach(f); }, docChanges: function () { return sn.docChanges ? sn.docChanges() : []; } };
    }
    function embDoc(sn, p) { CACHE[p] = sn.exists ? sn.data() : undefined; if (!S.cobre(p)) return sn; var d = S.sobre(p, sn.exists ? sn.data() : null); return fdoc(sn.id, p, d === null ? undefined : d, sn.metadata); }
    function escuta(alvo, args, L, emb1) {
      var a = Array.prototype.slice.call(args), i = a.findIndex(function (x) { return typeof x === "function"; });
      if (i < 0) return alvo.onSnapshot.apply(alvo, a);
      var cb = a[i]; L.cb = function (sn) { L.ult = sn; cb(emb1(sn)); }; L.re = function () { if (L.ult) cb(emb1(L.ult)); };
      a[i] = L.cb; LIS.push(L);
      var u = alvo.onSnapshot.apply(alvo, a);
      return function () { LIS = LIS.filter(function (x) { return x !== L; }); u(); };
    }
    S.ao(function (p) { LIS.forEach(function (L) { if ((L.col && L.col === pai(p)) || L.doc === p) L.re(); }); });
    function colRef(q, col, plano) {
      return { where: function (f, o, v) { return colRef(q.where(f, o, v), col, false); },
        onSnapshot: function () { var L = { col: col }; return escuta(q, arguments, L, function (sn) { return emb(sn, col, plano); }); } };
    }
    function acompanha(p, pr) { var E = G.NC_ENVIO; if (E && E.acompanha) E.acompanha(p, pr).catch(function () {}); else pr.catch(function () {}); return Promise.resolve(); }
    var DB = {
      APAGA: S.APAGA, fila: S,
      // item 20: grava a alteração e o registro do histórico juntos (ou nenhum dos dois).
      lote: function (ops) {
        var b = fs.batch();
        ops.forEach(function (x) {
          var r = fs.doc(x.p);
          if (x.t === "del") b.delete(r);
          else if (x.t === "set") b.set(r, x.o);
          else { var a = []; folhas(x.o, [], []).forEach(function (f) { a.push(new firebase.firestore.FieldPath(...f[0])); a.push(f[1] && f[1].__ncApaga ? firebase.firestore.FieldValue.delete() : f[1] && f[1].__ncHora === 1 ? firebase.firestore.FieldValue.serverTimestamp() : f[1]); }); if (a.length) b.update.apply(b, [r].concat(a)); }
        });
        var pr = b.commit(); if (op.falha) pr.catch(op.falha);
        ops.forEach(function (x) { if (!/^historico\//.test(x.p)) acompanha(x.p, pr); });
        return Promise.resolve();
      },
      collection: function (p) { return colRef(fs.collection(p), p, true); },
      doc: function (p) {
        var r = fs.doc(p);
        return {
          // opt.seNaoExiste: cria só se ainda não existir (nunca cobre o registro de outro aparelho).
          set: function (o, opt) {
            if (opt && opt.seNaoExiste && PROT.test(p)) return acompanha(p, S.enfileira(p, {}, {}, o));
            var pr = r.set(o); if (op.falha) pr.catch(op.falha); return acompanha(p, pr);
          },
          // opt.base: o que o aparelho via antes da alteração (mesmo formato de o). Sem base, usa o último valor recebido.
          update: function (o, opt) {
            var F = folhas(o, [], []); if (!F.length) return Promise.resolve();
            if (PROT.test(p)) {
              var campos = {}, base = {}, temBase = opt && opt.base, vis = p in CACHE ? S.sobre(p, CACHE[p]) : undefined;
              F.forEach(function (f) { var k = JSON.stringify(f[0]); campos[k] = f[1]; if (temBase) base[k] = pega(opt.base, f[0]); else if (p in CACHE) base[k] = pega(vis, f[0]); });
              return acompanha(p, S.enfileira(p, campos, base));
            }
            var a = []; F.forEach(function (f) { a.push(new firebase.firestore.FieldPath(...f[0])); a.push(f[1] && f[1].__ncApaga ? firebase.firestore.FieldValue.delete() : f[1] && f[1].__ncHora === 1 ? firebase.firestore.FieldValue.serverTimestamp() : f[1]); });
            var pr = r.update.apply(r, a); if (op.falha) pr.catch(op.falha); return acompanha(p, pr);
          },
          delete: function () { var pr = r.delete(); if (op.falha) pr.catch(op.falha); return acompanha(p, pr); },
          onSnapshot: function () { var L = { doc: p }; return escuta(r, arguments, L, function (sn) { return embDoc(sn, p); }); }
        };
      }
    };
    return DB;
  }
  var API = { criar: criar, banco: banco };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else { G.NC_SAIDA_CRIA = criar; G.NC_SAIDA_BANCO = banco; }
})(typeof globalThis !== "undefined" ? globalThis : this);
