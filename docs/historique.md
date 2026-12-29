# Historique du projet Budget (archive)

> **Archive** : ancien `CLAUDE.md` (jusqu'au 29/12/2026), gardé pour le détail technique et l'historique des décisions.
> **En cas de contradiction, le `CLAUDE.md` à la racine fait foi.** Exemples de règles qui ne s'appliquent plus :
> « fusionner soi-même » (l'appli principale demande maintenant l'accord de l'utilisateur ; la version d'essai non),
> « redonner les adresses à chaque réponse » (seulement quand c'est utile), protection des « options avancées » et du Pareto
> (seuls le tri et les filtres restent protégés à part ; aucune fonction n'est supprimée sans accord).

# Budget (anciennement « Budget Clair ») — récap pour Claude Code

> **Nom de l'appli : « Budget »** depuis le 15/12/2026 (demande de l'utilisateur). Affiché : écran de lancement, tutoriel, `apple-mobile-web-app-title`, `manifest.json` (« Budget », « Budget (essai) »). **Inchangés exprès** : l'adresse `…/Budget/`, le fichier `src/budget-clair.html`, le format de copie de secours `app:'budget-clair'` (compatibilité). Sur iPhone, le nom sous l'icône ne change qu'en retirant puis rajoutant l'icône.

Appli de budget d'un couple, utilisée sur iPhone. Elle remplace leur ancien fichier Excel.
Depuis le 19/11/2026, la version page web est **ouverte à tous** : chacun crée son compte et a son propre budget (« foyer »), partageable par invitation.
Tout est en **un seul fichier HTML** (HTML + CSS + JavaScript, sans framework, sans étape de compilation).
Toute l'interface est **en français**.

## Règles à respecter (demandées par l'utilisateur)

- **Être objectif et réaliste. Ne rien inventer.** Pas de montants ni de classements inventés, et pas de « conseils » présentés comme des certitudes. Si on ne sait pas, on le dit.
- **Dire honnêtement les limites.** Pas de synchronisation bancaire. On ne peut pas tester sur un vrai iPhone. On ne voit pas les écrans Firebase ou GitHub de l'utilisateur.
- **Ne pas retirer** sans qu'il le demande :
  - le tri et les filtres de l'onglet Budget ;
  - les « options avancées » de l'onglet Mois ;
  - le Pareto (il a dit « on verra plus tard »).
- **L'utilisateur n'est pas développeur.** Expliquer simplement, étape par étape, en français.
- **Redonner les adresses à chaque réponse** (demande de l'utilisateur) : version d'essai https://outilsmalins.github.io/Budget/essai/ ; ancienne appli https://outilsmalins.github.io/Budget/ .
- **Toute modification de l'appli doit aller dans les DEUX versions** (voir Déploiement) :
  1. modifier `src/budget-clair.html` ;
  2. reconstruire `index.html` avec le script ;
  3. l'utilisateur envoie le fichier sur GitHub.
- **Fusionner soi-même** (15/12/2026, demande de l'utilisateur : « fais tout seul, comme ça j'ai rien à faire ») : une fois les tests passés, ouvrir la demande de modification **et la fusionner soi-même** (`gh api -X PUT repos/OutilsMalins/Budget/pulls/<n>/merge -f merge_method=merge`), puis vérifier la publication GitHub Pages. Ne pas fusionner si un test échoue (le dire à l'utilisateur). La mise à jour sur les téléphones reste au bandeau « Mettre à jour » (chaque personne appuie elle-même, demande de l'utilisateur).
- Les données sont personnelles et financières. Ne jamais les mettre dans le code, dans le dépôt ou dans un service externe. **Le dépôt est public** : pas de montants réels, pas d'adresses e-mail (les règles Firestore du dépôt gardent des adresses factices).
- **Ne jamais modifier l'appli factures (`OutilsMalins/factures`) ni la relier à l'appli budget** (demande explicite de l'utilisateur). Les deux applis restent totalement indépendantes.
- **Ne toucher qu'à l'appli Budget (dépôt `OutilsMalins/Budget`)** (29/12/2026, demande de l'utilisateur : « Il ne doit toucher que l'appli Budget pas les autres »). Aucun autre dépôt, aucune autre appli de l'utilisateur : ni les modifier, ni y publier, ni les relier à Budget, même si une tâche semble le demander. En cas de doute, demander d'abord.
- **Ne jamais perdre les données de l'utilisateur.** Toute évolution du format doit rester compatible avec les données existantes (voir « Comptes » : les anciens champs sont toujours lus).

## Fichiers

```
src/budget-clair.html     SOURCE UNIQUE de l'appli (version « artefact Claude », sans <html>/<head>/<body>)
build/build_firebase.py   fabrique la version page web (Firebase, comptes, foyers) à partir de la source
index.html                l'appli en ligne (NOUVELLE version depuis la bascule du 20/11/2026), générée par le script
essai/index.html          version d'essai (…/Budget/essai/), gardée pour tester avant de publier — générée par le script
apple-touch-icon.png      icône iPhone (180×180, € blanc sur bleu)
icon-192.png, icon-512.png, icon-maskable-512.png   icônes pour l'installation via Chrome/Edge/Android (même dessin)
manifest.json             manifeste d'appli web, ÉCRIT PAR LE SCRIPT (racine et essai/) : ne pas modifier à la main
firestore.rules           COPIE DE RÉFÉRENCE des règles Firestore (adresses factices : voir Déploiement)
tests/stub-claude.js      fausse base de données pour tester la source dans un navigateur
tests/smoke.js            test Playwright : 5 onglets + Réglages, erreurs JS, boucle de rendu, captures
tests/auto.js             automatismes, virements programmés, suggestions, chèques
tests/comptes.js          comptes multiples : anciennes données = mêmes soldes, CHF, virements, clôture
tests/finmois.js          fins de mois, « Reste pour les dépenses variables » (exemple calculé à la main), préparer le mois suivant (25 vérifications)
tests/phase3.js           style Cahier par défaut, passage unique, police, écran Mois (reste en tête, jauges, cercle rouge), 1440 px, clavier (14 vérifications)
tests/phase2b.js          tutoriel court, « Mes montants prévus », déjà reçu / déjà prélevé, montants (30 vérifications)
tests/phase2.js           corrections de la phase 2 du 28/12/2026 : double clôture, deux téléphones, montants, suppression de catégorie, « Pour bien démarrer »… (36 vérifications)
tests/apparences.js       apparences Calendrier, Réservoir, Ticket : mêmes chiffres, calendrier jour par jour, réservoir, ticket, 320 px (35 vérifications)
tests/cloture.js          clôture + réouverture : opérations datées du mois suivant, cas réel du 01/12/2026 (25 vérifications)
tests/rules.test.js       règles Firestore dans l'émulateur (40 cas)
tests/web.test.js         page web + émulateur : inscription, foyer, invitation, import, données d'origine, version d'essai (27 vérifications)
```
La version « ami » (`autres/`, stockage local) n'est plus dans le dépôt : la page web ouverte à tous la remplace.

Commandes :

```bash
python3 build/build_firebase.py          # src/budget-clair.html -> index.html (la vraie appli)
python3 build/build_firebase.py --essai  # -> essai/index.html (version d'essai : jamais les données d'origine)
node tests/smoke.js                      # Playwright (déjà installé dans l'environnement cloud)
node tests/comptes.js
node tests/auto.js
node tests/cloture.js
node tests/finmois.js
node tests/phase2.js
node tests/phase3.js
node tests/phase2b.js
node tests/apparences.js
node tests/smoke.js sauvegarde.json      # avec une « copie de secours » exportée par l'appli
cd tests && npm install                  # une fois : émulateur Firebase (Java requis) + SDK
npm run test:rules                       # règles Firestore
npm run test:web                         # page web complète (Firebase local servi depuis node_modules)
```

Vérification rapide de la syntaxe : extraire les blocs `<script>` dans un fichier `.js`, puis `node --check`.

## Déploiement : deux versions

### 0. Bascule faite le 20/11/2026 (à la demande de l'utilisateur)

- `index.html` (adresse habituelle) = nouvelle version, sur les **données d'origine** (portefeuille « Nous »). Sans choix mémorisé sur le téléphone, elle ouvre d'abord « Nous » (et pas un portefeuille d'essai). Un portefeuille d'essai peut être supprimé dans Réglages (créateur seul membre, s'il en reste un autre).
- Vérifié avant la bascule : des données au format de l'ancienne appli (mois archivés, carte/espèces, retraits d'espèces) donnent les mêmes soldes et s'affichent sans erreur (`tests/comptes.js`, `tests/web.test.js` 38 vérifications).
- La version d'essai (`essai/`) reste disponible pour tester les prochaines modifications avant de les publier.
- ⚠️ Ne plus utiliser l'ancienne appli (gardée dans l'historique git) : elle ne connaît pas les comptes multiples ni les virements entre portefeuilles.

### Période d'essai (19–20/11/2026, terminée)

- L'utilisateur garde l'**ancienne appli** à son adresse habituelle (`index.html` à la racine, inchangé) et essaie la **nouvelle** à `…/Budget/essai/`.
- La version d'essai (`--essai`) **n'ouvre jamais les données d'origine** : chacun y crée un budget d'essai (foyer) et peut y importer une copie de secours exportée depuis l'ancienne appli. Bandeau « Version d'essai » en haut. Mémoire locale séparée (`bc_ctx_essai_<uid>`).
- Ne pas faire tourner la nouvelle version sur les données d'origine en même temps que l'ancienne : l'ancienne ne connaît pas les comptes multiples (virements entre comptes comptés comme retraits d'espèces, report d'un seul compte à la clôture).
- **Bascule** (quand l'utilisateur le demande) : `python3 build/build_firebase.py` → `index.html`, puis supprimer `essai/` ou le garder pour les prochains essais.
- Les règles Firestore doivent déjà autoriser les foyers pour que l'essai fonctionne (voir plus bas).

### 1. Page web, la version principale

- **Hébergement :** GitHub Pages, dépôt `Budget`, adresse `https://<nom-utilisateur>.github.io/Budget/`. L'utilisateur a changé son nom GitHub : demandez-lui l'adresse exacte.
- **Mise à jour :** l'utilisateur dépose `index.html` (et l'icône si elle change) sur GitHub depuis Safari ou un ordinateur. L'appli GitHub pour iPhone ne permet sans doute pas de déposer un fichier.
- **Données :** Firebase, projet `budget-familial-713e2`.
  - connexion par e-mail et mot de passe (Firebase Auth) ;
  - données dans Firestore ;
  - SDK « compat » 10.14.1 chargé depuis gstatic ;
  - formule gratuite (Spark).
  - La config Firebase est dans `build_firebase.py`. La clé `apiKey` n'est pas un secret : la sécurité repose sur les règles Firestore.
- **Règles Firestore :** copie de référence dans `firestore.rules`. Les règles actives se collent dans la console Firebase (Firestore → Règles → Publier), **en remplaçant les deux adresses factices par les vrais e-mails du couple** (à demander à l'utilisateur, ne jamais les écrire dans le dépôt).
  - données d'origine (racine : `config`, `depenses`, `versements`, `transferts`, `mois`) : seulement ces deux e-mails ;
  - `foyers/{id}` + sous-collections : seulement les membres ; `invitations/{email}` ; `users/{uid}` (foyer choisi).
- **Création de compte :** Firebase Auth e-mail/mot de passe (inscription ouverte). Vérification de l'adresse obligatoire pour rejoindre un foyer par invitation.
- Sur iPhone, la page est ajoutée à l'écran d'accueil (« Ouvrir comme app web »).
- **Installation via Chrome** (29/11/2026, l'utilisateur : « impossible » sur Chrome) : il manquait un manifeste. Le script écrit `manifest.json` (name, short_name, start_url/scope/id `./`, display standalone, icônes 192/512/maskable) à côté de `index.html` et de `essai/index.html` (nom « Budget Clair (essai) », icônes copiées), et ajoute `<link rel="manifest">`. Pas de service worker (Chrome n'en exige plus pour installer, d'après ce qui est connu ; pas vérifiable ici). Vérifié : manifeste lu sans erreur par Chromium ; le bouton « Installer » lui-même n'a pas pu être vérifié (Chromium sans écran). Sur Chrome iPhone : Partager → « Ajouter à l'écran d'accueil » (iOS 16.4 ou plus).

### 2. Artefact Claude, la version d'origine

- Lien : `https://claude.ai/artifact/V8pQczQxX2ZbgSUkhbD7Sz`
- Capacités : `db` (base partagée) et `downloads`, contrat 0.2.52.
- Elle a été publiée depuis Claude (Cowork). Claude Code ne peut sans doute pas la republier : signalez-le à l'utilisateur si une modification doit y aller aussi.

### Ce que fait `build_firebase.py`

Il prend la source et remplace des morceaux de texte précis. Chaque `rep(a, b)` **vérifie que `a` apparaît exactement une fois**. Si vous modifiez la source à ces endroits, le script s'arrête et il faut mettre à jour la chaîne dans le script. C'est déjà arrivé avec `pageBilan`. Il fait les changements suivants :

- **Fichier complet :** il ajoute `<!doctype html>` et des balises `<head>` et `<body>` complètes.
- **Icône :** il lie `apple-touch-icon.png` au lieu d'une image intégrée.
- **Remplace `window.claude.use('db')` par Firestore :**
  - `ignoreUndefinedProperties` et persistance hors ligne activés ;
  - mêmes appels que dans l'appli : `doc`, `collection`, `where`, `orderBy`, `limit`, `get`, `onSnapshot`, `set`, `update`, `delete`.
- **Remplace `downloads.save`** par un téléchargement de fichier. Sur iOS, il utilise `navigator.share` avec un fichier.
- **Écran de connexion / création de compte / mot de passe oublié.**
- **Choix du budget (`resoudre`) :** si le compte peut lire `config/main` à la racine → mode « ancien » (données d'origine, préfixe vide). Sinon → foyer (`users/{uid}.foyer`, ou requête `membres array-contains uid`) → préfixe `foyers/<id>/`. Aucun foyer → écran de bienvenue (créer son budget, ou rejoindre via une invitation). Le choix est mémorisé (`localStorage bc_ctx_<uid>`) pour l'ouverture hors ligne.
- **`dbw`** : enveloppe `doc()` / `collection()` qui ajoute le préfixe. L'appli n'utilise que ces deux appels.
- **Premier lancement d'un budget vide :** « Commencer un budget vide » ou importer une copie de secours (`{app:'budget-clair', docs:{"chemin": données}}`, lots de 400).
- **Page Réglages** (`BC_HOOKS` : bouton rond en haut à droite) : compte, vérification d'adresse, foyer (nom, membres, invitations avec message à transmettre, quitter), copie de secours, suppression du compte (mot de passe redemandé ; seul membre → tout le budget est effacé).
- `window.__BC_EMU = true` (tests seulement) branche l'émulateur Firebase.
- **Mise à jour** (28/11/2026 : l'utilisateur veut **toujours un bandeau**, jamais de rechargement sans son accord) : l'appli posée sur l'écran d'accueil de l'iPhone garde l'ancienne page. `BC_VERSION` = empreinte de la source + du script, `BC_DATE` = date de fabrication. À l'ouverture, au retour (visibilitychange, focus, pageshow) et toutes les 10 min, la page en ligne est relue sans cache (`?verif=`). Version différente → bandeau « Mise à jour disponible / Mettre à jour » ; le bouton attend `waitForPendingWrites()` puis `location.replace('?v=<version>')`. Réglages → « Version de l'appli » : version installée, « Rechercher une mise à jour », « Recharger l'appli » (`bcVerifierMaj`, `bcRecharger`). Le 28/11, l'utilisateur a dit que la mise à jour automatique ne s'était pas faite : cause non trouvée (pas d'accès au téléphone).
  - 01/12/2026, l'utilisateur : le bandeau doit apparaître chez **toutes** les personnes qui utilisent l'appli, jamais de mise à jour automatique, c'est elles qui appuient. C'est le cas : chaque appli ouverte vérifie (ouverture, retour, toutes les 10 min) et ne recharge que sur « Mettre à jour ». Seule limite (dite à l'utilisateur) : une appli **fermée puis rouverte** charge directement la nouvelle version (le site n'a plus l'ancienne). Dans ce cas, un bandeau « L'appli a été mise à jour » + OK (`#majFaite`) le signale : `localStorage bc_version_vue` = dernière version vue ; pas de bandeau à la toute première ouverture ni après le bouton (`?v=`).
  - 15/12/2026, l'utilisateur : « à chaque fois que je lance l'appli, ça me met qu'il y a une mise à jour ». En partie normal (7 publications ce jour-là), mais deux vrais défauts corrigés : (1) le bandeau apparaissait dès que la version en ligne était **différente**, même **plus ancienne** (GitHub peut servir l'ancienne page quelques minutes après une publication) → numéro d'ordre `BC_BUILD` (écrit par le script : inchangé si la version est la même, sinon plus grand ; reconstruire sans changement ne modifie pas le fichier) et bandeau seulement si `BC_BUILD` en ligne > celui de la page ; « L'appli a été mise à jour » seulement si plus récent que `bc_build_vue`. (2) La copie gardée par le téléphone pouvait rester l'ancienne → `rafraichirCopie()` (`fetch(pathname, {cache:'reload'})`) quand une nouvelle version est vue et avant de recharger. Testé localement (même version, plus récente, plus ancienne, réouverture) ; pas sur un vrai iPhone.

## Architecture de `src/budget-clair.html`

- **Style du code :** JavaScript « ES5 » (`var`, `function`, chaînes concaténées). Garder ce style.
- **Rendu :** `render()` reconstruit tout `#app` en `innerHTML`, puis `wireEvents()` rebranche les gestionnaires avec `querySelectorAll('[data-…]')`.
- **Re-rendus repoussés :** `requestRender()` attend si un champ a le focus ou si un doigt est posé sur l'écran (`needsRender`, `flushDeferredRender`). `rerenderKeepFocus()` re-rend en gardant le champ actif.
- **État :** l'objet global `state`. Il contient :
  - les données (`data`, `history`) ;
  - le choix de l'onglet (`tab` : `saisie` | `budget` | `bilan`) ;
  - les sections dépliées (`sec`, gardé dans `localStorage` sous `bc_sec`) ;
  - l'aide ouverte (`aide`) ;
  - les analyses en cours (`anaSel`, `anaLoad`, `anaLock`, `coachEtape`), etc.
- **Petits outils d'affichage :**
  - `sec(id, ouvertParDéfaut, titre, contenu)` : section repliable (`<details>`) ;
  - `plier(id, carteHtml, droite)` : rend une carte entière repliable. Il gère aussi les cartes à bandeau `card-head`, comme « Où va l'argent » ;
  - `seg(clé, options, valeur)` : boutons à bascule ;
  - `aideBtn(k)` et `aideTxt(k, html)` : icône ⓘ qui déplie une explication.
- **Enregistrement :**
  - `persist(immédiat, champs)` enregistre `config/main` ; `flushConfig` regroupe les écritures ;
  - `CollSync` synchronise une collection pour le mois en cours (`deps`, `vers`, `trans`).
- **⚠️ Comportement de la base :** `update()` **fusionne les objets imbriqués mais remplace les tableaux**. Pour « vider » une valeur dans un objet imbriqué (par exemple `prochain[mois].lignes[id]`), il faut écrire `null`, pas supprimer la clé.

### Données

- **`config/main`** contient les champs de `CONFIG_FIELDS` : `monthLabel`, `moisCle` (ex. `2026-11`), `revenus`, `lignes`, `epargnes`, `report`, `favoris`, `prochain`, `types`.
  - **`lignes`** (les postes) : `{id, label, type: fixe|variable|epargne|invest, budget, reel, paye, dispensable (true = « envie »), jour (jour du prélèvement), autoMois, autoCoche}`
  - **`revenus`** : `{id, label, budget, reel, recu, source, mode: compte|especes}`
  - **`epargnes`** (les placements) : `{id, kind, label, plateforme (« Où ? »), debut, investi, finOverride, valeurDate, verseAuMoment, histo:[{mois, valeur, investi}], objectif}`
  - **`types`** : types de placement personnalisés (ex. LJMO).
  - **`prochain`** : `{"AAAA-MM": {lignes:{id:montant}, revenus:{id:montant}, coach:{idPiste:{delta, le}}}}`. C'est le prévisionnel du mois suivant, appliqué à la clôture.
  - **`report`** : `{compte, especes}`, les soldes reportés du mois précédent.
- **`depenses/{id}`** : `{mois, date, label, posteId, montant, paiement: carte|especes, nature: besoin|envie (facultatif), splitOf}`. Un montant négatif est un remboursement.
- **`versements/{id}`** : `{mois, date, epId, montant, source, sens}`. Un montant négatif est un retrait pour « puiser dans l'épargne ».
- **`transferts/{id}`** : retraits et dépôts d'espèces entre le compte et le porte-monnaie.
- **`mois/{AAAA-MM}`** : le mois archivé à la clôture : `{id, label, closedAt, totals:{…}, bilan:[{ic, txt}], snapshot:{revenus, lignes, epargnes, achats, versements, transferts, report}}`.
- **Calculs principaux :**
  - `totals()` calcule tous les totaux du mois en cours (prévus `…B` et réels `…R`, soldes compte et espèces) ;
  - `reelOf(ligne)` donne le réel d'un poste ;
  - `natureDe(dépense)` dit besoin ou envie : le choix fait sur la dépense passe avant celui du poste.

### Comptes et devises (19/11/2026)

- **`config.comptes`** : `[{id, label, banque, devise: EUR|CHF|USD|GBP, kind: courant|especes, archive}]`. Les ids **`compte`** (compte principal, toujours EUR, non supprimable) et **`especes`** sont ceux de l'ancienne version : `report {compte, especes}`, `paiement: carte|especes`, `mode` des revenus et `source` des versements restent valables tels quels.
- **Compte de chaque opération** : `cptDep(a)` (`a.compte`, sinon `paiement`), `cptRev(r)` (`r.mode` = id du compte), `cptFixe(l)` (`l.compte`), `cptVers(v)` (`v.source`), `tfDe/tfVers(x)` (`x.de/x.vers`, sinon l'ancien `x.sens` retrait/dépôt).
- **Devises** : le budget reste en euros. Une opération sur un compte en devise garde les deux montants : `montant` (EUR) + `devise` + `montantDevise`. Revenus et prélèvements en devise : `budgetDevise` / `reelDevise`, les euros suivent le taux (`syncEur`). Virement entre devises : `montant` (devise de départ) + `montantVers` (devise d'arrivée, modifiable : c'est ce que la banque annonce).
- **Taux** : `config.taux[dev] = {v (1 dev = v €), date, source: 'BCE'|'manuel', manuel}`. `majTaux()` interroge api.frankfurter.dev puis api.frankfurter.app (taux de référence BCE). **Pas testé depuis l'environnement cloud (hôte bloqué)** : la saisie manuelle sert de secours.
- **Soldes** : `soldesComptes()` → par compte : début (`report[id]`) + revenus − prélèvements − dépenses − épargne + virements reçus − envoyés. `totals().totalComptes` = total en euros. Clôture : `report[id]` = solde de chaque compte ; archive `totals.soldes`, `totals.totalComptes`, `snapshot.comptes`.
- **Virement** (`virementCard`, `state.vir`) : compte → compte (`transferts`), compte → placement (versement), placement → compte (versement négatif, ancien « puiser »).

### Automatismes, suggestions, chèques (20/11/2026)

L'utilisateur veut un maximum d'automatismes (« ça fait pro »), des analyses concrètes et réelles, des suggestions. **Tout doit venir des saisies réelles** (aucun chiffre ni conseil inventé).

- **`config.auto`** : `{prelev, revenus, sugg}` (absent = activé), réglé dans Réglages → Automatismes. `autoOn(k)`.
- **Revenus à leur date** : `r.jour`, cochés « reçu » par `autoPrelevements` (une fois par mois : `autoMois`, `autoCoche`), comme les prélèvements.
- **Virements programmés** : `config.programmes = [{id, de, vers, montant, jour, note, actif, dernierMois}]`. `autoProgrammes()` les enregistre le jour venu avec un **identifiant fixe** `p<id>_<AAAA-MM>` (jamais en double, même sur deux téléphones) ; `dernierMois` empêche de refaire un virement supprimé. Appelés **« virements permanents »** dans l'interface (terme bancaire). Créés depuis Réglages, ou par la case « Virement permanent » du virement (ce mois-ci compte comme fait). Un jour déjà passé à la création → départ le mois suivant.
- **`enregistrerMouvement(o)`** : un seul chemin pour tous les virements (formulaire, programmés).
- **Suggestions** (`suggestions(t)`, carte en haut de l'onglet Mois) : mois terminé, découvert, taux manquant, doublon possible (même libellé + montant à ±1 jour), dépenses sans poste, chèque en attente depuis 15 j, épargne prévue pas versée (après le milieu du mois ou quand tous les revenus sont reçus), surplus en fin de mois (8 derniers jours), virement refait les 2 derniers mois → « Programmer », revenus/prélèvements sans jour. Chacune a un bouton d'action et peut être masquée pour le mois (`localStorage bc_sug_<mois>`).
- **Chiffres du mois** (`chiffresCard`, en tête du Bilan, sans attendre de mois complet) : dépenses courantes, moyenne par jour, nombre d'achats, comparaison à la même date le mois précédent, 5 plus grosses dépenses, achats par poste (barres), par compte, jour de la semaine le plus dépensier (dès 10 achats).
  - « Où partent les achats » (15/12/2026, erreur signalée sur Électricité : 91 € affichés au lieu de 82 + 72,76) : la barre ne comptait que les dépenses saisies. Pour un **prélèvement coché** qui a aussi des dépenses, la barre = prélèvement (`l.reel`) + dépenses, avec la ligne « prélevé … + dépenses … = … » (`.cm-detail`). Le chiffre exact de l'utilisateur (91 €) n'a pas pu être expliqué sans voir ses données.
  - Même jour, 2ᵉ signalement (172,76 € au lieu de 82 + 72,76 − 18) : la carte ne gardait que les montants positifs (remboursements oubliés). Désormais « Où partent les achats », « Payé avec » et la comparaison au mois précédent prennent **tous** les montants (dépenses − remboursements), détail « … − remboursements … = … ». Les 172,76 € venaient d'un remboursement de 18 € **enregistré comme dépense** (+18) : nouvelle suggestion `rembsens-<id>` (dépense positive dont le nom contient « rembours ») avec bouton « Corriger » (montant → négatif). Sinon, correction à la main : toucher la dépense → « 🧾 Dépense / ↩️ Remboursement » (`data-asens`).
- **Chèques** : dépense ou remboursement avec `cheque: {num, encaisse, encaisseLe}` (et `paiement: 'cheque'`). Compté dans le budget tout de suite ; **le solde du compte ne baisse qu'à l'encaissement** ; les fins de mois le retirent déjà (`aVenir().cheques`). À la clôture, les chèques non encaissés passent dans `config.chequesReport` et baissent le solde le jour où on les marque encaissés (`encaisserCheque`).
- **Onglet Réglages** (5ᵉ onglet, `pageReglagesBase`) : Automatismes, Apparence, puis (version page web) compte, foyer, copie de secours, suppression.

### Portefeuilles (20/11/2026, version page web)

Un seul identifiant, plusieurs **portefeuilles** (= foyers), par ex. « Moi » (à soi seul) et « Nous » (partagé). Les membres d'un portefeuille ne voient pas les autres (règles Firestore).
- `listerPortefeuilles` : « Nous » = données d'origine (si le compte y a accès, jamais en version d'essai) + les foyers dont on est membre. Choix mémorisé par téléphone (`bc_pf_<uid>`, `bc_pf_essai_<uid>`) et dans `users/{uid}.foyer`. Changer = mémoriser puis recharger la page.
- Bouton en haut à droite (`BC_HOOKS.heroBtn`, `#pfBtn`) qui ouvre un menu (`RG.pfMenu`, `.pf-item`) : portefeuilles, « ＋ Créer un portefeuille », « Renommer, inviter… » (l'ancien `<select>` natif n'était pas compris sur iPhone), carte « Portefeuilles » en tête des Réglages (`BC_HOOKS.pageHaut`) : ouvrir, créer (noms proposés « Moi », « Nous »).
- **Virement entre portefeuilles** : options `pf:<portefeuille>:<compte>` dans le virement (comptes des autres portefeuilles lus au lancement : `BC_HOOKS.autresComptes`). Noté des deux côtés avec le même identifiant : ici `{de, vers:'ext', ext:{pf, nom, compte, compteLabel, devise}}`, là-bas `{de:'ext', vers, montantVers}` (écrit par `BC_HOOKS.ecrireAutre`, au mois en cours de l'autre portefeuille). Pas avec un placement. Supprimer un côté ne supprime pas l'autre.
- ⚠️ L'ancienne appli (racine) ne connaît pas `de:'ext'` : ne pas écrire de virement entre portefeuilles dans les données d'origine tant qu'elle sert encore (la version d'essai ne les touche pas).

### Ordre des cartes (21/11/2026 : comme les widgets de l'iPhone)

Chaque onglet est construit par `pageCartes(onglet, [[id, nom, fonction], …])` : chaque carte est dans un `.cw` (data-cw) d'une `.cw-list` (data-cwtab). **Rester appuyé ~0,45 s** sur une carte → mode « réorganiser » (`state.ordreEdit`, cartes qui tremblent, bandeau « Ordre d'origine / OK » `barreOrdre()`), la carte suit le doigt (`Drag`, `dragPlacer`, défilement auto près des bords) ; en mode réorganiser, 0,18 s suffit ; un glissement rapide fait défiler la page. Au doigt : événements **touch** (le navigateur annule les « pointeurs » sur un appui long) avec `touchmove` non passif ; à la souris : pointer events. Pas de redessin pendant le déplacement (`state.dragging` dans `requestRender`). Ordre gardé par téléphone (`localStorage bc_ordre_<onglet>`). Plus de bouton en bas (demande de l'utilisateur). Vérifié au doigt sur un iPhone simulé (Chromium), pas sur un vrai iPhone.

### Onglet Épargne et aide au choix (20/11/2026)

- 6ᵉ onglet **Épargne** (`pageEpargne`) : résumé (épargne, investi, mis de côté ce mois, mois de dépenses couverts, objectifs), cartes Épargne et Investissements (déplacées depuis Budget), « Épargne du mois » (déplacée depuis Mois), deux aides.
- **Aides** (`guideEpargneCard`, `guideInvestCard`) : informations générales + calculs sur les chiffres réels (épargne de précaution 3 à 6 mois de dépenses : `depensesMensuelles()`), 3 questions (précaution, horizon, réaction à une baisse de 20 %) → pistes à étudier avec fiches (`FICHES`). **Jamais un conseil personnalisé** (réservé aux conseillers agréés, ORIAS) : avertissement `AVERT` sur chaque aide ; **aucun taux chiffré** (ils changent) ; plafonds connus (Livret A 22 950 €, LDDS 12 000 €, LEP 10 000 €, PEA 150 000 €) à revérifier s'ils changent. Réponses gardées par téléphone (`bc_guide`).
- **Titre du mois** : un vrai titre `<h1 id="monthTitle">` (le champ de saisie rendait le texte flou sur iPhone, d'après l'utilisateur) ; crayon ✎ pour le renommer. Marge sous la barre d'état (`env(safe-area-inset-top)`).

### Onglet Ajouter (21/11/2026) — « on ajoute tout au même endroit, les autres onglets servent à voir »

- Onglet central **Ajouter** (bouton ＋ rond au milieu de la barre, `pageAjout`) : 6 carrés `MODES_AJOUT` (`state.addMode`, gardé dans `bc_addmode`) : 💳 Carte, 💵 Espèces, 🧾 Chèque (`renderAchatsCard('form')`, comptes filtrés par `comptesDuMode` : espèces → porte-monnaie, carte/chèque → comptes en banque), ⇄ Virement (`virementCard`), 💶 Revenu (`revenuAjoutCard`), 🐷 Épargne (`epargneAjoutCard`, mêmes identifiants que l'ancien formulaire de versement). En dessous : dépenses saisies (`renderAchatsCard('liste')`), À cocher, virements du mois.
- **Revenu** (28/11/2026 : tout se fait ici, plus besoin d'aller dans Budget) : un revenu prévu arrivé (« Reçu », `r.recuLe`), un nouveau **« Revenu récurrent »** (case `raRecurrent` ; l'utilisateur veut des termes « pro » : pas « revient chaque mois ») → ligne normale de `revenus` : `budget` = montant, reçu ce mois, `jour` = jour de la date, `autoMois` = mois en cours ; ensuite coché tout seul), ou un **revenu ponctuel** (vente, prime…) = une ligne de `revenus` avec `ponctuel:true, budget:0, recu:true, date`. À la clôture, les ponctuels sont retirés de la liste (ils restent dans l'archive du mois) ; ils sont ignorés par le prévisionnel.
- **Noms de revenus déjà reçus** (15/12/2026, demande de l'utilisateur) : `revenusConnus()` = revenus reçus ce mois (ponctuels) et dans les mois archivés (`snapshot.revenus`), du plus récent au plus ancien, sans doublon (`normLib`), **sans les revenus récurrents de la liste actuelle** (ils ont leur bouton « Reçu »). Affichés en puces « Déjà reçus » (8 au plus, `data-ranom`, remplissent nom + dernier montant + compte) et en `<datalist id="raNomsListe">` sur le champ Nom ; taper un nom connu remplit le montant s'il est vide.
- Onglet **Mois** = pour voir : carte des comptes, suggestions, « Mes postes ce mois » (barres), « Dernières dépenses ». Onglet **Comptes** = liste, virements du mois, taux (le formulaire de virement est dans Ajouter). « Virement », « Puiser », les suggestions « Renflouer / Verser / Voir / Noter » mènent à Ajouter.

### Organisation actuelle (15/12/2026) : Mois (résumé) · Détails · ＋ Ajouter · Épargne · Bilan

Demande de l'utilisateur : l'onglet Budget « ne sert plus à rien », Mois doit être « un résumé rapide et efficace, rien de plus », le reste dans un 2ᵉ onglet, un onglet Épargne et investissement, et le prévu se fait au changement de mois.
- **Mois** (`pageSaisie`) : seulement `compteCard` (disponible, fins de mois, reste à dépenser par jour), suggestions, « Mes postes ce mois ».
- **Détails** (`pageDetails`, onglet `details`) : Revenus et prélèvements (`aCocherCard`), Dépenses du mois, **Catégories** (`postesCard`, titre renommé ; tri et filtres conservés), **Revenus prévus** (`revenusCard`), virements et épargne du mois, Mes comptes, taux de change (avancé ou taux manquant), prévisionnel (avancé ou déjà rempli).
- **Épargne** (`pageEpargne`, de nouveau un onglet) : résumé (toujours visible maintenant), Épargne, Investissements, Épargne du mois, les deux aides.
- **Réglages** : plus dans la barre ; bouton ⚙ rond en haut à droite (`.hero-gear`, `data-tab="reglages"`, dans `.hero-droite` avec le bouton du portefeuille de la version web ; `.pf-wrap` n'est plus en position absolue).
- Anciens onglets mémorisés (`bc_tab`) : `budget` et `comptes` → `details`. `pageBudget` retirée.
- **Clôture** : `closePanel` contient « Préparez <mois suivant> » = `prochainCard()` (montant prévu modifiable pour chaque revenu et catégorie, avec « prévu, réel » du mois clos ; écrit dans `prochain[mois suivant]`, appliqué à la clôture ; « ↺ Reprendre les montants » s'il a été modifié).
- Tutoriel mis à jour (étapes vers Détails, Épargne, ⚙).
- **Préparer le mois suivant à tout moment** (28/12/2026, l'utilisateur : « je ne peux plus préparer le mois prochain maintenant », il veut pouvoir commencer quand il veut **et** garder la proposition à la clôture) : carte `prochain` « Préparer le mois prochain » **toujours** dans Détails (repliée, « commencé » à droite s'il y a déjà des montants ; avant : seulement en mode avancé ou si déjà remplie) + bouton « Préparer <mois suivant> » (`data-goprochain`) à côté de « Clôturer » dans Bilan, qui ouvre la carte. Mêmes données `prochain[mois suivant]` : la clôture les propose déjà remplis.

### Fins de mois de l'onglet Mois (15/12/2026, l'utilisateur : « j'ai l'impression que c'est faux »)

- Un seul calcul, `finsDeMois(t)`, utilisé par `compteCard`, `anaPoint` et la suggestion « surplus ». Lien « Voir le calcul » sous les deux lignes (`data-aide="fin"`, `finDetailHtml`) : chaque ligne du calcul.
- **Sans autre dépense** = sur les comptes − prélèvements pas encore cochés (prévu) − chèques pas encore encaissés − **virements permanents pas encore faits qui quittent les comptes** (vers un placement ou un autre portefeuille ; compte → compte ne change rien) + revenus pas encore reçus (prévu).
- **Avec tout le prévu** = la première − reste **catégorie par catégorie** (`max(0, prévu − réel)` pour chaque poste variable) − épargne/investissement prévus pas encore versés (versements positifs seulement + virements permanents vers un placement déjà comptés).
- Trois erreurs corrigées : (1) les virements permanents vers l'épargne n'étaient pas retirés de la 1ʳᵉ ; (2) le reste des dépenses variables était calculé en global : une catégorie dépassée « mangeait » le reste des autres, et les dépenses sans poste aussi ; (3) un retrait d'épargne (« puiser ») du mois augmentait l'épargne « encore à verser ». Exemple de `tests/finmois.js` : ancien calcul 1 925,24 / 1 625,24, nouveau 1 825,24 / 1 717,24.
- 21/12/2026, l'utilisateur (capture) : « Reste pour les dépenses variables » −621,38 € alors que les catégories affichées ne dépassaient que d'environ 186 €. Le calcul est juste (prévu total − dépensé total − sans catégorie, toutes catégories confondues) mais l'écran **cachait** les catégories **sans montant prévu** (`etatPostesVariables` ne garde que `budget>0`) : leurs dépenses comptaient sans apparaître. Désormais la liste sous le reste montre les catégories dépassées (« dépassé de X », la plus grosse d'abord), les catégories « rien de prévu », puis celles à 80 % ; « Dépenses sans catégorie » en ligne rouge ; lien « Voir le détail » (`data-aide="reste"`, `resteDetailHtml`) : chaque catégorie (dépensé / prévu / écart), puis prévu total − dépensé − sans catégorie = reste. « Mes postes ce mois » montre aussi les catégories sans prévu. Les données réelles n'ont pas été vues : la cause exacte du −621,38 € chez l'utilisateur n'est pas confirmée.
- Choix gardés (dits à l'utilisateur) : un prélèvement pas encore coché compte pour son prévu, même s'il y a déjà des dépenses sur ce poste ; les opérations datées du mois suivant comptent déjà (argent parti). Les chiffres réels de l'utilisateur n'ont pas été vus.

### Sons et animations (15/12/2026, demande de l'utilisateur : « un petit son Ding », de l'animation au lancement)

- **Sons** fabriqués par le navigateur (Web Audio, aucun fichier) : `jouer(type)` — `revenu` (ding-ding : revenu ajouté, « Reçu », case reçu cochée), `epargne` (pièces : versement, virement vers un placement), `remb`, `depense` (petit « pop » discret : dépense, virement), `cloture` (accord). Sur iPhone en mode silencieux, pas de son (réglage du téléphone, dit à l'utilisateur).
- **Animations** : écran de lancement (`#lancement`, logo € + « Budget Clair », ~1,1 s puis fondu ; posé au tout début du script) ; cartes qui arrivent l'une après l'autre au lancement et à chaque changement d'onglet (`state.entree` → classe `.entree` sur `#app` pendant 0,9 s, `animation … backwards` pour ne pas gêner le déplacement des cartes) ; montant qui s'envole au milieu de l'écran (`envol()`, `feter(type, montant)`).
- Réglages → « Affichage et aide » : interrupteurs **Sons** (`bc_sons`) et **Animations** (`bc_anim` ; par défaut suit « Réduire les animations » du téléphone), par appareil.

### 5 onglets et « Fonctions avancées » (28/11/2026, demande de l'utilisateur : « l'appli est trop grosse ») — en partie remplacé le 15/12/2026, voir ci-dessus

- Barre : **Mois · Budget · ＋ Ajouter · Bilan · Réglages**. Les anciens onglets `comptes` et `epargne` n'existent plus : `render()` et la lecture de `bc_tab` les redirigent (comptes → `saisie`, epargne → `budget`). `pageComptes` et `pageEpargne` ont été retirées (leurs cartes sont gardées).
- **Ajouter** = seulement les 6 carrés et le formulaire (l'utilisateur ne veut plus y voir les dépenses saisies ni les revenus).
- **Mois** (`pageSaisie`) : comptes et reste à dépenser, suggestions, « Revenus et prélèvements » (`aCocherCard`), « Dépenses du mois » (`renderAchatsCard('liste')`, ouverte par défaut, recherche), mes postes, virements et épargne du mois (`mouvementsCard`), « Mes comptes » (repliée, `plier('cpts')` : les boutons de compte l'ouvrent), taux de change. « Dernières dépenses » a été retirée (doublon de la liste complète).
- **Budget** : revenus, postes, épargne, investissements, « Épargne du mois » (liste modifiable, sans formulaire : on ajoute dans Ajouter → Épargne), et les **deux aides** (épargne, investissement), toujours visibles (demande de l'utilisateur).
- **Fonctions avancées** (Réglages → Affichage, `avance()`, `localStorage bc_avance`, **cachées par défaut**, rien n'est effacé) : Pareto dans Bilan (les analyses `coachCard` restent toujours visibles, demande de l'utilisateur) ; résumé de l'épargne dans Budget ; prévisionnel (bouton « Préparer <mois> ») — montré quand même s'il contient déjà des montants (ils s'appliquent à la clôture) ; taux de change — montré quand même si un taux manque. Le tri et les filtres des postes restent toujours visibles.

### Tutoriel (28/11/2026)

- Petit tour en 12 étapes (`tutoEtapes`, `tutoHtml`, `state.tuto`) : bienvenue, Budget (revenus/postes, livrets/placements, aides), Mes comptes, ＋ Ajouter, Mois (solde, revenus/prélèvements/dépenses), Bilan (analyses, Clôturer, question PDF), Réglages. Demande de l'utilisateur : **montrer à chaque étape l'endroit dont on parle** → chaque étape a ses cibles `c:[sélecteurs]`, entourées et passées au-dessus du fond grisé (`tutoCibles`, `.tuto-cible`), avec défilement : si les cibles tiennent au-dessus de la bulle (en bas), elles sont amenées en haut de l'écran ; sinon la bulle passe en haut (`.tuto-haut`, `state.tutoHaut`) et les cibles commencent juste sous elle (titre visible) — sauf si elles sont tout en haut de la page (impossible de descendre) : la bulle reste alors en bas (demandes de l'utilisateur : étapes 3 et 6 cachaient le haut). Pendant le tutoriel : marge en bas de `#app`, pas de toast.
- Montré **une fois par téléphone** (`localStorage bc_tuto_vu`), à tout le monde (y compris les utilisateurs existants), « Passer » possible ; à revoir dans Réglages → « Affichage et aide » → « Revoir le tutoriel ». À la fin : onglet Budget si le budget est vide, sinon Mois.
- Les tests posent `bc_tuto_vu = 1` pour que le tutoriel ne cache pas l'appli ; `tests/auto.js` le parcourt (chaque étape doit entourer quelque chose).
- Le texte décrit seulement ce que fait l'appli. Si un onglet, une carte (`data-cw`) ou un bouton change, mettre le tutoriel à jour.

### Bilan en PDF à la clôture (28/11/2026)

- Question posée dans le tutoriel (« Oui, à chaque clôture » / « Non merci ») et interrupteur dans Réglages → Automatismes. Réglage **par appareil** : `localStorage bc_pdfauto` ('0' = non ; absent ou '1' = oui), `pdfAuto()`.
- Oui : à la clôture, les bibliothèques PDF sont chargées ; **sur ordinateur** le PDF se télécharge tout seul (dossier de téléchargements du navigateur) ; **sur iPhone** (`estIOS()`) Safari exige un toucher : le bandeau « Enregistrer le PDF » apparaît, puis feuille de partage → « Enregistrer dans Fichiers » → dossier au choix. Une page web ne peut pas écrire seule dans un dossier choisi une fois pour toutes (limite dite à l'utilisateur).
- Non : pas de bandeau ni de téléchargement ; le PDF reste disponible dans l'Historique des mois.

### Opérations datées du mois suivant et réouverture d'un mois (01/12/2026)

Problème signalé : une dépense datée du 1er décembre, saisie en novembre, est restée dans l'archive de novembre à la clôture (idem revenus), et un mois clôturé ne pouvait plus être corrigé.
- **Rangement par la date à la clôture** (`doCloseMonth` puis `cloturerMois(key, H)`, `horsMois()`) : avant d'archiver, les dépenses, versements et virements du mois dont la **date** est d'un mois suivant changent de `mois` (`update({mois})`, retirés de l'écran) ; les revenus ponctuels datés du mois suivant ne vont pas dans l'archive et restent dans la liste ; un revenu récurrent reçu (`recuLe`) le mois suivant est archivé « non reçu » et reste coché pour le nouveau mois. Le panneau de clôture liste ces opérations. Pendant le mois, elles comptent déjà dans les soldes (argent parti) ; à la saisie, un message prévient (`avisMoisSuivant`) et la liste des dépenses affiche « → décembre ».
- **Rouvrir le dernier mois clôturé** (Bilan → Historique, bouton seulement pour le mois juste avant le mois en cours, `rouvrirPanel`, `doReopenMonth`) : l'archive n'est **pas effacée** (`rouvert: true`, ignorée par `state.history` ; la reclôture la remplace). Config remise depuis `snapshot` : revenus, postes, placements, report (+ comptes créés depuis), `chequesReport` (gardé dans le snapshot depuis le 01/12/2026 ; avant : retrait des chèques de ce mois). Gardé : postes/revenus/placements créés depuis (remis à zéro), montants prévus du mois en cours → `prochain[mois en cours]` (réappliqués à la reclôture), `programmes.dernierMois` ramené au mois rouvert. Les opérations notées dans le mois suivant restent en base avec leur `mois` et reviennent après la reclôture. Perdu (dit à l'utilisateur) : cases cochées à la main dans le mois suivant (revenus/prélèvements), modifications de placements faites depuis.
- Cas réel de l'utilisateur : rouvrir novembre puis le clôturer à nouveau range la dépense du 1er décembre dans décembre (`tests/cloture.js`). Attention aux doublons s'il l'avait ressaisie en décembre (la suggestion « doublon possible » les signale).

### Carré « Remboursement » dans Ajouter (01/12/2026)

- 7ᵉ carré `['remb', '↩️', 'Remboursement']` dans `MODES_AJOUT` (entre Revenu et Épargne ; le 7ᵉ carré, seul sur sa ligne, prend toute la largeur). Demande de l'utilisateur : un remboursement n'est ni une dépense ni un revenu → carré à part, et **plus de choix « Dépense / Remboursement » dans Carte, Espèces, Chèque** (le `seg('qaSens')` a été retiré de la saisie ; le gestionnaire reste, inutilisé).
- Même formulaire que les dépenses (`renderAchatsCard` avec `mode==='remb'` → `dr.sens='remb'`), plus « Sur un compte / En espèces / Par chèque » (`seg('rembPar')`, `dr.rembPar`) qui choisit les comptes proposés et `dr.cheque`. Enregistré comme avant : dépense en **négatif** sur le poste remboursé ; par chèque, le solde ne monte qu'à l'encaissement.

### Prélèvements dans la liste des postes, et « Nouveau poste » dans Ajouter (01/12/2026)

- Exemple de l'utilisateur : électricité prévue 180 €, mais deux prélèvements le mois du changement de fournisseur.
- `posteOptions(sel, placeholder, avecNouveau)` : « Dépenses courantes » (variables) puis « Prélèvements » (fixes) en `<optgroup>`, et dans Ajouter (`avecNouveau`) une option `__nouveau` « ＋ Nouveau poste… ».
- **Une dépense rangée sur un prélèvement compte dans ce prélèvement** : `reelOf(fixe)` = `l.reel` (le prélèvement coché) + `sumAchats(l.id)` ; `achatsHorsPoste()` exclut les postes fixes (avant, ces dépenses étaient comptées « sans poste »). Les soldes ne comptent rien en double (prélèvement via `l.reel`, dépense via `achats`). Budget → Postes affiche « + 62,00 € (1 dépense) » sous le réel d'un prélèvement (`.fixe-plus`, en dehors de `.reel-fixe`).
- `nouveauPosteForm()` (`state.nouveauPoste`) : nom, « Dépense courante / Prélèvement » (`seg('npType')`), prévu par mois (facultatif), Besoin/Envie (`seg('npNat')`) ; « Créer le poste » l'ajoute à `lignes` et le choisit pour la saisie en cours.
- **Logo automatique d'un nouveau poste** (demande de l'utilisateur, ex. « Canapé » → 🛋️) : `LOGOS_POSTES` = [logo, mots-clés] (le mot-clé doit commencer un mot du nom, sans accents, via `normLib` : « eau » ne trouve pas « cadeau »), `logoPour(nom, type)` (sinon logo général : 🛍️ courante, 🧾 prélèvement), `avecLogo()` (rien si le nom commence déjà par un émoji, `aUnLogo`). Appliqué : Ajouter → Nouveau poste (aperçu « Apparaîtra comme : … », `#npApercu`) ; Budget → « + Ajouter un poste » (drapeau `logoAuto`, logo ajouté quand on quitte le champ du nom, une seule fois). **Les postes existants ne sont jamais modifiés.**

### Premier budget : choisir ses catégories (01/12/2026)

- Demande de l'utilisateur : une nouvelle personne choisit ses catégories (on en propose, elle ajoute les siennes). L'écran « budget vide » (`render()` si `!state.exists`) affiche `premierBudgetHtml(extra)` + `branchePremierBudget()` : puces à cocher de `CATEGORIES_PROPOSEES` ([clé, nom avec logo, type, envie, cochée au départ] ; 26 catégories : prélèvements, dépenses courantes, épargne ; 12 cochées au départ), « Les vôtres » (nom + Courante/Prélèvement, logo automatique `avecLogo`, ✕ pour retirer), bouton « Créer mon budget (N catégories) » (`#seedBtn`, `seedIfEmpty()` → `seedData(lignesChoisies())`). Choix en mémoire dans `state.seedChoix`.
- Version page web : `build_firebase.py` passe à `premierBudgetHtml()` le lien « Importer le fichier » (copie de secours, `#impFile`, `#impMsg`).

### Supprimer un revenu en le faisant glisser (01/12/2026)

- Onglet Mois → « Revenus et prélèvements » → Revenus reçus : chaque revenu est dans un `.swipe` (`data-swipe="r:<id>"`). Glisser vers la gauche (au doigt : touch, à la souris : pointer ; moteur `Swipe`, `swipeDebut/Bouge/Fin`, à côté du `Drag` des cartes) révèle une poubelle rouge (`.swipe-del`, `data-del="r:<id>"`) ; elle ouvre une confirmation dans la ligne (`.swipe-confirm`, réutilise `data-delok`/`data-delno` et la suppression existante `r:`). Revenu récurrent : prévenu qu'il ne sera plus prévu les mois suivants (les archives ne changent pas). Le glissement ne coche pas la case (`Swipe.avale` avale le clic). Pas fait pour les prélèvements (pas demandé).

### Les onglets (description d'avant le 28/11/2026, voir ci-dessus pour la nouvelle répartition)

- **Mois (`pageSaisie`)**, quatre cartes :
  - **`compteCard`** : total disponible sur tous les comptes + un bouton par compte, bouton « Virement », deux fins de mois estimées (« si plus aucune dépense » et « en dépensant tout le prévu », tous comptes), « cette semaine », les retards, « Puiser dans l'épargne » (prépare un virement). Le retrait/dépôt d'espèces et le détail du calcul sont passés dans l'onglet Comptes (virement, et détail par compte).
  - **`renderAchatsCard`** : saisie rapide d'une dépense (Dépense ou Remboursement, Besoin ou Envie, poste proposé automatiquement par `suggestionPoste`, favoris, répartition sur plusieurs postes). La liste des dépenses est repliable et a une recherche, y compris dans tous les mois.
  - **`aCocherCard`** : revenus reçus et prélèvements, cochés automatiquement à leur date par `autoPrelevements`.
  - **`versementsCard`** : l'épargne du mois.
- **Budget (`pageBudget`)** : cartes repliables (Revenus, Postes avec tri et filtres, Épargne, Investissements avec types et objectif), plus le « Prévisionnel du mois prochain » (`prochainCard`).
- **Comptes (`pageComptes`)** : virement, liste des comptes (détail, solde du 1er du mois, « solde aujourd'hui » qui recale le report, masquer), virements du mois, taux de change.
- **Bilan (`pageBilan`)** :
  - bandeau PDF après une clôture ;
  - carte **« 🔍 Analyser mon budget »** ;
  - cartes repliables : Bilan du mois, Où va l'argent (règle 50/30/20, Prévu ou Réel, colonne Cible), Pareto, Historique ;
  - bouton « 📦 Clôturer » (`closePanel` puis `doCloseMonth`) ;
  - téléchargement du PDF de chaque mois.

### Analyses (`coachCard`)

Quatre boutons. Chacun affiche un petit chargement mis en scène (environ 2,5 s, le calcul est instantané), puis le résultat :

| id | Bouton | Fonction | Disponible après |
|---|---|---|---|
| `eco` | 💰 Mes pistes d'économies | `anaEco` + `coachAnalyse` | 1 mois complet |
| `point` | 🚦 Point du mois | `anaPoint` | toujours |
| `hab` | 🏪 Mes habitudes | `anaHabitudes` | 1 mois complet |
| `real` | 📅 Budget réaliste | `anaReel` + `anaReelCalc` | 3 mois complets |

- **Mois complet** (`moisComplet`) : un mois clôturé qui a au moins 10 dépenses rangées dans un poste. Le compte se fait avec `nbMoisComplets()`, et les analyses bloquées affichent 🔒 avec une barre de progression.
- **`coachAnalyse(m?)`** :
  - Sans argument, il analyse le mois en cours (avec boutons). Avec un mois archivé, il sert pour le PDF.
  - Il se base sur au plus les 3 derniers mois complets.
  - Il calcule l'épargne prévue par rapport au repère de 20 % des revenus, puis des pistes chiffrées : argent prévu sans destination, abonnements (fixes « envie »), habitudes repérées dans le nom des dépenses (`THEMES` : jeux d'argent, achats en ligne, restos et bars, cafés, tabac), puis les autres envies poste par poste.
  - Il ajoute une partie « À surveiller » (rythme, gros achats, prévu trop bas, retrait d'épargne) et le temps pour atteindre les objectifs de placement.
- **Ce qu'il respecte :**
  - un poste dont les dépenses du mois ont toutes été marquées « besoin » n'est pas proposé comme envie à réduire ;
  - le Budget réaliste ne baisse jamais un besoin sur un seul mois, ni sous ce qui est déjà dépensé ce mois-ci ;
  - il ne propose jamais d'augmenter une envie ;
  - un poste qui ne vaut que par une grosse dépense ponctuelle reste tel quel.
- **« Mettre dans le budget de <mois> » (`coachAppliquer`) :** modifie seulement `prochain[mois suivant]`. Il enregistre les **écarts** (`delta`) dans `prochain[mois].coach[id]`, et `coachAnnuler` les retire. Ainsi chaque piste s'annule seule, même si plusieurs touchent la ligne Épargne.
- Les pistes sont aussi ajoutées au PDF du mois (section « Pistes pour épargner plus »).

### PDF

- **Bibliothèques :** jsPDF 2.5.2 et jspdf-autotable 3.8.4, depuis cdn.jsdelivr.net, chargées seulement au premier export (`chargerPdfLibs`).
- **Nettoyage du texte (`pdfTxt`) :** il retire les émojis et les caractères que les polices PDF de base ne savent pas afficher, et remplace − ≤ ≥ →.
- **Construction :** `donneesMois(m)` prépare les données et `bilanPdf(mois)` produit le fichier.
- **Contenu :** les chiffres du mois, le bilan, les pistes, les revenus, le détail par catégorie et le tableau 50/30/20. Le détail dépense par dépense **a été retiré à la demande de l'utilisateur**.

## Pièges connus

- **iPhone et zoom :** tout champ avec un texte de moins de 16 px fait zoomer Safari. Une règle CSS force 16 px sur mobile.
- **Réécriture de la page pendant un dépliage :** si la page est reconstruite pendant qu'on déplie une section, il faut re-rendre seulement si l'état a changé. Sinon, la page boucle sans fin. À vérifier : **0 rendu en 1,5 s sans rien toucher** (c'est ce que mesure `tests/smoke.js`).
- **Pareto dans une section fermée :** sa largeur vaut 0, donc on le redessine à l'ouverture (`b-pareto`).
- **Ancien tableau qui débordait :** une règle globale `table{min-width:720px}` existe. Mettre `min-width:0` sur les nouveaux tableaux.
- **Mise en page :** tester à 390 px de large (iPhone), et aussi à 768–1024 px (tablette : l'utilisateur s'en sert). L'appli fait au plus 760 px de large (`#app`) : un tableau à beaucoup de colonnes n'y tient jamais. Les « Postes de dépenses » (`#postesTable`) utilisent donc la présentation en cartes à toutes les largeurs (bloc `@media (min-width:701px)` avant `/* tutoriel */`, avec `:where()` pour garder la même priorité que les règles du téléphone). Les cases du tableau doivent rester dans l'ordre des titres (Type, Poste, Nature…) : le 29/11/2026, Poste et Nature étaient inversés, le nom du poste était écrasé sur tablette.
- **Styles au choix (20/11/2026 ; liste refaite le 29/12/2026, voir « Deuxième amélioration », phase 3)** : à l'origine 10 styles (`THEMES_UI` : a Bleu-violet par défaut, b Nuit, c Corail, d Émeraude, e Graphite et or, f Océan, g Rose poudré, h Terracotta, i Aubergine, j Minimal ; sombres : b, e, i), choisis dans Réglages → Apparence (version Claude : en bas du Bilan), gardés par téléphone (`localStorage bc_theme`), appliqués par `<html data-theme>`. Chaque style redéfinit **toutes** les couleurs (variables `--page`, `--page-grad`, `--card`, `--surface`, `--ink…`, `--accent…`, `--hero…`) : fond coloré, cartes, textes, champs, barre d'onglets ; Nuit et Graphite et or sont entièrement sombres. Les règles `[data-theme] …` remplacent les couleurs écrites en dur. La carte principale y devient une « carte bancaire » colorée. L'utilisateur veut une appli **simple et qui donne envie** : peu de texte visible, les explications derrière ⓘ.
- **Style de base (19/11/2026)** : thème sobre (tokens `:root`, bloc « Style pro » en fin de `<style>`, qui prime sur les règles plus haut). Icônes SVG (`ICON`, `svgI`) dans la barre d'onglets et les boutons ; plus d'émojis décoratifs dans les titres (ceux des noms de postes et des bilans restent : ce sont des données).
- **Ordre `membres` / `emails` d'un foyer** : même ordre (création, `arrayUnion`, `arrayRemove`) ; « Retirer un membre » s'en sert pour retrouver l'uid.

## Amélioration en 3 phases (28/12/2026, demande de l'utilisateur)

Plan : 1) analyse sans rien modifier, 2) corrections (sans changer le design ni la structure des données Firebase sans demander), 3) nouvelle interface avec le skill `frontend-design` (proposer 2-3 directions, attendre son choix, ne rien publier sur l'appli sans son accord). **S'arrêter après chaque phase.**

- **Phase 1 faite** : rapport de 15 points (navigateur à 375 et 1440 px, fausses données).
- **Phase 2 faite** : d'abord publiée sur la version d'essai seule, puis sur l'appli principale le 28/12/2026 (« Oui go »). `index.html` et `essai/index.html` sont de nouveau à jour avec `src/`.
  1. **Double clôture** : `state.closing`, bouton bloqué (« Clôture en cours… »), refus sans réseau (`navigator.onLine===false`), message après 6 s, `finClotureEchec`. Avant : deux appuis = deux clôtures, un mois sauté.
  2. **Deux téléphones** : `flushConfig` relit `config/main` (au plus 2,5 s, `Promise.race`) et, si une liste (`LISTES_ID`) a changé ailleurs depuis `state.base[f]` (gardé par `memoriserBase` à chaque réception), fusionne ligne par ligne et champ par champ (`fusionnerListe`, `appliquerListe` garde les mêmes objets). Clôture et réouverture écrivent sans fusion (`state.ecraser`). Structure des données inchangée. Limite : un téléphone **hors ligne** qui écrit garde l'ancien comportement (la base envoie la liste entière au retour du réseau).
  3. `parseAmount` comprend « 1.234,56 », « 1,234.56 », « 1 234,56 » (avant : 1,23 €).
  4. Supprimer une catégorie qui a des dépenses ce mois-ci (`delPosteCell`) : nombre et total, « Les déplacer vers » (`#delPosteVers`, « Autre » par défaut s'il existe).
  5. Écriture refusée (droits, quota, déconnexion) → `erreurEnregistrement` (message, au plus 1 toutes les 15 s). Hors ligne n'est pas une erreur.
  6. **« Pour bien démarrer »** (`demarrageCard`, en haut de Mois, hors `pageCartes`) : solde du compte aujourd'hui (comme « Solde aujourd'hui »), revenu par mois (1er revenu non ponctuel), bouton vers Détails → Catégories (`data-gocarte="details:postes"`). Disparaît quand les 3 sont faits, après la 1ʳᵉ clôture ou avec ✕ (`bc_demarrage_ferme`, `bc_dem_solde`).
  7. Suggestion « surplus » reformulée (« Même en dépensant tout ce qui reste de prévu… ») + catégories déjà dépassées signalées. Bilan vide : « Pas encore de dépense ni de montant prévu ».
  8. Archive d'un mois : deux confirmations (`delArchiveCell`, `data-delarm2`).
  9. Dépense plus grande que les revenus prévus du mois (ou ≥ 10 000 € sans revenu prévu) : 2ᵉ appui sur « Ajouter » demandé (`dr.grosOk`).
  10-11. Mots : « Prévisionnel » → « Prévu » (aussi `data-l="Prévu"`, CSS `[data-l^="Prévu"]`), Fixe/Variable → **Prélèvement/Courante** (filtres « Prélèvements », « Courantes »), « dépenses variables » → « dépenses courantes », carte « Préparer <mois> », jour des prélèvements « le [jour] ». Les valeurs enregistrées (`fixe`, `variable`) ne changent pas.
  12. Catégories sur téléphone : colonnes `minmax(0,1.3fr) minmax(0,1fr) auto` (le réel n'est plus coupé). 13. ⚙ à côté du titre dans Bilan (`.hero-actions{order:3}`). 14. Onglets groupés sur 760 px au-delà de 900 px de large. 15. Historique : 240 mois (au lieu de 60).
- **Phase 3 faite** (28/12/2026) : l'utilisateur a choisi « B avec les jauges de A » parmi 3 maquettes (A comme sur iPhone, B cahier d'écolier, C enveloppes). Faite sur la branche `claude/phase3-cahier`, puis publiée sur les **deux versions** (appli et essai) à sa demande (« Mets le sur les deux versions »).
  - Test intermittent de `web.test.js` (« bascule : supprimer un portefeuille d'essai ») au moment de la publication : 4 passages sur 6 réussis avec la nouvelle version, 2 sur 3 avec l'ancienne (même étape, défaut antérieur).
  - **Style « Cahier »** = `data-theme="k"`, 1er de `THEMES_UI`, **par défaut** : papier blanc à grands carreaux (fond de `body` : lignes 8/32 px + marge rouge à `--mx`), encre bleue `#1f3c88`, marge `#e2464d`, cartes sans boîte (`.card` transparente), titres soulignés d'un trait rouge (fond dégradé sous `h3` et `.fold-t`, pas `text-decoration` : il passait sous le ⓘ), pas de majuscules, onglet ouvert souligné en rouge, ＋ dessiné à l'encre. Bloc CSS en fin de `<style>` (« Phase 3 »).
  - **Police** Atkinson Hyperlegible (Braille Institute, licence SIL OFL 1.1), 400 et 700, **intégrée en base64** (`@font-face` en tête de `<style>`, ~45 Ko) : hors connexion, rien chez un tiers. Seulement dans le style Cahier.
  - **Passage unique au Cahier** : `themeActuel()` pose `bc_cahier` et `bc_theme='k'` la 1ʳᵉ fois ; ensuite le choix fait dans Réglages → Apparence est gardé. Les 10 autres styles restent (couleurs et cartes d'avant, nouvelle disposition de Mois).
  - **Écran Mois** : dans `compteCard`, le bloc `.reste-bloc` (reste pour les dépenses courantes, `.reste-val` en très grand, phrase « soit X € par jour pendant N jours ») passe **en tête** ; les comptes et fins de mois sont dans `.solde-comptes`. `postesMoisCard` : liste `.pm-liste` / `.pm` (nom, « dépensé / prévu », jauge `.pm-jauge`, note « reste … » ou « dépassé de … » ou « rien de prévu ») ; en Cahier, montant dépassé **entouré au stylo rouge** (`.pm.over .pm-mt::after`).
  - **Grand écran** (≥ 1100 px, Cahier) : `body[data-onglet="saisie"]` (posé par `render()`) → Mois sur 1040 px, reste à gauche / comptes à droite, catégories sur deux colonnes. Les autres onglets restent à 760 px (lignes lisibles).
  - **Accessibilité** : `:focus-visible` (contour 3 px) pour tous les styles ; noms (`aria-label`) ajoutés aux champs sans étiquette (prévu, réel, type, date, catégorie, placement, compte, versements). Contraste vérifié avec axe-core (aucun défaut sur les 6 écrans à 375 et 1440 px). Restent signalés par axe (inchangés) : ⓘ placé dans le titre d'une section repliable (`summary`). Le déplacement des cartes (appui long) ne se fait pas au clavier.
  - `tests/finmois.js` clique désormais `[data-aide="fin"]` (le 1ᵉʳ « Voir… » de la carte est maintenant celui du reste). Nouveau `tests/phase3.js` (14 vérifications).

## Deuxième amélioration en 3 phases (28/12/2026, même plan que la première)

- **Phase 1 faite** : rapport de 11 points (navigateur à 320, 375 et 1440 px, fausses données, budget vide et rempli).
- **Phase 2 (« phase 2b ») faite**, demande de l'utilisateur : régler le tutoriel « pour que la personne n'ait pas envie de passer », rendre « Remplir mes catégories » engageant (c'est là qu'une nouvelle personne abandonnait), et corriger les points 1 à 11. Branche `claude/phase2b-simplifier`, publiée d'abord sur la version d'essai seule, puis sur l'appli principale le 29/12/2026 (« Oui »). `index.html` et `essai/index.html` sont de nouveau à jour avec `src/`. Pour les utilisateurs existants (tutoriel déjà vu, mois déjà archivés), seule la fiche réduite des Catégories et les corrections 2 à 11 se voient. Aucune donnée nouvelle dans Firebase.
  - **Tutoriel** (`tutoEtapes`) : 6 étapes au lieu de 12 (« Votre budget est prêt 🎉 » ; le reste à dépenser ; ＋ ; salaire et prélèvements dans Détails ; Clôturer + question PDF ; Épargne et ⚙). Ne démarre plus dès la création du budget : il attend que « Pour bien démarrer » soit fini ou fermé (`demarrageEnCours()`). 1er écran : « Faire le tour » / « Pas maintenant » (message : à revoir dans Réglages).
  - **« Mes montants prévus »** (`remplirCard`, `state.remplir`, bouton `data-remplir`) : page à part sur Mois (rien d'autre affiché), un champ par catégorie groupé Prélèvements / Dépenses courantes / Épargne, bilan collant en haut mis à jour à chaque chiffre (`remplirBilanHtml` : « N sur M remplies », revenus − prévu = il reste / il manque), Entrée passe au champ suivant, « C'est fait ». Remplace le passage par Détails → 12 fiches.
  - **Point 1 (double compte)** : « Combien gagnez-vous ? » a deux boutons « Déjà reçu ce mois-ci » / « Pas encore reçu » ; chaque prélèvement de « Mes montants prévus » a « déjà prélevé ce mois-ci ». `demGarderSolde(fn)` : pendant le 1er mois (`bc_dem_solde` posé et aucun mois archivé), le solde donné reste le même (on corrige `report`), car il contient déjà ces sommes.
  - 2 : « Puiser » seulement si le livret le mieux garni a de l'argent, jamais plus que son solde ; « Il manquera… » s'affiche même sans livret. 3 : sans aucun prévu de dépenses courantes, plus de « 0,00 € — plus rien à dépenser » mais une invitation (`.reste-vide`). 4 : `.reste-val` a `--n` (nombre de caractères) et une taille `min(…, calc(largeur / n))`. 5 : `parseAmount` comprend « 1.234 » (= 1 234) et « −50 » ; un montant avec des lettres (`montantInvalide`) n'est jamais enregistré (écouteurs `input`/`change` en capture sur `inputmode="decimal"`, message). 6-7 : Ajouter dit « Indiquez le montant » ; « -20 » n'est plus changé en dépense de 20 € (renvoi vers « Remboursement »). 9 : Catégories en fiche réduite (nom, prévu, réel, reste) ; type, besoin/envie, compte et corbeille derrière « ⋯ » (`state.posteOuvert`, `data-posteouvrir`, `tr.compact`/`tr.ouvert`) ; tri et filtres gardés. 10 : `eur`, `eur0`, `money` n'affichent jamais « −0,00 € ». 11 : « 🛒 Variables » → « 🛒 Dépenses courantes ».
  - Tests : nouveau `tests/phase2b.js` (30 vérifications) ; `auto.js` (tutoriel 6 étapes) et `phase2.js` (« ⋯ » avant la corbeille, page des montants) mis à jour. `web.test.js` : 42/42 sur 3 passages sur 4 (même étape intermittente qu'avant).

- **Phase 3 faite (29/12/2026, branche `claude/phase3b-apparences`)** : 3 directions proposées en maquettes (A Calendrier, B Réservoir, C Ticket). Demande de l'utilisateur : « ajouter les 3 nouvelles apparences », garder le Cahier, retirer des styles de couleurs pour qu'il en reste **10**.
  - `THEMES_UI` : **k Cahier (par défaut), l Calendrier, m Réservoir, n Ticket**, puis a Bleu-violet, b Nuit, c Corail, d Émeraude, e Graphite et or, g Rose poudré. **Retirés** : f Océan, h Terracotta, i Aubergine, j Minimal (styles de couleurs proches d'autres). Un téléphone réglé sur un style retiré revient au Cahier (`themeActuel`) ; aucune donnée touchée.
  - Polices intégrées en base64 (licence SIL OFL 1.1, caractères latins seulement, ~165 Ko de plus) : Barlow 400/600 et Barlow Condensed 700/800 (Calendrier), Lexend 400-700 (Réservoir), Courier Prime 400/700 (Ticket ; le reste du Ticket en Atkinson).
  - CSS en fin de `<style>` (« Apparences Calendrier (l), Réservoir (m), Ticket (n) ») : la carte du haut de Mois n'est plus une carte bancaire colorée (comme le Cahier) ; les deux règles `:not([data-theme="k"])` de `.solde-card` excluent aussi l, m, n.
  - **Écran Mois**, dans `compteCard` (rendu selon `themeActuel()`, mêmes chiffres : reste = prévu des courantes − dépensé − sans catégorie) :
    - **Calendrier** : bandeau rouge `#C21F35` pleine largeur (`.hero::before` en 100vw, bord « détachable » `.hero::after`, `body{overflow-x:hidden}`), « X € par jour » en très grand (`.cal-jour`, `.cal-phrase`), `calendrierHtml(t, j)` : un carré par jour (`.cal-grille li` : `bas` vert / `haut` rouge / `rien` / `futur`, `auj` entouré, montant arrondi en petit, texte `.vh` pour VoiceOver) = dépenses courantes du jour (prélèvements exclus, dépenses sans catégorie comptées) comparées au prévu du mois ÷ nombre de jours. Les opérations datées d'un autre mois n'y sont pas.
    - **Réservoir** : `reservoirHtml` : niveau = reste ÷ prévu ; trait pointillé « aujourd'hui » = jours restants ÷ jours du mois ; phrase « bien parti / plus vite que prévu / dans le rythme » (`rythmeEtat` : mêmes seuils ±10 % que la barre de rythme). « Mes postes ce mois » : un petit réservoir par catégorie (`--niv` sur chaque `.pm`).
    - **Ticket** : `ticketTotauxHtml` : « Prévu pour le mois / Déjà dépensé / Sans catégorie / Il reste », tampon « en avance / trop vite / dans le rythme » ; chaque carte a des bords dentelés (dégradés coniques, pas de `mask` : il couperait les menus) ; « Mes postes ce mois » en lignes de ticket avec pointillés.
    - La barre de rythme habituelle est cachée dans ces 3 styles (chacun montre le rythme à sa façon).
  - Vérifié : axe-core (contraste et noms) sans défaut sur les 6 écrans à 375 et 1440 px pour l, m, n (le vert du Ticket a été foncé à `#176B3A`) ; Tab : contour visible partout ; rien ne dépasse à 320 px. Pas vu sur un vrai iPhone.

## Décisions et demandes en attente

- **Refusé par l'utilisateur :** les courbes mois par mois (idée 6), retirer le tri et les filtres, retirer les options avancées.
- **Plus tard :** un résumé en haut de l'onglet Mois (idée 3), l'import CSV de la banque (idée 12), le sort du Pareto.
- **Fait le 19/11/2026 :** plusieurs comptes bancaires + virements + CHF ; nouveau style ; ouverture à tous (comptes, foyers, invitations). La version « ami » n'a plus de raison d'être.
- **Reste à faire pour une ouverture publique :** mentions légales et politique de confidentialité (RGPD) — pas rédigées, à faire relire ; suppression automatique des comptes inactifs (non faite) ; surveiller les quotas Spark.
- **Pas testé sur un vrai iPhone** ni avec le vrai projet Firebase (tests faits avec l'émulateur).
- **Test intermittent** (28/11/2026) : dans `tests/web.test.js`, l'étape « bascule : supprimer un portefeuille d'essai » échoue parfois (≈ 1 passage sur 3-4) dans l'environnement cloud, sans cause trouvée ; les autres passages réussissent (41/41).
- **Peut-être un jour :** une version payante pour d'autres personnes. Il faudrait alors :
  - (fait) plusieurs comptes, données par foyer, règles propres à chaque foyer ;
  - **un autre hébergeur**, car GitHub Pages interdit les sites qui vendent un logiciel en ligne ;
  - **la formule payante Firebase (Blaze)** ;
  - **un système de paiement** ;
  - **les démarches légales** : RGPD, mentions légales et conditions de vente, statut de micro-entreprise.

  Conseil donné : d'abord faire tester gratuitement à 5 à 10 personnes.
