#!/bin/bash
# A8: testa o arquivar/restaurar pela fila do aparelho (saida.js) com as regras novas num banco de teste local (emulador). Não toca no Firebase de verdade.
# Uso (na raiz do repositório): bash .teste/faixa-arquivo.sh   (precisa de Java e Node)
set -e
D=/tmp/nc-regras; mkdir -p $D/.teste; cp firestore.rules saida.js $D/; cp .teste/a8-fila.test.mjs $D/.teste/
cd $D
[ -d node_modules/@firebase/rules-unit-testing ] || { npm init -y >/dev/null; npm i firebase-tools@13 @firebase/rules-unit-testing firebase >/dev/null 2>&1; }
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
npx firebase emulators:exec --only firestore --project demo-nc "node .teste/a8-fila.test.mjs" 2>&1 | grep -E "^(ok|FALHA|---|[0-9]+ )"
