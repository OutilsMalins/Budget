/* Les deux « fins de mois » de l'onglet Mois, vérifiées sur un exemple calculé à la main (15/12/2026).
   Mois futur (aucun automatisme ne se déclenche pendant le test).

   Comptes : compte 1 000 € au début, espèces 50 €.
   Reçu : salaire 2 000 €. Attendu : prime 300 €.
   Loyer 700 € prélevé. Électricité 180 € pas encore prélevée (+ une dépense de 72,76 € sur ce poste).
   Internet 30 € pas encore prélevé.
   Courses : prévu 400, dépensé 500 (dépassé de 100).
   Loisirs : prévu 100, dépensé 20 − remboursement 18 + chèque 40 pas encore encaissé = 42.
   Épargne prévue 200 : versé 50, retiré 150 (« puiser »), virement permanent de 100 vers le livret pas encore fait.

   Sur les comptes : 1 000 + 2 000 − 700 − (72,76 + 500 + 20 − 18) − (50 − 150) + 50 = 1 875,24
   Sans autre dépense : 1 875,24 − 210 (prélèvements) − 40 (chèque) − 100 (virement permanent) + 300 = 1 825,24
   Avec tout le prévu : 1 825,24 − 58 (reste Loisirs ; Courses dépassé = 0) − 50 (épargne : 200 − 50 − 100) = 1 717,24
   Usage : node tests/finmois.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }

const M = '2030-01';
const seed = {
  'config/main': {
    monthLabel: 'Janvier 2030', moisCle: M, report: {compte: 1000, especes: 50},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true},
              {id: 'r2', label: 'Prime', mode: 'compte', budget: 300, reel: 0, recu: false}],
    lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 700, reel: 700, paye: true},
             {id: 'l2', label: 'Électricité', type: 'fixe', budget: 180, reel: 0, paye: false},
             {id: 'l3', label: 'Internet', type: 'fixe', budget: 30, reel: 0, paye: false},
             {id: 'l4', label: 'Courses', type: 'variable', budget: 400, reel: 0},
             {id: 'l5', label: 'Loisirs', type: 'variable', budget: 100, reel: 0, dispensable: true},
             {id: 'l6', label: 'Épargne', type: 'epargne', budget: 200, reel: 0}],
    epargnes: [{id: 'e1', kind: 'livretA', label: 'Livret A', debut: 1000}],
    programmes: [{id: 'g1', de: 'compte', vers: 'ep:e1', montant: 100, jour: 28, note: 'Livret', actif: true}]
  },
  'depenses/a1': {mois: M, date: M + '-03', label: 'EDF ancien fournisseur', posteId: 'l2', montant: 72.76, paiement: 'carte', compte: 'compte'},
  'depenses/a2': {mois: M, date: M + '-04', label: 'Leclerc', posteId: 'l4', montant: 500, paiement: 'carte', compte: 'compte'},
  'depenses/a3': {mois: M, date: M + '-05', label: 'Cinéma', posteId: 'l5', montant: 20, paiement: 'carte', compte: 'compte'},
  'depenses/a4': {mois: M, date: M + '-06', label: 'Remboursement cinéma', posteId: 'l5', montant: -18, paiement: 'carte', compte: 'compte'},
  'depenses/a5': {mois: M, date: M + '-07', label: 'Concert', posteId: 'l5', montant: 40, paiement: 'cheque', compte: 'compte', cheque: {num: '123', encaisse: false}},
  'versements/v1': {mois: M, date: M + '-08', epId: 'e1', montant: 50, source: 'compte'},
  'versements/v2': {mois: M, date: M + '-09', epId: 'e1', montant: -150, source: 'compte'}
};

(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'finmois.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const p = await browser.newPage({viewport: {width: 390, height: 844}});
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(s => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0'); }, seed);
  await p.goto('file://' + page); await p.waitForTimeout(1500);

  const F = await p.evaluate(() => finsDeMois(totals()));
  const pres = (a, b) => Math.abs(a - b) < 0.005;
  verif('sur les comptes : 1 875,24 €', pres(F.total, 1875.24), F.total);
  verif('prélèvements pas encore cochés : 210 € (Électricité 180 + Internet 30)', pres(F.prelev, 210), F.prelev);
  verif('chèque pas encore encaissé : 40 €', pres(F.cheques, 40), F.cheques);
  verif('virement permanent vers le livret pas encore fait : 100 €', pres(F.prog, 100), F.prog);
  verif('revenus attendus : 300 €', pres(F.revenus, 300), F.revenus);
  verif('fin de mois sans autre dépense : 1 825,24 €', pres(F.finMois, 1825.24), F.finMois);
  verif('reste dans les catégories : 58 € (Courses dépassé ne retire rien à Loisirs)', pres(F.variables, 58), F.variables);
  verif('épargne encore à verser : 50 € (le retrait ne s\'ajoute pas, le virement permanent compte)', pres(F.epargne, 50), F.epargne);
  verif('fin de mois avec tout le prévu : 1 717,24 €', pres(F.finTout, 1717.24), F.finTout);

  /* affichage : onglet Mois */
  const txt = (await p.textContent('.solde-card')).replace(/\s/g, ' ');
  verif('onglet Mois : 1 825,24 € affiché', txt.includes('1 825,24'), txt.slice(0, 400));
  verif('onglet Mois : 1 717,24 € affiché', txt.includes('1 717,24'));
  await p.click('[data-aide="fin"]'); await p.waitForTimeout(300);
  const det = (await p.textContent('.fin-detail')).replace(/\s/g, ' ');
  verif('« Voir le calcul » : chaque ligne du calcul', ['1 875,24', '210,00', '40,00', '100,00', '300,00', '1 825,24', '58,00', '50,00', '1 717,24'].every(x => det.includes(x)), det);
  await p.screenshot({path: path.join(out, 'finmois.png'), fullPage: false});

  /* une fois le virement permanent fait et l'Électricité cochée, les fins de mois ne bougent pas
     (l'argent sort des comptes au lieu d'être « à venir ») */
  const F2 = await p.evaluate(() => {
    var pr = state.data.programmes[0];
    enregistrerMouvement({de: pr.de, vers: pr.vers, montant: pr.montant, date: state.data.moisCle + '-28', id: 'p' + pr.id + '_' + state.data.moisCle, auto: true});
    pr.dernierMois = state.data.moisCle;
    var l = state.data.lignes.find(function(x){ return x.id === 'l2'; }); l.paye = true; cocherMontant(l, true);
    return finsDeMois(totals());
  });
  verif('après le virement et le prélèvement : même fin de mois sans autre dépense', pres(F2.finMois, 1825.24), F2.finMois);
  verif('après le virement et le prélèvement : même fin de mois avec tout le prévu', pres(F2.finTout, 1717.24), F2.finTout);

  /* « Reste pour les dépenses variables » (21/12/2026) : chaque catégorie qui le fait baisser doit être visible,
     y compris une catégorie sans montant prévu (avant, elle n'apparaissait nulle part). */
  await p.evaluate(() => {
    state.data.lignes.push({id: 'l7', label: 'Canapé', type: 'variable', budget: 0, reel: 0});
    deps.add({date: state.data.moisCle + '-10', label: 'Canapé', posteId: 'l7', montant: 300, paiement: 'carte', compte: 'compte'});
    state.aide = null; render();
  });
  await p.waitForTimeout(400);
  const bloc = (await p.textContent('.reste-bloc')).replace(/\s/g, ' ');
  verif('reste : −342,00 € (prévu 500 − dépensé 842)', bloc.includes('−342,00') || bloc.includes('-342,00'), bloc.slice(0, 200));
  verif('liste : Canapé « rien de prévu » visible', bloc.includes('Canapé') && bloc.includes('rien de prévu'), bloc);
  verif('liste : Courses « dépassé de 100,00 € »', bloc.includes('dépassé de 100,00'), bloc);
  await p.click('[data-aide="reste"]'); await p.waitForTimeout(300);
  const det2 = (await p.textContent('.reste-bloc .fin-detail')).replace(/\s/g, ' ');
  verif('« Voir le détail » : prévu 500, dépensé 842, reste 342', det2.includes('500,00') && det2.includes('842,00') && det2.includes('342,00'), det2);
  await p.screenshot({path: path.join(out, 'reste.png'), fullPage: true});
  verif('« Mes postes ce mois » : Canapé (sans montant prévu) visible', (await p.textContent('[data-cw="postes"]')).includes('Canapé'));

  /* Préparer le mois suivant à tout moment (28/12/2026), et toujours proposé à la clôture */
  await p.click('[data-tab="details"]'); await p.waitForTimeout(300);
  verif('Détails : carte « Préparer le mois prochain » toujours là', !!(await p.$('[data-cw="prochain"]')));
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  verif('Bilan : bouton « Préparer Février 2030 »', ((await p.textContent('[data-goprochain]')) || '').includes('Février 2030'));
  await p.click('[data-goprochain]'); await p.waitForTimeout(400);
  verif('le bouton ouvre Détails avec la carte dépliée', await p.evaluate(() => state.tab === 'details' && !!document.querySelector('[data-cw="prochain"] [data-pn="lignes:l4"]')));
  await p.fill('[data-cw="prochain"] [data-pn="lignes:l4"]', '450'); await p.waitForTimeout(200);
  await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.waitForTimeout(500);
  verif('montant prévu enregistré pour février', await p.evaluate(() => state.data.prochain['2030-02'].lignes.l4 === 450), await p.evaluate(() => JSON.stringify(state.data.prochain)));
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.click('#closeMonthBtn'); await p.waitForTimeout(300);
  verif('à la clôture : « Préparez » propose le montant déjà saisi', await p.evaluate(() => { var i = document.querySelector('.close-panel [data-pn="lignes:l4"]'); return !!i && i.value.replace(',', '.').indexOf('450') === 0; }));

  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTOUT EST BON' : '\nDES VÉRIFICATIONS ONT ÉCHOUÉ');
  process.exit(ok ? 0 : 1);
})();
