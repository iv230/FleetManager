# Catalogue de Fleet Manager

Les [contrats partagés](packages/contracts/src/catalog.ts) définissent les
schémas Zod et les types TypeScript. Le [domaine](apps/backend/src/domain/catalog.ts)
vérifie les relations entre collections. Voir aussi [l’API du catalogue](CATALOG_API.md).

## Échanges entre installations

Le [format JSON d’échange v3](CATALOG_API.md#import-et-export) identifie les
compagnies et les types par code ICAO, les réseaux par compagnie et nom,
les avions par immatriculation et les vols par réseau, trajet orienté et
numéro. La version d’échange évolue indépendamment du stockage local.

## Entités

Dans le stockage local et les opérations CRUD, chaque objet possède un `id` stable, unique dans sa collection. Les autres
champs sont des chaînes, sauf les listes signalées par `[]`. Le suffixe
`?` indique un champ facultatif à omettre lorsqu’il est inconnu.

| Entité | Champs en plus de `id` | Règles |
| --- | --- | --- |
| `Airline` | `icaoCode`, `name`, `baseIcaos[]` | Code de 3 lettres majuscules. Zéro à plusieurs bases |
| `AircraftType` | `icaoCode`, `name` | Code de 2 à 4 lettres majuscules ou chiffres, partagé entre compagnies |
| `Network` | `airlineId`, `name`, `aircraftTypeIds[]` | Nom libre, unique dans la compagnie sans distinction de casse |
| `Airframe` | `airlineId`, `aircraftTypeId`, `registration`, `simBriefAirframeId?` | Immatriculation unique dans tout le catalogue sans distinction de casse |
| `Route` | `networkId`, `departureIcao`, `arrivalIcao`, `flightNumber`, `aircraftTypeIds[]?`, `routePairId?` | Un secteur orienté. Le numéro conserve ses zéros initiaux |

Les codes ICAO de compagnie et de type sont uniques par collection. Les textes sont non vides,
sans espaces en début ou fin. Les listes de références ne contiennent
aucun doublon. Chaque référence doit pointer vers un objet existant.
Les champs inconnus sont refusés. L’identifiant facultatif `simBriefAirframeId` correspond à l’Internal ID complet du profil enregistré. Le backend ne contacte pas SimBrief.

## Réseaux, bases et flotte

Les bases et les extrémités d’un secteur sont des codes ICAO de quatre
lettres majuscules. Il n’existe aucune fiche aéroport à créer. Un même
code ne peut figurer deux fois dans les bases d’une compagnie.

Une compagnie peut être créée avec `baseIcaos: []`. Plusieurs compagnies
peuvent partager une base. Un aéroport est desservi dès qu’une route le
référence en départ ou en arrivée, même si aucune compagnie ne l’a choisi
comme base. Ce statut est calculable et ne figure pas dans le JSON.

Une compagnie crée ses propres réseaux, par exemple « Cargo » ou « VIP ».
Chaque route appartient à un seul réseau qui détermine sa compagnie.
Un type peut figurer dans plusieurs réseaux. Un réseau vide peut être
préparé avant de disposer de la flotte.

Un avion est compatible avec une route si sa compagnie est celle du réseau
et si son type est autorisé. Si `Route.aircraftTypeIds` est absent, tous
les types du réseau sont admis. Sinon la liste doit être un sous-ensemble
non vide des types du réseau. Par exemple, un réseau autorisant A319 et
A320 peut avoir une route réservée aux A319. Retirer A319 du réseau
exige alors de modifier cette route au préalable.

## Aller et retour

Deux secteurs peuvent partager le même `routePairId`. Ils doivent alors
appartenir au même réseau et inverser départ et arrivée. Un identifiant
peut rester sur un seul secteur pendant la création du retour ou après
sa suppression. Supprimer un secteur conserve l’autre.

En création, l’option de retour propose un identifiant `AFR-LFMN-LFPG`.
Si un seul des deux aéroports est une base, elle figure en premier.
Sinon l’ordre suit le départ et l’arrivée. Un suffixe `-2`, `-3`, etc.
évite de réutiliser une paire. Le numéro proposé incrémente le suffixe
numérique du vol aller en conservant le préfixe et les zéros initiaux.
Sans suffixe numérique, le numéro du retour est à saisir. Les deux valeurs
sont modifiables avant l’enregistrement commun.

Le modèle n’impose aucune plage ou succession des numéros de vol, ni
obligation de partir d’une base ou d’y arriver.
