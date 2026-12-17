# Store backend

Backend for a small checkout app: one product purchase paid by card.

**Status: in progress.** The API serves the health check, the catalog, the stock, the checkout settings and the lookup of transactions, customers and deliveries. Buying, paying and the gateway's payment events are served too. Security headers, CORS and a rate limit protect the public URL.

## 1. Requirements and commands

Node 24, yarn 1.

```
yarn install
yarn start:dev
yarn test
yarn test:cov
yarn lint
yarn build
yarn seed
```

`yarn seed` adds the test products that are missing to the products table named in `.env` and leaves the existing ones as they are, so it can run again at any time. It prints how many it added and how many it kept, and exits with status 1 if the database refuses one. Check the table and region in `.env` before pointing it at AWS.

The settings are listed in `.env.example`. To run locally, copy it to `.env`, fill it in and point `DYNAMODB_ENDPOINT` at DynamoDB Local; the start commands load that file. Create the tables named there first, and set `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` to any value. In AWS the three payment secrets are read from Parameter Store.

The integration tests need [DynamoDB Local](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.html). They refuse any endpoint that is not on this machine.

```
DYNAMODB_ENDPOINT=http://127.0.0.1:8000 yarn test:integration
```

## 2. Stack

NestJS 12 (ESM), TypeScript, DynamoDB, AWS Lambda with a Function URL, AWS SAM.

## 3. Architecture

Hexagonal (ports and adapters), in these layers:

- domain: entities, ports, errors and result type
- application: one use case per operation
- inbound adapters: HTTP
- outbound adapters: persistence and payment
- infrastructure: configuration

The application module is the composition root.

## API

| Method and path                       | Answer                                                                                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`                         | `{ "status": "ok" }`                                                                                                                      |
| `GET /products`, `GET /products/:id`  | products with price and stock                                                                                                             |
| `GET /stock`, `GET /stock/:productId` | `{ "productId", "units" }`                                                                                                                |
| `GET /checkout/config`                | fees, currency, gateway URL and public key                                                                                                |
| `GET /transactions/:id`               | status, amounts and ids; while the payment is processing it asks the gateway and settles the result                                       |
| `GET /customers/:id`                  | name, email and phone, masked                                                                                                             |
| `GET /deliveries/:id`                 | address masked, city and region                                                                                                           |
| `POST /transactions`                  | creates a `PENDING` transaction from the order; the server sets every amount; repeating the same order returns the same transaction (201) |
| `POST /transactions/:id/payment`      | sends the gateway tokens and installments; 200 with a final result, 202 while it is processing                                            |
| `POST /webhooks/payment-events`       | signed gateway events; a bad signature is 401, a valid one for an unknown reference is 200                                                |

An order carries the transaction id the browser generated (a UUID, the idempotency key), the product id, the customer (name, email, phone) and the delivery (address, city, region). A payment carries only the card, acceptance and personal-data tokens the gateway gave the browser, and the installments; card numbers never reach this API. Both bodies reject any other field.

An event is trusted only after its signature checks out, and even then it only prompts the server to ask the gateway for the real state of that charge: the event itself decides nothing, so a replayed event cannot approve a payment.

Browsers may call the API only from the origins listed in `ALLOWED_ORIGINS`; an empty list allows none. Responses carry the standard security headers. Each caller address gets 60 requests a minute per route, and 10 a minute to create an order or send a payment; beyond that the answer is 429 `RATE_LIMITED` with a `Retry-After` header. Payment events are not limited, because their signature already keeps strangers out. The count lives in memory, so every function instance counts on its own: it slows abuse down but is not a hard cap across instances. The address is counted as it arrives, so a caller that owns a whole IPv6 range can spread its requests across many addresses.

An error answers `{ "error": { "code" } }`: a domain error below (404, 409, 401 or 503), `VALIDATION_FAILED` (400, 413 or 415), `RATE_LIMITED` (429), `ROUTE_NOT_FOUND` (404) or `INTERNAL_ERROR` (500).

## 4. Payment flow

Reserve stock and move the transaction to `PROCESSING` atomically. Send the charge once. Query the gateway for the final status. A successful payment assigns a delivery; a declined one returns the stock. The browser tokenizes the card, so card numbers and CVV do not reach the backend. Stock is returned after proof that no charge happened.

## 5. Data model (DynamoDB, key `id`)

- `products`: name, description, price in cents, currency, stock, image URL
- `transactions`: status, product, quantity, amounts, customer, delivery address, gateway reference, timestamps
- `customers`: full name, email, phone
- `deliveries`: one per successful payment, with address and status

Card data is not part of this model. Personal data expires: 24 hours if unpaid, 90 days after a final status.

## Domain errors

Use cases return a result instead of throwing. A failed result carries one code:

- `PRODUCT_NOT_FOUND` error: the product does not exist.
- `TRANSACTION_NOT_FOUND` error: the transaction does not exist.
- `CUSTOMER_NOT_FOUND` error: the customer does not exist.
- `DELIVERY_NOT_FOUND` error: the delivery does not exist.
- `OUT_OF_STOCK` error: no unit is left to reserve.
- `IDEMPOTENCY_CONFLICT` error: a transaction id was reused with different data.
- `INVALID_EVENT_SIGNATURE` error: a payment event failed the signature check.
- `SERVICE_BUSY` error: a temporary failure; the same request can be repeated.

A transaction that ends without approval records why. These status reasons are not request errors:

- `DECLINED` failure reason
- `VOIDED` failure reason
- `ERROR` failure reason
- `GATEWAY_CREDENTIALS` failure reason
- `REJECTED_BY_GATEWAY` failure reason
- `NOT_SUBMITTED` failure reason

Known limit: a payment can stay processing, with its unit held, in these cases:

- the gateway outcome is unknown;
- a charge was rejected, or never created, and both attempts to write that back failed;
- the send was claimed but never confirmed (a lost response followed by a failed read, or a write that
  landed after the request ended), so no charge was sent.

Confirm at the gateway that no transaction exists for the reference before releasing it by hand.

## 6. Design patterns

| Pattern             | Problem it solves                                                                                 | Where                                                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ports and adapters  | Keeps business rules apart from AWS and the gateway                                               | src/application/use-cases/create-transaction.types.ts:25, src/application/use-cases/list-products.ts:7                                                       |
| Repository          | Data access behind one port per entity                                                            | src/application/use-cases/list-products.ts:7, src/application/use-cases/get-product.ts:9                                                                     |
| Unit of Work        | Stock, status and delivery change in one atomic write (`CheckoutLedger` port)                     | src/application/services/claim-submission.types.ts:9, src/application/services/release-reservation.types.ts:6                                                |
| Idempotent Receiver | A repeated request does not create or charge twice                                                | src/application/use-cases/create-transaction.ts:84, src/application/use-cases/create-transaction.ts:117                                                      |
| Result              | Errors as values, chained steps                                                                   | src/application/use-cases/reconcile-transaction.ts:28, src/application/use-cases/create-transaction.ts:43                                                    |
| Adapter             | DynamoDB and gateway calls satisfy the domain ports                                               | src/adapters/outbound/persistence/checkout-ledger.ts:21, src/adapters/outbound/payment/payment-gateway.ts:61                                                 |
| Timeout             | Deadlines: 4 s for database and parameter calls, at most 8 s to send a charge, 5 s to look one up | src/adapters/outbound/persistence/record-repository.ts:12, src/adapters/outbound/payment/bounded-request.ts:19, src/infrastructure/config/load-secrets.ts:35 |

Planned and not built yet: a shared rate limit across function instances.

## 7. SOLID

| Principle | Status  | How                                                                                                                                                         |
| --------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SRP       | APPLIES | Each use case does one operation; src/application/use-cases/reconcile-transaction.ts:64 only settles a processing transaction.                              |
| OCP       | APPLIES | Another gateway or store is a new implementation of a port, with no change to use cases.                                                                    |
| LSP       | APPLIES | The in-memory doubles satisfy the same ports; test/integration/checkout-ledger.spec.ts:101 describes the ledger contract.                                   |
| ISP       | APPLIES | The stock ledger is separate from the read repositories.                                                                                                    |
| DIP       | APPLIES | Use cases depend on ports and import no adapter. The composition root is src/app.module.ts:86; it binds the use cases to the database and gateway adapters. |

Adapters and loaders with more than one step:

- `payment-gateway.ts` (gateway API): signs the charge, sends it, classifies the answer, reports failures.
- `bounded-request.ts` (HTTP calls to the gateway): applies the time limit, refuses redirects, reads the body.
- `event-verifier.ts` (gateway events): reads the event, rebuilds the signed text, compares checksums.
- `load-config.ts` (settings): validates each variable and shapes the result.
- `load-secrets.ts` (secrets): reads them from the environment or Parameter Store and validates them.
