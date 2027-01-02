// V150 Signature Command Center: read-only projection of the existing ledger.
// No writes, new tables, or changes to cost snapshots.
import {useEffect,useState} from "react";
import {financeTotals,validCost,FINANCE_FORMULA} from "../lib/financeIntegrity";
import {WEEK_LABEL,currentGoalKey} from "../lib/reportingCalendar";
import {bizStatus} from "../lib/bizHours";

export function commandSummary(sales,costs,itemCosts,includeStaff){
  const f=financeTotals(sales,costs,itemCosts,includeStaff);
  return {...f,count:sales.length,coverage:sales.length?Math.round((sales.length-f.missing)*100/sales.length):null,profit:f.missing?null:f.net};
}
export function commandPriorities(catalog,itemCosts,orders,stockQty,low=5){
  const active=catalog.filter(c=>!c.hidden);
  return {
    missing:active.filter(c=>!validCost(itemCosts[c.id])).length,
    pending:orders.filter(o=>o.status==="pending").length,
    low:active.filter(c=>c.packaged&&!c.mixed&&stockQty[c.id]!==null&&stockQty[c.id]!==undefined&&String(stockQty[c.id]).trim()!==""&&Number.isSafeInteger(Number(stockQty[c.id]))&&Number(stockQty[c.id])>=0&&Number(stockQty[c.id])<=low).length
  };
}
const gold="#F0D28A",green="#85E6BA",amber="#F8C58C",muted="#CBD5E1";
const periods=[["today","Leo","Today"],["week","Wiki Hii","This week"],["last7","Siku 7","Last 7 days"],["month","Mwezi Huu","This month"],["previousMonth","Mwezi Uliopita","Last month"],["last30","Siku 30","Last 30 days"]];
const shortcuts=[["ti-plus","Ingiza Mauzo","Record sales","ingiza","sale"],["ti-shopping-cart","Manunuzi","Purchases","ingiza","purchase"],["ti-receipt","Gharama","Expenses","ingiza","cost"],["ti-chart-bar","Ripoti","Reports","ripoti",0]];
const priorities=[
  ["missing","Gharama za bidhaa pungufu","Products missing configured costs","menu",3,"ti-calculator"],
  ["pending","Oda zinazosubiri","Pending orders · latest 100 loaded","maagizo",0,"ti-clipboard-list"],
  ["low","Bidhaa zinahitaji ukaguzi","Recorded packaged drink counts ≤ 5","menu",2,"ti-package"]
];
const icon=(name,color)=> <i aria-hidden="true" className={"ti "+name} style={{fontSize:20,color,flexShrink:0}}/>;
const grid={display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8};
const flex={display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,minWidth:0};

export default function CommandCenter({t,period,onPeriod,range,summary,goal,ready,error,onRetry,prioritiesReady,counts,staffIncluded,onNavigate,onActions,onAccountability,onMgahawa,onGrowth,presenterMode=false}){
  const [open,setOpen]=useState(()=>bizStatus().open);
  useEffect(()=>{const update=()=>setOpen(bizStatus().open);const timer=setInterval(update,15000);return()=>clearInterval(timer);},[]);
  const format=n=>!ready||n==null||!Number.isFinite(n)?"—":presenterMode?"TZS •••":"TZS "+n.toLocaleString("en-US");
  const goalApplicable=!!currentGoalKey(period);
  const achieved=goalApplicable&&ready&&goal>0?Math.max(0,Math.round(summary.gross/goal*100)):null;
  const coverage=ready?summary.coverage:null;
  const safePct=n=>Number.isFinite(n)?Math.max(0,Math.min(100,n)):0;
  const surface={background:t.cardBg,border:"1px solid "+t.border,borderRadius:16,padding:12,minWidth:0,boxShadow:t.cardShadow};
  const note={fontSize:11,lineHeight:1.4,color:t.dim,margin:0};
  const heroNote={fontSize:11,color:muted,lineHeight:1.4};
  const tile={background:"#0C2035",border:"1px solid #3A506A",borderRadius:11,padding:10,minWidth:0};
  const amount=(n,color)=><strong style={{display:"block",fontSize:"clamp(15px,4.6vw,23px)",lineHeight:1.2,color,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere",marginTop:4}}>{format(n)}</strong>;
  const progress=(value,label)=><div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={safePct(value)} style={{height:7,borderRadius:99,background:"#40536B",overflow:"hidden",marginTop:5}}><div style={{height:"100%",width:safePct(value)+"%",background:"linear-gradient(90deg,#B38D43,#F2D58A)",borderRadius:99}}/></div>;
  const countString=n=>prioritiesReady?(presenterMode?"•••":String(n)):"—";
  const advice=!ready?"Takwimu hazijathibitishwa. / Wait for confirmed data before making decisions.":summary.missing>0?"Kagua gharama za mauzo zilizokosekana. / Review missing sale costs before evaluating profit.":prioritiesReady&&counts.missing>0?"Kamilisha gharama za bidhaa kwa mauzo yajayo. / Complete product costs for future sales.":prioritiesReady&&counts.pending>0?"Kagua oda zinazosubiri. / Review pending orders.":prioritiesReady&&counts.low>0?"Hakiki kiasi cha bidhaa. / Verify low recorded stock counts.":achieved!==null&&achieved<100?"Fuatilia lengo la mauzo kwa kipindi hiki. / Monitor the sales target for this period.":"Angalia mwenendo wa biashara. / Review business performance in Analytics.";
  const adviceTarget=ready&&summary.missing>0?["ripoti",0]:prioritiesReady&&counts.missing>0?["menu",3]:prioritiesReady&&counts.pending>0?["maagizo",0]:prioritiesReady&&counts.low>0?["menu",2]:["akili",0];
  return <div className="signature150" style={{fontFamily:"system-ui,sans-serif",display:"grid",gap:10,minWidth:0,marginBottom:12,color:t.text}}>
    <style>{`.signature150 button{min-height:46px;cursor:pointer;font:inherit;}.signature150 button:focus-visible{outline:2px solid #D4AF37;outline-offset:2px}.sig150-columns{display:grid;gap:10px;min-width:0;align-items:start}.sig150-column{display:grid;gap:10px;min-width:0}@media(min-width:780px){.sig150-columns{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}}`}</style>
    <div style={flex}>
      <div style={{minWidth:0}}><h2 style={{fontFamily:"Georgia,serif",fontSize:24,margin:"0 0 2px",lineHeight:1.1}}>Karibu, Msimamizi</h2><p style={note}>Jiko La Bibi JJJ · Dar es Salaam</p></div>
      <span style={{border:"1px solid "+t.border,background:t.bg3,borderRadius:12,padding:"6px 8px",fontSize:10,flexShrink:0,color:open?t.gr:t.gold,lineHeight:1.4}}>{open?"Wazi / Open":"Imefungwa / Closed"}<br/><span style={{color:t.dim}}>Ratiba / Schedule</span></span>
    </div>
    <div role="group" aria-label="Kipindi / Reporting period" style={{display:"flex",overflowX:"auto",scrollbarWidth:"thin",gap:5,background:t.bg3,border:"1px solid "+t.border,borderRadius:12,padding:4}}>
      {periods.map(([key,sw,en])=><button key={key} type="button" aria-pressed={period===key} onClick={()=>onPeriod(key)} style={{background:period===key?t.gold:t.bg2,color:period===key?t.onGold:t.text,border:"1px solid "+(period===key?t.gold:t.border),borderRadius:8,fontWeight:750,lineHeight:1.15,padding:6,minWidth:92,flex:"1 0 92px"}}><span style={{display:"block",fontSize:13}}>{sw}</span><span style={{display:"block",fontSize:10}}>{en}</span></button>)}
    </div>
    <div style={{...flex,fontSize:11,color:t.dim,flexWrap:"wrap"}}><span>{range.start===range.end?range.start:range.start+" — "+range.end}{period==="week"?" · "+WEEK_LABEL:""}{["last7","last30"].includes(period)?" · Pamoja na leo / Includes today":""}</span><span role="status" style={{color:ready?t.gr:t.gold,fontWeight:700}}>{ready?"✓ Imethibitishwa / Loaded":error?"Haijathibitishwa / Unavailable":"Inapakia / Loading"}</span></div>
    {error&&<button type="button" onClick={onRetry} style={{background:t.bg3,color:t.text,border:"1px solid "+t.border,borderRadius:9}}>Jaribu tena / Retry report</button>}
    <div className="sig150-columns">
      <div className="sig150-column">
        <section aria-label="Mauzo na fedha / Sales and finances" style={{background:"radial-gradient(ellipse at 100% 0%,#2A4365 0,transparent 68%),linear-gradient(145deg,#183452,#0B1B2F)",border:"1px solid #AE9051",borderRadius:19,padding:13,color:"#F4F7FC",minWidth:0,boxShadow:"0 12px 26px #0003"}}>
          <div style={flex}><span style={{color:gold,fontWeight:800,fontSize:11,letterSpacing:".6px"}}>MAUZO / TOTAL SALES</span>{icon("ti-chart-bar",gold)}</div>
          <strong style={{display:"block",fontFamily:"Georgia,serif",fontSize:"clamp(28px,7.5vw,45px)",lineHeight:1.2,color:gold,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere",margin:"4px 0"}}>{format(summary.gross)}</strong>
          <div style={heroNote}>{ready?summary.count+" rekodi / sales records":"Inasubiri takwimu / Waiting for data"}</div>
          {goalApplicable&&<><div style={{...flex,...heroNote,marginTop:10}}><span>Lengo / Target: {goal>0&&ready?format(goal):"—"}</span><b style={{color:gold}}>{achieved===null?"—":achieved+"%"}</b></div>
          {ready&&goal>0?progress(achieved,"Lengo / Sales target"):ready?<button onClick={()=>onNavigate("malengo",2)} type="button" style={{marginTop:5,border:"1px solid #556780",borderRadius:8,color:gold,background:"#10243A",padding:"5px 10px",fontSize:11}}>Weka lengo / Set target ›</button>:null}</>}
          <div style={{...grid,marginTop:12}}>
            <div style={tile}><span style={heroNote}>Matumizi / Recorded spending</span>{amount(summary.cashSpending,amber)}</div>
            <div style={tile}><span style={heroNote}>Salio la rekodi / Recorded cash surplus</span>{amount(summary.cashSurplus,summary.cashSurplus<0?"#FDA4AF":green)}</div>
          </div>
          <div style={{...tile,marginTop:8}}>
            <div style={flex}><span style={heroNote}>Faida ya makadirio / Est. profit</span>{amount(summary.profit,summary.profit<0?"#FDA4AF":green)}</div>
            {ready&&summary.missing>0&&<p style={{...heroNote,color:amber,margin:"4px 0"}}>{summary.missing} rekodi bila gharama / sales records missing cost</p>}
            <div style={{...flex,...heroNote,marginTop:8}}><span>Ukamilifu wa gharama / Cost coverage</span><b style={{color:gold}}>{coverage===null?"—":coverage+"%"}</b></div>
            {coverage!==null&&progress(coverage,"Cost record coverage")}
            <div style={{...heroNote,marginTop:4}}>{ready?summary.count?(`${summary.count-summary.missing}/${summary.count} rekodi / records`):"Hakuna mauzo / No sales":"—"}</div>
          </div>
          <details style={{marginTop:9,...heroNote}}>
            <summary style={{cursor:"pointer",color:gold,padding:"8px 0",fontWeight:700}}>Maelezo ya fedha / Financial breakdown</summary>
            {[["Ununuzi / Goods purchased",summary.purchases],["Uendeshaji / Operating expenses",summary.operations],["Wafanyakazi / Staff paid",summary.staffPaid],["Gharama za bidhaa zilizouzwa / Estimated COGS",summary.missing?null:summary.item],["Jumla ya gharama / Estimated total cost",summary.missing?null:summary.totalCost]].map(([label,value])=><div key={label} style={{...flex,borderTop:"1px solid #FFFFFF22",padding:"6px 0"}}><span>{label}</span><b style={{textAlign:"right",overflowWrap:"anywhere"}}>{format(value)}</b></div>)}
            <p>{FINANCE_FORMULA}</p>{ready&&summary.legacy>0&&<p>{summary.legacy} rekodi za zamani hutumia gharama za sasa / legacy sales use current configured costs.</p>}
          </details>
          <p style={{...heroNote,margin:"7px 0 0"}}>{staffIncluded?"Faida inajumuisha malipo ya wafanyakazi / Profit includes staff pay.":"Faida haijumuishi malipo ya wafanyakazi / Profit excludes staff pay."} Salio si faida wala salio la benki / Cash surplus is not profit or bank balance.</p>
        </section>
        <section style={surface}>
          <div style={{...flex,justifyContent:"flex-start"}}>{icon("ti-sparkles",t.gold)}<h3 style={{fontSize:16,margin:0}}>Mshauri / Business intelligence</h3></div>
          <p style={{...note,margin:"8px 0"}}>{advice}</p>
          <button type="button" onClick={()=>onNavigate(...adviceTarget)} style={{background:t.bg3,color:t.gold,border:"1px solid "+t.border,borderRadius:9,padding:"8px 10px",fontSize:12,fontWeight:700,width:"100%"}}>Chukua hatua / Review ›</button>
          <button type="button" onClick={()=>onNavigate("akili",5)} style={{width:"100%",marginTop:7,background:t.gold,color:t.onGold,border:0,borderRadius:9,padding:8,fontSize:12,fontWeight:750}}>Maamuzi / Decision brief ›</button>
          <div style={{...flex,marginTop:5,flexWrap:"wrap"}}><p style={note}>Ushauri wa kanuni / Rule-based guidance</p><button type="button" onClick={()=>onNavigate("mshauri")} style={{background:"transparent",color:t.gold,border:0,padding:"5px 0",fontSize:11,fontWeight:700}}>Fungua Mshauri / Open advisor ›</button></div>
        </section>
      </div>
      <div className="sig150-column">
        <section style={surface} aria-label="Inahitaji wewe / Needs you">
          <div style={{...flex,marginBottom:3}}><h3 style={{fontSize:16,margin:0}}>Inahitaji wewe / Needs you</h3><span style={{background:t.bg3,color:t.gold,borderRadius:8,padding:"3px 8px",fontSize:11,fontWeight:700}}>{prioritiesReady?Object.values(counts).filter(n=>n>0).length:"—"}</span></div>
          {priorities.map(([key,sw,en,target,sub,ic])=><button key={key} type="button" onClick={()=>onNavigate(target,sub)} style={{...flex,justifyContent:"flex-start",width:"100%",textAlign:"left",padding:"9px 0",border:0,borderBottom:"1px solid "+t.border,background:"transparent",color:t.text}}>
            <span style={{display:"grid",placeItems:"center",width:42,height:42,flexShrink:0,background:t.bg3,borderRadius:11,color:prioritiesReady&&counts[key]>0?t.gold:t.dim,fontWeight:850,fontSize:17}}>{countString(counts[key])}</span>
            <span style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><strong style={{display:"block",fontSize:12.5}}>{sw}</strong><span style={{display:"block",...note}}>{en}</span></span>{icon(ic,t.gold)}<span aria-hidden="true" style={{color:t.gold}}>›</span>
          </button>)}
          {onMgahawa&&<button type="button" onClick={onMgahawa} style={{width:"100%",marginTop:8,background:t.gold,color:t.onGold,border:0,borderRadius:9,padding:8,fontSize:12,fontWeight:750}}>Usimamizi wa Mgahawa / Operations ›</button>}
          {onAccountability&&<button type="button" onClick={onAccountability} style={{width:"100%",marginTop:8,background:t.gold,color:t.onGold,border:0,borderRadius:9,padding:8,fontSize:12,fontWeight:750}}>Uwajibikaji / Accountability ›</button>}
          {onGrowth&&<button type="button" onClick={onGrowth} style={{width:"100%",marginTop:8,background:t.bg3,color:t.gold,border:"1px solid "+t.border,borderRadius:9,minHeight:44,padding:8,fontSize:12,fontWeight:750}}>Ukuaji wa Mgahawa / Growth ›</button>}
          {onActions&&<button type="button" onClick={onActions} style={{width:"100%",marginTop:8,background:t.bg3,color:t.gold,border:"1px solid "+t.border,borderRadius:9,padding:7,fontSize:12,fontWeight:700}}>Tahadhari zaidi / More alerts ›</button>}
          <p style={{...note,marginTop:7}}>Hali ya sasa, si kipindi kilichochaguliwa. / Current operational checks, not the selected period.</p>
        </section>
        <section aria-label="Njia za haraka / Quick access" style={grid}>
          {shortcuts.map(([ic,sw,en,target,mode],i)=><button key={en} type="button" onClick={()=>onNavigate(target,mode)} style={{display:"flex",alignItems:"center",gap:7,minWidth:0,padding:10,textAlign:"left",background:i===0?t.gold:t.cardBg,color:i===0?t.onGold:t.text,border:"1px solid "+(i===0?t.gold:t.border),borderRadius:12,minHeight:63}}>
            {icon(ic,i===0?t.onGold:t.gold)}<span style={{minWidth:0}}><strong style={{display:"block",fontSize:12,lineHeight:1.2,overflowWrap:"anywhere"}}>{sw}</strong><span style={{display:"block",fontSize:10,opacity:.85}}>{en}</span></span>
          </button>)}
        </section>
      </div>
    </div>
  </div>;
}
