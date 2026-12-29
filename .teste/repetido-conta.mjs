// Item 13 (decisão da Nai): endereço repetido entra UMA vez nos indicadores (área, lado e número); conflito de situação aparece no aviso.
// Uso: bash .teste/montar.sh && node .teste/repetido-conta.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(800);
await p.click('#tabs .gb:text-is("Inventário")');await p.waitForTimeout(200);await p.click('[data-tab="end"]');await p.waitForTimeout(400);await p.evaluate(()=>{area='Loja';RA()});
const base=await p.evaluate(()=>{const k=[...NC_ST.keys()].find(k=>/\/ranges\//.test(k));return k.split('/').slice(0,-1).join('/')});
const poe=(id,o)=>p.evaluate(([k,o])=>{NC_ST.set(k,Object.assign({tipo:'Corredor',sit:'ativo',cont:'pendente',canc:'',resp:''},o));NC_FIRE()},[base+'/'+id,o]);
const num=()=>p.evaluate(()=>{const t=document.getElementById('cards').innerText.replace(/\s+/g,' ');const g=a=>{const m=new RegExp(a+'\\s*(\\d+) de (\\d+) contados\\s*(\\d+)%').exec(t);return m?{c:+m[1],t:+m[2],p:+m[3]}:null};return {loja:g('Loja'),est:g('Estoque'),tot:g('Total'),prog:progNow()}});
const a0=await num();
// faixa própria: Loja 900–909 lado esquerdo, 900–904 contados
await poe('A',{area:'Loja',a:900,b:909,lado:'esquerdo',desc:'Original',ov:{900:'contado',901:'contado',902:'contado',903:'contado',904:'contado'}});await p.waitForTimeout(400);
const a1=await num();ok(a1.loja.t==a0.loja.t+10&&a1.loja.c==a0.loja.c+5,'Faixa nova de 10 (5 contados) soma 10 no total da Loja');
// cópia exata (outro aparelho), toda não aberta
await poe('B',{area:'Loja',a:900,b:909,lado:'esquerdo',desc:'Cópia'});await p.waitForTimeout(400);
let a2=await num();ok(a2.loja.t==a1.loja.t&&a2.loja.c==a1.loja.c&&a2.loja.p==a1.loja.p,`Cópia repetida não muda o total nem o percentual da Loja (${a1.loja.c} de ${a1.loja.t}, ${a1.loja.p}%)`);
ok(a2.tot.t==a1.tot.t&&a2.tot.c==a1.tot.c,'Nem o Total geral');
ok(JSON.stringify(a2.prog)==JSON.stringify(a1.prog),'Nem o andamento do gráfico');
let t=await p.evaluate(()=>document.querySelector('#repav .repav')?.innerText||'');
ok(/situação diferente em 900 a 904: Contado numa, Não aberto na outra/.test(t),'O aviso mostra o conflito de situação: '+(t.match(/\(situação[^)]*\)/)||[''])[0]);
ok(/cada endereço repetido conta uma vez só \(vale a situação mais adiantada\)/.test(t),'O aviso explica que conta uma vez e vale a situação mais adiantada');
// faixa sem lado por cima: conta junto
await poe('C',{area:'Loja',a:905,b:912,lado:'',desc:'Sem lado'});await p.waitForTimeout(400);
let a3=await num();ok(a3.loja.t==a2.loja.t+3,'Faixa sem lado: 905–909 já existiam, só 910–912 somam (3)');
// outro lado: conta separado
await poe('D',{area:'Loja',a:900,b:901,lado:'direito',desc:'Lado direito'});await p.waitForTimeout(400);
let a4=await num();ok(a4.loja.t==a3.loja.t+2,'Mesmo número do outro lado conta separado (+2)');
// Estoque: conta separado
await poe('E',{area:'Estoque',a:900,b:904,lado:'esquerdo',desc:'Estoque'});await p.waitForTimeout(400);
let a5=await num();ok(a5.est.t==a4.est.t+5&&a5.loja.t==a4.loja.t,'Mesmo número no Estoque conta no Estoque, separado da Loja (+5)');
// contar na cópia o que estava não aberto na original: vale contado
await poe('B',{area:'Loja',a:900,b:909,lado:'esquerdo',desc:'Cópia',ov:{905:'contado'}});await p.waitForTimeout(400);
let a6=await num();ok(a6.loja.c==a5.loja.c+1,'Contado em qualquer cópia conta como contado (uma vez)');
// relatório
await p.click('[data-tab="rel"]');await p.waitForTimeout(400);
const rel=await p.evaluate(()=>document.getElementById('v-rel').innerText.replace(/\s+/g,' '));
ok(new RegExp(a6.loja.c+' de '+a6.loja.t+' contados').test(rel),`Relatório mostra os mesmos números da tela (${a6.loja.c} de ${a6.loja.t})`);
// registros preservados
ok(await p.evaluate(b=>['A','B','C','D','E'].every(i=>NC_ST.has(b+'/'+i)),base),'Todas as faixas e marcações continuam guardadas (nada apagado)');
// corrigir: tira a cópia de cima (muda para 950–959) -> aviso some, números iguais
await poe('B',{area:'Loja',a:950,b:959,lado:'esquerdo',desc:'Cópia'});await poe('C',{area:'Loja',a:910,b:912,lado:'',desc:'Sem lado'});await p.waitForTimeout(400);
await p.click('[data-tab="end"]');await p.waitForTimeout(300);
t=await p.evaluate(()=>document.querySelector('#repav .repav')?.innerText||'');ok(!t,'Depois de corrigir, o aviso some');
ok(!err.length,'Sem erros na tela'+(err.length?': '+err.join(' | '):''));
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
