// V150c — explainable decision brief. Read-only, same ledger and cost snapshots as Reports.
import {useMemo} from "react";
import {financeTotals,FINANCE_FORMULA} from "../lib/financeIntegrity";

const shift=(d,n)=>{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
export function decisionRange(day,days){return {start:shift(day,-days),end:shift(day,-1),priorStart:shift(day,-days*2),priorEnd:shift(day,-days-1),days};}
const number=v=>v!==null&&v!==undefined&&String(v).trim()!==""&&Number.isFinite(Number(v));
const pct=(a,b)=>b>0?(a-b)/b*100:null;
const round=n=>Math.round(n*10)/10;
const money=n=>n===null||!Number.isFinite(n)?"—":"TZS "+Math.round(n).toLocaleString("en-US");
const change=n=>n===null||!Number.isFinite(n)?"—":(n>0?"+":"")+round(n)+"%";
function summarize(sales,costs,itemCosts,staff){
  const invalid=sales.filter(r=>!number(r.total_price)||!number(r.quantity)).length+costs.filter(r=>!number(r.amount)).length;
  const f=financeTotals(sales,costs,itemCosts,staff);
  const salesDays=new Set(sales.map(r=>r.sale_date)).size,expenseDays=new Set(costs.filter(r=>r.category!=="staff").map(r=>r.cost_date)).size;
  return {...f,invalid,salesDays,expenseDays,records:sales.length,profit:!invalid&&!f.missing&&sales.length>0&&Number.isFinite(f.net)?f.net:null};
}
export function decisionData(sales,costs,itemCosts,staff,range,businessStart="2026-05-06"){
  const inRange=(rows,k,a,b)=>rows.filter(r=>r[k]>=a&&r[k]<=b);
  const current=summarize(inRange(sales,"sale_date",range.start,range.end),inRange(costs,"cost_date",range.start,range.end),itemCosts,staff);
  const prior=summarize(inRange(sales,"sale_date",range.priorStart,range.priorEnd),inRange(costs,"cost_date",range.priorStart,range.priorEnd),itemCosts,staff);
  const minimum=Math.ceil(range.days/2),valid=!current.invalid&&!prior.invalid;
  const comparable=valid&&range.priorStart>=businessStart&&current.salesDays>=minimum&&prior.salesDays>=minimum&&prior.gross>0;
  const expenseComparable=comparable&&current.expenseDays>=minimum&&prior.expenseDays>=minimum&&current.gross>0;
  const salesChange=comparable?pct(current.gross,prior.gross):null;
  const spendChange=expenseComparable?pct(current.cashSpending,prior.cashSpending):null;
  const opsRatio=current.gross>0&&!current.invalid?100*current.operations/current.gross:null,priorRatio=prior.gross>0&&!prior.invalid?100*prior.operations/prior.gross:null;
  const ratioChange=expenseComparable&&opsRatio!==null&&priorRatio!==null?opsRatio-priorRatio:null;
  const profitChange=expenseComparable&&current.profit!==null&&prior.profit!==null?current.profit-prior.profit:null;
  const actions=[];
  const add=(type,title,detail,target,sub)=>actions.push({type,title,detail,target,sub});
  if(!valid)add("critical","Kagua rekodi batili / Review invalid records","At least one amount or quantity is not numeric; comparisons are withheld.","ripoti",0);
  if(current.missing||prior.missing)add("critical","Kamilisha gharama / Complete costs",current.missing+" current and "+prior.missing+" prior sales records lack usable cost data. Historical null snapshots are not fixed by changing current costs.","menu",3);
  if(!comparable&&valid)add("review","Historia haitoshi / Limited comparison history","At least "+minimum+" recorded sales days in each period and positive prior sales are required for a sales trend.","ripoti",0);
  if(comparable&&!expenseComparable)add("review","Kagua rekodi za matumizi / Review expense coverage","Expense comparisons require at least "+minimum+" non-staff expense days in both periods. Missing days are not proof of zero spending.","ripoti",3);
  if(salesChange!==null&&salesChange<=-10)add("critical","Mauzo yameshuka / Sales declined",change(salesChange)+" vs equal prior period. Review products and customer demand.","akili",2);
  if(ratioChange!==null&&ratioChange>=5)add("review","Uendeshaji unaongezeka / Operating cost pressure","Operating expense share rose "+round(ratioChange)+" percentage points. Review expense categories.","akili",3);
  if(expenseComparable&&current.profit!==null&&current.profit<0)add("critical","Faida ya makadirio hasi / Estimated loss","Recorded estimated profit: "+money(current.profit)+". Review cost basis and selling prices.","akili",3);
  if(expenseComparable&&current.cashSurplus<0)add("review","Matumizi yamezidi mauzo / Spending exceeds sales","Recorded cash surplus: "+money(current.cashSurplus)+". Purchases affect cash spending, not a second COGS charge.","ripoti",3);
  if(salesChange!==null&&salesChange>=10)add("positive","Mauzo yameongezeka / Sales improved",change(salesChange)+" vs equal prior period. Check which products drove the increase.","akili",2);
  return {current,prior,minimum,valid,comparable,expenseComparable,salesChange,spendChange,ratioChange,opsRatio,priorRatio,profitChange,actions};
}
const labels=[["gross","Mauzo / Recorded sales"],["cashSpending","Matumizi / Recorded spending"],["cashSurplus","Salio la rekodi / Cash surplus"],["profit","Faida ya makadirio / Est. profit"]];
export default function DecisionBrief({t,range,days,onDays,ready,error,onRetry,sales=[],costs=[],itemCosts={},staff=true,onNavigate,presenterMode=false}){
  const data=useMemo(()=>ready?decisionData(sales,costs,itemCosts,staff,range):null,[ready,sales,costs,itemCosts,staff,range]);
  const box={padding:12,borderRadius:15,border:"1px solid "+t.border,background:t.cardBg,minWidth:0};
  const btn={minHeight:44,padding:"8px 10px",borderRadius:10,border:"1px solid "+t.border,background:t.bg3,color:t.text,fontSize:12,fontWeight:750,cursor:"pointer"};
  const note={fontSize:11,lineHeight:1.45,color:t.dim,margin:"5px 0"};
  const grid={display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7};
  const flex={display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,minWidth:0};
  const link=(label,route,sub)=><button type="button" style={{...btn,width:"100%",marginTop:6}} onClick={()=>onNavigate(route,sub)}>{label} ›</button>;
  if(presenterMode)return null;
  return <section aria-label="Mwongozo wa maamuzi / Decision brief" style={{display:"grid",gap:10,minWidth:0,fontFamily:"system-ui,sans-serif",color:t.text}}>
    <header style={{...box,background:"linear-gradient(145deg,#193650,#0D1E32)",border:"1px solid #A48646",color:"#F3F6FC"}}>
      <small style={{color:"#E8C67C",fontWeight:800}}>V150c · BUSINESS INTELLIGENCE</small><h2 style={{fontFamily:"Georgia,serif",fontSize:24,margin:"4px 0"}}>Mwongozo wa maamuzi</h2><p style={{fontSize:12,color:"#CBD5E1",margin:0}}>Decision Brief · What changed, why review it, what to do next.</p>
    </header>
    <div style={box}><div style={flex}><strong>Kipindi / Period</strong><button type="button" onClick={onRetry} style={btn}>Sasisha / Refresh</button></div><div style={{...grid,marginTop:8}}>{[7,28].map(n=><button key={n} type="button" aria-pressed={n===days} onClick={()=>onDays(n)} style={{...btn,background:n===days?t.gold:t.bg3,color:n===days?t.onGold:t.text}}>Siku {n} / {n} days</button>)}</div><p style={note}>Sasa / Current: {range.start} – {range.end}<br/>Awali / Prior: {range.priorStart} – {range.priorEnd}<br/>Completed Tanzania calendar days; today excluded.</p></div>
    {!data?<div style={box} role="status">{error?"Takwimu hazijathibitishwa / Data unavailable. Refresh to retry.":"Inapakia / Loading confirmed records…"}</div>:<>
      <div style={box}><h3 style={{margin:"0 0 7px",fontSize:16}}>Mabadiliko / What changed</h3><div style={grid}>{labels.map(([key,label])=>{
        const now=data.current.invalid?null:data.current[key],was=data.prior.invalid?null:data.prior[key];
        const delta=key==="gross"?data.salesChange:key==="cashSpending"?data.spendChange:null;
        return <div key={key} style={{background:t.bg3,borderRadius:11,padding:10,minWidth:0}}><span style={note}>{label}</span><strong style={{display:"block",color:t.gold,fontSize:"clamp(15px,4.5vw,22px)",overflowWrap:"anywhere"}}>{money(now)}</strong><div style={note}>Awali / Prior: {money(was)}</div>{delta!==null&&<b style={{fontSize:12,color:key==="gross"?delta>=0?t.gr:t.rd:t.text}}>{change(delta)}</b>}{key==="profit"&&data.profitChange!==null&&<span style={note}>Difference: {money(data.profitChange)}</span>}</div>;
      })}</div><p style={note}>Faida inategemea rekodi zilizopo / Profit is an estimate using recorded costs. Cash surplus is not profit or a bank balance. {staff?"Staff included.":"Staff excluded from estimated profit."}</p></div>
      <div style={box}><h3 style={{fontSize:16,margin:"0 0 7px"}}>Ubora wa takwimu / Data coverage</h3>
        {[["Siku zenye mauzo / Sales days",data.current.salesDays,data.prior.salesDays],["Siku zenye matumizi yasiyo ya wafanyakazi / Non-staff expense days",data.current.expenseDays,data.prior.expenseDays],["Rekodi bila gharama / Sales missing costs",data.current.missing,data.prior.missing],["Rekodi za zamani / Legacy sales",data.current.legacy,data.prior.legacy]].map(([l,c,p])=><div key={l} style={{...flex,borderTop:"1px solid "+t.border,padding:"7px 0",fontSize:12}}><span style={{minWidth:0,overflowWrap:"anywhere"}}>{l}</span><b style={{flexShrink:0}}>{c} / {p}</b></div>)}
        <p style={note}>Current / Prior. Trends need at least {data.minimum} recorded sales days in both periods; expense trends also need {data.minimum} non-staff expense days in both. Coverage is not proof that every transaction was recorded.</p>
      </div>
      <div style={box}><h3 style={{fontSize:16,margin:"0 0 7px"}}>Hatua zinazopendekezwa / Recommended actions</h3>
        {data.actions.length?data.actions.map((a,i)=><article key={i} style={{padding:"10px 0",borderTop:"1px solid "+t.border}}><b style={{fontSize:13,color:a.type==="critical"?t.rd:a.type==="positive"?t.gr:t.gold}}>{a.title}</b><p style={note}>{a.detail}</p>{link("Fungua / Review",a.target,a.sub)}</article>):<p style={note}>Hakuna tahadhari kutoka kanuni hizi / No alerts from these rules. Review source records before deciding.</p>}
        <p style={note}>Rules: sales change ≥ 10% or ≤ −10%; operating cost share increase ≥ 5 percentage points; estimated loss, spending above recorded sales, or data gaps. No autonomous decisions.</p>
      </div>
      <details style={box}><summary style={{color:t.gold,fontWeight:750,cursor:"pointer"}}>Mbinu / Accounting basis</summary><p style={note}>{FINANCE_FORMULA}</p></details>
    </>}
    <div style={box}><strong>Mwelekeo na ushauri / Outlook and advice</strong><p style={note}>Use the existing monthly scenario forecast and Mshauri advisor. This brief uses explainable rules, not a new AI model.</p>{link("Mwenendo / Monthly forecast","akili",1)}{link("Mshauri / Open advisor","mshauri")}</div>
  </section>;
}
