# Quality requirements and test strategy

## Goals

Fleet Manager handles a personal catalog that users must be able to understand, back up and use
outside the application. Prioritize data reliability, simplicity and predictable behavior over
architectural sophistication.

## 1. Domain tests

Test business rules independently of the API and UI.

- ICAO code validation and four-letter codes for bases and sector endpoints.
- Consistency between airlines and routes.
- Flight number uniqueness according to defined rules and numbering ranges when configured.
- Aircraft type and fleet compatibility.
- Creation of outbound and return pairs.
- Network membership derived from routes.
- Deletion and handling of related references.

## 2. Contracts and validation

- Test Zod schemas with valid and invalid examples.
- Verify that the backend validates data received by the API.
- Test error responses and missing or malformed data.
- Never rely on Angular validation alone.

## 3. JSON persistence

At a minimum, test the following behaviors.

- Initial file creation and reading a valid document.
- Detection of malformed JSON and schema-incompatible documents.
- Atomic writes and backups before replacement.
- Write failures and serialization of concurrent writes.
- Protection against silent overwrites of invalid data.

Always use a temporary directory for tests. Never use the user's actual `%APPDATA%`.

## 4. JSON import and export

- Export both empty and populated collections.
- Reimport an export without data loss.
- Validate the version and entity type.
- Reject malformed JSON and unknown structures.
- Detect missing references and duplicates.
- Verify explicit merge and replacement behavior.
- Back up data before destructive imports.
- Prevent partial changes on failure.
- Test size limits and file errors.

## 5. API

- Test successful requests and errors.
- Validate identifiers and parameters.
- Check that no endpoint allows arbitrary file access.
- Confirm that the server listens only on the intended local interface.
- Test import and export endpoints and their errors.

## 6. Frontend

- Unit test components and services that contain significant logic.
- Test required fields, business errors, loading states and failures in forms.
- Test the main CRUD, import and export workflows.
- Verify that submit buttons stay disabled until the form is valid and become disabled again when an
  edit makes it invalid. Confirm that invalid submissions never trigger requests.
- Check keyboard accessibility and control labels.
- Check components in light and dark themes.
- During review, check that features sit directly under `app/`, with screens in `pages/` and child
  components in `components/`.
- Verify that frontend HTTP methods return an RxJS `Observable` of the validated response. Requests
  must wait for the component or Angular initializer to subscribe. Check that subscriptions are
  released when the component is destroyed and that no conversion to `Promise` occurs.
- Verify that injected services are private and never referenced in templates or `host` bindings.
  Test the result of a view action and check that displayed data updates when its signal changes.
- Check Angular i18n coverage for user-facing text.
- Verify that supported locales compile.
- In development, start the English server followed by the French server before opening a page. Also
  test simultaneous startup with `pnpm dev`. In Firefox, load `/en` and `/fr` on port 4200, reload
  and switch languages in settings. All modules must load successfully.
- Avoid brittle tests that depend on component internals.

## 7. End-to-end tests

Plan these E2E scenarios once the desktop foundation is operational.

1. Start the application with an empty data directory.
2. Create or edit an airline and its related data.
3. Create a route and offer a return flight.
4. Check business rule validation.
5. Export a collection and reimport it in a test environment.
6. Verify merge and replacement behavior.
7. Restart and confirm persistence.
8. Deliberately corrupt a test JSON data file and verify that the application reports the problem
   without destroying the file.

## 8. Delivery checks

Use the available scripts to check formatting, lint, unit tests, integration tests, frontend builds
for each locale, backend builds and E2E tests if configured.

Report the commands actually run and their results. Never claim success based on code inspection
alone.

## 9. Language and conventions

- Check that identifiers, comments, docstrings and tests are in English.
- Check that commit messages and branch names follow the English language convention.
- Check that UI source text is in English and correctly marked for Angular i18n.
- Check that Markdown documents remain in English.

## 10. Quality criteria

- No silent data loss.
- No business rules hidden in UI components.
- No duplicated frontend and backend contracts.
- No database dependency.
- Reliable, documented JSON import and export.
- No Excel or CSV import or export.
- No SimBrief logic in core domain entities.
- No premature efbX integration.
- Angular Material as the only UI library.
- Consistent light and dark themes.
- Limited custom CSS.
- Angular i18n translations compiled and packaged at build time without runtime translation.
- Code and JSON that a TypeScript developer can understand.
