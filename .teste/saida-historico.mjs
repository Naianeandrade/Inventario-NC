// Junção dos itens 8 e 20: a gravação conferida (saida.js) cria o registro do histórico na MESMA transação,
// com as regras juntas de verdade (emulador local, nunca o Firebase de verdade). O registro é montado pelo
// próprio código do app (audV/audLog tirados do index.html).
// Uso: bash .teste/regras-item.sh não serve (precisa de firebase compat); rode: bash .teste/saida-historico.sh
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const R = process.env.NC_RAIZ || "..";
const firebase = (await import("firebase/compat/app")).default; await import("firebase/compat/firestore");
const S = require(R + "/saida.js");
const html = readFileSync(R + "/index.html", "utf8");
const ini = html.indexOf("function audV("), fim = html.indexOf("/* junção dos itens 8 e 20");
if (ini < 0 || fim < 0) throw new Error("não achei audV/audLog no index.html");
const AUD = /^(projects\/[^/]+\/people\/[^/]+|pessoas\/[^/]+|projects\/[^/]+\/meta\/pagamento)$/;
function anotaDe(me, nivel) {
  const f = new Function("me", "NV2", "horaSrv", "audAntes", "AUD", html.slice(ini, fim) + "\nreturn (p,a,d,t)=>AUD.test(p)?audLog(p,d,t,a||null):null;");
  return f(me, () => nivel, () => firebase.firestore.FieldValue.serverTimestamp(), () => null, AUD);
}
const env = await initializeTestEnvironment({ projectId: "demo-nc", firestore: { host: "127.0.0.1", port: 8089, rules: readFileSync(R + "/firestore.rules", "utf8") } });
let ok = 0, ruim = 0; const T = (c, m) => { if (c) { ok++; console.log("ok    | " + m) } else { ruim++; console.log("FALHA | " + m) } };
const ler = async p => { let r; await env.withSecurityRulesDisabled(async c => { const s = await c.firestore().doc(p).get(); r = s.exists ? s.data() : null }); return r };
async function seed() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), s = (p, o) => f.doc(p).set(o);
    await s("acesso/lid@x.com", { nivel: 2 }); await s("acesso/coo@x.com", { nivel: 3 }); await s("acesso/inv@x.com", { nivel: 1 }); await s("acesso/inv2@x.com", { nivel: 1 });
    await s("projects/p1", { nome: "Loja A" }); await s("projects/p1/meta/estado", { fechado: false });
    await s("pessoas/111", { nome: "Ana", cpf: "111", pix: "ana@pix", nasc: "", alerta: true });
    await s("pessoas/222", { nome: "Bia", cpf: "222", pix: "bia@pix", nasc: "", alerta: true });
    await s("projects/p1/people/111", { nome: "Ana", cpf: "111", pix: "ana@pix", nasc: "", alerta: true, ent: "", sai: "", extra: 0, pago: "", diaria: 100 });
    await s("projects/p1/ranges/r1", { area: "Loja", a: 1, b: 5, sit: "ativo", cont: "", ov: {}, qm: {}, qmu: {} });
  });
}
function cliente(uid, email, nivel, comHist = true) {
  const fs = env.authenticatedContext(uid, { email, email_verified: true }).firestore();
  const falhas = [], conf = [];
  const s = S.criar({ fs, uid: () => uid, FieldPath: firebase.firestore.FieldPath, FieldValue: firebase.firestore.FieldValue, chave: "t-" + uid + Math.random(),
    anota: comHist ? (p, a, d, t) => anotaDe({ id: uid, name: "Pessoa " + uid }, nivel)(p, a, d, t) : undefined,
    aoFalha: (p, e) => falhas.push(p + ": " + (e && e.code)), aoConflito: (p, c) => conf.push(c) });
  return { s, falhas, conf, fs };
}
const K = seg => JSON.stringify(seg);
const espera = (s, ms = 15000) => new Promise((ok, no) => { const t0 = Date.now(); const v = () => s.total() === 0 ? ok() : Date.now() - t0 > ms ? no(new Error("fila não esvaziou")) : setTimeout(v, 100); v(); });

console.log("--- pessoas do inventário pela fila conferida, com histórico na mesma transação");
await seed();
{ const L = cliente("uLid", "lid@x.com", 2);
  await L.s.enfileira("projects/p1/people/111", { [K(["ent"])]: "2026-12-17T08:00" }, { [K(["ent"])]: "" }); await espera(L.s).catch(() => {});
  const d = await ler("projects/p1/people/111");
  T(d && d.ent == "2026-12-17T08:00" && !L.falhas.length, "Líder marca entrada (gravou)");
  const h = d && d.hist ? await ler("historico/" + d.hist) : null;
  T(!!h && h.alvo == "projects/p1/people/111" && h.uid == "uLid" && h.nivel == 2 && JSON.stringify(h.campos) == '["ent"]' && h.depois.ent == "2026-12-17T08:00", "Registro do histórico criado junto (quem, nível, campo, valor novo)");
  T(!!h && h.em && typeof h.em.toDate == "function", "Hora do registro é a do servidor");
}
await seed();
{ const L = cliente("uLid", "lid@x.com", 2, false);
  await L.s.enfileira("projects/p1/people/111", { [K(["ent"])]: "2026-12-17T08:00" }, { [K(["ent"])]: "" }).catch(() => {}); await espera(L.s).catch(() => {});
  const d = await ler("projects/p1/people/111");
  T(d.ent == "" && L.falhas.length == 1, "Sem registro do histórico o banco recusa (e a pessoa é avisada)");
}
await seed();
{ const L = cliente("uLid", "lid@x.com", 2);
  await L.s.enfileira("projects/p1/people/111", { [K(["extra"])]: 90 }, { [K(["extra"])]: 0 }).catch(() => {}); await espera(L.s).catch(() => {});
  T((await ler("projects/p1/people/111")).extra == 0 && L.falhas.length == 1, "Líder não lança hora extra nem pela fila (continua bloqueado)");
}
await seed();
{ const C = cliente("uCoo", "coo@x.com", 3);
  await C.s.enfileira("projects/p1/people/111", { [K(["extra"])]: 90, [K(["diaria"])]: 120 }, { [K(["extra"])]: 0, [K(["diaria"])]: 100 }); await espera(C.s).catch(() => {});
  const d = await ler("projects/p1/people/111"), h = await ler("historico/" + d.hist);
  T(d.extra == 90 && d.diaria == 120 && h && h.campos.length == 2 && h.antes.diaria == "100" && h.depois.diaria == "120", "Coordenação lança hora extra e diária (antes e depois no histórico)");
}
await seed();
{ const L = cliente("uLid", "lid@x.com", 2);
  const novo = { nome: "Bia", cpf: "222", pix: "bia@pix", nasc: "", alerta: true, ent: "", sai: "", extra: 0, pago: "" };
  await L.s.enfileira("projects/p1/people/222", {}, {}, novo); await espera(L.s).catch(() => {});
  const d = await ler("projects/p1/people/222"), h = d && await ler("historico/" + d.hist);
  T(!!d && !!h && h.acao == "criacao" && h.campos.includes("pix") && h.depois.pix.indexOf("bia") < 0, "Líder escala pessoa do Cadastro Geral (criação com histórico, PIX mascarado)");
  await L.s.enfileira("projects/p1/people/222", {}, {}, Object.assign({}, novo, { nome: "Outra" })); await espera(L.s).catch(() => {});
  T((await ler("projects/p1/people/222")).nome == "Bia", "Escalar de novo não cobre o registro que já existe");
}
await seed();
{ const C = cliente("uCoo", "coo@x.com", 3);
  await C.s.enfileira("pessoas/111", { [K(["nome"])]: "Ana Souza" }, { [K(["nome"])]: "Ana" }); await espera(C.s).catch(() => {});
  const d = await ler("pessoas/111"); T(d.nome == "Ana Souza" && !!d.hist, "Coordenação corrige o nome no Cadastro Geral (com histórico)");
  await C.s.enfileira("pessoas/111", { [K(["pix"])]: "outro@pix" }, { [K(["pix"])]: "ana@pix" }).catch(() => {}); await espera(C.s).catch(() => {});
  T((await ler("pessoas/111")).pix == "ana@pix", "Coordenação não troca o PIX do Cadastro Geral pela fila");
}
console.log("--- dois aparelhos no mesmo campo e campos diferentes");
await seed();
{ const A = cliente("uCoo", "coo@x.com", 3), B = cliente("uLid", "lid@x.com", 2);
  await A.s.enfileira("projects/p1/people/111", { [K(["ent"])]: "2026-12-17T08:00" }, { [K(["ent"])]: "" }); await espera(A.s).catch(() => {});
  await B.s.enfileira("projects/p1/people/111", { [K(["ent"])]: "2026-12-17T09:00" }, { [K(["ent"])]: "" }); await espera(B.s).catch(() => {});
  const d = await ler("projects/p1/people/111");
  T(d.ent == "2026-12-17T08:00" && B.conf.length == 1, "Mesmo campo: fica o primeiro, o segundo é avisado do conflito");
  await B.s.enfileira("projects/p1/people/111", { [K(["sai"])]: "2026-12-17T17:00" }, { [K(["sai"])]: "" }); await espera(B.s).catch(() => {});
  const d2 = await ler("projects/p1/people/111"), h2 = await ler("historico/" + d2.hist);
  T(d2.ent == "2026-12-17T08:00" && d2.sai == "2026-12-17T17:00" && JSON.stringify(h2.campos) == '["sai"]', "Campo diferente: os dois ficam; o histórico lista só o que mudou");
}
console.log("--- endereços (sem histórico) e quem contou");
await seed();
{ const I = cliente("uInv", "inv@x.com", 1), J = cliente("uInv2", "inv2@x.com", 1);
  await I.s.enfileira("projects/p1/ranges/r1", { [K(["ov", "3"])]: "contado", [K(["qm", "3"])]: { st: "contado", em: "x", ini: "", por: "Pessoa uInv" }, [K(["qmu", "uInv", "3"])]: { st: "contado", t: "x" } }, {}); await espera(I.s).catch(() => {});
  const r = await ler("projects/p1/ranges/r1");
  T(r.ov["3"] == "contado" && r.qmu.uInv["3"].st == "contado" && !r.hist && !I.falhas.length, "Inventariante marca endereço com a própria marca de quem contou (sem histórico)");
  await J.s.enfileira("projects/p1/ranges/r1", { [K(["qmu", "uInv", "4"])]: { st: "contado", t: "y" } }, {}).catch(() => {}); await espera(J.s).catch(() => {});
  T(!(await ler("projects/p1/ranges/r1")).qmu.uInv["4"] && J.falhas.length == 1, "Outra conta não grava 'quem contou' em nome dela");
}
console.log(ok + " ok, " + ruim + " falharam");
await env.cleanup(); process.exit(ruim ? 1 : 0);
