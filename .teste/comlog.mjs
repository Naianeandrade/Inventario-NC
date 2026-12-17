// Junção dos PRs (teste das regras): com o item 20, mudança em pessoas, Cadastro Geral e pagamento só entra com o
// registro do histórico na mesma gravação. Este módulo faz o que o app faz: troca setDoc/updateDoc desses caminhos
// por uma gravação em lote com o registro. Usado por .teste/regras-junto.sh nos testes escritos antes do item 20.
import * as F from 'firebase/firestore';
export * from 'firebase/firestore';
const AUD=/^(projects\/[^/]+\/people\/[^/]+|pessoas\/[^/]+|projects\/[^/]+\/meta\/pagamento)$/;
const M=new WeakMap();let n=0;
const ADM=['naianeandrade1720@gmail.com','carlacastro_empresa@hotmail.com'];
globalThis.__ctx=(env,uid,tok)=>{const c=env.authenticatedContext(uid,tok);const f=c.firestore();const inf={uid,email:String(tok&&tok.email||'').toLowerCase(),ver:!!(tok&&tok.email_verified)};M.set(f,inf);if(f._delegate)M.set(f._delegate,inf);return{firestore:()=>f}};
async function nivel(db,i){if(!i||!i.ver)return 0;if(ADM.includes(i.email))return 4;try{const s=await F.getDoc(F.doc(db,'acesso/'+i.email));return s.exists()?(s.data().nivel||1):0}catch(e){return 0}}
async function lote(ref,o,tipo){const db=ref.firestore,i=M.get(db);if(!i)return tipo=='set'?F.setDoc(ref,o):F.updateDoc(ref,o);
 const h='t'+Date.now()+'x'+(n++);let antes=null;try{const s=await F.getDoc(ref);antes=s.exists()?s.data():null}catch(e){}
 const ks=new Set(Object.keys(o).map(k=>k.split('.')[0]));if(tipo=='set'&&antes)Object.keys(antes).forEach(k=>ks.add(k));ks.delete('hist');
 const b=F.writeBatch(db);
 b.set(F.doc(db,'historico/'+h),{uid:i.uid,nome:'X',nivel:await nivel(db,i),em:F.serverTimestamp(),acao:tipo=='set'&&!antes?'criacao':'alteracao',alvo:ref.path,inv:ref.path.startsWith('projects/')?ref.path.split('/')[1]:'',ref:'',campos:[...ks].slice(0,40),antes:{},depois:{}});
 if(tipo=='set')b.set(ref,{...o,hist:h});else b.update(ref,{...o,hist:h});return b.commit()}
export async function setDoc(ref,o,...r){if(!AUD.test(ref.path)||r.length)return F.setDoc(ref,o,...r);return lote(ref,o,'set')}
export async function updateDoc(ref,o,...r){if(!AUD.test(ref.path)||r.length)return F.updateDoc(ref,o,...r);return lote(ref,o,'update')}
