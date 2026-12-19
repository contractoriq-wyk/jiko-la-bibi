// "Huduma za Digital Pesa" (Wakala) — digital money services for customers who come to eat. COMING SOON page.
// Switch it on/off in Msimamizi → Burudani → Vipengele.
import { useLang } from "../lang/LanguageContext";
import { business } from "../data/businessConfig";

const GOLD = "#D4AF37", NAVY = "#0B1F45", SKY = "#6cc8f5";

const SERVICES = [
  ["send", "Tuma pesa", "Send money"],
  ["out", "Toa pesa", "Cash out"],
  ["in", "Weka pesa kwenye simu", "Cash in to your phone"],
  ["bill", "Lipa bili (umeme, maji, TV)", "Pay bills (power, water, TV)"],
  ["air", "Vocha na vifurushi", "Airtime and bundles"],
  ["bank", "Huduma za benki", "Bank agent services"],
];

// Glossy vector icons (same colours as the winged-money picture). Each id is unique so several can share a page.
function Defs({ k }) {
  return (
    <defs>
      <linearGradient id={k + "n"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFB3A7" /><stop offset="1" stopColor="#E0453A" /></linearGradient>
      <linearGradient id={k + "g"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE68A" /><stop offset="0.55" stopColor="#D4AF37" /><stop offset="1" stopColor="#A9801B" /></linearGradient>
      <linearGradient id={k + "b"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8FD8FF" /><stop offset="1" stopColor="#2B8FD6" /></linearGradient>
      <linearGradient id={k + "d"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1F4A93" /><stop offset="1" stopColor="#0B1F45" /></linearGradient>
      <linearGradient id={k + "w"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#E7E1F0" /></linearGradient>
    </defs>
  );
}
function Note({ k, x = 8, y = 20, w = 44, h = 26, r = 0 }) {
  return (
    <g transform={`rotate(${r} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x} y={y} width={w} height={h} rx="4" fill={`url(#${k}n)`} stroke="#B8322A" strokeWidth="1.2" />
      <rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} rx="2.5" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1" />
      <circle cx={x + w / 2} cy={y + h / 2} r="6" fill={`url(#${k}g)`} stroke="#A9801B" strokeWidth="0.8" />
      <path d={`M${x + 8} ${y + h - 6}h8M${x + w - 16} ${y + 6}h8`} stroke="#fff" strokeOpacity="0.8" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}
function Badge({ k, cx, cy, down }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r="12" fill={`url(#${k}b)`} stroke="#fff" strokeWidth="2" />
      <path d={down ? `M${cx} ${cy - 6}v11M${cx - 5} ${cy}l5 6 5-6` : `M${cx} ${cy + 6}v-11M${cx - 5} ${cy}l5-6 5 6`} stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  );
}
const SPARK = (x, y, s = 1) => <path d={`M${x} ${y - 5 * s}l${1.3 * s} ${3.7 * s} ${3.7 * s} ${1.3 * s}-${3.7 * s} ${1.3 * s}-${1.3 * s} ${3.7 * s}-${1.3 * s}-${3.7 * s}-${3.7 * s}-${1.3 * s} ${3.7 * s}-${1.3 * s}z`} fill="#FFD84D" />;
const ICONS = {
  send: (k) => (<><Defs k={k} /><Note k={k} x={6} y={24} r={-8} />{SPARK(56, 10)}<Badge k={k} cx={46} cy={20} /></>),
  out: (k) => (<><Defs k={k} /><Note k={k} x={6} y={14} r={6} />{SPARK(10, 54, 0.8)}<Badge k={k} cx={46} cy={46} down /></>),
  in: (k) => (<><Defs k={k} />
    <rect x="20" y="22" width="26" height="40" rx="5" fill={`url(#${k}d)`} stroke="#0B1F45" strokeWidth="1.2" />
    <rect x="23" y="27" width="20" height="28" rx="2" fill={`url(#${k}b)`} />
    <circle cx="33" cy="58.5" r="1.6" fill="#8FD8FF" />
    <Note k={k} x={12} y={4} w={34} h={20} r={-6} />
    <path d="M52 30v14M47 39l5 6 5-6" stroke="#D4AF37" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />{SPARK(10, 40, 0.8)}</>),
  bill: (k) => (<><Defs k={k} />
    <path d="M14 6h36v52l-6-4-6 4-6-4-6 4-6-4-6 4z" fill={`url(#${k}w)`} stroke="#9AA6C0" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M21 17h22M21 25h22M21 33h14" stroke="#2B8FD6" strokeWidth="3" strokeLinecap="round" />
    <circle cx="44" cy="43" r="11" fill={`url(#${k}g)`} stroke="#fff" strokeWidth="2" />
    <path d="M38.5 43l4 4 7-8" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />{SPARK(10, 14, 0.8)}</>),
  air: (k) => (<><Defs k={k} />
    <rect x="6" y="14" width="52" height="36" rx="7" fill={`url(#${k}d)`} stroke="#0B1F45" strokeWidth="1.2" />
    <rect x="6" y="14" width="52" height="10" rx="7" fill="#fff" fillOpacity="0.12" />
    <rect x="16" y="34" width="6" height="9" rx="1.5" fill={`url(#${k}g)`} />
    <rect x="25" y="29" width="6" height="14" rx="1.5" fill={`url(#${k}g)`} />
    <rect x="34" y="24" width="6" height="19" rx="1.5" fill={`url(#${k}g)`} />
    <rect x="43" y="19" width="6" height="24" rx="1.5" fill={`url(#${k}g)`} />
    <circle cx="50" cy="48" r="10" fill={`url(#${k}b)`} stroke="#fff" strokeWidth="2" />
    <path d="M50 43v10M45 48h10" stroke="#fff" strokeWidth="3" strokeLinecap="round" />{SPARK(54, 10, 0.8)}</>),
  bank: (k) => (<><Defs k={k} />
    <path d="M32 6L6 22h52z" fill={`url(#${k}g)`} stroke="#A9801B" strokeWidth="1.2" strokeLinejoin="round" />
    <circle cx="32" cy="17" r="3" fill="#fff" fillOpacity="0.85" />
    <rect x="10" y="25" width="44" height="4" rx="1.5" fill={`url(#${k}w)`} stroke="#9AA6C0" strokeWidth="1" />
    {[14, 24.5, 35, 45.5].map((x) => <rect key={x} x={x} y="31" width="5" height="19" rx="1.5" fill={`url(#${k}w)`} stroke="#9AA6C0" strokeWidth="1" />)}
    <rect x="7" y="52" width="50" height="6" rx="2" fill={`url(#${k}d)`} />{SPARK(57, 8, 0.8)}</>),
};
function SvcIcon({ id, size = 48 }) {
  const k = "wk" + id;
  return <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false" style={{ display: "block", margin: "0 auto" }}>{ICONS[id](k)}</svg>;
}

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
              <SvcIcon id={ic} size={52} />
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
