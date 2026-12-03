# Contributing

Issues and pull requests are welcome. Describe the problem and reproduction steps before proposing a large change. Never include financial records, PINs, credentials, or private attachments in issues or fixtures.

Use Node 22.12 or later, run `npm ci`, then `npm start`. Before opening a pull request run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. For desktop flow changes, package the app and run the end-to-end tests. Explain behavior changes, tests, migration concerns, and known limitations in the pull request.

Financial calculations and data migrations need focused tests. Never delete or reset a user's data as an upgrade shortcut. Contributions are submitted under the repository's MIT license.
