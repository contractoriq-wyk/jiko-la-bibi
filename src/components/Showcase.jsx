// Home-screen showcase (Popeyes-style): open/closed strip, Order Pickup / Delivery,
// "Order Again", and "Our Favorites" fed by Akili (Msimamizi) through the popular_dishes table.
import { useEffect, useRef, useState } from "react";
import { useLang } from "../lang/LanguageContext";
import { useCart } from "../cart/CartContext";
import { menu } from "../data/menu";
import { formatMoney } from "../utils/order";
import { bizStatus } from "../lib/bizHours";
import OpenClockCard from "./OpenClockCard";
import { loadDelivery } from "../lib/delivery";
import { business } from "../data/businessConfig";

const GOLD = "#D4AF37", NAVY = "#0B1F45", NAVY2 = "#06132E";

// Real photos of our plates (used when we have them; otherwise the menu photo/emoji)
const FAV_PHOTO = {
  "wali-combo":"/food/fav-wali.webp", "plate-wali":"/food/fav-wali.webp",
  "ugali-combo":"/food/fav-ugali.webp", "plate-ugali":"/food/fav-ugali.webp",
  "pilau-nyama":"/food/fav-pilau.webp", "pilau-choice":"/food/fav-pilau.webp",
};
// Shown until Akili has enough sales to choose the favorites
const FAV_MEAL_SECTIONS = ["mchele","standard","pilau","specials","jioni"];
const DEFAULT_FAVS = ["wali-combo","ugali-combo","pilau-nyama","supu-kongoro"];

export const SERVICE_KEY = "jiko-service";
const byId = Object.fromEntries(menu.map(m => [m.id, m]));
// find the menu dish for a saved order line: by id first, then by its Kiswahili / English name (older saved lines)
const byName = Object.fromEntries(menu.flatMap(m => [[m.name.sw, m], [m.name.en, m]]));
function dishOf(l) {
  if (!l) return null;
  if (byId[l.itemId]) return byId[l.itemId];
  const n = l.name;
  return (n && (byName[n.sw] || byName[n.en])) || null;
}
function photoOf(l) {
  const m = dishOf(l);
  return (m && (FAV_PHOTO[m.id] || m.photo)) || l.photo || null;
}

/* ── Open / closed strip + live countdown card (Dar es Salaam time, 12:00 – 23:00) ── */
export function OpenStrip() {
  const { lang } = useLang();
  const sw = lang === "sw";
  const st = bizStatus();
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(id); }, []);
  const open = st.open;
  return (
    <>
    <div style={{ background:NAVY, color:"#FDF5E4", padding:"9px 14px", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:"4px 10px", fontFamily:"sans-serif", fontSize:12, borderBottom:"1px solid rgba(212,175,55,0.25)" }}>
      <span style={{ minWidth:0 }}>📍 <b>Goba Njia Nne</b>, Dar es Salaam</span>
      <span style={{ flexShrink:0, fontWeight:700, color: open ? "#6EE7A0" : "#FFD27A" }}>
        {open ? "🔥 " + (sw ? "Tumefunguliwa hadi saa 5 usiku" : "Open until 11 PM") : "🌙 " + (sw ? "Tunafungua saa 6 mchana" : "Opens at 12 noon")}
      </span>
    </div>
    <div style={{ background:NAVY, padding:"0 14px 10px", display:"flex", gap:8, fontFamily:"sans-serif" }}>
      <a href={"tel:+" + business.whatsapp} aria-label={sw ? "Piga simu " + business.phoneDisplay : "Call " + business.phoneDisplay}
        style={{ flex:1, minHeight:44, display:"flex", alignItems:"center", justifyContent:"center", gap:6, borderRadius:99, border:"1.5px solid " + GOLD, color:GOLD, background:"transparent", fontSize:13, fontWeight:800, textDecoration:"none" }}>
        <span aria-hidden="true">📞</span> {sw ? "Piga Simu" : "Call"}
      </a>
      <a href={business.mapsLink || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(business.shortName + " " + business.area + " " + business.city)} target="_blank" rel="noopener noreferrer"
       
        style={{ flex:1, minHeight:44, display:"flex", alignItems:"center", justifyContent:"center", gap:6, borderRadius:99, border:"1.5px solid " + GOLD, color:GOLD, background:"transparent", fontSize:13, fontWeight:800, textDecoration:"none" }}>
        <span aria-hidden="true">🧭</span> {sw ? "Njia / Ramani" : "Directions"}
      </a>
    </div>
    </>
  );
}

export function OpenClockFront() {
  const { lang } = useLang();
  return <OpenClockCard lang={lang === "sw" ? "sw" : "en"} style={{ margin:"14px 14px 4px" }} />;
}

export function ServiceButtons({ goMenu, pickupLabel }) {
  const { lang } = useLang();
  const [dlOn, setDlOn] = useState(false);
  useEffect(() => { let live = true; loadDelivery().then((d) => { if (live) setDlOn(d.on); }); return () => { live = false; }; }, []);
  function pick(svc) {
    try { localStorage.setItem(SERVICE_KEY, svc); } catch (e) {}
    goMenu();
  }
  return (
    <div className="sig-order-actions">
      {business.services.pickup && <button onClick={() => pick("pickup")} className="sig-primary">{pickupLabel || (lang === "sw" ? "Agiza chakula - chukua mgahawani" : "Order food - pickup")} <i className="ti ti-arrow-right" aria-hidden="true" /></button>}
      {business.services.delivery && dlOn && <button onClick={() => pick("delivery")} className="sig-delivery">{lang === "sw" ? "Agiza Delivery" : "Order Delivery"} <i className="ti ti-bike" aria-hidden="true" /></button>}
    </div>
  );
}

/* ── Order Again — the last things this phone ordered ── */
export const LAST_KEY = "jiko-last-lines";
export function saveLastOrder(cart) {
  try {
    const seen = new Set(), lines = [];
    for (const l of cart) {
      const k = [l.itemId, l.sizeId || "", l.choiceId || ""].join("|");
      if (!seen.has(k)) { seen.add(k); lines.push({ ...l, qty:1, photo: photoOf(l) || undefined, emoji: (dishOf(l) && dishOf(l).emoji) || undefined }); }
    }
    if (lines.length) localStorage.setItem(LAST_KEY, JSON.stringify(lines.slice(0, 8)));
  } catch (e) {}
}

export function OrderAgain() {
  const { lang } = useLang();
  const { addLine } = useCart();
  const [lines, setLines] = useState([]);
  const [added, setAdded] = useState({});
  const [allAdded, setAllAdded] = useState(false);
  useEffect(() => { try { const r = JSON.parse(localStorage.getItem(LAST_KEY) || "[]"); if (Array.isArray(r)) setLines(r.filter(l => l && l.name && l.unitPrice)); } catch (e) {} }, []);
  if (!lines.length) return null;
  return (
    <div style={{ padding:"14px 0 4px" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, margin:"0 14px 8px" }}>
        <h2 style={{ margin:0, fontFamily:"Georgia,serif", fontSize:18, color:NAVY }}>{lang === "sw" ? "Agiza Tena" : "Order Again"}</h2>
        <div style={{ display:"flex", gap:8, alignItems:"center", flexShrink:0 }}>
        {lines.length > 1 && (
          <button type="button" onClick={() => { lines.forEach(l => addLine({ ...l, qty:1 })); setAllAdded(true); setTimeout(() => setAllAdded(false), 1400); }}
            style={{ background: allAdded ? "#2E7D32" : NAVY, color: allAdded ? "#fff" : GOLD, border:"none", borderRadius:99, padding:"7px 14px", minHeight:44, fontFamily:"sans-serif", fontSize:12, fontWeight:800, cursor:"pointer" }}>
            {allAdded ? "✓ " + (lang === "sw" ? "Zimeongezwa" : "Added") : "+ " + (lang === "sw" ? "Weka zote" : "Add all")}
          </button>
        )}
        <button onClick={() => { try { localStorage.removeItem(LAST_KEY); } catch (e) {} setLines([]); }}
          aria-label={lang === "sw" ? "Futa orodha ya Agiza Tena" : "Clear Order Again list"}
          style={{ background:"transparent", border:"1px solid rgba(11,31,69,0.35)", color:"rgba(11,31,69,0.78)", borderRadius:99, padding:"7px 14px", minHeight:36, fontFamily:"sans-serif", fontSize:12, fontWeight:700, cursor:"pointer" }}>
          ✕ {lang === "sw" ? "Futa" : "Clear"}
        </button>
        </div>
      </div>
      <div style={{ display:"flex", gap:10, overflowX:"auto", padding:"2px 14px 8px", scrollSnapType:"x proximity" }}>
        {lines.map((l, i) => {
          const m = dishOf(l);
          const pic = photoOf(l);
          const label = (l.name && (l.name[lang] || l.name.sw)) || "";
          const sub = [l.sizeLabel && (l.sizeLabel[lang] || l.sizeLabel.sw || l.sizeLabel), l.choiceLabel && (l.choiceLabel[lang] || l.choiceLabel.sw || l.choiceLabel)].filter(x => typeof x === "string" && x).join(" · ");
          return (
            <div key={i} style={{ flex:"0 0 210px", scrollSnapAlign:"start", background:"#fff", borderRadius:14, padding:12, boxShadow:"0 2px 10px rgba(11,31,69,0.08)", border:"1px solid rgba(212,175,55,0.2)", display:"flex", flexDirection:"column" }}>
              <div style={{ display:"flex", gap:10, alignItems:"center" }}>
                <div style={{ width:52, height:52, borderRadius:10, background:"#F9F3E8", overflow:"hidden", flexShrink:0, display:"grid", placeItems:"center", fontSize:26 }}>
                  {pic ? <img src={pic} alt="" width={52} height={52} style={{ objectFit:"cover", width:52, height:52 }} onError={e => { e.target.style.display = "none"; if (e.target.parentNode) e.target.parentNode.appendChild(document.createTextNode((m && m.emoji) || l.emoji || "🍽️")); }} /> : (m && m.emoji) || l.emoji || "🍽️"}
                </div>
                <div style={{ minWidth:0 }}>
                  <div style={{ fontFamily:"sans-serif", fontSize:12.5, fontWeight:700, color:NAVY, lineHeight:1.25, display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden" }}>{label}</div>
                  {sub && <div style={{ fontFamily:"sans-serif", fontSize:10.5, color:"rgba(11,31,69,0.72)", marginTop:2 }}>{sub}</div>}
                </div>
              </div>
              <div style={{ fontFamily:"sans-serif", fontSize:12, fontWeight:700, color:"#8B6209", margin:"8px 0" }}>{formatMoney(l.unitPrice)}</div>
              <button onClick={() => { addLine({ ...l, qty:1 }); setAdded(a => ({ ...a, [i]:true })); setTimeout(() => setAdded(a => ({ ...a, [i]:false })), 1200); }}
                style={{ marginTop:"auto", background: added[i] ? "#2E7D32" : NAVY, color: added[i] ? "#fff" : GOLD, border:"none", borderRadius:99, padding:"9px 10px", fontFamily:"sans-serif", fontWeight:700, fontSize:12, cursor:"pointer" }}>
                {added[i] ? "✓ " + (lang === "sw" ? "Imeongezwa" : "Added") : (lang === "sw" ? "Weka kwenye Oda" : "Add to Bag")}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Our Favorites (from Akili): food grid + best soft drinks / beers / gin & spirits ── */
const DRINK_KINDS = [
  { kind:"soft",    sw:"Vinywaji Baridi Vipendwa", en:"Top Soft Drinks",   icon:"🥤", adult:false },
  { kind:"beer",    sw:"Bia Zinazopendwa",         en:"Top Beers",         icon:"🍺", adult:true  },
  { kind:"spirits", sw:"Gin na Pombe Kali",        en:"Top Gin & Spirits", icon:"🥃", adult:true  },
];

// Dishes that are the same plate listed twice (e.g. the two Chapati lines) share one default photo.
// If the owner sets a photo on one of them in Msimamizi, its twins follow — unless they have a photo of their own.
function twinPhoto(m, edits) {
  if (!m || !m.photo) return null;
  for (const o of menu) {
    if (o.id !== m.id && o.photo === m.photo && edits[o.id] && edits[o.id].ph) return edits[o.id].ph;
  }
  return null;
}

// Name / photo / emoji for a dish or drink — follows whatever the owner sets in Msimamizi (menu edits + custom items)
function resolveItem(id, label, edits, customs) {
  const m = byId[id], e = edits[id] || {}, c = customs[id];
  if (e.hidden) return null;
  if (!m && !c) return null;
  return {
    id,
    name: { sw: e.sw || (m ? m.name.sw : c.sw) || label, en: e.en || (m ? m.name.en : (c.en || c.sw)) || label },
    photo: e.ph || (c && c.ph) || twinPhoto(m, edits) || FAV_PHOTO[id] || (m && m.photo) || null,
    emoji: e.em || (c && c.em) || (m && m.emoji) || "🍽️",
    menu: m || null,
  };
}

// Showcase rail: drifts by itself like the gold ribbon, but it is a real swipe row —
// the moment a finger / mouse / arrow touches it the drifting stops, you swipe freely and tap any dish right away,
// and it drifts again only after ~3 seconds of being left alone. Three copies in a row make the loop seamless both ways.
function Marquee({ count, cardW, gap = 10, speed = 28, reverse = false, render, pauseControl = false }) {
  const box = useRef(null);
  const st = useRef({ pos:0, last:0, quiet:0, vis:true, half:1 });
  const [paused,setPaused]=useState(false);
  const [reduce,setStill] = useState(false);
  const still=paused||reduce;   // "reduce motion": plain swipe row, one copy
  const reps = count > 0 ? Math.max(1, Math.ceil(900 / (count * (cardW + gap)))) : 0;
  const unit = [];
  for (let r = 0; r < reps; r++) for (let i = 0; i < count; i++) unit.push(i);
  const copies = still ? 1 : 3;

  useEffect(() => {
    const mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const apply = () => setStill(!!(mq && mq.matches));
    apply();
    if (mq && mq.addEventListener) mq.addEventListener("change", apply);
    return () => { if (mq && mq.removeEventListener) mq.removeEventListener("change", apply); };
  }, []);

  useEffect(() => {
    const el = box.current; if (!el) return;
    const S = st.current;
    const half = () => unit.length * (cardW + gap);
    S.half = half();
    if (still) { el.scrollLeft = 0; return; }
    el.scrollLeft = S.half; S.pos = S.half;                       // start on the middle copy
    const touch = () => { S.quiet = performance.now() + 3000; };
    const wrap = () => {                                           // keep the user inside the middle copy range
      const h = S.half, sl = el.scrollLeft;
      if (sl < h * 0.5) { el.scrollLeft = sl + h; S.pos = el.scrollLeft; }
      else if (sl > h * 1.5) { el.scrollLeft = sl - h; S.pos = el.scrollLeft; }
    };
    let idleT = null;
    const onScroll = () => { clearTimeout(idleT); idleT = setTimeout(() => { if (performance.now() >= S.quiet - 2800) wrap(); }, 160); };
    const ev = ["touchstart","touchmove","pointerdown","wheel","mouseenter","focusin","keydown"];
    ev.forEach(e => el.addEventListener(e, touch, { passive:true }));
    el.addEventListener("scroll", onScroll, { passive:true });
    let io = null;
    if (window.IntersectionObserver) { io = new IntersectionObserver(es => { S.vis = es[0].isIntersecting; }, { threshold:0 }); io.observe(el); }
    let raf = 0; S.last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - S.last) / 1000); S.last = now;
      if (S.vis && !document.hidden) {
        if (now < S.quiet) { S.pos = el.scrollLeft; }              // user is in charge: follow where they are
        else {
          S.pos += (reverse ? -1 : 1) * speed * dt;
          if (S.pos >= S.half * 1.5) S.pos -= S.half; else if (S.pos <= S.half * 0.5) S.pos += S.half;
          el.scrollLeft = S.pos;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); clearTimeout(idleT); if (io) io.disconnect(); ev.forEach(e => el.removeEventListener(e, touch)); el.removeEventListener("scroll", onScroll); };
  }, [still, count, cardW, gap, speed, reverse]);

  const nudge = (dir) => {
    const el = box.current; if (!el) return;
    st.current.quiet = performance.now() + 3500;
    el.scrollBy({ left: dir * (cardW + gap) * 2, behavior:"smooth" });
  };
  const arrow = (dir) => (
    <button type="button" aria-label={dir < 0 ? "Previous" : "Next"} onClick={() => nudge(dir)}
      style={{ position:"absolute", top:"38%", [dir < 0 ? "left" : "right"]:2, width:40, height:40, borderRadius:"50%", border:"1px solid rgba(212,175,55,0.6)", background:"rgba(11,31,69,0.72)", color:"#F7E8A0", fontSize:22, lineHeight:"36px", padding:0, cursor:"pointer", zIndex:2, boxShadow:"0 2px 8px rgba(0,0,0,0.25)" }}>
      {dir < 0 ? "‹" : "›"}
    </button>
  );
  return (
    <div style={{ position:"relative", margin:"0 -14px" }}>
      <style>{`.jlb-rail::-webkit-scrollbar{display:none}`}</style>
      <div ref={box} className="jlb-rail" style={{ display:"flex", overflowX:"auto", padding:"2px 14px 8px", scrollbarWidth:"none", msOverflowStyle:"none", WebkitOverflowScrolling:"touch", overscrollBehaviorX:"contain" }}>
        {Array.from({ length: copies }).map((_, c) => unit.map((i, k) => {
          const dup = (still ? c !== 0 : c !== 1) || k >= count;
          if (still && dup) return null;
          return (
            <div key={c + "-" + k} aria-hidden={dup ? true : undefined} style={{ flex:"0 0 " + cardW + "px", marginRight:gap }}>{render(i, dup)}</div>
          );
        }))}
      </div>
      {arrow(-1)}{arrow(1)}
      {pauseControl&&!reduce&&<button type="button" className="sf-pause" onClick={()=>setPaused(p=>!p)}>{paused?"▶ Play / Endelea":"Ⅱ Pause / Sitisha"}</button>}
    </div>
  );
}

export function Favorites({ onPick, onMenu, children }) {
  const { lang } = useLang();
  const [data, setData] = useState(null);   // { rows, edits, customs } once Akili's list is available
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { supabase } = await import("../lib/supabase");
        if (!supabase) return;
        let r = await supabase.from("popular_dishes").select("menu_id,label,rank,pinned,hidden,kind");
        if (r.error) r = await supabase.from("popular_dishes").select("menu_id,label,rank,pinned,hidden");   // "kind" column not added yet
        const rows = (!r.error && Array.isArray(r.data)) ? r.data : [];
        const e = await supabase.from("menu_item_edits").select("item_id,hidden,sw,en,em,ph");
        const c = await supabase.from("custom_menu_items").select("id,sw,en,em,ph,pr,active").eq("active", true);
        const [priceRes, stockRes] = await Promise.all([supabase.from("price_overrides").select("item_id,price"), supabase.from("stock_status").select("item_id,out_of_stock")]);
        const prices = Object.fromEntries((priceRes.data || []).map(x => [x.item_id, x.price]));
        const stocks = Object.fromEntries((stockRes.data || []).map(x => [x.item_id, x.out_of_stock]));
        const edits = {}; (e.data || []).forEach(x => { edits[x.item_id] = x; });
        const customs = {}; (c.data || []).forEach(x => { customs[x.id] = x; });
        if (alive) setData({ rows, edits, customs, prices, stocks, pricesReady: !priceRes.error && !e.error && !c.error });
      } catch (err) { /* keep defaults */ }
    })();
    return () => { alive = false; };
  }, []);

  // Food (grid)
  let food;
  if (data) {
    food = data.rows.filter(x => !x.hidden && (x.kind || "food") === "food")
      .sort((a, b) => (b.pinned - a.pinned) || (a.rank - b.rank))
      .map(x => resolveItem(x.menu_id, x.label, data.edits, data.customs)).filter(Boolean).slice(0, 6)
      .map((it, i) => ({ ...it, rank: i + 1 }));
    if (!food.length) food = null;
  }
  const fromAkili = !!food;
  const extra = data ? { edits:data.edits, customs:data.customs } : { edits:{}, customs:{} };
  if (!food) food = [];
  // Always show a full row of six: if Akili has fewer (few sales yet, or one dish hidden), top up with Bibi's own best plates
  if (food.length < 6) {
    const have = new Set(food.map(f => f.id));
    const pool = [...DEFAULT_FAVS, ...menu.filter(m => FAV_MEAL_SECTIONS.includes(m.section)).map(m => m.id)];
    const cands = [];
    for (const id of pool) {
      if (have.has(id) || !byId[id]) continue;
      if (data && data.rows.some(x => x.menu_id === id && x.hidden)) continue;   // owner hid it in Tovuti
      const it = resolveItem(id, "", extra.edits, extra.customs);
      if (it && !cands.some(c => c.id === id)) cands.push(it);
    }
    cands.sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0));                 // pictures first, emoji-only plates last
    for (const it of cands) { if (food.length >= 6) break; food.push({ ...it, pad: true }); }
  }
  food = food.map((it, i) => ({ ...it, rank: i + 1 }));

  // Drinks (rails)
  const rails = data ? DRINK_KINDS.map(k => ({
    ...k,
    items: data.rows.filter(x => !x.hidden && x.kind === k.kind)
      .sort((a, b) => (b.pinned - a.pinned) || (a.rank - b.rank))
      .map(x => resolveItem(x.menu_id, x.label, data.edits, data.customs)).filter(Boolean).slice(0, 4),
  })).filter(k => k.items.length) : [];

  // Keep the actual menu as the ordering authority: favorite shortcuts open its current
  // item, including price overrides, protein choices and stock, instead of the static catalog.
  function priceLabel(f) {
    if (!data?.pricesReady) return lang === "sw" ? "Angalia menyu" : "See menu";
    const m = f.menu, c = data.customs[f.id];
    const price = data.prices[f.id] != null ? Number(data.prices[f.id]) : (m?.sizes?.[0]?.price ?? m?.price ?? Number(String(c?.pr || "").split("/")[0].replace(/,/g,"").trim()));
    const multiple = !!m?.sizes || String(c?.pr || "").includes("/");
    return Number.isFinite(price) && price > 0 ? "TSh " + price.toLocaleString("en-US") + (multiple ? "+" : "") : (lang === "sw" ? "Angalia menyu" : "See menu");
  }
  return (
    <section className="sig-favorites">
      <div className="sig-section-title"><h2>{lang === "sw" ? "Chakula chetu" : "Our food"}</h2><button onClick={onMenu}>{lang === "sw" ? "Menyu yote" : "Full menu"} <i className="ti ti-chevron-right" aria-hidden="true" /></button></div>
      {fromAkili && <p className="sig-fav-note">{lang === "sw" ? "Vipendwa vya wateja" : "Customer favorites"}</p>}
      <div className="sf-food-carousel" aria-label={lang === "sw" ? "Chakula chetu" : "Our food"}>
        <Marquee count={food.length} cardW={166} speed={21} pauseControl render={(i,dup) => { const f=food[i];
          const unavailable = data?.stocks?.[f.id] === true;
          return <button key={f.id} className="sig-food-card sf-food-compact" tabIndex={dup?-1:0} onClick={() => onPick(f.id)} aria-label={(lang === "sw" ? "Tazama " : "View ") + f.name[lang]}>
            <div className="sig-food-photo"><span aria-hidden="true">{f.emoji}</span>{f.photo && <img src={f.photo} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true; }} />}</div>
            <div className="sig-food-info"><strong>{f.name[lang]}</strong><div><span>{unavailable ? (lang === "sw" ? "Imeisha" : "Sold out") : priceLabel(f)}</span><i className="ti ti-plus" aria-hidden="true" /></div></div>
          </button>;
        }}/>
      </div>
      {children}
      {rails.map((k, ri) => (
        <div key={k.kind} className="sig-drink-rail" style={{ marginTop:18 }}>
          <h3 style={{ margin:"0 0 8px", fontFamily:"Georgia,serif", fontSize:16, color:NAVY, display:"flex", alignItems:"center", gap:8 }}>
            <span>{k.icon}</span><span>{lang === "sw" ? k.sw : k.en}</span>
            {k.adult && <span style={{ fontFamily:"sans-serif", fontSize:9.5, fontWeight:800, color:"#8B1A1A", border:"1px solid #8B1A1A", borderRadius:5, padding:"1px 5px" }}>18+</span>}
          </h3>
          <Marquee count={k.items.length} cardW={118} speed={26} reverse={ri % 2 === 1} render={(i) => { const it = k.items[i]; return (
              <div style={{ background:"#fff", borderRadius:12, overflow:"hidden", border:"1px solid rgba(212,175,55,0.22)", boxShadow:"0 2px 8px rgba(11,31,69,0.07)" }}>
                <div style={{ aspectRatio:"1 / 1", background:"#F9F3E8", display:"grid", placeItems:"center", fontSize:38, overflow:"hidden", position:"relative" }}>
                  {it.photo ? <img src={it.photo} alt={it.name[lang]} loading="lazy" draggable={false} style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} onError={e => { e.target.style.display = "none"; }} /> : it.emoji}
                  {i === 0 && <span style={{ position:"absolute", top:6, left:6, background:GOLD, color:NAVY2, fontFamily:"sans-serif", fontWeight:900, fontSize:9.5, padding:"2px 7px", borderRadius:99 }}>🔥 #1</span>}
                </div>
                <div style={{ padding:"7px 8px 9px", fontFamily:"sans-serif", fontSize:11.5, fontWeight:700, color:NAVY, lineHeight:1.3, minHeight:34, display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden" }}>{it.name[lang]}</div>
              </div>); }} />
        </div>
      ))}
    </section>
  );
}
