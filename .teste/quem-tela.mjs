// Item 5: quem marcou cada endereço. Banco falso (.teste/fake.js). Uso: bash .teste/montar.sh && node .teste/quem-tela.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(900);
await p.evaluate(()=>{D.r.push({id:'fxq',area:'Loja',a:901,b:905,desc:'Teste',tipo:'Setor',sit:'ativo',cont:'pendente',canc:'',resp:'',lado:''});save()});await p.waitForTimeout(1200);
const x0=await p.evaluate(()=>{area='Loja';view='mapa';const x=D.r.find(r=>r.id=='fxq');selX=x.id;selN=x.a;return {id:x.id,n:x.a,path:'projects/'+D.id+'/ranges/'+x.id}});
// marcar pelo próprio quadro de situação (como a pessoa faz)
await p.evaluate(()=>pickAddr());await p.waitForTimeout(300);
await p.click('[data-a="pk"][data-v="contado"]');await p.waitForTimeout(1200);
const d=await p.evaluate(pa=>NC_ST.get(pa),x0.path);
ok(d.qmu&&d.qmu.u1&&d.qmu.u1[x0.n]&&d.qmu.u1[x0.n].st=='contado','Marcação gravada na parte da própria conta: qmu.u1.'+x0.n+' = '+JSON.stringify(d.qmu&&d.qmu.u1&&d.qmu.u1[x0.n]));
ok(d.qm&&d.qm[x0.n]&&d.qm[x0.n].st=='contado','Hora da marcação continua em qm (linha de andamento)');
ok(Object.keys(d.qmu||{}).length==1,'Nenhuma outra conta foi mexida');
await p.evaluate(()=>pickAddr());await p.waitForTimeout(300);
const txt=await p.evaluate(()=>document.querySelector('.ctq')?.innerText||'');ok(/por Naiane/.test(txt),'Quadro do endereço mostra "por Naiane": '+txt.replace(/\s+/g,' '));
await p.keyboard.press('Escape');
// registro antigo (sem qmu) continua mostrando o nome guardado
await p.evaluate(pa=>{const v=NC_ST.get(pa);const n=v.a+1;v.ov=Object.assign({},v.ov,{[n]:'contado'});v.qm=Object.assign({},v.qm,{[n]:{st:'contado',em:new Date().toISOString(),ini:'',por:'Bia Antiga'}});NC_FIRE()},x0.path);await p.waitForTimeout(500);
await p.evaluate(n=>{selN=n;pickAddr()},x0.n+1);await p.waitForTimeout(300);
{const tA=await p.evaluate(()=>document.querySelector('.ctq')?.innerText||'');ok(/por Bia Antiga \(registro antigo, não conferido\)/.test(tA),'Registro antigo (sem a parte da conta) mostra o nome guardado com a marca "registro antigo, não conferido": '+tA.replace(/\s+/g,' '));}
await p.keyboard.press('Escape');
// nome falso em qm não engana quando há qmu: vale a conta que marcou
await p.evaluate(([pa,n])=>{const v=NC_ST.get(pa);v.qm[n].por='Nome Falso';NC_FIRE()},[x0.path,x0.n]);await p.waitForTimeout(500);
await p.evaluate(n=>{selN=n;pickAddr()},x0.n);await p.waitForTimeout(300);
const t2=await p.evaluate(()=>document.querySelector('.ctq')?.innerText||'');ok(/por Naiane/.test(t2)&&!/Nome Falso/.test(t2),'Nome escrito à mão em qm não aparece: vale a conta conferida');
await p.keyboard.press('Escape');
// marcar vários de uma vez (seleção múltipla) grava tudo na própria parte
await p.evaluate(()=>{const x=D.r.find(r=>r.id==selX);x.cont='contado';save()});await p.waitForTimeout(1200);
const d2=await p.evaluate(pa=>NC_ST.get(pa),x0.path);const nOk=Object.keys(d2.qmu.u1||{}).length;
ok(nOk>=2&&Object.keys(d2.qmu).length==1,'Mudança da faixa inteira: '+nOk+' endereços na parte da própria conta, nenhuma outra conta mexida');
ok(!err.length,'Sem erros na tela'+(err.length?': '+err.join(' | '):''));
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
