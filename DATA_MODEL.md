# Fleet Manager catalog

The [shared contracts](packages/contracts/src/catalog.ts) define the Zod schemas and TypeScript
types. The [domain layer](apps/backend/src/domain/catalog.ts) checks relationships across
collections. See also the [catalog API](CATALOG_API.md).

## Exchanging data between installations

The [v3 JSON exchange format](CATALOG_API.md#import-and-export) identifies airlines and aircraft
types by ICAO code, networks by airline and name, airframes by registration and flights by network,
ordered airport pair and number. The exchange format and local storage have independent versions.

## Entities

In local storage and CRUD operations, each object has a stable `id` unique within its collection.
Other fields are strings except for lists marked with `[]`. A trailing `?` marks an optional field.
Omit it when the value is unknown.

| Entity         | Fields besides `id`                                                                               | Rules                                                           |
| -------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `Airline`      | `icaoCode`, `name`, `baseIcaos[]`                                                                 | Three uppercase letters. Zero or more bases                     |
| `AircraftType` | `icaoCode`, `name`                                                                                | Two to four uppercase letters or digits. Shared across airlines |
| `Network`      | `airlineId`, `name`, `aircraftTypeIds[]`                                                          | Free-form name, unique within the airline regardless of case    |
| `Airframe`     | `airlineId`, `aircraftTypeId`, `registration`, `simBriefAirframeId?`                              | Registration unique across the catalog regardless of case       |
| `Route`        | `networkId`, `departureIcao`, `arrivalIcao`, `flightNumber`, `aircraftTypeIds[]?`, `routePairId?` | One directional sector. Flight numbers retain leading zeros     |

Airline and aircraft type ICAO codes are unique within their respective collections. Text must be
nonempty with no leading or trailing spaces. Reference lists must contain no duplicates. Every
reference must point to an existing object. Unknown fields are rejected. The optional
`simBriefAirframeId` holds the full Internal ID of the saved profile. The backend never contacts
SimBrief.

## Networks, bases and fleet

Bases and sector endpoints use four-letter uppercase ICAO codes. There are no airport records to
create. Each code may appear only once in an airline's base list.

You can create an airline with `baseIcaos: []`. Several airlines can share a base. An airport is
served as soon as a route uses it for departure or arrival, even if no airline has chosen it as a
base. This status is derived and omitted from JSON.

Each airline defines its own networks, such as Cargo or VIP. Every route belongs to one network,
which determines its airline. A type may belong to several networks. You can prepare an empty
network before adding the fleet.

An aircraft is compatible with a route if it belongs to the network's airline and its type is
allowed. Omitting `Route.aircraftTypeIds` allows all network types. Otherwise, the list must be a
nonempty subset of those types. For example, a network allowing the A319 and A320 can have an
A319-only route. You must update that route before removing the A319 from the network.

## Outbound and return flights

Two sectors may share a `routePairId` if they belong to the same network and reverse their departure
and arrival airports. One sector may retain the identifier while the return is being created or
after it is deleted. Deleting one sector preserves the other.

During creation, the return option suggests an identifier such as `AFR-LFMN-LFPG`. If only one
airport is a base, it comes first. Otherwise, the order follows departure and arrival. A suffix such
as `-2` or `-3` avoids reusing an existing pair. The suggested return number increments the outbound
flight's numeric suffix, preserving the prefix and leading zeros. Enter the return number manually
if there is no numeric suffix. You can edit both values before saving the sectors together.

The model imposes no flight number range or sequence and does not require either airport to be a
base.
