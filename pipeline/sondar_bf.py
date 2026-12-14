"""Sondagem das fontes do Bolsa Família sem chave: MI Social/VIS DATA (MDS) e arquivos do Portal da Transparência."""
import os, requests
s = requests.Session(); s.headers['User-Agent'] = 'astat-dados (dados.astat.com.br)'
def show(nome, url, n=700, head=False):
    try:
        r = (s.head if head else s.get)(url, timeout=120, allow_redirects=True)
        print(f'\n## {nome}\n{url}\n-> {r.url}\nHTTP {r.status_code} · {r.headers.get("content-type")} · {r.headers.get("content-length") or len(r.content)} bytes')
        if not head: print(r.text[:n])
    except Exception as e: print(f'\n## {nome}\n{url}\nERRO {e}')
print('Chave do Portal da Transparência no ambiente:', bool(os.environ.get('TRANSPARENCIA_KEY')))
M = 'https://aplicacoes.mds.gov.br/sagi/servicos/misocial'
show('MI Social com barra', M + '/?q=*:*&rows=2&wt=json&fq=anomes_s:2025*')
show('MI Social solr select', 'https://aplicacoes.mds.gov.br/sagi/servicos/misocial/select?q=*:*&rows=2&wt=json')
show('MI Social cidadania', 'https://aplicacoes.cidadania.gov.br/sagi/servicos/misocial?q=*:*&rows=2&wt=json')
show('VIS DATA 3 (mds)', 'https://aplicacoes.mds.gov.br/sagi/vis/data3/v.php?q[]=r6JtZJCug7BtxKW25rV%2FfmJhhJFkl21kmKSa1p6dX5Ozoq2e5Km1bQ%3D%3D')
show('VIS DATA 3 página', 'https://aplicacoes.mds.gov.br/sagi/vis/data3/', 400)
show('VIS DATA cidadania', 'https://aplicacoes.cidadania.gov.br/vis/data3/', 400)
for ym in ('202303', '202601', '202606', '202609', '202610', '202611', '202612'):
    show(f'Portal Transparência arquivo {ym}', f'https://portaldatransparencia.gov.br/download-de-dados/novo-bolsa-familia/{ym}', head=True)
show('dados.gov.br CKAN', 'https://dados.gov.br/dados/api/publico/conjuntos-dados?nomeConjuntoDados=bolsa', 800)
show('Transparência API com chave', 'https://api.portaldatransparencia.gov.br/api-de-dados/novo-bolsa-familia-por-municipio?mesAno=202510&codigoIbge=3550308&pagina=1', 600) if not os.environ.get('TRANSPARENCIA_KEY') else None
if os.environ.get('TRANSPARENCIA_KEY'):
    r = s.get('https://api.portaldatransparencia.gov.br/api-de-dados/novo-bolsa-familia-por-municipio?mesAno=202510&codigoIbge=3550308&pagina=1', headers={'chave-api-dados': os.environ['TRANSPARENCIA_KEY']}, timeout=60)
    print('API com chave', r.status_code, r.text[:600])
