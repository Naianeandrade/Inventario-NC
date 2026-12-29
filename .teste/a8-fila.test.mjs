// A8: o caminho de verdade do app (fila do aparelho, saida.js) grava a hora do SERVIDOR e o código do registro,
// e as regras novas aceitam; reaproveitar registro/motivo ou mandar a data do aparelho é recusado.
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {readFileSync} from 'fs';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import {createRequire} from 'module';
const require=createRequire(import.meta.url);const {banco}=require('../saida.js');
const env=await initializeTestEnvironment({projectId:'demo-nc',firestore:{rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8'),host:'127.0.0.1',port:8089}});
await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();
 await d.doc('acesso/coo@x.com').set({nivel:3});await d.doc('acesso/adm2@x.com').set({nivel:4});
 await d.doc('projects/p1').set({nome:'Loja A',data:'2026-12-10',ts:1});await d.doc('projects/p1/meta/estado').set({fechado:false});
 await d.doc('projects/p1/ranges/r1').set({a:1,b:10,area:'Loja',desc:'C1',ov:{1:'contado'},qm:{},cont:'',sit:'ativo',resp:''});});
const SV=firebase.firestore.FieldValue.serverTimestamp;
let n=0,f=0;const ok=(c,m)=>{n++;if(!c)f++;console.log((c?'ok   ':'FALHA')+' | '+m)};
const ctx=(uid,email)=>env.authenticatedContext(uid,{email,email_verified:true}).firestore();
const fsC=ctx('uCoo','coo@x.com');const falhas=[];
const DB=banco(fsC,firebase,{uid:()=>'uCoo',falha:e=>falhas.push(e&&e.code)});
const ler=async p=>{let x;await env.withSecurityRulesDisabled(async c=>{x=(await c.firestore().doc(p).get()).data()});return x};
const espera=async(p,cond,ms=8000)=>{const t0=Date.now();while(Date.now()-t0<ms){const x=await ler(p);if(cond(x))return x;await new Promise(r=>setTimeout(r,200))}return await ler(p)};
// 1) arquivar como o app: registro novo (hora do servidor) e depois a faixa pela fila, com o marcador de hora do servidor
await fsC.doc('projects/p1/arquivo/r1_a1').set({acao:'arquivar',tipo:'faixa',rid:'r1',faixa:'01-10',area:'Loja',desc:'C1',mot:'faixa errada',uid:'uCoo',nome:'Coo',em:SV()});
await DB.doc('projects/p1/ranges/r1').update({arq:true,arqEm:{__ncHora:1},arqPor:'uCoo',arqNm:'Coo',arqMot:'faixa errada',arqReg:'r1_a1'});
let x=await espera('projects/p1/ranges/r1',x=>x&&x.arq===true);
ok(x.arq===true,'faixa arquivada pela fila do aparelho');
ok(x.arqEm&&typeof x.arqEm.toDate=='function'&&Math.abs(x.arqEm.toDate()-Date.now())<60000,'data do arquivamento é a hora do servidor ('+(x.arqEm&&x.arqEm.toDate?x.arqEm.toDate().toISOString():String(x.arqEm))+')');
ok(x.arqReg==='r1_a1','faixa aponta para o registro novo do arquivo');
// 2) restaurar como o app
await fsC.doc('projects/p1/arquivo/r1_v1').set({acao:'restaurar',tipo:'faixa',rid:'r1',faixa:'01-10',area:'Loja',desc:'C1',mot:'voltou',uid:'uCoo',nome:'Coo',em:SV()});
await DB.doc('projects/p1/ranges/r1').update({arq:false,volEm:{__ncHora:1},volPor:'uCoo',volNm:'Coo',volMot:'voltou',volReg:'r1_v1'});
x=await espera('projects/p1/ranges/r1',x=>x&&x.arq===false);
ok(x.arq===false&&x.volEm&&x.volEm.toDate,'faixa restaurada pela fila, com hora do servidor');
// 3) arquivar de novo reaproveitando o registro e o motivo antigos: recusado
const f0=falhas.length;
await DB.doc('projects/p1/ranges/r1').update({arq:true,arqEm:{__ncHora:1},arqPor:'uCoo',arqNm:'Coo',arqMot:'faixa errada'}).catch(()=>{});
await new Promise(r=>setTimeout(r,2500));x=await ler('projects/p1/ranges/r1');
ok(x.arq===false&&falhas.length>f0,'arquivar de novo sem registro novo foi recusado (a faixa continua ativa) e o app foi avisado');
// 4) data do aparelho: recusado
await fsC.doc('projects/p1/arquivo/r1_a2').set({acao:'arquivar',tipo:'faixa',rid:'r1',faixa:'01-10',area:'Loja',desc:'C1',mot:'outra vez',uid:'uCoo',nome:'Coo',em:SV()});
const f1=falhas.length;
await DB.doc('projects/p1/ranges/r1').update({arq:true,arqEm:'2020-01-01T00:00:00Z',arqPor:'uCoo',arqNm:'Coo',arqMot:'outra vez',arqReg:'r1_a2'}).catch(()=>{});
await new Promise(r=>setTimeout(r,2500));x=await ler('projects/p1/ranges/r1');
ok(x.arq===false&&falhas.length>f1,'arquivar com a data do aparelho foi recusado');
// 5) inventário (Administrador): mesma coisa pelo projeto
const fsA=ctx('uAdm','adm2@x.com');const DBA=banco(fsA,firebase,{uid:()=>'uAdm',falha:()=>{}});
await fsA.doc('arquivo_inv/p1_a1').set({acao:'arquivar',pid:'p1',inv:'Loja A',data:'2026-12-10',mot:'encerrado',uid:'uAdm',nome:'Adm',em:SV()});
await DBA.doc('projects/p1').update({arq:true,arqEm:{__ncHora:1},arqPor:'uAdm',arqNm:'Adm',arqMot:'encerrado',arqReg:'p1_a1'});
x=await espera('projects/p1',x=>x&&x.arq===true);
ok(x.arq===true&&x.arqEm&&x.arqEm.toDate&&x.arqReg==='p1_a1','inventário arquivado pela fila, com hora do servidor e registro novo');
// 6) o histórico (registros do arquivo) continua todo lá
let L;await env.withSecurityRulesDisabled(async c=>{L=(await c.firestore().collection('projects/p1/arquivo').get()).docs.map(d=>d.id).sort()});
ok(JSON.stringify(L)==JSON.stringify(['r1_a1','r1_a2','r1_v1']),'registros do arquivo preservados: '+L.join(', '));
console.log(n+' testes, '+f+' falharam');await env.cleanup();process.exit(f?1:0);
