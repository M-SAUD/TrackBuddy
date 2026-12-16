import { DashboardLayout } from './components/DashboardLayout';
import { award, PipPanel, usePip } from './components/Progress';
import { Line, LineChart } from 'recharts';
import { PanelLeft } from 'lucide-react';
import { StreakProgress } from './components/StreakProgress';
import { formatMoney, useWorkspaceLocale } from "./components/ui";
import { Buddy } from "./components/Buddy";
import { workspaceInputSchema } from "../shared/schemas";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  BookOpen,
  CalendarClock,
  Calculator,
  CircleDollarSign,
  FileBarChart,
  Fingerprint,
  Gauge,
  Info,
  Landmark,
  Lock,
  Menu,
  Minus,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  Tags,
  UsersRound,
  WalletCards,
  X,
  Maximize2,
  Paperclip,
  Pencil,
  SlidersHorizontal,
  icons,
} from "lucide-react";
import tillgroveMark from "../assets/tillgrove-mark.svg?url";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Dialog from "@radix-ui/react-dialog";
import Decimal from "decimal.js";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import type {
  AccountDetail,
  AccountType,
  AppTheme,
  DashboardData,
  Category,
  CategoryKind,
  FinancialAccount,
  JournalEntry,
  ReportResult,
  ReportType,
  TransactionInput,
  Workspace,
} from "../shared/types";
import {
  authenticateWithPlatformAuthenticator,
  platformAuthenticatorAvailable,
  registerWithPlatformAuthenticator,
} from "./lib/webauthn";
import { useLedgerStore } from "./store";
import { CloudBackupPanel } from "./components/CloudBackupPanel";
import {
  ActionItem,
  ActionMenu,
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  Modal,
  Money,
  Select,
} from "./components/ui";

type Page =
  | "dashboard"
  | "transactions"
  | "accounts"
  | "categories"
  | "documents"
  | "contacts"
  | "recurring"
  | "budgets"
  | "reports"
  | "audit"
  | "settings";
const today = () => new Date().toISOString().slice(0, 10),
  monthStart = () => `${today().slice(0, 7)}-01`,
  value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const dateOffset=(days:number)=>{const value=new Date();value.setDate(value.getDate()+days);return value.toISOString().slice(0,10)};
const transactionPeriod=(preset:string)=>{const end=today();if(preset==='last-week')return{from:dateOffset(-13),to:dateOffset(-7)};if(preset==='last-month'){const value=new Date();value.setMonth(value.getMonth()-1);const from=new Date(value.getFullYear(),value.getMonth(),1).toISOString().slice(0,10),to=new Date(value.getFullYear(),value.getMonth()+1,0).toISOString().slice(0,10);return{from,to}};if(preset==='this-year')return{from:`${end.slice(0,4)}-01-01`,to:end};return{from:monthStart(),to:end}};
const dashboardPeriod=(preset:string)=>{const end=today();if(preset==='last-month'){const value=new Date();value.setMonth(value.getMonth()-1);return{from:new Date(value.getFullYear(),value.getMonth(),1).toISOString().slice(0,10),to:new Date(value.getFullYear(),value.getMonth()+1,0).toISOString().slice(0,10)}}if(preset==='this-year')return{from:`${end.slice(0,4)}-01-01`,to:end};if(preset==='last-six-months'){const value=new Date();value.setMonth(value.getMonth()-5);return{from:new Date(value.getFullYear(),value.getMonth(),1).toISOString().slice(0,10),to:end}}return{from:monthStart(),to:end}};
const resolveAmount = (expression: string) => {
  const source = expression.replace(/\s+/g, "");
  if (!source || !/^[0-9+*/.\-()]+$/.test(source)) return "";
  let index = 0;
  const readExpression = (): number | undefined => {
    let result = readTerm();
    while (result !== undefined && (source[index] === "+" || source[index] === "-")) {
      const operator = source[index++], right = readTerm();
      if (right === undefined) return undefined;
      result = operator === "+" ? result + right : result - right;
    }
    return result;
  };
  const readTerm = (): number | undefined => {
    let result = readFactor();
    while (result !== undefined && (source[index] === "*" || source[index] === "/")) {
      const operator = source[index++], right = readFactor();
      if (right === undefined || (operator === "/" && right === 0)) return undefined;
      result = operator === "*" ? result * right : result / right;
    }
    return result;
  };
  const readFactor = (): number | undefined => {
    const sign = source[index] === "-" ? (index++, -1) : 1;
    if (source[index] === "(") {
      index++;
      const result = readExpression();
      if (source[index++] !== ")") return undefined;
      return result === undefined ? undefined : sign * result;
    }
    const match = source.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (!match) return undefined;
    index += match[0].length;
    return sign * Number(match[0]);
  };
  const result = readExpression();
  return result !== undefined && index === source.length && Number.isFinite(result) && result >= 0
    ? String(Number(result.toFixed(8)))
    : "";
};
export { resolveAmount };

function unwrap<T>(
  result: { ok: true; data: T } | { ok: false; error: { message: string } },
) {
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}
function useAction() {
  const refresh = useLedgerStore((s) => s.refresh),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const run = async (action: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError("");
    try {
      await action();
      await refresh();
      after?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Operation failed");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, clear: () => setError("") };
}

export function App() {
  const [auth, setAuth] = useState<{
      pinConfigured: boolean;
      locked: boolean;
      helloEnrolled: boolean;
    }>(),
    [error, setError] = useState("");
  const load = async () => {
    const result = await window.ledgerApi.auth.status();
    if (result.ok) setAuth(result.data);
    else setError(result.error.message);
  };
  useEffect(() => {
    void load();
  }, []);
  if (!auth) return <Splash text={error || "Opening your secure ledger…"} />;
  if (!auth.pinConfigured) return <PinSetup onDone={load} />;
  if (auth.locked)
    return <Unlock helloEnrolled={auth.helloEnrolled} onDone={load} />;
  return <LedgerApplication onLocked={load} />;
}
function TitleBar() {
  return (
    <div className="titlebar">
      <div className="titlebar-drag">
        <img className="titlebar-mark" src={tillgroveMark} alt="" width={18} height={18} /> Tillgrove
      </div>
      <div className="window-controls">
        <button
          aria-label="Minimize"
          onClick={() => void window.ledgerApi.system.minimize()}
        >
          <Minus />
        </button>
        <button
          aria-label="Maximize or restore"
          onClick={() => void window.ledgerApi.system.toggleMaximize()}
        >
          <Maximize2 />
        </button>
        <button
          aria-label="Close"
          className="close"
          onClick={() => void window.ledgerApi.system.close()}
        >
          <X />
        </button>
      </div>
    </div>
  );
}
function Splash({ text }: { text: string }) {
  return (
    <>
      <TitleBar />
      <main className="auth-page">
        <img src={tillgroveMark} width={72} height={72} alt="" className="splash-mark" />
        <h1>Tillgrove</h1>
        <p>{text}</p>
      </main>
    </>
  );
}
function PinSetup({ onDone }: { onDone(): Promise<void> }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget),
      pin = value(form, "pin");
    if (pin !== value(form, "confirm")) return setError("The PINs don’t match. Enter the same PIN in both fields.");
    setBusy(true);
    const result = await window.ledgerApi.auth.setupPin(pin);
    setBusy(false);
    if (!result.ok) setError(result.error.message);
    else await onDone();
  };
  return (
    <>
      <TitleBar />
      <main className="auth-page">
        <Card className="auth-card">
          <header className="pin-heading">
            <h1><Lock aria-hidden="true" />Create your PIN</h1>
            <p>Use this PIN to unlock Tillgrove on this device.</p>
          </header>
          <form onSubmit={submit} className="form-stack" onInput={() => setError("")}>
            <Field label="PIN (4–12 digits)">
              <Input
                name="pin"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                pattern="[0-9]{4,12}"
                title="Use 4 to 12 digits"
                required
                autoFocus
              />
            </Field>
            <Field label="Confirm PIN">
              <Input
                name="confirm"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "pin-error" : undefined}
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                required
              />
            </Field>
            {error && <div id="pin-error" role="alert" className="form-error">{error}</div>}
            <Button disabled={busy}>{busy ? "Creating PIN…" : "Create PIN"}</Button>
          </form>
          <div className="pin-note">
            <Info aria-hidden="true" size={17} />
            <p>The PIN locks the app. Your ledger and attachments stay unencrypted on this device.</p>
          </div>
        </Card>
      </main>
    </>
  );
}
function Unlock({
  helloEnrolled,
  onDone,
}: {
  helloEnrolled: boolean;
  onDone(): Promise<void>;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const pin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    const result = await window.ledgerApi.auth.unlockPin(
      value(new FormData(event.currentTarget), "pin"),
    );
    setBusy(false);
    if (!result.ok) setError(result.error.message);
    else await onDone();
  };
  const hello = async () => {
    setBusy(true);
    try {
      const options = unwrap(
          await window.ledgerApi.auth.authenticationOptions(),
        ),
        response = await authenticateWithPlatformAuthenticator(options);
      unwrap(await window.ledgerApi.auth.verifyAuthentication(response));
      await onDone();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Windows Hello failed",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <TitleBar />
      <main className="auth-page">
        <Card className="auth-card">
          <header className="pin-heading">
            <h1><Lock aria-hidden="true" />Unlock Tillgrove</h1>
            <p>{helloEnrolled ? "Use Windows Hello or enter your PIN." : "Enter your PIN to open the app."}</p>
          </header>
          {helloEnrolled && (
            <Button className="hello-button" onClick={() => void hello()}>
              <Fingerprint /> Use Windows Hello
            </Button>
          )}
          {helloEnrolled && <div className="divider">or</div>}
          <form onSubmit={pin} className="form-stack" onInput={() => setError("")}>
            <Field label="PIN">
              <Input name="pin" type="password" inputMode="numeric" autoComplete="current-password" required autoFocus />
            </Field>
            {error && <div role="alert" className="form-error">{error}</div>}
            <Button disabled={busy}>{busy ? "Checking…" : "Unlock"}</Button>
          </form>
        </Card>
      </main>
    </>
  );
}

function LedgerApplication({ onLocked }: { onLocked(): Promise<void> }) {
  const {
      workspaces,
      workspaceId,
      accounts,
      categories,
      setWorkspace,
      loadWorkspaces,
      error,
      clearError,
    } = useLedgerStore(),
    [page, setPage] = useState<Page>("dashboard"),
    [collapsed,setCollapsed] = useState(false),
    [menuOpen, setMenuOpen] = useState(false),
    [moreOpen, setMoreOpen] = useState(true),
    [accountOpen, setAccountOpen] = useState(false),
    [workspaceOpen, setWorkspaceOpen] = useState(false),
    [quickType, setQuickType] = useState<"income" | "expense" | "transfer">(),
    [detailId, setDetailId] = useState<string>(),
    [setupVersion, setSetupVersion] = useState(0),
    [celebration, setCelebration] = useState("");
  useEffect(() => {
    const handle = (event: Event) => setCelebration((event as CustomEvent<string>).detail);
    window.addEventListener("trackbuddy-celebration", handle);
    return () => window.removeEventListener("trackbuddy-celebration", handle);
  }, []);
  useEffect(() => { const update = () => setSetupVersion((version) => version + 1); window.addEventListener("trackbuddy-setup", update); return () => window.removeEventListener("trackbuddy-setup", update); }, []);
  useEffect(() => {
    void loadWorkspaces();
    let active = true;
    void window.ledgerApi.preferences.theme().then((result) => {
      if (active && result.ok) document.documentElement.dataset.theme = result.data;
    });
    return () => { active = false; };
  }, [loadWorkspaces]);
  const pip = usePip(workspaces.find(w=>w.id===workspaceId)?.id ?? workspaces[0]?.id ?? '');
  useEffect(()=>{ setCelebration(''); },[workspaceId,pip.hidden]);
  useEffect(()=>{
    if (!celebration) return;
    const timer = window.setTimeout(()=>setCelebration(''), 9000);
    return ()=>window.clearTimeout(timer);
  },[celebration]);
  if (!workspaces.length)
    return (
      <>
        <TitleBar />
        <Onboarding onCreated={loadWorkspaces} />
      </>
    );
  const workspace =
    workspaces.find((item) => item.id === workspaceId) ?? workspaces[0]!;
  const nav: Array<[Page, string, ReactNode]> = [
    ["dashboard", "Overview", <Gauge />],
    ["transactions", "Transactions", <ArrowLeftRight />],
    ["accounts", "Accounts", <WalletCards />],
    ["categories", "Categories", <Tags />],
    ["documents", "Invoices & bills", <ReceiptText />],
    ["contacts", "Contacts & taxes", <UsersRound />],
    ["recurring", "Recurring", <CalendarClock />],
    ["budgets", "Budgets", <CircleDollarSign />],
    ["reports", "Reports", <FileBarChart />],
    ["audit", "Audit history", <BookOpen />],
  ];
  void setupVersion;
  const setup = readSetup(workspace.id);
  const priority = new Set(["dashboard", "transactions", "accounts", ...setup.goals]);
  const primaryNav = nav.filter(([id]) => priority.has(id));
  const secondaryNav = nav.filter(([id]) => !priority.has(id));
  const renderNavItem = ([id, label, icon]: [Page, string, ReactNode]) => (
    <button key={id} type="button" className={page === id ? "active" : undefined}
      aria-current={page === id ? "page" : undefined} onClick={() => go(id)}>
      {icon}{label}
    </button>
  );
  const go = (next: Page) => {
    setPage(next);
    if (secondaryNav.some(([id]) => id === next)) setMoreOpen(true);
    setDetailId(undefined);
    setMenuOpen(false);
  };
  return (
    <div className="desktop">
      <TitleBar />
      <div className={collapsed ? "app-shell folded" : "app-shell"}>
        <aside className={menuOpen ? "sidebar open" : "sidebar"}>
          <div className="sidebar-brand">
            <img className="sidebar-mark" src={tillgroveMark} alt="" width={34} height={34} />
            <div>
              <strong>Tillgrove</strong>
              <span>{setup.purpose === "business" ? "Business finances" : "Personal finances"}</span>
            </div>
          </div>
          <nav aria-label="Workspace tools">
            <span className="nav-section">Workspace</span>
            {primaryNav.map(renderNavItem)}
            {secondaryNav.length > 0 && (
              <details className="sidebar-more" open={moreOpen} onToggle={event => setMoreOpen(event.currentTarget.open)}>
                <summary>More</summary>
                <div>{(['Finance','Insights'] as const).map(group=>{
                  const links = secondaryNav.filter(([id])=>['reports','audit'].includes(id)===(group==='Insights'));
                  return links.length ? <div key={group} className="nav-group"><span className="nav-section">{group}</span>{links.map(renderNavItem)}</div> : null;
                })}</div>
              </details>
            )}
          </nav>
          <button className="sidebar-settings" aria-current={page === "settings" ? "page" : undefined} onClick={() => go("settings")}>
            <Settings /> Settings
          </button>
        </aside>
        <main className="workspace">
          <header className="topbar">
            <Button
              variant="ghost"
              className="menu-button"
              aria-label="Workspace menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <Menu />
            </Button>
            <Button variant="ghost" className="fold-button" aria-label={collapsed?"Show sidebar":"Hide sidebar"} aria-expanded={!collapsed} onClick={()=>setCollapsed(!collapsed)}><PanelLeft/></Button>
            <div className="workspace-select">
              <div className="avatar">
                <Landmark />
              </div>
              <div>
                <span>Active workspace</span>
                <Select
                  aria-label="Active workspace"
                  value={workspace.id}
                  onChange={(event) => setWorkspace(event.target.value)}
                >
                  {workspaces.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                variant="secondary"
                className="new-workspace"
                onClick={() => setWorkspaceOpen(true)}
              >
                <Plus /> New workspace
              </Button>
            </div>
            <div className="top-actions">
              <span className="sync-state">
                <i /> Saved locally
              </span>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <Button className="quick-add-button"><Plus /> Quick Add</Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content className="action-menu quick-add-menu" align="end" sideOffset={6}>
                    {(!accounts.some((account) => !account.isArchived) || !categories.some((category) => !category.isArchived && category.kind === "income") || !categories.some((category) => !category.isArchived && category.kind === "expense")) && <DropdownMenu.Label className="quick-add-help">Create an active account and matching category to enable every option.</DropdownMenu.Label>}
                    {(["income", "expense", "transfer"] as const).map((type) => {
                      const disabled = !accounts.some((account) => !account.isArchived) || (type !== "transfer" && !categories.some((category) => !category.isArchived && category.kind === type));
                      const Icon = { income: ArrowDownLeft, expense: ArrowUpRight, transfer: ArrowLeftRight }[type];
                      return <DropdownMenu.Item key={type} className="action-item" disabled={disabled} onSelect={() => setQuickType(type)}>
                        <Icon size={17} aria-hidden="true" /> Add {type}
                      </DropdownMenu.Item>;
                    })}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
              <Button
                variant="ghost"
                onClick={async () => {
                  await window.ledgerApi.auth.lock();
                  await onLocked();
                }}
              >
                <Lock /> Lock
              </Button>
            </div>
          </header>
          {error && (
            <div className="global-error">
              {error}
              <button onClick={clearError}>×</button>
            </div>
          )}
          <div className="page-content">
            {detailId ? (
              <AccountDetails
                accountId={detailId}
                onBack={() => setDetailId(undefined)}
                workspace={workspace}
              />
            ) : (
              <PageContent
                page={page}
                workspace={workspace}
                onAccountOpen={() => setAccountOpen(true)}
                onTransactionOpen={(type) => setQuickType(type)}
                onCategoriesOpen={() => go("categories")}
                onDetail={setDetailId}
              />
            )}
          </div>
        </main>
      </div>
      {!pip.hidden && celebration && <div className="celebration" role="status">
        <Buddy expression="cheerful" accessory={pip.equipped} />
        <span><strong>Nice work!</strong> {celebration}</span>
        <Button variant="ghost" aria-label="Dismiss celebration" onClick={() => setCelebration("")}><X /></Button>
        <span className="celebration-confetti" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
      </div>}
      <AccountModal
        open={accountOpen}
        onOpenChange={setAccountOpen}
        workspace={workspace}
      />
      <WorkspaceModal open={workspaceOpen} onOpenChange={setWorkspaceOpen} />
      <TransactionModal open={Boolean(quickType)} onOpenChange={(open) => !open && setQuickType(undefined)} workspace={workspace} accounts={accounts} categories={categories} defaultType={quickType} onSaved={() => setQuickType(undefined)} />
    </div>
  );
}
function WorkspaceModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange(value: boolean): void;
}) {
  const action = useAction(),loadWorkspaces=useLedgerStore((state)=>state.loadWorkspaces),setWorkspace=useLedgerStore((state)=>state.setWorkspace);
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="New workspace"
      description="Create a separate set of accounts and transactions."
    >
      <form
        className="form-grid"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void action.run(
            async () => {
              const created=unwrap(
                await window.ledgerApi.workspaces.create(validateWorkspace({
                  name: value(form, "name"),
                  locale: value(form, "locale"),
                  currency: value(form, "currency"),
                  timezone: value(form, "timezone"),
                  fiscalYearStartMonth: Number(value(form, "fiscal")),
                })),
              );
              saveSetup(created.id,{purpose:value(form,"purpose")==="personal"?"personal":"business",goals:["transactions"]});
              await loadWorkspaces();
              setWorkspace(created.id);
            },
            () => onOpenChange(false),
          );
        }}
      >
        <Field label="Workspace name">
          <Input
            name="name"
            required
            autoFocus
            placeholder="Personal, household, or business"
          />
        </Field>
        <Field label="Workspace purpose"><Select name="purpose" defaultValue="business"><option value="business">Business</option><option value="personal">Personal</option></Select></Field>
        <Field label="Default currency">
          <CurrencySelect name="currency" />
        </Field>
        <Field label="Locale"><Input name="locale" defaultValue={navigator.language || "en-US"} required /></Field>
        <Field label="Timezone"><Input name="timezone" defaultValue={Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"} required /></Field>
        <Field label="Fiscal year starts"><Select name="fiscal" defaultValue="1">{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{new Intl.DateTimeFormat("en",{month:"long",timeZone:"UTC"}).format(new Date(Date.UTC(2024,i,1)))}</option>)}</Select></Field>
        {action.error && <div className="form-error full" role="alert">{action.error}</div>}
        <div className="modal-actions full">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button>Create workspace</Button>
        </div>
      </form>
    </Modal>
  );
}
function PageContent({
  page,
  workspace,
  onAccountOpen,
  onTransactionOpen,
  onCategoriesOpen,
  onDetail,
}: {
  page: Page;
  workspace: Workspace;
  onAccountOpen(): void;
  onTransactionOpen(type: "income" | "expense"): void;
  onCategoriesOpen(): void;
  onDetail(id: string): void;
}) {
  if (page === "dashboard") return <Dashboard key={workspace.id} workspace={workspace} onAccountOpen={onAccountOpen} onTransactionOpen={onTransactionOpen} onCategoriesOpen={onCategoriesOpen} />;
  if (page === "transactions") return <Transactions workspace={workspace} />;
  if (page === "accounts")
    return (
      <Accounts
        workspace={workspace}
        onAdd={onAccountOpen}
        onDetail={onDetail}
      />
    );
  if (page === "categories") return <Categories workspace={workspace} />;
  if (page === "documents") return <Documents workspace={workspace} />;
  if (page === "contacts") return <Contacts workspace={workspace} />;
  if (page === "recurring") return <Recurring workspace={workspace} />;
  if (page === "budgets") return <Budgets workspace={workspace} />;
  if (page === "reports") return <Reports workspace={workspace} />;
  if (page === "audit") return <Audit />;
  return <SettingsPage workspace={workspace} />;
}
type SetupPreferences = { purpose: "personal" | "business"; goals: string[] };
const goalChoices = [
  ["transactions", "Track income and expenses"], ["budgets", "Plan budgets"],
  ["reports", "Understand reports"], ["documents", "Manage invoices and bills"],
  ["recurring", "Track recurring payments"],
] as const;
const preferencesKey = (id: string) => `trackbuddy:setup:${id}`;
function readSetup(id: string): SetupPreferences {
  try { const saved = JSON.parse(localStorage.getItem(preferencesKey(id)) || "null") as SetupPreferences | null; if (saved && Array.isArray(saved.goals) && (saved.purpose === "personal" || saved.purpose === "business")) return saved; } catch { /* use defaults */ }
  return { purpose: "personal", goals: [] };
}
function saveSetup(id: string, setup: SetupPreferences) { localStorage.setItem(preferencesKey(id), JSON.stringify(setup)); window.dispatchEvent(new Event("trackbuddy-setup")); }
function validateWorkspace(input: Parameters<typeof workspaceInputSchema.parse>[0]) {
  const result = workspaceInputSchema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues.map((issue) => issue.message).join(" "));
  return result.data;
}
function Onboarding({ onCreated }: { onCreated(): Promise<void> }) {
  const [step, setStep] = useState(0), [purpose, setPurpose] = useState<SetupPreferences["purpose"]>("business"), [goals, setGoals] = useState<string[]>(["transactions"]), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [name, setName] = useState(""), [currency, setCurrency] = useState("LKR"), [locale, setLocale] = useState(navigator.language || "en-US"), [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"), [fiscal, setFiscal] = useState(1);
  const finish = async (demo = false) => { setBusy(true); setError(""); try {
    const workspace = demo ? unwrap(await window.ledgerApi.workspaces.createDemo()) : unwrap(await window.ledgerApi.workspaces.create(validateWorkspace({ name: name.trim(), locale, currency, timezone, fiscalYearStartMonth: fiscal })));
    saveSetup(workspace.id, { purpose, goals }); await onCreated(); useLedgerStore.getState().setWorkspace(workspace.id);
  } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create workspace"); } finally { setBusy(false); } };
  return <main className="auth-page onboarding"><Dialog.Root open><Dialog.Portal><Dialog.Overlay className="modal-overlay"/><Dialog.Content className="modal setup-modal" onEscapeKeyDown={(event)=>event.preventDefault()} onInteractOutside={(event)=>event.preventDefault()}>
    <div className="setup-heading"><Buddy expression={step === 0 ? "welcome" : step === 1 ? "curious" : "cheerful"} /><div><Dialog.Title>{step === 0 ? "Make Tillgrove yours" : step === 1 ? "What would you like to do?" : "Create your first workspace"}</Dialog.Title><Dialog.Description>{step === 0 ? "Meet Pip, your wallet guide. Your finances stay on this device." : step === 1 ? "Choose your priorities. You can change these later." : "Keep a set of accounts and transactions together."}</Dialog.Description></div></div>
    <p className="setup-progress">Step {step + 1} of 3</p>
    {step === 0 && <fieldset className="setup-options"><legend>How will you use Tillgrove?</legend>{([['personal','Personal finances'],['business','Business finances']] as const).map(([id,label])=><label className="setup-choice" key={id}><input type="radio" name="workspace-purpose" checked={purpose===id} onChange={()=>setPurpose(id)}/><span><strong>{label}</strong><small>{id==='personal'?'Keep everyday spending and income in view.':'Follow income, expenses, invoices, and bills.'}</small></span></label>)}</fieldset>}
    {step === 1 && <fieldset className="setup-options"><legend>Main uses</legend>{goalChoices.map(([id,label])=><label className="setup-choice" key={id}><input type="checkbox" checked={goals.includes(id)} onChange={(event)=>setGoals(event.target.checked?[...goals,id]:goals.filter((item)=>item!==id))}/><span>{label}</span></label>)}</fieldset>}
    {step === 2 && <div className="form-grid"><Field label="Workspace name"><Input value={name} onChange={(event)=>setName(event.target.value)} placeholder={purpose==='personal'?'My finances':'My business'} autoFocus/></Field><Field label="Currency"><Select value={currency} onChange={(event)=>setCurrency(event.target.value)}>{['LKR','USD','EUR','GBP','INR','AUD','CAD','JPY'].map((item)=><option key={item}>{item}</option>)}</Select></Field><Field label="Locale"><Input value={locale} onChange={(event)=>setLocale(event.target.value)}/></Field><Field label="Timezone"><Input value={timezone} onChange={(event)=>setTimezone(event.target.value)}/></Field><Field label="Fiscal year starts"><Select value={fiscal} onChange={(event)=>setFiscal(Number(event.target.value))}>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2024,i,1)))}</option>)}</Select></Field></div>}
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="setup-actions">{step > 0 ? <Button variant="secondary" onClick={()=>setStep(step-1)}>Back</Button> : <Button variant="secondary" disabled={busy} onClick={()=>void finish(true)}>Explore sample data</Button>}{step < 2 ? <Button onClick={()=>setStep(step+1)}>Continue</Button> : <Button disabled={busy || !name.trim() || !locale.trim() || !timezone.trim()} onClick={()=>void finish()}>{busy?'Creating...':'Create workspace'}</Button>}</div>
    {step === 0 && <p className="setup-note">The sample is separate from your real finances.</p>}
  </Dialog.Content></Dialog.Portal></Dialog.Root></main>;
}
function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  compact=false,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  compact?: boolean;
}) {
  // Page subtitles are intentionally suppressed to keep every workspace view compact.
  void description;
  return (
    <div className={`page-header ${compact?'compact-page-header':''}`}>
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
      </div>
      <div className="header-actions">{actions}</div>
    </div>
  );
}
function Dashboard({ workspace, onAccountOpen, onTransactionOpen, onCategoriesOpen }: { workspace: Workspace; onAccountOpen(): void; onTransactionOpen(type: "income" | "expense"): void; onCategoriesOpen(): void }) {
  const { refresh, loading, transactions, accounts, categories: workspaceCategories } = useLedgerStore(),
    [dashboard, setDashboard] = useState<DashboardData>(),
    [period, setPeriod] = useState("this-month"),
    [range, setRange] = useState(() => dashboardPeriod("this-month")),
    [customFrom, setCustomFrom] = useState(range.from),
    [customTo, setCustomTo] = useState(range.to),
    [rangeError, setRangeError] = useState(""),
    [dashboardLoading, setDashboardLoading] = useState(false),
    [customOpen, setCustomOpen] = useState(false),
    chartGroups = useMemo(() => {
      const grouped = new Map<string, Array<{name: string; amount: number; exactAmount: string}>>();
      for (const kind of ["income", "expenses"] as const) {
        for (const section of dashboard?.[kind] ?? []) {
          const rows = grouped.get(section.currency) ?? [];
          rows.push({ name: kind === "income" ? "Income" : "Expenses", amount: Number(section.total), exactAmount: section.total });
          grouped.set(section.currency, rows);
        }
      }
      return [...grouped];
    }, [dashboard]);
  const hasAccount = accounts.some((account) => account.workspaceId === workspace.id && !account.isArchived);
  const hasEntry = transactions.some((entry) => entry.workspaceId === workspace.id && !entry.deletedAt && (entry.type === "income" || entry.type === "expense" || entry.type === "transfer"));
  const firstCategory = workspaceCategories.find((category) => category.workspaceId === workspace.id && !category.isArchived && (category.kind === "expense" || category.kind === "income"));
  useEffect(() => {
    let active = true;
    setDashboard(undefined);
    setDashboardLoading(true);
    void window.ledgerApi.reports.dashboard(workspace.id, range.from, range.to).then((result) => {
      if (!active) return;
      setDashboardLoading(false);
      if (result.ok) { setDashboard(result.data); setRangeError(""); }
      else setRangeError(result.error.message);
    });
    return () => { active = false; };
  }, [workspace.id, range.from, range.to, transactions]);
  const selectPeriod = (next: string) => {
    const nextRange = dashboardPeriod(next);
    setPeriod(next); setRange(nextRange); setCustomFrom(nextRange.from); setCustomTo(nextRange.to); setCustomOpen(false); setRangeError("");
  };
  const applyCustomRange = () => {
    if (!customFrom || !customTo || customFrom > customTo) { setRangeError("Choose a complete date range where From is not after To."); return; }
    setPeriod("custom"); setRange({ from: customFrom, to: customTo }); setCustomOpen(false); setRangeError("");
  };
  const pieDataFor = (section: NonNullable<typeof dashboard>["income"][number]) => {
    const rows = section.rows.map((row) => ({ ...row, currency: section.currency, amount: Number(row.amount) })).sort((a, b) => b.amount - a.amount);
    const topRows = rows.slice(0, 5), otherAmount = rows.slice(5).reduce((sum, row) => sum + row.amount, 0);
    return otherAmount ? [...topRows, { id: "other", name: "Other", amount: otherAmount, currency: section.currency }] : topRows;
  };
  const pip = usePip(workspace.id);
  useEffect(()=>{
    if (hasAccount && !pip.unlocked.includes("Visor")) award(workspace.id,"setup");
  },[hasAccount,workspace.id,pip.unlocked]);
  const pie = (kind:"income"|"expenses")=>{
          const sections = dashboard?.[kind] ?? [], title = kind === "income" ? "Income by category" : "Spending by category";
          const colors = ["var(--category-first, #175cd3)", "#83bf9c", "#d99d77", "#80afe7", "#de8796", "#a4a5ad"];
          return <Card key={kind} className="pie-card"><div className="card-title"><h2>{title}</h2></div>
            {sections.length ? sections.map((section) => {
              const pieData = pieDataFor(section), total = pieData.reduce((sum, row) => sum + row.amount, 0);
              return <div className="currency-chart" key={section.currency}>
                <h3>{section.currency}</h3>
                <p className="sr-only">{title} in {section.currency}. {pieData.length} categories, totaling {total}.</p>
                <div className="pie-chart" aria-hidden="true"><ResponsiveContainer><PieChart>
                  <Pie isAnimationActive={false} data={pieData} dataKey="amount" nameKey="name" innerRadius="58%" outerRadius="80%" paddingAngle={2}>
                    {pieData.map((row, index) => <Cell key={row.id} fill={colors[index]} />)}
                  </Pie>
                  <Tooltip formatter={(amount, name) => [formatMoney(Number(amount), section.currency, workspace.locale), name]} />
                </PieChart></ResponsiveContainer></div>
                <div className="pie-breakdown">{pieData.map((row, index) => <div key={row.id}>
                  <i aria-hidden="true" style={{ backgroundColor: colors[index] }} />
                  <span>{row.name} <small>{Math.round((row.amount / (total || 1)) * 100)}%</small></span>
                  <Money value={String(row.amount)} currency={section.currency} />
                </div>)}</div>
              </div>;
            }) : <Empty title="No category activity" text={`Post ${kind === "income" ? "income" : "expense"} entries to see this breakdown.`} />}
          </Card>;
  };
  const count = (title:string,value:number,hint:string) => <Card className="metric"><span>{title}</span><strong>{value}</strong><small>{hint}</small></Card>;
  const active = dashboard && !dashboardLoading && (hasEntry || hasAccount || dashboard.outstanding.length>0);
  return <DashboardLayout business={readSetup(workspace.id).purpose==="business"} id={workspace.id} toolbar={<>
      {!loading && !hasEntry && <section className="getting-started" aria-labelledby="getting-started-title">
        <Buddy accessory={pip.equipped} expression={hasAccount ? "cheerful" : "welcome"} />
        <div><h2 id="getting-started-title">{hasAccount ? "Record your first transaction" : "Start with an account"}</h2>
          <p>{hasAccount ? "Add income or an expense to see your activity and balance here." : "Add a bank or cash account so you can record income and expenses."}</p></div>
        {!hasAccount ? <Button onClick={onAccountOpen}>Add an account</Button> : firstCategory ? <Button onClick={() => onTransactionOpen(firstCategory.kind)}>Record a transaction</Button> : <Button onClick={onCategoriesOpen}>Create a category</Button>}
        <ol className="setup-checklist" aria-label="Getting started progress">
          <li><Check aria-hidden="true" /> Workspace ready</li>
          <li aria-current={!hasAccount ? "step" : undefined}>{hasAccount ? <Check aria-hidden="true" /> : <WalletCards aria-hidden="true" />} {hasAccount ? "Account ready" : "Add your first account"}</li>
          <li aria-current={hasAccount ? "step" : undefined}><ReceiptText aria-hidden="true" /> Record your first transaction</li>
        </ol>
      </section>}
      {(hasEntry || hasAccount) && <div className="dashboard-toolbar">
        <div className="dashboard-periods" role="group" aria-label="Dashboard date range">
          {[["this-month", "This month"], ["last-month", "Last month"], ["this-year", "This year"], ["last-six-months", "Last 6 months"]].map(([key, label]) => <Button key={key} type="button" variant={period === key ? "primary" : "secondary"} aria-pressed={period === key} onClick={() => selectPeriod(key!)}>{label}</Button>)}
          <Button type="button" variant={customOpen ? "primary" : "secondary"} aria-expanded={customOpen} aria-pressed={period === "custom"} onClick={() => setCustomOpen((open) => !open)}>Custom range</Button>
          {customOpen && <><Input aria-label="Dashboard start date" type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} /><Input aria-label="Dashboard end date" type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} /><Button type="button" variant={period === "custom" ? "primary" : "secondary"} onClick={applyCustomRange}>Apply</Button></>}
        </div>
        <Button variant="secondary" onClick={() => void refresh()}>
          <RefreshCw className={loading ? "spin" : ""} /> Refresh
        </Button>
      </div>}
      {rangeError && <div className="form-error dashboard-range-error" role="alert">{rangeError}</div>}
      {dashboardLoading && <div className="dashboard-loading" role="status">Updating dashboard…</div>}
    </>} widgets={{
      flow: active && <Metric label="Cash flow" sections={dashboard.cashFlow} emptyCurrency={workspace.currency}/>,
      invoices: active && count("Overdue invoices",dashboard.overdueInvoices,"Past due"),
      bills: active && count("Upcoming bills",dashboard.upcomingBills,"Due today or later"),
      balance: active && <Metric label="Included balance" sections={dashboard.balances}/>,
      income: active && <Metric label="Income" sections={dashboard.income} emptyCurrency={workspace.currency}/>,
      expenses: active && <Metric label="Expenses" sections={dashboard.expenses} emptyCurrency={workspace.currency}/>,
      budgets: active && count("Budget alerts",dashboard.budgetAlerts.length,"At least 80% used"),
      recurring: active && count("Recurring",dashboard.pendingRecurring,"Pending entries"),
      trend: active && hasEntry && <Card>
          <div className="card-title">
            <div>
              <h2>Income and spending</h2>
            </div>
          </div>
          {chartGroups.length ? chartGroups.map(([currency, chart]) => (
            <div key={currency} className="currency-chart">
              <h3>{currency}</h3>
              <div className="chart" aria-hidden="true"><ResponsiveContainer>
                {dashboard.trend.filter(p=>p.currency===currency).length > 1 ?
                <LineChart data={dashboard.trend.filter(p=>p.currency===currency).map(p=>({...p,income:Number(p.income),expenses:Number(p.expenses)}))}>
                  <CartesianGrid vertical={false} stroke="var(--line)"/><XAxis dataKey="month" minTickGap={18} tickFormatter={v=>String(v).length===10?String(v).slice(5):String(v)} tick={{fill:"var(--muted)"}}/><YAxis width={75} tick={{fill:"var(--muted)"}}/>
                  <Tooltip formatter={value=>formatMoney(Number(value),currency,workspace.locale)}/>
                  <Line dataKey="income" name="Income" type="monotone" stroke="var(--chart-blue)" strokeWidth={3} dot={false} isAnimationActive={false}/>
                  <Line dataKey="expenses" name="Expenses" stroke="var(--muted)" strokeDasharray="5 4" strokeWidth={2} dot={false} isAnimationActive={false}/>
                </LineChart> : <BarChart data={chart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="amount" isAnimationActive={false} radius={[6,6,0,0]} maxBarSize={72}>{chart.map(row=><Cell key={row.name} fill={row.name==="Income"?"var(--chart-blue)":"#d39875"}/>)}</Bar>
                </BarChart>}
              </ResponsiveContainer></div>
              <dl className="chart-values" aria-label={`Income and spending in ${currency}`}>
                {chart.map((row) => <div key={row.name}><dt>{row.name}</dt><dd><Money value={row.exactAmount} currency={currency} /></dd></div>)}
              </dl>
              <div className="sr-only">{dashboard.trend.filter(p=>p.currency===currency).map(p=><p key={p.month}>{p.month} · Income {p.income} · Expenses {p.expenses} {currency}</p>)}</div>
            </div>
          )) : (
            <Empty
              title="No activity yet"
              text="Add a transaction to populate this chart."
            />
          )}
        </Card>,
      recent: active && hasEntry &&         <Card>
          <div className="card-title">
            <div>
              <h2>Recent entries</h2>
            </div>
          </div>
          {dashboard?.recent.length ? (
            <div className="compact-list">
              {dashboard.recent.map((entry) => (
                <div key={entry.id}>
                  <span>
                    <strong>{entry.description}</strong>
                    <small>
                      {entry.date} · {entry.type}
                    </small>
                  </span>
                  <Money value={entry.amount} currency={entry.currency} />
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title="Your ledger is ready"
              text="Record income, an expense, or a transfer."
            />
          )}
        </Card>,
      expensesPie: active && hasEntry && pie("expenses"),
      incomePie: active && hasEntry && pie("income"),
      due: active && <Card><div className="card-title"><h2>Outstanding documents</h2></div>
        {dashboard.outstanding.length ? <div className="compact-list">{dashboard.outstanding.map(doc=><div key={doc.id}>
          <span><strong>{doc.contactName}</strong><small>{doc.kind} {doc.number} · {doc.status==="overdue"?"Overdue":"Due"} {doc.dueDate}</small></span>
          <Money value={doc.total} currency={doc.currency}/>
        </div>)}</div> : <Empty title="All caught up" text="No unpaid invoices or bills."/>}
      </Card>,
      progress: !pip.hidden && <><PipPanel id={workspace.id}/><StreakProgress workspace={workspace} revision={transactions}/></>
    }}/>;
}
function Metric({
  label,
  sections,
  emptyCurrency,
}: {
  label: string;
  emptyCurrency?: string;
  sections?: Array<{ currency: string; total: string }>;
}) {
  const locale = useWorkspaceLocale();
  return (
    <Card className="metric">
      <span>{label}</span>
      {sections?.length ? <div className="metric-values">{sections.map((section) => <strong key={section.currency}>{!formatMoney(section.total,section.currency,locale).includes(section.currency) && <span className="metric-currency">{section.currency}</span>} <Money value={section.total} currency={section.currency} /></strong>)}</div> : <strong>{emptyCurrency ? <Money value="0" currency={emptyCurrency} /> : "No accounts included"}</strong>}
      <small>{sections && sections.length > 1 ? "Currencies shown separately" : "Selected period"}</small>
    </Card>
  );
}

export { TransactionContext };

function Transactions({ workspace }: { workspace: Workspace }) {
  const { transactions, accounts, categories } = useLedgerStore(),
    [open, setOpen] = useState(false),
    [editing, setEditing] = useState<JournalEntry>(),
    [search, setSearch] = useState(""),
    [period,setPeriod]=useState('this-month'),
    [expanded, setExpanded] = useState<string>(),
    action = useAction(),
    range=transactionPeriod(period),
    visible = transactions.filter((entry) =>
      entry.date>=range.from&&entry.date<=range.to&&
      `${entry.description} ${entry.note ?? ""} ${entry.reference ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ),
    totals=visible.filter((entry)=>!entry.deletedAt && (entry.type==='income' || entry.type==='expense')).reduce<Record<string,{income:Decimal;expenses:Decimal}>>((result,entry)=>{const total=result[entry.currency]??{income:new Decimal(0),expenses:new Decimal(0)};if(entry.type==='income')total.income=total.income.plus(entry.amount);else total.expenses=total.expenses.plus(entry.amount);result[entry.currency]=total;return result},{}),
    summary=Object.entries(totals).length ? Object.entries(totals) : [[workspace.currency,{income:new Decimal(0),expenses:new Decimal(0)}]] as Array<[string,{income:Decimal;expenses:Decimal}]>,
    groups = Object.entries(
      visible.reduce<Record<string, JournalEntry[]>>((result, entry) => {
        (result[entry.date] ??= []).push(entry);
        return result;
      }, {}),
    );
  const TransactionContext = ({entry,accounts,categories}:{entry:JournalEntry;accounts:FinancialAccount[];categories:Category[]}) => {
    const category=categories.find((item)=>item.id===entry.categoryId);
    const from=accounts.find((item)=>item.id===entry.fromAccountId);
    const to=accounts.find((item)=>item.id===entry.toAccountId);
    const account=entry.type==='expense'?from:to;
    const accountChip=(item:FinancialAccount|undefined,label?:string)=><span className="record-account"><IconVisual name={item?.icon}/><b>{label?`${label} ${item?.name??'Account'}`:item?.name??'Account'}</b></span>;
    if(entry.type==='transfer') return <span className="transaction-context">{accountChip(from)}<span className="context-arrow" aria-hidden="true">-&gt;</span>{accountChip(to)}</span>;
    return <span className="transaction-context">{category&&<span className="record-category" style={{color:category.color??undefined}}><IconVisual name={category.icon}/><b>{category.name}</b></span>}{accountChip(account,entry.type==='expense'?'From':'To')}</span>;
  };
  return (
    <>
      <PageHeader
        eyebrow="MONEY MOVEMENT"
        title="Transactions"
        description="Income, expenses, and transfers grouped by posting date."
        compact
        actions={
          <Button
            onClick={() => {
              setEditing(undefined);
              setOpen(true);
            }}
          >
            <Plus /> New transaction
          </Button>
        }
      />
      <div aria-label="Transaction period summary">{summary.map(([currency,total]) => <section key={currency} aria-label={`${currency} summary`}>
        {summary.length > 1 && <h2 className="summary-currency">{currency}</h2>}
        <div className="transaction-summary"><div><span>Income</span><strong><Money value={total.income.toString()} currency={currency} tone="income"/></strong></div><div><span>Expenses</span><strong><Money value={total.expenses.toString()} currency={currency} tone="expense"/></strong></div><div className={total.income.minus(total.expenses).isNegative()?'negative-flow':''}><span>Net flow</span><strong><Money value={total.income.minus(total.expenses).toString()} currency={currency} tone="net"/></strong></div></div>
      </section>)}</div>
      <Card>
        <div className="table-tools">
          <div className="search">
            <Search />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search notes or references"
            />
          </div>
          <div className="period-filters" role="group" aria-label="Transaction date range">{[['this-month','This month'],['last-week','Last week'],['last-month','Last month'],['this-year','This year']].map(([key,label])=><Button key={key} type="button" variant={period===key?'primary':'secondary'} onClick={()=>setPeriod(key!)}>{label}</Button>)}</div>
          <span className="entries-status-help">
            <Badge tone="blue">{visible.length} entries</Badge>
            <span
              className="status-help"
              role="img"
              aria-label="About reconciliation status"
              title="Unreconciled means a posted transaction has not yet been matched to an account statement. Mark it reconciled after checking it against your statement."
            ><Info aria-hidden="true" /></span>
          </span>
        </div>
        {groups.length ? (
          <div className="date-groups">
            {groups.map(([date, entries]) => (
              <section key={date}>
                <h3>
                  {new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </h3>
                {entries.map((entry) => (
                  <div
                    className={`transaction-row ${entry.deletedAt ? "deleted" : ""}`}
                    key={entry.id}
                    onClick={() =>
                      setExpanded(expanded === entry.id ? undefined : entry.id)
                    }
                  >
                    <span>
                      <strong>{transactionTitle(entry, accounts, categories)}</strong>
                      <small>
                        {entry.type} ·{" "}
                        <TransactionContext entry={entry} accounts={accounts} categories={categories}/>{entry.reference || entry.note ? ` · ${entry.reference || entry.note}` : ""}
                      </small>
                    </span>
                    <Money value={entry.amount} currency={entry.currency} tone={entry.type==='income'?'income':entry.type==='expense'?'expense':'transfer'} />
                    <span title={entry.reconciled ? 'This posted transaction has been reconciled against an account statement.' : 'This posted transaction has not yet been reconciled against an account statement.'}><Badge
                      tone={
                        entry.deletedAt
                          ? "red"
                          : entry.reconciled
                            ? "green"
                            : "neutral"
                      }
                    >
                      {entry.deletedAt
                        ? "Deleted"
                        : entry.reconciled
                          ? "Reconciled"
                          : "Unreconciled"}
                    </Badge></span>
                    <ActionMenu label={`Actions for ${entry.description}`}>
                      {entry.deletedAt ? (
                        <ActionItem
                          onSelect={() =>
                            void action.run(async () => {
                              unwrap(
                                await window.ledgerApi.transactions.restore(
                                  entry.id,
                                ),
                              );
                            })
                          }
                        >
                          Restore
                        </ActionItem>
                      ) : (
                        <>
                          <ActionItem
                            onSelect={() => {
                              setEditing(entry);
                              setOpen(true);
                            }}
                          >
                            Edit
                          </ActionItem>
                          <ActionItem
                            onSelect={() =>
                              void action.run(async () => {
                                unwrap(
                                  await window.ledgerApi.attachments.add(
                                    workspace.id,
                                    entry.id,
                                  ),
                                );
                              })
                            }
                          >
                            Attach receipt
                          </ActionItem>
                          <ActionItem
                            onSelect={() =>
                              void action.run(async () => {
                                unwrap(
                                  await window.ledgerApi.transactions.reconcile(
                                    entry.id,
                                    !entry.reconciled,
                                  ),
                                );
                              })
                            }
                          >
                            {entry.reconciled
                              ? "Mark unreconciled"
                              : "Mark reconciled"}
                          </ActionItem>
                          <ActionItem
                            danger
                            onSelect={() => {
                              if (
                                confirm(
                                  "Delete this transaction? It can be restored from the transaction list.",
                                )
                              )
                                void action.run(async () => {
                                  unwrap(
                                    await window.ledgerApi.transactions.remove(
                                      entry.id,
                                      "Deleted from transaction list",
                                    ),
                                  );
                                });
                            }}
                          >
                            Delete
                          </ActionItem>
                        </>
                      )}
                    </ActionMenu>
                    {expanded === entry.id && (
                      <div className="transaction-detail">
                        <span>
                          <b>Type</b>
                          {entry.type}
                        </span>
                        <span>
                          <b>Date</b>
                          {entry.date}
                        </span>
                        <span>
                          <b>Note</b>
                          {entry.note || "No note"}
                        </span>
                        <span>
                          <b>Status</b>
                          {entry.reconciled ? "Reconciled" : "Unreconciled"}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </section>
            ))}
          </div>
        ) : (
          <Empty
            title="No matching transactions"
            text="Create a transaction or change your search."
          />
        )}
      </Card>
      <TransactionModal
        open={open}
        onOpenChange={setOpen}
        workspace={workspace}
        accounts={accounts}
        categories={categories}
        entry={editing}
      />
    </>
  );
}
function TransactionContext({entry,accounts,categories}:{entry:JournalEntry;accounts:FinancialAccount[];categories:Category[]}){const category=categories.find((item)=>item.id===entry.categoryId),from=accounts.find((item)=>item.id===entry.fromAccountId),to=accounts.find((item)=>item.id===entry.toAccountId);if(entry.type==='transfer')return <span className="transaction-context"><IconVisual name={from?.icon}/>{from?.name??'Account'} → <IconVisual name={to?.icon}/>{to?.name??'Account'}</span>;return <span className="transaction-context">{category&&<><i style={{color:category.color??undefined}}><IconVisual name={category.icon}/></i>{category.name} · </>}{entry.type==='expense'?'From':'To'} {entry.type==='expense'?from?.name:to?.name}</span>}
function transactionTitle(entry:JournalEntry,accounts:FinancialAccount[],categories:Category[]){const category=categories.find((item)=>item.id===entry.categoryId),from=accounts.find((item)=>item.id===entry.fromAccountId),to=accounts.find((item)=>item.id===entry.toAccountId);if(entry.type==='transfer')return `${from?.name??'Account'} → ${to?.name??'Account'}`;return entry.note?.trim()||category?.name||(entry.type==='income'?'Income':'Expense')}
function CalculatorPopover({amount,onApply}:{amount:string;onApply(value:string):void}){const[open,setOpen]=useState(false),[expression,setExpression]=useState(amount),[error,setError]=useState(''),result=resolveAmount(expression),append=(key:string)=>setExpression((current)=>key==='Backspace'?current.slice(0,-1):`${current}${key}`),apply=()=>{if(!result)return setError('Enter a valid calculation.');onApply(result);setError('');setOpen(false)};return <div className="calculator-popover-wrap"><Button type="button" variant="secondary" onClick={()=>{setExpression(amount);setError('');setOpen(true)}}>Calculator</Button>{open&&<div className="calculator-popover" role="dialog" aria-label="Amount calculator" onKeyDown={(event)=>{if(event.key==='Escape'){event.preventDefault();setOpen(false)}if(event.key==='Enter'){event.preventDefault();apply()}}}><span className="calculator-label">Expression</span><Input aria-label="Calculator expression" value={expression} onChange={(event)=>{if(/^[0-9+*/.\-()\s]*$/.test(event.target.value)){setExpression(event.target.value);setError('')}}} autoFocus/><span className="calculator-label">Result</span><strong className="calculator-result">{result||'—'}</strong><div className="calculator-keypad">{['7','8','9','4','5','6','1','2','3','.','0','Backspace','+','-','*','/','='].map((key)=><button type="button" key={key} className={key==='='?'equals':''} onClick={()=>key==='='?setExpression((current)=>resolveAmount(current)||current):append(key)}>{key==='Backspace'?'⌫':key==='*'?'×':key==='/'?'÷':key}</button>)}</div>{error&&<small className="calculator-error" role="alert">{error}</small>}<div className="calculator-actions"><Button type="button" variant="secondary" onClick={()=>setOpen(false)}>Cancel</Button><Button type="button" disabled={!result} onClick={apply}>Apply amount</Button></div></div>}</div>}
export { CalculatorPopover };

function CompactCalculatorPopover({amount,onApply}:{amount:string;onApply(value:string):void}) {
  const [open,setOpen]=useState(false),[expression,setExpression]=useState(amount),[error,setError]=useState("");
  const result=resolveAmount(expression);
  const close=()=>{setError("");setOpen(false)};
  const append=(key:string)=>setExpression((current)=>key==='Backspace'?current.slice(0,-1):`${current}${key}`);
  const apply=()=>{if(!result){setError("Enter a valid calculation such as 34 + 333.");return;}onApply(result);close();};
  return <div className="calculator-popover-wrap">
    <Button type="button" variant="secondary" className="calculator-trigger" aria-label="Open amount calculator" title="Calculator" aria-expanded={open} onClick={()=>{setExpression(amount);setError("");setOpen(true)}}><Calculator aria-hidden="true"/></Button>
    {open&&<div className="calculator-popover" role="dialog" aria-modal="true" aria-label="Amount calculator" onKeyDown={(event)=>{if(event.key==='Escape'){event.preventDefault();close();}if(event.key==='Enter'){event.preventDefault();apply();}}}>
      <span className="calculator-label">Expression</span>
      <Input aria-label="Calculator expression" aria-describedby={error?"calculator-error":undefined} value={expression} onChange={(event)=>{if(/^[0-9+*/.\-()\s]*$/.test(event.target.value)){setExpression(event.target.value);setError("");}}} autoFocus/>
      <span className="calculator-label">Result</span><strong className="calculator-result">{result||"—"}</strong>
      <div className="calculator-keypad">{['7','8','9','4','5','6','1','2','3','.','0','Backspace','+','-','*','/','='].map((key)=><button type="button" key={key} className={key==='='?'equals':''} onClick={()=>key==='='?setExpression((current)=>resolveAmount(current)||current):append(key)}>{key==='Backspace'?'Backspace':key==='*'?'×':key==='/'?'÷':key}</button>)}</div>
      {error&&<small id="calculator-error" className="calculator-error" role="alert">{error}</small>}
      <div className="calculator-actions"><Button type="button" variant="secondary" onClick={close}>Cancel</Button><Button type="button" disabled={!result} onClick={apply}>Apply amount</Button></div>
    </div>}
  </div>;
}

function TransactionModal({
  open,
  onOpenChange,
  workspace,
  accounts,
  categories,
  entry,
  defaultType,
  defaultAccountId,
  onSaved,
}: {
  open: boolean;
  onOpenChange(value: boolean): void;
  workspace: Workspace;
  accounts: FinancialAccount[];
  categories: Category[];
  entry?: JournalEntry;
  defaultType?: "income" | "expense" | "transfer";
  defaultAccountId?: string;
  onSaved?(): void | Promise<void>;
}) {
  const [type, setType] = useState<"income" | "expense" | "transfer">(
      "expense",
    ),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [amount, setAmount] = useState(""),
    [amountError,setAmountError] = useState(""),
    [attachReference, setAttachReference] = useState(false),
    [referenceFile,setReferenceFile] = useState<{path:string;name:string}>(),
    [attachmentError,setAttachmentError]=useState(''),
    [calculatorOpen, setCalculatorOpen] = useState(false),
    action = useAction();
  useEffect(() => {
    if (open) {
      setType(
        defaultType ?? (entry?.type === "income" ||
          entry?.type === "expense" ||
          entry?.type === "transfer"
          ? entry.type
          : "expense"),
      );
      const ids = entry?.lines.map((line) => line.accountId) ?? [];
      setFrom(accounts.find((a) => ids.includes(a.id))?.id ?? "");
      setTo(accounts.find((a) => ids.includes(a.id))?.id ?? "");
      if(!entry&&defaultAccountId)setFrom(defaultAccountId);
      setAmount(entry?.amount ?? "");
      setAmountError("");
      setAttachReference(false);
      setReferenceFile(undefined);setAttachmentError('');
    }
  }, [open, entry, accounts, defaultAccountId, defaultType]);
  const active = accounts.filter((a) => !a.isArchived),
    source = active.find((a) => a.id === from),
    destination = active.find((a) => a.id === to),
    cross =
      type === "transfer" &&
      source &&
      destination &&
      source.currency !== destination.currency;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget),
      input: TransactionInput = {
        workspaceId: workspace.id,
        date: value(form, "date"),
        type,
        amount,
        note: value(form, "note"),
      };
    if (type === "income") {
      input.toAccountId = value(form, "to");
      input.categoryId = value(form, "category");
    } else if (type === "expense") {
      input.fromAccountId = value(form, "from");
      input.categoryId = value(form, "category");
    } else {
      input.fromAccountId = value(form, "from");
      input.toAccountId = value(form, "to");
      if (cross) input.exchangeRate = value(form, "rate");
    }
    void action.run(
      async () => {
        const posted = unwrap(
          entry
            ? await window.ledgerApi.transactions.replace(entry.id, input)
            : await window.ledgerApi.transactions.create(input),
        );
        if(referenceFile) unwrap(await window.ledgerApi.attachments.addSelected(workspace.id,posted.id,referenceFile.path));
        else if (attachReference)
          unwrap(
            await window.ledgerApi.attachments.add(workspace.id, posted.id),
          );
        if (!entry) {
          window.dispatchEvent(new CustomEvent("trackbuddy-recorded", { detail: workspace.id }));
          try {
            const result = await window.ledgerApi.transactions.milestoneCount(workspace.id);
            if (result.ok && (result.data === 1 || result.data === 100)) {
              const key = `trackbuddy:milestone:${workspace.id}:${result.data}`;
              if (!localStorage.getItem(key)) {
                localStorage.setItem(key, "1");
                window.dispatchEvent(new CustomEvent("trackbuddy-celebration", {
                  detail: result.data === 1 ? "You recorded your first transaction." : "You recorded 100 transactions.",
                }));
              }
            }
          } catch { /* Optional feedback must not change the outcome of a posted transaction. */ }
        }
      },
      () => { onOpenChange(false); void onSaved?.(); },
    );
  };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={entry ? "Edit transaction" : "Record transaction"}
      description={
        entry
          ? "Editing posts an audited reversal and replacement."
          : "Currency is derived from the selected account."
      }
    >
      <form onSubmit={submit} className="form-grid">
        <div className="field full">
          <span>Type</span>
          <div className="type-tabs">
            {(["expense", "income", "transfer"] as const).map((item) => (
              <button
                type="button"
                key={item}
                className={type === item ? "active" : ""}
                onClick={() => setType(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <Field label="Date">
          <Input
            type="date"
            name="date"
            defaultValue={entry?.date ?? today()}
            required
          />
        </Field>
        <div className="amount-control"><Field label="Amount">
          <Input
            name="amount"
            value={amount}
            onChange={(event) => {
              const next = event.target.value;
              if (/^[0-9+*/.\-()]*$/.test(next)) { setAmount(next); setAmountError(""); }
            }}
            onBlur={() => { const resolved=resolveAmount(amount); if(amount&&!resolved)setAmountError("Enter a valid calculation, for example 34 + 333."); else { setAmount(resolved); setAmountError(""); } }}
            onKeyDown={(event)=>{if(event.key==='Enter'){event.preventDefault();setAmount((current)=>resolveAmount(current)||current)}}}
            inputMode="decimal"
            placeholder="0.00"
            required
          />
          {amountError&&<small className="calculator-error" role="alert">{amountError}</small>}
        </Field><CompactCalculatorPopover amount={amount} onApply={(resolved)=>{setAmount(resolved);setAmountError("");}}/></div>
        <div className="calculator full">
          <button type="button" className="calculator-toggle" onClick={()=>setCalculatorOpen(!calculatorOpen)}>Calculator {calculatorOpen?'Hide':'Show'}</button>
          {calculatorOpen&&<div className="calc-display">{amount || "0"}</div>}
          <div className="calc-grid">
            {["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0", "⌫"].map(
              (key) => (
                <button
                  type="button"
                  key={key}
                  onClick={() =>
                    setAmount((current) =>
                      key === "⌫" ? current.slice(0, -1) : `${current}${key}`,
                    )
                  }
                >
                  {key}
                </button>
              ),
            )}
          </div>
        </div>
        <div className="calculator-operators">{['+','-','*','/','='].map((key)=><button type="button" key={key} onClick={()=>setAmount((current)=>key==='='?(resolveAmount(current)||current):`${current}${key}`)}>{key==='*'?'×':key==='/'?'÷':key}</button>)}</div>
        {(type === "expense" || type === "transfer") && (
          <OptionField
            name="from"
            label="From account"
            items={active}
            value={from}
            onChange={setFrom}
          />
        )}{" "}
        {(type === "income" || type === "transfer") && (
          <OptionField
            name="to"
            label="To account"
            items={active}
            value={to}
            onChange={setTo}
          />
        )}{" "}
        {(type === "income" || type === "expense") && (
          <CategoryField
            name="category"
            categories={categories.filter(
              (c) => c.kind === type && !c.isArchived,
            )}
          />
        )}{" "}
        {cross && (
          <Field
            label={`Exchange rate (${source.currency} → ${destination.currency})`}
          >
            <Input name="rate" placeholder="1.00" required />
          </Field>
        )}
        <div className="attachment-field"><Paperclip/><span>{referenceFile?.name||'No reference file selected'}</span><Button type="button" variant="secondary" onClick={()=>void window.ledgerApi.attachments.select().then((result)=>{if(!result.ok)setAttachmentError(result.error.message);else if(result.data){setReferenceFile(result.data);setAttachmentError('')}}).catch(()=>setAttachmentError('Unable to choose a file. Please try again.'))}>Choose file</Button>{attachmentError&&<small className="attachment-error" role="alert">{attachmentError}</small>}</div>
        <Field label="Note">
          <Input name="note" defaultValue={entry?.note ?? ""} />
        </Field>
        {action.error && <div className="form-error full">{action.error}</div>}
        <div className="modal-actions full">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button disabled={action.busy}>
            {entry ? "Save correction" : "Post transaction"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
function OptionField({
  name,
  label,
  items,
  value: current,
  onChange,
}: {
  name: string;
  label: string;
  items: FinancialAccount[];
  value?: string;
  onChange?(value: string): void;
}) {
  return (
    <Field label={label}>
      <Select
        name={name}
        required
        value={current}
        onChange={(event) => onChange?.(event.target.value)}
      >
        <option value="">Select…</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name} · {item.currency}
          </option>
        ))}
      </Select>
    </Field>
  );
}
function CategoryField({
  name,
  categories,
}: {
  name: string;
  categories: Category[];
}) {
  const [selected,setSelected]=useState<Category>(),[open,setOpen]=useState(false),[search,setSearch]=useState(''),visible=categories.filter((item)=>item.name.toLowerCase().includes(search.toLowerCase()));return <Field label="Category"><input type="hidden" name={name} value={selected?.id??''}/><Button type="button" variant="secondary" className="category-select-button" onClick={()=>setOpen(true)}>{selected?<><i style={{color:selected.color??undefined}}><IconVisual name={selected.icon}/></i>{selected.name}</>:'Select category…'}</Button><Modal open={open} onOpenChange={setOpen} title="Select category" description="Choose a matching income or expense category."><Input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search categories" autoFocus/><div className="category-picker-list">{visible.map((item)=><button type="button" key={item.id} aria-pressed={selected?.id===item.id} className={selected?.id===item.id?'selected':''} onClick={()=>{setSelected(item);setOpen(false)}}><i style={{color:item.color??undefined}}><IconVisual name={item.icon}/></i><span>{item.name}</span></button>)}</div></Modal></Field>;
}
const iconCatalog=['tags','wallet','bank','receipt-text','badge-dollar-sign','car-front','utensils','house','heart-pulse','graduation-cap','plane','shirt','smartphone','wrench','gift','briefcase-business','trending-up','circle-ellipsis','credit-card','banknote','coins','piggy-bank','chart-pie','chart-no-axes-combined','calculator','circle-percent','hand-coins','badge-indian-rupee','receipt-cent','chart-no-axes-column-increasing','shopping-cart','shopping-bag','shopping-basket','coffee','pizza','sandwich','salad','apple','ice-cream-cone','beer','wine','fuel','bus','train-front','bike','motorcycle','ship','sailboat','tram-front','map-pin','route','navigation','building-2','store','warehouse','key','calendar','clock','alarm-clock','calendar-days','clipboard-list','notebook-pen','sticky-note','book-open','bookmark','film','music','camera','gamepad-2','tv','microphone','headphones','dog','cat','paw-print','flower','tree-pine','sun','cloud-rain','umbrella','snowflake','dumbbell','trophy','medal','ticket','popcorn','party-popper','stethoscope','pill-bottle','ambulance','activity','lock','shield-check','fingerprint','eye','user-round','users-round','settings','sliders-horizontal','palette'] as const;
const iconAliases:Record<string,string>={bank:'Landmark',wallet:'WalletCards','receipt-text':'ReceiptText','badge-dollar-sign':'BadgeDollarSign','car-front':'CarFront','heart-pulse':'HeartPulse','graduation-cap':'GraduationCap','briefcase-business':'BriefcaseBusiness','circle-ellipsis':'CircleEllipsis','chart-no-axes-combined':'ChartNoAxesCombined','chart-no-axes-column-increasing':'ChartNoAxesColumnIncreasing','circle-percent':'CirclePercent','hand-coins':'HandCoins','badge-indian-rupee':'BadgeIndianRupee','receipt-cent':'ReceiptCent','ice-cream-cone':'IceCreamCone','train-front':'TrainFront',motorcycle:'Motorbike',microphone:'Microchip',fingerprint:'FingerprintPattern','map-pin':'MapPin','building-2':'Building2','alarm-clock':'AlarmClock','calendar-days':'CalendarDays','clipboard-list':'ClipboardList','notebook-pen':'NotebookPen','sticky-note':'StickyNote','book-open':'BookOpen','gamepad-2':'Gamepad2','paw-print':'PawPrint','tree-pine':'TreePine','cloud-rain':'CloudRain','party-popper':'PartyPopper','pill-bottle':'PillBottle','shield-check':'ShieldCheck','user-round':'UserRound','users-round':'UsersRound','sliders-horizontal':'SlidersHorizontal'};
const iconOptions=iconCatalog.map((key)=>[key,(icons as Record<string,typeof Tags>)[iconAliases[key]??key.replace(/(^|-)\w/g,(part)=>part.replace('-','').toUpperCase())]??Tags] as const);
function IconPicker({name,defaultValue='tags'}:{name:string;defaultValue?:string}){const[selected,setSelected]=useState(defaultValue),[open,setOpen]=useState(false),[search,setSearch]=useState(''),Icon=iconOptions.find(([key])=>key===selected)?.[1]??Tags,visible=iconOptions.filter(([key])=>key.includes(search.toLowerCase()));return <Field label="Icon"><input type="hidden" name={name} value={selected}/><Button type="button" variant="secondary" className="select-icon-button" onClick={()=>setOpen(true)}><Icon aria-hidden="true"/> Select icon</Button><Modal open={open} onOpenChange={setOpen} title="Select an icon" description="Search and choose an icon for this record."><Input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search icons" autoFocus/><div className="icon-picker-grid">{visible.map(([key,OptionIcon])=><button type="button" key={key} aria-label={`Use ${key} icon`} aria-pressed={selected===key} className={selected===key?'selected':''} onClick={()=>{setSelected(key);setOpen(false)}}><OptionIcon/><span>{key.replace(/-/g,' ')}</span></button>)}</div></Modal></Field>}
function IconVisual({name}:{name?:string|null}){const found=iconOptions.find(([key])=>key===name),Icon=found?.[1]??Tags;return <Icon aria-hidden="true"/>}

const accountLabels: Record<AccountType, string> = {
  cash: "Cash",
  debit_card: "Debit card",
  credit_card: "Credit card",
  virtual: "Virtual",
  investment: "Investment",
  receivable: "Owes me / receivable",
  payable: "I owe / payable",
};
const accountDefaultIcons:Record<AccountType,string>={cash:'badge-dollar-sign',debit_card:'credit-card',credit_card:'credit-card',virtual:'wallet',investment:'trending-up',receivable:'receipt-text',payable:'receipt-text'};
function Accounts({
  workspace,
  onAdd,
  onDetail,
}: {
  workspace: Workspace;
  onAdd(): void;
  onDetail(id: string): void;
}) {
  void workspace;
  const accounts = useLedgerStore((s) => s.accounts),
    action = useAction(),
    [editing, setEditing] = useState<FinancialAccount>(),
    [editOpen, setEditOpen] = useState(false),
    netWorth=[...accounts.filter((account)=>!account.isArchived&&!account.excludeFromTotal).reduce((totals,account)=>{const current=totals.get(account.currency)??{currency:account.currency,assets:0,liabilities:0};if(account.type==='credit_card'||account.type==='payable')current.liabilities+=Number(account.balance);else current.assets+=Number(account.balance);totals.set(account.currency,current);return totals},new Map<string,{currency:string;assets:number;liabilities:number}>()).values()];
  return (
    <>
      <PageHeader
        eyebrow="FINANCIAL ACCOUNTS"
        title="Accounts"
        description="Every account has a fixed type and currency."
        actions={
          <Button onClick={onAdd}>
            <Plus /> Add account
          </Button>
        }
      />
      <div className="net-worth-grid" aria-label="Included account totals">{netWorth.map((total)=><Card key={total.currency} className="net-worth-card"><span>Net worth · {total.currency}</span><strong><Money value={String(total.assets-total.liabilities)} currency={total.currency} tone="net"/></strong><small>Assets <Money value={String(total.assets)} currency={total.currency}/> · Liabilities <Money value={String(total.liabilities)} currency={total.currency}/></small></Card>)}</div>
      <Card>
        {accounts.length ? (
          <div className="account-list">
            {accounts.map((account) => (
              <div
                key={account.id}
                className={account.isArchived ? "archived" : ""}
              >
                <button
                  className="account-main"
                  onClick={() => onDetail(account.id)}
                >
                  <span className="account-icon" style={account.color?{backgroundColor:account.color,color:'#fff'}:undefined}><IconVisual name={account.icon}/></span>
                  <span>
                    <strong>{account.name}</strong>
                    <small>
                      {accountLabels[account.type]} · {account.currency}
                      {account.excludeFromTotal
                        ? " · Excluded from overview"
                        : ""}
                    </small>
                  </span>
                </button>
                <Money value={account.balance} currency={account.currency} />
                <Badge>{account.isArchived ? "Archived" : "Active"}</Badge>
                <ActionMenu>
                  <ActionItem
                    onSelect={() => {
                      setEditing(account);
                      setEditOpen(true);
                    }}
                  >
                    Edit
                  </ActionItem>
                  <ActionItem
                    onSelect={() =>
                      void action.run(async () => {
                        unwrap(
                          await window.ledgerApi.accounts.archive(
                            account.id,
                            !account.isArchived,
                          ),
                        );
                      })
                    }
                  >
                    {account.isArchived ? "Restore" : "Archive"}
                  </ActionItem>
                  <ActionItem
                    danger
                    onSelect={() => {
                      if (confirm("Permanently delete this unused account?"))
                        void action.run(async () => {
                          unwrap(
                            await window.ledgerApi.accounts.delete(account.id),
                          );
                        });
                    }}
                  >
                    Delete
                  </ActionItem>
                </ActionMenu>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            title="No financial accounts"
            text="Create an account beside the workspace selector or from this page."
          />
        )}
      </Card>
      {editing && (
        <AccountEditModal
          open={editOpen}
          onOpenChange={setEditOpen}
          account={editing}
        />
      )}
    </>
  );
}
function AccountModal({
  open,
  onOpenChange,
  workspace,
}: {
  open: boolean;
  onOpenChange(value: boolean): void;
  workspace: Workspace;
}) {
  const [accountType,setAccountType]=useState<AccountType>('cash'),action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.accounts.create({
              workspaceId: workspace.id,
              name: value(form, "name"),
              type: value(form, "type") as AccountType,
              currency: value(form, "currency"),
              openingAmount: value(form, "opening"),
              icon: value(form, "icon"),
              color: value(form, "color"),
              note: value(form, "note"),
              excludeFromTotal: form.get("exclude") === "on",
            }),
          );
        },
        () => onOpenChange(false),
      );
    };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Create account"
      description="Account type and currency cannot be changed later."
    >
      <form onSubmit={submit} className="form-grid">
        <Field label="Name">
          <Input name="name" required autoFocus />
        </Field>
        <Field label="Type">
          <Select name="type" value={accountType} onChange={(event)=>setAccountType(event.target.value as AccountType)}>
            {Object.entries(accountLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Currency">
          <CurrencySelect name="currency" defaultValue={workspace.currency} />
        </Field>
        <Field label="Opening amount">
          <Input name="opening" placeholder="0" inputMode="decimal" />
        </Field>
        <IconPicker key={accountType} name="icon" defaultValue={accountDefaultIcons[accountType]} />
        <Field label="Color">
          <Input name="color" type="color" defaultValue="#0c66e4" />
        </Field>
        <Field label="Note">
          <Input name="note" placeholder="Optional note" />
        </Field>
        <label className="checkbox">
          <input name="exclude" type="checkbox" /> Exclude from overview total
        </label>
        {action.error && <div className="form-error full">{action.error}</div>}
        <div className="modal-actions full">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button disabled={action.busy}>Create account</Button>
        </div>
      </form>
    </Modal>
  );
}
function AccountEditModal({
  open,
  onOpenChange,
  account,
  onSaved,
}: {
  open: boolean;
  onOpenChange(value: boolean): void;
  account: FinancialAccount;
  onSaved?(): void | Promise<void>;
}) {
  const action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.accounts.update(account.id, {
              name: value(form, "name"),
              note: value(form, "note"),
              icon: value(form, "icon"),
              color: value(form, "color"),
              excludeFromTotal: form.get("exclude") === "on",
            }),
          );
        },
        () => { onOpenChange(false); void onSaved?.(); },
      );
    };
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Edit account">
      <form onSubmit={submit} className="form-grid">
        <Field label="Name">
          <Input name="name" defaultValue={account.name} required />
        </Field>
        <Field label="Type and currency">
          <div className="static-field">
            {accountLabels[account.type]} · {account.currency}
          </div>
        </Field>
        <IconPicker name="icon" defaultValue={account.icon ?? "wallet"} />
        <Field label="Color">
          <Input
            name="color"
            type="color"
            defaultValue={account.color ?? "#0c66e4"}
          />
        </Field>
        <Field label="Note">
          <Input name="note" defaultValue={account.note ?? ""} />
        </Field>
        <label className="checkbox">
          <input
            name="exclude"
            type="checkbox"
            defaultChecked={account.excludeFromTotal}
          />{" "}
          Exclude from overview total
        </label>
        {action.error && <div className="form-error full">{action.error}</div>}
        <Button className="full">Save changes</Button>
      </form>
    </Modal>
  );
}
function BalanceAdjustmentModal({open,onOpenChange,account}:{open:boolean;onOpenChange(value:boolean):void;account:FinancialAccount}){const locale=useWorkspaceLocale(),action=useAction(),submit=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const form=new FormData(event.currentTarget);void action.run(async()=>{unwrap(await window.ledgerApi.accounts.adjustBalance(account.id,{date:value(form,'date'),desiredBalance:value(form,'balance'),note:value(form,'note')}))},()=>onOpenChange(false))};return <Modal open={open} onOpenChange={onOpenChange} title="Adjust account balance" description={`Current balance: ${formatMoney(account.balance, account.currency, locale)}. This posts an audited adjustment.`}><form className="form-grid" onSubmit={submit}><Field label="Date"><Input name="date" type="date" defaultValue={today()} required/></Field><Field label="Desired current balance"><Input name="balance" defaultValue={account.balance} inputMode="decimal" required/></Field><Field label="Note"><Input name="note" placeholder="Reason for this adjustment"/></Field>{action.error&&<div className="form-error full" role="alert">{action.error}</div>}<div className="modal-actions full"><Button type="button" variant="secondary" onClick={()=>onOpenChange(false)}>Cancel</Button><Button disabled={action.busy}>Post adjustment</Button></div></form></Modal>}
export { BalanceAdjustmentModal };

function RefreshingBalanceAdjustmentModal({open,onOpenChange,account,onSaved}:{open:boolean;onOpenChange(value:boolean):void;account:FinancialAccount;onSaved():void|Promise<void>}) {
  const locale = useWorkspaceLocale();
  const action=useAction();
  const submit=(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    void action.run(async()=>{unwrap(await window.ledgerApi.accounts.adjustBalance(account.id,{date:value(form,"date"),desiredBalance:value(form,"balance"),note:value(form,"note")}));},()=>{onOpenChange(false);void onSaved();});
  };
  return <Modal open={open} onOpenChange={onOpenChange} title="Adjust account balance" description={`Current balance: ${formatMoney(account.balance, account.currency, locale)}. This posts an audited adjustment.`}>
    <form className="form-grid" onSubmit={submit}><Field label="Date"><Input name="date" type="date" defaultValue={today()} required/></Field><Field label="Desired current balance"><Input name="balance" defaultValue={account.balance} inputMode="decimal" required/></Field><Field label="Note"><Input name="note" placeholder="Reason for this adjustment"/></Field>{action.error&&<div className="form-error full" role="alert">{action.error}</div>}<div className="modal-actions full"><Button type="button" variant="secondary" onClick={()=>onOpenChange(false)}>Cancel</Button><Button disabled={action.busy}>Post adjustment</Button></div></form>
  </Modal>;
}

function AccountDetails({
  accountId,
  onBack,
  workspace,
}: {
  accountId: string;
  onBack(): void;
  workspace: Workspace;
}) {
  const [detail, setDetail] = useState<AccountDetail>(),
    [error, setError] = useState(""),
    [edit, setEdit] = useState<JournalEntry>(),
    [open, setOpen] = useState(false),
    [accountEditOpen,setAccountEditOpen]=useState(false),
    [adjustOpen,setAdjustOpen]=useState(false),
    [search,setSearch]=useState(""),
    [typeFilter,setTypeFilter]=useState<"all"|"income"|"expense"|"transfer"|"adjustment">("all"),
    [dateFilter,setDateFilter]=useState<"this-month"|"last-month"|"all-time">("all-time"),
    { accounts, categories } = useLedgerStore();
  const loadDetail=useCallback(async()=>{
    setError("");
    const result=await window.ledgerApi.accounts.detail(accountId);
    if (result.ok) setDetail(result.data);
    else setError(result.error.message);
  },[accountId]);
  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);
  if (error) return <div className="form-error">{error}</div>;
  if (!detail)
    return <Empty title="Loading account" text="Preparing running balances…" />;
  const visibleTransactions=detail.transactions.filter((transaction)=>{
    const matchesType=typeFilter==='all'||transaction.type===typeFilter;
    const query=search.trim().toLowerCase();
    const matchesSearch=!query||`${transaction.description} ${transaction.note??""} ${transaction.reference??""}`.toLowerCase().includes(query);
    const range=dateFilter==='all-time'?undefined:dateFilter==='this-month'?{from:monthStart(),to:today()}:transactionPeriod('last-month');
    return matchesType&&matchesSearch&&(!range||(transaction.date>=range.from&&transaction.date<=range.to));
  });
  return (
    <>
      <PageHeader
        eyebrow="ACCOUNT DETAIL"
        title={detail.account.name}
        description={`${accountLabels[detail.account.type]} · ${detail.account.currency}`}
        actions={
          <>
            <Button variant="secondary" onClick={onBack}>
              <ArrowLeft /> Accounts
            </Button>
            <Button variant="secondary" aria-label="Edit account" onClick={()=>setAccountEditOpen(true)}><Pencil/> Edit account</Button>
            <Button variant="secondary" onClick={()=>setAdjustOpen(true)}><SlidersHorizontal/> Adjust balance</Button>
            <Button
              onClick={() => {
                setEdit(undefined);
                setOpen(true);
              }}
            >
              <Plus /> Add record
            </Button>
          </>
        }
      />
      <div className="metric-grid">
        <Card className="metric">
          <span>Current balance</span>
          <strong>
            <Money
              value={detail.account.balance}
              currency={detail.account.currency}
            />
          </strong>
        </Card>
        <Card className="metric">
          <span>Transactions</span>
          <strong>{detail.transactions.length}</strong>
        </Card>
      </div>
      <Card>
        <div className="account-activity-toolbar">
          <div className="search"><Search aria-hidden="true"/><Input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search account activity" aria-label="Search account activity"/></div>
          <div className="filter-pills" role="group" aria-label="Transaction type">{([['all','All'],['income','Income'],['expense','Expense'],['transfer','Transfer'],['adjustment','Adjustment']] as const).map(([key,label])=><Button key={key} type="button" variant={typeFilter===key?'primary':'secondary'} aria-pressed={typeFilter===key} onClick={()=>setTypeFilter(key)}>{label}</Button>)}</div>
          <div className="filter-pills" role="group" aria-label="Transaction date range">{([['this-month','This month'],['last-month','Last month'],['all-time','All time']] as const).map(([key,label])=><Button key={key} type="button" variant={dateFilter===key?'primary':'secondary'} aria-pressed={dateFilter===key} onClick={()=>setDateFilter(key)}>{label}</Button>)}</div>
        </div>
        {visibleTransactions.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Running balance</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visibleTransactions.map((transaction,index) => (<>
                  {transaction.date!==visibleTransactions[index-1]?.date&&<tr className="account-date-group"><td colSpan={5}>{new Date(`${transaction.date}T12:00:00`).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</td></tr>}
                  <tr key={transaction.id}>
                    <td>{transaction.date}</td>
                    <td>
                      <strong>{transaction.description}</strong>
                      <small>{transaction.type==='adjustment'?'Balance adjustment':transaction.type}</small>
                    </td>
                    <td>
                      <Money
                        value={transaction.amount}
                        currency={transaction.currency}
                      />
                    </td>
                    <td>
                      <Money
                        value={transaction.runningBalance}
                        currency={detail.account.currency}
                      />
                    </td>
                    <td>{transaction.type!=='adjustment'&&<ActionMenu>
                        <ActionItem
                          onSelect={() => {
                            setEdit(transaction);
                            setOpen(true);
                          }}
                        >
                          Edit transaction
                        </ActionItem>
                      </ActionMenu>}</td>
                  </tr></>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No matching activity"
            text="Change the search, type, or date filters to see more account transactions."
          />
        )}
      </Card>
      <TransactionModal
        open={open}
        onOpenChange={setOpen}
        workspace={workspace}
        accounts={accounts}
        categories={categories}
        entry={edit}
        defaultAccountId={detail.account.id}
        onSaved={loadDetail}
      />
      <AccountEditModal open={accountEditOpen} onOpenChange={setAccountEditOpen} account={detail.account} onSaved={loadDetail}/>
      <RefreshingBalanceAdjustmentModal open={adjustOpen} onOpenChange={setAdjustOpen} account={detail.account} onSaved={loadDetail}/>
    </>
  );
}

function Categories({ workspace }: { workspace: Workspace }) {
  const categories = useLedgerStore((s) => s.categories),
    [open, setOpen] = useState(false),
    [editing, setEditing] = useState<Category>(),
    action = useAction();
  const show = (category?: Category) => {
    setEditing(category);
    setOpen(true);
  };
  return (
    <>
      <PageHeader
        eyebrow="CLASSIFICATION"
        title="Categories"
        description="Customize how income and expenses are organized."
        actions={
          <Button onClick={() => show()}>
            <Plus /> Add category
          </Button>
        }
      />
      <div className="two-column">
        {(["income", "expense"] as CategoryKind[]).map((kind) => (
          <Card key={kind}>
            <div className="card-title">
              <div>
                <span>{kind.toUpperCase()}</span>
                <h2>
                  {kind === "income"
                    ? "Income categories"
                    : "Expense categories"}
                </h2>
              </div>
              <Badge>{categories.filter((c) => c.kind === kind).length}</Badge>
            </div>
            <div className="category-list">
              {categories
                .filter((c) => c.kind === kind)
                .map((category) => (
                  <div
                    key={category.id}
                    className={category.isArchived ? "archived" : ""}
                  >
                    <i style={{ background: category.color ?? "#0c66e4" }}>
                      <IconVisual name={category.icon}/>
                    </i>
                    <span>
                      <strong>{category.name}</strong>
                      <small>
                        {category.isArchived
                          ? "Archived"
                          : "Available for new transactions"}
                      </small>
                    </span>
                    <ActionMenu>
                      <ActionItem onSelect={() => show(category)}>
                        Edit
                      </ActionItem>
                      <ActionItem
                        onSelect={() =>
                          void action.run(async () => {
                            unwrap(
                              await window.ledgerApi.categories.archive(
                                category.id,
                                !category.isArchived,
                              ),
                            );
                          })
                        }
                      >
                        {category.isArchived ? "Restore" : "Archive"}
                      </ActionItem>
                      <ActionItem
                        danger
                        onSelect={() => {
                          if (
                            confirm("Permanently delete this unused category?")
                          )
                            void action.run(async () => {
                              unwrap(
                                await window.ledgerApi.categories.delete(
                                  category.id,
                                ),
                              );
                            });
                        }}
                      >
                        Delete
                      </ActionItem>
                    </ActionMenu>
                  </div>
                ))}
            </div>
          </Card>
        ))}
      </div>
      <CategoryModal
        open={open}
        onOpenChange={setOpen}
        workspace={workspace}
        category={editing}
      />
    </>
  );
}
function CategoryModal({
  open,
  onOpenChange,
  workspace,
  category,
}: {
  open: boolean;
  onOpenChange(value: boolean): void;
  workspace: Workspace;
  category?: Category;
}) {
  const action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          if (category)
            unwrap(
              await window.ledgerApi.categories.update(category.id, {
                name: value(form, "name"),
                icon: value(form, "icon"),
                color: value(form, "color"),
              }),
            );
          else
            unwrap(
              await window.ledgerApi.categories.create({
                workspaceId: workspace.id,
                name: value(form, "name"),
                kind: value(form, "kind") as CategoryKind,
                icon: value(form, "icon"),
                color: value(form, "color"),
              }),
            );
        },
        () => onOpenChange(false),
      );
    };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={category ? "Edit category" : "Create category"}
    >
      <form onSubmit={submit} className="form-grid">
        <Field label="Name">
          <Input name="name" defaultValue={category?.name} required />
        </Field>
        <Field label="Classification">
          {category ? (
            <div className="static-field">{category.kind}</div>
          ) : (
            <Select name="kind">
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
          )}
        </Field>
        <IconPicker name="icon" defaultValue={category?.icon ?? "tags"} />
        <Field label="Color">
          <Input
            name="color"
            type="color"
            defaultValue={category?.color ?? "#0c66e4"}
          />
        </Field>
        {action.error && <div className="form-error full">{action.error}</div>}
        <Button className="full">
          {category ? "Save changes" : "Create category"}
        </Button>
      </form>
    </Modal>
  );
}

function Documents({ workspace }: { workspace: Workspace }) {
  const { documents, contacts, categories, taxes, accounts } = useLedgerStore(),
    [open, setOpen] = useState(false),
    [kind, setKind] = useState<"invoice" | "bill">("invoice"),
    action = useAction(),
    pay = async (documentId: string) => {
      const account = accounts.find((item) => !item.isArchived);
      if (!account) throw new Error("Create a financial account first");
      unwrap(
        await window.ledgerApi.documents.pay(documentId, account.id, today()),
      );
    };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.run(
      async () => {
        unwrap(
          await window.ledgerApi.documents.create({
            workspaceId: workspace.id,
            kind,
            contactId: value(form, "contact"),
            issueDate: value(form, "issue"),
            dueDate: value(form, "due"),
            currency: value(form, "currency"),
            note: value(form, "note"),
            lines: [
              {
                description: value(form, "description"),
                categoryId: value(form, "category"),
                quantity: value(form, "quantity"),
                unitPrice: value(form, "price"),
                taxRateId: value(form, "tax") || null,
              },
            ],
          }),
        );
      },
      () => setOpen(false),
    );
  };
  return (
    <>
      <PageHeader
        eyebrow="RECEIVABLES & PAYABLES"
        title="Invoices & bills"
        description="Posted documents flow into accrual reports."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setKind("bill");
                setOpen(true);
              }}
            >
              New bill
            </Button>
            <Button
              onClick={() => {
                setKind("invoice");
                setOpen(true);
              }}
            >
              New invoice
            </Button>
          </>
        }
      />
      <Card>
        {documents.length ? (
          <div className="simple-list">
            {documents.map((document) => (
              <div key={document.id}>
                <span>
                  <strong>
                    {document.number} · {document.contactName}
                  </strong>
                  <small>
                    {document.issueDate} · due {document.dueDate}
                  </small>
                </span>
                <Money value={document.total} currency={document.currency} />
                <Badge>{document.status}</Badge>
                {document.status !== "paid" && (
                  <Button
                    variant="ghost"
                    onClick={() => void action.run(() => pay(document.id))}
                  >
                    Mark paid
                  </Button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <Empty title="No documents" text="Create an invoice or bill." />
        )}
      </Card>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={kind === "invoice" ? "Post invoice" : "Post bill"}
      >
        <form onSubmit={submit} className="form-grid">
          <Field label="Contact">
            <Select name="contact" required>
              <option value="">Select…</option>
              {contacts.map((contact) => (
                <option key={contact.id} value={contact.id}>
                  {contact.name}
                </option>
              ))}
            </Select>
          </Field>
          <CurrencySelectField
            name="currency"
            defaultValue={workspace.currency}
          />
          <Field label="Issue date">
            <Input name="issue" type="date" defaultValue={today()} required />
          </Field>
          <Field label="Due date">
            <Input name="due" type="date" defaultValue={today()} required />
          </Field>
          <Field label="Description">
            <Input name="description" required />
          </Field>
          <CategoryField
            name="category"
            categories={categories.filter(
              (c) =>
                c.kind === (kind === "invoice" ? "income" : "expense") &&
                !c.isArchived,
            )}
          />
          <Field label="Quantity">
            <Input name="quantity" defaultValue="1" required />
          </Field>
          <Field label="Unit price">
            <Input name="price" required />
          </Field>
          <Field label="Tax">
            <Select name="tax">
              <option value="">No tax</option>
              {taxes.map((tax) => (
                <option key={tax.id} value={tax.id}>
                  {tax.name} · {tax.rate}%
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Note">
            <Input name="note" />
          </Field>
          {action.error && (
            <div className="form-error full">{action.error}</div>
          )}
          <Button className="full">Post {kind}</Button>
        </form>
      </Modal>
    </>
  );
}
function Contacts({ workspace }: { workspace: Workspace }) {
  const { contacts, taxes } = useLedgerStore(),
    [contactOpen, setContactOpen] = useState(false),
    [taxOpen, setTaxOpen] = useState(false),
    action = useAction();
  const addContact = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.contacts.create({
              workspaceId: workspace.id,
              name: value(form, "name"),
              type: value(form, "type") as "customer" | "vendor" | "both",
              email: value(form, "email"),
              phone: value(form, "phone"),
              address: value(form, "address"),
            }),
          );
        },
        () => setContactOpen(false),
      );
    },
    addTax = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.taxes.create({
              workspaceId: workspace.id,
              name: value(form, "name"),
              rate: value(form, "rate"),
              mode: value(form, "mode") as "inclusive" | "exclusive",
            }),
          );
        },
        () => setTaxOpen(false),
      );
    };
  return (
    <>
      <PageHeader
        eyebrow="MASTER DATA"
        title="Contacts & taxes"
        description="Reusable contacts and tax rules."
        actions={
          <>
            <Button variant="secondary" onClick={() => setTaxOpen(true)}>
              Add tax
            </Button>
            <Button onClick={() => setContactOpen(true)}>Add contact</Button>
          </>
        }
      />
      <div className="two-column">
        <Card>
          <h2>Contacts</h2>
          <div className="simple-list">
            {contacts.map((contact) => (
              <div key={contact.id}>
                <span>
                  <strong>{contact.name}</strong>
                  <small>{contact.type}</small>
                </span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2>Tax rates</h2>
          <div className="simple-list">
            {taxes.map((tax) => (
              <div key={tax.id}>
                <span>
                  <strong>{tax.name}</strong>
                  <small>{tax.mode}</small>
                </span>
                <Badge>{tax.rate}%</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Modal
        open={contactOpen}
        onOpenChange={setContactOpen}
        title="Add contact"
      >
        <form onSubmit={addContact} className="form-grid">
          <Field label="Name">
            <Input name="name" required />
          </Field>
          <Field label="Type">
            <Select name="type">
              <option value="customer">Customer</option>
              <option value="vendor">Vendor</option>
              <option value="both">Both</option>
            </Select>
          </Field>
          <Field label="Email">
            <Input name="email" type="email" />
          </Field>
          <Field label="Phone">
            <Input name="phone" />
          </Field>
          <Field label="Address">
            <Input name="address" />
          </Field>
          <Button className="full">Create contact</Button>
        </form>
      </Modal>
      <Modal open={taxOpen} onOpenChange={setTaxOpen} title="Add tax rate">
        <form onSubmit={addTax} className="form-grid">
          <Field label="Name">
            <Input name="name" required />
          </Field>
          <Field label="Rate %">
            <Input name="rate" required />
          </Field>
          <Field label="Calculation">
            <Select name="mode">
              <option value="exclusive">Exclusive</option>
              <option value="inclusive">Inclusive</option>
            </Select>
          </Field>
          <Button className="full">Create tax</Button>
        </form>
      </Modal>
    </>
  );
}
function Recurring({ workspace }: { workspace: Workspace }) {
  const { rules, occurrences, accounts, categories } = useLedgerStore(),
    [open, setOpen] = useState(false),
    action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.recurring.create({
              workspaceId: workspace.id,
              name: value(form, "name"),
              frequency: value(form, "frequency") as
                | "daily"
                | "weekly"
                | "monthly"
                | "yearly",
              interval: Number(value(form, "interval")),
              nextDueDate: value(form, "date"),
              template: {
                workspaceId: workspace.id,
                date: value(form, "date"),
                type: "expense",
                amount: value(form, "amount"),
                fromAccountId: value(form, "from"),
                categoryId: value(form, "category"),
                note: value(form, "name"),
              },
            }),
          );
        },
        () => setOpen(false),
      );
    };
  return (
    <>
      <PageHeader
        eyebrow="SCHEDULED WORK"
        title="Recurring entries"
        description="Due entries wait for review."
        actions={<Button onClick={() => setOpen(true)}>New rule</Button>}
      />
      <div className="two-column">
        <Card>
          <h2>Pending occurrences</h2>
          <div className="simple-list">
            {occurrences
              .filter((item) => item.status === "pending")
              .map((item) => (
                <div key={item.id}>
                  <span>
                    <strong>{item.ruleName}</strong>
                    <small>Due {item.dueDate}</small>
                  </span>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      void action.run(async () => {
                        unwrap(await window.ledgerApi.recurring.skip(item.id));
                      })
                    }
                  >
                    Skip
                  </Button>
                  <Button
                    onClick={() =>
                      void action.run(async () => {
                        unwrap(await window.ledgerApi.recurring.post(item.id));
                      })
                    }
                  >
                    Post
                  </Button>
                </div>
              ))}
          </div>
        </Card>
        <Card>
          <h2>Rules</h2>
          <div className="simple-list">
            {rules.map((rule) => (
              <div key={rule.id}>
                <span>
                  <strong>{rule.name}</strong>
                  <small>
                    Every {rule.interval} {rule.frequency}
                  </small>
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Create recurring expense"
      >
        <form onSubmit={submit} className="form-grid">
          <Field label="Rule name">
            <Input name="name" required />
          </Field>
          <Field label="First due date">
            <Input name="date" type="date" defaultValue={today()} required />
          </Field>
          <Field label="Frequency">
            <Select name="frequency">
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
              <option value="yearly">Yearly</option>
              <option value="daily">Daily</option>
            </Select>
          </Field>
          <Field label="Every">
            <Input name="interval" type="number" min="1" defaultValue="1" />
          </Field>
          <Field label="Amount">
            <Input name="amount" required />
          </Field>
          <OptionField
            name="from"
            label="Pay from"
            items={accounts.filter((a) => !a.isArchived)}
          />
          <CategoryField
            name="category"
            categories={categories.filter(
              (c) => c.kind === "expense" && !c.isArchived,
            )}
          />
          <Button className="full">Create rule</Button>
        </form>
      </Modal>
    </>
  );
}
function Budgets({ workspace }: { workspace: Workspace }) {
  const { budgets, categories } = useLedgerStore(),
    [open, setOpen] = useState(false),
    action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.budgets.upsert({
              workspaceId: workspace.id,
              categoryId: value(form, "category"),
              period: value(form, "period") as
                | "monthly"
                | "quarterly"
                | "yearly",
              startDate: value(form, "date"),
              plannedAmount: value(form, "amount"),
              currency: value(form, "currency"),
            }),
          );
        },
        () => setOpen(false),
      );
    };
  return (
    <>
      <PageHeader
        eyebrow="PLANNING"
        title="Budgets"
        description="Compare planned amounts with actual category activity."
        actions={<Button onClick={() => setOpen(true)}>Set budget</Button>}
      />
      <Card>
        <div className="budget-bars">
          {budgets.map((budget) => (
            <BudgetBar key={budget.id} budget={budget} />
          ))}
        </div>
        {!budgets.length && (
          <Empty
            title="No budgets"
            text="Set a target for an income or expense category."
          />
        )}
      </Card>
      <Modal open={open} onOpenChange={setOpen} title="Set budget">
        <form onSubmit={submit} className="form-grid">
          <CategoryField
            name="category"
            categories={categories.filter((c) => !c.isArchived)}
          />
          <Field label="Period">
            <Select name="period">
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </Select>
          </Field>
          <Field label="Start date">
            <Input name="date" type="date" defaultValue={monthStart()} />
          </Field>
          <CurrencySelectField
            name="currency"
            defaultValue={workspace.currency}
          />
          <Field label="Planned amount">
            <Input name="amount" required />
          </Field>
          <Button className="full">Save budget</Button>
        </form>
      </Modal>
    </>
  );
}
function BudgetBar({
  budget,
}: {
  budget: {
    categoryName: string;
    actualAmount: string;
    plannedAmount: string;
    currency: string;
    period: string;
  };
}) {
  const percent = Math.min(
    100,
    (Number(budget.actualAmount) /
      Math.max(Number(budget.plannedAmount), 0.0001)) *
      100,
  );
  return (
    <div className="budget-row">
      <div>
        <span>
          <strong>{budget.categoryName}</strong>
          <small>{budget.period}</small>
        </span>
        <span>
          <Money value={budget.actualAmount} currency={budget.currency} /> of{" "}
          <Money value={budget.plannedAmount} currency={budget.currency} />
        </span>
      </div>
      <div className="progress">
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
function Reports({ workspace }: { workspace: Workspace }) {
  const [type, setType] = useState<ReportType>("profit-loss"),
    [from, setFrom] = useState(monthStart()),
    [to, setTo] = useState(today()),
    [report, setReport] = useState<ReportResult>(),
    [error, setError] = useState("");
  const selectRange = (preset: "this-month" | "last-six-months") => {
    const range = dashboardPeriod(preset);
    setFrom(range.from); setTo(range.to);
  };
  const generate = useCallback(async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) { setError("Choose a complete date range where From is not after To."); return; }
    const result = await window.ledgerApi.reports.generate(
      workspace.id,
      type,
      from,
      to,
    );
    if (result.ok) {
      setReport(result.data);
      setError("");
    } else setError(result.error.message);
  }, [workspace.id, type, from, to]);
  useEffect(() => {
    void generate();
  }, [generate]);
  return (
    <>
      <PageHeader
        eyebrow="FINANCIAL STATEMENTS"
        title="Reports"
        description="Reports remain separated by currency."
        actions={<Button onClick={() => void generate()}>Run report</Button>}
      />
      <Card>
        <div className="report-filters">
          <Field label="Report">
            <Select
              value={type}
              onChange={(event) => setType(event.target.value as ReportType)}
            >
              <option value="profit-loss">Profit & loss</option>
              <option value="balance-sheet">Balance sheet</option>
              <option value="cash-flow">Cash flow</option>
              <option value="net-worth">Net worth</option>
              <option value="category">Category breakdown</option>
              <option value="debt">Debt progress</option>
              <option value="income-expense-trend">Income vs expenses trend</option>
            </Select>
          </Field>
          <Field label="From">
            <Input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </Field>
          <Field label="To">
            <Input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </Field>
          <div className="report-presets" role="group" aria-label="Report date range">
            <Button type="button" variant="secondary" onClick={() => selectRange("this-month")}>This month</Button>
            <Button type="button" variant="secondary" onClick={() => selectRange("last-six-months")}>Last 6 months</Button>
          </div>
          {(["csv", "xlsx", "pdf"] as const).map((format) => (
            <Button
              key={format}
              variant="secondary"
              onClick={() =>
                void window.ledgerApi.reports.export(
                  workspace.id,
                  type,
                  from,
                  to,
                  format,
                ).then(result=>{
                  if (!result.ok) setError(result.error.message);
                  else if (result.data) award(workspace.id,"report");
                }).catch(()=>setError("Could not export this report."))
              }
            >
              {format.toUpperCase()}
            </Button>
          ))}
        </div>
        {error && <div className="form-error">{error}</div>}
        {report ? (
          <div className="report">
            <h2>{report.title}</h2>
            {report.trend?.length ? (
              <div className="trend-reports">
                {[...new Set(report.trend.map((point) => point.currency))].map((currency) => {
                  const points = report.trend!.filter((point) => point.currency === currency);
                  return <section className="trend-report" key={currency}>
                    <h3>{currency}</h3>
                    <div className="trend-chart">
                      <ResponsiveContainer><BarChart data={points}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" /><YAxis /><Tooltip formatter={(amount, name) => [formatMoney(Number(amount), currency, workspace.locale), name]} /><Legend /><Bar dataKey="income" name="Income" fill="#1f845a" radius={[4, 4, 0, 0]} /><Bar dataKey="expenses" name="Expenses" fill="#c9372c" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
                    </div>
                    <div className="report-section trend-breakdown">{points.map((point) => <div key={point.month}><span>{point.month}</span><span>Income <Money value={point.income} currency={currency} tone="income" /> Expenses <Money value={point.expenses} currency={currency} tone="expense" /></span></div>)}</div>
                  </section>;
                })}
              </div>
            ) : null}
            {report.sections.map((section) => (
              <section className="report-section" key={section.currency}>
                <h3>{section.currency}</h3>
                {section.rows.map((item) => (
                  <div key={item.id}>
                    <span>{item.name}</span>
                    <Money value={item.amount} currency={section.currency} />
                  </div>
                ))}
                <div className="report-total">
                  <strong>Total</strong>
                  <Money value={section.total} currency={section.currency} />
                </div>
              </section>
            ))}
          </div>
        ) : (
          <Empty
            title="No report activity"
            text="Choose a date range and run a report."
          />
        )}
      </Card>
    </>
  );
}
function Audit() {
  const audit = useLedgerStore((s) => s.audit);
  return (
    <>
      <PageHeader
        eyebrow="TRACEABILITY"
        title="Audit history"
        description="A permanent trail of ledger changes."
      />
      <Card>
        {audit.length ? (
          <div className="timeline">
            {audit.map((event) => (
              <div key={event.id}>
                <i />
                <span>
                  <strong>{event.action.replace(/_/g, " ")}</strong>
                  <small>
                    {event.entityType} · {event.entityId.slice(0, 8)}
                  </small>
                  {event.note && <p>{event.note}</p>}
                </span>
                <time>{new Date(event.createdAt).toLocaleString()}</time>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            title="No audit events"
            text="Changes appear here as you use the ledger."
          />
        )}
      </Card>
    </>
  );
}
function SettingsPage({ workspace }: { workspace: Workspace }) {
  const [status, setStatus] = useState<{ helloEnrolled: boolean }>(),
    [guideOpen, setGuideOpen] = useState(false),
    [sampleMessage, setSampleMessage] = useState(""),
    [available, setAvailable] = useState(false),
    [message, setMessage] = useState(""),
    [theme, setTheme] = useState<AppTheme>("charcoal"),
    [setup, setSetup] = useState(() => readSetup(workspace.id)),
    [isDemo, setIsDemo] = useState(false),
    [backupBusy, setBackupBusy] = useState(false),
    [backupMessage, setBackupMessage] = useState("");
  useEffect(() => { setSetup(readSetup(workspace.id)); void window.ledgerApi.workspaces.isDemo(workspace.id).then((result) => { if (result.ok) setIsDemo(result.data); }); }, [workspace.id]);
  useEffect(() => {
    void window.ledgerApi.auth.status().then((result) => {
      if (result.ok) setStatus(result.data);
    });
    void platformAuthenticatorAvailable()
      .then(setAvailable)
      .catch(() => setAvailable(false));
    void window.ledgerApi.preferences.theme().then((result) => {
      if (result.ok) setTheme(result.data);
    });
  }, []);
  const enroll = async () => {
    try {
      const options = unwrap(await window.ledgerApi.auth.registrationOptions()),
        response = await registerWithPlatformAuthenticator(options);
      unwrap(await window.ledgerApi.auth.verifyRegistration(response));
      setStatus({ helloEnrolled: true });
      setMessage("Windows Hello enrolled successfully.");
    } catch (reason) {
      setMessage(
        reason instanceof Error ? reason.message : "Enrollment failed",
      );
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="PREFERENCES & SECURITY"
        title="Settings"
        description="Workspace defaults and application access."
      />
      <div className="settings-layout">
        <nav className="settings-index" aria-label="Settings sections" onClick={event => {
          const link = (event.target as HTMLElement).closest("a");
          const destination = link?.hash.slice(1);
          if (destination) {
            event.preventDefault();
            const section = document.getElementById(destination);
            section?.focus({ preventScroll: true });
            section?.scrollIntoView({ block: "start" });
          }
        }}>
          <a href="#settings-workspace">Workspace</a>
          <a href="#settings-device">Appearance &amp; security</a>
          <a href="#settings-backup">Backup &amp; cloud</a>
        </nav>
        <section tabIndex={-1} id="settings-workspace" aria-labelledby="settings-workspace-title">
          <h2 className="settings-group-title" id="settings-workspace-title">Workspace</h2>
          <div className="settings-grid">
        <Card>
          <h2>{workspace.name}</h2>
          <div className="settings-list">
            <div>
              <span>Locale</span>
              <strong>{workspace.locale}</strong>
            </div>
            <div>
              <span>Currency</span>
              <strong>{workspace.currency}</strong>
            </div>
            <div>
              <span>Timezone</span>
              <strong>{workspace.timezone}</strong>
            </div>
          </div>
        </Card>
        <Card><h2>Your priorities</h2><p className="muted">Selected sections appear first in the sidebar. All sections remain available.</p><Field label="Use"><Select value={setup.purpose} onChange={(event)=>{const next={...setup,purpose:event.target.value as SetupPreferences["purpose"]};setSetup(next);saveSetup(workspace.id,next)}}><option value="personal">Personal</option><option value="business">Business</option></Select></Field><div className="setup-options">{goalChoices.map(([id,label])=><label className="setup-choice" key={id}><input type="checkbox" checked={setup.goals.includes(id)} onChange={(event)=>{const next={...setup,goals:event.target.checked?[...setup.goals,id]:setup.goals.filter((item)=>item!==id)};setSetup(next);saveSetup(workspace.id,next)}}/>{label}</label>)}</div></Card>
        <Card><h2>Sample workspace</h2><p className="muted">Explore example transactions in a separate workspace.</p>{isDemo ? <Button variant="danger" onClick={()=>{if(window.confirm("Remove this sample workspace and everything in it?")) void window.ledgerApi.workspaces.removeDemo(workspace.id).then(async (result)=>{if(result.ok){localStorage.removeItem(preferencesKey(workspace.id));await useLedgerStore.getState().loadWorkspaces()}else setSampleMessage(result.error.message)})}}>Remove sample workspace</Button> : <Button variant="secondary" onClick={()=>void window.ledgerApi.workspaces.createDemo().then(async (result)=>{if(result.ok){await useLedgerStore.getState().loadWorkspaces();useLedgerStore.getState().setWorkspace(result.data.id)}else setSampleMessage(result.error.message)})}>Open sample workspace</Button>}{sampleMessage && <p role="status">{sampleMessage}</p>}</Card>
        <Card>
          <h2>Getting started</h2>
          <p className="muted">Find your way from an empty workspace to your first recorded transaction.</p>
          <Button variant="secondary" onClick={() => setGuideOpen(true)}><BookOpen aria-hidden="true" /> Open quick guide</Button>
        </Card>
          </div>
        </section>
        <section tabIndex={-1} id="settings-device" aria-labelledby="settings-device-title">
          <h2 className="settings-group-title" id="settings-device-title">Appearance &amp; security</h2>
          <div className="settings-grid">
        <Card>
          <h2>Appearance</h2>
          <p className="muted">Choose a theme for this device.</p>
          <div className="theme-grid">
            {(
              ["charcoal", "vercel", "midnight", "dark", "peach", "pink", "citrus"] as AppTheme[]
            ).map((item) => (
              <button
                key={item}
                aria-pressed={theme === item}
                className={
                  theme === item ? "theme-option selected" : "theme-option"
                }
                onClick={() => {
                  document.documentElement.dataset.theme = item;
                  setTheme(item);
                  void window.ledgerApi.preferences.setTheme(item);
                }}
              >
                <i className={`theme-swatch ${item}`} />
                <span>{item}</span>
              </button>
            ))}
          </div>
        </Card>
        <PipPanel key={workspace.id} id={workspace.id} settings />
        <Card>
          <h2>Windows Hello</h2>
          <p className="muted">
            Use the device platform authenticator alongside your PIN.
          </p>
          <div className="hello-status">
            <Badge
              tone={
                status?.helloEnrolled ? "green" : available ? "blue" : "neutral"
              }
            >
              {status?.helloEnrolled
                ? "Enrolled"
                : available
                  ? "Available"
                  : "Unavailable"}
            </Badge>
            {available && !status?.helloEnrolled && (
              <Button onClick={() => void enroll()}>Enroll</Button>
            )}
          </div>
          {message && <div className="info-box">{message}</div>}
        </Card>
          </div>
        </section>
        <section tabIndex={-1} id="settings-backup" aria-labelledby="settings-backup-title">
          <h2 className="settings-group-title" id="settings-backup-title">Backup &amp; cloud</h2>
          <div className="settings-grid">
        <Card>
          <h2>Local backup</h2>
          <p className="muted">Back up all workspaces and attachments to a folder you choose. The backup is not encrypted, so store it somewhere secure.</p>
          <p className="muted">Restoring replaces current data and the PIN with those in the backup. Tillgrove will ask for confirmation and restart.</p>
          <div className="backup-actions">
            <Button disabled={backupBusy} onClick={() => { setBackupBusy(true); setBackupMessage(""); void window.ledgerApi.backup.create().then((result) => { if (!result.ok) setBackupMessage(result.error.message); else if (result.data) { award(workspace.id,"backup"); setBackupMessage(`Backup saved to ${result.data}`); } }).catch(() => setBackupMessage("Could not create the backup. Try again.")).finally(() => setBackupBusy(false)); }}>Create backup</Button>
            <Button variant="secondary" disabled={backupBusy} onClick={() => { setBackupBusy(true); setBackupMessage(""); void window.ledgerApi.backup.restore().then((result) => { if (!result.ok) setBackupMessage(result.error.message); }).catch(() => setBackupMessage("Could not restore the backup. Try again.")).finally(() => setBackupBusy(false)); }}>Restore backup</Button>
          </div>
          {backupMessage && <p role="status" className="backup-message">{backupMessage}</p>}
        </Card>
        <CloudBackupPanel />
          </div>
        </section>
      </div>
      <Modal open={guideOpen} onOpenChange={setGuideOpen} title="Your first transaction" description="Follow these steps in your own workspace or practice in the sample workspace.">
        <ol className="settings-guide">
          <li><strong>Create a workspace.</strong> Choose New workspace and name it for your personal or business finances.</li>
          <li><strong>Add an account.</strong> Open Accounts and add the cash or bank account you want to track.</li>
          <li><strong>Record a transaction.</strong> Use Quick Add to choose income, expense, or transfer, then review the new balance in Overview.</li>
          <li><strong>Make a backup.</strong> Open Settings and choose Create backup under Backup &amp; cloud.</li>
        </ol>
      </Modal>
    </>
  );
}
function CurrencySelect({
  name,
  defaultValue = "LKR",
}: {
  name: string;
  defaultValue?: string;
}) {
  return (
    <Select name={name} defaultValue={defaultValue}>
      {["LKR", "USD", "EUR", "GBP", "INR", "AUD", "CAD", "JPY"].map(
        (currency) => (
          <option key={currency}>{currency}</option>
        ),
      )}
    </Select>
  );
}
function CurrencySelectField({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue: string;
}) {
  return (
    <Field label="Currency">
      <CurrencySelect name={name} defaultValue={defaultValue} />
    </Field>
  );
}
