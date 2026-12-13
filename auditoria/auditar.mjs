// Abre cada indicador do site publicado em todas as visões e anota problemas visíveis. Uso: node auditar.mjs URL PASTA
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = process.argv[2] || 'https://dados.astat.com.br', OUT = process.argv[3] || 'saida';
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
const rel = [];
const CHECK = () => {
  const p = [];
  const txt = document.body.innerText;
  for (const w of ['undefined', 'NaN', '[object', 'null']) if (txt.includes(w)) p.push('texto com ' + w);
  document.querySelectorAll('.pn, .tool, .leg3, .ip-h, .lt, .sel').forEach(e => { if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'auto') p.push('transborda: ' + e.className); });
  document.querySelectorAll('svg.graf').forEach(s => {
    const ts = [...s.querySelectorAll('text')].map(t => t.getBoundingClientRect()).filter(r => r.width);
    let n = 0; for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) { const a = ts[i], c = ts[j]; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) n++; }
    if (n) p.push(`rótulos sobrepostos no gráfico: ${n}`);
  });
  document.querySelectorAll('.tl span').forEach(e => { if (e.scrollWidth > e.parentElement.clientWidth) p.push('valor não cabe no quadrado do mapa: ' + e.textContent); });
  if (document.querySelector('.vazio')) p.push('vazio: ' + document.querySelector('.vazio').textContent.trim());
  document.querySelectorAll('.aviso2').forEach(e => p.push('aviso: ' + e.textContent.trim()));
  return p;
};
async function estado(pg, nome, url, acao) {
  const erros = []; const h = e => erros.push(String(e.message || e)); pg.on('pageerror', h);
  if (url) await pg.goto(BASE + '/' + url + (url.includes('?') ? '&' : '?') + 'x=' + Date.now(), { waitUntil: 'networkidle' }).catch(e => erros.push('goto ' + e.message));
  if (acao) await acao(pg).catch(e => erros.push('ação ' + e.message));
  await pg.waitForTimeout(900);
  const prob = await pg.evaluate(CHECK).catch(e => ['check ' + e.message]);
  const arq = `${OUT}/${String(rel.length).padStart(3, '0')}-${nome.replace(/[^a-z0-9_-]+/gi, '_')}.jpg`;
  await pg.screenshot({ path: arq, fullPage: true, type: 'jpeg', quality: 55 });
  pg.off('pageerror', h);
  rel.push({ nome, url: pg.url(), arq, problemas: [...erros.map(e => 'erro JS: ' + e), ...prob] });
}
const pg = await b.newPage({ viewport: { width: 1366, height: 900 } });
await pg.goto(BASE + '/', { waitUntil: 'networkidle' });
const cat = await pg.evaluate(async () => (await fetch('dados/catalogo.json')).json());
await estado(pg, 'lista', '#/');
await estado(pg, 'metodo', '#/metodo');
await estado(pg, 'baixar', '#/baixar');
for (const i of cat.indicadores) {
  await estado(pg, i.id + '_padrao', '#/i/' + i.id);
  const views = await pg.$$eval('#tool [data-v]', bs => bs.map(x => x.dataset.v));
  for (const v of views) {
    if (v === (await pg.$eval('#tool [data-v].on', x => x.dataset.v).catch(() => ''))) continue;
    await estado(pg, `${i.id}_${v}`, null, async p => { await p.click(`#tool [data-v="${v}"]`); });
  }
  const t = ['1', '35', '3550308', '3304557', '2304400'].filter(c => (c === '1' && i.niveis.includes('BR')) || (c.length === 2 && i.niveis.includes('UF')) || (c.length === 7 && i.niveis.includes('MU')));
  if (t.length > 1) await estado(pg, i.id + '_mistura', `#/i/${i.id}?t=${t.join(',')}`);
  if (i.recortes?.length) await estado(pg, i.id + '_recorte2', null, async p => { const s = await p.$('#out select[data-rec]'); if (s) { const o = await s.$$eval('option', os => os.map(x => x.value)); await s.selectOption(o[Math.min(2, o.length - 1)]); } });
}
const m = await b.newPage({ viewport: { width: 390, height: 844 } });
for (const [n, u] of [['cel_lista', '#/'], ['cel_pop', '#/i/pop?t=1,35,3550308'], ['cel_idx', '#/i/idx001_posicao'], ['cel_mapa', '#/i/pib_pc?v=mapa&t=35']]) await estado(m, n, u);
fs.writeFileSync(OUT + '/relatorio.json', JSON.stringify(rel, null, 1));
console.log(rel.filter(r => r.problemas.length).map(r => r.nome + ': ' + r.problemas.join(' | ')).join('\n'));
await b.close();
