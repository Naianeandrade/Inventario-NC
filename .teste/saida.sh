#!/bin/bash
# Item 8: testa a gravação conferida (saida.js) com o Firestore de verdade (emulador local) e 2, 5 e 10 aparelhos
# (cada aparelho = um navegador separado), com internet instável, aparelho sem internet e app fechado.
# Uso (na raiz do repositório): bash .teste/saida.sh   (precisa de Java, Node e Playwright)
set -e
D=/tmp/nc-saida; mkdir -p $D/www; R=$(pwd)
cd $D; [ -d node_modules/firebase ] || { npm init -y >/dev/null; npm i firebase@10.12.2 firebase-tools@13 >/dev/null 2>&1; }
cp node_modules/firebase/firebase-app-compat.js node_modules/firebase/firebase-firestore-compat.js $R/saida.js www/
cp $R/.teste/saida-teste.html www/t.html; cp $R/.teste/saida-teste.js teste.js
printf "rules_version = '2';\nservice cloud.firestore { match /databases/{database}/documents { match /{c=**} { allow read, write: if true; } } }\n" > firestore.rules
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
(cd www && nohup python3 -m http.server 8778 --bind 127.0.0.1 >/dev/null 2>&1 &); sleep 1
npx firebase emulators:exec --only firestore --project demo-saida "node teste.js" 2>&1 | grep -E "^(ok|FALHOU|===)|falharam"
