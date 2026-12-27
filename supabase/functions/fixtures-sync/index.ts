// fixtures-sync — fills Msimamizi → Burudani (entertainment_items) with the big matches of the next 30 days,
// so the customer "Burudani" page and the home banner show them without typing.
// Source: football-data.org (free plan: Premier League, Champions League, La Liga, Bundesliga, World Cup; fixtures only, 10 calls/min).
// The API key stays a Supabase secret — never in the website or the phone:
//   FOOTBALL_DATA_KEY   (free token from football-data.org).  SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY are automatic.
// Verify JWT: OFF (the owner's "Sync now" is checked as admin here; the scheduled run only reads public fixtures and is throttled to once per 30 min).
// Tanzanian league games are NOT in any free feed — add those with Quick Add in Msimamizi → Burudani.
type Env = Record<string, string | undefined>;
export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "content-type": "application/json" } });

export interface Deps { env: Env; fetch: typeof fetch; now: () => Date }
export interface FdMatch {
  id: number; utcDate: string; status?: string; matchday?: number | null; stage?: string;
  competition?: { code?: string; name?: string };
  homeTeam?: { name?: string; shortName?: string; tla?: string };
  awayTeam?: { name?: string; shortName?: string; tla?: string };
}
export interface Item { source_key: string; title: string; details: string; starts_at: string }

export const COMPETITIONS = ["PL", "CL", "PD", "BL1", "WC"];
const ENG6 = ["ARS", "MCI", "LIV", "MUN", "CHE", "TOT"];
// Which matches are "big" for the customers of the restaurant. Edit these lists to change what shows.
const BIG: Record<string, string[] | "all"> = {
  PL: ENG6,
  CL: [...ENG6, "RMA", "BAR", "FCB", "PSG", "INT", "MIL", "JUV", "BVB"],
  PD: ["RMA", "BAR"],
  BL1: ["FCB", "BVB", "B04"],
  WC: "all",
};
const LEAGUE_STAGES = ["LEAGUE_STAGE", "GROUP_STAGE", "REGULAR_SEASON"];

// Pure: keep only the big, upcoming matches and turn them into rows.
export function planItems(code: string, matches: FdMatch[], nowMs: number): Item[] {
  const rule = BIG[code]; if (!rule) return [];
  const out: Item[] = [];
  for (const m of matches || []) {
    if (!m || !m.id || !m.utcDate) continue;
    const t = new Date(m.utcDate).getTime(); if (isNaN(t)) continue;
    const st = String(m.status || "");
    if (st === "CANCELLED" || st === "FINISHED" || st === "AWARDED") continue;
    if (t < nowMs - 3 * 36e5) continue;
    const h = m.homeTeam || {}, a = m.awayTeam || {};
    const hn = h.shortName || h.name, an = a.shortName || a.name; if (!hn || !an) continue;   // teams not decided yet (knockout placeholders)
    if (rule !== "all") {
      const knockout = code === "CL" && m.stage && !LEAGUE_STAGES.includes(m.stage);
      if (!knockout && !(rule.includes(String(h.tla)) || rule.includes(String(a.tla)))) continue;
    }
    const comp = (m.competition && m.competition.name) || code;
    const bits = [comp];
    if (m.stage && !LEAGUE_STAGES.includes(m.stage)) bits.push(m.stage.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()));
    else if (m.matchday) bits.push("Matchday " + m.matchday);
    if (st === "POSTPONED" || st === "SUSPENDED") bits.push("⚠ Imeahirishwa / Postponed");
    out.push({ source_key: "fd:" + m.id, title: (hn + " vs " + an).slice(0, 140), details: bits.join(" · "), starts_at: new Date(t).toISOString() });
  }
  return out;
}

async function sbReq(deps: Deps, path: string, init: RequestInit = {}) {
  const k = deps.env.SUPABASE_SERVICE_ROLE_KEY!;
  return deps.fetch(deps.env.SUPABASE_URL! + path, { ...init, headers: { apikey: k, authorization: "Bearer " + k, "content-type": "application/json", ...(init.headers || {}) } });
}
async function isAdmin(deps: Deps, jwt: string): Promise<boolean> {
  try {
    const anon = deps.env.SUPABASE_ANON_KEY!;
    const u = await deps.fetch(deps.env.SUPABASE_URL! + "/auth/v1/user", { headers: { apikey: anon, authorization: "Bearer " + jwt } }); if (!u.ok) return false;
    const r = await deps.fetch(deps.env.SUPABASE_URL! + "/rest/v1/rpc/is_admin", { method: "POST", body: "{}", headers: { apikey: anon, authorization: "Bearer " + jwt, "content-type": "application/json" } });
    return r.ok && (await r.json()) === true;
  } catch { return false; }
}
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const env = deps.env;
  let body: any = {}; try { body = await req.json(); } catch { /* cron may send an empty body */ }
  const action = String(body.action || "run");
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const admin = action === "run" ? false : (!!jwt && (await isAdmin(deps, jwt)));
  if (action !== "run" && !admin) return json({ error: "not_admin" }, 403);
  const key = env.FOOTBALL_DATA_KEY;
  if (action === "status") {
    const r = await sbReq(deps, "/rest/v1/fixtures_sync?select=*&id=eq.main");
    return json({ ok: true, configured: !!key, last: r.ok ? ((await r.json())[0] || null) : null, tableOk: r.ok });
  }
  if (!key) return json({ ok: false, error: "no_key" }, 400);
  const nowD = deps.now(), now = nowD.getTime();
  // Throttle the scheduled run (the owner's button is always allowed).
  if (action === "run") {
    try {
      const r = await sbReq(deps, "/rest/v1/fixtures_sync?select=at,ok&id=eq.main");
      const row = r.ok ? (await r.json())[0] : null;
      if (row && row.ok && now - new Date(row.at).getTime() < 30 * 60e3) return json({ ok: true, skipped: true });
    } catch { /* no throttle row yet */ }
  }
  const from = ymd(new Date(now - 864e5)), to = ymd(new Date(now + 30 * 864e5));
  const items: Item[] = []; const problems: string[] = [];
  for (const code of COMPETITIONS) {
    try {
      const r = await deps.fetch("https://api.football-data.org/v4/competitions/" + code + "/matches?dateFrom=" + from + "&dateTo=" + to, { headers: { "X-Auth-Token": key } });
      if (!r.ok) { problems.push(code + ":" + r.status); continue; }
      const j: any = await r.json();
      items.push(...planItems(code, j.matches || [], now));
    } catch (_e) { problems.push(code + ":net"); }
  }
  let added = 0, updated = 0, failed = "";
  if (items.length || problems.length < COMPETITIONS.length) {
    const er = await sbReq(deps, "/rest/v1/entertainment_items?select=id,source_key,title,details,starts_at&source_key=not.is.null&limit=3000");
    if (!er.ok) failed = "items_" + er.status + (er.status === 400 ? "_run_sql" : "");
    else {
      const have = new Map<string, any>(((await er.json()) as any[]).map((x) => [x.source_key, x]));
      const fresh: any[] = [];
      for (const it of items) {
        const ex = have.get(it.source_key);
        if (!ex) { fresh.push({ kind: "sports", ...it, active: true, sort: 50 }); continue; }
        if (new Date(ex.starts_at).getTime() !== new Date(it.starts_at).getTime() || ex.title !== it.title || ex.details !== it.details) {
          const pr = await sbReq(deps, "/rest/v1/entertainment_items?id=eq." + ex.id, { method: "PATCH", body: JSON.stringify({ title: it.title, details: it.details, starts_at: it.starts_at }) });
          if (pr.ok) updated++; else failed = "patch_" + pr.status;
        }
      }
      if (fresh.length) {
        const ir = await sbReq(deps, "/rest/v1/entertainment_items", { method: "POST", body: JSON.stringify(fresh) });
        if (ir.ok) added = fresh.length; else failed = "insert_" + ir.status;
      }
    }
  }
  const err = [failed, problems.length ? "feed " + problems.join(",") : ""].filter(Boolean).join(" · ");
  const ok = !failed && problems.length < COMPETITIONS.length;
  try {
    await sbReq(deps, "/rest/v1/fixtures_sync?on_conflict=id", { method: "POST", headers: { prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ id: "main", at: nowD.toISOString(), ok, added, updated, error: err || null }) });
  } catch { /* status table missing: sync still worked */ }
  return json({ ok, found: items.length, added, updated, error: err || null }, ok ? 200 : 502);
}

const D: any = (globalThis as any).Deno;
if (D && D.serve && D.env && typeof D.env.get === "function") {
  D.serve((req: Request) => handle(req, {
    env: new Proxy({}, { get: (_t, k: string) => D.env.get(k) }) as Env,
    fetch: (u: any, i: any) => fetch(u, i),
    now: () => new Date(),
  }));
}
