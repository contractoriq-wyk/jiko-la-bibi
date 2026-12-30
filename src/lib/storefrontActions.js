import { business } from "../data/businessConfig";
export const waLink = text => "https://wa.me/"+business.whatsapp+"?text="+encodeURIComponent(text);
export const darDay = (date=new Date()) => new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Dar_es_Salaam",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
export const isShowing = (item,now=Date.now()) => !!(item?.active && !item.coming_soon && item.kind==="sports" && Date.parse(item.showing_until)>now);
export const LOCAL_ZONE = "Ndani ya mita 100 / Within 100 m";
export const localFee = value => Number.isInteger(Number(value)) && value!==null && value!=="" && Number(value)>=0 && Number(value)<=100000 ? Number(value) : 1000;
