// Item 15: conta nova com senha de 8+ caracteres, com letras e números. Testa o shim.js de verdade com um Firebase falso.
// Uso: node .teste/senha-tela.mjs   (não precisa de servidor)
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
import {readFileSync} from 'fs';
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const shim=readFileSync(new URL('../shim.js',import.meta.url),'utf8');
const fake=`window.NC_CONFIG={firebase:{apiKey:"teste",projectId:"demo"},admins:[]};window.__C=[];window.__S=[];
const P=()=>Promise.resolve();const coll={doc:()=>({get:()=>Promise.resolve({exists:false,data:()=>({})}),set:P,onSnapshot:()=>()=>{}}),where:function(){return this},onSnapshot:()=>()=>{}};
window.firebase={initializeApp(){},firestore:Object.assign(()=>({settings(){},enablePersistence:P,waitForPendingWrites:P,collection:()=>coll,doc:()=>coll.doc()}),{CACHE_SIZE_UNLIMITED:-1,FieldValue:{serverTimestamp(){},increment(){}}}),
auth:Object.assign(()=>({getRedirectResult:()=>Promise.resolve({}),onAuthStateChanged(f){setTimeout(()=>f(null),0);return()=>{}},createUserWithEmailAndPassword(e,s){__C.push([e,s]);return Promise.reject({code:'auth/network-request-failed'})},signInWithEmailAndPassword(e,s){__S.push([e,s]);return Promise.reject({code:'auth/invalid-credential'})},sendPasswordResetEmail:P,setPersistence:P,signOut:P,currentUser:null}),{GoogleAuthProvider:function(){this.setCustomParameters=()=>{}},Auth:{Persistence:{LOCAL:'local'}}})};`;
const b=await chromium.launch();
for(const [W,H] of [[1366,800],[390,844]]){const tag=W>500?'notebook':'celular';
const p=await b.newPage({viewport:{width:W,height:H}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.setContent(`<!doctype html><html><body><div id="er"></div><div id="net"></div><script>${fake}</script><script>${shim}</script></body></html>`);await p.waitForTimeout(500);
const criar=async(se,se2)=>{await p.evaluate(([se,se2])=>{const el=id=>document.getElementById(id);el('ncNome').value='Teste';el('ncEmail').value='t@x.com';el('ncSenha').value=se;el('ncSenha2').value=se2??se;el('ncCriar').click()},[se,se2]);await p.waitForTimeout(150);return p.evaluate(()=>document.body.innerText)};
const vaiCriar=async()=>{await p.evaluate(()=>{const b=document.getElementById('ncNova');b&&b.click()});await p.waitForTimeout(150)};
await vaiCriar();
ok(await p.evaluate(()=>/mínimo 8 caracteres, com letra e número/.test(document.getElementById('ncSenha')?.placeholder||'')),tag+': o campo de senha diz "mínimo 8 caracteres, com letra e número"');
for(const [se,motivo] of [['abc123','6 caracteres'],['abcdefgh','só letras'],['12345678','só números'],['abc 12','curta com espaço']]){const n0=await p.evaluate(()=>__C.length);const t=await criar(se);
 ok(/pelo menos 8 caracteres, com letras e números/.test(t)&&await p.evaluate(()=>__C.length)==n0,tag+`: senha "${se}" (${motivo}) é recusada antes de criar a conta`)}
let n0=await p.evaluate(()=>__C.length);await criar('nova2026');ok(await p.evaluate(()=>__C.length)==n0+1,tag+': senha "nova2026" (8, letras e números) segue para criar a conta');
n0=await p.evaluate(()=>__C.length);await criar('Ação2026x');ok(await p.evaluate(()=>__C.length)==n0+1,tag+': letras com acento valem');
n0=await p.evaluate(()=>__C.length);let t=await criar('nova2026','nova2027');ok(/não são iguais/.test(t)&&await p.evaluate(()=>__C.length)==n0,tag+': senhas diferentes continuam recusadas');
// quem já tem conta entra com a senha antiga (curta)
await p.evaluate(()=>{const b=document.getElementById('ncVoltar');b&&b.click()});await p.waitForTimeout(150);
await p.evaluate(()=>{const el=id=>document.getElementById(id);el('ncEmail').value='antigo@x.com';el('ncSenha').value='abc123';(el('ncEntrarS')||el('ncEntrar')).click()});await p.waitForTimeout(150);
ok(await p.evaluate(()=>__S.some(x=>x[1]=='abc123')),tag+': quem já tem conta com senha antiga de 6 caracteres continua entrando');
ok(!err.length,tag+': sem erros'+(err.length?': '+err.join(' | '):''));await p.close()}
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
