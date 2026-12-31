#!/bin/bash
# Roda um teste de regras (arquivo .test.mjs em .teste/) num banco de teste local. Não toca no Firebase de verdade.
# Uso: bash .teste/regras-item.sh email-regras.test.mjs
set -e
T=${1:?arquivo de teste}; D=/tmp/nc-regras; mkdir -p $D/.teste
cp firestore.rules $D/; cp .teste/$T $D/.teste/
cd $D
[ -d node_modules/@firebase/rules-unit-testing ] || { [ -f package.json ] || npm init -y >/dev/null; npm i firebase-tools@13 @firebase/rules-unit-testing firebase >/dev/null 2>&1; }
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
npx firebase emulators:exec --only firestore --project demo-nc "node .teste/$T" 2>&1 | grep -E "^(ok|FALHA|---|Resultado)" ; exit ${PIPESTATUS[0]}
