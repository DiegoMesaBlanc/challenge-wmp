# Store backend

Backend for a small checkout app: one product purchase paid by card.

**Status: deployed to the test stack.** The API serves the health check, the catalog, the stock, the checkout settings and the lookup of transactions, customers and deliveries. Buying and paying are served too. Security headers, CORS and a rate limit protect the public URL. The API is deployed on AWS (stack `store-backend-test`, region `us-east-2`) and was checked with an approved and a declined sandbox purchase. Its address is the `ApiUrl` output of that stack, which changes if the function is ever replaced, so read it with the command in the deploy section.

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

The settings are listed in `.env.example`. To run locally, copy it to `.env`, fill it in and point `DYNAMODB_ENDPOINT` at DynamoDB Local; the start commands load that file. Create the tables named there first, and set `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` to any value. In AWS the two payment secrets are read from Parameter Store.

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

The application module is the composition root of the API, and `src/seed.ts` is the one of the seed script.

```
HTTP request
  -> controller    validates the body, calls one use case, shapes the answer
  -> use case      business rules; returns a Result (ok or error) and never throws
  -> port          an interface owned by the domain: repository, gateway, clock
  -> adapter       DynamoDB or the payment gateway implements the port
```

Railway oriented programming: a use case is a chain of steps that each return a `Result`. A failed step skips the rest and its error reaches the controller, which turns it into an HTTP status. Controllers hold no business rules.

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

An order carries the transaction id the browser generated (a UUID, the idempotency key), the product id, the customer (name, email, phone) and the delivery (address, city, region). A payment carries only the card, acceptance and personal-data tokens the gateway gave the browser, and the installments; card numbers never reach this API. Both bodies reject any other field.

The browser never says whether a payment worked. When a transaction is read while it is still processing, the server asks the gateway for the real state of that charge and settles it once, so a repeated request cannot approve a payment twice or return the stock twice.

Browsers may call the API only from the origins listed in `ALLOWED_ORIGINS`; an empty list allows none. Responses carry the standard security headers. Each caller address gets 60 requests a minute per route, and 10 a minute to create an order or send a payment; beyond that the answer is 429 `RATE_LIMITED` with a `Retry-After` header. The count lives in memory, so every function instance counts on its own: it slows abuse down but is not a hard cap across instances. The address is counted as it arrives, so a caller that owns a whole IPv6 range can spread its requests across many addresses.

An error answers `{ "error": { "code" } }`: a domain error below (404, 409 or 503), `VALIDATION_FAILED` (400, 413 or 415), `RATE_LIMITED` (429), `ROUTE_NOT_FOUND` (404) or `INTERNAL_ERROR` (500).

## 4. Payment flow

Reserve stock and move the transaction to `PROCESSING` atomically. Send the charge once. Query the gateway for the final status. A successful payment assigns a delivery; a declined one returns the stock. The browser tokenizes the card, so card numbers and CVV do not reach the backend. Stock is returned after proof that no charge happened.

## 5. Data model (DynamoDB)

Four tables, one per entity. Each has the partition key `id` (string) and nothing else: no sort key and no secondary index, because every request reads one record by its id. The only scan lists the catalog, which holds a handful of products.

| Table          | `id` is                      | Attributes                                                                                                                                                                                                                                                                                                                                          |
| -------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `products`     | a readable slug              | `name`, `description`, `priceInCents`, `currency`, `stock`, `imageUrl`                                                                                                                                                                                                                                                                              |
| `transactions` | a UUID the browser generates | `status`, `statusReason`, `productId`, `quantity`, `amounts` (`productInCents`, `baseFeeInCents`, `deliveryFeeInCents`, `totalInCents`, `currency`), `customerId`, `deliveryAddress` (`address`, `city`, `region`), `createdAt`, `updatedAt`, `reservedAt`, `submittedAt`, `submitClaimId`, `gatewayReference`, `gatewayTransactionId`, `expiresAt` |
| `customers`    | a UUID the server generates  | `fullName`, `email`, `phone`, `createdAt`, `expiresAt`                                                                                                                                                                                                                                                                                              |
| `deliveries`   | the id of its transaction    | `transactionId`, `customerId`, `productId`, `address`, `city`, `region`, `status`, `createdAt`, `expiresAt`                                                                                                                                                                                                                                         |

References: a transaction points to a product (`productId`) and a customer (`customerId`). A delivery exists only for an approved transaction and shares its id, so a delivery is read with the id of the transaction.

A transaction moves `PENDING` -> `PROCESSING` -> `APPROVED`, `DECLINED`, `VOIDED` or `ERROR`. The unit of stock is taken in the same atomic write that moves it to `PROCESSING`, and returned in the write that settles it as declined, voided or failed, so stock never moves twice for one transaction.

Card data is not part of this model. Personal data expires through the `expiresAt` attribute (epoch seconds, DynamoDB time to live): 24 hours if unpaid, 90 days after a final status. Amounts are integers in cents, and the server computes them from the stored price and the configured fees.

## Local database and AWS

The use cases depend on repository ports (`src/domain/ports`), and the DynamoDB adapters in `src/adapters/outbound/persistence` implement them. The application module binds them for the API, and `src/seed.ts` binds the product catalog for the seed script, so the same code runs against a local database and against AWS, and the switch is a change of environment, not of code:

| Setting                                          | Local                           | AWS                                                                                  |
| ------------------------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------ |
| `DYNAMODB_ENDPOINT`                              | `http://127.0.0.1:8000`         | not set                                                                              |
| `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`  | placeholder values              | not set: the function role when deployed, the `AWS_PROFILE` profile on a workstation |
| `PRODUCTS_TABLE` and the other three table names | the local table names           | the table names of the stack                                                         |
| The two gateway secrets                          | `PAYMENT_*` variables in `.env` | parameters under `PAYMENT_SECRETS_PATH`                                              |

`DYNAMODB_ENDPOINT` accepts only a local address, so a local run cannot be pointed at another host by mistake. A change of database technology would be a new adapter for the same ports, bound in `src/app.module.ts` (and in `src/seed.ts` for products); the use cases and controllers would not change.

To keep local data between runs, start [DynamoDB Local](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.html) with a data folder and the shared database option, for example `java -Djava.library.path=./DynamoDBLocal_lib -jar DynamoDBLocal.jar -sharedDb -dbPath ./data -port 8000`. Create the four tables once, with the partition key `id` of type string, then run `yarn seed`:

```
aws dynamodb create-table --endpoint-url http://127.0.0.1:8000 --region us-east-2 --table-name local-products \
  --attribute-definitions AttributeName=id,AttributeType=S --key-schema AttributeName=id,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST
```

Repeat it for the transactions, customers and deliveries tables. Nothing here deletes the data folder.

## Deploy (AWS SAM)

`postman/store-api.postman_collection.json` holds a request for every endpoint; set its `baseUrl` to the local server or to the deployed address.

`template.yaml` describes one Lambda function with a public HTTPS Function URL, the four DynamoDB tables, the log group and the permissions of the function. It adds no API Gateway, NAT gateway, database server or virtual machine. `Makefile` is the build step that `sam build` runs.

Local checks, which create nothing in AWS:

```
sam validate --lint
```

Run `sam build` right before every `sam deploy`. Without it, SAM would package the whole folder, local `.env` included. The build copies the local `yarn.lock` when there is one; that file is not versioned, so a build on a fresh checkout resolves the dependency ranges again.

Before the first deploy, in the account and region of the stack:

1. Store the two gateway secrets as `SecureString` parameters of the Standard tier, under `/<stack name>/payment/`, named `PAYMENT_PRIVATE_KEY` and `PAYMENT_INTEGRITY_SECRET`. For each one, read the value without echoing it (`read -rs VALUE`), run `aws ssm put-parameter --profile <profile> --region <region> --type SecureString --tier Standard --name <full name> --value "$VALUE"`, then `unset VALUE`. Use the profile and region of `samconfig.toml`, so the parameters land where the function looks. A value that starts with `http://`, `https://` or `file://` would be fetched by the AWS CLI instead of stored, so check the value before storing it. The value reaches no template, file or log, and is visible only to local process tools for the instant the command runs.
2. Run `sam build`, then deploy with the three settings that are not secret, passed as parameters: `sam deploy --parameter-overrides PaymentApiUrl=<sandbox url> PaymentPublicKey=<public key> AllowedOrigins=<frontend origin>`. The stack name, region and profile come from `samconfig.toml`, and the change set is shown for confirmation.
3. Read the API address from the stack outputs and call `/health` and `/products`: `aws cloudformation describe-stacks --profile <profile> --region <region> --stack-name <stack name> --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text`.
4. Load the test products with `yarn seed`, with `.env` pointing at the deployed tables and region, and `AWS_PROFILE` set to the same profile.

The function reads its secrets once per instance. Its role may read only the parameters under its own path. On the tables it can do this and nothing else: products, `GetItem`, `Scan` and `UpdateItem`; transactions and customers, `GetItem`, `PutItem` and `UpdateItem`; deliveries, `GetItem` and `PutItem`. It cannot delete a record.

## Cost

The stack is sized for a test account that lives on credits:

- DynamoDB: provisioned mode with 1 read and 1 write unit per table, inside the always-free 25 and 25 units of the account. A burst above that is throttled by DynamoDB instead of billed, and shows as `SERVICE_BUSY` (503).
- Lambda: 512 MB on Graviton, with a 20 second limit. The first million requests a month are free, and the rate limit, which each function instance applies on its own, slows a caller that tries to run the bill up. The template sets no cap on concurrent executions.
- CloudWatch Logs: kept 7 days.
- Parameter Store: Standard parameters, with the default AWS key, cost nothing.
- Deploy bucket: `sam deploy` creates one small S3 bucket for the packaged code, outside the template.

What can still cost money: Lambda requests and logs beyond the free tiers, and the storage and transfer of anything added later, such as the frontend bucket and distribution. Deleting the stack deletes the tables and their data.

## Domain errors

Use cases return a result instead of throwing. A failed result carries one code:

- `PRODUCT_NOT_FOUND` error: the product does not exist.
- `TRANSACTION_NOT_FOUND` error: the transaction does not exist.
- `CUSTOMER_NOT_FOUND` error: the customer does not exist.
- `DELIVERY_NOT_FOUND` error: the delivery does not exist.
- `OUT_OF_STOCK` error: no unit is left to reserve.
- `IDEMPOTENCY_CONFLICT` error: a transaction id was reused with different data.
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

## Audit trail

The function writes one JSON object per line to its log group (seven days of retention) with the context `Audit`. The fields are named one by one in `src/adapters/outbound/logging/create-audit-log.ts`, so an input that gains a field later cannot carry it into the log. No line holds personal data: a transaction is named by its id, and the statuses and reasons are closed values.

| `message.event`    | Level | Fields                                  | Written when                                                                                                |
| ------------------ | ----- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `transition`       | log   | `transactionId`, `from`, `to`, `reason` | the ledger confirms a create, a reservation, the claim of the submission, an approval or a release          |
| `payment_mismatch` | warn  | `transactionId`, `chargeId`             | a charge does not match its transaction; `chargeId` is the id of the gateway transaction, not its reference |
| `rate_limited`     | warn  | `route`                                 | the first refusal of a caller on a route in a window; the address is never logged                           |
| `audit_failed`     | error | `failure`                               | the logger itself failed; only the error name is kept, and the request goes on as if nothing had happened   |

The `transition` entries come from one decorator over the ledger port (`src/application/services/audited-checkout-ledger.ts:32`), wired in `src/app.module.ts:154`. Every use case that writes to the ledger is covered without a change, reconciliation included.

What the trail does not show:

- A write the ledger reports as failed leaves no entry, even if it landed (a timeout, for example). A later reconciliation then finds the status already final and writes nothing, so an approval can be missing from the trail. The transaction record (`status`, `updatedAt`) stays the authority; an absent entry does not mean that nothing happened.
- Attaching the gateway id to a processing transaction is not logged: it changes no status and repeats on every poll.
- Refusals are not counted. The rate counter is per function instance, and a caller evicted from it when it tracks too many callers can be reported again.
- Two lines have been read in a real output: `rate_limited` on a local standard output (`test/security.e2e-spec.ts`), and the `transition` line of a create in the CloudWatch log group of the deployed function, where it shows as one JSON object. The other lines (`payment_mismatch`, the later transitions, `audit_failed`) are covered by unit tests that read what the logger receives.

## Tests and coverage

Jest 30 runs two kinds of test. The unit tests sit beside the code they test. The end-to-end tests in `test/` start the real application module against a stub of the database, and they are the ones that exercise the controllers, the Lambda handler, `main.ts` and the seed script.

```
yarn test        # all tests
yarn test:unit   # the unit tests only, without the end-to-end ones
yarn test:cov    # all tests with the coverage report; the HTML report is written to coverage/
```

The coverage run fails when statements, branches, functions or lines fall below 80 % (`coverageThreshold` in `jest.config.js`). The doubles in `src/testing` are not counted.

Result on 2026-12-18:

| Run                                      | Suites | Tests | Statements | Branches | Functions | Lines   |
| ---------------------------------------- | ------ | ----- | ---------- | -------- | --------- | ------- |
| `yarn test:cov` (all tests)              | 48     | 431   | 99.43 %    | 95.52 %  | 98.74 %   | 99.84 % |
| `yarn test:unit --coverage` (unit tests) | 41     | 392   | 90.04 %    | 94.4 %   | 83.26 %   | 89.63 % |

Both runs meet the 80 % threshold. The unit tests alone leave out what only the end-to-end tests run: the application module (`app.module.ts`), `lambda.ts`, `main.ts`, `seed.ts` and most controllers.

The integration tests in `test/integration` check the atomic stock and status writes against DynamoDB Local (`yarn test:integration`, see section 1). They are not part of these figures, and nothing runs them automatically: the repository has no CI configuration, so they are run by hand.

## 6. Design patterns

| Pattern             | Problem it solves                                                                                                                                                                                             | Where                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ports and adapters  | Keeps business rules apart from AWS and the gateway                                                                                                                                                           | src/application/use-cases/create-transaction.types.ts:25, src/application/use-cases/list-products.ts:7                                                                                                 |
| Repository          | Data access behind one port per entity                                                                                                                                                                        | src/application/use-cases/list-products.ts:7, src/application/use-cases/get-product.ts:9                                                                                                               |
| Unit of Work        | Stock, status and delivery change in one atomic write (`CheckoutLedger` port)                                                                                                                                 | src/application/services/claim-submission.types.ts:9, src/application/services/release-reservation.types.ts:6                                                                                          |
| Decorator           | Records every confirmed ledger write without changing the code that writes                                                                                                                                    | src/application/services/audited-checkout-ledger.ts:32, src/app.module.ts:154                                                                                                                          |
| Idempotent Receiver | A repeated request does not create or charge twice                                                                                                                                                            | src/application/use-cases/create-transaction.ts:84, src/application/use-cases/create-transaction.ts:117                                                                                                |
| Result              | Errors as values, chained steps                                                                                                                                                                               | src/application/use-cases/reconcile-transaction.ts:29, src/application/use-cases/create-transaction.ts:43                                                                                              |
| Adapter             | DynamoDB and gateway calls satisfy the domain ports                                                                                                                                                           | src/adapters/outbound/persistence/checkout-ledger.ts:21, src/adapters/outbound/payment/payment-gateway.ts:61                                                                                           |
| Timeout             | Deadlines: 4 s for database and parameter calls, at most 8 s to send a charge, 5 s to look one up; every time limit on the outbound calls of a request is a named value in `src/domain/rules/time-budgets.ts` | src/adapters/outbound/persistence/record-repository.ts:12, src/adapters/outbound/payment/bounded-request.ts:19, src/infrastructure/config/load-secrets.ts:32, src/adapters/outbound/with-deadline.ts:3 |

Planned and not built yet: a shared rate limit across function instances.

## 7. SOLID

| Principle | Status  | How                                                                                                                                                                                                                                                     |
| --------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SRP       | APPLIES | Each use case does one operation (reconcile settles one processing transaction, and releases it when nobody submitted it); that operation starts at src/application/use-cases/reconcile-transaction.ts:65.                                              |
| OCP       | APPLIES | Another gateway or store is a new implementation of a port, with no change to use cases.                                                                                                                                                                |
| LSP       | APPLIES | The in-memory doubles satisfy the same ports; test/integration/checkout-ledger.spec.ts:101 describes the ledger contract. The audited ledger returns the very result of the ledger it wraps (src/application/services/audited-checkout-ledger.spec.ts). |
| ISP       | APPLIES | The stock ledger is separate from the read repositories. Each consumer of `AuditLog` depends on the one method it calls (`Pick` in src/application/services/apply-charge.types.ts:12 and src/adapters/inbound/http/rate-limit.guard.ts:20).             |
| DIP       | APPLIES | Use cases depend on ports and import no adapter. The composition root is src/app.module.ts:80; it binds the use cases to the database and gateway adapters, and wraps the ledger with the audit decorator (line 154).                                   |

Adapters and loaders with more than one step:

- `payment-gateway.ts` (gateway API): signs the charge, sends it, classifies the answer, reports failures.
- `bounded-request.ts` (HTTP calls to the gateway): applies the time limit, refuses redirects, reads the body.
- `load-config.ts` (settings): validates each variable and shapes the result.
- `load-secrets.ts` (secrets): reads them from the environment or Parameter Store and validates them.
