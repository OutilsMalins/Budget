/* Préparer le mois prochain par catégorie principale, par sous-catégorie, ou les deux (30/12/2026).
   Donnée : prochain[AAAA-MM].groupes = {idCatégoriePrincipale: montant | 'somme'} ('somme' = plus de prévu pour toute la catégorie).
   Vérifie la saisie, les totaux de la carte, l'application à la clôture, la réouverture, « Reprendre les montants »,
   une catégorie principale sans fiche, les anciennes données, l'affichage à 375 et 1440 px.
   Usage : node tests/prevision.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2026-12', N = '2027-01', AUJ = '2026-12-14T10:00:00';
const seed = {
  'config/main': {monthLabel: 'Décembre 2026', moisCle: M, report: {compte: 1000, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
    lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 800, reel: 800, paye: true},
             {id: 'l2', label: 'Netflix', type: 'fixe', budget: 15, reel: 15, paye: true, groupe: 'Loisirs'},
             {id: 'l3', label: 'Ongles', type: 'variable', budget: 60, reel: 0, groupe: 'Loisirs'},
             {id: 'l4', label: 'Coiffeur', type: 'variable', budget: 0, reel: 0, groupe: 'Loisirs'},
             {id: 'l5', label: 'Courses', type: 'variable', budget: 400, reel: 0, groupe: 'Vie courante'},
             {id: 'l6', label: 'Pharmacie', type: 'variable', budget: 30, reel: 0, groupe: 'Vie courante'},
             {id: 'l7', label: 'Épargne', type: 'epargne', budget: 100, reel: 0}],
    groupes: [{id: 'g1', nom: 'Loisirs', budget: 200, dispensable: true}],
    epargnes: []},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Manucure', posteId: 'l3', montant: 45, paiement: 'carte', compte: 'compte'}
};
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'prevision.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  const p = await browser.newPage({viewport: {width: 375, height: 812}});
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(s => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0');
    localStorage.setItem('bc_demarrage_ferme', '1'); localStorage.setItem('bc_pdfauto', '0'); localStorage.setItem('bc_theme', 'k'); }, seed);
  await p.clock.setFixedTime(new Date(AUJ));
  await p.goto('file://' + page); await p.waitForTimeout(1200);
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  const ouvrir = async () => { await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300); await p.click('[data-goprochain]'); await p.waitForTimeout(400); };
  const remplir = async (sel, v) => { await p.fill(sel, v); await p.waitForTimeout(200); await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.waitForTimeout(700); };

  /* 1. la carte montre les catégories principales et leurs sous-catégories */
  await ouvrir();
  const carte = () => p.$eval('[data-cw="prochain"]', e => e.innerText.replace(/[\u202f\u00a0]/g, ' '));
  let c = await carte();
  verif('section « Catégories principales » présente', c.includes('Catégories principales'), c.slice(0, 300));
  const v = await p.$eval('[data-png="Loisirs"]', e => e.value);
  verif('Loisirs : le prévu de décembre (200) est proposé', v === '200', v);
  const ph = await p.$eval('[data-png="Vie courante"]', e => e.value + '|' + e.placeholder);
  verif('Vie courante (sans fiche) : case vide, total des sous-catégories en exemple (430)', ph === '|430', ph);
  const sous = await p.$$eval('[data-cw="prochain"] .pn-sous [data-pn]', x => x.map(y => y.getAttribute('data-pn')).join(' '));
  verif('sous-catégories rangées sous leur catégorie principale', ['l2','l3','l4','l5','l6'].every(id => sous.includes('lignes:' + id)), sous);
  const autres = await p.$$eval('[data-cw="prochain"] .pn-row:not(.pn-sous):not(.pn-gt) [data-pn^="lignes:"]', x => x.map(y => y.getAttribute('data-pn')).join(' '));
  verif('les autres catégories restent dans leur section (Loyer, Épargne) sans doublon', autres === 'lignes:l1 lignes:l7', autres);
  /* prévu total : Loyer 800 + Netflix 15 (prélèvement) + enveloppe Loisirs 185 + Courses 400 + Pharmacie 30 + Épargne 100 = 1530 */
  verif('total prévu du mois prochain = 1 530 € (comme ce mois-ci)', c.includes('1 530'), c.slice(0, 400));

  /* 2. prévu pour toute la catégorie */
  await remplir('[data-png="Loisirs"]', '300');
  let d = await D();
  verif('Loisirs 300 € enregistré dans prochain.' + N + '.groupes', d['config/main'].prochain[N].groupes.g1 === 300, JSON.stringify(d['config/main'].prochain));
  c = await carte();
  verif('total prévu = 1 630 € avec Loisirs à 300 €', c.includes('1 630'), c.slice(0, 400));
  verif('le prévu de décembre ne change pas', d['config/main'].groupes[0].budget === 200);

  /* 3. prévu par sous-catégorie, en même temps */
  await remplir('[data-cw="prochain"] [data-pn="lignes:l5"]', '450');
  d = await D();
  verif('Courses 450 € préparé pour janvier', d['config/main'].prochain[N].lignes.l5 === 450);
  /* 4. une catégorie principale sans fiche : la fiche est créée, le prévu enregistré */
  await remplir('[data-png="Vie courante"]', '500');
  d = await D();
  const vc = (d['config/main'].groupes || []).find(g => g.nom === 'Vie courante');
  verif('Vie courante : fiche créée (sans prévu ce mois-ci) et 500 € pour janvier', vc && vc.budget == null && d['config/main'].prochain[N].groupes[vc.id] === 500, JSON.stringify(d['config/main'].groupes));
  c = await carte();
  /* 800 + 15 + (300-15) + 500 + 100 = 1700 */
  verif('total prévu = 1 700 € (Vie courante compte pour 500 €)', c.includes('1 700'), c.slice(0, 400));

  /* 5. « Ne plus fixer de prévu pour toute la catégorie » */
  await p.click('[data-pngsans="Loisirs"]'); await p.waitForTimeout(500);
  d = await D();
  verif('Loisirs : « somme » enregistré', d['config/main'].prochain[N].groupes.g1 === 'somme');
  verif('la case Loisirs est vide, avec le total des sous-catégories en exemple', (await p.$eval('[data-png="Loisirs"]', e => e.value + '|' + e.placeholder)) === '|75');
  await remplir('[data-png="Loisirs"]', '250');

  /* 6. clôture : tout est appliqué */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.click('#closeMonthBtn'); await p.waitForTimeout(300);
  const pan = txt(await p.textContent('.close-panel'));
  verif('à la clôture : « Les montants préparés pour Janvier 2027 seront appliqués »', pan.includes('seront appliqués'), pan.slice(0, 400));
  verif('à la clôture : le prévu de Loisirs (250) est proposé', (await p.$eval('.close-panel [data-png="Loisirs"]', e => e.value)) === '250');
  await p.click('#confirmCloseBtn'); await p.waitForTimeout(1500);
  d = await D();
  let C = d['config/main'];
  const g1 = C.groupes.find(g => g.id === 'g1'), g2 = C.groupes.find(g => g.nom === 'Vie courante');
  verif('janvier : Loisirs 250 €, Vie courante 500 €, Courses 450 €', C.moisCle === N && g1.budget === 250 && g2.budget === 500 && C.lignes.find(l => l.id === 'l5').budget === 450, JSON.stringify(C.groupes));
  verif('archive de décembre : Loisirs gardé à 200 €', d['mois/' + M].snapshot.groupes.find(g => g.id === 'g1').budget === 200);

  /* 7. réouverture : décembre revient, les montants de janvier sont gardés pour plus tard */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-hist': true}); render(); }); await p.waitForTimeout(200);
  await p.click('[data-rouvrir="' + M + '"]'); await p.waitForTimeout(200);
  await p.click('[data-rouvrirok="' + M + '"]'); await p.waitForTimeout(1000);
  d = await D(); C = d['config/main'];
  const vc2 = C.groupes.find(g => g.nom === 'Vie courante');
  verif('réouverture : Loisirs redevient 200 €, Vie courante sans prévu', C.moisCle === M && C.groupes.find(g => g.id === 'g1').budget === 200 && vc2.budget == null, JSON.stringify(C.groupes));
  verif('réouverture : janvier garde Loisirs 250 et Vie courante 500', C.prochain[N].groupes.g1 === 250 && C.prochain[N].groupes[vc2.id] === 500, JSON.stringify(C.prochain[N]));

  /* 8. « Reprendre les montants de décembre » efface aussi les catégories principales */
  await ouvrir();
  await p.click('#pnReset'); await p.waitForTimeout(500);
  d = await D(); C = d['config/main'];
  verif('« Reprendre » : plus rien de préparé (catégories principales comprises)', Object.values(C.prochain[N].groupes).every(x => x == null) && Object.values(C.prochain[N].lignes).every(x => x == null), JSON.stringify(C.prochain[N]));
  verif('« Reprendre » : le bouton disparaît', !(await p.$('#pnReset')));

  /* 9. anciennes données : prochain sans « groupes » */
  await p.evaluate(() => state.db.doc('config/main').update({prochain: {'2027-01': {lignes: {l1: 850}, revenus: {}}}})); await p.waitForTimeout(500);
  await p.evaluate(() => render()); await p.waitForTimeout(300);
  verif('anciennes données : la carte s\'affiche, Loyer 850 proposé', (await p.$eval('[data-cw="prochain"] [data-pn="lignes:l1"]', e => e.value)) === '850');

  /* 10. affichage */
  for(const w of [375, 1440]){
    await p.setViewportSize({width: w, height: 900}); await p.waitForTimeout(300);
    const deb = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    verif('pas de débordement à ' + w + ' px', deb <= 0, deb);
    await p.$eval('[data-cw="prochain"]', e => e.scrollIntoView());
    await (await p.$('[data-cw="prochain"]')).screenshot({path: path.join(out, 'prevision-' + w + '.png')});
  }
  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTout est bon.' : '\nAu moins un échec.');
  process.exit(ok ? 0 : 1);
})();
