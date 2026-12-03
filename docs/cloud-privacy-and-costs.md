# Cloud backup privacy and cost model

Cloud backup is planned. It is not yet available to customers. Local use does not require a cloud account, a payment method, or a subscription.

## Privacy target

The desktop app must encrypt a consistent snapshot of the local database and its attachments before any upload. The intended design uses a random backup key protected separately by a backup password and a recovery key held by the customer. The service must never receive either secret or an unencrypted financial record. Losing both the password and recovery key means the encrypted backup cannot be recovered. An app PIN is not a backup encryption key and does not encrypt the local database.

The repository contains an isolated encryption prototype with a 16 MiB limit. It is not connected to backups or the cloud service and does not support the planned 1 GB allowance. It needs streaming, lifecycle integration, recovery UX, and independent review.

The server still handles metadata including account email, object sizes, timestamps, usage, and network logs. Limit collection and retention, avoid logging financial content or credentials, document deletion and subprocessors, and verify account isolation. Encryption cannot protect an unlocked or compromised device. Validate the cryptographic design, key lifecycle, threat model, and restore path with an independent security review before real customer data is accepted. Do not describe the service as end-to-end encrypted until its implementation and operational controls are verified.

## Product decisions

- Planned price: USD 5 per month for optional cloud backup.
- Initial allowance: 1 GB per account and 30 days of backup versions. Confirm how the latest backup, overdue subscriptions, cancellation, exports, deletion, and refunds are handled before selling.
- Email sign-in and manually approved test accounts are planned. Payments remain disabled until a gateway is selected.
- Backup and restore are planned. Automatic multi-device sync is not part of the first release.
- Customer-facing cloud service must remain disabled until encryption, authentication, account isolation, retention, restore, operations, and privacy notice are complete and verified.

## Cost assumptions

Cloudflare Workers Paid has a base account fee and usage-based limits. R2 Standard is priced per stored GB-month and operation, with included monthly allowances. For illustration only, 100 accounts each using 1 GB for a full month represent 100 GB-month before included allowances, or $1.50 in gross R2 storage at $0.015 per GB-month. This excludes included allowances, requests, email, databases, monitoring, payment fees, taxes, support, and the Workers base fee. It is not a profit estimate. Actual costs depend on usage, upload cadence, retained versions, and future provider pricing.

Sources: [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), and [Cloudflare Email Service](https://developers.cloudflare.com/email-service/). Recheck prices and terms before launch.
