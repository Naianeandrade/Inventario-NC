// Escala -> Inventariantes: testa no app com banco falso (bash .teste/montar.sh antes). Uso: node .teste/escala-inv-tela.mjs [porta]
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PORT = process.argv[2] || 8766; let ok = 0, falha = 0;
const t = (nome, cond, extra) => { if (cond) { ok++; console.log('ok   ' + nome) } else { falha++; console.log('FALHA ' + nome + (extra ? ' :: ' + extra : '')) } };
const b = await chromium.launch();
async function abre(W, H, q = '', semExemplo = false) {
  const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() == 'error') errs.push(m.text()) });
  await p.goto(`http://localhost:${PORT}/index.html${q}`); await p.waitForTimeout(1500);
  if (semExemplo) return { p, errs };
  await p.getByText('Carregar exemplo').first().click(); await p.waitForTimeout(600); await p.evaluate(() => SEED()); await p.waitForTimeout(700);
  await p.evaluate(() => {
    const ST = NC_ST, pid = [...ST.keys()].find(k => /^projects\/[^/]+$/.test(k)).split('/')[1]; window.PID = pid;
    ST.set('pessoas/99988877766', { nome: 'Luan Moura', cpf: '99988877766', pix: 'luan2@pix', nasc: '1990-01-01', alerta: false, sinais: [], sinal: '' });
    ST.set('pessoas/55544433322', { nome: 'Rita Sales', cpf: '55544433322', pix: 'rita@pix', nasc: '1991-02-02', alerta: true, sinais: ['Faltou no último'], sinal: '' });
    ST.set('projects/lojab', Object.assign({}, ST.get('projects/' + pid), { nome: 'Loja B' }));
    ST.set('projects/lojafech', Object.assign({}, ST.get('projects/' + pid), { nome: 'Loja Fechada' }));
    ST.set('projects/lojafech/meta/estado', { fechado: true });
    NC_FIRE();
  });
  await p.waitForTimeout(600);
  return { p, errs };
}
const go = async (p, g, tab) => { await p.click(`#tabs .gb:text-is("${g}")`); await p.waitForTimeout(250); await p.click(`[data-tab="${tab}"]`); await p.waitForTimeout(500) };
const doc = (p, k) => p.evaluate(k => { const v = NC_ST.get(k.replace('{P}', PID)); return v ? JSON.parse(JSON.stringify(v)) : null }, k);
const toastTxt = p => p.evaluate(() => { const e = document.getElementById('er'); return e && e.style.display != 'none' ? e.textContent : '' });
async function turno(p, nome, loja, { editar = null, confirmar = null } = {}) {
  await p.evaluate(() => { const e = document.getElementById('er'); if (e) { e.textContent = ''; e.style.display = 'none' } });
  if (editar) await p.click(`[data-ee="${editar}"]`); else await p.click('[data-e=new]');
  await p.waitForTimeout(300); await p.fill('#en', nome);
  if (loja !== undefined) await p.selectOption('#el2', loja == '{P}' ? await p.evaluate(() => PID) : loja);
  await p.click('[data-m=esave]'); await p.waitForTimeout(400);
  { const rep = p.locator('#md3.on button').filter({ hasText: 'Salvar mesmo assim' }); if (await rep.count()) { await rep.first().click(); await p.waitForTimeout(400) } }
  if (confirmar !== null) { const btn = confirmar ? p.locator('#md3.on button').filter({ hasText: 'Escalar mesmo assim' }) : p.locator('#md3.on button').filter({ hasText: /Cancelar|Voltar|Não/ }); t('10. pergunta dos motivos apareceu', (await btn.count()) > 0); if (await btn.count()) await btn.first().click(); await p.waitForTimeout(400) }
  await p.waitForTimeout(300); return toastTxt(p);
}
const n = (p, pid) => p.evaluate(pid => [...NC_ST.keys()].filter(k => k.startsWith('projects/' + (pid || PID) + '/people/')).length, pid);

// --- notebook, Administrador
{
  const { p, errs } = await abre(1366, 800);
  const antes = await n(p); t('turnos que já existem não mudam Inventariantes ao abrir', antes == 10, antes);
  await go(p, 'Equipe', 'esc');
  let m = await turno(p, 'Kátia Lopes', '{P}');
  let k = await doc(p, 'projects/{P}/people/' + String(10000000000 + 10 * 7919));
  t('1. pessoa do Cadastro Geral entra em Inventariantes', k && k.nome == 'Kátia Lopes' && k.ent == '' && k.sai == '' && k.extra == 0 && k.pago == '', JSON.stringify(k));
  t('1. aviso verde de escalada', /Turno salvo\. Kátia Lopes escalado\(a\) para/.test(m), m);
  t('1. turno gravado na Escala', await p.evaluate(() => [...NC_ST.keys()].some(k => k.startsWith('escala/') && NC_ST.get(k).nome == 'Kátia Lopes')));
  t('1. CPF e PIX vêm do Cadastro Geral', k && k.cpf == String(10000000000 + 10 * 7919) && k.pix == 'kátia@pix', JSON.stringify(k));
  // 2. já escalada com entrada/saída/extra/pago
  const cid = String(10000000000 + 2 * 7919), c0 = await doc(p, 'projects/{P}/people/' + cid);
  m = await turno(p, 'Carla Dias', '{P}');
  const c1 = await doc(p, 'projects/{P}/people/' + cid);
  t('2. quem já está não é regravado (entrada, saída, extra, pago)', JSON.stringify(c0) == JSON.stringify(c1), JSON.stringify(c1));
  t('2. aviso "já está em Inventariantes"', /já está em Inventariantes/.test(m), m);
  // 3. sem cadastro
  const a3 = await n(p); m = await turno(p, 'Marcos Vieira', '{P}');
  t('3. nome sem cadastro não cria ninguém', (await n(p)) == a3);
  t('3. aviso vermelho de sem cadastro', /não está no Cadastro Geral/.test(m), m);
  t('3. turno sem cadastro é salvo mesmo assim', await p.evaluate(() => [...NC_ST.keys()].some(k => k.startsWith('escala/') && NC_ST.get(k).nome == 'Marcos Vieira')));
  // 4. nome repetido
  const a4 = await n(p); m = await turno(p, 'luan moura', '{P}');
  t('4. nome repetido no Cadastro Geral não cria ninguém', (await n(p)) == a4);
  t('4. aviso de nome repetido', /há 2 pessoas com esse nome/.test(m), m);
  // 5. inventário fechado
  m = await turno(p, 'Bruno Lima', 'lojafech');
  t('5. inventário fechado não recebe ninguém', (await n(p, 'lojafech')) == 0);
  t('5. aviso de inventário fechado', /está fechado/.test(m), m);
  // 6. outra loja (não é a aberta)
  m = await turno(p, 'Ana Souza', 'lojab');
  const ab = await doc(p, 'projects/lojab/people/' + String(10000000000));
  t('6. turno em outra loja coloca a pessoa no inventário dessa loja', ab && ab.ent == '' && ab.nome == 'Ana Souza', JSON.stringify(ab));
  t('6. não mexe na pessoa na loja aberta', JSON.stringify(await doc(p, 'projects/{P}/people/10000000000')) != 'null');
  // 7. segundo turno da mesma pessoa
  const k0 = await doc(p, 'projects/{P}/people/' + String(10000000000 + 10 * 7919));
  await p.evaluate(k => { const v = NC_ST.get(k); v.ent = new Date().toISOString(); NC_ST.set(k, v); NC_FIRE() }, 'projects/' + await p.evaluate(() => PID) + '/people/' + String(10000000000 + 10 * 7919));
  await p.waitForTimeout(300); const k0b = await doc(p, 'projects/{P}/people/' + String(10000000000 + 10 * 7919));
  const a7 = await n(p); m = await turno(p, 'Kátia Lopes', '{P}');
  const k1 = await doc(p, 'projects/{P}/people/' + String(10000000000 + 10 * 7919));
  t('7. segundo turno não duplica nem apaga a entrada', (await n(p)) == a7 && JSON.stringify(k1) == JSON.stringify(k0b) && k1.ent, JSON.stringify(k1));
  // 8. editar turno trocando de loja
  const eid = await p.evaluate(() => [...NC_ST.keys()].find(k => k.startsWith('escala/') && NC_ST.get(k).nome == 'Kátia Lopes').split('/')[1]);
  await go(p, 'Equipe', 'esc'); await p.evaluate(() => { document.querySelectorAll('.esl').forEach(e => e.classList.add('on')) });
  m = await turno(p, 'Kátia Lopes', 'lojab', { editar: eid });
  t('8. trocar a loja do turno coloca a pessoa na loja nova', !!(await doc(p, 'projects/lojab/people/' + String(10000000000 + 10 * 7919))));
  t('8. e não tira da loja antiga', JSON.stringify(await doc(p, 'projects/{P}/people/' + String(10000000000 + 10 * 7919))) == JSON.stringify(k0b));
  // 9. excluir turno
  await p.evaluate(() => { document.querySelectorAll('.esl').forEach(e => e.classList.add('on')) });
  const ex = await p.evaluate(() => [...NC_ST.keys()].find(k => k.startsWith('escala/') && NC_ST.get(k).nome == 'Ana Souza').split('/')[1]);
  await p.evaluate(id => { const s = NC_ST; s.delete('escala/' + id); NC_FIRE() }, ex); await p.waitForTimeout(300);
  t('9. excluir o turno não tira ninguém de Inventariantes', !!(await doc(p, 'projects/lojab/people/10000000000')));
  // 10. motivos registrados: cancelar e confirmar
  m = await turno(p, 'Rita Sales', '{P}', { confirmar: false });
  t('10. motivos registrados: perguntou e, ao cancelar, não entrou', !(await doc(p, 'projects/{P}/people/55544433322')), m);
  t('10. aviso de que não foi colocada', /não foi colocado\(a\)/.test(m), m);
  m = await turno(p, 'Rita Sales', '{P}', { confirmar: true });
  t('10. motivos registrados: ao confirmar, entrou', !!(await doc(p, 'projects/{P}/people/55544433322')), m);
  // 11. sem internet (servidor não responde): não grava
  await p.evaluate(async () => { const D = await window.claude.use('db'); window._D = D; const o = D.doc.bind(D); window._dd = o; D.doc = q => { const d = o(q); return Object.assign({}, d, { onSnapshot: function () { const cb = [...arguments].find(x => typeof x == 'function'); const id = setTimeout(() => cb({ exists: false, metadata: { fromCache: true }, data: () => undefined }), 10); return () => clearTimeout(id) } }) } });
  const a11 = await n(p); await p.evaluate(() => { window._t0 = Date.now() });
  m = await turno(p, 'Gabi Nunes', 'lojab'); await p.waitForTimeout(8500); m = await toastTxt(p) || m;
  t('11. sem resposta do servidor não grava nada', (await n(p, 'lojab')) == 2, await n(p, 'lojab'));
  t('11. aviso de sem internet', /sem internet/.test(m), m);
  await p.evaluate(() => { window._D.doc = window._dd });
  // 12. nome com HTML não vira código
  m = await turno(p, '<img src=x onerror=window.XSS=1>', '{P}');
  t('12. nome com código não é executado', !(await p.evaluate(() => window.XSS)), m);
  // 13. Pagamentos
  await go(p, 'Inventário', 'pag');
  t('13. Kátia aparece em Pagamentos', /Kátia Lopes/.test(await p.locator('#v-pag').innerText()));
  t('notebook sem erros no console', !errs.length, errs.join(' | '));
  await p.close();
}
// --- celular, Administrador
{
  const { p, errs } = await abre(390, 844);
  await go(p, 'Equipe', 'esc');
  const m = await turno(p, 'Kátia Lopes', '{P}');
  t('celular: entra em Inventariantes e mostra aviso', !!(await doc(p, 'projects/{P}/people/' + String(10000000000 + 10 * 7919))) && /escalado/.test(m), m);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth); t('celular: sem rolagem para o lado', sw <= 391, sw);
  t('celular sem erros no console', !errs.length, errs.join(' | '));
  await p.close();
}
// Permissões: o botão de turno só aparece para Coordenação/Administrador (canEd, igual a antes) e as regras do banco só deixam nível 3+ gravar a escala.
await b.close();
console.log(`--- ${ok} ok, ${falha} falha(s)`); process.exit(falha ? 1 : 0);
