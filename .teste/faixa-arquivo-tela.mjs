import {createRequire} from 'module';const {chromium}=createRequire(import.meta.url)('playwright');
// Item 9: testa na tela (banco falso) arquivar, restaurar e importar trocando. Antes: bash .teste/montar.sh
const b=await chromium.launch();const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);const errs=[];const SH=process.env.SH;
async function abre(w,h){const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1800);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(1500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()=='Endereços');if(x)x.click()});await p.waitForTimeout(600);return p}
const st=p=>p.evaluate(()=>{const k=[...NC_ST.keys()];return {r:k.filter(x=>/\/ranges\//.test(x)).length,arqST:k.filter(x=>/\/ranges\//.test(x)&&NC_ST.get(x).arq===true).length,log:k.filter(x=>/\/arquivo\//.test(x)).map(x=>NC_ST.get(x)),fotos:k.filter(x=>/\/fotos\//.test(x)).length,D:D.r.length,A:(D.arq||[]).length}});
for(const [w,h,n] of [[1366,800,'nb'],[390,844,'cel']]){
const p=await abre(w,h);
const rid=await p.evaluate(()=>{const x=D.r[0];x.ov=Object.assign({},x.ov,{[x.a]:'contado',[x.a+1]:'contagem'});x.resp='Ana';save();RT();RS();
 NC_ST.set('projects/'+D.id+'/fotos/f1',{rid:x.id,n:x.a,area:x.area,img:'data:image/jpeg;base64,AAAA',by:'u1',nm:'Naiane',at:new Date().toISOString()});NC_FIRE();return x.id});
await p.waitForTimeout(800);const s0=await st(p);
await p.locator('#tbd tr[data-id]').first().click();await p.waitForTimeout(400);
ok(await p.locator('#md [data-a="dl"]').innerText()=='Arquivar',n+': botão agora é Arquivar');
if(n=='nb')await p.screenshot({path:'/tmp/nc-teste/fotos/i9b-form-'+n+'.png'});
await p.locator('#md [data-a="dl"]').click();await p.waitForTimeout(400);
await p.screenshot({path:'/tmp/nc-teste/fotos/i9b-arq-'+n+'.png'});
const txt=await p.evaluate(()=>document.getElementById('md3').innerText);ok(/nada é apagado/.test(txt)&&/1 contado, 1 em contagem/.test(txt),n+': confirmação explica e mostra a situação');
await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(300);
ok(await p.evaluate(()=>document.getElementById('md3').classList.contains('on')),n+': sem motivo não arquiva (janela continua)');
ok((await st(p)).D==s0.D,n+': sem motivo nada mudou');
await p.fill('#q-mot','Faixa cadastrada em duplicidade');await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(1500);
let s1=await st(p);ok(s1.D==s0.D-1&&s1.A==s0.A+1,n+': faixa saiu da lista e foi para Arquivadas');
ok(s1.r==s0.r,n+': nenhum registro apagado do banco ('+s1.r+' faixas)');ok(s1.arqST==1,n+': marcada como arquivada no banco');
ok(s1.log.length==1&&s1.log[0].acao=='arquivar'&&s1.log[0].mot=='Faixa cadastrada em duplicidade'&&s1.log[0].uid,n+': registro de quem arquivou, com motivo');
ok(s1.fotos==s0.fotos,n+': fotos preservadas');
const guard=await p.evaluate(id=>{const x=NC_ST.get('projects/'+D.id+'/ranges/'+id);return x.resp=='Ana'&&x.ov[x.a]=='contado'&&x.qm&&x.arqMot},rid);ok(guard,n+': situações, responsável e horários continuam na faixa');
const cards=await p.evaluate(()=>document.getElementById('cards').innerText);ok(!/1 de 138/.test(cards),n+': totais não contam a faixa arquivada');
await p.evaluate(()=>{const m=document.getElementById('mais');m.open=true});await p.waitForTimeout(200);
await p.locator('#arqv').click();await p.waitForTimeout(500);
await p.screenshot({path:'/tmp/nc-teste/fotos/i9b-lista-'+n+'.png'});
const lt=await p.evaluate(()=>document.getElementById('fm').innerText);ok(/Motivo: Faixa cadastrada em duplicidade/.test(lt),n+': lista de arquivadas mostra motivo e quem');
await p.locator('[data-a="arqr"]').first().click();await p.waitForTimeout(400);
await p.fill('#q-mot','Arquivada por engano');await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(1500);
const s2=await st(p);ok(s2.D==s0.D&&s2.A==s0.A,n+': restaurada, volta para a lista');ok(s2.r==s0.r,n+': restaurar não duplicou ('+s2.r+' faixas)');
ok(await p.evaluate(id=>D.r.filter(x=>x.id==id).length==1,rid),n+': mesma faixa (mesmo código), uma vez só');
ok(s2.log.length==2&&s2.log.some(l=>l.acao=='restaurar'&&l.mot=='Arquivada por engano'),n+': registro de quem restaurou, com motivo');
ok(await p.evaluate(id=>{const x=NC_ST.get('projects/'+D.id+'/ranges/'+id);return x.arq===false&&x.resp=='Ana'&&x.ov[x.a]=='contado'},rid),n+': voltou com tudo igual');
ok(await p.evaluate(id=>!!FOTOS[id+':'+D.r.find(x=>x.id==id).a],rid),n+': foto do endereço aparece de novo');
if(n=='nb'){
 // importar trocando: arquiva em vez de apagar
 await p.evaluate(()=>{document.getElementById('md').classList.remove('on')});
 const s3=await st(p);const nLoja=await p.evaluate(()=>D.r.filter(x=>x.area=='Loja').length);
 await p.evaluate(()=>{const m=document.getElementById('mais');m.open=true});await p.locator('#im').click();await p.waitForTimeout(400);
 await p.fill('#imt','500\t510\tCorredor novo\tCorredor');await p.evaluate(()=>impPrev&&impPrev());
 const lab=await p.evaluate(()=>document.getElementById('fm').innerText);ok(/Arquivar os endereços atuais/.test(lab),'importar: opção diz Arquivar (não Apagar)');
 await p.check('#imr');await p.locator('[data-a="imp"]').click();await p.waitForTimeout(400);await p.fill('#q-mot','Novo layout da loja');await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(2000);
 const s4=await st(p);ok(s4.r==s3.r+1,'importar trocando: nenhuma faixa apagada do banco');ok(s4.A==s3.A+nLoja,'importar trocando: '+nLoja+' faixas de Loja arquivadas');
 ok(s4.log.length==s3.log.length+nLoja,'importar trocando: um registro por faixa arquivada');
 ok(await p.evaluate(()=>D.r.filter(x=>x.area=='Estoque').length>0),'importar trocando: Estoque não foi afetado');
 for(const nv of [3,2,1]){await p.evaluate(v=>{window.NC_NIVEL=v;perm()},nv);
 const r=await p.evaluate(()=>{form(D.r[0]);const t=document.querySelector('#md [data-a="dl"]');document.getElementById('md').classList.remove('on');return {arq:!!t,lista:getComputedStyle(document.getElementById('arqv')).display!='none'}});
 ok(nv==3?(r.arq&&r.lista):(!r.arq&&!r.lista),'nível '+nv+(nv==3?': vê Arquivar e Arquivadas':': não vê Arquivar nem Arquivadas'))}}
await p.close()}
await b.close();console.log(R.join('\n'));console.log(errs.length?errs:'sem erros de página');
