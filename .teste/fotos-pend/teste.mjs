// Item 12 (E): foto tirada sem internet fica guardada no aparelho, sobrevive ao app fechado e sobe uma vez só quando a internet volta.
import {createRequire} from 'module';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
import {mkdtempSync} from 'fs';
const R=[];const ok=(c,m)=>R.push((c?'ok  ':'FALHOU ')+m);const T=ms=>new Promise(r=>setTimeout(r,ms));
const U='http://127.0.0.1:8790/t.html',API='http://127.0.0.1:8089/v1/projects/demo-cota/databases/(default)/documents/projects/p1/',H={Authorization:'Bearer owner'};
const srv=async p=>{const r=await fetch(API+p,{headers:H});return r.ok?r.json():null};
const IMG='data:image/jpeg;base64,'+'A'.repeat(200000),MINI='data:image/jpeg;base64,'+'B'.repeat(6000);
const dir=mkdtempSync('/tmp/nc-fotos-a-');
const abre=async fora=>{const c=await chromium.launchPersistentContext(dir,{});if(fora)await c.route(/127\.0\.0\.1:8089/,r=>r.abort('internetdisconnected'));const p=c.pages()[0]||await c.newPage();await p.goto(U);await p.evaluate(()=>PRONTO);return {c,p}};
(async()=>{
 let A=await abre(false);await A.p.evaluate(()=>LISTA());await A.c.route(/127\.0\.0\.1:8089/,r=>r.abort('internetdisconnected'));
 await A.p.evaluate(([i,m])=>FOTO('fx1',i,m),[IMG,MINI]);await A.p.evaluate(([i,m])=>FOTO('fx2',i,m),[IMG,MINI]);await T(800);
 let a=await A.p.evaluate(()=>ABRE('fx1'));ok(a&&a.img.length==IMG.length,'Sem internet: a foto tirada abre inteira no próprio aparelho');
 ok(!(await srv('fotos/fx1')),'Sem internet: nada chegou ao servidor ainda');
 await A.c.close();A=await abre(true);await T(1200);
 a=await A.p.evaluate(()=>ABRE('fx2'));ok(a&&a.img.length==IMG.length&&a.pend,'App fechado e aberto de novo, ainda sem internet: a foto continua no aparelho (envio pendente)');
 ok((await A.p.evaluate(()=>LISTA())).filter(f=>/^fx/.test(f.id)).length==2,'As 2 fotos continuam na lista do endereço');
 await A.c.close();A=await abre(false);await A.p.evaluate(()=>ENVIADO());await T(800);
 const i1=await srv('fotos_img/fx1'),i2=await srv('fotos_img/fx2'),m1=await srv('fotos/fx1');
 ok(i1&&i1.fields.img.stringValue.length==IMG.length&&i2,'Internet de volta: as imagens inteiras chegaram ao servidor');
 ok(m1&&m1.fields.mini.stringValue.length==MINI.length&&!m1.fields.img,'O registro da foto chegou com a miniatura');
 const L=((await srv('fotos'))?.documents||[]).filter(d=>/fx\d$/.test(d.name));ok(L.length==2,'Sem duplicar: 2 fotos tiradas, 2 registros no servidor');
 const L2=((await srv('fotos_img'))?.documents||[]).filter(d=>/fx\d$/.test(d.name));ok(L2.length==2,'Sem duplicar: 2 imagens no servidor');
 // Outro aparelho abre a foto pela internet
 const B=await chromium.launch();const pb=await B.newPage();await pb.goto(U);await pb.evaluate(()=>PRONTO);const b=await pb.evaluate(()=>ABRE('fx1'));
 ok(b&&b.img.length==IMG.length&&!b.cache,'Outro aparelho abre a foto inteira (baixada só nessa hora)');
 const lb=await pb.evaluate(()=>LISTA());ok(lb.every(f=>!f.img),'A lista que todos escutam não traz a imagem inteira');
 await B.close();await A.c.close();
 console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0)})();
