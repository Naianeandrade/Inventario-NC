import {createRequire} from 'module';const {chromium}=createRequire(import.meta.url)('playwright');
// Correção F2: inventário arquivado que tem faixa arquivada (itens 9 e 10 juntos). Antes: bash .teste/montar.sh
const b=await chromium.launch();const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);const F=process.env.FOTOS||'/tmp/nc-teste/fotos';
for(const [w,h,n] of [[1366,800,'nb'],[390,844,'cel']]){
const errs=[];const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1800);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(1500);
await p.evaluate(()=>{SEED();NC_ST.set('projects/p2',{nome:'Loja Centro',data:'2026-12-20',ts:Date.now()+5});NC_ST.set('projects/p2/ranges/q1',{a:1,b:5,area:'Loja',desc:'Corredor A',tipo:'Corredor',sit:'ativo',cont:'pendente',canc:'',resp:'',lado:''});NC_FIRE()});await p.waitForTimeout(1500);
const pid=await p.evaluate(()=>D.id);
await p.evaluate(pid=>{NC_ST.set('projects/'+pid+'/ranges/zz',{a:900,b:905,area:'Loja',desc:'Faixa arquivada',tipo:'Corredor',sit:'ativo',cont:'pendente',canc:'',resp:'',lado:'',arq:true,arqEm:'2026-12-20T10:00:00Z',arqPor:'x',arqNm:'Coord',arqMot:'teste'});NC_FIRE()},pid);await p.waitForTimeout(1200);
ok(await p.evaluate(()=>Array.isArray(D.arq)&&D.arq.some(x=>x.id=='zz')),n+': faixa arquivada está guardada à parte (item 9)');
const op0=await p.$$eval('#pj option',o=>o.length);
await p.locator('#pd').click();await p.waitForTimeout(400);await p.locator('#md3 input:visible, #md3 textarea:visible').first().fill('teste F2');await p.locator('#md3 [data-q="1"]').click();await p.waitForTimeout(1500);
const st=await p.evaluate(pid=>({cur:D&&D.id,op:document.querySelectorAll('#pj option').length,arq:(ROOT.arq||[]).map(x=>x.id),pav:getComputedStyle(document.getElementById('pav')).display!='none'}),pid);
ok(st.cur!=pid&&st.op==op0-1,n+': depois de arquivar, a tela troca de inventário e a lista diminui');
ok(st.arq.includes(pid)&&st.pav,n+': inventário aparece em Inventários arquivados');
await p.locator('#pav').click();await p.waitForTimeout(500);await p.locator('button:has-text("Abrir (só leitura)"):visible').first().click();await p.waitForTimeout(1200);
const ro=await p.evaluate(()=>({id:D.id,arqInv:D.arqInv===true,fa:Array.isArray(D.arq)?D.arq.length:-1,ro:/só leitura|Só leitura/.test(document.body.innerText)}));
ok(ro.id==pid&&ro.arqInv&&ro.fa==1&&ro.ro,n+': abrir só leitura mostra o arquivado com a faixa arquivada guardada');
await p.screenshot({path:F+'/f2-abrir-arquivado-'+n+'.png'});
ok(errs.length==0,n+': sem erros na tela'+(errs.length?' ('+errs[0]+')':''));await p.close()}
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('ok')).length+'/'+R.length);await b.close();
