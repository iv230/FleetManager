# Decisions and open questions

This record helps future development sessions avoid revisiting settled questions unnecessarily.

## Confirmed decisions

| Topic                      | Decision                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------- |
| Project name               | Fleet Manager                                                                                             |
| Purpose                    | Desktop application for managing fleets and routes in MSFS                                                |
| Frontend                   | Angular 22                                                                                                |
| Angular organization       | Standalone components, features under `app/`, screens in `pages/` and other components in `components/`   |
| Angular services           | Private injection. Views access read-only signals and component methods                                   |
| UI library                 | Angular Material only                                                                                     |
| Themes                     | Consistent light and dark themes throughout the application                                               |
| CSS                        | Limit custom CSS and favor Angular Material components and theming                                        |
| Internationalization       | Angular i18n with `i18n` markers. Compile and package translations per locale without runtime translation |
| Backend                    | Separate TypeScript project. Express and a local REST API proposed                                        |
| Contracts                  | Shared TypeScript package for frontend and backend. Zod recommended                                       |
| Persistence                | JSON files under `%APPDATA%`                                                                              |
| Database                   | None                                                                                                      |
| Airport network membership | Derived automatically from use by at least one route                                                      |
| Aircraft                   | One record per aircraft with type and registration                                                        |
| SimBrief                   | Saved Airframe ID per aircraft and a flight planning link that opens in the browser                       |
| efbX                       | No V1 integration. Keep future integration possible                                                       |
| Import and export          | Mandatory bulk operations for managed entities, JSON only                                                 |
| Target                     | Local Windows desktop application                                                                         |
| Windows x64 demo           | Tauri 2, WebView2, bundled Node backend and NSIS installer                                                |

## Technical prototype choices

The prototype uses pnpm to link both applications to the contracts package without publishing it
externally. Express serves the local HTTP API. Named imports from `zod/mini` provide runtime checks
and inferred TypeScript types while limiting the code bundled into Angular.

**Dispatch** opens by default. **Edit** has its own route. The **Hello World** tab is temporary. The
gear opens settings without leaving the active page.

`settings.json` stores the theme (system by default, light or dark) and language (automatic by
default, French or English). Automatic language selection follows browser preferences and falls back
to English. When the effective language changes, only the UI reloads, using the corresponding
compiled build on the same tab.

Backend and contract tests use the Node.js test runner. The frontend uses the Angular runner with
Vitest and jsdom. Biome checks TypeScript and Prettier handles formatting, including Angular
templates and SCSS stylesheets.

## Catalog

- Bases and route endpoints use ICAO codes. Each network belongs to an airline and selects types
  from a shared list.
- A route references its airline through its network. Opposite sectors can share a `routePairId`.
- Deletion is rejected if it would leave a dangling reference.
- Each [JSON import](CATALOG_API.md) adds to one versioned collection after [model](DATA_MODEL.md)
  validation. Storage keeps a backup and replaces each file atomically.

## Open questions

- Verify installation, WebView2 startup and companion Node process shutdown on Windows.
- Define flight numbering rules per airline.
- Choose a JSON file migration strategy for future schema changes.
