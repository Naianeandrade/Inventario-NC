// Teste da cópia de segurança e da restauração no emulador (nunca no banco de verdade).
// Rodar numa pasta com @firebase/rules-unit-testing, firebase, firebase-tools@13 e firebase-admin@12:
//   npx firebase emulators:exec --only firestore --project nc-producao-falsa "node copia-teste.mjs"   (HIST=1 simula a coleção historico do PR 14)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const RAIZ = process.env.NC_RAIZ || "/home/user/inventario-nc";   // pasta do repositório
const NC = require(RAIZ + "/copia.js");
const firebase = (await import("firebase/compat/app")).default; await import("firebase/compat/firestore");
const HIST = process.env.HIST === "1"; let RULES = readFileSync(RAIZ + "/firestore.rules", "utf8");
if (HIST) RULES = RULES.replace("match /copias/{id} {", "match /historico/{h} { allow read: if adm(); }\n    match /copias/{id} {");
const ESP = HIST ? 24 : 23; console.log(HIST ? "== com a coleção historico (como fica depois do PR 14) ==" : "== regras atuais do main ==");
let ok = 0, ruim = 0; const T = (c, m) => { if (c) { ok++; console.log("ok  " + m) } else { ruim++; console.log("FALHOU  " + m) } };
const env = await initializeTestEnvironment({ projectId: "nc-producao-falsa", firestore: { host: "127.0.0.1", port: 8089, rules: RULES } });
await env.clearFirestore();
const FOTO = "data:image/jpeg;base64," + "A".repeat(50000), AUD = "data:audio/webm;base64," + "B".repeat(30000);
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore(), TS = firebase.firestore.Timestamp;
  const s = (p, o) => f.doc(p).set(o);
  await s("admins/adm-fixo@x.com", { desde: "teste" });   // item 21: administrador fixo vem de admins/{e-mail}
  await s("acesso/lider@x.com", { nome: "Líder", nivel: 2, ver: false });
  await s("acesso/vis@x.com", { nome: "Vis", nivel: 1, ver: true, lojas: ["Loja A"] });
  await s("pedidos/u9", { nome: "Novo", email: "novo@x.com", foto: FOTO, em: "2026-12-10T10:00:00Z" });
  await s("team/adm1", { nome: "Naiane", email: "adm-fixo@x.com", seen: 1765900000000, fixo: true });
  await s("team/u2", { nome: "Líder", email: "lider@x.com", seen: 1765800000000, av: "🧑" });
  await s("pessoas/52998224725", { nome: "Maria Silva", cpf: "529.982.247-25", pix: "maria@pix.com", nasc: "1990-01-02" });
  await s("tarefas/t1", { t: "Contar gôndola", resp: "u2", st: "feito" });
  await s("escala/e1", { dia: "2026-12-20", loja: "Loja A", q: ["u2"] });
  await s("comunicados/c1", { t: "Aviso", lidos: { u2: true } });
  await s("reconhecimentos/r1", { de: "adm1", para: "u2", likes: { adm1: true } });
  await s("avisos/TOKEN-SECRETO-123", { uid: "u2", email: "lider@x.com", tk: "TOKEN-SECRETO-123" });
  await s("historico/h1", { uid: "adm1", acao: "alterar", em: new TS(1765900000, 123000000), campos: ["pix"] });
  await s("projects/p1", { nome: "Loja A", criado: "2026-12-01" });
  await s("projects/p1/meta/estado", { fechado: false });
  await s("projects/p1/meta/pagamento", { val: { diaria: 120.5 } });
  await s("projects/p1/ranges/r1", { area: "Loja", a: 1, b: 50, cont: { 3: "Ana" }, qm: 1.25, $nc: "esquisito" });
  await s("projects/p1/obs/o1", { t: "Obs" });
  await s("projects/p1/people/52998224725", { nome: "Maria Silva", cpf: "529.982.247-25", pix: "maria@pix.com", ent: "08:00", sai: "17:00", extra: 1.5, pago: "sim", retEm: new TS(1765901000, 0) });
  await s("projects/p1/issues/i1", { t: "Falta" });
  await s("projects/p1/fotos/f1", { rid: "r1", n: 3, img: FOTO, by: "u2" });
  await s("projects/p1/posts/m1", { kind: "msg", by: "u2", text: "Oi", aud: AUD, fts: [FOTO], rx: { adm1: "👍" } });
  await s("projects/p1/posts/fb1", { kind: "fb", by: "u2", para: "adm1", text: "Privado" });
  await s("projects/p2", { nome: "Loja B" });
  await s("projects/p2/meta/estado", { fechado: true });
  await s("projects/p2/people/x", { nome: "Fechado", pago: "sim" });
});
const ADM = { email: "adm-fixo@x.com", email_verified: true };
const adm = env.authenticatedContext("adm1", ADM).firestore();
const lider = env.authenticatedContext("u2", { email: "lider@x.com", email_verified: true }).firestore();
const ler = f => p => f.collection(p).get().then(sn => sn.docs.map(d => ({ id: d.id, data: d.data() })));

// 1. coleta com as regras valendo (como no app)
const obj = await NC.coletar(ler(adm));
T(obj.docs === ESP, "Administrador lê tudo com as regras: " + obj.docs + " itens (esperado " + ESP + ", sem avisos)");
T(HIST ? obj.faltou.length === 0 : obj.faltou.join() === "historico", "Partes que faltaram: " + (obj.faltou.join(", ") || "nenhuma"));
T(!obj.dados.avisos && !JSON.stringify(obj).includes("TOKEN-SECRETO"), "Endereços de aviso (tokens) ficam fora");
T(obj.dados["projects/p1/posts"].m1.aud === AUD && obj.dados["projects/p1/fotos"].f1.img === FOTO, "Fotos e áudios entram completos");
if (HIST) T(obj.dados["historico"].h1.em.$nc === "ts" && obj.dados["historico"].h1.em.n === 123000000, "Hora do histórico guardada com precisão");
T(obj.dados["projects/p2/people"].x.pago === "sim", "Inventário finalizado entra");
// Líder não consegue coletar
let negou = false; try { await NC.coletar(ler(lider)) } catch (e) { negou = e.code === "permission-denied" } T(negou, "Líder não consegue juntar a cópia (banco nega)");

// 2. tranca
const SENHA = "senha-de-teste-123";
const blob = await NC.cifrar(obj, SENHA), u8 = new Uint8Array(await blob.arrayBuffer());
writeFileSync("/tmp/nc-copia/teste.nccopia", u8);
const tx = Buffer.from(u8).toString("latin1");
T(!/maria|52998224725|529\.982|pix\.com|Naiane|Loja A|naianeandrade/i.test(tx), "Arquivo não mostra nome, CPF, PIX nem e-mail");
T(u8.length < JSON.stringify(obj).length, "Arquivo compactado: " + u8.length + " bytes (sem compactar " + JSON.stringify(obj).length + ")");
let e1 = ""; try { await NC.decifrar(u8, "senha-errada-000") } catch (e) { e1 = e.message } T(/Senha errada/.test(e1), "Senha errada não abre");
const mex = u8.slice(); mex[mex.length - 5] ^= 1; let e2 = ""; try { await NC.decifrar(mex, SENHA) } catch (e) { e2 = e.message } T(/Senha errada|danificado/.test(e2), "Arquivo mexido não abre");
const cab = u8.slice(); const i = Buffer.from(cab).indexOf('"docs":' + ESP); cab[i + 7] = 57; let e3 = ""; try { await NC.decifrar(cab, SENHA) } catch (e) { e3 = e.message } T(/Senha errada|danificado/.test(e3), "Cabeçalho mexido não abre");
let e4 = ""; try { await NC.cifrar(obj, "curta") } catch (e) { e4 = e.message } T(/10 caracteres/.test(e4), "Senha curta é recusada");
const volta = await NC.decifrar(u8, SENHA); T(JSON.stringify(volta) === JSON.stringify(obj), "Abre igual ao original com a senha certa");

// 3. registro de quem fez
const { serverTimestamp } = firebase.firestore.FieldValue;
const reg = (f, o) => f.collection("copias").add(Object.assign({ uid: "adm1", email: "adm-fixo@x.com", nome: "Naiane", em: serverTimestamp(), docs: 25, bytes: 1000, app: "", sha: "a".repeat(64) }, o));
T(await assertSucceeds(reg(adm, {})).then(() => true, () => false), "Administrador registra a cópia");
T(await assertFails(reg(lider, { uid: "u2", email: "lider@x.com" })).then(() => true, () => false), "Líder não registra");
T(await assertFails(reg(adm, { uid: "outro" })).then(() => true, () => false), "Não dá para registrar em nome de outra pessoa (uid)");
T(await assertFails(reg(adm, { email: "carla@x.com" })).then(() => true, () => false), "Não dá para registrar com outro e-mail");
T(await assertFails(reg(adm, { em: new firebase.firestore.Timestamp(1700000000, 0) })).then(() => true, () => false), "Não dá para inventar a hora");
T(await assertFails(reg(adm, { sha: "nao-e-codigo" })).then(() => true, () => false), "Código de conferência inválido é recusado");
T(await assertFails(reg(adm, { senha: "x" })).then(() => true, () => false), "Não aceita campos extras");
const ids = (await adm.collection("copias").get()).docs.map(d => d.id);
T(await assertFails(adm.doc("copias/" + ids[0]).update({ nome: "x" })).then(() => true, () => false), "Administrador não altera o registro");
T(await assertFails(adm.doc("copias/" + ids[0]).delete()).then(() => true, () => false), "Administrador não apaga o registro");
T(await assertFails(lider.collection("copias").get()).then(() => true, () => false), "Líder não lê os registros");
T(await assertSucceeds(adm.collection("copias").get()).then(() => true, () => false), "Administrador lê os registros");

// 4. restauração num banco separado
const roda = (extra, envx) => execFileSync("node", [RAIZ + "/.ferramentas/restaurar.mjs", "/tmp/nc-copia/teste.nccopia", ...extra], { env: Object.assign({}, process.env, { NC_SENHA: SENHA, NODE_PATH: "/tmp/nc-regras/node_modules" }, envx || {}), encoding: "utf8" });
const sha = await NC.codigo(u8); T(/^[0-9a-f]{64}$/.test(sha), "Código de conferência calculado: " + sha.slice(0, 12));
T(obj.leituras >= obj.docs && obj.inicio <= obj.criadoEm, "Cópia informa leituras gastas (" + obj.leituras + ") e hora de início e fim");
const conf = roda(["--conferir"]); T(conf.includes(sha), "Roteiro mostra o mesmo código de conferência do registro"); T(new RegExp(ESP + " itens").test(conf), "Conferir mostra o conteúdo sem gravar");
const r1 = roda(["--emulador", "127.0.0.1:8089", "--projeto", "nc-restauracao-teste"]); T(new RegExp("Criados: " + ESP + " ").test(r1), "Restaura " + ESP + " itens no banco de teste: " + r1.trim().split("\n").pop());
const r2 = roda(["--emulador", "127.0.0.1:8089", "--projeto", "nc-restauracao-teste"]); T(new RegExp("Criados: 0 .*existiam .*: " + ESP).test(r2), "Rodar de novo não duplica nem muda nada");
let semChave = ""; try { roda(["--producao", "--projeto", "inventario-nc-46116"], { GOOGLE_APPLICATION_CREDENTIALS: "" }) } catch (e) { semChave = e.stdout } T(/Falta a chave/.test(semChave), "Produção sem chave de serviço não roda");
let semConf = ""; try { roda(["--producao", "--projeto", "inventario-nc-46116"], { GOOGLE_APPLICATION_CREDENTIALS: "/nao/existe.json", NC_CONFIRMA: "errado" }) } catch (e) { semConf = e.stdout } T(/Cancelado/.test(semConf), "Produção sem confirmar o nome do projeto é cancelada");

// compara tudo (lido sem regras)
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8089";
const admin = require("firebase-admin");
const A = admin.initializeApp({ projectId: "nc-producao-falsa" }, "a"), B = admin.initializeApp({ projectId: "nc-restauracao-teste" }, "b");
const lerA = a => p => a.firestore().collection(p).get().then(sn => sn.docs.map(d => ({ id: d.id, data: d.data() })));
const orig = await NC.coletar(lerA(A)), rest = await NC.coletar(lerA(B));
delete orig.dados.copias; delete rest.dados.copias; if (!HIST) delete orig.dados.historico;
const ord = o => JSON.stringify(o, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, k2) => (r[k2] = v[k2], r), {}) : v);
T(ord(orig.dados) === ord(rest.dados), "Banco restaurado igual ao original, campo por campo (inclusive horas, fotos e áudios)");
const av = await B.firestore().collection("avisos").get(); T(av.empty, "Banco restaurado sem tokens de aviso");
// produção falsa intacta
const pp = await A.firestore().doc("projects/p1/people/52998224725").get(); T(pp.data().pago === "sim" && pp.data().pix === "maria@pix.com", "Banco de origem não foi mexido");
console.log(`\n${ok} ok, ${ruim} falharam`);
await env.cleanup(); process.exit(ruim ? 1 : 0);
