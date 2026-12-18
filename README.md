# Store challenge

A small store where a customer picks a product, pays for it with a credit card against a payment gateway in sandbox mode, and sees the result. It has two independent projects that share nothing but the HTTP contract between them.

| Folder           | What it is                                                                                         | Read next                                            |
| ---------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `store-backend`  | NestJS API on AWS Lambda with DynamoDB, in a hexagonal architecture and with railway-style results | [store-backend/README.md](store-backend/README.md)   |
| `store-frontend` | React single page app with Redux, thunks and CSS Modules                                           | [store-frontend/README.md](store-frontend/README.md) |

## How a purchase works

1. The app lists the products with their stock (`GET /products`).
2. The customer opens the checkout. The app asks the backend for the fees, the gateway address and the gateway public key (`GET /checkout/config`).
3. The customer fills in the card, contact and delivery data, reviews the order and pays.
4. The app creates the transaction in the backend as `PENDING` (`POST /transactions`) with an id made in the browser, which lets the backend recognize a repeated order.
5. The card goes to the gateway only, which answers with a token. The backend never sees the card number or the security code.
6. The token goes to the backend (`POST /transactions/:id/payment`). The backend reserves the stock, sends the charge, asks the gateway for the real state and settles the transaction; section 4 of the backend README explains how a repeated request is handled. The browser never says whether a payment worked.
7. An approved payment gets a delivery, and a declined, voided or failed one returns the stock. The app shows the result and can read it again after a refresh (`GET /transactions/:id`).

## Data

Four DynamoDB tables, one per entity: products with their stock, transactions, customers and deliveries. The keys, attributes and expiry rules are in section 5 of the backend README.

## API collection

A Postman collection with every endpoint is in [store-backend/postman/store-api.postman_collection.json](store-backend/postman/store-api.postman_collection.json). The endpoints and their answers are listed in the backend README.

## Running it

Both projects use Node 24 and yarn 1, and each one has its own settings file copied from its `.env.example` (the backend `.env`, the frontend `.env.local`). Neither file is versioned.

```
cd store-backend && yarn install && yarn start:dev
cd store-frontend && yarn install && yarn dev
```

The backend needs a DynamoDB table set to talk to (DynamoDB Local or AWS) and the sandbox gateway settings: section 1 of the backend README says how, including how to load the test products with `yarn seed`. The frontend settings are in section 2 of its README.

## Tests and coverage

`yarn test:cov` in each project runs the unit tests and writes the coverage report. The frontend fails the run when the global coverage falls below 80 %. The backend writes the same report but does not enforce a threshold. The last figures of each are in the "Tests and coverage" section of its README.

## Deployment

| Part     | Address                                                              | Where it runs                           |
| -------- | -------------------------------------------------------------------- | --------------------------------------- |
| Frontend | https://store-frontend-test.pages.dev                                | Cloudflare Pages, free plan, over HTTPS |
| API      | https://xkqsqxmt2kzcjuvwanwhzqq4wy0cbyrf.lambda-url.us-east-2.on.aws | AWS Lambda function URL, `us-east-2`    |

Both were checked on 2026-12-18 from the published page: the catalog loads, the API gives its permission header to the published page and to `http://localhost:5173` and gave none to an origin that is not in its `AllowedOrigins` setting, and one purchase with a sandbox test card was paid, took one unit from the stock and was still shown after a page refresh. The payment gateway is in sandbox mode, so no real money moves.

The backend is deployed with AWS SAM, as the backend README explains ("Deploy (AWS SAM)"). The frontend is built to static files and published as section 7 of the frontend README explains.
