/**
 * Grilles & layouts adaptatifs — largeur du **contenu** (`@container` sur `<main>`),
 * via `auto-fit` + `minmax` et container queries `@*` (pas de `sm:`/`lg:`/`xl:` viewport).
 *
 * Cible laptop fréquente (Dell XPS / 1280–1366 px + sidebar 224–248 px) :
 * ≈ **950–1100 px** utiles. Les composants réagissent à l’espace réel disponible,
 * jamais à une largeur en dur.
 *
 * Formule : `minmax(min(100%, Xrem), 1fr)` — X = largeur mini d’une carte ;
 * le nombre de colonnes = floor(largeur_contenu / X).
 */

/** KPI / radial — cartes plus compactes (3–4 cols dès ~1100 px). */
export const gridKpi2 =
  "grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr))]";

export const gridKpi3 =
  "grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]";

/** 4 KPI max — sur 1366+sidebar ≈ 3 cols ; 4 cols seulement si contenu ≥ ~72 rem. */
export const gridKpi4 =
  "grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,16.5rem),1fr))]";

/** 5 KPI max — densifie progressivement. */
export const gridKpi5 =
  "grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]";

/**
 * Hub Commercial (cartes MetricNav + jauges) — min 22 rem :
 * 1366 → 2 cols ; grand écran → 3 cols.
 */
export const gridCards3 =
  "grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))]";

/**
 * Section Vente (jusqu’à 4 modules) — min 20 rem :
 * 1366 → 2 cols ; large → 3–4.
 */
export const gridCards4 =
  "grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr))]";

/** Tuiles GED. */
export const gridGedTiles =
  "grid min-w-0 gap-3 p-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,9.5rem),1fr))]";

/**
 * Tuiles montants / KPI en-tête de fiche (`DetailHeroAmount` / `Stat`).
 * Jamais de `min-w-*` figé : pleine largeur fluide sur laptop serré,
 * aligné à droite en colonnes propres dès que le conteneur respire.
 */
export const gridHeroAmounts2 =
  "grid w-full min-w-0 gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr))] @3xl:w-auto @3xl:shrink-0 @3xl:grid-cols-2";

export const gridHeroAmounts3 =
  "grid w-full min-w-0 gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr))] @3xl:w-auto @3xl:shrink-0 @3xl:grid-cols-3";

export const gridHeroAmounts4 =
  "grid w-full min-w-0 gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] @4xl:w-auto @4xl:shrink-0 @4xl:grid-cols-4";

/** Barre d’actions sur fiche détail — pile proprement sous `@3xl`, 2 groupes alignés au-dessus. */
export const detailActionBar =
  "flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between";

/** Bandeau méta 2 colonnes asymétriques (`1.4fr / 1fr`) basé sur `@container`. */
export const gridDetailSplit =
  "grid min-w-0 gap-0 @3xl:grid-cols-[1.4fr_1fr]";

/** Grille 2 colonnes contenu fiche — basée sur `@container` (évite écrasement avec sidebar). */
export const gridSplit2 = "grid min-w-0 gap-5 @3xl:grid-cols-2";

/** Grille 5 colonnes (graphiques 3+2 TB Suivi) — basée sur `@container`. */
export const gridSplit5 = "grid min-w-0 gap-3 @4xl:grid-cols-5";
