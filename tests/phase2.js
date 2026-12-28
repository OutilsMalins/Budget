/* Corrections de la « phase 2 » (28/12/2026), chacune vérifiée dans le navigateur :
   1 double clôture, 2 deux téléphones, 3 montants « 1.234,56 », 4 suppression d'une catégorie qui a des dépenses,
   5 enregistrement refusé, 6 « Pour bien démarrer », 7 message de fin de mois, 8 archive, 9 gros montant,
   10-11 noms, 12-14 affichage, 15 historique.
   Usage : node tests/phase2.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }

const M = '2030-01';
function seed(){
  return {
    'config/main': {
      monthLabel: 'Janvier 2030', moisCle: M, report: {compte: 1000, especes: 50},
      comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
      revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
      lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 700, reel: 0, paye: false},
               {id: 'l4', label: 'Courses', type: 'variable', budget: 400, reel: 0},
               {id: 'l5', label: 'Loisirs', type: 'variable', budget: 100, reel: 0, dispensable: true},
               {id: 'l7', label: '📦 Autre', type: 'variable', budget: 50, reel: 0},
               {id: 'l6', label: 'Épargne', type: 'epargne', budget: 200, reel: 0}],
      epargnes: [{id: 'e1', kind: 'livretA', label: 'Livret A', debut: 1000}]
    },
    'depenses/a1': {mois: M, date: M + '-04', label: 'Leclerc', posteId: 'l4', montant: 500, paiement: 'carte', compte: 'compte'},
    'depenses/a2': {mois: M, date: M + '-05', label: 'Cinéma', posteId: 'l5', montant: 20, paiement: 'carte', compte: 'compte'},
    'depenses/a3': {mois: M, date: M + '-06', label: 'Bowling', posteId: 'l5', montant: 25, paiement: 'carte', compte: 'compte'},
    'mois/2029-12': {id: '2029-12', label: 'Décembre 2029', closedAt: '2030-01-01T00:00:00Z', totals: {revenus: 2000, depenses: 900}, bilan: [], snapshot: {revenus: [], lignes: []}}
  };
}

(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const fichier = path.join(out, 'phase2.html');
  fs.writeFileSync(fichier, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  async function ouvrir(s, w, h){
    const p = await browser.newPage({viewport: {width: w || 390, height: h || 844}});
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(x => { window.__initStore = x; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0'); localStorage.setItem('bc_sons', '0'); }, s);
    await p.goto('file://' + fichier); await p.waitForTimeout(1300);
    return p;
  }
  const store = (p, k) => p.evaluate(k => JSON.parse(JSON.stringify(window.__store.docs[k] || null)), k);

  /* 1. double appui sur « Confirmer la clôture » */
  let p = await ouvrir(seed());
  await p.evaluate(() => { state.tab = 'bilan'; render(); });
  await p.click('#closeMonthBtn'); await p.waitForTimeout(200);
  await p.evaluate(() => { var b = document.getElementById('confirmCloseBtn'); b.click(); b.click(); doCloseMonth(); });
  verif('1. bouton bloqué pendant la clôture', await p.evaluate(() => { var b = document.getElementById('confirmCloseBtn'); return !b || b.disabled; }));
  await p.waitForTimeout(1500);
  const cfg1 = await store(p, 'config/main');
  verif('1. trois appuis = une seule clôture (février, pas mars)', cfg1.moisCle === '2030-02', cfg1.moisCle);
  await p.close();

  /* 2. deux téléphones : l'autre coche le loyer et ajoute un poste, celui-ci change le prévu des courses et supprime « Autre » */
  p = await ouvrir(seed());
  await p.evaluate(() => {
    var c = window.__store.docs['config/main'], L = JSON.parse(JSON.stringify(c.lignes));
    L[0].paye = true; L[0].reel = 700; L.push({id: 'lx', label: 'Cadeaux', type: 'variable', budget: 60, reel: 0});
    c.lignes = L;   /* écrit par l'autre téléphone, pas encore reçu ici */
  });
  await p.evaluate(() => {
    state.data.lignes.find(x => x.id === 'l4').budget = 450;
    state.data.lignes = state.data.lignes.filter(x => x.id !== 'l7');
    persist(true, ['lignes']);
  });
  await p.waitForTimeout(800);
  let L = (await store(p, 'config/main')).lignes;
  verif('2. la case cochée par l\'autre téléphone est gardée', L.find(x => x.id === 'l1').paye === true);
  verif('2. le poste ajouté par l\'autre téléphone est gardé', !!L.find(x => x.id === 'lx'));
  verif('2. le prévu modifié ici est enregistré (450)', L.find(x => x.id === 'l4').budget === 450);
  verif('2. le poste supprimé ici reste supprimé', !L.find(x => x.id === 'l7'));
  verif('2. l\'écran montre aussi la modification de l\'autre téléphone', await p.evaluate(() => state.data.lignes.find(x => x.id === 'l1').paye === true && !!state.data.lignes.find(x => x.id === 'lx')));
  /* sans modification ailleurs : écriture inchangée (ordre gardé) */
  await p.evaluate(() => { var a = state.data.lignes; a.unshift(a.pop()); persist(true, ['lignes']); });
  await p.waitForTimeout(600);
  L = (await store(p, 'config/main')).lignes;
  verif('2. sans changement ailleurs, la liste est écrite telle quelle', L[0].id === 'lx', L.map(x => x.id).join(','));
  /* 5. enregistrement refusé : un message s'affiche */
  await p.evaluate(() => {
    var vrai = state.db.doc;
    state.db.doc = function(c){ var r = vrai.call(state.db, c); if(c === 'config/main') r.update = function(){ return Promise.reject({code: 'permission-denied'}); }; return r; };
    state.data.lignes[0].budget = 1; persist(true, ['lignes']);
  });
  await p.waitForTimeout(500);
  verif('5. écriture refusée → message « Pas enregistré »', await p.evaluate(() => /Pas enregistré/.test(document.body.innerText)));
  await p.close();

  /* 3. montants et 9. gros montant */
  p = await ouvrir(seed());
  const montants = await p.evaluate(() => ['12,50', '12.50', '1 234,56', '1.234,56', '1,234.56', '1.234.567', '-45', 'abc'].map(parseAmount));
  verif('3. lecture des montants', JSON.stringify(montants) === JSON.stringify([12.5, 12.5, 1234.56, 1234.56, 1234.56, 1234567, -45, 0]), montants.join(' | '));
  await p.evaluate(() => { state.tab = 'ajout'; state.addMode = 'carte'; render(); });
  await p.fill('#qaLabel', 'Télé'); await p.fill('#qaMontant', '1.234,56'); await p.selectOption('#qaPoste', 'l7'); await p.click('#qaAdd'); await p.waitForTimeout(400);
  verif('3. « 1.234,56 » enregistré 1 234,56 €', await p.evaluate(() => (deps.docs.find(x => x.label === 'Télé') || {}).montant) === 1234.56);
  await p.fill('#qaLabel', 'Faute de frappe'); await p.fill('#qaMontant', '45000'); await p.click('#qaAdd'); await p.waitForTimeout(400);
  verif('9. 45 000 € (plus que les revenus prévus) : pas ajouté au 1er appui', await p.evaluate(() => !deps.docs.some(x => x.montant === 45000)));
  verif('9. … et un message le dit', await p.evaluate(() => /Montant élevé/.test(document.body.innerText)));
  await p.click('#qaAdd'); await p.waitForTimeout(400);
  verif('9. 2ᵉ appui : ajouté', await p.evaluate(() => deps.docs.some(x => x.montant === 45000)));
  await p.close();

  /* 4. supprimer une catégorie qui a des dépenses */
  p = await ouvrir(seed());
  await p.evaluate(() => { state.tab = 'details'; state.sec = Object.assign(state.sec || {}, {'b-postes': true}); render(); });
  await p.click('[data-posteouvrir="l5"]'); await p.waitForTimeout(200);   /* fiche réduite (phase 2b) : la corbeille est derrière « ⋯ » */
  await p.click('[data-del="l:l5"]'); await p.waitForTimeout(200);
  const q = await p.evaluate(() => { var e = document.querySelector('.del-poste'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  verif('4. la confirmation dit combien de dépenses sont dans le poste', /2 dépenses de ce mois \(45,00\s€\)/.test(q), q);
  verif('4. « Autre » proposé par défaut', await p.$eval('#delPosteVers', s => s.value) === 'l7');
  await p.click('[data-delok="l:l5"]'); await p.waitForTimeout(600);
  verif('4. dépenses déplacées vers « Autre »', (await store(p, 'depenses/a2')).posteId === 'l7' && (await store(p, 'depenses/a3')).posteId === 'l7');
  verif('4. poste supprimé, rien « sans catégorie »', await p.evaluate(() => !state.data.lignes.find(x => x.id === 'l5') && totals().horsPoste === 0), await p.evaluate(() => totals().horsPoste));
  /* 10-11. noms */
  const txt = await p.evaluate(() => document.getElementById('app').innerText);
  verif('10. carte « Préparer Février 2030 » dans Détails', /Préparer Février 2030/.test(txt));
  verif('11. filtres « Prélèvements » et « Courantes »', /Prélèvements \(\d\)/.test(txt) && /Courantes \(\d\)/.test(txt));
  verif('11. plus de « Prévisionnel » ni de « Variable » à l\'écran', !/Prévisionnel|Variables? \(/.test(txt));
  /* 12. le réel d'un prélèvement n'est plus coupé (téléphone) */
  await p.setViewportSize({width: 375, height: 812}); await p.evaluate(() => render()); await p.waitForTimeout(300);
  await p.click('[data-paye="l1"]'); await p.waitForTimeout(400);
  const wReel = await p.evaluate(() => { var i = document.querySelector('[data-reel-for="l1"]'); return i ? Math.round(i.getBoundingClientRect().width) : 0; });
  verif('12. champ « réel » d\'un prélèvement assez large à 375 px (≥ 60 px)', wReel >= 60, wReel);
  /* 13. ⚙ à côté du titre dans Bilan */
  await p.evaluate(() => { state.tab = 'bilan'; render(); window.scrollTo(0, 0); }); await p.waitForTimeout(300);
  const yy = await p.evaluate(() => [document.querySelector('.hero-droite').getBoundingClientRect().top, document.querySelector('.hero-actions').getBoundingClientRect().top]);
  verif('13. bouton ⚙ au-dessus des boutons Clôturer / Préparer', yy[0] < yy[1], yy.join(' / '));
  /* 8. archive : deux confirmations */
  await p.evaluate(() => { state.armedDelete = 'm:2029-12'; state.sec = Object.assign(state.sec || {}, {'b-hist': true}); render(); });
  verif('8. 1ʳᵉ confirmation : dit ce qui sera perdu', await p.evaluate(() => /Son bilan et son PDF seront perdus/.test(document.body.innerText)));
  await p.click('[data-delarm2="2029-12"]'); await p.waitForTimeout(200);
  verif('8. 2ᵉ confirmation avant d\'effacer', await p.evaluate(() => /Dernière confirmation/.test(document.body.innerText)) && !!(await store(p, 'mois/2029-12')));
  await p.click('[data-delok="m:2029-12"]'); await p.waitForTimeout(400);
  verif('8. archive effacée après la 2ᵉ confirmation', !(await store(p, 'mois/2029-12')));
  /* 7. message « surplus » (dernière semaine du mois, catégorie dépassée) */
  const sug = await p.evaluate(() => { window.joursRestants = function(){ return {etat: 'courant', restants: 3, ecoules: 28, total: 31}; }; return suggestions(totals()).filter(x => x.k === 'surplus').map(x => x.txt).join(''); });
  verif('7. le message dit d\'où vient le chiffre et signale la catégorie dépassée', /Même en dépensant tout ce qui reste de prévu/.test(sug) && /déjà dépassé/.test(sug), sug);
  await p.close();

  /* 6. « Pour bien démarrer » (budget neuf, aucun mois clôturé) */
  const neuf = {'config/main': {monthLabel: 'Janvier 2030', moisCle: M, report: {compte: 0, especes: 0},
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 0, reel: 0, recu: false}],
    lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 0, reel: 0, paye: false}, {id: 'l4', label: 'Courses', type: 'variable', budget: 0, reel: 0}],
    epargnes: []}};
  p = await ouvrir(neuf, 375, 812);
  verif('6. carte « Pour bien démarrer » (0/3) sur Mois', await p.evaluate(() => /Pour bien démarrer\s*\(0\/3\)/.test(document.body.innerText)), await p.evaluate(() => (document.querySelector('.demarrage h3')||{}).innerText));
  await p.fill('#demSolde', '1 250,00'); await p.click('#demSoldeOk'); await p.waitForTimeout(400);
  verif('6. solde du compte : 1 250 €', await p.evaluate(() => Math.abs(totals().totalComptes - 1250) < 0.01), await p.evaluate(() => totals().totalComptes));
  await p.fill('#demRevenu', '1900'); await p.click('#demRevenuPas'); await p.waitForTimeout(400);
  verif('6. revenu prévu : 1 900 €', (await store(p, 'config/main')).revenus[0].budget === 1900);
  verif('6. 2/3', await p.evaluate(() => /Pour bien démarrer\s*\(2\/3\)/.test(document.body.innerText)));
  await p.click('[data-remplir]'); await p.waitForTimeout(400);
  verif('6. « Remplir mes catégories » ouvre la page « Mes montants prévus » sur Mois', await p.evaluate(() => state.tab === 'saisie' && !!document.querySelector('#remplirCard')));
  await p.fill('[data-rp="l4"]', '300'); await p.waitForTimeout(600);
  await p.click('#remplirOk'); await p.waitForTimeout(300);
  verif('6. la carte disparaît une fois les 3 étapes faites', await p.evaluate(() => !document.querySelector('.demarrage')));
  await p.close();

  /* 14. ordinateur : onglets groupés sous l'appli */
  p = await ouvrir(seed(), 1440, 900);
  const xs = await p.evaluate(() => [...document.querySelectorAll('.tabbar .tab-btn, .tabbar .tab-add, .tabbar > *')].map(b => b.getBoundingClientRect()).filter(r => r.width > 0).map(r => [Math.round(r.left), Math.round(r.right)]));
  const gauche = Math.min(...xs.map(x => x[0])), droite = Math.max(...xs.map(x => x[1]));
  verif('14. onglets entre 330 et 1110 px à 1440 px de large', gauche >= 330 && droite <= 1110, gauche + ' → ' + droite);
  await p.close();

  /* 15. historique : 240 mois */
  verif('15. historique lu sur 240 mois', /collection\('mois'\)\.orderBy\('id','desc'\)\.limit\(240\)/.test(src));

  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTOUT EST BON' : '\nDES VÉRIFICATIONS ONT ÉCHOUÉ');
  process.exit(ok ? 0 : 1);
})();
