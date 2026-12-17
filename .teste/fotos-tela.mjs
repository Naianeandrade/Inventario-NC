// Item 12 (E): fotos novas = miniatura no registro + imagem inteira baixada ao abrir. Banco falso (.teste/fake.js).
// Uso: bash .teste/montar.sh && node .teste/fotos-tela.mjs
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1366,height:800}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.getByText('Carregar exemplo').first().click();await p.waitForTimeout(600);await p.evaluate(()=>SEED());await p.waitForTimeout(800);
// câmera falsa: foto 1600x1200 com ruído (tamanho parecido com foto de celular)
await p.evaluate(()=>{window.FOTO_FALSA=(()=>{const c=document.createElement('canvas');c.width=1600;c.height=1200;const g=c.getContext('2d');const im=g.createImageData(1600,1200);for(let i=0;i<im.data.length;i+=4){im.data[i]=(i*7)%255;im.data[i+1]=Math.random()*255;im.data[i+2]=(i>>10)%255;im.data[i+3]=255}g.putImageData(im,0,0);return c.toDataURL('image/jpeg',.8)})();
 window.NC_FOTO=async()=>({d:FOTO_FALSA,by:'u1',nm:'Naiane'})});
const x0=await p.evaluate(()=>{const x=D.r[0];return {id:x.id,n:x.de||1}});
await p.evaluate(async({id,n})=>{const x=D.r.find(r=>r.id==id);await fotoTira(x,n,'c')},x0);await p.waitForTimeout(600);
const docs=await p.evaluate(()=>{const o={};for(const [k,v] of NC_ST)if(/\/fotos(_img)?\//.test(k))o[k]=v;return o});
const meta=Object.entries(docs).find(([k])=>/\/fotos\//.test(k)),img=Object.entries(docs).find(([k])=>/\/fotos_img\//.test(k));
ok(meta&&!meta[1].img&&/^data:image\/jpeg/.test(meta[1].mini||''),'Foto nova: o registro da foto leva só a miniatura');
ok(img&&img[1].img==await p.evaluate(()=>FOTO_FALSA)&&Object.keys(img[1]).sort().join()=='by,img','A imagem inteira vai separada (fotos_img), igual à original');
ok(meta&&img&&meta[0].split('/').pop()==img[0].split('/').pop(),'Registro e imagem com o mesmo número');
const tamMeta=JSON.stringify(meta[1]).length,tamImg=img[1].img.length;
ok(tamMeta*8<tamImg,`Registro da foto ${Math.round(tamMeta/1024)} KB contra imagem ${Math.round(tamImg/1024)} KB (o que todos baixam ao abrir o inventário)`);
ok(['rid','n','area','by','nm','at'].every(k=>k in meta[1]),'Registro mantém endereço, quem tirou e quando');
// Quem tirou vê a foto inteira na hora
await p.evaluate(({id,n})=>{const x=D.r.find(r=>r.id==id);fotoVer(x,n,0)},x0);await p.waitForTimeout(200);
ok(await p.evaluate(()=>{const i=document.querySelector('#fm .fvi');return i&&i.src==FOTO_FALSA&&!i.classList.contains('fvc')}),'Quem tirou vê a foto inteira na hora (sem esperar o envio)');
ok(await p.evaluate(()=>{const i=document.querySelector('#fm .fvt img');return i&&i.src.length<40000}),'Miniaturas da janela usam a imagem pequena');
await p.evaluate(()=>close&&document.querySelector('#fm [data-a="cx"]')?.click());
// Outro aparelho: não tem a imagem na memória
await p.evaluate(()=>{for(const k in FIMG)delete FIMG[k];for(const k in FIMG_ESP)delete FIMG_ESP[k]});
const cardImg=await p.evaluate(()=>{const x=D.r[0];return fotoBtn({x,n:x.de||1,s:'pendente'})});
ok(/<img src="data:image\/jpeg/.test(cardImg)&&cardImg.length<40000,'Quadro do endereço mostra a miniatura (em tempo real, sem baixar a imagem inteira)');
await p.evaluate(()=>{window.__fvi=[];new MutationObserver(()=>{const i=document.querySelector('#fm .fvi');if(i)window.__fvi.push(i.classList.contains('fvc')?'mini':'inteira');const l=document.querySelector('#fvl');if(l)window.__fvi.push('txt:'+l.textContent)}).observe(document.getElementById('fm'),{childList:true,subtree:true})});
await p.evaluate(({id,n})=>{const x=D.r.find(r=>r.id==id);fotoVer(x,n,0)},x0);await p.waitForTimeout(400);
const seq=await p.evaluate(()=>window.__fvi);
ok(seq[0]=='mini'&&seq.includes('txt:Carregando a foto…'),'Outro aparelho: abre mostrando a miniatura e "Carregando a foto…"');
ok(await p.evaluate(()=>{const i=document.querySelector('#fm .fvi');return i&&i.src==FOTO_FALSA&&!i.classList.contains('fvc')}),'Logo depois, a foto inteira aparece');
// Sem a imagem no servidor/aparelho (ex.: sem internet e nunca aberta)
const kImg=img[0];const guard=await p.evaluate(k=>{const v=NC_ST.get(k);NC_ST.delete(k);for(const z in FIMG)delete FIMG[z];for(const z in FIMG_ESP)delete FIMG_ESP[z];return v},kImg);
await p.evaluate(({id,n})=>{const x=D.r.find(r=>r.id==id);fotoVer(x,n,0)},x0);await p.waitForTimeout(400);
ok(/houver internet/.test(await p.evaluate(()=>document.querySelector('#fvl')?.textContent||'')),'Imagem ainda não disponível: avisa "A foto aparece quando houver internet" e mostra a miniatura');
await p.evaluate(([k,v])=>{NC_ST.set(k,v);NC_FIRE()},[kImg,guard]);
// Foto antiga (imagem no próprio registro) continua igual
await p.evaluate(({id})=>{const x=D.r.find(r=>r.id==id);NC_ST.set('projects/'+D.id+'/fotos/antiga1',{rid:id,n:(x.de||1)+1,area:x.area||'Loja',img:FOTO_FALSA,by:'u2',nm:'Carla',at:'2026-11-01T10:00:00Z'});NC_FIRE()},x0);await p.waitForTimeout(400);
await p.evaluate(()=>{for(const z in FIMG_ESP)delete FIMG_ESP[z]});
await p.evaluate(({id,n})=>{const x=D.r.find(r=>r.id==id);fotoVer(x,n+1,0)},x0);await p.waitForTimeout(300);
ok(await p.evaluate(()=>{const i=document.querySelector('#fm .fvi');return i&&i.src==FOTO_FALSA&&!document.querySelector('#fvl')}),'Foto antiga continua abrindo inteira, como antes');
ok(await p.evaluate(()=>Object.keys(FIMG_ESP).length==0),'Foto antiga não faz nova leitura');
ok(await p.evaluate(()=>NC_ST.has('projects/'+D.id+'/fotos/antiga1')&&!!NC_ST.get('projects/'+D.id+'/fotos/antiga1').img),'Foto antiga não foi mexida nem apagada');
// Print do endereço usa as fotos inteiras
const pr=await p.evaluate(async({id,n})=>{const x=D.r.find(r=>r.id==id);for(const z in FIMG)delete FIMG[z];for(const z in FIMG_ESP)delete FIMG_ESP[z];const a=await fotoMini(x,n),b=await fotoMini(x,n+1);return [a.length,a[0]?.length||0,b.length]},x0);
ok(pr[0]==1&&pr[1]>40000&&pr[2]==1,'Print do endereço baixa e usa a foto inteira (nova e antiga)');
// Apagar foto nova (botão já existente) apaga o registro e a imagem dela
await p.evaluate(()=>{window.NC_PERG=async()=>true});
await p.evaluate(({id,n})=>{const x=D.r.find(r=>r.id==id);fotoVer(x,n,0)},x0);await p.waitForTimeout(200);await p.evaluate(()=>fotoApaga());await p.waitForTimeout(400);
ok(await p.evaluate(([a,b])=>!NC_ST.has(a)&&!NC_ST.has(b),[meta[0],img[0]]),'Apagar a foto (botão "Apagar esta", como hoje) tira o registro e a imagem dela');
ok(await p.evaluate(()=>NC_ST.has('projects/'+D.id+'/fotos/antiga1')),'As outras fotos continuam');
ok(!err.length,'Sem erros na tela'+(err.length?': '+err.join(' | '):''));
await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0);
