# Fleet Manager

Application desktop Windows destinée à gérer des compagnies aériennes,
des réseaux, des avions et des routes pour Microsoft Flight Simulator.

## Catalogue

L’onglet **Édition** présente les cinq entités du [modèle](DATA_MODEL.md).
Il mémorise les volets ouverts dans le stockage local de l’origine courante.
Le port peut changer au redémarrage de l’application Windows.

1. Créer une compagnie. Saisir ses bases en codes ICAO séparés par des virgules
   (par exemple `LFMN, FMEE`) ou laisser le champ vide.
2. Ajouter les types d’avions, puis créer les réseaux de chaque compagnie.
3. Enregistrer les avions avec leur immatriculation et leur éventuel identifiant SimBrief.
4. Saisir les codes ICAO de départ et d’arrivée directement dans la route.
   Cocher **Créer le vol retour** pour obtenir un numéro de retour et un
   identifiant de paire modifiables. Une seule validation enregistre les deux vols.

Dans les formulaires **Compagnies** et **Types d’avions**, un code ICAO connu
propose un nom modifiable. Vous pouvez aussi rechercher par nom ou code dans
le champ **Nom** et choisir une suggestion pour remplir les deux champs.
Les suggestions sont disponibles hors ligne. Un code absent du répertoire reste
utilisable avec un nom saisi à la main. Les imports conservent leurs propres noms.

Chaque tableau affiche 20 lignes par défaut. Le sélecteur permet de choisir
10, 20, 50 ou 100 lignes. La recherche porte sur les colonnes affichées
de toutes les pages du volet, sans distinction de casse ni d’accents.
Elle revient à la première page et ne modifie pas les autres volets.
L’export JSON conserve la collection complète, même après filtrage.

La suppression demande confirmation et reste bloquée pour une entrée référencée.
Les icônes de transfert de chaque volet donnent accès à l’[import et à l’export JSON](CATALOG_API.md).
L’import ajoute les nouveautés, ignore les entrées identiques et annule
toute l’opération en cas de conflit. Il conserve les entrées absentes du fichier.

Pour partager une flotte, mettre à jour les deux installations puis **refaire
l’export depuis l’installation d’origine**. Les nouveaux fichiers utilisent
les codes ICAO des compagnies et des types. Si ces deux références existent
déjà sur la cible, seul le fichier des avions est nécessaire. Sinon, importer
d’abord les compagnies et les types manquants. Pour les routes, ajouter
aussi les réseaux avant l’import.

En cas d’erreur, survoler le message pour voir le détail ou cliquer dessus
pour le garder affiché et le copier. Les anciens fichiers restent utilisables
avec leurs identifiants locaux d’origine.

**Pour les essais antérieurs de la MR 4**, conserver `data/airports.json`
avec les autres fichiers. Il permet de convertir les anciennes références
en codes ICAO. L’application le laisse intact.

## Tester la démo Windows x64

Exécuter l’installateur `*-setup.exe` puis ouvrir
**Fleet Manager** depuis le menu Démarrer. L’installation est limitée
à l’utilisateur courant. Le prototype est non signé. Si WebView2
est absent, l’installateur a besoin d’Internet pour le télécharger.
Le paquet inclut Node.js. Aucun outil de développement ni MSFS
n’est nécessaire sur le poste de test.

### Navigation et préférences

L’application s’ouvre sur **Dispatch** (`/dispatch`). Dans un même panneau, choisissez
la compagnie, le réseau, la base, le type d’avion, l’immatriculation ou la route dans l’ordre souhaité.
Par exemple, une immatriculation affiche sa compagnie et son type et limite les routes disponibles.
Effacer cette immatriculation libère les critères déduits et conserve ceux que vous avez choisis.
À l’inverse, choisissez une route puis rouvrez le panneau pour voir les avions compatibles.
Une base facultative limite la liste aux vols qui en partent ou qui y arrivent.
Sans filtre, les vols entre deux escales restent disponibles.

Dans **Route**, recherchez un numéro de vol, un code ICAO ou IATA, le nom d’un aéroport ou sa ville.
Les termes peuvent être combinés sans tenir compte des majuscules ni des accents.
Par exemple, `nice heathrow` affiche les vols entre les deux aéroports dans les deux sens.
Sélectionnez une proposition au clic ou au clavier. **Aléatoire** tient compte de la recherche.
Les noms proviennent d’un extrait local du [répertoire OurAirports](https://ourairports.com/data/).
La fiche affiche le code ICAO en grand et le code IATA à côté de **Départ**
ou **Arrivée** quand il est connu. Par exemple, `NCE LHR` permet de rechercher
un vol entre Nice et Londres Heathrow. Le lien SimBrief conserve les codes ICAO.

Le drapeau accompagne le nom de l’aéroport. Survolez-le pour lire le nom
du pays ou du territoire. En haut à droite, le drapeau et le logo sont
liés au code ICAO de la compagnie. L’affichage fonctionne hors ligne.
Un code absent du référentiel reste utilisable, sans image de remplacement.

**Aléatoire** tire une route parmi celles qui respectent vos choix et complète les champs.
Pour une paire, seul le départ de la base sélectionnée est éligible. Sans base
sélectionnée, le tirage part de la base de la compagnie si une seule extrémité est une base.
Les vols sans paire restent disponibles dans leur sens enregistré. Pour choisir
un retour, sélectionnez-le manuellement ou inversez le vol.
Si vous avez choisi un type sans immatriculation, le tirage choisit aussi un avion
compatible de ce type quand la flotte le permet. La sélection replie le panneau et affiche la fiche du vol.
Si les deux vols partagent le même identifiant de paire, le bouton d’inversion
affiche le secteur opposé avec son propre numéro de vol, sans modifier le catalogue.
Rouvrez **Choisir une route** pour modifier vos choix ou cliquez sur **Réinitialiser** dans ce panneau
pour repartir de zéro.

Dispatch mémorise la compagnie, le réseau, la base, la recherche ou le vol choisi,
le type, l’immatriculation et l’état du panneau dans le stockage local de l’origine courante.
Vous pouvez passer par **Édition** ou changer de langue et reprendre votre sélection.
Au retour, les informations du vol et de l’avion sont relues dans le catalogue.
Si l’avion n’est plus compatible, le vol reste sélectionné et le choix de l’avion
redevient libre. **Réinitialiser** efface aussi la sélection mémorisée.

**Préparer le vol dans SimBrief**

Si aucune immatriculation n’est sélectionnée, la liste **Choisir dans SimBrief**
sous la fiche permet de choisir un avion compatible, quand il en existe.
Le choix met à jour le panneau du haut et la mini-carte remplace la liste.
Vous pouvez aussi ouvrir **SimBrief** sans choisir d’avion.
Pour changer ou effacer une immatriculation, rouvrez **Choisir une route**.
La liste propose les immatriculations de la compagnie dont le type est autorisé
sur le secteur ou, en l’absence de restriction, sur le réseau. En inversant
le vol, un avion incompatible est désélectionné.

SimBrief s’ouvre dans le navigateur par défaut sous Windows ou dans un nouvel
onglet en développement. Connectez-vous à SimBrief si nécessaire. Vérifiez
la compagnie, le numéro de vol, le départ et l’arrivée. Pour `AFR0259`,
Fleet Manager transmet `AFR` et `0259` séparément. Le catalogue ne stocke
pas les points de passage. Choisissez l’itinéraire et générez le vol dans SimBrief.

- Sans sélection d’avion ni de type, choisissez le type directement dans SimBrief.
- Avec un type seul, Fleet Manager transmet son code ICAO sans immatriculation.
- Avec un avion, Fleet Manager transmet l’immatriculation et le code ICAO du type.
- Pour charger une variante précise, ouvrez le profil dans **Saved Airframes**
  et copiez son **Internal ID** complet (par exemple `123456_1582090020`)
  dans **Édition → Avions → Identifiant de l’avion SimBrief**. Cet identifiant
  remplace le type ICAO dans le lien. Si le profil est supprimé, corrigez ou
  effacez l’identifiant local.

Aucun identifiant pilote ni mot de passe n’est requis dans les paramètres de
Fleet Manager. Les valeurs transmises au clic apparaissent dans l’URL du navigateur.

L’onglet **Édition** (`Edit`) permet de gérer le catalogue. Le troisième onglet, **Hello World**, conserve les tests de
l’API et du stockage local.

La roue crantée ouvre les **Paramètres** dans un panneau fixe sous le
bouton, en haut à droite. Chaque sélection s’enregistre automatiquement.
Échap ou un clic à l’extérieur ferme le panneau et conserve les choix.
Si une liste est ouverte, Échap ferme d’abord la liste. En cas d’échec
de l’écriture, les derniers réglages enregistrés sont rétablis et un
message d’erreur apparaît.

- Le thème suit le système par défaut. Choisir **Clair** ou **Sombre**
  pour le fixer. Le changement de thème seul ne recharge pas l’écran.
- La langue **Automatique** suit les langues préférées de WebView2
  (du navigateur en développement), avec l’anglais en dernier recours.
  Choisir **Français** ou **Anglais** pour forcer une langue.
  Un changement de langue effective recharge l’interface sur le même
  onglet et rouvre les paramètres. Enregistrer les modifications en cours dans les
  formulaires d’Édition avant de changer de langue.

Les préférences sont enregistrées dans `%APPDATA%\FleetManager\settings.json`.
Pour les vérifier, changer de thème et de langue depuis **Édition**,
puis fermer et relancer l’application. Elle revient sur **Dispatch**
avec les préférences enregistrées. Si le fichier est invalide, le corriger
ou le déplacer puis choisir **Réessayer** dans les paramètres.

### Vérifier la lecture et l’écriture

1. Ouvrir **Hello World**. Vérifier que le message apparaît et relancer la requête.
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
   s’arrête. Relancer l’application et ouvrir **Hello World**. Le champ
   est vide et le résultat affiche
   toujours `LFMN`.
6. Pour confirmer la lecture depuis le disque, fermer l’application,
   remplacer `LFMN` par `LFKJ` dans le fichier et relancer l’application.
   Ouvrir **Hello World** et vérifier que le résultat affiche `LFKJ`.

Le test vérifie uniquement le format du code. Il ne crée aucun aéroport.
Chaque remplacement conserve la version précédente dans `demo-icao.json.bak`.
Si le JSON est invalide, le backend refuse de le remplacer. Fermer l’application
et corriger le document ou le déplacer avant de réessayer.

## Développer dans un navigateur

La démonstration fonctionne sans MSFS ni installation de Tauri.
Sur la VM Linux de développement, en l’absence de `APPDATA`, le backend
utilise `$XDG_CONFIG_HOME/FleetManager` ou `~/.config/FleetManager`.
Les fichiers de préférences et de test sont créés au premier enregistrement.

Prérequis pour le développement avec cette version du dépôt

- Node.js 24 à partir de la version 24.15.
- pnpm 10.34.10, version fixée dans `package.json`. Si nécessaire,
  installer cette version avec `npm install --global pnpm@10.34.10`.

À la racine du dépôt, exécuter les deux commandes suivantes.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Ouvrir [Fleet Manager](http://127.0.0.1:4200/). Les ports locaux
3000 (API), 4200 (entrée de l’application) et 4201 (compilation française)
doivent être libres. `pnpm dev` démarre les trois processus avec le
rechargement à chaud. Utiliser uniquement le port 4200 dans le navigateur
pour les deux langues. Arrêter les processus avec Ctrl+C.

Après une modification de `packages/contracts`, relancer `pnpm dev` pour
recompiler les contrats. Pour tester une coupure de l’API, lancer le
backend et les deux versions de l’interface dans des terminaux séparés
après `pnpm --filter @fleet-manager/contracts build`.

```sh
pnpm --filter @fleet-manager/backend dev
pnpm --filter @fleet-manager/frontend dev
pnpm --filter @fleet-manager/frontend dev:fr
```

Dans **Hello World**, arrêter le backend et relancer la vérification.
Redémarrer le backend puis choisir **Réessayer**. Le message de l’API
reste en anglais dans les deux versions.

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
