import { useState, useEffect, useMemo, useCallback } from "react";
import { menu, sections } from "../data/menu";
import { supabase } from "../lib/supabase";
import { useAdmin } from "../admin/AdminContext";
import { darISO } from "../lib/festivals";
import MonthlyReport from "./MonthlyReport";
import { buildReview, buildPurchases, sumPurchases, norm, sumLines, toNum } from "../lib/inbox";

const COSTS = [["ingredients", "Malighafi / Ingredients"], ["gas", "Gesi / Gas"], ["walinzi", "Mlinzi-Usafi / Guard-Cleaner"], ["matengenezo", "Matengenezo / Repairs"], ["other", "Nyingine / Other"]];
const KIND = { auto: "🤖 Acha AI ijue / Let AI decide", sales: "📒 Mauzo / Sales page", buying: "🛒 Manunuzi / Buying", receipt: "🏦 Risiti ya benki / Bank slip" };

// The shared trim-to-page tool lives in /cropper.js (also used by the staff page)
function loadCropper() {
  return new Promise((res) => {
    if (window.JLBCrop) return res(window.JLBCrop);
    const sc = document.createElement("script"); sc.src = "/cropper.js";
    sc.onload = () => res(window.JLBCrop || null); sc.onerror = () => res(null);
    document.head.appendChild(sc);
  });
}
const PURCHASE_CATS = [["bulk_beer", "🍺 Bia / Beer"], ["bulk_spirits", "🥃 Pombe kali / Spirits"], ["bulk_cold_drinks", "🥤 Vinywaji baridi / Soft drinks"], ["bulk_ingredients", "🍛 Malighafi / Ingredients"], ["bulk_other", "📦 Nyingine / Other"]];

// V143: review gate; never silently omit a malformed line or submit an empty import.
function inboxReview143(rev,items,manager=false,asOf=darISO()){
  if(!rev)return {valid:false,reason:"Hakuna ukaguzi / No review"};
  const n=v=>v!==null&&v!==undefined&&String(v).trim()!==""&&Number.isFinite(Number(v))?Number(v):null;
  const positive=v=>n(v)!==null&&n(v)>0;
  const validDate=typeof rev.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(rev.date)&&rev.date<=asOf&&rev.date>="2026-05-06"&&Number.isFinite(Date.parse(rev.date+"T12:00:00Z"))&&new Date(rev.date+"T12:00:00Z").toISOString().slice(0,10)===rev.date;
  const expenses=rev.spending||[],lines=rev.lines||[],purchases=rev.purchases||[];
  const hasPay=positive(rev.lipa)||positive(rev.mkononi);
  if([rev.lipa,rev.mkononi].some(v=>v!==undefined&&v!==null&&(n(v)===null||n(v)<0)))return {valid:false,reason:"Kagua mgawanyo wa malipo / Check payment amounts"};
  if(!validDate)return {valid:false,reason:"Tarehe si sahihi / Invalid business date"};
  if(manager&&(rev.type!=="sales"||expenses.length>0||hasPay))return {valid:false,reason:"Mmiliki akague ukurasa wenye gharama au malipo / Owner must review a page with costs or payment totals"};
  if(rev.type==="receipt")return {valid:positive(rev.amount),reason:"Weka kiasi chanya / Enter a positive amount",warn:false};
  if(!["sales","buying"].includes(rev.type))return {valid:false,reason:"Aina haijulikani / Unknown type"};
  if(expenses.some(l=>!positive(l.amount)))return {valid:false,reason:"Kagua kila gharama / Check every expense line"};
  if(rev.type==="sales"&&lines.some(l=>!items.some(it=>it.id===l.itemId)||!positive(l.qty)||!positive(l.unit)))return {valid:false,reason:"Chagua bidhaa na kiasi/bei chanya kwa kila mstari / Resolve every item, quantity and price"};
  if(rev.type==="buying"&&purchases.some(l=>!positive(l.amount)&&!(positive(l.qty)&&positive(l.unit))))return {valid:false,reason:"Kagua kila mstari wa manunuzi / Check every purchase line"};
  if(!(expenses.length+(rev.type==="sales"?lines.length:purchases.length)))return {valid:false,reason:"Hakuna mistari ya kuhifadhi / No rows to save"};
  const total=rev.type==="sales"?sumLines(lines):sumPurchases(purchases);
  const warn=hasPay||positive(rev.writtenTotal)&&Math.round(total)!==Math.round(rev.writtenTotal)||lines.some(l=>l.off||l.mathBad||l.why==="guess")||purchases.some(l=>l.mathBad);
  return {valid:true,warn,hasPay};
}
// Kikasha: staff send photos / taps from Tanzania, the owner reviews here and saves in one tap.
export default function Kikasha({ t, fmt, dark, showFinancialReport=false, groupCosts, groupLabels, manager=false }) {
  const A = useAdmin();
  const { prices, recordSale, recordCost, customItems = [], menuEdits = {}, allSales = [] } = A;
  const [rows, setRows] = useState([]);
  const [queueState,setQueueState]=useState("loading");
  const [ack,setAck]=useState(false);
  const [deps, setDeps] = useState([]);
  const [aliases, setAliases] = useState({});
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const [rev, setRev] = useState(null);      // review in progress
  const [kind, setKind] = useState("auto");
  const [date, setDate] = useState(darISO());
  const [pickI, setPickI] = useState(null);
  const [pq, setPq] = useState("");
  const [open, setOpen] = useState({});

  const [extra, setExtra] = useState([]);   // items saved "as written" (not on the menu)
  const items = useMemo(() => {
    const secName = (id) => { const s = sections.find((x) => x.id === id); return s ? s.name.sw : ""; };
    const base = menu.filter((m) => !menuEdits[m.id]?.hidden).map((m) => ({ id: m.id, sw: m.name.sw, en: m.name.en, section: m.section, sectionName: secName(m.section), price: prices[m.id] ?? m.price ?? (m.sizes ? m.sizes[0].price : 0), prices: [prices[m.id] ?? m.price, ...(m.sizes ? m.sizes.map((z) => z.price) : [])].filter((x) => x != null), sizes: m.sizes, tot: 0, ref: m }));
    const cust = customItems.map((c) => ({ id: "c:" + c.id, sw: c.sw, en: c.en || "", section: "custom", sectionName: c.sectionName || "", price: parseInt(String(c.pr).replace(/\D/g, ""), 10) || 0, tot: c.tot, ref: { id: c.id, section: "custom", name: { sw: c.sw, en: c.en || c.sw }, price: parseInt(String(c.pr).replace(/\D/g, ""), 10) || 0 } }));
    return [...base, ...cust, ...extra];
  }, [prices, customItems, menuEdits, extra]);

  const load = useCallback(async () => {
    if (!supabase){setQueueState("error");return;}
    setQueueState("loading");
    const [a, b, c] = await Promise.all([
      supabase.from("sales_inbox").select("id,created_at,biz_date,kind,staff_name,payload,status").eq("status", "new").order("created_at", { ascending: false }).limit(60),
      manager?Promise.resolve({data:[]}):supabase.from("bank_deposits").select("*").order("dep_date", { ascending: false }).limit(200),
      supabase.from("inbox_aliases").select("alias,item_id"),
    ]);
    if (a.data) setRows(a.data);
    setQueueState(a.error?"error":"ok");
    if (b.data) setDeps(b.data);
    if (c.data) { const m = {}; c.data.forEach((r) => { m[r.alias] = r.item_id; }); setAliases(m); }
    if (a.error || b.error) setMsg(["bad", "Jedwali bado halijawekwa — endesha SQL ya Kikasha kwanza / Run the Kikasha SQL first"]);
  }, [manager]);
  useEffect(() => { load().catch(()=>setQueueState("error")); }, [load]);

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
    setPickI(null); setPq(""); setOpen({}); setAck(false);
    const rk = read.kind || (k === "photo" ? "sales" : k);
    if(manager&&(rk!=="sales"||(read.spending||[]).length||toNum(read.lipa)>0||toNum(read.mkononi)>0)){setMsg(["bad","Mmiliki akague ukurasa wenye gharama au malipo / Owner must review this submission"]);return;}
    const date2 = /^\d{4}-\d\d-\d\d$/.test(read.date || "") ? read.date : d;
    if (rk === "receipt") { setRev({ type: "receipt", from, image, date: date2, amount: toNum(read.amount), bank: read.bank || "", depositor: read.depositor || "", reference: read.reference || "", notes: read.notes || "" }); return; }
    if (rk === "buying") { setRev({ type: "buying", from, image, date: date2, ...buildPurchases(read) }); return; }
    const r = buildReview(read, items.map((i) => ({ ...i })), aliases, (it) => it.price);
    setRev({ type: "sales", from, image, date: date2, ...r });
  }

  async function pick(file) {
    if (!file) return;
    try {
      const C = await loadCropper();
      if (!C) { setMsg(["bad", "Zana ya kupunguza picha haikupakia — onyesha upya ukurasa / Crop tool did not load — reload the page"]); return; }
      const u = await C.open(file, { maxSide: 2200, quality: 0.85, maxChars: 1900000 });
      if (u) await readPhoto(u, kind, date, null);
    } catch { setMsg(["bad", "Picha haikufunguka / Photo failed to open"]); }
  }

  async function openRow(r) {
    setMsg(null);setAck(false);
    if(manager&&(r.kind==="receipt"||["buying","receipt"].includes(r.payload?.kind))){setMsg(["bad","Mmiliki akague / Owner review required"]);return;}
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

  async function skip(id) { const r=rows.find(x=>x.id===id);if(manager&&(r?.kind==="receipt"||["buying","receipt"].includes(r?.payload?.kind)))return;if(!window.confirm("Ruka ujumbe huu? / Skip this submission?"))return;try{const {error}=await supabase.from("sales_inbox").update({ status: "skipped" }).eq("id", id);if(error)throw error;await load();}catch{setMsg(["bad","Haijathibitishwa / Skip unconfirmed"]);} }
  const upd = (i, p) => setRev((v) => ({ ...v, lines: v.lines.map((l, k) => (k === i ? { ...l, ...p } : l)) }));
  const updSp = (i, p) => setRev((v) => ({ ...v, spending: v.spending.map((l, k) => (k === i ? { ...l, ...p } : l)) }));

  const existing = useMemo(() => (rev && rev.date ? allSales.filter((s) => s.sale_date === rev.date).reduce((a, s) => a + (s.total_price || 0), 0) : 0), [rev && rev.date, allSales]);

  useEffect(()=>{setAck(false);},[rev]);
  const gate=inboxReview143(rev,items,manager);
  const needsAck=!!rev&&(gate.warn||rev.type==="sales"&&existing>0);
  async function saveAll() {
    if (!rev || busy||!gate.valid||needsAck&&!ack) return;
    setBusy("Inahifadhi… / Saving…");
    try {
      if (rev.type === "receipt") {
        if (!rev.amount) { setMsg(["bad", "Weka kiasi / Enter the amount"]); return; }
        const { error } = await supabase.from("bank_deposits").insert({ dep_date: rev.date, amount: Math.round(rev.amount), bank: rev.bank, depositor: rev.depositor, reference: rev.reference, note: rev.notes });
        if (error) { setMsg(["bad", "Haikuhifadhiwa: " + error.message]); return; }
      } else if (rev.type === "buying") {
        for (const [i,l] of rev.purchases.filter((x) => x.amount > 0 || (x.qty > 0 && x.unit > 0)).entries()) await recordCost(l.cat, l.raw + (l.qty > 1 ? " x" + l.qty : "") + (l.unit ? " @" + l.unit : ""), Math.round(l.qty * l.unit) || l.amount, rev.date, "bulk", rev.from?`inbox:${rev.from}:purchase:${i}`:undefined);
        for (const [i,s2] of rev.spending.filter((x) => x.amount > 0).entries()) await recordCost(s2.cat, s2.desc || s2.cat, s2.amount, rev.date, "daily",rev.from?`inbox:${rev.from}:expense:${i}`:undefined);
      } else {
        const good = rev.lines.filter((l) => l.itemId && l.qty > 0 && l.unit > 0);
        for (const [i,l] of good.entries()) {
          const it = items.find((x) => x.id === l.itemId);
          await recordSale(it.ref, l.qty, l.svc || "pickup", rev.date, l.unit,rev.from?`inbox:${rev.from}:sale:${i}`:undefined);
          const key = norm(l.raw);
          if (key && l.why !== "tap" && l.why !== "alias" && l.why !== "written" && supabase) supabase.from("inbox_aliases").upsert({ alias: key, item_id: l.itemId, updated_at: new Date().toISOString() }).then(() => {});
        }
        for (const [i,s] of rev.spending.filter((x) => x.amount > 0).entries()) await recordCost(s.cat, s.desc || s.cat, s.amount, rev.date, "daily",rev.from?`inbox:${rev.from}:expense:${i}`:undefined);
        if (supabase && (rev.lipa > 0 || rev.mkononi > 0)) { const {error}=await supabase.from("day_pay_split").upsert({ biz_date: rev.date, lipa: Math.round(rev.lipa || 0), mkononi: Math.round(rev.mkononi || 0), updated_at: new Date().toISOString() }); if(error)throw error; }
      }
      if (rev.from) {const {error}=await supabase.from("sales_inbox").update({ status: "done" }).eq("id", rev.from);if(error){setMsg(["bad","Ombi limetumwa lakini hali ya Kikasha haijathibitishwa. Hakiki rekodi kabla ya kurudia / Submitted but inbox status unconfirmed. Verify records before retrying."]);setRev(null);load();return;}}
      setMsg(["ok", "Ombi limetumwa. Hakiki rekodi kabla ya kurudia / Submitted. Verify records before retrying."]); setRev(null); load();
    } catch (e) { setMsg(["bad", "Huenda baadhi ya mistari imehifadhiwa; hakiki rekodi kabla ya kurudia / Some rows may have saved; verify records before retrying"]); setRev(null); } finally { setBusy(""); }
  }

  const card = { background: t.cardBg, border: "1px solid " + t.border, borderRadius: 14, padding: 14, marginBottom: 12 };
  const inp = { boxSizing:"border-box",maxWidth:"100%",padding: "10px 8px", borderRadius: 8, border: "1px solid " + t.border, background: t.bg2, color: t.text, fontSize: 14, fontFamily: "sans-serif", minWidth: 0 };
  const btn = (c) => ({ border: "none", borderRadius: 10, padding: "12px 14px", fontFamily: "sans-serif", fontWeight: 800, fontSize: 14, background: c, color: "#fff", cursor: "pointer" });

  const month = darISO().slice(0, 7);
  const depMonth = deps.filter((d) => d.dep_date.slice(0, 7) === month).reduce((a, d) => a + Number(d.amount), 0);

  if (rev) {
    const tot = rev.type === "receipt" ? rev.amount : rev.type === "buying" ? sumPurchases(rev.purchases) : sumLines(rev.lines);
    const bad = (rev.type === "sales" || rev.type === "buying") && rev.writtenTotal && Math.round(tot) !== Math.round(rev.writtenTotal);
    if(manager&&!gate.valid&&(rev.type!=="sales"||(rev.spending||[]).length||rev.lipa>0||rev.mkononi>0))return <div style={card}><p>{gate.reason}</p><button onClick={()=>setRev(null)} style={btn("#667085")}>Funga / Close</button></div>;
    return (
      <div style={{ fontFamily: "sans-serif", color: t.text }}> 
        <div style={{ ...card }}>
          <div style={{ fontWeight: 800, fontSize: 16 }}>{KIND[rev.type === "sales" ? "sales" : rev.type]} {rev.staff ? "· " + rev.staff : ""}</div>
          <div style={{ fontSize: 12, opacity: .75, margin: "4px 0 10px" }}>Kagua kisha hifadhi. Kijani = imetambulika, njano = angalia, nyekundu = chagua bidhaa. / Check, then save.</div>
          <label style={{ fontSize: 12, fontWeight: 700 }}>Tarehe / Date <input type="date" min="2026-05-06" max={darISO()} aria-label="Tarehe" value={rev.date} onChange={(e) => setRev({ ...rev, date: e.target.value })} style={{ ...inp, marginLeft: 8 }} /></label>
          {!manager&&existing > 0 && rev.type === "sales" && <div style={{ marginTop: 8, padding: 8, borderRadius: 8, background: "#FEF0C7", color: "#7A2E0E", fontSize: 12 }}>⚠️ Tarehe hii tayari ina mauzo {fmt(existing)}. Kuhifadhi kutaongeza juu yake. / This date already has sales — saving adds to them.</div>}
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
            {rev.type === "sales" && (() => {
              const itemName = (id) => { const it = items.find((x) => x.id === id); return it ? it.sw : ""; };
              const chose = (i, id) => { const it = items.find((x) => x.id === id); const l = rev.lines[i]; const unit = l.unit || (it ? it.price : 0); upd(i, { itemId: id, why: "pick", unit, amount: (l.qty || 1) * unit, sugg: (l.sugg || []).filter((x) => x !== id) }); setPickI(null); setPq(""); setOpen((o) => ({ ...o, [i]: false })); };
              const needs = (l) => !l.itemId || l.why === "guess" || l.off || l.mathBad;
              const nRed = rev.lines.filter((l) => !l.itemId).length, nYel = rev.lines.filter((l) => l.itemId && needs(l)).length, nOk = rev.lines.length - nRed - nYel;
              const words = norm(pq).split(" ").filter(Boolean);
              const hits = pickI === null ? [] : items.filter((it) => { const h = norm(it.sw + " " + it.en + " " + it.sectionName); return words.every((w) => h.includes(w)); }).slice(0, 30);
              return (
                <div style={card}>
                  {rev.lines.length === 0 && <div style={{ fontSize: 13, opacity: .85, marginBottom: 8 }}>Hakuna mistari iliyosomwa. {rev.writtenTotal > 0 ? "Picha ni ndogo au haijakaa vizuri — piga tena ukurasa ujaze picha nzima, karibu na kwa mwanga. / Photo too small or unclear — retake with the page filling the picture." : "/ No lines read."}</div>}
                  {rev.lines.length > 0 && <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>✅ {nOk} sawa · 🟠 {nYel} angalia · 🔴 {nRed} chagua <span style={{ fontWeight: 400, opacity: .7 }}>(kijani kinaweza kuachwa / green can be left)</span></div>}
                  {rev.lines.map((l, i) => {
                    const expanded = needs(l) || open[i];
                    const col = l.itemId ? (l.why === "guess" ? "#B54708" : "#067647") : "#B42318";
                    if (!expanded) return (
                      <button key={l.k} onClick={() => setOpen((o) => ({ ...o, [i]: true }))} aria-label={"Badilisha " + l.raw} style={{ display: "flex", width: "100%", textAlign: "left", alignItems: "center", gap: 8, padding: "8px 0 8px 10px", borderLeft: "4px solid " + col, borderTop: 0, borderRight: 0, borderBottom: "1px solid " + t.border, background: "transparent", color: t.text, fontFamily: "sans-serif", fontSize: 13, cursor: "pointer" }}>
                        <span style={{ flex: 1, minWidth: 0 }}><b>{l.qty}×</b> {itemName(l.itemId)}{l.svc ? " · " + l.svc : ""}<span style={{ opacity: .85 }}> ← {l.raw}</span></span>
                        <b>{fmt(l.qty * l.unit)}</b>
                      </button>);
                    return (
                      <div key={l.k} style={{ borderLeft: "4px solid " + col, padding: "6px 0 10px 10px", marginBottom: 8, borderBottom: "1px solid " + t.border }}>
                        <div style={{ fontSize: 12, opacity: .75 }}>Imeandikwa: <b>{l.raw}</b>{l.svc ? " · " + l.svc : ""}</div>
                        <button onClick={() => { setPickI(pickI === i ? null : i); setPq(""); }} aria-label={"Bidhaa " + l.raw} style={{ ...inp, width: "100%", margin: "4px 0", textAlign: "left", fontWeight: 700, cursor: "pointer" }}>{l.itemId ? itemName(l.itemId) : "🔍 Tafuta bidhaa / Search item"} ▾</button>
                        {!l.itemId && pickI !== i && l.raw && <button onClick={() => { const id = "w:" + norm(l.raw).replace(/\s+/g, "-").slice(0, 40); setExtra((x) => x.some((e) => e.id === id) ? x : [...x, { id, sw: l.raw, en: l.raw, section: "kikasha", sectionName: "Kikasha", price: l.unit || 0, prices: [l.unit || 0], tot: 0, ref: { id, section: "kikasha", name: { sw: l.raw, en: l.raw }, price: l.unit || 0 } }]); upd(i, { itemId: id, why: "written" }); setOpen((o) => ({ ...o, [i]: false })); }} style={{ ...btn("#667085"), padding: "8px 10px", fontSize: 12, marginBottom: 6 }}>💾 Hifadhi kama ilivyoandikwa / Save as written</button>}
                        {pickI !== i && (l.sugg || []).length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "2px 0 6px" }}>
                          <span style={{ fontSize: 12, opacity: .7, alignSelf: "center" }}>Labda:</span>
                          {l.sugg.map((id) => <button key={id} onClick={() => chose(i, id)} style={{ ...btn("#0F766E"), padding: "8px 10px", fontSize: 13 }}>{itemName(id)}</button>)}
                        </div>}
                        {pickI === i && <div style={{ border: "1px solid " + t.border, borderRadius: 10, padding: 8, margin: "4px 0 8px" }}>
                          <input aria-label="Tafuta bidhaa" autoFocus value={pq} onChange={(e) => setPq(e.target.value)} placeholder="andika herufi chache… / type a few letters" style={{ ...inp, width: "100%" }} />
                          <div style={{ maxHeight: 220, overflowY: "auto", marginTop: 6 }}>
                            {hits.length === 0 && <div style={{ fontSize: 12, opacity: .7, padding: 6 }}>Hakuna. / None.</div>}
                            {hits.map((it) => <button key={it.id} onClick={() => chose(i, it.id)} style={{ display: "block", width: "100%", textAlign: "left", padding: "11px 8px", border: 0, borderBottom: "1px solid " + t.border, background: "transparent", color: t.text, fontFamily: "sans-serif", fontSize: 14, cursor: "pointer" }}>{it.sw} <span style={{ opacity: .6 }}>· {fmt(it.price)}</span></button>)}
                          </div>
                        </div>}
                        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                          <input aria-label="Idadi" type="number" inputMode="decimal" value={l.qty} min="0" step="any" onChange={(e) => { const q = toNum(e.target.value); upd(i, { qty: q, amount: q * l.unit }); }} style={{ ...inp, width: 64 }} />
                          <span>×</span>
                          <input aria-label="Bei" type="number" inputMode="numeric" value={l.unit} onChange={(e) => { const u = toNum(e.target.value); upd(i, { unit: u, amount: u * l.qty }); }} style={{ ...inp, width: 92 }} />
                          <b style={{ marginLeft: "auto" }}>{fmt(l.qty * l.unit)}</b>
                          <button aria-label="Ondoa mstari" onClick={() => setRev((v) => ({ ...v, lines: v.lines.filter((_, k) => k !== i) }))} style={{ ...btn("#98A2B3"), padding: "8px 11px" }}>✕</button>
                        </div>
                        {l.off && <div style={{ fontSize: 11, color: "#B54708", marginTop: 3 }}>Bei ya menyu ni {fmt(l.menuPrice)} — umeandika {fmt(l.unit)}. <button onClick={() => upd(i, { off: false })} style={{ border: 0, background: "transparent", color: "#067647", fontWeight: 800, textDecoration: "underline", fontSize: 11, cursor: "pointer", padding: 0 }}>Sawa, tumia {fmt(l.unit)}</button></div>}
                        {l.mathBad && <div style={{ fontSize: 11, color: "#B42318", marginTop: 3 }}>Hesabu ya mstari haikubaliani / line maths does not add up. <button onClick={() => upd(i, { mathBad: false })} style={{ border: 0, background: "transparent", color: "#067647", fontWeight: 800, textDecoration: "underline", fontSize: 11, cursor: "pointer", padding: 0 }}>Nimekagua</button></div>}
                        {l.itemId && !needs(l) && <button onClick={() => setOpen((o) => ({ ...o, [i]: false }))} style={{ marginTop: 6, border: 0, background: "transparent", color: "#067647", fontWeight: 800, fontSize: 12, cursor: "pointer", padding: 0 }}>✓ Maliza / Done</button>}
                      </div>);
                  })}
                  <button onClick={() => setRev((v) => ({ ...v, lines: [...v.lines, { k: Date.now(), raw: "(mstari mpya / new line)", svc: "", sugg: [], qty: 1, unit: 0, amount: 0, section: "", itemId: "", serve: "bottle", score: 0, why: "none", menuPrice: 0, off: false, mathBad: false }] }))} style={{ ...btn(t.gold || "#B8860B"), padding: "9px 12px" }}>+ Ongeza mstari / Add line</button>
                </div>);
            })()}
            {rev.type === "buying" && <div style={card}>
              <div style={{ fontWeight: 800, marginBottom: 4 }}>🛒 Manunuzi ya akiba / Stock purchases</div>
              <div style={{ fontSize: 12, opacity: .8, marginBottom: 8 }}>Yanahifadhiwa kama manunuzi ya jumla (bulk) kwenye ripoti. / Saved as bulk purchases in reports.</div>
              {rev.purchases.length === 0 && <div style={{ fontSize: 13, opacity: .85 }}>Hakuna manunuzi yaliyosomwa. / No purchases read.</div>}
              {rev.purchases.map((l, i) => {
                const up = (p2) => setRev((v) => ({ ...v, purchases: v.purchases.map((x, k) => (k === i ? { ...x, ...p2 } : x)) }));
                return (
                  <div key={l.k} style={{ borderLeft: "4px solid " + (l.mathBad ? "#B54708" : "#067647"), padding: "6px 0 10px 10px", marginBottom: 8, borderBottom: "1px solid " + t.border }}>
                    <input aria-label="Jina la bidhaa" value={l.raw} onChange={(e) => up({ raw: e.target.value })} style={{ ...inp, width: "100%", fontWeight: 700, marginBottom: 6 }} />
                    <select aria-label={"Aina ya " + l.raw} value={l.cat} onChange={(e) => up({ cat: e.target.value })} style={{ ...inp, width: "100%", marginBottom: 6 }}>{PURCHASE_CATS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <input aria-label="Idadi" type="number" inputMode="decimal" step="any" value={l.qty} onChange={(e) => { const q = toNum(e.target.value); up({ qty: q, amount: q * l.unit }); }} style={{ ...inp, width: 64 }} />
                      <span>×</span>
                      <input aria-label="Bei" type="number" inputMode="numeric" value={l.unit} onChange={(e) => { const u = toNum(e.target.value); up({ unit: u, amount: u * l.qty, mathBad: false }); }} style={{ ...inp, width: 100 }} />
                      <b style={{ marginLeft: "auto" }}>{fmt(l.qty * l.unit)}</b>
                      <button aria-label="Ondoa manunuzi" onClick={() => setRev((v) => ({ ...v, purchases: v.purchases.filter((_, k) => k !== i) }))} style={{ ...btn("#98A2B3"), padding: "8px 11px" }}>✕</button>
                    </div>
                    {l.mathBad && <div style={{ fontSize: 11, color: "#B54708", marginTop: 3 }}>Hesabu ya mstari haikubaliani / line maths differs from the page.</div>}
                  </div>);
              })}
              <button onClick={() => setRev((v) => ({ ...v, purchases: [...v.purchases, { k: Date.now(), raw: "", qty: 1, unit: 0, amount: 0, cat: "bulk_other", mathBad: false }] }))} style={{ ...btn(t.gold || "#B8860B"), padding: "9px 12px" }}>+ Ongeza / Add</button>
            </div>}
            {!manager&&<div style={card}>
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
            </div>}
          </>
        )}
        <div style={{ ...card, position: "sticky", bottom: 8 }}>
          {(rev.type === "sales" || rev.type === "buying") && <div style={{ fontSize: 14, marginBottom: 8 }}>
            Jumla ya mistari / Lines total: <b>{fmt(tot)}</b>
            {rev.writtenTotal > 0 && <div style={{ color: bad ? "#B42318" : "#067647", fontWeight: 700 }}>{bad ? "⚠️ Ukurasa unasema " + fmt(rev.writtenTotal) + " — tofauti " + fmt(Math.abs(tot - rev.writtenTotal)) : "✓ Inalingana na jumla ya ukurasa " + fmt(rev.writtenTotal)}</div>}
            {rev.type === "sales" && (rev.lipa > 0 || rev.mkononi > 0) && (() => { const pay = rev.lipa + rev.mkononi, ok2 = Math.round(pay) === Math.round(tot); return <div style={{ marginTop: 4, fontSize: 13 }}>📱 Lipa {fmt(rev.lipa)} + 💵 Mkononi {fmt(rev.mkononi)} = <b>{fmt(pay)}</b><div style={{ color: ok2 ? "#067647" : "#B42318", fontWeight: 700 }}>{ok2 ? "✓ Malipo yanalingana na mauzo" : "⚠️ Malipo na mauzo vinatofautiana kwa " + fmt(Math.abs(pay - tot)) + " / payments differ from sales"}</div></div>; })()}
            {rev.type === "sales" && rev.lines.some((l) => !l.itemId) && <div style={{ color: "#B42318" }}>Chagua bidhaa kwa kila mstari kabla ya kuhifadhi. / Resolve every line before submitting.</div>}
          </div>}
          {!gate.valid&&<p role="status" style={{fontSize:12,color:t.rd,overflowWrap:"anywhere"}}>{gate.reason}</p>}
          {needsAck&&<label style={{display:"flex",gap:8,alignItems:"start",fontSize:12,margin:"7px 0",lineHeight:1.4}}><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/>Nimekagua mistari na mauzo yaliyopo; mgawanyo wa malipo, ikiwa upo, utabadilisha jumla ya siku. / I checked the lines and existing sales; payment split, if present, replaces the day total.</label>}
          <div style={{ display: "flex", gap: 8 }}>
            <button disabled={!!busy||!gate.valid||needsAck&&!ack} onClick={saveAll} style={{ ...btn("#067647"), flex: 1, opacity: busy||!gate.valid||needsAck&&!ack ? .6 : 1 }}>{busy || "Wasilisha / Submit reviewed rows"}</button>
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
        <div style={{display:"flex",gap:8,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",marginBottom:8}}><b style={{fontSize:12}}>{queueState==="ok"?rows.length+" ujumbe uliopakiwa / loaded submissions (max 60)":queueState==="error"?"Haijapakia / Unavailable":"Inapakia / Loading"}</b><button onClick={()=>load().catch(()=>setQueueState("error"))} style={{...btn("#0F766E"),padding:"8px 10px",fontSize:11}}>Onyesha upya / Refresh</button></div>
        {queueState==="ok"&&rows.length===0&&<div style={{fontSize:13,opacity:.7}}>Hakuna kitu kipya / Nothing new.</div>}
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
          <select aria-label="Aina ya picha" value={kind} onChange={(e) => setKind(e.target.value)} style={{ ...inp, flex: "1 1 160px" }}>{Object.entries(KIND).filter(([k])=>!manager||k==="sales"||k==="auto").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <input aria-label="Tarehe" type="date" min="2026-05-06" max={darISO()} value={date} onChange={(e) => setDate(e.target.value)} style={inp} />
        </div>
        <label style={{ ...btn("#0F766E"), display: "block", textAlign: "center", opacity: busy ? .6 : 1 }}>{busy || "📷 Chagua picha / Choose photo"}
          <input type="file" accept="image/*" disabled={!!busy} style={{ display: "none" }} onChange={(e) => { pick(e.target.files && e.target.files[0]); e.target.value = ""; }} />
        </label>
      </div>
      {!manager&&showFinancialReport&&<MonthlyReport t={t} fmt={fmt} groupCosts={groupCosts} groupLabels={groupLabels} />}
      {!manager&&<div style={card}>
        <div style={{ fontWeight: 800 }}>🏦 Amana za benki / Bank deposits</div>
        <div style={{ fontSize: 13, margin: "6px 0" }}>Mwezi huu / This month: <b>{fmt(depMonth)}</b></div>
        {deps.slice(0, 8).map((d) => <div key={d.id} style={{ fontSize: 12, display: "flex", justifyContent: "space-between", borderTop: "1px solid " + t.border, padding: "5px 0" }}><span>{d.dep_date} · {d.bank || "—"}</span><b>{fmt(d.amount)}</b></div>)}
      </div>}
      {msg && <div role="status" style={{ ...card, color: msg[0] === "ok" ? "#067647" : "#B42318", fontWeight: 700 }}>{msg[1]}</div>}
    </div>);
}
