# Threadline · Tailor shop order book

[Open the Figma design](https://www.figma.com/design/Ii2OPo4aaR8ymLARHIZae2)

The [project handoff](current-state.md) records the implementation, local setup, and remaining work. This brief preserves the product and design requirements.

Threadline is a working name for a single-shop app. A shop owner can register a walk-in customer, record their order and promised fulfillment date, and see what work is due. The first milestone is an editable design. The implementation will use a React Native app and a Node.js Express API in one monorepo.

The Figma canvas has columns for each reference width, a theme panel with editable color variables, and separate interaction state examples. The screen frames use fictional data and serve as design references for React Native.

- [Phone overview](https://www.figma.com/design/Ii2OPo4aaR8ymLARHIZae2?node-id=3-71)
- [Foldable customer table](https://www.figma.com/design/Ii2OPo4aaR8ymLARHIZae2?node-id=3-447)
- [Tablet overview](https://www.figma.com/design/Ii2OPo4aaR8ymLARHIZae2?node-id=3-713)

## Roles and sign-in

- **Admin** is the shop owner or authorized staff. Admins can view the shop overview and manage customer and order records.
- **Client** is assumed to be a customer with an account. The proposed client landing screen shows their own orders. Confirm how client accounts are invited and linked before implementing client access. A walk-in customer record can exist without an account.
- Sign-in asks for Admin or Client, email, and password. The selection determines the intended sign-in experience. The API derives actual permissions from the authenticated account and enforces order ownership.

## First launch

Show a three-step welcome on the first launch. Introduce the shop order book, customer records, and orders with promised dates. Use the tailoring photography and editable needle-and-thread mark from Figma. On narrow windows, place the photograph above the copy. On unfolded foldables and tablets, place it beside the copy.

The Figma prototype uses a 240 ms dissolve. Start from the [phone welcome](https://www.figma.com/proto/Ii2OPo4aaR8ymLARHIZae2?node-id=5-269), [foldable welcome](https://www.figma.com/proto/Ii2OPo4aaR8ymLARHIZae2?node-id=5-346), or [tablet welcome](https://www.figma.com/proto/Ii2OPo4aaR8ymLARHIZae2?node-id=5-426).

- Continue advances to the next step. Back returns to the previous step. Skip and Get started both open sign-in.
- Persist completion on the device after Skip or Get started. Later launches open sign-in or the signed-in landing screen, depending on session state.
- Use a short transition between steps, with an instant change when reduced motion is enabled. Announce the current step and move accessibility focus to its heading. Keep all welcome copy readable while artwork loads.
- Test the complete flow, skipping, navigating back, reopening after completion, and resizing without resetting the current step.

## English and Hindi

Offer English and हिन्दी directly on onboarding and sign-in. Keep the same controls in Settings so users can switch later. The app chooses Hindi on a Hindi device locale and English for other locales until the user makes a choice. Save the choice locally and apply it immediately without resetting the current welcome step.

Translate interface text, validation, status labels, and accessibility labels. Use the selected locale to format dates and counts and preserve customer names, addresses, phone numbers, and order notes as entered. Verify Devanagari rendering and reflow with larger text.

- [English welcome prototype](https://www.figma.com/proto/Ii2OPo4aaR8ymLARHIZae2?node-id=5-269)
- [Hindi welcome prototype](https://www.figma.com/proto/Ii2OPo4aaR8ymLARHIZae2?node-id=7-83)
- [Language settings in Figma](https://www.figma.com/design/Ii2OPo4aaR8ymLARHIZae2?node-id=7-119)

## Main screens

| Screen | Content and behavior |
| --- | --- |
| Sign in | Role selector, email, masked password, show password control, and sign-in button. Show field validation, progress, and a general invalid-credentials message. |
| Overview | Open orders, orders due this week, customer count, and an upcoming orders list sorted by promised date. Place New order and Add customer within easy reach. |
| Customers | Search by name or phone. Show name, phone, and address in a table on wider screens and stacked rows on phones. Show total, range, current page, and Previous/Next controls. Reset to page 1 when the search changes. |
| Add customer | Name, phone, and address. Trim inputs, allow international phone formats, and support multiline addresses. Keep the form filled if saving fails. Return to Customers after save or select the new customer on the order form if opened from that flow. |
| Orders | Show order number, customer, fulfillment date, and status. Search by order number or customer and filter by status. Paginate the results. Open a row to read notes and see the promised date. |
| New order | Searchable customer dropdown, fulfillment date picker, and multiline customer notes. Customer and date are required, notes are optional. If a customer is missing, offer Add customer and preserve the draft. |
| Order details | Show linked customer, notes, promised date, and status. Admins can move orders through the proposed workflow. Clients can see their own order reference, date, and status. |
| My orders | Client view of their own orders with order references, due dates, and statuses. |

## Records and order workflow

| Record | Initial fields |
| --- | --- |
| Customer | ID, name, phone, address, created and updated timestamps |
| Order | ID, readable order number, customer ID, optional notes, fulfillment date, status, created and updated timestamps |
| Account | ID, email, password hash, role, optional linked customer ID |

Proposed statuses are Received, In progress, Ready, and Collected. Overdue is calculated for an uncollected order with a promised date before today. Store the fulfillment date as a calendar date and use the shop timezone to determine today and the current week. Keep the customer record separate so repeat visits reuse the same details. Treat shop-entered notes as internal until the owner confirms which notes clients should see.

## Responsive design and accessibility

| Available width | Layout |
| --- | --- |
| 320–599 dp | One column, bottom navigation, stacked customer and order rows, full-screen forms |
| 600–839 dp | Navigation rail, denser tables, and wider forms on an unfolded foldable |
| 840 dp and up | Sidebar, full tables, and split dashboard sections where space allows |

Figma reference widths are 390, 720, and 1024. React Native should respond to available window width, safe areas, and the keyboard. Keep controls out of any occluding hinge and preserve drafts, filters, and pagination during rotation and resizing. Reflow for enlarged text. Use visible labels, screen-reader announcements, and at least 48 dp touch targets.

The light theme uses deep plum, warm paper, and rose accents. DM Serif Display is used for major headings and Inter for interface text. Statuses always include text labels.

## UI state checklist

| State | Expected behavior |
| --- | --- |
| Initial loading | Match the final card and row layout with skeletons. Announce loading and respect reduced motion. |
| Refresh or page change | Keep current data visible and mark the updated region as busy. |
| First-use empty | Explain what belongs on the screen and offer Add customer or New order where the role permits it. |
| No search results | Retain the query and offer Clear search or Clear filters. |
| Error or offline | Keep recoverable input and previous results. Explain the issue and offer retry when safe. |
| Validation | Associate messages with the affected fields and focus the first invalid field on submit. |
| Saving and success | Prevent duplicate submission and confirm the save before returning to the list or details. |
| Session expired, forbidden, missing record | Show a distinct recovery action for each case. |

## Monorepo

```text
apps/
  admin/                  React Native admin app, organized by feature
  customer/               Planned React Native customer app
  api/                    Node.js Express API
    src/features/
      auth/
      customers/
      orders/
      overview/
packages/
  contracts/              Shared API types and validation contracts
docs/
  project-brief.md
AGENTS.md
```

Use class-based Express routers, controllers, and services with constructor injection. Routes handle registration and middleware, controllers translate HTTP requests and responses, services enforce business rules, and repositories isolate persistence. Keep the Express app factory separate from server startup.

The API is implemented in `apps/api`. The [API setup guide](../apps/api/README.md) covers account provisioning, endpoint behavior, and MongoDB configuration. Signed-in Expo screens use the API, and guest mode keeps its local preview.

| API | Purpose |
| --- | --- |
| POST /api/v1/auth/login | Sign in and return the authenticated account’s permissions |
| GET /api/v1/auth/me, POST /api/v1/auth/logout | Read the current account or revoke its session |
| POST /api/v1/auth/bootstrap/admin | Provision an admin while the temporary bootstrap key is configured |
| GET /api/v1/overview | Admin totals and upcoming orders |
| GET, POST /api/v1/customers | Search and paginate customers or add one |
| GET /api/v1/customers/{id} | Read a customer as admin |
| GET, POST /api/v1/orders | List authorized orders or create an order as admin |
| GET, PATCH /api/v1/orders/{id} | Read an authorized order or update its status as admin |

Use server-side filtering and stable sorting, with the ID as a final tie-breaker. Return page, page size, total items, and total pages. Use stable error codes and field-level validation details. Serve Scalar API Reference at `/docs` and the OpenAPI specification at `/openapi.json`. Validate the spec and test both endpoints when implementing the API.

## Acceptance checks for implementation

1. An admin can add a walk-in customer, find them by name or phone, and select them while creating an order.
2. A saved order appears in Orders and in the appropriate Overview totals or upcoming list.
3. Pagination works on all supported widths, including first and last pages, no results, and failed page loads.
4. Invalid input and API failures preserve draft fields. Repeated taps create one record.
5. Clients cannot access other customers’ orders or admin endpoints.
6. Forms, lists, navigation, and feedback remain usable on phones, unfolded foldables, and tablets, including with enlarged text.

Write unit tests for service rules, integration tests through the Express app factory, and interaction tests for mobile screens. Include role enforcement, calendar boundaries, validation, pagination, loading, retry, and successful submission. Run the relevant suites and checks described in [AGENTS.md](../AGENTS.md).

## Decisions to confirm before implementation

Confirm the shop name, timezone, client account setup, customer field requirements, and whether the proposed statuses fit the shop. Garment measurements, prices, payments, and notifications can be scoped separately when the owner needs them.
