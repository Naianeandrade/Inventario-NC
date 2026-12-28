#!/bin/bash
# Testa as regras do banco (firestore.rules) num banco de teste local. Não toca no Firebase de verdade.
# Uso (na raiz do repositório): bash .teste/regras.sh   (precisa de Java e Node)
set -e
D=/tmp/nc-regras; mkdir -p $D; cp .teste/regras.test.mjs firestore.rules $D/
cd $D
[ -d node_modules/@firebase/rules-unit-testing ] || { npm init -y >/dev/null; npm i firebase-tools@13 @firebase/rules-unit-testing firebase >/dev/null 2>&1; }
mkdir -p .teste && mv regras.test.mjs .teste/ 2>/dev/null || true
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
npx firebase emulators:exec --only firestore --project demo-nc "node .teste/regras.test.mjs" 2>&1 | grep -E "^(ok|FALHA|---|TODOS|[0-9]+ TESTE)"
