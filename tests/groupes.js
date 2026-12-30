/* Groupes de catégories (29/12/2026) : ex. Netflix (prélèvement) + Amazon Prime (courante) = « Abonnements ».
   Vérifie : le champ Groupe, l'orthographe reprise (pas de doublon), les totaux du groupe, le repli, les filtres
   qui restent, ＋ Ajouter, le Bilan, le PDF (données), la clôture qui garde les groupes, renommer, défaire,
   les anciennes données sans groupe, pas d'erreur, pas de boucle de rendu, rien qui dépasse à 375 px.
   Usage : node tests/groupes.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2026-12', AUJ = '2026-12-14T10:00:00';
const seed = {
  'config/main': {monthLabel: 'Décembre 2026', moisCle: M, report: {compte: 1000, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
    lignes: [{id: 'l1', label: 'Netflix', type: 'fixe', budget: 15, reel: 15, paye: true},
             {id: 'l2', label: 'Amazon Prime', type: 'variable', budget: 7, reel: 0},
             {id: 'l3', label: 'Courses', type: 'variable', budget: 400, reel: 0},
             {id: 'l4', label: 'Livret A', type: 'epargne', budget: 50, reel: 0}],
    epargnes: []},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Prime Video', posteId: 'l2', montant: 6.99, paiement: 'carte', compte: 'compte'},
  'depenses/a2': {mois: M, date: M + '-04', label: 'Leclerc', posteId: 'l3', montant: 150, paiement: 'carte', compte: 'compte'},
  /* ancien mois clôturé, sans aucun groupe (données d'avant) */
  'mois/2026-11': {id: '2026-11', label: 'Novembre 2026', closedAt: '2026-11-30T20:00:00.000Z',
    totals: {revenus: 2000, depenses: 300, epargneVerse: 0, investVerse: 0},
    snapshot: {lignes: [{id: 'l1', label: 'Netflix', type: 'fixe', budget: 15, reel: 15, paye: true}, {id: 'l3', label: 'Courses', type: 'variable', budget: 400, reel: 0}],
      revenus: [{id: 'r1', label: 'Salaire', budget: 2000, reel: 2000, recu: true}],
      achats: [{id: 'z1', date: '2026-11-05', label: 'Leclerc', posteId: 'l3', montant: 285, paiement: 'carte', compte: 'compte'}], epargnes: []}}
};
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'groupes.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  const p = await browser.newPage({viewport: {width: 375, height: 812}});
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(s => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0');
    localStorage.setItem('bc_demarrage_ferme', '1'); localStorage.setItem('bc_pdfauto', '0'); localStorage.setItem('bc_cahier', '1'); localStorage.setItem('bc_theme', 'k'); }, seed);
  await p.clock.setFixedTime(new Date(AUJ));
  await p.goto('file://' + page); await p.waitForTimeout(1200);
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  const lig = async id => (await D())['config/main'].lignes.find(l => l.id === id);
  async function details(){
    await p.click('[data-tab="details"]'); await p.waitForTimeout(250);
    await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-postes': true}); render(); }); await p.waitForTimeout(200);
  }
  async function groupe(id, valeur){
    const champ = (await p.$('[data-grpsel-for="' + id + '"]')) ? '[data-grpsel-for="' + id + '"]' : '[data-groupe-for="' + id + '"]';
    if(!(await p.$(champ)) || !(await p.isVisible(champ))){ await p.click('[data-posteouvrir="' + id + '"]'); await p.waitForTimeout(150); }
    if(await p.$('[data-grpsel-for="' + id + '"]')){
      if(valeur === ''){ await p.selectOption('[data-grpsel-for="' + id + '"]', ''); await p.waitForTimeout(400); return; }
      await p.selectOption('[data-grpsel-for="' + id + '"]', '__nouveau'); await p.waitForTimeout(200);
    }
    await p.fill('[data-groupe-for="' + id + '"]', valeur);
    await p.$eval('[data-groupe-for="' + id + '"]', el => el.dispatchEvent(new Event('change')));
    await p.waitForTimeout(400);
  }

  /* 1. créer le premier groupe */
  await details();
  verif('tri « Par groupe » proposé', await p.$$eval('#sortSelect option', o => o.some(x => x.value === 'groupe')));
  verif('épargne : pas de champ Groupe', !(await p.$('[data-groupe-for="l4"]')));
  await groupe('l1', '  Abonnements ');
  verif('Netflix enregistré dans « Abonnements » (espaces retirés)', (await lig('l1')).groupe === 'Abonnements', JSON.stringify(await lig('l1')));
  verif('premier groupe : le tri passe à « Par groupe »', await p.evaluate(() => state.sortMode === 'groupe' && localStorage.getItem('bc_sort') === 'groupe'));
  await groupe('l2', 'abonnements');
  verif('« abonnements » tapé en minuscules : même groupe, pas de doublon', (await lig('l2')).groupe === 'Abonnements' && (await p.evaluate(() => groupesListe().length)) === 1);
  const D1 = await D();
  verif('Courses (sans groupe) : aucun renseignement ajouté', !('groupe' in D1['config/main'].lignes.find(l => l.id === 'l3')));
  verif('aucune dépense modifiée', D1['depenses/a1'].posteId === 'l2' && D1['depenses/a2'].posteId === 'l3' && Object.keys(D1).filter(k => k.startsWith('depenses/')).length === 2);

  /* 2. affichage par groupe */
  await p.evaluate(() => { state.posteOuvert = null; render(); }); await p.waitForTimeout(150);
  const tetes = await p.$$eval('#postesTable tr.grp-tete', t => t.map(x => x.textContent.replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim()));
  verif('titre « Abonnements · 2 sous-catégories » puis « Autres catégories »', tetes.length === 2 && tetes[0].includes('Abonnements') && tetes[0].includes('2 sous-catégories') && tetes[1].includes('Autres catégories'), JSON.stringify(tetes));
  verif('total du groupe : prévu 22,00 €, réel 21,99 €, reste +0,01 €', tetes[0].includes('22,00 €') && tetes[0].includes('21,99 €') && tetes[0].includes('+0,01 €'), tetes[0]);
  const ordre = await p.$$eval('#postesTable [data-posteouvrir]', b => b.map(x => x.getAttribute('data-posteouvrir')));
  verif('Netflix et Amazon rangés sous leur groupe, les autres ensuite', ordre.join(',') === 'l1,l2,l3,l4', ordre.join(','));

  /* 3. replier */
  await p.click('[data-grpplier="Abonnements"]'); await p.waitForTimeout(200);
  const ordre2 = await p.$$eval('#postesTable [data-posteouvrir]', b => b.map(x => x.getAttribute('data-posteouvrir')));
  verif('groupe replié : seul son total reste visible', ordre2.join(',') === 'l3,l4' && !!(await p.$('[data-grpplier="Abonnements"][aria-expanded="false"]')), ordre2.join(','));
  verif('repli retenu sur cet appareil', await p.evaluate(() => JSON.parse(localStorage.getItem('bc_grp_plies')).abonnements === 1));
  await p.click('[data-grpplier="Abonnements"]'); await p.waitForTimeout(200);
  verif('groupe déplié', (await p.$$('#postesTable [data-posteouvrir]')).length === 4);

  /* 4. les filtres restent */
  await p.click('[data-filter="fixe"]'); await p.waitForTimeout(200);
  const f = await p.$$eval('#postesTable [data-posteouvrir]', b => b.map(x => x.getAttribute('data-posteouvrir')));
  const tf = txt(await p.textContent('#postesTable tr.grp-tete'));
  verif('filtre « Prélèvements » : seulement Netflix, total du groupe 15,00 €', f.join(',') === 'l1' && tf.includes('15,00 €'), f.join(',') + ' / ' + tf);
  await p.click('[data-filter="all"]'); await p.waitForTimeout(200);
  await p.selectOption('#sortSelect', 'nom'); await p.waitForTimeout(200);
  verif('autre tri choisi : plus de titres de groupe', !(await p.$('#postesTable tr.grp-tete')));
  await p.selectOption('#sortSelect', 'groupe'); await p.waitForTimeout(200);

  /* 5. ＋ Ajouter */
  await p.click('[data-tab="ajout"]'); await p.waitForTimeout(300);
  const og = await p.$$eval('#qaPoste optgroup', g => g.map(x => x.label + ':' + Array.from(x.querySelectorAll('option')).map(o => o.textContent).join('|')));
  verif('＋ Ajouter : Netflix et Amazon Prime ensemble sous « Abonnements »', og[0].startsWith('Abonnements:') && og[0].split(':')[1].split('|').sort().join('|') === 'Amazon Prime|Netflix' && og.some(x => x.startsWith('Dépenses courantes:Courses')), JSON.stringify(og));

  /* 6. Bilan */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-groupes': true}); render(); }); await p.waitForTimeout(200);
  const bil = txt(await p.textContent('table.grp-bilan'));
  verif('Bilan : « Par groupe » avec Abonnements 22,00 € / 21,99 €', bil.includes('Abonnements (2)') && bil.includes('22,00 €') && bil.includes('21,99 €'), bil);
  const pdfNov = await p.evaluate(() => donneesMois(state.history.find(h => h.id === '2026-11')).parGroupe.length);
  verif('ancien mois sans groupe : lu sans erreur, pas de tableau « Par groupe »', pdfNov === 0, pdfNov);

  /* 7. clôture : les groupes suivent */
  await p.click('#closeMonthBtn'); await p.waitForTimeout(300);
  await p.click('#confirmCloseBtn'); await p.waitForTimeout(1500);
  const D2 = await D();
  const arch = D2['mois/2026-12'];
  verif('mois clôturé : les groupes sont dans l\'archive', arch && arch.snapshot.lignes.find(l => l.id === 'l1').groupe === 'Abonnements', arch ? '' : 'pas d\'archive');
  verif('nouveau mois : les catégories gardent leur groupe', D2['config/main'].moisCle === '2027-01' && D2['config/main'].lignes.filter(l => l.groupe === 'Abonnements').length === 2, D2['config/main'].moisCle);
  const pg = await p.evaluate(() => donneesMois(state.history.find(h => h.id === '2026-12')).parGroupe);
  verif('PDF du mois clôturé : Abonnements prévu 22 €, réel 21,99 €', pg.length === 1 && pg[0].nom === 'Abonnements' && Math.abs(pg[0].b - 22) < 0.005 && Math.abs(pg[0].r - 21.99) < 0.005, JSON.stringify(pg));

  /* 8. renommer, puis défaire */
  await details();
  await p.click('[data-grpedit="Abonnements"]'); await p.waitForTimeout(200);
  verif('« ⋯ » du groupe : nom modifiable, renommer, défaire', !!(await p.$('#grpNom')) && !!(await p.$('#grpRenommer')) && !!(await p.$('#grpDefaire')));
  await p.fill('#grpNom', 'Streaming'); await p.click('#grpRenommer'); await p.waitForTimeout(400);
  let L = (await D())['config/main'].lignes;
  verif('renommer : les 2 catégories passent dans « Streaming »', L.filter(l => l.groupe === 'Streaming').length === 2 && !L.some(l => l.groupe === 'Abonnements'));
  await p.click('[data-grpedit="Streaming"]'); await p.waitForTimeout(200);
  await p.click('#grpDefaire'); await p.waitForTimeout(300);
  L = (await D())['config/main'].lignes;
  verif('défaire : une confirmation est demandée d\'abord (rien n\'est changé)', L.filter(l => l.groupe === 'Streaming').length === 2 && (await p.textContent('#grpDefaire')).includes('Confirmer'));
  await p.click('#grpDefaire'); await p.waitForTimeout(400);
  L = (await D())['config/main'].lignes;
  verif('défaire : catégories gardées, sans groupe', L.length === 4 && !L.some(l => 'groupe' in l), JSON.stringify(L.map(l => l.label + ':' + l.groupe)));

  /* 9. vider le champ = plus de groupe */
  await groupe('l3', 'Maison'); await groupe('l3', '');
  verif('champ vidé : le renseignement est retiré', !('groupe' in (await lig('l3'))));

  /* 10. écran Mois : un groupe = une ligne avec le total, dépliable */
  await groupe('l2', 'Loisirs'); await groupe('l3', 'Loisirs');
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);
  const lignesMois = () => p.$$eval('.pm-liste > li', li => li.map(x => x.className + ':' + x.textContent.replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim()));
  let pm = await lignesMois();
  verif('Mois : « Loisirs (2) » en une seule ligne, total 0,00 € / 407,00 €', pm.length === 1 && pm[0].includes('Loisirs (2)') && pm[0].includes('407,00 €'), JSON.stringify(pm));
  await p.click('[data-pmgrp="Loisirs"]'); await p.waitForTimeout(250);
  pm = await lignesMois();
  verif('Mois : toucher le groupe montre Courses et Amazon Prime dessous', pm.length === 3 && pm[1].includes('pm-membre') && pm.slice(1).some(x => x.includes('Courses')) && pm.slice(1).some(x => x.includes('Amazon')), JSON.stringify(pm));
  verif('Mois : groupe déplié retenu, bouton annoncé « déplié »', (await p.evaluate(() => JSON.parse(localStorage.getItem('bc_pm_grp')).loisirs === 1)) && !!(await p.$('[data-pmgrp="Loisirs"][aria-expanded="true"]')));
  await p.click('[data-pmgrp="Loisirs"]'); await p.waitForTimeout(250);
  verif('Mois : replié à nouveau', (await p.$$('.pm-liste > li')).length === 1);
  await details(); await groupe('l3', '');
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);
  pm = await lignesMois();
  verif('Mois : groupe d\'une seule catégorie = ligne normale à son nom', pm.length === 2 && !(await p.$('[data-pmgrp]')) && pm.some(x => x.includes(':Amazon Prime')), JSON.stringify(pm));

  /* 11. téléphone, ordinateur, erreurs, boucle */
  await details();
  await groupe('l1', 'Abonnements'); await groupe('l2', 'Abonnements');
  await p.evaluate(() => { state.posteOuvert = 'l2'; render(); }); await p.waitForTimeout(200);
  for(const W of [375, 1440]){
    await p.setViewportSize({width: W, height: 900}); await p.waitForTimeout(300);
    const large = await p.evaluate(() => document.documentElement.scrollWidth);
    verif('rien ne dépasse à ' + W + ' px', large <= W, large);
    await p.screenshot({path: path.join(out, 'groupes-' + W + '.png'), fullPage: true});
  }
  await p.evaluate(() => { window.__nR = 0; const r = window.render; window.render = function(){ window.__nR++; return r.apply(this, arguments); }; });
  await p.waitForTimeout(1500);
  verif('0 rendu en 1,5 s sans rien toucher', (await p.evaluate(() => window.__nR)) === 0);
  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(ok ? 'Tout est bon.' : 'Des vérifications ont échoué.');
  process.exit(ok ? 0 : 1);
})();
