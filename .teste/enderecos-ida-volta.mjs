// Endereços: exportar em CSV e importar de volta sem perder nada (faixa, situação de cada endereço, registro de quem mudou, vínculo das fotos).
// Uso: bash .teste/montar.sh && node .teste/enderecos-ida-volta.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');const fs=require('fs');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800},acceptDownloads:true});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(800);
const foto=(id,n)=>p.evaluate(([id,n])=>!!(FOTOS[id+':'+n]&&FOTOS[id+':'+n].length)&&D.r.some(x=>x.id==id),[id,n]);
const pega=ar=>p.evaluate(ar=>D.r.filter(x=>x.area==ar).sort((a,b)=>a.a-b.a||a.b-b.b).map(x=>({a:x.a,b:x.b,desc:x.desc,tipo:x.tipo,sit:x.sit,cont:x.cont,canc:x.canc||'',resp:x.resp||'',lado:x.lado||'',ov:x.ov||{},qm:x.qm||{},id:x.id})),ar);
const antes=await p.evaluate(()=>{area='Loja';RA();const L=D.r.filter(x=>x.area=='Loja').sort((a,b)=>a.a-b.a);
 L[0].ov={[L[0].a]:'contado',[L[0].a+1]:'contagem'};L[0].qm={[L[0].a]:{st:'contado',em:'2026-12-16T20:00:00.000Z',ini:'2026-12-16T19:30:00.000Z',por:'u1'},[L[0].a+1]:{st:'contagem',em:'',ini:'2026-12-16T20:10:00.000Z',por:'u2'}};
 L[1].lado='esquerdo';L[1].canc=String(L[1].a);L[2].desc='Corredor 2; "molhos", massas | açúcar';L[2].resp='Ana';L[3].sit='cancelado';L[4].cont='contado';
 save();NC_ST.set('projects/'+D.id+'/fotos/ftst',{rid:L[0].id,n:L[0].a,img:'data:image/png;base64,AAAA',at:'2026-12-16T20:00:00.000Z',by:'u1'});NC_FIRE();return 1});
await p.waitForTimeout(800);const A=await pega('Loja');const idF=A[0].id,nF=A[0].a;ok(await foto(idF,nF),'Antes: foto ligada ao endereço '+nF);
const baixa=async()=>{const [d]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>document.getElementById('ex').click())]);const f='/tmp/ida-'+Date.now()+'.csv';await d.saveAs(f);return fs.readFileSync(f,'utf8')};
const importa=async(t,trocar,ar)=>{await p.evaluate(([t,tr,ar])=>{area=ar;RA();formImp();document.getElementById('imt').value=t.replace(/^\ufeff/,'');document.getElementById('imr').checked=tr},[t,trocar,ar]);
 await p.evaluate(()=>{doImport()});await p.waitForTimeout(300);for(let i=0;i<3;i++){if(await p.evaluate(()=>document.getElementById('md3')?.classList.contains('on'))){await p.click('#md3 [data-q="1"]');await p.waitForTimeout(300)}}await p.waitForTimeout(900)};
const csv=await baixa();const cab=csv.replace(/^\ufeff/,'').split('\n')[0];
ok(cab.endsWith('"lado","situacao_por_endereco","registro_por_endereco","codigo_da_faixa"')||cab.endsWith('lado,situacao_por_endereco,registro_por_endereco,codigo_da_faixa'),'Arquivo tem as 3 colunas novas no fim: '+cab);
ok(csv.includes(String(nF).padStart(2,'0')+': Contado | '),'Situação de cada endereço aparece legível ("'+String(nF).padStart(2,'0')+': Contado | …")');
// 1) trocar pelos mesmos dados
await importa(csv,true,'Loja');const B=await pega('Loja');
ok(B.length==A.length,'Mesma quantidade de faixas: '+A.length+' → '+B.length);
for(const c of ['a','b','desc','tipo','sit','cont','canc','resp','lado','ov','qm','id']){const dif=A.filter((x,i)=>JSON.stringify(x[c])!==JSON.stringify((B[i]||{})[c])).length;ok(!dif,'Campo '+c+(dif?' diferente em '+dif:' igual em todas'))}
ok(await foto(idF,nF),'Foto continua ligada ao endereço (mesmo código da faixa)');
const nst=await p.evaluate(ids=>ids.filter(id=>!NC_ST.has('projects/'+D.id+'/ranges/'+id)).length,B.map(x=>x.id));
ok(nst==0,'Banco: todas as faixas continuam gravadas depois de trocar ('+nst+' faltando)');
ok(await p.evaluate(()=>D.r.filter(x=>x.area=='Estoque').length>0),'Estoque não foi mexido');
// 2) importar o mesmo arquivo no Estoque (outra área) adicionando: códigos novos, Loja intacta
const E0=(await pega('Estoque')).length;await importa(csv,false,'Estoque');const E1=await pega('Estoque'),B2=await pega('Loja');
ok(E1.length==E0+A.length,'Estoque recebeu '+A.length+' faixas novas');
ok(JSON.stringify(B2)==JSON.stringify(B),'Loja continua igual (nada sobrescrito)');
const ids=await p.evaluate(()=>D.r.map(x=>x.id));ok(new Set(ids).size==ids.length,'Nenhum código de faixa repetido');
// 3) adicionar de novo na Loja (sem trocar): cria faixas novas, não mexe nas atuais
await importa(csv,false,'Loja');const B3=await pega('Loja');ok(B3.length==2*A.length&&B.every(x=>B3.some(y=>JSON.stringify(y)==JSON.stringify(x))),'Adicionar o mesmo arquivo cria cópias novas sem mexer nas atuais');
const ids2=await p.evaluate(()=>D.r.map(x=>x.id));ok(new Set(ids2).size==ids2.length,'Ainda sem código repetido');
// 4) arquivo antigo (9 colunas) continua funcionando
const velho='modulo_de,modulo_ate,descricao,tipo,situacao,contagem,cancelados,responsavel,lado\n"901","905","Arquivo antigo","Setor","ativo","Contado","903","Bia","direito"';
await importa(velho,false,'Loja');const v=(await pega('Loja')).find(x=>x.a==901);ok(v&&v.b==905&&v.cont=='contado'&&v.canc=='903'&&v.lado=='direito'&&!Object.keys(v.ov).length,'Arquivo antigo de 9 colunas importa igual a antes');
// 5) dados estranhos nas colunas novas são ignorados
const ruim='modulo_de,modulo_ate,descricao,tipo,situacao,contagem,cancelados,responsavel,lado,situacao_por_endereco,registro_por_endereco,codigo_da_faixa\n"950","952","Teste","Setor","ativo","Não aberto","","","","950: Contado | 999: Contado | 951: banana","{""950"":{""st"":""contado"",""em"":""x"",""por"":""u9""},""999"":{""st"":""contado""},""951"":{""st"":""<img>""}}","../../x"\n"960","961","JSON quebrado","Setor","ativo","Não aberto","","","","","{quebrado","abc"';
await importa(ruim,false,'Loja');const w=(await pega('Loja')).find(x=>x.a==950),w2=(await pega('Loja')).find(x=>x.a==960);
ok(w&&JSON.stringify(w.ov)=='{"950":"contado"}','Situação fora da faixa ou desconhecida é ignorada: '+JSON.stringify(w&&w.ov));
ok(w&&JSON.stringify(Object.keys(w.qm))=='["950"]'&&w.qm[950].por=='u9','Registro fora da faixa ou inválido é ignorado');
ok(w&&w.id!='../../x'&&w2&&w2.id!='abc'&&JSON.stringify(w2.qm)=='{}','Código inválido ou JSON quebrado: faixa entra com código novo e sem registro');
ok(!err.length,'Sem erros na tela'+(err.length?': '+err.join(' | '):''));
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
