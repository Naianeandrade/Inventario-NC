// Item 16: o nome "NC Inventário" no cabeçalho, na aba do navegador e na tela de entrar. Tira fotos em notebook e celular.
// Uso: bash .teste/montar.sh && node .teste/nome-tela.mjs [prefixo]
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
import {readFileSync,mkdirSync} from 'fs';
const PRE=process.argv[2]||'depois';const OUT='/tmp/nc-teste/fotos';mkdirSync(OUT,{recursive:true});
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const shim=readFileSync(new URL('../shim.js',import.meta.url),'utf8');
const fake=`window.NC_CONFIG={firebase:{apiKey:"teste",projectId:"demo"},admins:[]};
const P=()=>Promise.resolve();const coll={doc:()=>({get:()=>Promise.resolve({exists:false,data:()=>({})}),set:P,onSnapshot:()=>()=>{}}),where:function(){return this},onSnapshot:()=>()=>{}};
window.firebase={initializeApp(){},firestore:Object.assign(()=>({settings(){},enablePersistence:P,waitForPendingWrites:P,collection:()=>coll,doc:()=>coll.doc()}),{CACHE_SIZE_UNLIMITED:-1,FieldValue:{serverTimestamp(){},increment(){}}}),
auth:Object.assign(()=>({getRedirectResult:()=>Promise.resolve({}),onAuthStateChanged(f){setTimeout(()=>f(null),0);return()=>{}},signOut:P}),{GoogleAuthProvider:function(){},Auth:{Persistence:{LOCAL:1}}})};`;
const b=await chromium.launch();
for(const [W,H] of [[1366,800],[390,844]]){const tag=W>500?'notebook':'celular';
 // tela de entrar (shim.js de verdade, Firebase falso)
 let p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2});let err=[];p.on('pageerror',e=>err.push(e.message));
 await p.setContent(`<!doctype html><html><head><base href="http://localhost:8766/"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#1c1c1a"><div id="er"></div><div id="net"></div><script>${fake}</script><script>${shim}</script></body></html>`);await p.waitForTimeout(600);
 const h=await p.evaluate(()=>{const e=[...document.querySelectorAll('h1')].pop();return e?e.textContent:''});
 R.push('info '+tag+': título da tela de entrar = "'+h+'"');if(PRE=='depois')ok(h=='NC Inventário',tag+': tela de entrar mostra "NC Inventário"');
 await p.screenshot({path:`${OUT}/item-16-${PRE}-entrar-${tag}.png`});ok(!err.length,tag+' (entrar): sem erros'+(err.length?': '+err.join(' | '):''));await p.close();
 // app: cabeçalho e aba do navegador
 p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2});err=[];p.on('pageerror',e=>err.push(e.message));
 await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(900);
 const h1=await p.evaluate(()=>document.getElementById('h1').textContent);await p.evaluate(()=>{window.tituloN=-2});await p.waitForTimeout(300);
 const tt=await p.title();R.push('info '+tag+': cabeçalho = "'+h1+'", aba = "'+tt+'"');
 if(PRE=='depois'){ok(h1=='NC Inventário',tag+': cabeçalho mostra "NC Inventário"');ok(/NC Inventário$/.test(tt)&&!/Controle/.test(tt),tag+': aba do navegador = "'+tt+'"')}
 await p.screenshot({path:`${OUT}/item-16-${PRE}-cabecalho-${tag}.png`,clip:{x:0,y:0,width:W,height:W>500?260:330}});ok(!err.length,tag+' (app): sem erros'+(err.length?': '+err.join(' | '):''));await p.close()}
await b.close();console.log(R.join('\n'));const f=R.filter(x=>x.startsWith('FALHOU')).length;console.log(R.filter(x=>x.startsWith('ok')).length+' ok, '+f+' falharam');process.exit(f?1:0);
