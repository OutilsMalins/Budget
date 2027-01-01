/* Intérêts reçus sur un livret (31/12/2026, accord de l'utilisateur) : liste facultative e.interets = [{id, date, montant, mois}]
   dans chaque livret. Le solde monte, aucun compte ne baisse, ce n'est pas un versement. Ajout depuis l'onglet Épargne
   (bouton du livret, carte de fin d'année) ou ＋ Ajouter → Épargne ; date et montant modifiables, 🗑 avec Annuler.
   Usage : node tests/interets.js */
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
               {id: 'e2', kind: 'bourse', label: 'PEA', plateforme: '', debut: 500, investi: 500, finOverride: null, histo: []},
               {id: 'e3', kind: 'ldds', label: 'LDDS', plateforme: '', debut: 500, finOverride: 520, verseAuMoment: 0, histo: []}]},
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
  const ep = async (p, id) => (await docs(p))['config/main'].epargnes.find(e => e.id === id);
  const etat = p => p.evaluate(() => { const e = state.data.epargnes[0]; return {fin: epFin(e), verse: epVerse(e), cpt: soldesComptes().compte.epargne, nbV: (e.versements || []).length}; });
  const toastTxt = p => p.$eval('.toast.show', e => e.textContent).catch(() => '');
  const epargne = async (p, open) => { await p.evaluate(o => { state.tab = 'epargne'; state.sec = state.sec || {}; state.sec['b-ep'] = true; state.epOpen = o; render(); }, open || null); await p.waitForTimeout(300); };

  let p = await ouvrir(375);
  /* 1. ＋ Ajouter → Épargne → « Intérêts de la banque », date changée */
  await p.evaluate(() => { state.tab = 'ajout'; state.addMode = 'epargne'; render(); }); await p.waitForTimeout(300);
  const opts = await p.$$eval('#vSource option', x => x.map(o => o.value + '|' + o.textContent));
  verif('＋ Ajouter : « Depuis » propose les comptes et « 💰 Intérêts de la banque »', opts.some(o => /^compte\|/.test(o)) && opts.some(o => /^__interets__\|💰 Intérêts de la banque$/.test(o)), opts.join(', '));
  let e = await etat(p);
  verif('départ : Livret A = 1 100 € (1 000 + 100 versés)', e.fin === 1100 && e.cpt === 100, JSON.stringify(e));
  await p.selectOption('#vSource', '__interets__'); await p.waitForTimeout(200);
  verif('une phrase explique les intérêts', /sans sortir d'aucun compte.*Sur un compte/.test(txt(await p.textContent('#app'))));
  await p.selectOption('#vPlacement', 'e1'); await p.fill('#vMontant', '25,40'); await p.fill('#vDate', '2026-12-30'); await p.dispatchEvent('#vDate', 'input');
  await p.click('#vAdd'); await p.waitForTimeout(500);
  e = await etat(p);
  verif('le solde du livret monte de 25,40 € (1 125,40 €)', Math.abs(e.fin - 1125.4) < 0.001, JSON.stringify(e));
  verif('aucun compte ne baisse, pas un versement (« Versé ce mois » = 100 €)', e.cpt === 100 && e.verse === 100 && e.nbV === 1);
  let D = await docs(p);
  verif('aucun versement de plus dans la base', Object.keys(D).filter(k => k.startsWith('versements/')).length === 1);
  let e1 = await ep(p, 'e1');
  verif('enregistré dans la liste « interets » du livret (date choisie, mois en cours)', (e1.interets || []).length === 1 && e1.interets[0].montant === 25.4 && e1.interets[0].date === '2026-12-30' && e1.interets[0].mois === M && e1.finOverride == null, JSON.stringify(e1));
  verif('message avec « Annuler »', /25,40.*intérêts ajoutés.*Livret A.*1 125,40.*Annuler/.test(txt(await toastTxt(p))));
  await p.click('.toast.show .toast-annuler'); await p.waitForTimeout(400);
  verif('« Annuler » retire les intérêts', ((await ep(p, 'e1')).interets || []).length === 0 && (await etat(p)).fin === 1100);
  await p.fill('#vMontant', '25,40'); await p.click('#vAdd'); await p.waitForTimeout(400);
  /* 2. onglet Épargne */
  await epargne(p);
  const rowTxt = txt(await p.$eval('[data-epopen="e1"]', b => b.textContent));
  verif('Épargne, livret fermé : « dont 25,40 € d\'intérêts »', /dont 25,40 € d'intérêts/.test(rowTxt), rowTxt);
  verif('Épargne : carte « Intérêts de fin d\'année » (décembre) pour les livrets sans intérêts', await p.$('.int-carte [data-intcarte="e3"]') !== null && await p.$('.int-carte [data-intcarte="e1"]') === null && await p.$('.int-carte [data-intcarte="e2"]') === null);
  await epargne(p, 'e1');
  verif('livret ouvert : « Intérêts reçus ce mois : 25,40 € » avec date et montant', /Intérêts reçus ce mois : 25,40/.test(txt(await p.$eval('.ep-ints-t', x => x.textContent))) && (await p.$$('[data-intdate]')).length === 1);
  await p.fill('[data-intdate]', '2026-12-31'); await p.dispatchEvent('[data-intdate]', 'change'); await p.waitForTimeout(300);
  verif('la date se change', (await ep(p, 'e1')).interets[0].date === '2026-12-31');
  await p.fill('[data-intmt]', '30'); await p.dispatchEvent('[data-intmt]', 'change'); await p.waitForTimeout(300);
  verif('le montant se change (solde 1 130 €)', (await ep(p, 'e1')).interets[0].montant === 30 && (await etat(p)).fin === 1130);
  await p.click('[data-intdel]'); await p.waitForTimeout(300);
  verif('🗑 retire les intérêts (solde 1 100 €)', ((await ep(p, 'e1')).interets || []).length === 0 && (await etat(p)).fin === 1100);
  await p.click('.toast.show .toast-annuler'); await p.waitForTimeout(300);
  verif('… et « Annuler » les remet', ((await ep(p, 'e1')).interets || []).length === 1 && (await etat(p)).fin === 1130);
  /* 3. bouton « Ajouter des intérêts » du livret, date modifiable */
  await p.click('[data-intadd="e1"]'); await p.waitForTimeout(200);
  verif('bouton « 💰 Ajouter des intérêts » : montant et date (date du jour par défaut)', (await p.$eval('#intDate', x => x.value)) === '2026-12-31' && await p.$('#intMontant') !== null);
  await p.fill('#intDate', '2026-12-28'); await p.fill('#intMontant', '4,60'); await p.click('#intOk'); await p.waitForTimeout(300);
  e1 = await ep(p, 'e1');
  verif('2e intérêt ajouté avec sa date (solde 1 134,60 €)', e1.interets.length === 2 && e1.interets.some(x => x.date === '2026-12-28' && x.montant === 4.6) && Math.abs((await etat(p)).fin - 1134.6) < 0.001);
  await p.click('[data-intadd="e1"]'); await p.click('#intOk'); await p.waitForTimeout(200);
  verif('sans montant : refusé avec un message, rien d\'ajouté', /montant des intérêts/.test(txt(await toastTxt(p))) && (await ep(p, 'e1')).interets.length === 2);
  await p.click('#intNon'); await p.waitForTimeout(200);
  /* 4. correction faite à la main qui était des intérêts */
  await epargne(p, 'e3');
  verif('LDDS : « Solde corrigé à la main ce mois +20 € » et proposition de le ranger', /Solde corrigé à la main ce mois ?\+20,00/.test(txt(await p.textContent('.pl-det'))) && await p.$('[data-corrint="e3"]') !== null);
  await p.click('[data-corrint="e3"]'); await p.waitForTimeout(300);
  const e3 = await ep(p, 'e3');
  verif('… rangée dans « Intérêts reçus », solde inchangé (520 €)', e3.finOverride == null && e3.interets.length === 1 && e3.interets[0].montant === 20 && (await p.evaluate(() => epFin(state.data.epargnes[2]))) === 520, JSON.stringify(e3));
  /* 5. carte de fin d'année : plus de bouton pour les livrets qui ont leurs intérêts ; les comptes restent proposés */
  await epargne(p);
  verif('carte : plus de livret à faire, les comptes sont proposés (pas les espèces)', (await p.$$('[data-intcarte]')).length === 0 && await p.$('[data-intcpt="compte"]') !== null && await p.$('[data-intcpt="c2"]') !== null && await p.$('[data-intcpt="especes"]') === null);
  /* 6. intérêts sur un compte (compte principal, autre banque) = revenu « Intérêts » */
  await p.click('[data-intcpt="c2"]'); await p.waitForTimeout(300);
  verif('le bouton du compte ouvre ＋ Ajouter avec « Intérêts » et ce compte', (await p.$eval('#vSource', e => e.value)) === '__interets__' && (await p.$eval('#vPlacement', e => e.value)) === 'cpt:c2');
  const lieux = await p.$$eval('#vPlacement option', x => x.map(o => o.value));
  verif('« Où » propose les livrets et les comptes, pas les investissements ni les espèces', lieux.includes('e1') && lieux.includes('cpt:compte') && lieux.includes('cpt:c2') && !lieux.includes('e2') && !lieux.includes('cpt:especes'), lieux.join(','));
  const avantC2 = await p.evaluate(() => soldesComptes().c2.revenus);
  await p.fill('#vMontant', '12,50'); await p.click('#vAdd'); await p.waitForTimeout(400);
  let Dc = await docs(p), revI = Dc['config/main'].revenus.find(r => r.label === 'Intérêts');
  verif('intérêts sur un compte : un revenu ponctuel « Intérêts » reçu sur ce compte', !!revI && revI.mode === 'c2' && revI.reel === 12.5 && revI.recu === true && revI.ponctuel === true && revI.budget === 0, JSON.stringify(revI));
  verif('le solde du compte monte de 12,50 €, les livrets ne changent pas', (await p.evaluate(() => soldesComptes().c2.revenus)) - avantC2 === 12.5 && Math.abs((await etat(p)).fin - 1134.6) < 0.001);
  verif('message avec « Annuler »', /12,50.*intérêts notés.*Autre banque.*Annuler/.test(txt(await toastTxt(p))));
  await p.click('.toast.show .toast-annuler'); await p.waitForTimeout(300);
  verif('« Annuler » retire ce revenu', !(await docs(p))['config/main'].revenus.some(r => r.label === 'Intérêts'));
  await p.fill('#vMontant', '12,50'); await p.click('#vAdd'); await p.waitForTimeout(300);
  await epargne(p);
  verif('carte : le compte qui a ses intérêts n\'est plus proposé', await p.$('[data-intcpt="c2"]') === null && await p.$('[data-intcpt="compte"]') !== null);
  /* 7. investissement : pas proposé ; un ancien choix est refusé avec une explication */
  await p.evaluate(() => { state.draftVersement = {date: '2026-12-31', montant: '10', epId: 'e2', source: 'compte'}; state.tab = 'ajout'; state.addMode = 'epargne'; render(); }); await p.waitForTimeout(200);
  await p.selectOption('#vSource', '__interets__'); await p.waitForTimeout(200);
  verif('passer à « Intérêts » avec un investissement choisi : le choix passe sur un livret', (await p.$eval('#vPlacement', e => e.value)) === 'e1');
  await p.evaluate(() => { state.draftVersement.epId = 'e2'; }); await p.fill('#vMontant', '10'); await p.click('#vAdd'); await p.waitForTimeout(400);
  verif('sur un investissement : refusé avec une explication', /investissement/.test(txt(await toastTxt(p))) && !((await ep(p, 'e2')).interets));
  /* 8. mois suivant : les intérêts de décembre sont dans le solde de début, plus comptés deux fois */
  const suite = await p.evaluate(() => { const e = JSON.parse(JSON.stringify(state.data.epargnes[0])); const fin = epFin(e); const k = state.data.moisCle;
    state.data.moisCle = '2027-01'; e.versements = []; e.debut = Math.round(fin*100)/100; const r = epFin(e); state.data.moisCle = k; return [fin, r]; });
  verif('au mois suivant, le solde repris (1 134,60 €) ne recompte pas les intérêts', Math.abs(suite[0] - 1134.6) < 0.001 && Math.abs(suite[1] - 1134.6) < 0.001, JSON.stringify(suite));
  verif('375 px : rien ne déborde', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  await epargne(p, 'e1'); await p.click('[data-intadd="e1"]'); await p.waitForTimeout(200);
  const petits = await p.$$eval('.ep-ints input, .ep-ints button, .int-carte button', x => x.filter(b => b.offsetParent).filter(b => b.getBoundingClientRect().height < 44 || (b.tagName === 'INPUT' && parseFloat(getComputedStyle(b).fontSize) < 16)).map(b => b.outerHTML.slice(0, 60)));
  verif('375 px : champs et boutons des intérêts ≥ 44 px, champs ≥ 16 px', petits.length === 0, petits.join(' | '));
  verif('375 px : rien ne déborde (formulaire ouvert)', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  const n0 = await p.evaluate(() => window.__renders || 0);
  await p.waitForTimeout(1500);
  verif('0 rendu en 1,5 s sans rien toucher', (await p.evaluate(() => window.__renders || 0)) === n0);
  await p.close();

  /* carte : « Pas maintenant » la cache pour le mois ; le bouton ouvre le formulaire du livret */
  p = await ouvrir(1440);
  await epargne(p);
  verif('1440 px : carte de fin d\'année affichée', await p.$('.int-carte') !== null);
  await p.click('[data-intcarte="e1"]'); await p.waitForTimeout(300);
  verif('le bouton de la carte ouvre « Ajouter des intérêts » sur le bon livret', (await p.$eval('#intOk', b => b.getAttribute('data-intpour'))) === 'e1');
  await p.click('#intCarteNon'); await p.waitForTimeout(200);
  verif('« Pas maintenant » cache la carte', await p.$('.int-carte') === null);
  verif('1440 px : rien ne déborde', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  await p.close();

  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTout est bon.' : '\nIl y a des échecs.');
  process.exit(ok ? 0 : 1);
})();
