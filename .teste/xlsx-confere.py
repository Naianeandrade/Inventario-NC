# Confere as planilhas baixadas por xlsx-tela.mjs: abre com openpyxl e com LibreOffice (como o Excel abriria).
import sys,glob,os,subprocess,openpyxl,re
D=sys.argv[1] if len(sys.argv)>1 else '/tmp/xlt';R=[]
def ok(c,m):R.append(('ok  ' if c else 'FALHOU ')+m)
for f in sorted(glob.glob(D+'/*.xlsx')):
    n=os.path.basename(f)
    try: wb=openpyxl.load_workbook(f);ws=wb.active
    except Exception as e: ok(False,n+': não abre: '+str(e));continue
    rows=list(ws.iter_rows())
    cab=[c.value for c in rows[0]]
    ok(True,f'{n}: abre ({len(rows)} linhas)')
    form=[c.coordinate for r in rows for c in r if c.data_type=='f']
    ok(not form,f'{n}: nenhuma fórmula')
    for i,h in enumerate(cab):
        if h and re.search('cpf|pix',str(h),re.I):
            tipos={c.data_type for r in rows[1:] for c in r[i:i+1] if c.value is not None}
            ok(tipos<= {'s'},f'{n}: coluna {h} é texto ({tipos or "vazia"})')
        if h and '(R$)' in str(h):
            tipos={c.data_type for r in rows[1:] for c in r[i:i+1] if c.value not in (None,'')}
            ok(tipos<= {'n'},f'{n}: coluna {h} é número ({tipos})')
    # LibreOffice: recalcula e salva CSV; se algo virasse fórmula apareceria o resultado
    subprocess.run(['soffice','--headless','--convert-to','csv:Text - txt - csv (StarCalc):44,34,76,1,,1046,true,true',f,'--outdir',D+'/lo'],capture_output=True,timeout=90)
wb=openpyxl.load_workbook(D+'/casos.xlsx');ws=wb.active
v=[[c.value for c in r] for r in ws.iter_rows()]
ok(v[1][1]=='012.345.678-90' and v[2][1]=='00011122233','casos: CPF com zero à esquerda mantido')
ok(v[1][2]=='01234567890' and v[2][2]=='+5511998887777','casos: PIX com zero e com "+" mantido')
ok(v[3][2]=='ana@email.com' and v[4][2]=='12,50','casos: PIX e-mail e PIX "12,50" ficam texto')
ok(v[1][0]=='=HYPERLINK("http://x","clique")' and v[2][0].startswith('+cmd') and v[1][6]=='@SUM(1+1)' and v[2][6]=='-2+3','casos: fórmulas ficam como texto, sem apóstrofo')
ok(v[1][4]==120.5 and v[2][4]==1234.56 and v[3][4]==-15 and v[4][4]==0,'casos: valores em reais viram número '+str([r[4] for r in v[1:]]))
ok(v[1][5]==7 and v[2][5]==0,'casos: contagens viram número')
ok(v[3][0]=='Ana & <Bia> "aspas"' and v[4][0]=='Zé Ção' and v[3][6]=='  espaço antes','casos: acentos, aspas, & e espaços mantidos')
ok(v[1][3]=='05/03/1990','casos: data de nascimento mantida como no app')
lo=open(D+'/lo/casos.csv',encoding='utf-8').read()
ok('012.345.678-90' in lo and '01234567890' in lo and '+5511998887777' in lo and '00011122233' in lo,'LibreOffice: CPF/PIX iguais')
ok('=HYPERLINK' in lo and 'clique"' not in lo.split('=HYPERLINK')[0] and '@SUM(1+1)' in lo and ',2,' not in lo,'LibreOffice: fórmulas não calculadas')
ok(',120.50,7,' in lo,'LibreOffice: valor 120,50 lido como número (120.50)')
for f in sorted(glob.glob(D+'/lo/*.csv')):
    t=open(f,encoding='utf-8').read()
    if 'inventariantes' in f or 'pagamentos' in f: ok('01234567890' in t.replace('.','').replace('-','') or '012.345.678-90' in t,os.path.basename(f)+': CPF com zero mantido')
    if 'inventariantes' in f or 'pagamentos-' in f: ok('+5511988887777' in t and '00987654321' in t and '=HYPERLINK(""x"")' in t,os.path.basename(f)+': PIX "+", PIX com zero e nome-fórmula como texto')
print('\n'.join(R));f=[x for x in R if not x.startswith('ok')];print(len(R)-len(f),'ok,',len(f),'falharam');sys.exit(1 if f else 0)
