#!/bin/bash
# Item 12: mede leituras e gravações com 10, 20, 30 e 50 pessoas no Firestore de teste (emulador local). Nada no Firebase real.
# Uso: bash .teste/consumo.sh [segundos por hora, padrão 3600 = tempo real] [atual|novo] [segundos medidos, padrão 180]
set -e
D=/tmp/nc-consumo; mkdir -p $D; R=$(pwd); SEG=${1:-3600}; MODO=${2:-atual}; DUR=${3:-180}
cd $D; [ -d node_modules/firebase-tools ] || { npm init -y >/dev/null; npm i firebase@10.12.2 firebase-tools@13 >/dev/null 2>&1; }
cp $R/.teste/consumo/simula.mjs .
printf "rules_version = '2';\nservice cloud.firestore { match /databases/{database}/documents { match /{c=**} { allow read, write: if true; } } }\n" > firestore.rules
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"ui":{"enabled":false}}}' > firebase.json
for N in ${NS:-10 20 30 50}; do
  NODE_PATH=$(npm root -g) npx firebase emulators:exec --only firestore --project demo-consumo "node simula.mjs $N $SEG $MODO $DUR" 2>/dev/null | grep '^{' | tee -a resultados-$MODO.jsonl
done
