# AGENTS.md — Instructions for development agents

## Mission

You are working on **Fleet Manager**, a Windows desktop application for managing airlines, airports,
aircraft and routes for Microsoft Flight Simulator.

Read `README.md`, `ARCHITECTURE.md`, `PRODUCT_SPEC.md`, `DATA_MODEL.md`, `DECISIONS.md`,
`CONTRIBUTING.md` and `QUALITY.md` before any task that affects the architecture or domain model.
These documents complement each other. Report any conflicts instead of silently choosing one
interpretation.

## Non-negotiable principles

1. **No database.** Store data in human-readable JSON files under `%APPDATA%/FleetManager/`.
2. **JSON import and export are mandatory.** Every entity CRUD page must support bulk JSON import
   and export for that entity. Document and validate the format and make it usable outside the
   application. Do not implement Excel or CSV import or export.
3. **No efbX dependency in V1.** Keep the architecture portable enough for future integration. Do
   not build an efbX integration or speculative abstractions.
4. **Separate frontend and backend.** The Angular frontend must never read or write data files
   directly.
5. **Use TypeScript throughout**, with shared contracts and runtime validation.
6. **Never invent business rules.** Ask for clarification or explicitly document your assumption
   when a rule is ambiguous.
7. **Use Angular Material exclusively for UI components.** Do not add a second component library.
   Maintain a consistent visual identity, limit custom CSS and use Angular Material theming.
8. **Support light and dark themes** consistently throughout the application.
9. **Internationalize at compile time.** Use Angular i18n, `i18n` markers and related template
   attributes. Include translations during build and packaging. Do not implement dynamic runtime
   language switching.
10. **Keep people in control.** Explain the need for any extensive redesign or dependency change
    before making it. Keep changes focused and verifiable.

## Language and writing conventions

- Write all code in English, including variable names, functions, classes, types, source files,
  constants, identifiers, tests and technical strings.
- Use English for code comments, docstrings, commit messages, branch names and technical
  descriptions for development tools.
- Use English for project-controlled interactions with development tools, including terminal output,
  scripts, generated logs, prompts and agent instructions.
- Write source UI text in English and translate it into supported locales with Angular i18n.
- Write repository Markdown documents (`.md`) and their code examples in English.
- Never localize technical identifiers, JSON property names or API contracts according to the UI
  language.

## Stack and conventions

- Build the frontend with Angular 22 standalone components organized by feature.
- Use Angular Material for the UI.
- Use Node.js and TypeScript for the backend. Express is the proposed framework for the local REST
  API.
- Share contracts in a package. Prefer Zod for schema definitions, input and output validation and
  TypeScript type inference.
- The proposed package management setup uses pnpm workspaces.
- The proposed packaging approach uses Tauri 2 and WebView2 with a companion Node backend. Verify
  packaging technically before considering it settled.

Avoid creating empty folders for every kind of Angular component. Add `guards`, `resolvers`,
`interceptors`, `models` or `services` only when needed.

## Persistence, import and export rules

- Keep data easy to read and edit by hand.
- Use UTF-8 JSON with consistent indentation.
- Include a schema version (`schemaVersion`) and define an explicit migration strategy when the
  format changes.
- Validate data before writing.
- Write atomically by replacing the destination with a temporary file to reduce the risk of
  corruption.
- Back up data before destructive changes or writes that replace an existing document.
- Never silently overwrite unreadable or invalid files.
- Serialize concurrent writes to the same file.
- Resolve paths in the backend from the Windows environment. Never hard-code a user path.
- Validate the entire JSON document before changing any data during import.
- Specify whether each import replaces everything or merges data. Never choose silently.
- If an import is invalid, report actionable errors and leave all data unchanged.
- Export complete, readable, documented JSON that can be imported again.

## UI, themes and translations

- Use the Angular root component only to assemble the application layout. Extract the toolbar and
  screens into dedicated components.
- Place each feature directly under `apps/frontend/src/app/` without an intermediate `features/`
  folder. Put screens in `pages/<name>/`, child components in `components/<name>/` and feature
  services in `services/`. Keep component TypeScript, templates, styles and tests together.
- Inject services into `private readonly` fields. Templates and `host` bindings may access only
  methods and signals exposed by the component. Forward read-only signals through
  `protected readonly` fields. Route actions through component methods that call the service. Never
  expose a service or mutate a signal from the view.
- Route all frontend HTTP calls through injectable Angular services. Never issue requests directly
  from a component, even in a demo.
- Each HTTP method returns an RxJS `Observable<T>` of the validated response. The component
  subscribes with `takeUntilDestroyed`. At startup, return the stream to `provideAppInitializer` so
  Angular subscribes. Use `pipe()` in services or components. Never call `subscribe()` in an HTTP
  service, convert these requests to a `Promise` or use `async/await` for them.
- Group fields in a `<form [formGroup]="form">` element, including autosave forms. Declare controls
  with `this.fb.control()`. Separate guards, validation and the service call with blank lines in the
  submit handler.
- Disable every submit button until its form is valid. Also check validity in the submit handler.
- Follow `CONTRIBUTING.md` for multiline class members and template formatting.
- Use Angular Material UI components.
- Prefer Angular Material tokens, variables and theming mechanisms over ad hoc styles.
- Limit custom CSS. Avoid manually reproducing a Material component's appearance.
- Check both light and dark themes after every significant UI change.
- Keep visual hierarchy, spacing, colors and typography consistent.
- Mark user-facing text with Angular i18n. Never leave hard-coded visible strings in templates.
  Group identifiers by feature with a dot (`@@catalog.name`, `@@catalog.save`) and keep catalogs
  flat.
- Select, compile and package translation catalogs per locale. Do not add a dynamically loaded
  runtime translation service unless explicitly decided later.

## Local application security

- Bind any local HTTP API exclusively to `127.0.0.1`. Never listen on all network interfaces.
- Keep the API off the LAN.
- Restrict allowed origins to the application frontend.
- Local applications still need safeguards. Avoid unprotected destructive endpoints and validate all
  inputs.
- Never expose arbitrary file read or write operations to the frontend.

## Known business rules

- Use four-letter ICAO codes for bases, departures and arrivals. Do not recreate an airport entity
  for data entry.
- An airport automatically belongs to the network when at least one route uses it. Avoid a redundant
  network flag.
- An airport can be an airline base independently of network membership.
- Each aircraft has an individual record with at least its type and registration and optionally its
  SimBrief Saved Airframe ID.
- A route represents a sector between two airports with an airline and flight number.
- When creating a route, the UI must be able to offer a linked return route. Outbound and return
  numbers may be consecutive when airline rules allow.
- Make numbering, fleet compatibility, base and airline rules configurable or derive them from
  confirmed requirements. Never invent standards or impose arbitrary default ranges.

## Workflow

Before coding, briefly restate the need and acceptance criteria. Identify affected files and layers,
check existing repository conventions and flag genuine business or technical blockers.

During development, prefer simple changes to premature abstractions. Explain the value of any new
dependency. Keep refactoring separate from functional changes unless necessary. Update documentation
when an architectural decision or contract changes.

After development, run the relevant available tests, lint, formatting and build checks. Report exact
commands and results. Identify skipped checks and explain why. Summarize changes, limitations and
points requiring human validation. Never claim a check passed if you did not run it.

## What to avoid

- SQLite, PostgreSQL, MongoDB, Prisma, Drizzle or any other database system.
- Accounts, multi-user authentication or cloud synchronization.
- Microservices.
- Generic layers, events or plugins without a real use case.
- Dependencies on MSFS, SimBrief or efbX in the core domain.
- An additional or replacement UI library without an explicit decision.
- A runtime translation solution alongside Angular i18n.
