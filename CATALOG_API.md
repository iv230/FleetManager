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
  -d '{"icaoCode":"AFR","name":"Air France","baseAirportIds":[]}'
curl http://127.0.0.1:3000/api/airlines/export
```

Une seconde création avec le même code renvoie 409. Les écritures exigent
l’origine indiquée en développement ou celle du serveur local en mode
Windows installé. Les requêtes ne prennent aucun paramètre de recherche.

## Ressources

| Chemin | Valeur de `entity` | Fichier dans `data/` |
| --- | --- | --- |
| `/api/airports` | `airports` | `airports.json` |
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
| `PUT R/import` | Document versionné | 204, remplacement intégral de la collection |

Les corps utilisent `application/json` en UTF-8. La limite est de 64 Kio
par écriture individuelle et de 5 Mio par import. Le serveur limite
également la taille de chaque collection au format d’export à 5 Mio.

## Import et export

Exemple de document accepté par `PUT /api/airports/import`.

```json
{
  "schemaVersion": 1,
  "entity": "airports",
  "items": [
    { "id": "nice", "icaoCode": "LFMN", "name": "Nice" }
  ]
}
```

**L’import remplace tous les éléments de la collection ciblée.** Un tableau
vide la vide si aucune référence ne s’y oppose. Les identifiants sont
conservés. Ils contiennent 1 à 128 lettres ASCII, chiffres, tirets ou
traits de soulignement. Les mots `import` et `export` sont réservés,
quelle que soit la casse.

Sur une installation vide, importer dans l’ordre du tableau des ressources
pour satisfaire les [références](DATA_MODEL.md). Chaque requête est indépendante.
Le serveur vérifie la cohérence du catalogue avant et après la modification
en mémoire. Un conflit laisse les fichiers de données inchangés.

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
