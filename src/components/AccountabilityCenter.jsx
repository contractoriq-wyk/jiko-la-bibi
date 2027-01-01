// V150b — owner-only read-only oversight. Missing data is never a pass.
import {useEffect,useState} from "react";
import {supabase} from "../lib/supabase";
import {verifyAdminRole} from "../lib/adminIntegrity";
import {WEEK_LABEL,weekToDate,shiftDay} from "../lib/reportingCalendar";
import {darDay} from "../lib/storefrontActions";

const move=(d,n)=>{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
export function oversightRange(day,days){return days==="week"?{...weekToDate(day),before:shiftDay(day,1)}:{start:move(day,-days),end:move(day,-1),before:day};}
const num=v=>v!==null&&v!==undefined&&String(v).trim()!==""&&Number.isFinite(Number(v))?Number(v):null;
const money=v=>v===null||!Number.isFinite(v)?"—":"TZS "+Math.round(v).toLocaleString("en-US");
export function reconcileDays(sales,splits,range){
  const sr=new Map(),pr=new Map();
  for(const r of sales){if(!sr.has(r.sale_date))sr.set(r.sale_date,[]);sr.get(r.sale_date).push(r);}
  for(const r of splits){if(!pr.has(r.biz_date))pr.set(r.biz_date,[]);pr.get(r.biz_date).push(r);}
  const rows=[];
  for(let day=range.start;day<=range.end;day=move(day,1)){
    const s=sr.get(day)||[],p=pr.get(day)||[],values=s.map(r=>num(r.total_price));
    const gross=values.some(v=>v===null)?null:values.reduce((a,b)=>a+b,0);
    let status,paid=null,difference=null;
    if(gross===null||p.length>1)status="invalid";
    else if(!p.length)status=s.length?"missing":"no-records";
    else{
      const lipa=num(p[0].lipa),cash=num(p[0].mkononi);
      if(lipa===null||cash===null||lipa<0||cash<0)status="invalid";
      else{paid=lipa+cash;difference=paid-gross;status=difference!==0?"difference":s.length?"match":"no-records";}
    }
    rows.push({day,gross,paid,difference,status,records:s.length});
  }
  return rows.reverse();
}
export function attendanceReview(events){
  const people=new Map();let invalid=0;
  for(const r of events){
    if(r.staff_id==null||!['in','out'].includes(r.action)){invalid++;continue;}
    const id=String(r.staff_id),p=people.get(id)||{id,name:r.staff_name||"Staff "+id,in:0,out:0,manual:0,rejected:0};
    if(r.staff_name)p.name=r.staff_name;
    if(r.status==="rejected")p.rejected++;
    else{p[r.action]++;if(r.status==="manual")p.manual++;}
    people.set(id,p);
  }
  return {people:[...people.values()].sort((a,b)=>a.name.localeCompare(b.name)),invalid};
}
export function auditReview(rows){
  const counts={INSERT:0,UPDATE:0,DELETE:0,other:0};
  for(const r of rows){const op=String(r.operation||"").toUpperCase();counts[Object.hasOwn(counts,op)&&op!=="other"?op:"other"]++;}
  return {counts,total:rows.length};
}
export async function oversightPages(make,sort){
  const rows=[];
  for(let offset=0;;offset+=500){
    let q=make();for(const col of sort)q=q.order(col,{ascending:true});
    const {data,error}=await q.range(offset,offset+499);
    if(error||!Array.isArray(data))throw error||Error("Incomplete read");
    rows.push(...data);if(data.length<500)return rows;
  }
}
async function exactCount(client,table,status){
  const {count,error}=await client.from(table).select("id",{head:true,count:"exact"}).eq("status",status);
  if(error||!Number.isSafeInteger(count)||count<0)throw error||Error("Count unavailable");
  return count;
}
export async function loadOversight(client,range,roleCheck=verifyAdminRole){
  if(!client||await roleCheck(client)!=="owner")throw Error("Owner permission not verified");
  const from=range.start+"T00:00:00+03:00",until=range.before+"T00:00:00+03:00";
  const results=await Promise.allSettled([
    Promise.all([
      oversightPages(()=>client.from("sales").select("id,sale_date,total_price").gte("sale_date",range.start).lte("sale_date",range.end),["sale_date","id"]),
      oversightPages(()=>client.from("day_pay_split").select("biz_date,lipa,mkononi").gte("biz_date",range.start).lte("biz_date",range.end),["biz_date"])
    ]).then(([a,b])=>reconcileDays(a,b,range)),
    oversightPages(()=>client.from("attendance_log").select("id,staff_id,staff_name,at,action,status").gte("at",from).lt("at",until),["at","id"]).then(attendanceReview),
    oversightPages(()=>client.from("ledger_audit_v149a").select("id,operation,changed_at").gte("changed_at",from).lt("changed_at",until),["changed_at","id"]).then(auditReview),
    exactCount(client,"sales_inbox","new"),
    exactCount(client,"customer_orders","pending")
  ]);
  const names=["payments","attendance","audit","inbox","orders"];
  return Object.fromEntries(results.map((r,i)=>[names[i],r.status==="fulfilled"?{value:r.value}:{error:true}]));
}
const labels={match:"Zinalingana / Recorded match",difference:"Tofauti / Difference",missing:"Mgawanyo haupo / Split missing",invalid:"Kagua / Invalid or duplicate data","no-records":"Hakuna mauzo yaliyorekodiwa / No recorded sales"};
export default function AccountabilityCenter({t,onNavigate,ledgerRevision,presenterMode=false}){
  const [days,setDays]=useState(7),[revision,setRevision]=useState(0),[state,setState]=useState(null),[view,setView]=useState("payment"),[showAll,setShowAll]=useState(false);
  const day=darDay(),range=oversightRange(day,days),key=day+"|"+days+"|"+revision+"|"+ledgerRevision;
  useEffect(()=>{if(presenterMode)return;let active=true;loadOversight(supabase,oversightRange(day,days)).then(data=>{if(active)setState({key,data});}).catch(()=>{if(active)setState({key,error:true});});return()=>{active=false;};},[key,day,days,presenterMode]);
  const result=state?.key===key?state:null,data=result?.data;
  const box={padding:12,borderRadius:15,border:"1px solid "+t.border,background:t.cardBg,minWidth:0};
  const btn={minHeight:44,padding:"8px 10px",borderRadius:10,border:"1px solid "+t.border,background:t.bg3,color:t.text,fontWeight:750,fontSize:12,cursor:"pointer"};
  const note={fontSize:11,lineHeight:1.45,color:t.dim,margin:"5px 0"};
  const grid={display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7};
  const flex={display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,minWidth:0};
  const tile=(label,value,color=t.gold)=><div style={{...box,background:t.bg3,padding:10}}><strong style={{display:"block",fontSize:23,color,overflowWrap:"anywhere"}}>{value}</strong><span style={{fontSize:11,color:t.dim}}>{label}</span></div>;
  const status=(source)=>!result?"Inapakia / Loading":result.error||source?.error?"Haipatikani / Unavailable":"—";
  const value=(source)=>source&&"value" in source?source.value:status(source);
  const paymentRows=data?.payments?.value,att=data?.attendance?.value,audit=data?.audit?.value;
  const color=s=>s==="match"?t.gr:s==="difference"||s==="invalid"?t.rd:s==="missing"?t.gold:t.dim;
  const link=(label,route,detail)=><button type="button" style={{...btn,width:"100%",marginTop:7}} onClick={()=>onNavigate(route,detail)}>{label} ›</button>;
  if(presenterMode)return null;
  return <section aria-label="Uwajibikaji / Accountability" style={{display:"grid",gap:10,minWidth:0,fontFamily:"system-ui,sans-serif",color:t.text}}>
    <header style={{...box,background:"linear-gradient(145deg,#193650,#0D1E32)",border:"1px solid #A48646",color:"#F3F6FC"}}>
      <small style={{color:"#E8C67C",fontWeight:800}}>V150b · ACCOUNTABILITY EDITION</small><h2 style={{fontFamily:"Georgia,serif",fontSize:24,margin:"4px 0"}}>Uwajibikaji / Accountability</h2><p style={{fontSize:12,color:"#CBD5E1",margin:0}}>Ukaguzi wa malipo, wafanyakazi na rekodi / Payment, staff and ledger review</p>
    </header>
    <div style={box}><div style={flex}><strong>Ukaguzi / Review period</strong><button type="button" onClick={()=>setRevision(n=>n+1)} style={btn}>Sasisha / Refresh</button></div><div style={{...grid,marginTop:8}}>{["week",7,30].map(n=><button key={n} type="button" aria-pressed={n===days} onClick={()=>{setDays(n);setShowAll(false);}} style={{...btn,background:n===days?t.gold:t.bg3,color:n===days?t.onGold:t.text}}>{n==="week"?"Wiki Hii / This week":"Siku "+n+" / "+n+" days"}</button>)}</div><p style={note}>{range.start} – {range.end} · {days==="week"?WEEK_LABEL+" · Hadi leo / Through today (may be incomplete).":"Siku zilizokamilika, Dar es Salaam / Completed calendar days, excluding today."}</p>{result?.error&&<p role="alert" style={{color:t.rd,fontSize:12}}>Ruhusa au muunganisho haujathibitishwa / Owner connection not verified.</p>}</div>
    <div style={grid}>{tile("Kikasha kipya / Current new inbox",value(data?.inbox))}{tile("Oda zinazosubiri / Current pending orders",value(data?.orders))}</div>
    <p style={note}>Foleni za sasa, si kipindi cha historia. / Queue counts are current, not historical.</p>
    <div style={grid}>{link("Kikasha / Review inbox","kikasha")}{link("Maagizo / Review orders","maagizo",0)}</div>
    <div role="group" aria-label="Accountability categories" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:5}}>{[["payment","Malipo","Payments"],["staff","Wafanyakazi","Staff"],["audit","Rekodi","Audit"]].map(([k,sw,en])=><button key={k} type="button" aria-pressed={view===k} onClick={()=>{setView(k);setShowAll(false);}} style={{...btn,padding:"8px 3px",background:view===k?t.gold:t.bg3,color:view===k?t.onGold:t.text,overflowWrap:"anywhere"}}>{sw}<small style={{display:"block"}}>{en}</small></button>)}</div>
    {view==="payment"&&<><div style={box}><strong>Ulinganisho wa malipo / Recorded payment reconciliation</strong><p style={note}>Lipa + mkononi dhidi ya mauzo yaliyorekodiwa. / Payment split compared with recorded sales. This is not independent bank confirmation or proof of cash collected.</p></div>
      {!paymentRows?<div style={box} role="status">{status(data?.payments)}</div>:<>
        <div style={grid}>{tile("Siku zinalingana / Matched",paymentRows.filter(r=>r.status==="match").length,t.gr)}{tile("Tofauti / Differences",paymentRows.filter(r=>r.status==="difference").length,t.rd)}{tile("Mgawanyo haupo / Split missing",paymentRows.filter(r=>r.status==="missing").length,t.gold)}{tile("Kagua data / Invalid data",paymentRows.filter(r=>r.status==="invalid").length,t.rd)}</div>
        <div style={box}><div style={flex}><strong>Siku za ukaguzi / Daily review</strong><button type="button" onClick={()=>setShowAll(v=>!v)} aria-pressed={showAll} style={btn}>{showAll?"Matatizo / Issues":"Siku zote / All days"}</button></div>
          {(showAll?paymentRows:paymentRows.filter(r=>!["match","no-records"].includes(r.status))).map(r=><article key={r.day} style={{borderTop:"1px solid "+t.border,padding:"10px 0",marginTop:6}}><div style={flex}><b>{r.day}</b><span style={{fontSize:11,color:color(r.status),fontWeight:750,textAlign:"right"}}>{labels[r.status]}</span></div><div style={{...grid,marginTop:4}}><div style={note}>Mauzo / Sales<br/><b>{money(r.gross)}</b></div><div style={note}>Malipo / Payment split<br/><b>{money(r.paid)}</b></div></div><div style={note}>Tofauti / Difference: <b style={{color:color(r.status)}}>{money(r.difference)}</b></div></article>)}
          {!showAll&&!paymentRows.some(r=>!["match","no-records"].includes(r.status))&&<p style={note}>Hakuna tofauti zilizotambuliwa katika rekodi zilizopakiwa / No exceptions identified in loaded records.</p>}<p style={note}>{paymentRows.filter(r=>r.status==="no-records").length} siku bila mauzo wala mgawanyo usio sifuri / days with neither recorded sales nor a nonzero split. Not evidence of closure.</p>{link("Ripoti / Review ledger","ripoti",0)}</div>
      </>}
    </>}
    {view==="staff"&&<div style={box}><strong>Mahudhurio / Recorded attendance activity</strong><p style={note}>Counts are events, not shifts, hours, absence, productivity or misconduct. Manual and rejected records require context. Staff with no events are not listed.</p>{!att?<div role="status">{status(data?.attendance)}</div>:<>
      <div style={grid}>{tile("Wafanyakazi wenye rekodi / People with events",att.people.length)}{tile("Rekodi za mkono / Manual events",att.people.reduce((a,r)=>a+r.manual,0))}</div>
      {att.people.map(r=><article key={r.id} style={{borderTop:"1px solid "+t.border,padding:"10px 0"}}><strong style={{overflowWrap:"anywhere"}}>{r.name}</strong><div style={{...grid,marginTop:4}}>{[["Kuingia / In",r.in],["Kutoka / Out",r.out],["Manual",r.manual],["Rejected",r.rejected]].map(([l,n])=><span key={l} style={note}>{l}: <b>{n}</b></span>)}</div></article>)}
      {!att.people.length&&<p style={note}>Hakuna matukio yaliyorekodiwa / No recorded events in this period.</p>}{att.invalid>0&&<p style={note}>{att.invalid} events omitted: missing staff ID or unsupported action.</p>}
    </>}{link("Mahudhurio / Open attendance","mahudhurio")}</div>}
    {view==="audit"&&<div style={box}><strong>Historia ya rekodi / Ledger audit</strong><p style={note}>Database-recorded changes since the audit migration; changes alone are not evidence of wrongdoing.</p>{!audit?<div role="status">{status(data?.audit)}</div>:<><div style={grid}>{tile("Imeongezwa / Inserts",audit.counts.INSERT)}{tile("Imebadilishwa / Updates",audit.counts.UPDATE)}{tile("Imefutwa / Deletes",audit.counts.DELETE)}{tile("Jumla / Total events",audit.total)}</div>{audit.counts.other>0&&<p style={note}>{audit.counts.other} other audit events.</p>}</>}{link("Ripoti · Ukaguzi / Detailed ledger audit","ripoti",4)}{link("Mabadiliko / Change log","mabadiliko")}</div>}
  </section>;
}
