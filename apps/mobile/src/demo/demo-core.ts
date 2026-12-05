import raw from "./demo-data.json";

/**
 * DEMO MODE — used only when Supabase is not configured (no Supabase URL / anon key).
 *
 * A read-only stand-in for the Supabase client so the prototype can be clicked through
 * without a backend. Data comes from supabase/seed.sql, exported once per demo user with
 * Row Level Security applied, so each role sees exactly what the real database would show.
 * Writes return a "demo mode" error. Delete this folder once a real Supabase project is connected.
 */

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string; code?: string } | null; count?: number | null };
type RoleData = { tables: Record<string, Row[]>; rpc: Record<string, unknown> };
type DemoData = {
  users: { id: string; email: string; full_name: string; role: string; status: string }[];
  roles: Record<string, RoleData>;
  public_trace: Record<string, unknown>;
};
const DATA = raw as unknown as DemoData;

export const DEMO_PASSWORD = "AquaOrigin#2026";
export const DEMO_USERS = DATA.users;
const DEMO_ERROR = { message: "Demo mode: changes are not saved. Connect a Supabase project to enable saving.", code: "DEMO" };
const EMPTY: RoleData = { tables: {}, rpc: {} };

/** Where the signed-in demo user id is kept (a cookie on the web server, memory on mobile). */
export type DemoSessionStore = { get(): string | undefined; set(uid: string | null): void } | null;
type AuthListener = (event: string, session: { user: { id: string; email: string } } | null) => void;
const listeners = new Set<AuthListener>();

const KEY: Record<string, string> = {
  farmers: "farmer", farms: "farm", ponds: "pond", cultures: "culture", harvests: "harvest", procurements: "procurement",
  incoming_lots: "lot", processing_batches: "batch", packaging_runs: "run", packages: "package", organizations: "organization",
  profiles: "profile", profile_directory: "profile", verifications: "verification",
};
const keyOf = (t: string) => KEY[t] ?? t.replace(/s$/, "");

// ---------- select parsing ----------
type Sel = { star: boolean; cols: { name: string; as: string }[]; embeds: Embed[] };
type Embed = { as: string; table: string; hint?: string; inner: boolean; sel: Sel; count: boolean };

function splitTop(s: string) {
  const out: string[] = []; let depth = 0; let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}
function parseSelect(s: string): Sel {
  const sel: Sel = { star: false, cols: [], embeds: [] };
  for (const tok of splitTop(s.replace(/\s+/g, " "))) {
    const m = tok.match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\s*\(([\s\S]*)\)$/);
    if (m) {
      const inner = m[3] === "inner";
      const sub = parseSelect(m[4]);
      sel.embeds.push({ as: m[1] ?? m[2], table: m[2], hint: inner ? undefined : m[3], inner, sel: sub, count: m[4].trim() === "count" });
    } else if (tok === "*") sel.star = true;
    else {
      const [a, b] = tok.split(":");
      const name = (b ?? a).replace(/::\w+$/, "");
      sel.cols.push({ name, as: b ? a : name });
    }
  }
  return sel;
}

// ---------- helpers ----------
const get = (r: Row, path: string): unknown => path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Row)[k] : undefined), r);
const same = (a: unknown, b: unknown) => (a === null || a === undefined ? b === null || b === undefined : String(a) === String(b));
const cmp = (a: unknown, b: unknown) => {
  const na = Number(a), nb = Number(b);
  if (a !== null && b !== null && a !== "" && !Number.isNaN(na) && !Number.isNaN(nb) && typeof a !== "boolean") return na - nb;
  return String(a ?? "").localeCompare(String(b ?? ""));
};
const likeRe = (p: string, ci: boolean) => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".")}$`, ci ? "i" : "");
function opMatch(v: unknown, op: string, arg: string): boolean {
  switch (op) {
    case "eq": return same(v, arg);
    case "neq": return !same(v, arg);
    case "gt": return cmp(v, arg) > 0;
    case "gte": return cmp(v, arg) >= 0;
    case "lt": return cmp(v, arg) < 0;
    case "lte": return cmp(v, arg) <= 0;
    case "like": return likeRe(arg, false).test(String(v ?? ""));
    case "ilike": return likeRe(arg, true).test(String(v ?? ""));
    case "is": return arg === "null" ? v === null || v === undefined : String(v) === arg;
    case "in": return arg.replace(/^\(|\)$/g, "").split(",").some((x) => same(v, x.replace(/^"|"$/g, "")));
    default: return true;
  }
}

function embedRows(base: string, rows: Row[], sel: Sel, data: RoleData): Row[] {
  if (!sel.embeds.length) return rows;
  return rows.flatMap((r) => {
    const out: Row = { ...r };
    for (const e of sel.embeds) {
      const target = data.tables[e.table] ?? [];
      let fk: string | undefined;
      if (e.hint) fk = e.hint.replace(new RegExp(`^${base}_`), "").replace(/_fkey$/, "");
      else fk = [`${e.as}_id`, `${e.as}_org_id`, `${keyOf(e.table)}_id`].find((c) => c in r && c !== "id");
      let val: unknown;
      if (fk && fk in r) {
        const hit = target.find((t) => same(t.id, r[fk!]));
        val = hit ? project(e.table, [hit], e.sel, data)[0] : null;
      } else {
        const back = `${keyOf(base)}_id`;
        const hits = target.filter((t) => same(t[back], r.id));
        val = e.count ? [{ count: hits.length }] : project(e.table, hits, e.sel, data);
      }
      if (e.inner && (val === null || (Array.isArray(val) && !val.length))) return [];
      out[e.as] = val;
    }
    return [out];
  });
}
function project(table: string, rows: Row[], sel: Sel, data: RoleData): Row[] {
  const withEmb = embedRows(table, rows, sel, data);
  return withEmb.map((r) => {
    const o: Row = sel.star ? { ...r } : {};
    if (sel.star) for (const e of sel.embeds) delete o[e.as];
    for (const c of sel.cols) o[c.as] = r[c.name] ?? null;
    for (const e of sel.embeds) o[e.as] = r[e.as];
    return o;
  });
}

// ---------- query builder ----------
class DemoQuery implements PromiseLike<Result> {
  private sel = "*";
  private filters: ((r: Row) => boolean)[] = [];
  private orders: { col: string; asc: boolean; nullsFirst: boolean }[] = [];
  private lim?: number;
  private rng?: [number, number];
  private mode: "many" | "single" | "maybe" = "many";
  private countOpt = false;
  private head = false;
  private mutating = false;
  constructor(private table: string, private data: RoleData) {}

  select(cols = "*", opts?: { count?: string; head?: boolean }) {
    if (!this.mutating) this.sel = cols;
    if (opts?.count) this.countOpt = true;
    if (opts?.head) this.head = true;
    return this;
  }
  insert() { this.mutating = true; return this; }
  upsert() { this.mutating = true; return this; }
  update() { this.mutating = true; return this; }
  delete() { this.mutating = true; return this; }

  eq(c: string, v: unknown) { this.filters.push((r) => same(get(r, c), v)); return this; }
  neq(c: string, v: unknown) { this.filters.push((r) => !same(get(r, c), v)); return this; }
  gt(c: string, v: unknown) { this.filters.push((r) => cmp(get(r, c), v) > 0); return this; }
  gte(c: string, v: unknown) { this.filters.push((r) => cmp(get(r, c), v) >= 0); return this; }
  lt(c: string, v: unknown) { this.filters.push((r) => cmp(get(r, c), v) < 0); return this; }
  lte(c: string, v: unknown) { this.filters.push((r) => cmp(get(r, c), v) <= 0); return this; }
  in(c: string, vs: unknown[]) { this.filters.push((r) => vs.some((v) => same(get(r, c), v))); return this; }
  is(c: string, v: unknown) { this.filters.push((r) => (v === null ? get(r, c) == null : get(r, c) === v)); return this; }
  like(c: string, p: string) { this.filters.push((r) => opMatch(get(r, c), "like", p)); return this; }
  ilike(c: string, p: string) { this.filters.push((r) => opMatch(get(r, c), "ilike", p)); return this; }
  match(o: Row) { for (const [k, v] of Object.entries(o)) this.eq(k, v); return this; }
  filter(c: string, op: string, v: unknown) { this.filters.push((r) => opMatch(get(r, c), op, String(v))); return this; }
  not(c: string, op: string, v: unknown) { this.filters.push((r) => !opMatch(get(r, c), op, String(v))); return this; }
  or(expr: string) {
    const parts = splitTop(expr).map((p) => { const [c, op, ...rest] = p.split("."); return { c, op, arg: rest.join(".") }; });
    this.filters.push((r) => parts.some((p) => opMatch(get(r, p.c), p.op, p.arg)));
    return this;
  }
  order(col: string, o?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.orders.push({ col, asc: o?.ascending ?? true, nullsFirst: o?.nullsFirst ?? !(o?.ascending ?? true) });
    return this;
  }
  limit(n: number) { this.lim = n; return this; }
  range(a: number, b: number) { this.rng = [a, b]; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }
  returns() { return this; }
  abortSignal() { return this; }

  private run(): Result {
    if (this.mutating) return { data: null, error: DEMO_ERROR, count: null };
    const sel = parseSelect(this.sel);
    const base = this.data.tables[this.table] ?? [];
    // embed first (so filters on embedded columns work), then filter / sort / page, then project
    let rows = embedRows(this.table, base, sel, this.data).filter((r) => this.filters.every((f) => f(r)));
    for (const o of [...this.orders].reverse()) {
      rows = [...rows].sort((a, b) => {
        const va = get(a, o.col), vb = get(b, o.col);
        if (va == null || vb == null) return va == null && vb == null ? 0 : (va == null) === o.nullsFirst ? -1 : 1;
        return o.asc ? cmp(va, vb) : -cmp(va, vb);
      });
    }
    const count = this.countOpt ? rows.length : null;
    if (this.rng) rows = rows.slice(this.rng[0], this.rng[1] + 1);
    if (this.lim !== undefined) rows = rows.slice(0, this.lim);
    const out = project(this.table, rows.map((r) => {
      const plain: Row = { ...r };
      for (const e of sel.embeds) delete plain[e.as];
      return plain;
    }), sel, this.data);
    if (this.head) return { data: null, error: null, count };
    if (this.mode === "single") {
      return out.length === 1 ? { data: out[0], error: null, count } : { data: null, error: { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116" }, count };
    }
    if (this.mode === "maybe") {
      return out.length <= 1 ? { data: out[0] ?? null, error: null, count } : { data: null, error: { message: "Multiple rows returned", code: "PGRST116" }, count };
    }
    return { data: out, error: null, count };
  }
  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.run()).then(ok, bad);
  }
}

const KEYED_RPC: Record<string, string> = {
  can_edit_farmer: "p_farmer_id", farmer_sensitive_present: "p_farmer_id",
  trace_batch_upstream: "p_batch_id", trace_harvest_downstream: "p_harvest_id",
};
const NOOP_RPC = new Set(["record_qr_scan", "log_qr_event"]);

/** Creates the demo client. `store` is null for anonymous (public page) use. */
export function createDemoClient(store: DemoSessionStore) {
  const current = () => {
    const uid = store?.get();
    const user = uid ? DATA.users.find((u) => u.id === uid) : undefined;
    return { user, data: (user && DATA.roles[user.id]) || EMPTY };
  };
  const sessionOf = (u?: { id: string; email: string }) => (u ? { user: { id: u.id, email: u.email }, access_token: "demo" } : null);

  const rpc = (name: string, args: Row = {}) => {
    const { data } = current();
    const res = (): Result => {
      if (name === "get_public_trace") return { data: DATA.public_trace[String(args.p_token)] ?? { found: false }, error: null };
      if (NOOP_RPC.has(name)) return { data: null, error: null };
      if (KEYED_RPC[name]) {
        const hit = (data.rpc[name] as Record<string, { data?: unknown; error?: string }> | undefined)?.[String(args[KEYED_RPC[name]])];
        return hit ? { data: hit.data ?? null, error: hit.error ? { message: hit.error } : null } : { data: null, error: null };
      }
      const hit = data.rpc[name] as { data?: unknown; error?: string } | undefined;
      if (hit) return { data: hit.data ?? null, error: hit.error ? { message: hit.error } : null };
      return { data: null, error: DEMO_ERROR };
    };
    return { then: (ok?: (v: Result) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve().then(res).then(ok, bad), single: () => ({ then: (ok?: (v: Result) => unknown) => Promise.resolve().then(res).then(ok) }) };
  };

  const setUser = (u?: { id: string; email: string }) => {
    store?.set(u?.id ?? null);
    listeners.forEach((l) => l(u ? "SIGNED_IN" : "SIGNED_OUT", sessionOf(u)));
  };

  const auth = {
    async getClaims() { const { user } = current(); return user ? { data: { claims: { sub: user.id, email: user.email } }, error: null } : { data: null, error: null }; },
    async getUser() { const { user } = current(); return { data: { user: user ? { id: user.id, email: user.email } : null }, error: null }; },
    async getSession() { return { data: { session: sessionOf(current().user) }, error: null }; },
    onAuthStateChange(cb: AuthListener) {
      listeners.add(cb);
      return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
    },
    startAutoRefresh() {},
    stopAutoRefresh() {},
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      const u = DATA.users.find((x) => x.email?.toLowerCase() === email.trim().toLowerCase());
      if (!u || password !== DEMO_PASSWORD) return { data: { user: null, session: null }, error: { message: "Invalid login credentials" } };
      setUser(u);
      return { data: { user: { id: u.id, email: u.email }, session: {} }, error: null };
    },
    async signOut() { setUser(undefined); return { error: null }; },
    async signUp() { return { data: null, error: DEMO_ERROR }; },
    async resetPasswordForEmail() { return { data: null, error: DEMO_ERROR }; },
    async updateUser() { return { data: null, error: DEMO_ERROR }; },
    async verifyOtp() { return { data: null, error: DEMO_ERROR }; },
    async exchangeCodeForSession() { return { data: null, error: DEMO_ERROR }; },
    admin: {
      async inviteUserByEmail() { return { data: null, error: DEMO_ERROR }; },
      async createUser() { return { data: null, error: DEMO_ERROR }; },
      async deleteUser() { return { data: null, error: DEMO_ERROR }; },
    },
  };

  const storage = {
    from: () => ({
      async createSignedUrl() { return { data: null, error: DEMO_ERROR }; },
      async createSignedUrls(paths: string[]) { return { data: paths.map((p) => ({ path: p, signedUrl: null, error: "demo" })), error: null }; },
      async upload() { return { data: null, error: DEMO_ERROR }; },
      async remove() { return { data: null, error: DEMO_ERROR }; },
      getPublicUrl(p: string) { return { data: { publicUrl: `/demo-missing/${p}` } }; },
    }),
  };

  const from = (t: string) => new DemoQuery(t, current().data);
  return { from, rpc, auth, storage, schema: () => ({ from, rpc }) };
}
