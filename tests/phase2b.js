/* Phase 2b (28/12/2026) : tutoriel court lancé après « Pour bien démarrer », page « Mes montants prévus »,
   salaire « déjà reçu » / prélèvement « déjà prélevé » sans double compte, et les points 2 à 11 de l'analyse.
   Usage : node tests/phase2b.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2030-01';
const seed = () => ({
  'config/main': {monthLabel: 'Janvier 2030', moisCle: M, report: {compte: 100, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 0, recu: false}],
    lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 900, reel: 0, paye: false}, {id: 'l2', label: 'Courses', type: 'variable', budget: 400, reel: 0},
      {id: 'l3', label: 'Autre', type: 'variable', budget: 0, reel: 0}],
    epargnes: [{id: 'e1', kind: 'livret', label: 'Livret A', debut: 30}]},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Leclerc', posteId: 'l2', montant: 152.3, paiement: 'carte', compte: 'compte'}
});
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'phase2b.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  async function ouvrir(s, W, avant){
    const p = await browser.newPage({viewport: {width: W || 375, height: 812}, locale: 'fr-FR'});
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(([s, a]) => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_anim', '0'); for(const k in a) localStorage.setItem(k, a[k]); }, [s, avant || {}]);
    await p.goto('file://' + page); await p.waitForTimeout(1200);
    return p;
  }
  const vu = {bc_tuto_vu: '1', bc_demarrage_ferme: '1'};
  const toastTxt = p => p.evaluate(() => { const t = document.getElementById('toast'); return t ? t.textContent : ''; });

  /* 5, 10 : montants */
  let p = await ouvrir(seed(), 375, vu);
  const pa = await p.evaluate(() => ({a: parseAmount('1.234'), b: parseAmount('−50'), c: parseAmount('2,5k'), d: montantInvalide('2,5k'), e: parseAmount('400 euros'),
    f: parseAmount('1.234,56'), g: parseAmount('12,50'), h: parseAmount('0.5'), i: eur(-0.001), j: eur0(-0.4), k: money(-0.001, 'CHF')}));
  verif('5. « 1.234 » = 1 234 (plus 1,23 €)', pa.a === 1234, pa.a);
  verif('5. « −50 » (signe moins typographique) = −50', pa.b === -50, pa.b);
  verif('5. « 2,5k » refusé (0, signalé invalide)', pa.c === 0 && pa.d === true);
  verif('5. « 400 euros », « 1.234,56 », « 12,50 », « 0.5 » toujours compris', pa.e === 400 && pa.f === 1234.56 && pa.g === 12.5 && pa.h === 0.5);
  verif('10. jamais « −0,00 € »', pa.i.indexOf('-') < 0 && pa.j.indexOf('-') < 0 && pa.k.indexOf('-') < 0, [pa.i, pa.j, pa.k].join(' | '));
  /* 5. un prévu tapé avec des lettres n'est pas enregistré */
  await p.evaluate(() => { state.tab = 'details'; state.sec = Object.assign(state.sec || {}, {'b-postes': true}); render(); });
  await p.fill('[data-budget-for="l2"]', '4OO'); await p.dispatchEvent('[data-budget-for="l2"]', 'change'); await p.waitForTimeout(300);
  verif('5. prévu « 4OO » (lettre O) : pas enregistré, message', (await p.evaluate(() => state.data.lignes.find(l => l.id === 'l2').budget)) === 400 && /non compris/.test(await toastTxt(p)));
  /* 9. fiche réduite */
  await p.evaluate(() => render());
  verif('9. Catégories : type et suppression cachés tant qu\'on n\'ouvre pas « ⋯ »', await p.evaluate(() => { const tr = document.querySelector('[data-type-for="l2"]').closest('tr'); return tr.classList.contains('compact') && getComputedStyle(tr.querySelector('td[data-l="Type"]')).display === 'none'; }));
  await p.click('[data-posteouvrir="l2"]'); await p.waitForTimeout(200);
  verif('9. « ⋯ » ouvre la fiche complète', await p.evaluate(() => getComputedStyle(document.querySelector('[data-type-for="l2"]')).display !== 'none' && !!document.querySelector('[data-del="l:l2"]').offsetParent));
  /* 6, 7 : Ajouter */
  await p.click('[data-tab="ajout"]'); await p.waitForTimeout(250);
  const nb0 = await p.evaluate(() => deps.docs.length);
  await p.fill('#qaLabel', 'Test'); await p.click('#qaAdd'); await p.waitForTimeout(250);
  verif('6. montant vide : message « Indiquez le montant »', /Indiquez le montant/.test(await toastTxt(p)), await toastTxt(p));
  await p.fill('#qaMontant', '-20'); await p.click('#qaAdd'); await p.waitForTimeout(250);
  verif('7. « -20 » en Carte : pas enregistré, renvoie vers « Remboursement »', (await p.evaluate(() => deps.docs.length)) === nb0 && /Remboursement/.test(await toastTxt(p)));
  await p.fill('#qaMontant', '2,5k'); await p.click('#qaAdd'); await p.waitForTimeout(250);
  verif('5. « 2,5k » dans Ajouter : pas enregistré, message', (await p.evaluate(() => deps.docs.length)) === nb0 && /non compris/.test(await toastTxt(p)));
  await p.fill('#qaMontant', '12,50'); await p.click('#qaAdd'); await p.waitForTimeout(300);
  verif('Ajouter : un montant normal passe toujours', (await p.evaluate(() => deps.docs.length)) === nb0 + 1);
  /* 11 */
  verif('11. plus de « Variables » dans la préparation du mois suivant', await p.evaluate(() => { state.tab = 'details'; state.sec['b-prochain'] = true; render(); return document.body.innerText.indexOf('Variables') < 0; }));
  /* 2. Puiser : jamais plus que l'épargne */
  await p.evaluate(() => { state.tab = 'saisie'; state.data.report.compte = -2000; render(); });
  const pu = await p.evaluate(() => { const b = document.querySelector('[data-puiser]'); return b ? +b.getAttribute('data-puiser') : null; });
  verif('2. « Puiser » limité à ce qu\'il y a sur le livret (30 €)', pu === 30, pu);
  await p.evaluate(() => { state.data.epargnes[0].debut = 0; render(); });
  verif('2. livret à 0 € : « Il manquera » sans bouton « Puiser »', await p.evaluate(() => !document.querySelector('[data-puiser]') && /Il manquera/.test(document.querySelector('.solde-card').innerText)));
  /* 3. aucun prévu pour les dépenses courantes */
  await p.evaluate(() => { state.data.lignes.forEach(l => { if(l.type === 'variable') l.budget = 0; }); render(); });
  verif('3. sans prévu : pas de « 0,00 € », une invitation à remplir', await p.evaluate(() => !document.querySelector('.reste-val') && !!document.querySelector('.reste-vide [data-remplir]') && !/Plus rien à dépenser/.test(document.body.innerText)));
  await p.close();

  /* 4. le grand chiffre tient dans l'écran */
  for (const W of [320, 375]) {
    p = await ouvrir(seed(), W, vu);
    const r = await p.evaluate(() => { state.data.lignes.find(l => l.id === 'l2').budget = 123456.78 + 152.3; render(); const e = document.querySelector('.reste-val'); return {t: e.textContent, d: e.getBoundingClientRect().right <= innerWidth && document.documentElement.scrollWidth <= innerWidth}; });
    verif('4. « ' + r.t + ' » tient à ' + W + ' px', r.d);
    await p.close();
  }

  /* 1, A, B : premier lancement */
  p = await ouvrir({}, 375, {});
  await p.click('#seedBtn'); await p.waitForTimeout(800);
  verif('A. pas de tutoriel tant que « Pour bien démarrer » n\'est pas fini', !(await p.$('.tuto-carte')));
  await p.fill('#demSolde', '1 250,40'); await p.click('#demSoldeOk'); await p.waitForTimeout(300);
  await p.fill('#demRevenu', '2100'); await p.click('#demRevenuOk'); await p.waitForTimeout(400);
  let r = await p.evaluate(() => ({s: totals().totalComptes, recu: state.data.revenus[0].recu}));
  verif('1. salaire « déjà reçu » après le solde : solde toujours 1 250,40 € (pas compté deux fois)', Math.abs(r.s - 1250.4) < 0.01 && r.recu, JSON.stringify(r));
  await p.click('[data-remplir]'); await p.waitForTimeout(400);
  verif('B. « Mes montants prévus » s\'ouvre sur Mois, seule', await p.evaluate(() => state.tab === 'saisie' && !!document.getElementById('remplirCard') && !document.querySelector('.solde-card')));
  const L = await p.evaluate(() => { const f = n => state.data.lignes.find(l => l.label.indexOf(n) > -1).id; return {loyer: f('Loyer'), elec: f('Électricité'), courses: f('Courses')}; });
  await p.fill('[data-rp="' + L.loyer + '"]', '650'); await p.fill('[data-rp="' + L.elec + '"]', '70'); await p.fill('[data-rp="' + L.courses + '"]', '400');
  await p.check('[data-rppaye="' + L.loyer + '"]'); await p.waitForTimeout(300);
  const bil = await p.evaluate(() => document.getElementById('remplirBilan').innerText.replace(/\s+/g, ' '));
  verif('B. le calcul se fait en direct : 2 100 − 1 120 = 980 € qui restent', /3 sur 12/.test(bil) && /1\s120,00/.test(bil) && /980,00/.test(bil), bil);
  r = await p.evaluate(() => { const t = totals(), F = finsDeMois(t); return {s: t.totalComptes, f: F.finMois, ft: F.finTout}; });
  verif('1. loyer « déjà prélevé » : solde inchangé, fin de mois = 1 250,40 − 70 = 1 180,40 €', Math.abs(r.s - 1250.4) < 0.01 && Math.abs(r.f - 1180.4) < 0.01, JSON.stringify(r));
  await p.waitForTimeout(1500);
  const enBase = await p.evaluate(ids => { const c = window.__store.docs['config/main']; const b = id => (c.lignes.find(l => l.id === id) || {}); return {courses: b(ids.courses).budget, loyer: b(ids.loyer).budget, paye: b(ids.loyer).paye}; }, L);
  verif('B. montants enregistrés dans la base (courses 400, loyer 650 prélevé)', enBase.courses === 400 && enBase.loyer === 650 && enBase.paye === true, JSON.stringify(enBase));
  await p.click('#remplirOk'); await p.waitForTimeout(500);
  verif('A. le tutoriel démarre une fois le budget prêt', await p.evaluate(() => !!document.querySelector('.tuto-carte') && /prêt/.test(document.querySelector('.tuto-carte h3').textContent)));
  verif('A. 1er écran : « Faire le tour » / « Pas maintenant »', await p.evaluate(() => /Faire le tour/.test(document.getElementById('tutoSuiv').textContent) && /Pas maintenant/.test(document.getElementById('tutoPasser').textContent)));
  await p.click('#tutoPasser'); await p.waitForTimeout(300);
  verif('A. « Pas maintenant » dit où le retrouver', /Revoir le tutoriel/.test(await toastTxt(p)));
  r = await p.evaluate(() => document.querySelector('.reste-val') && document.querySelector('.reste-val').textContent);
  verif('Mois : reste = 400,00 € (seules les dépenses courantes)', r && r.replace(/\s/g, ' ') === '400,00 €', r);
  await p.close();

  /* revenu « pas encore reçu » : compté à recevoir, comme avant */
  p = await ouvrir({}, 375, {});
  await p.click('#seedBtn'); await p.waitForTimeout(800);
  await p.fill('#demSolde', '300'); await p.click('#demSoldeOk'); await p.waitForTimeout(300);
  await p.fill('#demRevenu', '2000'); await p.click('#demRevenuPas'); await p.waitForTimeout(400);
  r = await p.evaluate(() => ({s: totals().totalComptes, f: finsDeMois(totals()).finMois, recu: state.data.revenus[0].recu}));
  verif('1. salaire « pas encore reçu » : solde 300 €, fin de mois 2 300 €', Math.abs(r.s - 300) < 0.01 && Math.abs(r.f - 2300) < 0.01 && !r.recu, JSON.stringify(r));
  await p.close();

  verif('aucune erreur JavaScript', !errors.length, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTout est bon.' : '\nAu moins une vérification a échoué.');
  process.exit(ok ? 0 : 1);
})();
