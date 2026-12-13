# NC Inventário (Central de inventário) — memória para o Claude

## Quem e como
- Dona: Naiane. Fala português, mensagens curtas e com erros de digitação ("wue" = que). Responder em português, direto.
- Antes de QUALQUER ação (editar arquivo, enviar ao GitHub, abrir pull request), mostrar exatamente o que será feito e esperar a autorização dela. Nunca enviar direto ao main.
- Para ideias visuais, primeiro **mostrar em imagem** (antes/depois, marcando o que mudou; em notebook e celular), só depois aplicar.
- Estilo: nada com "cara de IA" (sem balões de anotação, emojis, gradientes chamativos). Seguir o visual do próprio app: fundo escuro, amarelo `#f5b400`, cards com borda fina.
- Sempre: revisar, testar e checar segurança antes de entregar ("Cuidado. Ver se está seguro").

## O app
- PWA em arquivo único: `index.html` (HTML+CSS+JS, ~2.300 linhas). `shim.js` liga ao Firebase e expõe `window.claude.use("db"/"user")`. `config.js` = chaves e admins. `sw.js` = cache offline.
- **A cada mudança, aumentar `VERSAO` em `sw.js`** (última: `nc-v81`), senão os aparelhos não atualizam.
- Publicado pelo GitHub Pages a partir do `main` (repo Naianeandrade/Inventario-NC). Dados no Firestore (projeto inventario-nc-46116); regras em `firestore.rules` (vão no console do Firebase, não no Pages). Ver `LEIA-ME.txt`.
- Abas por grupo: Inventário (Painel `drawPn`, Endereços `RT/RS/RO/RG/RM/RA`, Inventariantes `drawInv`, Pagamentos `drawPag`, Relatórios `drawRel`), Equipe (Tarefas `drawTar`, Escala `drawEsc`, Reconhecimento, Equipe `drawEq`), Comunicação (Comunicados `drawCom`, Conversas `drawConv`).
- Permissões: `NV2()` 1–4 (Inventariante, Líder, Coordenação, Administrador), `VER()` só ver, `PODE(n)`, `podeEd()`, `canEd`, `isAdm`. Ao mover botões, manter a mesma condição.
- Segurança: todo dado de usuário dentro de template HTML passa por `esc()`.

## Fluxo de entrega
- Trabalhar num ramo `claude/...`, enviar e abrir pull request; ela confere e clica em Merge. Não mexer direto no `main`.
- Se der problema: botão Revert no pull request.

## Testar sem Firebase
- `bash .teste/montar.sh` (cópia com banco falso em /tmp/nc-teste, porta 8766), depois
  `node .teste/cap.js 1366 800 z "Inventário:end,Equipe:esc"` (e `390 844` para celular). Imprime "sem erros" ou os erros; fotos em /tmp/nc-teste/fotos.
- Regras do banco: `bash .teste/regras.sh` (banco de teste local, precisa de Java). Imprime "TODOS OS TESTES DERAM O RESULTADO ESPERADO".
- `.teste/` começa com ponto, então o GitHub Pages não publica. `_config.yml` tira CLAUDE.md, LEIA-ME e as regras do site.

## Histórico
- dez/2026 — PR #1 (mergeado): ajustes visuais "menos informação sem tirar nada" em todas as abas. CSS novo fica no fim do `<style>`, comentário "ajustes visuais (dez/2026)". Principais: menu "Mais" e chips de situação em Endereços; resumo com barra; observações ordenadas em textarea; "Adicionar de…" e coluna Situação em Inventariantes; ajuda ⓘ e totais compactos em Pagamentos; blocos clicáveis em Relatórios; filtros numa linha em Tarefas/Escala/Comunicados; dias sem turno agrupados; "Trocar foto" em menu; fundo mais escuro nas Conversas; correção do texto letra por letra em Reconhecimento no celular.
- dez/2026 — PR #3 (mergeado): fundo fosco (grafite `--bg:#1c1c1a`, override no fim do `<style>`, "fundo fosco (dez/2026)"); ícones `icon-*.png` refeitos do `logo-marca.jpg` (logo original, sem linha vermelha). Abertura (`#splash`, `logo-nc.jpg`) continua com a linha vermelha — ela pediu assim.
- dez/2026 — PR #4 (mergeado): emojis da Conversa abrem acima da caixa; menus (`details.mais/.dmenu/.pghelp`) viram para cima/ajustam nas bordas (classes `up/alE/alD`); quadro `.box` ganha `.ovv` enquanto um menu está aberto.
- dez/2026 — PR #5: linha de andamento (`.spk`, função `RGR`) dentro dos quadros Loja/Estoque/Total no lugar da barra (barra só na impressão). Histórico em `projects/{id}/meta/progresso` `{p:[{t,lc,lt,ec,et}]}`, gravado por quem tem nível ≥3 (`progRec`, regras atuais). Logo (`#logoPn`) leva ao Painel. Ícones das observações em SVG (`IC`). Janelas `#md2` fecham com Esc.
- dez/2026 — PR #6: tela parada no celular/tablet (campos 16px no toque, subabas em grade, sem rolagem para os lados).
- dez/2026 — PR #7: a mesma linha `.spk` também no Painel e no Relatório (Resumo), no lugar de `.rbar` (barra só na impressão). `RGR` desenha em todo `.spk[data-sp]` e é chamado no fim de `draw()` (`spkR`). A linha começa em 0% na primeira entrada da equipe (`window.NC_ENT`, ou hora das fotos); fica reta só quando não há endereço agora ("sem endereços").
- dez/2026 — nc-v72 (enviado por arquivo; o acesso do Claude ao GitHub foi tirado, então ela sobe os arquivos pelo site): barra de gravação de áudio fixa embaixo, estilo WhatsApp (`#recbar`, `recBar()`: lixeira, tempo, ondas, enviar). Ícones `icon-*.png` agora com a logo do traço vermelho (abertura do Android igual à do app, fundo `#000` no manifest); cabeçalho e figurinhas usam `logo-app.png`/`logo-app-192.png` (logo original).
- dez/2026 — nc-v81, correções da auditoria: PIX/CPF só admin muda (regras + campo travado); hora extra a partir de coordenação; feedback privado e canal de visitantes protegidos (consultas filtradas por nível em `subProject`); visitante não escreve na conversa da equipe; tamanho máximo de texto/foto/áudio; endereços gravam `ult` (uid de quem alterou, conferido pelo banco) e só os campos alterados (`ch`); `shim.js` espera a resposta do banco e mostra erro fixo; sair apaga a cópia local; excluir inventário apaga pagamentos/conversas/fotos/estado; confirmação ao excluir faixa; aviso de endereço repetido; "online" em `presenca/{uid}` e e-mail em `contas/{uid}` (só admin lê); CSV sem fórmulas; senha nova com 8+ letras e números.
- Pendente/ideias não feitas: lista de Endereços agrupada por situação (os chips cobrem); teste real com conta de nível 1 / só ver. O kit `.teste/fake.js` aceita `?nv=1&ver=1` na URL para testar como inventariante/só ver.
