/* Intérêts reçus sur un livret (31/12/2026) : ＋ Ajouter → Épargne, « Depuis » = « 💰 Intérêts de la banque ».
   Le solde du livret monte, aucun compte ne baisse, ce n'est pas un versement. Aucun nouveau champ
   (même mécanisme que « corriger le solde » : finOverride). Usage : node tests/interets.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2026-12', AUJ = '2026-12-31T10:00:00';
const seed = {
  'config/main': {monthLabel: 'Décembre 2026', moisCle: M, report: {compte: 1000, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'},
              {id: 'c2', label: 'Autre banque', devise: 'EUR', kind: 'courant'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
    lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 800, reel: 800, paye: true}, {id: 'l5', label: 'Courses', type: 'variable', budget: 400, reel: 0}],
    epargnes: [{id: 'e1', kind: 'livretA', label: 'Livret A', plateforme: '', debut: 1000, finOverride: null, histo: []},
               {id: 'e2', kind: 'bourse', label: 'PEA', plateforme: '', debut: 500, investi: 500, finOverride: null, histo: []}]},
  'versements/v1': {mois: M, date: M + '-05', epId: 'e1', montant: 100, source: 'compte'}
};
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'interets.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  async function ouvrir(W){
    const p = await browser.newPage({viewport: {width: W, height: 900}});
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(x => { window.__initStore = x; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0');
      localStorage.setItem('bc_demarrage_ferme', '1'); localStorage.setItem('bc_theme', 'm'); ['ajout', 'epargne', 'details', 'saisie'].forEach(t => localStorage.setItem('bc_astuce_' + t, '1')); }, seed);
    await p.clock.setFixedTime(new Date(AUJ));
    await p.goto('file://' + page); await p.waitForTimeout(1200);
    return p;
  }
  const docs = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  const etat = p => p.evaluate(() => ({fin: epFin(state.data.epargnes[0]), verse: epVerse(state.data.epargnes[0]), gain: epGain(state.data.epargnes[0]),
    cpt: (function(){ var S = soldesComptes(); return S.compte.epargne; })(), nbV: (state.data.epargnes[0].versements || []).length}));
  const ajoutEp = async p => { await p.evaluate(() => { state.tab = 'ajout'; state.addMode = 'epargne'; render(); }); await p.waitForTimeout(300); };

  let p = await ouvrir(375);
  await ajoutEp(p);
  const opts = await p.$$eval('#vSource option', x => x.map(o => o.value + '|' + o.textContent));
  verif('« Depuis » propose les comptes et « 💰 Intérêts de la banque »', opts.some(o => /^compte\|/.test(o)) && opts.some(o => /^c2\|/.test(o)) && opts.some(o => /^__interets__\|💰 Intérêts de la banque$/.test(o)), opts.join(', '));
  let avant = await etat(p);
  verif('départ : Livret A = 1 100 € (1 000 + 100 versés)', avant.fin === 1100 && avant.cpt === 100, JSON.stringify(avant));
  await p.selectOption('#vSource', '__interets__'); await p.waitForTimeout(200);
  verif('une phrase explique les intérêts', /ne sortent d'aucun compte/.test(txt(await p.textContent('#app'))));
  await p.selectOption('#vPlacement', 'e1'); await p.fill('#vMontant', '25,40'); await p.click('#vAdd'); await p.waitForTimeout(500);
  let apres = await etat(p);
  verif('le solde du livret monte de 25,40 € (1 125,40 €)', Math.abs(apres.fin - 1125.4) < 0.001, JSON.stringify(apres));
  verif('le compte principal ne baisse pas (épargne versée = 100 € comme avant)', apres.cpt === 100);
  verif('ce n\'est pas un versement (« Versé ce mois » reste 100 €)', apres.verse === 100 && apres.nbV === 1);
  let D = await docs(p);
  verif('aucun versement de plus dans la base', Object.keys(D).filter(k => k.startsWith('versements/')).length === 1);
  const e1 = D['config/main'].epargnes.find(e => e.id === 'e1');
  verif('enregistré avec les champs existants (finOverride, verseAuMoment)', e1.finOverride === 1125.4 && e1.verseAuMoment === 100, JSON.stringify(e1));
  verif('message de confirmation', /25,40.*intérêts ajoutés.*Livret A.*1 125,40/.test(txt(await p.$eval('.toast.show', e => e.textContent).catch(() => ''))));
  verif('le choix « Intérêts » reste pour la saisie suivante', (await p.$eval('#vSource', e => e.value)) === '__interets__');
  /* un versement noté ensuite s'ajoute bien par-dessus */
  await p.selectOption('#vSource', 'compte'); await p.fill('#vMontant', '50'); await p.click('#vAdd'); await p.waitForTimeout(500);
  apres = await etat(p);
  verif('un versement noté ensuite s\'ajoute (1 175,40 €)', Math.abs(apres.fin - 1175.4) < 0.001 && apres.cpt === 150, JSON.stringify(apres));
  /* investissement : refusé avec une explication */
  await p.selectOption('#vSource', '__interets__'); await p.selectOption('#vPlacement', 'e2'); await p.fill('#vMontant', '10'); await p.click('#vAdd'); await p.waitForTimeout(400);
  D = await docs(p);
  verif('sur un investissement : refusé avec une explication, rien ne change', /investissement/.test(txt(await p.$eval('.toast.show', e => e.textContent).catch(() => ''))) && D['config/main'].epargnes.find(e => e.id === 'e2').finOverride == null);
  /* onglet Épargne : la ligne « Intérêts et corrections ce mois » */
  await p.evaluate(() => { state.tab = 'epargne'; state.epOpen = 'e1'; render(); }); await p.waitForTimeout(300);
  const info = txt(await p.$$eval('.pl-info', x => x.map(e => e.textContent).join(' | ')));
  verif('Épargne : « Intérêts et corrections ce mois +25,40 € »', /Intérêts et corrections ce mois ?\+25,40/.test(info), info);
  verif('Épargne : le solde affiché est 1 175,40 €', /1 175,40/.test(txt(await p.$eval('.irow.on .iamt', e => e.textContent))));
  verif('375 px : rien ne déborde', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  /* clôture : le solde passe au mois suivant */
  const clos = await p.evaluate(() => { var e = JSON.parse(JSON.stringify(state.data.epargnes[0])); var v = epFin(e); return Math.round(v*100)/100; });
  verif('à la clôture, le solde repris sera 1 175,40 € (début du mois suivant)', clos === 1175.4);
  const n0 = await p.evaluate(() => window.__renders || 0);
  await p.waitForTimeout(1500);
  verif('0 rendu en 1,5 s sans rien toucher', (await p.evaluate(() => window.__renders || 0)) === n0);
  await p.close();

  p = await ouvrir(1440);
  await ajoutEp(p);
  await p.selectOption('#vSource', '__interets__'); await p.waitForTimeout(200);
  verif('1440 px : rien ne déborde', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  await p.close();

  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTout est bon.' : '\nIl y a des échecs.');
  process.exit(ok ? 0 : 1);
})();
