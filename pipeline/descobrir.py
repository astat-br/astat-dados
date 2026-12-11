"""Reconhecimento: lê os metadados das tabelas candidatas no IBGE (servicodados) e grava em catalogo/metadados/."""
import json, os, sys, time, urllib.request
API = 'https://servicodados.ibge.gov.br/api/v3/agregados'
def get(url, tent=4):
    for i in range(tent):
        try:
            with urllib.request.urlopen(url, timeout=120) as r: return json.load(r)
        except Exception as e:
            print('  erro', url, e); time.sleep(5 * (i + 1))
    return None
os.makedirs('catalogo/metadados', exist_ok=True)
TAB = [6579, 4714, 9514, 2609, 4712, 9509, 5938, 8880, 5906, 8688, 4709, 9606]
for t in TAB:
    m = get(f'{API}/{t}/metadados'); p = get(f'{API}/{t}/periodos')
    if not m: print(t, 'SEM METADADOS'); continue
    json.dump({'meta': m, 'periodos': p}, open(f'catalogo/metadados/{t}.json', 'w'), ensure_ascii=False, indent=1)
    niv = m.get('nivelTerritorial', {})
    print(f"\n== {t} · {m.get('nome')}\n   pesquisa: {m.get('pesquisa')} · periodicidade: {m.get('periodicidade',{}).get('frequencia')}")
    print('   níveis:', niv.get('Administrativo'))
    print('   períodos:', (p[0]['id'], p[-1]['id'], len(p)) if p else None)
    for v in m.get('variaveis', []): print(f"   v{v['id']}: {v['nome']} [{v.get('unidade')}]")
    for c in m.get('classificacoes', []):
        cats = c.get('categorias', [])
        print(f"   c{c['id']}: {c['nome']} ({len(cats)} categorias) ex: " + '; '.join(f"{k['id']}={k['nome']}" for k in cats[:6]))
# busca por nome, para achar tabelas que faltam
for termo in ['Pesquisa Mensal de Serviços', 'moradores em domicílios particulares permanentes ocupados', 'grupos de idade e sexo']:
    r = get(f'{API}?pesquisa=' + urllib.request.quote(termo))
    print(f'\n## busca: {termo}')
    for pq in (r or [])[:6]:
        for a in pq.get('agregados', [])[:12]: print(f"   {pq['nome'][:40]} · {a['id']}: {a['nome'][:110]}")
