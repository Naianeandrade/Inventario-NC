// Item 13: dois aparelhos criam a mesma faixa ao mesmo tempo, ou um deles sem internet. Banco falso (.teste/fake.js):
// a faixa do "outro aparelho" chega depois, pelo banco, como chega do Firebase quando a internet volta.
// Uso: bash .teste/montar.sh && node .teste/repetido-dois.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();
for(const [W,H,nv] of [[1366,800,4],[390,844,4],[1366,800,1]]){const tag=(W>500?'notebook':'celular')+(nv==1?' (inventariante)':'');
const p=await b.newPage({viewport:{width:W,height:H}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click().catch(()=>{});await p.waitForTimeout(600);await p.evaluate(()=>{try{SEED()}catch(e){}});await p.waitForTimeout(800);await p.evaluate(n=>{window.NC_NIVEL=n},nv);
await p.click('#tabs .gb:text-is("Inventário")');await p.waitForTimeout(200);await p.click('[data-tab="end"]');await p.waitForTimeout(500);
await p.evaluate(()=>{area='Loja';RA()});
const chave=await p.evaluate(()=>[...NC_ST.keys()].find(k=>/\/ranges\//.test(k)));const base=chave.split('/').slice(0,-1).join('/');
const outro=(id,o)=>p.evaluate(([k,o])=>{NC_ST.set(k,o);NC_FIRE()},[base+'/'+id,Object.assign({tipo:'',sit:'ativo',cont:'pendente',canc:'',resp:''},o)]);
const banner=()=>p.evaluate(()=>{const e=document.querySelector('#repav .repav');return e&&e.offsetParent?e.innerText:''});
ok(!(await banner()),tag+': sem repetição, sem aviso');
// aparelho A (este) cria 915–918; aparelho B criou 916–920 ao mesmo tempo (ainda não tinha chegado aqui)
if(nv>=2){await p.evaluate(()=>{area='Loja';form(null);document.getElementById('f1').value=915;document.getElementById('f2').value=918;document.getElementById('f9').value='esquerdo'});await p.click('#fm [data-a="sv"]');await p.waitForTimeout(400)}
else await outro('fA',{area:'Loja',a:915,b:918,lado:'esquerdo',desc:'Do aparelho A'});
ok(!(await p.evaluate(()=>document.getElementById('md3')?.classList.contains('on'))),tag+': na hora de salvar, a faixa do outro aparelho ainda não chegou (sem aviso na hora)');
await outro('fB',{area:'Loja',a:916,b:920,lado:'esquerdo',desc:'Do aparelho B'});await p.waitForTimeout(500);
let t=await banner();
ok(/Endereços repetidos em Loja/.test(t)&&/916 a 918/.test(t),tag+': quando a faixa do outro aparelho chega, aparece o aviso fixo com os números repetidos');
ok(/Do aparelho B/.test(t),tag+': o aviso diz em quais faixas');ok(/cada endereço repetido conta uma vez só/.test(t),tag+': o aviso diz que no total e no percentual cada endereço conta uma vez');
ok(await p.evaluate(b=>[...NC_ST.keys()].filter(k=>k.startsWith(b+'/')).map(k=>NC_ST.get(k)).filter(x=>x.a>=915&&x.a<=916).length,base)==2,tag+': as duas faixas foram guardadas (nenhuma apagou a outra)');
if(nv>=2){await p.click('#repav [data-repid]');await p.waitForTimeout(300);ok(await p.evaluate(()=>document.getElementById('md').classList.contains('on')&&/Editar endereço/.test(document.getElementById('fm').innerText)),tag+': tocar na faixa do aviso abre a edição para corrigir');await p.evaluate(()=>document.querySelector('#fm [data-a="cx"]')?.click())}
else ok(!(await p.locator('#repav [data-repid]').count())&&/Avise a liderança/.test(t),tag+': inventariante vê o aviso, sem botão de editar');
// queda de internet: C criou 930 no Estoque e 916 do outro lado
await outro('fC',{area:'Estoque',a:915,b:918,lado:'esquerdo',desc:'Estoque C'});await outro('fD',{area:'Loja',a:916,b:917,lado:'direito',desc:'Lado direito D'});await p.waitForTimeout(400);
t=await banner();ok(!/Estoque C/.test(t),tag+': faixa igual no Estoque não entra no aviso da Loja');ok(!/Lado direito D/.test(t),tag+': faixa igual do outro lado não entra no aviso');
await p.evaluate(()=>{area='Estoque';RA()});await p.waitForTimeout(200);ok(!(await banner()),tag+': no Estoque não há aviso (só uma faixa lá)');await p.evaluate(()=>{area='Loja';RA()});
// correção feita no outro aparelho: B muda para 921–925 -> aviso some sozinho
await outro('fB',{area:'Loja',a:921,b:925,lado:'esquerdo',desc:'Do aparelho B'});await p.waitForTimeout(400);
ok(!(await banner()),tag+': quando alguém corrige, o aviso some sozinho em todos os aparelhos');
ok(!err.length,tag+': sem erros na tela'+(err.length?': '+err.join(' | '):''));await p.close()}
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
