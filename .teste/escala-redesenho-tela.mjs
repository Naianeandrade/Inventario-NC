// Ponto 5 com o banco "fiel" (?fiel=1: cada gravação só avisa quem escuta aquela coleção, como o Firestore):
// a Escala precisa se redesenhar quando a DATA do inventário muda, mesmo sem nenhum turno gravado ("Deixar como estão" ou loja sem turnos).
// Também confere a cor dos avisos de "Mudar os turnos"/"Deixar como estão". Uso: bash .teste/montar.sh; node .teste/escala-redesenho-tela.mjs [porta]
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PORT = process.argv[2] || 8766; let ok = 0, falha = 0;
const t = (n, c, x) => { if (c) { ok++; console.log('ok   ' + n) } else { falha++; console.log('FALHA ' + n + (x !== undefined ? ' :: ' + String(x).slice(0, 300) : '')) } };
const b = await chromium.launch();
const VERDE = 'rgb(20, 83, 45)';
async function abre(W, H, turnos) {
  const p = await b.newPage({ viewport: { width: W, height: H }, timezoneId: 'America/Fortaleza', isMobile: W < 600, hasTouch: W < 600 }); const errs = [];
  await p.clock.setFixedTime(new Date('2026-12-31T09:40:00-03:00'));
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() == 'error') errs.push(m.text()) });
  await p.goto(`http://localhost:${PORT}/index.html?fiel=1`); await p.waitForTimeout(1500);
  await p.getByText('Carregar exemplo').first().click(); await p.waitForTimeout(600); await p.evaluate(() => SEED()); await p.waitForTimeout(700);
  await p.evaluate(T => {
    const ST = NC_ST, pid = [...ST.keys()].find(k => /^projects\/[^/]+$/.test(k)).split('/')[1]; window.PID = pid;
    const pr = ST.get('projects/' + pid); pr.data = '2026-12-31'; pr.nome = 'Serrano (teste)'; ST.set('projects/' + pid, pr);
    ST.set('projects/outro', Object.assign({}, pr, { nome: 'Outro inventário', data: '2026-12-31' }));
    [...ST.keys()].filter(k => k.startsWith('escala/')).forEach(k => ST.delete(k));
    const E = (id, o) => ST.set('escala/' + id, Object.assign({ uid: '', obs: '', by: 'u1', at: '2026-12-20T00:00:00Z' }, o));
    E('o1', { nome: 'Pessoa Outra', data: '2026-12-31', ini: '20:00', fim: '05:00', loja: 'outro' });
    T.forEach(([id, d]) => E(id, { nome: 'Pessoa Ensaio Antiga', data: d, ini: '22:00', fim: '07:00', loja: pid }));
    NC_FIRE();
  }, turnos);
  await p.waitForTimeout(600);
  await p.click(`#tabs .gb:text-is("Equipe")`); await p.waitForTimeout(250); await p.click(`[data-tab="esc"]`); await p.waitForTimeout(500);
  return { p, errs };
}
const md3 = p => p.evaluate(() => { const m = document.getElementById('md3'); return m && m.classList.contains('on') ? m.innerText : '' });
const btn3 = async (p, re) => { const l = p.locator('#md3.on button').filter({ hasText: re }); if (await l.count()) { await l.first().click(); await p.waitForTimeout(600); return true } return false };
const er = p => p.evaluate(() => { const e = document.getElementById('er'); return { t: e.textContent, bg: getComputedStyle(e).backgroundColor } });
async function edita(p, d, re) { await p.click('#pe'); await p.waitForTimeout(300); await p.fill('#p2', d); await p.click('#fm [data-a="pv"]'); await p.waitForTimeout(1000); const q = await md3(p); if (q && re) await btn3(p, re); return q }
const dia = async (p, ddmm) => (await p.locator('#v-esc .dia').filter({ has: p.locator('.dh', { hasText: ddmm }) }).allInnerTexts()).join(' | ').replace(/\n/g, ' ');
const semana = async p => (await p.locator('#v-esc').innerText()).replace(/\n/g, ' ');
for (const [W, H, nm] of [[1366, 800, 'computador'], [390, 844, 'celular']]) {
  // Caso do vídeo: turno do Serrano vai para 02/01 (mesma semana) e o inventário volta para 31/12 com "Deixar como estão"
  { const { p, errs } = await abre(W, H, [['s1', '2026-12-31']]);
    await edita(p, '2027-01-02', /Mudar os turnos/);
    const a1 = await er(p);
    t(`${nm}: "Mudar os turnos" -> aviso verde`, /1 turno ajustado/.test(a1.t) && a1.bg == VERDE, JSON.stringify(a1));
    t(`${nm}: turno foi para 02/01 e aparece no sábado`, /Serrano \(teste\)\s*1 pessoa/.test(await dia(p, '02/01')), await dia(p, '02/01'));
    await edita(p, '2026-12-31', /Deixar como estão/);
    const a2 = await er(p);
    t(`${nm}: "Deixar como estão" -> aviso verde`, /continuam nas datas antigas/.test(a2.t) && a2.bg == VERDE, JSON.stringify(a2));
    const d31 = await dia(p, '31/12');
    t(`${nm}: SEM trocar de aba, 31/12 mostra o Serrano com "Ninguém escalado" (mesma semana do turno)`, /Serrano \(teste\)\s*0 pessoas\s*Ninguém escalado/.test(d31) && /Outro inventário/.test(d31), d31);
    t(`${nm}: o turno continua em 02/01`, /Serrano \(teste\)\s*1 pessoa/.test(await dia(p, '02/01')), await dia(p, '02/01'));
    t(`${nm}: sem erros`, !errs.length, errs.join(' | ')); await p.close() }
  // Turno em OUTRA semana (09/01): voltar o inventário para 31/12 com "Deixar" mostra a loja em 31/12
  { const { p, errs } = await abre(W, H, [['s1', '2026-12-31']]);
    await edita(p, '2027-01-09', /Mudar os turnos/); await edita(p, '2026-12-31', /Deixar como estão/);
    const d31 = await dia(p, '31/12');
    t(`${nm}: turno em outra semana -> 31/12 mostra o Serrano "Ninguém escalado"`, /Serrano \(teste\)\s*0 pessoas\s*Ninguém escalado/.test(d31), d31);
    await p.click('[data-ew="7"]'); await p.waitForTimeout(400);
    t(`${nm}: o turno continua na semana seguinte (09/01)`, /Serrano \(teste\)\s*1 pessoa/.test(await dia(p, '09/01')), await dia(p, '09/01'));
    t(`${nm}: sem erros (outra semana)`, !errs.length, errs.join(' | ')); await p.close() }
  // Loja sem nenhum turno: mudar a data (não há pergunta) já leva a loja para o dia novo e tira do antigo
  { const { p, errs } = await abre(W, H, []);
    const q = await edita(p, '2027-01-01', null);
    t(`${nm}: sem turnos não pergunta nada`, !q, q);
    const d01 = await dia(p, '01/01'), d31 = await dia(p, '31/12');
    t(`${nm}: sem turnos, a loja aparece em 01/01 e sai de 31/12`, /Serrano \(teste\)\s*0 pessoas/.test(d01) && !/Serrano/.test(d31), d01 + ' || ' + d31);
    t(`${nm}: sem erros (sem turnos)`, !errs.length, errs.join(' | ')); await p.close() }
}
console.log(`--- ${ok} ok, ${falha} falha(s)`); await b.close(); process.exit(falha ? 1 : 0);
