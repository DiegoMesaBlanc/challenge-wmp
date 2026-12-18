# Store frontend

Single page app for a small checkout: the customer sees the products with their stock, pays for one of them with a credit card in a modal, and sees the result. It talks to the backend in `store-backend` and to the payment gateway (sandbox): the card is sent to the gateway and never to the backend.

**Status:** the code is complete and covered by the automated tests of section 5, and it is published at https://store-frontend-test.pages.dev (section 7). The API address is the `ApiUrl` output of the backend stack, as the backend README explains.

## 1. Requirements and commands

Node 24 (`.nvmrc`), yarn 1.

```
yarn install
yarn dev
yarn build
yarn preview
yarn test
yarn test:cov
yarn lint
yarn typecheck
yarn format:check
```

`yarn build` runs the type check and then the Vite build into `dist/`. `yarn lint` is oxlint with type-aware rules, and `yarn format` / `yarn format:check` run Prettier.

## 2. Settings

Two settings, read when the app starts (in development) or when it is built (in production):

| Name                   | Meaning                                                   |
| ---------------------- | --------------------------------------------------------- |
| `VITE_API_URL`         | Address of the backend API                                |
| `VITE_GATEWAY_ORIGINS` | Origins the payment gateway may have, separated by commas |

`.env.example` shows the local value. To run locally, copy it to `.env.local`, which git ignores, and start the backend from `store-backend` (`yarn start:dev`, port 3000 by default). The backend needs its own `.env` (copied from its `.env.example`), a DynamoDB Local with the tables created, and `ALLOWED_ORIGINS` including `http://localhost:5173`, which is the address of `yarn dev`; its README explains each step. Then run `yarn dev`.

The card is sent to the address the backend names as its gateway, so the app only accepts a gateway whose origin is listed in `VITE_GATEWAY_ORIGINS` and refuses any other before the card is read. The address the backend uses is public: it comes back as `paymentApiUrl` in `GET /checkout/config`. The value in `.env.example` is a placeholder, so put the real origin in `.env.local` or payments are refused. A production build (`yarn build`) stops with a message when either variable is missing or wrong, and `yarn dev` shows a page that names the setting instead of a blank one.

To use the deployed backend instead of the local one, put its address in the same `.env.local` (the `ApiUrl` output that the backend README tells how to read) and start `yarn dev` again, because Vite reads the file when it starts. A deployed API only answers the browsers whose origin is in its `AllowedOrigins` setting, so `http://localhost:5173` has to be listed there.

The values are checked before anything is drawn. Each value is rejected when it is missing, is not a valid address, uses plain `http` for a host other than `localhost` or `127.0.0.1`, carries a user name or password, or carries a query or a fragment. A build for a real site must therefore point at `https` addresses. In development the page then shows which setting is wrong and does not start, and a production build stops with the same message.

For a deployed backend, read the address with the command in the deploy section of the backend README and put it in `.env.local` together with the gateway origin, as above, before `yarn build`: the build reads the same file and stops when a setting is missing or wrong.

Nothing secret lives in the frontend. The gateway's public key and address are not in the code either: the backend serves them in `GET /checkout/config` together with the fees, and the app asks for them when the checkout opens.

## 3. Stack

React 19, Redux Toolkit 2 with react-redux, TypeScript 6, Vite 8, CSS Modules, zod 4 for the form rules. The colors of the stylesheets come from the design tokens in `src/app/styles/tokens.css`, which the components read with `var()`. Tests use Jest 30 with Testing Library. There is no router: the app has one page and the checkout is a modal over it.

## 4. Architecture

Feature-driven, in `src/`:

- `app/`: the screen that joins the features, the header, the store, the error boundary, the browser storage, the design tokens and the global styles.
- `shared/`: code that no single feature owns: the HTTP client with its timeout, the safe building of paths, the typed API error, the reading of the API address, price formatting.
- `features/catalog/`: the product list and its state.
- `features/checkout/`: the modal, the form and its rules, the payment flow and its state, and the clients for the backend and the gateway.

Inside a feature, each component, hook, service and state unit has its own folder under `components/`, `hooks/`, `services/` or `state/`, with its styles next to it and, where it holds logic, its test, while the shared type files of the feature sit together in `types/` and its constants in `constants/`. The code outside a feature uses only what its `index.ts` exports (some tests import deeper on purpose, to build their fixtures). A feature never imports the inside of another one. Test support (the store with fake services) is in `testing/` and holds no test cases.

`src/app/store/create-app-store/create-app-store.ts` is the only place that builds the real clients and gives them to the store, and `src/main.tsx` only reads the settings and draws the app or the page that names a wrong setting. Everything else receives its services through the store, which is why the tests can hand in fakes.

### State

The state is written as actions, reducer and selectors in separate files (`*.actions.ts`, `*.reducer.ts`, `*.selectors.ts`), and the shape of the state has its own `*.types.ts`. The reducers use `createReducer` with one explicit case per action, each returning a new object, and not `createSlice`: that keeps the description of what happened (the action) apart from what it does to the state (the reducer), so each file has one job. The calls to the backend are thunks (`createAsyncThunk`, and a plain thunk for the payment). TanStack Query is not used: the payment is a sequence of dependent steps with its own decisions, which a thunk expresses directly.

### The payment

1. Opening the checkout asks the backend for the fees, the gateway address and the gateway public key.
2. The customer fills in the form and moves to a review step that reads the order back: the product with both fees and the total, the card brand and its last four digits (never the security code), the installments, the contact and the delivery address. "Edit details" goes back to the form with everything still typed, and nothing is sent until "Pay" is pressed.
3. Paying first creates the transaction in the backend (`POST /transactions`, with an id made in the browser).
4. The app asks the gateway for the two acceptance tokens the payment needs, and sends the card to the gateway only, which answers with a token. The card never goes to the backend.
5. The token goes to the backend (`POST /transactions/:id/payment`). The backend charges the card and decides the status. The browser never sends a payment status.
6. If the bank is still working, the app asks for the transaction (`GET /transactions/:id`) up to 10 times, 2 seconds apart.
7. The final status replaces the form with the result: approved, declined, voided or failed, with the product, the total and the order number, which is the transaction id.

Going back to the products after a payment was tried, or after one failed, asks for the list again, so the stock shown is the current one. After a declined or failed payment the customer can start again with another card.

Failures are never retried by themselves, with one exception: when the answer to the payment call is lost (a timeout, a network error or an answer the app cannot read), the app asks the backend once for the transaction and shows what it says, because the payment may have gone through. A failed step shows a sentence that says what happened, never the raw error code: with a "Try again" button when asking again can help, and with "Back to products" when it cannot, as when the product ran out of stock. A payment still in the bank's hands shows "Check again", and closing the window at that point warns first and shows the order number. The same warning appears when the answer to the payment and the lookup of the transaction were both lost, because nobody knows then whether the card was charged. The only repeated calls are the bounded status checks above. A purchase that was created and not paid is reused when the same order is sent again, and the transaction id is picked once per order and sent again if the answer to its creation is lost, so a retry does not leave a trail of transactions. Every call has a timeout: 25 seconds for the backend and 20 for the gateway.

### What the browser keeps

Only the id of the transaction and the id of the product, under the key `store.checkout.progress` in `localStorage`. After a refresh the app reads the transaction from the backend and shows the form again or the result. The card data (the number, the expiry, the security code and the name on the card) is kept in memory only: in the form while it is typed, in the state of the checkout modal from the review step until the modal is closed or a new purchase is started (so "Edit details" can bring it back), and in the payment function while the payment runs, which sends it to the gateway. It is not put in the store, in any action or in the browser storage.

### The form

The button of the form is "Review order", and the payment is made from the review step that follows it. The fields are the contact, delivery and card fields, and a list for the installments (1, 3, 6, 12, 24 or 36), each with its own message. The card number is grouped by four while it is typed, the expiry gets its slash, and the brand (Visa or Mastercard) is shown from the first digits. The rules are one zod schema (`checkout-form.schema.ts`): the card number has to pass the check digit, the card cannot be expired, and the lengths of the contact and delivery fields, the email rule, the phone rule and the installments limit are the ones the backend enforces, so what passes here is not refused there. The card fields have their own limits (13 to 19 digits, 3 or 4 digits for the security code, 5 to 50 characters for the name on the card), because the card never reaches the backend. Outer spaces are removed before the form is checked and sent.

### Failure messages

Every failure of a call is turned into one sentence by `src/shared/api/describe-error/error-descriptions.ts`, and the raw code is not shown. These are the failure codes it knows. Failures where asking again can help, so the form stays and the button says "Try again": `NETWORK_ERROR`, `REQUEST_TIMEOUT`, `INVALID_RESPONSE`, `SERVICE_BUSY`, `RATE_LIMITED`, `VALIDATION_FAILED`, `INTERNAL_ERROR`, `UNKNOWN_ERROR` and `GATEWAY_REJECTED` (the gateway did not accept the card). Failures where asking again cannot help, so the form is replaced by "Back to products": `OUT_OF_STOCK`, `PRODUCT_NOT_FOUND`, `GATEWAY_NOT_ALLOWED`, `CUSTOMER_NOT_FOUND`, `DELIVERY_NOT_FOUND`, `ROUTE_NOT_FOUND`, `TRANSACTION_NOT_FOUND` and `IDEMPOTENCY_CONFLICT`. A code that is not in these lists gets the general sentence and counts as one where asking again can help.

## 5. Tests and coverage

```
yarn test
yarn test:cov
```

Jest fails the run if the global coverage drops below 80 % in statements, branches, functions or lines. The last run of `yarn test:cov`: 29 suites and 313 tests passed, with

| Statements | Branches | Functions | Lines   |
| ---------- | -------- | --------- | ------- |
| 99 %       | 96.15 %  | 98.29 %   | 99.46 % |

`src/main.tsx` is left out of the coverage on purpose: it only reads the settings and draws the app or the page that names a wrong setting. The wiring it uses (`create-app-store`) and the settings check are covered. The tests sit next to the code they test, and cover the logic (formatting and rules of the form, card brand, API readers, the HTTP client, the reducers and thunks, the polling and its limits) and the screens through Testing Library.

## 6. Security notes

- The card is sent to the gateway only, and no part of it is saved in the browser storage, kept in the store or put in an action.
- The backend decides every payment status. The browser only shows what the backend answers.
- Plain `http` is accepted only for the machine of the developer.
- Image paths from the API must stay inside `/images`, and every value put in a request path is encoded.
- The Redux state inspector is on only in development builds, because the state holds the order.
- The gateway address comes from the backend, which is set up with the sandbox one, so the cards to try are the sandbox test cards. The frontend only sends the card to a gateway whose origin is in `VITE_GATEWAY_ORIGINS`, but it does not check that the gateway is the sandbox one, and the "Test mode" label in the header is fixed text, not a check.

## 7. Deploy

The app is built to static files (`dist/`) that a static host serves over HTTPS. It needs HTTPS because the order id comes from `crypto.randomUUID()`, which browsers offer on secure pages and on localhost, and because the page takes card data.

### Published: Cloudflare Pages

The live site is https://store-frontend-test.pages.dev, on the free plan of Cloudflare Pages. Publishing takes these steps, from this folder:

1. Build with the two settings in the environment or in `.env.local` (section 2). The build stops when one is missing or wrong.
2. Fill the two origins in the headers file of the build. `store-frontend/public/_headers` holds the security headers, and `__API_ORIGIN__` and `__GATEWAY_ORIGIN__` are placeholders, so no address is committed. Replace them in the copy that the build writes to `dist`, for example with `perl -pi -e 's#__API_ORIGIN__#https://<api host>#; s#__GATEWAY_ORIGIN__#https://<gateway host>#' dist/_headers`.
3. The first time, create the project: `npx wrangler pages project create store-frontend-test --production-branch main`. The Wrangler version used here handed this command to Workers and stopped, and asked for `--force` to use the Pages path.
4. Upload: `npx wrangler pages deploy dist --project-name store-frontend-test --branch main`. This needs `npx wrangler login` once.
5. Add the published origin to `AllowedOrigins` of the backend (comma separated, no path) with `sam deploy`, as the backend README explains. Without it the browser blocks the calls to the API.

The headers file sets a content security policy that limits the page to talking to itself, the API and the gateway, plus HSTS, `nosniff`, no framing, the referrer and permissions policies, and long cache lifetimes for the hashed files in `/assets`. Cloudflare serves the main page for a path that has no file, which is what a single page app needs, as long as the build has no custom not-found page.
