// V148: only presentation settings; orders, inventory, prices and admin data are not touched.
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
export const SECTIONS = [
  ["banner","Bango la mgahawa","Restaurant banner"],
  ["showcase","Picha ya chakula","Food showcase"],
  ["countdown","Saa inayohesabu","Live countdown"],
  ["order","Agiza chakula","Order food"],
  ["entertainment","Burudani","Entertainment"],
  ["services","Huduma na Wakala","Services and Wakala"],
  ["favorites","Vipendwa","Daily favorites"],
  ["community","Agiza tena na maoni","Order again and reviews"],
];
export const NAV_ITEMS = [
  {key:"home",icon:"ti-home",sw:"Nyumbani",en:"Home"},
  {key:"menu",icon:"ti-tools-kitchen-2",sw:"Menyu",en:"Menu"},
  {key:"cart",icon:"ti-shopping-bag",sw:"Oda",en:"Bag"},
  {key:"fun",icon:"ti-confetti",sw:"Burudani",en:"Fun"},
  {key:"rewards",icon:"ti-gift",sw:"Zawadi",en:"Rewards"},
];
export const THEMES = {
  signature:{name:"Signature",navy:"#091d3b",bg:"#08182f",panel:"#102743",gold:"#d4af37",line:"#354963"},
  amethyst:{name:"Amethyst",navy:"#281842",bg:"#1c132e",panel:"#38294e",gold:"#d8b7ff",line:"#634b7f"},
  ocean:{name:"Ocean",navy:"#09334d",bg:"#07283c",panel:"#13435b",gold:"#78d8f2",line:"#396b81"},
  emerald:{name:"Emerald",navy:"#103e35",bg:"#092b26",panel:"#17463d",gold:"#e4c66b",line:"#436b5e"},
};
const ids=SECTIONS.map(s=>s[0]), navIds=NAV_ITEMS.map(s=>s.key);
export const DEFAULT_DESIGN = Object.freeze({
  sections:ids, hidden:[], nav:navIds, clock:"beside", clockSize:"standard",
  theme:"signature",font:"serif",banner:"",
  headlineSw:"Ladha ya",headlineEn:"A taste of",accentSw:"nyumbani.",accentEn:"home.",
  descriptionSw:"Wali, ugali, pilau na zaidi.",descriptionEn:"Rice, ugali, pilau and more.",
  orderSw:"Agiza chakula - chukua mgahawani",orderEn:"Order food - pickup",
});
const order=(v,all)=>[...new Set([...(Array.isArray(v)?v.filter(x=>all.includes(x)):[]),...all])];
const choice=(v,all,d)=>all.includes(v)?v:d;
const safeText=(v,d,max)=>typeof v==="string"&&v.trim()?v.trim().slice(0,max):d;
export function bannerUrl(value) {
  if(typeof value!=="string"||value.length>600)return "";
  try {
    const url=new URL(value);
    const host=url.hostname;
    const configured=supabase?.supabaseUrl;
    const matches=!!configured&&new URL(configured).origin===url.origin;
    if(url.protocol==="https:"&&(matches||host.endsWith(".supabase.co"))&&!url.username&&!url.password&&url.pathname.startsWith("/storage/v1/object/public/menu-photos/")&&!url.search&&!url.hash)return url.href;
  }catch { /* invalid */ }
  return "";
}
const restaurantText=(v,d,max)=>safeText(v,d,max).replace(/\bdukani\b/gi,m=>m[0]===m[0].toUpperCase()?"Mgahawani":"mgahawani").replace(/\bduka\b/gi,m=>m[0]===m[0].toUpperCase()?"Mgahawa":"mgahawa").slice(0,max);
export function normalizeDesign(input) {
  const x=input&&typeof input==="object"?input:{};
  return {
    sections:order(JSON.stringify(x.sections)===JSON.stringify(["banner","showcase","countdown","order","entertainment","favorites","services"])?ids:x.sections,ids),
    hidden:[...new Set(Array.isArray(x.hidden)?x.hidden.filter(k=>ids.includes(k)):[])],
    nav:order(x.nav,navIds),clock:choice(x.clock,["beside","below","separate"],"beside"),
    clockSize:choice(x.clockSize,["compact","standard","large"],"standard"),
    theme:choice(x.theme,Object.keys(THEMES),"signature"),font:choice(x.font,["serif","sans","classic"],"serif"),
    banner:bannerUrl(x.banner),
    headlineSw:restaurantText(x.headlineSw,DEFAULT_DESIGN.headlineSw,42),headlineEn:safeText(x.headlineEn,DEFAULT_DESIGN.headlineEn,42),
    accentSw:restaurantText(x.accentSw,DEFAULT_DESIGN.accentSw,42),accentEn:safeText(x.accentEn,DEFAULT_DESIGN.accentEn,42),
    descriptionSw:restaurantText(x.descriptionSw,DEFAULT_DESIGN.descriptionSw,110),descriptionEn:safeText(x.descriptionEn,DEFAULT_DESIGN.descriptionEn,110),
    orderSw:restaurantText(x.orderSw,DEFAULT_DESIGN.orderSw,60),orderEn:safeText(x.orderEn,DEFAULT_DESIGN.orderEn,60),
  };
}
export const defaultDesign=()=>normalizeDesign(DEFAULT_DESIGN);
export const sameDesign=(a,b)=>JSON.stringify(normalizeDesign(a))===JSON.stringify(normalizeDesign(b));
export function moveEntry(list,from,to) {
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=list.length||to>=list.length)return [...list];
  const arr=[...list];arr.splice(to,0,arr.splice(from,1)[0]);return arr;
}
export function clockPlacement(d) {
  return d.hidden.includes("showcase")?"separate":d.clock;
}
export function designStyle(d) {
  const t=THEMES[d.theme]||THEMES.signature;
  return {"--sig-navy":t.navy,"--sig-midnight":t.bg,"--sig-gold":t.gold,"--sig-line":t.line,"--sig-panel":t.panel,
    "--sig-serif":d.font==="sans"?"system-ui,sans-serif":d.font==="classic"?"'Times New Roman',serif":"Georgia,'Times New Roman',serif"};
}
export function designNav(design,fun=true){return normalizeDesign(design).nav.map(k=>NAV_ITEMS.find(i=>i.key===k)).filter(i=>i.key!=="fun"||fun);}
export async function readDesign() {
  if(!supabase)throw new Error("Supabase not configured");
  const {data,error}=await supabase.from("storefront_design").select("published,previous,revision,updated_at").eq("id","main").maybeSingle();
  if(error)throw error;
  if(!data||!Number.isSafeInteger(data.revision))throw new Error("Missing storefront design row");
  return {...data,published:normalizeDesign(data.published),previous:data.previous?normalizeDesign(data.previous):null};
}
export async function writeDesign(d,revision) {
  if(!supabase)throw new Error("Supabase not configured");
  // This project verifies the owner with the same is_admin() check its edge functions use (my_role() is not installed here).
  const {data:isOwner,error:roleError}=await supabase.rpc("is_admin");
  if(roleError||isOwner!==true)throw new Error("Owner permission not verified; publishing blocked.");
  const {data,error}=await supabase.from("storefront_design").update({published:normalizeDesign(d)})
    .eq("id","main").eq("revision",revision).select("published,previous,revision,updated_at").maybeSingle();
  if(error)throw error;
  if(!data)throw new Error("Layout changed on another device. Reload before publishing.");
  return {...data,published:normalizeDesign(data.published),previous:data.previous?normalizeDesign(data.previous):null};
}
const CACHE="jiko-storefront-published-v148";
export function usePublishedDesign(enabled=true) {
  const [design,setDesign]=useState(()=>{try{return normalizeDesign(JSON.parse(localStorage.getItem(CACHE)||"null"));}catch{return defaultDesign();}});
  useEffect(()=>{
    if(!enabled)return;
    let live=true,serial=0;
    async function pull(){
      const n=++serial;
      try{
        const row=await readDesign();
        if(!live||n!==serial)return;
        setDesign(row.published);
        try{localStorage.setItem(CACHE,JSON.stringify(row.published));}catch{/* browsing storage unavailable */}
      }catch{/* offline or migration not installed: retain last published or default */}
    }
    pull();
    const refresh=()=>{if(document.visibilityState==="visible")pull();};
    const timer=setInterval(refresh,60000);
    window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
    return()=>{live=false;clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
  },[enabled]);
  return design;
}
