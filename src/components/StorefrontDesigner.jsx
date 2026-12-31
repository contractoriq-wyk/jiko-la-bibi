import { useEffect, useRef, useState } from "react";
import { defaultDesign, normalizeDesign, sameDesign, SECTIONS, NAV_ITEMS, THEMES, moveEntry, readDesign, writeDesign } from "../lib/storefrontDesign";
import { useAdmin } from "../admin/AdminContext";

const titles={sections:["Sehemu","Sections"],navigation:["Tabu","Navigation"],style:["Muonekano","Style"],preview:["Hakiki","Preview"]};
const validTabs=Object.keys(titles);
const bi=(sw,en)=>sw+" / "+en;
function Icon({name}){return <i className={"ti ti-"+name} aria-hidden="true"/>;}
function Button({children,onClick,disabled=false,kind="",label}){return <button type="button" className={"sfd-btn "+kind} onClick={onClick} disabled={disabled} aria-label={label}>{children}</button>;}
function DraftPreview({draft}){
  const frame=useRef(null),[width,setWidth]=useState(412),[lang,setLang]=useState("sw");
  const message=useRef({});message.current={type:"jiko-design-preview-v148",design:normalizeDesign(draft),lang};
  const send=()=>frame.current?.contentWindow?.postMessage(message.current,window.location.origin);
  useEffect(()=>{
    const ready=e=>{if(e.origin===window.location.origin&&e.source===frame.current?.contentWindow&&e.data?.type==="jiko-design-ready-v148")send();};
    window.addEventListener("message",ready);return()=>window.removeEventListener("message",ready);
  },[]);
  useEffect(()=>{send();},[draft,lang]);
  return <div className="sfd-preview">
    <div className="sfd-preview-controls"><label>{bi("Kifaa","Device")} <select value={width} onChange={e=>setWidth(Number(e.target.value))}><option value={360}>360 px · Phone</option><option value={412}>412 px · Phone</option><option value={720}>720 px · Foldable</option><option value={1100}>1100 px · Desktop</option></select></label>
      <label>{bi("Lugha","Language")} <select value={lang} onChange={e=>setLang(e.target.value)}><option value="sw">Kiswahili</option><option value="en">English</option></select></label></div>
    <p className="sfd-help">Hakiki tu; hakuna oda halisi. / Read-only preview. Scroll sideways for wider devices.</p>
    <div className="sfd-frame-scroll" tabIndex={0} aria-label="Restaurant website preview horizontal scroll">
      <iframe ref={frame} onLoad={send} src="/?design-preview=148" title="Restaurant website draft preview" width={width} height={740} sandbox="allow-scripts allow-same-origin" />
    </div>
  </div>;
}

export default function StorefrontDesigner({renderPhotoPicker}){
  const {session}=useAdmin();
  const uid=session?.user?.id||"";
  const localKey="jiko-sfd-draft-v148:"+uid;
  const [tab,setTab]=useState("sections"),[draft,setDraft]=useState(defaultDesign),[row,setRow]=useState(null);
  const [status,setStatus]=useState(""),[loadError,setLoadError]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [saved,setSaved]=useState(null),[stale,setStale]=useState(null),[expanded,setExpanded]=useState(true);
  const [drag,setDrag]=useState(null);
  const busyRef=useRef(false),loadSerial=useRef(0),touchDrag=useRef(null);
  const normalized=normalizeDesign(draft);
  const dirty=row?!sameDesign(draft,row.published):true;
  const draftSaved=saved&&sameDesign(draft,saved);
  const ready=!!uid&&!!row&&!loadError&&!loading&&!stale;
  async function load({restoreLocal=true}={}){
    const no=++loadSerial.current;setLoading(true);setLoadError("");setStatus("");
    let local=null;
    if(restoreLocal&&uid){try{local=JSON.parse(localStorage.getItem(localKey)||"null");}catch{/* unavailable */}}
    try{
      const v=await readDesign();
      if(no!==loadSerial.current)return;
      setRow(v);setStale(null);
      if(local?.design&&local.revision===v.revision){const d=normalizeDesign(local.design);setDraft(d);setSaved(d);}
      else {setDraft(v.published);setSaved(null);if(local?.design)setStale(normalizeDesign(local.design));}
    }catch(e){
      if(no!==loadSerial.current)return;
      setRow(null);setLoadError(String(e.message||e).slice(0,200));
      if(local?.design){const d=normalizeDesign(local.design);setDraft(d);setSaved(d);}
    }finally{if(no===loadSerial.current)setLoading(false);}
  }
  useEffect(()=>{load();return()=>{loadSerial.current++;};},[uid]); // owner account changes remount the draft
  const change=(patch)=>setDraft(old=>({...old,...patch}));
  const reorder=(type,from,to)=>setDraft(old=>{
    const n=normalizeDesign(old),list=n[type],moved=list[from],out=moveEntry(list,from,to);
    return {...old,[type]:out,...(type==="sections"&&moved==="countdown"&&from!==to?{clock:"separate"}:{})};
  });
  const toggle=(k)=>setDraft(old=>({...old,hidden:old.hidden.includes(k)?old.hidden.filter(i=>i!==k):[...old.hidden,k]}));
  function startDrag(e,type,index){
    e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",type+":"+index);setDrag({type,index});
  }
  function drop(e,type,index){
    e.preventDefault();
    if(drag?.type===type)reorder(type,drag.index,index);
    setDrag(null);
  }
  function gripProps(type,index){
    return {
      draggable:!busy,
      onDragStart:e=>startDrag(e,type,index),onDragEnd:()=>setDrag(null),
      onPointerDown:e=>{
        if(e.pointerType==="mouse"||busy)return;
        e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
        touchDrag.current={type,index};setDrag({type,index});
      },
      onPointerUp:e=>{
        if(e.pointerType==="mouse"||!touchDrag.current)return;
        const source=touchDrag.current;touchDrag.current=null;setDrag(null);
        const target=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-sfd-drag-type]");
        if(target?.dataset.sfdDragType===source.type)reorder(source.type,source.index,Number(target.dataset.sfdDragIndex));
      },
      onPointerCancel:()=>{touchDrag.current=null;setDrag(null);},
    };
  }
  function saveDraft(){
    if(!uid){setStatus("Owner account required to save a draft.");return;}
    try{localStorage.setItem(localKey,JSON.stringify({revision:row?.revision??null,design:normalized}));setSaved(normalized);setStatus("✓ Rasimu imehifadhiwa kwenye kifaa hiki / Draft saved on this device.");}
    catch{setStatus("✕ Draft could not be saved on this device.");}
  }
  async function publish(){
    if(!ready||busyRef.current||!dirty)return;
    if(!window.confirm("Chapisha mabadiliko kwa wateja wote? / Publish this design to all customers?"))return;
    busyRef.current=true;setBusy(true);setStatus("");
    try{
      const updated=await writeDesign(normalized,row.revision);
      setRow(updated);setDraft(updated.published);setSaved(null);
      try{localStorage.removeItem(localKey);}catch{/* optional */}
      setStatus("✓ Imechapishwa / Published. Customers see the update on refresh or within about one minute on an active page.");
    }catch(e){
      setStatus("✕ Haijachapishwa / Not confirmed: "+String(e.message||e));
      if(/another device/i.test(String(e.message)))setLoadError("A newer revision is available. Save draft, then reload live.");
    }finally{busyRef.current=false;setBusy(false);}
  }
  function restorePrevious(){
    if(!row?.previous||busy)return;
    if(!window.confirm("Pakia muonekano uliopita kama rasimu? / Load previous published design into the draft?"))return;
    setDraft(row.previous);setStatus("Previous design loaded as a draft. Preview, then publish to restore.");
  }
  function reload(){
    if(dirty&&!draftSaved&&!window.confirm("Discard unsaved changes and reload live design?"))return;
    load({restoreLocal:true});
  }
  function reset(){
    if(!window.confirm("Rudisha muonekano wa Signature kwenye rasimu? / Reset draft to Signature defaults?"))return;
    setDraft(defaultDesign());setStale(null);setStatus("Default design loaded as draft. Publish only after preview.");
  }
  const navPreview=normalized.nav.map(k=>NAV_ITEMS.find(v=>v.key===k));
  function rowControls(type,i,k){
    return <div className="sfd-row-controls">
      {type==="sections"&&<Button label={(normalized.hidden.includes(k)?"Show ":"Hide ")+k} onClick={()=>toggle(k)} kind="sfd-icon"><Icon name={normalized.hidden.includes(k)?"eye-off":"eye"}/></Button>}
      <Button label={"Move "+k+" up"} disabled={i===0} onClick={()=>reorder(type,i,i-1)} kind="sfd-icon"><Icon name="chevron-up"/></Button>
      <Button label={"Move "+k+" down"} disabled={i===normalized[type].length-1} onClick={()=>reorder(type,i,i+1)} kind="sfd-icon"><Icon name="chevron-down"/></Button>
    </div>;
  }
  function dragProps(type,index){return {"data-sfd-drag-type":type,"data-sfd-drag-index":index,onDragOver:e=>{if(drag?.type===type){e.preventDefault();e.dataTransfer.dropEffect="move";}},onDrop:e=>drop(e,type,index)};}
  return <section className="sfd" aria-label="Restaurant Website Designer">
    <div className="sfd-head"><div><h2>Restaurant Website Designer</h2><p>Muonekano wa Mgahawa</p></div>
      <span className="sfd-badge">{loading?"Loading…":!ready?"Not connected":draftSaved?"Draft saved":dirty?"Unsaved draft":"Live"}</span></div>
    <div className="sfd-toolbar"><Button onClick={()=>setExpanded(v=>!v)}>{expanded?bi("Ficha","Collapse"):bi("Fungua","Open")} <Icon name={expanded?"chevron-up":"chevron-down"}/></Button>
      <Button disabled={loading||busy} onClick={reload}><Icon name="refresh"/> {bi("Sasisha","Reload")}</Button></div>
    {!expanded?null:<>
    {loading&&<p className="sfd-help">Inapakia muonekano wa tovuti / Loading published design…</p>}
    {loadError&&<p className="sfd-warning" role="alert">Publishing unavailable. Run the V148 Supabase migration and verify owner access. {loadError}</p>}
    {stale&&<div className="sfd-warning">A newer live design exists. Your saved draft was based on an earlier version. <div className="sfd-tools"><Button onClick={()=>{setDraft(stale);setSaved(null);setStale(null);setStatus("Saved draft applied to current revision. Review before publishing.");}}>Use old draft</Button><Button onClick={()=>{setStale(null);setSaved(null);try{localStorage.removeItem(localKey);}catch{/* ignore */}}}>Use live design</Button></div></div>}
    <div className="sfd-tabs" role="group" aria-label="Designer panel">
      {validTabs.map(k=><button key={k} type="button" aria-pressed={tab===k} className={tab===k?"is-selected":""} onClick={()=>setTab(k)}>{titles[k][0]}<small>{titles[k][1]}</small></button>)}
    </div>
    <fieldset disabled={busy||loading} className="sfd-fieldset">
    {tab==="sections"&&<div>
      <h3>{bi("Mpangilio wa nyumbani","Homepage arrangement")}</h3>
      <p className="sfd-help">Buruta au tumia mishale; jicho linaficha sehemu. / Drag or use arrows; the eye hides a section.</p>
      {normalized.sections.map((k,i)=>{
        const meta=SECTIONS.find(v=>v[0]===k),hidden=normalized.hidden.includes(k);
        const attached=k==="countdown"&&normalized.clock!=="separate"&&!normalized.hidden.includes("showcase");
        return <div key={k} {...dragProps("sections",i)}>
          <div className={"sfd-row "+(k==="countdown"?"sfd-clock-row ":"")+(hidden?"sfd-hidden ":"")+(drag?.type==="sections"&&drag.index===i?"sfd-dragging":"")}>
            <span {...gripProps("sections",i)} className="sfd-grip" title="Drag to reorder"><Icon name="grip-vertical"/></span>
            <div className="sfd-row-label"><b>{meta[1]}</b><small>{meta[2]}{attached?" · "+(normalized.clock==="beside"?"Beside photo":"Below photo"):""}{hidden?" · Hidden":""}</small></div>
            {rowControls("sections",i,k)}
          </div>
          {k==="countdown"&&!hidden&&<div className="sfd-inset">
            <b>{bi("Nafasi ya saa","Countdown position")}</b>
            <div className="sfd-segment">{[["beside","Pembeni","Next to photo"],["below","Chini","Below photo"],["separate","Peke yake","Separate"]].map(([v,sw,en])=><button key={v} type="button" aria-pressed={normalized.clock===v} onClick={()=>change({clock:v})}>{sw}<small>{en}</small></button>)}</div>
            <label className="sfd-inline-label">{bi("Ukubwa","Size")}<select value={normalized.clockSize} onChange={e=>change({clockSize:e.target.value})}><option value="compact">Compact</option><option value="standard">Standard</option><option value="large">Large</option></select></label>
            <p className="sfd-help">Saa iliyounganishwa hufuata picha. Ukisogeza saa kwa mishale, inakuwa sehemu tofauti. / Attached timer follows the picture. Moving the timer row makes it separate.</p>
          </div>}
        </div>;
      })}
      <h3>{bi("Tabu za chini","Bottom navigation")}</h3>
      <div className="sfd-mini-nav">{navPreview.map(n=><div key={n.key}><Icon name={n.icon.replace("ti-","")}/><small>{n.sw}</small></div>)}</div>
      <Button onClick={()=>setTab("navigation")}>{bi("Panga tabu","Reorder tabs")} <Icon name="arrow-right"/></Button>
    </div>}
    {tab==="navigation"&&<div><h3>{bi("Panga tabu","Reorder navigation")}</h3><p className="sfd-help">All essential tabs stay available. Burudani respects its existing on/off setting. Desktop cart stays beside the language switch.</p>
      {navPreview.map((n,i)=><div key={n.key} className={"sfd-row "+(drag?.type==="nav"&&drag.index===i?"sfd-dragging":"")} {...dragProps("nav",i)}><span className="sfd-grip" {...gripProps("nav",i)}><Icon name="grip-vertical"/></span><Icon name={n.icon.replace("ti-","")}/><div className="sfd-row-label"><b>{n.sw}</b><small>{n.en}</small></div>{rowControls("nav",i,n.key)}</div>)}</div>}
    {tab==="style"&&<div>
      <h3>{bi("Rangi na fonti","Colors and fonts")}</h3>
      <div className="sfd-themes">{Object.entries(THEMES).map(([key,t])=><button key={key} type="button" aria-pressed={normalized.theme===key} onClick={()=>change({theme:key})}><span style={{background:t.bg}}/><span style={{background:t.panel}}/><span style={{background:t.gold}}/><b>{t.name}</b></button>)}</div>
      <label className="sfd-inline-label">{bi("Fonti","Font")}<select value={normalized.font} onChange={e=>change({font:e.target.value})}><option value="serif">Signature serif</option><option value="sans">Modern sans</option><option value="classic">Classic serif</option></select></label>
      <h3>{bi("Bango","Banner")}</h3><p className="sfd-help">Pakia picha mpya, au rudisha bango la asili (video). / Upload a still image, or remove it to restore the original animated banner.</p>
      {renderPhotoPicker?.({value:normalized.banner,onChange:v=>change({banner:v})})}
      <h3>{bi("Maandishi","Welcome and order text")}</h3>
      <div className="sfd-inputs">{[["headlineSw","Kichwa (SW)",42],["accentSw","Kichwa cha rangi (SW)",42],["descriptionSw","Maelezo (SW)",110],["orderSw","Kitufe cha agizo (SW)",60],["headlineEn","Headline (EN)",42],["accentEn","Accent headline (EN)",42],["descriptionEn","Description (EN)",110],["orderEn","Order button (EN)",60]].map(([key,label,max])=><label key={key}>{label}<input value={draft[key]??""} maxLength={max} onChange={e=>change({[key]:e.target.value})}/></label>)}</div>
    </div>}
    {tab==="preview"&&<DraftPreview draft={draft}/>}
    </fieldset>
    <div className="sfd-tools">
      <Button disabled={loading||busy} onClick={reset}>{bi("Rudisha asili","Reset default")}</Button>
      <Button disabled={loading||busy||!row?.previous} onClick={restorePrevious}>{bi("Muonekano uliopita","Previous design")}</Button>
    </div>
    <div className="sfd-actions">
      <Button disabled={busy||loading} onClick={saveDraft}>{bi("Hifadhi rasimu","Save draft")}</Button>
      <Button disabled={busy||loading} onClick={()=>setTab("preview")}>{bi("Hakiki","Preview")}</Button>
      <Button kind="sfd-publish" disabled={!ready||busy||!dirty} onClick={publish}>{busy?bi("Inachapisha…","Publishing…"):bi("Chapisha","Publish changes")}</Button>
    </div>
    {row&&<p className="sfd-help">Live revision {row.revision} · {new Date(row.updated_at).toLocaleString("en-GB",{timeZone:"Africa/Dar_es_Salaam"})} EAT</p>}
    {status&&<p className={status.startsWith("✕")?"sfd-warning":"sfd-message"} role="status">{status}</p>}
    </>}
  </section>;
}
