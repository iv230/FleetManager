# Fleet Manager

Application desktop Windows destinée à gérer des compagnies aériennes,
des aéroports, des avions et des routes pour Microsoft Flight Simulator.

## Tester la démo Windows x64

Exécuter l’installateur `*-setup.exe` puis ouvrir
**Fleet Manager** depuis le menu Démarrer. L’installation est limitée
à l’utilisateur courant. Le prototype est non signé. Si WebView2
est absent, l’installateur a besoin d’Internet pour le télécharger.
Le paquet inclut Node.js. Aucun outil de développement ni MSFS
n’est nécessaire sur le poste de test.

### Vérifier la lecture et l’écriture

1. Vérifier que **Hello World!** apparaît. Relancer la requête et basculer le thème.
2. Dans **Test du stockage local**, saisir `lf2`. Le champ doit afficher
   `LF`. Le bouton **Enregistrer et relire** reste désactivé et Entrée
   ne déclenche aucune requête. Quitter le champ pour afficher l’erreur.
3. Compléter avec `mn`. Le champ affiche `LFMN` et le bouton s’active.
   Choisir **Enregistrer et relire** ou appuyer sur Entrée.
   Le résultat doit afficher `LFMN`.
4. Ouvrir `%APPDATA%\FleetManager` dans l’Explorateur et vérifier le contenu
   de `demo-icao.json`.

```json
{
  "schemaVersion": 1,
  "icaoCode": "LFMN"
}
```

5. Fermer la fenêtre et vérifier que le processus Node de Fleet Manager
   s’arrête. À la réouverture, le champ est vide et le résultat affiche
   toujours `LFMN`.
6. Pour confirmer la lecture depuis le disque, fermer l’application,
   remplacer `LFMN` par `LFKJ` dans le fichier et relancer l’application.
   Le résultat doit afficher `LFKJ`.

Le test vérifie uniquement le format du code. Il ne crée aucun aéroport.
Chaque remplacement conserve la version précédente dans `demo-icao.json.bak`.
Si le JSON est invalide, le backend refuse de le remplacer. Fermer l’application
et corriger le document ou le déplacer avant de réessayer.

## Développer dans un navigateur

La démonstration fonctionne sans MSFS ni installation de Tauri.
Sur la VM Linux de développement, en l’absence de `APPDATA`, le backend
utilise `$XDG_CONFIG_HOME/FleetManager` ou `~/.config/FleetManager`.
Seul le bouton d’enregistrement ou la soumission par Entrée crée le fichier.

Prérequis pour le développement avec cette version du dépôt

- Node.js 24 à partir de la version 24.15.
- pnpm 10.34.10, version fixée dans `package.json`. Si nécessaire,
  installer cette version avec `npm install --global pnpm@10.34.10`.

À la racine du dépôt, exécuter les deux commandes suivantes.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Ouvrir [Fleet Manager](http://127.0.0.1:4200/). Le titre **Hello World!**
provient de [l’API locale](http://127.0.0.1:3000/api/hello). Le frontend
valide sa structure avant de l’afficher. Le bouton de vérification relance
la requête. Le sélecteur de thème agit pour la session en cours.

Les ports 3000 et 4200 doivent être libres. Arrêter les deux processus
avec Ctrl+C. Après une modification de `packages/contracts`, relancer
`pnpm dev` pour recompiler le contrat commun.

### Vérifier la connexion et la traduction

Pour lancer les processus séparément, exécuter
`pnpm --filter @fleet-manager/contracts build`, puis dans deux terminaux
à la racine du dépôt, lancer respectivement les commandes suivantes.

```sh
pnpm --filter @fleet-manager/backend dev
pnpm --filter @fleet-manager/frontend dev --configuration fr
```

Ouvrir [la version française](http://127.0.0.1:4200/fr/). Arrêter le backend et relancer la
vérification dans l’interface pour voir le message d’erreur. Redémarrer
le backend et choisir **Réessayer**. Le texte de la réponse HTTP reste
en anglais dans les deux versions de l’interface.

### Contrôles

| Commande | Effet |
| --- | --- |
| `pnpm format:check` | Vérifie le formatage du code et des configurations avec Prettier. |
| `pnpm format` | Applique le formatage. |
| `pnpm lint` | Analyse le TypeScript avec Biome et vérifie l’espacement des membres de classe. |
| `pnpm test` | Teste la règle d’espacement, les schémas, le serveur HTTP local et l’interface Angular. |
| `pnpm build` | Compile les contrats, le backend et les versions anglaise et française du frontend. |
| `pnpm --filter @fleet-manager/frontend extract-i18n` | Régénère le catalogue source dans `apps/frontend/src/locale`. |

Le build produit le serveur dans `apps/backend/dist` et les deux
interfaces dans `apps/frontend/dist/frontend/browser/{en,fr}`. La
commande `pnpm --filter @fleet-manager/backend start` démarre l’API
compilée. Pour le développement, `pnpm dev` fournit le serveur web et
le proxy HTTP.

### Générer l’installateur Windows

Sur un poste de compilation Windows x64 avec les prérequis ci-dessus,
installer également [les prérequis Windows de Tauri](https://v2.tauri.app/start/prerequisites/),
dont Rust stable MSVC et les outils de compilation Visual Studio pour C++.
Lancer à la racine du dépôt les commandes suivantes avec un accès Internet.

```sh
pnpm install --frozen-lockfile
pnpm desktop
```

L’installateur NSIS se trouve dans `apps/desktop/target/release/bundle/nsis/`.
Distribuer uniquement le fichier dont le nom se termine par `-setup.exe`.
Le développement web avec `pnpm dev` reste indépendant de Rust.

## Objectif

Fleet Manager est l'outil de référence pour maintenir un catalogue
personnel de flotte et de routes. Il doit être utilisable de manière
autonome, sans dépendre d'un classeur ou d'un format de travail propre à
un utilisateur particulier.

Le produit propose les opérations CRUD ainsi que l'import et l'export en
JSON afin que les utilisateurs restent libres de sauvegarder,
transférer, éditer ou traiter leurs données avec d'autres outils.

## Stack cible

-   Frontend : Angular 22, composants standalone.
-   UI : Angular Material exclusivement pour les composants d'interface.
-   Thèmes : thèmes clair et sombre cohérents, basés sur le système de
    theming Angular Material ; CSS custom limité au strict nécessaire.
-   Internationalisation : Angular i18n avec marqueurs `i18n` dans les
    templates et traductions intégrées à la compilation / au packaging,
    pas de changement de langue dynamique à l'exécution.
-   Backend : Node.js + TypeScript, API REST locale avec Express
    envisagé.
-   Contrats partagés : package TypeScript commun, schémas Zod et types
    inférés.
-   Persistance : fichiers JSON lisibles dans `%APPDATA%/FleetManager/`.
-   Démo Windows x64 avec Tauri 2, WebView2 et un processus Node
    compagnon, distribuée via un installateur NSIS.

## Documentation

-   [ARCHITECTURE.md](ARCHITECTURE.md) --- architecture technique et
    organisation du dépôt.
-   [PRODUCT_SPEC.md](PRODUCT_SPEC.md) --- périmètre fonctionnel et
    règles métier.
-   [DATA_MODEL.md](DATA_MODEL.md) --- modèle de données initial
    proposé.
-   [DECISIONS.md](DECISIONS.md) --- décisions prises et points restant
    à trancher.
-   [CONTRIBUTING.md](CONTRIBUTING.md) --- conventions de développement.
-   [QUALITY.md](QUALITY.md) --- exigences de qualité et stratégie de
    tests.
-   [AGENTS.md](AGENTS.md) --- consignes destinées aux agents de
    développement IA.

## Langue du projet

Le code, les commentaires, les noms de variables et les identifiants
techniques sont en anglais. Les messages de commit et les interactions
techniques avec les outils de développement sont également en anglais.
Les textes source de l'interface sont en anglais et traduits avec
Angular i18n. La documentation Markdown du dépôt reste en français.

## Principe de travail

L'agent peut prendre en charge l'implémentation, mais les changements
doivent rester compréhensibles et vérifiables. Privilégier des
incréments modestes, exécuter les contrôles pertinents et présenter
clairement les fichiers modifiés, les décisions prises et les éventuels
compromis. Ne jamais inventer une règle métier absente de la
documentation.
