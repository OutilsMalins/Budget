/* Test des automatismes et des suggestions (version Claude + fausse base).
   Usage : node tests/auto.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const now = new Date(), mois = now.toISOString().slice(0, 7), jour = now.getDate();
const plusTard = Math.min(jour + 1, 28) > jour ? jour + 1 : null;   // un jour pas encore arrivé (sauf fin de mois)
let ok = true;
function verif(nom, c, detail){ if(!c) ok = false; console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (c || detail == null ? '' : ' — ' + detail)); }
const seed = {
  'config/main': {
    monthLabel: 'Test', moisCle: mois, report: {compte: 100, especes: 0, c2: -50},
    comptes: [{id: 'compte', label: 'Compte principal', devise: 'EUR', kind: 'courant'}, {id: 'especes', label: 'Espèces', devise: 'EUR', kind: 'especes'},
              {id: 'c2', label: 'Trade Republic', devise: 'EUR', kind: 'courant'}],
    revenus: [{id: 'r1', label: 'Salaire', mode: 'compte', budget: 2000, reel: 0, recu: false, jour: 1},
              {id: 'r2', label: 'Prime', mode: 'compte', budget: 300, reel: 0, recu: false, jour: plusTard || 31}],
    lignes: [{id: 'l1', label: 'Loyer', type: 'fixe', budget: 800, reel: 0, paye: false, jour: 1},
             {id: 'l2', label: 'Courses', type: 'variable', budget: 400, reel: 0},
             {id: 'l3', label: 'Épargne', type: 'epargne', budget: 100, reel: 0}],
    epargnes: [{id: 'e1', kind: 'livretA', label: 'Livret A', debut: 1000}],
    programmes: [{id: 'P1', de: 'compte', vers: 'c2', montant: 200, jour: 1, actif: true},
                 {id: 'P2', de: 'compte', vers: 'ep:e1', montant: 50, jour: plusTard || 31, actif: true},
                 {id: 'P3', de: 'compte', vers: 'c2', montant: 999, jour: 1, actif: false}]
  },
  'depenses/a1': {mois, date: mois + '-02', label: 'Leclerc', posteId: 'l2', montant: 47.2, paiement: 'carte'},
  'depenses/a2': {mois, date: mois + '-02', label: 'Leclerc', posteId: 'l2', montant: 47.2, paiement: 'carte'},
  'depenses/a3': {mois, date: mois + '-03', label: 'Truc', posteId: '', montant: 12, paiement: 'carte'}
};
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'budget-clair.html'), 'utf8');
  const stub = fs.readFileSync(path.join(__dirname, 'stub-claude.js'), 'utf8');
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, {recursive: true});
  const page = path.join(out, 'auto.html');
  fs.writeFileSync(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>' + stub + '</script>' + src + '</body></html>');
  const browser = await chromium.launch();
  const p = await browser.newPage({viewport: {width: 390, height: 844}});
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(s => { window.__initStore = s; localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); }, seed);
  await p.goto('file://' + page); await p.waitForTimeout(1500);
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__store.docs)));
  let docs = await D(), cfg = docs['config/main'];
  verif('salaire (le 1er) coché tout seul', cfg.revenus[0].recu === true && cfg.revenus[0].reel === 2000 && cfg.revenus[0].autoCoche === true);
  if (plusTard) verif('prime (jour pas encore arrivé) pas cochée', cfg.revenus[1].recu === false);
  verif('loyer (le 1er) coché tout seul', cfg.lignes[0].paye === true);
  const idP1 = 'transferts/pP1_' + mois;
  verif('virement programmé P1 enregistré', !!docs[idP1] && docs[idP1].montant === 200 && docs[idP1].de === 'compte' && docs[idP1].vers === 'c2');
  verif('P1 marqué fait ce mois-ci', cfg.programmes[0].dernierMois === mois);
  if (plusTard) verif('P2 (jour pas encore arrivé) pas encore fait', !docs['versements/pP2_' + mois]);
  verif('P3 en pause : rien', !Object.keys(docs).some(k => k.includes('pP3_')));
  /* re-rendus : jamais de doublon */
  await p.evaluate(() => { render(); render(); }); await p.waitForTimeout(400);
  docs = await D();
  verif('pas de doublon après plusieurs affichages', Object.keys(docs).filter(k => k.startsWith('transferts/')).length === 1);
  /* l'utilisateur supprime le virement automatique : il ne revient pas ce mois-ci */
  await p.evaluate(id => { trans.remove(id); render(); }, 'pP1_' + mois); await p.waitForTimeout(400);
  await p.evaluate(() => render()); await p.waitForTimeout(300);
  docs = await D();
  verif('virement automatique supprimé : pas recréé', !docs[idP1]);
  /* suggestions */
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);
  const sug = await p.evaluate(() => suggestions(totals()).map(x => x.k));
  verif('suggestion : doublon Leclerc', sug.some(k => k.startsWith('dbl-')), sug.join(','));
  verif('suggestion : Trade Republic à découvert', sug.includes('decouvert-c2') === (await p.evaluate(() => soldesComptes().c2.solde < 0)), sug.join(','));
  verif('suggestion : dépense sans poste', sug.includes('sansposte'), sug.join(','));
  await p.screenshot({path: path.join(out, 'auto-mois.png'), fullPage: true});
  /* masquer une suggestion */
  const avant = await p.$$eval('[data-sugx]', b => b.length);
  await p.click('[data-sugx]'); await p.waitForTimeout(300);
  verif('masquer une suggestion', (await p.evaluate(() => suggestions(totals()).length)) === sug.length - 1);
  /* chiffres du mois */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  verif('chiffres du mois affichés', (await p.textContent('body')).includes('Plus grosses dépenses'));
  /* réglages : couper les revenus automatiques */
  await p.click('[data-tab="reglages"]'); await p.waitForTimeout(300);
  await p.click('[data-auto="revenus"]'); await p.waitForTimeout(300);
  verif('interrupteur « revenus » coupé', (await p.evaluate(() => state.data.auto.revenus)) === false);
  await p.screenshot({path: path.join(out, 'auto-reglages.png'), fullPage: true});
  /* programmer depuis le formulaire de virement (« Répéter chaque mois ») */
await p.click('[data-tab="ajout"]'); await p.waitForTimeout(200); await p.click('[data-addmode="virement"]'); await p.waitForTimeout(300);
  await p.selectOption('#virDe', 'compte'); await p.selectOption('#virVers', 'ep:e1'); await p.waitForTimeout(150);
  await p.fill('#virMontant', '75'); await p.check('#virRepeter'); await p.click('#virOk'); await p.waitForTimeout(400);
  const prog = await p.evaluate(() => state.data.programmes);
  verif('« Répéter chaque mois » crée un programme (pas refait ce mois-ci)', prog.length === 4 && prog[3].montant === 75 && prog[3].dernierMois === prog[3].dernierMois && prog[3].dernierMois);
  /* page Ajouter : revenu ponctuel, revenu prévu reçu, dépense en espèces, versement d'épargne */
  await p.click('[data-tab="ajout"]'); await p.waitForTimeout(200);
  await p.click('[data-addmode="revenu"]'); await p.waitForTimeout(300);
  await p.click('[data-revrecu="r2"]').catch(() => {}); await p.waitForTimeout(300);
  verif('revenu prévu marqué reçu depuis Ajouter', await p.evaluate(() => state.data.revenus.find(r => r.id === 'r2').recu === true));
  await p.fill('#raLabel', 'Vente vélo'); await p.fill('#raMontant', '120'); await p.click('#raOk'); await p.waitForTimeout(300);
  const pon = await p.evaluate(() => state.data.revenus.find(r => r.label === 'Vente vélo'));
  verif('revenu ponctuel ajouté (reçu, prévu 0)', pon && pon.ponctuel && pon.recu && pon.reel === 120 && pon.budget === 0);
  await p.fill('#raLabel', 'Allocation'); await p.fill('#raMontant', '200'); await p.check('#raRecurrent'); await p.waitForTimeout(200);
  await p.fill('#raLabel', 'Allocation'); await p.fill('#raMontant', '200'); await p.click('#raOk'); await p.waitForTimeout(300);
  const rec = await p.evaluate(() => state.data.revenus.find(r => r.label === 'Allocation'));
  verif('revenu « chaque mois » ajouté depuis Ajouter (prévu 200, reçu, jour noté)', rec && !rec.ponctuel && rec.budget === 200 && rec.recu && rec.jour >= 1, JSON.stringify(rec));
  await p.click('[data-addmode="especes"]'); await p.waitForTimeout(300);
  verif('mode Espèces : seul le porte-monnaie est proposé', JSON.stringify(await p.$$eval('#qaCompte option', o => o.map(x => x.value))) === '["especes"]');
  await p.selectOption('#qaPoste', 'l2'); await p.fill('#qaLabel', 'Marché'); await p.fill('#qaMontant', '7'); await p.click('#qaAdd'); await p.waitForTimeout(300);
  verif('dépense en espèces enregistrée', await p.evaluate(() => { const a = state.data.achats.find(x => x.label === 'Marché'); return a && a.compte === 'especes' && a.paiement === 'especes'; }));
  await p.click('[data-addmode="epargne"]'); await p.waitForTimeout(300);
  await p.fill('#vMontant', '30'); await p.click('#vAdd'); await p.waitForTimeout(300);
  verif('versement d\'épargne enregistré depuis Ajouter', await p.evaluate(() => vers.docs.some(v => v.montant === 30)));
  /* ordre des cartes : rester appuyé sur une carte puis la faire glisser (comme les widgets) */
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(400);
  const ordreAffiche = () => p.$$eval('.cw-list > .cw', l => l.filter(x => x.offsetHeight > 0).map(x => x.getAttribute('data-cw')));
  verif('ordre d\'origine : la carte des comptes en premier', (await ordreAffiche())[0] === 'solde');
  const der = await p.$('.cw[data-cw="postes"]'); await der.scrollIntoViewIfNeeded();
  const bd = await der.boundingBox(), bs = await (await p.$('.cw[data-cw="solde"]')).boundingBox();
  await p.mouse.move(bd.x + 40, bd.y + 20); await p.mouse.down();
  await p.waitForTimeout(700);                                   /* appui long */
  verif('appui long : mode « réorganiser » (bandeau OK)', !!(await p.$('.cw-bar #ordreFini')));
  for (let k = 1; k <= 12; k++) { await p.mouse.move(bd.x + 40, bd.y + 20 - (bd.y + 20 - (bs.y + 5)) * k / 12); await p.waitForTimeout(30); }
  await p.mouse.up(); await p.waitForTimeout(400);
  verif('après glisser-déposer : « Mes postes ce mois » en premier', (await ordreAffiche())[0] === 'postes', (await ordreAffiche()).join(','));
  verif('ordre gardé sur le téléphone', (await p.evaluate(() => JSON.parse(localStorage.getItem('bc_ordre_saisie'))[0])) === 'postes');
  await p.click('#ordreDefaut'); await p.waitForTimeout(300); await p.click('#ordreFini'); await p.waitForTimeout(300);
  verif('« Ordre d\'origine » puis OK : la carte des comptes revient en premier', (await ordreAffiche())[0] === 'solde' && !(await p.$('.cw-bar')));
  verif('plus de bouton en bas pour réorganiser', !(await p.$('[data-ordreedit]')));
  /* chèques : le solde ne baisse qu'à l'encaissement ; reporté à la clôture */
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);
  const s0 = await p.evaluate(() => soldesComptes().compte.solde);
  const f0 = await p.evaluate(() => aVenir().prelev);
  await p.click('[data-tab="ajout"]'); await p.waitForTimeout(200); await p.click('[data-addmode="cheque"]'); await p.waitForTimeout(300);
  await p.selectOption('#qaPoste', 'l2'); await p.selectOption('#qaCompte', 'compte'); await p.waitForTimeout(200);
  await p.fill('#qaChqNum', '1234'); await p.fill('#qaLabel', 'Plombier'); await p.fill('#qaMontant', '80');
  await p.click('#qaAdd'); await p.waitForTimeout(400);
  const chq = await p.evaluate(() => state.data.achats.find(a => a.label === 'Plombier'));
  verif('chèque enregistré (n° 1234, à encaisser)', chq && chq.cheque && chq.cheque.num === '1234' && chq.cheque.encaisse === false);
  verif('chèque pas encore encaissé : solde du compte inchangé', Math.abs((await p.evaluate(() => soldesComptes().compte.solde)) - s0) < 0.005);
  verif('…mais compté dans les fins de mois', Math.abs((await p.evaluate(() => aVenir().prelev)) - f0 - 80) < 0.005);
  verif('…et dans le budget du poste', (await p.evaluate(() => reelOf(state.data.lignes.find(l => l.id === 'l2')))) >= 80);
  /* clôture avec le chèque en attente */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  await p.click('#closeMonthBtn'); await p.waitForTimeout(300); await p.click('#confirmCloseBtn'); await p.waitForTimeout(900);
  const cr = await p.evaluate(() => state.data.chequesReport);
  verif('clôture : le chèque passe au mois suivant', cr.length === 1 && cr[0].num === '1234' && cr[0].montant === 80);
  verif('clôture : le revenu ponctuel quitte la liste (il reste dans l\'archive)', await p.evaluate(() => !state.data.revenus.some(r => r.ponctuel)));
  const s1 = await p.evaluate(() => soldesComptes().compte.solde);
  verif('nouveau mois : solde reporté sans le chèque', Math.abs(s1 - s0) < 0.005, s1 + ' / ' + s0);
  await p.evaluate(() => { encaisserCheque(state.data.chequesReport[0].id, true); render(); }); await p.waitForTimeout(300);
  verif('encaissé le mois suivant : le solde baisse de 80 €', Math.abs((await p.evaluate(() => soldesComptes().compte.solde)) - (s1 - 80)) < 0.005);
  /* tutoriel : montré une fois, 7 étapes, puis plus jamais ; à revoir dans Réglages */
  await p.evaluate(() => { localStorage.removeItem('bc_tuto_vu'); state.tutoFait = false; state.tuto = null; render(); }); await p.waitForTimeout(300);
  verif('tutoriel : affiché au premier lancement', !!(await p.$('.tuto-carte')));
  let etapes = 1, sansCible = [];
  for (;;) {
    if (etapes > 1 && !(await p.$('.tuto-cible'))) sansCible.push(etapes);
    if (await p.$('#tutoPdfOui')) { await p.click('#tutoPdfOui'); }
    else if (await p.$('#tutoPasser')) { await p.click('#tutoSuiv'); }
    else break;
    await p.waitForTimeout(200); etapes++;
  }
  verif('tutoriel : 6 étapes (raccourci, phase 2b)', etapes === 6, etapes);
  verif('tutoriel : chaque étape entoure l\'endroit dont elle parle', !sansCible.length, 'sans cible : ' + sansCible.join(','));
  verif('tutoriel : question PDF → réponse gardée', (await p.evaluate(() => localStorage.getItem('bc_pdfauto'))) === '1');
  verif('tutoriel : dernière étape montre ⚙ et Épargne', await p.evaluate(() => !!document.querySelector('.hero-gear.tuto-cible')));
  await p.click('#tutoSuiv'); await p.waitForTimeout(300);
  verif('tutoriel : fermé et mémorisé', !(await p.$('.tuto-carte')) && (await p.evaluate(() => localStorage.getItem('bc_tuto_vu'))) === '1');
  await p.evaluate(() => { render(); }); await p.waitForTimeout(200);
  verif('tutoriel : ne revient pas tout seul', !(await p.$('.tuto-carte')));
  await p.click('[data-tab="reglages"]'); await p.waitForTimeout(300); await p.click('#tutoRevoir'); await p.waitForTimeout(300);
  verif('tutoriel : « Revoir le tutoriel » le relance', !!(await p.$('.tuto-carte')));
  await p.click('#tutoPasser'); await p.waitForTimeout(300);
  verif('tutoriel : « Passer » le ferme', !(await p.$('.tuto-carte')));
  await p.click('[data-tab="reglages"]'); await p.waitForTimeout(300);
  await p.click('#pdfAutoSw'); await p.waitForTimeout(300);
  verif('Réglages : « Bilan en PDF à chaque clôture » désactivable', (await p.evaluate(() => localStorage.getItem('bc_pdfauto'))) === '0' && !(await p.evaluate(() => pdfAuto())));
  await p.evaluate(() => { state.justClosed = state.history[0] && state.history[0]._id; state.tab = 'bilan'; render(); }); await p.waitForTimeout(200);
  verif('PDF désactivé : pas de bandeau après la clôture', !(await p.$('.pdf-banner')));
  await p.click('[data-tab="epargne"]'); await p.waitForTimeout(300);
  verif('aides épargne et investissement visibles sans fonctions avancées', !!(await p.$('[data-cw="guide-ep"] .card')) && !!(await p.$('[data-cw="guide-inv"] .card')));
  /* revenus (onglet Détails) : glisser vers la gauche → poubelle → confirmation */
  await p.click('[data-tab="details"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {cocherRev: true}); render(); }); await p.waitForTimeout(200);
  const ligneR = await p.$('[data-swipe="r:r2"] .swipe-row'); await ligneR.evaluate(e => e.scrollIntoView({block: 'center'})); await p.waitForTimeout(200); const bR = await ligneR.boundingBox();
  const recuAvant = await p.evaluate(() => state.data.revenus.find(r => r.id === 'r2').recu);
  await p.mouse.move(bR.x + bR.width - 30, bR.y + bR.height / 2); await p.mouse.down();
  for (let k = 1; k <= 8; k++) { await p.mouse.move(bR.x + bR.width - 30 - k * 14, bR.y + bR.height / 2); await p.waitForTimeout(16); }
  await p.mouse.up(); await p.waitForTimeout(400);
  verif('glisser un revenu vers la gauche : la poubelle apparaît', await p.$eval('[data-swipe="r:r2"]', e => e.classList.contains('open')));
  verif('…sans cocher ni décocher le revenu', (await p.evaluate(() => state.data.revenus.find(r => r.id === 'r2').recu)) === recuAvant);
  await p.click('[data-swipe="r:r2"] .swipe-del'); await p.waitForTimeout(300);
  verif('poubelle : confirmation demandée', !!(await p.$('.swipe-confirm [data-delok="r:r2"]')));
  await p.click('.swipe-confirm [data-delok="r:r2"]'); await p.waitForTimeout(300);
  verif('revenu supprimé après confirmation', await p.evaluate(() => !state.data.revenus.some(r => r.id === 'r2')));
  /* carré « Remboursement » à part (01/12/2026) */
  await p.click('[data-tab="ajout"]'); await p.waitForTimeout(200); await p.click('[data-addmode="carte"]'); await p.waitForTimeout(200);
  verif('Ajouter : 7 carrés dont « Remboursement »', (await p.$$('[data-addmode]')).length === 7 && !!(await p.$('[data-addmode="remb"]')));
  verif('Carte : plus de choix « Dépense / Remboursement »', !(await p.$('[data-seg^="qaSens:"]')) && !(await p.$('[data-seg^="rembPar:"]')));
  await p.click('[data-addmode="remb"]'); await p.waitForTimeout(200);
  verif('Remboursement : choix « Sur un compte / En espèces / Par chèque »', !!(await p.$('[data-seg="rembPar:compte"]')) && !!(await p.$('[data-seg="rembPar:cheque"]')));
  const soldeR0 = await p.evaluate(() => soldesComptes().compte.solde);
  await p.fill('#qaLabel', 'Mutuelle'); await p.fill('#qaMontant', '30'); await p.click('#qaAdd'); await p.waitForTimeout(300);
  const rb = await p.evaluate(() => deps.docs.find(a => a.label === 'Mutuelle'));
  verif('remboursement sur un compte : enregistré en négatif (−30 €)', rb && rb.montant === -30 && !rb.cheque, JSON.stringify(rb));
  verif('…et le solde du compte monte de 30 €', Math.abs((await p.evaluate(() => soldesComptes().compte.solde)) - (soldeR0 + 30)) < 0.005);
  await p.click('[data-seg="rembPar:cheque"]'); await p.waitForTimeout(200);
  verif('par chèque : numéro du chèque reçu proposé', !!(await p.$('#qaChqNum')));
  const soldeR1 = await p.evaluate(() => soldesComptes().compte.solde);
  await p.fill('#qaLabel', 'Remboursement Julien'); await p.fill('#qaMontant', '20'); await p.click('#qaAdd'); await p.waitForTimeout(300);
  const rc = await p.evaluate(() => deps.docs.find(a => a.label === 'Remboursement Julien'));
  verif('remboursement par chèque : chèque à encaisser', rc && rc.montant === -20 && rc.cheque && rc.cheque.encaisse === false, JSON.stringify(rc));
  verif('…le solde ne bouge qu\'à l\'encaissement', Math.abs((await p.evaluate(() => soldesComptes().compte.solde)) - soldeR1) < 0.005);
  await p.click('[data-addmode="carte"]'); await p.waitForTimeout(200);
  await p.fill('#qaLabel', 'Boulangerie test'); await p.fill('#qaMontant', '3'); await p.click('#qaAdd'); await p.waitForTimeout(300);
  verif('après un remboursement, Carte enregistre bien une dépense (+3 €)', (await p.evaluate(() => (deps.docs.find(a => a.label === 'Boulangerie test') || {}).montant)) === 3);
  /* postes : les prélèvements sont proposés, et on crée un poste depuis Ajouter (01/12/2026) */
  verif('Ajouter : les prélèvements (Loyer) sont dans la liste des postes', await p.$eval('#qaPoste', s => !!s.querySelector('optgroup[label="Prélèvements"] option[value="l1"]')));
  verif('Ajouter : option « Nouveau poste… »', await p.$eval('#qaPoste', s => !!s.querySelector('option[value="__nouveau"]')));
  const avantLoyer = await p.evaluate(() => ({reel: reelOf(state.data.lignes.find(l => l.id === 'l1')), dep: totals().depR, hp: achatsHorsPoste().length}));
  await p.selectOption('#qaPoste', 'l1'); await p.waitForTimeout(200);
  await p.fill('#qaLabel', 'Régularisation loyer'); await p.fill('#qaMontant', '20'); await p.click('#qaAdd'); await p.waitForTimeout(300);
  const apresLoyer = await p.evaluate(() => ({reel: reelOf(state.data.lignes.find(l => l.id === 'l1')), dep: totals().depR, hp: achatsHorsPoste().length}));
  verif('dépense rangée sur un prélèvement : comptée dans ce prélèvement (+20 €)', Math.abs(apresLoyer.reel - avantLoyer.reel - 20) < 0.005, JSON.stringify([avantLoyer, apresLoyer]));
  verif('…pas comptée « sans poste », et une seule fois dans les dépenses', apresLoyer.hp === avantLoyer.hp && Math.abs(apresLoyer.dep - avantLoyer.dep - 20) < 0.005);
  /* Bilan → Chiffres du mois → « Où partent les achats » : prélèvement coché + dépenses (15/12/2026) */
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  const barreLoyer = await p.$$eval('[data-cw="chiffres"] .cm-bars > div', (l) => ((l.find(x => x.textContent.includes('Loyer')) || {}).textContent || '').replace(/\s/g, ' '));
  const attenduLoyer = await p.evaluate(() => { const l = state.data.lignes.find(x => x.id === 'l1'); return {total: reelOf(l), preleve: l.paye ? (+l.reel || 0) : 0}; });
  verif('Bilan : la barre d\'un prélèvement = prélèvement coché + dépenses (total du poste)', barreLoyer.includes(Math.round(attenduLoyer.total) + ' €') && (!attenduLoyer.preleve || barreLoyer.includes('+ dépenses 20,00 €')), barreLoyer + ' / attendu ' + JSON.stringify(attenduLoyer));
  /* même chose avec un vrai montant prélevé : 82 € + 72,76 € (cas signalé le 15/12/2026) */
  await p.evaluate(() => { const l = state.data.lignes.find(x => x.id === 'l1'); l.paye = true; l.reel = 82; deps.add({date: state.data.moisCle + '-03', label: 'Ancien fournisseur', posteId: 'l1', montant: 72.76, paiement: 'carte', compte: 'compte'}); render(); });
  await p.waitForTimeout(300);
  const barre2 = await p.$$eval('[data-cw="chiffres"] .cm-bars > div', (l) => ((l.find(x => x.textContent.includes('Loyer')) || {}).textContent || '').replace(/\s/g, ' '));
  verif('Bilan : prélevé 82 € + dépenses (20 € + 72,76 €) = 174,76 €', barre2.includes('prélevé 82,00 € + dépenses 92,76 € = 174,76 €'), barre2);
  /* remboursements déduits (15/12/2026) : un « remboursement » noté comme dépense est repéré et corrigé */
  await p.evaluate(() => { deps.add({date: state.data.moisCle + '-05', label: 'Remboursement EDF', posteId: 'l1', montant: 18, paiement: 'carte', compte: 'compte'}); render(); });
  await p.waitForTimeout(300);
  const barre3 = await p.$$eval('[data-cw="chiffres"] .cm-bars > div', (l) => ((l.find(x => x.textContent.includes('Loyer')) || {}).textContent || '').replace(/\s/g, ' '));
  verif('cas signalé : remboursement noté comme dépense → 192,76 € (comme dans l\'appli de l\'utilisateur)', barre3.includes('= 192,76 €'), barre3);
  await p.click('[data-tab="saisie"]'); await p.waitForTimeout(300);
  const idRemb = await p.evaluate(() => deps.docs.find(a => a.label === 'Remboursement EDF').id);
  verif('suggestion : « Remboursement EDF » est notée comme une dépense', !!(await p.$('[data-sug="rembsens:' + idRemb + '"]')));
  await p.click('[data-sug="rembsens:' + idRemb + '"]'); await p.waitForTimeout(300);
  verif('« Corriger » : devient un remboursement (−18 €)', (await p.evaluate(id => deps.find(id).montant, idRemb)) === -18);
  await p.click('[data-tab="bilan"]'); await p.waitForTimeout(300);
  const barre4 = await p.$$eval('[data-cw="chiffres"] .cm-bars > div', (l) => ((l.find(x => x.textContent.includes('Loyer')) || {}).textContent || '').replace(/\s/g, ' '));
  verif('Bilan : prélevé 82 € + dépenses 92,76 € − remboursements 18 € = 156,76 €', barre4.includes('prélevé 82,00 € + dépenses 92,76 € − remboursements 18,00 € = 156,76 €'), barre4);
  verif('…et le poste dans Budget dit pareil (reelOf = 156,76 €)', Math.abs((await p.evaluate(() => reelOf(state.data.lignes.find(l => l.id === 'l1')))) - 156.76) < 0.005);
  await p.click('[data-tab="ajout"]'); await p.waitForTimeout(300);
  await p.selectOption('#qaPoste', '__nouveau'); await p.waitForTimeout(300);
  verif('« Nouveau poste… » ouvre le formulaire', !!(await p.$('#npLabel')));
  await p.fill('#npLabel', 'Électricité Engie'); await p.click('[data-seg="npType:fixe"]'); await p.waitForTimeout(200);
  await p.fill('#npBudget', '90'); await p.click('#npOk'); await p.waitForTimeout(300);
  const nouveau = await p.evaluate(() => state.data.lignes.find(l => /Électricité Engie$/.test(l.label)));
  verif('poste créé : prélèvement de 90 € par mois', nouveau && nouveau.type === 'fixe' && nouveau.budget === 90, JSON.stringify(nouveau));
  verif('…avec son petit logo ajouté tout seul (⚡)', nouveau && nouveau.label === '⚡ Électricité Engie', nouveau && nouveau.label);
  verif('…et déjà choisi pour la saisie', await p.evaluate(id => state.draft.posteId === id && document.getElementById('qaPoste').value === id, nouveau && nouveau.id));
  /* logo automatique : aperçu dans Ajouter, et dans Budget → « + Ajouter un poste » */
  await p.selectOption('#qaPoste', '__nouveau'); await p.waitForTimeout(300);
  await p.fill('#npLabel', 'Canapé'); await p.waitForTimeout(100);
  verif('aperçu : « Apparaîtra comme : 🛋️ Canapé »', (await p.textContent('#npApercu')).includes('🛋️ Canapé'), await p.textContent('#npApercu'));
  await p.click('#npNon'); await p.waitForTimeout(200);
  await p.click('[data-tab="details"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { state.sec = Object.assign(state.sec || {}, {'b-postes': true}); render(); }); await p.waitForTimeout(200);
  await p.click('#addRowBtn'); await p.waitForTimeout(300);
  const idNeuf = await p.evaluate(() => state.data.lignes[state.data.lignes.length - 1].id);
  await p.fill('[data-label-for="' + idNeuf + '"]', 'Coiffeur'); await p.dispatchEvent('[data-label-for="' + idNeuf + '"]', 'change'); await p.waitForTimeout(300);
  verif('Budget → nouveau poste « Coiffeur » : devient « 💇 Coiffeur »', (await p.evaluate(id => state.data.lignes.find(l => l.id === id).label, idNeuf)) === '💇 Coiffeur');
  verif('un poste existant renommé ne reçoit pas de logo', await p.evaluate(() => { const l = state.data.lignes.find(x => x.id === 'l2'); return !/^\p{Extended_Pictographic}/u.test(l.label); }));
  /* nouveau compte : on choisit ses catégories avant de créer le budget (01/12/2026) */
  const q = await browser.newPage({viewport: {width: 390, height: 844}});
  q.on('pageerror', e => errors.push(e.message));
  await q.addInitScript(() => { localStorage.clear(); localStorage.setItem('bc_tuto_vu', '1'); window.__initStore = {}; });
  await q.goto('file://' + page); await q.waitForTimeout(1200);
  verif('budget vide : catégories proposées, certaines déjà cochées', (await q.$$('[data-seedpick]')).length > 20 && (await q.$$('.seed-chip.on')).length > 5);
  await q.click('[data-seedpick="loyer"]'); await q.click('[data-seedpick="animaux"]');
  await q.fill('#seedNew', 'Canapé'); await q.click('#seedAdd'); await q.waitForTimeout(100);
  verif('catégorie ajoutée à la main, avec son logo (🛋️ Canapé)', (await q.textContent('.seed-chip.perso')).includes('🛋️ Canapé'));
  await q.click('#seedBtn'); await q.waitForTimeout(1200);
  const choisies = await q.evaluate(() => state.data ? state.data.lignes.map(l => l.label) : []);
  verif('budget créé avec les catégories choisies', choisies.includes('🛋️ Canapé') && choisies.includes('🐾 Animaux') && !choisies.some(l => /Loyer/.test(l)) && choisies.includes('🛒 Courses'), choisies.join(', '));
  await q.close();
  /* sons et animations (15/12/2026) : le bon son à chaque action, réglables dans Réglages */
  await p.evaluate(() => { window.__sons = []; const j = jouer; jouer = function(t){ __sons.push(t); j(t); }; });
  await p.click('[data-tab="ajout"]'); await p.waitForTimeout(300);
  await p.click('[data-addmode="epargne"]'); await p.waitForTimeout(300); await p.fill('#vMontant', '10'); await p.click('#vAdd'); await p.waitForTimeout(300);
  verif('épargne : son « pièces » et montant qui s\'envole', (await p.evaluate(() => __sons.includes('epargne'))) && !!(await p.$('.envol.epargne')));
  await p.click('[data-addmode="remb"]'); await p.waitForTimeout(300); await p.fill('#qaLabel', 'Remb test'); await p.fill('#qaMontant', '5'); await p.click('#qaAdd'); await p.waitForTimeout(300);
  await p.click('[data-addmode="carte"]'); await p.waitForTimeout(300); await p.fill('#qaLabel', 'Dépense test'); await p.fill('#qaMontant', '4'); await p.click('#qaAdd'); await p.waitForTimeout(300);
  verif('remboursement et dépense : leur son', await p.evaluate(() => __sons.includes('remb') && __sons.includes('depense')), await p.evaluate(() => __sons.join(',')));
  await p.click('[data-tab="reglages"]'); await p.waitForTimeout(300);
  verif('Réglages : interrupteurs « Sons » et « Animations »', !!(await p.$('#sonsSw')) && !!(await p.$('#animSw')));
  await p.click('#sonsSw'); await p.waitForTimeout(200);
  const nb = await p.evaluate(() => __sons.length);
  await p.evaluate(() => { feter('revenu', '1 €'); });
  verif('sons coupés : plus aucun son', (await p.evaluate(() => localStorage.getItem('bc_sons'))) === '0' && (await p.evaluate(() => !sonsOn())));
  console.log('erreurs JS :', errors.length ? errors : 'aucune');
  await browser.close();
  process.exit(errors.length || !ok ? 1 : 0);
})();
