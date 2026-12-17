// Teste de carga leve (dez/2026): igual ao carga.mjs, mas cada aparelho é um processo Node (aparelho.cjs) em vez de
// um navegador, para caber 50 aparelhos numa máquina de teste pequena. Mesmas regras reais, mesma fila (saida.js).
// Uso: node carga-leve.mjs N [segundos]
import { fork } from "child_process"; import { mkdirSync, rmSync } from "fs";
const N = +process.argv[2] || 10, DUR = (+process.argv[3] || 60) * 1000;
const AUTH = "http://127.0.0.1:9099", FS = "http://127.0.0.1:8089", P = "demo-nc", H = { "Content-Type": "application/json", Authorization: "Bearer owner" };
const DIR = "/tmp/nc-carga/aparelhos"; rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true });
const SAIDA = process.env.NC_SAIDA || new URL("./www/saida.js", import.meta.url).pathname;
const dorme = ms => new Promise(r => setTimeout(r, ms)), sorte = (a, b) => a + Math.random() * (b - a);
const val = v => typeof v == "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v == "boolean" ? { booleanValue: v } : v && typeof v == "object" ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } } : { stringValue: String(v) };
const des = v => !v ? undefined : "stringValue" in v ? v.stringValue : "integerValue" in v ? +v.integerValue : "doubleValue" in v ? v.doubleValue : "booleanValue" in v ? v.booleanValue : "mapValue" in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, des(x)])) : "timestampValue" in v ? v.timestampValue : "nullValue" in v ? null : v;
async function poe(path, o, n = 0) { const r = await fetch(`${FS}/v1/projects/${P}/databases/(default)/documents/${path}`, { method: "PATCH", headers: H, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, x]) => [k, val(x)])) }) }); if (r.status == 409 && n < 5) { await dorme(500); return poe(path, o, n + 1); } if (!r.ok) throw new Error(path + " " + r.status); }
async function lista(col) { let out = [], tk = ""; do { const r = await fetch(`${FS}/v1/projects/${P}/databases/(default)/documents/${col}?pageSize=300${tk ? "&pageToken=" + tk : ""}`, { headers: H }).then(r => r.json()); (r.documents || []).forEach(d => out.push({ id: d.name.split("/").pop(), ...des({ mapValue: { fields: d.fields || {} } }) })); tk = r.nextPageToken || ""; } while (tk); return out; }
async function conta(email) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, { method: "POST", headers: H, body: JSON.stringify({ email, password: "Senha1234", returnSecureToken: true }) }).then(r => r.json());
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${P}/accounts:update`, { method: "POST", headers: H, body: JSON.stringify({ localId: r.localId, emailVerified: true }) }); return r.localId;
}
await fetch(`${FS}/emulator/v1/projects/${P}/databases/(default)/documents`, { method: "DELETE" });
await fetch(`${AUTH}/emulator/v1/projects/${P}/accounts`, { method: "DELETE" });
// ---- preparação: N pessoas (1 em cada 5 é Líder), 1 Coordenação observando, 1 faixa de 20 endereços por pessoa
const T = Array.from({ length: N }, (_, i) => ({ i, email: `p${i}@x.com`, nv: i % 5 == 0 ? 2 : 1, rid: "f" + i, a: 1000 + i * 100 }));
await poe("admins/adm-fixo@x.com", { desde: "teste" });
await poe("projects/p1", { nome: "Loja Teste", data: "2026-12-17", ts: 1 }); await poe("projects/p1/meta/estado", { fechado: false });
await poe("projects/p1/ranges/comum", { area: "Loja", a: 1, b: 50, desc: "Faixa disputada", tipo: "Setor", sit: "ativo", cont: "pendente", ov: {} });
for (const t of T) {
  t.uid = await conta(t.email);
  await poe("acesso/" + t.email, { nivel: t.nv });
  await poe("projects/p1/ranges/" + t.rid, { area: t.i % 2 ? "Estoque" : "Loja", a: t.a, b: t.a + 19, desc: "Faixa " + t.i, tipo: "Setor", sit: "ativo", cont: "pendente", ov: {} });
  await poe("tarefas/t" + t.i, { titulo: "Conferir " + t.i, resp: t.uid, st: "aberta", by: "x" });
  await poe("projects/p1/people/c" + t.i, { nome: "Pessoa " + t.i, cpf: "c" + t.i, ent: "", sai: "", extra: 0, pago: "", ret: false });
}
const obsUid = await conta("adm-fixo@x.com");
// ---- papéis de rede: 1/3 com internet instável, 1/10 fica sem internet e fecha o app com alterações na fila
T.forEach(t => { t.inst = t.i % 3 == 1; t.fecha = t.i % 10 == 3; });
// o emulador é local: sem proxy de internet no meio (gRPC)
const SEMPROXY = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/_proxy$/i.test(k))); SEMPROXY.NO_PROXY = SEMPROXY.no_proxy = "127.0.0.1,localhost";
function abre(t) { return new Promise((ok, ruim) => {
  const p = fork(new URL("./aparelho.cjs", import.meta.url).pathname, [t.email, String(t.nv), "P" + t.i, DIR + "/" + t.email + ".json", SAIDA], { stdio: ["ignore", "ignore", "pipe", "ipc"], env: SEMPROXY });
  let n = 0; const esp = {}; p.stderr.on("data", d => (t.err = t.err || []).push(String(d).slice(0, 200)));
  p.on("message", m => { if ("pronto" in m) { m.pronto ? ok(D) : ruim(new Error(m.erro)); return; } const f = esp[m.id]; if (f) { delete esp[m.id]; m.erro ? f[1](new Error(m.erro)) : f[0](m.r); } });
  const D = { proc: p, fechado: false, ev: (c, ...a) => D.fechado ? Promise.reject(new Error("aparelho fechado")) : new Promise((o, r) => { const id = ++n; esp[id] = [o, r]; p.send({ id, c, a }); }), close: async () => { D.fechado = true; p.kill("SIGKILL"); }, isClosed: () => D.fechado };
}); }
const ini = Date.now();
const obs = await abre({ email: "adm-fixo@x.com", nv: 4, i: "obs" });
for (let k = 0; k < T.length; k += 10) await Promise.all(T.slice(k, k + 10).map(async t => { t.p = await abre(t); }));
const abrir = Date.now() - ini;
// ---- trabalho: cada pessoa marca os 20 endereços (em contagem e depois contado), bate o ponto de presença,
// marca a tarefa e disputa endereços da faixa comum; o Líder lança entradas de presença com histórico.
const fim = Date.now() + DUR;
async function rede(t) {
  if (t.inst) while (Date.now() < fim - 8000) { await dorme(sorte(3000, 9000)); try { await t.p.ev("desliga"); t.off = (t.off || 0) + 1; await dorme(sorte(2000, 7000)); await t.p.ev("liga"); } catch (e) { /* app fechado neste momento */ } }
}
async function trabalho(t) {
  const passo = DUR * 0.7 / 40;
  for (let k = 0; k < 20; k++) {
    const n = t.a + k;
    if (t.fecha && k == 10) {   // sem internet: marca 5, fecha o app com a fila guardada no aparelho e abre de novo com internet
      await t.p.ev("desliga");
      for (let j = 0; j < 5; j++) { await t.p.ev("marca", t.rid, t.a + k + j, "contado"); await dorme(200); }
      t.filaAoFechar = (await t.p.ev("estado")).fila; t.gravAoFechar = await t.p.ev("pendente"); t.log = (t.log || []).concat((await t.p.ev("estado")).LOG);
      await t.p.close(); await dorme(4000); t.p = await abre(t); k += 4; continue;
    }
    await t.p.ev("marca", t.rid, n, "contagem"); await dorme(sorte(passo * 0.5, passo * 1.5));
    await t.p.ev("marca", t.rid, n, "contado"); await dorme(sorte(passo * 0.5, passo * 1.5));
    if (k % 5 == 0) await t.p.ev("pulso");
    if (k == 7) await t.p.ev("tarefa", "t" + t.i);
    if (k == 16) { const n2 = 1 + (Math.floor(t.i / 2) % 25); await t.p.ev("marca", "comum", n2, t.i % 2 ? "contado" : "contagem"); }
    if (t.nv == 2 && k % 4 == 1) { const alvo = "c" + ((t.i + k) % N); await t.p.ev("entrada", alvo, "08:" + String(k).padStart(2, "0") + " por " + t.i); (t.ent = t.ent || []).push(alvo); }
  }
}
await Promise.all(T.map(t => Promise.all([trabalho(t), rede(t)])));
// ---- espera as filas esvaziarem (até 90 s)
let filas = -1; const lim = Date.now() + 240000;
do { await dorme(1500); filas = (await Promise.all(T.map(async t => (await t.p.ev("estado")).fila))).reduce((a, x) => a + Math.max(0, x), 0); } while (filas > 0 && Date.now() < lim);
await dorme(2500);
// ---- conferência no servidor
const ranges = Object.fromEntries((await lista("projects/p1/ranges")).map(d => [d.id, d]));
const people = Object.fromEntries((await lista("projects/p1/people")).map(d => [d.id, d]));
const hist = Object.fromEntries((await lista("historico")).map(d => [d.id, d]));
const tarefas = Object.fromEntries((await lista("tarefas")).map(d => [d.id, d]));
const pres = Object.fromEntries((await lista("presenca")).map(d => [d.id, d]));
let perdidos = 0, qmuErr = 0, outraConta = 0;
for (const t of T) {
  const r = ranges[t.rid] || {};
  for (let k = 0; k < 20; k++) { const n = String(t.a + k); if ((r.ov || {})[n] != "contado") { perdidos++; (globalThis.DET = globalThis.DET || []).push({ i: t.i, n, ov: (r.ov || {})[n], qmu: ((r.qmu || {})[t.uid] || {})[n], inst: t.inst, fecha: t.fecha }); } if (((r.qmu || {})[t.uid] || {})[n]?.st != "contado") qmuErr++; }
  Object.keys(r.qmu || {}).forEach(u => { if (u != t.uid) outraConta++; });
}
// faixa comum: cada número tem 1 valor final; quem perdeu a disputa foi avisado (conflito) — nada some em silêncio
const EST = await Promise.all(T.map(t => t.p.ev("estado"))); T.forEach((t, j) => t.est = EST[j]); const conf = EST.flatMap(e => e.CONF);
// cada valor que não ficou: ou o aparelho foi avisado (conflito), ou quem ficou já via esse valor ao mudar (mudança consciente)
const LOGS = []; for (const t of T) { const L = (t.log || []).concat(t.est.LOG); t.logAll = L; L.forEach(m => { if (m.rid == "comum") LOGS.push({ ...m, i: t.i }); }); }
let silencio = 0; const disp = [];
for (const m of LOGS) { const fin = (ranges.comum.ov || {})[m.n]; if (m.st == fin) continue;
  const avisado = conf.some(c => c.p.endsWith("/comum") && c.k == JSON.stringify(["ov", m.n]) && c.meu == m.st);
  const consciente = LOGS.some(w => w.n == m.n && w.st == fin && w.b == m.st);
  if (!avisado && !consciente) { silencio++; disp.push({ n: m.n, st: m.st, fin }); } }
// entradas do Líder: valor final de alguém que gravou e histórico apontando para registro do mesmo alvo, feito por conta conferida
let semHist = 0, histErr = 0, entradas = 0;
Object.values(people).forEach(p => { if (!p.ent) return; entradas++; const h = hist[p.hist]; if (!h) semHist++; else if (h.alvo != "projects/p1/people/" + p.id || !T.some(t => t.uid == h.uid && t.nv == 2)) histErr++; });
const tarefasOk = T.filter(t => tarefas["t" + t.i]?.st == "feito").length, presOk = T.filter(t => pres[t.uid]).length;
// tempo real: quanto demorou para a Coordenação ver cada marcação feita com internet
const oE = await obs.ev("estado"), visto = oE.VISTO; const lat = [], latE = [];
for (const t of T) { const L = t.logAll; L.forEach(m => { const v = visto[m.rid + "/" + m.n + "/" + m.st]; if (m.on && v) { lat.push(Math.max(0, v - m.t)); if (!t.inst && !t.fecha) latE.push(Math.max(0, v - m.t)); } }); }
lat.sort((a, b) => a - b); latE.sort((a, b) => a - b); const pcL = (A, q) => A.length ? A[Math.min(A.length - 1, Math.floor(q * A.length))] : null, pc = q => pcL(lat, q);
const presVis = Object.keys(oE.PRES).length;
const falhas = T.flatMap(t => t.est.FALHAS).concat(oE.FALHAS);
// Aviso só do Node (gRPC com limite de 4 MB por mensagem do emulador): o SDK tenta de novo sozinho; no navegador não existe.
const NODE = /RESOURCE_EXHAUSTED: Received message larger than max|Using maximum backoff delay/;
const avisosNode = T.flatMap(t => (t.err || []).filter(x => NODE.test(x))).length;
const erros = T.flatMap(t => (t.err || []).filter(x => !NODE.test(x) && !/Warning|warn|deprecat/i.test(x)));
const res = { N, segundos: DUR / 1000, abrir_ms: abrir, quedas_internet: T.reduce((a, t) => a + (t.off || 0), 0), fecharam_com_fila: T.filter(t => t.fecha).map(t => t.filaAoFechar),
  marcacoes_perdidas: perdidos, quem_marcou_errado: qmuErr, conta_alheia_na_faixa: outraConta, disputas_sem_aviso: silencio, avisos_de_conflito: conf.length,
  entradas_lider: entradas, entradas_sem_historico: semHist, historico_errado: histErr, tarefas_ok: tarefasOk + "/" + N, tarefas_faltando: T.filter(t => tarefas["t" + t.i]?.st != "feito").map(t => ({ i: t.i, inst: t.inst, fecha: t.fecha, aoFechar: t.gravAoFechar })), presenca_ok: presOk + "/" + N, presenca_vista_pela_coordenacao: presVis,
  fila_restante: filas, tempo_real_ms: { p50: pc(0.5), p95: pc(0.95), max: lat[lat.length - 1] ?? null, amostras: lat.length }, tempo_real_internet_boa_ms: { p50: pcL(latE, 0.5), p95: pcL(latE, 0.95), max: latE[latE.length - 1] ?? null }, recusas_do_servidor: falhas, avisos_so_do_node: avisosNode, perdidos_detalhe: globalThis.DET || [], disputas_detalhe: disp, conflitos_detalhe: conf.filter(c => !c.p.endsWith("/comum")).slice(0, 20), erros_de_pagina: erros };
console.log(JSON.stringify(res));
const ok = !perdidos && !qmuErr && !outraConta && !silencio && !semHist && !histErr && tarefasOk == N && presOk == N && !filas && !falhas.length && !erros.length;
console.log((ok ? "ok    " : "FALHA ") + `| ${N} aparelhos: ${perdidos} marcações perdidas, ${semHist + histErr} problemas de histórico, fila ${filas}, recusas ${falhas.length}, tempo real p95 ${pc(0.95)} ms`);
T.forEach(t => t.p.close()); obs.close(); process.exit(ok ? 0 : 1);
