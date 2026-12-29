import { useFunCfg } from "../lib/funCfg";
import { useLang } from "../lang/LanguageContext";
const NAV = [
  { key:"home", icon:"ti-home", sw:"Nyumbani", en:"Home" },
  { key:"menu", icon:"ti-tools-kitchen-2", sw:"Menyu", en:"Menu" },
  { key:"fun", icon:"ti-confetti", sw:"Burudani", en:"Fun" },
  { key:"rewards", icon:"ti-gift", sw:"Zawadi", en:"Rewards" },
];
export default function BottomNav({ page, setPage, onCartClick, cartCount }) {
  const cfg = useFunCfg();
  const { lang } = useLang();
  const sw = lang === "sw";
  const items = NAV.filter(i => i.key !== "fun" || cfg.tab);
  return (
    <nav className="jlb-bnav sig-bottom" aria-label={sw ? "Menyu kuu" : "Main navigation"}>
      {items.map(item => <button key={item.key} aria-current={page === item.key ? "page" : undefined} onClick={() => setPage(item.key)}>
        <span className="sig-nav-icon"><i className={"ti " + item.icon} aria-hidden="true" /></span><span>{item[lang]}</span>
      </button>)}
      <button onClick={onCartClick} aria-label={(sw ? "Oda" : "Bag") + " (" + cartCount + ")"}>
        <span className="sig-nav-icon"><i className="ti ti-shopping-bag" aria-hidden="true" />{cartCount > 0 && <b>{cartCount}</b>}</span><span>{sw ? "Oda" : "Bag"}</span>
      </button>
    </nav>
  );
}
