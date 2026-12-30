// Falhas do iPhone em Endereços: tela parada, sem zoom do duplo toque, foto no endereço certo. Banco falso (.teste/fake.js).
// Uso: node iphone-tela.mjs [porta]   (iPhone e Android simulados no Chromium; notebook)
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium,devices}=require('playwright');
const PORTA=process.argv[2]||'8766',URL=`http://localhost:${PORTA}/index.html`;const R=[];const ok=(c,m)=>{R.push((c?'ok  ':'FALHOU ')+m);console.log((c?'ok  ':'FALHOU ')+m)};
const b=await chromium.launch();
const APAR=[['iPhone (simulado)',devices['iPhone 13']],['Android (simulado)',devices['Pixel 7']],['notebook',{viewport:{width:1366,height:800}}],['tablet Samsung em pé',devices['Galaxy Tab S9']],['tablet Samsung deitado',devices['Galaxy Tab S9 landscape']]];
for(const [nome,dev] of APAR){
 const ctx=await b.newContext(dev);const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));
 await p.goto(URL);await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(900);
 await p.click('#tabs .gb:text-is("Inventário")');await p.waitForTimeout(300);await p.click('[data-tab="end"]');await p.waitForTimeout(700);
 await p.evaluate(()=>{view='mapa';RA()});await p.waitForTimeout(600);
 const toque=async loc=>{if(dev.hasTouch)await loc.tap();else await loc.click()};
 const mq=n=>p.locator(`#mp .mq[data-m="s"]:not(.cancelado)`).nth(n);
 // 1) toque simples num endereço lá embaixo: a tela não sai do lugar
 await mq(30).scrollIntoViewIfNeeded();await p.evaluate(()=>window.scrollBy(0,40));await p.waitForTimeout(300);
 const y0=await p.evaluate(()=>scrollY),t0=await mq(30).evaluate(e=>e.getBoundingClientRect().top);
 await toque(mq(30));await p.waitForTimeout(1200);
 const y1=await p.evaluate(()=>scrollY),t1=await mq(30).evaluate(e=>e.getBoundingClientRect().top);
 ok(Math.abs(t1-t0)<=2,`${nome}: toque simples não mexe a tela (endereço ficou a ${Math.round(t1-t0)} px do lugar; rolagem ${Math.round(y0)} → ${Math.round(y1)})`);
 // 2) outro endereço com quadro de altura diferente: a grade continua no lugar
 const t2a=await mq(12).evaluate(e=>e.getBoundingClientRect().top);await toque(mq(12));await p.waitForTimeout(1000);const t2b=await mq(12).evaluate(e=>e.getBoundingClientRect().top);
 ok(Math.abs(t2b-t2a)<=2,`${nome}: trocar de endereço não empurra a grade (${Math.round(t2b-t2a)} px)`);
 // 3) duplo toque abre a escolha da situação e não dá zoom; pinça continua liberada
 const ta=await mq(12).evaluate(e=>getComputedStyle(e).touchAction);const vp=await p.evaluate(()=>document.querySelector('meta[name=viewport]').content);
 ok(ta=='manipulation'&&!/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\D|$)/.test(vp),`${nome}: duplo toque sem zoom (touch-action ${ta}); zoom de pinça continua permitido (viewport "${vp}")`);
 await toque(mq(12));await p.waitForTimeout(120);await toque(mq(12));await p.waitForTimeout(800);
 const md=await p.evaluate(()=>document.getElementById('md').classList.contains('on')&&/Endereço/.test(document.getElementById('fm').innerText));
 ok(md,`${nome}: duplo toque continua abrindo a escolha da situação`);
 if(md){const n=await p.evaluate(()=>selN);const y2=await p.evaluate(()=>scrollY);await p.locator('#fm .pkb').nth(1).click();await p.waitForTimeout(900);
  const st=await p.evaluate(n=>{const x=D.r.find(r=>r.id==selX)||{};return (x.ov||{})[n]},n);
  ok(st=='contagem',`${nome}: situação escolhida foi gravada (endereço ${n} = ${st})`);const t3=await mq(12).evaluate(e=>e.getBoundingClientRect().top);
  ok(Math.abs(t3-t2b)<=2,`${nome}: depois de mudar a situação, a grade continua no lugar (${Math.round(t3-t2b)} px)`)}
 // 4) Seleção ativa: marcar e desmarcar não empurra a grade; visual igual ao de antes
 await p.locator('#mp [data-m="mt"]').click();await p.waitForTimeout(500);
 const s0=await mq(20).evaluate(e=>e.getBoundingClientRect().top);await toque(mq(20));await p.waitForTimeout(500);const s1=await mq(20).evaluate(e=>e.getBoundingClientRect().top);
 await toque(mq(20));await p.waitForTimeout(500);const s2=await mq(20).evaluate(e=>e.getBoundingClientRect().top);
 ok(Math.abs(s1-s0)<=2&&Math.abs(s2-s0)<=2,`${nome}: Seleção ativa: marcar o 1º e desmarcar não pulam a grade (${Math.round(s1-s0)} / ${Math.round(s2-s0)} px)`);
 const card=await p.evaluate(()=>({aviso:!!document.querySelector('#mp .dcsel')||/Seleção ativa: os toques marcam/.test(document.querySelector('#mp').innerText),etq:!!document.querySelector('#mp [data-m="mlb"]')}));
 ok(!card.aviso&&!card.etq,`${nome}: Seleção ativa com o visual de antes (sem aviso novo; Etiquetas só aparece com endereço marcado)`);
 await toque(mq(21));await toque(mq(22));await p.waitForTimeout(400);
 await p.locator('#mp [data-m="ma"][data-v="contado"]').click().catch(()=>{});await p.waitForTimeout(600);
 const vi=await p.evaluate(()=>{const L=ML().L.filter(e=>e.s!="cancelado");return [L[21],L[22]].map(e=>e.s)});ok(vi.every(v=>v=='contado'),`${nome}: Seleção ativa continua mudando vários de uma vez (${vi.join(', ')})`);
 await p.locator('#mp [data-m="mt"]').click();await p.waitForTimeout(500);
 // 5) foto: cada endereço recebe a sua foto, trocando de endereço sem fechar o app
 await p.evaluate(()=>{window.NC_FOTO=async()=>{const c=document.createElement('canvas');c.width=320;c.height=240;const g=c.getContext('2d');g.fillStyle='#'+Math.floor(Math.random()*0xffffff).toString(16).padStart(6,'0');g.fillRect(0,0,320,240);return {d:c.toDataURL('image/jpeg',.8),by:'t',nm:'Teste'}}});
 const fotoEm=async k=>{await toque(mq(k));await p.waitForTimeout(500);const alvo=await p.evaluate(()=>({id:selX,n:selN}));await p.locator('#mp [data-m="ft"]').click();await p.waitForTimeout(900);
  const md=p.locator('#md.on [data-a="cx"], #md.on button:has-text("Fechar")');if(await md.count())await md.first().click().catch(()=>{});await p.keyboard.press('Escape').catch(()=>{});await p.waitForTimeout(300);return alvo};
 const A=await fotoEm(3),B=await fotoEm(7),C=await fotoEm(9);
 const tem=await p.evaluate(L=>L.map(a=>((FOTOS[a.id+':'+a.n])||[]).length),[A,B,C]);
 ok(tem.every(n=>n>=1),`${nome}: foto ficou em cada endereço escolhido (${[A,B,C].map((a,i)=>a.n+': '+tem[i]).join(', ')})`);
 const total=await p.evaluate(()=>Object.values(FOTOS).reduce((s,l)=>s+l.length,0));ok(total==3,`${nome}: nenhuma foto foi para endereço errado ou repetida (${total} fotos no total)`);
 ok(err.length==0,`${nome}: sem erros de página${err.length?': '+err.slice(0,2).join(' | '):''}`);
 await p.screenshot({path:`/tmp/ip/${nome.replace(/\W+/g,'-')}-${PORTA}.png`});await ctx.close()}
const f=R.filter(x=>x.startsWith('FALHOU')).length;console.log(`${R.length-f} ok, ${f} falharam`);await b.close();
