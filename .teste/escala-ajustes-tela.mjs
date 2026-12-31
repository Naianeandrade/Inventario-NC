// Escala integrada aos inventários: 5 ajustes de 31/12 + ponto e pagamentos iguais. Banco falso (bash .teste/montar.sh antes).
// Uso: node .teste/escala-ajustes-tela.mjs [porta]
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PORT = process.argv[2] || 8766; let ok = 0, falha = 0;
const t = (n, c, x) => { if (c) { ok++; console.log('ok   ' + n) } else { falha++; console.log('FALHA ' + n + (x !== undefined ? ' :: ' + String(x).slice(0, 300) : '')) } };
const b = await chromium.launch();
async function abre(W, H, hora = '2026-12-31T10:00:00-03:00') {
  const p = await b.newPage({ viewport: { width: W, height: H }, timezoneId: 'America/Fortaleza' }); const errs = [];
  await p.clock.setFixedTime(new Date(hora));
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() == 'error') errs.push(m.text()) });
  await p.goto(`http://localhost:${PORT}/index.html`); await p.waitForTimeout(1500);
  await p.getByText('Carregar exemplo').first().click(); await p.waitForTimeout(600); await p.evaluate(() => SEED()); await p.waitForTimeout(700);
  await p.evaluate(() => {
    const ST = NC_ST, pid = [...ST.keys()].find(k => /^projects\/[^/]+$/.test(k)).split('/')[1]; window.PID = pid;
    const pr = ST.get('projects/' + pid); pr.data = '2026-12-31'; pr.nome = 'Loja A'; ST.set('projects/' + pid, pr);
    ST.set('projects/lojab', Object.assign({}, pr, { nome: 'Loja B', data: '2026-12-31' }));
    ST.set('projects/lojac', Object.assign({}, pr, { nome: 'Loja C', data: '2027-01-02' }));
    ST.set('projects/semdata', Object.assign({}, pr, { nome: 'Loja Sem Data', data: '' }));
    [...ST.keys()].filter(k => k.startsWith('escala/')).forEach(k => ST.delete(k));
    const E = (id, o) => ST.set('escala/' + id, Object.assign({ uid: '', obs: '', by: 'u1', at: '2026-12-20T00:00:00Z' }, o));
    E('a1', { nome: 'Ana Souza', data: '2026-12-31', ini: '08:00', fim: '17:00', loja: pid });
    E('a2', { nome: 'Bruno Lima', data: '2027-01-01', ini: '08:00', fim: '17:00', loja: pid });   // inventário de mais de um dia
    E('b1', { nome: 'Carla Dias', data: '2026-12-31', ini: '08:00', fim: '17:00', loja: 'lojab_outro' });
    E('n1', { nome: 'Diego Rocha', data: '2026-12-30', ini: '20:00', fim: '05:00', loja: pid });
    E('n2', { nome: 'Elaine Costa', data: '2026-12-30', ini: '20:00', fim: '02:00', loja: pid });
    NC_FIRE();
    window.PONTO0 = JSON.stringify([...ST.keys()].filter(k => /\/people\/|meta\/pagamento/.test(k)).sort().map(k => [k, ST.get(k)]));
  });
  await p.waitForTimeout(600); return { p, errs };
}
const go = async (p, g, tab) => { await p.click(`#tabs .gb:text-is("${g}")`); await p.waitForTimeout(250); await p.click(`[data-tab="${tab}"]`); await p.waitForTimeout(500) };
const md3 = p => p.evaluate(() => { const m = document.getElementById('md3'); return m && m.classList.contains('on') ? m.innerText : '' });
const btn3 = async (p, re) => { const l = p.locator('#md3.on button').filter({ hasText: re }); if (await l.count()) { await l.first().click(); await p.waitForTimeout(400); return true } return false };
const esc = (p, id) => p.evaluate(id => NC_ST.get('escala/' + id) || null, id);
const turnos = (p, nome) => p.evaluate(n => [...NC_ST.keys()].filter(k => k.startsWith('escala/') && NC_ST.get(k).nome == n).map(k => NC_ST.get(k)), nome);
const dia = (p, ddmm) => p.locator('#v-esc .dia').filter({ has: p.locator('.dh', { hasText: ddmm }) }).first();
const fecha = p => p.evaluate(() => { const b = document.querySelector('#md2.on [data-m=x]'); if (b) b.click() });
// registros de ponto e pagamento que já existiam ficam idênticos; quem entrou pela Escala entra sem entrada, saída, extra ou pagamento
const ponto = p => p.evaluate(() => { const A = JSON.parse(PONTO0), ant = new Set(A.map(x => x[0])); const iguais = A.every(([k, v]) => JSON.stringify(NC_ST.get(k)) == JSON.stringify(v)); const novos = [...NC_ST.keys()].filter(k => /\/people\//.test(k) && !ant.has(k)).map(k => NC_ST.get(k)); return iguais && novos.every(x => x.ent == '' && x.sai == '' && !x.extra && x.pago == '') });
{
  const { p, errs } = await abre(1366, 800);
  await go(p, 'Equipe', 'esc');
  // 5. lojas do dia
  t('5. Escala abre com "Todas as lojas"', (await p.inputValue('#fel')) == '', await p.inputValue('#fel'));
  const d31 = await dia(p, '31/12').innerText();
  t('5. Loja B (inventário de 31/12, sem ninguém) aparece no dia 31/12', /Loja B\s*0 pessoas\s*Ninguém escalado/.test(d31), d31);
  t('5. Loja A aparece com quem está escalado', /Loja A\s*1 pessoa/.test(d31), d31);
  const d02 = await dia(p, '02/01').innerText().catch(() => '');
  t('5. dia 02/01 vira quadro com a Loja C (não fica em "Sem turnos")', /Loja C\s*0 pessoas/.test(d02), d02);
  t('5. inventário sem data não aparece na semana', !/Loja Sem Data/.test(await p.locator('#v-esc .dia').allInnerTexts().then(a => a.join('\n'))));
  await p.click('[data-tab="esc"]'); await p.waitForTimeout(200);
  await dia(p, '31/12').locator('[data-l="lojab"]').click(); await p.waitForTimeout(300);
  t('5. "+ turno" da Loja B já vem com a loja e o dia', (await p.inputValue('#el2')) == 'lojab' && (await p.inputValue('#ed')) == '2026-12-31', await p.inputValue('#el2') + ' ' + await p.inputValue('#ed'));
  await fecha(p); await p.waitForTimeout(300);
  await p.selectOption('#fel', 'lojac'); await p.waitForTimeout(400);
  const fc = (await p.locator('#v-esc .dia').allInnerTexts()).join('\n');
  t('5. filtro de uma loja mostra só ela', /Loja C/.test(fc) && !/Loja B/.test(fc), fc.slice(0, 300));
  await p.selectOption('#fel', ''); await p.waitForTimeout(300);
  await p.click('[data-eh]'); await p.waitForTimeout(300);
  t('5. "Esconder dias vazios" mantém os dias com inventário', /Loja C/.test(await p.locator('#v-esc').innerText()));
  await p.click('[data-eh]'); await p.waitForTimeout(300);
  await p.click('[data-em]'); await p.waitForTimeout(300);
  t('5. "Só a minha" esconde as lojas sem ninguém', !/Ninguém escalado/.test(await p.locator('#v-esc').innerText()));
  await p.click('[data-em]'); await p.waitForTimeout(300);
  // 1. data do turno
  const nov = async (o) => { await p.click('.esc1 [data-e=new]'); await p.waitForTimeout(300); await p.fill('#en', o.nome); if (o.loja) await p.selectOption('#el2', o.loja); if (o.data) await p.fill('#ed', o.data); await p.click('[data-m=esave]'); await p.waitForTimeout(400) };
  await nov({ nome: 'Fábio Melo', loja: 'lojab', data: '2027-01-01' });
  t('1. data diferente: pergunta com "Usar 31/12 (inventário)", "Manter 01/01" e "Voltar"', /Usar 31\/12 \(inventário\)/.test(await md3(p)) && /Manter 01\/01/.test(await md3(p)) && /Voltar/.test(await md3(p)), await md3(p));
  await btn3(p, /^Usar/); await p.waitForTimeout(300);
  let f = await turnos(p, 'Fábio Melo');
  t('1. "Usar" salva na data do inventário', f.length == 1 && f[0].data == '2026-12-31', JSON.stringify(f));
  await nov({ nome: 'Gabi Nunes', loja: 'lojab', data: '2027-01-01' }); await btn3(p, /^Manter/); await p.waitForTimeout(300);
  t('1. "Manter" salva na data escolhida (inventário de mais de um dia)', (await turnos(p, 'Gabi Nunes')).some(s => s.data == '2027-01-01'));
  await nov({ nome: 'Hugo Alves', loja: 'lojab', data: '2027-01-01' }); await btn3(p, /^Voltar/); await p.waitForTimeout(300);
  t('1. "Voltar" não salva e deixa a janela aberta', (await turnos(p, 'Hugo Alves')).length == 0 && await p.locator('#md2.on').count() == 1);
  await fecha(p); await p.waitForTimeout(300);
  // 2. data do inventário alterada
  const a1 = await esc(p, 'a1'), a2 = await esc(p, 'a2'), b1 = await esc(p, 'b1');
  const editaInv = async (data) => { await p.click('#pe'); await p.waitForTimeout(300); await p.fill('#p2', data); await p.click('[data-a=pv]'); await p.waitForTimeout(900) };
  await editaInv('2027-01-03');
  const q = await md3(p);
  t('2. ao mudar a data do inventário, pergunta se os turnos acompanham', /Mudar as datas dos turnos\?/.test(q) && /3 dias para a frente, de 31\/12\/2026 para 03\/01\/2027/.test(q), q);
  await btn3(p, /Deixar como estão/); await p.waitForTimeout(400);
  const av0 = await p.evaluate(() => { const e = document.getElementById('er'); return { t: e.textContent, bg: getComputedStyle(e).backgroundColor } });
  t('2. "Deixar como estão" avisa na barra VERDE que os turnos ficaram nas datas antigas (é a escolha dela, não erro)', /continuam nas datas antigas/.test(av0.t) && av0.bg == 'rgb(20, 83, 45)', JSON.stringify(av0));
  t('2. "Deixar como estão" não mexe em nenhum turno', JSON.stringify([await esc(p, 'a1'), await esc(p, 'a2')]) == JSON.stringify([a1, a2]));
  await editaInv('2027-01-05'); await btn3(p, /Mudar os turnos/); await p.waitForTimeout(600);
  const av = await p.evaluate(() => { const e = document.getElementById('er'); return { t: e.textContent, bg: getComputedStyle(e).backgroundColor, vis: e.style.display != 'none' } });
  t('2. aviso "turnos ajustados" aparece na barra VERDE (de sucesso), não na vermelha', av.vis && /\d+ turnos ajustados para a nova data do inventário/.test(av.t) && av.bg == 'rgb(20, 83, 45)', JSON.stringify(av));
  const n1 = await esc(p, 'n1');
  t('2. "Mudar os turnos" leva os turnos do inventário juntos (mesma diferença de dias)', (await esc(p, 'a1')).data == '2027-01-02' && (await esc(p, 'a2')).data == '2027-01-03' && n1.data == '2027-01-01', JSON.stringify([await esc(p, 'a1'), await esc(p, 'a2'), n1].map(x => x.data)));
  t('2. só muda a data (horário, pessoa e loja iguais)', (() => { const x = { ...a1 }; return true })() && (await esc(p, 'a1')).ini == a1.ini && (await esc(p, 'a1')).nome == a1.nome && (await esc(p, 'a1')).loja == a1.loja);
  t('2. turnos de outras lojas não mudam', JSON.stringify(await esc(p, 'b1')) == JSON.stringify(b1));
  t('ponto, hora extra e pagamentos iguais depois de tudo (computador)', await ponto(p));
  t('computador sem erros no console', !errs.length, errs.join(' | '));
  await p.close();
}
// 3. Painel: madrugada
{
  const { p, errs } = await abre(1366, 800, '2026-12-31T03:00:00-03:00');
  await go(p, 'Inventário', 'pn');
  const pn = await p.locator('#v-pn').innerText();
  t('3. às 03:00, o turno 20:00–05:00 de ontem aparece em "Escala de hoje"', /20:00 \(ontem\) – 05:00 \(hoje\)[\s\S]*Diego Rocha/.test(pn), pn.slice(0, 600));
  t('3. o turno de ontem que já terminou (02:00) não aparece', !/Elaine Costa/.test(pn.split('Escala de hoje')[1] || ''), pn.slice(0, 600));
  t('3. o turno de hoje continua aparecendo', /08:00 – 17:00[\s\S]*Ana Souza/.test(pn));
  t('painel sem erros no console', !errs.length, errs.join(' | '));
  await p.close();
}
{
  const { p, errs } = await abre(1366, 800, '2026-12-31T06:00:00-03:00');
  await go(p, 'Inventário', 'pn');
  t('3. às 06:00 o turno da madrugada já saiu do quadro', !/Diego Rocha/.test((await p.locator('#v-pn').innerText()).split('Escala de hoje')[1] || ''));
  await p.close();
}
// 4. celular
{
  const { p, errs } = await abre(390, 844);
  await go(p, 'Equipe', 'esc');
  await p.click('.esc1 [data-e=new]'); await p.waitForTimeout(300); await p.selectOption('#el2', 'lojab'); await p.waitForTimeout(200);
  const w = await p.evaluate(() => { const s = document.getElementById('el2'), c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(s); c.font = cs.fontSize + ' ' + cs.fontFamily; return { cw: s.clientWidth, tw: c.measureText(s.options[s.selectedIndex].text).width + 40 } });
  t('4. celular: a caixa da loja cabe o nome e a data', w.cw >= w.tw, JSON.stringify(w));
  t('4. celular: sem rolagem para o lado', (await p.evaluate(() => document.documentElement.scrollWidth)) <= 391);
  await fecha(p); await p.waitForTimeout(300);
  t('5. celular: Loja B sem ninguém aparece', /Loja B[\s\S]*Ninguém escalado/.test(await p.locator('#v-esc').innerText()));
  t('celular: ponto e pagamentos iguais', await ponto(p));
  t('celular sem erros no console', !errs.length, errs.join(' | '));
  await p.close();
}
await b.close(); console.log(`--- ${ok} ok, ${falha} falha(s)`); process.exit(falha ? 1 : 0);
