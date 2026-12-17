#!/bin/bash
# Junção dos PRs: roda os testes de regras de cada PR contra as regras juntas, num banco de teste local.
# Não toca no Firebase de verdade. Testes escritos antes do item 20 passam pelo comlog.mjs (grava o histórico junto, como o app).
# Uso: bash .teste/regras-junto.sh [arquivos .test.mjs]  (sem argumentos: todos)
R=$(pwd); D=/tmp/nc-regras; mkdir -p $D/.teste
cp firestore.rules $D/; cp .teste/comlog.mjs $D/.teste/
cd $D
[ -d node_modules/@firebase/rules-unit-testing ] || { [ -f package.json ] || npm init -y >/dev/null; npm i firebase-tools@13 @firebase/rules-unit-testing firebase >/dev/null 2>&1; }
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
# item 21: administrador fixo agora vem de admins/{e-mail}; depois de limpar o banco, cada teste recria os dois de teste.
FIXOS="s#await env.clearFirestore();#await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();for(const e of ['adm-fixo@x.com','adm-fixo2@x.com'])await d.doc('admins/'+e).set({desde:'teste'})});#"
L="$*"; [ -z "$L" ] && L=$(cd $R/.teste && ls *.test.mjs)
CMD=""
for T in $L; do
  if grep -q "historico/" $R/.teste/$T; then sed -e "$FIXOS" $R/.teste/$T > $D/.teste/$T   # já grava o histórico do jeito dele
  else sed -e "$FIXOS" -e "s#from 'firebase/firestore'#from './comlog.mjs'#" -e "s#env\.authenticatedContext(#__ctx(env,#g" $R/.teste/$T > $D/.teste/$T; fi
  CMD="$CMD echo '=== $T'; node .teste/$T;"
done
npx firebase emulators:exec --only firestore --project demo-nc "$CMD" 2>&1 | grep -E "^(===|ok|FALHA|aberta|FECHADA|---|Resultado|TODOS|[0-9]+ )|testes, "
