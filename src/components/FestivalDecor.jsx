import { useMemo, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../lang/LanguageContext";
import { festivalById, darToday, decorList } from "../lib/festivals";
import { readCfg, loadFestivalCfg } from "../lib/festivalCfg";



// National days (Tanzania colours): a wide waving flag ribbon down each side of the site.
const NATIONAL = ["uhuru", "union", "zanzibar", "karume", "nyerere", "sabasaba"];
// Anniversary badges: year each national day began
const ANNIV = { uhuru: 1961, union: 1964, zanzibar: 1964 };

// Endless vertical Tanzania ribbon (green | yellow | black | yellow | blue) waving gently like wind: thin horizontal slices, each moving a little later in time.
// Width and wave size come from CSS (.fd-rail), so phones get a slim ribbon and tablets/desktops a wide one.
function FlagRibbon() {
  const [n] = useState(() => Math.ceil((typeof window !== "undefined" ? window.innerHeight : 800) / 7) + 2);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="fd-slice" style={{ top: i * 7, animationDelay: -(i * 0.08) + "s" }} />
      ))}
    </div>
  );
}

function PatrioticRails() {
  useEffect(() => {
    document.documentElement.classList.add("fd-rails");
    return () => document.documentElement.classList.remove("fd-rails");
  }, []);
  return (
    <>
      <style>{`
        html.fd-rails #root{box-sizing:border-box;padding-left:24px;padding-right:24px}
        @media (min-width:700px){html.fd-rails #root{padding-left:46px;padding-right:46px}}
        .fd-rail{position:fixed;top:0;bottom:0;z-index:40;pointer-events:none;width:22px;--amp:3px;background:#06132E}
        .fd-rail.l{left:0;border-right:2px solid #D4AF37}
        .fd-rail.r{right:0;border-left:2px solid #D4AF37}
        @media (min-width:700px){.fd-rail{width:44px;--amp:6px}}
        @keyframes fdWave{0%,100%{transform:translateX(calc(var(--amp) * -1))}50%{transform:translateX(var(--amp))}}
        .fd-slice{position:absolute;left:var(--amp);width:calc(100% - var(--amp) * 2);height:8px;background:linear-gradient(90deg,#1EB53A 0 31%,#FCD116 31% 39%,#000 39% 61%,#FCD116 61% 69%,#00A3DD 69% 100%);animation:fdWave 3.6s ease-in-out infinite}
        @media (prefers-reduced-motion:reduce){.fd-slice{animation:none}}
      `}</style>
      <div aria-hidden="true" className="fd-rail l"><FlagRibbon /></div>
      <div aria-hidden="true" className="fd-rail r"><FlagRibbon /></div>
    </>
  );
}

const CSS = `
        @keyframes fdSway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
        @keyframes fdFall{0%{transform:translateY(-14px) rotate(0);opacity:0}15%{opacity:.9}100%{transform:translateY(120px) rotate(300deg);opacity:0}}
        .fd-flag{transform-origin:50% 0;animation:fdSway 3.4s ease-in-out infinite}
        .fd-bit{position:absolute;top:0;width:7px;height:11px;border-radius:2px;animation:fdFall 5s linear infinite;pointer-events:none}
        @keyframes fdOrb{0%,100%{transform:translate(0,0) scale(1);opacity:.55}50%{transform:translate(8px,-10px) scale(1.18);opacity:.95}}
        .fd-orb{position:absolute;border-radius:50%;pointer-events:none;filter:blur(.6px);animation:fdOrb 6s ease-in-out infinite}
        .fd-hero{position:relative}
        .fd-hero.fd-swap>*:not(.fd-art):not(.fd-badge){display:none!important}
        .fd-hero:not(.fd-swap) .fd-art{display:none}
        .fd-art{display:block;width:100%;height:auto}
        .fd-hero.fd-framed::before,.fd-hero.fd-framed::after{content:"";display:block;height:9px;background:var(--fd-bands)}
        @keyframes fdPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
        .fd-badge{position:absolute;right:10px;top:20px;z-index:5;width:58px;height:58px;border-radius:50%;background:#FCD116;border:3px solid #06132E;box-shadow:0 0 0 3px #1EB53A,0 4px 10px #0007;display:flex;flex-direction:column;align-items:center;justify-content:center;animation:fdPulse 2.6s ease-in-out infinite;pointer-events:none}
        @media (prefers-reduced-motion:reduce){.fd-flag,.fd-bit,.fd-orb,.fd-badge{animation:none}.fd-bit{display:none}}
      `;

// One festival ribbon (several can be stacked when more than one festival is active)
function Ribbon({ fest, sw, first }) {
  const national = NATIONAL.includes(fest.id);
  const orbCols = [...fest.colors, "#FFD66B", fest.colors[0]];
  const orbs = Array.from({ length: 16 }, (_, i) => ({ col: orbCols[i % orbCols.length], size: 12 + ((i * 11) % 24), left: (i * 6.4 + 2) % 96, top: (i * 23) % 80, dur: 5 + (i % 5), delay: -(i * 0.7) }));
  const c = fest.colors;
  const flags = c.length >= 3 ? c : [...c, ...c, ...c].slice(0, 3);
  const name = sw ? fest.sw : fest.en;
  const greet = sw ? fest.greetSw : fest.greetEn;
  const when = fest.season ? (sw ? "Msimu wa sikukuu" : "Festive season") : fest.onDay ? (sw ? "Leo!" : "Today!") : fest.daysLeft === 1 ? (sw ? "Kesho" : "Tomorrow") : (sw ? "Siku " + fest.daysLeft + " zimebaki" : fest.daysLeft + " days to go");
  const flagsCss = "linear-gradient(90deg," + flags.map((x, i) => x + " " + (i * 100 / flags.length) + "% " + ((i + 1) * 100 / flags.length) + "%").join(",") + ")";
  const trail = fest.trail || [];
  const bunting = Array.from({ length: 14 }, (_, i) => flags[i % flags.length]);
  const dots = Array.from({ length: 14 }, (_, i) => i);
  return (
    <section aria-label={name} data-festival={fest.id} style={{ position: "relative", overflow: "hidden", background: "radial-gradient(130% 160% at 50% 0%,#12306A 0%,#06132E 65%)", textAlign: "center", padding: national ? "0 0 14px" : "6px 0 16px", minHeight: 92 }}>
      {first && <div aria-hidden="true" style={{ height: 5, background: flagsCss }} />}
      {!national && orbs.map((o, i) => (
        <span key={"o" + i} aria-hidden="true" className="fd-orb" style={{ width: o.size, height: o.size, left: o.left + "%", top: o.top + "%", background: "radial-gradient(circle at 35% 35%," + o.col + "ee," + o.col + "88 55%,transparent 72%)", animationDuration: o.dur + "s", animationDelay: o.delay + "s" }} />
      ))}
      {national && <div aria-hidden="true" style={{ display: "flex", justifyContent: "space-between", padding: "0 6px" }}>
        {bunting.map((b, i) => (
          <span key={i} className="fd-flag" style={{ width: 0, height: 0, borderLeft: "9px solid transparent", borderRight: "9px solid transparent", borderTop: "18px solid " + b, animationDelay: (i % 5) * 0.3 + "s" }} />
        ))}
      </div>}
      {national && dots.map(i => (
        <span key={i} aria-hidden="true" className="fd-bit" style={{ left: (i * 7.3 + 3) + "%", background: flags[i % flags.length], animationDelay: (i * 0.37) + "s", animationDuration: (4 + (i % 4)) + "s" }} />
      ))}
      <div style={{ position: "relative", padding: "6px 14px 0" }}>
        <div style={{ fontFamily: "Georgia,serif", fontWeight: 900, fontSize: "clamp(18px,5.4vw,24px)", color: "#FFFFFF", lineHeight: 1.25, ...(national ? {} : { color: "rgba(255,255,255,.94)", WebkitTextStroke: "1px rgba(190,225,255,.45)", textShadow: "0 0 12px rgba(150,210,255,.75),0 1px 0 rgba(255,255,255,.5)", letterSpacing: "0.5px" }) }}>
          <span aria-hidden="true">{fest.hat} </span>{greet}<span aria-hidden="true"> {trail[0] || fest.hat}</span>
        </div>
        <div style={{ display: "inline-block", fontFamily: "sans-serif", fontSize: 12.5, color: "#F7E8A0", marginTop: 6, fontWeight: 700, padding: "3px 14px", borderRadius: 99, border: "1px solid rgba(247,232,160,.35)", background: "rgba(255,255,255,.06)" }}>
          {name} · {when}
        </div>
        {NATIONAL.includes(fest.id) && <div style={{ fontFamily: "sans-serif", fontSize: 11.5, fontWeight: 800, letterSpacing: "2px", color: "#FCD116", marginTop: 7 }}>{sw ? "WAZALENDO WA DHATI 🇹🇿" : "TRUE PATRIOTS 🇹🇿"}</div>}
      </div>
      <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 2, background: "linear-gradient(90deg,transparent,#D4AF37,transparent)" }} />
    </section>
  );
}

function pickList(cfg) {
  try {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("festival");
    if (id === "none") return [];
    if (id) { const f = festivalById(id, Number(q.get("days")) || 0); return f ? [f] : []; }
  } catch { /* ignore */ }
  return decorList(cfg);
}

// Which festivals are decorated right now (owner setting + calendar). Used by the ribbon, the top banner and the bottom banner.
export function useFestivalList() {
  const [cfg, setCfg] = useState(readCfg);
  useEffect(() => { let off = false; loadFestivalCfg().then(c => { if (!off) setCfg(c); }); return () => { off = true; }; }, []);
  return useMemo(() => pickList(cfg), [cfg]);
}

// Festival decorations: ribbon(s) under the header, framed top banner, side rails on national days. Pure decoration, no tapping needed.
export default function FestivalDecor() {
  const { lang } = useLang();
  const list = useFestivalList();
  const key = list.map(f => f.id).join(",");
  const first = list[0] || null;
  const hasUhuru = list.some(f => f.id === "uhuru");
  const national = list.some(f => NATIONAL.includes(f.id));
  const [host, setHost] = useState(null);
  const [artOk, setArtOk] = useState(true);
  useEffect(() => {
    if (!first) return undefined;
    const el = document.querySelector(".fd-hero");
    if (el) {
      const c = first.colors;
      const f = c.length >= 3 ? c : [...c, ...c, ...c].slice(0, 3);
      // flat bands: Tanzania = green | yellow | black | yellow | blue, others = equal bands of the festival colours
      const bands = national
        ? "linear-gradient(90deg,#1EB53A 0 31%,#FCD116 31% 39%,#000 39% 61%,#FCD116 61% 69%,#00A3DD 69% 100%)"
        : "linear-gradient(90deg," + f.map((x, i) => x + " " + (i * 100 / f.length) + "% " + ((i + 1) * 100 / f.length) + "%").join(",") + ")";
      el.style.setProperty("--fd-bands", bands);
      el.classList.add("fd-framed");
      if (hasUhuru) el.classList.add("fd-swap");
      setHost(el);
    }
    return () => { if (el) { el.classList.remove("fd-framed"); el.classList.remove("fd-swap"); el.style.removeProperty("--fd-bands"); } };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!first) return null;
  const sw = lang !== "en";
  const uhuruArt = hasUhuru && artOk;
  const badge = list.find(f => ANNIV[f.id] && f.id !== "uhuru");
  const years = badge ? darToday().getFullYear() - ANNIV[badge.id] : 0;
  return (
    <>
      <style>{CSS}</style>
      {list.map((f, i) => <Ribbon key={f.id} fest={f} sw={sw} first={i === 0} />)}
      {national && createPortal(<PatrioticRails />, document.body)}
      {host && uhuruArt && createPortal(
        <img className="fd-art" src="/festival/uhuru-banner.jpg" onError={() => setArtOk(false)} alt={sw ? "Jiko La Bibi JJJ: Heri ya Siku ya Uhuru ya Tanzania, miaka 65 ya uhuru, 9 Desemba" : "Jiko La Bibi JJJ: Happy Tanzania Uhuru Day, 65 years of freedom, 9 December"} />, host)}
      {host && years > 0 && !hasUhuru && createPortal(
        <div className="fd-badge" role="img" aria-label={sw ? "Miaka " + years + " ya " + (badge.sw) : years + " years of " + badge.en}>
          <span style={{ font: "900 24px/1 Georgia,serif", color: "#06132E" }}>{years}</span>
          <span style={{ font: "800 8px/1.1 sans-serif", letterSpacing: "1px", color: "#06132E" }}>{sw ? "MIAKA" : "YEARS"}</span>
        </div>, host)}
    </>
  );
}
