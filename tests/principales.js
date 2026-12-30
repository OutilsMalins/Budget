/* Catégories principales avec leur propre prévu (30/12/2026).
   Ex. « Loisirs » = Netflix (prélèvement 15 €) + Ongles (prévu 60 €) + Coiffeur (rien de prévu) ; on fixe 200 € pour toute la catégorie.
   Vérifie les chiffres (reste à dépenser, totaux, enveloppe = 200 − 15 = 185 €), l'écran Mois, Détails, besoin/envie
   réglé pour toute la catégorie, « Mes montants prévus », la clôture (archive + PDF), la réouverture, le retrait,
   les anciennes données sans catégorie principale, le bouton besoin/envie des dépenses rangé dans les fonctions avancées.
   Usage : node tests/principales.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2026-12', AUJ = '2026-12-14T10:00:00';
const proche = (a, b) => Math.abs(a - b) < 0.005;
const seed = {
  'config/main': {monthLabel: 'Décembre 2026', moisCle: M, report: {compte: 1000, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
    lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 800, reel: 800, paye: true},
             {id: 'l2', label: 'Netflix', type: 'fixe', budget: 15, reel: 15, paye: true, groupe: 'Loisirs'},
             {id: 'l3', label: 'Ongles', type: 'variable', budget: 60, reel: 0, groupe: 'Loisirs'},
             {id: 'l4', label: 'Coiffeur', type: 'variable', budget: 0, reel: 0, groupe: 'Loisirs'},
             {id: 'l5', label: 'Courses', type: 'variable', budget: 400, reel: 0},
             {id: 'l6', label: 'Épargne', type: 'epargne', budget: 100, reel: 0}],
    epargnes: []},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Manucure', posteId: 'l3', montant: 45, paiement: 'carte', compte: 'compte'},
  'depenses/a2': {mois: M, date: M + '-05', label: 'Coupe', posteId: 'l4', montant: 20, paiement: 'carte', compte: 'compte'},
  'depenses/a3': {mois: M, date: M + '-06', label: 'Leclerc', posteId: 'l5', montant: 150, paiement: 'carte', compte: 'compte'}
};
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'principales.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  const p = await browser.newPage({viewport: {width: 375, height: 812}});
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(s => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0');
    localStorage.setItem('bc_demarrage_ferme', '1'); localStorage.setItem('bc_pdfauto', '0'); localStorage.setItem('bc_cahier', '1'); localStorage.setItem('bc_theme', 'k');
    localStorage.setItem('bc_sort', 'groupe'); }, seed);
  await p.clock.setFixedTime(new Date(AUJ));
  await p.goto('file://' + page); await p.waitForTimeout(1200);
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  const T = () => p.evaluate(() => { const t = totals(); return {varB: t.varB, varR: t.varR, fixeB: t.fixeB, sortiesB: t.sortiesB, reste: t.varB - t.varR - (t.horsPoste||0)}; });
  async function details(){
    await p.click('[data-tab="details"]'); await p.waitForTimeout(250);
    await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-postes': true}); state.posteOuvert = null; render(); }); await p.waitForTimeout(200);
  }
  async function regler(nom, budget, nature){
    await details();
    await p.click('[data-grpedit="' + nom + '"]'); await p.waitForTimeout(200);
    if(budget != null) await p.fill('#grpBudget', budget);
    if(nature != null) await p.selectOption('#grpNature', nature);
    await p.click('#grpRenommer'); await p.waitForTimeout(400);
  }

  /* 0. anciennes données : rien de changé tant qu'on ne fixe pas de prévu */
  let t = await T();
  verif('sans prévu de catégorie : courantes prévues = 60 + 0 + 400 = 460 €', proche(t.varB, 460), t.varB);
  verif('reste à dépenser = 460 − (45 + 20 + 150) = 245 €', proche(t.reste, 245), t.reste);
  verif('anciennes données : aucune liste « groupes » écrite', !('groupes' in (await D())['config/main']));

  /* 1. fixer 200 € pour toute la catégorie « Loisirs » */
  await regler('Loisirs', '200', null);
  const rec = (await D())['config/main'].groupes;
  verif('enregistré : Loisirs, prévu 200 €', Array.isArray(rec) && rec.length === 1 && rec[0].nom === 'Loisirs' && rec[0].budget === 200 && rec[0].dispensable === null, JSON.stringify(rec));
  t = await T();
  verif('enveloppe des courantes de Loisirs = 200 − 15 (Netflix) = 185 € ; courantes prévues = 185 + 400 = 585 €', proche(t.varB, 585), t.varB);
  verif('prélèvements inchangés : 800 + 15 = 815 €', proche(t.fixeB, 815), t.fixeB);
  verif('total prévu = 815 + 585 + 100 (épargne) = 1 500 €', proche(t.sortiesB, 1500), t.sortiesB);
  verif('reste à dépenser = 585 − 215 = 370 €', proche(t.reste, 370), t.reste);
  verif('aucune ligne calculée enregistrée dans les catégories', !(await D())['config/main'].lignes.some(l => String(l.id).startsWith('g:') || l.pseudo));

  /* 2. Détails */
  await details();
  const tete = txt(await p.textContent('#postesTable tr.grp-tete'));
  verif('Détails : Loisirs · prévu 200,00 €, réel 80,00 € (15 + 45 + 20), reste +120,00 €', tete.includes('Loisirs') && tete.includes('200,00 €') && tete.includes('80,00 €') && tete.includes('+120,00 €') && tete.includes('3 sous-catégories'), tete);
  verif('Détails : message « prévu fixé pour toute la catégorie »', tete.includes('Prévu fixé pour toute la catégorie'));
  const resteCoiffeur = txt(await p.$eval('[data-posteouvrir="l4"]', b => b.closest('tr').querySelector('td[data-l="Reste"]').textContent));
  verif('Coiffeur (rien de prévu) : pas de reste négatif, juste « — »', resteCoiffeur === '—', resteCoiffeur);
  const resteOngles = txt(await p.$eval('[data-posteouvrir="l3"]', b => b.closest('tr').querySelector('td[data-l="Reste"]').textContent));
  verif('Ongles (60 € prévus, indicatif) : reste +15,00 € affiché', resteOngles === '+15,00 €', resteOngles);

  /* 3. écran Mois */
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);
  let pm = await p.$$eval('.pm-liste > li', li => li.map(x => x.textContent.replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim()));
  verif('Mois : Loisirs en une ligne, 65,00 € / 185,00 €, reste 120,00 €', pm.some(x => x.startsWith('Loisirs (2)') && x.includes('65,00 € / 185,00 €') && x.includes('reste 120,00 €')), JSON.stringify(pm));
  verif('Mois : ni Ongles ni Coiffeur en ligne séparée', !pm.some(x => x.startsWith('Ongles') || x.startsWith('Coiffeur')));
  await p.click('[data-pmgrp="Loisirs"]'); await p.waitForTimeout(250);
  pm = await p.$$eval('.pm-liste > li', li => li.map(x => x.textContent.replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim()));
  verif('Mois déplié : Ongles 45,00 € / 60,00 €, Coiffeur 20,00 € sans « rien de prévu »', pm.some(x => x.startsWith('Ongles') && x.includes('45,00 € / 60,00 €')) && pm.some(x => x.startsWith('Coiffeur') && x.includes('20,00 €') && !x.includes('rien de prévu') && !x.includes('/')), JSON.stringify(pm));
  const alertes = await p.evaluate(() => etatPostesVariables().map(x => x.l.label + ':' + x.budget));
  verif('suivi des dépassements : l\'enveloppe Loisirs (185 €), pas Coiffeur', alertes.includes('Loisirs:185') && !alertes.some(x => x.startsWith('Coiffeur')), alertes.join(','));

  /* 4. besoin / envie pour toute la catégorie */
  await regler('Loisirs', null, 'envie');
  let L = (await D())['config/main'].lignes;
  verif('« Envie pour toutes » : Netflix, Ongles, Coiffeur passent en envie', ['l2', 'l3', 'l4'].every(id => L.find(l => l.id === id).dispensable === true) && !L.find(l => l.id === 'l5').dispensable);
  verif('le réglage est gardé sur la catégorie principale', (await D())['config/main'].groupes[0].dispensable === true);
  verif('le prévu de 200 € est gardé', (await D())['config/main'].groupes[0].budget === 200);
  await details();
  await p.click('[data-posteouvrir="l5"]'); await p.waitForTimeout(150);
  if(await p.$('[data-grpsel-for="l5"]')){ await p.selectOption('[data-grpsel-for="l5"]', '__nouveau'); await p.waitForTimeout(200); } await p.fill('[data-groupe-for="l5"]', 'loisirs'); await p.$eval('[data-groupe-for="l5"]', el => el.dispatchEvent(new Event('change'))); await p.waitForTimeout(400);
  L = (await D())['config/main'].lignes;
  verif('Courses rejoint Loisirs : elle prend « envie » et la bonne orthographe', L.find(l => l.id === 'l5').dispensable === true && L.find(l => l.id === 'l5').groupe === 'Loisirs');
  t = await T();
  verif('Courses dans l\'enveloppe : courantes prévues = 200 − 15 = 185 € (le prévu de Courses devient indicatif)', proche(t.varB, 185), t.varB);
  await details(); await p.click('[data-posteouvrir="l5"]'); await p.waitForTimeout(150);
  await p.selectOption('[data-grpsel-for="l5"]', ''); await p.waitForTimeout(400);
  t = await T();
  verif('Courses ressort : de nouveau 185 + 400 = 585 €', proche(t.varB, 585), t.varB);
  await p.evaluate(() => { const l = state.data.lignes.find(x => x.id === 'l5'); l.dispensable = false; persist(true, ['lignes']); render(); });

  /* 5. ＋ Ajouter : besoin / envie de chaque dépense seulement avec les fonctions avancées */
  await p.click('[data-tab="ajout"]'); await p.waitForTimeout(300);
  verif('＋ Ajouter : pas de bouton Besoin/Envie par défaut', !(await p.$('#qaNature')));
  await p.evaluate(() => { localStorage.setItem('bc_avance', '1'); render(); }); await p.waitForTimeout(200);
  verif('＋ Ajouter : bouton présent avec les fonctions avancées', !!(await p.$('#qaNature')));
  await p.evaluate(() => { localStorage.setItem('bc_avance', '0'); render(); }); await p.waitForTimeout(200);

  /* 6. « Mes montants prévus » : une ligne pour la catégorie principale */
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(200);
  await p.evaluate(() => { state.remplir = true; render(); }); await p.waitForTimeout(300);
  const rpIds = await p.$$eval('[data-rp]', x => x.map(y => y.getAttribute('data-rp') + '=' + y.value));
  verif('Mes montants prévus : Loisirs (200) à la place d\'Ongles et Coiffeur ; Netflix reste à part', rpIds.some(x => /^g:.+=200$/.test(x)) && !rpIds.some(x => x.startsWith('l3=') || x.startsWith('l4=')) && rpIds.some(x => x.startsWith('l2=')), rpIds.join(' '));
  const gid = rpIds.find(x => x.startsWith('g:')).split('=')[0];
  await p.fill('[data-rp="' + gid + '"]', '250'); await p.waitForTimeout(900);
  t = await T();
  verif('Mes montants prévus : 250 € → enveloppe 235 €, courantes 635 €', proche(t.varB, 635) && (await D())['config/main'].groupes[0].budget === 250, t.varB);
  await p.evaluate(() => { state.remplir = false; render(); });

  /* 7. Bilan, clôture, archive, PDF */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-groupes': true, 'b-bilan': true}); render(); }); await p.waitForTimeout(200);
  const bil = txt(await p.textContent('table.grp-bilan'));
  verif('Bilan « Par catégorie principale » : Loisirs prévu 250,00 €, réel 80,00 €', bil.includes('Loisirs (3)') && bil.includes('250,00 €') && bil.includes('80,00 €'), bil);
  await p.click('#closeMonthBtn'); await p.waitForTimeout(300);
  await p.click('#confirmCloseBtn'); await p.waitForTimeout(1500);
  const docs = await D(), arch = docs['mois/2026-12'];
  verif('archive : la catégorie principale et son prévu sont gardés', arch && Array.isArray(arch.snapshot.groupes) && arch.snapshot.groupes[0].budget === 250);
  verif('archive : dépenses courantes prévues = 235 + 400 = 635 €', arch && proche(arch.totals.depensesPrevu - 815, 635), arch && arch.totals.depensesPrevu);
  const pdf = await p.evaluate(() => { const D = donneesMois(state.history.find(h => h.id === '2026-12')); const g = D.groupes.find(x => x.t === 'Dépenses courantes');
    return {b: g.b, coif: g.items.find(i => i.label === 'Coiffeur'), pg: D.parGroupe}; });
  verif('PDF : dépenses courantes prévues 635 €, Coiffeur sans écart, Loisirs 250 €', proche(pdf.b, 635) && pdf.coif && pdf.coif.ec === null && pdf.pg[0].b === 250, JSON.stringify(pdf));
  const bA = await p.evaluate(() => bilanFromArchive(state.history.find(h => h.id === '2026-12')).map(x => x.txt).join(' | '));
  verif('bilan archivé : Coiffeur n\'est pas « en dépassement »', !bA.includes('Coiffeur'), bA.slice(0, 300));
  verif('nouveau mois : la catégorie principale garde son prévu', docs['config/main'].moisCle === '2027-01' && docs['config/main'].groupes[0].budget === 250);

  /* 8. réouverture : le prévu du mois rouvert revient */
  await p.evaluate(() => { state.data.groupes[0].budget = 999; persist(true, ['groupes']); render(); }); await p.waitForTimeout(300);
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-hist': true}); render(); }); await p.waitForTimeout(200);
  await p.click('[data-rouvrir="2026-12"]'); await p.waitForTimeout(200);
  await p.click('[data-rouvrirok="2026-12"]'); await p.waitForTimeout(1000);
  verif('réouverture : le prévu de Loisirs redevient 250 €', await p.evaluate(() => state.data.moisCle === '2026-12' && state.data.groupes[0].budget === 250));

  /* 9. retirer la catégorie principale */
  await details();
  await p.click('[data-grpedit="Loisirs"]'); await p.waitForTimeout(200);
  await p.click('#grpDefaire'); await p.waitForTimeout(200); await p.click('#grpDefaire'); await p.waitForTimeout(400);
  const C = (await D())['config/main'];
  verif('retirer : plus de catégorie principale, sous-catégories gardées', C.groupes.length === 0 && C.lignes.length === 6 && !C.lignes.some(l => 'groupe' in l));
  t = await T();
  verif('retirer : retour au calcul d\'avant (60 + 0 + 400 = 460 €)', proche(t.varB, 460), t.varB);

  /* 9 bis. l'autre téléphone : une catégorie principale changée ailleurs arrive ici */
  await p.evaluate(() => { const L = JSON.parse(JSON.stringify(state.data.lignes)); L.forEach(l => { if(['l3','l4'].includes(l.id)) l.groupe = 'Loisirs'; });
    return state.db.doc('config/main').update({lignes: L, groupes: [{id: 'g7', nom: 'Loisirs', budget: 100, dispensable: null}]}); });
  await p.waitForTimeout(500);
  t = await T();
  verif('autre téléphone : le prévu de 100 € arrive ici (100 + 400 = 500 €)', proche(t.varB, 500) && (await p.evaluate(() => state.data.groupes.length === 1 && state.data.groupes[0].budget === 100)), t.varB);

  /* 10. affichage, erreurs, boucle */
  await p.evaluate(() => { state.data.lignes.forEach(l => { if(['l2','l3','l4'].includes(l.id)) l.groupe = 'Loisirs'; }); state.data.groupes = [{id: 'g9', nom: 'Loisirs', budget: 200, dispensable: true}]; state.grpEdit = 'Loisirs'; persist(true, ['lignes', 'groupes']); render(); });
  await details(); await p.evaluate(() => { state.grpEdit = 'Loisirs'; state.posteOuvert = 'l4'; render(); }); await p.waitForTimeout(200);
  for(const W of [375, 1440]){
    await p.setViewportSize({width: W, height: 900}); await p.waitForTimeout(300);
    const large = await p.evaluate(() => document.documentElement.scrollWidth);
    verif('Détails : rien ne dépasse à ' + W + ' px', large <= W, large);
    await p.screenshot({path: path.join(out, 'principales-details-' + W + '.png'), fullPage: true});
  }
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);
  for(const W of [375, 1440]){
    await p.setViewportSize({width: W, height: 900}); await p.waitForTimeout(300);
    const large = await p.evaluate(() => document.documentElement.scrollWidth);
    verif('Mois : rien ne dépasse à ' + W + ' px', large <= W, large);
    await p.screenshot({path: path.join(out, 'principales-mois-' + W + '.png'), fullPage: true});
  }
  await p.evaluate(() => { window.__nR = 0; const r = window.render; window.render = function(){ window.__nR++; return r.apply(this, arguments); }; });
  await p.waitForTimeout(1500);
  verif('0 rendu en 1,5 s sans rien toucher', (await p.evaluate(() => window.__nR)) === 0);
  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(ok ? 'Tout est bon.' : 'Des vérifications ont échoué.');
  process.exit(ok ? 0 : 1);
})();
