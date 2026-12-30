/* Propositions de rangement en catégories principales (30/12/2026). Données inventées.
   Vérifie : rien d'affiché avant le premier mois clôturé ; les propositions (liste de mots) ; rien d'enregistré avant
   « Appliquer » ; décocher, renommer ; la nouvelle sous-catégorie tirée des dépenses de « Divers » ; chiffres inchangés ;
   « Pas maintenant », « Ne plus proposer » ; la petite proposition sous une nouvelle catégorie (Oui / Non merci) ;
   le bouton de Détails ; affichage 375 / 1440 px ; 0 rendu en 1,5 s ; aucune erreur.
   Usage : node tests/rangement.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2026-12', AUJ = '2026-12-14T10:00:00';
const proche = (a, b) => Math.abs(a - b) < 0.005;
const L0 = [
  {id: 'l1', label: 'Loyer', type: 'fixe', budget: 700, reel: 700, paye: true},
  {id: 'l2', label: 'Électricité', type: 'fixe', budget: 60, reel: 60, paye: true},
  {id: 'l3', label: 'Netflix', type: 'fixe', budget: 14, reel: 14, paye: true},
  {id: 'l4', label: 'Spotify', type: 'fixe', budget: 11, reel: 11, paye: true},
  {id: 'l5', label: 'Essence', type: 'variable', budget: 120, reel: 0},
  {id: 'l6', label: 'Entretien voiture', type: 'variable', budget: 0, reel: 0},
  {id: 'l7', label: 'Courses', type: 'variable', budget: 400, reel: 0},
  {id: 'l8', label: 'Ongles', type: 'variable', budget: 40, reel: 0},
  {id: 'l9', label: 'Coiffeur', type: 'variable', budget: 30, reel: 0},
  {id: 'l10', label: 'Restaurant', type: 'variable', budget: 80, reel: 0},
  {id: 'l11', label: 'Divers', type: 'variable', budget: 100, reel: 0},
  {id: 'l12', label: 'Chez Paulo', type: 'variable', budget: 20, reel: 0},
  {id: 'l13', label: 'Épargne', type: 'epargne', budget: 50, reel: 0}
];
function seed(avecHistorique){
  const S = {
    'config/main': {monthLabel: 'Décembre 2026', moisCle: M, report: {compte: 1500, especes: 0},
      comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
      revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
      lignes: JSON.parse(JSON.stringify(L0)), epargnes: []},
    'depenses/a1': {mois: M, date: M + '-03', label: 'Pharmacie', posteId: 'l11', montant: 12, paiement: 'carte', compte: 'compte'},
    'depenses/a2': {mois: M, date: M + '-04', label: 'Boulangerie', posteId: 'l11', montant: 5, paiement: 'carte', compte: 'compte'},
    'depenses/a3': {mois: M, date: M + '-05', label: 'Leclerc', posteId: 'l7', montant: 90, paiement: 'carte', compte: 'compte'}
  };
  if(avecHistorique) S['mois/2026-11'] = {id: '2026-11', label: 'Novembre 2026', closedAt: '2026-12-01T08:00:00Z', totals: {revenus: 2000, depenses: 1500},
    snapshot: {revenus: [], lignes: JSON.parse(JSON.stringify(L0)), achats: [
      {id: 'h1', mois: '2026-11', label: 'Pharmacie', posteId: 'l11', montant: 8},
      {id: 'h2', mois: '2026-11', label: 'pharmacie ', posteId: 'l11', montant: 15},
      {id: 'h3', mois: '2026-11', label: 'Boulangerie', posteId: 'l11', montant: 4}]}};
  return S;
}
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'rangement.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  async function ouvrir(avecHistorique, extra){
    const p = await browser.newPage({viewport: {width: 375, height: 812}});
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(([s, x]) => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0');
      localStorage.setItem('bc_demarrage_ferme', '1'); localStorage.setItem('bc_pdfauto', '0'); localStorage.setItem('bc_cahier', '1'); localStorage.setItem('bc_theme', 'k');
      Object.keys(x || {}).forEach(k => localStorage.setItem(k, x[k])); }, [seed(avecHistorique), extra || {}]);
    await p.clock.setFixedTime(new Date(AUJ));
    await p.goto('file://' + page); await p.waitForTimeout(1200);
    return p;
  }
  const T = p => p.evaluate(() => { const t = totals(); return {varB: t.varB, varR: t.varR, sortiesB: t.sortiesB, reste: t.varB - t.varR - (t.horsPoste||0), total: t.totalComptes}; });
  const D = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  async function details(p){
    await p.click('[data-tab="details"]'); await p.waitForTimeout(250);
    await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-postes': true}); state.posteOuvert = null; render(); }); await p.waitForTimeout(200);
  }

  /* 1. pas encore de mois clôturé : rien sur l'écran Mois, mais le bouton existe dans Détails */
  let p = await ouvrir(false);
  verif('avant le premier mois clôturé : pas de proposition sur l\'écran Mois', !(await p.$('#rangCard')));
  await details(p);
  verif('Détails : bouton « Proposer un rangement »', !!(await p.$('#rangOuvrir')));
  await p.click('#rangOuvrir'); await p.waitForTimeout(250);
  verif('Détails : la proposition s\'ouvre sur demande', !!(await p.$('#rangCard')) && !!(await p.$('#rangAppliquer')));
  await p.click('#rangFermer'); await p.waitForTimeout(200);
  verif('Détails : « Fermer » la referme', !(await p.$('#rangCard')));
  await p.close();

  /* 2. après un mois clôturé : la carte apparaît sur l'écran Mois */
  p = await ouvrir(true);
  verif('après un mois clôturé : « Ranger mes catégories » sur l\'écran Mois', !!(await p.$('#rangCard')) && txt(await p.textContent('#rangCard')).includes('Ranger mes catégories'));
  const P = await p.evaluate(() => { const r = rangPropositions(); return {G: r.G.map(g => g.nom + ':' + g.ids.join('+')), S: r.S.map(x => x.label + ':' + x.n)}; });
  verif('propositions : Logement, Abonnements, Voiture et transports, Loisirs et plaisirs', ['Logement:l1+l2', 'Abonnements:l3+l4', 'Voiture et transports:l5+l6', 'Loisirs et plaisirs:l8+l9+l10'].every(x => P.G.includes(x)) && P.G.length === 4, P.G.join(' | '));
  verif('pas de proposition pour une catégorie seule (Courses), ni pour Divers ou Chez Paulo', !P.G.some(x => /l7|l11|l12/.test(x)));
  verif('nouvelle sous-catégorie : « Pharmacie » (3 dépenses dans Divers), pas Boulangerie (2)', P.S.length === 1 && P.S[0] === 'Pharmacie:3', P.S.join(' | '));
  const VC = await p.evaluate(() => { state.data.lignes.push({id: 'lx', label: 'Santé', type: 'variable', budget: 0, reel: 0}); const r = rangPropositions().G.find(g => g.nom === 'Vie courante'); state.data.lignes.pop(); return r ? r.ids.join('+') : ''; });
  verif('Courses + Santé : proposées ensemble dans « Vie courante »', VC === 'l7+lx', VC);
  verif('rien n\'est enregistré avant « Appliquer »', !(await D(p))['config/main'].lignes.some(l => 'groupe' in l));
  const t0 = await T(p);

  /* 3. décocher Restaurant, renommer « Loisirs et plaisirs », appliquer */
  await p.uncheck('[data-rangsel="l:l10"]');
  await p.fill('[data-rangnom="loisirs et plaisirs"]', 'Plaisirs');
  await p.click('#rangAppliquer'); await p.waitForTimeout(800);
  const C = (await D(p))['config/main'], g = id => (C.lignes.find(l => l.id === id) || {}).groupe;
  verif('appliqué : Netflix et Spotify dans « Abonnements »', g('l3') === 'Abonnements' && g('l4') === 'Abonnements');
  verif('appliqué : le nom choisi « Plaisirs » pour Ongles et Coiffeur', g('l8') === 'Plaisirs' && g('l9') === 'Plaisirs');
  verif('appliqué : Restaurant décoché reste sans catégorie principale', g('l10') === undefined);
  verif('appliqué : Loyer et Électricité dans « Logement », Courses et Divers inchangées', g('l1') === 'Logement' && g('l2') === 'Logement' && g('l7') === undefined && g('l11') === undefined);
  const ph = C.lignes.find(l => /Pharmacie/.test(l.label));
  verif('nouvelle sous-catégorie « Pharmacie » créée (courante, prévu 0)', ph && ph.type === 'variable' && ph.budget === 0 && C.lignes.length === 14, ph && JSON.stringify(ph));
  const docs = await D(p);
  verif('la dépense « Pharmacie » de ce mois va dans la nouvelle catégorie ; Boulangerie reste dans Divers', ph && docs['depenses/a1'].posteId === ph.id && docs['depenses/a2'].posteId === 'l11');
  verif('les mois clôturés ne changent pas', docs['mois/2026-11'].snapshot.achats.every(a => a.posteId === 'l11'));
  verif('aucune liste « groupes » créée (les catégories principales sans prévu n\'en ont pas besoin)', !('groupes' in C));
  const t1 = await T(p);
  verif('chiffres inchangés : prévu, dépensé, reste et comptes identiques', proche(t0.varB, t1.varB) && proche(t0.varR, t1.varR) && proche(t0.reste, t1.reste) && proche(t0.sortiesB, t1.sortiesB) && proche(t0.total, t1.total), JSON.stringify([t0, t1]));
  verif('après « Appliquer » : la carte disparaît de l\'écran Mois pour ce mois', !(await p.$('#rangCard')));
  verif('Restaurant décoché n\'est plus proposé', !(await p.evaluate(() => rangPropositions().G.some(g => g.ids.includes('l10')))));
  verif('une dépense « Pharmacie » tapée ensuite va dans la nouvelle catégorie', ph && (await p.evaluate(() => suggestionPoste('Pharmacie'))) === ph.id);
  verif('le tri passe sur « Par catégorie principale »', await p.evaluate(() => state.sortMode === 'groupe'));

  /* 4. une nouvelle catégorie qui ressemble à une catégorie principale existante */
  await p.evaluate(() => { state.data.lignes.push({id: 'l20', label: 'Deezer', type: 'fixe', budget: 11, reel: 0, paye: false}, {id: 'l21', label: 'Disney+', type: 'fixe', budget: 9, reel: 0, paye: false});
    state.data.groupes = [{id: 'g1', nom: 'Abonnements', budget: null, dispensable: true}]; persist(true, ['lignes', 'groupes']); render(); });
  await details(p);
  let hints = await p.$$eval('#postesTable tr.rang-tr', x => x.map(y => y.textContent.replace(/\s+/g, ' ').trim()));
  verif('Détails : « Ranger « Deezer » dans « Abonnements » ? » et pareil pour Disney+', hints.some(h => h.includes('« Deezer » dans « Abonnements »')) && hints.some(h => h.includes('« Disney+ » dans « Abonnements »')), JSON.stringify(hints));
  await p.click('[data-rangoui="l20"]'); await p.waitForTimeout(400);
  let L = (await D(p))['config/main'].lignes, dz = L.find(l => l.id === 'l20');
  verif('« Oui » : Deezer rangée dans Abonnements et prend son réglage « envie »', dz.groupe === 'Abonnements' && dz.dispensable === true);
  await p.click('[data-rangnon="l21"]'); await p.waitForTimeout(300);
  L = (await D(p))['config/main'].lignes;
  verif('« Non merci » : Disney+ reste à part et la question disparaît', !('groupe' in L.find(l => l.id === 'l21')) && !(await p.$('[data-rangoui="l21"]')));
  verif('« Non merci » : Disney+ n\'est plus proposée dans le rangement', !(await p.evaluate(() => rangPropositions().G.some(g => g.ids.includes('l21')))));
  await p.click('#rangOuvrir'); await p.waitForTimeout(250);
  const reste = await p.evaluate(() => rangPropositions().G.map(g => g.nom + ':' + g.ids.map(id => state.data.lignes.find(l => l.id === id).label).join('+')));
  verif('Détails : il reste « Vie courante » (Courses + la nouvelle Pharmacie)', reste.length === 1 && /^Vie courante:Courses+.*Pharmacie$/.test(reste[0]), JSON.stringify(reste));
  await p.click('[data-rangsel^="l:"]'); await p.click('[data-rangsel^="l:"] >> nth=1'); await p.click('#rangAppliquer'); await p.waitForTimeout(400);
  verif('tout décoché puis « Appliquer » : rien ne change', !(await D(p))['config/main'].lignes.some(l => l.groupe === 'Vie courante'));
  verif('Détails : plus rien à ranger → message honnête', txt(await p.textContent('#rangCard')).includes('Pas de proposition pour l\'instant'));
  for(const W of [375, 1440]){
    await p.setViewportSize({width: W, height: 900}); await p.waitForTimeout(250);
    const large = await p.evaluate(() => document.documentElement.scrollWidth);
    verif('Détails : rien ne dépasse à ' + W + ' px', large <= W, large);
  }
  await p.close();

  /* 5. « Pas maintenant » et « Ne plus proposer » */
  p = await ouvrir(true);
  for(const W of [375, 1440]){
    await p.setViewportSize({width: W, height: 900}); await p.waitForTimeout(300);
    const large = await p.evaluate(() => document.documentElement.scrollWidth);
    verif('écran Mois : rien ne dépasse à ' + W + ' px', large <= W, large);
    const bb = await (await p.$('#rangCard')).boundingBox();
    await p.screenshot({path: path.join(out, 'rangement-mois-' + W + '.png'), clip: {x: 0, y: Math.max(0, bb.y - 10), width: W, height: Math.min(1600, bb.height + 20)}, fullPage: true});
  }
  await p.evaluate(() => { window.__nR = 0; const r = window.render; window.render = function(){ window.__nR++; return r.apply(this, arguments); }; });
  await p.waitForTimeout(1500);
  verif('0 rendu en 1,5 s sans rien toucher (avec la carte)', (await p.evaluate(() => window.__nR)) === 0);
  await p.click('#rangPlusTard'); await p.waitForTimeout(300);
  verif('« Pas maintenant » : la carte disparaît, rien n\'est enregistré', !(await p.$('#rangCard')) && !(await D(p))['config/main'].lignes.some(l => 'groupe' in l));
  verif('« Pas maintenant » : elle reviendra le mois suivant', await p.evaluate(() => { state.data.moisCle = '2027-01'; const r = rangAMontrer(); state.data.moisCle = '2026-12'; return r; }));
  await p.close();
  p = await ouvrir(true);
  await p.click('#rangJamais'); await p.waitForTimeout(300);
  verif('« Ne plus proposer » : plus de carte, même le mois suivant', !(await p.$('#rangCard')) && !(await p.evaluate(() => { state.data.moisCle = '2027-01'; const r = rangAMontrer(); state.data.moisCle = '2026-12'; return r; })));
  await details(p);
  verif('« Ne plus proposer » : le bouton de Détails reste disponible', !!(await p.$('#rangOuvrir')));
  await p.close();

  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(ok ? 'Tout est bon.' : 'Des vérifications ont échoué.');
  process.exit(ok ? 0 : 1);
})();
