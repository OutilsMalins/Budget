/* Corrections du 30/12/2026 (données inventées) :
   - supprimer une sous-catégorie : un vrai bouton « Supprimer la catégorie » en bas de la fiche ouverte, qu'on peut toucher ;
   - une catégorie principale qui porte le nom d'une de ses sous-catégories : avertissement + bouton pour renommer,
     et on ne peut plus le créer (champ, renommage, rangement) ;
   - ＋ Ajouter : le champ date ne déborde pas sur « Carte du compte ».
   Usage : node tests/doublons.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2026-12';
const seed = {
  'config/main': {monthLabel: 'Décembre 2026', moisCle: M, report: {compte: 1000, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
    lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 700, reel: 700, paye: true},
             {id: 'l2', label: '🎮 Loisirs / Sorties', type: 'variable', budget: 100, reel: 0, groupe: 'Loisirs / Sorties'},
             {id: 'l3', label: 'Ongles', type: 'variable', budget: 40, reel: 0, groupe: 'Loisirs / Sorties'},
             {id: 'l4', label: 'Coiffeur', type: 'variable', budget: 30, reel: 0, groupe: 'Loisirs / Sorties'},
             {id: 'l5', label: 'Abonnements', type: 'fixe', budget: 20, reel: 0},
             {id: 'l6', label: 'Netflix', type: 'fixe', budget: 14, reel: 0},
             {id: 'l7', label: 'Spotify', type: 'fixe', budget: 11, reel: 0},
             {id: 'l8', label: 'Courses', type: 'variable', budget: 400, reel: 0}],
    epargnes: []},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Manucure', posteId: 'l3', montant: 35, paiement: 'carte', compte: 'compte'}
};
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'doublons.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  const p = await browser.newPage({viewport: {width: 375, height: 812}});
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(s => { window.__initStore = s; localStorage.clear(); ['bc_tuto_vu', 'bc_demarrage_ferme', 'bc_cahier'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('bc_anim', '0'); localStorage.setItem('bc_pdfauto', '0'); localStorage.setItem('bc_theme', 'm'); localStorage.setItem('bc_sort', 'groupe'); }, seed);
  await p.goto('file://' + page); await p.waitForTimeout(1200);
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs['config/main'])));
  async function details(){
    await p.click('[data-tab="details"]'); await p.waitForTimeout(250);
    await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-postes': true}); state.posteOuvert = null; render(); }); await p.waitForTimeout(200);
  }

  /* 1. même nom : avertissement + bouton */
  await details();
  const tete = txt(await p.textContent('#postesTable tr.grp-tete'));
  verif('avertissement « à la fois la catégorie principale et une de ses sous-catégories »', tete.includes('à la fois la catégorie principale et une de ses sous-catégories'), tete);
  await p.click('[data-grpdbl="l2"]'); await p.waitForTimeout(300);
  verif('« Renommer la sous-catégorie » ouvre sa fiche, le nom prêt à changer', await p.evaluate(() => state.posteOuvert === 'l2' && document.activeElement === document.querySelector('[data-label-for="l2"]')));
  await p.fill('[data-label-for="l2"]', 'Sorties'); await p.$eval('[data-label-for="l2"]', el => el.dispatchEvent(new Event('change'))); await p.waitForTimeout(500);
  verif('renommée « Sorties » : l\'avertissement disparaît', !(await p.$('.grp-dbl')) && (await D()).lignes.find(l => l.id === 'l2').label.includes('Sorties'));

  /* 2. on ne peut plus le créer */
  await details(); await p.click('[data-posteouvrir="l8"]'); await p.waitForTimeout(200);
  if(await p.$('[data-grpsel-for="l8"]')){ await p.selectOption('[data-grpsel-for="l8"]', '__nouveau'); await p.waitForTimeout(200); } await p.fill('[data-groupe-for="l8"]', 'courses'); await p.$eval('[data-groupe-for="l8"]', el => el.dispatchEvent(new Event('change'))); await p.waitForTimeout(300);
  verif('champ : « Courses » ne peut pas être la catégorie principale de « Courses »', !('groupe' in (await D()).lignes.find(l => l.id === 'l8')));
  await details(); await p.click('[data-grpedit="Loisirs / Sorties"]'); await p.waitForTimeout(200);
  await p.fill('#grpNom', 'Ongles'); await p.click('#grpRenommer'); await p.waitForTimeout(300);
  verif('renommer la catégorie principale du nom d\'une de ses sous-catégories : refusé', (await D()).lignes.filter(l => l.groupe === 'Loisirs / Sorties').length === 3);
  await p.click('#grpFermer'); await p.waitForTimeout(200);
  const P = await p.evaluate(() => rangPropositions().G.map(g => g.nom + ':' + g.ids.join('+')));
  verif('rangement : « Abonnements » n\'est pas rangée dans la catégorie principale « Abonnements »', P.includes('Abonnements:l6+l7') && !P.some(x => /l5/.test(x)), P.join(' | '));

  /* 3. supprimer une sous-catégorie */
  for(const W of [375, 1440]){
    await p.setViewportSize({width: W, height: 900}); await details();
    await p.click('[data-posteouvrir="l4"]'); await p.waitForTimeout(250);
    const info = await p.evaluate(() => { const b = document.querySelector('[data-del="l:l4"]'); if(!b) return null; const R = b.getBoundingClientRect();
      const hit = document.elementFromPoint(R.left + R.width / 2, R.top + R.height / 2); return {txt: b.textContent, h: R.height, touche: hit === b || b.contains(hit)}; });
    verif('à ' + W + ' px : bouton « Supprimer la catégorie » visible, assez grand, qu\'on peut toucher', info && /Supprimer la catégorie/.test(info.txt) && info.h >= 36 && info.touche, JSON.stringify(info));
    const hautX = await p.evaluate(() => { const x = document.querySelector('[data-posteouvrir="l4"]').getBoundingClientRect(); const h = document.elementFromPoint(x.left + x.width / 2, x.top + 4); return !!h.closest('[data-posteouvrir]'); });
    verif('à ' + W + ' px : rien d\'invisible par-dessus le bouton ✕', hautX);
    const large = await p.evaluate(() => document.documentElement.scrollWidth);
    verif('à ' + W + ' px : rien ne dépasse', large <= W, large);
    await (await p.$('[data-posteouvrir="l4"]')).evaluate(e => e.closest('tr').scrollIntoView({block: 'center'}));
    await (await (await p.$('[data-posteouvrir="l4"]')).evaluateHandle(e => e.closest('tr'))).screenshot({path: path.join(out, 'doublons-fiche-' + W + '.png')});
  }
  await p.setViewportSize({width: 375, height: 812});
  await p.click('[data-del="l:l4"]'); await p.waitForTimeout(200);
  await p.click('[data-delok="l:l4"]'); await p.waitForTimeout(400);
  verif('Coiffeur (sous-catégorie sans dépense) supprimée', !(await D()).lignes.some(l => l.id === 'l4'));
  await details(); await p.click('[data-posteouvrir="l3"]'); await p.waitForTimeout(200);
  await p.click('[data-del="l:l3"]'); await p.waitForTimeout(200);
  verif('Ongles (avec une dépense) : on demande où mettre la dépense', !!(await p.$('#delPosteVers')));
  await p.selectOption('#delPosteVers', 'l2'); await p.click('[data-delok="l:l3"]'); await p.waitForTimeout(400);
  const docs = await p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  verif('Ongles supprimée, sa dépense va dans « Sorties »', !docs['config/main'].lignes.some(l => l.id === 'l3') && docs['depenses/a1'].posteId === 'l2');

  /* 4. ＋ Ajouter : le champ date reste dans sa case */
  for(const W of [320, 375, 430]){
    await p.setViewportSize({width: W, height: 800});
    await p.click('[data-tab="ajout"]'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const d = document.getElementById('qaDate'), c = document.querySelector('.qa-cpt'), cs = getComputedStyle(d);
      return {minW: cs.minWidth, fin: Math.round(d.getBoundingClientRect().right), cpt: Math.round(c.getBoundingClientRect().left)}; });
    verif('＋ Ajouter à ' + W + ' px : la date s\'arrête avant « Carte du compte » (largeur minimale 0)', r.minW === '0px' && r.fin <= r.cpt, JSON.stringify(r));
  }
  verif('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(ok ? 'Tout est bon.' : 'Des vérifications ont échoué.');
  process.exit(ok ? 0 : 1);
})();
