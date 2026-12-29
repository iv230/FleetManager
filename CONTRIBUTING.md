# Contributing to Fleet Manager

These development conventions apply to everyone working on the project, including AI agents.

## 1. Before you start

- Read `AGENTS.md` and the relevant documentation.
- Check the repository state and any existing changes.
- Understand the current behavior before changing it.
- Identify acceptance criteria.
- Flag undocumented business rules instead of inventing them.

## 2. Code organization

- Keep the frontend and backend as separate applications.
- Place shared contracts in `packages/contracts`.
- Keep file system access out of the frontend.
- Encapsulate business rules and persistence in the backend.
- Keep the domain independent of the HTTP and UI frameworks.
- Place Angular features directly under `apps/frontend/src/app/<feature>/`. Do not add a `features/`
  layer. Put screens in `pages/<name>/`, child components in `components/<name>/` and services in
  `services/`. Keep standalone component files and tests together.
- Use Angular Material as the only UI component library.
- Create folders and abstractions when you need them.

## 3. Angular UI

- Reserve the root component for layout and composition. Isolate the toolbar and each screen.
- Delegate all HTTP requests and response validation to injectable Angular services, even in demos.
- In multiline templates, finish the opening tag before the line break, indent the content and place
  the closing tag on its own line. Run `pnpm format` before review.
- Use Angular Material components and maintain visual consistency throughout the application.
- Use Material theming and tokens for colors and states.
- Maintain light and dark themes.
- Minimize custom CSS and avoid deep overrides of Material components.
- Mark visible text with Angular i18n (`i18n` and related attributes). Use `group.message`
  identifiers such as `@@icao.title` and `@@icao.readError`. Keep catalogs flat with identical keys
  in each language.
- Compile and package translations per locale. Do not add dynamic runtime translation.
- Test visual changes in both themes.

Separate logical steps in methods with blank lines, including inside loops. Group declarations,
isolate guards and separate value preparation from use.

### HTTP requests and RxJS

Each API method returns an `Observable<T>` that emits the validated response. A service can use
`pipe()` to validate responses, chain requests or update signals. The component subscribes and ties
the stream lifetime to its own with `takeUntilDestroyed`. It can also use `pipe()`. Place teardown
after operators that open additional streams.

Never call `subscribe()` in an HTTP service. Avoid `Promise`, `async/await`, `firstValueFrom` and
`lastValueFrom` for these exchanges. At startup, return the stream directly to
`provideAppInitializer`. Angular subscribes and waits for completion.

### Reactive forms

Group fields in a `<form [formGroup]="form">` element. For autosave, listen to the group's
`valueChanges` and check validity. Use `{ emitEvent: false }` when restoring values to avoid another
write.

Inject `FormBuilder` into a private `fb` field. Declare each control explicitly with
`this.fb.control()` inside `fb.group()`. Use `nonNullable` for fields that cannot be `null`.

```ts
private readonly fb = inject(FormBuilder).nonNullable;

protected readonly form = this.fb.group({
  icaoCode: this.fb.control('', [Validators.required, Validators.pattern(icaoInputPattern)]),
});
```

Keep every submit button disabled until its form is valid, including during asynchronous validation.
Check `form.valid` to require the Angular `VALID` state. Preserve any other disabling conditions,
such as a pending request. Apply the same guard in the submit handler to cover Enter and
programmatic submissions.

For explicit submission, handle `ngSubmit` in the component. Separate guards, validation and the
service call with blank lines. A translated `placeholder` can show an example when an empty field
receives focus. Keep labels and validation messages explicit.

### Accessing services from a view

Inject each service into a `private readonly` field. Templates and `host` bindings use only
component signals and methods. Expose read-only signals through `protected readonly` fields. Keep
writable signals inside the service and share read access through `asReadonly()`.

This component forwards a list signal and a refresh action.

```ts
export class AirframeList {
  private readonly destroyRef = inject(DestroyRef);
  private readonly airframeService = inject(AirframeService);

  protected readonly airframes = this.airframeService.airframes;

  protected reload(): void {
    this.airframeService.reload().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
```

```html
@for (airframe of airframes(); track airframe.id) {
  <p>{{ airframe.registration }}</p>
}
<button matButton (click)="reload()" i18n="@@airframes.refresh">Refresh</button>
```

Forward the signal itself to retain updates. Assigning `this.airframeService.airframes()` to the
field would capture only the initial value. Never reference a service or HTTP resource or call
`.set()` or `.update()` in a template.

## 4. Project language

Use English for all of the following.

- Source code, including variables, functions, classes, interfaces, types, properties, constants,
  source filenames and tests.
- Comments, docstrings and technical messages generated by code.
- Commit messages, branch names and pull request descriptions.
- Technical interactions with development tools and agents.
- Source UI text. Use Angular i18n for other languages.
- Markdown documentation (`.md`) and embedded code examples.

## 5. TypeScript

- Separate adjacent class members with a blank line whenever either spans multiple lines. Group
  consecutive short declarations. `pnpm lint` checks spacing around multiline members using the
  TypeScript compiler.
- Avoid `any`. Justify and limit unavoidable exceptions.
- Use `unknown` for untyped data, then validate it.
- Use explicit types at module and API boundaries.
- Never duplicate frontend and backend contracts.
- Avoid implicit numeric conversion of domain strings, especially flight numbers and codes.

## 6. API and errors

- Validate all inputs in the backend.
- Use consistent, documented error responses.
- Follow standard HTTP status code conventions.
- Keep internal paths and sensitive system details out of errors sent to the UI.
- Never provide an endpoint for arbitrary file system access.

## 7. Persistence, import and export

- Route all writes through the backend persistence service.
- Validate before writing.
- Preserve existing data on failure.
- Use atomic writes and appropriate backups.
- Do not add a database.
- Support JSON only for import and export.
- Validate the entire imported file before applying changes.
- Make merge or replacement behavior explicit.
- Never apply partial changes on failure.
- Produce documented, readable exports that can be imported again.

## 8. Dependencies

Before adding a dependency, check whether the platform or project already covers the need. Evaluate
maintenance, size, license and compatibility. Explain why the dependency is necessary. Avoid
redundant libraries, especially a second UI or i18n library.

## 9. Commits and changes

- Keep changes small, coherent and easy to review.
- Avoid opportunistic refactoring.
- Include relevant tests with functional changes.
- Update documentation when decisions, contracts or business rules change.
- Never test features by modifying real user data.

## 10. Review

Describe what changed and why, the affected files or modules, the tests, lint checks and builds
performed, known limitations and any decisions requiring input.
