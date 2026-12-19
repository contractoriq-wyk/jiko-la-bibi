// "Huduma za Digital Pesa" (Wakala) — digital money services for customers who come to eat. COMING SOON page.
// Switch it on/off in Msimamizi → Burudani → Vipengele.
import { useLang } from "../lang/LanguageContext";
import { business } from "../data/businessConfig";

const GOLD = "#D4AF37", NAVY = "#0B1F45", SKY = "#6cc8f5";

const SERVICES = [
  ["📤", "Tuma pesa", "Send money"],
  ["📥", "Toa pesa", "Cash out"],
  ["📲", "Weka pesa kwenye simu", "Cash in to your phone"],
  ["🧾", "Lipa bili (umeme, maji, TV)", "Pay bills (power, water, TV)"],
  ["📶", "Vocha na vifurushi", "Airtime and bundles"],
  ["🏦", "Huduma za benki", "Bank agent services"],
];

export function WakalaCard({ go }) {
  const { lang } = useLang();
  const sw = lang === "sw";
  return (
    <button onClick={go} style={{ display: "flex", alignItems: "center", gap: 12, width: "calc(100% - 24px)", maxWidth: 720, margin: "10px auto", minHeight: 64, padding: "10px 14px", borderRadius: 16, border: "2px solid " + SKY, background: "linear-gradient(135deg,#0B1F45,#14346e)", color: "#fff", cursor: "pointer", textAlign: "left", fontFamily: "sans-serif" }}>
      <img src="/wakala-money.webp" alt="" aria-hidden="true" width="43" height="38" style={{ flex: "none", width: 43, height: 38, objectFit: "contain" }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 15, color: GOLD }}>{sw ? "Huduma za Digital Pesa — Wakala" : "Digital money services — Wakala"}</span>
        <span style={{ display: "block", fontSize: 12.5, opacity: 0.85 }}>{sw ? "Tuma na toa pesa ukiwa unakula" : "Send and withdraw money while you eat"}</span>
      </span>
      <span style={{ flex: "none", background: SKY, color: NAVY, fontWeight: 800, fontSize: 10.5, letterSpacing: "0.6px", padding: "4px 9px", borderRadius: 99 }}>{sw ? "INAKUJA" : "SOON"}</span>
    </button>
  );
}

export default function WakalaPage() {
  const { lang } = useLang();
  const sw = lang === "sw";
  const msg = sw ? "Habari Jiko La Bibi, nijulishe huduma ya Wakala (pesa za kidigitali) ikianza." : "Hello Jiko La Bibi, please let me know when the Wakala (digital money) service starts.";
  const wa = "https://wa.me/" + business.whatsapp + "?text=" + encodeURIComponent(msg);
  return (
    <div className="page-enter" style={{ background: "#F9F3E8", minHeight: "60vh" }}>
      <div style={{ background: "linear-gradient(160deg,#0B1F45,#06132E)", color: "#fff", textAlign: "center", padding: "26px 16px 28px", borderBottom: "4px solid " + GOLD }}>
        <img src="/wakala-money.webp" alt="" aria-hidden="true" width="112" height="100" style={{ display: "block", margin: "0 auto", width: 112, height: 100, objectFit: "contain" }} />
        <h1 className="shimmer-gold" style={{ fontFamily: "Georgia,serif", fontSize: "clamp(22px,5.5vw,30px)", margin: "8px 0 4px", color: GOLD }}>{sw ? "Huduma za Digital Pesa" : "Digital Money Services"}</h1>
        <p style={{ fontFamily: "sans-serif", fontWeight: 800, fontSize: 15, margin: 0, letterSpacing: "1px" }}>WAKALA</p>
        <span style={{ display: "inline-block", marginTop: 14, background: SKY, color: NAVY, fontFamily: "sans-serif", fontWeight: 800, fontSize: 13, letterSpacing: "1px", padding: "8px 18px", borderRadius: 99 }}>🔜 {sw ? "INAKUJA HIVI KARIBUNI" : "COMING SOON"}</span>
      </div>
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "16px 14px 24px" }}>
        <p style={{ fontFamily: "sans-serif", fontSize: 15, color: NAVY, lineHeight: 1.6, margin: "0 0 14px" }}>
          {sw ? "Ukija kula kwetu, hivi karibuni utaweza pia kufanya miamala ya pesa hapa hapa mgahawani — haraka, salama, bila kutoka nje." : "Soon, while you eat with us, you will also be able to handle your money transactions right here — quick, safe, no extra trip."}
        </p>
        <h2 style={{ margin: "18px 0 10px", fontFamily: "Georgia,serif", fontSize: 19, color: NAVY }}>{sw ? "Huduma zitakazopatikana" : "Services coming"}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
          {SERVICES.map(([ic, s, e]) => (
            <div key={s} style={{ background: "#fff", borderRadius: 14, padding: "14px 12px", textAlign: "center", border: "1px solid rgba(212,175,55,0.4)", boxShadow: "0 2px 10px rgba(11,31,69,0.08)" }}>
              <div aria-hidden="true" style={{ fontSize: 30 }}>{ic}</div>
              <div style={{ fontFamily: "sans-serif", fontWeight: 800, fontSize: 14, color: NAVY, marginTop: 6, lineHeight: 1.3 }}>{sw ? s : e}</div>
              <div style={{ fontFamily: "sans-serif", fontWeight: 800, fontSize: 10, letterSpacing: "0.6px", color: "#0b5d8c", marginTop: 6 }}>{sw ? "INAKUJA" : "SOON"}</div>
            </div>
          ))}
        </div>
        <p style={{ fontFamily: "sans-serif", fontSize: 12.5, color: "rgba(11,31,69,0.75)", lineHeight: 1.6, margin: "16px 0 12px" }}>
          {sw ? "Ada, mitandao na masharti vitatangazwa kabla huduma kuanza." : "Fees, networks and terms will be announced before the service starts."}
        </p>
        <a href={wa} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 52, borderRadius: 99, background: "#128C7E", color: "#fff", fontFamily: "sans-serif", fontWeight: 800, fontSize: 15, textDecoration: "none" }}>
          💬 {sw ? "Nijulishe ikianza (WhatsApp)" : "Notify me when it starts (WhatsApp)"}
        </a>
      </div>
    </div>
  );
}
