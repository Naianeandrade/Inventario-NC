// Item 13: aviso de endereço repetido (mesma área e mesmo lado; Loja e Estoque separados). Banco falso (.teste/fake.js).
// Uso: bash .teste/montar.sh && node .teste/repetido-tela.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();
for(const [W,H] of [[1366,800],[390,844]]){const tag=W>500?'notebook':'celular';
const p=await b.newPage({viewport:{width:W,height:H}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(800);
// base conhecida: Loja 10–20 lado A (11 cancelado), Loja 30–35 sem lado, Estoque 10–20 lado A
await p.evaluate(()=>{D.r.push({id:'L1',area:'Loja',a:910,b:920,lado:'A',desc:'Corredor 1',tipo:'',sit:'ativo',cont:'pendente',canc:'911',resp:''},{id:'L2',area:'Loja',a:930,b:935,lado:'',desc:'Paredão',tipo:'',sit:'ativo',cont:'pendente',canc:'',resp:''},{id:'L3',area:'Loja',a:940,b:945,lado:'A',desc:'Cancelada',tipo:'',sit:'cancelado',cont:'pendente',canc:'',resp:''},{id:'E1',area:'Estoque',a:910,b:920,lado:'A',desc:'Estoque 1',tipo:'',sit:'ativo',cont:'pendente',canc:'',resp:''});area='Loja';RA()});
const novo=async(ar,a,bb,lado)=>{await p.evaluate(([ar,a,bb,lado])=>{area=ar;form(null);document.getElementById('f1').value=a;document.getElementById('f2').value=bb;document.getElementById('f9').value=lado},[ar,a,bb,lado]);await p.click('#fm [data-a="sv"]');await p.waitForTimeout(250)};
const aviso=()=>p.evaluate(()=>{const m=document.getElementById('md3');return m&&m.classList.contains('on')?m.innerText:''});
const resp=async q=>{await p.click(`#md3 [data-q="${q}"]`);await p.waitForTimeout(250)};
const n=()=>p.evaluate(()=>D.r.length);let n0=await n();
await novo('Loja',915,918,'A');let t=await aviso();
ok(/Endereço repetido em Loja/.test(t)&&/915 a 918/.test(t)&&/faixa 910 – 920/.test(t)&&/Corredor 1/.test(t),tag+': mesma área e mesmo lado: avisa quais endereços e em qual faixa');
ok(/Salvar mesmo assim/.test(t)&&/Voltar e corrigir/.test(t),tag+': botões "Salvar mesmo assim" e "Voltar e corrigir"');
ok(await p.evaluate(()=>document.activeElement&&document.activeElement.dataset.q=='0'),tag+': o foco fica em "Voltar e corrigir"');
await p.keyboard.press('Enter');await p.waitForTimeout(250);ok(await n()==n0,tag+': Enter não salva por engano');
if(await aviso())await resp(0);ok(await n()==n0&&await p.evaluate(()=>document.getElementById('md').classList.contains('on')),tag+': "Voltar e corrigir" não salva e mantém o formulário aberto');
await p.click('#fm [data-a="sv"]');await p.waitForTimeout(250);await resp(1);ok(await n()==n0+1,tag+': "Salvar mesmo assim" salva');n0++;
await novo('Estoque',930,935,'');ok(!(await aviso())&&await n()==n0+1,tag+': mesmo número no Estoque não avisa (Loja e Estoque são separados)');n0++;
await novo('Loja',915,918,'B');ok(!(await aviso())&&await n()==n0+1,tag+': mesma área, outro lado: não avisa');n0++;
await novo('Loja',932,932,'B');t=await aviso();ok(/O endereço 932 já está/.test(t),tag+': faixa sem lado conta para os dois lados');await resp(0);
await novo('Loja',911,911,'A');ok(!(await aviso())&&await n()==n0+1,tag+': endereço cancelado não conta como repetido');n0++;
await novo('Loja',940,945,'A');ok(!(await aviso()),tag+': faixa inteira cancelada não conta como repetida');n0++;
// editar a própria faixa sem mudar números
await p.evaluate(()=>{area='Loja';form(D.r.find(x=>x.id=='L2'))});await p.click('#fm [data-a="sv"]');await p.waitForTimeout(250);
ok(!(await aviso()),tag+': editar a própria faixa não avisa');
await p.evaluate(()=>{const x=D.r.find(r=>r.id=='L1');x.canc='911,913,914'});await novo('Loja',910,916,'A');t=await aviso();
ok(/910, 912, 915 a 916/.test(t),tag+': lista só os números repetidos (pula os cancelados): '+t.split('\n').find(l=>/já est/.test(l)));await resp(0);await p.evaluate(()=>{D.r.find(r=>r.id=='L1').canc='911'});
// importação
await p.evaluate(()=>{area='Estoque';formImp();document.getElementById('imt').value='912\t914\tTeste\tCorredor\n950\t952\tNova\tCorredor'});
const nE=await n();await p.evaluate(()=>{doImport()});await p.waitForTimeout(250);t=await aviso();
ok(/1 faixa da importação repete/.test(t)&&/Estoque/.test(t)&&/Importar mesmo assim/.test(t),tag+': importação com repetido avisa');
await resp(0);ok(await n()==nE,tag+': "Voltar" não importa nada');
await p.evaluate(()=>{doImport()});await p.waitForTimeout(250);await resp(1);ok(await n()==nE+2,tag+': "Importar mesmo assim" importa');
ok(await p.evaluate(()=>!/<img|onerror/.test(document.getElementById('md3').innerHTML)),tag+': texto do aviso passa pelo esc()');
ok(!err.length,tag+': sem erros na tela'+(err.length?': '+err.join(' | '):''));await p.close()}
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
