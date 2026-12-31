// A Escala NUNCA regrava quem já existe em Inventariantes (com ponto, hora extra, pagamento, diária ou campos que o app não conhece),
// mesmo quando a pessoa não está na lista que o app tem na memória (outro inventário aberto). Uso: bash .teste/montar.sh; node .teste/escala-sobrescrita-tela.mjs [porta]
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

{
  const { p, errs } = await abre(1366, 800);
  const cid = String(10000000000 + 2 * 7919); // Carla Dias, do Cadastro Geral do exemplo
  const cheio = { nome: 'Carla Dias', cpf: cid, pix: 'carla@pix', nasc: '', alerta: true, ent: '2026-12-31T08:00:00.000Z', sai: '2026-12-31T17:00:00.000Z', extra: 45, pago: '2026-12-31T18:00:00.000Z', diaria: 150,
    hist: 'h123', ret: true, retEm: '2026-12-30T10:00:00Z', retMot: 'motivo', retPor: 'u9', campoNovo: { a: 1 } };
  await p.evaluate(([cid, cheio]) => { NC_ST.set('projects/lojab/people/' + cid, cheio); NC_FIRE() }, [cid, cheio]);
  await p.waitForTimeout(400);
  await go(p, 'Equipe', 'esc');
  const aberto = await p.evaluate(() => PID);
  // o inventário aberto é o do exemplo; a Carla está na Loja B, que NÃO está na memória do app
  let m = await turno(p, 'Carla Dias', 'lojab');
  const d1 = await doc(p, 'projects/lojab/people/' + cid);
  t('registro de outra loja (fora da memória do app) não é regravado: ponto, extra, pago, diária e campos desconhecidos iguais', JSON.stringify(d1) == JSON.stringify(cheio), JSON.stringify(d1));
  t('aviso "já está em Inventariantes"', /já está em Inventariantes/.test(m), m);
  // segundo turno da mesma pessoa, outro dia: continua sem regravar
  m = await turno(p, 'Carla Dias', 'lojab');
  t('segundo turno também não regrava', JSON.stringify(await doc(p, 'projects/lojab/people/' + cid)) == JSON.stringify(cheio));
  // quem foi EXCLUÍDO pela lixeira volta só como registro novo e vazio (é o caso em que os campos somem)
  await p.evaluate(cid => { NC_ST.delete('projects/lojab/people/' + cid); NC_FIRE() }, cid); await p.waitForTimeout(400);
  m = await turno(p, 'Carla Dias', 'lojab');
  const d2 = await doc(p, 'projects/lojab/people/' + cid);
  t('se o registro NÃO existe (foi excluído), a Escala cria um novo, vazio', d2 && d2.ent == '' && d2.sai == '' && d2.extra == 0 && d2.pago == '' && !('ret' in d2) && !('hist' in d2), JSON.stringify(d2));
  // corrida: a pergunta dos motivos (Rita tem motivos) fica aberta e, nesse meio tempo, outro aparelho coloca a Rita com entrada
  const rid = '55544433322', rita = { nome: 'Rita Sales', cpf: rid, pix: 'rita@pix', nasc: '', alerta: true, ent: '2026-12-31T08:00:00.000Z', sai: '', extra: 0, pago: '' };
  await p.evaluate(() => { const e = document.getElementById('er'); e.textContent = ''; e.style.display = 'none' });
  await p.click('[data-e=new]'); await p.waitForTimeout(300); await p.fill('#en', 'Rita Sales'); await p.selectOption('#el2', 'lojab');
  await p.click('[data-m=esave]'); await p.waitForTimeout(600);
  { const rep = p.locator('#md3.on button').filter({ hasText: 'Salvar mesmo assim' }); if (await rep.count()) { await rep.first().click(); await p.waitForTimeout(500) } }
  const pergunta = p.locator('#md3.on button').filter({ hasText: 'Escalar mesmo assim' });
  t('corrida: a pergunta dos motivos apareceu', (await pergunta.count()) > 0);
  await p.evaluate(([rid, rita]) => { NC_ST.set('projects/lojab/people/' + rid, rita); NC_FIRE() }, [rid, rita]); await p.waitForTimeout(300);
  if (await pergunta.count()) await pergunta.first().click(); await p.waitForTimeout(900);
  t('corrida: quem entrou por outro aparelho durante a pergunta NÃO é regravado (entrada fica)', JSON.stringify(await doc(p, 'projects/lojab/people/' + rid)) == JSON.stringify(rita), JSON.stringify(await doc(p, 'projects/lojab/people/' + rid)));
  t('sem erros', !errs.length, errs.join(' | '));
  await p.close();
}
console.log(`--- ${ok} ok, ${falha} falha(s)`); await b.close(); process.exit(falha ? 1 : 0);
