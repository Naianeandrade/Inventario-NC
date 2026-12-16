// Item 12: o histórico do gráfico de andamento é gravado no máximo 1 vez por minuto, e o último estado sempre é gravado.
// Banco falso (.teste/fake.js), relógio controlado. Uso: bash .teste/montar.sh && node .teste/grafico-minuto.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.clock.install();await p.goto('http://localhost:8766/index.html');await p.clock.runFor(2500);
await p.getByText('Carregar exemplo').first().click();await p.clock.runFor(800);await p.evaluate(()=>SEED());await p.clock.runFor(3000);
await p.evaluate(()=>{window.GRV=[];const s=NC_ST.set.bind(NC_ST);NC_ST.set=(k,v)=>{if(/meta\/progresso$/.test(k))GRV.push(Date.now());return s(k,v)}});
// muda a situação de um endereço a cada 5 s durante 5 minutos (60 mudanças), como uma equipe trabalhando
const faixa=await p.evaluate(()=>[...NC_ST.keys()].find(k=>/\/ranges\//.test(k)));
const n0=await p.evaluate(f=>{const r=NC_ST.get(f);return r.a||r.de||1},faixa);
for(let i=0;i<60;i++){await p.evaluate(([f,i,n0])=>{const r=NC_ST.get(f);r.ov=r.ov||{};r.ov[n0+(i%10)]=Math.floor(i/10)%2?'pendente':'contado';NC_ST.set(f,r);NC_FIRE()},[faixa,i,n0]);await p.clock.runFor(5000)}
let g=await p.evaluate(()=>GRV.slice());
ok(g.length>=3&&g.length<=7,`60 mudanças em 5 min geraram ${g.length} gravações do gráfico (antes: uma por mudança)`);
const gaps=g.slice(1).map((t,i)=>t-g[i]);ok(gaps.every(x=>x>=59000),'Nunca mais de 1 gravação por minuto');
// a última mudança precisa ser guardada mesmo quando a equipe para de mexer
await p.evaluate(([f,n0])=>{const r=NC_ST.get(f);r.ov[n0]='contado';r.ov[n0+1]='contado';NC_ST.set(f,r);NC_FIRE()},[faixa,n0]);await p.clock.runFor(70000);
const fim=await p.evaluate(()=>{const P=(NC_ST.get(Object.keys(Object.fromEntries(NC_ST)).find(k=>/meta\/progresso$/.test(k)))||{}).p||[];return {ult:P[P.length-1],agora:progNow()}});
ok(fim.ult&&fim.ult.lc==fim.agora.lc&&fim.ult.ec==fim.agora.ec,'Depois que a equipe para, o último estado é gravado em até 1 minuto');
ok(!err.length,'Sem erros na tela'+(err.length?': '+err.join(' | '):''));
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
