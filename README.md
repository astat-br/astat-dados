# Base de dados Astat

Indicadores oficiais e contas da Astat para o Brasil, as 27 UFs e os 5.570 municípios, com fonte e método.
Site: https://dados.astat.com.br

## Estrutura
- `catalogo/series.json` · lista das séries: fonte, tabela, níveis, unidade, períodos e se é dado oficial ou conta da Astat.
- `pipeline/` · rotinas que baixam os dados das fontes oficiais, fazem as contas e conferem os totais.
- `site/` · o site publicado em dados.astat.com.br (inclui os arquivos de dados gerados em `site/dados/`).
- `.github/workflows/` · publicação do site e atualização mensal dos dados.

## Licença dos dados
CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/deed.pt-br): uso livre, inclusive comercial, citando "Astat, Base de dados Astat (dados.astat.com.br)".
