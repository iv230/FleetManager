# Technical architecture

## 1. Overview

Fleet Manager is a local Windows desktop application. The frontend and backend are separate
TypeScript projects in one repository.

```text
┌───────────────────────────────────────────────┐
│ Windows application                           │
│                                               │
│  ┌─────────────────────────────────────────┐  │
│  │ Angular 22 frontend                     │  │
│  │ UI / navigation / state / API calls     │  │
│  │ Angular Material / themes / i18n        │  │
│  └───────────────────┬─────────────────────┘  │
│                      │ local HTTP             │
│  ┌───────────────────▼─────────────────────┐  │
│  │ Node.js + TypeScript backend            │  │
│  │ API / business rules / validation / I/O │  │
│  └───────────────────┬─────────────────────┘  │
│                      │                        │
│  ┌───────────────────▼─────────────────────┐  │
│  │ JSON files                              │  │
│  │ %APPDATA%/FleetManager/                 │  │
│  └─────────────────────────────────────────┘  │
└───────────────────────────────────────────────┘

        Shared package for contracts and schemas
```

The frontend has no knowledge of the file system. The backend owns persistence and business rules.
JSON import and export use dedicated, validated domain endpoints. They never grant arbitrary disk
access.

## 2. Repository layout

The monorepo uses pnpm workspaces.

```text
fleet-manager/
  apps/
    frontend/              # Angular 22
    desktop/               # Tauri 2, Windows x64
    backend/               # Node.js + TypeScript + Express
  packages/
    contracts/             # Zod schemas and shared types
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

Each application has its own development and build cycle. Both depend on the `contracts` package.

### Angular frontend

The `App` root component brings together `Toolbar` and `RouterOutlet` in an Angular Material panel.
The `mat-tab-nav-bar` links follow router state. The `/dispatch` and `/edit` paths display the two
main screens. The empty path, the former `/view` path and unknown paths redirect to `/dispatch`.
Dispatch and Edit load on demand through `loadComponent`. The third tab also uses `loadComponent` to
load the temporary demo and its ICAO form only when the user opens `/hello-world`.

Each time `Dispatch` opens, it loads airlines, networks, routes, airframes and aircraft types in
parallel with `forkJoin`. The `routeOptions` function in `app/routes/` associates each sector with
its network, airline and the bases it serves. The page form filters these options in memory. Each
list applies the criteria from the other fields. A registration determines the displayed airline and
type without writing those values to their controls. Text search narrows both route suggestions and
random selection. The `RouteCard` component displays the result without another request.

The page saves airline, network, route, type and airframe IDs, the base code, free-text search and
panel state in `localStorage` under `fleet-manager.dispatch`. The compiled French and English
versions share the same origin. As with the Edit panels, saved state is limited to that origin,
which can change when Tauri restarts.

Restoration waits for the catalog to load, finds the selected sector and checks saved filters
against the current catalog. The page recalculates compatible aircraft and the SimBrief link. It
stores neither a catalog copy nor a URL. The form remains usable when storage is unavailable. Reset
removes the key.

The static lookup file `app/routes/data/airport-names.json` comes from the public-domain
[OurAirports airports.csv file](https://ourairports.com/data/). To regenerate it, keep rows where
`icao_code` matches `^[A-Z]{4}$`, index by that code and sort the keys. Each value is an array of
four strings, `[name, municipality, iata_code, iso_country]`. Use an empty string for a missing
field, a municipality already included in the name (case-insensitive) or a territory without a flag.
Format with Prettier. Search includes IATA codes. Storage, base filters and SimBrief links still use
ICAO codes.

The file `app/routes/data/airline-brands.json` maps an airline ICAO code to `[country, logo?]`. The
country is a two-letter ISO code. The logo path is relative to the local `airlines/` directory.
These values are independent of bases and labels chosen in Edit.

- [Soaring Symbols](https://soaringsymbols.org/) supplies country and brand images. Prefer
  `icon.svg`, then `logo.svg`. For shared codes, use the primary brand. TVF uses the Transavia logo
  with country FR. EZS and EJU use the easyJet logo with CH and AT respectively.
- The
  [FAA directory](https://www.faa.gov/air_traffic/publications/atpubs/cnt_html/chap3_section_3.html)
  fills missing countries after conversion to ISO codes. For the reassigned BER code, keep only the
  new operator's country.
- The PNG images for BCS, CCM, CRL, FBU, HOP and REU in `src/assets/airlines` come from the
  [FlightAware directory](https://www.flightaware.com/images/airline_logos/90p/CCM.png), with files
  named by ICAO code. Logos identify airlines and remain the property of their respective owners.

The Angular build copies the 3:2 SVG flags from
[country-flag-icons](https://www.npmjs.com/package/country-flag-icons), logos and notices into each
language build. The flight card uses paths relative to the active locale. `Intl.DisplayNames`
supplies country names in that language. No external requests or emoji fonts are required. Missing
data is omitted.

In Edit, the files under `app/catalog/data/` map ICAO codes to suggested names. These offline
suggestions do not affect backend checks, imports or saved data.

- `airline-names.json` uses English labels from
  [Wikidata, P230](https://www.wikidata.org/wiki/Property:P230) without a dissolution date (P576).
  Keep only three-letter codes with a single distinct label.
  [Aviation Shop airline codes](https://github.com/AviationShop/airline-codes) fill missing or
  ambiguous entries.
- `aircraft-names.json` pairs the `ICAO_Code` and `Model_FAA` columns from the
  [October 2024 FAA database](https://www.faa.gov/airports/engineering/aircraft_char_database).
  [Aviation Shop labels](https://github.com/AviationShop/aircraft-type-designators) take precedence
  when available. A306 denotes the Airbus A300-600 family.

The gear loads `SettingsPopover` on demand. `CdkConnectedOverlay` anchors this nonmodal panel below
the button in the upper right. The panel cannot be dragged and leaves the page accessible without a
backdrop. Each user selection saves the valid form. Opening the panel or resetting controls triggers
no writes.

At startup, the function passed to `provideAppInitializer` returns the `SettingsService.load()`
stream to Angular, which waits for completion before displaying the page. The service applies the
theme through `ThemeService`, which sets `color-scheme` on the document root to include menus and
dialogs. `SettingsPopover` listens to `form.valueChanges` and applies the theme immediately. It
serializes writes with `concatMap` and skips intermediate pending selections. The service retains
the last confirmed response so it can restore preferences. An intermediate response must never
restore an old theme or trigger a language change. If the final write fails, the theme and form
revert to the last values confirmed by the backend.

Each Angular feature has a folder directly under `apps/frontend/src/app/`. Place main screens in
`pages/<screen-name>/` and secondary components in `components/<component-name>/`. Each component
folder holds its TypeScript, HTML, SCSS and test files. Feature-specific services belong in the
feature's `services/` folder.

**All frontend HTTP calls go through Angular services.** The service chooses the URL, issues the
request, validates the response against the shared contract and returns an RxJS `Observable<T>` of
that response. The component subscribes with `takeUntilDestroyed`. Both can compose operations with
`pipe()`. The service never subscribes and frontend HTTP requests never use a `Promise`. The
component presents state and forwards user actions. It never uses `HttpClient`, `httpResource` or
`fetch` directly.

Injected services remain private. Templates and `host` bindings read component signals and call
component methods. A component can reference a service's read-only signal directly to preserve
reactivity without copying state. User actions go through the component, which delegates operations
to the service.

In the prototype, the `HelloWorld` page provides its own `HelloWorldService`. The page subscribes to
the `load()` stream on opening and refresh. It forwards the `message`, `isLoading` and `hasError`
signals. Its button calls the page's `reload()` method. `ThemeService` is shared across the
application.

The page also hosts `IcaoTest`. This component builds a typed reactive form with
`FormBuilder.nonNullable` and `this.fb.control()`. The `IcaoCodeDirective` directive filters typed
and pasted input before the control updates. It keeps up to four letters from A to Z and converts
them to uppercase. The required field uses the shared contract pattern. The component handles
`ngSubmit` and passes valid values to its private `IcaoTestService`. The service chains the write
and subsequent read with `switchMap` and returns the read response. The component subscribes and
forwards the read-only `state` and `isBusy` signals. The entered value and the value read back
remain independent.

| Element               | Location under `apps/frontend/src/app/`       |
| --------------------- | --------------------------------------------- |
| Root component        | `app.ts` and related files                    |
| Angular routes        | `app.routes.ts`                               |
| Dispatch and Edit     | `core/pages/dispatch/` and `core/pages/edit/` |
| Settings              | `core/components/settings-popover/`           |
| Preferences           | `core/services/settings.service.ts`           |
| Toolbar               | `core/components/toolbar/`                    |
| Theme                 | `core/services/theme.service.ts`              |
| Demo screen           | `hello-world/pages/hello-world/`              |
| Demo service          | `hello-world/services/hello-world.service.ts` |
| ICAO test form        | `hello-world/components/icao-test/`           |
| ICAO test HTTP access | `hello-world/services/icao-test.service.ts`   |

The `Edit` page loads all five collections with `forkJoin` and reloads the affected collection after
each successful operation. Each panel uses `mat-expansion-panel` and a `mat-table` with columns
matching the resource fields. `catalog/components/catalog-dialog/` reuses a reactive form
(`FormBuilder.record`) for creation and editing. The edit dialog also confirms deletion.
`ImportDialog` separately confirms a JSON merge without overwriting entries. The
`core/directives/icao-code.directive.ts` directive normalizes codes during input in both the demo
and the catalog. Browser local storage remembers open panel keys during navigation. Selectors
display labels and send stable IDs. The route service submits outbound and return flights together
to `POST /api/routes/pair`.

The [catalog](CATALOG_API.md) services live in `app/catalog/services/`. Each resource has a separate
injectable service (`AirlineService`, `AircraftTypeService`, `NetworkService`, `AirframeService`,
`RouteService`). Their abstract `CatalogService` class provides `list()`, `get(id)`,
`create(input)`, `update(id, input)`, `delete(id)`, `exportJson()` and `importJson(value)`.

Each subscription triggers its own request. Services keep no catalog copy. They validate responses
and import documents with the shared contracts. Validation and HTTP errors reach the subscriber.
Delete and import emit a `void` value on status 204.

The `routes/` and `simbrief/` features sit alongside `hello-world/`. Create subfolders such as
`models/`, `guards/` and `resolvers/` only when they contain code.

`routes` is the first core domain feature. Keeping `simbrief` separate isolates the external
integration from route management. Standalone `airlines` and `fleet` screens or features can be
added when needed.

Group class members by purpose, starting with injections, input signals, outputs, viewChild queries
and local signals. Leave a blank line between groups.

### Angular Material, themes and styles

Angular Material is the only UI component library.

- Use Angular Material components and patterns instead of building custom controls.
- Build light and dark themes with Material theming mechanisms and tokens.
- Maintain consistent colors, typography, elevation, spacing and states.
- Limit custom CSS to layout and cases Material does not cover.
- Avoid deep overrides of Material component internals.
- Give floating panels and dialogs a 1 px `--mat-sys-outline` border in both themes. Apply the
  shared `app-floating-panel` class to the visible surface, using `panelClass` for `mat-select`
  dropdowns.
- Check views in both themes.

Users may select and apply light or dark themes at runtime. Theme preferences are independent of the
translation strategy.

### Internationalization and code language

Use English for all source code, including identifiers, source filenames, comments, tests and
technical strings. Commit messages and technical interactions with development tools also use
English.

Write visible UI source text in English and mark it for translation with Angular i18n.

- Mark visible template text with `i18n` and the appropriate translation attributes.
- Extract messages and maintain translation catalogs per locale.
- Compile and package one build per locale.
- Never load or switch translations dynamically at runtime.
- Do not add a parallel runtime translation framework.

The prototype uses English source text and a French translation to verify per-language compilation.
Angular generates the source catalog. Message IDs remain stable. When the effective language
changes, the UI reloads the target build with the same path, query parameters and fragment. After a
selection in settings, a temporary `sessionStorage` flag reopens the panel once after the reload. If
storage is unavailable, the language still changes and the panel stays closed. No translation
catalog loads at runtime.

### Backend

The following layout is indicative.

```text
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

- `domain` contains business rules and depends on neither Express nor the file system.
- `api` adapts HTTP requests to use cases.
- `infrastructure/persistence/json` implements JSON persistence.
- `config` centralizes path resolution and local configuration.

Start with a simpler layout if appropriate. Avoid layers and folders without actual code.

## 3. Shared contracts and validation

The `packages/contracts` package contains schemas for exchanges between frontend and backend.

- Define schemas with Zod.
- Infer TypeScript types from schemas with `z.infer`.
- Validate HTTP input on the backend even when the frontend already validates it.
- Keep API DTOs separate from internal structures when their needs diverge.
- Avoid manually duplicating interfaces across both applications.

A generated OpenAPI specification is unnecessary initially. Both applications use TypeScript, so
sharing a contracts package is more direct.

## 4. JSON persistence

The target directory has the following layout.

```text
%APPDATA%/FleetManager/
  data/
    airlines.json
    aircraft-types.json
    networks.json
    airframes.json
    routes.json
  settings.json
```

The backend resolves `%APPDATA%` at runtime. Never commit machine-specific absolute paths.

- Use readable, indented UTF-8 JSON files.
- Give every data document a schema version.
- Validate with Zod on read and before writing.
- Write atomically using a temporary file and replacement.
- Back up existing files before replacement.
- Report invalid JSON explicitly and preserve the original data.
- Handle concurrent writes.
- Keep data accessible to the user through the file system.

The application has no database, ORM layer or external data server.

### JSON import and export

Contracts distinguish local documents (`document`), the v3 exchange format (`portable`) and accepted
import formats (`file`). The backend translates references in `catalog-exchange.ts`. During import,
ICAO code and network resolution run under the same lock as validation and saving. Angular never
infers local IDs. The [catalog API](CATALOG_API.md#import-and-export) lists supported formats and
matching keys.

The application supports bulk import and export for entities managed through CRUD.

- Use documented, versioned UTF-8 JSON for exchange.
- Produce readable exports that can be imported again.
- Validate structure, version, references and business constraints before writing anything.
- Never apply partial changes on import failure.
- Back up existing data before an import replaces or modifies it.
- State explicitly in both the UI and documentation whether each import replaces everything or
  merges data. Never infer the behavior silently.
- Never accept arbitrary paths or write outside the data directory during import.

Import and export are product features. They provide no general file system access.

### Consistency across files

Each entity type has its own file. Operations that modify several files must validate all changes
before writing and provide a consistent backup mechanism to reduce the risk of partially applied
changes.

Internal IDs must remain stable and independent of business identifiers such as ICAO codes,
registrations and flight numbers.

## 5. Local API

The backend exposes a REST API consumed by Angular.

- Listen only on `127.0.0.1`.
- Select or configure a local port reliably, avoid collisions and make the address available to the
  frontend.
- Restrict CORS to the expected origin.
- Strictly validate parameters, request bodies and identifiers.
- Return consistent errors the UI can act on, with standard HTTP status codes.
- Never provide a generic API to read or write arbitrary disk paths.
- Use dedicated domain endpoints for import and export, with validation and appropriate size limits.

### Application preferences

`GET /api/settings` returns preferences and `resolvedLanguage` (`en` or `fr`). If the file is
absent, the server uses the following defaults without writing to disk. `PUT /api/settings` accepts
only `language` (`auto`, `en` or `fr`) and `theme` (`system`, `light` or `dark`). It replaces both
preferences and returns the same format as a read after saving.

```json
{
  "schemaVersion": 1,
  "language": "auto",
  "theme": "system"
}
```

Only the backend sets the version of `settings.json`. In automatic mode, the resolved language
follows `Accept-Language` and stays out of the file. The shared `JsonStore` validates documents
before writes and on reads, serializes writes, backs up the previous version to a `.bak` file and
replaces the document by renaming. Unreadable or incompatible documents remain intact. The UI starts
with defaults and offers to retry reading from settings before any further write.

### Demo contract

The Angular development server at `http://127.0.0.1:4200` forwards `/api/**` requests to Express at
`http://127.0.0.1:3000`. Each Angular server compiles one language. The first serves `/en/` and
forwards `/fr` and `/fr/` to the second on port 4201.

Both `ng serve` instances share the same Vite cache directory despite different translation
dependencies. If the French server rebuilds this cache, the English server may lose the
`@angular/localize/init` module. For this reason, `serve.options.prebundle` is disabled for both
languages. Angular includes dependencies in the files served during development. Hot reload stays
active and the Windows build is unchanged.

The browser uses a relative same-origin URL. The backend leaves CORS disabled and rejects foreign
origins. These fixed ports are reserved for the prototype.

`GET /api/hello` accepts no parameters or body. `helloResponseSchema` validates the HTTP 200
response before sending and after receipt.

```json
{ "message": "Hello World!" }
```

Expected errors take the form `{ "error": "Not found" }`. Status 400 indicates unexpected parameters
or body, 403 a rejected host or origin and 404 an unknown resource. After five seconds without a
response, an HTTP error or an invalid response, Angular displays a translated error and offers to
retry.

#### ICAO persistence test

- `PUT /api/hello/icao` receives `{ "icaoCode": "LFMN" }`. The UI origin is required. The backend
  accepts only JSON bodies up to 1 KiB. The shared schema accepts four ASCII letters and converts
  them to uppercase. After writing, the server returns 204 with no body.
- `GET /api/hello/icao` reads directly from disk without caching at startup and after each
  successful write. It returns `{ "icaoCode": "LFMN" }` or `{ "icaoCode": null }` if the file is
  absent. The service validates the response and reports any mismatch with the submitted code.
- Demo storage is isolated in `%APPDATA%/FleetManager/demo-icao.json`. The document contains
  `schemaVersion: 1` and `icaoCode`. An unknown version or invalid file blocks reads and replacement
  (409). Any format change will require an explicit migration.
- The backend serializes writes. It creates an exclusive temporary file in the same folder,
  validates the existing file, copies it to `demo-icao.json.bak` and replaces it by renaming. If an
  interruption leaves a `demo-icao.json.tmp` file behind, close all instances and move the file
  before retrying.
- An oversized body returns 413, an unsupported type returns 415 and a disk access error
  returns 500. The API discloses no local paths.

### Catalog

Each [entity](DATA_MODEL.md) has its own Express router in `api/routes/`. The common `collection.ts`
router applies the same [HTTP contract](CATALOG_API.md) to all five resources. Paths and Zod schemas
are defined in `packages/contracts/src/catalog.ts`.

`CatalogStore` serializes writes and acquires an exclusive cross-instance lock at
`data/catalog.lock`. It loads all five collections and calls `validateCatalog` before and after the
change. `JsonStore` replaces only the target collection file and keeps an adjacent `.bak` backup. A
simple read loads only the requested collection.

## 6. Windows packaging

The demo targets Windows x64 exclusively. `pnpm desktop` builds both Angular versions and the
backend, prepares resources and produces a per-user NSIS installer. The
`scripts/prepare-windows.mts` script bundles the Express server and dependencies with esbuild and
verifies the SHA-256 hashes of the Windows Node runtime and its license before including them.

At startup, Tauri launches `runtime/node.exe` with `runtime/server.cjs` without a console. Express
binds to `127.0.0.1` and asks the operating system for a free port. It writes the port to standard
output when ready. Tauri then opens WebView2 at that local origin.

Express serves only static files from `runtime/web/` and the API on the same port. The root directs
the window to the `fr` or `en` build based on the saved preference or the language accepted by
WebView2, defaulting to English. When a navigation path reloads, Express serves the Angular document
for that language. Closing the companion process's input stream triggers shutdown.

Persistence covers preferences, the ICAO test and the catalog. Signing and automatic updates remain
outside the scope of this demo.

## 7. Integrations

### SimBrief

The Angular component `simbrief/components/dispatch-panel` receives the flight, type and aircraft
selected in the single Dispatch form. Without a registration, it offers the same compatible aircraft
as the main panel. The `aircraftSelected` event updates the parent's `airframeId` control. The
compact card then replaces the list and the SimBrief link reflects the selection. If loading
airframes or types fails, the user can still plan a flight without an aircraft. The
`routes/compatible-aircraft` helper filters the fleet independently of SimBrief.

`simbrief/dispatch-url.ts` builds a link to `https://dispatch.simbrief.com/options/custom` with
`URLSearchParams`. The `airline`, `fltnum`, `orig` and `dest` parameters follow the
[redirect guide](https://forum.navigraph.com/t/dispatch-redirect-guide/5299). The airline ICAO
prefix is removed from the flight number if already present. The `route` parameter is reserved for
detailed routing, which the catalog does not store. With only a type selected, `type` holds its ICAO
code and `reg` is omitted. With an aircraft selected, `reg` holds its registration and `type` holds
its
[Internal ID](https://forum.navigraph.com/t/directly-call-dispatch-url-and-set-specific-aircraft/7315)
or, if absent, its ICAO type. The application neither requests flight generation nor handles
authentication.

Navigation in the Tauri window stays restricted to the local origin. For new window requests,
`apps/desktop/src/dispatch.rs` accepts only the exact HTTPS prefix of this planning page with its
query string. `ShellExecuteW` opens the link in the default browser without a command interpreter.
Creation of a second WebView2 window remains blocked. The Windows bindings use `windows-sys`,
already in the Cargo lockfile.

### efbX

No efbX integration is planned for V1. Keep the core domain independent of the UI and platforms.
Avoid adding an abstraction layer or efbX dependency prematurely.

## 8. Out of scope

- Databases.
- User accounts, multiple users or cloud synchronization.
- efbX integration in V1.
- Direct connection to MSFS or real-time flight tracking.
- Microservices.
- Excel or CSV import and export.
