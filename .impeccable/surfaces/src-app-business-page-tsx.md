---
version: 1
slug: "src-app-business-page-tsx"
primary_target: "src/app/business/page.tsx"
related_targets: []
---

# Dashboard Illusive Business

Scope: tableau de bord d'accueil d'Illusive Business (route /business). Visitor mode: Operate.
Audience: propriétaire et employés d'un commerce, au comptoir (tablette, téléphone) autant qu'au bureau (desktop). Employés: même vue, sections filtrées par permissions.
Job: lire d'abord les statistiques de fidélité de la période, garder Scan Express à portée permanente, repérer les récompenses prêtes et les derniers passages.
Constraints: DA imposée par l'utilisateur (logo et logotype SVG fournis, crème #F5EFDC et rouge #CE2C37); aucune gamification; aucune donnée inventée présentée comme réelle.
Open: auth réelle et sélection d'établissement à brancher; police de marque éventuelle (Bricolage Grotesque retenue par défaut).

## Direction contract

THESIS: Le dashboard d'un commerce imprimé en sérigraphie deux tons : il refuse la grille SaaS blanc-indigo à tuiles KPI et prend la voix de la marque Illusive, rouge plein sur crème, sans jamais cesser d'être un outil.

OWN-WORLD: Crème #F5EFDC en fond, panneaux crème clair #FBF8EF filetés de brun-rouge pâle, rail rouge plein #CE2C37 comme le bloc de l'emblème, encre brun-rouge très sombre #2A1416. Bricolage Grotesque seule famille, chiffres tabulaires. Vert et ambre réservés aux statuts. Coins modestes, filets fins, ombres douces décalées.

STORY: Le commerçant comprend en un regard si sa fidélité progresse (quatre indicateurs avec évolution), voit qui a une récompense prête, ce qui s'est passé aujourd'hui, et lance Scan Express à tout moment.

FIRST VIEWPORT: Desktop: rail rouge 248px à gauche (emblème + logotype, établissement, navigation); barre supérieure avec titre, sélecteur de période et Scan Express crème-sur-rouge à droite; bande de quatre indicateurs séparés par filets; courbe des visites (trait d'encre épais, points carrés, à la demande du client) sur la largeur principale avec à droite « Récompenses prêtes »; derniers passages dessous. Mobile: barre d'onglets en bas, Scan Express en bouton flottant. Signature: la progression vers la récompense en bandes rouges empilées s'amincissant, comme les bandes de l'emblème (jauges uniquement).

FORM: Monde imposé par la marque de l'utilisateur, composition Operate standard (rail + barre + zones). seed:dfb915bee7ba24ee — le monde est épinglé par l'utilisateur : « Suis la Direction artistique de la typo et logo que je t'ai envoyé utilise ces direction artistique la »

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
