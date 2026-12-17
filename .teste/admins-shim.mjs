// Item 21: shim.js de verdade no navegador + emulador (Auth e Firestore). Uso: bash .teste/admins-shim.sh
import { createRequire } from "module"; const { chromium } = createRequire(import.meta.url)("playwright");
const AUTH = "http://127.0.0.1:9099", FS = "http://127.0.0.1:8089", P = "demo-nc";
const H = { "Content-Type": "application/json", Authorization: "Bearer owner" };
async function conta(email) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, { method: "POST", headers: H, body: JSON.stringify({ email, password: "Senha1234", returnSecureToken: true }) }).then(r => r.json());
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${P}/accounts:update`, { method: "POST", headers: H, body: JSON.stringify({ localId: r.localId, emailVerified: true }) });
  return r.localId;
}
async function poe(path, fields) {
  await fetch(`${FS}/v1/projects/${P}/databases/(default)/documents/${path}`, { method: "PATCH", headers: H, body: JSON.stringify({ fields }) });
}
let ok = 0, ruim = 0; const T = (c, m) => { if (c) { ok++; console.log("ok    | " + m) } else { ruim++; console.log("FALHA | " + m) } };
await conta("chefe@x.com"); await conta("inv@x.com"); await conta("semnada@x.com");
await poe("admins/chefe@x.com", { desde: { stringValue: "2026-12-17" } });
await poe("acesso/inv@x.com", { nivel: { integerValue: "1" } });
const b = await chromium.launch();
async function abre(email) {
  const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://127.0.0.1:8779/t.html"); await p.waitForFunction(() => window.entra);
  const r = await Promise.race([p.evaluate(e => window.entra(e, "Senha1234"), email), new Promise(ok => setTimeout(() => ok("tempo"), 15000))]);
  const espera = await p.evaluate(() => { return document.body.innerText; });
  return { r, errs, espera, p, ctx };
}
let x = await abre("chefe@x.com");
T(x.r && x.r.nivel === 4 && x.r.admin === true && x.r.dono === true, "Administrador fixo (documento em admins) entra como Administrador: " + JSON.stringify(x.r));
T(!x.errs.length, "Sem erros na página (administrador)");
await x.p.reload(); await x.p.waitForTimeout(2500);
T(await x.p.evaluate(() => window.NC_NIVEL === 4 && window.NC_EH_ADMIN === true), "Abrindo de novo (já conectado) continua Administrador");
await x.ctx.close();
x = await abre("inv@x.com");
T(x.r && x.r.nivel === 1 && x.r.admin === false && x.r.dono === false, "Inventariante continua Inventariante: " + JSON.stringify(x.r));
await x.ctx.close();
x = await abre("semnada@x.com");
T(x.r === "tempo" && /Aguardando autoriza/.test(x.espera), "Pessoa sem acesso fica em \"Aguardando autorização\" (não vira administrador)");
await x.ctx.close();
// documento tirado no console: na próxima abertura deixa de ser administrador
const r = await fetch(`${FS}/v1/projects/${P}/databases/(default)/documents/admins/chefe@x.com`, { method: "DELETE", headers: H });
x = await abre("chefe@x.com");
T(x.r === "tempo" || (x.r && x.r.nivel !== 4), "Sem o documento em admins, não entra como Administrador");
await b.close();
console.log(ok + " ok, " + ruim + " falharam"); process.exit(ruim ? 1 : 0);
