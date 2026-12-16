// Item 11: teste com o Firestore de verdade (emulador) e Chromium. Cada "aparelho" é um navegador com dados guardados.
const {chromium}=require('playwright');
const R=[];const ok=(c,m)=>{R.push((c?'ok  ':'FALHOU ')+m)};
(async()=>{const b=await chromium.launch();const U='http://127.0.0.1:8779/t.html';
 const ctx=await b.newContext();let p=await ctx.newPage();await p.goto(U);ok(await p.evaluate(()=>PRONTO)=="ligado",'Aparelho guarda cópia dos dados (como o app faz)');
 await p.evaluate(()=>{['nc-ok-u1','nc-vl-u1','nc-ver','nc-push-tk','nc-foto-pend','nc-seen-x','nc-vis-seen','nc-cur','nc-inventario-v6','nc-cores','nc_lbsz','nc-emo-rec'].forEach(k=>localStorage.setItem(k,'1'))});
 await p.evaluate(()=>W('projects/p1/people/111',{nome:'Ana',pix:'ana@pix',cpf:'111'}));await p.waitForTimeout(800);
 ok((await p.evaluate(()=>LOC('projects/p1/people/111')))?.pix=='ana@pix','Antes de sair: CPF e PIX estão guardados no aparelho');
 ok((await p.evaluate(()=>IDB())).length>0,'Antes de sair: existe banco local do Firestore');
 // 1) sem internet com alteração pendente: pergunta e, ao Voltar, não sai nem apaga
 await ctx.setOffline(true);await p.evaluate(()=>W('projects/p1/ranges/r1',{ov:{1:'contado'}}));
 let r=await p.evaluate(()=>SAIR(false));const s1=await p.evaluate(()=>SAIDA);
 ok(r=="cancelou"&&s1.perguntou==1&&s1.saiu==0,'Sem internet e com alteração não enviada: avisa e não sai ao tocar Voltar');
 ok(s1.op&&s1.op.seguro&&s1.op.nao=="Voltar"&&/perdidas/.test(s1.texto),'O aviso diz que seriam perdidas; Voltar é o padrão');
 ok((await p.evaluate(()=>LOC('projects/p1/ranges/r1')))?.ov?.[1]=='contado','Depois de Voltar: a alteração continua guardada');
 // 2) internet volta: envia e sai sem perguntar
 await ctx.setOffline(false);await p.waitForTimeout(1500);
 await p.evaluate(()=>{SAIDA.perguntou=0});r=await p.evaluate(()=>SAIR(false));const s2=await p.evaluate(()=>SAIDA);
 ok(r=="saiu"&&s2.perguntou==0&&s2.saiu==1,'Com tudo enviado: sai sem perguntar');
 const srv=await (async()=>{const q=await ctx.newPage();await q.goto(U);await q.evaluate(()=>PRONTO);const v=await q.evaluate(()=>LE('projects/p1/ranges/r1'));await q.close();return v})();
 ok(srv?.ov?.[1]=='contado','A alteração feita sem internet chegou ao servidor antes de sair');
 const ls=await p.evaluate(()=>Object.keys(localStorage).sort());
 ok(!ls.some(k=>/^nc-(ok-|vl-|ver$|push-tk|foto-pend|seen-|vis-seen|cur$|inventario-v6)/.test(k)),'Anotações do app apagadas (nível, lojas, inventário aberto, aviso, vistos)');
 ok(['nc-cores','nc_lbsz','nc-emo-rec'].every(k=>ls.includes(k)),'Preferências da tela mantidas (cores, etiqueta, emojis)');
 ok(!ls.includes('nc-limpar-aparelho'),'Limpeza completa na hora (sem marca pendente)');
 await p.close();p=await ctx.newPage();await p.goto(U);await p.evaluate(()=>PRONTO);
 await ctx.setOffline(true);const c=await p.evaluate(()=>LOC('projects/p1/people/111'));await ctx.setOffline(false);
 ok(c==null||c=="sem-cache",'Depois de sair: CPF e PIX não estão mais no aparelho (sem internet não aparece nada)');
 // 3) outra aba aberta: não dá para apagar na hora -> fica marcado e apaga ao abrir de novo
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
 // 4) no servidor nada foi apagado
 ok((await p.evaluate(()=>LE('projects/p1/people/111')))?.pix=='ana@pix'&&(await p.evaluate(()=>LE('projects/p1/people/222')))?.pix=='bia@pix','No servidor nada foi apagado');
 await b.close();console.log(R.join('\n'));const f=R.filter(x=>!x.startsWith('ok')).length;console.log((R.length-f)+' ok, '+f+' falharam');process.exit(f?1:0)})();
