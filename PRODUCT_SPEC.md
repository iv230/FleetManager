# Fleet Manager product specification

## 1. Vision

Fleet Manager is a desktop application for managing fleets and route catalogs for Microsoft Flight
Simulator.

The application runs independently of any user's workbook or working files. Users own their data.
JSON import and export must keep that data portable and usable outside the application.

## 2. V1 scope

- Manage airlines, aircraft types and networks.
- View, create, edit and delete individual aircraft.
- View, create, edit and delete routes.
- Offer to create the return sector when creating a route.
- Apply the business rules defined or configured for the catalog.
- Import and export each managed entity in bulk as JSON.

User workflows will determine the screens and their layout. An entity in the data model need not
have its own screen in the first iteration.

## 3. Domain concepts

### Airports

- Enter a four-letter ICAO code directly without creating a separate airport record.
- Airports can be route origins or destinations.
- An airport can serve as a base for one or more airlines.
- An airport belongs to the network automatically once at least one route uses it.
- Derive network membership from routes. Users should never have to maintain it separately.

### Airlines

Each airline has an ICAO code, a name and a list of bases that can remain empty during setup.
Airlines organize routes into freely named networks. Each network references permitted aircraft
types in the shared catalog.

Define rules in the application domain model and keep them suited to user needs. Avoid imposing
arbitrary values or conventions specific to a particular catalog.

### Aircraft

Track each aircraft individually. A count by type is insufficient.

The proposed minimum record includes the owning or operating airline, aircraft type, registration
and an optional SimBrief Saved Airframe ID.

Type and registration are distinct. Several aircraft can share the same type.

### Routes and sectors

Each sector references a network, departure airport, arrival airport and flight number. The network
determines the airline and eligible aircraft types. A route may restrict that list further.

Outbound and return flights are separate sectors. The UI must offer to create both together. Flight
numbers may be consecutive when airline rules permit.

The sectors can share an optional `routePairId`.

## 4. JSON import and export

Every entity CRUD page must support bulk JSON import and export.

Users must be able to back up and restore their data, transfer it between installations and edit or
process it with external tools. Data must remain accessible outside the application.

- Use readable, documented UTF-8 JSON.
- Version the format so it can evolve.
- Validate the entire import before applying it.
- Report errors in clear language.
- Leave data unchanged if the document is invalid.
- Back up affected data first.
- Explain whether the operation merges or replaces data before asking for confirmation.

Excel and CSV import and export are outside the planned scope.

## 5. User interface and experience

### UI library

Angular Material is the only UI component library.

- Use its components for forms, tables, menus, dialogs, navigation and controls.
- Maintain a consistent global theme.
- Limit custom CSS to specific needs Material does not cover.
- Avoid overriding Material components' internal styles.

### Themes

Support complete and consistent light and dark themes. Users can change themes at runtime and save
their preference in application settings.

### Internationalization

Use Angular i18n with `i18n` markers in templates. Extract translations and integrate them during
build and packaging, producing one version per locale. Dynamic runtime language switching is outside
the planned scope.

## 6. SimBrief integration

A panel below the selected flight offers an optional aircraft selection and the SimBrief button. The
list follows the airline and aircraft type rules in the [data model](DATA_MODEL.md). Switching to
the return flight keeps the selected aircraft if it remains compatible.

The button opens flight planning in the browser with the departure, arrival, airline and flight
number filled in. Selecting an aircraft adds its registration and saved profile or ICAO type. The
pilot chooses the routing and confirms the flight plan in SimBrief. The catalog remains usable
offline.

## 7. Out of scope

- Excel workbook import and export.
- CSV import and export.
- Multi-user management.
- Online data synchronization.
- Managing a real airline or certified flight operations.
- Reading live MSFS or Volanta data.
- Integrating efbX in V1.
- Switching languages dynamically at runtime.
