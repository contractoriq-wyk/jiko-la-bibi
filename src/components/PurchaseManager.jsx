import {useCallback,useEffect,useState,useRef} from "react";
import {supabase} from "../lib/supabase";
import {darDay} from "../lib/storefrontActions";
import {useAdmin} from "../admin/AdminContext";
import {insertLedgerRow,retryKey,validBusinessDate} from "../lib/adminIntegrity";

const cats=[["ingredients","Malighafi / Food ingredients"],["bulk_ingredients","Malighafi ya jumla / Bulk ingredients"],["bulk_cold_drinks","Vinywaji / Soft drinks"],["bulk_beer","Bia / Beer"],["bulk_spirits","Pombe kali / Spirits"],["gas","Gesi na mkaa / Fuel"],["vifaa","Vifaa / Supplies"],["other","Nyingine / Other"]];
const units=["kg","g","L","ml","pcs","bag","crate","box","bunch","other"];
const fmt=n=>"TSh "+Number(n||0).toLocaleString("en-US");
const shift=(d,n)=>{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
export const weekStart=d=>shift(d,-((new Date(d+"T12:00:00Z").getUTCDay()+6)%7));
export const newPurchase=(date=darDay())=>({date,name:"",category:"ingredients",quantity:"1",unit:"kg",price:"",supplier:"",notes:""});
export function purchaseBody(f){
  const qty=Number(f.quantity),price=Number(f.price),amount=Math.round(qty*price);
  if(!f.name.trim()||!validBusinessDate(f.date,darDay())||!Number.isFinite(qty)||qty<=0||qty>100000||!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(amount)||amount<=0||amount>2147483647||!cats.some(c=>c[0]===f.category)||!units.includes(f.unit))throw new Error("Hakiki taarifa / Check purchase details");
  const details={name:f.name.trim().slice(0,120),quantity:qty,unit:f.unit,unit_price:price,supplier:f.supplier.trim().slice(0,120),notes:f.notes.trim().slice(0,500)};
  return {cost_date:f.date,category:f.category,description:details.name+" · "+qty+" "+f.unit+" × "+fmt(price)+(details.supplier?" · "+details.supplier:"")+(details.notes?" · "+details.notes:""),amount,spending_type:f.category.startsWith("bulk_")?"bulk":"daily",purchase_details:details};
}
export default function PurchaseManager({t,date=darDay(),initialRecord,onClose}){
  const {refreshPurchaseCosts}=useAdmin();
  const request=useRef(0),pending=useRef(new Map()),mutating=useRef(false);
  const [recent,setRecent]=useState([]);
  const [day,setDay]=useState(initialRecord?.cost_date||date),[range,setRange]=useState("week");
  const [form,setForm]=useState(()=>initialRecord?toForm(initialRecord):newPurchase(date));
  const [editing,setEditing]=useState(initialRecord||null),[rows,setRows]=useState(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const [search,setSearch]=useState(""),[audit,setAudit]=useState(null),[auditError,setAuditError]=useState("");
  const start=weekStart(day),end=shift(start,6),monthStart=day.slice(0,7)+"-01",monthEnd=shift(new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7),1)).toISOString().slice(0,10),-1);
  const first=start<monthStart?start:monthStart,last=end>monthEnd?end:monthEnd;
  const load=useCallback(async()=>{const ticket=++request.current;setErr("");setRows(null);try{
    if(!supabase)throw new Error("No connection");
    const {data:owner,error:roleError}=await supabase.rpc("is_admin");if(roleError||owner!==true)throw new Error("Owner permission not verified");
    const all=[];for(let offset=0;;offset+=500){const {data,error}=await supabase.from("daily_costs").select("*").not("purchase_details","is",null).gte("cost_date",first).lte("cost_date",last).order("cost_date",{ascending:false}).order("id",{ascending:false}).range(offset,offset+499);if(error)throw error;all.push(...(data||[]));if(!data||data.length<500)break}
    if(ticket!==request.current)return;setRows(all);
    const {data:history,error:historyError}=await supabase.from("daily_costs").select("*").not("purchase_details","is",null).order("cost_date",{ascending:false}).order("id",{ascending:false}).limit(500);
    if(ticket===request.current){if(!historyError)setRecent(history||[]);else setRecent(all);}
  }catch(e){if(ticket===request.current){setErr(e.message);setRows(null);}}},[first,last]);
  useEffect(()=>{load();return()=>{request.current++;}},[load]);
  function toForm(r){const d=r.purchase_details||{};return {date:r.cost_date,name:d.name||"",category:r.category,quantity:String(d.quantity??1),unit:d.unit||"pcs",price:String(d.unit_price??""),supplier:d.supplier||"",notes:d.notes||""}}
  function change(k,v){setForm(f=>({...f,[k]:v}))}
  function edit(r){setEditing(r);setForm(toForm(r));setNotice("");}
  function reset(){setEditing(null);setForm(newPurchase(day))}
  async function mutate(remove=false){
    if(busy||mutating.current)return;if(remove&&(!editing||!window.confirm("Futa ununuzi huu? / Delete this purchase from expenses?")))return;
    mutating.current=true;setBusy(true);setNotice("");try{
      const {data:owner,error:roleError}=await supabase.rpc("is_admin");if(roleError||owner!==true)throw new Error("Owner permission not verified");
      const body=remove?null:purchaseBody(form);
      const originalDate=editing?.cost_date;
      if(editing){let q=remove?supabase.from("daily_costs").delete().eq("id",editing.id):supabase.from("daily_costs").update(body).eq("id",editing.id);
        q=q.eq("amount",editing.amount).eq("cost_date",editing.cost_date).eq("description",editing.description).eq("category",editing.category).eq("purchase_details",JSON.stringify(editing.purchase_details));
        const {data,error}=await q.select("id").maybeSingle();if(error||!data)throw error||new Error("Record changed or write denied; refresh before retrying");
      }else {const {sig,key}=retryKey(pending.current,body);await insertLedgerRow(supabase,"daily_costs",body,key);pending.current.delete(sig);}
      setNotice(remove?"✓ Imefutwa / Deleted":"✓ Imehifadhiwa / Saved");const newDate=body?.cost_date||originalDate||day;setDay(newDate);setEditing(null);setForm(newPurchase(newDate));
      try{await refreshPurchaseCosts(originalDate,newDate);}catch{setNotice("✓ Saved in database; reports need refresh. Usirudie / Do not submit again.");}
      if(newDate===day)await load();if(onClose)onClose();
    }catch(e){setNotice("✗ "+e.message+" · Hakiki rekodi / Verify before retrying.")}finally{mutating.current=false;setBusy(false)}
  }
  async function loadAudit(){setAuditError("");try{const {data,error}=await supabase.from("purchase_audit_v149").select("id,operation,changed_at,changed_by,old_row,new_row").order("id",{ascending:false}).limit(50);if(error)throw error;setAudit(data||[])}catch(e){setAuditError(e.message)}}
  const total=(a,b)=>rows===null?null:rows.filter(r=>r.cost_date>=a&&r.cost_date<=b).reduce((sum,r)=>sum+Number(r.amount||0),0);
  const selected=range==="day"?[day,day]:range==="month"?[monthStart,monthEnd]:[start,end];
  const visible=(rows||[]).filter(r=>r.cost_date>=selected[0]&&r.cost_date<=selected[1]&&(!search||JSON.stringify(r.purchase_details).toLowerCase().includes(search.toLowerCase())));
  const latest=[...new Map(recent.slice().reverse().map(r=>[r.purchase_details.name.trim().toLowerCase()+"|"+r.purchase_details.unit,r])).values()].sort((a,b)=>a.purchase_details.name.localeCompare(b.purchase_details.name));
  const box={background:t.cardBg||t.bg2,border:"1px solid "+t.border,borderRadius:14,padding:12,marginBottom:10,color:t.text};
  const inp={display:"block",width:"100%",boxSizing:"border-box",padding:10,minHeight:44,border:"1px solid "+t.border,borderRadius:9,background:t.inputBg,color:t.inputColor,fontSize:14};
  const btn={minHeight:42,padding:"8px 12px",borderRadius:9,background:t.bg4,color:t.text,border:"1px solid "+t.border,fontWeight:700,cursor:"pointer"};
  const field=(label,k,props={})=><label style={{display:"grid",gap:4,fontSize:11,color:t.dim,margin:"8px 0"}}>{label}<input style={inp} value={form[k]} onChange={e=>change(k,e.target.value)} {...props}/></label>;
  const amt=Math.round(Number(form.quantity)*Number(form.price));
  return <div style={{fontFamily:"sans-serif",color:t.text}}>
    <div style={box}><h2 style={{fontFamily:"Georgia",fontSize:22,color:t.gold,margin:"0 0 6px"}}>🛒 Manunuzi / Purchases</h2><p style={{fontSize:12,color:t.dim,margin:0}}>Ununuzi wa bidhaa unaingia kwenye Gharama mara moja, si gharama ya ziada. / Itemized purchases enter the existing expense ledger once. Totals below are itemized purchases only.</p>
      <label style={{display:"block",marginTop:12,fontSize:12}}>Tarehe ya ripoti / Report date<input type="date" min="2026-05-06" max={darDay()} value={day} onChange={e=>{if(!busy&&validBusinessDate(e.target.value,darDay())){setDay(e.target.value);if(!editing)setForm(f=>({...f,date:e.target.value}));}}} style={inp}/></label>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:6,marginTop:9}}>{[["Leo / Day",total(day,day)],["Wiki / Week",total(start,end)],["Mwezi / Month",total(monthStart,monthEnd)]].map(([label,val])=><div key={label} style={{background:t.bg4,borderRadius:9,padding:8,overflowWrap:"anywhere"}}><small>{label}</small><div style={{fontWeight:800,color:t.gold,fontSize:14}}>{val===null?"—":fmt(val)}</div></div>)}</div>
      {err&&<p role="alert" style={{color:t.rd}}>✗ {err}. Hakiki muunganisho na ruhusa / Check connection, permissions and migrations. <button style={btn} onClick={load}>Retry</button></p>}
    </div>
    <form style={box} onSubmit={e=>{e.preventDefault();mutate()}}>
      <h3 style={{margin:0,color:t.gold}}>{editing?"Hariri ununuzi / Edit purchase":"Ongeza ununuzi / Add purchase"}</h3>
      {!editing&&latest.length>0&&<label style={{display:"block",marginTop:8,fontSize:12}}>Chagua bidhaa ya karibuni / Recent goods (last 500 purchases)<select style={inp} value="" onChange={e=>{const r=latest.find(x=>String(x.id)===e.target.value);if(r)setForm({...toForm(r),date:day,quantity:"1",notes:""})}}><option value="">Bidhaa mpya / New item</option>{latest.map(r=><option key={r.id} value={r.id}>{r.purchase_details.name} · {fmt(r.purchase_details.unit_price)}/{r.purchase_details.unit}</option>)}</select></label>}
      {field("Bidhaa / Item","name",{required:true,maxLength:120,placeholder:"Mchele, Nyama, Mafuta…"})}
      <label style={{fontSize:12}}>Aina / Category<select style={inp} value={form.category} onChange={e=>change("category",e.target.value)}>{cats.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>{field("Idadi / Quantity","quantity",{type:"number",min:"0.001",max:"100000",step:"0.001",required:true})}<label style={{display:"grid",gap:4,fontSize:11,margin:"8px 0"}}>Kipimo / Unit<select style={inp} value={form.unit} onChange={e=>change("unit",e.target.value)}>{units.map(u=><option key={u}>{u}</option>)}</select></label></div>
      {field("Bei kwa kipimo / Unit price (TZS)","price",{type:"number",min:1,step:1,required:true})}
      {field("Tarehe ya ununuzi / Purchase date","date",{type:"date",min:"2026-05-06",max:darDay(),required:true})}
      {field("Muuzaji / Supplier (optional)","supplier",{maxLength:120})}{field("Maelezo / Notes (optional)","notes",{maxLength:500})}
      <div style={{fontSize:19,color:t.gold,fontWeight:800,margin:"10px 0"}}>Jumla / Total: {fmt(amt)}</div>
      <button disabled={busy||rows===null} style={{...btn,width:"100%",background:t.gold,color:"#101827"}} type="submit">{busy?"Inahifadhi / Saving…":editing?"Hifadhi mabadiliko / Save changes":"Hifadhi ununuzi / Save purchase"}</button>
      {editing&&<div style={{display:"flex",gap:8,marginTop:8}}><button type="button" disabled={busy} style={btn} onClick={reset}>Ghairi / Cancel</button><button type="button" disabled={busy||rows===null} style={{...btn,color:t.rd}} onClick={()=>mutate(true)}>Futa / Delete</button></div>}
      {notice&&<p role="status">{notice}</p>}
    </form>
    {!initialRecord&&<div style={box}><h3 style={{margin:"0 0 9px"}}>Historia / Purchase history</h3><div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{[["day","Siku / Day"],["week","Wiki / Week"],["month","Mwezi / Month"]].map(([k,l])=><button key={k} style={{...btn,borderColor:range===k?t.gold:t.border}} onClick={()=>setRange(k)}>{l}</button>)}</div><p style={{fontSize:12,color:t.dim}}>{selected.join(" — ")} · {rows===null?"—":fmt(total(...selected))}</p><input aria-label="Search purchases" style={inp} placeholder="Tafuta / Search" value={search} onChange={e=>setSearch(e.target.value)}/>{visible.map(r=><div key={r.id} style={{padding:"10px 0",borderBottom:"1px solid "+t.border}}><b>{r.purchase_details.name}</b><div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",fontSize:12}}><span>{r.cost_date} · {r.purchase_details.quantity} {r.purchase_details.unit} × {fmt(r.purchase_details.unit_price)}<br/>{r.purchase_details.supplier}</span><b>{fmt(r.amount)}</b><button style={btn} onClick={()=>edit(r)}>✏️</button></div></div>)}{rows!==null&&!visible.length&&<p style={{fontSize:12}}>Hakuna rekodi / No purchases in this period</p>}</div>}
    {!initialRecord&&<div style={box}><button style={btn} onClick={()=>audit===null?loadAudit():setAudit(null)}> {audit===null?"Historia ya mabadiliko / Audit log":"Ficha / Hide audit"}</button>{auditError&&<p style={{color:t.rd}}>{auditError}</p>}{audit!==null&&<><p style={{fontSize:11,color:t.dim}}>Mabadiliko 50 ya mwisho / Latest 50 changes · authenticated account ID</p>{audit.map(x=><div key={x.id} style={{borderBottom:"1px solid "+t.border,padding:"8px 0",fontSize:12}}><b>{x.operation} · {(x.new_row||x.old_row)?.purchase_details?.name}</b><div>{new Date(x.changed_at).toLocaleString("en-GB",{timeZone:"Africa/Dar_es_Salaam"})} EAT</div><div>{x.old_row?fmt(x.old_row.amount):"—"} → {x.new_row?fmt(x.new_row.amount):"—"}</div><small style={{overflowWrap:"anywhere"}}>{x.changed_by||"System / SQL"}</small></div>)}{!audit.length&&<p>No changes yet / Hakuna mabadiliko</p>}</>}</div>}
  </div>
}
