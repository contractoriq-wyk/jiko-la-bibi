import { useEffect, useRef, useState } from "react";
import { business } from "../data/businessConfig";
import { useLang } from "../lang/LanguageContext";
import { loadDelivery } from "../lib/delivery";
import { waLink, darDay } from "../lib/storefrontActions";
import { SERVICE_KEY } from "./Showcase";

export default function ServiceBar({goMenu}) {
  const {lang}=useLang(), sw=lang==="sw";
  const L=(a,b)=>sw?a:b;
  const [selected,setSelected]=useState(null), [dl,setDl]=useState(null);
  const ref=useRef(null);
  const [booking,setBooking]=useState({name:"",date:"",time:"",guests:"",notes:""});
  useEffect(()=>{let active=true;loadDelivery().then(d=>{if(active)setDl(d)});return()=>{active=false}},[]);
  useEffect(()=>{const el=ref.current;if(!el)return;if(selected&&!el.open)el.showModal();else if(!selected&&el.open)el.close()},[selected]);
  const close=()=>setSelected(null);
  const all=[
    {key:"pickup",name:L("Kuchukua","Pickup"),icon:"🥡",sub:L("Agiza mapema","Order ahead")},
    {key:"delivery",name:L("Kuletewa","Delivery"),icon:"🛵",sub:L("Ndani ya mita 100","Within 100 m")},
    {key:"dinein",name:L("Kula Hapa","Dine in"),icon:"🍽️",sub:L("Karibu mgahawani","Visit us")},
    {key:"events",name:L("Sherehe","Events"),icon:"🎉",sub:L("Omba tarehe","Request a date")}
  ].filter(x=>business.services[x.key]);
  const svc=all.find(x=>x.key===selected);
  const order=(type)=>{try{localStorage.setItem(SERVICE_KEY,type)}catch{/* unavailable */}close();goMenu?.()};
  const link=(text,msg)=> <a className="sf-action" href={waLink(msg)} target="_blank" rel="noopener noreferrer"><i className="ti ti-brand-whatsapp" aria-hidden="true"/> {text}</a>;
  const change=(k,v)=>setBooking(b=>({...b,[k]:v}));
  const valid=booking.name.trim()&&booking.date>=darDay()&&booking.time&&Date.parse(booking.date+"T"+booking.time+":00+03:00")>Date.now()&&Number.isInteger(+booking.guests)&&+booking.guests>0&&+booking.guests<=500;
  return <>
    <div className="sf-service-grid">{all.map(x=><button type="button" key={x.key} onClick={()=>setSelected(x.key)}><span className="sf-service-icon" aria-hidden="true">{x.icon}</span><strong>{x.name}</strong><small>{x.sub}</small><i className="ti ti-chevron-right" aria-hidden="true"/></button>)}</div>
    <dialog ref={ref} className="sf-service-dialog" onCancel={close} onClose={close} onClick={e=>{if(e.target===e.currentTarget)close()}} aria-label={svc?.name||L("Huduma","Services")}>
      {svc&&<div className="sf-dialog-content"><header><h2>{svc.icon} {svc.name}</h2><button type="button" onClick={close} aria-label={L("Funga","Close")}>✕</button></header>
        {selected==="pickup"&&<><p>{L("Agiza chakula chako mapema kupitia WhatsApp au menyu. Tutasema lini kiko tayari ili ukichukue bila kusubiri.","Order ahead through WhatsApp or our menu. We'll confirm when your food is ready so you can collect it on the go.")}</p><button className="sf-action" onClick={()=>order("pickup")}>{L("Fungua menyu","Open menu")}</button>{link(L("Agiza WhatsApp","Order on WhatsApp"),"Habari Jiko La Bibi JJJ, naomba kuagiza chakula cha kuchukua. / I'd like to order for pickup.")}</>}
        {selected==="delivery"&&<><p>{L("Tunaleta sahani yako ndani ya mita 100 kutoka mgahawani. Ada ya sasa/iliyopangwa:","We bring your meal within 100 metres of the restaurant. Current/planned fee:")} <b>TSh {(dl?.localFee??1000).toLocaleString("en-US")}</b>.</p><p>{L("Ada inaweza kubadilika. Tuma mahali ulipo ili tuthibitishe umbali, upatikanaji na bei.","Fee is subject to change. Send your location so we can confirm distance, availability and price.")}</p>{dl?.ready&&dl.on&&<button className="sf-action" onClick={()=>order("delivery")}>{L("Agiza kuletewa","Order delivery")}</button>}{dl?.ready&&!dl.on&&<p>{L("Huduma imesitishwa kwa sasa.","Delivery is currently paused.")}</p>}{link(L("Uliza WhatsApp","Ask on WhatsApp"),"Habari Jiko La Bibi JJJ, naomba kuletewa chakula ndani ya mita 100. Tafadhali thibitisha eneo na ada. / Please confirm local delivery.")}</>}
        {selected==="dinein"&&<><p>{L("Karibu Jiko La Bibi JJJ, Goba Njia Nne. Furahia chakula chetu na burudani.","Visit Jiko La Bibi JJJ, Goba Njia Nne. Enjoy our food and entertainment.")}</p><p>{sw?business.hours_sw:business.hours_en}</p><a className="sf-action" href={business.mapsLink} target="_blank" rel="noopener noreferrer">{L("Maelekezo","Directions")}</a><button className="sf-action" onClick={()=>{close();goMenu?.()}}>{L("Angalia menyu","View menu")}</button></>}
        {selected==="events"&&<form className="sf-book-form" onSubmit={e=>{e.preventDefault();if(!valid)return;const msg="Habari Jiko La Bibi JJJ, naomba nafasi ya sherehe / Event booking request\nJina / Name: "+booking.name.trim()+"\nTarehe / Date: "+booking.date+"\nSaa / Time (Dar): "+booking.time+"\nWageni / Guests: "+booking.guests+"\nMaelezo / Notes: "+booking.notes.trim()+"\nTafadhali thibitisha upatikanaji / Please confirm availability.";window.open(waLink(msg),"_blank","noopener,noreferrer")}}>
          <p>{L("Chagua tarehe na saa. Ombi linatumwa kwa WhatsApp; nafasi haijathibitishwa hadi tupokee majibu.","Choose a date and time. Send your request on WhatsApp; booking is not confirmed until we reply.")}</p>
          <label>{L("Jina","Name")}<input required maxLength={100} value={booking.name} onChange={e=>change("name",e.target.value)}/></label>
          <label>{L("Tarehe","Date")}<input type="date" required min={darDay()} value={booking.date} onChange={e=>change("date",e.target.value)}/></label>
          <label>{L("Saa (Dar es Salaam)","Time (Dar es Salaam)")}<input type="time" required value={booking.time} onChange={e=>change("time",e.target.value)}/></label>
          <label>{L("Idadi ya wageni","Guests")}<input type="number" min="1" max="500" required value={booking.guests} onChange={e=>change("guests",e.target.value)}/></label>
          <label>{L("Maelezo","Notes")}<textarea maxLength={500} value={booking.notes} onChange={e=>change("notes",e.target.value)}/></label>
          <button type="submit" disabled={!valid} className="sf-action">{L("Tuma ombi WhatsApp","Send request on WhatsApp")}</button>
        </form>}
      </div>}
    </dialog>
  </>;
}
