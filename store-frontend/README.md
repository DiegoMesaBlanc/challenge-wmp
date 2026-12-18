# Store frontend

Single page app for a small checkout: the customer sees the products with their stock, pays for one of them with a credit card in a modal, and sees the result. It talks to the backend in `store-backend` and to the payment gateway (sandbox): the card is sent to the gateway and never to the backend.

**Status:** the code is complete and covered by the automated tests of section 5. It is not published yet, so there is no frontend address to list. The API address is the `ApiUrl` output of the backend stack, as the backend README explains.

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

One setting, read when the app starts (in development) or when it is built (in production):

| Name           | Meaning                    |
| -------------- | -------------------------- |
| `VITE_API_URL` | Address of the backend API |

`.env.example` shows the local value. To run locally, copy it to `.env.local`, which git ignores, and start the backend from `store-backend` (`yarn start:dev`, port 3000 by default). The backend needs its own `.env` (copied from its `.env.example`), a DynamoDB Local with the tables created, and `ALLOWED_ORIGINS` including `http://localhost:5173`, which is the address of `yarn dev`; its README explains each step. Then run `yarn dev`.

The value is checked before anything is drawn. The app refuses to start, leaving the page empty and writing the reason in the browser console (for example `VITE_API_URL is not set`), when the value is missing, is not a valid address, uses plain `http` for a host other than `localhost` or `127.0.0.1`, carries a user name or password, or carries a query or a fragment. A build for a real site must therefore point at an `https` address.

For a deployed backend, read the address with the command in the deploy section of the backend README and pass it when building, for example `VITE_API_URL=<api address> yarn build`.

Nothing secret lives in the frontend. The gateway's public key and address are not in the code either: the backend serves them in `GET /checkout/config` together with the fees, and the app asks for them when the checkout opens.

## 3. Stack

React 19, Redux Toolkit 2 with react-redux, TypeScript 6, Vite 8, CSS Modules, zod 4 for the form rules. Tests use Jest 30 with Testing Library. There is no router: the app has one page and the checkout is a modal over it.

## 4. Architecture

Feature-driven, in `src/`:

- `app/`: the screen that joins the features, the store, the error boundary, the browser storage and the global styles.
- `shared/`: code that no single feature owns: the HTTP client with its timeout, the safe building of paths, the typed API error, the reading of the API address, price formatting.
- `features/catalog/`: the product list and its state.
- `features/checkout/`: the modal, the form and its rules, the payment flow and its state, and the clients for the backend and the gateway.

Inside a feature, each component, hook, service and state unit has its own folder under `components/`, `hooks/`, `services/` or `state/`, with its test and its styles next to it, while the shared type files of the feature sit together in `types/` and its constants in `constants/`. The code outside a feature uses only what its `index.ts` exports (some tests import deeper on purpose, to build their fixtures). A feature never imports the inside of another one. Test support (the store with fake services) is in `testing/` and holds no test cases.

`src/main.tsx` is the only place that builds the real clients and gives them to the store. Everything else receives its services through the store, which is why the tests can hand in fakes.

### State

The state is written as actions, reducer and selectors in separate files (`*.actions.ts`, `*.reducer.ts`, `*.selectors.ts`), and the shape of the state has its own `*.types.ts`. The reducers use `createReducer` with one explicit case per action, each returning a new object, and not `createSlice`: that keeps the description of what happened (the action) apart from what it does to the state (the reducer), so each file has one job. The calls to the backend are thunks (`createAsyncThunk`, and a plain thunk for the payment). TanStack Query is not used: the payment is a sequence of dependent steps with its own decisions, which a thunk expresses directly.

### The payment

1. Opening the checkout asks the backend for the fees, the gateway address and the gateway public key.
2. Paying first creates the transaction in the backend (`POST /transactions`, with an id made in the browser).
3. The app asks the gateway for the two acceptance tokens the payment needs, and sends the card to the gateway only, which answers with a token. The card never goes to the backend.
4. The token goes to the backend (`POST /transactions/:id/payment`). The backend charges the card and decides the status. The browser never sends a payment status.
5. If the bank is still working, the app asks for the transaction (`GET /transactions/:id`) up to 10 times, 2 seconds apart.
6. The final status replaces the form with the result: approved, declined, voided or failed, with the product, the total and the order number, which is the transaction id.

Going back to the products asks for the list again, so the stock shown is the current one. After a declined or failed payment the customer can start again with another card.

Failures are never retried by themselves. A failed step shows its error code with a "Try again" button, a payment still in the bank's hands shows "Check again", and the only repeated calls are the bounded status checks above. A purchase that was created and not paid is reused when the same order is sent again, so a retry does not leave a trail of transactions. Every call has a timeout: 25 seconds for the backend and 20 for the gateway.

### What the browser keeps

Only the id of the transaction and the id of the product, under the key `store.checkout.progress` in `localStorage`. After a refresh the app reads the transaction from the backend and shows the form again or the result. The card data (the number, the expiry, the security code and the name on the card) is kept in memory only: in the form while it is typed, and in the payment function while the payment runs, which sends it to the gateway. It is not put in the store, in any action or in the browser storage, and it is gone when the form is removed, that is when the result is shown or the modal is closed.

### The form

Contact, delivery and card fields, and a list for the installments (1, 3, 6, 12, 24 or 36), each with its own message. The card number is grouped by four while it is typed, the expiry gets its slash, and the brand (Visa or Mastercard) is shown from the first digits. The rules are one zod schema (`checkout-form.schema.ts`): the card number has to pass the check digit, the card cannot be expired, and the lengths of the contact and delivery fields, the email rule, the phone rule and the installments limit are the ones the backend enforces, so what passes here is not refused there. The card fields have their own limits (13 to 19 digits, 3 or 4 digits for the security code, 5 to 50 characters for the name on the card), because the card never reaches the backend. Outer spaces are removed before the form is checked and sent.

## 5. Tests and coverage

```
yarn test
yarn test:cov
```

Jest fails the run if the global coverage drops below 80 % in statements, branches, functions or lines. The last run of `yarn test:cov`: 24 suites and 242 tests passed, with

| Statements | Branches | Functions | Lines   |
| ---------- | -------- | --------- | ------- |
| 99.39 %    | 95.53 %  | 99.32 %   | 99.78 % |

`src/main.tsx` is left out of the coverage on purpose: it only wires the real clients and has no logic. The tests sit next to the code they test, and cover the logic (formatting and rules of the form, card brand, API readers, the HTTP client, the reducers and thunks, the polling and its limits) and the screens through Testing Library.

## 6. Security notes

- The card is sent to the gateway only, and no part of it is saved in the browser storage, kept in the store or put in an action.
- The backend decides every payment status. The browser only shows what the backend answers.
- Plain `http` is accepted only for the machine of the developer.
- Image paths from the API must stay inside `/images`, and every value put in a request path is encoded.
- The Redux state inspector is on only in development builds, because the state holds the order.
- The gateway address comes from the backend, which is set up with the sandbox one, so the cards to try are the sandbox test cards. The frontend does not check which gateway it was given.

## 7. Deploy

The app is built to static files (`dist/`) that any static host can serve over HTTPS. The plan is an S3 bucket behind CloudFront, with the fallback to `index.html`. Once it is published and checked, its address will be added here, and the backend setting `AllowedOrigins` will be updated to that address so the browser is allowed to call the API.
