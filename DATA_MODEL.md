# Modèle de données initial

Ce document décrit un modèle de départ. Il ne constitue pas encore un
schéma final.

## Principes

-   Les noms d'entités, propriétés, identifiants et exemples de code
    sont en anglais.

-   Les propriétés des documents JSON et les contrats API restent en
    anglais, indépendamment de la langue de l'interface.

-   Identifiants internes stables, distincts des codes métier.

-   Codes ICAO, codes compagnie, immatriculations et numéros de vol
    conservés comme valeurs métier.

-   Données réparties dans des fichiers JSON lisibles.

-   Validation partagée via Zod dans `packages/contracts`.

-   Ne pas stocker une donnée qui peut être calculée de façon fiable,
    par exemple l'appartenance au réseau d'un aéroport.

-   Prévoir des formats JSON d'échange versionnés pour l'import/export.

## Entités proposées

### Airport

``` ts
interface Airport {
  id: string;
  icaoCode: string;
  name: string;
  country?: string;
}
```

`icaoCode` est unique. Un aéroport est considéré comme appartenant au
réseau si au moins une route le référence en départ ou en arrivée. Il
peut être une base même s'il n'est pas encore utilisé par une route.

### Airline

``` ts
interface Airline {
  id: string;
  code: string;
  name: string;
  baseAirportIds: string[];
}
```

La structure exacte du code compagnie et les éventuels codes IATA/ICAO
séparés restent à préciser.

### Aircraft

``` ts
interface Aircraft {
  id: string;
  airlineId: string;
  aircraftType: string;
  registration: string;
  simBriefAirframeId?: string;
}
```

Chaque avion est une entrée indépendante. L'immatriculation devrait être
unique à l'échelle du catalogue, sous réserve des règles métier
retenues.

### Route

``` ts
interface Route {
  id: string;
  airlineId: string;
  departureAirportId: string;
  arrivalAirportId: string;
  flightNumber: string;
  aircraftTypes?: string[];
  routePairId?: string;
}
```

Une route est un secteur orienté : A vers B n'est pas la même route que
B vers A. Les numéros de vol sont des chaînes pour préserver les
éventuels zéros initiaux et éviter toute conversion numérique
accidentelle.

### RoutePair (option à confirmer)

``` ts
interface RoutePair {
  id: string;
  outboundRouteId: string;
  inboundRouteId: string;
}
```

Une paire relie deux secteurs aller/retour. Il faut définir si toutes
les routes doivent être appariées, si un retour peut être absent et
comment traiter la suppression ou la modification d'un seul secteur.

## Relations

-   Une compagnie possède plusieurs avions.
-   Une compagnie possède une ou plusieurs bases.
-   Une route appartient à une compagnie.
-   Une route référence deux aéroports.
-   Une route peut être associée à un secteur retour.
-   Un avion référence éventuellement un Saved Airframe SimBrief.

## Fichiers de persistance envisagés

``` text
data/
  airports.json
  airlines.json
  aircraft.json
  routes.json
```

Chaque fichier peut envelopper sa collection dans un document versionné
:

``` json
{
  "schemaVersion": 1,
  "items": []
}
```

## Formats d'import/export

Les formats d'échange JSON doivent être documentés et versionnés. Ils
peuvent reprendre la structure des documents persistés si cela ne couple
pas excessivement le format public au stockage interne.

Le contrat d'import doit préciser : - la version du format ; - le type
d'entité concerné ; - la structure attendue ; - les règles de validation
et de références ; - si l'opération fusionne ou remplace les données
existantes.

L'export doit produire un document valide et réimportable. Ne pas
exposer les chemins internes ou autoriser l'import à choisir un
emplacement de destination arbitraire côté serveur.

## Points à confirmer avant implémentation

1.  Structure exacte des codes IATA/ICAO pour les compagnies.
2.  Représentation de la flotte cible : types d'avions, familles ou
    catégories.
3.  Règles de numérotation et d'unicité.
4.  Cardinalité et cycle de vie des paires aller/retour.
5.  Contraintes sur les bases et les routes au départ/à l'arrivée des
    bases.
6.  Gestion des références si un aéroport, une compagnie ou un avion est
    supprimé.
7.  Stratégie de fusion/remplacement pour chaque type d'import.
8.  Versionnement et compatibilité des formats JSON d'échange.
