/* Gérer ses catégories sans chercher (30/12/2026) : « ＋ Ajouter une catégorie » en haut de la liste,
   « Ranger dans » = une liste des catégories principales (+ « Nouvelle catégorie principale… »), « ＋ Ajouter ici »
   sous chaque catégorie principale, question dans « ? » et bouton « Gérer mes catégories » sur Mois.
   Même donnée qu'avant : lignes[].groupe (texte). Usage : node tests/categories.js */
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
  const liste = async p => { await p.evaluate(() => allerVers('categories')); await p.waitForTimeout(400); };

  let p = await ouvrir(seed, 375);
  /* 4. Mois → « Gérer mes catégories » */
  verif('Mois : bouton « Gérer mes catégories »', !!(await p.$('[data-cw="postes"] [data-allera="categories"]')));
  await p.click('[data-cw="postes"] [data-allera="categories"]'); await p.waitForTimeout(400);
  verif('… qui ouvre Détails avec la liste des catégories dépliée', await p.evaluate(() => state.tab === 'details' && !!document.querySelector('[data-sec="b-postes"][open]')));
  /* 1. bouton en haut */
  const avant = await p.evaluate(() => { const b = document.querySelector('[data-cw="postes"] [data-addcat]'), t = document.getElementById('postesTable'); return !!b && !!t && (b.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; });
  verif('« ＋ Ajouter une catégorie » au-dessus de la liste', avant);
  verif('le bouton du bas dit « catégorie », plus « poste »', txt(await p.$eval('#addRowBtn', e => e.textContent)) === '+ Ajouter une catégorie');
  verif('une phrase dit comment renommer et ranger', /touchez son nom/.test(await p.$eval('.cat-aide', e => e.textContent)));
  const n0 = (await L(p)).length;
  await p.click('[data-addcat]'); await p.waitForTimeout(400);
  let LL = await L(p), nv = LL[LL.length - 1];
  verif('une catégorie courante est ajoutée, sa fiche ouverte, son nom prêt à taper', LL.length === n0 + 1 && nv.type === 'variable' && await p.evaluate(id => state.posteOuvert === id && document.activeElement && document.activeElement.getAttribute('data-label-for') === id, nv.id), JSON.stringify(nv));
  /* 2. « Ranger dans » */
  await p.evaluate(() => { state.posteOuvert = 'l5'; render(); }); await p.waitForTimeout(200);
  const opts = await p.$$eval('[data-grpsel-for="l5"] option', x => x.map(o => o.value));
  verif('« Ranger dans » propose Aucune, Loisirs, Vie courante, Nouvelle', opts.join('|') === '|Loisirs|Vie courante|__nouveau', opts.join('|'));
  verif('… et montre la catégorie principale actuelle', (await p.$eval('[data-grpsel-for="l5"]', e => e.value)) === 'Vie courante');
  await p.selectOption('[data-grpsel-for="l5"]', 'Loisirs'); await p.waitForTimeout(400);
  LL = await L(p); let c5 = LL.find(l => l.id === 'l5');
  verif('déplacer Courses de Vie courante vers Loisirs (prend « envie » de Loisirs)', c5.groupe === 'Loisirs' && c5.dispensable === true, JSON.stringify(c5));
  verif('un message le confirme', /est rangée dans « Loisirs »/.test(await p.$eval('.toast.show', e => e.textContent).catch(() => '')));
  await p.selectOption('[data-grpsel-for="l5"]', ''); await p.waitForTimeout(400);
  verif('« Aucune » la sort de sa catégorie principale', !('groupe' in (await L(p)).find(l => l.id === 'l5')));
  await p.evaluate(() => { state.posteOuvert = 'l6'; render(); }); await p.waitForTimeout(200);
  verif('pas de champ à taper tant qu\'on n\'a pas choisi « Nouvelle »', !(await p.$('[data-groupe-for="l6"]')));
  await p.selectOption('[data-grpsel-for="l6"]', '__nouveau'); await p.waitForTimeout(300);
  verif('« Nouvelle catégorie principale » ouvre le champ, prêt à taper', await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-groupe-for') === 'l6'));
  await p.fill('[data-groupe-for="l6"]', 'Santé'); await p.click('[data-grpnouvok="l6"]'); await p.waitForTimeout(400);
  verif('« OK » : Pharmacie est rangée dans la nouvelle « Santé »', (await L(p)).find(l => l.id === 'l6').groupe === 'Santé');
  verif('« Santé » apparaît dans la liste des autres catégories', (await p.evaluate(() => { state.posteOuvert = 'l1'; render(); return Array.prototype.map.call(document.querySelectorAll('[data-grpsel-for="l1"] option'), o => o.value); })).indexOf('Santé') > -1);
  await p.evaluate(() => { state.posteOuvert = 'l4'; render(); }); await p.waitForTimeout(200);
  await p.selectOption('[data-grpsel-for="l4"]', '__nouveau'); await p.waitForTimeout(200);
  await p.fill('[data-groupe-for="l4"]', 'coiffeur'); await p.click('[data-grpnouvok="l4"]'); await p.waitForTimeout(400);
  verif('refusé : une catégorie principale du même nom que la sous-catégorie', (await L(p)).find(l => l.id === 'l4').groupe === 'Loisirs');
  /* 3. « Ajouter ici » */
  await p.evaluate(() => { state.sortMode = 'groupe'; state.posteOuvert = null; render(); }); await p.waitForTimeout(300);
  const ici = await p.$$eval('[data-addici]', x => x.map(b => b.getAttribute('data-addici')).join('|'));
  verif('trié par catégorie principale : « ＋ Ajouter ici » sous Loisirs et Santé', ici.includes('Loisirs') && ici.includes('Santé'), ici);
  await p.click('[data-addici="Loisirs"]'); await p.waitForTimeout(400);
  LL = await L(p); nv = LL[LL.length - 1];
  verif('« Ajouter ici » : la nouvelle catégorie est déjà dans Loisirs (et « envie »)', nv.groupe === 'Loisirs' && nv.dispensable === true && nv.type === 'variable', JSON.stringify(nv));
  verif('375 px : rien ne déborde', !(await deborde(p)));
  /* 4. « Comment faire… ? » */
  await p.click('.hero-aide'); await p.waitForTimeout(300);
  verif('« ? » : question « Ajouter, renommer ou déplacer une catégorie »', /Ajouter, renommer ou déplacer une catégorie/.test(await p.$eval('#legalPane', e => e.textContent)));
  await p.evaluate(() => { state.tab = 'saisie'; }); await p.click('#legalPane [data-aidego="categories"]'); await p.waitForTimeout(400);
  verif('son bouton ouvre la liste des catégories', await p.evaluate(() => state.tab === 'details' && !!document.querySelector('[data-sec="b-postes"][open]')));
  verif('0 rendu en 1,5 s sans rien toucher', await p.evaluate(async () => { let n = 0; const r = window.render; window.render = function(){ n++; return r.apply(this, arguments); }; await new Promise(f => setTimeout(f, 1500)); window.render = r; return n === 0; }));
  await p.close();

  /* anciennes données sans catégorie principale : le champ à taper, comme avant */
  p = await ouvrir(sansGroupe, 375);
  await liste(p); await p.evaluate(() => { state.posteOuvert = 'l5'; render(); }); await p.waitForTimeout(200);
  verif('aucune catégorie principale encore : le champ à taper directement (pas de liste vide)', !(await p.$('[data-grpsel-for="l5"]')) && await p.isVisible('[data-groupe-for="l5"]'));
  await p.fill('[data-groupe-for="l5"]', 'Vie courante'); await p.$eval('[data-groupe-for="l5"]', e => e.dispatchEvent(new Event('change'))); await p.waitForTimeout(400);
  verif('… et la première catégorie principale se crée', (await L(p)).find(l => l.id === 'l5').groupe === 'Vie courante');
  await p.close();

  /* 1440 px */
  p = await ouvrir(seed, 1440);
  await liste(p); await p.evaluate(() => { state.posteOuvert = 'l5'; render(); }); await p.waitForTimeout(300);
  verif('1440 px : rien ne déborde, « Ranger dans » visible', !(await deborde(p)) && await p.isVisible('[data-grpsel-for="l5"]'));
  await p.evaluate(() => { state.sortMode = 'groupe'; render(); }); await p.waitForTimeout(300);
  verif('1440 px : « Ajouter ici » visible', await p.isVisible('[data-addici="Loisirs"]'));
  await p.close();

  verif('aucune erreur JavaScript', !errors.length, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTout est bon.' : '\nDES VÉRIFICATIONS ONT ÉCHOUÉ');
  process.exit(ok ? 0 : 1);
})();
