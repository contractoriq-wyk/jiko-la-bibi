// V150a — purchase price intelligence and current product costing.
// Existing purchase ledger is read-only here; cost edits use AdminContext's confirmed setter.
import {useEffect,useMemo,useRef,useState} from "react";
import {supabase} from "../lib/supabase";
import {verifyAdminRole} from "../lib/adminIntegrity";
import {validCost} from "../lib/financeIntegrity";
import {darDay} from "../lib/storefrontActions";

const norm=s=>String(s??"").trim().replace(/\s+/g," ").toLowerCase();
const amount=v=>validCost(v)?Number(v):null;
const money=v=>v===null||!Number.isFinite(v)?"—":"TZS "+Math.round(v).toLocaleString("en-US");
const shift=(d,n)=>{const a=new Date(d+"T12:00:00Z");a.setUTCDate(a.getUTCDate()+n);return a.toISOString().slice(0,10);};
export function costCatalog(catalog,costs){
  return catalog.filter(r=>!r.hidden).map(r=>{
    const cost=amount(costs[r.id]),price=amount(r.price);
    const contribution=!r.mixed&&price!==null&&price>0&&cost!==null?price-cost:null;
    return {...r,cost,price,contribution,margin:contribution===null?null:100*contribution/price};
  });
}
export function purchasePriceStats(rows){
  const groups=new Map();let excluded=0,spending=0;
  for(const r of rows){
    const d=r.purchase_details||{},q=Number(d.quantity),p=Number(d.unit_price),a=Number(r.amount);
    if(!norm(d.name)||!norm(d.unit)||!norm(r.category)||!/^\d{4}-\d{2}-\d{2}$/.test(r.cost_date||"")||!Number.isFinite(q)||q<=0||!Number.isSafeInteger(p)||p<=0||!Number.isSafeInteger(a)||a<=0||Math.round(q*p)!==a){excluded++;continue;}
    const key=JSON.stringify([norm(r.category),norm(d.name),norm(d.unit)]);
    if(!groups.has(key))groups.set(key,{key,name:String(d.name).trim(),category:String(r.category),unit:String(d.unit).trim(),records:[],suppliers:new Map(),sum:0,quantity:0});
    const g=groups.get(key);g.records.push({id:r.id,date:r.cost_date,price:p,quantity:q,supplier:String(d.supplier??"").trim()});
    g.sum+=a;g.quantity+=q;spending+=a;
    const supplier=norm(d.supplier);
    if(supplier){const s=g.suppliers.get(supplier)||{name:String(d.supplier).trim(),sum:0,quantity:0,count:0};s.sum+=a;s.quantity+=q;s.count++;g.suppliers.set(supplier,s);}
  }
  const items=[...groups.values()].map(g=>{
    const records=g.records.sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id),undefined,{numeric:true}));
    const latest=records[0],previous=records[1]||null;
    // Historical comparison only. Supplier observations may be for differing quality/pack sizes.
    return {...g,records,latest,previous,delta:previous?100*(latest.price-previous.price)/previous.price:null,average:g.sum/g.quantity,suppliers:[...g.suppliers.values()].map(s=>({...s,average:s.sum/s.quantity})).sort((a,b)=>a.average-b.average)};
  }).sort((a,b)=>b.sum-a.sum||a.name.localeCompare(b.name));
  return {items,spending,excluded,valid:rows.length-excluded};
}
export function validCostDraft(value){
  return typeof value==="string"&&/^\d+$/.test(value.trim())&&Number.isSafeInteger(Number(value))&&Number(value)<=2147483647;
}
const tabs=[["cost","Gharama","Product costing"],["supplier","Wauzaji","Supplier prices"]];
export default function CostIntelligence({t,catalog,itemCosts,setCost,synced,ledgerRevision,presenterMode=false}){
  const [view,setView]=useState("cost"),[filter,setFilter]=useState("missing"),[query,setQuery]=useState(""),[limit,setLimit]=useState(12);
  const [editing,setEditing]=useState(null),[draft,setDraft]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [days,setDays]=useState(30),[refresh,setRefresh]=useState(0),[state,setState]=useState(null),[expanded,setExpanded]=useState(null);
  const end=darDay(),start=shift(end,-days+1),key=start+"|"+end+"|"+refresh+"|"+ledgerRevision;
  useEffect(()=>{
    if(view!=="supplier"||presenterMode||!synced)return;
    let alive=true;
    (async()=>{try{
      if(!supabase||await verifyAdminRole(supabase)!=="owner")throw Error("Owner permission not verified");
      const rows=[];
      for(let i=0;;i+=500){
        const {data,error}=await supabase.from("daily_costs").select("id,cost_date,category,amount,purchase_details").not("purchase_details","is",null).gte("cost_date",start).lte("cost_date",end).order("cost_date",{ascending:true}).order("id",{ascending:true}).range(i,i+499);
        if(error||!Array.isArray(data))throw error||Error("Incomplete purchase read");
        rows.push(...data);if(data.length<500)break;
      }
      if(alive)setState({key,rows});
    }catch{if(alive)setState({key,error:true});}})();
    return()=>{alive=false;};
  },[view,presenterMode,synced,key,start,end]);
  const rows=useMemo(()=>costCatalog(catalog,itemCosts),[catalog,itemCosts]);
  const stats=useMemo(()=>state?.key===key&&!state.error?purchasePriceStats(state.rows):null,[state,key]);
  const box={padding:12,borderRadius:15,border:"1px solid "+t.border,background:t.cardBg,minWidth:0};
  const note={margin:"5px 0",fontSize:11,color:t.dim,lineHeight:1.45};
  const btn={minHeight:44,border:"1px solid "+t.border,borderRadius:10,padding:"8px 11px",background:t.bg3,color:t.text,fontWeight:700,cursor:"pointer",fontSize:12};
  const input={width:"100%",minWidth:0,boxSizing:"border-box",border:"1px solid "+t.border,background:t.inputBg,color:t.inputColor,borderRadius:9,padding:10,minHeight:44,fontSize:14};
  const grid={display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7};
  const row={display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,minWidth:0};
  const metric=(sw,en,v,col)=><div style={{...box,background:t.bg3,padding:10}}><strong style={{display:"block",color:col,fontSize:23,overflowWrap:"anywhere"}}>{v}</strong><span style={{fontSize:12,fontWeight:700}}>{sw}</span><div style={note}>{en}</div></div>;
  const visible=rows.filter(r=>(filter==="all"||filter==="missing"&&r.cost===null||filter==="below"&&r.contribution!==null&&r.contribution<0||filter==="mixed"&&r.mixed)&&(!query||norm(r.name).includes(norm(query)))).sort((a,b)=>Number(b.cost===null)-Number(a.cost===null)||a.name.localeCompare(b.name));
  const productsMissing=rows.filter(r=>r.cost===null).length,below=rows.filter(r=>r.contribution!==null&&r.contribution<0).length;
  function begin(r){setEditing(r.id);setDraft(r.cost===null?"":String(r.cost));setNotice("");}
  async function save(){
    if(lock.current||!synced||!validCostDraft(draft)||editing===null)return;
    if(Number(draft)===0&&!window.confirm("Thibitisha gharama sifuri / Confirm intentional zero cost?"))return;
    lock.current=true;setBusy(true);setNotice("");
    try{if(await setCost(editing,Number(draft))){setNotice("✓ Gharama imehifadhiwa / Cost saved and confirmed");setEditing(null);}else setNotice("✗ Haijathibitishwa / Not saved — check connection and retry");}
    catch{setNotice("✗ Haijathibitishwa / Not saved — check connection and retry");}
    finally{lock.current=false;setBusy(false);}
  }
  if(presenterMode)return null;
  return <section aria-label="Akili ya gharama / Cost intelligence" style={{display:"grid",gap:10,color:t.text,fontFamily:"system-ui,sans-serif",minWidth:0}}>
    <div style={{...box,background:"linear-gradient(145deg,#172E49,#0B1B30)",border:"1px solid #9E8247",color:"#F4F7FC"}}>
      <small style={{color:"#E9C77D",fontWeight:800}}>V150a · COST INTELLIGENCE</small>
      <h2 style={{fontFamily:"Georgia,serif",fontSize:24,margin:"3px 0"}}>Akili ya gharama</h2>
      <p style={{fontSize:12,margin:0,color:"#CBD5E1"}}>Gharama za bidhaa na bei za wauzaji / Product costs and supplier prices</p>
    </div>
    <div role="group" aria-label="Cost intelligence sections" style={grid}>{tabs.map(([k,sw,en])=><button key={k} type="button" aria-pressed={view===k} disabled={busy} onClick={()=>{setView(k);setQuery("");setLimit(12);setExpanded(null);}} style={{...btn,background:view===k?t.gold:t.bg3,color:view===k?t.onGold:t.text}}>{sw}<span style={{display:"block",fontSize:10}}>{en}</span></button>)}</div>
    {!synced?<div role="status" style={box}>Takwimu hazijathibitishwa / Data not confirmed. Reopen or refresh the app before editing.</div>:view==="cost"?<>
      <div style={grid}>{metric("Gharama kamili","Costs configured",rows.length-productsMissing+"/"+rows.length,t.gr)}{metric("Gharama pungufu","Missing costs",productsMissing,t.gold)}{metric("Bei chini ya gharama","Below configured cost",below,t.rd)}{metric("Vipimo tofauti","Mixed portions / units",rows.filter(r=>r.mixed).length,t.bl)}</div>
      <div style={box}><p style={note}>Faida kwa kipimo = bei ya menyu − gharama iliyowekwa. / Unit contribution is menu price less configured cost, before operations and staff. Mixed sizes/spirits have no reliable single-unit margin; review their cost basis separately.</p>
        <label style={note}>Chuja bidhaa / Filter products<select style={input} disabled={busy} value={filter} onChange={e=>{setFilter(e.target.value);setLimit(12);setEditing(null);}}>{[["missing","Gharama pungufu / Missing costs"],["below","Bei chini ya gharama / Below cost"],["mixed","Vipimo tofauti / Mixed units"],["all","Zote / All products"]].map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
        <input style={{...input,marginTop:6}} aria-label="Tafuta bidhaa / Search products" placeholder="Tafuta bidhaa / Search products" disabled={busy} value={query} onChange={e=>{setQuery(e.target.value);setLimit(12);setEditing(null);}}/>
      </div>
      {notice&&<div role="status" style={box}>{notice}</div>}
      {visible.slice(0,limit).map(r=><article key={r.id} style={box}>
        <div style={row}><strong style={{overflowWrap:"anywhere"}}>{r.name}</strong><span style={{fontSize:11,color:r.cost===null?t.gold:t.dim}}>{r.cost===null?"Pungufu / Missing":"Imewekwa / Set"}</span></div>
        <div style={{...grid,marginTop:9}}><div style={note}>Bei / Menu price<strong style={{display:"block",fontSize:15,color:t.text}}>{r.mixed?"—":money(r.price)}</strong></div><div style={note}>Gharama / Unit cost<strong style={{display:"block",fontSize:15,color:t.gold}}>{money(r.cost)}</strong></div><div style={note}>Mchango / Unit contribution<strong style={{display:"block",fontSize:15,color:r.contribution!==null&&r.contribution<0?t.rd:t.gr}}>{money(r.contribution)}</strong></div><div style={note}>Asilimia / Contribution margin<strong style={{display:"block",fontSize:15,color:t.text}}>{r.margin===null?"—":r.margin.toFixed(1)+"%"}</strong></div></div>
        {r.mixed&&<p style={note}>Vipimo tofauti / Multiple sizes or units. A shared cost may not reflect each sale. No margin shown.</p>}
        {editing===r.id?<div style={{display:"grid",gap:7,marginTop:8}}><label style={note}>Gharama kwa kipimo / Configured TZS unit cost<input style={input} inputMode="numeric" value={draft} onChange={e=>setDraft(e.target.value)} disabled={busy}/></label><p style={note}>Mauzo yajayo hutumia gharama mpya; rekodi za zamani zenye snapshot hazibadiliki. / New sales use this cost; existing snapshots stay unchanged. Legacy sales without snapshots may use the new cost.</p><div style={grid}><button type="button" style={btn} disabled={busy} onClick={()=>setEditing(null)}>Ghairi / Cancel</button><button type="button" style={{...btn,background:t.gold,color:t.onGold}} disabled={busy||!validCostDraft(draft)} onClick={save}>{busy?"Saving…":"Hifadhi / Save"}</button></div></div>:<button type="button" style={{...btn,marginTop:5,width:"100%"}} disabled={busy} onClick={()=>begin(r)}>{r.cost===null?"Weka gharama / Set cost":"Hariri gharama / Edit cost"}</button>}
      </article>)}
      {!visible.length&&<div style={box}>Hakuna bidhaa zinazolingana / No matching products</div>}
      {visible.length>limit&&<button style={btn} onClick={()=>setLimit(v=>v+12)}>Onyesha zaidi / Show more ({visible.length-limit})</button>}
    </>:<>
      <div style={box}><div style={row}><strong>Historia ya bei / Price history</strong><button type="button" style={btn} onClick={()=>setRefresh(v=>v+1)}>Sasisha / Refresh</button></div>
        <div style={{...grid,marginTop:8}}>{[30,90].map(n=><button key={n} type="button" aria-pressed={n===days} style={{...btn,background:n===days?t.gold:t.bg3,color:n===days?t.onGold:t.text}} onClick={()=>{setDays(n);setLimit(12);setExpanded(null);}}>Siku {n} / {n} days</button>)}</div>
        <p style={note}>{start} – {end} · Dar es Salaam. Comparisons match recorded item name, category and unit; check grade, pack size and delivery terms before changing suppliers.</p>
      </div>
      {state?.key===key&&state.error?<div role="alert" style={box}>Imeshindwa kupakia / Unable to read complete purchase history. Use Refresh to retry.</div>:!stats?<div role="status" style={box}>Inapakia / Loading purchase records…</div>:<>
        <div style={grid}>{metric("Matumizi","Comparable itemized purchases",money(stats.spending),t.gold)}{metric("Bidhaa","Matched item groups",stats.items.length,t.text)}{metric("Bei imepanda","Latest price increased",stats.items.filter(r=>r.delta>0).length,t.rd)}{metric("Bei imeshuka","Latest price decreased",stats.items.filter(r=>r.delta<0).length,t.gr)}</div>
        {stats.excluded>0&&<div role="status" style={box}>{stats.excluded} rekodi hazilingani / records excluded due to invalid or inconsistent details.</div>}
        <input style={input} aria-label="Search purchased goods" placeholder="Tafuta bidhaa / Search purchased goods" value={query} onChange={e=>{setQuery(e.target.value);setLimit(12);}}/>
        {stats.items.filter(r=>norm(r.name).includes(norm(query))).slice(0,limit).map(r=><article key={r.key} style={box}>
          <div style={row}><strong style={{overflowWrap:"anywhere"}}>{r.name} · {r.unit}</strong><span style={{color:r.delta>0?t.rd:r.delta<0?t.gr:t.dim,fontWeight:800,fontSize:12}}>{r.delta===null?"—":(r.delta>0?"+":"")+r.delta.toFixed(1)+"%"}</span></div>
          <p style={note}>{r.category.replace(/_/g," ")} · {r.records.length} rekodi / records</p>
          <div style={grid}><div style={note}>Bei ya mwisho / Latest price<strong style={{display:"block",color:t.gold,fontSize:17}}>{money(r.latest.price)}</strong>{r.latest.date}</div><div style={note}>Bei iliyopita / Previous price<strong style={{display:"block",color:t.text,fontSize:17}}>{money(r.previous?.price??null)}</strong>{r.previous?.date||"—"}</div></div>
          <p style={note}>Jumla / Recorded spending: <b>{money(r.sum)}</b> · Wastani / weighted avg: <b>{money(r.average)}/{r.unit}</b></p>
          <button type="button" aria-expanded={expanded===r.key} style={{...btn,width:"100%"}} onClick={()=>setExpanded(v=>v===r.key?null:r.key)}>{expanded===r.key?"Ficha / Hide":"Linganisha wauzaji / Compare suppliers"} ({r.suppliers.length})</button>
          {expanded===r.key&&<div style={{marginTop:8}}>{r.suppliers.map(s=><div key={s.name} style={{...row,borderTop:"1px solid "+t.border,padding:"8px 0",fontSize:12}}><span style={{minWidth:0,overflowWrap:"anywhere"}}>{s.name}<small style={{display:"block",color:t.dim}}>{s.count} records · {Number(s.quantity.toFixed(3))} {r.unit}</small></span><b>{money(s.average)}/{r.unit}</b></div>)}{!r.suppliers.length&&<p style={note}>Hakuna majina ya wauzaji / No supplier names recorded</p>}<p style={note}>Historical weighted average, not a supplier quote. Unnamed suppliers are excluded from comparison.</p></div>}
        </article>)}
        {!stats.items.filter(r=>norm(r.name).includes(norm(query))).length&&<div style={box}>Hakuna rekodi zinazolingana / No matching purchase records</div>}
        {stats.items.filter(r=>norm(r.name).includes(norm(query))).length>limit&&<button style={btn} onClick={()=>setLimit(v=>v+12)}>Onyesha zaidi / Show more</button>}
      </>}
    </>}
  </section>;
}
