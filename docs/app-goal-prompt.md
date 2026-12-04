# TrackBuddy desktop goal prompt

> Make TrackBuddy ready for a free Windows desktop beta by completing one release-critical app module at a time. Read `AGENTS.md`, `CONTRIBUTING.md`, and `docs/release-tracker.md` before choosing the next module. Use `docs/feature-tracker.md` and `docs/billing-and-windows-launch.md` to check product decisions and release constraints.
>
> Start by recording the module, its user-visible acceptance checks, and any dependency. Trace the normal app entry point through renderer, preload, IPC, and storage as applicable. Implement the smallest complete change. Audit the diff for data loss, ledger accuracy, privacy, accessibility, and recovery risks relevant to the module. Fix confirmed in-scope issues and add focused regression coverage when existing tests leave a gap. Use fictional records and isolated data directories.
>
> Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Package and run Windows end-to-end tests when the module affects desktop flows. Run the Worker tests for cloud changes. Record commands and outcomes in the release tracker or review summary. Mark an item complete when its acceptance checks pass and label external validation separately.
>
> Keep the marketing site paused, v1 migration deferred, and customer cloud and billing disabled. Preserve existing records and the installer identity. If you hit a blocker or need a product decision, ask me one specific question with the evidence, options, and what each would change. Continue with independent in-scope work while waiting. Keep changes reviewable without merging or publishing a public installer.
>
> Finish with what was implemented, what the audit found, what passed, and the remaining release blockers. Treat a packaged development test, a signed public release, and a deployed cloud validation as separate milestones.
