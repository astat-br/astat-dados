/* Base de dados Astat · aplicação (sem dependências; JSZip só é carregado ao baixar vários temas) */
(() => {
'use strict';
const D = 'dados/';
const TEMAS = {
  populacao: { nome: 'População', cor: '#1C3AA9', desc: 'Estimativas anuais, Censo 2022 por idade e sexo, domicílios e nascimentos.' },
  economia: { nome: 'Economia e PIB', cor: '#0B4D35', desc: 'PIB, PIB por habitante e o peso de cada setor na economia local.' },
  empresas: { nome: 'Empresas e trabalho', cor: '#F2551D', desc: 'Estabelecimentos, pessoal ocupado e salário médio, município a município.' },
  comercio: { nome: 'Comércio e serviços', cor: '#F9B21B', claro: true, desc: 'Vendas do varejo e receita dos serviços, mês a mês, por estado.' },
  contas_publicas: { nome: 'Contas públicas', cor: '#005F73', desc: 'Receita, despesa, pessoal e dependência de transferências das prefeituras.' },
  estudos: { nome: 'Estudos Astat', cor: '#6E1A24', desc: 'Índices e indicadores de autoria da Astat, com método aberto.' },
  educacao: { nome: 'Educação', cor: '#C0272D', breve: 'janeiro de 2027', desc: 'IDEB por rede de ensino.' },
  assistencia: { nome: 'Assistência social', cor: '#A9D3F0', breve: 'janeiro de 2027', desc: 'Famílias no Bolsa Família e valor repassado.' },
};
const EM_BREVE = { empresas: 'Empresas abertas e fechadas (Receita Federal) chega em janeiro de 2027.' };
const NIV = { BR: 'Brasil', UF: 'Unidade da Federação', MU: 'Município' };
const EXT = new Set(['pessoas', 'unidades', 'domicílios', 'nascimentos', 'R$ mil', 'km²']);   // grandezas que somam (sem comparação direta)
const KPIS = ['pop', 'pib_pc', 'estab_mil', 'salario_medio_sm'];
let CAT, IND = {}, TER = [], TMAP = {}, UFS = [];
const $ = (s, e = document) => e.querySelector(s);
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
  return pre + nf(0).format(v);
}
function fmt(v, un, curto) {
  if (v == null || isNaN(v)) return '–';
  switch (un) {
    case 'R$ mil': return abrev(v * 1000, 'R$ ');
    case 'R$': return 'R$ ' + nf(v >= 1000 ? 0 : 2).format(v);
    case '%': return nf(1).format(v) + '%';
    case 'índice': case 'hab./km²': case 'por mil hab.': return nf(1).format(v);
    case 'salários mínimos': case 'moradores por domicílio': return nf(2).format(v);
    case 'pessoas': case 'unidades': case 'domicílios': case 'nascimentos': return curto ? abrev(v) : nf(0).format(v);
    case 'km²': return nf(0).format(v);
    case 'posição': return nf(0).format(v) + 'º';
    case 'índice 0 a 1': return nf(2).format(v);
    default: return nf(Math.abs(v) < 10 ? 2 : 0).format(v);
  }
}
const UNL = { 'posição': 'posição (1 = melhor)', 'índice 0 a 1': 'de 0 a 1',  'R$ mil': 'reais', 'R$': 'reais', '%': 'percentual', 'índice': 'índice', 'salários mínimos': 'salários mínimos', 'por mil hab.': 'por mil habitantes', 'hab./km²': 'hab. por km²' };
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const per = (p) => (String(p).length === 6 ? MES[+String(p).slice(4) - 1] + '/' + String(p).slice(0, 4) : String(p));
// ---------- gráficos (SVG próprio)
function linhas(series, un, { w = 760, h = 280 } = {}) {
  const P = [...new Set(series.flatMap(s => s.pts.map(p => p[0])))].sort();
  if (P.length < 2) return '';
  const vals = series.flatMap(s => s.pts.map(p => p[1])).filter(v => v != null);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo > 0 && lo / hi < 0.6) lo = 0;
  const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.1 || 1; lo -= lo === 0 ? 0 : pad; hi += pad;
  const L = 66, R = 96, T = 16, B = 34, X = (i) => L + (w - L - R) * i / (P.length - 1), Y = (v) => T + (h - T - B) * (1 - (v - lo) / (hi - lo));
  let g = '';
  for (let k = 0; k <= 4; k++) {
    const v = lo + (hi - lo) * k / 4, y = Y(v);
    g += `<line x1="${L}" x2="${w - R}" y1="${y}" y2="${y}" stroke="#DDE3E6" stroke-width="1"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#5B6670">${esc(fmt(v, un, true))}</text>`;
  }
  const ix = [0, Math.floor((P.length - 1) / 2), P.length - 1].filter((v, i, a) => a.indexOf(v) === i);
  ix.forEach(i => g += `<text x="${X(i)}" y="${h - 10}" text-anchor="${i === 0 ? 'start' : i === P.length - 1 ? 'end' : 'middle'}" font-size="11" fill="#5B6670">${esc(per(P[i]))}</text>`);
  const pos = Object.fromEntries(P.map((p, i) => [p, i]));
  series.forEach(s => {
    const pts = s.pts.filter(p => p[1] != null);
    if (!pts.length) return;
    const d = pts.map((p, j) => (j ? 'L' : 'M') + X(pos[p[0]]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
    const u = pts[pts.length - 1];
    g += `<path d="${d}" fill="none" stroke="${s.cor}" stroke-width="${s.forte ? 3.2 : 2}" stroke-linejoin="round" stroke-linecap="round"${s.forte ? '' : ' opacity=".85"'}/>`;
    g += `<circle cx="${X(pos[u[0]])}" cy="${Y(u[1])}" r="4.5" fill="${s.cor}"/><text x="${X(pos[u[0]]) + 8}" y="${Y(u[1]) + 4}" font-size="11.5" font-weight="700" fill="${s.cor}">${esc(fmt(u[1], un, true))}</text>`;
  });
  return `<svg class="graf" viewBox="0 0 ${w} ${h}" role="img">${g}</svg>`;
}
function spark(pts, cor) {
  pts = pts.filter(p => p[1] != null);
  if (pts.length < 2) return '<span class="sp"></span>';
  const v = pts.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), w = 140, h = 34;
  const d = v.map((x, i) => (i ? 'L' : 'M') + (2 + (w - 4) * i / (v.length - 1)).toFixed(1) + ' ' + (h - 3 - (h - 6) * (hi === lo ? .5 : (x - lo) / (hi - lo))).toFixed(1)).join(' ');
  return `<svg class="sp" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round"/></svg>`;
}
// ---------- dados
async function iniciar() {
  [CAT, TER] = await Promise.all([get('catalogo.json'), get('territorios.json')]);
  CAT.indicadores.forEach(i => IND[i.id] = i);
  TER.forEach(t => TMAP[t.codigo] = t);
  UFS = TER.filter(t => t.nivel === 'UF').sort((a, b) => a.uf.localeCompare(b.uf));
  window.addEventListener('hashchange', rota); rota();
}
const ser = (t, k) => { const s = t && t.s[k]; return s ? s[0].map((p, i) => [p, s[1][i]]) : []; };
const ult = (pts) => { for (let i = pts.length - 1; i >= 0; i--) if (pts[i][1] != null) return pts[i]; return null; };
const valEm = (pts, p) => { const x = pts.find(q => q[0] === p); return x ? x[1] : null; };
function navOn() { }
function rota() {
  const h = location.hash.replace(/^#\/?/, ''); const [cam, qs] = h.split('?'); const parts = cam.split('/');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  window.scrollTo(0, 0); navOn(parts[0]);
  const r = ({ '': () => lugarPg('1', q), temas: () => lugarPg('1', q), tema: () => lugarPg('1', { ...q, tema: parts[1] }), i: () => indPg(parts[1], q), t: () => lugarPg(parts[1], q), baixar: baixarPg, metodo: metodoPg })[parts[0]] || (() => lugarPg('1', q));
  Promise.resolve(r()).catch(e => { console.error(e); app.innerHTML = `<div class="wrap sec"><h2>Não encontramos esta página.</h2><p class="mut">${esc(e.message)}</p><a class="btn" href="#/">Voltar</a></div>`; });
}
// ---------- páginas
const temasComDados = () => Object.keys(TEMAS).filter(k => CAT.indicadores.some(i => i.tema === k));
const ATALHOS = ['35', '3550308', '5300108', '3304557', '2304400', '3106200', '4106902', '2927408', '1302603'];
function contar(el) {   // números sobem até o valor final
  const alvo = +el.dataset.v, un = el.dataset.u; if (isNaN(alvo)) return;
  const t0 = performance.now(), dur = 650;
  const passo = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(alvo * e, un); if (k < 1) requestAnimationFrame(passo); else el.textContent = fmt(alvo, un); };
  requestAnimationFrame(passo);
}
async function lugarPg(cod, q) {
  const t0 = TMAP[cod]; if (!t0) throw new Error('Lugar não encontrado');
  const vs = q.vs && TMAP[q.vs] && q.vs !== cod ? q.vs : null;
  if (!app.querySelector('.lugar')) app.innerHTML = `<div class="wrap esq"><i class="e1"></i><i class="e2"></i><div class="kpis">${'<i class="e3"></i>'.repeat(4)}</div><div class="cards">${'<i class="e4"></i>'.repeat(6)}</div></div>`;
  const [t, uf, br, b] = await Promise.all([get(`t/${cod}.json`), t0.nivel === 'MU' ? get(`t/${t0.uf_codigo}.json`) : null, cod === '1' ? null : get('t/1.json'), vs ? get(`t/${vs}.json`) : null]);
  const ufT = t0.nivel === 'MU' ? TMAP[t0.uf_codigo] : null;
  const refs = [vs ? { nome: TMAP[vs].nome + (TMAP[vs].nivel === 'MU' ? ' · ' + TMAP[vs].uf : ''), d: b, cor: '#F2551D', vs: true } : null, uf ? { nome: uf.nome, d: uf, cor: '#14245E' } : null, br ? { nome: 'Brasil', d: br, cor: '#8A949C' } : null].filter(Boolean);
  const temas = temasComDados().filter(k => CAT.indicadores.some(i => i.tema === k && t.s[i.id]));
  const filtro = temasComDados().includes(q.tema) ? q.tema : 'todos';
  const inicio = cod === '1' && !vs;
  const comparar = (i, u) => {
    if (vs) { const v = valEm(ser(b, i.id), u[0]); return v != null ? `<span class="cmp vs"><i></i>${esc(TMAP[vs].nome)}: <b>${esc(fmt(v, i.unidade))}</b></span>` : `<span class="cmp vs"><i></i>${esc(TMAP[vs].nome)}: sem dado</span>`; }
    if (EXT.has(i.unidade)) { const ufv = uf && valEm(ser(uf, i.id), u[0]); return ufv ? `<span class="cmp"><b>${nf(1).format(u[1] / ufv * 100)}%</b> do total da UF</span>` : ''; }
    if (i.unidade === 'posição') return '';
    return refs.filter(r => !r.vs).map(r => { const v = valEm(ser(r.d, i.id), u[0]); if (v == null) return '';
      const d = v ? (u[1] / v - 1) * 100 : 0, pp = i.unidade === '%' ? u[1] - v : null;
      const dif = pp != null ? (Math.abs(pp) < 0.05 ? 'igual' : `${nf(1).format(Math.abs(pp))} p.p. ${pp > 0 ? 'acima' : 'abaixo'}`) : (Math.abs(d) < 0.5 ? 'igual' : `${nf(0).format(Math.abs(d))}% ${d > 0 ? 'acima' : 'abaixo'}`);
      const cl = dif === 'igual' ? '' : (pp ?? d) > 0 ? 'up' : 'dn';
      return `<span class="cmp"><em class="${cl}">${dif === 'igual' ? '=' : cl === 'up' ? '▲' : '▼'} ${dif}</em> ${r.nome === 'Brasil' ? (dif === 'igual' ? 'ao Brasil' : 'do Brasil') : (dif === 'igual' ? 'à UF' : 'da UF')} (${esc(fmt(v, i.unidade))})</span>`; }).join('');
  };
  const kp = KPIS.filter(k => IND[k] && t.s[k]).map(k => {
    const i = IND[k], u = ult(ser(t, k)); if (!u) return '';
    return `<button class="kpi" style="--tc:${TEMAS[i.tema].cor}" onclick="Astat.abrir('${k}')"><span class="l">${esc(i.nome)}</span><span class="v" data-v="${u[1]}" data-u="${esc(i.unidade)}">${esc(fmt(u[1], i.unidade))}</span><span class="u">${esc(UNL[i.unidade] ?? i.unidade)} · ${esc(per(u[0]))}</span><span class="cmps">${comparar(i, u)}</span></button>`;
  }).join('');
  const cards = temas.map(k => {
    const ii = CAT.indicadores.filter(i => i.tema === k && t.s[i.id]);
    const tc = TEMAS[k].cor;
    return `<div class="grupo" data-t="${k}"><div class="g-h"><span class="dot" style="background:${tc}"></span><h3>${esc(TEMAS[k].nome)}</h3></div><div class="cards">` + ii.map(i => {
      const pts = ser(t, i.id), u = ult(pts); if (!u) return '';
      return `<div class="card" data-i="${i.id}" style="--tc:${tc}" tabindex="0" role="button" aria-expanded="false"><div class="c-top"><span class="c-n">${esc(i.nome)}</span>${i.tipo === 'astat' ? '<span class="tag as">Astat</span>' : ''}</div>
        <div class="c-v">${esc(fmt(u[1], i.unidade))}</div><div class="c-u">${esc(UNL[i.unidade] ?? i.unidade)} · ${esc(per(u[0]))}</div>${spark(pts.slice(-30), tc === '#F9B21B' ? '#D99A00' : tc)}<div class="c-c">${comparar(i, u)}</div><div class="c-x"></div></div>`;
    }).join('') + (k === 'populacao' ? `<div class="card larga">${piramide(t)}</div>` : '') + '</div></div>';
  }).join('');
  const soUF = t0.nivel === 'MU' ? temasComDados().filter(k => !temas.includes(k) && CAT.indicadores.some(i => i.tema === k && i.niveis.includes('UF'))) : [];
  const avisoUF = soUF.map(k => `<div class="grupo" data-t="${k}"><div class="g-h"><span class="dot" style="background:${TEMAS[k].cor}"></span><h3>${esc(TEMAS[k].nome)}</h3></div><a class="aviso" href="#/t/${t0.uf_codigo}?tema=${k}">Estes dados só existem por UF. Ver ${esc(TEMAS[k].nome.toLowerCase())} de ${esc(ufT?.nome || t0.uf)} →</a></div>`).join('');
  const sub = t0.nivel === 'MU' ? `Município de ${esc(ufT?.nome || t0.uf)}` : t0.nivel === 'UF' ? 'UF' : `${CAT.indicadores.length} indicadores · 27 UFs · 5.570 municípios`;
  app.innerHTML = `<div class="lugar">
    ${inicio ? `<section class="hero"><div class="wrap"><div class="k">Base de dados Astat</div><h1>Os números do Brasil, de cada estado e de cada município.</h1>
      <div class="hero-busca" onclick="Astat.abrirBusca()"><svg width="22" height="22" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="#14245E" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="#14245E" stroke-width="2.4" stroke-linecap="round"/></svg><span>Digite sua cidade ou seu estado</span><button class="btn yl" type="button">Buscar</button></div>
      <div class="atalhos">${(() => { let u = null; try { u = localStorage.getItem('astat-ultimo'); } catch (e) { } return u && TMAP[u] ? `<a class="ult" href="#/t/${u}">↩ Voltar para ${esc(TMAP[u].nome)}</a>` : ''; })()}${ATALHOS.map(c => TMAP[c] ? `<a href="#/t/${c}">${esc(TMAP[c].nome)}${TMAP[c].nivel === 'MU' ? ' · ' + TMAP[c].uf : ' · UF'}</a>` : '').join('')}</div></div></section>` : ''}
    <section class="wrap lh">
      <div class="trilha"><a href="#/" class="${cod === '1' ? 'on' : ''}">Brasil</a>${ufT ? `<span>›</span><a href="#/t/${ufT.codigo}">${esc(ufT.nome)}</a>` : t0.nivel === 'UF' ? `<span>›</span><a class="on">${esc(t0.nome)}</a>` : ''}${t0.nivel === 'MU' ? `<span>›</span><a class="on">${esc(t0.nome)}</a>` : ''}</div>
      <div class="lh-l"><div><h1 class="nome">${esc(t0.nome)}${vs ? ` <span class="x">×</span> <span class="vsn">${esc(TMAP[vs].nome)}</span>` : ''}</h1><div class="sub">${sub}</div></div>
        <div class="acoes">${vs ? `<a class="btn sec2" href="#/t/${cod}">Parar de comparar ✕</a>` : `<button class="btn sec2" onclick="Astat.abrirBusca('${cod}')">Comparar com…</button>`}<button class="btn sec2" onclick="Astat.copiar(this)">Copiar link</button><button class="btn sec2" onclick="Astat.baixarTer('${cod}')">CSV</button></div></div>
      <div class="kpis">${kp}</div>
    </section>
    <div class="chips-w"><div class="wrap chips"><button data-f="todos" class="${filtro === 'todos' ? 'on' : ''}">Todos os temas</button>${[...temas, ...soUF].map(k => `<button data-f="${k}" style="--tc:${TEMAS[k].cor}" class="${filtro === k ? 'on' : ''}">${esc(TEMAS[k].nome)}${soUF.includes(k) ? ' · UF' : ''}</button>`).join('')}${Object.entries(TEMAS).filter(([k, x]) => x.breve).map(([k, x]) => `<span class="breve" title="Em breve: ${esc(x.breve)}">${esc(x.nome)} · em breve</span>`).join('')}</div></div>
    <section class="wrap grupos">${cards}${avisoUF}</section></div>`;
  app.querySelectorAll('.kpi .v').forEach(contar);
  if (cod !== '1') try { localStorage.setItem('astat-ultimo', cod); } catch (e) { }
  const filtra = (f) => {
    app.querySelectorAll('.chips button').forEach(x => x.classList.toggle('on', x.dataset.f === f));
    app.querySelectorAll('.grupo').forEach(g => g.hidden = f !== 'todos' && g.dataset.t !== f);
    history.replaceState(null, '', `#/${cod === '1' ? '' : 't/' + cod}?` + new URLSearchParams(Object.entries({ tema: f === 'todos' ? '' : f, vs: vs || '' }).filter(([, x]) => x)).toString());
  };
  app.querySelectorAll('.chips button').forEach(x => x.onclick = () => filtra(x.dataset.f));
  filtra(filtro);
  const abrir = async (id) => {
    let c = app.querySelector(`.card[data-i="${id}"]`);
    if (!c) { filtra('todos'); c = app.querySelector(`.card[data-i="${id}"]`); }
    if (!c) return;
    const ja = c.classList.contains('aberto');
    app.querySelectorAll('.card.aberto').forEach(x => { x.classList.remove('aberto'); x.setAttribute('aria-expanded', 'false'); x.querySelector('.c-x').innerHTML = ''; });
    if (ja) return;
    c.classList.add('aberto'); c.setAttribute('aria-expanded', 'true');
    const i = IND[id], tc = TEMAS[i.tema].cor === '#F9B21B' ? '#D99A00' : TEMAS[i.tema].cor;
    const s = [{ nome: t0.nome, cor: tc, forte: true, pts: ser(t, id) }];
    refs.forEach(r => { if (r.vs || !EXT.has(i.unidade)) s.push({ nome: r.nome, cor: r.cor, pts: ser(r.d, id) }); });
    const g = linhas(s.filter(x => x.pts.length), i.unidade);
    const nivR = t0.nivel === 'BR' ? null : t0.nivel;
    c.querySelector('.c-x').innerHTML = `<div class="leg">${s.filter(x => x.pts.length).map(x => `<span><i style="background:${x.cor}"></i>${esc(x.nome)}</span>`).join('')}</div>${g || '<p class="mut">Só há um período nesta série.</p>'}
      <div class="c-pe"><span class="pos"></span><span class="nota">Fonte: ${esc(i.fonte)}.${i.nota ? ' ' + esc(i.nota) : ''}</span>
      <a class="btn sec2" href="#/i/${id}?n=${nivR || (i.niveis.includes('UF') ? 'UF' : 'MU')}${t0.nivel === 'MU' ? '&uf=' + t0.uf : ''}" onclick="event.stopPropagation()">Ranking completo →</a></div>`;
    c.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (nivR && i.niveis.includes(nivR)) {
      try {
        const r = await get(`r/${id}_${nivR}.json`), u = ult(ser(t, id)), j = r.periodos.indexOf(u[0]); if (j < 0) return;
        const asc = i.ordem === 'asc', vals = r.codigos.map((x, k) => [x, r.v[j][k]]).filter(x => x[1] != null);
        const pos = (arr) => 1 + arr.filter(x => asc ? x[1] < u[1] : x[1] > u[1]).length;
        let txt = nivR === 'UF' ? `<b>${pos(vals)}º</b> entre ${vals.length} UFs` : `<b>${pos(vals).toLocaleString('pt-BR')}º</b> entre ${vals.length.toLocaleString('pt-BR')} municípios do Brasil`;
        if (nivR === 'MU') { const no = vals.filter(x => TMAP[x[0]]?.uf === t0.uf); txt += ` · <b>${pos(no)}º</b> entre ${no.length} de ${esc(t0.uf)}`; }
        const el = c.querySelector('.pos'); if (el) el.innerHTML = txt + ` (${esc(per(u[0]))})`;
      } catch (e) { }
    }
  };
  Astat.abrir = abrir;
  app.querySelectorAll('.card[data-i]').forEach(c => { c.onclick = (e) => { if (!e.target.closest('a,button')) abrir(c.dataset.i); }; c.onkeydown = (e) => { if (e.key === 'Enter') abrir(c.dataset.i); }; });
}

function piramide(t) {
  const ks = Object.keys(t.s).filter(k => k.startsWith('pop_idade_sexo|'));
  if (!ks.length) return '';
  const M = {};
  ks.forEach(k => { const ps = k.split('|')[1].split(' · '), sx = ps.find(x => x === 'Homens' || x === 'Mulheres'), id = ps.find(x => x !== sx); if (sx && id) (M[id] = M[id] || {})[sx] = t.s[k][1][0] || 0; });
  const ids = Object.keys(M).sort((a, b) => parseInt(b) - parseInt(a));
  const tot = ids.reduce((a, id) => a + (M[id].Homens || 0) + (M[id].Mulheres || 0), 0) || 1;
  const mx = Math.max(...ids.flatMap(id => [M[id].Homens || 0, M[id].Mulheres || 0])) / tot * 100 || 1;
  return `<div class="painel"><h3>Pirâmide etária · Censo 2022</h3><div class="leg"><span><i style="background:var(--az)"></i>Homens</span><span><i style="background:var(--or)"></i>Mulheres</span><span class="mut">% da população total, por idade em anos</span></div>
   <div class="pir">${ids.map(id => { const h = (M[id].Homens || 0) / tot * 100, m = (M[id].Mulheres || 0) / tot * 100;
     return `<div class="b h" style="width:${h / mx * 100}%" title="Homens, ${esc(id)}: ${nf(1).format(h)}%"></div><div class="id">${esc(id)}</div><div class="b m" style="width:${m / mx * 100}%" title="Mulheres, ${esc(id)}: ${nf(1).format(m)}%"></div>`; }).join('')}</div></div>`;
}
async function indPg(id, q) {
  const i = IND[id]; if (!i) throw new Error('Indicador não encontrado');
  const tm = TEMAS[i.tema], nivs = i.niveis.filter(n => n !== 'BR');
  const n = nivs.includes(q.n) ? q.n : (nivs.includes('MU') ? 'MU' : nivs[0]);
  app.innerHTML = `<div class="wrap carregando">Carregando…</div>`;
  const [r, br] = await Promise.all([get(`r/${id}_${n}.json`), get('t/1.json')]);
  const p = r.periodos.includes(q.p) ? q.p : r.periodos[r.periodos.length - 1];
  const vals = r.v[r.periodos.indexOf(p)];
  let rows = r.codigos.map((c, j) => ({ c, v: vals[j], t: TMAP[c] })).filter(x => x.v != null && x.t);
  if (n === 'MU' && q.uf) rows = rows.filter(x => x.t.uf === q.uf);
  const asc = i.ordem === 'asc'; rows.sort((a, b) => asc ? a.v - b.v : b.v - a.v); rows.forEach((x, j) => x.pos = j + 1);
  const brv = valEm(ser(br, id), p), mx = Math.max(...rows.map(x => Math.abs(x.v)), Math.abs(brv || 0)) || 1;
  const larg = (v) => asc ? (mx - v + 1) / mx * 100 : Math.abs(v) / mx * 100;
  const set = (k, v) => { const o = { n, p, uf: q.uf || '', ...{ [k]: v } }; if (k === 'n') { o.uf = ''; } location.hash = `#/i/${id}?` + new URLSearchParams(Object.entries(o).filter(([, x]) => x)).toString(); };
  Astat.set = set;
  let lim = 60;
  const desenha = (filtro = '') => {
    const f = norm(filtro), lista = rows.filter(x => !f || norm(x.t.nome).includes(f));
    $('#rank').innerHTML = (brv != null && !f ? `<div class="rk ref"><span class="p">BR</span><span class="n">Brasil</span><span class="bar"><i style="width:${Math.abs(brv) / mx * 100}%;background:#14245E"></i></span><span class="v">${esc(fmt(brv, i.unidade))}</span></div>` : '') +
      lista.slice(0, lim).map(x => `<a class="rk" href="#/t/${x.c}"><span class="p">${x.pos}º</span><span class="n">${esc(x.t.nome)}${n === 'MU' ? `<small>${esc(x.t.uf)}</small>` : ''}</span><span class="bar"><i style="width:${larg(x.v)}%"></i></span><span class="v">${esc(fmt(x.v, i.unidade))}</span></a>`).join('') +
      (lista.length > lim ? `<button class="btn sec2 mais" onclick="Astat.mais()">Mostrar mais (${lista.length - lim} restantes)</button>` : '') +
      (!lista.length ? '<p class="mut">Nenhum resultado.</p>' : '');
  };
  Astat.mais = () => { lim += 200; desenha($('#filtro').value); };
  const tit = n === 'MU' ? (q.uf ? `Municípios de ${UFS.find(u => u.uf === q.uf)?.nome}` : 'Todos os municípios') : 'Estados';
  app.innerHTML = `<section class="wrap sec" style="--tc:${tm.cor === '#F9B21B' ? '#D99A00' : tm.cor}">
    <div class="crumb"><a href="#/">Brasil</a> / <a href="#/?tema=${i.tema}">${esc(tm.nome)}</a> / ${esc(i.nome)}</div>
    <span class="pill" style="background:${tm.cor};color:${tm.claro ? '#141414' : '#fff'}">${esc(tm.nome)}</span>${i.tipo === 'astat' ? ' <span class="pill" style="background:var(--yl)">Conta Astat</span>' : ''}
    <h1 style="margin-top:14px;font-size:clamp(32px,4.4vw,56px)">${esc(i.nome)}</h1>
    <div class="info"><div>
      <div class="ctrl">
        ${nivs.length > 1 ? `<div class="seg">${nivs.map(x => `<button class="${x === n ? 'on' : ''}" onclick="Astat.set('n','${x}')">${x === 'MU' ? 'Municípios' : 'Estados'}</button>`).join('')}</div>` : ''}
        <select aria-label="Período" onchange="Astat.set('p',this.value)">${r.periodos.slice().reverse().map(x => `<option value="${x}"${x === p ? ' selected' : ''}>${esc(per(x))}</option>`).join('')}</select>
        ${n === 'MU' ? `<select aria-label="UF" onchange="Astat.set('uf',this.value)"><option value="">Todas as UFs</option>${UFS.map(u => `<option value="${u.uf}"${u.uf === q.uf ? ' selected' : ''}>${esc(u.uf)} · ${esc(u.nome)}</option>`).join('')}</select>` : ''}
        <input id="filtro" class="inp" type="search" placeholder="Filtrar pelo nome" aria-label="Filtrar pelo nome">
      </div>
      <p class="mut" style="margin:6px 0 0;font-size:14px">${esc(tit)} · ${esc(per(p))} · ${rows.length.toLocaleString('pt-BR')} com dado · ${esc(UNL[i.unidade] ?? i.unidade)}</p>
      <div id="rank" class="rank"></div>
    </div>
    <aside><dl class="ficha"><dt>Fonte</dt><dd>${esc(i.fonte)}</dd><dt>Tipo</dt><dd>${i.tipo === 'astat' ? 'Conta da Astat, com dados oficiais' : 'Dado oficial'}</dd>
      <dt>Unidade</dt><dd>${esc(i.unidade)}</dd><dt>Cobertura</dt><dd>${i.niveis.map(x => NIV[x]).join(', ')}<br>${esc(per(i.periodos[0]))} a ${esc(per(i.periodos[1]))}</dd>
      ${i.nota ? `<dt>Nota</dt><dd>${esc(i.nota)}</dd>` : ''}${id.startsWith('idx001') ? `<dt>Dados por setor censitário</dt><dd><a href="${D}indice001_setores.csv.gz">indice001_setores.csv.gz</a></dd>` : ''}<dt>Atualizado em</dt><dd>${esc(CAT.atualizado.split('-').reverse().join('/'))}</dd></dl>
      <button class="btn" style="margin-top:14px;width:100%;justify-content:center" onclick="Astat.baixarRank()">Baixar esta tabela (CSV)</button></aside></div></section>`;
  desenha(); $('#filtro').oninput = (e) => desenha(e.target.value);
  Astat.baixarRank = () => csv(`${id}_${n}${q.uf ? '_' + q.uf : ''}_${p}.csv`, [['posicao', 'codigo', 'nome', 'uf', 'periodo', id + ' (' + i.unidade + ')']].concat(rows.map(x => [x.pos, x.c, x.t.nome, x.t.uf, p, x.v])));
}
// ---------- baixar
function baixarPg() {
  const q = Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] || ''));
  const ativos = temasComDados(), pre = new Set((q.temas || '').split(',').filter(Boolean));
  const st = { temas: new Set(pre.size ? [...pre].filter(k => ativos.includes(k)) : []), niv: new Set(['BR', 'UF']), ufs: new Set() };
  app.innerHTML = `<section class="wrap sec"><div class="crumb"><a href="#/">Brasil</a> / Baixar dados</div><h1>Baixar dados</h1>
    <p class="mut" style="font-size:19px;max-width:720px">Escolha um ou mais temas e o recorte. Você recebe um arquivo .zip com um CSV por tema, o dicionário das colunas e a forma de citar.</p>
    <div class="bx"><div>
      <h3>1. Temas</h3><div class="opc" id="o-t" style="margin-top:12px">${Object.entries(TEMAS).map(([k, t]) => { const on = ativos.includes(k), n = CAT.indicadores.filter(i => i.tema === k).length;
        return `<label class="${on ? '' : 'off'}"><input type="checkbox" value="${k}" ${on ? '' : 'disabled'} ${st.temas.has(k) ? 'checked' : ''}><span>${esc(t.nome)}<small>${on ? n + ' indicadores' : t.breve ? 'em breve · ' + esc(t.breve) : 'em preparação'}</small></span></label>`; }).join('')}</div>
      <h3 style="margin-top:30px">2. Recorte</h3><div class="opc" id="o-n" style="margin-top:12px">
        <label><input type="checkbox" value="BR" checked><span>Brasil<small>1 linha por indicador e período</small></span></label>
        <label><input type="checkbox" value="UF" checked><span>Estados<small>as 27 UFs</small></span></label>
        <label><input type="checkbox" value="MU"><span>Municípios<small>escolha as UFs abaixo, ou todas</small></span></label></div>
      <div id="o-u" hidden style="margin-top:14px"><div class="mut" style="font-size:14px">Municípios de quais UFs? (nenhuma marcada = todas)</div><div class="ufs">${UFS.map(u => `<button type="button" data-u="${u.uf}">${u.uf}</button>`).join('')}</div></div>
    </div>
    <aside class="resumo"><div class="k" style="color:var(--yl)">Seu arquivo</div><h3 style="margin:10px 0 6px">Resumo</h3><ul id="res"></ul><button id="go" class="btn yl" style="width:100%;justify-content:center;margin-top:6px">Baixar .zip</button><p id="st" style="font-size:13px;color:#C9D0EE;margin:12px 0 0">Licença CC BY 4.0: cite "Astat, Base de dados Astat".</p></aside></div></section>`;
  const atual = () => {
    const ufs = st.ufs.size ? [...st.ufs].join(', ') : 'todas as UFs';
    $('#res').innerHTML = `<li>${st.temas.size ? [...st.temas].map(k => TEMAS[k].nome).join(', ') : '<i>nenhum tema escolhido</i>'}</li><li>${[...st.niv].map(n => n === 'MU' ? 'Municípios (' + ufs + ')' : NIV[n] === 'Unidade da Federação' ? 'Estados' : NIV[n]).join(' · ') || '<i>nenhum recorte</i>'}</li><li>CSV separado por vírgula, ponto decimal</li>`;
    $('#go').disabled = !st.temas.size || !st.niv.size; $('#o-u').hidden = !st.niv.has('MU');
  };
  $('#o-t').onchange = (e) => { e.target.checked ? st.temas.add(e.target.value) : st.temas.delete(e.target.value); atual(); };
  $('#o-n').onchange = (e) => { e.target.checked ? st.niv.add(e.target.value) : st.niv.delete(e.target.value); atual(); };
  document.querySelectorAll('.ufs button').forEach(b => b.onclick = () => { const u = b.dataset.u; st.ufs.has(u) ? st.ufs.delete(u) : st.ufs.add(u); b.classList.toggle('on'); atual(); });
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
      const dic = [['indicador', 'nome', 'tema', 'unidade', 'tipo', 'fonte', 'nota']].concat(CAT.indicadores.filter(i => st.temas.has(i.tema)).map(i => [i.id, i.nome, TEMAS[i.tema].nome, i.unidade, i.tipo === 'astat' ? 'conta Astat' : 'oficial', i.fonte, i.nota || '']));
      z.file('dicionario.csv', dic.map(l => l.map(c => /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',')).join('\n'));
      z.file('LEIA-ME.txt', `Base de dados Astat · dados.astat.com.br\nGerado em ${new Date().toLocaleDateString('pt-BR')} · dados atualizados em ${CAT.atualizado}\n\nColunas: indicador, nivel (BR, UF, MU), codigo (IBGE), nome, uf, periodo (ano ou AAAAMM), recorte (ex.: sexo e idade), valor.\nO significado e a unidade de cada indicador estão em dicionario.csv.\n\nLicença CC BY 4.0. Como citar: Astat. Base de dados Astat. Brasília: Astat, ${new Date().getFullYear()}. Disponível em: dados.astat.com.br.\n`);
      sm.textContent = 'Compactando…';
      const b = await z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      salvar(b, `astat-dados-${[...st.temas].join('-')}.zip`); sm.textContent = 'Pronto. Licença CC BY 4.0: cite "Astat, Base de dados Astat".';
    } catch (e) { console.error(e); sm.textContent = 'Não foi possível montar o arquivo. Tente de novo.'; }
    go.disabled = false;
  };
  atual();
}
function metodoPg() {
  app.innerHTML = `<section class="wrap sec met"><div class="crumb"><a href="#/">Brasil</a> / Método</div><h1>Método</h1>
  <h3>De onde vêm os dados</h3><p>As séries oficiais são baixadas direto das fontes: o IBGE (pelo SIDRA, o banco de tabelas do instituto) e o Tesouro Nacional (Siconfi). Cada indicador informa a tabela e a variável de origem. Nenhum valor oficial é alterado.</p>
  <h3>Contas da Astat</h3><p>Algumas séries são contas feitas pela Astat com dados oficiais, como o PIB por habitante e os estabelecimentos por mil habitantes. Elas aparecem com o selo <span class="tag as">Conta Astat</span> e a conta descrita na fonte. Quando não há estimativa de população no ano (como em 2022, ano do Censo), usamos a população do Censo.</p>
  <h3>Atualização e conferência</h3><p>Uma rotina automática baixa os dados duas vezes por mês. Antes de publicar, ela confere que a soma dos municípios bate com a da UF e que a soma das UFs bate com o Brasil nas séries que somam. Diferenças esperadas, como nos nascimentos, aparecem na nota do indicador.</p>
  <h3>Códigos e níveis</h3><p>Os territórios usam os códigos do IBGE: 1 para o Brasil, 2 dígitos para as UFs e 7 dígitos para os municípios.</p>
  <h3>Licença e citação</h3><p>Os dados estão sob a licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br">CC BY 4.0</a>: você pode usar, inclusive comercialmente, desde que cite a fonte. Como citar: <b>Astat. Base de dados Astat. Brasília: Astat, ${new Date().getFullYear()}. Disponível em: dados.astat.com.br.</b> Cite também a fonte original de cada série.</p>
  <h3>Encontrou um erro?</h3><p>Escreva para <a href="mailto:contato@astat.com.br">contato@astat.com.br</a>.</p></section>`;
}
// ---------- utilidades
function salvar(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function csv(nome, linhas) { salvar(new Blob(['﻿' + linhas.map(l => l.map(c => c == null ? '' : /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',')).join('\n')], { type: 'text/csv' }), nome); }
async function baixarTer(cod) {
  const t = await get(`t/${cod}.json`), L = [['indicador', 'nome_indicador', 'unidade', 'recorte', 'periodo', 'valor']];
  Object.entries(t.s).forEach(([k, s]) => { const [ind, rec] = k.split('|'); s[0].forEach((p, j) => L.push([ind, IND[ind]?.nome, IND[ind]?.unidade, rec || '', p, s[1][j]])); });
  csv(`astat-${cod}-${norm(t.nome).replace(/[^a-z0-9]+/g, '-')}.csv`, L);
}
// ---------- busca
let sel = 0, res = [];
let modoVs = null;
function abrirBusca(vs) { modoVs = vs || null; $('#busca').hidden = false; $('#busca-q').placeholder = vs ? 'Comparar com qual cidade ou estado?' : 'Digite uma cidade, um estado ou um indicador'; const i = $('#busca-q'); i.value = ''; buscar(''); setTimeout(() => i.focus(), 20); }
function fecharBusca() { $('#busca').hidden = true; }
function buscar(q) {
  const f = norm(q.trim());
  if (!f) { res = ['1', '35', '3550308', '5300108', '3304557'].map(c => ({ tipo: 't', t: TMAP[c] })).filter(x => x.t); }
  else {
    const ts = TER.map(t => ({ t, n: norm(t.nome) })).filter(x => x.n.includes(f) || (x.t.uf && norm(x.t.nome + ' ' + x.t.uf).includes(f)))
      .sort((a, b) => (b.n.startsWith(f) - a.n.startsWith(f)) || ({ BR: 0, UF: 1, MU: 2 }[a.t.nivel] - { BR: 0, UF: 1, MU: 2 }[b.t.nivel]) || a.n.length - b.n.length).slice(0, 8).map(x => ({ tipo: 't', t: x.t }));
    const is = modoVs ? [] : CAT.indicadores.filter(i => norm(i.nome + ' ' + TEMAS[i.tema].nome).includes(f)).slice(0, 6).map(i => ({ tipo: 'i', i }));
    res = [...ts, ...is];
  }
  sel = 0; desenhaBusca();
}
function desenhaBusca() {
  $('#busca-r').innerHTML = res.length ? res.map((r, j) => r.tipo === 't'
    ? `<li class="${j === sel ? 'on' : ''}"><a href="${modoVs ? `#/t/${modoVs}?vs=${r.t.codigo}` : `#/t/${r.t.codigo}`}"><span class="ic" style="background:${r.t.nivel === 'MU' ? '#1C3AA9' : r.t.nivel === 'UF' ? '#0B4D35' : '#14245E'}">${r.t.nivel === 'MU' ? r.t.uf : r.t.nivel === 'UF' ? r.t.uf : 'BR'}</span><span><span class="t">${esc(r.t.nome)}</span><br><span class="s">${r.t.nivel === 'MU' ? 'Município' : r.t.nivel === 'UF' ? 'Estado' : 'País'}</span></span></a></li>`
    : `<li class="${j === sel ? 'on' : ''}"><a href="#/i/${r.i.id}"><span class="ic" style="background:${TEMAS[r.i.tema].cor}">${r.i.tipo === 'astat' ? 'A' : 'i'}</span><span><span class="t">${esc(r.i.nome)}</span><br><span class="s">Indicador · ${esc(TEMAS[r.i.tema].nome)}</span></span></a></li>`).join('')
    : '<li class="vazio">Nada encontrado. Tente o nome da cidade sem acento ou o nome do indicador.</li>';
  document.querySelectorAll('#busca-r a').forEach(a => a.onclick = fecharBusca);
}
document.addEventListener('keydown', (e) => {
  const aberto = !$('#busca').hidden;
  if (e.key === '/' && !aberto && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); abrirBusca(); }
  else if (aberto && e.key === 'Escape') fecharBusca();
  else if (aberto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + res.length) % res.length; desenhaBusca(); }
  else if (aberto && e.key === 'Enter' && res[sel]) { e.preventDefault(); location.hash = $('#busca-r li.on a').getAttribute('href'); fecharBusca(); }
});
$('#busca-q').addEventListener('input', (e) => buscar(e.target.value));
$('#busca').addEventListener('click', (e) => { if (e.target.id === 'busca') fecharBusca(); });
async function copiar(b) { try { await navigator.clipboard.writeText(location.href); const t = b.textContent; b.textContent = 'Link copiado ✓'; setTimeout(() => b.textContent = t, 1800); } catch (e) { prompt('Copie o link:', location.href); } }
window.Astat = { abrirBusca, fecharBusca, baixarTer, copiar };
iniciar().catch(e => { app.innerHTML = `<div class="wrap sec"><h2>Não foi possível carregar a base.</h2><p class="mut">${esc(e.message)}</p></div>`; });
})();
