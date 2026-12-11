window.SEED=function(){const ST=NC_ST,pid=[...ST.keys()].find(k=>/^projects\/[^/]+$/.test(k)).split('/')[1],B='projects/'+pid+'/';
const nm=["Ana Souza","Bruno Lima","Carla Dias","Diego Rocha","Elaine Costa","Fábio Melo","Gabi Nunes","Hugo Alves","Iara Pinto","João Reis","Kátia Lopes","Luan Moura"];
const now=Date.now(),iso=h=>new Date(now-h*3600e3).toISOString();
ST.set('team/u1',{nome:'Naiane',funcao:'Administrador',email:'a@x',em:iso(0),at:iso(0)});
['Carla Castro','Rafael Teles','Bianca Ramos'].forEach((n,i)=>ST.set('team/t'+i,{nome:n,funcao:['Coordenação','Líder','Líder'][i],em:iso(i),at:iso(i)}));
nm.forEach((n,i)=>{const cpf=String(10000000000+i*7919);const p={nome:n,cpf,pix:n.split(' ')[0].toLowerCase()+'@pix',nasc:'1995-0'+(1+i%9)+'-1'+i%9,alerta:i==4,sinais:i==4?['Faltou no último']:[],sinal:''};ST.set('pessoas/'+cpf,p);
if(i<10)ST.set(B+'people/'+cpf,Object.assign({},p,{ent:i<9?iso(6+i%2):'',sai:i<4?iso(1):'',extra:i==2?30:0,pago:i<2?iso(0.5):''}))});
const t=[['Conferir câmara fria','Rafael Teles','alta','feito'],['Recontar módulo 106 – Açougue','Bianca Ramos','alta','a fazer'],['Imprimir etiquetas do estoque','Carla Castro','med','fazendo'],['Separar pranchetas','Rafael Teles','baixa','a fazer']];
t.forEach((x,i)=>ST.set('tarefas/k'+i,{titulo:x[0],desc:'',resp:'t'+(i%3),respNm:x[1],prazo:'2026-12-1'+(1+i%2),prio:x[2],loja:pid,st:x[3],by:'u1',at:iso(i),feitoEm:x[3]=='feito'?iso(0):''}));
['Ana Souza','Bruno Lima','Carla Dias','Diego Rocha','Elaine Costa'].forEach((n,i)=>ST.set('escala/e'+i,{nome:n,uid:'',data:'2026-12-11',ini:i<3?'06:00':'14:00',fim:i<3?'14:00':'22:00',loja:pid,obs:'',by:'u1',at:iso(i)}));
ST.set('comunicados/c1',{titulo:'Inventário Serrano – sábado',texto:'Chegar às 5h45. Levar documento com foto. Uniforme preto.',imp:true,fixado:true,by:'u1',byNm:'Naiane',at:iso(20),lidos:{u1:true,t0:true}});
ST.set('comunicados/c2',{titulo:'Pagamentos da semana',texto:'Os PIX serão feitos até segunda-feira.',imp:false,fixado:false,by:'t0',byNm:'Carla Castro',at:iso(40),lidos:{u1:true}});
ST.set('reconhecimentos/r1',{para:'t1',paraNm:'Rafael Teles',de:'u1',deNm:'Naiane',selo:'⭐ Destaque',msg:'Organizou o estoque inteiro antes do horário!',at:iso(3),likes:{t0:true}});
[['Bom dia, equipe! Começamos às 6h.','u1','Naiane',5],['Corredor 2 liberado para contagem.','t1','Rafael Teles',3],['Faltam 5 módulos na loja.','t0','Carla Castro',1]].forEach((m,i)=>ST.set(B+'posts/p'+i,{kind:'msg',by:m[1],nm:m[2],at:iso(m[3]),text:m[0]}));
ST.set(B+'meta/pagamento',{diaria:120,hextra:15});
// marcar contagens: set ov / status on ranges
let k=0;[...ST.keys()].filter(x=>x.startsWith(B+'ranges/')).forEach(x=>{const r=ST.get(x);k++;if(k<=20){r.cont='contado'} else if(k<=23){r.cont='contagem'}});
NC_FIRE();}
