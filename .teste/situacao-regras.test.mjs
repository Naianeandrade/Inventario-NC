// Trava da situação do endereço: o banco só aceita pendente (Não aberto), contagem (Em contagem) e contado (Contado).
// Uso: bash .teste/regras-junto.sh situacao-regras.test.mjs   (emulador local; não toca no Firebase de verdade)
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {readFileSync} from 'fs';
import {doc,setDoc,updateDoc,deleteField} from 'firebase/firestore';
const env=await initializeTestEnvironment({projectId:'demo-nc',firestore:{rules:readFileSync(new URL("../firestore.rules", import.meta.url),"utf8"),host:'127.0.0.1',port:8089}});
const R={a:1,b:10,area:'Loja',desc:'Corredor 1',tipo:'Corredor',lado:'',ov:{1:'contado'},qm:{1:{st:'contado',em:'2026-12-16T10:00:00Z',ini:'',por:'Ana'}},cont:'pendente',sit:'ativo',resp:'',canc:''};
const seed=async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();const S=(p,o)=>setDoc(doc(d,p),o);
 await S('acesso/inv@x.com',{nivel:1});await S('acesso/lid@x.com',{nivel:2});await S('acesso/coo@x.com',{nivel:3});await S('acesso/adm2@x.com',{nivel:4});await S('acesso/vis@x.com',{nivel:1,ver:true,lojas:['Loja A']});
 await S('projects/p1',{nome:'Loja A'});await S('projects/p1/meta/estado',{fechado:false});
 await S('projects/p1/ranges/r1',R);
 // registros antigos como os 14 do ambiente de testes: situação "aberto" em endereços e faixa sem situação
 await S('projects/p1/ranges/velho1',Object.assign({},R,{a:11,b:20,ov:{11:'aberto',12:'aberto',13:'contagem'}}));
 await S('projects/p1/ranges/velho2',{a:21,b:23,area:'Estoque',desc:'Faixa sem situação',tipo:'Gôndola',lado:'',resp:'',sit:'ativo'});
 await S('projects/p1/ranges/velho3',Object.assign({},R,{a:31,b:35,cont:'aberto',ov:{}}));
})};
const U=(uid,email)=>env.authenticatedContext(uid,{email,email_verified:true}).firestore();
const P={Inventariante:U('uInv','inv@x.com'),'Líder':U('uLid','lid@x.com'),'Coordenação':U('uCoo','coo@x.com'),Administrador:U('uAdm','adm2@x.com')};const vis=U('uVis','vis@x.com');
let falhou=0,n=0;const t=async(nome,esp,f)=>{await seed();let r;try{await f();r='PERMITIDO'}catch(e){r='NEGADO'}n++;const ok=r==esp;if(!ok)falhou++;console.log((ok?'ok   ':'FALHA')+' | '+r.padEnd(9)+'| '+nome)};
const tv=async(nome,esp,fs)=>{await seed();let r='PERMITIDO';try{for(const f of fs)await f()}catch(e){r='NEGADO'}n++;const ok=r==esp;if(!ok)falhou++;console.log((ok?'ok   ':'FALHA')+' | '+r.padEnd(9)+'| '+nome)};
const r1=c=>doc(c,'projects/p1/ranges/r1');
const ST=['pendente','contagem','contado'];
console.log('--- transições válidas, endereço por endereço, cada perfil (Não aberto → Em contagem → Contado → Não aberto)');
for(const [pn,c] of Object.entries(P)){
 await tv(`${pn}: endereço 2 passa por Não aberto → Em contagem → Contado → Não aberto`,'PERMITIDO',[()=>updateDoc(r1(c),{'ov.2':'contagem','qm.2':{st:'contagem',em:'',ini:'2026-12-30T10:00:00Z',por:'x'}}),()=>updateDoc(r1(c),{'ov.2':'contado','qm.2':{st:'contado',em:'2026-12-30T10:05:00Z',ini:'2026-12-30T10:00:00Z',por:'x'}}),()=>updateDoc(r1(c),{'ov.2':'pendente','qm.2':{st:'pendente',em:'',ini:'',por:''}})]);
 await tv(`${pn}: situação da faixa inteira passa pelas três`,'PERMITIDO',ST.map(v=>()=>updateDoc(r1(c),{cont:v})));
 await t(`${pn}: Contado direto (sem passar por Em contagem)`,'PERMITIDO',()=>updateDoc(r1(c),{'ov.5':'contado'}));
 await t(`${pn}: volta um Contado para Não aberto`,'PERMITIDO',()=>updateDoc(r1(c),{'ov.1':'pendente'}));
}
console.log('--- gravações inválidas, cada perfil');
const RUINS=[['"aberto"','aberto'],['vazio',''],['"Contado" com maiúscula','Contado'],['"cancelado"','cancelado'],['"concluido"','concluido'],['número 1',1],['verdadeiro',true],['objeto',{st:'contado'}],['lista',['contado']]];
for(const [pn,c] of Object.entries(P)){
 for(const [rn,v] of RUINS)await t(`${pn}: endereço com situação ${rn}`,'NEGADO',()=>updateDoc(r1(c),{'ov.2':v}));
 for(const [rn,v] of RUINS)await t(`${pn}: faixa com situação ${rn}`,'NEGADO',()=>updateDoc(r1(c),{cont:v}));
 await t(`${pn}: situações por endereço que não são uma lista de endereços (texto)`,'NEGADO',()=>updateDoc(r1(c),{ov:'contado'}));
 await t(`${pn}: troca o mapa inteiro com um valor errado no meio`,'NEGADO',()=>updateDoc(r1(c),{ov:{1:'contado',2:'contagem',3:'xyz'}}));
}
console.log('--- visitante continua sem gravar nada');
await t('Visitante marca endereço como Contado','NEGADO',()=>updateDoc(r1(vis),{'ov.2':'contado'}));
await t('Visitante grava situação inválida','NEGADO',()=>updateDoc(r1(vis),{'ov.2':'aberto'}));
console.log('--- seleção de vários (vários endereços na mesma gravação)');
for(const [pn,c] of Object.entries({'Inventariante':P.Inventariante,'Líder':P['Líder']})){
 const muitos={};for(let i=1;i<=10;i++)muitos['ov.'+i]='contado';
 await t(`${pn}: marca 10 endereços como Contado de uma vez`,'PERMITIDO',()=>updateDoc(r1(c),muitos));
 await t(`${pn}: 10 de uma vez com 1 inválido no meio`,'NEGADO',()=>updateDoc(r1(c),Object.assign({},muitos,{'ov.6':'aberto'})));
}
console.log('--- faixa nova (Líder e acima) e importação');
await t('Líder cria faixa com situação Não aberto','PERMITIDO',()=>setDoc(doc(P['Líder'],'projects/p1/ranges/nova'),Object.assign({},R,{a:41,b:50,ov:{},qm:{}})));
await t('Líder cria faixa importada com situações por endereço válidas','PERMITIDO',()=>setDoc(doc(P['Líder'],'projects/p1/ranges/nova'),Object.assign({},R,{a:41,b:50,cont:'contagem',ov:{41:'contado',42:'pendente',43:'contagem'}})));
await t('Líder cria faixa com situação "aberto"','NEGADO',()=>setDoc(doc(P['Líder'],'projects/p1/ranges/nova'),Object.assign({},R,{a:41,b:50,cont:'aberto'})));
await t('Líder cria faixa com endereço de situação inválida','NEGADO',()=>setDoc(doc(P['Líder'],'projects/p1/ranges/nova'),Object.assign({},R,{a:41,b:50,ov:{41:'feito'}})));
await t('Administrador cria faixa com situação inválida','NEGADO',()=>setDoc(doc(P.Administrador,'projects/p1/ranges/nova'),Object.assign({},R,{a:41,b:50,cont:''})));
await t('Inventariante cria faixa (já era proibido)','NEGADO',()=>setDoc(doc(P.Inventariante,'projects/p1/ranges/nova'),Object.assign({},R,{a:41,b:50})));
console.log('--- cancelar não é situação: continua funcionando');
await t('Líder cancela só o endereço 3 (canc + tira a situação do 3)','PERMITIDO',()=>updateDoc(r1(P['Líder']),{canc:'03','ov.3':deleteField()}));
await t('Líder cancela o endereço 1, que estava Contado','PERMITIDO',()=>updateDoc(r1(P['Líder']),{canc:'01','ov.1':deleteField()}));
await t('Líder reativa endereço cancelado','PERMITIDO',async()=>{await updateDoc(r1(P['Líder']),{canc:'03'});await updateDoc(r1(P['Líder']),{canc:''})});
await t('Líder cancela a faixa inteira (sit cancelado)','PERMITIDO',()=>updateDoc(r1(P['Líder']),{sit:'cancelado'}));
await t('Líder troca a situação da faixa na tabela (apaga as situações por endereço)','PERMITIDO',()=>updateDoc(r1(P['Líder']),{cont:'contado',ov:deleteField()}));
console.log('--- registros antigos com valor fora das três (como os 14 do teste): continuam podendo ser trabalhados');
await t('Inventariante marca outro endereço numa faixa que tem "aberto" antigo','PERMITIDO',()=>updateDoc(doc(P.Inventariante,'projects/p1/ranges/velho1'),{'ov.14':'contado'}));
await t('Inventariante corrige o "aberto" antigo para Não aberto','PERMITIDO',()=>updateDoc(doc(P.Inventariante,'projects/p1/ranges/velho1'),{'ov.11':'pendente'}));
await t('Inventariante grava valor errado NOVO nessa faixa','NEGADO',()=>updateDoc(doc(P.Inventariante,'projects/p1/ranges/velho1'),{'ov.15':'xyz'}));
await t('Líder edita a descrição de uma faixa com "aberto" antigo','PERMITIDO',()=>updateDoc(doc(P['Líder'],'projects/p1/ranges/velho1'),{desc:'Corredor 2'}));
await t('Líder cancela endereço numa faixa com "aberto" antigo','PERMITIDO',()=>updateDoc(doc(P['Líder'],'projects/p1/ranges/velho1'),{canc:'16'}));
await t('Inventariante marca endereço numa faixa antiga sem situação','PERMITIDO',()=>updateDoc(doc(P.Inventariante,'projects/p1/ranges/velho2'),{'ov.21':'contagem'}));
await t('Líder dá situação válida a uma faixa antiga sem situação','PERMITIDO',()=>updateDoc(doc(P['Líder'],'projects/p1/ranges/velho2'),{cont:'pendente'}));
await t('Inventariante marca endereço numa faixa antiga com situação "aberto"','PERMITIDO',()=>updateDoc(doc(P.Inventariante,'projects/p1/ranges/velho3'),{'ov.31':'contado'}));
await t('Líder corrige a situação "aberto" antiga da faixa para Não aberto','PERMITIDO',()=>updateDoc(doc(P['Líder'],'projects/p1/ranges/velho3'),{cont:'pendente'}));
await t('Líder troca a situação antiga "aberto" por outra inválida','NEGADO',()=>updateDoc(doc(P['Líder'],'projects/p1/ranges/velho3'),{cont:'fechado'}));
console.log('--- limite conhecido (registrado no relatório)');
await t('Limite: numa faixa que JÁ tem "aberto" antigo, o mesmo valor antigo ainda pode ser repetido em outro endereço','PERMITIDO',()=>updateDoc(doc(P.Inventariante,'projects/p1/ranges/velho1'),{'ov.17':'aberto'}));
await t('Numa faixa sem valor antigo, "aberto" é recusado','NEGADO',()=>updateDoc(r1(P.Inventariante),{'ov.7':'aberto'}));
console.log(`${n} testes, ${falhou} falhas`);
await env.cleanup();process.exit(falhou?1:0);
