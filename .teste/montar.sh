#!/bin/bash
# Monta uma cópia do app com banco falso (sem Firebase) em /tmp/nc-teste e serve na porta 8766.
# Uso (na raiz do repositório): bash .teste/montar.sh
# Depois: node .teste/cap.js 1366 800 z "Inventário:end,Equipe:esc"  -> fotos em /tmp/nc-teste/fotos
set -e
R=/tmp/nc-teste/site; rm -rf $R; mkdir -p $R /tmp/nc-teste/fotos; cp -r ./* $R/; cp .teste/fake.js .teste/seed.js $R/
python3 - "$R/index.html" <<'P'
import re,sys
p=sys.argv[1];s=open(p).read()
s=re.sub(r'<script src="https://www.gstatic.com[^"]*"></script>\n','',s)
s=s.replace('<script src="shim.js"></script>','<script src="fake.js"></script><script src="seed.js"></script>')
open(p,'w').write(s)
P
(cd $R && nohup python3 -m http.server 8766 >/dev/null 2>&1 &)
echo "Servindo em http://localhost:8766/index.html"
