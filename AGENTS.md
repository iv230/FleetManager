# AGENTS.md --- Instructions pour les agents de développement

## Mission

Tu travailles sur **Fleet Manager**, une application desktop Windows de
gestion de compagnies, d'aéroports, d'avions et de routes pour Microsoft
Flight Simulator.

Lis `README.md`, `ARCHITECTURE.md`, `PRODUCT_SPEC.md`, `DATA_MODEL.md`,
`DECISIONS.md`, `CONTRIBUTING.md` et `QUALITY.md` avant toute tâche qui
touche à l'architecture ou au modèle métier. Ces documents se complètent
; en cas de contradiction, signale-la au lieu de choisir
silencieusement.

## Principes non négociables

1.  **Pas de base de données.** La persistance se fait dans des fichiers
    JSON lisibles sous `%APPDATA%/FleetManager/`.
2.  **Import/export JSON obligatoire.** Les pages qui gèrent le CRUD
    d'une entité doivent proposer l'import et l'export en masse de cette
    entité au format JSON. Le format doit être documenté, validé et
    adapté à une utilisation hors de l'application. Ne pas développer
    d'import/export Excel ou CSV.
3.  **Pas de dépendance à efbX en V1.** L'architecture peut rester
    portable et permettre une intégration future, mais ne développe ni
    intégration efbX ni abstraction spéculative.
4.  **Frontend et backend séparés.** Le frontend Angular ne doit pas
    lire ou écrire directement les fichiers de données.
5.  **TypeScript de bout en bout**, avec contrats partagés et validation
    à l'exécution.
6.  **Ne pas inventer les règles métier.** Si une règle est ambiguë,
    demander confirmation ou documenter explicitement l'hypothèse.
7.  **Angular Material exclusivement pour les composants UI.** Ne pas
    introduire une seconde bibliothèque de composants. Maintenir une
    identité visuelle cohérente, limiter le CSS custom et utiliser le
    système de thèmes Angular Material.
8.  **Thèmes clair et sombre.** Les deux thèmes doivent être pris en
    charge et rester cohérents sur l'ensemble de l'application.
9.  **Internationalisation à la compilation.** Utiliser Angular i18n et
    les marqueurs `i18n` (et attributs associés) dans les templates. Les
    traductions sont intégrées lors du build/packaging ; ne pas
    implémenter de changement de langue dynamique à l'exécution.
10. **Conserver la maîtrise humaine.** Ne pas effectuer de refonte large
    ou de changement de dépendances sans expliquer le besoin. Produire
    des changements ciblés et vérifiables.

## Langue et conventions rédactionnelles

-   Tout le code est rédigé en anglais : noms de variables, fonctions,
    classes, types, fichiers source, constantes, identifiants, tests et
    chaînes techniques.
-   Tous les commentaires dans le code, docstrings, messages de commit,
    noms de branches et descriptions techniques destinées aux outils de
    développement sont en anglais.
-   Les interactions techniques avec les outils de développement
    (terminal, scripts, logs générés, prompts ou instructions destinés
    aux agents) sont en anglais lorsque leur contenu est contrôlé par le
    projet.
-   Les textes source de l'interface utilisateur sont rédigés en
    anglais, puis traduits avec Angular i18n dans les locales prises en
    charge.
-   Les documents Markdown du dépôt (`.md`) sont rédigés en français,
    car ils constituent la documentation de référence échangée avec le
    propriétaire du projet. Les extraits de code qu'ils contiennent
    respectent néanmoins les conventions anglaises.
-   Ne pas traduire les identifiants techniques, noms de propriétés JSON
    ou contrats API selon la langue de l'interface.

## Stack et conventions

-   Frontend : Angular 22, composants standalone, organisation par
    fonctionnalités.
-   UI : Angular Material.
-   Backend : Node.js + TypeScript, Express envisagé pour l'API REST
    locale.
-   Contrats : package partagé ; privilégier Zod pour définir les
    schémas, valider les entrées/sorties et inférer les types
    TypeScript.
-   Gestionnaire de paquets : pnpm workspaces envisagé.
-   Packaging : Tauri 2 / WebView2 envisagé, avec backend Node
    compagnon. Ne pas considérer le packaging comme résolu avant
    validation technique.

Ne crée pas de dossiers vides pour tous les types de composants Angular.
Ajoute `guards`, `resolvers`, `interceptors`, `models` ou `services`
uniquement lorsqu'ils sont réellement nécessaires.

## Règles de persistance et d'import/export

-   Les données doivent rester faciles à lire et à modifier
    manuellement.
-   JSON UTF-8, formaté avec indentation stable.
-   Prévoir une version de schéma (`schemaVersion`) et une stratégie de
    migration explicite si le format évolue.
-   Valider les données avant écriture.
-   Écrire de façon atomique (fichier temporaire puis remplacement) afin
    de limiter les risques de corruption.
-   Faire une sauvegarde avant les modifications destructrices ou les
    écritures qui remplacent un document existant.
-   Ne jamais écraser silencieusement un fichier illisible ou invalide.
-   Sérialiser les écritures concurrentes sur un même fichier.
-   Les chemins sont résolus côté backend à partir de l'environnement
    Windows ; ne pas coder en dur un chemin utilisateur.
-   L'import JSON doit valider le document complet avant toute
    modification des données.
-   Définir explicitement si chaque import est un remplacement complet
    ou une fusion ; ne jamais choisir silencieusement.
-   En cas d'import invalide, fournir des erreurs exploitables et ne
    modifier aucune donnée.
-   L'export doit produire un JSON complet, lisible, documenté et
    réimportable.

## Interface, thèmes et traductions

-   Le composant racine Angular assemble uniquement la structure de
    l’application. Extraire la barre d’outils et les écrans dans des
    composants dédiés.
-   Créer chaque pseudo-module directement sous `apps/frontend/src/app/`,
    sans dossier intermédiaire `features/`. Placer chaque écran dans
    `pages/<nom>/`, chaque composant secondaire dans `components/<nom>/`
    et les services du pseudo-module dans `services/`. Regrouper le
    TypeScript, le template, les styles et les tests du composant.
-   Injecter les services dans des champs `private readonly`. Les
    templates et les liaisons `host` accèdent uniquement aux méthodes
    et aux signaux exposés par le composant. Relayer les signaux en
    lecture seule par des champs `protected readonly`. Faire passer
    toute action par une méthode du composant qui appelle le service.
    Ne jamais exposer le service ni modifier un signal depuis la vue.
-   Faire passer tous les appels HTTP du frontend par des services
    Angular injectables. Ne jamais lancer une requête directement
    depuis un composant, y compris dans une démonstration.
-   Chaque méthode HTTP renvoie un `Observable<T>` RxJS de la réponse
    validée. Le composant s’abonne avec `takeUntilDestroyed`. Au démarrage,
    retourner le flux à `provideAppInitializer` pour qu’Angular s’y abonne.
    Utiliser `pipe()` dans le service ou le composant. Aucun `subscribe()`
    dans un service HTTP, aucune conversion en `Promise` ni `async/await`
    pour ces requêtes.
-   Regrouper les champs dans un élément `<form [formGroup]="form">`,
    y compris en cas de sauvegarde automatique. Déclarer les contrôles avec
    `this.fb.control()`. Séparer par une ligne vide les gardes, la
    validation et l’appel au service dans la méthode de soumission.
-   Désactiver tout bouton de validation tant que le formulaire associé
    n’est pas valide. Vérifier aussi la validité dans la méthode de
    soumission.
-   Respecter les conventions de `CONTRIBUTING.md` pour les membres
    de classe multilignes et le formatage des templates.
-   Utiliser les composants Angular Material pour les éléments
    d'interface.
-   Préférer les tokens, variables et mécanismes de theming Angular
    Material aux styles ad hoc.
-   Limiter les règles CSS spécifiques ; ne pas reproduire manuellement
    le style d'un composant Material.
-   Vérifier les deux thèmes clair et sombre lors de chaque changement
    UI significatif.
-   Garder une hiérarchie visuelle, des espacements, des couleurs et une
    typographie cohérents.
-   Marquer les textes destinés à l'utilisateur avec Angular i18n ; ne
    pas laisser de chaînes visibles codées en dur dans les templates.
    Grouper les identifiants par fonctionnalité avec un point
    (`@@icao.title`, `@@icao.readError`) et garder les catalogues plats.
-   Les catalogues de traduction sont sélectionnés et compilés/packagés
    par locale. Pas de service de traduction chargé dynamiquement à
    l'exécution, sauf décision explicite ultérieure.

## Sécurité de l'application locale

-   Si une API HTTP locale est utilisée, écouter uniquement sur
    `127.0.0.1`, pas sur toutes les interfaces réseau.
-   Ne pas exposer l'API sur le LAN.
-   Limiter les origines autorisées au frontend de l'application.
-   Ne pas supposer que « local » signifie automatiquement sûr : éviter
    les endpoints destructifs non protégés et valider toutes les
    entrées.
-   Ne jamais exposer au frontend des opérations arbitraires de
    lecture/écriture de fichiers.

## Règles métier connues

-   Les bases, départs et arrivées sont des codes ICAO de quatre lettres.
    Ne pas recréer une entité aéroport pour les saisir.
-   Un aéroport appartient automatiquement au réseau dès qu'au moins une
    route l'utilise ; ne pas maintenir un booléen réseau redondant.
-   Un aéroport peut être une base d'une compagnie indépendamment de son
    appartenance au réseau.
-   Chaque avion est une entrée individuelle, avec au minimum son type,
    son immatriculation et éventuellement son identifiant de Saved
    Airframe SimBrief.
-   Une route représente un secteur entre deux aéroports, avec une
    compagnie et un numéro de vol.
-   Lors de la création d'une route, l'interface doit pouvoir proposer
    la création de la route retour associée. Les numéros aller/retour
    peuvent être consécutifs lorsque les règles de la compagnie le
    permettent.
-   Les règles de numérotation, de compatibilité flotte, de bases et de
    compagnies doivent être configurables ou définies par les besoins
    métier confirmés. Ne pas inventer des standards ni imposer
    arbitrairement des plages par défaut.

## Façon de travailler

Avant de coder : 1. Reformule brièvement le besoin et les critères
d'acceptation. 2. Identifie les fichiers et couches concernés. 3.
Vérifie les conventions existantes dans le dépôt. 4. Signale les
ambiguïtés métier ou techniques qui bloquent réellement.

Pendant le travail : - Préfère un changement simple à une abstraction
prématurée. - N'ajoute pas de dépendance sans expliquer sa valeur. - Ne
mélange pas refactorisation et changement fonctionnel sans nécessité. -
Mets à jour la documentation si une décision d'architecture ou un
contrat change.

Après le travail : - Exécute les tests, le lint, le formatage et le
build pertinents disponibles. - Indique précisément les commandes
exécutées et leur résultat. - Signale les contrôles non exécutés et
pourquoi. - Résume les changements, les limites et les points
nécessitant une validation humaine. - Ne prétends jamais qu'un contrôle
a réussi s'il n'a pas été exécuté.

## À éviter

-   Ajouter SQLite, PostgreSQL, MongoDB, Prisma, Drizzle ou un autre
    système de base de données.
-   Ajouter un système de comptes, d'authentification multi-utilisateur
    ou de synchronisation cloud.
-   Introduire une architecture microservices.
-   Ajouter des couches génériques, événements ou plugins sans cas
    d'usage réel.
-   Faire dépendre le cœur métier de MSFS, SimBrief ou efbX.
-   Ajouter une bibliothèque UI en complément ou à la place d'Angular
    Material sans décision explicite.
-   Ajouter une solution de traduction runtime en parallèle d'Angular
    i18n.
