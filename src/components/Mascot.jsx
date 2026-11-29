import React, { useState, useEffect, useRef } from "react";

// Mshauri the unicorn — a small, playful mascot for the front store.
// Hops and sparkles in the corner above the bottom bar. Tap for a fun message + a "See Menu" shortcut.
// Respects "reduce motion", can be hidden (stays hidden for the visit), and never blocks the page (only the unicorn itself is tappable).
const GOLD = "#D4AF37", NAVY = "#0B1F45";
const MSGS = [
  ["Karibu Jiko La Bibi! 🍲", "Welcome to Jiko La Bibi!"],
  ["Njaa? Supu ya kongoro inakusubiri!", "Hungry? Our kongoro soup is waiting!"],
  ["Wali + nyama = furaha 😋", "Rice + meat = happiness"],
  ["Kusanya mihuri upate zawadi ⭐", "Collect stamps, win a reward"],
  ["Agiza sasa — tunakuletea! 🛵", "Order now — we deliver!"],
  ["Tumefunguliwa 12:00 hadi 23:00", "Open 12 noon to 11 PM"],
  ["Leta familia yote! 👨‍👩‍👧‍👦", "Bring the whole family!"],
];
const SPARKS = [
  { c: "✦", x: -6, y: 4, s: 14, d: 0, t: 2.2, col: GOLD },
  { c: "✨", x: 52, y: -2, s: 15, d: 0.5, t: 2.6, col: "#ff8fd0" },
  { c: "✦", x: 58, y: 38, s: 11, d: 1.0, t: 1.9, col: "#5ad1ff" },
  { c: "✧", x: -10, y: 40, s: 13, d: 1.4, t: 2.4, col: GOLD },
  { c: "✨", x: 20, y: -12, s: 12, d: 0.8, t: 2.1, col: "#c79bff" },
  { c: "✦", x: 36, y: 60, s: 10, d: 1.8, t: 2.5, col: "#ff8fd0" },
];
const CSS = `
@keyframes jlbm-idle{0%{transform:translateY(0) scale(1,1) rotate(0)}6%{transform:translateY(1px) scale(1.07,.92) rotate(0)}18%{transform:translateY(-24px) scale(.96,1.07) rotate(-7deg)}30%{transform:translateY(-30px) scale(1,1) rotate(5deg)}42%{transform:translateY(0) scale(1.08,.9) rotate(0)}48%{transform:translateY(0) scale(.98,1.03) rotate(0)}54%,100%{transform:translateY(0) scale(1,1) rotate(0)}}
@keyframes jlbm-big{0%{transform:translateY(0) scale(1,1)}15%{transform:translateY(0) scale(1.15,.82)}40%{transform:translateY(-46px) scale(.92,1.14) rotate(-12deg)}60%{transform:translateY(-52px) rotate(10deg)}85%{transform:translateY(0) scale(1.12,.86)}100%{transform:translateY(0) scale(1,1)}}
@keyframes jlbm-tw{0%,100%{opacity:0;transform:scale(.2) rotate(0)}50%{opacity:1;transform:scale(1) rotate(25deg)}}
@keyframes jlbm-pop{0%{opacity:1;transform:translate(0,0) scale(.4)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.2) rotate(90deg)}}
@keyframes jlbm-in{from{opacity:0;transform:translateY(8px) scale(.94)}to{opacity:1;transform:translateY(0) scale(1)}}
.jlbm-idle{animation:jlbm-idle 4.6s ease-in-out infinite;transform-origin:50% 100%}
.jlbm-big{animation:jlbm-big .9s ease-out 1;transform-origin:50% 100%}
.jlbm-tw{animation:jlbm-tw var(--t) ease-in-out var(--d) infinite}
.jlbm-pop{animation:jlbm-pop .9s ease-out forwards}
.jlbm-bubble{animation:jlbm-in .25s ease-out}
@media (prefers-reduced-motion: reduce){.jlbm-idle,.jlbm-big,.jlbm-tw,.jlbm-pop,.jlbm-bubble{animation:none!important}.jlbm-tw{opacity:.8}}
`;

export default function Mascot({ goMenu }) {
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem("jlb-mascot-off") === "1"; } catch (e) { return false; } });
  const [bubble, setBubble] = useState(null);     // index into MSGS, or null
  const [burst, setBurst] = useState(0);          // changes on every tap / auto-hop
  const [big, setBig] = useState(false);
  const idx = useRef(0);
  const tBubble = useRef(null);

  const showBubble = (i) => {
    setBubble(i);
    clearTimeout(tBubble.current);
    tBubble.current = setTimeout(() => setBubble(null), 6500);
  };
  const hop = () => { setBurst(b => b + 1); setBig(true); setTimeout(() => setBig(false), 950); };

  useEffect(() => {
    if (hidden) return;
    const first = setTimeout(() => { showBubble(0); hop(); }, 5000);      // a friendly hello once
    const every = setInterval(() => { if (document.visibilityState === "visible") hop(); }, 45000);
    return () => { clearTimeout(first); clearInterval(every); clearTimeout(tBubble.current); };
    // eslint-disable-next-line
  }, [hidden]);

  if (hidden) return null;

  const tap = () => {
    hop();
    idx.current = (idx.current + 1) % MSGS.length;
    showBubble(idx.current);
  };
  const hide = () => { try { sessionStorage.setItem("jlb-mascot-off", "1"); } catch (e) {} setHidden(true); };
  const m = bubble != null ? MSGS[bubble] : null;

  return (
    <div style={{ position: "fixed", right: 8, bottom: 74, zIndex: 45, width: 64, height: 64, pointerEvents: "none" }}>
      <style>{CSS}</style>
      {m && (
        <div className="jlbm-bubble" style={{ position: "absolute", right: 0, bottom: 74, width: "min(230px, calc(100vw - 24px))", background: "#fff", border: "1.5px solid " + GOLD, borderRadius: 14, padding: "9px 11px 10px", boxShadow: "0 8px 24px rgba(11,31,69,.22)", pointerEvents: "auto", fontFamily: "sans-serif" }}>
          <button onClick={hide} aria-label="Ficha / Hide" style={{ position: "absolute", top: 2, right: 4, background: "none", border: "none", color: "#999", fontSize: 14, cursor: "pointer", padding: 4, lineHeight: 1 }}>✕</button>
          <div style={{ fontSize: 13, fontWeight: 800, color: NAVY, lineHeight: 1.3, paddingRight: 16 }}>{m[0]}</div>
          <div style={{ fontSize: 10.5, color: "#7a6a4a", marginTop: 2, lineHeight: 1.3 }}>{m[1]}</div>
          {goMenu && <button onClick={() => { setBubble(null); goMenu(); }} style={{ marginTop: 7, width: "100%", boxSizing: "border-box", background: GOLD, color: NAVY, border: "none", borderRadius: 9, padding: "7px 8px", fontSize: 11, fontWeight: 800, cursor: "pointer", fontFamily: "sans-serif", lineHeight: 1.25 }}>🍽️ Tazama Menyu / See Menu</button>}
          <div style={{ position: "absolute", right: 22, bottom: -7, width: 12, height: 12, background: "#fff", borderRight: "1.5px solid " + GOLD, borderBottom: "1.5px solid " + GOLD, transform: "rotate(45deg)" }} />
        </div>
      )}
      {SPARKS.map((s, i) => (
        <span key={i} className="jlbm-tw" aria-hidden="true" style={{ position: "absolute", left: s.x, top: s.y, fontSize: s.s, color: s.col, "--t": s.t + "s", "--d": s.d + "s", opacity: 0, textShadow: "0 0 6px " + s.col }}>{s.c}</span>
      ))}
      {burst > 0 && [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
        const a = (i / 8) * Math.PI * 2;
        return <span key={burst + "-" + i} className="jlbm-pop" aria-hidden="true" style={{ position: "absolute", left: 28, top: 22, fontSize: 13, color: i % 2 ? GOLD : "#ff8fd0", "--dx": Math.round(Math.cos(a) * 42) + "px", "--dy": Math.round(Math.sin(a) * 42 - 10) + "px" }}>{i % 3 === 0 ? "✨" : "✦"}</span>;
      })}
      <button onClick={tap} aria-label="Mshauri the unicorn — gusa kwa mshangao / tap for a surprise"
        style={{ position: "absolute", inset: 0, background: "none", border: "none", padding: 0, cursor: "pointer", pointerEvents: "auto", WebkitTapHighlightColor: "transparent" }}>
        <span className={big ? "jlbm-big" : "jlbm-idle"} key={big ? "b" + burst : "i"} style={{ display: "grid", placeItems: "center", width: 58, height: 58, margin: "3px", borderRadius: "50%", background: "#F6E7B4", border: "2.5px solid " + GOLD, boxShadow: "0 4px 10px rgba(11,31,69,.4), 0 0 0 2px rgba(255,255,255,.7)", overflow: "hidden" }}>
          <img src="/mshauri.png?v=24" alt="" width={48} height={48} draggable={false}
            onError={e => { e.currentTarget.style.display = "none"; }}
            style={{ display: "block", width: 48, height: 48, objectFit: "contain", userSelect: "none" }} />
        </span>
      </button>
    </div>
  );
}
