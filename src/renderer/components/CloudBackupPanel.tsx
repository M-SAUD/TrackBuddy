import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { CloudBackup, CloudStatus, CloudVault, Result } from "../../shared/types";
import { Button, Card, Field, Input, Select } from "./ui";

type PreparedBackup = { recoveryKey: string; bytes: number };

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}

export function CloudBackupPanel() {
  const [status, setStatus] = useState<CloudStatus>();
  const [vaults, setVaults] = useState<CloudVault[]>([]);
  const [vaultId, setVaultId] = useState("");
  const [backups, setBackups] = useState<CloudBackup[]>([]);
  const [pending, setPending] = useState<PreparedBackup>();
  const [backupId, setBackupId] = useState("");
  const [credentialKind, setCredentialKind] = useState<"password" | "recovery">("password");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadBackups = useCallback(async (id: string) => {
    setBackupId("");
    setBackups([]);
    if (id) setBackups(unwrap(await window.ledgerApi.cloud.backups(id)));
  }, []);

  const applyStatus = useCallback(async (next: CloudStatus, preferredVaultId = "") => {
    setStatus(next);
    if (!next.connected || !next.account?.cloudBackupAvailable) {
      setVaults([]);
      setVaultId("");
      setBackups([]);
      return;
    }
    const available = unwrap(await window.ledgerApi.cloud.vaults());
    setVaults(available);
    const id = available.find(item => item.id === preferredVaultId)?.id ?? available[0]?.id ?? "";
    setVaultId(id);
    await loadBackups(id);
  }, [loadBackups]);

  function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    void task().catch(reason => {
      setError(reason instanceof Error ? reason.message : "Cloud backup could not complete.");
    }).finally(() => setBusy(false));
  }

  useEffect(() => {
    let active = true;
    void window.ledgerApi.cloud.status().then(result => {
      if (!active) return;
      return applyStatus(unwrap(result));
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : "Could not load cloud backup status.");
    });
    return () => { active = false; };
  }, [applyStatus]);

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password") ?? "");
    form.reset();
    run(async () => setPending(unwrap(await window.ledgerApi.cloud.prepare(password))));
  }

  function restore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const value = String(new FormData(form).get("credential") ?? "");
    form.reset();
    run(async () => {
      const restored = unwrap(await window.ledgerApi.cloud.restore(vaultId, backupId, { kind: credentialKind, value }));
      if (restored) setMessage("Backup restored.");
    });
  }

  const hasAccess = status?.connected && status.account?.cloudBackupAvailable;
  const selectedVault = vaults.find(vault => vault.id === vaultId);
  const canUpload = selectedVault?.role === "owner" || selectedVault?.role === "editor";

  return (
    <Card>
      <section className="cloud-plans" aria-labelledby="cloud-backup-heading">
        <h2 id="cloud-backup-heading">Cloud backup</h2>
        <dl>
          <div>
            <dt>Individual <span>$9 USD per month</span></dt>
            <dd>Encrypted personal backup and restore.</dd>
          </div>
          <div>
            <dt>Business <span>$15 USD per user per month</span></dt>
            <dd>Encrypted backup and restore with a shared vault, invitations, and team roles.</dd>
          </div>
        </dl>
        {!status && !error && <p role="status">Checking cloud availability...</p>}
        {status && !status.configured && <p className="muted">Cloud plans are upcoming. Public sign-up is closed. You can use the desktop app and local backup without an online account.</p>}
        {status?.configured && (
          <div className="cloud-control">
            {status.connected ? (
              <>
                <p className="muted">{hasAccess ? `Cloud access: ${status.account?.plan === "business" ? "Business" : "Individual"}.` : "An active plan is required to use cloud backup."}</p>
                <Button variant="secondary" disabled={busy} onClick={() => run(async () => {
                  unwrap(await window.ledgerApi.cloud.signOut());
                  setPending(undefined);
                  await applyStatus(unwrap(await window.ledgerApi.cloud.status()));
                })}>Sign out of cloud</Button>
                <Button variant="danger" disabled={busy} onClick={() => run(async () => {
                  if (!unwrap(await window.ledgerApi.cloud.deleteAccount())) return;
                  setPending(undefined);
                  await applyStatus(unwrap(await window.ledgerApi.cloud.status()));
                  setMessage("Cloud account deleted.");
                })}>Delete cloud account</Button>
              </>
            ) : (
              <Button disabled={busy} onClick={() => run(async () => {
                await applyStatus(unwrap(await window.ledgerApi.cloud.signIn()));
                setMessage("Finish signing in in your browser, then refresh the status.");
              })}>Sign in to cloud</Button>
            )}
            <Button variant="secondary" disabled={busy} onClick={() => run(async () => applyStatus(unwrap(await window.ledgerApi.cloud.status()), vaultId))}>Refresh cloud status</Button>
          </div>
        )}
        {hasAccess && vaults.length > 0 && (
          <div className="cloud-control">
            <Field label="Backup vault">
              <Select disabled={busy || Boolean(pending)} value={vaultId} onChange={event => {
                const id = event.target.value;
                setVaultId(id);
                run(() => loadBackups(id));
              }}>
                {vaults.map(vault => <option key={vault.id} value={vault.id}>{vault.kind === "team" || vault.kind === "business" ? "Team vault" : "Personal vault"} ({vault.role})</option>)}
              </Select>
            </Field>
            {selectedVault?.kind === "team" && <p>Team backup controls are awaiting key-sharing support.</p>}
            {canUpload && selectedVault?.kind !== "team" && (pending ? (
              <div className="cloud-control">
                <p>Save this recovery key before uploading. You can use it to restore the backup if you forget its password.</p>
                <output className="cloud-recovery" aria-label="Recovery key">{pending.recoveryKey}</output>
                <Button disabled={busy} onClick={() => run(async () => {
                  unwrap(await window.ledgerApi.cloud.upload(vaultId));
                  setPending(undefined);
                  await loadBackups(vaultId);
                  setMessage("Encrypted backup uploaded.");
                })}>Upload encrypted backup</Button>
              </div>
            ) : (
              <form className="cloud-control" onSubmit={prepare}>
                <Field label="Backup password">
                  <Input name="password" type="password" autoComplete="new-password" minLength={12} required disabled={busy} />
                </Field>
                <Button disabled={busy}>Prepare encrypted backup</Button>
              </form>
            ))}
            {selectedVault?.kind !== "team" && backups.length > 0 && (
              <form className="cloud-control" onSubmit={restore}>
                <Field label="Backup to restore">
                  <Select required value={backupId} onChange={event => setBackupId(event.target.value)} disabled={busy}>
                    <option value="">Choose a backup</option>
                    {backups.map(backup => <option key={backup.id} value={backup.id}>{new Date(backup.createdAt).toLocaleString()} ({Math.ceil(backup.bytes / 1024)} KB)</option>)}
                  </Select>
                </Field>
                <Field label="Unlock backup with">
                  <Select value={credentialKind} onChange={event => setCredentialKind(event.target.value === "recovery" ? "recovery" : "password")} disabled={busy}>
                    <option value="password">Backup password</option>
                    <option value="recovery">Recovery key</option>
                  </Select>
                </Field>
                <Field label={credentialKind === "recovery" ? "Recovery key" : "Restore password"}>
                  <Input name="credential" type="password" autoComplete="off" required disabled={busy} />
                </Field>
                <Button variant="secondary" disabled={busy || !backupId}>Restore cloud backup</Button>
              </form>
            )}
          </div>
        )}
        {busy && <p role="status">Working on cloud backup...</p>}
        {message && <p role="status">{message}</p>}
        {error && <p role="alert" className="cloud-error">{error}</p>}
      </section>
    </Card>
  );
}
