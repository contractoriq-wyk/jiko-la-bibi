import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { useAdmin } from "../admin/AdminContext";
import { darISO } from "../lib/festivals";

const ymAdd = (ym, n) => { const [y, m] = ym.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0"); };
const lastDay = (ym) => { const [y, m] = ym.split("-").map(Number); return ym + "-" + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0"); };
const MON = (ym) => new Date(ym + "-15T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" });

// Monthly report: sales, Lipa vs Mkononi, spending, and whether the cash that should be in the bank is there.
export default function MonthlyReport({ t, fmt }) {
  const { fetchRange } = useAdmin();
  const cur = darISO().slice(0, 7);
  const [ym, setYm] = useState(cur);
  const [data, setData] = useState(null);   // {sales, costs, split, deps}
  const [err, setErr] = useState("");
  const [splitOk, setSplitOk] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      setData(null); setErr("");
      try {
        const a = ym + "-01", b = lastDay(ym);
        const [r, sp, dp] = await Promise.all([
          fetchRange(a, b),
          supabase.from("day_pay_split").select("*").gte("biz_date", a).lte("biz_date", b),
          supabase.from("bank_deposits").select("*").gte("dep_date", a).lte("dep_date", b),
        ]);
        if (!live) return;
        setSplitOk(!sp.error);
        if (dp.error) { setErr(dp.error.message || "error"); }
        setData({ sales: r.sales || [], costs: r.costs || [], split: sp.error ? [] : sp.data || [], deps: dp.error ? [] : dp.data || [] });
      } catch (e) { if (live) { setErr(String((e && e.message) || e)); setData({ sales: [], costs: [], split: [], deps: [] }); } }
    })();
    return () => { live = false; };
  }, [ym]); // eslint-disable-line

  const R = useMemo(() => {
    if (!data) return null;
    const days = {};
    const day = (d) => (days[d] = days[d] || { sales: 0, lipa: 0, mkononi: 0, dep: 0, hasSplit: false });
    data.sales.forEach((s) => { day(s.sale_date).sales += Number(s.total_price) || 0; });
    data.split.forEach((s) => { const d = day(s.biz_date); d.lipa = Number(s.lipa) || 0; d.mkononi = Number(s.mkononi) || 0; d.hasSplit = true; });
    data.deps.forEach((s) => { day(s.dep_date).dep += Number(s.amount) || 0; });
    const sum = (k) => Object.values(days).reduce((a, d) => a + d[k], 0);
    const sales = sum("sales"), lipa = sum("lipa"), mkononi = sum("mkononi"), dep = sum("dep");
    const cost = (f) => data.costs.filter(f).reduce((a, c) => a + (Number(c.amount) || 0), 0);
    const costAll = cost(() => true), bulk = cost((c) => c.spending_type === "bulk"), daily = costAll - bulk;
    const byCat = {};
    data.costs.forEach((c) => { const k = c.category || "other"; byCat[k] = (byCat[k] || 0) + (Number(c.amount) || 0); });
    const saleDays = Object.entries(days).filter(([, d]) => d.sales > 0);
    const noSplit = saleDays.filter(([, d]) => !d.hasSplit).length;
    const expected = mkononi - daily;           // cash taken minus what was paid out of the till for daily spending
    return { days, sales, lipa, mkononi, dep, costAll, bulk, daily, byCat, saleDays: saleDays.length, noSplit, expected, gap: expected - dep, profit: sales - costAll };
  }, [data]);

  const card = { background: t.cardBg, border: "1px solid " + t.border, borderRadius: 14, padding: 14, marginBottom: 12 };
  const pill = (on) => ({ fontFamily: "sans-serif", fontSize: 12, fontWeight: 700, padding: "8px 12px", borderRadius: 99, cursor: "pointer", border: "1px solid " + (on ? t.gold : t.border), background: on ? t.gold + "22" : "transparent", color: on ? t.gold : t.dim });
  const row = (a, b, strong, color) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderTop: "1px solid " + t.border, fontSize: strong ? 14 : 13, fontWeight: strong ? 800 : 500 }}><span>{a}</span><b style={{ color: color || t.text, whiteSpace: "nowrap" }}>{b}</b></div>);
  const CATN = { bulk_beer: "Bia", bulk_spirits: "Pombe kali", bulk_cold_drinks: "Vinywaji baridi", bulk_ingredients: "Malighafi (jumla)", bulk_other: "Manunuzi mengine", ingredients: "Malighafi", gas: "Gesi", staff: "Mishahara", walinzi: "Mlinzi/Usafi", matengenezo: "Matengenezo", other: "Nyingine" };

  const text = R ? [
    "📊 Ripoti ya " + MON(ym) + " — Jiko La Bibi JJJ",
    "Mauzo: " + fmt(R.sales) + " (siku " + R.saleDays + ")",
    "Lipa: " + fmt(R.lipa) + " · Mkononi: " + fmt(R.mkononi) + (R.noSplit ? " (siku " + R.noSplit + " hazina mgawanyo)" : ""),
    "Matumizi: " + fmt(R.costAll) + " (manunuzi ya jumla " + fmt(R.bulk) + ", ya siku " + fmt(R.daily) + ")",
    "Faida ya makadirio: " + fmt(R.profit),
    "Benki: " + fmt(R.dep) + " · Inayotarajiwa: " + fmt(R.expected) + " · " + (R.gap > 0 ? "Bado haijawekwa " + fmt(R.gap) : R.gap < 0 ? "Imewekwa zaidi " + fmt(-R.gap) : "Inalingana ✓"),
  ].join("\n") : "";
  async function copy() { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* manual */ } }

  const dayKeys = R ? Object.keys(R.days).sort().reverse() : [];
  const gapColor = R && Math.abs(R.gap) < 1 ? "#067647" : R && R.gap > 0 ? "#B42318" : "#B54708";

  return (
    <div style={card}>
      <div style={{ fontWeight: 800, marginBottom: 8 }}>📊 Ripoti ya mwezi / Monthly report</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
        {[0, -1, -2].map((n) => { const m = ymAdd(cur, n); return <button key={m} onClick={() => setYm(m)} aria-pressed={ym === m} style={pill(ym === m)}>{n === 0 ? "Mwezi huu / This month" : MON(m)}</button>; })}
      </div>
      <div style={{ fontSize: 12, opacity: .85, marginBottom: 4 }}>{MON(ym)}</div>
      {!R && <div style={{ fontSize: 13 }}>Inapakia… / Loading…</div>}
      {err && <div role="alert" style={{ fontSize: 12, color: "#B42318", fontWeight: 700 }}>{err}</div>}
      {!splitOk && <div role="alert" style={{ fontSize: 12, color: "#B42318", fontWeight: 700, margin: "6px 0" }}>⚙️ Endesha SQL mpya (Lipa/Mkononi) kwenye Supabase mara moja. / Run the new SQL in Supabase once.</div>}
      {R && <>
        {row("Mauzo yote / Total sales", fmt(R.sales), true)}
        {row("💳 Lipa (simu/kadi) / Lipa Namba", fmt(R.lipa))}
        {row("💵 Mkononi / Cash in hand", fmt(R.mkononi))}
        {R.noSplit > 0 && <div style={{ fontSize: 11.5, color: "#B54708", padding: "2px 0 6px" }}>⚠️ Siku {R.noSplit} (kati ya {R.saleDays}) hazina mgawanyo wa Lipa/Mkononi — zinaingia ukihifadhi ukurasa wa mauzo wenye jumla zote mbili. / {R.noSplit} of {R.saleDays} sale days have no Lipa/Mkononi split yet.</div>}
        {row("🛒 Manunuzi ya jumla / Bulk buying", fmt(R.bulk))}
        {row("🧾 Matumizi ya siku / Daily spending", fmt(R.daily))}
        {row("Matumizi yote / Total spending", fmt(R.costAll), true)}
        {row("Faida ya makadirio / Estimated profit", fmt(R.profit), true, R.profit >= 0 ? "#067647" : "#B42318")}
        <div style={{ margin: "10px 0 2px", fontWeight: 800, fontSize: 13 }}>🏦 Pesa taslimu na benki / Cash vs bank</div>
        {row("Mkononi − matumizi ya siku / Cash minus daily spending", fmt(R.expected))}
        {row("Zilizowekwa benki / Deposited", fmt(R.dep))}
        {row(Math.abs(R.gap) < 1 ? "Inalingana ✓ / Matches" : R.gap > 0 ? "Bado haijawekwa / Not yet banked" : "Imewekwa zaidi / Banked more", fmt(Math.abs(R.gap)), true, gapColor)}
        <div style={{ fontSize: 11, opacity: .8, lineHeight: 1.5, margin: "4px 0 8px" }}>Makadirio: tunadhani matumizi ya siku yalilipwa kwa pesa ya mkononi; manunuzi ya jumla yanaweza kulipwa kwa benki. / Estimate: daily spending is assumed paid from the cash; bulk buying may be paid from the bank.</div>
        {Object.keys(R.byCat).length > 0 && <details style={{ marginBottom: 8 }}><summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700 }}>Matumizi kwa aina / Spending by type</summary>
          {Object.entries(R.byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", borderTop: "1px solid " + t.border }}><span>{CATN[k] || k}</span><b>{fmt(v)}</b></div>)}
        </details>}
        {dayKeys.length > 0 && <details style={{ marginBottom: 8 }}><summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700 }}>Siku kwa siku / Day by day</summary>
          <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, marginTop: 4 }}>
            <thead><tr style={{ textAlign: "right" }}><th scope="col" style={{ textAlign: "left", padding: "3px 4px" }}>Tarehe</th><th scope="col">Mauzo</th><th scope="col">Lipa</th><th scope="col">Mkononi</th><th scope="col">Benki</th></tr></thead>
            <tbody>{dayKeys.map((d) => { const x = R.days[d]; return <tr key={d} style={{ textAlign: "right", borderTop: "1px solid " + t.border }}><td style={{ textAlign: "left", padding: "4px" }}>{d.slice(5)}</td><td>{fmt(x.sales)}</td><td>{x.hasSplit ? fmt(x.lipa) : "—"}</td><td>{x.hasSplit ? fmt(x.mkononi) : "—"}</td><td>{x.dep ? fmt(x.dep) : "—"}</td></tr>; })}</tbody>
          </table></div>
        </details>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={copy} style={pill(false)}>{copied ? "✓ Imenakiliwa / Copied" : "📋 Nakili ripoti / Copy report"}</button>
          <a href={"https://wa.me/?text=" + encodeURIComponent(text)} target="_blank" rel="noopener noreferrer" style={{ ...pill(false), textDecoration: "none" }}>💬 WhatsApp</a>
        </div>
      </>}
    </div>);
}
