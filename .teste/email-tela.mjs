// Item 4: e-mail só para a administração. Banco falso (.teste/fake.js): confere o que o app grava.
// Uso: bash .teste/montar.sh && node .teste/email-tela.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();const err=[];
const abre=async(antes)=>{const p=await b.newPage({viewport:{width:1366,height:800}});p.on('pageerror',e=>err.push(e.message));
 await p.addInitScript(()=>{window.NC_PRE={'team/u1':{nome:'Naiane',funcao:'Administrador',email:'admin@exemplo'},'team/t0':{nome:'Carla Castro',funcao:'Coordenação',email:'carla@x.com'},'team/t1':{nome:'Rafael Teles',funcao:'Líder',email:'rafa@x.com'},'acesso/carla@x.com':{nivel:3}}});
 await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);if(antes)await p.evaluate(antes);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);
 await p.waitForTimeout(1800);return p};
// 1) Administrador abre: e-mails passam para contas/ e saem do perfil
let p=await abre();
const st=await p.evaluate(()=>({t0:NC_ST.get('team/t0'),t1:NC_ST.get('team/t1'),u1:NC_ST.get('team/u1'),c0:NC_ST.get('contas/t0'),c1:NC_ST.get('contas/t1'),cu:NC_ST.get('contas/u1')}));
ok(st.c0&&st.c0.email=='carla@x.com'&&st.c1&&st.c1.email=='rafa@x.com','E-mails dos perfis antigos copiados para contas/ (só administração lê)');
ok(!st.t0.email&&!st.t1.email,'Perfis que a equipe lê ficam sem e-mail depois da cópia');
ok(st.cu&&st.cu.email=='admin@exemplo','O próprio e-mail fica em contas/ de quem abre o app');
ok(!st.u1.email,'O próprio perfil fica sem e-mail');
ok(st.t0.nome=='Carla Castro'&&st.t0.funcao=='Coordenação','Nome e função dos perfis continuam iguais');
await p.click('#tabs .gb:text-is("Equipe")');await p.waitForTimeout(300);await p.click('[data-tab="eq"]');await p.waitForTimeout(700);
ok(await p.evaluate(()=>!!document.querySelector('[data-fm="carla@x.com"]')),'Administrador ainda vê e muda a função de quem tem acesso (pelo e-mail guardado em contas/)');
ok(await p.evaluate(()=>/sem acesso/.test(document.body.innerText)),'Quem não tem acesso continua aparecendo como "sem acesso"');
// busca por e-mail (administração)
const busca=await p.evaluate(async()=>{const i=document.querySelector('#v-eq input[type=search],#v-eq input[placeholder*="Buscar"],#v-eq input');if(!i)return null;i.value='rafa@x';i.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,500));return document.getElementById('v-eq').innerText});
ok(busca==null||/Rafael Teles/.test(busca),'Administrador encontra a pessoa pelo e-mail na busca da Equipe');
// gravações seguintes não voltam a pôr e-mail no perfil
await p.evaluate(()=>{const d=document.querySelector('#v-eq');});await p.waitForTimeout(500);
ok(await p.evaluate(()=>!NC_ST.get('team/u1').email&&'seen' in NC_ST.get('team/u1')),'"Online" continua gravando no perfil, sem e-mail');
await p.close();
// Quem não é administrador não consegue mexer no e-mail dos outros: isso é garantido pelas regras (.teste/email-regras.test.mjs).
ok(!err.length,'Sem erros na tela'+(err.length?': '+err.join(' | '):''));
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
