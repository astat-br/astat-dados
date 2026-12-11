"""Baixa do Siconfi (Tesouro) as contas anuais (DCA) de prefeituras e governos estaduais de um exercício.
Uso: python pipeline/baixar_siconfi.py 2024   → dados_fixos/siconfi/2024.parquet"""
import sys, time, concurrent.futures as cf
import requests, pandas as pd
ANO = int(sys.argv[1]); API = 'https://apidatalake.tesouro.gov.br/ords/siconfi/tt'
s = requests.Session(); s.headers['User-Agent'] = 'astat-dados (dados.astat.com.br)'
def get(url, tent=8):
    for i in range(tent):
        try:
            r = s.get(url, timeout=120)
            if r.status_code == 200: return r.json()
            if r.status_code in (429, 503): time.sleep(10 * (i + 1)); continue
            print('HTTP', r.status_code, url[-80:])
        except Exception as e: print('erro', url[-80:], str(e)[:80])
        time.sleep(3 * (i + 1))
    return None
entes = [e for e in get(f'{API}/entes')['items'] if e['esfera'] in ('M', 'E', 'D')]
RC = {'TotalReceitas': 'receita_total', 'RO1.0.0.0.00.0.0': 'receita_corrente', 'RO1.1.0.0.00.0.0': 'receita_tributaria',
      'RO1.7.0.0.00.0.0': 'transferencias_correntes', 'RO2.0.0.0.00.0.0': 'receita_capital'}
DP = {'TotalDespesas': 'despesa_total', 'DO3.1.00.00.00.00': 'despesa_pessoal', 'DO4.0.00.00.00.00': 'despesa_capital', 'DO4.4.00.00.00.00': 'investimentos'}
def um(e):
    out = []
    a = get(f"{API}/dca?an_exercicio={ANO}&no_anexo=DCA-Anexo%20I-C&id_ente={e['cod_ibge']}")
    if a and a.get('items'):
        acc = {}
        for x in a['items']:
            k = RC.get(x['cod_conta'])
            if not k: continue
            v = float(x['valor'] or 0)
            acc[k] = acc.get(k, 0) + (v if x['coluna'] == 'Receitas Brutas Realizadas' else -v)   # receita líquida das deduções
        out += [(k, v) for k, v in acc.items()]
    d = get(f"{API}/dca?an_exercicio={ANO}&no_anexo=DCA-Anexo%20I-D&id_ente={e['cod_ibge']}")
    if d and d.get('items'):
        for x in d['items']:
            k = DP.get(x['cod_conta'])
            if k and x['coluna'] == 'Despesas Liquidadas': out.append((k, float(x['valor'] or 0)))
    return [dict(codigo=str(e['cod_ibge']), esfera=e['esfera'], uf=e['uf'], periodo=str(ANO), indicador=k, valor=v) for k, v in out]
rows = []; t0 = time.time()
with cf.ThreadPoolExecutor(6) as ex:
    for i, r in enumerate(ex.map(um, entes)):
        rows += r
        if i % 500 == 0: print(f'{i}/{len(entes)} entes · {time.time() - t0:.0f} s')
df = pd.DataFrame(rows)
df.to_parquet(f'dados_fixos/siconfi/{ANO}.parquet', index=False)
com = df.codigo.nunique()
print(f'{ANO}: {len(df)} linhas, {com} de {len(entes)} entes com dados, {time.time() - t0:.0f} s')
