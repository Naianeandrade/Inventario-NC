import {createRequire} from 'module';const {chromium}=createRequire(import.meta.url)('playwright');
// Item 10: testa na tela (banco falso) arquivar, abrir só leitura, revisar e restaurar inventário. Antes: bash .teste/montar.sh
const b=await chromium.launch();const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);const errs=[];const F=process.env.FOTOS||'/tmp/nc-teste/fotos';
async function abre(w,h){const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1800);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(1500);
await p.evaluate(()=>{SEED();NC_ST.set('projects/p2',{nome:'Loja Centro',data:'2026-12-20',ts:Date.now()+5});NC_ST.set('projects/p2/ranges/q1',{a:1,b:5,area:'Loja',desc:'Corredor A',tipo:'Corredor',sit:'ativo',cont:'pendente',canc:'',resp:'',lado:''});NC_FIRE()});await p.waitForTimeout(1500);return p}
const cnt=p=>p.evaluate(()=>{const k=[...NC_ST.keys()],pid=(window.__pid=window.__pid||D.id);const sub=k.filter(x=>x.indexOf('projects/'+pid+'/')==0&&!/meta\/progresso$/.test(x));/* a linha de andamento é recriada sozinha */
 const ppl=sub.filter(x=>/\/people\//.test(x)).map(x=>NC_ST.get(x));return {pid,sub:sub.length,ranges:sub.filter(x=>/\/ranges\//.test(x)).length,ppl:ppl.length,pagos:ppl.filter(x=>x.pago).length,pend:ppl.filter(x=>!x.pago).length,
 proj:NC_ST.get('projects/'+pid),log:k.filter(x=>/^arquivo_inv\//.test(x)).map(x=>NC_ST.get(x)),pessoas:k.filter(x=>/^pessoas\//.test(x)).length,p2:k.filter(x=>x.indexOf('projects/p2/')==0).length,opts:[...document.querySelectorAll('#pj option')].map(o=>o.textContent)}});
for(const [w,h,n] of [[1366,800,'nb'],[390,844,'cel']]){
const p=await abre(w,h);const s0=await cnt(p);
ok(s0.ppl==10&&s0.pagos==2,n+': inventário de exemplo com 10 inventariantes (2 pagos)');
await p.screenshot({path:F+'/i10-antes-'+n+'.png'});
ok(await p.evaluate(()=>document.getElementById('pd').title=='Arquivar inventário'),n+': botão do cabeçalho agora é Arquivar inventário');
await p.locator('#pd').click();await p.waitForTimeout(400);
await p.screenshot({path:F+'/i10-arq-'+n+'.png'});
const txt=await p.evaluate(()=>document.getElementById('md3').innerText);ok(/Nada é apagado/.test(txt)&&/pagamentos feitos e pendentes/.test(txt),n+': confirmação explica o que fica guardado');
await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(300);ok(await p.evaluate(()=>document.getElementById('md3').classList.contains('on')),n+': sem motivo não arquiva');
await p.fill('#q-mot','Inventário encerrado e pago');await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(1800);
const s1=await cnt(p);
ok(s1.proj&&s1.proj.arq===true&&s1.proj.arqMot=='Inventário encerrado e pago'&&s1.proj.arqPor,n+': marcado como arquivado, com quem e motivo');
ok(s1.sub==s0.sub&&s1.ranges==s0.ranges&&s1.ppl==s0.ppl&&s1.pagos==s0.pagos&&s1.pend==s0.pend,n+': nada apagado (faixas, inventariantes, pagos e pendentes iguais)');
ok(s1.proj.nome==s0.proj.nome&&s1.proj.data==s0.proj.data,n+': nome e data preservados');
ok(s1.log.length==1&&s1.log[0].acao=='arquivar'&&s1.log[0].mot=='Inventário encerrado e pago',n+': registro do arquivamento');
ok(!s1.opts.some(o=>/Serrano/.test(o))&&s1.opts.some(o=>/Loja Centro/.test(o)),n+': sai da lista de inventários ativos; o outro continua');
ok(s1.pessoas==s0.pessoas&&s1.p2==s0.p2,n+': Cadastro Geral e o outro inventário não mudaram');
ok(await p.evaluate(()=>getComputedStyle(document.getElementById('pav')).display!='none'&&/1/.test(document.getElementById('pavn').textContent)),n+': botão Arquivados (1) para o Administrador');
await p.locator('#pav').click();await p.waitForTimeout(600);
await p.screenshot({path:F+'/i10-lista-'+n+'.png'});
let lt=await p.evaluate(()=>document.getElementById('fm').innerText);ok(/Motivo: Inventário encerrado e pago/.test(lt)&&/Revisar até/.test(lt),n+': lista mostra motivo e prazo de revisão');
await p.locator('[data-a="inva"]').click();await p.waitForTimeout(1800);
const ro=await p.evaluate(()=>({d:D&&D.arqInv===true,pode:PODE(2),tag:document.getElementById('pjst').textContent,pd:getComputedStyle(document.getElementById('pd')).display}));
ok(ro.d&&!ro.pode&&/Arquivado/.test(ro.tag)&&ro.pd=='none',n+': Administrador abre o arquivado só para leitura');
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()=='Pagamentos');if(x)x.click()});await p.waitForTimeout(1200);
await p.screenshot({path:F+'/i10-pag-'+n+'.png'});
const pg=await p.evaluate(()=>document.getElementById('v-pag').innerText);ok(/Ana Souza/.test(pg)&&/Pago/.test(pg),n+': Pagamentos do arquivado aparecem (feitos e pendentes)');
if(n=='nb'){
 const rel=await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()=='Relatórios');if(x)x.click();return 1});await p.waitForTimeout(1000);
 ok(/Ana Souza|Pagamento|pago/i.test(await p.evaluate(()=>document.getElementById('v-rel').innerText)),'Relatórios do arquivado abrem');
 // prazo vencido e revisão
 await p.evaluate(()=>{const k='projects/'+window.__pid;const o=NC_ST.get(k);o.arqEm=new Date(Date.now()-400*864e5).toISOString();NC_ST.set(k,o);NC_FIRE()});await p.waitForTimeout(1200);
 ok(await p.evaluate(()=>/1 para revisar/.test(document.getElementById('pavn').textContent)),'prazo vencido: aviso "1 para revisar" no botão');
 await p.locator('#pav').click();await p.waitForTimeout(500);lt=await p.evaluate(()=>document.getElementById('fm').innerText);ok(/Prazo de revisão vencido/.test(lt),'prazo vencido aparece na lista');
 await p.screenshot({path:F+'/i10-vencido-nb.png'});
 await p.locator('[data-a="invv"]').click();await p.waitForTimeout(300);await p.fill('#q-mot','Manter por exigência fiscal');await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(1500);
 let s2=await cnt(p);ok(s2.proj.revEm&&s2.proj.revMot=='Manter por exigência fiscal'&&s2.proj.arq===true,'marcar revisado: guarda quem, quando e resultado; continua arquivado');
 ok(s2.log.some(l=>l.acao=='revisar'),'registro da revisão');ok(await p.evaluate(()=>!/para revisar/.test(document.getElementById('pavn').textContent)),'depois de revisado o aviso some');
 await p.fill('#invm','24');await p.locator('[data-a="invm"]').click();await p.waitForTimeout(800);
 ok(await p.evaluate(()=>{const c=NC_ST.get('config/retencao');return c&&c.meses==24}),'prazo configurável (24 meses salvo)');
 ok(s2.sub==s0.sub,'nada apagado depois de vencer o prazo');
 await p.fill('#invm','0');await p.locator('[data-a="invm"]').click();await p.waitForTimeout(400);ok(/1 a 120/.test(await p.evaluate(()=>document.getElementById('inverr').textContent)),'prazo inválido recusado');
}
if(!(await p.evaluate(()=>document.getElementById('md').classList.contains('on')))){await p.locator('#pav').click();await p.waitForTimeout(500)}
await p.locator('[data-a="invr"]').click();await p.waitForTimeout(400);await p.fill('#q-mot','Precisa conferir pagamentos');await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(1800);
const s3=await cnt(p);
ok(s3.proj.arq===false&&s3.proj.volMot=='Precisa conferir pagamentos',n+': restaurado, com quem e motivo');
ok(s3.sub==s0.sub&&s3.ppl==s0.ppl&&s3.pagos==s0.pagos&&s3.pend==s0.pend,n+': restaurar não duplicou nem mudou pagamentos');
ok(s3.opts.filter(o=>/Serrano/.test(o)).length==1,n+': volta uma vez só na lista');
ok(s3.log.some(l=>l.acao=='restaurar'),n+': registro da restauração');
ok(await p.evaluate(()=>PODE(2)),n+': volta a poder editar');
if(n=='nb'){await p.locator('#pd').click();await p.waitForTimeout(300);await p.fill('#q-mot','teste níveis');await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(1500);
 for(const nv of [3,2,1]){await p.evaluate(v=>{window.NC_NIVEL=v;build();RA();perm()},nv);await p.waitForTimeout(300);
  const r=await p.evaluate(()=>({pd:getComputedStyle(document.getElementById('pd')).display,pav:getComputedStyle(document.getElementById('pav')).display,op:[...document.querySelectorAll('#pj option')].some(o=>/Serrano/.test(o.textContent)),D:D&&D.arq===true}));
  ok(r.pd=='none'&&r.pav=='none'&&!r.op&&!r.D,'nível '+nv+': não vê Arquivar, Arquivados nem o inventário arquivado')}}
await p.close()}
await b.close();console.log(R.join('\n'));console.log(errs.length?errs:'sem erros de página');
