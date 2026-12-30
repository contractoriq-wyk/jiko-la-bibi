import { useState, useEffect, useCallback } from "react";
import { isShowing } from "../lib/storefrontActions";
import { supabase } from "../lib/supabase";
import { useFunCfg, setFunCfg } from "../lib/funCfg";

const TZ = "Africa/Dar_es_Salaam";
// The deployed function's web address ends with a dash ("fixtures-sync-"): Supabase cannot rename it, so the app calls it by that exact name.
const FX_FN = "fixtures-sync-";
const KINDS = { sports: "⚽ Watu wazima: Michezo / Adults: Sports", other: "🎉 Watu wazima: Nyingine / Adults: Other", kids: "🎈 Watoto / Kids" };
// <input type=datetime-local> has no time zone: we always mean Tanzania time (UTC+3, no daylight saving).
const toInput = (iso) => {
  if (!iso) return "";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};
const fromInput = (v) => (v ? new Date(v + ":00+03:00").toISOString() : null);
const fmt = (iso) => { try { return new Date(iso).toLocaleString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) + " TZ"; } catch { return ""; } };
// Quick add: one match per line.  "2027-02-06 19:00 Simba vs Yanga | maelezo"  or  "06/02/2027 19:00 Simba vs Yanga"
function parseLines(text) {
  const out = [];
  String(text || "").split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const m = line.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T]+(\d{1,2})[:.](\d{2})\s+(.+)$/) || (() => {
      const d = line.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T]+(\d{1,2})[:.](\d{2})\s+(.+)$/);
      return d ? [d[0], d[3], d[2], d[1], d[4], d[5], d[6]] : null;
    })();
    if (!m) { out.push({ n: i + 1, raw: line, err: "Muundo si sahihi / wrong format" }); return; }
    const [, y, mo, d, h, mi, rest] = m;
    const [title, ...det] = rest.split("|");
    const pad = (x) => String(x).padStart(2, "0");
    const v = `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${mi}`;
    const t = new Date(v + ":00+03:00");
    if (isNaN(t.getTime()) || +mo > 12 || +d > 31 || +h > 23 || +mi > 59) { out.push({ n: i + 1, raw: line, err: "Tarehe/saa si sahihi / invalid date or time" }); return; }
    if (!title.trim()) { out.push({ n: i + 1, raw: line, err: "Jina halipo / missing title" }); return; }
    out.push({ n: i + 1, raw: line, title: title.trim().slice(0, 140), details: det.join("|").trim() || null, starts_at: t.toISOString() });
  });
  return out;
}
const SWITCHES = [
  ["tab", "📱 Kichupo cha Burudani", "Burudani tab in the menu bar"],
  ["dj", "🎧 DJ Muziki", "DJ music card"],
  ["sports", "⚽ Michezo na mechi", "Sports and matches"],
  ["other", "🎉 Matukio mengine", "Other events"],
  ["kids", "🎈 Eneo la Watoto", "Kids zone"],
  ["banner", "📣 Bango la Nyumbani (Tonight)", "Home-page match banner"],
  ["wakala", "💸 Huduma za Pesa (Wakala) — Inakuja", "Digital money page (coming soon)"],
];
const blank = { id: null, kind: "sports", title: "", details: "", starts: "", price_text: "", active: true, coming_soon: false };

export default function BurudaniAdmin({ t }) {
  const [rows, setRows] = useState([]);
  const [f, setF] = useState(blank);
  const [err, setErr] = useState("");
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const cfg = useFunCfg();
  const [bulk, setBulk] = useState("");
  const [bulkKind, setBulkKind] = useState("sports");
  const flash = (ok, msg) => { setNote({ ok, msg }); setTimeout(() => setNote(null), 4500); };
  const [fx, setFx] = useState(null);        // auto-fixtures status: null = loading, {configured,last,tableOk} or {off:true}
  const [fxBusy, setFxBusy] = useState(false);
  const [fxMsg, setFxMsg] = useState("");
  // The function answers with a JSON body even on an error status (400 no_key / 502 feed down): read it so the owner sees the real reason.
  const fxCall = async (action) => {
    const { data, error } = await supabase.functions.invoke(FX_FN, { body: { action } });
    if (!error) return data || {};
    try { const b = await error.context.json(); return b || { ok: false, error: "call" }; } catch { return { ok: false, error: "call" }; }
  };
  const loadFx = useCallback(async () => {
    if (!supabase) return;
    try { const r = await fxCall("status"); setFx(r && r.ok ? r : { off: true }); } catch { setFx({ off: true }); }
  }, []);
  const fxWhy = (e) => /no_key/.test(e || "") ? "Weka FOOTBALL_DATA_KEY kwenye Supabase (Secrets) kwanza. / Add the FOOTBALL_DATA_KEY secret in Supabase first."
    : /run_sql/.test(e || "") ? "Endesha SQL ya mechi kwanza. / Run the fixtures SQL first."
    : /feed .*40[13]/.test(e || "") ? "Ufunguo wa mechi si sahihi au haujaruhusiwa. / The match-feed key is wrong or not allowed."
    : /feed .*429/.test(e || "") ? "Subiri dakika moja kisha jaribu tena. / Wait a minute and try again."
    : "Imeshindwa: " + (e || "tatizo") + " / Failed. Try again.";
  async function syncNow() {
    setFxBusy(true); setFxMsg("");
    try {
      const r = await fxCall("sync");
      if (r && r.ok) { flash(true, "✓ Mechi mpya " + (r.added || 0) + ", zilizosasishwa " + (r.updated || 0) + " / new " + (r.added || 0) + ", updated " + (r.updated || 0)); setFxMsg(r.error ? "⚠ " + r.error : ""); }
      else { const m = fxWhy(r && r.error); setFxMsg("✗ " + m); flash(false, "✗ " + m); }
    } catch { setFxMsg("✗ " + fxWhy("")); }
    setFxBusy(false); loadFx(); load();
  }

  const load = useCallback(async () => {
    if (!supabase) { setErr("Hakuna muunganisho / not connected"); return; }
    const { data, error } = await supabase.from("entertainment_items").select("*").order("kind").order("sort").order("created_at");
    if (error) { setErr(error.message); return; }
    setErr(""); setRows(data || []);
  }, []);
  useEffect(() => { load(); loadFx(); }, [load, loadFx]);

  async function save() {
    if (!f.title.trim()) { flash(false, "Weka jina / Enter a title"); return; }
    setBusy(true);
    const body = { kind: f.kind, title: f.title.trim().slice(0, 140), details: f.details.trim() || null, starts_at: f.kind === "kids" ? null : fromInput(f.starts), price_text: f.price_text.trim() || null, active: f.active, coming_soon: f.coming_soon };
    const q = f.id ? supabase.from("entertainment_items").update(body).eq("id", f.id) : supabase.from("entertainment_items").insert({ ...body, sort: rows.length + 1 });
    const { error } = await q;
    setBusy(false);
    if (error) { flash(false, "✗ " + error.message); return; }
    flash(true, "✓ Imehifadhiwa / Saved"); setF(blank); load();
  }
  async function flip(k) {
    const next = { ...cfg, [k]: !cfg[k] };
    if (!supabase) return;
    const { error } = await supabase.from("site_flags").upsert({ id: "main", fun_cfg: next, updated_at: new Date().toISOString() });
    if (error) { flash(false, "✗ Endesha SQL ya fun_cfg kwanza / Run the fun_cfg SQL first"); return; }
    setFunCfg(next);
    flash(true, (next[k] ? "✓ Imewashwa / On" : "✓ Imezimwa / Off"));
  }
  async function saveBulk() {
    const rowsP = parseLines(bulk);
    const good = rowsP.filter((x) => !x.err);
    if (!good.length || rowsP.some((x) => x.err)) { flash(false, "Sahihisha mistari nyekundu kwanza / Fix the red lines first"); return; }
    const known = new Set(rows.map((r) => r.title + "|" + (r.starts_at ? new Date(r.starts_at).getTime() : "")));
    const fresh = good.filter((x) => !known.has(x.title + "|" + new Date(x.starts_at).getTime()));
    if (!fresh.length) { flash(false, "Zote tayari zipo / All of these already exist"); return; }
    setBusy(true);
    const { error } = await supabase.from("entertainment_items").insert(fresh.map((x, i) => ({ kind: bulkKind, title: x.title, details: x.details, starts_at: x.starts_at, sort: 10 + i })));
    setBusy(false);
    if (error) { flash(false, "✗ " + error.message); return; }
    flash(true, "✓ Mechi " + fresh.length + " zimeongezwa / added" + (good.length > fresh.length ? " (" + (good.length - fresh.length) + " zilikuwepo)" : "")); setBulk(""); load();
  }
  async function showNow(r){
    setBusy(true);
    try {
      const {data:owner,error:authError}=await supabase.rpc("is_admin");
      if(authError||owner!==true)throw new Error("Owner verification failed");
      const until=isShowing(r)?null:new Date(Date.now()+3*3600e3).toISOString();
      const {data,error}=await supabase.from("entertainment_items").update({showing_until:until}).eq("id",r.id).select("id").maybeSingle();
      if(error||!data)throw error||new Error("No row updated");
      flash(true,until?"✓ LIVE SASA / On TV for up to 3 hours":"✓ Imesimamishwa / Stopped");load();
    } catch(e){flash(false,"✗ "+e.message)} finally{setBusy(false)}
  }
  async function toggle(r) {
    const { error } = await supabase.from("entertainment_items").update({ active: !r.active, ...(r.showing_until?{showing_until:null}:{}) }).eq("id", r.id);
    if (error) flash(false, "✗ " + error.message); else load();
  }
  async function del(r) {
    if (!window.confirm("Futa / Delete: " + r.title + "?")) return;
    const { error } = await supabase.from("entertainment_items").delete().eq("id", r.id);
    if (error) flash(false, "✗ " + error.message); else { if (f.id === r.id) setF(blank); load(); }
  }

  // Matches filled in by the auto feed pile up fast: once they are over, they stay out of this list (customers never see them either).
  const shown = rows.filter((r) => !( !isShowing(r) && r.source_key && r.starts_at && new Date(r.starts_at).getTime() < Date.now() - 4 * 3600e3));
  const card = { background: t.cardBg, border: t.cardBorder, borderRadius: 16, padding: 14, marginBottom: 12, boxShadow: t.cardShadow };
  const h = { fontFamily: "sans-serif", fontSize: 11, fontWeight: 800, letterSpacing: 1.2, color: t.gold, margin: "0 0 10px" };
  const lab = { display: "block", fontFamily: "sans-serif", fontSize: 12, fontWeight: 800, color: t.dim, margin: "10px 0 4px" };
  const inp = { width: "100%", minHeight: 44, borderRadius: 10, border: "1px solid " + t.border, background: t.inputBg, color: t.inputColor, padding: "0 12px", fontSize: 15, fontFamily: "sans-serif", boxSizing: "border-box" };
  const btn = (bg, fg) => ({ minHeight: 44, borderRadius: 12, border: "none", background: bg, color: fg, fontFamily: "sans-serif", fontWeight: 800, fontSize: 14, padding: "0 16px", cursor: "pointer" });

  if (err) return <div style={{ padding: 14 }}><div style={card}><p style={h}>🎉 BURUDANI</p><p style={{ fontFamily: "sans-serif", fontSize: 13, color: t.rd, fontWeight: 700 }}>✗ {err}</p><p style={{ fontFamily: "sans-serif", fontSize: 12, color: t.dim2 }}>Endesha SQL ya Burudani kwenye Supabase mara moja. / Run the Burudani SQL once in Supabase.</p><button onClick={load} style={btn(t.gold2, "#1a1200")}>↻ Jaribu tena / Retry</button></div></div>;

  return (
    <div style={{ padding: "12px 12px 90px" }}>
      {note && <div role="status" style={{ position: "fixed", top: 58, left: 12, right: 12, maxWidth: 520, margin: "0 auto", zIndex: 300, padding: "10px 14px", borderRadius: 12, background: note.ok ? "#0F766E" : "#B42318", color: "#fff", fontFamily: "sans-serif", fontSize: 13, fontWeight: 700 }}>{note.msg}</div>}

      <div style={card}>
        <p style={h}>🎚️ VIPENGELE VYA TOVUTI / SITE FEATURES</p>
        <p style={{ fontFamily: "sans-serif", fontSize: 12, color: t.dim2, lineHeight: 1.5, margin: "0 0 8px" }}>Washa au zima kinachoonekana kwenye tovuti. / Switch on or off what customers see.</p>
        {SWITCHES.map(([k, sw, en]) => (
          <button key={k} role="switch" aria-checked={cfg[k]} onClick={() => flip(k)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 52, padding: "6px 4px", background: "none", border: "none", borderTop: "1px solid " + t.border, cursor: "pointer", textAlign: "left", color: t.inputColor, fontFamily: "sans-serif" }}>
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontWeight: 800, fontSize: 14 }}>{sw}</span><span style={{ display: "block", fontSize: 12, color: t.dim2 }}>{en}</span></span>
            <span aria-hidden="true" style={{ flex: "none", width: 48, height: 28, borderRadius: 99, background: cfg[k] ? "#0F766E" : "#6b7280", position: "relative", transition: "background .2s" }}><span style={{ position: "absolute", top: 3, left: cfg[k] ? 23 : 3, width: 22, height: 22, borderRadius: "50%", background: "#fff", transition: "left .2s" }} /></span>
            <span style={{ flex: "none", width: 34, fontWeight: 800, fontSize: 12, color: cfg[k] ? t.gr : t.dim2 }}>{cfg[k] ? "ON" : "OFF"}</span>
          </button>
        ))}
      </div>

      <div style={card}>
        <p style={h}>📡 MECHI ZA KIOTOMATIKI / AUTO FIXTURES</p>
        <p style={{ fontFamily: "sans-serif", fontSize: 12, color: t.dim2, lineHeight: 1.5, margin: "0 0 8px" }}>Mechi kubwa za Premier League (Arsenal, Man City, Liverpool, Man Utd, Chelsea, Spurs), Champions League, Barcelona/Real Madrid, Bayern/Dortmund na Kombe la Dunia zinaingia zenyewe. Mechi za Ligi Kuu ya Tanzania (Simba, Yanga, Azam) ongeza kwa "Ongeza mechi nyingi" hapa chini. / Big EPL, Champions League, Barcelona/Real Madrid, Bayern/Dortmund and World Cup matches fill in by themselves. Add Tanzanian league games (Simba, Yanga, Azam) with Quick Add below.</p>
        <div style={{ fontFamily: "sans-serif", fontSize: 12.5, color: t.text, fontWeight: 700, margin: "0 0 8px" }}>
          {fx === null ? "…" : fx.off ? "⚠ Haijasanidiwa / Not set up (function not deployed)"
            : !fx.configured ? "⚠ Ufunguo haujawekwa / Key not set (FOOTBALL_DATA_KEY)"
            : !fx.tableOk ? "⚠ SQL haijaendeshwa / SQL not run yet"
            : fx.last ? (fx.last.ok ? "✓ " : "✗ ") + "Mara ya mwisho / Last sync: " + fmt(fx.last.at).replace(" TZ", "") + " · +" + (fx.last.added || 0) + (fx.last.error ? " · ⚠ " + fx.last.error : "")
            : "Bado haijasasishwa / Not synced yet"}
        </div>
        <button disabled={fxBusy} onClick={syncNow} style={{ ...btn(t.gold2, "#1a1200"), width: "100%", opacity: fxBusy ? 0.6 : 1 }}>{fxBusy ? "… Inasasisha / Syncing" : "🔄 Sasisha mechi sasa / Sync matches now"}</button>
        {fxMsg && <p role="status" style={{ fontFamily: "sans-serif", fontSize: 12.5, fontWeight: 700, color: fxMsg.startsWith("✗") ? t.rd : t.gold, margin: "8px 0 0", lineHeight: 1.5, wordBreak: "break-word" }}>{fxMsg}</p>}
      </div>

      <div style={card}>
        <p style={h}>{f.id ? "✏️ HARIRI / EDIT" : "➕ ONGEZA BURUDANI / ADD"}</p>
        <label style={lab} htmlFor="bd-kind">Aina / Type</label>
        <select id="bd-kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} style={inp}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label style={lab} htmlFor="bd-title">Jina / Title</label>
        <input id="bd-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Simba vs Yanga — Ligi Kuu" style={inp} />
        {f.kind !== "kids" && <>
          <label style={lab} htmlFor="bd-when">Tarehe na saa (saa za Tanzania) / Date & time (Tanzania time)</label>
          <input id="bd-when" type="datetime-local" value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} style={inp} />
        </>}
        <label style={lab} htmlFor="bd-det">Maelezo / Details</label>
        <textarea id="bd-det" value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} rows={3} placeholder="Skrini kubwa ndani · Karibuni wote" style={{ ...inp, padding: 12, minHeight: 80 }} />
        <label style={lab} htmlFor="bd-price">Bei / Price (si lazima)</label>
        <input id="bd-price" value={f.price_text} onChange={(e) => setF({ ...f, price_text: e.target.value })} placeholder="TSh 3,000 kwa dakika 15" style={inp} />
        <label style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0 0", fontFamily: "sans-serif", fontSize: 14, fontWeight: 700, color: t.text, minHeight: 44 }}>
          <input type="checkbox" checked={f.coming_soon} onChange={(e) => setF({ ...f, coming_soon: e.target.checked })} style={{ width: 24, height: 24 }} /> 🔜 Inakuja hivi karibuni / Coming soon
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0", fontFamily: "sans-serif", fontSize: 14, fontWeight: 700, color: t.text, minHeight: 44 }}>
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} style={{ width: 24, height: 24 }} /> Onyesha kwenye tovuti / Show on website
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          <button disabled={busy} onClick={save} style={{ ...btn(t.gold2, "#1a1200"), flex: 1 }}>💾 Hifadhi / Save</button>
          {f.id && <button onClick={() => setF(blank)} style={btn(t.bg3, t.text)}>Ghairi / Cancel</button>}
        </div>
      </div>

      <div style={card}>
        <p style={h}>⚡ ONGEZA MECHI NYINGI / QUICK ADD MANY</p>
        <p style={{ fontFamily: "sans-serif", fontSize: 12, color: t.dim2, lineHeight: 1.5, margin: "0 0 8px" }}>Mstari mmoja kwa kila mechi: <b>tarehe saa jina | maelezo</b>. Saa ni za Tanzania. / One match per line: <b>date time title | details</b>. Tanzania time.</p>
        <label style={lab} htmlFor="bd-bk">Aina / Type</label>
        <select value={bulkKind} onChange={(e) => setBulkKind(e.target.value)} id="bd-bk" style={inp}><option value="sports">{KINDS.sports}</option><option value="other">{KINDS.other}</option></select>
        <label style={lab} htmlFor="bd-bulk">Mechi / Matches</label>
        <textarea id="bd-bulk" value={bulk} onChange={(e) => setBulk(e.target.value)} rows={5} placeholder={"2027-02-06 19:00 Simba vs Yanga | Derby ya Kariakoo\n13/02/2027 21:00 Yanga vs Azam"} style={{ ...inp, padding: 12, minHeight: 110, fontFamily: "monospace", fontSize: 13 }} />
        {parseLines(bulk).map((x) => (
          <div key={x.n} style={{ fontFamily: "sans-serif", fontSize: 12, marginTop: 6, color: x.err ? t.rd : t.gr, fontWeight: 700, wordBreak: "break-word" }}>
            {x.err ? "✗ Mstari " + x.n + ": " + x.err + " — " + x.raw : "✓ " + fmt(x.starts_at) + " · " + x.title}
          </div>
        ))}
        <button disabled={busy || !bulk.trim()} onClick={saveBulk} style={{ ...btn(t.gold2, "#1a1200"), width: "100%", marginTop: 10, opacity: busy || !bulk.trim() ? 0.5 : 1 }}>➕ Ongeza zote / Add all</button>
      </div>

      <div style={card}>
        <p style={h}>📋 ZOTE / ALL ({shown.length})</p>
        {!shown.length && <p style={{ fontFamily: "sans-serif", fontSize: 12, color: t.dim2 }}>Bado hakuna kitu. / Nothing yet.</p>}
        {shown.map((r) => (
          <div key={r.id} style={{ padding: "10px 0", borderTop: "1px solid " + t.border, borderLeft: r.active ? "none" : "4px dashed " + t.rd, paddingLeft: r.active ? 0 : 8 }}>
            <div style={{ fontFamily: "sans-serif", fontSize: 14, fontWeight: 800, color: t.text, wordBreak: "break-word" }}>{r.title}</div>
            <div style={{ fontFamily: "sans-serif", fontSize: 11, color: t.dim2, margin: "2px 0 8px" }}>{r.source_key ? "📡 " : ""}{KINDS[r.kind]}{r.starts_at ? " · " + fmt(r.starts_at) : ""}{r.coming_soon ? " · 🔜 INAKUJA / COMING SOON" : ""}{r.active ? "" : " · 🙈 IMEFICHWA / HIDDEN"}</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button onClick={() => { setF({ id: r.id, kind: r.kind, title: r.title, details: r.details || "", starts: toInput(r.starts_at), price_text: r.price_text || "", active: r.active, coming_soon: !!r.coming_soon }); window.scrollTo(0, 0); }} aria-label={"Hariri / Edit: " + r.title} style={btn(t.bg3, t.text)}>✏️ Hariri</button>
              {r.kind==="sports"&&r.active&&!r.coming_soon&&<button disabled={busy} onClick={()=>showNow(r)} style={btn(isShowing(r)?"#B42318":t.bg3,isShowing(r)?"#fff":t.text)}>{isShowing(r)?"🔴 Stop showing":"📺 On TV now (3h)"}</button>}
              <button onClick={() => toggle(r)} aria-label={(r.active ? "Ficha / Hide: " : "Onyesha / Show: ") + r.title} style={btn(t.bg3, t.text)}>{r.active ? "🙈 Ficha" : "👁 Onyesha"}</button>
              <button onClick={() => del(r)} aria-label={"Futa / Delete: " + r.title} style={{ ...btn("transparent", t.rd), border: "1px solid " + t.border }}>🗑</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
