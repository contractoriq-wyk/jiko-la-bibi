import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";

const TZ = "Africa/Dar_es_Salaam";
const KINDS = { sports: "⚽ Michezo / Sports", kids: "🎮 Watoto / Kids", other: "🎉 Nyingine / Other" };
// <input type=datetime-local> has no time zone: we always mean Tanzania time (UTC+3, no daylight saving).
const toInput = (iso) => {
  if (!iso) return "";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};
const fromInput = (v) => (v ? new Date(v + ":00+03:00").toISOString() : null);
const fmt = (iso) => { try { return new Date(iso).toLocaleString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) + " TZ"; } catch { return ""; } };
const blank = { id: null, kind: "sports", title: "", details: "", starts: "", price_text: "", active: true, coming_soon: false };

export default function BurudaniAdmin({ t }) {
  const [rows, setRows] = useState([]);
  const [f, setF] = useState(blank);
  const [err, setErr] = useState("");
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const flash = (ok, msg) => { setNote({ ok, msg }); setTimeout(() => setNote(null), 4500); };

  const load = useCallback(async () => {
    if (!supabase) { setErr("Hakuna muunganisho / not connected"); return; }
    const { data, error } = await supabase.from("entertainment_items").select("*").order("kind").order("sort").order("created_at");
    if (error) { setErr(error.message); return; }
    setErr(""); setRows(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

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
  async function toggle(r) {
    const { error } = await supabase.from("entertainment_items").update({ active: !r.active }).eq("id", r.id);
    if (error) flash(false, "✗ " + error.message); else load();
  }
  async function del(r) {
    if (!window.confirm("Futa / Delete: " + r.title + "?")) return;
    const { error } = await supabase.from("entertainment_items").delete().eq("id", r.id);
    if (error) flash(false, "✗ " + error.message); else { if (f.id === r.id) setF(blank); load(); }
  }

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
        <p style={h}>📋 ZOTE / ALL ({rows.length})</p>
        {!rows.length && <p style={{ fontFamily: "sans-serif", fontSize: 12, color: t.dim2 }}>Bado hakuna kitu. / Nothing yet.</p>}
        {rows.map((r) => (
          <div key={r.id} style={{ padding: "10px 0", borderTop: "1px solid " + t.border, borderLeft: r.active ? "none" : "4px dashed " + t.rd, paddingLeft: r.active ? 0 : 8 }}>
            <div style={{ fontFamily: "sans-serif", fontSize: 14, fontWeight: 800, color: t.text, wordBreak: "break-word" }}>{r.title}</div>
            <div style={{ fontFamily: "sans-serif", fontSize: 11, color: t.dim2, margin: "2px 0 8px" }}>{KINDS[r.kind]}{r.starts_at ? " · " + fmt(r.starts_at) : ""}{r.coming_soon ? " · 🔜 INAKUJA / COMING SOON" : ""}{r.active ? "" : " · 🙈 IMEFICHWA / HIDDEN"}</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button onClick={() => { setF({ id: r.id, kind: r.kind, title: r.title, details: r.details || "", starts: toInput(r.starts_at), price_text: r.price_text || "", active: r.active, coming_soon: !!r.coming_soon }); window.scrollTo(0, 0); }} aria-label={"Hariri / Edit: " + r.title} style={btn(t.bg3, t.text)}>✏️ Hariri</button>
              <button onClick={() => toggle(r)} aria-label={(r.active ? "Ficha / Hide: " : "Onyesha / Show: ") + r.title} style={btn(t.bg3, t.text)}>{r.active ? "🙈 Ficha" : "👁 Onyesha"}</button>
              <button onClick={() => del(r)} aria-label={"Futa / Delete: " + r.title} style={{ ...btn("transparent", t.rd), border: "1px solid " + t.border }}>🗑</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
