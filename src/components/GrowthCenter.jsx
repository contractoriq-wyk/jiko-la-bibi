import {useEffect,useState} from "react";
import {loadGrowth} from "../lib/customerGrowth";
import {reviewPeriod} from "../lib/reportingCalendar";

export default function GrowthCenter({t,client,day,catalog,ledgerRevision,orders,presenterMode,onOrders,onRewards,onOffers,onProducts}){
  const [mode,setMode]=useState("last30"),[revision,setRevision]=useState(0),[state,setState]=useState(null);
  const range=reviewPeriod(day,mode);
  const key=[range.start,range.end,revision,ledgerRevision].join("|");
  useEffect(()=>{
    if(presenterMode)return;
    let alive=true;
    loadGrowth(client,{start:range.start,end:range.end},catalog).then(data=>{if(alive)setState({key,data,catalog,orders});}).catch(()=>{if(alive)setState({key,data:null,catalog,orders});});
    return()=>{alive=false;};
  },[client,key,range.start,range.end,catalog,orders,presenterMode]);
  const current=state?.key===key&&state.catalog===catalog&&state.orders===orders;
  const data=current?state.data:null;
  const card={background:t.cardBg,border:"1px solid "+t.border,borderRadius:14,padding:14,minWidth:0,boxSizing:"border-box"};
  const note={fontSize:11,color:t.dim,lineHeight:1.5,margin:"7px 0 0",overflowWrap:"anywhere"};
  const grid={display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7};
  const btn={color:t.gold,background:t.bg3,border:"1px solid "+t.border,borderRadius:9,minHeight:44,padding:"8px 10px",fontSize:12,fontWeight:750,cursor:"pointer",whiteSpace:"normal",width:"100%"};
  const headline={margin:"0 0 9px",fontSize:15,color:t.text};
  const metric=(label,value)=><div style={{background:t.bg3,borderRadius:9,padding:10,minWidth:0}}><div style={{fontSize:11,color:t.dim,lineHeight:1.3}}>{label}</div><strong style={{display:"block",color:t.text,fontSize:22,marginTop:4,overflowWrap:"anywhere"}}>{value??"—"}</strong></div>;
  const unavailable=<p style={note}>Rekodi hazijathibitishwa; jaribu kusasisha. / Records unavailable; refresh to retry.</p>;
  const money=n=>"TZS "+n.toLocaleString("en-US");
  if(presenterMode)return <div style={card}>Taarifa za wateja zimefichwa / Growth data hidden in Presenter Mode.</div>;
  const o=data?.orders,p=data?.products,r=data?.rewards;
  const productList=rows=>rows.length?<div>{rows.map(x=><div key={x.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,padding:"9px 0",borderBottom:"1px solid "+t.border}}><span style={{minWidth:0,overflowWrap:"anywhere",fontSize:12}}>{x.name}<small style={{display:"block",color:t.dim}}>{money(x.revenue)}</small></span><b style={{whiteSpace:"nowrap",fontSize:13}}>{x.units.toLocaleString("en-US")} <small>units</small></b></div>)}</div>:<p style={note}>Hakuna rekodi zinazofaa / No eligible recorded products.</p>;
  return <div style={{display:"grid",gap:9,fontFamily:"sans-serif",color:t.text,minWidth:0}}>
    <div style={{...card,background:t.heroBg,color:"#fff"}}>
      <h2 style={{margin:"0 0 4px",fontSize:21}}>Ukuaji wa Mgahawa / Restaurant growth</h2>
      <p style={{margin:0,color:"#d0def1",fontSize:12}}>Oda, wateja wanaorudi, zawadi na bidhaa / Orders, returning customers, loyalty and products</p>
    </div>
    <div style={card}>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        {[["last7","Siku 7 / Last 7"],["last30","Siku 30 / Last 30"],["previousMonth","Mwezi uliopita / Last month"]].map(([k,label])=><button key={k} aria-pressed={mode===k} onClick={()=>setMode(k)} style={{...btn,width:"auto",flex:"1 1 90px",background:mode===k?t.gold:t.bg3,color:mode===k?t.onGold:t.text}}>{label}</button>)}
      </div>
      <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:6,marginTop:8}}><b style={{fontSize:12}}>{range.start} — {range.end} · Dar es Salaam</b><button style={{...btn,width:"auto"}} onClick={()=>setRevision(v=>v+1)}>Sasisha / Refresh</button></div>
      <p style={note}>Vipindi vya siku 7/30 vinajumuisha leo. / Rolling periods include today.</p>
    </div>
    {!current?<div role="status" style={card}>Inapakia / Loading records…</div>:!data?<div role="alert" style={card}>{unavailable}</div>:<>
      <section style={card}><h3 style={headline}>Oda na wateja / Orders & customers</h3>{o?<><div style={grid}>{metric("Oda zote / Orders",o.total)}{metric("Zilizokamilika / Marked done",o.done)}{metric("Zinasubiri / Pending",o.pending)}{metric("Hali nyingine / Other status",o.other)}{metric("Asilimia iliyokamilika / Marked done share",o.completion===null?"—":o.completion+"%")}{metric("Wateja wenye namba / Matched phones",o.identified)}{metric("Wamerudia / Repeat order customers",o.repeats)}{metric("Oda bila namba sahihi / Done without valid TZ mobile",o.missingPhone)}{metric("Asilimia ya kurudia / Repeat share",o.repeatRate===null?"—":o.repeatRate+"%")}</div><p style={note}>Zilizokamilika / Done by service: {o.services.pickup||0} kuchukua/pickup · {o.services.delivery||0} kuletewa/delivery · {o.services.dinein||0} kula hapa/dine-in · {o.services.events||0} sherehe/events · {o.services.other||0} nyingine/other.</p><p style={note}>Wateja = namba tofauti za simu za Tanzania kwenye oda zilizokamilika katika kipindi hiki. Oda mbili au zaidi kwa namba moja = mteja anayerudia. Hii si idadi ya wageni wote, wala uthibitisho wa malipo. / Distinct valid Tanzanian mobile numbers on orders created in this period and now marked done. Two or more = repeat. Not foot traffic or payment verification.</p></>:unavailable}<button style={{...btn,marginTop:9}} onClick={onOrders}>Maagizo / Review orders ›</button></section>
      <section style={card}><h3 style={headline}>Zawadi / Loyalty · Sasa / Current</h3>{r?<><div style={grid}>{metric("Kadi / Cards",r.cards)}{metric("Zawadi tayari / Reward ready",r.ready)}{metric("Muhuri mmoja umebaki / One stamp left",r.near)}{metric("Zawadi zote zilizotolewa / Lifetime redeemed",r.invalid?"—":r.redeemed)}</div><p style={note}>Hali ya sasa, si kipindi cha ripoti. / Current snapshot, not period activity. {r.goal===null?"Lengo halijathibitishwa / Goal not verified.":"Lengo / Goal: "+r.goal+". "}{r.invalid?"Rekodi batili / Invalid cards: "+r.invalid+". Counts may be incomplete.":""}</p></>:unavailable}<button style={{...btn,marginTop:9}} onClick={onRewards}>Mihuri / Review loyalty ›</button></section>
      <section style={card}><h3 style={headline}>Bidhaa zinazouzwa zaidi / Top recorded products</h3>{p?<>{productList(p.top)}<h3 style={{...headline,marginTop:14}}>Bidhaa zenye mauzo machache / Lowest recorded units</h3>{productList(p.low)}<p style={note}>Bidhaa zinazoonekana sasa kwenye menyu; idadi halisi iliyorekodiwa baada ya marekebisho. Mchanganyiko wa vipimo unaweza kuathiri mpangilio. / Currently visible menu items, ranked by net recorded units; mixed portions can affect ranks. Not profit or demand prediction. Only positive net unit products with valid rows ranked.</p><p style={note}>{p.unrecorded} bidhaa hazina rekodi / visible products without records; {p.unmatched} rekodi nje ya menyu au hazijatambuliwa / unmatched or non-visible sale rows; {p.invalid} rekodi batili / invalid sale rows. Low recorded sales do not prove low demand or availability.</p></>:unavailable}<button style={{...btn,marginTop:9}} onClick={onProducts}>Menyu / Review products ›</button></section>
      <section style={card}><h3 style={headline}>Hatua inayofuata / Growth actions</h3><p style={note}>{o?.pending>0?"Kagua oda zinazosubiri kabla ya kuongeza ofa. / Review pending orders before promoting more.":"Kagua hali ya oda kabla ya ofa. / Check order readiness before promoting."}</p><p style={note}>Pima gharama na faida kabla ya punguzo; tumia bidhaa zinazopatikana. / Check costs and margins before discounting; use available products.</p><button style={{...btn,marginTop:9}} onClick={onOffers}>Tovuti · Ofa / Review offers ›</button><p style={note}>Hakuna ujumbe, punguzo au ofa inayotumwa kiotomatiki. / No automatic messages, discounts or offers.</p></section>
    </>}
  </div>;
}
