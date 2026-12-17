// Item 12: conta do consumo estimado (uso.js), sem navegador e sem Firebase.
// Uso: node .teste/uso-conta.mjs
import {readFileSync} from 'fs';import vm from 'vm';
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
function novo(guardado){const ls=new Map(guardado?[['nc-uso-pend',guardado]]:[]);const ev={};
 const w={localStorage:{getItem:k=>ls.has(k)?ls.get(k):null,setItem:(k,v)=>ls.set(k,String(v))},document:{hidden:false,addEventListener:(n,f)=>ev[n]=f},setTimeout:(f)=>{f();return 1},clearTimeout:()=>{},setInterval:()=>1,Date,JSON,Math,Promise};
 w.window=w;vm.runInNewContext(readFileSync('uso.js','utf8'),w);return {U:w.NC_USO,ls,ev,w}}
const doc=(id,d)=>({id,data:()=>d});
const snapC=(docs,mud,meta={})=>({size:docs.length,docs,metadata:Object.assign({fromCache:false,hasPendingWrites:false},meta),docChanges:()=>mud||[]});
// escuta fictícia: devolve a função que entrega respostas
function escuta(U,chave,ehDoc=false){let cb;const des=U.escuta(chave,ehDoc,a=>{cb=a.find(x=>typeof x=='function');return()=>{}},[{includeMetadataChanges:true},()=>{}]);return {manda:s=>cb(s),des}}
let {U,ls}=novo();
const a=escuta(U,'c:tarefas');
a.manda(snapC([doc('1',{x:1}),doc('2',{x:2})],[],{fromCache:true}));
ok(U.pendente().l==0,'Resposta vinda da cópia do aparelho não conta leitura');
a.manda(snapC([doc('1',{x:1}),doc('2',{x:2}),doc('3',{x:3})]));
ok(U.pendente().l==3,'Primeira resposta do servidor: conta todos os documentos (3)');
a.manda(snapC([],[{type:'modified',doc:doc('2',{x:9})}]));
ok(U.pendente().l==4,'Depois: conta só o que mudou (1)');
a.manda(snapC([],[{type:'removed',doc:doc('3',{})}]));
ok(U.pendente().l==4,'Documento que saiu da lista não conta leitura');
a.manda(snapC([],[{type:'modified',doc:doc('2',{x:1})}],{hasPendingWrites:true}));
ok(U.pendente().l==4,'Mudança feita pelo próprio aparelho (ainda não enviada) não conta');
const b=escuta(U,'c:tarefas');b.manda(snapC([doc('1',{x:1})]));
ok(U.pendente().l==4,'Segunda escuta igual no mesmo aparelho não conta de novo (o Firebase junta as duas)');
const c=escuta(U,'c:vazia');c.manda(snapC([]));
ok(U.pendente().l==5,'Consulta vazia conta 1 leitura (como o Google cobra)');
const d=escuta(U,'d:projects/p/meta/estado',true);d.manda({exists:true,data:()=>({a:1}),metadata:{fromCache:false,hasPendingWrites:false}});
ok(U.pendente().l==6,'Escuta de um documento: 1 leitura');
ok(U.pendente().b>0,'Soma o tamanho dos dados recebidos');
U.grava();U.grava(2);U.apaga();
ok(U.pendente().g==3&&U.pendente().e==1,'Conta gravações e exclusões');
ok(JSON.parse(ls.get('nc-uso-pend')).l==6,'O que ainda não foi somado fica guardado no aparelho');
// app fechado e aberto de novo
let n2=novo(ls.get('nc-uso-pend'));ok(n2.U.pendente().l==6&&n2.U.pendente().g==3,'Ao abrir de novo, o que não foi somado continua lá');
// envio recusado (sem internet / regras antigas)
let r=await U.soma(async()=>false);ok(!r&&U.pendente().l==6,'Se o envio falhar, nada se perde');
// envio ok
let enviado=null;r=await U.soma(async(dia,mes,x)=>{enviado={dia,mes,x};U.grava();return true});
ok(r&&enviado.x.l==6&&enviado.x.g==4&&enviado.x.e==1,'Envio soma leituras, gravações (+1 do próprio envio) e exclusões');
ok(enviado.mes==enviado.dia.slice(0,7)&&/^\d{4}-\d\d-\d\d$/.test(enviado.dia),'Envia com o dia do Google (AAAA-MM-DD) e o mês');
ok(U.pendente().l==0&&U.pendente().e==0,'Depois do envio, zera o que foi somado');
ok(U.pendente().g==1,'Gravação feita durante o envio fica para o próximo');
ok(JSON.parse(ls.get('nc-uso-pend')).l==0,'O aparelho guarda o novo estado depois do envio');
r=await U.soma(async()=>true);ok(r,'Próximo envio leva o que ficou');r=await U.soma(async()=>{throw new Error('x')});ok(!r,'Sem nada pendente, não envia');
// dia do Google
ok(U.dia(Date.parse('2026-12-17T07:30:00Z'))=='2026-12-16','04:30 de Brasília ainda conta no dia anterior do Google');
ok(U.dia(Date.parse('2026-12-17T08:30:00Z'))=='2026-12-17','05:30 de Brasília já é o novo dia do Google');
console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
