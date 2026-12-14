import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useLang } from "../lang/LanguageContext";

// Storefront music. The owner switches it on in Msimamizi → Muziki. Visitors tap 🎶 to listen to the same
// station the restaurant speaker plays. Nothing plays until the visitor taps (browsers require that).
// NOTE: position lives in a CSS class (not inline style): /improvements.css restyles inline "bottom" fixed divs.
const CSS = ".jlb-mpill{position:fixed;left:10px;bottom:calc(78px + env(safe-area-inset-bottom, 0px));z-index:56}" +
  "@media (min-width:900px){.jlb-mpill{left:20px;bottom:96px}}" +
  ".jlb-mpill button{font-family:system-ui,sans-serif;cursor:pointer}" +
  ".jlb-mpill .eqb{display:inline-flex;gap:2px;align-items:flex-end;height:16px;margin-left:6px}" +
  ".jlb-mpill .eqb i{display:block;width:3px;background:#0B1F45;border-radius:1px;height:6px;animation:jlbeq 1s ease-in-out infinite}" +
  ".jlb-mpill .eqb i:nth-child(2){animation-delay:.25s}.jlb-mpill .eqb i:nth-child(3){animation-delay:.5s}" +
  "@keyframes jlbeq{0%,100%{height:5px}50%{height:15px}}" +
  "@media (prefers-reduced-motion:reduce){.jlb-mpill .eqb i{animation:none;height:10px}}";

export default function MusicPill() {
  const { lang } = useLang();
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return undefined;
    let dead = false;
    const check = async () => {
      try {
        const { data, error } = await supabase.rpc("music_peek");
        if (!dead && !error && data) setOn(!!data.public_on && !!data.track && data.track.kind !== "spotify");
      } catch { /* offline or SQL not run yet: stay hidden */ }
    };
    check();
    const i = setInterval(check, 30000);
    return () => { dead = true; clearInterval(i); };
  }, []);

  // One player at a time: when the Burudani DJ card starts, close this one (and the other way round).
  useEffect(() => {
    const h = (e) => { if (e.detail !== "pill") setOpen(false); };
    window.addEventListener("jlb-music", h);
    return () => window.removeEventListener("jlb-music", h);
  }, []);
  const openIt = () => { window.dispatchEvent(new CustomEvent("jlb-music", { detail: "pill" })); setOpen(true); };

  if (!on) return null;
  const sw = lang === "sw";
  return (
    <div className="jlb-mpill">
      <style>{CSS}</style>
      {open ? (
        <div role="region" aria-label={sw ? "Muziki" : "Music"} style={{ width: "min(300px, calc(100vw - 20px))", background: "#0B1F45", border: "2px solid #D4AF37", borderRadius: 16, overflow: "hidden", boxShadow: "0 8px 24px rgba(0,0,0,.35)" }}>
          <iframe title={sw ? "Kicheza muziki" : "Music player"} src="/muziki?embed=1" allow="autoplay" style={{ display: "block", width: "100%", height: 72, border: 0, background: "#0B1F45" }} />
          <button onClick={() => setOpen(false)} style={{ width: "100%", minHeight: 44, border: 0, borderTop: "1px solid rgba(212,175,55,.4)", background: "transparent", color: "#fff", fontWeight: 800, fontSize: 14 }}>
            {sw ? "Zima muziki ✕ Funga" : "Stop music ✕ Close"}
          </button>
        </div>
      ) : (
        <button onClick={openIt} aria-label={sw ? "Washa muziki" : "Play music"} style={{ display: "flex", alignItems: "center", minHeight: 48, padding: "0 16px", borderRadius: 24, border: "2px solid #0B1F45", background: "#D4AF37", color: "#0B1F45", fontWeight: 900, fontSize: 15, boxShadow: "0 4px 14px rgba(0,0,0,.3)" }}>
          🎶 {sw ? "Muziki" : "Music"}
          <span className="eqb" aria-hidden="true"><i /><i /><i /></span>
        </button>
      )}
    </div>
  );
}
