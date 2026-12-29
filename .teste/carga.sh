#!/bin/bash
# Teste de carga (dez/2026): 10, 20, 30 e 50 aparelhos (LEVE=1 para aparelhos em processo Node) ao mesmo tempo, regras reais do app, internet instável,
# aparelho sem internet e app fechado com fila. Só no emulador local. Uso: bash .teste/carga.sh [segundos] (NS="10 20" para escolher)
R=$(pwd); D=/tmp/nc-carga; mkdir -p $D/www; SEG=${1:-60}
cd $D; [ -d node_modules/firebase ] || { if [ -d /tmp/nc-shim/node_modules/firebase ]; then cp -r /tmp/nc-shim/node_modules .; else npm init -y >/dev/null; npm i firebase@10.12.2 firebase-tools@13 >/dev/null 2>&1; fi; }
cp node_modules/firebase/firebase-app-compat.js node_modules/firebase/firebase-auth-compat.js node_modules/firebase/firebase-firestore-compat.js $R/saida.js www/
cp $R/.teste/carga/pagina.html www/; cp $R/.teste/carga/carga.mjs $R/.teste/carga/carga-leve.mjs $R/.teste/carga/aparelho.cjs .; cp $R/firestore.rules .
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8089},"auth":{"host":"127.0.0.1","port":9099},"ui":{"enabled":false}}}' > firebase.json
(nohup npx firebase emulators:start --only firestore,auth --project demo-nc > emu.log 2>&1 &)
for i in $(seq 1 60); do grep -q "All emulators ready" emu.log && break; sleep 2; done
(cd www && (nohup python3 -m http.server 8780 --bind 127.0.0.1 >/dev/null 2>&1 &)); sleep 1
# LEVE=1: cada aparelho é um processo Node (cabe 50 numa máquina pequena); sem LEVE: cada aparelho é um navegador
P=carga.mjs; [ "$LEVE" = 1 ] && P=carga-leve.mjs
S=0; for N in ${NS:-10 20 30 50}; do pkill -f aparelho.cjs; timeout 900 node $P $N $SEG | tee -a resultados.jsonl || S=1; done
pkill -f cloud-firestore-emulator; pkill -f "emulators:start"; pkill -f "http.server 8780"
exit $S
