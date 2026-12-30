import { useEffect,useState } from "react";
import { useLang } from "../lang/LanguageContext";
import { useFunCfg } from "../lib/funCfg";
import { isShowing } from "../lib/storefrontActions";
export default function TonightBanner({go}) {
  const {lang}=useLang(),sw=lang==="sw",cfg=useFunCfg();
  const [rows,setRows]=useState([]);
  useEffect(()=>{let dead=false;async function load(){
    try{const {supabase}=await import("../lib/supabase");if(!supabase)return;
      const now=new Date().toISOString(), from=new Date(Date.now()-4*3600e3).toISOString(), to=new Date(Date.now()+7*86400e3).toISOString();
      let q=await supabase.from("entertainment_items").select("id,title,starts_at,kind,active,coming_soon,showing_until").eq("active",true).in("kind",["sports","other"]).or("showing_until.gt."+now+",and(starts_at.gte."+from+",starts_at.lte."+to+")").order("starts_at").limit(100);
      if(q.error)q=await supabase.from("entertainment_items").select("id,title,starts_at,kind,active,coming_soon").eq("active",true).in("kind",["sports","other"]).gte("starts_at",from).lte("starts_at",to).order("starts_at").limit(100);
      if(!dead)setRows(q.error?[]:q.data||[]);
    }catch{if(!dead)setRows([])}
  }load();const timer=setInterval(load,30000);window.addEventListener("focus",load);return()=>{dead=true;clearInterval(timer);window.removeEventListener("focus",load)}},[]);
  if(!cfg.tab)return null;
  const eligible=rows.filter(r=>r.kind==="sports"?cfg.sports:cfg.other);
  const live=cfg.banner?eligible.filter(r=>isShowing(r)):[];
  const next=cfg.banner?eligible.find(r=>!r.coming_soon&&Date.parse(r.starts_at)>Date.now()):null;
  return <button type="button" className="sf-entertainment" onClick={go}><span><small>{live.length?(sw?"🔴 LIVE SASA · TV MGAHAWANI":"🔴 SHOWING NOW · RESTAURANT TV"):(sw?"BURUDANI · TV, PLAYSTATION, WI-FI":"ENTERTAINMENT · TV, PLAYSTATION, WI-FI")}</small><strong>{live.length?live.map(r=>r.title).join(" · "):next?next.title:(sw?"Burudani":"Entertainment")}</strong><span>{live.length?(sw?"Gusa kwa ratiba na burudani":"Tap for games and entertainment"):next?(sw?"Ratiba ijayo · ":"Scheduled · ")+new Date(next.starts_at).toLocaleString(sw?"sw-TZ":"en-GB",{timeZone:"Africa/Dar_es_Salaam",weekday:"short",hour:"2-digit",minute:"2-digit"}):(sw?"Angalia ratiba na michezo":"Explore games and schedule")}</span></span><i className="ti ti-arrow-right" aria-hidden="true"/></button>;
}
