import React, { useState, useEffect } from "react";
import { useCart } from "./cart/CartContext";
import { useLang } from "./lang/LanguageContext";
import { bizStatus } from "./lib/bizHours";
import { business } from "./data/businessConfig";
import Header      from "./components/Header";
import FestivalDecor, { useFestivalList } from "./components/FestivalDecor";
import Hero        from "./components/Hero";
import ServiceBar  from "./components/ServiceBar";
import BottomNav   from "./components/BottomNav";
import Footer       from "./components/Footer";
import MenuDrawer   from "./components/MenuDrawer";
import RewardsPage  from "./components/RewardsPage";
import Reviews from "./components/Reviews";
import { ServiceButtons, OrderAgain, Favorites } from "./components/Showcase";
import OpenClockCard from "./components/OpenClockCard";
import { defaultDesign, normalizeDesign, clockPlacement, designStyle, usePublishedDesign } from "./lib/storefrontDesign";
import ItemModal    from "./components/ItemModal";
import CartDrawer   from "./components/CartDrawer";
import CheckoutModal from "./components/CheckoutModal";
const AdminPage = React.lazy(() => import("./pages/AdminPage"));
import Mascot       from "./components/Mascot";
import MusicPill    from "./components/MusicPill";
import { useFunCfg } from "./lib/funCfg";
import BurudaniPage from "./components/BurudaniPage";
import TonightBanner from "./components/TonightBanner";
import { waLink } from "./lib/storefrontActions";
import WakalaPage from "./components/WakalaPage";

const GOLD  = "#D4AF37";
const NAVY  = "#0B1F45";
const NAVY2 = "#06132E";

const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;900&family=Cinzel+Decorative:wght@700;900&family=Great+Vibes&display=swap');
  @keyframes mq{from{transform:translateX(0)}to{transform:translateX(-50%)}}
  .mq-run{animation:mq 30s linear infinite;display:flex;white-space:nowrap;width:max-content}
  .mq-run:hover{animation-play-state:paused}
  @keyframes goldShimmer{0%{background-position:200% center}100%{background-position:-200% center}}
  @keyframes glowPulse{0%,100%{box-shadow:0 0 10px rgba(212,175,55,0.2),0 4px 20px rgba(11,31,69,0.15)}50%{box-shadow:0 0 22px rgba(212,175,55,0.45),0 6px 30px rgba(11,31,69,0.2)}}
  @keyframes fadeSlideUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
  @keyframes shimmerSweep{0%{left:-100%}100%{left:160%}}
  .l99-card{transition:transform 0.22s cubic-bezier(.4,0,.2,1),box-shadow 0.22s cubic-bezier(.4,0,.2,1),border-color 0.22s;animation:glowPulse 4s ease-in-out infinite;position:relative;overflow:hidden}
  .l99-card::after{content:'';position:absolute;top:0;left:-100%;width:55%;height:100%;background:linear-gradient(90deg,transparent,rgba(212,175,55,0.07),transparent);transition:left 0s;pointer-events:none}
  .l99-card:hover{transform:translateY(-4px) scale(1.01);box-shadow:0 12px 36px rgba(11,31,69,0.18), 0 0 0 1px rgba(212,175,55,0.4) !important}
  .l99-card:hover::after{animation:shimmerSweep 0.55s ease forwards}
  .l99-card:active{transform:scale(0.98)!important}
  .l99-btn{position:relative;overflow:hidden;transition:transform 0.18s,box-shadow 0.18s,background 0.18s !important}
  .l99-btn::after{content:'';position:absolute;top:0;left:-100%;width:55%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.15),transparent);pointer-events:none}
  .l99-btn:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(11,31,69,0.25)!important}
  .l99-btn:hover::after{animation:shimmerSweep 0.5s ease forwards}
  .l99-btn:active{transform:scale(0.96)!important}
  .shimmer-gold{background:linear-gradient(135deg,#c8a830 0%,#f7e8a0 35%,#D4AF37 55%,#8B6209 100%);background-size:300% auto;-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;animation:goldShimmer 5s linear infinite}
  .l99-section-heading{font-family:'Cinzel Decorative','Cinzel',Georgia,serif !important;letter-spacing:0.06em}
  .page-enter{animation:fadeSlideUp 0.4s ease both}
`;

function BottomBanner() {
  const fl = useFestivalList();
  const uhuru = fl.some(f => f.id === "uhuru");
  // Just the picture — the name, tagline and contact details are already in the picture and in the footer right below.
  return (
    <div style={{ position:"relative", overflow:"hidden", marginTop:"0.5rem", background:NAVY2 }}>
      <div style={{ height:"2px", background:"linear-gradient(to right,transparent,#6b4e0a,#D4AF37,#f7e8a0,#D4AF37,#6b4e0a,transparent)" }} />
      <img src={uhuru ? "/festival/uhuru-bottom.jpg" : "/banner.jpg"} alt={uhuru ? "Hongera Siku ya Uhuru Tanzania: miaka 65 ya uhuru 1961 hadi 2026. Mwalimu Julius K. Nyerere, Baba wa Taifa. Jiko La Bibi JJJ" : "Unyamwezini Jiko La Bibi JJJ — Taste of Tanzania in DAR"} style={{ display:"block", width:"100%", height:"auto" }} />
      <div style={{ height:"2px", background:"linear-gradient(to right,transparent,#6b4e0a,#D4AF37,#6b4e0a,transparent)" }} />
    </div>
  );
}

function MenuEmbed({ target }) {
  const { lang } = useLang();
  const [height, setHeight] = useState(900);
  const frame = React.useRef(null);
  useEffect(() => {
    function onMsg(e) {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const h = e.data?.jikoMenuHeight;
      if (Number.isFinite(h) && h > 100 && h < 100000) setHeight(h);
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);
  const src = "/menu.html?lang=" + lang + (target ? "&item=" + encodeURIComponent(target) : "");
  return <iframe ref={frame} id="sig-menu-frame" src={src} title={lang === "sw" ? "Menyu - Jiko La BiBi JJJ" : "Menu - Jiko La BiBi JJJ"} style={{ width:"100%", height:height+"px", border:"none", display:"block" }} scrolling="no" />;
}

function SignatureStatus() {
  const { lang } = useLang();
  const sw = lang === "sw";
  const [, tick] = useState(0);
  useEffect(() => { const timer = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(timer); }, []);
  const open = bizStatus().open;
  return <div className="sig-status"><span className={open ? "is-open" : "is-closed"}><i aria-hidden="true" />{open ? (sw ? "Tumefunguliwa" : "We're open") : (sw ? "Tumefunga" : "Closed")}</span><span>{open ? (sw ? "Hadi saa 5 usiku" : "Until 11 PM") : (sw ? "Tunafungua saa 6 mchana" : "Opens at noon")}</span></div>;
}

function SignatureContacts() {
  const { lang } = useLang();
  const sw = lang === "sw";
  return <div className="sig-contacts">
    <a href={business.mapsLink || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(business.shortName+" "+business.area+" "+business.city)} target="_blank" rel="noopener noreferrer"><i className="ti ti-map-pin" aria-hidden="true" /> {sw ? "Maelekezo" : "Directions"}</a>
    <a href={"tel:+" + business.whatsapp}><i className="ti ti-phone" aria-hidden="true" /> {sw ? "Piga simu" : "Call"}</a>
    <a href={waLink("Habari Jiko La Bibi JJJ!")} target="_blank" rel="noopener noreferrer"><i className="ti ti-brand-whatsapp" aria-hidden="true"/> WhatsApp</a>
  </div>;
}

function HomePage({ goMenu, goFun, goWakala, design }) {
  const funCfg = useFunCfg();
  const { lang } = useLang();
  const sw = lang === "sw", d = normalizeDesign(design);
  const visible = key => !d.hidden.includes(key);
  const placement = clockPlacement(d);
  const attached = visible("countdown") && placement !== "separate";
  const clock = (compact) => <OpenClockCard lang={lang} compact={compact} />;
  const blocks = {
    banner: <div className="fd-hero sig-banner">{d.banner ? <img className="sf-custom-banner" src={d.banner} alt="Jiko La Bibi JJJ" onError={e=>{if(e.currentTarget.getAttribute("src")!=="/banner.jpg")e.currentTarget.src="/banner.jpg";}} /> : <Hero compact />}</div>,
    showcase: <div className={"sig-welcome sf-welcome-"+(attached?placement:"plain")+" sf-size-"+d.clockSize}>
      <img src="/food/welcome-wali-v149.webp" alt={sw ? "Sahani ya wali, nyama, maharage na mboga" : "Rice with beef, beans and greens"} />
      <div className="sig-welcome-copy"><h1>{sw?d.headlineSw:d.headlineEn} <em>{sw?d.accentSw:d.accentEn}</em></h1><p>{sw?d.descriptionSw:d.descriptionEn}</p></div>
      {attached && <div className="sig-welcome-clock">{clock(true)}</div>}
    </div>,
    countdown: placement==="separate" ? <div className={"sf-separate-clock sf-size-"+d.clockSize}>{clock(d.clockSize!=="large")}</div> : null,
    order: <><ServiceButtons goMenu={() => goMenu()} pickupLabel={sw?d.orderSw:d.orderEn}/><SignatureContacts /></>,
    entertainment: funCfg.tab ? <TonightBanner go={goFun}/> : null,
    favorites: <Favorites onPick={goMenu} onMenu={() => goMenu()}/>,
    services: <><ServiceBar goMenu={goMenu}/>{funCfg.wakala&&<button className="sf-wakala" onClick={goWakala}><img src="/wakala-money.webp" alt=""/><span><small>{sw?"INAPANGWA · INAKUJA":"IN PLANNING · COMING SOON"}</small><strong>Wakala</strong><span>{sw?"Huduma za fedha bado hazijaanza":"Money services not yet available"}</span></span><i className="ti ti-arrow-right" aria-hidden="true"/></button>}</>,
    community: <div className="sig-secondary"><OrderAgain/><Reviews/></div>,
  };
  return <main className="sig-home"><div className="sig-shell">
    <SignatureStatus /><FestivalDecor />
    <div className="sf-ordered sig-hero-grid">{d.sections.filter(visible).map(key=>blocks[key] ? <section className={"sf-block sf-block-"+key} data-sf-section={key} key={key}>{blocks[key]}</section> : null)}</div>
  </div></main>;
}

// Read-only preview of the actual storefront, not an approximate image. Draft is accepted
// only from the embedding same-origin admin page, never persisted or published here.
export function StorefrontPreview() {
  const [design,setDesign]=useState(defaultDesign);
  const {setLang}=useLang();
  useEffect(()=>{
    const receive=e=>{
      if(window.parent===window||e.source!==window.parent||e.origin!==window.location.origin||e.data?.type!=="jiko-design-preview-v148")return;
      setDesign(normalizeDesign(e.data.design));
      setLang(e.data.lang==="en"?"en":"sw");
    };
    window.addEventListener("message",receive);
    window.parent.postMessage({type:"jiko-design-ready-v148"},window.location.origin);
    return()=>window.removeEventListener("message",receive);
  },[setLang]);
  const noop=()=>{};
  return <div className="sig-store sig-store-home sf-preview-mode" style={designStyle(design)}><style>{GLOBAL_CSS}</style>
    <div className="sf-preview-readonly" inert><Header page="home" go={noop} onCartClick={noop} onMenuClick={noop} design={design}/>
    <HomePage goMenu={noop} goFun={noop} goWakala={noop} design={design}/><Footer/>
    <BottomNav page="home" setPage={noop} onCartClick={noop} cartCount={0} design={design}/></div>
  </div>;
}

function StaffBox() {
  const [open, setOpen] = useState(false);
  const num = (n) => (<span style={{ flex:"none", width:"26px", height:"26px", borderRadius:"50%", background:GOLD, color:NAVY, fontFamily:"sans-serif", fontWeight:800, fontSize:"14px", display:"flex", alignItems:"center", justifyContent:"center" }}>{n}</span>);
  const step = (n, sw, en) => (<div style={{ display:"flex", gap:"10px", alignItems:"flex-start", margin:"8px 0" }}>{num(n)}<div style={{ fontFamily:"sans-serif", fontSize:"14px", color:NAVY, lineHeight:1.45 }}><b>{sw}</b><br /><span style={{ fontSize:"12px", opacity:0.65 }}>{en}</span></div></div>);
  const btn = (bg) => ({ display:"block", textAlign:"center", textDecoration:"none", background:bg, color:"#fff", fontFamily:"sans-serif", fontWeight:800, fontSize:"16px", padding:"15px 10px", borderRadius:"14px", marginTop:"12px" });
  return (
    <div style={{ maxWidth:"720px", margin:"0 auto", padding:"8px 1rem 24px" }}>
      <button type="button" onClick={() => setOpen(!open)} style={{ width:"100%", background:"#fff", border:"2px dashed "+GOLD, borderRadius:"14px", padding:"14px", fontFamily:"sans-serif", fontWeight:800, fontSize:"15px", color:NAVY, cursor:"pointer" }}>
        👩‍🍳 Wafanyakazi tu / Staff only {open ? "▲" : "▼"}
      </button>
      {open && (
        <div style={{ marginTop:"10px", display:"grid", gap:"12px" }}>
          <div style={{ background:"#fff", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 10px rgba(11,31,69,0.08)", borderLeft:"5px solid #0F766E" }}>
            <div style={{ fontFamily:"Georgia,serif", fontWeight:800, fontSize:"18px", color:NAVY }}>🕘 Mahudhurio / Attendance</div>
            <div style={{ fontFamily:"sans-serif", fontSize:"12px", opacity:0.65, margin:"2px 0 6px" }}>Kuingia na kutoka kazini / Clock in and out</div>
            {step(1, "Ukifika mgahawani, bonyeza kitufe kijani hapa chini.", "When you arrive at the restaurant, tap the green button below.")}
            {step(2, "Chagua jina lako, weka PIN yako.", "Pick your name, type your PIN.")}
            {step(3, "Bonyeza INGIA KAZINI. Ukiondoka, rudi bonyeza TOKA KAZINI.", "Tap CLOCK IN. When you leave, come back and tap CLOCK OUT.")}
            <a href="/kazi" style={btn("#0F766E")}>🟢 Fungua Mahudhurio / Open</a>
            <div style={{ fontFamily:"sans-serif", fontSize:"11px", opacity:0.6, marginTop:"8px", lineHeight:1.5 }}>📍 Washa Location kwenye simu. / Turn Location on. Pointi zako: kwenye ukurasa huo huo, kitufe cha ⭐. / Your points: same page, ⭐ button.</div>
          </div>
          <div style={{ background:"#fff", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 10px rgba(11,31,69,0.08)", borderLeft:"5px solid "+GOLD }}>
            <div style={{ fontFamily:"Georgia,serif", fontWeight:800, fontSize:"18px", color:NAVY }}>⭐ Maoni / Customer rating</div>
            <div style={{ fontFamily:"sans-serif", fontSize:"12px", opacity:0.65, margin:"2px 0 6px" }}>Mteja anakupa nyota, unapata pointi / Customer rates you, you earn points</div>
            {step(1, "Mteja akimaliza kula, mwambie: \"Tafadhali tupe maoni.\"", "When a customer finishes, say: \"Please rate us.\"")}
            {step(2, "Bonyeza kitufe cha njano — QR kubwa inatokea. Mwonyeshe mteja skrini.", "Tap the gold button — a big QR appears. Show the screen to the customer.")}
            {step(3, "Mteja anapiga picha QR kwa SIMU YAKE, anachagua jina lako, anatoa nyota na kuandika maoni.", "The customer scans the QR with THEIR OWN phone, picks your name, gives stars and writes a comment.")}
            <a href="/maoni-qr" style={btn("#B8860B")}>⭐ Onyesha QR kwa Mteja / Show QR</a>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuPage({ target, frameKey }) {
  return (<main className="sig-menu-page"><MenuEmbed key={frameKey} target={target} /><StaffBox /></main>);
}

function AboutPage() {
  const info = [
    { icon:"ti-map-pin", label:"Mahali", value:"Goba Njia Nne, Dar es Salaam" },
    { icon:"ti-brand-whatsapp", label:"WhatsApp", value:"+255 655 709 024" },
    { icon:"ti-clock", label:"Saa za Kazi", value:"Kila siku: 12:00 mchana - 11:00 usiku" },
    { icon:"ti-credit-card", label:"Lipa Namba", value:business.lipaNamba + " - " + business.lipaName },
    { icon:"ti-wifi", label:"WiFi", value:"WiFi ya Bure kwa Wateja wote" },
    { icon:"ti-device-tv", label:"Burudani", value:"Michezo na Entertainment kwa Wateja" },
  ];
  return (
    <div className="page-enter">
      <div style={{ background:"linear-gradient(160deg,#2d1808,#1a0d03 40%,#0B1F45 100%)", padding:"3.5rem 1.5rem 2.5rem", textAlign:"center", position:"relative", overflow:"hidden" }}>
        <div style={{ position:"absolute", inset:0, background:"radial-gradient(ellipse at 50% 0%,rgba(212,175,55,0.1),transparent 70%)", pointerEvents:"none" }} />
        <div style={{ position:"absolute", top:0, left:0, right:0, height:"2px", background:"linear-gradient(to right,transparent,#D4AF37,#f7e8a0,#D4AF37,transparent)" }} />
        <img src="/logo.png" alt="logo" width={110} height={110} style={{ borderRadius:"50%", border:"3px solid "+GOLD, objectFit:"cover", marginBottom:"1rem", boxShadow:"0 0 0 1px #8B6209, 0 0 30px rgba(212,175,55,0.3)", display:"block", margin:"0 auto 1rem" }} onError={e => { e.target.style.display="none"; }} />
        <h1 className="shimmer-gold l99-section-heading" style={{ fontSize:"clamp(22px,5vw,30px)", fontWeight:900, margin:"0 0 6px" }}>Kuhusu Sisi</h1>
        <p style={{ fontFamily:"'Great Vibes',Georgia,serif", color:"rgba(253,245,228,0.7)", fontSize:"clamp(15px,4vw,20px)", margin:0 }}>Taste of Tanzania in DAR</p>
      </div>
      <div style={{ maxWidth:"720px", margin:"0 auto", padding:"2rem 1rem" }}>
        <div className="l99-card" style={{ background:"#FFFFFF", borderRadius:"16px", padding:"2rem", marginBottom:"1.5rem", boxShadow:"0 3px 14px rgba(11,31,69,0.08)", borderLeft:"5px solid "+GOLD }}>
          <h2 className="l99-section-heading" style={{ fontSize:"18px", color:NAVY, margin:"0 0 1rem", display:"flex", alignItems:"center", gap:"8px" }}><span>🏡</span> Hadithi Yetu</h2>
          <p style={{ fontFamily:"Georgia,serif", fontSize:"15px", color:"rgba(11,31,69,0.78)", lineHeight:1.85, margin:"0 0 1rem" }}>Karibu kwenye mkusanyiko wa familia - mahali ambapo chakula halisi cha Tanzania kinaandaliwa kwa upendo na mikono ya Bibi wetu.</p>
          <p style={{ fontFamily:"Georgia,serif", fontSize:"15px", color:"rgba(11,31,69,0.78)", lineHeight:1.85, margin:"0 0 1rem" }}>Jiko La Bibi JJJ si mkahawa tu - ni nyumbani. Tunaamini kwamba chakula bora kinatoka moyoni, kikipikwa na malighafi ya asili ya Tanzania.</p>
          <p style={{ fontFamily:"Georgia,serif", fontSize:"15px", color:"rgba(11,31,69,0.78)", lineHeight:1.85, margin:0 }}>Bibi Veneranda ndiye moyo wa jiko letu. Mapishi yake yamepitishwa kutoka kizazi hadi kizazi - tangu Unyamwezini hadi Dar es Salaam.</p>
        </div>
        <div style={{ display:"grid", gap:"12px", gridTemplateColumns:"repeat(auto-fill, minmax(260px, 1fr))" }}>
          {info.map((item,i) => (
            <div key={i} className="l99-card" style={{ background:"#FFFFFF", borderRadius:"12px", padding:"1rem 1.25rem", boxShadow:"0 2px 10px rgba(11,31,69,0.07)", display:"flex", gap:"12px", alignItems:"flex-start", border:"1px solid rgba(212,175,55,0.15)" }}>
              <i className={"ti "+item.icon} style={{ fontSize:"22px", color:GOLD, flexShrink:0, marginTop:"2px" }} />
              <div>
                <div style={{ fontSize:"10px", fontFamily:"sans-serif", fontWeight:700, color:"rgba(11,31,69,0.72)", letterSpacing:"0.8px", textTransform:"uppercase", marginBottom:"3px" }}>{item.label}</div>
                <div style={{ fontSize:"14px", fontFamily:"Georgia,serif", color:NAVY, fontWeight:600 }}>{item.value}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <BottomBanner />
    </div>
  );
}

function PolicyPage() {
  const policies = [
    { icon:"ti-clipboard-list", title:"1. Sera ya Maagizo", body:"Maagizo yanakubaliwa kupitia WhatsApp, simu, au tovuti yetu\nChakula cha kawaida hutayarishwa ndani ya dakika 15-30\nMaagizo ya matukio (Events) yanahitaji siku 2-3 za mapema\nTunashughulikia: Kuchukua, Delivery, Kula Hapa, na Matukio" },
    { icon:"ti-credit-card", title:"2. Sera ya Malipo", body:"Tunakubali: Lipa Namba (18873261), Mixx by Yas, Airtel Money, Pesa Taslimu\nMalipo yanaweza fanywa kabla au wakati wa kupokea chakula\nRisiti hutolewa kwa maombi yoyote" },
    { icon:"ti-bike", title:"3. Sera ya Delivery", body:"Tunahudumia maeneo ya Dar es Salaam\nTunaleta kwa boda boda. Ada ni maalum kwa kila eneo (utaiona ukiagiza) na unamlipa dereva moja kwa moja\nMuda wa delivery: ndani ya saa 1 baada ya chakula kutayarishwa" },
    { icon:"ti-refresh", title:"4. Sera ya Kurejesha", body:"Kurejesha pesa kunafanyika ikiwa agizo halikutimizwa kwa sababu yetu\nKanselo baada ya dakika 15 linaweza kulipishwa asilimia 30\nMalalamiko yashughulikiwe haraka kupitia WhatsApp" },
    { icon:"ti-shield-check", title:"5. Kanuni ya Chakula", body:"Chakula chetu kinapikwa kwa viungo vya asili, bila kemikali za ziada\nHatuna dhamana kamili ya kukosa alerji - tafadhali tuambie mapema\nBei zinaweza kubadilika bila taarifa ya awali" },
    { icon:"ti-lock", title:"6. Sera ya Faragha", body:"Habari zako za kibinafsi (jina, simu) zinakingwa na sisi\nTunatumia maelezo yako kwa mawasiliano ya agizo lako pekee\nHatutashiriki taarifa zako bila ruhusa yako wazi" },
    { icon:"ti-users", title:"7. Amani na Heshima Mgahawani", body:"Mgahawa wetu ni wa watu wote, wa kila imani na kila mtazamo\nWafanyakazi na wateja hawaruhusiwi kuanzisha mijadala, mabishano, kampeni au kushawishi wengine kuhusu siasa au dini ndani ya mgahawa\nImani na msimamo binafsi wa kila mtu unaheshimiwa - kinachozuiwa ni mijadala na kushawishi\nTunahudumia kila mteja kwa usawa, heshima na utu\nMteja anayeendelea kusumbua wengine anaweza kuombwa kwa heshima aache au aondoke" },
  ];
  return (
    <div className="page-enter">
      <div style={{ background:"linear-gradient(160deg,#06132E,#0B1F45)", padding:"2.5rem 1.5rem 2rem", textAlign:"center", position:"relative", overflow:"hidden" }}>
        <div style={{ position:"absolute", top:0, left:0, right:0, height:"2px", background:"linear-gradient(to right,transparent,#D4AF37,#f7e8a0,#D4AF37,transparent)" }} />
        <h1 className="shimmer-gold l99-section-heading" style={{ fontSize:"clamp(20px,5vw,28px)", fontWeight:900, margin:"0 0 6px" }}>Sera na Kanuni</h1>
        <p style={{ fontFamily:"Georgia,serif", fontStyle:"italic", color:"rgba(253,245,228,0.55)", fontSize:"14px", margin:0 }}>Unyamwezini Jiko La Bibi JJJ</p>
      </div>
      <div style={{ maxWidth:"720px", margin:"0 auto", padding:"1.5rem 1rem" }}>
        {policies.map((p,i) => (
          <div key={i} className="l99-card" style={{ background:"#FFFFFF", borderRadius:"14px", padding:"1.5rem", marginBottom:"1rem", boxShadow:"0 2px 10px rgba(11,31,69,0.07)", borderLeft:"5px solid "+GOLD, border:"1px solid rgba(212,175,55,0.15)", borderLeftWidth:"5px", borderLeftColor:GOLD }}>
            <h2 className="l99-section-heading" style={{ fontSize:"15px", fontWeight:700, color:NAVY, margin:"0 0 0.8rem", display:"flex", alignItems:"center", gap:"8px" }}>
              <i className={"ti "+p.icon} style={{ color:GOLD, fontSize:"18px" }} />
              {p.title}
            </h2>
            <p style={{ fontFamily:"sans-serif", fontSize:"13.5px", color:"rgba(11,31,69,0.72)", lineHeight:1.85, margin:0, whiteSpace:"pre-line" }}>{p.body}</p>
          </div>
        ))}
        <div className="l99-card" style={{ background:"linear-gradient(135deg,rgba(212,175,55,0.08),rgba(212,175,55,0.04))", border:"1px solid rgba(212,175,55,0.35)", borderRadius:"12px", padding:"1.25rem", textAlign:"center" }}>
          <p style={{ fontFamily:"sans-serif", fontSize:"13px", color:"rgba(11,31,69,0.72)", margin:0 }}>
            Maswali - WhatsApp: <strong style={{ color:NAVY }}>+255 655 709 024</strong>
          </p>
        </div>
      </div>
      <BottomBanner />
    </div>
  );
}


// A new version was uploaded while this page was open: its lazy files no longer exist. One automatic reload fixes it.
const CHUNK_ERR = /dynamically imported module|Importing a module script|Loading chunk|ChunkLoadError|error loading dynamically|Unable to preload/i;
function reloadOnce() {
  try { if (sessionStorage.getItem("jlb-reload") === "1") return false; sessionStorage.setItem("jlb-reload", "1"); } catch (e) {}
  window.location.reload(); return true;
}
try { setTimeout(() => { try { sessionStorage.removeItem("jlb-reload"); } catch (e) {} }, 20000); } catch (e) {}
try { window.addEventListener("vite:preloadError", (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); reloadOnce(); }); } catch (e) {}

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, msg: "" }; }
  static getDerivedStateFromError(error) { return { hasError: true, msg: String((error && error.message) || error || "").slice(0, 140) }; }
  componentDidCatch(error, info) {
    console.error("App crashed:", error, info);
    if (CHUNK_ERR.test(String((error && error.message) || error || ""))) reloadOnce();
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", padding: "2rem",
          background: "#F9F3E8", textAlign: "center", fontFamily: "sans-serif" }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🍽️</div>
          <h2 style={{ color: "#0B1F45", fontSize: 18, marginBottom: 8 }}>Samahani, tatizo dogo</h2>
          <p style={{ color:"rgba(11,31,69,0.72)", fontSize: 13, marginBottom: 16 }}>Something went wrong. Please refresh.</p>
          <button onClick={() => window.location.reload()} style={{
            background: "#0B1F45", color: "#D4AF37", border: "none", borderRadius: 10,
            padding: "10px 24px", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
            Onyesha Tena / Refresh
          </button>
          {this.state.msg ? <p style={{ marginTop: 18, maxWidth: 320, fontSize: 10, color:"rgba(11,31,69,0.72)", wordBreak: "break-word" }}>Msimbo / Code: {this.state.msg}</p> : null}
        </div>
      );
    }
    return this.props.children;
  }
}

/* ══════════════════════════════════════════════════════
   PWA INSTALL PROMPT — "Tap n Go" home screen shortcut
══════════════════════════════════════════════════════ */
function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [show, setShow] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    try {
      if (typeof window === "undefined") return;
      if (localStorage.getItem("jiko-install-dismissed") === "1") return;
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent || "") && !window.MSStream;
      let standalone = false;
      try {
        standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || !!window.navigator.standalone;
      } catch (e) {}
      if (standalone) return;
      setIsIOS(ios);
      if (ios) {
        const timer = setTimeout(() => setShow(true), 2500);
        return () => clearTimeout(timer);
      }
      function onPrompt(e) {
        try { e.preventDefault(); } catch (err) {}
        setDeferredPrompt(e);
        setShow(true);
      }
      window.addEventListener("beforeinstallprompt", onPrompt);
      return () => window.removeEventListener("beforeinstallprompt", onPrompt);
    } catch (err) {
      console.warn("InstallPrompt init failed:", err);
    }
  }, []);

  function dismiss() {
    setShow(false);
    try { localStorage.setItem("jiko-install-dismissed", "1"); } catch (e) {}
  }
  async function install() {
    try {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
      }
    } catch (e) {}
    setShow(false);
  }

  if (!show) return null;

  return (
    <div style={{
      position: "fixed", bottom: 96, left: 12, right: 12, zIndex: 90,
      background: "linear-gradient(135deg,#0B1F45,#06132E)",
      border: "1px solid rgba(212,175,55,0.4)", borderRadius: 16,
      padding: "12px 14px", display: "flex", alignItems: "center", gap: 10,
      boxShadow: "0 8px 28px rgba(0,0,0,0.35)",
    }}>
      <img src="/logo.png" alt="" width={40} height={40}
        style={{ borderRadius: "50%", border: "2px solid #D4AF37", flexShrink: 0, objectFit: "cover" }}
        onError={e => { e.target.style.display = "none"; }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color: "#FDF5E4", fontSize: 13, fontWeight: 700, fontFamily: "sans-serif" }}>
          {isIOS ? "Weka kwenye Home Screen" : "Sakinisha App Yetu"}
        </div>
        <div style={{ color: "rgba(253,245,228,0.6)", fontSize: 11, fontFamily: "sans-serif", marginTop: 2 }}>
          {isIOS ? "Bonyeza Share, kisha Add to Home Screen" : "Tap n Go \u2014 fungua bila kutafuta"}
        </div>
      </div>
      {!isIOS && (
        <button onClick={install} style={{
          background: "#D4AF37", color: "#0B1F45", border: "none", borderRadius: 10,
          padding: "8px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer",
          fontFamily: "sans-serif", flexShrink: 0,
        }}>Sakinisha</button>
      )}
      <button onClick={dismiss} aria-label="Funga / Close" style={{
        background: "none", border: "none", color: "rgba(253,245,228,0.75)",
        fontSize: 18, cursor: "pointer", flexShrink: 0, padding: "0 2px", minWidth: 40, minHeight: 40,
      }}>✕</button>
    </div>
  );
}

export default function App() {
  const { count } = useCart();
  const [page, setPage] = useState("home");
  const design = usePublishedDesign(page !== "admin");
  const [menuTarget, setMenuTarget] = useState("");
  const [frameKey, setFrameKey] = useState(0);
  const autoHandled = React.useRef(false);
  const [configItem, setConfigItem] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const funCfg = useFunCfg();
  useEffect(() => { if ((page === "fun" && !funCfg.tab) || (page === "wakala" && !funCfg.wakala)) setPage("home"); }, [page, funCfg.tab, funCfg.wakala]);
  function navigate(p) { setMenuTarget(""); setPage(p); window.scrollTo(0,0); }
  function openMenu(id) { autoHandled.current = false; setMenuTarget(typeof id === "string" ? id : ""); setFrameKey(k => k + 1); setPage("menu"); window.scrollTo(0,0); }

  // Owner phone alerts open the admin (Leo tab) directly: /?open=leo  (the admin still asks for the owner sign-in as usual)
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.get("open") === "leo") {
        u.searchParams.delete("open");
        window.history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
        navigate("admin");
      } else if (u.searchParams.has("menuItem")) {
        const id = u.searchParams.get("menuItem");
        u.searchParams.delete("menuItem");
        window.history.replaceState(null, "", u.pathname + u.search + u.hash);
        openMenu(id);
      }
    } catch { /* ignore */ }
  }, []);

  // Secret admin access — 5 rapid taps on logo
  useEffect(() => {
    let taps = 0, timer;
    function onTap(e) {
      const logo = e.target.closest('img[src*="logo"]') || e.target.closest('header img');
      if (!logo) return;
      taps++;
      clearTimeout(timer);
      timer = setTimeout(() => { taps = 0; }, 2000);
      if (taps >= 5) { taps = 0; navigate("admin"); }
    }
    // Rapid taps must not trigger the phone's double-tap zoom (seen on Android foldables)
    const st = document.createElement("style");
    st.textContent = 'html,body{touch-action:manipulation;-webkit-text-size-adjust:100%}header, header img, img[src*="logo"]{touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}';
    document.head.appendChild(st);
    document.addEventListener("click", onTap);
    return () => { document.removeEventListener("click", onTap); st.remove(); };
  }, []);

  // ═══ LISTEN FOR ITEMS FROM MENU IFRAME ═══
  // When customer taps "+" in menu.html, iframe posts the item to us.
  // We open the ItemModal to let them pick size/qty, then add to cart.
  useEffect(() => {
    function onMessage(e) {
      const frame = document.getElementById("sig-menu-frame");
      if (!frame || e.origin !== window.location.origin || e.source !== frame.contentWindow) return;
      const item = e.data?.item;
      if (e.data?.jikoAddToCart === true && item && typeof item.id === "string" && typeof item.name?.sw === "string") {
        const valid = item.sizes ? Array.isArray(item.sizes) && item.sizes.length > 0 && item.sizes.every(s => Number.isFinite(s.price) && s.price >= 0 && s.label) : Number.isFinite(item.price) && item.price >= 0;
        if (valid) {
          if (e.data.automatic && autoHandled.current) return;
          if (e.data.automatic) autoHandled.current = true;
          setConfigItem(item);
        }
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <ErrorBoundary>
    <div style={{ minHeight:"100vh", background:"#F9F3E8", paddingBottom: page==="admin" ? 0 : "70px", ...(page==="admin" ? {} : designStyle(design)) }} className={page==="admin" ? "" : "jlb-app-pad sig-store" + (page === "home" ? " sig-store-home" : "")}>
      <style>{GLOBAL_CSS}</style>


      {/* Staff screen (Msimamizi) has its own header — hide the customer header, cart and bottom bar there */}
      {page!=="admin" && <Header page={page} go={navigate} onCartClick={() => setCartOpen(true)} onMenuClick={() => setDrawerOpen(true)} design={design} />}

      {page==="home"   && <HomePage goMenu={openMenu} goFun={() => navigate("fun")} goWakala={() => navigate("wakala")} design={design} />}
      {page==="wakala" && <WakalaPage />}
      {page==="menu"   && <MenuPage target={menuTarget} frameKey={frameKey} />}
      {page==="fun" && <BurudaniPage />}
      {page==="rewards" && <RewardsPage goMenu={() => navigate("menu")} />}
      {page==="about"  && <AboutPage />}
      {page==="policy" && <PolicyPage />}
      {page==="admin"  && <React.Suspense fallback={<div style={{ minHeight:"100vh", background:"#06132E", color:"#D4AF37", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"sans-serif", fontSize:14 }}>Inapakia… / Loading…</div>}><AdminPage onExit={() => navigate("home")} /></React.Suspense>}

      {page!=="admin" && <Footer/>}

      {page!=="admin" && <InstallPrompt/>}
      {page==="home" && !(cartOpen||checkoutOpen||configItem||drawerOpen) && <Mascot onTap={() => navigate("rewards")} />}
      {page!=="admin" && <MusicPill />}
      {page!=="admin" && <BottomNav page={page} setPage={navigate} onCartClick={() => setCartOpen(true)} cartCount={count} design={design} />}

      <MenuDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} go={p => { setDrawerOpen(false); navigate(p); }} />
      {configItem   && <ItemModal item={configItem} onClose={() => setConfigItem(null)} />}
      {cartOpen     && <CartDrawer onClose={() => setCartOpen(false)} onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }} />}
      {checkoutOpen && <CheckoutModal onClose={() => setCheckoutOpen(false)} />}
    </div>
    </ErrorBoundary>
  );
}
