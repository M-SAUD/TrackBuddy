# Cloud backup privacy and cost model

Cloud backup is planned. It is not yet available to customers. Local use does not require a cloud account, a payment method, or a subscription.

## Privacy target

The desktop app must encrypt a consistent snapshot of the local database and its attachments before any upload. The intended design uses a random backup key protected separately by a backup password and a recovery key held by the customer. The service must never receive either secret or an unencrypted financial record. Losing both the password and recovery key means the encrypted backup cannot be recovered. An app PIN is not a backup encryption key and does not encrypt the local database.

The server still handles metadata including account email, object sizes, timestamps, usage, and network logs. Limit collection and retention, avoid logging financial content or credentials, document deletion and subprocessors, and verify account isolation. Encryption cannot protect an unlocked or compromised device. Validate the cryptographic design, key lifecycle, threat model, and restore path with an independent security review before real customer data is accepted. Do not describe the service as end-to-end encrypted until its implementation and operational controls are verified.

## Product decisions

- Planned price: USD 9/month for Individual and USD 15 per user/month for Business with team access.
- Initial allowance: 1 GB per personal or shared vault in the beta. Committed backup versions are retained until account deletion. Canceled accounts must reactivate to access backups and can still request deletion.
- Email sign-in and manually approved test accounts are planned. Payments remain disabled until a gateway is selected.
- Backup and restore are planned. Automatic multi-device sync is not part of the first release.
- Customer-facing cloud service must remain disabled until encryption, authentication, account isolation, retention, restore, operations, and privacy notice are complete and verified.

## Authentication and stored data

- **Desktop.** First use sets a device-local PIN. TrackBuddy stores a salted scrypt verifier and can use optional Windows Hello after enrollment. Cloud sign-in is separate.
- **Private cloud test.** The app opens a browser. The intended Cloudflare Access setup emails an approved tester a one-time code. The Worker verifies the Access identity and the D1 approval record, then issues a short-lived one-use code the app exchanges for a 12-hour session held in memory. The Worker checks entitlement separately from sign-in.
- **Local files.** SQLite, attachments, and local backups have no app-level encryption. The cloud flow creates a temporary plaintext copy on the device while preparing or restoring an archive. Review interruption cleanup and temporary storage before accepting customer data.
- **Uploaded backups.** The desktop encrypts archives using AES-256-GCM and wraps a random backup key separately with a password-derived key and a recovery-key-derived key. The password and recovery key stay on the device during the upload. The Worker receives ciphertext in R2 and stores account, session, vault, size, and timestamp metadata in D1. Cloudflare Access also has its own logs.

## Cost assumptions

Rates checked December 4, 2026. Cloudflare does not bill requests served directly from static assets, so the Astro landing can run at $0/month on Workers Free. The backend estimates below assume one Workers Paid account at $5/month and R2 Standard with its full 10 GB-month allowance available. They assume Worker requests and CPU, D1 metadata and operations, and R2 operations stay within included limits for the whole account.

| Retained vaults | Average storage per vault | Total GB-month | R2 storage | Workers + R2 storage |
| --- | ---: | ---: | ---: | ---: |
| 20 | 0.25 GB | 5 | $0.00 | $5.00 |
| 100 | 1 GB | 100 | $1.35 | $6.35 |
| 1,000 | 1 GB | 1,000 | $14.85 | $19.85 |

R2 Standard storage is $0.015 per GB-month over the included 10 GB-month. R2 includes 1 million Class A and 10 million Class B operations monthly. Additional operations cost $4.50 and $0.36 per million respectively, subject to Cloudflare's billing-unit rounding. R2 egress is free. Workers Paid includes 10 million requests and 30 million CPU milliseconds monthly. D1 includes 5 GB, 25 billion row reads, and 50 million row writes monthly on Workers Paid.

The estimate excludes paid identity seats, a domain, transactional email, monitoring above included allowances, payment fees, tax, and support. Evaluate Access eligibility and per-seat costs before using it for customer sign-in. The number of vaults differs from the number of paying users because Business seats can share a vault and canceled vaults keep using storage.

The current beta limit is 1 GB of ciphertext for the entire vault, including every committed version and in-progress reservations. At 100 MB per full snapshot, about ten snapshots fill it. Decide how customers can keep backing up once full while honoring retention until account deletion, and update the cost model when that decision changes.

Sources: [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Cloudflare Zero Trust pricing](https://www.cloudflare.com/plans/zero-trust-services/), and [Cloudflare email one-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/).
