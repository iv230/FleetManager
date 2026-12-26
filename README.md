# Fleet Manager

Application desktop Windows destinée à gérer des compagnies aériennes,
des aéroports, des avions et des routes pour Microsoft Flight Simulator.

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
-   Packaging Windows envisagé : Tauri 2 + WebView2, avec le backend
    Node comme processus compagnon/sidecar. Les modalités précises de
    packaging restent à valider.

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
