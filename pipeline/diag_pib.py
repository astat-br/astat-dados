import requests, json
s = requests.Session()
def p(u, n=900):
    r = s.get(u, timeout=120); print('\n#', u, r.status_code); print(r.text[:n])
p('https://apisidra.ibge.gov.br/values/t/5938/n1/all/v/37,498,513/p/2020,2021,2022,2023')
p('https://apisidra.ibge.gov.br/values/t/5938/n6/3550308/v/37,498/p/2021,2022,2023')
r = s.get('https://servicodados.ibge.gov.br/api/v3/agregados?pesquisa=Produto%20Interno%20Bruto%20dos%20Munic%C3%ADpios', timeout=120).json()
for pq in r:
    for a in pq['agregados']: print(pq['nome'][:40], a['id'], a['nome'][:150])
p('https://apisidra.ibge.gov.br/values/t/6579/n1/all/v/9324/p/2021,2022,2023,2024,2025', 600)
