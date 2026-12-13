# Project instructions

Apply these rules to all work in this repository. Implement the sections relevant to the feature being changed.

## UI states

### Fluid styling and keyboard handling

- In the admin app, use `react-native-fluid-styles` for the shared theme and responsive style tokens. Register the Threadline light and dark theme definitions through `ThemeProvider` in the root layout. In components, read responsive values with `useResponsive()` and colors/styles with `useTheme()`. Build component styles from `theme.colors` and `responsive.tokens` so styles respond to viewport and theme changes.
- Define a file-local `useStyles` hook at the bottom of each styled admin screen or component file and call it inside the component. For additional components in the same file, use a component-specific name such as `useButtonStyles`. Keep JSX style props to named styles, variants, and caller-provided overrides.
- Prefer package-provided `theme.styles` utilities and tokens for typography, spacing, radius, inputs, cards, and buttons. Read theme and responsive values in the styling hook with `useTheme()` and `theme.responsive` or `useResponsive()`. Memoize themed and responsive styles with all dependencies. Define press-state and animated styles in the same hook.
- Screens containing any `TextInput` must use the shared `KeyboardAwareScreen` or enable keyboard avoidance on the shared `Screen`/`ShopScreen`. The shared keyboard-aware screen owns `KeyboardAvoidingView`, platform behavior, keyboard offsets, and scroll behavior. Do not add screen-specific keyboard wrappers or offsets.
- Keep forms scrollable while the keyboard is open, preserve focused inputs and draft values, set `keyboardShouldPersistTaps="handled"`, and dismiss the keyboard appropriately when scrolling.

Plan the states of each screen, form, and data-driven component before implementation. Include each applicable state in the code and tests.

- **Initial loading** — Use skeletons that match the final content's layout and dimensions to prevent layout shifts. Hide decorative placeholders from assistive technology, announce loading, and respect reduced motion preferences.
- **Success** — Render the content and confirm completed actions when the outcome would otherwise be unclear.
- **Empty or no data** — Explain what belongs here and offer a useful first action when available.
- **No search results** — Preserve the query and filters. Offer a way to clear or change them.
- **Refresh and submission** — Keep existing content visible during refresh. Show progress on the affected action, prevent duplicate submissions, and preserve input on failure.
- **Validation** — Show actionable messages next to invalid fields, associate them with their inputs, and focus the first invalid field on submit. Handle server validation errors too.
- **Errors and offline use** — Explain what failed in plain language, preserve recoverable work, and offer retry when safe. Never display a failed request as an empty result.
- **Access and missing resources** — Distinguish sign-in required, insufficient permissions, and missing resources. Provide an appropriate next action.

Check keyboard navigation, focus, accessible status announcements, and small and large screens. Verify transitions between states, including recovery from failure.

## Node.js and Express APIs

Organize new APIs by feature. Use class-based Express routers, controllers, and services with constructor injection. For example, a users feature can use this structure, with extensions matching the project language.

```text
src/
  app.js
  server.js
  features/
    users/
      users.routes.js
      users.controller.js
      users.service.js
      users.repository.js
      users.schema.js
      users.test.js
```

- **Routes** register paths, methods, authentication, authorization middleware, validation, and controller handlers. Preserve the controller instance when passing methods to Express.
- **Controllers** translate validated HTTP input into service calls and map results to response bodies and status codes. Forward failures to centralized error handling.
- **Services** own business rules and resource-level authorization. Keep them independent of Express request and response objects.
- **Repositories** isolate persistence when needed. Inject data stores, external clients, and other dependencies so tests can replace them.
- **Schemas** validate request parameters, queries, and bodies on the server. Reuse schemas for documentation where practical.
- **Application setup** wires dependencies, middleware, routers, and error handling in an app factory. Keep listening and process startup in the server entry point so tests can import the app without starting a production server.

Return consistent error responses with stable codes, safe messages, and field details when relevant. Keep stack traces, secrets, and internal database errors out of responses.

## OpenAPI and Scalar

Set up interactive documentation with the first backend API. Update the OpenAPI contract in the same change as every API change.

- Serve Scalar API Reference at `/docs` and the machine-readable OpenAPI document at `/openapi.json`. Configure the UI to load that document.
- Group operations by feature. Document methods, paths, operation IDs, authentication, parameters, request bodies, response schemas, status codes, and realistic examples for success and applicable errors.
- Use shared schemas and security definitions. Keep examples free of secrets and personal data. Restrict production documentation access according to the application's access policy.
- Document startup commands and the local docs URL in the README. Validate the specification and test both documentation endpoints. Verify that the UI renders the operations and that actual responses match the contract.

## Testing and completion

1. Write small, testable units with explicit dependencies. Keep side effects at system boundaries.
2. After implementing each change, add or update automated tests for the behavior. Include a regression test for each bug fix.
3. Unit-test business rules and edge cases. Integration-test Express routes through the app factory, covering success, invalid input, access control, missing data, and dependency failures where applicable. Assert response status, body, and relevant side effects.
4. Test UI behavior through user-visible interactions. Control asynchronous responses to verify loading, empty results, validation, errors, retry, and success. Check that repeated clicks cannot submit twice.
5. Use deterministic fixtures and isolated test data. Keep tests independent of live services and production data.
6. Whenever code changes, run `npm run typecheck` from the monorepo root before marking the task complete. Ensure every affected TypeScript workspace is covered. If an affected workspace has no `typecheck` script, run its compiler with `tsc --noEmit` and its project configuration. Fix TypeScript errors introduced by the change and rerun the check after the final code edit. If errors remain or the check cannot run, report the affected workspace and the specific error or blocker before handing off.
7. Run the new tests, the relevant regression suite, lint, build, and OpenAPI validation where configured. For new projects, provide a repeatable test command and document it. Fix failures caused by the change and rerun affected checks.
8. Report the commands run, their outcomes, and any checks that could not run with the reason. Never claim an unverified check passed.
