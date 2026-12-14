// Testa o destaque de linha e a tela cheia no site publicado. Uso: node interacao.mjs URL PASTA
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = process.argv[2], OUT = process.argv[3] || 'saida'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(); const log = [];
for (const [nome, vp] of [['desk', { width: 1440, height: 900 }], ['mob', { width: 390, height: 844 }]]) {
  const pg = await b.newPage({ viewport: vp }); pg.on('pageerror', e => log.push(nome + ' ERRO ' + e.message));
  await pg.goto(BASE + '/?x=' + Date.now() + '#/i/ind001_participacao', { waitUntil: 'networkidle' }); await pg.waitForTimeout(1500);
  const src = await pg.$eval('script[src*="app.js"]', s => s.getAttribute('src')); log.push(nome + ' script ' + src);
  await pg.click('#tool [data-v="linha"]').catch(() => {}); await pg.waitForTimeout(800);
  log.push(nome + ' chips cinza: ' + await pg.$$eval('#chips .pl line', ls => ls.filter(l => /C8CDD6|D0D5DD|#ccc/i.test(l.getAttribute('stroke'))).length));
  log.push(nome + ' linhas: ' + await pg.$$eval('svg.graf .sg path', x => x.length));
  await pg.screenshot({ path: `${OUT}/${nome}-1-antes.jpg`, type: 'jpeg', quality: 70, fullPage: true });
  const hit = await pg.$$('svg.graf .hit'); const alvo = hit[3];
  if (alvo) {
    const bx = await alvo.boundingBox(); const d = await alvo.getAttribute('d'); const m = d.match(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/);
    const svg = await (await pg.$('svg.graf')).boundingBox(); const vb = await pg.$eval('svg.graf', s => s.viewBox.baseVal.width);
    const sx = svg.width / vb, x = svg.x + (+m[1] + (+m[3] - +m[1]) * .5) * sx, y = svg.y + (+m[2] + (+m[4] - +m[2]) * .5) * sx;
    await pg.mouse.click(x, y); await pg.waitForTimeout(400);
    log.push(nome + ' foco: ' + await pg.$eval('svg.graf', s => s.classList.contains('foco') + ' on=' + s.querySelectorAll('.sg.on').length));
    await pg.mouse.move(x + 40, y); await pg.waitForTimeout(300);
    log.push(nome + ' linhas no tooltip: ' + await pg.$$eval('.gw .tip div', d => d.length));
    await pg.screenshot({ path: `${OUT}/${nome}-2-destaque.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await pg.mouse.click(svg.x + svg.width / 2, Math.max(5, svg.y - 120)); await pg.waitForTimeout(300);
    log.push(nome + ' depois de clicar fora: ' + await pg.$eval('svg.graf', s => s.classList.contains('foco')));
  } else log.push(nome + ' sem .hit');
  await pg.click('.gw .amp').catch(e => log.push('amp ' + e.message)); await pg.waitForTimeout(600);
  log.push(nome + ' tela cheia aberta: ' + !!(await pg.$('.tela')));
  await pg.screenshot({ path: `${OUT}/${nome}-3-tela-cheia.jpg`, type: 'jpeg', quality: 70 });
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  log.push(nome + ' fechou com Esc: ' + !(await pg.$('.tela')));
  await pg.close();
}
fs.writeFileSync(OUT + '/log.txt', log.join('\n')); console.log(log.join('\n')); await b.close();
