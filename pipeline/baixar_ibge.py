"""Baixa as séries do IBGE (SIDRA) para Brasil, UFs e municípios e grava em bruto/ibge_<ind>.parquet (formato longo)."""
import json, os, sys, time, itertools, concurrent.futures as cf
import requests, pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from series_ibge import S
API, META = 'https://apisidra.ibge.gov.br/values', 'https://servicodados.ibge.gov.br/api/v3/agregados'
UFS = [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 35, 41, 42, 43, 50, 51, 52, 53]
os.makedirs('bruto', exist_ok=True)
ses = requests.Session(); ses.headers['User-Agent'] = 'astat-dados (dados.astat.com.br)'
def get(url, tent=6):
    for i in range(tent):
        try:
            r = ses.get(url, timeout=180)
            if r.status_code == 200: return r.json()
            print('   HTTP', r.status_code, url[:160], r.text[:120])
        except Exception as e: print('   erro', url[:160], e)
        time.sleep(4 * (i + 1))
    raise RuntimeError('falhou: ' + url)
PER = {}
def periodos(t):
    if t not in PER: PER[t] = [p['id'] for p in get(f'{META}/{t}/periodos')]
    return PER[t]
CAT = {}
def cats_ano(t, cid):  # categorias "Ano de nascimento" -> {ano: id}
    if (t, cid) not in CAT:
        m = get(f'{META}/{t}/metadados'); c = [x for x in m['classificacoes'] if x['id'] == cid][0]['categorias']
        CAT[(t, cid)] = {k['nome']: k['id'] for k in c}
    return CAT[(t, cid)]
def url(s, niv, per, extra=''):
    u = f"{API}/t/{s['t']}/n{niv}/{'all' if not extra else extra}/v/{s['v']}/p/{per}"
    for cid, cats in (s.get('c') or {}).items():
        if cats == 'ANO': continue
        u += f"/c{cid}/{','.join(str(k) for k in cats)}"
    return u
def linhas(js, s, nivel):
    """Lê a resposta do SIDRA pelo cabeçalho (a ordem das dimensões D1, D2... depende da consulta)."""
    if not js or len(js) < 2: return []
    h = js[0]; dims = [k[:-1] for k in h if k.startswith('D') and k.endswith('C')]
    nome = {d: h[d + 'N'] for d in dims}
    ter = next(d for d in dims if nome[d] in ('Brasil', 'Unidade da Federação', 'Município'))
    per = next(d for d in dims if nome[d] in ('Ano', 'Mês', 'Trimestre', 'Trimestre Móvel'))
    cla = [d for d in dims if d not in (ter, per) and nome[d] != 'Variável']
    out = []
    for r in js[1:]:
        v = r.get('V')
        try: val = float(v)
        except (TypeError, ValueError): val = None   # '-', '...', 'X' (sigilo), '..'
        d = dict(nivel=nivel, codigo=r[ter + 'C'], periodo=r[per + 'C'], valor=val)
        for c in cla:
            if r[c + 'N'] not in ('Total',): d[nome[c]] = r[c + 'N']
        out.append(d)
    return out
def tarefas(s):
    pers = periodos(s['t']); T = []
    ano = next((cid for cid, v in (s.get('c') or {}).items() if v == 'ANO'), None)
    for niv in s['niv']:
        nivel = {'1': 'BR', '3': 'UF', '6': 'MU'}[niv]
        locs = [f'in n3 {u}' for u in UFS] if niv == '6' else ['']
        for loc in locs:
            if ano:  # nascimentos: um período por vez, com a categoria do mesmo ano
                for p in pers:
                    cid = cats_ano(s['t'], ano).get(p)
                    if cid is not None: T.append((nivel, url(s, niv, p, loc) + f'/c{ano}/{cid}'))
            elif niv == '6' and len(pers) > 1:
                for i in range(0, len(pers), 6): T.append((nivel, url(s, niv, ','.join(pers[i:i + 6]), loc)))
            else:
                for i in range(0, len(pers), 120): T.append((nivel, url(s, niv, ','.join(pers[i:i + 120]), loc)))
    return T
def baixar(s):
    T = tarefas(s); rows = []
    with cf.ThreadPoolExecutor(6) as ex:
        for res in ex.map(lambda x: linhas(get(x[1]), s, x[0]), T): rows += res
    df = pd.DataFrame(rows)
    for c in [c for c in df.columns if c not in ('nivel', 'codigo', 'periodo', 'valor')]:
        if df[c].nunique(dropna=False) <= 1 or c == 'Ano de nascimento': df = df.drop(columns=c)   # filtro fixo não é recorte
    df.insert(0, 'indicador', s['ind'])
    df.to_parquet(f"bruto/ibge_{s['ind']}.parquet", index=False)
    print(f"{s['ind']}: {len(T)} consultas, {len(df)} linhas, períodos {df.periodo.min()}–{df.periodo.max()}, níveis {df.nivel.value_counts().to_dict()}")
if __name__ == '__main__':
    so = sys.argv[1:]
    for s in S:
        if so and s['ind'] not in so: continue
        t0 = time.time(); baixar(s); print(f'   {time.time() - t0:.0f} s')
