import { useMemo, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../lang/LanguageContext";
import { festivalById, darToday, decorList } from "../lib/festivals";
import { readCfg, loadFestivalCfg } from "../lib/festivalCfg";



// National days (Tanzania colours): vertical "Wazalendo wa dhati" rails. Left = founders' photos (public/founders/1.jpg … 6.jpg, shown only if the file exists), right = flowing flag.
const NATIONAL = ["uhuru", "union", "zanzibar", "karume", "nyerere", "sabasaba"];
const FOUNDERS = [1, 2, 3, 4, 5, 6];
// Anniversary badges: year each national day began
const ANNIV = { uhuru: 1961, union: 1964, zanzibar: 1964 };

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


// Endless vertical Tanzania ribbon (green | yellow | black | yellow | blue) waving gently like wind: thin horizontal slices, each shifted a little later in time.
function FlagRibbon({ width, amp }) {
  const [n] = useState(() => Math.ceil((typeof window !== "undefined" ? window.innerHeight : 800) / 6) + 2);
  const band = "linear-gradient(90deg,#1EB53A 0 31%,#FCD116 31% 39%,#000 39% 61%,#FCD116 61% 69%,#00A3DD 69% 100%)";
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="fd-slice" style={{ top: i * 6, width: width - amp * 2, left: amp, background: band, "--amp": amp + "px", animationDelay: -(i * 0.07) + "s" }} />
      ))}
    </div>
  );
}

function PatrioticRails({ sw }) {
  const pics = useFounders();
  useEffect(() => {
    document.documentElement.classList.add("fd-rails");
    return () => document.documentElement.classList.remove("fd-rails");
  }, []);
  const label = sw ? "WAZALENDO WA DHATI · JIKO LA BIBI JJJ · 🇹🇿" : "TRUE PATRIOTS · JIKO LA BIBI JJJ · 🇹🇿";
  return (
    <>
      <style>{`
        html.fd-rails #root{box-sizing:border-box;padding-left:24px;padding-right:16px}
        @media (min-width:700px){html.fd-rails #root{padding-left:56px;padding-right:34px}}
        @keyframes fdFlow{from{background-position:0 0}to{background-position:0 124px}}
        @keyframes fdFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
        @keyframes fdGlow{0%,100%{box-shadow:0 0 0 2px #FCD116,0 0 6px 1px #FCD11688}50%{box-shadow:0 0 0 2px #1EB53A,0 0 12px 3px #1EB53A99}}
        .fd-vt{display:none}@media (min-width:700px){.fd-vt{display:block}}
        .fd-rail{position:fixed;top:0;bottom:0;z-index:40;pointer-events:none;background-size:100% 124px}
        @keyframes fdWave{0%,100%{transform:translateX(calc(var(--amp) * -1))}50%{transform:translateX(var(--amp))}}
        .fd-slice{position:absolute;height:7px;animation:fdWave 3.6s ease-in-out infinite}
        .fd-pic{width:20px;height:20px;border-radius:50%;object-fit:cover;animation:fdFloat 3.2s ease-in-out infinite,fdGlow 4s ease-in-out infinite}
        @media (min-width:700px){.fd-pic{width:44px;height:44px}}
        @media (prefers-reduced-motion:reduce){.fd-slice,.fd-pic{animation:none}}
      `}</style>
      <div aria-hidden="true" className="fd-rail" style={{ left: 0, width: 24, background: "#06132E", borderRight: "2px solid #FCD116" }}>
        {pics.length === 0 && <FlagRibbon width={22} amp={3} />}
        {pics.length > 0 && (
          <div style={{ position: "absolute", inset: "0 0 0 0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-evenly", padding: "70px 0 80px" }}>
            {pics.map((n, i) => <img key={n} className="fd-pic" src={"/founders/" + n + ".jpg"} alt="" style={{ animationDelay: i * 0.5 + "s" }} />)}
          </div>
        )}
      </div>
      {pics.length > 0 && <div aria-hidden="true" className="fd-rail" style={{ left: 0, width: 2, background: "linear-gradient(#1EB53A,#FCD116,#00A3DD)" }} />}
      <div aria-hidden="true" className="fd-rail" style={{ right: 0, width: 16, background: "#06132E" }}>
        <FlagRibbon width={16} amp={2} />
        <div className="fd-vt" style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%) rotate(180deg)", writingMode: "vertical-rl", whiteSpace: "nowrap", font: "800 10px sans-serif", letterSpacing: "2px", color: "#fff", background: "#06132Ecc", padding: "10px 3px", borderRadius: 6 }}>{label}</div>
      </div>
    </>
  );
}

// One festival ribbon (several can be stacked when more than one festival is active)
function Ribbon({ fest, sw }) {
  const national = NATIONAL.includes(fest.id);
  const orbCols = [...fest.colors, "#FFD66B", fest.colors[0]];
  const orbs = Array.from({ length: 16 }, (_, i) => ({ col: orbCols[i % orbCols.length], size: 12 + ((i * 11) % 24), left: (i * 6.4 + 2) % 96, top: (i * 23) % 80, dur: 5 + (i % 5), delay: -(i * 0.7) }));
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
    <section aria-label={name} data-festival={fest.id} style={{ position: "relative", overflow: "hidden", background: "#06132E", textAlign: "center", padding: national ? "0 0 12px" : "4px 0 18px" }}>
      <style>{`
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
        .fd-fcard{display:flex;align-items:center;gap:10px;background:#FFFDF6;border-top:3px solid #FCD116;padding:8px 10px}
        .fd-fcard img{width:88px;flex:none;mix-blend-mode:multiply}
        .fd-hero.fd-framed::before,.fd-hero.fd-framed::after{content:"";display:block;height:9px;background:var(--fd-bands)}
        @keyframes fdPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
        .fd-badge{position:absolute;right:10px;top:20px;z-index:5;width:58px;height:58px;border-radius:50%;background:#FCD116;border:3px solid #06132E;box-shadow:0 0 0 3px #1EB53A,0 4px 10px #0007;display:flex;flex-direction:column;align-items:center;justify-content:center;animation:fdPulse 2.6s ease-in-out infinite;pointer-events:none}
        @media (prefers-reduced-motion:reduce){.fd-flag,.fd-bit,.fd-orb,.fd-badge{animation:none}.fd-bit{display:none}}
      `}</style>
      <div aria-hidden="true" style={{ height: 6, background: flagsCss }} />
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
        <div style={{ fontFamily: "sans-serif", fontSize: "13px", color: "#F7E8A0", marginTop: 3, fontWeight: 700 }}>
          {name} · {when}
        </div>
        {NATIONAL.includes(fest.id) && <div style={{ fontFamily: "sans-serif", fontSize: 12, fontWeight: 800, letterSpacing: "1.5px", color: "#fff", marginTop: 4 }}>{sw ? "WAZALENDO WA DHATI 🇹🇿" : "TRUE PATRIOTS 🇹🇿"}</div>}
      </div>
      <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, background: flagsCss }} />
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
      {list.map(f => <Ribbon key={f.id} fest={f} sw={sw} />)}
      {national && createPortal(<PatrioticRails sw={sw} />, document.body)}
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
