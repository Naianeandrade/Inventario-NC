const {chromium}=require('playwright');
const API='http://127.0.0.1:8089/v1/projects/demo-saida/databases/(default)/documents/';const H={Authorization:'Bearer owner'};
const srv=async p=>{const r=await fetch(API+p,{headers:H});return r.status==200?await r.json():null};
const val=v=>v==null?undefined:v.stringValue??(v.integerValue!=null?+v.integerValue:undefined)??v.doubleValue??v.booleanValue??(v.mapValue?Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,val(x)])):v.nullValue===null?null:undefined);
const doc=async p=>{const d=await srv(p);return d?Object.fromEntries(Object.entries(d.fields||{}).map(([k,x])=>[k,val(x)])):null};
const semente=async(p,o)=>{const f={};for(const[k,v]of Object.entries(o))f[k]=typeof v=='number'?{integerValue:String(v)}:typeof v=='object'?{mapValue:{fields:{}}}:{stringValue:v};await fetch(API+p,{method:'PATCH',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({fields:f})})};
let ok=0,ruim=0;const T=(c,m)=>{c?ok++:ruim++;console.log((c?'ok  ':'FALHOU  ')+m)};const z=ms=>new Promise(r=>setTimeout(r,ms));
const limpa=()=>fetch('http://127.0.0.1:8089/emulator/v1/projects/demo-saida/databases/(default)/documents',{method:'DELETE'});
async function aparelhos(b,n){const L=[];for(let i=0;i<n;i++){const ctx=await b.newContext();const p=await ctx.newPage();await p.goto('http://127.0.0.1:8778/t.html?d=a'+i);await p.evaluate(()=>PRONTO);L.push({ctx,p,i})}await z(800);return L}
const esvazia=async(L,ms=60000)=>{const t0=Date.now();while(Date.now()-t0<ms){const f=await Promise.all(L.map(a=>a.p.evaluate(()=>fila())));if(f.every(x=>x==0))return true;await z(500)}return false};
const fecha=async L=>{for(const a of L)await a.ctx.close()};
(async()=>{const b=await chromium.launch();
for(const N of [2,5,10]){console.log(`\n=== ${N} aparelhos ===`);await limpa();
 await semente('projects/p1',{nome:'Loja A'});await semente('projects/p1/ranges/r1',{area:'Loja',a:1,b:999,desc:'Corredor',resp:'',cont:'pendente',ov:{},qm:{}});
 await semente('projects/p1/people/111',{nome:'Ana',cpf:'111',ent:'',sai:'',extra:0,pago:''});
 const L=await aparelhos(b,N);
 // 1. cada aparelho marca 10 números diferentes do mesmo endereço; metade com internet instável; um fica sem internet um tempo
 const inst=L.filter(a=>a.i%2==1);const off=L[L.length-1];await off.ctx.setOffline(true);
 const tog=setInterval(()=>inst.forEach(a=>{if(a!==off)a.ctx.setOffline(Math.random()<0.5).catch(()=>{})}),400);
 await Promise.all(L.map(async a=>{for(let k=0;k<10;k++){await a.p.evaluate(([n,st])=>marca('r1',n,st),[String(100+a.i*10+k),k%2?'contado':'contagem']);await z(30)}}));
 // 2. campos diferentes do mesmo endereço e da mesma pessoa ao mesmo tempo
 await Promise.all([L[0].p.evaluate(()=>campo('r1','desc','Corredor 1 - massas')),L[1].p.evaluate(()=>campo('r1','resp','Rafael')),L[0].p.evaluate(()=>pessoa('111',{sai:'2026-12-16T17:00:00.000Z'})),L[1].p.evaluate(()=>pessoa('111',{extra:30}))]);
 await z(1500);clearInterval(tog);for(const a of inst)await a.ctx.setOffline(false);
 const fOff=await off.p.evaluate(()=>fila());await off.ctx.setOffline(false);
 const vazio=await esvazia(L);const r1=await doc('projects/p1/ranges/r1');const nm=Object.keys(r1.ov||{}).filter(k=>+k>=100&&+k<200).length;
 T(vazio,'Todas as filas foram enviadas (o aparelho sem internet tinha '+fOff+' item(s) guardado(s))');
 T(nm===N*10,`Contagens de ${N} aparelhos no mesmo endereço: ${nm} de ${N*10} gravadas`);
 T(Object.keys(r1.qm||{}).filter(k=>+k>=100).length===N*10,'Quem contou e o horário de cada número também ficaram');
 T(r1.desc==='Corredor 1 - massas'&&r1.resp==='Rafael','Campos diferentes do mesmo endereço preservados (descrição e responsável)');
 const ana=await doc('projects/p1/people/111');T(ana.sai==='2026-12-16T17:00:00.000Z'&&ana.extra===30,'Campos diferentes da mesma pessoa preservados (saída e hora extra)');
 let C=(await Promise.all(L.map(a=>a.p.evaluate(()=>CONF.length)))).reduce((s,x)=>s+x,0);T(C===0,'Nenhum conflito falso quando os campos são diferentes');
 // 3. mesmo campo ao mesmo tempo
 await Promise.all(L.map(a=>a.p.evaluate(i=>campo('r1','desc','Descrição do aparelho '+i),a.i)));await esvazia(L);
 const d3=(await doc('projects/p1/ranges/r1')).desc;const conf3=(await Promise.all(L.map(a=>a.p.evaluate(()=>CONF.filter(c=>c.k=='["desc"]').map(c=>c.servidor))))).flat();
 T(/Descrição do aparelho \d+/.test(d3)&&conf3.length===N-1&&conf3.every(v=>v===d3),`Mesmo campo em ${N} aparelhos: ficou um valor ("${d3}") e os outros ${N-1} foram avisados, nenhum em silêncio`);
 // 4. versão antiga não cobre a nova (aparelho sem internet)
 await L[0].ctx.setOffline(true);await z(300);await L[1].p.evaluate(()=>campo('r1','resp','Bianca'));await esvazia([L[1]]);
 await L[0].p.evaluate(()=>campo('r1','resp','Carla (sem internet)'));await L[0].p.evaluate(()=>marca('r1','900','contado'));await z(300);await L[0].ctx.setOffline(false);await esvazia(L);
 const r4=await doc('projects/p1/ranges/r1');const c4=await L[0].p.evaluate(()=>CONF.filter(c=>c.k=='["resp"]').length);
 T(r4.resp==='Bianca'&&c4===1,'Aparelho que estava sem internet não cobriu o valor mais novo de outro (e foi avisado)');
 T(r4.ov['900']==='contado','A contagem que ele fez sem internet foi gravada (campo sem conflito)');
 // 5. entrada da mesma pessoa registrada em dois aparelhos ao mesmo tempo
 await Promise.all([L[0].p.evaluate(()=>pessoa('111',{ent:'2026-12-16T08:00:00.000Z'})),L[1].p.evaluate(()=>pessoa('111',{ent:'2026-12-16T08:01:00.000Z'}))]);await esvazia(L);
 const a5=await doc('projects/p1/people/111');const c5=(await Promise.all(L.slice(0,2).map(a=>a.p.evaluate(()=>CONF.filter(c=>c.k=='["ent"]').length)))).reduce((s,x)=>s+x,0);
 T(/T08:0[01]/.test(a5.ent)&&c5===1,'Entrada registrada ao mesmo tempo em 2 aparelhos: ficou a primeira ('+a5.ent.slice(11,16)+') e o outro foi avisado');
 // 6. escalar a mesma pessoa em dois aparelhos (um sem internet) não apaga a entrada
 await L[1].ctx.setOffline(true);await L[0].p.evaluate(()=>escala('222'));await esvazia([L[0]]);await L[0].p.evaluate(()=>pessoa('222',{ent:'2026-12-16T09:00:00.000Z'}));await esvazia([L[0]]);
 await L[1].p.evaluate(()=>escala('222'));await z(300);await L[1].ctx.setOffline(false);await esvazia(L);
 const p6=await doc('projects/p1/people/222');T(p6&&p6.ent==='2026-12-16T09:00:00.000Z','Escalar a mesma pessoa em outro aparelho não apagou a entrada já registrada');
 // 7. pagamento e hora extra ao mesmo tempo
 await Promise.all([L[0].p.evaluate(()=>pessoa('111',{pago:'2026-12-16T18:00:00.000Z'})),L[N-1].p.evaluate(()=>pessoa('111',{diaria:150}))]);await esvazia(L);
 const a7=await doc('projects/p1/people/111');T(a7.pago==='2026-12-16T18:00:00.000Z'&&a7.diaria===150,'Pagamento e diária gravados juntos por aparelhos diferentes');
 // 8. app fechado com fila, sem internet: ao abrir de novo envia sem duplicar
 const a=L[0];await a.ctx.setOffline(true);await a.p.evaluate(()=>{marca('r1','950','contado');pessoa('111',{extra:45})});await z(200);await a.p.close();await a.ctx.setOffline(false);
 const p2=await a.ctx.newPage();await p2.goto('http://127.0.0.1:8778/t.html?d=a0');await p2.evaluate(()=>PRONTO);a.p=p2;await esvazia(L);
 const r8=await doc('projects/p1/ranges/r1'),a8=await doc('projects/p1/people/111');
 T(r8.ov['950']==='contado'&&a8.extra===45,'App fechado sem internet: ao abrir de novo, a fila foi enviada');
 const lp=await fetch(API+'projects/p1/people',{headers:H}).then(r=>r.json());T((lp.documents||[]).length===2,'Sem registros duplicados (2 pessoas no inventário)');
 const F=(await Promise.all(L.map(a=>a.p.evaluate(()=>FALHAS.length)))).reduce((s,x)=>s+x,0);T(F===0,'Nenhuma gravação perdida por falha');
 await fecha(L)}
console.log(`\n${ok} ok, ${ruim} falharam`);await b.close();process.exit(ruim?1:0)})().catch(e=>{console.log('ERRO',e);process.exit(1)});
