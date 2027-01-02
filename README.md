# Fleet Manager

Fleet Manager is a Windows desktop application for managing airlines, networks, aircraft and routes
for Microsoft Flight Simulator.

[GitHub Actions](#build-and-release-with-github-actions) ·
[Build the Windows installer](#build-the-windows-installer) ·
[Develop in a browser](#develop-in-a-browser)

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

### Transfer or restore the entire catalog

Use **Edit → Export catalog** to download `catalog.json`. On the other installation, choose
**Import catalog**, select the file and review the entry count before clicking **Add entries**.
The five collections merge together. Existing entries stay in place, identical entries are skipped
and any conflict cancels the whole import. Settings and saved selections stay local.

To undo a deletion, edit or import, choose **Edit → Restore backup**. Pick a local date and time
from the newest-first list and confirm. This replaces all five collections. Fleet Manager backs
up the current state first, so you can also undo a restore. It keeps the latest 20 snapshots in
`%APPDATA%/FleetManager/data/snapshots/`. Keep a portable export elsewhere for long-term storage.

See the [complete catalog format and recovery procedure](CATALOG_API.md#complete-catalog).

To share a fleet, update both installations and **export again from the original installation**. New
files use airline and aircraft type ICAO codes. If both references already exist on the destination
machine, you only need the airframes file. Otherwise, import missing airlines and types first. For
routes, also add the networks before importing.

Hover over an error message to see details or click to keep them visible and copy them. Older files
remain usable with their original local identifiers.

**If you tested earlier builds of PR 4**, keep `data/airports.json` alongside the other files. The
application uses it to convert old references to ICAO codes and leaves the file intact.

## Test the Windows x64 application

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

Select the **About Fleet Manager** information button next to the gear to find the version, author
and platform. Expand the sections for data sources, airline artwork, flags, third-party software and
project licensing. In the installed application, the notices are available offline. The **GitHub**
and **Report an issue** links open in your default browser. Press Escape or select **Close** to
return to the application.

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

1. Open **Edit** and check that all five catalog panels load. On a fresh installation, empty tables
   are expected.
2. Open **Settings**, change the theme and wait for the change to save.
3. Close the window and check that the Fleet Manager Node process stops. Restart Fleet Manager and
   verify that **Dispatch** opens with the saved theme.
4. Open **Edit** and check the catalog again. Restore your previous theme if desired.

## Develop in a browser

The web application runs without MSFS or Tauri. On the Linux development VM, if `APPDATA` is unset,
the backend uses `$XDG_CONFIG_HOME/FleetManager` or `~/.config/FleetManager`. Preferences and
catalog files are created on the first save.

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

Stop the backend and navigate from **Edit** to **Dispatch**. Check that the catalog error appears.
Restart the backend and choose **Reload** to retry.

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

## Build and release with GitHub Actions

The [Windows installer workflow](.github/workflows/windows-release.yml) runs on Windows x64. You can
start it from a browser on Linux or Windows. No local Windows tools or personal access token are
required.

### Download a test build without publishing

1. After the workflow has landed on the default branch, open **Actions → Windows installer → Run
   workflow** on GitHub with repository write access.
2. Select the branch to test and click **Run workflow**. The selected branch must contain the
   workflow.
3. Open the successful run. Under **Artifacts**, download `FleetManager-<version>-x64`, extract the
   ZIP and run the file ending in `-setup.exe`.
4. Follow [Test the Windows x64 application](#test-the-windows-x64-application). This is an unsigned
   build.

Manual runs never create tags or releases, even when dispatched on a tag. Pull requests changing the
workflow or its release scripts also build an artifact without publishing.

### Publish a beta or stable release

1. Set the same version without the leading `v` in `apps/desktop/tauri.conf.json` and the
   `[package]` section of `apps/desktop/Cargo.toml`. Run
   `cargo update --manifest-path apps/desktop/Cargo.toml --workspace` to refresh
   `apps/desktop/Cargo.lock`. Review and commit the three version files together.
2. Merge the reviewed changes. Test the installer from a manual run and verify the version under
   **About Fleet Manager**.
3. From the tested commit, push **one new tag** matching the version. Pushing this tag publishes the
   release automatically after the checks pass.

| Desktop version | Tag             | GitHub result                   |
| --------------- | --------------- | ------------------------------- |
| `0.5.0-beta.1`  | `v0.5.0-beta.1` | Prerelease, never marked Latest |
| `0.5.0`         | `v0.5.0`        | Regular release                 |

For example, to publish the first beta from the tested commit, run the following commands.

```sh
git tag v0.5.0-beta.1
git push origin refs/tags/v0.5.0-beta.1
```

The build checks the version, installs dependencies from the frozen pnpm lockfile, runs formatting,
lint and tests, then runs `pnpm desktop`. It verifies both lockfiles and requires exactly one
nonempty NSIS installer with the expected version and architecture. The separate publication job
alone has write access. It checks that the tag still points to the built commit, generates release
notes and attaches the installer.

If a check fails, inspect the failed step in **Actions**. Retry transient failures on the same
commit. For a corrected build, use a new version and tag. Do not move an existing release tag.

## Build the Windows installer

Use a **Windows x64** machine with internet access and run the commands below in **PowerShell**. You
can build the installer without Microsoft Flight Simulator. If you only want to install an existing
build, skip to [Test the Windows x64 application](#test-the-windows-x64-application).

### 1. Set up the build machine once

1. Install [Git for Windows](https://gitforwindows.org/) if you plan to clone the repository.
2. Install [Node.js](https://nodejs.org/en/download) for Windows x64, including npm. Choose
   **Node.js 24.15.0 or a newer 24.x release** as required by [package.json](package.json).
3. Install [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/).
   Select **Desktop development with C++** and include the MSVC x64 build tools and Windows SDK.
4. Install [Rust using rustup](https://rustup.rs/). Choose the stable MSVC toolchain for
   `x86_64-pc-windows-msvc`. This also installs Cargo.
5. If Microsoft Edge WebView2 Runtime is missing, install the
   [Evergreen Bootstrapper](https://developer.microsoft.com/microsoft-edge/webview2/).

Open a **new PowerShell window** and install the pnpm version pinned by this repository.

```powershell
npm.cmd install --global pnpm@10.34.10
```

Check the installed tools before continuing.

```powershell
node --version
pnpm.cmd --version
rustc -vV
cargo --version
```

Expect Node.js 24.15.0 or later within 24.x, pnpm 10.34.10 and a Rust host of
`x86_64-pc-windows-msvc`. The project includes the Tauri CLI as a development dependency. See the
[Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/#windows) for additional
setup details.

### 2. Get the source

From the directory where you want to keep the project, run the following commands.

```powershell
git clone https://github.com/iv230/FleetManager.git
Set-Location .\FleetManager
```

Alternatively, download **Code → Download ZIP** from GitHub, extract it and open PowerShell in the
extracted project folder. If you already have the source, open that folder directly. You should see
`package.json`, `pnpm-lock.yaml` and the `apps` directory. The installer uses the files in this
folder, so select the branch or release tag you want to package first.

### 3. Build the installer

From the repository root, run each command in order. Stop if either command fails.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd desktop
```

The `.cmd` suffix selects the Windows command wrappers in PowerShell. The second command runs the
same script as `pnpm desktop`. It builds the shared contracts, backend and both Angular locales,
bundles the server, downloads and verifies the Windows Node.js runtime and its license, generates
the icons and runs Tauri to produce the NSIS installer. The first build can take longer while Cargo
downloads and compiles dependencies. You can leave `pnpm dev` stopped.

For subsequent builds, repeat these two commands from the source folder. You only need to repeat
setup if the required tool versions change.

### 4. Find and test the installer

After a successful build, open the default output directory.

```powershell
explorer.exe .\apps\desktop\target\release\bundle\nsis
```

Distribute only the file ending in `-setup.exe`, for example `Fleet Manager_0.4.6_x64-setup.exe`.
Check the version in [tauri.conf.json](apps/desktop/tauri.conf.json) if the folder contains multiple
builds. The standalone executable in `target/release` lacks the bundled resources.

Run the installer, launch **Fleet Manager** from the Start menu and follow
[Verify reads and writes](#verify-reads-and-writes). The installer is unsigned and installs for the
current user. Node.js is bundled. The target machine needs internet access if the installer has to
download WebView2.

### Troubleshooting

| Symptom                                         | What to check                                                                                                                                                                            |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PowerShell cannot find a command                | Reopen PowerShell after installation and repeat the version checks.                                                                                                                      |
| Node.js reports an unsupported engine           | Check `node --version` and install a compatible 24.x release.                                                                                                                            |
| Cargo cannot find `link.exe` or the Windows SDK | In Visual Studio Installer, modify Build Tools and check the C++ workload, MSVC x64 tools and Windows SDK.                                                                               |
| Rust reports a different host                   | Run `rustup override set stable-x86_64-pc-windows-msvc` in the repository root and check `rustc -vV` again.                                                                              |
| A runtime download or checksum check fails      | Check access to nodejs.org and raw.githubusercontent.com. Retry the build and investigate any persistent mismatch before distributing the installer. Keep checksum verification enabled. |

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
- Windows x64 application with Tauri 2, WebView2 and a companion Node process, distributed through
  an NSIS installer.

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
