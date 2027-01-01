// V151c: read-only batch costing worksheet; does not write to the ledger,
// change menu prices, allocate overhead or deduct inventory.
import {useState} from "react";

const units=["kg","g","L","ml","pcs","bag","crate","box","bunch","other"];
const decimal=(v,limit=1000000000)=>typeof v==="string"&&/^\d{1,10}(\.\d{1,3})?$/.test(v.trim())&&Number(v)<=limit?Number(v):null;
const integer=(v,limit=1000000000)=>typeof v==="string"&&/^\d{1,10}$/.test(v.trim())&&Number(v)<=limit?Number(v):null;
export function recipeEstimate({rows,yieldCount,extra,price}){
  const portions=integer(yieldCount,100000),additional=integer(extra),selling=integer(price);
  const items=rows.map(r=>{
    const qty=decimal(r.qty,1000000),rate=integer(r.rate);
    return r.name.trim()&&units.includes(r.unit)&&qty!==null&&qty>0&&rate!==null&&rate>0?qty*rate:null;
  });
  const complete=rows.length>0&&rows.length<=50&&items.every(i=>i!==null)&&portions!==null&&portions>0&&additional!==null;
  const batch=complete?items.reduce((a,b)=>a+b,additional):null;
  const perPortion=batch===null?null:batch/portions;
  const contribution=perPortion!==null&&selling!==null&&selling>0?selling-perPortion:null;
  return {items,complete,batch,perPortion,contribution,margin:contribution===null?null:100*contribution/selling};
}
const blank=id=>({id,name:"",unit:"kg",qty:"",rate:""});
const money=n=>n===null?"—":"TZS "+n.toLocaleString("en-US",{maximumFractionDigits:2});
export default function RecipeCosting({t,catalog=[],itemCosts={},synced}){
  const [product,setProduct]=useState(""),[portion,setPortion]=useState(""),[yieldCount,setYield]=useState(""),[extra,setExtra]=useState(""),[price,setPrice]=useState("");
  const [rows,setRows]=useState([blank(1)]),[next,setNext]=useState(2);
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
  function reset(){if(!window.confirm("Futa makadirio haya? / Clear this worksheet?"))return;setProduct("");setPortion("");setYield("");setExtra("");setPrice("");setRows([blank(next)]);setNext(n=>n+1);}
  if(!synced)return <div role="status" style={box}>Takwimu hazijathibitishwa / Menu data not confirmed. Wait for sync before costing.</div>;
  return <section aria-label="Mapishi / Recipe costing" style={{display:"grid",gap:8,color:t.text,fontFamily:"system-ui,sans-serif",minWidth:0}}>
    <div style={{...box,background:"linear-gradient(145deg,#172E49,#0B1B30)",color:"#F4F7FC",border:"1px solid #9E8247"}}>
      <h2 style={{fontSize:20,margin:"0 0 4px"}}>Mapishi na vipimo / Recipe & portion costing</h2>
      <p style={{fontSize:12,color:"#CBD5E1",margin:0}}>Makadirio ya gharama kwa sahani / Estimate direct cost per plate.</p>
    </div>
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
      {!result.complete&&<p style={{...small,color:t.gold}}>Jaza malighafi zote, idadi ya sahani na gharama nyingine. / Complete every ingredient, sellable yield and other direct costs.</p>}
      <div style={{...grid,marginTop:8}}>{[["Gharama za kundi / Batch",money(result.batch),t.text],["Gharama kwa sahani / Per plate",money(result.perPortion),t.gold],["Mchango kwa sahani / Contribution",money(result.contribution),result.contribution!==null&&result.contribution<0?t.rd:t.gr],["Asilimia ya mchango / Margin",result.margin===null?"—":result.margin.toFixed(1)+"%",t.text]].map(([k,v,c])=><div key={k} style={{background:t.bg3,borderRadius:9,padding:9,minWidth:0}}><span style={{fontSize:11,color:t.dim}}>{k}</span><strong style={{display:"block",fontSize:18,color:c,overflowWrap:"anywhere"}}>{v}</strong></div>)}</div>
      {result.complete&&result.contribution===null&&<p style={small}>Enter a positive selling price for contribution and margin.</p>}
      <p style={small}>Si faida halisi / Not net profit. This excludes staff, overhead and other unentered costs. Estimates are not saved; review with actual kitchen yields before setting a product cost separately. No stock deductions, ledger or menu changes.</p>
      <button type="button" style={{...btn,width:"100%"}} onClick={reset}>Anza upya / Clear worksheet</button>
    </div>
  </section>;
}
