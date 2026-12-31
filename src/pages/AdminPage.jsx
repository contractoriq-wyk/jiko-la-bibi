import {financeTotals,costGroups as costGroups138,expenseGroup as costGroup138,isInventoryPurchase,saleCost,unitCostForSale,attachSaleCosts,FINANCE_FORMULA} from "../lib/financeIntegrity";
import { shortName } from "../lib/namePrivacy";
import { useState, useMemo, useEffect, useContext, createContext, useRef, Children, Fragment, Component } from "react";
import { createPortal } from "react-dom";
import { menu, sections } from "../data/menu";
import ItemAvailability from "../components/ItemAvailability";
import { confirmedRow, verifyAdminRole } from "../lib/adminIntegrity";
import { business } from "../data/businessConfig";
import * as SUPA from "../lib/supabase"; // static on purpose: AdminPage is code-split, a dynamic import of the shared client breaks in production builds
import { useAdmin } from "../admin/AdminContext";
import { nextOffer, fmtDay, festivalFor, FESTIVALS, decorList, darISO } from "../lib/festivals";
import { parseDelivery } from "../lib/delivery";
import Kikasha from "../components/Kikasha";
import MusicDJ from "../components/MusicDJ";
import BurudaniAdmin from "../components/BurudaniAdmin";
import OpenClockCard, { OC_CSS } from "../components/OpenClockCard";
import PurchaseManager from "../components/PurchaseManager";
import StorefrontDesigner from "../components/StorefrontDesigner";

/* ═══ THEME SYSTEM ═══ */
const LIGHT = {
  bg:"#F2F5FA", bg2:"#FFFFFF", bg3:"#E8EEF6", bg4:"rgba(11,31,69,0.04)",
  text:"#0B1F45", dim:"rgba(11,31,69,0.76)", dim2:"rgba(11,31,69,0.66)",
  gold:"#7E5A00", gold2:"#D4AF37", gr:"#16691B", rd:"#C62828", bl:"#1565C0", pu:"#7B1FA2",
  border:"rgba(11,31,69,0.12)", cardBg:"#FFFFFF",
  cardShadow:"0 2px 6px rgba(11,31,69,0.04), 0 10px 24px rgba(11,31,69,0.055)",
  cardBorder:"1px solid rgba(11,31,69,0.1)",
  header:"rgba(255,255,255,0.95)", tabBar:"#FFFFFF",
  pinBg:"linear-gradient(135deg,#0B1F45,#1565C0)",
  heroBg:"linear-gradient(135deg,#0B1F45,#1a3a6e)",
  inputBg:"#FFFFFF", inputColor:"#0B1F45", onGold:"#FFFFFF", goldInk:"#7E5A00", onGr:"#FFFFFF", onRd:"#FFFFFF", waInk:"#0B6232",
};
const DARK = {
  bg:"#07111F", bg2:"#0D1B2C", bg3:"#13273F", bg4:"rgba(255,255,255,0.04)",
  text:"#FFFFFF", dim:"rgba(255,255,255,0.74)", dim2:"rgba(255,255,255,0.56)",
  gold:"#D4AF37", gold2:"#FFD700", gr:"#00C851", rd:"#FF3D57", bl:"#5B9BFF", pu:"#CE93D8",
  border:"rgba(212,175,55,0.18)", cardBg:"#101E30",
  cardShadow:"0 2px 10px rgba(0,0,0,0.2), 0 10px 28px rgba(0,0,0,0.19)",
  cardBorder:"1px solid rgba(212,175,55,0.15)",
  header:"rgba(7,20,40,0.97)", tabBar:"rgba(7,20,40,0.95)",
  pinBg:"radial-gradient(ellipse at 30% 20%,#1a0a00,#030B18 60%)",
  heroBg:"linear-gradient(135deg,#0B1F45,#071428)",
  inputBg:"rgba(255,255,255,0.06)", inputColor:"#FFFFFF", onGold:"#1a1200", goldInk:"#7E5A00", onGr:"#04210f", onRd:"#2a0007", waInk:"#4ADE80",
};
const ThemeCtx = createContext({t:LIGHT, dark:false, toggle:()=>{}});
const useT = () => useContext(ThemeCtx);

// V149c Focus candidate: stable mounted panels preserve in-progress forms, filters and scroll targets.
function FocusPanel({children}) { return children; }
function FocusMessage({children}) { const {t}=useT(); return <div style={{padding:"22px 12px",border:"1px dashed "+t.border,borderRadius:12,color:t.dim2,textAlign:"center",fontSize:13}}>{children}</div>; }
function FocusDeck({title,children,toolbar}) {
  const {t}=useT();
  const panels=Children.toArray(children);
  const base="focus-"+title.split(" ")[0].toLowerCase();
  const memKey="jiko-sub-"+base;
  const [selected,setSelected]=useState(()=>{ try{ const v=Number(localStorage.getItem(memKey)); if(Number.isInteger(v)&&v>=0&&v<panels.length) return v; }catch(e){ /* ignore */ } return 0; });
  const buttons=useRef([]);
  const row=useRef(null);
  // Automated tests set window.__jikoSubAll to see every section at once. Real users never have it.
  const showAll=typeof window!=="undefined"&&window.__jikoSubAll===true;
  const cur=selected<panels.length?selected:0;
  function pick(n){ setSelected(n); try{ localStorage.setItem(memKey,String(n)); }catch(e){ /* ignore */ } }
  useEffect(()=>{ const el=row.current&&row.current.querySelector('[aria-selected="true"]'); if(el&&el.scrollIntoView) el.scrollIntoView({block:"nearest",inline:"center"}); },[cur]);
  function navKey(e,i) {
    const k=e.key; let n;
    if(k==="ArrowRight"||k==="ArrowDown")n=(i+1)%panels.length;
    else if(k==="ArrowLeft"||k==="ArrowUp")n=(i+panels.length-1)%panels.length;
    else if(k==="Home")n=0; else if(k==="End")n=panels.length-1; else return;
    e.preventDefault();pick(n);buttons.current[n]?.focus();
  }
  return <div style={{minWidth:0}}>
    {!showAll&&<div ref={row} role="tablist" aria-label={title} style={{display:"flex",gap:6,overflowX:"auto",margin:"0 0 10px",padding:"2px 1px 8px",WebkitOverflowScrolling:"touch",scrollbarWidth:"none"}}>
      {panels.map((p,i)=>{ const on=cur===i; return <button key={p.key} ref={el=>{buttons.current[i]=el;}} type="button" id={base+"-tab-"+i} role="tab" aria-selected={on} aria-controls={base+"-panel-"+i} tabIndex={on?0:-1} onKeyDown={e=>navKey(e,i)} onClick={()=>pick(i)}
        style={{flex:"0 0 auto",minHeight:46,minWidth:76,padding:"5px 13px",borderRadius:14,cursor:"pointer",fontFamily:"sans-serif",lineHeight:1.15,textAlign:"center",border:"1px solid "+(on?t.gold:t.border),background:on?t.gold:t.bg3,color:on?t.onGold:t.text,boxShadow:on?"0 2px 8px "+t.gold+"44":"none"}}>
        <span style={{display:"block",fontSize:13,fontWeight:800,whiteSpace:"nowrap"}}>{p.props.sw}</span>
        <span style={{display:"block",fontSize:10,fontWeight:600,opacity:0.8,whiteSpace:"nowrap"}}>{p.props.en}</span>
      </button>; })}
    </div>}
    {toolbar}
    {panels.map((p,i)=><section key={p.key} role="tabpanel" id={base+"-panel-"+i} aria-labelledby={base+"-tab-"+i} hidden={!showAll&&cur!==i} style={{display:showAll||cur===i?"block":"none",minWidth:0}}>{p.props.children}</section>)}
  </div>;
}

// PRES mirrors Presenter Mode for every money formatter below (set on each render of the Msimamizi root)
let PRES = false;
const MASK = "•••,•••";
const fmt = n => PRES ? "TZS "+MASK : "TZS " + Number(n||0).toLocaleString();
// Presenter Mode: replaces real digits with bullets so demos never reveal actual business numbers
const goalColor = (current, goal, t) => {
  if(!goal || goal<=0) return t.gold;
  const p = current/goal;
  if(p>=0.9) return t.gr;
  if(p>=0.5) return t.gold;
  return t.rd;
};
const pct = (a,b) => b ? Math.min(100,Math.round(a/b*100)) : 0;
const BIZ_TZ="Africa/Dar_es_Salaam", US_TZ="America/New_York"; // restaurant day = Tanzania; clock shown in both
function dateStrET(d = new Date()) { return d.toLocaleDateString("en-CA", { timeZone: BIZ_TZ }); }
// "3:05 PM TZ · 7:05 AM ET"
function dualTime(ts){ try{ const d=new Date(ts); const f=z=>d.toLocaleTimeString("en-US",{timeZone:z,hour:"numeric",minute:"2-digit"}); return f(BIZ_TZ)+" TZ · "+f(US_TZ)+" ET"; }catch{ return ""; } }
const today = () => dateStrET();
// Bump the month number after each future upload (e.g. Agosti 2026 => "V2.6-8").
// Fomu: V{toleo kuu}.{tarakimu ya mwisho ya mwaka}-{namba ya mwezi} · tarehe na saa ya kutengeneza
const tintC=(c,a)=>c.replace(/[\d.]+\)$/,a+")");   // alpha on an rgba() theme colour (hex alpha is invalid on these)
const APP_VERSION = "V4.0-149d · Reliability Edition";

// Only owner-controlled website settings use these helpers. Existing role and
// ledger logic remain in AdminContext. A successful HTTP response without a
// returned row is not a confirmed change.
async function ownerWrite149d(client){
  if(!client || await verifyAdminRole(client)!=="owner") throw new Error("Owner permission not verified");
}
function writeMessage149d(error, setupHint){
  if(["PGRST205","PGRST204","42P01","42703","PGRST202","42883"].includes(String(error?.code))) return setupHint;
  return "Haijathibitishwa / Save not confirmed — refresh before retrying";
}

// Label used for a built-in section in the section dropdown / custom items (e.g. "Vinywaji Baridi / Cold Drinks")
// Ready-made drink sections (always shown in Menyu so items can be added straight into them)
const SEC_BIA = "Bia / Beer / Lager";
const SEC_POMBE = "Pombe Kali / Alcohol & Spirits";
const SEC_SPECIALS = "Bidhaa Mpya / Specials";
// Photo picker: choose a picture from the phone, shrink it, upload to Supabase Storage (bucket "menu-photos"), return its public URL
function PhotoPicker({value,onChange,t}){
  const [busy,setBusy]=useState(false);const [msg,setMsg]=useState("");const inp=useRef(null);
  // Decode any phone picture (JPEG/PNG/WebP, and HEIC where the phone can show it), upright, on a white background
  async function decode(file){
    try{ return await createImageBitmap(file,{imageOrientation:"from-image"}); }catch(e1){}
    try{ return await createImageBitmap(file); }catch(e2){}
    const url=URL.createObjectURL(file);
    try{
      return await new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>res(im); im.onerror=()=>rej(new Error("decode")); im.src=url; });
    } finally { setTimeout(()=>URL.revokeObjectURL(url),30000); }
  }
  const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))]);
  async function pick(e){
    const file=e.target.files&&e.target.files[0]; e.target.value=""; if(!file)return;
    setBusy(true);setMsg("");
    try{
      if(file.size>25*1024*1024) throw new Error("big");
      let bmp; try{ bmp=await decode(file); }catch(x){ throw new Error("decode"); }
      const w0=bmp.width||bmp.naturalWidth, h0=bmp.height||bmp.naturalHeight;
      const max=900,k=Math.min(1,max/Math.max(w0,h0));
      const cv=document.createElement("canvas");cv.width=Math.max(1,Math.round(w0*k));cv.height=Math.max(1,Math.round(h0*k));
      const cx=cv.getContext("2d"); cx.fillStyle="#fff"; cx.fillRect(0,0,cv.width,cv.height);   // transparent PNGs must not turn black
      cx.drawImage(bmp,0,0,cv.width,cv.height); if(bmp.close) bmp.close();
      const blob=await new Promise(r=>cv.toBlob(r,"image/jpeg",0.82));
      if(!blob) throw new Error("encode");
      const {supabase}=await Promise.resolve(SUPA);
      if(!supabase)throw new Error("no-supabase");
      const path="item-"+Date.now()+"-"+Math.random().toString(36).slice(2,7)+".jpg";
      let up=await withTimeout(supabase.storage.from("menu-photos").upload(path,blob,{contentType:"image/jpeg",upsert:false}),45000).catch(x=>({error:x}));
      if(up.error&&String(up.error.message||up.error)==="timeout"){ up=await withTimeout(supabase.storage.from("menu-photos").upload(path,blob,{contentType:"image/jpeg",upsert:true}),45000).catch(x=>({error:x})); }   // one retry on a slow network
      if(up.error)throw up.error;
      const {data}=supabase.storage.from("menu-photos").getPublicUrl(path);
      onChange(data.publicUrl);setMsg("✓ Picha imepakiwa — bonyeza Hifadhi / Save kuiweka. / Uploaded — now tap Save to keep it.");
    }catch(err){
      console.warn("Photo upload failed:",err);
      const m=String((err&&(err.message||err.error||err))||"").toLowerCase();
      const why = /big/.test(m) ? "Picha ni kubwa mno (zaidi ya 25MB) / Picture is too large (over 25MB)"
        : /decode/.test(m) ? "Simu haiwezi kusoma picha hii (labda HEIC). Piga picha tena au chagua JPG/PNG. / This phone cannot read that picture (maybe HEIC) — retake it or pick a JPG/PNG"
        : /encode/.test(m) ? "Picha haikuweza kubanwa, jaribu tena / Could not shrink the picture, try again"
        : /timeout|network|failed to fetch|load failed/.test(m) ? "Mtandao ni dhaifu — jaribu tena / Weak network — try again"
        : /bucket|not found/.test(m) ? "Hifadhi ya picha haipo — endesha migration_photo_storage.sql / Photo storage is missing — run migration_photo_storage.sql"
        : /row-level|policy|unauthor|jwt|permission|403|401/.test(m) ? "Hujaingia kama msimamizi, au muda umeisha — toka na uingie tena / Not signed in as admin or the session expired — sign out and in again"
        : "Hitilafu / Error: "+(err&&err.message?err.message:"unknown");
      setMsg("✗ Imeshindikana / Failed — "+why);
    }
    setBusy(false);
  }
  return <div style={{marginBottom:8}}>
    <div style={{display:"flex",alignItems:"center",gap:10}}>
      {value?<img src={value} alt="" style={{width:54,height:54,objectFit:"cover",borderRadius:8,border:"1px solid "+t.border,flexShrink:0}}/>:<div style={{width:54,height:54,borderRadius:8,border:"1px dashed "+t.border,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,color:t.dim2,flexShrink:0}}>📷</div>}
      <div style={{flex:1,display:"flex",flexDirection:"column",gap:5}}>
        <button type="button" onClick={()=>inp.current&&inp.current.click()} disabled={busy} style={{background:t.gold+"18",border:"1px solid "+t.gold+"55",color:t.gold,borderRadius:8,padding:"8px 10px",fontSize:12,fontWeight:700,cursor:busy?"default":"pointer"}}>{busy?"Inapakia… / Uploading…":(value?"📷 Badilisha Picha / Change photo":"📷 Pakia Picha / Upload photo")}</button>
        {value&&!busy&&<button type="button" onClick={()=>{onChange("");setMsg("");}} style={{background:"none",border:"none",color:t.dim2,fontSize:10,textDecoration:"underline",cursor:"pointer",padding:0,textAlign:"left"}}>Ondoa picha / Remove photo</button>}
      </div>
    </div>
    <input ref={inp} type="file" accept="image/*" onChange={pick} style={{display:"none"}}/>
    {msg&&<p style={{fontFamily:"sans-serif",fontSize:10,color:msg.startsWith("✓")?t.gr:t.rd,margin:"5px 0 0"}}>{msg}</p>}
  </div>;
}
// Small round thumbnail for a custom item: its photo if it has one, otherwise its emoji
const ItemThumb = ({it,size=26}) => it.ph ? <img src={it.ph} alt="" style={{width:size+10,height:size+10,objectFit:"cover",borderRadius:8,flexShrink:0}}/> : <span style={{fontSize:size-8}}>{it.em||"🍽️"}</span>;

// Menu layout helpers — anything not yet placed by the owner keeps its natural order, after the ones that were placed
const secOrderOf = (ms,key,i) => (ms && ms[key] && ms[key].sort_order!=null) ? ms[key].sort_order : 1000+i;
const posOf = (mo,id,i) => (mo && mo[id]!=null) ? mo[id] : 1000+i;
const secLabel = s => s.name.sw + " / " + s.name.en;
// Apply Msimamizi edits (rename / emoji) on top of a built-in menu item
const withEdit = (m, edits) => { const e = edits && edits[m.id]; return e ? {...m, name:{sw:e.sw||m.name.sw, en:e.en||m.name.en}, emoji:e.em||m.emoji} : m; };

/* ═══ SHARED UI ═══ */
// ── Folding (collapsible) cards ──────────────────────────────────────────────
// The open/closed choice is remembered per card on this device. FoldBar flips every fold on the screen at once.
function useFold(id,def){
  const key="jlb_fold_"+id;
  const [open,setOpen]=useState(()=>{ try{ const v=localStorage.getItem(key); return v===null?def:v==="1"; }catch(e){ return def; } });
  useEffect(()=>{ if(!id) return; const h=e=>{ const o=!!(e.detail&&e.detail.open); setOpen(o); try{ localStorage.setItem(key,o?"1":"0"); }catch(x){ /* ignore */ } }; window.addEventListener("att-fold-all",h); return ()=>window.removeEventListener("att-fold-all",h); },[id,key]);
  const flip=()=>setOpen(v=>{ const n=!v; try{ localStorage.setItem(key,n?"1":"0"); }catch(e){ /* ignore */ } return n; });
  return [open,flip];
}
function FoldBar() {
  const {t} = useT();
  const go=o=>window.dispatchEvent(new CustomEvent("att-fold-all",{detail:{open:o}}));
  const b={...{background:"none",border:"1px solid "+t.gold+"66",borderRadius:20,color:t.gold,fontFamily:"sans-serif",fontSize:11,fontWeight:700,cursor:"pointer",minHeight:40,padding:"0 14px"}};
  return (<div style={{display:"flex",justifyContent:"flex-end",gap:6,margin:"0 0 8px"}}>
    <button type="button" onClick={()=>go(false)} style={b}>▸ Funga zote / Collapse all</button>
    <button type="button" onClick={()=>go(true)} style={b}>▾ Fungua zote / Expand all</button>
  </div>);
}
// Card. With fold="id" the FIRST child is the title row: tap it (or the arrow) to show/hide the rest. foldDef=false starts closed.
function Card({children, style={}, glow=false, fold, foldDef=true}) {
  const {t,dark} = useT();
  const [open,flip] = useFold(fold||"",foldDef);
  const box={
    background: t.cardBg,
    border: glow ? "1px solid "+t.gold+"55" : t.cardBorder,
    borderRadius:18, marginBottom:12,
    boxShadow: glow ? "0 0 24px "+t.gold+"18, "+t.cardShadow : t.cardShadow,
    ...style
  };
  if(!fold) return <div style={box}>{children}</div>;
  const kids=Children.toArray(children), head=kids[0], body=kids.slice(1);
  return (
    <div style={box}>
      <div style={{display:"flex",alignItems:"flex-start",gap:4,marginBottom:open?0:-8}} onClick={e=>{ if(e.target.closest&&e.target.closest("button,a,input,select,textarea,label")) return; flip(); }}>
        <div style={{flex:1,minWidth:0,cursor:"pointer"}}>{head}</div>
        <button type="button" onClick={flip} aria-expanded={open} aria-label={open?"Funga / Collapse":"Fungua / Expand"} style={{flexShrink:0,width:44,height:44,margin:"-12px -10px -10px 0",background:"none",border:"none",color:t.dim,fontSize:15,cursor:"pointer",transition:"transform .2s",transform:open?"rotate(90deg)":"none"}}>▸</button>
      </div>
      {open&&body}
    </div>
  );
}
// Fold: a Card whose title is a plain string + optional count badge (used on Mahudhurio).
function Fold({id,title,badge,def=true,style={},children}) {
  const {t} = useT();
  const [open,flip]=useFold(id,def);
  const {padding,...rest}=style;
  return (
    <Card style={{...rest,padding:0,overflow:"hidden"}}>
      <button type="button" onClick={flip} aria-expanded={open} style={{width:"100%",minHeight:48,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"10px 14px",background:"none",border:"none",cursor:"pointer",textAlign:"left"}}>
        <span style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,minWidth:0,overflowWrap:"anywhere"}}>{title}</span>
        <span style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
          {badge!==""&&badge!==undefined&&badge!==0&&<span style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,color:t.bg||"#fff",background:t.gold,borderRadius:10,padding:"1px 8px"}}>{badge}</span>}
          <span style={{color:t.dim,fontSize:14,transition:"transform .2s",transform:open?"rotate(90deg)":"none"}}>▸</span>
        </span>
      </button>
      {open&&<div style={{padding:padding||"0 14px 12px"}}>{children}</div>}
    </Card>
  );
}
function Chip({label, value, color, icon}) {
  const {t} = useT();
  color = color || t.gold;
  return (
    <div style={{background:color+"14",border:"1px solid "+color+"30",borderRadius:12,padding:"11px 13px",position:"relative",overflow:"hidden"}}>
      <div style={{position:"absolute",top:8,right:10,fontSize:16,opacity:0.15}}>{icon}</div>
      <div style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:color,textTransform:"uppercase",letterSpacing:"1px",marginBottom:4}}>{label}</div>
      <div style={{fontFamily:"Georgia,serif",fontSize:"19px",fontWeight:900,color}}>{value}</div>
    </div>
  );
}
function Bar({value, max, color, h=6}) {
  const {t} = useT();
  color = color || t.gold;
  return (
    <div style={{height:h,background:t.bg4,borderRadius:99,overflow:"hidden"}}>
      <div style={{height:"100%",width:pct(value,max)+"%",background:color,borderRadius:99,boxShadow:"0 0 6px "+color+"55",transition:"width 0.7s cubic-bezier(.4,0,.2,1)"}}/>
    </div>
  );
}
function Ring({label, current, goal, color, size=70, showGoal=false}) {
  const {t, presenterMode} = useT();
  color = color || t.gold;
  const p = goal ? Math.min(100,pct(current,goal)) : 0;
  const r = size/2-7, circ = 2*Math.PI*r, over = goal && current >= goal;
  return (
    <div style={{textAlign:"center"}}>
      <div style={{position:"relative",width:size,height:size,margin:"0 auto 5px"}}>
        <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={over?t.gr:color} strokeWidth={over?8:6} strokeOpacity={0.12}/>
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={over?t.gr:color} strokeWidth={over?8:6}
            strokeDasharray={p/100*circ+" "+circ} strokeLinecap="round"
            style={{filter:"drop-shadow(0 0 5px "+(over?t.gr:color)+"77)",transition:"stroke-dasharray 0.8s"}}/>
        </svg>
        <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
          <span style={{fontFamily:"Georgia,serif",fontSize:size>70?15:12,fontWeight:900,color:over?t.gr:color}}>{p}%</span>
        </div>
      </div>
      <div style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase"}}>{label}</div>
      {!presenterMode && (
        <div style={{fontFamily:"sans-serif",fontSize:"9px",color:over?t.gr:t.dim2,marginTop:1}}>
          {fmt(current)}{showGoal && goal>0 && <span style={{color:t.dim2}}> / {fmt(goal)}</span>}
        </div>
      )}
    </div>
  );
}

/* ═══ PIE/DONUT CHART ═══ */
function Donut({data, size=140}) {
  const {t} = useT();
  const total = data.reduce((s,d)=>s+d.value,0);
  if(!total) return <p style={{textAlign:"center",color:t.dim2,fontFamily:"sans-serif",fontSize:11,padding:"1rem 0"}}>No data yet</p>;
  let angle = -Math.PI/2;
  const cx=size/2, cy=size/2, R=size/2-8, ir=R*0.52;
  const segs = data.filter(d=>d.value>0).map(d=>{
    const sa=angle, sw=(d.value/total)*2*Math.PI; angle+=sw;
    return {...d, sa, ea:angle, sw};
  });
  return (
    <div style={{display:"flex",alignItems:"flex-start",gap:12,flexWrap:"wrap",justifyContent:"center"}}>
      <svg width={size} height={size} viewBox={"0 0 "+size+" "+size}>
        {segs.map((s,i)=>{
          if(s.sw<0.01) return null;
          const x1=cx+R*Math.cos(s.sa), y1=cy+R*Math.sin(s.sa);
          const x2=cx+R*Math.cos(s.ea), y2=cy+R*Math.sin(s.ea);
          const ix1=cx+ir*Math.cos(s.sa), iy1=cy+ir*Math.sin(s.sa);
          const ix2=cx+ir*Math.cos(s.ea), iy2=cy+ir*Math.sin(s.ea);
          const la=s.sw>Math.PI?1:0;
          const d="M"+x1+" "+y1+" A"+R+" "+R+" 0 "+la+" 1 "+x2+" "+y2+" L"+ix2+" "+iy2+" A"+ir+" "+ir+" 0 "+la+" 0 "+ix1+" "+iy1+" Z";
          return <path key={i} d={d} fill={s.color} stroke={t.bg2} strokeWidth={2}/>;
        })}
        <circle cx={cx} cy={cy} r={ir-2} fill={t.bg2}/>
      </svg>
      <div style={{display:"flex",flexDirection:"column",gap:6}}>
        {segs.map((s,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:6}}>
            <div style={{width:10,height:10,borderRadius:2,background:s.color,flexShrink:0}}/>
            <div>
              <div style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.text}}>{s.label}</div>
              <div style={{fontFamily:"sans-serif",fontSize:"9px",color:t.dim2}}>{fmt(s.value)} · {Math.round(s.value/total*100)}%</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══ ICON BADGE (avatar for feature cards) ═══ */
function IconBadge({emoji, color}) {
  const {t} = useT();
  color = color || t.gold;
  return (
    <div style={{
      width:30, height:30, borderRadius:"50%", flexShrink:0,
      background: color+"18", border:"1.5px solid "+color+"44",
      display:"flex", alignItems:"center", justifyContent:"center",
      fontSize:15, boxShadow:"0 2px 8px "+color+"22",
    }}>{emoji}</div>
  );
}

// Reusable "how many to show" pill selector — used on every ranked list (Top Items,
// Slow-Moving, Stock Forecast, Margin Advisor) so the pattern is consistent everywhere.
function CountSelector({value, onChange, options=[5,10,20,"All"], total}) {
  const {t} = useT();
  return (
    <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
      {options.filter(opt=>opt==="All"||!total||opt<=total||opt===Math.min(...options.filter(o=>typeof o==="number"))).map(opt=>(
        <button key={opt} onClick={()=>onChange(opt)} style={{padding:"3px 10px",borderRadius:99,border:"1px solid "+(value===opt?t.gold:t.border),background:value===opt?t.gold+"18":"transparent",color:value===opt?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:"10px",fontWeight:value===opt?700:400,cursor:"pointer"}}>{opt}</button>
      ))}
    </div>
  );
}

/* ═══ INTERACTIVE TREND CHART (drag to scrub) ═══ */
function TrendChart({data, textColor, dimColor, bgColor, borderColor}) {
  const {t} = useT();
  const [hoverIdx, setHoverIdx] = useState(null);
  const svgRef = useRef(null);
  const W = 300, H = 100, padTop = 10, padBottom = 18;
  const maxRev = Math.max(...data.map(d=>d.rev), 1);
  const avg = data.reduce((s,d)=>s+d.rev,0) / Math.max(data.length,1);

  function statusColor(rev){
    if(avg<=0) return t.gold;
    if(rev >= avg*1.1) return t.gr;
    if(rev <= avg*0.85) return t.rd;
    return t.gold;
  }
  function statusOf(rev){
    if(avg<=0) return "neutral";
    if(rev >= avg*1.1) return "good";
    if(rev <= avg*0.85) return "bad";
    return "neutral";
  }

  function idxFromClientX(clientX) {
    const rect = svgRef.current.getBoundingClientRect();
    const relX = Math.min(Math.max(clientX - rect.left, 0), rect.width);
    const ratio = relX / rect.width;
    return Math.max(0, Math.round(ratio * (data.length - 1)));
  }
  function handleMove(e) {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    setHoverIdx(idxFromClientX(clientX));
  }
  function handleEnd() { setHoverIdx(null); }

  const pts = data.map((d,i) => {
    const x = data.length>1 ? (i/(data.length-1)) * W : W/2;
    const y = H - padBottom - (d.rev/maxRev) * (H - padTop - padBottom);
    return {x, y, ...d, color: statusColor(d.rev), status: statusOf(d.rev)};
  });
  const active = hoverIdx !== null ? pts[hoverIdx] : null;

  return (
    <div style={{position:"relative", touchAction:"none"}}>
      <svg
        ref={svgRef}
        width="100%" height={H} viewBox={"0 0 "+W+" "+H}
        preserveAspectRatio="none"
        style={{overflow:"visible", cursor:"pointer", userSelect:"none"}}
        onMouseMove={handleMove}
        onMouseLeave={handleEnd}
        onTouchMove={handleMove}
        onTouchStart={handleMove}
        onTouchEnd={handleEnd}
      >
        {/* Average reference line */}
        <line x1={0} y1={H-padBottom-(avg/maxRev)*(H-padTop-padBottom)} x2={W} y2={H-padBottom-(avg/maxRev)*(H-padTop-padBottom)} stroke={dimColor} strokeWidth="1" strokeDasharray="2,3" opacity="0.4"/>
        {/* Per-segment colored area + line, colored by the ending point's performance vs average */}
        {pts.slice(1).map((p,i)=>{
          const prev = pts[i];
          const segColor = p.color;
          const areaPts = prev.x+","+(H-padBottom)+" "+prev.x+","+prev.y+" "+p.x+","+p.y+" "+p.x+","+(H-padBottom);
          return (
            <g key={i}>
              <polygon points={areaPts} fill={segColor} opacity="0.10"/>
              <line x1={prev.x} y1={prev.y} x2={p.x} y2={p.y} stroke={segColor} strokeWidth="2.2" strokeLinecap="round"/>
            </g>
          );
        })}
        {pts.map((p,i)=>{
          if(i%5!==0 && i!==pts.length-1) return null;
          return <circle key={i} cx={p.x} cy={p.y} r="2.8" fill={p.color}/>;
        })}
        {active && (
          <>
            <line x1={active.x} y1={padTop-4} x2={active.x} y2={H-padBottom} stroke={active.color} strokeWidth="1" strokeDasharray="3,3" opacity="0.6"/>
            <circle cx={active.x} cy={active.y} r="4.5" fill={active.color} stroke={bgColor} strokeWidth="2"/>
          </>
        )}
      </svg>
      {active && (
        <div style={{
          position:"absolute",
          left: Math.min(Math.max(active.x/W*100, 12), 88)+"%",
          top: -8,
          transform: "translate(-50%, -100%)",
          background: bgColor, border:"1px solid "+active.color, borderRadius:8,
          padding:"6px 10px", whiteSpace:"nowrap", pointerEvents:"none",
          boxShadow:"0 4px 14px rgba(0,0,0,0.25)", zIndex:5,
        }}>
          <div style={{fontFamily:"sans-serif", fontSize:9, color:dimColor, textTransform:"uppercase"}}>{active.label}</div>
          <div style={{fontFamily:"Georgia,serif", fontSize:13, fontWeight:900, color:active.color}}>{fmt(active.rev)}</div>
        </div>
      )}
      <div style={{display:"flex",gap:10,justifyContent:"center",marginTop:6}}>
        <span style={{fontSize:9,color:dimColor,fontFamily:"sans-serif",display:"flex",alignItems:"center",gap:3}}><span style={{width:7,height:7,borderRadius:"50%",background:t.gr,display:"inline-block"}}/>Juu/Above</span>
        <span style={{fontSize:9,color:dimColor,fontFamily:"sans-serif",display:"flex",alignItems:"center",gap:3}}><span style={{width:7,height:7,borderRadius:"50%",background:t.gold,display:"inline-block"}}/>Wastani/Avg</span>
        <span style={{fontSize:9,color:dimColor,fontFamily:"sans-serif",display:"flex",alignItems:"center",gap:3}}><span style={{width:7,height:7,borderRadius:"50%",background:t.rd,display:"inline-block"}}/>Chini/Below</span>
      </div>
    </div>
  );
}

/* ═══ THEME TOGGLE ═══ */
function ThemeToggle() {
  const {dark, toggle, t} = useT();
  return (
    <div style={{display:"flex",alignItems:"center",gap:6}}>
      <span style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"0.5px",whiteSpace:"nowrap"}}>{dark?"Giza":"Mchana"}</span>
      <div onClick={toggle} style={{width:48,height:26,borderRadius:13,background:dark?t.gold:"rgba(11,31,69,0.15)",cursor:"pointer",position:"relative",transition:"background 0.3s",display:"flex",alignItems:"center",padding:"0 3px",flexShrink:0}}>
        <span style={{fontSize:13,userSelect:"none"}}>{dark?"🌙":"☀️"}</span>
        <div style={{width:20,height:20,borderRadius:"50%",background:dark?"#06132E":"white",position:"absolute",left:dark?25:3,transition:"left 0.3s",boxShadow:"0 2px 6px rgba(0,0,0,0.25)"}}/>
      </div>
    </div>
  );
}

/* ═══ STAFF COST VIEW TOGGLE — shared between Akili & Ripoti ═══ */
function StaffCostToggle({includeStaffCosts, onToggle}) {
  const {t} = useT();
  return (
    <Card style={{padding:"10px 14px",marginBottom:10,display:"flex",alignItems:"center",justifyContent:"space-between",gap:10}}>
      <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>
        <IconBadge emoji={includeStaffCosts?"👥":"🏭"} color={includeStaffCosts?t.bl:t.gr}/>
        <div style={{minWidth:0}}>
          <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.text}}>{includeStaffCosts?"Na Wafanyakazi":"Bila Wafanyakazi"}</div>
          <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2}}>{includeStaffCosts?"With Staff Payments":"Without Staff Payments"}</div>
        </div>
      </div>
      <button type="button" role="switch" aria-checked={includeStaffCosts} aria-label="Jumuisha gharama za wafanyakazi / Include staff costs" onClick={onToggle} style={{width:56,height:44,minHeight:44,border:"none",background:"none",cursor:"pointer",position:"relative",flexShrink:0,padding:0,display:"grid",placeItems:"center"}}>
        <span aria-hidden="true" style={{width:52,height:28,borderRadius:14,background:includeStaffCosts?t.bl:t.gr,position:"relative",transition:"background 0.3s",display:"block"}}>
          <span style={{width:22,height:22,borderRadius:"50%",background:"#fff",position:"absolute",top:3,left:includeStaffCosts?3:27,transition:"left 0.3s",boxShadow:"0 2px 6px rgba(0,0,0,0.3)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11}}>{includeStaffCosts?"👥":"🏭"}</span>
        </span>
      </button>
    </Card>
  );
}

/* ═══ EDIT MODAL ═══ */
function EditModal({type, record, onSave, onDelete, onClose}) {
  const {t} = useT();
  const isSale = type==="sale";
  const [qty,setQty]    = useState(String(record.quantity||1));
  const [price,setPrice]= useState(String(record.unit_price||0));
  const [svc,setSvc]    = useState(record.service_type||"pickup");
  const [date,setDate]  = useState(record.sale_date||record.cost_date||today());
  const [desc,setDesc]  = useState(record.description||"");
  const [amount,setAmount]=useState(String(record.amount||0));
  const [cat,setCat]    = useState(record.category||"gas");
  const [spType,setSpType]=useState(record.spending_type||"daily");
  const [confirm,setConfirm]=useState(false),[saving,setSaving]=useState(false),[editError,setEditError]=useState("");
  const inp = {width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:10};
  async function doSave(){if(saving)return;setSaving(true);setEditError("");try{
    if(isSale){const q=Number(qty),up=Number(price);await onSave(record.id,{quantity:q,unit_price:up,total_price:up*q,service_type:svc,sale_date:date});}
    else await onSave(record.id,{description:desc,amount:Number(amount),category:cat,cost_date:date,spending_type:spType});onClose();
  }catch(e){setEditError("Haijathibitishwa / Not confirmed: "+e.message);}finally{setSaving(false);}}
  async function removeRecord(){if(saving)return;setSaving(true);setEditError("");try{await onDelete(record.id);onClose();}catch(e){setEditError("Haijathibitishwa / Not confirmed: "+e.message);}finally{setSaving(false);}}
  if(!isSale&&record.purchase_details)return <div data-modal-bd="1" style={{position:"fixed",inset:0,zIndex:1000,background:"#030b18dd",overflowY:"auto",padding:12}}><div style={{maxWidth:520,margin:"12px auto",background:t.bg2,padding:14,borderRadius:16}}><button onClick={onClose} style={{color:t.text,background:t.bg4,padding:10,borderRadius:8}}>✕ Funga / Close</button><PurchaseManager t={t} initialRecord={record} onClose={onClose}/></div></div>;
  return (
    <div data-modal-bd="1" style={{position:"fixed",inset:0,background:"rgba(3,11,24,0.88)",zIndex:1000,display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"0 0 16px"}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
      <div style={{background:t.bg2,border:"1px solid "+t.border,borderRadius:"20px 20px 12px 12px",padding:"18px",width:"100%",maxWidth:480,maxHeight:"85vh",overflowY:"auto",boxShadow:"0 -20px 60px rgba(0,0,0,0.5)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
          <span style={{fontFamily:"Georgia,serif",fontSize:15,fontWeight:700,color:t.gold}}>{isSale?"Edit Sale / Hariri Mauzo":"Edit Expense / Hariri Gharama"}</span>
          <button onClick={onClose} style={{background:t.bg4,border:"none",color:t.dim,borderRadius:"50%",width:28,height:28,cursor:"pointer",fontSize:14,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
        </div>
        {isSale?(
          <>
            <div style={{background:t.gold+"18",border:"1px solid "+t.gold+"44",borderRadius:10,padding:"8px 12px",marginBottom:10,color:t.gold,fontFamily:"sans-serif",fontSize:13,fontWeight:700}}>{record.item_name}</div>
            <label style={{display:"block",fontSize:"10px",fontFamily:"sans-serif",fontWeight:700,color:t.dim2,textTransform:"uppercase",marginBottom:5}}>Quantity / Idadi</label>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
              <button onClick={()=>setQty(q=>String(Math.max(1,parseInt(q)-1)))} style={{width:34,height:34,borderRadius:"50%",border:"1px solid "+t.border,background:t.bg4,color:t.text,fontWeight:900,fontSize:18,cursor:"pointer"}}>-</button>
              <input type="number" value={qty} onChange={e=>setQty(e.target.value)} style={{...inp,width:70,textAlign:"center",marginBottom:0}}/>
              <button onClick={()=>setQty(q=>String(parseInt(q)+1))} style={{width:34,height:34,borderRadius:"50%",border:"1px solid "+t.border,background:t.bg4,color:t.text,fontWeight:900,fontSize:18,cursor:"pointer"}}>+</button>
            </div>
            <label style={{display:"block",fontSize:"10px",fontFamily:"sans-serif",fontWeight:700,color:t.dim2,textTransform:"uppercase",marginBottom:5}}>Unit Price / Bei (TZS)</label>
            <input type="number" value={price} onChange={e=>setPrice(e.target.value)} style={inp}/>
            <div style={{fontFamily:"sans-serif",fontSize:"11px",color:t.gold,marginBottom:10}}>Total: {fmt(parseInt(price||0)*parseInt(qty||1))}</div>
            <label style={{display:"block",fontSize:"10px",fontFamily:"sans-serif",fontWeight:700,color:t.dim2,textTransform:"uppercase",marginBottom:5}}>Service / Huduma</label>
            <div style={{display:"flex",gap:5,marginBottom:10}}>
              {[["pickup","Kuchukua"],["delivery","Delivery"],["dinein","Kula Hapa"]].map(([k,l])=>(
                <button key={k} onClick={()=>setSvc(k)} style={{flex:1,padding:"7px 4px",borderRadius:8,border:"1px solid "+(svc===k?t.gold:t.border),background:svc===k?t.gold+"18":"transparent",color:svc===k?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:"10px",fontWeight:svc===k?700:400,cursor:"pointer"}}>{l}</button>
              ))}
            </div>
          </>
        ):(
          <>
            <label style={{display:"block",fontSize:"10px",fontFamily:"sans-serif",fontWeight:700,color:t.dim2,textTransform:"uppercase",marginBottom:5}}>Description / Maelezo</label>
            <input value={desc} onChange={e=>setDesc(e.target.value)} placeholder="e.g. Mkaa 10kg" style={inp}/>
            <label style={{display:"block",fontSize:"10px",fontFamily:"sans-serif",fontWeight:700,color:t.dim2,textTransform:"uppercase",marginBottom:5}}>Amount / Kiasi (TZS)</label>
            <input type="number" value={amount} onChange={e=>setAmount(e.target.value)} style={inp}/>
            <label style={{display:"block",fontSize:"10px",fontFamily:"sans-serif",fontWeight:700,color:t.dim2,textTransform:"uppercase",marginBottom:5}}>Category / Aina</label>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5,marginBottom:10}}>
              {[["gas","Gas/Gesi"],["utilities","Umeme-Maji/Utilities"],["staff","Staff/Wafanyakazi"],["ingredients","Ingredients/Malighafi"],["rent","Rent/Pango"],["bulk_ingredients","Bulk Ingredients"],["bulk_cold_drinks","Cold Drinks/Baridi"],["bulk_beer","Beer/Bia"],["bulk_spirits","Gin & Spirits"],["equipment","Equipment/Vifaa"],["marketing","Marketing"],["other","Other/Nyingine"]].map(([k,l])=>(
                <button key={k} onClick={()=>setCat(k)} style={{padding:"6px 8px",borderRadius:8,border:"1px solid "+(cat===k?t.gold:t.border),background:cat===k?t.gold+"18":"transparent",color:cat===k?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:"10px",fontWeight:cat===k?700:400,cursor:"pointer"}}>{l}</button>
              ))}
            </div>
            <div style={{display:"flex",gap:6,marginBottom:10}}>
              {[["daily","Daily/Kila Siku"],["bulk","Bulk/Jumla"]].map(([k,l])=>(
                <button key={k} onClick={()=>setSpType(k)} style={{flex:1,padding:"7px",borderRadius:8,border:"1px solid "+(spType===k?t.bl:t.border),background:spType===k?t.bl+"18":"transparent",color:spType===k?t.bl:t.dim2,fontFamily:"sans-serif",fontSize:"11px",fontWeight:spType===k?700:400,cursor:"pointer"}}>{l}</button>
              ))}
            </div>
          </>
        )}
        <label style={{display:"block",fontSize:"10px",fontFamily:"sans-serif",fontWeight:700,color:t.dim2,textTransform:"uppercase",marginBottom:5}}>Date / Tarehe</label>
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{...inp,marginBottom:14}}/>
        {editError&&<p role="alert" style={{color:t.rd}}>{editError}</p>}
        <button disabled={saving} onClick={doSave} style={{width:"100%",background:"linear-gradient(135deg,"+t.gold+",#8a6008)",color:t.onGold,border:"none",borderRadius:10,padding:12,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:"pointer",marginBottom:8}}>
          Save Changes / Hifadhi
        </button>
        {!confirm
          ?<button onClick={()=>setConfirm(true)} style={{width:"100%",background:t.rd+"14",color:t.rd,border:"1px solid "+t.rd+"44",borderRadius:10,padding:10,fontFamily:"sans-serif",fontSize:12,fontWeight:700,cursor:"pointer"}}>Delete / Futa</button>
          :<div style={{display:"flex",gap:8}}>
            <button disabled={saving} onClick={removeRecord} style={{flex:1,background:t.rd,color:t.onRd,border:"none",borderRadius:10,padding:10,fontFamily:"sans-serif",fontSize:12,fontWeight:700,cursor:"pointer"}}>Confirm Delete</button>
            <button onClick={()=>setConfirm(false)} style={{flex:1,background:t.bg4,color:t.dim,border:"none",borderRadius:10,padding:10,fontFamily:"sans-serif",fontSize:12,cursor:"pointer"}}>Cancel</button>
          </div>
        }
      </div>
    </div>
  );
}

/* ═══ ROW COMPONENTS ═══ */
function SaleRow({sale, onEdit, i}) {
  const {t} = useT();
  return (
    <div style={{display:"flex",alignItems:"center",padding:"8px 12px",background:i%2===0?t.bg4:"transparent",borderRadius:8,marginBottom:3,gap:8}}>
      <div style={{flex:1}}>
        <span style={{fontFamily:"sans-serif",fontSize:"12px",fontWeight:700,color:t.text}}>{sale.item_name}</span>
        <span style={{fontFamily:"sans-serif",fontSize:"10px",color:t.dim2,marginLeft:5}}>x{sale.quantity}</span>
        {sale.sale_date!==today()&&<span style={{fontFamily:"sans-serif",fontSize:"9px",color:t.gold,marginLeft:5,background:t.gold+"18",borderRadius:4,padding:"1px 5px"}}>{sale.sale_date}</span>}
      </div>
      <span style={{fontFamily:"sans-serif",fontSize:"11px",fontWeight:700,color:t.gold}}>{fmt(sale.total_price)}</span>
      <button onClick={()=>onEdit(sale)} style={{background:t.gold+"18",border:"1px solid "+t.gold+"40",color:t.gold,borderRadius:6,padding:"3px 8px",fontFamily:"sans-serif",fontSize:"10px",cursor:"pointer",flexShrink:0}}>✏️</button>
    </div>
  );
}
function CostRow({cost, onEdit, i}) {
  const {t} = useT();
  const isBulk = cost.spending_type==="bulk";
  return (
    <div style={{display:"flex",alignItems:"center",padding:"8px 12px",background:i%2===0?t.bg4:"transparent",borderRadius:8,marginBottom:3,gap:8}}>
      <div style={{flex:1}}>
        <span style={{fontFamily:"sans-serif",fontSize:"12px",fontWeight:700,color:t.text}}>{cost.description}</span>
        <span style={{fontFamily:"sans-serif",fontSize:"9px",color:t.dim2,marginLeft:5}}>{cost.cost_date} · {COST_CAT_LABEL[cost.category]||cost.category}</span>
        <div style={{fontSize:10,color:t.dim2,overflowWrap:"anywhere"}}>{isInventoryPurchase(cost)?"Ununuzi wa bidhaa / Inventory purchases":COST_GROUP_LABELS_138[costGroup138(cost.category)]}</div>
        {isBulk&&<span style={{fontFamily:"sans-serif",fontSize:"8px",fontWeight:700,color:t.bl,background:t.bl+"18",borderRadius:4,padding:"1px 5px",marginLeft:4}}>BULK</span>}
      </div>
      <span style={{fontFamily:"sans-serif",fontSize:"11px",fontWeight:700,color:t.rd}}>{fmt(cost.amount)}</span>
      <button onClick={()=>onEdit(cost)} style={{background:t.rd+"18",border:"1px solid "+t.rd+"40",color:t.rd,borderRadius:6,padding:"3px 8px",fontFamily:"sans-serif",fontSize:"10px",cursor:"pointer",flexShrink:0}}>✏️</button>
    </div>
  );
}

/* ═══ PIN GATE ═══ */
/* ═══ EXPENSE CATEGORY LABELS (shared by the Input tab, edit window, lists and reports) ═══ */
const BEV_CATS=[
  {k:"bulk_cold_drinks",l:"🥤 Cold Drinks / Vinywaji Baridi"},
  {k:"bulk_beer",l:"🍺 Beer / Bia"},
  {k:"bulk_spirits",l:"🥃 Gin & Spirits / Pombe Kali"},
];
// Chakula vs Vinywaji — classify a sale as food / soft (non-alcoholic) / beer / spirits
const SOFT_IDS=new Set(["chai-maziwa","chai-rangi"]);
const BEER_RE=/\b(bia|beer|lager|safari|kilimanjaro|serengeti|tusker|castle|balimi|ndovu|heineken|guinness|windhoek)\b/i;
const SPIRIT_RE=/(pombe kali|spirit|alcohol|gin\b|konyagi|whisky|whiskey|vodka|rum\b|brandy|wine|mvinyo|valeur|k-vant|kvant|chubby|smirnoff|jameson|amarula)/i;
const SOFT_RE=/(vinywaji|cold drink|soda|juice|maji|water|chai|tea|kahawa|coffee|maziwa)/i;
function classifyItem(itemId,sectionId,itemName,customMap){
  if(SOFT_IDS.has(itemId)) return "soft";
  const sec=customMap[itemId]||"";
  if(BEER_RE.test(sec)) return "beer";
  if(SPIRIT_RE.test(sec)) return "spirits";
  if(sectionId==="vinywaji") return "soft";
  if(sec && SOFT_RE.test(sec)) return "soft";
  if(!sec && !["vitafunwa","mchele","standard","pilau","specials","jioni"].includes(sectionId)){
    const n=itemName||"";
    if(SPIRIT_RE.test(n)) return "spirits";
    if(BEER_RE.test(n)) return "beer";
    if(SOFT_RE.test(n)) return "soft";
  }
  return "food";
}
// Toti (tot / shot): every spirit can be sold as a toti. Default price TSh 1,000; type 0 on the item to switch it off.
const TOT_DEFAULT=1000;
function totPrice(item,secName){
  if(!SPIRIT_RE.test(secName||"")) return 0;
  const raw=String((item&&item.tot)==null?"":item.tot).trim();
  if(raw==="") return TOT_DEFAULT;
  const n=parseInt(raw.replace(/[^0-9]/g,""),10);
  return n>0?n:0;
}
const CLS_META={food:{l:"🍛 Chakula / Food"},soft:{l:"🥤 Visivyo na Pombe / Non-alcoholic"},beer:{l:"🍺 Bia / Beer"},spirits:{l:"🥃 Pombe Kali / Gin & Spirits"}};
const COST_CAT_LABEL={
  gas:"Gas/Gesi",utilities:"Umeme-Maji/Utilities",staff:"Staff/Wafanyakazi",ingredients:"Ingredients/Malighafi",bulk_ingredients:"Bulk Ingredients",
  rent:"Rent/Pango",equipment:"Equipment/Vifaa",marketing:"Marketing",other:"Nyingine/Other",bulk_other:"Other Bulk",
  bulk_cold_drinks:"Cold Drinks/Vinywaji Baridi",bulk_beer:"Beer/Bia",bulk_spirits:"Gin & Spirits/Pombe Kali",
  matengenezo:"Matengenezo/Maintenance",walinzi:"Mlinzi-Usafi/Guard-Cleaner",
};

/* ═══ STAFF LOGIN (Supabase Auth) ═══ */
// The 4-digit PIN signs in to one shared Supabase account; the real check happens on Supabase's server.
const OWNER_LOGIN_EMAIL="msimamizi@jikolabibijjj.com";
const OWNER_PW_PREFIX="jiko-bibi-";
function LoginGate({onPin}) {
  const {t} = useT();
  const {signIn} = useAdmin();
  const [email,setEmail]=useState(()=>{try{return localStorage.getItem("jiko-login-email")||"";}catch{return "";}});
  const [pw,setPw]=useState(""); const [show,setShow]=useState(false);
  const [busy,setBusy]=useState(false); const [err,setErr]=useState("");
  async function go(e){
    e&&e.preventDefault();if(!email.trim()||!pw||busy)return;setBusy(true);setErr("");
    try{const {error}=await signIn(email,pw);if(error)throw error;try{localStorage.setItem("jiko-login-email",email.trim());}catch{}}
    catch(e){const m=String(e.message||"");setErr(/invalid login/i.test(m)?"Barua pepe au nywila si sahihi / Wrong email or password":/network|fetch/i.test(m)?"Hakuna mtandao / No connection — jaribu tena":"Imeshindikana / Could not sign in");}
    finally{setBusy(false);}
  }
  const field={width:"100%",padding:"13px 14px",borderRadius:12,border:"1px solid rgba(255,255,255,0.2)",background:"rgba(255,255,255,0.08)",color:"#fff",fontSize:16,outline:"none",boxSizing:"border-box",fontFamily:"sans-serif"};
  return (
    <div style={{minHeight:"100vh",background:t.pinBg,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"2rem"}}>
      <img src="/shield.webp" alt="" width={104} height={117} style={{objectFit:"contain",marginBottom:"1rem",filter:"drop-shadow(0 0 18px "+t.gold+"55)"}} onError={e=>{e.target.src="/logo.png";e.target.style.borderRadius="50%";e.target.width=88;e.target.height=88;}}/>
      <h1 style={{fontFamily:"Georgia,serif",fontSize:"22px",fontWeight:900,color:"#FFFFFF",margin:"0 0 4px"}}>Jiko La Bibi JJJ</h1>
      <p style={{color:"rgba(255,255,255,0.5)",fontSize:"11px",fontFamily:"sans-serif",margin:"0 0 1.6rem",letterSpacing:"0.15em"}}>MSIMAMIZI · INGIA / SIGN IN</p>
      <form onSubmit={go} style={{width:"100%",maxWidth:340,display:"flex",flexDirection:"column",gap:12}}>
        <input type="email" autoComplete="username" inputMode="email" autoCapitalize="none" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Barua pepe / Email" style={field}/>
        <div style={{position:"relative"}}>
          <input type={show?"text":"password"} autoComplete="current-password" value={pw} onChange={e=>setPw(e.target.value)} placeholder="Nywila / Password" style={{...field,paddingRight:64}}/>
          <button type="button" onClick={()=>setShow(v=>!v)} style={{position:"absolute",right:8,top:8,bottom:8,background:"none",border:"none",color:t.gold,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"sans-serif"}}>{show?"Ficha":"Onyesha"}</button>
        </div>
        {err&&<p style={{color:"#ff8a8a",fontFamily:"sans-serif",fontSize:13,margin:0,textAlign:"center"}}>{err}</p>}
        <button type="submit" disabled={busy||!email.trim()||!pw} style={{marginTop:4,padding:14,borderRadius:12,border:"none",background:(busy||!email.trim()||!pw)?"rgba(255,255,255,0.15)":"linear-gradient(135deg,"+t.gold+",#b8860b)",color:(busy||!email.trim()||!pw)?"rgba(255,255,255,0.5)":"#0B1F45",fontSize:15,fontWeight:800,cursor:"pointer",fontFamily:"sans-serif"}}>{busy?"Inaingia… / Signing in…":"Ingia / Sign in"}</button>
      </form>
      {onPin&&<button onClick={onPin} style={{marginTop:14,background:"none",border:"none",color:"rgba(255,255,255,0.5)",fontSize:12,fontFamily:"sans-serif",textDecoration:"underline",cursor:"pointer"}}>← Tumia PIN / Use PIN</button>}
      <p style={{color:"rgba(255,255,255,0.35)",fontSize:11,fontFamily:"sans-serif",margin:"1.4rem 0 0",textAlign:"center",maxWidth:300}}>Utaingia mara moja tu kwenye simu hii. / You only sign in once on this phone.</p>
    </div>
  );
}

function PinGate({onAuth,check,onEmail}) {
  const {t} = useT();
  const [pin,setPin]=useState(""), [err,setErr]=useState(false), [busy,setBusy]=useState(false);
  const PAD=["1","2","3","4","5","6","7","8","9","","0","⌫"];
  function tap(k){
    if(busy||k==="")return; if(k==="⌫"){setPin(p=>p.slice(0,-1));return;}
    if(pin.length>=4)return;
    const next=pin+k; setPin(next);
    if(next.length===4){
      if(check){
        setBusy(true);
        Promise.resolve().then(()=>check(next)).then(ok=>{if(!ok)throw new Error("Sign in not confirmed");}).catch(()=>{setErr(true);setPin("");setTimeout(()=>setErr(false),1400);}).finally(()=>setBusy(false));
      } else if(next===(business.adminPin||"5566"))onAuth();
      else{setErr(true);setPin("");setTimeout(()=>setErr(false),1400);}
    }
  }
  return (
    <div style={{minHeight:"100vh",background:t.pinBg,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"2rem"}}>
      <img src="/shield.webp" alt="" width={104} height={117} style={{objectFit:"contain",marginBottom:"1rem",filter:"drop-shadow(0 0 18px "+t.gold+"55)"}} onError={e=>{e.target.src="/logo.png";e.target.style.borderRadius="50%";e.target.width=88;e.target.height=88;}}/>
      <h1 style={{fontFamily:"Georgia,serif",fontSize:"22px",fontWeight:900,color:"#FFFFFF",margin:"0 0 4px"}}>Jiko La Bibi JJJ</h1>
      <p style={{color:"rgba(255,255,255,0.5)",fontSize:"11px",fontFamily:"sans-serif",margin:"0 0 1.8rem",letterSpacing:"0.15em"}}>MSIMAMIZI · COMMAND CENTER</p>
      <div style={{display:"flex",gap:14,marginBottom:"1.4rem"}}>
        {[0,1,2,3].map(i=><div key={i} style={{width:14,height:14,borderRadius:"50%",background:pin.length>i?t.gold:"rgba(255,255,255,0.15)",border:"2px solid "+(pin.length>i?t.gold:"rgba(255,255,255,0.2)"),transition:"all 0.15s"}}/>)}
      </div>
      {err&&<p style={{color:"#ff6b6b",fontFamily:"sans-serif",fontSize:"13px",marginBottom:"1rem"}}>Incorrect PIN / PIN si sahihi</p>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,72px)",gap:10}}>
        {PAD.map((k,i)=><button key={i} onClick={()=>tap(k)} style={{height:72,borderRadius:14,fontSize:"22px",fontWeight:700,fontFamily:"sans-serif",background:k===""?"transparent":k==="⌫"?"rgba(255,100,100,0.15)":"rgba(255,255,255,0.1)",color:k==="⌫"?"#ff6b6b":"#FFFFFF",border:k===""?"none":"1px solid rgba(255,255,255,0.15)",cursor:k===""?"default":"pointer"}}>{k}</button>)}
      </div>
      {onEmail&&<button onClick={onEmail} style={{marginTop:22,background:"none",border:"none",color:"rgba(255,255,255,0.45)",fontSize:12,fontFamily:"sans-serif",textDecoration:"underline",cursor:"pointer"}}>Ingia kwa barua pepe / Sign in with email</button>}
    </div>
  );
}

/* ═══ DAILY WHATSAPP SUMMARY ═══ */
function buildDailyReportText(daySales, gross, overhead, net, dateLabel, dayCosts, mix, item=0, staff=true, missing=0) {
  const dateStr = dateLabel || new Date().toLocaleDateString("sw-TZ", {day:"numeric", month:"long", year:"numeric", timeZone:BIZ_TZ});
  const itemMap = {};
  daySales.forEach(s => {
    if (!itemMap[s.item_name]) itemMap[s.item_name] = {qty:0, rev:0};
    itemMap[s.item_name].qty += s.quantity;
    itemMap[s.item_name].rev += s.total_price;
  });
  const top = Object.entries(itemMap).sort((a,b)=>b[1].rev-a[1].rev).slice(0,3);
  const topLines = top.map(([name,d],i)=>`${i+1}. ${name} — x${d.qty} (${fmt(d.rev)})`).join("\n");

  // Cost breakdown — shows WHERE the money went, so a negative balance is never a mystery
  let costLines = "";
  if (dayCosts && dayCosts.length > 0) {
    const catMap = {};
    dayCosts.forEach(c => {
      const label = (c.description && c.description.trim()) || c.category || "Nyingine";
      catMap[label] = (catMap[label]||0) + c.amount;
    });
    const sorted = Object.entries(catMap).sort((a,b)=>b[1]-a[1]).slice(0,6);
    costLines = sorted.map(([label,amt])=>`   • ${label}: ${fmt(amt)}`).join("\n");
  }

  return [
    `📊 *RIPOTI — ${dateStr}*`,
    ``,
    "💰 Mauzo / Sales: "+fmt(gross),
    "💸 Gharama / Costs: "+fmt(overhead+item),
    ...costText138(costGroups138(dayCosts,item,staff),staff),
    COST_GROUP_NOTE_138,
    "📈 Faida ya makadirio / Est. profit: "+(missing?"Incomplete costs ("+missing+")":fmt(net)),
    "Matumizi / Recorded spending: "+fmt(costGroups138(dayCosts,item,staff).cashSpending),
    "Salio / Recorded cash surplus: "+fmt(gross-costGroups138(dayCosts,item,staff).cashSpending),
    FINANCE_FORMULA, staff?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded",
    `🧾 Idadi ya Mauzo: ${daySales.length}`,
    ``,
    mix && mix.total>0 ? `🍽️ *Chakula vs Vinywaji / Food vs Beverages:*` : ``,
    mix && mix.total>0 ? `   🍛 Chakula/Food: ${fmt(mix.m.food.rev)} (${Math.round(mix.m.food.rev/mix.total*100)}%)` : ``,
    mix && mix.total>0 ? `   🥂 Vinywaji/Beverages: ${fmt(mix.bev)} (${Math.round(mix.bev/mix.total*100)}%)` : ``,
    mix && mix.total>0 && mix.bev>0 ? `      🥤 Bila Pombe/Non-alc: ${fmt(mix.soft)}` : ``,
    mix && mix.total>0 && mix.bev>0 ? `      🍺 Bia/Beer: ${fmt(mix.m.beer.rev)}` : ``,
    mix && mix.total>0 && mix.bev>0 ? `      🥃 Pombe Kali/Spirits: ${fmt(mix.m.spirits.rev)}` : ``,
    mix && mix.total>0 ? `` : ``,
    costLines ? `💸 *Chanzo cha Gharama / Cost Breakdown:*` : ``,
    costLines,
    ``,
    top.length > 0 ? `⭐ *Bidhaa Bora:*` : ``,
    topLines,
    ``,
    `— Unyamwezini Jiko La Bibi JJJ`,
  ].filter(l => l !== undefined && l !== "").join("\n");
}

function sendTextToWhatsApp(text) {
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
}

/* ═══ SHARED REPORT PREVIEW MODAL (used by Akili & Malengo) ═══ */
function ReportPreviewModal({text, onClose}) {
  const {t} = useT();
  if(!text) return null;
  return (
    <div data-modal-bd="1" style={{position:"fixed",inset:0,background:"rgba(3,11,24,0.85)",zIndex:1000,display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"0 0 16px"}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
      <div style={{background:t.bg2,border:"1px solid "+t.border,borderRadius:"20px 20px 12px 12px",padding:18,width:"100%",maxWidth:480,maxHeight:"80vh",display:"flex",flexDirection:"column"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
          <span style={{fontFamily:"Georgia,serif",fontSize:15,fontWeight:700,color:t.gold}}>Ona Kabla ya Kutuma / Preview</span>
          <button onClick={onClose} style={{background:t.bg4,border:"none",color:t.dim,borderRadius:"50%",width:28,height:28,cursor:"pointer",fontSize:14}}>✕</button>
        </div>
        <div style={{background:t.bg4,borderRadius:12,padding:14,overflowY:"auto",flex:1,marginBottom:10}}>
          <pre style={{fontFamily:"sans-serif",fontSize:13,color:t.text,whiteSpace:"pre-wrap",margin:0,lineHeight:1.6}}>{text}</pre>
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"0 0 10px",lineHeight:1.5}}>
          Nambari zisizo sahihi? Funga hii kisha bonyeza ✏️ karibu na mauzo au gharama husika chini. / See a wrong number? Close this, then tap the ✏️ next to the specific sale or expense below to fix it.
        </p>
        <div style={{display:"flex",gap:8}}>
          <button onClick={onClose} style={{flex:1,background:t.bg4,color:t.dim,border:"none",borderRadius:10,padding:12,fontSize:13,fontWeight:700,cursor:"pointer"}}>Funga / Close</button>
          <button onClick={()=>{sendTextToWhatsApp(text);onClose();}} style={{flex:2,background:"rgba(37,211,102,0.15)",color:t.waInk,border:"1px solid rgba(37,211,102,0.4)",borderRadius:10,padding:12,fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            <i className="ti ti-brand-whatsapp"/>Tuma Sasa / Send Now
          </button>
        </div>
      </div>
    </div>
  );
}


/* ═══ TAB 1: LEO ═══ */
// ═══ MUHTASARI WA HARAKA / QUICK LOOK — big tap tiles at the top of Leo: who is working, orders waiting, sold out, new feedback, festival ═══
// ═══ RunCostCard — what it costs to run Mgahawa, WITH and WITHOUT staff salary (Tanzania calendar month) ═══
// Cost groups for the Cost-to-Run card. Anything not listed counts as an operating cost.
const CG_FOOD=new Set(["ingredients","bulk_ingredients"]);
const CG_DRINK=new Set(["bulk_cold_drinks","bulk_beer","bulk_spirits"]);
const CG_UTIL=new Set(["utilities"]);
const CG_GAS=new Set(["gas"]);
const CG_RENT=new Set(["rent"]);
const CG_EQUIP=new Set(["equipment"]);
function RunCostCard(){
  const {t}=useT();
  const {itemCosts,includeStaffCosts}=useAdmin();
  const [mo,setMo]=useState(0);               // 0 = this month, -1 = last month
  const [d,setD]=useState(null);
  const [busy,setBusy]=useState(false);
  const [fx,setFx]=useState([]);               // monthly fixed items (lease etc.)
  const [fxOk,setFxOk]=useState(true);
  const [showFx,setShowFx]=useState(false);
  const [nf,setNf]=useState({name:"Kodi ya jengo / Lease",amount:"",months:"12",start:today().slice(0,7)});
  const [fxErr,setFxErr]=useState("");
  const [tick,setTick]=useState(0);
  useEffect(()=>{ let dead=false; (async()=>{
    try{ const {supabase}=await Promise.resolve(SUPA); if(!supabase) return;
      const r=await supabase.from("monthly_overheads").select("*").order("created_at",{ascending:true});
      if(dead) return; if(r.error){ setFxOk(false); setFx([]); } else { setFxOk(true); setFx(r.data||[]); }
    }catch(e){ if(!dead) setFxOk(false); }
  })(); return ()=>{dead=true}; },[tick]);
  useEffect(()=>{ let dead=false; (async()=>{
    setBusy(true);
    try{
      const [y0,m0]=today().split("-").map(Number);
      const base=new Date(Date.UTC(y0,m0-1+mo,1));
      const y=base.getUTCFullYear(), m=base.getUTCMonth()+1;
      const ym=y+"-"+String(m).padStart(2,"0");
      const last=new Date(Date.UTC(y,m,0)).getUTCDate();
      const isNow=mo===0; const dayNow=Number(today().split("-")[2]);
      const start=ym+"-01",end=ym+"-"+String(last).padStart(2,"0");
      const [salesRows,costRows]=await Promise.all([pagedFinanceRows("sales","sale_date",start,end),pagedFinanceRows("daily_costs","cost_date",start,end)]);
      const r={sales:salesRows,costs:costRows};
      const sales=(r.sales||[]).reduce((a,x)=>a+(Number(x.total_price)||0),0);
      const g={staff:0,food:0,drink:0,util:0,gas:0,rent:0,other:0,equip:0}; const equipList=[];
      (r.costs||[]).forEach(c=>{ const n=Number(c.amount)||0, k=c.category;
        if(k==="staff") g.staff+=n; else if(CG_FOOD.has(k)) g.food+=n; else if(CG_DRINK.has(k)) g.drink+=n;
        else if(CG_UTIL.has(k)) g.util+=n; else if(CG_GAS.has(k)) g.gas+=n; else if(CG_RENT.has(k)) g.rent+=n;
        else if(CG_EQUIP.has(k)){ g.equip+=n; equipList.push({n:c.description||"Vifaa",a:n}); }
        else g.other+=n; });
      if(!dead) setD({sales,g,equipList,salesRows,costRows,days:isNow?dayNow:last,dim:last,ym,isNow});
    }catch(e){ if(!dead) setD(null); }
    if(!dead) setBusy(false);
  })(); return ()=>{dead=true}; },[mo]);
  const money=n=>PRES?MASK+" TZS":Math.round(Number(n)||0).toLocaleString("en-US")+" TZS";
  const pill=on=>({fontFamily:"sans-serif",fontSize:11.5,fontWeight:800,padding:"7px 12px",borderRadius:99,cursor:"pointer",border:"1.5px solid "+(on?t.gold:t.border),background:on?t.gold+"22":"transparent",color:on?t.gold:t.dim});
  const row=(label,val,color,big,indent)=>(
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,padding:"6px 0 6px "+(indent?12:0)+"px",borderTop:"1px solid "+t.border}}>
      <span style={{fontFamily:"sans-serif",fontSize:indent?11.5:12,color:indent?t.dim2:t.dim,lineHeight:1.35,minWidth:0}}>{label}</span>
      <b style={{fontFamily:"Georgia,serif",fontSize:big?17:(indent?13:14),color:color||t.text,whiteSpace:"nowrap"}}>{val}</b>
    </div>);
  const head=(txt,c)=><div style={{fontFamily:"sans-serif",fontSize:9.5,fontWeight:800,letterSpacing:"1px",color:c||t.gold,margin:"10px 0 1px"}}>{txt}</div>;
  // monthly share of each fixed item for the month on screen (prorated for the days so far this month)
  const fxShare=d?fx.filter(x=>{ const st=String(x.start_month||""); if(!st) return false; const [sy,sm]=st.split("-").map(Number); const [y,m]=d.ym.split("-").map(Number); const idx=(y-sy)*12+(m-sm); return idx>=0&&idx<(Number(x.months)||1); }).map(x=>({...x,share:(Number(x.amount)||0)/Math.max(1,Number(x.months)||1)})):[];
  const fxMonth=fxShare.reduce((a,x)=>a+x.share,0);
  const fxUsed=d?(d.isNow?fxMonth*d.days/d.dim:fxMonth):0;
  const g=d?d.g:null;
  const oper=g?g.util+g.gas+g.rent+g.other+fxUsed:0;
  const prod=g?g.food+g.drink:0;
  const noSal=prod+oper, withSal=noSal+(g?g.staff:0);
  const pNo=d?d.sales-noSal:0, pYes=d?d.sales-withSal:0, pEq=d?pYes-g.equip:0;
  async function addFx(){
    setFxErr(""); const amt=Number(String(nf.amount).replace(/[^0-9.]/g,"")); const mon=Math.max(1,parseInt(nf.months)||1);
    if(!nf.name.trim()||!amt){ setFxErr("Jaza jina na kiasi / Fill name and amount"); return; }
    try{ const {supabase}=await Promise.resolve(SUPA); const r=await supabase.from("monthly_overheads").insert({name:nf.name.trim(),kind:"lease",amount:amt,months:mon,start_month:nf.start||today().slice(0,7)});
      if(r.error){ setFxErr("Bado haijawashwa — endesha SQL ya 'monthly_overheads' / Not enabled yet — run the monthly_overheads SQL"); return; }
      setNf({...nf,amount:""}); setTick(x=>x+1);
    }catch(e){ setFxErr("Imeshindikana / Failed"); }
  }
  async function delFx(id){ try{ const {supabase}=await Promise.resolve(SUPA); await supabase.from("monthly_overheads").delete().eq("id",id); setTick(x=>x+1);}catch(e){} }
  const inp={width:"100%",boxSizing:"border-box",padding:"8px 10px",borderRadius:9,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,fontFamily:"sans-serif",fontSize:12.5,outline:"none"};
  return (
    <div style={{background:t.card||"transparent",border:"1.5px solid "+t.gold+"55",borderRadius:14,padding:"12px 12px 8px",marginBottom:10}}>
      <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8}}>💰 GHARAMA ZA KUENDESHA MGAHAWA / COST TO RUN</div>
      <div style={{display:"flex",gap:8,marginBottom:6}}>
        <button onClick={()=>setMo(0)} style={pill(mo===0)}>Mwezi huu / This month</button>
        <button onClick={()=>setMo(-1)} style={pill(mo===-1)}>Uliopita / Last</button>
      </div>
      {!d?<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:"8px 0"}}>{busy?"Inapakia… / Loading…":"Hakuna data / No data"}</p>:(<>
        {row("Mauzo / Sales",money(d.sales),t.gr,true)}
        <div style={{fontSize:11,color:t.text,fontWeight:800}}>Gharama zilizorekodiwa / Recorded cost basis</div>
        <CostSplit138 groups={costGroups138(d.costRows,d.salesRows.reduce((a,r)=>a+saleCost(r,itemCosts),0),includeStaffCosts)} staff={includeStaffCosts}/>
        <p style={{fontSize:10.5,color:t.dim,lineHeight:1.4}}>Makadirio ya kuendesha hapa chini ni tofauti: mgao wa kodi, bila gharama za bidhaa zilizowekwa, vifaa vinaonyeshwa tofauti. / The operating estimates below have a different basis: allocated lease, no configured item costs, and separate equipment.</p>
        {head("🍛 BIDHAA (CHAKULA NA VINYWAJI) / PRODUCT COST")}
        {row("🍛 Chakula (malighafi) / Food ingredients",money(g.food),t.text,false,true)}
        {row("🥤 Vinywaji (stock) / Drinks stock",money(g.drink),t.text,false,true)}
        {row("Jumla ya bidhaa / Product total",money(prod),t.rd)}
        {head("⚙️ UENDESHAJI — KILA MWEZI / OPERATING — MONTHLY")}
        {row("⚡ Umeme, maji, intaneti / Utilities",money(g.util),t.text,false,true)}
        {row("🔥 Gesi / Gas",money(g.gas),t.text,false,true)}
        {row("🏠 Pango (Ingiza) / Rent logged",money(g.rent),t.text,false,true)}
        {fxShare.map(x=>row("📜 "+x.name+" ("+money(x.share)+" / mwezi)",money(d.isNow?x.share*d.days/d.dim:x.share),t.text,false,true))}
        {row("🛠️ Matengenezo, masoko, nyingine / Maintenance, marketing, other",money(g.other),t.text,false,true)}
        {row("Jumla ya uendeshaji / Operating total",money(oper),t.rd)}
        {d.isNow&&fxShare.length>0&&<p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"2px 0 0",lineHeight:1.4}}>Kodi imegawanywa kwa siku {d.days} kati ya {d.dim}. / Lease counted for {d.days} of {d.dim} days.</p>}
        {head("👥 MISHAHARA / SALARIES")}
        {row("👥 Malipo ya wafanyakazi / Staff pay",money(g.staff),t.rd)}
        {head("📊 MUHTASARI / SUMMARY")}
        {row("🍳 Gharama BILA mshahara / Running cost WITHOUT salary",money(noSal),t.rd)}
        {row("🧮 Gharama za kuendesha NA mshahara / Running costs WITH salary",money(withSal),t.rd,true)}
        {row("✅ Mauzo − gharama za kuendesha BILA mshahara / Sales less running costs WITHOUT salary",money(pNo),pNo>=0?t.gr:t.rd,true)}
        {row("✅ Mauzo − gharama za kuendesha NA mshahara / Sales less running costs WITH salary",money(pYes),pYes>=0?t.gr:t.rd,true)}
        {row("📆 Wastani kwa siku (BILA mshahara) / Avg per day excluding salary (siku "+d.days+")",money(noSal/Math.max(1,d.days)),t.text)}
        <div style={{margin:"10px 0 2px",padding:"8px 10px",border:"1.5px dashed "+t.gold+"88",borderRadius:10}}>
          <div style={{fontFamily:"sans-serif",fontSize:9.5,fontWeight:800,letterSpacing:"1px",color:t.gold}}>🧰 VIFAA (SI VYA KULA) — TOFAUTI / EQUIPMENT — SEPARATE</div>
          <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"2px 0 4px",lineHeight:1.4}}>TV, kamera, jiko, n.k. Ni manunuzi ya mara moja — haziingii kwenye gharama za uendeshaji hapo juu. / TVs, cameras, stoves, etc. One-off purchases — not counted in the operating cost above.</div>
          {d.equipList.slice(0,6).map((e,i)=><div key={i} style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:11.5,color:t.dim}}><span style={{minWidth:0,overflowWrap:"anywhere"}}>• {e.n}</span><span style={{whiteSpace:"nowrap"}}>{money(e.a)}</span></div>)}
          {d.equipList.length>6&&<div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2}}>+ {d.equipList.length-6} zaidi / more</div>}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,borderTop:"1px solid "+t.border,marginTop:4,paddingTop:5}}><span style={{fontFamily:"sans-serif",fontSize:12,color:t.dim}}>Jumla ya vifaa / Equipment total</span><b style={{fontFamily:"Georgia,serif",fontSize:15,color:t.text}}>{money(g.equip)}</b></div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,paddingTop:4}}><span style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim}}>Mauzo − makadirio ya kuendesha na vifaa / Sales less running estimates and equipment</span><b style={{fontFamily:"Georgia,serif",fontSize:15,color:pEq>=0?t.gr:t.rd,whiteSpace:"nowrap"}}>{money(pEq)}</b></div>
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"6px 0 2px",lineHeight:1.45}}>Aina zinatoka kwenye Ingiza (Chakula, Gesi, Umeme, Pango, Vifaa…). Siku ni za Tanzania. / Groups come from the Ingiza categories. Days follow Tanzania time.</p>
        <button onClick={()=>setShowFx(v=>!v)} style={{...pill(showFx),marginTop:4,marginBottom:6}}>{showFx?"✕ Funga":"📜 Kodi / Lease — gharama za kila mwezi"}</button>
        {showFx&&<div style={{padding:"4px 0 8px"}}>
          <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"0 0 6px",lineHeight:1.45}}>Weka kodi ya muda mrefu hapa — inagawanywa kwa miezi kiotomatiki (mfano 6,000,000 kwa miezi 12 = 500,000 kwa mwezi). Kama tayari unaandika 'Pango' kwenye Ingiza kila mwezi, usiliongeze hapa tena. / Add a long lease here — it is split into months automatically (e.g. 6,000,000 over 12 months = 500,000/month). If you already log 'Rent' in Ingiza every month, don't add it here too.</p>
          {!fxOk&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,marginBottom:6}}>⚠ Jedwali la kodi bado halijawashwa (SQL). / The lease table is not enabled yet (SQL).</div>}
          {fx.map(x=><div key={x.id} style={{display:"flex",alignItems:"center",gap:8,fontFamily:"sans-serif",fontSize:12,color:t.text,padding:"5px 0",borderTop:"1px solid "+t.border}}><span style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}>📜 {x.name}<br/><span style={{fontSize:10.5,color:t.dim2}}>{money(x.amount)} ÷ {x.months} = {money((Number(x.amount)||0)/Math.max(1,Number(x.months)||1))}/mwezi · tangu {x.start_month}</span></span><button onClick={()=>{ if(window.confirm("Futa / Delete "+x.name+"?")) delFx(x.id); }} style={{background:"transparent",border:"1px solid "+t.border,color:t.rd,borderRadius:8,padding:"5px 9px",fontSize:11,cursor:"pointer"}}>🗑</button></div>)}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginTop:6}}>
            <input value={nf.name} onChange={e=>setNf({...nf,name:e.target.value})} placeholder="Jina / Name" style={{...inp,gridColumn:"1 / span 2"}}/>
            <input value={nf.amount} onChange={e=>setNf({...nf,amount:e.target.value})} inputMode="numeric" placeholder="Jumla / Total (TZS)" style={inp}/>
            <input value={nf.months} onChange={e=>setNf({...nf,months:e.target.value})} inputMode="numeric" placeholder="Miezi / Months" style={inp}/>
            <input value={nf.start} onChange={e=>setNf({...nf,start:e.target.value})} type="month" style={{...inp,gridColumn:"1 / span 2"}}/>
          </div>
          {nf.amount&&<div style={{fontFamily:"sans-serif",fontSize:11.5,color:t.gold,margin:"6px 0 0"}}>= {money((Number(String(nf.amount).replace(/[^0-9.]/g,""))||0)/Math.max(1,parseInt(nf.months)||1))} kwa mwezi / per month</div>}
          {fxErr&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,marginTop:4}}>{fxErr}</div>}
          <button onClick={addFx} style={{width:"100%",marginTop:8,background:t.gr,color:t.onGr,border:"none",borderRadius:10,padding:10,fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:"pointer"}}>➕ Hifadhi / Save</button>
        </div>}
      </>)}
    </div>);
}

/* ── Open / closed live clock — alive version (Dar es Salaam hours 12:00–23:00) ── */
/* ── New website order alert: banner + chime + vibration, while Msimamizi is open ── */
// Automatic "nimefika" proof: a small map of where the phone said it was (OpenStreetMap tiles, nothing for staff to do).
function GpsMap({lat,lng,acc,h=150}){
  const z=16, n=Math.pow(2,z), r=Math.PI/180;
  const x=(lng+180)/360*n, y=(1-Math.log(Math.tan(lat*r)+1/Math.cos(lat*r))/Math.PI)/2*n;
  const x0=Math.floor(x)-2, y0=Math.floor(y)-1, tiles=[];
  for(let j=0;j<3;j++) for(let i=0;i<5;i++) tiles.push([x0+i,y0+j,i,j]);
  const label="Ramani ya mahali simu ilipokuwa / Map of where the phone was"+(acc?" (±"+Math.round(acc)+" m)":"");
  return (
    <div style={{position:"relative",marginTop:8}}>
    <div role="img" aria-label={label} style={{position:"relative",height:h,borderRadius:10,overflow:"hidden",background:"#dfe6e9",border:"1px solid rgba(0,0,0,.2)"}}>
      <div style={{position:"absolute",left:"50%",top:h/2,width:0,height:0}}>
        {tiles.map(([tx,ty,i,j])=>(<img key={i+"-"+j} alt="" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" src={"https://tile.openstreetmap.org/"+z+"/"+tx+"/"+ty+".png"} width={256} height={256} style={{position:"absolute",left:Math.round((tx-x)*256),top:Math.round((ty-y)*256),display:"block",maxWidth:"none"}}/>))}
      </div>
      <div aria-hidden="true" style={{position:"absolute",left:"50%",top:h/2,transform:"translate(-50%,-100%)",fontSize:30,lineHeight:1,filter:"drop-shadow(0 2px 2px rgba(0,0,0,.5))"}}>📍</div>

    </div>
      <div style={{position:"absolute",right:1,bottom:1,borderRadius:"6px 0 8px 0",background:"rgba(255,255,255,.85)",color:"#222",fontSize:9,fontFamily:"sans-serif",padding:"1px 5px"}}>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" style={{color:"#222"}}>OpenStreetMap</a>{acc?" · ±"+Math.round(acc)+" m":""}</div>
    </div>);
}

// Staff far from the restaurant ask for permission to clock in — the owner sees it on any tab and approves in one tap.
function AttRequestBanner(){
  const [q,setQ]=useState([]);
  const [busy,setBusy]=useState("");
  const [err,setErr]=useState("");
  const seen=useRef(null);
  async function load(){
    try{
      const {supabase}=await Promise.resolve(SUPA); if(!supabase) return;
      const {data,error}=await supabase.from("attendance_requests").select("*").eq("status","pending").gte("created_at",new Date(Date.now()-12*36e5).toISOString()).order("created_at",{ascending:true}).limit(10);
      if(error) return;
      const list=data||[];
      if(seen.current===null) seen.current=new Set(list.map(r=>r.id));
      const fresh=list.filter(r=>!seen.current.has(r.id));
      fresh.forEach(r=>seen.current.add(r.id));
      if(fresh.length){
        try{ if(navigator.vibrate) navigator.vibrate([200,100,200,100,400]); }catch(e){}
        try{ const AC=window.AudioContext||window.webkitAudioContext; if(AC){ const c=new AC(); [[523,0],[784,.2]].forEach(([f,d])=>{ const o=c.createOscillator(),g=c.createGain(); o.frequency.value=f; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(.0001,c.currentTime+d); g.gain.exponentialRampToValueAtTime(.25,c.currentTime+d+.02); g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+d+.35); o.start(c.currentTime+d); o.stop(c.currentTime+d+.4); }); } }catch(e){}
      }
      setQ(list);
    }catch(e){ /* stay quiet */ }
  }
  useEffect(()=>{ load(); const id=setInterval(load,20000); const vis=()=>{ if(!document.hidden) load(); }; document.addEventListener("visibilitychange",vis); return ()=>{ clearInterval(id); document.removeEventListener("visibilitychange",vis); }; },[]);  
  async function decide(r,ok){
    setBusy(r.id); setErr("");
    try{
      const {supabase}=await Promise.resolve(SUPA);
      const {data,error}=await supabase.rpc("attendance_decide",{p_id:r.id,p_ok:ok});
      if(error) throw error;
      if(data&&data.ok===false&&data.code!=="done") throw new Error(data.code||"error");
      setQ(p=>p.filter(x=>x.id!==r.id));
      try{ window.dispatchEvent(new Event("att-refresh")); }catch(e){}
    }catch(e){ setErr("✗ "+String(e.message||e)+" — endesha SQL ya Mahudhurio / run the Attendance SQL"); }
    setBusy("");
  }
  if(!q.length) return null;
  const r=q[0];
  const mins=Math.max(0,Math.round((Date.now()-new Date(r.created_at).getTime())/60000));
  const far=r.distance_m!=null?(r.distance_m>=1000?(r.distance_m/1000).toFixed(1)+" km":Math.round(r.distance_m)+" m"):"mahali haijulikani / location unknown";
  return (
    <div role="alert" style={{position:"fixed",top:8,left:8,right:8,zIndex:410,maxWidth:520,margin:"0 auto",background:"linear-gradient(135deg,#7A4B00,#D4AF37)",color:"#fff",borderRadius:16,padding:"12px 14px",maxHeight:"92vh",overflowY:"auto",boxShadow:"0 10px 34px rgba(0,0,0,.45)",fontFamily:"sans-serif"}}>
      <div style={{fontSize:10.5,fontWeight:800,letterSpacing:".8px"}}>📍 OMBI LA KUINGIA/KUTOKA KAZINI / CLOCK REQUEST{q.length>1?" (+"+(q.length-1)+")":""}</div>
      <div style={{fontFamily:"Georgia,serif",fontSize:17,fontWeight:900,overflowWrap:"anywhere",margin:"2px 0"}}>{r.staff_name||"Mfanyakazi"} — {r.action==="out"?"anataka KUTOKA / wants to CLOCK OUT":"anataka KUINGIA / wants to CLOCK IN"}</div>
      <div style={{fontSize:12.5,lineHeight:1.45}}>Yuko umbali wa {far} · dakika {mins} zilizopita / {mins} min ago{r.reason?<><br/>💬 “{r.reason}”</>:null}{r.lat!=null&&r.lng!=null?<><br/><a href={"https://www.google.com/maps?q="+r.lat+","+r.lng} target="_blank" rel="noopener" style={{color:"#fff",fontWeight:800}}>🗺️ Ona alipo / See where on map</a></>:null}</div>
      {r.lat!=null&&r.lng!=null&&<GpsMap lat={Number(r.lat)} lng={Number(r.lng)} acc={r.accuracy_m}/>}
      <div style={{display:"flex",gap:8,marginTop:10}}>
        <button disabled={!!busy} onClick={()=>decide(r,true)} style={{flex:2,padding:"13px 8px",border:0,borderRadius:12,background:"#0F766E",color:"#fff",fontWeight:800,fontSize:15,cursor:"pointer"}}>{busy===r.id?"…":"✅ Idhinisha / Approve"}</button>
        <button disabled={!!busy} onClick={()=>decide(r,false)} style={{flex:1,padding:"13px 8px",border:0,borderRadius:12,background:"#B42318",color:"#fff",fontWeight:800,fontSize:14,cursor:"pointer"}}>❌ Kataa</button>
      </div>
      {err&&<div style={{marginTop:8,fontSize:12,fontWeight:700,background:"rgba(0,0,0,.35)",padding:"6px 8px",borderRadius:8}}>{err}</div>}
    </div>);
}

function OrderAlert({orders,onOpen}){
  const seen=useRef(null);
  const [q,setQ]=useState([]);
  useEffect(()=>{
    const list=orders||[];
    if(seen.current===null){ if(list.length){ seen.current=new Set(list.map(o=>o.id)); } return; }
    const fresh=list.filter(o=>!seen.current.has(o.id));
    fresh.forEach(o=>seen.current.add(o.id));
    const hot=fresh.filter(o=>o.status==="pending"&&o.source!=="manual"&&Date.now()-new Date(o.created_at||o.time)<20*60000);
    if(!hot.length) return;
    setQ(p=>[...hot,...p]);
    try{ if(navigator.vibrate) navigator.vibrate([200,100,200,100,400]); }catch(e){}
    try{ const AC=window.AudioContext||window.webkitAudioContext; if(AC){ const c=new AC(); [[660,0],[880,.18],[1175,.36]].forEach(([f,d])=>{ const o=c.createOscillator(),g=c.createGain(); o.frequency.value=f; o.type="sine"; g.gain.setValueAtTime(.0001,c.currentTime+d); g.gain.exponentialRampToValueAtTime(.35,c.currentTime+d+.02); g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+d+.3); o.connect(g); g.connect(c.destination); o.start(c.currentTime+d); o.stop(c.currentTime+d+.32); }); setTimeout(()=>{ try{c.close();}catch(e){} },1500); } }catch(e){}
  },[orders]);
  useEffect(()=>{
    if(!q.length||!document.hidden) return;
    const old=document.title; let on=true; const id=setInterval(()=>{ document.title=on?"🔔 Oda mpya! / New order!":old; on=!on; },900);
    const vis=()=>{ if(!document.hidden){ document.title=old; clearInterval(id); } }; document.addEventListener("visibilitychange",vis);
    return ()=>{ clearInterval(id); document.title=old; document.removeEventListener("visibilitychange",vis); };
  },[q.length]);
  if(!q.length) return null;
  const o=q[0]; const nm=(o.customer||o.customer_name||"Mteja"); const num=waPhone(o.phone||o.customer_phone);
  const msg="Habari "+nm.split(" ")[0]+"! Tumepokea oda yako ya Jiko La Bibi JJJ: "+(o.items||"")+(o.total>0?" ("+fmt(o.total)+")":"")+". Tunaiandaa sasa. Asante! 🙏";
  const close=()=>setQ(p=>p.slice(1));
  return (
    <div role="alert" className="oc-a" style={{position:"fixed",top:8,left:8,right:8,zIndex:400,maxWidth:520,margin:"0 auto",background:"linear-gradient(135deg,#065f46,#10b981)",color:"#fff",borderRadius:16,padding:"12px 14px",boxShadow:"0 10px 34px rgba(0,0,0,.45)",fontFamily:"sans-serif",animation:"ocSlide .35s ease-out"}}>
      <style>{OC_CSS}</style>
      <div style={{display:"flex",alignItems:"center",gap:10}}>
        <span className="oc-a" style={{fontSize:28,display:"inline-block",animation:"ocRing .5s ease-in-out 6"}}>🔔</span>
        <div style={{minWidth:0,flex:1}}>
          <div style={{fontSize:10.5,fontWeight:800,letterSpacing:".8px",opacity:.9}}>ODA MPYA! / NEW ORDER!{q.length>1?" (+"+(q.length-1)+")":""}</div>
          <div style={{fontFamily:"Georgia,serif",fontSize:16,fontWeight:900,overflowWrap:"anywhere"}}>{nm}{o.total>0?" · "+fmt(o.total):""}</div>
          <div style={{fontSize:12,opacity:.92,overflowWrap:"anywhere"}}>{o.items}</div>
        </div>
        <button onClick={close} aria-label="Funga" style={{background:"rgba(255,255,255,.2)",border:"none",color:"#fff",borderRadius:99,width:30,height:30,fontSize:15,cursor:"pointer",flexShrink:0}}>✕</button>
      </div>
      <div style={{display:"flex",gap:8,marginTop:10}}>
        <button onClick={()=>{ onOpen(); close(); }} style={{flex:1,background:"#fff",color:"#065f46",border:"none",borderRadius:99,padding:"9px 8px",fontSize:12.5,fontWeight:800,cursor:"pointer"}}>📋 Fungua / Open</button>
        {num&&<button onClick={()=>{ window.open("https://wa.me/"+num+"?text="+encodeURIComponent(msg),"_blank"); close(); }} style={{flex:1,background:"#0F7A3F",color:"#fff",border:"2px solid #fff",borderRadius:99,padding:"8px 8px",fontSize:12.5,fontWeight:800,cursor:"pointer"}}>💬 Jibu / Reply</button>}
      </div>
    </div>
  );
}

function QuickLook({onGoTo,limited=false}){
  const {t}=useT();
  const {orders=[],stock={}}=useAdmin();
  const [live,setLive]=useState(null);        // names on shift now (null = unknown)
  const [open,setOpen]=useState(0);           // shifts missing a clock-out
  const [rate,setRate]=useState(null);        // new customer ratings
  const [offerOn,setOfferOn]=useState(null);  // festival gift switch
  useEffect(()=>{
    let alive=true;
    async function load(){
      try{
        const {supabase}=await Promise.resolve(SUPA); if(!supabase) return;
        const since=new Date(Date.now()-20*36e5).toISOString();
        const [a,r,f]=await Promise.all([
          supabase.from("attendance_log").select("*").gte("at",since).order("at",{ascending:true}).limit(300),
          supabase.from("service_ratings").select("id",{count:"exact",head:true}).eq("status","new"),
          supabase.from("site_flags").select("*").eq("id","main").limit(1),
        ]);
        if(!alive) return;
        if(!a.error){ const rs=await remoteSet(supabase); const sh=attShifts((a.data||[]).filter(x=>x.status!=="rejected"),Date.now()); setLive(sh.filter(x=>x.flag==="live").map(x=>x.name)); setOpen(sh.filter(x=>x.flag==="hakutoka"&&!rs.has(String(x.staff_id))).length); }
        if(!r.error) setRate(r.count||0);
        if(!f.error&&f.data&&f.data[0]&&"festival_offer_on" in f.data[0]) setOfferOn(!!f.data[0].festival_offer_on);
      }catch(e){ /* tiles just stay quiet */ }
    }
    load(); const id=setInterval(load,60000);
    return ()=>{ alive=false; clearInterval(id); };
  },[]);
  const pending=(orders||[]).filter(o=>o.status==="pending").length;
  const soldOut=Object.values(stock||{}).filter(Boolean).length;
  const fest=useMemo(()=>festivalFor(),[]);
  const tile=(c,big,label,sub,go)=>(
    <button onClick={()=>onGoTo(go)} style={{textAlign:"left",cursor:"pointer",background:c+"14",border:"1.5px solid "+c+"66",borderRadius:14,padding:"12px 12px 10px",minHeight:86,fontFamily:"sans-serif",color:t.text}}>
      <div style={{fontSize:10,fontWeight:800,letterSpacing:".6px",color:c}}>{label}</div>
      <div style={{fontFamily:"Georgia,serif",fontSize:28,fontWeight:900,lineHeight:1.15,color:t.text}}>{big}</div>
      <div style={{fontSize:10.5,color:t.dim2,lineHeight:1.35,overflowWrap:"anywhere"}}>{sub}</div>
    </button>);
  return (
    <div style={{marginBottom:10}}>
      <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,margin:"2px 2px 6px"}}>⚡ MUHTASARI WA HARAKA / QUICK LOOK</div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        {tile(t.gr,live===null?"–":live.length,"👥 KAZINI SASA / ON SHIFT",live===null?"Hakuna tataarifa / no data":(live.length?live.slice(0,3).join(", ")+(live.length>3?" +"+(live.length-3):""):"Hakuna aliyeingia / nobody clocked in")+(open>0?" · ⚠ "+open+" amesahau kutoka / forgot":""),"mahudhurio")}
        {tile(pending>0?t.rd:t.gr,pending,"⏳ ODA ZINAZOSUBIRI / ORDERS WAITING",pending>0?"Bonyeza kuona / tap to see":"Hakuna — safi / none — all clear","maagizo")}
        {!limited&&tile(soldOut>0?t.gold:t.gr,soldOut,"⚠️ ZIMEISHA / SOLD OUT",soldOut>0?"Bidhaa zilizowekwa IMEISHA / items marked sold out":"Hakuna kilichoisha / nothing sold out","menu")}
        {!limited&&tile(rate>0?t.gold:t.gr,rate===null?"–":rate,"⭐ MAONI MAPYA / NEW FEEDBACK",rate>0?"Wateja wametoa maoni — hesabu pointi / customers left ratings":"Hakuna mapya / nothing new","pointi")}
      </div>
      {fest&&!limited&&<button onClick={()=>onGoTo("tovuti")} style={{display:"block",width:"100%",textAlign:"left",cursor:"pointer",marginTop:8,background:fest.colors[0]+"18",border:"1.5px solid "+fest.colors[0]+"88",borderRadius:14,padding:"10px 12px",fontFamily:"sans-serif",color:t.text}}>
        <div style={{fontSize:10,fontWeight:800,letterSpacing:".6px",color:t.gold}}>🎉 SIKUKUU / FESTIVAL</div>
        <div style={{fontSize:13.5,fontWeight:800,marginTop:2}}>{fest.hat} {fest.sw} — {fest.onDay?"leo! / today!":"siku "+fest.daysLeft+" / "+fest.daysLeft+" day"+(fest.daysLeft>1?"s":"")}</div>
        <div style={{fontSize:11,color:t.dim2,marginTop:2}}>Zawadi ya sikukuu / Free gift: <b style={{color:offerOn?t.gr:t.dim2}}>{offerOn===null?"?":(offerOn?"IMEWASHWA / ON":"IMEZIMWA / OFF")}</b> · gusa kubadilisha / tap to change</div>
      </button>}
    </div>);
}

/* ── Menu items that still have no picture (built-in + added items; hidden ones are skipped) ── */
function missingPhotoList(menuEdits,customItems){
  const ed=menuEdits||{};
  const b=menu.filter(m=>!(ed[m.id]&&ed[m.id].hidden)&&!((ed[m.id]&&ed[m.id].ph)||m.photo)).map(m=>({k:"b-"+m.id,id:m.id,kind:"b",name:(ed[m.id]&&ed[m.id].sw)||m.name.sw,em:(ed[m.id]&&ed[m.id].em)||m.emoji||"🍽️"}));
  const c=(customItems||[]).filter(x=>!(x.ph&&String(x.ph).trim())).map(x=>({k:"c-"+x.id,id:x.id,kind:"c",name:x.sw,em:x.em||"🍽️"}));
  return [...b,...c];
}

/* ── Leo: "Needs you" list. One place that says what wants the owner today; every row opens the right tab. ── */
function NeedsYouPanel({onGoTo}){
  const {t}=useT();
  const {menuEdits={},customItems=[]}=useAdmin();
  const [d,setD]=useState(null);
  const [expanded,setExpanded]=useState(false);   // null = still loading (show nothing, no flash)
  useEffect(()=>{
    let alive=true;
    async function load(){
      const out={};
      try{
        const {supabase}=await Promise.resolve(SUPA); if(!supabase) return;
        const since=new Date(Date.now()-20*36e5).toISOString();
        const [a,k,e,c,m]=await Promise.all([
          supabase.from("attendance_log").select("*").gte("at",since).order("at",{ascending:true}).limit(300),
          supabase.from("sales_inbox").select("id",{count:"exact",head:true}).eq("status","new"),
          supabase.from("wakala_entries").select("day,kind,amount").limit(3000),
          supabase.from("wakala_counts").select("day,cash,mpesa,tigo,airtel,halo,bank").order("day",{ascending:false}).order("id",{ascending:false}).limit(30),
          supabase.from("staff_members").select("id,active,name"),
        ]);
        if(!a.error){ const rs=await remoteSet(supabase); const fg=attShifts((a.data||[]).filter(x=>x.status!=="rejected"),Date.now()).filter(x=>x.flag==="hakutoka"&&!rs.has(String(x.staff_id))); out.open=fg.length; out.openNames=[...new Set(fg.map(x=>(x.name||"?").split(" ")[0]))]; }
        if(!k.error) out.inbox=k.count||0;
        if(!e.error&&!c.error){
          const E=e.data||[], C=c.data||[];
          out.wkUse=E.length>0||C.length>0;
          if(C.length){
            const l=C[0], tot=["cash","mpesa","tigo","airtel","halo","bank"].reduce((q,f)=>q+Number(l[f]||0),0);
            const exp=E.filter(x=>x.day<=l.day).reduce((q,x)=>q+(x.kind==="seed"||x.kind==="commission"?1:-1)*Number(x.amount||0),0);
            out.wkDiff=Math.round(tot-exp);
          }
          out.wkToday=C.some(x=>x.day===darISO());
        }
        try{ const q=await supabase.from("client_issues").select("id",{count:"exact",head:true}).eq("cleared",false).gte("at",new Date(Date.now()-24*36e5).toISOString()); if(!q.error) out.issues=q.count||0; }catch(x){ /* table not made yet: no row */ }
        if(!m.error){
          const actRows=(m.data||[]).filter(x=>x.active!==false); const act=actRows.map(x=>String(x.id));
          let on=null,ow=0; try{ const r=await supabase.rpc("push_status"); if(!r.error&&r.data&&r.data.ok){ on=new Set((r.data.staff||[]).map(String)); ow=Number(r.data.owners)||0; } }catch(x){ /* quiet */ }
          if(on&&act.length){ const ownIds=new Set(actRows.filter(isOwnerStaff).map(x=>String(x.id))); out.push={n:act.length,on:act.filter(i=>on.has(i)||(ow>0&&ownIds.has(i))).length}; }
        }
      }catch(x){ /* the list just stays short */ }
      if(alive) setD(out);
    }
    load(); const id=setInterval(load,90000);
    return ()=>{ alive=false; clearInterval(id); };
  },[]);
  if(d===null) return <div style={{fontSize:12,padding:"8px 10px",border:"1px solid "+t.border,borderRadius:10,marginBottom:8,color:t.dim}}>Inahitaji wewe / Needs you · Inapakia / Loading</div>;
  const darH=Number(new Intl.DateTimeFormat("en-US",{timeZone:"Africa/Dar_es_Salaam",hour:"numeric",hourCycle:"h23"}).format(new Date()));
  const money=n=>"TZS "+(PRES?MASK:Math.abs(n).toLocaleString("en-US"));
  const miss=missingPhotoList(menuEdits,customItems);
  const rows=[];
  if(d.open>0){ const nm=(d.openNames||[]).slice(0,4).join(", "); rows.push({k:"clk",c:t.rd,ic:"⏱️",sw:"Zamu "+d.open+" hazijafungwa — amesahau kutoka"+(nm?": "+nm:""),en:d.open+" shift"+(d.open>1?"s":"")+" never clocked out (forgot)"+(nm?": "+nm:""),go:"mahudhurio"}); }
  if(d.wkDiff!=null&&d.wkDiff<0) rows.push({k:"wks",c:t.rd,ic:"💵",sw:"Wakala: upungufu "+money(d.wkDiff),en:"Wakala count is short",go:"wakala"});
  if(d.wkDiff!=null&&d.wkDiff>0) rows.push({k:"wke",c:"#ff9800",ic:"💵",sw:"Wakala: ziada "+money(d.wkDiff),en:"Wakala count is over, check the entries",go:"wakala"});
  if(d.wkUse&&!d.wkToday&&darH>=20) rows.push({k:"wkn",c:t.gold,ic:"💵",sw:"Hesabu ya Wakala ya leo bado haijaingia",en:"Today's Wakala count is not in yet",go:"wakala"});
  if(d.inbox>0) rows.push({k:"inb",c:t.gold,ic:"📥",sw:"Ujumbe "+d.inbox+" mpya kwenye Kikasha",en:d.inbox+" new in Sales Inbox",go:"kikasha"});
  if(miss.length>0) rows.push({k:"pic",c:t.gold,ic:"📷",sw:"Vitu "+miss.length+" kwenye menyu havina picha",en:miss.length+" menu item"+(miss.length>1?"s":"")+" without a photo",go:"menu",pre:()=>{ try{ localStorage.setItem("jlb_fold_mnphotos","1"); }catch(x){ /* ignore */ } }});
  if(d.issues>0) rows.push({k:"iss",c:t.gold,ic:"📱",sw:"Matatizo "+d.issues+" kwenye simu za wafanyakazi (saa 24)",en:d.issues+" staff phone problem"+(d.issues>1?"s":"")+" in the last 24 h",go:"mahudhurio",pre:()=>{ try{ localStorage.setItem("jlb_fold_issues","1"); }catch(x){ /* ignore */ } }});
  if(d.push&&d.push.on<d.push.n) rows.push({k:"psh",c:t.dim2,ic:"🔔",sw:"Wafanyakazi "+d.push.on+"/"+d.push.n+" wamewasha taarifa za simu",en:d.push.on+" of "+d.push.n+" staff have phone alerts on",go:"mahudhurio"});
  const hot=rows.some(r=>r.c===t.rd);
  const col=rows.length===0?t.gr:hot?t.rd:t.gold;
  return (
    <div style={{border:"2px solid "+col,background:col+"12",borderRadius:14,padding:"10px 10px 6px",marginBottom:10,fontFamily:"sans-serif"}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:"0.5px",textTransform:"uppercase",color:rows.length===0?t.gr:t.text,marginBottom:6}}>🧭 Inahitaji wewe / Needs you{rows.length>0?" · "+rows.length:""}</div>
      {rows.length===0&&<div style={{fontSize:12.5,color:t.text,padding:"4px 2px 8px",lineHeight:1.4}}>✅ Kila kitu kiko sawa sasa. / All clear right now.</div>}
      {(expanded?rows:rows.slice(0,2)).map(r=>(
        <button key={r.k} type="button" onClick={()=>{ if(r.pre) r.pre(); onGoTo(r.go); }} style={{display:"flex",alignItems:"center",gap:9,width:"100%",boxSizing:"border-box",minHeight:48,textAlign:"left",cursor:"pointer",background:t.cardBg||"transparent",border:"1px solid "+r.c,borderLeft:"4px solid "+r.c,borderRadius:10,padding:"7px 10px",marginBottom:6,color:t.text,fontFamily:"sans-serif"}}>
          <span aria-hidden="true" style={{fontSize:18,flexShrink:0}}>{r.ic}</span>
          <span style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><span style={{display:"block",fontSize:12.5,fontWeight:700,lineHeight:1.3}}>{r.sw}</span><span style={{display:"block",fontSize:10.5,color:t.dim2,lineHeight:1.3}}>{r.en}</span></span>
          <span aria-hidden="true" style={{color:t.dim2,fontSize:16,flexShrink:0}}>›</span>
        </button>))}
      {rows.length>2&&<button type="button" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} style={{minHeight:32,width:"100%",background:"none",color:t.gold,border:"none",fontWeight:700,fontSize:11,cursor:"pointer"}}>{expanded?"Fupisha / Show fewer":"Tazama tahadhari zote / All alerts ("+rows.length+")"}</button>}
    </div>);
}


// ═══ MAPIGO YA BIASHARA / BUSINESS PULSE — one glance at sales, costs, profit, best days and top sellers ═══
function PulseCard(){
  const {t,presenterMode}=useT();
  const tint=a=>t.dim2.replace(/[\d.]+\)$/,Math.round(a*25)/100+")");
  const {includeStaffCosts,itemCosts,synced,ledgerRevision}=useAdmin();
  const [days,setDays]=useState(14);
  const [raw,setRaw]=useState(null);   // {sales,costs} for the last 60 days, or "err"
  useEffect(()=>{
    let alive=true;
    (async()=>{
      try{
        const {supabase}=await Promise.resolve(SUPA); if(!supabase){ if(alive) setRaw("err"); return; }
        const end=dateStrET(), start=hrAdd(end,-59).slice(0,7)+"-01";
        const [sales,costs]=await Promise.all([pagedFinanceRows("sales","sale_date",start,end,"id,sale_date,item_id,total_price,item_name,quantity"),pagedFinanceRows("daily_costs","cost_date",start,end,"cost_date,amount,category,description")]);
        if(alive) setRaw({sales,costs});
      }catch{ if(alive) setRaw("err"); }
    })();
    return ()=>{ alive=false; };
  },[ledgerRevision]);
  const money=n=>presenterMode?"•••":Number(n||0).toLocaleString();
  const D=useMemo(()=>{
    if(!raw||raw==="err"||!synced) return null;
    const end=dateStrET();
    const keep=c=>includeStaffCosts||c.category!=="staff";
    const all=costDailyRows138(raw.sales,raw.costs,itemCosts,includeStaffCosts), by=Object.fromEntries(all.map(r=>[r.d,r]));
    const sBy=Object.fromEntries(all.map(r=>[r.d,r.s]));
    const dayList=(n,off)=>Array.from({length:n},(_,i)=>{ const d=hrAdd(end,-(n-1-i)-off); return by[d]||{d,s:0,...costGroups138([],0),c:0,p:0,recorded:false}; });
    const cur=dayList(days,0), prev=dayList(days,days);
    const sum=(a,k)=>a.reduce((x,y)=>x+y[k],0);
    const rev=sum(cur,"s"), cost=sum(cur,"c"), prevRev=sum(prev,"s");
    const inCur=x=>x.sale_date>=cur[0].d&&x.sale_date<=end;
    const itemMap={}; raw.sales.filter(inCur).forEach(x=>{ const k=String(x.item_name||"?"); const o=itemMap[k]||(itemMap[k]={n:k,rev:0,q:0}); o.rev+=Number(x.total_price)||0; o.q+=Number(x.quantity)||0; });
    const items=Object.values(itemMap).sort((a,b)=>b.rev-a.rev).slice(0,5);
    const catMap={}; raw.costs.filter(keep).filter(x=>!isInventoryPurchase(x)).filter(x=>x.cost_date>=cur[0].d&&x.cost_date<=end).forEach(x=>{ const k=String(x.category||"other"); catMap[k]=(catMap[k]||0)+(Number(x.amount)||0); });
    const groups=costGroups138(raw.costs.filter(x=>x.cost_date>=cur[0].d&&x.cost_date<=end),raw.sales.filter(inCur).reduce((a,r)=>a+saleCost(r,itemCosts),0),includeStaffCosts);
    if(groups.item!==0)catMap.item_costs=groups.item;
    const cats=Object.entries(catMap).sort((a,b)=>b[1]-a[1]).slice(0,5);
    // average sales per weekday over the 60 days, only counting days that had sales
    const wd=Array.from({length:7},()=>({t:0,n:0}));
    Object.keys(sBy).forEach(d=>{ if(sBy[d]>0){ const w=(new Date(d+"T12:00:00Z").getUTCDay()+6)%7; wd[w].t+=sBy[d]; wd[w].n++; } });
    const wdAvg=wd.map(x=>x.n?x.t/x.n:0);
    return {cur,rev,cost,net:rev-cost,prevRev,items,cats,groups,wdAvg,spark:cur.map(x=>x.p),forecast:forecast141(raw.sales,raw.costs,itemCosts,includeStaffCosts,end),drivers:profitDrivers139(raw.sales,raw.costs,raw.sales,raw.costs,itemCosts,includeStaffCosts,cur[0].d,end),months:monthlyStaff138(raw.costs,cur[0].d.slice(0,7)+"-01",end,true)};
  },[raw,days,includeStaffCosts,itemCosts,synced]);
  const Frame=({children})=><Card style={{padding:"14px 14px 12px",marginBottom:10,border:"1px solid "+t.gold+"44"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap",marginBottom:10}}>
      <div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:800,letterSpacing:".45px",color:t.gold}}>MAPIGO YA BIASHARA / BUSINESS PULSE</div>
      <div role="group" aria-label="Siku / Days" style={{display:"flex",gap:4}}>{[7,14,30].map(n=><button type="button" key={n} onClick={()=>setDays(n)} aria-pressed={days===n} style={{minWidth:44,minHeight:32,padding:"4px 10px",borderRadius:16,border:"1px solid "+(days===n?t.gold:t.border),background:days===n?t.gold+"22":"transparent",color:days===n?t.gold:t.dim,fontFamily:"sans-serif",fontSize:11.5,fontWeight:800,cursor:"pointer"}}>{n}d</button>)}</div>
    </div>{children}</Card>;
  if(raw===null||!synced&&raw!=="err") return <Frame><div style={{height:150,borderRadius:12,background:tint(0.3333333333333333)}} aria-label="Inapakia / Loading"/></Frame>;
  if(!D) return <Frame><p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Takwimu hazikupakia. Vuta chini kuonyesha upya. / Could not load the numbers. Refresh to try again.</p></Frame>;
  const chg=D.prevRev>0?Math.round((D.rev-D.prevRev)/D.prevRev*100):null;
  const margin=D.rev>0?Math.round(D.net/D.rev*100):0;
  const n=D.cur.length,avg=D.rev/n;
  const sp=D.spark, smx=Math.max(1,...sp.map(Math.abs)), SW=90, SH=26;
  const spPts=sp.map((v,i)=>(i/(Math.max(1,sp.length-1))*SW).toFixed(1)+","+(SH/2-(v/smx)*(SH/2-2)).toFixed(1)).join(" ");
  const wdN=["Jtt","Jnn","Jtn","Alh","Iju","Jmo","Jpi"], wdMx=Math.max(1,...D.wdAvg), best=D.wdAvg.indexOf(Math.max(...D.wdAvg));
  const tile=(lab,val,col,sub)=><div style={{flex:"1 1 96px",minWidth:0,background:col+"12",border:"1px solid "+col+"33",borderRadius:12,padding:"8px 10px"}}>
    <div style={{fontFamily:"sans-serif",fontSize:9.5,fontWeight:800,color:t.dim2,letterSpacing:".6px"}}>{lab}</div>
    <div style={{fontFamily:"Georgia,serif",fontSize:17,fontWeight:900,color:col,margin:"2px 0",overflowWrap:"anywhere"}}>{val}</div>
    {sub&&<div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:700,color:t.dim2}}>{sub}</div>}</div>;
  const secLbl={fontFamily:"sans-serif",fontSize:10,fontWeight:800,letterSpacing:"1px",color:t.dim2,margin:"14px 0 6px"};
  return <Frame>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
      {tile("MAUZO / SALES",money(D.rev),t.gold,chg==null||chg>500?"— vs ya awali / prev":(chg>=0?"▲ +":"▼ ")+chg+"% vs ya awali / prev")}
      {tile("GHARAMA / COSTS",money(D.cost),t.rd,D.rev>0?Math.round(D.cost/D.rev*100)+"% ya mauzo / of sales":"—")}
      {tile("FAIDA / PROFIT",money(D.net),D.net>=0?t.gr:t.rd,margin+"% ya mauzo / of sales")}
    </div>
    <p style={{fontFamily:"system-ui,sans-serif",fontSize:11,color:t.dim,lineHeight:1.45,margin:"8px 0 0"}}>{FINANCE_FORMULA} · {includeStaffCosts?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded"}</p>
    <CostSplit138 groups={D.groups} staff={includeStaffCosts}/>
    <Forecast141 data={D.forecast}/>
    <ProfitDrivers139 data={D.drivers} status={D.drivers?"ok":"unavailable"}/>
    <div style={secLbl}>MAUZO KILA SIKU / DAILY SALES</div><CostTimeline138 rows={D.cur} staff={includeStaffCosts} months={D.months} start={D.cur[0].d.slice(0,7)+"-01"} end={D.cur[D.cur.length-1].d}/>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,marginTop:8,fontFamily:"sans-serif",fontSize:11,color:t.dim}}>
      <span>Wastani wa mauzo / Daily sales average: <b style={{color:t.gr}}>{money(Math.round(avg))}</b><span style={{display:"block",fontSize:10}}>Mwenendo kabla ya mishahara / Trend before staff pay</span></span>
      <svg viewBox={"0 0 "+SW+" "+SH} width={SW} height={SH} aria-label="Mwenendo kabla ya mishahara / Trend before staff pay"><line x1="0" x2={SW} y1={SH/2} y2={SH/2} stroke={t.border} strokeWidth=".8"/><polyline points={spPts} fill="none" stroke={t.bl} strokeWidth="1.8" strokeLinejoin="round"/></svg>
    </div>
    <div style={secLbl}>SIKU ZENYE MAUZO MAZURI / BEST WEEKDAYS (wastani / average)</div>
    <div style={{display:"flex",alignItems:"flex-end",gap:5,height:74}}>
      {D.wdAvg.map((v,i)=><div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-end",height:"100%",minWidth:0}}>
        <div style={{width:"100%",height:Math.max(3,Math.round(v/wdMx*52)),borderRadius:5,background:i===best&&v>0?"linear-gradient(180deg,"+t.gr+","+t.gr+"66)":"linear-gradient(180deg,"+t.gold+"cc,"+t.gold+"44)"}}/>
        <div style={{fontFamily:"sans-serif",fontSize:9.5,fontWeight:i===best?800:600,color:i===best?t.gr:t.dim2,marginTop:3}}>{wdN[i]}</div>
      </div>)}
    </div>
    {D.wdAvg[best]>0&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,marginTop:4}}>🏆 Siku bora / Best day: <b style={{color:t.gr}}>{["Jumatatu","Jumanne","Jumatano","Alhamisi","Ijumaa","Jumamosi","Jumapili"][best]}</b> · {money(Math.round(D.wdAvg[best]))}</div>}
    {D.items.length>0&&<><div style={secLbl}>VINAVYOUZA ZAIDI / TOP SELLERS</div>
      {D.items.map((x,i)=><div key={x.n} style={{marginBottom:7}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:11.5,fontWeight:700,color:t.text,marginBottom:3}}><span style={{minWidth:0,overflowWrap:"anywhere"}}>{i+1}. {x.n}</span><span style={{flexShrink:0}}>{money(x.rev)} · ×{x.q}</span></div>
        <div style={{height:7,borderRadius:4,background:tint(0.4),overflow:"hidden"}}><div style={{width:Math.max(3,x.rev/D.items[0].rev*100)+"%",height:"100%",borderRadius:4,background:"linear-gradient(90deg,"+t.gold+","+t.gr+")"}}/></div>
      </div>)}</>}
    {D.cats.length>0&&<><div style={secLbl}>PESA INAKWENDA WAPI / WHERE THE MONEY GOES</div>
      <div style={{display:"flex",height:12,borderRadius:6,overflow:"hidden",marginBottom:8}}>{D.cats.map(([k,v],i)=><div key={k} title={k} style={{width:(D.cost>0?Math.max(0,v/D.cost*100):0)+"%",background:[t.rd,t.gold,t.bl,t.pu,t.gr][i%5]}}/>)}</div>
      {D.cats.map(([k,v],i)=><div key={k} style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:11.5,color:t.text,marginBottom:3}}><span><i style={{display:"inline-block",width:9,height:9,borderRadius:3,background:[t.rd,t.gold,t.bl,t.pu,t.gr][i%5],marginRight:6}}/>{k==="item_costs"?"Gharama za bidhaa zilizouzwa / Configured item costs":COST_LABEL_135[k]||k}</span><b>{money(v)} · {D.cost>0?Math.round(v/D.cost*100):0}%</b></div>)}</>}
  </Frame>;
}
// V4.0-131: display-only financial overview. No writes or new data queries.
function LeoMoneyHero({dark,presenterMode,synced,gross,net,overhead,itemCost,groups,includeStaffCosts,dailyGoal,count,onGoTo}) {
  const ink=dark?"#F4F7FC":"#FFFFFF", muted="#CBD5E1", gold="#F4D48A", good="#6EE7B7", bad="#FDA4AF";
  const money=n=>!synced||n==null?"—":presenterMode?"TZS •••":"TZS "+Number(n).toLocaleString("en-US");
  const total=overhead+itemCost;
  const margin=gross>0&&net!=null?Math.round(net/gross*1000)/10:null;
  const achieved=dailyGoal>0?Math.max(0,Math.round(gross/dailyGoal*100)):0;
  const goalWidth=Math.min(100,achieved);
  const loss=net!=null&&net<0;
  const profitColor=loss?bad:good;
  const max=Math.max(0,gross,groups.goods,groups.operations);
  const costWidth=v=>max>0?Math.max(0,Math.min(100,v/max*100)):0;
  const salesWidth=max>0?Math.max(0,Math.min(100,gross/max*100)):0;
  const tile=(label,amount,color,icon)=><div style={{minWidth:0,padding:"12px 10px",border:"1px solid rgba(255,255,255,.13)",borderRadius:13,background:"rgba(255,255,255,.07)"}}>
    <div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,fontWeight:700,color:muted,marginBottom:7,lineHeight:1.35}}><i className={"ti "+icon} aria-hidden="true" style={{color,fontSize:16}}/>{label}</div>
    <div style={{fontSize:"clamp(16px,4.6vw,24px)",lineHeight:1.2,fontWeight:850,color,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere"}}>{money(amount)}</div>
  </div>;
  return <section aria-label="Leo — Hali ya biashara / Today's business" style={{position:"relative",borderRadius:21,background:"radial-gradient(ellipse at 100% 0%, #253C60 0, transparent 55%), linear-gradient(145deg,#0B1F45,#0A1629 76%)",border:"1px solid #B893482F",boxShadow:dark?"0 12px 32px #0005":"0 10px 28px #0B1F4528",padding:14,overflow:"hidden",marginBottom:12,fontFamily:"system-ui,sans-serif",color:ink}}>
    <div style={{position:"absolute",top:0,left:16,right:16,height:2,background:"linear-gradient(90deg,transparent,#E0B85B,transparent)"}}/>
    <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"flex-start",marginBottom:8}}>
      <div style={{minWidth:0}}><h2 style={{fontSize:18,lineHeight:1.2,fontWeight:800,margin:"0 0 2px"}}>Leo / Today</h2>
      <div style={{fontSize:11,color:muted}}>{today()} · Dar es Salaam</div></div>
      <span style={{display:"inline-flex",alignItems:"center",gap:5,fontSize:10,color:synced?good:gold,border:"1px solid rgba(255,255,255,.15)",borderRadius:99,padding:"5px 7px",maxWidth:"42%",lineHeight:1.2}}><span aria-hidden="true" style={{width:7,height:7,flexShrink:0,borderRadius:"50%",background:synced?good:gold}}/>{synced?"Imesawazishwa / Synced":"Inasubiri / Waiting"}</span>
    </div>
    <div style={{display:"flex",alignItems:"center",gap:6,color:muted,fontSize:12,fontWeight:650}}><i className="ti ti-chart-bar" aria-hidden="true" style={{color:gold,fontSize:17}}/>Mauzo / Sales</div>
    <div style={{fontSize:"clamp(25px,8.5vw,45px)",fontWeight:850,color:gold,fontVariantNumeric:"tabular-nums",lineHeight:1.18,margin:"4px 0 5px",overflowWrap:"anywhere"}}>{money(gross)}</div>
    <div style={{fontSize:11,color:muted,marginBottom:10}}>{synced?count+" rekodi za mauzo / sales records":"Inasubiri takwimu / Waiting for data"}</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      {tile("Gharama / Costs",total,bad,"ti-wallet")}
      {tile("Faida ya makadirio / Est. profit",net,net==null?muted:profitColor,"ti-chart-line")}
      {tile("Matumizi / Recorded spending",groups.cashSpending,bad,"ti-cash")}
      {tile("Salio la makadirio / Recorded cash surplus",gross-groups.cashSpending,gold,"ti-coins")}
    </div>
    <div style={{fontSize:10.5,lineHeight:1.45,color:muted,marginTop:7}}>
      {FINANCE_FORMULA} ·
      <span style={{color:gold}}> {includeStaffCosts?"Wafanyakazi wamejumuishwa / Staff included":"Bila wafanyakazi / Staff excluded"}</span>
      {synced&&net==null&&<span style={{display:"block"}}>Faida bado haiwezi kukadiriwa / Profit not yet available.</span>}
    </div>
    <CostSplit138 groups={groups} staff={includeStaffCosts} ready={synced} ink compact/>
    {synced&&net!=null&&gross>0&&<div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,borderTop:"1px solid #ffffff20",paddingTop:9,marginTop:9}}>
      <span style={{fontSize:12,color:muted}}>Asilimia ya faida / Profit margin</span><strong style={{fontSize:18,color:profitColor,fontVariantNumeric:"tabular-nums"}}>{margin}%</strong>
    </div>}
    {synced&&!presenterMode&&max>0&&<div style={{marginTop:12}} aria-label="Mauzo dhidi ya gharama / Sales versus costs">
      {[["Mauzo / Sales",gold,salesWidth],["Bidhaa / Goods",gold,costWidth(groups.goods)],["Uendeshaji / Operations","#7DD3FC",costWidth(groups.operations)]].map(([label,color,width])=><div key={label} style={{display:"grid",gridTemplateColumns:"92px minmax(0,1fr)",alignItems:"center",gap:8,marginTop:7}}><span style={{fontSize:11,color:muted}}>{label}</span><div style={{height:8,borderRadius:7,background:"#ffffff1c",overflow:"hidden"}}><div style={{height:"100%",width:width+"%",background:color,borderRadius:7}}/></div></div>)}
    </div>}
    <div style={{marginTop:11,padding:"9px 12px",borderRadius:13,background:"#ffffff0b",border:"1px solid #ffffff1c"}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",fontSize:12,fontWeight:700}}><span>Lengo la leo / Daily goal</span><span style={{color:goalWidth>=100?good:gold}}>{synced&&dailyGoal>0?achieved+"%":"—"}</span></div>
      {dailyGoal>0?<><div role="progressbar" aria-label="Lengo la leo / Daily goal" aria-valuenow={synced?goalWidth:0} aria-valuemin={0} aria-valuemax={100} style={{background:"#ffffff18",height:9,borderRadius:99,margin:"9px 0 6px",overflow:"hidden"}}><div style={{height:"100%",width:(synced?goalWidth:0)+"%",borderRadius:99,background:goalWidth>=100?good:"linear-gradient(90deg,#C2933D,#F4D48A)"}}/></div>
      <div style={{fontSize:11,color:muted}}>{!synced?"Inasubiri / Waiting":achieved>=100?"Lengo limefikiwa / Goal reached":presenterMode?"Bado / Not reached":money(Math.max(0,dailyGoal-gross))+" imebaki / remaining"}</div></>:<button type="button" onClick={()=>onGoTo("malengo")} style={{background:"none",color:gold,border:"none",padding:"5px 0",minHeight:44,fontSize:12,fontWeight:700,cursor:"pointer"}}>Weka lengo / Set goal ›</button>}
    </div>
  </section>;
}

function leoRange146(mode,chosen,day=today()){
  const d=new Date(day+"T12:00:00Z");
  if(mode==="today")return {start:day,end:day,label:"Leo — "+day};
  if(mode==="yesterday"){const y=hrAdd(day,-1);return {start:y,end:y,label:"Jana — "+y};}
  if(mode==="week"){const start=hrAdd(day,-daysSinceWeekStart(d.getUTCDay()));return {start,end:day,label:"Wiki Hii, Jumamosi-Ijumaa ("+start+" hadi "+day+")"};}
  if(mode==="month"){const start=day.slice(0,7)+"-01";return {start,end:day,label:"Mwezi Huu ("+start+" hadi "+day+")"};}
  return {start:chosen,end:chosen,label:chosen};
}
function LeoTab({onGoTo,flags=[]}) {
  const {t, dark, presenterMode} = useT();
  const {todaySales,todayGross,todayItemCost,todayCosts,itemCosts,includeStaffCosts,synced,goals,updateSale,deleteSale,updateCost,deleteCost,customItems} = useAdmin();
  const [editRec,setEditRec]=useState(null);
  const [editType,setEditType]=useState("sale");
  const [reportMode,setReportMode]=useState("today");
  const [reportDate,setReportDate]=useState(today());
  const [waSending,setWaSending]=useState(false);
  const [previewText,setPreviewText]=useState(null);
  function getReportRange(){return leoRange146(reportMode,reportDate);}
  async function sendPickedDateWhatsApp(){
    if(waSending)return;setWaSending(true);
    try{
      const {start,end,label} = getReportRange();
      const [rangeSales,rangeCosts]=await Promise.all([pagedFinanceRows("sales","sale_date",start,end),pagedFinanceRows("daily_costs","cost_date",start,end)]);
      const f=financeTotals(rangeSales,rangeCosts,itemCosts,includeStaffCosts);
      setPreviewText(buildDailyReportText(rangeSales,f.gross,f.overhead,f.net,label,rangeCosts,computeCatMix(rangeSales,f.included,customItems),f.item,includeStaffCosts,f.missing));
    } catch {setPreviewText("Imeshindwa kupakia ripoti / Could not load complete report. Jaribu tena / Try again.");
    } finally { setWaSending(false); }
  }
  const catMixL=useMemo(()=>computeCatMix(todaySales,todayCosts,customItems),[todaySales,todayCosts,customItems]);
  // Goal ring follows the day (or week / month) chosen in "Tuma Ripoti" below
  const selR=getReportRange();
  const selIsToday=selR.start===today()&&selR.end===today();
  const [selG,setSelG]=useState(null);
  useEffect(()=>{
    if(selIsToday) return;
    let alive=true; const key=selR.start+"|"+selR.end;
    (async()=>{
      try{
        const sales=await pagedFinanceRows("sales","sale_date",selR.start,selR.end);
        const v=(sales||[]).filter(x=>x.sale_date>=selR.start&&x.sale_date<=selR.end).reduce((a,x)=>a+Number(x.total_price||0),0);
        if(alive) setSelG({key,val:v});
      }catch{ if(alive) setSelG({key,val:null}); }
    })();
    return ()=>{ alive=false; };
  },[selR.start,selR.end,selIsToday]);
  const selKey=selR.start+"|"+selR.end;
  const selGross=selIsToday?todayGross:(selG&&selG.key===selKey?selG.val:null);
  const selGoal=selR.start===selR.end?goals.daily:(reportMode==="week"?goals.weekly:(reportMode==="month"?goals.monthly:0));
  const selShort=selIsToday?"Leo/Today":(reportMode==="yesterday"?"Jana/Yday":(reportMode==="week"?"Wiki/Week":(reportMode==="month"?"Mwezi/Month":selR.start.slice(5))));
  const todayFinancial=financeTotals(todaySales,todayCosts,itemCosts,includeStaffCosts);
  const viewOverhead=todayFinancial.overhead;
  const viewNet=todayFinancial.missing?null:todayFinancial.net;
  const h=Number(new Intl.DateTimeFormat("en-US",{timeZone:BIZ_TZ,hour:"numeric",hourCycle:"h23"}).format(new Date()));
  const alerts=[];
  if(synced&&todayGross===0&&h>9) alerts.push({c:t.rd,msg:"Hakuna mauzo bado leo. / No sales recorded yet today."});
  const todayGroups=costGroups138(todayCosts,todayItemCost||0,includeStaffCosts);
  if(synced&&todayGroups.operations>todayGross*0.5&&todayGross>0) alerts.push({c:t.rd,msg:"Gharama za uendeshaji zimezidi nusu ya mauzo. / Operating costs exceed half of sales."});
  if(synced&&includeStaffCosts&&todayGroups.staff!==0) alerts.push({c:t.pu,msg:"Malipo ya wafanyakazi yameandikwa leo; yanatenganishwa na uendeshaji. / Staff payments recorded today; shown separately from operations."});
  return (
    <div style={{padding:"12px clamp(10px,3vw,22px) 24px",maxWidth:1000,margin:"0 auto"}}>
      <FocusDeck title="Leo / Today">
        <FocusPanel key="overview" sw="Muhtasari" en="Overview" icon="ti-dashboard">
      <NeedsYouPanel onGoTo={onGoTo}/>
      <LeoMoneyHero dark={dark} presenterMode={presenterMode} synced={synced} gross={todayGross} net={viewNet} overhead={viewOverhead} itemCost={todayItemCost||0} groups={todayGroups} includeStaffCosts={includeStaffCosts} dailyGoal={goals.daily} count={todaySales.length} onGoTo={onGoTo}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8,marginBottom:12}}>
        <button onClick={()=>onGoTo("ingiza")} style={{minHeight:56,display:"flex",alignItems:"center",justifyContent:"center",gap:7,padding:"9px 8px",borderRadius:13,border:"1px solid "+t.gold2,background:dark?"#D4AF37":"#0B1F45",color:dark?"#0B1F45":"#FFFFFF",cursor:"pointer",fontFamily:"system-ui,sans-serif",textAlign:"left"}}><i className="ti ti-plus" aria-hidden="true" style={{fontSize:21}}/><span style={{fontSize:12,fontWeight:750,lineHeight:1.35}}>Ingiza / Record<br/><span style={{fontSize:10,fontWeight:500}}>Mauzo & gharama / Sales & costs</span></span></button>
        <button onClick={()=>onGoTo("ripoti")} style={{minHeight:56,display:"flex",alignItems:"center",justifyContent:"center",gap:7,padding:"9px 8px",borderRadius:13,border:"1px solid "+t.border,background:t.cardBg,color:t.text,cursor:"pointer",fontFamily:"system-ui,sans-serif",textAlign:"left"}}><i className="ti ti-file-analytics" aria-hidden="true" style={{fontSize:21,color:t.gold}}/><span style={{fontSize:12,fontWeight:750,lineHeight:1.35}}>Ripoti / Reports<br/><span style={{fontSize:10,fontWeight:500,color:t.dim2}}>Historia / History</span></span></button>
      </div>
      {flags.length>0&&(()=>{const warn=flags.some(f=>f.c==="warn");const gc=warn?"#ffb300":"#2ecc71";return (
        <button className="jiko-glow" onClick={()=>onGoTo("akili")} style={{"--glow":gc,display:"block",width:"100%",textAlign:"left",cursor:"pointer",background:gc+"18",border:"2px solid "+gc,borderRadius:14,padding:"11px 13px",marginBottom:10,fontFamily:"sans-serif",color:t.text}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:5}}>
            <span style={{fontSize:11,fontWeight:800,letterSpacing:"0.5px",textTransform:"uppercase",color:warn?t.gold:t.gr}}>🔔 Tahadhari / Alert · Chakula vs Vinywaji</span>
            <span style={{fontSize:10,fontWeight:700,color:t.dim2,flexShrink:0}}>Akili ›</span>
          </div>
          {flags.slice(0,2).map((f,i)=><div key={i} style={{fontSize:12,lineHeight:1.45,marginTop:i?5:0}}>{f.msg}</div>)}
          {flags.length>2&&<div style={{fontSize:10,color:t.dim2,marginTop:5}}>+{flags.length-2} zaidi / more — bonyeza / tap</div>}
        </button>);})()}
      <PaymentCloseLoader143 onGoTo={onGoTo}/>
      <PulseCard/>
      {alerts.map((a,i)=><div key={i} style={{borderLeft:"3px solid "+a.c,background:a.c+"12",borderRadius:"0 10px 10px 0",padding:"8px 12px",marginBottom:6,fontFamily:"sans-serif",fontSize:"12px",color:a.c,lineHeight:1.4}}>{a.msg}</div>)}
        </FocusPanel>
        <FocusPanel key="sales" sw="Mauzo" en="Sales" icon="ti-cash">
      <FoodDrinkCard mix={catMixL}/>
      {todaySales.length>0&&(
        <Card fold={"leo-sales"} style={{padding:"1rem"}}>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Today's Sales / Mauzo ya Leo ({todaySales.length}) — Tap ✏️ to edit</p>
          {todaySales.slice(0,15).map((s,i)=><SaleRow key={s.id||i} sale={s} onEdit={r=>{setEditType("sale");setEditRec(r);}} i={i}/>)}
        </Card>
      )}
{todaySales.length===0&&<FocusMessage>Hakuna mauzo leo / No sales today</FocusMessage>}
        </FocusPanel>
        <FocusPanel key="expenses" sw="Gharama" en="Expenses" icon="ti-wallet">
      <RunCostCard/>
      {todayCosts.length>0&&(
        <Card fold={"leo-costs"} style={{padding:"1rem",marginTop:10}}>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.rd,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Today's Expenses / Gharama za Leo ({todayCosts.length}) — Tap ✏️ to edit</p>
          {todayCosts.slice(0,15).map((c,i)=><CostRow key={c.id||i} cost={c} onEdit={r=>{setEditType("cost");setEditRec(r);}} i={i}/>)}
        </Card>
      )}
{todayCosts.length===0&&<FocusMessage>Hakuna gharama leo / No expenses today</FocusMessage>}
        </FocusPanel>
        <FocusPanel key="operations" sw="Uendeshaji" en="Operations" icon="ti-clock">
      <OpenClockCard lang="both"/>
      <QuickLook onGoTo={onGoTo}/>
        </FocusPanel>
        <FocusPanel key="share" sw="Ripoti" en="Share report" icon="ti-brand-whatsapp">
      <Card fold={"leo-wa"} foldDef={false} style={{padding:"1rem"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}><IconBadge emoji="💬" color={"#0F7A3F"}/><p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Tuma Ripoti / Send Report</p></div>
        <div style={{display:"flex",gap:5,marginBottom:10,flexWrap:"wrap"}}>
          {[["today","Leo"],["yesterday","Jana"],["week","Wiki Hii"],["month","Mwezi Huu"],["custom","Chagua Tarehe"]].map(([k,l])=>(
            <button key={k} onClick={()=>setReportMode(k)} style={{padding:"6px 12px",borderRadius:99,border:"1px solid "+(reportMode===k?t.gold:t.border),background:reportMode===k?t.gold+"18":"transparent",color:reportMode===k?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:"11px",fontWeight:reportMode===k?700:400,cursor:"pointer"}}>{l}</button>
          ))}
        </div>
        {reportMode!=="custom" && <div style={{marginBottom:10,padding:"9px 12px",borderRadius:10,background:t.gold+"12",display:"flex",alignItems:"center",gap:7}}>
          <i className="ti ti-calendar" style={{fontSize:14,color:t.gold}}/>
          <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text}}>{getReportRange().start} → {getReportRange().end}</span>
        </div>}
        {reportMode==="custom" && <input type="date" value={reportDate} onChange={e=>setReportDate(e.target.value)} max={today()} style={{width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:8}}/>}
        <button onClick={sendPickedDateWhatsApp} disabled={waSending} style={{width:"100%",background:waSending?t.bg4:"rgba(37,211,102,0.12)",color:waSending?t.dim2:t.waInk,border:"1px solid "+(waSending?t.border:"rgba(37,211,102,0.3)"),borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:waSending?"default":"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <i className="ti ti-eye"/>{waSending?"Inapakia...":"Angalia Ripoti / Preview Report"}
        </button>
      </Card>
      {!selIsToday&&selGoal>0&&(
        <Card style={{padding:"1rem"}}>
          <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.dim2,textAlign:"center",marginBottom:6}}>{selR.label}</div>
          <div style={{display:"flex",justifyContent:"space-around",alignItems:"center"}}>
            <Ring label={selShort} current={selGross||0} goal={selGoal} color={goalColor(selGross||0,selGoal,t)} size={80}/>
            <div style={{textAlign:"center"}}>
              <div style={{fontFamily:"Georgia,serif",fontSize:15,fontWeight:900,color:t.gold}}>{presenterMode?"Lengo/Target":fmt(selGoal)}</div>
              <div style={{fontFamily:"sans-serif",fontSize:"9px",color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",marginTop:2}}>{selR.start===selR.end?"Daily Goal":(reportMode==="week"?"Weekly Goal":"Monthly Goal")}</div>
              <div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:800,marginTop:6,color:selGross==null?t.dim2:(selGross>=selGoal?t.gr:t.rd)}}>
                {selGross==null?"Inapakia… / Loading…":(selGross>=selGoal?"✅ Lengo limefikiwa / Goal cleared":(presenterMode?"Bado / Not yet":"Bado "+fmt(selGoal-selGross)+" / to go"))}
              </div>
            </div>
          </div>
        </Card>
      )}
        </FocusPanel>
      </FocusDeck>
      {editRec&&<EditModal type={editType} record={editRec} onSave={editType==="sale"?updateSale:updateCost} onDelete={editType==="sale"?deleteSale:deleteCost} onClose={()=>setEditRec(null)}/>}
      {previewText && (
        <div data-modal-bd="1" style={{position:"fixed",inset:0,background:"rgba(3,11,24,0.85)",zIndex:1000,display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"0 0 16px"}} onClick={e=>{if(e.target===e.currentTarget)setPreviewText(null);}}>
          <div style={{background:t.bg2,border:"1px solid "+t.border,borderRadius:"20px 20px 12px 12px",padding:18,width:"100%",maxWidth:480,maxHeight:"80vh",display:"flex",flexDirection:"column"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
              <span style={{fontFamily:"Georgia,serif",fontSize:15,fontWeight:700,color:t.gold}}>Ona Ripoti Kabla ya Kutuma / Preview</span>
              <button onClick={()=>setPreviewText(null)} style={{background:t.bg4,border:"none",color:t.dim,borderRadius:"50%",width:28,height:28,cursor:"pointer",fontSize:14}}>✕</button>
            </div>
            <div style={{background:t.bg4,borderRadius:12,padding:14,overflowY:"auto",flex:1,marginBottom:10}}>
              <pre style={{fontFamily:"sans-serif",fontSize:13,color:t.text,whiteSpace:"pre-wrap",margin:0,lineHeight:1.6}}>{previewText}</pre>
            </div>
            <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"0 0 10px",lineHeight:1.5}}>
              Nambari zisizo sahihi? Funga hii, fungua Mauzo au Gharama kwenye Leo, kisha bonyeza ✏️. Kwa tarehe iliyopita tumia Ripoti. / Wrong number? Close this, open Sales or Expenses in Leo, then tap ✏️. For a past date, use Reports.
            </p>
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>setPreviewText(null)} style={{flex:1,background:t.bg4,color:t.dim,border:"none",borderRadius:10,padding:12,fontSize:13,fontWeight:700,cursor:"pointer"}}>Funga / Close</button>
              <button onClick={()=>{sendTextToWhatsApp(previewText);setPreviewText(null);}} style={{flex:2,background:"rgba(37,211,102,0.15)",color:t.waInk,border:"1px solid rgba(37,211,102,0.4)",borderRadius:10,padding:12,fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
                <i className="ti ti-brand-whatsapp"/>Tuma Sasa / Send Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══ TAB 2: INGIZA ═══ */
function BurudaniWrap(){const {t}=useT();return <BurudaniAdmin t={t}/>;}
function MusicWrap(){const {t}=useT();return <MusicDJ t={t}/>;}
function KikashaWrap({mgr=false}){const {t,dark,presenterMode}=useT();if(presenterMode)return <p style={{padding:12,color:t.dim}}>Kikasha limefichwa / Inbox hidden in Presenter mode.</p>;return <Kikasha t={t} fmt={fmt} dark={dark} manager={mgr} showFinancialReport={!mgr} groupCosts={costGroups138} groupLabels={COST_GROUP_LABELS_138}/>;}
function IngizaTab({mgr=false}) {
  const {t} = useT();
  const {prices,recordSale,recordCost,allCosts,deleteCost,updateCost,customItems,menuEdits={},menuSections={},menuOrder={}} = useAdmin();
  const [mode,setMode]=useState("sale");
  const [date,setDate]=useState(today());
  const [sec,setSec]=useState(sections[0].id);
  const [item,setItem]=useState(null);
  const [qty,setQty]=useState(1);
  const [svc,setSvc]=useState("pickup");
  const [saleBusy,setSaleBusy]=useState(false);
  const [saleOk,setSaleOk]=useState(false);
  const [entryNotice,setEntryNotice]=useState("");
  const [serve,setServe]=useState("bottle");   // bottle | tot (spirits only)
  useEffect(()=>{ setServe("bottle"); },[item&&item.id]);
  const [costType,setCostType]=useState("daily");
  const [cat,setCat]=useState("gas");
  const [desc,setDesc]=useState("");
  const [amount,setAmount]=useState("");
  const [costBusy,setCostBusy]=useState(false);
  const [costOk,setCostOk]=useState(false);
  const [editRec,setEditRec]=useState(null);
  // Build virtual sections from custom items so they appear in Ingiza
  const customSections = useMemo(() => {
    const names = new Set();
    const builtIn = new Set(sections.map(secLabel));
    customItems.forEach(ci => { const n = ci.sectionName || "Bidhaa Mpya"; if(!builtIn.has(n)) names.add(n); });
    return Array.from(names).map((name, i) => ({
      id: "custom_sec_" + i,
      sectionName: name,
      name: { sw: name.split("/")[0].trim(), en: (name.includes("/") ? name.slice(name.indexOf("/")+1) : name).trim() }
    }));
  }, [customItems]);
  const allSections = [...sections, ...customSections].map((x,i)=>({x,i,k:x.sectionName||x.id}))
    .sort((a,b)=>secOrderOf(menuSections,a.k,a.i)-secOrderOf(menuSections,b.k,b.i)||a.i-b.i).map(o=>o.x);
  // Convert custom items to menu-item shape so the rest of the code works unchanged
  function customAsMenuItem(ci, secId) {
    return {
      id: ci.id,
      section: secId,
      name: { sw: ci.sw, en: ci.en || ci.sw },
      emoji: ci.em || "🍽️",
      price: parseInt(String(ci.pr).replace(/,/g, "")) || 0,
      photo: ci.ph || null,
      tot: totPrice(ci, ci.sectionName)
    };
  }
  let secItems;
  if (sections.find(s => s.id === sec)) {
    const bs = sections.find(s => s.id === sec);
    secItems = [
      ...menu.filter(m => m.section === sec && !menuEdits[m.id]?.hidden).map(m => withEdit(m, menuEdits)),
      ...customItems.filter(ci => ci.sectionName === secLabel(bs)).map(ci => customAsMenuItem(ci, sec))
    ];
  } else {
    const customSec = customSections.find(s => s.id === sec);
    secItems = customSec
      ? customItems.filter(ci => (ci.sectionName || "Bidhaa Mpya") === customSec.sectionName).map(ci => customAsMenuItem(ci, sec))
      : [];
  }
  secItems = secItems.map((x,i)=>({x,i})).sort((a,b)=>posOf(menuOrder,a.x.id,a.i)-posOf(menuOrder,b.x.id,b.i)||a.i-b.i).map(o=>o.x);
  const isToday=date===today();
  const recentCosts=allCosts.filter(c=>c.cost_date===date).slice(0,10);
  const DCATS=[{k:"gas",l:"Gas/Gesi"},{k:"utilities",l:"Umeme-Maji-Intaneti/Utilities"},{k:"staff",l:"Staff/Wafanyakazi"},{k:"ingredients",l:"Ingredients/Malighafi"},{k:"rent",l:"Rent/Pango"},{k:"matengenezo",l:"Matengenezo/Maintenance"},{k:"vifaa",l:"Vifaa/Materials"},{k:"equipment",l:"🧰 TV-Kamera/Equipment"},{k:"contractor",l:"Mkandarasi/Contractor"},{k:"walinzi",l:"🛡️ Mlinzi-Usafi/Guard-Cleaner (si staff)"},{k:"other",l:"Other/Nyingine"}];
  const BCATS=[{k:"bulk_ingredients",l:"🍚 Bulk Ingredients"},...BEV_CATS,{k:"equipment",l:"🔧 Equipment/Vifaa"},{k:"marketing",l:"📣 Marketing"},{k:"bulk_other",l:"📦 Other Bulk"}];
  const inp = {width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box"};
  const validDate=/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=BUSINESS_START_DATE&&date<=today();
  const unit=item?((serve==="tot"&&item.tot>0)?item.tot:(prices[item.id]??item.price??item.sizes?.[0]?.price??0)):0;
  const saleValid=validDate&&!!item&&Number.isSafeInteger(qty)&&qty>0&&Number.isFinite(Number(unit))&&Number(unit)>0;
  const costValid=validDate&&/^\d{1,10}$/.test(amount)&&Number(amount)>0;
  async function doSale(){if(!saleValid||saleBusy)return;setSaleBusy(true);setEntryNotice("");try{await recordSale(item,qty,svc,date,(serve==="tot"&&item.tot>0)?item.tot:undefined);setItem(null);setQty(1);setSaleOk(true);setEntryNotice("Imehifadhiwa / Saved and confirmed.");setTimeout(()=>setSaleOk(false),2000);}catch{setEntryNotice("Uhifadhi haujathibitishwa; hakiki rekodi kabla ya kurudia. / Save unconfirmed; check records before retrying.");}finally{setSaleBusy(false);}}
  async function doCost(){if(mgr||!costValid||costBusy)return;setCostBusy(true);setEntryNotice("");try{await recordCost(cat,desc,amount,date,costType);setAmount("");setDesc("");setCostOk(true);setEntryNotice("Imehifadhiwa / Saved and confirmed.");setTimeout(()=>setCostOk(false),2000);}catch{setEntryNotice("Uhifadhi haujathibitishwa; hakiki rekodi kabla ya kurudia. / Save unconfirmed; check records before retrying.");}finally{setCostBusy(false);}}
  return (
    <div style={{padding:"1rem"}}>
      {entryNotice&&<p role="status" style={{padding:10,background:t.bg3,borderRadius:9,fontSize:12,color:t.text,overflowWrap:"anywhere"}}>{entryNotice}</p>}
      <Card glow={!isToday} style={{padding:"1rem"}}>
        <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:isToday?t.gr:t.gold,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 6px"}}>{isToday?"Today / Leo":"Past Date / Tarehe Iliyopita"}</p>
        <input type="date" min={BUSINESS_START_DATE} max={today()} value={date} onChange={e=>setDate(e.target.value)} style={{...inp,border:"2px solid "+(isToday?t.gr:t.gold),fontWeight:700,fontSize:14,marginBottom:0,display:"block",minWidth:0,maxWidth:"100%",WebkitAppearance:"none",appearance:"none",minHeight:44}}/>
        {!isToday&&<p style={{fontFamily:"sans-serif",fontSize:"10px",color:t.gold,marginTop:5,marginBottom:0}}>Entering data for: {date}</p>}
      </Card>
      <div style={{display:"grid",gridTemplateColumns:mgr?"1fr":"repeat(3,minmax(0,1fr))",gap:8,margin:"10px 0"}}>
        <button onClick={()=>setMode("sale")} style={{padding:12,borderRadius:12,border:"2px solid "+(mode==="sale"?t.gr:t.border),background:mode==="sale"?t.gr+"18":"transparent",color:mode==="sale"?t.gr:t.dim2,fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:"pointer"}}>Sales / Mauzo</button>
        {!mgr&&<button onClick={()=>setMode("cost")} style={{padding:12,borderRadius:12,border:"2px solid "+(mode==="cost"?t.rd:t.border),background:mode==="cost"?t.rd+"18":"transparent",color:mode==="cost"?t.rd:t.dim2,fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:"pointer"}}>Expense / Gharama</button>}
        {!mgr&&<button onClick={()=>setMode("purchase")} style={{padding:10,borderRadius:12,border:"2px solid "+(mode==="purchase"?t.gold:t.border),background:mode==="purchase"?t.gold+"18":"transparent",color:mode==="purchase"?t.gold:t.dim2,fontSize:12,fontWeight:800}}>🛒 Manunuzi / Purchases</button>}
      </div>
      {mode==="sale"&&(
        <Card fold={"ing-item"} style={{padding:"1rem"}}>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 10px"}}>Select Item / Chagua Bidhaa</p>
          <div style={{display:"flex",gap:5,overflowX:"auto",marginBottom:10,scrollbarWidth:"none",paddingBottom:2}}>
            {allSections.map(s=><button key={s.id} onClick={()=>{setSec(s.id);setItem(null);}} style={{background:sec===s.id?t.gr+"18":"transparent",color:sec===s.id?t.gr:t.dim2,border:"1px solid "+(sec===s.id?(s.id.startsWith("custom_")?t.gold:t.gr):t.border),borderRadius:99,padding:"4px 10px",whiteSpace:"nowrap",fontFamily:"sans-serif",fontSize:"10px",fontWeight:sec===s.id?700:400,cursor:"pointer",flexShrink:0}}>{s.id.startsWith("custom_")?"✨ ":""}{s.name.sw.split(" ")[0]}</button>)}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:6,marginBottom:10}}>
            {secItems.map(it=>{
              const up=prices[it.id]??it.price??(it.sizes?it.sizes[0].price:0); const sel=item?.id===it.id;
              return <button key={it.id} onClick={()=>setItem(it)} style={{background:sel?t.gr+"18":t.bg4,color:sel?t.gr:t.text,border:"1.5px solid "+(sel?t.gr:t.border),borderRadius:10,padding:9,textAlign:"left",cursor:"pointer",transition:"all 0.15s"}}>
                <div style={{fontSize:18,marginBottom:2}}>{it.emoji}</div>
                <div style={{fontFamily:"sans-serif",fontSize:"11px",fontWeight:700,lineHeight:1.2}}>{it.name.sw}</div>
                <div style={{fontFamily:"sans-serif",fontSize:"10px",color:sel?t.gr+"aa":t.dim2,marginTop:2}}>{fmt(up)}</div>
              </button>;
            })}
          </div>
          {item&&<div>
            {item.tot>0&&<div style={{display:"flex",gap:8,marginBottom:10}}>
              {[["bottle","🍾 Chupa / Bottle",prices[item.id]??item.price],["tot","🥃 Toti / Shot",item.tot]].map(([k,l,pv])=><button key={k} onClick={()=>setServe(k)} style={{flex:1,padding:"10px 6px",borderRadius:10,border:"2px solid "+(serve===k?t.gold:t.border),background:serve===k?t.gold+"22":"transparent",color:serve===k?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:12,fontWeight:800,cursor:"pointer",lineHeight:1.3}}>{l}<div style={{fontSize:13,marginTop:2}}>{fmt(pv)}</div></button>)}
            </div>}
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
              <span style={{fontFamily:"sans-serif",fontSize:"11px",color:t.dim2,fontWeight:700}}>Qty:</span>
              <button onClick={()=>setQty(q=>Math.max(1,q-1))} style={{width:34,height:34,borderRadius:"50%",border:"1px solid "+t.border,background:t.bg4,color:t.text,fontWeight:900,fontSize:16,cursor:"pointer"}}>-</button>
              <span style={{fontFamily:"Georgia,serif",fontSize:"22px",fontWeight:900,color:t.text,minWidth:"28px",textAlign:"center"}}>{qty}</span>
              <button onClick={()=>setQty(q=>q+1)} style={{width:34,height:34,borderRadius:"50%",border:"1px solid "+t.border,background:t.bg4,color:t.text,fontWeight:900,fontSize:16,cursor:"pointer"}}>+</button>
              <span style={{marginLeft:"auto",fontFamily:"sans-serif",fontSize:"13px",fontWeight:700,color:t.gold}}>{fmt(((serve==="tot"&&item.tot>0)?item.tot:(prices[item.id]??item.price??(item.sizes?item.sizes[0].price:0)))*qty)}</span>
            </div>
            <div style={{display:"flex",gap:5,marginBottom:10}}>
              {[["pickup","Kuchukua"],["delivery","Delivery"],["dinein","Kula Hapa"]].map(([k,l])=><button key={k} onClick={()=>setSvc(k)} style={{flex:1,padding:"6px 4px",borderRadius:8,border:"1px solid "+(svc===k?t.gold:t.border),background:svc===k?t.gold+"18":"transparent",color:svc===k?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:"10px",fontWeight:svc===k?700:400,cursor:"pointer"}}>{l}</button>)}
            </div>
            <button onClick={doSale} disabled={saleBusy||!saleValid} style={{width:"100%",background:saleOk?"linear-gradient(135deg,"+t.gr+",#009940)":saleBusy?t.bg4:"linear-gradient(135deg,"+t.gr+",#009940)",color:saleBusy?t.dim2:t.onGr,border:"none",borderRadius:12,padding:13,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:saleBusy?"default":"pointer",transition:"all 0.3s"}}>
              {saleOk?"Ombi limetumwa / Submitted":saleBusy?"Saving...":"SAVE — "+item.name.sw+(serve==="tot"&&item.tot>0?" (Toti)":"")+" x"+qty}
            </button>
          </div>}
        </Card>
      )}
      {mode==="purchase"&&!mgr&&<PurchaseManager key={date} t={t} date={date}/>}
      {mode==="cost"&&!mgr&&(
        <Card fold={"ing-cost"} foldDef={false} style={{padding:"1rem"}}>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 10px"}}>Record Expense / Ingiza Matumizi</p>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginBottom:8}}>
            <button onClick={()=>{setCostType("daily");setCat("gas");}} style={{padding:10,borderRadius:10,border:"1.5px solid "+(costType==="daily"?t.bl:t.border),background:costType==="daily"?t.bl+"15":"transparent",color:costType==="daily"?t.bl:t.dim2,fontFamily:"sans-serif",fontSize:11,fontWeight:700,cursor:"pointer"}}>Daily / Kila Siku</button>
            <button onClick={()=>{setCostType("bulk");setCat("bulk_ingredients");}} style={{padding:10,borderRadius:10,border:"1.5px solid "+(costType==="bulk"?t.pu:t.border),background:costType==="bulk"?t.pu+"15":"transparent",color:costType==="bulk"?t.pu:t.dim2,fontFamily:"sans-serif",fontSize:11,fontWeight:700,cursor:"pointer"}}>Bulk / Jumla</button>
          </div>
          <div style={{background:t.bg4,borderRadius:8,padding:"6px 10px",marginBottom:10,fontFamily:"sans-serif",fontSize:"10px",color:t.dim2}}>
            {costType==="daily"?"Daily costs: gas, staff wages, small ingredients, rent.":"One-time bulk: big ingredient orders, drinks stock (cold drinks, beer, gin), equipment, marketing."}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginBottom:12}}>
            {(costType==="daily"?DCATS:BCATS).map(c=>{const isBev=c.k.startsWith("bulk_")&&BEV_CATS.some(x=>x.k===c.k);return <button key={c.k} onClick={()=>setCat(c.k)} style={{padding:"9px 8px",minHeight:42,borderRadius:10,border:"1.5px solid "+(cat===c.k?t.gold:t.border),background:cat===c.k?t.gold+"18":(isBev?t.pu+"0d":"transparent"),color:cat===c.k?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:"11px",lineHeight:1.2,fontWeight:cat===c.k?700:500,cursor:"pointer",minWidth:0,overflowWrap:"anywhere"}}>{c.l}</button>;})}
          </div>
          <p style={{fontSize:11,color:t.text,margin:"0 0 8px",fontWeight:700}}>Kundi / Group: {COST_GROUP_LABELS_138[costGroup138(cat)]}</p>
          <input value={desc} onChange={e=>setDesc(e.target.value)} placeholder={BEV_CATS.some(x=>x.k===cat)?"Maelezo / Details (e.g. Kreti 5 Kilimanjaro, Soda kreti 3)":cat==="walinzi"?"Jina na kazi / Name & job (e.g. Juma - Mlinzi, Desemba)":"Maelezo Kamili / Full description (e.g. Mkaa 10kg, Fundi Umeme - Switch)"} style={{...inp,marginBottom:8,minHeight:44,borderColor:!desc?t.gold+"55":t.border}}/>{!desc&&<p style={{fontFamily:"sans-serif",fontSize:"10px",color:t.gold,margin:"-3px 0 8px",fontStyle:"italic"}}>💡 Andika maelezo kamili kwa ripoti bora / Write full description for clearer reports</p>}
          <input type="number" inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Amount / Kiasi (TZS)" style={{...inp,marginBottom:6,minHeight:44}}/>
          <p style={{fontFamily:"Georgia,serif",fontSize:"15px",fontWeight:700,color:amount?t.rd:t.dim2,margin:"0 0 12px",minHeight:20}}>{amount?fmt(parseInt(amount)||0):"\u00a0"}</p>
          <button onClick={doCost} disabled={costBusy||!costValid} style={{width:"100%",background:costOk?"linear-gradient(135deg,"+t.gr+",#009940)":!amount?t.bg4:"linear-gradient(135deg,"+t.rd+",#a80018)",color:!amount?t.dim2:t.onGr,border:"none",borderRadius:12,padding:14,minHeight:48,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:!amount?"default":"pointer",transition:"all 0.3s"}}>
            {costOk?"Ombi limetumwa / Submitted":costBusy?"Saving...":"SAVE EXPENSE / HIFADHI GHARAMA"}
          </button>
        </Card>
      )}
      {!mgr&&recentCosts.length>0&&<Card fold={"ing-recent"} foldDef={false} style={{padding:"1rem",marginTop:10}}>
        <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Expenses for {date} — Tap ✏️ to edit</p>
        {recentCosts.map((c,i)=><CostRow key={c.id||i} cost={c} onEdit={setEditRec} i={i}/>)}
      </Card>}
      {editRec&&<EditModal type="cost" record={editRec} onSave={updateCost} onDelete={deleteCost} onClose={()=>setEditRec(null)}/>}
    </div>
  );
}

/* ═══ COMPARISON ROW ═══ */
function ComparisonRow({range, cStart, cEnd, currentGross}) {
  const {t} = useT();
  const [prevGross,setPrevGross] = useState(null);
  const [loaded,setLoaded] = useState(false);

  function getPreviousPeriod(){
    const day=today();
    if(range==="today")return {start:hrAdd(day,-1),end:hrAdd(day,-1),label:"Jana / Yesterday"};
    if(range==="yesterday")return {start:hrAdd(day,-2),end:hrAdd(day,-2),label:"Juzi / Day before"};
    if(range==="last7")return {start:hrAdd(day,-13),end:hrAdd(day,-7),label:"Siku 7 zilizopita / Previous 7 days"};
    if(range==="month"){
      const e=hrAdd(day.slice(0,7)+"-01",-1);
      return {start:e.slice(0,7)+"-01",end:e.slice(0,7)+"-"+String(Math.min(Number(day.slice(8)),Number(e.slice(8)))).padStart(2,"0"),label:"Mwezi uliopita hadi siku sawa / Prior month to same day"};
    }
    return null;
  }

  useEffect(()=>{
    let alive=true;setLoaded(false);setPrevGross(null);
    async function fetchPrev(){try{
      const p=getPreviousPeriod();if(!p)return;
      const data=await pagedFinanceRows("sales","sale_date",p.start,p.end,"id,total_price,sale_date");
      if(alive){setPrevGross(data.reduce((s,r)=>s+Number(r.total_price||0),0));setLoaded(true);}
    }catch{if(alive)setLoaded(false);}}
    fetchPrev();return()=>{alive=false;};
  },[range,cStart,cEnd]);

  if(range==="custom"||prevGross===null||!loaded) return null;
  const period = getPreviousPeriod(); if(!period) return null;
  const change = prevGross>0 ? Math.round((currentGross-prevGross)/prevGross*100) : null;
  const flat = change==null||Math.abs(change)<=3;
  const up = change >= 0;
  const trendColor = flat ? t.gold : (up ? t.gr : t.rd);
  const arrow = flat ? "→" : (up ? "▲" : "▼");
  return (
    <Card style={{padding:"12px 14px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
      <div>
        <div style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"0.5px"}}>Linganisha / Compare: {period.label}</div>
        <div style={{fontFamily:"sans-serif",fontSize:"11px",color:t.dim,marginTop:2}}>Awali / Previous: {fmt(prevGross)}</div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:5}}>
        <span style={{fontSize:18,color:trendColor}}>{arrow}</span>
        <span style={{fontFamily:"Georgia,serif",fontSize:22,fontWeight:900,color:trendColor}}>{change==null?"—":Math.abs(change)+"%"}</span>
      </div>
    </Card>
  );
}

/* ═══ TAB 3: RIPOTI ═══ */

/* ═══ STOREFRONT: publish Akili's top dishes to the public site (names + rank only, never money) ═══ */
const FAV_SECTIONS = ["mchele","standard","pilau","specials","jioni"];
const FAV_KINDS=[{kind:"soft",n:4,l:"🥤 Vinywaji Baridi / Soft drinks"},{kind:"beer",n:4,l:"🍺 Bia / Beer"},{kind:"spirits",n:4,l:"🥃 Gin na Pombe Kali / Gin & Spirits"}];
async function syncFavorites(sales,customItems){
  try{
    const {supabase}=await Promise.resolve(SUPA); if(!supabase) return {ok:false,why:"no-supabase"};
    const cust={}, cm={}; (customItems||[]).forEach(c=>{ cust[c.id]=c; cm[c.id]=c.sectionName||""; });
    const meals={}; menu.forEach(m=>{ if(FAV_SECTIONS.includes(m.section)) meals[m.id]=m; });
    const now=new Date().toISOString();
    // dishes the owner hid (in Tovuti or in Menyu) must never take one of the top slots — the next best sold one moves up
    const hid=new Set();
    const [hiddenFavs,hiddenMenu]=await Promise.all([hrPaged144(()=>supabase.from("popular_dishes").select("menu_id").eq("hidden",true),["menu_id"]),hrPaged144(()=>supabase.from("menu_item_edits").select("item_id").eq("hidden",true),["item_id"])]);
    hiddenFavs.forEach(x=>hid.add(x.menu_id));hiddenMenu.forEach(x=>hid.add(x.item_id));
    const lists=[];   // {kind, top:[[id,qty,label]]}
    // food: top 6 meals
    const tot={};
    (sales||[]).forEach(r=>{ if(meals[r.item_id]&&!hid.has(r.item_id)) tot[r.item_id]=(tot[r.item_id]||0)+(r.quantity||0); });
    const topFood=Object.entries(tot).filter(([,q])=>q>0).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([id,q])=>[id,q,meals[id].name.sw]);
    if(topFood.length>=2) lists.push({kind:"food",top:topFood});   // not enough sales yet -> site keeps default favorites
    // drinks: top 4 per class (menu.js drinks + custom items), classified the same way as Ripoti
    const menuById=Object.fromEntries(menu.map(m=>[m.id,m]));
    const dt={ soft:{}, beer:{}, spirits:{} };
    (sales||[]).forEach(r=>{
      if(!r.item_id||meals[r.item_id]||hid.has(r.item_id)) return;
      if(!menuById[r.item_id]&&!cust[r.item_id]) return;                       // only items the site can show
      const k=classifyItem(r.item_id,r.section_id,r.item_name,cm);
      if(dt[k]) dt[k][r.item_id]=(dt[k][r.item_id]||0)+(r.quantity||0);
    });
    FAV_KINDS.forEach(({kind,n})=>{
      const top=Object.entries(dt[kind]).filter(([,q])=>q>0).sort((a,b)=>b[1]-a[1]).slice(0,n)
        .map(([id,q])=>[id,q,(menuById[id]?menuById[id].name.sw:(cust[id]&&cust[id].sw))||id]);
      if(top.length) lists.push({kind,top});
    });
    let wrote=0, kindOk=true;
    for(const L of lists){
      const rows=L.top.map(([id,q,label],i)=>({menu_id:id,label,rank:i+1,units:q,kind:L.kind,updated_at:now}));
      let {error}=await supabase.from("popular_dishes").upsert(rows,{onConflict:"menu_id"});   // keeps pinned / hidden untouched
      if(error&&/kind/i.test(error.message||"")){                                            // drinks column not added yet
        kindOk=false; if(L.kind!=="food") continue;
        ({error}=await supabase.from("popular_dishes").upsert(rows.map(({kind,...r})=>r),{onConflict:"menu_id"}));
      }
      if(error) return {ok:false,why:error.message||"error"};
      wrote+=rows.length;
      let q=supabase.from("popular_dishes").delete().eq("pinned",false).eq("hidden",false).not("menu_id","in","("+L.top.map(([id])=>id).join(",")+")");
      if(kindOk){const {error:cleanupError}=await q.eq("kind",L.kind);if(cleanupError)return {ok:false,why:"Partial update: "+cleanupError.message};}
      // Without a kind column, never issue a cross-category cleanup.
    }
    return {ok:true,n:wrote,noKind:!kindOk};
  }catch(e){ return {ok:false,why:String(e.message||e)}; }
}

// Two-line time: Tanzania (server) on top, US Eastern underneath. a = time, b = optional end time, bText = text when there is no end time.
function DualT({a,b,pre="",bText,align="left"}){
  if(!a) return null;
  const f=(ts,z)=>{ try{ return new Date(ts).toLocaleTimeString("en-US",{timeZone:z,hour:"numeric",minute:"2-digit"}); }catch{ return "?"; } };
  const line=(z,lab,extra)=>pre+f(a,z)+(b?" → "+f(b,z):(extra?" → "+extra:""))+" "+lab;
  return (<span style={{display:"inline-block",lineHeight:1.35,textAlign:align,verticalAlign:"middle"}}>
    <span style={{display:"block"}}>{line(BIZ_TZ,"TZ",bText)}</span>
    <span style={{display:"block",opacity:.88,fontSize:"0.92em"}}>{line(US_TZ,"ET")}</span>
  </span>);
}
// ═══ MAHUDHURIO / ATTENDANCE — staff clock in/out at jikolabibijjj.com/kazi with a PIN; the server checks GPS is at the restaurant. Times shown in Tanzania (TZ) and Eastern (ET). ═══
const ATT_TZ=BIZ_TZ; // shifts, days and month limits follow Tanzania time
const ATT_LINK="https://jikolabibijjj.com/kazi";
function attDay(ts){ return dateStrET(new Date(ts)); }
function attDayLabel(ds){ return new Date(ds+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"}); }
// wall-clock time in Eastern Time -> ISO instant (handles daylight saving)
function etToIso(d,tm){
  const [y,mo,da]=d.split("-").map(Number); const [h,mi]=tm.split(":").map(Number);
  const target=Date.UTC(y,mo-1,da,h,mi); let guess=target;
  const fmt=new Intl.DateTimeFormat("en-US",{timeZone:ATT_TZ,hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
  for(let i=0;i<3;i++){
    const p=fmt.formatToParts(new Date(guess)); const g=k=>+p.find(x=>x.type===k).value;
    guess+=target-Date.UTC(g("year"),g("month")-1,g("day"),g("hour"),g("minute"));
  }
  return new Date(guess).toISOString();
}
// accepts "-6.7,39.1" or a long Google Maps link containing @lat,lng or !3dLAT!4dLNG or ?q=lat,lng
function parseLatLng(s){
  const str=String(s||"").trim();
  const m=str.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)||str.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)||str.match(/[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i)||str.match(/^\s*\(?(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)\)?\s*$/);
  if(!m) return null; const lat=+m[1], lng=+m[2];
  return (Math.abs(lat)<=90&&Math.abs(lng)<=180&&!(lat===0&&lng===0))?{lat,lng}:null;
}
// rows (ascending, not rejected) -> shifts per person
/* Phone problems reported quietly by the staff page (table client_issues). Plain words for the owner. */
const ISSUE_LBL={alerts:"Taarifa za simu / Phone alerts",gps:"Mahali (GPS) / Location",clock:"Kuingia/Kutoka / Clock in-out",pin:"PIN / Akaunti / Account",request:"Ombi la idhini / Approval request",break:"Mapumziko / Break",points:"Pointi / Points",wakala:"Hesabu ya Wakala / Wakala count",server:"Seva / Server",js:"Hitilafu ya ukurasa / Page error"};
const ISSUE_HINT={denied:"Taarifa/Location imezuiwa kwenye simu. / Blocked on the phone.",timeout:"GPS haikupata mahali. / GPS found no position.",nogeo:"Kivinjari hakina GPS. / No GPS in this browser.",too_far:"Yuko mbali na mgahawa. / Far from the restaurant.",weak_gps:"GPS dhaifu. / Weak GPS.",locked:"PIN imefungwa kwa majaribio mengi. / PIN locked after many tries.",ambiguous:"PIN inatumiwa na watu wawili. / Two people share this PIN.",inactive:"Akaunti haifanyi kazi. / Account not active.",no_pin:"Hana PIN. / No PIN set."};
function uaShort(ua){ const u=String(ua||""); const os=/iPhone|iPad/.test(u)?"iPhone":/Android/.test(u)?"Android":"?"; const model=(u.match(/Android [\d.]+; ([^;)]+)/)||[])[1]; const br=/FBAN|FBAV/.test(u)?"Facebook":/Instagram/.test(u)?"Instagram":/WhatsApp/.test(u)?"WhatsApp":/SamsungBrowser/.test(u)?"Samsung Browser":/Firefox/.test(u)?"Firefox":/Chrome/.test(u)?"Chrome":/Safari/.test(u)?"Safari":"?"; return os+(model?" "+model.trim():"")+" · "+br; }
function issueWhen(iso){ const d=new Date(iso); const f=z=>d.toLocaleString("en-GB",{timeZone:z,day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}); return f("Africa/Dar_es_Salaam")+" TZ · "+f("America/New_York")+" ET"; }
/* The owner's own staff entry (Mshauri) is covered by the owner phone alerts, so it counts as "on" when an owner phone is subscribed. */
const isOwnerStaff=x=>String((x&&x.name)||"").trim().toLowerCase()==="mshauri";
async function remoteSet(supabase){ /* staff on remote_ok work on US time: never counted as "forgot to clock out" */
  try{ const m=await supabase.from("staff_members").select("id").eq("remote_ok",true); if(m.error) return new Set(); return new Set((m.data||[]).map(x=>String(x.id))); }catch{ return new Set(); }
}
function attShifts(rows,nowMs){
  const by={}; rows.forEach(r=>{ (by[r.staff_id]=by[r.staff_id]||[]).push(r); });
  const out=[];
  Object.values(by).forEach(list=>{
    list.sort((a,b)=>new Date(a.at)-new Date(b.at));
    let cur=null;
    const push=(s)=>out.push(s);
    list.forEach(r=>{
      if(r.action==="in"){
        if(cur) push({...cur,flag:"hakutoka"});
        cur={staff_id:r.staff_id,name:r.staff_name,inAt:r.at,inId:r.id,manual:r.status==="manual"};
      }else{
        if(cur&&(new Date(r.at)-new Date(cur.inAt))<=20*36e5){
          push({...cur,outAt:r.at,outId:r.id,hours:(new Date(r.at)-new Date(cur.inAt))/36e5,manual:cur.manual||r.status==="manual"}); cur=null;
        }else{
          if(cur){ push({...cur,flag:"hakutoka"}); cur=null; }
          push({staff_id:r.staff_id,name:r.staff_name,outAt:r.at,outId:r.id,flag:"hakuingia",manual:r.status==="manual"});
        }
      }
    });
    if(cur){ const live=(nowMs-new Date(cur.inAt))<12*36e5; push({...cur,flag:live?"live":"hakutoka"}); }   /* 12 h = same rule as the "forgot to clock out" phone alert */
  });
  return out.sort((a,b)=>new Date(b.inAt||b.outAt)-new Date(a.inAt||a.outAt));
}

// ── Breaks: company rule = a 30-minute break for every 6 hours on duty ──
function brkMinutes(breaks,sid,fromMs,toMs,nowMs){
  let ms=0;
  (breaks||[]).forEach(b=>{
    if(String(b.staff_id)!==String(sid)) return;
    const bs=new Date(b.started_at).getTime(); if(bs<fromMs-60000||bs>toMs) return;
    let be=b.ended_at?new Date(b.ended_at).getTime():Math.min(nowMs,toMs);
    if(!b.ended_at&&nowMs-bs>4*36e5) be=bs;               // forgotten, never ended -> counts as 0
    ms+=Math.max(0,Math.min(be,toMs)-bs);
  });
  return Math.round(ms/60000);
}
function shiftBreak(s,breaks,nowMs){
  const from=new Date(s.inAt).getTime(); const to=s.outAt?new Date(s.outAt).getTime():nowMs;
  const h=Math.max(0,(to-from)/36e5); const req=Math.floor(h/6); const reqMin=req*30;
  const taken=brkMinutes(breaks,s.staff_id,from,to,nowMs);
  const list=(breaks||[]).filter(b=>String(b.staff_id)===String(s.staff_id)&&new Date(b.started_at).getTime()>=from-60000&&new Date(b.started_at).getTime()<=to).sort((a,b)=>new Date(a.started_at)-new Date(b.started_at));
  const open=list.find(b=>!b.ended_at&&nowMs-new Date(b.started_at).getTime()<=4*36e5);
  return {h,req,reqMin,taken,short:Math.max(0,reqMin-taken),ok:req===0||taken>=reqMin,list,open};
}

// V144: page HR reads with a stable tie-breaker. A failed page is never a partial success.
async function hrPaged144(makeQuery,orderColumns=["id"]){
  const result=[];
  for(let offset=0;;offset+=1000){
    let q=makeQuery();
    for(const col of orderColumns)q=q.order(col,{ascending:true});
    const {data,error,status}=await q.range(offset,offset+999);
    if(error||!Array.isArray(data)){const e=new Error(error?.message||"Incomplete HR records");e.missing=!!error&&(status===404||["PGRST205","42P01"].includes(error.code));throw e;}
    result.push(...data);
    if(data.length<1000)return result;
  }
}
function attendanceSummary144(active,shifts){
  const ids=new Set(active.map(x=>String(x.id)));
  const live=new Set(shifts.filter(x=>x.flag==="live"&&ids.has(String(x.staff_id))).map(x=>String(x.staff_id)));
  return {active:ids.size,live:live.size,notClocked:ids.size-live.size,missing:shifts.filter(x=>x.flag==="hakutoka"&&x.inAt).length};
}
function WorkforceAttendance144({active,shifts,ready,onRefresh,error}){
  const {t,presenterMode}=useT();
  if(presenterMode)return null;
  const d=attendanceSummary144(active,shifts);
  return <Card style={{padding:12,marginBottom:10}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}><b style={{fontSize:15,color:t.text}}>Mahudhurio sasa / Attendance now</b><button onClick={onRefresh} style={{minHeight:44,padding:"4px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.bg4,color:t.text}}>Sasisha / Refresh</button></div>
    {!ready?<p style={{color:t.dim,fontSize:12}}>{error?"Imeshindwa kupakia / Load failed":"Inapakia / Loading"}</p>:<>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6,marginTop:8}}>{[["Wafanyakazi hai / Active staff",d.active,t.text],["Wameingia sasa / Clocked in",d.live,t.gr],["Hawajaingia sasa / Not clocked in",d.notClocked,t.dim],["Hawakutoka / Missing clock-outs",d.missing,d.missing?t.rd:t.gr]].map(([l,v,c])=><div key={l} style={{background:t.bg4,padding:8,borderRadius:8,minWidth:0}}><div style={{fontSize:11,color:t.dim}}>{l}</div><b style={{fontSize:21,color:c}}>{v}</b></div>)}</div>
      <p style={{color:t.dim,fontSize:11,margin:"6px 0 0"}}>Hawajaingia si utoro. Hawakutoka: siku 35 zilizopita. / Not clocked in does not mean absent. Missing clock-outs: last 35 days.</p>
      {d.missing>0&&<div style={{marginTop:6,color:t.rd,fontSize:12,fontWeight:700}}>Kagua muda wa kutoka hapa chini / Review missing clock-outs below.</div>}
    </>}
  </Card>;
}
function AttendanceTab(){
  const {t}=useT();
  const {staff}=useAdmin();
  const [cfg,setCfg]=useState(null);           // attendance_settings row
  const [pins,setPins]=useState(new Set());
  const [rows,setRows]=useState(null);         // null = loading
  const [err,setErr]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState(null);
  const noteT=useRef(null);
  const [locIn,setLocIn]=useState("");
  const [radius,setRadius]=useState(150);
  const [pinFor,setPinFor]=useState(null);     // staff id whose PIN editor is open
  const [pinVal,setPinVal]=useState("");
  const [shown,setShown]=useState(null);       // {id,name,phone,pin} just set — shown once
  const [mStaff,setMStaff]=useState("");
  const [fixT,setFixT]=useState({});
  const [pz,setPz]=useState({conf:null,staff:[],owners:0,keys:null,mine:false}); // phone alerts (web push)
  const [iss,setIss]=useState(null);           // open staff-phone problems; null = table not made yet
  const [mDate,setMDate]=useState(dateStrET());
  const [mIn,setMIn]=useState("09:00");
  const [mOut,setMOut]=useState("");
  const [breaks,setBreaks]=useState([]);        // attendance_breaks rows
  const [brOk,setBrOk]=useState(true);          // false until migration_breaks.sql has been run
  const [detail,setDetail]=useState(null);      // staff id whose full clock in/out + breaks sheet is open
  const [setOpen,setSetOpen]=useState(false);   // settings group (location, PINs, link) — rarely needed
  const [bDay,setBDay]=useState("");
  const [bStart,setBStart]=useState("12:00");
  const [bLen,setBLen]=useState(30);
  const [rem,setRem]=useState({});               // staff id -> true when a manager may clock in from anywhere
  const [dTest,setDTest]=useState(null);        // distance test result {d,acc} or {err}
  const [remOk,setRemOk]=useState(true);         // false until the remote-approval SQL has been run
  const [waIn,setWaIn]=useState("");
  const [brkMin,setBrkMin]=useState(30);          // how long a break may last; staff see a countdown
  const [mapOpen,setMapOpen]=useState({});        // shift key -> true while its GPS map is shown
  const flash=(ok,msg)=>{ setNote({ok,msg}); clearTimeout(noteT.current); noteT.current=setTimeout(()=>setNote(null),ok?4000:9000); };
  const inp={width:"100%",boxSizing:"border-box",padding:"10px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg||"transparent",color:t.inputColor||t.text,fontFamily:"sans-serif",fontSize:14,marginBottom:8};
  const pill=(on,c)=>({fontFamily:"sans-serif",fontSize:11,fontWeight:700,padding:"8px 12px",borderRadius:99,cursor:"pointer",border:"1px solid "+(on?c:t.border),background:on?c+"22":"transparent",color:on?c:t.dim});
  const lbl={fontFamily:"sans-serif",fontSize:11,color:t.dim2,fontWeight:700};
  const head=(txt)=><div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8}}>{txt}</div>;
  async function sb(){ const {supabase}=await Promise.resolve(SUPA); return supabase; }
  async function load(){
    setErr("");setRows(null);
    try{
      const supabase=await sb();
      const since=new Date(Date.now()-35*864e5).toISOString();
      const [c,p,l]=await Promise.all([
        supabase.from("attendance_settings").select("*").eq("id","main").limit(1),
        hrPaged144(()=>supabase.from("staff_pins").select("staff_id"),["staff_id"]).then(data=>({data})),
        hrPaged144(()=>supabase.from("attendance_log").select("*").gte("at",since),["at","id"]).then(data=>({data:data.reverse()})),
      ]);
      const bad=c.error||p.error||l.error; if(bad){ setErr(bad.message||"error"); setRows([]); return; }
      const s=(c.data&&c.data[0])||null; setCfg(s); if(s&&s.radius_m) setRadius(s.radius_m);
      setPins(new Set((p.data||[]).map(x=>String(x.staff_id)))); setRows(l.data||[]);
      try{ const m=await hrPaged144(()=>supabase.from("staff_members").select("id,remote_ok"),["id"]).then(data=>({data})); if(m.error){ setRemOk(false); } else { setRemOk(true); const o={}; (m.data||[]).forEach(x=>{ if(x.remote_ok) o[String(x.id)]=true; }); setRem(o); } }catch{ setRemOk(false); }
      if(s&&s.owner_wa!=null) setWaIn(String(s.owner_wa||""));
      if(s&&s.break_minutes!=null) setBrkMin(Number(s.break_minutes)||30);
      try{ const br=await hrPaged144(()=>supabase.from("attendance_breaks").select("*").gte("started_at",since),["started_at","id"]).then(data=>({data:data.reverse()})); if(br.error){ setBrOk(false); setBreaks([]); } else { setBrOk(true); setBreaks(br.data||[]); } }catch{ setBrOk(false); setBreaks([]); }
    }catch(e){ setErr(String(e.message||e)); setRows([]); }
  }
  useEffect(()=>{ load(); const h=()=>load(); window.addEventListener("att-refresh",h); return ()=>window.removeEventListener("att-refresh",h); },[]);
  async function issLoad(){
    try{ const supabase=await sb(); const {data,error}=await supabase.from("client_issues").select("*").eq("cleared",false).order("at",{ascending:false}).limit(30); setIss(error?null:(data||[])); }catch(e){ setIss(null); }
  }
  async function issClear(){
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("client_issues").update({cleared:true}).eq("cleared",false); if(error) throw error; setIss([]); flash(true,"✓ Imefutwa / Cleared"); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  useEffect(()=>{ pzLoad(); issLoad(); },[]);  
  async function toggleRem(st){
    const on=!rem[String(st.id)]; setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("staff_members").update({remote_ok:on}).eq("id",st.id); if(error) throw error; setRem(p=>({...p,[String(st.id)]:on})); flash(true,on?"✓ "+st.name.split(" ")[0]+" sasa anaweza kuingia popote / can now clock in from anywhere":"✓ "+st.name.split(" ")[0]+" lazima awe mgahawani / must be at the restaurant"); }
    catch(e){ flash(false,"✗ "+String(e.message||e)+" — endesha SQL ya Mahudhurio / run the Attendance SQL"); }
    setBusy(false);
  }
  async function saveBrk(m){
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("attendance_settings").update({break_minutes:m}).eq("id","main"); if(error) throw error; setBrkMin(m); flash(true,"✓ Mapumziko sasa ni dakika "+m+" / Break is now "+m+" min"); }
    catch(e){ flash(false,"✗ "+String(e.message||e)+" — endesha SQL ya Mapumziko / run the Break SQL"); }
    setBusy(false);
  }
  async function saveWa(){
    setBusy(true);
    try{ const supabase=await sb(); const num=waIn.replace(/\D/g,""); const {error}=await supabase.from("attendance_settings").update({owner_wa:num||null}).eq("id","main"); if(error) throw error; setWaIn(num); flash(true,"✓ Namba imehifadhiwa / Number saved"); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }

  const active=(staff||[]).filter(s=>s.active!==false);
  const configured=!!(cfg&&cfg.lat!=null&&cfg.lng!=null);
  const okRows=(rows||[]).filter(r=>r.status!=="rejected");
  const rejected=(rows||[]).filter(r=>r.status==="rejected").slice(0,10);
  const shifts=useMemo(()=>attShifts(okRows.slice().reverse(),Date.now()),[rows]);  
  const live=shifts.filter(s=>s.flag==="live");
  // week starts Saturday (same as the rest of Msimamizi)
  const d0=new Date(dateStrET()+"T12:00:00"); d0.setDate(d0.getDate()-((d0.getDay()+1)%7)); const weekStart=dateStrET(d0);
  const week={}; shifts.forEach(s=>{ if(s.inAt&&attDay(s.inAt)>=weekStart){ const w=(week[s.staff_id]=week[s.staff_id]||{name:s.name,h:0,days:new Set(),open:0}); if(s.hours) w.h+=s.hours; w.days.add(attDay(s.inAt)); if(s.flag==="hakutoka") w.open++; } });
  const byDay={}; shifts.forEach(s=>{ const k=attDay(s.inAt||s.outAt); (byDay[k]=byDay[k]||[]).push(s); });
  const dayKeys=Object.keys(byDay).sort().reverse().slice(0,10);
  const nm=id=>{ const s=active.find(x=>String(x.id)===String(id)); return s?s.name:"?"; };
  const issFold=iss===null?null:(
<Fold id="issues" def={false} badge={iss.length} title="📱 MATATIZO YA SIMU ZA WAFANYAKAZI / STAFF PHONE PROBLEMS" style={{padding:"12px 14px",marginBottom:12}}>
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"0 0 8px",lineHeight:1.5}}>Ukurasa wa wafanyakazi (/kazi) hukutumia ujumbe mfupi wenyewe kitu kikishindikana. Hakuna PIN wala mahali pa mtu vinavyotumwa. / The staff page quietly reports when something fails. No PINs or locations are sent.</p>
        {iss.length===0&&<div style={{fontFamily:"sans-serif",fontSize:12.5,color:t.text,padding:"2px 0 4px"}}>✅ Hakuna matatizo. / No problems.</div>}
        {iss.map(x=>(<div key={x.id} style={{fontFamily:"sans-serif",borderTop:"1px solid "+t.gold+"22",padding:"8px 0",fontSize:12,color:t.text,lineHeight:1.45,overflowWrap:"anywhere"}}>
          <div style={{fontWeight:700}}>{x.staff_name?x.staff_name:"(hajajulikana / unknown)"} · {ISSUE_LBL[x.kind]||x.kind}</div>
          {ISSUE_HINT[x.detail]&&<div>{ISSUE_HINT[x.detail]}</div>}
          <div style={{fontSize:10.5,color:t.dim2}}>{issueWhen(x.at)} · {uaShort(x.ua)}</div>
          <div style={{fontSize:10.5,color:t.dim2}}>kod / code: {x.detail||"–"}</div>
        </div>))}
        {iss.length>0&&<button disabled={busy} onClick={issClear} style={{...pill(true,t.gold),marginTop:8,minHeight:44,opacity:busy?.6:1}}>🧹 Futa zote / Clear all</button>}
      </Fold>
  );

  async function saveLocation(lat,lng){
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("attendance_settings").upsert({id:"main",lat,lng,radius_m:radius,updated_at:new Date().toISOString()}); if(error) throw error; flash(true,"✓ Mahali pa mgahawa pamehifadhiwa / Restaurant location saved"); setLocIn(""); await load(); }
    catch(e){ flash(false,"✗ Imeshindwa: "+String(e.message||e)); }
    setBusy(false);
  }
  function saveTyped(){ const p=parseLatLng(locIn); if(!p){ flash(false,"✗ Siwezi kusoma nambari. Andika kama -6.7123, 39.1234 au bandika kiungo cha Google Maps / Can't read it. Type -6.7123, 39.1234 or paste a Google Maps link"); return; } saveLocation(p.lat,p.lng); }
  function useMyGps(){
    if(!navigator.geolocation){ flash(false,"✗ Simu hii haina GPS kwenye kivinjari / No GPS in this browser"); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(pos=>{ setBusy(false); if(pos.coords.accuracy>60){ flash(false,"✗ GPS si sahihi vya kutosha (±"+Math.round(pos.coords.accuracy)+" m). Simama nje au karibu na dirisha, jaribu tena / GPS not accurate enough, try near a window"); return; } saveLocation(pos.coords.latitude,pos.coords.longitude); },()=>{ setBusy(false); flash(false,"✗ Ruhusu Location kwenye kivinjari / Allow Location in the browser"); },{enableHighAccuracy:true,timeout:20000,maximumAge:0});
  }
  function testDistance(){
    if(!navigator.geolocation){ setDTest({err:"Simu hii haina GPS kwenye kivinjari / No GPS in this browser"}); return; }
    setDTest({wait:true});
    navigator.geolocation.getCurrentPosition(pos=>{
      const R=6371000, rad=x=>x*Math.PI/180, la1=rad(pos.coords.latitude), la2=rad(Number(cfg.lat)), dla=la2-la1, dlo=rad(Number(cfg.lng)-pos.coords.longitude);
      const a=Math.sin(dla/2)**2+Math.cos(la1)*Math.cos(la2)*Math.sin(dlo/2)**2;
      setDTest({d:2*R*Math.asin(Math.sqrt(a)),acc:pos.coords.accuracy});
    },e=>setDTest({err:e&&e.code===1?"Location imezuiwa kwenye kivinjari hiki / Location is blocked in this browser":"Imeshindwa kupata mahali / Could not get location"}),{enableHighAccuracy:true,timeout:15000,maximumAge:0});
  }
  const kmTxt=m=>m>=1000?(m/1000).toLocaleString(undefined,{maximumFractionDigits:1})+" km":Math.round(m)+" m";
  async function saveRadius(r){ setRadius(r); if(!configured) return; try{ const supabase=await sb(); await supabase.from("attendance_settings").update({radius_m:r,updated_at:new Date().toISOString()}).eq("id","main"); flash(true,"✓ Umbali ruhusa: mita "+r); }catch(e){ flash(false,"✗ "+String(e.message||e)); } }
  const rndPin=()=>String(10000+Math.floor(Math.random()*90000)); // 5 digits: the PIN alone identifies a person, so longer is safer
  async function setPin(s){
    const pin=pinVal.replace(/[^A-Za-z0-9]/g,"").toUpperCase();
    if(!/^[A-Z0-9]{4,8}$/.test(pin)){ flash(false,"✗ PIN iwe herufi/tarakimu 4 hadi 8 (A–Z, 0–9) / PIN must be 4–8 letters or digits"); return; }
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.rpc("attendance_set_pin",{p_staff_id:String(s.id),p_pin:pin}); if(error) throw error; setShown({id:s.id,name:s.name,phone:s.phone,pin}); setPinFor(null); setPinVal(""); await load(); }
    catch(e){ const m=String(e.message||e); if(/PIN_TAKEN/.test(m)){ setPinVal(rndPin()); flash(false,"✗ PIN hii tayari inatumiwa na mtu mwingine. Nimekupa nyingine — bonyeza Hifadhi tena. / That PIN is already used by someone else. I picked a new one — tap Save again."); } else flash(false,/function|schema cache|does not exist/i.test(m)?"✗ Endesha migration_pin_only.sql kwenye Supabase kwanza / Run migration_pin_only.sql first":"✗ "+m); }
    setBusy(false);
  }
  const pinMsg=(n,pin)=>"Habari "+String(n||"").split(" ")[0]+", hapa ni mfumo wa mahudhurio wa Jiko La Bibi: "+ATT_LINK+"\nPIN yako: "+pin+"\nFungua kiungo ukiwa mgahawani, weka PIN yako tu, bonyeza kitufe (INGIA au TOKA). Usimpe mtu PIN yako.\n/ Open the link at the restaurant, type only your PIN, tap the button (clock in or out). Never share your PIN.";
  const waTo=(phone,text)=>{ const n=waPhone(phone); return "https://wa.me/"+(n||"")+"?text="+encodeURIComponent(text); };
  async function delShift(s){
    if(!window.confirm("Futa rekodi hii? / Delete this record?")) return;
    setBusy(true);
    try{ const supabase=await sb(); const ids=[s.inId,s.outId].filter(Boolean); const {error}=await supabase.from("attendance_log").delete().in("id",ids); if(error) throw error; flash(true,"✓ Imefutwa / Deleted"); await load(); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function approve(r){
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("attendance_log").update({status:"manual",note:"imeidhinishwa na mmiliki / approved by owner"}).eq("id",r.id); if(error) throw error; flash(true,"✓ Imeidhinishwa / Approved"); await load(); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function addManual(){
    const s=active.find(x=>String(x.id)===mStaff);
    if(!s){ flash(false,"✗ Chagua mfanyakazi / Pick a staff member"); return; }
    if(!mDate||!mIn){ flash(false,"✗ Weka tarehe na saa ya kuingia / Enter date and in-time"); return; }
    const inIso=etToIso(mDate,mIn); const outIso=mOut?etToIso(mDate,mOut):null;
    if(outIso&&new Date(outIso)<=new Date(inIso)){ flash(false,"✗ Saa ya kutoka iwe baada ya kuingia / Out-time must be after in-time"); return; }
    setBusy(true);
    try{
      const supabase=await sb();
      const recs=[{staff_id:String(s.id),staff_name:s.name,action:"in",at:inIso,status:"manual",note:"imeongezwa na mmiliki / added by owner"}];
      if(outIso) recs.push({staff_id:String(s.id),staff_name:s.name,action:"out",at:outIso,status:"manual",note:"imeongezwa na mmiliki / added by owner"});
      const {error}=await supabase.from("attendance_log").insert(recs); if(error) throw error;
      flash(true,"✓ Imeongezwa / Added"); setMOut(""); await load();
    }catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function pzLoad(){
    try{ const supabase=await sb();
      const st=await supabase.functions.invoke("push-reminders",{body:{action:"status"}});
      const conf=!st.error&&st.data&&st.data.configured===true;
      let staff=[],owners=0; const r=await supabase.rpc("push_status"); if(!r.error&&r.data&&r.data.ok){ staff=(r.data.staff||[]).map(String); owners=Number(r.data.owners)||0; }
      let mine=false; try{ if("serviceWorker" in navigator&&"PushManager" in window){ const reg=await navigator.serviceWorker.getRegistration("/sw-push.js"); mine=!!(reg&&await reg.pushManager.getSubscription()); } }catch(e){ /* ignore */ }
      setPz(p=>({...p,conf,staff,owners,mine,ready:true}));
    }catch(e){ setPz(p=>({...p,conf:false,ready:true})); }
  }
  async function setNightly(on){
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("attendance_settings").update({nightly_on:on}).eq("id","main"); if(error) throw error;
      setCfg(c=>({...(c||{}),nightly_on:on})); flash(true,on?"✓ Muhtasari wa usiku umewashwa / Nightly summary is ON":"✓ Muhtasari wa usiku umezimwa / Nightly summary is OFF"); }
    catch(e){ const m=String(e.message||e); flash(false,/nightly_on|schema cache|column/i.test(m)?"✗ Endesha SQL ya muhtasari wa usiku kwenye Supabase kwanza / Run the nightly-summary SQL in Supabase first":"✗ "+m); }
    setBusy(false);
  }
  async function pzKeys(){
    setBusy(true);
    try{ const supabase=await sb(); const r=await supabase.functions.invoke("push-reminders",{body:{action:"genkeys"}});
      if(r.error||!r.data||!r.data.ok) throw new Error((r.data&&r.data.error)||"Kazi ya push-reminders haijawekwa bado / the push-reminders function is not deployed yet");
      setPz(p=>({...p,keys:{pub:r.data.publicKey,priv:r.data.privateKey}}));
    }catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  function pzCopy(txt,label){ try{ navigator.clipboard.writeText(txt).then(()=>flash(true,"✓ Imenakiliwa: "+label+" / Copied"),()=>flash(false,"✗ Haikunakiliwa — bonyeza na ushikilie kisha Copy / Could not copy — long-press and copy")); }catch(e){ flash(false,"✗ Haikunakiliwa / Could not copy"); } }
  async function pzOwnerOn(){
    if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){ flash(false,"✗ Kivinjari hiki hakina taarifa. iPhone: Share → Add to Home Screen kwanza. / This browser has no alerts. On iPhone use Share → Add to Home Screen first."); return; }
    setBusy(true);
    try{
      const perm=Notification.permission==="granted"?"granted":await Notification.requestPermission();
      if(perm!=="granted") throw new Error("Tataarifa zimezuiwa kwenye kivinjari — ruhusu kwenye Site settings. / Notifications are blocked — allow them in Site settings.");
      const supabase=await sb(); const k=await supabase.functions.invoke("push-reminders",{body:{action:"key"}});
      if(k.error||!k.data||!k.data.publicKey) throw new Error("Funguo hazijawekwa bado. / Keys are not set up yet.");
      const raw=atob((k.data.publicKey+"===".slice((k.data.publicKey.length+3)%4)).replace(/-/g,"+").replace(/_/g,"/")); const key=Uint8Array.from(raw,c=>c.charCodeAt(0));
      await navigator.serviceWorker.register("/sw-push.js"); const reg=await navigator.serviceWorker.ready;
      const sub=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      const j=sub.toJSON(); const r=await supabase.rpc("push_subscribe_owner",{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth});
      if(r.error||!r.data||!r.data.ok) throw new Error(r.error?r.error.message:"Imeshindwa kuhifadhi / could not save");
      flash(true,"✓ Tataarifa zimewashwa kwenye simu hii / Alerts are on for this phone"); await pzLoad();
    }catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function pzTest(){
    setBusy(true);
    try{ const supabase=await sb(); const r=await supabase.functions.invoke("push-reminders",{body:{action:"test"}});
      if(r.error||!r.data||!r.data.ok) throw new Error("Haikufanya kazi / did not work");
      flash(r.data.sent>0,r.data.sent>0?"✓ Jaribio limetumwa — angalia simu yako / Test sent — check your phone":"✗ Hakuna simu iliyowashwa bado — bonyeza 'Washa kwenye simu hii' / No phone is on yet — tap 'Turn on for this phone'");
    }catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  // forgot to clock out: owner types the real out-time (Tanzania) on that shift's day; if it is earlier than the in-time it means the next morning.
  // Faster: one tap uses this person's usual shift length (median of their finished shifts), or a chip (4/6/8/10/12 h) fills the time for you.
  const tzClock=iso=>{ try{ return new Date(iso).toLocaleTimeString("en-GB",{timeZone:BIZ_TZ,hour:"2-digit",minute:"2-digit",hour12:false}).replace(/^24:/,"00:"); }catch{ return ""; } };
  const usualH=x=>{
    const hs=shifts.filter(s=>String(s.staff_id)===String(x.staff_id)&&s.outAt&&s.hours>=1&&s.hours<=16).slice(-10).map(s=>s.hours).sort((a,b)=>a-b);
    if(!hs.length) return 8;
    const m=hs.length%2?hs[(hs.length-1)/2]:(hs[hs.length/2-1]+hs[hs.length/2])/2;
    return Math.min(16,Math.max(1,Math.round(m*2)/2));
  };
  const outIsoFor=(x,tm)=>{                      // the instant a typed out-time (Tanzania clock) means for this shift
    if(!tm) return null; let iso=etToIso(attDay(x.inAt),tm);
    if(new Date(iso)<=new Date(x.inAt)) iso=etToIso(attDay(new Date(x.inAt).getTime()+864e5),tm);
    return iso;
  };
  async function saveOut(x,iso){
    const len=(new Date(iso)-new Date(x.inAt))/36e5;
    if(len>20){ flash(false,"✗ Hii ni saa "+(Math.round(len*10)/10)+" (zaidi ya 20) — chagua saa nyingine / That is "+(Math.round(len*10)/10)+" h (over 20) — pick another time"); return false; }
    try{ const supabase=await sb(); const {error}=await supabase.from("attendance_log").insert([{staff_id:String(x.staff_id),staff_name:x.name,action:"out",at:iso,status:"manual",note:"imewekwa na mmiliki (alisahau kutoka) / set by owner (forgot clock-out)"}]); if(error) throw error; return true; }
    catch(e){ flash(false,"✗ "+String(e.message||e)); return false; }
  }
  async function fixOut(x){
    const tm=fixT[x.inId]; if(!tm){ flash(false,"✗ Weka saa ya kutoka / Enter the out-time"); return; }
    setBusy(true);
    if(await saveOut(x,outIsoFor(x,tm))){ flash(true,"✓ Muda wa kutoka umewekwa / Out-time saved"); setFixT(p=>({...p,[x.inId]:""})); await load(); }
    setBusy(false);
  }
  async function fixUsual(x){
    setBusy(true);
    if(await saveOut(x,new Date(new Date(x.inAt).getTime()+usualH(x)*36e5).toISOString())){ flash(true,"✓ Imewekwa saa "+usualH(x)+" / Saved as "+usualH(x)+" h"); await load(); }
    setBusy(false);
  }
  const [fixAll,setFixAll]=useState(false);
  async function fixEveryone(list){
    if(!fixAll){ setFixAll(true); setTimeout(()=>setFixAll(false),6000); return; }
    setFixAll(false); setBusy(true); let n=0;
    for(const x of list){ if(await saveOut(x,new Date(new Date(x.inAt).getTime()+usualH(x)*36e5).toISOString())) n++; }
    if(n) flash(true,"✓ Zimewekwa "+n+" / "+n+" fixed"); await load(); setBusy(false);
  }
  const hrs=h=>(Math.round(h*10)/10).toFixed(1)+"h";
  const nowMs=Date.now();
  const nameBtn=(id,label)=><button onClick={()=>setDetail(String(id))} style={{background:"none",border:"none",padding:"2px 0",cursor:"pointer",textAlign:"left",font:"inherit",fontWeight:"inherit",color:"inherit",textDecoration:"underline dotted",textUnderlineOffset:3}}>{label} <span style={{color:t.gold,fontSize:11}}>▸</span></button>;
  const dShifts=detail?shifts.filter(x=>String(x.staff_id)===String(detail)&&x.inAt).slice(0,40):[];
  const dName=detail?((active.find(x=>String(x.id)===String(detail))||{}).name||(dShifts[0]&&dShifts[0].name)||"?"):"";
  const dTot=dShifts.reduce((a,x)=>{ const b=shiftBreak(x,breaks,nowMs); a.h+=b.h; a.br+=b.taken; if(b.req>0){ b.ok?a.ok++:a.bad++; } return a; },{h:0,br:0,ok:0,bad:0});
  const dDays=[...new Set(dShifts.map(x=>attDay(x.inAt)))];
  async function addBreak(){
    const s=active.find(x=>String(x.id)===String(detail)); const day=bDay||dDays[0];
    if(!s||!day||!bStart){ flash(false,"✗ Chagua siku na saa / Pick a day and time"); return; }
    const st=etToIso(day,bStart); const en=new Date(new Date(st).getTime()+bLen*60000).toISOString();
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("attendance_breaks").insert({staff_id:String(s.id),staff_name:s.name,started_at:st,ended_at:en,manual:true}); if(error) throw error; flash(true,"✓ Mapumziko yameongezwa / Break added"); await load(); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function delBreak(id){
    if(!window.confirm("Futa mapumziko haya? / Delete this break?")) return;
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("attendance_breaks").delete().eq("id",id); if(error) throw error; flash(true,"✓ Imefutwa / Deleted"); await load(); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  const detailSheet=detail&&(
    <div data-modal-bd="1" style={{position:"fixed",inset:0,background:"rgba(3,11,24,0.7)",zIndex:250,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={e=>{ if(e.target===e.currentTarget) setDetail(null); }}>
      <div style={{background:t.bg2||t.bg,borderRadius:"20px 20px 0 0",padding:"16px 14px 22px",width:"100%",maxWidth:520,maxHeight:"88vh",overflowY:"auto",boxShadow:"0 -10px 40px rgba(0,0,0,0.4)"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:8}}>
          <div style={{fontFamily:"Georgia,serif",fontSize:18,fontWeight:700,color:t.gold,minWidth:0,overflowWrap:"anywhere"}}>👤 {dName}</div>
          <button onClick={()=>setDetail(null)} style={{...pill(true,t.gold)}}>✕ Funga</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:10}}>
          <div style={{background:t.gold+"14",borderRadius:10,padding:"8px 6px",textAlign:"center"}}><b style={{fontFamily:"Georgia,serif",fontSize:16,color:t.text}}>{hrs(dTot.h)}</b><div style={{fontFamily:"sans-serif",fontSize:9.5,color:t.dim2}}>saa zote (siku 35) / total hours</div></div>
          <div style={{background:t.gold+"14",borderRadius:10,padding:"8px 6px",textAlign:"center"}}><b style={{fontFamily:"Georgia,serif",fontSize:16,color:t.text}}>{dTot.br}</b><div style={{fontFamily:"sans-serif",fontSize:9.5,color:t.dim2}}>dak za mapumziko / break min</div></div>
          <div style={{background:(dTot.bad?t.rd:t.gr)+"18",borderRadius:10,padding:"8px 6px",textAlign:"center"}}><b style={{fontFamily:"Georgia,serif",fontSize:16,color:dTot.bad?t.rd:t.gr}}>{dTot.ok}✓ {dTot.bad}⚠️</b><div style={{fontFamily:"sans-serif",fontSize:9.5,color:t.dim2}}>sheria ya mapumziko / break rule</div></div>
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"0 0 8px",lineHeight:1.5}}>Sheria: dakika 30 za mapumziko kwa kila saa 6 kazini. / Rule: a 30-minute break for every 6 hours on duty.</p>
        {!brOk&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,margin:"0 0 8px",lineHeight:1.5}}>⚙️ Mapumziko bado hayajawashwa. Endesha <b>migration_breaks.sql</b> kwenye Supabase mara moja. / Breaks are not switched on yet — run migration_breaks.sql once in Supabase.</p>}
        {dShifts.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2}}>Hakuna rekodi. / No records.</p>}
        {dShifts.map((x,i)=>{ const b=shiftBreak(x,breaks,nowMs); return (<div key={(x.inId||"")+i} style={{borderTop:"1px solid "+t.border,padding:"8px 0"}}>
          <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"baseline"}}>
            <span style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,color:t.gold}}>{attDayLabel(attDay(x.inAt))}{x.manual?" ✋":""}</span>
            <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:t.gold}}>{hrs(b.h)}</span>
          </div>
          <div style={{fontFamily:"sans-serif",fontSize:11.5,color:x.flag==="hakutoka"?t.rd:t.text,marginTop:2}}><DualT a={x.inAt} b={x.outAt} bText={x.outAt?null:(x.flag==="live"?"yupo kazini / still in":"hakutoka / no clock-out")}/></div>
          {brOk&&b.list.map(k=>{ const open=!k.ended_at; const mins=open?Math.round((nowMs-new Date(k.started_at).getTime())/60000):Math.round((new Date(k.ended_at)-new Date(k.started_at))/60000); return (<div key={k.id} style={{display:"flex",alignItems:"center",gap:8,marginTop:4,paddingLeft:10,borderLeft:"2px solid "+t.bl}}>
            <span style={{flex:1,fontFamily:"sans-serif",fontSize:11,color:t.dim}}>☕ <DualT a={k.started_at} b={k.ended_at} bText={open?"bado / not ended":null}/> · <b>{mins} dak</b>{k.manual?" ✋":""}</span>
            <button disabled={busy} onClick={()=>delBreak(k.id)} aria-label="Futa mapumziko" style={{background:"none",border:"none",cursor:"pointer",fontSize:14,color:t.dim2}}>🗑️</button>
          </div>); })}
          {brOk&&b.req>0&&<div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,marginTop:4,color:b.ok?t.gr:t.rd}}>{b.ok?"✓ Mapumziko yametosha / break rule met":"⚠️ Pungufu dakika "+b.short+" (yanatakiwa "+b.reqMin+", yamechukuliwa "+b.taken+") / short"}</div>}
          {brOk&&b.req===0&&b.list.length===0&&<div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,marginTop:3}}>chini ya saa 6 — hakuna mapumziko yanayotakiwa / under 6 h, no break required</div>}
        </div>); })}
        {brOk&&dDays.length>0&&<div style={{marginTop:10,padding:"10px 10px 4px",borderRadius:12,border:"1px dashed "+t.border}}>
          <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.2px",color:t.gold,marginBottom:6}}>➕ ONGEZA MAPUMZIKO KWA MKONO / ADD A BREAK BY HAND</div>
          <select value={bDay||dDays[0]} onChange={e=>setBDay(e.target.value)} style={inp}>{dDays.map(d=><option key={d} value={d}>{attDayLabel(d)}</option>)}</select>
          <div style={{display:"flex",gap:8,alignItems:"flex-end"}}>
            <div style={{flex:1}}><label style={lbl}>Alianza (saa za Tanzania) / Start (TZ)</label><input type="time" value={bStart} onChange={e=>setBStart(e.target.value)} style={{...inp,marginTop:4}}/></div>
          </div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>{[15,30,45,60].map(m=><button key={m} onClick={()=>setBLen(m)} style={pill(bLen===m,t.bl)}>{m} dak</button>)}</div>
          <button disabled={busy} onClick={addBreak} style={{...pill(true,t.gold),marginBottom:8}}>➕ Ongeza / Add</button>
        </div>}
      </div>
    </div>);

  return (
    <div style={{padding:"0 0 24px"}}>
      {detailSheet}
      <WorkforceAttendance144 active={active} shifts={shifts} ready={rows!==null&&!err} onRefresh={load} error={err}/>
      {note&&<div role="status" style={{position:"fixed",top:58,left:12,right:12,maxWidth:520,margin:"0 auto",zIndex:300,padding:"10px 14px",borderRadius:12,background:note.ok?"#0F766E":"#B42318",color:"#fff",fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,boxShadow:"0 6px 20px rgba(0,0,0,.3)"}}>{note.msg}</div>}
      <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 10px",lineHeight:1.5}}>Wafanyakazi wanaingia na kutoka kwa kiungo <b>{ATT_LINK.replace("https://","")}</b> kwa PIN yao. Simu inatuma mahali ilipo, na mfumo unakubali tu ikiwa wako mgahawani. Saa zote ni za Tanzania (juu) na Eastern (chini). / Staff clock in and out with their PIN; the phone's GPS must be at the restaurant. Times show Tanzania on top, US Eastern below.</p>
      {err&&<Card style={{padding:"10px 12px",marginBottom:10,borderLeft:"3px solid "+t.rd}}><p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:0,lineHeight:1.6}}>⚙️ Endesha <b>migration_attendance.sql</b> kwenye Supabase mara moja (Supabase → SQL editor). / Run <b>migration_attendance.sql</b> once in Supabase → SQL editor.<br/><span style={{opacity:.7}}>{err}</span></p></Card>}

      {!configured&&!err&&<Card style={{padding:"10px 12px",marginBottom:10,borderLeft:"3px solid "+t.gold}}><p style={{fontFamily:"sans-serif",fontSize:12,color:t.text,margin:0,lineHeight:1.6}}>👇 <b>Hatua ya 1:</b> weka mahali pa mgahawa hapa chini kwanza. / <b>Step 1:</b> set the restaurant location below first.</p></Card>}

      {iss&&iss.length>0&&issFold}
      <Fold id="now" def={true} badge={live.length} title="🟢 MGAHAWANI SASA / IN NOW" style={{padding:"12px 14px",marginBottom:12}}>
        {rows===null&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Inapakia… / Loading…</p>}
        {rows&&live.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Hakuna aliyeingia sasa. / Nobody is clocked in right now.</p>}
        {live.map(s=>{ const b=shiftBreak(s,breaks,nowMs); return (<div key={s.inId} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderTop:"1px solid "+t.border}}>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>🟢 {nameBtn(s.staff_id,s.name||nm(s.staff_id))}</div>
            {brOk&&b.open&&<div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.bl,marginTop:2}}>☕ yuko mapumzikoni dakika {Math.max(0,Math.round((nowMs-new Date(b.open.started_at).getTime())/60000))} / on break</div>}
            {brOk&&!b.open&&b.req>0&&b.short>0&&<div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.rd,marginTop:2}}>⚠️ saa {hrs(b.h)} bila mapumziko kamili / needs break (pungufu dak {b.short})</div>}
            {brOk&&!b.open&&b.req===0&&b.h>=5&&b.taken===0&&<div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.gold,marginTop:2}}>⏰ mapumziko yanakaribia (saa {hrs(b.h)}) / break due soon</div>}
          </div>
          <span style={{fontFamily:"sans-serif",fontSize:11,color:t.dim}}><DualT a={s.inAt} pre="tangu " align="right"/></span>
        </div>); })}
      </Fold>

      {(()=>{ const miss=shifts.filter(x=>x.flag==="hakutoka"&&x.inAt); if(!miss.length) return null; return (
      <Fold id="forgot" def={true} badge={miss.length} title="⚠️ ALISAHAU KUTOKA / FORGOT TO CLOCK OUT" style={{padding:"12px 14px",marginBottom:12,border:"1.5px solid "+t.rd+"66"}}>
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"0 0 6px",lineHeight:1.5}}>Siku hizi hazina saa za kutoka, kwa hiyo hazihesabiwi. Andika saa aliyotoka kisha bonyeza Weka. / These days have no clock-out, so they are not counted. Type the real out-time and tap Save.</p>
        {miss.length>1&&<button disabled={busy} onClick={()=>fixEveryone(miss)} style={{...pill(true,t.rd),minHeight:48,width:"100%",margin:"2px 0 6px",display:"flex",alignItems:"center",justifyContent:"center",opacity:busy?.6:1}}>{fixAll?"⚠ Gusa tena kuthibitisha / Tap again to confirm — "+miss.length:"⚡ Weka zote ("+miss.length+") kwa saa zao za kawaida / Fix all "+miss.length+" with usual hours"}</button>}
        {miss.map((x,i)=>{ const el=(nowMs-new Date(x.inAt).getTime())/36e5; return (<div key={(x.inId||"")+i} style={{borderTop:"1px solid "+t.border,padding:"9px 0"}}>
          <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"baseline"}}>
            <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text,minWidth:0,overflowWrap:"anywhere"}}>{nameBtn(x.staff_id,x.name||nm(x.staff_id))}</span>
            <span style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,color:t.gold,flexShrink:0}}>{attDayLabel(attDay(x.inAt))}</span>
          </div>
          <div style={{fontFamily:"sans-serif",fontSize:11.5,color:t.rd,marginTop:2}}><DualT a={x.inAt} pre="aliingia / in " /></div>
          <div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,marginTop:2}}>imepita saa {hrs(el)} tangu aingie / {hrs(el)} since clock-in</div>
          {(()=>{ const u=usualH(x), uIso=new Date(new Date(x.inAt).getTime()+u*36e5).toISOString(), tm=fixT[x.inId], pv=tm?outIsoFor(x,tm):null, pvH=pv?(new Date(pv)-new Date(x.inAt))/36e5:null; return (<>
            <button disabled={busy} onClick={()=>fixUsual(x)} style={{...pill(true,t.gold),minHeight:48,width:"100%",marginTop:8,opacity:busy?.6:1,textAlign:"center",display:"flex",alignItems:"center",justifyContent:"center",gap:8,flexWrap:"wrap"}}>⚡ Weka saa zake za kawaida / Use usual {u}h → <DualT a={uIso} pre="" align="center"/></button>
            <div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"8px 0 4px"}}>Au chagua saa / Or pick hours worked:</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{[4,6,8,10,12].map(h=>(<button key={h} disabled={busy} onClick={()=>setFixT(p=>({...p,[x.inId]:tzClock(new Date(new Date(x.inAt).getTime()+h*36e5).toISOString())}))} style={{...pill(false,t.gold),minHeight:44,minWidth:56,display:"inline-flex",alignItems:"center",justifyContent:"center"}}>{h}h</button>))}</div>
            <div style={{display:"flex",gap:8,alignItems:"center",marginTop:8}}>
              <input type="time" aria-label="Saa ya kutoka / Out time (Tanzania)" value={tm||""} onChange={e=>setFixT(p=>({...p,[x.inId]:e.target.value}))} style={{...inp,margin:0,flex:1,minWidth:0}}/>
              <button disabled={busy||!tm} onClick={()=>fixOut(x)} style={{...pill(true,t.gold),minHeight:44,opacity:busy||!tm?.5:1,flexShrink:0}}>✓ Weka / Save</button>
            </div>
            {pv&&<div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,marginTop:6,color:pvH>20?t.rd:t.gr}}>= saa {hrs(pvH)} · <DualT a={pv} pre="atatoka / out "/>{pvH>20?" — ✗ zaidi ya 20 / over 20":""}</div>}
            <div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,marginTop:4}}>Saa za Tanzania (TZ). / Tanzania time.</div>
          </>); })()}
        </div>); })}
      </Fold>); })()}

      <Fold id="hours" def={true} badge={Object.keys(week).length} title="⏱️ SAA WIKI HII / HOURS THIS WEEK (Jumamosi → Ijumaa)" style={{padding:"12px 14px",marginBottom:12}}>
        {Object.keys(week).length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Bado hakuna rekodi wiki hii. / No records this week yet.</p>}
        {Object.entries(week).sort((a,b)=>b[1].h-a[1].h).map(([id,w])=>(<div key={id} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderTop:"1px solid "+t.border}}>
          <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text,flex:1,minWidth:0,overflowWrap:"anywhere"}}>{nameBtn(id,w.name||nm(id))}</span>
          <span style={{fontFamily:"sans-serif",fontSize:11,color:t.dim}}>siku {w.days.size}{w.open?" · ⚠️ "+w.open+" hakutoka":""}</span>
          <span style={{fontFamily:"sans-serif",fontSize:14,fontWeight:800,color:t.gold,minWidth:52,textAlign:"right"}}>{hrs(w.h)}</span>
        </div>))}
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"6px 0 0"}}>Gusa jina kuona kuingia, kutoka na mapumziko yote. / Tap a name for every clock-in, clock-out and break.</p>
      </Fold>

      <Fold id="log" def={false} badge={dayKeys.length} title="📒 REKODI / LOG (siku 10 / last 10 days · Tanzania + ET)" style={{padding:"12px 14px",marginBottom:12}}>
        {rows&&dayKeys.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Bado hakuna rekodi. / No records yet.</p>}
        {dayKeys.map(k=>(<div key={k} style={{marginBottom:8}}>
          <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,color:t.gold,padding:"4px 0"}}>{attDayLabel(k)}</div>
          {byDay[k].map((s,i)=>{ const b=s.inAt&&brOk?shiftBreak(s,breaks,nowMs):null; return (<div key={(s.inId||s.outId)+i} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 0",borderTop:"1px solid "+t.border}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>{nameBtn(s.staff_id,s.name||nm(s.staff_id))}{s.manual?" ✋":""}</div>
              <div style={{fontFamily:"sans-serif",fontSize:11,color:s.flag&&s.flag!=="live"?t.rd:t.dim}}>
                {s.inAt?<DualT a={s.inAt} b={s.outAt} bText={s.outAt?null:(s.flag==="live"?"yupo kazini / still in":"hakutoka / no clock-out")}/>:"?"}
                {s.flag==="hakuingia"?" · ⚠️ hakuingia / no clock-in":""}
              </div>
              {b&&(b.list.length>0||b.req>0)&&<div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:700,marginTop:2,color:b.ok?t.gr:t.rd}}>☕ mapumziko dak {b.taken}{b.req>0?(b.ok?" ✓":" ⚠️ yanatakiwa "+b.reqMin):""}</div>}
              {(()=>{ const ar=[s.inId,s.outId].filter(Boolean).map(id=>(rows||[]).find(x=>x.id===id)).filter(x=>x&&x.lat!=null&&x.lng!=null&&x.status!=="rejected"&&Number(x.distance_m)>(Number(radius)||150)); if(!ar.length) return null; const key=(s.inId||s.outId)+"";
                return (<div style={{marginTop:3}}>
                  <button onClick={()=>setMapOpen(p=>({...p,[key]:!p[key]}))} aria-expanded={!!mapOpen[key]} style={{...pill(!!mapOpen[key],t.bl),padding:"5px 10px"}}>📍 Nje ya mgahawa — ramani / Away — map</button>
                  {mapOpen[key]&&ar.map(x=>(<div key={x.id}><div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,marginTop:4}}>{x.action==="in"?"Kuingia / In":"Kutoka / Out"} · {x.distance_m>=1000?(x.distance_m/1000).toFixed(1)+" km":Math.round(x.distance_m)+" m"}{x.note?" · "+x.note:""}</div><GpsMap lat={Number(x.lat)} lng={Number(x.lng)} acc={x.accuracy_m} h={130}/></div>))}
                </div>); })()}
            </div>
            <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:t.gold}}>{s.hours!=null?hrs(s.hours):(s.flag==="hakutoka"?"⚠️ ?":"—")}</span>
            <button disabled={busy} onClick={()=>delShift(s)} aria-label="Futa / Delete" style={{background:"none",border:"none",cursor:"pointer",fontSize:15,color:t.dim2}}>🗑️</button>
          </div>); })}
        </div>))}
      </Fold>

      {rejected.length>0&&<Fold id="rej" def={true} badge={rejected.length} title="🚫 MAJARIBIO YA NJE YA ENEO / OUT-OF-AREA ATTEMPTS" style={{padding:"12px 14px",marginBottom:12}}>
        {rejected.map(r=>(<div key={r.id} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 0",borderTop:"1px solid "+t.border}}>
          <div style={{flex:1,minWidth:0}}><div style={{fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:t.text}}>{r.staff_name} · {r.action==="in"?"Ingia":"Toka"}</div>
            <div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim}}>{attDayLabel(attDay(r.at))} <DualT a={r.at}/> · mita {Math.round(r.distance_m||0)} · <a href={"https://www.google.com/maps?q="+r.lat+","+r.lng} target="_blank" rel="noopener" style={{color:t.bl}}>ramani / map</a></div></div>
          <button disabled={busy} onClick={()=>approve(r)} style={pill(true,t.gr)}>✅ Idhinisha</button>
        </div>))}
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"6px 0 0",lineHeight:1.5}}>Idhinisha tu ukiwa na uhakika mtu alikuwa mgahawani (mfano ameomba kwa WhatsApp). / Approve only if you are sure they were there (e.g. they asked on WhatsApp).</p>
      </Fold>}

      <Fold id="hand" def={false} badge={""} title="✋ ONGEZA KWA MKONO / ADD BY HAND" style={{padding:"12px 14px"}}>
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"0 0 8px",lineHeight:1.5}}>Kwa mtu aliyesahau kubonyeza au simu iliyoharibika. Saa ni za Tanzania. / For a forgotten tap or a broken phone. Times are Tanzania time.</p>
        <select value={mStaff} onChange={e=>setMStaff(e.target.value)} style={inp}><option value="">— Mfanyakazi / Staff —</option>{active.map(s=><option key={s.id} value={String(s.id)}>{s.name}</option>)}</select>
        <input type="date" value={mDate} onChange={e=>setMDate(e.target.value)} style={inp}/>
        <div style={{display:"flex",gap:8}}>
          <div style={{flex:1}}><label style={lbl}>Aliingia / In</label><input type="time" value={mIn} onChange={e=>setMIn(e.target.value)} style={{...inp,marginTop:4}}/></div>
          <div style={{flex:1}}><label style={lbl}>Alitoka / Out</label><input type="time" value={mOut} onChange={e=>setMOut(e.target.value)} style={{...inp,marginTop:4}}/></div>
        </div>
        <button disabled={busy} onClick={addManual} style={{...pill(true,t.gold),opacity:busy?.6:1}}>➕ Ongeza / Add</button>
      </Fold>


      {iss&&iss.length===0&&issFold}

      <Fold id="alerts" def={false} badge={""} title="🔔 TAARIFA ZA SIMU / PHONE ALERTS" style={{padding:"12px 14px",marginBottom:12}}>
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"0 0 8px",lineHeight:1.5}}>Mfumo unatuma taarifa wenyewe: <b>mapumziko</b> (saa 5.5, 6 na 8 kazini) kwa mfanyakazi, na <b>alisahau kutoka</b> (saa 12) kwa mfanyakazi na kwako. Kila mfanyakazi awashe mara moja kwenye ukurasa wa /kazi. / The system sends alerts by itself: a <b>break</b> reminder (5.5, 6 and 8 h on duty) to the worker, and <b>forgot clock-out</b> (12 h) to the worker and to you. Each worker turns it on once on the /kazi page.</p>
        {pz.conf===null&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Inaangalia… / Checking…</p>}
        {pz.conf===false&&<div>
          <p style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.rd,margin:"0 0 6px"}}>⚙️ Bado hazijawekwa / Not set up yet</p>
          {!pz.keys&&<button disabled={busy} onClick={pzKeys} style={{...pill(true,t.gold),minHeight:44,opacity:busy?.6:1}}>🔑 Tengeneza funguo / Make the keys</button>}
          {pz.keys&&<div>
            <p style={{fontFamily:"sans-serif",fontSize:11,color:t.text,margin:"0 0 6px",lineHeight:1.5}}>Nakili kila moja kisha ibandike kwenye Supabase → Edge Functions → Secrets. Funguo ya siri (PRIVATE) usimpe mtu. / Copy each one into Supabase → Edge Functions → Secrets. Never share the PRIVATE key.</p>
            {[["VAPID_PUBLIC_KEY",pz.keys.pub],["VAPID_PRIVATE_KEY",pz.keys.priv],["VAPID_SUBJECT","mailto:"]].map(([n,v])=>(<div key={n} style={{marginBottom:6}}>
              <label style={lbl}>{n}{n==="VAPID_SUBJECT"?" (andika mailto: kisha email yako / type mailto: then your email)":""}</label>
              {n!=="VAPID_SUBJECT"&&<div style={{display:"flex",gap:6,alignItems:"center",marginTop:3}}><input readOnly value={v} onFocus={e=>e.target.select()} style={{...inp,margin:0,flex:1,minWidth:0,fontSize:11}}/><button onClick={()=>pzCopy(v,n)} style={{...pill(false,t.gold),minHeight:44,flexShrink:0}}>📋 Nakili</button></div>}
            </div>))}
            <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"4px 0 0",lineHeight:1.5}}>Ukimaliza, funga ukurasa huu kisha ufungue tena. / When done, close and reopen this page.</p>
          </div>}
        </div>}
        {pz.conf===true&&<div>
          <p style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.gr,margin:"0 0 6px"}}>✓ Funguo zimewekwa / Keys are set</p>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <button disabled={busy} onClick={pzOwnerOn} style={{...pill(!pz.mine,t.gold),minHeight:44,opacity:busy?.6:1}}>{pz.mine?"🔔 Simu hii imewashwa ✓":"🔔 Washa kwenye simu hii / Turn on for this phone"}</button>
            <button disabled={busy||pz.owners===0} onClick={pzTest} style={{...pill(false,t.bl),minHeight:44,opacity:(busy||pz.owners===0)?.5:1}}>📨 Tuma jaribio / Send test</button>
          </div>
          {(()=>{ const nOn=!(cfg&&cfg.nightly_on===false); return (<div style={{marginTop:10,padding:"9px 10px",border:"1px solid "+t.border,borderRadius:12}}>
            <div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.text,lineHeight:1.4}}>🌙 Muhtasari wa usiku / Nightly summary</div>
            <div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,lineHeight:1.45,margin:"2px 0 8px"}}>Kila usiku saa 5:30 usiku (Dar) unapata mauzo, gharama, faida, Wakala na Kikasha kwenye simu yako. Wafanyakazi hawaoni. / Each night at 11:30 PM Dar (3:30 PM ET) your phone gets sales, costs, profit, Wakala and inbox. Staff never see it.</div>
            <button type="button" disabled={busy} aria-pressed={nOn} onClick={()=>setNightly(!nOn)} style={{...pill(nOn,t.gr),minHeight:44,opacity:busy?.6:1}}>{nOn?"🌙 Umewashwa ✓ (gusa kuzima / tap to turn off)":"🌙 Umezimwa (gusa kuwasha / tap to turn on)"}</button>
          </div>); })()}
          {(()=>{ const isOn=x=>pz.staff.includes(String(x.id))||(pz.owners>0&&isOwnerStaff(x)); const on=active.filter(isOn), off=active.filter(x=>!isOn(x)); return (<div style={{marginTop:8,fontFamily:"sans-serif",fontSize:11.5,color:t.text,lineHeight:1.55}}>
            <b>Wafanyakazi waliowasha / staff with alerts on: {on.length}/{active.length}</b>
            {off.length>0&&<div style={{color:t.dim,fontSize:11}}>Bado: {off.map(x=>x.name).join(", ")}</div>}
          </div>); })()}
        </div>}
      </Fold>

      <button onClick={()=>setSetOpen(v=>!v)} style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"13px 14px",marginBottom:12,borderRadius:14,border:"1.5px solid "+t.border,background:"transparent",cursor:"pointer",fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:t.text}}>
        <span>⚙️ Mipangilio / Settings <span style={{fontWeight:600,fontSize:11,color:t.dim2}}>— mahali, PIN, kiungo / location, PINs, link</span></span>
        <span style={{color:t.gold}}>{(setOpen||!configured)?"▲":"▼"}</span>
      </button>
      {(setOpen||!configured)&&<>
      <Card style={{padding:"12px 14px",marginBottom:12}}>
        {head("📍 MAHALI PA MGAHAWA / RESTAURANT LOCATION")}
        {configured
          ?<p style={{fontFamily:"sans-serif",fontSize:12,color:t.text,margin:"0 0 8px"}}>✓ Imewekwa: {Number(cfg.lat).toFixed(5)}, {Number(cfg.lng).toFixed(5)} · <a href={"https://www.google.com/maps?q="+cfg.lat+","+cfg.lng} target="_blank" rel="noopener" style={{color:t.bl}}>Tazama kwenye ramani / View on map</a></p>
          :<p style={{fontFamily:"sans-serif",fontSize:12,color:t.rd,margin:"0 0 8px"}}>Bado haijawekwa / Not set yet</p>}
        <label style={lbl}>Bandika nambari za mahali au kiungo cha Google Maps / Paste coordinates or a Google Maps link</label>
        <input value={locIn} onChange={e=>setLocIn(e.target.value)} placeholder="-6.7123, 39.1234" style={{...inp,marginTop:4}}/>
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"-2px 0 8px",lineHeight:1.5}}>Kwenye Google Maps: bonyeza kwa muda mrefu kwenye jengo la mgahawa, nambari (mfano -6.7123, 39.1234) zinaonekana juu — gusa nambari ili kuzinakili. / In Google Maps long-press the restaurant building; the numbers appear at the top — tap to copy.</p>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
          <button disabled={busy||!locIn.trim()} onClick={saveTyped} style={{...pill(true,t.gold),opacity:locIn.trim()?1:.4}}>💾 Hifadhi / Save</button>
          <button disabled={busy} onClick={useMyGps} style={pill(false,t.gr)}>📱 Niko mgahawani sasa — tumia GPS ya simu hii / I'm at the restaurant — use this phone's GPS</button>
        </div>
        <label style={lbl}>Umbali ruhusa kutoka mahali / Allowed distance</label>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:4}}>{[100,150,200,300].map(r=><button key={r} onClick={()=>saveRadius(r)} style={pill(radius===r,t.gold)}>{r} m</button>)}</div>
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"6px 0 0",lineHeight:1.5}}>GPS ndani ya jengo huchelewa/hukosea kidogo — 150 m ni salama kuanza nayo. / GPS indoors drifts a little — 150 m is a safe start.</p>
        {configured&&<div style={{marginTop:12,paddingTop:10,borderTop:"1px solid "+t.border}}>
          <label style={lbl}>🧪 Jaribio la umbali / Distance test</label>
          <button id="att-dtest" disabled={dTest&&dTest.wait} onClick={testDistance} style={{...pill(false,t.bl),marginTop:4}}>📏 Pima umbali wangu kutoka mgahawani / Measure my distance from the restaurant</button>
          {dTest&&!dTest.wait&&(dTest.err
            ?<p role="status" style={{fontFamily:"sans-serif",fontSize:12,color:t.rd,margin:"8px 0 0",lineHeight:1.5}}>{dTest.err}</p>
            :<p role="status" style={{fontFamily:"sans-serif",fontSize:12,color:t.text,margin:"8px 0 0",lineHeight:1.6}}>Uko <b style={{color:dTest.d>radius?t.rd:t.gr}}>{kmTxt(dTest.d)}</b> kutoka mgahawani (ruhusa: {radius} m).<br/>{dTest.d>radius?"❌ Nje ya eneo — mfanyakazi wa kawaida angeona ujumbe wa \"uko mbali\" na asingeingia. / Outside the area — a regular staff member would be blocked with a \"too far\" message.":"✅ Ndani ya eneo — kuingia kungekubaliwa. / Inside the area — clock-in would be accepted."}<br/><span style={{color:t.dim2,fontSize:11}}>🧭 Akaunti ya Meneja (iliyowashwa \"anaweza kuingia popote\" kwenye orodha ya wafanyakazi) haizuiwi na umbali — ndiyo sababu mmiliki hauoni ujumbe huo. / A Manager account (set to \"can clock in anywhere\" in the staff list) is never blocked by distance — that is why the owner does not see that message.</span></p>)}
          {dTest&&dTest.wait&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:"8px 0 0"}}>Inatafuta mahali… / Finding location…</p>}
        </div>}
      </Card>

      <Card style={{padding:"12px 14px",marginBottom:12}}>
        {head("☕ MUDA WA MAPUMZIKO / BREAK LENGTH")}
        <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 8px",lineHeight:1.5}}>Mfanyakazi akianza mapumziko, simu yake inaonyesha kaunta inayoshuka hadi saa ya kurudi. / When staff start a break, their phone shows a countdown to the time they should be back.</p>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{[15,20,30,45,60].map(m=><button key={m} disabled={busy} onClick={()=>saveBrk(m)} aria-pressed={brkMin===m} style={pill(brkMin===m,t.gold)}>{m} dak</button>)}</div>
      </Card>

      <Card style={{padding:"12px 14px",marginBottom:12}}>
        {head("📲 NAMBA YAKO YA WHATSAPP / YOUR WHATSAPP")}
        {!remOk&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,margin:"0 0 8px",lineHeight:1.5}}>⚙️ Endesha SQL mpya ya Mahudhurio kwenye Supabase mara moja. / Run the new Attendance SQL in Supabase once.</p>}
        <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 8px",lineHeight:1.5}}>Mfanyakazi akiomba idhini ya kuingia akiwa mbali, ombi linakuja hapa kwenye app (kadi ya dhahabu juu) na unaidhinisha kwa kugusa mara moja. Kitufe cha kumkumbusha kwa WhatsApp kitaenda kwenye namba hii. Weka na msimbo wa nchi, mf. 1443… au 255…. / A far-away clock-in request appears here in the app (gold card at the top) — one tap to approve. The reminder button goes to this number; include the country code.</p>
        <div style={{display:"flex",gap:8}}>
          <input value={waIn} onChange={e=>setWaIn(e.target.value)} inputMode="tel" placeholder="1443… / 255…" aria-label="Namba ya WhatsApp" style={{...inp,marginBottom:0}}/>
          <button disabled={busy} onClick={saveWa} style={pill(true,t.gold)}>Hifadhi</button>
        </div>
      </Card>

      <Card style={{padding:"12px 14px",marginBottom:12}}>
        {head("🔑 PIN ZA WAFANYAKAZI / STAFF PINs")}
        {active.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Hakuna waajiriwa. Waongeze kwenye kichupo cha Waajiriwa. / No staff yet — add them in the Waajiriwa tab.</p>}
        {active.map(s=>{ const has=pins.has(String(s.id)); return (
          <div key={s.id} style={{borderTop:"1px solid "+t.border,padding:"8px 0"}}>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text,flex:1,overflowWrap:"anywhere"}}>{s.name}</span>
              <span style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:700,color:has?t.gr:t.dim2}}>{has?"PIN ✓":"Hana PIN"}</span>
              <button onClick={()=>{ setPinFor(pinFor===s.id?null:s.id); setPinVal(rndPin()); }} style={pill(false,t.gold)}>{has?"Badili":"Weka"}</button>
            </div>
            {remOk&&<button disabled={busy} onClick={()=>toggleRem(s)} aria-pressed={!!rem[String(s.id)]} style={{...pill(!!rem[String(s.id)],t.bl),marginTop:6}}>{rem[String(s.id)]?"🧭 Meneja: anaweza kuingia popote ✓ / Manager: any place ✓":"🧭 Ruhusu kuingia popote (meneja) / Allow from anywhere (manager)"}</button>}
            {pinFor===s.id&&(<div style={{marginTop:8}}>
              <div style={{display:"flex",gap:8}}>
                <input value={pinVal} onChange={e=>setPinVal(e.target.value.replace(/[^A-Za-z0-9]/g,"").toUpperCase().slice(0,8))} inputMode="text" autoCapitalize="characters" autoComplete="off" aria-label="PIN mpya / New PIN" style={{...inp,marginBottom:0,letterSpacing:4,fontWeight:700}}/>
                <button onClick={()=>setPinVal(rndPin())} style={pill(false,t.bl)}>🎲</button>
                <button disabled={busy} onClick={()=>setPin(s)} style={pill(true,t.gr)}>Hifadhi</button>
              </div>
              <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"4px 0 0"}}>Herufi au tarakimu 4–8 (mf. ML2746). Tuma kwa mfanyakazi kupitia WhatsApp baada ya kuhifadhi. / 4–8 letters or digits (e.g. ML2746). Send it to them on WhatsApp after saving.</p>
            </div>)}
            {shown&&shown.id===s.id&&(<div style={{marginTop:8,padding:"10px 12px",borderRadius:10,background:t.gr+"18",border:"1px solid "+t.gr+"55"}}>
              <div style={{fontFamily:"sans-serif",fontSize:12.5,color:t.text,fontWeight:700}}>✓ PIN ya {s.name.split(" ")[0]}: <span style={{letterSpacing:3,fontSize:16}}>{shown.pin}</span></div>
              <div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"3px 0 8px"}}>Itaonekana mara hii tu. / Shown only this once.</div>
              <a href={waTo(s.phone,pinMsg(s.name,shown.pin))} target="_blank" rel="noopener" style={{display:"inline-block",background:"#0B6B5F",color:"#fff",textDecoration:"none",fontFamily:"sans-serif",fontWeight:800,fontSize:12.5,padding:"9px 14px",borderRadius:10}}>💬 Tuma kwa WhatsApp / Send on WhatsApp</a>
              <button onClick={()=>setShown(null)} style={{...pill(false,t.dim),marginLeft:8}}>Funga</button>
            </div>)}
          </div>); })}
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"8px 0 0",lineHeight:1.5}}>Ukurasa wa kuingia hauonyeshi majina — kila mtu anaweka PIN yake tu, na PIN ni lazima iwe ya kipekee. Mtu akiacha kazi, mzime kwenye kichupo cha Waajiriwa. / The clock-in page shows no names — each person types only their PIN, and every PIN must be unique. Deactivate leavers in the Waajiriwa tab.</p>
      </Card>

      <Card style={{padding:"12px 14px",marginBottom:12}}>
        {head("🔗 KIUNGO CHA WAFANYAKAZI / STAFF LINK")}
        <div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text,overflowWrap:"anywhere",marginBottom:8}}>{ATT_LINK}</div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <button onClick={()=>{ try{ navigator.clipboard.writeText(ATT_LINK); flash(true,"✓ Kimenakiliwa / Copied"); }catch(e){ flash(false,"Nakili kwa mkono / Copy manually"); } }} style={pill(false,t.gold)}>📋 Nakili / Copy</button>
          <a href={"https://wa.me/?text="+encodeURIComponent("Mahudhurio ya Jiko La Bibi — ingia/toka hapa: "+ATT_LINK)} target="_blank" rel="noopener" style={{...pill(false,"#0B6B5F"),textDecoration:"none"}}>💬 WhatsApp</a>
          <a href="/kazi-qr.png" download="kazi-qr.png" style={{...pill(true,t.gold),textDecoration:"none"}}>🚪 QR ya mlangoni / Door QR</a>
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"8px 0 0",lineHeight:1.5}}>Ushauri: kila mfanyakazi aweke kiungo hiki kwenye skrini ya nyumbani (Chrome → ⋮ → Ongeza kwenye skrini ya nyumbani). / Tip: staff add this link to their home screen (Chrome → ⋮ → Add to Home screen).</p>
      </Card>
      </>}
    </div>
  );
}

// ═══ POINTI / SERVICE POINTS & MONTHLY BONUS — owner awards points, customers rate via QR, month's top scorer wins bonus_pct % of their salary ═══
const MAONI_LINK = "https://jikolabibijjj.com/maoni";
const PTS_PRESETS = [
  {l:"🙏 Mteja alimsifu / Customer praised",p:5},
  {l:"✨ Usafi bora / Great cleanliness",p:3},
  {l:"🤝 Alimsaidia mwenzake / Helped a colleague",p:3},
  {l:"🔥 Alienda hatua ya ziada / Went the extra mile",p:10},
  {l:"⚠️ Kosa dogo / Small mistake",p:-3},
];
function PointsTab(){
  const {t}=useT();
  const {staff}=useAdmin();
  const [cfg,setCfg]=useState({bonus_pct:10});
  const [mon,setMon]=useState(0);               // 0 = this month, -1 = last month (ET)
  const [pts,setPts]=useState(null);           // staff_points rows this month (null = loading)
  const [rat,setRat]=useState([]);             // service_ratings (latest 100)
  const [err,setErr]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState(null);
  const noteT=useRef(null);
  const [aStaff,setAStaff]=useState("");
  const [aPts,setAPts]=useState("");
  const [aWhy,setAWhy]=useState("");
  const [pctIn,setPctIn]=useState("10");
  const flash=(ok,msg)=>{ setNote({ok,msg}); clearTimeout(noteT.current); noteT.current=setTimeout(()=>setNote(null),ok?4000:9000); };
  const inp={width:"100%",boxSizing:"border-box",padding:"10px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg||"transparent",color:t.inputColor||t.text,fontFamily:"sans-serif",fontSize:14,marginBottom:8};
  const pill=(on,c)=>({fontFamily:"sans-serif",fontSize:11,fontWeight:700,padding:"8px 10px",borderRadius:99,cursor:"pointer",border:"1px solid "+(on?c:t.border),background:on?c+"22":"transparent",color:on?c:t.dim,textAlign:"left"});
  const lbl={fontFamily:"sans-serif",fontSize:11,color:t.dim2,fontWeight:700};
  const head=(txt)=><div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8}}>{txt}</div>;
  const money=n=>PRES?MASK+" TZS":Number(n||0).toLocaleString("en-US")+" TZS";
  async function sb(){ const {supabase}=await Promise.resolve(SUPA); return supabase; }
  const ymOf=off=>{ const [y,m]=dateStrET().slice(0,7).split("-").map(Number); const d=new Date(Date.UTC(y,m-1+off,1)); return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0"); };
  const ym=ymOf(mon);
  const monthName=new Date(ym+"-15T12:00:00Z").toLocaleDateString("en-US",{timeZone:"UTC",month:"long",year:"numeric"});
  async function load(){
    setErr("");
    try{
      const supabase=await sb();
      const start=etToIso(ym+"-01","00:00"), nxt=ymOf(mon+1), end=new Date(new Date(etToIso(nxt+"-01","00:00")).getTime()-1).toISOString();
      const [c,p,r,b]=await Promise.all([
        supabase.from("points_settings").select("*").eq("id","main").limit(1),
        supabase.from("staff_points").select("*").gte("created_at",start).lte("created_at",end).order("created_at",{ascending:false}).limit(1000),
        supabase.from("service_ratings").select("*").order("created_at",{ascending:false}).limit(100),
        supabase.from("staff_points").select("*").eq("period",ym).order("created_at",{ascending:false}).limit(200),
      ]);
      const bad=c.error||p.error||r.error||b.error; if(bad){ setErr(bad.message||"error"); setPts([]); return; }
      const s=(c.data&&c.data[0])||null; if(s&&s.bonus_pct!=null){ setCfg(s); setPctIn(String(s.bonus_pct)); }
      const paidRows=(b.data||[]).filter(x=>x.kind==="bonus_paid");
      setPts([...(p.data||[]).filter(x=>x.kind!=="bonus_paid"),...paidRows].sort((x,y)=>String(y.created_at).localeCompare(String(x.created_at)))); setRat(r.data||[]);
    }catch(e){ setErr(String(e.message||e)); setPts([]); }
  }
  useEffect(()=>{ load(); },[mon]);  

  const active=(staff||[]).filter(s=>s.active!==false);
  const pct=Number(cfg.bonus_pct)||10;
  const board=active.map(s=>{
    const mine=(pts||[]).filter(x=>String(x.staff_id)===String(s.id));
    const p=mine.reduce((a,x)=>a+(x.kind==="bonus_paid"?0:(x.points||0)),0);
    const paid=mine.filter(x=>x.kind==="bonus_paid").reduce((a,x)=>a+(x.amount_tzs||0),0);
    const rs=rat.filter(x=>String(x.staff_id)===String(s.id)&&Date.now()-new Date(x.created_at).getTime()<30*864e5);
    const avg=rs.length?Math.round(rs.reduce((a,x)=>a+x.stars,0)/rs.length*10)/10:null;
    const sal=Number(s.monthly_salary)||0;
    return {s,p,paid,avg,n:rs.length,sal,prize:Math.round(sal*pct/100)};
  }).sort((a,b)=>b.p-a.p);
  const top=board.length?board[0].p:0;
  board.forEach(b=>{ b.win=top>0&&b.p===top; b.est=b.win?Math.max(0,b.prize-b.paid):0; });
  const inbox=rat.filter(x=>x.status==="new");
  const suggest=st=>st===5?5:st===4?3:st===3?1:0;
  const stars=n=>"★".repeat(n)+"☆".repeat(5-n);

  async function award(){
    const s=active.find(x=>String(x.id)===aStaff);
    const n=parseInt(aPts,10);
    if(!s){ flash(false,"✗ Chagua mfanyakazi / Pick a staff member"); return; }
    if(!n||n<-50||n>50){ flash(false,"✗ Pointi ziwe kati ya -50 na 50 (si 0) / Points must be between -50 and 50 (not 0)"); return; }
    if(!aWhy.trim()){ flash(false,"✗ Andika sababu / Write a reason"); return; }
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("staff_points").insert({staff_id:String(s.id),staff_name:s.name,points:n,kind:n<0?"penalty":"award",reason:aWhy.trim().slice(0,200)}); if(error) throw error; flash(true,"✓ "+(n>0?"+":"")+n+" → "+s.name); setAPts(""); setAWhy(""); await load(); }
    catch(e){ flash(false,/relation|schema cache|does not exist/i.test(String(e.message||e))?"✗ Endesha migration_points.sql kwenye Supabase kwanza / Run migration_points.sql first":"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function countRating(r,n){
    setBusy(true);
    try{ const supabase=await sb(); const {data,error}=await supabase.rpc("points_count_rating",{p_rating_id:r.id,p_points:n}); if(error) throw error; if(data&&data.ok===false) flash(false,"✗ Tayari imeshughulikiwa / Already handled"); else flash(true,"✓ Imehesabiwa / Counted"+(n?" ("+(n>0?"+":"")+n+")":"")); await load(); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function ignoreRating(r){
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.rpc("points_ignore_rating",{p_rating_id:r.id}); if(error) throw error; flash(true,"✓ Imeondolewa / Dismissed"); await load(); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function togglePublic(r){
    setBusy(true);
    try{ const supabase=await sb(); const next=!r.public_ok; const {error}=await supabase.from("service_ratings").update({public_ok:next}).eq("id",r.id); if(error) throw error;
      setRat(arr=>arr.map(x=>x.id===r.id?{...x,public_ok:next}:x)); flash(true,next?"✓ Itaonekana kwenye tovuti / Now showing on the website":"✓ Imefichwa kwenye tovuti / Hidden from the website"); }
    catch(e){ const m=String(e.message||e); flash(false,/public_ok|schema cache|column/i.test(m)?"✗ Endesha SQL ya maoni kwenye Supabase kwanza / Run the reviews SQL in Supabase first":"✗ "+m); }
    setBusy(false);
  }
  async function payBonus(b){
    if(b.est<=0) return;
    if(!window.confirm("Weka alama kuwa umemlipa "+b.s.name+" "+money(b.est)+"? / Mark "+money(b.est)+" as paid to "+b.s.name+"?")) return;
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("staff_points").insert({staff_id:String(b.s.id),staff_name:b.s.name,points:0,amount_tzs:b.est,kind:"bonus_paid",period:ym,reason:"Bonasi ya "+monthName+" imelipwa / Bonus paid"}); if(error) throw error; flash(true,"✓ Imewekwa: "+money(b.est)); await load(); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function saveCfg(){
    const r=parseInt(pctIn,10);
    if(!(r>=1&&r<=50)){ flash(false,"✗ Asilimia iwe 1–50 / Percent must be 1–50"); return; }
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("points_settings").upsert({id:"main",bonus_pct:r,updated_at:new Date().toISOString()}); if(error) throw error; flash(true,"✓ Imehifadhiwa / Saved"); await load(); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  const shareTxt="Tupe maoni kuhusu huduma yetu (sekunde 20): "+MAONI_LINK+" — Asante! Jiko La Bibi JJJ";
  const ledger=(pts||[]).slice(0,25);

  return (
    <div style={{padding:"0 0 24px"}}>
      {note&&<div role="status" style={{position:"fixed",top:58,left:12,right:12,maxWidth:520,margin:"0 auto",zIndex:300,padding:"10px 14px",borderRadius:12,background:note.ok?"#0F766E":"#B42318",color:"#fff",fontFamily:"sans-serif",fontSize:13,fontWeight:700,boxShadow:"0 4px 16px rgba(0,0,0,.3)"}}>{note.msg}</div>}
      <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 10px",lineHeight:1.5}}>Pointi zinaendelea kuongezeka mwezi mzima. Mwisho wa mwezi, mwenye pointi nyingi zaidi anapata <b>{pct}% ya mshahara wake</b> kama bonasi. / Points keep adding up all month. At month end the top scorer gets <b>{pct}% of their salary</b> as a bonus.</p>
      {err&&<Card style={{padding:"10px 12px",marginBottom:10,borderLeft:"3px solid "+t.rd}}><p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:0,lineHeight:1.6}}>⚙️ Endesha <b>migration_points.sql</b> kwenye Supabase (SQL editor) mara moja. / Run <b>migration_points.sql</b> once in the Supabase SQL editor.<br/><span style={{opacity:.7}}>{err}</span></p></Card>}

      <Card fold={"pt-board"} style={{padding:"12px 14px",marginBottom:12}}>
        {head("🏆 ORODHA YA "+monthName.toUpperCase()+" / LEADERBOARD")}
        <div style={{display:"flex",gap:6,marginBottom:8}}>
          <button type="button" onClick={()=>setMon(0)} style={pill(mon===0,t.gold)}>Mwezi huu / This month</button>
          <button type="button" onClick={()=>setMon(-1)} style={pill(mon===-1,t.gold)}>Uliopita / Last month</button>
        </div>
        {pts===null&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Inapakia… / Loading…</p>}
        {pts&&board.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Hakuna wafanyakazi. / No staff yet.</p>}
        {pts&&board.map((b,i)=>(
          <div key={b.s.id} style={{display:"flex",alignItems:"center",gap:8,padding:"9px 0",borderTop:i?"1px solid "+t.border:"none"}}>
            <div style={{fontSize:18,width:26,textAlign:"center"}}>{i===0&&b.p>0?"🥇":i===1&&b.p>0?"🥈":i===2&&b.p>0?"🥉":i+1}</div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{b.s.name}</div>
              <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>{b.avg!=null?"⭐ "+b.avg+" ("+b.n+") · ":""}{b.win?<span>👑 <b>Mshindi / Winner</b>: {b.sal>0?money(b.prize)+" ("+pct+"% ya "+money(b.sal)+")":"weka mshahara kwenye Wafanyakazi / set salary in Staff"}</span>:<span>{b.sal>0?"Anaweza kupata "+money(b.prize):"—"}</span>}{b.paid>0?" · imelipwa "+money(b.paid):""}</div>
            </div>
            <div style={{fontFamily:"sans-serif",fontSize:16,fontWeight:800,color:b.p<0?t.rd:t.gold,minWidth:34,textAlign:"right"}}>{b.p}</div>
            {b.win&&<button disabled={busy||b.est<=0} onClick={()=>payBonus(b)} style={{...pill(b.est>0,"#0F766E"),opacity:b.est>0?1:.4,padding:"7px 9px"}}>💵 Lipwa</button>}
          </div>
        ))}
      </Card>

      <Card fold={"pt-award"} style={{padding:"12px 14px",marginBottom:12}}>
        {head("➕ TOA POINTI / AWARD POINTS")}
        <select value={aStaff} onChange={e=>setAStaff(e.target.value)} style={inp}><option value="">— Chagua mfanyakazi / Pick staff —</option>{active.map(s=><option key={s.id} value={String(s.id)}>{s.name}</option>)}</select>
        <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:8}}>
          {PTS_PRESETS.map(pr=><button key={pr.l} type="button" onClick={()=>{ setAPts(String(pr.p)); setAWhy(pr.l); }} style={pill(aWhy===pr.l,pr.p<0?t.rd:"#0F766E")}>{pr.l} <b style={{float:"right"}}>{pr.p>0?"+":""}{pr.p}</b></button>)}
        </div>
        <div style={{display:"flex",gap:8}}>
          <input value={aPts} onChange={e=>setAPts(e.target.value.replace(/[^\d-]/g,"").slice(0,3))} inputMode="numeric" placeholder="± pointi" style={{...inp,width:96,flex:"none"}}/>
          <input value={aWhy} onChange={e=>setAWhy(e.target.value)} maxLength={200} placeholder="Sababu / Reason" style={{...inp,flex:1,minWidth:0}}/>
        </div>
        <button disabled={busy} onClick={award} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:t.gold,color:t.onGold,fontFamily:"sans-serif",fontSize:14,fontWeight:800,cursor:"pointer"}}>Hifadhi pointi / Save points</button>
      </Card>

      <Card fold={"pt-rate"} foldDef={false} style={{padding:"12px 14px",marginBottom:12}}>
        {head("💬 MAONI YA WATEJA / CUSTOMER RATINGS ("+inbox.length+")")}
        {inbox.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Hakuna maoni mapya. Weka QR mezani! / No new ratings. Put the QR on the tables!</p>}
        {inbox.slice(0,15).map((r,i)=>{ const sg=suggest(r.stars), has=!!r.staff_id; return (
          <div key={r.id} style={{padding:"9px 0",borderTop:i?"1px solid "+t.border:"none"}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:12,color:t.text}}>
              <span><b style={{color:r.stars<=2?t.rd:t.gold,letterSpacing:1}}>{stars(r.stars)}</b> · {r.staff_name||"—"}</span>
              <span style={{fontSize:10,color:t.dim2}}>{attDay(r.created_at).slice(5)} <DualT a={r.created_at}/></span>
            </div>
            {r.comment&&<div style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:"4px 0",lineHeight:1.5}}>“{r.comment}”</div>}
            <div style={{display:"flex",gap:6,marginTop:6}}>
              {has&&<button disabled={busy} onClick={()=>countRating(r,sg)} style={pill(true,"#0F766E")}>✓ Hesabu {sg>0?"+"+sg:"0"}</button>}
              <button disabled={busy} onClick={()=>ignoreRating(r)} style={pill(false,t.dim)}>✕ Puuza / Dismiss</button>
            </div>
            {!has&&<div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,marginTop:4}}>Maoni ya jumla — hayana mfanyakazi / General — no staff member</div>}
          </div>); })}
        {inbox.length>15&&<p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"8px 0 0"}}>+{inbox.length-15} zaidi baada ya kushughulikia hizi / more after you clear these</p>}
      </Card>

      {(()=>{
        const recent=rat.filter(x=>Date.now()-new Date(x.created_at).getTime()<30*864e5);
        const avg=recent.length?Math.round(recent.reduce((q,x)=>q+x.stars,0)/recent.length*10)/10:null;
        const tags={}; recent.forEach(x=>{ const m=/^\[Boresha: ([^\]]+)\]/.exec(x.comment||""); if(m) m[1].split(",").map(z=>z.trim()).filter(Boolean).forEach(z=>{ tags[z]=(tags[z]||0)+1; }); });
        const list=Object.entries(tags).sort((x,y)=>y[1]-x[1]).slice(0,6); const mx=list.length?list[0][1]:1;
        const dist=[5,4,3,2,1].map(n=>[n,recent.filter(x=>x.stars===n).length]);
        return (
        <Card fold={"pt-sum"} foldDef={false} style={{padding:"12px 14px",marginBottom:12}}>
          {head("📊 MUHTASARI WA MAONI (SIKU 30) / FEEDBACK SUMMARY")}
          {recent.length===0?<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Bado hakuna maoni. / No ratings yet.</p>:<>
            <div style={{fontFamily:"sans-serif",fontSize:13,color:t.text,marginBottom:8}}><b style={{fontSize:22,color:t.gold}}>⭐ {avg}</b> · maoni {recent.length} / ratings</div>
            {dist.map(([n,c])=><div key={n} style={{display:"flex",alignItems:"center",gap:6,fontFamily:"sans-serif",fontSize:11,color:t.dim2,marginBottom:3}}><span style={{width:22}}>{n}★</span><div style={{flex:1,height:8,borderRadius:4,background:t.border}}><div style={{width:(c/recent.length*100)+"%",height:8,borderRadius:4,background:n>=4?"#0F766E":n===3?t.gold:t.rd}}/></div><span style={{width:22,textAlign:"right"}}>{c}</span></div>)}
            <div style={{...lbl,margin:"12px 0 6px"}}>Wateja wanataka kuboresha / Customers want improved:</div>
            {list.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Hakuna aliyechagua bado. / None selected yet.</p>}
            {list.map(([k,c])=><div key={k} style={{display:"flex",alignItems:"center",gap:6,fontFamily:"sans-serif",fontSize:12,color:t.text,marginBottom:4}}><span style={{width:84}}>{k}</span><div style={{flex:1,height:10,borderRadius:5,background:t.border}}><div style={{width:(c/mx*100)+"%",height:10,borderRadius:5,background:t.gold}}/></div><b style={{width:22,textAlign:"right"}}>{c}</b></div>)}
          </>}
        </Card>); })()}

      {(()=>{ const cand=(rat||[]).filter(r=>r.stars>=4&&r.comment&&String(r.comment).trim()).slice(0,12); const shown=cand.filter(r=>r.public_ok).length; return (
        <Card fold={"pt-web"} foldDef={false} style={{padding:"12px 14px",marginBottom:12}}>
          {head("🌐 MAONI KWENYE TOVUTI / REVIEWS ON WEBSITE"+(shown?" · "+shown:""))}
          <p style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim2,lineHeight:1.45,margin:"0 0 8px"}}>Chagua maoni mazuri (nyota 4–5) yaonekane kwenye ukurasa wa mbele. Hayaonyeshi jina la mteja wala la mfanyakazi isipokuwa liko ndani ya maneno. Hakuna linalotoka bila wewe kuchagua. / Pick good (4–5★) comments to show on the home page. No customer name is shown; no review appears unless you choose it.</p>
          {cand.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Bado hakuna maoni mazuri yenye maneno. / No good comments with text yet.</p>}
          {cand.map((r,i)=>(
            <div key={r.id} style={{padding:"8px 0",borderTop:i?"1px solid "+t.border:"none"}}>
              <div style={{fontFamily:"sans-serif",fontSize:12,color:t.text,lineHeight:1.45,overflowWrap:"anywhere"}}><b style={{color:t.gold,letterSpacing:1}}>{stars(r.stars)}</b> “{r.comment}”</div>
              <button type="button" disabled={busy} aria-pressed={!!r.public_ok} onClick={()=>togglePublic(r)} style={{...pill(!!r.public_ok,t.gr),minHeight:44,marginTop:6,opacity:busy?.6:1}}>{r.public_ok?"✓ Inaonekana kwenye tovuti (gusa kuficha) / Showing — tap to hide":"🌐 Onyesha kwenye tovuti / Show on website"}</button>
            </div>))}
        </Card>); })()}

      <Card fold={"pt-qr"} foldDef={false} style={{padding:"12px 14px",marginBottom:12}}>
        {head("📱 QR YA WATEJA / CUSTOMER QR")}
        <div style={{display:"flex",gap:12,alignItems:"center"}}>
          <img src="/maoni-qr.png" alt="QR" width={110} height={157} style={{borderRadius:8,border:"1px solid "+t.border,background:"#fff",flex:"none"}}/>
          <div style={{flex:1,minWidth:0,fontFamily:"sans-serif",fontSize:11,color:t.dim2,lineHeight:1.6}}>
            Chapisha picha hii uibandike mezani/kaunta. Mteja anapiga picha, anachagua aliyemhudumia, anatoa nyota. / Print this poster for tables and counter.
            <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:8}}>
              <a href="/maoni-qr.png" download="maoni-qr.png" style={{...pill(true,t.gold),textDecoration:"none"}}>⬇ Pakua / Download</a>
              <button type="button" style={pill(false,t.dim)} onClick={()=>{ try{ navigator.clipboard.writeText(MAONI_LINK); flash(true,"✓ Kiungo kimenakiliwa / Link copied"); }catch(e){ flash(false,MAONI_LINK); } }}>📋 Nakili</button>
              <a href={"https://wa.me/?text="+encodeURIComponent(shareTxt)} target="_blank" rel="noreferrer" style={{...pill(false,"#0B6B5F"),textDecoration:"none"}}>WhatsApp</a>
            </div>
          </div>
        </div>
      </Card>

      <Card fold={"pt-bonus"} foldDef={false} style={{padding:"12px 14px",marginBottom:12}}>
        {head("⚙️ MIPANGO YA BONASI / BONUS SETTINGS")}
        <div style={lbl}>Bonasi kwa mshindi wa mwezi (% ya mshahara wake) / Winner's bonus (% of own salary)</div>
        <input value={pctIn} onChange={e=>setPctIn(e.target.value.replace(/\D/g,"").slice(0,2))} inputMode="numeric" style={inp}/>
        <button disabled={busy} onClick={saveCfg} style={{width:"100%",padding:"11px",borderRadius:10,border:"1px solid "+t.gold,background:"transparent",color:t.gold,fontFamily:"sans-serif",fontSize:13,fontWeight:800,cursor:"pointer"}}>Hifadhi / Save</button>
      </Card>

      <Card fold={"pt-ledger"} foldDef={false} style={{padding:"12px 14px"}}>
        {head("📜 HISTORIA YA MWEZI HUU / THIS MONTH'S LEDGER")}
        {ledger.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Bado hakuna. / Nothing yet.</p>}
        {ledger.map((x,i)=>(
          <div key={x.id} style={{display:"flex",justifyContent:"space-between",gap:8,padding:"7px 0",borderTop:i?"1px solid "+t.border:"none",fontFamily:"sans-serif",fontSize:12,color:t.text}}>
            <span style={{minWidth:0}}><b>{x.staff_name||"?"}</b> · {x.reason||""}<br/><span style={{fontSize:10,color:t.dim2}}>{attDay(x.created_at).slice(5)} <DualT a={x.created_at}/></span></span>
            <b style={{whiteSpace:"nowrap",color:x.kind==="bonus_paid"?"#0F766E":(x.points<0?t.rd:t.gold)}}>{x.kind==="bonus_paid"?money(x.amount_tzs):(x.points>0?"+":"")+x.points}</b>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ═══ MALIPO / STAFF PAY REPORT — one card per person: days, hours, points, bonus winner, salary, paid so far, balance ═══
// Guards, cleaners and other non-staff payments: totals per person and per month for a whole year
function OutsidersYear({refreshKey}){
  const {t}=useT();
  const [yr,setYr]=useState(()=>Number(new Date().toLocaleDateString("en-CA",{timeZone:"Africa/Dar_es_Salaam"}).slice(0,4)));
  const [rows,setRows]=useState(null);
  const [open,setOpen]=useState("");
  const MS=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Ago","Sep","Okt","Nov","Des"];
  useEffect(()=>{ let off=false; (async()=>{
    setRows(null);
    try{
      const {supabase}=await Promise.resolve(SUPA);
      const r=await supabase.from("daily_costs").select("*").eq("category","walinzi").gte("cost_date",yr+"-01-01").lte("cost_date",yr+"-12-31").order("cost_date",{ascending:true}).limit(2000);
      const seen=new Set(); const list=(r.data||[]).filter(c=>{ const k=c.id!=null?"i"+c.id:"n"+c.cost_date+c.amount+c.description; if(seen.has(k)) return false; seen.add(k); return true; });
      if(!off) setRows(r.error?[]:list);
    }catch(e){ if(!off) setRows([]); }
  })(); return ()=>{off=true;}; },[yr,refreshKey]);
  const nameOf=d=>{ const x=String(d||"").replace(/\[\d{4}-\d{2}\]/g,"").split(/\s[-–—]\s|,|\(/)[0].trim(); return x||"(bila jina)"; };
  const monthOf=c=>{ const m=String(c.description||"").match(/\[(\d{4})-(\d{2})\]/); return m&&Number(m[1])===yr?Number(m[2])-1:Number(String(c.cost_date).slice(5,7))-1; };
  const people={}; const byMonth=Array(12).fill(0); let total=0;
  (rows||[]).forEach(c=>{ const a=Number(c.amount)||0; const k=nameOf(c.description); const key=k.toLowerCase(); const m=monthOf(c);
    if(!people[key]) people[key]={name:k,total:0,months:Array(12).fill(0)};
    people[key].total+=a; people[key].months[m]+=a; byMonth[m]+=a; total+=a; });
  const list=Object.values(people).sort((a,b)=>b.total-a.total);
  const money=n=>PRES?MASK+" TZS":Number(n||0).toLocaleString("en-US")+" TZS";
  const nav={background:"none",border:"1px solid "+t.border,borderRadius:8,color:t.text,fontFamily:"sans-serif",fontSize:14,fontWeight:800,padding:"4px 12px",minHeight:36,cursor:"pointer"};
  return (
    <Card style={{padding:"12px 14px",marginBottom:12,borderLeft:"3px solid "+t.border}}>
      <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,letterSpacing:"1.2px",color:t.gold}}>🛡️ MWAKA MZIMA: WALINZI NA WENGINE / YEAR VIEW: NON-STAFF</div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:12,margin:"8px 0"}}>
        <button aria-label="Mwaka uliopita / Previous year" onClick={()=>setYr(y=>y-1)} style={nav}>◀</button>
        <span style={{fontFamily:"Georgia,serif",fontSize:18,fontWeight:800,color:t.text}}>{yr}</span>
        <button aria-label="Mwaka ujao / Next year" onClick={()=>setYr(y=>y+1)} style={nav}>▶</button>
      </div>
      {rows===null?<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim}}>Inapakia… / Loading…</p>:rows.length===0?
        <p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim,lineHeight:1.5}}>Hakuna malipo ya {yr}. Yaweke Ingiza → Gharama → "Mlinzi-Usafi". / No payments for {yr}.</p>:<>
        <div style={{fontFamily:"sans-serif",fontSize:13,color:t.text,marginBottom:6}}>Jumla ya {yr} / Year total: <b style={{color:t.gold}}>{money(total)}</b></div>
        <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,color:t.dim2,letterSpacing:"1px",margin:"8px 0 2px"}}>KILA MTU / PER PERSON</div>
        {list.map(p=>(
          <div key={p.name} style={{borderTop:"1px solid "+t.border}}>
            <button onClick={()=>setOpen(open===p.name?"":p.name)} aria-expanded={open===p.name} style={{width:"100%",display:"flex",justifyContent:"space-between",gap:8,background:"none",border:"none",padding:"9px 0",cursor:"pointer",fontFamily:"sans-serif",fontSize:13,color:t.text,textAlign:"left"}}>
              <span style={{fontWeight:800,overflowWrap:"anywhere"}}>{open===p.name?"▼":"▶"} {p.name}</span><b style={{whiteSpace:"nowrap"}}>{money(p.total)}</b>
            </button>
            {open===p.name&&<div style={{paddingBottom:8}}>{p.months.map((v,i)=>v>0&&<div key={i} style={{display:"flex",justifyContent:"space-between",fontFamily:"sans-serif",fontSize:12,color:t.dim,padding:"2px 0 2px 16px"}}><span>{MS[i]} {yr}</span><b style={{color:t.text}}>{money(v)}</b></div>)}</div>}
          </div>))}
        <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,color:t.dim2,letterSpacing:"1px",margin:"10px 0 2px"}}>KILA MWEZI / PER MONTH</div>
        {byMonth.map((v,i)=>(
          <div key={i} style={{display:"flex",justifyContent:"space-between",borderTop:"1px solid "+t.border,padding:"6px 0",fontFamily:"sans-serif",fontSize:12.5,color:v>0?t.text:t.dim2}}><span>{MS[i]}</span><b>{v>0?money(v):"—"}</b></div>))}
      </>}
    </Card>
  );
}

// ═══ HR — staff management: pay, hours, bonuses, printable statements (replaces the old "Malipo" tab) ═══
const hrAdd=(ds,n)=>{ const d=new Date(ds+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const hrWeekStart=ds=>hrAdd(ds,-((new Date(ds+"T12:00:00Z").getUTCDay()+1)%7));   // pay week = Saturday → Friday (same as "hours this week" in Mahudhurio)
const hrShort=ds=>new Date(ds+"T12:00:00Z").toLocaleDateString("en-GB",{timeZone:"UTC",day:"numeric",month:"short"});
const hrRm=n=>Number(n||0).toLocaleString("en-US");   // statements always show the real numbers (presenter mode only hides the screen)
const HR_WHY=[["Sikukuu","Holiday work"],["Siku maalum","Special day"],["Kazi nzuri","Great work"]];
const hrDocCss="@media print{#root{display:none!important}.hr-overlay{position:static!important;overflow:visible!important;background:#fff!important}.hr-noprint{display:none!important}#hr-print{box-shadow:none!important;margin:0!important;max-width:none!important;padding:0!important}@page{margin:14mm}}";
function HRDoc({title,onClose,children}){
  const {t}=useT();
  const box=useRef(null);
  useEffect(()=>{ const prev=document.activeElement; if(box.current) box.current.focus(); const k=e=>{ if(e.key==="Escape") onClose(); }; document.addEventListener("keydown",k); return ()=>{ document.removeEventListener("keydown",k); if(prev&&prev.focus) prev.focus(); }; },[]);    
  const b={fontFamily:"sans-serif",fontSize:13,fontWeight:800,minHeight:44,padding:"0 18px",borderRadius:99,cursor:"pointer",border:"none"};
  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="hr-overlay" style={{position:"fixed",inset:0,zIndex:10000,background:"#e5e9f0",overflowY:"auto",WebkitOverflowScrolling:"touch",outline:"none"}}>
      <style>{hrDocCss}</style>
      <div className="hr-noprint" style={{position:"sticky",top:0,zIndex:2,display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",padding:"10px 12px",background:"#0b1f4d"}}>
        <button type="button" onClick={onClose} style={{...b,background:"transparent",color:"#fff",border:"1px solid #ffffff88"}}>← Funga / Close</button>
        <button type="button" onClick={()=>window.print()} style={{...b,background:t.gold,color:t.onGold}}>🖨 Chapisha / Print · PDF</button>
      </div>
      <div id="hr-print" style={{background:"#fff",color:"#111",maxWidth:780,margin:"12px auto",padding:"26px 22px",borderRadius:6,boxShadow:"0 2px 14px #0003",fontFamily:"Georgia,'Times New Roman',serif",lineHeight:1.45,boxSizing:"border-box"}}>{children}</div>
    </div>,document.body);
}
function HRDocHead({kind,sub}){
  return (<div style={{borderBottom:"2px solid #0b1f4d",paddingBottom:10,marginBottom:14,display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",alignItems:"flex-end"}}>
    <div><div style={{fontSize:20,fontWeight:800,color:"#0b1f4d",letterSpacing:".5px"}}>JIKO LA BIBI JJJ</div><div style={{fontFamily:"sans-serif",fontSize:11,color:"#555"}}>Unyamwezini Jiko La Bibi JJJ · Goba Njia Nne, Dar es Salaam</div></div>
    <div style={{textAlign:"right"}}><div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:"#0b1f4d"}}>{kind}</div><div style={{fontFamily:"sans-serif",fontSize:11,color:"#555"}}>{sub}</div></div>
  </div>);
}
const hrTh={textAlign:"left",fontFamily:"sans-serif",fontSize:10.5,letterSpacing:".6px",color:"#444",borderBottom:"1px solid #999",padding:"5px 6px",fontWeight:800};
const hrTd={fontFamily:"sans-serif",fontSize:12.5,padding:"5px 6px",borderBottom:"1px solid #ddd",verticalAlign:"top",overflowWrap:"anywhere"};
const hrNum={...hrTd,textAlign:"right",whiteSpace:"nowrap"};
function HRStatement({c,month,label,monthly,issued}){
  const pay=c.pays.concat(c.bons);
  return (<div>
    <HRDocHead kind={monthly?"HATI YA MALIPO / PAY STATEMENT":"MUHTASARI WA WIKI / WEEKLY SUMMARY"} sub={label}/>
    <table style={{width:"100%",borderCollapse:"collapse",marginBottom:14}}><tbody>
      <tr><td style={{...hrTd,width:"34%",color:"#555"}}>Mfanyakazi / Employee</td><td style={{...hrTd,fontWeight:800}}>{c.s.name}</td></tr>
      {c.s.role&&<tr><td style={{...hrTd,color:"#555"}}>Nafasi / Role</td><td style={hrTd}>{c.s.role}</td></tr>}
      <tr><td style={{...hrTd,color:"#555"}}>Kipindi / Period</td><td style={hrTd}>{label}</td></tr>
      <tr><td style={{...hrTd,color:"#555"}}>Imetolewa / Issued</td><td style={hrTd}>{issued}</td></tr>
    </tbody></table>
    <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,letterSpacing:".8px",color:"#0b1f4d",margin:"0 0 4px"}}>KAZI / ATTENDANCE</div>
    <table style={{width:"100%",borderCollapse:"collapse",marginBottom:14}}><tbody>
      <tr><td style={hrTd}>Siku zilizofanya kazi / Days worked</td><td style={hrNum}>{c.days}</td></tr>
      <tr><td style={hrTd}>Masaa / Hours</td><td style={hrNum}>{c.hours.toFixed(1)}</td></tr>
      {monthly&&<tr><td style={hrTd}>Pointi / Points</td><td style={hrNum}>{c.points}</td></tr>}
      {monthly&&c.byWeek.map(w=><tr key={w.ws}><td style={{...hrTd,paddingLeft:18,color:"#555"}}>Wiki {hrShort(w.ws)} – {hrShort(hrAdd(w.ws,6))}</td><td style={{...hrNum,color:"#555"}}>{w.hours.toFixed(1)} h · {w.days} siku</td></tr>)}
    </tbody></table>
    {c.open>0&&<p style={{fontFamily:"sans-serif",fontSize:11,color:"#8a5a00",margin:"-6px 0 12px"}}>Kumbuka: mara {c.open} hukubonyeza TOKA, kwa hiyo masaa yanaweza kuwa pungufu. / Note: {c.open} shift(s) have no clock-out, so hours may be low.</p>}
    {monthly&&<>
      <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,letterSpacing:".8px",color:"#0b1f4d",margin:"0 0 4px"}}>MAPATO / EARNINGS (TZS)</div>
      <table style={{width:"100%",borderCollapse:"collapse",marginBottom:14}}><tbody>
        <tr><td style={hrTd}>Mshahara / Salary</td><td style={hrNum}>{hrRm(c.salary)}</td></tr>
        {c.bonus>0&&<tr><td style={hrTd}>Bonasi ya pointi / Points bonus</td><td style={hrNum}>{hrRm(c.bonus)}</td></tr>}
        {c.bons.map(b=><tr key={b.k}><td style={hrTd}>Bonasi / Bonus — {b.why}<span style={{color:"#777"}}> · {b.date}</span></td><td style={hrNum}>{hrRm(b.amount)}</td></tr>)}
        <tr><td style={{...hrTd,fontWeight:800}}>JUMLA / TOTAL</td><td style={{...hrNum,fontWeight:800}}>{hrRm(c.total)}</td></tr>
        {c.ded>0&&<tr><td style={hrTd}>Kato la mkopo / Loan deduction</td><td style={hrNum}>−{hrRm(c.ded)}</td></tr>}
        {c.ded>0&&<tr><td style={{...hrTd,fontWeight:800}}>UTAPOKEA / NET PAY</td><td style={{...hrNum,fontWeight:800}}>{hrRm(c.net)}</td></tr>}
      </tbody></table>
    </>}
    {monthly&&c.loans.length>0&&<>
      <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,letterSpacing:".8px",color:"#0b1f4d",margin:"0 0 4px"}}>MKOPO / LOAN (TZS)</div>
      <table style={{width:"100%",borderCollapse:"collapse",marginBottom:14}}><tbody>
        {c.loans.map(l=><Fragment key={l.id}>
          <tr><td style={hrTd}>Mkopo / Loan — {l.date}{l.reason?" · "+l.reason:""}</td><td style={hrNum}>{hrRm(l.amount)}</td></tr>
          {l.pays.map(x=><tr key={x.k}><td style={{...hrTd,paddingLeft:18,color:"#555"}}>Alirudisha / Repaid — {x.date}</td><td style={{...hrNum,color:"#555"}}>−{hrRm(x.amount)}</td></tr>)}
          <tr><td style={{...hrTd,fontWeight:800}}>SALIO / BALANCE</td><td style={{...hrNum,fontWeight:800}}>{hrRm(l.balAfter)}</td></tr>
        </Fragment>)}
      </tbody></table>
    </>}
    <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,letterSpacing:".8px",color:"#0b1f4d",margin:"0 0 4px"}}>{monthly?"MALIPO YALIYOFANYIKA / PAYMENTS MADE (TZS)":"MALIPO YA WIKI / PAID THIS WEEK (TZS)"}</div>
    <table style={{width:"100%",borderCollapse:"collapse",marginBottom:14}}><tbody>
      {pay.length===0&&c.bonusPaid===0&&<tr><td style={{...hrTd,color:"#777"}} colSpan={2}>Hakuna malipo bado. / No payments yet.</td></tr>}
      {c.pays.map(p=><tr key={p.k}><td style={hrTd}>{p.date} · {p.why}</td><td style={hrNum}>{hrRm(p.amount)}</td></tr>)}
      {c.bons.map(p=><tr key={"b"+p.k}><td style={hrTd}>{p.date} · Bonasi / Bonus — {p.why}</td><td style={hrNum}>{hrRm(p.amount)}</td></tr>)}
      {c.bonusPaid>0&&<tr><td style={hrTd}>Bonasi ya pointi imelipwa / Points bonus paid</td><td style={hrNum}>{hrRm(c.bonusPaid)}</td></tr>}
      <tr><td style={{...hrTd,fontWeight:800}}>IMELIPWA / PAID</td><td style={{...hrNum,fontWeight:800}}>{hrRm(c.paid)}</td></tr>
      {monthly&&<tr><td style={{...hrTd,fontWeight:800}}>IMEBAKI / LEFT</td><td style={{...hrNum,fontWeight:800,color:c.left>0?"#a11":"#0a6b32"}}>{c.left>0?hrRm(c.left):"0 — amelipwa yote / fully paid"}</td></tr>}
    </tbody></table>
    <div style={{display:"flex",gap:24,marginTop:34,fontFamily:"sans-serif",fontSize:11,color:"#555"}}>
      <div style={{flex:1,borderTop:"1px solid #333",paddingTop:4}}>Saini ya mwajiri / Employer</div>
      <div style={{flex:1,borderTop:"1px solid #333",paddingTop:4}}>Saini ya mfanyakazi / Employee</div>
    </div>
    <p style={{fontFamily:"sans-serif",fontSize:10.5,color:"#777",margin:"14px 0 0"}}>Ukiona kosa lolote, tujulishe. / If you see any mistake, please tell us.</p>
  </div>);
}

// ═══ HR VISUALS — pay mix, who is paid, hours worked, loans still owed ═══
function HRCharts({cards,monthly,money}){
  const {t}=useT();
  const tint=a=>t.dim2.replace(/[\d.]+\)$/,Math.round(a*25)/100+")");
  const sum=k=>cards.reduce((a,c)=>a+(c[k]||0),0);
  const lbl={fontFamily:"sans-serif",fontSize:10,fontWeight:800,letterSpacing:"1px",color:t.dim2,margin:"14px 0 6px"};
  const nm=c=>String(c.s.name||"").replace(/\s+/g," ").trim().split(" ")[0];
  const row=(key,name,pctW,color,right,sub)=><div key={key} style={{marginBottom:8}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:11.5,fontWeight:700,color:t.text,marginBottom:3}}><span style={{minWidth:0,overflowWrap:"anywhere"}}>{name}</span><span style={{flexShrink:0,color:t.dim}}>{right}</span></div>
    <div style={{height:9,borderRadius:5,background:tint(.5),overflow:"hidden"}}>{typeof pctW==="number"?<div style={{width:Math.max(2,pctW)+"%",height:"100%",borderRadius:5,background:color}}/>:pctW}</div>
    {sub&&<div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,marginTop:2}}>{sub}</div>}</div>;
  const hrs=cards.filter(c=>c.hours>0).sort((a,b)=>b.hours-a.hours);
  const hMax=Math.max(1,...hrs.map(c=>c.hours));
  const pay=monthly?cards.filter(c=>c.net>0||c.paid>0).sort((a,b)=>b.net-a.net):[];
  const pMax=Math.max(1,...pay.map(c=>Math.max(c.net,c.paid)));
  const loansOwed=monthly?cards.filter(c=>c.loanLeft>0).sort((a,b)=>b.loanLeft-a.loanLeft):[];
  const lMax=Math.max(1,...loansOwed.map(c=>c.loanLeft));
  const mixParts=monthly?[["Mshahara / Salary",sum("salary"),t.gold],["Bonasi ya pointi / Points bonus",sum("bonus"),t.gr],["Bonasi nyingine / Other bonuses",sum("extra"),t.bl]].filter(x=>x[1]>0):[];
  const mixTot=mixParts.reduce((a,x)=>a+x[1],0);
  if(!hrs.length&&!pay.length&&!loansOwed.length) return null;
  return <Card fold={"hr-viz"} style={{padding:"12px 14px",marginBottom:12,border:"1px solid "+t.gold+"44"}}>
    <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,letterSpacing:"1.3px",color:t.gold}}>📊 PICHA YA TIMU / TEAM AT A GLANCE</div>
    {mixParts.length>0&&<>
      <div style={lbl}>MALIPO YANAVYOGAWANYIKA / WHERE THE PAY COMES FROM</div>
      <div style={{display:"flex",height:14,borderRadius:7,overflow:"hidden"}}>{mixParts.map(([k,v,c])=><div key={k} style={{width:(v/mixTot*100)+"%",background:c}}/>)}</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:"4px 14px",marginTop:7}}>{mixParts.map(([k,v,c])=><span key={k} style={{fontFamily:"sans-serif",fontSize:11,color:t.text}}><i style={{display:"inline-block",width:9,height:9,borderRadius:3,background:c,marginRight:5}}/>{k}: <b>{money(v)}</b> · {Math.round(v/mixTot*100)}%</span>)}</div>
      {sum("ded")>0&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,marginTop:5}}>💳 Makato ya mikopo / Loan deductions: <b>−{money(sum("ded"))}</b></div>}
    </>}
    {pay.length>0&&<>
      <div style={lbl}>NANI AMELIPWA / WHO HAS BEEN PAID <span style={{fontWeight:600}}>(kijani / green = imelipwa, nyekundu / red = imebaki)</span></div>
      {pay.map(c=>{ const paid=Math.min(c.paid,c.net), left=Math.max(0,c.net-c.paid);
        return row("p"+c.s.id,nm(c),<div style={{display:"flex",height:"100%",width:(Math.max(c.net,c.paid)/pMax*100)+"%"}}><div style={{width:(c.net>0?paid/Math.max(c.net,c.paid)*100:100)+"%",background:t.gr}}/><div style={{flex:1,background:t.rd}}/></div>,t.gr,left>0?"Imebaki "+money(left):"✓ "+money(c.paid),(c.paid>c.net&&c.net>0?"Amelipwa zaidi kwa "+money(c.paid-c.net)+" / Paid "+money(c.paid-c.net)+" extra":null)); })}
    </>}
    {hrs.length>0&&<>
      <div style={lbl}>MASAA ALIYOFANYA KAZI / HOURS WORKED</div>
      {hrs.map((c,i)=>row("h"+c.s.id,(i===0?"🏆 ":"")+nm(c),c.hours/hMax*100,i===0?"linear-gradient(90deg,"+t.gold+","+t.gr+")":"linear-gradient(90deg,"+t.gold+"cc,"+t.gold+"66)",c.hours.toFixed(1)+" h",c.days+" siku / days · wastani / avg "+(c.days?(c.hours/c.days).toFixed(1):"0")+" h"))}
    </>}
    {loansOwed.length>0&&<>
      <div style={lbl}>MIKOPO BADO INADAIWA / LOANS STILL OWED</div>
      {loansOwed.map(c=>row("l"+c.s.id,nm(c),c.loanLeft/lMax*100,t.rd,money(c.loanLeft)))}
    </>}
  </Card>;
}

// Read-only booked-payments view. Salary-period tags are not payment dates; loans live elsewhere.
function payrollLedger138(costs){
  const dates=new Map(),periods=new Map();let total=0,untagged=0;
  for(const c of costs||[]){
    if(c.category!=="staff")continue;
    const n=Number(c.amount||0),d=String(c.cost_date||"").slice(0,10);
    const period=String(c.description||"").match(/\[(\d{4}-(?:0[1-9]|1[0-2]))\]/)?.[1]||"";
    total+=n;dates.set(d,(dates.get(d)||0)+n);
    if(period)periods.set(period,(periods.get(period)||0)+n);else untagged+=n;
  }
  const months=monthlyStaff138(costs,"0000-01-01","9999-12-31");
  return {total,months,dates:[...dates.entries()].sort((a,b)=>a[0].localeCompare(b[0])),periods:[...periods.entries()].sort((a,b)=>a[0].localeCompare(b[0])),untagged};
}
function PayrollCashPanel138({start,end,revision}){
  const {t,presenterMode}=useT();
  const payroll=useMonthlyStaff138(start,end,true);
  const [data,setData]=useState(null),[retry,setRetry]=useState(0),[show,setShow]=useState(false);
  const key=start+"|"+end+"|"+retry;
  useEffect(()=>{if(presenterMode)return;let alive=true;setData(null);
    pagedFinanceRows("daily_costs","cost_date",start,end,"cost_date,category,amount,description").then(rows=>{if(alive)setData({key,ledger:payrollLedger138(rows)});}).catch(()=>{if(alive)setData({key,error:true});});
    return()=>{alive=false;};
  },[start,end,key,revision,presenterMode]);
  if(presenterMode)return <Card style={{padding:10}}><span style={{fontSize:11,color:t.dim}}>Malipo binafsi yamefichwa / Private payroll view hidden.</span></Card>;
  const ledger=data?.key===key?data.ledger:null;

  return <Card style={{padding:12,marginBottom:10}}><section aria-label="Malipo kwa tarehe / Payroll by payment date" style={{fontFamily:"system-ui,sans-serif",minWidth:0}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:6,flexWrap:"wrap"}}><b style={{color:t.text,fontSize:15}}>Malipo kwa tarehe / Payroll by payment date</b><button onClick={()=>setRetry(v=>v+1)} style={{minHeight:34,padding:"4px 7px",border:"1px solid "+t.border,background:t.bg4,color:t.text,borderRadius:7,fontSize:11}}>Sasisha / Refresh</button></div>
    <p style={{fontSize:11,color:t.dim,margin:"4px 0 8px"}}>{start} – {end} · Gharama zilizowekwa kama staff / Expenses booked as staff. Si kiasi kinachodaiwa / Not salary due.</p>
    {!ledger?<p style={{fontSize:12,color:t.dim}}>{data?.key===key&&data.error?"Imeshindwa kupakia / Load failed":"Inapakia / Loading"}</p>:<>
      <div style={{padding:10,borderRadius:10,background:t.bg4,minWidth:0}}><span style={{fontSize:11,color:t.dim}}>Malipo ya wafanyakazi / Staff pay</span><b style={{display:"block",fontSize:22,color:t.pu,overflowWrap:"anywhere"}}>{fmt(ledger.total)}</b></div>
      <MonthlyStaff138 {...payroll}/>
      {ledger.dates.length? <><div style={{fontSize:12,fontWeight:800,color:t.text,marginTop:9}}>Siku za malipo / Payment days</div>{(show?ledger.dates:ledger.dates.slice(-4)).map(([d,v])=><div key={d} style={{marginTop:5}}><div style={{fontSize:11,display:"flex",justifyContent:"space-between",gap:6,flexWrap:"wrap",color:t.text}}><span>{d}</span><b>{fmt(v)}</b></div></div>)}
      {ledger.dates.length>4&&<button aria-expanded={show} onClick={()=>setShow(v=>!v)} style={{width:"100%",minHeight:36,marginTop:6,background:t.bg4,color:t.text,border:"1px solid "+t.border,borderRadius:8}}>{show?"Ficha / Collapse":"Siku zote / All days"}</button>}</>:<p style={{fontSize:11,color:t.dim}}>Hakuna malipo yaliyorekodiwa / No recorded payments.</p>}
      <div style={{fontSize:12,fontWeight:800,color:t.text,marginTop:12}}>Mwezi uliowekwa kwenye malipo / Tagged salary period</div>
      {ledger.periods.map(([m,v])=><div key={m} style={{display:"flex",justifyContent:"space-between",gap:7,fontSize:11,color:t.text,padding:"4px 0",borderBottom:"1px solid "+t.border}}><span>{m}</span><b>{fmt(v)}</b></div>)}
      <div style={{display:"flex",justifyContent:"space-between",gap:7,fontSize:11,color:t.dim,padding:"5px 0"}}><span>Bila mwezi uliowekwa / Untagged</span><b>{fmt(ledger.untagged)}</b></div>
      <p style={{fontSize:10.5,lineHeight:1.4,color:t.dim,margin:"4px 0 0"}}>Tarehe ya malipo haibadilishwi. Mwezi wa mshahara unaonyeshwa tu ikiwa umeandikwa. Mikopo haijajumuishwa. / Payment dates stay unchanged. Salary period shown only if tagged. Loans excluded.</p>
    </>}
  </section></Card>;
}

async function hrPeriodCosts144(supabase,start,end,period){
  const dated=hrPaged144(()=>supabase.from("daily_costs").select("*").gte("cost_date",start).lte("cost_date",end),["cost_date","id"]);
  const tagged=period?hrPaged144(()=>supabase.from("daily_costs").select("*").ilike("description","%["+period+"]%"),["cost_date","id"]):Promise.resolve([]);
  const [a,b]=await Promise.all([dated,tagged]);
  return [...new Map([...a,...b].map(c=>[String(c.id),c])).values()];
}
function payrollSummary144(cards){
  const sum=k=>cards.reduce((a,c)=>a+(Number(c[k])||0),0);
  const payable=cards.filter(c=>c.total>0||c.left>0);
  return {gross:sum("total"),net:sum("net"),paid:sum("paid"),left:sum("left"),ded:sum("ded"),loanLeft:sum("loanLeft"),bonuses:sum("bonus")+sum("extra"),hours:sum("hours"),missing:sum("open"),people:cards.length,complete:payable.filter(c=>c.left<=0).length,outstanding:payable.filter(c=>c.left>0).length,skipped:cards.filter(c=>c.skipped).length};
}
function PayrollCommand144({cards,monthly,status,onRefresh,otherPayments=0,unassigned=0,ambiguous=0}){
  const {t,presenterMode}=useT();
  if(presenterMode)return null;
  const d=payrollSummary144(cards), denom=d.complete+d.outstanding, pct=denom?Math.round(d.complete/denom*100):0;
  const metric=(l,v,c)=> <div key={l} style={{minWidth:0,background:t.bg4,padding:9,borderRadius:9}}><div style={{fontSize:11,color:t.dim,lineHeight:1.35}}>{l}</div><b style={{display:"block",fontSize:16,color:c||t.text,overflowWrap:"anywhere",marginTop:3,fontVariantNumeric:"tabular-nums"}}>{v}</b></div>;
  return <Card style={{padding:12,marginBottom:10,borderTop:"3px solid "+t.pu}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:6,flexWrap:"wrap"}}><b style={{fontSize:15,color:t.text}}>{monthly?"Hali ya mishahara / Payroll readiness":"Hali ya wiki / Weekly workforce"}</b><button onClick={onRefresh} style={{minHeight:44,padding:"4px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.bg4,color:t.text}}>Sasisha / Refresh</button></div>
    {status!=="ready"?<p role="status" style={{fontSize:12,color:status==="error"?t.rd:t.dim}}>{status==="error"?"Taarifa hazijakamilika. Jaribu tena kabla ya kulipa / Records incomplete. Retry before paying.":"Inapakia taarifa / Loading records"}</p>:<>
      {(unassigned>0||ambiguous>0||d.missing>0)&&<div style={{padding:8,borderRadius:8,border:"1px solid "+t.border,color:t.rd,fontSize:11,fontWeight:700,margin:"6px 0"}}>{unassigned>0&&<div>{unassigned} malipo bila mfanyakazi / Unassigned payments</div>}{ambiguous>0&&<div>{ambiguous} malipo yenye majina mengi / Ambiguous payment names</div>}{d.missing>0&&<div>{d.missing} hawakutoka / Missing clock-outs</div>}</div>}
      {ambiguous>0?<p style={{fontSize:12,color:t.rd}}>Kagua majina kabla ya kutegemea jumla / Review names before relying on totals.</p>:<><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6,marginTop:7}}>{monthly&&metric("Jumla kabla ya makato / Gross due",fmt(d.gross))}{monthly&&metric("Baada ya makato / Net due",fmt(d.net))}{metric("Imelipwa / Paid",fmt(d.paid),t.gr)}{monthly&&metric("Imebaki / Left to pay",fmt(d.left),d.left>0?t.rd:t.gr)}{metric("Bonasi / Bonuses",fmt(d.bonuses),t.gold)}{metric("Masaa / Hours",d.hours.toFixed(1))}</div>
      {monthly&&<><div style={{marginTop:10,fontSize:12,color:t.text,display:"flex",justifyContent:"space-between",gap:6,flexWrap:"wrap"}}><b>Waliomaliza / Fully paid</b><b>{d.complete}/{denom} {denom?"· "+pct+"%":""}</b></div>
      <div role="img" aria-label={d.complete+" of "+denom+" fully paid"} style={{height:8,background:t.bg4,borderRadius:8,overflow:"hidden",margin:"5px 0"}}><div style={{height:"100%",width:pct+"%",background:t.gr}}/></div>
      <div style={{fontSize:11,color:t.dim}}>{d.outstanding} bado / Outstanding · {d.skipped} bila mshahara / Skipped</div>
      <div style={{borderTop:"1px solid "+t.border,marginTop:10,paddingTop:8,display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6}}>{metric("Makato ya mikopo / Loan deductions",fmt(d.ded),t.pu)}{metric("Salio la mikopo / Loan balance",fmt(d.loanLeft),t.pu)}</div>
      <p style={{fontSize:11,color:t.dim,margin:"6px 0 0"}}>Mikopo si gharama. Jumla ni kwa wafanyakazi hai; salio ni la kipindi hiki. / Loans are not expenses. Active staff totals; loan balance at this period.</p>
      {otherPayments!==0&&<p style={{fontSize:11,color:t.dim,margin:"4px 0 0"}}>Walioondoka na mengine / Former staff &amp; other payments: <b>{fmt(otherPayments)}</b></p>}</>}
      </>}<p style={{fontSize:11,color:t.dim,margin:"6px 0 0"}}>{d.people} wafanyakazi hai / Active staff. {monthly?"Imebaki ni jumla ya baki za kila mtu, si tofauti ya jumla. Makadirio hutumia mishahara ya sasa. / Left is the sum of individual amounts remaining, not the difference of totals. Estimates use current salaries.":"Malipo ya wiki, si mshahara unaodaiwa. / Weekly payments, not salary due."}</p>
    </>}
  </Card>;
}
function PayReportTab({onNav}){
  const {t,presenterMode}=useT();
  const {staff,allCosts,recordCost,updateCost}=useAdmin();
  const [view,setView]=useState("month");          // "month" | "week"
  const [mon,setMon]=useState(0);                  // 0 = this month, -1 = last month …
  const [wk,setWk]=useState(0);                    // 0 = this pay week (Sat–Fri), -1 = last week …
  const [rows,setRows]=useState(null);             // attendance_log rows (null = loading)
  const [pts,setPts]=useState([]);                 // staff_points rows
  const [pct,setPct]=useState(10);
  const [err,setErr]=useState("");
  const [copied,setCopied]=useState("");
  const [payFor,setPayFor]=useState(null);         // staff id whose "record payment" box is open
  const [payAmt,setPayAmt]=useState("");
  const [bonFor,setBonFor]=useState(null);         // staff id whose "add bonus" box is open
  const [bonAmt,setBonAmt]=useState("");
  const [bonWhy,setBonWhy]=useState("");
  const [bonPct,setBonPct]=useState(0);               // % of salary chosen for the bonus (0 = typed amount)
  const [busy,setBusy]=useState(false);
  const [okMsg,setOkMsg]=useState("");
  const [doc,setDoc]=useState(null);               // printable document: {kind:"one",id} | {kind:"team"}
  const [loans,setLoans]=useState([]);             // staff_loans (soft loans, repaid from salary)
  const [loanPays,setLoanPays]=useState([]);       // staff_loan_payments
  const [loanErr,setLoanErr]=useState("");
  const [loanReady,setLoanReady]=useState(false);
  const [loanMissing,setLoanMissing]=useState(false);
  const [skipMissing,setSkipMissing]=useState(false);
  const [retry,setRetry]=useState(0);
  const [periodData,setPeriodData]=useState(null);
  const [periodCosts,setPeriodCosts]=useState(null);
  const [nl,setNl]=useState(null);                 // new-loan form {staff,amount,monthly,reason,date} or null
  const [repFor,setRepFor]=useState(null), [repAmt,setRepAmt]=useState("");
  const [edFor,setEdFor]=useState(null), [edAmt,setEdAmt]=useState("");
  const [histOpen,setHistOpen]=useState({});
  const [skips,setSkips]=useState([]);             // staff_pay_skips: {staff_id, period} = no salary due that month
  const [skipFailed,setSkipFailed]=useState(false);
  const [skipOk,setSkipOk]=useState(false);        // false until the staff_pay_skips table exists
  const [assignFor,setAssignFor]=useState(null);   // expense id whose "who is this?" box is open
  const monthly=view==="month";
  const money=n=>PRES?MASK:hrRm(n);
  const lbl={fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,fontWeight:700};
  async function sb(){ const {supabase}=await Promise.resolve(SUPA); return supabase; }
  const ymOf=off=>{ const [y,m]=dateStrET().slice(0,7).split("-").map(Number); const d=new Date(Date.UTC(y,m-1+off,1)); return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0"); };
  const ym=ymOf(mon);
  const monthName=new Date(ym+"-15T12:00:00Z").toLocaleDateString("en-US",{timeZone:"UTC",month:"long",year:"numeric"});
  const todayD=dateStrET();
  const wStart=hrAdd(hrWeekStart(todayD),wk*7), wEnd=hrAdd(wStart,7);       // week = [wStart, wEnd)
  const pStart=monthly?ym+"-01":wStart, pEnd=monthly?ymOf(mon+1)+"-01":wEnd;
  const label=monthly?monthName:hrShort(wStart)+" – "+hrShort(hrAdd(wEnd,-1))+" "+hrAdd(wEnd,-1).slice(0,4);
  const tag=monthly?ym:wStart.slice(0,7);                                  // month a payment is filed under
  const inRange=c=>{ const d=String(c.cost_date||"").slice(0,10); return d>=pStart&&d<pEnd; };
  async function loadLoans(){
    setLoanReady(false);setLoanErr("");setLoanMissing(false);
    try{
      const supabase=await sb();
      const [a,b]=await Promise.all([hrPaged144(()=>supabase.from("staff_loans").select("*"),["given_on","id"]),hrPaged144(()=>supabase.from("staff_loan_payments").select("*"),["paid_on","id"])]);
      setLoans(a);setLoanPays(b);setLoanReady(true);
    }catch(e){setLoanErr(String(e.message||e));setLoanMissing(!!e?.missing);setLoans([]);setLoanPays([]);}
  }
  async function loadSkips(){
    setSkipOk(false);setSkipFailed(false);setSkipMissing(false);
    try{ const supabase=await sb(); const r=await hrPaged144(()=>supabase.from("staff_pay_skips").select("*"),["period","staff_id"]);setSkips(r);setSkipOk(true); }
    catch(e){setSkips([]);if(e?.missing)setSkipMissing(true);else setSkipFailed(true);}
  }
  useEffect(()=>{if(!presenterMode){loadLoans();loadSkips();}},[retry,presenterMode]);
  const periodKey=pStart+"|"+pEnd+"|"+view+"|"+retry;
  useEffect(()=>{
    if(presenterMode)return;
    let alive=true;setPeriodCosts(null);
    hrPeriodCosts144(SUPA.supabase,pStart,hrAdd(pEnd,-1),monthly?ym:null).then(costs=>{if(alive)setPeriodCosts({key:periodKey,revision:allCosts,costs});}).catch(()=>{if(alive)setPeriodCosts({key:periodKey,revision:allCosts,error:true});});
    return()=>{alive=false;};
  },[periodKey,allCosts,presenterMode]);
  useEffect(()=>{
    if(presenterMode)return;
    let alive=true;setErr("");setRows(null);setPeriodData(null);
    (async()=>{try{
      const supabase=await sb();
      const start=etToIso(pStart,"00:00"),end=new Date(new Date(etToIso(pEnd,"00:00")).getTime()-1).toISOString();
      const [a,p,c,b]=await Promise.all([
        hrPaged144(()=>supabase.from("attendance_log").select("*").gte("at",start).lte("at",end),["at","id"]),
        hrPaged144(()=>supabase.from("staff_points").select("*").gte("created_at",start).lte("created_at",end),["created_at","id"]),
        supabase.from("points_settings").select("*").eq("id","main").limit(1),
        monthly?hrPaged144(()=>supabase.from("staff_points").select("*").eq("period",ym),["id"]):Promise.resolve([]),
      ]);
      if(c.error)throw c.error;
      if(!alive)return;
      const setting=c.data?.[0];setPct(setting?.bonus_pct!=null?Number(setting.bonus_pct)||10:10);
      setPts([...p.filter(x=>x.kind!=="bonus_paid"),...b.filter(x=>x.kind==="bonus_paid")]);setRows(a);setPeriodData({key:periodKey});
    }catch(e){if(alive){setErr(String(e.message||e));setRows([]);setPeriodData({key:periodKey,error:true});}}})();
    return()=>{alive=false;};
  },[periodKey,presenterMode]);
  const paySourcesReady=periodData?.key===periodKey&&!periodData.error&&periodCosts?.key===periodKey&&periodCosts.revision===allCosts&&!periodCosts.error&&(!monthly||((loanReady||loanMissing)&&(skipOk||skipMissing)));
  const paySourcesError=(periodData?.key===periodKey&&periodData.error)||(periodCosts?.key===periodKey&&periodCosts.error)||(monthly&&((!!loanErr&&!loanMissing)||skipFailed));
  const people=(staff||[]).filter(s=>s.active!==false);
  const shifts=useMemo(()=>attShifts((rows||[]).filter(r=>r.status!=="rejected"),Date.now()),[rows]);    
  // ── who does an expense belong to? Full name anywhere in the text wins; otherwise a first name that only one person has.
  const norm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim();
  const wordsOf=x=>norm(x).split(/[^a-z0-9\u00c0-\u024f]+/).filter(Boolean);
  const firstOf=p=>wordsOf(p.name)[0]||"";
  const uniqueFirst=p=>{ const f=firstOf(p); return f.length>=3&&people.filter(q=>firstOf(q)===f).length===1; };
  const ownersOf=desc=>{
    const d=norm(desc);
    const full=people.filter(p=>norm(p.name)&&d.includes(norm(p.name)));
    if(full.length) return full.map(p=>String(p.id));
    const dw=wordsOf(desc);
    const score=p=>wordsOf(p.name).filter(w=>w.length>=3&&dw.includes(w)).length;
    const ranked=people.map(p=>({p,n:score(p)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n);
    if(ranked.length&&ranked[0].n>=2&&(ranked.length===1||ranked[1].n<ranked[0].n)) return [String(ranked[0].p.id)];   // best name fit wins ("Elizabeth Joseph" beats "Joseph")
    const one=people.filter(p=>uniqueFirst(p)&&dw.includes(firstOf(p)));
    return one.length===1?[String(one[0].id)]:[];
  };
  const isSalaryCost=c=>c.category==="staff"||/mshahara|salary|wage/i.test(String(c.description||""));
  const isBonusCost=c=>/bonasi|bonus/i.test(String(c.description||""));
  const costPeriod=c=>{ const m=String(c.description||"").match(/\[(\d{4}-\d{2})\]/); return m?m[1]:String(c.cost_date||"").slice(0,7); };
  const uniqCosts=(()=>{ const seen=new Set(); return (periodCosts?.costs||[]).filter(c=>{ const k=c.id!=null?"i"+c.id:"n"+c.cost_date+c.amount+c.description; if(seen.has(k)) return false; seen.add(k); return true; }); })();
  const inPeriod=c=>monthly?costPeriod(c)===ym:inRange(c);
  const salaryPays=uniqCosts.filter(c=>isSalaryCost(c)&&!isBonusCost(c)&&inPeriod(c));
  const bonusCosts=uniqCosts.filter(c=>isSalaryCost(c)&&isBonusCost(c)&&inPeriod(c));
  const cleanWhy=c=>String(c.description||"").replace(/^.*?—\s*/,"").replace(/\s*\[\d{4}-\d{2}\]\s*$/,"").replace(/^Bonasi[^:]*:\s*/i,"").trim()||String(c.description||"");
  const line=c=>({k:String(c.id!=null?c.id:c.description+c.amount),why:cleanWhy(c),date:String(c.cost_date||"").slice(0,10),amount:Number(c.amount)||0});
  const pastEnd=hrAdd(wEnd,-1)<todayD?hrAdd(wEnd,-1):undefined;              // a payment typed into a past week is filed on that week's last day
  async function recordPay(c){
    const amt=Math.round(Number(payAmt));
    if(!(amt>0)||busy) return;
    setBusy(true);
    try{ await recordCost("staff",c.s.name+" — Mshahara "+(monthly?monthName:"wiki "+label)+" ["+tag+"]",amt,monthly?undefined:pastEnd,"daily"); setRetry(v=>v+1); setOkMsg("Malipo yametumwa; hakiki rekodi / Payment submitted; verify record"); setPayFor(null); setPayAmt(""); setTimeout(()=>setOkMsg(""),4000); }catch(e){ setOkMsg("✗ Imeshindwa. Jaribu tena. / Failed. Try again."); }
    setBusy(false);
  }
  async function recordBonus(c,more){
    const amt=Math.round(Number(bonAmt)), why=bonWhy.trim();
    if(!(amt>0)||!why||busy) return;
    setBusy(true);
    try{ await recordCost("staff",c.s.name+" — Bonasi: "+why+(bonPct?" ("+bonPct+"%)":"")+" ["+tag+"]",amt,monthly?undefined:pastEnd,"daily"); setRetry(v=>v+1); setOkMsg("Bonasi imetumwa; hakiki rekodi / Bonus submitted; verify record"); if(more){ setBonAmt(""); setBonWhy(""); setBonPct(0); } else { setBonFor(null); setBonAmt(""); setBonWhy(""); setBonPct(0); } setTimeout(()=>setOkMsg(""),4000); }catch(e){ setOkMsg("✗ Imeshindwa. Jaribu tena. / Failed. Try again."); }
    setBusy(false);
  }
  const dOf=x=>String(x||"").slice(0,10);
  const perLbl=pp=>{ try{ return new Date(pp+"-15T12:00:00Z").toLocaleDateString("en-GB",{timeZone:"UTC",month:"short",year:"2-digit"}); }catch{ return pp; } };
  const loanBal=l=>(Number(l.amount)||0)-loanPays.filter(x=>x.loan_id===l.id).reduce((a,x)=>a+(Number(x.amount)||0),0);
  async function loanDo(fn,okTx){
    if(busy) return; setBusy(true);
    try{ const supabase=await sb(); const r=await fn(supabase); if(r&&r.error) throw r.error; setOkMsg("✓ "+okTx); setTimeout(()=>setOkMsg(""),4000); await loadLoans(); return true; }
    catch(e){ setOkMsg("✗ Imeshindwa: "+String((e&&e.message)||e)+" / Failed"); }
    finally{ setBusy(false); }
  }
  async function addLoan(){
    const amt=Math.round(Number(nl.amount)), mo=Math.round(Number(nl.monthly)||0), st=people.find(x=>String(x.id)===nl.staff);
    if(!st||!(amt>0)||mo<0||mo>amt) return;
    if(await loanDo(sp=>sp.from("staff_loans").insert({staff_id:String(st.id),staff_name:st.name,amount:amt,monthly_deduct:mo,reason:nl.reason.trim()||null,given_on:nl.date||todayD}),"Mkopo wa "+firstName(st.name)+" umehifadhiwa / Loan saved")) setNl(null);
  }
  async function skipSalary(c,on){
    if(busy) return; setBusy(true);
    try{ const supabase=await sb(); const r=on?await supabase.from("staff_pay_skips").insert({staff_id:String(c.s.id),period:ym}):await supabase.from("staff_pay_skips").delete().eq("staff_id",String(c.s.id)).eq("period",ym); if(r.error) throw r.error; setOkMsg("✓ "+(on?"Hakuna mshahara mwezi huu / No salary this month":"Mshahara umerudishwa / Salary restored")); setTimeout(()=>setOkMsg(""),4000); await loadSkips(); }
    catch(e){ setOkMsg("✗ Imeshindwa: "+String((e&&e.message)||e)+" / Failed"); } finally{ setBusy(false); }
  }
  async function assignPay(c,person){
    if(busy||!person) return; setBusy(true);
    try{
      const d=String(c.description||"").replace(/\s+/g," ").trim();
      const nd=norm(d).includes(norm(person.name))?d:clean(person.name)+" — "+d.replace(/\s*\[\d{4}-\d{2}\]\s*$/,"")+" ["+costPeriod(c)+"]";
      await updateCost(c.id,{description:nd});
      setRetry(v=>v+1); setOkMsg("Ombi limetumwa; hakiki rekodi / Assignment submitted; verify record"); setTimeout(()=>setOkMsg(""),4000); setAssignFor(null);
    }catch(e){ setOkMsg("✗ Imeshindwa: "+String((e&&e.message)||e)+" / Failed"); } finally{ setBusy(false); }
  }
  async function recordDeduct(c,l,amt){
    const a=Math.round(Number(amt)); if(!(a>0)||a>l.balAfter||!loanReady) return;
    await loanDo(sp=>sp.from("staff_loan_payments").insert({loan_id:l.id,staff_id:String(c.s.id),amount:a,period:ym,paid_on:todayD,note:"kato la mshahara / salary deduction"}),"Kato la "+firstName(c.s.name)+" limerekodiwa / Deduction recorded");
  }
  async function repayLoan(l){
    const a=Math.round(Number(repAmt)); if(!(a>0)||a>loanBal(l)) return;
    if(await loanDo(sp=>sp.from("staff_loan_payments").insert({loan_id:l.id,staff_id:String(l.staff_id),amount:a,period:todayD.slice(0,7),paid_on:todayD,note:"malipo ya mkopo / repayment"}),"Malipo yamehifadhiwa / Repayment saved")){ setRepFor(null); setRepAmt(""); }
  }
  async function setMonthly(l){
    const a=Math.round(Number(edAmt)); if(!(a>=0)||a>(Number(l.amount)||0)) return;
    if(await loanDo(sp=>sp.from("staff_loans").update({monthly_deduct:a}).eq("id",l.id),"Kato la kila mwezi limebadilishwa / Monthly deduction changed")){ setEdFor(null); setEdAmt(""); }
  }
  const cards=people.map(s=>{
    const sid=String(s.id);
    const mine=shifts.filter(x=>String(x.staff_id)===sid&&x.inAt);
    const days=new Set(mine.map(x=>attDay(x.inAt))).size;
    const hours=mine.reduce((a,x)=>a+(x.hours||0),0);
    const open=mine.filter(x=>x.flag==="hakutoka").length;
    const wmap={}; mine.forEach(x=>{ if(!x.hours) return; const d=attDay(x.inAt), ws=hrWeekStart(d); const w=wmap[ws]||(wmap[ws]={ws,hours:0,ds:new Set()}); w.hours+=x.hours; w.ds.add(d); });
    const byWeek=Object.values(wmap).sort((a,b)=>a.ws.localeCompare(b.ws)).map(w=>({ws:w.ws,hours:w.hours,days:w.ds.size}));
    const sp=pts.filter(x=>String(x.staff_id)===sid);
    const points=sp.reduce((a,x)=>a+(x.kind==="bonus_paid"?0:(x.points||0)),0);
    const bonusPaid=monthly?sp.filter(x=>x.kind==="bonus_paid").reduce((a,x)=>a+(x.amount_tzs||0),0):0;
    const skipped=monthly&&skips.some(x=>String(x.staff_id)===sid&&String(x.period)===ym);
    const salary=monthly&&!skipped?(Number(s.monthly_salary)||0):0;
    const pays=salaryPays.filter(c=>ownersOf(c.description).includes(sid)).map(line);
    const bons=bonusCosts.filter(c=>ownersOf(c.description).includes(sid)).map(line);
    const paidSal=pays.reduce((a,x)=>a+x.amount,0), extra=bons.reduce((a,x)=>a+x.amount,0);
    const myLoans=monthly?loans.filter(l=>String(l.staff_id)===sid&&dOf(l.given_on)<pEnd).map(l=>{
      const ps=loanPays.filter(x=>x.loan_id===l.id), amount=Number(l.amount)||0, mo=Number(l.monthly_deduct)||0;
      const before=ps.filter(x=>String(x.period)<ym).reduce((a,x)=>a+(Number(x.amount)||0),0), dedThis=ps.filter(x=>String(x.period)===ym).reduce((a,x)=>a+(Number(x.amount)||0),0);
      const balBefore=amount-before;
      return {id:l.id,amount,reason:l.reason||"",date:dOf(l.given_on),monthly:mo,pays:ps.filter(x=>String(x.period)<=ym).map(x=>({k:x.id,period:String(x.period),date:dOf(x.paid_on),amount:Number(x.amount)||0})),dedThis,balBefore,balAfter:balBefore-dedThis,planned:(dedThis===0&&balBefore>0&&mo>0)?Math.min(mo,balBefore):0};
    }).filter(l=>l.balBefore>0||l.dedThis>0):[];
    const ded=myLoans.reduce((a,l)=>a+l.dedThis,0), loanLeft=myLoans.reduce((a,l)=>a+l.balAfter,0);
    return {s,skipped,days,hours,open,byWeek,points,bonusPaid,salary,pays,bons,paidSal,extra,loans:myLoans,ded,loanLeft,prize:Math.round((Number(s.monthly_salary)||0)*pct/100)};
  }).sort((a,b)=>a.s.name.localeCompare(b.s.name));
  const top=cards.reduce((m,c)=>Math.max(m,c.points),0);
  cards.forEach(c=>{ c.win=monthly&&top>0&&c.points===top&&!c.skipped; c.bonus=c.win?c.prize:0; c.total=c.salary+c.bonus+c.extra; c.net=c.total-c.ded; c.paid=c.paidSal+c.extra+c.bonusPaid; c.left=monthly?Math.max(0,c.net-c.paid):0; });
  const sum=k=>cards.reduce((a,c)=>a+c[k],0);
  // ── People who left (switched off in Waajiriwa) and any other staff expense of the month that matches nobody ──
  const formerStaff=(staff||[]).filter(s=>s.active===false);
  const hasName=(d,name)=>{ const n=norm(name); if(!n) return false; const esc=n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); return new RegExp("(^|[^a-z0-9])"+esc+"([^a-z0-9]|$)").test(d); };
  const fFirst=p=>wordsOf(p.name)[0]||"";
  const fUnique=p=>{ const f=fFirst(p); return f.length>=3&&formerStaff.filter(q=>fFirst(q)===f).length===1; };
  const formerOwners=desc=>{
    const d=norm(desc);
    const full=formerStaff.filter(p=>hasName(d,p.name));
    if(full.length) return full.map(p=>String(p.id));
    const dw=wordsOf(desc);
    const one=formerStaff.filter(p=>fUnique(p)&&dw.includes(fFirst(p)));
    return one.length===1?[String(one[0].id)]:[];
  };
  const monthPay=uniqCosts.filter(c=>isSalaryCost(c)&&costPeriod(c)===ym);
  const leftPay=monthPay.filter(c=>ownersOf(c.description).length===0);       // nobody active owns it
  const formerCards=formerStaff.map(s=>{
    const sid=String(s.id);
    const pays=leftPay.filter(c=>formerOwners(c.description).includes(sid));
    const mine=shifts.filter(x=>String(x.staff_id)===sid&&x.inAt);
    const days=new Set(mine.map(x=>attDay(x.inAt))).size;
    const hours=mine.reduce((a,x)=>a+(x.hours||0),0);
    const points=pts.filter(x=>String(x.staff_id)===sid&&x.kind!=="bonus_paid").reduce((a,x)=>a+(x.points||0),0);
    const paid=pays.reduce((a,c)=>a+(Number(c.amount)||0),0);
    return {s,pays,days,hours,points,paid};
  }).filter(f=>f.paid>0||f.days>0||f.points>0).sort((a,b)=>b.paid-a.paid);
  const outsiders=uniqCosts.filter(c=>c.category==="walinzi"&&costPeriod(c)===ym);
  const outsidersTotal=outsiders.reduce((a,c)=>a+(Number(c.amount)||0),0);
  const otherPay=leftPay.filter(c=>formerOwners(c.description).length===0);   // matches nobody at all
  const formerPaid=formerCards.reduce((a,f)=>a+f.paid,0)+otherPay.reduce((a,c)=>a+(Number(c.amount)||0),0);
  // ── text for WhatsApp / copy ──
  const issued=new Date().toLocaleDateString("en-GB",{timeZone:BIZ_TZ,day:"numeric",month:"short",year:"numeric"});
  // WhatsApp / copy texts: short, friendly, easy to scan on a phone (Swahili first). The printed statement keeps the formal layout.
  const clean=x=>String(x||"").replace(/\s+/g," ").trim();
  const firstName=x=>{ const w=clean(x).split(" ")[0]||""; return w.charAt(0).toUpperCase()+w.slice(1).toLowerCase(); };
  const stmtText=c=>{
    const L=["Habari "+firstName(c.s.name)+" 👋",monthly?"Hesabu yako ya *"+monthName+"* ✨":"Muhtasari wako wa wiki *"+label+"* ✨",""];
    L.push("⏱ Siku *"+c.days+"* · Masaa *"+c.hours.toFixed(1)+"*");
    if(monthly&&c.salary>0) L.push("💰 Mshahara: "+hrRm(c.salary));
    if(c.bonus) L.push("🏆 Bonasi ya pointi: +"+hrRm(c.bonus));
    c.bons.forEach(b=>L.push("🎁 Bonasi ("+b.why+"): +"+hrRm(b.amount)));
    if(monthly&&c.ded>0) L.push("💳 Kato la mkopo: −"+hrRm(c.ded),"💵 Utapokea: *"+hrRm(c.net)+"* TZS");
    L.push("━━━━━━━━━━");
    if(monthly){
      L.push("✅ Umelipwa: *"+hrRm(c.paid)+"* TZS");
      if(c.left>0) L.push("⏳ Imebaki: *"+hrRm(c.left)+"* TZS");
      else if(c.total>0) L.push("🎉 Umelipwa yote. Asante sana!");
    } else {
      L.push("✅ Umelipwa wiki hii: *"+hrRm(c.paid)+"* TZS");
    }
    if(monthly&&c.loans.length){
      L.push("","💳 *Mkopo wako*");
      c.loans.forEach(l=>{
        L.push("• Ulikopa *"+hrRm(l.amount)+"*"+(l.reason?" ("+l.reason+")":"")+" — "+l.date);
        if(l.pays.length) L.push("• Umerudisha: "+l.pays.map(x=>perLbl(x.period)+" "+hrRm(x.amount)).join(", "));
        L.push("• Salio: *"+hrRm(l.balAfter)+"* TZS"+(l.balAfter>0&&l.monthly>0?" (kato "+hrRm(l.monthly)+" kila mwezi)":" 🎉"));
        if(l.planned>0) L.push("• Kato la mwezi huu: *"+hrRm(l.planned)+"* → salio litakuwa *"+hrRm(l.balAfter-l.planned)+"*");
      });
    }
    if(c.open) L.push("","⚠️ Mara "+c.open+" hukubonyeza TOKA, masaa yanaweza kuwa pungufu. Tuambie tuyarekebishe.");
    L.push("","Asante kwa kazi yako nzuri 🙏","Ukiona kosa lolote, tujibu hapa. — Jiko La Bibi JJJ");
    return L.join("\n");
  };
  const teamText=()=>{
    const L=["📊 *Ripoti ya Wafanyakazi — "+(monthly?monthName:label)+"*","Jiko La Bibi JJJ",""];
    cards.forEach(c=>{
      const st=monthly?(c.total<=0?"":(c.left>0?" · baki "+hrRm(c.left):" · amelipwa")):(c.paid>0?" · "+hrRm(c.paid):"");
      L.push((monthly&&c.left>0?"⏳ ":"✅ ")+"*"+clean(c.s.name)+"* — masaa "+c.hours.toFixed(0)+" (siku "+c.days+")"+(c.extra+c.bonus>0?" 🎁":"")+(c.ded>0?" 💳−"+hrRm(c.ded):"")+st);
    });
    L.push("━━━━━━━━━━");
    if(monthly){ L.push("💰 Jumla: *"+hrRm(sum("total"))+"*","✅ Imelipwa: *"+hrRm(sum("paid"))+"*","⏳ Imebaki: *"+hrRm(sum("left"))+"*"); }
    else L.push("✅ Imelipwa wiki hii: *"+hrRm(sum("paid"))+"* TZS","⏱ Masaa yote: *"+sum("hours").toFixed(0)+"*");
    if(monthly&&sum("ded")>0) L.push("💳 Makato ya mikopo: *"+hrRm(sum("ded"))+"* · Salio la mikopo: *"+hrRm(sum("loanLeft"))+"*");
    if(monthly&&(formerCards.length||otherPay.length)) L.push("","👋 Walioondoka na malipo mengine: "+hrRm(formerPaid)+" TZS","📌 Gharama yote ya wafanyakazi: *"+hrRm(sum("paid")+formerPaid)+"* TZS");
    return L.join("\n");
  };
  async function copy(key,text){ try{ await navigator.clipboard.writeText(text); setCopied(key); setTimeout(()=>setCopied(""),2500); }catch(e){ window.prompt("Nakili / Copy:",text); } }
  const waHref=c=>"https://wa.me/"+waPhone(c.s.phone)+"?text="+encodeURIComponent(stmtText(c));
  const pill=on=>({fontFamily:"sans-serif",fontSize:12,fontWeight:700,padding:"0 14px",minHeight:44,borderRadius:99,cursor:"pointer",border:"1px solid "+(on?t.gold:t.border),background:on?t.gold+"22":"transparent",color:on?t.gold:t.dim});
  const ghost={fontFamily:"sans-serif",fontSize:12,fontWeight:700,padding:"0 14px",minHeight:44,borderRadius:99,cursor:"pointer",background:"transparent",border:"1px solid "+t.gold,color:t.gold,display:"inline-flex",alignItems:"center",textDecoration:"none"};
  const solid=(bg,fg)=>({fontFamily:"sans-serif",fontSize:12.5,fontWeight:800,padding:"0 16px",minHeight:44,borderRadius:99,cursor:"pointer",border:"none",background:bg,color:fg,display:"inline-flex",alignItems:"center",textDecoration:"none"});
  const inp={flex:"1 1 110px",minWidth:0,boxSizing:"border-box",padding:"10px 12px",minHeight:44,borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:14,color:t.inputText||t.text};
  const stat=(k,v,c)=><div style={{background:t.bg4,borderRadius:8,padding:"6px 2px",minWidth:0}}><div style={lbl}>{k}</div><div style={{fontWeight:800,color:c||t.text,fontFamily:"sans-serif",fontSize:13.5,overflowWrap:"anywhere"}}>{v}</div></div>;
  const oneDoc=doc&&doc.kind==="one"?cards.find(c=>String(c.s.id)===doc.id):null;
  if(presenterMode)return <Card style={{padding:12}}><b style={{color:t.text}}>Mchana / Presenter</b><p style={{color:t.dim,fontSize:12}}>Malipo na mikopo binafsi yamefichwa / Private payroll and loans hidden.</p></Card>;
  return (
    <div style={{padding:"0 0 24px"}}>
      <ShieldBanner sw="HR — Wafanyakazi na Malipo" en="Staff, hours, pay & bonuses"/>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"0 0 10px"}}>
        <button type="button" aria-pressed={monthly} onClick={()=>setView("month")} style={pill(monthly)}>📅 Mwezi / Month</button>
        <button type="button" aria-pressed={!monthly} onClick={()=>setView("week")} style={pill(!monthly)}>🗓 Wiki / Week</button>
      </div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,margin:"0 0 10px"}}>
        <button type="button" aria-label="Kipindi kilichopita / Previous period" onClick={()=>monthly?setMon(mon-1):setWk(wk-1)} style={{...pill(false),width:44,padding:0,fontSize:18}}>‹</button>
        <div style={{textAlign:"center",fontFamily:"sans-serif",minWidth:0}}>
          <div style={{fontSize:15,fontWeight:800,color:t.text,overflowWrap:"anywhere"}}>{label}</div>
          <div style={{fontSize:10.5,color:t.dim2}}>{monthly?"Mshahara hulipwa wiki ya kwanza ya mwezi unaofuata. / Salary is usually paid in the first week of next month.":"Wiki = Jumamosi → Ijumaa. / Week = Saturday → Friday."}</div>
        </div>
        <button type="button" aria-label="Kipindi kinachofuata / Next period" disabled={monthly?mon>=0:wk>=0} onClick={()=>monthly?setMon(mon+1):setWk(wk+1)} style={{...pill(false),width:44,padding:0,fontSize:18,opacity:(monthly?mon>=0:wk>=0)?.35:1}}>›</button>
      </div>
      <PayrollCommand144 cards={cards} monthly={monthly} status={paySourcesError?"error":paySourcesReady?"ready":"loading"} onRefresh={()=>setRetry(v=>v+1)} otherPayments={formerPaid} unassigned={monthly?otherPay.length:0} ambiguous={[...salaryPays,...bonusCosts].filter(c=>ownersOf(c.description).length>1).length}/>
      {paySourcesError&&<p style={{fontSize:11,color:t.rd,overflowWrap:"anywhere"}}>{err||loanErr||(skipFailed?"Jedwali la staff_pay_skips halipatikani / Salary skip records unavailable":"Gharama hazijapakuliwa / Expense records unavailable")}</p>}
      <PayrollCashPanel138 start={pStart} end={hrAdd(pEnd,-1)} revision={retry}/>
      {paySourcesReady&&cards.length===0&&<p style={{fontSize:12,color:t.dim2}}>Hakuna wafanyakazi / No staff yet.</p>}
      {paySourcesReady&&cards.length>0&&<>
        <HRCharts cards={cards} monthly={monthly} money={money}/>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"0 0 12px"}}>
          <button type="button" onClick={()=>setDoc({kind:"team"})} style={solid(t.gold,t.onGold)}>🖨 Ripoti ya timu / Team report</button>
          <button type="button" onClick={()=>copy("team",teamText())} style={ghost}>{copied==="team"?"✓ Imenakiliwa / Copied":"📋 Nakili / Copy"}</button>
          <a href={"https://wa.me/?text="+encodeURIComponent(teamText())} target="_blank" rel="noreferrer" style={solid("#0F7A3F","#fff")}>💬 WhatsApp</a>
        </div>
        {cards.map(c=>{ const sid=String(c.s.id); const chip=monthly?(c.skipped&&c.paid===0?{tx:"Hakuna mshahara / No pay",c:t.dim2}:c.total>0?(c.left>0?{tx:"Imebaki "+money(c.left),c:t.rd}:{tx:"✓ Imelipwa / Paid",c:t.gr}):{tx:"—",c:t.dim2}):(c.paid>0?{tx:"Imelipwa "+money(c.paid),c:t.gr}:{tx:"—",c:t.dim2});
          return (<Card fold={"hr-"+sid} foldDef={false} key={sid} style={{padding:"12px 14px",marginBottom:10,borderLeft:"3px solid "+(c.win?t.gold:t.border)}}>
            <div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,flexWrap:"wrap"}}>
                <div style={{fontFamily:"sans-serif",fontSize:14.5,fontWeight:800,color:t.text,overflowWrap:"anywhere"}}>{c.win?"🏆 ":""}{c.s.name}</div>
                <span style={{fontFamily:"sans-serif",fontSize:11.5,fontWeight:800,color:chip.c,whiteSpace:"nowrap"}}>{chip.tx}</span>
              </div>
              <div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"1px 0 6px"}}>{c.s.role||""}</div>
              <div style={{display:"grid",gridTemplateColumns:monthly?"1fr 1fr 1fr 1fr":"1fr 1fr 1fr",gap:6,textAlign:"center"}}>
                {stat("SIKU / DAYS",c.days)}{stat("MASAA / HRS",c.hours.toFixed(1))}
                {monthly&&stat("MSHAHARA",money(c.salary))}
                {stat("BONASI",money(c.extra+c.bonus),(c.extra+c.bonus)>0?t.gold:t.dim2)}
              </div>
            </div>
            {c.open>0&&<div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.gold,margin:"8px 0 0"}}>⚠ Mara {c.open} hakubonyeza TOKA — saa zinaweza kuwa pungufu. / {c.open} shift(s) without clock-out — hours may be low.</div>}
            {monthly&&c.byWeek.length>0&&<div style={{marginTop:10}}>
              <div style={lbl}>MASAA KWA WIKI / HOURS PER WEEK</div>
              {c.byWeek.map(w=><div key={w.ws} style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:12,color:t.text,borderTop:"1px solid "+t.border,padding:"5px 0"}}><span>{hrShort(w.ws)} – {hrShort(hrAdd(w.ws,6))}</span><b>{w.hours.toFixed(1)} h · {w.days} siku</b></div>)}
            </div>}
            <div style={{fontFamily:"sans-serif",fontSize:12.5,color:t.text,lineHeight:1.8,marginTop:10}}>
              {monthly&&<>Mshahara / Salary: <b>{money(c.salary)}</b></>}
              {monthly&&c.win&&<><br/>🏆 Bonasi ya pointi / Points bonus ({pct}%): <b style={{color:t.gold}}>+{money(c.bonus)}</b></>}
              {c.bons.map(b=><span key={b.k}><br/>🎁 Bonasi / Bonus — {b.why} <span style={{color:t.dim2}}>({b.date})</span>: <b style={{color:t.gold}}>+{money(b.amount)}</b></span>)}
              {monthly&&<><br/>Jumla / Total: <b>{money(c.total)} TZS</b></>}
              {monthly&&c.ded>0&&<><br/>💳 Kato la mkopo / Loan deduction: <b style={{color:t.rd}}>−{money(c.ded)}</b><br/>Utapokea / Net pay: <b style={{color:t.gold}}>{money(c.net)} TZS</b></>}
              <br/>Imelipwa / Paid: <b style={{color:t.gr}}>{money(c.paid)}</b>
              {c.pays.map(p=><span key={p.k} style={{display:"block",fontSize:11,color:t.dim2,lineHeight:1.5}}>↳ {p.date} · {p.why} · {money(p.amount)}</span>)}
              {monthly&&<><br/>Imebaki / Left: <b style={{color:c.left>0?t.rd:t.gr}}>{c.left>0?money(c.left)+" TZS":(c.total>0?"✓ Amelipwa yote / Fully paid":"—")}</b></>}
            </div>
            {monthly&&c.loans.length>0&&<div style={{marginTop:10,padding:"10px 12px",borderRadius:10,border:"1px dashed "+t.gold}}>
              <div style={lbl}>💳 MKOPO / LOAN</div>
              {c.loans.map(l=>(<div key={l.id} style={{fontFamily:"sans-serif",fontSize:12.5,color:t.text,lineHeight:1.7,marginTop:6}}>
                Alikopa / Borrowed <b>{money(l.amount)}</b> · {l.date}{l.reason?" · "+l.reason:""}
                <br/>Salio / Balance: <b style={{color:l.balAfter>0?t.rd:t.gr}}>{l.balAfter>0?money(l.balAfter):"0 ✓"}</b>{l.monthly>0&&<span style={{color:t.dim2}}> · kato {money(l.monthly)}/mwezi</span>}
                {l.dedThis>0&&<><br/>✓ Kato la {monthName} / Deducted: <b>−{money(l.dedThis)}</b></>}
                {l.planned>0&&<div style={{marginTop:6}}><button type="button" disabled={busy} onClick={()=>recordDeduct(c,l,l.planned)} style={{...ghost,opacity:busy?.6:1}}>✓ Rekodi kato la {monthName} −{money(l.planned)}</button></div>}
              </div>))}
            </div>}
            {monthly&&skipOk&&(c.skipped||(Number(c.s.monthly_salary)||0)>0)&&<div style={{marginTop:10}}>
              {c.skipped?<div style={{fontFamily:"sans-serif",fontSize:12,color:t.dim,lineHeight:1.6}}>🚫 Hakuna mshahara kwa {monthName}. / No salary due for {monthName}. <button type="button" disabled={busy} onClick={()=>skipSalary(c,false)} style={{...ghost,marginLeft:6,borderColor:t.border,color:t.dim}}>↩ Rudisha / Restore</button></div>
              :c.paid===0&&c.days===0&&<button type="button" disabled={busy} onClick={()=>skipSalary(c,true)} style={{...ghost,borderColor:t.border,color:t.dim}}>🚫 Hakuna mshahara mwezi huu / Skip this month</button>}
            </div>}
            <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
              {payFor!==sid&&<button type="button" onClick={()=>{setBonFor(null);setPayFor(sid);setPayAmt(monthly&&c.left>0?String(c.left):"");}} style={ghost}>💵 Weka malipo / Record payment</button>}
              {bonFor!==sid&&<button type="button" onClick={()=>{setPayFor(null);setBonFor(sid);setBonAmt("");setBonWhy("");setBonPct(0);}} style={ghost}>🎁 Ongeza bonasi / Add bonus</button>}
            </div>
            {payFor===sid&&<div style={{marginTop:8,display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
              <input value={payAmt} inputMode="numeric" onChange={e=>setPayAmt(e.target.value.replace(/[^0-9]/g,""))} aria-label={"Kiasi kilicholipwa / Amount paid — "+c.s.name} placeholder="TZS" style={inp}/>
              <button type="button" disabled={busy||!(Number(payAmt)>0)} onClick={()=>recordPay(c)} style={{...solid(t.gr,t.onGr),opacity:busy||!(Number(payAmt)>0)?.5:1}}>✓ Hifadhi / Save</button>
              <button type="button" onClick={()=>{setPayFor(null);setPayAmt("");}} style={{...ghost,borderColor:t.border,color:t.dim}}>Ghairi / Cancel</button>
            </div>}
            {bonFor===sid&&<div style={{marginTop:8}}>
              <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:6}}>{HR_WHY.map(([sw,en])=><button type="button" key={sw} onClick={()=>setBonWhy(sw)} aria-pressed={bonWhy===sw} style={{...pill(bonWhy===sw),fontSize:11.5}}>{sw} / {en}</button>)}</div>
              {(Number(c.s.monthly_salary)||0)>0&&<div style={{marginBottom:6}}>
                <div style={lbl}>ASILIMIA YA MSHAHARA / % OF SALARY ({money(Number(c.s.monthly_salary)||0)})</div>
                <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:4}}>{[5,10,15,20,25].map(pc=><button type="button" key={pc} aria-pressed={bonPct===pc} onClick={()=>{setBonPct(pc);setBonAmt(String(Math.round((Number(c.s.monthly_salary)||0)*pc/100)));}} style={{...pill(bonPct===pc),fontSize:12}}>{pc}%</button>)}</div>
                {bonPct>0&&Number(bonAmt)>0&&<div style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim,marginTop:4}}>{bonPct}% × {money(Number(c.s.monthly_salary)||0)} = <b style={{color:t.gold}}>{money(Number(bonAmt))}</b></div>}
              </div>}
              <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
                <input value={bonWhy} onChange={e=>setBonWhy(e.target.value.slice(0,60))} aria-label={"Sababu ya bonasi / Bonus reason — "+c.s.name} placeholder="Sababu / Reason" style={{...inp,flex:"2 1 150px"}}/>
                <input value={bonAmt} inputMode="numeric" onChange={e=>{setBonPct(0);setBonAmt(e.target.value.replace(/[^0-9]/g,""));}} aria-label={"Kiasi cha bonasi / Bonus amount — "+c.s.name} placeholder="TZS" style={inp}/>
              </div>
              <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"6px 0 6px",lineHeight:1.5}}>Bonasi inahesabiwa kama imelipwa leo na inaingia kwenye gharama za wafanyakazi. / The bonus counts as paid today and goes into staff costs.</p>
              <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                <button type="button" disabled={busy||!(Number(bonAmt)>0)||!bonWhy.trim()} onClick={()=>recordBonus(c,false)} style={{...solid(t.gr,t.onGr),opacity:busy||!(Number(bonAmt)>0)||!bonWhy.trim()?.5:1}}>✓ Hifadhi / Save</button>
                <button type="button" disabled={busy||!(Number(bonAmt)>0)||!bonWhy.trim()} onClick={()=>recordBonus(c,true)} style={{...ghost,opacity:busy||!(Number(bonAmt)>0)||!bonWhy.trim()?.5:1}}>➕ Hifadhi na ongeza nyingine / Save &amp; add another</button>
                <button type="button" onClick={()=>{setBonFor(null);setBonAmt("");setBonWhy("");setBonPct(0);}} style={{...ghost,borderColor:t.border,color:t.dim}}>Ghairi / Cancel</button>
              </div>
            </div>}
            <div style={{borderTop:"1px solid "+t.border,marginTop:12,paddingTop:10}}>
              <div style={lbl}>HATI YA MALIPO / PAY STATEMENT</div>
              <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:6}}>
                <button type="button" onClick={()=>setDoc({kind:"one",id:sid})} style={ghost}>🖨 Hati / Print · PDF</button>
                <a href={waHref(c)} target="_blank" rel="noreferrer" style={solid("#0F7A3F","#fff")}>💬 WhatsApp {c.s.phone?"":"(chagua mtu)"}</a>
                <button type="button" onClick={()=>copy("p"+sid,stmtText(c))} style={ghost}>{copied==="p"+sid?"✓ Imenakiliwa / Copied":"📋 Nakili / Copy"}</button>
              </div>
            </div>
          </Card>); })}
        {okMsg&&<div role="status" style={{fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:okMsg.startsWith("✗")?t.rd:t.gr,margin:"0 0 10px"}}>{okMsg}</div>}
        <Card fold={"hr-loans"} foldDef={false} style={{padding:"12px 14px",marginBottom:12,borderLeft:"3px solid "+t.gold}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8}}>
            <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,letterSpacing:"1.2px",color:t.gold}}>💳 MIKOPO YA WAFANYAKAZI / STAFF LOANS</div>
            <b style={{fontFamily:"sans-serif",fontSize:12.5,color:loans.some(l=>loanBal(l)>0)?t.rd:t.gr,whiteSpace:"nowrap"}}>{loanReady?money(loans.reduce((a,l)=>a+Math.max(0,loanBal(l)),0)):"—"}</b>
          </div>
          {!loanReady?<p style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim2,margin:"8px 0 0",lineHeight:1.6}}>{loanMissing?"⚙️ Endesha SQL ya mikopo kwenye Supabase kwanza. / Run the loans SQL in Supabase first. ("+loanErr+")":loanErr?"Mikopo haipatikani / Loans unavailable: "+loanErr:"Inapakia mikopo / Loading loans"}</p>:<>
            <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"6px 0 8px",lineHeight:1.5}}>Mkopo si gharama: ni pesa inayorudi. Kato la kila mwezi linaonekana kwenye kadi ya mfanyakazi, hati na WhatsApp. / A loan is not an expense: it is money coming back. The monthly deduction shows on the person's card, statement and WhatsApp.</p>
            {!nl&&<button type="button" onClick={()=>setNl({staff:"",amount:"",monthly:"",reason:"",date:todayD})} style={ghost}>➕ Mkopo mpya / New loan</button>}
            {nl&&<div style={{border:"1px solid "+t.border,borderRadius:12,padding:10,marginTop:4}}>
              <div style={lbl}>MFANYAKAZI / EMPLOYEE</div>
              <select aria-label="Mfanyakazi / Employee" value={nl.staff} onChange={e=>setNl({...nl,staff:e.target.value})} style={{...inp,width:"100%",flex:"none",margin:"4px 0 8px"}}><option value="">— chagua / choose —</option>{people.map(x=><option key={x.id} value={String(x.id)}>{clean(x.name)}</option>)}</select>
              <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                <div style={{flex:"1 1 120px"}}><div style={lbl}>KIASI / AMOUNT</div><input value={nl.amount} inputMode="numeric" aria-label="Kiasi cha mkopo / Loan amount" onChange={e=>setNl({...nl,amount:e.target.value.replace(/[^0-9]/g,"")})} placeholder="TZS" style={{...inp,width:"100%",flex:"none",marginTop:4}}/></div>
                <div style={{flex:"1 1 120px"}}><div style={lbl}>KATO KILA MWEZI / PER MONTH</div><input value={nl.monthly} inputMode="numeric" aria-label="Kato la kila mwezi / Monthly deduction" onChange={e=>setNl({...nl,monthly:e.target.value.replace(/[^0-9]/g,"")})} placeholder="TZS" style={{...inp,width:"100%",flex:"none",marginTop:4}}/></div>
              </div>
              <div style={{...lbl,marginTop:8}}>SABABU / REASON</div>
              <input value={nl.reason} onChange={e=>setNl({...nl,reason:e.target.value.slice(0,60)})} aria-label="Sababu ya mkopo / Loan reason" placeholder="mf. ada ya shule, dharura / e.g. school fees, emergency" style={{...inp,width:"100%",flex:"none",marginTop:4}}/>
              <div style={{...lbl,marginTop:8}}>TAREHE / DATE</div>
              <input type="date" value={nl.date} onChange={e=>setNl({...nl,date:e.target.value})} aria-label="Tarehe ya mkopo / Loan date" style={{...inp,width:"100%",flex:"none",marginTop:4}}/>
              {(()=>{ const a=Math.round(Number(nl.amount)), m=Math.round(Number(nl.monthly)||0); const bad=!nl.staff||!(a>0)||m>a; return (<>
                {nl.staff&&a>0&&m>0&&<p style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim,margin:"8px 0 0"}}>Atamaliza kulipa baada ya miezi ~ {Math.ceil(a/m)} / Paid off in about {Math.ceil(a/m)} months.</p>}
                {m>a&&<p style={{fontFamily:"sans-serif",fontSize:11.5,color:t.rd,margin:"6px 0 0"}}>Kato haliwezi kuzidi mkopo. / Deduction cannot be more than the loan.</p>}
                <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
                  <button type="button" disabled={busy||bad} onClick={addLoan} style={{...solid(t.gr,t.onGr),opacity:busy||bad?.5:1}}>✓ Hifadhi mkopo / Save loan</button>
                  <button type="button" onClick={()=>setNl(null)} style={{...ghost,borderColor:t.border,color:t.dim}}>Ghairi / Cancel</button>
                </div></>); })()}
            </div>}
            {loans.slice().sort((a,b)=>(loanBal(b)>0)-(loanBal(a)>0)||dOf(b.given_on).localeCompare(dOf(a.given_on))).map(l=>{ const bal=loanBal(l), ps=loanPays.filter(x=>x.loan_id===l.id); return (
              <div key={l.id} style={{borderTop:"1px solid "+t.border,padding:"10px 0",marginTop:10,opacity:bal>0?1:.65}}>
                <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"baseline"}}>
                  <span style={{fontFamily:"sans-serif",fontSize:13.5,fontWeight:800,color:t.text,overflowWrap:"anywhere"}}>{clean(l.staff_name)}</span>
                  <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:bal>0?t.rd:t.gr,whiteSpace:"nowrap"}}>{bal>0?money(bal):"✓ Imelipwa"}</span>
                </div>
                <div style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim,lineHeight:1.6}}>Alikopa / Borrowed {money(l.amount)} · {dOf(l.given_on)}{l.reason?" · "+l.reason:""}{Number(l.monthly_deduct)>0&&bal>0?" · kato "+money(l.monthly_deduct)+"/mwezi":""}</div>
                {histOpen[l.id]&&<div style={{margin:"4px 0"}}>{ps.length?ps.map(x=><div key={x.id} style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim2}}>↳ {dOf(x.paid_on)} · {perLbl(String(x.period))} · −{money(x.amount)}</div>):<div style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim2}}>Bado hajarudisha. / No repayments yet.</div>}</div>}
                <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:6}}>
                  <button type="button" onClick={()=>setHistOpen(h=>({...h,[l.id]:!h[l.id]}))} style={{...ghost,borderColor:t.border,color:t.dim}}>{histOpen[l.id]?"▾":"▸"} Historia / History ({ps.length})</button>
                  {bal>0&&repFor!==l.id&&<button type="button" onClick={()=>{setEdFor(null);setRepFor(l.id);setRepAmt("");}} style={ghost}>💵 Rekodi malipo / Repayment</button>}
                  {bal>0&&edFor!==l.id&&<button type="button" onClick={()=>{setRepFor(null);setEdFor(l.id);setEdAmt(String(Number(l.monthly_deduct)||""));}} style={ghost}>✏️ Kato / Monthly</button>}
                </div>
                {repFor===l.id&&<div style={{marginTop:8,display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
                  <input value={repAmt} inputMode="numeric" aria-label="Kiasi alichorudisha / Amount repaid" onChange={e=>setRepAmt(e.target.value.replace(/[^0-9]/g,""))} placeholder={"TZS (juu "+hrRm(bal)+")"} style={inp}/>
                  <button type="button" disabled={busy||!(Number(repAmt)>0)||Number(repAmt)>bal} onClick={()=>repayLoan(l)} style={{...solid(t.gr,t.onGr),opacity:busy||!(Number(repAmt)>0)||Number(repAmt)>bal?.5:1}}>✓ Hifadhi / Save</button>
                  <button type="button" onClick={()=>{setRepFor(null);setRepAmt("");}} style={{...ghost,borderColor:t.border,color:t.dim}}>Ghairi / Cancel</button>
                </div>}
                {edFor===l.id&&<div style={{marginTop:8,display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
                  <input value={edAmt} inputMode="numeric" aria-label="Kato jipya la kila mwezi / New monthly deduction" onChange={e=>setEdAmt(e.target.value.replace(/[^0-9]/g,""))} placeholder="TZS / mwezi" style={inp}/>
                  <button type="button" disabled={busy||edAmt===""||Number(edAmt)>(Number(l.amount)||0)} onClick={()=>setMonthly(l)} style={{...solid(t.gr,t.onGr),opacity:busy||edAmt===""?.5:1}}>✓ Hifadhi / Save</button>
                  <button type="button" onClick={()=>{setEdFor(null);setEdAmt("");}} style={{...ghost,borderColor:t.border,color:t.dim}}>Ghairi / Cancel</button>
                </div>}
              </div>); })}
            {loans.length===0&&!nl&&<p style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim2,margin:"8px 0 0"}}>Hakuna mikopo bado. / No loans yet.</p>}
          </>}
        </Card>

        {monthly&&(formerCards.length>0||otherPay.length>0)&&<Card fold={"pay-former"} foldDef={false} style={{padding:"12px 14px",marginBottom:12,borderLeft:"3px solid "+t.border}}>
          <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,letterSpacing:"1.2px",color:t.gold}}>👋 WALIOONDOKA NA MALIPO MENGINE / FORMER STAFF &amp; OTHER PAYMENTS</div>
          <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"4px 0 8px",lineHeight:1.5}}>Malipo ya {monthName} ya watu walioondoka (au yasiyolingana na jina lolote). Yanahesabiwa kwenye gharama zako lakini si kwenye Jumla/Imebaki za juu. / {monthName} payments to people who left, or that match no name. They count in your costs but not in the Total/Left above.</p>
          {formerCards.map(f=>(
            <div key={f.s.id} style={{borderTop:"1px solid "+t.border,padding:"8px 0"}}>
              <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"baseline"}}>
                <span style={{fontFamily:"sans-serif",fontSize:13.5,fontWeight:800,color:t.text,overflowWrap:"anywhere"}}>{f.s.name}<span style={{fontWeight:600,fontSize:11,color:t.dim2}}> · {f.s.role||"Zamani"}</span></span>
                <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:t.gr,whiteSpace:"nowrap"}}>{money(f.paid)}</span>
              </div>
              {(f.days>0||f.points>0)&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,marginTop:2}}>Siku {f.days} · Masaa {f.hours.toFixed(1)} · Pointi {f.points}</div>}
              {f.pays.map(c=><div key={c.id||c.description+c.amount} style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim,marginTop:2,overflowWrap:"anywhere"}}>↳ {String(c.cost_date||"").slice(0,10)} · {c.description} · {money(c.amount)}</div>)}
            </div>))}
          {otherPay.length>0&&<div style={{borderTop:"1px solid "+t.border,padding:"8px 0"}}>
            <div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:800,color:t.text}}>❓ Hayajulikani / Not matched to a person</div>
            {otherPay.map(c=>(<div key={c.id||c.description+c.amount} style={{borderTop:"1px solid "+t.border,padding:"6px 0",marginTop:2}}>
              <div style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:11.5,color:t.dim}}><span style={{overflowWrap:"anywhere"}}>{String(c.cost_date||"").slice(0,10)} · {c.description}</span><b style={{color:t.text,whiteSpace:"nowrap"}}>{money(c.amount)}</b></div>
              {c.id!=null&&assignFor!==c.id&&<button type="button" onClick={()=>setAssignFor(c.id)} style={{...ghost,marginTop:6}}>👤 Huyu ni nani? / Assign to person</button>}
              {assignFor===c.id&&<div style={{marginTop:6}}>
                <div style={lbl}>CHAGUA MFANYAKAZI / CHOOSE PERSON</div>
                <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:4}}>{people.map(x=><button type="button" key={x.id} disabled={busy} onClick={()=>assignPay(c,x)} style={ghost}>{clean(x.name)}</button>)}
                  <button type="button" onClick={()=>setAssignFor(null)} style={{...ghost,borderColor:t.border,color:t.dim}}>Ghairi / Cancel</button></div>
              </div>}
            </div>))}
          </div>}
          <div style={{borderTop:"1px solid "+t.border,paddingTop:8,fontFamily:"sans-serif",fontSize:12.5,color:t.text,lineHeight:1.8}}>
            Walioondoka / mengine: <b>{money(formerPaid)} TZS</b>
            <br/>Gharama yote ya wafanyakazi / All staff spend: <b style={{color:t.gold}}>{money(sum("paid")+formerPaid)} TZS</b>
          </div>
        </Card>}
        {monthly&&outsiders.length>0&&<Card fold={"pay-out"} foldDef={false} style={{padding:"12px 14px",marginBottom:12,borderLeft:"3px solid "+t.border}}>
          <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,letterSpacing:"1.2px",color:t.gold}}>🛡️ WALINZI NA WENGINE (SI WAFANYAKAZI) / GUARDS &amp; OTHER NON-STAFF</div>
          <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"4px 0 6px",lineHeight:1.5}}>Malipo ya {monthName} yaliyowekwa kwenye Ingiza → Gharama → "Mlinzi-Usafi". / {monthName} payments recorded in Ingiza → Expenses → "Guard-Cleaner".</p>
          {outsiders.map(c=><div key={c.id||c.description+c.amount+c.cost_date} style={{display:"flex",justifyContent:"space-between",gap:8,borderTop:"1px solid "+t.border,padding:"6px 0",fontFamily:"sans-serif",fontSize:12,color:t.text}}><span style={{overflowWrap:"anywhere"}}>{String(c.cost_date||"").slice(0,10)} · {c.description}</span><b style={{whiteSpace:"nowrap"}}>{money(c.amount)}</b></div>)}
          <div style={{borderTop:"1px solid "+t.border,paddingTop:8,fontFamily:"sans-serif",fontSize:12.5,color:t.text}}>Jumla / Total: <b style={{color:t.gold}}>{money(outsidersTotal)} TZS</b></div>
        </Card>}
        {monthly&&<OutsidersYear refreshKey={outsiders.length}/>}
        {onNav&&<div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:4}}>
          {[["wafanyakazi","👥 Waajiriwa / Staff"],["mahudhurio","🕒 Mahudhurio / Attendance"],["pointi","🏆 Pointi / Points"],["ajira","✍️ Ajira / Contracts"]].map(([k,tx])=><button type="button" key={k} onClick={()=>onNav(k)} style={{...ghost,borderColor:t.border,color:t.dim}}>{tx}</button>)}
        </div>}
      </>}
      {doc&&doc.kind==="one"&&oneDoc&&<HRDoc title={"Hati ya malipo — "+oneDoc.s.name} onClose={()=>setDoc(null)}><HRStatement c={oneDoc} monthly={monthly} label={label} issued={issued}/></HRDoc>}
      {doc&&doc.kind==="team"&&<HRDoc title={"Ripoti ya timu — "+label} onClose={()=>setDoc(null)}>
        <HRDocHead kind={monthly?"RIPOTI YA WAFANYAKAZI / STAFF PAY REPORT":"RIPOTI YA WIKI / WEEKLY STAFF REPORT"} sub={label+" · "+issued}/>
        <table style={{width:"100%",borderCollapse:"collapse"}}>
          <thead><tr><th style={hrTh}>Mfanyakazi / Employee</th><th style={{...hrTh,textAlign:"right"}}>Siku</th><th style={{...hrTh,textAlign:"right"}}>Masaa</th>{monthly&&<th style={{...hrTh,textAlign:"right"}}>Mshahara</th>}<th style={{...hrTh,textAlign:"right"}}>Bonasi</th>{monthly&&<th style={{...hrTh,textAlign:"right"}}>Jumla</th>}{monthly&&sum("ded")>0&&<th style={{...hrTh,textAlign:"right"}}>Kato mkopo</th>}<th style={{...hrTh,textAlign:"right"}}>Imelipwa</th>{monthly&&<th style={{...hrTh,textAlign:"right"}}>Imebaki</th>}</tr></thead>
          <tbody>
            {cards.map(c=><tr key={c.s.id}><td style={hrTd}><b>{c.s.name}</b>{c.s.role&&<div style={{fontSize:10.5,color:"#666"}}>{c.s.role}</div>}</td><td style={hrNum}>{c.days}</td><td style={hrNum}>{c.hours.toFixed(1)}</td>{monthly&&<td style={hrNum}>{hrRm(c.salary)}</td>}<td style={hrNum}>{hrRm(c.extra+c.bonus)}</td>{monthly&&<td style={hrNum}>{hrRm(c.total)}</td>}{monthly&&sum("ded")>0&&<td style={hrNum}>{c.ded>0?"−"+hrRm(c.ded):"—"}</td>}<td style={hrNum}>{hrRm(c.paid)}</td>{monthly&&<td style={{...hrNum,color:c.left>0?"#a11":"#0a6b32"}}>{hrRm(c.left)}</td>}</tr>)}
            <tr><td style={{...hrTd,fontWeight:800}}>JUMLA / TOTAL</td><td style={{...hrNum,fontWeight:800}}>{sum("days")}</td><td style={{...hrNum,fontWeight:800}}>{sum("hours").toFixed(1)}</td>{monthly&&<td style={{...hrNum,fontWeight:800}}>{hrRm(sum("salary"))}</td>}<td style={{...hrNum,fontWeight:800}}>{hrRm(sum("extra")+(monthly?sum("bonus"):0))}</td>{monthly&&<td style={{...hrNum,fontWeight:800}}>{hrRm(sum("total"))}</td>}{monthly&&sum("ded")>0&&<td style={{...hrNum,fontWeight:800}}>−{hrRm(sum("ded"))}</td>}<td style={{...hrNum,fontWeight:800}}>{hrRm(sum("paid"))}</td>{monthly&&<td style={{...hrNum,fontWeight:800}}>{hrRm(sum("left"))}</td>}</tr>
          </tbody>
        </table>
        {cards.some(c=>c.bons.length>0)&&<><div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,letterSpacing:".8px",color:"#0b1f4d",margin:"16px 0 4px"}}>BONASI ZILIZOLIPWA / BONUSES PAID (TZS)</div>
          <table style={{width:"100%",borderCollapse:"collapse"}}><tbody>{cards.flatMap(c=>c.bons.map(b=><tr key={c.s.id+b.k}><td style={hrTd}>{c.s.name} · {b.why}<span style={{color:"#777"}}> · {b.date}</span></td><td style={hrNum}>{hrRm(b.amount)}</td></tr>))}</tbody></table></>}
        {monthly&&(formerCards.length>0||otherPay.length>0)&&<p style={{fontFamily:"sans-serif",fontSize:11.5,color:"#444",margin:"14px 0 0"}}>Walioondoka na malipo mengine / Former staff &amp; other payments: <b>{hrRm(formerPaid)} TZS</b> · Gharama yote ya wafanyakazi / All staff spend: <b>{hrRm(sum("paid")+formerPaid)} TZS</b></p>}
        {cards.some(c=>c.open>0)&&<p style={{fontFamily:"sans-serif",fontSize:10.5,color:"#8a5a00",margin:"10px 0 0"}}>Kumbuka: baadhi ya zamu hazina TOKA, masaa yanaweza kuwa pungufu. / Note: some shifts have no clock-out, so hours may be low.</p>}
        <div style={{display:"flex",gap:24,marginTop:34,fontFamily:"sans-serif",fontSize:11,color:"#555"}}><div style={{flex:1,borderTop:"1px solid #333",paddingTop:4}}>Imeandaliwa na / Prepared by</div><div style={{flex:1,borderTop:"1px solid #333",paddingTop:4}}>Imekaguliwa na / Approved by</div></div>
      </HRDoc>}
    </div>
  );
}

// ═══ MIHURI / STAMP CARD — staff add a stamp per order; customers see their own card on the website ═══
// ===== Wakala (digital money agent) — its OWN books, never mixed with restaurant sales =====
const WK_FIELDS=[["cash","Fedha taslimu / Cash in till"],["mpesa","M-Pesa"],["tigo","Tigo Pesa"],["airtel","Airtel Money"],["halo","Halopesa"],["bank","Benki / Bank"]];
const WK_NET=[["","— (hakuna / none)"],["mpesa","M-Pesa"],["tigo","Tigo Pesa"],["airtel","Airtel Money"],["halo","Halopesa"],["bank","Benki / Bank"],["other","Nyingine / Other"]];
const WK_KIND=[["seed","💰","Mtaji","Capital in"],["commission","📈","Kamisheni","Commission"],["loss","⚠️","Hasara","Loss"],["withdraw","📤","Toa","Take out"]];
const WK_ASK=[
  ["Kamisheni","Kila huduma (tuma, toa, weka, bili) inalipa kiasi gani? Kuna viwango kulingana na kiasi? / What commission does each service (send, cash-out, deposit, bills) pay? Any tiers by amount?"],
  ["Mtaji wa chini","Float ya chini inayohitajika ni kiasi gani, na nani anaiweka — sisi au mtoa huduma? / What is the minimum float, and who must fund it?"],
  ["Usajili","Nyaraka gani zinahitajika (TIN, leseni ya biashara, kitambulisho)? Ada ya kujiunga? Inachukua muda gani? / Which documents (TIN, business licence, ID)? Joining fee? How long does it take?"],
  ["Malipo ya kamisheni","Kamisheni inalipwa lini na kwenda wapi? / When and where is commission paid out?"],
  ["Hasara","Nani anabeba hasara ya pesa feki, miamala iliyokosewa au wizi? / Who carries the loss from fake notes, wrong transfers or theft?"],
  ["Mikataba","Je, naweza kuwa wakala wa zaidi ya mtandao mmoja? Naweza kutoka lini na kurudishiwa mtaji? / Can I serve more than one network? How do I exit and get my capital back?"],
];
// V145: business tools share a compact, wrapping phone layout.
function ToolMetric145({label,value,color}){
  const {t}=useT();
  return <div style={{minWidth:0,background:t.bg4,borderRadius:9,padding:9}}><div style={{fontSize:11,lineHeight:1.35,color:t.dim}}>{label}</div><b style={{display:"block",fontSize:17,color:color||t.text,marginTop:3,overflowWrap:"anywhere",fontVariantNumeric:"tabular-nums"}}>{value}</b></div>;
}
function wakalaSummary145(entries,counts,todayD){
  const sum=(rows,k)=>rows.filter(x=>x.kind===k).reduce((a,x)=>a+Number(x.amount||0),0);
  const seed=sum(entries,"seed"),commission=sum(entries,"commission"),loss=sum(entries,"loss"),withdraw=sum(entries,"withdraw");
  const last=counts[0]||null, total=c=>WK_FIELDS.reduce((a,[k])=>a+Number(c[k]||0),0);
  const expected=seed+commission-loss-withdraw;
  const before=last?entries.filter(x=>x.day<=last.day):[];
  const at=last?sum(before,"seed")+sum(before,"commission")-sum(before,"loss")-sum(before,"withdraw"):null;
  const month=entries.filter(x=>String(x.day).startsWith(todayD.slice(0,7)));
  const networks={};month.filter(x=>x.kind==="commission").forEach(x=>{const k=x.network||"other";networks[k]=(networks[k]||0)+Number(x.amount||0);});
  return {seed,commission,loss,withdraw,expected,profit:commission-loss,last,lastTotal:last?total(last):null,difference:last?total(last)-at:null,countedToday:counts.some(c=>c.day===todayD),monthCommission:sum(month,"commission"),monthLoss:sum(month,"loss"),networks};
}
function WakalaCommand145({d,status,onRefresh}){
  const {t,presenterMode}=useT();if(presenterMode)return null;
  const state=status!=="ready"?null:d;
  const net=state?Object.entries(d.networks).sort((a,b)=>b[1]-a[1]):[];
  const max=Math.max(1,...net.map(x=>x[1]));
  return <Card style={{padding:12,marginBottom:10,borderTop:"3px solid "+t.pu}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",flexWrap:"wrap"}}><b style={{color:t.text,fontSize:15}}>Udhibiti wa Wakala / Wakala control</b><button onClick={onRefresh} style={{minHeight:44,border:"1px solid "+t.border,background:t.bg4,color:t.text,borderRadius:8,padding:"4px 9px"}}>Sasisha / Refresh</button></div>
    {!state?<p role="status" style={{fontSize:12,color:t.dim}}>{status==="error"?"Rekodi hazipatikani / Records unavailable":"Inapakia / Loading"}</p>:<>
      <div role="status" style={{padding:8,margin:"7px 0",borderRadius:8,border:"1px solid "+t.border,color:!d.last||Math.abs(d.difference)>=1||!d.countedToday?t.rd:t.gr,fontSize:12,fontWeight:700}}>{!d.last?"Hakuna hesabu bado / No count yet":Math.abs(d.difference)<1?"Hesabu inalingana / Count matches":(d.difference<0?"Upungufu / Shortage: ":"Ziada / Extra: ")+fmt(Math.abs(d.difference))}{d.last&&!d.countedToday&&<div>Hesabu ya leo bado / Today's count missing</div>}{d.last&&<div style={{fontWeight:400,color:t.dim}}>Tarehe ya hesabu / Count date: {d.last.day}</div>}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6}}>
        <ToolMetric145 label="Mtaji uliowekwa / Capital put in" value={fmt(d.seed)}/><ToolMetric145 label="Inayotarajiwa / Expected funds" value={fmt(d.expected)}/>
        <ToolMetric145 label="Hesabu ya mwisho / Last count" value={d.last?fmt(d.lastTotal):"—"}/><ToolMetric145 label="Faida ya Wakala / Wakala profit" value={fmt(d.profit)} color={d.profit>=0?t.gr:t.rd}/>
        <ToolMetric145 label="Kamisheni mwezi huu / Monthly commission" value={fmt(d.monthCommission)} color={t.gr}/><ToolMetric145 label="Hasara mwezi huu / Monthly losses" value={fmt(d.monthLoss)} color={d.monthLoss?t.rd:t.dim}/>
      </div>
      <p style={{fontSize:11,color:t.dim,margin:"7px 0"}}>Faida ya Wakala = kamisheni zote − hasara zote. Halisi ya hesabu inalinganishwa na miamala ya tarehe hiyo, si leo. / Wakala profit = all commission minus all losses. Last count compares with entries through its date, not today.</p>
      {net.length>0&&<><b style={{fontSize:12,color:t.text}}>Kamisheni kwa mtandao / Monthly commission by network</b>{net.map(([k,v])=><div key={k} style={{marginTop:6}}><div style={{display:"flex",justifyContent:"space-between",gap:6,fontSize:11,color:t.text,flexWrap:"wrap"}}><span>{WK_NET.find(x=>x[0]===k)?.[1]||k}</span><b>{fmt(v)}</b></div><div style={{background:t.bg4,height:6,borderRadius:6,overflow:"hidden"}}><div style={{height:"100%",width:Math.max(0,Math.min(100,v/max*100))+"%",background:t.pu}}/></div></div>)}</>}
    </>}
  </Card>;
}
function wakalaAmount145(v){const s=String(v??"").trim().replace(/,/g,"");return /^\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):null;}
function WakalaTab(){
  const {t,presenterMode}=useT();
  const [ent,setEnt]=useState(null);           // wakala_entries (null = loading)
  const [cnt,setCnt]=useState([]);             // wakala_counts
  const [setup,setSetup]=useState(false);      // tables missing
  const [err,setErr]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState(null);
  const noteT=useRef(null);
  const flash=(ok,msg)=>{ setNote({ok,msg}); clearTimeout(noteT.current); noteT.current=setTimeout(()=>setNote(null),ok?3500:9000); };
  const [kind,setKind]=useState("commission");
  const [amt,setAmt]=useState(""); const [net,setNet]=useState(""); const [nt,setNt]=useState(""); const [day,setDay]=useState(darISO());
  const [cf,setCf]=useState({cash:"",mpesa:"",tigo:"",airtel:"",halo:"",bank:""}); const [cday,setCday]=useState(darISO()); const [cnote,setCnote]=useState("");
  const [delK,setDelK]=useState(null);
  const [kaziOn,setKaziOn]=useState(null);   // owner switch: may staff type the daily count on /kazi? (null = unknown / not set up yet)
  const money=n=>PRES?MASK:Number(n||0).toLocaleString("en-US");
  const num=v=>{ const n=parseFloat(String(v==null?"":v).replace(/[,\s]/g,"")); return Number.isFinite(n)?n:0; };
  const inp={width:"100%",boxSizing:"border-box",padding:"10px 10px",minHeight:44,borderRadius:8,border:"1px solid "+t.border,background:t.inputBg||"transparent",color:t.inputColor||t.text,fontFamily:"sans-serif",fontSize:14,marginBottom:8};
  const lab={fontFamily:"sans-serif",fontSize:10.5,fontWeight:700,color:t.dim2,margin:"0 0 3px",display:"block"};
  const head={fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8};
  const pill=(on,c)=>({fontFamily:"sans-serif",fontSize:12,fontWeight:700,padding:"9px 12px",minHeight:44,borderRadius:99,cursor:"pointer",border:"1px solid "+(on?c:t.border),background:on?c+"22":"transparent",color:on?c:t.dim2});
  async function sb(){ const {supabase}=await Promise.resolve(SUPA); return supabase; }
  async function load(){
    setErr("");setEnt(null);setCnt([]);setSetup(false);
    try{
      const supabase=await sb();
      const [a,b]=await Promise.all([hrPaged144(()=>supabase.from("wakala_entries").select("*"),["day","id"]),hrPaged144(()=>supabase.from("wakala_counts").select("*"),["day","id"])]);
      setEnt(a.reverse());setCnt(b.reverse());
      try{const c=await supabase.from("wakala_cfg").select("kazi_on").eq("id","main").limit(1);setKaziOn(c.error?null:!!c.data?.[0]?.kazi_on);}catch{setKaziOn(null);}
    }catch(e){setSetup(!!e?.missing);if(!e?.missing)setErr(String(e.message||e));setEnt([]);setCnt([]);}
  }
  useEffect(()=>{if(!presenterMode)load();},[presenterMode]);

  const E=ent||[];
  const sgn=x=>(x.kind==="seed"||x.kind==="commission"?1:-1)*Number(x.amount||0);
  const todayD=darISO();
  const control=wakalaSummary145(E,cnt,todayD);
  const {seed,commission:com,loss,withdraw:wd,expected,last,lastTotal,networks:byNet,profit,monthCommission}=control;
  const tot=c=>WK_FIELDS.reduce((a,[k])=>a+Number(c[k]||0),0);
  const netName=k=>(WK_NET.find(n=>n[0]===k)||[0,k])[1];
  const roi=seed>0?Math.round(profit/seed*1000)/10:null;
  const dShow=d=>new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{timeZone:"UTC",day:"numeric",month:"short"});
  const hist=[...E.map(x=>({k:"e-"+x.id,t:"e",day:x.day,at:x.created_at,x})),...cnt.map(c=>({k:"c-"+c.id,t:"c",day:c.day,at:c.created_at,x:c}))].sort((a,b)=>String(b.day).localeCompare(String(a.day))||String(b.at).localeCompare(String(a.at))).slice(0,40);

  async function saveEntry(){
    if(busy||setup||err||ent===null)return;if(!day||day>todayD){flash(false,"✗ Tarehe si sahihi / Invalid date");return;}
    const a=wakalaAmount145(amt); if(!(a>0)){ flash(false,"✗ Weka kiasi kikubwa kuliko 0 / Enter an amount above 0"); return; }
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("wakala_entries").insert({day,kind,amount:a,network:net||null,note:nt.trim()||null}); if(error) throw error;
      const k=WK_KIND.find(x=>x[0]===kind); setAmt(""); setNt(""); flash(true,"✓ "+k[2]+" "+money(a)+" imehifadhiwa / saved"); await load(); }
    catch(e){ const m=String(e.message||e); flash(false,/wakala_|schema cache|does not exist/i.test(m)?"✗ Endesha SQL ya Wakala kwenye Supabase kwanza / Run the Wakala SQL in Supabase first":"✗ "+m); }
    setBusy(false);
  }
  async function saveCount(){
    if(busy||setup||err||ent===null)return;if(!cday||cday>todayD){flash(false,"✗ Tarehe si sahihi / Invalid date");return;}
    const row={day:cday,note:cnote.trim()||null};
    for(const [k] of WK_FIELDS){const v=wakalaAmount145(cf[k]);if(v===null){flash(false,"✗ Jaza kila sehemu, 0 kama hakuna / Enter every balance, 0 if none");return;}row[k]=v;}
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("wakala_counts").insert(row); if(error) throw error;
      setCf({cash:"",mpesa:"",tigo:"",airtel:"",halo:"",bank:""}); setCnote(""); flash(true,"✓ Hesabu imehifadhiwa: "+money(tot(row))+" / Count saved"); await load(); }
    catch(e){ const m=String(e.message||e); flash(false,/wakala_|schema cache|does not exist/i.test(m)?"✗ Endesha SQL ya Wakala kwenye Supabase kwanza / Run the Wakala SQL in Supabase first":"✗ "+m); }
    setBusy(false);
  }
  async function del(h){
    setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from(h.t==="e"?"wakala_entries":"wakala_counts").delete().eq("id",h.x.id); if(error) throw error; setDelK(null); flash(true,"✓ Imefutwa / Deleted"); await load(); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function flipKazi(){
    if(busy||kaziOn===null)return;const nv=!kaziOn; setBusy(true);
    try{ const supabase=await sb(); const {error}=await supabase.from("wakala_cfg").upsert({id:"main",kazi_on:nv}); if(error) throw error; setKaziOn(nv); flash(true,nv?"✓ Wafanyakazi sasa wanaweza kuweka hesabu kwenye /kazi / Staff can now enter the count on /kazi":"✓ Imezimwa / Switched off"); }
    catch(e){ flash(false,/wakala_cfg|schema cache|does not exist/i.test(String(e.message||e))?"✗ Endesha SQL ya /kazi kwenye Supabase kwanza / Run the /kazi SQL in Supabase first":"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  const cTot=WK_FIELDS.reduce((a,[k])=>a+num(cf[k]),0);
  if(presenterMode)return <Card style={{padding:12}}>Wakala imefichwa / Private Wakala records hidden in Presenter mode.</Card>;
  const Row=({l,v,c,b})=>(<div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:10,padding:"7px 0",borderBottom:"1px solid "+t.border}}><span style={{fontFamily:"sans-serif",fontSize:12.5,color:t.dim2}}>{l}</span><span style={{fontFamily:"sans-serif",fontSize:b?16:14,fontWeight:800,color:c||t.text,whiteSpace:"nowrap"}}>{v}</span></div>);

  return (
    <div style={{padding:"0 0 24px"}}>
      {note&&<div role="status" style={{position:"fixed",top:58,left:12,right:12,maxWidth:520,margin:"0 auto",zIndex:300,padding:"10px 14px",borderRadius:12,background:note.ok?"#0F766E":"#B42318",color:"#fff",fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,lineHeight:1.4,boxShadow:"0 6px 22px rgba(0,0,0,0.35)",textAlign:"center"}}>{note.msg}</div>}
      <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 10px",lineHeight:1.5}}>Hesabu za Wakala ni <b>tofauti kabisa</b> na mauzo ya mgahawa — hazichanganyiki na Leo, Ripoti wala Akili. / Wakala books are <b>completely separate</b> from restaurant sales — they never mix into Leo, Ripoti or Akili.</p>
      {setup&&<Card style={{padding:"10px 12px",marginBottom:10,borderLeft:"3px solid "+t.rd}}><p style={{fontFamily:"sans-serif",fontSize:11.5,color:t.text,margin:0,lineHeight:1.6}}>⚙️ Endesha <b>SQL ya Wakala</b> kwenye Supabase mara moja, kisha fungua tena ukurasa huu. / Run the <b>Wakala SQL</b> once in Supabase, then reopen this page.</p></Card>}
      {err&&<Card style={{padding:"10px 12px",marginBottom:10,borderLeft:"3px solid "+t.rd}}><p style={{fontFamily:"sans-serif",fontSize:11.5,color:t.rd,margin:0}}>✗ {err}</p></Card>}
      {ent===null&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2}}>Inapakia… / Loading…</p>}

      <WakalaCommand145 d={control} status={setup||err?"error":ent===null?"loading":"ready"} onRefresh={load}/>
      {ent!==null&&!setup&&!err&&(<>
      <Card fold="wk-sum" foldDef={false} style={{padding:"12px 14px",marginBottom:12}}>
        <div style={head}>📊 MUHTASARI / SUMMARY</div>
        <Row l="💰 Mtaji uliowekwa / Capital put in" v={"TZS "+money(seed)}/>
        <Row l="📈 Kamisheni (zote) / Commission (all)" v={"TZS "+money(com)} c={t.gr}/>
        <Row l="📈 Kamisheni mwezi huu / Commission this month" v={"TZS "+money(monthCommission)} c={t.gr}/>
        <Row l="⚠️ Hasara / Losses" v={"TZS "+money(loss)} c={loss>0?t.rd:t.text}/>
        <Row l="📤 Zilizotolewa / Taken out" v={"TZS "+money(wd)}/>
        <Row l="🧮 Inayotarajiwa kuwepo / Should exist now" v={"TZS "+money(expected)} b/>
        {last&&<Row l={"🔢 Hesabu ya mwisho / Last count ("+dShow(last.day)+")"} v={"TZS "+money(lastTotal)} b/>}
        <Row l="✨ Faida halisi / Net profit (commission − losses)" v={"TZS "+money(profit)+(roi!==null&&!PRES?" · "+roi+"%":"")} c={profit>=0?t.gr:t.rd} b/>
        {Object.keys(byNet).length>0&&(<div style={{marginTop:10}}><div style={lab}>KAMISHENI MWEZI HUU KWA MTANDAO / THIS MONTH BY NETWORK</div>
          {Object.entries(byNet).sort((a,b)=>b[1]-a[1]).map(([k,v])=>(<div key={k} style={{display:"flex",justifyContent:"space-between",fontFamily:"sans-serif",fontSize:12.5,color:t.text,padding:"3px 0"}}><span>{netName(k)}</span><b>TZS {money(v)}</b></div>))}</div>)}
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"10px 0 0",lineHeight:1.5}}>Mtaji haujatolewa kama gharama — ni pesa yako iliyopo kwenye simu na droo. Faida ni kamisheni tu ukitoa hasara. / Capital is not an expense — it is your money sitting in the wallets and till. Profit is only commission minus losses.</p>
      </Card>

      <Card fold="wk-count" style={{padding:"12px 14px",marginBottom:12}}>
        <div style={head}>🔢 HESABU YA SIKU / DAILY COUNT</div>
        <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 8px",lineHeight:1.5}}>Mwisho wa siku, jaza kila salio; andika 0 kama hakuna. / At closing, enter every balance; type 0 if none.</p>
        <label style={lab} htmlFor="wk-cday">Tarehe / Date</label>
        <input id="wk-cday" type="date" value={cday} onChange={e=>setCday(e.target.value)} style={inp}/>
        {WK_FIELDS.map(([k,l])=>(<div key={k}><label style={lab} htmlFor={"wk-c-"+k}>{l}</label><input id={"wk-c-"+k} value={cf[k]} onChange={e=>setCf({...cf,[k]:e.target.value})} inputMode="decimal" placeholder="0" style={inp}/></div>))}
        <input value={cnote} onChange={e=>setCnote(e.target.value)} aria-label="Maelezo / Note" placeholder="Maelezo (hiari) / Note (optional)" style={inp}/>
        <div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:t.text,marginBottom:8}}>Jumla / Total: TZS {money(cTot)}</div>
        <button disabled={busy} onClick={saveCount} style={{width:"100%",minHeight:48,background:t.gold,color:t.onGold||"#06132E",border:"none",borderRadius:10,padding:"12px 8px",fontFamily:"sans-serif",fontWeight:800,fontSize:14,cursor:"pointer",opacity:busy?0.6:1}}>💾 Hifadhi Hesabu / Save Count</button>
      </Card>

      <Card fold="wk-add" style={{padding:"12px 14px",marginBottom:12}}>
        <div style={head}>➕ WEKA MUAMALA / ADD ENTRY</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:10}}>
          {WK_KIND.map(([k,ic,sw,en])=>(<button key={k} onClick={()=>setKind(k)} aria-pressed={kind===k} style={pill(kind===k,k==="loss"?t.rd:k==="withdraw"?t.bl:t.gr)}>{ic} {sw} / {en}</button>))}
        </div>
        <label style={lab} htmlFor="wk-amt">Kiasi / Amount (TZS)</label>
        <input id="wk-amt" value={amt} onChange={e=>setAmt(e.target.value)} inputMode="decimal" placeholder="mf. 25000" style={inp}/>
        <label style={lab} htmlFor="wk-net">Mtandao / Network</label>
        <select id="wk-net" value={net} onChange={e=>setNet(e.target.value)} style={inp}>{WK_NET.map(([k,l])=>(<option key={k} value={k}>{l}</option>))}</select>
        <label style={lab} htmlFor="wk-day">Tarehe / Date</label>
        <input id="wk-day" type="date" value={day} onChange={e=>setDay(e.target.value)} style={inp}/>
        <input value={nt} onChange={e=>setNt(e.target.value)} aria-label="Maelezo / Note" placeholder="Maelezo (hiari) / Note (optional)" style={inp}/>
        <button disabled={busy} onClick={saveEntry} style={{width:"100%",minHeight:48,background:t.gr,color:t.onGr,border:"none",borderRadius:10,padding:"12px 8px",fontFamily:"sans-serif",fontWeight:800,fontSize:14,cursor:"pointer",opacity:busy?0.6:1}}>💾 Hifadhi / Save</button>
        <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2,margin:"8px 0 0",lineHeight:1.5}}><b>Mtaji</b> = pesa unayoweka kwenye Wakala. <b>Kamisheni</b> = unacholipwa. <b>Hasara</b> = pesa feki, kosa, wizi. <b>Toa</b> = unachochukua kutoka Wakala. / <b>Capital</b> = money you put in. <b>Commission</b> = what you earn. <b>Loss</b> = fake note, mistake, theft. <b>Take out</b> = what you withdraw.</p>
      </Card>

      <Card fold="wk-kazi" style={{padding:"12px 14px",marginBottom:12}}>
        <div style={head}>📲 /KAZI — WAFANYAKAZI WAWEKE HESABU / LET STAFF ENTER THE COUNT</div>
        <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 10px",lineHeight:1.5}}>Ukiwasha, mfanyakazi anaweka PIN yake kwenye <b>/kazi</b> na kuona kitufe <b>💵 Hesabu ya Wakala</b>. Anaandika pesa taslimu na salio la kila simu. Hawaoni "inayotarajiwa", wala hawawezi kufuta. / When on, a staff member enters their PIN on <b>/kazi</b> and sees the <b>💵 Wakala count</b> button. They type the cash and each wallet balance. They never see "should exist" and cannot delete.</p>
        <button disabled={busy||kaziOn===null} onClick={flipKazi} aria-pressed={!!kaziOn} style={{width:"100%",minHeight:48,borderRadius:10,border:"1.5px solid "+(kaziOn?t.gr:t.border),background:kaziOn?t.gr+"22":"transparent",color:kaziOn?t.gr:t.text,fontFamily:"sans-serif",fontWeight:800,fontSize:14,cursor:"pointer",opacity:kaziOn===null?0.5:1}}>{kaziOn===null?"⚙️ Endesha SQL ya /kazi kwanza / Run the /kazi SQL first":kaziOn?"🟢 IMEWASHWA — gusa kuzima / ON — tap to switch off":"⚪ IMEZIMWA — gusa kuwasha / OFF — tap to switch on"}</button>
      </Card>

      <Card fold="wk-hist" foldDef={false} style={{padding:"12px 14px",marginBottom:12}}>
        <div style={head}>📜 HISTORIA / HISTORY</div>
        {hist.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Bado hakuna rekodi. / Nothing recorded yet.</p>}
        {hist.map(h=>{ const x=h.x; const isE=h.t==="e"; const k=isE?WK_KIND.find(q=>q[0]===x.kind):null;
          return (<div key={h.k} style={{padding:"8px 0",borderBottom:"1px solid "+t.border}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:12.5,color:t.text}}>
              <span><b>{dShow(h.day)}</b> · {isE?(k?k[1]+" "+k[2]:x.kind)+(x.network?" · "+netName(x.network):""):"🔢 Hesabu / Count"+(x.by_name?" · "+shortName(x.by_name):"")}</span>
              <b style={{color:isE?(sgn(x)>=0?t.gr:t.rd):t.text,whiteSpace:"nowrap"}}>{isE?(sgn(x)>=0?"+":"−"):""}{money(isE?x.amount:tot(x))}</b>
            </div>
            {(x.note||!isE)&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,marginTop:2}}>{!isE&&WK_FIELDS.filter(([f])=>Number(x[f])>0).map(([f,l])=>l.split(" /")[0]+" "+money(x[f])).join(" · ")}{x.note?(!isE?" — ":"")+x.note:""}</div>}
            {delK===h.k
              ?<div style={{display:"flex",gap:8,marginTop:6}}><button disabled={busy} onClick={()=>del(h)} style={{...pill(true,t.rd),minHeight:40}}>🗑 Ndiyo, futa / Yes, delete</button><button onClick={()=>setDelK(null)} style={{...pill(false,t.gold),minHeight:40}}>Ghairi / Cancel</button></div>
              :<button onClick={()=>setDelK(h.k)} aria-label="Futa / Delete" style={{background:"transparent",border:"none",color:t.dim2,fontFamily:"sans-serif",fontSize:11.5,padding:"8px 0",minHeight:40,cursor:"pointer"}}>🗑 Futa / Delete</button>}
          </div>); })}
      </Card>
      </>)}

      <Card fold="wk-ask" foldDef={false} style={{padding:"12px 14px",marginBottom:12}}>
        <div style={head}>📋 MASWALI YA KUULIZA WATOA HUDUMA / QUESTIONS FOR PROVIDERS</div>
        <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 6px",lineHeight:1.5}}>Kabla ya kuweka mtaji mkubwa, uliza Vodacom (M-Pesa), Tigo, Airtel na Halotel. Andika majibu. / Before putting in big capital, ask Vodacom (M-Pesa), Tigo, Airtel and Halotel, and write down the answers.</p>
        {WK_ASK.map(([h,q],i)=>(<div key={i} style={{padding:"7px 0",borderBottom:i<WK_ASK.length-1?"1px solid "+t.border:"none"}}><div style={{fontFamily:"sans-serif",fontSize:12.5,fontWeight:800,color:t.text}}>{i+1}. {h}</div><div style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim2,lineHeight:1.5,marginTop:2}}>{q}</div></div>))}
      </Card>
    </div>
  );
}

/* ═══ MENEJA / MANAGER — the small, safe home a manager sees (sales, orders, inbox). The database enforces the limits too. ═══ */
// V143: operational counts use the loaded order snapshot; never infer sales/payment from order status.
function orderDate143(o){
  const d=new Date(o.created_at||o.time||"");
  return Number.isFinite(d.getTime())?dateStrET(d):null;
}
function orderQueue143(orders,day=today()){
  const rows=(orders||[]).filter(Boolean),td=rows.filter(o=>orderDate143(o)===day);
  const pending=rows.filter(o=>o.status==="pending"),old=pending.filter(o=>orderDate143(o)!==null&&orderDate143(o)<day);
  return {today:td,pending,old,done:td.filter(o=>o.status==="done"),unknown:pending.filter(o=>!orderDate143(o)),todayPending:td.filter(o=>o.status==="pending")};
}
function paymentCheck143(sales,split,day){
  const rows=(sales||[]).filter(r=>r.sale_date===day),num=v=>v!==null&&v!==undefined&&String(v).trim()!==""&&Number.isFinite(Number(v))?Number(v):null;
  const vals=rows.map(r=>num(r.total_price));
  if(vals.some(v=>v===null))return {status:"invalid",sales:null,records:rows.length};
  const gross=vals.reduce((n,v)=>n+v,0);
  if(!split||split.biz_date!==day)return {status:"missing",sales:gross,records:rows.length};
  const lipa=num(split.lipa),cash=num(split.mkononi);
  if(lipa===null||cash===null||lipa<0||cash<0)return {status:"invalid",sales:gross,records:rows.length};
  const paid=lipa+cash,difference=paid-gross;
  return {status:rows.length===0?"no-sales":difference===0?"match":"check",sales:gross,records:rows.length,lipa,cash,paid,difference};
}
function ManagerWorkflow143({orders=[],ordersReady=true,inbox=null,onGoTo,asOf=today()}){
  const {t,presenterMode}=useT();
  const q=orderQueue143(orders,asOf);
  const tile=(k,l,desc,v,c)=><button onClick={()=>onGoTo(k)} style={{minWidth:0,minHeight:74,textAlign:"left",borderRadius:11,border:"1px solid "+t.border,background:t.bg3,color:t.text,padding:9,cursor:"pointer"}}><div style={{fontSize:11,fontWeight:750,overflowWrap:"anywhere"}}>{l}</div><b style={{fontSize:21,color:c,display:"block"}}>{presenterMode?"—":v}</b><div style={{fontSize:10,color:t.dim,overflowWrap:"anywhere"}}>{desc}</div></button>;
  return <section aria-label="Kazi za leo / Today's work" style={{padding:12,background:t.cardBg,border:"1px solid "+t.border,borderRadius:14,marginBottom:10,fontFamily:"system-ui,sans-serif",minWidth:0}}>
    <b style={{fontSize:15,color:t.gold}}>Kazi za leo / Today's work</b><p style={{fontSize:11,color:t.dim,margin:"4px 0 8px"}}>{asOf} · Saa za Tanzania / Tanzania date</p>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6}}>
      {tile("maagizo","Maagizo yanayosubiri / Pending orders","Oda zilizopakiwa / Loaded orders",ordersReady?q.pending.length:"—",t.gold)}
      {tile("maagizo","Oda za zamani / Older pending","Kabla ya leo / Before today",ordersReady?q.old.length:"—",t.rd)}
      {tile("kikasha","Kikasha kipya / New inbox","Subiri ukaguzi / Await review",inbox===null?"—":inbox,t.bl)}
      {tile("ingiza","Ingiza mauzo / Record sales","Chagua bidhaa / Choose item","+",t.gr)}
    </div>
    <p style={{fontSize:10.5,color:t.dim,margin:"7px 0 0"}}>Oda kutoka orodha iliyopakiwa (hadi 100); si historia yote. / Order counts from loaded list (up to 100), not full history.</p>
  </section>;
}
function ManagerWorkflowLoader143({onGoTo}){
  const {orders,synced}=useAdmin(),[inbox,setInbox]=useState(null);
  useEffect(()=>{let alive=true;const load=async()=>{try{const {supabase}=SUPA;if(!supabase)return;const {count,error}=await supabase.from("sales_inbox").select("id",{head:true,count:"exact"}).eq("status","new");if(alive)setInbox(!error&&Number.isFinite(count)?count:null);}catch{if(alive)setInbox(null);}};load();const id=setInterval(load,60000);return()=>{alive=false;clearInterval(id);};},[]);
  return <ManagerWorkflow143 orders={orders} ordersReady={synced} inbox={inbox} onGoTo={onGoTo}/>;
}
function PaymentClose143({data,date,status="ok",onDate,onRetry,onGoTo}){
  const {t,presenterMode}=useT();
  if(presenterMode)return null;
  const box={padding:12,borderRadius:14,border:"1px solid "+t.border,background:t.cardBg,margin:"10px 0",minWidth:0,fontFamily:"system-ui,sans-serif",color:t.text};
  const btn={minHeight:42,borderRadius:9,border:"1px solid "+t.border,background:t.bg3,color:t.text,fontSize:11,fontWeight:750,padding:7,cursor:"pointer"};
  const sub={fontSize:11,color:t.dim,lineHeight:1.45,margin:"5px 0"};
  const title=<b style={{fontSize:15,color:t.gold}}>Ukaguzi wa kufunga siku / Daily payment check</b>;
  const amount=v=>Number.isFinite(v)?fmt(v):"—";
  const row=(l,v,c=t.text)=><div style={{display:"flex",justifyContent:"space-between",gap:8,padding:"6px 0",borderTop:"1px solid "+t.border,fontSize:11.5}}><span style={{minWidth:0,overflowWrap:"anywhere"}}>{l}</span><b style={{color:c,textAlign:"right",minWidth:0,overflowWrap:"anywhere"}}>{amount(v)}</b></div>;
  const stateLabel={match:"Rekodi zinalingana / Recorded amounts match",check:"Kagua tofauti / Review payment difference",missing:"Mgawanyo haupo / Payment split missing",invalid:"Kagua rekodi batili / Invalid records", "no-sales":"Hakuna rekodi za mauzo / No sales records"};
  const color=data?.status==="match"?t.gr:t.gold;
  return <section aria-label="Ukaguzi wa kufunga siku / Daily payment check" style={box}>{title}
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5,margin:"8px 0"}}><button onClick={()=>onDate(today())} aria-pressed={date===today()} style={btn}>Leo / Today</button><button onClick={()=>onDate(hrAdd(today(),-1))} aria-pressed={date===hrAdd(today(),-1)} style={btn}>Jana / Yesterday</button></div>
    <label style={{fontSize:11}}>Tarehe / Date <input type="date" value={date} min={BUSINESS_START_DATE} max={today()} onChange={e=>onDate(e.target.value)} style={{...btn,boxSizing:"border-box",width:"100%",margin:"4px 0",background:t.inputBg,color:t.inputColor}}/></label>
    {status!=="ok"||!data?<><p style={sub}>{status==="error"?"Rekodi hazijapatikana / Records unavailable":"Inapakia / Loading"}</p>{status==="error"&&<button style={btn} onClick={onRetry}>Jaribu tena / Retry</button>}</>:<>
      <div style={{background:t.bg3,borderLeft:"3px solid "+color,padding:9,borderRadius:9,margin:"6px 0"}}><b style={{fontSize:12,color}}>{stateLabel[data.status]}</b><div style={sub}>{data.records} rekodi za mauzo / sales entries{date===today()?" · Leo bado inaendelea / Today may be incomplete":""}</div></div>
      {row("Mauzo / Sales",data.sales,t.gold)}{row("Lipa / Digital payments",data.lipa)}{row("Mkononi / Cash payments",data.cash)}{row("Malipo yaliyoandikwa / Recorded payments",data.paid)}
      {row("Tofauti (malipo − mauzo) / Difference (payments − sales)",data.status==="no-sales"?null:data.difference,color)}
      <p style={sub}>Huu ni ukaguzi wa rekodi tu; si hesabu ya pesa halisi, amana za benki, au Faida. / Record comparison only, not a physical cash count, bank deposit or profit. Hakiki malipo, risiti na mauzo kabla ya kufunga. / Check payments, receipts and sales before closing.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}><button style={btn} onClick={()=>onGoTo("kikasha")}>Fungua Kikasha / Open inbox</button><button style={btn} onClick={onRetry}>Onyesha upya / Refresh</button></div>
    </>}
  </section>;
}
function PaymentCloseLoader143({onGoTo}){
  const {presenterMode}=useT();
  return presenterMode?null:<PaymentCloseRead143 onGoTo={onGoTo}/>;
}
function PaymentCloseRead143({onGoTo}){
  const [date,setDate]=useState(today()),[revision,setRevision]=useState(0),[state,setState]=useState(null);
  const key=date+"|"+revision;
  useEffect(()=>{let alive=true;(async()=>{try{const {supabase}=SUPA;if(!supabase)throw new Error("No connection");
    const [sales,split]=await Promise.all([pagedFinanceRows("sales","sale_date",date,date,"sale_date,total_price"),supabase.from("day_pay_split").select("biz_date,lipa,mkononi").eq("biz_date",date).maybeSingle()]);
    if(split.error)throw split.error;if(alive)setState({key,data:paymentCheck143(sales,split.data,date)});
  }catch{if(alive)setState({key,error:true});}})();return()=>{alive=false;};},[date,key]);
  const change=d=>{if(typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=BUSINESS_START_DATE&&d<=today())setDate(d);};
  return <PaymentClose143 data={state?.key===key?state.data:null} date={date} onDate={change} onRetry={()=>setRevision(n=>n+1)} onGoTo={onGoTo} status={state?.key!==key?"loading":state.error?"error":"ok"}/>;
}

function ManagerHome({onGoTo}){
  const {t}=useT();
  return (
    <div style={{padding:"1rem"}}>
      <Card style={{padding:"12px 14px"}}>
        <div style={{fontFamily:"sans-serif",fontSize:14,fontWeight:800,color:t.text,marginBottom:4}}>👤 Karibu, Meneja / Welcome, Manager</div>
        <div style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,lineHeight:1.5}}>Hapa unaingiza mauzo na kushughulikia oda na Kikasha. Bei, mishahara, gharama na ripoti za pesa ni za mmiliki tu. / Here you enter sales and handle orders and the inbox. Prices, pay, costs and money reports are for the owner only.</div>
      </Card>
      <ManagerWorkflowLoader143 onGoTo={onGoTo}/>
      <QuickLook onGoTo={onGoTo} limited/>
    </div>
  );
}

/* ═══ MAMENEJA / MANAGERS — owner adds or removes a manager (the person must first have a sign-in made in Supabase) ═══ */
function ManagersTab(){
  const {t}=useT();
  const [list,setList]=useState(null);
  const [setup,setSetup]=useState(false);
  const [em,setEm]=useState(""); const [nm,setNm]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState(null);
  const [delK,setDelK]=useState(null);
  const noteT=useRef(null);
  const flash=(ok,msg)=>{ setNote({ok,msg}); clearTimeout(noteT.current); noteT.current=setTimeout(()=>setNote(null),ok?3500:10000); };
  async function sb(){ const {supabase}=await Promise.resolve(SUPA); return supabase; }
  async function load(){
    try{ const supabase=await sb(); const {data,error}=await supabase.rpc("managers_list");
      if(error){ if(/managers_list|schema cache|does not exist|PGRST202|42883/i.test(String(error.message||"")+(error.code||""))){ setSetup(true); setList([]); return; } flash(false,"✗ "+error.message); setList([]); return; }
      setSetup(false); setList(Array.isArray(data)?data:[]);
    }catch(e){ flash(false,"✗ "+String(e.message||e)); setList([]); }
  }
  useEffect(()=>{ load(); },[]);
  const MSG={not_owner:"Ni mmiliki tu anaweza kuongeza meneja. / Only the owner can add a manager.",bad_email:"Andika email sahihi. / Enter a valid email.",is_owner:"Huyu tayari ni mmiliki — hawezi kuwa meneja. / This person is already an owner, so they cannot be a manager.",no_user:"Email hii haijatengenezwa bado. Fanya hatua 1 na 2 hapo juu kwenye Supabase kwanza. / That email has no sign-in yet. Do steps 1 and 2 above in Supabase first.",is_you:"Huwezi kujiongeza mwenyewe kama meneja. / You cannot add yourself as manager."};
  async function add(){
    if(busy||!em.trim()) return; setBusy(true);
    try{ const supabase=await sb(); const {data,error}=await supabase.rpc("manager_add",{p_email:em.trim(),p_name:nm.trim()||null}); if(error) throw error;
      if(data&&data.ok){ flash(true,"✓ Meneja ameongezwa. Atumie email na neno la siri ulilotengeneza. / Manager added. Give them the email and password you made."); setEm(""); setNm(""); await load(); }
      else flash(false,"✗ "+(MSG[data&&data.code]||"Imeshindikana / Failed")); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  async function del(x){
    if(delK!==x.email){ setDelK(x.email); setTimeout(()=>setDelK(k=>k===x.email?null:k),4000); return; }
    setBusy(true); setDelK(null);
    try{ const supabase=await sb(); const {data,error}=await supabase.rpc("manager_remove",{p_email:x.email}); if(error) throw error; if(data&&data.ok){ flash(true,"✓ Meneja ameondolewa. Anakuwa mtumiaji wa kawaida; kama hutaki aingie kabisa, mfute kwenye Supabase → Authentication → Users. / Manager removed. To block sign-in completely, delete the user in Supabase → Authentication → Users."); await load(); } else flash(false,"✗ "+(MSG[data&&data.code]||"Imeshindikana")); }
    catch(e){ flash(false,"✗ "+String(e.message||e)); }
    setBusy(false);
  }
  const inp={width:"100%",boxSizing:"border-box",padding:"10px",minHeight:44,borderRadius:8,border:"1px solid "+t.border,background:t.inputBg||"transparent",color:t.inputColor||t.text,fontFamily:"sans-serif",fontSize:14};
  const lab={fontFamily:"sans-serif",fontSize:10.5,fontWeight:700,color:t.dim2,margin:"0 0 3px",display:"block"};
  const head={fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8};
  const p={fontFamily:"sans-serif",fontSize:12,color:t.text,lineHeight:1.55,margin:"0 0 6px"};
  const step=(n,sw,en)=><div style={{display:"flex",gap:8,margin:"6px 0"}}><span style={{flex:"none",width:24,height:24,borderRadius:"50%",background:t.gold,color:t.onGold||"#06132E",fontFamily:"sans-serif",fontWeight:800,fontSize:12,display:"grid",placeItems:"center"}}>{n}</span><div style={{fontFamily:"sans-serif",fontSize:12,color:t.text,lineHeight:1.5}}>{sw}<div style={{color:t.dim2,fontSize:11}}>{en}</div></div></div>;
  return (
    <div style={{padding:"1rem"}}>
      {note&&<div role="status" style={{padding:"10px 12px",borderRadius:10,marginBottom:10,background:note.ok?"#0F766E":"#B42318",color:"#fff",fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,lineHeight:1.4}}>{note.msg}</div>}
      <Card fold="mgr-how" foldDef={false} style={{padding:"12px 14px"}}>
        <div style={head}>📘 JINSI YA KUMUONGEZA MENEJA / HOW TO ADD A MANAGER</div>
        {step(1,"Supabase → Authentication → Users → Add user → Create new user. Weka email yake na neno la siri imara; weka tiki 'Auto Confirm User'.","Supabase → Authentication → Users → Add user → Create new user. Use their email and a strong password; tick 'Auto Confirm User'.")}
        {step(2,"Mpe email na neno la siri hilo. Yeye ataingia Msimamizi kwa kubonyeza 'Email' chini ya PIN.","Give them that email and password. They sign in to Msimamizi with the 'Email' link under the PIN pad.")}
        {step(3,"Andika email hiyo hapa chini, bonyeza Ongeza.","Type that email below and press Add.")}
        <p style={{...p,color:t.dim2,fontSize:11,marginTop:8}}>Neno la siri usiliandike kwenye gumzo wala hapa. / Never type the password into chat or into this app.</p>
      </Card>
      <Card fold="mgr-can" foldDef={false} style={{padding:"12px 14px"}}>
        <div style={head}>🔒 MENEJA ANAWEZA NINI / WHAT A MANAGER CAN DO</div>
        <p style={p}>✅ Kuingiza mauzo · kushughulikia oda za wateja · Kikasha · kuona waliopo kazini. / Enter sales, work customer orders and the inbox, see who is on shift.</p>
        <p style={p}>🚫 Hawezi kuona mishahara, gharama, faida, Wakala, Mshauri, mabadiliko, wala kubadilisha bei, menyu au mipangilio. Hawezi kufuta wala kubadilisha mauzo. Hii inazuiwa na hifadhidata yenyewe, si skrini tu. / Cannot see pay, costs, profit, Wakala, the AI advisor or the change log, and cannot change prices, menu or settings. Cannot edit or delete sales. The database enforces this, not just the screen.</p>
      </Card>
      <Card style={{padding:"12px 14px"}}>
        <div style={head}>👥 MAMENEJA WALIOPO / CURRENT MANAGERS</div>
        {setup&&<p style={{...p,color:t.dim2}}>Bado haijawashwa. Endesha SQL ya Meneja kwenye Supabase mara moja (nimekupa kwenye gumzo). / Not switched on yet. Run the Manager SQL in Supabase once (I gave it in chat).</p>}
        {list===null&&<p style={{...p,color:t.dim2}}>Inapakia… / Loading…</p>}
        {list&&!setup&&list.length===0&&<p style={{...p,color:t.dim2}}>Hakuna meneja bado. / No managers yet.</p>}
        {list&&list.map(x=>(<div key={x.email} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 0",borderTop:"1px solid "+t.border}}>
          <div style={{flex:1,minWidth:0,fontFamily:"sans-serif",fontSize:12.5,color:t.text,overflowWrap:"anywhere"}}><b>{x.name||x.email.split("@")[0]}</b><div style={{fontSize:11,color:t.dim2}}>{x.email}</div></div>
          <button type="button" disabled={busy} onClick={()=>del(x)} style={{flexShrink:0,minHeight:44,padding:"0 12px",borderRadius:10,border:"1px solid "+(delK===x.email?t.rd:t.border),background:delK===x.email?t.rd+"22":"transparent",color:t.text,fontFamily:"sans-serif",fontSize:12,fontWeight:700,cursor:"pointer"}}>{delK===x.email?"Gusa tena kufuta / Tap again":"🗑️ Ondoa / Remove"}</button>
        </div>))}
      </Card>
      {!setup&&<Card style={{padding:"12px 14px"}}>
        <div style={head}>➕ ONGEZA MENEJA / ADD A MANAGER</div>
        <label style={lab} htmlFor="mg-em">Email yake / Their email</label>
        <input id="mg-em" type="email" inputMode="email" autoComplete="off" value={em} onChange={e=>setEm(e.target.value)} placeholder="meneja@example.com" style={{...inp,marginBottom:8}}/>
        <label style={lab} htmlFor="mg-nm">Jina (si lazima) / Name (optional)</label>
        <input id="mg-nm" type="text" value={nm} onChange={e=>setNm(e.target.value)} placeholder="Juma" style={{...inp,marginBottom:10}}/>
        <button type="button" disabled={busy||!em.trim()} onClick={add} style={{width:"100%",minHeight:48,borderRadius:12,border:"none",background:t.gold,color:t.onGold||"#06132E",fontFamily:"sans-serif",fontSize:14,fontWeight:800,cursor:"pointer",opacity:(busy||!em.trim())?.5:1}}>➕ Ongeza / Add</button>
      </Card>}
    </div>
  );
}

/* ═══ MABADILIKO / CHANGE LOG — who added, changed or deleted important records (filled by the database itself; owner-only) ═══ */
const CL_GROUPS=[
  {k:"all",   sw:"Zote",            en:"All",       t:null},
  {k:"money", sw:"Mauzo na gharama", en:"Sales & costs", t:["sales","daily_costs","item_costs","monthly_overheads"]},
  {k:"menu",  sw:"Bei na menyu",    en:"Prices & menu", t:["price_overrides","stock_status","stock_quantities","menu_item_edits","custom_menu_items","menu_sections","popular_dishes","site_offers"]},
  {k:"staff", sw:"Wafanyakazi",     en:"Staff",     t:["staff_members","staff_warnings","staff_points","attendance_log","attendance_settings","signed_contracts","points_settings","job_applicants","service_ratings"]},
  {k:"wakala",sw:"Wakala",          en:"Wakala",    t:["wakala_entries","wakala_counts","wakala_cfg"]},
  {k:"set",   sw:"Mipangilio",      en:"Settings",  t:["business_settings","site_flags","customer_orders"]},
];
const CL_TBL={sales:"Mauzo",daily_costs:"Gharama",item_costs:"Gharama ya bidhaa",monthly_overheads:"Gharama za mwezi",price_overrides:"Bei",stock_status:"Imeisha/ipo",stock_quantities:"Stoo",menu_item_edits:"Menyu",custom_menu_items:"Bidhaa ya menyu",menu_sections:"Sehemu za menyu",popular_dishes:"Vipendwa",site_offers:"Ofa",site_flags:"Mipangilio ya tovuti",staff_members:"Mfanyakazi",staff_warnings:"Onyo",staff_points:"Pointi",attendance_log:"Mahudhurio",attendance_settings:"Mipangilio ya mahudhurio",signed_contracts:"Mkataba",business_settings:"Mipangilio ya biashara",points_settings:"Mipangilio ya pointi",wakala_entries:"Wakala (rekodi)",wakala_counts:"Wakala (hesabu)",wakala_cfg:"Wakala (kubadili /kazi)",customer_orders:"Oda ya mteja",job_applicants:"Mwombaji kazi",service_ratings:"Maoni"};
const CL_COL={price:"Bei",total_price:"Jumla",unit_price:"Bei",qty:"Idadi",item_name:"Bidhaa",name:"Jina",sw:"Jina",en:"Name",salary:"Mshahara",amount:"Kiasi",note:"Maelezo",notes:"Maelezo",out_of_stock:"Imeisha",hidden:"Imefichwa",active:"Inatumika",ph:"Picha",em:"Alama",kind:"Aina",day:"Siku",network:"Mtandao",kazi_on:"/kazi imewashwa",status:"Hali",stars:"Nyota",comment:"Maoni",public_ok:"Onyesha tovuti",total:"Jumla",service:"Huduma",cash:"Taslimu",bank:"Benki",mpesa:"M-Pesa",tigo:"Tigo",airtel:"Airtel",halo:"Halo",cost_date:"Siku",sale_date:"Siku",item_id:"Bidhaa",bonus_pct:"Bonasi %",nightly_on:"Muhtasari wa usiku",break_minutes:"Mapumziko (dak)"};
const clVal=v=>{ const x=String(v==null?"":v); if(x==="true") return "ndiyo"; if(x==="false") return "hapana"; if(x===""||x==="null") return "—"; return /^\d{5,}$/.test(x)?Number(x).toLocaleString("en-US"):x; };
function ChangeLogTab(){
  const {t}=useT();
  const [rows,setRows]=useState(null);
  const [setup,setSetup]=useState(false);
  const [err,setErr]=useState("");
  const [grp,setGrp]=useState("all");
  const [lim,setLim]=useState(100);
  async function load(n){
    setErr("");
    try{
      const {supabase}=await Promise.resolve(SUPA);
      const g=CL_GROUPS.find(x=>x.k===grp);
      let q=supabase.from("audit_log").select("*").order("at",{ascending:false}).limit(n);
      if(g&&g.t) q=q.in("tbl",g.t);
      const {data,error}=await q;
      if(error){ const m=String(error.message||"")+(error.code||""); if(/audit_log|schema cache|does not exist|42P01|PGRST205/i.test(m)){ setSetup(true); setRows([]); return; } setErr(String(error.message||error)); setRows([]); return; }
      setSetup(false); setRows(data||[]);
    }catch(e){ setErr(String(e.message||e)); setRows([]); }
  }
  useEffect(()=>{ setRows(null); load(lim); },[grp,lim]);
  const pill=(on,c)=>({fontFamily:"sans-serif",fontSize:12,fontWeight:700,padding:"9px 12px",minHeight:44,borderRadius:99,cursor:"pointer",border:"1px solid "+(on?c:t.border),background:on?c+"22":"transparent",color:on?t.text:t.dim2});
  const who=a=>{ const x=String(a||""); return x.includes("@")?x.split("@")[0]:x||"—"; };
  const OP={insert:["➕","Imeongezwa"],update:["✏️","Imebadilishwa"],delete:["🗑️","Imefutwa"]};
  const describe=r=>{
    if(PRES) return "";
    const sm=r.summary||{};
    if(r.op==="update"&&sm.changes) return Object.entries(sm.changes).map(([k,v])=>(CL_COL[k]||k)+": "+clVal(v[0])+" → "+clVal(v[1])).join(" · ")+(sm.more?" · +"+sm.more:"");
    if(sm.row){ const e=Object.entries(sm.row).filter(([,v])=>String(v)!==""&&String(v)!=="null").slice(0,4); return e.map(([k,v])=>(CL_COL[k]||k)+": "+clVal(v)).join(" · "); }
    return "";
  };
  return (
    <div style={{padding:"1rem"}}>
      <p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,lineHeight:1.5,margin:"0 0 10px"}}>Nani aliongeza, alibadilisha au alifuta rekodi muhimu — na lini. Mfumo wenyewe unaandika; hakuna anayeweza kufuta hapa. / Who added, changed or deleted important records, and when. The database writes this itself; nobody can edit it here.</p>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
        {CL_GROUPS.map(g=><button key={g.k} type="button" aria-pressed={grp===g.k} onClick={()=>{ setLim(100); setGrp(g.k); }} style={pill(grp===g.k,t.gold)}>{g.sw} / {g.en}</button>)}
      </div>
      {setup&&<Card style={{padding:"14px"}}><div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text,marginBottom:4}}>📋 Bado haijawashwa / Not switched on yet</div><div style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,lineHeight:1.5}}>Endesha SQL ya Mabadiliko kwenye Supabase mara moja (nimekupa kwenye ujumbe). Baada ya hapo, kila badiliko litaonekana hapa. / Run the change-log SQL once in Supabase (I gave it in chat). After that every change shows here.</div></Card>}
      {err&&<div role="alert" style={{fontFamily:"sans-serif",fontSize:12,color:t.rd,margin:"0 0 10px"}}>✗ {err}</div>}
      {rows===null&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2}}>Inapakia… / Loading…</p>}
      {rows&&!setup&&rows.length===0&&!err&&<Card style={{padding:"14px"}}><div style={{fontFamily:"sans-serif",fontSize:12.5,color:t.text,lineHeight:1.5}}>Bado hakuna mabadiliko yaliyorekodiwa hapa. / No changes recorded here yet.</div></Card>}
      {rows&&rows.map(r=>{ const o=OP[r.op]||["•",r.op]; const d=describe(r); return (
        <div key={r.id} style={{padding:"9px 0",borderTop:"1px solid "+t.border,fontFamily:"sans-serif"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
            <div style={{fontSize:12.5,fontWeight:700,color:t.text,minWidth:0,overflowWrap:"anywhere"}}><span aria-hidden="true">{o[0]}</span> {CL_TBL[r.tbl]||r.tbl} — <span>{o[1]}</span></div>
            <div style={{fontSize:10.5,color:t.text,flexShrink:0}}><DualT a={r.at} align="right"/></div>
          </div>
          <div style={{fontSize:11,color:t.dim2,margin:"2px 0"}}>na / by <b style={{color:t.text}}>{who(r.actor)}</b></div>
          {d&&<div style={{fontSize:11.5,color:t.text,lineHeight:1.5,overflowWrap:"anywhere"}}>{d}</div>}
        </div>); })}
      {rows&&rows.length>=lim&&<button type="button" onClick={()=>setLim(l=>l+100)} style={{...pill(false,t.gold),width:"100%",marginTop:10}}>⬇ Onyesha zaidi / Show more</button>}
    </div>
  );
}

function loyaltySummary145(rows,goal){
  return {cards:rows.length,ready:rows.filter(c=>Number(c.stamps||0)>=goal).length,near:rows.filter(c=>Number(c.stamps||0)===goal-1).length,redeemed:rows.reduce((a,c)=>a+Number(c.redeemed||0),0)};
}
function LoyaltyCommand145({rows,goal,status,onRefresh}){
  const {t,presenterMode}=useT();if(presenterMode)return null;
  const d=loyaltySummary145(rows||[],goal);
  return <Card style={{padding:12,marginBottom:10}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,flexWrap:"wrap"}}><b style={{fontSize:15,color:t.text}}>Zawadi / Loyalty overview</b><button onClick={onRefresh} style={{minHeight:44,background:t.bg4,border:"1px solid "+t.border,color:t.text,borderRadius:8,padding:"4px 9px"}}>Sasisha / Refresh</button></div>
    {status!=="ready"?<p style={{fontSize:12,color:t.dim}}>{status==="error"?"Rekodi hazipatikani / Records unavailable":"Inapakia / Loading"}</p>:<><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6,marginTop:8}}><ToolMetric145 label="Kadi zote / All cards" value={d.cards}/><ToolMetric145 label="Zawadi tayari / Reward ready" value={d.ready} color={t.gr}/><ToolMetric145 label="Muhuri mmoja umebaki / One stamp left" value={d.near} color={t.gold}/><ToolMetric145 label="Zawadi zilizotolewa / Rewards redeemed" value={d.redeemed}/></div><p style={{fontSize:11,color:t.dim,margin:"6px 0 0"}}>Lengo la sasa: {goal} mihuri. Kadi 40 za karibuni chini. / Current goal: {goal} stamps. Latest 40 cards below. Rewards redeemed is a lifetime count, not revenue.</p></>}
  </Card>;
}
function StampsTab(){
  const {t,presenterMode}=useT();
  const [goal,setGoal]=useState(10);
  const [reward,setReward]=useState("Kinywaji Bure / Free drink");
  const [goalIn,setGoalIn]=useState("10");
  const [usingDefault,setUsingDefault]=useState(false);
  const [phone,setPhone]=useState("");
  const [name,setName]=useState("");
  const [cur,setCur]=useState(null);          // {phone,stamps,redeemed} of the customer being served
  const [list,setList]=useState(null);        // recent cards (null = loading)
  const [err,setErr]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState(null);        // {ok,msg}
  const noteT=useRef(null);
  const flash=(ok,msg)=>{ setNote({ok,msg}); clearTimeout(noteT.current); noteT.current=setTimeout(()=>setNote(null),ok?4000:9000); };
  const inp={width:"100%",boxSizing:"border-box",padding:"10px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg||"transparent",color:t.inputColor||t.text,fontFamily:"sans-serif",fontSize:14,marginBottom:8};
  const pill=(on,c)=>({fontFamily:"sans-serif",fontSize:11,fontWeight:700,padding:"8px 12px",borderRadius:99,cursor:"pointer",border:"1px solid "+(on?c:t.border),background:on?c+"22":"transparent",color:on?c:t.dim2});
  async function sb(){ const {supabase}=await Promise.resolve(SUPA); return supabase; }
  async function load(){
    setErr("");setList(null);
    try{
      const supabase=await sb();
      const f=await supabase.from("site_flags").select("*").eq("id","main").limit(1);
      const fl=f.data?.[0];if(f.error)throw new Error(f.error.message||"Reward settings unavailable");
      const g=Number(fl?.stamp_goal),valid=Number.isInteger(g)&&g>=3&&g<=20;setUsingDefault(!valid);setGoal(valid?g:10);setGoalIn(String(valid?g:10));setReward(fl?.stamp_reward||"Kinywaji Bure / Free drink");
      const c=await hrPaged144(()=>supabase.from("stamp_cards").select("*"),["updated_at","phone"]);setList(c.reverse());
    }catch(e){ setErr(String(e.message||e)); setList([]); }
  }
  useEffect(()=>{if(!presenterMode)load();},[presenterMode]);

  const np=waPhone(phone);
  async function act(fn,args,okMsg){
    if(busy||presenterMode||list===null||err)return;setBusy(true);
    try{
      const supabase=await sb();
      const {data,error}=await supabase.rpc(fn,args);
      if(error||!data||data.ok===false||!Number.isFinite(Number(data.stamps))||!Number.isFinite(Number(data.redeemed)))throw error||new Error("Reward action not confirmed");
      setCur({phone:args.p_phone,stamps:data.stamps,redeemed:data.redeemed});
      flash(true,okMsg); await load();
    }catch(e){ const m=String(e.message||e); flash(false,/stamp_|function|schema cache|does not exist/i.test(m)?"✗ Endesha migration_stamp_card.sql kwenye Supabase kwanza / Run migration_stamp_card.sql in Supabase first":"✗ "+m); }
    setBusy(false);
  }
  const addStamp=d=>{ if(!np){ flash(false,"✗ Namba si sahihi — tarakimu 10, mfano 0712345678 / Invalid number"); return; } act("stamp_add",{p_phone:np,p_name:name.trim(),p_delta:d,p_note:d>0?"muhuri / stamp":"marekebisho / correction"},d>0?"⭐ Muhuri umewekwa / Stamp added":"↩️ Muhuri umeondolewa / Stamp removed"); };
  const redeem=()=>act("stamp_redeem",{p_phone:cur.phone},"🎁 Zawadi imetolewa / Reward given");
  async function saveSettings(){
    if(busy||presenterMode||list===null||err)return;const g=parseInt(goalIn,10); if(!(g>=3&&g<=20)){ flash(false,"✗ Mihuri iwe kati ya 3 na 20 / Goal must be 3 to 20"); return; }
    setBusy(true);
    try{ const supabase=await sb(); const {data,error}=await supabase.from("site_flags").update({stamp_goal:g,stamp_reward:reward.trim()||"Kinywaji Bure / Free drink"}).eq("id","main").select("stamp_goal,stamp_reward").maybeSingle(); if(error||!data)throw error||new Error("No settings row updated"); setGoal(data.stamp_goal);setGoalIn(String(data.stamp_goal));setReward(data.stamp_reward);setUsingDefault(false); flash(true,"✓ Imehifadhiwa / Saved"); }
    catch(e){ flash(false,"✗ Endesha migration_stamp_card.sql kwanza / Run migration_stamp_card.sql first"); }
    setBusy(false);
  }
  function pick(c){ if(busy)return;setPhone("0"+c.phone.slice(3)); setName(c.name||""); setCur({phone:c.phone,stamps:c.stamps,redeemed:c.redeemed}); window.scrollTo&&window.scrollTo({top:0,behavior:"smooth"}); }
  const ready=cur&&cur.stamps>=goal;
  const canAct=list!==null&&!err&&!busy;
  if(presenterMode)return <Card style={{padding:12}}>Kadi binafsi zimefichwa / Private loyalty cards hidden.</Card>;

  return (
    <div style={{padding:"0 0 24px"}}>
      {note&&<div role="status" style={{position:"fixed",top:58,left:12,right:12,maxWidth:520,margin:"0 auto",zIndex:300,padding:"10px 14px",borderRadius:12,background:note.ok?"#0F766E":"#B42318",color:"#fff",fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,lineHeight:1.4,boxShadow:"0 6px 22px rgba(0,0,0,0.35)",textAlign:"center"}}>{note.msg}</div>}
      <LoyaltyCommand145 rows={list} goal={goal} status={err?"error":list===null?"loading":"ready"} onRefresh={load}/>
      {usingDefault&&!err&&<p role="status" style={{fontSize:11,color:t.gold,margin:"4px 0 8px"}}>Mipango ya kawaida inatumika: mihuri 10. / Default goal of 10 is shown; no valid saved goal was found.</p>}
      <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 10px",lineHeight:1.5}}>Mteja anapoagiza, andika namba yake kisha bonyeza <b>+1 Muhuri</b>. Mteja anaona kadi yake kwenye tovuti (Zawadi) kwa kuingiza namba yake. / When a guest orders, type their number and tap <b>+1 Stamp</b>. They see their card on the website (Rewards) with their number.</p>
      {err&&<Card style={{padding:"10px 12px",marginBottom:10,borderLeft:"3px solid "+t.rd}}><p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:0,lineHeight:1.6}}>⚙️ Endesha <b>migration_stamp_card.sql</b> kwenye Supabase mara moja. / Run <b>migration_stamp_card.sql</b> once in Supabase.<br/><span style={{fontSize:10,color:t.rd}}>{err}</span></p></Card>}

      <Card fold={"st-add"} style={{padding:"12px 14px",marginBottom:12}}>
        <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8}}>⭐ WEKA MUHURI / ADD A STAMP</div>
        <input disabled={busy} value={phone} onChange={e=>{setPhone(e.target.value);setCur(null);}} inputMode="tel" placeholder="Namba ya mteja / Customer phone (07xx xxx xxx)" style={inp}/>
        <input disabled={busy} value={name} onChange={e=>setName(e.target.value)} placeholder="Jina (hiari) / Name (optional)" style={inp}/>
        <div style={{display:"flex",gap:8}}>
          <button disabled={!canAct||!np} onClick={()=>addStamp(1)} style={{flex:1,background:np?t.gold:t.border,color:np?(t.onGold||"#06132E"):t.dim2,border:"none",borderRadius:10,padding:"12px 8px",fontFamily:"sans-serif",fontWeight:800,fontSize:14,cursor:np?"pointer":"default",opacity:busy?0.6:1}}>⭐ +1 Muhuri / Stamp</button>
          <button disabled={!canAct||!np} onClick={()=>addStamp(-1)} style={{...pill(false,t.rd),opacity:np?1:0.4}}>↩️ −1</button>
        </div>
        {phone&&!np&&<div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.rd,marginTop:6}}>Tarakimu 10, mfano 0712345678 / 10 digits, e.g. 0712345678</div>}
        {cur&&(
          <div style={{marginTop:12,paddingTop:10,borderTop:"1px solid "+t.border}}>
            <div style={{fontFamily:"sans-serif",fontSize:12,color:t.text,fontWeight:700,marginBottom:6}}>📱 0{cur.phone.slice(3)} — {cur.stamps} / {goal} {cur.redeemed>0?" · 🎁 zawadi "+cur.redeemed+" zimetolewa":""}</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
              {Array.from({length:goal}).map((_,i)=>(<span key={i} style={{width:22,height:22,borderRadius:"50%",display:"inline-grid",placeItems:"center",fontSize:11,fontWeight:900,fontFamily:"sans-serif",background:i<Math.min(cur.stamps,goal)?t.gold:"transparent",color:i<Math.min(cur.stamps,goal)?"#06132E":t.dim2,border:"1.5px "+(i<Math.min(cur.stamps,goal)?"solid "+t.gold:"dashed "+t.border)}}>{i<Math.min(cur.stamps,goal)?"★":i+1}</span>))}
            </div>
            {ready&&<button disabled={!canAct} onClick={redeem} style={{marginTop:10,width:"100%",background:t.gr,color:t.onGr,border:"none",borderRadius:10,padding:"12px 8px",fontFamily:"sans-serif",fontWeight:800,fontSize:14,cursor:"pointer"}}>🎁 Toa Zawadi / Give reward: {reward}</button>}
            {!ready&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,marginTop:6}}>Bado {goal-cur.stamps} upate zawadi / {goal-cur.stamps} more to the reward</div>}
          </div>
        )}
      </Card>

      <Card fold={"st-recent"} foldDef={false} style={{padding:"12px 14px",marginBottom:12}}>
        <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8}}>🕘 WATEJA WA KARIBUNI / RECENT GUESTS</div>
        {list===null&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Inapakia… / Loading…</p>}
        {list&&list.length===0&&!err&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0}}>Bado hakuna kadi. Weka muhuri wa kwanza hapo juu. / No cards yet — add the first stamp above.</p>}
        {(list||[]).slice(0,40).map(c=>(
          <button disabled={busy} key={c.phone} onClick={()=>pick(c)} style={{display:"flex",width:"100%",alignItems:"center",gap:8,padding:"9px 0",background:"none",border:"none",borderTop:"1px solid "+t.border,cursor:"pointer",textAlign:"left"}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>{c.name?c.name+" · ":""}0{c.phone.slice(3)}</div>
              <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim}}>Zawadi zilizotolewa / Rewards given: {c.redeemed}</div>
            </div>
            <span style={{fontFamily:"sans-serif",fontSize:12,fontWeight:800,color:c.stamps>=goal?t.gr:t.gold,whiteSpace:"nowrap"}}>{c.stamps>=goal?"🎁 ":""}{c.stamps}/{goal}</span>
          </button>
        ))}
      </Card>

      <Card fold={"st-set"} foldDef={false} style={{padding:"12px 14px"}}>
        <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8}}>⚙️ MIPANGO / SETTINGS</div>
        <label style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,fontWeight:700}}>Mihuri inayohitajika / Stamps needed (3–20)</label>
        <input value={goalIn} onChange={e=>setGoalIn(e.target.value.replace(/[^0-9]/g,""))} inputMode="numeric" style={{...inp,marginTop:4}}/>
        <label style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,fontWeight:700}}>Zawadi / Reward</label>
        <input value={reward} onChange={e=>setReward(e.target.value)} maxLength={60} style={{...inp,marginTop:4}}/>
        <button disabled={busy||!!err||list===null} onClick={saveSettings} style={{...pill(true,t.gold),opacity:busy?0.6:1}}>💾 Hifadhi / Save</button>
      </Card>
    </div>
  );
}

function FestivalOfferCard(){
  const {t}=useT();
  const {customItems}=useAdmin();
  const [on,setOn]=useState(false);
  const [items,setItems]=useState([]);       // [{id,sw,en,em}]
  const [txt,setTxt]=useState("");
  const [addId,setAddId]=useState("");
  const [ready,setReady]=useState(false);
  const [setup,setSetup]=useState(true);     // false = SQL not run yet
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState(null);
  const nx=useMemo(()=>nextOffer(),[]);
  // Free gifts must be food or soft drinks (no beer or spirits)
  const choices=useMemo(()=>{
    const cm={}; (customItems||[]).forEach(c=>{cm[c.id]=c.sectionName||"";});
    const list=[];
    menu.forEach(m=>{ if(classifyItem(m.id,m.section,m.name.sw,cm)==="food"||classifyItem(m.id,m.section,m.name.sw,cm)==="soft") list.push({id:m.id,sw:m.name.sw,en:m.name.en||m.name.sw,em:m.emoji||"🎁"}); });
    (customItems||[]).forEach(c=>{ const k=classifyItem(c.id,c.section||"",c.sw,cm); if(k==="food"||k==="soft") list.push({id:c.id,sw:c.sw,en:c.en||c.sw,em:c.em||"🎁"}); });
    return list;
  },[customItems]);
  async function sb(){ const {supabase}=await Promise.resolve(SUPA); return supabase; }
  useEffect(()=>{ (async()=>{
    try{
      const supabase=await sb();
      const q=await supabase.from("site_flags").select("*").eq("id","main").maybeSingle();
      const f=q.data;
      if(q.error||!f||!("festival_free_items" in f)){ setSetup(false); }
      else if(f){ setOn(!!f.festival_offer_on); setItems(Array.isArray(f.festival_free_items)?f.festival_free_items:[]); setTxt(f.festival_offer_text||""); }
    }catch(e){ setSetup(false); }
    setReady(true);
  })(); },[]);
  async function save(nextOn,nextItems){
    if(busy||!ready||!setup)return false;
    if(nextOn&&!nextItems.length){ setNote({ok:false,msg:"✗ Chagua angalau kitu 1 cha bure kwanza / Pick at least 1 free item first"}); return false; }
    setBusy(true); let ok=false;
    try{
      const supabase=await sb();
      await ownerWrite149d(supabase);
      await confirmedRow(supabase.from("site_flags").upsert({id:"main",festival_offer_on:nextOn,festival_free_items:nextItems,festival_offer_text:txt.trim()||null,updated_at:new Date().toISOString()}));
      setOn(nextOn); setItems(nextItems); ok=true; setNote({ok:true,msg:nextOn?"✓ Ofa imewashwa / Offer is ON":"✓ Imehifadhiwa / Saved"});
    }catch(e){ setNote({ok:false,msg:"✗ "+writeMessage149d(e,"Endesha migration_festival_offer.sql kwanza / Run migration_festival_offer.sql first")}); }
    setBusy(false); setTimeout(()=>setNote(null),5000); return ok;
  }
  async function addItem(){ const c=choices.find(x=>x.id===addId); if(busy||!c||items.some(i=>i.id===c.id)||items.length>=8) return; const next=[...items,c]; if(on){if(await save(true,next))setAddId("");}else{setItems(next);setAddId("");} }
  async function removeItem(id){ if(busy)return; const next=items.filter(i=>i.id!==id); if(on)await save(next.length>0,next);else setItems(next); }
  const lab={fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold};
  const inp={width:"100%",boxSizing:"border-box",padding:"9px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.bg2||"transparent",color:t.text,fontFamily:"sans-serif",fontSize:13,marginBottom:8};
  const pill=(act,c)=>({fontFamily:"sans-serif",fontSize:11,fontWeight:700,padding:"8px 12px",borderRadius:99,cursor:"pointer",border:"1px solid "+(act?c:t.border),background:act?c+"22":"transparent",color:act?c:t.dim2});
  return (
    <Card style={{padding:"12px 14px",marginBottom:12}}>
      <div style={lab}>🎉 ZAWADI YA SIKUKUU / FESTIVAL FREE GIFT</div>
      <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"6px 0 8px",lineHeight:1.5}}>Mteja akigusa nyati wa Mshauri anaenda tab ya Zawadi, anachagua <b>kitu 1 cha bure</b> kati ya ulivyochagua hapa, kisha anamwonyesha mhudumu skrini. Inaonekana <b>siku 3 kabla</b> ya sikukuu hadi siku yake ya mwisho, na <b>tu ukiiwasha</b>. Hakuna hesabu, hakuna bei zinazobadilika — mhudumu anampa kitu hicho bure na oda yake. / Tapping Mshauri opens Rewards. The guest picks <b>1 free item</b> from your list and shows the screen to staff. It shows <b>3 days before</b> a festival through its last day, and <b>only when you switch it ON</b>. No math, no price changes — staff just give that item free with the order.</p>
      {!setup&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,margin:"0 0 8px",lineHeight:1.5}}>⚙️ Endesha <b>migration_festival_offer.sql</b> kwenye Supabase mara moja. / Run <b>migration_festival_offer.sql</b> once in Supabase.</p>}
      <div style={{fontFamily:"sans-serif",fontSize:12,color:t.text,margin:"0 0 10px",lineHeight:1.5}}>
        {nx?<>📅 Sikukuu inayofuata / Next: <b>{nx.f.hat} {nx.f.sw}</b> — {nx.now?"inaonekana sasa hadi / showing now until "+fmtDay(nx.to):"inaanza / starts "+fmtDay(nx.from)+" → "+fmtDay(nx.to)}</>:"Hakuna sikukuu karibu. / No festival soon."}
      </div>
      <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,color:t.gold,marginBottom:4}}>🎁 VITU VYA BURE (hadi 8) / FREE ITEMS (up to 8)</div>
      {items.length===0&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"0 0 8px"}}>Bado hujachagua. / None picked yet.</p>}
      {items.map(i=>(
        <div key={i.id} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",borderTop:"1px solid "+t.border}}>
          <span style={{fontSize:18}}>{i.em||"🎁"}</span>
          <span style={{flex:1,minWidth:0,fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>{i.sw}</span>
          <button disabled={busy} onClick={()=>removeItem(i.id)} style={pill(false,t.rd)} aria-label="Ondoa / Remove">✕</button>
        </div>))}
      <div style={{display:"flex",gap:6,margin:"8px 0"}}>
        <select value={addId} onChange={e=>setAddId(e.target.value)} style={{...inp,marginBottom:0,flex:1}}>
          <option value="">➕ Ongeza kitu cha bure / Add a free item…</option>
          {choices.filter(c=>!items.some(i=>i.id===c.id)).map(c=><option key={c.id} value={c.id}>{c.em} {c.sw}</option>)}
        </select>
        <button onClick={addItem} disabled={busy||!addId||items.length>=8} style={{...pill(!!addId,t.gr),opacity:addId?1:0.5}}>OK</button>
      </div>
      <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim,margin:"0 0 8px"}}>Chakula na vinywaji visivyo na pombe tu. / Food and non-alcoholic drinks only.</p>
      <input style={inp} maxLength={120} placeholder="Ujumbe wa hiari / Optional message (e.g. Heri ya Uhuru! Chagua kimoja, bure)" value={txt} onChange={e=>setTxt(e.target.value)}/>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
        <button disabled={!ready||!setup||busy} onClick={()=>save(!on,items)} style={{...pill(on,on?t.gr:t.rd),opacity:ready?1:0.5}}>{on?"🟢 IMEWASHWA / ON — bonyeza kuzima":"⚪ IMEZIMWA / OFF — bonyeza kuwasha"}</button>
        {(on||items.length>0)&&<button disabled={busy||!ready||!setup} onClick={()=>save(on,items)} style={pill(false,t.bl)}>💾 Hifadhi / Save</button>}
      </div>
      {note&&<div role="status" style={{fontFamily:"sans-serif",fontSize:11.5,fontWeight:700,marginTop:8,color:note.ok?t.gr:t.rd}}>{note.msg}</div>}
    </Card>
  );
}

/* ═══ DELIVERY (boda boda) — zones + fixed fees + rider list ═══ */
const RIDERS_KEY="jiko-riders";
// Owner control of customer-site festival decorations: automatic by calendar, off, or a list of festivals kept on (each with its own end date) on top of the automatic ones
function FestivalDecorCard(){
  const {t}=useT();
  const [mode,setMode]=useState("auto");
  const [list,setList]=useState([]);
  const [addId,setAddId]=useState("uhuru");
  const [until,setUntil]=useState("");
  const [saved,setSaved]=useState({mode:"auto",list:[]});
  const [setup,setSetup]=useState(true);
  const [loaded,setLoaded]=useState(false);
  const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState(null);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  useEffect(()=>{ (async()=>{
    try{
      const {supabase}=await Promise.resolve(SUPA);
      const q=await supabase.from("site_flags").select("*").eq("id","main").maybeSingle();
      if(q.error||!q.data||!("festival_list" in q.data)){ setSetup(false); return; }
      const d=q.data||{};
      let m=d.festival_mode||"auto"; let l=Array.isArray(d.festival_list)?d.festival_list.filter(x=>x&&x.id):[];
      if(m!=="auto"&&m!=="off"&&m!=="on"){ l=[{id:m,until:d.festival_until||null},...l]; m="on"; }
      setMode(m); setList(l); setSaved({mode:m,list:l});setLoaded(true);
    }catch(e){ setSetup(false); }
  })(); },[]);
  function flash(ok,m){ setMsg({ok,m}); setTimeout(()=>setMsg(null),5000); }
  async function save(){
    if(busy||!loaded||!setup)return;
    setBusy(true);
    try{
      const {supabase}=await Promise.resolve(SUPA);
      await ownerWrite149d(supabase);
      await confirmedRow(supabase.from("site_flags").upsert({id:"main",festival_mode:mode,festival_list:list,festival_until:null,updated_at:new Date().toISOString()}));
      setSaved({mode,list}); setSetup(true); flash(true,"✓ Imehifadhiwa / Saved");
    }catch(e){ flash(false,"✗ "+writeMessage149d(e,"Endesha SQL ya sikukuu kwanza / Run the festival SQL first")); }
    setBusy(false);
  }
  function plus(days){ const d=new Date(darISO()+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+days); setUntil(d.toISOString().slice(0,10)); }
  function add(){ if(list.length>=4||list.some(x=>x.id===addId)) return; setList([...list,{id:addId,until:until||null}]); setUntil(""); }
  const nameOf=id=>{ const f=FESTIVALS.find(x=>x.id===id); return f?f.hat+" "+f.sw+" / "+f.en:id; };
  const nowList=decorList(saved);
  const nowTxt=nowList.length?nowList.map(f=>(f.hat||"🎉")+" "+f.sw+" / "+f.en).join("  +  "):(saved.mode==="off"?"Hakuna mapambo (umezima) / No decorations (switched off)":"Hakuna mapambo sasa (hakuna sikukuu karibu) / None right now (no festival near)");
  const lab={fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold};
  const inp={width:"100%",boxSizing:"border-box",padding:"9px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,fontFamily:"sans-serif",fontSize:13};
  const pill=(act,c)=>({fontFamily:"sans-serif",fontSize:12,fontWeight:700,padding:"9px 12px",borderRadius:99,cursor:"pointer",border:"1px solid "+(act?c:t.border),background:act?c+"22":"transparent",color:act?t.text:t.dim2});
  const dirty=!(mode===saved.mode&&same(list,saved.list));
  return (
    <Card style={{padding:"12px 14px",marginBottom:12}}>
      <div style={lab}>🎉 MAPAMBO YA SIKUKUU / FESTIVAL DECORATIONS</div>
      <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"6px 0 8px",lineHeight:1.5}}>Kawaida ni <b>otomatiki</b> (siku 3 kabla ya sikukuu). Unaweza pia kuwasha sikukuu <b>zaidi ya moja</b> kwa wakati mmoja, kila moja na tarehe yake ya mwisho. / Normally <b>automatic</b> (3 days before a festival). You can also keep <b>more than one</b> festival on at once, each with its own end date.</p>
      <div style={{fontFamily:"sans-serif",fontSize:12,color:t.text,background:t.inputBg,border:"1px solid "+t.border,borderRadius:8,padding:"8px 10px",marginBottom:8,overflowWrap:"anywhere"}}><b>Sasa tovuti inaonyesha / Site shows now:</b><br/>{nowTxt}</div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>
        <button onClick={()=>setMode("auto")} aria-pressed={mode==="auto"} style={pill(mode==="auto","#1EB53A")}>🔄 Otomatiki / Auto</button>
        <button onClick={()=>setMode("off")} aria-pressed={mode==="off"} style={pill(mode==="off","#C0392B")}>🚫 Zima / Off</button>
        <button onClick={()=>setMode("on")} aria-pressed={mode==="on"} style={pill(mode==="on","#B8860B")}>✨ Washa / On</button>
      </div>
      {mode==="on"&&<div style={{marginBottom:8}}>
        <div style={{...lab,marginBottom:4}}>ZILIZOWASHWA / SWITCHED ON</div>
        {list.length===0&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"0 0 6px"}}>Hakuna bado. Ongeza hapa chini. / None yet. Add one below.</p>}
        {list.map(x=><div key={x.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,border:"1px solid "+t.border,borderRadius:8,padding:"7px 10px",marginBottom:6,fontFamily:"sans-serif",fontSize:12,color:t.text}}>
          <span style={{overflowWrap:"anywhere"}}>{nameOf(x.id)}<br/><span style={{color:t.dim,fontSize:11}}>{x.until?"mpaka / until "+x.until:"mpaka uzime / until switched off"}</span></span>
          <button aria-label={"Ondoa / Remove "+x.id} onClick={()=>setList(list.filter(y=>y.id!==x.id))} style={{background:"none",border:"1px solid "+t.border,borderRadius:8,color:t.text,fontSize:14,cursor:"pointer",padding:"4px 10px"}}>✕</button>
        </div>)}
        {list.length<4&&<div style={{marginTop:8,paddingTop:8,borderTop:"1px solid "+t.border}}>
          <label htmlFor="fd-pick" style={{...lab,display:"block",marginBottom:4}}>ONGEZA SIKUKUU / ADD FESTIVAL</label>
          <select id="fd-pick" value={addId} onChange={e=>setAddId(e.target.value)} style={inp}>{FESTIVALS.filter(f=>!list.some(x=>x.id===f.id)).map(f=><option key={f.id} value={f.id}>{f.hat} {f.sw} / {f.en}</option>)}</select>
          <label htmlFor="fd-until" style={{...lab,display:"block",margin:"8px 0 4px"}}>MPAKA TAREHE (si lazima) / UNTIL (optional)</label>
          <input id="fd-until" type="date" value={until} onChange={e=>setUntil(e.target.value)} style={inp}/>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6}}>
            {[[1,"Kesho / Tomorrow"],[3,"Siku 3 / 3 days"],[7,"Wiki 1 / 1 week"],[14,"Wiki 2 / 2 weeks"],[21,"Wiki 3 / 3 weeks"]].map(([d,l])=><button key={d} onClick={()=>plus(d)} style={pill(false,t.gold)}>{l}</button>)}
            <button onClick={()=>setUntil("")} style={pill(!until,t.gold)}>Mpaka nizime / Until I switch off</button>
          </div>
          <button onClick={add} style={{...pill(true,"#1EB53A"),width:"100%",marginTop:8}}>➕ Ongeza / Add</button>
          <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim,margin:"6px 0 0",lineHeight:1.5}}>Hadi 4. Tarehe ikipita, sikukuu hiyo inaondoka yenyewe. Sikukuu zinazokaribia kwa kalenda (siku 3 kabla) zinaongezeka zenyewe. Hadi 3 zinaonyeshwa pamoja. / Up to 4. After its date a festival leaves by itself. Festivals coming up on the calendar are added automatically. Up to 3 show together.</p>
        </div>}
      </div>}
      <button onClick={save} disabled={busy||!loaded||!setup||!dirty} style={{width:"100%",padding:"11px",borderRadius:10,border:"none",background:dirty?t.gold:t.border,color:dirty?t.onGold:t.dim2,fontFamily:"sans-serif",fontWeight:800,fontSize:13,cursor:dirty?"pointer":"default"}}>{busy?"…":dirty?"💾 Hifadhi / Save":"✓ Imehifadhiwa / Saved"}</button>
      {msg&&<div role="status" style={{marginTop:8,fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:msg.ok?"#1EB53A":"#C0392B"}}>{msg.m}</div>}
      {!setup&&<div style={{marginTop:8,fontFamily:"sans-serif",fontSize:11.5,color:t.text,background:t.inputBg,border:"1px solid "+t.border,borderRadius:8,padding:"8px 10px",lineHeight:1.5}}>⚠️ Hatua moja ya mara moja: endesha SQL ya sikukuu kwenye Supabase. / One-time step: run the festival SQL in Supabase.</div>}
    </Card>
  );
}

function DeliveryCard(){
  const {t}=useT();
  const [localPrice,setLocalPrice]=useState("1000");const [localSetup,setLocalSetup]=useState(false);
  const [on,setOn]=useState(true);
  const [zones,setZones]=useState([]);
  const [ridersReady,setRidersReady]=useState(false);
  const [riders,setRiders]=useState(()=>{try{const r=JSON.parse(localStorage.getItem(RIDERS_KEY)||"[]");return Array.isArray(r)?r:[];}catch(e){return [];}});
  const [note,setNote]=useState("");
  const [ready,setReady]=useState(false);
  const [setup,setSetup]=useState(true);
  const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState(null);
  const [zn,setZn]=useState(""); const [zf,setZf]=useState("");
  const [rn,setRn]=useState(""); const [rp,setRp]=useState("");
  async function sb(){ const {supabase}=await Promise.resolve(SUPA); return supabase; }
  useEffect(()=>{ (async()=>{
    try{
      const supabase=await sb();
      const q=await supabase.from("site_flags").select("*").eq("id","main").maybeSingle();
      const f=q.data;
      if(q.error||!f||!("delivery_zones" in f)) setSetup(false);
      else if(f){ setLocalSetup("local_delivery_fee" in f);setLocalPrice(String(f.local_delivery_fee??1000));setOn(f.delivery_on!==false); setZones(Array.isArray(f.delivery_zones)?f.delivery_zones:[]); setNote(f.delivery_note||""); }
      const b=await supabase.from("business_settings").select("delivery_riders").eq("id","main").maybeSingle();
      if(!b.error&&b.data&&"delivery_riders" in b.data){ const list=Array.isArray(b.data.delivery_riders)?b.data.delivery_riders:[];setRiders(list);setRidersReady(true); try{localStorage.setItem(RIDERS_KEY,JSON.stringify(list));}catch(e){} }
    }catch(e){ setSetup(false); }
    setReady(true);
  })(); },[]);
  function flash(ok,m){ setMsg({ok,m}); setTimeout(()=>setMsg(null),5000); }
  async function saveSite(nextOn,nextZones,nextNote){
    if(busy||!ready||!setup)return false;
    setBusy(true);
    try{
      const supabase=await sb();
      const clean=nextZones.map(z=>({name:String(z.name).trim().slice(0,60),fee:Math.max(0,Math.round(Number(z.fee)||0))})).filter(z=>z.name).slice(0,12);
      await ownerWrite149d(supabase);
      await confirmedRow(supabase.from("site_flags").upsert({id:"main",delivery_on:nextOn,delivery_zones:clean,delivery_note:(nextNote||"").trim().slice(0,160)||null,updated_at:new Date().toISOString()}));
      setOn(nextOn); setZones(clean); setSetup(true); flash(true,"✓ Imehifadhiwa / Saved"); return true;
    }catch(e){ flash(false,"✗ "+writeMessage149d(e,"Endesha migration_delivery.sql kwanza / Run migration_delivery.sql first")); return false; }
    finally{setBusy(false);}
  }
  async function saveLocal(){setBusy(true);try{const supabase=await sb();const {data:owner,error:authError}=await supabase.rpc("is_admin");if(authError||owner!==true)throw new Error("Owner permission not verified");const {data,error}=await supabase.from("site_flags").update({local_delivery_fee:Number(localPrice)}).eq("id","main").select("id").maybeSingle();if(error||!data)throw error||new Error("No row updated");flash(true,"✓ Ada imehifadhiwa / Fee saved");}catch(e){flash(false,e.message)}finally{setBusy(false)}}
  async function saveRiders(next){
    if(busy||!ridersReady){flash(false,"Orodha haijathibitishwa / Rider list unavailable — reload");return false;}setBusy(true);
    try{const supabase=await sb();await ownerWrite149d(supabase);
      await confirmedRow(supabase.from("business_settings").update({delivery_riders:next}).eq("id","main"));
      setRiders(next);try{localStorage.setItem(RIDERS_KEY,JSON.stringify(next));}catch(e){}
      flash(true,"✓ Madereva wamehifadhiwa / Riders saved");return true;
    }catch(e){flash(false,"✗ "+writeMessage149d(e,"Endesha migration_delivery.sql kwanza / Run migration_delivery.sql first"));return false;}
    finally{setBusy(false);}
  }
  async function addZone(){ const name=zn.trim(); const fee=Math.round(Number(zf)); if(busy||!name||!Number.isSafeInteger(fee)||fee<0||fee>2147483647||zf==="") return; if(zones.some(z=>z.name.toLowerCase()===name.toLowerCase())||zones.length>=12) return; const next=[...zones,{name,fee}]; if(await saveSite(on,next,note)){setZn("");setZf("");} }
  function delZone(n){ saveSite(on,zones.filter(z=>z.name!==n),note); }
  async function addRider(){ const name=rn.trim(); const ph=waPhone(rp); if(busy||!name||!ph||riders.length>=6||riders.some(r=>r.phone===ph)) return; if(await saveRiders([...riders,{name,phone:ph}])){setRn("");setRp("");} }
  function delRider(ph){ saveRiders(riders.filter(r=>r.phone!==ph)); }
  const lab={fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold};
  const inp={width:"100%",boxSizing:"border-box",padding:"9px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,fontFamily:"sans-serif",fontSize:13};
  const pill=(act,c)=>({fontFamily:"sans-serif",fontSize:11,fontWeight:700,padding:"8px 12px",borderRadius:99,cursor:"pointer",border:"1px solid "+(act?c:t.border),background:act?c+"22":"transparent",color:act?c:t.dim2});
  return (
    <Card style={{padding:"12px 14px",marginBottom:12}}>
      <div style={lab}>🛵 KULETA CHAKULA (BODA BODA) / DELIVERY</div>
      <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"6px 0 8px",lineHeight:1.5}}>Mteja anachagua eneo, anaona ada maalum, na <b>anamlipa dereva moja kwa moja</b> (si mapato ya mgahawa). Ukimaliza kupika, gusa 🛵 kwenye agizo kumwita dereva WhatsApp. / Customer picks an area, sees a fixed fee and <b>pays the rider directly</b>. When food is ready, tap 🛵 on the order to call a rider on WhatsApp.</p>
      {!setup&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,margin:"0 0 8px",lineHeight:1.5}}>⚙️ Endesha <b>migration_delivery.sql</b> kwenye Supabase mara moja. / Run <b>migration_delivery.sql</b> once in Supabase.</p>}
      <button disabled={!ready||!setup||busy} onClick={()=>saveSite(!on,zones,note)} style={{...pill(on,on?t.gr:t.rd),marginBottom:10,opacity:ready?1:0.5}}>{on?"🟢 KULETA IMEWASHWA / ON — bonyeza kuzima":"⚪ KULETA IMEZIMWA / OFF — bonyeza kuwasha"}</button>

      <div style={{padding:10,border:"1px solid "+t.border,borderRadius:10,marginBottom:12}}><b style={{fontSize:12,color:t.gold}}>Ndani ya mita 100 / Within 100 m</b><p style={{fontSize:11,color:t.dim}}>Ada inaweza kubadilika / Fee subject to confirmation.</p><input aria-label="Local delivery fee" style={inp} inputMode="numeric" value={localPrice} onChange={e=>setLocalPrice(e.target.value.replace(/[^0-9]/g,"").slice(0,6))}/><button disabled={!localSetup||busy||localPrice===""||Number(localPrice)>100000} onClick={saveLocal} style={{...pill(true,t.gr),marginTop:6}}>Hifadhi ada / Save fee</button>{!localSetup&&<p style={{fontSize:11,color:t.rd}}>Run V149 SQL first.</p>}</div>
      <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,color:t.gold,marginBottom:4}}>📍 MAENEO NA ADA / AREAS AND FEES (hadi 12)</div>
      {zones.length===0&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"0 0 8px"}}>Hakuna eneo bado — mteja ataandika mahali tu, mtakubaliana ada kwa simu. / No areas yet — customer just types an address and you agree the fee by phone.</p>}
      {zones.map(z=>(
        <div key={z.name} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",borderTop:"1px solid "+t.border}}>
          <span style={{flex:1,minWidth:0,fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>{z.name}</span>
          <span style={{fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:t.gold}}>{fmt(z.fee)}</span>
          <button disabled={busy||!ready||!setup} onClick={()=>delZone(z.name)} style={pill(false,t.rd)} aria-label={"Ondoa / Remove "+z.name}>✕</button>
        </div>))}
      <div style={{display:"flex",gap:6,margin:"8px 0"}}>
        <input style={{...inp,flex:2}} value={zn} maxLength={60} placeholder="Eneo / Area (mf. Goba hadi km 2)" onChange={e=>setZn(e.target.value)} aria-label="Jina la eneo / Area name"/>
        <input style={{...inp,flex:1,minWidth:0}} value={zf} inputMode="numeric" placeholder="Ada TZS" onChange={e=>setZf(e.target.value.replace(/[^0-9]/g,""))} aria-label="Ada ya kuleta TZS / Delivery fee TZS"/>
        <button onClick={addZone} disabled={busy||!ready||!setup||!zn.trim()||zf===""} style={{...pill(!!zn.trim()&&zf!=="",t.gr),opacity:zn.trim()&&zf!==""?1:0.5}}>OK</button>
      </div>
      <input style={{...inp,marginBottom:8}} maxLength={160} value={note} placeholder="Ujumbe kwa mteja (hiari) / Message to customer (optional)" onChange={e=>setNote(e.target.value)} aria-label="Ujumbe wa kuleta / Delivery message"/>
      <button disabled={busy||!ready||!setup} onClick={()=>saveSite(on,zones,note)} style={pill(false,t.bl)}>💾 Hifadhi ujumbe / Save message</button>

      <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,color:t.gold,margin:"14px 0 4px"}}>🏍️ MADEREVA WA BODA BODA (hadi 6) / YOUR BODA RIDERS</div>
      {!ridersReady&&<p role="status" style={{fontSize:11,color:t.rd}}>Orodha haijathibitishwa / Rider list unavailable — reload.</p>}
      {riders.length===0&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"0 0 8px"}}>Ongeza dereva 3–5 wanaosubiri karibu na mgahawa. / Add 3–5 riders who wait near the restaurant.</p>}
      {riders.map(r=>(
        <div key={r.phone} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",borderTop:"1px solid "+t.border}}>
          <span style={{flex:1,minWidth:0,fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>🏍️ {r.name}</span>
          <span style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim2}}>{r.phone}</span>
          <button disabled={busy||!ridersReady} onClick={()=>delRider(r.phone)} style={pill(false,t.rd)} aria-label={"Ondoa / Remove "+r.name}>✕</button>
        </div>))}
      <div style={{display:"flex",gap:6,margin:"8px 0 0"}}>
        <input style={{...inp,flex:1,minWidth:0}} value={rn} maxLength={40} placeholder="Jina / Name" onChange={e=>setRn(e.target.value)} aria-label="Jina la dereva / Rider name"/>
        <input style={{...inp,flex:1,minWidth:0}} value={rp} inputMode="tel" placeholder="WhatsApp 07…" onChange={e=>setRp(e.target.value)} aria-label="Simu ya dereva / Rider phone"/>
        <button onClick={addRider} disabled={busy||!ridersReady||!rn.trim()||!waPhone(rp)||riders.length>=6} style={{...pill(!!rn.trim()&&!!waPhone(rp),t.gr),opacity:rn.trim()&&waPhone(rp)?1:0.5}}>OK</button>
      </div>
      {msg&&<div role="status" style={{fontFamily:"sans-serif",fontSize:11.5,fontWeight:700,marginTop:8,color:msg.ok?t.gr:t.rd}}>{msg.m}</div>}
    </Card>
  );
}

function storefrontSummary145(favs,offers){
  return {visible:favs.filter(f=>!f.hidden).length,hidden:favs.filter(f=>!!f.hidden).length,pinned:favs.filter(f=>f.pinned&&!f.hidden).length,active:offers.filter(o=>!!o.active).length,inactive:offers.filter(o=>!o.active).length};
}
function StorefrontControl145({favs,offers,error,onRefresh}){
  const {t}=useT();const d=storefrontSummary145(favs||[],offers||[]);
  return <Card style={{padding:12,marginBottom:10}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:6,flexWrap:"wrap"}}><b style={{fontSize:15,color:t.text}}>Hali ya tovuti / Publishing status</b><button onClick={onRefresh} style={{minHeight:44,background:t.bg4,border:"1px solid "+t.border,color:t.text,borderRadius:8,padding:"4px 9px"}}>Sasisha / Refresh</button></div>
  {error||!favs||!offers?<p style={{fontSize:12,color:t.dim}}>{error?"Rekodi hazipatikani / Records unavailable":"Inapakia / Loading"}</p>:<><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6,marginTop:8}}><ToolMetric145 label="Vipendwa vinavyoonekana / Visible favorites" value={d.visible}/><ToolMetric145 label="Vilivyofichwa / Hidden favorites" value={d.hidden}/><ToolMetric145 label="Vilivyobandikwa na kuonekana / Visible pinned" value={d.pinned}/><ToolMetric145 label="Ofa hai / Active offers" value={d.active} color={t.gr}/></div><p style={{fontSize:11,color:t.dim,margin:"6px 0 0"}}>{d.inactive} ofa zimezimwa / Inactive offers. Hali ya rekodi, si ukaguzi wa tovuti hai. / Recorded publishing settings, not a live website inspection.</p></>}
  </Card>;
}
function StorefrontTab(){
  const {t}=useT();
  const {customItems}=useAdmin();
  const [favs,setFavs]=useState(null);       // null = loading
  const [offers,setOffers]=useState(null);
  const [err,setErr]=useState("");
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(null);       // {n,at} after a successful refresh
  const [editing,setEditing]=useState(null); // offer object (id may be "new")
  const [addId,setAddId]=useState("");
  const byId=useMemo(()=>Object.fromEntries(menu.map(m=>[m.id,m])),[]);
  const cmap=useMemo(()=>{const m={};(customItems||[]).forEach(c=>{m[c.id]=c.sectionName||"";});return m;},[customItems]);
  // everything the owner can feature: meals + drinks from the menu and from Msimamizi's custom items
  const addInfo=useMemo(()=>{
    const o={};
    menu.forEach(m=>{ const k=FAV_SECTIONS.includes(m.section)?"food":classifyItem(m.id,m.section,m.name.sw,{}); if(k!=="food"||FAV_SECTIONS.includes(m.section)) o[m.id]={kind:k,label:m.name.sw}; });
    (customItems||[]).forEach(c=>{ const k=classifyItem(c.id,c.section||"",c.sw,cmap); if(k!=="food") o[c.id]={kind:k,label:c.sw||c.id}; });
    return o;
  },[customItems,cmap]);

  async function sb(){ const {supabase}=await Promise.resolve(SUPA); return supabase; }
  async function load(){
    setErr("");setFavs(null);setOffers(null);
    try{
      const supabase=await sb();
      const [f,o]=await Promise.all([hrPaged144(()=>supabase.from("popular_dishes").select("*"),["menu_id"]),hrPaged144(()=>supabase.from("site_offers").select("*"),["sort","id"])]);
      setFavs(f.sort((a,b)=>(b.pinned-a.pinned)||(a.rank-b.rank)));setOffers(o);
    }catch(e){ setErr(String(e.message||e)); setFavs([]); setOffers([]); }
  }
  useEffect(()=>{ load(); },[]);

  async function refreshFavs(){
    setBusy(true); setDone(null);
    const t0=Date.now();
    let r;
    try{const end=today(),d=new Date(end+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-16);const rows=await pagedFinanceRows("sales","sale_date",dateStrET(d),end);r=await syncFavorites(rows,customItems);}catch(e){r={ok:false,why:String(e.message||e)};}
    await load();if(!r.ok)setErr(r.why);else if(r.noKind)setErr("kind");
    const wait=700-(Date.now()-t0); if(wait>0) await new Promise(res=>setTimeout(res,wait));   // so the tap always feels like it did something
    setBusy(false);
    if(r.ok&&!r.noKind){ const at=new Date().toLocaleTimeString("en-US",{timeZone:BIZ_TZ,hour:"numeric",minute:"2-digit"}); setDone({n:r.n,at}); setTimeout(()=>setDone(null),8000); }
  }
  async function patchFav(id,patch){
    if(busy)return;setBusy(true);try{const supabase=await sb();await ownerWrite149d(supabase);await confirmedRow(supabase.from("popular_dishes").update({...patch,updated_at:new Date().toISOString()}).eq("menu_id",id));await load();}catch(e){setErr(String(e.message||e));}finally{setBusy(false);}
  }
  async function addFav(){
    if(busy||!addId||!addInfo[addId]) return;setBusy(true);
    try{ const supabase=await sb(); const rec={menu_id:addId,label:addInfo[addId].label,rank:50,units:0,pinned:true,hidden:false,kind:addInfo[addId].kind,updated_at:new Date().toISOString()};
      await ownerWrite149d(supabase);
      let {data,error}=await supabase.from("popular_dishes").upsert(rec,{onConflict:"menu_id"}).select("menu_id").maybeSingle();
      if(error&&/kind/i.test(error.message||"")){ if(rec.kind==="food"){ const {kind,...r2}=rec; ({data,error}=await supabase.from("popular_dishes").upsert(r2,{onConflict:"menu_id"}).select("menu_id").maybeSingle()); } else { setErr("kind"); return; } }
      if(error||!data)throw error||new Error("Write not confirmed");setAddId("");await load();}catch(e){setErr(String(e.message||e));}finally{setBusy(false);}
  }
  async function saveOffer(){
    const o=editing; if(busy||!o||!o.title.trim()) return;setBusy(true);
    const rec={title:o.title.trim().slice(0,120),body:(o.body||"").slice(0,400),price_text:(o.price_text||"").slice(0,40),badge:(o.badge||"").slice(0,24),active:!!o.active,sort:parseInt(o.sort,10)||0};
    try{ const supabase=await sb();
      await ownerWrite149d(supabase);
      await confirmedRow(o.id==="new"?supabase.from("site_offers").insert(rec):supabase.from("site_offers").update(rec).eq("id",o.id));setEditing(null);await load();
    }catch(e){setErr(String(e.message||e));}finally{setBusy(false);}
  }
  async function toggleOffer(o){if(busy)return;setBusy(true);try{const supabase=await sb();await ownerWrite149d(supabase);await confirmedRow(supabase.from("site_offers").update({active:!o.active}).eq("id",o.id));await load();}catch(e){setErr(String(e.message||e));}finally{setBusy(false);} }
  async function delOffer(o){ if(busy||!window.confirm("Futa ofa hii? / Delete this offer?")) return;setBusy(true);try{const supabase=await sb();await ownerWrite149d(supabase);await confirmedRow(supabase.from("site_offers").delete().eq("id",o.id));await load();}catch(e){setErr(String(e.message||e));}finally{setBusy(false);} }

  const lab={fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold};
  const inp={width:"100%",boxSizing:"border-box",padding:"9px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.bg2||"transparent",color:t.text,fontFamily:"sans-serif",fontSize:13,marginBottom:8};
  const pill=(on,c)=>({fontFamily:"sans-serif",fontSize:10,fontWeight:700,padding:"6px 10px",borderRadius:99,cursor:"pointer",border:"1px solid "+(on?c:t.border),background:on?c+"22":"transparent",color:on?c:t.dim2});

  return (
    <div style={{padding:"1rem"}}>
      <ShieldBanner sw="Tovuti Yetu" en="Website storefront"/>
      <FocusDeck title="Tovuti / Website">
        <FocusPanel key="design" sw="Muonekano" en="Design" icon="ti-layout-dashboard">
      <StorefrontDesigner renderPhotoPicker={props=><PhotoPicker {...props} t={DARK}/>}/>
      <StorefrontControl145 favs={favs} offers={offers} error={err} onRefresh={load}/>
        </FocusPanel>
        <FocusPanel key="favorites" sw="Vipendwa" en="Best sellers" icon="ti-star">
      <Card fold={"sf-fav"} style={{padding:"12px 14px",marginBottom:12}}>
        <div style={lab}>🔥 VIPENDWA VYA WATEJA / WEBSITE FAVORITES</div>
        <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,margin:"6px 0 10px",lineHeight:1.5}}>Bonyeza Sahihisha sasa kuchapisha vipendwa kutoka rekodi za siku 17 (leo na siku 16 zilizopita). Hakuna uchapishaji wa moja kwa moja wakati wa kuingia. / Tap Refresh now to publish favorites using 17 calendar days (today plus 16 prior days). Nothing is published automatically on sign-in. Pin to keep on top, hide to remove.</p>
        {favs===null&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim}}>…</p>}
        {favs&&favs.length===0&&!err&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim}}>Bado hakuna — bonyeza "Sahihisha sasa". / None yet — tap "Refresh now".</p>}
        {[{kind:"food",l:"🍛 Chakula / Food"},...FAV_KINDS].map(G=>{
          const rows=(favs||[]).filter(f=>(f.kind||"food")===G.kind); if(!rows.length) return null;
          return (<div key={G.kind} style={{marginTop:8}}>
            <div style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:800,color:t.gold,margin:"6px 0 2px"}}>{G.l}</div>
            {rows.map(f=>{ const m=byId[f.menu_id]; const nm=m?m.name.sw:((customItems||[]).find(c=>c.id===f.menu_id)||{}).sw||f.label; return (
          <div key={f.menu_id} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderTop:"1px solid "+t.border,opacity:f.hidden?0.5:1}}>
            <div style={{minWidth:0,flex:1}}>
              <div style={{fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>{f.pinned?"📌 ":""}{nm}</div>
              <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim}}>{f.units>0?"#"+f.rank+" · "+f.units+" zimeuzwa / sold":"Imebandikwa / Pinned"}{f.hidden?" · IMEFICHWA / HIDDEN":""}</div>
            </div>
            <button onClick={()=>patchFav(f.menu_id,{pinned:!f.pinned})} style={pill(f.pinned,t.gold)}>📌</button>
            <button onClick={()=>patchFav(f.menu_id,{hidden:!f.hidden})} style={pill(f.hidden,t.rd)}>{f.hidden?"Onyesha":"Ficha"}</button>
          </div>); })}
          </div>); })}
        <div style={{display:"flex",gap:6,marginTop:10}}>
          <select value={addId} onChange={e=>setAddId(e.target.value)} style={{...inp,marginBottom:0,flex:1}}>
            <option value="">➕ Ongeza kipendwa / Add a favorite…</option>
            {Object.entries(addInfo).filter(([id])=>!(favs||[]).some(f=>f.menu_id===id)).map(([id,v])=><option key={id} value={id}>{({food:"🍛",soft:"🥤",beer:"🍺",spirits:"🥃"})[v.kind]} {v.label}</option>)}
          </select>
          <button onClick={addFav} disabled={busy||!addId} style={{...pill(!!addId,t.gr),opacity:addId?1:0.5}}>OK</button>
        </div>
        <button onClick={refreshFavs} disabled={busy} style={{...pill(!!done,done?t.gr:t.gold),marginTop:10,opacity:busy?0.7:1,transition:"all .2s"}}>
          {busy?"⏳ Inasahihisha… / Updating…":done?"✅ Imesahihishwa "+done.at+" · "+done.n+" vitu / Updated":"🔄 Sahihisha sasa / Refresh now"}
        </button>
        {done&&<p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.gr,margin:"6px 0 0"}}>Rekodi zimeandikwa; hakiki tovuti yenyewe. / Records updated; verify the public website separately.</p>}
      </Card>
        </FocusPanel>
        <FocusPanel key="offers" sw="Ofa" en="Offers & events" icon="ti-gift">
      <FestivalOfferCard/>
      <FestivalDecorCard/>
      <Card fold={"sf-offers"} foldDef={false} style={{padding:"12px 14px"}}>
        <div style={lab}>🎁 OFA ZA SASA / CURRENT OFFERS (tab ya Zawadi)</div>
        {offers===null&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim}}>…</p>}
        {offers&&offers.length===0&&!err&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim,margin:"8px 0"}}>Hakuna ofa bado. / No offers yet.</p>}
        {(offers||[]).map(o=>(
          <div key={o.id} style={{padding:"10px 0",borderTop:"1px solid "+t.border,opacity:o.active?1:0.55}}>
            <div style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>{o.badge&&<span style={{fontFamily:"sans-serif",fontSize:9,background:"#0F766E",color:"#fff",padding:"2px 6px",borderRadius:5,marginRight:6}}>{o.badge}</span>}{o.title}</div>
            {o.body&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,marginTop:2,whiteSpace:"pre-line"}}>{o.body}</div>}
            {o.price_text&&<div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.gold,marginTop:2}}>{o.price_text}</div>}
            <div style={{display:"flex",gap:6,marginTop:8,flexWrap:"wrap"}}>
              <button onClick={()=>toggleOffer(o)} style={pill(o.active,t.gr)}>{o.active?"🟢 Inaonekana / Visible":"⚪ Imefichwa / Hidden"}</button>
              <button onClick={()=>setEditing({...o})} style={pill(false,t.bl)}>✏️ Hariri</button>
              <button onClick={()=>delOffer(o)} style={pill(false,t.rd)}>🗑</button>
            </div>
          </div>))}
        {!editing&&<button onClick={()=>setEditing({id:"new",title:"",body:"",price_text:"",badge:"",active:true,sort:(offers||[]).length+1})} style={{...pill(true,t.gold),marginTop:10}}>➕ Ongeza Ofa / Add Offer</button>}
        {editing&&(
          <div style={{marginTop:10,padding:10,border:"1px solid "+t.border,borderRadius:10}}>
            <input style={inp} maxLength={120} placeholder="Kichwa / Title (e.g. Pilau Ijumaa / Pilau Friday)" value={editing.title} onChange={e=>setEditing({...editing,title:e.target.value})}/>
            <textarea style={{...inp,minHeight:64}} maxLength={400} placeholder="Maelezo / Details (Kiswahili / English)" value={editing.body} onChange={e=>setEditing({...editing,body:e.target.value})}/>
            <input style={inp} maxLength={40} placeholder="Bei / Price (e.g. TSh 5,000)" value={editing.price_text} onChange={e=>setEditing({...editing,price_text:e.target.value})}/>
            <input style={inp} maxLength={24} placeholder="Alama / Badge (hiari, e.g. KWA MUDA MFUPI)" value={editing.badge} onChange={e=>setEditing({...editing,badge:e.target.value})}/>
            <div style={{display:"flex",gap:6}}>
              <button onClick={saveOffer} disabled={busy||!editing.title.trim()} style={{...pill(true,t.gr),opacity:editing.title.trim()?1:0.5}}>💾 Hifadhi / Save</button>
              <button onClick={()=>setEditing(null)} style={pill(false,t.dim2)}>Ghairi</button>
            </div>
          </div>)}
      </Card>
        </FocusPanel>
        <FocusPanel key="delivery" sw="Kuletwa" en="Delivery" icon="ti-bike">
      <DeliveryCard/>
        </FocusPanel>
      </FocusDeck>
      {err&&<Card style={{padding:"10px 12px",marginBottom:10,borderLeft:"3px solid "+t.rd}}><p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:0,lineHeight:1.6}}>{err==="kind"?<>⚙️ Endesha <b>migration_storefront_drinks.sql</b> kwenye Supabase mara moja ili vinywaji vionekane. / Run <b>migration_storefront_drinks.sql</b> once in Supabase to publish drinks.</>:<>⚙️ Endesha <b>migration_storefront.sql</b> kwenye Supabase mara moja. / Run <b>migration_storefront.sql</b> once in Supabase.<br/><span style={{fontSize:10,color:t.rd}}>{err}</span></>}</p></Card>}
    </div>
  );
}

// The business week starts on SATURDAY (JS getDay: 0=Sun … 6=Sat) and runs Saturday → Friday.
const WEEK_START=6;
const daysSinceWeekStart=(dow)=>(dow-WEEK_START+7)%7;
function computeWeekCmp(allSales,customItems){
    const addD=(str,n)=>{const d=new Date(str+"T12:00:00");d.setDate(d.getDate()+n);return dateStrET(d);};
    const tdy=today(); const dow=new Date(tdy+"T12:00:00").getDay(); // 0=Sun
    const sinceMon=daysSinceWeekStart(dow);   // days since this week's Saturday (name kept for the code below)
    const thisStart=addD(tdy,-sinceMon), lastStart=addD(thisStart,-7), lastSame=addD(lastStart,sinceMon), lastEnd=addD(lastStart,6);
    const inR=(a,b)=>allSales.filter(r=>r.sale_date>=a&&r.sale_date<=b);
    const cur=computeCatMix(inR(thisStart,tdy),[],customItems);
    const prevSame=computeCatMix(inR(lastStart,lastSame),[],customItems);
    const prevFull=computeCatMix(inR(lastStart,lastEnd),[],customItems);
    return {cur,prevSame,prevFull,thisStart,lastStart,lastSame,lastEnd,days:sinceMon+1};
}
function buildMixFlags(wk){
  const out=[];
  {
    const cw=wk.cur, pw=wk.prevSame;
    const foodC=cw.m.food.rev, foodP=pw.m.food.rev, bevC=cw.bev, bevP=pw.bev;
    if(cw.total>0&&pw.total>0&&foodP>0&&bevP>0){
      const fg=Math.round((foodC-foodP)/foodP*100), bg=Math.round((bevC-bevP)/bevP*100), gap=bg-fg;
      if(gap>=15) out.push({glow:true,c:bg>0?"good":"warn",msg:"🥂 Vinywaji vinakua haraka kuliko chakula wiki hii / Drinks are growing faster than food this week ("+(bg>0?"+":"")+bg+"% vs "+(fg>0?"+":"")+fg+"%)."+(fg<0?" Chakula kinashuka — angalia menyu ya chakula na bei. / Food is slipping — check the food menu and prices.":" Hakikisha jikoni inaendana na kasi ya baa. / Make sure the kitchen keeps pace with the bar.")});
      else if(gap<=-15) out.push({glow:true,c:fg>0?"good":"warn",msg:"🍛 Chakula kinakua haraka kuliko vinywaji wiki hii / Food is growing faster than drinks this week ("+(fg>0?"+":"")+fg+"% vs "+(bg>0?"+":"")+bg+"%)."+(bg<0?" Vinywaji vinashuka — angalia stock na bei za baa. / Drinks are slipping — check bar stock and prices.":" Fikiria kuuza vinywaji pamoja na chakula. / Consider pairing drinks with meals.")});
      const sh=Math.round(bevC/cw.total*100), shP=Math.round(bevP/pw.total*100);
      if(Math.abs(sh-shP)>=10) out.push({glow:true,c:"info",msg:"📊 Sehemu ya vinywaji kwenye mauzo imebadilika: "+shP+"% → "+sh+"% (wiki iliyopita → hii). / Beverage share of sales moved from "+shP+"% to "+sh+"%."});
      const alcC=cw.alc, alcP=pw.alc;
      if(alcP>0&&alcC>0){ const ag=Math.round((alcC-alcP)/alcP*100); if(ag-fg>=25&&ag>=20) out.push({glow:true,c:"info",msg:"🍺 Pombe inakua kwa +"+ag+"% (chakula "+(fg>0?"+":"")+fg+"%). Hakikisha stock ya bia/pombe kali inatosha. / Alcohol is up +"+ag+"% — make sure beer/spirits stock keeps up."}); }
    } else if(cw.total>0&&pw.total>0&&foodP===0&&bevP>0&&foodC>0) out.push({glow:true,c:"good",msg:"🍛 Chakula kimeanza kuuzwa wiki hii baada ya wiki iliyopita kuwa bila chakula. / Food sales picked up this week after none in the same days last week."});
    else if(cw.total>0&&pw.total>0&&bevP===0&&bevC>0&&foodP>0) out.push({glow:true,c:"good",msg:"🥂 Vinywaji vimeanza kuuzwa wiki hii (wiki iliyopita hakukuwa na). / Drink sales started this week (none in the same days last week)."});
  }
  return out;
}
// Pombe Kali (spirits) sold today vs your usual spirits day — returns a glow flag when it is a big day
function spiritsTodayFlag(allSales,customItems){
  const cm={};(customItems||[]).forEach(c=>{cm[c.id]=c.sectionName||"";});
  const td=today(); const byDay={}; let tq=0, tr=0;
  allSales.forEach(r=>{
    if(classifyItem(r.item_id,r.section_id,r.item_name,cm)!=="spirits") return;
    if(r.sale_date===td){tq+=r.quantity||0;tr+=r.total_price||0;}
    else byDay[r.sale_date]=(byDay[r.sale_date]||0)+(r.quantity||0);
  });
  const days=Object.values(byDay); const avg=days.length?days.reduce((a,b)=>a+b,0)/days.length:0;
  const hot = tq>=3 && (avg===0 ? tq>=5 : tq>=avg*1.5);
  if(!hot) return [];
  const usual = avg>0 ? " (kawaida/usual ~"+Math.round(avg)+")" : "";
  return [{glow:true,c:"info",msg:"🥃 Pombe Kali leo / today: "+tq+" vipande/pcs · "+fmt(tr)+usual+" — siku nzuri ya pombe kali! / a big spirits day!"}];
}
function deltaPct(cur,prev){ if(prev>0) return Math.round((cur-prev)/prev*100); return cur>0?null:0; }
function computeCatMix(sales,costs,customItems){
  const cm={};(customItems||[]).forEach(c=>{cm[c.id]=c.sectionName||"";});
  const m={food:{rev:0,qty:0},soft:{rev:0,qty:0},beer:{rev:0,qty:0},spirits:{rev:0,qty:0}};
  sales.forEach(r=>{const k=classifyItem(r.item_id,r.section_id,r.item_name,cm);m[k].rev+=r.total_price||0;m[k].qty+=r.quantity||0;});
  const buy={soft:0,beer:0,spirits:0};
  costs.forEach(c=>{if(c.category==="bulk_cold_drinks")buy.soft+=c.amount;else if(c.category==="bulk_beer")buy.beer+=c.amount;else if(c.category==="bulk_spirits")buy.spirits+=c.amount;});
  const bev=m.soft.rev+m.beer.rev+m.spirits.rev, alc=m.beer.rev+m.spirits.rev;
  return {m,buy,bev,alc,soft:m.soft.rev,total:m.food.rev+bev,bevQty:m.soft.qty+m.beer.qty+m.spirits.qty,buyTotal:buy.soft+buy.beer+buy.spirits};
}
function FoodDrinkCard({mix}){
  const {t,presenterMode}=useT();
  if(!mix||mix.total<=0) return null;
  const pc=v=>Math.round(v/mix.total*100);
  const rows=[["food","#1B6B20",mix.m.food.rev],["soft",t.bl,mix.soft],["beer",t.gold,mix.m.beer.rev],["spirits",t.pu,mix.m.spirits.rev]];
  return (<Card style={{padding:"1rem"}}>
    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
      <IconBadge emoji="🍽️" color={t.gold}/>
      <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Chakula vs Vinywaji / Food vs Beverages</p>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
      {[["🍛","Chakula / Food",mix.m.food.rev,t.gr],["🥂","Vinywaji / Beverages",mix.bev,t.bl]].map(([em,lb,v,col])=>(
        <div key={lb} style={{background:col+"14",border:"1px solid "+col+"44",borderRadius:12,padding:"10px",minWidth:0}}>
          <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,color:t.dim2}}>{em} {lb}</div>
          <div style={{fontFamily:"Georgia,serif",fontSize:16,fontWeight:900,color:col,margin:"2px 0",overflowWrap:"anywhere"}}>{presenterMode?pc(v)+"%":fmt(v)}</div>
          <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>{pc(v)}%</div>
        </div>))}
    </div>
    {rows.map(([k,col,v])=>(<div key={k} style={{marginBottom:9}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.text,marginBottom:3}}>
        <span style={{minWidth:0}}>{CLS_META[k].l}</span><span style={{flexShrink:0}}>{presenterMode?pc(v)+"%":fmt(v)}</span>
      </div>
      <Bar value={v} max={mix.total} color={col} h={6}/>
    </div>))}
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginTop:4}}>
      <div style={{background:t.gr+"14",borderRadius:10,padding:"8px 10px"}}>
        <div style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase"}}>Bila Pombe / Non-alc</div>
        <div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:t.gr}}>{presenterMode?pc(mix.soft)+"%":fmt(mix.soft)}</div>
      </div>
      <div style={{background:t.pu+"14",borderRadius:10,padding:"8px 10px"}}>
        <div style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase"}}>Pombe / Alcoholic</div>
        <div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:t.pu}}>{presenterMode?pc(mix.alc)+"%":fmt(mix.alc)}</div>
      </div>
    </div>
    {!presenterMode&&mix.buyTotal>0&&<p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"10px 0 0"}}>Stock ya vinywaji iliyonunuliwa / Beverage stock bought: <b>{fmt(mix.buyTotal)}</b></p>}
  </Card>);
}
// Finance reads are paged and ordered by date + unique id. No writes or context export changes.
async function pagedFinanceRows(table,dateColumn,start,end,columns="*"){
  const {supabase}=SUPA;
  if(!supabase)throw new Error("No data connection");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end)throw new Error("Invalid date range");
  const rows=[];
  for(let offset=0;;offset+=1000){
    const {data,error}=await supabase.from(table).select(columns).gte(dateColumn,start).lte(dateColumn,end).order(dateColumn,{ascending:true}).order("id",{ascending:true}).range(offset,offset+999);
    if(error||!Array.isArray(data))throw new Error("Could not load complete records");
    rows.push(...data);
    if(data.length<1000)return table==="sales"?await attachSaleCosts(supabase,rows):rows;
  }
}
function useFinanceRows(start,end,salesOnly=false){
  const {ledgerRevision}=useAdmin();
  const [revision,setRevision]=useState(0), [state,setState]=useState(null);
  const key=start+"|"+end+"|"+revision+"|"+ledgerRevision;
  useEffect(()=>{
    let alive=true;
    (async()=>{try{
      const [sales,costs]=await Promise.all([pagedFinanceRows("sales","sale_date",start,end),salesOnly?Promise.resolve([]):pagedFinanceRows("daily_costs","cost_date",start,end)]);
      if(alive)setState({key,sales,costs,error:false});
    }catch{if(alive)setState({key,sales:[],costs:[],error:true});}})();
    return()=>{alive=false;};
  },[key,start,end,salesOnly]);
  const ready=state?.key===key&&!state.error;
  return {sales:ready?state.sales:[],costs:ready?state.costs:[],ready,loading:state?.key!==key,error:state?.key===key&&state.error,reload:()=>setRevision(v=>v+1)};
}
// V138: one classification for the existing expense ledger. No ledger changes or payroll accrual.
const COST_GROUP_LABELS_138={goods:"Bidhaa zilizouzwa / Est. COGS",staff:"Malipo ya wafanyakazi / Staff pay",operations:"Gharama za uendeshaji / Operating costs"};
const COST_GROUP_NOTE_138="Bidhaa = gharama za bidhaa zilizouzwa; ununuzi ni matumizi tofauti. / Goods = estimated cost of goods sold; inventory purchases are separate cash spending.";
function costDailyRows138(sales,costs,itemCosts,includeStaff=true){
  const m=new Map();
  const row=d=>{if(!m.has(d))m.set(d,{d,s:0,sales:[],costs:[]});return m.get(d);};
  (sales||[]).forEach(r=>{if(r.sale_date){const x=row(r.sale_date);x.s+=Number(r.total_price||0);x.sales.push(r);}});
  (costs||[]).forEach(r=>{if(r.cost_date&&(includeStaff||r.category!=="staff"))row(r.cost_date).costs.push(r);});
  return [...m.values()].sort((a,b)=>a.d.localeCompare(b.d)).map(r=>{
    const item=r.sales.reduce((a,x)=>a+saleCost(x,itemCosts),0);
    const g=costGroups138(r.costs,item,includeStaff);
    return {d:r.d,s:r.s,...g,c:g.total,p:r.s-g.goods-g.operations,pFull:r.s-g.total,recorded:true};   // p = BEFORE staff pay, so an early salary day does not look like a loss; pFull keeps the all-in figure
  });
}
function costText138(g,staff){
  return Object.entries(COST_GROUP_LABELS_138).map(([k,l])=>l+": "+(k==="staff"&&!staff?"Haijajumuishwa / Excluded":fmt(g[k])));
}
// Compact reusable breakdown. A masked Presenter view never draws amount-proportional bars.
function CostSplit138({groups,staff=true,ready=true,ink,compact=false}){
  const {t,presenterMode}=useT();
  const colors=ink?{goods:"#F6D487",staff:"#C4B5FD",operations:"#7DD3FC"}:{goods:t.gold,staff:t.pu,operations:t.bl};
  const value=k=>!ready?"—":presenterMode?"TZS •••":fmt(groups[k]);
  return <section aria-label="Gharama kwa makundi / Cost groups" style={{minWidth:0,marginTop:8,fontSize:11,color:ink?"#CBD5E1":t.dim,fontFamily:"system-ui,sans-serif"}}>
    {ready&&!compact&&!presenterMode&&groups.total>0&&["goods","staff","operations"].every(k=>groups[k]>=0)&&<div aria-hidden="true" style={{display:"flex",height:7,borderRadius:6,overflow:"hidden",marginBottom:6,background:ink?"#FFFFFF22":t.bg3}}>{Object.keys(colors).map(k=><div key={k} style={{width:groups[k]/groups.total*100+"%",background:colors[k]}}/>)}</div>}
    {Object.entries(COST_GROUP_LABELS_138).map(([k,l])=><div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:6,padding:"4px 0",borderTop:"1px solid "+(ink?"#FFFFFF22":t.border)}}><span style={{minWidth:0,overflowWrap:"anywhere"}}><span style={{display:"inline-block",width:8,height:8,borderRadius:2,background:colors[k],marginRight:5}}/>{l}</span><b style={{textAlign:"right",minWidth:0,overflowWrap:"anywhere",color:colors[k]}}>{k==="staff"&&!staff?"Haijajumuishwa / Excluded":value(k)}</b></div>)}
    <div style={{fontSize:10,lineHeight:1.4,marginTop:4}}>Ununuzi / Purchases: {value("purchases")} · Gharama za bidhaa zilizouzwa / Configured item costs: {value("item")}. {COST_GROUP_NOTE_138}</div>
  </section>;
}
// Aggregate staff pay by ledger payment month. Range boundaries are explicit; never allocate pay to days.
function monthlyStaff138(costs,start,end,useTag=false){
  const m=new Map();
  for(const c of costs||[]){
    if(c.category!=="staff"||!c.cost_date||c.cost_date<start||c.cost_date>end)continue;
    const tag=useTag&&typeof c.description==="string"?c.description.match(/\[(\d{4}-\d{2})\]\s*$/):null;   // salary month tag written by HR, e.g. [2026-12]
    const k=tag?tag[1]:c.cost_date.slice(0,7);m.set(k,(m.get(k)||0)+Number(c.amount||0));
  }
  return [...m.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
}
function useMonthlyStaff138(start,end,enabled=true){
  const {presenterMode}=useT();
  const first=start&&start.slice(0,7)+"-01";
  const monthEnd=end&&hrAdd(hrAdd(end.slice(0,7)+"-01",32).slice(0,7)+"-01",-1);
  const last=monthEnd&&monthEnd<today()?monthEnd:today();
  const key=first+"|"+last;
  const [state,setState]=useState(null);
  useEffect(()=>{
    if(!enabled||presenterMode||!first||!last||first>last)return;
    let alive=true;
    pagedFinanceRows("daily_costs","cost_date",first,last,"cost_date,category,amount,description").then(rows=>{if(alive)setState({key,months:monthlyStaff138(rows,first,last,true)});}).catch(()=>{if(alive)setState({key,error:true});});
    return()=>{alive=false;};
  },[first,last,key,enabled,presenterMode]);
  const valid=enabled&&!presenterMode&&first&&last&&first<=last;
  return {months:state?.key===key?state.months||[]:[],start:first,end:last,loading:valid&&state?.key!==key,error:valid&&state?.key===key&&state.error};
}
function MonthlyStaff138({months=[],staff=true,start,end,loading=false,error=false}){
  const {t,presenterMode}=useT();
  const max=Math.max(1,...months.map(([,v])=>Math.abs(v)));
  return <section aria-label="Malipo ya wafanyakazi kwa mwezi / Monthly staff pay" style={{background:t.bg4,borderRadius:9,padding:9,margin:"9px 0",minWidth:0}}>
    <b style={{color:t.pu,fontSize:12}}>Malipo ya wafanyakazi kwa mwezi / Monthly staff pay</b>
    <p style={{fontSize:10,color:t.dim,margin:"3px 0 5px",lineHeight:1.4}}>{start&&end?start+" – "+end+" · ":""}Mwezi wa mshahara (kwa lebo [YYYY-MM], vinginevyo tarehe ya malipo); malipo ya nje ya kipindi hayajajumuishwa. / Salary month (by [YYYY-MM] tag, else payment date); payments outside the range are excluded.</p>
    {!staff?<span style={{fontSize:11,color:t.dim}}>Haijajumuishwa / Excluded</span>:presenterMode?<span>TZS •••</span>:loading?<span>Inapakia / Loading</span>:error?<span>Imeshindwa kupakia / Load failed</span>:!months.length?<span style={{fontSize:11,color:t.dim}}>Hakuna malipo yaliyorekodiwa / No recorded payments</span>:months.map(([m,v])=><div key={m} style={{marginTop:6}}><div style={{display:"flex",justifyContent:"space-between",gap:6,fontSize:11,color:t.text,flexWrap:"wrap"}}><span>{m}</span><b>{fmt(v)}</b></div><div style={{height:6,background:t.bg3,borderRadius:4,overflow:"hidden"}}><div style={{height:"100%",width:Math.abs(v)/max*100+"%",background:t.pu,opacity:v<0?.5:1}}/></div></div>)}
  </section>;
}
// Daily cost chart intentionally excludes payroll; recorded profit is unchanged.
function CostTimeline138({rows,staff=true,months=[],start,end,loading=false,error=false}){
  const {t,presenterMode}=useT();const [selected,setSelected]=useState(null),[mode,setMode]=useState("costs");
  if(presenterMode)return <p style={{fontSize:11,color:t.dim}}>Chati ya fedha imefichwa / Financial chart hidden in Presenter mode.</p>;
  if(!rows.length)return <><p style={{fontSize:12,color:t.dim}}>Hakuna rekodi / No records</p><MonthlyStaff138 months={months} staff={staff} start={start} end={end} loading={loading} error={error}/></>;
  const r=rows.find(x=>x.d===selected)||rows[rows.length-1];
  const max=Math.max(1,...rows.flatMap(x=>[Math.abs(x.s),Math.abs(x.goods),Math.abs(x.operations)]));
  const pMax=Math.max(1,...rows.map(x=>Math.abs(x.p)));
  const colors={s:t.gr,goods:t.gold,operations:t.bl,staff:t.pu};
  const bar=(v,k,m,h)=><span style={{flex:1,minWidth:1,height:v===0?0:Math.max(2,Math.abs(v)/m*h),background:colors[k],opacity:v<0?.5:1,borderRadius:"2px 2px 0 0"}}/>;
  return <div style={{minWidth:0,fontFamily:"system-ui,sans-serif",fontSize:11,color:t.dim}}>
    <div role="group" aria-label="Aina ya chati / Chart type" style={{display:"flex",gap:6,marginBottom:7}}>{[["costs","Mauzo na gharama / Sales & costs"],["profit","Faida kabla ya mishahara / Profit before staff pay"]].map(([k,l])=><button type="button" key={k} aria-pressed={mode===k} onClick={()=>setMode(k)} style={{flex:1,minWidth:0,minHeight:36,borderRadius:8,border:"1px solid "+(mode===k?t.gold:t.border),background:t.bg4,color:mode===k?t.gold:t.text,fontSize:11}}>{l}</button>)}</div>
    {mode==="costs"?<><div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:5}}>{[["s","Mauzo / Sales"],["goods","Bidhaa / Goods"],["operations","Uendeshaji / Operations"]].map(([k,l])=><span key={k}><b style={{color:colors[k]}}>■ </b>{l}</span>)}</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat("+rows.length+",minmax(0,1fr))",gap:2}}>
      {rows.map(x=><button type="button" key={x.d} aria-pressed={r.d===x.d} aria-label={x.d+" — "+(x.recorded?"Mauzo / Sales "+fmt(x.s)+", "+COST_GROUP_LABELS_138.goods+" "+fmt(x.goods)+", "+COST_GROUP_LABELS_138.operations+" "+fmt(x.operations):"Hakuna rekodi / No records")} onClick={()=>setSelected(x.d)} style={{minWidth:0,minHeight:0,padding:"2px 0",border:"1px solid "+(r.d===x.d?t.gold:"transparent"),borderRadius:4,background:t.bg4,color:t.dim,cursor:"pointer"}}>
        <div style={{height:72,display:"flex",alignItems:"flex-end",gap:1,justifyContent:"center"}}>{x.recorded?[["s",x.s],["goods",x.goods],["operations",x.operations]].map(([k,v])=><Fragment key={k}>{bar(v,k,max,72)}</Fragment>):"—"}</div>

        <div style={{fontSize:8,lineHeight:1.2,marginTop:3,overflow:"hidden"}}>{rows.length<=14||Number(x.d.slice(-2))%3===0?x.d.slice(-2):"·"}</div>
      </button>)}
    </div>

    </>:<div style={{display:"grid",gridTemplateColumns:"repeat("+rows.length+",minmax(0,1fr))",gap:2,marginBottom:6}}>{rows.map(x=><button key={x.d} type="button" aria-pressed={r.d===x.d} aria-label={x.d+" · "+(x.recorded?fmt(x.p):"Hakuna rekodi / No records")} onClick={()=>setSelected(x.d)} style={{minWidth:0,minHeight:0,padding:"1px",borderRadius:4,border:"1px solid "+(r.d===x.d?t.gold:"transparent"),background:t.bg4,color:t.dim2}}><div style={{height:50,display:"flex",alignItems:"flex-end",justifyContent:"center"}}>{x.recorded&&x.p>0&&<span style={{width:"85%",height:Math.max(2,x.p/pMax*49),background:t.gr,borderRadius:2}}/>}</div><div style={{height:50,borderTop:"1px solid "+t.border,display:"flex",alignItems:"flex-start",justifyContent:"center"}}>{x.recorded&&x.p<0&&<span style={{width:"85%",height:Math.max(2,-x.p/pMax*49),background:t.rd,borderRadius:2}}/>}</div><div style={{fontSize:8}}>{rows.length<=14||Number(x.d.slice(-2))%3===0?x.d.slice(-2):"·"}</div></button>)}</div>}
    {mode==="costs"&&rows.some(x=>[x.s,x.goods,x.operations].some(v=>v<0))&&<p style={{fontSize:10,color:t.dim}}>Pau zilizofifia ni kiasi hasi / Faded bars are negative amounts.</p>}
    <label style={{display:"flex",alignItems:"center",gap:8,margin:"8px 0 4px"}}>Tarehe / Date <select value={r.d} onChange={e=>setSelected(e.target.value)} style={{minWidth:0,maxWidth:"100%",minHeight:36,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,borderRadius:7,padding:5}}>{rows.map(x=><option key={x.d} value={x.d}>{x.d}</option>)}</select></label>
    {r.recorded?<div style={{background:t.bg4,padding:9,borderRadius:9,overflowWrap:"anywhere"}}><div style={{display:"flex",justifyContent:"space-between",gap:7,flexWrap:"wrap",color:t.text}}><span>Mauzo / Sales <b>{fmt(r.s)}</b></span><span>Faida kabla ya mishahara / Profit before staff pay <b style={{color:r.p<0?t.rd:t.gr}}>{fmt(r.p)}</b></span></div><div style={{display:"grid",gap:4,marginTop:6}}><span>{COST_GROUP_LABELS_138.goods}: <b>{fmt(r.goods)}</b></span><span>{COST_GROUP_LABELS_138.operations}: <b>{fmt(r.operations)}</b></span><span>Bidhaa + uendeshaji / Goods + operations: <b>{fmt(r.goods+r.operations)}</b></span></div><p style={{fontSize:10,margin:"5px 0 0"}}>{staff?(r.staff>0?"Malipo ya wafanyakazi yaliyolipwa siku hii / Staff pay paid this day: "+fmt(r.staff)+". ":"")+"Faida ya kipindi kizima inajumuisha malipo ya wafanyakazi; yanaonyeshwa kwa mwezi hapa chini. / Whole-period profit includes staff pay; it is shown by month below.":"Bila malipo ya wafanyakazi / Staff pay excluded."}</p></div>:<div>Hakuna rekodi / No records</div>}
    <MonthlyStaff138 months={months} staff={staff} start={start} end={end} loading={loading} error={error}/>
  </div>;
}

// V139: one reconciled financial comparison. Full period Faida uses financeTotals,
// while payroll is never included in the daily goods/operations chart.
function priorPeriod139(start,end,asOf=today(),launch=BUSINESS_START_DATE){
  const valid=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T12:00:00Z"))&&new Date(d+"T12:00:00Z").toISOString().slice(0,10)===d;
  if(!valid(start)||!valid(end)||start>end||end>asOf||start<launch)return null;
  const days=Math.round((Date.parse(end+"T12:00:00Z")-Date.parse(start+"T12:00:00Z"))/86400000)+1;
  const pStart=hrAdd(start,-days),pEnd=hrAdd(start,-1);
  if(days<7||pStart<launch)return null;
  return {start:pStart,end:pEnd,days};
}
function periodSummary139(sales,costs,itemCosts,staff,start,end){
  const S=(sales||[]).filter(r=>r.sale_date>=start&&r.sale_date<=end),C=(costs||[]).filter(r=>r.cost_date>=start&&r.cost_date<=end);
  const f=financeTotals(S,C,itemCosts,staff),g=costGroups138(C,f.item,staff);
  return {sales:f.gross,goods:g.goods,staff:g.staff,operations:g.operations,profit:f.net,margin:f.gross>0?f.net/f.gross*100:null,missing:f.missing,records:S.length+f.included.length,salesDays:new Set(S.map(r=>r.sale_date)).size,costDays:new Set(f.included.map(r=>r.cost_date)).size};
}
function profitDrivers139(sales,costs,priorSales,priorCosts,itemCosts,staff,start,end,asOf=today()){
  const prev=priorPeriod139(start,end,asOf);
  if(!prev)return null;
  const current=periodSummary139(sales,costs,itemCosts,staff,start,end);
  const previous=periodSummary139(priorSales,priorCosts,itemCosts,staff,prev.start,prev.end);
  const effects=["sales","goods","staff","operations"].map(k=>({key:k,current:current[k],previous:previous[k],effect:current[k]===previous[k]?0:(current[k]-previous[k])*(k==="sales"?1:-1)}));
  return {start,end,priorStart:prev.start,priorEnd:prev.end,days:prev.days,staff,current,previous,effects,delta:current.profit-previous.profit,
    comparable:current.records>0&&previous.records>0,partial:end===asOf,
    marginDelta:current.margin===null||previous.margin===null?null:current.margin-previous.margin};
}
function useProfitDrivers139({start,end,sales,costs,itemCosts,staff,ready}){
  const {presenterMode}=useT();
  const prior=priorPeriod139(start,end);
  const a=prior?.start,b=prior?.end;
  const [state,setState]=useState(null),[retry,setRetry]=useState(0);
  const enabled=Boolean(ready&&prior&&!presenterMode);
  const key=a+"|"+b+"|"+retry;
  useEffect(()=>{
    if(!enabled)return;
    let alive=true;
    Promise.all([pagedFinanceRows("sales","sale_date",a,b),pagedFinanceRows("daily_costs","cost_date",a,b)]).then(([ps,pc])=>{if(alive)setState({key,ps,pc,source:sales,costSource:costs});}).catch(()=>{if(alive)setState({key,error:true,source:sales,costSource:costs});});
    return()=>{alive=false;};
  },[a,b,key,enabled,sales,costs]);
  const matched=enabled&&state?.key===key&&state.source===sales&&state.costSource===costs;
  return {data:matched&&!state.error?profitDrivers139(sales,costs,state.ps,state.pc,itemCosts,staff,start,end):null,
    status:presenterMode?"hidden":!ready?"waiting":!prior?"unavailable":!matched?"loading":state.error?"error":"ok",retry:()=>setRetry(v=>v+1)};
}
const DRIVER_LABELS_139={sales:"Mauzo / Sales",goods:COST_GROUP_LABELS_138.goods,staff:COST_GROUP_LABELS_138.staff,operations:COST_GROUP_LABELS_138.operations};
const DRIVER_ACTION_139={
  sales:"Kagua idadi ya oda, bidhaa na saa zenye mauzo. / Review order volume, products and selling hours.",
  goods:"Kagua bei za ununuzi, kiasi na gharama za bidhaa zilizowekwa. / Review purchase prices, quantities and configured item costs.",
  staff:"Kagua tarehe na mwezi wa mishahara; malipo ya mapema si gharama za uendeshaji. / Review payment dates and salary months; early pay is not operating expense inflation.",
  operations:"Kagua gesi, huduma, matengenezo na gharama nyingine za uendeshaji. / Review gas, utilities, maintenance and other operating costs."
};
function ProfitDrivers139({data,status="ok",onRetry,onQuestion}){
  const {t,presenterMode}=useT();
  const signed=n=>n===0?fmt(0):(n>0?"+":"−")+fmt(Math.abs(n));
  const color=n=>n>0?t.gr:n<0?t.rd:t.dim;
  const title="Nini kimebadilisha faida? / What changed profit?";
  const msg={waiting:"Inasubiri rekodi kamili / Waiting for complete records",loading:"Inapakia kipindi kilichopita / Loading previous period",unavailable:"Chagua siku 7 au zaidi zenye kipindi cha awali cha urefu sawa / Choose at least 7 days with an equal-length prior period",error:"Imeshindwa kupakia kipindi kilichopita / Could not load the prior period"};
  if(presenterMode||status==="hidden")return null;
  return <section aria-label={title} style={{fontFamily:"system-ui,sans-serif",minWidth:0,background:t.cardBg,border:"1px solid "+t.border,borderRadius:15,padding:12,margin:"10px 0",color:t.text}}>
    <div style={{fontSize:15,fontWeight:850,lineHeight:1.3,color:t.text}}>{title}</div>
    {!data?<><p role="status" style={{fontSize:11,color:t.dim,margin:"6px 0 0"}}>{msg[status]||"Hakuna ulinganisho / No comparison"}</p>{status==="error"&&onRetry&&<button onClick={onRetry} style={{minHeight:40,marginTop:7,padding:"6px 10px",borderRadius:8,background:t.bg4,color:t.text,border:"1px solid "+t.border}}>Jaribu tena / Retry</button>}</>:<>
      <div style={{fontSize:10.5,color:t.dim,margin:"5px 0 9px",lineHeight:1.45}}>{data.days} siku kwa kila kipindi / days per period · {data.staff?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded"}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7}}>
        {[[data.previous,"Kabla / Previous",data.priorStart,data.priorEnd],[data.current,"Sasa / Current",data.start,data.end]].map(([x,l,a,b])=><div key={l} style={{background:t.bg4,border:"1px solid "+t.border,borderRadius:10,padding:8,minWidth:0}}>
          <div style={{fontSize:10,color:t.dim}}>{l}</div><div style={{fontSize:10,color:t.dim,overflowWrap:"anywhere"}}>{a} – {b}</div>
          <div style={{fontSize:11,color:t.dim,marginTop:5}}>Faida ya makadirio / Est. profit</div><b style={{display:"block",fontSize:"clamp(13px,4vw,19px)",fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere",color:color(x.profit)}}>{x.records?fmt(x.profit):"—"}</b>
          <div style={{fontSize:10,color:t.dim,marginTop:4}}>{x.salesDays} siku za mauzo / sales days</div>
          <div style={{fontSize:10,color:t.dim}}>{x.costDays} siku za gharama / cost days</div>
        </div>)}
      </div>
      {!data.comparable?<p style={{fontSize:11,color:t.dim,lineHeight:1.4,margin:"9px 0 0"}}>Hakuna rekodi katika angalau kipindi kimoja; tofauti haikadiriwi. / At least one period has no records; change is not estimated.</p>:<>
        <div style={{background:t.bg3,borderRadius:10,padding:9,margin:"9px 0"}}>
          <div style={{fontSize:11,color:t.dim}}>Tofauti ya faida / Profit change</div>
          <b style={{display:"block",fontSize:"clamp(20px,6vw,28px)",color:color(data.delta),overflowWrap:"anywhere"}}>{signed(data.delta)}</b>
          {data.marginDelta!==null&&<div style={{fontSize:11,color:t.dim,marginTop:3}}>Tofauti ya asilimia ya faida / Margin change: <b style={{color:color(data.marginDelta)}}>{data.marginDelta>0?"+":""}{data.marginDelta.toFixed(1)} pp</b></div>}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",fontSize:10,color:t.dim,marginBottom:5}}><span style={{textAlign:"right",paddingRight:6}}>− Hupunguza faida / Reduces</span><span style={{paddingLeft:6}}>+ Huongeza faida / Adds</span></div>
        {data.effects.map(e=>{
          const m=Math.max(1,...data.effects.map(x=>Math.abs(x.effect))),w=Math.abs(e.effect)/m*100;
          const accent=e.key==="sales"?t.gr:e.key==="goods"?t.gold:e.key==="staff"?t.pu:t.bl;
          const excluded=e.key==="staff"&&!data.staff;
          return <div key={e.key} style={{padding:"7px 0",borderTop:"1px solid "+t.border,minWidth:0}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:7,alignItems:"baseline",flexWrap:"wrap"}}><b style={{fontSize:11,color:accent}}>{DRIVER_LABELS_139[e.key]}</b><b style={{fontSize:12,color:excluded?t.dim:color(e.effect),overflowWrap:"anywhere"}}>{excluded?"Haijajumuishwa / Excluded":signed(e.effect)}</b></div>
            {!excluded&&<><div aria-hidden="true" style={{display:"grid",gridTemplateColumns:"1fr 1fr",height:10,margin:"5px 0"}}><div style={{background:t.bg4,borderRight:"1px solid "+t.border,display:"flex",justifyContent:"flex-end"}}><span style={{width:e.effect<0?w+"%":"0%",background:t.rd,borderRadius:"3px 0 0 3px"}}/></div><div style={{background:t.bg4,display:"flex"}}><span style={{width:e.effect>0?w+"%":"0%",background:t.gr,borderRadius:"0 3px 3px 0"}}/></div></div>
            <div style={{display:"flex",justifyContent:"space-between",gap:6,flexWrap:"wrap",fontSize:10,color:t.dim}}><span>Kabla / Previous: {fmt(e.previous)}</span><span>Sasa / Current: {fmt(e.current)}</span></div></>}
          </div>;
        })}
        {(()=>{const e=[...data.effects].filter(x=>x.effect<0).sort((a,b)=>a.effect-b.effect)[0];if(!e)return null;return <div style={{background:t.bg4,borderLeft:"3px solid "+t.gold,padding:9,borderRadius:"0 8px 8px 0",marginTop:7}}><div style={{fontSize:11,fontWeight:800,color:t.text}}>Kipaumbele cha ukaguzi / Review priority: {DRIVER_LABELS_139[e.key]}</div><p style={{fontSize:11,color:t.dim,lineHeight:1.4,margin:"4px 0"}}>{DRIVER_ACTION_139[e.key]}</p>{onQuestion&&<button onClick={()=>onQuestion("Eleza mabadiliko ya faida na hatua za kukagua "+DRIVER_LABELS_139[e.key]+" / Explain the profit change and review actions.")} style={{background:t.cardBg,color:t.text,border:"1px solid "+t.border,borderRadius:7,padding:"6px 8px",minHeight:38,fontSize:11}}>Uliza Mshauri / Ask advisor</button>}</div>;})()}
      </>}
      <p style={{fontSize:10,color:t.dim,lineHeight:1.45,margin:"8px 0 0"}}>Tofauti = mabadiliko ya mauzo − mabadiliko ya gharama. Malipo ya wafanyakazi kwa tarehe ya rekodi, si gharama za siku kwenye chati. / Change = sales change minus cost changes. Staff pay uses recorded dates, not daily cost bars. {data.partial?"Leo haijakamilika / Today may be incomplete. ":""}Kulingana na rekodi zilizopakiwa; si uthibitisho wa sababu. / Loaded records only; not proof of causation.</p>
      {(data.current.missing>0||data.previous.missing>0)&&<p style={{fontSize:10.5,color:t.gold,lineHeight:1.4,margin:"5px 0 0"}}>Gharama za bidhaa hazijawekwa katika rekodi {data.current.missing+data.previous.missing} / {data.current.missing+data.previous.missing} sales records lack configured item costs.</p>}
    </>}
  </section>;
}

function ReportMoneyPanel({gross,totalCost,net,groups,count,missing,ready,loading,error,staff}){
  const {presenterMode}=useT();
  const money=v=>ready&&v!=null?(presenterMode?"TZS •••":fmt(v)):"—";
  return <section aria-label="Muhtasari wa fedha / Financial report" style={{padding:14,marginBottom:10,borderRadius:17,background:"linear-gradient(135deg,#0B1F45,#101D30)",color:"#F5F7FA",border:"1px solid #D4AF3755",fontFamily:"system-ui,sans-serif"}}>
    <div style={{fontSize:12,color:"#F0D291",fontWeight:750}}>Ripoti / Reports</div>
    <div style={{fontSize:11,color:"#CBD5E1",margin:"3px 0 8px"}}>{loading?"Inapakia / Loading":error?"Imeshindwa kupakia / Load failed":count+" rekodi za mauzo / sales records"} · {staff?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded"}</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      {[["Mauzo / Sales",gross,"#F5D488"],["Gharama / Costs",totalCost,"#FDA4AF"],["Faida ya makadirio / Est. profit",missing?null:net,net<0?"#FDA4AF":"#6EE7B7"],["Matumizi / Recorded spending",groups.cashSpending,"#FDA4AF"],["Salio / Recorded cash surplus",gross-groups.cashSpending,"#7DD3FC"]].map(([label,value,color],i)=><div key={label} style={{gridColumn:i===2?"1 / -1":undefined,minWidth:0,background:"#FFFFFF0C",border:"1px solid #FFFFFF22",borderRadius:10,padding:9}}><div style={{fontSize:11,color:"#CBD5E1",marginBottom:3}}>{label}</div><b style={{fontSize:i===2?"clamp(22px,6vw,28px)":"clamp(15px,4.3vw,21px)",color,overflowWrap:"anywhere",fontVariantNumeric:"tabular-nums"}}>{money(value)}</b></div>)}
    </div>
    <CostSplit138 groups={groups} staff={staff} ready={ready} ink/>
    <p style={{fontSize:10.5,lineHeight:1.4,color:"#CBD5E1",margin:"8px 0 0"}}>{FINANCE_FORMULA}</p>
    {ready&&missing>0&&<p style={{fontSize:11,color:"#F5D488",margin:"5px 0 0"}}>{missing} rekodi hazina gharama ya bidhaa / sales records lack configured item cost.</p>}
    {ready&&gross===0&&totalCost===0&&<p style={{fontSize:11,color:"#CBD5E1",margin:"5px 0 0"}}>Hakuna kiasi kilichorekodiwa / No recorded amounts.</p>}
  </section>;
}
function ReportDailyChart({sales,costs,itemCosts,t,start,end,staff}){
  const payroll=useMonthlyStaff138(start,end,staff);
  const recent=useMemo(()=>costDailyRows138(sales,costs,itemCosts,staff).slice(-14),[sales,costs,itemCosts,staff]);
  return <Card style={{padding:13}}><h3 style={{font:"800 15px system-ui,sans-serif",color:t.text,margin:"0 0 4px"}}>Mwenendo / Daily performance</h3><p style={{fontSize:11,color:t.dim,margin:"0 0 8px"}}>Siku {recent.length} za mwisho zenye rekodi / Last {recent.length} days with records, {start}–{end}.</p><CostTimeline138 rows={recent} staff={staff} {...payroll}/></Card>;
}
function GoalProgressPanel({goals,daily,weekly,monthly,ready,loading,error}){
  const {t,presenterMode}=useT();
  const rows=[["Leo / Today",daily,goals.daily],["Wiki / Week",weekly,goals.weekly],["Mwezi / Month",monthly,goals.monthly]];
  const cash=v=>presenterMode?"TZS •••":fmt(v);
  return <Card style={{padding:13}}>
    <h2 style={{font:"800 17px system-ui,sans-serif",color:t.text,margin:"0 0 5px"}}>Maendeleo ya Malengo / Goal progress</h2>
    <p style={{fontSize:11,color:t.dim,margin:"0 0 9px"}}>{loading?"Inapakia / Loading":error?"Imeshindwa kupakia / Load failed":"Mauzo halisi dhidi ya malengo yaliyohifadhiwa / Sales vs saved goals"}</p>
    {rows.map(([label,value,goal])=>{const p=goal>0&&ready?(value>=goal?Math.round(value/goal*100):Math.floor(value/goal*100)):null,c=p===null?t.dim:p>=100?t.gr:p>=50?t.gold:t.rd;return <div key={label} style={{padding:"10px",marginBottom:7,borderRadius:12,border:"1px solid "+t.border,background:t.bg4,fontFamily:"system-ui,sans-serif"}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center"}}><b style={{fontSize:12,color:t.text}}>{label}</b><b style={{fontSize:16,color:c}}>{p==null?"—":p+"%"}</b></div>
      <div style={{marginTop:5,display:"flex",flexWrap:"wrap",justifyContent:"space-between",gap:4,fontSize:11,color:t.dim}}><span>Mauzo / Sales: <b style={{color:t.text}}>{ready?cash(value):"—"}</b></span><span>Lengo / Goal: <b style={{color:t.text}}>{goal>0?cash(goal):"—"}</b></span></div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,p||0))} style={{height:8,margin:"8px 0 5px",background:t.bg3,borderRadius:99,overflow:"hidden"}}><div style={{height:"100%",width:Math.max(0,Math.min(100,p||0))+"%",background:p===null?t.bg3:c,borderRadius:99}}/></div>
      <div style={{fontSize:11,color:c,fontWeight:650}}>{p===null?"Lengo au takwimu hazipo / Goal or data unavailable":p>=100?"Lengo limefikiwa / Goal reached":presenterMode?"Bado / Not yet":cash(Math.max(0,goal-value))+" imebaki / remaining"}</div>
    </div>})}
  </Card>;
}

function LedgerAudit149a(){
  const {t}=useT();const [rows,setRows]=useState(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false);
  async function load(){setBusy(true);setErr("");try{const {data,error}=await SUPA.supabase.from("ledger_audit_v149a").select("id,ledger,operation,changed_at,changed_by,old_row,new_row").order("id",{ascending:false}).limit(50);if(error)throw error;setRows(data||[]);}catch(e){setErr(e.message);}finally{setBusy(false);}}
  return <Card style={{padding:12}}><button disabled={busy} onClick={()=>rows===null?load():setRows(null)} style={{width:"100%",background:t.bg4,color:t.text,border:"1px solid "+t.border,borderRadius:10,padding:10,fontWeight:700}}>{rows===null?"Historia ya rekodi / Ledger audit (latest 50)":"Ficha / Hide ledger audit"}</button>{err&&<p role="alert" style={{color:t.rd}}>{err}</p>}{rows!==null&&<><p style={{fontSize:11,color:t.dim}}>Tangu V149a / Since V149a SQL installation. Owner only.</p>{rows.map(r=><div key={r.id} style={{borderTop:"1px solid "+t.border,padding:"7px 0",fontSize:12,overflowWrap:"anywhere"}}><b>{r.ledger} · {r.operation} · {(r.new_row||r.old_row)?.item_name||(r.new_row||r.old_row)?.description||"—"}</b><div>{new Date(r.changed_at).toLocaleString("en-GB",{timeZone:BIZ_TZ})} EAT · {r.changed_by||"System / SQL"}</div><div>{r.old_row?fmt(r.old_row.total_price??r.old_row.amount):"—"} → {r.new_row?fmt(r.new_row.total_price??r.new_row.amount):"—"}</div></div>)}{rows.length===0&&<p>Hakuna mabadiliko / No changes yet.</p>}</>}</Card>;
}
function RipodiTab() {
  const {t} = useT();
  const {itemCosts,goals,updateSale,deleteSale,updateCost,deleteCost,includeStaffCosts,toggleIncludeStaffCosts,customItems,synced} = useAdmin();
  const [range,setRange]=useState("today");
  const [cStart,setCStart]=useState(today());
  const [cEnd,setCEnd]=useState(today());
  const [editRec,setEditRec]=useState(null);
  const [editType,setEditType]=useState("sale");
  const [search,setSearch]=useState("");
  function getRangeDates(){
    const day=today();
    if(range==="today")return{start:day,end:day};
    if(range==="yesterday"){const y=hrAdd(day,-1);return{start:y,end:y};}
    if(range==="last7")return{start:hrAdd(day,-6),end:day};
    if(range==="month")return{start:day.slice(0,7)+"-01",end:day};
    return{start:cStart,end:cEnd};
  }
  const {start,end}=getRangeDates();
  const fetched=useFinanceRows(start,end);
  const {sales,loading,ready,error,reload}=fetched;
  const drivers=useProfitDrivers139({start,end,sales,costs:fetched.costs,itemCosts,staff:includeStaffCosts,ready:ready&&synced});
  const {gross,item:itemCostTotal,totalCost,net,included:costs,missing}=financeTotals(sales,fetched.costs,itemCosts,includeStaffCosts);
  const groups=costGroups138(fetched.costs,itemCostTotal,includeStaffCosts);
  const searchLower = search.trim().toLowerCase();
  const filteredSales = searchLower ? sales.filter(s=>(s.item_name||"").toLowerCase().includes(searchLower)) : sales;
  const filteredCosts = searchLower ? costs.filter(c=>((c.description||"")+" "+(c.category||"")).toLowerCase().includes(searchLower)) : costs;
  const byDate=useMemo(()=>{const m={};sales.forEach(s=>{if(!m[s.sale_date])m[s.sale_date]={gross:0,count:0};m[s.sale_date].gross+=s.total_price;m[s.sale_date].count+=s.quantity;});return Object.entries(m).sort(([a],[b])=>b.localeCompare(a));},[sales]);
  const catMixR=useMemo(()=>computeCatMix(sales,costs,customItems),[sales,costs,customItems]);
  const wkGoal=range==="last7"&&goals.weekly?goals.weekly:null;
  const moGoal=range==="month"&&goals.monthly?goals.monthly:null;
  const inp={flex:1,minWidth:0,width:"100%",boxSizing:"border-box",padding:"7px 5px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:12,color:t.inputColor,outline:"none"};
  function doFetch(){reload();}
  function sendWA(){
    if(!ready||loading||error)return;const lines=["RIPOTI — "+start+(start!==end?" hadi "+end:""),"Mauzo / Sales: "+fmt(gross),"Gharama / Costs: "+fmt(totalCost),...costText138(groups,includeStaffCosts),COST_GROUP_NOTE_138,"Faida ya makadirio / Est. profit: "+(missing?"Incomplete costs / Gharama pungufu":fmt(net)),"Ununuzi / Inventory purchases: "+fmt(groups.purchases),"Matumizi / Recorded spending: "+fmt(groups.cashSpending),"Salio / Recorded cash surplus: "+fmt(gross-groups.cashSpending),FINANCE_FORMULA,(includeStaffCosts?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded"),"Rekodi za mauzo / Sales records: "+sales.length].concat(catMixR.total>0?["","Chakula/Food: "+fmt(catMixR.m.food.rev),"Vinywaji/Beverages: "+fmt(catMixR.bev),"  Bila Pombe/Non-alc: "+fmt(catMixR.soft),"  Bia/Beer: "+fmt(catMixR.m.beer.rev),"  Pombe Kali/Spirits: "+fmt(catMixR.m.spirits.rev)]:[]).concat(["","Unyamwezini Jiko La Bibi JJJ"]).join("\n");
    window.open("https://wa.me/?text="+encodeURIComponent(lines),"_blank");
  }
  function printZReport(){
    if(!ready||loading||error)return;const w = window.open("","_blank"); if(!w)return;
    const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    const salesRows = sales.map(s=>"<tr><td>"+s.sale_date+"</td><td>"+esc(s.item_name)+"</td><td style='text-align:center'>"+s.quantity+"</td><td style='text-align:right'>"+fmt(s.unit_price)+"</td><td style='text-align:right'>"+fmt(s.total_price)+"</td></tr>").join("");
    const costRows = costs.map(c=>"<tr><td>"+c.cost_date+"</td><td>"+esc(c.description||c.category)+"</td><td>"+esc(c.category||"")+"</td><td style='text-align:right'>"+fmt(c.amount)+"</td></tr>").join("");
    w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Z-Report ${start} - ${end}</title>
      <style>
        body{font-family:Arial;max-width:800px;margin:0 auto;padding:30px;color:#0B1F45}
        h1{font-family:Georgia;font-size:20px;text-align:center;margin-bottom:2px}
        .sub{text-align:center;font-size:12px;color:#777;margin-bottom:20px}
        h2{font-size:14px;color:#B8860B;border-bottom:2px solid #B8860B;padding-bottom:4px;margin-top:24px}
        table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}
        th{text-align:left;border-bottom:2px solid #ddd;padding:6px 8px;font-size:10px;text-transform:uppercase;color:#666}
        td{padding:6px 8px;border-bottom:1px solid #eee}
        .totals{display:flex;justify-content:space-between;background:#f5f5f5;border-radius:8px;padding:14px 18px;margin-top:16px}
        .totals div{text-align:center}
        .totals .label{font-size:10px;color:#777;text-transform:uppercase}
        .totals .val{font-size:16px;font-weight:bold;margin-top:2px}
        @media print{button{display:none}}
      </style></head><body>
      <h1>UNYAMWEZINI JIKO LA BIBI JJJ</h1>
      <p class="sub">Z-REPORT &middot; ${start}${start!==end?" hadi "+end:""} &middot; Imetengenezwa: ${new Date().toLocaleString("sw-TZ", {timeZone:BIZ_TZ, hour12:false})}</p>
      <div class="totals">
        <div><div class="label">Mauzo / Sales</div><div class="val" style="color:#B8860B">${fmt(gross)}</div></div>
        <div><div class="label">Gharama / Costs</div><div class="val" style="color:#C62828">${fmt(totalCost)}</div></div>
        <div><div class="label">Faida ya makadirio / Est. profit</div><div class="val" style="color:${net>=0?'#1B7A20':'#C62828'}">${missing?"Incomplete costs":fmt(net)}</div></div>
        <div><div class="label">Matumizi / Recorded spending</div><div class="val">${fmt(groups.cashSpending)}</div></div>
        <div><div class="label">Salio / Recorded cash surplus</div><div class="val">${fmt(gross-groups.cashSpending)}</div></div>
        <div><div class="label">Rekodi / Records</div><div class="val">${sales.length}</div></div>
      </div>
      <p>${FINANCE_FORMULA} · ${includeStaffCosts?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded"} · ${costText138(groups,includeStaffCosts).join(" · ")}<br/>${COST_GROUP_NOTE_138}</p>
      ${catMixR.total>0?`<h2>Chakula vs Vinywaji / Food vs Beverages</h2>
      <table><tr><th>Aina</th><th style="text-align:right">Mauzo</th><th style="text-align:right">%</th></tr>
      ${[["Chakula / Food",catMixR.m.food.rev],["Vinywaji Jumla / Beverages",catMixR.bev],["&nbsp;&nbsp;Bila Pombe / Non-alcoholic",catMixR.soft],["&nbsp;&nbsp;Bia / Beer",catMixR.m.beer.rev],["&nbsp;&nbsp;Pombe Kali / Gin &amp; Spirits",catMixR.m.spirits.rev]].map(([l,v])=>"<tr><td>"+l+"</td><td style='text-align:right'>"+fmt(v)+"</td><td style='text-align:right'>"+Math.round(v/catMixR.total*100)+"%</td></tr>").join("")}</table>`:""}
      <h2>Mauzo / Sales (${sales.length})</h2>
      <table><tr><th>Tarehe</th><th>Bidhaa</th><th>Idadi</th><th>Bei</th><th>Jumla</th></tr>${salesRows||"<tr><td colspan=5 style='text-align:center;color:#999'>Hakuna mauzo</td></tr>"}</table>
      <h2>Gharama / Expenses (${costs.length})</h2>
      <table><tr><th>Tarehe</th><th>Maelezo</th><th>Aina</th><th>Kiasi</th></tr>${costRows||"<tr><td colspan=4 style='text-align:center;color:#999'>Hakuna gharama</td></tr>"}</table>
      <p style="margin-top:24px;font-size:10px;color:#999;text-align:center">Unyamwezini Jiko La Bibi JJJ &middot; Goba Njia Nne, Dar es Salaam</p>
      <button onclick="window.print()" style="display:block;margin:24px auto 0;padding:12px 28px;background:#B8860B;color:#fff;border:none;border-radius:10px;font-weight:bold;cursor:pointer">🖨️ Print / Save PDF</button>
      </body></html>`);
    w.document.close();
  }
  return (
    <div style={{padding:"10px clamp(10px,3vw,20px) 24px",maxWidth:1000,margin:"0 auto"}}>
      <FocusDeck title="Ripoti / Reports" toolbar={<>
      <StaffCostToggle includeStaffCosts={includeStaffCosts} onToggle={toggleIncludeStaffCosts}/>
      <Card fold={"rp-period"} style={{padding:"1rem"}}>
        <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Kipindi / Period</p>
        <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:range==="custom"?8:0}}>
          {[["today","Leo / Today"],["yesterday","Jana / Yesterday"],["last7","Siku 7 / 7 days"],["month","Mwezi / Month"],["custom","Chagua / Custom"]].map(([k,l])=><button key={k} aria-pressed={range===k} onClick={()=>setRange(k)} style={{minHeight:44,padding:"5px 9px",borderRadius:99,border:"1px solid "+(range===k?t.gold:t.border),background:range===k?t.gold+"18":"transparent",color:range===k?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:"11px",fontWeight:range===k?700:400,cursor:"pointer"}}>{l}</button>)}
        </div>
        {range==="custom"&&<div style={{display:"flex",gap:8,alignItems:"center",marginTop:8}}>
          <input type="date" value={cStart} onChange={e=>{const v=e.target.value;if(v&&v<=today()){setCStart(v);if(v>cEnd)setCEnd(v);}}} max={today()} style={inp}/>
          <span style={{color:t.dim2,fontSize:"11px"}}>—</span>
          <input type="date" value={cEnd} onChange={e=>{const v=e.target.value;if(v&&v>=cStart&&v<=today())setCEnd(v);}} min={cStart} max={today()} style={inp}/>
        </div>}
        <button onClick={doFetch} disabled={loading} style={{marginTop:8,width:"100%",background:t.gold,color:t.onGold,border:"none",borderRadius:10,padding:"9px",fontFamily:"sans-serif",fontSize:"12px",fontWeight:700,cursor:"pointer",boxShadow:"0 4px 16px "+t.gold+"44"}}>
          {loading?"Inapakia / Loading":"Onyesha upya / Refresh report"}
        </button>
      </Card>
      </>}>
        <FocusPanel key="overview" sw="Muhtasari" en="Overview" icon="ti-dashboard">
      <ReportMoneyPanel gross={gross} totalCost={totalCost} net={net} groups={groups} count={sales.length} missing={missing} ready={ready} loading={loading} error={error} staff={includeStaffCosts}/>
        </FocusPanel>
        <FocusPanel key="performance" sw="Mwenendo" en="Trends" icon="ti-chart-bar">
{ready ? <>
        <ProfitDrivers139 data={drivers.data} status={drivers.status} onRetry={drivers.retry}/>
        <ReportDailyChart sales={sales} costs={costs} itemCosts={itemCosts} t={t} start={start} end={end} staff={includeStaffCosts}/>
        <ComparisonRow range={range} cStart={cStart} cEnd={cEnd} currentGross={gross}/>
        <FoodDrinkCard mix={catMixR}/>
        {wkGoal&&<Card fold={"rp-wk"} style={{padding:"1rem"}}><p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 6px"}}>Weekly Goal</p><div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}><span style={{fontFamily:"sans-serif",fontSize:"11px",color:t.text,fontWeight:700}}>Lengo la Wiki</span><span style={{fontFamily:"sans-serif",fontSize:"11px",color:goalColor(gross,wkGoal,t)}}>{fmt(gross)} / {fmt(wkGoal)}</span></div><Bar value={gross} max={wkGoal} color={goalColor(gross,wkGoal,t)}/></Card>}
        {moGoal&&<Card fold={"rp-mo"} style={{padding:"1rem"}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}><span style={{fontFamily:"sans-serif",fontSize:"11px",color:t.text,fontWeight:700}}>Lengo la Mwezi</span><span style={{fontFamily:"sans-serif",fontSize:"11px",color:goalColor(gross,moGoal,t)}}>{fmt(gross)} / {fmt(moGoal)}</span></div><Bar value={gross} max={moGoal} color={goalColor(gross,moGoal,t)}/></Card>}
        {byDate.length>1&&<Card fold={"rp-byday"} foldDef={false} style={{padding:"1rem"}}>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 10px"}}>Kwa Siku / By Day</p>
          {byDate.map(([d,v])=><div key={d} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:"1px solid "+t.border}}><span style={{fontFamily:"sans-serif",fontSize:"12px",color:t.text}}>{d}</span><div style={{textAlign:"right"}}><span style={{fontFamily:"sans-serif",fontSize:"12px",fontWeight:700,color:t.gold}}>{fmt(v.gross)}</span><span style={{fontFamily:"sans-serif",fontSize:"10px",color:t.dim2,marginLeft:6}}>{v.count}</span></div></div>)}
        </Card>}
</> : <FocusMessage>{loading?"Inapakia / Loading…":"Ripoti haijapatikana / Report unavailable"}</FocusMessage>}
        </FocusPanel>
        <FocusPanel key="sales" sw="Mauzo" en="Sales" icon="ti-cash">
{ready ? <>
        {sales.length>0 || costs.length>0 ? <Card style={{padding:"1rem"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,background:t.bg4,borderRadius:10,padding:"8px 12px"}}>
            <i className="ti ti-search" style={{fontSize:15,color:t.dim2}}/>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tafuta bidhaa au gharama / Search item or expense..." aria-label="Tafuta / Search" style={{flex:1,minWidth:0,minHeight:40,background:"none",border:"none",outline:"none",fontFamily:"sans-serif",fontSize:13,color:t.text}}/>
            {search && <button onClick={()=>setSearch("")} style={{background:"none",border:"none",color:t.dim2,fontSize:14,cursor:"pointer",padding:0}}>✕</button>}
          </div>
        </Card> : null}
        {filteredSales.length>0&&<Card fold={"rp-sales"} style={{padding:"1rem"}}>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Mauzo / Sales ({filteredSales.length}{search?" ya "+sales.length:""}) — Tap ✏️ to edit</p>
          {filteredSales.slice(0,20).map((s,i)=><SaleRow key={s.id||i} sale={s} onEdit={r=>{setEditRec(r);setEditType("sale");}} i={i}/>)}
        </Card>}
{filteredSales.length===0&&<FocusMessage>Hakuna mauzo / No matching sales</FocusMessage>}
</> : <FocusMessage>Ripoti haijapatikana / Report unavailable</FocusMessage>}
        </FocusPanel>
        <FocusPanel key="costs" sw="Gharama" en="Expenses" icon="ti-wallet">
{ready ? <>
        <CostIntelligencePanel costs={costs} itemCostTotal={itemCostTotal} missing={missing} staff={includeStaffCosts}/>
        {sales.length>0 || costs.length>0 ? <Card style={{padding:"1rem"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,background:t.bg4,borderRadius:10,padding:"8px 12px"}}>
            <i className="ti ti-search" style={{fontSize:15,color:t.dim2}}/>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tafuta bidhaa au gharama / Search item or expense..." aria-label="Tafuta / Search" style={{flex:1,minWidth:0,minHeight:40,background:"none",border:"none",outline:"none",fontFamily:"sans-serif",fontSize:13,color:t.text}}/>
            {search && <button onClick={()=>setSearch("")} style={{background:"none",border:"none",color:t.dim2,fontSize:14,cursor:"pointer",padding:0}}>✕</button>}
          </div>
        </Card> : null}
        {filteredCosts.length>0&&<Card fold={"rp-costs"} foldDef={false} style={{padding:"1rem"}}>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Gharama / Expenses ({filteredCosts.length}{search?" ya "+costs.length:""}) — Tap ✏️ to edit</p>
          {Object.entries(COST_GROUP_LABELS_138).map(([k,l])=>{const list=filteredCosts.filter(c=>costGroup138(c.category)===k);return <section key={k} style={{marginTop:10,minWidth:0}}><div style={{display:"flex",justifyContent:"space-between",gap:6,flexWrap:"wrap",fontSize:11,fontWeight:800,color:k==="goods"?t.gold:k==="staff"?t.pu:t.bl}}><span>{k==="goods"?"Ununuzi wa bidhaa / Inventory purchases":l}</span><span>{k==="staff"&&!includeStaffCosts?"Haijajumuishwa / Excluded":fmt(list.reduce((n,c)=>n+Number(c.amount||0),0))}</span></div>{list.slice(0,15).map((c,i)=><CostRow key={c.id||i} cost={c} onEdit={r=>{setEditRec(r);setEditType("cost");}} i={i}/>)}{list.length>15&&<p style={{fontSize:10,color:t.dim}}>Rekodi 15 za kwanza / First 15 records</p>}</section>})}

        </Card>}
{filteredCosts.length===0&&<FocusMessage>Hakuna gharama / No matching expenses</FocusMessage>}
</> : <FocusMessage>Ripoti haijapatikana / Report unavailable</FocusMessage>}
        </FocusPanel>
        <FocusPanel key="audit" sw="Ukaguzi" en="Audit & export" icon="ti-file-check">
      <LedgerAudit149a/>
{ready&&<>
        <div style={{display:"flex",gap:8}}>
          <button onClick={sendWA} style={{flex:1,background:"rgba(37,211,102,0.12)",color:t.waInk,border:"1px solid rgba(37,211,102,0.3)",borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:"pointer"}}>Tuma Ripoti / Send Report</button>
          <button onClick={printZReport} style={{flex:1,background:t.gold+"12",color:t.gold,border:"1px solid "+t.gold+"44",borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <i className="ti ti-printer"/> Z-Report
          </button>
        </div>
</>}
        </FocusPanel>
      </FocusDeck>
      {editRec&&<EditModal type={editType} record={editRec} onSave={async(...args)=>{await (editType==="sale"?updateSale:updateCost)(...args);reload();}} onDelete={async(...args)=>{await (editType==="sale"?deleteSale:deleteCost)(...args);reload();}} onClose={()=>setEditRec(null)}/>}
    </div>
  );
}

/* ═══ TAB 4: MALENGO ═══ */
const BUSINESS_START_DATE = "2026-05-06"; // Siku ya kwanza ya biashara / Business launch date

function MalengoTab() {
  const {t, presenterMode} = useT();
  const {goals,setGoal,customItems} = useAdmin();
  const history=useFinanceRows(BUSINESS_START_DATE,today(),true);
  const allSales=history.sales, todaySales=allSales.filter(r=>r.sale_date===today()), todayGross=todaySales.reduce((s,r)=>s+Number(r.total_price||0),0);
  const [dv,setDv]=useState(String(goals.daily||""));
  const [wv,setWv]=useState(String(goals.weekly||""));
  const [mv,setMv]=useState(String(goals.monthly||""));
  const [saved,setSaved]=useState(false);
  const [growthPct,setGrowthPct]=useState(15);
  // Keep input fields synced with saved goals so values persist when switching tabs
  useEffect(()=>{
    if(goals.daily) setDv(String(goals.daily));
    if(goals.weekly) setWv(String(goals.weekly));
    if(goals.monthly) setMv(String(goals.monthly));
  },[goals.daily,goals.weekly,goals.monthly]);
  const ws=new Date(today()+"T12:00:00Z");ws.setUTCDate(ws.getUTCDate()-daysSinceWeekStart(ws.getUTCDay()));   // week starts Saturday
  const ms=new Date(today().slice(0,7)+"-01T12:00:00Z");
  const wkG=allSales.filter(s=>s.sale_date>=ws.toISOString().slice(0,10)).reduce((s,r)=>s+r.total_price,0);
  const moG=allSales.filter(s=>s.sale_date>=ms.toISOString().slice(0,10)).reduce((s,r)=>s+r.total_price,0);

  // ═══ MCHANGANYIKO WA MALENGO / GOAL MIX — food vs beverage contribution to each goal (no new DB columns) ═══
  const goalMix=useMemo(()=>{
    const wsS=ws.toISOString().slice(0,10), msS=ms.toISOString().slice(0,10);
    const wkS=allSales.filter(s=>s.sale_date>=wsS), moS=allSales.filter(s=>s.sale_date>=msS);
    const hist=computeCatMix(allSales.filter(s=>s.sale_date>=BUSINESS_START_DATE),[],customItems);
    return {
      day:computeCatMix(todaySales||[],[],customItems),
      wk:computeCatMix(wkS,[],customItems),
      mo:computeCatMix(moS,[],customItems),
      foodShare:hist.total>0?hist.m.food.rev/hist.total:null,
      softShare:hist.total>0?hist.soft/hist.total:0,
      alcShare:hist.total>0?hist.alc/hist.total:0
    };
  },[allSales,todaySales,customItems]);

  // ═══ DATA-DRIVEN GOAL SUGGESTIONS — ALL-TIME HISTORY ═══
  // Daily/Weekly use the full lifetime average per operating day (since business launch).
  // Monthly is anchored explicitly to LAST MONTH'S actual total, so the goal is literally "beat last month."
  const suggestion = useMemo(()=>{
    const all = allSales.filter(s=>s.sale_date>=BUSINESS_START_DATE);
    const byDate = {};
    all.forEach(s=>{ byDate[s.sale_date]=(byDate[s.sale_date]||0)+s.total_price; });
    const activeDays = Object.keys(byDate).length;
    if(activeDays===0) return null;
    const totalAll = all.reduce((s,r)=>s+r.total_price,0);
    const avgPerActiveDay = totalAll/activeDays;
    const growth = 1+(growthPct/100);

    // Last full calendar month's actual total (for "beat last month")
    const now = new Date(today()+"T12:00:00Z");
    const lastMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()-1, 1, 12));
    const lastMonthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 12));
    const lmStartStr = lastMonthStart.toISOString().slice(0,10);
    const lmEndStr = lastMonthEnd.toISOString().slice(0,10);
    const lastMonthTotal = all.filter(s=>s.sale_date>=lmStartStr&&s.sale_date<=lmEndStr).reduce((s,r)=>s+r.total_price,0);
    const lastMonthName = lastMonthStart.toLocaleDateString("sw-TZ",{month:"long",year:"numeric",timeZone:BIZ_TZ});

    const sDaily = Math.round(avgPerActiveDay*growth/500)*500; // round to nearest 500 TZS
    const sWeekly = sDaily*6;   // siku 6 za kazi kwa wiki (Jumapili imefungwa)
    // Monthly goal: beat last month by the chosen growth % (falls back to daily*26 if no data last month yet)
    const sMonthly = lastMonthTotal>0
      ? Math.round(lastMonthTotal*growth/500)*500
      : sDaily*26;

    return { activeDays, avgPerActiveDay, sDaily, sWeekly, sMonthly, lastMonthTotal, lastMonthName, totalAll };
  },[allSales,growthPct]);

  function applySuggestion(){
    if(!suggestion) return;
    setDv(String(suggestion.sDaily));
    setWv(String(suggestion.sWeekly));
    setMv(String(suggestion.sMonthly));
  }

  const [malengoPreview,setMalengoPreview]=useState(null);
  function pct(cur,goal){ return goal>0 ? Math.round(cur/goal*100) : 0; }
  function sendMalengoReport(){
    // Export saved goals, matching progress; unsaved drafts are not active.
    const dGoal = Number(goals.daily)||0, wGoal = Number(goals.weekly)||0, mGoal = Number(goals.monthly)||0;
    const lines = [
      `🎯 *RIPOTI YA MALENGO / GOALS REPORT*`,
      `📅 ${new Date().toLocaleDateString("sw-TZ",{day:"numeric",month:"long",year:"numeric",timeZone:BIZ_TZ})}`,
      ``,
    ];
    if(dGoal>0) lines.push(`📆 Leo/Today: ${fmt(todayGross)} / ${fmt(dGoal)} (${pct(todayGross,dGoal)}%)`);
    if(wGoal>0) lines.push(`🗓️ Wiki/Week: ${fmt(wkG)} / ${fmt(wGoal)} (${pct(wkG,wGoal)}%)`);
    if(mGoal>0) lines.push(`📈 Mwezi/Month: ${fmt(moG)} / ${fmt(mGoal)} (${pct(moG,mGoal)}%)`);
    if(!dGoal && !wGoal && !mGoal) lines.push(`Hakuna malengo yaliyowekwa bado. / No goals set yet.`);
    const mixLine=(lbl,m)=>m.total>0?`   ${lbl}: 🍛 ${fmt(m.m.food.rev)} · 🥤 ${fmt(m.soft)} · 🍺🥃 ${fmt(m.alc)}`:null;
    const ml=[dGoal>0&&mixLine("Leo",goalMix.day),wGoal>0&&mixLine("Wiki",goalMix.wk),mGoal>0&&mixLine("Mwezi",goalMix.mo)].filter(Boolean);
    if(ml.length){ lines.push(``,`🍽️ *Chakula · Bila Pombe · Pombe / Food · Non-alc · Alcohol:*`); ml.forEach(l=>lines.push(l)); }
    if(suggestion && suggestion.lastMonthTotal>0){
      lines.push(``,`🏆 ${suggestion.lastMonthName}: ${fmt(suggestion.lastMonthTotal)}`);
    }
    lines.push(``,`— Unyamwezini Jiko La Bibi JJJ`);
    setMalengoPreview(lines.join("\n"));
  }

  function save(){if(dv)setGoal("daily",dv);if(wv)setGoal("weekly",wv);if(mv)setGoal("monthly",mv);setSaved(true);setTimeout(()=>setSaved(false),2000);}
  const inp={width:"100%",padding:"9px 12px",borderRadius:10,border:"2px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box"};
  return (
    <div style={{padding:"10px clamp(10px,3vw,20px) 24px",maxWidth:1000,margin:"0 auto"}}>
      <FocusDeck title="Malengo / Goals">
        <FocusPanel key="progress" sw="Maendeleo" en="Progress" icon="ti-target">
      <GoalProgressPanel goals={goals} daily={todayGross} weekly={wkG} monthly={moG} ready={history.ready} loading={history.loading} error={history.error}/>
      <button type="button" onClick={history.reload} disabled={history.loading} style={{width:"100%",minHeight:44,border:"1px solid "+t.border,borderRadius:10,background:t.cardBg,color:t.gold,fontWeight:700,marginBottom:10}}>{history.loading?"Inapakia / Loading":"Onyesha upya / Refresh history"}</button>
      {(goals.daily>0||goals.weekly>0||goals.monthly>0)&&(goalMix.day.total>0||goalMix.wk.total>0||goalMix.mo.total>0)&&<Card fold={"ml-mix"} foldDef={false} style={{padding:"1.2rem",marginBottom:10}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
          <IconBadge emoji="🍽️" color={t.gold}/>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Mchanganyiko wa Malengo / Goal Mix: Chakula vs Vinywaji</p>
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"0 0 12px",lineHeight:1.5}}>Kila lengo limejazwa na nini? / What is filling each goal?</p>
        {[["Leo / Today",goals.daily,goalMix.day],["Wiki / Week",goals.weekly,goalMix.wk],["Mwezi / Month",goals.monthly,goalMix.mo]].filter(([,g])=>g>0).map(([lb,g,m])=>{
          const w=v=>Math.min(100,Math.max(0,v/g*100));
          const wf=w(m.m.food.rev), ws2=Math.min(100-wf,w(m.soft)), wa=Math.min(100-wf-ws2,w(m.alc));
          return (<div key={lb} style={{marginBottom:14}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.text,marginBottom:5}}>
              <span>{lb}</span><span style={{color:t.dim2,fontWeight:600}}>{presenterMode?pct(m.total,g)+"%":fmt(m.total)+" / "+fmt(g)}</span>
            </div>
            <div style={{display:"flex",height:10,borderRadius:99,overflow:"hidden",background:t.border}}>
              <div style={{width:wf+"%",background:t.gr}}/><div style={{width:ws2+"%",background:t.bl}}/><div style={{width:wa+"%",background:t.pu}}/>
            </div>
            <div style={{display:"flex",flexWrap:"wrap",gap:"2px 12px",marginTop:5,fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>
              <span>🍛 {presenterMode?pct(m.m.food.rev,g)+"%":fmt(m.m.food.rev)}</span>
              <span>🥤 {presenterMode?pct(m.soft,g)+"%":fmt(m.soft)}</span>
              <span>🍺🥃 {presenterMode?pct(m.alc,g)+"%":fmt(m.alc)}</span>
            </div>
            {!presenterMode&&goalMix.foodShare!==null&&<div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,marginTop:4,fontStyle:"italic"}}>
              Kulenga / Aim: 🍛 ~{fmt(Math.round(g*goalMix.foodShare/500)*500)} · 🥤 ~{fmt(Math.round(g*goalMix.softShare/500)*500)} · 🍺🥃 ~{fmt(Math.round(g*goalMix.alcShare/500)*500)}
            </div>}
          </div>);
        })}
        <div style={{display:"flex",gap:10,flexWrap:"wrap",fontFamily:"sans-serif",fontSize:9,color:t.dim2}}>
          <span style={{display:"flex",alignItems:"center",gap:3}}><span style={{width:7,height:7,borderRadius:"50%",background:t.gr}}/>Chakula/Food</span>
          <span style={{display:"flex",alignItems:"center",gap:3}}><span style={{width:7,height:7,borderRadius:"50%",background:t.bl}}/>Bila Pombe/Non-alc</span>
          <span style={{display:"flex",alignItems:"center",gap:3}}><span style={{width:7,height:7,borderRadius:"50%",background:t.pu}}/>Pombe/Alcohol</span>
        </div>
        {!presenterMode&&goalMix.foodShare!==null&&<p style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,margin:"8px 0 0",lineHeight:1.5}}>"Kulenga/Aim" inatumia mchanganyiko wa kawaida wa mauzo yako yote ({Math.round(goalMix.foodShare*100)}% chakula). / "Aim" uses your all-time sales mix ({Math.round(goalMix.foodShare*100)}% food).</p>}
      </Card>}
        </FocusPanel>
        <FocusPanel key="recommend" sw="Mapendekezo" en="Recommendations" icon="ti-bulb">
      {history.ready&&suggestion ? (
        <Card fold={"ml-suggest"} glow style={{padding:"1.2rem"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
            <IconBadge emoji="🎯" color={t.gold}/>
            <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Pendekezo la Malengo / Suggested Goals</p>
          </div>
          <p style={{fontFamily:"sans-serif",fontSize:"11px",color:t.dim,margin:"8px 0 12px",lineHeight:1.6}}>
            Kutokana na siku {suggestion.activeDays} za mauzo halisi tangu {BUSINESS_START_DATE} (mauzo yote / all-time), {presenterMode ? <>wastani wa siku umehesabiwa kutoka <b style={{color:t.gold}}>{suggestion.activeDays}</b> siku za uendeshaji.</> : <>wastani wa mauzo kwa siku ni <b style={{color:t.gold}}>{fmt(Math.round(suggestion.avgPerActiveDay))}</b>. Jumla ya mauzo yote: <b style={{color:t.gold}}>{fmt(suggestion.totalAll)}</b>.</>}
          </p>
          {suggestion.lastMonthTotal>0 && (
            <div style={{background:t.gold+"10",border:"1px solid "+t.gold+"33",borderRadius:10,padding:"10px 12px",marginBottom:12}}>
              <p style={{fontFamily:"sans-serif",fontSize:"10px",color:t.dim,margin:0,lineHeight:1.6}}>
                🏆 <b>{suggestion.lastMonthName}</b> {presenterMode ? <>ilikuwa msingi (100%) wa lengo hili.</> : <>ulipata <b style={{color:t.gold}}>{fmt(suggestion.lastMonthTotal)}</b>.</>} Lengo la mwezi huu limewekwa kupita hilo kwa +{growthPct}%. / This month's goal is set to beat last month by +{growthPct}%.
              </p>
            </div>
          )}
          <div style={{marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:"10px",color:t.dim2,marginBottom:6}}>
              <span>Ukuaji Unaotarajiwa / Growth Target</span><span style={{fontWeight:700,color:t.gold}}>+{growthPct}%</span>
            </div>
            <div style={{display:"flex",gap:5}}>
              {[5,10,15,20,25].map(p=>(
                <button key={p} onClick={()=>setGrowthPct(p)} style={{flex:1,padding:"6px 4px",borderRadius:8,border:"1px solid "+(growthPct===p?t.gold:t.border),background:growthPct===p?t.gold+"18":"transparent",color:growthPct===p?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:11,fontWeight:growthPct===p?700:400,cursor:"pointer"}}>+{p}%</button>
              ))}
            </div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:14}}>
            <div style={{background:t.gold+"12",borderRadius:10,padding:"10px 6px",textAlign:"center"}}>
              <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,textTransform:"uppercase"}}>Kila Siku</div>
              <div style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:900,color:t.gold,marginTop:2}}>{presenterMode?"+"+growthPct+"%":fmt(suggestion.sDaily)}</div>
              {!presenterMode && goals.daily>0 && <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,marginTop:3}}>Sasa/Now: {fmt(goals.daily)}</div>}
            </div>
            <div style={{background:t.bl+"12",borderRadius:10,padding:"10px 6px",textAlign:"center"}}>
              <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,textTransform:"uppercase"}}>Kila Wiki</div>
              <div style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:900,color:t.bl,marginTop:2}}>{presenterMode?"+"+growthPct+"%":fmt(suggestion.sWeekly)}</div>
              {!presenterMode && goals.weekly>0 && <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,marginTop:3}}>Sasa/Now: {fmt(goals.weekly)}</div>}
            </div>
            <div style={{background:t.gr+"12",borderRadius:10,padding:"10px 6px",textAlign:"center"}}>
              <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,textTransform:"uppercase"}}>Kila Mwezi{suggestion.lastMonthTotal>0?" 🏆":""}</div>
              <div style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:900,color:t.gr,marginTop:2}}>{presenterMode?"+"+growthPct+"%":fmt(suggestion.sMonthly)}</div>
              {!presenterMode && goals.monthly>0 && <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,marginTop:3}}>Sasa/Now: {fmt(goals.monthly)}</div>}
            </div>
          </div>
          <p style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,margin:"0 0 12px",fontStyle:"italic",textAlign:"center"}}>
            "Sasa/Now" ni lengo lako linalotumika sasa hivi. Bonyeza chini kubadilisha kwenda kwenye hii pendekezo. / "Now" is your currently active goal. Tap below to switch to this suggestion instead.
          </p>
          <button disabled={presenterMode} onClick={applySuggestion} style={{width:"100%",background:"linear-gradient(135deg,"+t.gold+",#8a6008)",color:t.onGold,border:"none",borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            <i className="ti ti-wand"/> Tumia Pendekezo / Apply Suggestion
          </button>
        </Card>
      ) : (
        <Card style={{padding:"1.2rem"}}>
          <p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,margin:0,textAlign:"center"}}>{history.loading?"Inapakia historia / Loading history":history.error?"Historia haikupakia / History could not load":"Hakuna mauzo ya kutosha / Not enough sales data yet"}</p>
        </Card>
      )}
        </FocusPanel>
        <FocusPanel key="settings" sw="Mipangilio" en="Set goals" icon="ti-settings">
      {!presenterMode&&<Card fold={"ml-active"} style={{padding:"1.2rem"}}>
        <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 4px"}}>Malengo Yanayotumika Sasa / Currently Active Goals</p>
        <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"0 0 16px",lineHeight:1.5}}>
          Haya ndiyo malengo yanayoonyeshwa kwenye Maendeleo ya Sasa hapo juu na Leo/Ripoti. / These are the goals actually shown on the Current Progress above and on Leo/Ripoti — not the suggestion, unless you tap "Apply Suggestion".
        </p>
        {[[t.gold,"Lengo la Kila Siku / Daily Goal",dv,setDv],[t.bl,"Lengo la Wiki / Weekly Goal",wv,setWv],[t.gr,"Lengo la Mwezi / Monthly Goal",mv,setMv]].map(([color,label,val,setter])=><div key={label} style={{marginBottom:14}}>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}><div style={{width:8,height:8,borderRadius:"50%",background:color}}/><label style={{fontFamily:"sans-serif",fontSize:"11px",fontWeight:700,color}}>{label}</label></div>
          <input type="number" value={val} onChange={e=>setter(e.target.value)} placeholder="0" style={{...inp,borderColor:color+"44"}}/>
          {val&&<p style={{fontFamily:"sans-serif",fontSize:"11px",color,margin:"3px 0 0",opacity:0.8}}>{fmt(val)}</p>}
        </div>)}
        <button onClick={save} style={{width:"100%",background:saved?"linear-gradient(135deg,"+t.gr+",#009940)":"linear-gradient(135deg,"+t.gold+",#8a6008)",color:t.onGr,border:"none",borderRadius:12,padding:13,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:"pointer",transition:"all 0.3s"}}>
          {saved?"✓ Imehifadhiwa! / Saved!":"Hifadhi Malengo / Save Goals"}
        </button>
      </Card>}
        </FocusPanel>
        <FocusPanel key="share" sw="Ripoti" en="Share report" icon="ti-brand-whatsapp">
      <button disabled={!history.ready} onClick={sendMalengoReport} style={{width:"100%",background:"rgba(37,211,102,0.12)",color:t.waInk,border:"1px solid rgba(37,211,102,0.3)",borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:"pointer",marginTop:10,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
        <i className="ti ti-brand-whatsapp"/> Tuma Ripoti ya Malengo / Send Goals Report
      </button>
        </FocusPanel>
      </FocusDeck>
      <ReportPreviewModal text={malengoPreview} onClose={()=>setMalengoPreview(null)}/>
    </div>
  );
}

/* ═══ TAB 5: AKILI ═══ */

// ═══ AKILI V4.0-132 — financial command center (selected range, recorded daily expenses) ═══
function AkiliHero({sales,costs,itemCosts,start,end,gross,spend,net,margin,includeStaffCosts=true,loading=false,drivers}){
  const {t,dark,presenterMode}=useT();
  const payroll=useMonthlyStaff138(start,end,includeStaffCosts);
  const [chartMode,setChartMode]=useState("cum");
  const [heatMode,setHeatMode]=useState("sales");
  const [picked,setPicked]=useState(null);
  const money=n=>presenterMode?"TZS •••":"TZS "+Number(n||0).toLocaleString("en-US",{maximumFractionDigits:0});
  const dt=d=>new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"});
  const short=d=>d.slice(8)+"/"+d.slice(5,7);
  const D=useMemo(()=>{
    if(!start||!end||start>end) return {days:[],heat:[],opening:0,best:null,worst:null,records:0};
    const from=start>hrAdd(end,-119)?start:hrAdd(end,-119);
    const by={}, row=d=>by[d]||(by[d]={d,s:0,c:0,records:0,goods:0,staff:0,operations:0,purchases:0,item:0});
    sales.forEach(x=>{if(x.sale_date>=start&&x.sale_date<=end){const r=row(x.sale_date);r.s+=Number(x.total_price)||0;const v=saleCost(x,itemCosts);r.c+=v;r.goods+=v;r.item+=v;r.records++;}});
    costs.forEach(x=>{if(x.cost_date>=start&&x.cost_date<=end){const r=row(x.cost_date);const v=Number(x.amount)||0,k=costGroup138(x.category);if(k==="goods")r.purchases+=v;else if(k!=="staff"||includeStaffCosts){r.c+=v;r[k]+=v;}r.records++;}});
    const rows=Object.values(by);
    const opening=rows.filter(r=>r.d<from).reduce((sum,r)=>sum+r.s-r.c,0);
    let run=opening;
    const days=[];
    for(let d=from;d<=end;d=hrAdd(d,1)){
      const r=by[d]||{d,s:0,c:0,records:0,goods:0,staff:0,operations:0,purchases:0,item:0};
      const balance=r.s-r.c;run+=balance;days.push({...r,balance,cum:run});
    }
    const best=rows.filter(r=>r.s>0).sort((a,b)=>b.s-a.s||a.d.localeCompare(b.d))[0]||null;
    const worst=rows.filter(r=>r.s-r.c<0).sort((a,b)=>(a.s-a.c)-(b.s-b.c)||a.d.localeCompare(b.d))[0]||null;
    // Calendar rows are real Mon–Sun weeks; dates outside the selected range are blank.
    const mon=d=>hrAdd(d,-((new Date(d+"T12:00:00Z").getUTCDay()+6)%7));
    const first=mon(start)>hrAdd(mon(end),-77)?mon(start):hrAdd(mon(end),-77);
    const heat=[];
    for(let w=first;w<=mon(end);w=hrAdd(w,7)){
      const cells=Array.from({length:7},(_,i)=>{
        const d=hrAdd(w,i);if(d<start||d>end)return null;
        const r=by[d]||{d,s:0,c:0,records:0,goods:0,staff:0,operations:0,purchases:0,item:0};return {...r,balance:r.s-r.c};
      });
      heat.push({w,cells});
    }
    return {days,heat,opening,best,worst,records:rows.reduce((a,r)=>a+r.records,0)};
  },[sales,costs,itemCosts,start,end]);
  const days=D.days,n=days.length;
  const chosen=days.findIndex(x=>x.d===picked), ix=chosen<0?Math.max(0,n-1):chosen;
  const selected=days[ix], hasRecords=D.records>0;
  const selectedHeat=D.heat.flatMap(w=>w.cells).find(x=>x&&x.d===picked);
  const heatCells=D.heat.flatMap(w=>w.cells).filter(Boolean);
  const heatMax=Math.max(1,...heatCells.filter(r=>r.records>0).map(r=>Math.abs(heatMode==="sales"?r.s:r.balance)));
  const blend=(base,v)=>base+["26","48","80","BC","FF"][Math.max(0,Math.min(4,Math.ceil(v/heatMax*5)-1))];
  const heatColor=r=>!r.records?t.bg3:heatMode==="sales"?(r.s>0?blend(t.gold2,r.s):t.bg4):r.balance===0?t.bg4:blend(r.balance>0?t.gr:t.rd,Math.abs(r.balance));
  const hdr={fontFamily:"system-ui,sans-serif",fontWeight:800,fontSize:17,color:t.text,lineHeight:1.25,margin:"0 0 3px"};
  const sub={fontFamily:"system-ui,sans-serif",fontSize:11.5,color:t.dim,lineHeight:1.45,margin:"0 0 12px"};
  const pill=on=>({flex:"1 1 0",minWidth:0,minHeight:44,borderRadius:10,border:"1px solid "+(on?t.gold:t.border),background:on?t.gold+"16":t.bg4,color:on?t.gold:t.text,fontSize:11.5,fontWeight:on?800:600,padding:"6px 7px",cursor:"pointer",lineHeight:1.3});
  const ink="#F5F7FA", muted="#CCD7E6", gold="#F4D48A", good="#6EE7B7", bad="#FDA4AF";
  const marginKnown=gross>0&&hasRecords&&!loading;
  const gaugeMin=Math.min(-20,Math.floor(margin/20)*20),gaugeMax=Math.max(60,Math.ceil(margin/20)*20);
  const gP=v=>Math.max(0,Math.min(1,(v-gaugeMin)/(gaugeMax-gaugeMin)));
  const point=f=>[160+105*Math.cos(Math.PI*(1-f)),124-105*Math.sin(Math.PI*(1-f))];
  const arc=(a,b)=>{const p=point(a),q=point(b);return "M"+p.join(" ")+" A105 105 0 "+(b-a>.5?1:0)+" 1 "+q.join(" ");}
  const needle=point(gP(margin));
  const guide=loading?"Inapakia / Loading":!hasRecords?"Hakuna rekodi / No records":gross<=0?"Hakuna mauzo yaliyorekodiwa / No recorded sales":spend===0?"Hakuna gharama zilizorekodiwa / No recorded expenses":net<0?"Hasara iliyorekodiwa / Recorded loss":margin<15?"Faida ndogo / Thin recorded margin":margin<30?"Faida chanya / Positive recorded margin":"Faida ya juu / High recorded margin";
  const mColor=net<0?bad:margin<15?gold:good;
  const series=days.map(r=>chartMode==="cum"?r.cum:r.balance);
  const min=Math.min(0,...series),max=Math.max(0,...series),spread=Math.max(1,max-min);
  const W=336,H=168,L=presenterMode?13:50,R=9,T=12,B=27;
  const innerW=W-L-R,innerH=H-T-B;
  const X=i=>L+(n<=1?innerW/2:i*innerW/(n-1));
  const Y=v=>T+(max-v)/spread*innerH;
  const zero=Y(0);
  const compact=v=>{const a=Math.abs(v),f=a>=1000000?(a/1000000).toFixed(a>=10000000?0:1).replace(/\.0$/,"")+"m":a>=1000?(a/1000).toFixed(a>=10000?0:1).replace(/\.0$/,"")+"k":Math.round(a).toString();return (v<0?"−":"")+f;};
  const ticks=Array.from(new Set([max,(max+min)/2,min,0])).sort((a,b)=>b-a).filter((v,i,a)=>v===0||a.filter(q=>q===0).every(q=>Math.abs(Y(v)-Y(q))>11));
  const labelColor=dark?"#9EB1C9":"#526581";
  const lineColor=dark?"#F4D48A":"#9A6D17";
  const split=costGroups138(costs,sales.reduce((a,r)=>a+saleCost(r,itemCosts),0),includeStaffCosts);
  const unknownCost=sales.filter(r=>unitCostForSale(r,itemCosts)===null).length;
  const dateRow=r=><><div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:6,marginTop:8}}>
    {[["Mauzo / Sales",r.s,t.gold],["Bidhaa + uendeshaji / Goods + operations",r.goods+r.operations,t.rd],["Faida ya makadirio / Est. profit",r.balance,r.balance<0?t.rd:t.gr]].map(([l,v,c])=><div key={l} style={{minWidth:0,background:t.bg4,padding:"8px 5px",borderRadius:9}}><span style={{fontSize:10,color:t.dim,display:"block",lineHeight:1.3}}>{l}</span><b style={{fontSize:12.5,color:c,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere"}}>{money(v)}</b></div>)}
  </div><div style={{display:"grid",gap:4,fontSize:11,color:t.dim,marginTop:6}}><span>{COST_GROUP_LABELS_138.goods}: <b>{money(r.goods)}</b></span><span>{COST_GROUP_LABELS_138.operations}: <b>{money(r.operations)}</b></span><span>{includeStaffCosts?"Faida inajumuisha malipo yaliyorekodiwa; tazama malipo kwa mwezi. / Profit includes recorded staff pay; see monthly pay.":"Faida bila malipo ya wafanyakazi / Profit excludes staff pay."}</span></div></>;
  return <div style={{fontFamily:"system-ui,sans-serif",minWidth:0}}>
    <section aria-label="Hali ya biashara / Business snapshot" style={{background:"radial-gradient(ellipse at right top,#294263 0%,transparent 55%),linear-gradient(145deg,#0B1F45,#0A1629 78%)",border:"1px solid #C9A34A45",borderRadius:21,padding:16,marginBottom:12,color:ink,boxShadow:dark?"0 12px 32px #0005":"0 10px 24px #0B1F4526"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
        <div style={{minWidth:0}}><div style={{fontSize:11,fontWeight:750,color:gold}}>AKILI · JIKO LA BIBI JJJ</div><h2 style={{fontSize:22,fontWeight:800,lineHeight:1.2,margin:"4px 0 5px"}}>Hali ya biashara / Business snapshot</h2></div>
        <i className="ti ti-chart-donut-3" aria-hidden="true" style={{fontSize:30,color:gold,flexShrink:0}}/>
      </div>
      <p style={{fontSize:11.5,color:muted,margin:"0 0 14px",lineHeight:1.45}}>{start} – {end} · {includeStaffCosts?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded"}</p>
      <div style={{fontSize:12,color:muted,fontWeight:650}}>Faida ya makadirio / Est. profit</div>
      <div style={{fontSize:"clamp(25px,8vw,43px)",fontWeight:850,lineHeight:1.18,color:net<0?bad:good,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere",margin:"4px 0 12px"}}>{loading||!hasRecords?"—":money(net)}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
        {[["Mauzo / Sales",gross,gold],["Gharama / Costs",spend,bad]].map(([label,value,color])=><div key={label} style={{minWidth:0,border:"1px solid #ffffff22",borderRadius:12,padding:11,background:"#ffffff0e"}}><div style={{fontSize:11,color:muted,marginBottom:5}}>{label}</div><b style={{fontSize:"clamp(15px,4.6vw,23px)",color,fontWeight:800,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere"}}>{loading||!hasRecords?"—":money(value)}</b></div>)}
      </div>
      <CostSplit138 groups={split} staff={includeStaffCosts} ready={!loading&&hasRecords} ink/>
      {!loading&&hasRecords&&<p style={{color:muted,fontSize:12}}>Matumizi / Recorded spending: <b>{money(split.cashSpending)}</b> · Salio / Recorded cash surplus: <b>{money(gross-split.cashSpending)}</b></p>}
      {unknownCost>0&&<p role="status" style={{color:gold,fontSize:12}}>{unknownCost} sales records lack unit costs; estimated profit may be overstated.</p>}
      <div style={{fontSize:11.5,color:muted,lineHeight:1.45,marginTop:10}}>{!loading&&<span style={{display:"block",fontWeight:700,marginBottom:4}}>{sales.length} rekodi za mauzo / Sales records</span>}{FINANCE_FORMULA}</div>
      <div style={{borderTop:"1px solid #ffffff24",marginTop:14,paddingTop:12}}>
        <div style={{fontSize:12,fontWeight:750,color:muted,textAlign:"center"}}>Asilimia ya faida / Recorded margin</div>
        <svg viewBox="0 0 320 152" width="100%" role="img" aria-label={marginKnown?"Asilimia ya faida / Recorded margin "+margin+"%":"Recorded margin unavailable"} style={{maxWidth:330,display:"block",margin:"0 auto"}}>
          <path d={arc(0,1)} stroke="#ffffff1e" strokeWidth="15" fill="none" strokeLinecap="round"/>
          {marginKnown&&<>
            {[[-1e9,0,bad],[0,15,gold],[15,30,"#98C9A6"],[30,1e9,good]].map(([a,b,c],i)=><path key={i} d={arc(gP(a),gP(b))} stroke={c} strokeWidth="14" fill="none" opacity=".77"/>)}
            <circle cx={needle[0]} cy={needle[1]} r="7" fill="#fff" stroke="#0B1F45" strokeWidth="2.5"/>
          </>}
          <text x="160" y="97" fontSize="36" fontWeight="850" textAnchor="middle" fill={marginKnown?mColor:muted}>{marginKnown?margin+"%":"—"}</text>
          <text x="160" y="116" fontSize="10" textAnchor="middle" fill={muted}>MARGIN / FAIDA</text>
          <text x="55" y="145" fontSize="11" fill={muted} textAnchor="middle">{gaugeMin}%</text><text x="265" y="145" fontSize="11" fill={muted} textAnchor="middle">{gaugeMax}%</text>
          {marginKnown&&<text x="160" y="145" fontSize="10" fill={muted} textAnchor="middle">0% = sawa / break-even</text>}
        </svg>
        <div style={{textAlign:"center",fontSize:12.5,fontWeight:750,color:marginKnown?mColor:muted}}>{guide}</div>
        {hasRecords&&!loading&&gross>0&&spend>0&&<div style={{fontSize:11,color:muted,textAlign:"center",marginTop:5}}>Gharama / Costs: {Math.round(spend/gross*100)}% ya mauzo / of sales</div>}
      </div>
    </section>
    <Card style={{padding:14}}>
      <h3 style={hdr}>Hatua inayofuata / Next action</h3>
      <p style={sub}>{loading?"Inapakia / Loading":!hasRecords?"Kagua ulinganishaji wa data; hakuna rekodi zilizopakiwa. / Check sync; no records loaded.":gross<=0?"Kagua rekodi za mauzo na gharama kabla ya kutathmini faida. / Verify sales and expenses before judging profitability.":spend===0?"Thibitisha kuwa gharama zimeingizwa kabla ya kutegemea margin. / Confirm expenses are recorded before relying on the margin.":net<0?"Kagua siku za hasara na gharama kubwa kabla ya kuongeza matumizi. / Review loss days and large expenses before increasing spend.":margin<15?"Kagua gharama na sehemu za chakula; faida iliyorekodiwa ni ndogo. / Review costs and food portions; recorded margin is thin.":"Linganisha siku zenye mauzo mengi na gharama ili kupanga ununuzi na zamu. / Compare peak sales and expenses to plan purchasing and shifts."}</p>
      {!loading&&<div style={{display:"grid",gap:8}}>
        {[[D.best,"Siku bora ya mauzo / Highest sales day",t.gold,r=>r.s],[D.worst,"Siku yenye hasara kubwa / Largest daily loss",t.rd,r=>r.s-r.c]].filter(a=>a[0]).map(([r,label,c,val])=><div key={label} style={{borderLeft:"3px solid "+c,background:t.bg4,borderRadius:"0 10px 10px 0",padding:"9px 10px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:7}}><div style={{minWidth:0}}><div style={{fontSize:11.5,fontWeight:750,color:t.text}}>{label}</div><div style={{fontSize:11,color:t.dim}}>{dt(r.d)}</div></div><b style={{color:c,fontSize:12.5,overflowWrap:"anywhere",textAlign:"right"}}>{money(val(r))}</b></div>)}
      </div>}
    </Card>
    {drivers&&<ProfitDrivers139 data={drivers.data} status={drivers.status} onRetry={drivers.retry}/>}
    <Card style={{padding:14}}>
      <h3 style={hdr}>Mwenendo wa faida / Profit trend</h3>
      <p style={sub}>Faida inafuata tarehe halisi za rekodi / Profit follows recorded dates. Siku zilizoonyeshwa / Displayed days: {n?dt(days[0].d)+" – "+dt(days[n-1].d):"—"}</p>
      <div style={{display:"flex",gap:6,marginBottom:10}} role="group" aria-label="Aina ya chati / Chart mode">
        <button type="button" style={pill(chartMode==="cum")} aria-pressed={chartMode==="cum"} onClick={()=>setChartMode("cum")}>Jumla / Running total</button>
        <button type="button" style={pill(chartMode==="daily")} aria-pressed={chartMode==="daily"} onClick={()=>setChartMode("daily")}>Kila siku / Daily</button>
      </div>
      {loading||!hasRecords||!n?<p style={{...sub,margin:"14px 0"}}>{loading?"Inapakia / Loading":"Hakuna rekodi za kuchora / No records to plot"}</p>:<>
        {chartMode==="cum"&&days[0].d!==start&&<p style={{fontSize:11,color:t.dim,margin:"2px 0 8px"}}>Siku 120 za mwisho; jumla inajumuisha faida ya kipindi cha awali. / Last 120 days; running total includes the earlier period profit of {money(D.opening)}.</p>}
        <svg viewBox={"0 0 "+W+" "+H} width="100%" role="img" aria-label={chartMode==="cum"?"Faida iliyojumlishwa / Running profit":"Faida kila siku / Daily profit"} style={{display:"block",overflow:"visible"}}>
          {ticks.map(v=><g key={v}><line x1={L} x2={W-R} y1={Y(v)} y2={Y(v)} stroke={v===0?t.dim2:t.border} strokeWidth={v===0?1.15:.7} strokeDasharray={v===0?"4 3":"3 4"}/>{!presenterMode&&<text x={L-5} y={Y(v)+3} fontSize="10" textAnchor="end" fill={labelColor}>{compact(v)}</text>}</g>)}
          {chartMode==="daily"?days.map((r,i)=>{const q=Y(r.balance),bw=Math.max(1,Math.min(17,innerW/Math.max(1,n)*.67));return <rect key={r.d} x={X(i)-bw/2} y={Math.min(zero,q)} width={bw} height={Math.abs(zero-q)} rx={Math.min(2,bw/2)} fill={r.balance<0?t.rd:t.gr} opacity={i===ix?1:.68}/>;}):<>
            {n>1&&<polyline fill="none" stroke={lineColor} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={series.map((v,i)=>X(i)+","+Y(v)).join(" ")}/>}
            {series.map((v,i)=>(n<=14||i===ix||i===n-1)&&<circle key={i} cx={X(i)} cy={Y(v)} r={i===ix?4:2.2} fill={v<0?t.rd:t.gr} stroke={t.cardBg} strokeWidth=".7"/>)}
          </>}
          <line x1={X(ix)} x2={X(ix)} y1={T} y2={H-B} stroke={t.bl} strokeWidth="1.1" strokeDasharray="3 3"/>
          <circle cx={X(ix)} cy={Y(series[ix])} r="4" fill={series[ix]<0?t.rd:t.gr} stroke={t.text} strokeWidth=".8"/>
          {n===1?<text x={L+innerW/2} y={H-6} textAnchor="middle" fontSize="10" fill={labelColor}>{short(days[0].d)}</text>:<>
            <text x={L} y={H-6} fontSize="10" fill={labelColor}>{short(days[0].d)}</text>
            {n>2&&<text x={L+innerW/2} y={H-6} textAnchor="middle" fontSize="10" fill={labelColor}>{short(days[Math.floor((n-1)/2)].d)}</text>}
            <text x={W-R} y={H-6} fontSize="10" fill={labelColor} textAnchor="end">{short(days[n-1].d)}</text>
          </>}
        </svg>
        {!presenterMode&&<div style={{fontSize:10,color:t.dim,margin:"0 0 6px"}}>TZS · k = elfu / thousand · m = milioni / million</div>}
        <div style={{display:"flex",gap:8,alignItems:"center",marginTop:4}}>
          <button aria-label="Siku iliyopita / Previous day" type="button" disabled={ix<=0} onClick={()=>setPicked(days[ix-1].d)} style={{...pill(false),flex:"0 0 44px",opacity:ix<=0?.4:1}}>‹</button>
          <input aria-label="Chagua siku / Select day" type="range" min={0} max={Math.max(0,n-1)} value={ix} disabled={n<2} onChange={e=>setPicked(days[Number(e.target.value)].d)} style={{width:"100%",minWidth:0,flex:1,accentColor:t.gold,margin:0}}/>
          <button aria-label="Siku inayofuata / Next day" type="button" disabled={ix>=n-1} onClick={()=>setPicked(days[ix+1].d)} style={{...pill(false),flex:"0 0 44px",opacity:ix>=n-1?.4:1}}>›</button>
        </div>
        <div aria-live="polite" style={{background:t.bg3,borderRadius:12,padding:10,marginTop:8}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}><b style={{fontSize:12,color:t.text}}>{dt(selected.d)}</b><b style={{fontSize:13,color:series[ix]<0?t.rd:t.gr,overflowWrap:"anywhere"}}>{chartMode==="cum"?"Jumla / Total: ":"Siku / Day: "}{money(series[ix])}</b></div>
          {selected.records?dateRow(selected):<div style={{fontSize:11.5,color:t.dim,marginTop:7}}>Hakuna rekodi za siku hii. / No records for this day.</div>}
        </div>
      </>}
    </Card>
    <Card style={{padding:14}}>
      <MonthlyStaff138 {...payroll} staff={includeStaffCosts}/>
      <h3 style={hdr}>Kalenda ya biashara / Activity heatmap</h3>
      <p style={sub}>Hadi wiki 12 za mwisho ndani ya kipindi. / Up to 12 most recent weeks inside selected period.</p>
      <div style={{display:"flex",gap:6,marginBottom:10}} role="group" aria-label="Aina ya kalenda / Calendar mode">
        <button type="button" style={pill(heatMode==="sales")} aria-pressed={heatMode==="sales"} onClick={()=>setHeatMode("sales")}>Mauzo / Sales</button>
        <button type="button" style={pill(heatMode==="balance")} aria-pressed={heatMode==="balance"} onClick={()=>setHeatMode("balance")}>Faida ya makadirio / Est. profit</button>
      </div>
      {loading?<p style={sub}>Inapakia / Loading</p>:<>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:4,alignItems:"center"}}>
          {["Jtt","Jnn","Jtn","Alh","Iju","Jmo","Jpi"].map((d,i)=><span key={d} title={["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i]} style={{fontSize:10,color:t.dim2,textAlign:"center",fontWeight:700}}>{d}</span>)}
          {D.heat.flatMap(w=>w.cells.map((r,i)=>r?<button key={r.d} type="button" aria-label={dt(r.d)+(r.records?(heatMode==="sales"?", Mauzo / Sales ":", Faida ya makadirio / Est. profit ")+money(heatMode==="sales"?r.s:r.balance):", Hakuna rekodi / No records")} aria-pressed={r.d===picked} onClick={()=>setPicked(r.d)} style={{position:"relative",minWidth:0,height:43,minHeight:40,padding:0,borderRadius:7,background:heatColor(r),border:r.d===picked?"2px solid "+t.bl:"1px solid "+t.border,cursor:"pointer",color:t.text,fontSize:11,fontWeight:r.d===picked?850:650}}><span style={{display:"inline-block",padding:"2px 3px",borderRadius:4,background:r.records?t.bg2:"transparent"}}>{r.d.slice(8)}</span></button>:<span key={w.w+"-"+i} aria-hidden="true"/>))}
        </div>
        <div style={{display:"flex",flexWrap:"wrap",gap:"5px 10px",alignItems:"center",fontSize:10.5,color:t.dim,margin:"11px 0"}}>
          <span><i style={{background:t.bg3,border:"1px solid "+t.border,display:"inline-block",width:10,height:10,borderRadius:3,marginRight:4}}/>Hakuna rekodi / No records</span>
          {heatMode==="sales"?<span><i style={{background:t.gold2,display:"inline-block",width:10,height:10,borderRadius:3,marginRight:4}}/>Mauzo mengi / Higher sales</span>:<><span><i style={{background:t.gr,display:"inline-block",width:10,height:10,borderRadius:3,marginRight:4}}/>Faida / Positive</span><span><i style={{background:t.rd,display:"inline-block",width:10,height:10,borderRadius:3,marginRight:4}}/>Hasara / Negative</span></>}
          <span>Rangi kali = zaidi / Stronger color = larger magnitude</span>
        </div>
        <div aria-live="polite" style={{background:t.bg3,borderRadius:12,padding:10}}>
          {selectedHeat?<><b style={{fontSize:12,color:t.text}}>{dt(selectedHeat.d)}</b>{selectedHeat.records?dateRow(selectedHeat):<p style={{fontSize:11.5,color:t.dim,margin:"5px 0 0"}}>Hakuna rekodi / No records loaded.</p>}</>:<span style={{fontSize:11.5,color:t.dim}}>Gusa siku kwa maelezo / Tap a day for details</span>}
        </div>
      </>}
    </Card>
  </div>;
}

// V140 — item-level contribution uses actual recorded sales and the current configured unit cost.
// It is not Faida (full business profit); mixed serving units and unknown/zero costs are excluded.
const PRODUCT_KIND_140={all:"Zote / All",food:"Chakula / Food",soft:"Bila pombe / Soft drinks",beer:"Bia / Beer",spirits:"Pombe kali / Spirits"};
const PRODUCT_STATUS_140={star:"Tangaza / Promote candidate",price:"Kagua bei / Review price",visibility:"Jaribu mwonekano / Test visibility",review:"Kagua menyu / Review assortment",negative:"Chini ya gharama / Below cost",sample:"Sampuli ndogo / Limited sample",missing:"Gharama haijawekwa / Cost missing",zero:"Hakiki gharama sifuri / Verify zero cost",mixed:"Vipimo tofauti / Mixed servings",unknown:"Bidhaa haijatambuliwa / Unknown product",invalid:"Hakiki rekodi / Verify records",inactive:"Haipo kwenye menyu / Inactive item",stock:"Hakiki stoo / Check stock"};
const productNumber140=v=>v!==null&&v!==undefined&&String(v).trim()!==""&&Number.isFinite(Number(v))?Number(v):null;
function productCatalog140(customItems=[],menuEdits={}){
  const cm=Object.fromEntries(customItems.map(c=>[c.id,c.sectionName||""]));
  const built=menu.map(m=>{
    const it=withEdit(m,menuEdits),kind=classifyItem(m.id,m.section,it.name.sw,cm);
    return {id:m.id,name:it.name.sw,kind,mixed:!!(m.sizes||m.choices||kind==="spirits"),hidden:!!menuEdits[m.id]?.hidden,packaged:m.section==="vinywaji"&&kind!=="spirits"&&!m.sizes&&!m.choices};
  });
  const custom=customItems.map(c=>{
    const kind=classifyItem(c.id,"",c.sw,cm);
    return {id:c.id,name:c.sw||c.id,kind,mixed:kind==="spirits",hidden:!!menuEdits[c.id]?.hidden,packaged:kind==="beer"||kind==="soft"&&/baridi|cold drink|soda|chupa|bottle|can\b/i.test((c.sectionName||"")+" "+c.sw)};
  });
  return [...built,...custom];
}
function productIntelligence140(sales=[],itemCosts={},catalog=[],stock={},stockQty={}){
  const cat=new Map(catalog.map(c=>[c.id,c])),m=new Map();let unidentified=0,unidentifiedRevenue=0,invalidRevenue=0;
  for(const s of sales){
    const id=s.item_id,rev=productNumber140(s.total_price),qty=productNumber140(s.quantity);
    if(rev===null)invalidRevenue++;
    if(!id){unidentified++;unidentifiedRevenue+=rev??0;continue;}
    const old=m.get(id)||{id,name:s.item_name||String(id),qty:0,rev:0,records:0,invalid:false};
    old.records++;old.rev+=rev??0;old.qty+=qty??0;
    // Signed refund/correction is supported if unit/revenue signs agree; zero-unit rows have no unit basis.
    if(rev===null||qty===null||qty===0||qty>0&&rev<0||qty<0&&rev>0)old.invalid=true;
    m.set(id,old);
  }
  const rows=[...m.values()].map(r=>{
    const c=cat.get(r.id),unitCost=Object.prototype.hasOwnProperty.call(itemCosts,r.id)?productNumber140(itemCosts[r.id]):null;
    const reason=!c?"unknown":r.invalid||r.qty<=0||r.rev<=0?"invalid":c.mixed?"mixed":unitCost===null||unitCost<0?"missing":unitCost===0?"zero":null;
    const eligible=!reason,avg=eligible?r.rev/r.qty:null,contribution=eligible?r.rev-r.qty*unitCost:null,unitContribution=eligible?avg-unitCost:null;
    const q=productNumber140(stockQty[r.id]);
    const blocked=!!stock[r.id]||!!c?.packaged&&q!==null&&q>=0&&q<=INV_LOW;
    return {...r,name:c?.name||r.name,kind:c?.kind||"unknown",eligible,reason,unitCost,avg,contribution,unitContribution,margin:eligible?contribution/r.rev*100:null,hidden:!!c?.hidden,blocked,stockUnknown:!!c?.packaged&&(q===null||q<0)};
  });
  const median=a=>{const s=[...a].sort((x,y)=>x-y),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;};
  const benchmarks={};
  for(const k of ["food","soft","beer","spirits"]){
    const eligible=rows.filter(r=>r.kind===k&&r.eligible&&!r.hidden&&r.qty>=3);
    if(eligible.length>=2)benchmarks[k]={n:eligible.length,qty:median(eligible.map(r=>r.qty)),unit:median(eligible.map(r=>r.unitContribution))};
  }
  for(const r of rows){
    const b=benchmarks[r.kind];
    r.status=r.reason|| (r.hidden?"inactive":r.contribution<0?"negative":r.blocked?"stock":r.qty<3||!b?"sample":r.qty>=b.qty?(r.unitContribution>=b.unit&&r.contribution>0?"star":"price"):(r.unitContribution>=b.unit&&r.contribution>0?"visibility":"review"));
  }
  const known=rows.filter(r=>r.eligible),revenue=rows.reduce((n,r)=>n+r.rev,unidentifiedRevenue);
  return {rows:rows.sort((a,b)=>b.rev-a.rev||a.name.localeCompare(b.name)),revenue,eligibleRevenue:known.reduce((n,r)=>n+r.rev,0),contribution:known.reduce((n,r)=>n+r.contribution,0),eligibleCount:known.length,unknownCount:rows.length-known.length,unidentified,invalidRevenue,benchmarks};
}
function productTarget140(row,target){
  if(!row?.eligible||!Number.isFinite(target)||target<=0||target>=100)return null;
  return Math.ceil(row.unitCost/(1-target/100)/100)*100;
}
function productAdvisor140(data){
  const compact=r=>({name:r.name,kind:r.kind,sales:r.rev,units:r.qty,contribution:r.contribution,margin:r.margin,status:r.status,stockUnknown:r.stockUnknown});
  const eligible=data.rows.filter(r=>r.eligible).sort((a,b)=>b.contribution-a.contribution);
  return {soldProducts:data.rows.length,eligibleProducts:data.eligibleCount,excludedProducts:data.unknownCount,eligibleSales:data.eligibleRevenue,recordedSales:data.revenue,eligibleContribution:data.contribution,
    leaders:eligible.slice(0,5).map(compact),review:data.rows.filter(r=>["negative","missing","zero","price","mixed","stock","invalid","unknown"].includes(r.status)).slice(0,5).map(compact),candidates:data.rows.filter(r=>r.status==="star"||r.status==="visibility").slice(0,5).map(compact),
    definition:"Recorded sales minus current configured unit cost × net units, eligible single-unit products only. Not full Faida; excludes recorded purchases, staff and operations. Missing/zero or mixed units excluded, no historical cost or recipe ledger. Promotion candidates use category median net units and contribution per unit, at least 3 net units and 2 eligible active products. Verify availability and costs; not a forecast."};
}
function ProductIntelligence140({data,ready=true,loading=false,error=false,start,end}){
  const {t,presenterMode}=useT();
  const [kind,setKind]=useState("all"),[sort,setSort]=useState("contribution"),[limit,setLimit]=useState(5),[picked,setPicked]=useState(null),[target,setTarget]=useState(40),[decision,setDecision]=useState(null);
  if(presenterMode)return null;
  const list=data.rows.filter(r=>kind==="all"||r.kind===kind);
  const shown=decision?list.filter(r=>r.status===decision):list;
  const ranked=(sort==="contribution"?shown.filter(r=>r.eligible).sort((a,b)=>b.contribution-a.contribution):sort==="review"?shown.filter(r=>!["star","visibility"].includes(r.status)).sort((a,b)=>Number(b.status==="negative")-Number(a.status==="negative")||b.rev-a.rev):[...shown].sort((a,b)=>b.rev-a.rev));
  const focus=ranked.find(r=>r.id===picked);
  const targetPrice=productTarget140(focus,target);
  const coverage=data.invalidRevenue===0&&data.revenue>0&&data.eligibleRevenue>=0&&data.eligibleRevenue<=data.revenue?data.eligibleRevenue/data.revenue*100:null;
  const max=Math.max(1,...ranked.map(r=>Math.abs(sort==="contribution"?r.contribution:r.rev)));
  const label=sort==="contribution"?"Mchango / Contribution":"Mauzo / Sales";
  const money=v=>v===null?"—":fmt(v);
  const pill=on=>({minWidth:0,minHeight:43,padding:"5px 7px",border:"1px solid "+(on?t.gold:t.border),background:on?t.gold+"18":t.bg4,color:on?t.gold:t.text,borderRadius:9,fontSize:11,fontWeight:700,overflowWrap:"anywhere"});
  const color=r=>["star","visibility"].includes(r.status)?t.gr:r.status==="negative"?t.rd:["price","missing","zero","stock","invalid","mixed"].includes(r.status)?t.gold:t.dim;
  return <section aria-label="Akili ya bidhaa / Product intelligence" style={{minWidth:0,fontFamily:"system-ui,sans-serif",color:t.text,margin:"10px 0"}}>
    <div style={{background:"linear-gradient(145deg,#0B1F45,#162D48)",border:"1px solid #D4AF3755",borderRadius:17,padding:13,color:"#F8FAFC"}}>
      <h3 style={{fontSize:19,fontWeight:850,margin:0}}>Akili ya bidhaa / Product intelligence</h3>
      <p style={{fontSize:11,color:"#CBD5E1",margin:"4px 0 9px",lineHeight:1.4}}>{start} – {end} · Mauzo − gharama za bidhaa zilizouzwa / Sales less configured item costs. Si Faida / Not full profit.</p>
      {!ready?<p role="status" style={{fontSize:12,color:"#F4D48A"}}>{error?"Rekodi hazikupatikana / Records unavailable":loading?"Inapakia / Loading":"Inasubiri takwimu / Waiting for data"}</p>:<>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7}}>
        {[[ "Mchango wa bidhaa zinazokubalika / Eligible contribution",data.eligibleCount?fmt(data.contribution):"—",data.contribution<0?"#FDA4AF":"#6EE7B7"],["Bidhaa zenye gharama zinazokubalika / Eligible sold products",data.eligibleCount+" / "+data.rows.length,"#F4D48A"],["Mauzo yaliyofunikwa / Sales coverage",coverage===null?"—":coverage.toFixed(1)+"%","#7DD3FC"],["Bidhaa za kukagua / Ineligible sold products",data.unknownCount,"#F4D48A"]].map(([l,v,c])=><div key={l} style={{minWidth:0,background:"#FFFFFF0E",border:"1px solid #FFFFFF22",borderRadius:10,padding:8}}><div style={{fontSize:10.5,color:"#CBD5E1",lineHeight:1.35}}>{l}</div><b style={{display:"block",fontSize:"clamp(15px,4.4vw,22px)",color:c,overflowWrap:"anywhere",marginTop:4}}>{v}</b></div>)}
      </div>
      {coverage!==null&&<div role="progressbar" aria-label="Mauzo yaliyofunikwa / Sales coverage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={coverage} style={{height:7,borderRadius:6,overflow:"hidden",marginTop:10,background:"#FFFFFF22"}}><div style={{width:coverage+"%",height:"100%",background:"#6EE7B7"}}/></div>}
      {(data.unidentified>0||data.invalidRevenue>0)&&<div style={{fontSize:11,color:"#F4D48A",marginTop:7}}>Rekodi zenye utambulisho au kiasi pungufu / Records missing ID or valid revenue: {data.unidentified} / {data.invalidRevenue}</div>}
      </>}
    </div>
    {ready&&<div style={{background:t.cardBg,border:"1px solid "+t.border,borderRadius:14,padding:11,marginTop:8}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:5,marginBottom:8}}>
        {[["contribution","Mchango / Contribution"],["sales","Mauzo / Sales"],["review","Kagua / Review"]].map(([k,l])=><button key={k} type="button" aria-pressed={sort===k} onClick={()=>{setSort(k);setDecision(null);setPicked(null);setLimit(5);}} style={pill(sort===k)}>{l}</button>)}
      </div>
      <label style={{display:"block",fontSize:11,color:t.dim,marginBottom:7}}>Aina ya bidhaa / Product category <select value={kind} onChange={e=>{setKind(e.target.value);setDecision(null);setPicked(null);setLimit(5);}} style={{width:"100%",minWidth:0,minHeight:42,padding:7,borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,marginTop:4}}>{Object.entries(PRODUCT_KIND_140).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
      <div style={{border:"1px solid "+t.border,borderRadius:10,padding:8,margin:"7px 0 9px"}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:5,alignItems:"center",marginBottom:6}}><b style={{fontSize:12}}>Ramani ya uamuzi / Menu decision matrix</b>{decision&&<button type="button" onClick={()=>{setDecision(null);setPicked(null);setLimit(5);}} style={{...pill(false),minHeight:34}}>Zote / All</button>}</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5,fontSize:10,color:t.dim,textAlign:"center"}}><span>Idadi kubwa / Higher volume</span><span>Idadi ndogo / Lower volume</span>
          {[["star","Tangaza / Promote",t.gr],["visibility","Ongeza mwonekano / Visibility",t.bl],["price","Kagua bei / Price review",t.gold],["review","Kagua menyu / Assortment",t.rd]].map(([k,l,c])=><button type="button" key={k} aria-pressed={decision===k} onClick={()=>{setDecision(decision===k?null:k);setSort("contribution");setPicked(null);setLimit(5);}} style={{minWidth:0,minHeight:65,padding:6,border:"1px solid "+(decision===k?c:t.border),background:t.bg4,color:t.text,borderRadius:8,fontSize:10.5,overflowWrap:"anywhere"}}><b style={{display:"block",fontSize:19,color:c}}>{list.filter(r=>r.status===k).length}</b>{l}</button>)}
        </div>
        <div style={{fontSize:10,color:t.dim,lineHeight:1.4,marginTop:5}}>Juu: mchango mkubwa kwa kipimo; chini: mchango mdogo kwa kipimo. / Top: higher unit contribution; bottom: lower. Bidhaa zinazokubalika zenye sampuli ya kutosha tu / Sufficient eligible samples only.</div>
      </div>
      {ranked.length===0&&<p style={{fontSize:12,color:t.dim}}>Hakuna bidhaa zinazokubalika / No matching eligible products</p>}
      {ranked.slice(0,limit).map(r=>{
        const v=sort==="contribution"?r.contribution:r.rev;
        return <article key={r.id} style={{padding:"9px 0",borderTop:"1px solid "+t.border,minWidth:0}}>
          <button type="button" aria-expanded={picked===r.id} onClick={()=>setPicked(picked===r.id?null:r.id)} style={{display:"block",textAlign:"left",width:"100%",minHeight:44,minWidth:0,background:"transparent",color:t.text,border:0,padding:0,cursor:"pointer"}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:7,alignItems:"baseline"}}><b style={{fontSize:13,minWidth:0,overflowWrap:"anywhere"}}>{r.name}</b><b style={{fontSize:13,color:v<0?t.rd:t.text,overflowWrap:"anywhere",textAlign:"right"}}>{money(v)}</b></div>
            <div style={{display:"flex",justifyContent:"space-between",gap:6,flexWrap:"wrap",fontSize:10.5,color:t.dim,marginTop:4}}><span>{label} · {r.qty} idadi / units</span><span style={{color:color(r),fontWeight:750}}>{PRODUCT_STATUS_140[r.status]} {picked===r.id?"▴":"▾"}</span></div>
            <div aria-hidden="true" style={{height:6,background:t.bg3,borderRadius:5,overflow:"hidden",marginTop:5}}><div style={{height:"100%",width:Math.abs(v)/max*100+"%",background:v<0?t.rd:sort==="contribution"?t.gr:t.gold}}/></div>
          </button>
          {picked===r.id&&<div style={{background:t.bg4,borderRadius:9,padding:9,marginTop:7,fontSize:11,lineHeight:1.45,color:t.dim}}>
            <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6}}>
              {[["Mauzo / Sales",money(r.rev)],["Mchango / Contribution",money(r.contribution)],["Bei wastani / Avg sale price",money(r.avg)],["Gharama ya sasa / Unit cost",money(r.unitCost)],["Mchango kwa kipimo / Contribution per unit",money(r.unitContribution)],["Asilimia ya mchango / Contribution margin",r.margin===null?"—":r.margin.toFixed(1)+"%"]].map(([l,v])=><div key={l} style={{minWidth:0}}>{l}<b style={{display:"block",color:t.text,overflowWrap:"anywhere"}}>{v}</b></div>)}
            </div>
            {r.eligible&&<><p style={{color:t.text,fontWeight:800,margin:"8px 0 4px"}}>Jaribio la bei / Price scenario</p>
            <div style={{display:"flex",gap:5}}>{[30,40,50].map(n=><button type="button" key={n} aria-pressed={target===n} onClick={()=>setTarget(n)} style={{...pill(target===n),flex:1}}>{n}%</button>)}</div>
            <p style={{margin:"6px 0 4px"}}>Bei ya mfano kwa mchango wa {target}% / Example price for {target}% contribution margin: <b style={{color:t.text}}>{money(targetPrice)}</b>. Gharama ÷ (1 − lengo), hadi TZS 100 inayofuata. / Cost ÷ (1 − target), rounded up to TZS 100. Si bei iliyopendekezwa moja kwa moja / Not an automatic price recommendation.</p>
            {r.stockUnknown&&<p style={{color:t.gold,margin:"5px 0"}}>Idadi ya stoo haijulikani / Verify stock count before promotion.</p>}
            {data.benchmarks[r.kind]&&<p style={{margin:"5px 0 0"}}>Kiwango cha kati cha aina hii / Category medians: {data.benchmarks[r.kind].qty} units · {fmt(data.benchmarks[r.kind].unit)} mchango kwa kipimo / contribution per unit.</p>}</>}
          </div>}
        </article>;
      })}
      {ranked.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+5)} style={{...pill(false),width:"100%",marginTop:6}}>Zaidi / Show more ({ranked.length-limit})</button>}
      <p style={{fontSize:10.5,color:t.dim,lineHeight:1.45,margin:"9px 0 0"}}>Uamuzi: idadi na mchango kwa kipimo dhidi ya kiwango cha kati cha aina; bidhaa 2 au zaidi na idadi 3 au zaidi. / Candidates use category medians, at least 2 eligible active products and 3 net units. Missing, zero or mixed-unit costs excluded. Kagua stoo na gharama; si utabiri / Verify stock and costs; not a forecast.</p>
      <p style={{fontSize:10.5,color:t.dim,lineHeight:1.45,margin:"5px 0 0"}}>Gharama ya sasa tu; hakuna mgawo wa ununuzi, malipo ya wafanyakazi au uendeshaji. / Current configured costs only; no allocation of purchases, staff pay or operations. No recipe or historical cost ledger.</p>
    </div>}
  </section>;
}

// V141: planning only; complete Tanzania calendar days, no ledger writes.
function forecastWindow141(asOf=today()){
  const start=asOf.slice(0,7)+"-01", yesterday=hrAdd(asOf,-1), priorEnd=hrAdd(start,-1), priorStart=priorEnd.slice(0,7)+"-01";
  const next=new Date(start+"T12:00:00Z");next.setUTCMonth(next.getUTCMonth()+1);
  const end=hrAdd(next.toISOString().slice(0,10),-1);
  const recentStart=hrAdd(asOf,-28), since=[priorStart,recentStart].sort()[0];
  return {start,end,yesterday,priorStart,priorEnd,recentStart,since,remaining:Number(end.slice(-2))-Number(asOf.slice(-2))+1,elapsed:Number(asOf.slice(-2))-1};
}
function forecast141(sales,costs,itemCosts,staff,asOf=today()){
  const w=forecastWindow141(asOf), S=(sales||[]).filter(r=>r.sale_date>=w.since&&r.sale_date<=w.yesterday), C=(costs||[]).filter(r=>r.cost_date>=w.since&&r.cost_date<=w.yesterday);
  const summary=(a,b)=>periodSummary139(S,C,itemCosts,staff,a,b);
  const actual=summary(w.start,w.yesterday),recent=summary(w.recentStart,w.yesterday);
  const priorPay=C.filter(r=>r.category==="staff"&&r.cost_date>=w.priorStart&&r.cost_date<=w.priorEnd);
  const last=summary(hrAdd(asOf,-7),w.yesterday),prev=summary(hrAdd(asOf,-14),hrAdd(asOf,-8));
  const costDays=new Set(C.filter(r=>r.category!=="staff"&&r.cost_date>=w.recentStart).map(r=>r.cost_date)).size;
  const relevant=S.filter(r=>r.sale_date>=w.recentStart||r.sale_date>=w.start);
  const costUnknown=relevant.filter(r=>unitCostForSale(r,itemCosts)===null).length;
  const validNumber=n=>n!==null&&n!==undefined&&String(n).trim()!==""&&Number.isFinite(Number(n));
  const invalid=S.some(r=>!validNumber(r.total_price)||!validNumber(r.quantity))||C.some(r=>(staff||r.category!=="staff")&&!validNumber(r.amount));
  const salesReady=!invalid&&w.recentStart>=BUSINESS_START_DATE&&recent.salesDays>=7&&recent.sales>0;
  const staffRecorded=staff?priorPay.reduce((n,r)=>n+Number(r.amount||0),0):0;
  const staffKnown=!staff||(priorPay.length>0&&w.priorStart>=BUSINESS_START_DATE&&staffRecorded>=0);
  const payroll=staffKnown?Math.max(actual.staff,staffRecorded):null;
  const profitReady=salesReady&&costDays>=7&&costUnknown===0&&staffKnown&&recent.goods>=0&&recent.operations>=0&&actual.goods>=0&&actual.operations>=0;
  const dailySales=salesReady?recent.sales/28:null, projectedSales=salesReady?actual.sales+dailySales*w.remaining:null;
  const goods=profitReady?actual.goods+recent.goods/28*w.remaining:null, operations=profitReady?actual.operations+recent.operations/28*w.remaining:null;
  const total=profitReady?goods+operations+payroll:null,profit=profitReady?projectedSales-total:null;
  const salesChange=last.salesDays>=4&&prev.salesDays>=4&&prev.sales>0?(last.sales-prev.sales)/prev.sales*100:null;
  const operationsDays=(a,b)=>new Set(C.filter(r=>costGroup138(r.category)==="operations"&&r.cost_date>=a&&r.cost_date<=b).map(r=>r.cost_date)).size;
  const opsChange=operationsDays(hrAdd(asOf,-7),w.yesterday)>=4&&operationsDays(hrAdd(asOf,-14),hrAdd(asOf,-8))>=4&&prev.operations>0?(last.operations-prev.operations)/prev.operations*100:null;
  return {...w,asOf,staff,actual,recent,costDays,costUnknown,invalid,salesReady,staffKnown,staffRecorded,payroll,profitReady,dailySales,projectedSales,goods,operations,total,profit,salesChange,opsChange};
}
function scenario141(d,change=0,target=0){
  if(!d?.profitReady||![-10,0,10].includes(change)||!Number.isFinite(target)||target<0)return null;
  const sales=d.actual.sales+d.dailySales*d.remaining*(1+change/100);
  // Fixed projected costs for this sensitivity test, not a variable-cost break-even model.
  return {sales,profit:sales-d.total,needed:Math.max(0,d.total+target-d.actual.sales),perDay:Math.max(0,d.total+target-d.actual.sales)/d.remaining};
}
function Forecast141({data,status="ok",onRetry}){
  const {t,presenterMode}=useT();
  const [change,setChange]=useState(0),[target,setTarget]=useState("0");
  if(presenterMode)return null;
  const box={padding:12,margin:"10px 0",borderRadius:15,border:"1px solid "+t.border,background:t.cardBg,minWidth:0,fontFamily:"system-ui,sans-serif",color:t.text};
  const sub={fontSize:11,color:t.dim,lineHeight:1.45,margin:"5px 0"};
  const title=<div style={{fontSize:15,fontWeight:850,color:t.gold}}>Mwelekeo wa mwezi / Monthly outlook</div>;
  if(status!=="ok"||!data)return <section style={box}>{title}<p style={sub}>{status==="error"?"Rekodi hazijapatikana / Records unavailable":"Inapakia rekodi / Loading records"}</p>{status==="error"&&onRetry&&<button onClick={onRetry}>Jaribu tena / Retry</button>}</section>;
  const d=data,m=n=>Number.isFinite(n)?fmt(Math.round(n)):"—",pct=n=>Math.round(Math.abs(n))+"%";
  const validTarget=/^\d{1,10}$/.test(target),s=scenario141(d,change,validTarget?Number(target):0);
  const tile=(label,n,c)=><div style={{minWidth:0,padding:10,borderRadius:10,background:t.bg3}}><div style={{fontSize:11,color:t.dim}}>{label}</div><b style={{display:"block",fontSize:"clamp(17px,4.8vw,25px)",color:c,overflowWrap:"anywhere",fontVariantNumeric:"tabular-nums"}}>{m(n)}</b></div>;
  const row=(label,n,c=t.text)=><div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,borderTop:"1px solid "+t.border,padding:"6px 0",fontSize:11.5}}><span style={{minWidth:0,overflowWrap:"anywhere"}}>{label}</span><b style={{minWidth:0,textAlign:"right",overflowWrap:"anywhere",color:c}}>{typeof n==="string"?n:m(n)}</b></div>;
  const warnings=[];
  if(d.profitReady&&d.profit<0)warnings.push(["Faida inakadiriwa kuwa hasi / Projected loss","Kagua gharama na lengo la mauzo / Review costs and sales target."]);
  if(d.salesChange!==null&&d.salesChange<=-10)warnings.push(["Mauzo yameshuka / Sales fell",pct(d.salesChange)+" · siku 7 kamili dhidi ya 7 zilizotangulia / 7 complete days vs previous 7."]);
  if(d.opsChange!==null&&d.opsChange>=10)warnings.push(["Uendeshaji umeongezeka / Operating costs rose",pct(d.opsChange)+" · siku 7 kamili dhidi ya 7 zilizotangulia / 7 complete days vs previous 7."]);
  if(!d.profitReady)warnings.push(["Makadirio ya faida hayajapatikana / Profit estimate unavailable",d.invalid?"Kagua namba zisizo sahihi / Review invalid numbers.":"Kamilisha rekodi na gharama / Complete records and costs."]);
  const max=Math.max(1,d.projectedSales||0,d.total||0);
  return <section style={box} aria-label="Mwelekeo wa mwezi / Monthly outlook">
    {title}<p style={sub}>{d.start.slice(0,7)} · Hadi jana / Through yesterday: {d.yesterday} · {d.remaining} siku zimebaki / days left (incl. today). Huu ni mfano, si ahadi / Scenario, not a guarantee.</p>
    {warnings.map(([h,v])=><div key={h} style={{borderLeft:"3px solid "+t.gold,background:t.bg3,borderRadius:8,padding:8,marginBottom:7}}><b style={{fontSize:12,color:t.gold}}>{h}</b><div style={sub}>{v}</div></div>)}
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7}}>
      {tile("Mauzo yaliyorekodiwa / Recorded sales",d.invalid?null:d.actual.sales,t.gold)}
      {tile("Mauzo ya makadirio / Projected sales",d.projectedSales,t.bl)}
      {tile("Faida ya makadirio / Projected profit",d.profit,d.profit===null?t.dim:d.profit<0?t.rd:t.gr)}
      {tile("Mauzo ya kufidia gharama / Sales to cover projected costs",d.total,t.gold)}
    </div>
    {d.profitReady&&<div style={{marginTop:10}}>
      {[["Mauzo / Sales",d.projectedSales,t.bl],["Gharama / Costs",d.total,t.rd]].map(([l,v,c])=><div key={l} style={{margin:"7px 0"}}><div style={{display:"flex",justifyContent:"space-between",gap:6,fontSize:11}}><span>{l}</span><b>{m(v)}</b></div><div style={{height:8,background:t.bg3,borderRadius:5,overflow:"hidden",marginTop:4}}><div style={{height:"100%",width:Math.max(0,v/max*100)+"%",background:c}}/></div></div>)}
    </div>}
    <div style={{fontWeight:800,fontSize:12,marginTop:10}}>Gharama za mwezi za makadirio / Projected monthly costs</div>
    {row(COST_GROUP_LABELS_138.goods,d.goods,t.gold)}
    {row(COST_GROUP_LABELS_138.staff,!d.staff?"Haijajumuishwa / Excluded":d.payroll,t.pu)}
    {row(COST_GROUP_LABELS_138.operations,d.operations,t.bl)}
    <p style={sub}>Malipo ya wafanyakazi: kiwango kikubwa kati ya mwezi uliopita (tarehe ya malipo) na malipo ya mwezi huu hadi jana. / Staff pay: greater of prior calendar month's recorded payments and current month through yesterday. Si mgao wa siku / Not a daily allocation.</p>
    {d.profitReady&&s&&<div style={{borderTop:"1px solid "+t.border,paddingTop:10}}>
      <b style={{fontSize:12}}>Jaribu hali tofauti / Test scenarios</b>
      <div role="group" aria-label="Hali ya mauzo / Sales scenario" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:5,margin:"7px 0"}}>{[[-10,"Chini / Low"],[0,"Msingi / Base"],[10,"Juu / High"]].map(([v,l])=><button key={v} aria-pressed={change===v} onClick={()=>setChange(v)} style={{minHeight:42,minWidth:0,borderRadius:9,border:"1px solid "+(change===v?t.gold:t.border),background:change===v?t.bg3:"transparent",color:change===v?t.gold:t.text,fontSize:11,fontWeight:750,padding:4,cursor:"pointer"}}>{l}<br/>{v>0?"+":""}{v}%</button>)}</div>
      {row("Mauzo katika hali hii / Scenario sales",s.sales,t.bl)}{row("Faida katika hali hii / Scenario profit",s.profit,s.profit<0?t.rd:t.gr)}
      <label style={{display:"block",marginTop:8,fontSize:11,fontWeight:750}}>Lengo la faida (TZS) / Profit target (TZS)<input type="text" inputMode="numeric" maxLength={10} value={target} onChange={e=>setTarget(e.target.value)} aria-invalid={!validTarget} style={{display:"block",width:"100%",boxSizing:"border-box",minHeight:42,borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,padding:8,margin:"4px 0"}}/></label>
      {validTarget?row("Mauzo yanayohitajika kwa siku iliyobaki / Sales needed per remaining day",Math.ceil(s.perDay),t.gold):<p style={sub}>Ingiza namba 0–9999999999 / Enter a whole nonnegative amount.</p>}
      <p style={sub}>Mauzo ya siku zilizobaki pekee yanabadilika; gharama zinabaki sawa. / Only remaining-day sales change; projected costs held fixed. Siyo uchambuzi wa gharama zinazobadilika / Not variable-cost break-even.</p>
    </div>}
    <p style={sub}>Msingi / Baseline: {d.recentStart} – {d.yesterday}; {d.recent.salesDays}/28 siku zenye mauzo / recorded sales days; {d.costDays}/28 siku zenye gharama zisizo za wafanyakazi / non-staff expense days; {d.costUnknown} rekodi bila gharama halali ya bidhaa / records without valid item cost. Siku bila rekodi ni 0 kwenye wastani; hakiki kama rekodi zimekamilika. / Unrecorded calendar days count as zero in averages; verify completeness.</p>
    {!d.staffKnown&&<p style={sub}>Hakuna msingi wa malipo ya mwezi uliopita / No reliable prior-month payroll baseline. Faida imefichwa / Profit estimate withheld.</p>}
    <p style={sub}>{FINANCE_FORMULA} Mauzo mapya yana gharama zilizohifadhiwa; mauzo ya zamani ni makadirio. / New sales use captured costs; older sales are estimates.</p>
  </section>;
}
function ForecastCurrent141(){
  const {presenterMode}=useT();
  return presenterMode?null:<ForecastLoader141/>;
}
function ForecastLoader141(){
  const {itemCosts,includeStaffCosts,synced}=useAdmin();
  const asOf=today(),w=forecastWindow141(asOf),r=useFinanceRows(w.since,w.yesterday);
  const data=useMemo(()=>r.ready&&synced?forecast141(r.sales,r.costs,itemCosts,includeStaffCosts,asOf):null,[r.ready,r.sales,r.costs,itemCosts,includeStaffCosts,asOf,synced]);
  return <Forecast141 data={data} status={r.error?"error":data?"ok":"loading"} onRetry={r.reload}/>;
}

function AkiliTab() {
  const {t, presenterMode} = useT();
  const {allSales,itemCosts,fetchRange,stockQty,stock,customItems,menuEdits={},goals,setCompassTarget,includeStaffCosts,toggleIncludeStaffCosts,staff,showFullWeek,toggleShowFullWeek,closedWeekday,synced} = useAdmin();
  const [akiliRange,setAkiliRange]=useState("30days");
  const [topItemsN,setTopItemsN]=useState(10);
  const [slowN,setSlowN]=useState(6);
  const [advisorN,setAdvisorN]=useState(3);
  const [akiliCustomStart,setAkiliCustomStart]=useState(today());
  const [akiliCustomEnd,setAkiliCustomEnd]=useState(today());
  function getAkiliRangeDates(){
    const now=new Date();
    const fmtD=d=>dateStrET(d);
    if(akiliRange==="30days"){ const s=new Date(Date.now()-29*86400000); return {start:fmtD(s),end:today(),label:"Siku 30 / Last 30 Days"}; }
    if(akiliRange==="month"){ const s=new Date(now.getFullYear(),now.getMonth(),1); return {start:fmtD(s),end:today(),label:"Mwezi Huu / This Month"}; }
    if(akiliRange==="alltime"){ return {start:BUSINESS_START_DATE,end:today(),label:"Muda Wote / All-Time"}; }
    return {start:akiliCustomStart,end:akiliCustomEnd,label:"Tarehe Maalum / Custom"};
  }
  const {start:rangeStart,end:rangeEnd,label:rangeLabel} = getAkiliRangeDates();
  const period=useFinanceRows(rangeStart,rangeEnd);
  const {sales:s30,costs:c30,loading}=period;
  const drivers=useProfitDrivers139({start:rangeStart,end:rangeEnd,sales:s30,costs:c30,itemCosts,staff:includeStaffCosts,ready:period.ready&&synced});
  const gross=s30.reduce((s,r)=>s+Number(r.total_price||0),0);
  const itemCost30=s30.reduce((sum,r)=>sum+saleCost(r,itemCosts),0);
  const costsFull30=costGroups138(c30,itemCost30,true).total;
  const staffCostsForToggle30 = c30.filter(c=>c.category==="staff").reduce((s,c)=>s+Number(c.amount||0),0);
  // "costs" respects the global Na/Bila Wafanyakazi toggle — drives Faida/Margin/Health/Insights view-wide
  const costs = includeStaffCosts ? costsFull30 : (costsFull30 - staffCostsForToggle30);
  const grouped138=costGroups138(c30,itemCost30,includeStaffCosts);
  const net=gross-costs;
  const margin=gross?Math.round(net/gross*100):0;

  // ═══ DIRA YA BIASHARA / BUSINESS COMPASS ═══
  // Revenue-to-cost ratio, shown as "1 : X" — X<1 losing, ~1 breaking even, >1 progressing.
  // Two versions: including staff payroll, and excluding it (so payroll-heavy months don't hide operational health).
  const staffCosts30 = staffCostsForToggle30;
  const costsExStaff30 = costsFull30 - staffCosts30;
  const compassFull = costsFull30>0 ? gross/costsFull30 : (gross>0?99:0);
  const compassExStaff = costsExStaff30>0 ? gross/costsExStaff30 : (gross>0?99:0);
  const compassTarget = goals.compassTarget || 2;
  const [editingTarget,setEditingTarget]=useState(false);
  const [targetInput,setTargetInput]=useState(String(compassTarget));
  function saveTarget(){
    const v = parseFloat(targetInput);
    if(v>0){ setCompassTarget(v); }
    setEditingTarget(false);
  }
  function compassZone(r){
    if(r>=compassTarget) return {label:"Umefikia Lengo!", labelEn:"Target Reached!", color:t.gr};
    if(r>=1.05) return {label:"Unaendelea", labelEn:"Progressing", color:t.gr};
    if(r>=0.95) return {label:"Sawa Sawa", labelEn:"Breaking Even", color:t.gold};
    return {label:"Unapoteza", labelEn:"Losing Ground", color:t.rd};
  }
  const products=useMemo(()=>productIntelligence140(s30,itemCosts,productCatalog140(customItems,menuEdits),stock,stockQty),[s30,itemCosts,customItems,menuEdits,stock,stockQty]);
  const itemStats=products.rows;

  const customSecMap=useMemo(()=>{const m={};customItems.forEach(c=>{m[c.id]=c.sectionName||"";});return m;},[customItems]);
  const catMix=useMemo(()=>{
    const m={food:{rev:0,qty:0},soft:{rev:0,qty:0},beer:{rev:0,qty:0},spirits:{rev:0,qty:0}};
    s30.forEach(r=>{const k=classifyItem(r.item_id,r.section_id,r.item_name,customSecMap);m[k].rev+=r.total_price||0;m[k].qty+=r.quantity||0;});
    const buy={soft:0,beer:0,spirits:0};
    c30.forEach(c=>{if(c.category==="bulk_cold_drinks")buy.soft+=c.amount;else if(c.category==="bulk_beer")buy.beer+=c.amount;else if(c.category==="bulk_spirits")buy.spirits+=c.amount;});
    const bev=m.soft.rev+m.beer.rev+m.spirits.rev, alc=m.beer.rev+m.spirits.rev;
    const total=m.food.rev+bev;
    return {m,buy,bev,alc,soft:m.soft.rev,total,bevQty:m.soft.qty+m.beer.qty+m.spirits.qty,alcQty:m.beer.qty+m.spirits.qty,buyTotal:buy.soft+buy.beer+buy.spirits};
  },[s30,c30,customSecMap]);
  const [topFilter,setTopFilter]=useState("all");
  const itemCls=useMemo(()=>{const o={};s30.forEach(r=>{if(!(r.item_id in o))o[r.item_id]=classifyItem(r.item_id,r.section_id,r.item_name,customSecMap);});return o;},[s30,customSecMap]);
  const itemsView=itemStats.filter(i=>{const c=itemCls[i.id]||"food";return topFilter==="all"||topFilter===c;});
  // Wiki Hii vs Wiki Iliyopita — like-for-like (same weekdays), Saturday-start
  const wkCmp=useMemo(()=>computeWeekCmp(allSales,customItems),[allSales,customItems]);
  useEffect(()=>{ const d=new Date(today()+"T12:00:00"); d.setDate(d.getDate()-16); fetchRange(dateStrET(d),today()).catch(()=>{}); },[]);
  const svcMap=useMemo(()=>{const m={pickup:0,delivery:0,dinein:0};s30.forEach(s=>{m[s.service_type]=(m[s.service_type]||0)+s.total_price;});return m;},[s30]);
  const CATEGORY_LABELS = {
    gas:"Gas/Gesi", utilities:"Umeme-Maji/Utilities", staff:"Staff/Wafanyakazi", ingredients:"Ingredients/Malighafi",
    bulk_ingredients:"Ingredients/Malighafi", rent:"Rent/Pango",
    equipment:"Equipment/Vifaa", marketing:"Marketing", other:"Nyingine/Other",
    bulk_cold_drinks:"Vinywaji Baridi/Cold Drinks", bulk_beer:"Bia/Beer", bulk_spirits:"Pombe Kali/Gin & Spirits",
  };
  const costMap=useMemo(()=>{
    const staffNameSet = new Set((staff||[]).map(s=>s.name));
    const m={};
    c30.filter(c=>!isInventoryPurchase(c)&&(includeStaffCosts||c.category!=="staff")).forEach(c=>{
      let label;
      if(c.category==="staff" && c.description && staffNameSet.has(c.description.trim())){
        // Staff costs: keep grouping by the individual staff member's name — this is
        // intentional and lets Margin Advisor give per-person scheduling advice.
        // Guarded by staffNameSet so a miscategorized expense (e.g. a bulk grocery
        // note accidentally logged under "Staff") can't hijack this path — if the
        // description isn't an actual name on the roster, it falls through below.
        label = c.description.trim().charAt(0).toUpperCase() + c.description.trim().slice(1);
      } else {
        // Everything else: group by the structured category, NOT the free-text description.
        // A dozen different grocery-run notes ("Mchele, Unga... wiki 20-27", "Manunuzi ya
        // wiki ijayo", etc.) all describe the same underlying cost driver and must roll up
        // into one total — otherwise every individual bulk purchase fragments into its own
        // slice, and the Margin Advisor ends up "advising" on a single week's grocery note
        // instead of the true Ingredients total for the whole selected period.
        label = CATEGORY_LABELS[c.category] || "Nyingine/Other";
      }
      m[label]=(m[label]||0)+c.amount;
    });
    if(itemCost30>0)m["Gharama za bidhaa zilizouzwa / Configured item costs"]=itemCost30;
    // Limit to top 8 slices, group rest as "Nyingine / Other"
    const entries = Object.entries(m).sort((a,b)=>b[1]-a[1]);
    if(entries.length > 8){
      const top = entries.slice(0, 7);
      const rest = entries.slice(7).reduce((s,[,v])=>s+v, 0);
      return Object.fromEntries([...top, ["Nyingine / Other", rest]]);
    }
    return m;
  },[c30,staff,includeStaffCosts,itemCost30]);
  const svcData=[{label:"Pickup/Kuchukua",value:svcMap.pickup,color:t.bl},{label:"Delivery",value:svcMap.delivery,color:t.gr},{label:"Dine-in/Kula Hapa",value:svcMap.dinein,color:t.pu}].filter(d=>d.value>0);
  const costData=Object.keys(COST_GROUP_LABELS_138).some(k=>grouped138[k]<0)?[]:Object.entries(COST_GROUP_LABELS_138).filter(([k])=>grouped138[k]>0).map(([k,label])=>({label,value:grouped138[k],color:k==="goods"?t.gold:k==="staff"?t.pu:t.bl}));
  // Kishauri cha Faida / Margin Advisor — turns the cost breakdown into concrete next steps
  const marginAdvice = useMemo(()=>{
    if(gross<=0 || Object.keys(costMap).length===0) return null;
    const staffNames = new Set((staff||[]).map(s=>s.name));
    function adviceFor(label){
      const l = label.toLowerCase();
      if(staffNames.has(label)) return ["Angalia masaa yake dhidi ya mauzo halisi ya zamu zake / Review their scheduled hours against actual sales during their shifts.","Fikiria mafunzo ya kazi mbalimbali ili masaa machache yaweze kufunika / Consider cross-training so fewer staff can cover slow hours.","Linganisha ratiba yake na Siku/Saa Bora — mpange zaidi siku zenye mauzo mengi / Match their schedule to your Best Day/Hour data — schedule them more on peak times."];
      if(/malighafi|ingredient|chakula|mboga|nyama|raw material|food cost/.test(l)) return ["Linganisha bei za wauzaji wengine mwezi huu / Compare at least one alternative supplier's prices this month.","Kagua kiasi cha malighafi kwenye bidhaa zinazouzwa zaidi — ziada kidogo kwa wingi inagharimu / Check portion sizes on your top sellers — small over-portioning adds up fast at volume.","Fuatilia upotevu/uharibifu kwa wiki moja peke yake kuona kama ndio chanzo, si bei ya ununuzi / Track waste/spoilage separately for a week to see if that — not purchase price — is the real driver.","Fikiria kupandisha bei kidogo (5-8%) kwenye bidhaa zinazotumia malighafi nyingi zaidi / Consider a small 5-8% price increase on items that eat the most ingredient cost."];
      if(/umeme|stima|electric|gesi|gas|maji|water/.test(l)) return ["Kagua kama vifaa vinaachwa vikiwaka nje ya saa za kazi / Check if equipment is left running outside business hours.","Linganisha matumizi ya mwezi huu na mwezi uliopita — ongezeko la ghafla mara nyingi ni kifaa kimoja / Compare this month's usage to last month's — a sudden jump usually means one appliance is the problem.","Kama ni gesi, kagua uvujaji — uvujaji mdogo unaweza kuongeza gharama maradufu bila kujua / If it's gas, check for leaks — a slow leak can quietly double the bill."];
      if(/kodi|rent|pango/.test(l)) return ["Kodi kwa kawaida ni gharama isiyobadilika — njia bora ni kuongeza mauzo ili asilimia yake ipungue, si kukata kodi / Rent is usually fixed — the lever here is growing revenue to shrink its share, not cutting the rent itself.","Elekeza nguvu kwenye ukuaji (matangazo, masaa, delivery) badala ya kujaribu kupunguza kodi katikati ya mkataba / Focus on growth (promotions, hours, delivery) rather than renegotiating mid-lease."];
      if(/usafiri|fuel|mafuta|transport|delivery/.test(l)) return ["Kusanya maagizo ya delivery kwa eneo/muda badala ya safari moja moja / Batch deliveries by neighborhood/time window instead of one trip at a time.","Fikiria kiwango cha chini cha oda ya delivery ili kufidia gharama ya mafuta kwa kila safari / Consider a minimum order size for delivery to offset fuel cost per trip."];
      if(/vifungashio|packaging|chupa|mifuko/.test(l)) return ["Linganisha bei za jumla kutoka kwa wauzaji tofauti wa vifungashio / Compare bulk pricing from different packaging suppliers.","Kagua kama oda za kuchukua/kula hapa zinapewa vifungashio vya delivery bila sababu / Check if pickup/dine-in orders are getting delivery-grade packaging unnecessarily."];
      return ["Pata mchanganuo wa kina wa kilichomo humu — 'Nyingine/Other' isiyoeleweka mara nyingi inaficha gharama moja inayoweza kurekebishwa / Get an itemized breakdown of what's in this bucket — a vague 'Other' category often hides one fixable expense.","Linganisha kiasi cha mwezi huu na mwezi uliopita, na uangalie kama kimeongezeka bila sababu / Compare this month's amount to last month's and flag any unexplained jump."];
    }
    const entries = Object.entries(costMap).map(([label,value])=>({label,value,pct:Math.round(value/gross*100)})).sort((a,b)=>b.value-a.value);
    const top = entries.filter(e=>e.pct>=5).map(e=>({...e,tips:adviceFor(e.label)}));
    if(top.length===0) return null;
    const targetCosts = compassTarget>0 ? gross/compassTarget : null;
    const cutNeeded = targetCosts!==null ? Math.max(0,Math.round(costs-targetCosts)) : 0;
    const pctCutOfTop = (cutNeeded>0 && top[0].value>0) ? Math.min(100,Math.round(cutNeeded/top[0].value*100)) : 0;
    return {top, cutNeeded, pctCutOfTop, topLabel:top[0].label};
  },[costMap,gross,costs,staff,compassTarget]);
  const health=Math.min(100,Math.max(0,50+(margin/100*30)+(itemStats.length>5?10:0)+(gross>500000?10:0)));
  const hc=health>=70?t.gr:health>=40?t.gold:t.rd;
  // Stock cover uses a consistent completed, paged 30-day window independent of selected finance period.
  const stockEnd=hrAdd(today(),-1),stockStart=hrAdd(stockEnd,-29);
  const stockHistory=useFinanceRows(stockStart,stockEnd,true);
  const stockPlan=useMemo(()=>stockIntelligence142(productCatalog140(customItems,menuEdits),stockQty,stock,itemCosts,stockHistory.sales,today(),stockHistory.ready),[customItems,menuEdits,stockQty,stock,itemCosts,stockHistory.sales,stockHistory.ready]);

  // Best day/hour analysis — uses created_at timestamps from last 30 days
  const dayHourAnalysis = useMemo(()=>{
    const dayNames = ["Jumapili","Jumatatu","Jumanne","Jumatano","Alhamisi","Ijumaa","Jumamosi"];
    const byDay = {}; // 0-6 -> revenue
    const byHour = {}; // 0-23 -> revenue
    s30.forEach(s=>{
      // "Best Day" MUST use sale_date (the intended/real day of the sale), never created_at.
      // created_at is just when the record was TYPED IN — backfilling past sales in one sitting
      // would otherwise wrongly attribute weeks of historical sales to whatever real-world day
      // the data entry happened on (e.g. a bulk catch-up session on a Sunday making Sunday look
      // like the best day, even if the business is closed Sundays).
      if(s.sale_date){
        const [y,m,d] = s.sale_date.split("-").map(Number);
        const dayOfWeek = new Date(y, m-1, d).getDay(); // local calendar date, no UTC shift
        byDay[dayOfWeek] = (byDay[dayOfWeek]||0) + s.total_price;
      }
      // "Best Hour" genuinely needs a clock time, which only created_at has. To avoid the same
      // backfill-pollution problem, only count entries made the SAME calendar day they're for
      // (i.e. real-time entries), so a bulk backfill session doesn't fake a "peak hour."
      if(s.created_at && s.sale_date){
        const entryDateStr = dateStrET(new Date(s.created_at));
        if(entryDateStr===s.sale_date){
          const hour = new Date(s.created_at).getHours();
          byHour[hour] = (byHour[hour]||0) + s.total_price;
        }
      }
    });
    const dayEntries = Object.entries(byDay).sort((a,b)=>b[1]-a[1]);
    let hourEntries = Object.entries(byHour).sort((a,b)=>b[1]-a[1]);
    let hourIsEstimate = false;
    // Fallback: if literally no same-day (real-time) entries exist yet, use created_at hours anyway
    // so the card isn't just empty — but flag it as an estimate since it may include backfilled data.
    if(hourEntries.length===0){
      const byHourFallback = {};
      s30.forEach(s=>{ if(s.created_at){ const h=new Date(s.created_at).getHours(); byHourFallback[h]=(byHourFallback[h]||0)+s.total_price; } });
      hourEntries = Object.entries(byHourFallback).sort((a,b)=>b[1]-a[1]);
      hourIsEstimate = true;
    }
    const bestDay = dayEntries[0] ? {name:dayNames[dayEntries[0][0]], rev:dayEntries[0][1]} : null;
    const bestHour = hourEntries[0] ? {hour:parseInt(hourEntries[0][0]), rev:hourEntries[0][1], isEstimate:hourIsEstimate} : null;
    const dayChartFull = [6,0,1,2,3,4,5].map(i=>({name:dayNames[i],dow:i,rev:byDay[i]||0}));   // Saturday first
    const dayChart = showFullWeek ? dayChartFull : dayChartFull.filter(d=>d.dow!==closedWeekday);
    return { bestDay, bestHour, dayChart };
  },[s30,showFullWeek,closedWeekday]);

  // Slow-moving items — menu items with no sales in the last 30-day window
  const slowMoving = useMemo(()=>{
    const lastSaleMap = {}; // itemId -> latest sale_date string
    allSales.forEach(s=>{
      if(!lastSaleMap[s.item_id] || s.sale_date > lastSaleMap[s.item_id]) lastSaleMap[s.item_id] = s.sale_date;
    });
    const allMenuItems = [...menu.filter(m=>!menuEdits[m.id]?.hidden).map(m=>withEdit(m,menuEdits)), ...customItems.map(ci=>({id:ci.id, name:{sw:ci.sw}}))];
    const todayStr2 = today();
    const results = allMenuItems.map(item=>{
      const last = lastSaleMap[item.id];
      let daysSince;
      if(!last){ daysSince = null; } // never sold in fetched window
      else {
        const d1 = new Date(last), d2 = new Date(todayStr2);
        daysSince = Math.round((d2-d1)/86400000);
      }
      return { id:item.id, name:item.name?.sw||item.sw||item.id, daysSince };
    }).filter(r => r.daysSince===null || r.daysSince>=14)
      .sort((a,b)=>{
        if(a.daysSince===null && b.daysSince===null) return 0;
        if(a.daysSince===null) return -1;
        if(b.daysSince===null) return 1;
        return b.daysSince-a.daysSince;
      })
      .slice(0,50);
    return results;
  },[allSales,customItems,menuEdits]);

  // Shared Stock Forecast list — hoisted here so both the live UI and the Picha Kamili
  // export use the exact same filtered list (was previously computed separately in each).
  const stockList = useMemo(()=>!presenterMode&&synced&&stockHistory.ready?stockPlan.rows.filter(r=>r.cover!==null).map(r=>({...r,perDay:r.velocity})):[],[stockPlan,presenterMode,synced,stockHistory.ready]);

  // Resolved "how many to show" counts for each ranked list, driven by the CountSelector controls.
  const topItemsShown = topItemsN==="All" ? itemsView.length : Math.min(topItemsN,itemsView.length);
  const slowShown = slowN==="All" ? slowMoving.length : Math.min(slowN,slowMoving.length);
  const stockShown = Math.min(10,stockList.length);
  const advisorShown = marginAdvice ? (advisorN==="All" ? marginAdvice.top.length : Math.min(advisorN,marginAdvice.top.length)) : 0;

  // Revenue trend line, following whichever period is selected in Analysis Period —
  // daily points for short ranges, weekly buckets for long ones (e.g. Muda Wote as the
  // business grows) so the chart never becomes hundreds of unreadable daily points.
  const trendData = useMemo(()=>{
    const [sy,sm,sd] = rangeStart.split("-").map(Number);
    const [ey,em,ed] = rangeEnd.split("-").map(Number);
    const start = new Date(sy,sm-1,sd), end = new Date(ey,em-1,ed);
    const totalDays = Math.round((end-start)/86400000)+1;
    const DAILY_CAP = 60;
    const useWeekly = totalDays > DAILY_CAP;
    const revByDate = {};
    s30.forEach(s=>{ revByDate[s.sale_date] = (revByDate[s.sale_date]||0) + s.total_price; });
    const points = [];
    let cursor = new Date(start);
    if(useWeekly) cursor.setDate(cursor.getDate()-daysSinceWeekStart(cursor.getDay()));   // weekly bars begin on a Saturday
    while(cursor<=end){
      const bucketSize = useWeekly ? 7 : 1;
      let rev = 0, firstDs = null, anyDay = false;
      for(let i=0;i<bucketSize;i++){
        const d = new Date(cursor); d.setDate(d.getDate()+i);
        if(d>end) break;
        const ds = dateStrET(d);
        const [dy,dm,dd] = ds.split("-").map(Number);
        const dow = new Date(dy,dm-1,dd).getDay(); // weekday of the ET calendar date, not the device's local day
        if(!showFullWeek && dow===closedWeekday) continue;
        if(!firstDs) firstDs = ds;
        anyDay = true;
        rev += revByDate[ds]||0;
      }
      if(anyDay){
        const [ly,lm,ld] = firstDs.split("-").map(Number);
        points.push({date:firstDs, rev, label:(useWeekly?"Wiki ya ":"")+ld+"/"+lm});
      }
      cursor.setDate(cursor.getDate()+bucketSize);
    }
    return points;
  },[s30,showFullWeek,closedWeekday,rangeStart,rangeEnd]);

  const weekOverWeek = useMemo(()=>{
    const now = new Date();
    const thisWeekStart = new Date(now); thisWeekStart.setDate(now.getDate()-6);
    const lastWeekStart = new Date(now); lastWeekStart.setDate(now.getDate()-13);
    const lastWeekEnd = new Date(now); lastWeekEnd.setDate(now.getDate()-7);
    const fmtD = d=>dateStrET(d);
    const thisWeek = s30.filter(s=>s.sale_date>=fmtD(thisWeekStart)).reduce((s,r)=>s+r.total_price,0);
    const lastWeek = s30.filter(s=>s.sale_date>=fmtD(lastWeekStart)&&s.sale_date<=fmtD(lastWeekEnd)).reduce((s,r)=>s+r.total_price,0);
    const pct = lastWeek>0 ? Math.round((thisWeek-lastWeek)/lastWeek*100) : (thisWeek>0?100:0);
    return {thisWeek, lastWeek, pct};
  },[s30]);

  const insights=[];
  if(!presenterMode)itemStats.filter(i=>i.eligible&&i.margin<0&&i.qty>0).slice(0,2).forEach(i=>insights.push({c:"danger",msg:i.name+" · Mchango hasi / Negative item contribution ("+i.margin.toFixed(1)+"%). Kagua bei na gharama / Review price and unit cost."}));
  if(!presenterMode)itemStats.filter(i=>i.status==="star").slice(0,2).forEach(i=>insights.push({c:"good",msg:i.name+" · Jaribu kutangaza baada ya kukagua stoo / Promotion candidate; verify stock first."}));
  if(costs>gross*0.6&&gross>0)insights.push({c:"warn",msg:"Expenses are "+Math.round(costs/gross*100)+"% of revenue. Reduce costs to increase profit."});
  buildMixFlags(wkCmp).slice().reverse().forEach(f=>insights.unshift(f));
  if(products.unknownCount)insights.push({c:"info",msg:products.unknownCount+" bidhaa hazikubaliki kwa makadirio ya mchango / Sold products excluded from contribution estimates. Kagua gharama na vipimo / Review costs and units."});

  const [akiliPreview,setAkiliPreview]=useState(null);
  function sendAkiliReport(){
    if(!period.ready)return;
    const lines = [
      `🧠 *RIPOTI YA AKILI / ANALYTICS REPORT*`,
      `📅 ${rangeStart} hadi ${rangeEnd} (${rangeLabel})`,
      ``,
      `💰 Mapato Ghafi: ${fmt(gross)}`,
      `📈 Faida ya makadirio / Est. profit: ${fmt(net)}`,
      ...costText138(grouped138,includeStaffCosts),COST_GROUP_NOTE_138,
      includeStaffCosts?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded",
      `🎯 Margin: ${margin}%`,
      `❤️ Afya ya Biashara / Health: ${Math.round(health)}/100 (${healthGrade(health)})`,
      ``,
      `🧭 *Dira ya Biashara / Business Compass:*`,
      `   Jumla/Full: 1:${compassFull>=99?"∞":compassFull.toFixed(2)} (${compassZone(compassFull).labelEn})`,
      `   Bila Wafanyakazi/Excl. Staff: 1:${compassExStaff>=99?"∞":compassExStaff.toFixed(2)} (${compassZone(compassExStaff).labelEn})`,
      ``,
    ];
    if(itemStats.length>0){
      lines.push(`⭐ *Bidhaa Bora / Top Items:*`);
      itemStats.slice(0,3).forEach((it,i)=>lines.push(`${i+1}. ${it.name} — ${fmt(it.rev)}`));
      if(!presenterMode&&products.eligibleCount){
        lines.push("Mchango wa bidhaa zinazokubalika / Eligible contribution: "+fmt(products.contribution)+" ("+products.eligibleCount+"/"+products.rows.length+" products); si Faida / not full profit.");
        products.rows.filter(r=>r.eligible).sort((a,b)=>b.contribution-a.contribution).slice(0,3).forEach(r=>lines.push(r.name+" — "+fmt(r.contribution)));
      }
      lines.push(``);
    }
    if(catMix.total>0){
      lines.push(`🍽️ *Chakula vs Vinywaji / Food vs Beverages:*`);
      lines.push(`   Chakula/Food: ${fmt(catMix.m.food.rev)} (${Math.round(catMix.m.food.rev/catMix.total*100)}%)`);
      lines.push(`   Vinywaji/Beverages: ${fmt(catMix.bev)} (${Math.round(catMix.bev/catMix.total*100)}%)`);
      lines.push(`     🥤 Bila Pombe/Non-alcoholic: ${fmt(catMix.soft)}`);
      lines.push(`     🍺 Bia/Beer: ${fmt(catMix.m.beer.rev)}`);
      lines.push(`     🥃 Pombe Kali/Spirits: ${fmt(catMix.m.spirits.rev)}`);
      lines.push(``);
    }
    if(wkCmp.cur.total>0||wkCmp.prevSame.total>0){
      const dl=(a,b)=>{const d=deltaPct(a,b);return d===null?"mpya/new":(d>0?"+":"")+d+"%";};
      lines.push(`📆 *Wiki Hii vs Iliyopita / This vs Last Week (siku ${wkCmp.days}):*`);
      lines.push(`   🍛 Chakula/Food: ${fmt(wkCmp.cur.m.food.rev)} (${dl(wkCmp.cur.m.food.rev,wkCmp.prevSame.m.food.rev)})`);
      lines.push(`   🥤 Bila Pombe/Non-alc: ${fmt(wkCmp.cur.soft)} (${dl(wkCmp.cur.soft,wkCmp.prevSame.soft)})`);
      lines.push(`   🍺🥃 Pombe/Alcohol: ${fmt(wkCmp.cur.alc)} (${dl(wkCmp.cur.alc,wkCmp.prevSame.alc)})`);
      lines.push(``);
    }
    if(dayHourAnalysis.bestDay){
      lines.push(`📅 Siku Bora / Best Day: ${dayHourAnalysis.bestDay.name} (${fmt(dayHourAnalysis.bestDay.rev)})`);
    }
    if(dayHourAnalysis.bestHour){
      lines.push(`⏰ Saa Bora / Peak Hour: ${dayHourAnalysis.bestHour.hour}:00`);
    }
    if(slowMoving.length>0){
      lines.push(``,`⚠️ Bidhaa Zisizouzwa / Slow-Moving: ${slowMoving.length} bidhaa`);
    }
    const lowStock = !presenterMode&&synced&&stockHistory.ready?stockPlan.rows.filter(r=>["zero","urgent","low"].includes(r.status)):[];
    if(lowStock.length>0){
      lines.push(`📦 Stoki Inayoisha / Low Stock: ${lowStock.length} bidhaa`);
    }
    lines.push(``,`— Unyamwezini Jiko La Bibi JJJ`);
    setAkiliPreview(lines.join("\n"));
  }

  const [sharingImage,setSharingImage]=useState(false);
  async function shareAkiliVisualImage(){
    setSharingImage(true);
    try {
      const W=800, PAD=36;
      const dateStart = rangeStart;
      const dateEnd = rangeEnd;
      const rowsForItems = topItemsShown;
      const rowsForSlow = slowShown;
      const rowsForInsights = insights.length;
      const hasSvc = svcData.length>0, hasCost = costData.length>0;
      const rowsForStock = stockShown;
      const marginAdviceRows = marginAdvice ? marginAdvice.top.slice(0,advisorShown).reduce((s,c)=>s+24+c.tips.length*54+16, 0) : 0;

      // Dynamic height: base sections + variable-length lists
      let H = 700; // header + health + compass + margin ring + stats + trend chart baseline
      H += rowsForItems>0 ? (60+rowsForItems*46) : 0;
      H += rowsForStock>0 ? (50+rowsForStock*40) : 0; // stock forecast block
      H += dayHourAnalysis.bestDay ? (90+dayHourAnalysis.dayChart.length*26+30) : 0; // best day/hour block + weekday revenue bars + legend
      H += (hasSvc||hasCost) ? (60 + 190) : 0; // donuts row
      H += catMix.total>0 ? 230 : 0; // food vs beverage block
      const hasWk = wkCmp.cur.total>0||wkCmp.prevSame.total>0;
      H += hasWk ? 190 : 0; // weekly comparison block
      H += marginAdvice ? (50 + (marginAdvice.cutNeeded>0?100:0) + marginAdviceRows) : 0; // margin advisor
      H += rowsForSlow>0 ? (60+rowsForSlow*32) : 0;
      H += rowsForInsights>0 ? (60+rowsForInsights*46) : 0;
      H += 60; // footer margin

      const canvas = document.createElement("canvas");
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext("2d");

      function healthGrade(h){
        if(h>=85) return "A";
        if(h>=70) return "B";
        if(h>=55) return "C";
        if(h>=40) return "D";
        return "F";
      }

      // Background
      ctx.fillStyle = "#F0F4F8";
      ctx.fillRect(0,0,W,H);

      // Header band
      ctx.fillStyle = "#0B1F45";
      ctx.fillRect(0,0,W,120);
      ctx.fillStyle = "#D4AF37";
      ctx.font = "bold 30px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("UNYAMWEZINI JIKO LA BIBI JJJ", W/2, 55);
      ctx.font = "16px Arial";
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fillText("Ripoti ya Akili / Analytics Report", W/2, 82);
      ctx.font = "13px Arial";
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.fillText(dateStart + " \u2013 " + dateEnd, W/2, 104);

      let y = 165;

      // Health score circle + letter grade
      const hcx = 110, hcy = y+55, hr = 50;
      ctx.beginPath(); ctx.arc(hcx,hcy,hr,0,Math.PI*2); ctx.strokeStyle = hc+"22"; ctx.lineWidth=10; ctx.stroke();
      const healthFrac = Math.min(1,health/100);
      ctx.beginPath(); ctx.arc(hcx,hcy,hr,-Math.PI/2,-Math.PI/2+healthFrac*Math.PI*2); ctx.strokeStyle=hc; ctx.lineWidth=10; ctx.lineCap="round"; ctx.stroke();
      ctx.fillStyle = hc; ctx.font = "bold 24px Georgia, serif"; ctx.textAlign="center";
      ctx.fillText(String(Math.round(health)), hcx, hcy);
      ctx.font = "bold 15px Georgia, serif";
      ctx.fillText("Daraja "+healthGrade(health), hcx, hcy+20);
      ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
      ctx.fillText("Afya ya Biashara", hcx+70, hcy-14);
      ctx.font = "13px Arial"; ctx.fillStyle="rgba(11,31,69,0.6)";
      ctx.fillText("Business Health Score / Grade", hcx+70, hcy+6);
      ctx.font = "bold 13px Arial"; ctx.fillStyle = hc;
      ctx.fillText(health>=70?"Excellent / Nzuri Sana":health>=40?"Average / Wastani":"At Risk / Hatarini", hcx+70, hcy+26);

      y += 140;

      // Dira ya Biashara / Business Compass — bold, always shown with real numbers (ratios don't leak absolute figures)
      ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
      ctx.fillText("\ud83e\udded Dira ya Biashara / Business Compass", PAD, y);
      y += 18;
      const compW = (W-PAD*2-16)/2;
      [{lbl:"Jumla / Full", r:compassFull},{lbl:"Bila Wafanyakazi / Excl. Staff", r:compassExStaff}].forEach((c,i)=>{
        const cx0 = PAD + i*(compW+16);
        const zoneColor = c.r>=1.05 ? "#1B7A20" : c.r>=0.95 ? "#B8860B" : "#C62828";
        const zoneLabel = c.r>=compassTarget?"Lengo Limefikiwa!":c.r>=1.05?"Unaendelea":c.r>=0.95?"Sawa Sawa":"Unapoteza";
        ctx.fillStyle = zoneColor+"15";
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx0,y,compW,90,10) : ctx.rect(cx0,y,compW,90); ctx.fill();
        ctx.fillStyle = "rgba(11,31,69,0.5)"; ctx.font="10px Arial"; ctx.textAlign="center";
        ctx.fillText(c.lbl.toUpperCase(), cx0+compW/2, y+22);
        ctx.fillStyle = zoneColor; ctx.font="bold 26px Georgia, serif";
        ctx.fillText("1:"+(c.r>=99?"\u221e":c.r.toFixed(2)), cx0+compW/2, y+56);
        ctx.font="bold 12px Arial";
        ctx.fillText(zoneLabel, cx0+compW/2, y+76);
      });
      y += 110;

      // Margin % hero ring — centered, matches the live screen's featured Margin display
      const marginColor = margin>25?"#1B7A20":margin>0?"#B8860B":"#C62828";
      const marginFillPct = Math.max(0, Math.min(100, margin));
      const marginActionTip = margin>=25 ? "Afya njema \u2014 wekeza kwenye ukuaji / Healthy \u2014 reinvest in growth"
        : margin>=10 ? "Karibu \u2014 punguza gharama kubwa / Close \u2014 trim your biggest cost"
        : margin>=0 ? "Chini ya afya njema / Below healthy target" : "Unapoteza pesa / Losing money";
      const ringCx = W/2, ringCy = y+50, ringR = 42;
      ctx.beginPath(); ctx.arc(ringCx,ringCy,ringR,0,2*Math.PI); ctx.strokeStyle=marginColor+"22"; ctx.lineWidth=10; ctx.stroke();
      ctx.beginPath(); ctx.arc(ringCx,ringCy,ringR,-Math.PI/2,-Math.PI/2+(marginFillPct/100)*2*Math.PI); ctx.strokeStyle=marginColor; ctx.lineWidth=10; ctx.lineCap="round"; ctx.stroke();
      ctx.fillStyle=marginColor; ctx.font="bold 22px Georgia, serif"; ctx.textAlign="center";
      ctx.fillText(margin+"%", ringCx, ringCy+7);
      ctx.fillStyle="rgba(11,31,69,0.55)"; ctx.font="bold 11px Arial";
      ctx.fillText("MARGIN", ringCx, ringCy+ringR+24);
      ctx.fillStyle="rgba(11,31,69,0.6)"; ctx.font="11px Arial";
      ctx.fillText(marginActionTip, ringCx, ringCy+ringR+42);
      ctx.fillStyle="rgba(11,31,69,0.45)"; ctx.font="9px Arial";
      ctx.fillText("\ud83d\udfe2 25%+ Afya Njema  \u00b7  \ud83d\udfe1 0-24% Boresha  \u00b7  \ud83d\udd34 <0% Hasara", ringCx, ringCy+ringR+58);
      y += 168;

      // Stat boxes: Gross, Net, Sales, Total Expenses (4 across, matching the live screen)
      const stats = [
        {label:"Mapato Ghafi", val: presenterMode?(weekOverWeek.pct>=0?"+":"")+weekOverWeek.pct+"%":fmt(gross), color:"#B8860B"},
        {label:"Faida Halisi", val: presenterMode?margin+"%":fmt(net), color: net>=0?"#1B7A20":"#C62828"},
        {label:"Mauzo/Sales", val: String(s30.length), color:"#1565C0"},
        {label:"Gharama Jumla", val: presenterMode?(gross?Math.round(costs/gross*100)+"%":"—"):fmt(costs), color:"#C62828"},
      ];
      const boxW = (W-PAD*2-30)/4;
      stats.forEach((s,i)=>{
        const bx = PAD + i*(boxW+10);
        ctx.fillStyle = s.color+"15";
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx,y,boxW,74,10) : ctx.rect(bx,y,boxW,74); ctx.fill();
        ctx.fillStyle = "rgba(11,31,69,0.5)"; ctx.font="10px Arial"; ctx.textAlign="center";
        ctx.fillText(s.label.toUpperCase(), bx+boxW/2, y+26);
        ctx.fillStyle = s.color; ctx.font="bold 15px Georgia, serif";
        ctx.fillText(s.val, bx+boxW/2, y+52);
      });

      y += 110;

      // Revenue trend chart
      ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
      ctx.fillText("Mwenendo wa Mauzo / Revenue Trend"+(showFullWeek?"":" (Siku 6 za Kazi/6 Operating Days)"), PAD, y);
      y += 20;
      const chartH = 130, chartW = W-PAD*2;
      const maxRev = Math.max(...trendData.map(d=>d.rev),1);
      const avgRev = trendData.reduce((s,d)=>s+d.rev,0)/Math.max(trendData.length,1);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(PAD,y,chartW,chartH);
      ctx.strokeStyle = "rgba(11,31,69,0.08)"; ctx.lineWidth=1; ctx.strokeRect(PAD,y,chartW,chartH);
      const avgY = y+chartH-10-(avgRev/maxRev)*(chartH-20);
      ctx.setLineDash([4,4]); ctx.strokeStyle="rgba(11,31,69,0.3)"; ctx.beginPath();
      ctx.moveTo(PAD,avgY); ctx.lineTo(PAD+chartW,avgY); ctx.stroke(); ctx.setLineDash([]);
      for(let i=1;i<trendData.length;i++){
        const p0 = trendData[i-1], p1 = trendData[i];
        const x0 = PAD + ((i-1)/(trendData.length-1))*chartW;
        const x1 = PAD + (i/(trendData.length-1))*chartW;
        const y0 = y+chartH-10-(p0.rev/maxRev)*(chartH-20);
        const y1 = y+chartH-10-(p1.rev/maxRev)*(chartH-20);
        const segColor = avgRev<=0 ? "#B8860B" : p1.rev>=avgRev*1.1 ? "#1B7A20" : p1.rev<=avgRev*0.85 ? "#C62828" : "#B8860B";
        ctx.strokeStyle = segColor; ctx.lineWidth=2.5; ctx.lineCap="round";
        ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke();
      }
      ctx.fillStyle = "rgba(11,31,69,0.4)"; ctx.font="10px Arial"; ctx.textAlign="left";
      ctx.fillText(trendData[0]?.label||"", PAD, y+chartH+16);
      ctx.textAlign="right";
      ctx.fillText(trendData[trendData.length-1]?.label||"", PAD+chartW, y+chartH+16);

      y += chartH + 40;

      // Top items
      if(itemsView.length>0){
        ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
        ctx.fillText("Bidhaa Bora / Top Items", PAD, y);
        y += 16;
        const maxItemRev = itemsView[0].rev || 1;
        itemsView.slice(0,topItemsShown).forEach((it,i)=>{
          const barY = y + i*46 + 14;
          ctx.fillStyle = "#0B1F45"; ctx.font="13px Arial"; ctx.textAlign="left";
          ctx.fillText((i+1)+". "+it.name, PAD, barY);
          const barW = (it.rev/maxItemRev) * (W-PAD*2-100);
          ctx.fillStyle = i===0 ? "#B8860B" : "#1565C0";
          ctx.fillRect(PAD, barY+8, Math.max(barW,4), 8);
          ctx.textAlign="right";
          ctx.fillStyle = "rgba(11,31,69,0.7)"; ctx.font="12px Arial";
          const pctOfTop = Math.round((it.rev/maxItemRev)*100);
          ctx.fillText(presenterMode?pctOfTop+"%":fmt(it.rev), W-PAD, barY+2);
        });
        y += rowsForItems*46 + 30;
      }

      // Stock Forecast — was missing from this export entirely; mirrors the live Utabiri wa Stoki card
      if(stockList.length>0){
        ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
        ctx.fillText("\ud83d\udce6 Stoo (siku 30 kamili) / Stock cover (30 complete days)", PAD, y);
        y += 22;
        stockList.slice(0,stockShown).forEach(p=>{
          const qty = p.qty;
          const daysLeft = p.cover;
          const color = daysLeft<2 ? "#C62828" : daysLeft<5 ? "#B8860B" : "#1B7A20";
          ctx.fillStyle = "rgba(11,31,69,0.85)"; ctx.font="bold 12px Arial"; ctx.textAlign="left";
          ctx.fillText(p.name, PAD, y);
          ctx.fillStyle = "rgba(11,31,69,0.5)"; ctx.font="10px Arial";
          ctx.fillText(qty+" units left \u00b7 "+p.perDay.toFixed(1)+"/siku wastani", PAD, y+15);
          ctx.fillStyle = color; ctx.font="bold 14px Georgia, serif"; ctx.textAlign="right";
          ctx.fillText(daysLeft.toFixed(1)+" siku", W-PAD, y+6);
          y += 40;
        });
        y += 10;
      }

      // Best day / hour
      if(dayHourAnalysis.bestDay || dayHourAnalysis.bestHour){
        ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
        ctx.fillText("Siku na Saa Bora / Best Day & Hour", PAD, y);
        y += 26;
        ctx.font="13px Arial"; ctx.fillStyle="rgba(11,31,69,0.75)";
        if(dayHourAnalysis.bestDay) ctx.fillText("\ud83d\udcc5 Siku Bora: "+dayHourAnalysis.bestDay.name, PAD, y);
        if(dayHourAnalysis.bestHour) ctx.fillText("\u23f0 Saa Bora: "+dayHourAnalysis.bestHour.hour+":00", PAD+300, y);
        y += 30;
        // Revenue by Weekday bars — was missing from this export; mirrors the live Mauzo kwa Siku ya Wiki chart
        ctx.fillStyle = "#0B1F45"; ctx.font="bold 12px Arial"; ctx.textAlign="left";
        ctx.fillText("Mauzo kwa Siku ya Wiki / Revenue by Weekday", PAD, y);
        y += 14;
        const dcMax = Math.max(...dayHourAnalysis.dayChart.map(d=>d.rev),1);
        const dcAvg = dayHourAnalysis.dayChart.reduce((s,d)=>s+d.rev,0)/dayHourAnalysis.dayChart.length;
        dayHourAnalysis.dayChart.forEach(d=>{
          const perfColor = dcAvg<=0 ? "#B8860B" : d.rev>=dcAvg*1.1 ? "#1B7A20" : d.rev<=dcAvg*0.85 ? "#C62828" : "#B8860B";
          ctx.fillStyle = "rgba(11,31,69,0.7)"; ctx.font="10px Arial"; ctx.textAlign="left";
          ctx.fillText(d.name, PAD, y+9);
          ctx.fillStyle = perfColor; ctx.font="bold 10px Arial"; ctx.textAlign="right";
          ctx.fillText(fmt(d.rev), W-PAD, y+9);
          const barMaxW = W-PAD*2-140;
          ctx.fillStyle = perfColor+"22";
          ctx.fillRect(PAD+90, y+2, barMaxW, 8);
          ctx.fillStyle = perfColor;
          ctx.fillRect(PAD+90, y+2, Math.max((d.rev/dcMax)*barMaxW,3), 8);
          y += 26;
        });
        y += 20;
      }

      // Service Mix + Cost Breakdown donuts, side by side
      if(hasSvc || hasCost){
        const donutY = y;
        function drawDonut(cx, cyTop, data, title){
          const total = data.reduce((s,d)=>s+d.value,0);
          if(total<=0) return;
          ctx.fillStyle = "#0B1F45"; ctx.font="bold 14px Arial"; ctx.textAlign="left";
          ctx.fillText(title, cx-70, cyTop);
          const cy = cyTop+80, R=55, ir=30;
          let ang = -Math.PI/2;
          data.forEach(d=>{
            const sw = (d.value/total)*Math.PI*2;
            ctx.beginPath();
            ctx.moveTo(cx,cy);
            ctx.arc(cx,cy,R,ang,ang+sw);
            ctx.closePath();
            ctx.fillStyle = d.color;
            ctx.fill();
            ang += sw;
          });
          ctx.fillStyle = "#F0F4F8"; ctx.beginPath(); ctx.arc(cx,cy,ir,0,Math.PI*2); ctx.fill();
          // Legend below
          let legY = cyTop+150;
          data.forEach(d=>{
            ctx.fillStyle = d.color; ctx.fillRect(cx-70, legY-9, 9, 9);
            ctx.fillStyle = "rgba(11,31,69,0.75)"; ctx.font="11px Arial"; ctx.textAlign="left";
            const p = Math.round(d.value/total*100);
            ctx.fillText(d.label+" \u00b7 "+p+"%", cx-56, legY);
            legY += 15;
          });
        }
        if(hasSvc) drawDonut(PAD+130, donutY, svcData, "Aina ya Huduma / Service Mix");
        if(hasCost) drawDonut(PAD+130+320, donutY, costData, "Gharama kwa Aina / Cost Breakdown");
        y += 230;
      }

      // Chakula vs Vinywaji — food vs beverage (non-alcoholic / alcoholic)
      if(catMix.total>0){
        ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
        ctx.fillText("Chakula vs Vinywaji / Food vs Beverages", PAD, y);
        y += 12;
        const rowsX=[["food","#1B6B20"],["soft","#00695C"],["beer","#E6A817"],["spirits","#6A1B9A"]];
        const lbl={food:"Chakula / Food",soft:"Visivyo na Pombe / Non-alcoholic",beer:"Bia / Beer",spirits:"Pombe Kali / Gin & Spirits"};
        rowsX.forEach(([k,col],i)=>{
          const v=catMix.m[k].rev, p=Math.round(v/catMix.total*100), by=y+i*34+14;
          ctx.fillStyle="#0B1F45"; ctx.font="12px Arial"; ctx.textAlign="left"; ctx.fillText(lbl[k], PAD, by);
          ctx.textAlign="right"; ctx.fillText(fmt(v)+" \u00b7 "+p+"%", W-PAD, by);
          ctx.fillStyle="rgba(11,31,69,0.08)"; ctx.fillRect(PAD, by+5, W-PAD*2, 7);
          ctx.fillStyle=col; ctx.fillRect(PAD, by+5, Math.max(2,(W-PAD*2)*v/catMix.total), 7);
        });
        y += 4*34+16;
        ctx.fillStyle="rgba(11,31,69,0.75)"; ctx.font="12px Arial"; ctx.textAlign="left";
        ctx.fillText("Vinywaji Jumla / Beverages: "+fmt(catMix.bev)+" ("+Math.round(catMix.bev/catMix.total*100)+"%)  \u00b7  Pombe / Alcohol: "+fmt(catMix.alc)+"  \u00b7  Bila Pombe / Non-alc: "+fmt(catMix.soft), PAD, y);
        y += 22;
        if(catMix.buyTotal>0){ ctx.fillText("Stock ya vinywaji iliyonunuliwa / Beverage stock bought: "+fmt(catMix.buyTotal), PAD, y); y += 22; }
        y += 20;
      }

      // Wiki Hii vs Iliyopita
      if(hasWk){
        ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
        ctx.fillText("Wiki Hii vs Iliyopita / This Week vs Last Week (siku "+wkCmp.days+")", PAD, y);
        y += 10;
        [["Chakula / Food",wkCmp.cur.m.food.rev,wkCmp.prevSame.m.food.rev],["Bila Pombe / Non-alcoholic",wkCmp.cur.soft,wkCmp.prevSame.soft],["Pombe / Alcohol",wkCmp.cur.alc,wkCmp.prevSame.alc],["Jumla / Total",wkCmp.cur.total,wkCmp.prevSame.total]].forEach(([lb,c,p],i)=>{
          const by=y+i*30+18, d=deltaPct(c,p);
          ctx.fillStyle="#0B1F45"; ctx.font=(i===3?"bold ":"")+"12px Arial"; ctx.textAlign="left"; ctx.fillText(lb, PAD, by);
          ctx.fillStyle="rgba(11,31,69,0.65)"; ctx.textAlign="right"; ctx.fillText(fmt(c)+" vs "+fmt(p), W-PAD-90, by);
          ctx.fillStyle = d===null||d>0 ? "#1B7A20" : d<0 ? "#C62828" : "#777"; ctx.font="bold 12px Arial";
          ctx.fillText(d===null?"mpya":(d>0?"+":"")+d+"%", W-PAD, by);
        });
        y += 4*30+36;
      }

      // Margin Advisor — was a brand-new section; adding it here from day one so it never falls out of sync with the export
      if(marginAdvice){
        function wrapLines(text, maxW, font){
          ctx.font = font;
          const words = text.split(" ");
          const lines = []; let line = "";
          words.forEach(w=>{
            const test = line+w+" ";
            if(ctx.measureText(test).width > maxW && line){ lines.push(line); line = w+" "; }
            else line = test;
          });
          lines.push(line);
          return lines;
        }
        function wrapText(text, x, startY, maxW, lineH, color, font){
          const lines = wrapLines(text, maxW, font);
          ctx.fillStyle = color; ctx.font = font; ctx.textAlign = "left";
          lines.forEach((line,i)=>ctx.fillText(line, x, startY+i*lineH));
          return startY + (lines.length-1)*lineH;
        }
        ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
        ctx.fillText("\ud83e\udde0 Kishauri cha Faida / Margin Advisor", PAD, y);
        y += 24;
        if(marginAdvice.cutNeeded>0){
          const gapLine1 = "Ili kufikia lengo 1:"+compassTarget+", punguza gharama kwa "+(presenterMode?marginAdvice.pctCutOfTop+"%":fmt(marginAdvice.cutNeeded))+" \u2014 kupunguza "+marginAdvice.topLabel+" kwa "+marginAdvice.pctCutOfTop+"% pekee kunatosha.";
          const gapLines = wrapLines(gapLine1, W-PAD*2-20, "12px Arial");
          const boxH = gapLines.length*15 + 24;
          ctx.fillStyle = "#FBF3DC"; ctx.fillRect(PAD,y,W-PAD*2,boxH);
          y = wrapText(gapLine1, PAD+10, y+18, W-PAD*2-20, 15, "#0B1F45", "12px Arial") + 22;
        }
        marginAdvice.top.slice(0,advisorShown).forEach((cat,i)=>{
          ctx.fillStyle = "#0B1F45"; ctx.font="bold 13px Georgia, serif"; ctx.textAlign="left";
          ctx.fillText("#"+(i+1)+" "+cat.label, PAD, y);
          ctx.fillStyle = "#B8860B"; ctx.font="bold 11px Arial"; ctx.textAlign="right";
          ctx.fillText(cat.pct+"%"+(presenterMode?"":" ("+fmt(cat.value)+")"), W-PAD, y);
          y += 18;
          cat.tips.forEach(tip=>{
            ctx.fillStyle = "#B8860B"; ctx.font="11px Arial"; ctx.textAlign="left";
            ctx.fillText("\u2192", PAD, y);
            y = wrapText(tip, PAD+14, y, W-PAD*2-14, 15, "rgba(11,31,69,0.75)", "11px Arial") + 19;
          });
          y += 6;
        });
        y += 14;
      }

      // Slow-moving items
      if(slowMoving.length>0){
        ctx.fillStyle = "#C62828"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
        ctx.fillText("\u26a0\ufe0f Bidhaa Zisizouzwa / Slow-Moving Items", PAD, y);
        y += 24;
        slowMoving.slice(0,slowShown).forEach(item=>{
          ctx.fillStyle = "rgba(11,31,69,0.8)"; ctx.font="12px Arial"; ctx.textAlign="left";
          ctx.fillText(item.name, PAD, y);
          ctx.fillStyle = "#C62828"; ctx.font="bold 11px Arial"; ctx.textAlign="right";
          ctx.fillText(item.daysSince===null?"Hakuna 30+ siku":item.daysSince+" siku", W-PAD, y);
          y += 26;
        });
        y += 20;
      }

      // Business Insights
      if(insights.length>0){
        ctx.fillStyle = "#0B1F45"; ctx.font="bold 15px Arial"; ctx.textAlign="left";
        ctx.fillText("Business Insights / Ushauri", PAD, y);
        y += 22;
        insights.forEach(ins=>{
          const c = ins.c==="good"?"#1B7A20":ins.c==="danger"?"#C62828":ins.c==="warn"?"#B8860B":"#1565C0";
          ctx.fillStyle = c; ctx.fillRect(PAD, y-12, 3, 34);
          ctx.fillStyle = "rgba(11,31,69,0.8)"; ctx.font="12px Arial"; ctx.textAlign="left";
          // simple wrap for long insight text
          const words = ins.msg.split(" ");
          let line = "", lineY = y;
          const maxW = W-PAD*2-16;
          words.forEach(w=>{
            const test = line+w+" ";
            if(ctx.measureText(test).width > maxW && line){
              ctx.fillText(line, PAD+12, lineY);
              line = w+" "; lineY += 16;
            } else line = test;
          });
          ctx.fillText(line, PAD+12, lineY);
          y = lineY + 30;
        });
      }

      // Footer
      y += 10;
      ctx.fillStyle = "rgba(11,31,69,0.4)"; ctx.font="11px Arial"; ctx.textAlign="center";
      ctx.fillText("Unyamwezini Jiko La Bibi JJJ \u00b7 " + APP_VERSION, W/2, H-20);

      canvas.toBlob(async (blob)=>{
        if(!blob){ setSharingImage(false); return; }
        const file = new File([blob], "akili-ripoti-"+today()+".png", {type:"image/png"});
        try {
          if(navigator.canShare && navigator.canShare({files:[file]})){
            await navigator.share({files:[file], title:"Ripoti ya Akili", text:"Ripoti ya Akili \u2014 Unyamwezini Jiko La Bibi JJJ"});
          } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href=url; a.download=file.name; a.click();
            URL.revokeObjectURL(url);
            alert("Picha imepakuliwa kwenye simu yako \u2014 tuma kwa WhatsApp mwenyewe. / Image saved to your phone \u2014 share it to WhatsApp manually.");
          }
        } catch(e){ console.warn("Share failed:", e); }
        setSharingImage(false);
      }, "image/png", 0.95);
    } catch(e){
      console.warn("Image generation failed:", e);
      setSharingImage(false);
    }
  }


  function healthGrade(h){
    if(h>=85) return "A";
    if(h>=70) return "B";
    if(h>=55) return "C";
    if(h>=40) return "D";
    return "F";
  }

  return (
    <div style={{padding:"12px clamp(10px,3vw,22px) 24px",maxWidth:1000,margin:"0 auto"}}>
      <FocusDeck title="Akili / Analytics" toolbar={<>
      <Card fold={"ak-period"} style={{padding:"1rem",marginBottom:10}}>
        <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Kipindi cha Uchambuzi / Analysis Period</p>
        <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:akiliRange==="custom"?8:0}}>
          {[["30days","Siku 30"],["month","Mwezi Huu"],["alltime","Muda Wote"],["custom","Chagua Tarehe"]].map(([k,l])=>(
            <button key={k} onClick={()=>setAkiliRange(k)} style={{padding:"5px 11px",borderRadius:99,border:"1px solid "+(akiliRange===k?t.gold:t.border),background:akiliRange===k?t.gold+"18":"transparent",color:akiliRange===k?t.gold:t.dim2,fontFamily:"sans-serif",fontSize:"11px",fontWeight:akiliRange===k?700:400,cursor:"pointer"}}>{l}</button>
          ))}
        </div>
        <div style={{marginTop:10,padding:"9px 12px",borderRadius:10,background:t.gold+"12",display:"flex",alignItems:"center",gap:7}}>
          <i className="ti ti-calendar" style={{fontSize:14,color:t.gold}}/>
          <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text}}>{rangeStart} → {rangeEnd}</span>
          <span style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>({rangeLabel})</span>
        </div>
        {akiliRange==="custom" && <div style={{display:"flex",gap:8,alignItems:"center",marginTop:8}}>
          <input type="date" value={akiliCustomStart} onChange={e=>{const v=e.target.value;if(v&&v<=today()){setAkiliCustomStart(v);if(v>akiliCustomEnd)setAkiliCustomEnd(v);}}} min={BUSINESS_START_DATE} max={today()} style={{flex:1,minWidth:0,width:"100%",boxSizing:"border-box",padding:"7px 6px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:12,color:t.inputColor,outline:"none"}}/>
          <span style={{color:t.dim2,fontSize:"11px"}}>—</span>
          <input type="date" value={akiliCustomEnd} onChange={e=>{const v=e.target.value;if(v&&v>=akiliCustomStart&&v<=today())setAkiliCustomEnd(v);}} min={akiliCustomStart} max={today()} style={{flex:1,minWidth:0,width:"100%",boxSizing:"border-box",padding:"7px 6px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:12,color:t.inputColor,outline:"none"}}/>
        </div>}
      </Card>
      <StaffCostToggle includeStaffCosts={includeStaffCosts} onToggle={toggleIncludeStaffCosts}/>
      {period.error&&<Card><p style={{color:t.rd}}>Imeshindwa kupakia rekodi / Could not load complete records.</p><button onClick={period.reload}>Jaribu tena / Retry</button></Card>}
      </>}>
        <FocusPanel key="overview" sw="Muhtasari" en="Overview" icon="ti-dashboard">
      <AkiliHero sales={s30} itemCosts={itemCosts} costs={c30} start={rangeStart} end={rangeEnd} gross={gross} spend={costs} net={net} margin={margin} includeStaffCosts={includeStaffCosts} loading={loading} drivers={drivers}/>
      {/* ═══ DIRA YA BIASHARA / BUSINESS COMPASS — bold, always visible, never masked ═══ */}
      <Card glow style={{padding:"1.3rem",marginBottom:10,border:"2px solid "+compassZone(costs>0?compassFull:1).color+"55"}}>
        <div style={{textAlign:"center",marginBottom:12}}>
          <p style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.gold,textTransform:"uppercase",letterSpacing:"1.5px",margin:0}}>🧭 Dira ya Biashara / Business Compass</p>
          <p style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,margin:"2px 0 0"}}>Uwiano wa Mapato dhidi ya Gharama / Revenue-to-Cost Ratio</p>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <div style={{textAlign:"center",padding:"14px 8px",borderRadius:14,background:compassZone(compassFull).color+"12",border:"1px solid "+compassZone(compassFull).color+"33"}}>
            <div style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:6}}>Jumla / Full (na Wafanyakazi)</div>
            <div style={{fontFamily:"Georgia,serif",fontSize:30,fontWeight:900,color:compassZone(compassFull).color,lineHeight:1}}>1:{compassFull>=99?"∞":compassFull.toFixed(2)}</div>
            <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:compassZone(compassFull).color,marginTop:6}}>{compassZone(compassFull).label}</div>
            <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,marginTop:1}}>{compassZone(compassFull).labelEn}</div>
            <Bar value={Math.min(compassFull,compassTarget)} max={compassTarget} color={compassZone(compassFull).color} h={4}/>
          </div>
          <div style={{textAlign:"center",padding:"14px 8px",borderRadius:14,background:compassZone(compassExStaff).color+"12",border:"1px solid "+compassZone(compassExStaff).color+"33"}}>
            <div style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:6}}>Bila Wafanyakazi / Excl. Staff</div>
            <div style={{fontFamily:"Georgia,serif",fontSize:30,fontWeight:900,color:compassZone(compassExStaff).color,lineHeight:1}}>1:{compassExStaff>=99?"∞":compassExStaff.toFixed(2)}</div>
            <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:compassZone(compassExStaff).color,marginTop:6}}>{compassZone(compassExStaff).label}</div>
            <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,marginTop:1}}>{compassZone(compassExStaff).labelEn}</div>
            <Bar value={Math.min(compassExStaff,compassTarget)} max={compassTarget} color={compassZone(compassExStaff).color} h={4}/>
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginTop:14,paddingTop:12,borderTop:"1px solid "+t.border}}>
          {editingTarget ? (
            <>
              <span style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,fontWeight:700}}>Lengo/Target 1:</span>
              <input type="number" step="0.1" min="1" value={targetInput} onChange={e=>setTargetInput(e.target.value)} autoFocus style={{width:60,padding:"5px 8px",borderRadius:8,border:"1px solid "+t.gold,background:t.inputBg,fontFamily:"sans-serif",fontSize:13,color:t.inputColor,outline:"none",textAlign:"center"}}/>
              <button onClick={saveTarget} style={{background:t.gr,color:t.onGr,border:"none",borderRadius:8,padding:"6px 12px",fontSize:11,fontWeight:700,cursor:"pointer"}}>Hifadhi</button>
              <button onClick={()=>{setEditingTarget(false);setTargetInput(String(compassTarget));}} style={{background:t.bg4,color:t.dim,border:"none",borderRadius:8,padding:"6px 10px",fontSize:11,cursor:"pointer"}}>✕</button>
            </>
          ) : (
            <button onClick={()=>setEditingTarget(true)} style={{background:"none",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:6}}>
              <span style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>Lengo Lako / Your Target: </span>
              <span style={{fontFamily:"Georgia,serif",fontSize:13,fontWeight:900,color:t.gold}}>1:{compassTarget}</span>
              <i className="ti ti-pencil" style={{fontSize:12,color:t.dim2}}/>
            </button>
          )}
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,textAlign:"center",margin:"10px 0 0",lineHeight:1.5}}>
          1:1 = Kuvunja Sawa / Breaking Even &nbsp;&middot;&nbsp; Chini ya 1:1 = Hasara / Losing &nbsp;&middot;&nbsp; 1:{compassTarget}+ = Lengo Limefikiwa / Target Reached
        </p>
        <p style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,textAlign:"center",margin:"6px 0 0",lineHeight:1.5,fontStyle:"italic"}}>
          Kadi hizi mbili huonyeshwa daima — swichi ya Na/Bila Wafanyakazi hapo juu haiathiri hesabu hii. / Both cards always show — the toggle above only affects Net/Margin/Health below, not these two ratios.
        </p>
      </Card>

      <Card glow style={{padding:"1.2rem",display:"flex",alignItems:"center",gap:16}}>
        <div style={{position:"relative",width:68,height:68,flexShrink:0}}>
          <svg width={68} height={68} style={{transform:"rotate(-90deg)"}}>
            <circle cx={34} cy={34} r={26} fill="none" stroke={hc} strokeWidth={7} strokeOpacity={0.12}/>
            <circle cx={34} cy={34} r={26} fill="none" stroke={hc} strokeWidth={7} strokeDasharray={health*1.63+" 163"} strokeLinecap="round" style={{filter:"drop-shadow(0 0 6px "+hc+"66)"}}/>
          </svg>
          <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
            <span style={{fontFamily:"Georgia,serif",fontSize:16,fontWeight:900,color:hc,lineHeight:1}}>{Math.round(health)}</span>
            <span style={{fontFamily:"Georgia,serif",fontSize:10,fontWeight:700,color:hc,lineHeight:1,marginTop:1}}>{healthGrade(health)}</span>
          </div>
        </div>
        <div>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 2px"}}>Business Health / Afya ya Biashara</p>
          <p style={{fontFamily:"Georgia,serif",fontSize:18,fontWeight:900,color:hc,margin:"0 0 2px"}}>{health>=70?"Excellent / Nzuri Sana":health>=40?"Average / Wastani":"At Risk / Hatarini"} · Daraja {healthGrade(health)}</p>
          <p style={{fontFamily:"sans-serif",fontSize:"10px",color:t.dim2,margin:0}}>Gross: {presenterMode?"100%":fmt(gross)} · Net: {presenterMode?(gross?Math.round(net/gross*100):0)+"%":fmt(net)} · Margin: {margin}%</p>
        </div>
      </Card>
        </FocusPanel>
        <FocusPanel key="forecast" sw="Mwenendo" en="Trends & forecast" icon="ti-chart-line">
      <ForecastCurrent141/>
      <Card fold={"ak-3"} style={{padding:"1rem"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:4}}>
          <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>
            <IconBadge emoji="📈" color={t.gold}/>
            <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Mwenendo wa Mauzo / Revenue Trend ({rangeStart}–{rangeEnd})</p>
          </div>
          <div onClick={toggleShowFullWeek} style={{flexShrink:0,display:"flex",alignItems:"center",gap:5,padding:"5px 9px",borderRadius:99,background:t.gold+"14",border:"1px solid "+t.gold+"33",cursor:"pointer"}}>
            <i className="ti ti-calendar-off" style={{fontSize:11,color:t.gold}}/>
            <span style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,color:t.gold,whiteSpace:"nowrap"}}>{showFullWeek?"Wiki 7 / Full Week":"Siku 6 za Kazi / 6 Operating"}</span>
          </div>
        </div>
        {!showFullWeek && <p style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,margin:"0 0 8px",fontStyle:"italic"}}>Siku ya kufungwa imeondolewa kwenye wastani na chati / Closed day is excluded from the average and chart, so it doesn't show as a false "bad" day.</p>}
        <div style={{display:"flex",alignItems:"center",gap:8,margin:"10px 0 14px"}}>
          <span style={{fontSize:16,color:weekOverWeek.pct>=0?t.gr:t.rd}}>{weekOverWeek.pct>=0?"▲":"▼"}</span>
          <span style={{fontFamily:"Georgia,serif",fontSize:20,fontWeight:900,color:weekOverWeek.pct>=0?t.gr:t.rd}}>{Math.abs(weekOverWeek.pct)}%</span>
          <span style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>wiki hii vs wiki iliyopita / this week vs last</span>
        </div>
        <TrendChart data={trendData} textColor={t.text} dimColor={t.dim2} bgColor={t.bg2} borderColor={t.border}/>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:4}}>
          <span style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2}}>{trendData[0]?.label}</span>
          <span style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2}}>👈 Gusa na buruta kuona tarehe / Touch &amp; drag to explore</span>
          <span style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2}}>{trendData[trendData.length-1]?.label}</span>
        </div>
      </Card>
      {dayHourAnalysis.bestDay && <Card fold={"ak-dayhour"} foldDef={false} style={{padding:"1rem"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}><IconBadge emoji="🕐" color={t.bl}/><p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Siku na Saa Bora / Best Day &amp; Hour ({rangeStart}–{rangeEnd})</p></div>
        <div style={{display:"flex",gap:10,marginBottom:14}}>
          <div style={{flex:1,background:t.gold+"12",borderRadius:10,padding:"12px",textAlign:"center"}}>
            <div style={{fontSize:20,marginBottom:4}}>📅</div>
            <div style={{fontFamily:"Georgia,serif",fontSize:16,fontWeight:900,color:t.gold}}>{dayHourAnalysis.bestDay.name}</div>
            <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,marginTop:2}}>Siku Bora / Best Day</div>
            <div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,marginTop:3}}>{fmt(dayHourAnalysis.bestDay.rev)}</div>
          </div>
          {dayHourAnalysis.bestHour && <div style={{flex:1,background:t.bl+"12",borderRadius:10,padding:"12px",textAlign:"center"}}>
            <div style={{fontSize:20,marginBottom:4}}>⏰</div>
            <div style={{fontFamily:"Georgia,serif",fontSize:16,fontWeight:900,color:t.bl}}>{dayHourAnalysis.bestHour.hour}:00</div>
            <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,marginTop:2}}>Saa Bora / Peak Hour{dayHourAnalysis.bestHour.isEstimate?" (makadirio)":""}</div>
            <div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,marginTop:3}}>{fmt(dayHourAnalysis.bestHour.rev)}</div>
          </div>}
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Mauzo kwa Siku ya Wiki / Revenue by Weekday{showFullWeek?"":" (Siku 6/6 Days)"}</p>
        {dayHourAnalysis.dayChart.map(d=>{
          const maxRev = Math.max(...dayHourAnalysis.dayChart.map(x=>x.rev),1);
          const weekAvg = dayHourAnalysis.dayChart.reduce((s,x)=>s+x.rev,0)/dayHourAnalysis.dayChart.length;
          const dayEmojis = {"Jumapili":"😴","Jumatatu":"🌱","Jumanne":"⚡","Jumatano":"🔆","Alhamisi":"🚀","Ijumaa":"🎉","Jumamosi":"🏆"};
          const isBest = d.rev===maxRev && d.rev>0;
          const perfColor = weekAvg<=0 ? t.gold : d.rev>=weekAvg*1.1 ? t.gr : d.rev<=weekAvg*0.85 ? t.rd : t.gold;
          return (
            <div key={d.name} style={{marginBottom:7}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",fontSize:10,color:t.dim,marginBottom:2}}>
                <span style={{display:"flex",alignItems:"center",gap:6}}>
                  <span style={{fontSize:13}}>{dayEmojis[d.name]||"📆"}</span>
                  <span>{d.name}</span>
                  {isBest && <span style={{fontSize:9,background:t.gold+"20",color:t.gold,padding:"1px 6px",borderRadius:5,fontWeight:700}}>BORA</span>}
                </span>
                <span style={{fontWeight:700,color:perfColor}}>{fmt(d.rev)}</span>
              </div>
              <Bar value={d.rev} max={maxRev} color={perfColor} h={5}/>
            </div>
          );
        })}
        <div style={{display:"flex",gap:10,justifyContent:"center",marginTop:8}}>
          <span style={{fontSize:9,color:t.dim2,fontFamily:"sans-serif",display:"flex",alignItems:"center",gap:3}}><span style={{width:7,height:7,borderRadius:"50%",background:t.gr,display:"inline-block"}}/>Juu ya Wastani</span>
          <span style={{fontSize:9,color:t.dim2,fontFamily:"sans-serif",display:"flex",alignItems:"center",gap:3}}><span style={{width:7,height:7,borderRadius:"50%",background:t.gold,display:"inline-block"}}/>Wastani</span>
          <span style={{fontSize:9,color:t.dim2,fontFamily:"sans-serif",display:"flex",alignItems:"center",gap:3}}><span style={{width:7,height:7,borderRadius:"50%",background:t.rd,display:"inline-block"}}/>Chini ya Wastani</span>
        </div>
      </Card>}
      {(wkCmp.cur.total>0||wkCmp.prevSame.total>0)&&<Card fold={"ak-week"} foldDef={false} style={{padding:"1rem"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
          <IconBadge emoji="📆" color={t.gold}/>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Wiki Hii vs Iliyopita / This Week vs Last Week</p>
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"0 0 10px",lineHeight:1.5}}>Siku {wkCmp.days} za kwanza za kila wiki (Jumamosi →) / First {wkCmp.days} day(s) of each week (from Saturday), so it is a fair comparison.</p>
        {[["🍛 Chakula / Food",wkCmp.cur.m.food.rev,wkCmp.prevSame.m.food.rev],["🥤 Bila Pombe / Non-alc",wkCmp.cur.soft,wkCmp.prevSame.soft],["🍺🥃 Pombe / Alcohol",wkCmp.cur.alc,wkCmp.prevSame.alc],["Jumla / Total",wkCmp.cur.total,wkCmp.prevSame.total]].map(([lb,c,p],i)=>{
          const d=deltaPct(c,p); const col=d===null?t.gr:d>0?t.gr:d<0?t.rd:t.dim2;
          return (<div key={lb} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderTop:i===3?"2px solid "+t.border:"1px solid "+t.border}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:i===3?800:700,color:t.text}}>{lb}</div>
              <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>{presenterMode?"—":fmt(c)+" vs "+fmt(p)}</div>
            </div>
            <div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:800,color:col,flexShrink:0}}>{d===null?"▲ mpya/new":(d>0?"▲ +":d<0?"▼ ":"= ")+d+"%"}</div>
          </div>);
        })}
        {!presenterMode&&wkCmp.prevFull.total>0&&<p style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,margin:"8px 0 0",lineHeight:1.5}}>Wiki iliyopita nzima / Last full week ({wkCmp.lastStart}→{wkCmp.lastEnd}): 🍛 {fmt(wkCmp.prevFull.m.food.rev)} · 🥤 {fmt(wkCmp.prevFull.soft)} · 🍺🥃 {fmt(wkCmp.prevFull.alc)}</p>}
      </Card>}
        </FocusPanel>
        <FocusPanel key="products" sw="Bidhaa" en="Products & stock" icon="ti-package">
      <ProductIntelligence140 data={products} ready={period.ready&&synced} loading={loading} error={period.error} start={rangeStart} end={rangeEnd}/>
      <StockIntelligencePanel142 data={stockPlan} status={stockHistory.error?"error":stockHistory.ready&&synced?"ok":"loading"} onRetry={stockHistory.reload}/>
      {slowMoving.length>0 && <Card fold={"ak-slow"} foldDef={false} style={{padding:"1rem"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:4}}>
          <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}><IconBadge emoji="⚠️" color={t.rd}/><p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.rd,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Bidhaa Zisizouzwa / Slow-Moving Items</p></div>
          {slowMoving.length>5 && <CountSelector value={slowN} onChange={setSlowN} total={slowMoving.length}/>}
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:"10px",color:t.dim2,margin:"0 0 12px"}}>Hazijauzwa kwa siku 14+ / Not sold in 14+ days</p>
        {slowMoving.slice(0,slowShown).map(item=>(
          <div key={item.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 0",borderBottom:"1px solid "+t.border}}>
            <span style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.text}}>{item.name}</span>
            <span style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,color:t.rd,background:t.rd+"12",padding:"3px 9px",borderRadius:6,flexShrink:0}}>
              {item.daysSince===null ? "Hakuna mauzo 30+ siku" : item.daysSince+" siku"}
            </span>
          </div>
        ))}
        <p style={{fontFamily:"sans-serif",fontSize:"10px",color:t.dim,marginTop:10,marginBottom:0,fontStyle:"italic"}}>💡 Fikiria kuondoa kwenye menyu, kupunguza bei, au kutangaza / Consider removing, discounting, or promoting these.</p>
      </Card>}
      {catMix.total>0&&<Card fold={"ak-cat"} foldDef={false} style={{padding:"1rem"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
          <IconBadge emoji="🍽️" color={t.gold}/>
          <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Chakula vs Vinywaji / Food vs Beverages</p>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
          {[["food","🍛","Chakula / Food",catMix.m.food.rev,catMix.m.food.qty,t.gr],["bev","🥂","Vinywaji / Beverages",catMix.bev,catMix.bevQty,t.bl]].map(([k,em,lb,v,q,col])=>(
            <div key={k} style={{background:col+"14",border:"1px solid "+col+"44",borderRadius:12,padding:"10px",minWidth:0}}>
              <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,color:t.dim2}}>{em} {lb}</div>
              <div style={{fontFamily:"Georgia,serif",fontSize:16,fontWeight:900,color:col,margin:"2px 0",overflowWrap:"anywhere"}}>{presenterMode?Math.round(v/catMix.total*100)+"%":fmt(v)}</div>
              <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>{Math.round(v/catMix.total*100)}% · {q} {q===1?"sale item":"items"}</div>
            </div>
          ))}
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Ndani ya Vinywaji / Within Beverages</p>
        {catMix.bev===0?<p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:0}}>Hakuna mauzo ya vinywaji bado / No beverage sales in this period</p>:
        [["soft",t.gr],["beer",t.gold],["spirits",t.pu]].map(([k,col])=>{
          const v=catMix.m[k].rev, buy=catMix.buy[k];
          return (<div key={k} style={{marginBottom:10}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:8,fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.text,marginBottom:3}}>
              <span style={{minWidth:0}}>{CLS_META[k].l}</span>
              <span style={{flexShrink:0}}>{presenterMode?Math.round(v/catMix.bev*100)+"%":fmt(v)}</span>
            </div>
            <Bar value={v} max={catMix.bev} color={col} h={6}/>
            <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,marginTop:3}}>
              {Math.round(v/catMix.bev*100)}% ya vinywaji · {catMix.m[k].qty} pcs{!presenterMode&&buy>0?" · Stock bought "+fmt(buy):""}
            </div>
          </div>);
        })}
        {catMix.bev>0&&<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginTop:4}}>
          <div style={{background:t.gr+"14",borderRadius:10,padding:"8px 10px"}}>
            <div style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase"}}>Bila Pombe / Non-alc</div>
            <div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:t.gr}}>{presenterMode?Math.round(catMix.soft/catMix.bev*100)+"%":fmt(catMix.soft)}</div>
          </div>
          <div style={{background:t.pu+"14",borderRadius:10,padding:"8px 10px"}}>
            <div style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase"}}>Pombe / Alcoholic</div>
            <div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:800,color:t.pu}}>{presenterMode?Math.round(catMix.alc/catMix.bev*100)+"%":fmt(catMix.alc)}</div>
          </div>
        </div>}
        {!presenterMode&&catMix.buyTotal>0&&<p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"10px 0 0"}}>Vinywaji: mauzo {fmt(catMix.bev)} − stock iliyonunuliwa {fmt(catMix.buyTotal)} = <b style={{color:catMix.bev-catMix.buyTotal>=0?t.gr:t.rd}}>{fmt(catMix.bev-catMix.buyTotal)}</b></p>}
      </Card>}
      {itemStats.length>0&&<Card fold={"ak-items"} foldDef={false} style={{padding:"1rem"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:12}}>
          <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>
            <IconBadge emoji="🏆" color={t.gold}/>
            <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Bidhaa kwa mauzo / Sales leaders</p>
          </div>
          {itemsView.length>5 && <CountSelector value={topItemsN} onChange={setTopItemsN} total={itemsView.length}/>}
        </div>
        {catMix.bev>0&&<div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:12}}>
          {[["all","Zote / All"],["food","🍛 Chakula"],["soft","🥤 Bila Pombe"],["beer","🍺 Bia"],["spirits","🥃 Pombe Kali"]].map(([k,l])=>(
            <button key={k} onClick={()=>setTopFilter(k)} style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,padding:"5px 10px",borderRadius:99,cursor:"pointer",border:"1px solid "+(topFilter===k?t.gold:t.border||"#ccc"),background:topFilter===k?t.gold+"22":"transparent",color:topFilter===k?t.gold:t.dim2}}>{l}</button>
          ))}
        </div>}
        {itemsView.length===0&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"4px 0 0"}}>Hakuna mauzo / No sales</p>}
        {itemsView.slice(0,topItemsShown).map((item,i)=>{
          const maxRev = itemsView[0].rev;
          const ratio = maxRev>0 ? item.rev/maxRev : 0;
          const tempEmoji = ratio>=0.66 ? "🔥" : ratio<=0.33 ? "❄️" : "🌤️";
          const tempColor = ratio>=0.66 ? t.rd : ratio<=0.33 ? t.bl : t.gold;
          return (
          <div key={item.id} style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
            <span style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:900,color:i===0?t.gold:t.dim2,width:16,flexShrink:0}}>{i+1}</span>
            <IconBadge emoji={tempEmoji} color={tempColor}/>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontFamily:"sans-serif",fontSize:"11px",fontWeight:700,color:t.text,marginBottom:3}}>{item.name}</div>
              <Bar value={item.rev} max={itemsView[0].rev} color={i===0?t.gold:t.bl} h={5}/>
            </div>
            <div style={{textAlign:"right",minWidth:0,maxWidth:"43%",overflowWrap:"anywhere"}}>
              <div style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.text}}>{fmt(item.rev)}</div>
              {!presenterMode&&item.margin!==null&&<span style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:item.margin<0?t.rd:item.margin<15?t.gold:t.gr}}>{item.margin.toFixed(1)}% mchango / contribution</span>}
            </div>
          </div>
          );
        })}
        <p style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,marginTop:4,marginBottom:0,fontStyle:"italic"}}>🔥 Inauzwa sana &nbsp; 🌤️ Wastani &nbsp; ❄️ Polepole</p>
      </Card>}
        </FocusPanel>
        <FocusPanel key="profit" sw="Faida" en="Profit & costs" icon="ti-wallet">
      {(() => {
        const marginColor = margin>25?t.gr:margin>0?t.gold:t.rd;
        const marginFillPct = Math.max(0, Math.min(100, margin));
        const actionTip = margin>=25
          ? {sw:"Afya njema — fikiria kuwekeza kwenye ukuaji.", en:"Healthy — consider reinvesting in growth."}
          : margin>=10
          ? {sw:"Karibu — punguza gharama kubwa zaidi kidogo.", en:"Close — trim your biggest cost a bit more."}
          : margin>=0
          ? {sw:"Chini ya afya njema — angalia Kishauri cha Faida chini.", en:"Below healthy — check Margin Advisor below."}
          : {sw:"Unapoteza pesa — hatua za haraka zinahitajika.", en:"Losing money — urgent action needed."};
        return (
          <Card fold={"ak-margin-explainer"} foldDef={false} style={{padding:"1rem",margin:"10px 0"}}>
            <div style={{fontFamily:"system-ui,sans-serif",fontSize:12,fontWeight:750,color:t.dim}}>Maelezo ya margin / Margin explanation</div>
            <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"center",gap:14,marginTop:12}}>
              <div style={{flex:"1 1 110px",minWidth:110,maxWidth:170}}>
                <p style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"0.5px",margin:"0 0 4px"}}>Maana Yake / Meaning</p>
                <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim,margin:0,lineHeight:1.5}}>
                  TZS <b style={{color:marginColor}}>{margin}</b> kati ya kila TZS 100 ya mauzo ni faida. / TZS {margin} of every 100 in sales is profit.
                </p>
              </div>
              <div style={{flexShrink:0,position:"relative",width:100,height:100}}>
                <svg width={100} height={100} style={{transform:"rotate(-90deg)"}}>
                  <circle cx={50} cy={50} r={40} fill="none" stroke={marginColor} strokeWidth={9} strokeOpacity={0.12}/>
                  <circle cx={50} cy={50} r={40} fill="none" stroke={marginColor} strokeWidth={9} strokeDasharray={marginFillPct*2.513+" 251.3"} strokeLinecap="round" style={{filter:"drop-shadow(0 0 6px "+marginColor+"66)"}}/>
                </svg>
                <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                  <span style={{fontFamily:"Georgia,serif",fontSize:26,fontWeight:900,color:marginColor,lineHeight:1}}>{margin}%</span>
                </div>
              </div>
              <div style={{flex:"1 1 110px",minWidth:110,maxWidth:170,textAlign:"right"}}>
                <p style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"0.5px",margin:"0 0 4px"}}>Hatua / Next Step</p>
                <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim,margin:0,lineHeight:1.5}}>
                  {actionTip.sw} / {actionTip.en}
                </p>
              </div>
            </div>
            <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"10px 0 10px",textAlign:"center"}}>Margin %</p>
            <div style={{display:"flex",flexWrap:"wrap",gap:"6px 12px",justifyContent:"center",borderTop:"1px solid "+t.border,paddingTop:10}}>
              <span style={{fontSize:9,color:t.dim2,fontFamily:"sans-serif",display:"flex",alignItems:"center",gap:4}}><span style={{width:7,height:7,borderRadius:"50%",background:t.gr,display:"inline-block"}}/>25%+ Afya Njema/Healthy</span>
              <span style={{fontSize:9,color:t.dim2,fontFamily:"sans-serif",display:"flex",alignItems:"center",gap:4}}><span style={{width:7,height:7,borderRadius:"50%",background:t.gold,display:"inline-block"}}/>0-24% Boresha/Improve</span>
              <span style={{fontSize:9,color:t.dim2,fontFamily:"sans-serif",display:"flex",alignItems:"center",gap:4}}><span style={{width:7,height:7,borderRadius:"50%",background:t.rd,display:"inline-block"}}/>&lt;0% Hasara/Losing</span>
            </div>
          </Card>
        );
      })()}
      {(svcData.length>0||costData.length>0)&&(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(260px, 1fr))",gap:10}}>
          {svcData.length>0&&<Card fold={"ak-svc"} foldDef={false} style={{padding:"1rem"}}>
            <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 12px"}}>Service Mix / Aina ya Huduma</p>
            <Donut data={svcData} size={120}/>
          </Card>}
          {costData.length>0&&<Card fold={"ak-cost"} foldDef={false} style={{padding:"1rem"}}>
            <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 12px"}}>Cost Breakdown / Gharama kwa Aina</p>
            <Donut data={costData} size={120}/>
          </Card>}
        </div>
      )}
      {marginAdvice && <Card fold={"ak-margin"} foldDef={false} glow style={{padding:"1.1rem",border:"1px solid "+t.gold+"33"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:6}}>
          <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>
            <IconBadge emoji="🧠" color={t.gold}/>
            <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.gold,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Kishauri cha Faida / Margin Advisor</p>
          </div>
          {marginAdvice.top.length>3 && <CountSelector value={advisorN} onChange={setAdvisorN} options={[3,5,10,"All"]} total={marginAdvice.top.length}/>}
        </div>
        {marginAdvice.cutNeeded>0 && (
          <div style={{background:t.gold+"12",borderRadius:10,padding:"10px 12px",marginBottom:12}}>
            <p style={{fontFamily:"sans-serif",fontSize:11,color:t.text,margin:0,lineHeight:1.5}}>
              Ili kufikia lengo lako la <b style={{color:t.gold}}>1:{compassTarget}</b>, unahitaji kupunguza gharama kwa jumla ya <b style={{color:t.gold}}>{presenterMode?marginAdvice.pctCutOfTop+"%":fmt(marginAdvice.cutNeeded)}</b>{presenterMode?"":" (au ongeza mauzo kwa kiasi hicho)"}. Kupunguza <b>{marginAdvice.topLabel}</b> peke yake kwa <b style={{color:t.gold}}>{marginAdvice.pctCutOfTop}%</b> kunatosha kufikia lengo.
              <br/><span style={{color:t.dim2,fontSize:10}}>To hit your 1:{compassTarget} target, total costs need to drop by {presenterMode?marginAdvice.pctCutOfTop+"%":fmt(marginAdvice.cutNeeded)}{presenterMode?"":" (or grow revenue by that much instead)"}. Cutting just {marginAdvice.topLabel} by {marginAdvice.pctCutOfTop}% alone would get you there.</span>
            </p>
          </div>
        )}
        {marginAdvice.top.slice(0,advisorShown).map((cat,i)=>(
          <div key={cat.label} style={{marginBottom:i<advisorShown-1?14:0,paddingBottom:i<advisorShown-1?14:0,borderBottom:i<advisorShown-1?"1px solid "+t.border:"none"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6}}>
              <span style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:900,color:t.text}}>#{i+1} {cat.label}</span>
              <span style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.gold}}>{cat.pct}% {presenterMode?"":"("+fmt(cat.value)+")"} ya mauzo/of revenue</span>
            </div>
            {cat.tips.map((tip,ti)=>(
              <div key={ti} style={{display:"flex",gap:6,marginBottom:5}}>
                <span style={{color:t.gold,fontSize:11,flexShrink:0}}>→</span>
                <span style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,lineHeight:1.5}}>{tip}</span>
              </div>
            ))}
          </div>
        ))}
      </Card>}
        </FocusPanel>
        <FocusPanel key="insights" sw="Ushauri" en="Insights & export" icon="ti-bulb">
      {insights.length>0&&<div>
        <p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 8px"}}>Business Insights / Ushauri</p>
        {insights.map((ins,i)=><div key={i} className={ins.glow?"jiko-glow":undefined} style={{...(ins.glow?{"--glow":ins.c==="warn"?"#ffb300":"#2ecc71"}:{}),background:ins.c==="good"?t.gr+"12":ins.c==="danger"?t.rd+"12":ins.c==="warn"?t.gold+"12":t.bl+"12",borderLeft:"3px solid "+(ins.c==="good"?t.gr:ins.c==="danger"?t.rd:ins.c==="warn"?t.gold:t.bl),borderRadius:"0 10px 10px 0",padding:"9px 13px",marginBottom:6,fontFamily:"sans-serif",fontSize:"12px",color:t.text,lineHeight:1.5}}>{ins.msg}</div>)}
      </div>}
      <div style={{display:"flex",gap:8,marginTop:10}}>
        <button onClick={sendAkiliReport} style={{flex:1,background:"rgba(37,211,102,0.12)",color:t.waInk,border:"1px solid rgba(37,211,102,0.3)",borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:12,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
          <i className="ti ti-brand-whatsapp"/> Maandishi / Text
        </button>
        <button onClick={shareAkiliVisualImage} disabled={sharingImage} style={{flex:1,background:sharingImage?t.bg4:t.gold+"14",color:sharingImage?t.dim2:t.gold,border:"1px solid "+(sharingImage?t.border:t.gold+"44"),borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:12,fontWeight:700,cursor:sharingImage?"default":"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
          <i className="ti ti-photo"/> {sharingImage?"Inatengeneza...":"Picha Kamili / Full Image"}
        </button>
      </div>
        </FocusPanel>
      </FocusDeck>
      <ReportPreviewModal text={akiliPreview} onClose={()=>setAkiliPreview(null)}/>
    </div>
  );
}

/* ═══ MENU TAB ═══ */
// V4.0-135 — inventory estimates from explicitly recorded counts and configured item costs.
// No stock movement ledger exists: these numbers are planning estimates, never physical stock guarantees.
const INV_LOW=5, INV_COVER_DAYS=7, INV_WINDOW=30;
const invNum=v=>v!==undefined&&v!==null&&String(v).trim()!==""&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
// V142: read-only stock intelligence. Sales do not constitute a stock movement ledger.
function stockIntelligence142(catalog,stockQty,stock,itemCosts,sales,asOf=today(),ready=true){
  const end=hrAdd(asOf,-1),start=hrAdd(end,-29);
  const S=ready?(sales||[]).filter(r=>r.sale_date>=start&&r.sale_date<=end):[];
  const days=new Set(S.filter(r=>r.item_id&&productNumber140(r.quantity)>0&&productNumber140(r.total_price)>=0&&productNumber140(r.total_price)!==null).map(r=>r.sale_date)).size;
  const history=new Map();
  for(const r of S){
    if(!r.item_id)continue;
    const x=history.get(r.item_id)||{sold:0,days:new Set(),invalid:false,records:0};
    const n=productNumber140(r.quantity),v=productNumber140(r.total_price);
    x.records++;
    // Refunds may not physically replenish stock; do not guess. Verify fractional/mixed units.
    if(n===null||!Number.isSafeInteger(n)||n<=0||v===null||v<0)x.invalid=true;
    else{x.sold+=n;x.days.add(r.sale_date);}
    history.set(r.item_id,x);
  }
  const rows=(catalog||[]).filter(c=>!c.hidden&&c.packaged&&!c.mixed).map(c=>{
    const q=invNum(stockQty[c.id]),qty=q!==null&&Number.isSafeInteger(q)?q:null,unitCost=invNum(itemCosts[c.id]),cost=unitCost>0?unitCost:null;
    const h=history.get(c.id)||{sold:0,days:new Set(),invalid:false,records:0},unavailable=!!stock[c.id],conflict=unavailable&&qty>0;
    const historyOK=ready&&days>=7&&start>=BUSINESS_START_DATE,velocity=historyOK&&!h.invalid&&h.days.size>=3&&h.sold>0?h.sold/30:null;
    const cover=velocity!==null&&qty!==null&&!conflict?qty/velocity:null;
    const reorder=cover!==null?Math.max(0,Math.ceil(velocity*7-qty)):null;
    const slow=historyOK&&!h.invalid&&h.records===0&&qty>0;
    const status=conflict?"conflict":qty===null?"unknown":qty===0?"zero":h.invalid?"review":cover!==null&&cover<2?"urgent":cover!==null&&cover<7?"low":slow?"slow":unavailable?"unavailable":velocity===null?"sample":"ok";
    return {...c,qty,cost,unavailable,conflict,sold:ready&&!h.invalid?h.sold:null,saleDays:h.days.size,invalid:h.invalid,velocity,cover,reorder,slow,status,orderValue:reorder!==null&&cost!==null?reorder*cost:null,stockValue:qty!==null&&cost!==null?qty*cost:null};
  }).sort((a,b)=>["conflict","zero","urgent","low","unknown","review","unavailable","slow","sample","ok"].indexOf(a.status)-["conflict","zero","urgent","low","unknown","review","unavailable","slow","sample","ok"].indexOf(b.status)||(a.cover??Infinity)-(b.cover??Infinity)||a.name.localeCompare(b.name));
  const orders=rows.filter(r=>r.reorder>0);
  return {start,end,days,ready,rows,known:rows.filter(r=>r.qty!==null).length,shortages:rows.filter(r=>["zero","urgent","low"].includes(r.status)).length,conflicts:rows.filter(r=>r.conflict).length,unknown:rows.filter(r=>r.qty===null).length,slow:rows.filter(r=>r.slow).length,orders:orders.length,pricedOrders:orders.filter(r=>r.orderValue!==null).length,orderValue:orders.reduce((n,r)=>n+(r.orderValue??0),0)};
}
function stockAdvisor142(d){
  const compact=r=>({name:r.name,status:r.status,count:r.qty,estDays:r.cover,reorderUnits:r.reorder,estimatedPurchaseValue:r.orderValue});
  return {start:d.start,end:d.end,recordedSalesDays:d.days,eligibleItems:d.rows.length,countedItems:d.known,shortages:d.shortages,conflicts:d.conflicts,unknownCounts:d.unknown,slow:d.slow,orders:d.orders,pricedOrders:d.pricedOrders,estimatedPricedOrders:d.orderValue,alerts:d.rows.filter(r=>!["ok","sample"].includes(r.status)).slice(0,6).map(compact),
    definition:"Recorded count snapshot, packaged single-unit drinks only, last 30 completed Tanzania calendar days, unrecorded days treated as zero, 7 recorded business sales days and 3 product sales days minimum. Refund/fractional/invalid records or availability-count conflicts withhold reorder estimate. Verify actual counts and unit compatibility. No receipt, movement, ingredient or waste ledger: alerts are not evidence of loss or theft. Estimated purchase value uses current unit costs, not expenses."};
}
function stockReconcile142(input,unitCost=null){
  const keys=["opening","received","sold","waste","other","closing"];
  const nums=keys.map(k=>/^\d{1,8}$/.test(String(input[k]??""))?Number(input[k]):null);
  if(nums.some(n=>n===null))return null;
  const [opening,received,sold,waste,other,closing]=nums,expected=opening+received-sold-waste-other;
  if(expected<0)return {invalid:true};
  const difference=closing-expected,c=invNum(unitCost),known=c!==null&&c>0;
  return {expected,difference,waste,wasteValue:known?waste*c:null,differenceValue:known?difference*c:null,invalid:false};
}
const STOCK_STATUS_142={conflict:"Hali na idadi hazilingani / Count-status mismatch",zero:"Idadi ni sifuri / Zero recorded count",urgent:"Chini ya siku 2 / Under 2 days",low:"Chini ya siku 7 / Under 7 days",unknown:"Idadi haijulikani / Count unknown",review:"Hakiki marejesho au vipimo / Check refunds or units",unavailable:"Haipatikani / Marked unavailable",slow:"Hakuna mauzo / No recorded sales",sample:"Sampuli ndogo / Limited history",ok:"Siku 7 au zaidi / 7+ days"};
function StockIntelligencePanel142({data,status="ok",onRetry,compact=false}){
  const {t,presenterMode}=useT();
  const [filter,setFilter]=useState("action"),[limit,setLimit]=useState(5);
  if(presenterMode)return null;
  const box={background:t.cardBg,border:"1px solid "+t.border,borderRadius:15,padding:12,margin:"10px 0",minWidth:0,fontFamily:"system-ui,sans-serif",color:t.text};
  const sub={fontSize:11,color:t.dim,lineHeight:1.45,margin:"6px 0"};
  const title=<b style={{fontSize:15,color:t.gold}}>Akili ya stoo / Stock intelligence</b>;
  if(status!=="ok"||!data)return <section style={box}>{title}<p style={sub}>{status==="error"?"Historia haipatikani / History unavailable":"Inapakia / Loading"}</p>{status==="error"&&onRetry&&<button onClick={onRetry}>Jaribu tena / Retry</button>}</section>;
  const d=data,m=n=>Number.isFinite(n)?fmt(Math.round(n)):"—",count=n=>n===null?"—":n;
  const kpi=(l,v,color)=><div style={{background:t.bg3,borderRadius:10,padding:9,minWidth:0}}><div style={{fontSize:10.5,color:t.dim}}>{l}</div><b style={{display:"block",fontSize:22,color,overflowWrap:"anywhere"}}>{v}</b></div>;
  const opts=[["action","Kagua / Review"],["order","Nunua / Reorder"],["slow","Mauzo sifuri / No sales"],["all","Zote / All"]];
  const filtered=d.rows.filter(r=>filter==="all"||filter==="order"&&r.reorder>0||filter==="slow"&&r.slow||filter==="action"&&!["ok","sample"].includes(r.status));
  return <section style={box} aria-label="Akili ya stoo / Stock intelligence">
    {title}<p style={sub}>{d.start} – {d.end} · Siku 30 kamili / 30 complete days · {d.days}/30 siku zenye mauzo / sales days. Vinywaji vya vipande sawa tu / Compatible packaged drinks only.</p>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6}}>
      {kpi("Stoo inayohitaji ukaguzi / Shortage alerts",d.shortages,t.rd)}{kpi("Hali haitoshei / Count-status mismatch",d.conflicts,t.gold)}
      {kpi("Idadi haijulikani / Unknown counts",d.unknown,t.bl)}{kpi("Hakuna mauzo / No recorded sales",d.slow,t.pu)}
    </div>
    <div style={{display:"flex",justifyContent:"space-between",gap:6,fontSize:11,marginTop:9}}><span>Idadi iliyowekwa / Recorded count coverage</span><b>{d.known}/{d.rows.length}</b></div>
    <div role="progressbar" aria-label="Recorded count coverage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={d.rows.length?Math.round(d.known/d.rows.length*100):0} style={{height:7,borderRadius:4,background:t.bg3,overflow:"hidden",margin:"4px 0 8px"}}><div style={{height:"100%",width:(d.rows.length?d.known/d.rows.length*100:0)+"%",background:t.bl}}/></div>
    {d.days<7&&<p style={sub}>Sampuli haitoshi; hakuna utabiri wa ununuzi / Too few recorded sales days; no reorder projection.</p>}
    <div style={{background:t.bg3,borderRadius:10,padding:9,margin:"8px 0"}}>
      <div style={{fontSize:11}}>Ununuzi wa siku 7 (makadirio) / Estimated 7-day purchase</div>
      <b style={{fontSize:19,color:t.gold,overflowWrap:"anywhere"}}>{d.pricedOrders?m(d.orderValue):"—"}</b>
      <div style={sub}>{d.orders} bidhaa / items · {d.pricedOrders} zenye gharama / priced. Si Gharama iliyolipwa / Not recorded expense.</div>
    </div>
    <div role="group" aria-label="Chuja stoo / Stock filters" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>{opts.map(([k,l])=><button key={k} aria-pressed={filter===k} onClick={()=>{setFilter(k);setLimit(5)}} style={{minHeight:42,minWidth:0,padding:5,borderRadius:9,border:"1px solid "+(filter===k?t.gold:t.border),background:filter===k?t.bg3:"transparent",color:filter===k?t.gold:t.text,fontWeight:750,fontSize:11}}>{l}</button>)}</div>
    {!filtered.length&&<p style={sub}>Hakuna bidhaa zinazolingana / No matching products.</p>}
    {filtered.slice(0,compact?Math.min(limit,5):limit).map(r=>{
      const c=["zero","urgent","conflict"].includes(r.status)?t.rd:r.status==="ok"?t.gr:t.gold;
      return <article key={r.id} style={{borderTop:"1px solid "+t.border,padding:"8px 0",marginTop:4,minWidth:0}}>
        <div style={{display:"flex",alignItems:"start",justifyContent:"space-between",gap:6}}><div style={{minWidth:0,overflowWrap:"anywhere"}}><b style={{fontSize:12.5}}>{r.name}</b><div style={{fontSize:10.5,color:c}}>{STOCK_STATUS_142[r.status]}</div></div><b style={{fontSize:13,overflowWrap:"anywhere",minWidth:0}}>{count(r.qty)} <span style={{fontSize:10,color:t.dim}}>vipande / units</span></b></div>
        {r.cover!==null&&<><div style={{display:"flex",justifyContent:"space-between",gap:5,fontSize:11,marginTop:5}}><span>Siku za stoo / Est. cover</span><b>{r.cover.toFixed(1)}</b></div><div style={{height:7,background:t.bg3,borderRadius:5,overflow:"hidden",margin:"4px 0"}}><div style={{height:"100%",background:c,width:Math.min(100,r.cover/7*100)+"%"}}/></div></>}
        {r.reorder>0&&<div style={{fontSize:11,color:t.gold}}>Pendekezo / Reorder: <b>{r.reorder} vipande / units</b> · {m(r.orderValue)}</div>}
        {r.invalid&&<p style={sub}>Hakiki rekodi kabla ya kuagiza / Verify sales records before ordering.</p>}
      </article>;
    })}
    {!compact&&filtered.length>limit&&<button onClick={()=>setLimit(v=>v+10)} style={{width:"100%",minHeight:42,borderRadius:8,border:"1px solid "+t.border,background:t.bg3,color:t.text}}>Zaidi / More ({filtered.length-limit})</button>}
    <p style={sub}>Kasi = mauzo ÷ siku 30 za kalenda; siku bila rekodi = 0. Angalau siku 7 za mauzo na 3 za bidhaa. / Sales pace = units ÷ 30 calendar days; missing dates = 0. At least 7 business sales days and 3 product sales days. Thibitisha vipimo na stoo halisi / Verify unit compatibility and physical stock. Si ushahidi wa upotevu / Not evidence of loss.</p>
  </section>;
}
function StockReconciliation142({data}){
  const {t,presenterMode}=useT();
  const [id,setId]=useState(""),[draft,setDraft]=useState({}),[day,setDay]=useState("");
  if(presenterMode)return null;
  const item=data?.rows.find(r=>r.id===id),result=item&&day>=BUSINESS_START_DATE&&day<=data.end?stockReconcile142(draft,item.cost):null;
  const sub={fontSize:11,color:t.dim,lineHeight:1.45};
  const field={width:"100%",minWidth:0,boxSizing:"border-box",minHeight:42,borderRadius:8,border:"1px solid "+t.border,padding:7,background:t.inputBg,color:t.inputColor,fontSize:12};
  const labels=[["opening","Idadi ya mwanzo / Opening count"],["received","Zilizopokelewa / Received"],["sold","Zilizouzwa halisi / Physically sold"],["waste","Zilizoharibika / Recorded waste"],["other","Zilizotoka nyingine / Other out"],["closing","Idadi ya mwisho halisi / Physical closing count"]];
  return <section style={{padding:12,margin:"10px 0",borderRadius:15,border:"1px solid "+t.border,background:t.cardBg,color:t.text,fontFamily:"system-ui,sans-serif",minWidth:0}} aria-label="Ukaguzi wa upotevu / Waste and count check">
    <b style={{fontSize:15,color:t.gold}}>Ukaguzi wa upotevu / Waste & count check</b>
    <p style={sub}>Karatasi ya ukaguzi wa siku moja; haihifadhiwi wala kubadili stoo au Faida. / One-day worksheet; not saved and does not change stock or profit. Jaza idadi halisi; marejesho, zawadi na uhamisho lazima zilinganishwe kwa vipimo sawa. / Confirm physical movements in matching units; returned units that re-enter stock count as received, gifts/transfers out as other out.</p>
    <label style={{fontSize:11,display:"block"}}>Bidhaa / Product<select value={id} onChange={e=>{setId(e.target.value);setDraft({})}} style={field}><option value="">Chagua / Choose</option>{(data?.rows||[]).map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
    {item&&<><label style={{fontSize:11,display:"block",marginTop:7}}>Tarehe / Date<input type="date" max={data.end} min={BUSINESS_START_DATE} value={day} onChange={e=>{setDay(e.target.value);setDraft({})}} style={field}/></label>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7,marginTop:8}}>{labels.map(([k,l])=><label key={k} style={{fontSize:11,minWidth:0,overflowWrap:"anywhere"}}>{l}<input inputMode="numeric" maxLength={8} value={draft[k]??""} placeholder="0" onChange={e=>setDraft(v=>({...v,[k]:e.target.value}))} style={field}/></label>)}</div>
    {!result?<p style={sub}>Chagua tarehe iliyokamilika, jaza kila idadi (0 ikiwa hakuna). / Select completed date and enter each count, including zero.</p>:result.invalid?<p style={{...sub,color:t.rd}}>Idadi inayotakiwa haiwezi kuwa hasi / Expected stock cannot be negative. Check inputs.</p>:<div style={{background:t.bg3,borderRadius:10,padding:9,marginTop:9}}>
      <div style={{fontSize:11}}>Idadi inayotarajiwa / Expected closing: <b>{result.expected}</b></div>
      <div style={{fontSize:11,marginTop:4}}>Tofauti ya idadi / Count difference: <b style={{fontSize:18,color:result.difference===0?t.gr:t.rd}}>{result.difference>0?"+":""}{result.difference}</b></div>
      <div style={{fontSize:11,marginTop:4}}>Upotevu uliowekwa / Entered waste: <b>{result.waste} · {result.wasteValue===null?"—":fmt(result.wasteValue)}</b></div>
      <div style={{fontSize:11,marginTop:4}}>Thamani ya tofauti / Estimated count difference value: <b>{result.differenceValue===null?"—":fmt(result.differenceValue)}</b></div>
      <p style={sub}>{result.difference===0?"Idadi zinalingana / Counts reconcile":"Kagua tofauti; si ushahidi wa wizi / Investigate discrepancy; not proof of theft."} Thamani hutumia gharama ya sasa, si gharama mpya / Value uses current unit cost, not a new expense.</p>
    </div>}
    <button type="button" onClick={()=>setDraft({})} style={{width:"100%",minHeight:42,marginTop:7,borderRadius:8,border:"1px solid "+t.border,background:t.bg3,color:t.text}}>Futa fomu / Clear worksheet</button></>}
  </section>;
}

function inventoryIntelligence({catalog,stockQty,stock,itemCosts,sales,ready}){
  const history=new Map();
  for(const r of sales){
    const id=r.item_id, qty=invNum(r.quantity), amount=invNum(r.total_price);
    if(!id||qty===null||amount===null)continue;
    const x=history.get(id)||{sold:0,revenue:0,records:0};
    x.sold+=qty;x.revenue+=amount;x.records++;history.set(id,x);
  }
  const hasHistory=ready&&history.size>0;
  const stockPlan=new Map(stockIntelligence142(catalog,stockQty,stock,itemCosts,sales,today(),ready).rows.map(r=>[r.id,r]));
  const productRows=new Map(productIntelligence140(sales,itemCosts,catalog,stock,stockQty).rows.map(r=>[r.id,r]));
  const rows=catalog.map(c=>{
    const qty=invNum(stockQty[c.id]), cost=invNum(itemCosts[c.id]), unavailable=!!stock[c.id];
    const plan=stockPlan.get(c.id);
    const cover=plan?.cover??null, order=plan?.reorder??null;
    // For variable-size meals and bottle/shot sales there is no reliable one-to-one quantity/cost conversion.
    const stockValue=qty!==null&&cost!==null&&!c.mixed?qty*cost:null;
    const p=productRows.get(c.id);
    const contribution=ready&&p?.eligible?p.contribution:null;
    const unitGap=c.price!==null&&cost!==null&&cost>0&&!c.mixed?c.price-cost:null;
    return {...c,qty,cost,unavailable,sold:hasHistory?(p?.qty??0):null,recordedRevenue:hasHistory?(p?.rev??0):null,stockValue,contribution,unitGap,cover,order,
      low:qty!==null&&qty<=INV_LOW,conflict:unavailable&&qty!==null&&qty>0,
      slow:!!plan?.slow};
  });
  return {
    rows,known:rows.filter(r=>r.qty!==null).length,
    valued:rows.filter(r=>r.stockValue!==null).length,
    value:rows.reduce((s,r)=>s+(r.stockValue??0),0),
    attention:rows.filter(r=>r.unavailable||r.low||r.conflict).length,
    missing:rows.filter(r=>r.cost===null).length,
    slow:rows.filter(r=>r.slow).length,
    negative:rows.filter(r=>r.unitGap!==null&&r.unitGap<0).length,
    hasHistory
  };
}
function InventoryIntelligencePanel(){
  const {t,presenterMode}=useT();
  const {prices={},stock={},stockQty={},itemCosts={},customItems=[],menuEdits={},setCost,setStockQty,synced}=useAdmin();
  const end=hrAdd(today(),-1), start=hrAdd(end,-(INV_WINDOW-1));
  const history=useFinanceRows(start,end,true);
  const [filter,setFilter]=useState("attention"),[query,setQuery]=useState(""),[limit,setLimit]=useState(6);
  const [edit,setEdit]=useState(null),[draft,setDraft]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const catalog=useMemo(()=>{
    const cm=Object.fromEntries(customItems.map(c=>[c.id,c.sectionName||""]));
    const built=menu.filter(m=>!menuEdits[m.id]?.hidden).map(m=>{
      const it=withEdit(m,menuEdits), kind=classifyItem(m.id,m.section,it.name.sw,cm);
      return {id:m.id,name:it.name.sw,en:it.name.en,emoji:it.emoji,kind,packaged:m.section==="vinywaji"&&kind!=="spirits"&&!m.sizes&&!m.choices,
        mixed:!!(m.sizes||m.choices||kind==="spirits"),price:invNum(prices[m.id]??m.price??m.sizes?.[0]?.price)};
    });
    const custom=customItems.filter(c=>!menuEdits[c.id]?.hidden).map(c=>{
      const kind=classifyItem(c.id,"",c.sw,cm),label=c.sectionName||"";
      // Custom packaged drinks only when the section or name identifies bottles/cans, not generic hot drinks or prepared juice.
      const packaged=(kind==="beer"||kind==="soft"&&/baridi|cold drink|soda|chupa|bottle|can\b/i.test(label+" "+c.sw))&&kind!=="spirits";
      return {id:c.id,name:c.sw,en:c.en,emoji:c.em||"🍽️",kind,packaged,mixed:kind==="spirits",
        price:invNum(prices[c.id]??String(c.pr??"").replace(/,/g,""))};
    });
    return [...built,...custom];
  },[customItems,menuEdits,prices]);
  const data=useMemo(()=>inventoryIntelligence({catalog,stockQty,stock,itemCosts,sales:history.sales,ready:history.ready}),[catalog,stockQty,stock,itemCosts,history.sales,history.ready]);
  const products=useMemo(()=>productIntelligence140(history.sales,itemCosts,productCatalog140(customItems,menuEdits),stock,stockQty),[history.sales,itemCosts,customItems,menuEdits,stock,stockQty]);
  const stockPlan=useMemo(()=>stockIntelligence142(catalog,stockQty,stock,itemCosts,history.sales,today(),history.ready),[catalog,stockQty,stock,itemCosts,history.sales,history.ready]);
  const readyStock=synced===true||data.known>0;
  const groups=[["Chakula / Food",r=>r.kind==="food"],["Vinywaji / Drinks",r=>r.kind!=="food"]].map(([label,match])=>{const all=data.rows.filter(r=>match(r)&&r.sold>0),known=all.filter(r=>r.contribution!==null);return {label,total:all.length,known:known.length,contribution:known.reduce((n,r)=>n+r.contribution,0),revenue:known.reduce((n,r)=>n+(r.recordedRevenue||0),0)};});
  const money=n=>n===null?"—":presenterMode?"TZS •••":fmt(n);
  const matches={
    attention:r=>r.unavailable||r.low||r.conflict,
    missing:r=>r.qty===null||r.cost===null,
    restock:r=>r.order>0&&!r.conflict,
    slow:r=>r.slow,
    margin:r=>r.unitGap!==null&&r.unitGap<0,
    all:()=>true
  };
  const options=[["attention","Tahadhari / Alerts"],["missing","Takwimu pungufu / Missing"],["restock","Nunua / Restock"],["slow","Hakuna mauzo / No sales"],["margin","Bei chini ya gharama / Below cost"],["all","Zote / All"]];
  const term=query.trim().toLowerCase();
  const visible=data.rows.filter(r=>matches[filter](r)&&(!term||(r.name+" "+(r.en||"")).toLowerCase().includes(term))).sort((a,b)=>
    filter==="restock"?(a.cover??Infinity)-(b.cover??Infinity):
    filter==="margin"?(a.unitGap??0)-(b.unitGap??0):Number(b.conflict)-Number(a.conflict)||Number(b.unavailable)-Number(a.unavailable)||(a.qty??Infinity)-(b.qty??Infinity)||a.name.localeCompare(b.name));
  const changeFilter=k=>{setFilter(k);setLimit(6);setEdit(null);setNotice("");};
  const startEdit=(r,kind)=>{if(presenterMode)return;setEdit({id:r.id,kind});setDraft(String((kind==="qty"?r.qty:r.cost)??""));setNotice("");};
  async function saveEdit(){
    if(!edit||presenterMode||busy||!/^\d+$/.test(draft.trim()))return;
    const n=Number(draft);
    if(!Number.isSafeInteger(n)||n<0)return;
    setBusy(true);setNotice("");
    try{
      if(await (edit.kind==="qty"?setStockQty(edit.id,n):setCost(edit.id,n))===false)throw new Error("Save not confirmed");
      setEdit(null);setNotice("Ombi la kuhifadhi limetumwa; hakiki baada ya kupakia upya. / Save requested; verify after reloading.");
    }catch{setNotice("Imeshindwa kuhifadhi / Save failed");}
    finally{setBusy(false);}
  }
  const pill=on=>({minWidth:0,minHeight:42,borderRadius:10,border:"1px solid "+(on?t.gold:t.border),background:on?t.gold+"18":t.bg4,color:on?t.gold:t.text,fontSize:11,fontWeight:700,padding:"6px 9px",cursor:"pointer",overflowWrap:"anywhere"});
  const stat=(label,value,sub,color)=> <div style={{minWidth:0,padding:10,border:"1px solid #ffffff25",borderRadius:12,background:"#ffffff0b"}}>
    <div style={{fontSize:10.5,color:"#D3DDEA",lineHeight:1.35}}>{label}</div><div style={{fontWeight:850,fontSize:"clamp(17px,4.9vw,24px)",color,overflowWrap:"anywhere",fontVariantNumeric:"tabular-nums",margin:"4px 0"}}>{value}</div><div style={{fontSize:10,color:"#D3DDEA",lineHeight:1.35}}>{sub}</div>
  </div>;
  return <section aria-label="Stoo na gharama / Inventory and costs" style={{fontFamily:"system-ui,sans-serif",minWidth:0}}>
    <div style={{background:"linear-gradient(135deg,#0B1F45,#182E48)",border:"1px solid #D4AF3755",borderRadius:18,padding:14,color:"#fff",marginBottom:10}}>
      <div style={{fontSize:11,fontWeight:750,color:"#F4D48A"}}>MENYU · JIKO LA BIBI JJJ</div>
      <h2 style={{fontSize:21,lineHeight:1.2,fontWeight:850,margin:"4px 0 6px"}}>Stoo na gharama / Inventory & costs</h2>
      <div style={{fontSize:11,color:"#D3DDEA",lineHeight:1.4,marginBottom:10}}>Stoo iliyorekodiwa, si hesabu ya moja kwa moja. / Recorded counts, not live physical inventory.</div>
      {!synced&&<p role="status" style={{fontSize:11,color:"#F5D488",margin:"0 0 8px"}}>Muunganisho haujathibitishwa / Connection not confirmed</p>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
        {stat("Thamani inayokadiriwa / Known stock value",readyStock&&data.valued?money(data.value):"—",data.valued+" / "+data.rows.length+" bidhaa zenye thamani / valued items","#F5D488")}
        {stat("Tahadhari / Alerts",readyStock?data.attention:"—","Stoo "+INV_LOW+" au chini / "+INV_LOW+" or fewer","#FDA4AF")}
        {stat("Stoo iliyorekodiwa / Counted items",readyStock?data.known+" / "+data.rows.length:"—","Idadi haijulikani kwa nyingine / Others unknown","#7DD3FC")}
        {stat("Gharama haijawekwa / Cost missing",readyStock?data.missing:"—","Bei ya ununuzi au gharama / Unit cost","#F5D488")}
      </div>
      <div style={{display:"flex",alignItems:"center",gap:8,marginTop:10}}>
        <div role="progressbar" aria-label="Bidhaa zenye gharama / Cost coverage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.rows.length?Math.round((data.rows.length-data.missing)/data.rows.length*100):0} style={{height:7,flex:1,background:"#FFFFFF22",borderRadius:99,overflow:"hidden"}}><div style={{width:(data.rows.length?(data.rows.length-data.missing)/data.rows.length*100:0)+"%",height:"100%",background:"#6EE7B7",borderRadius:99}}/></div>
        <span style={{fontSize:10,color:"#D3DDEA"}}>Gharama / Cost coverage</span>
      </div>
    </div>
    <StockIntelligencePanel142 data={stockPlan} status={history.error?"error":history.ready&&synced?"ok":"loading"} onRetry={history.reload}/>
    {history.ready&&synced&&<StockReconciliation142 data={stockPlan}/>}
    <ProductIntelligence140 data={products} ready={history.ready&&synced} loading={history.loading} error={history.error} start={start} end={end}/>
    <Card style={{padding:12}}>
      <div style={{display:"flex",alignItems:"start",justifyContent:"space-between",gap:10,marginBottom:9}}>
        <div style={{minWidth:0}}><h3 style={{fontSize:15,fontWeight:850,color:t.text,margin:0}}>Hatua zinazofuata / Next actions</h3><div style={{fontSize:11,color:t.dim,lineHeight:1.4,marginTop:3}}>Kagua stoo halisi kabla ya kuagiza. / Verify physical counts before buying.</div></div>
        <button type="button" onClick={history.reload} disabled={history.loading} style={{...pill(false),flexShrink:0}}>↻ Onyesha / Refresh</button>
      </div>
      <div style={{fontSize:11,color:history.error?t.rd:t.dim,marginBottom:9}}>{history.loading?"Inapakia historia / Loading history":history.error?"Historia haikupatikana / History unavailable":start+" – "+end+" · Siku 30 kamili / 30 complete days"}</div>
      {history.ready&&!data.hasHistory&&<p style={{fontSize:11,color:t.dim}}>Hakuna rekodi za mauzo; hakuna makadirio ya ununuzi. / No sales records; no reorder estimate.</p>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
        {options.map(([k,l])=><button type="button" aria-pressed={filter===k} key={k} style={pill(filter===k)} onClick={()=>changeFilter(k)}>{l} <b>({data.rows.filter(matches[k]).length})</b></button>)}
      </div>
      <input aria-label="Tafuta bidhaa / Search products" placeholder="Tafuta bidhaa / Search products" value={query} onChange={e=>{setQuery(e.target.value);setLimit(6);setEdit(null);}} style={{margin:"10px 0 5px",width:"100%",minWidth:0,minHeight:44,boxSizing:"border-box",border:"1px solid "+t.border,borderRadius:10,background:t.inputBg,color:t.inputColor,padding:"9px 11px",fontSize:13}}/>
      {filter==="restock"&&<p style={{fontSize:11,color:t.dim,lineHeight:1.5,margin:"5px 0"}}>Makadirio: siku 7 za mahitaji kwa kasi ya mauzo ya siku 30; vinywaji vilivyofungwa tu. / Estimated 7-day need at 30-day sales pace; packaged drinks only. Use only if stock and sale units match.</p>}
      {filter==="slow"&&<p style={{fontSize:11,color:t.dim,lineHeight:1.5}}>Stoo chanya bila mauzo yaliyorekodiwa katika siku 30; si ushahidi wa upotevu. / Positive stock with no recorded sales in 30 days; not proof of waste.</p>}
      {!!notice&&<p role="status" style={{fontSize:11,color:t.dim,lineHeight:1.4}}>{notice}</p>}
      {visible.length===0&&<p style={{fontSize:12,color:t.dim,padding:"10px 0"}}>{(filter==="restock"||filter==="slow")&&!history.ready?"Takwimu za mauzo hazijapatikana / Sales history unavailable":"Hakuna bidhaa zinazolingana / No matching products"}</p>}
      {visible.slice(0,limit).map(r=>{
        const col=r.conflict||r.unavailable||r.qty===0?t.rd:r.low?t.gold:t.gr;
        const canEdit=!presenterMode&&typeof setCost==="function"&&typeof setStockQty==="function";
        return <article key={r.id} style={{borderTop:"1px solid "+t.border,padding:"10px 0",minWidth:0}}>
          <div style={{display:"flex",gap:8,alignItems:"start"}}>
            <span style={{fontSize:21,flexShrink:0}} aria-hidden="true">{r.emoji}</span>
            <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:820,color:t.text,overflowWrap:"anywhere"}}>{r.name}</div>{r.en&&r.en!==r.name&&<div style={{fontSize:10.5,color:t.dim,overflowWrap:"anywhere"}}>{r.en}</div>}</div>
            <div style={{flexShrink:0,textAlign:"right",fontSize:12,fontWeight:800,color:r.qty===null?t.dim:col}}>{r.qty===null?"—":r.qty}<div style={{fontSize:10,color:t.dim,fontWeight:500}}>Idadi / Count</div></div>
          </div>
          <div style={{display:"flex",flexWrap:"wrap",gap:"5px 10px",fontSize:11,color:t.dim,marginTop:7}}>
            <span>Gharama / Cost: <b style={{color:t.text}}>{money(r.cost)}</b></span>
            <span>Thamani / Value: <b style={{color:t.text}}>{money(r.stockValue)}</b></span>
            {history.ready&&r.sold!==null&&<span>Mauzo (idadi) / Sold: <b style={{color:t.text}}>{r.sold}</b></span>}
          </div>
          {r.conflict&&<div style={{fontSize:11,fontWeight:750,color:t.rd,marginTop:5}}>Hali na idadi hazilingani / Status and count conflict</div>}
          {!r.conflict&&r.unavailable&&<div style={{fontSize:11,color:t.rd,fontWeight:750,marginTop:5}}>Imewekwa kuwa haipatikani / Marked unavailable</div>}
          {r.low&&!r.conflict&&<div style={{fontSize:11,color:r.qty===0?t.rd:t.gold,fontWeight:750,marginTop:5}}>{r.qty===0?"Idadi ni sifuri / Recorded count is zero":"Idadi ndogo / Low recorded count"}</div>}
          {r.cost===null&&<div style={{fontSize:11,color:t.gold,marginTop:5}}>Gharama haijawekwa / Cost not configured</div>}
          {r.unitGap!==null&&<div style={{fontSize:11,color:r.unitGap<0?t.rd:t.dim,marginTop:5}}>Bei − gharama ya bidhaa / Price less unit cost: <b>{money(r.unitGap)}</b>{r.price>0&&!presenterMode?" · "+(r.unitGap/r.price*100).toFixed(1)+"%":""}</div>}
          {r.mixed&&<div style={{fontSize:10.5,color:t.dim,marginTop:5}}>Vipimo tofauti; thamani na nafasi ya faida hazikadiriwi. / Mixed units; value and contribution not estimated.</div>}
          {r.contribution!==null&&<div style={{fontSize:11,color:r.contribution<0?t.rd:t.dim,marginTop:5}}>Mauzo − gharama za bidhaa / Sales less item costs (30d): <b>{money(r.contribution)}</b><span style={{display:"block",fontSize:10}}>Kabla ya gharama za siku / Before daily expenses</span></div>}
          {r.cover!==null&&!r.conflict&&<div style={{background:t.bg4,borderRadius:8,padding:"7px 8px",marginTop:7,fontSize:11,color:t.text}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:6}}><span>Siku za stoo / Est. days of stock</span><b>{r.cover.toFixed(1)}</b></div>
            <div style={{height:6,background:t.border,borderRadius:99,overflow:"hidden",margin:"7px 0"}}><div style={{width:Math.min(100,r.cover/INV_COVER_DAYS*100)+"%",height:"100%",background:r.cover<INV_COVER_DAYS?t.gold:t.gr,borderRadius:99}}/></div>
            {r.order>0&&<b style={{color:t.gold}}>Pendekezo / Est. reorder: {r.order} vipande / units</b>}
          </div>}
          {r.slow&&<p style={{fontSize:11,color:t.gold,margin:"6px 0 0"}}>Hakuna mauzo yaliyorekodiwa / No recorded sales in 30 days</p>}
          {canEdit&&<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5,marginTop:7}}>
            <button type="button" style={pill(false)} onClick={()=>startEdit(r,"qty")}>Hariri idadi / Edit count</button>
            <button type="button" style={pill(false)} onClick={()=>startEdit(r,"cost")}>Hariri gharama / Edit cost</button>
          </div>}
          {canEdit&&edit?.id===r.id&&<div style={{background:t.bg4,padding:8,borderRadius:10,marginTop:6}}>
            <label style={{fontSize:11,fontWeight:700,color:t.text,display:"block"}}>{edit.kind==="qty"?"Idadi iliyohesabiwa / Counted quantity":"Gharama kwa kipande (TZS) / Unit cost"}</label>
            <input aria-label={edit.kind==="qty"?"Idadi / Quantity":"Gharama kwa kipande / Unit cost"} inputMode="numeric" value={draft} onChange={e=>setDraft(e.target.value)} style={{width:"100%",minHeight:44,boxSizing:"border-box",margin:"5px 0",border:"1px solid "+t.border,borderRadius:8,padding:8,background:t.inputBg,color:t.inputColor}}/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5}}><button type="button" style={pill(true)} disabled={busy||!/^\d+$/.test(draft.trim())||!Number.isSafeInteger(Number(draft))} onClick={saveEdit}>Hifadhi / Save</button><button type="button" style={pill(false)} disabled={busy} onClick={()=>setEdit(null)}>Ghairi / Cancel</button></div>
          </div>}
        </article>;
      })}
      {visible.length>limit&&<button type="button" onClick={()=>setLimit(v=>v+12)} style={{...pill(false),width:"100%"}}>Onyesha zaidi / Show more ({visible.length-limit})</button>}
    </Card>
    {history.ready&&data.hasHistory&&<Card style={{padding:12}}>
      <h3 style={{fontSize:15,fontWeight:850,color:t.text,margin:"0 0 5px"}}>Chakula na vinywaji / Food & drink economics</h3>
      <p style={{fontSize:11,color:t.dim,margin:"0 0 9px",lineHeight:1.4}}>Mauzo − gharama za bidhaa; kabla ya gharama za siku. / Sales less item costs, before daily expenses. Eligible sold items only; not Faida ya makadirio / Est. profit.</p>
      {groups.map(g=><div key={g.label} style={{borderTop:"1px solid "+t.border,padding:"9px 0"}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:12,fontWeight:800,color:t.text}}><span>{g.label}</span><span style={{color:g.contribution<0?t.rd:t.gr,overflowWrap:"anywhere",textAlign:"right"}}>{g.known?money(g.contribution):"—"}</span></div>
        <div style={{fontSize:10.5,color:t.dim,marginTop:4}}>{g.known} / {g.total} bidhaa zilizouzwa / sold items eligible{g.revenue>0&&!presenterMode?" · "+(g.contribution/g.revenue*100).toFixed(1)+"%":""}</div>
      </div>)}
    </Card>}
    <p style={{fontSize:10.5,color:t.dim,lineHeight:1.45,margin:"5px 3px 12px"}}>Thamani = idadi iliyowekwa × gharama ya sasa, kwa bidhaa zenye vipimo vinavyolingana. / Value = recorded count × current configured unit cost for compatible items only. No automatic stock deduction, receipt or waste ledger.</p>
  </section>;
}
const COST_LABEL_135={gas:"Gesi / Gas",utilities:"Umeme na maji / Utilities",staff:"Wafanyakazi / Staff",ingredients:"Malighafi / Ingredients",bulk_ingredients:"Malighafi kwa jumla / Bulk ingredients",rent:"Pango / Rent",equipment:"Vifaa / Equipment",marketing:"Masoko / Marketing",other:"Nyingine / Other",bulk_other:"Nyingine kwa jumla / Other bulk",bulk_cold_drinks:"Vinywaji baridi / Cold drinks",bulk_beer:"Bia / Beer",bulk_spirits:"Pombe kali / Spirits",matengenezo:"Matengenezo / Maintenance",walinzi:"Walinzi na usafi / Security and cleaning",vifaa:"Vifaa / Materials",contractor:"Mkandarasi / Contractor"};
function costBreakdown135(costs,itemCostTotal){
  const groups=new Map(); let daily=0,bulk=0;
  for(const c of costs){
    if(isInventoryPurchase(c))continue;
    const value=Number(c.amount||0);if(!Number.isFinite(value))continue;
    const label=COST_LABEL_135[c.category]||"Nyingine / Other";
    groups.set(label,(groups.get(label)||0)+value);
    if(c.spending_type==="bulk")bulk+=value;else daily+=value;
  }
  if(itemCostTotal!==0)groups.set("Gharama za bidhaa zilizouzwa / Configured item costs",itemCostTotal);
  return {daily,bulk,rows:[...groups.entries()].sort((a,b)=>b[1]-a[1]),total:daily+bulk+itemCostTotal};
}
function CostIntelligencePanel({costs,itemCostTotal,missing,staff}){
  const {t,presenterMode}=useT();
  const d=useMemo(()=>costBreakdown135(costs,itemCostTotal),[costs,itemCostTotal]);
  const groups=costGroups138(costs,itemCostTotal,staff);
  const [expanded,setExpanded]=useState(false);
  const money=n=>presenterMode?"TZS •••":fmt(n);
  const max=Math.max(1,...d.rows.map(([,v])=>Math.abs(v)));
  const visible=expanded?d.rows:d.rows.slice(0,5);
  return <Card style={{padding:13}}>
    <section aria-label="Uchambuzi wa gharama / Cost intelligence" style={{fontFamily:"system-ui,sans-serif",minWidth:0}}>
      <h3 style={{fontSize:16,fontWeight:850,color:t.text,margin:"0 0 5px"}}>Gharama zinaenda wapi? / Where do costs go?</h3>
      <p style={{fontSize:11,color:t.dim,margin:"0 0 9px",lineHeight:1.4}}>Kipindi cha ripoti · {staff?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded"} · Same cost basis as Ripoti.</p>
      <CostSplit138 groups={groups} staff={staff}/>
      {d.rows.length===0?<p style={{fontSize:12,color:t.dim}}>Hakuna gharama zilizorekodiwa / No recorded costs</p>:<div style={{marginTop:11}}>
        {visible.map(([l,v],i)=><div key={l} style={{marginBottom:9}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,fontSize:11,color:t.text}}><span style={{minWidth:0,overflowWrap:"anywhere"}}>{l}</span><b style={{textAlign:"right",overflowWrap:"anywhere",minWidth:0,maxWidth:"48%"}}>{money(v)} {!presenterMode&&d.total>0&&v>=0?" · "+Math.round(v/d.total*100)+"%":""}</b></div>
          <div style={{height:7,background:t.bg4,borderRadius:99,overflow:"hidden",marginTop:4}}><div style={{width:Math.abs(v)/max*100+"%",height:"100%",background:v<0?t.rd:[t.gold,t.bl,t.pu,t.gr,t.rd][i%5],borderRadius:99}}/></div>
        </div>)}
        {d.rows.length>5&&<button type="button" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} style={{width:"100%",minHeight:42,border:"1px solid "+t.border,borderRadius:9,background:t.bg4,color:t.text,fontSize:12,fontWeight:700}}>{expanded?"Fupisha / Show fewer":"Onyesha zote / Show all ("+d.rows.length+")"}</button>}
      </div>}
      {missing>0&&<p style={{fontSize:11,color:t.gold,lineHeight:1.45,marginBottom:0}}>{missing} rekodi za mauzo hazina gharama iliyowekwa. / Sales records missing configured unit cost.</p>}
      <p style={{fontSize:10.5,color:t.dim,lineHeight:1.45,margin:"8px 0 0"}}>Kagua gharama kubwa na rekodi pungufu; si ushahidi wa wizi au upotevu. / Review the largest costs and missing records; not proof of theft or waste. New sales retain configured costs at entry; older sales use current settings. Missing costs may overstate profit.</p>
    </section>
  </Card>;
}

function MenuTab() {
  const {t,dark} = useT();
  const {prices,stock,itemCosts,overridePrice,toggleStock,setCost,customItems,addCustomItem,updateCustomItem,deleteCustomItem,stockQty,setStockQty,menuEdits={},editMenuItem,resetMenuItem,menuSections={},menuOrder={},setSectionOrder,setSectionPhoto,setItemOrder} = useAdmin();
  const [ed,setEd]=useState(null);const [val,setVal]=useState("");const [ced,setCed]=useState(null);const [cv,setCv]=useState("");const [qed,setQed]=useState(null);const [qv,setQv]=useState("");
  const [showAdd,setShowAdd]=useState(false);
  const BLANK={sw:"",en:"",pr:"",ph:"",em:"🍽️",sectionName:"Bidhaa Mpya / Specials",tot:""};
  const [newItem,setNewItem]=useState(BLANK);
  const [editId,setEditId]=useState(null);
  const [newSecMode,setNewSecMode]=useState(false);
  // Section choices: ready-made beverage sections + any section already used by saved items
  const PRESET_SECS=[...sections.map(secLabel),SEC_BIA,SEC_POMBE,SEC_SPECIALS];
  const secChoices=[...new Set([...PRESET_SECS,...customItems.map(c=>c.sectionName||"Bidhaa Mpya / Specials")])];
  const setNI=k=>e=>setNewItem(p=>({...p,[k]:e.target.value}));
  function resetForm(){setNewItem(BLANK);setEditId(null);setNewSecMode(false);setShowAdd(false);}
  function startEdit(it){
    setNewItem({sw:it.sw||"",en:it.en||"",pr:String(it.pr||""),ph:it.ph||"",em:it.em||"🍽️",sectionName:it.sectionName||"Bidhaa Mpya / Specials",tot:it.tot||""});
    setEditId(it.id);setNewSecMode(false);setShowAdd(true);
    setTimeout(()=>formRef.current?.scrollIntoView({behavior:"smooth",block:"center"}),80);
  }
  function saveNew(){
    if(!newItem.sw.trim()||!String(newItem.pr).trim())return;
    const clean={...newItem,sectionName:(newItem.sectionName||"").trim()||"Bidhaa Mpya / Specials"};
    if(editId)updateCustomItem(editId,clean); else addCustomItem(clean);
    resetForm();
  }
  const formRef=useRef(null);
  const builtInLabels=sections.map(secLabel);
  // Own sections for custom items (Bia, Pombe Kali, and any other section name you typed) — shown as numbered blocks like the built-in ones
  const blockSecs=[...new Set([SEC_BIA,SEC_POMBE,...customItems.map(c=>c.sectionName||SEC_SPECIALS).filter(n=>!builtInLabels.includes(n))])];
  // All sections (built-in + custom) in the owner's chosen order
  const orderedSecs=[...sections.map(b=>({key:b.id,builtin:b})),...blockSecs.map(n=>({key:n}))].map((o,i)=>({...o,_i:i}))
    .sort((a,b)=>secOrderOf(menuSections,a.key,a._i)-secOrderOf(menuSections,b.key,b._i)||a._i-b._i);
  function moveSec(key,dir){const keys=orderedSecs.map(o=>o.key);const i=keys.indexOf(key),j=i+dir;if(i<0||j<0||j>=keys.length)return;[keys[i],keys[j]]=[keys[j],keys[i]];setSectionOrder(keys);}
  const [psec,setPsec]=useState(null);
  // Items of a section in the owner's chosen order (built-in items + custom items placed in that section)
  function secRows(key,sec){
    const rows=[
      ...(sec?menu.filter(m=>m.section===sec.id).map(m0=>({kind:"b",id:m0.id,item:withEdit(m0,menuEdits)})):[]),
      ...customItems.filter(c=>(c.sectionName||SEC_SPECIALS)===(sec?secLabel(sec):key)).map(c=>({kind:"c",id:c.id,it:c}))
    ];
    return rows.map((r,i)=>({...r,_i:i})).sort((a,b)=>posOf(menuOrder,a.id,a._i)-posOf(menuOrder,b.id,b._i)||a._i-b._i);
  }
  function moveItem(ids,id,dir){
    const arr=[...ids];let i=arr.indexOf(id);if(i<0)return;
    let j=i+dir;while(j>=0&&j<arr.length&&menuEdits[arr[j]]?.hidden)j+=dir; // skip removed items
    if(j<0||j>=arr.length)return;
    [arr[i],arr[j]]=[arr[j],arr[i]];setItemOrder(arr);
  }
  const arrowBtn=(on,label,dis)=><button onClick={on} disabled={dis} style={{background:dis?"transparent":(dark?"#ffffff55":"#00000045"),border:"1px solid "+(dark?"#00000044":"#ffffff88"),color:t.onGold,opacity:dis?0.35:1,borderRadius:6,padding:"3px 9px",fontSize:11,fontWeight:700,cursor:dis?"default":"pointer"}}>{label}</button>;
  const miniArrow=(on,label)=><button onClick={on} style={{background:t.bg4,border:"1px solid "+t.border,color:t.dim2,borderRadius:6,padding:"3px 8px",fontSize:11,fontWeight:700,cursor:"pointer",lineHeight:1}}>{label}</button>;
  function secBar(key,si){
    const ph=menuSections[key]?.photo;
    return <div>
      <div style={{background:t.gold,padding:"0 14px 9px",display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
        {arrowBtn(()=>moveSec(key,-1),"▲ Juu",si===0)}
        {arrowBtn(()=>moveSec(key,1),"▼ Chini",si===orderedSecs.length-1)}
        {arrowBtn(()=>setPsec(psec===key?null:key),ph?"📷 Picha ✓":"📷 Picha",false)}
        {ph&&<img src={ph} alt="" style={{width:26,height:26,objectFit:"cover",borderRadius:6,border:"1px solid #fff9"}}/>}
      </div>
      {psec===key&&<div style={{background:t.bg4,padding:"10px 14px",border:"1px solid "+t.border,borderTop:"none"}}>
        <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,margin:"0 0 6px"}}>Picha ya sehemu hii (inaonekana kwenye menyu ya wateja) / Section photo shown on the customer menu</p>
        <PhotoPicker t={t} value={ph||""} onChange={u=>setSectionPhoto(key,u)}/>
      </div>}
    </div>;
  }
  function customRow(it,i,ids){
    return <div key={it.id} style={{display:"flex",alignItems:"center",gap:8,padding:"10px 14px",background:i%2===0?t.bg4:"transparent",borderTop:i>0?"1px solid "+t.border:"none",flexWrap:"wrap"}}>
      <ItemThumb it={it}/>
      <div style={{flex:1,minWidth:0}}><div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text}}>{it.sw}</div><div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>✨ Mpya · TZS {it.pr}{totPrice(it,it.sectionName)>0?" · 🥃 Toti "+totPrice(it,it.sectionName):""}</div></div>
      {miniArrow(()=>moveItem(ids,it.id,-1),"▲")}{miniArrow(()=>moveItem(ids,it.id,1),"▼")}
      <button onClick={()=>startEdit(it)} style={{background:t.gold+"18",border:"1px solid "+t.gold+"44",color:t.gold,borderRadius:6,padding:"4px 9px",fontSize:11,fontWeight:700,cursor:"pointer"}}>✏️ Hariri</button>
      <button onClick={()=>{if(confirm("Delete this item?"))deleteCustomItem(it.id);}} style={{background:t.rd+"18",border:"1px solid "+t.rd+"44",color:t.rd,borderRadius:6,padding:"4px 9px",fontSize:11,fontWeight:700,cursor:"pointer"}}>Futa</button>
    </div>;
  }
  function renderBlock(name,si){
    const rows=secRows(name,null);const ids=rows.map(r=>r.id);
    return <div key={name} style={{marginBottom:14}}>
      <div style={{background:t.gold,borderRadius:"12px 12px 0 0",padding:"10px 14px",display:"flex",alignItems:"center",gap:10}}>
        <div style={{background:"#fff",color:t.goldInk,width:24,height:24,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"11px",fontWeight:900,fontFamily:"sans-serif"}}>{si+1}</div>
        <span style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:700,color:t.onGold,flex:1}}>{name}</span>
        <button onClick={()=>addHere(name)} style={{background:"#fff",color:t.goldInk,border:"none",borderRadius:8,padding:"4px 10px",fontSize:11,fontWeight:700,cursor:"pointer",flexShrink:0}}>+ Ongeza</button>
      </div>
      {secBar(name,si)}
      <div style={{border:"1px solid "+t.border,borderTop:"none",borderRadius:"0 0 12px 12px",overflow:"hidden",background:t.bg2}}>
        {rows.length===0&&<p style={{textAlign:"center",color:t.dim2,fontFamily:"sans-serif",fontSize:12,padding:"14px 0",margin:0}}>Hakuna bidhaa bado — bonyeza "+ Ongeza". / Nothing here yet.</p>}
        {rows.map((r,i)=>customRow(r.it,i,ids))}
      </div>
    </div>;
  }
  const [eid,setEid]=useState(null);const [ef,setEf]=useState({sw:"",en:"",em:"",ph:""});
  function addHere(label){setNewItem({...BLANK,sectionName:label});setEditId(null);setNewSecMode(false);setShowAdd(true);setTimeout(()=>formRef.current?.scrollIntoView({behavior:"smooth",block:"center"}),80);}
  function startEditBuiltin(item){const e=menuEdits[item.id]||{};setEf({sw:e.sw||item.name.sw,en:e.en||item.name.en||"",em:e.em||item.emoji||"",ph:e.ph||""});setEid(item.id);}
  function saveBuiltin(item){
    const o=menu.find(m=>m.id===item.id)||item; // compare with the ORIGINAL so unchanged fields stay un-overridden
    const patch={sw:ef.sw.trim()===o.name.sw?"":ef.sw.trim(),en:ef.en.trim()===(o.name.en||"")?"":ef.en.trim(),em:ef.em.trim()===(o.emoji||"")?"":ef.em.trim(),ph:ef.ph.trim()};
    editMenuItem(item.id,patch);setEid(null);
  }
  return (
    <div style={{padding:"10px clamp(10px,3vw,20px) 24px",maxWidth:1000,margin:"0 auto"}}>
      <FocusDeck title="Menyu / Menu">
        <FocusPanel key="availability" sw="Upatikanaji" en="Availability" icon="ti-toggle-right">
      <ItemAvailability t={t} stock={stock}
        rows={[...menu.map(m=>{const it=withEdit(m,menuEdits);return {id:m.id,sw:it.name.sw,en:it.name.en||"",em:it.emoji,hidden:!!menuEdits[m.id]?.hidden,canHide:true};}),
          ...customItems.map(c=>({id:c.id,sw:c.sw,en:c.en||"",em:c.em||"🍽️",hidden:false,canHide:false}))]}
        setSold={async(id,v)=>{ if(!!stock[id]===v) return;
          // Save to the database FIRST and check it worked; only then change what this screen shows.
          const {supabase}=await Promise.resolve(SUPA); await ownerWrite149d(supabase);
          if(supabase){ const {data,error}=await supabase.from("stock_status").upsert({item_id:id,out_of_stock:v,updated_at:new Date().toISOString()},{onConflict:"item_id"}).select("item_id"); if(error||!data||!data.length) throw (error||new Error("not saved")); }
          await toggleStock(id); }}
        setHidden={async(id,v)=>{ const {supabase}=await Promise.resolve(SUPA); await ownerWrite149d(supabase); const cur=menuEdits[id]||{};
          if(supabase){ const {data,error}=await supabase.from("menu_item_edits").upsert({item_id:id,hidden:v,sw:cur.sw||null,en:cur.en||null,em:cur.em||null,ph:cur.ph||null,updated_at:new Date().toISOString()},{onConflict:"item_id"}).select("item_id"); if(error||!data||!data.length) throw (error||new Error("not saved")); }
          await editMenuItem(id,{hidden:v}); }}/>
        </FocusPanel>
        <FocusPanel key="catalog" sw="Bidhaa" en="Products & pricing" icon="ti-tools-kitchen-2">
      {(()=>{ const miss=missingPhotoList(menuEdits,customItems); return (
        <Fold id="mnphotos" title={miss.length?"📷 PICHA ZINAZOKOSEKANA / MISSING PHOTOS":"📷 PICHA ZA MENYU / MENU PHOTOS"} badge={miss.length} def={false} style={{marginBottom:12}}>
          {miss.length===0?<div style={{fontFamily:"sans-serif",fontSize:12.5,color:t.text,lineHeight:1.45}}>✅ Kila bidhaa ina picha. / Every item has a photo.</div>:<>
            <p style={{fontFamily:"sans-serif",fontSize:11.5,color:t.dim2,lineHeight:1.45,margin:"0 0 8px"}}>Wateja wanachagua kwa kuona picha. Gusa kitufe, chagua picha kutoka simu, kisha bonyeza Hifadhi. / Customers choose by looking. Tap, pick a photo from your phone, then Save.</p>
            {miss.map(m=><div key={m.k} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",borderTop:"1px solid "+t.border}}>
              <span aria-hidden="true" style={{fontSize:20,flexShrink:0}}>{m.em}</span>
              <span style={{flex:1,minWidth:0,fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>{m.name}</span>
              <button type="button" onClick={()=>{
                if(m.kind==="b"){ const it=menu.find(x=>x.id===m.id); if(it){ startEditBuiltin(it); setTimeout(()=>{ const el=document.getElementById("mn-"+m.id); if(el&&el.scrollIntoView) el.scrollIntoView({behavior:"smooth",block:"center"}); },150); } }
                else { const it=customItems.find(x=>x.id===m.id); if(it) startEdit(it); }
              }} style={{flexShrink:0,minHeight:44,padding:"0 12px",borderRadius:10,border:"1px solid "+t.gold+"88",background:t.gold+"18",color:t.text,fontFamily:"sans-serif",fontSize:12,fontWeight:700,cursor:"pointer"}}>📷 Weka picha / Add</button>
            </div>)}
          </>}
        </Fold>); })()}
      {orderedSecs.map((o,si)=>{ if(!o.builtin) return renderBlock(o.key,si); const sec=o.builtin; return <div key={sec.id} style={{marginBottom:14}}>
        <div style={{background:t.gold,borderRadius:"12px 12px 0 0",padding:"10px 14px",display:"flex",alignItems:"center",gap:10}}>
          <div style={{background:"#fff",color:t.goldInk,width:24,height:24,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"11px",fontWeight:900,fontFamily:"sans-serif"}}>{si+1}</div>
          <span style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:700,color:t.onGold,flex:1}}>{sec.name.sw}</span>
          <button onClick={()=>addHere(secLabel(sec))} style={{background:"#fff",color:t.goldInk,border:"none",borderRadius:8,padding:"4px 10px",fontSize:11,fontWeight:700,cursor:"pointer",flexShrink:0}}>+ Ongeza</button>
        </div>
        {secBar(sec.id,si)}
        <div style={{border:"1px solid "+t.border,borderTop:"none",borderRadius:"0 0 12px 12px",overflow:"hidden",background:t.bg2}}>
          {(()=>{const rows=secRows(sec.id,sec);const ids=rows.map(r=>r.id);return rows.map((r,i)=>{
            if(r.kind==="c") return customRow(r.it,i,ids);
            const item=r.item;
            const cur=prices[item.id]??item.price??(item.sizes?item.sizes[0].price:0); const cost=itemCosts[item.id]; const oos=!!stock[item.id];
            if(menuEdits[item.id]?.hidden) return <div key={item.id} style={{padding:"9px 14px",display:"flex",alignItems:"center",gap:8,borderTop:i>0?"1px solid "+t.border:"none",opacity:0.6}}>
              <span style={{fontSize:16,filter:"grayscale(1)"}}>{item.emoji}</span>
              <div style={{flex:1,minWidth:0,fontFamily:"sans-serif",fontSize:12,color:t.dim2,textDecoration:"line-through",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.name.sw}</div>
              <span style={{fontFamily:"sans-serif",fontSize:10,color:t.rd,fontWeight:700}}>IMEONDOLEWA</span>
              <button onClick={()=>editMenuItem(item.id,{hidden:false})} style={{background:t.gr+"18",border:"1px solid "+t.gr+"44",color:t.gr,borderRadius:6,padding:"3px 9px",fontSize:11,fontWeight:700,cursor:"pointer"}}>↩ Rudisha</button>
            </div>;
            return <div key={item.id} id={"mn-"+item.id} style={{padding:"10px 14px",background:i%2===0?t.bg4:"transparent",borderTop:i>0?"1px solid "+t.border:"none",opacity:oos?0.5:1}}>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:18}}>{item.emoji}</span>
                <div style={{flex:1,minWidth:0}}><div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.name.sw}</div>{oos&&<span style={{fontFamily:"sans-serif",fontSize:10,color:t.rd,fontWeight:700}}>IMEISHA</span>}</div>
                {ed===item.id?<div style={{display:"flex",gap:4}}>
                  <input type="number" value={val} onChange={e=>setVal(e.target.value)} autoFocus style={{width:72,padding:"4px 6px",borderRadius:6,border:"2px solid "+t.gold,background:t.inputBg,fontFamily:"sans-serif",fontSize:12,color:t.inputColor,outline:"none"}}/>
                  <button onClick={async()=>{if(await overridePrice(item.id,Number(val)))setEd(null);}} style={{background:t.gr,color:t.onGr,border:"none",borderRadius:6,padding:"4px 9px",fontSize:12,cursor:"pointer",fontWeight:700}}>OK</button>
                  <button onClick={()=>setEd(null)} style={{background:t.bg4,color:t.dim2,border:"none",borderRadius:6,padding:"4px 7px",fontSize:12,cursor:"pointer"}}>✕</button>
                </div>:<button onClick={()=>{setEd(item.id);setVal(String(cur));}} style={{background:t.gold+"18",border:"1px solid "+t.gold+"44",borderRadius:6,padding:"3px 9px",fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:prices[item.id]!==undefined?t.gr:t.gold,cursor:"pointer"}}>{fmt(cur)}</button>}
                <button onClick={()=>toggleStock(item.id)} style={{background:oos?t.rd+"20":t.gr+"15",color:oos?t.rd:t.gr,border:"1px solid "+(oos?t.rd:t.gr)+"44",borderRadius:6,padding:"3px 7px",fontSize:10,fontWeight:700,cursor:"pointer",fontFamily:"sans-serif",flexShrink:0}}>{oos?"IMEISHA":"IPO"}</button>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6,paddingLeft:26,marginTop:4}}>
                <span style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2}}>Cost/unit:</span>
                {ced===item.id?<div style={{display:"flex",gap:4}}>
                  <input type="number" value={cv} onChange={e=>setCv(e.target.value)} autoFocus placeholder="0" style={{width:62,padding:"2px 6px",borderRadius:4,border:"1px solid "+t.gold,background:t.inputBg,fontFamily:"sans-serif",fontSize:11,color:t.inputColor,outline:"none"}}/>
                  <button onClick={async()=>{if(await setCost(item.id,Number(cv)))setCed(null);}} style={{background:t.gr,color:t.onGr,border:"none",borderRadius:4,padding:"2px 7px",fontSize:11,cursor:"pointer",fontWeight:700}}>OK</button>
                </div>:<button onClick={()=>{setCed(item.id);setCv(String(cost||""));}} style={{background:"none",border:"none",fontFamily:"sans-serif",fontSize:10,color:cost?t.gr:t.dim2,cursor:"pointer",padding:0}}>{cost?fmt(cost):"Set cost"}</button>}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6,paddingLeft:26,marginTop:3}}>
                <span style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2}}>Stoki/Stock:</span>
                {qed===item.id?<div style={{display:"flex",gap:4}}>
                  <input type="number" value={qv} onChange={e=>setQv(e.target.value)} autoFocus placeholder="0" style={{width:62,padding:"2px 6px",borderRadius:4,border:"1px solid "+t.bl,background:t.inputBg,fontFamily:"sans-serif",fontSize:11,color:t.inputColor,outline:"none"}}/>
                  <button onClick={()=>{setStockQty(item.id,qv);setQed(null);}} style={{background:t.bl,color:"#fff",border:"none",borderRadius:4,padding:"2px 7px",fontSize:11,cursor:"pointer",fontWeight:700}}>OK</button>
                </div>:<button onClick={()=>{setQed(item.id);setQv(String(stockQty[item.id]||""));}} style={{background:"none",border:"none",fontFamily:"sans-serif",fontSize:10,color:stockQty[item.id]?t.bl:t.dim2,cursor:"pointer",padding:0}}>{stockQty[item.id]?stockQty[item.id]+" units":"Weka kiasi"}</button>}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:8,paddingLeft:26,marginTop:6}}>
                <button onClick={()=>startEditBuiltin(item)} style={{background:t.gold+"18",border:"1px solid "+t.gold+"44",color:t.gold,borderRadius:6,padding:"3px 9px",fontSize:11,fontWeight:700,cursor:"pointer"}}>✏️ Hariri</button>
                <button onClick={()=>{if(confirm("Ondoa \""+item.name.sw+"\" kwenye menyu? / Remove from menu? (unaweza kurudisha / you can restore it)"))editMenuItem(item.id,{hidden:true});}} style={{background:t.rd+"18",border:"1px solid "+t.rd+"44",color:t.rd,borderRadius:6,padding:"3px 9px",fontSize:11,fontWeight:700,cursor:"pointer"}}>🗑 Ondoa</button>
                <span style={{marginLeft:"auto",display:"flex",gap:4}}>{miniArrow(()=>moveItem(ids,item.id,-1),"▲")}{miniArrow(()=>moveItem(ids,item.id,1),"▼")}</span>
                {(menuEdits[item.id]?.sw||menuEdits[item.id]?.en||menuEdits[item.id]?.em||menuEdits[item.id]?.ph)&&<button onClick={()=>resetMenuItem(item.id)} style={{background:"none",border:"none",color:t.dim2,fontSize:10,cursor:"pointer",textDecoration:"underline",padding:0}}>Rudisha asili</button>}
              </div>
              {eid===item.id&&<div style={{background:t.bg4,border:"1px solid "+t.gold+"55",borderRadius:10,padding:10,margin:"8px 0 0 26px"}}>
                <div style={{display:"grid",gridTemplateColumns:"56px 1fr",gap:6,marginBottom:6}}>
                  <input value={ef.em} onChange={e=>setEf(p=>({...p,em:e.target.value}))} style={{padding:8,borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,fontSize:18,textAlign:"center",color:t.inputColor,outline:"none",boxSizing:"border-box"}}/>
                  <input value={ef.sw} onChange={e=>setEf(p=>({...p,sw:e.target.value}))} placeholder="Jina la Kiswahili" style={{padding:"8px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box"}}/>
                </div>
                <input value={ef.en} onChange={e=>setEf(p=>({...p,en:e.target.value}))} placeholder="English name" style={{width:"100%",padding:"8px 10px",borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:6}}/>
                <PhotoPicker t={t} value={ef.ph} onChange={u=>setEf(p=>({...p,ph:u}))}/>
                <div style={{display:"flex",gap:6}}>
                  <button onClick={()=>saveBuiltin(item)} disabled={!ef.sw.trim()} style={{flex:1,background:t.gr,color:t.onGr,border:"none",borderRadius:8,padding:9,fontSize:12,fontWeight:700,cursor:"pointer"}}>Hifadhi / Save</button>
                  <button onClick={()=>setEid(null)} style={{background:t.bg2,color:t.dim2,border:"1px solid "+t.border,borderRadius:8,padding:"9px 14px",fontSize:12,cursor:"pointer"}}>✕</button>
                </div>
              </div>}
            </div>;
          });})()}
        </div>
      </div>;})}

      {/* ═══ CUSTOM ITEMS / BIDHAA MPYA ═══ */}
      <div style={{marginTop:18}}>
        <div style={{background:t.gold,borderRadius:"12px 12px 0 0",padding:"10px 14px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:10}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{background:"#fff",color:t.goldInk,width:24,height:24,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"13px",fontWeight:900}}>✨</div>
            <span style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:700,color:t.onGold}}>Ongeza Bidhaa Mpya / Add New Item</span>
          </div>
          <button onClick={()=>{if(showAdd)resetForm();else setShowAdd(true);}} style={{background:"#fff",color:t.goldInk,border:"none",borderRadius:8,padding:"5px 11px",fontSize:11,fontWeight:700,cursor:"pointer"}}>{showAdd?"✕ Funga":"+ Ongeza"}</button>
        </div>
        <div style={{border:"1px solid "+t.border,borderTop:"none",borderRadius:"0 0 12px 12px",overflow:"hidden",background:t.bg2,padding:"12px"}}>
          {showAdd && <div ref={formRef} style={{background:t.bg4,borderRadius:10,padding:12,marginBottom:10}}>
            <p style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.gold,margin:"0 0 10px",textTransform:"uppercase",letterSpacing:1}}>{editId?"Edit Item / Hariri Bidhaa":"New Item / Bidhaa Mpya"}</p>
            <div style={{display:"grid",gridTemplateColumns:"60px 1fr",gap:8,marginBottom:8}}>
              <input value={newItem.em} onChange={setNI("em")} placeholder="🍽️" style={{padding:"9px",borderRadius:9,border:"1px solid "+t.border,background:t.inputBg,fontSize:18,textAlign:"center",color:t.inputColor,outline:"none",boxSizing:"border-box"}}/>
              <input value={newItem.sw} onChange={setNI("sw")} placeholder="Jina la Kiswahili *" style={{padding:"9px 12px",borderRadius:9,border:"1px solid "+t.border,background:t.inputBg,fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box"}}/>
            </div>
            <input value={newItem.en} onChange={setNI("en")} placeholder="English name (optional)" style={{width:"100%",padding:"9px 12px",borderRadius:9,border:"1px solid "+t.border,background:t.inputBg,fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:8}}/>
            <input value={newItem.pr} onChange={setNI("pr")} placeholder="Bei (e.g. 2,500) *" style={{width:"100%",padding:"9px 12px",borderRadius:9,border:"1px solid "+t.border,background:t.inputBg,fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:8}}/>
            {SPIRIT_RE.test(newItem.sectionName||"")&&<div style={{background:t.bg4,borderRadius:9,padding:"8px 10px",marginBottom:8}}>
              <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.gold,marginBottom:4}}>🥃 Bei ya Toti / Tot (shot) price</div>
              <input value={newItem.tot} onChange={e=>setNewItem(p=>({...p,tot:e.target.value.replace(/[^0-9]/g,"")}))} inputMode="numeric" placeholder={"Acha wazi = "+TOT_DEFAULT+" · Weka 0 = haiuzwi kwa toti"} style={{width:"100%",padding:"9px 12px",borderRadius:9,border:"1px solid "+t.border,background:t.inputBg,fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box"}}/>
              <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim,marginTop:4,lineHeight:1.4}}>Bei hapo juu ni ya chupa. Toti inaonekana kwenye menyu na kwenye Ingiza. / Price above is the bottle. Toti shows on the menu and in Ingiza.</div>
            </div>}
            <PhotoPicker t={t} value={newItem.ph} onChange={u=>setNewItem(p=>({...p,ph:u}))}/>
            <p style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,color:t.dim2,margin:"0 0 4px"}}>Sehemu / Section (mfano: Bia, Soda)</p>
            <select value={newSecMode?"__new__":newItem.sectionName} onChange={e=>{if(e.target.value==="__new__"){setNewSecMode(true);setNewItem(p=>({...p,sectionName:""}));}else{setNewSecMode(false);setNewItem(p=>({...p,sectionName:e.target.value}));}}} style={{width:"100%",padding:"9px 12px",borderRadius:9,border:"1px solid "+t.border,background:t.inputBg,fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:8}}>
              {secChoices.map(n=><option key={n} value={n}>{n}</option>)}
              <option value="__new__">➕ Sehemu mpya / New section…</option>
            </select>
            {newSecMode && <input value={newItem.sectionName} onChange={setNI("sectionName")} placeholder="Jina la sehemu / Section name (Kiswahili / English)" autoFocus style={{width:"100%",padding:"9px 12px",borderRadius:9,border:"1px solid "+t.gold,background:t.inputBg,fontSize:12,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:8}}/>}
            <div style={{height:2}}/>
            <button onClick={saveNew} disabled={!newItem.sw||!newItem.pr||!newItem.sectionName.trim()} style={{width:"100%",background:(!newItem.sw||!newItem.pr)?t.bg4:"linear-gradient(135deg,"+t.gr+",#009940)",color:(!newItem.sw||!newItem.pr)?t.dim2:t.onGr,border:"none",borderRadius:10,padding:11,fontSize:13,fontWeight:700,cursor:(!newItem.sw||!newItem.pr)?"default":"pointer"}}>{editId?"Save Changes / Hifadhi Mabadiliko":"Save & Show on Website / Hifadhi"}</button>
          </div>}
          {!showAdd && <p style={{textAlign:"center",color:t.dim2,fontFamily:"sans-serif",fontSize:12,padding:"10px 0",margin:0}}>Bonyeza "+ Ongeza" hapa, au kwenye sehemu yoyote juu. / Tap "+ Ongeza" here, or on any section above.</p>}
        </div>
      </div>
        </FocusPanel>
        <FocusPanel key="inventory" sw="Stoo" en="Inventory" icon="ti-package">
      <InventoryIntelligencePanel/>
        </FocusPanel>
      </FocusDeck>
    </div>
  );
}

/* ── Black-unicorn stamp card (picture) for polite "we can't take this order" replies ── */
const STAMP_LINE="\n\n🦄 Mshauri · Jiko La Bibi JJJ ✦ Goba Njia Nne";
function stampBody(txt){ const i=String(txt||"").indexOf("\n\n🦄"); return (i>=0?String(txt).slice(0,i):String(txt||"")).trim(); }
function drawStampCard(body){
  return new Promise(res=>{
    const img=new Image(); img.onload=()=>fin(img); img.onerror=()=>fin(null); img.src="/mshauri.png?v=24";
    function fin(u){
      const W=1080, PAD=84, NAVY="#0B1F45", GOLD="#D4AF37", CREAM="#FDF5E4";
      const m=document.createElement("canvas").getContext("2d"); m.font="40px Georgia, serif";
      const words=String(body).split(/\s+/), lines=[]; let cur="";
      words.forEach(w=>{ const tst=cur?cur+" "+w:w; if(m.measureText(tst).width>W-PAD*2-20&&cur){ lines.push(cur); cur=w; } else cur=tst; }); if(cur) lines.push(cur);
      const LH=60, top=230, textH=lines.length*LH, H=Math.max(980,top+textH+120+330);
      const c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d");
      x.fillStyle=CREAM; x.fillRect(0,0,W,H);
      x.strokeStyle=GOLD; x.lineWidth=8; x.strokeRect(26,26,W-52,H-52); x.lineWidth=2; x.strokeRect(44,44,W-88,H-88);
      x.fillStyle=NAVY; x.fillRect(44,44,W-88,150);
      x.fillStyle=GOLD; x.textAlign="center"; x.font="bold 64px Georgia, serif"; x.fillText("JIKO LA BIBI JJJ",W/2,120);
      x.font="italic 28px Georgia, serif"; x.fillStyle="#F7E8A0"; x.fillText("Taste of Tanzania in Dar",W/2,166);
      x.textAlign="left"; x.fillStyle=NAVY; x.font="40px Georgia, serif";
      lines.forEach((l,i)=>x.fillText(l,PAD+10,top+60+i*LH));
      // stamp
      const cx=W-250, cy=H-250, R=150;
      x.save(); x.translate(cx,cy); x.rotate(-0.2); x.globalAlpha=.93;
      x.strokeStyle=NAVY; x.lineWidth=9; x.beginPath(); x.arc(0,0,R,0,Math.PI*2); x.stroke();
      x.lineWidth=3; x.beginPath(); x.arc(0,0,R-14,0,Math.PI*2); x.stroke();
      x.beginPath(); x.arc(0,0,R-52,0,Math.PI*2); x.stroke();
      x.fillStyle=NAVY; x.font="bold 19px Georgia, serif"; x.textAlign="center"; x.textBaseline="alphabetic";
      const arc=(txt,rad,flip)=>{ const n=txt.length, step=0.135; for(let i=0;i<n;i++){ const k=i-(n-1)/2; x.save(); x.rotate(flip?Math.PI-k*step:k*step); x.translate(0,-rad); if(flip) x.rotate(Math.PI); x.fillText(txt[i],0,0); x.restore(); } };
      arc("MSHAURI ✦ JIKO LA BIBI",109,false); arc("GOBA NJIA NNE ✦ DAR",125,true);
      if(u){ x.save(); x.beginPath(); x.arc(0,0,R-55,0,Math.PI*2); x.clip(); const sz=(R-55)*2; x.drawImage(u,-sz/2,-sz/2,sz,sz); x.restore(); }
      x.restore();
      x.fillStyle="#6b7280"; x.font="26px Georgia, serif"; x.textAlign="left"; x.fillText("Goba Njia Nne, Dar es Salaam · jikolabibijjj.com",PAD+10,H-80);
      c.toBlob(b=>res({blob:b,url:c.toDataURL("image/png")}),"image/png");
    }
  });
}

/* ── Call a boda rider on WhatsApp for a delivery order ── */
function RiderSheet({o,onClose,onSent}){
  const {t}=useT();
  const d=parseDelivery(o.notes);
  const nm=(o.customer||o.customer_name||"").trim();
  const [riders]=useState(()=>{try{const r=JSON.parse(localStorage.getItem(RIDERS_KEY)||"[]");return Array.isArray(r)?r:[];}catch(e){return [];}});
  const [sel,setSel]=useState(riders[0]?riders[0].phone:"");
  const [text,setText]=useState(()=>{
    const feeTxt=d.zone?fmt(d.fee):"(kubaliana na mteja / agree with customer)";
    return "Habari! Kuna oda ya kuleta kutoka Jiko La Bibi JJJ, Goba Njia Nne.\n"
      +"Mteja: "+(nm||"—")+" · "+(o.phone||o.customer_phone||"—")+"\n"
      +"Mahali: "+(d.address||"—")+(d.zone?" ("+d.zone+")":"")+"\n"
      +"Chakula: "+(o.items||"—")+"\n"
      +"Ada yako: "+feeTxt+" — mteja atakulipa akipokea. Tafadhali njoo kuchukua. Asante! 🛵";
  });
  const num=waPhone(sel);
  const url=(num?"https://wa.me/"+num:"https://wa.me/")+"?text="+encodeURIComponent(text);
  const chip=(act)=>({fontFamily:"sans-serif",fontSize:12,fontWeight:700,padding:"8px 12px",borderRadius:99,cursor:"pointer",border:"1px solid "+(act?t.gold:t.border),background:act?t.gold+"22":"transparent",color:act?t.gold:t.dim});
  return (
    <div data-modal-bd="1" style={{position:"fixed",inset:0,background:"rgba(3,11,24,0.7)",zIndex:250,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={e=>{ if(e.target===e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label="Mwite dereva / Call a rider" style={{background:t.bg2||t.bg,borderRadius:"20px 20px 0 0",padding:"16px 14px 22px",width:"100%",maxWidth:520,maxHeight:"min(90vh,90dvh)",overflowY:"auto",boxShadow:"0 -10px 40px rgba(0,0,0,0.4)",fontFamily:"sans-serif",color:t.text}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:6}}>
          <div style={{fontFamily:"Georgia,serif",fontSize:18,fontWeight:700,color:t.gold}}>🛵 Mwite dereva / Call a rider</div>
          <button onClick={onClose} style={{...chip(true),flexShrink:0}}>✕ Funga</button>
        </div>
        <div style={{fontSize:11.5,color:t.dim2,marginBottom:8,overflowWrap:"anywhere"}}>{nm||"Mteja"} · {d.zone?d.zone+" · "+fmt(d.fee)+" → dereva / to rider":"Ada: kubaliana / agree fee"}</div>
        {riders.length>0?<div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8}}>
          {riders.map(r=><button key={r.phone} onClick={()=>setSel(r.phone)} aria-pressed={sel===r.phone} style={chip(sel===r.phone)}>🏍️ {r.name}</button>)}
        </div>:<div style={{background:t.gold+"18",border:"1px solid "+t.gold+"66",borderRadius:10,padding:"8px 10px",fontSize:12,color:t.text,marginBottom:8,lineHeight:1.4}}>Hakuna dereva aliyehifadhiwa. Utachagua mtu WhatsApp. Ongeza madereva kwenye Zaidi → Tovuti. / No riders saved — you will pick a contact in WhatsApp. Add riders in More → Tovuti.</div>}
        <textarea value={text} onChange={e=>setText(e.target.value)} rows={7} aria-label="Ujumbe kwa dereva / Message to rider" style={{width:"100%",boxSizing:"border-box",padding:"10px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,fontFamily:"sans-serif",fontSize:13,lineHeight:1.45,resize:"vertical",outline:"none"}}/>
        <button onClick={()=>{ window.open(url,"_blank"); onSent(o.id); }} style={{display:"block",width:"100%",marginTop:10,background:"#0F7A3F",color:"#fff",border:"none",borderRadius:12,padding:13,fontSize:14.5,fontWeight:800,cursor:"pointer",fontFamily:"sans-serif"}}>💬 Tuma kwa dereva WhatsApp / Send to rider</button>
        <div style={{fontSize:10.5,color:t.dim2,marginTop:6,lineHeight:1.4}}>Dereva akishachukua, mjulishe mteja: gusa 💬 WhatsApp kwenye agizo kisha "Njiani". / Once the rider has left, tell the customer: tap 💬 WhatsApp on the order, then "On the way".</div>
      </div>
    </div>
  );
}

/* ── WhatsApp follow-up sheet for an order ── */
function FollowSheet({o,onClose,onSent}){
  const {t}=useT();
  const num=waPhone(o.phone||o.customer_phone);
  const nm=(o.customer||o.customer_name||"").trim(); const f=nm.split(" ")[0]||"";
  const items=o.items||""; const tot=o.total>0?" ("+fmt(o.total)+")":"";
  const isOld=new Date(o.created_at||o.time).toDateString()!==new Date().toDateString();
  const dt=new Date(o.created_at||o.time).toLocaleDateString("en-US",{timeZone:BIZ_TZ,month:"short",day:"numeric"});
  const M={
    got:{sw:"Habari "+f+"! Tumepokea oda yako ya Jiko La Bibi JJJ: "+items+tot+". Tunaiandaa sasa. Asante! 🙏",en:"Hello "+f+"! We received your Jiko La Bibi JJJ order: "+items+tot+". We are preparing it now. Thank you! 🙏"},
    ready:{sw:"Habari "+f+", oda yako ("+items+") iko tayari! Karibu uchukue Goba Njia Nne. 🍽️",en:"Hello "+f+", your order ("+items+") is ready! Welcome to pick it up at Goba Njia Nne. 🍽️"},
    way:{sw:"Habari "+f+", oda yako ("+items+") iko njiani kwako. Tafadhali pokea simu. 🛵",en:"Hello "+f+", your order ("+items+") is on its way. Please keep your phone close. 🛵"},
    still:{sw:"Habari "+f+", tuliona oda yako ya "+items+" ("+dt+"). Bado unaihitaji? Tujulishe tuikamilishe. Asante! – Jiko La Bibi JJJ",en:"Hello "+f+", we saw your order for "+items+" ("+dt+"). Do you still want it? Let us know and we will make it. Thank you! – Jiko La Bibi JJJ"},
    sorry:{sw:"Pole "+f+" kwa kuchelewa kwa oda yako ("+items+"). Tunaishughulikia sasa. Asante kwa uvumilivu wako. 🙏",en:"Sorry "+f+" for the delay with your order ("+items+"). We are working on it now. Thank you for your patience. 🙏"},
    thanks:{sw:"Asante "+f+" kwa kuagiza Jiko La Bibi JJJ! Tungependa maoni yako (sekunde 20): https://jikolabibijjj.com/maoni.html",en:"Thank you "+f+" for ordering from Jiko La Bibi JJJ! We would love your feedback (20 seconds): https://jikolabibijjj.com/maoni.html"},
    nofull:{sw:"Habari "+f+", asante sana kwa kuchagua Jiko La Bibi JJJ. Pole sana — kwa sasa jiko letu limejaa oda, kwa hiyo hatuwezi kupokea oda yako ("+items+") bila kupunguza ubora wa chakula. Tafadhali jaribu tena baadaye leo au kesho — tutafurahi kukuhudumia. Asante kwa uelewa wako. 🙏"+STAMP_LINE,en:"Hello "+f+", thank you for choosing Jiko La Bibi JJJ. We are so sorry — our kitchen is full of orders right now, so we cannot take your order ("+items+") without lowering the quality of your food. Please try again later today or tomorrow — we would love to serve you. Thank you for understanding. 🙏"+STAMP_LINE},
    nobig:{sw:"Habari "+f+", asante kwa oda yako ("+items+"). Ni kubwa kuliko uwezo wetu kwa muda mfupi. Tunaomba tataarifa ya angalau saa 24 (siku 2 kwa sherehe) ili tuiandae vizuri. Tuambie siku na saa unayoihitaji, tutakujibu haraka. Asante sana. 🙏"+STAMP_LINE,en:"Hello "+f+", thank you for your order ("+items+"). It is bigger than we can prepare at short notice. Please give us at least 24 hours (2 days for events) so we can prepare it well. Tell us the day and time you need it and we will reply quickly. Thank you. 🙏"+STAMP_LINE},
    nohours:{sw:"Habari "+f+", asante kwa oda yako. Tunapokea na kuandaa oda kuanzia saa 6 mchana hadi saa 5 usiku. Tunaweza kuiandaa tukifungua kesho saa 6 mchana — ungependa tuifanye hivyo? Tujulishe. 🙏"+STAMP_LINE,en:"Hello "+f+", thank you for your order. We take and prepare orders from 12 noon to 11 PM. We can prepare it when we open at 12 noon — would you like us to? Let us know. 🙏"+STAMP_LINE},
  };
  const DECL=["nofull","nobig","nohours"];
  const LBL=[["got","✅ Tumepokea / Received"],["ready","🍽️ Tayari / Ready"],["way","🛵 Njiani / On the way"],["still","❓ Bado unataka? / Still want?"],["sorry","🙏 Pole kuchelewa / Sorry"],["thanks","⭐ Asante + maoni / Thanks"]];
  const LBLD=[["nofull","🚫 Jiko limejaa / Kitchen full"],["nobig","📦 Oda kubwa / Too big"],["nohours","🕛 Nje ya saa / Outside hours"]];
  const [lang,setLang]=useState("sw");
  const [k,setK]=useState(isOld&&o.status==="pending"?"still":"got");
  const [text,setText]=useState(M[isOld&&o.status==="pending"?"still":"got"].sw);
  const isDecl=DECL.includes(k);
  const [card,setCard]=useState(null);
  useEffect(()=>{ if(!isDecl){ setCard(null); return; } let dead=false; const id=setTimeout(()=>{ drawStampCard(stampBody(text)).then(r=>{ if(!dead) setCard(r); }); },250); return ()=>{ dead=true; clearTimeout(id); }; },[isDecl,text]);
  async function shareCard(){
    const r=card||await drawStampCard(stampBody(text)); if(!r||!r.blob) return;
    const file=new File([r.blob],"jiko-la-bibi-samahani.png",{type:"image/png"});
    try{
      if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],text:stampBody(text)}); onSent(o.id); return; }
    }catch(e){ if(e&&e.name==="AbortError") return; }
    const a=document.createElement("a"); a.href=URL.createObjectURL(r.blob); a.download="jiko-la-bibi-samahani.png"; document.body.appendChild(a); a.click(); a.remove();
  }
  const pickK=x=>{ setK(x); setText(M[x][lang]); };
  const pickL=l=>{ setLang(l); setText(M[k][l]); };
  const chip=(on)=>({border:"1.5px solid "+(on?t.gold:t.border),background:on?t.gold+"22":"transparent",color:on?t.gold:t.dim,borderRadius:99,padding:"6px 10px",fontSize:11,fontWeight:700,fontFamily:"sans-serif",cursor:"pointer"});
  const wa=num?"https://wa.me/"+num+"?text="+encodeURIComponent(text):"";
  const sendWA=()=>{ if(!wa) return; window.open(wa,"_blank"); onSent(o.id); };
  return (
    <div data-modal-bd="1" style={{position:"fixed",inset:0,background:"rgba(3,11,24,0.7)",zIndex:250,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={e=>{ if(e.target===e.currentTarget) onClose(); }}>
      <div style={{background:t.bg2||t.bg,borderRadius:"20px 20px 0 0",padding:"16px 14px 22px",width:"100%",maxWidth:520,maxHeight:"90vh",overflowY:"auto",boxShadow:"0 -10px 40px rgba(0,0,0,0.4)",fontFamily:"sans-serif",color:t.text}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:6}}>
          <div style={{fontFamily:"Georgia,serif",fontSize:18,fontWeight:700,color:t.gold,minWidth:0,overflowWrap:"anywhere"}}>💬 {nm||"Mteja"}</div>
          <button onClick={onClose} style={{...chip(true),flexShrink:0}}>✕ Funga</button>
        </div>
        <div style={{fontSize:11.5,color:t.dim2,marginBottom:8,overflowWrap:"anywhere"}}>{o.phone||o.customer_phone||"—"} · {items}{tot}</div>
        {!num&&<div style={{background:t.rd+"18",border:"1px solid "+t.rd+"66",borderRadius:10,padding:"8px 10px",fontSize:12,color:t.rd,marginBottom:8,lineHeight:1.4}}>⚠ Namba hii haionekani sahihi kwa WhatsApp. / This number does not look valid for WhatsApp. Tumia 07xx… au 255… / Use 07xx… or 255…</div>}
        <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8}}>
          {LBL.map(([x,l])=><button key={x} onClick={()=>pickK(x)} style={chip(k===x)}>{l}</button>)}
        </div>
        <div style={{fontSize:10,fontWeight:800,letterSpacing:".8px",color:t.rd,margin:"2px 0 5px"}}>🙏 KATAA KWA HESHIMA (NA MUHURI 🦄) / DECLINE POLITELY (WITH STAMP)</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8}}>
          {LBLD.map(([x,l])=><button key={x} onClick={()=>pickK(x)} style={{...chip(k===x),borderColor:k===x?t.rd:t.border,color:k===x?t.rd:t.dim,background:k===x?t.rd+"18":"transparent"}}>{l}</button>)}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}>
          <span style={{fontSize:10.5,color:t.dim2,fontWeight:700}}>LUGHA / LANGUAGE</span>
          <button onClick={()=>pickL("sw")} style={chip(lang==="sw")}>Kiswahili</button>
          <button onClick={()=>pickL("en")} style={chip(lang==="en")}>English</button>
        </div>
        <textarea value={text} onChange={e=>setText(e.target.value)} rows={5} style={{width:"100%",boxSizing:"border-box",padding:"10px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,fontFamily:"sans-serif",fontSize:13,lineHeight:1.45,resize:"vertical",outline:"none"}}/>
        {isDecl&&<div style={{marginTop:10,textAlign:"center"}}>
          {card?<img src={card.url} alt="Kadi yenye muhuri" style={{width:"100%",maxWidth:300,borderRadius:10,border:"1px solid "+t.border,boxShadow:"0 4px 14px rgba(0,0,0,.2)"}}/>:<div style={{fontSize:11,color:t.dim2}}>Inatengeneza kadi… / Making the card…</div>}
          <button onClick={shareCard} style={{display:"block",width:"100%",marginTop:8,background:"#0B1F45",color:"#D4AF37",border:"1.5px solid #D4AF37",borderRadius:12,padding:12,fontSize:13.5,fontWeight:800,cursor:"pointer",fontFamily:"sans-serif"}}>🖼️ Tuma kadi yenye muhuri 🦄 / Share stamped card</button>
          <div style={{fontSize:10.5,color:t.dim2,marginTop:4,lineHeight:1.4}}>Chagua WhatsApp kisha mteja. Kama haifunguki, picha inahifadhiwa — iambatanishe. / Pick WhatsApp, then the customer. If it does not open, the picture is saved — attach it.</div>
        </div>}
        <button onClick={sendWA} disabled={!num} style={{display:"block",width:"100%",marginTop:10,background:num?"#0F7A3F":t.bg4,color:num?"#fff":t.dim2,border:"none",borderRadius:12,padding:13,fontSize:14.5,fontWeight:800,cursor:num?"pointer":"default",fontFamily:"sans-serif"}}>💬 Tuma maandishi kwa WhatsApp / Send text on WhatsApp</button>
        <div style={{display:"flex",gap:8,marginTop:8}}>
          <a href={num?"tel:+"+num:undefined} style={{flex:1,textAlign:"center",textDecoration:"none",border:"1.5px solid "+t.border,color:num?t.text:t.dim2,borderRadius:12,padding:"10px 6px",fontSize:12.5,fontWeight:700,opacity:num?1:.5}}>📞 Piga / Call</a>
          <a href={num?"sms:+"+num+"?&body="+encodeURIComponent(text):undefined} style={{flex:1,textAlign:"center",textDecoration:"none",border:"1.5px solid "+t.border,color:num?t.text:t.dim2,borderRadius:12,padding:"10px 6px",fontSize:12.5,fontWeight:700,opacity:num?1:.5}}>✉️ SMS</a>
        </div>
        <div style={{fontSize:10.5,color:t.dim2,marginTop:8,lineHeight:1.4}}>Inafungua WhatsApp kwenye simu yako ikiwa na ujumbe tayari — wewe bonyeza Tuma. / Opens WhatsApp on your phone with the message ready — you press Send.</div>
      </div>
    </div>
  );
}

/* ═══ ORDERS TAB ═══ */
function MaagizoTab() {
  const {t} = useT();
  const {orders,addOrder,updateOrderStatus} = useAdmin();
  // Repeat customer detection — group all orders by phone number
  const repeatCustomers = useMemo(()=>{
    const byPhone = {};
    orders.forEach(o=>{
      const phone=(o.customer_phone||"").trim();
      if(!phone) return;
      if(!byPhone[phone]) byPhone[phone]={phone,name:o.customer_name,count:0,total:0,lastOrder:o.created_at||o.time};
      byPhone[phone].count+=1;
      byPhone[phone].total+=(o.total||0);
      const ts=o.created_at||o.time;
      if(ts && (!byPhone[phone].lastOrder || ts>byPhone[phone].lastOrder)){
        byPhone[phone].lastOrder=ts;
        byPhone[phone].name=o.customer_name;
      }
    });
    return Object.values(byPhone).filter(c=>c.count>=2).sort((a,b)=>b.count-a.count).slice(0,10);
  },[orders]);
  const [show,setShow]=useState(false);
  const [fu,setFu]=useState(null);
  const [rs,setRs]=useState(null);   // order whose boda rider sheet is open
  const [rsent,setRsent]=useState(()=>{ try{ return JSON.parse(localStorage.getItem("jiko-rider-sent")||"{}"); }catch(e){ return {}; } });
  function markRider(id){ const nx={...rsent,[id]:new Date().toISOString()}; setRsent(nx); try{ localStorage.setItem("jiko-rider-sent",JSON.stringify(nx)); }catch(e){} }
  const [fmap,setFmap]=useState(()=>{ try{ return JSON.parse(localStorage.getItem("jiko-followed")||"{}"); }catch(e){ return {}; } });
  async function markFollowed(id){
    const at=new Date().toISOString();
    setFmap(p=>{ const n={...p,[id]:at}; try{ localStorage.setItem("jiko-followed",JSON.stringify(n)); }catch(e){} return n; });
    try{ const {supabase}=await Promise.resolve(SUPA); if(supabase) await supabase.from("customer_orders").update({followed_at:at}).eq("id",id); }catch(e){ /* column not added yet: the phone still remembers */ }
  }
  const ago=iso=>{ const m=Math.max(0,Math.round((Date.now()-new Date(iso))/60000)); return m<1?"sasa hivi / just now":m<60?m+" dk / min":m<1440?Math.round(m/60)+" saa / h":Math.round(m/1440)+" siku / d"; };
  const [f,setF]=useState({customer:"",phone:"",items:"",total:"",service:"pickup",notes:""});
  const set=k=>e=>setF(p=>({...p,[k]:e.target.value}));
  function save(){if(!f.customer.trim()||!f.items.trim())return;addOrder({id:Date.now(),time:new Date().toISOString(),...f,total:parseInt(f.total)||0,status:"pending"});setF({customer:"",phone:"",items:"",total:"",service:"pickup",notes:""});setShow(false);}
  // Orders saved by customers carry created_at (not time) — read either one.
  const queue=orderQueue143(orders),td=[...queue.today].sort((a,b)=>Number(b.status==="pending")-Number(a.status==="pending"));
  const oldPend=[...queue.old,...queue.unknown].sort((x,y)=>new Date(y.created_at||y.time)-new Date(x.created_at||x.time));
  // Past orders already marked Done (older than today) — opened on demand, searchable, newest first
  const [showDone,setShowDone]=useState(false);
  const [doneQ,setDoneQ]=useState("");
  const [doneMore,setDoneMore]=useState(30);
  const [doneRows,setDoneRows]=useState(null);
  const [doneBusy,setDoneBusy]=useState(false);
  useEffect(()=>{
    if(!showDone) return;
    let live=true; setDoneBusy(true);
    (async()=>{
      let rows=null;
      try{ const {supabase}=await Promise.resolve(SUPA); if(supabase){ const {data,error}=await supabase.from("customer_orders").select("*").eq("status","done").order("created_at",{ascending:false}).limit(500); if(!error&&Array.isArray(data)) rows=data; } }catch(e){}
      if(live){ setDoneRows(rows); setDoneBusy(false); }
    })();
    return ()=>{live=false;};
  },[showDone,orders]);
  const todayStr=today();
  const doneAll=(doneRows||orders).filter(o=>o.status==="done"&&orderDate143(o)!==todayStr).sort((x,y)=>new Date(y.created_at||y.time)-new Date(x.created_at||x.time));
  const dq=doneQ.trim().toLowerCase();
  const doneList=dq?doneAll.filter(o=>((o.customer_name||"")+" "+(o.customer_phone||"")+" "+(typeof o.items==="string"?o.items:JSON.stringify(o.items||""))).toLowerCase().includes(dq)):doneAll;
  const renderOrder=(o,withDate)=><Card key={o.id} style={{padding:"12px 14px",borderLeft:"3px solid "+(o.status==="done"?t.gr:t.gold),opacity:o.status==="done"?0.65:1,display:"flex",gap:8,alignItems:"flex-start"}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.text}}>{o.customer||o.customer_name}</div>
          <div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,marginTop:1}}>{withDate?new Date(o.created_at||o.time).toLocaleDateString("en-US",{timeZone:BIZ_TZ,month:"short",day:"numeric"})+" · ":""}{new Date(o.created_at||o.time).toLocaleTimeString("sw",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:BIZ_TZ})} · {o.service}{(o.phone||o.customer_phone)?" · "+(o.phone||o.customer_phone):""}</div>
          <div style={{fontFamily:"sans-serif",fontSize:12,color:t.dim,marginTop:4}}>{o.items}</div>
          {o.total>0&&<div style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:t.gold,marginTop:4}}>{fmt(o.total)}</div>}
          {o.service==="delivery"&&(()=>{ const d=parseDelivery(o.notes); return <div style={{marginTop:6,background:t.gold+"14",border:"1px solid "+t.gold+"55",borderRadius:9,padding:"6px 9px",fontFamily:"sans-serif",fontSize:11.5,color:t.text,lineHeight:1.45,overflowWrap:"anywhere"}}>
            <b>🛵 Kuletewa / Delivery</b>{d.zone?" · "+d.zone:""}{d.zone?" · ada "+fmt(d.fee)+" → dereva / to rider":""}
            {d.address&&<div>📍 {d.address}</div>}
          </div>; })()}
          {(o.phone||o.customer_phone||o.service==="delivery")&&<div style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:6,marginTop:8}}>
            {o.service==="delivery"&&<button onClick={()=>setRs(o)} style={{background:t.gold,color:t.onGold,border:"none",borderRadius:99,padding:"7px 13px",fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"sans-serif"}}>🛵 Dereva / Rider</button>}
            {rsent[o.id]&&<span style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2}}>🛵 Dereva ameitwa / Rider called · {ago(rsent[o.id])}</span>}
            {(o.phone||o.customer_phone)&&<button onClick={()=>setFu(o)} style={{background:"#0F7A3F",color:"#fff",border:"none",borderRadius:99,padding:"7px 13px",fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"sans-serif"}}>💬 WhatsApp</button>}
            {(o.followed_at||fmap[o.id])&&<span style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2}}>📨 Ilifuatiliwa / Followed up · {ago(fmap[o.id]||o.followed_at)}</span>}
          </div>}
        </div>
        <button onClick={()=>updateOrderStatus(o.id,o.status==="done"?"pending":"done")} style={{background:o.status==="done"?t.bg4:t.gr,color:o.status==="done"?t.dim2:t.onGr,border:"none",borderRadius:8,padding:"7px 11px",fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"sans-serif",flexShrink:0}}>
          {o.status==="done"?"✓ Done":"Done / Maliza"}
        </button>
      </Card>;
  const inp={width:"100%",padding:"9px 11px",borderRadius:9,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box"};
  return (
    <div style={{padding:"1rem"}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:10}}>
        <Chip label="Leo/All" value={td.length} color={t.gold} icon="📋"/>
        <Chip label="Pending" value={td.filter(o=>o.status==="pending").length} color={t.rd} icon="⏳"/>
        <Chip label="Done" value={td.filter(o=>o.status==="done").length} color={t.gr} icon="✅"/>
      </div>
<p style={{fontSize:11,color:t.dim,margin:"0 0 9px"}}>{today()} · Tanzania · Oda zilizopakiwa (hadi 100) / Loaded orders (up to 100). Kukamilisha oda si uthibitisho wa malipo. / Done does not confirm payment.</p>
      <FocusDeck title="Maagizo / Orders">
        <FocusPanel key="active" sw="Oda hai" en="Active orders" icon="ti-clipboard-list">
      {oldPend.length>0&&<div style={{marginTop:6}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,margin:"6px 2px 8px"}}>
          <p style={{fontFamily:"sans-serif",fontSize:10.5,fontWeight:700,letterSpacing:"1px",color:t.rd,margin:0,textTransform:"uppercase"}}>⏳ Maagizo ya zamani au tarehe haijulikani / Older or undated pending ({oldPend.length})</p>
          <button onClick={()=>{ if(window.confirm("Maliza maagizo yote ya zamani ("+oldPend.length+")? / Mark all "+oldPend.length+" older orders as done?")) oldPend.forEach(o=>updateOrderStatus(o.id,"done")); }} style={{background:"transparent",border:"1.5px solid "+t.gr,color:t.gr,borderRadius:99,padding:"6px 10px",fontFamily:"sans-serif",fontSize:11,fontWeight:800,cursor:"pointer",flexShrink:0}}>✓ Maliza yote / All done</button>
        </div>
        {oldPend.map(o=>renderOrder(o,true))}
      </div>}
      {td.map(o=>renderOrder(o,false))}
      {td.length===0&&oldPend.length===0&&<p style={{textAlign:"center",padding:"2rem",color:t.dim2,fontFamily:"sans-serif",fontSize:13}}>No orders yet / Hakuna maagizo leo.</p>}
      {td.length===0&&oldPend.length>0&&<p style={{textAlign:"center",padding:"1rem",color:t.dim2,fontFamily:"sans-serif",fontSize:13}}>Hakuna maagizo mapya leo. / No new orders today.</p>}
        </FocusPanel>
        <FocusPanel key="new" sw="Oda mpya" en="New order" icon="ti-plus">
      <button onClick={()=>setShow(!show)} style={{width:"100%",background:t.gold,color:t.onGold,border:"none",borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:"pointer",marginBottom:10,boxShadow:"0 4px 16px "+t.gold+"44"}}>
        {show?"✕ Close / Funga":"+ New Order / Agizo Jipya"}
      </button>
      {show&&<Card style={{padding:"1rem",marginBottom:10}}>
        {[["customer","Name / Jina *",""],["phone","Phone / Simu","07xx"],["items","Items / Chakula *","Pilau x2"],["total","Total (TZS)","10000"]].map(([k,l,p])=><div key={k} style={{marginBottom:8}}><label style={{display:"block",fontSize:"10px",fontFamily:"sans-serif",fontWeight:700,color:t.dim2,marginBottom:3,textTransform:"uppercase"}}>{l}</label><input value={f[k]} onChange={set(k)} placeholder={p} style={inp}/></div>)}
        <select value={f.service} onChange={set("service")} style={{...inp,marginBottom:10}}>
          <option value="pickup">Pickup / Kuchukua</option><option value="delivery">Delivery</option><option value="dinein">Dine-in / Kula Hapa</option><option value="events">Events / Sherehe</option>
        </select>
        <button onClick={save} style={{width:"100%",background:t.gr,color:t.onGr,border:"none",borderRadius:10,padding:11,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:"pointer"}}>Save / Hifadhi</button>
      </Card>}
        </FocusPanel>
        <FocusPanel key="done" sw="Zilizokamilika" en="Completed" icon="ti-checks">
      <div style={{marginTop:10}}>
        <button onClick={()=>setShowDone(v=>!v)} aria-expanded={showDone} style={{width:"100%",background:t.bg4,border:"1px solid "+t.border,color:t.text,borderRadius:12,padding:"12px 14px",fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <span>✅ Maagizo yaliyokamilika / Done orders</span><span style={{color:t.dim2,fontSize:12}}>{showDone?"▲":"▼"}</span>
        </button>
        {showDone&&<div style={{marginTop:8}}>
          <input value={doneQ} onChange={e=>{setDoneQ(e.target.value);setDoneMore(30);}} placeholder="🔍 Tafuta jina, simu au chakula / Search name, phone or food" aria-label="Tafuta / Search done orders" style={{width:"100%",boxSizing:"border-box",background:t.inputBg,color:t.inputColor,border:"1px solid "+t.border,borderRadius:10,padding:"10px 12px",fontFamily:"sans-serif",fontSize:13,marginBottom:8}}/>
          {doneBusy&&<p style={{textAlign:"center",color:t.dim2,fontFamily:"sans-serif",fontSize:12,margin:"8px 0"}}>Inapakia… / Loading…</p>}
          {!doneBusy&&doneList.length===0&&<p style={{textAlign:"center",padding:"1rem",color:t.dim2,fontFamily:"sans-serif",fontSize:13}}>{dq?"Hakuna kinacholingana. / No match.":"Hakuna maagizo ya zamani yaliyokamilika. / No older done orders."}</p>}
          {doneList.slice(0,doneMore).map(o=>renderOrder(o,true))}
          {doneList.length>doneMore&&<button onClick={()=>setDoneMore(n=>n+30)} style={{width:"100%",background:"transparent",border:"1px solid "+t.border,color:t.gold,borderRadius:10,padding:10,fontFamily:"sans-serif",fontSize:12,fontWeight:700,cursor:"pointer"}}>Onyesha zaidi / Show more ({doneList.length-doneMore})</button>}
        </div>}
      </div>
        </FocusPanel>
        <FocusPanel key="customers" sw="Wateja" en="Customers" icon="ti-users">
{repeatCustomers.length>0 && <Card style={{padding:"1rem"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}><IconBadge emoji="⭐" color={t.gold}/><p style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:700,color:t.gold,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>Wateja wa Kudumu / Repeat Customers</p></div>
        <p style={{fontFamily:"sans-serif",fontSize:"10px",color:t.dim2,margin:"0 0 10px"}}>Wameagiza mara 2+ / Ordered 2+ times</p>
        {repeatCustomers.map(c=>(
          <div key={c.phone} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:"1px solid "+t.border}}>
            <div style={{width:32,height:32,borderRadius:"50%",background:t.gold+"18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:900,color:t.gold,flexShrink:0}}>{c.count}×</div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.text}}>{c.name}</div>
              <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>{c.phone}</div>
            </div>
            <div style={{textAlign:"right",flexShrink:0}}>
              <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.gold}}>{fmt(c.total)}</div>
              <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2}}>jumla/total</div>
            </div>
          </div>
        ))}
      </Card>}
{repeatCustomers.length===0&&<FocusMessage>Hakuna wateja waliorudia / No repeat customers yet</FocusMessage>}
        </FocusPanel>
      </FocusDeck>
      {fu&&<FollowSheet o={fu} onClose={()=>setFu(null)} onSent={markFollowed}/>}
      {rs&&<RiderSheet o={rs} onClose={()=>setRs(null)} onSent={markRider}/>}
    </div>
  );
}

/* ═══ TAB: BACKUP / EXPORT ═══ */
function backupPreview145(raw){
  try{
    const d=JSON.parse(raw);
    if(!d||Array.isArray(d)||d.version!==1||typeof d.exported_at!=="string"||!Number.isFinite(Date.parse(d.exported_at)))return null;
    const obj=["prices","stock","itemCosts","goals","stockQty"],arr=["orders","sales","todaySales","costs"];
    if(obj.some(k=>!d[k]||typeof d[k]!=="object"||Array.isArray(d[k]))||arr.some(k=>!Array.isArray(d[k])))return null;
    if(Object.values(d.stockQty).some(v=>typeof v!=="number"||!Number.isSafeInteger(v)||v<0))return null;
    if(["daily","weekly","monthly","compassTarget"].some(k=>k in d.goals&&(typeof d.goals[k]!=="number"||!Number.isFinite(d.goals[k])||d.goals[k]<0)))return null;
    if(Object.values(d.prices).some(v=>typeof v!=="number"||!Number.isFinite(v)||v<0)||Object.values(d.itemCosts).some(v=>typeof v!=="number"||!Number.isFinite(v)||v<0))return null;
    if(Object.values(d.stock).some(v=>typeof v!=="boolean"))return null;
    return {date:d.exported_at,sales:d.sales.length,costs:d.costs.length,orders:d.orders.length};
  }catch{return null;}
}
function csvCell145(val){
  let s=String(val??"");if(typeof val==="string"&&(/^[\s]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;
  return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
}
function BackupTab() {
  const {t,presenterMode} = useT();
  const {exportAll, importAll, allSales, allCosts, customItems, includeStaffCosts} = useAdmin();
  const [status,setStatus]=useState("");
  const [importText,setImportText]=useState("");
  const [start,setStart]=useState(()=>today().slice(0,7)+"-01"),[end,setEnd]=useState(today),[busy,setBusy]=useState(false),[confirmRestore,setConfirmRestore]=useState(false);
  const preview=useMemo(()=>backupPreview145(importText),[importText]);
  const validRange=start&&end&&start<=end;
  async function doExport(){
    if(busy||presenterMode)return;
    setBusy(true);try{const json = await exportAll();
    const blob = new Blob([json],{type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jiko-backup-"+today()+".json";
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    setStatus("✓ Downloaded / Imepakuliwa");
    }catch{setStatus("× Imeshindwa kupakua / Snapshot export failed");}finally{setBusy(false);}
  }
  function downloadCSV(rows, headers, filename){
    const lines = [headers.join(",")];
    rows.forEach(r=>lines.push(headers.map(h=>csvCell145(r[h])).join(",")));
    const blob = new Blob([lines.join("\n")], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  async function doExportSalesCSV(){
    if(busy||!validRange)return;setBusy(true);try{const rows=await pagedFinanceRows("sales","sale_date",start,end);
    const cm={};(customItems||[]).forEach(c=>{cm[c.id]=c.sectionName||"";});
    const typeLbl={food:"Chakula/Food",soft:"Bila Pombe/Non-alcoholic",beer:"Bia/Beer",spirits:"Pombe Kali/Spirits"};
    downloadCSV(
      rows.map(r=>({...r,aina:typeLbl[classifyItem(r.item_id,r.section_id,r.item_name,cm)]})),
      ["sale_date","item_name","aina","quantity","unit_price","total_price","service_type","created_at"],
      "jiko-mauzo-"+start+"--"+end+".csv"
    );
    setStatus("✓ Mauzo CSV imepakuliwa / Sales CSV downloaded");
    }catch{setStatus("× Imeshindwa kupakua / Export failed");}finally{setBusy(false);}
  }
  async function doExportCostsCSV(){
    if(busy||!validRange)return;setBusy(true);try{const rows=await pagedFinanceRows("daily_costs","cost_date",start,end);
    downloadCSV(
      rows.filter(r=>includeStaffCosts!==false||costGroup138(r.category)!=="staff").map(r=>({...r,cost_group:costGroup138(r.category)})),
      ["cost_date","cost_group","category","description","amount","spending_type","created_at"],
      "jiko-gharama-"+start+"--"+end+(includeStaffCosts===false?"-no-staff":"")+".csv"
    );
    setStatus("✓ Gharama CSV imepakuliwa / Costs CSV downloaded");
    }catch{setStatus("× Imeshindwa kupakua / Export failed");}finally{setBusy(false);}
  }
  const fileRead=useRef(0);
  async function onFile(e){
    const token=++fileRead.current, f=e.target.files[0];setImportText("");setConfirmRestore(false);if(!f)return;
    try{const raw=await f.text();if(token===fileRead.current)setImportText(raw);}catch{if(token===fileRead.current)setStatus("× Faili haisomeki / File could not be read");}
  }
  async function doImport(){
    if(!preview||!confirmRestore||busy||presenterMode)return;setBusy(true);setConfirmRestore(false);
    try{const res=await importAll(importText);setStatus(res.ok?"Ombi limetumwa; hakiki mipangilio / Restore submitted; verify settings":"× "+res.msg);}catch{setStatus("× Imeshindwa / Restore failed");}finally{setBusy(false);}
  }
  if(presenterMode)return <Card style={{padding:12}}>Data binafsi imefichwa / Private data export and restore hidden.</Card>;
  return (
    <div style={{padding:"1rem"}}>
      <Card style={{padding:12,marginBottom:10}}><b style={{fontSize:15,color:t.text}}>Hifadhi na ukaguzi / Data archive</b><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6,marginTop:8}}><ToolMetric145 label="Mauzo yaliyopakiwa / Loaded sales rows" value={allSales.length}/><ToolMetric145 label="Gharama zilizopakiwa / Loaded cost rows" value={allCosts.length}/></div><p style={{fontSize:11,color:t.dim}}>Picha ya data iliyopakiwa, si nakala kamili ya hifadhidata. / Loaded-data snapshot, not a full database backup.</p></Card>
      <Card style={{padding:"1.2rem"}}>
        <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 12px"}}>Backup / Hifadhi Akiba</p>
        <p style={{fontFamily:"sans-serif",fontSize:"12px",color:t.dim,marginBottom:14,lineHeight:1.5}}>
          Pakua data iliyopakiwa na mipangilio, pamoja na rekodi za wafanyakazi zilizopakiwa. Hii si backup kamili ya Supabase. / Download loaded records and settings, including loaded staff costs. This is not a full Supabase backup.
        </p>
        <button disabled={busy} onClick={doExport} style={{width:"100%",background:"linear-gradient(135deg,"+t.gold+",#8a6008)",color:t.onGold,border:"none",borderRadius:12,padding:13,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:"pointer",marginBottom:14,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <i className="ti ti-download"/> Pakua nakala / Download snapshot
        </button>

        <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"16px 0 8px"}}>CSV kwa Excel / Accounting</p>
        <p style={{fontFamily:"sans-serif",fontSize:"11px",color:t.dim,marginBottom:10,lineHeight:1.5}}>
          Chagua tarehe; CSV husoma rekodi zote za kipindi hiki. / Choose dates; CSV reads all rows for this period. Gharama / Costs: {includeStaffCosts===false?"bila malipo ya wafanyakazi / excludes staff pay":"pamoja na malipo ya wafanyakazi / includes staff pay"}.
        </p>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6,marginBottom:8}}>{[["Kuanzia / From",start,setStart],["Hadi / Through",end,setEnd]].map(([l,v,set])=><label key={l} style={{minWidth:0,fontSize:11,color:t.dim}}>{l}<input type="date" value={v} onChange={e=>set(e.target.value)} style={{width:"100%",minWidth:0,boxSizing:"border-box",minHeight:44,background:t.bg4,color:t.text,border:"1px solid "+t.border,borderRadius:8}}/></label>)}</div>
        <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:8,marginBottom:14}}>
          <button onClick={doExportSalesCSV} disabled={busy||!validRange} style={{background:t.gr+"15",color:t.gr,border:"1px solid "+t.gr+"44",borderRadius:10,padding:11,fontFamily:"sans-serif",fontSize:12,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <i className="ti ti-file-spreadsheet"/> Mauzo CSV
          </button>
          <button onClick={doExportCostsCSV} disabled={busy||!validRange} style={{background:t.rd+"15",color:t.rd,border:"1px solid "+t.rd+"44",borderRadius:10,padding:11,fontFamily:"sans-serif",fontSize:12,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <i className="ti ti-file-spreadsheet"/> Gharama CSV
          </button>
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"16px 0 12px"}}>Restore / Rejesha</p>
        <p style={{fontFamily:"sans-serif",fontSize:"12px",color:t.dim,marginBottom:10,lineHeight:1.5}}>
          Rejesha mipangilio inayoungwa mkono tu. Mauzo na gharama hazirejeshwi na kitufe hiki. / Restore supported settings only. This does not restore sales or cost history.
        </p>
        <input type="file" accept=".json,application/json" onChange={onFile} style={{width:"100%",padding:"10px 12px",borderRadius:10,border:"1px dashed "+t.gold+"66",background:t.bg4,color:t.text,fontFamily:"sans-serif",fontSize:12,outline:"none",boxSizing:"border-box",marginBottom:10,cursor:"pointer"}}/>
        {importText&&<p style={{fontSize:12,color:preview?t.text:t.rd}}>{preview?"Nakala / Snapshot: "+preview.date.slice(0,10)+" · "+preview.sales+" mauzo / sales · "+preview.costs+" gharama / costs":"Faili si sahihi / Invalid backup file"}</p>}
        {preview&&<label style={{display:"flex",gap:8,alignItems:"center",fontSize:12,color:t.text,marginBottom:8}}><input type="checkbox" checked={confirmRestore} onChange={e=>setConfirmRestore(e.target.checked)}/> Nimehakiki; badilisha mipangilio / I reviewed; replace supported settings</label>}
        <button onClick={doImport} disabled={!preview||!confirmRestore||busy} style={{width:"100%",background:importText?"linear-gradient(135deg,"+t.gr+",#009940)":t.bg4,color:importText?t.onGold:t.dim2,border:"none",borderRadius:12,padding:13,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:importText?"pointer":"default",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <i className="ti ti-upload"/> Restore / Rejesha
        </button>

        {status&&<p role="status" style={{marginTop:12,padding:"8px 12px",borderRadius:8,background:status.startsWith("✓")?t.gr+"18":t.rd+"18",color:status.startsWith("✓")?t.gr:t.rd,fontFamily:"sans-serif",fontSize:12,fontWeight:700,textAlign:"center"}}>{status}</p>}
      </Card>

      <div style={{background:t.bg4,borderRadius:12,padding:"1rem",marginTop:10,border:"1px solid "+t.border}}>
        <p style={{fontFamily:"sans-serif",fontSize:"11px",fontWeight:700,color:t.gold,marginBottom:6}}>💡 Tip / Kidokezo</p>
        <p style={{fontFamily:"sans-serif",fontSize:"11px",color:t.dim,lineHeight:1.5,margin:0}}>Hifadhi nakala kwa faragha; tumia backup ya Supabase kwa urejeshaji kamili. / Keep the snapshot private; use a Supabase backup for full recovery.</p>
      </div>
    </div>
  );
}

/* ═══ TAB: WAFANYAKAZI & WAKANDARASI / STAFF & CONTRACTORS ═══ */
// ── Barua / Staff Notices — discipline & termination messages sent via WhatsApp (wa.me link; the owner taps Send) ──
const NOTICE_TYPES=[
  {k:"verbal",  db:"verbal",  tag:"ONYO LA MDOMO",           sw:"Onyo la Mdomo",           en:"Verbal warning",      c:"gold"},
  {k:"written", db:"written", tag:"ONYO LA MAANDISHI",       sw:"Onyo la Maandishi",       en:"Written warning",     c:"rd"},
  {k:"final",   db:"written", tag:"ONYO LA MWISHO",          sw:"Onyo la Mwisho",          en:"Final warning",       c:"rd"},
  {k:"hearing", db:"written", tag:"WITO WA KUSIKILIZWA",     sw:"Wito wa Kusikilizwa",     en:"Hearing invitation",  c:"bl"},
  {k:"suspend", db:"written", tag:"KUSIMAMISHWA KAZI",       sw:"Kusimamishwa Kazi",       en:"Suspension",          c:"pu"},
  {k:"terminate",db:"written",tag:"KUSITISHWA AJIRA",        sw:"Kusitisha Ajira",         en:"Termination",         c:"rd"},
];
function waPhone(p){
  let d=String(p||"").replace(/[^0-9]/g,"");
  if(!d) return "";
  if(d.startsWith("00")) d=d.slice(2);
  if(d.startsWith("0")) d="255"+d.slice(1);
  else if(d.length===9&&/^[67]/.test(d)) d="255"+d;
  else if(d.length===10&&/^[2-9]/.test(d)) d="1"+d; // US number typed without country code
  return d.length>=11?d:"";
}
// Which number to message an applicant on: their stated WhatsApp number, else the phone they gave. "no" = no WhatsApp (use SMS).
function appWaNum(r){ const w=String(r.whatsapp||""); if(w==="no") return ""; if(w&&w!=="yes") return waPhone(w)||waPhone(r.phone); return waPhone(r.phone); }
function niceDate(d){ try{ return new Date(d+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}); }catch{ return d; } }
function buildNotice(k,{name,role,reason,date,when,days,paid,payNote}){
  const who="Kwa / To: *"+name+"*"+(role?" ("+role+")":"")+"\nTarehe / Date: "+niceDate(date);
  const why=reason?reason:"…";
  const B={
    verbal:{t:"KUMBUKUMBU YA ONYO LA MDOMO / VERBAL WARNING RECORD",
      sw:"Hii ni kumbukumbu ya onyo la mdomo lililotolewa kwako kuhusu: "+why+".\nTunatarajia mabadiliko ya haraka.",
      en:"This records the verbal warning given to you about: "+why+".\nWe expect immediate improvement."},
    written:{t:"ONYO LA MAANDISHI / WRITTEN WARNING",
      sw:"Unapewa onyo la maandishi kuhusu: "+why+".\nKurudia kosa hili kunaweza kusababisha hatua kali zaidi, ikiwemo onyo la mwisho au kusitishwa kwa ajira.",
      en:"You are given a written warning about: "+why+".\nRepeating this may lead to stronger action, including a final warning or termination of employment."},
    final:{t:"ONYO LA MWISHO / FINAL WARNING",
      sw:"Hili ni onyo lako la MWISHO kuhusu: "+why+".\nKosa jingine linaweza kusababisha kusitishwa kwa ajira yako.",
      en:"This is your FINAL warning about: "+why+".\nAnother offence may result in termination of your employment."},
    hearing:{t:"WITO WA KUSIKILIZWA / HEARING INVITATION",
      sw:"Unaitwa kusikilizwa kuhusu: "+why+".\nSiku na saa: "+(when||"…")+".\nUna haki ya kujieleza na kuja na mfanyakazi mwenzako wa kukusaidia.",
      en:"You are invited to a hearing about: "+why+".\nDate & time: "+(when||"…")+".\nYou have the right to explain your side and bring a co-worker to support you."},
    suspend:{t:"KUSIMAMISHWA KAZI / SUSPENSION",
      sw:"Umesimamishwa kazi kwa siku "+(days||"…")+" kuanzia "+niceDate(date)+" kwa sababu ya: "+why+".\nMshahara wakati wa kusimamishwa: "+(paid?"UTALIPWA":"HAUTALIPWA")+".\nUtajulishwa uamuzi wa mwisho.",
      en:"You are suspended for "+(days||"…")+" day(s) from "+niceDate(date)+" because of: "+why+".\nPay during suspension: "+(paid?"PAID":"UNPAID")+".\nYou will be told the final decision."},
    terminate:{t:"KUSITISHWA KWA AJIRA / TERMINATION OF EMPLOYMENT",
      sw:"Tunasikitika kukujulisha kuwa ajira yako imesitishwa kuanzia "+niceDate(when||date)+" kutokana na: "+why+"."+(payNote?"\nMalipo ya mwisho: "+payNote+".":"")+"\nTafadhali rudisha mali zote za kazi (funguo, sare, n.k.).",
      en:"We regret to inform you that your employment is terminated effective "+niceDate(when||date)+" due to: "+why+"."+(payNote?"\nFinal pay: "+payNote+".":"")+"\nPlease return all work property (keys, uniform, etc.)."},
  }[k];
  return "📋 *"+B.t+"*\nUnyamwezini Jiko La Bibi JJJ\n\n"+who+"\n\n"+B.sw+"\n\n"+B.en+"\n\nTafadhali jibu *NIMEPOKEA* kuthibitisha umepokea. / Please reply *RECEIVED* to confirm.\n\n— Uongozi / Management";
}
function NoticeComposer({s,onClose,onSaved,onRemove,initial="written"}){
  const {t}=useT();
  const inp={width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:12,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:6};
  const [k,setK]=useState(initial);
  const [reason,setReason]=useState("");
  const [date,setDate]=useState(today());
  const [when,setWhen]=useState("");
  const [days,setDays]=useState("");
  const [paid,setPaid]=useState(false);
  const [payNote,setPayNote]=useState("");
  const [phone,setPhone]=useState(s.phone||"");
  const [edit,setEdit]=useState(null);
  const [removeToo,setRemoveToo]=useState(true);
  const [copied,setCopied]=useState(false);
  const nt=NOTICE_TYPES.find(x=>x.k===k);
  const built=buildNotice(k,{name:s.name,role:s.role,reason:reason.trim(),date,when:k==="terminate"?(when||date):when,days,paid,payNote});
  const text=edit!==null?edit:built;
  const num=waPhone(phone);
  const up=fn=>e=>{fn(e.target.value);setEdit(null);};
  const ready=reason.trim().length>0;
  function save(){
    onSaved(s.id,s.name,nt.db,"["+nt.tag+"] "+reason.trim(),date);
    if(k==="terminate"&&removeToo) onRemove(s);
  }
  function send(){
    if(!ready||!num) return;
    save();
    window.open("https://wa.me/"+num+"?text="+encodeURIComponent(text),"_blank");
    onClose();
  }
  function copy(){ try{navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),1800);}catch{} }
  return (
    <div style={{marginTop:8,padding:10,background:t.bg4,borderRadius:10,border:"1px solid "+t.rd+"33"}}>
      <p style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.rd,textTransform:"uppercase",letterSpacing:"0.5px",margin:"0 0 8px"}}>📲 Barua kwa {s.name} / Notice via WhatsApp</p>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5,marginBottom:8}}>
        {NOTICE_TYPES.map(x=>{const col=t[x.c];return <button key={x.k} onClick={()=>{setK(x.k);setEdit(null);}} style={{padding:"7px 4px",borderRadius:8,border:"1.5px solid "+(k===x.k?col:t.border),background:k===x.k?col+"18":"transparent",color:k===x.k?col:t.dim2,fontSize:10,fontWeight:700,cursor:"pointer",lineHeight:1.25}}>{x.sw}<br/><span style={{fontWeight:500}}>{x.en}</span></button>;})}
      </div>
      {k==="terminate"&&<div style={{background:t.gold+"15",border:"1px solid "+t.gold+"55",borderRadius:8,padding:"7px 9px",marginBottom:8,fontFamily:"sans-serif",fontSize:10,color:t.text,lineHeight:1.5}}>⚠️ Kabla ya kusitisha ajira: hakikisha kuna sababu halali na umefuata utaratibu wa haki (onyo, kusikilizwa, notisi, malipo ya mwisho) kulingana na Sheria ya Ajira na Mahusiano Kazini Tanzania. Waulize Afisa Kazi kama huna uhakika. / Before terminating: make sure there is a valid reason and a fair process (warnings, hearing, notice, final pay) under Tanzania's Employment &amp; Labour Relations Act. Ask a labour officer if unsure.</div>}
      <input value={reason} onChange={up(setReason)} placeholder="Sababu / Reason *" style={inp}/>
      <input type="date" value={date} onChange={up(setDate)} style={inp}/>
      {(k==="hearing")&&<input value={when} onChange={up(setWhen)} placeholder="Siku na saa / Date & time (e.g. Ijumaa saa 4 asubuhi)" style={inp}/>}
      {(k==="terminate")&&<><input type="date" value={when||date} onChange={up(setWhen)} style={inp}/><input value={payNote} onChange={up(setPayNote)} placeholder="Malipo ya mwisho / Final pay note (optional)" style={inp}/></>}
      {(k==="suspend")&&<><input type="number" value={days} onChange={up(setDays)} placeholder="Siku / Number of days" style={inp}/><button onClick={()=>{setPaid(p=>!p);setEdit(null);}} style={{width:"100%",marginBottom:6,padding:8,borderRadius:8,border:"1.5px solid "+(paid?t.gr:t.border),background:paid?t.gr+"18":"transparent",color:paid?t.gr:t.dim2,fontSize:11,fontWeight:700,cursor:"pointer"}}>{paid?"✅ Na mshahara / Paid":"❌ Bila mshahara / Unpaid"} (bonyeza kubadili / tap to switch)</button></>}
      <input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Simu ya WhatsApp / WhatsApp number (07xx…)" style={inp}/>
      {!num&&<div style={{fontFamily:"sans-serif",fontSize:10,color:t.rd,marginBottom:6}}>Weka namba sahihi (mfano 0712 345 678). / Enter a valid number (e.g. 0712 345 678).</div>}
      <p style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase",margin:"4px 0 4px"}}>Ujumbe / Message (unaweza kuhariri / editable)</p>
      <textarea value={text} onChange={e=>setEdit(e.target.value)} rows={9} style={{...inp,fontSize:11,lineHeight:1.45,resize:"vertical"}}/>
      {k==="terminate"&&<label style={{display:"flex",alignItems:"center",gap:7,fontFamily:"sans-serif",fontSize:11,color:t.text,marginBottom:8}}><input type="checkbox" checked={removeToo} onChange={e=>setRemoveToo(e.target.checked)}/> Mhamishe kwenye Zamani/Former baada ya kutuma / Move to Former Staff after sending</label>}
      <div style={{display:"flex",gap:6}}>
        <button onClick={send} disabled={!ready||!num} style={{flex:2,background:(!ready||!num)?t.bg4:"#0F7A3F",color:(!ready||!num)?t.dim2:"#fff",border:"none",borderRadius:8,padding:10,fontSize:12,fontWeight:800,cursor:(!ready||!num)?"default":"pointer"}}>📲 Tuma WhatsApp / Send</button>
        <button onClick={copy} style={{flex:1,background:t.bg,color:t.dim,border:"1px solid "+t.border,borderRadius:8,padding:10,fontSize:11,cursor:"pointer"}}>{copied?"✓":"📋 Nakili"}</button>
        <button onClick={onClose} style={{background:t.bg,color:t.dim,border:"1px solid "+t.border,borderRadius:8,padding:"10px 12px",fontSize:12,cursor:"pointer"}}>✕</button>
      </div>
      <p style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,margin:"7px 0 0",lineHeight:1.5}}>Itafungua WhatsApp na ujumbe tayari — bonyeza Send hapo. Rekodi huhifadhiwa kwenye Maonyo. / Opens WhatsApp with the message ready — tap Send there. A record is saved in Warnings history.</p>
    </div>
  );
}
function StaffMemberCard({s, isEditing, form, setForm, onStartEdit, onCancelEdit, onSave, onDelete, onPay, payForm, setPayForm, showPay, setShowPay, myWarnings, onAddWarning, onDeleteWarning, onRemove, onReactivate, isFormer, totalPayroll}) {
  const {t, presenterMode} = useT();
  const isContractor = s.type === "contractor";
  const isSeasonal = s.type === "seasonal";
  const accent = isFormer ? t.dim2 : (isContractor ? t.pu : (isSeasonal ? t.bl : t.gr));
  const inp = {width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box"};
  const setF = k=>e=>setForm(p=>({...p,[k]:e.target.value}));
  const setPF = k=>e=>setPayForm(p=>({...p,[k]:e.target.value}));
  const rateLabel = isContractor ? "Kiwango cha Kazi / Job Rate (TZS)" : "Mshahara wa Mwezi / Monthly Salary (TZS)";
  const periodLabel = isContractor ? "Kazi iliyofanyika / Job done" : (isSeasonal ? "Maelezo / Description" : "Kipindi / Period (e.g. Mwezi wa 6)");
  const [showWarnForm,setShowWarnForm]=useState(false);
  const [showWarnList,setShowWarnList]=useState(false);
  const [showNotice,setShowNotice]=useState(false); // false | notice type key
  const [warnType,setWarnType]=useState("verbal");
  const [warnReason,setWarnReason]=useState("");
  const [warnDate,setWarnDate]=useState(today());

  function submitWarning(){
    if(!warnReason.trim()) return;
    onAddWarning(s.id, s.name, warnType, warnReason.trim(), warnDate);
    setWarnReason("");
    setWarnType("verbal");
    setWarnDate(today());
    setShowWarnForm(false);
    setShowWarnList(true);
  }

  if(isEditing) return (
    <Card glow style={{padding:"1rem",borderLeft:"3px solid "+accent}}>
      <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:accent,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 10px"}}>Hariri / Editing</p>
      <input value={form.name} onChange={setF("name")} placeholder="Jina / Name *" style={{...inp,marginBottom:8}}/>
      <input value={form.role} onChange={setF("role")} placeholder="Kazi / Role (e.g. Mpishi, Fundi Umeme)" style={{...inp,marginBottom:8}}/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:5,marginBottom:8}}>
        <button onClick={()=>setForm(p=>({...p,type:"long_term"}))} style={{padding:8,borderRadius:8,border:"1.5px solid "+(form.type==="long_term"?t.gr:t.border),background:form.type==="long_term"?t.gr+"18":"transparent",color:form.type==="long_term"?t.gr:t.dim2,fontSize:10,fontWeight:700,cursor:"pointer"}}>Kudumu<br/>Long-term</button>
        <button onClick={()=>setForm(p=>({...p,type:"seasonal"}))} style={{padding:8,borderRadius:8,border:"1.5px solid "+(form.type==="seasonal"?t.bl:t.border),background:form.type==="seasonal"?t.bl+"18":"transparent",color:form.type==="seasonal"?t.bl:t.dim2,fontSize:10,fontWeight:700,cursor:"pointer"}}>Msimu<br/>Seasonal</button>
        <button onClick={()=>setForm(p=>({...p,type:"contractor"}))} style={{padding:8,borderRadius:8,border:"1.5px solid "+(form.type==="contractor"?t.pu:t.border),background:form.type==="contractor"?t.pu+"18":"transparent",color:form.type==="contractor"?t.pu:t.dim2,fontSize:10,fontWeight:700,cursor:"pointer"}}>Mkandarasi<br/>Contractor</button>
      </div>
      <input type="number" value={form.monthly_salary} onChange={setF("monthly_salary")} placeholder={rateLabel} style={{...inp,marginBottom:8}}/>
      <input value={form.phone} onChange={setF("phone")} placeholder="Simu / Phone" style={{...inp,marginBottom:8}}/>
      <input value={form.notes} onChange={setF("notes")} placeholder="Maelezo / Notes (optional)" style={{...inp,marginBottom:10}}/>
      <div style={{display:"flex",gap:8}}>
        <button onClick={onSave} disabled={!form.name.trim()} style={{flex:2,background:!form.name.trim()?t.bg4:"linear-gradient(135deg,"+t.gr+",#009940)",color:!form.name.trim()?t.dim2:t.onGr,border:"none",borderRadius:10,padding:11,fontSize:13,fontWeight:700,cursor:!form.name.trim()?"default":"pointer"}}>Hifadhi / Save</button>
        <button onClick={onCancelEdit} style={{flex:1,background:t.bg4,color:t.dim,border:"none",borderRadius:10,padding:11,fontSize:13,cursor:"pointer"}}>Funga</button>
      </div>
    </Card>
  );

  return (
    <Card style={{padding:"12px 14px",borderLeft:"3px solid "+accent,opacity:isFormer?0.7:1}}>
      <div style={{display:"flex",alignItems:"flex-start",gap:10}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            <div style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:700,color:t.text}}>{s.name}</div>
            {isFormer && <span style={{fontSize:9,background:tintC(t.dim2,.15),color:t.dim2,padding:"1px 7px",borderRadius:5,fontWeight:700,textTransform:"uppercase"}}>Zamani</span>}
            {myWarnings.length>0 && <button onClick={()=>setShowWarnList(!showWarnList)} style={{fontSize:9,background:t.rd+"18",color:t.rd,padding:"1px 7px",borderRadius:5,fontWeight:700,border:"1px solid "+t.rd+"40",cursor:"pointer"}}>⚠️ {myWarnings.length}</button>}
          </div>
          <div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,marginTop:2}}>{s.role||"—"}{s.phone?" · "+s.phone:""}</div>
          {s.monthly_salary>0 && !isFormer && <div style={{fontFamily:"sans-serif",fontSize:12,color:accent,marginTop:3,fontWeight:700}}>{presenterMode?(totalPayroll?Math.round(s.monthly_salary/totalPayroll*100):0)+"% ya jumla":fmt(s.monthly_salary)}{!presenterMode&&(!isContractor&&!isSeasonal?"/mwezi":isContractor?" /kazi":"")}</div>}
          {s.notes && <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,marginTop:3,fontStyle:"italic"}}>{s.notes}</div>}

          {showWarnList && myWarnings.length>0 && <div style={{marginTop:8,padding:10,background:t.rd+"08",borderRadius:8,border:"1px solid "+t.rd+"22"}}>
            <p style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.rd,textTransform:"uppercase",letterSpacing:"0.5px",margin:"0 0 6px"}}>Maonyo / Warnings History</p>
            {myWarnings.map(w=>(
              <div key={w.id} style={{display:"flex",alignItems:"flex-start",gap:6,padding:"5px 0",borderBottom:"1px solid "+t.rd+"15"}}>
                {(()=>{const m=String(w.reason||"").match(/^\[([^\]]+)\]\s*/);const lbl=m?m[1]:(w.type==="written"?"MAANDISHI":"MDOMO");return <span style={{fontSize:9,fontWeight:700,color:w.type==="written"?t.rd:t.gold,background:(w.type==="written"?t.rd:t.gold)+"18",padding:"1px 6px",borderRadius:4,flexShrink:0,marginTop:1}}>{lbl}</span>;})()}
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontFamily:"sans-serif",fontSize:11,color:t.text}}>{String(w.reason||"").replace(/^\[[^\]]+\]\s*/,"")}</div>
                  <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,marginTop:1}}>{w.warning_date}</div>
                </div>
                <button onClick={()=>onDeleteWarning(w.id)} style={{background:"none",border:"none",color:t.dim2,fontSize:12,cursor:"pointer",padding:0,flexShrink:0}}>✕</button>
              </div>
            ))}
          </div>}

          {showWarnForm && <div style={{marginTop:8,padding:10,background:t.bg4,borderRadius:8}}>
            <div style={{display:"flex",gap:6,marginBottom:6}}>
              <button onClick={()=>setWarnType("verbal")} style={{flex:1,padding:7,borderRadius:8,border:"1.5px solid "+(warnType==="verbal"?t.gold:t.border),background:warnType==="verbal"?t.gold+"18":"transparent",color:warnType==="verbal"?t.gold:t.dim2,fontSize:11,fontWeight:700,cursor:"pointer"}}>Onyo la Mdomo</button>
              <button onClick={()=>setWarnType("written")} style={{flex:1,padding:7,borderRadius:8,border:"1.5px solid "+(warnType==="written"?t.rd:t.border),background:warnType==="written"?t.rd+"18":"transparent",color:warnType==="written"?t.rd:t.dim2,fontSize:11,fontWeight:700,cursor:"pointer"}}>Onyo la Maandishi</button>
            </div>
            <input value={warnReason} onChange={e=>setWarnReason(e.target.value)} placeholder="Sababu / Reason for warning *" style={{...inp,marginBottom:6,fontSize:12}}/>
            <input type="date" value={warnDate} onChange={e=>setWarnDate(e.target.value)} style={{...inp,marginBottom:8,fontSize:12}}/>
            <div style={{display:"flex",gap:6}}>
              <button onClick={submitWarning} disabled={!warnReason.trim()} style={{flex:1,background:!warnReason.trim()?t.bg4:t.rd,color:!warnReason.trim()?t.dim2:"#fff",border:"none",borderRadius:8,padding:9,fontSize:12,fontWeight:700,cursor:!warnReason.trim()?"default":"pointer"}}>Hifadhi Onyo</button>
              <button onClick={()=>setShowWarnForm(false)} style={{background:t.bg4,color:t.dim,border:"none",borderRadius:8,padding:"9px 12px",fontSize:12,cursor:"pointer"}}>✕</button>
            </div>
          </div>}

          {showNotice && !isFormer && <NoticeComposer key={showNotice} initial={showNotice} s={s} onClose={()=>setShowNotice(false)} onSaved={(...a)=>{onAddWarning(...a);setShowWarnList(true);}} onRemove={onRemove}/>}

          {showPay===s.id && <div style={{marginTop:8,padding:10,background:t.bg4,borderRadius:8}}>
            <input type="number" value={payForm.amount} onChange={setPF("amount")} placeholder="Kiasi / Amount (TZS)" style={{...inp,marginBottom:6,fontSize:12}}/>
            <input value={payForm.period} onChange={setPF("period")} placeholder={periodLabel} style={{...inp,marginBottom:6,fontSize:12}}/>
            <input type="date" value={payForm.date} onChange={setPF("date")} style={{...inp,marginBottom:8,fontSize:12}}/>
            <div style={{display:"flex",gap:6}}>
              <button onClick={()=>onPay(s)} disabled={!payForm.amount} style={{flex:1,background:!payForm.amount?t.bg4:t.gr,color:!payForm.amount?t.dim2:t.onGr,border:"none",borderRadius:8,padding:9,fontSize:12,fontWeight:700,cursor:!payForm.amount?"default":"pointer"}}>Lipa / Pay</button>
              <button onClick={()=>setShowPay(null)} style={{background:t.bg4,color:t.dim,border:"none",borderRadius:8,padding:"9px 12px",fontSize:12,cursor:"pointer"}}>✕</button>
            </div>
          </div>}
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:4,flexShrink:0}}>
          {!isFormer && <>
            <button onClick={()=>{setPayForm({amount:String(s.monthly_salary||""),date:today(),period:""});setShowPay(showPay===s.id?null:s.id);}} style={{background:t.gold+"20",color:t.gold,border:"1px solid "+t.gold+"55",borderRadius:7,padding:"5px 10px",fontSize:11,fontWeight:700,cursor:"pointer"}}>💰 Lipa</button>
            <button onClick={()=>onStartEdit(s)} style={{background:t.bl+"15",color:t.bl,border:"1px solid "+t.bl+"40",borderRadius:7,padding:"4px 10px",fontSize:10,cursor:"pointer"}}>✏️ Hariri</button>
            <button onClick={()=>setShowWarnForm(!showWarnForm)} style={{background:t.rd+"15",color:t.rd,border:"1px solid "+t.rd+"40",borderRadius:7,padding:"4px 10px",fontSize:10,cursor:"pointer"}}>⚠️ Onyo</button>
            <button onClick={()=>setShowNotice(v=>v?false:"written")} style={{background:"#0F7A3F22",color:t.waInk,border:"1px solid #0F7A3F88",borderRadius:7,padding:"4px 10px",fontSize:10,fontWeight:700,cursor:"pointer"}}>📲 Barua</button>
            <button onClick={()=>setShowNotice("terminate")} style={{background:t.rd,color:t.onRd,border:"none",borderRadius:7,padding:"5px 10px",fontSize:10,fontWeight:700,cursor:"pointer"}}>🛑 Kusitisha<br/><span style={{fontWeight:500,fontSize:8}}>Terminate</span></button>
            <button onClick={()=>onDelete(s)} style={{background:tintC(t.dim2,.15),color:t.dim2,border:"1px solid "+tintC(t.dim2,.4),borderRadius:7,padding:"4px 10px",fontSize:10,cursor:"pointer"}}>🚪 Toa</button>
          </>}
          {isFormer && <button onClick={()=>onReactivate(s)} style={{background:t.gr+"15",color:t.gr,border:"1px solid "+t.gr+"40",borderRadius:7,padding:"5px 10px",fontSize:10,fontWeight:700,cursor:"pointer"}}>↩️ Rejesha</button>}
        </div>
      </div>
    </Card>
  );
}

// Jiko La Bibi JJJ shield — marks every management screen
function ShieldBanner({sw,en}){
  const {t}=useT();
  return (
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12,padding:"8px 12px",background:t.bg2||"transparent",border:"1px solid "+t.border,borderRadius:12}}>
      <img src="/shield-sm.webp" alt="" width={36} height={40} style={{objectFit:"contain",flexShrink:0}} onError={e=>{e.target.style.display="none";}}/>
      <div style={{minWidth:0}}>
        <div style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:700,color:t.gold,lineHeight:1.2}}>{sw}</div>
        <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,letterSpacing:"0.5px"}}>{en} · Jiko La Bibi JJJ</div>
      </div>
    </div>
  );
}

function WafanyakaziTab() {
  const {t, presenterMode} = useT();
  const {staff, addStaff, updateStaff, deleteStaff, payStaff, reactivateStaff, warnings, addWarning, deleteWarning} = useAdmin();
  const [showAdd,setShowAdd]=useState(false);
  const [editingId,setEditingId]=useState(null);
  const [showPay,setShowPay]=useState(null);
  const [showFormer,setShowFormer]=useState(false);
  const [form,setForm]=useState({name:"",role:"",type:"long_term",monthly_salary:"",phone:"",notes:""});
  const [payForm,setPayForm]=useState({amount:"",date:today(),period:""});
  const setF=k=>e=>setForm(p=>({...p,[k]:e.target.value}));

  const longTerm = staff.filter(s => s.type === "long_term" && s.active !== false);
  const seasonal = staff.filter(s => s.type === "seasonal" && s.active !== false);
  const contractors = staff.filter(s => s.type === "contractor" && s.active !== false);
  const formerStaff = staff.filter(s => s.active === false);
  const totalPayroll = longTerm.reduce((s,m)=>s+(Number(m.monthly_salary)||0), 0);

  const totalWarnings = warnings.length;
  const writtenWarnings = warnings.filter(w=>w.type==="written").length;

  function warningsFor(staffId){ return warnings.filter(w=>w.staff_id===staffId); }

  function startAdd(){
    setForm({name:"",role:"",type:"long_term",monthly_salary:"",phone:"",notes:""});
    setEditingId(null);
    setShowAdd(true);
  }
  function startEdit(s){
    setForm({name:s.name||"",role:s.role||"",type:s.type||"long_term",monthly_salary:String(s.monthly_salary||""),phone:s.phone||"",notes:s.notes||""});
    setEditingId(s.id);
    setShowAdd(false);
  }
  function cancelEdit(){setEditingId(null);}
  async function saveStaff(){
    if(!form.name.trim()) return;
    const payload = {...form, monthly_salary: parseInt(form.monthly_salary)||0};
    if(editingId){
      await updateStaff(editingId, payload);
      setEditingId(null);
    } else {
      await addStaff(payload);
      setShowAdd(false);
    }
  }
  async function doPay(member){
    if(!payForm.amount) return;
    await payStaff(member, payForm.amount, payForm.date, payForm.period);
    setPayForm({amount:"",date:today(),period:""});
    setShowPay(null);
  }
  function delMember(s){
    if(confirm("Toa "+s.name+" — atahamishwa kwenye Zamani/Former. Historia yote (maonyo, malipo) itabaki. / Remove "+s.name+"? They'll move to Former Staff — all history (warnings, payments) stays."))
      deleteStaff(s.id);
  }
  function doReactivate(s){
    if(confirm("Rejesha "+s.name+" kama mfanyakazi hai? / Restore "+s.name+" as active staff?"))
      reactivateStaff(s.id);
  }
  const inp = {width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box"};
  const cardProps = {form,setForm,onStartEdit:startEdit,onCancelEdit:cancelEdit,onSave:saveStaff,onDelete:delMember,onPay:doPay,payForm,setPayForm,showPay,setShowPay,onAddWarning:addWarning,onDeleteWarning:deleteWarning,onRemove:m=>deleteStaff(m.id),totalPayroll};

  return (
    <div style={{padding:"1rem"}}>
      <ShieldBanner sw="Usimamizi wa Waajiriwa" en="Staff management"/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
        <Chip label="Kudumu / Long-term" value={String(longTerm.length)} color={t.gold} icon="👥"/>
        <Chip label="Msimu / Seasonal" value={String(seasonal.length)} color={t.gr} icon="👥"/>
        <Chip label="Wakandarasi / Contractors" value={String(contractors.length)} color={t.bl} icon="👥"/>
        <Chip label="Walioondoka / Former" value={String(formerStaff.length)} color={t.pu} icon="👥"/>
      </div>
      {!presenterMode&&<div style={{padding:10,marginBottom:8,border:"1px solid "+t.border,borderRadius:9,fontSize:12,color:t.text}}><b>Mishahara ya kudumu kwa mwezi / Long-term monthly salary rates: {fmt(totalPayroll)}</b><p style={{fontSize:11,color:t.dim,margin:"4px 0 0"}}>Si malipo yaliyorekodiwa. Angalia Malipo kwa kiasi kilicholipwa na Imebaki. / Not recorded pay. See Payroll for paid and remaining amounts.</p></div>}
      {totalWarnings>0 && <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
        <Chip label="Maonyo Yote / Total Warnings" value={totalWarnings} color={t.gold} icon="⚠️"/>
        <Chip label="Maandishi / Written" value={writtenWarnings} color={t.rd} icon="📝"/>
      </div>}

      <button onClick={startAdd} style={{width:"100%",background:"linear-gradient(135deg,"+t.gold+",#8a6008)",color:t.onGold,border:"none",borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:"pointer",marginBottom:8,boxShadow:"0 4px 16px "+t.gold+"44"}}>
        + Ongeza Mfanyakazi au Mkandarasi / Add Staff or Contractor
      </button>

      <a href="/ajira.html" target="_blank" rel="noopener" style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,width:"100%",background:t.bl+"12",color:t.bl,border:"1.5px solid "+t.bl+"44",borderRadius:12,padding:12,fontFamily:"sans-serif",fontSize:13,fontWeight:700,cursor:"pointer",marginBottom:10,textDecoration:"none",boxSizing:"border-box"}}>
        📋 Ajira Digital — Mikataba na Sera / Contracts &amp; Policies
      </a>

      {showAdd && <Card glow style={{padding:"1rem"}}>
        <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.gold,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 10px"}}>New / Mpya</p>
        <input value={form.name} onChange={setF("name")} placeholder="Jina / Name *" style={{...inp,marginBottom:8}}/>
        <input value={form.role} onChange={setF("role")} placeholder="Kazi / Role (e.g. Mpishi, Fundi Umeme, Maji)" style={{...inp,marginBottom:8}}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:5,marginBottom:8}}>
          <button onClick={()=>setForm(p=>({...p,type:"long_term"}))} style={{padding:8,borderRadius:8,border:"1.5px solid "+(form.type==="long_term"?t.gr:t.border),background:form.type==="long_term"?t.gr+"18":"transparent",color:form.type==="long_term"?t.gr:t.dim2,fontSize:10,fontWeight:700,cursor:"pointer"}}>Kudumu<br/>Long-term</button>
          <button onClick={()=>setForm(p=>({...p,type:"seasonal"}))} style={{padding:8,borderRadius:8,border:"1.5px solid "+(form.type==="seasonal"?t.bl:t.border),background:form.type==="seasonal"?t.bl+"18":"transparent",color:form.type==="seasonal"?t.bl:t.dim2,fontSize:10,fontWeight:700,cursor:"pointer"}}>Msimu<br/>Seasonal</button>
          <button onClick={()=>setForm(p=>({...p,type:"contractor"}))} style={{padding:8,borderRadius:8,border:"1.5px solid "+(form.type==="contractor"?t.pu:t.border),background:form.type==="contractor"?t.pu+"18":"transparent",color:form.type==="contractor"?t.pu:t.dim2,fontSize:10,fontWeight:700,cursor:"pointer"}}>Mkandarasi<br/>Contractor</button>
        </div>
        <input type="number" value={form.monthly_salary} onChange={setF("monthly_salary")} placeholder={form.type==="contractor"?"Kiwango cha Kazi / Job Rate (TZS)":"Mshahara wa Mwezi / Monthly Salary (TZS)"} style={{...inp,marginBottom:8}}/>
        <input value={form.phone} onChange={setF("phone")} placeholder="Simu / Phone" style={{...inp,marginBottom:8}}/>
        <input value={form.notes} onChange={setF("notes")} placeholder="Maelezo / Notes (e.g. specialty, payment terms)" style={{...inp,marginBottom:10}}/>
        <div style={{display:"flex",gap:8}}>
          <button onClick={saveStaff} disabled={!form.name.trim()} style={{flex:2,background:!form.name.trim()?t.bg4:"linear-gradient(135deg,"+t.gr+",#009940)",color:!form.name.trim()?t.dim2:t.onGr,border:"none",borderRadius:10,padding:11,fontSize:13,fontWeight:700,cursor:!form.name.trim()?"default":"pointer"}}>Hifadhi / Save</button>
          <button onClick={()=>{setShowAdd(false);}} style={{flex:1,background:t.bg4,color:t.dim,border:"none",borderRadius:10,padding:11,fontSize:13,cursor:"pointer"}}>Funga</button>
        </div>
      </Card>}

      {longTerm.length > 0 && <>
        <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.gr,textTransform:"uppercase",letterSpacing:"1.5px",margin:"14px 0 8px"}}>🟢 Wa Kudumu / Long-term ({longTerm.length})</p>
        {longTerm.map(s => <StaffMemberCard key={s.id} s={s} isEditing={editingId===s.id} myWarnings={warningsFor(s.id)} {...cardProps}/>)}
      </>}

      {seasonal.length > 0 && <>
        <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.bl,textTransform:"uppercase",letterSpacing:"1.5px",margin:"14px 0 8px"}}>🔵 Wa Msimu / Seasonal ({seasonal.length})</p>
        {seasonal.map(s => <StaffMemberCard key={s.id} s={s} isEditing={editingId===s.id} myWarnings={warningsFor(s.id)} {...cardProps}/>)}
      </>}

      {contractors.length > 0 && <>
        <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.pu,textTransform:"uppercase",letterSpacing:"1.5px",margin:"14px 0 8px"}}>🟣 Wakandarasi / Contractors ({contractors.length})</p>
        {contractors.map(s => <StaffMemberCard key={s.id} s={s} isEditing={editingId===s.id} myWarnings={warningsFor(s.id)} {...cardProps}/>)}
      </>}

      {staff.length===0 && !showAdd && <p style={{textAlign:"center",color:t.dim2,fontFamily:"sans-serif",fontSize:13,padding:"2rem 0"}}>Hakuna mfanyakazi bado. / No staff yet. Tap + above to add.</p>}

      {formerStaff.length > 0 && <div style={{marginTop:18}}>
        <button onClick={()=>setShowFormer(!showFormer)} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",background:t.bg4,border:"1px solid "+t.border,borderRadius:12,padding:"11px 14px",cursor:"pointer"}}>
          <span style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.dim,textTransform:"uppercase",letterSpacing:"1px"}}>⚪ Zamani / Former Staff ({formerStaff.length})</span>
          <i className={"ti ti-chevron-"+(showFormer?"up":"down")} style={{color:t.dim2}}/>
        </button>
        {showFormer && <div style={{marginTop:8}}>
          {formerStaff.map(s => <StaffMemberCard key={s.id} s={s} isEditing={false} isFormer myWarnings={warningsFor(s.id)} onReactivate={doReactivate} {...cardProps}/>)}
        </div>}
      </div>}
    </div>
  );
}

function welcomeMsg(name,role){
  const first=(name||"").trim().split(/\s+/)[0]||name; const r=(role||"mfanyakazi").split("/")[0].trim();
  return "Hongera *"+first+"*! 🎉\n\nUmechaguliwa kufanya kazi Unyamwezini Jiko La Bibi JJJ kama *"+r+"*. Tafadhali wasiliana nasi kuthibitisha siku ya kuanza.\n\n— — —\nCongratulations *"+first+"*! You have been selected to work at Unyamwezini Jiko La Bibi JJJ as *"+r+"*. Please contact us to confirm your start date.\n\n— Uongozi / Management";
}
function findStaffMatch(staff,name,phone){
  const n=String(name||"").trim().toLowerCase(), p=waPhone(phone);
  return (staff||[]).find(x=>(p&&waPhone(x.phone)===p)||(n&&String(x.name||"").trim().toLowerCase()===n));
}
// Shown instead of "Add to staff" when a matching staff record already exists — never a dead end:
// a FORMER employee can be re-hired in one tap, and a different person with the same name/phone can still be added.
function StaffMatchNote({ex,onAddNew}){
  const {t}=useT();
  const {reactivateStaff}=useAdmin();
  const former=ex.active===false;
  return (
    <div style={{flex:"1 1 100%",marginTop:6}}>
      <div style={{fontFamily:"sans-serif",fontSize:10,color:former?t.gold:t.gr,fontWeight:700,lineHeight:1.5}}>
        {former?"⚠️ Yupo kwenye Waajiriwa kama wa ZAMANI (Former) — hayuko kazini sasa. / Listed as a FORMER employee — not active.":"✓ Yupo kwenye Waajiriwa na yuko kazini. / Already in Staff and active."}
      </div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6}}>
        {former&&<button onClick={()=>reactivateStaff(ex.id)} style={{flex:"1 1 150px",background:t.gr,color:t.onGr,border:"none",borderRadius:8,padding:"9px 8px",fontSize:11,fontWeight:800,cursor:"pointer"}}>↩️ Rejesha kazini / Re-hire</button>}
        <button onClick={onAddNew} style={{flex:"1 1 150px",background:"none",color:t.dim,border:"1px solid "+t.border,borderRadius:8,padding:"9px 8px",fontSize:10,fontWeight:700,cursor:"pointer"}}>➕ Ni mtu mwingine? Ongeza mpya<br/><span style={{fontWeight:500,fontSize:9}}>Different person? Add as new</span></button>
      </div>
    </div>
  );
}
// Add a person (from a signed contract or an applicant) to the Waajiriwa/Staff list, optionally with a WhatsApp welcome
function HirePanel({person,onSave,onClose}){
  const {t}=useT();
  const inp={width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:12,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:6};
  const [name,setName]=useState(person.name||"");
  const [role,setRole]=useState(person.role||"");
  const [salary,setSalary]=useState(String(person.salary||"").replace(/[^0-9]/g,""));
  const [type,setType]=useState(person.type||"seasonal");
  const [phone,setPhone]=useState(person.phone||"");
  const [welcome,setWelcome]=useState(false);
  const TY=[["long_term","Kudumu","Long-term",t.gr],["seasonal","Msimu","Seasonal",t.bl],["contractor","Mkandarasi","Contractor",t.pu]];
  const num=waPhone(phone);
  function save(){
    if(!name.trim()) return;
    onSave({name:name.trim(),role:role.trim(),type,monthly_salary:salary,phone:phone.trim(),notes:person.notes||""}, welcome&&num?{num,text:welcomeMsg(name,role)}:null);
  }
  return (
    <div style={{marginTop:8,padding:10,background:t.bg4,borderRadius:10,border:"1px solid "+t.gr+"55"}}>
      <p style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.gr,textTransform:"uppercase",margin:"0 0 8px"}}>➕ Weka kwa Waajiriwa / Add to Staff</p>
      <input value={name} onChange={e=>setName(e.target.value)} placeholder="Jina / Name *" style={inp}/>
      <input value={role} onChange={e=>setRole(e.target.value)} placeholder="Kazi / Role (e.g. Mpishi, Mhudumu)" style={inp}/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:5,marginBottom:6}}>
        {TY.map(([k,sw,en,col])=><button key={k} onClick={()=>setType(k)} style={{padding:7,borderRadius:8,border:"1.5px solid "+(type===k?col:t.border),background:type===k?col+"18":"transparent",color:type===k?col:t.dim2,fontSize:10,fontWeight:700,cursor:"pointer"}}>{sw}<br/>{en}</button>)}
      </div>
      <input type="number" value={salary} onChange={e=>setSalary(e.target.value)} placeholder={type==="contractor"?"Kiwango cha Kazi / Job rate (TZS)":"Mshahara / Salary (TZS)"} style={inp}/>
      <input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Simu / Phone" style={inp}/>
      <label style={{display:"flex",alignItems:"center",gap:7,fontFamily:"sans-serif",fontSize:11,color:t.text,marginBottom:8}}><input type="checkbox" checked={welcome} onChange={e=>setWelcome(e.target.checked)} disabled={!num}/> Tuma ujumbe wa "Karibu kazini" WhatsApp / Send a WhatsApp welcome {!num&&<span style={{color:t.rd}}>(weka simu)</span>}</label>
      <div style={{display:"flex",gap:6}}>
        <button onClick={save} disabled={!name.trim()} style={{flex:1,background:!name.trim()?t.bg:t.gr,color:!name.trim()?t.dim2:t.onGr,border:"none",borderRadius:8,padding:10,fontSize:12,fontWeight:800,cursor:"pointer"}}>Hifadhi / Save</button>
        <button onClick={onClose} style={{background:t.bg,color:t.dim,border:"1px solid "+t.border,borderRadius:8,padding:"10px 12px",fontSize:12,cursor:"pointer"}}>✕</button>
      </div>
    </div>
  );
}
// Save a "not now" reply to the Waombaji list so it syncs and is not lost
async function logNotNow(name,phone,roleLabel,note){
  try{
    const {supabase}=await Promise.resolve(SUPA); if(!supabase) return;
    const now=new Date().toISOString(); const p=waPhone(phone)||phone;
    const {data}=await supabase.from("job_applicants").select("id").eq("phone",phone).limit(1);
    if(data&&data.length) await supabase.from("job_applicants").update({status:"not_now",contacted_at:now}).eq("id",data[0].id);
    else await supabase.from("job_applicants").insert({name,phone:phone||p,role_wanted:roleLabel||"",status:"not_now",contacted_at:now,staff_note:note||""});
  }catch(e){ console.warn("logNotNow failed",e); }
}
/* ═══ TAB: WAOMBAJI / JOB APPLICANTS — short intros from the Ajira page; reply via WhatsApp ═══ */
const APP_STATUS={
  new:      {sw:"Mpya",          en:"New",        c:"gold", icon:"🆕"},
  interview:{sw:"Mahojiano",     en:"Interview",  c:"gr",   icon:"✅"},
  not_now:  {sw:"Si Sasa",       en:"Not now",    c:"dim2", icon:"⏳"},
  hired:    {sw:"Ameajiriwa",    en:"Hired",      c:"bl",   icon:"🎉"},
};
function applicantMsg(kind,a,when,place){
  const first=(a.name||"").trim().split(/\s+/)[0]||a.name;
  const role=(a.role_wanted||"kazi").split("/")[0].trim();
  if(kind==="interview") return "Habari *"+first+"*,\n\nAsante kwa kuomba kazi ya *"+role+"* Unyamwezini Jiko La Bibi JJJ. Tungependa kukuona kwa mahojiano:\n📅 "+(when||"…")+"\n📍 "+(place||"Goba Njia Nne")+"\n\nTafadhali jibu *NDIYO* kuthibitisha, au tuambie wakati mwingine unaofaa.\n\n— — —\nHello *"+first+"*,\n\nThank you for applying for the *"+role+"* position at Unyamwezini Jiko La Bibi JJJ. We would like to meet you for an interview:\n📅 "+(when||"…")+"\n📍 "+(place||"Goba Njia Nne")+"\n\nPlease reply *YES* to confirm, or tell us another time that suits you.\n\n— Uongozi / Management";
  return "Habari *"+first+"*,\n\nAsante kwa kuomba kazi ya *"+role+"* Unyamwezini Jiko La Bibi JJJ. Kwa sasa hatuna nafasi inayokufaa, lakini tumehifadhi tataarifa zako na tutakutafuta nafasi ikipatikana. Tunakutakia kila la heri.\n\n— — —\nHello *"+first+"*,\n\nThank you for applying for the *"+role+"* position at Unyamwezini Jiko La Bibi JJJ. We have no suitable opening right now, but we have saved your details and will contact you if one comes up. We wish you all the best.\n\n— Uongozi / Management";
}
function etStamp(ts){ try{ return new Date(ts).toLocaleString("en-US",{timeZone:BIZ_TZ,month:"short",day:"numeric"})+" · "+dualTime(ts); }catch{ return ts||""; } }
const JOB_ROLES=["Mpishi / Cook","Mhudumu / Waitress","Usafi wa Jumla / General Housekeeping","Mtafuta Wateja na Mpelekaji / Customer Finder & Delivery"]; // must match the list in public/ajira.html
function ApplicantsTab({onCount}) {
  const {t} = useT();
  const {staff,addStaff}=useAdmin();
  const [hire,setHire]=useState(null);
  const [rows,setRows]=useState([]);
  const [loading,setLoading]=useState(true);
  const [err,setErr]=useState("");
  const [filter,setFilter]=useState("new");
  const [fitOnly,setFitOnly]=useState(false);  // show only "good fit" applicants
  const [eduMin,setEduMin]=useState(0);        // minimum education level (0 = any)
  const [salMax,setSalMax]=useState(0);        // maximum desired monthly salary in TZS (0 = any)
  const [roleF,setRoleF]=useState("");         // job wanted ("" = any)
  const [studyF,setStudyF]=useState("");       // field of study ("" = any)
  const [probF,setProbF]=useState("");         // 60-day probation answer ("" = any)
  const [salMin,setSalMin]=useState(0);        // minimum desired salary (0 = any)
  const [open,setOpen]=useState(null);       // {id,kind}
  const [when,setWhen]=useState("");
  const [place,setPlace]=useState("Goba Njia Nne");
  const [edit,setEdit]=useState(null);
  const inp={width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:12,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:6};

  async function load(){
    try{
      const {supabase}=await Promise.resolve(SUPA);
      if(!supabase){setLoading(false);return;}
      const {data,error}=await supabase.from("job_applicants").select("*").order("created_at",{ascending:false}).limit(300);
      if(error){ setErr(error.message||"error"); } else { setErr(""); setRows(data||[]); }
    }catch(e){ setErr(String(e.message||e)); }
    setLoading(false);
  }
  useEffect(()=>{load();},[]);
  useEffect(()=>{ if(onCount) onCount(rows.filter(r=>r.status==="new").length); },[rows]);

  // Hiring ON/OFF switch (site_flags.hiring_open) — controls the footer link + the Omba Kazi form
  const [hiring,setHiring]=useState(null);   // null = unknown/not set up
  const [hiringBusy,setHiringBusy]=useState(false);
  const [hiringErr,setHiringErr]=useState("");
  const [openRoles,setOpenRoles]=useState(null);   // null = every position open
  const [rolesSetup,setRolesSetup]=useState(true); // false = migration_open_roles.sql not run yet
  const [rolesBusy,setRolesBusy]=useState(false);
  useEffect(()=>{ (async()=>{ try{
    const {supabase}=await Promise.resolve(SUPA); if(!supabase) return;
    let q=await supabase.from("site_flags").select("hiring_open,open_roles").eq("id","main").maybeSingle();
    if(q.error){ setRolesSetup(false); q=await supabase.from("site_flags").select("hiring_open").eq("id","main").maybeSingle(); }
    const {data,error}=q;
    if(!error && data){ setHiring(!!data.hiring_open); if(Array.isArray(data.open_roles)) setOpenRoles(data.open_roles); } else if(error) setHiringErr(error.message||"error");
  }catch(e){ setHiringErr(String(e.message||e)); } })(); },[]);
  async function saveRoles(list){
    if(rolesBusy) return; setRolesBusy(true); setHiringErr("");
    try{
      const {supabase}=await Promise.resolve(SUPA);
      const {error}=await supabase.from("site_flags").upsert({id:"main",open_roles:list,updated_at:new Date().toISOString()});
      if(error) setHiringErr(error.message||"error"); else setOpenRoles(list);
    }catch(e){ setHiringErr(String(e.message||e)); }
    setRolesBusy(false);
  }
  function toggleRole(r){
    const cur=openRoles||JOB_ROLES;
    saveRoles(cur.includes(r)?cur.filter(x=>x!==r):JOB_ROLES.filter(x=>x===r||cur.includes(x)));
  }
  async function toggleHiring(){
    if(hiring===null||hiringBusy) return;
    const next=!hiring; setHiringBusy(true); setHiringErr("");
    try{
      const {supabase}=await Promise.resolve(SUPA);
      const {error}=await supabase.from("site_flags").upsert({id:"main",hiring_open:next,updated_at:new Date().toISOString()});
      if(error) setHiringErr(error.message||"error"); else setHiring(next);
    }catch(e){ setHiringErr(String(e.message||e)); }
    setHiringBusy(false);
  }

  async function patch(id,fields){
    setRows(prev=>prev.map(r=>r.id===id?{...r,...fields}:r));
    try{ const {supabase}=await Promise.resolve(SUPA); if(supabase) await supabase.from("job_applicants").update(fields).eq("id",id); }catch(e){ console.warn("Applicant update failed",e); }
  }
  async function remove(r){
    if(!confirm("Futa ombi la "+r.name+"? / Delete "+r.name+"'s application?")) return;
    setRows(prev=>prev.filter(x=>x.id!==r.id));
    try{ const {supabase}=await Promise.resolve(SUPA); if(supabase) await supabase.from("job_applicants").delete().eq("id",r.id); }catch(e){}
  }
  function startCompose(r,kind){ setOpen({id:r.id,kind}); setWhen(""); setEdit(null); }
  function send(r){
    const sms=r.whatsapp==="no"; const num=sms?waPhone(r.phone):appWaNum(r); if(!num) return;
    const kind=open.kind; const text=edit!==null?edit:applicantMsg(kind,r,when,place);
    if(kind==="interview") patch(r.id,{status:"interview",interview_at:when,contacted_at:new Date().toISOString()});
    else patch(r.id,{status:"not_now",contacted_at:new Date().toISOString()});
    window.open(sms?("sms:+"+num+"?body="+encodeURIComponent(text)):("https://wa.me/"+num+"?text="+encodeURIComponent(text)),"_blank");
    setOpen(null);
  }

  const counts={}; Object.keys(APP_STATUS).forEach(k=>{counts[k]=rows.filter(r=>r.status===k).length;});
  // Good fit = knows Goba Njia Nne and can reach it daily (and is 18+ when age is given)
  const fitRank=r=>{ const k=String(r.knows_location||""); const a=parseInt(r.age,10); if(a&&a<18) return 0; return k.startsWith("Ndiyo")?2:k.startsWith("Nafahamu")?1:0; };
  const fitCount=rows.filter(r=>(filter==="all"||r.status===filter)&&fitRank(r)===2).length;
  // Education level as a number so "Form 4 and above" works; salary as a plain number of TZS
  const eduRank=r=>{ const e=String(r.education||"").toLowerCase(); if(!e) return -1; return e.startsWith("shahada")?5:e.startsWith("stashahada")?4:(e.startsWith("cheti")||e.startsWith("kidato cha sita"))?3:e.startsWith("kidato cha nne")?2:e.startsWith("elimu ya msingi")?1:0; };
  const probKey=r=>{ const v=String(r.probation_ok||""); return v.startsWith("Ndiyo")?"yes":v.startsWith("Hapana")?"no":v.startsWith("Naomba")?"talk":""; };
  const salNum=r=>{ const n=parseInt(String(r.salary_wanted||"").replace(/[^\d]/g,""),10); return n>0?n:null; };
  const roleOf=r=>String(r.role_wanted||"");
  const passes=r=>(filter==="all"||r.status===filter)&&(!fitOnly||fitRank(r)===2)
    &&(!eduMin||eduRank(r)>=eduMin)&&(!salMax||(salNum(r)!==null&&salNum(r)<=salMax))&&(!roleF||roleOf(r).startsWith(roleF)||(roleF==="Mtafuta"&&roleOf(r).startsWith("Mpokea")))&&(!salMin||(salNum(r)!==null&&salNum(r)>=salMin))&&(!studyF||String(r.study_field||"").startsWith(studyF))&&(!probF||probKey(r)===probF);
  const shown=rows.filter(passes)
    .map((r,i)=>({r,i})).sort((a,b)=>(salMax||salMin)?((salNum(a.r)-salNum(b.r))||(a.i-b.i)):((fitRank(b.r)-fitRank(a.r))||(a.i-b.i))).map(x=>x.r);   // cheapest first when a salary limit is set; otherwise best fits first, newest first as before

  return (
    <div style={{padding:"1rem"}}>
      <ShieldBanner sw="Usimamizi wa Waombaji" en="Applicant management"/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:10}}>
        <Chip label="Wapya / New" value={counts.new} color={t.gold} icon="🆕"/>
        <Chip label="Mahojiano" value={counts.interview} color={t.gr} icon="✅"/>
        <Chip label="Wote / All" value={rows.length} color={t.bl} icon="🙋"/>
      </div>
      <Card style={{padding:"12px 14px",marginBottom:10,borderLeft:"3px solid "+(hiring===false?t.rd:t.gr)}}>
        {hiring===null?(
          <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:0,lineHeight:1.6}}>⚙️ Swichi ya kupokea maombi bado haijaundwa. Endesha <b>migration_hiring_switch.sql</b> kwenye Supabase mara moja. / The hiring switch is not set up yet — run <b>migration_hiring_switch.sql</b> once in Supabase.{hiringErr&&<><br/><span style={{fontSize:10}}>{hiringErr}</span></>}</p>
        ):(
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:700,color:hiring?t.gr:t.rd}}>{hiring?"🟢 Tunapokea maombi / Hiring is ON":"🔴 Hatupokei maombi / Hiring is OFF"}</div>
              <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim,marginTop:3,lineHeight:1.5}}>{hiring?"Kiungo cha \"Tunaajiri\" kinaonekana kwenye tovuti, na fomu ya Omba Kazi iko wazi. / The footer link shows and the form is open.":"Kiungo kimefichwa, na fomu inasema hatupokei maombi. / Link hidden; the form says we are not hiring."}</div>
              {hiringErr&&<div style={{fontFamily:"sans-serif",fontSize:10,color:t.rd,marginTop:3}}>{hiringErr}</div>}
            </div>
            <button onClick={toggleHiring} disabled={hiringBusy} style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,padding:"9px 12px",borderRadius:10,cursor:"pointer",border:"1px solid "+(hiring?t.rd:t.gr),background:(hiring?t.rd:t.gr)+"22",color:hiring?t.rd:t.gr,flexShrink:0,opacity:hiringBusy?0.5:1}}>{hiring?"Zima / Turn OFF":"Washa / Turn ON"}</button>
          </div>
        )}
      </Card>
      {hiring!==null&&<Card fold={"ap-open"} style={{padding:"12px 14px",marginBottom:10}}>
        <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:6}}>🎯 NAFASI ZILIZO WAZI / OPEN POSITIONS</div>
        {!rolesSetup?<p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:0,lineHeight:1.6}}>⚙️ Endesha <b>migration_open_roles.sql</b> kwenye Supabase mara moja ili uchague nafasi. / Run <b>migration_open_roles.sql</b> once in Supabase to choose positions.</p>:<>
          <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim2,margin:"0 0 8px",lineHeight:1.5}}>Washa tu kazi unayohitaji sasa. Waombaji wataona nafasi zilizowashwa tu. / Switch on only the jobs you need now. Applicants see only the ones that are on.</p>
          {JOB_ROLES.map(r=>{ const on=(openRoles||JOB_ROLES).includes(r); return (
            <button key={r} type="button" disabled={rolesBusy} onClick={()=>toggleRole(r)} style={{display:"flex",alignItems:"center",gap:10,width:"100%",textAlign:"left",padding:"11px 12px",marginBottom:6,borderRadius:10,cursor:"pointer",border:"1px solid "+(on?t.gr:t.border),background:on?t.gr+"18":"transparent",color:t.text,fontFamily:"sans-serif",fontSize:13,fontWeight:700,opacity:rolesBusy?0.6:1}}>
              <span style={{fontSize:18}}>{on?"🟢":"⚪"}</span><span style={{flex:1}}>{r}</span><span style={{fontSize:11,color:on?t.gr:t.dim2}}>{on?"Wazi / Open":"Imefungwa / Closed"}</span>
            </button>); })}
          {openRoles&&openRoles.length===0&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,margin:"4px 0 0",lineHeight:1.5}}>Hakuna nafasi iliyowashwa — fomu inasema hatupokei maombi. / No position is on — the form says we are not hiring.</p>}
        </>}
      </Card>}
      <a href="/ajira" target="_blank" rel="noopener" style={{display:"flex",alignItems:"center",justifyContent:"center",minHeight:40,textAlign:"center",fontFamily:"sans-serif",fontSize:11,color:t.dim,marginBottom:10,textDecoration:"underline"}}>Kiungo cha waombaji: jikolabibijjj.com/ajira (kichupo cha 🙋 Omba Kazi) / Applicant link</a>
      {(()=>{ const sc={}; rows.forEach(r=>{ const k=(r.source||"").split(":")[0].split(" / ")[0].trim()||"Haijulikani"; sc[k]=(sc[k]||0)+1; }); const ent=Object.entries(sc).sort((a,b)=>b[1]-a[1]); if(rows.length===0) return null; const mx=ent[0][1];
        return <Card fold={"ap-where"} foldDef={false} style={{padding:"12px 14px",marginBottom:10}}>
          <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8}}>📣 WANATOKA WAPI? / WHERE THEY FIND US</div>
          {ent.map(([k,n])=>(<div key={k} style={{marginBottom:6}}>
            <div style={{display:"flex",justifyContent:"space-between",fontFamily:"sans-serif",fontSize:11,color:t.text}}><span style={{overflowWrap:"anywhere"}}>{k}</span><b>{n}</b></div>
            <div style={{height:5,borderRadius:3,background:t.bg4,marginTop:3}}><div style={{height:5,borderRadius:3,background:t.gold,width:Math.round(n/mx*100)+"%"}}/></div>
          </div>))}
        </Card>; })()}
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:12}}>
        {[["new","🆕 Wapya"],["interview","✅ Mahojiano"],["not_now","⏳ Si Sasa"],["hired","🎉 Ameajiriwa"],["all","Wote"]].map(([k,l])=>(
          <button key={k} onClick={()=>setFilter(k)} style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,padding:"6px 11px",borderRadius:99,cursor:"pointer",border:"1px solid "+(filter===k?t.gold:t.border),background:filter===k?t.gold+"22":"transparent",color:filter===k?t.gold:t.dim2}}>{l}{k!=="all"&&counts[k]?" ("+counts[k]+")":""}</button>
        ))}
        <button onClick={()=>setFitOnly(v=>!v)} style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,padding:"6px 11px",borderRadius:99,cursor:"pointer",border:"1px solid "+(fitOnly?t.gr:t.border),background:fitOnly?t.gr+"22":"transparent",color:fitOnly?t.gr:t.dim2}}>✅ Wanafaa / Good fit ({fitCount})</button>
      </div>
      <Card fold={"ap-filter"} style={{padding:"10px 12px",marginBottom:12}}>
        <div style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,letterSpacing:"1.5px",color:t.gold,marginBottom:8}}>🔎 CHUJA / FILTER</div>
        {(()=>{ const sel={width:"100%",fontFamily:"sans-serif",fontSize:12,padding:"8px 6px",borderRadius:8,border:"1px solid "+t.border,background:t.bg4,color:t.text,boxSizing:"border-box"}; const lab={fontFamily:"sans-serif",fontSize:10,color:t.dim2,fontWeight:700,margin:"0 0 3px"};
          return <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,alignItems:"end"}}>
            <div style={{gridColumn:"1 / -1"}}><div style={lab}>Kazi / Job</div>
              <select value={roleF} onChange={e=>setRoleF(e.target.value)} style={sel}>
                <option value="">Zote / Any</option><option value="Mpishi">Mpishi / Cook</option><option value="Mhudumu">Mhudumu / Waitress</option><option value="Usafi">Usafi wa Jumla / Housekeeping</option><option value="Mtafuta">Mtafuta Wateja na Mpelekaji / Customer finder &amp; delivery</option>
              </select></div>
            <div><div style={lab}>Elimu / Education</div>
              <select value={eduMin} onChange={e=>setEduMin(+e.target.value)} style={sel}>
                <option value={0}>Yoyote / Any</option><option value={2}>Kidato cha 4+ / Form 4+</option><option value={3}>Kidato cha 6 / Cheti+</option><option value={4}>Stashahada+ / Diploma+</option><option value={5}>Shahada / Degree</option>
              </select></div>
            <div><div style={lab}>Chini / Min salary</div>
              <select value={salMin} onChange={e=>setSalMin(+e.target.value)} style={sel}>
                <option value={0}>Yoyote / Any</option><option value={100000}>TZS 100,000+</option><option value={200000}>TZS 200,000+</option><option value={300000}>TZS 300,000+</option><option value={500000}>TZS 500,000+</option>
              </select></div>
            <div><div style={lab}>Juu / Max salary</div>
              <select value={salMax} onChange={e=>setSalMax(+e.target.value)} style={sel}>
                <option value={0}>Yoyote / Any</option><option value={150000}>TZS 150,000</option><option value={200000}>TZS 200,000</option><option value={250000}>TZS 250,000</option><option value={300000}>TZS 300,000</option><option value={400000}>TZS 400,000</option><option value={500000}>TZS 500,000</option><option value={800000}>TZS 800,000</option><option value={1000000}>TZS 1,000,000</option>
              </select></div>
            <div style={{gridColumn:"1 / -1"}}><div style={lab}>Taaluma / Field of study</div>
              <select value={studyF} onChange={e=>setStudyF(e.target.value)} style={sel}>
                <option value="">Zote / Any</option><option value="Upishi">Upishi na Hoteli / Culinary &amp; Hotel</option><option value="Utalii">Utalii na Ukarimu / Tourism &amp; Hospitality</option><option value="Biashara">Biashara na Uhasibu / Business &amp; Accounting</option><option value="Mauzo">Mauzo na Huduma kwa Wateja / Sales &amp; Customer Service</option><option value="Afya">Afya na Usafi / Health &amp; Hygiene</option><option value="Ufundi">Ufundi (VETA) / Technical trade</option><option value="Ualimu">Ualimu / Teaching</option><option value="TEHAMA">TEHAMA / IT</option><option value="Nyingine">Nyingine / Other</option><option value="Hakuna">Hakuna maalum / None</option>
              </select></div>
            <div style={{gridColumn:"1 / -1"}}><div style={lab}>Majaribio siku 60 / 60-day probation</div>
              <select value={probF} onChange={e=>setProbF(e.target.value)} style={sel}>
                <option value="">Zote / Any</option><option value="yes">✅ Wamekubali / Accepted</option><option value="talk">💬 Wanataka kujadili / Want to discuss</option><option value="no">❌ Hawakubali / Declined</option>
              </select></div>
          </div>; })()}
        {(eduMin>0||salMax>0||salMin>0||roleF||studyF||probF)&&<div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:8,gap:8}}>
          <span style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim2}}>{shown.length} wanaofaa / match{(eduMin>0||salMax>0||salMin>0||studyF||probF)?" · bila tataarifa hawaonekani / those who left it blank are hidden":""}</span>
          <button onClick={()=>{setEduMin(0);setSalMax(0);setSalMin(0);setRoleF("");setStudyF("");setProbF("");}} style={{fontFamily:"sans-serif",fontSize:10,fontWeight:700,padding:"5px 10px",borderRadius:99,cursor:"pointer",border:"1px solid "+t.border,background:"transparent",color:t.dim2}}>✕ Futa / Clear</button>
        </div>}
      </Card>
      {loading&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,textAlign:"center"}}>Inapakia… / Loading…</p>}
      {err&&<Card style={{padding:"1rem",marginBottom:10}}><p style={{fontFamily:"sans-serif",fontSize:12,color:t.rd,margin:0,lineHeight:1.6}}>⚠️ Jedwali la waombaji bado halijaundwa. Endesha <b>migration_job_applicants.sql</b> kwenye Supabase SQL editor mara moja. / The applicants table is not set up yet — run <b>migration_job_applicants.sql</b> once in the Supabase SQL editor.<br/><span style={{color:t.dim2,fontSize:10}}>{err}</span></p></Card>}
      {!loading&&!err&&shown.length===0&&<p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim2,textAlign:"center",padding:"1.5rem 0"}}>Hakuna waombaji hapa bado. / No applicants here yet.</p>}
      {shown.map(r=>{
        const st=APP_STATUS[r.status]||APP_STATUS.new; const col=t[st.c]; const noWa=r.whatsapp==="no"; const num=noWa?waPhone(r.phone):appWaNum(r); const isOpen=open&&open.id===r.id;
        const msg=isOpen?(edit!==null?edit:applicantMsg(open.kind,r,when,place)):"";
        return (
        <Card key={r.id} style={{padding:"12px 14px",marginBottom:10,borderLeft:"3px solid "+col}}>
          <div style={{display:"flex",alignItems:"flex-start",gap:8}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontFamily:"Georgia,serif",fontSize:15,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>{r.name}</div>
              <div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,marginTop:2}}>{r.role_wanted||"—"}</div>
              <div style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,marginTop:1}}>📞 {r.phone||"—"}{r.area?" · 📍 Anaishi: "+r.area:""}</div>
              {(r.age||r.gender||r.knows_location)&&(()=>{const k=r.knows_location||""; const kc=k.startsWith("Ndiyo")?t.gr:k.startsWith("Nafahamu")?t.gold:k?t.rd:t.dim; const kt=k.startsWith("Ndiyo")?"✅ Anajua Goba, anaweza kufika / Knows Goba, can reach daily":k.startsWith("Nafahamu")?"⚠️ Anajua Goba lakini ni mbali / Knows Goba but far":k?"❌ Hajui Goba Njia Nne / Doesn't know our location":"";
                return <div style={{fontFamily:"sans-serif",fontSize:11,marginTop:4,lineHeight:1.5}}>
                  <span style={{color:t.text,fontWeight:700}}>👤 {r.age?r.age+" yrs":"—"}{r.gender?" · "+r.gender.split(" / ")[0]:""}</span>
                  {kt&&<div style={{color:kc,fontWeight:700,fontSize:10,marginTop:2}}>{kt}</div>}
                </div>;})()}
              {(r.education||salNum(r))&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.text,fontWeight:700,marginTop:3,lineHeight:1.5}}>{r.education?"🎓 "+r.education:""}{r.education&&salNum(r)?" · ":""}{salNum(r)?"💰 TZS "+salNum(r).toLocaleString("en-US")+"/mwezi":""}</div>}
              {(r.study_field||r.probation_ok)&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.text,fontWeight:700,marginTop:3,lineHeight:1.5}}>{r.study_field?"📚 "+r.study_field:""}{r.study_field&&r.probation_ok?" · ":""}{r.probation_ok&&(()=>{const k=probKey(r); return <span style={{color:k==="yes"?t.gr:k==="no"?t.rd:t.gold}}>{k==="yes"?"✅ Majaribio siku 60: anakubali / accepts 60-day probation":k==="no"?"❌ Hakubali majaribio ya siku 60 / declines 60-day probation":"💬 Anataka kujadili majaribio ya siku 60 / wants to discuss probation"}</span>;})()}</div>}
              {noWa&&<div style={{fontFamily:"sans-serif",fontSize:10,color:t.rd,marginTop:2,fontWeight:700}}>📵 Hana WhatsApp — tumia SMS / No WhatsApp — use SMS</div>}
              {r.whatsapp&&r.whatsapp!=="yes"&&r.whatsapp!=="no"&&<div style={{fontFamily:"sans-serif",fontSize:10,color:t.waInk,marginTop:2,fontWeight:700}}>💬 WhatsApp ni namba nyingine: {r.whatsapp}</div>}
            </div>
            <div style={{textAlign:"right",flexShrink:0}}>
              <span style={{fontSize:9,fontWeight:800,color:col,background:col+"18",padding:"2px 8px",borderRadius:5,textTransform:"uppercase"}}>{st.icon} {st.sw}</span>
              <div style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2,marginTop:4}}>{etStamp(r.created_at)}</div>
            </div>
          </div>
          {r.source&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.gold,fontWeight:700,marginTop:6}}>📣 Alitupata / Found us: <span style={{color:t.text,fontWeight:600}}>{r.source}</span></div>}
          {(r.experience||r.available_from||r.message)&&<div style={{marginTop:8,padding:"8px 10px",background:t.bg4,borderRadius:8,fontFamily:"sans-serif",fontSize:11,color:t.text,lineHeight:1.55}}>
            {r.experience&&<div><b>Uzoefu / Experience:</b> {r.experience}</div>}
            {r.available_from&&<div><b>Kuanza / Start:</b> {r.available_from}</div>}
            {r.message&&<div><b>Ujumbe / Why:</b> {r.message}</div>}
          </div>}
          {r.status==="interview"&&r.interview_at&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.gr,marginTop:6,fontWeight:700}}>📅 {r.interview_at}{r.contacted_at?" · alitumiwa / sent "+etStamp(r.contacted_at):""}</div>}
          {r.status==="not_now"&&r.contacted_at&&<div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,marginTop:6}}>Alijibiwa / Replied {etStamp(r.contacted_at)}</div>}

          {isOpen&&<div style={{marginTop:8,padding:10,background:t.bg4,borderRadius:10,border:"1px solid "+(open.kind==="interview"?t.gr:t.dim2)+"55"}}>
            <p style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase",margin:"0 0 6px"}}>{open.kind==="interview"?"📅 Ujumbe wa Mahojiano / Interview invite":"⏳ Ujumbe wa Si Sasa / Not-now reply"}</p>
            {open.kind==="interview"&&<><input value={when} onChange={e=>{setWhen(e.target.value);setEdit(null);}} placeholder="Siku na saa / Day & time (e.g. Ijumaa 21 Nov saa 5 asubuhi) *" style={inp}/><input value={place} onChange={e=>{setPlace(e.target.value);setEdit(null);}} placeholder="Mahali / Place" style={inp}/></>}
            <textarea value={msg} onChange={e=>setEdit(e.target.value)} rows={8} style={{...inp,fontSize:11,lineHeight:1.45,resize:"vertical"}}/>
            {!num&&<div style={{fontFamily:"sans-serif",fontSize:10,color:t.rd,marginBottom:6}}>Namba ya simu si sahihi — hariri au piga simu. / Phone number looks invalid.</div>}
            <div style={{display:"flex",gap:6}}>
              <button onClick={()=>send(r)} disabled={!num||(open.kind==="interview"&&!when.trim())} style={{flex:1,background:(!num||(open.kind==="interview"&&!when.trim()))?t.bg:"#0F7A3F",color:(!num||(open.kind==="interview"&&!when.trim()))?t.dim2:"#fff",border:"none",borderRadius:8,padding:10,fontSize:12,fontWeight:800,cursor:"pointer"}}>{noWa?"📲 Tuma SMS / Send SMS":"📲 Tuma WhatsApp / Send"}</button>
              <button onClick={()=>setOpen(null)} style={{background:t.bg,color:t.dim,border:"1px solid "+t.border,borderRadius:8,padding:"10px 12px",fontSize:12,cursor:"pointer"}}>✕</button>
            </div>
          </div>}

          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:10}}>
            <button onClick={()=>startCompose(r,"interview")} style={{flex:"1 1 120px",background:t.gr+"18",color:t.gr,border:"1px solid "+t.gr+"55",borderRadius:8,padding:"8px 6px",fontSize:11,fontWeight:700,cursor:"pointer"}}>✅ Mahojiano<br/><span style={{fontWeight:500,fontSize:9}}>Yes, interview</span></button>
            <button onClick={()=>startCompose(r,"not_now")} style={{flex:"1 1 120px",background:tintC(t.dim2,.15),color:t.dim,border:"1px solid "+tintC(t.dim2,.4),borderRadius:8,padding:"8px 6px",fontSize:11,fontWeight:700,cursor:"pointer"}}>⏳ Si Sasa<br/><span style={{fontWeight:500,fontSize:9}}>No, not now</span></button>
          </div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6,alignItems:"center"}}>
            {r.phone&&<a href={"tel:"+r.phone.replace(/[^0-9+]/g,"")} style={{fontFamily:"sans-serif",fontSize:10,color:t.bl,border:"1px solid "+t.bl+"40",borderRadius:7,padding:"5px 10px",textDecoration:"none",fontWeight:700}}>📞 Piga / Call</a>}
            {num&&!noWa&&<a href={"https://wa.me/"+num} target="_blank" rel="noopener" style={{fontFamily:"sans-serif",fontSize:10,color:t.waInk,border:"1px solid #0F7A3F88",borderRadius:7,padding:"5px 10px",textDecoration:"none",fontWeight:700}}>💬 Chat</a>}
            {num&&noWa&&<a href={"sms:+"+num} style={{fontFamily:"sans-serif",fontSize:10,color:t.bl,border:"1px solid "+t.bl+"40",borderRadius:7,padding:"5px 10px",textDecoration:"none",fontWeight:700}}>✉️ SMS</a>}
            {r.phone&&<button onClick={()=>patch(r.id,{whatsapp:noWa?"yes":"no"})} style={{fontFamily:"sans-serif",fontSize:10,color:t.dim,border:"1px solid "+t.border,borderRadius:7,padding:"5px 10px",background:"transparent",cursor:"pointer",fontWeight:700}}>{noWa?"✅ Ina WhatsApp":"📵 Hana WhatsApp"}</button>}
            <select value={r.status} onChange={e=>patch(r.id,{status:e.target.value})} style={{fontFamily:"sans-serif",fontSize:10,padding:"5px 6px",borderRadius:7,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor}}>
              {Object.entries(APP_STATUS).map(([k,v])=><option key={k} value={k}>{v.icon} {v.sw}</option>)}
            </select>
            <button onClick={()=>remove(r)} style={{marginLeft:"auto",background:"none",border:"none",color:t.dim2,fontSize:11,cursor:"pointer"}}>🗑</button>
          </div>
          {(r.status==="hired"||r.status==="interview")&&(()=>{const ex=findStaffMatch(staff,r.name,r.phone);return ex?<div style={{display:"flex"}}><StaffMatchNote ex={ex} onAddNew={()=>setHire(hire===r.id?null:r.id)}/></div>:<button onClick={()=>setHire(hire===r.id?null:r.id)} style={{marginTop:8,width:"100%",background:t.gr+"18",color:t.gr,border:"1px solid "+t.gr+"55",borderRadius:8,padding:"8px",fontSize:11,fontWeight:700,cursor:"pointer"}}>🎉 Ameajiriwa → ➕ Weka kwa Waajiriwa / Add to Staff</button>;})()}
          {hire===r.id&&<HirePanel person={{name:r.name,phone:r.phone,role:(r.role_wanted||"").split("/")[0].trim(),type:"long_term"}} onClose={()=>setHire(null)} onSave={(m,w)=>{addStaff(m);patch(r.id,{status:"hired"});setHire(null);if(w) window.open("https://wa.me/"+w.num+"?text="+encodeURIComponent(w.text),"_blank");}}/>}
        </Card>);
      })}
    </div>
  );
}

/* ═══ TAB: AJIRA RECORDS (owner oversight of signed contracts) ═══ */
function AjiraTab() {
  const {t} = useT();
  const {staff,addStaff}=useAdmin();
  const [panel,setPanel]=useState(null);   // {id,kind:'hire'|'notnow'}
  const [nnText,setNnText]=useState(null);
  const [nnPhone,setNnPhone]=useState("");
  const [replied,setReplied]=useState({}); // phone -> true (not-now already sent)
  const [archived,setArchived]=useState({}); // contract id -> true (hidden from the main list)
  const [archReady,setArchReady]=useState(false); // true once the 'archived' column exists in Supabase
  const [showArch,setShowArch]=useState(false);
  const [archMsg,setArchMsg]=useState("");
  const [records,setRecords]=useState([]);
  const [loading,setLoading]=useState(true);
  const typeLabels = { muda_mfupi:"📄 Muda Mfupi", kudumu:"📜 Kudumu", sera:"📕 Sera", ubia:"🤝 Ushirikiano", wadau:"📋 Wadau Waanzilishi" };

  useEffect(()=>{
    async function loadContracts(){
      try {
        const {supabase} = await Promise.resolve(SUPA);
        if(!supabase){setLoading(false);return;}
        const {data} = await supabase.from("signed_contracts")
          .select("id,doc_type,employee_name,employee_phone,signed_at,form_data")
          .order("signed_at",{ascending:false}).limit(200);
        setRecords(data||[]);
        try{ const {data:ar,error:ae}=await supabase.from("signed_contracts").select("id").eq("archived",true); if(!ae){ const m={}; (ar||[]).forEach(a=>{m[a.id]=true;}); setArchived(m); setArchReady(true);} }catch{}
        try{ const {data:ap}=await supabase.from("job_applicants").select("phone,status").eq("status","not_now"); const m={}; (ap||[]).forEach(a=>{const k=waPhone(a.phone)||a.phone; m[k]=true;}); setReplied(m); }catch{}
      } catch(e){ console.warn("Contracts load failed:",e); }
      setLoading(false);
    }
    loadContracts();
  },[]);

  async function viewRecord(id){
    try {
      const {supabase} = await Promise.resolve(SUPA);
      const {data} = await supabase.from("signed_contracts").select("*").eq("id",id).single();
      if(!data) return;
      const r = data;
      const w = window.open("","_blank");
      const fields = Object.entries(r.form_data||{}).map(([k,v])=>"<tr><td style='font-weight:bold;padding:5px 12px 5px 0;color:#555;font-size:12px;text-transform:uppercase'>"+k+"</td><td style='padding:5px 0'>"+(v||"—")+"</td></tr>").join("");
      w.document.write("<!DOCTYPE html><html><head><meta charset='UTF-8'><title>"+r.employee_name+"</title><style>body{font-family:Arial;max-width:700px;margin:0 auto;padding:30px;color:#0B1F45;position:relative}body::before{content:'UNYAMWEZINI JIKO LA BIBI JJJ';position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-35deg);font-size:46px;font-weight:900;font-family:Georgia,serif;color:rgba(184,134,11,0.10);white-space:nowrap;pointer-events:none;z-index:0;letter-spacing:2px}h1,h2,table,img,p{position:relative;z-index:1}h1{font-family:Georgia;font-size:18px;text-align:center}h2{font-size:14px;color:#B8860B;border-bottom:2px solid #B8860B;padding-bottom:4px;margin-top:24px}table{width:100%;border-collapse:collapse}img.sig{max-width:280px;border:1px solid #ddd;border-radius:8px;display:block;margin-top:6px}.confid{margin-top:24px;padding-top:10px;border-top:1px solid #ddd;font-size:10px;color:#888;font-style:italic;text-align:center}@media print{button{display:none}}</style></head><body><h1>UNYAMWEZINI JIKO LA BIBI JJJ</h1><p style='text-align:center;font-size:11px;color:#777'>Mkataba uliosainiwa / Signed contract</p><h2>Aina: "+(r.doc_type)+"</h2><h2>Tataarifa</h2><table>"+fields+"</table><h2>Sahihi ya Mfanyakazi</h2>"+(r.employee_signature?"<img class='sig' src='"+r.employee_signature+"'>":"<p>—</p>")+"<h2>Sahihi ya Mwajiri</h2>"+(r.employer_signature?"<img class='sig' src='"+r.employer_signature+"'>":"<p>—</p>")+"<p style='margin-top:18px;font-size:12px;color:#777'>Ilisainiwa: "+new Date(r.signed_at).toLocaleString("en-US",{timeZone:BIZ_TZ,hour12:false})+" (ET)</p><p class='confid'>Hati ya Siri ya Unyamwezini Jiko La Bibi JJJ \u2014 Hairuhusiwi kunakili au kutumia bila idhini.</p><button onclick='window.print()' style='margin-top:20px;padding:12px 24px;background:#B8860B;color:#fff;border:none;border-radius:10px;font-weight:bold;cursor:pointer'>🖨️ Print / PDF</button></body></html>");
      w.document.close();
    } catch(e){ alert("Error: "+e.message); }
  }

  async function setArch(ids,val){
    if(!archReady){ setArchMsg("Endesha migration_archive_contracts.sql kwenye Supabase mara moja ili kuhifadhi kumbukumbu. / Run migration_archive_contracts.sql in Supabase once to enable Archive."); return; }
    setArchMsg("");
    setArchived(prev=>{const n={...prev}; ids.forEach(i=>{ if(val) n[i]=true; else delete n[i]; }); return n;});
    try{ const {supabase}=await Promise.resolve(SUPA); await supabase.from("signed_contracts").update({archived:val}).in("id",ids); }catch(e){ console.warn("archive failed",e); }
  }
  async function delContract(r){
    if(!confirm("FUTA KABISA mkataba wa "+r.employee_name+"? Hili haliwezi kurudishwa. (Kama unataka kuuficha tu, tumia Hifadhi/Archive.) / PERMANENTLY delete "+r.employee_name+"'s contract? This cannot be undone. (To just hide it, use Archive.)")) return;
    setRecords(prev=>prev.filter(x=>x.id!==r.id));
    try{ const {supabase}=await Promise.resolve(SUPA); await supabase.from("signed_contracts").delete().eq("id",r.id); }catch(e){ console.warn("delete failed",e); }
  }
  const archCount=records.filter(r=>archived[r.id]).length;
  const visibleRecords=records.filter(r=>showArch?!!archived[r.id]:!archived[r.id]);
  const repliedIds=visibleRecords.filter(r=>!!replied[waPhone(r.employee_phone)||r.employee_phone]&&!findStaffMatch(staff,r.employee_name,r.employee_phone)).map(r=>r.id);
  const counts = {
    total: records.length,
    kudumu: records.filter(r=>r.doc_type==="kudumu").length,
    ubia: records.filter(r=>r.doc_type==="ubia").length,
  };

  return (
    <div style={{padding:"1rem"}}>
      <ShieldBanner sw="Mikataba ya Ajira" en="Employment contracts"/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:10}}>
        <Chip label="Mikataba Yote" value={counts.total} color={t.gold} icon="📋"/>
        <Chip label="Ya Kudumu" value={counts.kudumu} color={t.gr} icon="📜"/>
        <Chip label="Ushirikiano" value={counts.ubia} color={t.pu} icon="🤝"/>
      </div>

      <a href="/ajira" target="_blank" rel="noopener" style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,width:"100%",background:"linear-gradient(135deg,"+t.gold+",#8a6008)",color:t.onGold,border:"none",borderRadius:12,padding:13,fontFamily:"sans-serif",fontSize:14,fontWeight:700,cursor:"pointer",marginBottom:12,textDecoration:"none",boxSizing:"border-box",boxShadow:"0 4px 16px "+t.gold+"44"}}>
        ✍️ Fungua Ajira Digital / Open Signing App
      </a>

      <Card style={{padding:"1rem"}}>
        <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:"0 0 10px"}}>Mikataba Iliyosainiwa / Signed Contracts{showArch?" — 📥 Zilizohifadhiwa / Archived":""}</p>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
          {!showArch&&repliedIds.length>0&&<button onClick={()=>setArch(repliedIds,true)} style={{background:tintC(t.dim2,.15),color:t.dim,border:"1px solid "+tintC(t.dim2,.4),borderRadius:8,padding:"7px 10px",fontSize:10,fontWeight:700,cursor:"pointer"}}>📥 Hifadhi zote za ⏳ Si Sasa ({repliedIds.length}) / Archive all replied</button>}
          <button onClick={()=>setShowArch(v=>!v)} style={{background:"none",color:t.dim,border:"1px solid "+t.border,borderRadius:8,padding:"7px 10px",fontSize:10,fontWeight:700,cursor:"pointer"}}>{showArch?"← Rudi kwenye orodha / Back to list":"📥 Zilizohifadhiwa / Archived ("+archCount+")"}</button>
        </div>
        {archMsg&&<p style={{fontFamily:"sans-serif",fontSize:10,color:t.rd,lineHeight:1.5,margin:"0 0 10px"}}>⚠️ {archMsg}</p>}
        {!loading&&showArch&&visibleRecords.length===0&&<p style={{textAlign:"center",color:t.dim2,fontSize:12,padding:"1rem 0"}}>Hakuna zilizohifadhiwa. / Nothing archived.</p>}
        {loading && <p style={{textAlign:"center",color:t.dim2,fontSize:12,padding:"1rem 0"}}>Inapakia... / Loading...</p>}
        {!loading && records.length===0 && <p style={{textAlign:"center",color:t.dim2,fontSize:12,padding:"1rem 0"}}>Hakuna mikataba bado / No signed contracts yet</p>}
        {visibleRecords.map((r,i)=>{
          const fd=r.form_data||{}; const canHire=r.doc_type==="muda_mfupi"||r.doc_type==="kudumu";
          const ex=canHire?findStaffMatch(staff,r.employee_name,r.employee_phone):null;
          const roleTxt=fd.wadhifa||fd.kazi||"";
          const isRep=!!replied[waPhone(r.employee_phone)||r.employee_phone];
          const open=panel&&panel.id===r.id?panel.kind:null;
          const nnBuilt=applicantMsg("not_now",{name:r.employee_name,role_wanted:roleTxt||"kazi"});
          const nnMsg=nnText!==null?nnText:nnBuilt; const nnNum=waPhone(nnPhone||r.employee_phone);
          return (
          <div key={r.id} style={{padding:"10px 12px",background:i%2===0?t.bg4:"transparent",borderRadius:8,marginBottom:3}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <span style={{fontSize:18}}>{(typeLabels[r.doc_type]||"📄").split(" ")[0]}</span>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.text,overflowWrap:"anywhere"}}>{r.employee_name}{ex&&<span style={{marginLeft:6,fontSize:9,fontWeight:800,color:t.gr,background:t.gr+"18",padding:"1px 6px",borderRadius:4}}>✓ WAAJIRIWA{ex.active===false?" (Zamani)":""}</span>}{isRep&&!ex&&<span style={{marginLeft:6,fontSize:9,fontWeight:800,color:t.dim,background:tintC(t.dim2,.15),padding:"1px 6px",borderRadius:4}}>⏳ SI SASA</span>}</div>
                <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>{typeLabels[r.doc_type]||r.doc_type} · {new Date(r.signed_at).toLocaleDateString("en-US",{timeZone:BIZ_TZ})}{r.employee_phone?" · "+r.employee_phone:""}</div>
              </div>
              <button onClick={()=>viewRecord(r.id)} style={{background:t.bl+"15",border:"1px solid "+t.bl+"40",color:t.bl,borderRadius:7,padding:"5px 11px",fontSize:11,fontWeight:700,cursor:"pointer",flexShrink:0}}>Angalia</button>
            </div>
            {canHire&&<div style={{display:"flex",gap:6,marginTop:8,flexWrap:"wrap"}}>
              {!ex&&<button onClick={()=>setPanel(open==="hire"?null:{id:r.id,kind:"hire"})} style={{flex:"1 1 130px",background:t.gr+"18",color:t.gr,border:"1px solid "+t.gr+"55",borderRadius:8,padding:"7px 6px",fontSize:10,fontWeight:700,cursor:"pointer"}}>➕ Waajiriwa<br/><span style={{fontWeight:500,fontSize:8}}>Add to staff</span></button>}
              {!ex&&<button onClick={()=>{setNnText(null);setNnPhone(r.employee_phone||"");setPanel(open==="notnow"?null:{id:r.id,kind:"notnow"});}} style={{flex:"1 1 130px",background:tintC(t.dim2,.15),color:t.dim,border:"1px solid "+tintC(t.dim2,.4),borderRadius:8,padding:"7px 6px",fontSize:10,fontWeight:700,cursor:"pointer"}}>⏳ Si Sasa<br/><span style={{fontWeight:500,fontSize:8}}>Not needed now</span></button>}
              {ex&&<StaffMatchNote ex={ex} onAddNew={()=>setPanel(open==="hire"?null:{id:r.id,kind:"hire"})}/>}
            </div>}
            <div style={{display:"flex",gap:8,marginTop:8,justifyContent:"flex-end",alignItems:"center"}}>
              <button onClick={()=>setArch([r.id],!archived[r.id])} style={{background:"none",border:"1px solid "+t.border,color:t.dim,borderRadius:7,padding:"4px 10px",fontSize:10,fontWeight:700,cursor:"pointer"}}>{archived[r.id]?"↩️ Rejesha / Restore":"📥 Hifadhi / Archive"}</button>
              <button onClick={()=>delContract(r)} style={{background:"none",border:"1px solid "+t.rd+"44",color:t.rd,borderRadius:7,padding:"4px 10px",fontSize:10,fontWeight:700,cursor:"pointer"}}>🗑 Futa / Delete</button>
            </div>
            {open==="hire"&&<HirePanel person={{name:r.employee_name,phone:r.employee_phone,role:roleTxt,salary:fd.mshahara||fd.malipo,type:r.doc_type==="kudumu"?"long_term":"seasonal",notes:"Alisaini mkataba "+new Date(r.signed_at).toLocaleDateString("en-US",{timeZone:BIZ_TZ})}} onClose={()=>setPanel(null)} onSave={(m,w)=>{addStaff(m);setPanel(null);if(w) window.open("https://wa.me/"+w.num+"?text="+encodeURIComponent(w.text),"_blank");}}/>}
            {open==="notnow"&&<div style={{marginTop:8,padding:10,background:t.bg,borderRadius:10,border:"1px solid "+tintC(t.dim2,.4)}}>
              <p style={{fontFamily:"sans-serif",fontSize:9,fontWeight:700,color:t.dim2,textTransform:"uppercase",margin:"0 0 6px"}}>⏳ Ujumbe wa Si Sasa / Not-now message (WhatsApp)</p>
              <input value={nnPhone} onChange={e=>setNnPhone(e.target.value)} placeholder="Simu / Phone" style={{width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:12,color:t.inputColor,outline:"none",boxSizing:"border-box",marginBottom:6}}/>
              <textarea value={nnMsg} onChange={e=>setNnText(e.target.value)} rows={8} style={{width:"100%",padding:"9px 12px",borderRadius:10,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:11,lineHeight:1.45,color:t.inputColor,outline:"none",boxSizing:"border-box",resize:"vertical",marginBottom:6}}/>
              {!nnNum&&<div style={{fontFamily:"sans-serif",fontSize:10,color:t.rd,marginBottom:6}}>Namba si sahihi. / Phone number looks invalid.</div>}
              <div style={{display:"flex",gap:6}}>
                <button disabled={!nnNum} onClick={()=>{ window.open("https://wa.me/"+nnNum+"?text="+encodeURIComponent(nnMsg),"_blank"); logNotNow(r.employee_name,r.employee_phone||nnPhone,typeLabels[r.doc_type]||"","Alisaini mkataba "+(typeLabels[r.doc_type]||"")); setReplied(p=>({...p,[nnNum]:true})); setPanel(null); }} style={{flex:1,background:nnNum?"#0F7A3F":t.bg4,color:nnNum?t.onGold:t.dim2,border:"none",borderRadius:8,padding:10,fontSize:12,fontWeight:800,cursor:"pointer"}}>📲 Tuma WhatsApp / Send</button>
                <button onClick={()=>setPanel(null)} style={{background:t.bg4,color:t.dim,border:"1px solid "+t.border,borderRadius:8,padding:"10px 12px",fontSize:12,cursor:"pointer"}}>✕</button>
              </div>
            </div>}
          </div>);
        })}
      </Card>

      <div style={{background:t.bg4,borderRadius:12,padding:"1rem",marginTop:10,border:"1px solid "+t.border}}>
        <p style={{fontFamily:"sans-serif",fontSize:"11px",fontWeight:700,color:t.gold,marginBottom:6}}>💡 Jinsi inavyofanya kazi / How it works</p>
        <p style={{fontFamily:"sans-serif",fontSize:"11px",color:t.dim,lineHeight:1.6,margin:0}}>
          Mpe msimamizi wa wafanyakazi link: <b>jikolabibijjj.com/ajira</b> na PIN yake (si ya Msimamizi). Yeye anaweza kusajili mikataba TU. Wewe unaona kila kitu hapa. / Give your staff manager the /ajira link with its own PIN. They can only sign contracts. You see everything here.
        </p>
      </div>
    </div>
  );
}

/* ═══ TAB: MSHAURI / AI BUSINESS ADVISOR — Claude, Gemini, ChatGPT and Grok via a secure Supabase Edge Function (keys never touch the phone) ═══ */
function Unicorn({size=20,style}){
  return <img src="/mshauri.png?v=24" alt="" width={size} height={size} draggable={false} style={{display:"block",objectFit:"contain",...style}}/>;
}
// Built-in analysis from the owner's own numbers — works with no AI key (plain rules, not AI).
function localAdvice(ctx,q){
  if(!ctx||!ctx.dataCoverage||(!ctx.dataCoverage.daysWithSalesLast28&&!ctx.daysWithDailyExpensesLast28)) return "Bado hakuna mauzo ya kutosha kuchambua. Ingiza mauzo kwa siku chache kisha uliza tena.\n\nNot enough sales yet to analyse. Record sales for a few days and ask again.";
  const f=n=>fmt(n); const ql=String(q||"").toLowerCase(); const R=ctx.revenue;
  const trend=R.previous7Days>0?Math.round((R.last7Days-R.previous7Days)/R.previous7Days*100):null;
  const wd=Object.entries(ctx.salesByWeekdayAvg||{}).sort((a,b)=>b[1].avg-a[1].avg);
  const SW={Sun:"Jumapili",Mon:"Jumatatu",Tue:"Jumanne",Wed:"Jumatano",Thu:"Alhamisi",Fri:"Ijumaa",Sat:"Jumamosi"};
  const best=wd[0], worst=wd[wd.length-1]; const top=ctx.topItemsLast28||[]; const slow=ctx.slowestSoldItemsLast28||[];
  const L=[];
  const sumLine=()=>{ L.push("📊 Siku 7 (pamoja na leo): "+f(R.last7Days)+(trend==null?"":(trend>=0?" (▲ ":" (▼ ")+Math.abs(trend)+"% kuliko wiki iliyopita)")+". Siku 28: "+f(R.last28Days)+". / Last 7 days (including today) "+f(R.last7Days)+(trend==null?"":", "+(trend>=0?"up ":"down ")+Math.abs(trend)+"% on the week before")+"; 28 days "+f(R.last28Days)+"."); };
  const dayLine=()=>{ if(best&&worst&&best[0]!==worst[0]) L.push("📅 Siku bora: "+SW[best[0]]+" (wastani "+f(best[1].avg)+"). Siku dhaifu: "+SW[worst[0]]+" ("+f(worst[1].avg)+"). Jaribu ofa ndogo siku dhaifu — mfano punguzo la chai au pilau ya mchana. / Best recorded sales-day average "+best[0]+", lowest "+worst[0]+". Test a small offer, then compare results."); };
  const itemLine=()=>{ if(top.length) L.push("🍲 Vinavyouzwa zaidi: "+top.slice(0,3).map(x=>x.name).join(", ")+". Hakikisha havikosekani, na vipe nafasi mbele kwenye menyu. / Top sellers: keep them always in stock and first on the menu."+(slow.length?" Vinavyouzwa kidogo: "+slow.slice(0,3).map(x=>x.name).join(", ")+" — kagua faida na mahitaji kabla ya ofa au kuondoa. / Lower recorded sales — review demand and contribution before promoting or removing.":"")); };
  const costLine=()=>{ if(ctx.costsLast28Total>0){ const pct=R.last28Days>0?Math.round(ctx.costsLast28Total/R.last28Days*100):null; const cats=Object.entries(ctx.costsLast28ByCategory||{}).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k,v])=>[k==="item_costs"?"Gharama za bidhaa zilizouzwa / Configured item costs":COST_LABEL_135[k]||"Nyingine / Other",v]); L.push("💰 Gharama siku 28: "+f(ctx.costsLast28Total)+(pct==null?"":" ("+pct+"% ya mauzo)")+". Kubwa zaidi: "+cats.map(c=>c[0]+" "+f(c[1])).join(", ")+". Faida inayokadiriwa: "+f(ctx.roughProfitLast28)+". / Costs "+f(ctx.costsLast28Total)+"; biggest: "+cats.map(c=>c[0]).join(", ")+"; estimated profit after daily expenses and item costs "+f(ctx.roughProfitLast28)+"."); } else L.push("💰 Hakuna gharama zilizoingizwa siku 28 — ingiza gharama ili nikuambie faida halisi. / No costs recorded in 28 days — add them for a real profit picture."); };
  if(/siku|day|slow|chini|weekday/.test(ql)){ dayLine(); sumLine(); }
  else if(/gharama|cost|punguz|cut|faida|profit/.test(ql)){ costLine(); sumLine(); }
  else if(/chakula|menu|dish|bei|price|food|add|ondoa/.test(ql)){ itemLine(); sumLine(); }
  else { sumLine(); dayLine(); itemLine(); costLine(); }
  L.push(costText138(ctx.costGroupsLast28,ctx.staffCostsIncluded).join("\n")+"\n"+FINANCE_FORMULA+" "+(ctx.staffCostsIncluded?"Na wafanyakazi / Staff included.":"Bila wafanyakazi / Staff excluded.")+(ctx.missingItemCostRecords28?" "+ctx.missingItemCostRecords28+" rekodi hazina gharama ya bidhaa / sales records lack item costs.":"")+" Gharama ambazo hazijaandikwa hazihesabiwi / Unrecorded expenses are not included.");
  if(ctx.profitDrivers28?.comparable&&/faida|profit|gharama|cost|change|mabadiliko/.test(ql)){
    const d=ctx.profitDrivers28,sign=n=>(n>0?"+":n<0?"−":"")+f(Math.abs(n));
    L.push("📊 Tofauti ya faida / Profit change ("+d.start+"–"+d.end+" vs "+d.priorStart+"–"+d.priorEnd+"): "+sign(d.delta)+".\n"+d.effects.map(e=>DRIVER_LABELS_139[e.key]+": "+(e.key==="staff"&&!d.staff?"Haijajumuishwa / Excluded":sign(e.effect))).join("\n")+"\nMabadiliko kulingana na rekodi tu; si uthibitisho wa sababu. / Recorded changes only; not proof of causation.");
  }
  if(ctx.productIntelligence28&&/chakula|menu|dish|bei|price|food|product|bidhaa|margin/.test(ql)){
    const d=ctx.productIntelligence28;
    L.push("🍛 Mchango wa bidhaa / Eligible contribution: "+(d.eligibleProducts?f(d.eligibleContribution):"—")+" ("+d.eligibleProducts+"/"+d.soldProducts+" products). Si Faida / Not full profit. "+d.excludedProducts+" bidhaa zimeondolewa kwa gharama au vipimo / excluded for cost or unit eligibility. "+d.leaders.slice(0,3).map(r=>r.name+": "+f(r.contribution)).join("; ")+". Kagua gharama za sasa na stoo kabla ya kutangaza / Verify current costs and stock before promotion.");
  }
  if(ctx.monthlyForecast&&/forecast|project|target|mwezi|makadirio|lengo|break.even/.test(ql)){
    const d=ctx.monthlyForecast;
    L.push("Makadirio ya mwezi / Monthly outlook ("+d.start.slice(0,7)+", through "+d.yesterday+"): "+(d.salesReady?f(d.projectedSales)+" mauzo / projected sales":"Mauzo hayajakadirika / Sales estimate unavailable")+". "+(d.profitReady?f(d.profit)+" faida / projected profit; "+f(d.total)+" mauzo ya kufidia gharama / sales to cover projected costs. "+costText138({goods:d.goods,staff:d.payroll,operations:d.operations},d.staff).join("; "):"Faida haijakadiriwa / Profit estimate withheld due to record coverage or payroll baseline.")+" Mfano tu / Scenario only; 28 completed calendar days; payroll separate monthly estimate, all projected costs fixed for sales sensitivity.");
  }
  if(ctx.stockIntelligence&&/stoo|stoki|stock|inventory|waste|upotevu|nunua|reorder/.test(ql)){
    const d=ctx.stockIntelligence;
    L.push("Akili ya stoo / Stock intelligence: "+d.shortages+" tahadhari za stoo / shortage alerts, "+d.conflicts+" hali na idadi hazilingani / count-status mismatches, "+d.unknownCounts+" idadi haijulikani / unknown counts. "+d.orders+" bidhaa za kukagua ununuzi / items to review for purchasing. "+d.alerts.map(r=>r.name+": "+(STOCK_STATUS_142[r.status]||r.status)+(r.reorderUnits>0?" · "+r.reorderUnits+" vipande / units":"")).join("; ")+". Hakiki idadi halisi; hakuna daftari la upotevu / Verify physical counts; no waste ledger. Hii si ushahidi wa wizi / Not proof of theft.");
  }
  L.push("➡️ Hatua ya wiki hii: chagua jambo MOJA hapo juu na ulijaribu kwa siku 7, kisha linganisha mauzo. / This week: pick ONE point above, try it for 7 days, then compare sales.");
  L.push("ℹ️ Hii ni uchambuzi wa msingi kutoka takwimu zako (si AI). Unganisha Claude/Gemini/ChatGPT/Grok upate ushauri wa kina zaidi. / Basic analysis from your numbers (not AI). Connect an AI for deeper advice.");
  return L.join("\n\n");
}

const ADV_PROVIDERS=[
  {k:"claude", name:"Claude",  by:"Anthropic", c:"#D97757"},
  {k:"gemini", name:"Gemini",  by:"Google",    c:"#4285F4"},
  {k:"openai", name:"ChatGPT", by:"OpenAI",    c:"#10A37F"},
  {k:"grok",   name:"Grok",    by:"xAI",       c:"#6B7280"},
];
const ADV_QUICK=[
  ["📦","Stoo gani inahitaji ukaguzi na ununuzi?","Which stock items need checking and reordering?"],
  ["📅","Makadirio ya mauzo na faida ya mwezi huu ni yapi?","What is this month’s sales and profit outlook?"],
  ["📈","Biashara yangu inaendeleaje? Nieleze kwa lugha rahisi.","How is my business doing? Explain simply."],
  ["💡","Nifanye nini wiki hii kuongeza mauzo?","What should I do this week to raise sales?"],
  ["📉","Siku gani mauzo yako chini, na nifanye nini?","Which days are my slowest and what can I do?"],
  ["🎁","Nipe wazo la ofa ya wiki ijayo kwa wateja wa Goba.","Give me an offer idea for next week for Goba customers."],
  ["💰","Gharama zipi nipunguze bila kuharibu ubora?","Which costs can I cut without hurting quality?"],
  ["🍲","Chakula gani nikiongeze, nikiondoe au nibadilishe bei?","What should I add, remove or reprice on the menu?"],
  ["🤝","Nawezaje kuwafanya wafanyakazi wafanye kazi vizuri zaidi?","How can I get the best from my staff, remotely?"],
  ["🎄","Msimu ujao (Krismasi / Mwaka Mpya) nijiandaeje?","How should I prepare for the coming holiday season?"],
];
// Numbers only — no customer phones, no staff names or salaries ever leave the app.
function buildAdvisorContext(allSales,allCosts,staff,customItems,itemCosts,includeStaffCosts,menuEdits={},stock={},stockQty={}){
  try{
    const sales=(allSales||[]).filter(r=>r&&r.sale_date), costs=(allCosts||[]).filter(r=>r&&r.cost_date);
    const td=today();
    const dayAdd=(s,n)=>{const d=new Date(s+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
    const from28=dayAdd(td,-27), from14=dayAdd(td,-13), from7=dayAdd(td,-6);
    const S=sales.filter(r=>r.sale_date>=from28&&r.sale_date<=td);
    const rev=r=>Number(r.total_price||0);
    const itemCost=r=>saleCost(r,itemCosts);
    const sum=a=>a.reduce((x,r)=>x+rev(r),0);
    const last7=sum(S.filter(r=>r.sale_date>=from7)), prev7=sum(S.filter(r=>r.sale_date>=from14&&r.sale_date<from7)), last28=sum(S);
    const byDay={}; S.forEach(r=>{byDay[r.sale_date]=(byDay[r.sale_date]||0)+rev(r);});
    const WD=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]; const wd={};
    Object.entries(byDay).forEach(([d,v])=>{const k=WD[new Date(d+"T12:00:00Z").getUTCDay()];(wd[k]=wd[k]||[]).push(v);});
    const byWeekday=Object.fromEntries(Object.entries(wd).map(([k,a])=>[k,{avg:Math.round(a.reduce((x,y)=>x+y,0)/a.length),days:a.length}]));
    const items={}; S.forEach(r=>{const n=r.item_name||r.item_id||"?";const o=items[n]||(items[n]={name:n,qty:0,revenue:0});o.qty+=Number(r.quantity)||0;o.revenue+=rev(r);});
    const top=Object.values(items).sort((a,b)=>b.revenue-a.revenue);
    const mix={}; S.forEach(r=>{const k=r.service_type||"other";mix[k]=(mix[k]||0)+rev(r);});
    const C=costs.filter(r=>r.cost_date>=from28&&r.cost_date<=td); const cc={}; C.forEach(r=>{const k=r.category||"other";cc[k]=(cc[k]||0)+(Number(r.amount)||0);});
    const totals=financeTotals(S,C,itemCosts,includeStaffCosts);
    const costTotal=totals.totalCost;
    const groupedCosts=costGroups138(C,totals.item,includeStaffCosts);
    const byCostDay=costDailyRows138(sales.filter(r=>r.sale_date>=dayAdd(td,-59)&&r.sale_date<=td),costs.filter(r=>r.cost_date>=dayAdd(td,-59)&&r.cost_date<=td),itemCosts,includeStaffCosts);
    cc.item_costs=totals.item;
    const from60=dayAdd(td,-59); const d60={rev:{},cost:{}};
    sales.forEach(r=>{ if(r.sale_date>=from60&&r.sale_date<=td) d60.rev[r.sale_date]=(d60.rev[r.sale_date]||0)+rev(r); d60.cost[r.sale_date]=(d60.cost[r.sale_date]||0)+itemCost(r); });
    costs.filter(r=>!isInventoryPurchase(r)&&(includeStaffCosts||r.category!=="staff")).forEach(r=>{ if(r.cost_date>=from60&&r.cost_date<=td) d60.cost[r.cost_date]=(d60.cost[r.cost_date]||0)+(Number(r.amount)||0); });
    const sortR=o=>Object.fromEntries(Object.entries(o).sort());
    const daily60={rev:sortR(d60.rev),cost:sortR(d60.cost)};
    const weekly={}; const monthly={};
    sales.forEach(r=>{ const d=new Date(r.sale_date+"T12:00:00Z"); const off=(d.getUTCDay()+1)%7; d.setUTCDate(d.getUTCDate()-off); const wk=d.toISOString().slice(0,10); weekly[wk]=(weekly[wk]||0)+rev(r); const mo=r.sale_date.slice(0,7); monthly[mo]=(monthly[mo]||0)+rev(r); });
    const weeklyC={}; const monthlyC={};
    sales.forEach(r=>{ const d=new Date(r.sale_date+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+1)%7); const wk=d.toISOString().slice(0,10), mo=r.sale_date.slice(0,7); weeklyC[wk]=(weeklyC[wk]||0)+itemCost(r); monthlyC[mo]=(monthlyC[mo]||0)+itemCost(r); });
    costs.filter(r=>!isInventoryPurchase(r)&&(includeStaffCosts||r.category!=="staff")).forEach(r=>{ const d=new Date(r.cost_date+"T12:00:00Z"); const off=(d.getUTCDay()+1)%7; d.setUTCDate(d.getUTCDate()-off); const wk=d.toISOString().slice(0,10); const a=Number(r.amount)||0; weeklyC[wk]=(weeklyC[wk]||0)+a; const mo=r.cost_date.slice(0,7); monthlyC[mo]=(monthlyC[mo]||0)+a; });
    const allItems={}; sales.forEach(r=>{ const n=r.item_name||r.item_id||"?"; const o=allItems[n]||(allItems[n]={name:n,qty:0,revenue:0}); o.qty+=Number(r.quantity)||0; o.revenue+=rev(r); });
    const topAll=Object.values(allItems).sort((a,b)=>b.revenue-a.revenue).slice(0,10).map(o=>({name:o.name,qty:o.qty,revenue:Math.round(o.revenue)}));
    const lastK=(o,n)=>Object.fromEntries(Object.keys(o).sort().slice(-n).map(k=>[k,Math.round(o[k])]));
    const weeklyKeys=Object.keys(weekly).sort().slice(-30); const weeklyOut=Object.fromEntries(weeklyKeys.map(k=>[k,Math.round(weekly[k])]));
    const monthlyOut=Object.fromEntries(Object.keys(monthly).sort().slice(-12).map(k=>[k,Math.round(monthly[k])]));
    const dates=sales.map(r=>r.sale_date).sort();
    return {
      asOf:td, timezoneNote:"Business dates are Tanzania time (Dar es Salaam, East Africa Time); staff clock times are shown in Tanzania and US Eastern.", currency:"TZS", weekStartsOn:"Saturday",
      dataCoverage:{firstSale:dates[0]||null,lastSale:dates[dates.length-1]||null,daysWithSalesLast28:Object.keys(byDay).length},
      revenue:{last7Days:last7,previous7Days:prev7,last28Days:last28},
      salesByWeekdayAvg:byWeekday,
      dailyRevenue60:daily60.rev, dailyCosts60:Object.fromEntries(byCostDay.map(r=>[r.d,r.goods+r.operations])), dailyProfitBeforeStaffPay60:Object.fromEntries(byCostDay.map(r=>[r.d,r.p])), monthlyStaffPay:monthlyStaff138(costs,from60.slice(0,7)+"-01",td,true), dailyCostGroups60:Object.fromEntries(byCostDay.map(r=>[r.d,{goods:r.goods,operations:r.operations,purchases:r.purchases,item:r.item,total:r.goods+r.operations}])), costGroupsLast28:groupedCosts, monthlyForecast:forecast141(sales,costs,itemCosts,includeStaffCosts,td), stockIntelligence:stockAdvisor142(stockIntelligence142(productCatalog140(customItems,menuEdits),stockQty,stock,itemCosts,sales,td)), productIntelligence28:productAdvisor140(productIntelligence140(S,itemCosts,productCatalog140(customItems,menuEdits),stock,stockQty)), profitDrivers28:profitDrivers139(sales,costs,sales,costs,itemCosts,includeStaffCosts,from28,td), costGroupingNote:COST_GROUP_NOTE_138+" Daily cost charts and dailyCosts60 exclude staff pay; monthlyStaffPay is grouped by salary-month tag when present, otherwise recorded payment month; dailyProfitBeforeStaffPay60 is sales minus goods and operations, excludes staff, and is not full-period Faida. profitDrivers28 compares full recorded profit with the preceding equal-length period; staff pay remains on the original ledger date in period profit. Do not treat payroll as operating-cost inflation or reallocate payroll across days.", weeklyRevenue_weekStartsSaturday:weeklyOut, weeklyCosts_weekStartsSaturday:lastK(weeklyC,30), monthlyRevenue:monthlyOut, monthlyCosts:lastK(monthlyC,12), topItemsAllTime:topAll,
      topItemsLast28:top.slice(0,12).map(o=>({name:o.name,qty:o.qty,revenue:Math.round(o.revenue)})),
      slowestSoldItemsLast28:top.slice(3).slice(-6).map(o=>({name:o.name,qty:o.qty,revenue:Math.round(o.revenue)})),
      serviceMixRevenueLast28:Object.fromEntries(Object.entries(mix).map(([k,v])=>[k,Math.round(v)])),
      costsLast28ByCategory:Object.fromEntries(Object.entries(cc).map(([k,v])=>[k,Math.round(v)])),
      costsLast28Total:costTotal, roughProfitLast28:totals.net,
      profitDefinition:FINANCE_FORMULA, inventoryPurchasesLast28:totals.purchases, recordedSpendingLast28:totals.cashSpending, legacySalesCostRecords28:totals.legacy, staffCostsIncluded:includeStaffCosts, missingItemCostRecords28:totals.missing, dailyExpensesLast28:totals.overhead, itemCostsLast28:totals.item, daysWithDailyExpensesLast28:new Set(C.map(r=>r.cost_date)).size,
      activeStaffCount:(staff||[]).filter(s=>s.active!==false).length, customMenuItems:(customItems||[]).length,
    };
  }catch(e){ return null; }
}
// Safe mini-markdown for AI answers: **bold**, *italic*, # headings, bullets, --- rules (React elements only, no HTML injection).
function mdInline(str,keyp){
  return String(str).split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).filter(x=>x!=="").map((x,i)=>{
    if(/^\*\*[^*]+\*\*$/.test(x)) return <b key={keyp+i}>{x.slice(2,-2)}</b>;
    if(/^\*[^*\s][^*]*\*$/.test(x)) return <i key={keyp+i}>{x.slice(1,-1)}</i>;
    return x;
  });
}
function MdLite({text,color,border}){
  const lines=String(text||"").replace(/\r/g,"").split("\n");
  return <div>{lines.map((ln,i)=>{
    const L=ln.trim();
    if(!L) return <div key={i} style={{height:7}}/>;
    if(/^[-_*]{3,}$/.test(L)) return <div key={i} style={{borderTop:"1px solid "+border,margin:"8px 0"}}/>;
    const h=L.match(/^#{1,4}\s+(.*)$/); if(h) return <div key={i} style={{fontWeight:800,margin:"8px 0 2px"}}>{mdInline(h[1].replace(/\*\*/g,""),i+"h")}</div>;
    const b=L.match(/^(?:[*•-]|\d+[.)])\s+(.*)$/); if(b){ const num=L.match(/^(\d+[.)])/); return <div key={i} style={{display:"flex",gap:6,margin:"2px 0"}}><span style={{flex:"0 0 auto",minWidth:12}}>{num?num[1]:"•"}</span><span style={{minWidth:0,overflowWrap:"anywhere"}}>{mdInline(b[1],i+"b")}</span></div>; }
    return <div key={i} style={{margin:"2px 0",overflowWrap:"anywhere"}}>{mdInline(L,i+"p")}</div>;
  })}</div>;
}
// Turns the AI's JSON answer into a short, scannable card. Anything that is not valid JSON falls back to MdLite.
function parseAdvice(txt){
  try{
    let s=String(txt||"").trim().replace(/^```(?:json)?/i,"").replace(/```$/,"").trim();
    const a=s.indexOf("{"), b=s.lastIndexOf("}"); if(a<0||b<=a) return null;
    const o=JSON.parse(s.slice(a,b+1)); if(!o||typeof o.headline!=="string"||!o.headline.trim()) return null;
    const c=(x,n)=>String(x==null?"":x).replace(/\*+/g,"").trim().slice(0,n);
    const tone=x=>["good","ok","warn","bad"].includes(x)?x:"ok";
    const arr=(x,n)=>Array.isArray(x)?x.slice(0,n):[];
    return {
      headline:c(o.headline,220), mood:tone(o.mood),
      numbers:arr(o.numbers,4).filter(n=>n&&n.label&&n.value!=null&&String(n.value)!=="").map(n=>({label:c(n.label,40),value:c(n.value,30),note:c(n.note,50),tone:tone(n.tone)})),
      why:arr(o.why,3).map(x=>c(x,160)).filter(Boolean),
      actions:arr(o.actions,3).map(x=>typeof x==="string"?{do:c(x,160),impact:"med"}:{do:c(x&&x.do,160),impact:["high","med","low"].includes(x&&x.impact)?x.impact:"med"}).filter(x=>x.do),
      first_step:c(o.first_step,200), ask_me:c(o.ask_me,160), caveat:c(o.caveat,200),
    };
  }catch(e){ return null; }
}
function adviceToText(a){
  const L=[a.headline]; if(a.numbers.length) L.push("",...a.numbers.map(n=>"• "+n.label+": "+n.value+(n.note?" ("+n.note+")":"")));
  if(a.why.length) L.push("","Kwa nini / Why:",...a.why.map(x=>"• "+x));
  if(a.actions.length) L.push("","Fanya hivi / Do this:",...a.actions.map((x,i)=>(i+1)+". "+x.do));
  if(a.first_step) L.push("","Anza leo / Start today: "+a.first_step); if(a.caveat) L.push("","⚠️ "+a.caveat);
  return L.join("\n");
}
function AdviceCard({a,t,onAsk,compact}){
  const TC={good:t.gr,ok:t.bl,warn:"#D9822B",bad:t.rd}; const MI={good:"🟢",ok:"🟡",warn:"🟠",bad:"🔴"};
  const IM={high:["🔥","Muhimu / High"],med:["⚡","Wastani / Medium"],low:["🌱","Kidogo / Low"]};
  const lab={fontFamily:"sans-serif",fontSize:10,fontWeight:800,color:t.dim2,textTransform:"uppercase",letterSpacing:"0.6px",margin:"12px 0 5px"};
  const base={fontFamily:"sans-serif",color:t.text,lineHeight:1.45};
  return <div style={base}>
    <div style={{display:"flex",gap:8,alignItems:"flex-start"}}><span style={{fontSize:compact?14:18,lineHeight:1.2}}>{MI[a.mood]}</span><div style={{fontSize:compact?13:15.5,fontWeight:800,lineHeight:1.35,minWidth:0,overflowWrap:"anywhere"}}>{a.headline}</div></div>
    {a.numbers.length>0&&<div style={{display:"grid",gridTemplateColumns:a.numbers.length===1?"1fr":"1fr 1fr",gap:8,marginTop:10}}>
      {a.numbers.map((n,i)=><div key={i} style={{borderLeft:"3px solid "+TC[n.tone],background:TC[n.tone]+"14",borderRadius:8,padding:"7px 9px",minWidth:0}}>
        <div style={{fontSize:10,color:t.dim,lineHeight:1.25,overflowWrap:"anywhere"}}>{n.label}</div>
        <div style={{fontSize:compact?15:18,fontWeight:800,color:TC[n.tone],lineHeight:1.2,overflowWrap:"anywhere"}}>{n.value}</div>
        {n.note&&<div style={{fontSize:9.5,color:t.dim2,lineHeight:1.25,overflowWrap:"anywhere"}}>{n.note}</div>}
      </div>)}
    </div>}
    {a.why.length>0&&<div><div style={lab}>💡 Kwa nini / Why</div>{a.why.map((x,i)=><div key={i} style={{display:"flex",gap:6,fontSize:12.5,margin:"3px 0"}}><span style={{flex:"0 0 auto"}}>•</span><span style={{minWidth:0,overflowWrap:"anywhere"}}>{x}</span></div>)}</div>}
    {a.actions.length>0&&<div><div style={lab}>✅ Fanya hivi / Do this</div>{a.actions.map((x,i)=><div key={i} style={{display:"flex",gap:8,alignItems:"flex-start",background:t.bg4,border:"1px solid "+t.border,borderRadius:10,padding:"8px 9px",margin:"5px 0"}}>
      <span style={{flex:"0 0 22px",height:22,borderRadius:"50%",background:t.gold,color:t.onGold,fontSize:11,fontWeight:800,display:"grid",placeItems:"center"}}>{i+1}</span>
      <div style={{minWidth:0,flex:1}}><div style={{fontSize:12.5,fontWeight:600,overflowWrap:"anywhere"}}>{x.do}</div><div style={{fontSize:9.5,color:t.dim2,marginTop:2}}>{IM[x.impact][0]} {IM[x.impact][1]}</div></div></div>)}</div>}
    {a.first_step&&<div style={{marginTop:10,background:t.gold+"1a",border:"1.5px solid "+t.gold,borderRadius:12,padding:"9px 11px"}}><div style={{fontSize:10,fontWeight:800,color:t.gold,textTransform:"uppercase",letterSpacing:"0.6px"}}>👉 Anza leo / Start today</div><div style={{fontSize:13,fontWeight:700,marginTop:3,overflowWrap:"anywhere"}}>{a.first_step}</div></div>}
    {a.ask_me&&onAsk&&<button onClick={()=>onAsk(a.ask_me)} style={{marginTop:10,width:"100%",textAlign:"left",background:"transparent",border:"1px dashed "+t.gold,color:t.text,borderRadius:10,padding:"8px 10px",fontSize:12,cursor:"pointer",fontFamily:"sans-serif",overflowWrap:"anywhere"}}>💬 {a.ask_me} <b style={{color:t.gold}}>→ Jibu / Answer</b></button>}
    {a.caveat&&<div style={{marginTop:8,fontSize:10.5,color:t.dim,lineHeight:1.4,overflowWrap:"anywhere"}}>⚠️ {a.caveat}</div>}
  </div>;
}
function AdvisorTrend({ctx}){
  const dates=Array.from({length:14},(_,i)=>hrAdd(ctx.asOf,i-13));
  const rows=dates.map(d=>{const g=ctx.dailyCostGroups60[d]||costGroups138([],0),s=ctx.dailyRevenue60[d]||0;return {d,s,...g,c:g.total,p:ctx.dailyProfitBeforeStaffPay60[d]||0,recorded:d in ctx.dailyCostGroups60};});
  return <CostTimeline138 rows={rows} staff={ctx.staffCostsIncluded} months={ctx.monthlyStaffPay} start={hrAdd(ctx.asOf,-59).slice(0,7)+"-01"} end={ctx.asOf}/>;
}
// Local decision centre: only complete paged history + synced settings, no AI request.
function AdvisorDecisionPanel({ctx,state,staffIncluded,onRefresh,onQuestion}){
  const {t}=useT();
  const [expanded,setExpanded]=useState(false);
  const box={background:t.cardBg,border:"1px solid "+t.border,borderRadius:15,padding:12,minWidth:0,fontFamily:"system-ui,sans-serif"};
  const btn={border:"1px solid "+t.border,background:t.bg4,color:t.text,borderRadius:9,padding:"7px 10px",fontSize:11,fontWeight:700,cursor:"pointer"};
  const title={fontSize:12,fontWeight:800,color:t.text};
  const sub={fontSize:10.5,color:t.dim,lineHeight:1.4};
  if(!ctx)return <section style={box} aria-label="Inahitaji wewe / Needs you"><div style={title}>Inahitaji wewe / Needs you</div><p style={sub}>{state==="loading"||state==="ok"?"Inasubiri takwimu na mipangilio kamili / Waiting for complete figures and settings":"Takwimu hazijapatikana / Figures unavailable"}</p><button style={btn} onClick={onRefresh}>Pakia tena / Reload</button></section>;
  const R=ctx.revenue, costs=ctx.costsLast28Total, net=ctx.roughProfitLast28;
  const hasRecords=ctx.dataCoverage.daysWithSalesLast28>0||ctx.daysWithDailyExpensesLast28>0;
  const missing=ctx.missingItemCostRecords28;
  const margin=R.last28Days>0?Math.round(net/R.last28Days*100):null;
  const change=R.previous7Days>0?Math.round((R.last7Days-R.previous7Days)/R.previous7Days*100):null;
  const color=net<0?t.rd:t.gr;
  const fmtN=v=>fmt(v);
  const noAmount="—";
  const actions=[];
  if(ctx.monthlyForecast?.profitReady&&ctx.monthlyForecast.profit<0)actions.push({c:t.rd,head:"Hasara ya makadirio / Projected loss",detail:"Kagua mwelekeo wa mwezi na lengo la mauzo / Review monthly outlook and sales target.",q:"Makadirio ya mwezi huu na lengo la mauzo ni yapi?"});
  if(ctx.stockIntelligence?.conflicts>0)actions.push({c:t.gold,head:"Kagua tofauti za stoo / Review stock mismatches",detail:"Idadi na hali ya bidhaa hazilingani / Recorded count and availability disagree.",q:"Stoo gani inahitaji ukaguzi na ununuzi?"});
  if(!hasRecords)actions.push({c:t.gold,head:"Hakuna rekodi / No records",detail:"Ingiza mauzo na gharama kabla ya kufanya uamuzi. / Record sales and expenses before deciding.",q:"Nifanye nini kuhakikisha rekodi za biashara ni kamili?"});
  if(missing)actions.push({c:t.gold,head:"Kamilisha gharama za bidhaa / Complete item costs",detail:missing+" rekodi hazina gharama ya bidhaa; Faida inaweza kuwa kubwa kuliko halisi. / Records lack item costs; profit may be overstated.",q:"Nihakikishe vipi gharama za bidhaa zimekamilika?"});
  if(hasRecords&&ctx.daysWithDailyExpensesLast28===0)actions.push({c:t.gold,head:"Kagua gharama za siku / Check daily expenses",detail:"Hakuna gharama za siku zilizoandikwa katika kipindi hiki. / No daily expenses recorded in this period.",q:"Nifuatilieje gharama za siku?"});
  if(hasRecords&&net<0)actions.push({c:t.rd,head:"Gharama zinazidi mauzo / Costs exceed sales",detail:"Pengo la kufidia / Gap to cover: "+fmtN(-net)+". Tofautisha malipo ya wafanyakazi na uendeshaji kabla ya kufanya uamuzi. / Distinguish staff payments from operating costs before deciding.",q:"Gharama zipi nipunguze bila kuharibu ubora?"});
  if(staffIncluded&&ctx.costGroupsLast28.staff>0)actions.push({c:t.pu,head:"Malipo ya wafanyakazi / Staff pay",detail:"Malipo yanaonyeshwa kwa mwezi, si gharama za uendeshaji za siku. / Staff pay is shown by month, separate from daily operations.",q:"Tenganisha gharama za bidhaa, malipo ya wafanyakazi na uendeshaji."});
  if(change!==null&&change<0)actions.push({c:t.gold,head:"Mauzo yameshuka / Sales fell",detail:Math.abs(change)+"% dhidi ya siku 7 zilizotangulia. / Versus the preceding 7 days. Leo bado inaweza kuendelea / Today may be incomplete.",q:"Nifanye nini wiki hii kuongeza mauzo?"});
  if(ctx.topItemsLast28.length)actions.push({c:t.bl,head:"Linda bidhaa zinazoongoza / Protect top sellers",detail:ctx.topItemsLast28[0].name+" · "+fmtN(ctx.topItemsLast28[0].revenue)+" mauzo / sales. Kagua stoo / Check stock.",q:"Chakula gani nikiongeze, nikiondoa au nibadilishe bei?"});
  if(!actions.length)actions.push({c:t.bl,head:"Kagua rekodi / Review records",detail:"Linganisha gharama na mauzo; hakikisha hakuna gharama iliyokosekana. / Reconcile costs and sales; verify no expenses are missing.",q:"Biashara yangu inaendeleaje?"});
  const visible=expanded?actions:actions.slice(0,1);
  const previousMax=Math.max(R.last7Days,R.previous7Days,1);
  const groups=ctx.costGroupsLast28;
  return <section aria-label="Mshauri business intelligence" style={{display:"grid",gap:9,minWidth:0,fontFamily:"system-ui,sans-serif"}}>
    <div style={{...box,padding:11,borderLeft:"4px solid "+actions[0].c}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:6,marginBottom:5}}><div style={title}>Inahitaji wewe / Needs you</div><span style={{fontSize:10,color:t.dim}}>{actions.length} · Hatua / Actions</span></div>
      {visible.map(a=><div key={a.head} style={{borderTop:"1px solid "+t.border,padding:"7px 0 4px"}}><b style={{fontSize:12,color:a.c,overflowWrap:"anywhere"}}>{a.head}</b><div style={{...sub,overflowWrap:"anywhere",marginTop:3}}>{a.detail}</div><button style={{...btn,minHeight:34,marginTop:5}} onClick={()=>onQuestion(a.q)}>Uliza kuhusu hili / Ask about this →</button></div>)}
      {actions.length>1&&<button aria-expanded={expanded} style={{...btn,width:"100%",marginTop:5}} onClick={()=>setExpanded(v=>!v)}>{expanded?"Ficha / Collapse":"Hatua zaidi / More actions ("+(actions.length-1)+")"}</button>}
    </div>
    <div style={{...box,padding:12,background:"linear-gradient(140deg,#0B1F45,#122940)",color:"#F8FAFC",border:"1px solid #D4AF3766"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:5,flexWrap:"wrap"}}><div style={{fontSize:12,fontWeight:800,color:"#F6D487"}}>Siku 28 / Last 28 days</div><button onClick={onRefresh} style={{...btn,color:"#E2E8F0",background:"#FFFFFF0D",border:"1px solid #FFFFFF40"}}>Sasisha / Refresh</button></div>
      <p style={{fontSize:10.5,color:"#CBD5E1",margin:"3px 0 9px"}}>{staffIncluded?"Na wafanyakazi / Staff included":"Bila wafanyakazi / Staff excluded"} · {ctx.dataCoverage.daysWithSalesLast28} siku za mauzo / sales days</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7}}>
        {[["Faida ya makadirio / Est. profit",net,net<0?"#FDA4AF":"#6EE7B7"],["Mauzo / Sales",R.last28Days,"#F6D487"],["Gharama / Costs",costs,"#FDA4AF"]].map(([l,v,c],i)=><div key={l} style={{gridColumn:i===0?"1 / -1":undefined,minWidth:0,padding:9,borderRadius:10,background:"#FFFFFF0D",border:"1px solid #FFFFFF20"}}><div style={{fontSize:11,color:"#CBD5E1"}}>{l}</div><div style={{fontSize:i===0?"clamp(24px,6vw,32px)":"clamp(14px,4vw,21px)",fontWeight:850,color:c,overflowWrap:"anywhere",fontVariantNumeric:"tabular-nums",lineHeight:1.25,marginTop:2}}>{hasRecords?fmtN(v):noAmount}</div>{i===0&&<div style={{fontSize:10.5,color:"#CBD5E1",marginTop:2}}>{margin===null?"Asilimia haipatikani / Margin unavailable":"Asilimia ya faida / Profit margin: "+margin+"%"}</div>}</div>)}
      </div>
      <div style={{fontSize:10.5,color:"#CBD5E1",lineHeight:1.4,marginTop:8}}>{FINANCE_FORMULA} Mauzo ya zamani ni makadirio / Older sales use current cost estimates.</div>
    </div>
    {ctx.stockIntelligence&&<div style={box}><b style={{fontSize:13,color:t.gold}}>Akili ya stoo / Stock intelligence</b><p style={sub}>{ctx.stockIntelligence.shortages} tahadhari / shortage alerts · {ctx.stockIntelligence.conflicts} tofauti / mismatches · {ctx.stockIntelligence.unknownCounts} idadi haijulikani / unknown counts.</p>{ctx.stockIntelligence.alerts.slice(0,3).map((r,i)=><div key={i} style={{borderTop:"1px solid "+t.border,padding:"6px 0",fontSize:11,overflowWrap:"anywhere"}}><b>{r.name}</b> · {STOCK_STATUS_142[r.status]}{r.reorderUnits>0?" · "+r.reorderUnits+" vipande / units":""}</div>)}<p style={sub}>Kagua idadi halisi; si ushahidi wa upotevu / Verify counts; not proof of loss.</p><button style={{...btn,width:"100%"}} onClick={()=>onQuestion("Stoo gani inahitaji ukaguzi na ununuzi?")}>Uliza kuhusu stoo / Ask about stock</button></div>}
    <Forecast141 data={ctx.monthlyForecast}/>
    <ProfitDrivers139 data={ctx.profitDrivers28} status={ctx.profitDrivers28?"ok":"unavailable"} onQuestion={onQuestion}/>
    {ctx.productIntelligence28&&<div style={box}>
      <div style={title}>Akili ya bidhaa / Product intelligence</div>
      <div style={{...sub,margin:"4px 0 8px"}}>{ctx.productIntelligence28.eligibleProducts} / {ctx.productIntelligence28.soldProducts} bidhaa zinazokubalika / eligible sold products · {ctx.productIntelligence28.excludedProducts} kagua / review. Mauzo − gharama za bidhaa / Sales less item costs; si Faida / not full profit.</div>
      {ctx.productIntelligence28.leaders.slice(0,3).map((r,i)=><div key={r.name+"|"+r.kind+"|"+i} style={{display:"flex",justifyContent:"space-between",gap:8,padding:"6px 0",borderTop:"1px solid "+t.border,fontSize:12,color:t.text}}><span style={{minWidth:0,overflowWrap:"anywhere"}}>{r.name}</span><b style={{color:r.contribution<0?t.rd:t.gr,textAlign:"right",overflowWrap:"anywhere"}}>{fmtN(r.contribution)}</b></div>)}
      <button style={{...btn,width:"100%",marginTop:7}} onClick={()=>onQuestion("Bidhaa zipi zina mchango mzuri na zipi zinahitaji ukaguzi wa bei na gharama? / Which products have strong contribution and need price or cost review?")}>Uliza kuhusu bidhaa / Ask about products</button>
    </div>}

    <div style={box}>
      <div style={{display:"flex",justifyContent:"space-between",gap:5,flexWrap:"wrap",alignItems:"center"}}><div style={title}>Mwendo wa mauzo / Sales momentum</div><b style={{fontSize:13,color:change===null?t.dim:change<0?t.rd:t.gr}}>{change===null?"—":(change>0?"+":"")+change+"%"}</b></div>
      <div style={{...sub,margin:"4px 0 9px"}}>Siku 7 (pamoja na leo) dhidi ya 7 zilizotangulia / Last 7 incl. today vs prior 7. Leo inaweza kuwa haijakamilika / Today may be incomplete.</div>
      {[["Siku 7 / Last 7",R.last7Days,t.bl],["Zilizotangulia / Prior 7",R.previous7Days,t.dim2]].map(([l,v,c])=><div key={l} style={{marginTop:8}}><div style={{display:"flex",justifyContent:"space-between",gap:7,fontSize:11,color:t.text,flexWrap:"wrap"}}><span>{l}</span><b>{hasRecords?fmtN(v):noAmount}</b></div><div style={{height:9,background:t.bg3,borderRadius:5,overflow:"hidden",marginTop:4}}><div style={{height:"100%",width:Math.max(0,v/previousMax*100)+"%",background:c,borderRadius:5}}/></div></div>)}
      {change===null&&<div style={{...sub,marginTop:6}}>Hakuna msingi wa kulinganisha / No prior sales baseline.</div>}
    </div>
    <div style={box}>
      <div style={title}>Siku 14 / 14-day sales & costs</div>
      <div style={{...sub,margin:"3px 0 8px"}}>Mauzo, bidhaa na uendeshaji kwa siku; malipo kwa mwezi. / Daily sales, goods and operations; monthly staff pay. — = hakuna rekodi / no records.</div>
      <AdvisorTrend ctx={ctx}/>
    </div>
    <div style={box}>
      <div style={title}>Gharama zinakwenda wapi? / Where costs go</div>
      <CostSplit138 groups={groups} staff={staffIncluded}/>
      <div style={{...sub,marginTop:8,color:net<0?color:t.dim}}>Gharama zisizoandikwa hazihesabiwi / Unrecorded expenses are not included.</div>
    </div>
  </section>;
}

function AdvisorTab(){
  const {t,presenterMode}=useT();
  const [useData,setUseData]=useState(true);
  // Arbitrary saved AI text can contain unmasked figures or names. Never mount it in Presenter mode.
  if(presenterMode)return <Card style={{margin:12,padding:16}}><b style={{color:t.gold}}>Mchana / Presenter</b><p style={{color:t.dim,fontSize:13}}>Mshauri amefichwa ili kulinda takwimu na mazungumzo binafsi. / Advisor hidden to protect private figures and conversations.</p></Card>;
  return <AdvisorPrivate useData={useData} setUseData={setUseData}/>;
}
function advisorFallback(useData,ctx,question){
  if(!useData)return "Takwimu zako zimezimwa. Unganisha AI kwa ushauri wa jumla, au washa takwimu kwa uchambuzi wa biashara. / My numbers is off. Connect AI for general advice, or enable numbers for business analysis.";
  if(!ctx)return "Takwimu kamili hazijapatikana. Pakia historia tena kisha jaribu. / Complete figures are unavailable. Reload history and retry.";
  return localAdvice(ctx,question);
}
function advisorRequest(question,providers,useData,ctx,thread){
  const history=useData&&ctx?thread.slice(-3).map(h=>({q:h.q,a:(h.final&&h.final.text)||""})).filter(h=>h.a):[];
  return {action:"council",question,providers,context:useData?ctx:null,history,lang:"auto"};
}
function AdvisorPrivate({useData,setUseData}){
  const {t}=useT();
  const {staff,customItems,itemCosts,includeStaffCosts,synced,menuEdits,stock,stockQty,ledgerRevision}=useAdmin();
  const [status,setStatus]=useState(null);        // {configured:[], used, cap}
  const [problem,setProblem]=useState("");        // "deploy" | "auth" | "other" | "local" | ""
  const [q,setQ]=useState("");
  const [busy,setBusy]=useState(false);
  const [secs,setSecs]=useState(0);
  const [thread,setThread]=useState([]);
  const [open,setOpen]=useState({});              // item id -> details expanded
  const [notes,setNotes]=useState(""); const [notesMsg,setNotesMsg]=useState(""); const [showNotes,setShowNotes]=useState(false);
  const [showSetup,setShowSetup]=useState(false);
  const [msg,setMsg]=useState("");
  const [copied,setCopied]=useState("");
  const [hist,setHist]=useState({sales:null,costs:null,state:"loading",n:0,from:null});
  const [historyRevision,setHistoryRevision]=useState(0);
  useEffect(()=>{ let dead=false; (async()=>{
    try{
      const {supabase}=await Promise.resolve(SUPA); if(!supabase){ setHist(h=>({...h,state:"local"})); return; }
      const page=(table,cols,col)=>pagedFinanceRows(table,col,BUSINESS_START_DATE,today(),cols);
      const [sales,costs]=await Promise.all([ page("sales","id,sale_date,item_id,item_name,section_id,quantity,unit_price,total_price,service_type","sale_date"), page("daily_costs","cost_date,category,amount,description","cost_date") ]);
      if(dead) return;
      const ds=sales.map(r=>r.sale_date).sort();
      setHist({sales,costs,state:"ok",n:sales.length,from:ds[0]||null});
    }catch(e){ if(!dead) setHist(h=>({...h,state:"err"})); }
  })(); return ()=>{dead=true;}; },[historyRevision,ledgerRevision]);
  const ctx=useMemo(()=>hist.state==="ok"&&synced?buildAdvisorContext(hist.sales,hist.costs,staff,customItems,itemCosts,includeStaffCosts,menuEdits,stock,stockQty):null,[hist,synced,staff,customItems,itemCosts,includeStaffCosts,menuEdits,stock,stockQty]);

  async function errInfo(error){
    try{ if(error&&error.context&&typeof error.context.json==="function"){ const j=await error.context.json(); return {status:error.context.status,...j}; } }catch(e){}
    return {status:error&&error.context&&error.context.status,message:error&&error.message};
  }
  async function call(body){
    const {supabase}=await Promise.resolve(SUPA);
    if(!supabase) return {error:{local:true}};
    const run=supabase.functions.invoke("ask-advisor",{body});
    let timer;
    const guard=new Promise(res=>{timer=setTimeout(()=>res({data:null,error:{message:"timeout",timeout:true}}),110000);});
    const {data,error}=await Promise.race([run,guard]).finally(()=>clearTimeout(timer));
    if(error){ if(error.timeout) return {error:{timeout:true,message:"timeout"}}; const info=await errInfo(error); return {error:info}; }
    return {data};
  }
  async function loadStatus(){
    setProblem("");
    const r=await call({action:"status"}).catch(()=>({error:{message:"network failed"}}));
    if(r.error){
      const s=r.error.status;
      const pr=r.error.local?"local":s===404||(!s&&/fetch|send|network|failed/i.test(String(r.error.message||"")))?"deploy":s===403||s===401?"auth":"other";
      setProblem(pr); if(pr==="deploy") setShowSetup(true);
      return;
    }
    setStatus(r.data);
    if(!(r.data.configured||[]).length) setShowSetup(true);
  }
  useEffect(()=>{ (async()=>{
    loadStatus();
    try{
      const {supabase}=await Promise.resolve(SUPA); if(!supabase) return;
      const {data}=await supabase.from("advisor_chats").select("qid,question,provider,model,answer,ok,created_at").order("created_at",{ascending:false}).limit(60);
      if(data&&data.length){
        const g={}; data.forEach(r=>{const k=r.qid||r.created_at; const o=g[k]||(g[k]={id:k,qid:r.qid,q:r.question,ts:r.created_at,results:[],final:null}); if(r.provider==="combined"){ if(r.ok) o.final={provider:"combined",ok:true,text:r.answer,model:r.model}; } else o.results.push({provider:r.provider,ok:r.ok,text:r.ok?r.answer:"",error:r.ok?null:"error",detail:r.ok?"":r.answer,model:r.model});});
        const items=Object.values(g).map(o=>{ if(!o.final){ const a=o.results.find(r=>r.ok&&r.text); if(a) o.final={...a,via:a.provider}; } return o; }).filter(o=>o.final);
        setThread(items.sort((a,b)=>String(a.ts).localeCompare(String(b.ts))).slice(-8));
      }
      const {data:n}=await supabase.from("advisor_settings").select("value").eq("key","notes").limit(1); if(n&&n[0]) setNotes(n[0].value||"");
    }catch(e){}
  })(); },[]);
  useEffect(()=>{ if(!busy){ setSecs(0); return; } const id=setInterval(()=>setSecs(s=>s+1),1000); return ()=>clearInterval(id); },[busy]);

  const configured=(status&&status.configured)||[];

  async function send(text){
    const question=(text||q).trim(); if(!question||busy) return;
    if(useData&&!ctx){setMsg("Subiri takwimu zipakiwe au uzime Takwimu zangu. / Wait for figures or turn off My numbers.");return;}
    const addLocal=(note,res)=>{ const answer=advisorFallback(useData,ctx,question); setThread(p=>[...p,{id:"l"+Date.now(),qid:null,q:question,ts:new Date().toISOString(),results:res||[],final:{provider:"local",ok:true,text:(note?note+"\n\n":"")+answer,model:"uchambuzi wa msingi / basic analysis"}}]); setQ(""); };
    if(!configured.length){ setMsg(""); addLocal(""); return; }
    setMsg(""); setBusy(true);
    const r=await call(advisorRequest(question,configured,useData,ctx,thread)).catch(()=>({error:{message:"network"}}));
    setBusy(false);
    if(r.error){
      const e=r.error;
      if(e.error==="cap"||e.status===429){ setMsg("Umefikia kikomo cha leo ("+(e.cap||"?")+"). Kesho utaweza tena. / Daily limit reached."); return; }
      if(e.status===403||e.status===401){ setMsg("Akaunti hii si msimamizi. Toka na uingie tena. / This account is not the admin — sign out and in again."); return; }
      addLocal("⏱️ AI imechelewa au haikupatikana sasa hivi. Jaribu tena baadaye. / The AI was slow or unreachable. Try again later.");
      return;
    }
    const d=r.data;
    if(!d.final){ addLocal("⏱️ Washauri wa AI hawakujibu (zimejaa au zimechelewa). Bonyeza 'Angalia majibu ya kila AI' kuona sababu. / The AI advisors did not answer. Tap 'See each AI' below for the reason.",d.results||[]); setOpen(o=>({...o,["l"+Date.now()]:false})); }
    else setThread(p=>[...p,{id:d.qid,qid:d.qid,q:question,ts:new Date().toISOString(),results:d.results||[],final:d.final}]);
    setStatus(s=>s?{...s,used:d.used,cap:d.cap}:s);
    setQ("");
  }
  async function saveNotes(){
    setNotesMsg("");
    try{
      const {supabase}=await Promise.resolve(SUPA); if(!supabase) throw new Error("no connection");
      const {error}=await supabase.from("advisor_settings").upsert({key:"notes",value:notes.slice(0,1500),updated_at:new Date().toISOString()},{onConflict:"key"});
      if(error) throw error; setNotesMsg("✓ Imehifadhiwa / Saved");
    }catch(e){ setNotesMsg("✗ Haikuhifadhiwa / Not saved — "+(e.message||"error")+" (endesha migration_advisor.sql / run migration_advisor.sql)"); }
  }
  function copy(id,text){ try{ navigator.clipboard.writeText(text); }catch(e){ const a=document.createElement("textarea"); a.value=text; document.body.appendChild(a); a.select(); try{document.execCommand("copy");}catch(x){} a.remove(); } setCopied(id); setTimeout(()=>setCopied(""),1500); }
  const P=k=>ADV_PROVIDERS.find(p=>p.k===k)||{name:k==="combined"?"Mshauri Mkuu / Combined":k==="local"?"Mshauri wa Msingi / Basic":k,c:t.gold,by:""};
  const errShort=r=>r.error==="no_key"?"ufunguo haujawekwa":r.error==="bad_key"?"ufunguo si sahihi":r.error==="limit"?"kikomo cha akaunti":r.error==="timeout"?"ilichelewa":"hitilafu";
  const inp={width:"100%",padding:"10px 12px",borderRadius:12,border:"1px solid "+t.border,background:t.inputBg,fontFamily:"sans-serif",fontSize:13,color:t.inputColor,outline:"none",boxSizing:"border-box"};
  const Step=({n,children})=><div style={{display:"flex",gap:8,marginBottom:8}}><div style={{flex:"0 0 22px",height:22,borderRadius:"50%",background:t.gold,color:t.onGold,fontSize:11,fontWeight:800,display:"grid",placeItems:"center"}}>{n}</div><div style={{fontFamily:"sans-serif",fontSize:11.5,color:t.text,lineHeight:1.55,minWidth:0,overflowWrap:"anywhere"}}>{children}</div></div>;
  const nAI=configured.length;
  const refreshHistory=()=>{setHist(h=>({...h,state:"loading"}));setHistoryRevision(v=>v+1);};

  return (
    <div style={{padding:"12px",minWidth:0}}>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:10}}>
        <div style={{flex:"0 0 auto",width:56,height:56,borderRadius:"50%",background:"#F6E7B4",border:"2px solid "+t.gold,display:"grid",placeItems:"center",overflow:"hidden"}}><Unicorn size={44}/></div>
        <div style={{minWidth:0}}>
          <div style={{fontFamily:"Georgia,serif",fontSize:18,fontWeight:800,color:t.gold,lineHeight:1.2}}>Mshauri wa Biashara</div>
          <div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim,lineHeight:1.4}}>Maamuzi kutoka takwimu zako / Decisions from your numbers</div>
        </div>
      </div>

      <AdvisorDecisionPanel ctx={ctx} state={hist.state} staffIncluded={includeStaffCosts} onRefresh={refreshHistory} onQuestion={text=>{setQ(text);document.getElementById("advisor-question")?.focus();}}/>
      <div style={{fontSize:14,fontWeight:800,color:t.text,margin:"14px 0 8px"}}>Uliza Mshauri / Ask the advisor</div>
      <div style={{background:t.bg4,border:"1.5px solid "+t.gold+"66",borderRadius:16,padding:10,marginBottom:8}}>
        <textarea id="advisor-question" value={q} onChange={e=>setQ(e.target.value.slice(0,2000))} rows={3} placeholder="Andika swali lako hapa… / Type your question here…" style={{...inp,resize:"none",minHeight:70,maxHeight:160,fontSize:14}} onKeyDown={e=>{ if(e.key==="Enter"&&!e.shiftKey&&window.matchMedia&&window.matchMedia("(min-width: 700px)").matches){ e.preventDefault(); send(); } }}/>
        <button onClick={()=>send()} disabled={busy||!q.trim()} style={{width:"100%",marginTop:8,background:busy||!q.trim()?t.bg:t.gold,color:busy||!q.trim()?t.dim2:"#fff",border:"1px solid "+(busy||!q.trim()?t.border:t.gold),borderRadius:12,padding:"12px",fontSize:14,fontWeight:800,cursor:"pointer"}}>{busy?"⏳ Washauri "+nAI+" wanashauriana… "+secs+"s":"🔍 Uliza / Ask"}</button>
        {busy&&<div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim,textAlign:"center",marginTop:6,lineHeight:1.4}}>Inachukua sekunde 15–40. Usifunge ukurasa. / Takes 15–40 seconds. Please keep this page open.</div>}
      </div>
      {msg&&<p style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,lineHeight:1.5,margin:"0 0 8px"}}>⚠️ {msg}</p>}

      <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center",marginBottom:10}}>
        {status&&ADV_PROVIDERS.map(p=>{ const ok=configured.includes(p.k); return <button key={p.k} onClick={()=>{ if(!ok) setShowSetup(true); }} title={ok?p.name+" imeunganishwa":"Unganisha "+p.name} style={{background:ok?p.c+"1f":"transparent",border:"1px solid "+(ok?p.c+"77":t.border),color:ok?p.c:t.dim2,borderRadius:99,padding:"4px 9px",fontSize:10.5,fontWeight:700,cursor:ok?"default":"pointer"}}>{ok?"✓ ":"+ "}{p.name}</button>; })}
        <label style={{display:"flex",alignItems:"center",gap:6,fontFamily:"sans-serif",fontSize:11,color:t.text,cursor:"pointer",marginLeft:"auto",minHeight:36,padding:"4px 2px"}}><input type="checkbox" checked={useData} onChange={e=>setUseData(e.target.checked)} style={{width:24,height:24,flex:"none"}}/> 📊 Tumia takwimu zangu / Use my numbers</label>
        {!useData&&<span style={{fontSize:10,color:t.dim,flexBasis:"100%"}}>Takwimu na historia ya mazungumzo hazitumwi kiotomatiki. Maelezo ya biashara yaliyohifadhiwa bado yanaweza kutumika na seva. / Figures and chat history are not sent automatically. Saved business notes may still be used by the server.</span>}
        <span style={{flexBasis:"100%",fontFamily:"sans-serif",fontSize:9.5,color:t.dim2,textAlign:"right"}}>{hist.state==="loading"?"📚 Inapakia historia… / Loading history…":hist.state==="ok"?"📚 Historia: "+(hist.from||"—")+" → leo / today · "+hist.n+" mauzo / sales":"📚 Historia haikupakiwa / History unavailable"}</span>
        {status&&status.cap!=null&&<span style={{flexBasis:"100%",fontFamily:"sans-serif",fontSize:9.5,color:t.dim2,textAlign:"right"}}>Leo / Today: {status.used==null?"—":status.used}/{status.cap}</span>}
      </div>

      {problem&&problem!=="deploy"&&<div style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,marginBottom:8}}>{problem==="auth"?"🔒 Akaunti hii si msimamizi / This account is not the admin. ":"⚠️ Hitilafu ya muda. / Temporary problem. "}<button onClick={loadStatus} style={{background:"none",border:"none",color:t.gold,fontWeight:800,cursor:"pointer",fontSize:11,textDecoration:"underline"}}>Angalia tena / Check again</button></div>}
      {(problem==="deploy"||(status&&!configured.length))&&<div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",background:t.gold+"14",border:"1px solid "+t.gold+"55",borderRadius:12,padding:"9px 11px",marginBottom:10}}>
        <span style={{flex:"1 1 180px",fontFamily:"sans-serif",fontSize:11,color:t.text,lineHeight:1.5}}>🔌 AI bado haijaunganishwa — uchambuzi wa msingi unapatikana takwimu zikiwashwa na kupakiwa. / AI not connected — basic analysis is available when numbers are enabled and loaded.</span>
        <button onClick={()=>{setShowSetup(true);}} style={{background:t.gold,color:t.onGold,border:"none",borderRadius:9,padding:"8px 12px",fontSize:11.5,fontWeight:800,cursor:"pointer"}}>Unganisha AI / Connect</button>
      </div>}

      {thread.length===0&&!busy&&<div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
        {ADV_QUICK.map(([e,sw,en],i)=><button key={i} onClick={()=>send(sw)} style={{flex:"1 1 150px",textAlign:"left",background:t.bg4,border:"1px solid "+t.border,borderRadius:12,padding:"9px 10px",cursor:"pointer"}}>
          <div style={{fontFamily:"sans-serif",fontSize:11.5,fontWeight:700,color:t.text,lineHeight:1.35}}>{e} {sw}</div>
          <div style={{fontFamily:"sans-serif",fontSize:9.5,color:t.dim2,marginTop:2,lineHeight:1.3}}>{en}</div>
        </button>)}
      </div>}

      {thread.slice().reverse().map(item=>{ const f=item.final; const p=P(f.provider); const det=(item.results||[]); return (
        <div key={item.id} style={{marginBottom:14}}>
          <div style={{display:"flex",justifyContent:"flex-end",marginBottom:6}}>
            <div style={{maxWidth:"88%",background:t.gold,color:t.onGold,borderRadius:"14px 14px 4px 14px",padding:"9px 12px",fontFamily:"sans-serif",fontSize:12.5,lineHeight:1.5,overflowWrap:"anywhere",whiteSpace:"pre-wrap"}}>{item.q}</div>
          </div>
          <div style={{background:t.bg2||"#fff",border:"1.5px solid "+p.c+"66",borderLeft:"4px solid "+p.c,borderRadius:12,padding:"10px 12px"}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
              <span style={{fontFamily:"sans-serif",fontSize:12,fontWeight:800,color:p.c}}>{f.provider==="combined"?"🤝 Mshauri Mkuu / Combined AI":f.provider==="local"?"📊 Mshauri wa Msingi / Basic":p.name}</span>
              {f.ms?<span style={{fontFamily:"sans-serif",fontSize:9,color:t.dim2}}>{Math.round(f.ms/1000)}s</span>:null}
              <button onClick={()=>{ const ad=parseAdvice(f.text); copy(item.id,ad?adviceToText(ad):f.text); }} style={{marginLeft:"auto",background:"none",border:"1px solid "+t.border,color:t.dim,borderRadius:7,padding:"3px 8px",fontSize:10,cursor:"pointer",flexShrink:0}}>{copied===item.id?"✓":"📋 Nakili / Copy"}</button>
            </div>
            {(()=>{ const adv=parseAdvice(f.text); return adv?<AdviceCard a={adv} t={t} onAsk={busy?null:send}/>:<div style={{fontFamily:"sans-serif",fontSize:12.5,color:t.text,lineHeight:1.6}}><MdLite text={f.text} border={t.border}/></div>; })()}
            {det.length>0&&<button onClick={()=>setOpen(o=>({...o,[item.id]:!o[item.id]}))} style={{marginTop:8,background:"none",border:"none",color:t.dim,fontSize:10.5,fontWeight:700,cursor:"pointer",padding:0}}>{open[item.id]?"▲ Ficha majibu ya kila AI / Hide each AI":"▼ Angalia majibu ya kila AI / See each AI ("+det.filter(r=>r.ok).length+"/"+det.length+")"}</button>}
          </div>
          {open[item.id]&&det.map((r,i)=>{ const pp=P(r.provider); return (
            <div key={i} style={{border:"1px solid "+pp.c+"44",borderLeft:"3px solid "+pp.c,borderRadius:10,padding:"8px 10px",marginTop:6}}>
              <div style={{fontFamily:"sans-serif",fontSize:11,fontWeight:800,color:pp.c,marginBottom:4}}>{pp.name}{r.model?<span style={{fontWeight:500,color:t.dim2}}> · {r.model}</span>:null}</div>
              {r.ok&&r.text?(()=>{ const adv=parseAdvice(r.text); return adv?<AdviceCard a={adv} t={t} compact/>:<div style={{fontFamily:"sans-serif",fontSize:12,color:t.text,lineHeight:1.55}}><MdLite text={r.text} border={t.border}/></div>; })()
                :<div style={{fontFamily:"sans-serif",fontSize:11,color:t.rd,lineHeight:1.5,overflowWrap:"anywhere"}}>Haikujibu: {errShort(r)} / No answer.{r.detail?<div style={{color:t.dim,marginTop:3}}>{String(r.detail).slice(0,240)}</div>:null}</div>}
            </div>); })}
        </div>); })}

      <Card style={{padding:"0.9rem",marginTop:12}}>
        <button onClick={()=>setShowNotes(v=>!v)} style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",background:"none",border:"none",padding:0,cursor:"pointer",fontFamily:"sans-serif",fontSize:12,fontWeight:800,color:t.text,textAlign:"left"}}><span>📝 Eleza biashara yako zaidi / Tell the advisor more about your business</span><span>{showNotes?"▲":"▼"}</span></button>
        {showNotes&&<div style={{marginTop:8}}>
          <div style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim,lineHeight:1.5,marginBottom:6}}>Mfano: wateja wengi ni familia za jirani, tuna jiko la mkaa, tunapata umeme kwa mgao, bajeti ya matangazo ni ndogo… Washauri wote watasoma hii kila mara. / Example: most customers are neighbourhood families, we cook on charcoal, power cuts are common, small ad budget… Every advisor reads this each time.</div>
          <textarea value={notes} onChange={e=>setNotes(e.target.value.slice(0,1500))} rows={5} style={{...inp,resize:"vertical"}} placeholder="Maelezo yako / Your notes"/>
          <div style={{display:"flex",alignItems:"center",gap:8,marginTop:6}}><button onClick={saveNotes} style={{background:t.gr,color:t.onGr,border:"none",borderRadius:9,padding:"8px 14px",fontSize:12,fontWeight:800,cursor:"pointer"}}>Hifadhi / Save</button><span style={{fontFamily:"sans-serif",fontSize:10.5,color:notesMsg.startsWith("✓")?t.gr:t.rd,lineHeight:1.4}}>{notesMsg}</span></div>
        </div>}
      </Card>

      <Card style={{padding:"0.9rem",marginTop:10}}>
        <button onClick={()=>setShowSetup(v=>!v)} style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",background:"none",border:"none",padding:0,cursor:"pointer",fontFamily:"sans-serif",fontSize:12,fontWeight:800,color:t.text,textAlign:"left"}}><span>⚙️ Kuunganisha AI zaidi / Connect more AIs</span><span>{showSetup?"▲":"▼"}</span></button>
        {showSetup&&<div style={{marginTop:10}}>
          <Step n="1"><b>Supabase → Edge Functions → Secrets → Add new secret.</b> Weka ufunguo wa kila AI unayotaka / add a key for each AI you want: <b>ANTHROPIC_API_KEY</b> (Claude) · <b>GEMINI_API_KEY</b> (Gemini) · <b>OPENAI_API_KEY</b> (ChatGPT) · <b>XAI_API_KEY</b> (Grok).</Step>
          <Step n="2">Funguo zinapatikana: console.anthropic.com · aistudio.google.com · platform.openai.com · console.x.ai. Weka <b>kikomo cha matumizi / spend limit</b> kwenye kila akaunti.</Step>
          <Step n="3">Rudi hapa, bonyeza <b>🔄 Angalia tena / Check again</b>. AI zikiwa na ✓ ni tayari. / Come back and tap Check again — AIs with ✓ are ready. Zikiwa nyingi, zinashauriana na unapata jibu MOJA. / With several, they confer and you get ONE answer.</Step>
          <Step n="4">Kwanza kabisa (mara moja tu): <b>migration_advisor.sql</b> kwenye SQL editor, na function <b>ask-advisor</b> (Verify JWT = OFF). / First-time only: run migration_advisor.sql and deploy the ask-advisor function (Verify JWT = OFF).</Step>
          <p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.dim,lineHeight:1.55,margin:"6px 0 8px"}}>🔒 Funguo zinakaa kwenye seva ya Supabase TU — hazionekani kamwe kwenye simu wala tovuti. Ni msimamizi pekee anaweza kuuliza. / Keys live ONLY on the Supabase server. Only the admin can ask, and there is a daily limit.</p>
          <button onClick={loadStatus} style={{background:t.gold,color:t.onGold,border:"none",borderRadius:9,padding:"9px 14px",fontSize:12,fontWeight:800,cursor:"pointer"}}>🔄 Angalia tena / Check again</button>
        </div>}
      </Card>
      <p style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2,lineHeight:1.5,margin:"10px 2px 0"}}>Washauri wa AI wanaweza kukosea. Thibitisha mambo ya kodi, leseni na sheria na mamlaka husika. / AI advisors can be wrong. Check tax, licence and legal matters with the proper authority.</p>
    </div>
  );
}

/* ═══ TAB: CHUO / UNIVERSITY — bilingual training guide for every tab & button ═══ */
function ChuoSection({icon, color, titleSw, titleEn, isOpen, onToggle, children}) {
  const {t} = useT();
  return (
    <Card style={{padding:0,overflow:"hidden"}}>
      <button onClick={onToggle} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"13px 14px",background:"none",border:"none",cursor:"pointer",textAlign:"left"}}>
        <IconBadge emoji={icon} color={color}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontFamily:"Georgia,serif",fontSize:14,fontWeight:700,color:t.text}}>{titleSw}</div>
          <div style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>{titleEn}</div>
        </div>
        <i className={"ti ti-chevron-"+(isOpen?"up":"down")} style={{color:t.dim2,fontSize:16,flexShrink:0}}/>
      </button>
      {isOpen && <div style={{padding:"0 14px 16px",borderTop:"1px solid "+t.border}}>{children}</div>}
    </Card>
  );
}
function ChuoBullet({title, body}) {
  const {t} = useT();
  return (
    <div style={{marginBottom:10,paddingTop:10}}>
      <div style={{fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.gold,marginBottom:2}}>{title}</div>
      <div style={{fontFamily:"sans-serif",fontSize:12,color:t.dim,lineHeight:1.6}}>{body}</div>
    </div>
  );
}
function ChuoTab() {
  const {t} = useT();
  const [open,setOpen]=useState("leo");
  const toggle = k => setOpen(open===k?null:k);

  return (
    <div style={{padding:"1rem"}}>
      <Card glow style={{padding:"1.2rem",marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
          <IconBadge emoji="🎓" color={t.gold}/>
          <p style={{fontFamily:"Georgia,serif",fontSize:16,fontWeight:700,color:t.gold,margin:0}}>Chuo cha Msimamizi / Msimamizi University</p>
        </div>
        <p style={{fontFamily:"sans-serif",fontSize:12,color:t.dim,lineHeight:1.6,margin:0}}>
          Mwongozo huu unaeleza kila tabu na kila kitufe cha Msimamizi kwa Kiswahili na Kiingereza. Bonyeza sehemu yoyote hapa chini kujifunza. Lengo ni mtu yeyote aweze kuendesha biashara hii ndani ya dakika chache bila mmiliki. / This guide explains every tab and button in Msimamizi, in Swahili and English. Tap any section below to learn. The goal: anyone should be able to run this business within minutes, even without the owner present.
        </p>
      </Card>

      <ChuoSection icon="🏠" color={t.gold} titleSw="Leo / Today" titleEn="Daily dashboard & quick actions" isOpen={open==="leo"} onToggle={()=>toggle("leo")}>
        <ChuoBullet title="Kadi Kubwa ya Mapato / Big Revenue Card" body="Inaonyesha mapato, gharama, faida, na idadi ya mauzo ya LEO pekee, ikisasishwa moja kwa moja. / Shows today's revenue, costs, profit, and sale count — updates live as you record sales." />
        <ChuoBullet title="Record Sale / Mauzo (kitufe cha kijani)" body="Kinapeleka kwenye tabu ya Ingiza kuandika mauzo mapya. / Green button — jumps to Ingiza tab to record a new sale." />
        <ChuoBullet title="Record Expense / Gharama (kitufe chekundu)" body="Kinapeleka kwenye tabu ya Ingiza kuandika gharama. / Red button — jumps to Ingiza tab to record an expense." />
        <ChuoBullet title="Tuma Ripoti / Send Report" body="Chagua Leo/Jana/Wiki Hii/Mwezi Huu/Chagua Tarehe, kisha bonyeza kitufe cha kijani cha WhatsApp. Utaona 'Preview' kabla ya kutuma — bonyeza 'Tuma Sasa' kutuma kwenye WhatsApp. / Pick a period, tap the green WhatsApp button, review the preview, then tap 'Send Now' to open WhatsApp with the report pre-written." />
        <ChuoBullet title="💰 Gharama za Kuendesha / Cost to Run" body="Chini ya Muhtasari wa Haraka. Chagua Mwezi huu au Uliopita. Inaonyesha mauzo, gharama BILA mshahara, mishahara, gharama ZOTE, na faida bila na na mshahara. Mishahara inatoka kwenye gharama ulizoandika kwa aina ya 'Wafanyakazi' kwenye Ingiza. / Below Quick Look. Pick This month or Last. Shows sales, running cost WITHOUT salary, salaries, total cost, and profit with and without salary. Salaries come from costs logged under the 'Staff' category in Ingiza." />
        <ChuoBullet title="Muhtasari wa Haraka / Quick Look" body="Juu ya Leo kuna vigae 4: Kazini Sasa (nani amegonga kuingia), Oda Zinazosubiri, Zimeisha (bidhaa zilizowekwa IMEISHA), na Maoni Mapya. Bonyeza kigae kuruka kwenye tabu yake. Siku za sikukuu kuna kadi ya nne ya Sikukuu inayoonyesha kama Zawadi ya Sikukuu imewashwa. / Four tiles at the top of Leo: On Shift Now (who clocked in), Orders Waiting, Sold Out (items marked sold out) and New Feedback. Tap a tile to jump to its tab. Near a festival an extra Festival card shows whether the Festival Gift is ON — tap it to change." />
        <ChuoBullet title="Today's Sales List" body="Orodha ya mauzo yote ya leo. Bonyeza ✏️ kwenye mauzo yoyote kuhariri kiasi, bei, au huduma. / List of today's sales. Tap ✏️ on any sale to edit quantity, price, or service type." />
      </ChuoSection>

      <ChuoSection icon="➕" color={t.gr} titleSw="Ingiza / Input" titleEn="Recording sales & expenses" isOpen={open==="ingiza"} onToggle={()=>toggle("ingiza")}>
        <ChuoBullet title="Chagua Tarehe / Date Picker" body="Tarehe inaanza LEO, lakini unaweza kuchagua tarehe iliyopita kuingiza mauzo/gharama za nyuma. / Defaults to today, but you can pick any past date to backfill records." />
        <ChuoBullet title="Sales / Mauzo (kitufe cha kijani)" body="Chagua sehemu ya menyu (mfano Vitafunwa, Pilau), kisha bonyeza bidhaa, weka idadi (+/-), chagua huduma (Kuchukua/Delivery/Kula Hapa), kisha SAVE. / Pick a menu section, tap the item, adjust quantity with +/-, choose service type, then SAVE." />
        <ChuoBullet title="Expense / Gharama (kitufe chekundu)" body="Chagua Daily (ya kila siku) au Bulk (ya jumla), chagua aina (gesi, wafanyakazi, malighafi n.k), andika maelezo KAMILI (muhimu sana kwa ripoti), kisha kiasi, kisha SAVE. / Choose Daily or Bulk, pick a category, write a FULL description (important for reports), enter the amount, then SAVE." />
        <ChuoBullet title="Kwa nini maelezo ni muhimu? / Why description matters" body="Maelezo kamili (mfano 'Mkaa 10kg' badala ya 'other') yanaonekana kwenye chati za Akili kama sehemu yake — hivyo ripoti zinaeleweka. / A full description (e.g. 'Charcoal 10kg' instead of 'other') shows up as its own labeled slice in Akili's charts — this is what makes reports actually readable." />
      </ChuoSection>

      <ChuoSection icon="📥" color={t.gr} titleSw="Kikasha / Sales Inbox" titleEn="Staff send, you review and save" isOpen={open==="kikasha"} onToggle={()=>toggle("kikasha")}>
        <ChuoBullet title="Wafanyakazi wanatuma / Staff send" body="Wafanyakazi wanafungua jikolabibijjj.com/mauzo, wanaingia kwa PIN yao, kisha wanapiga picha ya ukurasa wa mauzo, orodha ya manunuzi au risiti ya benki, AU wanagusa bidhaa zilizouzwa. / Staff open jikolabibijjj.com/mauzo, sign in with their PIN, then photograph the sales page, buying note or bank slip, OR tap the items sold." />
        <ChuoBullet title="Wewe unakagua / You review" body="Kikasha (ndani ya Zaidi) kinaonyesha kilichotumwa. Bonyeza Kagua: kijani = imetambulika, njano = angalia, nyekundu = chagua bidhaa. Jumla ya mistari inalinganishwa na jumla iliyoandikwa ukurasani. / Open Kikasha (under More) and tap Kagua. Green = matched, yellow = check, red = pick the item. The lines total is compared with the total written on the page." />
        <ChuoBullet title="Hifadhi yote / Save all" body="Mistari nyekundu haihifadhiwi. Ukichagua bidhaa mara moja, jina hilo litakumbukwa na kesho litatambulika lenyewe. Risiti za benki zinahifadhiwa kama amana na jumla ya mwezi inaonekana. / Red lines are not saved. Once you pick an item, that spelling is remembered for next time. Bank slips are stored as deposits with a monthly total." />
      </ChuoSection>

      <ChuoSection icon="📊" color={t.bl} titleSw="Ripoti / Reports" titleEn="Custom date-range reports" isOpen={open==="ripoti"} onToggle={()=>toggle("ripoti")}>
        <ChuoBullet title="Period Pills / Vitufe vya Kipindi" body="Leo, Jana, Wiki 7, Mwezi, au Chagua (tarehe zako mwenyewe). Bonyeza 'Get Report' baada ya kuchagua. / Today, Yesterday, Last 7 days, Month, or Custom dates. Tap 'Get Report' after choosing." />
        <ChuoBullet title="Search Box / Sanduku la Kutafuta" body="Andika jina la bidhaa au gharama kutafuta ndani ya mauzo/gharama za kipindi hicho. / Type an item name or expense description to filter within that period's sales/costs." />
        <ChuoBullet title="Tap ✏️ kwenye Mauzo/Gharama" body="Hariri au futa rekodi yoyote moja kwa moja hapa. / Edit or delete any sale/cost record directly from this list." />
        <ChuoBullet title="Send Report / Tuma Ripoti (kijani)" body="Inatuma muhtasari mfupi wa kipindi kupitia WhatsApp. / Sends a short WhatsApp summary of the selected period." />
        <ChuoBullet title="Z-Report (dhahabu)" body="Inafungua ukurasa kamili wa PDF unaoonyesha mauzo yote na gharama zote kwa jedwali — chapisha au hifadhi kama PDF kwa kumbukumbu/kodi. / Opens a full printable page listing every sale and expense in table form — print or save as PDF for records/taxes." />
      </ChuoSection>

      <ChuoSection icon="🎯" color={t.gold} titleSw="Malengo / Goals" titleEn="Data-driven target setting" isOpen={open==="malengo"} onToggle={()=>toggle("malengo")}>
        <ChuoBullet title="Pendekezo la Malengo / Suggested Goals" body="Inahesabu wastani wa mauzo yako YOTE tangu biashara ilipoanza, na kupendekeza malengo kulingana na ukuaji unaotaka (+5% hadi +25%). Lengo la mwezi limejengwa kupita mwezi uliopita halisi. / Calculates your ALL-TIME sales average and suggests goals based on a growth % you pick. The monthly goal is specifically built to beat last month's real total." />
        <ChuoBullet title="Tumia Pendekezo / Apply Suggestion" body="Kinajaza namba zilizopendekezwa kwenye masanduku ya chini — bado unahitaji bonyeza 'Save Goals' kuyahifadhi. / Fills the suggested numbers into the boxes below — you still need to tap 'Save Goals' to confirm." />
        <ChuoBullet title="Malengo Yanayotumika Sasa / Currently Active Goals" body="Haya ndiyo malengo halisi yanayotumika — yanayoonyeshwa kwenye pete za Maendeleo hapo juu na Leo/Ripoti. Unaweza kuandika mwenyewe, au bonyeza 'Sasa/Now' chini ya Pendekezo kubadilisha. / These are the real active goals — shown on the Progress rings above and on Leo/Ripoti. Type your own, or use the suggestion above to change them." />
        <ChuoBullet title="Tuma Ripoti ya Malengo / Send Goals Report" body="Kinatuma maendeleo ya sasa (Leo/Wiki/Mwezi dhidi ya malengo) kupitia WhatsApp. / Sends current progress (today/week/month vs goals) via WhatsApp." />
      </ChuoSection>

      <ChuoSection icon="🧠" color={t.pu} titleSw="Akili / Analytics" titleEn="Business intelligence dashboard" isOpen={open==="akili"} onToggle={()=>toggle("akili")}>
        <ChuoBullet title="🧭 Dira ya Biashara / Business Compass" body="Uwiano wa mapato dhidi ya gharama, umeandikwa kama '1:X'. X chini ya 1 = unapoteza pesa. X karibu 1 = unavunja sawa. X zaidi ya lengo lako = umefikia lengo. Kadi ya 'Jumla' inajumuisha mishahara; 'Bila Wafanyakazi' haijumuishi. Bonyeza 'Lengo Lako' chini ya kadi kuweka lengo lako mwenyewe (mfano 1:3) — utaonekana umefikia lengo pale uwiano utakapopanda zaidi ya namba hiyo. Hii HAIFICHWI kwenye Presenter Mode kwa sababu ni uwiano tu, si namba halisi. / The revenue-to-cost ratio, shown as '1:X'. X below 1 = losing money. X near 1 = breaking even. X above your target = target reached. The 'Full' card includes payroll; 'Excluding Staff' doesn't. Tap 'Your Target' under the card to set your own goal (e.g. 1:3) — you'll be marked as having reached target once the ratio climbs past that number. This is NEVER hidden by Presenter Mode since it's just a ratio, not a real figure." />
        <ChuoBullet title="Afya ya Biashara / Business Health" body="Alama ya 0-100 inayoonyesha jinsi biashara inavyofanya vizuri kwa ujumla (mauzo, faida, aina mbalimbali za bidhaa). / A 0-100 score showing overall business performance (sales, profit, item variety)." />
        <ChuoBullet title="Mwenendo wa Mauzo / Revenue Trend" body="Chati inafuata kipindi ulichochagua juu (Siku 30/Mwezi Huu/Muda Wote/Chagua Tarehe) — kama kipindi ni kirefu (zaidi ya siku 60), inaonyesha kwa wiki badala ya siku ili ibaki rahisi kusoma. GUSA NA BURUTA kidole chako juu ya chati kuona tarehe na kiasi halisi. / The chart follows whichever period you selected above (30 Days/This Month/All-Time/Custom) — if the period is long (over 60 days), it shows weekly points instead of daily so it stays readable. TOUCH AND DRAG your finger across the chart to see the exact date and revenue for any point." />
        <ChuoBullet title="Wiki 7 / Siku 6 za Kazi Toggle" body="Bonyeza kitufe cha 'Wiki 7 / Siku 6' juu ya Mwenendo wa Mauzo. Ikiwa una siku ya kufungwa (mfano Jumapili), chagua 'Siku 6 za Kazi' ili siku hiyo isionekane 'mbaya' isivyo kweli — inaondolewa kabisa kwenye wastani na chati. WIKI INAANZA JUMAMOSI (Jumamosi hadi Ijumaa) — 'Wiki Hii' na malengo ya wiki yanaanzia Jumamosi. / Tap the 'Full Week / 6 Operating Days' button above Revenue Trend. If you have a closed day (e.g. Sunday), choose '6 Operating Days' so that day doesn't falsely show as 'bad' — it's fully excluded from the average and chart." />
        <ChuoBullet title="Utabiri wa Stoki / Stock Forecast" body="Kinaonyesha siku ngapi zimebaki kabla stoki haijaisha, kulingana na kasi ya mauzo. Nyekundu = dharura, Dhahabu = tahadhari, Kijani = salama. / Shows days remaining before stock runs out, based on sales pace. Red = urgent, Gold = caution, Green = safe." />
        <ChuoBullet title="Chagua Idadi / Choose How Many" body="Kwenye Bidhaa Bora, Bidhaa Zisizouzwa, Utabiri wa Stoki, na Kishauri cha Faida, unaweza kuchagua uonyeshe ngapi (5, 10, 20, au Zote) kwa kubonyeza vitufe hivyo juu ya kila sehemu. / On Top Items, Slow-Moving Items, Stock Forecast, and Margin Advisor, you can choose how many to show (5, 10, 20, or All) by tapping the buttons above each section." />
        <ChuoBullet title="Kishauri cha Faida / Margin Advisor" body="Kinaonyesha gharama zinazokula mauzo yako zaidi (mfano: malighafi, umeme, kodi) na hatua halisi za kuchukua kwa kila moja — si maelezo tu, bali ushauri wa kufanya nini. Pia kinaonyesha ni asilimia ngapi ya gharama kubwa zaidi unahitaji kupunguza ili kufikia lengo lako la Dira ya Biashara. / Shows which cost categories are eating your revenue most (e.g. ingredients, electricity, rent) and concrete steps for each — not just facts, but what to actually do. Also shows exactly what % cut to your biggest cost category would hit your Business Compass target." />
        <ChuoBullet title="Siku na Saa Bora / Best Day & Hour" body="Inaonyesha siku ya wiki na saa inayouza zaidi — msaada wa kupanga zamu za wafanyakazi. / Shows your best-selling weekday and hour — useful for staff scheduling." />
        <ChuoBullet title="Bidhaa Zisizouzwa / Slow-Moving Items" body="Bidhaa ambazo hazijauzwa kwa siku 14+ zinaonekana hapa na alama nyekundu ⚠️. / Items unsold for 14+ days appear here flagged with a red ⚠️." />
        <ChuoBullet title="Top Items — 🔥❄️🌤️" body="🔥 = bidhaa inayouzwa sana, ❄️ = polepole, 🌤️ = wastani. Inategemea mauzo ya siku 30 ukilinganisha na bidhaa bora. / 🔥 = hot seller, ❄️ = slow, 🌤️ = average — based on 30-day sales relative to your top item." />
        <ChuoBullet title="Wateja wa Kudumu / Repeat Customers (kwenye Maagizo)" body="Wateja walioagiza mara 2+ wanaonekana kwenye tabu ya Maagizo, wamepangwa kwa idadi ya maagizo. / Customers who've ordered 2+ times appear in the Maagizo tab, ranked by order count." />
        <ChuoBullet title="Tuma Ripoti ya Akili / Send Analytics Report" body="Kinatuma muhtasari wa afya ya biashara, bidhaa bora, siku bora, na maonyo ya stoki/bidhaa polepole kupitia WhatsApp. / Sends a summary of business health, top items, best day, and stock/slow-item warnings via WhatsApp." />
      </ChuoSection>

      <ChuoSection icon="🍽️" color={t.gold} titleSw="Menyu / Menu" titleEn="Prices, stock, and custom items" isOpen={open==="menyu"} onToggle={()=>toggle("menyu")}>
        <ChuoBullet title="Bei / Price (bonyeza namba)" body="Bonyeza bei ya bidhaa yoyote kuibadilisha — mabadiliko yanaonekana MARA MOJA kwenye tovuti ya wateja. / Tap any item's price to change it — updates appear INSTANTLY on the customer-facing website." />
        <ChuoBullet title="IPO / IMEISHA (stock toggle)" body="Bonyeza kubadilisha kama bidhaa ipo au imeisha. Ikiisha, wateja wataona 'IMEISHA' na hawawezi kuagiza. / Tap to toggle in-stock/out-of-stock. When out, customers see 'IMEISHA' and can't order it." />
        <ChuoBullet title="Cost/unit — Gharama ya Kila Kimoja" body="Weka gharama ya kutengeneza bidhaa moja — hii inasaidia Akili kuhesabu faida halisi (margin). / Set the cost to make one unit — this helps Akili calculate true profit margins." />
        <ChuoBullet title="Stoki/Stock (kiasi)" body="Weka idadi ya vitu ulivyonavyo sasa — Akili itakuonyesha siku ngapi zimebaki kabla havijaisha. / Enter how many units you currently have — Akili will show you days remaining before it runs out." />
        <ChuoBullet title="Bidhaa Mpya / Custom Items" body="Ongeza bidhaa mpya bila kuandika code — jaza jina, bei, picha (hiari), na sehemu — inaonekana kwenye tovuti mara moja. / Add new menu items without writing code — fill in name, price, photo (optional), and section — appears on the live website instantly." />
        <ChuoBullet title="📷 Kubadilisha Picha ya Chakula / Changing a dish photo" body="1) Bonyeza ✏️ Hariri kwenye bidhaa. 2) Bonyeza 'Pakia Picha / Upload photo' na chagua picha. 3) Subiri ujumbe wa kijani '✓ Picha imepakiwa'. 4) LAZIMA bonyeza 'Hifadhi / Save' — bila hapo picha haibadiliki. 5) Juu ya skrini itatokea kisanduku cha kijani (imehifadhiwa) au chekundu (imeshindikana — soma maneno yake). Picha mpya inaonekana kwenye tovuti ya wateja moja kwa moja, ikiwemo kwenye Vipendwa. / 1) Tap ✏️ Hariri on the item. 2) Tap 'Upload photo' and pick a picture. 3) Wait for the green '✓ Uploaded' message. 4) You MUST tap 'Save' — otherwise the photo does not change. 5) A green (saved) or red (failed — read its words) banner appears at the top. The new photo then shows on the customer website, including in Favorites." />
        <ChuoBullet title="Picha haipandi? / Photo will not upload?" body="Ujumbe mwekundu unaeleza sababu: 'Mtandao dhaifu' = jaribu tena; 'Simu haiwezi kusoma picha (HEIC)' = piga picha tena au chagua JPG/PNG; 'Hujaingia kama msimamizi' = toka na uingie tena. Picha ya uwazi (PNG) hupata mandhari nyeupe. / The red message tells you why: 'Weak network' = try again; 'Phone cannot read the picture (HEIC)' = retake it or pick a JPG/PNG; 'Not signed in as admin' = sign out and in again. Transparent PNGs get a white background." />
        <ChuoBullet title="🥃 Toti kwa kila pombe kali / Toti on every spirit" body="Ukiongeza bidhaa kwenye sehemu ya pombe kali (gin, konyagi n.k), kuna kisanduku cha 'Bei ya Toti'. Acha tupu = TZS 1,000 (kawaida). Andika 0 = hakuna toti. Menyu ya wateja inaonyesha 'Toti: TZS 1,000' chini ya bei ya chupa. Kwenye Ingiza, bonyeza 🍾 Chupa au 🥃 Toti — mauzo yanaandikwa kwa jina la pombe (mfano Konyagi), si 'Toti', kwa hiyo ripoti za bidhaa bora zinaonyesha chapa sahihi. / When adding an item in a spirits section there is a 'Toti price' box. Leave empty = TZS 1,000 (default). Type 0 = no toti. The customer menu shows 'Toti: TZS 1,000' under the bottle price. In Ingiza tap 🍾 Bottle or 🥃 Toti — the sale is recorded under the brand name (e.g. Konyagi), not 'Toti', so best-seller reports show the right brand." />
      </ChuoSection>

      <ChuoSection icon="📋" color={t.gold} titleSw="Maagizo / Orders" titleEn="Customer order queue" isOpen={open==="maagizo"} onToggle={()=>toggle("maagizo")}>
        <ChuoBullet title="Maagizo ya Kiotomatiki / Auto Orders" body="Wateja wanapoagiza kwenye tovuti, agizo linaingia hapa MOJA KWA MOJA — hakuna kazi ya ziada. / When customers order on the website, it lands here AUTOMATICALLY — no extra work needed." />
        <ChuoBullet title="Fuatilia kwa WhatsApp / WhatsApp follow-up" body="Kila agizo lenye namba ya simu lina kitufe cha kijani cha WhatsApp. Kinafungua ujumbe uliotayarishwa (Tumepokea, Tayari, Njiani, Bado unataka?, Pole, Asante) — unaweza kuhariri, kisha ubonyeze Tuma ndani ya WhatsApp. Pia kuna Piga na SMS. Maagizo ya zamani yanayosubiri yako chini ya ukurasa. / Every order with a phone number has a green WhatsApp button. It opens a ready message (Received, Ready, On the way, Still want?, Sorry, Thanks) you can edit, then you press Send inside WhatsApp. Call and SMS are there too. Older pending orders are listed at the bottom." />
        <ChuoBullet title="🛵 Oda za kuletewa / Delivery orders" body="Oda ya kuletewa ina kisanduku cha dhahabu: eneo, ada ya dereva na mahali alipo mteja. Chakula kikiwa tayari, bonyeza '🛵 Dereva / Rider', chagua dereva, kisha 'Tuma kwa dereva WhatsApp' — ujumbe wenye jina la mteja, simu, mahali, chakula na ada unaandaliwa. Utaona '🛵 Dereva ameitwa'. Kisha bonyeza '💬 WhatsApp' > 'Njiani' kumjulisha mteja. Ada inakwenda kwa dereva, si mapato ya mgahawa. / A delivery order shows a gold box with the area, the rider's fee and the customer's address. When the food is ready tap '🛵 Rider', pick a rider, then 'Send to rider' — a message with the customer's name, phone, address, food and fee is prepared. You will see '🛵 Rider called'. Then tap '💬 WhatsApp' > 'On the way' to tell the customer. The fee goes to the rider, not restaurant income." />
        <ChuoBullet title="✅ Maagizo yaliyokamilika / Done orders" body="Chini ya orodha ya Maagizo kuna kitufe 'Maagizo yaliyokamilika'. Kinaonyesha maagizo ya zamani yaliyokwisha Maliza, mapya juu, hadi 500. Tafuta kwa jina, simu au chakula. Kila agizo lina kitufe cha WhatsApp. / Below the Orders list is a 'Done orders' button. It shows older finished orders, newest first, up to 500. Search by name, phone or food. Each order has a WhatsApp button." />
        <ChuoBullet title="+ New Order / Agizo Jipya" body="Kwa maagizo yaliyofika kwa simu au ana kwa ana — jaza jina, simu, chakula, na jumla. / For orders received by phone or in-person — fill in name, phone, items, and total." />
        <ChuoBullet title="Done / Maliza (kitufe)" body="Bonyeza baada ya kukamilisha agizo — linahamia kwenye 'Done' na kutoka kwenye foleni ya 'Pending'. / Tap once an order is fulfilled — moves it to 'Done' and out of the 'Pending' queue." />
        <ChuoBullet title="Wateja wa Kudumu / Repeat Customers" body="Kadi ya dhahabu inayoonyesha wateja walioagiza mara 2+ — fikiria zawadi ndogo kwa wateja hawa waaminifu. / Gold card showing customers who've ordered 2+ times — consider a small thank-you gesture for these loyal customers." />
      </ChuoSection>

      <ChuoSection icon="👥" color={t.gr} titleSw="Waajiriwa / Staff" titleEn="Payroll, contractors & discipline" isOpen={open==="wafanya"} onToggle={()=>toggle("wafanya")}>
        <ChuoBullet title="+ Ongeza Mfanyakazi / Add Staff" body="Chagua aina: Kudumu (mshahara wa mwezi), Msimu (malipo yanayobadilika), au Mkandarasi (kwa kazi moja). / Choose type: Long-term (monthly salary), Seasonal (variable pay), or Contractor (per-job)." />
        <ChuoBullet title="💰 Lipa / Pay" body="Bonyeza kumlipa mfanyakazi — kiasi kinaingia MOJA KWA MOJA kwenye gharama za biashara (Ripoti/Akili). / Tap to pay a staff member — the amount automatically flows into business expenses (visible in Ripoti/Akili)." />
        <ChuoBullet title="✏️ Hariri / Edit" body="Badilisha jina, kazi, mshahara, au maelezo ya mfanyakazi wakati wowote. / Change name, role, salary, or notes for any staff member anytime." />
        <ChuoBullet title="🙋 Waombaji / Applicants" body="Watu wanaoomba kazi wanajaza utangulizi mfupi kwenye jikolabibijjj.com/ajira (kichupo cha Omba Kazi) — si mkataba. Hapa (Zaidi → Waombaji) unawaona, unabonyeza ✅ Mahojiano (unaandika siku/saa) au ⏳ Si Sasa, kisha unatuma WhatsApp. / People apply with a short intro at jikolabibijjj.com/ajira (Omba Kazi tab) — not a contract. Here (More → Waombaji) you see them, tap ✅ Interview (enter day/time) or ⏳ Not now, then send on WhatsApp."/>
        <ChuoBullet title="📲 Barua / Notice (WhatsApp)" body="Bonyeza 📲 Barua kwenye kadi ya mfanyakazi → chagua aina (Onyo la Mdomo, Maandishi, Mwisho, Wito wa Kusikilizwa, Kusimamishwa, Kusitisha Ajira) → andika sababu → Tuma WhatsApp. Ujumbe wa Kiswahili + Kiingereza unafunguka kwenye WhatsApp tayari; wewe bonyeza Send. Rekodi inahifadhiwa kwenye Maonyo. / Tap 📲 Barua on a staff card → pick a type → enter the reason → Send. A Swahili + English message opens in WhatsApp ready to send; you tap Send. A record is saved in Warnings history."/>
        <ChuoBullet title="⚠️ Onyo / Warning" body="Rekodi onyo la mdomo au la maandishi kwa ukiukaji wa sera — andika sababu na tarehe. Onyo zote zinahifadhiwa kwa kudumu. / Record a verbal or written warning for policy violations — write the reason and date. All warnings are saved permanently." />
        <ChuoBullet title="🚪 Toa / Remove" body="Mfanyakazi anahamishwa kwenye sehemu ya 'Zamani/Former' — HAIFUTWI kabisa. Historia yote (malipo, maonyo) inabaki. / Staff member moves to the 'Former' section — NOT deleted entirely. All history (payments, warnings) stays intact." />
        <ChuoBullet title="↩️ Rejesha / Restore (kwenye Zamani)" body="Ukimrudisha mfanyakazi wa zamani, bonyeza hii kumfanya awe hai tena. / To bring back a former employee, tap this to reactivate them." />
        <ChuoBullet title="📋 Ajira Digital" body="Kiungo cha kufungua ukurasa wa kusaini mikataba (bila PIN — kwa waajiriwa wapya). / Link to open the contract-signing page (no PIN — for new hires)." />
      </ChuoSection>

      <ChuoSection icon="✍️" color={t.pu} titleSw="Ajira / Contracts" titleEn="Signed contracts oversight" isOpen={open==="ajira"} onToggle={()=>toggle("ajira")}>
        <ChuoBullet title="Fungua Ajira Digital / Open Signing App" body="Kinafungua ukurasa wa jikolabibijjj.com/ajira ambapo watu wanaweza kusaini mikataba (waajiriwa, wadau, washirika). / Opens jikolabibijjj.com/ajira where people can sign contracts (employees, partners, business associates)." />
        <ChuoBullet title="Mikataba Iliyosainiwa / Signed Contracts List" body="Orodha ya kila mtu aliyesaini — jina, aina ya mkataba, tarehe. Bonyeza 'Angalia' kuona mkataba kamili na sahihi. / List of everyone who's signed — name, contract type, date. Tap 'Angalia' to see the full contract with signatures." />
        <ChuoBullet title="➕ Waajiriwa / ↩️ Rejesha kazini (Re-hire)" body="Kwenye kila mkataba, '➕ Waajiriwa' kinamweka mtu kwenye Waajiriwa. Ikiwa jina au simu yake tayari ipo: kama ni mfanyakazi wa ZAMANI, bonyeza '↩️ Rejesha kazini' — anarudi kazini mara moja. Kama ni mtu mwingine mwenye jina sawa, bonyeza '➕ Ni mtu mwingine? Ongeza mpya'. Kisanduku cha kijani juu kinathibitisha ✓ imehifadhiwa, au chekundu kinaeleza kwa nini HAIKUHIFADHIWA. / On each contract, '➕ Waajiriwa' adds the person to Staff. If the name or phone already exists: for a FORMER employee tap '↩️ Re-hire' — they are back at work at once. For a different person with the same name tap '➕ Different person? Add as new'. The green banner at the top confirms ✓ saved, or the red one says why it was NOT saved." />
        <ChuoBullet title="Kwa nini hii ni tofauti na Msimamizi? / Why this is separate from Msimamizi" body="Ukurasa wa /ajira HAUNA PIN kwa makusudi — ni kwa umma kusaini maombi ya kazi au ushirikiano. Msimamizi (hapa) ndiyo pekee inayoona rekodi zote. / The /ajira page intentionally has NO PIN — it's public for job/partnership applications. Only Msimamizi (here) can see all the records." />
      </ChuoSection>

      <ChuoSection icon="🙋" color={t.gr} titleSw="Waombaji / Applicants" titleEn="Hiring page, filters and decisions" isOpen={open==="waombaji"} onToggle={()=>toggle("waombaji")}>
        <ChuoBullet title="Fomu ya Omba Kazi / Application form" body="Waombaji hujaza fomu kwenye jikolabibijjj.com/ajira (kichupo cha Omba Kazi). Anauliza: jina, simu, WhatsApp, simu janja, umri (18+), jinsia, kazi, elimu, taaluma, mshahara anaotaka, majaribio ya siku 60, anapoishi, kama anajua Goba Njia Nne, uzoefu, na alitupata wapi. / Applicants fill the form at jikolabibijjj.com/ajira (Omba Kazi tab). It asks: name, phone, WhatsApp, smartphone, age (18+), gender, job, education, field of study, desired salary, 60-day probation, where they live, if they know Goba Njia Nne, experience, and how they found us." />
        <ChuoBullet title="📱 Simu Janja na WhatsApp (lazima) / Smartphone & WhatsApp (required)" body="Kila mwombaji lazima awe na simu janja na atumie WhatsApp — mawasiliano na mafunzo yanayoendelea yote yako WhatsApp. Anayejibu 'Hapana' hawezi kutuma ombi. / Every applicant must have a smartphone and use WhatsApp — all communication and ongoing training happen there. Anyone who answers 'No' cannot send the application." />
        <ChuoBullet title="Kazi 4 / The 4 jobs" body="Mpishi / Cook · Mhudumu / Waitress · Usafi wa Jumla / General Housekeeping · Mtafuta Wateja na Mpelekaji / Customer Finder & Delivery (anatafuta wateja wa chakula, anachukua oda na kuwapelekea). / Cook · Waitress · General Housekeeping · Customer Finder & Delivery (finds food customers, takes their orders and delivers)." />
        <ChuoBullet title="Tunapokea maombi ON/OFF / Hiring switch" body="Kadi ya kijani juu: bonyeza 'Zima / Turn OFF' ukiwa umejaza nafasi — ukurasa wa Omba Kazi unaonyesha 'hatupokei maombi sasa'. Bonyeza tena kuwasha. / Green card on top: tap 'Turn OFF' when positions are filled — the Apply page shows 'not hiring now'. Tap again to turn back on." />
        <ChuoBullet title="🔎 Chuja / Filter" body="Chuja kwa: Kazi, Elimu (Kidato cha 4+ hadi Shahada), Mshahara Chini (Min) na Juu (Max), Taaluma (Upishi, Utalii, Biashara, Afya, Ufundi, Ualimu, TEHAMA…), na Majaribio siku 60 (Wamekubali / Wanataka kujadili / Hawakubali). Unaweza kuchanganya vichujio. 'Futa / Clear' linaondoa vyote. Waombaji wa zamani waliokosa tataarifa hizo hawaonekani wakati wa kuchuja. Mshahara ukichujwa, wa chini zaidi anaonekana kwanza. / Filter by: Job, Education (Form 4+ up to Degree), Min and Max salary, Field of study, and 60-day probation (Accepted / Want to discuss / Declined). Combine filters freely; 'Clear' removes all. Older applicants who left those answers blank are hidden while filtering. With a salary filter, the lowest ask is shown first." />
        <ChuoBullet title="Kadi ya Mwombaji / Applicant card" body="Inaonyesha 🎓 elimu, 📚 taaluma, 💰 mshahara kwa mwezi, na majaribio: ✅ anakubali, 💬 anataka kujadili, ❌ hakubali. Kitufe '✅ Wanafaa / Good fit' kinaonyesha wanaojua Goba Njia Nne na wanaweza kufika kila siku. / Shows 🎓 education, 📚 field, 💰 monthly salary and probation: ✅ accepts, 💬 wants to discuss, ❌ declines. The '✅ Good fit' button shows people who know Goba Njia Nne and can get there daily." />
        <ChuoBullet title="Uamuzi / Decision" body="✅ Mahojiano (andika siku/saa) au ⏳ Si Sasa, kisha tuma WhatsApp. Ukimwajiri, mwongeze kwenye Waajiriwa. / ✅ Interview (enter day/time) or ⏳ Not now, then send WhatsApp. When you hire, add them to Staff." />
        <ChuoBullet title="SQL ya kuendesha mara moja / SQL to run once" body="Supabase → SQL editor: migration_applicant_education.sql na migration_applicant_probation.sql. 'Success. No rows returned' ni jibu zuri. Bila hizo, tataarifa mpya huingia kwenye ujumbe wa mwombaji lakini vichujio havifanyi kazi. / In Supabase SQL editor: migration_applicant_education.sql and migration_applicant_probation.sql. 'Success. No rows returned' is the correct answer. Without them, the new answers are saved inside the applicant's message but the filters will not work." />
      </ChuoSection>

      <ChuoSection icon="📜" color={t.pu} titleSw="Sera Zetu / Our Policy Scroll" titleEn="The blue scroll with the UJLBJ seal" isOpen={open==="sera"} onToggle={()=>toggle("sera")}>
        <ChuoBullet title="Iko wapi? / Where is it?" body="Kwenye jikolabibijjj.com/ajira → kichupo '📕 Sera za Kazi'. Ni hati ya mtindo wa kitabu cha kukunjwa, rangi ya bluu hafifu, yenye muhuri rasmi wa UJLBJ. Mtu yeyote anaweza kuisoma bila kuingia. / At jikolabibijjj.com/ajira → '📕 Sera za Kazi' tab. A scroll-style document in light blue with the official UJLBJ seal. Anyone can read it without signing in." />
        <ChuoBullet title="Mambo 13 / The 13 points" body="Yanajumuisha Amani na Heshima (hakuna mazungumzo ya siasa wala dini kazini, kwa wafanyakazi na wateja) na namba 13: tunashirikiana kufikia malengo ya pamoja — tumia ubunifu, na uwasiliane na msimamizi baada ya juhudi zote kuisha (isipokuwa usalama). / Includes Peace & Respect (no politics or religion talk at work, for staff and customers) and #13: we collaborate to reach shared goals — use creative problem-solving, and consult a supervisor only after exhausting other efforts (except safety)." />
        <ChuoBullet title="🖨️ Chapisha / 📤 Shiriki" body="Vitufe viwili chini ya hati: Chapisha (kuchapa au kuhifadhi PDF) na Shiriki (kutuma kiungo kupitia WhatsApp au kunakili). Kiungo kinafungua moja kwa moja kwenye Sera. / Two buttons under the scroll: Print (print or save as PDF) and Share (send the link by WhatsApp or copy it). The link opens straight on the policy." />
        <ChuoBullet title="Sera ya wateja / Customer policy" body="Tovuti kuu ina ukurasa wa sera wenye kipengele '7. Amani na Heshima Mgahawani' kwa wateja. / The main website policy page has '7. Amani na Heshima Mgahawani' (Peace & Respect in the restaurant) for customers." />
      </ChuoSection>

      <ChuoSection icon="⭐" color={t.gold} titleSw="Mihuri / Stamp Card" titleEn="Reward loyal customers" isOpen={open==="mihuri"} onToggle={()=>toggle("mihuri")}>
        <ChuoBullet title="Jinsi inavyofanya kazi / How it works" body="Muhuri 1 kwa kila agizo. Mteja akifikia idadi uliyoweka (mfano 10), anapata zawadi (mfano Kinywaji Bure). Mteja anaona kadi yake kwenye tovuti, tabu ya Zawadi, kwa kuingiza namba yake ya simu. / 1 stamp per order. When a customer reaches the number you set (e.g. 10) they earn the reward (e.g. a Free drink). Customers see their own card on the website, Zawadi tab, by entering their phone number." />
        <ChuoBullet title="⭐ +1 Muhuri / Stamp" body="Andika namba ya mteja (na jina ukipenda), bonyeza '⭐ +1 Muhuri'. Umekosea? Bonyeza '↩️ −1'. Tumia namba ile ile kila mara. / Type the customer's phone (and a name if you like), tap '⭐ +1 Muhuri'. Made a mistake? Tap '↩️ −1'. Always use the same number for the same customer." />
        <ChuoBullet title="🎁 Toa Zawadi / Give reward" body="Kitufe kinatokea mteja akifikia lengo. Bonyeza baada ya kumpa zawadi — mihuri inaanza upya. / The button appears when the customer reaches the goal. Tap after you hand over the reward — the card starts again." />
        <ChuoBullet title="⚙️ Mipango / Settings" body="Weka mihuri inayohitajika (3–20) na maelezo ya zawadi, kisha 'Hifadhi'. Tovuti inabadilika yenyewe. Inahitaji migration_stamp_card.sql iendeshwe mara moja kwenye Supabase. / Set stamps needed (3–20) and the reward text, then 'Hifadhi'. The website updates itself. Needs migration_stamp_card.sql run once in Supabase." />
      </ChuoSection>

      <ChuoSection icon="🌐" color={t.bl} titleSw="Tovuti / Website" titleEn="Favorites, offers and the home page" isOpen={open==="tovuti"} onToggle={()=>toggle("tovuti")}>
        <ChuoBullet title="🔥 Vipendwa vya Wateja / Crowd Favorites" body="Akili huchagua vyakula 6 vinavyouzwa zaidi, na vinywaji bora (baridi, bia, gin). Hii inaonekana kwenye ukurasa wa mwanzo. Ikiwa vilivyouzwa ni chini ya 6, au umeficha kimoja, tovuti inaongeza vyakula vya Bibi ili ubaki na 6 kila wakati. / Akili picks the 6 best-selling dishes plus the best soft drinks, beers and gin/spirits. They show on the home page. If fewer than 6 have sold, or you hid one, the site tops up with Bibi's own plates so six always show." />
        <ChuoBullet title="🔄 Sahihisha sasa / Refresh now" body="Bonyeza ili kuchapisha orodha mpya sasa hivi. Ukiona '✅ Imesahihishwa', fungua upya tovuti kuiona. (Pia hujisasisha unapofungua Msimamizi.) / Tap to publish the new list right now. When you see '✅ Imesahihishwa', reload the website to see it. (It also refreshes by itself when you open Msimamizi.)" />
        <ChuoBullet title="📌 Bandika / 👁 Ficha" body="📌 inaweka kipendwa juu. 'Ficha' inakiondoa kwenye tovuti — kipya kinachukua nafasi yake. 'Ongeza kipendwa' ni kuongeza mwenyewe. / 📌 keeps a favorite on top. 'Ficha' removes it from the website — the next one takes its place. 'Add a favorite' adds one by hand." />
        <ChuoBullet title="Picha za vipendwa / Favorite photos" body="Picha na majina vinafuata ulichoweka kwenye Menyu. Badilisha picha huko (Hariri → Pakia Picha → Hifadhi), kisha Sahihisha sasa. / Photos and names follow whatever you set in Menyu. Change the photo there (Hariri → Upload photo → Save), then tap Refresh now." />
        <ChuoBullet title="Rafu inayozunguka / The sliding shelf" body="Vipendwa vinateleza vyenyewe kama utepe wa dhahabu. Gusa tu — vinasimama mara moja, unaweza kutelezesha kulia/kushoto au kutumia mishale ‹ ›, na kubonyeza chakula chochote. Vinaanza tena sekunde 3 baada ya kuacha. / Favorites drift by themselves like the gold ribbon. Just touch — they stop at once, you can swipe left/right or use the ‹ › arrows, and tap any dish. They start again 3 seconds after you let go." />
        <ChuoBullet title="🎁 Ofa za Sasa / Current Offers" body="Ongeza ofa za tabu ya Zawadi: kichwa, maelezo, bei, na alama. Washa/zima kuonekana, au futa. / Add offers for the Zawadi tab: title, description, price and badge. Switch visibility on/off, or delete." />
        <ChuoBullet title="Bango la juu / Top banner" body="Bango la mwanzo ni video fupi (banner.mp4) yenye picha ya Jiko La Bibi kama kinga. Kubadilisha, pakia banner.mp4 mpya kwenye folda ya public kwenye GitHub. / The top banner is a short video (banner.mp4) with the Jiko La Bibi picture as backup. To change it, upload a new banner.mp4 into the public folder on GitHub." />
        <ChuoBullet title="Saa ya kufungua / Opening countdown" body="Leo ina kadi ya saa inayohesabu kwa sekunde: mgahawa ukiwa umefungwa inaonyesha muda uliobaki kufungua; ukiwa wazi inaonyesha muda uliobaki kufunga (12:00–23:00 saa za Dar es Salaam, pamoja na saa za ET). Tovuti ya wateja ina kadi hiyo hiyo chini ya vitufe vya Agiza (Kiswahili au English kufuatana na lugha ya mteja). / Leo has a live clock: when closed it counts down to opening, when open it counts down to closing (12:00–23:00 Dar time, with ET shown). The customer site shows the same card under the Order buttons, in the customer's language." />
        <ChuoBullet title="🛵 Kuleta chakula / Delivery settings" body="Zaidi > Tovuti > 'Kuleta Chakula'. (1) Kitufe cha kuwasha/kuzima kuleta — kikizimwa, kitufe cha Delivery kinatoweka kwenye tovuti. (2) Maeneo na ada: andika jina la eneo na ada (mf. 'Goba hadi km 2' 2000) kisha OK; mteja anachagua eneo na kuona ada kabla ya kuagiza. Bila maeneo, mteja anaandika mahali tu na mnakubaliana ada kwa simu. (3) Madereva: weka jina na namba ya WhatsApp ya madereva hadi 6. / Zaidi > Tovuti > 'Delivery'. (1) On/off switch — when off, the Delivery button disappears from the website. (2) Areas and fees: type an area name and fee (e.g. 'Goba up to 2 km' 2000) then OK; the customer picks an area and sees the fee before ordering. With no areas the customer just types an address and you agree the fee by phone. (3) Riders: save names and WhatsApp numbers for up to 6 riders." />
        <ChuoBullet title="🛵 Mteja analipa nini? / What does the customer pay?" body="Chakula analipa mgahawa (Lipa Namba). Ada ya kuleta analipa dereva moja kwa moja akipokea chakula. Ujumbe wa WhatsApp wa oda unaonyesha ada na jumla yote. Jumla ya agizo kwenye Msimamizi ni chakula pekee. / The food is paid to the restaurant (Lipa Namba). The delivery fee is paid to the rider on arrival. The WhatsApp order shows the fee and the grand total. The order total in Msimamizi is food only." />
        <ChuoBullet title="Gharama kwa aina / Cost groups" body="Kadi ya 'Gharama za kuendesha' sasa inatenganisha: Bidhaa (chakula na vinywaji), Uendeshaji wa kila mwezi (umeme-maji, gesi, pango, matengenezo, kodi), Mishahara, na Vifaa (TV, kamera) vilivyo peke yake. Aina zinatoka kwenye Ingiza — chagua 'Umeme-Maji' kwa bili na 'TV-Kamera' kwa vifaa. / The Cost-to-Run card now separates Product cost (food and drinks), monthly Operating (utilities, gas, rent, maintenance, lease), Salaries, and Equipment (TVs, cameras) on its own. Groups come from the Ingiza category — pick 'Umeme-Maji' for bills and 'TV-Kamera' for equipment." />
        <ChuoBullet title="Kodi (lease) kwa mwezi / Monthly lease" body="Bonyeza 'Kodi / Lease' chini ya kadi, weka jina, jumla, idadi ya miezi na mwezi wa kuanza. Mfumo unagawanya (6,000,000 ÷ 12 = 500,000 kwa mwezi) na kuingiza sehemu ya siku zilizopita kwenye gharama za uendeshaji. Usiweke pango hapa kama tayari unaliandika kwenye Ingiza. Inahitaji SQL ya 'monthly_overheads' mara moja. / Tap 'Kodi / Lease' under the card, enter name, total, months and start month. It splits the lease (6,000,000 ÷ 12 = 500,000/month) and counts the share for the days so far in operating cost. Don't add rent here if you already log it in Ingiza. Needs the 'monthly_overheads' SQL once." />
        <ChuoBullet title="Kukataa oda kwa heshima + muhuri / Decline with the stamp" body="Kwenye kitufe cha WhatsApp cha oda, chagua 'Jiko limejaa', 'Oda kubwa' au 'Nje ya saa'. Kila toleo (Kiswahili na English) lina muhuri wa nyati mweusi — mstari wa 🦄 kwenye maandishi, na kadi ya picha yenye muhuri halisi unaweza kutuma kwa 'Share stamped card'. / On an order's WhatsApp button choose 'Kitchen full', 'Too big' or 'Outside hours'. Every version (Swahili and English) carries the black-unicorn stamp — a 🦄 line in the text, and a picture card with the real stamp you can send with 'Share stamped card'." />
        <ChuoBullet title="Tataarifa ya oda mpya / New order alert" body="Oda mpya ya tovuti ikifika wakati Msimamizi iko wazi (kwenye simu au kompyuta), kadi ya kijani inashuka juu na sauti + mtetemo. Bonyeza Fungua kuiona au Jibu kutuma WhatsApp ya 'Tumepokea'. Msimamizi ikiwa imefungwa kabisa, taarifa haitafika — hiyo inahitaji mfumo wa push (hatua ya baadaye). / When a new website order arrives while Msimamizi is open (phone or laptop), a green card drops from the top with a chime and vibration. Tap Open to see it or Reply to send the Received WhatsApp. If Msimamizi is fully closed the alert will not arrive — that needs a push system (a later step)." />
      </ChuoSection>

      <ChuoSection icon="🕒" color={t.gr} titleSw="Mahudhurio / Attendance" titleEn="Staff clock-in with PIN" isOpen={open==="kazi"} onToggle={()=>toggle("kazi")}>
        <ChuoBullet title="Hatua 1-2-3 kwa mfanyakazi / 1-2-3 for staff" body="1) Fungua ukurasa wa Kazi (jikolabibijjj.com/kazi). 2) Chagua jina lako na weka PIN yako. 3) Bonyeza 'Ingia' ukifika, 'Toka' ukiondoka. Wanapaswa kuwa ndani ya eneo la mgahawa. / 1) Open the Kazi page (jikolabibijjj.com/kazi). 2) Pick your name and enter your PIN. 3) Tap 'Clock in' on arrival, 'Clock out' on leaving. Staff must be within the restaurant's area." />
        <ChuoBullet title="Tabu ya Mahudhurio / Attendance tab" body="Inaonyesha nani yuko kazini sasa, masaa ya kila mtu, na unaweza kurekebisha au kuweka PIN mpya. Kila saa inaonekana mara mbili: juu ni saa ya Tanzania (TZ), chini ni saa ya Marekani (ET). Siku ya biashara inafuata Tanzania. / Shows who is on shift now, each person's hours, and lets you fix a record or set a new PIN. Every time shows twice: Tanzania (TZ) on top, US Eastern (ET) underneath. The business day follows Tanzania." />
        <ChuoBullet title="👤 Gusa jina / Tap a name" body="Kwenye Mahudhurio, gusa jina lolote (lenye ▸) uone kuingia na kutoka kwote, saa, mapumziko, na kama sheria ya mapumziko imetimizwa. Unaweza kuongeza au kufuta mapumziko kwa mkono. / In Mahudhurio tap any name (with ▸) to see every clock-in and clock-out, hours, breaks, and whether the break rule was met. You can add or delete a break by hand." />
        <ChuoBullet title="☕ Mapumziko / Breaks (dakika 30 kwa saa 6)" body="Mfanyakazi akishaingia, kwenye /kazi anaweka PIN na kubonyeza ANZA MAPUMZIKO, kisha akirudi anaweka PIN tena na kubonyeza MALIZA MAPUMZIKO. Mfumo unahesabu: kila saa 6 kazini = dakika 30 zinazotakiwa. Ukiona ⚠️ mfanyakazi hajapumzika vya kutosha. Lazima uendeshe migration_breaks.sql mara moja kwenye Supabase. / After clocking in, staff go to /kazi, enter their PIN and tap START BREAK, then END BREAK when back. Rule: every 6 hours on duty = 30 minutes required. A ⚠️ means not enough break. Run migration_breaks.sql once in Supabase." />
        <ChuoBullet title="Mpangilio wa ukurasa / Page order" body="Vinavyotumika zaidi viko juu (Mgahawani Sasa, Saa Wiki Hii, Rekodi). Mipangilio ya mara chache (mahali, PIN, kiungo) iko chini ndani ya kitufe cha Mipangilio. / Most-used things are on top (In Now, Hours This Week, Log). Rarely-needed settings (location, PINs, link) are at the bottom inside the Settings button." />
      </ChuoSection>

      <ChuoSection icon="💎" color={t.gold} titleSw="Pointi na Malipo / Points & Pay" titleEn="Bonus points and the pay report" isOpen={open==="pointi"} onToggle={()=>toggle("pointi")}>
        <ChuoBullet title="Pointi / Points" body="Wateja wakipima wafanyakazi kupitia QR ya Maoni, pointi zinaonekana kwenye tabu ya Pointi. Pointi zinaendelea kuongezeka mwezi mzima; mwisho wa mwezi mwenye pointi nyingi anapata bonasi (asilimia ya mshahara wake — unaiweka mwenyewe, kawaida 10%). / When customers rate staff through the Feedback QR, the points show in the Points tab. Points add up all month; at month end the top scorer gets a bonus (a % of their own salary — you set it, default 10%)." />
        <ChuoBullet title="Malipo / Pay report" body="Tabu ya Malipo inaonyesha ripoti ya mwezi: kila mfanyakazi, masaa, pointi, mshahara na bonasi, pamoja na jumla. Chagua mwezi; walio tayari kulipwa wanaonyesha 'Imelipwa' ukiandika malipo yao kwenye Ingiza (kwenye Ingiza, aina ya Wafanyakazi, maelezo yaanze na jina la mfanyakazi). Kuna kitufe cha 'Nakili ripoti' kutuma WhatsApp. Hakuna hesabu za mkono. / Pick the month; staff show 'Paid' once you log their pay in Ingiza (in Ingiza, category Staff, description starting with the person's name). A 'Copy report' button lets you paste it into WhatsApp. No hand math." />
        <ChuoBullet title="💵 Weka malipo / Record payment" body="Kwenye kadi ya mfanyakazi ambaye bado ana Imebaki, bonyeza '💵 Weka malipo', hakiki kiasi (kinaanza na kiasi kilichobaki) kisha 'Thibitisha'. Inaandikwa kama gharama ya Wafanyakazi kwa mwezi wa ripoti, na kadi inageuka kijani. Ripoti pia inatambua malipo uliyoandika mwenyewe: jina kamili popote kwenye maelezo, au jina la kwanza lisilo na mwingine (mf. 'Mshahara Lucy'). Malipo ya mwezi uliopita yaliyofanywa mwanzoni mwa mwezi mpya yanahesabiwa ukiweka [2026-11] kwenye maelezo — kitufe kinafanya hivyo kiotomatiki. / On a card that still has a balance, tap '💵 Record payment', check the amount (it starts with the balance) and 'Confirm'. It is saved as a Staff expense for the report month and the card turns green. The report also recognises payments you typed yourself: the full name anywhere in the description, or a first name nobody else shares (e.g. 'Salary Lucy'). A payment for last month made early in the new month counts when the description has [2026-11] — the button adds it automatically." />
        <ChuoBullet title="👋 Walioondoka / Former staff (Malipo)" body="Chini ya kadi za Malipo kuna kisanduku cha walioondoka (waliozimwa kwenye Waajiriwa > Zamani). Kinaonyesha malipo ya mwezi huo kwa kila mmoja (jina kamili au jina la kwanza lisilo na mwingine), na malipo ya Wafanyakazi yasiyolingana na jina lolote (kwenye '❓ Hayajulikani'). Yanahesabiwa kwenye gharama zako, na unaona 'Gharama yote ya wafanyakazi'. Jumla/Imebaki za juu zinabaki za wafanyakazi wa sasa tu. / Under the Malipo cards is a box for former staff (switched off in Waajiriwa > Zamani). It shows that month's payments for each (full name, or a first name nobody else shares) and Staff payments that match no name (under '❓ Not matched'). They count in your costs, and you see 'All staff spend'. The Total/Left at the top stay for current staff only." />
      </ChuoSection>

      <ChuoSection icon="🎁" color={t.pu} titleSw="Zawadi ya Sikukuu / Festival Gift" titleEn="Mshauri the unicorn & the free item" isOpen={open==="zawadi"} onToggle={()=>toggle("zawadi")}>
        <ChuoBullet title="Nyati wa Mshauri / The unicorn" body="Nyati anakimbia kwenye tovuti na kubeba bango la sikukuu (Tanzania na dunia) wiki moja kabla. Rangi za mane zinafuata rangi za sikukuu. Mteja akimgusa, anapelekwa kwenye ukurasa wa Zawadi. Hujiendesha mwenyewe — hakuna cha kufanya. / The unicorn runs across the site carrying a festival banner (Tanzania and world events) one week ahead. Its mane follows the festival colours. When a customer taps it, they land on the Rewards page. It runs by itself — nothing to do." />
        <ChuoBullet title="Weka zawadi (Tovuti → Zawadi ya Sikukuu)" body="1) Washa swichi. 2) Chagua bidhaa hadi 8 (bila pombe). 3) Hifadhi. Imezimwa kwa kawaida. / 1) Turn the switch ON. 2) Pick up to 8 items (no alcohol). 3) Save. It is OFF by default." />
        <ChuoBullet title="Saa 72 tu / Only 72 hours" body="Zawadi inaonekana kwa wateja siku 3 kabla ya sikukuu hadi mwisho wake (sikukuu fupi tu, siku 4 au chini). Mteja anachagua bidhaa moja na kuona 'BURE' na saa inayohesabu. Bei hazibadiliki kwenye mfumo — mhudumu anatoa bidhaa bure kwa mkono. / Customers see the gift from 3 days before the festival until it ends (short festivals only, 4 days or less). The guest picks one item and sees 'FREE' with a ticking clock. No prices change in the system — staff simply hand over the item free." />
      </ChuoSection>

      <ChuoSection icon="💬" color={t.bl} titleSw="Maoni na Nafasi / Feedback & Jobs" titleEn="QR feedback and open positions" isOpen={open==="maoni"} onToggle={()=>toggle("maoni")}>
        <ChuoBullet title="Maoni / Feedback QR" body="Tabu ya Pointi ina picha ya QR — bonyeza Pakua, chapisha, ibandike mezani/kaunta. Mteja anapiga picha, anachagua aliyemhudumia na kutoa nyota. / The Points tab has the QR poster — tap Download, print it, stick it on tables/counter. The customer scans, picks who served them and gives stars." />
        <ChuoBullet title="Nafasi za Kazi / Open positions" body="Ukurasa wa Ajira unaonyesha nafasi zilizo wazi. Waombaji wanaonekana kwenye tabu ya Waombaji, ukiweza kuwakubali au kuwakataa. / The Jobs page lists open positions. Applicants appear in the Waombaji tab where you can accept or decline." />
      </ChuoSection>

      <ChuoSection icon="🧠" color={t.pu} titleSw="Mshauri / AI Advisor" titleEn="Ask Claude, Gemini, ChatGPT and Grok" isOpen={open==="mshauri"} onToggle={()=>toggle("mshauri")}>
        <ChuoBullet title="Ni nini? / What is it?" body="Tabu ya Mshauri (uso wa tabasamu 🙂) iko juu karibu na Leo. Uliza swali lolote kuhusu biashara, Goba, wateja na utamaduni, upate jibu la kibinadamu na hatua za kufanya wiki hii. / The Mshauri tab (smiling face) sits at the top next to Leo. Ask anything about the business, Goba, customers and culture and get a human answer with first steps for this week."/>
        <ChuoBullet title="AI zote kwa pamoja / All AIs together" body="Bonyeza Uliza tu. AI zote ulizounganisha (Claude, Gemini, ChatGPT, Grok) zinashauriana na unapata jibu MOJA lililounganishwa. Inachukua sekunde 15–40. 'Angalia majibu ya kila AI' inaonyesha kila moja. AI ikichelewa, unapata uchambuzi wa haraka kutoka takwimu zako. / Just tap Ask. Every connected AI answers and you get ONE merged answer in 15–40 seconds. See each AI to compare. If an AI is slow you still get a quick analysis from your numbers."/>
        <ChuoBullet title="Takwimu zako / Your numbers" body="Ukiwasha 'Tumia takwimu zangu', mshauri anaona jumla za mauzo, vyakula vinavyouzwa, gharama na siku nzuri/mbaya. HAAONI namba za simu za wateja wala majina au mishahara ya wafanyakazi. / With 'Use my numbers' on, the advisor sees sales totals, top dishes, costs and best/slowest days. It never sees customer phones, or staff names or salaries."/>
        <ChuoBullet title="Eleza biashara yako / Tell it more" body="Andika maelezo kama jiko la mkaa, mgao wa umeme, wateja wengi ni familia. Washauri wote wataisoma kila mara. / Add notes such as charcoal cooking, power cuts, family customers. Every advisor reads them each time."/>
        <ChuoBullet title="Usalama na gharama / Safety and cost" body="Funguo zinakaa Supabase tu. Kuna kikomo cha majibu kwa siku. Weka spend limit kwenye kila akaunti ya AI. AI inaweza kukosea; thibitisha kodi na sheria. / Keys stay in Supabase only. There is a daily answer limit. Set a spend limit on each AI account. AI can be wrong; check tax and legal matters."/>
      </ChuoSection>

      <ChuoSection icon="☁️" color={t.bl} titleSw="Hifadhi / Backup" titleEn="Data backup & export" isOpen={open==="hifadhi"} onToggle={()=>toggle("hifadhi")}>
        <ChuoBullet title="Download Backup / Pakua" body="Inapakua faili moja (.json) yenye kila kitu — bei, stoki, gharama, malengo, maagizo. Hifadhi mahali salama kila wiki. / Downloads one file (.json) with everything — prices, stock, costs, goals, orders. Save it somewhere safe weekly." />
        <ChuoBullet title="Mauzo CSV / Gharama CSV" body="Faili zinazofungua moja kwa moja kwenye Excel — nzuri kwa mhasibu wako. / Files that open directly in Excel — great for handing to your accountant." />
        <ChuoBullet title="Restore / Rejesha" body="Ukipoteza data, chagua faili la backup ulilopakua hapo awali kurejesha kila kitu. / If you lose data, select a previously downloaded backup file to restore everything." />
      </ChuoSection>

      <ChuoSection icon="💵" color={t.gr} titleSw="Wakala / Digital Money" titleEn="Mobile-money agent books, separate from the restaurant" isOpen={open==="wakala"} onToggle={()=>toggle("wakala")}>
        <ChuoBullet title="Ni nini? / What is it?" body="Tabu ya Wakala (Zaidi → Wakala) ni vitabu vya huduma ya pesa za kidijitali — kutuma, kutoa na kuweka pesa kwa wateja. Ni TOFAUTI kabisa na mauzo ya mgahawa: haviingii kwenye Leo, Ripoti wala Akili. / The Wakala tab (More → Wakala) keeps the books for the digital-money service. It is completely separate from restaurant sales: it never appears in Leo, Ripoti or Akili." />
        <ChuoBullet title="Maneno manne / Four words" body="Mtaji = pesa unayoweka kwenye Wakala. Kamisheni = unacholipwa na mtandao. Hasara = pesa feki, kosa au wizi. Toa = unachochukua kutoka Wakala. Mtaji si gharama — ni pesa yako iliyopo kwenye simu na droo. Faida halisi = kamisheni ukitoa hasara. / Mtaji = capital you put in. Kamisheni = commission you earn. Hasara = loss (fake note, mistake, theft). Toa = money you take out. Capital is not an expense — it sits in the wallets and till. Net profit = commission minus losses." />
        <ChuoBullet title="Hatua 1-2-3 za kuanza / Start in 3 steps" body="1) Weka Mtaji wako wa kwanza (Weka muamala → Mtaji). 2) Kila mwisho wa siku, mtu anahesabu pesa taslimu na salio la kila simu na kuandika kwenye 'Hesabu ya siku'. 3) Tabu inalinganisha jumla na 'Inayotarajiwa': ✅ imelingana, 🔴 upungufu au 🟠 ziada. / 1) Enter your first Capital (Add entry → Capital). 2) Every night someone counts the cash and each wallet and types it in 'Daily count'. 3) The tab compares the total with 'Should exist': ✅ matches, 🔴 shortage or 🟠 extra." />
        <ChuoBullet title="Upungufu ukitokea / If there is a shortage" body="Usifute hesabu. Angalia miamala ya siku hiyo kwenye Historia, uliza aliyehudumia, kisha weka 'Hasara' kama pesa imepotea kweli. Hesabu ya mwisho ndiyo inayohesabiwa. Kila rekodi ya hesabu inaonyesha jina fupi la aliyeiweka. / Don't delete the count. Check that day's entries in Historia, ask who served, then record a 'Loss' if money really went missing. The latest count is the one used. Each count shows the short name of who entered it." />
        <ChuoBullet title="📲 Hesabu kupitia /kazi / Counting on /kazi" body="Kwenye kadi ya /KAZI washa kitufe. Mfanyakazi anaweka PIN yake kwenye /kazi na kubonyeza '💵 Hesabu ya Wakala', kisha anaandika kiasi cha kila sehemu. Haoni 'Inayotarajiwa' wala hawezi kufuta. Imezimwa mpaka uiwashe. Inahitaji SQL ya /kazi mara moja kwenye Supabase. / On the /KAZI card, switch it on. Staff enter their PIN on /kazi, tap '💵 Wakala count' and type each amount. They never see 'Should exist' and cannot delete. It is off until you switch it on. Needs the /kazi SQL run once in Supabase." />
        <ChuoBullet title="Maswali kwa watoa huduma / Questions for providers" body="Kabla ya kuweka mtaji mkubwa, uliza Vodacom (M-Pesa), Tigo, Airtel na Halotel: kamisheni, mtaji wa chini, usajili, malipo ya kamisheni, nani anabeba hasara, na jinsi ya kutoka. Maswali yote yako chini ya tabu. Anza na kiasi kidogo. / Before putting in big capital, ask Vodacom (M-Pesa), Tigo, Airtel and Halotel about commission, minimum float, registration, payout timing, who carries losses and how to exit. The full list is at the bottom of the tab. Start small." />
        <ChuoBullet title="Mshauri na Wakala / Asking Mshauri" body="Uliza Mshauri 'pesa hii ni mtaji tofauti, si mapato ya mgahawa' na uzime 'Takwimu zangu' ili jibu lisilinganishwe na faida ya mgahawa. / Tell Mshauri 'this is separate seed money, not restaurant revenue' and untick 'My numbers' so the answer isn't compared with the restaurant's profit." />
      </ChuoSection>

      <ChuoSection icon="🔔" color={t.gold} titleSw="Taarifa za Simu / Phone Alerts" titleEn="Break and forgot-clock-out reminders" isOpen={open==="taarifa"} onToggle={()=>toggle("taarifa")}>
        <ChuoBullet title="Zinafanya nini? / What do they do?" body="Mfumo unatuma ujumbe kwenye simu wenyewe: kwa mfanyakazi — kumkumbusha mapumziko akiwa kazini saa 5.5, 6 na 8 bila kupumzika, na kumkumbusha kutoka akisahau (saa 12). Kwako — unaarifiwa mtu akisahau kutoka (saa 12) au akiwa saa 8 bila mapumziko. Hakuna kazi ya ziada kwako. / The system pushes messages to phones by itself: staff get break reminders at 5.5, 6 and 8 hours on duty, and a forgot-to-clock-out reminder at 12 hours. You get an alert when someone forgot to clock out (12 h) or reached 8 h with no break. No extra work for you." />
        <ChuoBullet title="Mfanyakazi anawashaje? / How staff turn it on" body="Kwenye /kazi, anaweka PIN, anabonyeza '🔔 Washa taarifa' na kuchagua Ruhusu. iPhone: lazima kwanza afungue tovuti kisha 'Add to Home Screen' (Ongeza kwenye Skrini ya Nyumbani) na aifungue kutoka hapo. Anafanya mara moja tu kwa kila simu. / On /kazi they enter their PIN, tap '🔔 Washa taarifa' and choose Allow. On iPhone they must first 'Add to Home Screen' and open it from there. Done once per phone." />
        <ChuoBullet title="Kadi yako / Your card" body="Mahudhurio → kadi ya '🔔 TAARIFA ZA SIMU': 'Washa kwenye simu hii' kwa ajili yako, 'Tuma jaribio' kuona ujumbe unafika, na 'wafanyakazi wenye taarifa n/m' kuona nani bado hajawasha. / Mahudhurio → the '🔔 PHONE ALERTS' card: 'Turn on for this phone' for you, 'Send test' to see a message arrive, and 'staff with alerts on n/m' to see who has not switched it on yet." />
        <ChuoBullet title="Muhtasari wa usiku / Nightly summary" body="Kila usiku saa 5:30 (Dar) simu yako inapata ujumbe mmoja: mauzo, gharama, faida, hesabu ya Wakala na Kikasha. Wafanyakazi hawaoni. Kuzima: Mahudhurio → TAARIFA ZA SIMU → 🌙 Muhtasari wa usiku. / Each night at 11:30 PM Dar your phone gets one message with sales, costs, profit, Wakala and inbox. Staff never see it. Turn off in Mahudhurio → PHONE ALERTS → 🌙 Nightly summary."/>
        <ChuoBullet title="⚠️ Alisahau kutoka / Forgot to clock out" body="Siku ambayo mtu hakutoka inaonekana kwenye kadi nyekundu ya Mahudhurio. Andika saa alizotoka kisha bonyeza Hifadhi — zamu inakamilika na masaa yanahesabiwa. / A day someone didn't clock out shows as a red card in Mahudhurio. Type the time they left and tap Save — the shift is closed and the hours are counted." />
        <ChuoBullet title="Haifiki? / Not arriving?" body="Simu ya mfanyakazi huenda imezuia Taarifa au Mahali. Android: Mipangilio → Programu → Chrome → Ruhusa. iPhone: Mipangilio → Programu ya tovuti → Arifa. Kisha afungue /kazi na abonyeze 'Washa taarifa' tena. / The phone may have blocked Notifications or Location. Android: Settings → Apps → Chrome → Permissions. iPhone: Settings → the web app → Notifications. Then open /kazi and tap 'Washa taarifa' again." />
      </ChuoSection>

      <ChuoSection icon="🎶" color={t.pu} titleSw="Muziki na Burudani / Music & Fun" titleEn="Be the DJ, post matches and the kids' zone" isOpen={open==="burudani"} onToggle={()=>toggle("burudani")}>
        <ChuoBullet title="🎧 Muziki (DJ) / Music" body="Weka kiungo cha YouTube (wimbo au playlist) au Spotify kisha bonyeza Cheza. Spika ni simu/tableti ya mgahawani iliyofungua ukurasa wa /muziki (bonyeza 'Gusa kuanza' mara moja). Playlist ya YouTube ndiyo njia rahisi. Spotify inahitaji Premium kwenye Chrome ya spika. / Paste a YouTube (song or playlist) or Spotify link and tap Play. The speaker is the restaurant phone/tablet with the /muziki page open (tap 'Gusa kuanza' once). A YouTube playlist is the easiest. Spotify needs Premium signed in on the speaker's Chrome." />
        <ChuoBullet title="🎉 Burudani / Entertainment" body="Zaidi → Burudani: weka mechi kubwa na matukio kwa kuandika mstari mmoja kila moja (tarehe saa jina | maelezo), au moja moja. Aina tatu: Watu wazima — Michezo, Watu wazima — Nyingine, na Watoto. Swichi za kuwasha au kuzima kila kinachoonekana kwenye tovuti ziko juu. Saa ni za Tanzania. / More → Burudani: add big matches and events one per line (date time title | details) or one by one. Three kinds: Adults — Sports, Adults — Other, and Kids. Switches at the top turn each website feature on or off. Times are Tanzania time." />
        <ChuoBullet title="Ficha au futa / Hide or delete" body="Kila kipengee kina 🙈 kuficha bila kufuta, na 🗑 kufuta. / Each item has 🙈 to hide without deleting and 🗑 to delete." />
      </ChuoSection>

      <ChuoSection icon="🔑" color={t.gold} titleSw="Mambo ya Jumla / General Navigation" titleEn="PIN, theme, and the More menu" isOpen={open==="jumla"} onToggle={()=>toggle("jumla")}>
        <ChuoBullet title="PIN ya Kuingia / Login PIN" body="Msimamizi anahitaji PIN kuingia — usimpe mtu yeyote asiyeaminika. / Msimamizi requires a PIN to enter — never share it with anyone untrusted." />
        <ChuoBullet title="🛡️ Walinzi / wasafishaji (si staff)" body="Ingiza → Gharama → chagua 'Mlinzi-Usafi', andika jina na kazi (mf. Juma - Mlinzi, Desemba), weka kiasi. Malipo yanaonekana kwenye Malipo chini ya 'Walinzi na wengine', na jumla ya mwaka kwa kila mtu na kila mwezi. / Ingiza → Expenses → 'Guard-Cleaner', type name & job, enter amount. They show in Malipo under 'Guards & other non-staff', plus year totals per person and per month." />
        <ChuoBullet title="🎉 Mapambo ya Sikukuu / Festival decoration" body="Kawaida ni otomatiki: siku 3 kabla ya sikukuu tovuti inapambwa na inaondoka sikukuu ikiisha. Unataka kudhibiti? Tovuti → Mapambo ya Sikukuu: 🔄 Otomatiki, 🚫 Zima, au ✨ Washa sikukuu moja au zaidi, kila moja na tarehe yake ya mwisho (mf. Uhuru mpaka 31 Desemba na Krismasi mpaka 2 Januari). Tarehe ikipita sikukuu hiyo inaondoka yenyewe. / Normally automatic: 3 days before a festival the site is decorated and it clears itself after. To control it: Tovuti → Festival Decorations: Auto, Off, or On for one or more festivals, each with its own end date (e.g. Uhuru until 31 Dec and Christmas until 2 Jan). After its date a festival leaves by itself." />
        <ChuoBullet title="☀️/🌙 Theme Toggle" body="Ipo juu kulia — inabadilisha kati ya mandhari nyeupe (mchana) na nyeusi (usiku). Chaguo lako linahifadhiwa. / Top-right — switches between light (day) and dark (night) themes. Your choice is remembered." />
        <ChuoBullet title="✏️ Panga tabu / Arrange tabs" body="Bonyeza Zaidi, kisha 'Panga'. Bonyeza ⬇ kwenye tabu ya mstari mkuu kuiweka Zaidi (kuihifadhi). Bonyeza kigae chenye ⬆ kuirudisha kwenye mstari mkuu (hadi tabu 12 — skrini pana inaonyesha nyingi zaidi; ◀ ▶ hubadilisha mpangilio; Leo hubaki kila mara). Mpangilio unahifadhiwa kwenye akaunti yako, kwa hiyo simu zote zinafanana. / Tap Zaidi, then 'Arrange'. Tap ⬇ on a main-bar tab to archive it in Zaidi. Tap a tile with ⬆ to bring it back to the main bar (up to 12 tabs — a wide screen shows more; ◀ ▶ changes the order; Leo always stays). The layout is saved to your account, so every phone matches." />
        <ChuoBullet title="Zaidi / More (nukta tatu)" body="Tabu za Malengo, Waajiriwa, Waombaji, Ajira, Mihuri, Wakala, Tovuti, Hifadhi na Chuo ziko hapa ili menyu isijae. Bonyeza kufungua orodha kamili. / The Malengo, Waajiriwa (Staff), Waombaji, Ajira, Mihuri (Stamps), Wakala, Tovuti (Website), Hifadhi and Chuo tabs live here to keep the main menu uncluttered. Tap to open the full list." />
        <ChuoBullet title="▸ Kadi zinakunjwa / Folding cards" body="Kwenye kila tabu ya Msimamizi, gusa kichwa cha kadi (au mshale ▸) kukunja au kufungua. Kitufe cha 'Funga zote / Fungua zote' juu ya tabu kinafanya zote kwa mara moja. Simu yako inakumbuka ulichofunga. Kadi za kila siku zinaanza wazi; za mara chache zinaanza zimefungwa. / On every Msimamizi tab, tap a card's title (or its ▸ arrow) to fold or open it. The 'Funga zote / Fungua zote' bar at the top does them all at once. Your phone remembers what you folded. Everyday cards start open; rarely used ones start closed." />
        <ChuoBullet title="🏠 Rudi kwenye tovuti / Back to the website" body="Kurasa za wafanyakazi (/kazi, /mauzo), Maoni na Ajira zina kitufe cha '🏠 Rudi kwenye tovuti' juu (na chini kwenye /kazi) kinachorudisha kwenye ukurasa mkuu wa jikolabibijjj.com. / The staff pages (/kazi, /mauzo), Maoni and Ajira have a '🏠 Back to website' button at the top (and bottom on /kazi) that returns to the jikolabibijjj.com home page." />
        <ChuoBullet title="📋 Mabadiliko / Change Log" body="Zaidi → Mabadiliko: orodha ya nani aliongeza, alibadilisha au alifuta mauzo, gharama, bei, menyu, wafanyakazi na Wakala — na lini. Mfumo wenyewe unaandika, hakuna anayeweza kuifuta. Chagua kundi juu kupunguza orodha. / More → Change Log: who added, changed or deleted sales, costs, prices, menu, staff and Wakala, and when. The database writes it; nobody can delete from it."/>
        <ChuoBullet title="👤 Mameneja / Managers" body="Zaidi → Mameneja: mpe msaidizi wako kuingia na email na neno lake la siri. Anaona tu Leo (wafanyakazi walio kazini + oda), Ingiza mauzo, Kikasha na Oda — hana pesa, faida, mishahara, bei wala mipangilio, na hawezi kubadilisha mauzo. Wewe ndiye unayetengeneza akaunti yake Supabase; usiandike neno lake la siri popote. / More → Managers: let a helper sign in with their own email and password. They only see Today (who is on shift + orders), Enter sales, Inbox and Orders — no money, profit, pay, prices or settings, and they cannot edit sales. You create their account in Supabase; never write their password anywhere."/>
        <ChuoBullet title="Back / Rudi" body="Juu kushoto — kinarudisha kwenye tovuti kuu ya wateja bila kutoka Msimamizi kabisa. / Top-left — returns to the main customer-facing website without fully exiting Msimamizi." />
        <ChuoBullet title="Exit / Toka" body="Kinafunga kikao cha Msimamizi kabisa — utahitaji PIN tena kuingia. / Fully closes the Msimamizi session — you'll need the PIN again to re-enter." />
      </ChuoSection>

      <div style={{background:t.gold+"10",border:"1px solid "+t.gold+"33",borderRadius:12,padding:"1rem",marginTop:14}}>
        <p style={{fontFamily:"sans-serif",fontSize:11,fontWeight:700,color:t.gold,marginBottom:6}}>💡 Ushauri wa Mwisho / Final Tip</p>
        <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,lineHeight:1.6,margin:0}}>
          Mtu mpya anapaswa kuanza na tabu ya Leo (kuandika mauzo), kisha Ingiza (kuandika gharama), kisha Maagizo (kutimiza maagizo ya wateja). Vitu vingine (Malengo, Akili, Waajiriwa) vinaweza kujifunza baadaye. / A new person should start with Leo (recording sales), then Ingiza (recording costs), then Maagizo (fulfilling customer orders). Everything else (Malengo, Akili, Waajiriwa) can be learned later.
        </p>
      </div>
    </div>
  );
}

/* ═══ V146: FINAL AUDIT — session access and private presentation ═══ */
// "my_role" not installed in Supabase (PGRST202 / 42883) = the manager login was never set up, so no manager can exist: the owner is let in, as before V146.
// Any other failure (network, timeout, server error, unknown answer) stays blocked.
function normalizedTabs146(keys,defaults,known,max){
  const base=Array.isArray(keys)?keys:defaults;
  return ["leo",...new Set(base.filter(k=>k!=="leo"&&known.has(k)))].slice(0,max);
}
class AdminTabBoundary146 extends Component{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<div role="alert" style={{margin:12,padding:16,borderRadius:12,background:this.props.t.cardBg,color:this.props.t.text,border:"1px solid "+this.props.t.border}}><b>Tabu haikupakia / Tab could not load</b><p style={{fontSize:12}}>Jaribu tena au fungua tabu nyingine. / Retry or open another tab. No changes were confirmed by this screen.</p><button onClick={()=>this.setState({failed:false})} style={{minHeight:44,padding:"8px 16px",border:0,borderRadius:9,background:this.props.t.gold,color:this.props.t.onGold,fontWeight:700}}>Jaribu tena / Retry</button></div>:this.props.children;}
}
function PresenterPreview146({tab,tabLabel,onExit}){
  const {t}=useT();
  const samples={leo:[["Mauzo / Sales","TZS 120,000"],["Gharama / Costs","TZS 75,000"],["Faida ya makadirio / Est. profit","TZS 45,000"],["Lengo / Target","80%"]],ripoti:[["Mauzo / Sales","TZS 840,000"],["Gharama / Costs","TZS 525,000"],["Faida ya makadirio / Est. profit","TZS 315,000"],["Margin","37.5%"]],akili:[["Chakula / Food","60%"],["Vinywaji / Drinks","40%"],["Margin","37.5%"],["Lengo / Target","80%"]],malengo:[["Lengo la leo / Daily target","TZS 150,000"],["Mfano wa mauzo / Example sales","TZS 120,000"],["Maendeleo / Progress","80%"],["Bado / Remaining","TZS 30,000"]]};
  return <div style={{padding:"12px clamp(10px,3vw,22px)",maxWidth:680,margin:"0 auto"}}><Card style={{padding:16}}><div style={{fontSize:11,fontWeight:800,color:t.gold,letterSpacing:1}}>MCHANA / PRESENTER · DEMO</div><h2 style={{fontSize:20,color:t.text,margin:"8px 0"}}>{tabLabel}</h2><p style={{color:t.dim,fontSize:12,lineHeight:1.5}}>Mfano tu; taarifa halisi na mabadiliko yamefichwa. / Sample data only. Live records, alerts, edits and exports are hidden in Presenter mode.</p>{samples[tab]?<div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{samples[tab].map(([label,value])=><ToolMetric145 key={label} label={label} value={value}/>)}</div>:<p style={{fontSize:12,color:t.dim}}>Tabu hii imefichwa wakati wa maonyesho. / This workflow is hidden during presentation.</p>}<button onClick={onExit} style={{width:"100%",minHeight:44,marginTop:12,border:"1px solid "+t.border,borderRadius:9,background:t.bg3,color:t.text,fontWeight:700}}>Rudi kwenye kazi / Exit Presenter</button></Card></div>;
}

/* ═══ MAIN ═══ */
export default function AdminPage({onExit}) {
  const {synced,lastSyncedAt,session,authReady,authEnabled,role,roleWhy,retryRole,signOut,signIn,allSales:rootSales,customItems:rootCustom,fetchRange:rootFetch,saveNote,orders:rootOrders} = useAdmin();
  // Glowing Chakula-vs-Vinywaji alerts: load the last ~16 days once signed in, then compute flags
  // Escape closes the top-most popup (every popup backdrop is marked data-modal-bd)
  useEffect(()=>{
    const h=(e)=>{ if(e.key!=="Escape") return; const all=document.querySelectorAll("[data-modal-bd]"); if(!all.length) return; e.preventDefault(); all[all.length-1].click(); };
    window.addEventListener("keydown",h); return ()=>window.removeEventListener("keydown",h);
  },[]);
  const uid=session?.user?.id||"";
  const mixFlags=useMemo(()=>[...spiritsTodayFlag(rootSales||[],rootCustom||[]),...buildMixFlags(computeWeekCmp(rootSales||[],rootCustom||[]))],[rootSales,rootCustom]);
  const [newApps,setNewApps]=useState(0);
  const [emailMode,setEmailMode]=useState(false);

  const [tabRaw,setTab]=useState("leo");

  const owner=authEnabled&&role==="owner";
  const isMgr=role==="manager";
  const MGR_TABS=["leo","ingiza","kikasha","maagizo"];
  const tab=isMgr&&!MGR_TABS.includes(tabRaw)?"leo":tabRaw;
  useEffect(()=>{if(!uid||!owner)return;const d=new Date(today()+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-16);rootFetch(dateStrET(d),today()).catch(()=>{});},[uid,owner]);
  // New applicant count is an owner-only operation, never a manager read.
  useEffect(()=>{setNewApps(0);if(!uid||!owner||tab==="waombaji")return;let off=false;(async()=>{try{const {count,error}=await SUPA.supabase.from("job_applicants").select("id",{count:"exact",head:true}).eq("status","new");if(!off&&!error&&typeof count==="number")setNewApps(count);}catch{}})();return()=>{off=true;};},[uid,owner,tab]);
  const [dark,setDark]=useState(()=>localStorage.getItem("jiko-theme")==="dark");
  function toggle(){const nd=!dark;setDark(nd);localStorage.setItem("jiko-theme",nd?"dark":"light");}
  const [presenterMode,setPresenterMode]=useState(false);
  PRES=presenterMode;
  // Presenter unmounts live tab content instead of relying on partial text masking.
  function togglePresenter(){setPresenterMode(p=>!p);setShowMore(false);setArrange(false);}
  useEffect(()=>{setPresenterMode(false);setTab("leo");setShowMore(false);setArrange(false);},[uid]);
  const t = dark ? DARK : LIGHT;
  const DEF_PRIMARY=[
    {key:"leo",    icon:"ti-home",            label:"Leo",     sub:"Today"},
    {key:"mshauri",icon:"ti-mood-smile",      label:"Mshauri", sub:"AI Advisor"},
    {key:"ingiza", icon:"ti-plus",            label:"Ingiza",  sub:"Input"},
    {key:"ripoti", icon:"ti-chart-bar",       label:"Ripoti",  sub:"Reports"},
    {key:"akili",  icon:"ti-brain",           label:"Akili",   sub:"Analytics"},
    {key:"menu",   icon:"ti-tools-kitchen-2", label:"Menyu",   sub:"Menu"},
    {key:"maagizo",icon:"ti-clipboard-list",  label:"Maagizo", sub:"Orders"},
  ];
  const DEF_MORE=[
    {key:"malengo",icon:"ti-target",          label:"Malengo", sub:"Goals"},
    {key:"wafanyakazi", icon:"ti-users", label:"Waajiriwa", sub:"Staff"},
    {key:"waombaji", icon:"ti-user-search", label:"Waombaji", sub:"Applicants"},
    {key:"ajira", icon:"ti-signature", label:"Ajira", sub:"Contracts"},
    {key:"mahudhurio", icon:"ti-clock-check", label:"Mahudhurio", sub:"Attendance"},
    {key:"pointi", icon:"ti-trophy", label:"Pointi", sub:"Points & Bonus"},
    {key:"kikasha", icon:"ti-inbox", label:"Kikasha", sub:"Sales Inbox"},
    {key:"muziki", icon:"ti-music", label:"Muziki", sub:"DJ"},
    {key:"burudani", icon:"ti-confetti", label:"Burudani", sub:"Fun"},
    {key:"malipo", icon:"ti-briefcase", label:"HR", sub:"Staff & Pay"},
    {key:"mihuri", icon:"ti-star", label:"Mihuri", sub:"Stamps"},
    {key:"wakala", icon:"ti-coin", label:"Wakala", sub:"Digital Money"},
    {key:"mabadiliko", icon:"ti-history", label:"Mabadiliko", sub:"Change Log"},
    {key:"mameneja", icon:"ti-user-shield", label:"Mameneja", sub:"Managers"},
    {key:"tovuti", icon:"ti-world", label:"Tovuti", sub:"Website"},
    {key:"backup", icon:"ti-cloud-download",  label:"Hifadhi", sub:"Backup"},
    {key:"chuo", icon:"ti-school", label:"Chuo", sub:"Training"},
  ];
  // Which tabs sit on the main bar is the owner's choice (Leo is always there). Saved on this phone AND in the Msimamizi account, so every device matches.
  const MAX_MAIN=12;
  const BASE_TABS=[...DEF_PRIMARY,...DEF_MORE];
  const [mainKeys,setMainKeys]=useState(()=>{ try{ const v=JSON.parse(localStorage.getItem("jiko-tab-main")||"null"); return Array.isArray(v)?v:null; }catch{ return null; } });
  useEffect(()=>{
    // The saved copy inside the phone's sign-in can be days old, so ask the server for the latest layout (on open, and whenever the app comes back to the screen).
    const apply=m=>{ if(Array.isArray(m)){ setMainKeys(m); try{ localStorage.setItem("jiko-tab-main",JSON.stringify(m)); }catch{} } };
    if(!owner)return;
    apply(session&&session.user&&session.user.user_metadata&&session.user.user_metadata.tab_main);
    let alive=true;
    const pull=async()=>{ try{ const {supabase}=await Promise.resolve(SUPA); if(!supabase||!authEnabled) return; const r=await supabase.auth.getUser(); if(alive&&r&&r.data&&r.data.user) apply(r.data.user.user_metadata&&r.data.user.user_metadata.tab_main); }catch{} };
    pull();
    const vis=()=>{ if(document.visibilityState==="visible") pull(); };
    document.addEventListener("visibilitychange",vis);
    return ()=>{ alive=false; document.removeEventListener("visibilitychange",vis); };
  },[uid,owner]);
  const mainList=normalizedTabs146(mainKeys,DEF_PRIMARY.map(x=>x.key),new Set(BASE_TABS.map(x=>x.key)),MAX_MAIN);
  const PRIMARY_TABS=isMgr?BASE_TABS.filter(x=>MGR_TABS.includes(x.key)):mainList.map(k=>BASE_TABS.find(x=>x.key===k));
  const MORE_TABS=isMgr?[]:BASE_TABS.filter(x=>!mainList.includes(x.key));
  const [arrange,setArrange]=useState(false);
  const [layoutSaving,setLayoutSaving]=useState(false),[layoutNotice,setLayoutNotice]=useState("");
  async function saveMain(keys){
    if(!owner||layoutSaving||presenterMode)return;
    setLayoutSaving(true);setLayoutNotice("");
    try{
      if(authEnabled){const {error}=await SUPA.supabase.auth.updateUser({data:{tab_main:keys}});if(error)throw error;}
      setMainKeys(keys);try{localStorage.setItem("jiko-tab-main",JSON.stringify(keys));}catch{}
      setLayoutNotice("✓ Mpangilio umehifadhiwa / Layout saved");
    }catch{setLayoutNotice("× Haikuhifadhiwa / Layout not saved — retry");}finally{setLayoutSaving(false);}
  }
  const shiftTab=(key,dir)=>{ const i=mainList.indexOf(key), j=i+dir; if(key==='leo'||i<0||j<1||j>=mainList.length) return; const a=[...mainList]; [a[i],a[j]]=[a[j],a[i]]; saveMain(a); };
  const moveTab=(key,toMain)=>{ if(key==="leo") return; if(toMain){ if(mainList.length>=MAX_MAIN) return; saveMain([...mainList,key]); } else saveMain(mainList.filter(k=>k!==key)); };
  const ALL_TABS=[...PRIMARY_TABS,...MORE_TABS];
  const [showMore,setShowMore]=useState(false);
  const barRef=useRef(null);
  // Give every unlabeled field a spoken name (screen readers / voice control): nearby label text, placeholder, or its type.
  useEffect(()=>{
    let tm=null;
    const run=()=>{ try{
      document.querySelectorAll('[data-adm] input:not([type=hidden]):not([aria-label]):not([aria-labelledby]),[data-adm] select:not([aria-label]):not([aria-labelledby]),[data-adm] textarea:not([aria-label]):not([aria-labelledby])').forEach(el=>{
        if(el.closest('label')) return; if(el.id&&document.querySelector('label[for="'+el.id+'"]')) return;
        let txt=""; let p=el.previousElementSibling;
        while(p&&!txt){ const x=(p.innerText||"").trim(); if(x&&x.length<80&&!p.querySelector("input,select,textarea")) txt=x; p=p.previousElementSibling; }
        if(!txt&&el.parentElement&&el.parentElement.previousElementSibling){ const x=(el.parentElement.previousElementSibling.innerText||"").trim(); if(x&&x.length<80) txt=x; }
        if(!txt) txt=el.getAttribute("placeholder")||el.title||"";
        if(!txt) txt=el.type==="date"?"Tarehe / Date":el.type==="time"?"Saa / Time":el.type==="file"?"Chagua faili / Choose file":el.type==="checkbox"?"Chaguo / Option":"Ingiza / Enter";
        el.setAttribute("aria-label",txt.replace(/\s+/g," ").slice(0,60));
      }); }catch(e){} };
    run(); const mo=new MutationObserver(()=>{ clearTimeout(tm); tm=setTimeout(run,300); });
    mo.observe(document.body,{childList:true,subtree:true});
    return ()=>{ mo.disconnect(); clearTimeout(tm); };
  },[]);
  useEffect(()=>{ try{ const b=barRef.current&&barRef.current.querySelector('[data-tab="'+tab+'"]'); if(b&&b.scrollIntoView) b.scrollIntoView({inline:"center",block:"nearest",behavior:"smooth"}); }catch(e){} },[tab]);
  const activeIsMore = MORE_TABS.some(tb=>tb.key===tab);
  // With Supabase connected: staff sign in with email + password (the session is remembered on the device).
  // Without it (local/dev): fall back to the old PIN screen.
  const locked = !session;
  if(!authEnabled)return <ThemeCtx.Provider value={{t,dark,toggle,presenterMode:false}}><div style={{padding:24,color:t.text,background:t.bg,minHeight:"100vh"}}><h2>Hakuna muunganisho / Admin connection unavailable</h2><p>Connect Supabase before signing in. Offline PIN access is disabled.</p><button onClick={onExit}>Rudi / Back</button></div></ThemeCtx.Provider>;
  if((authEnabled && !authReady)||(authEnabled && session && role===null)) return (
    <ThemeCtx.Provider value={{t,dark,toggle,presenterMode,togglePresenter}}>
      <div style={{minHeight:"100vh",background:t.pinBg,display:"flex",alignItems:"center",justifyContent:"center",color:"rgba(255,255,255,0.6)",fontFamily:"sans-serif",fontSize:13}}>Inapakia… / Loading…</div>
    </ThemeCtx.Provider>
  );
  if(authEnabled&&session&&role==="blocked")return <ThemeCtx.Provider value={{t,dark,toggle,presenterMode:false}}><div style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:20,boxSizing:"border-box",background:t.bg}}><Card style={{maxWidth:360,padding:20}}><h2 style={{color:t.text,fontSize:20,margin:0}}>Ufikiaji haujathibitishwa / Access not verified</h2><p role="alert" style={{color:t.dim,fontSize:13,lineHeight:1.5}}>Hatukuweza kuthibitisha ruhusa yako. Hakuna taarifa za mmiliki zitakazoonyeshwa. / Your role could not be verified. Owner screens remain locked.</p>{roleWhy&&<p style={{color:t.dim,fontSize:11,margin:"0 0 10px"}}>Msimbo / Code: {roleWhy}</p>}<button onClick={retryRole} style={{minHeight:44,width:"100%",background:t.gold,color:t.onGold,border:0,borderRadius:10,fontWeight:700}}>Jaribu tena / Retry</button><button onClick={signOut} style={{minHeight:44,width:"100%",marginTop:8,border:"1px solid "+t.border,borderRadius:10,background:t.bg3,color:t.text}}>Toka / Sign out</button></Card></div></ThemeCtx.Provider>;
  if(locked) return (
    <ThemeCtx.Provider value={{t,dark,toggle,presenterMode,togglePresenter}}>
      {authEnabled ? (emailMode ? <LoginGate onPin={()=>setEmailMode(false)}/> : <PinGate check={async(pin)=>{const {error}=await signIn(OWNER_LOGIN_EMAIL,OWNER_PW_PREFIX+pin);return !error;}} onEmail={()=>setEmailMode(true)}/>) : null}
    </ThemeCtx.Provider>
  );
  return (
    <ThemeCtx.Provider value={{t,dark,toggle,presenterMode,togglePresenter}}>
      <div key={uid||"local"} data-adm="1" style={{minHeight:"100vh",background:t.bg,paddingBottom:80,maxWidth:"100vw",overflowX:"clip"}}>
        <style>{`@media (max-width:480px){.adm-bk{display:none}}[data-adm] button{min-height:34px;min-width:34px}[data-adm] button:focus-visible,[data-adm] input:focus-visible,[data-adm] select:focus-visible,[data-adm] textarea:focus-visible{outline:2px solid #D4AF37;outline-offset:2px}@keyframes jikoGlow{0%,100%{box-shadow:0 0 6px 1px var(--glow,#ffb300)}50%{box-shadow:0 0 20px 5px var(--glow,#ffb300)}}@keyframes jikoPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.5);opacity:.55}}.jiko-glow{animation:jikoGlow 1.6s ease-in-out infinite}.jiko-pulse{animation:jikoPulse 1.2s ease-in-out infinite}@media (prefers-reduced-motion: reduce){.jiko-glow,.jiko-pulse{animation:none}.jiko-glow{box-shadow:0 0 12px 3px var(--glow,#ffb300)}}`}</style>
        <div style={{background:t.header,borderBottom:"1px solid "+t.border,padding:"0 12px",height:48,boxSizing:"border-box",gap:8,display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,zIndex:40,backdropFilter:"blur(12px)"}}>
          <button onClick={onExit} aria-label="Rudi / Back" style={{background:"none",border:"none",color:t.dim2,cursor:"pointer",fontFamily:"sans-serif",fontSize:13,display:"flex",alignItems:"center",gap:5,flexShrink:0,padding:"4px 2px"}}><i className="ti ti-arrow-left"/><span className="adm-bk"> Back</span></button>
          <div style={{display:"flex",flexDirection:"column",alignItems:"stretch",flex:1,minWidth:0,textAlign:"center",whiteSpace:"nowrap",overflow:"hidden"}}>
            <span style={{fontFamily:"Georgia,serif",fontSize:15,fontWeight:700,color:t.gold,display:"inline-flex",flexShrink:0,alignItems:"center",justifyContent:"center",gap:6}}><img src="/shield-sm.webp" alt="" width={18} height={20} style={{objectFit:"contain"}} onError={e=>{e.target.style.display="none";}}/>Msimamizi 🔐</span>
            <span title={APP_VERSION} style={{fontFamily:"sans-serif",fontSize:8,color:t.dim2,letterSpacing:"0.3px",overflow:"hidden",textOverflow:"ellipsis"}}>{APP_VERSION.split(",")[0]}</span>
            <span style={{fontFamily:"sans-serif",fontSize:8,letterSpacing:"0.3px",display:"block",marginTop:1,color:synced?t.gr:t.gold,overflow:"hidden",textOverflow:"ellipsis"}}>
              <span style={{width:5,height:5,borderRadius:"50%",background:synced?t.gr:t.gold,display:"inline-block",marginRight:4,verticalAlign:"middle"}}/>
              {synced?"Imesawazishwa":"Inasawazisha..."}
              {synced && lastSyncedAt && (
                <span style={{color:t.dim2}}>
                  · {dualTime(lastSyncedAt)}
                </span>
              )}
            </span>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:4,flexShrink:0}}>
            <button onClick={togglePresenter} title={presenterMode?"Presenter Mode: ON — tap to show real numbers":"Presenter Mode: OFF — tap to hide real numbers for demos"} style={{background:presenterMode?t.gold+"20":"none",border:presenterMode?"1px solid "+t.gold+"55":"1px solid transparent",borderRadius:8,color:presenterMode?t.gold:t.dim,cursor:"pointer",fontFamily:"sans-serif",fontSize:10,padding:"4px 7px",display:"flex",alignItems:"center",gap:4,fontWeight:presenterMode?700:400}}>
              <i className={"ti "+(presenterMode?"ti-eye-off":"ti-eye")} style={{fontSize:14}}/>{presenterMode?"Presenter":""}
            </button>
            <ThemeToggle/>
            {!isMgr&&<button onClick={()=>setTab("backup")} style={{background:"none",border:"none",color:t.dim,cursor:"pointer",fontFamily:"sans-serif",fontSize:11,padding:"4px 6px",display:"flex",alignItems:"center",gap:3}} title="Backup"><i className="ti ti-cloud-download" style={{fontSize:14}}/></button>}
            <button onClick={()=>{ signOut(); }} title="Toka / Sign out" aria-label="Toka / Sign out" style={{background:"none",border:"none",color:t.dim2,cursor:"pointer",fontFamily:"sans-serif",fontSize:11,display:"flex",alignItems:"center",gap:3,padding:"4px 6px"}}><i className="ti ti-logout" style={{fontSize:15}}/><span className="adm-bk">Exit</span></button>
          </div>
        </div>
        {!presenterMode&&saveNote&&<div role="status" style={{position:"fixed",top:58,left:12,right:12,maxWidth:520,margin:"0 auto",zIndex:300,padding:"10px 14px",borderRadius:12,background:saveNote.ok?"#0F766E":"#B42318",color:"#fff",fontFamily:"sans-serif",fontSize:12.5,fontWeight:700,lineHeight:1.4,boxShadow:"0 6px 22px rgba(0,0,0,0.35)",textAlign:"center"}}>{saveNote.msg}</div>}
        <div ref={barRef} style={{background:t.tabBar,borderBottom:"1px solid "+t.border,display:"flex",overflowX:"auto",scrollbarWidth:"none",position:"sticky",top:48,zIndex:39}}>
          {PRIMARY_TABS.map(tb=><button key={tb.key} data-tab={tb.key} aria-pressed={tab===tb.key} onClick={()=>setTab(tb.key)} style={{position:"relative",flex:"0 0 auto",padding:"9px 12px",border:"none",background:tab===tb.key?t.gold+"16":"none",cursor:"pointer",borderBottom:tab===tb.key?"2px solid "+t.gold:"2px solid transparent",display:"flex",flexDirection:"column",alignItems:"center",gap:1,minWidth:52,transition:"all 0.2s"}}>
            {!presenterMode&&tb.key==="waombaji"&&newApps>0&&tab!=="waombaji"&&<span className="jiko-pulse" aria-label="new applicants" style={{position:"absolute",top:4,right:8,width:10,height:10,borderRadius:"50%",background:"#ffb300",boxShadow:"0 0 8px 2px #ffb300"}}/>}
            {!presenterMode&&tb.key==="akili"&&mixFlags.length>0&&tab!=="akili"&&<span className="jiko-pulse" aria-label="alert" style={{position:"absolute",top:4,right:8,width:10,height:10,borderRadius:"50%",background:mixFlags.some(f=>f.c==="warn")?"#ffb300":"#2ecc71",boxShadow:"0 0 8px 2px "+(mixFlags.some(f=>f.c==="warn")?"#ffb300":"#2ecc71")}}/>}
            {tb.key==="mshauri"?<span style={{width:26,height:26,borderRadius:"50%",background:"#F6E7B4",border:"2px solid "+(tab===tb.key?t.gold:"transparent"),boxShadow:tab===tb.key?"0 0 0 2px "+t.gold+"44":"none",display:"grid",placeItems:"center",boxSizing:"border-box"}}><Unicorn size={17}/></span>:<i className={"ti "+tb.icon} style={{fontSize:17,color:tab===tb.key?t.gold:t.dim2}}/>}
            <span style={{fontFamily:"sans-serif",fontSize:"11px",fontWeight:700,color:tab===tb.key?t.gold:t.text,whiteSpace:"nowrap"}}>{tb.label}</span>
            <span style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:600,color:tab===tb.key?t.gold:t.dim,whiteSpace:"nowrap"}}>{tb.sub}</span>
          </button>)}
          {!isMgr&&<button onClick={()=>setShowMore(true)} aria-label="Zaidi / More" style={{position:"sticky",right:0,marginLeft:"auto",zIndex:3,flex:"0 0 auto",padding:"8px 12px",border:"none",background:t.tabBar,boxShadow:"-10px 0 10px -6px rgba(0,0,0,0.22)",cursor:"pointer",borderBottom:activeIsMore?"2px solid "+t.gold:"2px solid transparent",display:"flex",flexDirection:"column",alignItems:"center",gap:1,minWidth:56,transition:"all 0.2s"}}>
            {!presenterMode&&newApps>0&&!activeIsMore&&<span className="jiko-pulse" aria-label="new applicants" style={{position:"absolute",top:4,right:8,width:10,height:10,borderRadius:"50%",background:"#ffb300",boxShadow:"0 0 8px 2px #ffb300"}}/>}
            <i className="ti ti-dots" style={{fontSize:17,color:activeIsMore?t.gold:t.dim2}}/>
            <span style={{fontFamily:"sans-serif",fontSize:"11px",fontWeight:700,color:activeIsMore?t.gold:t.text,whiteSpace:"nowrap"}}>{activeIsMore ? (MORE_TABS.find(tb=>tb.key===tab)||{}).label : "Zaidi"}</span>
            <span style={{fontFamily:"sans-serif",fontSize:"9px",fontWeight:600,color:activeIsMore?t.gold:t.dim,whiteSpace:"nowrap"}}>More</span>
          </button>}
        </div>
        {showMore && (
          <div data-modal-bd="1" style={{position:"fixed",inset:0,background:"rgba(3,11,24,0.7)",zIndex:200,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={e=>{if(e.target===e.currentTarget){setShowMore(false);setArrange(false);}}}>
            <div style={{background:t.bg2,borderRadius:"20px 20px 0 0",padding:"0 14px calc(24px + env(safe-area-inset-bottom,0px))",width:"100%",maxWidth:520,maxHeight:"min(calc(100vh - 12px), calc(100dvh - 12px))",overflowY:"auto",overscrollBehavior:"contain",WebkitOverflowScrolling:"touch",boxSizing:"border-box",boxShadow:"0 -10px 40px rgba(0,0,0,0.4)"}}>
              <div style={{position:"sticky",top:0,zIndex:2,background:t.bg2,padding:"18px 0 8px",margin:"0 -14px 4px",paddingLeft:14,paddingRight:14}}>
              <div style={{width:36,height:4,background:t.border,borderRadius:99,margin:"-8px auto 12px"}}/>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,margin:"0",paddingLeft:6}}>
                <p style={{fontFamily:"sans-serif",fontSize:"10px",fontWeight:700,color:t.dim2,textTransform:"uppercase",letterSpacing:"1px",margin:0}}>{arrange?"Panga tabu / Arrange tabs":"Zaidi / More Options"}</p>
                <button disabled={presenterMode||layoutSaving} onClick={()=>setArrange(v=>!v)} style={{fontFamily:"sans-serif",fontSize:11.5,fontWeight:800,padding:"7px 12px",borderRadius:99,cursor:"pointer",border:"1.5px solid "+t.gold,background:arrange?t.gold:"transparent",color:arrange?(dark?"#1a1200":"#fff"):t.gold}}>{arrange?"✓ Maliza / Done":"✏️ Panga / Arrange"}</button>
              </div>
              </div>
              {layoutNotice&&!presenterMode&&<p role="status" style={{fontSize:12,color:t.dim}}>{layoutNotice}</p>}{arrange&&(<div style={{marginBottom:12}}>
                <p style={{fontFamily:"sans-serif",fontSize:11,color:t.dim,lineHeight:1.5,margin:"0 4px 8px"}}>Mstari mkuu / Main bar ({mainList.length}/{MAX_MAIN}) — ◀ ▶ hubadilisha mpangilio, ⬇ huiweka Zaidi (kuihifadhi). Bonyeza kigae chenye ⬆ chini kuiongeza kwenye mstari mkuu. / ◀ ▶ changes the order, ⬇ archives it in Zaidi. Tap a ⬆ tile below to add it to the main bar. Wide screen = more room: add as many as you like (up to {MAX_MAIN}).</p>
                <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
                  {PRIMARY_TABS.map(tb=>(<span key={tb.key} style={{display:"inline-flex",alignItems:"center",gap:6,padding:"7px 8px 7px 12px",borderRadius:99,border:"1.5px solid "+t.border,fontFamily:"sans-serif",fontSize:12,fontWeight:700,color:t.text}}>{tb.label}{tb.key==="leo"?<span style={{fontSize:10,color:t.dim2}}>🔒</span>:<><button onClick={()=>shiftTab(tb.key,-1)} aria-label={"Sogeza "+tb.label+" kushoto"} style={{border:"none",background:"transparent",color:t.dim,borderRadius:99,padding:"5px 6px",fontSize:13,fontWeight:800,cursor:"pointer",minHeight:28}}>◀</button><button onClick={()=>shiftTab(tb.key,1)} aria-label={"Sogeza "+tb.label+" kulia"} style={{border:"none",background:"transparent",color:t.dim,borderRadius:99,padding:"5px 6px",fontSize:13,fontWeight:800,cursor:"pointer",minHeight:28}}>▶</button><button onClick={()=>moveTab(tb.key,false)} aria-label={"Hamisha "+tb.label+" Zaidi"} style={{border:"none",background:t.gold+"33",color:t.gold,borderRadius:99,padding:"5px 9px",fontSize:13,fontWeight:800,cursor:"pointer",minHeight:28}}>⬇</button></>}</span>))}
                </div>
                {mainList.length>=MAX_MAIN&&<p style={{fontFamily:"sans-serif",fontSize:10.5,color:t.rd,margin:"6px 4px 0"}}>Mstari mkuu umejaa ({MAX_MAIN}). Weka moja Zaidi kwanza. / Main bar is full — archive one first.</p>}
              </div>)}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                {MORE_TABS.map(tb=>(
                  <button key={tb.key} onClick={()=>{ if(arrange){ moveTab(tb.key,true); return; } setTab(tb.key);setShowMore(false);}} style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center",gap:6,padding:"16px 8px",borderRadius:14,border:"1.5px solid "+(tab===tb.key?t.gold:t.border),background:tab===tb.key?t.gold+"12":t.bg4,cursor:"pointer"}}>
                    {!presenterMode&&tb.key==="waombaji"&&newApps>0&&<span className="jiko-glow" style={{"--glow":"#ffb300",position:"absolute",top:6,right:8,minWidth:20,height:20,borderRadius:10,background:"#ffb300",color:"#3a2a00",fontFamily:"sans-serif",fontSize:11,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 5px"}}>{newApps}</span>}
                    {arrange&&<span style={{position:"absolute",top:6,left:8,fontFamily:"sans-serif",fontSize:11,fontWeight:800,color:mainList.length>=MAX_MAIN?t.dim2:t.gold}}>⬆</span>}
                    <i className={"ti "+tb.icon} style={{fontSize:24,color:tab===tb.key?t.gold:t.dim}}/>
                    <span style={{fontFamily:"sans-serif",fontSize:13,fontWeight:700,color:tab===tb.key?t.gold:t.text}}>{tb.label}</span>
                    <span style={{fontFamily:"sans-serif",fontSize:10,color:t.dim2}}>{tb.sub}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {uid&&!presenterMode&&<OrderAlert orders={rootOrders} onOpen={()=>setTab("maagizo")}/>}
        {uid&&owner&&!presenterMode&&<AttRequestBanner/>}
        {presenterMode?<PresenterPreview146 tab={tab} tabLabel={(ALL_TABS.find(x=>x.key===tab)||{}).label||"Msimamizi"} onExit={togglePresenter}/>:<AdminTabBoundary146 key={uid+":"+tab} t={t}>
        {["leo","ingiza","ripoti","malengo","akili","waombaji","mahudhurio","pointi","malipo","mihuri","wakala","tovuti"].includes(tab)&&<FoldBar/>}
        {tab==="leo"    &&(isMgr?<ManagerHome onGoTo={k=>{ if(MGR_TABS.includes(k)) setTab(k); }}/>:<LeoTab onGoTo={setTab} flags={mixFlags}/>)}
        {tab==="ingiza" &&<IngizaTab mgr={isMgr}/>}
        {tab==="kikasha" &&<KikashaWrap mgr={isMgr}/>}
        {tab==="muziki" &&<MusicWrap/>}
        {tab==="burudani" &&<BurudaniWrap/>}
        {tab==="ripoti" &&<RipodiTab/>}
        {tab==="malengo"&&<MalengoTab/>}
        {tab==="akili"  &&<AkiliTab/>}
        {tab==="menu"   &&<MenuTab/>}
        {tab==="maagizo"&&<MaagizoTab/>}
        {tab==="wafanyakazi" &&<WafanyakaziTab/>}
        {tab==="waombaji" &&<ApplicantsTab onCount={setNewApps}/>}
        {tab==="mahudhurio" &&<AttendanceTab/>}
        {tab==="pointi" &&<PointsTab/>}
        {tab==="malipo" &&<PayReportTab onNav={setTab}/>}
        {tab==="mihuri" &&<StampsTab/>}
        {tab==="wakala" &&<WakalaTab/>}
        {tab==="mabadiliko" &&<ChangeLogTab/>}
        {tab==="mameneja" &&!isMgr&&<ManagersTab/>}
        {tab==="mshauri" &&<AdvisorTab/>}
        {tab==="tovuti" &&<StorefrontTab/>}
        {tab==="ajira" &&<AjiraTab/>}
        {tab==="backup" &&<BackupTab/>}
        {tab==="chuo" &&<ChuoTab/>}
        </AdminTabBoundary146>}
      </div>
    </ThemeCtx.Provider>
  );
}
