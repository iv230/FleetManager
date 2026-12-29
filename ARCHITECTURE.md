# Architecture technique

## 1. Vue d'ensemble

Fleet Manager est une application desktop Windows locale. Le frontend et
le backend sont deux projets distincts, développés en TypeScript et
regroupés dans un même dépôt.

``` text
┌───────────────────────────────────────────────┐
│ Application Windows                           │
│                                               │
│  ┌─────────────────────────────────────────┐  │
│  │ Frontend Angular 22                     │  │
│  │ UI / navigation / état / appels API     │  │
│  │ Angular Material / thèmes / i18n        │  │
│  └───────────────────┬─────────────────────┘  │
│                      │ HTTP local             │
│  ┌───────────────────▼─────────────────────┐  │
│  │ Backend Node.js + TypeScript            │  │
│  │ API / règles métier / validation / I/O  │  │
│  └───────────────────┬─────────────────────┘  │
│                      │                        │
│  ┌───────────────────▼─────────────────────┐  │
│  │ Fichiers JSON                           │  │
│  │ %APPDATA%/FleetManager/                 │  │
│  └─────────────────────────────────────────┘  │
└───────────────────────────────────────────────┘

        Package partagé : contrats et schémas
```

Le frontend ne connaît pas le système de fichiers. Le backend est
l'unique propriétaire de la persistance et des règles métier.
L'import/export JSON passe par des endpoints métier dédiés et validés,
jamais par un accès arbitraire au disque.

## 2. Dépôt et organisation

Monorepo avec pnpm workspaces :

``` text
fleet-manager/
  apps/
    frontend/              # Angular 22
    desktop/               # Tauri 2, Windows x64
    backend/               # Node.js + TypeScript + Express
  packages/
    contracts/             # Schémas Zod et types partagés
  docs/
  pnpm-workspace.yaml
  package.json
  AGENTS.md
  README.md
  ARCHITECTURE.md
  PRODUCT_SPEC.md
  DATA_MODEL.md
  DECISIONS.md
  CONTRIBUTING.md
  QUALITY.md
```

Les applications restent indépendantes dans leur cycle de développement
et leur compilation. Le package `contracts` est leur dépendance commune.

### Frontend Angular

Le composant racine `App` assemble `Toolbar` et le `RouterOutlet`
dans un panneau Angular Material. Les liens de `mat-tab-nav-bar`
suivent l’état du routeur. Les chemins `/dispatch` et `/edit` affichent les
deux écrans parents. Le chemin vide, l’ancien chemin `/view` et les chemins inconnus
redirigent vers `/dispatch`. Les pages Dispatch et Édition sont chargées à la demande avec `loadComponent`.
Le troisième onglet utilise `loadComponent` pour charger la démonstration
temporaire et son formulaire ICAO uniquement à l’ouverture de `/hello-world`.

À chaque ouverture, `Dispatch` lit les compagnies, les réseaux, les routes, les avions et leurs types en parallèle
avec `forkJoin`. La fonction `routeOptions` de `app/routes/` associe chaque secteur
à son réseau, à sa compagnie et aux bases desservies. Le formulaire de la page
filtre ces options en mémoire. Chaque liste applique les critères des autres champs.
Une immatriculation détermine la compagnie et le type affichés sans écrire ces valeurs
dans les contrôles correspondants. La recherche textuelle limite les propositions de routes
et le tirage aléatoire. Le composant `RouteCard` affiche le résultat
sans requête supplémentaire. La page enregistre les identifiants de compagnie, réseau,
route, type et avion, le code de base, la recherche libre et l’état du volet dans
`localStorage` sous la clé `fleet-manager.dispatch`. Les versions compilées
française et anglaise partagent cette origine. Comme pour les volets d’Édition,
la mémoire est limitée à cette origine, qui peut changer au redémarrage de Tauri.

La restauration attend le chargement du catalogue. Elle retrouve le secteur choisi
puis vérifie la compatibilité des filtres mémorisés avec le catalogue actuel. La page
recalcule les avions compatibles et le lien SimBrief. Elle ne stocke ni copie
du catalogue ni URL. Si le stockage est inaccessible, le formulaire reste
utilisable. La réinitialisation supprime la clé.

Le fichier `app/routes/data/airport-names.json` est une ressource statique de consultation.
Il provient du fichier [airports.csv d’OurAirports](https://ourairports.com/data/) publié
dans le domaine public. Pour le régénérer, conserver les lignes dont `icao_code`
correspond à `^[A-Z]{4}$`, indexer par ce code et trier les clés. Chaque valeur est un tableau de
quatre chaînes `[name, municipality, iata_code, iso_country]`. Laisser une
chaîne vide pour un champ absent, une commune déjà présente dans le nom
(sans distinction de casse) ou un territoire sans drapeau. Formater avec
Prettier. La recherche inclut l’IATA. Le stockage, les filtres de base et
la transmission à SimBrief utilisent toujours les codes ICAO.

Le fichier `app/routes/data/airline-brands.json` associe un code ICAO de
compagnie à un tableau `[pays, logo?]`. Le pays est un code ISO à deux
lettres. Le chemin du logo est relatif au répertoire local `airlines/`.
Ces données sont indépendantes des bases et des libellés choisis dans Édition.

- Le catalogue [Soaring Symbols](https://soaringsymbols.org/) fournit le
  pays et les images de marque. Privilégier `icon.svg` puis `logo.svg`.
  Pour un code partagé, retenir la marque principale. TVF utilise le
  logo Transavia avec le pays FR, EZS et EJU celui d’easyJet avec CH et AT.
- Le [répertoire de la FAA](https://www.faa.gov/air_traffic/publications/atpubs/cnt_html/chap3_section_3.html)
  complète les pays manquants après conversion en codes ISO. Pour BER,
  réattribué, conserver uniquement le pays du nouvel opérateur.
- Les images PNG de BCS, CCM, CRL, FBU, HOP et REU dans `src/assets/airlines`
  proviennent du répertoire [FlightAware](https://www.flightaware.com/images/airline_logos/90p/CCM.png)
  (fichiers nommés selon le code ICAO). Les logos servent à identifier
  les compagnies et restent la propriété de leurs titulaires.

La compilation Angular copie les drapeaux SVG 3:2 de
[country-flag-icons](https://www.npmjs.com/package/country-flag-icons),
les logos et les notices dans chaque version linguistique. Le carton
utilise des chemins relatifs à la langue active. Le nom du pays vient
de `Intl.DisplayNames` dans cette langue. Aucune requête externe ni
police emoji n’est nécessaire. Une donnée absente est omise.

Dans Édition, les fichiers de `app/catalog/data/` associent les codes ICAO
aux noms proposés par le formulaire. Ce sont des suggestions hors ligne,
sans incidence sur les contrôles du backend, les imports ou les données déjà enregistrées.

- `airline-names.json` reprend les libellés anglais de [Wikidata, P230](https://www.wikidata.org/wiki/Property:P230)
  sans date de dissolution (P576). Seuls les codes de trois lettres avec un seul
  libellé distinct sont retenus. Les [codes d’Aviation Shop](https://github.com/AviationShop/airline-codes)
  complètent les entrées absentes ou ambiguës.
- `aircraft-names.json` associe les colonnes `ICAO_Code` et `Model_FAA` de la
  [base FAA d’octobre 2024](https://www.faa.gov/airports/engineering/aircraft_char_database).
  Les [libellés d’Aviation Shop](https://github.com/AviationShop/aircraft-type-designators)
  sont prioritaires lorsqu’ils existent. Le code A306 désigne la famille Airbus A300-600.

La roue crantée charge `SettingsPopover` à la demande. Le panneau
non modal reste ancré sous le bouton, en haut à droite, avec
`CdkConnectedOverlay`. Il ne peut pas être déplacé et laisse la page
accessible sans voile. Chaque sélection de l’utilisateur déclenche
l’enregistrement du formulaire valide. L’ouverture du panneau et la
réinitialisation des contrôles ne déclenchent aucune écriture.

Au démarrage, la fonction passée à `provideAppInitializer` renvoie le flux de
`SettingsService.load()` à Angular, qui attend sa fin avant d’afficher
la page. Le service applique le thème via `ThemeService`, qui définit
`color-scheme` sur la racine du document pour inclure les menus et les
dialogues. `SettingsPopover` écoute `form.valueChanges` et applique le
thème immédiatement. Il sérialise les écritures avec `concatMap` et
ignore les sélections intermédiaires en attente. Le service conserve
la dernière réponse confirmée pour pouvoir restaurer les préférences.
Une réponse intermédiaire ne doit ni rétablir un ancien thème ni
provoquer un changement de langue.
En cas d’échec de la dernière écriture, le thème et le formulaire
retrouvent les dernières valeurs confirmées par le backend.

Chaque pseudo-module Angular est un dossier directement sous
`apps/frontend/src/app/`. Un écran principal se place dans
`pages/<nom-écran>/` et un composant secondaire dans
`components/<nom-composant>/`. Chaque dossier de composant regroupe
ses fichiers TypeScript, HTML, SCSS et de test. Les services propres à
la fonctionnalité se trouvent dans son dossier `services/`.

**Tous les appels HTTP du frontend passent par des services Angular.**
Le service choisit l’URL, effectue la requête et valide la réponse avec
le contrat partagé. Il renvoie un `Observable<T>` RxJS de la réponse.
Le composant s’abonne avec `takeUntilDestroyed`. Les deux peuvent
composer les opérations avec `pipe()`. Le service ne s’abonne pas et
aucune requête HTTP du frontend ne passe par une `Promise`.
Le composant présente l’état et transmet les actions de
l’utilisateur. Il n’utilise directement ni `HttpClient`, ni `httpResource`,
ni `fetch`.

Les services injectés restent privés. Le template et les liaisons
`host` lisent les signaux du composant et appellent ses méthodes.
Le composant peut reprendre directement la référence d’un signal en
lecture seule du service. Il conserve ainsi la réactivité sans copier
l’état. Les actions de l’utilisateur passent par le composant, qui
délègue les opérations au service.

Dans le prototype, la page `HelloWorld` fournit `HelloWorldService` à
son échelle. La page s’abonne au flux de `load()` à l’ouverture et
lors d’un rafraîchissement. Elle relaie les signaux `message`, `isLoading`
et `hasError`. Son bouton appelle la méthode `reload()` de la page.
Le service `ThemeService` est partagé à l’échelle de l’application.

La page accueille aussi le composant `IcaoTest`. Il construit son
formulaire réactif typé avec `FormBuilder.nonNullable` et `this.fb.control()`.
La directive `IcaoCodeDirective` filtre la saisie et le collage avant
la mise à jour du contrôle. Elle conserve au maximum quatre lettres de
A à Z et les passe en majuscules. Le champ reste obligatoire et utilise
le motif du contrat partagé. Le composant traite
`ngSubmit` et transmet les valeurs valides à son service privé
`IcaoTestService`. Le service enchaîne l’écriture et la relecture avec
`switchMap` et renvoie la réponse de la relecture. Le composant
s’abonne et relaie les signaux de lecture `state` et `isBusy`.
La valeur saisie et le résultat lu restent indépendants.

| Élément | Emplacement dans `apps/frontend/src/app/` |
| --- | --- |
| Composant racine | `app.ts` et fichiers associés |
| Routes Angular | `app.routes.ts` |
| Dispatch et édition | `core/pages/dispatch/` et `core/pages/edit/` |
| Paramètres | `core/components/settings-popover/` |
| Préférences | `core/services/settings.service.ts` |
| Barre d’outils | `core/components/toolbar/` |
| Thème | `core/services/theme.service.ts` |
| Écran de démonstration | `hello-world/pages/hello-world/` |
| Service de démonstration | `hello-world/services/hello-world.service.ts` |
| Formulaire de test ICAO | `hello-world/components/icao-test/` |
| Accès HTTP au test ICAO | `hello-world/services/icao-test.service.ts` |

La page `Edit` charge les cinq collections avec `forkJoin`, puis relit la
collection modifiée après chaque opération réussie. Chaque volet utilise
`mat-expansion-panel` et un `mat-table` dont les colonnes suivent les
champs de sa ressource. `catalog/components/catalog-dialog/` réutilise
un formulaire réactif (`FormBuilder.record`) en création et en modification.
Le dialogue d’édition confirme aussi la suppression. Le composant
`ImportDialog` confirme séparément la fusion JSON sans écrasement.
La directive `core/directives/icao-code.directive.ts` normalise les codes
pendant la saisie dans la démo et le catalogue. Le stockage local du
navigateur conserve les clés des volets ouverts lors de la navigation.
Les sélections affichent les libellés, mais envoient les identifiants stables.
Le service de routes envoie l’aller et le retour ensemble à `POST /api/routes/pair`.

Les services du [catalogue](CATALOG_API.md) se trouvent dans
`app/catalog/services/`. Chaque ressource possède un service injectable
distinct (`AirlineService`, `AircraftTypeService`,
`NetworkService`, `AirframeService`, `RouteService`). Leur classe abstraite
`CatalogService` regroupe `list()`, `get(id)`, `create(input)`,
`update(id, input)`, `delete(id)`, `exportJson()` et `importJson(value)`.

Chaque abonnement déclenche sa propre requête. Les services ne gardent
aucune copie du catalogue. Ils valident les réponses et le document à
importer avec les contrats partagés. Les erreurs de validation et les
erreurs HTTP remontent à l’abonné. La suppression et l’import émettent
une valeur `void` à réception du statut 204.

Les pseudo-modules `routes/` et `simbrief/` se trouvent à côté
de `hello-world/`. Créer les sous-dossiers comme `models/`, `guards/`
et `resolvers/` uniquement lorsqu’ils contiennent du code.

`routes` est la première fonctionnalité métier centrale. `simbrief` est
isolée afin que l'intégration externe ne contamine pas le cœur de
gestion des routes. Les écrans ou fonctionnalités autonomes
`airlines` et `fleet` pourront être créés lorsqu'ils seront nécessaires.

Au sein d'une classe, on sépare les différents membres de classe par
blocks cohérents. D'abbord les injections, puis les signaux d'inputs,
les signaux d'outputs, les viewChild, les signaux locaux... Une ligne
est sautée entre chaque block.

### Angular Material, thèmes et styles

Angular Material est la bibliothèque de composants UI de référence et
doit être utilisée exclusivement pour les composants d'interface.

-   Utiliser les composants et patterns Angular Material plutôt que
    créer des contrôles maison.
-   Construire les thèmes clair et sombre avec les mécanismes de theming
    Material et ses tokens.
-   Maintenir une palette, une typographie, des niveaux d'élévation, des
    espacements et des états cohérents.
-   Limiter le CSS custom aux besoins de mise en page ou aux cas non
    couverts par Material.
-   Éviter les surcharges profondes des styles internes des composants
    Material.
-   Délimiter les panneaux flottants et les boîtes de dialogue avec
    une bordure de 1 px de couleur `--mat-sys-outline` dans les deux
    thèmes. Utiliser la classe partagée `app-floating-panel` sur la
    surface visible, via `panelClass` pour les listes de `mat-select`.
-   Vérifier les vues dans les deux thèmes.

Le choix du thème (clair/sombre) peut être proposé à l'utilisateur et
appliqué à l'exécution. Cette préférence de thème est indépendante de la
stratégie de traduction.

### Internationalisation et langue du code

Le code source du projet est entièrement en anglais : identifiants, noms
de fichiers source, commentaires, tests et chaînes techniques. Les
messages de commit et les interactions techniques avec les outils de
développement sont également en anglais.

Les textes source visibles dans l'interface sont rédigés en anglais et
marqués pour traduction. Utiliser le système Angular i18n : - Marquer
les textes visibles dans les templates avec `i18n` et les attributs de
traduction appropriés. - Extraire les messages et maintenir les
catalogues de traduction par locale. - Compiler et packager une version
par langue/localisation. - Ne pas charger ou basculer les traductions
dynamiquement à l'exécution. - Ne pas ajouter de framework de traduction
runtime en parallèle.

Le prototype utilise l’anglais comme langue source et la traduction
française pour valider la compilation par langue. Le catalogue source
est généré par Angular. Les identifiants de messages sont stables.
Si la langue effective change, l’interface recharge la version compilée
cible avec le même chemin, les paramètres de requête et le fragment.
Après un choix dans les paramètres, un indicateur temporaire dans
`sessionStorage` permet de rouvrir le panneau une seule fois après
le rechargement. Si ce stockage est indisponible, le changement de
langue fonctionne et le panneau reste fermé.
Aucun catalogue de traduction n’est chargé à l’exécution.

### Backend

Organisation indicative :

``` text
apps/backend/src/
  api/
    routes/
    middleware/
  domain/
    catalog.ts
  infrastructure/
    persistence/
      json/
  config/
  app.ts
  server.ts
```

-   `domain` contient les règles métier et ne dépend pas d'Express ni du
    système de fichiers.
-   `api` adapte les requêtes HTTP aux cas d'utilisation.
-   `infrastructure/persistence/json` implémente la persistance JSON.
-   `config` centralise la résolution des chemins et la configuration
    locale.

L'organisation peut être simplifiée au démarrage ; ne pas créer de
couches ou dossiers sans code réel.

## 3. Contrats partagés et validation

Le package `packages/contracts` contient les schémas d'échange entre
frontend et backend.

Approche recommandée : - Définir les schémas avec Zod. - Inférer les
types TypeScript depuis les schémas (`z.infer`). - Valider les entrées
HTTP côté backend, même si le frontend les valide déjà. - Garder les
DTO/API distincts des structures internes si leurs besoins divergent. -
Ne pas dupliquer manuellement les mêmes interfaces dans les deux
applications.

Une spécification OpenAPI générée n'est pas nécessaire en première
intention : les deux côtés étant TypeScript, un package de contrats
partagé est plus direct.

## 4. Persistance JSON

Répertoire cible :

``` text
%APPDATA%/FleetManager/
  data/
    airlines.json
    aircraft-types.json
    networks.json
    airframes.json
    routes.json
  settings.json
```

Le backend résout `%APPDATA%` à l'exécution. Aucun chemin absolu propre
à une machine ne doit être commité.

Principes : - Fichiers JSON UTF-8, lisibles et indentés. - Chaque
document de données possède une version de schéma. - Validation Zod à la
lecture et avant écriture. - Écriture atomique via fichier temporaire et
remplacement. - Sauvegarde avant remplacement d'un fichier existant. -
Erreur explicite et non destructive en cas de JSON invalide. - Gestion
des écritures concurrentes. - Les données restent accessibles à
l'utilisateur dans le système de fichiers.

Il n'y a pas de base de données, ni de couche ORM, ni de serveur de
données externe.

### Import et export JSON

Les contrats distinguent le document local (`document`), le format
d’échange v3 (`portable`) et les formats acceptés à l’import (`file`).
Le backend traduit les références dans `catalog-exchange.ts`. À l’import,
la résolution des codes ICAO et des réseaux se fait sous le même verrou
que la validation et la sauvegarde. Aucun identifiant local n’est déduit
côté Angular. Les formats acceptés et les clés de rapprochement figurent
dans [l’API du catalogue](CATALOG_API.md#import-et-export).

L'application propose l'import et l'export en masse des données des
entités gérées par CRUD.

-   Le format d'échange est JSON, UTF-8, documenté et versionné.
-   Les exports doivent être lisibles et pouvoir être réimportés.
-   Les imports doivent valider la structure, la version, les références
    et les contraintes métier avant d'écrire quoi que ce soit.
-   Une erreur d'import ne doit entraîner aucune modification partielle.
-   Une sauvegarde des données existantes doit être effectuée avant un
    import qui les remplace ou les modifie.
-   Le comportement de chaque import (remplacement complet ou fusion)
    doit être explicite dans l'interface et la documentation ; ne pas le
    déduire silencieusement.
-   Les imports ne doivent jamais accepter un chemin arbitraire ou
    écrire en dehors du répertoire de données.

L'import/export est une fonction du produit, pas un mécanisme d'accès
générique au système de fichiers.

### Cohérence entre fichiers

Les données sont réparties en fichiers par type d'entité. Une opération
qui modifie plusieurs fichiers doit valider toutes les modifications
avant écriture et prévoir un mécanisme de sauvegarde cohérent afin de
limiter les états partiellement appliqués.

Les identifiants internes doivent être stables et indépendants des codes
métier (ICAO, immatriculation, numéro de vol).

## 5. API locale

Le backend expose une API REST consommée par Angular.

Principes : - Écoute sur `127.0.0.1` uniquement. - Port local
choisi/configuré de façon fiable ; éviter les collisions et rendre
l'adresse disponible au frontend. - CORS limité à l'origine attendue. -
Validation stricte des paramètres, corps et identifiants. - Erreurs API
cohérentes et exploitables par l'interface, avec des codes HTTP
idiomatiques. - Pas d'API générique permettant de lire/écrire n'importe
quel chemin du disque. - Les opérations d'import/export sont des
endpoints métier dédiés, avec validation et limites de taille adaptées.

### Préférences de l’application

`GET /api/settings` renvoie les préférences et `resolvedLanguage`
(`en` ou `fr`). Si le fichier est absent, le serveur utilise les valeurs
par défaut ci-dessous sans écrire sur le disque. `PUT /api/settings`
attend uniquement `language` (`auto`, `en` ou `fr`) et `theme` (`system`,
`light` ou `dark`). Il remplace les deux préférences et renvoie le même
format que la lecture après enregistrement.

```json
{
  "schemaVersion": 1,
  "language": "auto",
  "theme": "system"
}
```

Seul le backend fixe la version de `settings.json`. La langue calculée
en mode automatique suit `Accept-Language` et reste hors du fichier.
Le stockage partagé `JsonStore` valide les documents avant écriture et
à la lecture, sérialise les écritures, sauvegarde la version précédente
dans un fichier `.bak` et remplace le document par renommage.
Un document illisible ou incompatible reste intact. L’interface démarre
avec les valeurs par défaut et propose de réessayer la lecture depuis
les paramètres avant toute nouvelle écriture.

### Contrat de démonstration

Le serveur de développement Angular sur `http://127.0.0.1:4200`
transmet les requêtes `/api/**` à Express sur `http://127.0.0.1:3000`.
Chaque serveur Angular compile une langue. Le premier sert `/en/` et
transmet `/fr` et `/fr/` au second sur le port 4201.

Les deux instances de `ng serve` partagent le même répertoire de cache
Vite alors que leurs dépendances de traduction diffèrent. Si le serveur
français reconstruit ce cache, le serveur anglais peut perdre le module
`@angular/localize/init`. L’option `serve.options.prebundle` est donc
désactivée pour les deux langues. Angular inclut les dépendances dans
les fichiers servis en développement. Le rechargement à chaud reste
actif et la compilation Windows est inchangée.

Le navigateur utilise une URL relative de même origine. Le backend
n’active pas CORS et refuse les origines étrangères. Ces ports fixes
sont réservés au prototype.

`GET /api/hello` ne prend aucun paramètre ni corps. La réponse HTTP 200
est validée par `helloResponseSchema` avant envoi et après réception.

```json
{ "message": "Hello World!" }
```

Les erreurs prévues ont la forme `{ "error": "Not found" }`. Les codes
sont 400 pour les paramètres ou le corps inattendus, 403 pour un hôte ou
une origine refusés et 404 pour une ressource inconnue. Après cinq
secondes sans réponse, une erreur HTTP ou une réponse invalide, Angular
affiche une erreur traduite et propose de relancer la requête.

#### Test de persistance ICAO

- `PUT /api/hello/icao` reçoit `{ "icaoCode": "LFMN" }`. L’origine de
  l’interface est requise. Le backend accepte uniquement un corps JSON
  de 1 Kio maximum. Le schéma partagé accepte quatre lettres ASCII,
  puis les convertit en majuscules. Le serveur répond 204 sans corps
  après l’écriture.
- `GET /api/hello/icao` relit le disque sans cache au démarrage et après
  chaque écriture réussie. Il renvoie `{ "icaoCode": "LFMN" }` ou
  `{ "icaoCode": null }` si le fichier est absent. Le service valide la
  réponse et signale tout écart avec le code envoyé.
- Le stockage de démonstration est isolé dans
  `%APPDATA%/FleetManager/demo-icao.json`. Le document contient
  `schemaVersion: 1` et `icaoCode`. Une version inconnue ou un fichier
  invalide entraîne un refus de lecture et de remplacement (409).
  Toute évolution du format nécessitera une migration explicite.
- Le backend sérialise les écritures. Il crée un fichier temporaire
  exclusif dans le même dossier, valide le fichier existant, le copie
  dans `demo-icao.json.bak` puis le remplace par renommage. Si une
  interruption laisse un fichier `demo-icao.json.tmp`, fermer toutes les
  instances et déplacer ce fichier avant de réessayer.
- Un corps trop volumineux entraîne une réponse 413, un type non pris
  en charge une réponse 415 et une erreur d’accès au disque une réponse
  500. L’API ne divulgue aucun chemin local.

### Catalogue

Chaque [entité](DATA_MODEL.md) possède son routeur Express dans
`api/routes/`. Le routeur commun `collection.ts` applique le même
[contrat HTTP](CATALOG_API.md) aux cinq ressources. Les chemins et les
schémas Zod sont définis dans `packages/contracts/src/catalog.ts`.

`CatalogStore` sérialise les écritures et prend un verrou exclusif
`data/catalog.lock` entre instances. Il charge les cinq collections et
appelle `validateCatalog` avant et après mutation. Seul le fichier de
la collection visée est remplacé par `JsonStore`, avec sauvegarde
adjacente `.bak`. Une lecture simple ne charge que la collection demandée.

## 6. Packaging Windows

La démo cible exclusivement Windows x64. La commande `pnpm desktop`
compile les deux versions d’Angular et le backend, puis prépare les
ressources et produit un installateur NSIS pour l’utilisateur courant.
Le script `scripts/prepare-windows.mts` regroupe le serveur Express et
ses dépendances avec esbuild et vérifie les empreintes SHA-256 du
runtime Node Windows et de sa licence avant de les inclure.

Au démarrage, Tauri lance `runtime/node.exe` avec `runtime/server.cjs`
sans console. Express écoute sur `127.0.0.1` et demande au système
un port libre. Il envoie le port sur sa sortie standard lorsque le
serveur est prêt. Tauri ouvre alors WebView2 sur cette origine locale.

Express sert uniquement les fichiers statiques de `runtime/web/` et
l’API sur le même port. La racine dirige la fenêtre vers le build
`fr` ou `en` selon la préférence enregistrée ou la langue acceptée par
WebView2, avec l’anglais par défaut. Express sert le document Angular
de la langue concernée lors du rechargement d’un chemin de navigation. La
fermeture du canal d’entrée du processus compagnon déclenche son arrêt.

La persistance couvre les préférences, le test ICAO et le catalogue. La signature et les mises à jour
automatiques restent hors du périmètre
de cette démo.

## 7. Intégrations

### SimBrief

Le composant Angular `simbrief/components/dispatch-panel` reçoit le vol, le type et l’avion
choisis dans le formulaire unique de Dispatch. Sans immatriculation, il propose les mêmes
avions compatibles que le panneau principal. L’événement `aircraftSelected` met à jour
le contrôle `airframeId` du parent. La mini-carte remplace alors la liste et le lien
SimBrief reflète la sélection. Si le chargement des avions ou des types échoue, l’utilisateur
peut toujours préparer un vol sans avion. La fonction `routes/compatible-aircraft`
filtre la flotte sans dépendre de SimBrief.

`simbrief/dispatch-url.ts` construit un lien vers
`https://dispatch.simbrief.com/options/custom` avec `URLSearchParams`.
Les paramètres `airline`, `fltnum`, `orig` et `dest` suivent le
[guide de redirection](https://forum.navigraph.com/t/dispatch-redirect-guide/5299).
Le préfixe ICAO de la compagnie est retiré du numéro s’il est déjà présent.
Le paramètre `route` est réservé à un itinéraire détaillé, absent du catalogue.
Avec un type seul, `type` contient son code ICAO et `reg` est omis.
Avec un avion, `reg` contient son immatriculation et `type` son
[Internal ID](https://forum.navigraph.com/t/directly-call-dispatch-url-and-set-specific-aircraft/7315)
ou, à défaut, le type ICAO. Aucun appel de génération ni authentification dans l’application.

La navigation de la fenêtre Tauri reste limitée à l’origine locale.
Pour une demande de nouvelle fenêtre, `apps/desktop/src/dispatch.rs` accepte
uniquement le préfixe HTTPS exact de cette page de planification avec sa requête.
`ShellExecuteW` ouvre ce lien dans le navigateur par défaut, sans interpréteur
de commandes. La création d’une seconde fenêtre WebView2 reste refusée.
Les liaisons Windows utilisent `windows-sys`, déjà présent dans le verrou Cargo.

### efbX

Aucune intégration efbX n'est prévue en V1. Garder le cœur métier
indépendant de l'interface et des plateformes, sans ajouter de couche
d'abstraction ou de dépendance efbX prématurée.

## 8. Hors périmètre

-   Base de données.
-   Comptes utilisateurs, multi-utilisateur ou synchronisation cloud.
-   Intégration efbX en V1.
-   Connexion directe à MSFS ou suivi temps réel des vols.
-   Architecture microservices.
-   Import/export Excel ou CSV.
