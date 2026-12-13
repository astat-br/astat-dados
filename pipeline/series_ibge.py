"""Especificação das séries do IBGE (SIDRA). Códigos conferidos em catalogo/metadados/ (reconhecimento de 11/12/2026)."""
IDADES = {93070: '0 a 4', 93084: '5 a 9', 93085: '10 a 14', 93086: '15 a 19', 93087: '20 a 24', 93088: '25 a 29', 93089: '30 a 34',
          93090: '35 a 39', 93091: '40 a 44', 93092: '45 a 49', 93093: '50 a 54', 93094: '55 a 59', 93095: '60 a 64', 93096: '65 a 69',
          93097: '70 a 74', 93098: '75 a 79', 49108: '80 a 84', 49109: '85 a 89', 60040: '90 a 94', 60041: '95 a 99', 6653: '100 ou mais'}
# cada item: id do indicador no site, tema, tabela, variável, classificações fixas, níveis, se soma (municípios = UF = Brasil), nome, unidade, multiplicador
S = [
 # População
 dict(ind='pop', tema='populacao', t=6579, v=9324, niv=['1', '3', '6'], soma=True, nome='População residente estimada', un='pessoas'),
 dict(ind='pop_censo', tema='populacao', t=4714, v=93, niv=['1', '3', '6'], soma=True, nome='População residente (Censo 2022)', un='pessoas'),
 dict(ind='area_km2', tema='populacao', t=4714, v=6318, niv=['1', '3', '6'], soma=False, nome='Área territorial', un='km²'),
 dict(ind='densidade', tema='populacao', t=4714, v=614, niv=['1', '3', '6'], soma=False, nome='Densidade demográfica', un='hab./km²'),
 dict(ind='pop_idade_sexo', tema='populacao', t=9514, v=93, niv=['1', '3', '6'], soma=True, nome='População do Censo 2022 por idade e sexo', un='pessoas',
      c={2: {4: 'Homens', 5: 'Mulheres'}, 287: IDADES, 286: {113635: None}}),
 dict(ind='domicilios', tema='populacao', t=4712, v=381, niv=['1', '3', '6'], soma=True, nome='Domicílios particulares permanentes ocupados', un='domicílios'),
 dict(ind='moradores_dom', tema='populacao', t=4712, v=5930, niv=['1', '3', '6'], soma=False, nome='Média de moradores por domicílio', un='moradores por domicílio'),
 dict(ind='nascimentos', tema='populacao', t=2609, v=217, niv=['1', '3', '6'], soma=True, nome='Nascidos vivos (nascidos e registrados no ano)', un='nascimentos', nota='Por município de residência da mãe. A soma dos municípios pode ficar até 5,4% abaixo da UF, porque parte dos registros não tem o município de residência da mãe.',
      c={232: 'ANO', 240: {0: None}, 2: {0: None}}),
 # Economia e PIB (Mil Reais → R$ mil)
 dict(ind='pib', tema='economia', t=5938, v=37, niv=['1', '3', '6'], soma=True, nome='PIB a preços correntes', un='R$ mil'),
 dict(ind='vab', tema='economia', t=5938, v=498, niv=['1', '3', '6'], soma=True, nome='Valor adicionado bruto total', un='R$ mil'),
 dict(ind='impostos', tema='economia', t=5938, v=543, niv=['1', '3', '6'], soma=True, nome='Impostos líquidos de subsídios', un='R$ mil'),
 dict(ind='vab_agro', tema='economia', t=5938, v=513, niv=['1', '3', '6'], soma=True, nome='Valor adicionado: agropecuária', un='R$ mil'),
 dict(ind='vab_ind', tema='economia', t=5938, v=517, niv=['1', '3', '6'], soma=True, nome='Valor adicionado: indústria', un='R$ mil'),
 dict(ind='vab_serv', tema='economia', t=5938, v=6575, niv=['1', '3', '6'], soma=True, nome='Valor adicionado: serviços (exceto administração pública)', un='R$ mil'),
 dict(ind='vab_adm', tema='economia', t=5938, v=525, niv=['1', '3', '6'], soma=True, nome='Valor adicionado: administração, educação e saúde públicas', un='R$ mil'),
 dict(ind='part_agro', tema='economia', t=5938, v=516, niv=['1', '3', '6'], soma=False, nome='Peso da agropecuária no valor adicionado', un='%'),
 dict(ind='part_ind', tema='economia', t=5938, v=520, niv=['1', '3', '6'], soma=False, nome='Peso da indústria no valor adicionado', un='%'),
 dict(ind='part_serv', tema='economia', t=5938, v=6574, niv=['1', '3', '6'], soma=False, nome='Peso dos serviços no valor adicionado', un='%'),
 dict(ind='part_adm', tema='economia', t=5938, v=528, niv=['1', '3', '6'], soma=False, nome='Peso da administração pública no valor adicionado', un='%'),
 # Empresas e trabalho
 dict(ind='unidades_locais', tema='empresas', t=9509, v=706, niv=['1', '3', '6'], soma=True, nome='Unidades locais (estabelecimentos)', un='unidades'),
 dict(ind='empresas', tema='empresas', t=9509, v=367, niv=['1', '3', '6'], soma=False, nome='Empresas e outras organizações atuantes', un='unidades'),
 dict(ind='pessoal_ocupado', tema='empresas', t=9509, v=707, niv=['1', '3', '6'], soma=True, nome='Pessoal ocupado total', un='pessoas'),
 dict(ind='pessoal_assalariado', tema='empresas', t=9509, v=708, niv=['1', '3', '6'], soma=True, nome='Pessoal ocupado assalariado', un='pessoas'),
 dict(ind='salarios', tema='empresas', t=9509, v=662, niv=['1', '3', '6'], soma=True, nome='Salários e outras remunerações', un='R$ mil'),
 dict(ind='salario_medio_sm', tema='empresas', t=9509, v=1606, niv=['1', '3', '6'], soma=False, nome='Salário médio mensal', un='salários mínimos'),
 dict(ind='salario_medio_rs', tema='empresas', t=9509, v=10143, niv=['1', '3', '6'], soma=False, nome='Salário médio mensal', un='R$'),
 # Comércio e serviços (mensal; Brasil e UF)
 dict(ind='varejo_volume', tema='comercio', t=8880, v=7169, niv=['1', '3'], soma=False, nome='Varejo: índice de volume de vendas (2022 = 100)', un='índice', c={11046: {56734: None}}),
 dict(ind='varejo_receita', tema='comercio', t=8880, v=7169, niv=['1', '3'], soma=False, nome='Varejo: índice de receita nominal (2022 = 100)', un='índice', c={11046: {56733: None}}),
 dict(ind='varejo_volume_12m', tema='comercio', t=8880, v=11709, niv=['1', '3'], soma=False, nome='Varejo: volume, variação sobre o mesmo mês do ano anterior', un='%', c={11046: {56734: None}}),
 dict(ind='servicos_volume', tema='comercio', t=5906, v=7167, niv=['1', '3'], soma=False, nome='Serviços: índice de volume (2022 = 100)', un='índice', c={11046: {56726: None}}),
 dict(ind='servicos_receita', tema='comercio', t=5906, v=7167, niv=['1', '3'], soma=False, nome='Serviços: índice de receita nominal (2022 = 100)', un='índice', c={11046: {56725: None}}),
 dict(ind='servicos_volume_12m', tema='comercio', t=5906, v=11624, niv=['1', '3'], soma=False, nome='Serviços: volume, variação sobre o mesmo mês do ano anterior', un='%', c={11046: {56726: None}}),
]
TEMAS = {'populacao': 'População', 'economia': 'Economia e PIB', 'empresas': 'Empresas e trabalho', 'comercio': 'Comércio e serviços',
         'contas_publicas': 'Contas públicas', 'educacao': 'Educação', 'assistencia': 'Assistência social', 'estudos': 'Estudos Astat'}
