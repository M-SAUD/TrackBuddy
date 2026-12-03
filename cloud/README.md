# Cloud backup foundation

This is a private-test access boundary, not a backup service. Do not deploy it for customers or upload financial data. Backup endpoints intentionally return 503. No R2 bucket is bound, no subscriptions are charged, and no encrypted backup or recovery-key flow is implemented.

The Worker verifies signed Cloudflare Access assertions, including issuer, audience, expiry, and email. It then checks a separately approved account in D1. It never trusts an email or account ID supplied by the caller. An approved tester can query `GET /v1/account` and see that backup is unavailable. All backup paths fail closed.

Run `npm ci --prefix cloud` and `npx vitest run --config cloud/vitest.config.ts` from the repository root. The example Wrangler file is intentionally non-deployable. Configure a private Access application with email one-time PIN and approved email policy, a real Access team domain and audience, and a D1 database before integration testing. The Electron authentication handoff has not been implemented.

Before enabling any data endpoint, implement and review client-side authenticated encryption and recovery keys; streaming uploads and atomic quota reservation; R2 and D1 consistency, cleanup, and 30-day retention; tenant-bound reads and deletes; restore and failure recovery; abuse controls; and integration tests against Cloudflare. The 1 GB and 30-day values returned by the account endpoint are planned limits, not enforced backup features. Email address, timestamp, object size, and other operating metadata may be visible to the service. Never log financial content, encryption material, or authentication tokens.

Cloudflare Access email OTP is a practical private-test option. It is not a substitute for a customer-facing subscription and account lifecycle. Payment integration remains undecided.

References: [Access one-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/), [validating Access JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/), and [D1 transactions](https://developers.cloudflare.com/d1/worker-api/d1-database/).
