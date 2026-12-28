/* Phase 3 (28/12/2026) : style « Cahier » (par défaut), écran Mois réorganisé (reste en grand, jauges par catégorie).
   Usage : node tests/phase3.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2030-01';
const seed = {
  'config/main': {monthLabel: 'Janvier 2030', moisCle: M, report: {compte: 1000, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
    lignes: [{id: 'l1', label: 'Courses', type: 'variable', budget: 400, reel: 0}, {id: 'l2', label: 'Essence', type: 'variable', budget: 100, reel: 0}],
    epargnes: []},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Leclerc', posteId: 'l1', montant: 150, paiement: 'carte', compte: 'compte'},
  'depenses/a2': {mois: M, date: M + '-04', label: 'Total', posteId: 'l2', montant: 130, paiement: 'carte', compte: 'compte'}
};
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'phase3.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  async function ouvrir(W, avant){
    const p = await browser.newPage({viewport: {width: W, height: 900}});
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(([s, a]) => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0'); localStorage.setItem('bc_demarrage_ferme', '1'); for(const k in a) localStorage.setItem(k, a[k]); }, [seed, avant || {}]);
    await p.goto('file://' + page); await p.waitForTimeout(1200);
    return p;
  }
  /* style par défaut, et passage unique au Cahier pour un ancien choix */
  let p = await ouvrir(375);
  verif('style par défaut : Cahier (data-theme="k")', await p.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'k');
  await p.close();
  p = await ouvrir(375, {bc_theme: 'b'});
  verif('ancien style « Nuit » : passe une fois au Cahier', await p.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'k');
  await p.click('[data-tab="reglages"]'); await p.waitForTimeout(300); await p.click('[data-themepick="b"]'); await p.waitForTimeout(300);
  verif('puis le style choisi dans Réglages est gardé', await p.evaluate(() => document.documentElement.getAttribute('data-theme') === 'b' && themeActuel() === 'b'));
  await p.close();

  p = await ouvrir(375);
  verif('police intégrée chargée (Atkinson Hyperlegible)', await p.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Atkinson Hyperlegible"') && [...document.fonts].some(f => f.family.indexOf('Atkinson') > -1 && f.status === 'loaded'); }));
  const ordre = await p.evaluate(() => { const c = document.querySelector('.solde-card'); const r = c.querySelector('.reste-bloc'), s = c.querySelector('.solde-comptes'); return !!(r && s && (r.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING)); });
  verif('Mois : le reste à dépenser est avant les comptes', ordre);
  const reste = await p.evaluate(() => ({t: document.querySelector('.reste-val').textContent, fs: parseFloat(getComputedStyle(document.querySelector('.reste-val')).fontSize)}));
  verif('Mois : reste 220,00 € écrit en grand (≥ 48 px)', reste.t.replace(/\s/g, ' ').indexOf('220,00') > -1 && reste.fs >= 48, JSON.stringify(reste));
  const pm = await p.evaluate(() => [...document.querySelectorAll('.pm')].map(li => ({nom: li.querySelector('.pm-nom').textContent, over: li.classList.contains('over'), jauge: !!li.querySelector('.pm-jauge i'), note: li.querySelector('.pm-note').textContent, cercle: getComputedStyle(li.querySelector('.pm-mt'), '::after').content})));
  const ess = pm.find(x => x.nom === 'Essence'), crs = pm.find(x => x.nom === 'Courses');
  verif('Mes postes : Essence dépassée, entourée, « dépassé de 30,00 € »', ess && ess.over && ess.jauge && ess.cercle !== 'none' && ess.note.replace(/\s/g, ' ').indexOf('dépassé de 30,00') > -1, JSON.stringify(ess));
  verif('Mes postes : Courses « reste 250,00 € », avec sa jauge', crs && !crs.over && crs.jauge && crs.note.replace(/\s/g, ' ').indexOf('reste 250,00') > -1, JSON.stringify(crs));
  const maj = await p.evaluate(() => { let n = 0; document.querySelectorAll('#app *').forEach(e => { if(getComputedStyle(e).textTransform === 'uppercase') n++; }); return n; });
  verif('pas d\'étiquette en majuscules', maj === 0, maj);
  await p.keyboard.press('Tab');
  const focus = await p.evaluate(() => { const cs = getComputedStyle(document.activeElement); return cs.outlineStyle + ' ' + cs.outlineWidth; });
  verif('clavier : contour visible sur l\'élément atteint par Tab', focus.indexOf('solid') === 0 && parseFloat(focus.split(' ')[1]) >= 2, focus);
  await p.screenshot({path: path.join(out, 'phase3-375.png'), fullPage: true});
  await p.close();

  p = await ouvrir(1440);
  const deux = await p.evaluate(() => { const r = document.querySelector('.reste-bloc').getBoundingClientRect(), s = document.querySelector('.solde-comptes').getBoundingClientRect(); return s.left > r.right - 1 && Math.abs(s.top - r.top) < 40; });
  verif('1440 px : le reste à gauche, les comptes à droite', deux);
  const larg = await p.evaluate(() => document.getElementById('app').getBoundingClientRect().width);
  verif('1440 px : l\'écran Mois prend plus de largeur (> 900 px)', larg > 900, larg);
  await p.click('[data-tab="details"]'); await p.waitForTimeout(300);
  const larg2 = await p.evaluate(() => document.getElementById('app').getBoundingClientRect().width);
  verif('1440 px : les autres onglets gardent une colonne lisible (≤ 760 px)', larg2 <= 761, larg2);
  await p.screenshot({path: path.join(out, 'phase3-1440.png')});
  await p.close();

  verif('aucune erreur JS', !errors.length, errors.join(' | '));
  await browser.close();
  console.log(ok ? 'Phase 3 : tout est bon.' : 'Phase 3 : au moins un échec.');
  process.exit(ok ? 0 : 1);
})();
