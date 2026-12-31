/* Intérêts d'un livret et clôture / réouverture d'un mois (31/12/2026) : rien ne se perd, rien n'est compté deux fois. Usage : node tests/interets-cloture.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const lignes = [{id: 'l1', label: 'Courses', type: 'variable', budget: 400, reel: 0}];
const epNov = [{id: 'e1', kind: 'livretA', label: 'Livret A', debut: 1000, finOverride: null, histo: [], interets: [{id: 'n1', date: '2026-11-30', montant: 5, mois: '2026-11'}]}];
const seed = {
  'config/main': {monthLabel: 'Décembre 2026', moisCle: '2026-12', report: {compte: 1000, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 0, recu: false}], lignes: lignes,
    epargnes: [{id: 'e1', kind: 'livretA', label: 'Livret A', debut: 1005, finOverride: null, histo: [{mois: '2026-11', valeur: 1005, investi: null}],
      interets: [{id: 'n1', date: '2026-11-30', montant: 5, mois: '2026-11'}, {id: 'd1', date: '2026-12-31', montant: 25.4, mois: '2026-12'}]}]},
  'mois/2026-11': {id: '2026-11', label: 'Novembre 2026', closedAt: '2026-11-30T20:00:00.000Z', totals: {revenus: 0, depenses: 0, totalComptes: 1000}, bilan: [],
    snapshot: {revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 0, recu: false}], lignes: lignes, epargnes: epNov, achats: [], versements: [], transferts: [], report: {compte: 1000, especes: 0}, comptes: [], taux: {}}}
};
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(ROOT, 'tests', 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true}); const page = path.join(out, 'interets-cloture.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const b = await chromium.launch(); const p = await b.newPage({viewport: {width: 390, height: 844}});
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(s => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_pdfauto', '0'); localStorage.setItem('bc_demarrage_ferme', '1'); }, seed);
  await p.goto('file://' + page); await p.waitForTimeout(1500);
  const fin = () => p.evaluate(() => epFin(state.data.epargnes[0]));
  verif('décembre : 1 005 + 25,40 = 1 030,40', Math.abs(await fin() - 1030.4) < 0.001, await fin());
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-hist': true}); render(); }); await p.waitForTimeout(200);
  await p.click('[data-rouvrir="2026-11"]'); await p.waitForTimeout(200);
  await p.click('[data-rouvrirok="2026-11"]'); await p.waitForTimeout(1000);
  const ints = await p.evaluate(() => (state.data.epargnes[0].interets || []).map(x => x.id).sort().join(','));
  verif('novembre rouvert : les intérêts de décembre sont gardés', await p.evaluate(() => state.data.moisCle) === '2026-11' && ints === 'd1,n1', ints);
  verif('novembre rouvert : solde 1 000 + 5 = 1 005 (ceux de décembre pas comptés)', Math.abs(await fin() - 1005) < 0.001, await fin());
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.click('#closeMonthBtn'); await p.waitForTimeout(300);
  await p.click('#confirmCloseBtn'); await p.waitForTimeout(1500);
  const docs = await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  verif('reclôturé : décembre en cours, solde de début 1 005, avec les intérêts de décembre = 1 030,40', await p.evaluate(() => state.data.moisCle) === '2026-12' && docs['config/main'].epargnes[0].debut === 1005 && Math.abs(await fin() - 1030.4) < 0.001, JSON.stringify(docs['config/main'].epargnes[0]));
  verif('archive de novembre : les intérêts de novembre y sont', ((docs['mois/2026-11'].snapshot.epargnes[0] || {}).interets || []).some(x => x.id === 'n1'));
  verif('aucune erreur JS', errors.length === 0, errors.join(' | '));
  await b.close(); console.log(ok ? 'Tout est bon.' : 'ÉCHECS'); process.exit(ok ? 0 : 1);
})();
