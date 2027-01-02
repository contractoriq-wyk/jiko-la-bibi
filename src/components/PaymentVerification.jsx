import {useEffect,useRef,useState} from "react";
import {supabase} from "../lib/supabase";
import {businessDate,shiftDay} from "../lib/reportingCalendar";
import {validBusinessDate} from "../lib/adminIntegrity";
import {amount151d,receiptComparison,readReview,readPaymentSource,saveReview,sameSnapshot} from "../lib/operationsReview";
const fmt=v=>v===null||!Number.isFinite(v)?"—":"TZS "+v.toLocaleString("en-US");
export default function PaymentVerification({t,ledgerRevision}){
  const today=businessDate(),[day,setDay]=useState(()=>shiftDay(businessDate(),-1)),[reload,setReload]=useState(0),[state,setState]=useState(null),[cash,setCash]=useState(""),[digital,setDigital]=useState(""),[evidence,setEvidence]=useState(""),[note,setNote]=useState(""),[busy,setBusy]=useState(false),[msg,setMsg]=useState(""),[dirty,setDirty]=useState(false);
  const lock=useRef(false);
  const key=day+"|"+reload;
  useEffect(()=>{let alive=true;setState(null);setMsg("");Promise.all([readReview(supabase,"payment",day),readPaymentSource(supabase,day)]).then(([history,source])=>{if(!alive)return;setState({key,history,source,ledgerRevision});const p=history[0]?.payload;setCash(p?.cash??"");setDigital(p?.digital??"");setEvidence(p?.evidence??"");setNote(p?.note??"");setDirty(false);}).catch(e=>{if(alive)setMsg("Haipatikani / Payment review unavailable: "+(e.message||"Check V151d SQL and retry"));});return()=>{alive=false;};},[key,day]);
  const data=state?.key===key?state:null,record=data?.history[0],changed=data&&data.ledgerRevision!==ledgerRevision,stale=record&&!sameSnapshot(record.source,data.source);
  const r=receiptComparison(data?.source,cash,digital);
  const box={padding:12,border:"1px solid "+t.border,borderRadius:12,background:t.cardBg,minWidth:0};
  const field={minHeight:44,width:"100%",boxSizing:"border-box",background:t.inputBg,color:t.inputColor,border:"1px solid "+t.border,borderRadius:8,padding:8,fontSize:14};
  const btn={minHeight:44,border:"1px solid "+t.border,background:t.bg3,color:t.text,borderRadius:8,fontWeight:750,padding:8,cursor:"pointer"};
  const small={fontSize:11,lineHeight:1.5,color:t.dim,margin:"5px 0"};
  const grid={display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7};
  const canChange=()=>!lock.current&&(!dirty||window.confirm("Discard unsaved payment review?"));
  function choose(d){if(d!==day&&validBusinessDate(d,shiftDay(today,-1))&&canChange())setDay(d);}
  const edit=fn=>v=>{fn(v);setDirty(true);};
  async function save(){if(lock.current||!data||changed||amount151d(cash)===null||amount151d(digital)===null||!evidence.trim()||!note.trim())return;
    if(!window.confirm("Save this owner-reviewed receipt snapshot? It does not change sales or bank records."))return;
    lock.current=true;setBusy(true);setMsg("");
    try{const payload={cash:cash.trim(),digital:digital.trim(),evidence:evidence.trim(),note:note.trim()},saved=await saveReview(supabase,"payment",day,record?.revision||0,payload,data.source);setState({...data,history:[saved,...data.history]});setDirty(false);setMsg("✓ Imehifadhiwa / Review saved");}catch(e){setMsg("Haijathibitishwa / Save not confirmed. Reload before retrying. "+(e.message||""));setState(null);}finally{lock.current=false;setBusy(false);}
  }
  return <section aria-label="Uhakiki wa malipo / Payment verification" style={{display:"grid",gap:8,minWidth:0,fontFamily:"system-ui,sans-serif",color:t.text}}>
    <div style={box}><h3 style={{margin:"0 0 4px"}}>Uhakiki wa malipo / Payment verification</h3><p style={small}>Compare actual restaurant sales receipts for a completed Dar es Salaam business day, not the cash drawer balance or total bank deposits. Exclude floats, transfers, unrelated deposits and Wakala; reconcile refunds and timing separately.</p><label>Tarehe / Date<input type="date" style={field} value={day} min="2026-05-06" max={shiftDay(today,-1)} disabled={busy} onChange={e=>choose(e.target.value)}/></label><button type="button" style={{...btn,width:"100%",marginTop:6}} disabled={busy} onClick={()=>{if(canChange())setReload(n=>n+1);}}>Sasisha / Reload</button>{msg&&<p role="status" style={{...small,overflowWrap:"anywhere"}}>{msg}</p>}</div>
    {data&&<><div style={box}><strong>Rekodi dhidi ya ushahidi / Recorded vs verified receipts</strong><p style={small}>Verified amounts are entered by the owner from independent supporting records. No automatic bank connection.</p>{(changed||stale)&&<p role="alert" style={{color:t.rd,fontSize:12}}>Ledger changed or differs from the saved snapshot. Reload/review before saving a new revision.</p>}
    {[[ "Mauzo / Recorded sales",r.gross],["Mkononi / Recorded cash",r.cash],["Lipa / Recorded digital",r.digital]].map(([l,v])=><div key={l} style={{display:"flex",justifyContent:"space-between",gap:8,padding:"6px 0",borderTop:"1px solid "+t.border,fontSize:12}}><span>{l}</span><b>{fmt(v)}</b></div>)}
    <div style={grid}><label>Cash receipts (TZS)<input style={field} inputMode="numeric" value={cash} disabled={busy} onChange={e=>edit(setCash)(e.target.value)}/></label><label>Digital receipts (TZS)<input style={field} inputMode="numeric" value={digital} disabled={busy} onChange={e=>edit(setDigital)(e.target.value)}/></label></div>
    <p style={small}>Enter 0 explicitly only when independently confirmed. Include actual receipts attributable to this date.</p>
    {[[ "Cash difference",r.cashDiff],["Digital difference",r.digitalDiff],["Actual total receipts",r.actual],["Actual − recorded sales",r.totalDiff]].map(([l,v])=><div key={l} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderTop:"1px solid "+t.border,fontSize:12}}><span>{l}</span><b>{fmt(v)}</b></div>)}
    <p role="status" style={{color:r.status==="match"?t.gr:t.gold,fontWeight:750,fontSize:12}}>{({match:"Amounts match / Zinalingana",incomplete:"Enter both actual amounts",review:"Incomplete, invalid or no recorded source — review required",difference:"Difference — investigate and explain"})[r.status]}</p>
    <label>Rejea ya ushahidi / Evidence reference<input style={field} maxLength={250} value={evidence} disabled={busy} onChange={e=>edit(setEvidence)(e.target.value)} placeholder="E.g. cash count sheet / settlement reference"/></label><p style={small}>Do not enter account numbers, credentials or customer personal information.</p>
    <label>Maelezo / Owner review note<textarea style={{...field,minHeight:70}} maxLength={1000} value={note} disabled={busy} onChange={e=>edit(setNote)(e.target.value)}/></label><button type="button" style={{...btn,width:"100%",background:t.gold,color:t.onGold,marginTop:8}} disabled={busy||changed||r.actual===null||!evidence.trim()||!note.trim()||(!dirty&&!!record&&!stale)} onClick={save}>{busy?"Saving…":record?"Hifadhi marekebisho / Save revision":"Thibitisha / Save owner review"}</button>
    <p style={small}>A saved review is an owner-entered snapshot, not proof of bank settlement, accounting lock or declaration that all sales are complete.</p></div>
    <div style={box}><strong>Historia / Review history</strong>{data.history.map(h=><details key={h.revision} style={{borderTop:"1px solid "+t.border,padding:"7px 0"}}><summary>#{h.revision} · {new Date(h.created_at).toLocaleString("en-GB",{timeZone:"Africa/Dar_es_Salaam"})}</summary><p style={small}>Cash {fmt(Number(h.payload.cash))} · Digital {fmt(Number(h.payload.digital))} · Sales {fmt(receiptComparison(h.source,h.payload.cash,h.payload.digital).gross)}</p><p style={{...small,overflowWrap:"anywhere"}}>{h.payload.evidence} · {h.payload.note}</p></details>)}{!data.history.length&&<p style={small}>No saved review yet.</p>}</div></>}
  </section>;
}
