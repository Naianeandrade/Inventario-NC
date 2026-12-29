const {chromium}=require('playwright');
const API='http://127.0.0.1:8089/v1/projects/demo-envio/databases/(default)/documents/';
const H={Authorization:'Bearer owner'};
const srv=async p=>{const r=await fetch(API+p,{headers:H});return r.status==200?await r.json():null};
const lista=async c=>{const r=await fetch(API+c+'?pageSize=1000',{headers:H});const j=await r.json();return j.documents||[]};
const campo=(d,k)=>{const v=d&&d.fields&&d.fields[k];return v?(v.stringValue??v.integerValue??v.booleanValue??(v.mapValue?v.mapValue.fields:null)):undefined};
let ok=0,ruim=0;const T=(c,m)=>{c?ok++:ruim++;console.log((c?'ok  ':'FALHOU  ')+m)};
const espera=ms=>new Promise(r=>setTimeout(r,ms));
async function abre(ctx){const p=await ctx.newPage();await p.goto('http://127.0.0.1:8777/t.html');await p.evaluate(()=>PRONTO);await espera(300);return p}
const est=p=>p.evaluate(()=>NC_ENVIO.estado());
(async()=>{await fetch('http://127.0.0.1:8089/emulator/v1/projects/demo-envio/databases/(default)/documents',{method:'DELETE'});
const b=await chromium.launch();const ctx=await b.newContext();let p=await abre(ctx);
T((await est(p)).persiste===true,'Aparelho guarda as gravações (persistência ligada)');
// A. online
await p.evaluate(()=>W('set','ranges/a',{cont:'contado'}));await espera(800);
T((await est(p)).pend===0&&campo(await srv('ranges/a'),'cont')==='contado','Com internet: confirmado pelo servidor e só então pendentes = 0');
// B. queda de internet durante o salvamento
await ctx.setOffline(true);await p.evaluate(()=>{dispatchEvent(new Event('offline'));W('set','ranges/b',{cont:'contagem'});W('set','ranges/c',{cont:'contado'});W('upd','ranges/a',{'ov.3':'contado'})});await espera(2500);
let e=await est(p);T(e.pend===3&&!e.online,'Sem internet: 3 alterações ficam "aguardando envio" (não diz salvo)');
T(await p.evaluate(()=>NC_ENVIO.pendente('ranges/b')),'Registro pendente identificado (ranges/b)');
T(!(await srv('ranges/b')),'Servidor ainda não tem ranges/b');
T((await p.evaluate(()=>LOC('ranges/b'))).cont==='contagem','Mas o aparelho já mostra a alteração');
await ctx.setOffline(false);await p.evaluate(()=>dispatchEvent(new Event('online')));await espera(4000);
e=await est(p);T(e.pend===0,'Internet voltou: tudo confirmado (pendentes = 0)');
T(campo(await srv('ranges/b'),'cont')==='contagem'&&campo(await srv('ranges/c'),'cont')==='contado'&&campo(await srv('ranges/a'),'ov')?.['3']?.stringValue==='contado','Servidor recebeu as 3 alterações');
// C. app fechado sem internet
await ctx.setOffline(true);await p.evaluate(()=>{W('set','posts/m1',{text:'enviada sem internet'})});await espera(500);await p.close();
await ctx.setOffline(false);p=await abre(ctx);const ant=(await est(p));await espera(4000);
T(campo(await srv('posts/m1'),'text')==='enviada sem internet','App fechado sem internet: ao abrir de novo, a mensagem foi enviada sozinha');
T((await est(p)).antigos===false,'Depois de enviar o que ficou de antes, nada fica aguardando');
// D. conexão instável + sem duplicar
for(let i=0;i<30;i++){if(i%5==0){await ctx.setOffline(i%10==0)}await p.evaluate(i=>W('set','posts/x'+i,{n:i}),i);await espera(60)}
await ctx.setOffline(false);await espera(5000);
const L=(await lista('posts')).filter(d=>/\/posts\/x\d+$/.test(d.name));const ids=new Set(L.map(d=>d.name));
T(L.length===30&&ids.size===30&&(await est(p)).pend===0,'Conexão instável: 30 de 30 mensagens chegaram, nenhuma duplicada, nenhuma pendente');
// E. falha do servidor
await p.evaluate(()=>W('set','proibido/z',{a:1}));await espera(1500);e=await est(p);
T(e.nFalhas===1&&e.falha.code==='permission-denied'&&e.pend===0,'Servidor recusa: falha registrada ('+(e.falha&&e.falha.code)+'), nada fica "salvo"');
T(!(await srv('proibido/z'))&&[null,'sem-cache'].includes(await p.evaluate(()=>LOC('proibido/z'))),'Recusado: não está no servidor e o aparelho desfaz a alteração');
// F. dois aparelhos ao mesmo tempo (aparelhos separados = contextos separados)
const ctx2=await b.newContext();const p2=await abre(ctx2);
await Promise.all([p.evaluate(()=>W('upd','ranges/a',{'ov.7':'contado'})),p2.evaluate(()=>W('upd','ranges/a',{'ov.8':'contagem'}))]);await espera(1500);
const ov=campo(await srv('ranges/a'),'ov');T(ov['7']?.stringValue==='contado'&&ov['8']?.stringValue==='contagem'&&ov['3']?.stringValue==='contado','Dois aparelhos marcando números diferentes do mesmo endereço: as duas marcações ficam');
await ctx.setOffline(true);await p.evaluate(()=>W('upd','ranges/a',{'ov.9':'contado'}));await p2.evaluate(()=>W('upd','ranges/a',{'ov.10':'contado'}));await espera(800);await ctx.setOffline(false);await espera(4000);
const ov2=campo(await srv('ranges/a'),'ov');T(ov2['9']?.stringValue==='contado'&&ov2['10']?.stringValue==='contado','Um aparelho sem internet e outro online: ao reconectar, as duas marcações ficam');
await p2.evaluate(()=>W('set','ranges/a',{cont:'pendente'}));await espera(1200);
const ov3=campo(await srv('ranges/a'),'ov');T(!ov3,'(Item 8) Gravação do endereço inteiro por outro aparelho apaga marcações: confirmado que existe, será corrigido no item 8');
console.log(`\n${ok} ok, ${ruim} falharam`);await b.close();process.exit(ruim?1:0)})();
