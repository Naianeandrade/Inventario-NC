// Item 12: PRÉVIA (só imagem) do painel de consumo do Firebase na aba Equipe, visível só para o Administrador.
// Não altera o app: injeta o quadro na tela de teste para gerar as imagens. Uso: bash .teste/montar.sh && node .teste/painel-previa.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const linhas=[["Leituras","hoje",38140,50000],["Gravações","hoje",8930,20000],["Exclusões","hoje",12,20000],["Dados enviados","no mês",3.4,10,"GiB"]];
const nf=n=>n.toLocaleString('pt-BR');
const html=()=>{const cor=p=>p>=90?'var(--rd)':p>=75?'#e8892b':'var(--y)';
 const row=([n,q,v,m,u])=>{const p=Math.round(v/m*100);const tx=u?`${String(v).replace('.',',')} de ${m} ${u}`:`${nf(v)} de ${nf(m)}`;
  const st=p>=90?'Acima de 90%':p>=75?'Acima de 75%':p>=50?'Acima de 50%':'';
  return `<div class="cnr"><div class="cnl"><b>${n}</b> <span class="mu">${q}</span><span class="cnv">${tx}</span><span class="cnp" style="color:${p>=50?cor(p):'var(--mu)'}">${p}%</span></div>
  <div class="cnb"><i style="width:${Math.min(100,p)}%;background:${cor(p)}"></i><s style="left:50%"></s><s style="left:75%"></s><s style="left:90%"></s></div>${st?`<div class="cns" style="color:${cor(p)}">${st}</div>`:''}</div>`};
 return `<div class="box" id="cnbox" style="padding:12px;margin-bottom:12px"><div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><h2 class="h2" style="margin:0">Consumo do Firebase</h2><span class="mu">Estimado pelos aparelhos · atualizado às 14:30 · só o Administrador vê</span></div>
 <div class="cng">${linhas.map(row).join('')}</div>
 <div class="mu" style="line-height:1.5;margin-top:8px">Avisos em 50%, 75% e 90% dos limites gratuitos. A cota diária renova às 5h (horário de Brasília). O número oficial fica no console do Firebase, em Firestore Database &gt; Uso.</div>
 <div style="margin-top:10px"><button type="button" class="ba">Abrir console do Firebase</button></div></div>`};
const css=`.cng{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 22px;margin-top:12px}@media(max-width:640px){.cng{grid-template-columns:1fr}}
.cnl{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}.cnv{margin-left:auto;font-variant-numeric:tabular-nums}.cnp{font-weight:700;min-width:42px;text-align:right;font-variant-numeric:tabular-nums}
.cnb{position:relative;height:8px;border-radius:5px;background:var(--z2);border:1px solid #2a2a2e;margin-top:6px;overflow:hidden}.cnb i{position:absolute;left:0;top:0;bottom:0;border-radius:5px}
.cnb s{position:absolute;top:-1px;bottom:-1px;width:1px;background:#55555c}.cns{font-size:12px;margin-top:4px;font-weight:600}
#cnav{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid #e8892b;color:#f0c08a;background:#2a1d0e;border-radius:10px;padding:9px 12px;margin-bottom:12px;font-size:14px}#cnav b{color:#ffd9a8}#cnav a{color:var(--y);margin-left:auto}`;
const b=await chromium.launch();
for(const [W,H,n] of [[1366,900,'notebook'],[390,844,'celular']]){
 const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2});await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1800);
 await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(700);await p.evaluate(()=>SEED());await p.waitForTimeout(1000);
 await p.click('#tabs .gb:text-is("Equipe")');await p.waitForTimeout(300);await p.click('[data-tab="eq"]');await p.waitForTimeout(800);
 await p.screenshot({path:`/tmp/nc-teste/fotos/painel-${n}-antes.png`,fullPage:true});
 await p.evaluate(([h,c])=>{const st=document.createElement('style');st.textContent=c;document.head.appendChild(st);const L=document.getElementById('eqL');const box=L.closest('.box');box.insertAdjacentHTML('afterend',h);
  const v=document.getElementById('v-eq');v.insertAdjacentHTML('afterbegin','<div id="cnav"><span><b>Consumo do Firebase:</b> 76% das leituras de hoje (estimado). Ao chegar em 100%, a equipe para de ver as mudanças até as 5h.</span><a href="#cnbox">Ver detalhes</a></div>')},[html(),css]);
 await p.waitForTimeout(300);await p.screenshot({path:`/tmp/nc-teste/fotos/painel-${n}-depois.png`,fullPage:true});
 await p.evaluate(()=>document.getElementById('cnbox').scrollIntoView());await p.waitForTimeout(200);await p.screenshot({path:`/tmp/nc-teste/fotos/painel-${n}-quadro.png`});await p.close()}
await b.close();console.log('ok');
