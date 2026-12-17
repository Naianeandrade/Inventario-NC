// Item 14: planilhas para Excel (.xlsx). CPF e PIX ficam texto (zeros e "+"), nada vira fórmula, valores em reais viram número.
// Uso: bash .teste/montar.sh && node .teste/xlsx-tela.mjs /tmp/xlt   (depois: python3 .teste/xlsx-confere.py /tmp/xlt)
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');const fs=require('fs');
const OUT=process.argv[2]||'/tmp/xlt';fs.mkdirSync(OUT,{recursive:true});
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800},acceptDownloads:true});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(800);
const baixa=async(nome,acao)=>{const [d]=await Promise.all([p.waitForEvent('download',{timeout:5000}).catch(()=>null),acao()]);if(!d){ok(false,nome+': nada baixado');return null}
 const f=OUT+'/'+nome+'.xlsx';await d.saveAs(f);ok(/\.xlsx$/.test(d.suggestedFilename()),nome+': arquivo '+d.suggestedFilename());return f};
// 1) planilha de casos difíceis feita direto pela função
await baixa('casos',()=>p.evaluate(()=>{const rows=[["Nome","CPF","PIX","Nascimento","Total (R$)","Contados","Obs"],
 ['=HYPERLINK("http://x","clique")','012.345.678-90','01234567890','05/03/1990','120,50',7,'@SUM(1+1)'],
 ['+cmd|\' /C calc\'!A0','00011122233','+5511998887777','','1.234,56',0,'-2+3'],
 ['Ana & <Bia> "aspas"','98765432100','ana@email.com','','-15,00',12,'  espaço antes'],
 ['Zé Ção','','12,50','','0,00','','Corredor 1 - molhos']];
 const b=NC_XL(rows),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='casos.xlsx';document.body.appendChild(a);a.click();a.remove()}));
// 2) Inventariantes e Pagamentos com dados perigosos
await p.evaluate(()=>{const ks=[...NC_ST.keys()].filter(k=>/\/people\//.test(k));const v=NC_ST.get(ks[0]);v.nome='=HYPERLINK("x")';v.pix='+5511988887777';v.cpf='01234567890';const w=NC_ST.get(ks[1]);w.pix='00987654321';NC_FIRE()});await p.waitForTimeout(400);
await p.click('#tabs .gb:text-is("Inventário")');await p.waitForTimeout(200);await p.click('[data-tab="inv"]');await p.waitForTimeout(500);
await baixa('inventariantes',()=>p.evaluate(()=>document.querySelector('[data-i="exp"]').click()));
await p.click('[data-tab="pag"]');await p.waitForTimeout(500);
await baixa('pagamentos',()=>p.evaluate(()=>document.querySelector('[data-p="exp"]').click()));
// 3) Relatórios: cada bloco
await p.click('[data-tab="rel"]');await p.waitForTimeout(500);
const ks=await p.evaluate(()=>[...document.querySelectorAll('[data-rel]')].map(x=>x.dataset.rel));
for(const k of ks){await p.evaluate(k=>document.querySelector(`[data-rel="${k}"]`).click(),k);await p.waitForTimeout(400);
 await baixa('relatorio-'+k,()=>p.evaluate(()=>document.querySelector('[data-ra="csv"]').click()));
 await p.evaluate(()=>{const x=document.querySelector('[data-ra="x"],[data-ra="close"],[data-ra="fechar"]');x&&x.click()});await p.keyboard.press('Escape');await p.waitForTimeout(200)}
ok(ks.length>0,'Relatórios encontrados: '+ks.join(', '));
// 4) Endereços continua CSV (para importar de volta)
await p.click('#tabs .gb:text-is("Inventário")');await p.click('[data-tab="end"]').catch(()=>{});await p.waitForTimeout(300);
const [d]=await Promise.all([p.waitForEvent('download',{timeout:5000}).catch(()=>null),p.evaluate(()=>{area='Loja';document.getElementById('ex').click()})]);
ok(d&&/\.csv$/.test(d.suggestedFilename()),'Endereços continua .csv (importar de volta): '+(d&&d.suggestedFilename()));
ok(!err.length,'Sem erros na tela'+(err.length?': '+err.join(' | '):''));
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
