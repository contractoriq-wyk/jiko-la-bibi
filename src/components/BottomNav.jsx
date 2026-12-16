import { useFunCfg } from "../lib/funCfg";
const GOLD  = "#D4AF37";
const NAVY2 = "#06132E";

const NAV = [
  { key:"home",    icon:"ti-home",  sw:"Nyumbani" },
  { key:"menu",    icon:"ti-flame", sw:"Menyu"    },
  { key:"fun",     icon:"ti-confetti", sw:"Burudani" },
  { key:"rewards", icon:"ti-gift",  sw:"Zawadi"   },
];

export default function BottomNav({ page, setPage, onCartClick, cartCount }) {
  const cfg = useFunCfg();
  const items = NAV.filter((i) => i.key !== "fun" || cfg.tab);
  return (
    <>
    <style>{"@media (min-width:900px){.jlb-bnav{left:50%!important;right:auto!important;transform:translateX(-50%);width:min(560px,92vw);bottom:18px!important;box-shadow:0 10px 30px rgba(0,0,0,.35);border:2px solid #D4AF37!important;border-radius:20px;overflow:hidden}}"}</style>
    <div className="jlb-bnav" role="navigation" aria-label="Menyu kuu / Main" style={{
      position:"fixed", bottom:0, left:0, right:0, zIndex:50,
      background:NAVY2, borderTop:`2px solid ${GOLD}`,
      display:"flex", height:"65px",
      boxShadow:"0 -4px 20px rgba(6,19,46,0.35)",
    }}>
      {items.map(item => {
        const active = page === item.key;
        return (
          <button key={item.key} onClick={() => setPage(item.key)} style={{
            flex:1, display:"flex", flexDirection:"column",
            alignItems:"center", justifyContent:"center", gap:"2px",
            background:"none", border:"none", cursor:"pointer",
            color: active ? GOLD : "rgba(253,245,228,0.74)",
            transition:"color 0.2s", position:"relative",
          }}>
            {active && (
              <div style={{
                position:"absolute", top:0,
                width:"32px", height:"3px",
                background:GOLD, borderRadius:"0 0 3px 3px",
              }} />
            )}
            <i className={`ti ${item.icon}`} style={{ fontSize:"20px" }} aria-hidden="true" />
            <span style={{ fontSize:"10.5px", fontFamily:"sans-serif", fontWeight:active?700:400, letterSpacing:"0.3px" }}>
              {item.sw}
            </span>
          </button>
        );
      })}

      {/* Cart */}
      <button onClick={onCartClick} style={{
        flex:1, display:"flex", flexDirection:"column",
        alignItems:"center", justifyContent:"center", gap:"2px",
        background:"none", border:"none", cursor:"pointer",
        color:"rgba(253,245,228,0.74)", position:"relative",
      }}>
        <i className="ti ti-shopping-bag" style={{ fontSize:"20px" }} aria-hidden="true" />
        <span style={{ fontSize:"10.5px", fontFamily:"sans-serif" }}>Oda / Bag</span>
        {cartCount > 0 && (
          <span style={{
            position:"absolute", top:"8px", left:"54%",
            background:GOLD, color:"#06132E",
            borderRadius:"50%", width:"17px", height:"17px",
            fontSize:"9px", fontWeight:900,
            display:"flex", alignItems:"center", justifyContent:"center",
          }}>
            {cartCount}
          </span>
        )}
      </button>
    </div>
    </>
  );
}
