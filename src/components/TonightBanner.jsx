// Home-page banner: the next sports / special event (from Msimamizi → Burudani). Hidden when nothing is coming up.
import { useEffect, useState } from "react";
import { useLang } from "../lang/LanguageContext";
import { useFunCfg } from "../lib/funCfg";

const GOLD = "#D4AF37", NAVY = "#0B1F45";
const TZ = "Africa/Dar_es_Salaam";
const dayKey = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

export default function TonightBanner({ go }) {
  const { lang } = useLang();
  const sw = lang === "sw";
  const [ev, setEv] = useState(null);
  const cfg = useFunCfg();

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const { supabase } = await import("../lib/supabase");
        if (!supabase) return;
        const from = new Date(Date.now() - 3 * 3600e3).toISOString();
        const to = new Date(Date.now() + 7 * 86400e3).toISOString();
        const { data, error } = await supabase.from("entertainment_items").select("id,title,starts_at,kind")
          .eq("active", true).in("kind", ["sports", "other"]).gte("starts_at", from).lte("starts_at", to).order("starts_at").limit(1);
        if (!dead && !error && data && data.length) setEv(data[0]);
      } catch (e) { /* offline: no banner */ }
    })();
    return () => { dead = true; };
  }, []);

  if (!ev || !cfg.tab || !cfg.banner) return null;
  const start = new Date(ev.starts_at), now = new Date();
  const live = now >= start && now < new Date(start.getTime() + 3 * 3600e3);
  const today = dayKey(now) === dayKey(start);
  const tomorrow = dayKey(new Date(now.getTime() + 86400e3)) === dayKey(start);
  const time = start.toLocaleTimeString(sw ? "sw-TZ" : "en-GB", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
  const dayName = start.toLocaleDateString(sw ? "sw-TZ" : "en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "short" });
  const label = live ? (sw ? "🔴 LIVE SASA" : "🔴 LIVE NOW")
    : today ? (sw ? "🔥 LEO" : "🔥 TODAY")
    : tomorrow ? (sw ? "⚽ KESHO" : "⚽ TOMORROW")
    : "⚽ " + dayName;
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "10px 14px 0" }}>
      <button type="button" onClick={go} style={{ width: "100%", textAlign: "left", cursor: "pointer", minHeight: 64, borderRadius: 16, border: "2px solid " + GOLD, background: "linear-gradient(135deg,#06132E,#0B1F45)", color: "#fff", padding: "10px 14px", display: "flex", alignItems: "center", gap: 12, boxShadow: "0 4px 16px rgba(11,31,69,.25)" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "sans-serif", fontWeight: 900, fontSize: 11, letterSpacing: 1.2, color: live ? "#FFB4A8" : GOLD }}>{label}{!live ? " · " + time : ""}</div>
          <div style={{ fontFamily: "Georgia,serif", fontWeight: 700, fontSize: 17, lineHeight: 1.3, marginTop: 2, wordBreak: "break-word" }}>{ev.title}</div>
        </div>
        <span style={{ flex: "none", fontFamily: "sans-serif", fontWeight: 800, fontSize: 13, color: NAVY, background: GOLD, borderRadius: 99, padding: "8px 14px" }}>{sw ? "Burudani ›" : "Fun ›"}</span>
      </button>
    </div>
  );
}
