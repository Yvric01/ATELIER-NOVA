# ATELIER NOVA

Studio privé de création de produits (streetwear, vêtements, accessoires) assisté par IA.
Conception de l'idée jusqu'au dossier technique, pour un administrateur et 2 à 3 collaborateurs invités.

> Application **privée** : aucune inscription publique, accès réservé aux membres invités, indexation désactivée.

---

## Ce que fait l'application

| Module | Fonctionnement réel |
| --- | --- |
| **Tableau de bord** | Projets (création, recherche, filtres catégorie / statut / saison, favoris, récents, duplication, archivage, suppression), compteurs par statut, aperçu face/dos. |
| **Studio (brief)** | Brief libre + indispensables + à éviter + usage ; inspirations, croquis, photos et logos (stockage privé). **Claude** lit le brief et les images, reformule l'intention, signale les incohérences, pose des questions (réponses enregistrées), suggère des améliorations. |
| **Concepts** | 2 à 4 concepts réellement différents générés par Claude : dessins à plat face/dos, palette, matières, détails de construction, justification, note de vue de profil. Comparaison côte à côte, sélection du prototype, **variantes** (minimaliste, futuriste, plus large, plus ajustée, luxueuse, sportive, technique, libre) qui conservent l'identité. |
| **Éditeur** | Canevas central face/dos, calques (zones + éléments), sélection au clic, couleur / matière / texture / finition / motif **par zone**, ajout-suppression-duplication de poches, logos (texte ou image importée), broderies, imprimés, écussons, bandes réfléchissantes, étiquettes, cordons, œillets, boucles… ; forme (manches, cols, capuches, fermetures, longueurs, volumes, matelassage, empiècements…), réglages fins, surpiqûres, notes. Annuler / rétablir, brouillon local, versions, export PNG/SVG, rendu photo IA. |
| **Styliste IA** | Dialogue continu avec contexte (brief, saison, version en cours, bibliothèque). Signale les risques, propose une modification applicable en un clic (= nouvelle version). |
| **Dossier technique** | Généré par Claude depuis une version : pièces, matières, couleurs, coutures, fournitures, tableau de mesures, montage, nomenclature, étiquetage, contrôles qualité, points à confirmer. Chaque ligne porte un statut **Confirmé / Estimé IA / À confirmer**. Éditable, export **PDF** professionnel (archivé dans la galerie). |
| **Matières** | 22 fiches de référence (grammages en fourchettes indicatives, `non communiqué` quand inconnu), ajout de matières perso, comparaison, analyse comparative et recommandation par l'IA. |
| **Collections** | Génération d'une collection cohérente (identité commune + un projet et un concept par produit), ajout de projets existants, analyse de cohérence par l'IA. |
| **Espace privé** | Connexion e-mail / mot de passe, rôles Administrateur / Collaborateur, partage par projet (lecture / édition), révocation immédiate, liens d'invitation et de mot de passe, historique des modifications, journal des appels IA, quotas. |

### Ce qui est volontairement honnête / limité

- **Les dessins à plat sont paramétriques** (générés à partir d'une spécification structurée) : précis, éditables zone par zone, mais ce sont des dessins de style, **pas des patrons industriels**.
- **Vue de profil** : le moteur dessine la face et le dos ; le profil est décrit par l'IA (note de vue de profil) et peut être visualisé par un rendu photo IA.
- **Rendus photo IA** : visualisations de présentation (non contractuelles), désactivées tant qu'aucune clé image n'est configurée — le reste de l'application fonctionne sans.
- **Aucune donnée simulée** : sans clé IA (`GEMINI_API_KEY` ou `ANTHROPIC_API_KEY`), les boutons IA renvoient un message explicite ; rien n'est inventé côté interface.
- **Grammages, références fournisseurs, tolérances** : jamais inventés ; affichés comme fourchettes indicatives ou « à confirmer ».

---

## Installation (≈ 20 minutes)

### 1. Supabase

1. Ouvrez votre projet Supabase › **SQL Editor**.
2. Exécutez dans l'ordre le contenu de :
   - `supabase/migrations/0001_studio_schema.sql` (tables `studio_*`, sécurité RLS, bucket privé `studio`)
   - `supabase/migrations/0002_materials_seed.sql` (bibliothèque de matières)

   Les scripts sont idempotents et **ne touchent à aucune table existante** : tout est préfixé `studio_` (le projet peut donc être partagé avec une autre application).
3. **Authentication › URL Configuration** : mettez votre URL de production dans *Site URL* et ajoutez `https://VOTRE-DOMAINE/auth/confirm` aux *Redirect URLs*.
4. Le compte administrateur doit exister dans **Authentication › Users** (sinon : *Add user* avec e-mail + mot de passe).

### 2. Variables d'environnement

Copiez `.env.example` en `.env.local` (local) ou renseignez-les chez l'hébergeur. Indispensables : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STUDIO_OWNER_EMAIL`, et une clé IA : **`GEMINI_API_KEY`** (gratuite, [aistudio.google.com/apikey](https://aistudio.google.com/apikey), quotas limités) ou `ANTHROPIC_API_KEY` (Claude, payant à l'usage). Si les deux sont présentes, Claude est utilisé sauf `TEXT_PROVIDER=gemini`. La même clé Gemini sert aux rendus photo (le modèle d'image peut exiger la facturation Google) ; alternative : `OPENAI_API_KEY` + `IMAGE_PROVIDER=openai`.

Les clés sans préfixe `NEXT_PUBLIC_` ne quittent jamais le serveur.

### 3. Lancer

```bash
npm install
npm run dev        # http://localhost:3000
```

Connectez-vous avec le compte `STUDIO_OWNER_EMAIL` : il devient automatiquement **administrateur** (uniquement s'il n'existe encore aucun administrateur).

### 4. Déployer (Vercel recommandé)

1. Importez le dépôt dans Vercel, ajoutez les variables d'environnement, déployez.
2. Renseignez `NEXT_PUBLIC_SITE_URL` avec l'URL finale (liens d'invitation).
3. Les générations IA durent jusqu'à quelques minutes : les routes concernées déclarent `maxDuration = 300` (vérifiez la limite de votre offre Vercel).

### 5. Inviter des collaborateurs

**Administration › Équipe › Inviter** : un lien d'invitation à usage unique est généré (aucun e-mail automatique — le SMTP par défaut de Supabase est très limité). Transmettez-le par un canal de confiance ; la personne choisit son mot de passe. Partagez ensuite des projets depuis l'onglet **Paramètres** de chaque projet (Lecture / Édition).

---

## Coûts (démarrage économique)

| Service | Rôle | Coût de départ |
| --- | --- | --- |
| **Supabase** | Base Postgres, authentification, stockage privé | Offre gratuite suffisante au début (500 Mo base, 1 Go fichiers ; le projet se met en pause après une semaine d'inactivité). Pro ≈ 25 $/mois pour les sauvegardes quotidiennes. |
| **Vercel** | Hébergement Next.js | Hobby gratuit (usage personnel) ; Pro 20 $/mois/membre si usage commercial. |
| **Claude (Anthropic)** | Analyse du brief, concepts, variantes, styliste, matières, collections, dossiers techniques | Paiement à l'usage (Opus 5.5 : 4 $ / M jetons en entrée, 20 $ / M en sortie). Ordres de grandeur estimés : analyse 0,02–0,08 $ ; 3 concepts 0,2–0,6 $ ; message styliste 0,02–0,10 $ ; dossier technique 0,2–0,5 $ ; collection de 4 produits 0,5–1,2 $. Pour réduire de ~40 % : `ANTHROPIC_MODEL=claude-sonnet-5-5`. |
| **Gemini 2.5 Flash Image** *(optionnel)* | Rendus photo | ≈ 0,04 $ par image. |
| **OpenAI gpt-image-1** *(alternative)* | Rendus photo | ≈ 0,04 à 0,25 $ par image selon qualité et taille. |

Usage typique d'un créateur actif (≈ 5 projets / mois) : **5 à 20 $/mois** d'IA. Les quotas journaliers (`AI_DAILY_LIMIT`, `IMAGE_DAILY_LIMIT`) plafonnent les dérapages ; la consommation réelle (jetons par membre et par type) est visible dans **Administration › Réglages**. Tarifs à vérifier sur les pages des fournisseurs, ils évoluent.

---

## Sécurité

- **RLS Postgres sur toutes les tables** `studio_*` : un utilisateur sans fiche membre active ne lit rien, même avec la clé publique ; un collaborateur ne voit que ses projets et ceux partagés avec lui ; seul l'administrateur gère l'équipe.
- **Stockage privé** : bucket `studio`, chemins `<projet>/…`, politiques identiques aux projets ; affichage par URL signées temporaires.
- Révocation **immédiate** (toutes les politiques exigent un membre actif) ; le compte Supabase n'est pas supprimé (projet potentiellement partagé).
- Clés API exclusivement côté serveur ; en-têtes de sécurité (anti-iframe, nosniff, noindex) ; proxy refusant tout accès non authentifié.
- Tests RLS : `supabase/tests/rls_test.sql` (rejouables sur un Postgres local, voir l'en-tête du fichier).

## Sauvegardes

- Toute la conception est en base (chaque version est un instantané immuable) ; fichiers dans le bucket privé.
- Offre gratuite : exportez régulièrement — `supabase db dump --linked -f sauvegarde.sql` (CLI Supabase) et téléchargez le bucket `studio` depuis le tableau de bord. Offre Pro : sauvegardes quotidiennes automatiques.

## Développement

```bash
npm run test        # tests unitaires (moteur de rendu, normalisation, descriptions)
npm run typecheck
npm run lint
npm run build
```

Architecture détaillée, choix techniques et feuille de route (dont la 3D) : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
