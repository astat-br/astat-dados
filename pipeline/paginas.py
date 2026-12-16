"""Gera uma página fixa por indicador (site/i/<id>/index.html), o sitemap.xml e o robots.txt.
Cada página é o mesmo app, com título, descrição e um resumo do indicador já no HTML, para o Google achar cada indicador.
Roda no workflow, depois de site/dados existir. Uso: python pipeline/paginas.py"""
import json, os, html, re, datetime
BASE = 'https://dados.astat.com.br'
cat = json.load(open('site/dados/catalogo.json'))
modelo = open('site/index.html', encoding='utf-8').read()
NIV = {'BR': 'Brasil', 'UF': 'UFs', 'MU': 'municípios'}
def per(p): return f'{p[4:]}/{p[:4]}' if len(p) == 6 else p
def pagina(i):
    e = lambda t: html.escape(str(t), quote=True)
    niv = ', '.join(NIV[n] for n in ('BR', 'UF', 'MU') if n in i['niveis'])
    p0, p1 = per(i['periodos'][0]), per(i['periodos'][1])
    tempo = p0 if p0 == p1 else f'{p0} a {p1}'
    desc = f"{i['nome']}, por {niv}, {tempo}. {i.get('nota', '')}".strip()
    desc = re.sub(r'\s+', ' ', desc)[:300]
    tit = f"{i['nome']} · {i['tema_nome']} · Base de dados Astat"
    url = f"{BASE}/i/{i['id']}/"
    s = modelo
    s = re.sub(r'<title>.*?</title>', f'<title>{e(tit)}</title>', s, count=1, flags=re.S)
    s = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{e(desc)}">', s, count=1)
    s = s.replace('<link rel="canonical" href="https://dados.astat.com.br/">\n', '')
    s = s.replace('</head>', f'<link rel="canonical" href="{url}">\n<meta property="og:title" content="{e(tit)}">\n<meta property="og:description" content="{e(desc)}">\n<meta property="og:url" content="{url}">\n</head>', 1)
    resumo = (f'<div class="wrap sec" id="pre"><p class="mut">{e(i["tema_nome"])}</p><h1>{e(i["nome"])}</h1>'
              f'<p>{e(i.get("unidade", ""))} · {e(i.get("periodicidade", ""))} · {e(tempo)} · {e(niv)}</p>'
              f'{"<p>" + e(i["nota"]) + "</p>" if i.get("nota") else ""}<p class="mut">Fonte: {e(i.get("fonte", ""))}</p></div>')
    s = re.sub(r'(<main[^>]*id="app"[^>]*>)', r'\1' + resumo.replace('\\', '\\\\'), s, count=1)
    os.makedirs(f"site/i/{i['id']}", exist_ok=True)
    open(f"site/i/{i['id']}/index.html", 'w', encoding='utf-8').write(s)
    return url
hoje = cat.get('atualizado') or datetime.date.today().isoformat()
urls = [f'{BASE}/'] + [pagina(i) for i in cat['indicadores']]
open('site/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + ''.join(f'  <url><loc>{u}</loc><lastmod>{hoje}</lastmod></url>\n' for u in urls) + '</urlset>\n')
open('site/robots.txt', 'w').write(f'User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n')
print(len(urls) - 1, 'páginas de indicador e sitemap.xml')
