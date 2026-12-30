import { useFunCfg } from "../lib/funCfg";
import { useLang } from "../lang/LanguageContext";
import { designNav } from "../lib/storefrontDesign";
export default function BottomNav({ page, setPage, onCartClick, cartCount, design }) {
  const cfg = useFunCfg();
  const { lang } = useLang();
  const sw = lang === "sw";
  return <nav className="jlb-bnav sig-bottom" aria-label={sw ? "Menyu kuu" : "Main navigation"}>
    {designNav(design,cfg.tab).map(item=>item.key==="cart" ?
      <button key="cart" className="sf-nav-cart" onClick={onCartClick} aria-label={item[lang]+" ("+cartCount+")"}>
        <span className="sig-nav-icon"><i className={"ti "+item.icon} aria-hidden="true"/>{cartCount>0&&<b>{cartCount}</b>}</span><span>{item[lang]}</span>
      </button> :
      <button key={item.key} aria-current={page===item.key?"page":undefined} onClick={()=>setPage(item.key)}>
        <span className="sig-nav-icon"><i className={"ti "+item.icon} aria-hidden="true"/></span><span>{item[lang]}</span>
      </button>)}
  </nav>;
}
