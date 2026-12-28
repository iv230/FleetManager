# API locale du catalogue

## Essai sans Angular

Depuis la racine du dépôt, après installation des dépendances, lancer
le backend avec un répertoire temporaire isolé sous Linux.

```bash
pnpm --filter @fleet-manager/contracts build
APPDATA="$(mktemp -d)" pnpm --filter @fleet-manager/backend dev
```

Dans un autre terminal, créer une compagnie sans base, puis vérifier
qu’elle figure dans l’export avec son identifiant généré.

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

`airlines` et `routes` utilisent `schemaVersion: 2`. Les autres collections
restent en version 1. Exemple de document pour `PUT /api/airlines/import`.

```json
{
  "schemaVersion": 2,
  "entity": "airlines",
  "items": [
    { "id": "afr", "icaoCode": "AFR", "name": "Air France", "baseIcaos": ["LFMN"] }
  ]
}
```

L’import ajoute les nouveaux identifiants. Une entrée identique avec le
même identifiant est ignorée. Un tableau vide ne modifie rien. Un même
identifiant avec des valeurs différentes ou une violation d’unicité
annule tout le lot (409). Pour les routes, l’import bloque également un
doublon de réseau, départ, arrivée et numéro sous un autre identifiant.
Aucune entrée existante n’est remplacée ou supprimée. Les identifiants sont
conservés. Ils contiennent 1 à 128 lettres ASCII, chiffres, tirets ou
traits de soulignement. Les mots `import` et `export` sont réservés,
quelle que soit la casse.

Sur une installation vide, importer dans l’ordre du tableau des ressources
pour satisfaire les [références](DATA_MODEL.md). Chaque requête est indépendante.
Le serveur vérifie la cohérence du catalogue avant et après la modification
en mémoire. Un conflit laisse les fichiers de données inchangés.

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
