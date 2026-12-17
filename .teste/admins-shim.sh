#!/bin/bash
# Item 21: testa o shim.js de verdade (login + administrador fixo) no emulador local. Precisa de Java, Node e Playwright.
R=$(pwd); D=/tmp/nc-shim; mkdir -p $D/www
cd $D; [ -d node_modules/firebase ] || { npm init -y >/dev/null; npm i firebase@10.12.2 firebase-tools@13 >/dev/null 2>&1; }
cp node_modules/firebase/firebase-app-compat.js node_modules/firebase/firebase-auth-compat.js node_modules/firebase/firebase-firestore-compat.js $R/shim.js $R/config.js www/
cp $R/.teste/admins-shim-teste.html www/t.html; cp $R/.teste/admins-shim.mjs teste.mjs; cp $R/firestore.rules .
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"auth":{"host":"127.0.0.1","port":9099},"ui":{"enabled":false}}}' > firebase.json
(nohup npx firebase emulators:start --only firestore,auth --project demo-nc > emu.log 2>&1 &)
for i in $(seq 1 60); do grep -q "All emulators ready" emu.log && break; sleep 2; done
(cd www && (nohup python3 -m http.server 8779 --bind 127.0.0.1 >/dev/null 2>&1 &)); sleep 1
timeout 150 node teste.mjs; S=$?
pkill -f cloud-firestore-emulator; pkill -f "emulators:start"; pkill -f "http.server 8779"
exit $S
