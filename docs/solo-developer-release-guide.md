# Solo developer guide to releasing Tillgrove

Research checked 15 December 2026. Provider prices, eligibility and store rules can change; confirm them before buying or submitting. This is a release guide, not evidence that Tillgrove has been published.

## The practical choice

For an initial free Windows release, investigate **Microsoft Store with MSIX** first. Microsoft says Store account registration and Store signing of MSIX are free. This still requires a new package, testing, account verification and certification. In parallel, investigate free signing for eligible open-source projects if you want a direct download. Keep the existing Squirrel installer and its identity until a tested upgrade plan is approved.

Mac distribution is possible, but adds a paid Apple membership, access to a Mac, Mac-specific packaging and testing. Start it after deciding that macOS support justifies the ongoing work.

These are recommendations, not authorization to create accounts, buy certificates, publish releases, change the installer identity, or deploy services.

## What other independent developers do

- **Store plus direct download:** The self-described solo developer of [Edge-Drop](https://www.reddit.com/r/foss/comments/1xkd82m/edgedrop_040_a_foss_clipboard_shelf_for_windows/) reported an unsigned GitHub installer and a Microsoft Store version. The developer reported that SmartScreen could warn on the former, while the Store version avoided that warning. This is a first-person report, not an independent audit or a promise about Tillgrove.
- **Electron through a store:** [KatanOS](https://github.com/Katania91/KatanOS) describes an Electron/React/TypeScript desktop application and links to Microsoft Store installation. Its repository demonstrates the distribution route; it does not establish its team size or signing configuration.
- **Open-source signing:** [SignPath Foundation's project list](https://signpath.org/projects.html) includes desktop projects such as Sigma File Manager. The [foundation](https://signpath.org/) offers free code signing to qualifying open-source projects, subject to [eligibility and approval](https://signpath.org/terms). Its list is evidence of the program, not evidence that Tillgrove qualifies or that each project has one developer.
- **A technical example:** This [Electron store example](https://github.com/steve981cr/electron-app-store-example) describes Windows and Mac store builds. Treat community code as a starting point, not current policy or a tested Tillgrove configuration.

The repeatable pattern is to choose a channel, identify who is responsible for the release, build for that channel, verify clean installation and upgrades, then provide updates and support. A one-person team can do this; it does not remove identity checks or product responsibilities.

## Publisher and signing, explained

The **publisher** is the person or legal entity responsible for distributing the software. A solo developer can be the publisher. A certificate binds a signing identity to a cryptographic signature; the operating system can check the publisher identity and whether the signed file was modified. It is not proof that the software is safe or that financial calculations are correct. Signing does not guarantee immediate SmartScreen reputation. See [Microsoft's signing comparison](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options) and [Electron's signing guide](https://www.electronjs.org/docs/latest/tutorial/code-signing).

Keep private keys and access to signing services secure. A self-signed certificate is useful for controlled testing, but customers will not automatically trust it. A checksum helps verify a download against a trusted published value; it does not establish publisher identity by itself.

| Route | Cost stated by provider | What signing covers | Limits for Tillgrove |
| --- | --- | --- | --- |
| Microsoft Store, MSIX | Store account registration and Store signing: free | Microsoft signs the submitted MSIX for Store distribution after certification | New packaging and tests required; does not sign the separate GitHub Squirrel installer. |
| Microsoft Store, EXE/MSI | Registration free; publisher certificate costs vary | Publisher signs installer and required executable files | Existing EXE route requires a certificate chaining to a trusted root; Store updates differ from MSIX. |
| SignPath Foundation | Free if accepted | Approved open-source builds through its signing process | Eligibility, repository and project requirements apply; approval is not guaranteed. |
| Commercial Windows certificate | Microsoft lists typical OV certificates at approximately USD 150–300/year | Direct Windows binaries signed under an eligible identity | Actual individual/business eligibility, hardware, renewal and taxes depend on provider. Reputation may take time. |
| Microsoft Artifact Signing | Microsoft lists approximately USD 9.99/month | Eligible direct-distribution Windows signing | Microsoft's published public-trust eligibility restricts organizations to the US, Canada, EU and UK, and individuals to the US and Canada; do not assume a Sri Lankan applicant qualifies. Paid Azure subscription required. |
| Apple Developer Program | USD 99/year, regional price may vary | Access to Apple distribution certificates and program services | Mac App Store and direct distribution use different signing workflows. Mac hardware/build capacity and possible sales commissions are additional considerations. |

Sources: [Microsoft distribution paths](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/choose-distribution-path), [account onboarding](https://learn.microsoft.com/en-us/windows/apps/publish/partner-center/partner-center-developer-account?pivots=store-installer-msix), [signing options](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options), [Artifact Signing FAQ](https://learn.microsoft.com/en-us/azure/artifact-signing/faq), [Apple membership](https://developer.apple.com/help/account/membership/program-enrollment), and [SignPath terms](https://signpath.org/terms). These are provider statements, not quotes obtained for this project.

**Account type matters:** Microsoft's [developer agreement](https://learn.microsoft.com/en-us/legal/windows/agreements/app-developer-agreement) says distribution related to a business, trade or profession requires a Company account. Being a solo developer does not automatically make an Individual account appropriate. Confirm eligibility, legal identity, country availability and required verification with Partner Center before registering. A consumer market listing for Sri Lanka does not by itself establish developer enrollment or payout eligibility.

## Tillgrove's current starting point

The [release tracker](release-tracker.md) records a Windows x64 Squirrel installer, automated checks, and packaged tests, including an earlier local backup/restore test. A hosted Windows CI run is linked there. These results are evidence for those specific runs, not proof that every later build, Windows version, upgrade or store package has passed.

- A signed public installer, a supported upgrade test, and signed update delivery remain open.
- Fresh Windows installs use the Tillgrove folder. Existing data stays in place by owner decision on 16 December 2026.
- Local data and local backup archives are unencrypted; the PIN is an app lock. Do not describe them as encrypted.
- Cloud encryption and recovery code exists, but second-device recovery, interruption cleanup, deployment and independent security review are open. Paid cloud and live shared workspaces remain disabled for customer use.
- Financial calculations, accessibility, broader Windows recovery and usability need the reviews listed in the tracker. The separate marketing site and deployment are paused.

Check the tracker and current branch again before release; this guide does not supersede new evidence.

## Route A: Microsoft Store MSIX, step by step

1. **Choose the legal publisher.** Confirm whether the planned commercial activity requires a Company account, confirm Sri Lankan onboarding eligibility and verification documents, then register only after the owner chooses to do so. Registration currently has no fee according to [Microsoft](https://learn.microsoft.com/en-us/windows/apps/publish/partner-center/partner-center-developer-account?pivots=store-installer-msix).
2. **Reserve the app name** in Partner Center and record its package identity, publisher identity and versioning requirements. A display name, package identity, publisher and filesystem directory are distinct things.
3. **Prepare a separate MSIX build.** Follow Microsoft's [distribution guidance](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/choose-distribution-path) and [Electron's Windows Store guide](https://www.electronjs.org/docs/latest/tutorial/windows-store-guide). Tillgrove currently has a Squirrel maker; do not assume `npm run make` creates MSIX. Choose and configure a supported packaging workflow; determine sandbox/virtualization, protocol, attachment and SQLite behavior experimentally.
4. **Prove data continuity.** On isolated Windows test accounts with fictional data, compare fresh MSIX install, relaunch, backup/restore and uninstall; test upgrade from Squirrel and MSIX updates. Verify the actual data location, PIN, database including WAL, attachments, shortcuts and protocol registration. Do not assume Store and Squirrel installs share a data directory or automatically upgrade each other. Design a reversible import or migration if they do not.
5. **Prepare the listing.** Supply accurate screenshots, supported Windows versions, description, support details, privacy information and age rating as required by Partner Center. Describe free local use accurately; do not promise production cloud backup. Supply reviewer instructions and a fictional test account only if needed.
6. **Submit and review.** Follow current Partner Center instructions for package upload, identity and certification. Track the exact package and version submitted. Resolve certification feedback and retest; approval is not guaranteed.
7. **Test the Store-delivered result.** After owner authorization, verify a clean install and update from the actual Store channel on a separate Windows account or machine. Record package version, test date and outcome. Maintain support and recovery instructions.

Store MSIX signing is free according to Microsoft; do not infer that an unsigned arbitrary EXE submitted through the Store is eligible. A Store package alone also does not validate a direct-download installer. See [Microsoft's comparison](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/choose-distribution-path).

## Route B: direct Windows download

1. Decide whether the existing Squirrel route is needed and select an eligible signing approach. Investigate SignPath's terms and apply if appropriate, or obtain current commercial quotes. Keep certificate enrollment and signing choice with the owner.
2. Use the repository's Windows checks from [CONTRIBUTING](../CONTRIBUTING.md): typecheck, lint, unit tests, build, packaged Playwright tests and installer verification. Use isolated directories and fictional records.
3. Configure signing using the selected provider's current instructions and Electron Forge's [signing guidance](https://www.electronjs.org/docs/latest/tutorial/code-signing). Protect credentials and do not commit secrets. Verify signatures on the installer and relevant binaries, including the displayed signer and certificate chain.
4. Test a clean install and a realistic upgrade from the previously shipped build. Verify backup, restore, app lock, database and attachments; test recovery if installation or migration is interrupted. Preserve rollback artifacts. Verify updating between actual signed releases before advertising updates.
5. Produce release notes, a checksum and exact installer version. Have the owner authorize a public release. Publish only the verified artifacts and communicate support and recovery procedures. A signature can still produce reputation warnings, particularly initially.

For illustration, PowerShell can inspect a file and calculate its hash after replacing the path with the actual built artifact:

```powershell
Get-AuthenticodeSignature -LiteralPath 'C:\path\to\Tillgrove-Beta-Setup.exe' | Format-List
Get-FileHash -Algorithm SHA256 -LiteralPath 'C:\path\to\Tillgrove-Beta-Setup.exe'
```

These commands inspect files; they do not sign them or establish that the app works.

## Route C: macOS and the Mac App Store

1. Decide whether to support macOS and secure access to a Mac suitable for building and testing. Check third-party dependencies, database behavior, attachment permissions, architecture, keyboard shortcuts and update expectations on supported macOS versions.
2. Enroll in the [Apple Developer Program](https://developer.apple.com/help/account/membership/program-enrollment) if the owner approves the annual fee. Individual and organization enrollment have different identity and seller-name requirements. A free Apple account supports limited local development but not normal App Store distribution.
3. For the **Mac App Store**, follow [Electron's MAS guide](https://www.electronjs.org/docs/latest/tutorial/mac-app-store-submission-guide): use the MAS Electron build, App Sandbox, appropriate entitlements, provisioning and Apple Distribution signing. Verify file access and backup/restore within the sandbox. Prepare App Store Connect metadata, privacy disclosures, screenshots and reviewer access.
4. For **direct Mac downloads**, use the separate Developer ID signing and notarization workflow described by [Electron](https://www.electronjs.org/docs/latest/tutorial/code-signing) and [Apple](https://developer.apple.com/macos/distribution). A Mac App Store package and a direct-download build are not interchangeable.
5. Verify clean install, upgrades, data location, recovery, uninstall behavior and both supported CPU architectures as applicable. Obtain owner authorization before submitting or releasing.

Apple reviews apps and updates. Paid digital functionality can trigger in-app purchase rules and commissions, with region- and business-model-specific exceptions. Review the current [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) and [business model guidance](https://developer.apple.com/app-store/business-models/) before designing the purchase flow; an external payment gateway alone does not prove Store compliance.

## A manageable release checklist

1. Finish the intended release scope and record known limitations.
2. Pass current repository checks and independently review financial behavior; use fictional fixtures and isolated data.
3. Demonstrate clean install, upgrade, backup, restore and interruption recovery for the exact distribution channel.
4. Verify publisher identity, signature, release artifacts and a tested way to update and reach support.
5. Prepare accurate privacy, data storage and recovery information; keep cloud and billing disabled until their separate gates pass.
6. Have the owner approve the specific public release. Publish the tested version, watch feedback, and record regressions and recovery steps.

For current status and blockers see [release tracker](release-tracker.md), [feature tracker](feature-tracker.md), [cloud privacy and costs](cloud-privacy-and-costs.md), and [desktop launch playbook](desktop-launch-playbook.md). Report security issues through [SECURITY.md](../SECURITY.md), not public issues containing financial records or credentials.
