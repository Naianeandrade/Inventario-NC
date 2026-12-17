#!/bin/bash
# Junção dos itens 8 e 20 com as regras juntas (emulador local). Uso (na raiz): bash .teste/saida-historico.sh
R=$(pwd); D=/tmp/nc-regras; mkdir -p $D/.teste; cp .teste/saida-historico.mjs $D/.teste/
cd $D; [ -d node_modules/@firebase/rules-unit-testing ] || { [ -f package.json ] || npm init -y >/dev/null; npm i firebase-tools@13 @firebase/rules-unit-testing firebase >/dev/null 2>&1; }
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
cp $R/firestore.rules .
NC_RAIZ=$R npx firebase emulators:exec --only firestore --project demo-nc "node .teste/saida-historico.mjs" 2>&1 | grep -E "^(ok|FALHA|---)|falharam|Error"
