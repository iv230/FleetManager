# Fleet Manager

Fleet Manager is a Windows desktop application for managing airlines, networks, aircraft and routes
for Microsoft Flight Simulator.

## Catalog

The **Edit** tab shows the five entities in the [data model](DATA_MODEL.md). It remembers open
panels in local storage for the current origin. The port can change when you restart the Windows
application.

1. Create an airline. Enter its bases as comma-separated ICAO codes (for example, `LFMN, FMEE`) or
   leave the field blank.
2. Add aircraft types, then create each airline's networks.
3. Add individual aircraft with their registrations and optional SimBrief IDs.
4. Enter the departure and arrival ICAO codes directly in the route. Select **Create return flight**
   to get an editable return number and pair ID. Save both flights in one step.

In the **Airlines** and **Aircraft types** forms, entering a known ICAO code suggests a name you can
edit. You can also search by name or code in the **Name** field and choose a suggestion to fill in
both fields. Suggestions work offline. If the directory lacks a code, enter the name manually.
Imports retain their own names.

Each table shows 20 rows by default. Choose 10, 20, 50 or 100 rows per page. Search covers the
displayed columns across all pages in the panel and ignores case and accents. Searching returns you
to the first page without affecting other panels. JSON exports always include the entire collection,
even when filtered.

Deleting an entry requires confirmation. You cannot delete an entry that is still referenced. Use
the transfer icons in each panel to [import and export JSON](CATALOG_API.md). Import adds new
entries, skips identical entries and cancels the entire operation on conflict. It preserves entries
missing from the imported file.

To share a fleet, update both installations and **export again from the original installation**. New
files use airline and aircraft type ICAO codes. If both references already exist on the destination
machine, you only need the airframes file. Otherwise, import missing airlines and types first. For
routes, also add the networks before importing.

Hover over an error message to see details or click to keep them visible and copy them. Older files
remain usable with their original local identifiers.

**If you tested earlier builds of PR 4**, keep `data/airports.json` alongside the other files. The
application uses it to convert old references to ICAO codes and leaves the file intact.

## Test the Windows x64 demo

Run the `*-setup.exe` installer and open **Fleet Manager** from the Start menu. Installation applies
only to the current user. The prototype is unsigned. If WebView2 is missing, the installer needs
internet access to download it. Node.js is bundled. The test machine needs neither development tools
nor MSFS.

### Navigation and preferences

The application opens on **Dispatch** (`/dispatch`). Choose the airline, network, base, aircraft
type, registration or route in any order in the same panel.

For example, selecting a registration displays its airline and type and narrows the available
routes. Clearing the registration releases those inferred filters while keeping your explicit
choices. You can also choose a route first and reopen the panel to see compatible aircraft. The
optional base filter limits flights to those departing from or arriving at that base. Without it,
flights between two outstations remain available.

In **Route**, search by flight number, ICAO or IATA code, airport name or city. Combine terms
freely. Search ignores case and accents. For example, `nice heathrow` shows flights between the two
airports in both directions. Select a suggestion with the mouse or keyboard. **Random** respects the
search.

Airport names come from a local extract of the
[OurAirports directory](https://ourairports.com/data/). The flight card displays the ICAO code
prominently and the IATA code next to **Departure** or **Arrival** when available. For example,
search for `NCE LHR` to find flights between Nice and London Heathrow. The SimBrief link still uses
ICAO codes.

Hover over the flag next to an airport name to see the country or territory. The flag and logo in
the upper right come from the airline's ICAO code. These images work offline. You can still use an
unknown code without a placeholder image.

**Random** picks a route that matches your choices and fills in the fields. For paired flights, only
the departure from the selected base is eligible. If no base is selected and only one endpoint is an
airline base, the flight departs from that base. Unpaired flights remain available in their recorded
direction. To choose a return flight, select it manually or swap the direction.

If you selected a type without a registration, **Random** also picks a compatible aircraft of that
type when one is available. Selecting a flight collapses the panel and displays the flight card.
When both flights share a pair ID, the swap button displays the opposite sector with its own flight
number without changing the catalog. Reopen **Choose a route** to change your choices or click
**Reset** there to start over.

Dispatch saves the airline, network, base, search or selected flight, type, registration and panel
state in local storage for the current origin. You can visit **Edit** or change languages and resume
your selection. On return, Dispatch reads the flight and aircraft details from the catalog again. If
the aircraft is no longer compatible, the flight stays selected and you can choose another aircraft.
**Reset** also clears the saved selection.

**Plan the flight in SimBrief**

When no registration is selected, the **Choose in SimBrief** dropdown below the card lets you select
a compatible aircraft if one is available. Your selection updates the upper panel and a compact
aircraft card replaces the dropdown. You can also open **SimBrief** without choosing an aircraft.

To change or clear a registration, reopen **Choose a route**. The list includes aircraft from the
airline whose types are allowed on the sector or, if there are no sector restrictions, on the
network. Swapping the flight direction clears an incompatible aircraft.

SimBrief opens in the default browser on Windows or in a new tab during development. Sign in to
SimBrief if necessary. Check the airline, flight number, departure and arrival. For `AFR0259`, Fleet
Manager sends `AFR` and `0259` separately. The catalog does not store waypoints. Choose the routing
and generate the flight in SimBrief.

- If you selected neither an aircraft nor a type, choose the type directly in SimBrief.
- If you selected only a type, Fleet Manager sends its ICAO code without a registration.
- If you selected an aircraft, Fleet Manager sends its registration and ICAO type code.
- To load a specific variant, open its profile in **Saved Airframes** and copy the full **Internal
  ID** (for example, `123456_1582090020`) into **Edit → Airframes → SimBrief airframe ID**. This ID
  replaces the ICAO type in the link. If the profile is deleted, update or clear the local ID.

Fleet Manager settings require no pilot ID or password. Values sent when you click the button appear
in the browser URL.

The **Edit** tab manages the catalog. The third tab, **Hello World**, contains the API and local
storage tests.

The gear opens **Settings** in a fixed panel below the button in the upper right. Each selection
saves automatically. Press Escape or click outside to close the panel and keep your choices. If a
dropdown is open, Escape closes it first. If saving fails, the last saved settings are restored and
an error message appears.

- The theme follows the system by default. Choose **Light** or **Dark** to override it. Changing
  only the theme does not reload the screen.
- **Automatic** language selection follows WebView2 preferences (browser preferences during
  development), falling back to English. Choose **French** or **English** to override it. A change
  in the effective language reloads the UI on the same tab and reopens settings. Save any pending
  changes in Edit forms before switching languages.

Preferences are saved in `%APPDATA%\FleetManager\settings.json`. To verify them, change the theme
and language from **Edit**, then close and restart the application. It returns to **Dispatch** with
your saved preferences. If the file is invalid, fix or move it and choose **Try again** in settings.

### Verify reads and writes

1. Open **Hello World**. Check that the message appears and repeat the request.
2. In **Local storage test**, enter `lf2`. The field should show `LF`. **Save and read back** stays
   disabled and pressing Enter sends no request. Leave the field to display the error.
3. Append `mn`. The field shows `LFMN` and the button becomes enabled. Choose **Save and read back**
   or press Enter. The result should show `LFMN`.
4. Open `%APPDATA%\FleetManager` in File Explorer and check the contents of `demo-icao.json`.

```json
{
  "schemaVersion": 1,
  "icaoCode": "LFMN"
}
```

5. Close the window and check that the Fleet Manager Node process stops. Restart the application and
   open **Hello World**. The field is empty and the result still shows `LFMN`.
6. To confirm that the value comes from disk, close the application, replace `LFMN` with `LFKJ` in
   the file and restart. Open **Hello World** and verify that the result shows `LFKJ`.

The test checks only the code format. It creates no airport. Each replacement keeps the previous
version in `demo-icao.json.bak`. The backend refuses to replace invalid JSON. Close the application
and fix or move the document before retrying.

## Develop in a browser

The demo runs without MSFS or Tauri. On the Linux development VM, if `APPDATA` is unset, the backend
uses `$XDG_CONFIG_HOME/FleetManager` or `~/.config/FleetManager`. Preferences and test files are
created on the first save.

Development prerequisites for this version of the repository include both tools below.

- Node.js 24, starting with 24.15.
- pnpm 10.34.10, pinned in `package.json`. If needed, install it with
  `npm install --global pnpm@10.34.10`.

Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [Fleet Manager](http://127.0.0.1:4200/). Local ports 3000 (API), 4200 (application entry point)
and 4201 (French build) must be free. `pnpm dev` starts all three processes with hot reload. Use
only port 4200 in the browser for both languages. Press Ctrl+C to stop the processes.

After changing `packages/contracts`, restart `pnpm dev` to rebuild the contracts. To test an API
outage, run `pnpm --filter @fleet-manager/contracts build`, then start the backend and both UI
builds in separate terminals.

```sh
pnpm --filter @fleet-manager/backend dev
pnpm --filter @fleet-manager/frontend dev
pnpm --filter @fleet-manager/frontend dev:fr
```

In **Hello World**, stop the backend and repeat the check. Restart the backend and choose **Try
again**. The API message stays in English in both builds.

### Checks

| Command                                              | Purpose                                                                |
| ---------------------------------------------------- | ---------------------------------------------------------------------- |
| `pnpm format:check`                                  | Check code and configuration formatting with Prettier.                 |
| `pnpm format`                                        | Apply formatting.                                                      |
| `pnpm lint`                                          | Check TypeScript with Biome and verify class member spacing.           |
| `pnpm test`                                          | Test the spacing rule, schemas, local HTTP server and Angular UI.      |
| `pnpm build`                                         | Build the contracts, backend and English and French frontend versions. |
| `pnpm --filter @fleet-manager/frontend extract-i18n` | Regenerate the source catalog in `apps/frontend/src/locale`.           |

The build outputs the server to `apps/backend/dist` and both UIs to
`apps/frontend/dist/frontend/browser/{en,fr}`. Run `pnpm --filter @fleet-manager/backend start` to
start the compiled API. For development, `pnpm dev` provides the web server and HTTP proxy.

### Build the Windows installer

On a Windows x64 build machine with the prerequisites above, also install the
[Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/), including stable Rust MSVC
and Visual Studio C++ Build Tools. Run the following commands from the repository root with internet
access.

```sh
pnpm install --frozen-lockfile
pnpm desktop
```

The NSIS installer is in `apps/desktop/target/release/bundle/nsis/`. Distribute only the file ending
in `-setup.exe`. Web development with `pnpm dev` remains independent of Rust.

## Purpose

Fleet Manager is the primary tool for maintaining a personal fleet and route catalog. It works
independently of any particular user's spreadsheet or working format.

CRUD operations and JSON import and export let users back up, transfer, edit and process their data
with other tools.

## Target stack

- Angular 22 frontend with standalone components.
- Angular Material as the only UI component library.
- Consistent light and dark themes based on Angular Material theming with minimal custom CSS.
- Angular i18n with `i18n` template markers and translations integrated during compilation and
  packaging. No dynamic runtime language switching.
- Node.js and TypeScript backend with Express proposed for the local REST API.
- Shared TypeScript contracts package with Zod schemas and inferred types.
- Readable JSON files in `%APPDATA%/FleetManager/`.
- Windows x64 demo with Tauri 2, WebView2 and a companion Node process, distributed through an NSIS
  installer.

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) covers the technical architecture and repository layout.
- [PRODUCT_SPEC.md](PRODUCT_SPEC.md) defines functional scope and business rules.
- [DATA_MODEL.md](DATA_MODEL.md) describes the proposed initial data model.
- [DECISIONS.md](DECISIONS.md) records decisions and open questions.
- [CONTRIBUTING.md](CONTRIBUTING.md) explains development conventions.
- [QUALITY.md](QUALITY.md) describes quality requirements and testing strategy.
- [AGENTS.md](AGENTS.md) provides instructions for AI development agents.

## Project language

Use English for code, comments, variable names, technical identifiers, commit messages, technical
interactions with development tools and repository Markdown documentation. Write UI source text in
English and translate it with Angular i18n.

## Working principles

An agent can handle implementation, but changes must remain understandable and verifiable. Prefer
small increments, run relevant checks and clearly describe modified files, decisions and trade-offs.
Never invent an undocumented business rule.
