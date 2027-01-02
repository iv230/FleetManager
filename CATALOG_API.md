# Local catalog API

## Try the API without Angular

After installing dependencies, run the backend from the repository root with an isolated temporary
directory on Linux.

```bash
pnpm --filter @fleet-manager/contracts build
APPDATA="$(mktemp -d)" pnpm --filter @fleet-manager/backend dev
```

In another terminal, create an airline without a base, then check that the export includes its ICAO
code.

```bash
curl -i http://127.0.0.1:3000/api/airlines \
  -H 'Origin: http://127.0.0.1:4200' \
  -H 'Content-Type: application/json' \
  -d '{"icaoCode":"AFR","name":"Air France","baseIcaos":[]}'
curl http://127.0.0.1:3000/api/airlines/export
```

Creating another airline with the same code returns 409. Writes require the origin shown above in
development or the local server's origin in the installed Windows application. Requests accept no
query parameters.

## Resources

| Path                  | `entity` value  | File in `data/`       |
| --------------------- | --------------- | --------------------- |
| `/api/airlines`       | `airlines`      | `airlines.json`       |
| `/api/aircraft-types` | `aircraftTypes` | `aircraft-types.json` |
| `/api/networks`       | `networks`      | `networks.json`       |
| `/api/airframes`      | `airframes`     | `airframes.json`      |
| `/api/routes`         | `routes`        | `routes.json`         |

Each resource has its own router. The following operations apply to each path above, represented by
`R`.

| Request        | JSON body                    | Result                                           |
| -------------- | ---------------------------- | ------------------------------------------------ |
| `GET R`        | None                         | 200, array, empty if the file is absent          |
| `GET R/:id`    | None                         | 200, object                                      |
| `POST R`       | Object without `id`          | 201, object with UUID and `Location` header      |
| `PUT R/:id`    | Complete object without `id` | 200, replacement object with the same identifier |
| `DELETE R/:id` | None                         | 204, no cascading deletion                       |
| `GET R/export` | None                         | 200, versioned document                          |
| `PUT R/import` | Versioned document           | 204, new entries added                           |

Bodies use UTF-8 `application/json`. The limit is 64 KiB per individual write and 5 MiB per import.
The server also limits each collection to 5 MiB in export format.

## Creating two sectors together

`POST /api/routes/pair` accepts the fields of a sector without `id` and requires both `routePairId`
and `returnFlightNumber`. This example uses an existing network.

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

The return sector uses the same network and any type restrictions, reversing the departure and
arrival airports. The server assigns two UUIDs, validates and saves both sectors in a single write,
then returns 201 with an array containing both objects, outbound first. A conflict rejects both.

## Import and export

All five exports use `schemaVersion: 3`. Each document contains one collection. Row UUIDs and local
foreign keys stay on the original machine. `PUT /api/airframes/import` accepts the following
document if `AFR` and `A320` already exist in the local reference data.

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

| Collection      | Fields per item in version 3                                                                                         | Matching key                                  |
| --------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `airlines`      | `icaoCode`, `name`, `baseIcaos[]`                                                                                    | ICAO code                                     |
| `aircraftTypes` | `icaoCode`, `name`                                                                                                   | ICAO code                                     |
| `networks`      | `airlineIcao`, `name`, `aircraftTypeIcaos[]`                                                                         | Airline and network name                      |
| `airframes`     | `airlineIcao`, `aircraftTypeIcao`, `registration`, `simBriefAirframeId?`                                             | Registration                                  |
| `routes`        | `airlineIcao`, `networkName`, `departureIcao`, `arrivalIcao`, `flightNumber`, `aircraftTypeIcaos[]?`, `routePairId?` | Network, departure, arrival and flight number |

A trailing `?` marks an optional field. Network and registration matching is case-insensitive.
Airline and aircraft type display names can differ between users without preventing an aircraft
match. The SimBrief profile and flight pair key are preserved.

On an empty installation, import collections in table order. If the required references already
exist, import only the desired collection. The server assigns a local UUID to new entries and skips
identical entries. A matching key with different values, an unknown reference or a type disallowed
on the network rejects the entire file (409). Existing data stays intact. Each request is
independent. An empty array changes nothing.

### Compatibility with older exports

The server also accepts local version 2 documents for `airlines` and `routes` and version 1 for
`aircraftTypes`, `networks` and `airframes`. These files retain their identifiers and follow
ID-based merge rules. Reusing an identifier with different values or importing an existing sector
under a different identifier causes a conflict. An external UUID alone cannot identify an ICAO code.
Update the source installation and export again before sharing.

## Converting local files from the first demo

When reading local version 1 `airlines.json` and `routes.json` files, the backend resolves old
identifiers through `airports.json`. The first change to each converted collection writes version 2
and backs up version 1 as `.bak`. An unresolved reference blocks conversion without writing. The old
index remains intact and no longer has an HTTP endpoint. Export the old local data again from the
new version to obtain a compatible file. Version 1 airline and route exports alone lack the
information needed to reconstruct the codes and cannot be imported.

## Complete catalog

`GET /api/catalog/export` returns the portable `catalog.json` document. Version 1 embeds five
complete v3 exports with their existing item schemas and business keys. All five are required.
An empty catalog looks like this.

```json
{
  "schemaVersion": 1,
  "entity": "catalog",
  "airlines": { "schemaVersion": 3, "entity": "airlines", "items": [] },
  "aircraftTypes": { "schemaVersion": 3, "entity": "aircraftTypes", "items": [] },
  "networks": { "schemaVersion": 3, "entity": "networks", "items": [] },
  "airframes": { "schemaVersion": 3, "entity": "airframes", "items": [] },
  "routes": { "schemaVersion": 3, "entity": "routes", "items": [] }
}
```

`PUT /api/catalog/import` accepts this document up to 26 MiB, with up to 5 MiB of compact JSON
per collection. All references must resolve inside the file. The server checks for duplicate keys
and invalid pairs or restrictions, then merges in dependency order, preserving existing local IDs.
It assigns new IDs only for new records. Route pair labels, type restrictions and SimBrief airframe
IDs travel with the data. A conflict rejects the entire operation. Success returns 204, including
an identical reimport. Settings, selections and snapshots are excluded.

### Local snapshots

Before a create, edit, deletion, import or restore changes data, the server saves a dated version 1
snapshot of all five local documents, including their IDs and a SHA-256 integrity check. An
unchanged catalog skips this step. The server retains the newest 20 files under
`%APPDATA%/FleetManager/data/snapshots/`, retrying failed cleanup on subsequent saves.
A failed write may leave an extra recovery point. Use a portable export for sharing.

- `GET /api/catalog/snapshots` lists IDs newest first as 13-digit Unix millisecond strings.
- `POST /api/catalog/restore` accepts a JSON body such as `{"id":"1798776000000"}` and returns
  204. Only choose an ID returned by the list. Restore validates the digest, schema and links,
  then replaces the entire catalog after saving the current state. Missing snapshots return 404.
  A damaged snapshot returns 409. Choose another backup. If the current data itself is invalid,
  the server refuses to overwrite it.

## Errors and recovery

Errors contain an `error` field. Schema errors may also include `issues` with a path and message for
each problem. Hover over or click the translated message to see details in `CatalogError`. It shows
up to five validation errors at a time.

| HTTP      | Cause                                                                                 |
| --------- | ------------------------------------------------------------------------------------- |
| 400       | Invalid JSON, schema, version, identifier or parameters                               |
| 403       | Rejected host or origin, or missing origin on a write                                 |
| 404       | Object or resource not found                                                          |
| 409       | Duplicate, invalid relationship, oversized collection, locked catalog or invalid file |
| 413 / 415 | Body too large or unsupported format                                                  |
| 500       | Storage access error                                                                  |

On Windows, files reside in `%APPDATA%/FleetManager/data/`. Each replacement keeps the previous
version in a `.json.bak` file. Reads validate the requested collection's schema. If a file is
damaged, stop all instances, keep a copy of the file and restore a consistent version before writing
again. After an unexpected shutdown, move any leftover `catalog.lock` or `.json.tmp` files only
after closing all instances.

Leave the `rollback/` directory in place. Once the lock is clear, the backend uses it to undo
an interrupted multi-file change before serving data. If recovery fails, check free space and
file permissions, then retry. Keep a copy of the entire data directory before manual repairs.
