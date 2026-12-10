// read-notes — reads a PHOTO of the day's handwritten sales page, a purchase note, or a bank deposit slip
// and returns plain structured JSON. Admin only (same sign-in check as ask-advisor). Key stays a Supabase secret.
// Uses whichever of OPENAI_API_KEY (ChatGPT), GEMINI_API_KEY, ANTHROPIC_API_KEY exists, in that order; falls through on failure.
// Optional: READ_PROVIDER (openai|gemini|claude), MODEL_OPENAI, MODEL_GEMINI, MODEL_CLAUDE, READ_DAILY_CAP (default 60 photos/day)
type Env = Record<string, string | undefined>;
export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "content-type": "application/json" } });
export interface Deps { env: Env; fetch: typeof fetch; now: () => Date }

const SALES = `You read a photo of a handwritten page from a Tanzanian restaurant's sales exercise book (Swahili, some English). Return ONLY one JSON object, no markdown:
{"kind":"sales","date":"YYYY-MM-DD or empty","lines":[{"name":"as written","qty":number,"unit_price":number or 0,"amount":number}],"spending":[{"desc":"as written","amount":number}],"written_total":number or 0,"lipa":number or 0,"mkononi":number or 0,"notes":"anything unclear, short"}
Rules: one entry per written sale line; qty is the count (default 1); unit_price is price per one; amount is the line total in TZS; numbers have no commas. Keep the staff's own spelling in name. Drinks "toti" stay in the name. Money paid out (matumizi, ununuzi) goes in spending, not lines. If a number is unreadable use 0 and mention it in notes. "lipa" = customers who paid by mobile money / card (Lipa Namba); "mkononi" = cash in hand. Page layouts vary: section headings (CHAKULA, VINYWAJI, BIA, Pombe kali) and subtotal rows ("Jumla ya ...") are NOT sale lines — never return them as lines, but a heading row that itself carries only an amount (e.g. "Pombe kali 4,000" with no qty) IS one line with qty 1 and that amount. A line with an amount but no qty/price: qty 1, unit_price = amount. Quantities may be fractions like 4½ (write 4.5). "Matumizi ya Ziada" = extra spending lines. "Jumla ya Mauzo ya Siku" is written_total. "Kiasi Kilichobaki" (money left after spending) goes in notes as text. Never invent lines. Dates in Dec 2026 style like 7/12 mean 2026-12-07.`;
const BUY = `You read a photo of a handwritten purchase / shopping (manunuzi) note from a Tanzanian restaurant. Return ONLY JSON: {"kind":"buying","date":"YYYY-MM-DD or empty","spending":[{"desc":"item as written","amount":number}],"written_total":number or 0,"notes":"short"}. amount is TZS total for that line, no commas. Never invent lines.`;
const RECEIPT = `You read a photo of a Tanzanian bank deposit slip or receipt. Return ONLY JSON: {"kind":"receipt","date":"YYYY-MM-DD or empty","amount":number,"bank":"bank name","depositor":"name on slip","reference":"slip/transaction number","notes":"short"}. amount is TZS, no commas. If unreadable use 0/empty.`;

async function sb(deps: Deps, jwt: string, path: string, init: RequestInit = {}) {
  return deps.fetch(deps.env.SUPABASE_URL! + path, { ...init, headers: { apikey: deps.env.SUPABASE_ANON_KEY!, authorization: "Bearer " + jwt, "content-type": "application/json", ...(init.headers || {}) } });
}
async function isAdmin(deps: Deps, jwt: string): Promise<boolean> {
  try {
    const u = await sb(deps, jwt, "/auth/v1/user"); if (!u.ok) return false;
    const r = await sb(deps, jwt, "/rest/v1/rpc/is_admin", { method: "POST", body: "{}" }); if (!r.ok) return false;
    return (await r.json()) === true;
  } catch { return false; }
}
const used: Record<string, number> = {};

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "unauthorized" }, 401);
  if (!(await isAdmin(deps, jwt))) return json({ error: "not_admin" }, 403);
  let body: any; try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const env = deps.env;
  const have = { openai: !!env.OPENAI_API_KEY, gemini: !!env.GEMINI_API_KEY, claude: !!env.ANTHROPIC_API_KEY };
  // Order: READ_PROVIDER first if set, then ChatGPT, Gemini, Claude — whichever keys exist. A failure falls through to the next one.
  const want = String(env.READ_PROVIDER || "").toLowerCase();
  const order = ([want, "openai", "gemini", "claude"].filter((p, i, a) => p && a.indexOf(p) === i) as Array<"openai" | "gemini" | "claude">).filter((p) => (have as any)[p]);
  if (body.action === "status") return json({ ok: true, configured: order });
  if (!order.length) return json({ error: "no_key" }, 400);
  const kind = body.kind === "receipt" ? "receipt" : body.kind === "buying" ? "buying" : "sales";
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(String(body.image || ""));
  if (!m) return json({ error: "bad_image" }, 400);
  if (m[2].length > 2_000_000) return json({ error: "too_big" }, 413);
  const day = deps.now().toISOString().slice(0, 10);
  const cap = parseInt(env.READ_DAILY_CAP || "60", 10) || 60;
  if ((used[day] || 0) >= cap) return json({ error: "cap", cap }, 429);
  used[day] = (used[day] || 0) + 1;
  const sys = kind === "receipt" ? RECEIPT : kind === "buying" ? BUY : SALES;
  const hint = "Read this page. Hint date: " + String(body.date || "");
  const dataUrl = "data:" + m[1] + ";base64," + m[2];
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 55000);
  const post = (url: string, headers: Record<string, string>, payload: unknown) => deps.fetch(url, { method: "POST", signal: ac.signal, headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(payload) });
  const errDetail = async (r: Response) => { try { const ej: any = await r.json(); return String(ej?.error?.message || ej?.error?.type || ej?.error || "").slice(0, 200); } catch { return ""; } };
  type Out = { ok: true; text: string } | { ok: false; status: number; detail: string };

  async function viaOpenAI(): Promise<Out> {
    let last: Out = { ok: false, status: 0, detail: "" };
    for (const model of [env.MODEL_OPENAI, "gpt-5", "gpt-4o"].filter(Boolean) as string[]) {
      const r = await post("https://api.openai.com/v1/chat/completions", { authorization: "Bearer " + env.OPENAI_API_KEY! }, {
        model, max_completion_tokens: 4000, response_format: { type: "json_object" },
        messages: [{ role: "system", content: sys }, { role: "user", content: [{ type: "text", text: hint }, { type: "image_url", image_url: { url: dataUrl } }] }],
      });
      if (r.ok) { const j: any = await r.json(); return { ok: true, text: String(j?.choices?.[0]?.message?.content || "") }; }
      last = { ok: false, status: r.status, detail: await errDetail(r) };
      if (r.status !== 404 && r.status !== 400) break;   // only a wrong model name is worth trying the next model
    }
    return last;
  }
  async function viaGemini(): Promise<Out> {
    let last: Out = { ok: false, status: 0, detail: "" };
    for (const model of [env.MODEL_GEMINI, "gemini-2.5-flash", "gemini-2.0-flash"].filter(Boolean) as string[]) {
      const r = await post("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY!), {}, {
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: "user", parts: [{ text: hint }, { inline_data: { mime_type: m![1], data: m![2] } }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 4000 },
      });
      if (r.ok) { const j: any = await r.json(); return { ok: true, text: String(j?.candidates?.[0]?.content?.parts?.map((x: any) => x.text || "").join("") || "") }; }
      last = { ok: false, status: r.status, detail: await errDetail(r) };
      if (r.status !== 404 && r.status !== 400) break;
    }
    return last;
  }
  async function viaClaude(): Promise<Out> {
    const call = (model: string) => post("https://api.anthropic.com/v1/messages", { "x-api-key": env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" }, {
      model, max_tokens: 3000, system: sys,
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: m![1], data: m![2] } }, { type: "text", text: hint }] }],
    });
    let model = env.MODEL_CLAUDE || "claude-sonnet-5-5";
    let r = await call(model);
    if (r.status === 404 || r.status === 400) {
      try {
        const lr = await deps.fetch("https://api.anthropic.com/v1/models?limit=100", { headers: { "x-api-key": env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" } });
        const lj: any = lr.ok ? await lr.json() : null;
        const ids: string[] = (lj?.data || []).map((x: any) => String(x.id)).filter((x: string) => /sonnet/i.test(x));
        if (ids.length && ids[0] !== model) { model = ids[0]; r = await call(model); }
      } catch { /* keep first answer */ }
    }
    if (!r.ok) return { ok: false, status: r.status, detail: await errDetail(r) };
    const j: any = await r.json();
    return { ok: true, text: String(j?.content?.[0]?.text || "") };
  }

  try {
    let fail = { status: 0, detail: "", via: "" };
    for (const p of order) {
      let o: Out;
      try { o = p === "openai" ? await viaOpenAI() : p === "gemini" ? await viaGemini() : await viaClaude(); }
      catch (e) { o = { ok: false, status: 0, detail: String((e as any)?.message || e).slice(0, 120) }; }
      if (!o.ok) { fail = { status: o.status, detail: o.detail, via: p }; continue; }
      const txt = o.text, a = txt.indexOf("{"), b = txt.lastIndexOf("}");
      if (a < 0 || b < a) { fail = { status: 0, detail: "unreadable", via: p }; continue; }
      try { return json({ ok: true, via: p, result: JSON.parse(txt.slice(a, b + 1)) }); } catch { fail = { status: 0, detail: "unreadable", via: p }; }
    }
    if (fail.detail === "unreadable") return json({ error: "unreadable", via: fail.via }, 422);
    return json({ error: "reader_failed", status: fail.status, detail: fail.via + ": " + fail.detail }, 502);
  } finally { clearTimeout(t); }
}

const D: any = (globalThis as any).Deno;
if (D && D.serve && D.env && typeof D.env.get === "function") {
  D.serve((req: Request) => handle(req, {
    env: new Proxy({}, { get: (_t, k: string) => D.env.get(k) }) as Env,
    fetch: (u: any, i: any) => fetch(u, i),
    now: () => new Date(),
  }));
}
