import { useEffect, useState, useRef } from "react";
import { useLang } from "../lang/LanguageContext";
import { useCart } from "../cart/CartContext";
import { formatMoney } from "../utils/order";
import { CloseIcon, PlusIcon, MinusIcon, CartIcon } from "./Icons";
import useEscape from "./useEscape";

export default function ItemModal({ item, onClose }) {
  const { lang, t } = useLang();
  const { addLine } = useCart();
  const sw = lang === "sw";
  useEscape(onClose);
  const [sizeIdx, setSizeIdx] = useState(0);
  const [choiceIdx, setChoiceIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const closeRef = useRef(null);
  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => { setSizeIdx(0); setChoiceIdx(0); setQty(1); }, [item]);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);
  if (!item) return null;
  const unitPrice = item.sizes ? item.sizes[sizeIdx]?.price : item.price;
  function confirm() {
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return;
    const line = { itemId:item.id, name:item.name, unitPrice, qty };
    if (item.sizes) { line.sizeId=String(sizeIdx); line.sizeLabel=item.sizes[sizeIdx].label; }
    if (item.choices) { line.choiceId=String(choiceIdx); line.choiceLabel=item.choices[choiceIdx]; }
    addLine(line); onClose();
  }
  return <div className="sig-item-overlay" onClick={onClose}>
    <section className="sig-item-dialog" role="dialog" aria-modal="true" aria-label={item.name[lang]} onClick={e => e.stopPropagation()}>
      <div className="sig-item-top"><button ref={closeRef} onClick={onClose} aria-label={sw ? "Rudi kwenye menyu" : "Back to menu"}><i className="ti ti-arrow-left" aria-hidden="true" />{sw ? "Rudi kwenye menyu" : "Back to menu"}</button><button onClick={onClose} aria-label={sw ? "Funga" : "Close"}><CloseIcon /></button></div>
      <div className="sig-item-body">
        {item.photo && <div className="sig-item-photo"><span aria-hidden="true">{item.emoji || "🍽️"}</span><img src={item.photo} alt="" onError={e=>{e.currentTarget.hidden=true;}} /></div>}
        <h2>{item.name[lang]}</h2><p className="sig-item-alt">{item.name[sw ? "en" : "sw"]}</p>
        {item.sizes && <fieldset className="sig-options"><legend>{t("chooseSize")}</legend><div className="sig-size-grid">{item.sizes.map((s,i)=><button type="button" key={i} onClick={()=>setSizeIdx(i)} aria-pressed={sizeIdx===i}><strong>{s.label[lang]}</strong><span>{formatMoney(s.price)}</span></button>)}</div></fieldset>}
        {item.choices && <fieldset className="sig-options"><legend>{t("chooseOption")}</legend><div className="sig-choice-grid">{item.choices.map((c,i)=><button type="button" key={i} aria-pressed={choiceIdx===i} onClick={()=>setChoiceIdx(i)}>{c[lang]}</button>)}</div></fieldset>}
        <div className="sig-quantity"><strong>{t("quantity")}</strong><div><button disabled={qty<=1} aria-label={sw ? "Punguza" : "Decrease"} onClick={()=>setQty(q=>Math.max(1,q-1))}><MinusIcon /></button><span aria-live="polite">{qty}</span><button aria-label={sw ? "Ongeza" : "Increase"} onClick={()=>setQty(q=>q+1)}><PlusIcon /></button></div></div>
      </div>
      <div className="sig-item-confirm"><div><span>{sw ? "Jumla" : "Total"}</span><strong>{formatMoney(unitPrice*qty)}</strong></div><button className="sig-primary" disabled={!Number.isFinite(unitPrice)} onClick={confirm}><span>{t("add")} · {formatMoney(unitPrice*qty)}</span><CartIcon /></button></div>
    </section>
  </div>;
}
