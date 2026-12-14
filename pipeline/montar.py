"""Junta os dados baixados, faz as contas da Astat, confere os totais e grava site/dados/."""
import glob, json, os, sys, datetime
import requests, pandas as pd, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from series_ibge import S, TEMAS
OUT = 'site/dados'; os.makedirs(OUT, exist_ok=True)
SPEC = {s['ind']: s for s in S}
# ---------- territórios (IBGE, API de localidades)
L = 'https://servicodados.ibge.gov.br/api/v1/localidades'
ufs = requests.get(f'{L}/estados', timeout=120).json()
mus = requests.get(f'{L}/municipios', timeout=180).json()
def uf_do_mun(m):
    mi = m.get('microrregiao') or {}
    if mi: return mi['mesorregiao']['UF']
    return m['regiao-imediata']['regiao-intermediaria']['UF']
ter = [dict(codigo='1', nivel='BR', nome='Brasil', uf='', uf_codigo='')]
ter += [dict(codigo=str(u['id']), nivel='UF', nome=u['nome'], uf=u['sigla'], uf_codigo=str(u['id'])) for u in sorted(ufs, key=lambda u: u['id'])]
for m in mus:
    u = uf_do_mun(m); ter.append(dict(codigo=str(m['id']), nivel='MU', nome=m['nome'], uf=u['sigla'], uf_codigo=str(u['id'])))
T = pd.DataFrame(ter); assert (T.nivel == 'MU').sum() >= 5570, (T.nivel == 'MU').sum()
# ---------- dados brutos
partes = []
for f in sorted(glob.glob('bruto/ibge_*.parquet')):
    d = pd.read_parquet(f); fixas = ['indicador', 'nivel', 'codigo', 'periodo', 'valor']
    cl = [c for c in d.columns if c not in fixas]
    d['recorte'] = d[cl].astype(str).agg(' · '.join, axis=1) if cl else ''
    partes.append(d[fixas + ['recorte']])
D = pd.concat(partes, ignore_index=True)
D['periodo'] = D['periodo'].astype(str); D['codigo'] = D['codigo'].astype(str)
D = D.dropna(subset=['valor'])
# ---------- contas da Astat
def serie(ind, nivel=None):
    x = D[(D.indicador == ind) & (D.recorte == '')]
    return x.set_index(['nivel', 'codigo', 'periodo'])['valor']
ast = []
pop, pib, ul = serie('pop'), serie('pib'), serie('unidades_locais')
# denominador: estimativa anual; em 2022 (sem estimativa, ano do Censo) usa a população do Censo
pop = pd.concat([pop, serie('pop_censo')[lambda x: ~x.index.isin(pop.index)]]).sort_index()
def conta(num, den, ind, k):
    j = pd.concat([num.rename('n'), den.rename('d')], axis=1, join='inner').dropna()
    j = j[j.d > 0]; v = (j.n / j.d * k).rename('valor').reset_index(); v['indicador'] = ind; v['recorte'] = ''; ast.append(v)
conta(pib, pop, 'pib_pc', 1000)              # R$ mil × 1000 / pessoas = R$ por habitante
conta(ul, pop, 'estab_mil', 1000)            # estabelecimentos por mil habitantes
u = ul.reset_index(); base = u[u.periodo == u.periodo.min()].set_index(['nivel', 'codigo'])['valor']
u['base'] = u.set_index(['nivel', 'codigo']).index.map(base); u = u[u.base > 0]
u['valor'] = (u.valor / u.base - 1) * 100; u['indicador'] = 'estab_var'; u['recorte'] = ''
ast.append(u[u.periodo != u.periodo.min()][['nivel', 'codigo', 'periodo', 'valor', 'indicador', 'recorte']])
D = pd.concat([D] + ast, ignore_index=True)
ASTAT = {
 'pib_pc': dict(tema='economia', nome='PIB por habitante', un='R$', fonte='Conta Astat: PIB dos Municípios ÷ população estimada (IBGE)'),
 'estab_mil': dict(tema='empresas', nome='Estabelecimentos por mil habitantes', un='por mil hab.', fonte='Conta Astat: unidades locais (CEMPRE) ÷ população estimada (IBGE)'),
 'estab_var': dict(tema='empresas', nome='Variação dos estabelecimentos em relação a 2022', un='%', fonte='Conta Astat: unidades locais (CEMPRE, IBGE)'),
}

# ---------- contas públicas (Siconfi, dados_fixos/siconfi/<ano>.parquet)
EXTRA = {}
sic = sorted(glob.glob('dados_fixos/siconfi/*.parquet'))
if sic:
    X = pd.concat([pd.read_parquet(f) for f in sic], ignore_index=True)
    X['nivel'] = X.esfera.map({'M': 'MU', 'E': 'UF', 'D': 'UF'}); X['codigo'] = X.codigo.astype(str)
    X.loc[X.nivel == 'UF', 'codigo'] = X.loc[X.nivel == 'UF', 'codigo'].str[:2]
    X['valor'] = X.valor / 1000; X['recorte'] = ''      # reais → R$ mil
    D = pd.concat([D, X[['indicador', 'nivel', 'codigo', 'periodo', 'valor', 'recorte']]], ignore_index=True)
    FS = 'Tesouro Nacional, Siconfi: Declaração de Contas Anuais (DCA)'
    for k, nm in {'receita_total': 'Receita total', 'receita_corrente': 'Receita corrente', 'receita_tributaria': 'Receita de impostos, taxas e contribuições de melhoria',
                  'transferencias_correntes': 'Transferências correntes recebidas', 'receita_capital': 'Receita de capital', 'despesa_total': 'Despesa total (liquidada)',
                  'despesa_pessoal': 'Despesa com pessoal e encargos (liquidada)', 'despesa_capital': 'Despesa de capital (liquidada)', 'investimentos': 'Investimentos (liquidados)'}.items():
        EXTRA[k] = dict(tema='contas_publicas', nome=nm, un='R$ mil', fonte=FS + ', anexos I-C e I-D',
                        nota='Nos municípios, o dado é da prefeitura. Nas UFs, é do governo estadual. As receitas aparecem sem as deduções, como a parte que vai para o Fundeb. Prefeitura ou estado que não entregou a declaração ao Tesouro fica sem dado no ano.')
    sv = lambda ind: D[(D.indicador == ind) & (D.recorte == '')].set_index(['nivel', 'codigo', 'periodo'])['valor']
    conta(sv('transferencias_correntes'), sv('receita_corrente'), 'dependencia_transf', 100)
    conta(sv('despesa_pessoal'), sv('despesa_total'), 'pessoal_pct', 100)
    conta(sv('receita_tributaria'), pop, 'receita_propria_pc', 1000)
    conta(sv('despesa_pessoal'), pop, 'pessoal_pc', 1000)
    D = pd.concat([D] + ast[-4:], ignore_index=True)
    ASTAT.update({
     'dependencia_transf': dict(tema='contas_publicas', nome='Dependência de transferências', un='%', fonte='Conta Astat: transferências correntes ÷ receita corrente (Siconfi, Tesouro Nacional)', nota='Parte da receita corrente que vem de transferências. As prefeituras recebem da União e do estado. Os estados recebem da União. Quanto maior o número, menor a parte da receita que vem de outras fontes, como os impostos e as taxas cobrados pelo próprio governo.'),
     'pessoal_pct': dict(tema='contas_publicas', nome='Peso do pessoal na despesa', un='%', fonte='Conta Astat: despesa com pessoal ÷ despesa total, liquidadas (Siconfi)', nota='Não é o limite da Lei de Responsabilidade Fiscal, que usa a receita corrente líquida.'),
     'receita_propria_pc': dict(tema='contas_publicas', nome='Arrecadação própria por habitante', un='R$', fonte='Conta Astat: impostos, taxas e contribuições de melhoria (Siconfi) ÷ população estimada (IBGE)'),
     'pessoal_pc': dict(tema='contas_publicas', nome='Despesa com pessoal por habitante', un='R$', fonte='Conta Astat: despesa com pessoal (Siconfi) ÷ população estimada (IBGE)'),
    })
    print('Siconfi:', len(X), 'linhas, exercícios', sorted(X.periodo.unique()))

# ---------- Novo Bolsa Família (Portal da Transparência, dados_fixos/bolsa_familia/<AAAAMM>.csv, por município)
bfs = sorted(glob.glob('dados_fixos/bolsa_familia/*.csv'))
if bfs:
    B = pd.concat([pd.read_csv(f, dtype={'codigo': str}).assign(periodo=os.path.basename(f)[:6]) for f in bfs], ignore_index=True)
    B['valor'] = B.valor / 1000                                   # reais → R$ mil
    niv = [B.assign(nivel='MU'), B.assign(nivel='UF', codigo=B.codigo.str[:2]), B.assign(nivel='BR', codigo='1')]
    B = pd.concat(niv).groupby(['nivel', 'codigo', 'periodo'])[['familias', 'valor']].sum()
    bf = []
    for k, col in (('bf_familias', 'familias'), ('bf_valor', 'valor')):
        x = B[col].rename('valor').reset_index(); x['indicador'] = k; x['recorte'] = ''; bf.append(x)
    m = (B.valor / B.familias * 1000).rename('valor').reset_index(); m['indicador'] = 'bf_valor_medio'; m['recorte'] = ''; bf.append(m)
    D = pd.concat([D] + bf, ignore_index=True)
    FB = 'CGU, Portal da Transparência: pagamentos do Novo Bolsa Família (arquivo mensal)'
    NB = 'Pagamentos feitos no mês, somados pelo município de quem recebe. Cada família conta uma vez por município no mês, pelo NIS de quem recebe. O valor inclui parcelas de meses anteriores pagas no mês. A série começa em março de 2023, com o Novo Bolsa Família.'
    EXTRA['bf_familias'] = dict(tema='assistencia', nome='Famílias que receberam o Bolsa Família', un='famílias', fonte=FB, nota=NB)
    EXTRA['bf_valor'] = dict(tema='assistencia', nome='Valor pago pelo Bolsa Família', un='R$ mil', fonte=FB, nota=NB)
    ASTAT['bf_valor_medio'] = dict(tema='assistencia', nome='Valor médio do Bolsa Família por família', un='R$', fonte='Conta Astat: valor pago ÷ famílias que receberam (Portal da Transparência, CGU)', nota=NB)
    ps = sorted(B.reset_index().periodo.unique()); print('Bolsa Família:', len(bfs), 'meses,', ps[0], 'a', ps[-1])

# ---------- estudos da Astat (arquivos fixos em dados_fixos/estudos)
E = 'dados_fixos/estudos/'
ic = pd.read_csv(E + 'indice001_cidades.csv', sep=';', decimal=',', encoding='utf-8-sig', dtype={'Código IBGE': str})
est = []
DIMS = {'DIM Calçada': 'calçada', 'DIM Acessibilidade': 'acessibilidade', 'DIM Mobilidade': 'mobilidade', 'DIM Desenho viário': 'desenho viário', 'DIM Ambiente': 'ambiente', 'DIM Atração': 'atração'}
est.append(pd.DataFrame(dict(indicador='idx001_posicao', nivel='MU', codigo=ic['Código IBGE'], periodo='2022', valor=ic['posicao'].astype(float), recorte='')))
for col, nm in DIMS.items():   # dimensões entram como recorte do próprio índice
    pos = ic[col].rank(ascending=False, method='min')
    est.append(pd.DataFrame(dict(indicador='idx001_posicao', nivel='MU', codigo=ic['Código IBGE'], periodo='2022', valor=pos.astype(float), recorte='Dimensão ' + nm)))
    est.append(pd.DataFrame(dict(indicador='idx001_pontos', nivel='MU', codigo=ic['Código IBGE'], periodo='2022', valor=ic[col].astype(float), recorte='Dimensão ' + nm)))
est.append(pd.DataFrame(dict(indicador='idx001_pontos', nivel='MU', codigo=ic['Código IBGE'], periodo='2022', valor=ic['ÍNDICE'].astype(float), recorte='')))
UFC = {u['sigla']: str(u['id']) for u in ufs}
pi = pd.read_csv(E + 'indicador-001-participacao-serie-2002-2024.csv', sep=';', decimal=',', encoding='utf-8-sig')
pl = pi.melt(id_vars=['sigla', 'estado'], var_name='periodo', value_name='valor')
est.append(pd.DataFrame(dict(indicador='ind001_participacao', nivel='UF', codigo=pl.sigla.map(UFC), periodo=pl.periodo.astype(str), valor=pl.valor.astype(float), recorte='')))
pw = pd.read_csv(E + 'indicador-001-peso-industrial-estados.csv', sep=';', decimal=',', encoding='utf-8-sig')
est.append(pd.DataFrame(dict(indicador='ind001_peso', nivel='UF', codigo=pw.sigla.map(UFC), periodo='2024', valor=pw.peso_industrial_2024.astype(float), recorte='')))
D = pd.concat([D] + est, ignore_index=True)
AN = 'Índice Astat Nº 001 · Caminhabilidade (dez. 2026), com Censo 2022 e CNEFE (IBGE)'
ASTAT.update({
 'idx001_posicao': dict(tema='estudos', nome='Caminhabilidade: posição no Índice Astat Nº 001', un='posição', ordem='asc', par='idx001_pontos', fonte=AN, nota='Posição entre as 47 cidades do índice: as 27 capitais e as cidades com mais de 500 mil habitantes. A 1ª é a mais caminhável. Escolha o índice geral ou uma das 6 dimensões: calçada, acessibilidade, mobilidade, desenho viário, ambiente e atração. O estudo completo está em astat.com.br/indice-001.'),
 'idx001_pontos': dict(tema='estudos', nome='Caminhabilidade: pontuação no Índice Astat Nº 001', un='pontos', fonte=AN, par='idx001_posicao', nota='Pontuação de 0 a 100 de cada uma das 47 cidades do índice, no índice geral ou em cada uma das 6 dimensões. Quanto maior, mais o entorno das casas favorece quem anda a pé. A posição de cada cidade está no indicador de posição.'),
 'ind001_participacao': dict(tema='estudos', nome='Participação da indústria de transformação na economia do estado', un='%', fonte='Indicador Astat Nº 001 · Peso industrial (dez. 2026), com Contas Regionais (IBGE)', nota='Participação da indústria no valor adicionado do estado. Estudo em astat.com.br/indicador-001.'),
 'ind001_peso': dict(tema='estudos', nome='Indicador Astat Nº 001: peso industrial (0 a 1)', un='índice 0 a 1', fonte='Indicador Astat Nº 001 · Peso industrial (dez. 2026), com Contas Regionais (IBGE)', nota='Participação da indústria de transformação no valor adicionado do estado em 2024, dividida pela maior participação desde 2002. O valor 1 significa que o estado está no auge; 0,5, que a indústria pesa a metade do que já pesou. Estudo em astat.com.br/indicador-001.'),
})

# ---------- conferência: municípios somam a UF; UFs somam o Brasil
conf = []
for ind, s in SPEC.items():
    if not s['soma']: continue
    x = D[(D.indicador == ind)]
    for (per, rec), g in x.groupby(['periodo', 'recorte']):
        br = g[g.nivel == 'BR'].valor.sum(); uf = g[g.nivel == 'UF'].set_index('codigo').valor
        mu = g[g.nivel == 'MU'].assign(uf=lambda z: z.codigo.str[:2]).groupby('uf').valor.sum()
        if len(uf) and br: conf.append(dict(indicador=ind, periodo=per, recorte=rec, teste='UFs = Brasil', dif_pct=abs(uf.sum() / br - 1) * 100))
        if len(mu) and len(uf):
            j = pd.concat([uf.rename('uf'), mu.rename('mu')], axis=1).dropna()
            if len(j):
                d_ = (j.mu / j.uf - 1) * 100; k = d_.abs().idxmax()
                conf.append(dict(indicador=ind, periodo=per, recorte=rec, teste='municípios = UF', dif_pct=float(abs(d_[k])), uf_pior=k, sinal=round(float(d_[k]), 3)))
C = pd.DataFrame(conf)
if len(C):
    print('PIORES CASOS (municípios = UF):')
    print(C[C.teste == 'municípios = UF'].sort_values('dif_pct', ascending=False).head(12).to_string(index=False))
resumo = C.groupby(['indicador', 'teste']).dif_pct.max().round(3).reset_index() if len(C) else C
cob = D.groupby(['indicador', 'nivel']).agg(ini=('periodo', 'min'), fim=('periodo', 'max'), n=('codigo', 'nunique')).reset_index()
print('COBERTURA:'); print(cob.to_string(index=False))
print('CONFERÊNCIA (maior diferença, %):'); print(resumo.to_string(index=False) if len(resumo) else '  nada a conferir')
ruins = resumo[(resumo.dif_pct > 2) & ~((resumo.indicador == 'nascimentos') & (resumo.teste == 'municípios = UF'))] if len(resumo) else resumo
# ---------- catálogo e arquivos
cat = []
for ind in D.indicador.unique():
    s = SPEC.get(ind); a = ASTAT.get(ind) or EXTRA.get(ind)
    x = D[D.indicador == ind]
    base = dict(id=ind, tema=(s or a)['tema'], tema_nome=TEMAS[(s or a)['tema']], nome=(s or a)['nome'], unidade=(s or a)['un'] if s else a['un'],
                tipo='oficial' if (s or ind in EXTRA) else 'astat', niveis=sorted(x.nivel.unique().tolist()), periodos=[x.periodo.min(), x.periodo.max()],
                recortes=sorted(r for r in x.recorte.unique() if r))
    if base['recortes'] and (x.recorte == '').any(): base['recorte_geral'] = 'Índice geral' if ind.startswith('idx') else 'Total'
    ps = sorted(x.periodo.unique().tolist()); base['n_periodos'] = len(ps)
    if len(ps[0]) == 6: base['periodicidade'] = 'Mensal'
    elif len(ps) == 1: base['periodicidade'] = 'Ano único'
    else:
        base['periodicidade'] = 'Anual'
        falta = sorted(set(range(int(ps[0]), int(ps[-1]) + 1)) - {int(p) for p in ps})
        if falta: base['lacunas'] = [str(a) for a in falta]
    base['niveis_n'] = {n: int(x[x.nivel == n].codigo.nunique()) for n in base['niveis']}
    if s:
        base['fonte'] = f"IBGE, tabela {s['t']} (SIDRA), variável {s['v']}"; base['tabela'] = s['t']
    else:
        base['fonte'] = a['fonte']
        for k in ('ordem', 'nota', 'par'):
            if a.get(k): base[k] = a[k]
    if s and s.get('nota'): base['nota'] = s['nota']
    cat.append(base)
D = D.merge(T[['codigo', 'nome', 'uf']], on='codigo', how='left')
for tema, g in D.groupby(D.indicador.map({c['id']: c['tema'] for c in cat})):
    g = g[['indicador', 'nivel', 'codigo', 'nome', 'uf', 'periodo', 'recorte', 'valor']].sort_values(['indicador', 'nivel', 'codigo', 'periodo'])
    g.to_parquet(f'{OUT}/{tema}.parquet', index=False)
    g.to_csv(f'{OUT}/{tema}.csv.gz', index=False, compression='gzip')
    print(f'{tema}: {len(g):,} linhas')
T.to_json(f'{OUT}/territorios.json', orient='records', force_ascii=False)
json.dump(dict(atualizado=datetime.date.today().isoformat(), temas=TEMAS, indicadores=cat), open(f'{OUT}/catalogo.json', 'w'), ensure_ascii=False, indent=1)
resumo.to_json(f'{OUT}/conferencia.json', orient='records', force_ascii=False)
if len(ruins):
    print('\nATENÇÃO: diferenças acima de 2%'); print(ruins.to_string(index=False))

# ---------- pedaços leves para o site (um arquivo por território, por indicador e por tema/UF)
import shutil
for sub in ('t', 'r', 'csv'):
    shutil.rmtree(f'{OUT}/{sub}', ignore_errors=True); os.makedirs(f'{OUT}/{sub}', exist_ok=True)
CAT = {c['id']: c for c in cat}
D['tema'] = D.indicador.map({c['id']: c['tema'] for c in cat})
num = lambda v: None if pd.isna(v) else (round(float(v), 4) if abs(v) < 1000 else round(float(v), 1))
# 1) ficha de cada território: todas as séries, período a período
for cod, g in D.groupby('codigo'):
    se = {}
    for (ind, rec), h in g.groupby(['indicador', 'recorte']):
        h = h.sort_values('periodo'); k = ind if not rec else f'{ind}|{rec}'
        se[k] = [h.periodo.tolist(), [num(v) for v in h.valor]]
    t = T[T.codigo == cod].iloc[0]
    json.dump(dict(codigo=cod, nome=t['nome'], nivel=t['nivel'], uf=t['uf'], s=se), open(f'{OUT}/t/{cod}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
# 2) ranking: cada indicador × nível, com todos os períodos (só séries sem recorte)
for (ind, niv), g in D[D.recorte == ''].groupby(['indicador', 'nivel']):
    if niv == 'BR': continue
    pv = g.pivot_table(index='codigo', columns='periodo', values='valor', aggfunc='first')
    json.dump(dict(periodos=pv.columns.tolist(), codigos=pv.index.tolist(), v=[[num(x) for x in pv[c]] for c in pv.columns]),
              open(f'{OUT}/r/{ind}_{niv}.json', 'w'), separators=(',', ':'))
# 3) downloads: um CSV por tema e recorte territorial (Brasil, UFs, municípios de cada UF)
for tema, g in D.groupby('tema'):
    os.makedirs(f'{OUT}/csv/{tema}', exist_ok=True)
    cols = ['indicador', 'nivel', 'codigo', 'nome', 'uf', 'periodo', 'recorte', 'valor']
    g[g.nivel == 'BR'][cols].to_csv(f'{OUT}/csv/{tema}/BR.csv', index=False)
    g[g.nivel == 'UF'][cols].to_csv(f'{OUT}/csv/{tema}/UF.csv', index=False)
    for uf, h in g[g.nivel == 'MU'].groupby('uf'): h[cols].to_csv(f'{OUT}/csv/{tema}/MU-{uf}.csv', index=False)
shutil.copy(E + 'indice001_setores.csv.gz', f'{OUT}/indice001_setores.csv.gz')
print('pedaços:', len(os.listdir(f'{OUT}/t')), 'territórios,', len(os.listdir(f'{OUT}/r')), 'rankings')
