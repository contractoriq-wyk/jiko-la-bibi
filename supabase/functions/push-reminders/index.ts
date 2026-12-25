// push-reminders — sends phone (web push) alerts: break reminders to staff, "forgot to clock out" to staff + owner.
// Runs every 10 minutes from a Supabase scheduled job (see push_setup.sql). Keys stay Supabase secrets:
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (e.g. mailto:you@example.com). SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are automatic.
// Verify JWT: OFF (this function checks admin itself for test/status, and the cron run is safe to repeat: each alert is sent once).
type Env = Record<string, string | undefined>;
export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "content-type": "application/json" } });

export interface Row { id?: string | number; staff_id: string | number; staff_name?: string; action: string; at: string; status?: string }
export interface Brk { staff_id: string | number; started_at: string; ended_at?: string | null }
export interface Msg { key: string; to: "staff" | "owner"; staff_id: string; title: string; body: string; url: string; tag: string }
export interface Sub { id?: number; role: string; staff_id?: string | null; endpoint: string; p256dh: string; auth: string }
export interface Deps { env: Env; fetch: typeof fetch; now: () => Date; send: (sub: Sub, payload: unknown) => Promise<number> }

const H = 36e5;
export function shortName(n: string): string {
  const p = String(n || "").trim().split(/\s+/).filter(Boolean);
  return p.length < 2 ? (p[0] || "") : p[0] + " " + p[p.length - 1].charAt(0).toUpperCase() + ".";
}

// Pure: which alerts are due right now. rows = attendance_log (not rejected), any order.
export function planReminders(nowMs: number, rows: Row[], breaks: Brk[], breakMin = 30, remote: Set<string> = new Set()): Msg[] {
  const by: Record<string, Row[]> = {};
  rows.forEach((r) => { (by[String(r.staff_id)] = by[String(r.staff_id)] || []).push(r); });
  const out: Msg[] = [];
  const bm = breakMin > 0 ? breakMin : 30;
  Object.entries(by).forEach(([sid, list]) => {
    list.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    let cur: Row | null = null;
    list.forEach((r) => { if (r.action === "in") cur = r; else cur = null; });
    if (!cur) return;
    const inAt = (cur as Row).at, inMs = new Date(inAt).getTime();
    const h = (nowMs - inMs) / H;
    if (!(h > 0) || h > 40) return;
    const name = shortName((cur as Row).staff_name || "");
    let taken = 0, onBreak = false;
    breaks.filter((b) => String(b.staff_id) === sid && new Date(b.started_at).getTime() >= inMs - 6e4).forEach((b) => {
      const s = new Date(b.started_at).getTime(), e = b.ended_at ? new Date(b.ended_at).getTime() : nowMs;
      if (!b.ended_at) onBreak = true;
      taken += Math.max(0, (e - s) / 6e4);
    });
    const req = Math.floor(h / 6) * bm;
    const k = (p: string) => p + ":" + sid + ":" + inAt;
    const hh = (Math.round(h * 10) / 10).toFixed(1);
    if (!onBreak && h < 12) {
      if (h >= 5.5 && h < 6 && taken === 0) out.push({ key: k("brk1"), to: "staff", staff_id: sid, tag: "brk", url: "/kazi",
        title: "☕ Karibu saa 6 kazini / Nearly 6 hours on duty", body: "Chukua mapumziko ya dakika " + bm + " ndani ya saa 6. Fungua kazi → bonyeza MAPUMZIKO. / Take your " + bm + "-min break soon." });
      if (h >= 6 && h < 8 && taken < req) out.push({ key: k("brk2"), to: "staff", staff_id: sid, tag: "brk", url: "/kazi",
        title: "⚠️ Saa " + hh + " kazini — chukua mapumziko / Take your break", body: "Umefika saa 6 bila mapumziko kamili. Chukua dakika " + bm + " sasa. / You passed 6 hours without a full break — take " + bm + " min now." });
      if (h >= 8 && taken < req) {
        out.push({ key: k("brk3"), to: "staff", staff_id: sid, tag: "brk", url: "/kazi",
          title: "🚨 Saa " + hh + " bila mapumziko / " + hh + " h without a break", body: "Chukua mapumziko SASA (dakika " + bm + "). Mmiliki ameambiwa. / Take your break NOW — the owner was told." });
        if (!remote.has(sid)) out.push({ key: k("brk3o"), to: "owner", staff_id: sid, tag: "brk-o", url: "/",
          title: "🚨 " + name + ": saa " + hh + " bila mapumziko", body: name + " ana saa " + hh + " kazini bila mapumziko kamili (anatakiwa dak " + req + "). / " + name + " is " + hh + " h in without the full break." });
      }
    }
    if (h >= 12 && h <= 30) out.push({ key: k("fog12"), to: "staff", staff_id: sid, tag: "fog", url: "/kazi",
      title: "🕘 Umesahau kutoka? / Forgot to clock out?", body: "Umekuwa kwenye mfumo saa " + hh + ". Kama umemaliza kazi, bonyeza TOKA kwenye jikolabibijjj.com/kazi. / You have been clocked in for " + hh + " h — tap CLOCK OUT if you are done." });
    if (h >= 12 && !remote.has(sid)) out.push({ key: k("fogo12"), to: "owner", staff_id: sid, tag: "fog-o", url: "/",
      title: "⚠️ " + name + " bado hajatoka — saa " + hh, body: "Hajabonyeza TOKA kwa saa " + hh + ". Fungua Msimamizi → Mahudhurio uweke saa ya kutoka. / Still clocked in after " + hh + " h — open Mahudhurio to fix." });
  });
  return out;
}

// ── Nightly summary (owner only): one alert after closing with the day's sales, costs, profit, Wakala and inbox. ──
// Dar es Salaam is UTC+3 all year. Closing is 23:00, so the alert is due from 23:30 until 04:00 (after midnight it still reports the day that just ended).
export function nightlyDay(nowMs: number): string | null {
  const d = new Date(nowMs + 3 * H), h = d.getUTCHours(), m = d.getUTCMinutes();
  if (h < 4) return new Date(nowMs + 3 * H - 24 * H).toISOString().slice(0, 10);
  if (h === 23 && m >= 30) return d.toISOString().slice(0, 10);
  return null;
}
export interface Nightly { sales: number[]; costs: number[]; inbox: number; wakala: null | { entries: { day: string; kind: string; amount: number }[]; counts: Record<string, any>[] } }
const tz = (n: number) => "TZS " + Math.round(Math.abs(n)).toLocaleString("en-US");
export function buildNightly(day: string, d: Nightly): Msg {
  const gross = d.sales.reduce((a, b) => a + Number(b || 0), 0), cost = d.costs.reduce((a, b) => a + Number(b || 0), 0), net = gross - cost;
  const bits: string[] = [];
  if (gross > 0) bits.push("Gharama " + tz(cost) + " · " + (net < 0 ? "Hasara " : "Faida ") + tz(net));
  if (d.wakala && (d.wakala.entries.length || d.wakala.counts.length)) {
    const c = d.wakala.counts[0];
    if (!c || c.day !== day) bits.push("⚠️ Wakala: hesabu ya leo haijaingia");
    else {
      const tot = ["cash", "mpesa", "tigo", "airtel", "halo", "bank"].reduce((a, f) => a + Number(c[f] || 0), 0);
      const exp = d.wakala.entries.filter((x) => x.day <= c.day).reduce((a, x) => a + (x.kind === "seed" || x.kind === "commission" ? 1 : -1) * Number(x.amount || 0), 0);
      const diff = Math.round(tot - exp);
      bits.push(diff === 0 ? "Wakala ✅ hesabu inalingana" : diff < 0 ? "🔴 Wakala: upungufu " + tz(diff) : "🟠 Wakala: ziada " + tz(diff));
    }
  }
  if (d.inbox > 0) bits.push("Kikasha: " + d.inbox + " bado");
  if (gross <= 0) return { key: "nightly-" + day, to: "owner", staff_id: "", tag: "nightly", url: "/?open=leo",
    title: "⚠️ Leo: hakuna mauzo yaliyoingizwa / No sales entered",
    body: (bits.length ? bits.join(" · ") + ". " : "") + "Mauzo hayajaingizwa leo. Angalia Kikasha au Ingiza. / No sales were entered today." };
  return { key: "nightly-" + day, to: "owner", staff_id: "", tag: "nightly", url: "/?open=leo",
    title: "🌙 Leo: Mauzo " + tz(gross),
    body: bits.join(" · ") + ". / Sales " + tz(gross) + ", " + (net < 0 ? "loss " : "profit ") + tz(net) + "." };
}
async function nightlyMsg(deps: Deps, nowMs: number): Promise<Msg | null> {
  const day = nightlyDay(nowMs); if (!day) return null;
  const key = "nightly-" + day;
  const dr = await sbReq(deps, "/rest/v1/push_sent?select=key&key=eq." + encodeURIComponent(key));
  if (dr.ok && (await dr.json()).length) return null;                       // already sent tonight
  const fr = await sbReq(deps, "/rest/v1/attendance_settings?select=nightly_on&id=eq.main");   // column may not exist yet: then it is simply ON
  if (fr.ok) { const f: any[] = await fr.json(); if (f[0] && f[0].nightly_on === false) return null; }
  const q = async (path: string) => { const r = await sbReq(deps, path); return r.ok ? await r.json() : null; };
  const [sa, co, we, wc, ib] = await Promise.all([
    q("/rest/v1/sales?select=total_price&sale_date=eq." + day + "&limit=5000"),
    q("/rest/v1/daily_costs?select=amount&cost_date=eq." + day + "&limit=2000"),
    q("/rest/v1/wakala_entries?select=day,kind,amount&limit=3000"),
    q("/rest/v1/wakala_counts?select=day,cash,mpesa,tigo,airtel,halo,bank&order=day.desc&limit=30"),
    q("/rest/v1/sales_inbox?select=id&status=eq.new&limit=500"),
  ]);
  if (!sa) return null;                                                       // cannot read sales: say nothing rather than send a wrong total
  return buildNightly(day, {
    sales: sa.map((x: any) => x.total_price), costs: (co || []).map((x: any) => x.amount), inbox: (ib || []).length,
    wakala: we && wc ? { entries: we, counts: wc } : null,
  });
}

async function sbReq(deps: Deps, path: string, init: RequestInit = {}, key?: string) {
  const k = key || deps.env.SUPABASE_SERVICE_ROLE_KEY!;
  return deps.fetch(deps.env.SUPABASE_URL! + path, { ...init, headers: { apikey: k, authorization: "Bearer " + k, "content-type": "application/json", ...(init.headers || {}) } });
}
async function isAdmin(deps: Deps, jwt: string): Promise<boolean> {
  try {
    const anon = deps.env.SUPABASE_ANON_KEY!;
    const u = await deps.fetch(deps.env.SUPABASE_URL! + "/auth/v1/user", { headers: { apikey: anon, authorization: "Bearer " + jwt } }); if (!u.ok) return false;
    const r = await deps.fetch(deps.env.SUPABASE_URL! + "/rest/v1/rpc/is_admin", { method: "POST", body: "{}", headers: { apikey: anon, authorization: "Bearer " + jwt, "content-type": "application/json" } });
    if (!(r.ok && (await r.json()) === true)) return false;
    // A limited Meneja (manager) login must never manage owner phone alerts (is_manager() missing = not set up = allow).
    const m = await deps.fetch(deps.env.SUPABASE_URL! + "/rest/v1/rpc/is_manager", { method: "POST", body: "{}", headers: { apikey: anon, authorization: "Bearer " + jwt, "content-type": "application/json" } });
    if (m.ok && (await m.json()) === true) return false;
    return true;
  } catch { return false; }
}

async function deliver(deps: Deps, subs: Sub[], payload: unknown): Promise<number> {
  let ok = 0;
  for (const s of subs) {
    let st = 0; try { st = await deps.send(s, payload); } catch { st = 0; }
    if (st >= 200 && st < 300) ok++;
    else if (st === 404 || st === 410) { try { await sbReq(deps, "/rest/v1/push_subs?endpoint=eq." + encodeURIComponent(s.endpoint), { method: "DELETE" }); } catch { /* ignore */ } }
  }
  return ok;
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const env = deps.env;
  let body: any = {}; try { body = await req.json(); } catch { /* cron may send empty body */ }
  const action = String(body.action || "run");
  const configured = !!(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);
  if (action === "key") return configured ? json({ ok: true, publicKey: env.VAPID_PUBLIC_KEY }) : json({ ok: false, error: "no_vapid" }, 400);
  if (action === "test" || action === "status" || action === "genkeys") {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!jwt || !(await isAdmin(deps, jwt))) return json({ error: "not_admin" }, 403);
    if (action === "status") return json({ ok: true, configured });
    if (action === "genkeys") { // owner-only helper: makes a fresh key pair to paste into Supabase secrets (never stored here)
      if (configured) return json({ ok: false, error: "already_configured" }, 400);
      const kp: any = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      const jwk: any = await crypto.subtle.exportKey("jwk", kp.privateKey);
      const b = (x: string) => { const r = atob(x.replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
      const u = (a: Uint8Array) => btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      const pub = new Uint8Array(65); pub[0] = 4; pub.set(b(jwk.x), 1); pub.set(b(jwk.y), 33);
      return json({ ok: true, publicKey: u(pub), privateKey: jwk.d });
    }
    if (!configured) return json({ ok: false, error: "no_vapid" }, 400);
    const r = await sbReq(deps, "/rest/v1/push_subs?select=*&role=eq.owner"); const subs: Sub[] = r.ok ? await r.json() : [];
    const sent = await deliver(deps, subs, { title: "✅ Jaribio la arifa / Alert test", body: "Arifa zinafanya kazi kwenye simu hii. / Alerts work on this phone.", tag: "test", url: "/" });
    return json({ ok: true, owners: subs.length, sent });
  }
  if (!configured) return json({ ok: false, error: "no_vapid" }, 400);
  // ── cron run ──
  const now = deps.now().getTime();
  const since = new Date(now - 41 * H).toISOString();
  const [lr, br, sr, rr] = await Promise.all([
    sbReq(deps, "/rest/v1/attendance_log?select=id,staff_id,staff_name,action,at,status&status=neq.rejected&at=gte." + encodeURIComponent(since) + "&order=at.asc&limit=3000"),
    sbReq(deps, "/rest/v1/attendance_breaks?select=staff_id,started_at,ended_at&started_at=gte." + encodeURIComponent(since) + "&limit=3000"),
    sbReq(deps, "/rest/v1/attendance_settings?select=break_minutes&id=eq.main"),
    sbReq(deps, "/rest/v1/staff_members?select=id&remote_ok=eq.true").catch(() => null),
  ]);
  if (!lr.ok) return json({ ok: false, error: "log_" + lr.status }, 500);
  const rows: Row[] = await lr.json(); const breaks: Brk[] = br.ok ? await br.json() : []; const st: any[] = sr.ok ? await sr.json() : [];
  // Remote staff (remote_ok) work on US time, so the owner is not told "forgot to clock out" / "no break" for them. If the column is missing, nothing is skipped.
  let remote: Set<string> = new Set();
  try { if (rr && rr.ok) remote = new Set(((await rr.json()) as any[]).map((x) => String(x.id))); } catch (_e) { /* keep empty */ }
  const plan = planReminders(now, rows, breaks, Number(st[0] && st[0].break_minutes) || 30, remote);
  const nm = await nightlyMsg(deps, now); if (nm) plan.push(nm);
  if (!plan.length) return json({ ok: true, due: 0, sent: 0 });
  const keys = plan.map((m) => m.key);
  const dr = await sbReq(deps, "/rest/v1/push_sent?select=key&key=in.(" + keys.map((x) => '"' + x.replace(/"/g, "") + '"').join(",") + ")");
  const done = new Set<string>((dr.ok ? await dr.json() : []).map((x: any) => x.key));
  const pr = await sbReq(deps, "/rest/v1/push_subs?select=*"); const subs: Sub[] = pr.ok ? await pr.json() : [];
  let sent = 0;
  for (const m of plan) {
    if (done.has(m.key)) continue;
    const targets = subs.filter((s) => m.to === "owner" ? s.role === "owner" : (s.role === "staff" && String(s.staff_id) === m.staff_id));
    if (!targets.length) continue; // nobody subscribed yet — try again on the next run
    const n = await deliver(deps, targets, { title: m.title, body: m.body, tag: m.tag, url: m.url });
    if (n > 0) { sent += n; await sbReq(deps, "/rest/v1/push_sent", { method: "POST", headers: { prefer: "resolution=ignore-duplicates" }, body: JSON.stringify({ key: m.key }) }); }
  }
  return json({ ok: true, due: plan.length, sent });
}

const D: any = (globalThis as any).Deno;
if (D && D.serve && D.env && typeof D.env.get === "function") {
  let wp: any = null;
  const send = async (sub: Sub, payload: unknown) => {
    if (!wp) { const m: any = await import("npm:web-push@3.6.7"); wp = m.default || m; wp.setVapidDetails(D.env.get("VAPID_SUBJECT"), D.env.get("VAPID_PUBLIC_KEY"), D.env.get("VAPID_PRIVATE_KEY")); }
    try { const r = await wp.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), { TTL: 3600, urgency: "high" }); return r.statusCode || 201; }
    catch (e: any) { return Number(e && e.statusCode) || 0; }
  };
  D.serve((req: Request) => handle(req, {
    env: new Proxy({}, { get: (_t, k: string) => D.env.get(k) }) as Env,
    fetch: (u: any, i: any) => fetch(u, i),
    now: () => new Date(),
    send,
  }));
}
