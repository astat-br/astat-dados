/* Base de dados Astat · aplicação (sem dependências; JSZip só é carregado ao baixar vários temas) */
(() => {
'use strict';
const D = '/dados/';
const TEMAS = {
  populacao: { nome: 'População', cor: '#1C3AA9' },
  economia: { nome: 'Economia e PIB', cor: '#0B4D35' },
  empresas: { nome: 'Empresas e trabalho', cor: '#F2551D' },
  comercio: { nome: 'Comércio e serviços', cor: '#F9B21B', claro: true },
  contas_publicas: { nome: 'Contas públicas', cor: '#005F73' },
  estudos: { nome: 'Estudos Astat', cor: '#6E1A24' },
  educacao: { nome: 'Educação', cor: '#C0272D', breve: 'janeiro de 2027', itens: ['IDEB por rede de ensino'] },
  assistencia: { nome: 'Assistência social', cor: '#A9D3F0', breve: 'janeiro de 2027', itens: ['Famílias no Bolsa Família', 'Valor repassado pelo Bolsa Família'] },
};
const BREVE_EXTRA = { empresas: ['Empresas abertas e fechadas (Receita Federal) · janeiro de 2027'] };
const NIVN = { BR: 'Brasil', UF: 'UF', MU: 'Município' }, ORDN = ['BR', 'UF', 'MU'], niveisOrd = (i) => ORDN.filter(n => i.niveis.includes(n));
const CORES = ['#14245E', '#F2551D', '#1C3AA9', '#0B4D35', '#D99A00', '#C0272D', '#005F73', '#6E1A24', '#7A8590', '#4E9BC9', '#D9783F', '#3E6B50'];
const MAXG = 12;
// cor fixa de cada UF, agrupada por região (Norte verdes, Nordeste laranjas e amarelos, Sudeste azuis, Sul petróleo, Centro-Oeste vermelhos e vinhos)
const UFCOR = { RO: '#0B4D35', AC: '#12704B', AM: '#1E8A5C', RR: '#3D6B50', PA: '#2FA36F', AP: '#4E7F2A', TO: '#6E9A2E',
  MA: '#B83C10', PI: '#D9481A', CE: '#F2551D', RN: '#E8702C', PB: '#F28A3C', PE: '#A35A00', AL: '#C27E00', SE: '#D99A00', BA: '#E0A21C',
  MG: '#1C3AA9', ES: '#4E9BC9', RJ: '#2E6FD8', SP: '#14245E', PR: '#005F73', SC: '#2A8C9E', RS: '#00404D',
  MS: '#E0566B', MT: '#8E3A5A', GO: '#6E1A24', DF: '#C0272D' };
const TRACOS = ['', '7 4', '2 3', '10 3 2 3', '1 4', '12 4'];
const EXT = new Set(['pessoas', 'unidades', 'domicílios', 'nascimentos', 'famílias', 'R$ mil', 'km²']);   // grandezas que somam
const medNome = (i) => EXT.has(i.unidade) ? 'Média BR por UF (Brasil ÷ 27)' : 'Média BR (valor do Brasil)';
const CINZA = '#8A949C';
const POS = { RR: [2, 0], AP: [4, 0], AM: [1, 1], RO: [2, 1], PA: [3, 1], MA: [4, 1], CE: [5, 1], RN: [6, 1], AC: [1, 2], MT: [2, 2], TO: [3, 2], PI: [4, 2], PE: [5, 2], PB: [6, 2],
  MS: [2, 3], GO: [3, 3], BA: [4, 3], SE: [5, 3], AL: [6, 3], DF: [3, 4], MG: [4, 4], ES: [5, 4], SP: [3, 5], RJ: [4, 5], PR: [3, 6], SC: [3, 7], RS: [3, 8] };
const ESCALA = ['#DCEAF6', '#A9D3F0', '#5E8FD0', '#1C3AA9', '#14245E'];
let CAT, IND = {}, TER = [], TMAP = {}, UFS = [], MUS = {};
const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const app = $('#app');
const cache = {};
const get = (f) => cache[f] || (cache[f] = fetch(D + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// ---------- números
const nf = (d) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
function abrev(v, pre = '', d = 1) {
  const a = Math.abs(v);
  if (a >= 1e12) return pre + nf(d).format(v / 1e12) + ' tri';
  if (a >= 1e9) return pre + nf(d).format(v / 1e9) + ' bi';
  if (a >= 1e6) return pre + nf(d).format(v / 1e6) + ' mi';
  if (a >= 1e4) return pre + nf(d).format(v / 1e3) + ' mil';
  return pre + nf(0).format(v);
}
function fmt(v, un, curto) {
  if (v == null || isNaN(v)) return '–';
  switch (un) {
    case 'R$ mil': return curto ? abrev(v * 1000, 'R$ ') : 'R$ ' + nf(0).format(v * 1000);
    case 'R$': return 'R$ ' + nf(v >= 1000 ? 0 : 2).format(v);
    case '%': return nf(1).format(v) + '%';
    case 'índice': case 'hab./km²': case 'por mil hab.': return nf(1).format(v);
    case 'salários mínimos': case 'moradores por domicílio': return nf(2).format(v);
    case 'pessoas': case 'unidades': case 'domicílios': case 'nascimentos': case 'famílias': return curto ? abrev(v) : nf(0).format(v);
    case 'km²': return curto ? abrev(v) : nf(0).format(v);
    case 'posição': return nf(0).format(v) + 'º';
    case 'índice 0 a 1': return nf(2).format(v);
    case 'pontos': return nf(1).format(v);
    default: return curto && Math.abs(v) >= 1e4 ? abrev(v) : nf(Math.abs(v) < 10 ? 2 : 0).format(v);
  }
}
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const per = (p) => (String(p).length === 6 ? MES[+String(p).slice(4) - 1] + '/' + String(p).slice(0, 4) : String(p));
const listaE = (a) => a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a[0];
const periodic = (i) => { const p = i.periodicidade === 'Irregular' ? 'Anual' : (i.periodicidade || (String(i.periodos[0]).length === 6 ? 'Mensal' : i.periodos[0] === i.periodos[1] ? 'Ano único' : 'Anual'));
  return i.lacunas?.length ? `${p}, sem ${i.lacunas.length <= 4 ? listaE(i.lacunas) : i.lacunas.length + ' anos'}` : p; };
const disp = (i) => i.periodos[0] === i.periodos[1] ? per(i.periodos[0]) : `${per(i.periodos[0])}–${per(i.periodos[1])}`;
const pk = (p) => String(p).length === 4 ? p + '00' : String(p), pkF = (p) => String(p).length === 4 ? p + '99' : String(p);
const corTema = (k) => TEMAS[k].cor === '#F9B21B' ? '#D99A00' : TEMAS[k].cor;
// ---------- início
async function iniciar() {
  [CAT, TER] = await Promise.all([get('catalogo.json'), get('territorios.json')]);
  CAT.indicadores.forEach(i => IND[i.id] = i);
  TER.forEach(t => { TMAP[t.codigo] = t; if (t.nivel === 'MU') (MUS[t.uf] = MUS[t.uf] || []).push(t); });
  Object.values(MUS).forEach(a => a.sort((x, y) => x.nome.localeCompare(y.nome, 'pt')));
  UFS = TER.filter(t => t.nivel === 'UF').sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  window.addEventListener('hashchange', rota); rota();
}
function rota() {
  const pg = location.pathname.match(/^\/i\/([^/]+)\/?$/);
  const h = location.hash ? location.hash.replace(/^#\/?/, '') : pg ? 'i/' + decodeURIComponent(pg[1]) : ''; const [cam, qs] = h.split('?'); const parts = cam.split('/');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  window.scrollTo(0, 0); fecharBusca();
  const r = ({ i: () => indPg(parts[1] || '', q), baixar: baixarPg, metodo: metodoPg, tema: () => listaPg({ tema: parts[1] }) })[parts[0]] || (() => listaPg(q));
  Promise.resolve(r()).catch(e => { console.error(e); app.innerHTML = `<div class="wrap sec"><h2>Não encontramos esta página.</h2><p class="mut">${esc(e.message)}</p><a class="btn" href="#/">Voltar para os indicadores</a></div>`; });
}
// ---------- lista de indicadores
// ordem dentro do tema: os mais procurados primeiro
const PRIM = ['pop', 'pop_censo', 'pop_idade_sexo', 'nascimentos', 'domicilios', 'moradores_dom', 'densidade', 'area_km2', 'pib', 'pib_pc', 'vab', 'part_agro', 'part_ind', 'part_serv', 'part_adm',
  'unidades_locais', 'estab_mil', 'estab_var', 'empresas', 'pessoal_ocupado', 'pessoal_assalariado', 'salario_medio_rs', 'salario_medio_sm', 'salarios', 'varejo_volume', 'varejo_volume_12m', 'varejo_receita',
  'servicos_volume', 'servicos_volume_12m', 'servicos_receita', 'receita_total', 'receita_corrente', 'receita_tributaria', 'receita_propria_pc', 'transferencias_correntes', 'dependencia_transf',
  'despesa_total', 'despesa_pessoal', 'pessoal_pct', 'pessoal_pc', 'despesa_capital', 'investimentos', 'receita_capital', 'idx001_posicao', 'idx001_pontos', 'ind001_peso', 'ind001_participacao', 'bf_familias', 'bf_valor', 'bf_valor_medio'];
const ordemI = (i) => { const k = PRIM.indexOf(i.id); return k < 0 ? 999 : k; };
function listaPg(q) {
  const temas = Object.keys(TEMAS);
  let filtro = temas.includes(q.tema) ? q.tema : '';
  const nT = (k) => CAT.indicadores.filter(i => i.tema === k).length;
  app.innerHTML = `<section class="wrap lp">
    <div class="lp-h"><div class="k">Base de dados Astat</div><h1>Indicadores</h1>
      <p class="mut">${CAT.indicadores.length} indicadores do Brasil, das 27 UFs e dos 5.570 municípios, com fonte oficial e série histórica. Clique no indicador para escolher os territórios, ver o gráfico e baixar.</p>
      <div class="lp-s"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="lf" type="search" placeholder="Filtrar pelo nome, fonte ou tabela" aria-label="Filtrar indicadores"></div></div>
    <div class="lp-g"><nav class="lp-n2" aria-label="Temas"><button data-f="" class="on">Todos os temas <span>${CAT.indicadores.length}</span></button>${temas.map(k => `<button data-f="${k}"><i style="background:${TEMAS[k].cor}"></i>${esc(TEMAS[k].nome)} <span>${nT(k) || 'em breve'}</span></button>`).join('')}</nav>
    <div><table class="lt"><thead><tr><th>Indicador</th><th>Disponível</th><th>Periodicidade</th><th><abbr title="BR: Brasil · UF: unidades da Federação · MU: municípios">Agregações</abbr></th></tr></thead><tbody id="lb"></tbody></table>
    <p class="mut lp-n">BR: total do Brasil. UF: as 27 unidades da Federação. MU: os 5.570 municípios. Os territórios usam os códigos do IBGE.</p></div></div></section>`;
  const desenha = () => {
    const f = norm($('#lf').value.trim());
    let h = '';
    temas.filter(k => !filtro || k === filtro).forEach(k => {
      const ii = CAT.indicadores.filter(i => i.tema === k && (!f || norm(i.nome + ' ' + i.fonte + ' ' + i.id).includes(f))).sort((x, y) => ordemI(x) - ordemI(y) || x.nome.localeCompare(y.nome, 'pt'));
      const br = [...(TEMAS[k].itens || []), ...(BREVE_EXTRA[k] || [])].filter(x => !f || norm(x).includes(f));
      if (!ii.length && !br.length) return;
      h += `<tr class="tg"><td colspan="4"><span class="dot" style="background:${TEMAS[k].cor}"></span>${esc(TEMAS[k].nome)}</td></tr>`;
      h += ii.map(i => `<tr class="li" data-id="${i.id}"><td><a href="#/i/${i.id}">${esc(i.nome)}</a>${i.tipo === 'astat' ? '<span class="tag as">Astat</span>' : ''}<small>${esc(i.fonte)}</small></td>
        <td class="mono">${esc(disp(i))}</td><td>${esc(periodic(i).replace(/, sem .*/, ' (com falhas)'))}</td><td class="ags" aria-label="${esc(niveisOrd(i).map(n => NIVN[n]).join(', '))}">${['BR', 'UF', 'MU'].map(n => `<span class="ag${i.niveis.includes(n) ? ' on' : ''}" title="${NIVN[n]}${i.niveis.includes(n) ? '' : ': não disponível'}">${n}</span>`).join('')}</td></tr>`).join('');
      h += br.map(x => `<tr class="li off"><td>${esc(x.split(' · ')[0])}<span class="tag eb">em breve</span></td><td class="mono">–</td><td>–</td><td class="mut">${esc(x.split(' · ')[1] || TEMAS[k].breve || '')}</td></tr>`).join('');
    });
    $('#lb').innerHTML = h || '<tr><td colspan="4" class="mut" style="padding:24px 8px">Nenhum indicador com esse nome.</td></tr>';
  };
  $$('.lp-n2 button').forEach(b => { b.classList.toggle('on', b.dataset.f === filtro); b.onclick = () => { filtro = b.dataset.f; $$('.lp-n2 button').forEach(x => x.classList.toggle('on', x === b)); history.replaceState(null, '', filtro ? '#/?tema=' + filtro : '#/'); desenha(); }; });
  $('#lf').oninput = desenha;
  $('#lb').onclick = (e) => { const tr = e.target.closest('tr.li[data-id]'); if (tr && !e.target.closest('a')) location.hash = '#/i/' + tr.dataset.id; };
  desenha();
}
// ---------- acesso aos dados
async function rdat(ind, niv) {
  const r = await get(`r/${ind}_${niv}.json`);
  if (!r._ix) { r._ix = {}; r.codigos.forEach((c, k) => r._ix[c] = k); }
  return r;
}
const padraoRec = (i) => i.recorte_geral ? '' : (i.recortes.find(r => /total/i.test(r)) || i.recortes[0]);
const opcRec = (i) => [...(i.recorte_geral ? [['', i.recorte_geral]] : []), ...i.recortes.map(r => [r, r])];
async function serie(ind, cod, rec) {
  const i = IND[ind], t = TMAP[cod];
  if (!i || !t || !i.niveis.includes(t.nivel)) return null;
  if (i.recortes?.length || t.nivel === 'BR') {
    const d = await get(`t/${cod}.json`), s = d.s[rec ? ind + '|' + rec : ind];
    return s ? s[0].map((p, j) => [String(p), s[1][j]]) : null;
  }
  const r = await rdat(ind, t.nivel), k = r._ix[cod];
  if (k == null) return null;
  return r.periodos.map((p, j) => [String(p), r.v[j][k]]);
}
async function selPadrao(i) {
  // série curta (1 ou 2 anos): começa comparando as UFs, porque o Brasil sozinho vira uma barra só
  if (i.id !== 'pop_idade_sexo' && (i.n_periodos || 3) <= 2 && i.niveis.includes('UF')) return UFS.map(u => u.codigo);
  if (i.niveis.includes('BR')) return ['1'];
  if (i.niveis.includes('UF')) return UFS.map(u => u.codigo);
  try {
    const r = await rdat(i.id, 'MU'), j = r.periodos.length - 1;
    const ok = r.codigos.map((c, k) => [c, r.v[j][k]]).filter(x => x[1] != null);
    if (ok.length <= 60) return ok.map(x => x[0]);
    return ok.sort((a, b) => i.ordem === 'asc' ? a[1] - b[1] : b[1] - a[1]).slice(0, 10).map(x => x[0]);
  } catch (e) { return []; }
}
// ---------- gráficos
const passo = (r) => { const e = Math.pow(10, Math.floor(Math.log10(r || 1))), f = r / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; };
function grafLinha(series, un, opt = {}) {
  const P = [...new Set(series.flatMap(s => s.pts.filter(p => p[1] != null).map(p => p[0])))].sort((a, b) => pk(a) < pk(b) ? -1 : 1);
  if (P.length < 2) return null;
  const vals = series.flatMap(s => s.pts.map(p => p[1])).filter(v => v != null);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo > 0 && lo / hi < 0.55) lo = 0;
  const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.1 || 1; if (lo !== 0) lo -= pad; hi += pad;
  const cw = ($('#out') || {}).clientWidth || 880, w = opt.w || opt.W || Math.max(340, Math.min(880, cw - 40)), h = opt.h || opt.H || (w < 600 ? 300 : 330), rot = series.length <= 4 && w >= 600, L = Math.max(54, 20 + 7.4 * Math.max(...vals.map(v => fmt(v, un, true).length))), R = rot ? 104 : 24, T = 14, B = 34;
  const tn = (p) => String(p).length === 6 ? +String(p).slice(0, 4) + (+String(p).slice(4) - 1) / 12 : +p, t0 = tn(P[0]), t1 = tn(P[P.length - 1]);
  const X = (k) => L + (w - L - R) * (tn(P[k]) - t0) / (t1 - t0 || 1), Xt = (t) => L + (w - L - R) * (t - t0) / (t1 - t0 || 1), Y = (v) => T + (h - T - B) * (1 - (v - lo) / (hi - lo));
  if (un === 'posição') { const y0 = Y; lo = Math.min(...vals) - 0.5; hi = Math.max(...vals) + 0.5; }
  const Yp = un === 'posição' ? (v) => T + (h - T - B) * ((v - lo) / (hi - lo)) : Y;   // posição: 1º no alto
  let g = '';
  let tk;
  if (un === 'posição') tk = [...new Set([1, ...Array.from({ length: 5 }, (_, k) => Math.round(lo + 0.5 + (hi - lo - 1) * k / 4))])];
  else { const st0 = passo((hi - lo) / 4); lo = Math.floor(lo / st0) * st0; hi = Math.ceil(hi / st0) * st0; tk = []; for (let v = lo; v <= hi + st0 / 2; v += st0) tk.push(v); }
  tk.forEach(v => { const y = Yp(v); g += `<line x1="${L}" x2="${w - R}" y1="${y}" y2="${y}" stroke="${v === 0 ? '#AEB7BD' : '#E8ECEE'}"/><text x="${L - 10}" y="${y + 4}" text-anchor="end" font-size="11.5" fill="#5B6670">${esc(v === 0 ? '0' : fmt(v, un, true))}</text>`; });
  const nt = w < 600 ? 4 : 7, mensal = String(P[0]).length === 6, span = t1 - t0;
  if (mensal && span < 2.5) {   // poucos meses: marca de 3 em 3 meses
    P.forEach((p, k) => { if ((+String(p).slice(4) - 1) % 3 === 0 || k === 0) g += `<line x1="${X(k)}" x2="${X(k)}" y1="${h - B}" y2="${h - B + 5}" stroke="#AEB7BD"/><text x="${X(k)}" y="${h - 12}" text-anchor="middle" font-size="11" fill="#5B6670">${esc(per(p))}</text>`; });
  } else {   // anos redondos, espaçados pelo tempo
    const pa = [1, 2, 5, 10, 20].find(q => span / q <= nt - 1) || 25, a0 = Math.ceil(t0 / pa) * pa, ys = [];
    for (let a = a0; a <= t1 + 1e-9; a += pa) ys.push(a);
    if (!mensal && ys[0] - t0 >= pa * .6) ys.unshift(t0); if (!mensal && t1 - ys[ys.length - 1] >= pa * .6) ys.push(t1);
    ys.forEach(a => { const x = Xt(a); g += `<line x1="${x}" x2="${x}" y1="${h - B}" y2="${h - B + 5}" stroke="#AEB7BD"/><text x="${x}" y="${h - 12}" text-anchor="${x < L + 12 ? 'start' : x > w - R - 12 ? 'end' : 'middle'}" font-size="11" fill="#5B6670">${a}</text>`; });
  }
  const pos = Object.fromEntries(P.map((p, k) => [p, k])), fins = [];
  const sgs = [], hits = [];
  series.forEach((s, j) => {
    const pts = s.pts.filter(p => p[1] != null && pos[p[0]] != null); if (!pts.length) return;
    const g0 = g; g = '';
    let d = '', ant = -2;
    pts.forEach((p, q) => { const k = pos[p[0]]; d += (q ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Yp(p[1]).toFixed(1); ant = k; });
    g += `<path d="${d}" fill="none" stroke="${s.cor}" stroke-width="${s.fino ? 1.5 : opt.w ? 3 : 2.4}"${s.fino ? ' stroke-opacity=".45"' : ''}${s.tracejado ? ' stroke-dasharray="7 5"' : s.traco ? ` stroke-dasharray="${s.traco}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    if (!s.fino && (pts.length === 1 || P.length < 30)) g += pts.map(p => `<circle cx="${X(pos[p[0]])}" cy="${Yp(p[1])}" r="${P.length < 15 ? 3 : 2}" fill="${s.cor}"/>`).join('');
    if (rot) { const u = pts[pts.length - 1]; fins.push({ x: X(pos[u[0]]) + 8, y: Yp(u[1]) + 4, cor: s.cor, t: fmt(u[1], un, true), j }); }
    if (!opt.w) hits.push(`<path class="hit" data-s="${j}" d="${d}" fill="none" stroke="transparent" stroke-width="14" stroke-linejoin="round"/>`);
    sgs.push(`<g class="sg" data-s="${j}">${g}</g>`); g = g0;
  });
  g += sgs.join('');
  fins.sort((a, b) => a.y - b.y).forEach((f, k, A) => { if (k && f.y - A[k - 1].y < 16) f.y = A[k - 1].y + 16; });
  fins.forEach(f => g += `<text class="sg" data-s="${f.j}" x="${f.x}" y="${f.y}" font-size="11.5" font-weight="700" fill="${f.cor}">${esc(f.t)}</text>`);
  if (opt.w) return { svg: `<g font-family="Space Mono">${g}</g>`, w, h };
  const html = `<div class="gw">${opt.W ? '' : '<button class="amp" type="button" aria-label="Ampliar o gráfico em tela cheia" title="Ampliar"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>Ampliar</button>'}<svg class="graf" viewBox="0 0 ${w} ${h}" role="img">${g}<line class="hx" x1="0" x2="0" y1="${T}" y2="${h - B}" stroke="#14245E" stroke-dasharray="3 3" visibility="hidden"/><rect class="hov" x="${L}" y="${T}" width="${w - L - R}" height="${h - T - B}" fill="transparent"/>${hits.join('')}</svg><div class="tip" hidden></div>${series.length > 1 ? '<p class="dica">Clique numa linha para destacar. Clique fora dela para voltar.</p>' : ''}</div>`;
  const bind = (el) => {
    const svg = $('svg.graf', el), rect = $('.hov', el), ln = $('.hx', el), tip = $('.tip', el);
    const mapa = series.map(s => Object.fromEntries(s.pts.map(p => [p[0], p[1]])));
    const mover = (ev) => {
      const b = svg.getBoundingClientRect(), x = (ev.clientX - b.left) * w / b.width;
      let k = 0; P.forEach((_, j) => { if (Math.abs(X(j) - x) < Math.abs(X(k) - x)) k = j; }); const p = P[k];
      ln.setAttribute('x1', X(k)); ln.setAttribute('x2', X(k)); ln.setAttribute('visibility', 'visible');
      const it = series.map((s, j) => ({ s, j, v: mapa[j][p] })).filter(x => x.v != null && (foco == null || x.j === foco)).sort((a, c) => un === 'posição' ? a.v - c.v : c.v - a.v);
      tip.innerHTML = `<b>${esc(per(p))}</b>` + (it.length > 14 ? it.slice(0, 7).concat([{ s: { cor: 'transparent', nome: `… mais ${it.length - 14}` }, v: null }], it.slice(-7)) : it).map(x => `<div><i style="background:${x.s.cor}"></i><span>${esc(x.s.nome)}</span><em>${x.v == null ? '' : esc(fmt(x.v, un))}</em></div>`).join('');
      tip.hidden = false;
      const px = X(k) / w * b.width; tip.style.left = (px > b.width * 0.6 ? px - tip.offsetWidth - 14 : px + 14) + 'px';
    };
    let foco = null;
    const focar = (j) => {
      foco = j; svg.classList.toggle('foco', j != null);
      svg.querySelectorAll('.sg').forEach(e => e.classList.toggle('on', j != null && +e.dataset.s === j));
      if (j != null) svg.querySelectorAll(`.sg[data-s="${j}"]`).forEach(e => svg.insertBefore(e, ln));
    };
    const sair = () => { tip.hidden = true; ln.setAttribute('visibility', 'hidden'); };
    rect.addEventListener('mousemove', mover); rect.addEventListener('mouseleave', sair);
    rect.addEventListener('click', () => focar(null));
    svg.querySelectorAll('.hit').forEach(e => {
      e.addEventListener('mousemove', mover); e.addEventListener('mouseleave', sair);
      e.addEventListener('click', (ev) => { ev.stopPropagation(); const j = +e.dataset.s; focar(foco === j ? null : j); mover(ev); });
    });
    const fora = (ev) => { if (!el.isConnected) return document.removeEventListener('click', fora); if (foco != null && !svg.contains(ev.target)) focar(null); };
    document.addEventListener('click', fora);
    const amp = $('.amp', el);
    if (amp) amp.addEventListener('click', (ev) => { ev.stopPropagation(); ampliar(series, un, opt, amp); });
  };
  return { html, bind };
}
function ampliar(series, un, opt, volta) {
  const ov = document.createElement('div'); ov.className = 'tela'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  const tit = ($('#out h1') || $('h1') || {}).textContent || 'Gráfico';
  ov.setAttribute('aria-label', tit);
  const W = Math.max(340, innerWidth - 64), H = Math.max(260, innerHeight - 150);
  const g = grafLinha(series, un, { ...opt, W, H });
  const leg = series.map(s => `<span class="pl"><svg class="sw" width="18" height="6" aria-hidden="true"><line x1="1" x2="17" y1="3" y2="3" stroke="${s.cor}" stroke-width="3" stroke-linecap="round"${s.tracejado ? ' stroke-dasharray="7 5"' : s.traco ? ` stroke-dasharray="${s.traco}"` : ''}/></svg>${esc(s.nome)}</span>`).join('');
  ov.innerHTML = `<div class="tela-h"><b>${esc(tit)}</b><button class="btn sec2 fechar" type="button">Fechar ✕</button></div><div class="tela-l">${leg}</div>${g ? g.html : ''}`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  if (g) g.bind(ov);
  const fechar = () => { ov.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', esc1); volta && volta.focus(); };
  const esc1 = (e) => { if (e.key === 'Escape') fechar(); };
  document.addEventListener('keydown', esc1);
  const bf = $('.fechar', ov); bf.addEventListener('click', fechar); bf.focus();
}
function barras(itens, un, de, ate) {
  if (!itens.length) return '<p class="mut">Sem dado no período escolhido.</p>';
  const asc = un === 'posição';
  itens.sort((a, b) => asc ? a.v - b.v : b.v - a.v);
  const mx = Math.max(...itens.map(x => Math.abs(x.v))) || 1, temPar = itens.some(x => x.parTxt), temVar = !temPar && itens.some(x => x.var != null);
  if (temPar) itens.forEach(x => { x.var = null; });
  return `<div class="bars">${temPar ? `<div class="br hd"><span></span><span></span><span>${esc(un)}</span><span>${un === 'posição' ? 'pontuação' : 'posição'}</span></div>` : ''}${temVar ? `<div class="br hd"><span></span><span></span><span>${esc(per(ate))}</span><span title="${un === '%' ? 'Diferença' : 'Variação'} de ${esc(per(de))} a ${esc(per(ate))}">${un === '%' ? 'dif.' : 'var.'} ${esc(String(de).slice(0, 4))}–${esc(String(ate).slice(0, 4))}</span></div>` : ''}` + itens.map((x, k) => `<div class="br"><span class="n"><em>${x.ref || asc ? '' : itens.slice(0, k + 1).filter(z => !z.ref).length}</em><i style="background:${x.cor}"></i>${esc(x.nome)}${x.p !== ate ? ` <small>(${esc(per(x.p))})</small>` : ''}</span>
    <span class="b"><i style="width:${Math.max(1, asc ? (mx - x.v + 1) / mx * 100 : Math.abs(x.v) / mx * 100)}%;background:${x.cor}"></i></span><span class="v">${esc(fmt(x.v, un))}</span>
    <span class="x ${x.var == null ? '' : x.var > 0 ? 'up' : x.var < 0 ? 'dn' : ''}">${x.parTxt ? esc(x.parTxt) : x.var == null ? '' : (x.var > 0 ? '+' : '') + nf(1).format(x.var) + (un === '%' ? ' p.p.' : '%')}</span></div>`).join('') + '</div>';
}
function quebras(vs) {   // 5 classes por quantis
  const s = [...vs].sort((a, b) => a - b), q = (f) => s[Math.min(s.length - 1, Math.floor(f * s.length))];
  return [q(.2), q(.4), q(.6), q(.8)];
}
function mapaUF(r, j, un, sel, ordem) {
  const vals = r.codigos.map((c, k) => [c, r.v[j][k]]).filter(x => x[1] != null && TMAP[x[0]]);
  if (!vals.length) return '<p class="mut">Sem dado por UF neste período.</p>';
  const qb = quebras(vals.map(x => x[1])), cls = (v) => { let k = qb.filter(b => v >= b).length; if (ordem === 'asc') k = 4 - k; return k; };
  const T = 72, G = 8, V = Object.fromEntries(vals);
  const tiles = UFS.map(u => { const [c, rw] = POS[u.uf], v = V[u.codigo], k = v == null ? -1 : cls(v);
    return `<button class="tl${sel.has(u.codigo) ? ' on' : ''}" data-uf="${u.codigo}" style="left:${c * (T + G)}px;top:${rw * (T + G)}px;background:${k < 0 ? '#EEF2F3' : ESCALA[k]};color:${k >= 2 ? '#fff' : '#141414'}" title="${esc(u.nome)}: ${esc(fmt(v, un))}"><b>${u.uf}</b><span>${esc(fmt(v, un, true))}</span></button>`; }).join('');
  const lim = [Math.min(...vals.map(x => x[1])), ...qb, Math.max(...vals.map(x => x[1]))];
  const leg = ESCALA.map((c, k) => { const kk = ordem === 'asc' ? 4 - k : k; return `<span><i style="background:${c}"></i>${esc(fmt(lim[kk], un, true))} a ${esc(fmt(lim[kk + 1], un, true))}</span>`; }).join('');
  const rk = vals.slice().sort((a, b) => ordem === 'asc' ? a[1] - b[1] : b[1] - a[1]);
  return `<div class="mapa"><div class="tiles" style="width:${7 * (T + G)}px;height:${9 * (T + G)}px">${tiles}</div>
    <div class="m-l"><div class="leg2">${leg}</div><p class="mut" style="font-size:13px;margin:10px 0 0">As cores dividem as UFs em cinco classes, os quintis. Cada classe tem cerca de 1/5 das UFs. Clique numa UF para incluir ou tirar da seleção.</p>
    <ol class="m-rk">${rk.map(([c, v]) => `<li class="${sel.has(c) ? 'on' : ''}"><span>${esc(TMAP[c].nome)}</span><b>${esc(fmt(v, un))}</b></li>`).join('')}</ol></div></div>`;
}
function piramide(t) {
  const ks = Object.keys(t.s).filter(k => k.startsWith('pop_idade_sexo|'));
  if (!ks.length) return '<p class="mut">Sem dado.</p>';
  const M = {};
  ks.forEach(k => { const ps = k.split('|')[1].split(' · '), sx = ps.find(x => x === 'Homens' || x === 'Mulheres'), id = ps.find(x => x !== sx); if (sx && id) (M[id] = M[id] || {})[sx] = t.s[k][1][0] || 0; });
  const ids = Object.keys(M).sort((a, b) => parseInt(b) - parseInt(a));
  const tot = ids.reduce((a, id) => a + (M[id].Homens || 0) + (M[id].Mulheres || 0), 0) || 1;
  const mx = Math.max(...ids.flatMap(id => [M[id].Homens || 0, M[id].Mulheres || 0])) / tot * 100 || 1;
  return `<div class="leg"><span><i style="background:var(--az)"></i>Homens</span><span><i style="background:var(--or)"></i>Mulheres</span><span class="mut">% da população em cada faixa de idade</span></div><div class="pir"><div></div><div class="id hd">idade</div><div></div>${ids.map(id => { const h = (M[id].Homens || 0) / tot * 100, m = (M[id].Mulheres || 0) / tot * 100;
    return `<div class="b h" style="width:${h / mx * 100}%" title="Homens, ${esc(id)}: ${nf(1).format(h)}%"></div><div class="id">${esc(id.replace(/ anos ou mais$/, '+').replace(/ anos$/, ''))}</div><div class="b m" style="width:${m / mx * 100}%" title="Mulheres, ${esc(id)}: ${nf(1).format(m)}%"></div>`; }).join('')}</div>`;
}
const rotulo = (c) => { const t = TMAP[c]; return t.nivel === 'MU' ? `${t.nome}/${t.uf}` : t.nivel === 'UF' ? `${t.nome} (UF)` : t.nome; };
// ---------- página do indicador
let estado = null;
async function indPg(ids, q) {
  const inds = [...new Set(ids.split(','))].filter(x => IND[x]);
  if (!inds.length) throw new Error('Indicador não encontrado');
  app.innerHTML = `<div class="wrap carregando">Carregando…</div>`;
  const i0 = IND[inds[0]];
  const st = estado = { inds, sel: [], de: q.de || '', ate: q.ate || '', v: ['linha', 'comparar', 'tabela', 'mapa'].includes(q.v) ? q.v : 'linha', rec: {}, mp: q.mp || '', muUF: '', tok: 0, med: q.med === '1', avisou: q.t != null && q.t.includes(',') };
  inds.forEach(id => { const i = IND[id]; if (i.recortes?.length) st.rec[id] = i.recortes.includes(q['r_' + id]) ? q['r_' + id] : padraoRec(i); });
  st.sel = q.t != null ? q.t.split(',').filter(c => TMAP[c]) : await selPadrao(i0);
  if (!q.v && q.t == null && ((i0.n_periodos || 3) <= 2 || (!st.sel.includes('1') && st.sel.length > MAXG))) st.v = 'comparar';
  const niv = new Set(inds.flatMap(id => IND[id].niveis));
  app.innerHTML = `<div class="wrap ip">
    <div class="crumb"><a href="#/">Indicadores</a> / <a href="#/?tema=${i0.tema}">${esc(TEMAS[i0.tema].nome)}</a></div>
    <div class="ip-h"><div class="ip-t"><h1>${esc(i0.nome)}</h1>
      <p class="meta">${i0.tipo === 'astat' ? '<span class="tag as">Conta Astat</span>' : '<span class="tag of">Dado oficial</span>'}<span>${esc(i0.unidade)}</span><span>${esc(periodic(i0))}</span><span>${esc(disp(i0))}</span><span>${niveisOrd(i0).map(n => NIVN[n]).join(', ')}</span></p></div>
      <div class="ip-a"><details class="dd" id="dd"><summary class="btn sm">Baixar <span aria-hidden="true">▾</span></summary><div class="dd-m" id="dd-m"></div></details><button class="btn sm sec2" id="cp">Copiar link</button></div></div>
    <details class="sobre"><summary>Sobre este indicador</summary><dl><div><dt>Fonte</dt><dd>${esc(i0.fonte)}</dd></div>${i0.nota ? `<div><dt>Nota</dt><dd>${esc(i0.nota)}</dd></div>` : ''}<div><dt>Código</dt><dd class="mono">${esc(i0.id)}</dd></div>${i0.id.startsWith('idx001') ? `<div><dt>Setores censitários</dt><dd><a href="${D}indice001_setores.csv.gz">indice001_setores.csv.gz</a></dd></div>` : ''}</dl></details>
    <div class="ip-g">
      <aside class="sel" id="sel"><h2 class="sel-t">Territórios</h2>
        ${niv.has('BR') ? `<div class="s-b"><h4>Brasil</h4><label class="ck"><input type="checkbox" data-c="1"> Brasil</label></div>` : ''}
        ${niv.has('UF') ? `<div class="s-b"><div class="s-h"><h4>Unidades da Federação</h4><button data-a="ufall">todas</button><button data-a="ufnone">nenhuma</button></div>
          <div class="ufg">${UFS.slice().sort((a, b) => a.uf.localeCompare(b.uf)).map(u => `<button data-c="${u.codigo}" title="${esc(u.nome)}" style="box-shadow:inset 0 -3px 0 ${UFCOR[u.uf]}">${u.uf}</button>`).join('')}</div></div>` : ''}
        ${niv.has('MU') ? `<div class="s-b"><div class="s-h"><h4>Municípios</h4><button data-a="muglobal" id="mu-todos" hidden>todos</button><button data-a="munoneall">nenhum</button></div>
          <div class="mu-s"><input id="mu-q" class="inp" type="search" placeholder="Pesquisar pelo nome" autocomplete="off" aria-label="Pesquisar município"><ul id="mu-r" class="mu-r" hidden></ul></div>
          <select id="mu-uf" aria-label="Escolher a UF"><option value="">ou escolha a UF…</option>${UFS.map(u => `<option value="${u.uf}">${esc(u.nome)} (${u.uf})</option>`).join('')}</select>
          <div id="mu-l"></div></div>` : ''}
        <p class="mut s-n">Pode misturar Brasil, UFs e municípios.</p>
      </aside>
      <section class="res">
        <div id="tool" class="tool"></div>
        <div id="inds" class="inds"></div>
        <div id="chips" class="pills leg3"></div>
        <div id="out"></div>
      </section></div></div>`;
  // seleção
  const tog = (c, on) => { const k = st.sel.indexOf(c); if (on == null) on = k < 0; if (on && k < 0) st.sel.push(c); if (!on && k >= 0) st.sel.splice(k, 1); };
  const sinc = () => {
    const S = new Set(st.sel);
    $$('#sel [data-c]').forEach(e => e.type === 'checkbox' ? e.checked = S.has(e.dataset.c) : e.classList.toggle('on', S.has(e.dataset.c)));
    $$('#sel .mu-r li[data-c]').forEach(e => e.classList.toggle('on', S.has(e.dataset.c)));
  };
  st.mudou = () => { sinc(); atualiza(); };
  $('#sel').addEventListener('change', (e) => { if (e.target.dataset.c) { tog(e.target.dataset.c, e.target.checked); st.mudou(); } });
  $('#sel').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) { tog(b.dataset.c); st.mudou(); }
    else if (b.dataset.a === 'ufall') { UFS.forEach(u => tog(u.codigo, true)); st.mudou(); }
    else if (b.dataset.a === 'ufnone') { UFS.forEach(u => tog(u.codigo, false)); st.mudou(); }
    else if (b.dataset.a === 'muall') { muLista().forEach(t => tog(t.codigo, true)); st.mudou(); }
    else if (b.dataset.a === 'munone') { (MUS[st.muUF] || []).forEach(t => tog(t.codigo, false)); st.mudou(); }
    else if (b.dataset.a === 'muglobal' && muOk) { [...muOk].sort((x, y) => TMAP[x].nome.localeCompare(TMAP[y].nome, 'pt')).forEach(c => tog(c, true)); st.mudou(); }
    else if (b.dataset.a === 'munoneall') { st.sel.filter(c => TMAP[c].nivel === 'MU').forEach(c => tog(c, false)); st.mudou(); }
  });
  // municípios: com dado no indicador principal (quando há arquivo por município)
  let muOk = null;
  if (niv.has('MU')) {
    const im = inds.map(x => IND[x]).find(i => i.niveis.includes('MU') && (!i.recortes?.length || i.recorte_geral));
    if (im) try { const r = await rdat(im.id, 'MU'); muOk = new Set(r.codigos.filter((c, k) => r.v.some(l => l[k] != null))); } catch (e) { }
    if (muOk && muOk.size === 0) muOk = null;
    if (muOk && muOk.size <= 600 && $('#mu-todos')) { $('#mu-todos').hidden = false; $('#mu-todos').textContent = `todos (${muOk.size})`; }
  }
  const muLista = () => (MUS[st.muUF] || []).filter(t => !muOk || muOk.has(t.codigo) || st.sel.includes(t.codigo));
  const desenhaMu = () => {
    const f = norm(($('#mu-f') || {}).value || ''), L = muLista().filter(t => !f || norm(t.nome).includes(f));
    $('#mu-it').innerHTML = L.map(t => `<label class="ck"><input type="checkbox" data-c="${t.codigo}"${st.sel.includes(t.codigo) ? ' checked' : ''}> ${esc(t.nome)}</label>`).join('') || '<p class="mut" style="font-size:13px">Nenhum município.</p>';
  };
  if ($('#mu-uf')) {
    $('#mu-uf').onchange = (e) => {
      st.muUF = e.target.value;
      if (!st.muUF) { $('#mu-l').innerHTML = ''; return; }
      const n = muLista().length;
      $('#mu-l').innerHTML = `<div class="mu-h"><input id="mu-f" class="inp" type="search" placeholder="Filtrar ${n} municípios de ${st.muUF}" aria-label="Filtrar municípios"><div><button data-a="muall">marcar todos</button><button data-a="munone">desmarcar</button></div></div><div id="mu-it" class="mu-l"></div>`;
      $('#mu-f').oninput = desenhaMu; desenhaMu();
    };
    let ms = [];
    const busca = () => {
      const f = norm($('#mu-q').value.trim()), ul = $('#mu-r');
      if (f.length < 2) { ul.hidden = true; return; }
      ms = TER.filter(t => t.nivel === 'MU' && (!muOk || muOk.has(t.codigo)) && norm(t.nome).includes(f)).sort((a, b) => (norm(b.nome).startsWith(f) - norm(a.nome).startsWith(f)) || a.nome.length - b.nome.length).slice(0, 10);
      ul.innerHTML = ms.map(t => `<li data-c="${t.codigo}" class="${st.sel.includes(t.codigo) ? 'on' : ''}">${esc(t.nome)} <small>${t.uf}</small></li>`).join('') || '<li class="vz">Nenhum município com dado.</li>';
      ul.hidden = false;
    };
    $('#mu-q').oninput = busca; $('#mu-q').onfocus = busca;
    $('#mu-r').onmousedown = (e) => { e.preventDefault(); const li = e.target.closest('li[data-c]'); if (li) { tog(li.dataset.c); st.mudou(); } };
    $('#mu-q').onblur = () => setTimeout(() => $('#mu-r').hidden = true, 120);
    $('#mu-q').onkeydown = (e) => { if (e.key === 'Enter' && ms[0]) { tog(ms[0].codigo, true); $('#mu-q').value = ''; $('#mu-r').hidden = true; st.mudou(); } };
  }
  $('#cp').onclick = (e) => copiar(e.target);
  $('#inds').onclick = (e) => { const b = e.target.closest('[data-x]'); if (b) { st.inds = st.inds.filter(x => x !== b.dataset.x); location.hash = urlEstado(); } };
  $('#chips').onclick = (e) => { const b = e.target.closest('[data-x]'); if (b) { tog(b.dataset.x, false); st.mudou(); } else if (e.target.closest('[data-a=limpar]')) { st.sel = []; st.mudou(); } else if (e.target.closest('[data-a=chips]')) { st.chipsAbertos = !st.chipsAbertos; atualiza(); } else if (e.target.closest('[data-a=ir-sel]')) $('#sel').scrollIntoView({ behavior: 'smooth' }); };
  sinc(); atualiza();
}
function urlEstado() {
  const st = estado, o = { t: st.sel.join(','), de: st.de, ate: st.ate, med: st.med ? '1' : '', v: st.v === 'linha' ? '' : st.v, mp: st.v === 'mapa' ? st.mp : '' };
  Object.entries(st.rec).forEach(([k, r]) => { if (st.inds.includes(k) && r) o['r_' + k] = r; });
  return `#/i/${st.inds.join(',')}?` + new URLSearchParams(Object.entries(o).filter(([k, x]) => x || k === 't')).toString();
}
async function atualiza() {
  const st = estado, tok = ++st.tok;
  history.replaceState(null, '', urlEstado());
  const muitos = st.sel.length > MAXG;   // acima de 12, cor não distingue: tudo na cor da marca
  const corDe = (c) => { const t = TMAP[c]; return t.nivel === 'BR' ? '#141414' : UFCOR[t.uf] || '#7A8590'; };
  // quando dois territórios da seleção têm a mesma cor (municípios da mesma UF), o segundo em diante ganha traço diferente
  const vistos = {}, tracoDe = {}; st.sel.forEach(c => { const k = corDe(c); tracoDe[c] = TRACOS[(vistos[k] = (vistos[k] ?? -1) + 1) % TRACOS.length]; });
  st.tracoDe = tracoDe;
  $('#inds').innerHTML = st.inds.length > 1 ? '<span class="mut">Combinado com</span>' + st.inds.slice(1).map(id => `<span class="pl"><i style="background:${corTema(IND[id].tema)}"></i>${esc(IND[id].nome)}<button data-x="${id}" aria-label="Tirar ${esc(IND[id].nome)}">×</button></span>`).join('') : '';
  const chip = (c) => `<span class="pl"><svg class="sw" width="18" height="6" aria-hidden="true"><line x1="1" x2="17" y1="3" y2="3" stroke="${corDe(c)}" stroke-width="3" stroke-linecap="round"${tracoDe[c] ? ` stroke-dasharray="${tracoDe[c]}"` : ''}/></svg>${esc(rotulo(c))}<button data-x="${c}" aria-label="Tirar ${esc(rotulo(c))}">×</button></span>`;
  const vis = muitos && !st.chipsAbertos ? st.sel.slice(0, 10) : st.sel;
  $('#chips').innerHTML = st.sel.length ? `${muitos ? `<span class="mut ctt">${st.sel.length} selecionados</span>` : ''}` + vis.map(chip).join('')
    + (muitos ? `<button class="lk" data-a="chips">${st.chipsAbertos ? 'mostrar menos' : `e mais ${st.sel.length - 10} ▾`}</button>` : '')
    + (st.sel.length > 1 ? '<button class="lk" data-a="limpar">Limpar</button>' : '') + '<button class="lk so-mob" data-a="ir-sel">Escolher territórios ↓</button>'
    : '<span class="mut">Nenhum território selecionado.</span>';
  // dados
  const temUF = st.inds.some(id => IND[id].niveis.includes('UF') && !IND[id].recortes?.length);   // o mapa só existe para séries sem recorte
  const temUFsel = st.sel.some(c => TMAP[c].nivel === 'UF');
  const podeMed = temUFsel && st.inds.some(id => IND[id].niveis.includes('BR') && !IND[id].recortes?.length);
  const lim = (id) => IND[id].recortes?.length && !IND[id].recorte_geral ? 60 : 5600;
  const D2 = await Promise.all(st.inds.map(async id => {
    const cods = st.sel.slice(0, lim(id));
    const ss = await Promise.all(cods.map(async c => ({ c, pts: await serie(id, c, st.rec[id]).catch(() => null) })));
    let mapa = null; if (temUF && IND[id].niveis.includes('UF') && !IND[id].recortes?.length) mapa = await rdat(id, 'UF').catch(() => null);
    const pir = id === 'pop_idade_sexo' ? await Promise.all(st.sel.slice(0, 4).map(async c => ({ nome: TMAP[c].nome + (TMAP[c].nivel === 'MU' ? ' · ' + TMAP[c].uf : ''), t: await get(`t/${c}.json`) }))) : [];
    let med = null;
    if (st.med && temUFsel && IND[id].niveis.includes('BR') && !IND[id].recortes?.length) { const b = await serie(id, '1').catch(() => null); if (b) med = EXT.has(IND[id].unidade) ? b.map(([p, v]) => [p, v == null ? null : v / 27]) : b; }
    let par = null; const pi = IND[IND[id].par];
    if (pi) { par = {}; await Promise.all(cods.map(async c => { const q = await serie(pi.id, c, st.rec[id]).catch(() => null); if (q) par[c] = Object.fromEntries(q); })); }
    return { id, ss, mapa, pir, med, par, cortado: st.sel.length > cods.length };
  }));
  if (tok !== st.tok) return;
  const P = [...new Set(D2.flatMap(d => [...d.ss.flatMap(s => (s.pts || []).filter(p => p[1] != null).map(p => p[0])), ...(st.v === 'mapa' && d.mapa ? d.mapa.periodos.map(String) : [])]))].sort((a, b) => pk(a) < pk(b) ? -1 : pk(a) > pk(b) ? 1 : a.length - b.length);
  if (st.de && !P.includes(st.de)) st.de = ''; if (st.ate && !P.includes(st.ate)) st.ate = '';
  const de = st.de || P[0], ate = st.ate || P[P.length - 1];
  const dentro = (p) => pk(p) >= pk(de) && pk(p) <= pkF(ate);
  if (P.length < 2 && st.v === 'linha') st.v = 'comparar';
  const views = [...(P.length > 1 ? [['linha', 'Linha']] : []), ['comparar', st.inds[0] === 'pop_idade_sexo' ? 'Pirâmide' : 'Comparar'], ['tabela', 'Tabela'], ...(temUF ? [['mapa', 'Mapa das UFs']] : [])];
  if (!temUF && st.v === 'mapa') st.v = 'linha';
  $('#tool').innerHTML = `<div class="seg">${views.map(([k, n]) => `<button data-v="${k}" class="${st.v === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${P.length > 1 && st.v !== 'mapa' ? `<label class="pd">De <select id="de">${P.map(p => `<option value="${p}"${p === de ? ' selected' : ''}>${esc(per(p))}</option>`).join('')}</select></label><label class="pd">até <select id="ate">${P.map(p => `<option value="${p}"${p === ate ? ' selected' : ''}>${esc(per(p))}</option>`).join('')}</select></label>` : ''}
    ${podeMed && st.v !== 'mapa' ? `<button class="btn sm sec2 tg${st.med ? ' on' : ''}" id="med" title="Linha de referência. Em totais, é o Brasil dividido por 27. Em taxas e valores por habitante, é o próprio valor do Brasil.">${st.med ? '✓ ' : '+ '}Média BR</button>` : ''}
    <span class="esp"></span><button class="btn sm sec2" id="add">+ Indicador</button>`;
  $('#dd-m').innerHTML = `<button id="dl"${st.sel.length ? '' : ' disabled'}><b>CSV da seleção</b><small>Territórios marcados, ${P.length ? esc(per(de)) + ' a ' + esc(per(ate)) : 'todo o período'}</small></button><button id="dla"><b>CSV completo</b><small>Todos os territórios e anos</small></button>${st.inds.length === 1 && st.v !== 'tabela' ? `<button data-exp="png" data-i="${st.inds[0]}"><b>Imagem PNG</b><small>Gráfico com título e fonte</small></button><button data-exp="svg" data-i="${st.inds[0]}"><b>Imagem SVG</b><small>Para editar no Illustrator ou Figma</small></button>` : ''}`;
  $$('#tool [data-v]').forEach(b => b.onclick = () => { st.v = b.dataset.v; atualiza(); });
  if ($('#de')) { $('#de').onchange = (e) => { st.de = e.target.value === P[0] ? '' : e.target.value; if (st.ate && pk(st.de) > pk(st.ate)) st.ate = ''; atualiza(); }; $('#ate').onchange = (e) => { st.ate = e.target.value === P[P.length - 1] ? '' : e.target.value; if (st.de && st.ate && pk(st.de) > pk(st.ate)) st.de = ''; atualiza(); }; }
  if ($('#med')) $('#med').onclick = () => { st.med = !st.med; atualiza(); };
  $('#dl').onclick = () => { $('#dd').open = false; baixarSel(D2, de, ate); };
  $('#add').onclick = () => abrirBusca((id) => { if (!st.inds.includes(id)) { st.inds.push(id); const i = IND[id]; if (i.recortes?.length) st.rec[id] = padraoRec(i); } location.hash = urlEstado(); });
  $('#dla').onclick = (e) => baixarTudo(e.currentTarget);
  // saída
  const S = new Set(st.sel);
  const blocos = D2.map(d => {
    const i = IND[d.id], un = i.unidade;
    const ok = d.ss.filter(s => s.pts && s.pts.some(p => p[1] != null && dentro(p[0])));
    const sem = d.ss.filter(s => !s.pts || !s.pts.some(p => p[1] != null)).map(s => TMAP[s.c].nome);
    const faltaNiv = [...new Set(d.ss.filter(s => !i.niveis.includes(TMAP[s.c].nivel)).map(s => TMAP[s.c].nivel))];
    const ehPir = d.id === 'pop_idade_sexo' && st.v !== 'tabela', recTxt = '';   // o recorte já aparece no seletor
    const cab = `<div class="pn-h">${st.inds.length > 1 || recTxt ? `<h3><i style="background:${corTema(i.tema)}"></i><span>${esc(st.inds.length > 1 ? i.nome : '')}${recTxt ? `<small>${esc(recTxt)}</small>` : ''}</span></h3>` : ''}${ehPir ? '' : `<span class="un">${un === 'posição' ? 'Posição no índice (1ª = melhor)' : 'Valores em ' + esc(un)}</span>`}
      ${i.recortes?.length && (d.id !== 'pop_idade_sexo' || st.v === 'tabela') ? `<select data-rec="${d.id}" aria-label="Recorte">${opcRec(i).map(([v, r]) => `<option value="${esc(v)}"${v === st.rec[d.id] ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>` : ''}</div>`;
    let corpo = '', bind = null, exp = null;
    if (st.v === 'mapa') {
      if (!d.mapa) corpo = `<p class="mut">${i.recortes?.length ? 'O mapa não está disponível para indicadores com recortes.' : 'Este indicador não existe por UF.'}</p>`;
      else {
        const ps = d.mapa.periodos.map(String), p = ps.includes(st.mp) ? st.mp : ps[ps.length - 1], j = ps.indexOf(p);
        exp = { sub: `${un} · ${per(p)} · UFs em 5 classes (quintis)`, leg: [], corpo: () => svgMapa(d.mapa, j, un, i.ordem) };
        corpo = `${ps.length > 1 ? `<div class="mp-c"><button class="btn sm sec2" data-play="${d.id}">▶ Animar</button><input type="range" min="0" max="${ps.length - 1}" value="${j}" data-mp="${d.id}" aria-label="Período"><b class="mono">${esc(per(p))}</b></div>` : `<div class="mp-c"><b class="mono">${esc(per(p))}</b></div>`}` + mapaUF(d.mapa, j, un, S, i.ordem);
      }
    } else if (d.id === 'pop_idade_sexo' && st.v !== 'tabela') {
      corpo = d.pir.length ? `<div class="pirs">${d.pir.map(x => `<div><h4>${esc(x.nome)}</h4>${piramide(x.t)}</div>`).join('')}</div>${st.sel.length > 4 ? '<p class="mut" style="font-size:13px">Pirâmides dos 4 primeiros da seleção. A tabela e o CSV trazem todos (escolha o recorte acima).</p>' : ''}` : '<p class="vazio">Selecione territórios ao lado.</p>';
    } else if (!ok.length) corpo = `<p class="vazio">${st.sel.length ? 'Sem dado para a seleção neste período.' : 'Selecione Brasil, UFs ou municípios ao lado para ver o gráfico.'}</p>`;
    else if (st.v === 'tabela') {
      const ps = P.filter(dentro), rows = ok.map(s => ({ s, m: Object.fromEntries(s.pts) }));
      corpo = `<div class="tw"><table class="tb"><thead><tr><th>Território</th><th>Código</th>${ps.map(p => `<th>${esc(per(p))}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 400).map(x => `<tr><td>${esc(TMAP[x.s.c].nome)}${TMAP[x.s.c].nivel === 'MU' ? ` <small>${TMAP[x.s.c].uf}</small>` : ''}</td><td class="mono">${x.s.c}</td>${ps.map(p => `<td>${esc(fmt(x.m[p], un))}${d.par && d.par[x.s.c] && d.par[x.s.c][p] != null ? ` <small>${esc(fmt(d.par[x.s.c][p], IND[i.par].unidade))}</small>` : ''}</td>`).join('')}</tr>`).join('')}${d.med ? (() => { const m = Object.fromEntries(d.med); return `<tr class="med"><td>${esc(medNome(i))}</td><td class="mono">–</td>${ps.map(p => `<td>${esc(fmt(m[p], un))}</td>`).join('')}</tr>`; })() : ''}</tbody></table></div>${rows.length > 400 ? `<p class="mut" style="font-size:13px">Mostrando 400 de ${rows.length}. O CSV traz todos.</p>` : ''}`;
    } else {
      const umP = P.filter(dentro).length < 2;
      if (st.v === 'comparar' || umP) {
        const it = ok.map(s => { const pts = s.pts.filter(p => p[1] != null && dentro(p[0])), u = pts[pts.length - 1], a = pts[0];
          const vr = a && u && a[0] !== u[0] ? (un === '%' ? u[1] - a[1] : un === 'posição' ? null : a[1] ? (u[1] / a[1] - 1) * 100 : null) : null;
          const pv = d.par && d.par[s.c] ? d.par[s.c][u[0]] : null;
          return { nome: rotulo(s.c), cor: corDe(s.c), v: u[1], p: u[0], var: vr, parTxt: pv == null ? null : fmt(pv, IND[i.par].unidade) + (IND[i.par].unidade === 'pontos' ? ' pontos' : '') }; });
        if (d.med) { const pts = d.med.filter(p => p[1] != null && dentro(p[0])), u = pts[pts.length - 1], a = pts[0]; if (u) it.push({ ref: true, nome: medNome(i), cor: CINZA, v: u[1], p: u[0], var: a && a[0] !== u[0] ? (un === '%' ? u[1] - a[1] : a[1] ? (u[1] / a[1] - 1) * 100 : null) : null }); }
        exp = { sub: `${un} · ${per(ate)}`, leg: [], corpo: () => svgBarras(it, un, de, ate) };
        corpo = (umP && st.v === 'linha' && P.length > 1 ? '<p class="mut" style="font-size:13px">O intervalo tem um período só. Por isso aparece a comparação.</p>' : '') + barras(it, un, de, ate);
      } else {
        const sg = ok.slice(0, 80).map(s => ({ nome: rotulo(s.c), cor: corDe(s.c), traco: tracoDe[s.c], fino: muitos, pts: s.pts.filter(p => dentro(p[0])) }));
        if (d.med) sg.push({ nome: medNome(i), cor: CINZA, tracejado: true, pts: d.med.filter(p => dentro(p[0])) });
        const g = grafLinha(sg, un);
        exp = { sub: `${un} · ${per(de)} a ${per(ate)}`, leg: sg, corpo: () => grafLinha(sg, un, { w: 1080, h: 520 }) };
        if (g) { corpo = (d.med ? `<div class="leg"><span class="tr"><i></i>${esc(medNome(i))}</span></div>` : '') + g.html + (muitos ? `<p class="mut" style="font-size:13px">Com mais de ${MAXG} territórios, as linhas ficam finas. Passe o mouse no gráfico para ver o valor de cada um.${ok.length > 80 ? ` O gráfico mostra 80 linhas. A tabela, a comparação e o CSV trazem todos os ${ok.length}.` : ''}</p>` : ''); bind = g.bind; }
      }
    }
    const avisos = [faltaNiv.length ? `Este indicador não existe por ${faltaNiv.map(n => NIVN[n].toLowerCase()).join(' nem por ')}.` : '', sem.length && !faltaNiv.length ? `Sem dado para: ${sem.slice(0, 8).join(', ')}${sem.length > 8 ? '…' : ''}.` : '', d.cortado ? 'Indicadores com recortes aceitam até 60 territórios por vez.' : ''].filter(Boolean).join(' ');
    const sv = exp && st.inds.length > 1 ? `<span class="sv"><span class="mut">Salvar</span><button class="btn sm sec2" data-exp="png" data-i="${d.id}">PNG</button><button class="btn sm sec2" data-exp="svg" data-i="${d.id}">SVG</button></span>` : '';
    if (exp) exp.titulo = i.nome + (st.rec[d.id] ? ' · ' + st.rec[d.id] : ''), exp.fonte = i.fonte, exp.arq = `astat-${d.id}-${st.v}`;
    return { exp, html: `<div class="pn" data-pn="${d.id}">${cab.replace(/<\/div>$/, sv + '</div>')}${corpo}${avisos && st.v !== 'mapa' ? `<p class="aviso2">${esc(avisos)}</p>` : ''}<p class="fonte">Fonte: ${esc(i.fonte)}.${st.inds.length > 1 && i.nota ? ' ' + esc(i.nota) : ''}</p></div>`, bind, id: d.id };
  });
  $('#out').innerHTML = blocos.map(b => b.html).join('');
  blocos.forEach(b => b.bind && b.bind($(`[data-pn="${b.id}"] .gw`)));
  $$('#out [data-exp], #dd-m [data-exp]').forEach(b => b.onclick = async () => { $('#dd').open = false; const bl = blocos.find(x => x.id === b.dataset.i); const t = b.textContent; b.disabled = true; b.textContent = '…'; try { await exportar(b.dataset.exp, bl.exp); } catch (e) { console.error(e); alert('Não foi possível gerar a imagem.'); } b.disabled = false; b.textContent = t; });
  if (st.sel.includes('1') && temUFsel && !st.avisou && st.v === 'linha' && st.inds.some(id => EXT.has(IND[id].unidade) && IND[id].niveis.includes('UF'))) {
    st.avisou = true;
    const pop = document.createElement('div'); pop.className = 'pop';
    pop.innerHTML = `<div class="pop-cx" role="dialog" aria-modal="true"><div class="k" style="color:var(--or)">Atenção às escalas</div><h3>Brasil e UFs no mesmo gráfico</h3><p>O total do Brasil é muito maior que o de qualquer UF. Por isso as linhas das UFs ficam achatadas perto do zero. Para comparar, troque o Brasil pela <b>média BR por UF</b>, que é o total do Brasil dividido por 27.</p><div class="pop-b"><button class="btn" data-p="troca">Trocar pela média BR</button><button class="btn sec2" data-p="manter">Manter o Brasil</button></div></div>`;
    document.body.appendChild(pop);
    pop.onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b && e.target !== pop) return; pop.remove(); if (b && b.dataset.p === 'troca') { st.sel = st.sel.filter(c => c !== '1'); st.med = true; st.mudou(); } };
  }
  $$('#out [data-rec]').forEach(s => s.onchange = () => { st.rec[s.dataset.rec] = s.value; atualiza(); });
  $$('#out .tl[data-uf]').forEach(b => b.onclick = () => { const c = b.dataset.uf, k = st.sel.indexOf(c); k < 0 ? st.sel.push(c) : st.sel.splice(k, 1); st.mudou(); });
  $$('#out [data-mp]').forEach(r => r.oninput = () => { const d = D2.find(x => x.id === r.dataset.mp); st.mp = String(d.mapa.periodos[+r.value]); atualiza(); });
  $$('#out [data-play]').forEach(b => b.onclick = () => {
    const d = D2.find(x => x.id === b.dataset.play), ps = d.mapa.periodos.map(String); let j = 0;
    clearInterval(st.anim); st.anim = setInterval(() => { if (estado !== st || st.v !== 'mapa') return clearInterval(st.anim); st.mp = ps[j]; atualiza(); if (++j >= ps.length) clearInterval(st.anim); }, ps.length > 60 ? 120 : 650);
  });
}
// ---------- salvar gráfico e mapa (PNG ou SVG, com a marca)
const trunc = (t, n) => (t = String(t)).length > n ? t.slice(0, n - 1) + '…' : t;
function quebra(t, n) { const L = []; let l = ''; String(t).split(' ').forEach(w => { if ((l + ' ' + w).trim().length > n) { if (l) L.push(l); l = w; } else l = (l + ' ' + w).trim(); }); if (l) L.push(l); return L; }
function svgBarras(itens, un, de, ate) {
  const asc = un === 'posição', I = itens.slice().sort((a, b) => asc ? a.v - b.v : b.v - a.v).slice(0, 40);
  const mx = Math.max(...I.map(x => Math.abs(x.v))) || 1, temPar = I.some(x => x.parTxt), temVar = temPar || I.some(x => x.var != null), W = 1080, rh = 40, bx = 400, bw = W - bx - (temVar ? 330 : 190);
  let g = '', y = 0;
  if (temVar) { g += `<text x="${W - 160}" y="14" text-anchor="end" font-family="Space Mono" font-size="13" fill="#5B6670">${esc(per(ate))}</text><text x="${W}" y="14" text-anchor="end" font-family="Space Mono" font-size="13" fill="#5B6670">${temPar ? (un === 'posição' ? 'pontuação' : 'posição') : (un === '%' ? 'dif.' : 'var.') + ' ' + esc(per(de)) + '→' + esc(per(ate))}</text>`; y = 28; }
  I.forEach((x, k) => {
    const yy = y + k * rh, wd = Math.max(3, (asc ? (mx - x.v + 1) / mx : Math.abs(x.v) / mx) * bw);
    g += `<text x="0" y="${yy + 25}" font-family="Space Mono" font-size="13" fill="#5B6670">${x.ref || asc ? '' : I.slice(0, k + 1).filter(z => !z.ref).length}</text><rect x="32" y="${yy + 14}" width="13" height="13" rx="3" fill="${x.cor}"/><text x="56" y="${yy + 26}" font-family="Schibsted Grotesk" font-weight="600" font-size="18" fill="#141414">${esc(trunc(x.nome, 34))}</text>`
      + `<rect x="${bx}" y="${yy + 11}" width="${bw}" height="20" rx="5" fill="#EEF2F3"/><rect x="${bx}" y="${yy + 11}" width="${wd}" height="20" rx="5" fill="${x.cor}"/>`
      + `<text x="${temVar ? W - 160 : W}" y="${yy + 27}" text-anchor="end" font-family="Schibsted Grotesk" font-weight="800" font-size="19" fill="#141414">${esc(fmt(x.v, un))}</text>`
      + (x.parTxt ? `<text x="${W}" y="${yy + 26}" text-anchor="end" font-family="Space Mono" font-weight="700" font-size="15" fill="#5B6670">${esc(x.parTxt)}</text>` : '') + (x.var != null && !x.parTxt ? `<text x="${W}" y="${yy + 26}" text-anchor="end" font-family="Space Mono" font-weight="700" font-size="15" fill="${x.var > 0 ? '#0B6B3A' : x.var < 0 ? '#B3261E' : '#5B6670'}">${(x.var > 0 ? '+' : '') + nf(1).format(x.var) + (un === '%' ? ' p.p.' : '%')}</text>` : '')
      + `<line x1="0" x2="${W}" y1="${yy + rh}" y2="${yy + rh}" stroke="#EEF1F2"/>`;
  });
  return { svg: g, w: W, h: y + I.length * rh + 4 };
}
function svgMapa(r, j, un, ordem) {
  const vals = r.codigos.map((c, k) => [c, r.v[j][k]]).filter(x => x[1] != null && TMAP[x[0]]), V = Object.fromEntries(vals);
  const qb = quebras(vals.map(x => x[1])), cls = (v) => { let k = qb.filter(b => v >= b).length; if (ordem === 'asc') k = 4 - k; return k; };
  const T = 86, G = 8; let g = '';
  UFS.forEach(u => { const [c, rw] = POS[u.uf], v = V[u.codigo], k = v == null ? -1 : cls(v), x = c * (T + G), y = rw * (T + G), fg = k >= 2 ? '#fff' : '#141414', tv = fmt(v, un, true);
    g += `<rect x="${x}" y="${y}" width="${T}" height="${T}" rx="24" fill="${k < 0 ? '#EEF2F3' : ESCALA[k]}"/><text x="${x + T / 2}" y="${y + 38}" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="18" fill="${fg}">${u.uf}</text><text x="${x + T / 2}" y="${y + 63}" text-anchor="middle" font-family="Schibsted Grotesk" font-weight="800" font-size="${tv.length > 9 ? 13 : tv.length > 7 ? 15 : 18}" letter-spacing="-0.5" fill="${fg}">${esc(tv)}</text>`; });
  const lim = [Math.min(...vals.map(x => x[1])), ...qb, Math.max(...vals.map(x => x[1]))], lx = 7 * (T + G) + 30;
  g += `<text x="${lx}" y="${T * 0.6}" font-family="Space Mono" font-weight="700" font-size="13" letter-spacing="2" fill="#5B6670">CLASSES (QUINTIS)</text>`;
  ESCALA.forEach((c, k) => { const kk = ordem === 'asc' ? 4 - k : k, y = T * 0.6 + 26 + k * 36; g += `<rect x="${lx}" y="${y}" width="40" height="24" rx="7" fill="${c}"/><text x="${lx + 54}" y="${y + 18}" font-family="Schibsted Grotesk" font-size="17" fill="#141414">${esc(fmt(lim[kk], un, true))} a ${esc(fmt(lim[kk + 1], un, true))}</text>`; });
  const rk = vals.slice().sort((a, b) => ordem === 'asc' ? a[1] - b[1] : b[1] - a[1]), y0 = T * 0.6 + 26 + 5 * 36 + 40;
  g += `<text x="${lx}" y="${y0}" font-family="Space Mono" font-weight="700" font-size="13" letter-spacing="2" fill="#5B6670">MAIORES</text>` + rk.slice(0, 3).map(([c, v], k) => `<text x="${lx}" y="${y0 + 28 + k * 26}" font-family="Schibsted Grotesk" font-size="17" fill="#141414">${k + 1}. ${esc(TMAP[c].nome)}: <tspan font-weight="800">${esc(fmt(v, un))}</tspan></text>`).join('');
  const y1 = y0 + 28 + 3 * 26 + 22;
  g += `<text x="${lx}" y="${y1}" font-family="Space Mono" font-weight="700" font-size="13" letter-spacing="2" fill="#5B6670">MENORES</text>` + rk.slice(-3).map(([c, v], k) => `<text x="${lx}" y="${y1 + 28 + k * 26}" font-family="Schibsted Grotesk" font-size="17" fill="#141414">${rk.length - 2 + k}. ${esc(TMAP[c].nome)}: <tspan font-weight="800">${esc(fmt(v, un))}</tspan></text>`).join('');
  return { svg: g, w: 1080, h: 9 * (T + G) - G };
}
let FONTES = null;
async function fontesCSS() {
  if (FONTES) return FONTES;
  const ld = async (f) => { const u = new Uint8Array(await (await fetch('/fonts/' + f)).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const [a, b, c] = await Promise.all(['SchibstedGrotesk.ttf', 'SpaceMono-Regular.ttf', 'SpaceMono-Bold.ttf'].map(ld));
  return FONTES = `@font-face{font-family:'Schibsted Grotesk';font-weight:100 900;src:url(data:font/ttf;base64,${a})}@font-face{font-family:'Space Mono';font-weight:400;src:url(data:font/ttf;base64,${b})}@font-face{font-family:'Space Mono';font-weight:700;src:url(data:font/ttf;base64,${c})}`;
}
async function montarSVG(o) {
  const W = 1200, P = 60, cw = W - 2 * P, corpo = o.corpo(); let y = 70, s = '';
  ['#005F73', '#1C3AA9', '#F9B21B', '#C0272D', '#0B4D35', '#F2551D'].forEach((c, k) => s += `<rect x="${k * W / 6}" y="0" width="${W / 6 + 1}" height="8" fill="${c}"/>`);
  s += `<text x="${P}" y="${y}" font-family="Space Mono" font-weight="700" font-size="14" letter-spacing="3" fill="#14245E">BASE DE DADOS ASTAT</text>`; y += 52;
  quebra(o.titulo, 46).forEach(l => { s += `<text x="${P}" y="${y}" font-family="Schibsted Grotesk" font-weight="800" font-size="42" letter-spacing="-1.3" fill="#141414">${esc(l)}</text>`; y += 48; });
  s += `<text x="${P}" y="${y - 6}" font-family="Schibsted Grotesk" font-size="20" fill="#5B6670">${esc(o.sub)}</text>`; y += 24;
  if (o.leg && o.leg.length) { let x = P; y += 14; o.leg.forEach(l => { const tw = l.nome.length * 8.6 + 46; if (x + tw > W - P) { x = P; y += 30; } s += `<line x1="${x}" x2="${x + 22}" y1="${y - 6}" y2="${y - 6}" stroke="${l.cor}" stroke-width="4"${l.tracejado ? ' stroke-dasharray="6 4"' : l.traco ? ` stroke-dasharray="${l.traco}"` : ''}/><text x="${x + 30}" y="${y}" font-family="Schibsted Grotesk" font-size="17" fill="#2a3440">${esc(l.nome)}</text>`; x += tw; }); y += 14; }
  y += 18;
  const sc = Math.min(1.111, cw / corpo.w); s += `<g transform="translate(${P + (cw - corpo.w * sc) / 2},${y}) scale(${sc})">${corpo.svg}</g>`; y += corpo.h * sc + 34;
  s += `<line x1="${P}" x2="${W - P}" y1="${y}" y2="${y}" stroke="#DDE3E6" stroke-width="1.5"/>`; y += 34;
  const fl = quebra('Fonte: ' + o.fonte + '.', 78);
  fl.forEach((l, k) => s += `<text x="${P}" y="${y + k * 21}" font-family="Schibsted Grotesk" font-size="15" fill="#5B6670">${esc(l)}</text>`);
  s += `<svg x="${W - P - 140}" y="${y - 18}" width="38" height="23" viewBox="316 348 346 204"><path d="M333.66,535.41l92.92-92.92c3.23-3.23,8.48-3.23,11.71,0l64.62,64.62c3.23,3.23,8.48,3.23,11.71,0l97.41-97.41" fill="none" stroke="#14245E" stroke-width="31" stroke-linejoin="round"/><rect x="626.43" y="366.8" width="32.49" height="32.49" fill="#14245E"/></svg>`
    + `<text x="${W - P}" y="${y}" text-anchor="end" font-family="Space Mono" font-weight="700" font-size="17" letter-spacing="3.5" fill="#14245E">ASTAT</text><text x="${W - P}" y="${y + 21}" text-anchor="end" font-family="Space Mono" font-size="12.5" fill="#5B6670">dados.astat.com.br</text>`;
  y += Math.max(fl.length * 21, 30) + 32;
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}" viewBox="0 0 ${W} ${y}"><style>${await fontesCSS()}</style><rect width="${W}" height="${y}" fill="#fff"/>${s}</svg>`, w: W, h: y };
}
async function exportar(tipo, o) {
  const m = await montarSVG(o), blob = new Blob([m.svg], { type: 'image/svg+xml' });
  if (tipo === 'svg') return salvar(blob, o.arq + '.svg');
  const url = URL.createObjectURL(blob), img = new Image();
  await new Promise((ok, err) => { img.onload = ok; img.onerror = err; img.src = url; });
  await new Promise(r => setTimeout(r, 120));
  const cv = document.createElement('canvas'); cv.width = m.w * 2; cv.height = m.h * 2;
  const cx = cv.getContext('2d'); cx.scale(2, 2); cx.drawImage(img, 0, 0); URL.revokeObjectURL(url);
  const png = await new Promise(r => cv.toBlob(r, 'image/png'));
  salvar(png, o.arq + '.png');
}
// ---------- downloads do indicador
const linhaCSV = (l) => l.map(c => c == null ? '' : /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',');
const CAB = ['indicador', 'nome_indicador', 'unidade', 'recorte', 'nivel', 'codigo', 'territorio', 'uf', 'periodo', 'valor'];
function baixarSel(D2, de, ate) {
  const st = estado, L = [CAB];
  D2.forEach(d => { const i = IND[d.id], pi = IND[i.par]; d.ss.forEach(s => (s.pts || []).forEach(([p, v]) => { if (v != null && pk(p) >= pk(de) && pk(p) <= pkF(ate)) { const t = TMAP[s.c]; L.push([d.id, i.nome, i.unidade, st.rec[d.id] || '', t.nivel, t.codigo, t.nome, t.uf, p, v]); const pv = d.par && d.par[s.c] && d.par[s.c][p]; if (pv != null && !st.inds.includes(pi.id)) L.push([pi.id, pi.nome, pi.unidade, st.rec[d.id] || '', t.nivel, t.codigo, t.nome, t.uf, p, pv]); } })); });
  csv(`astat-${st.inds.join('-')}-${de}-${ate}.csv`, L);
}
async function baixarTudo(b) {
  const st = estado, L = [CAB], txt = b.textContent; b.disabled = true; b.textContent = 'Preparando…';
  try {
    for (const id of st.inds) {
      const i = IND[id];
      if (i.recortes?.length) { location.hash = `#/baixar?temas=${i.tema}`; return; }
      if (i.niveis.includes('BR')) (await serie(id, '1') || []).forEach(([p, v]) => v != null && L.push([id, i.nome, i.unidade, '', 'BR', '1', 'Brasil', '', p, v]));
      for (const n of ['UF', 'MU'].filter(n => i.niveis.includes(n))) {
        const r = await rdat(id, n);
        r.codigos.forEach((c, k) => { const t = TMAP[c]; if (t) r.periodos.forEach((p, j) => { const v = r.v[j][k]; if (v != null) L.push([id, i.nome, i.unidade, '', n, c, t.nome, t.uf, p, v]); }); });
      }
    }
    csv(`astat-${st.inds.join('-')}-completo.csv`, L);
  } finally { b.disabled = false; b.textContent = txt; }
}
// ---------- baixar vários temas
function baixarPg() {
  const q = Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] || ''));
  const ativos = Object.keys(TEMAS).filter(k => CAT.indicadores.some(i => i.tema === k)), pre = new Set((q.temas || '').split(',').filter(Boolean));
  const st = { temas: new Set(pre.size ? [...pre].filter(k => ativos.includes(k)) : []), niv: new Set(['BR', 'UF']), ufs: new Set() };
  app.innerHTML = `<section class="wrap sec"><div class="crumb"><a href="#/">Indicadores</a> / Baixar vários temas</div><h1 class="h-t">Baixar vários temas</h1>
    <p class="mut" style="font-size:17px;max-width:720px">Escolha um ou mais temas e as agregações. Você recebe um arquivo .zip com um CSV por tema, com a série histórica completa. O .zip também traz o dicionário dos indicadores e um LEIA-ME com a forma de citar.</p>
    <div class="bx"><div>
      <h3>1. Temas</h3><div class="opc" id="o-t" style="margin-top:12px">${Object.entries(TEMAS).map(([k, t]) => { const on = ativos.includes(k), n = CAT.indicadores.filter(i => i.tema === k).length;
        return `<label class="${on ? '' : 'off'}"><input type="checkbox" value="${k}" ${on ? '' : 'disabled'} ${st.temas.has(k) ? 'checked' : ''}><span>${esc(t.nome)}<small>${on ? n + ' indicadores' : t.breve ? 'em breve · ' + esc(t.breve) : 'em preparação'}</small></span></label>`; }).join('')}</div>
      <h3 style="margin-top:30px">2. Agregações</h3><div class="opc" id="o-n" style="margin-top:12px">
        <label><input type="checkbox" value="BR" checked><span>Brasil<small>total do país</small></span></label>
        <label><input type="checkbox" value="UF" checked><span>UF<small>as 27 unidades da Federação</small></span></label>
        <label><input type="checkbox" value="MU"><span>Município<small>escolha as UFs abaixo, ou todas</small></span></label></div>
      <div id="o-u" hidden style="margin-top:14px"><div class="mut" style="font-size:14px">Municípios de quais UFs? (nenhuma marcada = todas)</div><div class="ufs">${UFS.slice().sort((a, b) => a.uf.localeCompare(b.uf)).map(u => `<button type="button" data-u="${u.uf}">${u.uf}</button>`).join('')}</div></div>
    </div>
    <aside class="resumo"><div class="k" style="color:var(--yl)">Seu arquivo</div><h3 style="margin:10px 0 6px">Resumo</h3><ul id="res"></ul><button id="go" class="btn yl" style="width:100%;justify-content:center;margin-top:6px">Baixar .zip</button><p id="st" style="font-size:13px;color:#C9D0EE;margin:12px 0 0">Licença CC BY 4.0: cite "Astat, Base de dados Astat".</p></aside></div></section>`;
  const atual = () => {
    const ufs = st.ufs.size ? [...st.ufs].join(', ') : 'todas as UFs';
    $('#res').innerHTML = `<li>${st.temas.size ? [...st.temas].map(k => TEMAS[k].nome).join(', ') : '<i>nenhum tema escolhido</i>'}</li><li>${[...st.niv].map(n => n === 'MU' ? 'Municípios (' + ufs + ')' : NIVN[n]).join(' · ') || '<i>nenhuma agregação</i>'}</li><li>CSV separado por vírgula, ponto decimal</li>`;
    $('#go').disabled = !st.temas.size || !st.niv.size; $('#o-u').hidden = !st.niv.has('MU');
  };
  $('#o-t').onchange = (e) => { e.target.checked ? st.temas.add(e.target.value) : st.temas.delete(e.target.value); atual(); };
  $('#o-n').onchange = (e) => { e.target.checked ? st.niv.add(e.target.value) : st.niv.delete(e.target.value); atual(); };
  $$('.ufs button').forEach(b => b.onclick = () => { const u = b.dataset.u; st.ufs.has(u) ? st.ufs.delete(u) : st.ufs.add(u); b.classList.toggle('on'); atual(); });
  $('#go').onclick = async () => {
    const go = $('#go'), sm = $('#st'); go.disabled = true;
    try {
      sm.textContent = 'Preparando…';
      if (!window.JSZip) await new Promise((ok, err) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'; s.onload = ok; s.onerror = err; document.head.appendChild(s); });
      const z = new JSZip(), ufs = st.ufs.size ? [...st.ufs] : UFS.map(u => u.uf);
      for (const k of st.temas) {
        const arqs = [...(st.niv.has('BR') ? ['BR'] : []), ...(st.niv.has('UF') ? ['UF'] : []), ...(st.niv.has('MU') ? ufs.map(u => 'MU-' + u) : [])];
        let saida = '', n = 0;
        for (const a of arqs) {
          sm.textContent = `Baixando ${TEMAS[k].nome} · ${a}…`;
          const r = await fetch(`${D}csv/${k}/${a}.csv`); if (!r.ok) continue;
          const txt = await r.text(); saida += n++ ? txt.slice(txt.indexOf('\n') + 1) : txt;
        }
        if (saida) z.file(`${k}.csv`, saida);
      }
      const dic = [['indicador', 'nome', 'tema', 'unidade', 'periodicidade', 'tipo', 'fonte', 'nota']].concat(CAT.indicadores.filter(i => st.temas.has(i.tema)).map(i => [i.id, i.nome, TEMAS[i.tema].nome, i.unidade, periodic(i), i.tipo === 'astat' ? 'conta Astat' : 'oficial', i.fonte, i.nota || '']));
      z.file('dicionario.csv', dic.map(linhaCSV).join('\n'));
      z.file('LEIA-ME.txt', `Base de dados Astat · dados.astat.com.br\nGerado em ${new Date().toLocaleDateString('pt-BR')} · dados atualizados em ${CAT.atualizado}\n\nColunas: indicador, nivel (BR, UF, MU), codigo (IBGE), nome, uf, periodo (ano ou AAAAMM), recorte (por exemplo, sexo e idade), valor.\nO significado e a unidade de cada indicador estão em dicionario.csv.\n\nLicença CC BY 4.0. Como citar: Astat. Base de dados Astat. Brasília: Astat, ${new Date().getFullYear()}. Disponível em: dados.astat.com.br.\n`);
      sm.textContent = 'Compactando…';
      const b = await z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      salvar(b, `astat-dados-${[...st.temas].join('-')}.zip`); sm.textContent = 'Pronto. Licença CC BY 4.0: cite "Astat, Base de dados Astat".';
    } catch (e) { console.error(e); sm.textContent = 'Não foi possível montar o arquivo. Tente de novo.'; }
    go.disabled = false;
  };
  atual();
}
function metodoPg() {
  app.innerHTML = `<section class="wrap sec met"><div class="crumb"><a href="#/">Indicadores</a> / Método</div><h1 class="h-t">Método</h1>
  <h3>De onde vêm os dados</h3><p>A Astat baixa as séries oficiais direto de duas fontes: o IBGE, pelo SIDRA, que é o banco de tabelas do instituto, e o Tesouro Nacional, pelo Siconfi. Cada indicador informa a tabela e a variável de origem. A Astat não altera nenhum valor oficial.</p>
  <h3>Contas da Astat</h3><p>Algumas séries são contas que a Astat faz com dados oficiais, como o PIB por habitante e os estabelecimentos por mil habitantes. Elas aparecem com o selo <span class="tag as">Astat</span>, e a conta está descrita na fonte. O IBGE não publica estimativa de população no ano do Censo. Em 2022, a conta usa a população do Censo.</p>
  <h3>Atualização e conferência</h3><p>Uma rotina automática baixa os dados do IBGE nos dias 3 e 18 de cada mês. As contas públicas são baixadas uma vez por ano, entre maio e julho, depois que prefeituras e estados entregam as contas ao Tesouro. Antes de publicar, a rotina confere duas somas nas séries que somam. A soma dos municípios precisa bater com a UF. A soma das UFs precisa bater com o Brasil. Quando a diferença é esperada, como nos nascimentos, a nota do indicador explica o motivo.</p>
  <h3>Cores</h3><p>Cada UF tem uma cor fixa em todos os indicadores, e as UFs da mesma região ficam na mesma família de cor: verdes no Norte, laranjas e amarelos no Nordeste, azuis no Sudeste, petróleo no Sul e vermelhos no Centro-Oeste. O Brasil aparece em preto. Os municípios usam a cor da sua UF. Quando dois municípios da mesma UF estão no mesmo gráfico, o segundo ganha uma linha tracejada.</p>
  <h3>Mapa das UFs</h3><p>O mapa usa um quadrado do mesmo tamanho para cada UF, na posição aproximada do território. Assim o Amazonas não ocupa mais espaço que o Distrito Federal. As cores dividem as UFs em cinco classes, os quintis. Cada classe tem cerca de 1/5 das UFs no período escolhido.</p>
  <h3>Códigos e agregações</h3><p>Os territórios usam os códigos do IBGE: 1 para o Brasil, 2 dígitos para as UFs e 7 dígitos para os municípios.</p>
  <h3>Licença e citação</h3><p>Os dados estão sob a licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br">CC BY 4.0</a>: você pode usar, inclusive comercialmente, desde que cite a fonte. Como citar: <b>Astat. Base de dados Astat. Brasília: Astat, ${new Date().getFullYear()}. Disponível em: dados.astat.com.br.</b> Cite também a fonte original de cada série.</p>
  <h3>Encontrou um erro?</h3><p>Escreva para <a href="mailto:contato@astat.com.br">contato@astat.com.br</a>.</p></section>`;
}
// ---------- utilidades
function salvar(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function csv(nome, linhas) { salvar(new Blob(['﻿' + linhas.map(linhaCSV).join('\n')], { type: 'text/csv' }), nome); }
async function copiar(b) { try { await navigator.clipboard.writeText(location.href); const t = b.textContent; b.textContent = 'Link copiado ✓'; setTimeout(() => b.textContent = t, 1800); } catch (e) { prompt('Copie o link:', location.href); } }
// ---------- busca de indicadores (também usada para adicionar indicador)
let sel = 0, res = [], aoEscolher = null;
function abrirBusca(cb) { aoEscolher = typeof cb === 'function' ? cb : null; $('#busca').hidden = false; $('#busca-q').placeholder = aoEscolher ? 'Qual indicador adicionar?' : 'Buscar indicador pelo nome, fonte ou tabela'; const i = $('#busca-q'); i.value = ''; buscar(''); setTimeout(() => i.focus(), 20); }
function fecharBusca() { const b = $('#busca'); if (b) b.hidden = true; }
function buscar(q) {
  const f = norm(q.trim()), ja = aoEscolher && estado ? estado.inds : [];
  res = CAT.indicadores.filter(i => !ja.includes(i.id) && (!f || norm(i.nome + ' ' + TEMAS[i.tema].nome + ' ' + i.fonte + ' ' + i.id).includes(f))).slice(0, f ? 12 : 40);
  sel = 0; desenhaBusca();
}
function desenhaBusca() {
  $('#busca-r').innerHTML = res.length ? res.map((i, j) => `<li class="${j === sel ? 'on' : ''}"><a href="#/i/${i.id}" data-id="${i.id}"><span class="ic" style="background:${TEMAS[i.tema].cor}">${i.tipo === 'astat' ? 'A' : 'i'}</span><span><span class="t">${esc(i.nome)}</span><br><span class="s">${esc(TEMAS[i.tema].nome)} · ${esc(disp(i))} · ${niveisOrd(i).map(n => NIVN[n]).join(', ')}</span></span></a></li>`).join('')
    : '<li class="vazio">Nenhum indicador com esse nome.</li>';
  $$('#busca-r a').forEach(a => a.onclick = (e) => escolher(e, a.dataset.id));
}
function escolher(e, id) { if (aoEscolher) { e && e.preventDefault(); const cb = aoEscolher; fecharBusca(); cb(id); } else fecharBusca(); }
document.addEventListener('keydown', (e) => {
  const aberto = !$('#busca').hidden;
  if (e.key === '/' && !aberto && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); abrirBusca(); }
  else if (aberto && e.key === 'Escape') fecharBusca();
  else if (aberto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + res.length) % res.length; desenhaBusca(); }
  else if (aberto && e.key === 'Enter' && res[sel]) { e.preventDefault(); const id = res[sel].id; if (aoEscolher) escolher(null, id); else { fecharBusca(); location.hash = '#/i/' + id; } }
});
$('#busca-q').addEventListener('input', (e) => buscar(e.target.value));
$('#busca').addEventListener('click', (e) => { if (e.target.id === 'busca') fecharBusca(); });
window.Astat = { abrirBusca: () => abrirBusca(), fecharBusca };
iniciar().catch(e => { app.innerHTML = `<div class="wrap sec"><h2>Não foi possível carregar a base.</h2><p class="mut">${esc(e.message)}</p></div>`; });
})();
