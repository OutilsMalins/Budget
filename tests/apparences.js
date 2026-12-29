/* Apparences (29/12/2026) : 10 styles au choix ; nouveaux « Calendrier » (l), « Réservoir » (m), « Ticket » (n).
   Vérifie que les chiffres sont les mêmes que d'habitude, le calendrier jour par jour, le réservoir, le ticket,
   le retour au Cahier pour un style retiré, pas d'erreur, pas de boucle de rendu, rien qui dépasse à 320 px.
   Usage : node tests/apparences.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const M = '2026-12', AUJ = '2026-12-14T10:00:00';
/* prévu des dépenses courantes : 400 + 100 = 500 € ; dépensé 150 + 130 = 280 € ; sans catégorie 20 € → reste 200 € ;
   18 jours restants (14 au 31) → 11 € par jour ; 300/500 = 60 % dépensé pour 13/31 = 42 % du mois → « plus vite que prévu » */
const seed = {
  'config/main': {monthLabel: 'Décembre 2026', moisCle: M, report: {compte: 1000, especes: 0},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 2000, recu: true}],
    lignes: [{id: 'l1', label: 'Courses', type: 'variable', budget: 400, reel: 0}, {id: 'l2', label: 'Essence', type: 'variable', budget: 100, reel: 0},
             {id: 'l3', label: 'Électricité', type: 'fixe', budget: 80, reel: 0}],
    epargnes: []},
  'depenses/a1': {mois: M, date: M + '-03', label: 'Leclerc', posteId: 'l1', montant: 150, paiement: 'carte', compte: 'compte'},
  'depenses/a2': {mois: M, date: M + '-04', label: 'Total', posteId: 'l2', montant: 130, paiement: 'carte', compte: 'compte'},
  'depenses/a3': {mois: M, date: M + '-05', label: 'Régularisation', posteId: 'l3', montant: 50, paiement: 'carte', compte: 'compte'},
  'depenses/a4': {mois: M, date: M + '-06', label: 'Divers', montant: 20, paiement: 'carte', compte: 'compte'}
};
const txt = s => String(s || '').replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'apparences.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const errors = [];
  async function ouvrir(W, theme){
    const p = await browser.newPage({viewport: {width: W, height: 900}});
    p.on('pageerror', e => errors.push(theme + ' : ' + e.message));
    await p.addInitScript(([s, t]) => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); localStorage.setItem('bc_anim', '0'); localStorage.setItem('bc_demarrage_ferme', '1');
      localStorage.setItem('bc_cahier', '1'); if(t) localStorage.setItem('bc_theme', t); }, [seed, theme]);
    await p.clock.setFixedTime(new Date(AUJ));
    await p.goto('file://' + page); await p.waitForTimeout(1200);
    return p;
  }
  async function boucle(p){
    await p.evaluate(() => { window.__nR = 0; const r = window.render; window.render = function(){ window.__nR++; return r.apply(this, arguments); }; });
    await p.waitForTimeout(1500); return p.evaluate(() => window.__nR);
  }

  /* la liste des styles */
  let p = await ouvrir(375, 'k');
  await p.click('.hero-gear'); await p.waitForTimeout(300);
  const ids = await p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('[data-themepick]'), b => b.getAttribute('data-themepick')));
  verif('Réglages → Apparence : 10 styles', ids.length === 10, ids.join(','));
  verif('Cahier, Calendrier, Réservoir, Ticket en tête', ids.slice(0, 4).join('') === 'klmn', ids.join(','));
  verif('Océan, Terracotta, Aubergine, Minimal retirés', !ids.some(x => 'fhij'.indexOf(x) > -1));
  await p.click('[data-themepick="l"]'); await p.waitForTimeout(300); await p.click('[data-tab="saisie"]'); await p.waitForTimeout(400);
  verif('choisir « Calendrier » dans Réglages l\'applique (calendrier sur Mois)', await p.evaluate(() => document.documentElement.getAttribute('data-theme') === 'l' && !!document.querySelector('.cal-grille')));
  await p.close();
  p = await ouvrir(375, 'f');
  verif('un style retiré (Océan) revient au Cahier', await p.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'k');
  const resteK = txt(await p.textContent('.solde-card .reste-val'));
  verif('Cahier : reste 200,00 €', resteK === '200,00 €', resteK);
  await p.close();

  /* style de départ : Réservoir pour un nouveau téléphone ; Cahier (une fois) pour un téléphone déjà utilisé ; un choix fait est gardé */
  async function ouvrirBrut(cles){
    const q = await browser.newPage({viewport: {width: 375, height: 900}});
    q.on('pageerror', e => errors.push('départ : ' + e.message));
    await q.addInitScript(([s, c]) => { window.__initStore = s; if(!sessionStorage.getItem('fait')){ localStorage.clear(); for(const k in c) localStorage.setItem(k, c[k]); sessionStorage.setItem('fait', '1'); } }, [seed, cles]);
    await q.clock.setFixedTime(new Date(AUJ));
    await q.goto('file://' + page); await q.waitForTimeout(1200);
    return q;
  }
  const th = q => q.evaluate(() => document.documentElement.getAttribute('data-theme'));
  p = await ouvrirBrut({});
  verif('nouveau téléphone : style de départ « Réservoir »', (await th(p)) === 'm', await th(p));
  await p.reload(); await p.waitForTimeout(1000);
  verif('nouveau téléphone, 2e ouverture : toujours Réservoir', (await th(p)) === 'm');
  await p.close();
  p = await ouvrirBrut({bc_tuto_vu: '1'});
  verif('téléphone déjà utilisé (tutoriel vu, sans style) : Cahier', (await th(p)) === 'k', await th(p));
  await p.close();
  p = await ouvrirBrut({bc_cahier: '1', bc_theme: 'c'});
  verif('style déjà choisi (Corail) : gardé', (await th(p)) === 'c', await th(p));
  await p.close();

  /* A. Calendrier */
  p = await ouvrir(375, 'l');
  const cal = await p.evaluate(() => {
    const L = Array.prototype.slice.call(document.querySelectorAll('.cal-grille li'));
    const j = n => L[n - 1];
    return {n: L.length, debut: L[0] && L[0].style.gridColumnStart, auj: document.querySelectorAll('.cal-grille li.auj').length, aujN: (document.querySelector('.cal-grille li.auj b') || {}).textContent,
      j3: j(3).className + '|' + ((j(3).querySelector('em') || {}).textContent || ''), j4: j(4).className, j5: j(5).className + '|' + ((j(5).querySelector('em') || {}).textContent || ''),
      j6: j(6).className + '|' + ((j(6).querySelector('em') || {}).textContent || ''), j7: j(7).className, futurs: document.querySelectorAll('.cal-grille li.futur').length,
      jour: document.querySelector('.cal-jour b').textContent, phrase: document.querySelector('.cal-phrase').textContent, leg: document.querySelector('.cal-leg').textContent,
      vh: j(3).querySelector('.vh').textContent};
  });
  verif('calendrier : 31 jours, le 1er un mardi', cal.n === 31 && cal.debut === '2', cal.n + ' / ' + cal.debut);
  verif('aujourd\'hui (14) entouré', cal.auj === 1 && cal.aujN === '14', cal.aujN);
  verif('le 3 : 150 € (au-dessus des 16 € par jour) en rouge', cal.j3 === 'haut|150', cal.j3);
  verif('le 4 : 130 € en rouge', cal.j4 === 'haut', cal.j4);
  verif('le 5 : prélèvement (Électricité) pas compté', cal.j5 === 'rien|', cal.j5);
  verif('le 6 : dépense sans catégorie comptée (20 €)', cal.j6 === 'haut|20', cal.j6);
  verif('le 7 : rien dépensé', cal.j7 === 'rien', cal.j7);
  verif('jours à venir (15 au 31) en pointillés', cal.futurs === 17, cal.futurs);
  verif('« 11 € par jour »', txt(cal.jour) === '11 €', cal.jour);
  verif('phrase : reste 200,00 €, 18 jours', /200,00 €/.test(txt(cal.phrase)) && /18 jours/.test(cal.phrase), txt(cal.phrase));
  verif('légende : prévu par jour = 500 / 31 ≈ 16 €', /16 € par jour/.test(txt(cal.leg)), txt(cal.leg));
  verif('texte lu par VoiceOver pour chaque jour', /150,00 €, au-dessus/.test(txt(cal.vh)), txt(cal.vh));
  verif('Calendrier : 0 rendu en 1,5 s sans rien toucher', (await boucle(p)) === 0);
  await p.close();

  /* B. Réservoir */
  p = await ouvrir(375, 'm');
  const res = await p.evaluate(() => ({eau: document.querySelector('.tank-eau').style.height, ligne: document.querySelector('.tank-ligne').style.bottom,
    reste: document.querySelector('.tank-txt .reste-val').textContent, note: document.querySelector('.tank-note').textContent, jour: document.querySelector('.tank-txt .reste-jour').textContent,
    niv: Array.prototype.map.call(document.querySelectorAll('.pm'), x => x.querySelector('.pm-nom').textContent + ':' + x.style.getPropertyValue('--niv')).join(' '),
    eauCat: (function(){ const c = Array.prototype.find.call(document.querySelectorAll('.pm'), x => /Courses/.test(x.textContent)); return getComputedStyle(c.querySelector('.pm-jauge i')).height; })()}));
  verif('réservoir rempli à 40 % (200 / 500)', res.eau === '40%', res.eau);
  verif('trait « aujourd\'hui » à 58 % (18 jours sur 31)', res.ligne === '58%', res.ligne);
  verif('Réservoir : reste 200,00 €, 11 € par jour', txt(res.reste) === '200,00 €' && /11 € par jour pendant 18 jours/.test(txt(res.jour)), txt(res.reste) + ' / ' + txt(res.jour));
  verif('sous le trait : « plus vite que prévu »', /plus vite que prévu/.test(res.note), res.note);
  verif('petits réservoirs : Courses 63 %, Essence (dépassée) 0 %', /Courses:63%/.test(res.niv) && /Essence:0%/.test(res.niv), res.niv);
  verif('l\'eau du petit réservoir Courses se voit (hauteur > 0)', parseFloat(res.eauCat) > 20, res.eauCat);
  verif('Réservoir : 0 rendu en 1,5 s', (await boucle(p)) === 0);
  await p.close();

  /* C. Ticket */
  p = await ouvrir(375, 'n');
  const tk = await p.evaluate(() => ({l: Array.prototype.map.call(document.querySelectorAll('.tk-l'), x => Array.prototype.map.call(x.children, c => c.textContent).filter(Boolean).join(' ')).join(' / '),
    reste: document.querySelector('.tk-total .reste-val').textContent, tampon: (document.querySelector('.tk-tampon') || {}).textContent, ent: document.querySelector('.tk-ent span').textContent}));
  verif('ticket : prévu 500,00 / déjà dépensé − 280,00 / sans catégorie − 20,00', txt(tk.l) === 'Prévu pour le mois 500,00 / Déjà dépensé − 280,00 / Sans catégorie − 20,00', txt(tk.l));
  verif('Ticket : il reste 200,00 €', txt(tk.reste) === '200,00 €', tk.reste);
  verif('tampon « trop vite »', tk.tampon === 'trop vite', tk.tampon);
  verif('« du 1er au 14 décembre »', tk.ent === 'du 1er au 14 décembre', tk.ent);
  verif('Ticket : 0 rendu en 1,5 s', (await boucle(p)) === 0);
  await p.close();

  /* rien ne dépasse sur un petit téléphone (320 px), sur tous les onglets */
  for(const t of ['l', 'm', 'n']){
    p = await ouvrir(320, t);
    const larges = [];
    for(const tab of ['saisie', 'details', 'ajout', 'epargne', 'bilan', 'reglages']){
      await p.click('.tabbar [data-tab="' + tab + '"], .hero-gear[data-tab="' + tab + '"]'); await p.waitForTimeout(300);
      const w = await p.evaluate(() => document.documentElement.scrollWidth);
      if(w > 320) larges.push(tab + ':' + w);
    }
    verif('style ' + t + ' : rien ne dépasse à 320 px', !larges.length, larges.join(' '));
    await p.close();
  }
  verif('aucune erreur JavaScript', !errors.length, errors.join(' | '));
  await browser.close();
  console.log(ok ? '\nTout est bon.' : '\nIl y a des échecs.');
  process.exit(ok ? 0 : 1);
})();
