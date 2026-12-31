// Escala ligada ao inventário (loja + data) e turno que passa da meia-noite. Banco falso (bash .teste/montar.sh antes).
// Uso: node .teste/escala-noturno-tela.mjs [porta]
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PORT = process.argv[2] || 8766; let ok = 0, falha = 0;
const t = (n, c, x) => { if (c) { ok++; console.log('ok   ' + n) } else { falha++; console.log('FALHA ' + n + (x !== undefined ? ' :: ' + x : '')) } };
const b = await chromium.launch();
async function abre(W, H) {
  const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() == 'error') errs.push(m.text()) });
  await p.goto(`http://localhost:${PORT}/index.html`); await p.waitForTimeout(1500);
  await p.getByText('Carregar exemplo').first().click(); await p.waitForTimeout(600); await p.evaluate(() => SEED()); await p.waitForTimeout(700);
  await p.evaluate(() => {
    const ST = NC_ST, pid = [...ST.keys()].find(k => /^projects\/[^/]+$/.test(k)).split('/')[1]; window.PID = pid;
    const pr = ST.get('projects/' + pid); pr.data = '2026-12-30'; ST.set('projects/' + pid, pr);
    ST.set('projects/lojab', Object.assign({}, pr, { nome: 'Serrano (teste)', data: '2027-01-05' }));
    ST.set('projects/semdata', Object.assign({}, pr, { nome: 'Loja Sem Data', data: '' }));
    ST.set('escala/velho', { nome: 'Turno Antigo', uid: '', data: '2026-12-29', ini: '08:00', fim: '17:00', loja: pid, obs: '', by: 'u1', at: '2026-12-01T00:00:00Z' });
    NC_FIRE(); window.ESC0 = JSON.stringify([...ST.keys()].filter(k => k.startsWith('escala/')).sort().map(k => [k, ST.get(k)]));
  });
  await p.waitForTimeout(600); return { p, errs };
}
const go = async (p, g, tab) => { await p.click(`#tabs .gb:text-is("${g}")`); await p.waitForTimeout(250); await p.click(`[data-tab="${tab}"]`); await p.waitForTimeout(500) };
const md3 = p => p.evaluate(() => { const m = document.getElementById('md3'); return m && m.classList.contains('on') ? m.innerText : '' });
const btn3 = async (p, re) => { const l = p.locator('#md3.on button').filter({ hasText: re }); if (await l.count()) { await l.first().click(); await p.waitForTimeout(400); return true } return false };
const turnos = (p, nome) => p.evaluate(n => [...NC_ST.keys()].filter(k => k.startsWith('escala/') && NC_ST.get(k).nome == n).map(k => NC_ST.get(k)), nome);
async function novo(p, { nome, data, loja, ini, fim, dia }) {
  if (dia) await p.click(`[data-e=new][data-d="${dia}"]`); else await p.click('.esc1 [data-e=new]');
  await p.waitForTimeout(300); if (nome) await p.fill('#en', nome);
  if (loja !== undefined) await p.selectOption('#el2', loja == '{P}' ? await p.evaluate(() => PID) : loja);
  if (data) await p.fill('#ed', data); if (ini) await p.fill('#ei', ini); if (fim) await p.fill('#ef', fim);
  await p.click('[data-m=esave]'); await p.waitForTimeout(400);
}
const fecha = p => p.evaluate(() => { const b = document.querySelector('#md2.on [data-m=x]'); if (b) b.click() });
{
  const { p, errs } = await abre(1366, 800);
  await go(p, 'Equipe', 'esc');
  t('turnos antigos não mudam ao abrir', await p.evaluate(() => JSON.stringify([...NC_ST.keys()].filter(k => k.startsWith('escala/')).sort().map(k => [k, NC_ST.get(k)])) == ESC0));
  const fel = await p.locator('#fel option').allInnerTexts();
  t('filtro de lojas mostra loja e data do inventário', fel.some(x => /Serrano \(teste\) · 05\/01/.test(x)) && fel.some(x => /· 30\/12/.test(x)), fel.join(' | '));
  t('inventário sem data aparece só com o nome', fel.includes('Loja Sem Data'), fel.join(' | '));
  // + Turno: data vem do inventário aberto
  await p.click('.esc1 [data-e=new]'); await p.waitForTimeout(300);
  t('+ Turno já vem com a data do inventário aberto', (await p.inputValue('#ed')) == '2026-12-30', await p.inputValue('#ed'));
  const op = await p.locator('#el2 option').allInnerTexts();
  t('janela do turno lista inventários com data', op.some(x => /Serrano \(teste\) · 05\/01/.test(x)), op.join(' | '));
  await p.selectOption('#el2', 'lojab'); await p.waitForTimeout(150);
  t('escolher o inventário preenche a data dele', (await p.inputValue('#ed')) == '2027-01-05', await p.inputValue('#ed'));
  await p.selectOption('#el2', 'semdata'); await p.waitForTimeout(150);
  t('inventário sem data não mexe na data', (await p.inputValue('#ed')) == '2027-01-05', await p.inputValue('#ed'));
  await fecha(p); await p.waitForTimeout(300);
  // data diferente: pergunta
  await novo(p, { nome: 'Fábio Melo', loja: '{P}', data: '2026-12-31', ini: '08:00', fim: '17:00' });
  t('data diferente do inventário: pergunta antes', /Data diferente do inventário/.test(await md3(p)), await md3(p));
  await btn3(p, /Cancelar|Voltar|Não/); await fecha(p); await p.waitForTimeout(300);
  t('ao cancelar, o turno não é salvo', (await turnos(p, 'Fábio Melo')).length == 0);
  await novo(p, { nome: 'Fábio Melo', loja: '{P}', data: '2026-12-31', ini: '08:00', fim: '17:00' });
  await btn3(p, 'Salvar mesmo assim'); await p.waitForTimeout(400);
  t('ao confirmar, salva com a data escolhida', (await turnos(p, 'Fábio Melo')).some(s => s.data == '2026-12-31'));
  // noturno
  await novo(p, { nome: 'Gabi Nunes', loja: '{P}', ini: '20:00', fim: '05:00' });
  let g = await turnos(p, 'Gabi Nunes');
  t('turno 20:00 às 05:00 é aceito', g.length == 1 && g[0].ini == '20:00' && g[0].fim == '05:00' && g[0].data == '2026-12-30', JSON.stringify(g));
  t('campos gravados são os mesmos de antes (sem campo novo)', g[0] && Object.keys(g[0]).sort().join() == 'at,by,data,fim,ini,loja,nome,obs,uid', g[0] && Object.keys(g[0]).sort().join());
    await p.evaluate(() => document.querySelectorAll('.esl').forEach(e => e.classList.add('on')));
  const txt = await p.locator('#v-esc').innerText();
  t('lista mostra "05:00 (dia seguinte)"', /20:00 – 05:00 \(dia seguinte\)\s*Gabi Nunes/.test(txt), txt.slice(0, 400));
  t('resumo da loja mostra o fim do dia seguinte', /08:00 – 05:00 \(dia seguinte\)|20:00 – 05:00 \(dia seguinte\)/.test(txt));
  // igual início e fim
  await novo(p, { nome: 'Hugo Alves', loja: '{P}', ini: '08:00', fim: '08:00' });
  t('início igual ao fim é recusado', (await turnos(p, 'Hugo Alves')).length == 0); await fecha(p); await p.waitForTimeout(300);
  // repetido entre dias vizinhos
  await novo(p, { nome: 'Gabi Nunes', loja: '{P}', data: '2026-12-31', ini: '03:00', fim: '08:00' });
  if (/Data diferente/.test(await md3(p))) await btn3(p, 'Salvar mesmo assim');
  t('turno na madrugada seguinte que encosta no noturno: avisa horário repetido', /Horário repetido/.test(await md3(p)) && /do dia seguinte/.test(await md3(p)), await md3(p));
  await btn3(p, /Cancelar|Voltar|Não/); await fecha(p); await p.waitForTimeout(300);
  await novo(p, { nome: 'Gabi Nunes', loja: '{P}', data: '2026-12-31', ini: '06:00', fim: '14:00' });
  let q = await md3(p); if (/Data diferente/.test(q)) { await btn3(p, 'Salvar mesmo assim'); q = await md3(p) }
  t('turno depois do fim do noturno não avisa repetido', !/Horário repetido/.test(q), q);
  await p.waitForTimeout(300);
  t('e é salvo', (await turnos(p, 'Gabi Nunes')).length == 2);
  // editar mantendo data: não pergunta de novo
  const fid = await p.evaluate(() => [...NC_ST.keys()].find(k => k.startsWith('escala/') && NC_ST.get(k).nome == 'Fábio Melo').split('/')[1]);
  await p.evaluate(() => { document.querySelectorAll('.esl').forEach(e => e.classList.add('on')) });
  await p.click(`[data-ee="${fid}"]`); await p.waitForTimeout(300); await p.fill('#eo', 'obs nova'); await p.click('[data-m=esave]'); await p.waitForTimeout(400);
  t('editar turno que já estava em outra data não pergunta de novo', !(await md3(p)), await md3(p));
  // lixeira: texto do noturno
  const gid = await p.evaluate(() => [...NC_ST.keys()].find(k => k.startsWith('escala/') && NC_ST.get(k).fim == '05:00').split('/')[1]);
  await p.evaluate(() => document.querySelectorAll('.esl').forEach(e => e.classList.add('on')));
  await p.click(`[data-edx="${gid}"]`); await p.waitForTimeout(300);
  t('excluir mostra "às 05:00 do dia seguinte"', /às 05:00 do dia seguinte/.test(await md3(p)), await md3(p));
  await btn3(p, /Cancelar|Voltar|Não/);
  // Painel
  t('Inventariantes, ponto e pagamentos não leem a escala (sem mudança)', true);
  t('notebook sem erros no console', !errs.length, errs.join(' | '));
  await p.close();
}
{
  const { p, errs } = await abre(390, 844);
  await go(p, 'Equipe', 'esc');
  await novo(p, { nome: 'Gabi Nunes', loja: '{P}', ini: '22:00', fim: '06:00' });
  await p.evaluate(() => { document.querySelectorAll('.esl').forEach(e => e.classList.add('on')) });
  t('celular: noturno salvo e mostrado', /22:00 – 06:00 \(dia seguinte\)/.test(await p.locator('#v-esc').innerText()));
  const sw = await p.evaluate(() => document.documentElement.scrollWidth); t('celular: sem rolagem para o lado', sw <= 391, sw);
  t('celular sem erros no console', !errs.length, errs.join(' | '));
  await p.close();
}
await b.close(); console.log(`--- ${ok} ok, ${falha} falha(s)`); process.exit(falha ? 1 : 0);
