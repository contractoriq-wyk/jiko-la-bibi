import { useState, useEffect, useMemo, useCallback } from "react";
import { menu, sections } from "../data/menu";
import { supabase } from "../lib/supabase";
import { useAdmin } from "../admin/AdminContext";
import { darISO } from "../lib/festivals";
import { buildReview, norm, sumLines, compressImage, toNum } from "../lib/inbox";

const COSTS = [["ingredients", "Malighafi / Ingredients"], ["gas", "Gesi / Gas"], ["walinzi", "Mlinzi-Usafi / Guard-Cleaner"], ["matengenezo", "Matengenezo / Repairs"], ["other", "Nyingine / Other"]];
const KIND = { sales: "📒 Mauzo / Sales page", buying: "🛒 Manunuzi / Buying", receipt: "🏦 Risiti ya benki / Bank slip" };

// Kikasha: staff send photos / taps from Tanzania, the owner reviews here and saves in one tap.
export default function Kikasha({ t, fmt, dark }) {
  const A = useAdmin();
  const { prices, recordSale, recordCost, customItems = [], menuEdits = {}, allSales = [] } = A;
  const [rows, setRows] = useState([]);
  const [deps, setDeps] = useState([]);
  const [aliases, setAliases] = useState({});
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const [rev, setRev] = useState(null);      // review in progress
  const [kind, setKind] = useState("sales");
  const [date, setDate] = useState(darISO());

  const items = useMemo(() => {
    const secName = (id) => { const s = sections.find((x) => x.id === id); return s ? s.name.sw : ""; };
    const base = menu.filter((m) => !menuEdits[m.id]?.hidden).map((m) => ({ id: m.id, sw: m.name.sw, en: m.name.en, section: m.section, sectionName: secName(m.section), price: prices[m.id] ?? m.price ?? (m.sizes ? m.sizes[0].price : 0), sizes: m.sizes, tot: 0, ref: m }));
    const cust = customItems.map((c) => ({ id: "c:" + c.id, sw: c.sw, en: c.en || "", section: "custom", sectionName: c.sectionName || "", price: parseInt(String(c.pr).replace(/\D/g, ""), 10) || 0, tot: c.tot, ref: { id: c.id, section: "custom", name: { sw: c.sw, en: c.en || c.sw }, price: parseInt(String(c.pr).replace(/\D/g, ""), 10) || 0 } }));
    return [...base, ...cust];
  }, [prices, customItems, menuEdits]);

  const load = useCallback(async () => {
    if (!supabase) return;
    const [a, b, c] = await Promise.all([
      supabase.from("sales_inbox").select("id,created_at,biz_date,kind,staff_name,payload,status").eq("status", "new").order("created_at", { ascending: false }).limit(60),
      supabase.from("bank_deposits").select("*").order("dep_date", { ascending: false }).limit(200),
      supabase.from("inbox_aliases").select("alias,item_id"),
    ]);
    if (a.data) setRows(a.data);
    if (b.data) setDeps(b.data);
    if (c.data) { const m = {}; c.data.forEach((r) => { m[r.alias] = r.item_id; }); setAliases(m); }
    if (a.error || b.error) setMsg(["bad", "Jedwali bado halijawekwa — endesha SQL ya Kikasha kwanza / Run the Kikasha SQL first"]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function readPhoto(dataUrl, k, d, from) {
    setBusy("Inasoma picha… / Reading photo…"); setMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke("read-notes", { body: { kind: k === "photo" ? "sales" : k, image: dataUrl, date: d } });
      if (error || !data || !data.ok) {
        let body = data;
        try { if (!body && error && error.context && typeof error.context.json === "function") body = await error.context.json(); } catch { /* not json */ }
        const code = body && body.error;
        const status = (error && error.context && error.context.status) || (body && body.status) || "";
        const why = code === "no_key" ? "Hakuna funguo ya AI Supabase (OPENAI_API_KEY au GEMINI_API_KEY) / No AI key set"
          : code === "cap" ? "Kikomo cha leo kimefika / Daily limit reached"
          : code === "not_admin" || status === 401 || status === 403 ? "Huruhusiwi — toka kisha ingia tena / Not allowed — sign out and back in"
          : status === 404 || (error && /not found|Failed to send|fetch/i.test(String(error.message))) && !code ? "Kitendakazi cha read-notes hakijawekwa Supabase / read-notes function not deployed"
          : code === "reader_failed" ? "Msomaji wa AI alikataa" + (status ? " (" + status + ")" : "") + (body && body.detail ? ": " + body.detail : "") + " / AI reader refused"
          : code === "unreadable" ? "Picha haisomeki vizuri — piga tena karibu na yenye mwanga / Photo unclear — retake closer, with light"
          : code === "too_big" ? "Picha ni kubwa sana / Photo too big"
          : "Haikusoma picha (" + (code || status || "hitilafu") + "). Jaribu tena / Could not read";
        setMsg(["bad", why]);
        return;
      }
      openReview(data.result, k, d, from, dataUrl);
    } catch (e) { setMsg(["bad", "Hitilafu ya mtandao / Network problem"]); } finally { setBusy(""); }
  }

  function openReview(read, k, d, from, image) {
    const rk = read.kind || (k === "photo" ? "sales" : k);
    const date2 = /^\d{4}-\d\d-\d\d$/.test(read.date || "") ? read.date : d;
    if (rk === "receipt") { setRev({ type: "receipt", from, image, date: date2, amount: toNum(read.amount), bank: read.bank || "", depositor: read.depositor || "", reference: read.reference || "", notes: read.notes || "" }); return; }
    const r = buildReview(rk === "buying" ? { ...read, lines: [] } : read, items.map((i) => ({ ...i })), aliases, (it) => it.price);
    setRev({ type: rk === "buying" ? "buying" : "sales", from, image, date: date2, ...r });
  }

  async function pick(file) {
    if (!file) return;
    try { const u = await compressImage(file); await readPhoto(u, kind, date, null); } catch { setMsg(["bad", "Picha haikufunguka / Photo failed to open"]); }
  }

  async function openRow(r) {
    setMsg(null);
    if (r.kind === "tap") {
      const lines = (r.payload.lines || []).map((l) => ({ name: l.name, qty: l.qty, unit_price: l.unit, amount: l.qty * l.unit, _id: l.id }));
      const rv = buildReview({ date: r.biz_date, lines }, items, aliases, (it) => it.price);
      rv.lines = rv.lines.map((l, i) => { const id = lines[i]._id; const it = items.find((x) => x.id === id); return it ? { ...l, itemId: it.id, why: "tap", score: 1 } : l; });
      setRev({ type: "sales", from: r.id, date: r.biz_date, staff: r.staff_name, ...rv });
      return;
    }
    const { data } = await supabase.from("sales_inbox").select("image,payload").eq("id", r.id).single();
    if (!data || !data.image) { setMsg(["bad", "Picha haipo / Photo missing"]); return; }
    const k = data.payload && data.payload.kind === "buying" ? "buying" : data.payload && data.payload.kind === "receipt" ? "receipt" : "sales";
    await readPhoto(data.image, k, r.biz_date, r.id);
  }

  async function skip(id) { await supabase.from("sales_inbox").update({ status: "skipped" }).eq("id", id); load(); }
  const upd = (i, p) => setRev((v) => ({ ...v, lines: v.lines.map((l, k) => (k === i ? { ...l, ...p } : l)) }));
  const updSp = (i, p) => setRev((v) => ({ ...v, spending: v.spending.map((l, k) => (k === i ? { ...l, ...p } : l)) }));

  const existing = useMemo(() => (rev && rev.date ? allSales.filter((s) => s.sale_date === rev.date).reduce((a, s) => a + (s.total_price || 0), 0) : 0), [rev && rev.date, allSales]);

  async function saveAll() {
    if (!rev || busy) return;
    setBusy("Inahifadhi… / Saving…");
    try {
      if (rev.type === "receipt") {
        if (!rev.amount) { setMsg(["bad", "Weka kiasi / Enter the amount"]); return; }
        const { error } = await supabase.from("bank_deposits").insert({ dep_date: rev.date, amount: Math.round(rev.amount), bank: rev.bank, depositor: rev.depositor, reference: rev.reference, note: rev.notes });
        if (error) { setMsg(["bad", "Haikuhifadhiwa: " + error.message]); return; }
      } else {
        const good = rev.lines.filter((l) => l.itemId && l.qty > 0 && l.unit > 0);
        for (const l of good) {
          const it = items.find((x) => x.id === l.itemId);
          await recordSale(it.ref, l.qty, "pickup", rev.date, l.unit);
          const key = norm(l.raw);
          if (key && l.why !== "tap" && l.why !== "alias" && supabase) supabase.from("inbox_aliases").upsert({ alias: key, item_id: l.itemId, updated_at: new Date().toISOString() }).then(() => {});
        }
        for (const s of rev.spending.filter((x) => x.amount > 0)) await recordCost(s.cat, s.desc || s.cat, s.amount, rev.date, "daily");
      }
      if (rev.from) await supabase.from("sales_inbox").update({ status: "done" }).eq("id", rev.from);
      setMsg(["ok", "✓ Imehifadhiwa / Saved"]); setRev(null); load();
    } catch (e) { setMsg(["bad", "Hitilafu wakati wa kuhifadhi / Error while saving"]); } finally { setBusy(""); }
  }

  const card = { background: t.cardBg, border: "1px solid " + t.border, borderRadius: 14, padding: 14, marginBottom: 12 };
  const inp = { padding: "10px 8px", borderRadius: 8, border: "1px solid " + t.border, background: t.bg2, color: t.text, fontSize: 14, fontFamily: "sans-serif", minWidth: 0 };
  const btn = (c) => ({ border: "none", borderRadius: 10, padding: "12px 14px", fontFamily: "sans-serif", fontWeight: 800, fontSize: 14, background: c, color: "#fff", cursor: "pointer" });

  const month = darISO().slice(0, 7);
  const depMonth = deps.filter((d) => d.dep_date.slice(0, 7) === month).reduce((a, d) => a + Number(d.amount), 0);

  if (rev) {
    const tot = rev.type === "receipt" ? rev.amount : sumLines(rev.lines);
    const bad = rev.type === "sales" && rev.writtenTotal && Math.round(tot) !== Math.round(rev.writtenTotal);
    return (
      <div style={{ fontFamily: "sans-serif", color: t.text }}>
        <div style={{ ...card }}>
          <div style={{ fontWeight: 800, fontSize: 16 }}>{KIND[rev.type === "sales" ? "sales" : rev.type]} {rev.staff ? "· " + rev.staff : ""}</div>
          <div style={{ fontSize: 12, opacity: .75, margin: "4px 0 10px" }}>Kagua kisha hifadhi. Kijani = imetambulika, njano = angalia, nyekundu = chagua bidhaa. / Check, then save.</div>
          <label style={{ fontSize: 12, fontWeight: 700 }}>Tarehe / Date <input type="date" aria-label="Tarehe" value={rev.date} onChange={(e) => setRev({ ...rev, date: e.target.value })} style={{ ...inp, marginLeft: 8 }} /></label>
          {existing > 0 && rev.type === "sales" && <div style={{ marginTop: 8, padding: 8, borderRadius: 8, background: "#FEF0C7", color: "#7A2E0E", fontSize: 12 }}>⚠️ Tarehe hii tayari ina mauzo {fmt(existing)}. Kuhifadhi kutaongeza juu yake. / This date already has sales — saving adds to them.</div>}
        </div>
        {rev.image && <img src={rev.image} alt="Picha ya ukurasa" style={{ width: "100%", maxHeight: 260, objectFit: "contain", borderRadius: 12, marginBottom: 12, background: "#0002" }} />}
        {rev.type === "receipt" ? (
          <div style={card}>
            {[["amount", "Kiasi / Amount (TZS)", "number"], ["bank", "Benki / Bank", "text"], ["depositor", "Aliyeweka / Depositor", "text"], ["reference", "Namba ya risiti / Reference", "text"]].map(([k, l, ty]) => (
              <label key={k} style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 8 }}>{l}
                <input type={ty} inputMode={ty === "number" ? "numeric" : undefined} value={rev[k]} onChange={(e) => setRev({ ...rev, [k]: ty === "number" ? toNum(e.target.value) : e.target.value })} style={{ ...inp, width: "100%", marginTop: 4 }} />
              </label>))}
          </div>
        ) : (
          <>
            {rev.type === "sales" && <div style={card}>
              {rev.lines.length === 0 && <div style={{ fontSize: 13, opacity: .85, marginBottom: 8 }}>Hakuna mistari iliyosomwa. {rev.writtenTotal > 0 ? "Picha ni ndogo au haijakaa vizuri — piga tena ukurasa ujaze picha nzima, karibu na kwa mwanga. / Photo too small or unclear — retake with the page filling the picture." : "/ No lines read."}</div>}
              {rev.lines.map((l, i) => {
                const col = l.itemId ? (l.why === "guess" ? "#B54708" : "#067647") : "#B42318";
                return (
                  <div key={i} style={{ borderLeft: "4px solid " + col, padding: "6px 0 10px 10px", marginBottom: 8, borderBottom: "1px solid " + t.border }}>
                    <div style={{ fontSize: 12, opacity: .75 }}>Imeandikwa: <b>{l.raw}</b></div>
                    <select aria-label={"Bidhaa " + l.raw} value={l.itemId} onChange={(e) => { const it = items.find((x) => x.id === e.target.value); upd(i, { itemId: e.target.value, why: "pick", unit: l.unit || (it ? it.price : 0), amount: (l.qty || 1) * (l.unit || (it ? it.price : 0)) }); }} style={{ ...inp, width: "100%", margin: "4px 0" }}>
                      <option value="">— Chagua bidhaa / Pick item —</option>
                      {items.map((it) => <option key={it.id} value={it.id}>{it.sw}</option>)}
                    </select>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <input aria-label="Idadi" type="number" inputMode="numeric" value={l.qty} min="0" onChange={(e) => { const q = toNum(e.target.value); upd(i, { qty: q, amount: q * l.unit }); }} style={{ ...inp, width: 64 }} />
                      <span>×</span>
                      <input aria-label="Bei" type="number" inputMode="numeric" value={l.unit} onChange={(e) => { const u = toNum(e.target.value); upd(i, { unit: u, amount: u * l.qty }); }} style={{ ...inp, width: 92 }} />
                      <b style={{ marginLeft: "auto" }}>{fmt(l.qty * l.unit)}</b>
                      <button aria-label="Ondoa mstari" onClick={() => setRev((v) => ({ ...v, lines: v.lines.filter((_, k) => k !== i) }))} style={{ ...btn("#98A2B3"), padding: "8px 11px" }}>✕</button>
                    </div>
                    {l.off && <div style={{ fontSize: 11, color: "#B54708", marginTop: 3 }}>Bei ya menyu ni {fmt(l.menuPrice)} — umeandika {fmt(l.unit)} / menu price differs</div>}
                    {l.mathBad && <div style={{ fontSize: 11, color: "#B42318", marginTop: 3 }}>Hesabu ya mstari haikubaliani / line maths does not add up</div>}
                  </div>);
              })}
              <button onClick={() => setRev((v) => ({ ...v, lines: [...v.lines, { k: Date.now(), raw: "(mstari mpya / new line)", qty: 1, unit: 0, amount: 0, section: "", itemId: "", serve: "bottle", score: 0, why: "none", menuPrice: 0, off: false, mathBad: false }] }))} style={{ ...btn(t.gold || "#B8860B"), padding: "9px 12px" }}>+ Ongeza mstari / Add line</button>
            </div>}
            <div style={card}>
              <div style={{ fontWeight: 800, marginBottom: 6 }}>Matumizi / Spending</div>
              {rev.spending.length === 0 && <div style={{ fontSize: 12, opacity: .7 }}>Hakuna. / None.</div>}
              {rev.spending.map((s, i) => (
                <div key={i} style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                  <input aria-label="Maelezo" value={s.desc} onChange={(e) => updSp(i, { desc: e.target.value })} style={{ ...inp, flex: "1 1 120px" }} />
                  <input aria-label="Kiasi" type="number" inputMode="numeric" value={s.amount} onChange={(e) => updSp(i, { amount: toNum(e.target.value) })} style={{ ...inp, width: 100 }} />
                  <select aria-label="Aina" value={s.cat} onChange={(e) => updSp(i, { cat: e.target.value })} style={{ ...inp, flex: "1 1 120px" }}>{COSTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  <button aria-label="Ondoa" onClick={() => setRev((v) => ({ ...v, spending: v.spending.filter((_, k) => k !== i) }))} style={{ ...btn("#98A2B3"), padding: "8px 11px" }}>✕</button>
                </div>))}
              <button onClick={() => setRev((v) => ({ ...v, spending: [...v.spending, { k: Date.now(), desc: "", amount: 0, cat: "ingredients" }] }))} style={{ ...btn(t.gold || "#B8860B"), padding: "9px 12px" }}>+ Ongeza / Add</button>
            </div>
          </>
        )}
        <div style={{ ...card, position: "sticky", bottom: 8 }}>
          {rev.type === "sales" && <div style={{ fontSize: 14, marginBottom: 8 }}>
            Jumla ya mistari / Lines total: <b>{fmt(tot)}</b>
            {rev.writtenTotal > 0 && <div style={{ color: bad ? "#B42318" : "#067647", fontWeight: 700 }}>{bad ? "⚠️ Ukurasa unasema " + fmt(rev.writtenTotal) + " — tofauti " + fmt(Math.abs(tot - rev.writtenTotal)) : "✓ Inalingana na jumla ya ukurasa " + fmt(rev.writtenTotal)}</div>}
            {rev.type === "sales" && (rev.lipa > 0 || rev.mkononi > 0) && (() => { const pay = rev.lipa + rev.mkononi, ok2 = Math.round(pay) === Math.round(tot); return <div style={{ marginTop: 4, fontSize: 13 }}>📱 Lipa {fmt(rev.lipa)} + 💵 Mkononi {fmt(rev.mkononi)} = <b>{fmt(pay)}</b><div style={{ color: ok2 ? "#067647" : "#B42318", fontWeight: 700 }}>{ok2 ? "✓ Malipo yanalingana na mauzo" : "⚠️ Malipo na mauzo vinatofautiana kwa " + fmt(Math.abs(pay - tot)) + " / payments differ from sales"}</div></div>; })()}
            {rev.lines.some((l) => !l.itemId) && <div style={{ color: "#B42318" }}>Mistari nyekundu haitahifadhiwa hadi uchague bidhaa. / Red lines are skipped.</div>}
          </div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button disabled={!!busy} onClick={saveAll} style={{ ...btn("#067647"), flex: 1, opacity: busy ? .6 : 1 }}>{busy || "✓ Hifadhi yote / Save all"}</button>
            <button disabled={!!busy} onClick={() => setRev(null)} style={btn("#667085")}>{rev.from ? "Funga" : "Piga tena"}</button>
          </div>
        </div>
        {msg && <div role="status" style={{ ...card, color: msg[0] === "ok" ? "#067647" : "#B42318", fontWeight: 700 }}>{msg[1]}</div>}
      </div>);
  }

  return (
    <div style={{ fontFamily: "sans-serif", color: t.text }}>
      <div style={card}>
        <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>📥 Kikasha / Inbox</div>
        <div style={{ fontSize: 12, opacity: .75, marginBottom: 10 }}>Wafanyakazi wanatuma picha au mauzo kwa <b>jikolabibijjj.com/mauzo</b>. Wewe unakagua na kuhifadhi kwa mguso mmoja.</div>
        {rows.length === 0 && <div style={{ fontSize: 13, opacity: .7 }}>Hakuna kitu kipya. / Nothing new.</div>}
        {rows.map((r) => (
          <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 0", borderTop: "1px solid " + t.border }}>
            <div style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
              <b>{r.kind === "tap" ? "👆 Mauzo yaliyogusiwa" : r.payload && r.payload.kind === "receipt" || r.kind === "receipt" ? "🏦 Risiti ya benki" : r.payload && r.payload.kind === "buying" ? "🛒 Manunuzi" : "📒 Ukurasa wa mauzo"}</b>
              <div style={{ opacity: .75 }}>{r.staff_name} · {r.biz_date}</div>
            </div>
            <button disabled={!!busy} onClick={() => openRow(r)} style={btn("#0F766E")}>Kagua</button>
            <button aria-label="Ruka" disabled={!!busy} onClick={() => skip(r.id)} style={{ ...btn("#98A2B3"), padding: "12px 11px" }}>✕</button>
          </div>))}
      </div>
      <div style={card}>
        <div style={{ fontWeight: 800, marginBottom: 8 }}>📷 Pakia picha mwenyewe / Upload a photo yourself</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          <select aria-label="Aina ya picha" value={kind} onChange={(e) => setKind(e.target.value)} style={{ ...inp, flex: "1 1 160px" }}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <input aria-label="Tarehe" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inp} />
        </div>
        <label style={{ ...btn("#0F766E"), display: "block", textAlign: "center", opacity: busy ? .6 : 1 }}>{busy || "📷 Chagua picha / Choose photo"}
          <input type="file" accept="image/*" disabled={!!busy} style={{ display: "none" }} onChange={(e) => { pick(e.target.files && e.target.files[0]); e.target.value = ""; }} />
        </label>
      </div>
      <div style={card}>
        <div style={{ fontWeight: 800 }}>🏦 Amana za benki / Bank deposits</div>
        <div style={{ fontSize: 13, margin: "6px 0" }}>Mwezi huu / This month: <b>{fmt(depMonth)}</b></div>
        {deps.slice(0, 8).map((d) => <div key={d.id} style={{ fontSize: 12, display: "flex", justifyContent: "space-between", borderTop: "1px solid " + t.border, padding: "5px 0" }}><span>{d.dep_date} · {d.bank || "—"}</span><b>{fmt(d.amount)}</b></div>)}
      </div>
      {msg && <div role="status" style={{ ...card, color: msg[0] === "ok" ? "#067647" : "#B42318", fontWeight: 700 }}>{msg[1]}</div>}
    </div>);
}
