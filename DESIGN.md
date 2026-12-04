---
name: Illusive
description: Le tableau de bord fidélité d'un commerce, imprimé en sérigraphie deux tons, rouge plein sur crème.
colors:
  brand-red: "#ce2c37"
  brand-cream: "#f5efdc"
  red-deep: "#a81f2a"
  red-press: "#8e1822"
  red-tint: "#f3d9d2"
  red-wash: "#f8e7df"
  panel: "#fbf8ef"
  panel-sunk: "#efe7cf"
  rule: "#e2d6bd"
  rule-strong: "#cdbd9c"
  ink: "#2a1416"
  ink-muted: "#6e5452"
  ink-faint: "#7a625c"
  success: "#2c6e3f"
  success-tint: "#dcebd6"
  warning: "#9a5b00"
  warning-tint: "#f6e3bf"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "38px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
    fontVariation: "'wdth' 88"
  headline:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 90"
  title:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.3
    fontVariation: "'wdth' 92"
  body:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  label:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.45
    fontFeature: "tnum"
rounded:
  xs: "4px"
  s: "6px"
  m: "10px"
  pill: "999px"
spacing:
  hair: "4px"
  xs: "8px"
  s: "12px"
  m: "16px"
  l: "20px"
  xl: "28px"
  xxl: "36px"
components:
  button-primary:
    backgroundColor: "{colors.brand-red}"
    textColor: "{colors.brand-cream}"
    rounded: "{rounded.m}"
    padding: "12px 20px"
  button-primary-hover:
    backgroundColor: "{colors.red-deep}"
  button-primary-active:
    backgroundColor: "{colors.red-press}"
  button-floating:
    backgroundColor: "{colors.brand-red}"
    textColor: "{colors.brand-cream}"
    rounded: "{rounded.pill}"
    padding: "15px 20px"
  rail:
    backgroundColor: "{colors.brand-red}"
    textColor: "{colors.brand-cream}"
    width: "248px"
  rail-link:
    textColor: "{colors.brand-cream}"
    rounded: "{rounded.s}"
    padding: "9px 10px"
  rail-link-hover:
    backgroundColor: "{colors.red-deep}"
  rail-link-active:
    backgroundColor: "{colors.brand-cream}"
    textColor: "{colors.red-deep}"
  panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.m}"
    padding: "18px 22px 20px"
  segmented:
    backgroundColor: "{colors.panel-sunk}"
    rounded: "{rounded.m}"
    padding: "3px"
  segmented-option-active:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    padding: "7px 12px"
  chip-stamp:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.red-deep}"
    rounded: "{rounded.pill}"
    padding: "3px 9px"
  chip-reward:
    backgroundColor: "{colors.success-tint}"
    textColor: "{colors.success}"
    rounded: "{rounded.pill}"
    padding: "3px 9px"
  chip-debit:
    backgroundColor: "{colors.warning-tint}"
    textColor: "{colors.warning}"
    rounded: "{rounded.pill}"
    padding: "3px 9px"
  badge-status:
    backgroundColor: "{colors.brand-cream}"
    textColor: "{colors.red-deep}"
    rounded: "{rounded.xs}"
    padding: "2px 8px"
  tab-bar:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink-muted}"
---

# Design System: Illusive

## Overview

**Creative North Star: "L'atelier de sérigraphie deux tons"**

Illusive Business est un outil de commerçant qui parle avec la voix de sa marque : un rouge plein (le bloc de l'emblème) posé sur un papier crème, comme une affiche tirée en deux passages d'encre. Le rouge ne décore pas, il structure : il tient le rail de navigation, l'action Scan Express et les données de fidélité. Tout le reste est papier (crème, crème clair, crème enfoncé) et encre brun-rouge très sombre. Il n'y a pas de blanc pur, pas de gris neutre, pas d'indigo.

La densité est celle d'un outil d'exploitation : rail à gauche, barre supérieure, zones de panneaux filetés. Les panneaux sont posés à plat sur le fond, séparés par des filets fins brun-rouge pâle plutôt que par des ombres. Une seule famille, Bricolage Grotesque, porte toute la hiérarchie par la graisse et la chasse (axe `wdth` resserré sur les titres et les chiffres), avec des chiffres tabulaires partout.

La signature graphique vient de l'emblème : des bandes horizontales empilées qui s'amincissent. Elle vit dans la jauge de progression vers la récompense, et seulement là ; le graphique des visites, lui, est une courbe d'encre sobre à points carrés. L'emblème et le logotype sont les fichiers fournis par l'utilisateur, jamais redessinés.

**Key Characteristics:**
- Deux encres de marque seulement : rouge `brand-red` et crème `brand-cream` ; le reste de la palette en dérive.
- Rail rouge plein de 248px, texte et logotype crème en réserve.
- Panneaux crème clair filetés, coins modestes, aucune ombre au repos.
- Bricolage Grotesque seule, chiffres tabulaires, chasse resserrée pour les grands nombres.
- Bandes empilées qui s'amincissent réservées à la jauge de récompense, jamais comme ornement.
- Courbe des visites en trait d'encre épais à points carrés, le point courant en rouge.
- Vert et ambre réservés aux statuts d'opération.

## Colors

Une palette de papier et d'encre : un rouge de marque plein, ses états plus sombres, et une gamme de crèmes et de brun-rouge pour tout le reste.

### Primary
- **Rouge Illusive** (`brand-red`) : la couleur de l'emblème. Fond du rail, du bouton Scan Express et de toutes les actions principales, bandes pleines de la jauge, point courant et point survolé de la courbe des visites, pastille de compte, sélection de texte, anneau de focus.
- **Rouge profond** (`red-deep`) : survol des actions rouges et des liens du rail ; texte rouge sur crème (liens de panneau, entrée active du rail, badge d'état de l'abonnement, baisse d'un indicateur), car il tient le contraste sur `panel`.
- **Rouge pressé** (`red-press`) : état `:active` des boutons rouges.
- **Rouge lavé** (`red-tint`) : bandes vides de la jauge de progression.
- **Rouge voile** (`red-wash`) : fond de la pastille d'opération « tampon ».

### Neutral
- **Crème Illusive** (`brand-cream`) : fond de page, texte et logotype en réserve sur le rouge, tuile de l'emblème, entrée active du rail.
- **Crème clair** (`panel`) : fond des panneaux, de la bande d'indicateurs, de la barre d'onglets mobile, des bandes de coupe du graphique.
- **Crème enfoncé** (`panel-sunk`) : creux du sélecteur de période, base du chargement.
- **Filet** (`rule`) : bordures de panneaux, séparateurs entre indicateurs, lignes de tableau, lignes de grille horizontales du graphique.
- **Filet appuyé** (`rule-strong`) : sous-ligne d'en-tête de tableau, bord supérieur de la barre d'onglets.
- **Encre** (`ink`) : texte principal, brun-rouge très sombre, jamais noir pur ; trait, points et axes de la courbe des visites.
- **Encre atténuée** (`ink-muted`) : libellés, méta, en-têtes de colonnes, onglets inactifs.
- **Encre légère** (`ink-faint`) : graduations des axes du graphique uniquement.

### Statuts
- **Vert récompense** (`success`, fond `success-tint`) : hausse d'un indicateur, opération « récompense ».
- **Ambre débit** (`warning`, fond `warning-tint`) : opération « débit ».

### Named Rules
**La Règle des deux encres.** Toute couleur nouvelle doit se lire comme un état du rouge Illusive ou comme un papier ou une encre de la gamme crème/brun-rouge. Pas de blanc `#fff`, pas de gris neutre, pas de bleu.

**La Règle du statut seul.** Le vert et l'ambre ne servent qu'à dire un état (hausse, récompense, débit). Ils ne décorent jamais une surface ni une illustration.

**La Règle du rouge lisible.** Du texte rouge sur fond crème utilise `red-deep`, pas `brand-red`. Le `brand-red` porte des aplats et du texte crème en réserve.

## Typography

**Display Font:** Bricolage Grotesque (via `next/font`, variable `--font-ui`, axes `opsz` et `wdth`), repli `system-ui, sans-serif`
**Body Font:** Bricolage Grotesque
**Label/Mono Font:** Bricolage Grotesque, chiffres tabulaires (`font-variant-numeric: tabular-nums` sur `body`)

**Character:** Une grotesque à caractère, un peu brute, qui s'accorde aux lettres découpées du logotype sans l'imiter. Une seule famille ; la hiérarchie vient de la graisse (400 à 800) et de la chasse resserrée.

### Hierarchy
- **Display** : valeurs des indicateurs (38px, 30px sous 760px), graisse 800, chasse 88 %.
- **Headline** : titre de page (30px, 26px sous 760px), graisse 800, chasse 90 % ; titres d'onboarding et de message (24 à 26px) suivent le même registre.
- **Title** : titres de panneaux (18px), graisse 700, chasse 92 % ; nom de l'établissement dans le rail (16px, 700).
- **Body** : texte courant et cellules de tableau (15px, 1.45). Textes d'aide limités à 52-56ch.
- **Label** : libellés d'indicateur (14px, 600), méta et en-têtes de colonnes (13px), graduations (12px), onglets mobiles (11px, 600). Jamais en capitales espacées.

### Named Rules
**La Règle d'une seule voix.** Bricolage Grotesque est la seule famille. Aucun second caractère, aucune police système en titre.

**La Règle des chiffres alignés.** Tous les nombres sont tabulaires ; les grands nombres resserrent la chasse plutôt que réduire la taille.

## Layout

Composition Operate : sur desktop, une grille `248px | 1fr` avec le rail rouge collant à gauche et une zone de contenu (padding 28px 36px 48px, largeur max 1480px). La page empile en colonne avec un écart de 20px : barre supérieure (titre à gauche, sélecteur de période et Scan Express à droite), bande de quatre indicateurs, puis une rangée `1fr | 380px` (graphique des visites, Récompenses prêtes), puis les derniers passages.

Rythme d'espacement : 4, 8, 12, 16, 20, 28, 36px. Les panneaux sont rembourrés à 18px 22px ; les listes respirent à 11px par ligne.

Adaptation :
- **≤ 1280px** : colonne latérale à 340px.
- **≤ 1100px** : rail réduit à 76px (icônes seules, emblème centré) ; la rangée graphique/récompenses passe en une colonne ; la colonne employé du tableau disparaît.
- **≤ 900px** : indicateurs en 2 × 2.
- **≤ 760px** : le rail disparaît au profit d'un en-tête rouge collant et d'une barre d'onglets fixe en bas (crème clair) ; Scan Express devient un bouton flottant en pilule au-dessus de la barre ; colonnes secondaires du tableau masquées.
- **≤ 380px** : le bouton flottant ne garde que son icône.

## Elevation & Depth

Le système est plat par défaut : la profondeur vient du papier (crème, crème clair, crème enfoncé) et des filets, pas des ombres. Deux ombres douces, teintées d'encre brun-rouge, existent pour deux rôles précis.

### Shadow Vocabulary
- **Relief** (`--shadow-raise`, voir sidecar) : bouton Scan Express de la barre et option active du sélecteur de période. Une pièce posée sur le papier.
- **Flottant** (`--shadow-float`, voir sidecar) : bouton Scan Express flottant sur mobile, teinté de rouge pressé pour qu'il se détache au-dessus du contenu.

### Named Rules
**La Règle du papier plat.** Panneaux, indicateurs, listes et tableaux n'ont jamais d'ombre ; ils se séparent par un filet `rule` de 1px. L'ombre est réservée à ce qui se presse ou flotte.

## Shapes

Coins modestes et filets fins. Les panneaux, boutons et le sélecteur de période sont à `rounded.m` ; les liens du rail et les squelettes à `rounded.s` ; la tuile de l'emblème et le badge d'état à `rounded.xs`. Les pastilles (opérations, compte, bouton flottant) sont en pilule. Les points de la courbe des visites sont des carrés francs (13px, sans arrondi), sur un trait aux jonctions arrondies. Les filets sont de 1px : pleins pour les bordures et les lignes de grille, en crème translucide (35 %) quand ils sont posés sur le rail rouge ; les axes du graphique montent à 1.5px en encre.

## Components

### Buttons
Pleins, francs, rouge sur crème ou crème en réserve sur rouge.
- **Shape:** coins modestes (`rounded.m`), pilule pour la version flottante mobile.
- **Primary (Scan Express, actions de message et d'onboarding):** aplat `brand-red`, texte `brand-cream` graisse 700, icône de 19px à gauche, padding 12px 20px.
- **Hover / Focus:** passage à `red-deep` en 160ms (`--ease-out`) ; `:active` en `red-press` avec un décalage de 1px vers le bas ; focus par anneau rouge de 2px décalé de 2px (crème sur le rail).
- **Floating (mobile):** pilule, 15px 20px, ombre Flottant, à 16px du bord droit au-dessus de la barre d'onglets.

### Chips
- **Style:** pilules 13px graisse 700, fond teinté et texte de la même famille : tampon (`red-wash` / `red-deep`), récompense (`success-tint` / `success`), débit (`warning-tint` / `warning`).
- **Compte:** pilule rouge plein, texte crème, pour le nombre de récompenses prêtes.
- **Badge d'état:** crème sur rouge dans le rail, `rounded.xs`. Présent pendant l'essai gratuit (« Essai · 12 j » dans le rail, « Essai » dans l'en-tête mobile) ; les autres états passent par le bandeau d'abonnement.

### Cards / Containers
- **Corner Style:** `rounded.m`.
- **Background:** `panel` sur fond `brand-cream`.
- **Shadow Strategy:** aucune (Règle du papier plat).
- **Border:** 1px `rule`.
- **Internal Padding:** 18px 22px 20px (16px sur mobile). En-tête de panneau : titre à gauche, méta ou lien `red-deep` à droite, alignés sur la ligne de base.

### Bande d'indicateurs
Un seul panneau divisé en quatre cellules par des filets verticaux `rule` (2 × 2 sous 900px), jamais quatre tuiles séparées. Libellé `ink-muted`, valeur Display, évolution en vert (hausse), `red-deep` (baisse) ou `ink-muted` (stable), suivie de la comparaison en encre atténuée.

### Inputs / Fields
- **Sélecteur de période (contrôle segmenté):** creux `panel-sunk` fileté, padding 3px ; options 14px graisse 600 en `ink-muted`, l'option active devient une pièce `panel` en `ink` avec l'ombre Relief.

### Navigation
- **Rail:** aplat `brand-red`, logotype et emblème crème en réserve (emblème dans une tuile crème, rouge sur crème), bloc établissement encadré de filets crème translucides, liens 500 avec icône linéaire de 19px. Survol `red-deep`, entrée active inversée en crème avec texte `red-deep` graisse 700.
- **Mobile:** en-tête rouge collant avec emblème et logotype ; barre d'onglets fixe crème clair, onglets 11px `ink-muted`, onglet actif en `red-deep`.

### Jauge en bandes (signature)
La progression vers la récompense dessinée comme les bandes de l'emblème : des bandes horizontales empilées dont l'épaisseur décroît de haut en bas (poids 1.9 → 0.7), remplies depuis le haut en `brand-red`, les bandes restantes en `red-tint`. Jusqu'à 12 bandes, interstice 1.6px ; sous 28px de côté, la jauge se compacte à 5 bandes au plus avec un interstice de 1.2px pour rester lisible. Toujours accompagnée d'un libellé accessible « n tampons sur N ».

### Graphique des visites
Une courbe, pas des colonnes. Les jours sont regroupés en tranches régulières selon la période (7 jours → par jour, 30 jours → tranches de 5 jours, 90 jours → tranches de 10 jours), ce qui garde peu de points. Trait `ink` épais (3.5px, jonctions et extrémités arrondies, épaisseur constante quelle que soit l'échelle), points carrés de 13px en `ink` ; le point de la tranche courante et le point survolé passent en `brand-red`. Grille horizontale légère en `rule` (1px), axe vertical et ligne de base en `ink` (1.5px). L'axe horizontal porte une graduation en `ink` de 9px sous chaque point, avec la date en `ink-faint` 12px ; la dernière graduation est libellée « Auj. » en `red-deep` graisse 700. Graduations verticales `ink-faint` 12px à gauche. Hauteur 330px (220px sous 760px) ; sur mobile une date sur deux s'efface en gardant sa graduation. L'unité de tranche s'affiche à côté du titre de panneau en Label `ink-muted`. Un tableau masqué visuellement double la courbe pour les lecteurs d'écran.

### États
Chargement par squelettes qui reprennent la géométrie réelle (titre, bande d'indicateurs, panneaux) avec un miroitement crème `panel-sunk` → `panel` de 1.4s. Messages d'erreur et d'état vide dans un panneau crème clair (max 560px) avec titre Headline, texte `ink-muted` et une action rouge.

## Do's and Don'ts

### Do:
- **Do** poser le rouge `brand-red` en aplat plein (rail, Scan Express, données de fidélité) avec le texte et le logo en crème en réserve.
- **Do** séparer les zones par des filets `rule` de 1px sur des panneaux `panel`, sur un fond `brand-cream`.
- **Do** utiliser `red-deep` pour tout texte rouge sur crème.
- **Do** reprendre les bandes qui s'amincissent pour exprimer la progression vers une récompense, en compactant à 5 bandes sous 28px.
- **Do** utiliser les composants `Emblem` et `Wordmark` générés depuis les SVG fournis, colorés par `currentColor`.
- **Do** n'afficher que des données réelles : un état vide explique quoi faire, il ne montre jamais de chiffres inventés.

### Don't:
- **Don't** redessiner, retracer ou styliser l'emblème ou le logotype ; les fichiers fournis font foi.
- **Don't** introduire du blanc pur, du gris neutre, de l'indigo ou une troisième couleur de marque.
- **Don't** utiliser le vert ou l'ambre ailleurs que pour un statut.
- **Don't** découper les indicateurs en tuiles KPI séparées avec ombres.
- **Don't** ajouter une seconde famille typographique ni une police système en titre.
- **Don't** donner une ombre aux panneaux, listes ou tableaux.
