// Item 23: ninguém exclui dados direto no banco pelo app; Cadastro Geral só com registro da exclusão.
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {readFileSync} from 'fs';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp} from 'firebase/firestore';
const RULES=readFileSync(new URL("../firestore.rules", import.meta.url),"utf8");
// Sem o histórico (item 20, PR 14) ninguém consegue criar o registro: a exclusão do Cadastro Geral fica bloqueada até lá.
const HIST=RULES.includes('match /historico/');const COM=HIST?'PERMITIDO':'NEGADO';
const env=await initializeTestEnvironment({projectId:'demo-nc',firestore:{rules:readFileSync(new URL("../firestore.rules", import.meta.url),"utf8"),host:'127.0.0.1',port:8089}});
const seed=async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();const S=(p,o)=>setDoc(doc(d,p),o);
 await S('acesso/adm@x.com',{nivel:4});await S('acesso/coo@x.com',{nivel:3});await S('acesso/lid@x.com',{nivel:2});await S('acesso/inv@x.com',{nivel:1});
 await S('projects/P1',{nome:'Loja A',data:'2026-12-17'});
 await S('projects/P1/ranges/r1',{area:'Loja',a:1,b:10,ov:{}});
 await S('projects/P1/people/111',{nome:'Ana',cpf:'111',pix:'x',hist:'h0'});
 await S('projects/P1/meta/pagamento',{v:{},hist:'h0'});await S('projects/P1/meta/estado',{fechado:false});await S('projects/P1/meta/progresso',{p:[]});
 await S('projects/P1/obs/o1',{t:'obs'});
 await S('pessoas/111',{nome:'Ana',cpf:'111',pix:'x',hist:'hA'});await S('pessoas/222',{nome:'Bia',cpf:'222',pix:'y'})})};
const U=(uid,email)=>env.authenticatedContext(uid,{email,email_verified:true}).firestore();
const adm=U('uAdm','adm@x.com'),coo=U('uCoo','coo@x.com'),lid=U('uLid','lid@x.com'),inv=U('uInv','inv@x.com');
const reg=(uid,alvo)=>({uid,nome:'X',nivel:4,em:serverTimestamp(),acao:'exclusao',alvo,inv:'',ref:'',campos:[],antes:{},depois:{}});
const exclui=(db,uid,cpf,h,alvo)=>{const b=writeBatch(db);b.set(doc(db,'historico/'+h),reg(uid,alvo||'pessoas/'+cpf));b.delete(doc(db,'pessoas/'+cpf));return b.commit()};
let ok=0,ruim=0;const t=async(n,esp,f)=>{await seed();let r;try{await f();r='PERMITIDO'}catch(e){r='NEGADO'}const c=r==esp;c?ok++:ruim++;console.log((c?'ok   ':'FALHA')+' | '+r.padEnd(9)+'| '+n)};
console.log('--- deve ser BLOQUEADO');
for(const [nm,db] of [['Administrador do app',adm],['Coordenação',coo],['Líder',lid]]){
 await t(nm+' exclui faixa direto no banco','NEGADO',()=>deleteDoc(doc(db,'projects/P1/ranges/r1')));
 await t(nm+' exclui pessoa do inventário (ponto/pagamento)','NEGADO',()=>deleteDoc(doc(db,'projects/P1/people/111')));
 await t(nm+' exclui os valores de pagamento','NEGADO',()=>deleteDoc(doc(db,'projects/P1/meta/pagamento')));
 await t(nm+' exclui o estado do inventário','NEGADO',()=>deleteDoc(doc(db,'projects/P1/meta/estado')));
 await t(nm+' exclui a linha de andamento','NEGADO',()=>deleteDoc(doc(db,'projects/P1/meta/progresso')));
 if(HIST)await t(nm+' exclui o inventário (item 10, PR 20)','NEGADO',()=>deleteDoc(doc(db,'projects/P1')));
}
await t('Administrador do app exclui do Cadastro Geral sem registro no histórico','NEGADO',()=>deleteDoc(doc(adm,'pessoas/111')));
await t('Administrador exclui do Cadastro Geral com registro de outro id (aleatório)','NEGADO',()=>exclui(adm,'uAdm','111','qualquer'));
await t('Administrador exclui com registro apontando outra pessoa','NEGADO',()=>exclui(adm,'uAdm','111','exc-pessoas-111-hA','pessoas/222'));
await t('Administrador exclui com registro em nome de outra conta','NEGADO',()=>exclui(adm,'uOutro','111','exc-pessoas-111-hA'));
await t('Coordenação exclui do Cadastro Geral mesmo com registro','NEGADO',()=>exclui(coo,'uCoo','111','exc-pessoas-111-hA'));
if(HIST)await t('Ninguém apaga o registro da exclusão depois','NEGADO',async()=>{await exclui(adm,'uAdm','111','exc-pessoas-111-hA');await deleteDoc(doc(adm,'historico/exc-pessoas-111-hA'))});
console.log('--- deve continuar FUNCIONANDO');
await t('Administrador exclui do Cadastro Geral com o registro da exclusão'+(HIST?'':' (sem o PR 14: bloqueado)'),COM,()=>exclui(adm,'uAdm','111','exc-pessoas-111-hA'));
await t('Cadastro antigo sem histórico: registro com final -0'+(HIST?'':' (sem o PR 14: bloqueado)'),COM,()=>exclui(adm,'uAdm','222','exc-pessoas-222-0'));
if(HIST)await t('Registro da exclusão fica guardado (Administrador lê)','PERMITIDO',async()=>{await exclui(adm,'uAdm','111','exc-pessoas-111-hA');const s=await getDoc(doc(adm,'historico/exc-pessoas-111-hA'));if(!s.exists())throw 0});
await t('Líder exclui observação (como hoje no app)','PERMITIDO',()=>deleteDoc(doc(lid,'projects/P1/obs/o1')));
await t('Administrador arquiva faixa (não exclui)','PERMITIDO',()=>updateDoc(doc(adm,'projects/P1/ranges/r1'),{desc:'ok'}));
console.log('Resultado: '+ok+' de '+(ok+ruim)+' certos');await env.cleanup();process.exit(ruim?1:0);
