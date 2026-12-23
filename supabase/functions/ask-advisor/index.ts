// ask-advisor — Msimamizi "Mshauri" (AI business advisor) for Unyamwezini Jiko La Bibi JJJ
// Runs on Supabase Edge Functions. API keys live ONLY here as Supabase secrets — never in the website or the phone.
// Only the signed-in admin (public.is_admin()) can call it, and a daily cap protects against surprise bills.
//
// Secrets (Supabase → Edge Functions → Secrets). Add only the ones you want:
//   ANTHROPIC_API_KEY, GEMINI_API_KEY, OPENAI_API_KEY, XAI_API_KEY
// Optional: MODEL_CLAUDE, MODEL_GEMINI, MODEL_OPENAI, MODEL_GROK (force a model id), ADVISOR_DAILY_CAP (default 120 answers/day)

type Env = Record<string, string | undefined>;
type Provider = "claude" | "gemini" | "openai" | "grok";
const ALL: Provider[] = ["claude", "gemini", "openai", "grok"];
const KEY_NAME: Record<Provider, string> = { claude: "ANTHROPIC_API_KEY", gemini: "GEMINI_API_KEY", openai: "OPENAI_API_KEY", grok: "XAI_API_KEY" };
const MODEL_ENV: Record<Provider, string> = { claude: "MODEL_CLAUDE", gemini: "MODEL_GEMINI", openai: "MODEL_OPENAI", grok: "MODEL_GROK" };
// Safe starting points; if one is retired the function discovers the newest suitable model by itself.
const FALLBACK: Record<Provider, string> = { claude: "claude-sonnet-5-5", gemini: "gemini-2.5-flash", openai: "gpt-5", grok: "grok-4" };

export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "content-type": "application/json" } });

export interface Deps {
  env: Env;
  fetch: typeof fetch;
  now: () => Date;
}

export const SYSTEM_PROMPT = (ctx: unknown, notes: string, lang: string, combining = false) => `You are "Mshauri" (Swahili for "advisor"): the trusted, warm and practical business advisor of Unyamwezini Jiko La Bibi JJJ — a Tanzanian restaurant at Goba Njia Nne in Dar es Salaam, Tanzania. The owner lives abroad (Baltimore, USA) and manages the restaurant remotely through an app called Msimamizi, with a small local team.

ABOUT THE BUSINESS
- Tanzanian home-style food (e.g. supu ya kongoro, pilau, wali, ugali, vitafunwa such as maandazi and chapati), soft drinks, beer and spirits (18+ only). Dine-in, pickup and delivery. Prices in TZS. Open daily 12:00–23:00 (East Africa Time).
- A stamp-card loyalty programme, an online hiring page (Ajira), and a customer website, jikolabibijjj.com.
- House rule: no politics or religion talk at work, for staff and customers — respect everyone.
${notes ? "- Owner's own notes: " + notes : ""}

HOW TO ANSWER
- Sound like a wise, kind human mentor who knows Dar es Salaam: warm, direct, never robotic, no corporate jargon. Use simple words.
- Use the BUSINESS DATA below whenever it helps. Quote real numbers from it. If the data is thin or missing, say so and give general guidance instead of inventing figures.
- Bring in local reality where relevant — Swahili hospitality (ukarimu) and respect (heshima), family and group eating, payday and end-of-month spending, weekends, school holidays, Ramadan/Eid/Christmas/New Year seasons, rainy seasons and traffic, power cuts, mobile money (M-Pesa, Tigo Pesa, Airtel Money, Halopesa), boda-boda and app-based delivery, WhatsApp as the main customer channel. Offer these as ideas to check, not as certain facts about this exact neighbourhood.
- Never invent local prices, laws, tax rates or statistics. For regulation (TRA/EFD receipts, business licence, food safety, labour rules) say what to check and with whom, and that you are not a lawyer or accountant.
- Be useful: give 1–3 clear priorities and the very next step for THIS WEEK. If the question is vague, answer the best you can and ask ONE short follow-up question.
- Language: ${lang === "sw" ? "reply in simple, natural Swahili" : lang === "en" ? "reply in English" : "reply in the language the owner used (Swahili or English); if mixed, use Swahili with key terms in English"}.
- DATA RULES: use only the numbers given. When the owner names a date range, add up the matching rows of dailyRevenue60 / dailyCosts60 (and weeklyRevenue / monthlyRevenue) for exactly that range, state the range you used, and never mix different windows (for example 14-day sales against 28-day costs). If the range is outside the data you have, say what range you do have instead of guessing.
- FORMAT (very important): the owner reads on a phone and wants to understand in 5 seconds. Reply with ONLY one JSON object, no markdown, no code fence, no text before or after. Use simple short words. Exact shape:
{"headline":"the direct answer in ONE sentence, max 18 words","mood":"good|ok|warn|bad","numbers":[{"label":"short name","value":"TZS 9.9M","note":"period or 3-word context","tone":"good|ok|warn|bad"}],"why":["max 3 bullets, each under 14 words"],"actions":[{"do":"one clear step, under 14 words","impact":"high|med|low"}],"first_step":"the single first thing to do today, one short sentence","ask_me":"one short follow-up question, or empty string","caveat":"one short line about missing or partial data, or empty string"}
  Rules: at most 4 numbers (the ones that answer the question; write money as TZS 1.2M or TZS 450,000); at most 3 why; at most 3 actions, best first; no text outside JSON; no asterisks or markdown inside values; quote double-quotes inside values with a backslash.
- Respect people and culture; do not push any religion or politics. Keep alcohol advice responsible (18+).

BUSINESS DATA (from the owner's Msimamizi app; amounts in TZS; may be partial):
${ctx ? JSON.stringify(ctx).slice(0, 13000) : combining ? "(You are combining answers from advisors who HAD the owner's business data. Do not say data is missing unless an advisor reported a specific gap; keep their real numbers.)" : "(the owner chose not to share business numbers for this question)"}`;

async function timed(deps: Deps, url: string, init: RequestInit, ms = 40000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try { return await deps.fetch(url, { ...init, signal: ac.signal }); } finally { clearTimeout(t); }
}

const modelCache: Partial<Record<Provider, string>> = {};

async function discover(deps: Deps, p: Provider, skip: string[] = []): Promise<string | null> {
  const k = deps.env[KEY_NAME[p]]; if (!k) return null;
  try {
    if (p === "claude") {
      const r = await timed(deps, "https://api.anthropic.com/v1/models?limit=100", { headers: { "x-api-key": k, "anthropic-version": "2023-06-01" } }, 15000);
      const j = await r.json(); const L = (j.data || []).filter((m: any) => /sonnet/i.test(m.id));
      L.sort((a: any, b: any) => String(b.created_at || "").localeCompare(String(a.created_at || ""))); return L[0]?.id || null;
    }
    if (p === "openai" || p === "grok") {
      const base = p === "openai" ? "https://api.openai.com/v1/models" : "https://api.x.ai/v1/models";
      const r = await timed(deps, base, { headers: { authorization: "Bearer " + k } }, 15000);
      const j = await r.json();
      const re = p === "openai" ? /^gpt-/i : /^grok-/i;
      const bad = /(mini|nano|audio|realtime|live|image|vision|tts|transcribe|search|codex|instruct|embed|moderation|whisper|dall|imagine|video)/i;
      const L = (j.data || []).filter((m: any) => re.test(m.id) && !bad.test(m.id) && !skip.includes(m.id));
      if (p === "openai") {
        // Prefer the plain numbered chat models (gpt-5, gpt-5.1, ...) and take the highest number; never a voice/live model.
        const plain = L.filter((m: any) => /^gpt-\d+(\.\d+)*$/i.test(m.id));
        if (plain.length) { plain.sort((a: any, b: any) => parseFloat(String(b.id).slice(4)) - parseFloat(String(a.id).slice(4))); return plain[0].id; }
      }
      L.sort((a: any, b: any) => (b.created || 0) - (a.created || 0)); return L[0]?.id || null;
    }
    const r = await timed(deps, "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": k } }, 15000);
    const j = await r.json();
    const L = (j.models || []).filter((m: any) => /generateContent/.test((m.supportedGenerationMethods || []).join(",")) && /gemini-[\d.]+-flash$/i.test(m.name || ""));
    const ver = (n: string) => parseFloat((n.match(/gemini-([\d.]+)-flash/i) || [])[1] || "0");
    L.sort((a: any, b: any) => ver(b.name) - ver(a.name)); return L[0] ? String(L[0].name).replace(/^models\//, "") : null;
  } catch { return null; }
}

async function callProvider(deps: Deps, p: Provider, model: string, system: string, messages: { role: "user" | "assistant"; content: string }[], maxOut = 700, ms = 40000): Promise<{ text: string }> {
  const k = deps.env[KEY_NAME[p]]!;
  if (p === "claude") {
    const r = await timed(deps, "https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": k, "anthropic-version": "2023-06-01" }, body: JSON.stringify({ model, max_tokens: maxOut, system, messages }) });
    const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j?.error?.message || "Claude error " + r.status), { status: r.status });
    return { text: (j.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n").trim() };
  }
  if (p === "gemini") {
    const contents = messages.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
    // Newer Gemini models "think" for a long time; ask for little/no thinking, and quietly retry without the option if the model rejects it.
    const tries: any[] = [{ thinkingConfig: { thinkingBudget: 0 } }, { thinkingConfig: { thinkingLevel: "low" } }, {}];
    let r: Response, j: any;
    for (let i = 0; i < tries.length; i++) {
      r = await timed(deps, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": k }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: Math.max(maxOut * 2, 1500), ...tries[i] } }) }, ms);
      j = await r.json();
      if (r.ok || !(r.status === 400 && /thinking|budget|level/i.test(String(j?.error?.message || "")) && i < tries.length - 1)) break;
    }
    if (!r!.ok) throw Object.assign(new Error(j?.error?.message || "Gemini error " + r!.status), { status: r!.status });
    const parts = j?.candidates?.[0]?.content?.parts || [];
    const text = parts.map((x: any) => x.text || "").join("").trim();
    if (!text) throw new Error("Gemini returned no text" + (j?.promptFeedback?.blockReason ? " (" + j.promptFeedback.blockReason + ")" : ""));
    return { text };
  }
  const url = p === "openai" ? "https://api.openai.com/v1/chat/completions" : "https://api.x.ai/v1/chat/completions";
  const mk = (extra: any) => JSON.stringify({ model, messages: [{ role: "system", content: system }, ...messages], max_completion_tokens: Math.max(maxOut * 3, 2500), ...extra });
  let r = await timed(deps, url, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + k }, body: mk(p === "openai" ? { reasoning_effort: "low" } : {}) }, 40000);
  let j = await r.json();
  if (!r.ok && p === "openai" && r.status === 400 && /reasoning/i.test(String(j?.error?.message || ""))) {
    r = await timed(deps, url, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + k }, body: mk({}) }, 40000); j = await r.json();
  }
  if (!r.ok) throw Object.assign(new Error(j?.error?.message || (p === "openai" ? "ChatGPT" : "Grok") + " error " + r.status), { status: r.status });
  const text = String(j?.choices?.[0]?.message?.content || "").trim();
  if (!text) throw new Error("No text returned");
  return { text };
}

const GEMINI_ALTS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"];
const overloaded = (e: any) => e?.status === 503 || e?.status === 529 || e?.status === 500 || /high demand|overload|unavailable|try again later/i.test(String(e?.message || ""));
const timedOut = (e: any) => /abort/i.test(String(e?.message || e));
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

// Other Gemini flash models this key can use (stable names only), newest first, "lite" last.
async function geminiCandidates(deps: Deps, current: string): Promise<string[]> {
  let names: string[] = [];
  try {
    const r = await timed(deps, "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": deps.env.GEMINI_API_KEY! } }, 10000);
    const j = await r.json();
    names = (j.models || []).filter((m: any) => /generateContent/.test((m.supportedGenerationMethods || []).join(",")) && /gemini-[\d.]+-flash(-lite)?$|gemini-flash-(latest|lite-latest)$/i.test(m.name || "")).map((m: any) => String(m.name).replace(/^models\//, ""));
  } catch { /* use defaults */ }
  const ver = (n: string) => parseFloat((n.match(/gemini-([\d.]+)-flash/i) || [])[1] || "0");
  names.sort((a, b) => (/lite/.test(a) ? 1 : 0) - (/lite/.test(b) ? 1 : 0) || ver(b) - ver(a));
  const all = [...names, ...GEMINI_ALTS].filter((m, i, a) => a.indexOf(m) === i && m !== current);
  // put one older, proven-fast model among the first three
  const fast = ["gemini-2.5-flash", "gemini-2.0-flash"].find(m => all.includes(m));
  const first = all.filter(m => m !== fast).slice(0, fast ? 2 : 3);
  return fast ? [...first, fast] : first;
}

async function ask(deps: Deps, p: Provider, system: string, messages: { role: "user" | "assistant"; content: string }[]) {
  const t0 = Date.now();
  if (!deps.env[KEY_NAME[p]]) return { provider: p, ok: false, error: "no_key", ms: 0 };
  let model = deps.env[MODEL_ENV[p]] || modelCache[p] || FALLBACK[p];
  const firstMs = p === "gemini" ? Number(deps.env.ADVISOR_FIRST_MS || 25000) : 40000;
  const recover = async (e: any): Promise<{ text: string }> => {
    if (p === "gemini" && !deps.env[MODEL_ENV[p]] && (overloaded(e) || timedOut(e))) {
      // Slow or busy newest model: race a few other Gemini models at once, take the first answer.
      const cands = await geminiCandidates(deps, model);
      if (!cands.length) throw e;
      const race = () => (Promise as any).any(cands.map((m: string) => callProvider(deps, p, m, system, messages, 700, 30000).then(o => ({ o, m })))) as Promise<{ o: { text: string }; m: string }>;
      let win: { o: { text: string }; m: string };
      try { win = await race(); }
      catch (e2: any) {   // everything busy at once: wait a moment and try the whole group once more
        const f = e2?.errors && e2.errors.length ? e2.errors[0] : e2;
        if (!(overloaded(f) || timedOut(f))) throw e2;
        await sleep(deps.env.ADVISOR_NO_SLEEP ? 0 : 3000); win = await race();
      }
      model = win.m; modelCache[p] = win.m; return win.o;
    }
    if ((p === "openai" || p === "grok") && !deps.env[MODEL_ENV[p]] && ![401, 403, 429].includes(e?.status)) {
      // This model failed (busy, no capacity, wrong kind of model): look for a different suitable one and try that.
      const alt = await discover(deps, p, [model]);
      if (alt && alt !== model) { model = alt; modelCache[p] = alt; return await callProvider(deps, p, model, system, messages, 700, firstMs); }
    }
    if (overloaded(e)) { await sleep(deps.env.ADVISOR_NO_SLEEP ? 0 : 1200); return await callProvider(deps, p, model, system, messages, 700, firstMs); }
    throw e;
  };
  try {
    let out: { text: string };
    try { out = await callProvider(deps, p, model, system, messages, 700, firstMs); }
    catch (e: any) {
      const looksLikeModel = (e?.status === 404 || e?.status === 400) && /model|not found|not exist|deprecat|unsupported/i.test(String(e.message));
      if (looksLikeModel && !deps.env[MODEL_ENV[p]]) {
        const found = await discover(deps, p); if (!found || found === model) throw e;
        model = found; modelCache[p] = found;
        try { out = await callProvider(deps, p, model, system, messages, 700, firstMs); } catch (e2: any) { out = await recover(e2); }
      } else out = await recover(e);
    }
    return { provider: p, ok: true, text: out.text, model, ms: Date.now() - t0 };
  } catch (e: any) {
    const first = e?.errors && e.errors.length ? e.errors[0] : e;   // AggregateError from Promise.any
    const st = first?.status; const m = String(first?.message || first);
    const kind = st === 401 || st === 403 ? "bad_key" : st === 429 ? "limit" : /abort/i.test(m) ? "timeout" : "error";
    return { provider: p, ok: false, error: kind, detail: m.slice(0, 300), model, ms: Date.now() - t0 };
  }
}

// ---- Supabase helpers (plain REST, with the caller's own token, so row-level security applies) ----
async function sb(deps: Deps, jwt: string, path: string, init: RequestInit = {}) {
  const url = deps.env.SUPABASE_URL!, anon = deps.env.SUPABASE_ANON_KEY!;
  return deps.fetch(url + path, { ...init, headers: { apikey: anon, authorization: "Bearer " + jwt, "content-type": "application/json", ...(init.headers || {}) } });
}
async function isAdmin(deps: Deps, jwt: string): Promise<boolean> {
  try {
    const u = await sb(deps, jwt, "/auth/v1/user"); if (!u.ok) return false;
    const r = await sb(deps, jwt, "/rest/v1/rpc/is_admin", { method: "POST", body: "{}" }); if (!r.ok) return false;
    if ((await r.json()) !== true) return false;
    // A limited Meneja (manager) login must never reach the owner-only AI advisor (is_manager() missing = not set up = allow).
    const m = await sb(deps, jwt, "/rest/v1/rpc/is_manager", { method: "POST", body: "{}" });
    if (m.ok && (await m.json()) === true) return false;
    return true;
  } catch { return false; }
}
async function usedToday(deps: Deps, jwt: string): Promise<number | null> {
  try {
    const d = new Date(deps.now().getTime() + 3 * 3600e3); // East Africa Time day
    const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 3 * 3600e3).toISOString();
    const r = await sb(deps, jwt, "/rest/v1/advisor_chats?select=id&created_at=gte." + encodeURIComponent(start) + "&limit=1", { headers: { Prefer: "count=exact" } });
    if (!r.ok) return null;
    const cr = r.headers.get("content-range") || ""; const n = parseInt(cr.split("/")[1] || "", 10);
    return Number.isFinite(n) ? n : 0;
  } catch { return null; }
}
async function logRows(deps: Deps, jwt: string, rows: unknown[]) {
  try { await sb(deps, jwt, "/rest/v1/advisor_chats", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(rows) }); } catch { /* logging is best-effort */ }
}
async function getNotes(deps: Deps, jwt: string): Promise<string> {
  try { const r = await sb(deps, jwt, "/rest/v1/advisor_settings?select=value&key=eq.notes&limit=1"); if (!r.ok) return ""; const j = await r.json(); return String(j?.[0]?.value || "").slice(0, 1500); } catch { return ""; }
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "unauthorized" }, 401);
  if (!(await isAdmin(deps, jwt))) return json({ error: "not_admin" }, 403);
  let body: any; try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const cap = parseInt(deps.env.ADVISOR_DAILY_CAP || "120", 10) || 120;
  const configured = ALL.filter(p => !!deps.env[KEY_NAME[p]]);

  if (body.action === "status") {
    const used = await usedToday(deps, jwt);
    return json({ ok: true, configured, models: Object.fromEntries(ALL.map(p => [p, deps.env[MODEL_ENV[p]] || modelCache[p] || FALLBACK[p]])), used, cap });
  }

  const question = String(body.question || "").trim().slice(0, 2000);
  if (!question) return json({ error: "empty" }, 400);
  const used = await usedToday(deps, jwt);

  if (body.action === "combine") {
    const answers = (Array.isArray(body.answers) ? body.answers : []).slice(0, 4).map((a: any) => ({ provider: String(a.provider || "").slice(0, 20), text: String(a.text || "").slice(0, 3500) })).filter((a: any) => a.text);
    if (answers.length < 2) return json({ error: "need_two" }, 400);
    if (used !== null && used + 1 > cap) return json({ error: "cap", used, cap }, 429);
    const pick = (["claude", "gemini", "openai", "grok"] as Provider[]).find(p => configured.includes(p));
    if (!pick) return json({ error: "no_provider" }, 400);
    const sys = SYSTEM_PROMPT(null, "", body.lang || "auto", true) + "\n\nYOU ARE NOW COMBINING several advisors' answers into ONE best plan. Keep what they agree on, point out real disagreements in one line, drop fluff, and finish with 'Hatua ya kwanza wiki hii / First step this week'.";
    const msg = "Question: " + question + "\n\n" + answers.map((a: any) => "[" + a.provider + "]\n" + a.text).join("\n\n");
    const res = await ask(deps, pick, sys, [{ role: "user", content: msg }]);
    const qid = String(body.qid || crypto.randomUUID());
    await logRows(deps, jwt, [{ qid, question, provider: "combined", model: (res as any).model || "", answer: (res as any).text || "", ok: res.ok }]);
    return json({ ok: true, qid, result: { ...res, provider: "combined", via: pick }, used: (used ?? 0) + 1, cap });
  }

  if (body.action === "council") {
    // One question -> every configured AI in parallel -> ONE merged answer (falls back gracefully).
    const want: Provider[] = (Array.isArray(body.providers) && body.providers.length ? body.providers : configured).filter((p: any) => ALL.includes(p) && configured.includes(p)).slice(0, 4);
    if (!want.length) return json({ error: "no_provider" }, 400);
    if (used !== null && used + want.length + (want.length > 1 ? 1 : 0) > cap) return json({ error: "cap", used, cap }, 429);
    const notes = await getNotes(deps, jwt);
    const ctx = body.context && typeof body.context === "object" ? body.context : null;
    const system = SYSTEM_PROMPT(ctx, notes, body.lang || "auto");
    const hist = (Array.isArray(body.history) ? body.history : []).slice(-3).flatMap((h: any) => [
      { role: "user" as const, content: String(h.q || "").slice(0, 800) }, { role: "assistant" as const, content: String(h.a || "").slice(0, 1500) },
    ]).filter((m: any) => m.content);
    const messages = [...hist, { role: "user" as const, content: question }];
    const results: any[] = await Promise.all(want.map(p => ask(deps, p, system, messages)));
    const good = results.filter(r => r.ok && r.text).sort((a, b) => a.ms - b.ms);
    const qid = String(body.qid || crypto.randomUUID());
    let final: any = null;
    if (good.length === 1) final = { ...good[0], via: good[0].provider };
    else if (good.length > 1) {
      const sys = SYSTEM_PROMPT(null, "", body.lang || "auto", true) + "\n\nYOU ARE NOW COMBINING several advisors' answers (each a JSON object, or plain text) into ONE best answer for the owner, in the SAME JSON shape. Keep what they agree on and their real numbers; if they disagree on a number, use the value that matches the monthly/daily data or note it in caveat; drop fluff; stay concise.";
      const msg = "Question: " + question + "\n\n" + good.map(a => "[" + a.provider + "]\n" + String(a.text).slice(0, 3500)).join("\n\n");
      const m = await ask(deps, good[0].provider as Provider, sys, [{ role: "user", content: msg }]);
      final = (m as any).ok ? { ...m, provider: "combined", via: good[0].provider } : { ...good[0], via: good[0].provider };
    }
    const rows: any[] = results.filter(r => r.ok || r.error !== "no_key").map(r => ({ qid, question, provider: r.provider, model: r.model || "", answer: r.text || r.detail || r.error || "", ok: !!r.ok }));
    if (final && final.provider === "combined") rows.push({ qid, question, provider: "combined", model: final.model || "", answer: final.text || "", ok: true });
    await logRows(deps, jwt, rows);
    return json({ ok: true, qid, final, results, used: (used ?? 0) + results.filter(r => r.ok || r.error !== "no_key").length + (final && final.provider === "combined" ? 1 : 0), cap });
  }

  // default: ask
  const want: Provider[] = (Array.isArray(body.providers) ? body.providers : []).filter((p: any) => ALL.includes(p)).slice(0, 4);
  if (!want.length) return json({ error: "no_provider" }, 400);
  if (used !== null && used + want.length > cap) return json({ error: "cap", used, cap }, 429);
  const notes = await getNotes(deps, jwt);
  const ctx = body.context && typeof body.context === "object" ? body.context : null;
  const system = SYSTEM_PROMPT(ctx, notes, body.lang || "auto");
  const hist = (Array.isArray(body.history) ? body.history : []).slice(-3).flatMap((h: any) => [
    { role: "user" as const, content: String(h.q || "").slice(0, 800) }, { role: "assistant" as const, content: String(h.a || "").slice(0, 1500) },
  ]).filter((m: any) => m.content);
  const messages = [...hist, { role: "user" as const, content: question }];
  const results = await Promise.all(want.map(p => ask(deps, p, system, messages)));
  const qid = String(body.qid || crypto.randomUUID());
  await logRows(deps, jwt, results.filter(r => r.ok || (r as any).error !== "no_key").map((r: any) => ({ qid, question, provider: r.provider, model: r.model || "", answer: r.text || r.detail || r.error || "", ok: !!r.ok })));
  return json({ ok: true, qid, results, used: (used ?? 0) + results.filter(r => r.ok || (r as any).error !== "no_key").length, cap });
}

// Deno entry point (not run during tests)
// deno-lint-ignore no-explicit-any
const D: any = (globalThis as any).Deno;
if (D && D.serve && D.env && typeof D.env.get === "function") {
  D.serve((req: Request) => handle(req, {
    env: new Proxy({}, { get: (_t, k: string) => D.env.get(k) }) as Env,
    fetch: (u: any, i: any) => fetch(u, i),
    now: () => new Date(),
  }));
}
