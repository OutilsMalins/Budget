/* L'appli quittée juste après une saisie (30/12/2026) : tout part tout de suite au lieu d'attendre la demi-seconde habituelle,
   et une dépense tapée mais pas encore ajoutée (＋ Ajouter) revient à la réouverture.
   Usage : node tests/sauvegarde.js */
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
             {id: 'l5', label: 'Courses', type: 'variable', budget: 400, reel: 0},
             {id: 'l6', label: 'Santé', type: 'variable', budget: 50, reel: 0}],
    epargnes: []},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Leclerc', posteId: 'l5', montant: 45, paiement: 'carte', compte: 'compte'}
};
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'sauvegarde.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  /* page servie par une petite adresse locale (http) plutôt qu'ouverte comme fichier : avec file://, le navigateur du test
     perdait parfois localStorage au rechargement, et le test échouait au hasard (31/12/2026) */
  const http = require('http');
  const serveur = http.createServer((q, r) => { r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); r.end(fs.readFileSync(page)); });
  await new Promise(f => serveur.listen(0, '127.0.0.1', f));
  const URL_PAGE = 'http://127.0.0.1:' + serveur.address().port + '/sauvegarde.html';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({viewport: {width: 375, height: 812}});
  const errors = [];
  await ctx.addInitScript(s => { window.__initStore = s;
    if(!sessionStorage.getItem('dejaVu')){ localStorage.clear(); sessionStorage.setItem('dejaVu', '1'); }
    localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0'); localStorage.setItem('bc_demarrage_ferme', '1'); localStorage.setItem('bc_theme', 'k'); }, seed);
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.clock.install({time: new Date(AUJ)});
  await p.goto(URL_PAGE); await p.clock.runFor(1500);
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  /* l'appli passe en arrière-plan (écran d'accueil, autre appli) */
  const quitter = () => p.evaluate(() => { Object.defineProperty(document, 'visibilityState', {get: () => 'hidden', configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
  const revenir = () => p.evaluate(() => { Object.defineProperty(document, 'visibilityState', {get: () => 'visible', configurable: true}); });

  /* 1. un montant prévu tapé puis l'appli quittée aussitôt : enregistré sans attendre */
  await p.evaluate(() => { state.remplir = true; render(); }); await p.clock.runFor(300);
  await p.fill('[data-rp="l5"]', '420');
  await quitter(); await p.clock.runFor(50);
  verif('montant prévu enregistré dès que l\'appli est quittée (avant la demi-seconde)', (await D())['config/main'].lignes.find(l => l.id === 'l5').budget === 420);
  await revenir();
  await p.evaluate(() => { state.remplir = false; render(); }); await p.clock.runFor(300);

  /* 2. une dépense modifiée puis l'appli quittée aussitôt */
  await p.evaluate(() => deps.edit('a1', 'montant', 47.5)); await quitter(); await p.clock.runFor(50);
  verif('dépense modifiée enregistrée dès que l\'appli est quittée', (await D())['depenses/a1'].montant === 47.5);
  await revenir();

  /* 3. une dépense tapée dans ＋ Ajouter mais pas encore ajoutée */
  await p.click('[data-tab="ajout"]'); await p.clock.runFor(300);
  await p.fill('#qaLabel', 'Pharmacie'); await p.fill('#qaMontant', '12,40'); await p.clock.runFor(100);
  await quitter(); await p.clock.runFor(50);
  verif('brouillon gardé sur ce téléphone', !!(await p.evaluate(() => localStorage.getItem('bc_brouillon'))));
  verif('brouillon : rien n\'est ajouté au budget tant qu\'on n\'a pas touché « Ajouter »', Object.keys(await D()).filter(k => k.startsWith('depenses/')).length === 1);
  /* l'appli est fermée puis rouverte */
  await p.reload(); await p.clock.runFor(1500);
  await p.click('[data-tab="ajout"]'); await p.clock.runFor(300);
  verif('à la réouverture, la saisie revient (nom et montant)', (await p.inputValue('#qaLabel')) === 'Pharmacie' && (await p.inputValue('#qaMontant')) === '12,40');
  verif('un message le dit', ((await p.textContent('#toast').catch(() => '')) || '').includes('saisie non terminée'));
  await p.click('#qaAdd'); await p.clock.runFor(500);
  const d = await D();
  verif('ajoutée ensuite normalement (12,40 €)', Object.values(d).some(x => x && x.label === 'Pharmacie' && x.montant === 12.4));
  await quitter(); await p.clock.runFor(50);
  verif('après l\'ajout, plus de brouillon', !(await p.evaluate(() => localStorage.getItem('bc_brouillon'))));
  await revenir();

  /* 4. un vieux brouillon (plus de 12 h) n'est pas repris */
  await p.evaluate(() => localStorage.setItem('bc_brouillon', JSON.stringify({t: Date.now() - 13 * 3600 * 1000, mois: '2026-12', d: {label: 'Vieux', montant: '3'}})));
  await p.reload(); await p.clock.runFor(1500);
  await p.click('[data-tab="ajout"]'); await p.clock.runFor(300);
  verif('brouillon de plus de 12 h : pas repris', (await p.inputValue('#qaLabel')) === '');

  /* 5. rien à enregistrer : quitter ne casse rien */
  await quitter(); await p.clock.runFor(100); await revenir();
  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close(); serveur.close();
  console.log(ok ? '\nTout est bon.' : '\nAu moins un échec.');
  process.exit(ok ? 0 : 1);
})();
