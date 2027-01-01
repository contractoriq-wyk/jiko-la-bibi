// V151b: common disclosure control for every Msimamizi tab.
// Fold state is still owned by each card and stored under its existing localStorage key.
import {useEffect,useId,useRef,useState} from "react";
import {flushSync} from "react-dom";

const toggleSelector="button[data-ms-fold-toggle]";
export function visibleFoldButtons(root){
  if(!root)return [];
  return [...root.querySelectorAll(toggleSelector)].filter(button=>
    !button.disabled&&!button.closest('[hidden],[aria-hidden="true"],[data-modal-bd]')&&
    button.getClientRects().length>0&&window.getComputedStyle(button).visibility==="visible"
  );
}
export function visiblePanelKey(root){
  if(!root)return "";
  return [...root.querySelectorAll('[role="tabpanel"]')].filter(p=>!p.closest('[hidden],[aria-hidden="true"]')&&p.getClientRects().length>0).map(p=>p.id).join("|");
}
// Trigger the existing card controls, not a document-wide event. On expanding,
// newly mounted nested cards are included. On collapsing, deepest cards close
// first, so their own preferences are saved before an ancestor unmounts them.
export function applyVisibleFoldAction(root,open,sync=flushSync){
  if(!root)return 0;
  const panelKey=visiblePanelKey(root),seen=new Set();
  let count=0;
  for(let pass=0;pass<64;pass++){
    if(!root.isConnected||visiblePanelKey(root)!==panelKey)break;
    const wrong=visibleFoldButtons(root).filter(b=>b.getAttribute("aria-expanded")!==String(open)&&!seen.has(b));
    if(!wrong.length)break;
    const targets=open?wrong:wrong.filter(b=>{
      const container=b.closest("[data-ms-fold-card]");
      return !container||!wrong.some(other=>other!==b&&container.contains(other));
    });
    if(!targets.length)break;
    sync(()=>{for(const b of targets){seen.add(b);b.click();count++;}});
  }
  return count;
}
export function useRememberedFold(id,def){
  const key="jlb_fold_"+id;
  const [open,setOpen]=useState(()=>{try{const v=id?localStorage.getItem(key):null;return v===null?def:v==="1";}catch{return def;}});
  const flip=()=>setOpen(v=>{const n=!v;try{if(id)localStorage.setItem(key,n?"1":"0");}catch{}return n;});
  return [open,flip];
}

export default function FoldView({t,label,children}){
  const body=useRef(null),control=useRef(null),trigger=useRef(null),first=useRef(null),menuId=useId();
  const [available,setAvailable]=useState(false),[opened,setOpened]=useState(false);
  const [message,setMessage]=useState("");
  const panel=useRef("");
  useEffect(()=>{
    const root=body.current;if(!root)return;
    let frame=0,alive=true;
    const update=()=>{
      if(!alive)return;
      const visible=visibleFoldButtons(root),next=visiblePanelKey(root);
      setAvailable(visible.length>0);
      if(next!==panel.current){panel.current=next;setOpened(false);setMessage("");}
      if(!visible.length)setOpened(false);
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;update();});};
    update();
    const observer=new MutationObserver(schedule);
    observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","style","class","aria-hidden","aria-expanded","disabled"]});
    window.addEventListener("resize",schedule);
    return()=>{alive=false;observer.disconnect();if(frame)cancelAnimationFrame(frame);window.removeEventListener("resize",schedule);};
  },[]);
  useEffect(()=>{
    if(!opened)return;
    first.current?.focus();
    const outside=e=>{if(!control.current?.contains(e.target))setOpened(false);};
    document.addEventListener("pointerdown",outside);
    return()=>document.removeEventListener("pointerdown",outside);
  },[opened]);
  const close=()=>{setOpened(false);trigger.current?.focus();};
  function action(open){
    const n=applyVisibleFoldAction(body.current,open);
    close();
    setMessage(n?open?"Kadi zimefunguliwa / Cards expanded":"Kadi zimefungwa / Cards collapsed":"Hakuna mabadiliko / No changes needed");
  }
  const icon=(name)=> <i aria-hidden="true" className={"ti "+name} style={{fontSize:18,flexShrink:0}}/>;
  const option={width:"100%",minHeight:46,display:"flex",alignItems:"center",gap:10,textAlign:"left",border:0,background:"transparent",color:t.text,padding:"9px 12px",cursor:"pointer",fontFamily:"inherit",fontSize:12,fontWeight:750};
  return <div data-ms-fold-scope style={{minWidth:0}}>
    {available&&<div style={{maxWidth:1000,margin:"0 auto",padding:"4px clamp(10px,3vw,22px) 0",boxSizing:"border-box",fontFamily:"system-ui,sans-serif"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,minWidth:0}}>
        <div style={{minWidth:0,color:t.text,fontSize:14,fontWeight:800,overflowWrap:"anywhere"}}>{label}</div>
        <div ref={control} style={{position:"relative",flexShrink:0}} onKeyDown={e=>{if(e.key==="Escape"&&opened){e.preventDefault();e.stopPropagation();close();}}} onBlur={e=>{if(opened&&e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setOpened(false);}}>
          <button ref={trigger} type="button" aria-expanded={opened} aria-controls={menuId} aria-label="Mwonekano / View cards" onClick={()=>setOpened(v=>!v)} style={{minHeight:44,display:"flex",alignItems:"center",gap:7,padding:"7px 11px",border:"1px solid "+(opened?t.gold:t.border),background:opened?t.bg3:t.cardBg,color:t.text,borderRadius:11,fontSize:12,fontWeight:800,fontFamily:"inherit",cursor:"pointer",whiteSpace:"nowrap",boxShadow:t.cardShadow}}>
            <span style={{color:t.gold,display:"flex"}}>{icon("ti-adjustments-horizontal")}</span><span style={{display:"grid",lineHeight:1.15,textAlign:"left"}}>Mwonekano<small style={{fontWeight:600,color:t.dim,fontSize:10}}>View</small></span>{icon(opened?"ti-chevron-up":"ti-chevron-down")}
          </button>
          {opened&&<div id={menuId} role="group" aria-label="Mwonekano / Card view actions" style={{position:"absolute",right:0,top:"calc(100% + 6px)",zIndex:45,width:"min(244px, calc(100vw - 24px))",border:"1px solid "+t.border,background:t.cardBg,borderRadius:13,boxShadow:"0 10px 30px #0003",padding:4,boxSizing:"border-box"}}>
            <button ref={first} type="button" onClick={()=>action(true)} style={option}><span style={{color:t.gold}}>{icon("ti-chevrons-down")}</span><span>Fungua zote<small style={{display:"block",fontSize:10,fontWeight:600,color:t.dim}}>Expand all</small></span></button>
            <div style={{borderTop:"1px solid "+t.border,margin:"0 8px"}}/>
            <button type="button" onClick={()=>action(false)} style={option}><span style={{color:t.gold}}>{icon("ti-chevrons-up")}</span><span>Funga zote<small style={{display:"block",fontSize:10,fontWeight:600,color:t.dim}}>Collapse all</small></span></button>
          </div>}
        </div>
      </div>
      <span role="status" aria-live="polite" style={{position:"absolute",width:1,height:1,padding:0,margin:-1,overflow:"hidden",clip:"rect(0,0,0,0)",whiteSpace:"nowrap",border:0}}>{message}</span>
    </div>}
    <div ref={body} data-ms-fold-content style={{minWidth:0}}>{children}</div>
  </div>;
}
