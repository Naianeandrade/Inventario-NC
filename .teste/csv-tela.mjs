// Item 14: planilhas exportadas (CSV) não executam fórmula. Banco falso (.teste/fake.js).
// Uso: bash .teste/montar.sh && node .teste/csv-tela.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800},acceptDownloads:true});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(800);
await p.evaluate(()=>{window.__CSV=[];const o=URL.createObjectURL;URL.createObjectURL=x=>{if(x instanceof Blob)x.text().then(t=>window.__CSV.push(t));return o.call(URL,x)}});
// 1) unidade: csvCel
const casos=[['=1+1',true],['@SUM(A1:A9)',true],["+cmd|' /C calc'!A0",true],['-2+3*HYPERLINK("x")',true],['=HYPERLINK("http://x","clique")',true],['  =1+1',true],['\t=1+1',true],['\uFF1D1+1',true],
 ['-5',false],['-12,50',false],['+55 11 99999-9999',false],['2026-12-17',false],['Corredor 1 - molhos',false],['joao@email.com',false],['',false],['123.456.789-00',false]];
const res=await p.evaluate(c=>c.map(([v])=>csvCel(v)),casos);
casos.forEach(([v,perigo],i)=>{const r=res[i];const prot=r.startsWith(`"'`);ok(prot==perigo,`${JSON.stringify(v)} → ${r} ${perigo?'(vira texto)':'(fica igual)'}`)});
// 2) Endereços: exportar com descrição perigosa e importar de volta
const descs=['=HYPERLINK("http://x","clique")','@SUM(1+1)','Corredor 3 - limpeza','-5'];
await p.evaluate(d=>{area='Loja';const x=D.r.filter(r=>r.area=='Loja').sort((a,b)=>a.a-b.a);d.forEach((t,i)=>{x[i].desc=t});RA()},descs);
await p.evaluate(()=>{window.__CSV=[];document.getElementById('ex').click()});await p.waitForTimeout(400);
const csvE=await p.evaluate(()=>window.__CSV.at(-1)||'');
ok(csvE.includes(`"'=HYPERLINK(""http://x"",""clique"")"`)&&csvE.includes(`"'@SUM(1+1)"`),'Endereços: fórmula exportada vira texto');
ok(csvE.includes('"Corredor 3 - limpeza"')&&csvE.includes('"-5"'),'Endereços: texto e número normais ficam iguais');
// reimportar o arquivo exportado (trocando os atuais) e conferir as descrições
await p.evaluate(t=>{formImp();document.getElementById('imt').value=t.replace(/^\ufeff/,'');document.getElementById('imr').checked=true;window.NC_PERG_OK=1},csvE);
await p.evaluate(()=>{doImport()});await p.waitForTimeout(300);
for(let i=0;i<3;i++){if(await p.evaluate(()=>document.getElementById('md3')?.classList.contains('on'))){await p.click('#md3 [data-q="1"]');await p.waitForTimeout(300)}}
const voltou=await p.evaluate(()=>D.r.filter(r=>r.area=='Loja').sort((a,b)=>a.a-b.a).slice(0,4).map(x=>x.desc));
ok(JSON.stringify(voltou)==JSON.stringify(descs),'Importar o arquivo exportado devolve as descrições exatamente como eram: '+JSON.stringify(voltou));
// 3) Inventariantes e Pagamentos (outra parte do app)
await p.evaluate(()=>{const k=[...NC_ST.keys()].find(k=>/\/people\//.test(k));const v=NC_ST.get(k);v.nome='=HYPERLINK("x")';v.pix='+55 11 98888-7777';NC_FIRE()});await p.waitForTimeout(400);
await p.click('#tabs .gb:text-is("Inventário")');await p.waitForTimeout(200);await p.click('[data-tab="inv"]');await p.waitForTimeout(500);
await p.evaluate(()=>{window.__CSV=[]});await p.click('[data-i="exp"]').catch(()=>p.evaluate(()=>document.querySelector('[data-i="exp"]').click()));await p.waitForTimeout(400);
let c2=await p.evaluate(()=>window.__CSV.at(-1)||'');ok(c2.includes(`"'=HYPERLINK(""x"")"`),'Inventariantes: nome com fórmula vira texto');ok(c2.includes('"+55 11 98888-7777"'),'Inventariantes: PIX de telefone fica igual');
await p.click('[data-tab="pag"]');await p.waitForTimeout(500);await p.evaluate(()=>{window.__CSV=[];const b=document.querySelector('[data-p="exp"]');b&&b.click()});await p.waitForTimeout(400);
c2=await p.evaluate(()=>window.__CSV.at(-1)||'');ok(c2.includes(`"'=HYPERLINK(""x"")"`),'Pagamentos: nome com fórmula vira texto');
ok(!err.length,'Sem erros na tela'+(err.length?': '+err.join(' | '):''));
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
