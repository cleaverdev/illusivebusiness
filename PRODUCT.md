# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

> Hypothèse retenue : les deux espaces (Business et Client) sont des applications web, l'espace Client étant pensé d'abord pour le smartphone. La vision évoque un client qui « télécharge ou ouvre » Illusive : une app native iOS/Android pour l'espace Client reste **une décision ouverte**.

## Stack

**Next.js (TypeScript) + PostgreSQL + Stripe Billing.** Next.js a été confirmé par l'utilisateur, en réponse à la proposition qui incluait aussi PostgreSQL et Stripe. Le backend vit côté serveur (route handlers / server actions) : aucune clé ni certificat n'est exposé au client. L'hébergement reste à décider.

Contraintes qui ont guidé ce choix :
- un backend serveur est obligatoire (signature des pass Apple Wallet, web service PassKit, push APNs, validation des transactions côté serveur, multi-tenant) ;
- facturation par abonnement avec formules et essai gratuit configurables ;
- deux frontends (Business, Client) sur la même infrastructure, avec une stricte séparation des droits et des données ;
- une administration Illusive (formules, prix, limites, essai).

## Users

Illusive sert deux publics, avec deux expériences distinctes.

1. **Commerçants** (espace **Illusive Business**). Commerces indépendants, restaurants, boutiques, barbers, boulangeries, et jusqu'aux entreprises multi-employés, multi-établissements, franchises et réseaux. Leur besoin : remplacer leurs cartes de fidélité papier ou plastique, faire revenir les clients et comprendre leur clientèle, sans compétences graphiques ni techniques.
   - **Employés en caisse** : sous-rôle du commerçant, avec des permissions contrôlées. Ils doivent valider une visite en quelques secondes, souvent pendant que le client attend (Scan Express).
2. **Consommateurs** (espace **Illusive Client**). Des particuliers qui fréquentent plusieurs commerces et veulent regrouper toutes leurs cartes dans un seul compte gratuit, suivre leur progression, présenter un QR code au passage en caisse et ajouter leurs cartes à Apple Wallet.

Un troisième rôle interne existe : **l'administration Illusive**, qui configure les formules d'abonnement, les prix, les limites et l'essai gratuit.

## Product Purpose

Illusive est une plateforme SaaS de fidélisation dématérialisée. Elle remplace entièrement le système traditionnel de cartes de fidélité d'un commerce par une solution numérique professionnelle, utilisable au quotidien avec de vrais clients, de vrais scans, de vraies transactions et des pass réellement ajoutables dans Apple Wallet.

Ce n'est ni un site vitrine, ni une démonstration, ni un simple portefeuille de cartes : c'est un outil de gestion de la fidélisation commerciale.

Le succès se mesure ainsi :
- un commerçant crée et publie sa première carte sans connaissances techniques ;
- un client rejoint un programme en quelques secondes ;
- une visite est validée en caisse en quelques secondes ;
- base de données, carte Illusive, portefeuille universel et pass Apple Wallet restent toujours synchronisés.

## Positioning

Ce qui distingue Illusive des solutions voisines, c'est la boucle complète, fonctionnelle de bout en bout :
- **un éditeur de cartes visuel** dont la personnalisation se répercute automatiquement dans un **vrai pass Apple Wallet** (PassKit, signé, mis à jour par push) ;
- **un portefeuille universel** : un seul compte client pour 2, 10 ou 50 cartes de commerces différents, chacune indépendante ;
- **Scan Express** : la validation d'une visite en caisse en quelques secondes, sécurisée côté serveur.

Le positionnement est moderne, premium, simple et professionnel. Il est **volontairement sans gamification** : la fidélisation est au centre, sans mécanique de jeu artificielle.

## Operating Context

**Parcours de référence (barber shop) :**
1. Le commerçant crée son compte et son établissement, puis conçoit sa carte : logo, fond noir, couleur violette, 10 tampons, une coupe offerte au dixième passage.
2. Il génère un QR code d'inscription et l'affiche dans le commerce.
3. Le client scanne ce QR code, rejoint le programme et retrouve la carte dans son portefeuille universel, puis appuie sur « Ajouter à Apple Wallet ».
4. À chaque visite, il présente son QR code personnel depuis Illusive ou Apple Wallet.
5. Le commerçant ouvre Scan Express, scanne le code, voit la carte et valide un tampon. Le serveur valide l'opération.
6. Le système met à jour la base de données, la carte Illusive, le portefeuille et le pass Wallet en arrière-plan.
7. Au dixième tampon, la récompense est signalée comme débloquée et le commerçant valide son utilisation.

**Environnement de caisse :** smartphone ou tablette du commerçant, caméra, éclairage variable (flash), client présent devant le comptoir. Une saisie manuelle est prévue en secours. Retour visuel et sonore configurable.

## Capabilities and Constraints

### 1. Apple Wallet natif (prioritaire)
- Vraie intégration PassKit : génération des `.pkpass`, signature cryptographique, gestion des certificats Apple, Pass Type Identifier, numéros de série, web service Apple Wallet, enregistrement des appareils, push tokens, mise à jour des pass, gestion des certificats expirés, révocation des cartes.
- Contenu du pass : logo du commerce, nom du commerce, nom du programme, identifiant du membre, QR code personnel, points ou tampons, progression, récompense disponible, informations du programme.
- Le design du pass reprend automatiquement la personnalisation de l'éditeur, dans les limites du format Apple Wallet.
- Bouton officiel et reconnaissable « Ajouter à Apple Wallet » (respect des règles d'usage Apple).
- Actualisation automatique du pass après chaque tampon ou crédit de points.
- **Jamais** de clé privée ni de certificat exposé dans le frontend.
- Architecture prête pour la localisation et les notifications pertinentes (plus tard).

### 2. Scan Express (expérience caisse)
- Accessible en permanence depuis le dashboard via un bouton bien visible « Scan Express ».
- Caméra plein écran dès l'autorisation, cadre de scan animé, flash si disponible, saisie manuelle en secours, retour visuel et sonore configurable, résultat instantané, bouton « nouvelle lecture ».
- Après un scan : photo ou avatar, prénom et nom, carte concernée, solde, tampons, progression, récompenses disponibles.
- Actions : ajouter un tampon, créditer ou débiter des points, valider une récompense, consulter les dernières opérations.
- Sécurité : vérification serveur obligatoire, protection contre les doubles scans, idempotence, journalisation, permissions par employé, protection contre la réutilisation des jetons, limitation des tentatives abusives. **Le QR code seul ne permet jamais de modifier un solde.**

### 3. Éditeur de cartes (fonctionnalité majeure)
- Identité : nom de la carte, nom du commerce, logo, couverture, description, texte personnalisé.
- Couleurs : principale, secondaire, texte, accents, dégradés, sélecteur HEX, palettes prédéfinies.
- Design : modèles de cartes, image de fond, coins et styles, typographies compatibles, style des tampons et des indicateurs de progression, icônes.
- Contenu : programme à points ou à tampons, nombre de tampons, récompense, conditions, durée de validité, informations complémentaires.
- Prévisualisation en temps réel, avec **en même temps** l'aperçu Illusive et l'aperçu Apple Wallet.
- Cycle de vie : brouillon, publication, modification, duplication, archivage.
- Les cartes déjà distribuées sont gérées proprement lors d'un changement de design ou de règles. **L'historique client n'est jamais écrasé.**
- Les formats et ressources respectent les contraintes Apple Wallet.

### 4. Portefeuille universel (Illusive Client)
- Ajouter une carte, rejoindre un programme, consulter, rechercher, mettre en favoris, trier, voir les récompenses et l'historique, afficher le QR code personnel, ajouter chaque carte à Apple Wallet.
- Recherche et découverte des commerces partenaires.
- Chaque carte est indépendante et liée à son commerce, avec ses propres points, tampons, règles et récompenses. Ne jamais mélanger les cartes de commerces différents.

### 5. Illusive Business (au-delà des points 1 à 3)
- Inscription, création de l'établissement, QR code d'inscription au programme.
- Gestion des clients, historique des opérations, statistiques de fidélisation.
- Gestion des employés et de leurs permissions.
- Multi-établissements pour les formules supérieures.

### 6. Modèle économique
- Gratuit pour les consommateurs ; abonnement pour les commerçants.
- Formules : **Starter**, **Pro**, **Business**, **Enterprise**. Prix, limites et fonctionnalités configurables depuis l'administration Illusive.
- Essai gratuit à durée configurable.

### Exclusions explicites
- **Aucune gamification** : pas de badges, classements, défis, séries de visites, niveaux ludiques, missions ni récompenses aléatoires.
- **Aucune simulation** : ne jamais remplacer une fonctionnalité par une maquette ou une fausse donnée.

### Décisions ouvertes
- L'hébergement et le déploiement.
- Une app native pour Illusive Client, ou web seulement.
- Google Wallet ou d'autres wallets (non demandés à ce stade).
- Les prix, limites et durée d'essai réels (configurables, valeurs non fixées).

## Brand Commitments

- **Nom :** Illusive. Les deux espaces s'appellent **Illusive Business** et **Illusive Client**.
- **Fonctionnalités nommées :** « Scan Express », « Ajouter à Apple Wallet ».
- **Personnalité :** moderne, premium, simple, professionnelle, minimaliste, élégante, efficace.
- **Langue :** français.
- **Direction artistique imposée par l'utilisateur (contraignante)** : suivre la typographie et le logo fournis.
  - **Logo (emblème)** : `CleanShot_2026-12-03_at_22.15.422x_1_Vectorized.svg`. Un bloc carré rouge en sérigraphie deux tons : des bandes horizontales s'amincissent autour d'un sommet en pointe, au-dessus d'une main tendue.
  - **Logotype** : `Frame_1.svg`. « illusive » en minuscules, lettres épaisses découpées à la main, irrégulières, sur une ligne de base qui ondule et séparées par un fin liseré crème.
  - **Couleurs de marque** : crème `#F5EFDC` et rouge `#CE2C37`. Ce sont les deux seules teintes des fichiers fournis.
  - Les fichiers SVG fournis font foi ; ne jamais redessiner le logo ni le logotype.

## Evidence on Hand

Aucune pour l'instant : pas de logo, pas d'assets, pas de clients, pas de témoignages, pas de chiffres, pas de commerces partenaires réels, pas de prix fixés. Le barber shop est un **scénario d'exemple**, pas un client. Ne jamais inventer de témoignages, de logos clients, de statistiques ou de prix présentés comme réels.

## Product Principles

1. **Réel, jamais simulé.** Chaque fonctionnalité livrée marche de bout en bout, avec de vraies données et de vrais pass.
2. **Une seule vérité, partout synchronisée.** Le serveur fait foi : la base, la carte Illusive, le portefeuille et le pass Wallet reflètent toujours le même état.
3. **Quelques secondes, pas quelques minutes.** Rejoindre un programme, valider une visite et publier une carte doivent être immédiats et sans compétences techniques.
4. **La fidélité sans artifice.** On récompense la visite, pas le jeu. Sobre, élégant et professionnel.
5. **La sécurité est invisible mais non négociable.** Les validations côté serveur, l'idempotence, les permissions et la protection des clés ne sont jamais sacrifiées à la vitesse.

## Accessibility & Inclusion

Aucun standard n'a été imposé explicitement. Contraintes déduites de l'usage : Scan Express doit rester lisible et utilisable en caisse (éclairage variable, une main, client présent), avec un retour qui ne repose pas uniquement sur le son (configurable) ni uniquement sur la couleur.
