// usage: node cap.js W H prefix tabs(comma, like Inventário:end)
const {chromium}=require('playwright');(async()=>{const [W,H,pre,list]=process.argv.slice(2);const b=await chromium.launch();
const p=await b.newPage({viewport:{width:+W,height:+H},deviceScaleFactor:+W<500?2:1});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()=='error')errs.push('console: '+m.text())});
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1800);
await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(700);await p.evaluate(()=>SEED());await p.waitForTimeout(1000);
for(const it of list.split(',')){const [g,t]=it.split(':');await p.click(`#tabs .gb:text-is("${g}")`);await p.waitForTimeout(300);await p.click(`[data-tab="${t}"]`);await p.waitForTimeout(700);
await p.screenshot({path:`/tmp/nc-teste/fotos/${pre}-${t}.png`,fullPage:true})}
console.log(errs.length?errs.join('\n'):'sem erros');await b.close()})()
