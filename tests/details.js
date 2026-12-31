/* « Détails » au lieu du nom de la dépense (31/12/2026) : la sous-catégorie dit ce qu'est la dépense (Coiffeur),
   le texte tapé devient « Détails (facultatif) ». Remboursement : « De quelle dépense ? » choisit sa catégorie.
   Même champ qu'avant (label). Usage : node tests/details.js */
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
  'depenses/a1': {mois: M, date: M + '-03', label: 'Manucure', posteId: 'l3', montant: 45, paiement: 'carte', compte: 'compte'},
  'depenses/a2': {mois: M, date: M + '-10', label: 'Coiffeur', posteId: 'l4', montant: 25, paiement: 'carte', compte: 'compte'},
  'mois/2026-11': {id: '2026-11', label: 'Novembre 2026', snapshot: {lignes: [{id: 'l6', label: 'Pharmacie', type: 'variable', budget: 30}],
    achats: [{id: 'h1', date: '2026-11-20', label: 'Dr Martin', posteId: 'l6', montant: 50}]}, totals: {}}
};
const sansGroupe = {'config/main': Object.assign({}, seed['config/main'], {groupes: [],
  lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 800, reel: 800, paye: true}, {id: 'l5', label: 'Courses', type: 'variable', budget: 400, reel: 0}]})};
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'details.html');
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
  await p.evaluate(() => { state.tab = 'ajout'; state.addMode = 'carte'; render(); }); await p.waitForTimeout(300);
  verif('＋ Ajouter : le champ texte s\'appelle « Détails (facultatif) »', /Détails \(facultatif\)/.test(await p.$eval('#qaLabel', e => e.placeholder + e.getAttribute('aria-label'))));
  const ordre = await p.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(); return r('qaPoste').top < r('qaLabel').top - 5; });
  verif('375 px : la catégorie est au-dessus des détails', ordre);
  /* dépense sans détails */
  await p.selectOption('#qaPoste', 'l5'); await p.fill('#qaMontant', '12'); await p.click('#qaAdd'); await p.waitForTimeout(400);
  let docs = await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  let nv = Object.keys(docs).filter(k => k.startsWith('depenses/')).map(k => docs[k]).find(a => a.montant === 12);
  verif('une dépense sans détails s\'ajoute (catégorie + montant suffisent)', !!nv && nv.posteId === 'l5' && nv.label === '', JSON.stringify(nv));
  await p.evaluate(() => { state.tab = 'details'; render(); }); await p.waitForTimeout(300);
  const lignes = await p.$$eval('.dep-lbl', x => x.map(e => e.childNodes[0].textContent + ' | ' + e.querySelector('em').textContent));
  verif('liste : la catégorie en gros, sans « (sans libellé) »', lignes.some(t => /^Courses \| (Compte principal)?$/.test(t)) && !lignes.some(t => /sans libellé/.test(t)), lignes.join(' ; '));
  verif('liste : les détails en petit dessous', lignes.some(t => /^Ongles \| Manucure/.test(t)), lignes.join(' ; '));
  verif('ancien nom identique à la catégorie : pas répété (Coiffeur · Coiffeur)', lignes.some(t => /^Coiffeur \| (Compte principal)?$/.test(t)), lignes.join(' ; '));
  await p.click('.dep-line'); await p.waitForTimeout(200);
  verif('modifier une dépense : champ « Détails (facultatif) »', (await p.$eval('.de-label', e => e.placeholder)) === 'Détails (facultatif)');
  /* remboursement : « De quelle dépense ? » */
  await p.evaluate(() => { state.tab = 'ajout'; state.addMode = 'remb'; state.draft = null; render(); }); await p.waitForTimeout(300);
  const opts = await p.$$eval('#qaRembDe option', x => x.map(o => o.textContent));
  verif('remboursement : « De quelle dépense ? » liste les dépenses du mois', opts.some(t => /03\/12 · Ongles · Manucure · 45,00/.test(t)), opts.join(' | '));
  verif('… et celles du dernier mois clôturé', opts.some(t => /20\/11 · Pharmacie · Dr Martin · 50,00/.test(t)) && (await p.$$eval('#qaRembDe optgroup', x => x.map(g => g.label))).indexOf('Novembre 2026') > -1, opts.join(' | '));
  const vH = await p.$$eval('#qaRembDe option', x => (x.find(o => /Dr Martin/.test(o.textContent)) || {}).value);
  await p.selectOption('#qaRembDe', vH); await p.waitForTimeout(300);
  verif('choisir « Dr Martin » (novembre) met la catégorie Pharmacie', (await p.$eval('#qaPoste', e => e.value)) === 'l6');
  verif('… sans rien écrire dans les détails', (await p.inputValue('#qaLabel')) === '');
  await p.fill('#qaLabel', 'Mutuelle'); await p.fill('#qaMontant', '35'); await p.click('#qaAdd'); await p.waitForTimeout(400);
  docs = await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  nv = Object.keys(docs).filter(k => k.startsWith('depenses/')).map(k => docs[k]).find(a => a.montant === -35);
  verif('le remboursement est enregistré dans Pharmacie, lié à la dépense de novembre', !!nv && nv.posteId === 'l6' && nv.label === 'Mutuelle' && nv.rembDe && nv.rembDe.id === 'h1' && nv.rembDe.mois === '2026-11', JSON.stringify(nv));
  verif('le choix est remis à zéro pour la saisie suivante', (await p.$eval('#qaRembDe', e => e.value)) === '');
  /* lien vers une dépense de ce mois : « remboursé » et « reste à votre charge » */
  const vC = await p.$$eval('#qaRembDe option', x => (x.find(o => /Manucure/.test(o.textContent)) || {}).value);
  await p.selectOption('#qaRembDe', vC); await p.fill('#qaMontant', '15'); await p.click('#qaAdd'); await p.waitForTimeout(400);
  await p.evaluate(() => { state.tab = 'details'; render(); }); await p.waitForTimeout(300);
  const tx = await p.$$eval('.dep-lbl', x => x.map(e => e.textContent));
  verif('liste : la dépense affiche « remboursé 15,00 € »', tx.some(t => /^Ongles.*remboursé 15,00.*Manucure/.test(t.replace(/[\u202f\u00a0]/g, ' '))), tx.join(' ; '));
  verif('liste : le remboursement dit de quelle dépense il vient', tx.some(t => /Remboursement de la dépense du 20\/11 \(Dr Martin\)/.test(t)) && tx.some(t => /Remboursement de la dépense du 03\/12 \(Manucure\)/.test(t)), tx.join(' ; '));
  await p.evaluate(() => { state.depOpen = 'a1'; render(); }); await p.waitForTimeout(200);
  verif('dépense ouverte : « Reste à votre charge : 30,00 € »', /Reste à votre charge : 30,00/.test((await p.$eval('.de-rembinfo', e => e.textContent)).replace(/[\u202f\u00a0]/g, ' ')));
  /* changer ou retirer le lien d'un remboursement déjà noté */
  const idR = Object.keys(docs).filter(k => k.startsWith('depenses/')).find(k => docs[k].montant === -35).slice(9);
  await p.evaluate(id => { state.depOpen = id; render(); }, idR); await p.waitForTimeout(200);
  verif('remboursement ouvert : « De quelle dépense ? » montre la dépense liée', (await p.$eval('[data-arembde]', e => e.value)) === 'h:2026-11:h1');
  await p.selectOption('[data-arembde]', ''); await p.waitForTimeout(400);
  docs = await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  verif('« aucune » retire le lien (null), le reste ne change pas', docs['depenses/' + idR].rembDe === null && docs['depenses/' + idR].montant === -35 && docs['depenses/' + idR].posteId === 'l6');
  await p.selectOption('[data-arembde]', 'c:a2'); await p.waitForTimeout(400);
  docs = await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  verif('lier à « Coiffeur » : lien et catégorie suivent', docs['depenses/' + idR].rembDe.id === 'a2' && docs['depenses/' + idR].posteId === 'l4', JSON.stringify(docs['depenses/' + idR]));
  await p.evaluate(() => { state.tab = 'ajout'; render(); }); await p.waitForTimeout(200);
  /* doublon possible sans détails */
  await p.evaluate(() => { state.addMode = 'carte'; state.draft = null; render(); }); await p.waitForTimeout(200);
  for(let i = 0; i < 2; i++){ await p.selectOption('#qaPoste', 'l5'); await p.fill('#qaMontant', '8,50'); await p.click('#qaAdd'); await p.waitForTimeout(300); }
  verif('doublon possible repéré même sans détails (même catégorie, même montant, même jour)', await p.evaluate(() => doublonsPossibles().some(x => +x.a.montant === 8.5)));
  verif('375 px : rien ne déborde', !(await deborde(p)));
  verif('0 rendu en 1,5 s sans rien toucher', await p.evaluate(async () => { let n = 0; const r = window.render; window.render = function(){ n++; return r.apply(this, arguments); }; await new Promise(f => setTimeout(f, 1500)); window.render = r; return n === 0; }));
  await p.close();

  p = await ouvrir(seed, 1440);
  await p.evaluate(() => { state.tab = 'ajout'; state.addMode = 'remb'; render(); }); await p.waitForTimeout(300);
  verif('1440 px : rien ne déborde, « De quelle dépense ? » visible', !(await deborde(p)) && await p.isVisible('#qaRembDe'));
  await p.close();

  verif('aucune erreur JavaScript', !errors.length, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTout est bon.' : '\nDES VÉRIFICATIONS ONT ÉCHOUÉ');
  process.exit(ok ? 0 : 1);
})();
