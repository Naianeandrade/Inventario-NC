#!/bin/bash
# Item 7: testa o acompanhamento das gravações com o Firestore de verdade (emulador local + Chromium).
# Simula queda de internet, conexão instável, app fechado sem internet, recusa do servidor e dois aparelhos.
# Uso (na raiz do repositório): bash .teste/envio.sh   (precisa de Java, Node e Playwright)
set -e
D=/tmp/nc-envio; mkdir -p $D/www; R=$(pwd)
cd $D; [ -d node_modules/firebase ] || { npm init -y >/dev/null; npm i firebase@10.12.2 firebase-tools@13 >/dev/null 2>&1; }
cp node_modules/firebase/firebase-app-compat.js node_modules/firebase/firebase-firestore-compat.js $R/envio.js www/
cp $R/.teste/envio-teste.html www/t.html; cp $R/.teste/envio-teste.rules firestore.rules; cp $R/.teste/envio-teste.js teste.js
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
(cd www && nohup python3 -m http.server 8777 --bind 127.0.0.1 >/dev/null 2>&1 &); sleep 1
npx firebase emulators:exec --only firestore --project demo-envio "node teste.js" 2>&1 | grep -E "^(ok|FALHOU)|falharam"
