import {useEffect,useMemo,useRef,useState} from "react";
import {supabase} from "../lib/supabase";
import {verifyAdminRole,validBusinessDate} from "../lib/adminIntegrity";
import {businessDate,shiftDay,weekToDate,WEEK_LABEL} from "../lib/reportingCalendar";

export const units=["kg","g","L","ml","pcs","bag","crate","box","bunch","other"];
export const stockKey=(name,unit)=>String(name??"").trim().toLowerCase()+"|"+unit;
export const quantity=v=>v===null||v===undefined||String(v).trim()===""?null:/^\d{1,7}(\.\d{1,3})?$/.test(String(v))&&Number(v)<=1000000?Number(v):NaN;
const round=v=>Math.round(v*1000)/1000;
export function purchaseGroups(rows=[]){
  const map=new Map();
  for(const p of rows){
    const d=p.details||{},name=String(d.name??"").trim(),unit=d.unit,q=quantity(d.quantity);
    if(!name||!units.includes(unit)||!Number.isFinite(q)||q<=0)throw Error("Invalid ingredient purchase; correct the purchase record first.");
    const key=stockKey(name,unit),old=map.get(key)||{name,unit,qty:0};
    old.qty=round(old.qty+q);map.set(key,old);
  }
  return map;
}
export function lineResult(row,groups){
  const purchased=groups.get(stockKey(row.name,row.unit))?.qty||0;
  const [opening,used,waste,closing]=["opening","used","waste","closing"].map(k=>quantity(row[k]));
  const complete=[opening,used,waste,closing].every(Number.isFinite);
  const expected=complete?round(opening+purchased-used-waste):null;
  return {purchased,expected,difference:complete?round(closing-expected):null,complete};
}
export function paymentResult(source){
  const s=source?.sales||{},splits=source?.splits||[];
  const gross=s.total===null||s.total===undefined?null:Number(s.total);
  if(!Number.isFinite(gross)||Number(s.invalid)>0||splits.length>1)return {status:"invalid",gross,paid:null,difference:null};
  if(!splits.length)return {status:s.count?"missing":"no-records",gross,paid:null,difference:null};
  const a=splits[0],l=a.lipa==null?NaN:Number(a.lipa),c=a.mkononi==null?NaN:Number(a.mkononi);
  if(!Number.isFinite(l)||!Number.isFinite(c)||l<0||c<0)return {status:"invalid",gross,paid:null,difference:null};
  const paid=l+c,difference=paid-gross;return {status:difference!==0?"difference":s.count?"match":"no-records",gross,paid,difference};
}
const blank=(name="",unit="kg",opening="")=>({name,unit,opening,used:"",waste:"",closing:""});
export function validateRows(rows,groups,approve){
  if(rows.length<1||rows.length>100)throw Error("Add 1–100 ingredient rows.");
  const keys=new Set();
  const result=rows.map(r=>{
    const name=String(r.name??"").trim(),unit=r.unit,key=stockKey(name,unit);
    if(!name||name.length>120||name.includes("|")||!units.includes(unit)||keys.has(key))throw Error("Ingredient names and units must be valid and unique.");
    keys.add(key);const out={name,unit};
    for(const k of ["opening","used","waste","closing"]){const n=quantity(r[k]);if(Number.isNaN(n)||(approve&&n===null))throw Error("Enter all required quantities (0 is allowed, up to 3 decimals).");out[k]=n;}
    return out;
  });
  if(approve&&[...groups.keys()].some(k=>!keys.has(k)))throw Error("Add every ingredient purchase before approving.");
  return result;
}
export function stockCoverage(rows,groups,previous=[]){
  const keys=new Set(rows.filter(r=>String(r.name??"").trim()).map(r=>stockKey(r.name,r.unit)));
  return {missingPurchases:[...groups].filter(([k])=>!keys.has(k)).map(([,r])=>r),missingPrior:previous.filter(r=>!keys.has(stockKey(r.name,r.unit)))};
}
export function approvalIssues(rows,groups,source){
  const issues=rows.filter(r=>{const v=lineResult(r,groups);return v.complete&&(v.expected<0||v.difference!==0);}).length;
  const payment=paymentResult(source);
  return {issues,payment,needsNote:issues>0||payment.status!=="match"||Number(source?.unitemized_count||0)>0};
}
export async function loadMgahawa(client,day,check=verifyAdminRole){
  if(!client||await check(client)!=="owner")throw Error("Owner permission not verified");
  const {data,error}=await client.rpc("mgahawa_read_v151a",{p_day:day});
  if(error||!data||!data.source||!Array.isArray(data.source.purchases)||!Array.isArray(data.history))throw error||Error("Records unavailable");
  return data;
}
export async function saveMgahawa(client,args,check=verifyAdminRole){
  if(!client||await check(client)!=="owner")throw Error("Owner permission not verified");
  const {data,error}=await client.rpc("mgahawa_save_v151a",args);
  if(error||!data||data.biz_day!==args.p_day||data.revision!==args.p_revision+1||data.status!==(args.p_action==="approve"?"approved":"draft"))throw error||Error("Save not confirmed; reload before retrying.");
  return data;
}
const money=v=>v===null||!Number.isFinite(v)?"—":"TZS "+v.toLocaleString("en-US");
const qfmt=v=>v===null?"—":String(v);
const states={match:"Rekodi zinalingana / Recorded match",difference:"Tofauti / Payment difference",missing:"Mgawanyo haupo / Missing split",invalid:"Rekodi batili / Invalid data","no-records":"Hakuna mauzo / No recorded sales"};
const sameSource=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export default function MgahawaOperations({t,presenterMode=false,ledgerRevision,onPurchases,onReports}){
  const today=businessDate(),[day,setDay]=useState(()=>shiftDay(businessDate(),-1)),[state,setState]=useState(null),[rows,setRows]=useState([]),[note,setNote]=useState(""),[portions,setPortions]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[dirty,setDirty]=useState(false),[revision,setRevision]=useState(0),[view,setView]=useState("stock");
  const inFlight=useRef(false),request=useRef(0);
  const key=day+"|"+revision;
  useEffect(()=>{if(presenterMode)return;const ticket=++request.current;setState(null);setError("");setNotice("");
    loadMgahawa(supabase,day).then(d=>{if(ticket!==request.current)return;setState({key,d,ledgerRevision});setRows(d.record?.rows||[]);setNote(d.record?.note||"");setPortions(d.record?.portions??"");setDirty(false);}).catch(e=>{if(ticket===request.current)setError(e.message||"Load failed");});
    return()=>{request.current++;};
  },[key,day,presenterMode]); // Ledger changes are flagged; never discard unsaved inputs automatically.
  const data=state?.key===key?state.d:null;
  const record=data?.record,locked=record?.status==="approved";
  const displaySource=locked?record.source:data?.source;
  const groupsResult=useMemo(()=>{try{return {groups:purchaseGroups(displaySource?.purchases)}}catch(e){return {groups:new Map(),error:e.message}}},[displaySource]);
  const groups=groupsResult.groups,review=data?approvalIssues(rows,groups,displaySource):null;
  const coverage=stockCoverage(rows,groups,data?.previous?.rows||[]);
  const changed=state&&state.ledgerRevision!==ledgerRevision,stale=locked&&!sameSource(record.source,data.source);
  const box={background:t.cardBg,border:"1px solid "+t.border,borderRadius:14,padding:12,minWidth:0};
  const inp={width:"100%",boxSizing:"border-box",minHeight:44,padding:8,borderRadius:8,border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,fontSize:14,minWidth:0};
  const btn={minHeight:44,borderRadius:9,border:"1px solid "+t.border,background:t.bg3,color:t.text,padding:"8px 10px",fontWeight:750,cursor:"pointer",overflowWrap:"anywhere"};
  const primary={...btn,background:t.gold,color:t.onGold};
  const grid={display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8},small={fontSize:11,color:t.dim,margin:"5px 0",lineHeight:1.45};
  const canEdit=!!data&&!locked&&!busy&&!groupsResult.error;
  const change=(i,k,v)=>{setRows(a=>a.map((r,j)=>i===j?{...r,[k]:v}:r));setDirty(true);};
  const add=(r)=>{setRows(a=>[...a,r]);setDirty(true);};
  function refresh(){if(busy||dirty&&!window.confirm("Mabadiliko hayajahifadhiwa. / Discard unsaved changes?"))return;setRevision(x=>x+1);setDirty(false);}
  function choose(d){if(!validBusinessDate(d,today)||busy||d===day)return;if(dirty&&!window.confirm("Discard unsaved changes?"))return;setDay(d);setDirty(false);}
  function addPurchases(){const keys=new Set(rows.map(r=>stockKey(r.name,r.unit))),more=[...groups].filter(([k])=>!keys.has(k)).map(([,p])=>blank(p.name,p.unit));if(rows.length+more.length>100){setError("Maximum 100 ingredient rows per day.");return;}setRows(a=>[...a,...more]);setDirty(true);}
  function carry(){const prior=data?.previous?.rows||[];if(!prior.length)return;const keys=new Set(rows.map(r=>stockKey(r.name,r.unit))),more=prior.filter(r=>!keys.has(stockKey(r.name,r.unit))).map(r=>blank(r.name,r.unit,r.closing??""));if(rows.length+more.length>100){setError("Maximum 100 ingredient rows per day.");return;}setRows(a=>[...a,...more]);setDirty(true);}
  async function persist(action){
    if(!data||inFlight.current||busy)return;setError("");setNotice("");
    try{
      if(action==="approve"&&(!canEdit||day>=today||changed))throw Error("Only completed days with refreshed records can be approved.");
      if(action==="reopen"&&!locked)throw Error("No approved record to reopen.");
      if(action==="reopen"&&!note.trim())throw Error("Enter a correction reason.");
      const clean=action==="reopen"?record.rows:validateRows(rows,groups,action==="approve");
      const p=String(portions).trim()===""?null:Number(portions);
      if(p!==null&&(!Number.isSafeInteger(p)||p<0||p>100000))throw Error("Invalid portion count.");
      if(action==="approve"&&approvalIssues(clean,groups,data.source).needsNote&&!note.trim())throw Error("Explain inventory or payment exceptions before approval.");
      if(action==="approve"&&!window.confirm("Approve this completed-day record? Later changes require a recorded reopening."))return;
      inFlight.current=true;setBusy(true);
      const saved=await saveMgahawa(supabase,{p_day:day,p_revision:record?.revision||0,p_action:action,p_rows:clean,p_portions:action==="reopen"?record.portions:p,p_note:note.trim(),p_source:data.source});
      setState({key,d:{...data,record:saved,history:[saved,...data.history].slice(0,30)},ledgerRevision});setRows(saved.rows);setNote(saved.note);setPortions(saved.portions??"");setDirty(false);setNotice(action==="approve"?"✓ Imeidhinishwa / Approved":action==="reopen"?"✓ Imefunguliwa / Reopened":"✓ Imehifadhiwa / Saved");
    }catch(e){setError((e.message||"Write failed")+" · Hakiki kabla ya kurudia / Verify before retrying.");}finally{inFlight.current=false;setBusy(false);}
  }
  if(presenterMode)return null;
  const section=(k,sw,en)=><button type="button" key={k} onClick={()=>setView(k)} aria-pressed={view===k} style={{...btn,background:view===k?t.gold:t.bg3,color:view===k?t.onGold:t.text,flex:"1 1 0",minWidth:0}}>{sw}<small style={{display:"block"}}>{en}</small></button>;
  return <section aria-label="Usimamizi wa Mgahawa" style={{display:"grid",gap:10,minWidth:0,fontFamily:"system-ui,sans-serif",color:t.text}}>
    <header style={{...box,background:"linear-gradient(140deg,#183852,#0B1D30)",border:"1px solid #A48646",color:"#F3F6FC"}}><small style={{color:"#E8C67C",fontWeight:800}}>V151a · MGAHAWA MANAGEMENT</small><h2 style={{fontFamily:"Georgia,serif",fontSize:24,margin:"5px 0"}}>Usimamizi wa Mgahawa</h2><p style={{fontSize:12,color:"#CBD5E1",margin:0}}>Bidhaa, matumizi na kufunga siku / Ingredients, usage and daily close</p></header>
    <div style={box}><label>Tarehe / Business date<input type="date" style={inp} value={day} min="2026-05-06" max={today} onChange={e=>choose(e.target.value)}/></label><p style={small}>{WEEK_LABEL} · {weekToDate(day).start} — {day} · Dar es Salaam</p><div style={grid}><button style={btn} disabled={busy} onClick={()=>choose(today)}>Leo / Today</button><button style={btn} disabled={busy} onClick={()=>choose(shiftDay(today,-1))}>Jana / Yesterday</button></div><button style={{...btn,width:"100%",marginTop:8}} disabled={busy} onClick={refresh}>Sasisha / Reload records</button><p role="status" style={{...small,color:locked?t.gr:t.gold}}>{data?locked?"✓ Imeidhinishwa / Approved":record?"Rasimu / Draft":"Hakuna rekodi / Not started":error?"Haipatikani / Unavailable":"Inapakia / Loading"}</p>{(changed||stale)&&<p role="alert" style={{color:t.rd,fontSize:12}}>Rekodi zinaweza kuwa zimebadilika / Ledger changed or approved sources differ. Reload and review; approval is a snapshot, not a ledger lock.</p>}{error&&<p role="alert" style={{color:t.rd,fontSize:12,overflowWrap:"anywhere"}}>{error}</p>}{notice&&<p role="status" style={{color:t.gr}}>{notice}</p>}</div>
    {data&&<>
      <div style={{display:"flex",gap:5}}>{section("stock","Bidhaa","Inventory")}{section("close","Kufunga","Daily close")}{section("history","Historia","History")}</div>
      {view==="stock"&&<><div style={box}><strong>Manunuzi / Ingredient purchases</strong><p style={small}>Only ingredients and bulk ingredients from the expense ledger; exact name and unit matching. No second expense. Record usage excluding waste. {locked?"Approved purchase snapshot.":"Current recorded purchases."}</p>{Number(displaySource?.unitemized_count)>0&&<p role="alert" style={{color:t.gold,fontSize:12}}>{displaySource.unitemized_count} unitemized ingredient expense(s): quantities unknown. Explain before approval.</p>}{groupsResult.error?<p role="alert" style={{color:t.rd}}>{groupsResult.error}</p>:[...groups].map(([k,p])=><div key={k} style={{borderTop:"1px solid "+t.border,padding:"6px 0",fontSize:12}}>{p.name} · <b>{p.qty} {p.unit}</b></div>)}{!groups.size&&!groupsResult.error&&<p style={small}>Hakuna manunuzi ya malighafi / No recorded ingredient purchases.</p>}<div style={grid}><button style={btn} disabled={!canEdit||!groups.size} onClick={addPurchases}>Ongeza manunuzi / Add purchased items</button><button style={btn} disabled={!canEdit||!data.previous?.rows?.length} onClick={carry}>Nakili hesabu ya jana / Copy prior approved count</button></div><p style={small}>Prior approved physical counts are a starting reference; verify actual opening quantities.</p><button style={{...btn,width:"100%"}} onClick={onPurchases}>Manunuzi / Open purchase manager ›</button></div>
      <div style={box}><strong>Ukamilifu wa hesabu / Count coverage</strong><p style={small}>{coverage.missingPurchases.length} purchased ingredient(s) not included · {coverage.missingPrior.length} prior approved ingredient(s) not included.</p>{[...coverage.missingPurchases,...coverage.missingPrior].length>0&&<p style={{...small,color:t.gold,overflowWrap:"anywhere"}}>{[...new Set([...coverage.missingPurchases,...coverage.missingPrior].map(r=>r.name+" ("+r.unit+")"))].join(", ")}</p>}<p style={small}>Review missing items using the purchase and copy-prior buttons. Previous counts are a reference, not a complete ingredient catalog.</p></div>
      {rows.map((r,i)=>{const v=lineResult(r,groups);return <article key={i} style={box}><div style={grid}><label>Bidhaa / Ingredient<input style={inp} disabled={!canEdit} value={r.name} maxLength={120} onChange={e=>change(i,"name",e.target.value)}/></label><label>Kipimo / Unit<select style={inp} disabled={!canEdit} value={r.unit} onChange={e=>change(i,"unit",e.target.value)}>{units.map(u=><option key={u}>{u}</option>)}</select></label></div><p style={small}>Manunuzi / Purchased: <b>{v.purchased} {r.unit}</b></p><div style={grid}>{[["opening","Mwanzo / Opening"],["used","Matumizi / Used"],["waste","Upotevu / Waste"],["closing","Hesabu halisi / Physical count"]].map(([k,l])=><label key={k} style={{fontSize:12}}>{l}<input style={inp} type="number" min="0" max="1000000" step=".001" disabled={!canEdit} value={r[k]??""} placeholder="—" onChange={e=>change(i,k,e.target.value)}/></label>)}</div><div style={{...grid,marginTop:8}}><div style={{background:t.bg3,borderRadius:8,padding:8,fontSize:12}}>Inatarajiwa / Expected<br/><b>{qfmt(v.expected)} {r.unit}</b></div><div style={{background:t.bg3,borderRadius:8,padding:8,fontSize:12}}>Tofauti / Difference<br/><b style={{color:v.difference===0?t.gr:v.difference===null?t.dim:t.rd}}>{qfmt(v.difference)} {r.unit}</b></div></div>{canEdit&&<button style={{...btn,color:t.rd,marginTop:8}} onClick={()=>{setRows(a=>a.filter((_,j)=>i!==j));setDirty(true);}}>Ondoa / Remove row</button>}</article>})}
      {canEdit&&<button style={btn} disabled={rows.length>=100} onClick={()=>add(blank())}>+ Ongeza bidhaa / Add ingredient</button>}</>}
      {view==="close"&&<div style={box}><h3 style={{margin:"0 0 8px"}}>Ukaguzi wa kufunga siku / Closing review</h3><p style={small}>{locked?"Approved payment snapshot / Rekodi zilizoidhinishwa":"Recorded amounts, not proof of physical cash or bank deposit."}</p>{[["Mauzo / Sales",review.payment.gross],["Malipo / Recorded payments",review.payment.paid],["Tofauti / Difference",review.payment.difference]].map(([l,v])=><div key={l} style={{display:"flex",justifyContent:"space-between",gap:8,borderTop:"1px solid "+t.border,padding:"8px 0",fontSize:12}}><span>{l}</span><b>{money(v)}</b></div>)}<p style={{color:review.payment.status==="match"?t.gr:t.gold,fontSize:12}}>{states[review.payment.status]}</p><p style={small}>{review.issues} ingredient discrepancies · {rows.filter(r=>!lineResult(r,groups).complete).length} incomplete rows</p><label>Vipimo vilivyotayarishwa / Portions produced (optional, manual)<input type="number" style={inp} min="0" max="100000" step="1" disabled={!canEdit} value={portions} onChange={e=>{setPortions(e.target.value);setDirty(true);}}/></label><p style={small}>Total portions recorded manually; no recipe deduction or inference from sales.</p><button style={{...btn,width:"100%"}} onClick={onReports}>Ripoti / Review financial reports ›</button></div>}
      {view==="history"&&<div style={box}><h3 style={{margin:"0 0 8px"}}>Historia / Closing history</h3>{data.history.map(h=><div key={h.revision} style={{borderTop:"1px solid "+t.border,padding:"8px 0",fontSize:12}}><b>#{h.revision} · {h.status}</b><p style={small}>{new Date(h.created_at).toLocaleString("en-GB",{timeZone:"Africa/Dar_es_Salaam"})} · EAT</p><p style={{overflowWrap:"anywhere",margin:"3px 0"}}>{h.note||"—"}</p>{Array.isArray(h.rows)&&<details><summary style={{cursor:"pointer",color:t.gold}}>Ona rekodi / View snapshot</summary>{h.rows.map((r,i)=><p key={i} style={small}>{r.name} ({r.unit}) · Opening {r.opening??"—"} · Used {r.used??"—"} · Waste {r.waste??"—"} · Count {r.closing??"—"}</p>)}<p style={small}>Sales: {money(paymentResult(h.source).gross)} · Payments: {money(paymentResult(h.source).paid)} · Portions: {h.portions??"—"}</p><p style={small}>Account: {h.created_by||"—"}</p></details>}</div>)}{!data.history.length&&<p style={small}>Hakuna historia / No history.</p>}</div>}
      <div style={box}>{locked?<><p style={small}>This approved snapshot is retained. Reopening creates a new revision; existing sales and expenses are never locked or changed.</p><label>Sababu ya marekebisho / Reopening reason<textarea style={{...inp,minHeight:70}} maxLength={1000} value={note===record.note?"":note} disabled={busy} onChange={e=>{setNote(e.target.value);setDirty(true);}}/></label><button style={{...btn,width:"100%",marginTop:8}} disabled={busy||!note.trim()||note===record.note} onClick={()=>persist("reopen")}>Fungua upya / Reopen for correction</button></>:<><label>Maelezo / Notes (required for discrepancies)<textarea style={{...inp,minHeight:70}} maxLength={1000} disabled={!canEdit} value={note} onChange={e=>{setNote(e.target.value);setDirty(true);}}/></label><div style={{...grid,marginTop:8}}><button style={btn} disabled={!canEdit||!rows.length} onClick={()=>persist("draft")}>Hifadhi rasimu / Save draft</button><button style={primary} disabled={!canEdit||!rows.length||day>=today||changed} onClick={()=>persist("approve")}>Idhinisha / Approve</button></div><p style={small}>Approval is only for completed Tanzania days, with every purchased ingredient counted and exceptions explained.</p></>}</div>
    </>}
  </section>;
}
