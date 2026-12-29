// Restaura uma "cópia de tudo" (.nccopia) da NC Inventário.
// Uso (Node 20 ou mais novo, com "npm i firebase-admin@12" nesta pasta):
//   node restaurar.mjs arquivo.nccopia --conferir
//       Só abre o arquivo e mostra quantos itens tem cada parte. Não grava nada.
//   node restaurar.mjs arquivo.nccopia --emulador 127.0.0.1:8080 --projeto nc-teste
//       Grava num banco de teste no computador (emulador do Firebase). Não toca no app de verdade.
//   node restaurar.mjs arquivo.nccopia --producao --projeto inventario-nc-46116
//       Grava no banco de verdade. Precisa da chave de serviço do Firebase (GOOGLE_APPLICATION_CREDENTIALS)
//       e de digitar o nome do projeto para confirmar. Por padrão só CRIA o que está faltando:
//       nunca apaga e nunca muda um documento que já existe. Com --sobrescrever, troca pelo conteúdo da cópia.
// A senha é pedida na tela (ou na variável NC_SENHA, para testes automáticos).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createInterface } from "node:readline/promises";
const require = createRequire(import.meta.url);
const NC = require("../copia.js");

const arg = process.argv.slice(2), tem = f => arg.includes(f), val = f => { const i = arg.indexOf(f); return i >= 0 ? arg[i + 1] : undefined; };
const arq = arg[0];
if (!arq || arq.startsWith("--")) { console.log("Uso: node restaurar.mjs arquivo.nccopia --conferir | --emulador host:porta --projeto id | --producao --projeto id [--sobrescrever]"); process.exit(1); }

async function pergunta(t, oculto) {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (oculto) rl._writeToOutput = s => { if (s.startsWith(t)) process.stdout.write(t); };
  const r = await rl.question(t); rl.close(); if (oculto) process.stdout.write("\n"); return r;
}

const bruto = readFileSync(arq);
console.log("Código de conferência do arquivo: " + await NC.codigo(bruto) + "  (compare com o do registro no app: Equipe > Cópia de segurança)");
const senha = process.env.NC_SENHA || await pergunta("Senha da cópia: ", true);
const copia = await NC.decifrar(bruto, senha);
const partes = Object.keys(copia.dados).sort();
console.log(`Cópia de ${copia.criadoEm} · ${copia.docs} itens em ${partes.length} partes`);
if (copia.faltou && copia.faltou.length) console.log("Partes que não vieram na cópia (sem permissão na hora): " + copia.faltou.join(", "));
for (const p of partes) console.log(`  ${p}: ${Object.keys(copia.dados[p]).length}`);
if (tem("--conferir")) process.exit(0);

const projeto = val("--projeto");
if (!projeto) { console.log("Diga o projeto de destino com --projeto."); process.exit(1); }
if (tem("--emulador")) process.env.FIRESTORE_EMULATOR_HOST = val("--emulador");
else if (tem("--producao")) {
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) { console.log("Falta a chave de serviço (GOOGLE_APPLICATION_CREDENTIALS)."); process.exit(1); }
  const ok = process.env.NC_CONFIRMA || await pergunta(`Isto grava no banco de VERDADE (${projeto}). Digite o nome do projeto para continuar: `);
  if (ok !== projeto) { console.log("Cancelado."); process.exit(1); }
} else { console.log("Escolha --conferir, --emulador ou --producao."); process.exit(1); }

const admin = require("firebase-admin");
admin.initializeApp({ projectId: projeto });
const db = admin.firestore();
const conv = {
  ts: (s, n) => new admin.firestore.Timestamp(s, n),
  geo: (la, lo) => new admin.firestore.GeoPoint(la, lo),
  bytes: b => Buffer.from(b, "base64"),
  ref: p => db.doc(p)
};
const sobrescreve = tem("--sobrescrever");
let criados = 0, trocados = 0, pulados = 0;
// Inventários primeiro (as partes de dentro dependem deles nas regras), o resto na ordem.
const ordem = partes.sort((a, b) => (a === "projects" ? -1 : b === "projects" ? 1 : a < b ? -1 : 1));
for (const p of ordem) {
  const ids = Object.keys(copia.dados[p]);
  for (let i = 0; i < ids.length; i += 200) {
    const fatia = ids.slice(i, i + 200), refs = fatia.map(id => db.collection(p).doc(id));
    const ja = await db.getAll(...refs);
    const lote = db.batch(); let n = 0;
    ja.forEach((snap, j) => {
      const dado = NC.deTexto(copia.dados[p][fatia[j]], conv);
      if (!snap.exists) { lote.create(refs[j], dado); criados++; n++; }
      else if (sobrescreve) { lote.set(refs[j], dado); trocados++; n++; }
      else pulados++;
    });
    if (n) await lote.commit();
  }
}
console.log(`Pronto. Criados: ${criados} · Trocados: ${trocados} · Já existiam (deixados como estavam): ${pulados}`);
process.exit(0);
