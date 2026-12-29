import { useRef, useEffect } from "react";
import { business } from "../data/businessConfig";
import { useLang } from "../lang/LanguageContext";
import { useCart } from "../cart/CartContext";
import { useFunCfg } from "../lib/funCfg";
import { CartIcon } from "./Icons";

export default function Header({ page, go, onCartClick, onMenuClick }) {
  const { lang, toggle } = useLang();
  const { count } = useCart();
  const cfg = useFunCfg();
  const sw = lang === "sw";
  const topTimer = useRef(null);
  useEffect(() => () => clearTimeout(topTimer.current), []);
  const logoTap = e => {
    e.preventDefault();
    clearTimeout(topTimer.current);
    topTimer.current = setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 800);
  };
  const nav = [["home", "Nyumbani", "Home"], ["menu", "Menyu", "Menu"], ...(cfg.tab ? [["fun", "Burudani", "Entertainment"]] : []), ["rewards", "Zawadi", "Rewards"]];
  return (
    <header className="sig-header">
      <div className="sig-header-inner">
        <a href="#top" onClick={logoTap} className="sig-brand" draggable="false">
          <img src="/logo-192.png" alt="Jiko La BiBi JJJ" width={46} height={46}
            onError={e => { if (!e.currentTarget.src.endsWith("/logo.png")) e.currentTarget.src = "/logo.png"; else e.currentTarget.style.display = "none"; }} />
          <span className="sig-brand-name"><strong>{business.shortName}</strong><small>UNYAMWEZINI</small></span>
        </a>
        <nav className="sig-desktop-nav" aria-label={sw ? "Menyu kuu" : "Main navigation"}>
          {nav.map(([key, s, en]) => <button key={key} onClick={() => go(key)} aria-current={page === key ? "page" : undefined}>{sw ? s : en}</button>)}
        </nav>
        <div className="sig-header-actions">
          <button className="sig-lang" onClick={toggle} aria-label={sw ? "Switch to English" : "Badilisha kwenda Kiswahili"}><span className={sw ? "current" : ""}>SW</span><span aria-hidden="true"> / </span><span className={!sw ? "current" : ""}>EN</span></button>
          <button className="sig-header-cart" onClick={onCartClick} aria-label={sw ? "Fungua oda" : "Open cart"}><span>{sw ? "Oda" : "Bag"}</span><CartIcon />{count > 0 && <b>{count}</b>}</button>
          <button className="sig-hamburger" onClick={onMenuClick} aria-label={sw ? "Fungua menyu kuu" : "Open main menu"}><i className="ti ti-menu-2" aria-hidden="true" /></button>
        </div>
      </div>
    </header>
  );
}
