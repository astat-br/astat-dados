"""Baixa do Portal da Transparência (CGU) os pagamentos mensais do Novo Bolsa Família e soma por município.
Os arquivos trazem um pagamento por linha, com nome e NIS de quem recebe. Nada disso é guardado: só os totais por município.
Uso: python pipeline/baixar_bolsa_familia.py 2025            → todos os meses do ano que faltam
     python pipeline/baixar_bolsa_familia.py 202610 202609   → meses escolhidos
     python pipeline/baixar_bolsa_familia.py novos           → meses publicados que ainda não estão no repositório
Saída: dados_fixos/bolsa_familia/AAAAMM.csv (codigo IBGE, familias, pagamentos, valor em reais)"""
import sys, os, io, re, time, zipfile, unicodedata, datetime, tempfile
import requests, pandas as pd
OUT = 'dados_fixos/bolsa_familia'; os.makedirs(OUT, exist_ok=True)
URL = 'https://portaldatransparencia.gov.br/download-de-dados/novo-bolsa-familia/{}'
s = requests.Session(); s.headers['User-Agent'] = 'astat-dados (dados.astat.com.br)'
# ---------- municípios do IBGE, para trocar o código SIAFI pelo código IBGE (casando UF + nome)
mus = requests.get('https://servicodados.ibge.gov.br/api/v1/localidades/municipios', timeout=180).json()
def uf_do(m):
    mi = m.get('microrregiao') or {}
    return (mi['mesorregiao']['UF'] if mi else m['regiao-imediata']['regiao-intermediaria']['UF'])['sigla']
def norma(t):
    t = unicodedata.normalize('NFKD', str(t)).encode('ascii', 'ignore').decode().upper()
    t = re.sub(r"[`´'’\-]", ' ', t); return re.sub(r'\s+', ' ', t).strip()
IBGE = {(uf_do(m), norma(m['nome'])): str(m['id']) for m in mus}
# tabela SIAFI → IBGE: github.com/kelvins/municipios-brasileiros (licença MIT), copiada em dados_fixos/siafi_ibge.csv
SIAFI = pd.read_csv('dados_fixos/siafi_ibge.csv', dtype=str).set_index('siafi_id').codigo_ibge.to_dict()
def meses(args):
    hoje = datetime.date.today(); fim = hoje.year * 100 + hoje.month
    todos = [a * 100 + m for a in range(2023, hoje.year + 1) for m in range(1, 13) if 202303 <= a * 100 + m < fim]
    if args == ['novos']: return [m for m in todos[-6:] if not os.path.exists(f'{OUT}/{m}.csv')]
    out = []
    for a in args:
        out += [m for m in todos if str(m).startswith(a)] if len(a) == 4 else [int(a)]
    return [m for m in out if not os.path.exists(f'{OUT}/{m}.csv') or os.environ.get('REFAZER')]
def baixar(m):
    for i in range(5):
        try:
            r = s.get(URL.format(m), timeout=600, stream=True)
            if r.status_code in (403, 404): print(m, 'ainda não publicado'); return None
            r.raise_for_status()
            f = tempfile.NamedTemporaryFile(suffix='.zip', delete=False)
            for b in r.iter_content(1 << 20): f.write(b)
            f.close(); return f.name
        except Exception as e: print(m, 'tentativa', i + 1, str(e)[:120]); time.sleep(20 * (i + 1))
    raise SystemExit(f'{m}: não consegui baixar')
def somar(m, arq):
    z = zipfile.ZipFile(arq); nome = [n for n in z.namelist() if n.lower().endswith('.csv')][0]
    with z.open(nome) as fh:
        cab = fh.readline().decode('latin-1').strip().split(';')
    cab = [c.strip('"') for c in cab]; print(m, 'colunas:', cab)
    col = lambda *ks: next(c for c in cab if all(k in norma(c) for k in ks))
    cU, cS, cN, cI, cV = col('UF'), col('SIAFI'), col('NOME', 'MUNICIPIO'), col('NIS'), col('VALOR')
    partes = []
    with z.open(nome) as fh:
        for ch in pd.read_csv(io.TextIOWrapper(fh, encoding='latin-1'), sep=';', usecols=[cU, cS, cN, cI, cV], dtype=str, chunksize=2_000_000):
            ch['v'] = pd.to_numeric(ch[cV].str.replace('.', '', regex=False).str.replace(',', '.', regex=False), errors='coerce')
            partes.append(pd.DataFrame(dict(uf=ch[cU], siafi=ch[cS], mun=ch[cN], nis=ch[cI], v=ch.v)))
    d = pd.concat(partes, ignore_index=True); del partes
    g = d.groupby(['uf', 'siafi', 'mun'], dropna=False).agg(familias=('nis', 'nunique'), pagamentos=('v', 'size'), valor=('v', 'sum')).reset_index()
    g['codigo'] = [SIAFI.get(str(c).zfill(4)) or IBGE.get((u, norma(n))) for c, u, n in zip(g.siafi, g.uf, g.mun)]
    sem = g[g.codigo.isna()]
    if len(sem):
        print(f'{m}: {len(sem)} municípios sem código IBGE ({sem.familias.sum():,} famílias):'); print(sem[['uf', 'siafi', 'mun', 'familias']].to_string(index=False))
    if sem.familias.sum() > 0.001 * g.familias.sum(): raise SystemExit(f'{m}: mais de 0,1% das famílias sem município. Conferir dados_fixos/siafi_ibge.csv.')
    o = g.dropna(subset=['codigo']).groupby('codigo')[['familias', 'pagamentos', 'valor']].sum().reset_index()
    o['valor'] = o.valor.round(2); o.to_csv(f'{OUT}/{m}.csv', index=False)
    print(f'{m}: {len(o)} municípios, {o.familias.sum():,} famílias, R$ {o.valor.sum():,.0f}, {len(d):,} linhas lidas')
for m in meses(sys.argv[1:] or ['novos']):
    t0 = time.time(); a = baixar(m)
    if a: somar(m, a); os.remove(a); print(m, f'{time.time() - t0:.0f}s')
