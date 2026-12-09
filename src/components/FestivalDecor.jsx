import { useMemo, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../lang/LanguageContext";
import { festivalFor, festivalById, darToday, OFFER_LEAD_DAYS, OFFER_MAX_DAYS } from "../lib/festivals";

function pickFestival() {
  try {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("festival");
    if (id === "none") return null;
    if (id) return festivalById(id, Number(q.get("days")) || 0);
  } catch { /* ignore */ }
  return festivalFor(darToday(), { lead: OFFER_LEAD_DAYS, maxDays: OFFER_MAX_DAYS });
}


// National days (Tanzania colours): vertical "Wazalendo wa dhati" rails. Left = founders' photos (public/founders/1.jpg … 6.jpg, shown only if the file exists), right = flowing flag.
const NATIONAL = ["uhuru", "union", "zanzibar", "karume", "nyerere", "sabasaba"];
const FOUNDERS = [1, 2, 3, 4, 5, 6];

function useFounders() {
  const [ok, setOk] = useState([]);
  useEffect(() => {
    let off = false;
    FOUNDERS.forEach(n => {
      const im = new Image();
      im.onload = () => { if (!off && im.naturalWidth > 20) setOk(a => (a.includes(n) ? a : [...a, n].sort())); };
      im.src = "/founders/" + n + ".jpg";
    });
    return () => { off = true; };
  }, []);
  return ok;
}

function PatrioticRails({ sw }) {
  const pics = useFounders();
  useEffect(() => {
    document.documentElement.classList.add("fd-rails");
    return () => document.documentElement.classList.remove("fd-rails");
  }, []);
  const label = sw ? "WAZALENDO WA DHATI · JIKO LA BIBI JJJ · 🇹🇿" : "TRUE PATRIOTS · JIKO LA BIBI JJJ · 🇹🇿";
  const flagBg = "repeating-linear-gradient(135deg,#1EB53A 0 18px,#FCD116 18px 22px,#000 22px 40px,#FCD116 40px 44px,#00A3DD 44px 62px)";
  return (
    <>
      <style>{`
        html.fd-rails #root{box-sizing:border-box;padding-left:24px;padding-right:12px}
        @media (min-width:700px){html.fd-rails #root{padding-left:56px;padding-right:34px}}
        @keyframes fdFlow{from{background-position:0 0}to{background-position:0 124px}}
        @keyframes fdFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
        @keyframes fdGlow{0%,100%{box-shadow:0 0 0 2px #FCD116,0 0 6px 1px #FCD11688}50%{box-shadow:0 0 0 2px #1EB53A,0 0 12px 3px #1EB53A99}}
        .fd-vt{display:none}@media (min-width:700px){.fd-vt{display:block}}
        .fd-rail{position:fixed;top:0;bottom:0;z-index:40;pointer-events:none;background-size:100% 124px}
        .fd-flow{animation:fdFlow 6s linear infinite}
        .fd-pic{width:20px;height:20px;border-radius:50%;object-fit:cover;animation:fdFloat 3.2s ease-in-out infinite,fdGlow 4s ease-in-out infinite}
        @media (min-width:700px){.fd-pic{width:44px;height:44px}}
        @media (prefers-reduced-motion:reduce){.fd-flow,.fd-pic{animation:none}}
      `}</style>
      <div aria-hidden="true" className="fd-rail fd-flow" style={{ left: 0, width: 30, background: pics.length ? "#06132E" : flagBg, backgroundSize: pics.length ? "auto" : "100% 124px", borderRight: "2px solid #FCD116" }}>
        {pics.length > 0 && (
          <div style={{ position: "absolute", inset: "0 0 0 0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-evenly", padding: "70px 0 80px" }}>
            {pics.map((n, i) => <img key={n} className="fd-pic" src={"/founders/" + n + ".jpg"} alt="" style={{ animationDelay: i * 0.5 + "s" }} />)}
          </div>
        )}
      </div>
      {pics.length > 0 && <div aria-hidden="true" className="fd-rail" style={{ left: 0, width: 2, background: "linear-gradient(#1EB53A,#FCD116,#00A3DD)" }} />}
      <div aria-hidden="true" className="fd-rail fd-flow" style={{ right: 0, width: 12, background: flagBg, backgroundSize: "100% 124px", borderLeft: "2px solid #FCD116" }}>
        <div className="fd-vt" style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%) rotate(180deg)", writingMode: "vertical-rl", whiteSpace: "nowrap", font: "800 10px sans-serif", letterSpacing: "2px", color: "#fff", background: "#06132Ecc", padding: "10px 3px", borderRadius: 6 }}>{label}</div>
      </div>
    </>
  );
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
    <><section aria-label={name} data-festival={fest.id} style={{ position: "relative", overflow: "hidden", background: "#06132E", textAlign: "center", padding: "0 0 12px" }}>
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
        {NATIONAL.includes(fest.id) && <div style={{ fontFamily: "sans-serif", fontSize: 12, fontWeight: 800, letterSpacing: "1.5px", color: "#fff", marginTop: 4 }}>{sw ? "WAZALENDO WA DHATI 🇹🇿" : "TRUE PATRIOTS 🇹🇿"}</div>}
      </div>
      <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, background: flagsCss }} />
    </section>
    {NATIONAL.includes(fest.id) && createPortal(<PatrioticRails sw={sw} />, document.body)}
    </>
  );
}
