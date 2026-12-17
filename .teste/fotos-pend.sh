#!/bin/bash
# Item 12 (E): foto tirada sem internet, app fechado e aberto de novo, envio quando a internet volta. Firestore de teste local (emulador).
# Uso (na raiz do repositório): bash .teste/fotos-pend.sh   (precisa de Java, Node e Playwright)
set -e
D=/tmp/nc-cota; mkdir -p $D/www; R=$(pwd)
cd $D; [ -d node_modules/firebase-tools ] || { npm init -y >/dev/null; npm i firebase@10.12.2 firebase-tools@13 >/dev/null 2>&1; }
cp node_modules/firebase/firebase-app-compat.js node_modules/firebase/firebase-firestore-compat.js www/
cp $R/.teste/fotos-pend/t.html www/t.html; cp $R/.teste/fotos-pend/teste.mjs teste.mjs
printf "rules_version = '2';\nservice cloud.firestore { match /databases/{database}/documents { match /{c=**} { allow read, write: if true; } } }\n" > firestore.rules
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
(curl -s -o /dev/null http://127.0.0.1:8790/t.html) || (cd www && nohup python3 -m http.server 8790 --bind 127.0.0.1 >/dev/null 2>&1 &); sleep 1
NODE_PATH=$(npm root -g) npx firebase emulators:exec --only firestore --project demo-cota "node teste.mjs" 2>&1 | grep -E "^(ok|FALHOU|info)|falharam|Error"
