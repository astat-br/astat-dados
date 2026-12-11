"""Reconhecimento das fontes fora do IBGE: Siconfi (Tesouro), IDEB (INEP), Bolsa Família (MDS)."""
import json, requests, sys
s = requests.Session(); s.headers['User-Agent'] = 'astat-dados (dados.astat.com.br)'
def show(nome, url, n=600, **kw):
    try:
        r = s.get(url, timeout=120, **kw); print(f'\n## {nome}\n{url}\nHTTP {r.status_code} · {r.headers.get("content-type")} · {len(r.content)} bytes'); print(r.text[:n])
        return r
    except Exception as e: print(f'\n## {nome}\n{url}\nERRO {e}')
SIC = 'https://apidatalake.tesouro.gov.br/ords/siconfi/tt'
show('Siconfi entes', f'{SIC}/entes', 500)
r = show('Siconfi DCA I-C, sem ente (todos?)', f'{SIC}/dca?an_exercicio=2024&no_anexo=DCA-Anexo%20I-C', 300)
if r is not None and r.ok:
    j = r.json(); print('itens', len(j.get('items', [])), 'hasMore', j.get('hasMore'), 'count', j.get('count'))
    it = j.get('items', [])
    if it: print(json.dumps(it[0], ensure_ascii=False)); print(sorted({(x.get('cod_conta'), x.get('conta')[:60], x.get('coluna')) for x in it})[:40])
r = show('Siconfi DCA I-C, São Paulo', f'{SIC}/dca?an_exercicio=2024&no_anexo=DCA-Anexo%20I-C&id_ente=3550308', 200)
if r is not None and r.ok:
    it = r.json().get('items', []); print('itens', len(it)); print(sorted({x.get('coluna') for x in it}))
    for x in it:
        if x['cod_conta'] in ('RO1.0.0.0.00.0.0', 'RO1.1.0.0.00.0.0', 'RO1.7.0.0.00.0.0', 'RO2.0.0.0.00.0.0', 'TotalReceitas') or x['cod_conta'].count('.') <= 1:
            print('  ', x['cod_conta'], x['conta'][:70], '|', x['coluna'], x['valor'])
r = show('Siconfi DCA I-D, São Paulo', f'{SIC}/dca?an_exercicio=2024&no_anexo=DCA-Anexo%20I-D&id_ente=3550308', 200)
if r is not None and r.ok:
    it = r.json().get('items', []); print('itens', len(it)); print(sorted({x.get('coluna') for x in it}))
    for x in it:
        if x['cod_conta'] in ('DO3.1.00.00.00.00', 'DO3.0.00.00.00.00', 'DO4.0.00.00.00.00', 'TotalDespesas') or len(x['cod_conta']) <= 6:
            print('  ', x['cod_conta'], x['conta'][:70], '|', x['coluna'], x['valor'])
show('Siconfi anexos disponíveis', f'{SIC}/anexos-relatorios', 1500)
for ano in (2023, 2025):
    for et in ('anos_iniciais', 'anos_finais', 'ensino_medio'):
        u = f'https://download.inep.gov.br/ideb/resultados/divulgacao_{et}_municipios_{ano}.zip'
        try: r = s.head(u, timeout=60, allow_redirects=True); print(f'IDEB {ano} {et}: HTTP {r.status_code} {r.headers.get("content-length")}')
        except Exception as e: print('IDEB', ano, et, 'ERRO', e)
show('MDS MI Social (Bolsa Família)', 'https://aplicacoes.mds.gov.br/sagi/servicos/misocial?q=*:*&rows=3&wt=json&fq=anomes_s:202610*', 2500)
show('MDS MI Social campos', 'https://aplicacoes.mds.gov.br/sagi/servicos/misocial?q=*:*&rows=1&wt=json&fl=*', 4000)
show('Portal da Transparência (sem chave)', 'https://api.portaldatransparencia.gov.br/api-de-dados/novo-bolsa-familia-por-municipio?mesAno=202610&codigoIbge=3550308&pagina=1', 300)
show('dados.gov.br busca bolsa família', 'https://dados.gov.br/api/publico/conjuntos-dados?isPrivado=false&nomeConjuntoDados=bolsa%20familia&pagina=1', 1500)
