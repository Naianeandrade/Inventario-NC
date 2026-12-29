(function(){
const _q=new URLSearchParams(location.search);window.NC_NIVEL=+(_q.get("nv")||4);window.NC_VER=_q.get("ver")=="1";window.NC_LOJAS=[];
const ST=new Map(), L=new Set(), ATV={};window.NC_ATIVAS=ATV;
const parent=p=>p.split('/').slice(0,-1).join('/');
const snapDoc=p=>({id:p.split('/').pop(),exists:ST.has(p),metadata:{fromCache:false,hasPendingWrites:false},data:()=>ST.has(p)?JSON.parse(JSON.stringify(ST.get(p))):undefined,ref:{path:p}});
function colDocs(p,ws){return [...ST.keys()].filter(k=>parent(k)===p).map(snapDoc).filter(d=>ws.every(([f,o,v])=>{const x=d.data()[f];if(o=='!=')return x!==undefined&&x!==v;if(x===undefined)return false;return o=='=='?x===v:o=='>='?x>=v:o=='<='?x<=v:o=='>'?x>v:o=='<'?x<v:o=='in'?v.includes(x):x===v}))}
function fire(){L.forEach(l=>l())}
function deep(a,b){for(const k in b){if(b[k]&&b[k].__ncApaga){delete a[k];continue}if(b[k]&&typeof b[k]=='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]=='object')deep(a[k],b[k]);else a[k]=b[k]}return a}
function col(p,ws){return{where:(f,o,v)=>col(p,ws.concat([[f,o,v]])),onSnapshot:function(){const cb=[...arguments].find(x=>typeof x=='function');const l=()=>{const docs=colDocs(p,ws);cb({docs,empty:!docs.length,metadata:{fromCache:false,hasPendingWrites:false},docChanges:()=>[]})};L.add(l);ATV[p]=(ATV[p]||0)+1;setTimeout(l,0);return()=>{if(L.delete(l))ATV[p]--}}}}
// Simula o servidor para o item 7: NC_FAKE_OFF=true segura a confirmação (sem internet); NC_FAKE_NEGA=true recusa; NC_FAKE_ATRASO=ms.
const FILA=[];window.NC_FAKE_SOLTA=()=>{FILA.splice(0).forEach(f=>f())};
function srv(p){const pr=new Promise((ok,no)=>{const fim=()=>window.NC_FAKE_NEGA?no(Object.assign(new Error('negado'),{code:'permission-denied'})):ok();if(window.NC_FAKE_OFF)FILA.push(fim);else setTimeout(fim,window.NC_FAKE_ATRASO||0)});if(window.NC_ENVIO)NC_ENVIO.acompanha(p,pr).catch(()=>{});return Promise.resolve()}
const DB={APAGA:{__ncApaga:1},lote:ops=>{ops.forEach(x=>{const d=DB.doc(x.p);x.t=="del"?d.delete():x.t=="set"?d.set(x.o):d.update(x.o)});return Promise.resolve()},collection:p=>col(p,[]),doc:p=>({set:(o,opt)=>{if(opt&&opt.seNaoExiste&&ST.has(p))return srv(p);ST.set(p,JSON.parse(JSON.stringify(o)));setTimeout(fire);return srv(p)},sinal:o=>{if(window.NC_RECUSA_PRES)return Promise.resolve(false);ST.set(p,JSON.parse(JSON.stringify(o)));setTimeout(fire);return Promise.resolve(true)},update:o=>{const cur=ST.get(p)||{};for(const k in o){if(k.includes('.')){const ks=k.split('.');let c=cur;ks.slice(0,-1).forEach(x=>c=c[x]=c[x]||{});c[ks.at(-1)]=o[k]}else if(o[k]&&typeof o[k]=='object'&&!Array.isArray(o[k]))cur[k]=deep(cur[k]||{},o[k]);else cur[k]=o[k]}ST.set(p,cur);setTimeout(fire);return srv(p)},delete:()=>{ST.delete(p);setTimeout(fire);return srv(p)},onSnapshot:function(){const cb=[...arguments].find(x=>typeof x=='function');const l=()=>cb(snapDoc(p));L.add(l);setTimeout(l,0);return()=>L.delete(l)}})};
// cópia de segurança: lê uma coleção (só os filhos diretos) e registra quem baixou
DB.ler=p=>Promise.resolve(colDocs(p,[]).map(d=>({id:d.id,data:d.data()})));
DB.registraCopia=o=>{if(window.NC_COPIA_FALHA)return Promise.reject(Object.assign(new Error('x'),{code:'permission-denied'}));const t=Date.now();ST.set('copias/c'+t,{uid:'u1',email:'admin@exemplo',nome:o.nome||'',em:{toMillis:()=>t},docs:o.docs,bytes:o.bytes,app:'',sha:o.sha});setTimeout(fire);return Promise.resolve()};
const U={me:()=>Promise.resolve({id:'u1',name:'Naiane',email:'admin@exemplo'}),isOwner:()=>Promise.resolve(true),canEdit:()=>Promise.resolve(true),can:()=>Promise.resolve(true),nivel:()=>Promise.resolve(window.NC_NIVEL)};
if(window.NC_PRE)Object.keys(window.NC_PRE).forEach(k=>ST.set(k,window.NC_PRE[k]));window.NC_ST=ST;window.NC_FIRE=fire;window.NC_SAIR=()=>{};
window.claude={use:k=>Promise.resolve(k=='db'?DB:k=='user'?U:null)};
})();
