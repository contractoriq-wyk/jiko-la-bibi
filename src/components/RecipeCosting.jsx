// V151c: read-only batch costing worksheet; does not write to the ledger,
// change menu prices, allocate overhead or deduct inventory.
import {useEffect,useRef,useState} from "react";
import {supabase} from "../lib/supabase";
import {readReview,saveReview} from "../lib/operationsReview";

const units=["kg","g","L","ml","pcs","bag","crate","box","bunch","other"];
const decimal=(v,limit=1000000000)=>typeof v==="string"&&/^\d{1,10}(\.\d{1,3})?$/.test(v.trim())&&Number(v)<=limit?Number(v):null;
const integer=(v,limit=1000000000)=>typeof v==="string"&&/^\d{1,10}$/.test(v.trim())&&Number(v)<=limit?Number(v):null;
export function recipeEstimate({rows,yieldCount,extra,price}){
  const portions=integer(yieldCount,100000),additional=integer(extra),selling=integer(price);
  const items=rows.map(r=>{
    const qty=decimal(r.qty,1000000),rate=integer(r.rate);
    return r.name.trim()&&units.includes(r.unit)&&qty!==null&&qty>0&&rate!==null&&rate>0?qty*rate:null;
  });
  const candidate=items.reduce((a,b)=>a+(b??0),additional??0);
  const complete=candidate<=1000000000000&&rows.length>0&&rows.length<=50&&items.every(i=>i!==null)&&portions!==null&&portions>0&&additional!==null;
  const batch=complete?candidate:null;
  const perPortion=batch===null?null:batch/portions;
  const contribution=perPortion!==null&&selling!==null&&selling>0?selling-perPortion:null;
  return {items,complete,batch,perPortion,contribution,margin:contribution===null?null:100*contribution/selling};
}
const blank=id=>({id,name:"",unit:"kg",qty:"",rate:""});
const money=n=>n===null?"—":"TZS "+n.toLocaleString("en-US",{maximumFractionDigits:2});
export default function RecipeCosting({t,catalog=[],itemCosts={},synced}){
  const [product,setProduct]=useState(""),[portion,setPortion]=useState(""),[yieldCount,setYield]=useState(""),[extra,setExtra]=useState(""),[price,setPrice]=useState("");
  const [rows,setRows]=useState([blank(1)]),[next,setNext]=useState(2);
  const [records,setRecords]=useState(null),[recordKey,setRecordKey]=useState(""),[revision,setRevision]=useState(0),[history,setHistory]=useState([]),[refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const lock=useRef(false),request=useRef(0),newKey=useRef("");
  useEffect(()=>{if(!synced)return;let alive=true;setRecords(null);readReview(supabase,"recipe").then(a=>{if(alive)setRecords(a);}).catch(e=>{if(alive)setMessage("Saved recipes unavailable / Check V151d SQL: "+(e.message||""));});return()=>{alive=false;};},[synced,refresh]);
  const selected=catalog.find(r=>String(r.id)===product);
  const result=recipeEstimate({rows,yieldCount,extra,price});
  const label={fontSize:12,fontWeight:650,minWidth:0,display:"grid",gap:4};
  const input={width:"100%",boxSizing:"border-box",minWidth:0,minHeight:44,padding:9,border:"1px solid "+t.border,borderRadius:8,color:t.inputColor,background:t.inputBg,fontSize:14};
  const box={border:"1px solid "+t.border,background:t.cardBg,borderRadius:14,padding:12,minWidth:0};
  const grid={display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8};
  const btn={minHeight:44,border:"1px solid "+t.border,background:t.bg3,color:t.text,borderRadius:8,padding:8,fontWeight:750,cursor:"pointer"};
  const small={fontSize:11,lineHeight:1.5,color:t.dim,margin:"5px 0"};
  function choose(id){setProduct(id);const p=catalog.find(r=>String(r.id)===id);setPortion("");setPrice(p&&!p.mixed&&integer(String(p.price))>0?String(p.price):"");}
  const change=(id,k,v)=>setRows(prev=>prev.map(r=>r.id===id?{...r,[k]:v}:r));
  function reset(){if(lock.current||!window.confirm("Futa makadirio haya? / Clear this worksheet?"))return;request.current++;setRecordKey("");setRevision(0);setHistory([]);newKey.current="";setProduct("");setPortion("");setYield("");setExtra("");setPrice("");setRows([blank(next)]);setNext(n=>n+1);setMessage("");}
  async function openRecord(key){if(lock.current||!window.confirm("Open saved standard? Unsaved inputs will be replaced."))return;const run=++request.current;lock.current=true;setBusy(true);try{const list=await readReview(supabase,"recipe",key);if(run!==request.current||!list.length)throw Error("Standard unavailable");const h=list[0],p=h.payload;setRecordKey(key);setRevision(h.revision);setHistory(list);setProduct(p.product||"");setPortion(p.portion);setYield(p.yieldCount);setExtra(p.extra);setPrice(p.price);setRows(p.rows.map((r,i)=>({...r,id:i+1})));setNext(p.rows.length+1);setMessage("✓ Loaded revision "+h.revision);}catch(e){setMessage(e.message||"Read failed");}finally{lock.current=false;setBusy(false);}}
  async function save(){if(lock.current||!records||!result.complete||result.contribution===null||!portion.trim())return;if(!window.confirm("Save this owner-approved recipe standard? No menu or ledger changes."))return;
    lock.current=true;setBusy(true);setMessage("");try{const key=recordKey||(newKey.current||(newKey.current=crypto.randomUUID()));const payload={product,productName:selected?.name??(history[0]?.payload?.product===product?history[0].payload.productName||"":""),portion:portion.trim(),yieldCount:yieldCount.trim(),extra:extra.trim(),price:price.trim(),rows:rows.map(({name,unit,qty,rate})=>({name:name.trim(),unit,qty:qty.trim(),rate:rate.trim()}))};const saved=await saveReview(supabase,"recipe",key,revision,payload);setRecordKey(key);setRevision(saved.revision);setHistory(a=>[saved,...a]);setRecords(a=>[saved,...a.filter(r=>r.record_key!==key)]);setMessage("✓ Imehifadhiwa / Recipe revision "+saved.revision+" saved");}catch(e){setRecords(null);setMessage("Haijathibitishwa / Save not confirmed. Reload saved standards, then open the latest version before retrying. "+(e.message||""));}finally{lock.current=false;setBusy(false);}
  }
  if(!synced)return <div role="status" style={box}>Takwimu hazijathibitishwa / Menu data not confirmed. Wait for sync before costing.</div>;
  return <section aria-label="Mapishi / Recipe costing" style={{display:"grid",gap:8,color:t.text,fontFamily:"system-ui,sans-serif",minWidth:0}}>
    <div style={{...box,background:"linear-gradient(145deg,#172E49,#0B1B30)",color:"#F4F7FC",border:"1px solid #9E8247"}}>
      <h2 style={{fontSize:20,margin:"0 0 4px"}}>Mapishi na vipimo / Recipe & portion costing</h2>
      <p style={{fontSize:12,color:"#CBD5E1",margin:0}}>Makadirio ya gharama kwa sahani / Estimate direct cost per plate.</p>
    </div>
    <div style={box}>
      <strong>Mapishi yaliyohifadhiwa / Saved standards</strong>
      <div style={{display:"flex",gap:6,marginTop:6}}><button type="button" style={btn} disabled={busy} onClick={()=>setRefresh(n=>n+1)}>Sasisha / Reload list</button><button type="button" style={btn} disabled={busy} onClick={reset}>+ Jipya / New</button></div>
      {message&&<p role="status" style={{...small,overflowWrap:"anywhere"}}>{message}</p>}
      {!!records?.length&&<label style={{...label,marginTop:6}}>Fungua mapishi / Open saved standard<select style={input} value="" disabled={busy} onChange={e=>{if(e.target.value)openRecord(e.target.value);}}><option value="">Chagua / Select</option>{records.map(r=><option key={r.record_key} value={r.record_key}>{r.payload.productName? r.payload.productName+" · ":""}{r.payload.portion} · #{r.revision}</option>)}</select></label>}
      {records?.length===0&&<p style={small}>No saved standards yet.</p>}
      {recordKey&&<p style={small}>Editing revision #{revision} · {history.length} saved revision(s)</p>}
    </div>
    <fieldset disabled={busy} style={{padding:0,border:0,margin:0,minWidth:0,display:"grid",gap:8}}>
    <div style={box}>
      <label style={label}>Chagua chakula / Menu item<select style={input} value={product} onChange={e=>choose(e.target.value)}><option value="">Chagua / Select (optional)</option>{catalog.filter(r=>!r.hidden).map(r=><option key={r.id} value={String(r.id)}>{r.name}</option>)}</select></label>
      <label style={{...label,marginTop:8}}>Kipimo au jina la mapishi / Portion or recipe name<input style={input} value={portion} maxLength={120} onChange={e=>setPortion(e.target.value)} placeholder="Mf. Wali nyama · Medium"/></label>
      {selected?.mixed&&<p style={small}>Vipimo tofauti / Multiple sizes: enter the exact selling price for this portion yourself.</p>}
      {selected&&!selected.mixed&&integer(String(itemCosts[selected.id]))!==null&&<p style={small}>Gharama iliyowekwa / Current configured unit cost: {money(Number(itemCosts[selected.id]))}. Reference only.</p>}
      <div style={{...grid,marginTop:8}}>
        <label style={label}>Sahani halisi / Sellable portions<input style={input} inputMode="numeric" placeholder="10" value={yieldCount} onChange={e=>setYield(e.target.value)}/></label>
        <label style={label}>Bei kwa sahani / Price per plate (TZS)<input style={input} inputMode="numeric" placeholder="5000" value={price} onChange={e=>setPrice(e.target.value)}/></label>
      </div>
      <p style={small}>Tumia idadi halisi baada ya kupika na upotevu / Use actual sellable yield after cooking and waste.</p>
    </div>
    <div style={box}>
      <strong>Malighafi / Ingredients</strong><p style={small}>Weka kiasi kilichotumika na bei ya ununuzi kwa kipimo hicho hicho. / Use the amount consumed and purchase price for that exact unit. Convert units first (1 kg = 1000 g). Include oil, spices and other ingredients.</p>
      {rows.map((r,i)=><div key={r.id} style={{borderTop:"1px solid "+t.border,padding:"10px 0",display:"grid",gap:6}}>
        <div style={{display:"flex",alignItems:"center",gap:6}}><label style={{...label,flex:1}}>Malighafi {i+1} / Ingredient<input style={input} value={r.name} maxLength={120} onChange={e=>change(r.id,"name",e.target.value)}/></label><button type="button" style={{...btn,color:t.rd,alignSelf:"end"}} disabled={rows.length===1} aria-label={"Ondoa / Remove ingredient "+(i+1)} onClick={()=>setRows(prev=>prev.filter(x=>x.id!==r.id))}>×</button></div>
        <div style={grid}><label style={label}>Kipimo / Unit<select style={input} value={r.unit} onChange={e=>change(r.id,"unit",e.target.value)}>{units.map(u=><option key={u}>{u}</option>)}</select></label><label style={label}>Kiasi / Quantity<input style={input} inputMode="decimal" value={r.qty} onChange={e=>change(r.id,"qty",e.target.value)}/></label></div>
        <div style={grid}><label style={label}>Bei kwa {r.unit} / TZS per {r.unit}<input style={input} inputMode="numeric" value={r.rate} onChange={e=>change(r.id,"rate",e.target.value)}/></label><div style={{alignSelf:"center",fontSize:12}}>Gharama / Cost<strong style={{display:"block",fontSize:16}}>{money(result.items[i])}</strong></div></div>
      </div>)}
      <button type="button" style={{...btn,width:"100%"}} disabled={rows.length>=50} onClick={()=>{setRows(prev=>[...prev,blank(next)]);setNext(n=>n+1);}}>+ Ongeza / Add ingredient</button>
      <label style={{...label,marginTop:10}}>Gharama nyingine za kundi / Other direct batch costs (TZS)<input style={input} inputMode="numeric" value={extra} onChange={e=>setExtra(e.target.value)} placeholder="0"/></label>
      <p style={small}>Mf. vifungashio au mafuta ya kupikia yasiyohesabiwa / E.g. packaging or direct cooking fuel not already included. Enter 0 if none. Do not count a cost twice.</p>
    </div>
    <div style={box} aria-live="polite">
      <strong>Makadirio / Estimate</strong>
      {!result.complete&&<p style={{...small,color:t.gold}}>Jaza malighafi zote, idadi ya sahani na gharama nyingine. / Complete valid ingredients, sellable yield and other direct costs (batch maximum TZS 1 trillion).</p>}
      <div style={{...grid,marginTop:8}}>{[["Gharama za kundi / Batch",money(result.batch),t.text],["Gharama kwa sahani / Per plate",money(result.perPortion),t.gold],["Mchango kwa sahani / Contribution",money(result.contribution),result.contribution!==null&&result.contribution<0?t.rd:t.gr],["Asilimia ya mchango / Margin",result.margin===null?"—":result.margin.toFixed(1)+"%",t.text]].map(([k,v,c])=><div key={k} style={{background:t.bg3,borderRadius:9,padding:9,minWidth:0}}><span style={{fontSize:11,color:t.dim}}>{k}</span><strong style={{display:"block",fontSize:18,color:c,overflowWrap:"anywhere"}}>{v}</strong></div>)}</div>
      {result.complete&&result.contribution===null&&<p style={small}>Enter a positive selling price for contribution and margin.</p>}
      <p style={small}>Si faida halisi / Not net profit. This excludes staff, overhead and other unentered costs. Saved recipe standards do not change the configured unit cost; review actual kitchen yields before setting a product cost separately. No stock deductions, ledger or menu changes.</p>
      <button type="button" style={{...btn,width:"100%",background:t.gold,color:t.onGold}} disabled={busy||!records||!result.complete||result.contribution===null||!portion.trim()} onClick={save}>{busy?"Saving…":recordKey?"Hifadhi marekebisho / Save revision":"Hifadhi mapishi / Save standard"}</button>
      <button type="button" style={{...btn,width:"100%",marginTop:6}} onClick={reset}>Anza upya / Clear worksheet</button>
    </div>
    </fieldset>
    {!!history.length&&<div style={box}><strong>Historia / Recipe revisions</strong>{history.map(h=><details key={h.revision} style={{borderTop:"1px solid "+t.border,padding:"8px 0"}}><summary>#{h.revision} · {h.payload.portion}</summary><p style={small}>{new Date(h.created_at).toLocaleString("en-GB",{timeZone:"Africa/Dar_es_Salaam"})} · {money(recipeEstimate(h.payload).perPortion)} / plate</p>{h.payload.rows.map((r,i)=><p key={i} style={small}>{r.name}: {r.qty} {r.unit} × {money(Number(r.rate))}</p>)}</details>)}</div>}
  </section>;
}
