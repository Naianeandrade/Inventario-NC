// Item 12 (proposta D): PRÉVIA (só imagem) do botão "Ver antigos" em Comunicados e Tarefas. Não altera o app.
// Uso: bash .teste/montar.sh && node .teste/antigos-previa.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const b=await chromium.launch();
const btn=(n,o)=>`<div class="nc-ant" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;margin:12px 0 4px;padding:10px;border:1px dashed #3a3a40;border-radius:12px">
<span class="mu" style="font-size:13px">Mostrando os últimos 60 dias.</span><button type="button" class="ba">Ver ${n} ${o} mais antigos</button></div>`;
for(const [W,H,nm] of [[1366,900,'notebook'],[390,844,'celular']]){
 for(const [g,t,n,o] of [['Comunicação','com',23,'comunicados'],['Equipe','tar',41,'tarefas concluídas']]){
  const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2});await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1800);
  await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(700);await p.evaluate(()=>SEED());await p.waitForTimeout(1000);
  await p.click(`#tabs .gb:text-is("${g}")`);await p.waitForTimeout(300);await p.click(`[data-tab="${t}"]`);await p.waitForTimeout(900);
  await p.screenshot({path:`/tmp/nc-teste/fotos/ant-${nm}-${t}-antes.png`,fullPage:true});
  await p.evaluate(h=>{const v=document.getElementById('v-'+(document.querySelector('[data-tab].on,[data-tab][aria-selected="true"]')||{}).dataset?.tab)||[...document.querySelectorAll('[id^="v-"]')].find(x=>x.offsetParent);v.insertAdjacentHTML('beforeend',h)},btn(n,o));
  await p.waitForTimeout(300);await p.screenshot({path:`/tmp/nc-teste/fotos/ant-${nm}-${t}-depois.png`,fullPage:true});await p.close()}}
await b.close();console.log('ok');
