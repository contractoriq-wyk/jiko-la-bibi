// "Wateja Wanasema / Customers say" — only comments the owner ticked "Show on website" in Msimamizi → Pointi.
// Anonymous: no customer name is ever shown. Hidden completely when there is nothing approved (or the database is unreachable).
import { useEffect, useState } from "react";
import { useLang } from "../lang/LanguageContext";
import { supabase } from "../lib/supabase";

const NAVY = "#0B1F45", DGOLD = "#8B6209";

export default function Reviews() {
  const { lang } = useLang();
  const sw = lang === "sw";
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let live = true;
    if (!supabase) return undefined;
    supabase.rpc("public_reviews").then(({ data, error }) => {
      if (!live || error || !Array.isArray(data)) return;
      setRows(data
        .map((r) => ({ stars: Math.max(1, Math.min(5, Math.round(Number(r.stars) || 0))), comment: String(r.comment || "").trim().slice(0, 220) }))
        .filter((r) => r.stars >= 4 && r.comment));
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  if (!rows.length) return null;
  return (
    <section aria-label={sw ? "Wateja wanasema" : "Customers say"} style={{ padding: "14px 0 4px" }}>
      <h2 style={{ margin: "0 14px 8px", fontFamily: "Georgia,serif", fontSize: 18, color: NAVY }}>{sw ? "Wateja Wanasema" : "Customers Say"}</h2>
      <div tabIndex={0} role="group" aria-label={sw ? "Maoni ya wateja, telezesha" : "Customer reviews, scroll sideways"} style={{ display: "flex", gap: 10, overflowX: "auto", padding: "2px 14px 8px", scrollSnapType: "x proximity" }}>
        {rows.map((r, i) => (
          <figure key={i} style={{ flex: "0 0 240px", scrollSnapAlign: "start", margin: 0, background: "#fff", borderRadius: 14, padding: 12, boxShadow: "0 2px 10px rgba(11,31,69,0.08)", border: "1px solid rgba(212,175,55,0.45)", fontFamily: "sans-serif" }}>
            <div aria-label={r.stars + " / 5"} style={{ color: DGOLD, fontSize: 15, letterSpacing: 2 }}>{"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)}</div>
            <blockquote style={{ margin: "6px 0 8px", fontSize: 13, lineHeight: 1.45, color: NAVY, overflowWrap: "anywhere" }}>“{r.comment}”</blockquote>
            <figcaption style={{ fontSize: 11, color: "rgba(11,31,69,0.72)" }}>— {sw ? "Mteja" : "Customer"}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
