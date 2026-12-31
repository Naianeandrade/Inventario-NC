// Avisos sempre à vista: nenhum aviso escondido atrás de janela ou fora da tela. Banco falso (.teste/fake.js).
// Uso: node aviso-tela.mjs [porta]
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium,devices}=require('playwright');
const PORTA=process.argv[2]||'8766',URL=`http://localhost:${PORTA}/index.html`;const R=[];const ok=(c,m)=>{R.push((c?'ok  ':'FALHOU ')+m);console.log((c?'ok  ':'FALHOU ')+m)};
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
const APAR=[['iPhone',devices['iPhone 13']],['Android',devices['Pixel 7']],['notebook',{viewport:{width:1366,height:800}}],['tablet Samsung em pé',devices['Galaxy Tab S9']],['tablet Samsung deitado',devices['Galaxy Tab S9 landscape']]];
// o aviso está à vista? = algum aviso com o texto, dentro da tela, e o ponto do meio dele não está coberto por outra coisa
const visto=(p,txt)=>p.evaluate(t=>{const L=[...document.querySelectorAll('#er,.erj')].filter(e=>e.textContent.includes(t)&&getComputedStyle(e).display!='none');
 for(const e of L){const r=e.getBoundingClientRect();if(r.height<4||r.bottom<=0||r.top>=innerHeight)continue;const x=r.left+Math.min(r.width/2,40),y=r.top+r.height/2;const top=document.elementFromPoint(x,y);if(top&&(top===e||e.contains(top)))return e.id||e.className}return null},txt);
for(const [nome,dev] of APAR){
 const ctx=await b.newContext({...dev,permissions:['camera']});const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));
 await p.goto(URL);await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(900);
 const ir=async(g,t)=>{await p.click(`#tabs .gb:text-is("${g}")`);await p.waitForTimeout(250);await p.click(`[data-tab="${t}"]`);await p.waitForTimeout(600)};
 const fecha=async()=>{await p.keyboard.press('Escape');await p.waitForTimeout(250);await p.evaluate(()=>{for(const id of['md','md2','md3','mdt','shr'])document.getElementById(id)?.classList.remove('on');document.getElementById('cam')?.remove();ERR('')});await p.waitForTimeout(200)};
 // 1) caso do vídeo: Cadastrar inventariante com CPF de 8 números, página rolada
 await ir('Inventário','inv');await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(300);
 await p.locator('[data-i="new"]').first().click();await p.waitForSelector('#fnome');await p.fill('#fnome','Pessoa Teste');await p.fill('#pc','70485356');
 await p.locator('[data-m="savep"]').click();await p.waitForTimeout(500);
 let v=await visto(p,'CPF inválido');ok(!!v,`${nome}: CPF de 8 números: o aviso "CPF inválido" aparece à vista dentro da janela (${v})`);
 const n0=await p.evaluate(()=>P.people.length).catch(()=>null);
 ok(await p.evaluate(()=>document.getElementById('md2').classList.contains('on')),`${nome}: a janela continua aberta para corrigir o CPF (nada gravado)`);
 // corrige o CPF e salva: janela fecha, aviso de salvo à vista
 await p.fill('#pc','52998224725');await p.locator('[data-m="savep"]').click();await p.waitForTimeout(900);
 const fechou=await p.evaluate(()=>!document.getElementById('md2').classList.contains('on'));const temP=await p.evaluate(()=>document.body.innerText.includes('Pessoa Teste'));
 ok(fechou&&temP,`${nome}: com CPF certo salva normalmente e a janela fecha`);
 const sal=await p.evaluate(()=>{const e=document.getElementById('er');return getComputedStyle(e).display!='none'?e.textContent:''});
 if(sal){const vv=await visto(p,sal.slice(0,15));ok(!!vv,`${nome}: aviso depois de salvar ("${sal.slice(0,40)}") à vista mesmo com a página rolada (${vv})`)}else ok(true,`${nome}: (sem aviso depois de salvar)`);
 await fecha();
 // 2) cada janela do app com um aviso qualquer
 const jan=[
  ['janela de endereço (#md)',async()=>{await ir('Inventário','end');await p.evaluate(()=>{view='mapa';RA()});await p.waitForTimeout(400);const q=p.locator('#mp .mq[data-m="s"]:not(.cancelado)').nth(12);await q.scrollIntoViewIfNeeded();if(dev.hasTouch){await q.tap();await p.waitForTimeout(100);await q.tap()}else await q.dblclick();await p.waitForTimeout(700);if(!await p.evaluate(()=>document.getElementById('md').classList.contains('on'))){await p.evaluate(()=>form(D.r[0]));await p.waitForTimeout(400)}return p.evaluate(()=>document.getElementById('md').classList.contains('on'))}],
  ['janela de formulário (#md2)',async()=>{await ir('Inventário','inv');await p.locator('[data-i="new"]').first().click();await p.waitForTimeout(400);return p.evaluate(()=>document.getElementById('md2').classList.contains('on'))}],
  ['confirmação (#md3)',async()=>{p.evaluate(()=>{window._pq=perguntar('Teste de confirmação',{titulo:'Confirmar?'})});await p.waitForTimeout(400);return p.evaluate(()=>document.getElementById('md3')?.classList.contains('on'))}],
  ['tipos (#mdt)',async()=>{await p.evaluate(()=>tiposAbre(false));await p.waitForTimeout(400);return p.evaluate(()=>document.getElementById('mdt')?.classList.contains('on'))}],
  ['câmera (#cam)',async()=>{await ir('Inventário','end');await p.evaluate(()=>{view='mapa';RA()});await p.waitForTimeout(300);const q=p.locator('#mp .mq[data-m="s"]:not(.cancelado)').nth(5);if(dev.hasTouch)await q.tap();else await q.click();await p.waitForTimeout(400);
    await p.locator('#mp [data-m="ft"]').click().catch(()=>{});await p.waitForTimeout(1200);return p.evaluate(()=>!!document.getElementById('cam'))}],
 ];
 for(const [jn,abre] of jan){const aberto=await abre();if(!aberto){ok(false,`${nome}: não consegui abrir ${jn}`);await fecha();continue}
  await p.evaluate(()=>ERR('Não foi salvo: sem permissão para esta alteração.'));await p.waitForTimeout(300);
  v=await visto(p,'sem permissão para esta alteração');ok(!!v,`${nome}: ${jn}: aviso de permissão à vista (${v})`);
  await p.evaluate(()=>ERR(''));await p.waitForTimeout(250);const sumiu=await p.evaluate(()=>!document.querySelector('.erj0'));ok(sumiu,`${nome}: ${jn}: quando o aviso some, a cópia some junto`);
  await fecha()}
 // 3) aviso de alteração ao mesmo tempo (fica até tocar) com janela aberta: tocar na cópia fecha
 if(await p.evaluate(()=>typeof NC_AO_CONFLITO=='function')){
 await ir('Inventário','inv');await p.locator('[data-i="new"]').first().click();await p.waitForTimeout(400);
 await p.evaluate(()=>NC_AO_CONFLITO('projects/x/people/y',[{seg:['nome'],servidor:'A',meu:'B'}]));await p.waitForTimeout(300);
 v=await visto(p,'Outra pessoa alterou');ok(!!v,`${nome}: aviso de conflito à vista dentro da janela (${v})`);
 await p.locator('.erj0').click();await p.waitForTimeout(300);
 ok(await p.evaluate(()=>!window.NC_CONF_ON&&getComputedStyle(document.getElementById('er')).display=='none'&&!document.querySelector('.erj0')),`${nome}: tocar na cópia fecha o aviso de conflito (como tocar no original)`);
 ok(await p.evaluate(()=>document.getElementById('md2').classList.contains('on')),`${nome}: tocar no aviso não fecha a janela nem perde o que foi digitado`);
 await fecha()}else ok(true,`${nome}: (aviso de conflito não existe nesta versão)`);
 // 4) sem janela, página rolada até o fim: aviso preso no alto
 await ir('Inventário','end');await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(300);
 await p.evaluate(()=>ERR('Aviso de teste com a página rolada'));await p.waitForTimeout(300);v=await visto(p,'Aviso de teste com a página rolada');ok(!!v,`${nome}: página rolada, sem janela: aviso preso no alto da tela (${v})`);
 await p.evaluate(()=>{ERR('');scrollTo(0,0)});await p.waitForTimeout(300);
 const pos=await p.evaluate(()=>{ERR('Aviso no topo');const e=document.getElementById('er'),t=document.querySelector('.top');return [Math.round(e.getBoundingClientRect().bottom),Math.round(t.getBoundingClientRect().top)]});
 ok(pos[1]>=pos[0],`${nome}: no alto da página o aviso continua no mesmo lugar de antes, acima do cabeçalho (${pos})`);await p.evaluate(()=>ERR(''));
 // 4b) Escala: janela de Novo turno e pergunta de escalar mesmo assim (teste 4 da Escala)
 if(await p.locator('[data-tab="esc"]').count()||await p.locator('#tabs .gb:text-is("Equipe")').count()){
  await ir('Equipe','esc');await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.locator('[data-e=new]').first().click();await p.waitForTimeout(400);
  await p.locator('[data-m=esave]').first().click();await p.waitForTimeout(400);
  const e1=await visto(p,'Informe pessoa, data e horário de início');ok(!!e1,`${nome}: Escala, Novo turno sem nome: o aviso aparece por cima da janela (${e1||'escondido'})`);
  await p.evaluate(()=>{window.__q=perguntar('• Rita Sales:\n   1. Faltou no último\n\nQuer escalar mesmo assim?',{titulo:'Atenção com Rita Sales',ok:'Escalar mesmo assim'})});await p.waitForTimeout(400);
  await p.evaluate(()=>ERR('Aviso com a pergunta de escalar aberta'));await p.waitForTimeout(300);
  const e2=await visto(p,'Aviso com a pergunta de escalar aberta');ok(!!e2,`${nome}: Escala, pergunta "escalar mesmo assim" aberta: o aviso aparece por cima (${e2||'escondido'})`);
  await fecha();await p.evaluate(()=>ERR(''));await ir('Inventário','inv');
 }
 // 5) sem internet: aviso de internet e aviso do app juntos, nenhum por cima do outro; e dentro da janela
 await ctx.setOffline(true);await p.waitForTimeout(500);await p.evaluate(()=>{const n=document.getElementById('net');if(!n.classList.contains('on')){n.textContent='Sem internet. Pode continuar marcando.';n.classList.add('on')}scrollTo(0,document.body.scrollHeight)});await p.waitForTimeout(300);
 await p.evaluate(()=>ERR('Aviso junto com sem internet'));await p.waitForTimeout(300);
 const a1=await visto(p,'Aviso junto com sem internet'),a2=await p.evaluate(()=>{const n=document.getElementById('net'),r=n.getBoundingClientRect(),e=document.getElementById('er').getBoundingClientRect();return r.bottom<=e.top+1&&r.top>=-1});
 ok(!!a1&&a2,`${nome}: sem internet e página rolada: aviso de internet e aviso do app visíveis, um abaixo do outro`);
 await p.locator('[data-tab="inv"]').count()&&await ir('Inventário','inv');await p.locator('[data-i="new"]').first().click();await p.waitForTimeout(400);await p.evaluate(()=>ERR('Aviso na janela sem internet'));await p.waitForTimeout(300);
 const b1=await visto(p,'Aviso na janela sem internet'),b2=await p.evaluate(()=>{const c=document.querySelector('.netj');if(!c)return false;const r=c.getBoundingClientRect(),t=document.elementFromPoint(r.left+20,r.top+r.height/2);return c.contains(t)});
 ok(!!b1&&b2,`${nome}: janela aberta sem internet: aviso do app e aviso de internet aparecem dentro da janela`);
 await fecha();await ctx.setOffline(false);
 ok(err.length==0,`${nome}: sem erros de página${err.length?': '+err.slice(0,2).join(' | '):''}`);
 await ctx.close()}
const f=R.filter(x=>x.startsWith('FALHOU')).length;console.log(`${R.length-f} ok, ${f} falharam`);await b.close();
