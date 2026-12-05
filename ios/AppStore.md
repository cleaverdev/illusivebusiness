# Fiche App Store — Illusive (version 1.0, app commerçant)

Les textes à coller dans App Store Connect, champ par champ. Les limites de caractères d'Apple sont respectées.
Règle 3.1 : l'app ne mentionne ni prix, ni abonnement, ni lien vers le paiement sur le site. Ne rien ajouter de tel ici non plus.

## Informations sur l'app

| Champ | Valeur |
|---|---|
| Nom (30 max) | `Illusive – Cartes fidélité` |
| Sous-titre (30 max) | `La fidélité de vos clients` |
| Catégorie principale | Économie et entreprise |
| Catégorie secondaire | Productivité |
| Droits sur le contenu | Ne contient pas de contenu de tiers |
| Prix | Gratuit (0 €) |

## Texte promotionnel (170 max)

```
Scannez la carte de vos clients au comptoir, créez vos cartes de fidélité et suivez vos passages du jour, directement depuis votre iPhone.
```

## Description (4000 max)

```
Illusive est l'app des commerçants qui proposent une carte de fidélité à leurs clients. Vos clients gardent leur carte dans Apple Wallet ; vous gérez tout depuis votre iPhone.

AU COMPTOIR
Scannez le QR code de la carte du client : le tampon ou les points sont ajoutés en un geste, et la récompense s'affiche quand elle est atteinte. Chaque passage est vérifié par le serveur. Une erreur ? Vous pouvez annuler le dernier passage pendant 2 minutes.

VOS CARTES DE FIDÉLITÉ
Créez une carte à tampons ou à points, choisissez la récompense, les couleurs et le logo, et voyez l'aperçu en direct. Imprimez l'affiche avec son QR code pour que vos clients ajoutent la carte en quelques secondes.

RAPPEL DE PROXIMITÉ
Indiquez l'emplacement de votre commerce et un court message. Quand un client qui a votre carte passe tout près, son iPhone peut afficher votre carte et votre message sur l'écran verrouillé.

VOS CLIENTS ET VOS CHIFFRES
Retrouvez vos clients, leur progression et leur historique. Suivez les passages, les récompenses et l'activité de votre établissement. Un widget affiche les passages du jour sur votre écran d'accueil.

VOTRE ÉQUIPE
Invitez vos employés avec leur propre compte et choisissez ce que chacun peut faire. Chaque opération est signée du nom de la personne qui l'a faite.

Plusieurs établissements ? Passez de l'un à l'autre en un geste.
```

## Mots-clés (100 max, sans espace après les virgules)

```
fidélité,commerçant,tampons,points,caisse,scanner,client,café,boulangerie,coiffeur,wallet,récompense
```

## URL

| Champ | Valeur |
|---|---|
| URL d'assistance | `https://illusivebusiness.vercel.app/conditions` (affiche l'éditeur et contact@visionare.fr) |
| URL marketing (facultatif) | `https://illusivebusiness.vercel.app` |
| Politique de confidentialité | `https://illusivebusiness.vercel.app/confidentialite` |

## Copyright

```
2026 Visionare
```

## Captures d'écran

iPhone 6,9 pouces (1320 × 2868) : `ios/AppStoreScreenshots/merchant/` ; format accepté par App Store Connect (1206 × 2622) : `ios/AppStoreScreenshots/merchant/6.3/`. Les anciennes captures (app client) ne servent plus.

## Informations pour la vérification (App Review)

- Connexion requise : oui. Identifiant et mot de passe : voir `review-demo.local.txt` à la racine du projet, compte « Espace commerce » (review-commerce@example.com).
- Coordonnées : votre prénom, nom, téléphone et e-mail.
- Notes (remplacer CODE_CLIENT par le code manuel affiché pour la carte du compte client de démonstration, voir ci-dessous) :

```
Illusive est l'app des commerçants : elle sert à scanner la carte de fidélité des clients au comptoir, à créer les cartes, à suivre les clients, l'équipe et les statistiques. Elle ne contient aucun achat, aucun abonnement et aucun lien vers un paiement.

Le compte de démonstration gère le commerce fictif « Café Démo (compte de test) », qui a déjà une carte publiée et un client.

Pour tester un passage sans client sur place : onglet Scanner > « Saisir le code à la main », entrez CODE_CLIENT, puis validez le tampon. Le bouton « Annuler ce passage » reste disponible 2 minutes.

Autres écrans : Cartes (créer ou modifier une carte, affiche à imprimer), Clients, Réglages > Établissement > Rappel de proximité, Réglages > Équipe.

La caméra sert uniquement à scanner la carte du client. La suppression du compte se trouve dans Réglages > « Supprimer mon compte ».
```

Pour obtenir CODE_CLIENT : se connecter sur https://illusivebusiness.vercel.app/client avec le compte « client » de `review-demo.local.txt`, ouvrir la carte du Café Démo et recopier le « Code manuel ». Ce code change régulièrement : le plus simple est d'indiquer plutôt aux vérificateurs ce compte client et cette page, ce que fait la variante ci-dessous.

Variante des notes (sans code figé) :

```
Pour obtenir une carte client à scanner : sur un autre appareil ou un ordinateur, connectez-vous sur https://illusivebusiness.vercel.app/client avec le compte client indiqué ci-dessous, ouvrez la carte « Café Démo » : son QR code peut être scanné par l'app (onglet Scanner), ou son « Code manuel » saisi via « Saisir le code à la main ».
Compte client : review-client@example.com / (mot de passe du compte client)
```

## Confidentialité de l'app (questionnaire)

Réponse générale : **Oui, nous collectons des données.** Aucun suivi (tracking), aucune publicité, aucune donnée partagée avec des courtiers.

| Donnée | Collectée | Liée à l'identité | Usage | Suivi |
|---|---|---|---|---|
| Coordonnées > Nom | Oui | Oui | Fonctionnalités de l'app | Non |
| Coordonnées > Adresse e-mail | Oui | Oui | Fonctionnalités de l'app | Non |
| Contenu de l'utilisateur > Photos (logo de la carte, facultatif) | Oui | Oui | Fonctionnalités de l'app | Non |
| Identifiants > Identifiant utilisateur | Oui | Oui | Fonctionnalités de l'app | Non |
| Achats > Historique d'achats (passages et tampons validés) | Oui | Oui | Fonctionnalités de l'app | Non |

Non collectés : localisation de l'appareil (l'emplacement du commerce est choisi sur la carte), contacts, santé, données financières, données d'utilisation ou de diagnostic. Les images de la caméra sont lues sur l'appareil et ne sont jamais envoyées.

## Classification par âge

Répondre « Aucun » / « Non » à toutes les questions : résultat 4+.

## Statut de professionnel (DSA, Union européenne)

« Professionnel » (Visionare, micro-entreprise). Apple affichera publiquement dans l'UE : adresse (93 chemin les Hauts de Combelles, 73610 Aiguebelette-le-Lac), e-mail (contact@visionare.fr) et un numéro de téléphone, qu'Apple vérifie par code.
