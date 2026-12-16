# Store backend

Backend for a small checkout app: one product purchase paid by card.

**Status: in progress.** The code today is the project scaffold. The sections below describe the agreed design.

## 1. Requirements and commands

Node 24, yarn 1.

```
yarn install
yarn start:dev
yarn test
yarn test:cov
yarn lint
yarn build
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

## 4. Payment flow

Reserve stock and move the transaction to `PROCESSING` atomically. Send the charge once. Query the gateway for the final status. A successful payment assigns a delivery; a declined one returns the stock. The browser tokenizes the card, so card numbers and CVV do not reach the backend. Stock is returned after proof that no charge happened.

## 5. Data model (DynamoDB, key `id`)

- `products`: name, description, price in cents, currency, stock, image URL
- `transactions`: status, product, quantity, amounts, customer, delivery address, gateway reference, timestamps
- `customers`: full name, email, phone
- `deliveries`: one per successful payment, with address and status

Card data is not part of this model. Personal data expires: 24 hours if unpaid, 90 days after a final status.

## 6. Design patterns

| Pattern | Problem it solves | Where |
|---|---|---|
| Hexagonal | Isolate logic from AWS and gateway | Domain ports |
| Repository | Data access | One port per entity |
| Adapter | Gateway API differs from our port | Payment adapter |
| Unit of Work | Stock, status and delivery change together | `TransactWriteItems` |
| Idempotent Receiver | Retries and repeated events | Conditional writes |
| Either/Result | Railway oriented use cases | Domain result type |
| Timeout | Bounded external calls | Per attempt and overall |
| Rate Limiter | Public URL | Throttler guard |

## 7. SOLID

- **SRP** — One use case per operation.
- **OCP** — Another gateway or store is a new adapter plus one binding.
- **LSP** — Test doubles satisfy the same ports.
- **ISP** — Stock ledger separate from repositories.
- **DIP** — Adapters are imported in the composition root.
