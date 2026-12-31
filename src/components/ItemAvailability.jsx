import { useState } from "react";

// One place to switch menu items on or off for customers, without deleting anything.
//   Ipo / On        - customers can order it
//   Imeisha / Sold out - customers still see it, greyed out and marked IMEISHA, and cannot order it
//   Ficha / Hide    - customers do not see it at all (it stays in Msimamizi so you can bring it back)
// Uses the same saved settings as the old small buttons (stock_status and menu_item_edits), so no database change is needed.
export default function ItemAvailability({ t, rows, stock, setSold, setHidden }) {
  const [q, setQ] = useState("");
  const [onlyOff, setOnlyOff] = useState(false);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const state = (r) => (r.hidden ? "hide" : stock[r.id] ? "sold" : "on");
  const offCount = rows.filter((r) => state(r) !== "on").length;
  const needle = q.trim().toLowerCase();
  const list = rows.filter((r) => (!onlyOff || state(r) !== "on") && (!needle || (r.sw + " " + r.en).toLowerCase().includes(needle)));
  const shown = needle || onlyOff || more ? list : list.slice(0, 30);

  async function choose(r, next) {
    if (state(r) === next || busy) return;
    setBusy(r.id);
    setMsg(null);
    let completed = false;
    try {
      // An already-hidden item stays hidden until the desired stock flag
      // is confirmed: never expose an orderable item during a transition.
      if (next === "on" || next === "sold") {
        const sold = next === "sold";
        if (!!stock[r.id] !== sold) { await setSold(r.id, sold); completed = true; }
        if (r.hidden) { await setHidden(r.id, false); completed = true; }
      } else {
        await setHidden(r.id, true); completed = true;
      }
      setMsg({ ok: true, text: "✓ Imehifadhiwa / Saved: " + r.sw });
    } catch (e) {
      setMsg({ ok: false, text: completed ? "⚠ Sehemu tu imehifadhiwa — pakia upya / Partial save — refresh and verify" : "✗ Haijathibitishwa — pakia upya kabla ya kujaribu / NOT confirmed — refresh before retrying" });
    } finally { setBusy(""); }
  }

  const seg = (r, key, label, color) => {
    const on = state(r) === key;
    return (
      <button key={key} type="button" disabled={!!busy} onClick={() => choose(r, key)} aria-pressed={on}
        style={{ flex: 1, minHeight: 42, padding: "4px 2px", borderRadius: 8, fontSize: 11, fontWeight: 700, lineHeight: 1.15, fontFamily: "sans-serif", whiteSpace: "pre-line", cursor: busy ? "wait" : "pointer",
          border: "1px solid " + (on ? color : t.border), background: on ? color : t.bg3, color: on ? "#fff" : t.text, opacity: busy && busy !== r.id ? 0.7 : 1 }}>
        {label}
      </button>
    );
  };

  return (
    <div style={{ background: t.bg2, border: "1px solid " + t.border, borderRadius: 14, marginBottom: 14, overflow: "hidden" }}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        style={{ width: "100%", minHeight: 52, display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "transparent", border: 0, cursor: "pointer", textAlign: "left", color: t.text, fontFamily: "sans-serif" }}>
        <span style={{ fontSize: 20 }}>🔘</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ display: "block", fontSize: 14 }}>Washa / zima bidhaa · Items on / off</strong>
          <span style={{ fontSize: 11, color: offCount ? t.rd : t.dim2 }}>
            {offCount ? offCount + " zimezimwa kwa wateja / " + offCount + " off for customers" : "Zote zinapatikana / All available"}
          </span>
        </span>
        <span style={{ fontSize: 16, color: t.dim2 }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{ padding: "0 12px 12px" }}>
          <p style={{ fontFamily: "sans-serif", fontSize: 11, color: t.dim2, lineHeight: 1.45, margin: "0 0 8px" }}>
            Hakuna kinachofutwa. <b>Imeisha</b> = wateja wanaiona lakini hawawezi kuagiza. <b>Ficha</b> = wateja hawaioni kabisa. / Nothing is deleted. Sold out = customers see it but cannot order. Hide = customers do not see it.
          </p>
          {msg && <p role="status" style={{ margin: "0 0 8px", padding: "8px 10px", borderRadius: 10, fontFamily: "sans-serif", fontSize: 12, fontWeight: 700, color: msg.ok ? t.gr : t.rd, background: (msg.ok ? t.gr : t.rd) + "14", border: "1px solid " + (msg.ok ? t.gr : t.rd) + "44" }}>{msg.text}</p>}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tafuta kwenye orodha hii / Search this list" aria-label="Tafuta kwenye orodha hii / Search this list"
            style={{ width: "100%", boxSizing: "border-box", minHeight: 44, padding: "8px 12px", borderRadius: 10, border: "1px solid " + t.border, background: t.inputBg, color: t.inputColor, fontSize: 14, marginBottom: 8, outline: "none" }} />
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            {[[false, "Zote / All"], [true, "Zilizozimwa / Off only"]].map(([v, l]) => (
              <button key={String(v)} type="button" onClick={() => setOnlyOff(v)} aria-pressed={onlyOff === v}
                style={{ flex: 1, minHeight: 40, borderRadius: 10, fontSize: 12, fontWeight: 700, fontFamily: "sans-serif", cursor: "pointer", border: "1px solid " + (onlyOff === v ? t.gold : t.border), background: onlyOff === v ? t.gold : t.bg3, color: onlyOff === v ? t.onGold : t.text }}>{l}</button>
            ))}
          </div>
          {shown.length === 0 && (
            <p style={{ textAlign: "center", color: t.dim2, fontFamily: "sans-serif", fontSize: 12, padding: "12px 0", margin: 0 }}>
              {onlyOff && !needle ? "Hakuna bidhaa iliyozimwa. / Nothing is switched off." : "Hakuna kilichopatikana. / Nothing found."}
            </p>
          )}
          {shown.map((r) => (
            <div key={r.id} style={{ borderTop: "1px solid " + t.border, padding: "8px 0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: 18 }}>{r.em}</span>
                <span style={{ flex: 1, minWidth: 0, fontFamily: "sans-serif", fontSize: 13, fontWeight: 700, color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.sw}</span>
                {state(r) !== "on" && <span style={{ fontFamily: "sans-serif", fontSize: 10, fontWeight: 800, color: t.rd }}>{state(r) === "hide" ? "IMEFICHWA" : "IMEISHA"}</span>}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                {seg(r, "on", "✓ Ipo\nOn", t.gr)}
                {seg(r, "sold", "Imeisha\nSold out", t.rd)}
                {r.canHide ? seg(r, "hide", "Ficha\nHide", t.dim2) : null}
              </div>
            </div>
          ))}
          {!needle && !onlyOff && !more && list.length > 30 && (
            <button type="button" onClick={() => setMore(true)} style={{ width: "100%", minHeight: 44, marginTop: 8, borderRadius: 10, border: "1px solid " + t.border, background: t.bg3, color: t.text, fontWeight: 700, fontFamily: "sans-serif", cursor: "pointer" }}>
              Onyesha zote ({list.length}) / Show all
            </button>
          )}
        </div>
      )}
    </div>
  );
}
