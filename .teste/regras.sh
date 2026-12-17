#!/bin/bash
# Testa as regras do banco (firestore.rules) num banco de teste no próprio computador.
# Não toca no Firebase de verdade. Precisa de Java e Node.
# Uso (na raiz do repositório): bash .teste/regras.sh
set -e
R=$(pwd); D=/tmp/nc-regras; mkdir -p $D/.teste
cp firestore.rules $D/; cp .teste/regras.test.mjs $D/.teste/
cd $D
[ -d node_modules/@firebase/rules-unit-testing ] || { [ -f package.json ] || npm init -y >/dev/null; npm i firebase-tools@13 @firebase/rules-unit-testing firebase >/dev/null 2>&1; }
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
npx firebase emulators:exec --only firestore --project demo-nc "node .teste/regras.test.mjs" 2>&1 | grep -E "^(ok|FALHA|aberta|FECHADA|---|Resultado|TODOS|[0-9]+ )" ; exit ${PIPESTATUS[0]}
