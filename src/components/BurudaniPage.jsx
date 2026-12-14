// "Burudani" tab — DJ music, sports main events, kids' zone (PS / Xbox / trampoline).
// Events and kids' items are edited in Msimamizi → Burudani. The DJ card plays the owner's station.
import { useEffect, useState } from "react";
import { useLang } from "../lang/LanguageContext";

const GOLD = "#D4AF37", NAVY = "#0B1F45";
const TZ = "Africa/Dar_es_Salaam";

function fmtWhen(iso, sw) {
  try {
    return new Date(iso).toLocaleString(sw ? "sw-TZ" : "en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  } catch (e) { return ""; }
}

function Card({ children }) {
  return <div style={{ background: "#fff", borderRadius: 14, marginBottom: 12, overflow: "hidden", boxShadow: "0 2px 10px rgba(11,31,69,0.08)", border: "1px solid rgba(212,175,55,0.25)" }}>
    <div style={{ height: 5, background: "repeating-linear-gradient(45deg,#D4AF37 0,#D4AF37 7px,#06132E 7px,#06132E 14px)" }} />
    <div style={{ padding: 14 }}>{children}</div>
  </div>;
}
const H2 = ({ children }) => <h2 style={{ margin: "20px 0 10px", fontFamily: "Georgia,serif", fontSize: 19, color: NAVY }}>{children}</h2>;
const txt = { fontFamily: "sans-serif", fontSize: 13.5, color: "rgba(11,31,69,0.8)", lineHeight: 1.6, margin: "6px 0 0", whiteSpace: "pre-line" };

function DJCard({ sw }) {
  const [info, setInfo] = useState(null);   // null = loading, {ok:boolean}
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const { supabase } = await import("../lib/supabase");
        if (!supabase) { setInfo({ ok: false }); return; }
        const { data, error } = await supabase.rpc("music_peek");
        if (dead) return;
        setInfo({ ok: !error && !!data && !!data.public_on && !!data.track && data.track.kind !== "spotify", title: data && data.track && data.track.title });
      } catch (e) { if (!dead) setInfo({ ok: false }); }
    })();
    return () => { dead = true; };
  }, []);
  return (
    <Card>
      <div style={{ fontFamily: "Georgia,serif", fontSize: 17, fontWeight: 700, color: NAVY }}>🎧 {sw ? "DJ Muziki wa Jiko" : "Jiko DJ Music"}</div>
      <p style={txt}>{sw ? "Sikiliza muziki ule ule unaochezwa mgahawani — DJ wetu anachagua nyimbo moja kwa moja." : "Listen to the same music playing in the restaurant — our DJ picks the songs live."}</p>
      {info === null && <p style={txt}>…</p>}
      {info && !info.ok && <p style={{ ...txt, fontWeight: 700 }}>{sw ? "DJ anakuja hivi karibuni 🎶" : "DJ coming soon 🎶"}</p>}
      {info && info.ok && !open && (
        <button onClick={() => setOpen(true)} style={{ marginTop: 12, minHeight: 48, width: "100%", border: "none", borderRadius: 99, background: NAVY, color: GOLD, fontFamily: "sans-serif", fontWeight: 800, fontSize: 15, cursor: "pointer" }}>▶ {sw ? "Washa muziki" : "Play music"}</button>
      )}
      {info && info.ok && open && (
        <div style={{ marginTop: 12, background: NAVY, border: "2px solid " + GOLD, borderRadius: 14, overflow: "hidden" }}>
          <iframe title={sw ? "Kicheza muziki" : "Music player"} src="/muziki?embed=1" allow="autoplay" style={{ display: "block", width: "100%", height: 72, border: 0, background: NAVY }} />
          <button onClick={() => setOpen(false)} style={{ width: "100%", minHeight: 44, border: 0, borderTop: "1px solid rgba(212,175,55,.4)", background: "transparent", color: "#fff", fontFamily: "sans-serif", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>{sw ? "Zima muziki ✕ Funga" : "Stop music ✕ Close"}</button>
        </div>
      )}
    </Card>
  );
}

export default function BurudaniPage() {
  const { lang } = useLang();
  const sw = lang === "sw";
  const [items, setItems] = useState(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const { supabase } = await import("../lib/supabase");
        if (!supabase) { setItems([]); return; }
        const { data, error } = await supabase.from("entertainment_items").select("*").eq("active", true).order("sort").order("created_at");
        if (!dead) setItems(error ? [] : data || []);
      } catch (e) { if (!dead) setItems([]); }
    })();
    return () => { dead = true; };
  }, []);

  const now = Date.now();
  const sports = (items || []).filter((i) => i.kind === "sports" && (!i.starts_at || new Date(i.starts_at).getTime() > now - 4 * 3600e3))
    .sort((a, b) => (a.starts_at ? new Date(a.starts_at).getTime() : 9e15) - (b.starts_at ? new Date(b.starts_at).getTime() : 9e15));
  const kids = (items || []).filter((i) => i.kind === "kids");
  const other = (items || []).filter((i) => i.kind === "other" && (!i.starts_at || new Date(i.starts_at).getTime() > now - 4 * 3600e3));

  const live = (i) => i.starts_at && now >= new Date(i.starts_at).getTime() && now < new Date(i.starts_at).getTime() + 3 * 3600e3;
  const render = (i, icon) => (
    <Card key={i.id}>
      {i.coming_soon && <span style={{ display: "inline-block", background: NAVY, color: GOLD, fontFamily: "sans-serif", fontWeight: 800, fontSize: 10, letterSpacing: "0.8px", padding: "3px 9px", borderRadius: 99, marginBottom: 8, border: "1px solid " + GOLD }}>🔜 {sw ? "INAKUJA HIVI KARIBUNI" : "COMING SOON"}</span>}
      {live(i) && <span style={{ display: "inline-block", background: "#B42318", color: "#fff", fontFamily: "sans-serif", fontWeight: 800, fontSize: 10, letterSpacing: "0.8px", padding: "3px 9px", borderRadius: 99, marginBottom: 8 }}>🔴 {sw ? "LIVE SASA" : "LIVE NOW"}</span>}
      <div style={{ fontFamily: "Georgia,serif", fontSize: 17, fontWeight: 700, color: NAVY, lineHeight: 1.3 }}>{icon} {i.title}</div>
      {i.starts_at && <div style={{ fontFamily: "sans-serif", fontWeight: 800, fontSize: 14, color: "#7a5c00", marginTop: 6 }}>🕒 {fmtWhen(i.starts_at, sw)}</div>}
      {i.details && <p style={txt}>{i.details}</p>}
      {i.price_text && <div style={{ fontFamily: "sans-serif", fontWeight: 800, fontSize: 15, color: "#7a5c00", marginTop: 8 }}>{i.price_text}</div>}
    </Card>
  );
  const empty = (msg) => <div style={{ background: "#fff", borderRadius: 14, padding: "1.2rem", textAlign: "center", border: "1px dashed rgba(212,175,55,0.5)", fontFamily: "sans-serif", fontSize: 13, color: NAVY }}>{msg}</div>;

  return (
    <div className="page-enter">
      <div style={{ background: "linear-gradient(160deg,#2d1808,#1a0d03 40%,#0B1F45 100%)", padding: "2.2rem 1.2rem 1.8rem", textAlign: "center", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: "linear-gradient(to right,transparent,#D4AF37,#f7e8a0,#D4AF37,transparent)" }} />
        <style>{`@keyframes flBob{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-4px) rotate(3deg)}}@media (prefers-reduced-motion:reduce){.fl-m{animation:none!important}}`}</style><span style={{ display:"flex", alignItems:"center", justifyContent:"center", width:92, height:92, margin:"0 auto 8px", background:"radial-gradient(circle at 35% 30%,#1d3a78,#0B1F45 70%)", border:"2px solid #D4AF37", borderRadius:"50%", boxShadow:"0 0 0 3px rgba(212,175,55,.25),0 6px 16px rgba(0,0,0,.45)" }}><img className="fl-m" src="/avatars/flame.webp" alt="" aria-hidden="true" width={64} height={64} draggable={false} style={{ display:"block", width:58, height:"auto", filter:"drop-shadow(0 3px 6px rgba(255,140,0,.5))", animation:"flBob 2.6s ease-in-out infinite" }} /></span><h1 className="shimmer-gold l99-section-heading" style={{ fontSize: "clamp(22px,5.5vw,30px)", fontWeight: 900, margin: "0 0 6px" }}>{sw ? "Burudani" : "Entertainment"}</h1>
        <p style={{ fontFamily: "'Great Vibes',Georgia,serif", color: "rgba(253,245,228,0.75)", fontSize: "clamp(15px,4vw,19px)", margin: 0 }}>{sw ? "Kula, kucheza na kufurahi pamoja" : "Eat, play and enjoy together"}</p>
      </div>

      <div style={{ maxWidth: 720, margin: "0 auto", padding: "0.4rem 14px 1rem" }}>
        <H2>🎧 {sw ? "Muziki" : "Music"}</H2>
        <DJCard sw={sw} />

        <H2>⚽ {sw ? "Michezo na Matukio Makubwa" : "Sports & Main Events"}</H2>
        {items === null ? <p style={txt}>…</p> : sports.length ? <>
          {(showAll ? sports : sports.slice(0, 4)).map((i) => render(i, "⚽"))}
          {sports.length > 4 && <button onClick={() => setShowAll(!showAll)} aria-expanded={showAll} style={{ width: "100%", minHeight: 48, borderRadius: 99, border: "2px solid " + NAVY, background: "transparent", color: NAVY, fontFamily: "sans-serif", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>{showAll ? (sw ? "Onyesha chache ▲" : "Show fewer ▲") : (sw ? "Ratiba kamili — mechi " + sports.length + " ▼" : "Full schedule — " + sports.length + " matches ▼")}</button>}
        </> : empty(sw ? "Hakuna mechi iliyopangwa sasa — tutatangaza hivi karibuni!" : "No match scheduled right now — we will announce soon!")}

        <H2>🎮 {sw ? "Eneo la Watoto" : "Kids Zone"}</H2>
        {items === null ? <p style={txt}>…</p> : kids.length ? kids.map((i) => render(i, "")) : empty(sw ? "Michezo ya watoto inakuja hivi karibuni!" : "Kids' games coming soon!")}

        {other.length > 0 && <><H2>🎉 {sw ? "Zaidi" : "More"}</H2>{other.map((i) => render(i, "🎉"))}</>}
      </div>
    </div>
  );
}
