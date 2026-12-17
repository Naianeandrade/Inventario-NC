// Teste de carga leve (dez/2026): um aparelho = um processo Node com login próprio, a fila conferida (saida.js)
// e as regras reais, no emulador local. A fila fica num arquivo (como o localStorage do celular): sobrevive ao "app fechado".
const fsN = require("fs");
const [EMAIL, NIVEL, NOME, ARQ, SAIDA] = process.argv.slice(2);
const mem = (() => { try { return JSON.parse(fsN.readFileSync(ARQ, "utf8")); } catch (e) { return {}; } })();
globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); fsN.writeFileSync(ARQ, JSON.stringify(mem)); }, removeItem: k => { delete mem[k]; fsN.writeFileSync(ARQ, JSON.stringify(mem)); } };
const OUV = []; globalThis.addEventListener = (ev, f) => { if (ev == "online") OUV.push(f); };
Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true, writable: true });
const firebase = require("firebase/compat/app"); require("firebase/compat/auth"); require("firebase/compat/firestore");
globalThis.firebase = firebase;
const API = require(SAIDA);
firebase.initializeApp({ projectId: "demo-nc", apiKey: "fake-key" });
const au = firebase.auth(); au.useEmulator("http://127.0.0.1:9099", { disableWarnings: true });
const fs = firebase.firestore(); fs.useEmulator("127.0.0.1", 8089);
const CONF = [], FALHAS = [], VISTO = {}, PRES = {}, LOG = []; let R = {}, DB = null;
globalThis.NC_AO_CONFLITO = (p, L) => L.forEach(c => CONF.push({ p, k: c.k, servidor: c.servidor, meu: c.meu }));
const curto = v => v === undefined || v === null ? "" : typeof v == "object" ? JSON.stringify(v).slice(0, 120) : String(v).slice(0, 120);
globalThis.NC_ANOTA = (p, a, d, t) => { if (!/^projects\/[^/]+\/people\/[^/]+$|^pessoas\/[^/]+$|^projects\/[^/]+\/meta\/pagamento$/.test(p)) return null;
  const ks = [...new Set(Object.keys(d || {}).concat(t != "upd" && a ? Object.keys(a) : []))].filter(k => k != "id" && k != "hist").slice(0, 39), an = {}, de = {};
  ks.forEach(k => { an[k] = curto(a ? a[k] : ""); de[k] = curto(d[k]); }); const m = /^projects\/([^/]+)\//.exec(p);
  return { uid: au.currentUser.uid, nome: NOME.slice(0, 120), nivel: +NIVEL, em: firebase.firestore.FieldValue.serverTimestamp(), acao: t == "set" && !a ? "criacao" : "alteracao", alvo: p, inv: m ? m[1] : "", ref: "", campos: ks, antes: an, depois: de }; };
const pega = (o, a) => a.reduce((v, k) => v && typeof v == "object" ? v[k] : undefined, o);
async function pronto() {
  await au.signInWithEmailAndPassword(EMAIL, "Senha1234");
  DB = API.banco(fs, firebase, { uid: () => au.currentUser && au.currentUser.uid, falha: e => FALHAS.push((e && e.code) || String(e)) });
  await new Promise(ok => {
    DB.collection("projects/p1/ranges").onSnapshot(sn => { const agora = Date.now(), o = {}; sn.docs.forEach(d => { const x = d.data(); o[d.id] = x; Object.keys(x.ov || {}).forEach(n => { const k = d.id + "/" + n + "/" + x.ov[n]; if (!VISTO[k]) VISTO[k] = agora; }); }); R = o; ok(); }, e => FALHAS.push("escuta ranges " + e.code));
  });
  if (+NIVEL >= 2) DB.collection("projects/p1/people").onSnapshot(() => {}, e => FALHAS.push("escuta people " + e.code));
  fs.collection("presenca").onSnapshot(sn => { const agora = Date.now(); sn.docs.forEach(d => { const s = d.data().seen; if (!PRES[d.id + "/" + s]) PRES[d.id + "/" + s] = agora; }); }, e => FALHAS.push("escuta presenca " + e.code));
}
const CMD = {
  marca: ([rid, n, st]) => { const x = R[rid] || {}, u = au.currentUser.uid, t = new Date().toISOString(); n = String(n);
    const q = st == "contado" ? { st, em: t, ini: "", por: NOME } : { st, em: "", ini: t, por: NOME };
    LOG.push({ rid, n, st, t: Date.now(), on: navigator.onLine, b: pega(x, ["ov", n]) ?? null });
    DB.doc("projects/p1/ranges/" + rid).update({ ov: { [n]: st }, qm: { [n]: q }, qmu: { [u]: { [n]: { st, t } } } }, { base: { ov: { [n]: pega(x, ["ov", n]) }, qm: { [n]: pega(x, ["qm", n]) }, qmu: { [u]: { [n]: pega(x, ["qmu", u, n]) } } } }); },
  entrada: ([cpf, h]) => { DB.doc("projects/p1/people/" + cpf).update({ ent: h }); },
  pulso: () => { fs.doc("presenca/" + au.currentUser.uid).set({ seen: Date.now() }).catch(e => FALHAS.push("presenca " + e.code)); },
  tarefa: ([id]) => { DB.doc("tarefas/" + id).update({ st: "feito", feitoEm: new Date().toISOString() }); },
  desliga: async () => { navigator.onLine = false; await fs.disableNetwork(); },
  liga: async () => { await fs.enableNetwork(); navigator.onLine = true; OUV.forEach(f => { try { f(); } catch (e) {} }); },
  estado: () => ({ fila: DB ? DB.fila.total() : -1, CONF, FALHAS, LOG, VISTO, PRES, uid: au.currentUser && au.currentUser.uid }),
  pendente: () => Promise.race([fs.waitForPendingWrites().then(() => "nada pendente"), new Promise(r => setTimeout(() => r("gravação ainda pendente"), 300))])
};
process.on("message", async m => { try { const r = await CMD[m.c](m.a || []); process.send({ id: m.id, r }); } catch (e) { process.send({ id: m.id, erro: String(e && e.message || e) }); } });
process.on("unhandledRejection", e => FALHAS.push("erro " + (e && e.code || e)));
pronto().then(() => process.send({ pronto: true }), e => process.send({ pronto: false, erro: String(e) }));
