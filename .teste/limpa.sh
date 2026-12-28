#!/bin/bash
# Item 11: testa a limpeza do aparelho ao sair com o Firestore de verdade (emulador local + Chromium).
# Uso (na raiz do repositório): bash .teste/limpa.sh   (precisa de Java, Node e Playwright)
set -e
D=/tmp/nc-limpa; mkdir -p $D/www; R=$(pwd)
cd $D; [ -d node_modules/firebase-tools ] || { npm init -y >/dev/null; npm i firebase@10.12.2 firebase-tools@13 >/dev/null 2>&1; }
cp node_modules/firebase/firebase-app-compat.js node_modules/firebase/firebase-firestore-compat.js $R/limpa.js www/
cp $R/.teste/limpa-teste.html www/t.html; cp $R/.teste/limpa-teste.js teste.js
printf "rules_version = '2';\nservice cloud.firestore { match /databases/{database}/documents { match /{c=**} { allow read, write: if true; } } }\n" > firestore.rules
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
(cd www && nohup python3 -m http.server 8779 --bind 127.0.0.1 >/dev/null 2>&1 &); sleep 1
NODE_PATH=$(npm root -g) npx firebase emulators:exec --only firestore --project demo-limpa "node teste.js" 2>&1 | grep -E "^(ok|FALHOU)|falharam"
