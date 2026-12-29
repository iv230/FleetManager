# API locale du catalogue

## Essai sans Angular

Depuis la racine du dépôt, après installation des dépendances, lancer
le backend avec un répertoire temporaire isolé sous Linux.

```bash
pnpm --filter @fleet-manager/contracts build
APPDATA="$(mktemp -d)" pnpm --filter @fleet-manager/backend dev
```

Dans un autre terminal, créer une compagnie sans base, puis vérifier
qu’elle figure dans l’export avec son code ICAO.

```bash
curl -i http://127.0.0.1:3000/api/airlines \
  -H 'Origin: http://127.0.0.1:4200' \
  -H 'Content-Type: application/json' \
  -d '{"icaoCode":"AFR","name":"Air France","baseIcaos":[]}'
curl http://127.0.0.1:3000/api/airlines/export
```

Une seconde création avec le même code renvoie 409. Les écritures exigent
l’origine indiquée en développement ou celle du serveur local en mode
Windows installé. Les requêtes ne prennent aucun paramètre de recherche.

## Ressources

| Chemin | Valeur de `entity` | Fichier dans `data/` |
| --- | --- | --- |
| `/api/airlines` | `airlines` | `airlines.json` |
| `/api/aircraft-types` | `aircraftTypes` | `aircraft-types.json` |
| `/api/networks` | `networks` | `networks.json` |
| `/api/airframes` | `airframes` | `airframes.json` |
| `/api/routes` | `routes` | `routes.json` |

Chaque ressource dispose de son propre routeur. Les opérations suivantes
s’appliquent à chacun des chemins ci-dessus, représenté par `R`.

| Requête | Corps JSON | Résultat |
| --- | --- | --- |
| `GET R` | Aucun | 200, tableau, vide si le fichier est absent |
| `GET R/:id` | Aucun | 200, objet |
| `POST R` | Objet sans `id` | 201, objet avec UUID et en-tête `Location` |
| `PUT R/:id` | Objet complet sans `id` | 200, objet remplacé avec le même identifiant |
| `DELETE R/:id` | Aucun | 204, sans suppression en cascade |
| `GET R/export` | Aucun | 200, document versionné |
| `PUT R/import` | Document versionné | 204, ajout des nouvelles entrées |

Les corps utilisent `application/json` en UTF-8. La limite est de 64 Kio
par écriture individuelle et de 5 Mio par import. Le serveur limite
également la taille de chaque collection au format d’export à 5 Mio.

## Création simultanée de deux secteurs

`POST /api/routes/pair` accepte les champs d’un secteur sans `id` avec
`routePairId` et `returnFlightNumber` obligatoires. Exemple pour un réseau existant.

```json
{
  "networkId": "regional",
  "departureIcao": "LFMN",
  "arrivalIcao": "LFPG",
  "flightNumber": "0012",
  "returnFlightNumber": "0013",
  "routePairId": "AFR-LFMN-LFPG"
}
```

Le retour reprend le réseau et les éventuelles restrictions de types en
inversant départ et arrivée. Le serveur attribue deux UUID, valide et
enregistre les deux secteurs dans la même écriture, puis renvoie 201 avec
le tableau des deux objets, aller en premier. Un conflit rejette les deux.

## Import et export

Les cinq exports utilisent `schemaVersion: 3`. Chaque document contient
une seule collection. Les UUID des lignes et les clés étrangères locales
restent sur la machine. Voici un fichier accepté par `PUT /api/airframes/import`
si les codes `AFR` et `A320` existent dans les référentiels locaux.

```json
{
  "schemaVersion": 3,
  "entity": "airframes",
  "items": [
    {
      "registration": "F-TEST",
      "airlineIcao": "AFR",
      "aircraftTypeIcao": "A320",
      "simBriefAirframeId": "0042"
    }
  ]
}
```

| Collection | Champs de chaque élément en version 3 | Clé de rapprochement |
| --- | --- | --- |
| `airlines` | `icaoCode`, `name`, `baseIcaos[]` | Code ICAO |
| `aircraftTypes` | `icaoCode`, `name` | Code ICAO |
| `networks` | `airlineIcao`, `name`, `aircraftTypeIcaos[]` | Compagnie et nom du réseau |
| `airframes` | `airlineIcao`, `aircraftTypeIcao`, `registration`, `simBriefAirframeId?` | Immatriculation |
| `routes` | `airlineIcao`, `networkName`, `departureIcao`, `arrivalIcao`, `flightNumber`, `aircraftTypeIcaos[]?`, `routePairId?` | Réseau, départ, arrivée et numéro de vol |

Le suffixe `?` indique un champ facultatif. La recherche d’un réseau ou
d’une immatriculation ignore la casse. Les noms commerciaux des compagnies
et des types peuvent varier entre utilisateurs sans empêcher le rattachement
d’un avion. Le profil SimBrief et la clé de paire de vols sont conservés.

Sur une installation vide, importer dans l’ordre du tableau. Si les
références nécessaires existent déjà, importer uniquement la collection
souhaitée. Le serveur attribue un UUID local aux nouvelles entrées.
Il ignore les entrées identiques. Une même clé avec des valeurs différentes,
une référence inconnue ou un type interdit sur le réseau annule tout le
fichier (409). Les données déjà présentes restent intactes. Chaque requête
est indépendante. Un tableau vide ne modifie rien.

### Compatibilité avec les anciens exports

Le serveur accepte aussi les documents locaux en version 2 pour `airlines`
et `routes`, en version 1 pour `aircraftTypes`, `networks` et `airframes`.
Ces fichiers conservent leurs identifiants et suivent les règles de fusion
par identifiant. Un même identifiant avec des valeurs différentes ou un
secteur déjà présent sous un autre identifiant provoque un conflit.
Un UUID étranger seul ne permet pas de retrouver un code ICAO. Mettre à
jour l’installation d’origine et refaire l’export avant de le partager.

## Conversion des fichiers locaux de la première démo

Pour les fichiers locaux `airlines.json` et `routes.json` en version 1,
le backend résout les anciens identifiants avec `airports.json` à la lecture.
Le premier changement de chaque collection convertie écrit la version 2
et sauvegarde la version 1 en `.bak`. Une référence introuvable bloque
la conversion sans écriture. L’ancien index reste intact et ne dispose
plus d’endpoint HTTP. Pour obtenir un export compatible à partir des
anciennes données locales, les réexporter depuis la nouvelle version.
Les seuls exports v1 de compagnies et de routes ne suffisent pas à
reconstituer les codes et ne sont pas acceptés à l’import.

## Erreurs et récupération

Les erreurs contiennent un champ `error`. Les erreurs de schéma peuvent
aussi contenir `issues` avec le chemin et le message de chaque anomalie.
Le composant `CatalogError` affiche le détail au survol ou au clic sur
le message traduit. Il présente jusqu’à cinq erreurs de validation à la fois.

| HTTP | Cause |
| --- | --- |
| 400 | JSON, schéma, version, identifiant ou paramètres invalides |
| 403 | Hôte ou origine refusé, origine absente sur une écriture |
| 404 | Objet ou ressource introuvable |
| 409 | Doublon, relation invalide, collection trop grande, catalogue verrouillé ou fichier invalide |
| 413 / 415 | Corps trop volumineux ou format non pris en charge |
| 500 | Erreur d’accès au stockage |

Les fichiers résident dans `%APPDATA%/FleetManager/data/` sous Windows.
Chaque remplacement conserve la version précédente dans un fichier
`.json.bak`. Une lecture vérifie le schéma de la collection demandée.
Si un fichier est endommagé, arrêter les instances, conserver une copie
du fichier et restaurer une version cohérente avant toute nouvelle écriture.
Après un arrêt brutal, déplacer les éventuels fichiers résiduels
`catalog.lock` ou `.json.tmp` uniquement après avoir fermé toutes les instances.
