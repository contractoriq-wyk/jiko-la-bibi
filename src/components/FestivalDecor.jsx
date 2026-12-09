import { useMemo } from "react";
import { useLang } from "../lang/LanguageContext";
import { festivalFor, festivalById, OFFER_LEAD_DAYS, OFFER_MAX_DAYS } from "../lib/festivals";

// Today's date in Dar es Salaam, as a local Date at midnight (festivals.js reads local y/m/d).
function darToday() {
  try {
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-").map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  } catch { return new Date(); }
}

function pickFestival() {
  try {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("festival");
    if (id === "none") return null;
    if (id) return festivalById(id, Number(q.get("days")) || 0);
  } catch { /* ignore */ }
  return festivalFor(darToday(), { lead: OFFER_LEAD_DAYS, maxDays: OFFER_MAX_DAYS });
}

// Festival ribbon: shows from 72 h before a short festival until it ends. Pure decoration, no tapping needed.
export default function FestivalDecor() {
  const { lang } = useLang();
  const fest = useMemo(pickFestival, []);
  if (!fest) return null;
  const sw = lang !== "en";
  const c = fest.colors;
  const flags = c.length >= 3 ? c : [...c, ...c, ...c].slice(0, 3);
  const name = sw ? fest.sw : fest.en;
  const greet = sw ? fest.greetSw : fest.greetEn;
  const when = fest.onDay ? (sw ? "Leo!" : "Today!") : fest.daysLeft === 1 ? (sw ? "Kesho" : "Tomorrow") : (sw ? "Siku " + fest.daysLeft + " zimebaki" : fest.daysLeft + " days to go");
  const flagsCss = "linear-gradient(90deg," + flags.map((x, i) => x + " " + (i * 100 / flags.length) + "% " + ((i + 1) * 100 / flags.length) + "%").join(",") + ")";
  const trail = fest.trail || [];
  const bunting = Array.from({ length: 14 }, (_, i) => flags[i % flags.length]);
  const dots = Array.from({ length: 14 }, (_, i) => i);
  return (
    <section aria-label={name} data-festival={fest.id} style={{ position: "relative", overflow: "hidden", background: "#06132E", textAlign: "center", padding: "0 0 12px" }}>
      <style>{`
        @keyframes fdSway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
        @keyframes fdFall{0%{transform:translateY(-14px) rotate(0);opacity:0}15%{opacity:.9}100%{transform:translateY(120px) rotate(300deg);opacity:0}}
        .fd-flag{transform-origin:50% 0;animation:fdSway 3.4s ease-in-out infinite}
        .fd-bit{position:absolute;top:0;width:7px;height:11px;border-radius:2px;animation:fdFall 5s linear infinite;pointer-events:none}
        @media (prefers-reduced-motion:reduce){.fd-flag,.fd-bit{animation:none}.fd-bit{display:none}}
      `}</style>
      <div aria-hidden="true" style={{ height: 6, background: flagsCss }} />
      <div aria-hidden="true" style={{ display: "flex", justifyContent: "space-between", padding: "0 6px" }}>
        {bunting.map((b, i) => (
          <span key={i} className="fd-flag" style={{ width: 0, height: 0, borderLeft: "9px solid transparent", borderRight: "9px solid transparent", borderTop: "18px solid " + b, animationDelay: (i % 5) * 0.3 + "s" }} />
        ))}
      </div>
      {dots.map(i => (
        <span key={i} aria-hidden="true" className="fd-bit" style={{ left: (i * 7.3 + 3) + "%", background: flags[i % flags.length], animationDelay: (i * 0.37) + "s", animationDuration: (4 + (i % 4)) + "s" }} />
      ))}
      <div style={{ position: "relative", padding: "6px 14px 0" }}>
        <div style={{ fontFamily: "Georgia,serif", fontWeight: 900, fontSize: "clamp(18px,5.4vw,24px)", color: "#FFFFFF", lineHeight: 1.25 }}>
          <span aria-hidden="true">{fest.hat} </span>{greet}<span aria-hidden="true"> {trail[0] || fest.hat}</span>
        </div>
        <div style={{ fontFamily: "sans-serif", fontSize: "13px", color: "#F7E8A0", marginTop: 3, fontWeight: 700 }}>
          {name} · {when}
        </div>
      </div>
      <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, background: flagsCss }} />
    </section>
  );
}
