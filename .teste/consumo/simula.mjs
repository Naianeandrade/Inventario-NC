// Item 12: mede leituras e gravações do app no Firestore de teste (emulador) com N pessoas ao mesmo tempo.
// Cada pessoa é um cliente separado do SDK oficial, com as mesmas escutas que o app abre (index.html).
// Tempo acelerado: 1 hora de inventário = SEG segundos. Conta leitura = documento entregue pelo servidor a uma escuta
// (é assim que o Firestore cobra). Uso: node simula.mjs N [SEG] [modo] [DUR]  (SEG=3600 e DUR=180: tempo real, mede 3 min e projeta 1 hora)   modo: atual (app de hoje) | novo (item 12: sinal de online em presenca, lido só na aba Equipe)
import { initializeApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator, collection, doc, onSnapshot, setDoc, updateDoc, query, where, writeBatch } from "firebase/firestore";
const N = +process.argv[2] || 10, SEG = +process.argv[3] || 3600, MODO = process.argv[4] || "atual", DUR = +process.argv[5] || SEG; // DUR: segundos que a medição roda de fato
const X = 3600 / SEG;               // fator de aceleração
const ms = m => m / X;               // converte milissegundos reais do app para o tempo acelerado
const P = "proj1";
const cont = { leit: 0, grav: 0, bytes: 0, porCol: {} };
const conta = (col, sn) => {
  if (sn.metadata.fromCache || sn.metadata.hasPendingWrites) return;
  const L = sn.docChanges ? sn.docChanges().filter(c => c.type != "removed").map(c => c.doc) : (sn.exists() ? [sn] : []);
  cont.leit += L.length; cont.porCol[col] = (cont.porCol[col] || 0) + L.length; L.forEach(d => cont.bytes += JSON.stringify(d.data()).length) };
const gravCol = {}, ouvintes = {};
const grava = async (f, col) => { cont.grav++; gravCol[col] = (gravCol[col] || 0) + 1; try { await f() } catch (e) {} };
let abertas = 0, prontas = 0;
function app(i) { const a = initializeApp({ projectId: "demo-consumo", apiKey: "x" }, "u" + i + "-" + Math.random()); const d = getFirestore(a); connectFirestoreEmulator(d, "127.0.0.1", 8089); return d }
const tam = n => "x".repeat(n);
// Base de dados de um inventário típico (números da própria operação, ajustáveis)
async function semeia(db) {
  const L = [];
  for (let i = 0; i < N + 10; i++) L.push(["team/u" + i, { nome: "Pessoa " + i, foto: tam(12000), seen: 0 }]);
  for (let i = 0; i < 200; i++) L.push(["pessoas/" + (10000 + i), { nome: "Cad " + i, pix: "p" + i, cpf: "" + i }]);
  for (let i = 0; i < 50; i++) L.push(["tarefas/t" + i, { t: tam(200) }]);
  for (let i = 0; i < 100; i++) L.push(["escala/e" + i, { t: tam(150) }]);
  for (let i = 0; i < 60; i++) L.push(["comunicados/c" + i, { t: tam(400) }]);
  for (let i = 0; i < 80; i++) L.push(["reconhecimentos/r" + i, { t: tam(200) }]);
  for (let i = 0; i < 30; i++) L.push(["projects/p" + i, { nome: "Loja " + i }]);
  L.push(["projects/" + P, { nome: "Loja teste" }]);
  for (let i = 0; i < 40; i++) { const ov = {}; for (let n = 1; n <= 38; n++) ov[n] = "pendente"; L.push([`projects/${P}/ranges/f${i}`, { de: i * 38 + 1, ate: i * 38 + 38, area: i < 28 ? "Loja" : "Estoque", ov }]) }
  for (let i = 0; i < N; i++) L.push([`projects/${P}/people/p${i}`, { nome: "Pessoa " + i, pix: "x", ent: "08:00" }]);
  for (let i = 0; i < 150; i++) L.push([`projects/${P}/posts/m${i}`, { kind: "msg", by: "u" + (i % N), txt: tam(120) }]);
  L.push([`projects/${P}/meta/estado`, { fechado: false }], [`projects/${P}/meta/tipos`, { lista: [] }], [`projects/${P}/meta/pagamento`, { dia: 100 }], [`projects/${P}/meta/progresso`, { p: [] }]);
  for (let i = 0; i < L.length; i += 400) { const b = writeBatch(db); L.slice(i, i + 400).forEach(([p, o]) => b.set(doc(db, p), o)); await b.commit() }
}
// Escutas abertas pelo app para cada pessoa (nível 1 = inventariante; 2+ = líder/coordenação/admin)
function escuta(db, i, nivel) {
  const s = (col, q) => { abertas++; ouvintes[col] = (ouvintes[col] || 0) + 1; let ok = false; onSnapshot(q, sn => { if (!ok && !sn.metadata.fromCache) { ok = true; prontas++ } conta(col, sn) }, () => { if (!ok) { ok = true; prontas++ } }) };
  s("team", collection(db, "team")); s("tarefas", collection(db, "tarefas")); s("escala", collection(db, "escala"));
  s("comunicados", collection(db, "comunicados")); s("reconhecimentos", collection(db, "reconhecimentos")); s("projects", collection(db, "projects"));
  s("ranges", collection(db, `projects/${P}/ranges`)); s("fotos", collection(db, `projects/${P}/fotos`)); s("obs", collection(db, `projects/${P}/obs`));
  for (const m of ["tipos", "estado", "progresso"]) s("meta", doc(db, `projects/${P}/meta/${m}`));
  for (const m of ["estado", "pagamento"]) s("meta", doc(db, `projects/${P}/meta/${m}`)); // a segunda parte do app abre de novo
  const pc = collection(db, `projects/${P}/posts`);
  if (nivel >= 2) { s("posts", pc); s("people", collection(db, `projects/${P}/people`)); s("pessoas", collection(db, "pessoas")) }
  else { s("posts", query(pc, where("kind", "==", "msg"))); s("posts", query(pc, where("by", "==", "u" + i))); s("posts", query(pc, where("para", "==", "u" + i))) }
  s("acesso", doc(db, "acesso/u" + i));
  if (MODO == "novo" && nivel >= 3) s("presenca", collection(db, "presenca")); // quem está com a aba Equipe aberta
}
const espera = t => new Promise(r => setTimeout(r, t));
(async () => {
  const adm = app("adm"); await semeia(adm);
  const DB = []; for (let i = 0; i < N; i++) { DB.push(app(i)) }
  const nivel = i => i < Math.max(1, Math.round(N * 0.1)) ? 3 : (i < Math.round(N * 0.3) ? 2 : 1);
  DB.forEach((db, i) => escuta(db, i, nivel(i)));
  for (let k = 0; k < 240 && prontas < abertas; k++) await espera(500); await espera(1500);
  const inicio = { ...cont, porCol: { ...cont.porCol } }; cont.leit = 0; cont.grav = 0; cont.bytes = 0; cont.porCol = {};
  // 1 hora acelerada de inventário
  const fim = Date.now() + DUR * 1000; const T = [];
  const beatMs = 45000;   // sinal de "online" (app: 45 s, igual nos dois modos)
  DB.forEach((db, i) => T.push(setInterval(() => { if (MODO == "novo") grava(() => setDoc(doc(db, "presenca/u" + i), { seen: Date.now() }), "presenca"); else grava(() => updateDoc(doc(db, "team/u" + i), { seen: Date.now() }), "team") }, ms(beatMs))));
  // situações de endereço: 1.500 endereços x 3 mudanças em 8 h = ~560 por hora, feitas pelos inventariantes
  let nEnd = 0; const porHora = 560;
  T.push(setInterval(() => { const i = nEnd++ % N, f = nEnd % 40, n = 1 + (nEnd % 38); grava(() => updateDoc(doc(DB[i], `projects/${P}/ranges/f${f}`), { ["ov." + n]: ["andamento", "contado"][nEnd % 2] }), "ranges") }, ms(3600000 / porHora)));
  // gráfico de andamento: quem tem nível 3+ grava a cada mudança (espera 4 s)
  const coord = DB.filter((_, i) => nivel(i) >= 3); let ult = 0;
  T.push(setInterval(() => { coord.forEach(db => grava(() => updateDoc(doc(db, `projects/${P}/meta/progresso`), { t: Date.now() }), "progresso")) }, ms(4000)));
  // mensagens (40 por hora) e fotos (25 por hora, ~150 KB cada no app; aqui 2 KB e o tamanho real é somado na estimativa)
  let nm = 0; T.push(setInterval(() => { const i = nm % N; grava(() => setDoc(doc(DB[i], `projects/${P}/posts/n${nm++}`), { kind: "msg", by: "u" + i, txt: tam(120) }), "posts") }, ms(3600000 / 40)));
  let nf = 0; T.push(setInterval(() => { const i = nf % N; grava(() => setDoc(doc(DB[i], `projects/${P}/fotos/f${nf++}`), { rid: "f1", n: 1, img: tam(2000) }), "fotos") }, ms(3600000 / 25)));
  while (Date.now() < fim) await espera(500);
  T.forEach(clearInterval); await espera(3000);
  const k = SEG / DUR, gh = Object.fromEntries(Object.entries(gravCol).map(([c, v]) => [c, Math.round(v * k)]));
  console.log(JSON.stringify({ N, modo: MODO, escutasPorColecao: ouvintes, gravacoesPorHora: gh, abertura: { leit: inicio.leit, porCol: inicio.porCol, bytes: inicio.bytes }, medidoSeg: DUR, hora: { leit: Math.round(cont.leit * SEG / DUR), grav: Math.round(cont.grav * SEG / DUR), bytes: Math.round(cont.bytes * SEG / DUR), porCol: Object.fromEntries(Object.entries(cont.porCol).map(([k, v]) => [k, Math.round(v * SEG / DUR)])) } }));
  process.exit(0);
})();
