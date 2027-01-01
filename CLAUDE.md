# Budget — à lire au début de chaque session

## Le projet
- Appli de **budget du mois** pour un couple, une personne seule ou un autre foyer (**jamais une entreprise**) : revenus, prélèvements, dépenses, épargne, et ce qu'il reste à dépenser chaque jour. Elle a remplacé un fichier Excel.
- Faite au départ pour un couple ; **ouverte à tous** : chacun crée son compte et son budget (« portefeuille »), partageable par invitation.
- Pour **tous les téléphones, iPhone et Android** (ajoutée à l'écran d'accueil), aussi sur tablette et ordinateur. Toute l'interface est en français. 10 styles au choix dans Réglages → Apparence ; style de départ d'un nouveau téléphone : Réservoir.
- En ligne : appli https://outilsmalins.github.io/Budget/ — version d'essai https://outilsmalins.github.io/Budget/essai/
- Détails techniques et historique de toutes les décisions : `docs/historique.md` (archive ; en cas de contradiction, ce fichier-ci fait foi).

## Technique
- **Un seul fichier source** : `src/budget-clair.html` (HTML + CSS + JavaScript, sans framework ni compilation, style « ES5 » : `var`, `function`). `render()` redessine tout `#app`, `wireEvents()` rebranche les boutons.
- `build/build_firebase.py` fabrique à partir de la source :
  - `index.html` = l'appli (commande `python3 build/build_firebase.py`) ;
  - `essai/index.html` = la version d'essai (`python3 build/build_firebase.py --essai`), qui n'ouvre jamais les données d'origine.
  Le script remplace des morceaux de texte précis ; s'il s'arrête, mettre à jour la chaîne dans le script. Il écrit aussi `manifest.json`.
- **Firebase** (projet `budget-familial-713e2`, formule gratuite) : connexion e-mail + mot de passe, données dans Firestore.
  - `config/main` : réglages et lignes du mois (`revenus`, `lignes` = catégories, `epargnes`, `comptes`, `report`, `prochain[AAAA-MM]` = montants préparés `{lignes, revenus, groupes}` avec `groupes[id]` = montant ou `'somme'`…) ; une catégorie peut avoir un `groupe` facultatif (texte = nom de sa catégorie principale) ; `groupes` = liste facultative des catégories principales `{id, nom, budget, dispensable}` (`budget` null = somme des sous-catégories) ; un livret de `epargnes` peut avoir `objectif` (montant) et `objectifDate` (`AAAA-MM`, facultatif, ajouté le 30/12/2026), et `interets` = liste facultative `[{id, date, montant, mois}]` (ajoutée le 31/12/2026 ; seuls ceux du mois en cours s'ajoutent au solde, les autres sont déjà dans `debut`) ;
  - `depenses`, `versements`, `transferts` : opérations du mois ; un remboursement (montant négatif) peut avoir `rembDe` = `{id, mois}` = la dépense remboursée (facultatif, ajouté le 31/12/2026 ; `null` = lien retiré) ; `mois/{AAAA-MM}` : mois clôturés ;
  - données d'origine du couple à la racine ; autres budgets dans `foyers/{id}/…` ; `users/{uid}`, `invitations/{email}`.
  - Règles de sécurité : copie dans `firestore.rules` (adresses factices ; les vraies se collent dans la console Firebase, jamais dans le dépôt).
  - ⚠️ `update()` fusionne les objets mais **remplace les tableaux** ; pour vider une valeur dans un objet, écrire `null`.
- **Mise en ligne** : GitHub Pages publie la branche principale (`main`) automatiquement. Les téléphones se mettent à jour par le bandeau « Mettre à jour ».
- **Tests** (Playwright déjà installé) :
  ```bash
  node tests/smoke.js        # 6 écrans, erreurs, boucle de rendu
  node tests/comptes.js && node tests/auto.js && node tests/cloture.js && node tests/finmois.js
  node tests/phase2.js && node tests/phase3.js && node tests/phase2b.js && node tests/apparences.js && node tests/groupes.js && node tests/principales.js && node tests/rangement.js && node tests/doublons.js && node tests/prevision.js && node tests/sauvegarde.js && node tests/debutant.js && node tests/categories.js && node tests/details.js && node tests/interets.js && node tests/interets-cloture.js
  cd tests && npm install && npm run test:rules && npm run test:web   # émulateur Firebase
  ```
- Pièges : un champ de moins de 16 px fait zoomer l'iPhone ; tout bouton doit offrir au moins 44 px au doigt (zone invisible `::before` pour les petits) ; pas de bouton dans un titre repliable (`<summary>`) ; vérifier « 0 rendu en 1,5 s sans rien toucher » (`smoke.js`) ; pas d'accès réseau ici aux taux de change ni à la bibliothèque PDF.

## Qui je suis et comment me parler
- Je suis débutant en code : explique simplement, sans jargon, et dis-moi ce que tu fais et pourquoi.
- Réponds toujours en français.
- Sois honnête : si une idée est mauvaise ou risquée, dis-le. Si tu ne sais pas, ne l'invente pas.
- Donne les deux adresses (appli, essai) seulement quand c'est utile : après une publication ou quand il y a quelque chose à tester.

## Règles à toujours respecter
- Ne publie jamais sur la branche principale sans mon accord : travaille sur une branche à part, puis montre-moi un résumé et comment tester. **Exception : la version d'essai (`essai/`) peut être publiée sans mon accord.**
- Ne modifie jamais la structure des données Firebase et ne supprime aucune donnée sans m'expliquer et me demander d'abord.
- Ne supprime aucune fonction existante sans mon accord.
- Respecte le style existant (couleurs, polices, composants) sauf si je demande une refonte.
- Vérifie le rendu sur téléphone (375 px) et sur ordinateur (1440 px) avant de dire que c'est fini.
- Pour une grosse demande, propose d'abord un plan et attends ma validation.
- Ne mets jamais de mot de passe, clé ou donnée personnelle dans le code.
- Ne publie pas si un test échoue : dis-le-moi.

## Règles propres à cette appli
- **Priorités : 1) ne jamais perdre de données, 2) des chiffres justes.** Toute évolution doit continuer à lire les anciennes données.
- **Ne toucher qu'à l'appli Budget** (dépôt `OutilsMalins/Budget`). Ne jamais modifier ni relier aucune autre appli trouvée (dont `OutilsMalins/factures`).
- **Le dépôt est public** : aucun montant réel, aucune adresse e-mail réelle. **Seule exception, voulue par l'utilisateur** : son nom et son e-mail d'éditeur dans les informations légales (`legalHtml`). Pas d'adresse postale ni de téléphone (refusés).
- **Informations légales** : âge minimum 15 ans ; données Firestore en Europe (eur3) ; comptes supprimés après 2 ans sans connexion (promis dans le texte). Textes à faire relire par un juriste ; tout changement de fonctionnement touchant aux données doit être reporté dans ces textes.
- **Ne rien inventer** : chiffres, classements et suggestions viennent des vraies saisies ; pas de conseil présenté comme une certitude. Seuls des chiffres publics officiels sont permis (ex. plafond du Livret A), marqués « à revérifier ».
- **Aides Épargne et Investissement** : informations générales seulement, jamais de conseil personnalisé (réservé aux conseillers agréés), jamais de taux chiffré, avec l'avertissement.
- **Mise à jour des téléphones** : toujours le bandeau, chaque personne appuie elle-même ; jamais de rechargement automatique (le bouton « Réessayer » d'un chargement trop long est touché par la personne).
- **iPhone et Android** : l'appli vise tous les téléphones ; ne rien faire qui ne marche que sur l'un des deux.
- **Ne pas retirer le tri et les filtres** des catégories (onglet Détails).
- **Dépenses** : la sous-catégorie dit ce qu'est la dépense ; le texte tapé s'appelle « Détails » et reste facultatif (choix de l'utilisateur, 31/12/2026).
- **Catégories : un seul endroit** pour les gérer, la page « Mes catégories » (choix de l'utilisateur, 31/12/2026) ; ne pas éparpiller de nouveaux boutons d'ajout ailleurs.
- **Catégories principales** : quand l'une a un prévu, ses sous-catégories courantes forment une enveloppe (prévu − prélèvements qu'elle contient) et leur prévu devient indicatif ; tous les calculs passent par `lignesEff()` (lignes calculées jamais enregistrées). Besoin / envie se règle par catégorie principale ; le choix par dépense est dans les fonctions avancées.
- **Épargne** : objectifs et montants par mois = simples calculs sur les vraies saisies (jamais de taux, jamais de conseil) ; « Mettre de côté » ouvre toujours le virement rempli, que la personne valide elle-même.
- **Propositions de rangement** : une liste de mots intégrée (`RANG_DICO`), calculée sur l'appareil ; jamais d'IA en ligne ni d'envoi de données ; rien ne change sans « Appliquer » ; dire honnêtement qu'un nom absent de la liste n'est pas reconnu. La santé est rangée dans « Vie courante » (choix de l'utilisateur). Une catégorie principale ne porte jamais le nom d'une de ses sous-catégories.
- Limites à dire honnêtement : pas de lien avec la banque ; pas de test possible sur un vrai iPhone ; je ne vois pas les écrans Firebase ou GitHub de l'utilisateur.

## Où on en est
- **Fait** : comptes multiples et devises (CHF…), virements, portefeuilles partagés, onglets Mois · Détails · ＋ Ajouter · Épargne · Bilan, clôture et réouverture d'un mois, analyses, PDF, tutoriel court, « Mes montants prévus », style Cahier par défaut.
- **29/12/2026** : 10 apparences (Cahier, Calendrier, Réservoir, Ticket, Bleu-violet, Nuit, Corail, Émeraude, Graphite et or, Rose poudré) , publiées sur l'appli et l'essai. **Réservoir = style de départ** d'un nouveau téléphone (choisi comme le plus simple pour débuter) ; un téléphone déjà utilisé garde son style (`themeActuel`).
- **29/12/2026** : informations légales (mentions légales, confidentialité, conditions d'utilisation) dans une fenêtre lisible sans compte : liens sur l'écran de connexion, carte dans Réglages, phrase « 15 ans ou plus… vous acceptez » à l'inscription. Publiées sur l'appli et l'essai.
- **29-30/12/2026** : catégories principales et sous-catégories (facultatif) : champ « Catégorie principale » dans « ⋯ » d'une catégorie ; tri « Par catégorie principale » avec total, repli, prévu pour toute la catégorie, besoin/envie pour toutes ; une ligne par catégorie principale sur l'écran Mois et dans « Mes montants prévus » ; aussi dans ＋ Ajouter, Bilan, PDF, analyses, clôture et réouverture. Bouton besoin/envie de chaque dépense rangé dans les fonctions avancées.
- **30/12/2026** : propositions de rangement : carte « Ranger mes catégories » sur l'écran Mois après le premier mois clôturé (Appliquer / Pas maintenant / Ne plus proposer), bouton « Proposer un rangement » dans Détails, question « Ranger X dans Y ? » sous une nouvelle catégorie, nouvelles sous-catégories tirées d'une dépense qui revient 3 fois dans Divers/Autre. **Tout cela publié sur l'appli et l'essai le 30/12/2026** (accord de l'utilisateur).
- **30/12/2026, publié sur l'appli et l'essai** : bouton « 🗑 Supprimer la catégorie » dans la fiche ; blocage d'une catégorie principale du même nom qu'une sous-catégorie ; date de ＋ Ajouter corrigée pour Safari (non vérifié sur un vrai iPhone) ; « Préparer le mois prochain » par catégorie principale, par sous-catégorie, ou les deux.
- **30/12/2026, corrections du check-up (publiées)** : enregistrement immédiat quand on quitte l'appli + brouillon de ＋ Ajouter gardé 12 h ; « Supprimer mon compte » efface tous les budgets dont on est seul membre (refusé si on a créé un budget qui a d'autres membres) ; zones à toucher de 44 px, aide (i) sortie des titres repliables, Corail plus foncé ; textes plus simples, ＋ Ajouter rangé (dépense d'abord), aides Épargne repliées, « Réessayer » si le chargement traîne, comment installer sur iPhone et Android (Réglages), phrase « hors connexion » des informations légales corrigée.
- **30/12/2026, pour les débutants (publié sur l'appli et l'essai)** : « Je ne sais pas encore » (on note ses dépenses un mois ; « Préparer le mois prochain » propose « Prévoir comme dépensé ») ; pas de « 0,00 € » avant le solde ; carte « Vos premiers pas » (dépense, salaire, objectif, écran d'accueil) ; écrans vides avec un bouton ; « Annuler » 8 s après la suppression d'une dépense ; bouton « ? » = « Comment faire… ? » + les mots de l'appli ; une astuce à la 1ʳᵉ visite de chaque onglet ; objectif d'épargne avec une date (montant par mois = ce qui manque ÷ mois restants) sur Épargne et Mois ; au salaire coché, « Mettre X € de côté ? » (ouvre le virement rempli, la personne valide) ; à la clôture, proposition de mettre de côté ce qui reste ; « Vos abonnements sur un an » (prévu × 12, reconnus par `RANG_DICO`) dans Bilan ; nouvelle analyse signalée sur Mois. Pas de rappel ni de notification (pas de serveur).
- **31/12/2026, page « Mes catégories » (publiée sur l'appli et l'essai)** : **le seul endroit** pour ajouter, renommer, déplacer et supprimer catégories principales et sous-catégories (bouton « 🗂️ Mes catégories » tout en haut de Détails ; aussi « Gérer mes catégories » sur Mois et la question dans « ? »). Supprimer une catégorie principale garde ses sous-catégories (« Sans catégorie principale ») ; supprimer une catégorie avec des dépenses demande où les déplacer ; une nouvelle catégorie principale se crée avec sa première sous-catégorie. Retirés de Détails → Catégories (ajouts du 30/12) : bouton du haut, « Ajouter ici », phrase d'aide ; restent le bouton du bas, « ⋯ » → « Ranger dans » et 🗑. Même donnée qu'avant. Aussi : brouillon de ＋ Ajouter gardé si le budget n'est pas encore chargé ; `tests/sauvegarde.js` ouvre la page en http local (avec file:// il échouait au hasard).
- **31/12/2026, « Détails » au lieu du nom de la dépense (publié sur l'appli et l'essai)** : dans ＋ Ajouter, catégorie d'abord, puis montant, puis « Détails (facultatif) » (même champ `label`) ; listes, recherche, Bilan, analyses : la catégorie en gros, les détails dessous (ancien nom identique à la catégorie pas répété) ; doublons repérés même sans détails (même catégorie + montant) ; favori sans détails = nom de la catégorie. Remboursement : « De quelle dépense ? » (dépenses du mois + des 2 derniers mois clôturés) choisit la catégorie et **enregistre le lien** `rembDe` (accord de l'utilisateur) ; la liste dit « Remboursement de la dépense du JJ/MM (détails) » ; une dépense du mois affiche « remboursé X € » et, ouverte, « Reste à votre charge » ; le lien se change ou se retire dans le remboursement ouvert. Les remboursements d'un mois suivant ne s'additionnent pas sur une dépense déjà clôturée (mois figé). Champs de ＋ Ajouter à 16 px aussi sur tablette.
- **31/12/2026, intérêts d'un livret (accord de l'utilisateur pour le nouveau champ)** : onglet Épargne, livret ouvert : « 💰 Intérêts reçus ce mois » (date et montant modifiables, 🗑 avec Annuler) et bouton « 💰 Ajouter des intérêts » ; livret fermé : « dont X € d'intérêts » ; en décembre et janvier, carte « Intérêts de fin d'année » (un bouton par livret sans intérêts, « Pas maintenant ») ; aussi ＋ Ajouter → Épargne → « Depuis » = « 💰 Intérêts de la banque » (avec Annuler). Le solde du livret monte, aucun compte ne baisse, pas compté dans « Versé ce mois ». Une correction du solde à la main peut être rangée en intérêts (« C'étaient des intérêts ? »), solde inchangé. **Intérêts sur un compte** (compte principal, Trade Republic…, 01/01/2027) : ＋ Ajouter → Épargne → « Intérêts de la banque » → « Sur un compte », ou bouton 🏦 du compte dans la carte de fin d'année = un revenu ponctuel « Intérêts » sur ce compte (structure existante des revenus, avec Annuler ; se modifie dans Détails → Revenus reçus). Refusé sur un investissement. Réouverture d'un mois : les intérêts du mois en cours sont gardés. Un téléphone pas encore mis à jour ne voit pas les intérêts (solde plus bas jusqu'à la mise à jour).
- **À faire par l'utilisateur (je ne peux pas le voir)** : vérifier que les règles collées dans la console Firebase sont celles de `firestore.rules` ; limiter la clé Firebase au site outilsmalins.github.io (console Google Cloud) ; une alerte de budget/quota. Les règles ne peuvent pas empêcher quelqu'un d'épuiser le quota gratuit (piste : App Check).
- **Décidé (30/12/2026)** : le prénom resté dans d'anciennes versions publiques du dépôt (nov.-déc. 2026) est laissé tel quel ; ne pas réécrire l'historique.
- **Ensuite (priorités)** : suppression automatique des comptes inactifs depuis 2 ans, **reportée par l'utilisateur mais à faire avant novembre 2028** (le texte la promet). Formule gratuite = pas de serveur : idée proposée, un robot GitHub Actions mensuel avec une clé de service dans les secrets GitHub.
- **Plus tard** : import du relevé de la banque (CSV) ; surveiller les quotas Firebase gratuits ; peut-être des courbes mois par mois (refusées avant, à reconsidérer).
- Pas testé sur un vrai iPhone, un vrai Android ni sur le vrai projet Firebase (tests avec l'émulateur). Un test de `web.test.js` échoue parfois (« supprimer un portefeuille d'essai »), cause non trouvée (passé 3 fois de suite le 30/12/2026).

## Tenir ce fichier à jour (règle permanente)
À la fin de chaque tâche terminée, sans que je te le demande :
- Mets à jour la partie « Où on en est » : ce qui vient d'être fait, ce qui reste à faire.
- Si j'ai pris une décision durable (une règle, un choix technique, quelque chose à ne plus toucher), ajoute-la dans « Règles propres à cette appli ».
- Si la technique a changé (nouveau fichier important, nouvelle structure Firebase, nouvelle commande), mets à jour « Technique ».
- Garde le fichier court : remplace ce qui est dépassé au lieu d'empiler, et supprime ce qui n'est plus vrai.
- Dis-moi en une ligne ce que tu as changé dans CLAUDE.md.
- N'y mets jamais de mot de passe, de clé ni de donnée personnelle.
