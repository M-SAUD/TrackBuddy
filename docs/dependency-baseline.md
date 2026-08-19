# Dependency baseline

Audit date: 2026-08-15

The original manifest and lockfile were treated as untrusted scaffold inputs. Exact versions are pinned in `package.json`; installation must complete without `--force` or legacy peer resolution.

| Area | Frozen baseline | Compatibility decision |
|---|---|---|
| Desktop runtime | Electron 43.4.0 | npm `latest` and current stable major on the audit date; Node 24 runtime family |
| Tooling | Forge 7.11.2, Vite 7.3.6, TypeScript 5.9.3 | Stable lines with compatible engine constraints |
| UI | React/React DOM 19.2.8, Tailwind 4.3.3 | Matching React pair and Tailwind Vite integration |
| Persistence | Node 24 `node:sqlite`, Drizzle ORM 0.45.2 | `better-sqlite3` 13.0.3 has no Electron 42/ABI 146 prebuild; local compilation was blocked by unavailable elevated C++ build tools, so the compatible embedded SQLite driver is used |
| Validation/state | Zod 4.4.3, React Hook Form 7.85.0, Zustand 5.0.15 | Peer ranges admit React 19 |
| Reports | Recharts 3.10.1, ExcelJS 4.4.0, pdf-lib 1.17.1 | Stable non-prerelease releases |
| Authentication | SimpleWebAuthn server 13.3.2 | Main-process verification; renderer uses Chromium WebAuthn directly |
| Tests | Vitest 4.1.10, Playwright 1.62.1 | Host Node 24 satisfies declared engines |

Sources checked: [Electron's release schedule](https://releases.electronjs.org/schedule), [Electron v43.4.0 release](https://github.com/electron/electron/releases/tag/v43.4.0), npm registry dist-tags/engines/peer metadata, [Forge 7.11.2](https://www.npmjs.com/package/@electron-forge/cli/v/7.11.2), [React 19.2.8](https://www.npmjs.com/package/react/v/19.2.8), and [Vite releases](https://www.npmjs.com/package/vite?activeTab=versions). Re-run before release and accept upgrades only after packaged validation.

The same-day registry check reports Electron `latest=43.4.0`, `43-x-y=43.4.0`, and `42-x-y=42.9.1`. Therefore the earlier assumption that 43.4.x did not yet exist was rejected. Vite 8.2.1 is newer than the selected Vite 7.3.6, but Vite 7 is intentionally retained as the validated stable line for Forge 7.11.2 rather than expanding the release matrix at kickoff.

The planned `better-sqlite3` runtime was rejected at its native compatibility gate: its official release URL for the selected Electron ABI returns 404 and this Windows host could not provide an elevated C++ toolchain for a source rebuild. Electron 43 embeds Node 24, whose synchronous `node:sqlite` API supports the same main-process-only architecture without an external native package. Drizzle table definitions remain the schema source of truth.

`npm audit --omit=dev` reports zero production vulnerabilities after overriding ExcelJS's transitive `uuid` to 11.1.1. The complete development tree still reports advisories in Forge/rebuild packaging dependencies and Drizzle Kit. npm offers only incompatible downgrades or prerelease changes, so these build-time-only findings are recorded rather than hidden with forced resolution; packaging inputs must remain trusted and the audit must be repeated when upstream stable fixes ship.

Packaged Playwright tests use an explicit `E2E_BUILD=1` build that temporarily enables Electron inspector arguments. Release packages omit that variable and fuse inspector arguments off.
