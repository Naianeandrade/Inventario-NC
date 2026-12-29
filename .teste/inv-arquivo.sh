#!/bin/bash
# Item 10: testa as regras de arquivar/restaurar inventário num banco de teste local (emulador). Não toca no Firebase de verdade.
# Uso (na raiz do repositório): bash .teste/inv-arquivo.sh   (precisa de Java e Node)
set -e
D=/tmp/nc-regras; mkdir -p $D/.teste; cp firestore.rules $D/; cp .teste/inv-arquivo.test.mjs $D/.teste/
cd $D
[ -d node_modules/@firebase/rules-unit-testing ] || { npm init -y >/dev/null; npm i firebase-tools@13 @firebase/rules-unit-testing firebase >/dev/null 2>&1; }
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
npx firebase emulators:exec --only firestore --project demo-nc "node .teste/inv-arquivo.test.mjs" 2>&1 | grep -E "^(ok|FALHA|---|[0-9]+ )"
