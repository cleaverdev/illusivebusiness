---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/home.module.css"]
---

# Accueil public (/)

Mode : Persuade. Public : commerçants d'abord (indépendants, restaurants, barbers, réseaux) ; les clients ont un accès clair mais secondaire.
Action : créer son établissement (formulaire d'inscription réel, intégré en bas de page) ; secondaire : espace client.
Preuve : uniquement le produit lui-même (carte Illusive, aperçu du pass, Scan Express, courbe) rendu avec les vrais composants ; toute donnée affichée est un exemple étiqueté. Formules et essai lus en direct dans l'admin ; prix à 0 = « Tarif sur demande ». Jamais de témoignage, logo client ou chiffre inventé.

## Direction contract

THESIS: La page est l'emblème déplié : les bandes rouges qui s'amincissent racontent la boucle de fidélité, étape par étape, jusqu'à la pointe où l'on s'inscrit. Elle refuse le héros « titre + sous-titre + bouton » au-dessus d'une rangée de cartes à icônes.

OWN-WORLD: Sérigraphie deux tons. Aplats `brand-red` pleins pleine largeur, crème en réserve, aucune troisième teinte. Bandes horizontales à bords francs, chacune entaillée au centre d'un V qui s'ouvre en descendant (décalé à droite sur téléphone pour laisser la place au titre de l'étape) (écho du sommet de l'emblème sans le redessiner). Bricolage Grotesque très large et serré en titre, filets 1px `rule` dans les zones crème, aucune ombre hors des objets produit.

STORY: Le commerçant comprend en un écran ce qu'est Illusive (ses cartes de fidélité dans le Wallet de ses clients), croit que ça marche parce qu'il voit la carte, le pass et la validation réels, puis crée son établissement sans quitter la page. Le client trouve son entrée « Mes cartes ».

FIRST VIEWPORT: Champ rouge plein. En haut : logotype crème, liens Fonctionnement / Formules / Je suis client / Connexion. À gauche, titre très grand en crème sur 3 lignes, une phrase, bouton crème « Démarrer l'essai gratuit » + lien « Je suis client ». À droite, la carte Illusive et le pass Wallet superposés, à l'échelle d'un téléphone, étiquetés exemple. En bas du viewport desktop, la première bande (la plus épaisse) entre avec son entaille. Sur téléphone, le héros garde la carte et le pass sous le texte : la première bande arrive au premier défilement, car retirer la preuve produit du premier écran coûterait plus que la bande.

FORM: Les bandes, structure 7 de ma liste classée (tirée en tête). seed:b11c300447fed47b. Interaction signature : l'entaille de chaque bande s'ouvre au défilement (animation pilotée par le scroll, statique en mouvement réduit).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
