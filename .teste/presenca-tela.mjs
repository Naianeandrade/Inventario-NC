// Item 12: o sinal de "online" vai para presenca/{id} e só é escutado na aba Equipe. Banco falso (.teste/fake.js).
// Uso: bash .teste/montar.sh && node .teste/presenca-tela.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();
let T_ABRE=0;async function abre(recusa){const p=await b.newPage({viewport:{width:1366,height:800}});const err=[];p.on('pageerror',e=>err.push(e.message));
 await p.clock.install();await p.goto('http://localhost:8766/index.html');await p.clock.runFor(2500);T_ABRE=await p.evaluate(()=>(NC_ST.get('team/u1')||{}).seen||0);
 if(recusa)await p.evaluate(()=>{window.NC_RECUSA_PRES=true});
 await p.getByText('Carregar exemplo').first().click();await p.clock.runFor(800);await p.evaluate(()=>SEED());await p.clock.runFor(1500);return {p,err}}
const aba=async(p,g,t)=>{await p.click(`#tabs .gb:text-is("${g}")`);await p.clock.runFor(300);await p.click(`[data-tab="${t}"]`);await p.clock.runFor(1200)};
const st=(p,k)=>p.evaluate(k=>{const v=NC_ST.get(k);return v?JSON.parse(JSON.stringify(v)):null},k);
// 1) regras novas publicadas
let {p,err}=await abre(false);
ok((await p.evaluate(()=>NC_ATIVAS.presenca||0))==0,'Fora da aba Equipe: ninguém escuta a presença');
ok(T_ABRE>0,'Ao abrir, o perfil recebe o horário (como antes)');
await p.evaluate(()=>{const v=NC_ST.get('team/u1')||{};v.seen=Date.now();NC_ST.set('team/u1',v)});const t0=(await st(p,'team/u1')).seen;
await p.clock.runFor(46000*3);
const pr=await st(p,'presenca/u1'),t1=(await st(p,'team/u1'))?.seen||0;
ok(pr&&Object.keys(pr).join()=='seen'&&pr.seen>t0,'A cada 45 s grava só o horário em presenca (documento pequeno)');
ok(t1==t0,'O perfil (com foto) não é regravado a cada 45 s');
await aba(p,'Equipe','eq');ok((await p.evaluate(()=>NC_ATIVAS.presenca||0))==1,'Na aba Equipe: escuta a presença');
const agora=await p.evaluate(()=>Date.now());
await p.evaluate(a=>{NC_ST.set('team/uX',{nome:'Pessoa Nova',seen:a-3600000,funcao:'Inventariante'});NC_ST.set('presenca/uX',{seen:a-5000});NC_ST.set('team/uY',{nome:'Versão Antiga',seen:a-4000,funcao:'Inventariante'});NC_ST.set('team/uZ',{nome:'Saiu Cedo',seen:a-3600000,funcao:'Inventariante'});NC_FIRE()},agora);await p.clock.runFor(800);
const linha=async n=>p.evaluate(n=>{const e=[...document.querySelectorAll('#eqL *')].find(x=>x.children.length==0&&x.textContent.trim()==n);let r=e;for(let i=0;i<6&&r&&!r.querySelector('.rb');i++)r=r.parentElement;return r&&r.querySelector('.rb')?r.querySelector('.rb').textContent:''},n);
ok(/online/.test(await linha('Pessoa Nova')),'Quem já usa o app novo aparece online (pela presença)');
ok(/online/.test(await linha('Versão Antiga')),'Quem ainda está com a versão antiga também aparece online (pelo perfil)');
ok(/visto/.test(await linha('Saiu Cedo')),'Quem saiu há 1 hora aparece como "visto há…"');
ok(/online/.test(await linha('Naiane')),'A própria pessoa aparece online');
await aba(p,'Inventário','pn');ok((await p.evaluate(()=>NC_ATIVAS.presenca||0))==0,'Saindo da aba Equipe: para de escutar a presença');
ok(!err.length,'Sem erros na tela'+(err.length?': '+err.join(' | '):''));await p.close();
// 2) regras ainda não publicadas: presença recusada -> continua gravando no perfil como antes
({p,err}=await abre(true));const a0=(await st(p,'team/u1'))?.seen||0;await p.clock.runFor(46000*2);const a1=(await st(p,'team/u1'))?.seen||0;
ok(a1>a0,'Se o servidor recusar a presença (regras antigas), o perfil continua recebendo o horário: ninguém some do "online"');
ok(!(await p.evaluate(()=>document.querySelector('#er')&&getComputedStyle(document.querySelector('#er')).display!='none'&&/permiss/i.test(document.querySelector('#er').textContent))),'Recusa da presença não mostra aviso de erro');
ok(!err.length,'Sem erros na tela (regras antigas)');
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
