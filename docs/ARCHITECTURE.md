# Architecture d'ATELIER NOVA

## 1. Vue d'ensemble

```
Navigateur (Next.js / React 19, client)
   │  éditeur, canevas SVG, export PNG/SVG/PDF, téléversement direct au stockage
   ▼
Next.js 16 (App Router, serveur — Vercel)
   │  proxy.ts : session obligatoire          routes /api/* : validation zod, droits, quotas
   │  composants serveur : lecture des données sous l'identité de l'utilisateur (RLS)
   ├──► Supabase Postgres  (tables studio_*, RLS)      ── source de vérité
   ├──► Supabase Storage   (bucket privé « studio »)   ── images, rendus, PDF
   ├──► Supabase Auth      (e-mail / mot de passe, liens générés par l'admin)
   ├──► API Claude         (texte + vision, sorties structurées validées)
   └──► API Gemini / OpenAI Images (optionnel : rendus photo)
```

| Choix | Raison |
| --- | --- |
| **Next.js 16 App Router** | Un seul projet pour l'interface et l'API serveur ; clés API jamais exposées ; déploiement simple sur Vercel. |
| **Supabase** | Postgres + authentification + stockage privé dans un même service, RLS pour une sécurité en profondeur, offre gratuite. Projet déjà disponible. |
| **Claude (Opus 5.5 par défaut)** | Raisonnement stylistique et technique, vision (lecture des inspirations et croquis), **sorties structurées** garanties par schéma : l'IA produit des données exploitables, pas du texte libre. |
| **Rendu SVG paramétrique maison** | Dessins à plat nets, éditables zone par zone, instantanés, gratuits, exportables — impossible avec la génération d'images seule. |
| **@react-pdf/renderer** côté navigateur | PDF vectoriel propre sans service tiers ni charge serveur. |

## 2. Le cœur : la DesignSpec

`src/lib/design/spec.ts` définit une description **structurée** de chaque produit :

- `category`, `fit`, réglages fins (`adjust`) ;
- paramètres de forme par famille (`top`, `bottom`, `headwear`, `bag`) : manches, cols, capuche, fermeture, longueurs, volumes, matelassage, empiècements, forme de jambe, visière, rabat… ;
- `zones[]` : couleur, couleur secondaire, matière, texture, finition, motif **par zone** (corps, manches, capuche, doublure, poignets, ceinture, panneaux…) ;
- `components[]` : poches (8 styles), logos texte / image, broderies, imprimés, écussons, bandes réfléchissantes, étiquettes, cordons, pattes, œillets, tirettes, boucles, stop-cordons — avec emplacement, vue, taille, couleurs, texte ;
- `stitching`, `notes`.

Cette spec est la source de vérité unique :

1. **Claude la produit** (schéma zod converti en JSON Schema, sortie contrainte) ;
2. `normalizeSpec` la **répare et la borne** quelle que soit sa provenance (énumérations, couleurs, limites, zones actives, identifiants) ;
3. le **moteur de rendu** (`src/lib/design/renderer/`) la dessine en SVG face et dos, chaque zone portant `data-zone`, chaque élément `data-component` → l'éditeur sélectionne au clic et modifie **localement**, sans régénérer l'image ;
4. les **versions** sont des instantanés immuables de la spec ;
5. le **dossier technique** la décrit pour l'atelier ;
6. les **rendus photo** utilisent le dessin à plat comme référence de structure + une consigne déterministe dérivée de la spec (`src/lib/ai/render-prompt.ts`).

## 3. Intégration IA

`src/lib/ai/anthropic.ts` — `callStructured()` :

- **streaming** + `finalMessage()` (évite les délais d'attente sur les longues générations) ;
- **pensée adaptative** et niveau d'effort par tâche (élevé pour concepts / collections / dossiers, moyen pour styliste et matières) ;
- **sorties structurées** (`betaZodOutputFormat`) → objet typé et validé ;
- contexte stable (guide de la spec + bibliothèque de matières) **mis en cache** (`cache_control`) pour réduire le coût des appels répétés ;
- **repli serveur automatique** (`fallbacks: "default"`) si le modèle est momentanément indisponible ;
- gestion explicite des refus, des réponses tronquées et des erreurs d'API (messages lisibles, jamais de secret renvoyé).

Règles imposées au modèle (`src/lib/ai/prompts.ts`) : ne jamais inventer de donnée technique précise, distinguer confirmé / estimé / à confirmer, signaler les incohérences avec alternatives, ne jamais présenter un visuel comme un patron industriel, ne pas copier de marque existante, raisonner selon la saison.

Chaque appel est **journalisé** (`studio_generations` : type, modèle, jetons, succès/échec) et soumis à un **quota quotidien par personne**.

| Fonction | Fichier | Effort |
| --- | --- | --- |
| Analyse du brief (+ vision) | `studio.ts › analyzeBrief` | moyen |
| Concepts (2–4) | `generateConcepts` | élevé |
| Variante | `generateVariant` | élevé |
| Styliste conseil | `stylistReply` | moyen |
| Recommandation / comparaison de matières | `recommendMaterials`, `compareMaterials` | moyen |
| Collection, revue de cohérence | `generateCollection`, `reviewCollection` | élevé / moyen |
| Dossier technique | `generateTechpack` | élevé |

## 4. Données et sécurité

Tables (toutes préfixées `studio_` pour cohabiter avec une autre application dans le même projet Supabase) : `members`, `projects`, `project_access`, `favorites`, `collections`, `assets`, `generations`, `concepts`, `versions`, `messages`, `techpacks`, `materials`, `activity`.

Fonctions `SECURITY DEFINER` : `studio_is_member()`, `studio_is_admin()`, `studio_can_view(projet)`, `studio_can_edit(projet)`… Toutes les politiques RLS s'appuient dessus :

- **Administrateur** : tout ;
- **Collaborateur** : ses projets + projets partagés (lecture ou édition), création si autorisé ;
- **Non-membre / révoqué / anonyme** : rien (y compris fichiers du stockage).

Le serveur utilise le client Supabase **de l'utilisateur** (la RLS s'applique toujours) ; la clé `service_role` sert uniquement aux invitations et à l'amorçage du premier administrateur. Les vérifications applicatives (`assertCanEdit`, propriétaire/admin) doublent la RLS.

Téléversements : le navigateur envoie directement au bucket privé (pas de limite de taille de fonction serveur), la RLS du stockage contrôle l'écriture, puis l'API enregistre la ligne `studio_assets` après vérification du chemin.

## 5. Arborescence

```
supabase/migrations/      schéma, RLS, stockage ; bibliothèque de matières
supabase/tests/           tests RLS rejouables
src/proxy.ts              session obligatoire (fail-closed)
src/lib/design/           DesignSpec, valeurs par défaut, descriptions, moteur de rendu SVG
src/lib/ai/               client Claude, prompts, schémas, fonctions studio, images, quotas
src/lib/                  auth, accès données, validation, journal d'activité
src/app/(studio)/         pages protégées : projets, collections, matières, administration
src/app/api/              routes serveur (toutes authentifiées)
src/components/           interface, éditeur, export SVG/PNG/PDF
```

## 6. Faisable maintenant vs technologies spécialisées

| Immédiatement (livré) | Plus tard / spécialisé |
| --- | --- |
| Dessins à plat paramétriques face/dos, édition par zones et calques | **Vue de profil dessinée** : ajouter une géométrie « side » au moteur (même principe) |
| Concepts, variantes, styliste, matières, collections, dossiers techniques par IA | **Patronage industriel** (gradation, patrons DXF/AAMA) : outils CAO métier (Lectra, Gerber, CLO) ou partenaire |
| Rendus photo IA de présentation | **Essayage virtuel / simulation de drapé 3D** : CLO 3D / Browzwear (API ou export), ou moteur 3D dédié |
| PDF de dossier technique avec statuts | Bibliothèque de matières fournisseurs réelle (fiches techniques, prix, MOQ) |

### Feuille de route 3D

La DesignSpec a été conçue pour cela : chaque zone correspond à une pièce du vêtement, chaque composant a un emplacement normalisé.

1. **Visualiseur 3D** (Three.js / react-three-fiber) : maillages de base par catégorie (sweat, veste, pantalon…) découpés selon les mêmes zones ; couleurs, textures et finitions appliquées depuis la spec ; composants projetés en décalques.
2. **Paramétrage** : longueurs, volumes et réglages fins pilotent des morph targets.
3. **Passerelle métier** : export de la spec + dossier technique vers un outil de patronage/simulation (format d'échange à définir avec l'atelier).

## 7. Phases de développement

| Phase | Contenu | État |
| --- | --- | --- |
| 1 — Fondations | Auth, membres, RLS, stockage, tableau de bord, projets | ✅ |
| 2 — Création IA | Brief, références, analyse, concepts, variantes | ✅ |
| 3 — Éditeur | Canevas, zones, composants, formes, historique, versions, exports | ✅ |
| 4 — Matières & collections | Bibliothèque, comparaison, recommandations, collections cohérentes | ✅ |
| 5 — Fabrication | Dossier technique éditable avec statuts, PDF | ✅ |
| 6 — Amélioration | Vue de profil dessinée, visualiseur 3D, commentaires sur les versions, notifications e-mail (SMTP perso), fiches fournisseurs | à venir |
