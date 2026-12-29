// Item 11: teste com o Firestore de verdade (emulador) e Chromium. Cada "aparelho" é um navegador com dados guardados.
const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>{R.push((c?'ok  ':'FALHOU ')+m)};const T=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch();const U='http://127.0.0.1:8779/t.html';
 const servidor=async(c,doc)=>{const q=await c.newPage();await q.goto(U);await q.evaluate(()=>PRONTO);const v=await q.evaluate(d=>LE(d),doc);await q.close();return v};
 const ctx=await b.newContext();let p=await ctx.newPage();await p.goto(U);ok(await p.evaluate(()=>PRONTO)=="ligado",'Aparelho guarda cópia dos dados (como o app faz)');
 await p.evaluate(()=>{['nc-ok-u1','nc-vl-u1','nc-ver','nc-push-tk','nc-foto-pend','nc-seen-x','nc-vis-seen','nc-cur','nc-inventario-v6','nc-cores','nc_lbsz','nc-emo-rec'].forEach(k=>localStorage.setItem(k,'1'))});
 await p.evaluate(()=>W('projects/p1/people/111',{nome:'Ana',pix:'ana@pix',cpf:'111'}));await p.waitForTimeout(800);
 ok((await p.evaluate(()=>LOC('projects/p1/people/111')))?.pix=='ana@pix','Antes de sair: CPF e PIX estão guardados no aparelho');
 ok((await p.evaluate(()=>IDB())).length>0,'Antes de sair: existe banco local do Firestore');
 // 1) sem internet com alteração pendente: pergunta; Cancelar saída não sai nem apaga
 await ctx.setOffline(true);await p.evaluate(()=>W('projects/p1/ranges/r1',{ov:{1:'contado'}}));
 let r=await p.evaluate(()=>SAIR(false));const s1=await p.evaluate(()=>SAIDA);
 ok(r=="cancelou"&&s1.perguntou==1&&s1.saiu==0,'Sem internet e com alteração não enviada: avisa e não sai ao tocar Cancelar saída');
 ok(s1.op&&s1.op.seguro&&s1.op.nao=="Cancelar saída"&&s1.op.ok=="Aguardar envio e sair"&&!s1.op.perigo,'Opções: Aguardar envio e sair, ou Cancelar saída (Cancelar é o padrão)');
 ok(!/perd/i.test(s1.op.ok+s1.op.nao)&&!/serão perdidas/.test(s1.texto),'Não existe opção de sair perdendo as alterações');
 ok((await p.evaluate(()=>LOC('projects/p1/ranges/r1')))?.ov?.[1]=='contado','Depois de cancelar: a alteração continua guardada');
 // 2) Aguardar e depois cancelar durante a espera
 await p.evaluate(()=>{SAIDA.perguntou=0;SAIR_SEM_ESPERAR(true)});await T(2500);
 let s=await p.evaluate(()=>SAIDA);ok(s.esperou==1&&s.aberta&&s.saiu==0&&s.fim==null,'Aguardar sem internet: fica esperando e não sai');
 ok(s.textos.some(t=>/sem internet/i.test(t)),'Durante a espera mostra que está sem internet e que sai sozinho depois');
 await p.evaluate(()=>CANCELA());await T(900);s=await p.evaluate(()=>SAIDA);
 ok(s.fim=="cancelou"&&s.saiu==0&&!s.aberta,'Cancelar saída durante a espera: continua conectado');
 ok((await p.evaluate(()=>LOC('projects/p1/ranges/r1')))?.ov?.[1]=='contado','Depois de cancelar a espera: a alteração continua guardada');
 // 3) Aguardar; internet volta; envia e sai sozinho
 await p.evaluate(()=>W('projects/p1/ranges/r2',{ov:{2:'contado'}}));
 await p.evaluate(()=>{SAIDA.perguntou=0;SAIDA.esperou=0;SAIR_SEM_ESPERAR(true)});await T(2500);
 ok((await p.evaluate(()=>SAIDA)).saiu==0,'Ainda sem internet: não saiu');
 await ctx.setOffline(false);for(let i=0;i<20&&!(await p.evaluate(()=>SAIDA.fim));i++)await T(500);
 s=await p.evaluate(()=>SAIDA);ok(s.fim=="saiu"&&s.saiu==1&&!s.aberta,'Internet voltou: enviou e saiu sozinho');
 ok((await servidor(ctx,'projects/p1/ranges/r1'))?.ov?.[1]=='contado'&&(await servidor(ctx,'projects/p1/ranges/r2'))?.ov?.[2]=='contado','As alterações feitas sem internet chegaram ao servidor antes de sair');
 const ls=await p.evaluate(()=>Object.keys(localStorage).sort());
 ok(!ls.some(k=>/^nc-(ok-|vl-|ver$|push-tk|foto-pend|seen-|vis-seen|cur$|inventario-v6)/.test(k)),'Anotações do app apagadas (nível, lojas, inventário aberto, aviso, vistos)');
 ok(['nc-cores','nc_lbsz','nc-emo-rec'].every(k=>ls.includes(k)),'Preferências da tela mantidas (cores, etiqueta, emojis)');
 ok(!ls.includes('nc-limpar-aparelho'),'Limpeza completa na hora (sem marca pendente)');
 await p.close();p=await ctx.newPage();await p.goto(U);await p.evaluate(()=>PRONTO);
 await ctx.setOffline(true);let c=await p.evaluate(()=>LOC('projects/p1/people/111'));await ctx.setOffline(false);
 ok(c==null||c=="sem-cache",'Outra pessoa entrando depois: CPF e PIX da conta anterior não estão no aparelho');
 // 4) com tudo enviado: sai sem perguntar
 await p.evaluate(()=>W('projects/p1/people/333',{nome:'Caio',pix:'caio@pix'}));await p.waitForTimeout(800);
 r=await p.evaluate(()=>{SAIDA.perguntou=0;SAIDA.saiu=0;return SAIR(false)});ok(r=="saiu"&&(await p.evaluate(()=>SAIDA.perguntou))==0,'Com tudo enviado: sai sem perguntar');
 // 5) fila do item 8 com algo esperando: também segura a saída
 await p.close();p=await ctx.newPage();await p.goto(U);await p.evaluate(()=>PRONTO);
 await p.evaluate(()=>localStorage.setItem('nc-saida-v1',JSON.stringify([{d:'x'}])));
 r=await p.evaluate(()=>{SAIDA.perguntou=0;SAIDA.saiu=0;return SAIR(false)});ok(r=="cancelou"&&(await p.evaluate(()=>SAIDA.perguntou))==1,'Fila de envio do app com algo esperando: também avisa e não sai');
 await p.evaluate(()=>localStorage.removeItem('nc-saida-v1'));
 // 6) outra aba aberta: não dá para apagar na hora -> fica marcado e apaga ao abrir de novo
 await p.evaluate(()=>W('projects/p1/people/222',{nome:'Bia',pix:'bia@pix'}));await p.waitForTimeout(800);
 const p2=await ctx.newPage();await p2.goto(U);await p2.evaluate(()=>PRONTO);
 r=await p.evaluate(()=>SAIR(true));ok(r=="saiu",'Com outra aba aberta: sai mesmo assim');
 const marca=await p.evaluate(()=>localStorage.getItem('nc-limpar-aparelho'));
 await p2.close();await p.close();
 if(marca=="1"){ok(true,'Outra aba impediu apagar na hora: ficou marcado para apagar ao abrir');
  p=await ctx.newPage();await p.goto(U);ok(await p.evaluate(()=>PRONTO)=="ligado",'Ao abrir de novo: apagou primeiro e só depois ligou a cópia');
  ok(await p.evaluate(()=>localStorage.getItem('nc-limpar-aparelho'))==null,'Marca removida depois de apagar');}
 else {ok(true,'Apagou na hora mesmo com outra aba (navegador permitiu)');p=await ctx.newPage();await p.goto(U);await p.evaluate(()=>PRONTO)}
 await ctx.setOffline(true);const c2=await p.evaluate(()=>LOC('projects/p1/people/222'));await ctx.setOffline(false);
 ok(c2==null||c2=="sem-cache",'Dados da outra aba também não ficaram no aparelho');
 await p.close();
 // 7) aparelho que saiu pela versão antiga (sem limpeza): ao abrir sem ninguém conectado, apaga antes da próxima pessoa entrar
 const c3=await b.newContext();let v=await c3.newPage();await v.goto(U+'?velho=1');await v.evaluate(()=>PRONTO);
 await v.evaluate(()=>W('projects/p1/people/444',{nome:'Davi',pix:'davi@pix'}));await v.waitForTimeout(800);await v.close();
 v=await c3.newPage();await v.goto(U+'?conta=0');await v.evaluate(()=>PRONTO);
 await c3.setOffline(true);c=await v.evaluate(()=>LOC('projects/p1/people/444'));await c3.setOffline(false);
 ok(c==null||c=="sem-cache",'Versão antiga: ao abrir sem conta conectada, a cópia que sobrou é apagada antes de alguém entrar');
 await v.close();
 // 8) versão antiga com alteração ainda não enviada: não apaga (nada pendente se perde)
 const c4=await b.newContext();v=await c4.newPage();await v.goto(U+'?velho=1');await v.evaluate(()=>PRONTO);
 await c4.setOffline(true);await v.evaluate(()=>W('projects/p1/ranges/r9',{ov:{9:'contado'}}));await v.waitForTimeout(500);await v.close();
 await c4.setOffline(false);v=await c4.newPage();await v.goto(U+'?conta=0');await v.evaluate(()=>PRONTO);
 ok(await v.evaluate(()=>localStorage.getItem('nc-limpar-aparelho'))==null&&(await v.evaluate(()=>IDB())).length>0,'Versão antiga com alteração não enviada: a cópia não é apagada');
 let sv=null;for(let i=0;i<12&&!sv;i++){await T(500);sv=await servidor(c4,'projects/p1/ranges/r9')}
 ok(sv?.ov?.[9]=='contado','A alteração pendente não se perdeu e chegou ao servidor');
 // 9) no servidor nada foi apagado
 ok((await v.evaluate(()=>LE('projects/p1/people/111')))?.pix=='ana@pix'&&(await v.evaluate(()=>LE('projects/p1/people/222')))?.pix=='bia@pix'&&(await v.evaluate(()=>LE('projects/p1/people/444')))?.pix=='davi@pix','No servidor nada foi apagado');
 await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0)})();
