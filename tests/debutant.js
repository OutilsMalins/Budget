/* Pour qu'une nouvelle personne n'abandonne pas (30/12/2026) :
   « Je ne sais pas encore », pas de « 0,00 € » avant le solde, « Vos premiers pas », écrans vides avec un bouton,
   « Annuler » après la suppression d'une dépense, « Comment faire… ? » et les mots de l'appli, une astuce par onglet,
   objectif d'épargne avec une date (epargnes[].objectifDate), « Épargner d'abord » au salaire, épargne proposée à la clôture,
   abonnements sur un an, nouvelle analyse signalée, « Prévoir comme dépensé ». Anciennes données (objectif sans date).
   Usage : node tests/debutant.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2026-12', N = '2027-01', AUJ = '2026-12-14T10:00:00';
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
const neuf = {'config/main': {monthLabel: 'Décembre 2026', moisCle: M, report: {compte: 0, especes: 0},
  comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
  revenus: [{id: 'r1', label: 'Salaire', source: 'salaire', mode: 'compte', budget: 0, reel: 0, recu: false}],
  lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 0, reel: 0, paye: false}, {id: 'l4', label: 'Courses', type: 'variable', budget: 0, reel: 0},
           {id: 'l9', label: 'Épargne', type: 'epargne', budget: 0, reel: 0}],
  epargnes: []}};
const ancien = {'config/main': {monthLabel: 'Décembre 2026', moisCle: M, report: {compte: 1000, especes: 0},
  comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
  revenus: [{id: 'r1', label: 'Salaire', source: 'salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
  lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 800, reel: 800, paye: true},
           {id: 'l2', label: 'Netflix', type: 'fixe', budget: 15, reel: 15, paye: true},
           {id: 'l3', label: 'Spotify', type: 'fixe', budget: 10.99, reel: 10.99, paye: true},
           {id: 'l5', label: 'Courses', type: 'variable', budget: 0, reel: 0},
           {id: 'l6', label: 'Essence', type: 'variable', budget: 100, reel: 0},
           {id: 'l7', label: 'Épargne', type: 'epargne', budget: 100, reel: 0}],
  epargnes: [{id: 'e1', kind: 'livretA', label: 'Livret A', plateforme: '', debut: 500, investi: 0, versements: [], finOverride: null, histo: [], objectif: 3000}]},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Supermarché', posteId: 'l5', montant: 123.4, paiement: 'carte', compte: 'compte'}};
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'debutant.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  async function ouvrir(seed, W, H, ls){
    const p = await browser.newPage({viewport: {width: W, height: H}});
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(([s, extra]) => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0');
      localStorage.setItem('bc_pdfauto', '0'); localStorage.setItem('bc_theme', 'k'); Object.keys(extra || {}).forEach(k => localStorage.setItem(k, extra[k])); }, [seed, ls]);
    await p.clock.setFixedTime(new Date(AUJ));
    await p.goto('file://' + page); await p.waitForTimeout(1200);
    return p;
  }
  const D = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  const cfg = async p => (await D(p))['config/main'];
  const corps = p => p.evaluate(() => document.body.innerText.replace(/[\u202f\u00a0]/g, ' '));
  const deborde = p => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

  /* ---------- A. budget neuf ---------- */
  let p = await ouvrir(neuf, 375, 812);
  let comptes = txt(await p.$eval('.solde-comptes', e => e.innerText));
  verif('solde pas encore noté : pas de « 0,00 € », une phrase et un bouton', !/0,00/.test(comptes) && /Notez ce que vous avez sur votre compte/.test(comptes) && !!(await p.$('.solde-comptes [data-cptgo="compte"]')), comptes);
  verif('« Je ne sais pas encore » proposé à l\'étape 3', !!(await p.$('#demPlusTard')));
  await p.click('#demPlusTard'); await p.waitForTimeout(300);
  let b = await corps(p);
  verif('« Je ne sais pas encore » : étape 3 cochée (1/3)', /Pour bien démarrer\s*\(1\/3\)/.test(b), b.slice(0, 300));
  verif('le reste explique quoi faire ce mois-ci', /notez simplement vos dépenses/.test(txt(await p.$eval('.reste-vide', e => e.innerText))));
  await p.fill('#demSolde', '1 250,00'); await p.click('#demSoldeOk'); await p.waitForTimeout(400);
  await p.fill('#demRevenu', '1900'); await p.click('#demRevenuPas'); await p.waitForTimeout(400);
  verif('3 étapes faites : « Pour bien démarrer » disparaît', !(await p.$('.demarrage')));
  comptes = txt(await p.$eval('.solde-comptes', e => e.innerText));
  verif('solde noté : le vrai solde s\'affiche', /1 250,00/.test(comptes), comptes);
  b = await corps(p);
  verif('« Vos premiers pas » (0/4) apparaît', /Vos premiers pas\s*\(0\/4\)/.test(b), b.slice(0, 400));
  verif('4 gestes, chacun avec un bouton', (await p.$$('.premiers [data-pp]')).length === 4);
  verif('0 rendu en 1,5 s sans rien toucher', await p.evaluate(async () => { let n = 0; const r = window.render; window.render = function(){ n++; return r.apply(this, arguments); }; await new Promise(f => setTimeout(f, 1500)); window.render = r; return n === 0; }));
  verif('375 px : rien ne déborde (Mois)', !(await deborde(p)));
  /* écrans vides */
  await p.click('[data-tab="details"]'); await p.waitForTimeout(300);
  verif('astuce de la première visite sur Détails', !!(await p.$('.astuce [data-astucex="details"]')));
  await p.click('[data-astucex="details"]'); await p.waitForTimeout(200);
  verif('« Compris » range l\'astuce pour de bon', !(await p.$('.astuce')) && await p.evaluate(() => localStorage.getItem('bc_astuce_details') === '1'));
  await p.evaluate(() => { state.sec = state.sec || {}; state.sec.deplist = true; render(); });
  verif('liste de dépenses vide : un bouton « Noter une dépense »', !!(await p.$('[data-cw="depenses"] [data-allera="ajout"]')));
  await p.click('[data-cw="depenses"] [data-allera="ajout"]'); await p.waitForTimeout(300);
  verif('… qui ouvre ＋ Ajouter (dépense par carte)', await p.evaluate(() => state.tab === 'ajout' && modeAjout() === 'carte'));
  await p.click('[data-tab="epargne"]'); await p.waitForTimeout(300);
  verif('Épargne sans livret : la phrase dit quoi faire', /Ajoutez celui de votre banque/.test(await corps(p)));
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  verif('Bilan sans dépense : un bouton pour en noter une', !!(await p.$('[data-cw="chiffres"] [data-allera="ajout"]')));
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);

  /* dépense, puis suppression et « Annuler » */
  await p.evaluate(() => { deps.add({date: '2026-12-10', label: 'Boulangerie', posteId: 'l4', montant: 4.5, paiement: 'carte', compte: 'compte'}); render(); });
  await p.waitForTimeout(300);
  verif('1 dépense notée : « Vos premiers pas » 1/4', /Vos premiers pas\s*\(1\/4\)/.test(await corps(p)));
  const id1 = await p.evaluate(() => deps.docs[0].id);
  await p.evaluate(id => { state.tab = 'details'; state.sec = state.sec || {}; state.sec.deplist = true; state.depOpen = id; render(); }, id1);
  await p.click('[data-del="a:' + id1 + '"]'); await p.waitForTimeout(200);
  await p.click('[data-delok="a:' + id1 + '"]'); await p.waitForTimeout(300);
  let nDep = Object.keys(await D(p)).filter(k => k.indexOf('depenses/') === 0).length;
  verif('dépense supprimée', nDep === 0, nDep);
  verif('message avec « Annuler »', !!(await p.$('.toast.show .toast-annuler')));
  await p.click('.toast.show .toast-annuler'); await p.waitForTimeout(400);
  const remise = Object.entries(await D(p)).filter(([k]) => k.indexOf('depenses/') === 0).map(([, v]) => v);
  verif('« Annuler » remet la dépense (même nom, montant, catégorie, date)', remise.length === 1 && remise[0].label === 'Boulangerie' && remise[0].montant === 4.5 && remise[0].posteId === 'l4' && remise[0].date === '2026-12-10', JSON.stringify(remise));

  /* « Comment faire… ? » */
  await p.click('.hero-aide'); await p.waitForTimeout(300);
  verif('« ? » ouvre « Comment faire… ? »', !!(await p.$('#legalPane.aide-cf')));
  const nq = await p.$$eval('#legalPane [data-aidego]', x => x.map(y => y.getAttribute('data-aidego')).join(','));
  verif('les questions demandées sont là (remboursement, corriger, compte, ranger, clôturer…)', ['remb', 'corriger', 'compte', 'ranger', 'cloturer', 'objectif'].every(k => nq.split(',').indexOf(k) > -1), nq);
  const lex = txt(await p.$eval('#legalPane .cf-lex', e => e.innerText));
  verif('le lexique explique prélèvement, dépense courante, clôturer, catégorie principale, reste par jour', ['Prélèvement', 'Dépense courante', 'Clôturer', 'Catégorie principale', 'Reste par jour'].every(m => lex.includes(m)), lex.slice(0, 200));
  verif('375 px : la fenêtre ne déborde pas', !(await deborde(p)));
  await p.click('#legalPane [data-aidego="compte"]'); await p.waitForTimeout(400);
  verif('un bouton ferme la fenêtre et ouvre le bon écran (Mes comptes)', !(await p.$('#legalPane')) && await p.evaluate(() => state.tab === 'details' && !!state.sec['b-cpts']));
  await p.click('.hero-aide'); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  verif('Échap ferme la fenêtre', !(await p.$('#legalPane')));

  /* objectif d'épargne avec une date */
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);
  await p.click('.premiers [data-pp="objectif"]'); await p.waitForTimeout(400);
  verif('« Choisir » ouvre Épargne et le formulaire de l\'objectif', await p.evaluate(() => state.tab === 'epargne') && !!(await p.$('#objForm')));
  await p.click('#objForm [data-objtype="vacances"]'); await p.waitForTimeout(200);
  verif('le choix « Des vacances » remplit le nom', (await p.$eval('#objNom', e => e.value)) === 'Vacances');
  await p.click('#objOk'); await p.waitForTimeout(200);
  verif('sans montant : message clair, rien d\'enregistré', /Indiquez le montant/.test(await p.$eval('#objErr', e => e.textContent)) && !(await cfg(p)).epargnes.length);
  await p.fill('#objMontant', '1 200'); await p.selectOption('#objDate', '2027-06'); await p.click('#objOk'); await p.waitForTimeout(500);
  let E = (await cfg(p)).epargnes;
  verif('objectif enregistré : nouvelle réserve « Vacances », 1 200 €, juin 2027', E.length === 1 && E[0].label === 'Vacances' && E[0].objectif === 1200 && E[0].objectifDate === '2027-06', JSON.stringify(E));
  let oc = txt(await p.$eval('#objCard', e => e.innerText));
  verif('calcul : 1 200 € ÷ 7 mois (décembre à juin) = environ 172 € par mois', /172 € par mois/.test(oc) && /7 mois/.test(oc), oc);
  verif('ni taux ni conseil dans la carte', !/%\s*(par an|d'intérêt)|taux|nous vous conseillons/i.test(oc), oc);
  verif('375 px : rien ne déborde (Épargne)', !(await deborde(p)));
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);
  verif('l\'avancée de l\'objectif sur Mois', /Mon objectif/.test(await corps(p)) && !!(await p.$('[data-cw="objectif"] .obj-bar')));
  verif('« Vos premiers pas » : objectif coché (2/4)', /Vos premiers pas\s*\(2\/4\)/.test(await corps(p)));

  /* épargner d'abord : cocher le salaire */
  await p.evaluate(() => { state.data.revenus[0].budget = 1900; render(); });
  await p.evaluate(() => { allerVers('salaire'); });
  await p.waitForTimeout(300);
  await p.check('[data-recu="r1"]'); await p.waitForTimeout(400);
  const tst = txt(await p.$eval('.toast.show', e => e.innerText).catch(() => ''));
  verif('salaire coché : « Mettre 172 € de côté maintenant ? »', /Mettre 172 € de côté maintenant/.test(tst), tst);
  await p.click('.toast.show .toast-annuler'); await p.waitForTimeout(400);
  const vir = await p.evaluate(() => ({tab: state.tab, mode: state.addMode, vir: state.vir}));
  verif('… ouvre le virement déjà rempli vers « Vacances » (172 €)', vir.tab === 'ajout' && vir.mode === 'virement' && vir.vir.vers === 'ep:' + E[0].id && Number(String(vir.vir.montant).replace(/\s/g, '').replace(',', '.')) === 172, JSON.stringify(vir));
  verif('aucune erreur JavaScript (budget neuf)', !errors.length, errors.join(' | '));
  await p.close();

  /* ---------- B. budget en cours, anciennes données ---------- */
  p = await ouvrir(ancien, 375, 812, {bc_demarrage_ferme: '1', bc_astuce_epargne: '1', bc_astuce_bilan: '1', bc_astuce_details: '1'});
  verif('anciennes données : un objectif sans date reste lisible', true);
  await p.click('[data-tab="epargne"]'); await p.waitForTimeout(300);
  oc = txt(await p.$eval('#objCard', e => e.innerText));
  verif('objectif sans date : « Il manque 2 500 € », invitation à ajouter une date', /Il manque 2 500 €/.test(oc) && /Ajoutez une date/.test(oc), oc);
  verif('pas de formulaire ouvert tout seul', !(await p.$('#objForm')));
  await p.click('[data-objmodif="e1"]'); await p.waitForTimeout(200);
  await p.selectOption('#objDate', '2027-12'); await p.click('#objOk'); await p.waitForTimeout(400);
  E = (await cfg(p)).epargnes;
  verif('modifier : la date s\'ajoute sans toucher au reste du livret', E.length === 1 && E[0].objectifDate === '2027-12' && E[0].objectif === 3000 && E[0].debut === 500 && E[0].kind === 'livretA' && E[0].label === 'Livret A', JSON.stringify(E));
  oc = txt(await p.$eval('#objCard', e => e.innerText));
  verif('calcul : 2 500 € ÷ 13 mois = environ 193 € par mois', /193 € par mois/.test(oc) && /13 mois/.test(oc), oc);
  /* abonnements */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  const ab = txt(await p.$eval('[data-cw="abos"]', e => e.innerText).catch(() => ''));
  verif('abonnements sur un an : Netflix 180 €, Spotify 132 €, total 312 €', /Netflix/.test(ab) && /180 € \/ an/.test(ab) && /132 € \/ an/.test(ab) && /312 € \/ an/.test(ab) && !/Loyer/.test(ab), ab);
  verif('présenté comme un calcul, avec la limite de la liste', /× 12/.test(ab) && /nom inconnu/.test(ab), ab);
  /* clôture : épargne proposée */
  await p.click('#closeMonthBtn'); await p.waitForTimeout(400);
  const cl = txt(await p.$eval('.close-panel', e => e.innerText));
  /* fin sans autre dépense = 1000 + 2000 − 800 − 15 − 10,99 − 123,40 − (épargne prévue 100) ≈ 1950 → +950 ; arrondi à 10 € */
  const gain = await p.evaluate(() => Math.floor((finsDeMois(totals()).finMois - Math.max(0, totals().totalDebut))/10)*10);
  verif('clôture : « Mettre X € de côté » (X = fin de mois − début, arrondi à 10 €)', gain >= 10 && cl.includes('Mettre ' + gain.toLocaleString('fr-FR').replace(/\u202f/g, ' ') + ' € de côté'), gain + ' | ' + cl.slice(0, 600));
  /* préparer le mois prochain d'après ce qui a été dépensé */
  verif('« Prévoir comme dépensé » proposé (Courses : rien de prévu, 123,40 € dépensés)', !!(await p.$('#pnReel')));
  await p.click('#pnReel'); await p.waitForTimeout(500);
  const pl = ((await cfg(p)).prochain || {})[N] || {};
  verif('Courses préparé à 124 € pour janvier (arrondi à l\'euro du dessus), décembre inchangé', pl.lignes && pl.lignes.l5 === 124 && (await cfg(p)).lignes.find(l => l.id === 'l5').budget === 0, JSON.stringify(pl));
  await p.click('#cancelCloseBtn'); await p.waitForTimeout(300);
  /* nouvelle analyse signalée */
  await p.evaluate(() => { window.nbMoisComplets = function(){ return 1; }; state.tab = 'saisie'; render(); });
  await p.waitForTimeout(300);
  verif('une analyse débloquée est signalée sur Mois', !!(await p.$('[data-sug^="ana:"]')));
  await p.click('[data-sug^="ana:"]'); await p.waitForTimeout(400);
  verif('« Voir » ouvre Bilan → Analyser mon budget, et ne la signale plus', await p.evaluate(() => state.tab === 'bilan' && !!document.getElementById('coachCard') && !suggestions(totals()).some(x => x.k.indexOf('ana-eco') === 0)));
  await p.waitForTimeout(2500);
  verif('aucune erreur JavaScript (budget en cours)', !errors.length, errors.join(' | '));
  await p.close();

  /* ---------- C. 1440 px ---------- */
  p = await ouvrir(ancien, 1440, 900, {bc_demarrage_ferme: '1'});
  for(const t of ['saisie', 'epargne', 'bilan']){ await p.evaluate(x => { state.tab = x; render(); }, t); await p.waitForTimeout(250); verif('1440 px : ' + t + ' ne déborde pas', !(await deborde(p))); }
  await p.click('.hero-aide'); await p.waitForTimeout(300);
  const box = await p.$eval('#legalPane .legal-box', e => e.getBoundingClientRect().width);
  verif('1440 px : la fenêtre « Comment faire… ? » reste lisible (≤ 720 px)', box <= 721, box);
  verif('aucune erreur JavaScript (1440 px)', !errors.length, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTout est bon.' : '\nDES VÉRIFICATIONS ONT ÉCHOUÉ');
  process.exit(ok ? 0 : 1);
})();
