/* « Mes catégories » (31/12/2026) : un seul endroit pour ajouter, renommer, déplacer et supprimer
   catégories principales et sous-catégories (bouton en haut de Détails, « Gérer mes catégories » sur Mois, question dans « ? »).
   Aussi : « Ranger dans » (liste) dans « ⋯ » d'une catégorie, toujours là.
   Même donnée qu'avant : lignes[].groupe (texte) et groupes[]. Usage : node tests/categories.js */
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
    lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 800, reel: 800, paye: true},
             {id: 'l3', label: 'Ongles', type: 'variable', budget: 60, reel: 0, groupe: 'Loisirs'},
             {id: 'l4', label: 'Coiffeur', type: 'variable', budget: 30, reel: 0, groupe: 'Loisirs'},
             {id: 'l5', label: 'Courses', type: 'variable', budget: 400, reel: 0, groupe: 'Vie courante'},
             {id: 'l6', label: 'Pharmacie', type: 'variable', budget: 30, reel: 0},
             {id: 'l7', label: 'Épargne', type: 'epargne', budget: 100, reel: 0}],
    groupes: [{id: 'g1', nom: 'Loisirs', budget: null, dispensable: true}],
    epargnes: []},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Manucure', posteId: 'l3', montant: 45, paiement: 'carte', compte: 'compte'}
};
const sansGroupe = {'config/main': Object.assign({}, seed['config/main'], {groupes: [],
  lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 800, reel: 800, paye: true}, {id: 'l5', label: 'Courses', type: 'variable', budget: 400, reel: 0}]})};
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'categories.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  async function ouvrir(s, W){
    const p = await browser.newPage({viewport: {width: W, height: 900}});
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(x => { window.__initStore = x; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0');
      localStorage.setItem('bc_demarrage_ferme', '1'); localStorage.setItem('bc_theme', 'm'); localStorage.setItem('bc_astuce_details', '1'); }, s);
    await p.clock.setFixedTime(new Date(AUJ));
    await p.goto('file://' + page); await p.waitForTimeout(1200);
    return p;
  }
  const L = async p => (await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs))))['config/main'].lignes;
  const deborde = p => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  const liste = async p => { await p.evaluate(() => { state.tab = 'details'; state.mesCat = false; state.sec['b-postes'] = true; render(); }); await p.waitForTimeout(400); };
  const mesCat = async p => { await p.evaluate(() => allerVers('categories')); await p.waitForTimeout(400); };
  const toastTxt = p => p.$eval('.toast.show', e => e.textContent).catch(() => '');

  let p = await ouvrir(seed, 375);
  /* entrées */
  verif('Mois : bouton « Gérer mes catégories »', !!(await p.$('[data-cw="postes"] [data-allera="categories"]')));
  await p.click('[data-cw="postes"] [data-allera="categories"]'); await p.waitForTimeout(400);
  verif('… qui ouvre la page « Mes catégories »', await p.evaluate(() => state.tab === 'details' && !!document.querySelector('.mescat')));
  await p.click('#mcRetour'); await p.waitForTimeout(300);
  verif('« ‹ Retour » revient à Détails', await p.evaluate(() => !document.querySelector('.mescat') && !!document.getElementById('mcOuvrir')));
  verif('Détails : « 🗂️ Mes catégories » est tout en haut', await p.evaluate(() => { const b = document.getElementById('mcOuvrir'), c = document.querySelector('#app .card'); return !!b && !!c && (b.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }));
  verif('les ajouts du 30/12 sont retirés de la liste (bouton du haut, « Ajouter ici », phrase)', await p.evaluate(() => { state.sec['b-postes'] = true; state.sortMode = 'groupe'; render(); return !document.querySelector('[data-addcat], [data-addici], .cat-aide'); }));
  await p.evaluate(() => { state.sortMode = 'type'; render(); });
  await p.click('#mcOuvrir'); await p.waitForTimeout(300);
  /* contenu */
  const grp = await p.$$eval('[data-mcgnom]', x => x.map(e => e.value).join('|'));
  verif('les catégories principales : Loisirs, Vie courante', grp === 'Loisirs|Vie courante', grp);
  const sousL = await p.$$eval('[data-mcg="Loisirs"] [data-mclabel]', x => x.map(e => e.value).join('|'));
  verif('Loisirs contient Ongles et Coiffeur', sousL === 'Ongles|Coiffeur', sousL);
  const sans = await p.$$eval('.mc-sans [data-mclabel]', x => x.map(e => e.value).join('|'));
  verif('« Sans catégorie principale » : Loyer, Pharmacie, Épargne', sans === 'Loyer|Pharmacie|Épargne', sans);
  verif('l\'épargne ne se déplace pas (pas de « Déplacer… »)', !(await p.$('[data-mcdep="l7"]')));
  /* ajouter une sous-catégorie */
  await p.click('[data-mcajout="Loisirs"]'); await p.waitForTimeout(300);
  verif('« ＋ Ajouter une sous-catégorie » ouvre un champ prêt à taper', await p.evaluate(() => document.activeElement && document.activeElement.id === 'mcAjoutNom'));
  await p.click('#mcAjoutOk'); await p.waitForTimeout(200);
  const n0 = (await L(p)).length;
  verif('nom vide : rien n\'est créé', (await L(p)).length === n0);
  await p.fill('#mcAjoutNom', 'loisirs'); await p.click('#mcAjoutOk'); await p.waitForTimeout(300);
  verif('refusé : une sous-catégorie du nom de sa catégorie principale', (await L(p)).length === n0);
  await p.fill('#mcAjoutNom', 'Cinéma'); await p.press('#mcAjoutNom', 'Enter'); await p.waitForTimeout(400);
  let LL = await L(p), nv = LL[LL.length - 1];
  verif('« Cinéma » ajoutée dans Loisirs (courante, « envie » comme Loisirs)', LL.length === n0 + 1 && nv.groupe === 'Loisirs' && nv.type === 'variable' && nv.dispensable === true && /Cinéma/.test(nv.label), JSON.stringify(nv));
  verif('… et visible dans Loisirs', (await p.$$eval('[data-mcg="Loisirs"] [data-mclabel]', x => x.map(e => e.value))).some(v => /Cinéma/.test(v)));
  await p.click('[data-mcajout="Vie courante"]'); await p.fill('#mcAjoutNom', 'courses'); await p.click('#mcAjoutOk'); await p.waitForTimeout(300);
  verif('refusé : une catégorie qui existe déjà', (await L(p)).length === n0 + 1 && /existe déjà/.test(await toastTxt(p)));
  await p.click('[data-mcnon]'); await p.waitForTimeout(200);
  /* ajouter une catégorie seule */
  await p.click('[data-mcajout="__sans__"]'); await p.fill('#mcAjoutNom', 'Cadeaux'); await p.click('#mcAjoutOk'); await p.waitForTimeout(400);
  LL = await L(p); nv = LL[LL.length - 1];
  verif('« ＋ Ajouter une catégorie » (sans catégorie principale)', /Cadeaux/.test(nv.label) && !nv.groupe, JSON.stringify(nv));
  /* ajouter une catégorie principale */
  await p.click('#mcNouvGrp'); await p.waitForTimeout(300);
  verif('« ＋ Ajouter une catégorie principale » : deux champs (nom + première sous-catégorie)', await p.isVisible('#mcGrpNom') && await p.isVisible('#mcGrpSous'));
  await p.fill('#mcGrpNom', 'Maison'); await p.click('#mcGrpOk'); await p.waitForTimeout(300);
  verif('sans sous-catégorie : refusé, avec l\'explication', /ne peut pas rester vide/.test(await toastTxt(p)) && !(await L(p)).some(l => l.groupe === 'Maison'));
  await p.fill('#mcGrpSous', 'Bricolage'); await p.click('#mcGrpOk'); await p.waitForTimeout(400);
  verif('« Maison » créée avec « Bricolage »', (await L(p)).some(l => l.groupe === 'Maison' && /Bricolage/.test(l.label)));
  verif('… et affichée', (await p.$$eval('[data-mcgnom]', x => x.map(e => e.value))).indexOf('Maison') > -1);
  /* renommer */
  await p.fill('[data-mclabel="l6"]', 'Médecin'); await p.$eval('[data-mclabel="l6"]', e => e.dispatchEvent(new Event('change'))); await p.waitForTimeout(300);
  verif('renommer une catégorie (touchez le nom)', (await L(p)).find(l => l.id === 'l6').label === 'Médecin');
  await p.fill('[data-mclabel="l3"]', 'Loisirs'); await p.$eval('[data-mclabel="l3"]', e => e.dispatchEvent(new Event('change'))); await p.waitForTimeout(300);
  verif('refusé : renommer une sous-catégorie comme sa catégorie principale', (await L(p)).find(l => l.id === 'l3').label === 'Ongles' && (await p.$eval('[data-mclabel="l3"]', e => e.value)) === 'Ongles');
  await p.fill('[data-mcgnom="Loisirs"]', 'Plaisirs'); await p.$eval('[data-mcgnom="Loisirs"]', e => e.dispatchEvent(new Event('change'))); await p.waitForTimeout(400);
  let cfg = (await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs))))['config/main'];
  verif('renommer une catégorie principale : ses sous-catégories suivent, son réglage aussi', cfg.lignes.filter(l => l.groupe === 'Plaisirs').length === 3 && !cfg.lignes.some(l => l.groupe === 'Loisirs') && cfg.groupes.some(g => g.id === 'g1' && g.nom === 'Plaisirs'), JSON.stringify(cfg.groupes));
  /* déplacer */
  const opts = await p.$$eval('[data-mcdep="l5"] option', x => x.map(o => o.value).join('|'));
  verif('« Déplacer… » propose les autres catégories principales, « Sans », « Nouvelle »', opts === '|Maison|Plaisirs|__aucune__|__nouveau__', opts);
  await p.selectOption('[data-mcdep="l5"]', 'Plaisirs'); await p.waitForTimeout(400);
  let c5 = (await L(p)).find(l => l.id === 'l5');
  verif('déplacer Courses vers Plaisirs (prend « envie »)', c5.groupe === 'Plaisirs' && c5.dispensable === true, JSON.stringify(c5));
  verif('un message le confirme', /est maintenant dans « Plaisirs »/.test(await toastTxt(p)));
  verif('« Vie courante » n\'a plus de sous-catégorie : elle disparaît de la liste', (await p.$$eval('[data-mcgnom]', x => x.map(e => e.value))).indexOf('Vie courante') < 0);
  await p.selectOption('[data-mcdep="l5"]', '__aucune__'); await p.waitForTimeout(400);
  verif('« Vers Sans catégorie principale »', !('groupe' in (await L(p)).find(l => l.id === 'l5')));
  await p.selectOption('[data-mcdep="l6"]', '__nouveau__'); await p.waitForTimeout(300);
  verif('« Nouvelle catégorie principale » ouvre un champ prêt à taper', await p.evaluate(() => document.activeElement && document.activeElement.id === 'mcNouvNom'));
  await p.fill('#mcNouvNom', 'médecin'); await p.click('#mcNouvOk'); await p.waitForTimeout(300);
  verif('refusé : même nom que la catégorie', !(await L(p)).find(l => l.id === 'l6').groupe);
  await p.fill('#mcNouvNom', 'Santé'); await p.click('#mcNouvOk'); await p.waitForTimeout(400);
  verif('Médecin est rangée dans la nouvelle « Santé »', (await L(p)).find(l => l.id === 'l6').groupe === 'Santé');
  /* supprimer une sous-catégorie qui a une dépense */
  await p.click('[data-del="l:l3"]'); await p.waitForTimeout(300);
  verif('🗑 d\'une catégorie avec une dépense : demande vers où déplacer la dépense', /1 dépense/.test(await p.$eval('.mc-conf', e => e.textContent)) && !!(await p.$('#delPosteVers')));
  await p.selectOption('#delPosteVers', 'l4'); await p.click('[data-delok="l:l3"]'); await p.waitForTimeout(400);
  let docs = await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  verif('Ongles supprimée, sa dépense passe dans Coiffeur', !docs['config/main'].lignes.some(l => l.id === 'l3') && docs['depenses/a1'] && docs['depenses/a1'].posteId === 'l4', JSON.stringify(docs['depenses/a1']));
  verif('on reste sur la page « Mes catégories »', !!(await p.$('.mescat')));
  /* supprimer une catégorie principale */
  await p.click('[data-mcgsup="Plaisirs"]'); await p.waitForTimeout(300);
  verif('🗑 d\'une catégorie principale : explique que les sous-catégories restent', /restent, avec leurs dépenses/.test(await p.$eval('.mc-conf', e => e.textContent)));
  await p.click('[data-mcnon]'); await p.waitForTimeout(200);
  verif('« Non » : rien ne change', (await L(p)).filter(l => l.groupe === 'Plaisirs').length === 2);
  await p.click('[data-mcgsup="Plaisirs"]'); await p.click('[data-mcgsupok="Plaisirs"]'); await p.waitForTimeout(400);
  cfg = (await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs))))['config/main'];
  verif('« Plaisirs » supprimée : Coiffeur et Cinéma gardés, sans catégorie principale', !cfg.lignes.some(l => l.groupe === 'Plaisirs') && cfg.lignes.some(l => l.id === 'l4') && cfg.lignes.some(l => /Cinéma/.test(l.label)) && !cfg.groupes.some(g => g.id === 'g1'));
  verif('375 px : rien ne déborde', !(await deborde(p)));
  verif('0 rendu en 1,5 s sans rien toucher', await p.evaluate(async () => { let n = 0; const r = window.render; window.render = function(){ n++; return r.apply(this, arguments); }; await new Promise(f => setTimeout(f, 1500)); window.render = r; return n === 0; }));
  /* changer d'onglet quitte la page */
  await p.click('nav [data-tab="saisie"]'); await p.waitForTimeout(300); await p.click('nav [data-tab="details"]'); await p.waitForTimeout(300);
  verif('changer d\'onglet referme la page', !(await p.$('.mescat')) && !!(await p.$('#mcOuvrir')));
  /* « Comment faire… ? » */
  await p.click('.hero-aide'); await p.waitForTimeout(300);
  verif('« ? » : question « Ajouter, renommer, déplacer ou supprimer une catégorie »', /Ajouter, renommer, déplacer ou supprimer une catégorie/.test(await p.$eval('#legalPane', e => e.textContent)));
  await p.evaluate(() => { state.tab = 'saisie'; }); await p.click('#legalPane [data-aidego="categories"]'); await p.waitForTimeout(400);
  verif('son bouton ouvre « Mes catégories »', await p.evaluate(() => state.tab === 'details' && !!document.querySelector('.mescat')));
  await p.close();

  /* « Ranger dans » (dans « ⋯ ») toujours là */
  p = await ouvrir(seed, 375);
  await liste(p); await p.evaluate(() => { state.posteOuvert = 'l5'; render(); }); await p.waitForTimeout(200);
  const optsR = await p.$$eval('[data-grpsel-for="l5"] option', x => x.map(o => o.value));
  verif('« ⋯ » → « Ranger dans » toujours là', optsR.join('|') === '|Loisirs|Vie courante|__nouveau', optsR.join('|'));
  await p.selectOption('[data-grpsel-for="l5"]', 'Loisirs'); await p.waitForTimeout(400);
  verif('… et range toujours', (await L(p)).find(l => l.id === 'l5').groupe === 'Loisirs');
  await p.close();

  /* anciennes données sans catégorie principale */
  p = await ouvrir(sansGroupe, 375);
  await mesCat(p);
  verif('sans catégorie principale : une seule liste « Mes catégories »', txt(await p.$eval('.mc-gh-sans', e => e.textContent)) === 'Mes catégories' && (await p.$$('[data-mclabel]')).length === 2);
  await p.click('#mcNouvGrp'); await p.fill('#mcGrpNom', 'Vie courante'); await p.fill('#mcGrpSous', 'Pharmacie'); await p.click('#mcGrpOk'); await p.waitForTimeout(400);
  verif('… et la première catégorie principale se crée', (await L(p)).some(l => l.groupe === 'Vie courante'));
  await p.close();

  /* 1440 px */
  p = await ouvrir(seed, 1440);
  await mesCat(p);
  verif('1440 px : rien ne déborde, la page s\'affiche', !(await deborde(p)) && await p.isVisible('#mcNouvGrp'));
  await p.close();

  verif('aucune erreur JavaScript', !errors.length, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTout est bon.' : '\nDES VÉRIFICATIONS ONT ÉCHOUÉ');
  process.exit(ok ? 0 : 1);
})();
