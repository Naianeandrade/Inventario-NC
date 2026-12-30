// Gráficos de Loja e Estoque (Painel): sem tremor, textos sem sobrepor/cortar, linha igual ao quadro, hora real na dica. Banco falso (.teste/fake.js).
// Uso: node grafico-tela.mjs [porta]
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium,devices}=require('playwright');
const PORTA=process.argv[2]||'8766',URL=`http://localhost:${PORTA}/index.html`;const R=[];const ok=(c,m)=>{R.push((c?'ok  ':'FALHOU ')+m);console.log((c?'ok  ':'FALHOU ')+m)};
const b=await chromium.launch();
const APAR=[['notebook 1366',{viewport:{width:1366,height:860}}],['notebook 1024',{viewport:{width:1024,height:800}}],['monitor 1920',{viewport:{width:1920,height:1000}}],['tablet Samsung em pé',devices['Galaxy Tab S9']],['tablet Samsung deitado',devices['Galaxy Tab S9 landscape']],['celular',devices['iPhone 13']]];
for(const [nome,dev] of APAR){
 const ctx=await b.newContext(dev);const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));
 await p.goto(URL);await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(1200);
 // histórico parecido com o do app de teste: 5 blocos de contagem com pausas de 4h, 16h, 2h e 26h (duas pausas bem próximas)
 await p.evaluate(()=>{const H=3600e3,now=Date.now(),B=[[-50*H,10*60e3,40],[-46*H,5*60e3,20],[-29.5*H,2*60e3,5],[-27*H,2*60e3,5],[-100*60e3,98*60e3,1e9]];
  const L=[];[...NC_ST.keys()].filter(k=>/\/ranges\//.test(k)).forEach(k=>{const d=NC_ST.get(k);if(d&&d.sit=='ativo'&&(d.area=='Loja'||d.area=='Estoque'))for(let n=d.a;n<=d.b;n++){const st=(d.ov&&d.ov[n])||d.cont;if(st=='contado')L.push([k,n])}});
  let i=0;for(const [ini,dur,q] of B){const m=Math.min(q,L.length-i);for(let j=0;j<m;j++,i++){const [k,n]=L[i];const d=NC_ST.get(k);d.qm=Object.assign({},d.qm||{},{[n]:{st:'contado',em:new Date(now+ini+dur*(j+1)/(m+1)).toISOString(),ini:'',por:'x'}});NC_ST.set(k,Object.assign({},d))}}
  // 3 endereços com situação inválida/vazia (como os do teste) em Loja
  const k=[...NC_ST.keys()].find(k=>{const d=NC_ST.get(k);return /\/ranges\//.test(k)&&d.area=='Loja'&&d.sit=='ativo'&&d.cont!='contado'&&d.b-d.a>=2});const d=NC_ST.get(k);d.ov=Object.assign({},d.ov||{},{[d.a]:'aberto',[d.a+1]:''});NC_ST.set(k,Object.assign({},d));NC_FIRE()});
 await p.waitForTimeout(1500);
 // 1) textos do gráfico dentro do quadro e sem encavalar
 const tx=await p.evaluate(()=>[...document.querySelectorAll('#v-pn .spk')].map(s=>{const r=s.getBoundingClientRect();const T=[...s.querySelectorAll('svg text')].map(t=>t.getBoundingClientRect()).sort((a,b)=>a.left-b.left);
  let sob=0;for(let i=1;i<T.length;i++)if(T[i].left<T[i-1].right+1&&T[i].top<T[i-1].bottom)sob++;const fora=T.filter(t=>t.left<r.left-0.5||t.right>r.right+0.5).length;
  const sp=[...s.querySelectorAll('.rit span')].map(t=>t.getBoundingClientRect()).sort((a,b)=>a.left-b.left);let sob2=0;for(let i=1;i<sp.length;i++)if(sp[i].left<sp[i-1].right-0.5)sob2++;
  const linhas=s.querySelectorAll('svg line[stroke-width="1.5"]').length;return {n:T.length,sob,fora,sob2,linhas}}));
 ok(tx.length==2&&tx.every(t=>t.sob==0&&t.fora==0&&t.sob2==0),`${nome}: textos de pausa e de hora sem sobrepor e sem cortar (${JSON.stringify(tx)})`);
 ok(tx.every(t=>t.linhas==4),`${nome}: as 4 pausas continuam marcadas com a linha (${tx.map(t=>t.linhas)})`);
 // 2) fim da linha = número grande do quadro; quadro conta situação inválida como "não aberto" (igual ao resumo de Endereços)
 const pc=await p.evaluate(()=>[...document.querySelectorAll('#v-pn .rsk')].map(q=>{const big=q.querySelector('.rbig').textContent.trim(),al=q.querySelector('.spk svg')?.getAttribute('aria-label')||'',m=al.match(/para (\d+)%/);return [big,m?m[1]+'%':'?',q.querySelector('.rsk2').textContent.trim().slice(0,60)]}));
 ok(pc.every(x=>x[0]==x[1]),`${nome}: fim da linha igual ao número do quadro (${pc.map(x=>x[0]+'='+x[1]).join(', ')})`);
 const res=await p.evaluate(()=>{const y=+(document.querySelector('#v-pn .rsk .rsk2').textContent.match(/de (\d+)/)||[])[1];const A=D.r.filter(x=>x.area=='Loja'&&x.sit=='ativo');const u=typeof unicos=='function'?unicos(A):A.flatMap(x=>{const c=cset(x),o=[];for(let n=x.a;n<=x.b;n++)if(!c.has(n))o.push({st:(x.ov&&x.ov[n])||x.cont});return o});return [y,u.length,u.filter(x=>!['contado','contagem','pendente'].includes(x.st)).length]});
 ok(res[0]==res[1]&&res[2]>0,`${nome}: total do quadro de Loja = todos os endereços ativos sem cancelados (${res[0]} = ${res[1]}), incluindo ${res[2]} com situação inválida, que entram como não abertos`);
 // 3) dica: hora real (último ponto = agora; primeiro bloco = 2 dias atrás com data)
 const sv=p.locator('#v-pn .spk svg').first();const bb=await sv.boundingBox();
 const dica=async f=>{if(dev.hasTouch){await p.touchscreen.tap(bb.x+bb.width*f,bb.y+15)}else await p.mouse.move(bb.x+bb.width*f,bb.y+15);await p.waitForTimeout(250);return p.evaluate(()=>document.querySelector('#v-pn .spk .spt').textContent)};
 const fim=await dica(0.995),ini=await dica(0.01);const hh=await p.evaluate(()=>{let m=0;D.r.forEach(x=>{for(const n in (x.qm||{})){const q=x.qm[n];if(q&&q.st=='contado'&&q.em)m=Math.max(m,Date.parse(q.em))}});const d=new Date(m);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')});
 const d2=await p.evaluate(()=>{const d=new Date(Date.now()-50*3600e3);return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')});
 ok(fim.includes(hh),`${nome}: dica no fim mostra a hora real do último endereço contado (${fim} / esperado ${hh})`);ok(ini.includes(d2),`${nome}: dica no começo mostra o dia e a hora reais (${ini}; esperado dia ${d2})`);
 // 4) sem tremor: mudanças que não mexem no gráfico não redesenham; dica continua aberta
 await dica(0.6);const tt0=await p.evaluate(()=>{const sig=()=>[...document.querySelectorAll('#v-pn .spk')].map(s=>{const c=s.cloneNode(true);c.querySelectorAll('.spt,.gx,.gp').forEach(e=>e.remove());const r=s.getBoundingClientRect();return c.className+c.innerHTML+Math.round(r.top)+','+Math.round(r.height)}).join('#');window._sg=new Set([sig()]);window._iv=setInterval(()=>window._sg.add(sig()),40);return !document.querySelector('#v-pn .spk .spt').hidden});
 for(let i=0;i<6;i++){await p.evaluate(i=>{const ks=[...NC_ST.keys()].filter(k=>/\/ranges\//.test(k));for(const k of ks){const d=NC_ST.get(k);if(!d||d.area!='Loja'||d.sit!='ativo'||d.cont=='contado')continue;const n=d.b-i;d.ov=Object.assign({},d.ov||{},{[n]:'contagem'});d.qm=Object.assign({},d.qm||{},{[n]:{st:'contagem',em:'',ini:new Date().toISOString(),por:'x'}});NC_ST.set(k,Object.assign({},d));break}NC_FIRE()},i);await p.waitForTimeout(700)}
 const r4=await p.evaluate(()=>{clearInterval(window._iv);return {m:window._sg.size-1,tt:!document.querySelector('#v-pn .spk .spt').hidden}});
 const mesmoMin=await p.evaluate(()=>new Date().getSeconds()<54);
 ok(r4.m==0||!mesmoMin,`${nome}: 6 mudanças que não mexem no gráfico (em contagem) não mudam nada no gráfico (${r4.m} mudanças visíveis)`);
 ok(!dev.hasTouch?(tt0&&r4.tt):true,`${nome}: a dica do mouse continua aberta enquanto chegam mudanças`);
 // 5) endereço contado chega na hora (tempo real mantido)
 const a0=await p.evaluate(()=>document.querySelector('#v-pn .rsk .rbig').textContent);
 await p.evaluate(()=>{const ks=[...NC_ST.keys()].filter(k=>/\/ranges\//.test(k));let q=0;for(const k of ks){const d=NC_ST.get(k);if(!d||d.area!='Loja'||d.sit!='ativo'||d.cont=='contado')continue;for(let n=d.a+2;n<=d.b&&q<8;n++,q++){d.ov=Object.assign({},d.ov||{},{[n]:'contado'});d.qm=Object.assign({},d.qm||{},{[n]:{st:'contado',em:new Date().toISOString(),ini:'',por:'x'}})}NC_ST.set(k,Object.assign({},d));if(q>=8)break}NC_FIRE()});
 await p.waitForTimeout(500);const a1=await p.evaluate(()=>{const q=document.querySelector('#v-pn .rsk');const al=q.querySelector('.spk svg').getAttribute('aria-label');return [q.querySelector('.rbig').textContent,(al.match(/para (\d+)%/)||[])[1]+'%']});
 ok(a1[0]!=a0&&a1[0]==a1[1],`${nome}: 8 endereços contados em outro aparelho aparecem na hora, no quadro e na linha (${a0} → ${a1[0]}, linha ${a1[1]})`);
 ok(err.length==0,`${nome}: sem erros de página${err.length?': '+err.slice(0,2).join(' | '):''}`);
 await p.locator('#v-pn .rsg').first().screenshot({path:`/tmp/gr/g-${PORTA}-${nome.replace(/\W+/g,'-')}.png`});await ctx.close()}
const f=R.filter(x=>x.startsWith('FALHOU')).length;console.log(`${R.length-f} ok, ${f} falharam`);await b.close();
