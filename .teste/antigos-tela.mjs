// Item 12 (D): registros antigos sob demanda. Banco falso (.teste/fake.js). Nada é apagado; tudo segue em tempo real.
// Uso: bash .teste/montar.sh && node .teste/antigos-tela.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();
const aba=async(p,g,t)=>{await p.click(`#tabs .gb:text-is("${g}")`);await p.waitForTimeout(200);await p.click(`[data-tab="${t}"]`);await p.waitForTimeout(600)};
for(const [W,H] of [[1366,800],[390,844]]){const tag=W>500?'notebook':'celular';
const p=await b.newPage({viewport:{width:W,height:H}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(800);
await p.evaluate(()=>{const v=n=>new Date(Date.now()-n*864e5).toISOString();const S=(k,o)=>NC_ST.set(k,Object.assign({loja:D.id},o));
 S('comunicados/cVelho',{titulo:'Velho comum',texto:'x',at:v(100),lidos:{}});S('comunicados/cFix',{titulo:'Velho fixado',texto:'x',at:v(200),fixado:true,lidos:{}});
 S('comunicados/cImp',{titulo:'Velho importante',texto:'x',at:v(150),imp:true,lidos:{}});S('comunicados/cNovo',{titulo:'Recente C',texto:'x',at:v(3),lidos:{}});
 S('tarefas/tVelhaFeita',{titulo:'Velha feita',st:'feito',at:v(120),feitoEm:v(90)});S('tarefas/tVelhaAberta',{titulo:'Velha aberta',st:'a fazer',at:v(120),feitoEm:''});
 S('tarefas/tFeitaAgora',{titulo:'Velha feita ontem',st:'feito',at:v(120),feitoEm:v(1)});
 S('reconhecimentos/rVelho',{para:'u1',de:'u2',selo:'x',msg:'Rec antigo',at:v(100),likes:{}});S('reconhecimentos/rNovo',{para:'u1',de:'u2',selo:'x',msg:'Rec recente',at:v(2),likes:{}});
 S('escala/eVelha',{data:v(100).slice(0,10),nome:'Turno Antigo',ini:'08:00',fim:'12:00'});NC_FIRE()});
await p.waitForTimeout(600);
const total0=await p.evaluate(()=>NC_ST.size);
const ve=async t=>(await p.getByText(t,{exact:true}).locator('visible=true').count())>0;
// Comunicados
await aba(p,'Comunicação','com');
ok(await ve('Recente C'),tag+': comunicado recente aparece');
ok(await ve('Velho fixado'),tag+': comunicado fixado antigo sempre aparece');
ok(await ve('Velho importante'),tag+': comunicado importante antigo sempre aparece');
ok(!(await ve('Velho comum')),tag+': comunicado comum com mais de 60 dias não é baixado ao abrir');
ok(/Mostrando os últimos 60 dias/.test(await p.locator('#v-com .antb').innerText()),tag+': aviso "Mostrando os últimos 60 dias" em Comunicados');
await p.click('#v-com [data-antver]');await p.waitForTimeout(600);
ok(await ve('Velho comum'),tag+': "Ver comunicados mais antigos" traz o antigo para a lista');
ok(await p.locator('#v-com .antb').count()==0,tag+': depois de carregar, o aviso some');
await p.evaluate(()=>{NC_ST.set('comunicados/cAoVivo',{loja:D.id,titulo:'Chegou agora',texto:'x',at:new Date().toISOString(),lidos:{}});NC_FIRE()});await p.waitForTimeout(500);
ok(await ve('Chegou agora'),tag+': comunicado novo chega na hora (tempo real)');
// Tarefas
await aba(p,'Equipe','tar');await p.click('#v-tar [data-ft="abertas"]');await p.waitForTimeout(300);
ok(await ve('Velha aberta'),tag+': tarefa em aberto antiga sempre aparece');
await p.click('#v-tar [data-ft="feitas"]');await p.waitForTimeout(300);
ok(await ve('Velha feita ontem'),tag+': tarefa antiga concluída há pouco continua aparecendo');
ok(!(await ve('Velha feita')),tag+': tarefa concluída há mais de 60 dias não é baixada ao abrir');
await p.evaluate(()=>{const t=NC_ST.get('tarefas/tVelhaAberta');t.st='feito';t.feitoEm=new Date().toISOString();NC_FIRE()});await p.waitForTimeout(400);
ok(await ve('Velha aberta'),tag+': ao concluir uma tarefa antiga, ela continua na lista (em Feitas)');
ok(/concluídas nos últimos 60 dias/.test(await p.locator('#v-tar .antb').innerText()),tag+': aviso em Tarefas');
await p.click('#v-tar [data-antver]');await p.waitForTimeout(600);
ok(await ve('Velha feita'),tag+': "Ver tarefas concluídas mais antigas" traz a antiga');
// Reconhecimentos
await aba(p,'Equipe','rec');await p.selectOption('#frm','');await p.waitForTimeout(300);
ok(await ve('Rec recente')&&!(await ve('Rec antigo')),tag+': reconhecimentos: só os últimos 60 dias ao abrir');
await p.click('#v-rec [data-antver]');await p.waitForTimeout(600);await p.selectOption('#frm','').catch(()=>{});await p.waitForTimeout(300);
ok(await ve('Rec antigo'),tag+': "Ver reconhecimentos mais antigos" traz o antigo');
// Escala
await aba(p,'Equipe','esc');
let achou=false;for(let i=0;i<16;i++){await p.click('#v-esc [data-ew="-7"]');await p.waitForTimeout(250);if(await p.getByText('Turno Antigo').count()){achou=true;break}}
ok(achou,tag+': ao voltar as semanas, o turno antigo aparece');
await p.click('#v-esc [data-ew="7"]');await p.waitForTimeout(300);await p.click('#v-esc [data-ew="-7"]');await p.waitForTimeout(300);
ok(await p.getByText('Turno Antigo').count()>0,tag+': indo e voltando, o turno antigo continua aparecendo');
await p.click('#v-esc [data-ew="0"]');await p.waitForTimeout(400);
ok(await p.evaluate(()=>NC_ST.size)>=total0,tag+': nada foi apagado do banco');
ok(!err.length,tag+': sem erros na tela'+(err.length?': '+err.join(' | '):''));
await p.close()}
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
