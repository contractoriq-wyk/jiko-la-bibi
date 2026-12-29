// Live open/closed countdown card (Dar es Salaam hours 12:00–23:00).
// lang: "both" (Msimamizi), "sw" or "en" (customer site).
import { useState, useEffect, useRef } from "react";
import { bizStatus, OPEN_H, CLOSE_H } from "../lib/bizHours";

export const OC_CSS=`
@keyframes ocTick{0%{transform:translateY(-35%) scale(.92);opacity:.2}100%{transform:none;opacity:1}}
@keyframes ocTwinkle{0%,100%{opacity:.15;transform:scale(.7)}50%{opacity:1;transform:scale(1.15)}}
@keyframes ocRise{0%{transform:translateY(0) scale(1);opacity:0}15%{opacity:.9}100%{transform:translateY(-120px) scale(.3);opacity:0}}
@keyframes ocFloat{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-5px) rotate(4deg)}}
@keyframes ocFlame{0%,100%{transform:scale(1) rotate(-3deg);filter:drop-shadow(0 0 6px #ff9a00)}50%{transform:scale(1.18) rotate(4deg);filter:drop-shadow(0 0 14px #ffd000)}}
@keyframes ocBlink{0%,49%{opacity:1}50%,100%{opacity:.25}}
@keyframes ocPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,255,255,.0),0 8px 28px rgba(0,0,0,.25)}50%{box-shadow:0 0 0 6px rgba(255,80,60,.35),0 8px 28px rgba(0,0,0,.25)}}
@keyframes ocFall{0%{transform:translateY(-20px) rotate(0);opacity:0}10%{opacity:1}100%{transform:translateY(260px) rotate(540deg);opacity:0}}
@keyframes ocPop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}
@keyframes ocSlide{from{transform:translateY(-120%)}to{transform:none}}
@keyframes ocRing{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}
@media (prefers-reduced-motion: reduce){.oc-a,.oc-a *{animation:none!important}}
`;

const AV=n=>"/avatars/"+n+".webp";
function OcImg({n,size,style}){ return <img src={AV(n)} alt="" aria-hidden="true" width={size} height={size} draggable={false} style={{width:size,height:size,objectFit:"contain",display:"block",filter:"drop-shadow(0 4px 6px rgba(0,0,0,.4))",...style}}/>; }
function OcDigit({v}){ return <span key={v} className="oc-a" style={{display:"inline-block",animation:"ocTick .35s ease-out"}}>{v}</span>; }
export default function OpenClockCard({lang="both",style,compact=false}){
  const both=lang==="both", isEn=lang==="en";
  const L=(a,b)=>both?a+" / "+b:(isEn?b:a);
  const [st,setSt]=useState(()=>bizStatus());
  const [burst,setBurst]=useState(null);
  const prev=useRef(st.open);
  useEffect(()=>{ const id=setInterval(()=>setSt(bizStatus()),1000); return ()=>clearInterval(id); },[]);
  useEffect(()=>{ if(prev.current!==st.open){ prev.current=st.open; setBurst(st.open?"open":"close"); const id=setTimeout(()=>setBurst(null),7000); return ()=>clearTimeout(id); } },[st.open]);
  const sec=st.secsLeft, soon=st.open&&sec<=3600, last=st.open&&sec<=600, near=!st.open&&sec<=3600, almost=!st.open&&sec<=600;
  let emoji,sw,en,bg,anim="none";
  if(!st.open){
    if(almost){emoji="rocket";sw="Dakika chache tu!";en="Almost showtime!";bg="linear-gradient(135deg,#1b1450,#6d28d9 55%,#f59e0b)";}
    else if(near){emoji="fire";sw="Jiko linaanza kuwaka!";en="The grill is firing up!";bg="linear-gradient(135deg,#1b1450,#7c2d12 70%,#ea580c)";}
    else if(sec<=10800){emoji="coffee";sw="Jiko linaamka…";en="The grill is waking up…";bg="linear-gradient(135deg,#0B1F45,#1e1b4b 60%,#4c1d95)";}
    else {emoji="sleepy";sw="Jiko linapumzika";en="The grill is resting";bg="linear-gradient(135deg,#050d24,#0B1F45 55%,#1e1b4b)";}
  } else {
    if(last){emoji="runner";sw="Dakika za mwisho!";en="Final minutes — last orders!";bg="linear-gradient(135deg,#7f1d1d,#dc2626 60%,#f97316)";anim="ocPulse 1s ease-in-out infinite";}
    else if(soon){emoji="hourglass";sw="Saa ya mwisho!";en="Last hour — the kitchen closes soon";bg="linear-gradient(135deg,#9a3412,#ea580c 55%,#fbbf24)";}
    else {emoji="grill";sw="Jiko linawaka!";en="The grill is on fire!";bg="linear-gradient(135deg,#7c2d12,#c2410c 50%,#f59e0b)";}
  }
  const hh=String(Math.floor(sec/3600)).padStart(2,"0"), mm=String(Math.floor(sec%3600/60)).padStart(2,"0"), ss=String(sec%60).padStart(2,"0");
  const total=st.open?(CLOSE_H-OPEN_H)*3600:(24-CLOSE_H+OPEN_H)*3600;
  const pct=Math.max(0,Math.min(100,Math.round((1-sec/total)*100)));
  const tm=z=>st.target.toLocaleTimeString("en-US",{timeZone:z,hour:"numeric",minute:"2-digit"});
  const stars=[[8,14],[22,60],[35,24],[48,70],[60,18],[72,52],[84,28],[92,66],[14,80],[66,84]];
  const embers=[[10,0],[24,.7],[38,1.4],[52,.3],[66,1.1],[80,.5],[90,1.7],[45,2.0]];
  const conf=["popper","sparkles","fire","bowl","ribbon","star","chicken","sparkles","popper","fire","bowl","star"];
  const box={background:"rgba(255,255,255,.14)",border:"1px solid rgba(255,255,255,.28)",borderRadius:12,padding:"8px 0",flex:1,textAlign:"center",backdropFilter:"blur(2px)"};
  const num={fontFamily:"Georgia,serif",fontSize:34,fontWeight:900,lineHeight:1.1,fontVariantNumeric:"tabular-nums",color:"#fff",textShadow:"0 2px 12px rgba(0,0,0,.35)"};
  const lab={fontSize:9,fontWeight:800,letterSpacing:"1px",color:"rgba(255,255,255,.75)",marginTop:1};
  // Public storefront compact variant. The original Msimamizi clock retains its
  // full layout, animation and bilingual timing, using the very same Dar business clock.
  if (compact) {
    const parts = [
      [hh,L("SAA","HRS"),L("SAA","HRS")],
      [mm,L("DAKIKA","MIN"),L("DAK","MIN")],
      [ss,L("SEKUNDE","SEC"),L("SEK","SEC")],
    ];
    return (
      <div className="sig-clock oc-a" role="timer" aria-label={L(st.open?"Inafunga baada ya":"Inafunguliwa baada ya",st.open?"Closes in":"Opens in")+" "+hh+":"+mm+":"+ss} aria-live="off" style={{background:bg,...style}}>
        <style>{OC_CSS}</style>
        <div className="sig-clock-heading"><span className="sig-clock-avatar oc-a" style={{animation:st.open&&!last?"ocFlame 1.2s ease-in-out infinite":"ocFloat 3s ease-in-out infinite"}}><OcImg n={emoji} size={36}/></span><strong>{isEn?en:sw}</strong></div>
        <div className="sig-clock-label">{st.open?L("INAFUNGA BAADA YA","CLOSES IN"):L("INAFUNGUA BAADA YA","OPENS IN")}</div>
        <div className="sig-clock-digits">
          {parts.map(([v,full,short],i)=><div key={i}><strong><OcDigit v={v}/></strong><span className="sig-clock-full-label">{full}</span><span className="sig-clock-short-label" aria-hidden="true">{short}</span></div>)}
        </div>
        <div className="sig-clock-track" role="progressbar" aria-label={st.open?L("Muda wa biashara","Business hours elapsed"):L("Muda wa mapumziko","Closed hours elapsed")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><div style={{width:pct+"%"}}/></div>
        <div className="sig-clock-footer"><span>{st.open?L("Inafunga","Closes"):L("Inafunguliwa","Opens")} <b>{tm("Africa/Dar_es_Salaam")}</b></span><span>{pct}%</span></div>
        <div className="sig-clock-tz">Dar es Salaam</div>
      </div>
    );
  }
  return (
    <div className="oc-a" role="timer" aria-label={sw+" "+hh+":"+mm+":"+ss} style={{position:"relative",overflow:"hidden",marginBottom:10,...style,background:bg,borderRadius:18,padding:"14px 14px 12px",fontFamily:"sans-serif",color:"#fff",animation:anim,boxShadow:"0 8px 28px rgba(0,0,0,.25)"}}>
      <style>{OC_CSS}</style>
      {!st.open&&stars.map(([x,y],i)=><span key={i} className="oc-a" style={{position:"absolute",left:x+"%",top:y+"%",width:i%3?2:3,height:i%3?2:3,borderRadius:"50%",background:"#fff",animation:"ocTwinkle "+(1.8+i%4*.6)+"s ease-in-out "+(i*.3)+"s infinite",pointerEvents:"none"}}/>)}
      {st.open&&embers.map(([x,d],i)=><span key={i} className="oc-a" style={{position:"absolute",left:x+"%",bottom:0,width:5,height:5,borderRadius:"50%",background:i%2?"#ffd166":"#ff7b00",animation:"ocRise "+(2.6+i%3*.5)+"s ease-out "+d+"s infinite",pointerEvents:"none"}}/>)}
      {burst&&conf.map((c,i)=><span key={i} className="oc-a" style={{position:"absolute",left:(4+i*8)+"%",top:0,animation:"ocFall "+(2.2+i%4*.4)+"s ease-in "+(i%5*.15)+"s 2",pointerEvents:"none",zIndex:3}}><OcImg n={c} size={26+(i%3)*6}/></span>)}
      <div style={{position:"relative",zIndex:2}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <span className="oc-a" style={{lineHeight:0,display:"inline-block",flex:"none",animation:st.open&&!last?"ocFlame 1.2s ease-in-out infinite":"ocFloat 3s ease-in-out infinite"}}><OcImg n={emoji} size={64}/></span>
          <div style={{minWidth:0}}>
            <div style={{fontFamily:"Georgia,serif",fontSize:19,fontWeight:900,lineHeight:1.15,textShadow:"0 2px 10px rgba(0,0,0,.3)"}}>{isEn?en:sw}</div>
            {both&&<div style={{fontSize:11.5,color:"rgba(255,255,255,.82)",lineHeight:1.3}}>{en}</div>}
          </div>
        </div>
        {burst&&<div className="oc-a" style={{marginTop:8,textAlign:"center",fontFamily:"Georgia,serif",fontSize:16,lineHeight:1.25,overflowWrap:"anywhere",fontWeight:900,animation:"ocPop .5s ease-out",textShadow:"0 2px 12px rgba(0,0,0,.4)"}}>{burst==="open"?L("🎉 TUMEFUNGUA!","🎉 WE ARE OPEN!"):L("🌙 ASANTE! TUKUTANE KESHO","🌙 THANK YOU! SEE YOU TOMORROW")}</div>}
        <div style={{fontSize:10,fontWeight:800,letterSpacing:".8px",color:"rgba(255,255,255,.78)",margin:"10px 0 5px"}}>{st.open?L("INAFUNGA BAADA YA","CLOSES IN"):L("INAFUNGUA BAADA YA","OPENS IN")}</div>
        <div style={{display:"flex",alignItems:"center",gap:5}}>
          <div style={box}><div style={num}><OcDigit v={hh}/></div><div style={lab}>{L("SAA","HRS")}</div></div>
          <span className="oc-a" style={{...num,fontSize:26,animation:"ocBlink 1s steps(1) infinite"}}>:</span>
          <div style={box}><div style={num}><OcDigit v={mm}/></div><div style={lab}>{L("DAKIKA","MIN")}</div></div>
          <span className="oc-a" style={{...num,fontSize:26,animation:"ocBlink 1s steps(1) infinite"}}>:</span>
          <div style={box}><div style={num}><OcDigit v={ss}/></div><div style={lab}>{L("SEKUNDE","SEC")}</div></div>
        </div>
        <div key={st.open?"o":"c"} style={{position:"relative",height:8,borderRadius:99,background:"rgba(255,255,255,.22)",margin:"14px 2px 4px"}}>
          <div style={{width:pct+"%",height:"100%",borderRadius:99,background:"linear-gradient(90deg,rgba(255,255,255,.55),#fff)",transition:"width 1s linear"}}/>
          <span style={{position:"absolute",left:"calc("+pct+"% - 15px)",top:-14,lineHeight:0,transition:"left 1s linear"}}><OcImg n={st.open?"bowl":"moon"} size={30}/></span>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",fontSize:9.5,color:"rgba(255,255,255,.75)",marginTop:3}}><span>{st.open?"12:00":"23:00"}</span><span>{pct}% {st.open?L("ya siku","of the day"):L("ya mapumziko","of the rest")}</span><span>{st.open?"23:00":"12:00"}</span></div>
        <div style={{fontSize:11,color:"rgba(255,255,255,.85)",marginTop:6,lineHeight:1.4}}>{st.open?L("Inafunga","Closes"):L("Inafunguliwa","Opens")} <b>{tm("Africa/Dar_es_Salaam")}</b>{both?<b> TZ · {tm("America/New_York")} ET</b>:<span> ({isEn?"Dar es Salaam time":"saa za Dar es Salaam"})</span>}</div>
      </div>
    </div>
  );
}

