# TrackBuddy billing and Windows launch

## Billing recommendation

Evaluate Paddle first for international software sales. Its merchant-of-record service handles checkout and sales tax for the sale. At the published 5% plus USD 0.50 checkout fee, USD 9 leaves about USD 8.05 and a USD 15 one-seat charge leaves about USD 13.75 before other adjustments, operating costs, and taxes. If the business is in Sri Lanka, Paddle does not currently list it as an excluded supplier country. Confirm merchant eligibility, verification, and payout terms before committing.

Compare PayHere if a Sri Lankan merchant account is the intended route. Its Recurring API supports subscriptions in supported currencies, including USD. Confirm the recurring-billing plan, foreign-currency settlement, how seat changes would be billed, and who handles tax. Lemon Squeezy says it has closed new sign-ups and will shut down on March 31, 2027. Run sandbox checkout before any live application. Use an eligible business account and an authorized representative for onboarding and signing agreements.

- [Paddle supplier countries](https://www.paddle.com/help/start/intro-to-paddle/which-countries-are-supported-by-paddle)
- [Paddle pricing](https://www.paddle.com/pricing)
- [PayHere Recurring API](https://support.payhere.lk/api-%26-mobile-sdk/recurring-api)
- [Lemon Squeezy service status](https://docs.lemonsqueezy.com/help/getting-started/supported-countries)

## How billing should work

1. Create monthly provider prices for Individual at USD 9 and Business at USD 15 per seat. The owner counts as one paid seat. The free app needs no checkout or license key.
2. Start hosted checkout in the system browser from a signed-in TrackBuddy session. Create the checkout server-side and bind it to the internal account ID, approved provider price, and validated seat count.
3. Verify signed webhook requests, deduplicate event IDs, and reconcile current provider subscription state so delayed events cannot restore expired access. Update D1 plan, access, and seats from confirmed billing state. The browser redirect only reports progress.
4. Give subscribers a hosted billing portal or equivalent controls. Keep access through the paid period on scheduled cancellation. Once entitlement expires, lock cloud access and retain committed backups until the owner requests deletion. Keep account deletion accessible. On seat reductions, require the owner to select which seats to keep before the new limit takes effect.
5. Test signup, duplicate and delayed events, payment failure, renewals, plan and seat changes, cancellation, reactivation, and refunds in a sandbox. Replace manual entitlements for production after the gateway is selected and the private cloud service is verified.

[Paddle subscription provisioning and webhooks](https://developer.paddle.com/build/subscriptions/provision-access-webhooks/)

## License and Windows packaging

Keep the desktop code under MIT and ship its copyright and license notice with the installer. The license is on the review branch and enters the default branch when PR #1 is merged. Check third-party dependency notices before distribution. Use server entitlements for the paid hosted service. The Electron installer should remain usable offline with local data. Cloud service terms, privacy disclosures, and cancellation terms are separate from the desktop source license.

Start with a Windows x64 beta. Keep the current Squirrel installer identity and existing data paths so later upgrades find the same installation and SQLite database. Use `npm run make` with `E2E_BUILD` unset. Squirrel emits the Setup executable, a full NUPKG, and RELEASES. Publish the installer and SHA-256 checksum on GitHub Releases after testing a clean install, an upgrade from the preceding supported build, and a restore with attachments. Keep the update files for an eventual updater. Label an unsigned private test installer clearly and use a verified publisher signature for the public release. Sign the executable and installer with a publisher-controlled signing service or supported certificate and confirm the result with PowerShell `Get-AuthenticodeSignature`.

Sequence the launch as a private Windows test, a signed free Windows beta on GitHub Releases, then paid cloud access after staging, billing, and backup recovery pass. Link the marketing Download button to a verified installer when one is published. Enable automatic updating only after testing a signed upgrade between two releases on the same installer identity.

The Windows desktop verification workflow runs app checks, tests the packaged app, and verifies a separate unsigned build. To verify a production-configured local package, run `npm run make` with `E2E_BUILD` unset, then run `./scripts/verify-windows-package.ps1` from PowerShell. The verifier checks the Squirrel manifest checksum and package length, the included MIT notice, the packaged executable's Electron fuses, and prints the Setup executable's SHA-256. Signing, installation and upgrade checks, and publication remain separate release steps.

- [GitHub repository licensing](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)
- [Electron Forge Windows signing](https://www.electronforge.io/guides/code-signing/code-signing-windows)
- [Squirrel.Windows artifacts](https://www.electronforge.io/config/makers/squirrel.windows)
- [Electron update feeds](https://www.electronjs.org/docs/latest/tutorial/updates)
