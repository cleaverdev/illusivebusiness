# Fiche App Store — Illusive (version 1.0)

Les textes à coller dans App Store Connect, champ par champ. Les limites de caractères d'Apple sont respectées.

## Informations sur l'app

| Champ | Valeur |
|---|---|
| Nom (30 max) | `Illusive – Cartes fidélité` |
| Sous-titre (30 max) | `Vos cartes de fidélité réunies` |
| Catégorie principale | Style de vie |
| Catégorie secondaire | Shopping |
| Droits sur le contenu | Ne contient pas de contenu de tiers |
| Prix | Gratuit (0 €), disponible dans tous les pays proposés |

Si le nom « Illusive – Cartes fidélité » est refusé car déjà pris, essayer « Illusive Fidélité ».

## Texte promotionnel (170 max)

```
Ajoutez la carte de fidélité de vos commerces préférés en scannant leur affiche, puis présentez-la au comptoir. Fini les cartes en carton oubliées.
```

## Description (4000 max)

```
Illusive réunit vos cartes de fidélité dans votre iPhone.

AJOUTER UNE CARTE
Dans un commerce équipé d'Illusive, scannez l'affiche « Votre carte de fidélité » avec l'app. La carte du commerce s'ajoute à votre portefeuille en quelques secondes. Vous pouvez aussi saisir le code affiché sous le QR code.

PRÉSENTER SA CARTE AU COMPTOIR
Touchez une carte pour afficher son QR code. Le commerçant le scanne et votre tampon ou vos points sont ajoutés. Le QR code change régulièrement et chaque passage est vérifié par le serveur du commerce : une capture d'écran ne permet pas de tricher.

SUIVRE SES AVANTAGES
Pour chaque carte : votre progression, la récompense à obtenir, les conditions du commerce et l'historique de vos passages.

VOS DONNÉES
Le commerce voit uniquement votre nom, votre e-mail et votre historique sur sa propre carte. Vous pouvez retirer une carte ou supprimer votre compte à tout moment depuis l'app.

Illusive est gratuit pour les clients.
```

## Mots-clés (100 max, sans espace après les virgules)

```
fidélité,carte,tampons,points,commerce,café,boulangerie,coiffeur,récompense,portefeuille,wallet,qr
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

## Informations pour la vérification (App Review)

- Connexion requise : oui. Identifiant et mot de passe : voir `review-demo.local.txt` à la racine du projet (compte « App iPhone (client) »).
- Coordonnées : votre prénom, nom, téléphone et e-mail.
- Notes :

```
Illusive est une app de cartes de fidélité pour les clients de commerces. Les commerçants gèrent leurs cartes sur un site web séparé ; l'app ne contient aucun achat ni abonnement.

Le compte de démonstration possède déjà une carte du commerce fictif « Café Démo (compte de test) » avec 3 tampons. Touchez la carte pour voir son QR code (régénéré automatiquement, vérifié par le serveur au comptoir) et l'historique.

Pour tester l'ajout d'une carte sans affiche : ouvrez la carte, touchez « Retirer cette carte » en bas, puis dans « Mes cartes » touchez l'icône QR en haut à droite (« Ajouter une carte »). Dans le champ « Ou saisissez le code inscrit sous le QR », entrez CODE_AFFICHE, touchez « Continuer » puis « Ajouter à mon portefeuille ». La carte revient avec ses 3 tampons.

La caméra sert uniquement à scanner l'affiche du commerce. La suppression du compte se trouve dans l'onglet Compte > « Supprimer mon compte ».
```

## Confidentialité de l'app (questionnaire)

Réponse générale : **Oui, nous collectons des données.** Aucun suivi (tracking), aucune publicité, aucune donnée partagée avec des courtiers.

| Donnée | Collectée | Liée à l'identité | Usage | Suivi |
|---|---|---|---|---|
| Coordonnées > Nom | Oui | Oui | Fonctionnalités de l'app | Non |
| Coordonnées > Adresse e-mail | Oui | Oui | Fonctionnalités de l'app | Non |
| Coordonnées > Numéro de téléphone | Oui (facultatif) | Oui | Fonctionnalités de l'app | Non |
| Identifiants > Identifiant utilisateur | Oui | Oui | Fonctionnalités de l'app | Non |
| Achats > Historique d'achats (passages et tampons) | Oui | Oui | Fonctionnalités de l'app | Non |

Non collectés : localisation, contacts, photos, données de santé ou financières, données d'utilisation ou de diagnostic. Les images de la caméra sont lues sur l'appareil et ne sont jamais envoyées.

## Classification par âge

Répondre « Aucun » / « Non » à toutes les questions : résultat 4+.

## Statut de professionnel (DSA, Union européenne)

« Professionnel » (Visionare, micro-entreprise). Apple affichera publiquement dans l'UE : adresse (93 chemin les Hauts de Combelles, 73610 Aiguebelette-le-Lac), e-mail (contact@visionare.fr) et un numéro de téléphone, qu'Apple vérifie par code.
