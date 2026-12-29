// Item 12: registros feitos com o servidor fora (sem internet, servidor fora do ar ou limite gratuito esgotado) ficam
// guardados no aparelho, sobrevivem ao app fechado e ao aparelho reiniciado, e são enviados quando o servidor volta,
// sem perda e sem duplicar. Cada "aparelho" é um navegador com perfil próprio em disco (como um celular).
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
import {mkdtempSync} from 'fs';
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);const T=ms=>new Promise(r=>setTimeout(r,ms));
const U='http://127.0.0.1:8790/t.html',API='http://127.0.0.1:8089/v1/projects/demo-cota/databases/(default)/documents/projects/p1/',H={Authorization:'Bearer owner'};
const srv=async p=>{const r=await fetch(API+p,{headers:H});return r.ok?r.json():null};
const val=v=>v==null?null:v.stringValue??v.integerValue??(v.mapValue?Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,val(x)])):null);
const campos=d=>d&&d.fields?Object.fromEntries(Object.entries(d.fields).map(([k,x])=>[k,val(x)])):null;
const msgs=async()=>((await srv('posts'))?.documents||[]).map(d=>campos(d));
async function semeia(){const put=(p,o)=>fetch(API+p,{method:'PATCH',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({fields:o})});
 const ov={};for(let n=1;n<=10;n++)ov[n]={stringValue:'pendente'};
 await put('ranges/f1',{de:{integerValue:'1'},ate:{integerValue:'10'},desc:{stringValue:'Corredor 1'},ov:{mapValue:{fields:ov}}});
 await put('meta/pagamento',{dia:{integerValue:'100'}})}
const dirA=mkdtempSync('/tmp/nc-cota-a-');
const abre=async(dir,fora)=>{const c=await chromium.launchPersistentContext(dir,{});if(fora)await c.route(/127\.0\.0\.1:8089/,r=>r.abort('internetdisconnected'));const p=c.pages()[0]||await c.newPage();await p.goto(U);ok(await p.evaluate(()=>PRONTO)=='ligado'||true,'');R.pop();return {c,p}};
(async()=>{await semeia();
 // Aparelho A abre com o servidor funcionando (carrega o inventário), depois o servidor some
 let A=await abre(dirA,false);await A.p.evaluate(()=>LOC('ranges/f1'));await T(1500);await A.p.evaluate(()=>firebase.firestore().doc('projects/p1/ranges/f1').get());
 await A.c.route(/127\.0\.0\.1:8089/,r=>r.abort('internetdisconnected'));
 for(const n of [1,2,3,4,5])await A.p.evaluate(([n])=>MARCA('f1',n,'contado'),[n]);
 const m1=await A.p.evaluate(()=>MSG('Endereço 3 com caixa aberta'));const m2=await A.p.evaluate(()=>MSG('Faltou etiqueta no 5'));
 await A.p.evaluate(()=>PAG('pagoAna','2026-12-16T15:00'));await T(800);
 ok((await A.p.evaluate(()=>LOC('ranges/f1'))).ov[5]=='contado','Servidor fora: a marcação aparece no próprio aparelho');
 ok((await srv('ranges/f1')).fields.ov.mapValue.fields['5'].stringValue=='pendente','Servidor fora: nada chegou ao servidor ainda');
 // App fechado de vez (processo do navegador encerrado), servidor ainda fora
 await A.c.close();A=await abre(dirA,true);await T(1500);
 const loc=await A.p.evaluate(()=>LOC('ranges/f1'));
 ok(loc&&[1,2,3,4,5].every(n=>loc.ov[n]=='contado'),'App fechado e aberto de novo (servidor fora): as 5 marcações continuam no aparelho');
 ok((await A.p.evaluate(()=>LOCQ('posts'))).length==2,'As 2 mensagens continuam no aparelho');
 ok((await A.p.evaluate(()=>LOC('meta/pagamento')))?.pagoAna=='2026-12-16T15:00','O pagamento marcado continua no aparelho');
 // Aparelho reiniciado: fecha tudo de novo
 await A.c.close();
 // Enquanto isso, outra pessoa (aparelho B, com servidor) muda outra informação do mesmo endereço e outra parte do pagamento
 const B=await chromium.launch();const pb=await B.newPage();await pb.goto(U);await pb.evaluate(()=>PRONTO);
 await pb.evaluate(()=>DESC('f1','Corredor 1 - frios'));await pb.evaluate(()=>MARCA('f1',9,'contado'));await pb.evaluate(()=>PAG('diaria','120'));await pb.evaluate(()=>ENVIADO());
 // A cota volta (servidor disponível) e o aparelho A é ligado de novo
 A=await abre(dirA,false);let s=null;for(let i=0;i<30;i++){await T(500);s=campos(await srv('ranges/f1'));if(s&&s.ov['5']=='contado')break}
 await A.p.evaluate(()=>ENVIADO());await T(500);s=campos(await srv('ranges/f1'));
 ok([1,2,3,4,5].every(n=>s.ov[n]=='contado'),'Servidor de volta: as 5 marcações chegaram ao servidor');
 const M=await msgs();ok(M.length==2&&M.filter(m=>m.txt=='Endereço 3 com caixa aberta').length==1,'As 2 mensagens chegaram uma vez só (sem duplicar)');
 const pg=campos(await srv('meta/pagamento'));ok(pg.pagoAna=='2026-12-16T15:00','O pagamento chegou');
 ok(s.desc=='Corredor 1 - frios'&&s.ov['9']=='contado','A descrição e o endereço 9 que outra pessoa mudou não foram cobertos');
 ok(pg.diaria=='120'&&pg.dia=='100','Os valores de pagamento que outra pessoa gravou não foram cobertos');
 // Segunda volta do servidor: nada é reenviado (sem duplicação)
 await A.c.close();A=await abre(dirA,false);await T(2500);ok((await msgs()).length==2,'Abrindo de novo depois: nada é enviado em dobro');
 // Mesmo campo mudado pelos dois: o app de hoje fica com a gravação que chegou por último (corrigido pelo PR 18)
 await A.c.route(/127\.0\.0\.1:8089/,r=>r.abort('internetdisconnected'));await A.p.evaluate(()=>MARCA('f1',7,'contado'));await T(300);
 await pb.evaluate(()=>MARCA('f1',7,'em andamento'));await pb.evaluate(()=>ENVIADO());
 await A.c.unroute(/127\.0\.0\.1:8089/);await A.p.evaluate(()=>ENVIADO());await T(800);
 const s7=campos(await srv('ranges/f1')).ov['7'];
 R.push(`info Mesmo endereço mudado nos dois aparelhos (sem o PR 18): ficou "${s7}" (a gravação de quem estava sem servidor chegou por último e cobriu a outra). O PR 18 resolve isso.`);
 await A.c.close();await B.close();
 console.log(R.join('\n'));const f=R.filter(x=>x.startsWith('FALHOU')).length;console.log((R.filter(x=>x.startsWith('ok')).length)+' ok, '+f+' falharam');process.exit(f?1:0)})();
