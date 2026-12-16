# Tillgrove 1.0.3 · Private Windows beta

For invited testers using Windows x64. Use a disposable Windows account or a test PC with no existing ledger. **Use fictional records only.** This free offline build is unsigned. Windows may warn or block installation. Leave protection enabled and report any block to the person who invited you.

## Install and verify

1. Obtain `Tillgrove-Beta-Setup.exe` and its SHA-256 checksum from the organizer. In PowerShell, from the download folder, run `Get-FileHash -Algorithm SHA256 -LiteralPath .\Tillgrove-Beta-Setup.exe`. Compare all 64 characters with the organizer's checksum. Stop if they differ.
2. Run the installer if permitted. Open Tillgrove, create a test PIN and choose **Explore sample data**. The PIN locks the app. Local files and local backups are unencrypted.
3. Try **Customize dashboard**. Hide a card, change the order and save. Switch workspaces and reopen the app to check that your layout persists.
4. Record a fictional expense and check the balance. Try **Last 6 months**, then export a report. Check Pip’s bow tie in Settings.
5. In Settings, create a backup in a separate folder. Verify that glasses unlock. Add a fictional account, then restore the backup. Restore replaces **all** workspaces, attachments and the PIN with the backup contents. Sign back in with the backed-up PIN and check that the new account is gone.
6. Try another theme, switch Pip off and use the keyboard to navigate. Report any text you cannot read or control you cannot reach.

Fresh packaged installs use `%APPDATA%\Tillgrove`. Existing installs retain the original folder. If multiple ledgers are detected, leave every folder intact and contact the organizer. Local storage preferences such as Pip rewards and dashboard layout stay on this device and are outside the backup.

## Send feedback privately

Share the Windows version, display scaling, step, expected result and observed result with the organizer. Include screenshots only with fictional data. Never send PINs, backups, credentials, personal records or real attachments. Mention whether installation, relaunch, backup and restore succeeded.

## Organizer checklist

Invite 5–10 testers after verifying a clean install on an isolated Windows machine. Record each test outcome and resolve data-loss, installation and financial correctness issues before expanding access. Test upgrades separately on fictional prior installations, including shortcuts, Windows Hello where supported, WAL recovery and rollback. Keep sharing private. Public release and cloud features have separate review requirements.
