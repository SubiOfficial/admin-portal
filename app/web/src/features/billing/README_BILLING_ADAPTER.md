# Billing Adapter Layer

The billing module uses an adapter pattern to decouple UI components from the data source.
Components and hooks never import `fetch` or know raw API field names — they only consume
canonical types from `domain/types.ts`.

## Architecture

```
components/pages  →  api/queries.ts (TanStack Query hooks)
                          ↓
                    adapters/index.ts  →  getBillingAdapter()
                          ↓
              ┌──────────────────────────┐
              │  BillingAdapter interface │
              └──────────────────────────┘
                 ↙         ↓          ↘
         MockAdapter  StripeDirectAdapter  CustomApiAdapter
                                              ↓
                                    config/billing.api.config.ts
                                    adapters/mappers/*
```

## To connect a real API

1. **Set endpoints in config**: edit `config/billing.api.config.ts` and change `provider` to `'custom'`,
   set `baseUrl` to your API root, and update each endpoint path to match your API.

2. **Write/adjust mappers**: in `adapters/mappers/`, create a mapper file per resource
   (e.g., `invoice.mapper.ts`) that transforms the raw API response into the canonical
   domain type. Each mapper is a pure function.

3. **Flip the provider**: set `VITE_BILLING_PROVIDER=custom` in your `.env`.

No changes to `components/` or `pages/` are required.

## Scenario Switcher (dev mode)

When `provider` is `mock`, a floating panel in the bottom-right lets you switch between:
- **Enterprise** — full Coca-Cola tenant with all data
- **Trialing** — 10-day trial, no payment methods
- **Past Due** — failed payment with grace period
- **Canceled** — subscription canceled, access ending
- **Empty** — brand new org with no history

## Environment variables

```env
VITE_BILLING_PROVIDER=mock|stripe|custom
VITE_BILLING_API_BASE_URL=http://localhost:3001/api/v1/orgs/me/billing
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```
