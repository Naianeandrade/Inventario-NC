#!/bin/bash
# Escala -> Inventariantes: confere as regras do banco num emulador local (não toca no Firebase de verdade). Uso: bash .teste/escala-inv-regras.sh
set -e
D=/tmp/nc-regras-esc; mkdir -p $D/.teste; cp firestore.rules $D/; cp .teste/escala-inv-regras.test.mjs $D/.teste/
cd $D
[ -d node_modules/@firebase/rules-unit-testing ] || { npm init -y >/dev/null; npm i firebase-tools@13 @firebase/rules-unit-testing firebase >/dev/null 2>&1; }
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
npx firebase emulators:exec --only firestore --project demo-nc "node .teste/escala-inv-regras.test.mjs" 2>&1 | grep -E "^(ok|FALHA|---|Error|error)"
