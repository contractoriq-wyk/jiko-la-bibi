import { useState, useEffect } from "react";
import { useLang } from "../lang/LanguageContext";
import { useCart } from "../cart/CartContext";
import { business } from "../data/businessConfig";
import { formatMoney, whatsappOrderLink } from "../utils/order";
import { CloseIcon, WhatsAppIcon } from "./Icons";
import useEscape from "./useEscape";
import { saveLastOrder, SERVICE_KEY } from "./Showcase";
import { LOCAL_ZONE } from "../lib/storefrontActions";
import { loadDelivery, deliveryNote } from "../lib/delivery";

const SERVICES = [
  { key: "pickup",   icon: "🥡" },
  { key: "delivery", icon: "🛵" },
  { key: "dinein",   icon: "🍽️" },
  { key: "events",   icon: "🎉" },
];

// ── Background save (non-blocking) — order always goes to WhatsApp first
function backgroundSaveOrder(cart, total, form) {
  // Fire and forget — never block the WhatsApp flow
  try {
    import("../lib/supabase").then(mod => {
      const supabase = mod.supabase;
      if (!supabase) return;
      const itemsStr = cart.map(line => {
        const sub = [line.sizeLabel?.sw, line.choiceLabel?.sw].filter(Boolean).join(" · ");
        return `${line.name.sw}${sub ? " ("+sub+")" : ""} x${line.qty}`;
      }).join(", ");
      const extraNotes = [];
      if (form.service === "delivery") { const dn = deliveryNote(form.deliveryZone, form.deliveryFee, form.address); if (dn) extraNotes.push(dn); }
      else if (form.address) extraNotes.push("Address: " + form.address);
      if (form.dineTime) extraNotes.push("Time: " + form.dineTime);
      if (form.guests) extraNotes.push("Guests: " + form.guests);
      if (form.notes) extraNotes.push(form.notes);
      supabase.from("customer_orders").insert({
        customer_name: form.name,
        customer_phone: form.phone,
        items: itemsStr,
        total: total,
        service: form.service,
        notes: extraNotes.join(" · "),
        status: "pending",
        source: "whatsapp",
      }).then(()=>{}).catch(e => console.warn("DB save failed:", e));
    }).catch(e => console.warn("Supabase module load failed:", e));
  } catch(e) {
    console.warn("Background save error:", e);
  }
}

export default function CheckoutModal({ onClose }) {
  useEscape(onClose);
  const { lang, t } = useLang();
  const { cart, total, clearCart } = useCart();

  const [form, setForm] = useState({
    name: "", phone: "",
    // remembers Order Pickup / Order Delivery chosen on the home screen
    service: (() => { try { const v = localStorage.getItem(SERVICE_KEY); return (v === "delivery" && business.services.delivery) || (v === "pickup" && business.services.pickup) ? v : "pickup"; } catch (e) { return "pickup"; } })(),
    address: "", dineTime: "", guests: "", notes: "",
    deliveryZone: "", deliveryFee: 0,
  });
  const [dl, setDl] = useState({ on: true, zones: [], note: "", ready: false });
  useEffect(() => { let live = true; loadDelivery().then((d) => { if (live) setDl(d); }); return () => { live = false; }; }, []);
  // If the owner switched delivery off, fall back to pickup
  useEffect(() => { if (dl.ready && !dl.on && form.service === "delivery") setForm((f) => ({ ...f, service: "pickup", deliveryZone: "", deliveryFee: 0 })); }, [dl, form.service]);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [snap, setSnap] = useState(null);   // what was ordered, kept for the confirmation screen (the cart is emptied on send)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function submit() {
    if (!form.name.trim() || !form.phone.trim()) {
      setError(t("requiredFields"));
      return;
    }
    if (form.service === "delivery") {
      if (!form.address.trim()) { setError(lang === "sw" ? "Tafadhali andika mahali pa kufikisha." : "Please enter the delivery location."); return; }
      if (dl.zones.length && !form.deliveryZone) { setError(lang === "sw" ? "Tafadhali chagua eneo lako la kuletewa." : "Please choose your delivery area."); return; }
    }
    // 1) Open WhatsApp FIRST — this is the critical customer action, must never be blocked
    const link = whatsappOrderLink(cart, total, form, lang);
    window.open(link, "_blank");
    // 2) Save to DB in background (never blocks the order)
    backgroundSaveOrder(cart, total, form);
    // 3) Show confirmation (keep a copy of what was ordered + the link, in case WhatsApp did not open)
    setSnap({ lines: cart, total, fee: form.service === "delivery" ? (Number(form.deliveryFee) || 0) : 0, link, service: form.service });
    setSent(true);
    saveLastOrder(cart);   // powers "Order Again" on the home screen
    clearCart();
  }

  const activeServices = SERVICES.filter((s) => business.services[s.key] && (s.key !== "delivery" || dl.on));
  const feeNow = form.service === "delivery" && form.deliveryZone ? Number(form.deliveryFee) || 0 : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy-deep/70 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog" aria-modal="true" aria-label={lang === "sw" ? "Kamilisha oda" : "Complete your order"}
        className="w-full max-w-md overflow-hidden rounded-t-2xl bg-cream sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-navy px-5 py-4">
          <h2 className="font-display text-xl font-bold text-cream">
            {sent ? (lang === "sw" ? "Asante! 🎉" : "Thank you! 🎉") : t("checkout")}
          </h2>
          <button
            onClick={onClose}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-cream/40 px-3 text-sm font-bold text-cream hover:border-gold hover:text-gold"
            aria-label={lang === "sw" ? "Funga" : "Close"}
          >
            <span>{lang === "sw" ? "Funga" : "Close"}</span>
            <CloseIcon />
          </button>
        </div>

        {sent ? (
          <div className="px-5 py-8 text-center">
            <p className="text-5xl">✅</p>
            <p className="mt-4 font-display text-lg font-bold text-navy">
              {lang === "sw"
                ? "Oda yako imetumwa WhatsApp!"
                : "Your order was sent on WhatsApp!"}
            </p>
            {snap && (
              <div className="mx-auto mt-4 max-w-sm rounded-xl border border-navy/10 bg-white p-3 text-left" aria-label={lang === "sw" ? "Muhtasari wa oda yako" : "Your order summary"}>
                {snap.lines.map((l, i) => {
                  const sub = [l.sizeLabel?.[lang], l.choiceLabel?.[lang]].filter(Boolean).join(" · ");
                  return (
                    <div key={i} className="flex justify-between gap-2 text-sm text-navy">
                      <span>{l.name[lang]}{sub && <span className="text-navy/75"> · {sub}</span>} ×{l.qty}</span>
                      <span className="shrink-0">{formatMoney((Number(l.unitPrice) || 0) * (Number(l.qty) || 1))}</span>
                    </div>
                  );
                })}
                {snap.fee > 0 && (
                  <div className="mt-1 flex justify-between gap-2 text-xs text-navy/75">
                    <span>{lang === "sw" ? "Ada ya kuleta (unalipa dereva)" : "Delivery fee (you pay the rider)"}</span><span>{formatMoney(snap.fee)}</span>
                  </div>
                )}
                <div className="mt-2 flex justify-between border-t border-navy/10 pt-2 text-sm font-bold text-navy">
                  <span>{lang === "sw" ? "Jumla" : "Total"}</span><span>{formatMoney(Number(snap.total) + snap.fee)}</span>
                </div>
              </div>
            )}
            <p className="mt-3 text-sm font-semibold text-navy">
              {lang === "sw"
                ? "Oda inakamilika mara tu tutakapokujibu kwenye WhatsApp. Kama WhatsApp haikufunguka, gusa kitufe hapa chini."
                : "Your order is confirmed once we reply on WhatsApp. If WhatsApp did not open, tap the button below."}
            </p>
            {snap && (
              <div className="mx-auto mt-3 flex max-w-sm flex-col gap-2 sm:flex-row">
                <a href={snap.link} target="_blank" rel="noopener noreferrer" className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[#1a7f3c] px-4 py-2 text-sm font-bold text-white">
                  <WhatsAppIcon /> {lang === "sw" ? "Fungua WhatsApp tena" : "Open WhatsApp again"}
                </a>
                <a href={"tel:+" + business.whatsapp} className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border-2 border-navy px-4 py-2 text-sm font-bold text-navy">
                  📞 {lang === "sw" ? "Piga simu" : "Call us"}
                </a>
              </div>
            )}
            <p className="mt-2 text-sm text-navy/70">
              {lang === "sw"
                ? `Scan QR code au ingiza Lipa Namba ${business.lipaNamba} — ${business.lipaName}. Tutakuthibitishia mapema.`
                : `Scan QR code or enter Lipa Namba ${business.lipaNamba} — ${business.lipaName}. We'll confirm shortly.`}
            </p>
            {form.service === "delivery" && (
              <p className="mt-2 text-sm font-semibold text-navy">
                {form.deliveryZone===LOCAL_ZONE?(lang==="sw"?"🛵 Ndani ya mita 100. Tutathibitisha umbali na ada kabla ya kuletewa.":"🛵 Within 100 m. We will confirm distance and fee before delivery."):lang === "sw"
                  ? `🛵 Dereva wa boda atakuletea chakula.${form.deliveryZone ? " Thibitisha ada ya kuleta " + formatMoney(form.deliveryFee) + " akifika." : ""}`
                  : `🛵 A boda rider will bring your food.${form.deliveryZone ? " Confirm the delivery fee of " + formatMoney(form.deliveryFee) + " on arrival." : ""}`}
              </p>
            )}
            <button
              onClick={onClose}
              className="mt-6 rounded-full bg-gold px-8 py-3 font-bold text-navy hover:bg-gold-light"
            >
              {t("continueOrdering")}
            </button>
          </div>
        ) : (
          <div className="max-h-[72vh] overflow-y-auto">
            <div className="mx-4 mt-4 rounded-xl border border-navy/10 bg-white p-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-navy/75">
                {lang === "sw" ? "Muhtasari wa Oda" : "Order Summary"}
              </p>
              {cart.map((line, i) => {
                const sub = [line.sizeLabel?.[lang], line.choiceLabel?.[lang]].filter(Boolean).join(" · ");
                return (
                  <div key={i} className="flex justify-between gap-2 text-sm">
                    <span className="text-navy">
                      {line.name[lang]}
                      {sub && <span className="text-navy/75"> · {sub}</span>}
                      {" "}×{line.qty}
                    </span>
                    <span className="font-semibold text-gold-deep whitespace-nowrap">
                      {formatMoney(line.unitPrice * line.qty)}
                    </span>
                  </div>
                );
              })}
              <div className="mt-2 flex justify-between border-t border-navy/10 pt-2 font-bold">
                <span className="text-navy">{t("total")}</span>
                <span className="text-gold-deep">{formatMoney(total)}</span>
              </div>
              {feeNow > 0 || (form.service === "delivery" && form.deliveryZone) ? (
                <>
                  <div className="mt-1 flex justify-between text-sm">
                    <span className="text-navy/85">{lang === "sw" ? "🛵 Ada ya kuleta (kwa dereva)" : "🛵 Delivery fee (to rider)"}</span>
                    <span className="font-semibold text-gold-deep whitespace-nowrap">{formatMoney(feeNow)}</span>
                  </div>
                  <div className="mt-1 flex justify-between border-t border-navy/10 pt-2 font-bold">
                    <span className="text-navy">{lang === "sw" ? "Jumla na kuleta" : "Total with delivery"}</span>
                    <span className="text-gold-deep">{formatMoney(Number(total) + feeNow)}</span>
                  </div>
                </>
              ) : null}
            </div>

            <div className="mx-4 mt-3 rounded-xl border-2 border-gold/40 bg-gold/5 px-4 py-4 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-navy/75 mb-3">
                {lang === "sw" ? "Lipa kwa Scan au Namba" : "Pay by Scan or Number"}
              </p>
              <div className="flex justify-center mb-3">
                <div style={{
                  background:"#fff", borderRadius:"12px",
                  padding:"8px", border:"2px solid rgba(212,175,55,0.4)",
                  display:"inline-block",
                }}>
                  <img
                    src="/qr-lipa.jpg"
                    alt="Lipa QR code — scan to pay"
                    width={180}
                    height={157}
                    style={{ display:"block", borderRadius:"6px" }}
                  />
                </div>
              </div>
              <p className="text-[10px] text-navy/75 mb-1 font-medium uppercase tracking-wider">
                {lang === "sw" ? "Au ingiza namba" : "Or enter number"}
              </p>
              <p className="font-display text-3xl font-black tracking-widest text-navy">
                {business.lipaNamba}
              </p>
              <p className="text-xs text-navy/75 mt-0.5">{business.lipaName}</p>
              <div className="mt-2 flex items-center justify-center gap-2 flex-wrap">
                {["Mixx by Yas","Airtel Money","M-Pesa","Benki"].map((n,i) => (
                  <span key={i} style={{
                    background:"rgba(11,31,69,0.07)",
                    borderRadius:"99px", padding:"2px 10px",
                    fontSize:"10px", color:"rgba(11,31,69,0.72)",
                    fontFamily:"sans-serif", fontWeight:600,
                  }}>{n}</span>
                ))}
              </div>
            </div>

            <div className="px-4 py-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-navy">{t("name")} *</label>
                <input
                  value={form.name} onChange={set("name")}
                  placeholder={lang === "sw" ? "Jina lako kamili" : "Your full name"}
                  className="w-full rounded-xl border border-navy/20 bg-white px-4 py-2.5 text-sm text-navy focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-navy">{t("phone")} *</label>
                <input
                  value={form.phone} onChange={set("phone")}
                  placeholder="0700 000 000" type="tel"
                  className="w-full rounded-xl border border-navy/20 bg-white px-4 py-2.5 text-sm text-navy focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-navy">{t("serviceType")}</label>
                <div className="grid grid-cols-2 gap-2">
                  {activeServices.map((s) => (
                    <button
                      key={s.key}
                      onClick={() => setForm((f) => ({ ...f, service: s.key }))}
                      className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-sm font-semibold transition ${
                        form.service === s.key
                          ? "border-gold bg-gold/15 text-navy"
                          : "border-navy/15 bg-white text-navy/70"
                      }`}
                    >
                      <span>{s.icon}</span>
                      {t(s.key)}
                    </button>
                  ))}
                </div>
              </div>

              {form.service === "delivery" && (
                <div className="space-y-2 rounded-xl border border-gold/50 bg-gold/10 p-3">
                  {form.deliveryZone===LOCAL_ZONE&&<p style={{fontSize:12,fontWeight:700}}>{lang==="sw"?"Ndani ya mita 100 pekee. Umbali na ada vinathibitishwa kabla ya kuletewa.":"Within 100 metres only. Distance and fee must be confirmed before delivery."}</p>}
                  {dl.zones.length > 0 && (
                    <div>
                      <label htmlFor="dl-zone" className="mb-1 block text-xs font-bold text-navy">{lang === "sw" ? "Eneo lako" : "Your area"}</label>
                      <select
                        id="dl-zone"
                        value={form.deliveryZone}
                        onChange={(e) => { const z = dl.zones.find((x) => x.name === e.target.value); setForm((f) => ({ ...f, deliveryZone: z ? z.name : "", deliveryFee: z ? z.fee : 0 })); }}
                        className="w-full rounded-xl border border-navy/20 bg-white px-3 py-2.5 text-sm text-navy focus:border-gold focus:outline-none"
                      >
                        <option value="">{lang === "sw" ? "— Chagua eneo —" : "— Choose area —"}</option>
                        {dl.zones.map((z) => <option key={z.name} value={z.name}>{z.name} — {formatMoney(z.fee)}</option>)}
                      </select>
                    </div>
                  )}
                  <div>
                    <label htmlFor="dl-addr" className="mb-1 block text-xs font-bold text-navy">{t("address")}</label>
                    <input
                      id="dl-addr"
                      value={form.address} onChange={set("address")}
                      placeholder={t("addressHint")}
                      className="w-full rounded-xl border border-navy/20 bg-white px-4 py-2.5 text-sm text-navy focus:border-gold focus:outline-none"
                    />
                  </div>
                  <p className="text-xs leading-snug text-navy/80">
                    {form.deliveryZone===LOCAL_ZONE?(lang==="sw"?"Ada na eneo vitathibitishwa kabla ya kuletewa.":"Fee and location will be confirmed before delivery."):dl.zones.length
                      ? (lang === "sw"
                          ? "🛵 Tunaleta kwa boda boda. Ada ya kuleta unamlipa dereva moja kwa moja (si sehemu ya bei ya chakula)."
                          : "🛵 We deliver by boda boda. You pay the delivery fee to the rider directly (it is not part of the food price).")
                      : (lang === "sw"
                          ? "🛵 Tutakupigia kukubaliana ada ya kuleta kabla ya kutuma dereva."
                          : "🛵 We will call you to agree the delivery fee before sending a rider.")}
                    {dl.note ? " " + dl.note : ""}
                  </p>
                </div>
              )}

              {form.service === "dinein" && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy">{t("dineTime")}</label>
                  <input
                    value={form.dineTime} onChange={set("dineTime")} type="datetime-local"
                    className="w-full rounded-xl border border-navy/20 bg-white px-4 py-2.5 text-sm text-navy focus:border-gold focus:outline-none"
                  />
                </div>
              )}

              {(form.service === "dinein" || form.service === "events") && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy">{t("guests")}</label>
                  <input
                    value={form.guests} onChange={set("guests")} type="number" min="1" placeholder="2"
                    className="w-full rounded-xl border border-navy/20 bg-white px-4 py-2.5 text-sm text-navy focus:border-gold focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-navy">{t("notes")}</label>
                <textarea
                  value={form.notes} onChange={set("notes")} rows={2}
                  placeholder={t("notesHint")}
                  className="w-full rounded-xl border border-navy/20 bg-white px-4 py-2.5 text-sm text-navy focus:border-gold focus:outline-none resize-none"
                />
              </div>

              {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>
              )}
            </div>

            <div className="border-t border-navy/10 bg-white px-4 py-4">
              <button
                onClick={submit}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F7A3F] py-3.5 font-bold text-white transition hover:bg-[#0B6232]"
              >
                <WhatsAppIcon width={22} height={22} />
                {t("sendOrder")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
