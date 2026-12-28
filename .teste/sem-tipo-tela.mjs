import {createRequire} from 'module';const {chromium}=createRequire(import.meta.url)('playwright');
// Mensagens antigas sem tipo: ao abrir o app, o Administrador completa o kind (msg, ou fb se tinha destinatário). Antes: bash .teste/montar.sh
const b=await chromium.launch();const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);const errs=[];
const p=await b.newPage({viewport:{width:1366,height:800}});p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1800);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(1500);await p.evaluate(()=>SEED());await p.waitForTimeout(1000);
const pid=await p.evaluate(()=>{const id=D.id;NC_ST.set('projects/'+id+'/posts/old0',{by:'uX',nm:'Bia Antiga',at:'2026-08-01T10:00:00Z',text:'mensagem antiga sem tipo'});NC_ST.set('projects/'+id+'/posts/oldp',{by:'uX',para:'uY',nm:'Bia Antiga',at:'2026-08-01T10:05:00Z',text:'antiga com destinatário'});NC_FIRE();return id});
await p.waitForTimeout(2500);
const st=await p.evaluate(id=>({a:NC_ST.get('projects/'+id+'/posts/old0'),b:NC_ST.get('projects/'+id+'/posts/oldp'),m:[...NC_ST.keys()].filter(k=>k.startsWith('projects/'+id+'/posts/')).map(k=>NC_ST.get(k)).filter(x=>typeof x.kind!='string').length}),pid);
ok(st.a&&st.a.kind=='msg'&&st.a.text=='mensagem antiga sem tipo','mensagem antiga sem destinatário recebe kind "msg" e o texto fica igual');
ok(st.b&&st.b.kind=='fb'&&st.b.para=='uY','mensagem antiga com destinatário recebe kind "fb" (continua privada)');
ok(st.m==0,'nenhuma mensagem ficou sem tipo');
ok(errs.length==0,'sem erros na tela'+(errs.length?' ('+errs[0]+')':''));
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('ok')).length+' ok, '+R.filter(x=>!x.startsWith('ok')).length+' falharam');await b.close();
