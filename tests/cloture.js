/* Clôture et réouverture d'un mois (version Claude + fausse base).
   Cas réel du 01/12/2026 : novembre clôturé avec une dépense et une prime datées du 1er décembre
   dedans. On rouvre novembre, on le clôture à nouveau : ce qui est daté de décembre doit passer
   dans décembre, rien ne doit se perdre.
   Usage : node tests/cloture.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }

const revNov = [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true, recuLe: '2026-11-05'},
                {id: 'r9', label: 'Prime', mode: 'compte', budget: 0, reel: 300, recu: true, ponctuel: true, date: '2026-12-01'}];
const lignes = [{id: 'l1', label: 'Courses', type: 'variable', budget: 400, reel: 0},
                {id: 'l2', label: 'Loyer', type: 'fixe', budget: 700, reel: 700, paye: true}];
const seed = {
  /* état après la clôture faite avec l'ancienne version : décembre en cours */
  'config/main': {
    monthLabel: 'Décembre 2026', moisCle: '2026-12', report: {compte: 1450, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2100, reel: 0, recu: false}],
    lignes: [{id: 'l1', label: 'Courses', type: 'variable', budget: 450, reel: 0}, {id: 'l2', label: 'Loyer', type: 'fixe', budget: 700, reel: 0, paye: false},
             {id: 'l3', label: 'Cadeaux', type: 'variable', budget: 150, reel: 0}],
    epargnes: []
  },
  'mois/2026-11': {
    id: '2026-11', label: 'Novembre 2026', closedAt: '2026-11-30T20:00:00.000Z',
    totals: {revenus: 2300, depenses: 850, totalComptes: 1450},
    bilan: [],
    snapshot: {revenus: revNov, lignes: lignes, epargnes: [], achats: [], versements: [], transferts: [],
               report: {compte: 0, especes: 0}, comptes: [], taux: {}}
  },
  'depenses/a1': {mois: '2026-11', date: '2026-11-10', label: 'Leclerc', posteId: 'l1', montant: 100, paiement: 'carte', compte: 'compte'},
  'depenses/a2': {mois: '2026-11', date: '2026-12-01', label: 'Courses du 1er', posteId: 'l1', montant: 50, paiement: 'carte', compte: 'compte'},
  'depenses/a3': {mois: '2026-12', date: '2026-12-01', label: 'Boulangerie', posteId: 'l1', montant: 2, paiement: 'carte', compte: 'compte'}
};

(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'cloture.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const p = await browser.newPage({viewport: {width: 390, height: 844}});
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(s => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_pdfauto', '0'); }, seed);
  await p.goto('file://' + page); await p.waitForTimeout(1500);
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));

  /* 1. rouvrir novembre */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-hist': true}); render(); }); await p.waitForTimeout(200);
  verif('Historique : bouton « Rouvrir Novembre 2026 »', !!(await p.$('[data-rouvrir="2026-11"]')));
  await p.click('[data-rouvrir="2026-11"]'); await p.waitForTimeout(200);
  verif('Rouvrir : explication et confirmation demandées', !!(await p.$('[data-rouvrirok="2026-11"]')));
  await p.click('[data-rouvrirok="2026-11"]'); await p.waitForTimeout(800);
  let docs = await D();
  verif('novembre redevient le mois en cours', await p.evaluate(() => state.data.moisCle === '2026-11' && state.data.monthLabel === 'Novembre 2026'));
  verif('l\'archive de novembre n\'est pas effacée (marquée « rouvert »)', docs['mois/2026-11'] && docs['mois/2026-11'].rouvert === true);
  verif('l\'historique ne compte plus novembre', await p.evaluate(() => state.history.length === 0));
  verif('dépenses de novembre revenues (dont celle datée du 1er décembre)', await p.evaluate(() => { const ids = deps.docs.map(x => x.id).sort().join(','); return ids === 'a1,a2'; }), await p.evaluate(() => deps.docs.map(x => x.id).join(',')));
  verif('la dépense notée en décembre est gardée en base', docs['depenses/a3'] && docs['depenses/a3'].mois === '2026-12');
  verif('soldes de début de novembre remis', await p.evaluate(() => state.data.report.compte === 0));
  verif('salaire de novembre de nouveau reçu', await p.evaluate(() => state.data.revenus.find(r => r.id === 'r1').recu === true));
  verif('poste créé en décembre gardé', await p.evaluate(() => state.data.lignes.some(l => l.id === 'l3')));
  verif('montants prévus de décembre gardés pour la prochaine clôture', await p.evaluate(() => state.data.prochain['2026-12'].lignes.l1 === 450 && state.data.prochain['2026-12'].revenus.r1 === 2100));
  await p.click('[data-tab="details"]'); await p.waitForTimeout(300);
  verif('liste : la dépense du 1er décembre est repérée « → décembre »', (await p.textContent('[data-cw="depenses"]')).includes('→ décembre'));

  /* 2. clôturer novembre à nouveau */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.click('#closeMonthBtn'); await p.waitForTimeout(300);
  const panneau = await p.textContent('.close-panel');
  verif('panneau de clôture : annonce ce qui passe en décembre', panneau.includes('Courses du 1er') && panneau.includes('Prime'), panneau.slice(0, 300));
  await p.click('#confirmCloseBtn'); await p.waitForTimeout(1200);
  docs = await D();
  const arch = docs['mois/2026-11'];
  verif('décembre redevient le mois en cours', await p.evaluate(() => state.data.moisCle === '2026-12'));
  verif('archive de novembre refaite (plus « rouvert »)', arch && !arch.rouvert);
  verif('la dépense du 1er décembre est passée dans décembre', docs['depenses/a2'].mois === '2026-12');
  verif('…et n\'est plus dans l\'archive de novembre', !arch.snapshot.achats.some(a => a.id === 'a2'));
  verif('dépenses de novembre archivées : 100 € + loyer 700 € = 800 €', Math.abs(arch.totals.depenses - 800) < 0.005, arch.totals.depenses);
  verif('la prime datée du 1er décembre n\'est pas dans l\'archive de novembre', !arch.snapshot.revenus.some(r => r.id === 'r9') && Math.abs(arch.totals.revenus - 2000) < 0.005, arch.totals.revenus);
  verif('…elle est dans décembre', await p.evaluate(() => state.data.revenus.some(r => r.id === 'r9' && r.recu)));
  verif('décembre : les deux dépenses du 1er décembre', await p.evaluate(() => deps.docs.map(x => x.id).sort().join(',') === 'a2,a3'), await p.evaluate(() => deps.docs.map(x => x.id).join(',')));
  const S = await p.evaluate(() => ({rep: state.data.report.compte, solde: soldesComptes().compte.solde}));
  verif('solde reporté sur décembre : 2000 − 100 − 700 = 1200 €', Math.abs(S.rep - 1200) < 0.005, S.rep);
  verif('solde de décembre : 1200 + 300 − 50 − 2 = 1448 €', Math.abs(S.solde - 1448) < 0.005, S.solde);
  verif('montants prévus de décembre remis (Courses 450, Salaire 2100)', await p.evaluate(() => state.data.lignes.find(l => l.id === 'l1').budget === 450 && state.data.revenus.find(r => r.id === 'r1').budget === 2100));

  /* 3. saisie d'une dépense datée du mois suivant : prévenu tout de suite */
  await p.click('[data-tab="ajout"]'); await p.waitForTimeout(200); await p.click('[data-addmode="carte"]'); await p.waitForTimeout(200);
  await p.fill('#qaLabel', 'Essence'); await p.fill('#qaMontant', '40');
  await p.evaluate(() => { state.draft.date = '2027-01-02'; }); await p.click('#qaAdd'); await p.waitForTimeout(500);
  verif('saisie datée de janvier : message « passera dans janvier »', (await p.textContent('#toast')).includes('janvier 2027'), await p.textContent('#toast'));

  /* 4. Ajouter → Revenu : les noms déjà reçus sont proposés (15/12/2026) */
  await p.click('[data-addmode="revenu"]'); await p.waitForTimeout(300);
  const noms = await p.$$eval('.ra-chip', l => l.map(x => x.textContent));
  verif('Revenu : « Prime » proposée (déjà reçue), pas « Salaire » (revenu prévu, bouton « Reçu »)', noms.some(n => n.includes('Prime')) && !noms.some(n => n.includes('Salaire')), noms.join(' | '));
  await p.click('.ra-chip'); await p.waitForTimeout(200);
  verif('toucher un nom déjà reçu remplit le nom et le dernier montant', (await p.inputValue('#raLabel')) === 'Prime' && (await p.inputValue('#raMontant')) === '300');

  console.log('erreurs JS :', errors.length ? errors : 'aucune');
  await browser.close();
  process.exit(errors.length || !ok ? 1 : 0);
})();
