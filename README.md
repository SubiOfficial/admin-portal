# AIQMate_Web

The AiQMate web portal and its own backend, deployed separately from the mobile app (ADR-015).

| Path | What it is |
|---|---|
| [`app/web`](app/web/README.md) | Manager and administrator portal: React SPA (Vite, React 19, TypeScript, Fluent UI v9) |
| `app/web-api` | The portal's backend (NestJS), arriving with SPEC-040 (AB#2292): owns the `web` schema, reads the mobile tables read-only, and forwards everything else to the mobile api-service |
| [`docs`](docs/README.md) | Copies of the portal's ADRs and specs (source of truth: the `AIQMate` repository) |

The **mobile app and its api-service stay in the `AIQMate` repository** and deploy on their own.
Web and phone users of a customer share one database (per customer, ADR-012) and one sign-in rule:
web sign-in goes through api-service's token exchange, so the 3-session limit covers both.

## Run locally

1. api-service (the mobile backend): from a clone of `AIQMate`, in `app/api-service`, create `.env`
   from `.env.example` (PostgreSQL connection, `AUTH_MODE=dev` for the role picker), then
   `npm install`, `npx prisma migrate deploy`, `npm run start:dev` (http://localhost:3000).
2. Portal: in `app/web`, `npm install`, `npm run dev` (http://localhost:5173; `/api` goes to the
   backend).

## History

On 2026-11-05 a copy of api-service was imported here (ADR-013 revision). ADR-015 (2026-11-11)
replaced that plan with a separate web-api, so the copy was removed before it reached `develop`
(AB#2297).
