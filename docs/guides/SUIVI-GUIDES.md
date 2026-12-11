# Suivi du centre de guides — ERP MSK

**Fichier vivant.** À alimenter à **chaque** modification (règle absolue `.cursor/rules/guides-suivi.mdc`).  
Branche de travail : `dev`.

---

## 1. État global

| Champ | Valeur |
|---|---|
| Statut incrément | **Fondations livrées** — lot CRM Nov-2026 (filtres Prospects multi + Rapport 4 KPI + Clients équipe/historique) à valider terrain |
| Route app | `/guides` |
| Contenu source | `src/lib/guides/` (TypeScript typé + Zod) |
| Manuels techniques | `docs/manuels/` (référence éditoriale) |
| Dernière mise à jour | 2026-12-11 (CRM : objectifs carry-over, statut `CLOTURE`, relances, RDV complets, dépôt Offre & Devis GED) |

### Légende statuts documentaires

| Code | Sens |
|---|---|
| `draft` | Brouillon — non publié comme procédure fiable |
| `to_validate` | Contenu rédigé, à confirmer humain / parcours UI |
| `validated` | Étapes essentielles vérifiées dans le code / manuels alignés |
| `outdated` | UI ou droits ont changé — ne plus suivre tel quel |

---

## 2. Audit (Phase 1) — synthèse

### Architecture technique

| Élément | Réalité dépôt |
|---|---|
| Stack | Next.js 15 App Router · React 19 · Prisma · Supabase Auth · Zod · Tailwind 4 |
| Données métier | **Prisma uniquement** (RLS PostgREST fermé) |
| Auth / droits | `requireUser` + `hasPermission` · packs / groupes / overrides |
| Nav | `src/lib/nav.ts` → sidebar filtrée par permission |
| Charte | tokens `msk-*`, Jost / Bricolage / Instrument Serif |
| Manuels existants | `docs/manuels/01` … `12` (+ README) — **pas** encore de centre UI |

### Modules nav (Principal)

| Id nav | Route | Permission | Doc guides |
|---|---|---|---|
| accueil | `/accueil` | `home.view` | partiel |
| ged | `/ged` | `ged.view_scoped` | partiel |
| organisation | `/organisation` | `orgchart.view` | stub module |
| commercial | `/commercial` (+ `/crm`, `/catalogue`) | `com.access` | prioritaire / partiel |
| comptabilite | `/comptabilite` | `cpt.access` | stub module |
| rh | `/rh` | `rh.access` | stub module |
| stocks | `/stocks` | `stk.access` | stub module |
| patrimoine | `/patrimoine` | `pat.access` | stub module |
| projets | `/projets` | `prj.access` | stub module |
| anomalies | `/ops/anomalies` | `ops.access` | stub module |
| suivi | `/suivi` | `sv.access` (+ `sv.country.*` ; 3 piliers `?pays=`) | to_validate (V1 A–C OK — valider terrain) |

### Groupes / packs (libellés UI)

Groupes : Direction, Commerciaux, RH, Comptabilité, Stock, Projets, Collaborateur.  
Packs : Collaborateur, Commercial, Admin CRM, Admin RH, Comptable, Admin Compta, Projets, Stock, Direction, Admin plateforme (+ Super Admin).

### Contraintes / risques

- Ne pas inventer de procédures. Devis/factures **rouverts** (COM-FACTU 2026-11-04) — guides commerciaux à repasser en `to_validate`.
- Visibilité guide ≠ droit d’agir : filtrer l’affichage par `viewPermission` sans dupliquer le RBAC métier.
- Pas de nouvelle dépendance sans besoin (recherche locale index TS).
- Préserve manuels `docs/manuels` ; le centre app les complète, ne les remplace pas d’un coup.

---

## 3. Architecture livrée

| Zone | Chemin |
|---|---|
| Modèle + index + recherche | `src/lib/guides/` |
| UI composants | `src/components/guides/` |
| Pages | `src/app/(app)/guides/**` |
| Nav | item `guides` dans `NAV_GROUPS` (permission `home.view`) |
| Tests | `src/lib/guides/guides.test.ts` · `npm run test:guides` |

### Pages

| Route | Rôle |
|---|---|
| `/guides` | Accueil + recherche |
| `/guides/modules` | Catalogue modules |
| `/guides/modules/[moduleId]` | Fiche module |
| `/guides/roles` | Catalogue rôles / packs |
| `/guides/roles/[roleId]` | Parcours par rôle |
| `/guides/taches` | Catalogue tâches |
| `/guides/taches/[taskId]` | Guides d’une tâche |
| `/guides/faq` | FAQ / dépannage |
| `/guides/[guideId]` | Lecture procédure |

---

## 4. Inventaire des guides

| Id | Titre | Module | Statut | Vérifié |
|---|---|---|---|---|
| `demarrage-accueil` | Premiers pas dans l’ERP | accueil | `validated` | routes accueil, packs chips |
| `iam-inviter-utilisateur` | Inviter un collaborateur | administration | `validated` | manuel 01 + routes admin |
| `ged-comprendre-acces` | Comprendre son accès GED | ged | `validated` | manuel 02 + permissions |
| `crm-creer-prospect` | Créer un prospect | commercial | `to_validate` | live doublons 3 car. + ack contact — revalider UI ; réseaux handle→URL |
| `crm-suivre-relancer` | Suivre et relancer un prospect | commercial | `outdated` | CRUD relances + synchro relances/card `/crm` + statut `CLOTURE` + RDV complets (`/crm/rdv/[id]`, En retard, édition/report, liaisons) + dépôt Offre & Devis GED — à réécrire |
| `crm-transformer-client` | Transformer un prospect en client | commercial | `outdated` | + hard-delete Direction (`crm.prospect.delete` / `com.clients.delete`) — à documenter |
| `com-hub-naviguer` | Naviguer dans le hub Commercial | commercial | `outdated` | Rapport semaine : grille 4 KPI période + liens liste ; hub/cartes — revalider captures et libellés |
| `com-clients-equipe-historique` | Clients COM : équipe, filtres, historique | commercial | `draft` | liste/fiche + URL `owners=` — parcours à valider humain |
| `espace-conges` | Demander un congé (Mon espace) | espace | `to_validate` | routes espace — détails UI à confirmer |
| `faq-acces-refuse` | Accès refusé / module absent | accueil | `validated` | redirect `acces_refuse` |
| `faq-mot-de-passe` | Mot de passe / reset | accueil | `validated` | parcours auth connus |
| `sv-hub-naviguer` | Naviguer dans le hub Suivi (tampon) | suivi | `to_validate` | hub cartes Comptes/Mouvements/Stocks → **choix pays au clic** (ou redirect 1 pays) → `?pays=` ; TB / clients / charges hors pays — valider terrain Espoir + Direction |

*Les modules sans guide `validated` apparaissent en fiche « stub » (objectif + liens manuels, sans fausse procédure).*

---

## 5. Couverture modules / rôles / tâches

### Modules

| Module id | Fiche | Guides publiables | Suite |
|---|---|---|---|
| accueil | oui | 2+ | onboarding enrichi |
| administration | oui | 1 | overrides, reset MDP détaillés |
| ged | oui | 1 | upload / corbeille pas à pas |
| commercial | oui | 4 | objectifs, import, devis (si réouverture) |
| espace | oui | 1 (`to_validate`) | absences, heures, bulletins |
| organisation | stub | 0 | après lecture orgchart UI |
| comptabilite | stub | 0 | prioriser bridge VE facture |
| rh | stub | 0 | collaborateurs / contrats |
| stocks | stub | 0 | |
| patrimoine | stub | 0 | |
| projets | stub | 0 | |
| anomalies | stub | 0 | |
| suivi | stub / to_validate | 0 (`sv-hub-naviguer` to_validate) | valider hub→pilier→**choix pays**→liste + TB/clients/charges/RH |
| catalogue | via commercial | 0 | offres / planchers |

### Rôles documentés (packs / groupes)

| roleId | Guides liés | Statut |
|---|---|---|
| collaborateur | demarrage, espace, ged, faq | partiel |
| commercial | CRM + hub COM | partiel |
| admin_crm | + affectations / équipe (à rédiger) | dette |
| comptable | — | dette |
| admin_rh | — | dette |
| direction | — | dette |
| admin_plateforme | IAM invite | partiel |

### Tâches (verbes) couvertes

créer · consulter · suivre · transformer · demander · dépanner — à étendre (valider, envoyer, télécharger…).

---

## 6. Dette / à valider

- [x] Captures d’écran réelles (`public/guides/shots/`, script `npm run guides:shots`) — à régénérer si UI change.
- [ ] Pastilles annotées positionnées pixel-perfect sur les PNG (légende sous capture pour l’instant).
- [ ] Guide devis / factures : **gel Direction** — ne pas documenter comme parcours ouvert sans confirmation.
- [ ] `espace-conges` : confirmer libellés boutons exacts sur UI.
- [ ] Packs Admin CRM : procédures Vue Équipe / Affectations / Import.
- [ ] Comptabilité : VE depuis facture (manuel 08) → premier guide `to_validate`.
- [ ] Page contrôle qualité auto (liens cassés) — script optionnel.
- [ ] Synchroniser automatiquement manuels MD ↔ guides TS (hors scope P1).
- [ ] **Client/Contrat P4** (plan `PLAN-CLIENT-CONTRAT.md`) : génération PDF + classement GED (`gedDocumentId`) codés, build/lint/tests OK, rendu visuel du PDF (familles A et B, rasterisé et relu) conforme charte MSK et pagination correcte ; **mais le parcours complet `generateContractPdfAction`/`generateContractPdfCore` (upload Storage + `Document` + `gedDocumentId`, manuel ou auto à l'activation) n'a pas été rejoué contre un contrat réel en base** (prudence — pas d'écriture de test sur la DB dev/prod partagée sans aval explicite) ; annexes devis/CGV toujours absentes du PDF ; pas encore de doc utilisateur pour les raccourcis « Générer le contrat » / Voir / Télécharger / Partager (`ContractDocActions`, 2026-11-08).
- [ ] **Partager un document contrat** (`ContractDocActions`, 2026-11-08) : implémenté comme copie de l'URL signée GED dans le presse-papiers (pas de lien public dédié / OAuth — la plateforme n'a pas de fonctionnalité de partage externe à ce jour) ; à confirmer que ce comportement correspond à l'attente métier (sinon prévoir un vrai lien de partage avec expiration visible).
- [ ] **Client/Contrat P2 résiduel** : composition sans picker catalogue avancé ; pas de guide dédié « Créer un client direct » (même stepper que transform, jamais documenté seul).
- [ ] Guide `crm-transformer-client` : revalider terrain le nouveau stepper (6 étapes) + l’activation séparée du contrat sur la fiche `/commercial/contrats/[id]`.
- [ ] **Ownership Comptabilité factures/paiements/devis (2026-11-09)** : `npm run db:seed` à exécuter pour propager les nouveaux droits packs (comptable/admin_compta gagnent devis+factures+paiements ; commercial/admin_crm perdent factures/paiements) — tant que non exécuté en prod, le comportement runtime reste l’ancien RBAC. `docs/manuels/06-commercial.md` (section Devis/Factures) et un futur `docs/manuels/08-comptabilite.md` à mettre à jour avec `/comptabilite/factures`. Pas de test navigateur réel avec un compte comptable doté des nouveaux droits (prudence — pas d’écriture sur la DB dev/prod partagée sans aval explicite).

---

## 7. Critères d’acceptation (incrément actuel)

| Critère | État |
|---|---|
| Intégré à la nav ERP | ✅ |
| Design charte MSK | ✅ |
| Visuels / captures / schémas | ✅ (captures floutées PII + schémas annotés) |
| Org. module / rôle / tâche | ✅ |
| Recherche locale | ✅ |
| Filtres module / rôle / tâche | ✅ |
| Liens internes valides (guides connus) | ✅ (test) |
| Procédures structurées (modèle) | ✅ |
| Workflows (simples) | ✅ partiel |
| Permissions respectées (filtrage vue) | ✅ |
| Mobile raisonnable | ✅ structure |
| États vides | ✅ |
| Contenu maintenable | ✅ TS + suivi |
| Tests exécutés | ✅ `test:guides` + `test:nav` |
| Limites indiquées | ✅ ce fichier + badges statut |

---

## 8. Changelog

### 2026-12-11 — CRM : 5 lots (objectifs carry-over, statut `CLOTURE`, relances, RDV complets, Offre & Devis GED)

| | |
|---|---|
| Quoi | Livraison de 5 lots CRM : (1) Reconduction automatique (*carry-over*) des objectifs commerciaux d’une période sur l’autre ; (2) Nouveau statut prospect `CLOTURE` avec note obligatoire (migration `20261211120000_add_crm_stage_cloture`) ; (3) Refonte de la synchronisation des relances (`sync-follow-up-tasks`) et simplification de la card `/crm` « Relances » ; (4) Système RDV complet : correction triple comptage, onglet « En retard », fiche détail `/crm/rdv/[id]`, édition/report, liaisons Prospect & Client (migration `20261211130000_crm_appointments_full`) ; (5) Fiche prospect : 2 compartiments Offre & Devis avec dépôt GED + synchro statut, et retrait temporaire du CTA « Créer un devis ». |
| Pourquoi | Fiabiliser le suivi terrain CRM (objectifs, relances, RDV), permettre la clôture tracée des dossiers et centraliser les offres/devis PDF en GED depuis la fiche prospect. |
| Fichiers | `prisma/schema.prisma`, `prisma/migrations/20261211120000_add_crm_stage_cloture/`, `prisma/migrations/20261211130000_crm_appointments_full/`, `src/actions/{crm,appointments,ged,crm-prospect-docs}.ts`, `src/app/(app)/crm/**`, `src/app/(app)/commercial/**`, `src/components/crm/**`, `src/lib/crm/**`, `src/lib/ged/scope.ts`, ce suivi |
| Statut doc | Guides CRM (`crm-suivre-relancer`, `crm-transformer-client`, `com-hub-naviguer`) → **`outdated`** ; `crm-creer-prospect` → **`to_validate`** (à revoir / mettre à jour) |
| Routes | `/crm` · `/crm/prospects` · `/crm/prospects/[id]` · `/crm/relances` · `/crm/rdv` · `/crm/rdv/[id]` · `/crm/rdv/nouveau` · `/crm/objectifs/assigner` · `/commercial/clients/[id]` |

### 2026-12-10 — Responsive `@container` : fiches détail, barres d’actions, bandeaux hero

| | |
|---|---|
| Quoi | Audit plateforme laptop (Dell XPS / ~1000 px utiles après sidebar). Ajout primitives `@container` dans `layout-grids.ts` (`gridHeroAmounts2/3/4`, `detailActionBar`, `gridDetailSplit`, `gridSplit2`, `gridSplit5`). Fiche prospect & fiche client : délocalisation **Modifier · Affecter · Supprimer** en boutons **icône seule (`h-9 w-9`)** dans la card Entreprise/Client juste sous les montants (`Budget/Offre/Relance` ou `Facturé/Encaissé/Créances/Retard`) ; barre d’actions allégée (1 seul CTA primaire bleu `Enregistrer une action`, suppression séparateur `w-px` et doublon `OriginChip`). Retrait des `sm:min-w-*` / `sm:max-w-[min(100%,36rem)]` / mix `@lg:`+`lg:border-r` sur toutes les fiches détail + TB Suivi + Compta client. |
| Pourquoi | Décalages, wraps cassés et éléments compressés sur écrans laptop (sidebar + viewport `sm:`/`lg:`). |
| Fichiers | `lib/ui/layout-grids.ts`, `components/ui/{page-header,detail-hero-amount}.tsx`, `components/crm/{prospect-detail-actions,prospect-quote-cta}.tsx`, `components/admin/user-profile-card.tsx`, fiches détail (`crm/prospects`, `commercial/clients`, `suivi/{charges,factures,clients,absences,retards,tableau-de-bord}`, `comptabilite/clients`, `espace/profil`), ce suivi |
| Statut doc | Fiches détail → **`to_validate`** |
| Routes | `/crm/prospects/[id]` · `/commercial/clients/[id]` · `/suivi/**` · `/espace/profil` · `/comptabilite/clients/[id]` |

### 2026-12-09 — Auth : `PasswordInput` (œil afficher/masquer) + formulaires MDP

| | |
|---|---|
| Quoi | Primitive `PasswordInput` (`Eye`/`EyeOff`, accessibilité WCAG, focus conservé) déployée partout (`/login`, `/changer-mot-de-passe`, `/reinitialiser-mot-de-passe`). Formulaires alignés charte MSK (`FieldLabel` `*` coral, conservation valeurs si erreur, détection Verr. Maj, barre de force + critères live 10+ car./maj/min/chiffre + vérification correspondance). |
| Pourquoi | Meilleure UX de saisie mot de passe et conformité normes formulaires ERP. |
| Fichiers | `components/ui/password-input.tsx`, `lib/auth/password-rules.ts` (+ test), `components/auth/login-form.tsx`, `components/auth/change-password-form.tsx`, ce suivi |
| Statut doc | Parcours connexion / changement MDP → **`to_validate`** |
| Routes | `/login` · `/changer-mot-de-passe` · `/reinitialiser-mot-de-passe` |

### 2026-12-07 — Charges OCR : WASM Vercel + timeout + saisie libre

| | |
|---|---|
| Quoi | Prod : `ENOENT tesseract-core-relaxedsimd.wasm` + timeout **300s** → UI figée « Lecture du document… ». Fix : route `POST /api/suivi/charges/ocr` (`maxDuration` 60), tracing WASM, `corePath` local, timeout serveur 35s + client 45s, champs **éditables pendant la lecture**, défaut type Autre. |
| Pourquoi | FACTURE_LOYER_DEC / scans bloquaient indéfiniment sur Vercel. |
| Fichiers | `expense-ocr.ts`, `expense-form.tsx`, `api/suivi/charges/ocr/route.ts`, `next.config.ts`, `charges/nouveau/page.tsx`, ce suivi |
| Statut doc | Procédure nouvelle charge → **`to_validate`** |
| Routes | `/suivi/charges/nouveau` · `/api/suivi/charges/ocr` |
| Dette | Qualité OCR scan dépend encore de Tesseract + canvas ; PDF Orange texte = chemin rapide |

### 2026-12-03 — Charges : OCR EDM/loyer + import nov./déc.

| | |
|---|---|
| Quoi | OCR charges : **détection document > type formulaire** (Orange défaut cassait EDM/loyer). TTC EDM via talon / HT+taxes ; montants Taxes « 5353 » non tronqués ; résultats partiels acceptés. Import `docs/Fac-edm-novembre.pdf` + `docs/FACTURE_LOYER_DEC.pdf` (seed + script GED). |
| Pourquoi | UI montrait « Lire » sans champs sur FACTURE_LOYER_DEC / Fac-edm-novembre. |
| Fichiers | `expense-ocr.ts` (+ tests/fixtures), `expense-form.tsx`, `expense-seed-data.ts`, `scripts/import-sv-expense-pdfs.ts`, PDFs `docs/`, ce suivi |
| Statut doc | Procédure nouvelle charge → **`to_validate`** |
| Routes | `/suivi/charges/nouveau` |
| Dette | OCR scan dépend encore de `@napi-rs/canvas` + Tesseract (qualité variable) |

### 2026-12-01 — Absences Suivi : partie de journée (plage horaire)

| | |
|---|---|
| Quoi | Absences : choix **Journée(s) entière(s)** ou **Partie de journée** (date + De/À, ex. 12 h → 17 h). Colonnes `startTime`/`endTime` ; durée affichée en heures ; fiche + liste alignées. |
| Pourquoi | Cas urgence / sortie anticipée non couvert par début/fin jour seul. |
| Fichiers | migration `20261201090000_sv_absence_partial_hours`, `schema.prisma`, `lib/suivi/hr.ts` (+ tests), `actions/suivi/hr.ts`, `absence-form.tsx`, pages absences, ce suivi |
| Statut doc | Guide absences Suivi → **`to_validate`** |
| Routes | `/suivi/absences`, `/suivi/absences/nouveau`, `/suivi/absences/[id]` |
| Dette | Aucune sur le parcours plage horaire même jour |

### 2026-11-30 — Charges : paiement + GED facture / reçu

| | |
|---|---|
| Quoi | Fix paiement (compte hors `$transaction`, pool max=1). UX paiement : dropzone reçu, panneau aplati. GED clarifiée : **facture** = `gedDocumentId` / lien `sv_expense_invoice` ; **reçu** = lien `sv_expense_payment` + inventaire charge (sans écraser la facture). Fiche : lignes paiement + section « Pièces GED » ; ajout reçu a posteriori (modal). |
| Pourquoi | Prod : paiement impossible ; pas de scan reçu ; risque de confondre reçu et facture dans le bandeau. |
| Fichiers | `actions/suivi/expenses.ts`, `invoices.ts`, `lib/suivi/ged.ts`, `expense-payment-*.tsx`, `expense-detail-actions.tsx`, `charges/[id]/page.tsx`, ce suivi |
| Statut doc | Procédure paiement charge → **`to_validate`** |
| Routes | `/suivi/charges/[id]` |
| Dette | Aucune sur le parcours reçu (création + a posteriori) |

### 2026-11-26 — Stocks Togo — inventaire terrain (16 articles)

| | |
|---|---|
| Quoi | Remplace la coquille Togo (copies Mali qté 0) par l’inventaire bureau/studio terrain : 16 articles (INF/BUR/DIV), quantités + observations (défectueux, couvercle perdu). Seed idempotent + archive anciens codes coquille. |
| Pourquoi | Liste Direction « articles au Togo » à intégrer dans `/suivi/stocks?pays=tg` |
| Fichiers | `lib/suivi/seed-data.ts` (`SV_SEED_STOCK_TOGO`), `prisma/seed-suivi.ts`, `scripts/fix-suivi-stocks.ts`, empty state stocks, ce suivi |
| Statut doc | Guide stocks Suivi → **`to_validate`** (vérifier liste Togo en UI) |
| Routes | `/suivi/stocks?pays=tg` |
| Dette | Aucune si seed prod passé (`npx tsx --env-file=.env.local scripts/fix-suivi-stocks.ts`) |

### 2026-11-23 — Suivi Mali / Togo — choix pays au clic pilier (UX)

| | |
|---|---|
| Quoi | Retrait du bloc hub « Pays » (2×3 liens). Hub / nav = Comptes · Mouvements · Stocks. Sans `?pays=` → écran de choix Mali\|Togo **pour ce périmètre** (`SuiviCountryGate`) ; 1 seul pays → redirect direct ; `pays` invalide → 404 (absent ≠ 404). Nav propage `pays` entre piliers ; hub Menu sans pays collé. |
| Pourquoi | Citation humaine : le choix pays doit venir au clic sur le périmètre, pas depuis le menu (sinon tabs trop complexes) |
| Fichiers | `suivi/page.tsx`, `suivi-hub-cards`, `suivi-nav`, `suivi-country-gate` (remplace picker hub), `access` / `country`, pages comptes·mouvements·stocks, intent, ce suivi |
| Statut doc | Guide `sv-hub-naviguer` → **`to_validate`** (parcours hub→pilier→pays) |
| Routes | `/suivi` · `/suivi/comptes` (± `?pays=`) · idem mouvements / stocks |
| Dette | Checklist terrain Direction (2 pays) + Espoir (redirect Togo) ; TB multi-pays = Phase 2 |

### 2026-11-23 — Suivi Mali / Togo Phase C (gate qualité V1)

| | |
|---|---|
| Quoi | Gate V1 : `npm run build` OK ; miroirs paiement **charge** / facture client → `getSvAccountByKind(…, SV_COUNTRY_DEFAULT)` = **MALI** explicite (jamais Togo) ; tests `country.test.ts` + `accounts.test.ts` ; checklist manuelle Direction/Espoir dans intent ; **pas** de commit/push auto. |
| Pourquoi | Clore V1 sans régression Mali ni injection pays sur charges hors scope |
| Fichiers | `actions/suivi/{expenses,invoices}.ts`, `lib/suivi/{accounts,accounts.test}.ts`, `docs/intent/suivi-mali-togo.md`, ce suivi |
| Statut doc | Guide `sv-hub-naviguer` reste **`to_validate`** (checklist terrain) ; intent = **V1 done** |
| Routes | inchangées Phase B |
| Dette | **TB multi-pays = Phase 2** (hors V1) ; browser E2E si credentials |

### 2026-11-23 — Suivi Mali / Togo Phase B (hub pays + UI `?pays=`)

| | |
|---|---|
| Quoi | Hub `/suivi` = choix pays Mali (ML) / Togo (TG) selon `sv.country.*` ; 3 piliers Comptes / Mouvements / Stocks exigent `?pays=ml\|tg` (absent → 404) ; queries + actions filtrées par pays ; pays imposé (hidden form) ; transferts / stocks inter-pays refusés ; empty states FR ; nav propage `pays` ; sans droit pays → message hub clair (pas 404). |
| Pourquoi | Séparer trésorerie/stocks Mali vs Togo en UX (intent Phase B) |
| Fichiers | `lib/suivi/{country,access,modules}.ts`, `suivi/page.tsx`, `suivi-country-picker`, pages/actions comptes·mouvements·stocks, forms, nav, `country.test.ts`, intent, ce suivi |
| Statut doc | Guide `sv-hub-naviguer` → **`to_validate`** (parcours hub→pays→piliers à confirmer terrain) |
| Routes | `/suivi` · `/suivi/comptes?pays=` · `/suivi/mouvements?pays=` · `/suivi/stocks?pays=` (+ fiches / create) |
| Dette | ~~Phase C~~ → **faite** ; TB multi-pays = Phase 2 |

### 2026-11-23 — Suivi Mali / Togo Phase A (data + droits pays)

| | |
|---|---|
| Quoi | Enum `SvCountry` (MALI\|TOGO) sur comptes + stocks ; uniques `[country,kind]` / `[country,code]` ; backfill Mali ; coquille Togo seedable (2 comptes 0, familles familles stock qté 0) ; permissions `sv.country.mali` / `sv.country.togo` dans packs Direction + admin_plateforme ; GRANT Espoir Togo only (`e.awesso@…`) ; helpers `parseSvCountryParam` / `canSvCountry` / `requireSvCountry`. Listes 3 piliers restent **Mali implicite** jusqu’à Phase B (`?pays=`). |
| Pourquoi | Piloter trésorerie/stocks séparément Mali vs Togo sans mélange (intent `docs/intent/suivi-mali-togo.md`) |
| Fichiers | `prisma/schema.prisma`, migration `20261123160000_sv_country_mali_togo`, `lib/suivi/{country,accounts,access}.ts`, `rbac/catalog.ts`, `seed-suivi.ts`, filtres Mali listes, ce suivi |
| Statut doc | Guide `sv-hub-naviguer` / droits Suivi → **`outdated`** (portée pays non documentée UI) — Phase B mettra à jour parcours + hub choix pays |
| Routes | `/suivi` (inchangé UX A) · comptes / mouvements / stocks (filtre Mali implicite) |
| Dette | Phase B : hub choix pays, `?pays=` obligatoire, empty states FR, Espoir ne voit que Togo en UI |

### 2026-11-17 — Charges : Orange sept. CB503620260901 non payée

| | |
|---|---|
| Quoi | Correction Direction : charge Orange **CB503620260901** (sept. 2026) repasse **EMISE** / `amountPaid=0` / sans paiements seed (était PAYEE par erreur). Synthèse seed : **4 non payées** · **2 PAYEE** (août Orange + loyer oct.). |
| Pourquoi | Confirmation humaine — la facture n’est pas payée. |
| Fichiers | `expense-seed-data.ts`, `scripts/fix-suivi-expenses.ts`, `DECISIONS-SEED` §11 / décision J, `INVENTAIRE` §12, ce suivi |
| Statut doc | Inventaire / décisions alignés ; guide hub reste **`draft`** |

### 2026-11-16 — Fiche prospect : grille Suivi + resync URLs sociales

| | |
|---|---|
| Quoi | Fiche `/crm/prospects/[id]` : grille `items-start` (plus d’étirement Entreprise/Suivi) ; carte Suivi densifiée (`ProspectSuiviSection`, ligne unique dernière action, commentaire scroll) ; script `scripts/resync-crm-social-urls.ts` + canonisation `normalizeSocialUrl` / `remigrateSocialField`. |
| Pourquoi | UX prod : vides blancs sur carte courte ; répétitions « Note » ; URLs réseaux mal formées en base. |
| Fichiers | `prospects/[id]/page.tsx`, `prospect-suivi-section.tsx`, `social.ts`, `resync-crm-social-urls.ts`, ce suivi |
| Statut doc | Guide fiche prospect — à revalider terrain (layout Suivi) |

### 2026-11-16 — Gate Playwright Prospects CRM UX + fix hydration fiche

| | |
|---|---|
| Quoi | Script `npm run gate:prospects-crm-ux` (Playwright + magic link) : listing, fiche, hard-delete modal, clients, relances focus, social edit — preuves `tmp/gate-prospects-crm-ux/`. Fix hydration : méta bandeau fiche prospect (`<div>` au lieu de `<p>` autour de `OriginChip`). |
| Pourquoi | Valider le plan UX sans parcours manuel ; supprimer warning React console sur fiche prospect. |
| Fichiers | `scripts/gate-prospects-crm-ux.mjs`, `package.json`, `crm/prospects/[id]/page.tsx`, ce suivi |
| Statut doc | Guides Prospects — gate automatisé ; parcours hard-delete complet à valider sur prospect non converti |

### 2026-11-16 — Prospects / clients : listing, hard-delete, fiche, réseaux

| | |
|---|---|
| Quoi | Listing prospects : date sous « Créé par » (plus de colonne Créé) ; hard-delete prospect/client avec inventaire + confirmation danger ; droits `crm.prospect.delete` / `com.clients.delete` (pack Direction) ; fiche prospect : Entreprise+Notes fusionnées, Suivi enrichi ; réseaux sociaux : handle → URL / validation domaine. |
| Pourquoi | UX listing plus dense ; suppression cascade contrôlée Direction/habilités ; fiche suivi lisible ; saisie réseaux plus intelligente. |
| Fichiers | `prospects-results.tsx`, `prospects/[id]/page.tsx`, `hard-delete.ts`, `hard-delete-meta.ts`, `prospect-hard-delete.tsx`, `client-hard-delete.tsx`, `hard-delete-confirm.tsx`, `actions/crm.ts`, `actions/commercial.ts`, `catalog.ts`, `social.ts`, `clients/page.tsx`, `client-detail-actions.tsx`, ce suivi |
| Statut doc | Guides parcours Prospects / Clients → **`outdated`** / à remettre `to_validate` (suppression + droits) |
| Routes | `/crm/prospects` · `/crm/prospects/[id]` · `/commercial/clients` · `/commercial/clients/[id]` |
| Dette | Re-seed packs Direction pour pousser les 2 permissions en base ; purge blobs GED hors scope |

### 2026-11-16 — UX fiches + recherche Relances (shell)

| | |
|---|---|
| Quoi | Fiches prospect/client : `PageHeader` sans 2ᵉ titre (bandeau identité seul) ; `/crm/relances` : `ListSearchForm` hors `Suspense` (même pattern que Prospects — saisie stable, debounce → `?q=`). |
| Pourquoi | Doublon visuel sous « Retour » ; recherche relances qui perdait le focus à chaque rechargement des résultats. |
| Fichiers | `page-header.tsx`, `crm/prospects/[id]/page.tsx`, `commercial/clients/[id]/page.tsx`, `crm/relances/page.tsx`, `relances-results.tsx`, ce suivi |
| Statut doc | `crm-suivre-relancer` reste `to_validate` (revalider recherche relances au clavier) |
| Routes | `/crm/prospects/[id]` · `/commercial/clients/[id]` · `/crm/relances` |

### 2026-11-26 — Studio : chrome document + Charte liée

| | |
|---|---|
| Quoi | Modèle `DocumentChrome` (header/footer/aligns/logo) persisté dans `structureJson.chrome`. Playground onglet **Chrome** : édition live + PDF sync + **Enregistrer**. Logos = uniquement `BrandLogo` ACTIVE (Charte) — pas de choix fantôme. Snippets blocs (modularité DSL). ADR `docs/architecture/ADR-studio-document-chrome.md`. |
| Pourquoi | En-tête / pied / alignements n’étaient pas modifiables ; Charte non liée au picker document. |
| Fichiers | `document-chrome.ts`, `charte-logos.ts`, `embed-brand-logo.ts`, `rh.ts` (drawHeader/Footer), `render-blocks*.ts`, Playground, `studio-templates.ts`, inventaire, ADR, ce suivi |
| Statut doc | Inventaire maj ; guide Studio / signatures-gabarits **`outdated`→`draft`** à revalider onglet Chrome |
| Routes | `/administration/gabarits/[id]/playground` · `/administration/charte/logos` |
| Dette restante | Typo PDF Charte non branchée ; WYSIWYG cellules ; chrome non appliqué aux générateurs `LEGACY_CODE` |

### 2026-11-17 — Studio : pipeline unifié (DSL + régions composites)

| | |
|---|---|
| Quoi | **Option A** : plus de court-circuit composite → générateur TS. `[[COMPOSITE]]` = région (tableau lignes, grille cotisations, annexe BDC, récap parties) rendue **dans** `renderBlocksToPdf` / HTML. Playground et modules métier = même `generateOfficialPdfFromTemplate`. ADR `docs/architecture/ADR-studio-pipeline-unifie.md`. Tests `unified-pipeline.test.ts`. |
| Pourquoi | Unifier la gestion de bout en bout sans uniformiser le contenu juridique ; Studio/Playground = PDF métier. |
| Fichiers | `composite-regions.ts`, `payload-context.ts`, `official-payload.ts`, `generate-official-pdf.ts`, `render-blocks.ts`, `render-blocks-html.ts`, `generate-sample-pdf.ts`, Playground, inventaire, ADR, ce suivi |
| Statut doc | Inventaire maj ; guide Studio **`draft`** |
| Routes | `/administration/gabarits/[id]/playground` · PDF Commercial / Contrats / RH |
| Dette restante | Cellules tableau non WYSIWYG ; 22 art. règlement GED ; solde reporté facture ; `npm run db:seed` pour republier versions en chaque env |

### 2026-11-17 — Studio : DSL complets + Playground HTML live (PDF on-demand)

| | |
|---|---|
| Quoi | Diagnostic « non modifiable » : composites court-circuitaient le DSL. Fix `playgroundTextMode` (PDF Playground = blocs texte, sync HTML). Corps DSL v3 (devis/facture/contrats/presta/paie/règlement) avec sections/articles/en-tête/pied éditables. Preview **HTML maison** (plus d’iframe PDF par défaut) ; CTA **Voir le PDF** modal. Onglet Structure. Catalogue variables étendu. |
| Pourquoi | Gabarits prod réellement éditables ; visionneuse live type Documentero/Efalia ; PDF fidèle aux mods à la demande. |
| Fichiers | `render-blocks-html.ts`, `template-playground-form.tsx`, `generate-sample-pdf.ts`, `generate-official-pdf.ts`, `template-dsl-bodies.ts`, `seed-studio.ts`, `textarea.tsx`, `INVENTAIRE-REFERENCES.md`, ce suivi |
| Statut doc | Inventaire maj 2026-11-17 ; guide `/guides` Studio **`draft`** / outdated partiel Playground |
| Routes | `/administration/gabarits/[id]/playground` |
| Dette restante | **Levé en partie** par lot pipeline unifié (plus de `playgroundTextMode` menteur) ; reste WYSIWYG cellules / 22 art. / seed env |

### 2026-11-16 — Studio : Playground pro + alignement gabarits Commercial/RH

| | |
|---|---|
| Quoi | Playground refondu (onglets Données test / Contenu DSL / Mise en page) : variables éditables, aperçu PDF live debounce, sticky preview, télécharger / réinitialiser, pending visible. Catalogue `TemplateVariableDef` complété (slugs RH solde/contrat). DSL Commercial & RH enrichi (slots client/réf. sans invention de clauses). API POST exemplaire accepte `variableOverrides`. |
| Pourquoi | Chaque gabarit géré comme « Attestation de présence » (ENGINE_BLOCKS publié) ; Playground au niveau Documentero / PDFMonkey / Efalia (test data + aperçu réel). |
| Fichiers | `template-playground-form.tsx`, `playground/page.tsx`, `exemplaire/route.ts`, `sample-context.ts`, `variables.ts`, `generate-sample-pdf.ts`, `template-dsl-bodies.ts`, `prisma/seed-studio.ts`, `docs/studio-documentaire/INVENTAIRE-REFERENCES.md`, ce suivi |
| Statut doc | Inventaire maj ; guide `/guides` Studio toujours **`draft`** |
| Routes | `/administration/gabarits/[id]/playground` |
| Dette restante | `reglement_interieur_msk` = résumé 6 chapitres (22 art. intégral hors scope) ; solde reporté facture / grille offres devis = écarts assumés ; composites encore hors édition WYSIWYG tableaux |

### 2026-11-17 — Mouvements : montants + KPI « Principale dépense »

| | |
|---|---|
| Quoi | Liste `/suivi/mouvements` : montants colorés / signés (`SvMoneyText`) ; KPI cartes alignées TB (icônes) ; **Net activité** remplacé par **Principale dépense** (top `expenseByFamily` + % sorties, lien filtre catégorie) |
| Pourquoi | Net = redondant (Entrées − Sorties) ; montants peu scannables |
| Fichiers | `mouvements/page.tsx`, `sv-money-text.tsx`, `DASHBOARD-KPI.md`, ce suivi |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — revalider bandeau KPI mouvements |
| Routes | `/suivi/mouvements` |

### 2026-11-16 — Stocks : code article auto + mouvements Mode / Payé par / réf.

- **Pourquoi** : code article saisi à la main (collisions) ; Mode / Payé par / Référence en texte libre sur mouvements ; pattern « Autre » absent.
- **Quoi** :
  - Code article généré serveur selon famille (PAP-/ECR-/BUR-/ALI-/HYI-/INF-/ENT-/DIV- + séquence) — champ lecture seule ; édition ne réécrit pas le code.
  - Mouvements trésorerie : Payé par = picker collaborateurs RH ; Mode = ChoiceCards (Espèces, OM, Wave, Virement, Chèque, Autre) ; Référence générée `MV-AAAAMMJJ-NNN`.
  - Pattern **Autre** : champ précision obligatoire (Mode, catégorie mouvement, motif absence AUTRE) — doc `src/lib/suivi/payment-modes.ts`.
  - Étendu aux écritures compte + formulaires paiement facture/charge (Mode).
- **Fichiers** : `lib/suivi/stock.ts`, `cash-reference.ts`, `payment-modes.ts`, `actions/suivi/stock.ts`, `movements.ts`, `accounts.ts`, `stock-item-form`, `movement-form`, `account-entry-form`, `payment-*-form`, `payment-mode-field`, `SUIVI-GUIDES.md`.
- **Statut doc** : `sv-hub-naviguer` → `draft` / outdated partiel stocks+mouvements à valider terrain.

### 2026-11-13 — Absences : justificatif = confirm explicite (plus d’auto-envoi)

| | |
|---|---|
| Quoi | **Avant** : choisir un fichier (liste/fiche) → upload GED + Justifiée immédiat (« paff »). Create : input natif sur l’étape Absence, statut Justifiée déduit dès le pick. **Après** : dropzone MSK (pattern Charges) → aperçu (nom, taille, type) + « Vérification du fichier… » → bouton **Confirmer l’ajout du justificatif** (et option « Marquer Justifiée ») → seulement alors GED / statut. Create : étape Justificatif dédiée dans le stepper (4 étapes). Liste/fiche : modal dédiée (choisir ≠ envoyer). Pas d’auto-submit stepper. |
| Pourquoi | Upload ≠ validation métier ; l’utilisateur doit vérifier avant enregistrement |
| Fichiers | `absence-justificatif-picker.tsx`, `absence-justificatif-modal.tsx`, `absence-form.tsx`, `absence-{list,detail}-actions.tsx`, `actions/suivi/hr.ts`, ce suivi |
| Statut doc | Guide `sv-hub-naviguer` **`draft`** / parcours Absences **`outdated`→à remettre `to_validate`** — confirmer dropzone + confirm |
| Routes | `/suivi/absences` · `/nouveau` · `/[id]` · `/[id]/edit` |

### 2026-11-13 — Suivi : actions ligne listes (pattern Commercial)

| | |
|---|---|
| Quoi | Menus ⋯ sur chaque ligne des listes **Absences**, **Retards**, **Charges**, **Factures clients** (alignés Clients/Stocks déjà équipés). Absences : Voir / Modifier / Ajouter justificatif (si pas de GED) / Annuler (danger + `useConfirm` await). Retards : Voir / Modifier / Annuler si applicable. Charges : Voir / Enregistrer un paiement si reste. Factures : Voir / Paiement si reste / Fiche client. Ligne cliquable vers fiche ; `stopPropagation` sur le menu. Pas de textarea ouvert sur la liste. |
| Pourquoi | `list-actions-commercial-ref` — décisions courtes en modal/confirm ; édition riche → fiche |
| Fichiers | `components/suivi/{absence,late,expense,invoice}-list-actions.tsx`, pages `suivi/{absences,retards,charges,factures}/page.tsx`, ce suivi |
| Statut doc | Guide `sv-hub-naviguer` **`draft`** — mentionner menus d’actions sur les listes RH tampon + finance |
| Routes | `/suivi/absences` · `/suivi/retards` · `/suivi/charges` · `/suivi/factures` |

### 2026-11-16 — Organigramme : Espoir sous Guiro + Eric GOLO + avatar unique GED

| | |
|---|---|
| Quoi | Hiérarchie : retrait Issiaka / Madina ; Espoir sous Guiro ; Yaye / Fatimatou / Djouldé / **Eric Wilfried Golo** sous Espoir. Photo Eric dans `public/team`. Source photo unique = `RhEmployee.avatarDocumentId` (GED) affichée organigramme + sidebar + espace + fiche admin ; fallback `OrgNode.photoPath`. Sync bootstrap seed / `scripts/ops-sync-team-avatars.ts`. |
| Pourquoi | Départs collabs + arrivée Eric ; une photo de profil partout (changement espace → répercussion org / sidebar). |
| Fichiers | `lib/org/team.ts`, `org-chart.tsx`, `organisation/page.tsx`, `lib/rh/avatar-*.ts`, `upsert-avatar.ts`, `sync-team-avatars.ts`, sidebar / espace / admin, `seed.ts`, ce suivi |
| Statut doc | Module organisation toujours **stub** — structure à refléter si guide ouvert |
| Routes | `/organisation` · `/espace/profil` |
| Dette restante | Archiver comptes Issiaka/Madina (hors scope chart) ; guide organisation non rédigé |

### 2026-11-16 — Studio documentaire : fiche gabarit sticky (Exemplaire)

| | |
|---|---|
| Quoi | Fiche `/administration/gabarits/[id]` : layout **2 colonnes** (grille stretch, pas `items-start`). Colonne droite **sticky** (`GabaritsStickyChrome` + `--gabarits-sticky-top`) avec **Exemplaire en miniature**, actions Télécharger / Playground, PDF démo GED, règles courtes / syntaxe Studio. Clic miniature → **modal** plein document (iframe exemplaire à la volée). Corps : contenu publié / slots, historique, démos. Lab `/ui-lab/gabarit-detail-sticky` + script `ui-check-gabarit-detail-sticky.mjs`. |
| Pourquoi | Section Exemplaire plein largeur trop dominante ; alignement UX Documentero / PDFMonkey / Efalia (preview latérale + agrandir) sous charte MSK. |
| Fichiers | `administration/gabarits/[id]/page.tsx`, `components/admin/template-{detail-sidebar,exemplaire-preview,exemplaire-panel}.tsx`, `ui-lab/gabarit-detail-sticky/page.tsx`, `scripts/ui-check-gabarit-detail-sticky.mjs`, ce suivi |
| Statut doc | Guide `/guides` Studio toujours **`draft`** — parcours fiche à refléter (miniature → modal, sticky droite) |
| Routes | `/administration/gabarits/[id]` · `/administration/gabarits/[id]/playground` |
| Dette restante | Upload DOCX Documentero non prévu ; preview raster vraie page 1 (au lieu d’iframe scale) |

### 2026-11-16 — Studio documentaire : listing bibliothèque (inspiration Documentero)

| | |
|---|---|
| Quoi | Redesign du listing `/administration/gabarits` : en-tête + compteur documents, recherche globale, **dossiers** Commercial / RH / Studio (lignes denses), badges métadonnées (Variables/Slots, Blocs, PDF, signature), actions documentaires (fiche, éditer, exemplaire, Playground, ActionMenu), panneau latéral « Nouveau gabarit » + « Règles gabarit » (syntaxe MSK, **sans** upload DOCX). `loading.tsx` aligné skeleton table + sidebar. |
| Pourquoi | Orienté gestion documentaire professionnelle ; IA UX Documentero (folders, meta fields/sections, sidebar create/rules) adaptée charte MSK. |
| Fichiers | `administration/gabarits/{page,studio-section,loading}.tsx`, `components/admin/template-{library-row,folder-group,studio-sidebar}.tsx`, `lib/templates/list-meta.ts`, ce suivi |
| Statut doc | Guide `/guides` Studio toujours **`draft`** — UX listing à refléter quand le guide sera ouvert |
| Routes | `/administration/gabarits` |
| Dette restante | Folders DB utilisateur ; upload DOCX ; WYSIWYG ; pagination globale hors Studio |

### 2026-11-13 — Absences : justificatif GED perdu à la Confirmation + CTA fiche

| | |
|---|---|
| Quoi | **Cause** : fichier choisi à l’étape upload démonté à Confirmation → `FormData` sans fichier → pas de DocumentLink / `gedDocumentId` (`JUSTIFICATIF: Non`). **Fix** : `File` en state + réinjection au submit (create/edit). Fiche : Voir/Télécharger si lié ; sinon **Ajouter un justificatif** (upload direct `attachSvAbsenceJustificatif`) ; repli lecture `gedDocumentId` ; edit `?focus=justificatif` conservé. |
| Pourquoi | Bug prioritaire prod (ex. Djoulde KEITA) — justificatif choisi mais non persisté ; aucun moyen clair d’ajouter après coup |
| Fichiers | `components/suivi/absence-form.tsx`, `absence-detail-actions.tsx`, `ged-doc-actions.tsx`, `actions/suivi/hr.ts`, pages `[id]` + `[id]/edit`, ce suivi |
| Statut doc | `to_validate` — create+fichier → fiche Voir/Télécharger ; CTA upload depuis fiche |
| Routes | `/suivi/absences/[id]` · `/suivi/absences/[id]/edit?focus=justificatif` |

### 2026-11-13 — Studio : migration 10 gabarits → ENGINE_BLOCKS + moteur officiel

| | |
|---|---|
| Quoi | Les 10 gabarits métier passent en `ENGINE_BLOCKS` (seed `template-dsl-bodies.ts` + version publiée v1). Blocs `[[COMPOSITE:…]]` pour Devis/Facture, contrat commercial, fiche paie, contrat presta RH. Point d’entrée unique `generateOfficialPdfFromTemplate` branché sur Commercial, Contrats, RH. Coques `facture_charge_edm_msk` / `facture_charge_loyer_msk` (à valider). Playground : alignement logo par boutons (plus de `<select>`). |
| Pourquoi | Contenu éditable en base, génération toujours via gabarit publié, sans invention de clauses. |
| Fichiers | `src/lib/studio/{template-dsl-bodies,generate-official-pdf,rh-template-context,composite,sample-official-payload}.ts`, `src/lib/pdf/rh-clauses.ts`, `prisma/seed-studio.ts`, actions `commercial` / `contracts` / `rh`, `docs/studio-documentaire/INVENTAIRE-REFERENCES.md`, ce suivi |
| Dette restante | OCR charges Direction ; WYSIWYG Playground ; blocs tableau natifs (réduire composites) |

### 2026-11-13 — Studio documentaire : exemplaires, Playground, inventaire `docs/`

| | |
|---|---|
| Quoi | Inventaire exhaustif `docs/studio-documentaire/INVENTAIRE-REFERENCES.md`. Moteur `generateSamplePdfForTemplate` + route `GET/POST /api/administration/gabarits/[id]/exemplaire` (exemplaire sans GED). UI : bandeau accueil, cartes entièrement cliquables (`TemplateLibraryCard` : Voir / Télécharger / Playground), iframe exemplaire sur fiche, page `/[id]/playground` (DSL + logo + signature preview pour Studio ; legacy = aperçu + toggle signature). RH solde / fiche paie branchés sur `requireActiveTemplate`. |
| Pourquoi | Mission Studio : références tracées, exemplaire toujours disponible, Playground éditable pour blocs, intégrations gabarit complètes. |
| Fichiers | `src/lib/studio/generate-sample-pdf.ts`, `src/app/api/administration/gabarits/[id]/exemplaire/route.ts`, `src/components/admin/template-{library-card,exemplaire-panel,playground-form}.tsx`, pages gabarits + playground, `src/actions/rh.ts`, `src/actions/templates.ts`, `docs/studio-documentaire/*`, ce suivi |
| Statut doc | INVENTAIRE à jour ; guide `/guides` Studio toujours **`draft`** (à ouvrir) |
| Dette restante | Migration texte legacy → `ENGINE_BLOCKS` ; gabarits charges fournisseurs ; WYSIWYG Playground ; OCR docs hors dépôt |

### 2026-11-13 — Signatures gabarits : OFF par défaut (legacy inclus)

| | |
|---|---|
| Quoi | Règle produit : **signature désactivée par défaut** sur tous les gabarits, y compris les 10 legacy. Seed `prisma/seed-studio.ts` force `signatureEnabled=false` (idempotent). Migration data `20261113150000_signature_enabled_off_templates` remet à `false` les lignes déjà à `true` en base. Docs CONCEPTION / AUDIT / manuel 07 alignés. |
| Pourquoi | Décision métier confirmée : ne pas laisser `true` « pour préserver la prod ». Activation uniquement via bascule admin. |
| Fichiers | `prisma/seed-studio.ts`, `prisma/migrations/20261113150000_signature_enabled_off_templates/migration.sql`, `docs/studio-documentaire/{CONCEPTION,AUDIT}.md`, `docs/manuels/07-signatures-gabarits.md`, ce suivi |
| Statut doc | Manuel 07 + CONCEPTION à jour |
| Dette restante | Générateurs RH / contrats qui appellent encore `getSignaturePngBytes` hors `resolveTemplateSignature` (hors hook Devis/Facture) |

### 2026-11-13 — Administration Gabarits : Studio documentaire v1 (moteur central)

| | |
|---|---|
| Quoi | `/administration/gabarits` devient le **Studio documentaire** : nouveau type `DOCUMENT_LIBRE` (« Gabarit Studio ») en plus des gabarits legacy Commercial/RH existants. Moteur central (`src/lib/studio/engine.ts`) : blocs DSL (`# Titre`, `> encadré`, `---`, `[[SIGNATURE: Gauche \| Droite]]`) + variables `{{slug}}` (catalogue central `TemplateVariableDef`), versions brouillon/publiée (`DocumentTemplateVersion`), publication explicite (jamais la version publiée écrasée en place). **Signature désactivée par défaut** — bascule explicite par gabarit. Section « Studio » ajoutée sur la liste (recherche + tri + pagination serveur, cartes cliquables, `ActionMenu`) sans toucher aux sections Commercial/RH existantes. Nouvelles pages : création (`/nouveau`, stepper 4 étapes), édition (`/[id]/edit`, nouvelle version brouillon), catalogue variables (`/variables`, `/variables/nouveau`). **Intégration réelle** : `generateQuotePdfAction` / `generateInvoicePdfAction` via `requireActiveTemplate` + `resolveTemplateSignature` (OFF → pas de bloc signature). |
| Pourquoi | Mission : centraliser la définition/version/génération de tout document PDF de l’ERP dans un gabarit unique, avec erreur explicite si un gabarit manque, jamais de document improvisé. |
| Fichiers | migration `20261113120000_studio_documentaire_v1`, `prisma/schema.prisma`, `prisma/seed-studio.ts` (+ `seed.ts`), `src/lib/studio/**`, `src/actions/studio-templates.ts`, `src/actions/templates.ts`, `src/actions/commercial.ts`, `src/lib/templates/labels.ts`, `src/lib/pdf/rh.ts`, `src/components/admin/template-*.tsx`, `src/app/(app)/administration/gabarits/**`, `docs/manuels/07-signatures-gabarits.md`, `docs/studio-documentaire/{AUDIT,CONCEPTION}.md`, ce suivi |
| Statut doc | Pas de guide utilisateur `/guides` dédié encore — **`draft`** à créer (parcours Admin Studio) ; manuel `07-signatures-gabarits.md` mis à jour |
| Routes | `/administration/gabarits` (+ section Studio), `/nouveau`, `/[id]`, `/[id]/edit`, `/variables`, `/variables/nouveau` |
| Permission | `cfg.templates` (réutilisée) |
| Build/Lint | `tsc --noEmit`, `next lint`, `next build` : OK. Tests Studio + régression PDF RH/contrat : OK. |
| Dette restante | Pas de Playground 3 zones WYSIWYG ; pas d’OCR des PDF de référence `docs/` ; générateurs legacy RH/contrats pas encore tous branchés sur `resolveTemplateSignature` / `ENGINE_BLOCKS`. |

### 2026-11-13 — Absences Suivi : Justifiée ⇒ justificatif GED obligatoire

| | |
|---|---|
| Quoi | Règle métier : statut **Justifiée** impossible sans document GED lié (ou upload). Validation UI + Server Action (`assertJustifiedRequiresGed`) ; message « Ajoutez un justificatif pour marquer l’absence justifiée ». Create : Justifiée seulement après upload réussi. Badges Justifiée / Non justifiée (labels/tones) cohérents. |
| Pourquoi | Clarifier justifiée vs non justifiée ; éviter un statut Justifiée sans pièce |
| Fichiers | `lib/suivi/hr.ts` (+ test), `actions/suivi/hr.ts`, `components/suivi/absence-form.tsx`, pages liste/edit absences, ce suivi |
| Statut doc | Guide `sv-hub-naviguer` **`draft`** — mentionner la contrainte justificatif dans le parcours Absences |
| Routes | inchangées `/suivi/absences/**` |

### 2026-11-13 — Suivi Absences & retards (décision K)

| | |
|---|---|
| Quoi | Module tampon **Absences** + **Retards** : tables `sv_absences` / `sv_lates`, lien `RhEmployee`, justificatif GED (obligatoire pour Justifiée), flag « déduire congés » sans write RH, listes paginées, fiches bandeau, permissions `sv.hr.*`, KPI légers hub/TB |
| Pourquoi | Direction doit tracer absences/retards sans casser le module RH réel |
| Fichiers | migration `20261113140000_sv_hr_absences_lates`, `schema.prisma`, `actions/suivi/hr.ts`, `app/(app)/suivi/{absences,retards}/**`, `components/suivi/*absence*|*late*`, `lib/suivi/{hr,ged,modules,labels}`, `DECISIONS-SEED` §12, `SPEC` |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — ajouter parcours Absences / Retards / justificatif / flag congés |
| Routes | `/suivi/absences` · `/suivi/absences/nouveau` · `/suivi/absences/[id]` · `/edit` · `/suivi/retards` (+ idem) |
| Droits | `sv.hr.view` / `sv.hr.manage` |
| Seed | Aucun (pas d’invention collabs) |

### 2026-11-13 — Administration Charte : module identité visuelle

| | |
|---|---|
| Quoi | Module **Charte** opérationnel : vue d’ensemble Brand Preview, CRUD logos (upload/SVG sanitize/PNG optimisé/défaut documents), couleurs (palette référence + contraste WCAG + sync CSS vars), typographies (rôles + fichiers), ressources graphiques. Service `getBrandConfigForDocument` + hook PDF Commercial/RH. |
| Pourquoi | Remplacer la page lecture seule tokens/assets seed par une vraie gestion d’identité visuelle |
| Fichiers | `prisma/schema` + migration `20261113120000_brand_identity_charte`, `src/lib/brand/**`, `src/actions/brand.ts`, `src/app/(app)/administration/charte/**`, `src/components/admin/charte/**`, `src/lib/pdf/embed-brand-logo.ts`, PDF commercial/RH, seed, ce suivi |
| Statut doc | Pas de guide utilisateur dédié encore — **`draft`** à créer (parcours Admin Charte) ; pas inventé comme `validated` |
| Routes | `/administration/charte` · `/logos` · `/couleurs` · `/typographies` · `/ressources` (+ `/nouveau`, `/[id]`) |
| Permission | `cfg.brand` (granulaire view/edit non découpée — dette assumée) |

### 2026-11-13 — Charte : fin des `<select>` natifs + fiches détail alignées canon

| | |
|---|---|
| Quoi | Audit complet du module **Charte** vs règles plateforme : **14 `<select>` natifs** (Rôle/Style typographies, Catégorie ressources, Type logo, Catégorie couleurs, Statut) remplacés par `ChoiceCards` (enums courts) ou `OptionPickerSingle` (Type logo, 10 valeurs, picker + recherche) — plus aucun select navigateur dans `administration/charte/**`. Fiches `/couleurs/[id]`, `/ressources/[id]`, `/typographies/[id]` passées en bandeau identité dégradé (même canon que `/logos/[id]`) : titre + badges + métadonnées + aperçu dans un seul bloc, au lieu d’un bloc plat. Overview : contraste WCAG reformulé (pastilles `Badge` tone-codées + note explicite que « Bleu sur craie » ne concerne que du texte fin, pas les boutons/liens) pour ne plus laisser croire à un échec d’accessibilité global ; empty states ajoutés sur Palette/Typographies. |
| Pourquoi | Signalement utilisateur : listes natives du navigateur interdites par `list-pagination-search.mdc` ; message de contraste WCAG trompeur ; fiches détail hétérogènes vs `detail-page-header.mdc` |
| Fichiers | `src/components/admin/charte/{typography-forms,resource-forms,logo-create-form,logo-actions,color-forms}.tsx`, `src/app/(app)/administration/charte/{page,couleurs/[id]/page,ressources/[id]/page,typographies/[id]/page}.tsx`, ce suivi |
| Statut doc | Inchangé (toujours `draft` — aucun parcours/libellé/route supprimé ou renommé, uniquement le contrôle de saisie et l’habillage visuel) |
| Build/Lint | `tsc --noEmit`, `eslint` (ciblé charte), `next build` : OK sans erreur |
| Dette restante | Formulaires création Couleur/Logo/Ressource/Typographie restent mono-écran (pas de stepper) — jugé acceptable (`forms-stepper.mdc` exception « formulaire simple », une seule intention métier par formulaire) ; permission `cfg.brand` toujours non découpée view/edit (dette déjà connue, non traitée ici) |

### 2026-11-13 — Factures clients Suivi : en-tête fiche + règle plateforme

| | |
|---|---|
| Quoi | **Fiche** `/suivi/factures/[id]` alignée sur charge : bandeau client + n° + statut + TTC/Payé/Reste + dates ; actions paiement / GED / fiche client (panneau, pas formulaire toujours ouvert). **Règle** `.cursor/rules/detail-page-header.mdc` (`alwaysApply`) + `fiche-detail-ux.mdc` renforcé. |
| Pourquoi | Fiche facture plate vs canon charge / clients / prospects ; pattern en-tête obligatoire pour toutes les fiches futures |
| Fichiers | `factures/[id]/page.tsx`, `invoice-detail-actions.tsx`, `payment-form.tsx`, `detail-page-header.mdc`, `fiche-detail-ux.mdc`, ce suivi |
| Statut doc | Guide hub **`draft`** — en-tête facture à valider terrain |
| Routes | `/suivi/factures/[id]` |

### 2026-11-13 — Libellés FR simples + alertes + en-têtes fiches

| | |
|---|---|
| Quoi | **Langue UI** : plus de « Post-bascule » / jargon (→ « depuis le … », « nouveau solde », « virement interne », « solde d’ouverture »). **Alertes TB charges** : titre = Fournisseur · Type (comme fiche charge) ; n° en secondaire. **En-têtes** alignés fiche charge : clients Suivi, clients Commercial, prospects CRM (badges, montants, hiérarchie). |
| Pourquoi | Direction : lisibilité sans jargon ; alertes 2026/01597 illisibles ; fiches clients/prospects moins claires que charge |
| Fichiers | `dashboard-stats.ts`, `tableau-de-bord`, `mouvements`, `comptes/[id]`, `categories.ts`, `detail-hero-amount.tsx`, `suivi/clients/[id]`, `commercial/clients/[id]`, `crm/prospects/[id]`, ce suivi |
| Statut doc | Guide hub **`draft`** — libellés / en-têtes à valider terrain |
| Routes | `/suivi/tableau-de-bord` · `/suivi/clients/[id]` · `/commercial/clients/[id]` · `/crm/prospects/[id]` |

### 2026-11-13 — UX Suivi : charges, KPI mouvements, comptes, alertes TB

| | |
|---|---|
| Quoi | **Charges** : listing recentré Fournisseur/Type/Reste ; fiche hero fournisseur+type + actions (payer / GED). **Mouvements** : KPI « activité du filtre » (sorties / entrées / net) + soldes physique/banque — plus de Solde opaque mélangeant archive+ouverture. **Comptes** : historique paginé + recherche + filtres sens/période (courant `page` / archive `hpage`). **TB** : panneaux alertes charges / dettes clients épurés (échéance, montant, lien). |
| Pourquoi | Lisibilité Direction ; chiffres mouvements incompréhensibles ; historiques comptes trop longs sans recherche |
| Fichiers | `charges/page.tsx`, `charges/[id]/page.tsx`, `expense-detail-actions.tsx`, `expense-payment-form.tsx`, `mouvements/page.tsx`, `comptes/[id]/page.tsx`, `compte-history-toolbar.tsx`, `list-filter-chip.tsx`, `tableau-de-bord/page.tsx`, `DASHBOARD-KPI.md`, ce suivi |
| Statut doc | `DASHBOARD-KPI` à jour (§ Mouvements liste) ; guide hub reste **`draft`** |
| Routes | `/suivi/charges` · `/suivi/charges/[id]` · `/suivi/mouvements` · `/suivi/comptes/[id]` · `/suivi/tableau-de-bord` |

### 2026-11-12 — KPI Suivi : séparation clients ≠ charges (pattern Commercial)

| | |
|---|---|
| Quoi | Hub : suppression bandeau hybride « Impayés clients / charges » ; sections Pilotage / Clients et encaissements / Charges et trésorerie / Stocks ; KPI distincts sur cartes Factures vs Charges. TB : sections Comptes · Trésorerie · Factures clients · Charges fournisseurs ; alertes en **deux** panneaux (charges ≠ dettes clients) ; grilles KPI 4 cartes par domaine |
| Pourquoi | Même type de KPI mélangés (clients / fournisseurs) — illisible vs logique Commercial |
| Fichiers | `suivi/page.tsx`, `suivi-hub-cards.tsx`, `modules.ts`, `tableau-de-bord/page.tsx`, `DASHBOARD-KPI.md`, `SPEC.md`, ce suivi |
| Statut doc | `DASHBOARD-KPI` / SPEC à jour ; guide hub reste **`draft`** |
| Routes | `/suivi` · `/suivi/tableau-de-bord` |

### 2026-11-12 — UI lecture auto `/suivi/charges/nouveau`

| | |
|---|---|
| Quoi | Zone justificatif refaite : dropzone MSK (pas d’input fichier natif), dépôt/parcourir, pending « Lecture du document… », bandeau succès « Infos remplies… » + **Relire** (plus de jargon « OCR » en UI) |
| Pourquoi | Rendu amateur / cluttered (file input + « Réessayer OCR ») |
| Fichiers | `expense-form.tsx`, ce suivi |
| Statut doc | Guide hub **`draft`** — libellés UI à valider terrain |
| Routes | `/suivi/charges/nouveau` |

### 2026-11-12 — Échéances visibles + OCR création charges

| | |
|---|---|
| Quoi | TB : dates dans alertes (« Échéance le JJ/MM/AAAA · X j de retard »), widgets En retard / Bientôt dues + liens `?echeance=`. Liste Charges : colonne Échéance + badges Retard/Bientôt. Création `/charges/nouveau` : upload → OCR/parse Orange·EDM·Loyer·Autre → préremplissage champs |
| Pourquoi | Échéances calculées mais peu visibles ; saisie manuelle complète trop lourde vs seed OCR |
| Fichiers | `dashboard-stats.ts`, `tableau-de-bord/page.tsx`, `charges/page.tsx`, `expense-ocr.ts` (+ fixtures/tests), `actions/suivi/expenses.ts`, `expense-form.tsx`, `next.config.ts` |
| Statut doc | Guide hub reste **`draft`** — parcours OCR à valider en UI |
| Routes | `/suivi/tableau-de-bord` · `/suivi/charges?echeance=retard\|bientot` · `/suivi/charges/nouveau` |
| Note clients | Factures clients Suivi ont `dueAt` en seed ; TB alerte dettes par **montant** (≥100 kF), pas par échéance client — non inventé |

### 2026-11-12 — TB Suivi : charges + alertes urgentes

| | |
|---|---|
| Quoi | Tableau de bord : KPIs **Charges** (à payer, payé période, répartition Orange/EDM/Loyer), zone **À traiter / Alertes** (retard, bientôt dues ≤ 7 j, dettes clients ≥ 100 kF), différenciation visuelle Factures clients vs Charges ; filtres `echeance=retard|bientot` sur `/suivi/charges` |
| Pourquoi | Vision trésorerie complète + priorisation paiement fournisseurs |
| Fichiers | `dashboard-stats.ts` / `dashboard-load.ts` / `tableau-de-bord/page.tsx`, `charges/page.tsx`, `charges-toolbar.tsx`, `DASHBOARD-KPI.md` |
| Statut doc | `DASHBOARD-KPI` à jour ; guide hub reste **`draft`** |
| Routes | `/suivi/tableau-de-bord` · `/suivi/charges?impaye=1&echeance=…` |

### 2026-11-12 — TB Suivi : charges + alertes

| | |
|---|---|
| Quoi | Tableau de bord : KPIs **Charges fournisseurs** (reste / payé période / répartition Orange·EDM·Loyer) · zone **À traiter** (retard, bientôt dues ≤7 j, dettes clients) · différenciation visuelle vs Factures clients |
| Pourquoi | Vision trésorerie complète + priorisation paiement fournisseurs |
| Fichiers | `dashboard-stats.ts`, `dashboard-load.ts`, `tableau-de-bord/page.tsx`, `DASHBOARD-KPI.md` |
| Statut doc | `DASHBOARD-KPI` à jour ; guide hub **`draft`** |

### 2026-11-12 — Charges : statuts paiement Direction

| | |
|---|---|
| Quoi | Alignement statuts seed charges (état 2026-11-12) : 3 non payées · 3 PAYEE — **obsolète partiel** : voir entrée 2026-11-17 (sept. CB503620260901 → non payée). Script `fix-suivi-expenses.ts` |
| Pourquoi | Confirmation Direction initiale — corrigée ensuite pour Orange sept. |
| Fichiers | `expense-seed-data.ts`, `scripts/fix-suivi-expenses.ts`, `DECISIONS-SEED` §11, `INVENTAIRE` §12 |
| Statut doc | Inventaire / décisions mis à jour ; guide hub reste **`draft`** |

### 2026-11-12 — Suivi Charges (factures internes / fournisseurs)

| | |
|---|---|
| Quoi | Module **Charges** distinct des **Factures clients** : table `sv_expense_invoices`, liste paginée + filtres type/payé, fiche + historique fournisseur, create `/nouveau` + upload GED, seed OCR 6 PDF, permissions `sv.expenses.*`, décision **J** |
| Pourquoi | Suivre Orange / EDM / loyer (payé-impayé) sans polluer le listing clients |
| Fichiers | `prisma/schema` + migration `20261112170000_sv_expense_invoices`, `src/app/(app)/suivi/charges/**`, `actions/suivi/expenses.ts`, `expense-seed-data.ts`, `ged.ts`, `modules.ts`, `DECISIONS-SEED` §11, `INVENTAIRE` §12, `SPEC` |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — ajouter parcours Charges / différenciation Factures clients |
| Routes | `/suivi/charges` · `/suivi/charges/nouveau` · `/suivi/charges/[id]` · GED `08_SUIVI_TAMPON/charges/…` |

### 2026-11-12 — Listes Suivi : pagination + recherche + filtres

| | |
|---|---|
| Quoi | Alignement Commercial : clients / factures / mouvements / stocks — `ListSearchForm`, filtres URL, tri `SortableTh`, pagination serveur (`DEFAULT_PAGE_SIZE`) ; règle `.cursor/rules/list-pagination-search.mdc` renforcée (`alwaysApply` + filtres métier) |
| Pourquoi | Tableaux Suivi dumpaient tout (take 200/800 ou findMany sans page) — non conforme à la règle plateforme listes |
| Fichiers | `list-pagination-search.mdc`, `src/app/(app)/suivi/{clients,factures,mouvements,stocks}/page.tsx`, `src/components/suivi/*-toolbar.tsx`, `list-filter-chip.tsx` |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — mentionner barre recherche / filtres / pagination sur chaque liste |
| Routes | `/suivi/clients` · `/suivi/factures` · `/suivi/mouvements` · `/suivi/stocks` |
| Exception | `/suivi/comptes` = 2 cartes fixes (pas listing croissant) ; micro-listes fiche inchangées |

### 2026-11-12 — Suivi TB : filtres redesign + français UI

| | |
|---|---|
| Quoi | Barre filtres TB alignée CRM (segment + stepper date + menus Compte/Catégorie sans pastille « Tous ») ; chasse anglais/jargon UI Suivi (run-rate → Estimation mensuelle, OPS retiré, Hub → Menu, remix → française, badges Entrée/Sortie) |
| Pourquoi | Filtres trop lourds / confus ; Direction non-tech ne doit voir que du français simple |
| Fichiers | `dashboard-filters.tsx`, `tableau-de-bord/page.tsx`, charts, hub cards, mouvements, factures, error, `DASHBOARD-KPI.md` |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — revalider libellés TB / factures / mouvements |
| Routes | `/suivi/tableau-de-bord` · `/suivi/mouvements` · `/suivi/factures` |

### 2026-11-12 — Suivi Tableau de bord (pilotage budgets)

| | |
|---|---|
| Quoi | Page `/suivi/tableau-de-bord` : soldes comptes post-bascule, sorties/entrées d’activité, répartition catégories, estimation mensuelle, comparatif N vs N−1, factures/reste dû, top débiteurs ; filtres URL ; charts recharts ; liens listes filtrées |
| Pourquoi | Direction doit voir dépenses jour/semaine/mois/année avant de voter des budgets |
| Fichiers | `src/app/(app)/suivi/tableau-de-bord/**`, `src/lib/suivi/dashboard-*.ts`, `categories.ts`, `dashboard-charts/filters`, nav/modules, `mouvements` filtres URL, `docs/specs/suivi-tampon/DASHBOARD-KPI.md` |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — ajouter étape TB ; doc indicateurs `DASHBOARD-KPI.md` |
| Routes | `/suivi/tableau-de-bord` · filtres `periode`/`compte`/`categorie` · `/suivi/mouvements?…` |
| Droits | `sv.access` + sections `sv.accounts|movements|invoices|clients.view` |

### 2026-11-12 — Suivi Comptes : bascule Direction (I)

| | |
|---|---|
| Quoi | Soldes d’ouverture Direction **145 000** (physique) / **204 815** (banque) au **12/11/2026 début de journée** ; historique pre-bascule archivé (`countsTowardBalance=false`) ; UI « Solde au 12/11/2026 » + sections courants / archivés ; script `fix-suivi-accounts-baseline.ts` |
| Pourquoi | Passé seed/miroirs incomplet → soldes négatifs artificiels ; Direction fixe une nouvelle base traçable |
| Fichiers | migration `sv_accounts` baseline + `countsTowardBalance`, `src/lib/suivi/accounts.ts`, `src/app/(app)/suivi/comptes/**`, actions mouvements/comptes/factures, `seed-suivi`, `DECISIONS-SEED.md` §10 |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — vérifier libellés solde / archive sur `/suivi/comptes` |
| Routes | `/suivi/comptes` · `/suivi/comptes/[id]` (inchangées) |
| Droits | `sv.accounts.view` / `sv.accounts.manage` (inchangés) |

### 2026-11-11 — Suivi Stocks : CRUD articles + inventaire Direction (H)

| | |
|---|---|
| Quoi | CRUD complet articles `/suivi/stocks` (liste type Commercial, `/nouveau`, fiche, `/edit`, archive soft, mouvements IN/OUT/ADJUST) ; seed aligné **18 articles** confirmation Direction ; Excel hors liste → `archivedAt` ; script `fix-suivi-stocks.ts` |
| Pourquoi | Snapshot lecture insuffisant ; inventaire Excel obsolète vs quantités Direction |
| Fichiers | `src/app/(app)/suivi/stocks/**`, `src/actions/suivi/stock.ts`, `src/components/suivi/stock-*.tsx`, `src/lib/suivi/stock.ts`, `seed-data` / `seed-suivi`, migration `archivedAt`, `docs/specs/suivi-tampon/DECISIONS-SEED.md` §9 |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — parcours Stocks (créer / ajuster / archiver) à valider terrain |
| Routes | `/suivi/stocks` · `/suivi/stocks/nouveau` · `/suivi/stocks/[id]` · `/suivi/stocks/[id]/edit` · `/suivi/stocks/mouvements/nouveau` |
| Droits | `sv.stock.view` / `sv.stock.manage` (inchangés) |

### 2026-11-10 — Suivi : Comptes + clients renforcés + anti-UI-native + GED preview

| | |
|---|---|
| Quoi | Sous-menu **Comptes** (physique / banque) ; crédit/débit/transfert ; soldes via `sv_cash_movements.accountId` ; clients liste+fiche renforcés (actions, identité, paiements inline) ; remplacement `<select>` Suivi par `ChoiceCards` / `OptionPickerSingle` ; modal GED : message clair DOCX/Office + CTA Télécharger / Nouvel onglet |
| Pourquoi | Direction doit suivre caisse & banque sans double saisie ; clients incomplets vs Commercial ; zéro UI native navigateur sur Suivi ; DOCX ne doit plus ouvrir un modal vide |
| Fichiers | `sv_accounts` migration, `src/app/(app)/suivi/comptes/**`, `src/actions/suivi/accounts.ts`, `src/lib/suivi/accounts.ts`, clients/mouvements/stock forms, `ged-preview-modal.tsx`, `docs/specs/suivi-tampon/*`, `tasks/suivi-tampon/todo.md` |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — parcours Comptes + anti-natif à valider terrain |
| Checklist anti-natif | Pas de `<select>` / `alert` / `confirm` / `prompt` sous `src/**/suivi/**` ni `src/components/suivi/**` — Select = ChoiceCards/OptionPicker ; confirm = `useConfirm` / Dialog MSK |

### 2026-11-10 — Suivi Task 14 : GED contrats + factures

| | |
|---|---|
| Quoi | Upload seed inventaire → `Document` sous `/{year}/08_SUIVI_TAMPON/clients/{SV_…}/Contrats\|Factures` ; `DocumentLink` `sv_client` / `sv_contract` / `sv_invoice` ; `gedDocumentId` sur meta contrats ; UI **Voir** / **Télécharger** (`SvGedDocActions`) sur fiche client + fiche facture |
| Pourquoi | SPEC : contrats & factures GED visibles, réutiliser moteur GED existant (pas de 2ᵉ GED) |
| Fichiers | `src/lib/suivi/ged.ts`, `seed-ged.ts`, `ged-resolve.test.ts`, `prisma/seed-suivi.ts`, `src/components/suivi/ged-doc-actions.tsx`, fiches `suivi/clients/[id]` + `suivi/factures/[id]`, `tasks/suivi-tampon/*` |
| Statut doc | Guide `sv-hub-naviguer` reste **`draft`** — ajouter étapes « ouvrir contrat/facture GED » après smoke Direction (`ged.browse`) |

### 2026-11-10 — Module Suivi (tampon) `/suivi` — fondations + piliers V1

| | |
|---|---|
| Quoi | Module isolé Clients / Factures (remix) / Mouvements / Stocks ; seed inventaire ; permissions `sv.*` (Direction / Admin plateforme) |
| Pourquoi | Remplacer Excel manuels le temps des modules métier « vrais » |
| Fichiers | `src/app/(app)/suivi/**`, `src/components/suivi/**`, `src/actions/suivi/**`, `src/lib/suivi/**`, `prisma/seed-suivi.ts`, `docs/specs/suivi-tampon/**` |
| Statut doc | Guide parcours **`draft`** — chemins UI à valider terrain ; pas de boutons inventés au-delà du code livré |

### 2026-11-09 — Ownership Comptabilité : factures/paiements + gestion devis (mandat ownership)

- **Pourquoi** : facturation, paiements et encaissements devaient être possédés par **Comptabilité** (UX + droits), pas par Commercial ; les devis restent une création **Commercial limitée** mais doivent aussi être **gérables par la Comptabilité** (accept/refuser, convertir en facture).
- **Quoi** :
  - **Routes** : nouvelle maison `/comptabilite/factures` (liste) + `/comptabilite/factures/[id]` (détail, mêmes actions Émettre/PDF/Paiement/Proposer VE) — reprise à l’identique du contenu `/commercial/factures/**` (déplacé, pas dupliqué). Anciennes URLs `/commercial/factures` et `/commercial/factures/[id]` deviennent des **redirects** (`redirect()`) vers les nouvelles — aucun 404 sur liens/favoris existants, actions serveur (`commercial.ts`, `invoices-contract.ts`, `comptabilite.ts`) et tous les liens internes (fiche client commercial/compta, fiche contrat, fiche prospect, fiche devis, à comptabiliser, écriture liée) repointés vers `/comptabilite/factures/[id]`.
  - **Devis** : reste à `/commercial/devis` (dual-ownership, pas de fork d’URL — un seul composant, pas de twin UI) ; gate d’accès à la fiche devis élargi (`com.access` **OU** `com.devis.*` **OU** `cpt.access`) pour que la Comptabilité y accède sans `com.access`. Entrée dédiée **« Devis »** ajoutée au hub `/comptabilite` (lien direct). Nouvelle section **« Devis »** sur le compte client comptable (`/comptabilite/clients/[id]`) avec lien direct vers chaque devis.
  - **RBAC** (`src/lib/rbac/catalog.ts`) :
    - Packs **`comptable`** et **`admin_compta`** gagnent : `com.clients.view_own`, `com.clients.manage`, `com.catalogue.view`, `com.devis.create`, `com.devis.edit_own`, `com.devis.send`, `com.devis.accept_reject`, `com.factures.create`, `com.factures.issue`, `com.paiements.record`.
    - Packs **`commercial`** et **`admin_crm`** **perdent** `com.factures.create` / `com.factures.issue` / `com.paiements.record` (ownership Comptabilité) — conservent devis limité (create/edit_own/send/accept_reject) + contrats.
    - **Direction** et **Admin plateforme** : **aucun changement** (gardent tout, pas de lock-out).
  - **Scope** (`src/lib/commercial/scope.ts`) : `comVisibility()` renvoie désormais `"global"` aussi pour `cpt.access` (comme Direction/`com.reports.view`) — la Comptabilité voit/gère **tous** les clients COM, devis, factures (pas le périmètre équipe commerciale). Ce fix central fait fonctionner sans autre changement toutes les actions existantes (`createQuoteAction`, `updateQuoteStatusAction`, `createInvoiceFromQuoteAction`, `issueInvoiceAction`, `recordPaymentAction`, génération PDF).
  - **Nav/IA** : sous-nav Commercial (`lib/commercial/nav.ts`) retire l’entrée **Factures** (garde Devis) ; carte **Factures** retirée du hub Commercial (`lib/commercial/modules.ts`) ; hub Comptabilité (`comptabilite/page.tsx`) gagne les cartes **Factures** et **Devis**.
- **Fichiers** : `src/lib/rbac/catalog.ts`, `src/lib/commercial/scope.ts`, `src/app/(app)/comptabilite/factures/**` (nouveau), `src/app/(app)/commercial/factures/**` (redirects), `src/app/(app)/commercial/devis/[id]/page.tsx`, `src/app/(app)/comptabilite/page.tsx`, `src/app/(app)/comptabilite/clients/[id]/page.tsx`, `src/app/(app)/comptabilite/a-comptabiliser/page.tsx`, `src/app/(app)/comptabilite/ecritures/[id]/page.tsx`, `src/app/(app)/commercial/clients/[id]/page.tsx`, `src/app/(app)/commercial/contrats/[id]/page.tsx`, `src/app/(app)/crm/prospects/[id]/page.tsx`, `src/actions/commercial.ts`, `src/actions/invoices-contract.ts`, `src/actions/comptabilite.ts`, `src/lib/commercial/nav.ts`, `src/lib/commercial/modules.ts`, `src/lib/commercial/gates.test.ts`.
- **Déployer** : les permissions de packs sont **seedées en base** (`permission_pack` / `pack_permission`) — `PACK_PERMISSIONS` seul (code) ne suffit pas. **`npm run db:seed` doit être exécuté** après ce lot pour propager les nouveaux droits comptable/admin_compta/commercial/admin_crm (idempotent, ne touche **jamais** les mots de passe Auth de comptes `ACTIVE` — `auth-password-safety.mdc`). Non exécuté dans cette session (accès DB/Supabase non confirmé en sandbox) — à lancer par un humain ou en CI avant mise en prod effective des droits.
- **Tests** : `npx tsc --noEmit` ✓ ; `npm run test:rbac-labels` ✓ ; `npm run test:nav` ✓ ; `npm run test:com-docs` (gates/totals/quote-transitions/floor-price/billing/pdf-contract) ✓.
- **Statut doc** : `com-hub-naviguer` reste `outdated` (hub Commercial a perdu la carte Factures — à reprendre avec les captures) ; `com-clients-equipe-historique` reste `draft` ; pas de guide publié dédié devis/factures à ce jour (dette déjà ouverte §6) — rien à repasser `validated` prématurément. `docs/manuels/06-commercial.md` et `docs/manuels/08-comptabilite.md`(si présent) à mettre à jour avec les nouvelles routes (voir dette §6).

### 2026-11-09 — Comptabilité : « Clients » remplace « Créances clients »

- **Pourquoi** : aligner la vue comptable sur la complétude Commercial/Prospects (recherche, filtres, tri, pagination) et donner à chaque client un vrai **compte client comptable**, distinct de la fiche commerciale, au lieu d’un simple état de créances.
- **Quoi** : nouvelle route `/comptabilite/clients` (liste : nom, suivi par, facturé, payé, solde, retard, statut, échéance — recherche + filtre statut Ouvert/Soldé/En retard + tri colonnes + pagination, ligne entièrement cliquable) ; `/comptabilite/clients/[id]` = compte client (KPI soldes, balance âgée 0-30/31-60/61-90/90+, factures avec filtre payé/non payé/en attente, paiements, historique mouvements factures+paiements+avoirs) avec lien secondaire vers la fiche commerciale `/commercial/clients/[id]` (inchangée) ; retour intelligent (`PageHeader backHref` avec `?from=list` + `q`/`statut`/`sort`/`dir`/`page` préservés) ; nav hub Comptabilité mis à jour (libellé « Clients ») ; `/comptabilite/creances` conservée en redirection vers `?statut=OUVERT,RETARD` — pas de 404 sur les liens/favoris existants.
- **Fichiers** : `src/app/(app)/comptabilite/clients/**`, `src/app/(app)/comptabilite/creances/page.tsx`, `src/app/(app)/comptabilite/page.tsx`, `src/lib/comptabilite/client-accounts.ts` (+ test), `src/lib/comptabilite/load-client-accounts.ts`, `src/components/comptabilite/clients-filter-modal.tsx`, `src/components/ui/badge.tsx` (export `BadgeTone`).
- **Statut doc** : module `comptabilite` reste `stub` (aucun guide publié) — rien à repasser `outdated` ; à prioriser lors du prochain lot Comptabilité : guide « Comprendre un compte client ».

### 2026-11-09 — Docs sensibles hors GitHub (locaux conservés)

- **Pourquoi** : contrats nominatifs, paie, CRM Excel, devis/factures clients, CDC et CR Direction ne doivent **jamais** être sur GitHub — mais restent des **références métier locales** utiles.
- **Quoi** : **untrack** (`git rm` / retrait du tracking) + `.gitignore` élargi — **pas** de suppression volontaire du working tree ; libellés `templateRef` / inventaires / phases = « hors dépôt Git / local only » ; scripts CRM acceptent `CRM_XLSX_PATH`.
- **Fichiers** : `.gitignore`, `prisma/seed.ts`, `docs/commercial/*`, `docs/phases/*`, `README.md`, scripts CRM, ce suivi.
- **Statut doc** : chemins PDF/XLSX listés = copies **locales** (gitignorées), pas des liens repo.

### 2026-11-09 — Gabarits : crash P2023, composition PDF, fiches détail

- **Pourquoi** : prod Réf. `3177752238` = `P2023` `CONTRAT_COMMERCIAL` (migrate preview/seed avant client Prisma prod) ; table « Composition commerciale retenue » mal alignée / filet parasite ; module sans fiche dédiée.
- **Quoi** :
  - Crash résolu dès déploiement `3772129` (enum + client) ; seed `contrat_commercial_msk` requis si ligne absente.
  - `generateContractPdf` : bloc composition atomique (wrap libellés, QTE/MONTANT à droite) ; `table()` anti en-tête orphelin.
  - Admin : sections Commercial/RH + **fiche** `/administration/gabarits/[id]` (slots, réf. métier hors dépôt, PDF démo, historique GED) ; bouton démo pending/aperçu.
- **Fichiers** : `commercial.ts`, `contract.test.ts`, `gabarits/**`, `generate-demo-pdf.tsx`, `lib/templates/labels.ts`, ce suivi.
- **Statut doc** : à revalider — liste → fiche → PDF démo → aperçu composition.

### 2026-11-09 — Gabarits admin : sections Commercial / RH + libellés contrats distincts

- **Pourquoi** : grille / liste plate mélangeait devis, facture et contrats RH — « Contrat de prestation » vs « Contrat client commercial » se lisaient comme un doublon.
- **Quoi** :
  - `/administration/gabarits` : sections **Commercial** puis **RH** (cartes) ; ordre Devis → Facture → Contrat client ; RH Travail → Stage → Prestataire → Attestation → Règlement → Solde → Paie.
  - Seed `name` : « Contrat client (commercial) MSK » / « Contrat prestataire (RH) MSK » ; description carte = but du générateur (`generateContractPdf` vs `generateContractPrestaPdf`).
  - Badges Commercial blue / RH ink ; helpers `src/lib/templates/labels.ts` ; `loading.tsx` segment.
- **Fichiers** : `administration/gabarits/page.tsx`, `loading.tsx`, `lib/templates/labels.ts`, `prisma/seed.ts`, ce suivi.
- **Statut doc** : UX admin clarifiée — `npm run db:seed` pour propager les `name` (upsert). Les deux gabarits restent (générateurs distincts).

### 2026-11-09 — Création devis : stepper plateforme + porte page (plus de modal)

- **Pourquoi** : formulaire devis mono-écran + checkbox déplacement + modal XL prospect — écart vs règles `forms-stepper` / wizard client / list-create.
- **Quoi** :
  - `QuoteCreateForm` : `FormSteps` Client → Cadre → Composition → Récap (crayons) ; client via `OptionPickerSingle` ; **+ Déplacement** = ligne `OPS-DEPL*` (plus de checkbox) ; totaux = toutes les lignes présentes.
  - CTA prospect **Créer un devis** : draft client puis `router.push` `/commercial/devis/nouveau?opportunityId=&clientId=` — PDF sur la fiche devis.
  - `createQuoteAction` : `includeTravel` dérivé des lignes ; plus de `stayOnPage` modal.
- **Fichiers** : `quote-form.tsx`, `prospect-quote-cta.tsx`, `devis/nouveau/page.tsx`, `commercial.ts`, `totals.ts`, manuels 05/06, `RECAP-TEST-CLIENT-CONTRAT.md`.
- **Statut doc** : manuels commercial/CRM mis à jour ; guide devis gel Direction inchangé.

### 2026-11-09 — Gabarit démo contrat client commercial (= `generateContractPdf`)

- **Pourquoi** : le PDF métier `/commercial/contrats` et le mode démo Gabarits doivent partager le **même** layout ; seul `contrat_presta_msk` (RH, rôles inversés) existait en admin.
- **Quoi** : `TemplateType.CONTRAT_COMMERCIAL` + seed `contrat_commercial_msk` ; `generateDemoPdfAction` appelle `generateContractPdf` avec datas démo (Boutique Awa / RS Pro + déplacement).
- **Fichiers** : `prisma/schema.prisma`, migration `20261109140000_…`, `prisma/seed.ts`, `src/actions/templates.ts`, `administration/gabarits/page.tsx`.
- **Statut doc** : gabarit admin — à valider via « Générer PDF démo » après seed.

### 2026-11-09 — PDF contrat commercial : en-tête / parties / pied alignés référence MSK

- **Pourquoi** : `MSK-CONTRAT-2026-001` repris du layout devis (`| CONTRAT - N°` à droite) — logo non centré, pas de tagline, méta flottantes, parties en colonnes libres, écart fort vs `docs/MODELE CONTRAT GESTION DES RESEAUX SOCIAUX`.
- **Quoi** : `generateContractPdf` — logo + tagline centrés, filet pointillé bleu, titre « CONTRAT DE PRESTATION… » / « CONTRAT D'ENGAGEMENT », tableau méta (date / durée / droit), tableaux LE PRESTATAIRE / LE CLIENT (libellé | valeur), pied pointillé + bloc adresse/NIF/tél, en-tête de continuation page 2+.
- **Fichiers** : `src/lib/pdf/commercial.ts`, `src/lib/pdf/contract.test.ts`.
- **Tests** : `npm run test:pdf-contract` (via `contract.test.ts`) OK.
- **Statut doc** : pas de guide parcours UI changé ; dette « accents articles corps » partiellement ouverte (en-tête/parties accentués ; articles 1–13 encore ASCII historiques).

### 2026-11-09 — Wizard « Transformer en client » UX (identité figée, composition, récap)

- **Pourquoi** : conversion terrain trop fragile — nom/contact éditables hors CRM, source non reprise, `<select>` natif catalogue, checkbox déplacement sans prix, récap pauvre, lien « Annuler et revenir » redondant.
- **Quoi** :
  - Depuis prospect : identité + contact **lecture seule** + lien édition fiche CRM ; source / notes préremplies (`deal.source`).
  - Composition : `OptionPickerSingle` (source, devis, catalogue) ; **+ Déplacement** = ligne `OPS-DEPL*` tarifée (`travel-offer.ts`) ; badge déplacement ; plus de checkbox.
  - Devis : même picker catalogue + ligne déplacement catalogue (plus de 15 000 hardcodé).
  - Récap fiche + crayons ; `returnToRecap` → Continuer/Retour reviennent au récap ; suppression « Annuler et revenir ».
- **Fichiers** : `client-wizard-form.tsx`, `clients/nouveau/page.tsx`, `quote-form.tsx`, `travel-offer.ts` (+ test), devis/prospects loaders, guide `crm-transformer-client`, manuels / SUIVI.
- **Statut doc** : `crm-transformer-client` → `to_validate` (revalider terrain).

### 2026-11-09 — Transformer en client sans passage forcé par Intéressé

- **Pourquoi** : cas terrain fréquent (connaissance / recommandation qui décide de signer) — obliger À contacter → relance → Intéressé → Transformer bloquait inutilement la conversion.
- **Quoi** : `canTransformProspectToClient` (hors **Perdu** uniquement) partagé UI + serveur (`prospect-quote-cta`, `createClientWizardAction`, `convertOpportunityToClientAction`, page `/commercial/clients/nouveau?opportunityId=`). **Créer un devis** reste gated sur **Intéressé**. Guide `crm-transformer-client` + manuel CRM mis à jour.
- **Fichiers** : `src/lib/crm/guide-rules.ts` (+ test), `src/components/crm/prospect-quote-cta.tsx`, `src/actions/client-wizard.ts`, `src/actions/commercial.ts`, `src/app/(app)/commercial/clients/nouveau/page.tsx`, `src/app/(app)/crm/prospects/[id]/page.tsx`, `src/lib/guides/content/commercial.ts`, `docs/manuels/05-crm.md`.
- **Statut doc** : `crm-transformer-client` → `to_validate` (assouplissement à revalider terrain).

### 2026-11-09 — Changer le statut : option Client retirée (Q1)

- **Pourquoi** : le modal « Changer le statut » proposait encore **Client** alors que la conversion est l’acte délibéré du CTA **Transformer en client** (stepper) — double porte confuse pour le terrain.
- **Quoi** :
  - UI `StageForm` : liste = `STAGE_CHANGE_ORDER` (sans `GAGNE`) + bandeau renvoyant vers « Transformer en client » ; submit bloqué si le statut courant reste Client sans autre choix.
  - Serveur `updateOpportunityStageAction` : passage **vers** `GAGNE` toujours refusé (plus seulement « sans ComClient ») — message explicite.
  - Constant `STAGE_CHANGE_ORDER` dans `src/lib/crm/labels.ts` ; manuel `05-crm.md` + checklist `RECAP-TEST-CLIENT-CONTRAT.md` scénario I mis à jour.
- **Fichiers** : `src/lib/crm/labels.ts`, `src/components/crm/stage-form.tsx`, `src/actions/crm.ts`, `docs/manuels/05-crm.md`, `docs/commercial/RECAP-TEST-CLIENT-CONTRAT.md`.
- **Statut doc** : `crm-transformer-client` reste `to_validate` ; dette « guidage inline picker Gagné » du 2026-11-06 **fermée** (option retirée + bandeau, plus fort que le simple message d’erreur).

### 2026-11-08 — Contrats legacy : famille / nature avant génération PDF

- **Pourquoi** : fiche client — contrat `ACTIF` (ex. CTR-202611-0001) sans `family` / `serviceKind` en base (création depuis devis avant champs P4) → échec « Famille / nature de prestation manquante » au clic « Générer le contrat » ; auto-PDF à l’activation silencieux pour les mêmes lignes.
- **Quoi** : inférence catalogue + libellés (`resolveContractPrestation`), persistance à la génération ; `createContractFromQuoteAction` renseigne désormais famille/nature ; sélecteur compact sur `ContractDocActions` si absent ; action `setContractPrestationAction`.
- **Fichiers** : `src/lib/commercial/contract-prestation.ts`, `src/actions/contracts.ts`, `src/components/commercial/contract-doc-actions.tsx`, fiches client/contrat.
- **Statut doc** : guide commercial contrats/PDF — dette §6 inchangée (`draft`), comportement UI à valider terrain.

### 2026-11-08 — Alignement gabarits/générateurs PDF vs références `docs/` (contrat_presta_msk v3 + RH)

- **Pourquoi** : mandat « aligner tout document généré par la plateforme avec les fichiers de référence `docs/` ». Inventaire croisé **références `docs/` ↔ `DocumentTemplate` (seed) ↔ `generate*Pdf`** (voir §9 pour la matrice complète) : `contrat_presta_msk` (RH) accusait le plus grand écart documenté (`docs/commercial/COMPARAISON-CONTRAT-PRESTA-MSK-v2.md`, 2026-11-08 matin) ; les PDF RH (contrat travail/stage, attestation, solde, règlement, fiche de paie) avaient perdu leurs accents français au fil des itérations successives alors que les documents de référence réels (`docs/Contrat de Travail Guiro...pdf`, `docs/Solde de tout compte...pdf`, etc. — ce sont d'anciennes générations de la plateforme elle-même) les ont bien.
- **Quoi** :
  - **`contrat_presta_msk` → v3** (`prisma/seed.ts` + `generateContractPrestaPdf` dans `src/lib/pdf/rh.ts`) : passe de 9 à **13 articles** + **3 tableaux** (méta date d'effet/durée/droit applicable, Parties Client/Prestataire avec e-mail/téléphone) — ajoute Obligations Prestataire **et** Client, confidentialité rendue réciproque, clause « effets de la résiliation », notification d'incident (données personnelles), exclusions de responsabilité, avenant écrit + divisibilité, mention « Lu et approuvé » imprimée. Écarts non transposés (grille d'offres packagées, bon de commande, process de validation contenus) **documentés comme adaptation volontaire** au contexte RH individuel (pas un oubli) — détail complet dans le comparatif mis à jour.
  - **Accents français restaurés** partout : `src/lib/company.ts` (tagline, forme juridique, titre gérant, adresse) + tout `src/lib/pdf/rh.ts` (contrat travail, stage, presta, attestation, solde, règlement, fiche de paie). Correctif transverse `src/lib/pdf/winansi.ts` : la ligature `œ/Œ` n'était pas gérée par `toWinAnsi()` (hors plage encodée) → décomposition sûre ajoutée (`œ`→`oe`).
  - **Contrat de travail / stage** (`generateContractTravailPdf`/`generateContractStagePdf`) : articles légaux invariants ajoutés (texte reprenant le modèle MSK réel) — Congés payés + Sécurité sociale INPS/CANAM (travail uniquement), Matériel et outils, Discipline et sanctions, Achats de logiciels, Résiliation du contrat, Dispositions générales. Volontairement non repris : avantages en nature détaillés, télétravail hebdomadaire fixe, prime de 13ᵉ mois — relèvent d'une politique par poste, pas du socle contractuel générique.
  - **Fiche de paie** (`generateFichePaiePdf`) : le salaire brut est désormais **reconstitué par gross-up** du net contractuel (taux 26,56 % identique au modèle réel) au lieu d'assimiler brut = net — vérifié chiffre pour chiffre contre `docs/Fiche de Paie de Guiro...pdf` (165 000 F net → 224 673 F brut, 59 673 F de cotisations, taux horaires 1 296/952 F). Toujours « document indicatif » (mention conservée, Phase 5 Paie/INPS finalisera l'officiel).
  - **Règlement intérieur** (`generateReglementInterieurPdf`) : résumé enrichi aux 6 chapitres réels (`docs/Document – Règlement intérieur – Fatoumata.pdf`, Version 1.0 — 2025, Code du travail malien + OHADA) + accusé de réception reformulé. Le document intégral (22 articles, ~10 pages) **reste un document source géré séparément** (GED/intranet) — non reproduit intégralement dans le PDF généré dynamiquement (hors scope raisonnable, cf. §9).
  - **Attestation de stage / Solde de tout compte** : phrases de qualification (assiduité, professionnalisme) et ordre des paragraphes alignés sur les références réelles.
  - **Pied de page RH** : mention de classification « PUBLIC - MSKCREATION » ajoutée (présente sur les 5 pages du PDF de référence presta).
  - **Commercial (devis/factures `generateCommercialPdf`, contrats A/B `generateContractPdf`)** : vérifiés contre `docs/DEVIS HOTEL RESIDENCE LES COLONNES.docx`, `docs/FACTURE ECOSOL...docx`, `docs/DEVIS-2 PROSPERITY...docx` — structure déjà alignée (émetteur/client, objet/mission, table HT/TVA/TTC par ligne, conditions, signature) depuis le lot du 2026-11-06 ; `npm run test:pdf-contract` non régressé. Écarts mineurs non implémentés (assumés, pas bloquants) : pas de tableau comparatif d'offres (STANDARD/PRO/PREMIUM) rendu dans le devis générique, pas de ligne « solde reporté » pour la facturation récurrente avec arriéré — ce sont des scénarios de collatéral commercial spécifiques, pas des éléments structurels manquants au gabarit.
- **Seed** : `npm run db:seed` exécuté en production (Supabase) — comptes `ACTIVE` protégés (`⛔ m.diarra@...`, `⛔ a.boussari@...`, `⛔ a.guiro@...` → « MDP Auth NON modifié »), conforme `auth-password-safety.mdc`. `contrat_presta_msk` confirmé en base à `version: 3`.
- **Fichiers** : `src/lib/company.ts`, `src/lib/pdf/rh.ts`, `src/lib/pdf/rh.test.ts`, `src/lib/pdf/winansi.ts`, `prisma/seed.ts`, `docs/commercial/COMPARAISON-CONTRAT-PRESTA-MSK-v2.md` (§6/§9 mis à jour).
- **Tests** : `npm run test:pdf-rh` étendu (13 articles + 3 tableaux presta, confidentialité réciproque, 9 articles travail/stage additionnels, montants fiche de paie 224 673/59 673/165 000/1 296/952 F) ✓ 8 PDF OK ; `npm run test:pdf-contract` ✓ non régressé ; `npx tsc --noEmit` ✓ ; `npm run lint` ✓ (aucun nouveau warning) ; `npm run build` ✓ (103 pages).
- **Résiduel / dette (gap connu, honnête)** : règlement intérieur intégral (22 articles) non reproduit dans le générateur dynamique (voir ci-dessus) ; tableau d'offres packagées et « solde reporté » absents du générateur devis/facture générique ; champs « Département »/« État civil » du bulletin de paie officiel non repris (absents de `RhPersonInput`, nécessiteraient une évolution du modèle RH — Phase 5 Paie).

### 2026-11-08 — Fiche client : document contrat auto + raccourcis GED, attribution du suivi en modal

- **Pourquoi** : retour utilisateur sur `/commercial/clients/[id]` — (1) un contrat existant laissait l'utilisateur sans PDF, seul chemin = bouton « Générer PDF » sur la fiche contrat, rien sur la fiche client ; (2) l'attribution du suivi utilisait un `<select>` natif disgracieux, hors charte produit (pattern Commercial de référence = modal + picker, voir `AssignProspectForm`).
- **Quoi** :
  - **A — Document contrat** : `generateContractPdfAction` refactorée en cœur partagé `generateContractPdfCore(actor, teamIds, contractId)` — même idempotence `gedDocumentId`, **aucune réécriture** du générateur `generateContractPdf` ni de `src/lib/pdf/*` (autre lot en cours sur ces fichiers, prudence respectée). `setContractStatusAction` appelle désormais ce cœur **automatiquement à la 1ʳᵉ activation** (BROUILLON → ACTIF = acte de signature) si le PDF n'existe pas déjà — best-effort : une famille/prestation manquante n'empêche pas l'activation, la génération manuelle reste disponible. Nouveau composant `ContractDocActions` (fiche contrat `/commercial/contrats/[id]` + chips contrat sur la fiche client) : CTA « Générer le contrat » **uniquement si le document manque** (jamais de CTA de génération primaire une fois le document présent) ; une fois généré → **Voir** (aperçu modal `GedPreviewModal`, pattern GED existant réutilisé), **Télécharger** (`DocDownloadButton` existant), **Partager** (URL signée GED copiée dans le presse-papiers). Ancien bouton seul `ContractPdfAction` + miniature isolée retirés de la fiche contrat (remplacés par `ContractDocActions`) ; fichier `src/components/commercial/contract-pdf-action.tsx` supprimé (plus référencé nulle part).
  - **B — Attribution du suivi client** : `ClientReassignForm` reconstruit en **modal + étapes** (`FormSteps` : Nouveau suivi → Confirmation) avec picker collaborateur `OptionPickerSingle` (recherche si > 8 collaborateurs) au lieu du `<select>` natif. Historique (`ComClientEvent` / `OWNER_CHANGED`) et `writeAudit` **inchangés côté serveur** (`reassignClientOwnerAction` non modifié) — même comportement métier, UI alignée sur `AssignProspectForm`.
- **Hypothèse assumée (Partager)** : pas de fonctionnalité de partage externe (lien public, OAuth) existante côté plateforme → « Partager » copie l'URL signée GED (même mécanisme que Voir/Télécharger), valable temporairement. À confirmer si Direction attend un vrai lien partageable avec expiration affichée (voir dette §6).
- **Fichiers** : `src/actions/contracts.ts`, `src/components/commercial/contract-doc-actions.tsx` (nouveau), `src/components/commercial/client-reassign-form.tsx`, `src/app/(app)/commercial/clients/[id]/page.tsx`, `src/app/(app)/commercial/contrats/[id]/page.tsx` ; supprimé : `src/components/commercial/contract-pdf-action.tsx`.
- **Vérifié** : `tsc --noEmit` OK, `eslint` ciblé OK, `next build` complet OK (103 pages, routes `/commercial/clients/[id]` et `/commercial/contrats/[id]` incluses). **Pas** de test navigateur réel contre un contrat/document existant en base (prudence — pas d'écriture de test sur la DB dev/prod partagée sans aval explicite, dette déjà ouverte sur `generateContractPdfAction`, complétée ci-dessous).
- **Statut doc** : guide `com-clients-equipe-historique` (`draft`, texte générique « formulaire Nouveau suivi… traces historique + audit ») relu — reste exact, pas de passage `outdated` nécessaire. Aucun guide publié ne décrit le détail des boutons Générer/Voir/Télécharger/Partager — dette mise à jour en §6 au lieu d'un faux `validated`.

### 2026-11-06 — Contrats PDF complets (Articles 1–13 famille A, CDC famille B) + gabarit admin `contrat_presta_msk` v2

- **Pourquoi** : le gabarit admin « Contrat de prestation MSK » (`contrat_presta_msk` · v1, `/administration/gabarits`) générait un PDF démo à 6 articles courts (contrat prestataire indépendant RH), visiblement incomplet au regard des vrais contrats MSK (`docs/CONTRAT DE PRESTATION DE SERVICES.pdf`, `docs/MODELE CONTRAT GESTION DES RESEAUX SOCIAUX (1).pdf`, `docs/02_Contrat d'engagement Application Web.pdf`, `docs/CONTRAT D'ENGAGEMENT.pdf`). Le générateur Commercial `generateContractPdf` (familles A/B, `/commercial/contrats/[id]`) était lui aussi une « fondation » assumée non exhaustive (voir commentaire d'origine, lot P4 ci-dessous) — pas les 13 articles juridiques des modèles réels.
- **Quoi** :
  - **OCR/extraction intégrale** des 4 PDF sources (`pdftotext -layout` pour les 2 extractibles, `pdftoppm` + `tesseract -l fra` pour les 2 scans) pour obtenir le texte exact des articles (pas seulement la structure déjà décrite dans `docs/commercial/ANALYSE-MODELES-CONTRATS.md`).
  - **`generateContractPdf`** (`src/lib/pdf/commercial.ts`) réécrit : famille A (`PRESTATION_ABONNEMENT`) rend désormais les **13 articles** du modèle réseaux sociaux (Objet, Offre souscrite + grille STANDARD/PRO/PREMIUM + prestations complémentaires, Processus de validation et accès, Durée et résiliation 4.1–4.4, Rémunération, Obligations Prestataire, Obligations Client, Propriété intellectuelle, Confidentialité, Données personnelles APDP, Responsabilité/force majeure, Droit applicable et litiges, Signatures) ; famille B (`ENGAGEMENT_CDC`) rend les sections CDC complètes (Contexte, Objectifs, Modules **ou** Structure du site selon `serviceKind`, Fonctionnalités incluses, Rôles & accès si application, Livrables, Planning, Ressources client, Recette, Hors périmètre, Conditions/CGV, Validation). Délais/plafonds (validation 48 h, accès admin 48 h, acompte 50 %, pénalité 1 %/semaine, préavis 30 j, mise en demeure 15 j, confidentialité 5 ans, plafond responsabilité 3 mois, amiable 30 j) = valeurs par défaut du modèle MSK, paramétrables. Variables non alimentées par le dossier ERP → place-holder `---` (jamais une clause silencieusement omise).
  - **`generateContractPrestaPdf`** (`src/lib/pdf/rh.ts`, utilisé par le gabarit admin `contrat_presta_msk`) étendu de 6 à **11 articles** (objet, durée/résiliation, rémunération + pénalité retard, indépendance, propriété intellectuelle, confidentialité 5 ans, données personnelles APDP, responsabilité/force majeure, droit applicable/litiges Bamako, dispositions particulières, signatures) — même socle juridique que les contrats clients, adapté au sens de relation inversé (MSK = Client, personne = Prestataire indépendant).
  - **Gabarit `contrat_presta_msk`** (`prisma/seed.ts`) passé en **v2** (`version: 2`, `structureJson.slots` complet, `ref` pointant le PDF source exact) — le prochain `npx prisma db seed` affichera « v2 » sur `/administration/gabarits` au lieu de « v1 ».
  - **`src/actions/contracts.ts`** : passe désormais `serviceKind`, `contactTitle` (`contactRole` client), `clientRegistryId` (`taxId` client) et un `scope` étendu (superset rétrocompatible : contexte/objectifs/livrables/hors-périmètre existants **+** modules/pages/fonctionnalités/rôles/planning/ressources client/offre packagée optionnels, lus depuis `scopeJson` s'ils existent).
- **Résiduel / dette (gap connu)** : le wizard `ClientWizardForm` (étape Conditions contrat) ne capture encore que contexte/objectifs/livrables/hors-périmètre dans `scopeJson` — les nouveaux champs CDC avancés (modules, pages, rôles, planning détaillé, ressources client, grille d'offre packagée famille A) sont supportés par le générateur PDF (fallback propre en `---` / « à préciser ») mais **pas encore saisissables en UI**. À outiller dans un prochain lot si le besoin se confirme côté commercial.
- **Fichiers** : `src/lib/pdf/commercial.ts`, `src/lib/pdf/rh.ts`, `src/lib/pdf/contract.test.ts`, `src/lib/pdf/rh.test.ts`, `src/actions/contracts.ts`, `prisma/seed.ts`.
- **Tests** : `npm run test:pdf-contract` et `npm run test:pdf-rh` étendus avec extraction de texte (`pdftotext`, dégradation silencieuse si poppler absent) vérifiant la présence de chaque article/section attendu ; `npm run test:com-docs` (gates/totals/quote-transitions/floor-price/billing/pdf-contract) OK ; `npx tsc --noEmit` OK ; `npm run lint` OK (aucun nouveau warning) ; `npx next build` OK.
- **Prudence données** : aucune migration Prisma, aucune réécriture de PDF déjà généré/stocké en GED (`generateContractPdfAction` reste idempotent sur `gedDocumentId`) — seules les **nouvelles** générations bénéficient du corps complet.
- **Statut doc** : pas de guide centre `/guides` dédié au contenu détaillé des contrats PDF à ce jour ; rien à repasser en `outdated` (aucune route/bouton/droit changé, uniquement le corps du document généré).

### 2026-11-09 — Anti-doublon org : moins de faux positifs (scoring)

- **Pourquoi** : saisie « creation client test 1 » bloquait à tort sur « test client Guiro » (~59 %) et « Mali Création S.A » (~54 %) — le Dice à 50 % sur la chaîne brute sur-pondérait des mots génériques / formes juridiques partagés.
- **Quoi** : `scoreOrgNames` ignore formes juridiques & mots vides ; seuil Dice cœur distinctif **0,72** ; Jaccard tokens pour réordonnancement ; sous-ensemble fort (≥ 2 tokens) pour « X Y » ⊂ « X Y Z ». Même moteur côté création client directe.
- **Fichiers** : `src/lib/crm/duplicates.ts`, `src/lib/crm/duplicates.test.ts`, `src/lib/commercial/client-duplicates.ts`, `src/lib/commercial/client-duplicates.test.ts`, `docs/manuels/05-crm.md`.
- **Tests** : `tsx src/lib/crm/duplicates.test.ts` + `client-duplicates.test.ts` OK (cas faux positifs + vrais positifs).
- **Statut doc** : `crm-creer-prospect` reste `to_validate` (comportement anti-doublon affiné, revalider UI) ; manuel CRM aligné.

### 2026-11-06 — Anti-doublon prospect↔client · Relances/compteurs sans « Gagné » · Toolbar fiche prospect

- **Pourquoi** : (1) la création client directe ne détectait que les doublons `ComClient`, pas les prospects CRM proches → risque de fiche client parallèle qui « mélange tout » ; (2) un deal passé **Gagné** restait visible dans Relances / compteurs CRM/Commercial / cron overdue (tâches ouvertes jamais clôturées) alors qu’il n’est plus un prospect ; (3) diagnostic du bug historique Yaye Bah « test yaye » (disparu de Prospects **et** Clients simultanément) ; (4) toolbar de la fiche prospect « vilaine, pas pro » (badges + actions mélangés, 4 CTA bleus en vrac).
- **Quoi** :
  - **A — anti-doublon étendu** : `createClientWizardAction` (chemin création directe, sans `opportunityId`) vérifie désormais aussi les **prospects CRM** proches (`searchOrgDuplicates`, même moteur que la création prospect) après le check `ComClient` existant ; blocage avec lien direct vers la fiche existante (client **ou** prospect). Nouvelle action `findClientWizardDuplicatesAction` + recherche live (debounce, anti-course) sur l’étape Identité du stepper `ClientWizardForm`, avec carte de correspondance et blocage du bouton Continuer — même UX que `prospect-create-form.tsx`.
  - **B — listes/compteurs sans Gagné fantôme** : nouveaux helpers `OPEN_PROSPECT_OPPORTUNITY_FILTER` / `openProspectTaskWhere()` (`src/lib/crm/scope.ts`) appliqués à Relances (`relances-results.tsx`), compteurs `/crm` et `/commercial` (cartes « relances en retard / ouvertes »), et au cron `api/cron/notifications` (digest « relance en retard »). En complément, `updateOpportunityStageAction` et `createClientWizardAction` (chemin conversion) **clôturent désormais les tâches ouvertes** du deal dès le passage en Gagné (même logique que le passage Perdu) pour ne plus laisser d’orphelins.
  - **C — vérif garde P0 + résiduel import** : la garde serveur (commit `735da27`, 2026-11-06 13:41) qui refuse un passage manuel en **Gagné** sans `ComClient` lié est confirmée **live et complète** dans `updateOpportunityStageAction`. Un **chemin résiduel** était cependant resté ouvert : l’**import CSV/Excel** (`applyCrmImport` → `createOneRowNested`) créait directement des deals en `GAGNE` (statut source « CLIENT ✅ ») **sans** `ComClient`, reproduisant le même bug par une autre porte. Fixé : le stage importé est plafonné à `DEVIS_ENVOYE` quand la source est « Client », avec une note CRM explicite et une relance programmée invitant à confirmer via « Transformer en client ».
  - **Diagnostic terrain (lecture seule, aucune écriture)** : requête read-only sur la base partagée → **2 deals orphelins Gagné sans `ComClient`** actuellement en base, tous deux antérieurs à la garde P0 : `Text 1 yaye` (Yaye Bah, `wonAt` 2026-11-06 11:47 — artefact du bug historique rapporté) et `ELVI Creation` (Mathieu Diarra, `wonAt` 2026-10-19 — **prospect potentiellement réel**, à vérifier). **Aucune correction automatique appliquée** (prudence données) : la fiche `/crm/prospects/[id]` de chacun reste accessible directement (non listée, car Gagné filtré des listes) et propose déjà le CTA **Transformer en client** qui complète la conversion sans dupliquer l’historique. Action recommandée côté métier : ouvrir ces deux fiches et soit compléter la conversion (si client réel), soit archiver/supprimer (si test).
  - **D — toolbar fiche prospect réorganisée** (`/crm/prospects/[id]`) : les 5 badges de statut restent dans `PageHeader.actions` ; une nouvelle barre `Surface` dédiée sépare visuellement (gauche) les actions secondaires outline — Modifier, Affecter, Scripts, Planifier un RDV (`ActionLink variant="secondary"`) — de (droite) `ProspectDetailActions`, elle-même scindée par un séparateur vertical en **pipeline** (Changer le statut / Enregistrer une action) et **conversion commerciale** (Transformer en client = seul CTA primaire restant ; Créer un devis repassé en `variant="secondary"`). Toolbar masquée si l’utilisateur n’a aucune action applicable. Fiche client (`/commercial/clients/[id]`) vérifiée déjà conforme (Modifier secondaire + Nouveau devis primaire) — aucun changement nécessaire, utilisée comme référence.
- **Fichiers** : `src/actions/crm.ts`, `src/actions/client-wizard.ts`, `src/components/commercial/client-wizard-form.tsx`, `src/lib/crm/scope.ts` (+ test), `src/lib/crm/import/apply-import.ts`, `src/app/(app)/crm/relances/relances-results.tsx`, `src/app/(app)/crm/page.tsx`, `src/app/(app)/commercial/page.tsx`, `src/app/api/cron/notifications/route.ts`, `src/app/(app)/crm/prospects/[id]/page.tsx`, `src/components/crm/prospect-detail-actions.tsx`, `src/components/crm/prospect-quote-cta.tsx`.
- **Tests** : `npm run test:crm` (dont `scope.test.ts` étendu) ; `npx tsc --noEmit` ; `npm run build` — tous OK.
- **Non fait / dette** : ~~guidage inline picker Gagné~~ → **fermé le 2026-11-09** (option Client retirée du picker + garde serveur stricte). Reste : pas de guide dédié « Créer un client direct » (dette déjà connue §6) — l’anti-doublon prospect y sera à documenter le jour où ce guide existera.
- **Statut doc** : `crm-transformer-client` reste `to_validate` (CTA toujours au même endroit fonctionnel, layout seul a changé) ; pas de nouveau guide requis pour la toolbar (pas de nouvelle route/permission).

### 2026-11-06 — Client/Contrat P1 + P2 + P3 (partiel) : stepper unifié, anti-doublon, contrat honnête

- **Pourquoi** : reprise du plan `docs/commercial/PLAN-CLIENT-CONTRAT.md` après P0 — fermer B4 (orphelins create direct), B5 (copie convert incomplète), B6 (contrat sans vraie signature) et livrer le parcours unique Q2/Q3 (stepper identité→conditions).
- **Quoi** :
  - **Migration P3.1** (`20261106140000_com_contract_family_composition`, appliquée) : enums `ComContractFamily` / `ComServiceKind` / `ComCompositionSource` ; `com_contracts.family|serviceKind|compositionSource|scopeJson|gedDocumentId` ; `ComDocKind.CONTRAT` ; dossier GED client `Contrats`.
  - **P1** : `findClientDuplicateCandidates` (anti-doublon create direct, exact + fuzzy, bloquant) ; convert CRM copie désormais `sector` / `website` / `contactRole` ; fiche client fusionne timeline `ComClientEvent` **+** `CrmActivity` du trail prospect (badges Client/CRM) ; note multi-deals si client déjà rattaché à une autre opportunité.
  - **P2** : parcours unique `createClientWizardAction` (`src/actions/client-wizard.ts`) + UI `ClientWizardForm` (`FormSteps` 6 étapes : Identité → Contact → Origine → Composition → Conditions → Récap). `/commercial/clients/nouveau` accepte `?opportunityId=` (préremplissage identité/contact/devis accepté) ; le CTA « Transformer en client » navigue désormais vers ce même stepper au lieu d’un confirm direct — l’acte délibéré (Q1) est le submit final du récap.
  - **P3.3** : `setContractStatusAction` + `ContractStatusActions` — 1ʳᵉ activation BROUILLON→ACTIF pose `signedAt` (signature explicite, jamais à la création) ; suspendre/reprendre/résilier avec confirmation ; retour à BROUILLON interdit après signature.
  - **P4.3 (anticipé)** : numérotation contrats `MSK-CONTRAT-YYYY-NNN` (séquence annuelle) branchée sur `nextComNumber`.
  - **P4.1/P4.2/P4.4 (foundation génération PDF contrat)** : `generateContractPdf` (`src/lib/pdf/commercial.ts`) — gabarit socle A+B (parties, objet, composition/totaux, conditions, périmètre CDC si famille B, droit applicable, signatures) ; `generateContractPdfAction` (`src/actions/contracts.ts`) génère, uploade en Storage GED (dossier client « Contrats »), crée le `Document` + lien, et pose `gedDocumentId` (idempotent, anti-course via `updateMany` conditionnel) ; bouton `ContractPdfAction` + miniature `DocPdfThumb` câblés sur `/commercial/contrats/[id]`. Signature = tampon/visuel MVP (PNG signature existante si dispo) + date, pas d’e-signature.
- **Fichiers** : `prisma/schema.prisma`, `prisma/migrations/20261106140000_com_contract_family_composition/`, `src/actions/client-wizard.ts`, `src/actions/contracts.ts`, `src/actions/commercial.ts`, `src/components/commercial/client-wizard-form.tsx`, `src/components/commercial/contract-status-actions.tsx`, `src/components/commercial/contract-pdf-action.tsx`, `src/lib/pdf/commercial.ts`, `src/lib/commercial/client-duplicates.ts`, `src/lib/commercial/labels.ts`, `src/lib/commercial/ged-client.ts`, `src/lib/document-numbering/**`, `src/app/(app)/commercial/clients/nouveau/page.tsx`, `src/app/(app)/commercial/contrats/[id]/page.tsx`, `src/app/(app)/commercial/clients/[id]/page.tsx`, `src/components/crm/prospect-quote-cta.tsx`, `src/lib/guides/content/commercial.ts`.
- **Recap test terrain** : [`docs/commercial/RECAP-TEST-CLIENT-CONTRAT.md`](../commercial/RECAP-TEST-CLIENT-CONTRAT.md) — checklist manuelle post-déploiement (P0→P4, routes, invariants, dette).
- **Non fait (reste à faire)** : composition sans picker catalogue avancé (lignes libres + ajout simple depuis offre) ; pas d’annexes CGV/devis jointes au PDF contrat ; rendu `generateContractPdf` vérifié visuellement (PDF rasterisé famille A 1 page / famille B 2 pages, charte + pagination conformes) mais le parcours complet de l’action (`generateContractPdfAction` → Storage + `Document` + `gedDocumentId`) n’a **pas** été rejoué contre un contrat réel en base (prudence DB dev/prod partagée) ni dans le navigateur ; `convertOpportunityToClientAction` reste en code (utilisé par la relance `ensureProspectClientDraftForQuoteAction` / garde GAGNE) mais n’est plus le chemin du CTA transform.
- **Statut doc** : `crm-transformer-client` reste `to_validate` (étapes réécrites pour le stepper, terrain à refaire — y compris le nouveau bouton « Générer PDF » sur la fiche contrat) ; pas encore de guide dédié « Nouveau client direct » (dette, à créer avec le même contenu stepper).

### 2026-11-06 — P0 Client / Contrat (Q1) : devis sans convert CRM implicite · CTA « Transformer en client » · garde GAGNE

- **Pourquoi** : bug B1 — `convertOpportunityToClientAction` (→ GAGNE) avant la modale devis cassait `createQuoteAction` (garde Intéressé) ; la doc et le centre de guides laissaient entendre une convert silencieuse via devis.
- **Quoi** :
  - `ensureProspectClientDraftForQuoteAction` : fiche `ComClient` liée (`crmOrganizationId` / `sourceOpportunityId`) pour ouvrir le devis **sans** passer le deal en GAGNE ; réutilisation si client déjà lié (pas de double création) ; journal CRM + événement client `CREATED`.
  - UI `ProspectQuoteCta` : **Créer un devis** n’appelle plus la convert ; **Transformer en client** visible avec docs dégelés (`COM_DOCS_GATED=false`), confirmation + pending inchangés.
  - `updateOpportunityStageAction` : passage manuel en **GAGNE** refusé sans fiche `ComClient` liée au prospect/org (réduit l’incohérence badge Client sans dossier).
- **Fichiers** : `src/actions/commercial.ts`, `src/components/crm/prospect-quote-cta.tsx`, `src/actions/crm.ts`, `src/lib/guides/content/commercial.ts`, `docs/manuels/05-crm.md`, `docs/manuels/06-commercial.md`
- **Statut doc** : `crm-transformer-client` → `to_validate` ; manuels 05/06 mis à jour ; ce fichier §4.

### 2026-11-06 — Lot CRM/COM : filtres Prospects multi · Rapport 4 KPI période · Clients équipe + traces (Phases 1–6)

Synthèse unique des trois développements parallèles (évite les doublons partiels dans ce fichier).

- **Filtres Prospects (modal + données)**  
  - **Pourquoi** : multi-sélection origines (« sources ») et « Suivi par » (`owners` CSV), roster incluant anciens collabs en consultation ; UI lisible (modal `lg`, badges, mini-tableau owners).  
  - **Quoi** : URL `sources=` / `owners=` (CSV) ; focus `owner=` prioritaire ; `buildProspectWhere` avec `in` ; chips / compteur Filtrer ; parsing + where testés (`prospect-list-filters`).  
  - **Fichiers** : `src/components/crm/prospects-filter-modal.tsx`, `prospects-results.tsx`, `src/lib/crm/prospect-list-filters.ts`, tests associés.

- **Rapport semaine**  
  - **Pourquoi** : indicateurs **période** uniquement ; suppression des stocks « En échange / Prêts à convertir » source de confusion.  
  - **Quoi** : grille fixe **Prospects créés** · **Premiers contacts** · **Relances faites** · **Clients gagnés** (lien clients `event=gagnes` + période) ; hint « clic = liste… » retiré sur le premier KPI ; donut répartition live inchangé.  
  - **Fichiers** : `src/app/(app)/crm/rapport-semaine/page.tsx`, `docs/manuels/05-crm.md` si aligné.

- **Clients Commercial (scope équipe + journal)**  
  - **Pourquoi** : lecture **et** écriture partagées équipe (`com.clients.manage`) avec traçabilité obligatoire ; filtres liste cohérents avec Prospects.  
  - **Quoi** : `comClientListScopeWhere` / `canAccessClient` / `canMutateClient` / `canAccessComDocForClient` ; `ComClientEvent` (création, CRM, MAJ, OWNER_CHANGED, devis, facture, paiement, contrat…) ; fiche : timeline + réassignation ; liste : modal filtre multi `owners=` + badge statut collaborateur ; `reassignClientOwnerAction`.  
  - **Fichiers** : `src/lib/commercial/scope.ts`, `client-events.ts`, `client-filters.ts`, `src/actions/commercial.ts`, `commercial/clients/**`, `clients-filter-modal`, `client-reassign-form`, écosystème devis/factures/contrats sur client parent.

- **Guides**  
  - `com-hub-naviguer` → **`outdated`** (hub + Rapport 4 KPI : ressaisir étapes / captures).  
  - `com-clients-equipe-historique` → **`draft`** (parcours filtre multi + historique + réassign à valider humain).  
  - Filtres liste Prospects : pas de guide dédié §4 — reprise sous parcours CRM / `com-hub-naviguer` après validation UI.  
  - Roster « anciens collabs » (empreinte data / optgroup Anciens) : `src/lib/crm/team.ts`, `collaborator-status.ts`, `crm-scope-bar.tsx`, objectifs — inchangé côté doc sauf reprendre captures une fois le lot validé.

### 2026-11-04 — COM-FACTU fondations + dégel devis/factures
- **Quoi** : ADR facturation ; moteurs billing (ECOSOL/Prosperity) ; numérotation `FAC|DEV-YYYYMMDD-XXXX` à l’émission ; contrats + facture depuis contrat ; créances `/comptabilite/creances` ; fiche client KPI financiers ; import Excel suivi (dry-run anomalies) ; `COM_DOCS_GATED=false`.
- **Pourquoi** : professionnaliser commercial/facturation/AR (Direction).
- **Fichiers** : `docs/architecture/COMMERCIAL-FACTURATION-CIBLE.md`, `docs/phases/PHASE-COM-FACTU.md`, `src/lib/billing/**`, `src/lib/document-numbering/**`, `prisma/migrations/20261104150000_com_factu_foundations`, `commercial/contrats/**`, `comptabilite/creances/**`, `gates.ts`
- **Statut doc** : guides commercial / compta → `to_validate` (parcours à revalider UI)

### 2026-11-03 — Mes documents : vignettes GED + titres humains
- **Quoi** : grille vignettes (aperçu/télécharger ghost comme GED) ; exclusion photo profil du coffre ; titres UI (plus de `avatar-cuid…`) ; `originalName` avatar = « Photo de profil ».
- **Pourquoi** : noms techniques en UI ; actions/liste non alignées GED.
- **Fichiers** : `documents-vault.tsx`, `documents-vault.ts`, `rh-avatar.ts`, `espace/documents`, `overview`
- **Statut doc** : guide documents → `to_validate`

### 2026-11-06 — Fiche `/espace/profil` alignée canon détail ERP
- **Pourquoi** : profil Mon espace trop « hero landing » ; devait ressembler aux fiches utilisateur / prospect.
- **Quoi** : PageHeader au nom ; bandeau identité `brand-gradient` + stats ; grille méta prospect ; sections Surface ; `ProfileEditor` embedded ; règle `fiche-detail-ux.mdc` renforcée (absolu toutes fiches détail).
- **Fichiers** : `espace/profil/page.tsx`, `profile-editor.tsx`, `.cursor/rules/fiche-detail-ux.mdc`
- **Statut doc** : profil → `to_validate`

### 2026-11-03 — GED ↔ Mes documents + shell scroll + RH = pattern Commercial
- **Quoi** : coffre espace lit l’arborescence GED collaborateur (plus seulement DocumentLink) ; html/body + shell `h-dvh` — seul `<main>` scroll ; actions RH (congés/absences/profil/heures) en boutons + modal comme RDV Commercial ; règle `list-actions-commercial-ref.mdc`.
- **Pourquoi** : Yaye Bah — docs GED visibles, espace à 0 ; double scroll désagréable ; listes RH avec textarea inline (mélange responsabilités).
- **Fichiers** : `documents-vault.ts`, `espace/documents`, `overview`, `(app)/layout`, `root layout`, `*-review-*.tsx`, rule commercial-ref
- **Statut doc** : guide documents espace → `to_validate`

### 2026-11-03 — Espace UX : modal photo, enums, activité, copy
- **Quoi** : modal agrandissement photo ; Sexe Masculin/Féminin + pièce CNI/Passeport ; lecture fiche sans faux inputs ; dégradé bleu charte ; timeline profil dans Activité récente ; Mes heures clarifiées ; purge des libellés techniques (badgeuse V1, coffre-fort…).
- **Pourquoi** : retours terrain Guiro — incompréhension heures, activité vide, champs trompeurs, jargon interne.
- **Fichiers** : `avatar-photo-viewer`, `profile-fields`, `profile-editor`, `overview`, `heures/*`, pages espace descriptions, `espace-identity-hero`, `SUIVI`
- **Statut doc** : guides RH espace → `to_validate` / relecture copy

### 2026-11-03 — Avatar photo : 413 + pending + fiche redesign
- **Quoi** : compression client (carré JPEG ~800 px), `serverActions.bodySizeLimit` 3 Mo, overlay pending + messages erreur/succès sur upload ; redesign hero/stats/tuiles fiche `/espace/profil`.
- **Pourquoi** : 413 Payload Too Large (limite défaut Server Actions 1 Mo) + soumission sans feedback ; UI trop basique.
- **Fichiers** : `next.config.ts`, `compress-image.ts`, `avatar-upload.tsx`, `rh-avatar.ts`, `espace/profil/page.tsx`, `use-pending-action.ts`, `profile-editor.tsx`
- **Statut doc** : parcours photo immédiat inchangé (sans validation RH) — guide RH à revalider sur UX pending

### 2026-11-03 — Refonte Mon espace (IA + coffre + list/create)

- **Pourquoi** : hub cartes fragmenté ; profil/contrats/bulletins/règlement dispersés ; formulaires collés aux listes.
- **Quoi** : subnav 5 (vue / heures / congés / absences / documents) ; identité → fiche ; édition multi-champs + avatar ; coffre docs (règlement inclus) ; redirects contrats/bulletins ; pages `/nouveau` ; calendrier congés/heures ; `/rh/horaires` + `/rh/conges/types` ; migration avatar + `RhLeaveTypeConfig`.
- **Fichiers** : `espace/**`, `components/espace/*`, `lib/espace/*`, `rh/horaires`, `rh/conges/types`, `actions/rh-avatar.ts`, migration `20261103140000_*`, `09-rh.md`.
- **Statut doc** : guides espace → `to_validate` / `outdated` à confirmer UI.

### 2026-11-03 — Notifs RH + vault bulletins + pilotage hub

- **Pourquoi** : demandes congés/absences/heures silencieuses ; bulletins sans aperçu ; hub RH sans raccourcis files.
- **Quoi** : kinds `rh.leave.*` / `rh.absence.*` / `rh.timesheet.*` + `notifyUsers` dans actions RH ; vault `/espace/bulletins` (KPI + aperçu GED) ; chips « Files à traiter » sur `/rh`.
- **Fichiers** : `notifications/kinds*`, `actions/rh.ts`, `espace/bulletins`, `payslip-pdf-actions.tsx`, `rh/page.tsx`.
- **Statut doc** : espace bulletins / notifs → `to_validate`.

### 2026-11-03 — Heures : théorique vs déclaré

- **Pourquoi** : feuille d’heures sans référence 40 h / jours fériés.
- **Quoi** : `work-schedule` + calendrier semaine sur `/espace/heures` (horaire `msk_default`, fériés, écart déclaré − théorique) ; FormShell plein largeur.
- **Fichiers** : `lib/rh/work-schedule*`, `work-schedule-db.ts`, `hours-week-compare.tsx`, `espace/heures/page.tsx`, `docs/manuels/09-rh.md`.
- **Statut doc** : guide heures → `to_validate`.

### 2026-11-03 — Ledger CP : consommation, accrual, UI

- **Pourquoi** : solde CP sans traçabilité ni acquisition automatique.
- **Quoi** : `leave-ledger` branché à l’approbation CP ; cron mensuel `/api/cron/rh-leave-accrual` (+2,5 j, idempotent) ; mouvements sur `/espace/conges` + fiche collab ; régularisation RH (`adjustLeaveBalanceAction`) ; ouverture ledger à la création collab.
- **Fichiers** : `lib/rh/leave-ledger*`, `actions/rh.ts`, `actions/rh-leave-ledger.ts`, `api/cron/rh-leave-accrual`, `vercel.json`, `espace/conges`, `leave-movements-list`, `leave-adjust-form`, `docs/deploy/VERCEL.md`, `docs/manuels/09-rh.md`.
- **Statut doc** : `espace-conges` → `to_validate` (mouvements + accrual à confirmer UI).

### 2026-11-03 — Mon espace : workflow profil + preview docs

- **Pourquoi** : modifications perso sans validation ; docs collab sans aperçu in-app.
- **Quoi** : demande de modif profil (`requestProfileChangeAction`) → file RH `/rh/profil-demandes` (approve/refuse + apply) ; notifs `rh.profile_change.*` ; aperçu GED sur `/espace/documents` ; KPI hub RH « Profils à valider ».
- **Fichiers** : `actions/rh-profile.ts`, `espace/profil`, `espace/documents`, `rh/profil-demandes`, `espace-docs-list`, `profile-change-*`, `lib/rh/profile-apply*`, `notifications/kinds.ts`.
- **Statut doc** : profil → `to_validate` ; `espace-conges` reste `to_validate`.

### 2026-11-03 — Hub Mon espace + historiques congés/absences/contrats

- **Pourquoi** : portail collab trop « grille de raccourcis » ; historiques incomplets ; contrats multi-parcours.
- **Quoi** : redesign `/espace` ; historiques congés/absences/contrats ; page `/espace/profil` (lecture + masquage sensibles) ; migration additif profil/ledger CP/horaires ; `leave-policy` (L.151/L.148/L.154) ; e-sign hub toujours grisé.
- **Fichiers** : `espace/**`, `lib/espace/*`, `lib/rh/leave-policy*`, `lib/rh/profile-fields.ts`, `prisma/schema.prisma`, `prisma/migrations/20261103120000_*`, `nav.ts`, `sidebar.tsx`.
- **Statut doc** : `espace-conges` → `to_validate` ; profil → `to_validate`.
- **Ops** : migration `20261103120000_espace_profile_leave_schedule` déployée.

### 2026-10-28 — Audit responsive ERP (shell + primitives + matrice)

- **Pourquoi** : UI cassée selon résolution / OS (Windows, 1366) ; pas de nav mobile ; grilles viewport vs `@container`.
- **Quoi** : drawer nav mobile ; truncate sidebar ; `ListTableScroll` ; `PageHeader`/`FormShell`/`FormSteps`/`Subnav` ; fiches en `@xl`/`@lg` ; script `npm run audit:responsive` + inventaire.
- **Fichiers** : `mobile-nav*`, `topbar`, `sidebar*`, `list-table-scroll`, `globals.css`, fiches CRM/Commercial, listes P0/P1, `RESPONSIVE.md`, `scripts/responsive-audit.mjs`.
- **Statut doc** : parcours mobile / listes → `to_validate` après lecture du rapport `tmp/responsive-audit/`.

### 2026-10-29 — Tris listes + Hub/Équipe SQL + pagination + poll unique

- **Pourquoi** : tris Relances/Affectations incohérents (client sur fenêtre tronquée, un seul `?sort=` pour 2 tables, chips/filtres droppant `sort`/`dir`) ; Hub/Équipe en `findMany` sans limite ; listes users/articles/journaux non paginées ; double poll cloche+page.
- **Quoi** : orderBy Prisma + pagination serveur Relances ; `hsort`/`hdir` Affectations ; conservation tri filtres prospects / chips ; store notifs partagé `live-store` ; agrégats SQL Hub/Équipe ; pagination users/articles/journaux ; colonne Date factures.
- **Fichiers** : `lib/list/sort.ts`, `sortable-th.tsx`, `relances-results.tsx`, `affectations/page.tsx`, `prospects-filter-modal.tsx`, `live-store.ts`, `equipe-aggregates.ts`, `crm/page.tsx`, `equipe/page.tsx`, pages users/articles/journaux/factures.
- **Statut doc** : listes CRM / Commercial → `to_validate` sur tris d’en-têtes.

### 2026-10-29 — Audit perf : notifs Direction, poll, overlays, Relances

- **Pourquoi** : `usersWithPermission` matchait le **code** métier sur `permissionId` (cuid) et ignorait les packs défaut de groupe → Direction non notifiée ; double poll cloche+AffectationsLive (4 s) + `router.refresh` / `revalidatePath("/", "layout")` → lenteurs ; overlays sans Escape / Confirm `unstable_rethrow` avalé ; Relances `take:2000` + `Promise.all` Prisma.
- **Quoi** : résolution destinataires alignée RBAC (packs directs + groupe + GRANT, hors DENY) ; `createMany` notifs ; poll adaptatif 12–25 s + event bus `msk:notif-actionable` (1 poller) ; Escape / safety Confirm 45 s / GED overlay ; filtre SQL dueAt Relances + plafond 500 ; outreach owner via `groupBy`.
- **Fichiers** : `lib/notifications/notify.ts`, `hooks/use-notifications-live.ts`, `affectations-live.tsx`, `notifications-bell.tsx`, `confirm-dialog.tsx`, `crm-week-picker.tsx`, `action-menu.tsx`, `ged-browser.tsx`, `relances-results.tsx`, `follow-up-count.ts`, `poll/route.ts`.
- **Statut doc** : parcours notifs / affectations Direction → `to_validate` (rejouer une demande d’affectation et vérifier tous les destinataires Direction).

### 2026-10-28 — Affectation fiche → Historique + traçabilité lisible

- **Pourquoi** : « Affecter » depuis la fiche écrivait une note avec UUID d’ancien suivi et ne créait pas de `CrmAssignmentRequest` → invisible dans `/crm/affectations` Historique ; timeline mal lisible.
- **Quoi** : corps « Ancien suivi : Nom Prénom » ; création d’une demande APPROVED (affectation directe) + annulation des PENDING ; humanisation des anciens UUID à l’affichage ; notes d’affectation non éditables (⋯ masqué).
- **Fichiers** : `actions/crm.ts` (`reassignProspectAction`), `prospect-timeline.ts`, fiche prospect, `SUIVI-GUIDES.md`.
- **Statut doc** : parcours Affectations → `to_validate`.

### 2026-10-28 — Notifs cloche + affectations (temps réel / UX)

- **Pourquoi** : cloche vide alors que la page notifs avait des items (poll coupé si Realtime « SUBSCRIBED ») ; Approuver sans confirmation / UI figée / double-clic ; CTA e-mail vers preview Vercel ; Traiter visible en lecture seule.
- **Quoi** : poll cloche toujours actif ; `revalidatePath` layout après notif ; CTA e-mail → `publicAppBaseUrl` (prod) ; Approuver avec dialog + état local ; Refuser en ⋯ ; masquer RelanceActions si pas `canMutate`.
- **Fichiers** : `use-notifications-live.ts`, `notify.ts`, `app-url.ts`, `assignment-resolve-actions.tsx`, fiche prospect.
- **Statut doc** : parcours affectations / notifs à revalider.

### 2026-10-28 — Fix crash /notifications (Realtime channel)

- **Pourquoi** : cloche + page notifs partageaient le même topic Supabase → `cannot add postgres_changes callbacks after subscribe()`.
- **Quoi** : topic unique par instance du hook + catch pour ne plus casser la page (fallback poll).
- **Fichiers** : `hooks/use-notifications-live.ts`.
- **Statut doc** : bug runtime.

### 2026-10-28 — Pagination sélection prospect (Nouveau RDV)

- **Pourquoi** : picker prospect sans pages → liste fastidieuse.
- **Quoi** : `ClientListPagination` + `ProspectSelectTable` paginé (20 / page, reset page à la recherche) ; règle listes étendue aux tableaux de sélection.
- **Fichiers** : `client-list-pagination.tsx`, `prospect-select-table.tsx`, `list-pagination-search.mdc`.
- **Statut doc** : UX formulaire RDV.

### 2026-10-28 — Confirmations danger (coral)

- **Pourquoi** : annulation / suppression / déconnexion confirmées en bleu — peu lisible comme risque.
- **Quoi** : `Button variant="danger"` + règle `ui-danger-actions.mdc` (logout, annuler relance/RDV, supprimer activité, refuser affectation, Perdu, archiver, etc.).
- **Fichiers** : `logout-button.tsx`, `relance-actions.tsx`, `activity-journal-actions.tsx`, `appointment-actions.tsx`, `assignment-resolve-actions.tsx`, `stage-form.tsx`, …
- **Statut doc** : UX globale.

### 2026-10-28 — Menu actions ⋯ (portal, plus de découpe tableau)

- **Pourquoi** : menu Actions découpé / chevauché dans les tableaux (`overflow` + sticky) ; lien « Fiche » collé au ⋯.
- **Quoi** : `ActionMenu` en portal `fixed` sous `body` ; « Ouvrir la fiche » dans le menu ; parse date `datetime-local` robuste pour Modifier.
- **Fichiers** : `action-menu.tsx`, `activity-journal-actions.tsx`, `relance-actions.tsx`, `appointment-actions.tsx`, `datetime-local.ts`.
- **Statut doc** : UX listes ; pas de nouveau guide.

### 2026-10-28 — Formulaires stepper + Nouveau RDV (sélection prospect)

- **Pourquoi** : champ « ID prospect » incompréhensible ; formulaires multi-intention trop denses sans étapes.
- **Quoi** : règle absolue `forms-stepper.mdc` ; `ProspectSelectTable` (tableau + recherche) ; Nouveau RDV en 3 étapes (Prospect → Détails → Confirmation) via `FormSteps`.
- **Fichiers** : `.cursor/rules/forms-stepper.mdc`, `prospect-select-table.tsx`, `appointment-form.tsx`, `crm/rdv/nouveau/page.tsx`.
- **Statut doc** : guides RDV / création à revoir (`outdated` si déjà listés) — parcours UI changé.

### 2026-10-28 — Relances : tri colonnes + actions journal (corriger / supprimer)

- **Pourquoi** : file + « Relances faites » sans en-têtes triables visibles ; journal en lecture seule → erreurs de saisie non corrigeables.
- **Quoi** : `SortableTh` sur les deux vues ; colonne Actions (⋯ Modifier / Supprimer) sur le journal ; mêmes actions sur la timeline fiche ; historique Affectations aussi triable.
- **Fichiers** : `relances/relances-results.tsx`, `activity-journal-actions.tsx`, `actions/crm.ts` (`updateActivityAction` / `deleteActivityAction`), fiche prospect, `affectations/page.tsx`.
- **Statut doc** : `crm-suivre-relancer` reste `outdated` jusqu’à relecture parcours.

### 2026-10-28 — Fiche prospect : Suivi allégé (sans card-dans-card)

- **Pourquoi** : bloc Suivi illisible (sous-carte + 5 boutons) ; même anti-pattern à éviter partout.
- **Quoi** : liste à plat « À traiter » ; CTA Traiter + menu ⋯ ; réseaux sociaux aplatis ; règle `fiche-detail-ux.mdc` ; RDV actions alignées.
- **Fichiers** : `prospects/[id]/page.tsx`, `relance-actions.tsx`, `appointment-actions.tsx`, `action-menu.tsx`.
- **Statut doc** : `crm-suivre-relancer` déjà `outdated`.

### 2026-10-28 — Tri colonnes sur les tableaux listing

- **Pourquoi** : en-têtes non cliquables ; règle produit « tout tableau listing doit se trier ».
- **Quoi** : helpers `?sort=`/`?dir=` + `SortableTh` ; règle `.cursor/rules/list-pagination-search.mdc` étendue ; branché sur les listes métier (CRM, commercial, RH, stocks, compta, ops, projets, patrimoine, espace…).
- **Fichiers** : `src/lib/list/sort.ts`, `src/components/ui/sortable-th.tsx`, pages listing concernées.
- **Statut doc** : règle agent ; guides parcours inchangés (comportement UX).

### 2026-10-28 — UI français simple (motifs perte, RDV, jargon)

- **Pourquoi** : libellés anglais (« Timing », « No-show ») et préfixe « GUIDE : » peu clairs pour toute l’équipe.
- **Quoi** : motifs de perte en français simple ; RDV « Absent » ; messages sans jargon GUIDE ; E-mail / Importer / Accès total harmonisés.
- **Fichiers** : `lib/crm/labels.ts`, `appointment-actions.tsx`, pages RDV / fiche prospect, `actions/crm.ts` / `appointments.ts`, modules commercial, RH e-mail, admin accès.
- **Statut doc** : inventaire inchangé ; libellés UI alignés.

### 2026-10-27 — CRM-ops : relances CRUD, RDV, Perdu, notifications

- **Pourquoi** : erreurs de saisie relances non corrigibles ; pas de module RDV ; blocage Perdu à 3 relances incohérent ; pas de notifs instantanées pour demandes à distance.
- **Quoi** : sync tâches / follow-up ; modifier / annuler relances ; Perdu avec motif+note + éléments liés ; timeline fiche ; `/crm/rdv` ; `AppNotification` + cloche Realtime + e-mails ciblés + cron overdue.
- **Fichiers** : `sync-follow-up-tasks.ts`, `actions/crm.ts`, `actions/appointments.ts`, `actions/notifications.ts`, `lib/notifications/*`, pages `/crm/rdv`, `/notifications`, topbar cloche, `affectations-live`, migration `crm_ops_rdv_notifications`.
- **Statut doc** : `crm-suivre-relancer` → `outdated` (à réécrire).

### 2026-10-25 — Création prospect : anti-doublon live + blocage

- **Pourquoi** : détection uniquement au clic Continuer ; scan 400 lignes ; Continuer réactivé trop tôt après match contact ; pas d’ack serveur identité.
- **Quoi** : recherche live org (≥3 car.) / contact (tél≥6, e-mail≥3) debounce + anti-course ; requêtes index `normalizedName` ; **toute correspondance org (exacte ou fuzzy) bloquante** dès 3 car. ; contact identité → Continuer désactivé jusqu’à « Continuer quand même » + refus serveur sans ack ; états pending/erreur/vide.
- **Fichiers** : `duplicates.ts`, `duplicate-search.ts`, `prospect-create-form.tsx`, `use-duplicate-live-search.ts`, `duplicate-search-status.tsx`, `duplicate-match-card.tsx`, `actions/crm.ts`, `duplicates.test.ts`, `LOT-F-DOUBLONS.md`, guide `crm-creer-prospect`.
- **Statut doc** : `crm-creer-prospect` → `to_validate`.

### 2026-10-25 — Libellés « SLA » retirés (UI)

- **Pourquoi** : terme jargon peu clair pour l’équipe terrain.
- **Quoi** : « Sans devis (SLA) » → « Sans devis depuis 24 h » (TB, modal Filtrer, badge liste).
- **Statut doc** : manuel 05 aligné.

### 2026-10-26 — Fil d’Ariane : plus de hub « Commercial » répété

- **Pourquoi** : « Retour … » + crumb « Commercial » + titre = redondance partout (ex. Objectifs).
- **Quoi** : `filterPageBreadcrumbs` retire hubs module (Commercial, Accueil…) et doublons titre/retour — une seule règle dans `PageHeader`.
- **Statut doc** : navigation CRM → `to_validate`.

### 2026-10-26 — Rapport : tendance 4 semaines compacte

- **Pourquoi** : en semaine passée, le donut « à date » disparaît et le bar chart `min-h-55` + `aspect-video` occupe toute la largeur — déséquilibre UX.
- **Quoi** : `StageBarChart` mode `compact` (hauteur fixe ~128 px, total en synthèse) ; en historique largeur `max-w-xl` ; calculs 4 semaines inchangés ; empty sobre.
- **Fichiers** : `stage-bar-chart.tsx`, `crm/rapport-semaine/page.tsx`.
- **Statut doc** : guide rapport / com-hub → `to_validate` si parcours UI.

### 2026-10-26 — Règles collab + nav + affectation (cohérence ERP)

- **Pourquoi** : filtres mélangeaient actifs/inactifs sans libellé ; TB « Assigner » sur archivé ; « Portefeuille » + « Retour Commercial » / fil d’Ariane redondants ; modal affectation trop rudimentaire ; Vue Équipe inactive peu actionnable.
- **Quoi** : `collaborator-status.ts` (règles communes) ; filtres opérationnels = actifs seulement (+ inject deep-link) ; labels « (Archivé) » ; TB sans objectifs/Assigner si inactif ; carte Équipe + CTAs historique ; `FormSteps` + parcours affectation ; PageHeader dédup back/crumb ; vocabulaire Prospects.
- **Statut doc** : guides CRM / FAQ → `to_validate` sur parcours affectation et focus collab.

### 2026-10-26 — Vérif lots audit (hardening recovery)

- **Pourquoi** : livrable trop rapide — trous sur callback recovery (`code` seul), pas de force `mustChangePassword` après lien, échec e-mail recovery silencieux, message login `lien_invalide` absent.
- **Quoi** : e-mail custom via `token_hash` → `/auth/callback` + `verifyOtp` ; filet `/auth/recover` (hash) ; force `mustChangePassword` post-recovery ; fallback MDP temp si lien KO ; clôture `passwordResetRequest` au changement MDP ; libellé vide affectations avec `q`.
- **Marinas** : toujours **aucune écriture** — gate humain inchangé.
- **Statut doc** : FAQ MDP / recovery → `to_validate` (rejouer parcours e-mail réel en prod).

### 2026-10-26 — Lots audit : sécurité MDP, Vue Équipe, objectifs, affectations, relances

- **Pourquoi** : MDP affichés en clair ; oubli MDP = notif admin seule ; cartes collab suspendus trompeuses ; objectifs TB ≠ individuels ; affectations pauvres ; KPI « File ouverte » redondant.
- **Quoi** : recovery e-mail self-service + admin lien/MDP temp sans UI secret ; cartes compactes suspendu/archivé ; somme objectifs collabs actifs sur TB ; tableaux affectations ; retrait KPI File ouverte ; script read-only Marinas (aucune écriture — gate humain).
- **Marinas (lecture)** : org « Restaurant Marinas » Yaye en `DEVIS_ENVOYE` ; ComClient « Marinas » orphelin (`com.client.create` 2026-10-10, sans `sourceOpportunityId`) — correction données **en attente d’OK**.
- **Statut doc** : FAQ MDP → `to_validate` ; `crm-suivre-relancer` déjà `to_validate`.

### 2026-10-26 — Recherche module Relances (`/crm/relances`)

- **Pourquoi** : aucune recherche texte ; volume file difficile à scanner (entreprise / contact / tél. / commercial).
- **Quoi** : `ListSearchForm` (`?q=`) + clauses Prisma (`relance-search.ts`) sur file ouverte et vue « faites » ; combinaison avec vues échéance / owner / période ; KPIs globaux hors `q`, chips & liste filtrés ; états vides + Effacer.
- **Fichiers** : `src/lib/crm/relance-search.ts` (+ test), `crm/relances/page.tsx`, `relances-results.tsx`, `package.json` (`test:crm`), guide `crm-suivre-relancer`, `docs/manuels/05-crm.md`.
- **Statut doc** : `crm-suivre-relancer` → `to_validate` (revalider parcours UI recherche).

### 2026-10-25 — Audit filtres Commercial (P0/P1)

- **Pourquoi** : revue globale compteur ↔ liste (pas seulement TB Prospects).
- **Quoi** : `buildPortfolioProspectsHref` → `stages=OPEN_PIPELINE` ; donut GAGNE → Clients `event=gagnes` ; modal Filtrer préserve/reset `devisRetard` + `event` ; `CrmScopeBar` conserve `owner` ; Équipe exclut PERDU des actifs ; Clients allow-list CRM ; Rapport « Nouveaux » cliquable.
- **Fichiers** : `scope-period.ts` (+test), `stage-donut-chart.tsx`, `prospects-filter-modal.tsx`, `crm-scope-bar.tsx`, `equipe/*`, `clients/page.tsx`, `rapport-semaine`, `prospects-results`, `05-crm.md`.
- **Statut doc** : `com-hub-naviguer` → `to_validate`.

### 2026-10-25 — Prospects : dual jauges + libellés + filtre owner TB

- **Pourquoi** : compteurs « 0 » puis liste pleine (owner non passé en URL pour visibilité own) ; libellés « dossiers » ambigus ; hub Prospects sans dual total/suivis.
- **Quoi** : `crmScopeToSearchParams` écrit toujours `owner` si défini ; hub + TB dual « total / suivis par moi » ; libellés UI « prospects » ; lien hub → mon portefeuille.
- **Fichiers** : `scope-period.ts` (+ test), `commercial/page.tsx`, `commercial-hub-cards.tsx`, `crm/page.tsx`, `crm/prospects/page.tsx`, composants KPI/conversion/équipe, `docs/manuels/05-crm.md`.
- **Statut doc** : `com-hub-naviguer` → `to_validate` (revalider dual + clic TB→liste filtrée).

### 2026-10-24 — Import Excel Yaye (merge) + purge fixtures `[TEST]`

- **Pourquoi** : intégrer le fichier manuel `CRM_Prospection_MSK Copier.xlsx` sans wipe CRM ni doublons.
- **Quoi** : purge seule `[TEST]` + archive `*@test.msk.local` ; import +117 Yaye ; 15 skip doublons ; 9 réaffectations Madina→Yaye ; vérifs KPI 8/8 ; script `scripts/crm-import-yaye-merge.ts`.
- **Résultat** : Yaye 126 dossiers (125 ouverts) · Mathieu 11 (8 ouverts) · 0 org `[TEST]` · idempotence 2ᵉ passe = 0 nouvel import.
- **Statut** : données terrain intégrées ; login UI Yaye à confirmer (hub doit afficher ~125 suivis).

### 2026-10-24 — Audit Commercial : causes racines Mathieu / Yaye / relances

- **Pourquoi** : CTA Vue Équipe « Prospects » filtrait `event=nouveaux` + semaine alors que le KPI affichait le portefeuille ; hub Yaye « 0 » vs liste partagée confuse ; KPI relances semblaient contradictoires.
- **Quoi** : `buildPortfolioProspectsHref` / `buildNouveauxProspectsHref` ; buckets relances centralisés + tests ; hub own « suivis / visibles » ; manuel 05 aligné ; script comptes test `scripts/seed-crm-test-accounts.mjs`.
- **Fichiers** : `src/lib/crm/scope-period.ts`, `relance-buckets.ts` (+ tests), pages `crm/equipe`, `relances`, `rapport-semaine`, `commercial`, `crm/page`, `docs/manuels/05-crm.md`.
- **Statut doc** : `com-hub-naviguer` → `to_validate` ; parcours Équipe→Prospects à revalider après déploiement.

### 2026-10-22 — Review + push (asg-msk)

- **Pourquoi** : review qualité avant push ; PII dans captures ; docs RH hors dépôt ; `generateStaticParams` retiré (pages auth dynamiques).
- **Quoi** : flou renforcé (h1 Bonjour, e-mails, tableaux, sidebar) ; `guideShotExists` isolé ; `.gitignore` docs RH / vtt ; commit lot guides uniquement via `origin`=`git@asg-msk:…`.
- **Statut** : prêt merge `dev`.

### 2026-10-22 — Enrichissement visuel (hero, schémas, captures)

- **Pourquoi** : feedback « trop fade / pas de captures » — guides difficiles à suivre sans repère UI.
- **Quoi** : hero dégradé MSK ; cartes modules illustrées ; étapes split texte + visuel ; schémas annotés ; workflows en frise ; captures Playwright réelles dans `public/guides/shots/` ; modèle `visuals` / `visualId` / `heroVisualId` ; script `npm run guides:shots`.
- **Fichiers** : `src/components/guides/*`, `src/app/(app)/guides/page.tsx`, `[guideId]/page.tsx`, `src/lib/guides/types.ts`, `shots.ts`, `module-visual.ts`, contents (commercial, démarrage, ged, espace, iam), `scripts/capture-guides-shots.mjs`, `public/guides/shots/*.png`.
- **Statut** : captures présentes pour Accueil, Guides, Commercial, CRM, GED, Espace, Admin users.

### 2026-10-22 — Création centre de guides + suivi absolu

- **Pourquoi** : accompagner les utilisateurs ; combler l’absence d’UI guides (manuels MD seuls).
- **Quoi** : règle Cursor `guides-suivi.mdc` ; ce fichier de suivi ; modèle Zod ; pages `/guides/**` ; contenu initial vérifié (accueil, IAM, GED, CRM/COM, FAQ) ; entrée nav ; tests.
- **Fichiers** : `.cursor/rules/guides-suivi.mdc`, `docs/guides/SUIVI-GUIDES.md`, `src/lib/guides/**`, `src/components/guides/**`, `src/app/(app)/guides/**`, `src/lib/nav.ts`, `src/lib/nav.test.ts`, `package.json`, raccourci Accueil → `/guides`.
- **Statut doc** : fondations `validated` pour guides listés §4 ; stubs modules restants.
