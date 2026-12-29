// Item 12: painel de consumo do Firebase (só Administrador), avisos 50/75/90%. Banco falso (.teste/fake.js).
// Uso: bash .teste/montar.sh && node .teste/uso-tela.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();
async function abre(nv){const p=await b.newPage({viewport:{width:1366,height:800}});const err=[];p.on('pageerror',e=>err.push(e.message));
 await p.goto('http://localhost:8766/index.html?nv='+nv);await p.waitForTimeout(1500);
 await p.getByText('Carregar exemplo').first().click().catch(()=>{});await p.waitForTimeout(600);await p.evaluate(()=>{try{window.SEED&&SEED()}catch(e){}});await p.waitForTimeout(800);return {p,err}}
const aba=async(p,g,t)=>{await p.click(`#tabs .gb:text-is("${g}")`);await p.waitForTimeout(200);await p.click(`[data-tab="${t}"]`);await p.waitForTimeout(600)};
const poe=(p,v)=>p.evaluate(v=>{const d=NC_USO.dia();NC_ST.set('uso/'+d,Object.assign({m:d.slice(0,7)},v));NC_FIRE()},v);
const toasts=p=>p.evaluate(()=>window.__T||[]);
const espia=p=>p.evaluate(()=>{window.__T=[];const e=document.getElementById('er');new MutationObserver(()=>{const x=e.textContent;if(x&&window.__T.at(-1)!==x)window.__T.push(x)}).observe(e,{subtree:true,childList:true,characterData:true})});
// Administrador
let {p,err}=await abre(4);await p.evaluate(()=>localStorage.clear());await espia(p);
await aba(p,'Equipe','eq');
ok(await p.locator('#cnbox').count()==1,'Administrador vê o painel "Consumo do Firebase" na aba Equipe');
const tx=await p.locator('#cnbox').innerText();
ok(/Estimado pelos aparelhos/.test(tx)&&/só o Administrador vê/.test(tx),'O painel diz que os valores são estimados e que só o Administrador vê');
ok(/Leituras/.test(tx)&&/Gravações/.test(tx)&&/Exclusões/.test(tx)&&/Dados enviados/.test(tx),'Mostra leituras, gravações, exclusões e dados enviados');
ok(/console do Firebase/.test(tx),'Indica onde ver o número oficial (console do Firebase)');
ok(await p.locator('#cnav').count()==0,'Sem consumo: nenhum aviso');
await poe(p,{l:26000,g:100,e:0,b:0});await p.waitForTimeout(500);
let T=await toasts(p);ok(T.some(x=>/52% das leituras/.test(x)&&/estimado/.test(x)),'50%: aviso rápido (estimado) ao Administrador');
ok(await p.locator('#cnav').count()==0,'50%: sem faixa fixa (só aviso rápido)');
ok(/Acima de 50%/.test(await p.locator('#cnbox').innerText()),'50%: barra marca "Acima de 50%"');
await poe(p,{l:38000,g:100,e:0,b:0});await p.waitForTimeout(500);
ok(await p.locator('#cnav').count()==1&&!(await p.locator('#cnav.v9').count()),'75%: faixa laranja no topo da aba Equipe');
ok(/76% das leituras de hoje \(estimado\)/.test(await p.locator('#cnav').innerText()),'75%: faixa diz o valor e "(estimado)"');
await poe(p,{l:45600,g:100,e:0,b:0});await p.waitForTimeout(500);
ok(await p.locator('#cnav.v9').count()==1,'90%: faixa vermelha');
T=await toasts(p);ok(T.some(x=>/76%/.test(x))&&T.some(x=>/91%/.test(x)),'75% e 90%: aviso rápido em cada nível');
const n1=T.length;await poe(p,{l:45700,g:100,e:0,b:0});await p.waitForTimeout(500);
ok((await toasts(p)).length==n1,'O mesmo nível não avisa de novo no mesmo dia');
await poe(p,{l:100,g:100,e:0,b:Math.round(7.7*1073741824)});await p.waitForTimeout(500);
ok(/dados enviados no mês/.test(await p.locator('#cnav').innerText()),'Dados enviados no mês também geram aviso (77%)');
ok((await p.locator('#cnbox [data-usocon]').count())==1,'Botão "Abrir console do Firebase"');
ok(await p.evaluate(()=>/<img|onerror/.test(document.querySelector('#cnbox').innerHTML))==false,'Painel só mostra números (nada vindo de texto de usuário)');
await aba(p,'Inventário','pn');ok(await p.locator('#cnbox:visible,#cnav:visible').count()==0,'Fora da aba Equipe o painel não aparece');
ok(!err.length,'Sem erros na tela (Administrador)'+(err.length?': '+err.join(' | '):''));await p.close();
// Outros níveis
for(const nv of [1,2,3]){({p,err}=await abre(nv));await p.evaluate(()=>localStorage.clear());await espia(p);
 await poe(p,{l:46000,g:100,e:0,b:0});
 try{await aba(p,'Equipe','eq')}catch(e){}
 ok(await p.locator('#cnbox,#cnav').count()==0,'Nível '+nv+': não vê painel nem faixa');
 ok(!(await toasts(p)).some(x=>/Consumo/.test(x)),'Nível '+nv+': não recebe aviso de consumo');
 ok(!err.length,'Sem erros na tela (nível '+nv+')'+(err.length?': '+err.join(' | '):''));await p.close()}
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
