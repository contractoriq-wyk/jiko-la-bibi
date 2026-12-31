import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import {financeTotals,pageRows,attachSaleCosts,mergeRows,replaceRange} from "../lib/financeIntegrity";
import {verifyAdminRole,verifyAdminRoleWhy,confirmedRow,validPositive,validBusinessDate,insertLedgerRow,retryKey} from "../lib/adminIntegrity";

const Ctx = createContext(null);
function load(key, def) { try { return JSON.parse(localStorage.getItem(key)||"null")??def; } catch { return def; } }
function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }
// Returns YYYY-MM-DD for the given date (default: now) in Tanzania time (Africa/Dar_es_Salaam) — the restaurant's business day.
// IMPORTANT: do not swap this back to `.toISOString()` — that returns the UTC calendar
// date, which flips to the next day at 8pm ET (since ET is UTC-4/5). That mismatch was
// silently resetting the Leo/Today tab hours before actual midnight in Baltimore.
function dateStrET(d = new Date()) { return d.toLocaleDateString("en-CA", { timeZone: "Africa/Dar_es_Salaam" }); }
const todayStr = () => dateStrET();

export function AdminProvider({ children }) {
  /* ─── Clean stray test values on init ─── */
  useEffect(() => {
    const p = load("jiko-prices", {});
    if (p.SECURITY_PROBE_TEST !== undefined) {
      delete p.SECURITY_PROBE_TEST;
      save("jiko-prices", p);
    }
  }, []);

  const [prices,setPrices]=useState(()=>{
    const p=load("jiko-prices",{}); delete p.SECURITY_PROBE_TEST; return p;
  });
  const [stock,setStock]=useState(()=>load("jiko-stock",{}));
  const [customItems,setCustomItems]=useState(()=>load("jiko-custom-items",[]));
  // Edits to the built-in menu (rename / remove / restore). Supabase-backed only — no localStorage.
  const [menuEdits,setMenuEdits]=useState({});
  const [saveNote,setSaveNote]=useState(null);   // {ok:bool,msg} — shown as a banner so a failed menu save is never silent
  const noteTimer=useRef(null);
  function note(ok,msg){ setSaveNote({ok,msg,id:Date.now()}); clearTimeout(noteTimer.current); noteTimer.current=setTimeout(()=>setSaveNote(null),ok?3000:12000); }
  // Menu layout (section order + section photos, item order). Supabase-backed only.
  const [menuSections,setMenuSections]=useState({});
  const [menuOrder,setMenuOrder]=useState({});
  const [staff,setStaff]=useState([]);
  const [warnings,setWarnings]=useState([]);
  // stockQty, goals, and includeStaffCosts are Supabase-backed only — no localStorage.
  // Multiple people monitor/input from different devices, so these must never silently
  // diverge per device. Values arrive via the init() fetch and the settings_rt/stockqty_rt
  // realtime subscriptions below. Until that first fetch resolves, these show 0/defaults —
  // `synced` tells the UI whether the real values have loaded yet.
  // ─── Staff sign-in (Supabase Auth). Private data is only fetched once a signed-in session exists. ───
  const [session,setSession]=useState(null);
  const [authReady,setAuthReady]=useState(!supabase);
  useEffect(()=>{
    if(!supabase) return;
    let alive=true;
    supabase.auth.getSession().then(({data})=>{ if(!alive)return; setSession(data?.session||null); setAuthReady(true); }).catch(()=>{ if(alive) setAuthReady(true); });
    const {data:sub}=supabase.auth.onAuthStateChange((_evt,sess)=>{ setSession(sess||null); setAuthReady(true); });
    return ()=>{ alive=false; sub?.subscription?.unsubscribe(); };
  },[]);
  const uid=session?.user?.id||"";
  const [roleCheck,setRoleCheck]=useState(null),[roleRetry,setRoleRetry]=useState(0);
  const role=uid&&roleCheck?.uid===uid?roleCheck.role:null;
  const roleWhy=uid&&roleCheck?.uid===uid?(roleCheck.why||""):"";
  const activeIdentity=useRef("");activeIdentity.current=uid+":"+(role||"");
  const retryRole=()=>{setRoleCheck(null);setRoleRetry(x=>x+1);};
  useEffect(()=>{
    if(!uid||!supabase)return;
    let alive=true,done=false;const finish=(r,why="")=>{if(alive&&!done){done=true;setRoleCheck({uid,role:r,why});}};
    const timer=setTimeout(()=>finish("blocked","error: timeout"),10000);verifyAdminRoleWhy(supabase).then(x=>finish(x.role,x.why));
    return()=>{alive=false;clearTimeout(timer);};
  },[uid,roleRetry]);
  async function signIn(email,password){
    if(!supabase) return {error:{message:"no-supabase"}};
    const {error}=await supabase.auth.signInWithPassword({email:String(email||"").trim(),password});
    return {error};
  }
  async function signOut(){
    try{ if(supabase) await supabase.auth.signOut(); }catch(e){ console.warn("Sign-out failed:", e); }
    // wipe private data this device had cached
    ["jiko-staff","jiko-warnings"].forEach(k=>{ try{localStorage.removeItem(k);}catch{} });
    setStaff([]);setWarnings([]);setTodaySales([]);setAllSales([]);setAllCosts([]);setOrders([]);setItemCosts({});setStockQtyState({});setSynced(false);
  }
  const [stockQty,setStockQtyState]=useState({});
  const [orders,setOrders]=useState([]);
  const [todaySales,setTodaySales]=useState([]);
  const [itemCosts,setItemCosts]=useState({});
  const [synced,setSynced]=useState(false);
  const [ledgerRevision,setLedgerRevision]=useState(0),[bizDay,setBizDay]=useState(todayStr);
  const changed=()=>setLedgerRevision(x=>x+1);
  useEffect(()=>{const t=setInterval(()=>setBizDay(todayStr()),30000);return()=>clearInterval(t);},[]);
  const [lastSyncedAt,setLastSyncedAt]=useState(null);
  const [allSales,setAllSales]=useState([]);
  const [allCosts,setAllCosts]=useState([]);
  const [loading,setLoading]=useState(false);
  const [goals,setGoalsState]=useState({daily:0,weekly:0,monthly:0,compassTarget:2});
  const [includeStaffCosts,setIncludeStaffCosts]=useState(true);
  async function toggleIncludeStaffCosts(){
    const next=!includeStaffCosts;
    return runWrite149e("settings",()=>confirmedRow(supabase.from("business_settings").update({include_staff_costs:next,updated_at:new Date().toISOString()}).eq("id","main")),row=>setIncludeStaffCosts(row.include_staff_costs!==false));
  }
  // Revenue Trend "full 7-day week" vs "operating days only" view — synced like everything
  // else so every device shows the same true-to-life trend, not a per-device preference.
  const [showFullWeek,setShowFullWeek]=useState(true);
  const [closedWeekday,setClosedWeekday]=useState(0); // 0=Sunday (JS getDay convention)
  async function toggleShowFullWeek(){
    const next=!showFullWeek;
    return runWrite149e("settings",()=>confirmedRow(supabase.from("business_settings").update({show_full_week:next,updated_at:new Date().toISOString()}).eq("id","main")),row=>setShowFullWeek(row.show_full_week!==false));
  }

  useEffect(() => {
    setSynced(false);setAllSales([]);setTodaySales([]);setAllCosts([]);setItemCosts({});setStaff([]);setWarnings([]);setOrders([]);setStockQtyState({});
    if (!supabase || !uid || !["owner","manager"].includes(role)) return;
    const owner=role==="owner";let alive=true;
    const privateRead=q=>owner?q:Promise.resolve({data:[]});
    const today = bizDay;
    const from=new Date(today+"T12:00:00Z");from.setUTCDate(from.getUTCDate()-59);const since=from.toISOString().slice(0,10);
    async function init() {
      try {
        const initial = await Promise.all([
          supabase.from("price_overrides").select("item_id,price"),
          supabase.from("stock_status").select("item_id,out_of_stock"),
          pageRows(supabase,"sales","sale_date",today,today).then(async data=>({data:owner?await attachSaleCosts(supabase,data):data})),
          owner?pageRows(supabase,"daily_costs","cost_date",since,today).then(data=>({data})):Promise.resolve({data:[]}),
          privateRead(supabase.from("item_costs").select("*")),
          supabase.from("customer_orders").select("*").order("created_at",{ascending:false}).limit(100),
          supabase.from("custom_menu_items").select("*").eq("active",true).order("sort_order",{ascending:true}),
          privateRead(supabase.from("staff_members").select("*").order("name",{ascending:true})),
          privateRead(supabase.from("staff_warnings").select("*").order("warning_date",{ascending:false})),
          privateRead(supabase.from("business_settings").select("*").eq("id","main").maybeSingle()),
          privateRead(supabase.from("stock_quantities").select("item_id,qty")),
        ]);
        if(!alive)return;
        if(initial.some(x=>x.error))throw initial.find(x=>x.error).error;
        const [{data:pr},{data:sr},{data:sales},{data:costs},{data:ic},{data:ords},{data:cust},{data:stf},{data:warn},{data:bs},{data:sq}]=initial;
        if(pr){const p={};pr.forEach(r=>{p[r.item_id]=r.price;});setPrices(p);save("jiko-prices",p);}
        if(sr){const s={};sr.forEach(r=>{s[r.item_id]=r.out_of_stock;});setStock(s);save("jiko-stock",s);}
        if(sales){setTodaySales(sales);setAllSales(prev=>mergeRows(prev,sales));}
        if(costs) setAllCosts(prev=>replaceRange(prev,costs,"cost_date",since,today));
        if(ic){const c={};ic.forEach(r=>{c[r.item_id]=r.cost_per_unit;});setItemCosts(c);}
        if(ords) setOrders(ords);
        if(cust) {
          const formatted = cust.map(c => ({id:c.id, sw:c.sw, en:c.en, pr:c.pr, ph:c.ph, em:c.em, sectionName:c.section_name, tot:c.tot_pr==null?"":String(c.tot_pr)}));
          setCustomItems(formatted);
          save("jiko-custom-items", formatted);
        }
        // Supabase is the source of truth. If it returns an empty list, clear what this device cached
        // (e.g. the last warning was deleted on another device) — but keep any "tmp_" record that has not finished saving yet.
        if(stf) {
          if(stf.length > 0) { setStaff(stf); save("jiko-staff", stf); }
          else setStaff(prev => { const next = prev.filter(x => String(x.id).startsWith("tmp_")); save("jiko-staff", next); return next; });
        }
        if(warn) {
          if(warn.length > 0) { setWarnings(warn); save("jiko-warnings", warn); }
          else setWarnings(prev => { const next = prev.filter(x => String(x.id).startsWith("tmp_")); save("jiko-warnings", next); return next; });
        }
        if(owner&&bs){
          setGoalsState({daily:bs.daily_goal||0,weekly:bs.weekly_goal||0,monthly:bs.monthly_goal||0,compassTarget:bs.compass_target||2});
          setIncludeStaffCosts(bs.include_staff_costs!==false);
          setShowFullWeek(bs.show_full_week!==false);
          setClosedWeekday(bs.closed_weekday??0);
        } else if(owner) {
          // First run after migration: no row yet — create the shared default row so every device starts from the same state.
          try { await supabase.from("business_settings").upsert({id:"main"}); } catch(e){ console.warn("business_settings init failed:", e); }
        }
        if(sq?.length){const q={};sq.forEach(r=>{q[r.item_id]=r.qty;});setStockQtyState(q);}
        try{
          const {data:me}=await supabase.from("menu_item_edits").select("*");
          if(alive&&me){const m={};me.forEach(r=>{m[r.item_id]={hidden:!!r.hidden,sw:r.sw||"",en:r.en||"",em:r.em||"",ph:r.ph||""};});setMenuEdits(m);}
        }catch(e){ console.warn("menu_item_edits load failed:", e); }
        try{
          const [{data:ms},{data:mo}]=await Promise.all([supabase.from("menu_sections").select("*"),supabase.from("menu_order").select("*")]);
          if(alive&&ms){const m={};ms.forEach(r=>{m[r.key]={sort_order:r.sort_order,photo:r.photo||""};});setMenuSections(m);}
          if(alive&&mo){const m={};mo.forEach(r=>{m[r.item_id]=r.pos;});setMenuOrder(m);}
        }catch(e){ console.warn("menu layout load failed:", e); }
        if(alive){setSynced(true);setLastSyncedAt(new Date());}
      } catch(e) {
        // A transient network failure here must not leave the app stuck showing "not synced"
        // forever — better to surface stale/default values and let realtime + retries catch up
        // than to silently freeze the whole dashboard.
        console.warn("Initial data load failed:", e);
        if(alive){setSynced(false);note(false,"Takwimu hazijathibitishwa / Data sync failed. Reload to retry.");}
      }
    }
    init();
    const xs=supabase.channel("sales_rt").on("postgres_changes",{event:"*",schema:"public",table:"sales"},async p=>{
      if(!alive)return;const id=p.new?.id??p.old?.id;if(id==null)return;
      try{if(p.eventType==="DELETE"){setAllSales(prev=>prev.filter(r=>String(r.id)!==String(id)));setTodaySales(prev=>prev.filter(r=>String(r.id)!==String(id)));}
      else {const [row]=owner?await attachSaleCosts(supabase,[p.new]):[p.new];if(!alive)return;setAllSales(prev=>mergeRows(prev,[row]));setTodaySales(prev=>mergeRows(prev.filter(r=>String(r.id)!==String(id)),row.sale_date===todayStr()?[row]:[]));}setLastSyncedAt(new Date());changed();}catch{if(alive)setSynced(false);}
    }).subscribe();
    const cs=owner?supabase.channel("costs_rt").on("postgres_changes",{event:"*",schema:"public",table:"daily_costs"},p=>{
      if(!alive)return;const id=p.new?.id??p.old?.id;if(id==null)return;setAllCosts(prev=>p.eventType==="DELETE"?prev.filter(r=>String(r.id)!==String(id)):mergeRows(prev,[p.new]));setLastSyncedAt(new Date());changed();
    }).subscribe():null;
    const os=supabase.channel("orders_rt").on("postgres_changes",{event:"*",schema:"public",table:"customer_orders"},async()=>{
      const {data}=await supabase.from("customer_orders").select("*").order("created_at",{ascending:false}).limit(100);
      if(data) setOrders(data);
      setLastSyncedAt(new Date());
    }).subscribe();
    const bss=owner?supabase.channel("settings_rt").on("postgres_changes",{event:"*",schema:"public",table:"business_settings"},p=>{
      const d=p.new; if(!d) return;
      setGoalsState({daily:d.daily_goal||0,weekly:d.weekly_goal||0,monthly:d.monthly_goal||0,compassTarget:d.compass_target||2});
      setIncludeStaffCosts(d.include_staff_costs!==false);
      setShowFullWeek(d.show_full_week!==false);
      setClosedWeekday(d.closed_weekday??0);
      setLastSyncedAt(new Date());
    }).subscribe():null;
    const sqs=owner?supabase.channel("stockqty_rt").on("postgres_changes",{event:"*",schema:"public",table:"stock_quantities"},async()=>{
      const {data}=await supabase.from("stock_quantities").select("item_id,qty");
      if(data){const q={};data.forEach(r=>{q[r.item_id]=r.qty;});setStockQtyState(q);}
      setLastSyncedAt(new Date());
    }).subscribe():null;
    const mes=supabase.channel("menuedits_rt").on("postgres_changes",{event:"*",schema:"public",table:"menu_item_edits"},async()=>{
      const {data}=await supabase.from("menu_item_edits").select("*");
      if(data){const m={};data.forEach(r=>{m[r.item_id]={hidden:!!r.hidden,sw:r.sw||"",en:r.en||"",em:r.em||"",ph:r.ph||""};});setMenuEdits(m);}
      setLastSyncedAt(new Date());
    }).subscribe();
    const mls=supabase.channel("menulayout_rt").on("postgres_changes",{event:"*",schema:"public",table:"menu_sections"},async()=>{
      const {data}=await supabase.from("menu_sections").select("*");
      if(data){const m={};data.forEach(r=>{m[r.key]={sort_order:r.sort_order,photo:r.photo||""};});setMenuSections(m);}
      setLastSyncedAt(new Date());
    }).on("postgres_changes",{event:"*",schema:"public",table:"menu_order"},async()=>{
      const {data}=await supabase.from("menu_order").select("*");
      if(data){const m={};data.forEach(r=>{m[r.item_id]=r.pos;});setMenuOrder(m);}
      setLastSyncedAt(new Date());
    }).subscribe();
    const cis=supabase.channel("custom_rt").on("postgres_changes",{event:"*",schema:"public",table:"custom_menu_items"},async()=>{
      const {data}=await supabase.from("custom_menu_items").select("*").eq("active",true).order("sort_order",{ascending:true});
      if(data){setCustomItems(data.map(c=>({id:c.id,sw:c.sw,en:c.en,pr:c.pr,ph:c.ph,em:c.em,sectionName:c.section_name,tot:c.tot_pr==null?"":String(c.tot_pr)})));}
      setLastSyncedAt(new Date());
    }).subscribe();
    return()=>{alive=false;supabase.removeChannel(xs);if(cs)supabase.removeChannel(cs);supabase.removeChannel(os);if(bss)supabase.removeChannel(bss);if(sqs)supabase.removeChannel(sqs);supabase.removeChannel(mes);supabase.removeChannel(mls);supabase.removeChannel(cis);};
  },[uid,role,bizDay]);

  /* ─── COMPUTED ─── */
  const todayCosts=useMemo(()=>allCosts.filter(c=>c.cost_date===bizDay),[allCosts,bizDay]);
  const tf=useMemo(()=>financeTotals(todaySales,todayCosts,itemCosts,true),[todaySales,todayCosts,itemCosts]);
  const todayGross=tf.gross,todayOverhead=tf.overhead,todayItemCost=tf.item,todayNet=tf.missing?null:tf.net;
  const fetchRange=useCallback(async(start,end)=>{
    if(!supabase||!uid||role!=="owner")throw new Error("Owner permission not verified");
    const identity=activeIdentity.current;setLoading(true);
    try{const [raw,costs]=await Promise.all([pageRows(supabase,"sales","sale_date",start,end),pageRows(supabase,"daily_costs","cost_date",start,end)]);const sales=await attachSaleCosts(supabase,raw);
      if(identity!==activeIdentity.current)throw new Error("Session changed");
      setAllSales(prev=>replaceRange(prev,sales,"sale_date",start,end));setAllCosts(prev=>replaceRange(prev,costs,"cost_date",start,end));
      if(start<=todayStr()&&end>=todayStr())setTodaySales(sales.filter(r=>r.sale_date===todayStr()));
      return {sales,costs};
    }finally{if(identity===activeIdentity.current)setLoading(false);}
  },[uid,role]);
  async function refreshPurchaseCosts(...days){
    if(role!=="owner"||!supabase)throw new Error("Owner permission not verified");
    changed();const identity=activeIdentity.current;for(const d of new Set(days.filter(Boolean))){const rows=await pageRows(supabase,"daily_costs","cost_date",d,d);if(identity!==activeIdentity.current)throw new Error("Session changed");setAllCosts(prev=>replaceRange(prev,rows,"cost_date",d,d));}setLastSyncedAt(new Date());
  }

  // Confirm mutations before changing state or cache; never silently save to
  // only this device. Serialize related edits on this device and reject stale
  // session responses without exposing private details in notifications.
  const writeLocks149e=useRef(new Set());
  async function runWrite149e(key,request,apply,message="Imehifadhiwa / Saved",allowManager=false){
    const identity=activeIdentity.current,lock=identity+":"+key;
    if(writeLocks149e.current.has(lock)){note(false,"Subiri / Save in progress");return false;}
    writeLocks149e.current.add(lock);
    try{
      await requireRole(allowManager);
      if(identity!==activeIdentity.current)throw new Error("Session changed");
      const value=await request();
      if(identity!==activeIdentity.current)return false;
      apply(value);
      setLastSyncedAt(new Date());
      note(true,"✓ "+message);
      return true;
    }catch(e){
      if(identity===activeIdentity.current){
        const missing=["PGRST205","PGRST204","42P01","42703","PGRST202","42883"].includes(String(e?.code));
        note(false,missing?"✗ Mfumo haujawekwa / Required database setup missing":"✗ Haijathibitishwa / Save not confirmed — refresh before retrying");
      }
      return false;
    }finally{writeLocks149e.current.delete(lock);}
  }
  function nonnegative149e(value){
    if(value==null||String(value).trim()===""||!Number.isSafeInteger(Number(value))||Number(value)<0||Number(value)>2147483647)throw new Error("Invalid amount");
    return Number(value);
  }
  async function rows149e(query,field,keys){
    const {data,error}=await query.select("*");
    if(error||!Array.isArray(data)||data.length!==keys.length||keys.some(k=>!data.some(r=>String(r[field])===String(k))))throw error||new Error("Incomplete confirmation");
    return data;
  }
  async function setStockQty(itemId,qty){
    return runWrite149e("qty:"+itemId,()=>confirmedRow(supabase.from("stock_quantities").upsert({item_id:itemId,qty:nonnegative149e(qty),updated_at:new Date().toISOString()},{onConflict:"item_id"})),row=>setStockQtyState(p=>({...p,[itemId]:row.qty})));
  }
  const GOAL_COL={daily:"daily_goal",weekly:"weekly_goal",monthly:"monthly_goal"};
  async function setGoals149e(patch){
    return runWrite149e("settings",()=>{
      const rec=Object.fromEntries(Object.entries(patch).map(([k,v])=>{if(!GOAL_COL[k])throw new Error("Invalid goal");return [GOAL_COL[k],nonnegative149e(v)];}));
      if(!Object.keys(rec).length)throw new Error("No goals entered");
      return confirmedRow(supabase.from("business_settings").update({...rec,updated_at:new Date().toISOString()}).eq("id","main"));
    },row=>setGoalsState(p=>({...p,daily:row.daily_goal||0,weekly:row.weekly_goal||0,monthly:row.monthly_goal||0})));
  }
  async function setGoal(type,amount){return setGoals149e({[type]:amount});}
  async function setCompassTarget(ratio){
    return runWrite149e("settings",()=>{
      const value=Number(ratio);if(!Number.isFinite(value)||value<=0)throw new Error("Invalid ratio");
      return confirmedRow(supabase.from("business_settings").update({compass_target:value,updated_at:new Date().toISOString()}).eq("id","main"));
    },row=>setGoalsState(p=>({...p,compassTarget:row.compass_target})));
  }

  const requireRole=async(sale=false)=>{const r=await verifyAdminRole(supabase);if(r!==role||!(r==="owner"||sale&&r==="manager"))throw new Error("Permission not verified");};
  const checkedDate=d=>{if(!validBusinessDate(d,todayStr()))throw new Error("Invalid business date");return d;};
  const positive=n=>{if(!validPositive(n))throw new Error("Invalid amount or quantity");return Number(n);};
  const putSale=async row=>{let result=row;if(role==="owner")try{[result]=await attachSaleCosts(supabase,[row]);}catch{setSynced(false);note(false,"Sale saved; cost snapshot refresh failed. Reload before reporting.");}setAllSales(p=>mergeRows(p,[result]));setTodaySales(p=>mergeRows(p.filter(r=>String(r.id)!==String(row.id)),row.sale_date===todayStr()?[result]:[]));return result;};
  const pendingEntries=useRef(new Map());
  async function recordSale(item,qty,service,date,unitOverride,entryKey){
    await requireRole(true);const saleDate=checkedDate(date||todayStr()),up=positive(unitOverride??prices[item.id]??item.price??item.sizes?.[0]?.price),q=positive(qty),tp=positive(up*q);
    const rec={item_id:item.id,item_name:item.name.sw,section_id:item.section,quantity:q,unit_price:up,total_price:tp,service_type:service,sale_date:saleDate};
    const {sig,key}=retryKey(pendingEntries.current,{table:"sales",...rec});const row=await insertLedgerRow(supabase,"sales",rec,entryKey||key);pendingEntries.current.delete(sig);await putSale(row);changed();return row;
  }
  async function recordCost(category,description,amount,date,spendingType="daily",entryKey){
    await requireRole();const rec={cost_date:checkedDate(date||todayStr()),category,description:description||category,amount:positive(amount),spending_type:spendingType};const {sig,key}=retryKey(pendingEntries.current,{table:"costs",...rec});const row=await insertLedgerRow(supabase,"daily_costs",rec,entryKey||key);pendingEntries.current.delete(sig);setAllCosts(p=>mergeRows(p,[row]));changed();return row;
  }
  async function deleteCost(id){await requireRole();await confirmedRow(supabase.from("daily_costs").delete().eq("id",id));setAllCosts(p=>p.filter(r=>String(r.id)!==String(id)));changed();}
  async function deleteSale(id){await requireRole();await confirmedRow(supabase.from("sales").delete().eq("id",id));setTodaySales(p=>p.filter(r=>String(r.id)!==String(id)));setAllSales(p=>p.filter(r=>String(r.id)!==String(id)));changed();}
  async function updateSale(id,updates){await requireRole();if(updates.sale_date)checkedDate(updates.sale_date);if(updates.quantity!==undefined)positive(updates.quantity);if(updates.unit_price!==undefined)positive(updates.unit_price);if(updates.total_price!==undefined)positive(updates.total_price);const row=await confirmedRow(supabase.from("sales").update(updates).eq("id",id));await putSale(row);changed();return row;}
  async function updateCost(id,updates){await requireRole();if(updates.cost_date)checkedDate(updates.cost_date);if(updates.amount!==undefined)positive(updates.amount);const row=await confirmedRow(supabase.from("daily_costs").update(updates).eq("id",id));setAllCosts(p=>mergeRows(p,[row]));changed();return row;}
  async function overridePrice(id,price){try{await requireRole();positive(price);await confirmedRow(supabase.from("price_overrides").upsert({item_id:id,price,updated_at:new Date().toISOString()},{onConflict:"item_id"}));setPrices(p=>{const n={...p,[id]:price};save("jiko-prices",n);return n});note(true,"Bei imehifadhiwa / Price saved");return true;}catch(e){note(false,"Price not confirmed: "+e.message);return false;}}
  async function setStockStatus(id,value){
    return runWrite149e("stock:"+id,()=>confirmedRow(supabase.from("stock_status").upsert({item_id:id,out_of_stock:!!value,updated_at:new Date().toISOString()},{onConflict:"item_id"})),row=>setStock(p=>{const n={...p,[id]:!!row.out_of_stock};save("jiko-stock",n);return n;}));
  }
  async function toggleStock(id){return setStockStatus(id,!stock[id]);}
  async function setCost(itemId,cost){try{await requireRole();if(!Number.isSafeInteger(Number(cost))||Number(cost)<0||Number(cost)>2147483647)throw new Error("Invalid cost");await confirmedRow(supabase.from("item_costs").upsert({item_id:itemId,cost_per_unit:cost,updated_at:new Date().toISOString()},{onConflict:"item_id"}));setItemCosts(p=>({...p,[itemId]:cost}));note(true,"Gharama imehifadhiwa / Item cost saved");return true;}catch(e){note(false,"Item cost not confirmed: "+e.message);return false;}}

  /* ─── STAFF / WAFANYAKAZI ─── */
  async function addStaff(member){
    return runWrite149e("new-staff",()=>confirmedRow(supabase.from("staff_members").insert({
      name:member.name,role:member.role||"",type:member.type||"long_term",monthly_salary:parseInt(member.monthly_salary)||0,phone:member.phone||"",notes:member.notes||"",active:true
    })),row=>setStaff(p=>{const n=mergeRows(p,[row]);save("jiko-staff",n);return n;}),"Mfanyakazi ameongezwa / Staff added");
  }
  async function updateStaff(id,updates){
    return runWrite149e("staff:"+id,()=>confirmedRow(supabase.from("staff_members").update({...updates,updated_at:new Date().toISOString()}).eq("id",id)),row=>setStaff(p=>{const n=mergeRows(p,[row]);save("jiko-staff",n);return n;}));
  }
  async function setStaffActive(id,active){return updateStaff(id,{active});}
  // Soft-delete retains employment history and payroll records.
  async function deleteStaff(id){return setStaffActive(id,false);}
  async function reactivateStaff(id){return setStaffActive(id,true);}
  async function payStaff(staffMember,amount,date,period){
    const desc=staffMember.name+(period?" — "+period:"");
    await recordCost("staff",desc,amount,date,"daily");return true;
  }

  /* ─── STAFF WARNINGS / MAONYO ─── */
  async function addWarning(staffId,staffName,type,reason,date){
    return runWrite149e("warning:"+staffId,()=>confirmedRow(supabase.from("staff_warnings").insert({staff_id:staffId,staff_name:staffName,type:type||"verbal",reason:reason||"",warning_date:date||todayStr()})),row=>setWarnings(p=>{const n=[row,...p.filter(w=>String(w.id)!==String(row.id))];save("jiko-warnings",n);return n;}));
  }
  async function deleteWarning(id){
    return runWrite149e("warning-delete:"+id,()=>confirmedRow(supabase.from("staff_warnings").delete().eq("id",id)),()=>setWarnings(p=>{const n=p.filter(w=>String(w.id)!==String(id));save("jiko-warnings",n);return n;}),"Imeondolewa / Removed");
  }

  /* ─── CUSTOM MENU ITEMS ─── */
  const custom149e=row=>({id:row.id,sw:row.sw,en:row.en,pr:row.pr,ph:row.ph,em:row.em,sectionName:row.section_name,tot:row.tot_pr==null?"":String(row.tot_pr)});
  function saveCustom149e(row){
    setCustomItems(p=>{const n=mergeRows(p,[custom149e(row)]);save("jiko-custom-items",n);return n;});
  }
  async function addCustomItem(item){
    const id="custom_"+Date.now(),rec={id,sw:item.sw,en:item.en||"",pr:item.pr,ph:item.ph||null,em:item.em||"🍽️",section_name:item.sectionName||"Bidhaa Mpya / Specials",active:true};
    const tot=String(item.tot??"").trim();if(tot!=="")rec.tot_pr=tot;
    return runWrite149e("new-custom",()=>confirmedRow(supabase.from("custom_menu_items").insert(rec)),saveCustom149e);
  }
  async function updateCustomItem(id,updates){
    return runWrite149e("custom:"+id,()=>{
      const rec={updated_at:new Date().toISOString()};
      for(const k of ["sw","en","pr","ph","em"])if(updates[k]!==undefined)rec[k]=updates[k];
      if(updates.sectionName!==undefined)rec.section_name=updates.sectionName;
      // Do not require an optional column when no tot price is being changed.
      const old=customItems.find(c=>String(c.id)===String(id));
      if(updates.tot!==undefined&&(String(updates.tot).trim()!==""||String(old?.tot??"").trim()!==""))rec.tot_pr=String(updates.tot).trim()||null;
      return confirmedRow(supabase.from("custom_menu_items").update(rec).eq("id",id));
    },saveCustom149e);
  }
  async function deleteCustomItem(id){
    return runWrite149e("custom:"+id,()=>confirmedRow(supabase.from("custom_menu_items").delete().eq("id",id)),()=>setCustomItems(p=>{const n=p.filter(c=>String(c.id)!==String(id));save("jiko-custom-items",n);return n;}),"Imeondolewa / Removed");
  }

  /* ─── BUILT-IN MENU EDITS ─── */
  async function editMenuItem(id,patch){
    return runWrite149e("menu:"+id,async()=>{
      const {data,error}=await supabase.from("menu_item_edits").select("*").eq("item_id",id).maybeSingle();if(error)throw error;
      const rec={updated_at:new Date().toISOString()};
      for(const k of ["hidden","sw","en","em","ph"])if(patch[k]!==undefined)rec[k]=k==="hidden"?!!patch[k]:patch[k]||null;
      // Update only the requested fields to avoid overwriting another device's changes.
      return confirmedRow(data?supabase.from("menu_item_edits").update(rec).eq("item_id",id):supabase.from("menu_item_edits").insert({item_id:id,hidden:false,...rec}));
    },row=>setMenuEdits(p=>({...p,[id]:{hidden:!!row.hidden,sw:row.sw||"",en:row.en||"",em:row.em||"",ph:row.ph||""}})));
  }
  async function resetMenuItem(id){
    return runWrite149e("menu:"+id,()=>confirmedRow(supabase.from("menu_item_edits").delete().eq("item_id",id)),()=>setMenuEdits(p=>{const n={...p};delete n[id];return n;}));
  }

  /* ─── MENU LAYOUT ─── */
  async function setSectionOrder(keys){
    return runWrite149e("sections",()=>rows149e(supabase.from("menu_sections").upsert(keys.map((k,i)=>({key:k,sort_order:i,updated_at:new Date().toISOString()})),{onConflict:"key"}),"key",keys),rows=>setMenuSections(p=>{const n={...p};rows.forEach(r=>{n[r.key]={sort_order:r.sort_order,photo:r.photo||""};});return n;}));
  }
  async function setSectionPhoto(key,url){
    return runWrite149e("sections",()=>confirmedRow(supabase.from("menu_sections").upsert({key,photo:url||null,updated_at:new Date().toISOString()},{onConflict:"key"})),row=>setMenuSections(p=>({...p,[key]:{sort_order:row.sort_order,photo:row.photo||""}})));
  }
  async function setItemOrder(ids){
    return runWrite149e("item-order",()=>rows149e(supabase.from("menu_order").upsert(ids.map((id,i)=>({item_id:id,pos:i,updated_at:new Date().toISOString()})),{onConflict:"item_id"}),"item_id",ids),rows=>setMenuOrder(p=>{const n={...p};rows.forEach(r=>{n[r.item_id]=r.pos;});return n;}));
  }

  /* ─── CUSTOMER ORDERS — retain existing manager access ─── */
  async function addOrder(o){
    const rec={customer_name:o.customer||"Customer",customer_phone:o.phone||"",items:o.items||"",total:parseInt(o.total)||0,service:o.service||"pickup",notes:o.notes||"",status:o.status||"pending",source:o.source||"manual"};
    return runWrite149e("new-order",()=>confirmedRow(supabase.from("customer_orders").insert(rec)),row=>setOrders(p=>[row,...p.filter(o=>String(o.id)!==String(row.id))]),"Oda imehifadhiwa / Order saved",true);
  }
  async function updateOrderStatus(id,status){
    return runWrite149e("order:"+id,()=>confirmedRow(supabase.from("customer_orders").update({status,updated_at:new Date().toISOString()}).eq("id",id)),row=>setOrders(p=>p.map(o=>String(o.id)===String(id)?row:o)),"Oda imehifadhiwa / Order saved",true);
  }
  async function deleteOrder(id){
    return runWrite149e("order:"+id,()=>confirmedRow(supabase.from("customer_orders").delete().eq("id",id)),()=>setOrders(p=>p.filter(o=>String(o.id)!==String(id))),"Imeondolewa / Removed");
  }

  /* ─── BACKUP / RESTORE ─── */
  async function exportAll(){
    const data={
      version:1, exported_at:new Date().toISOString(),
      prices,stock,itemCosts,goals,orders,stockQty,
      sales:allSales,todaySales,costs:allCosts,
    };
    return JSON.stringify(data,null,2);
  }
  async function importAll(json){
    try{
      const d=JSON.parse(json);
      if(d.prices){setPrices(d.prices);save("jiko-prices",d.prices);}
      if(d.stock){setStock(d.stock);save("jiko-stock",d.stock);}
      if(d.itemCosts) setItemCosts(d.itemCosts);
      if(d.goals){
        setGoalsState(d.goals);
        if(supabase){
          try {
            await supabase.from("business_settings").update({
              daily_goal:d.goals.daily||0, weekly_goal:d.goals.weekly||0, monthly_goal:d.goals.monthly||0,
              compass_target:d.goals.compassTarget||2, updated_at:new Date().toISOString()
            }).eq("id","main");
          } catch(e){ console.warn("Goals restore failed:", e); }
        }
      }
      if(d.stockQty){
        setStockQtyState(d.stockQty);
        if(supabase){
          try {
            const rows=Object.entries(d.stockQty).map(([item_id,qty])=>({item_id,qty:parseInt(qty)||0,updated_at:new Date().toISOString()}));
            if(rows.length) await supabase.from("stock_quantities").upsert(rows,{onConflict:"item_id"});
          } catch(e){ console.warn("Stock qty restore failed:", e); }
        }
      }
      if(d.orders) setOrders(d.orders);
      return {ok:true,msg:"Imported successfully"};
    }catch(e){return {ok:false,msg:e.message};}
  }

  return (
    <Ctx.Provider value={{
      prices,stock,orders,todaySales,allSales,allCosts,todayCosts,itemCosts,synced,lastSyncedAt,loading,goals,
      todayGross,todayNet,todayOverhead,todayItemCost,ledgerRevision,
      setGoal,setGoals149e,setCompassTarget,recordSale,recordCost,refreshPurchaseCosts,deleteCost,deleteSale,updateSale,updateCost,
      includeStaffCosts,toggleIncludeStaffCosts,
      showFullWeek,toggleShowFullWeek,closedWeekday,
      overridePrice,toggleStock,setStockStatus,setCost,addOrder,updateOrderStatus,deleteOrder,
      customItems,addCustomItem,deleteCustomItem,updateCustomItem,
      session,authReady,role,roleWhy,retryRole,signIn,signOut,authEnabled:!!supabase,
      menuEdits,editMenuItem,resetMenuItem,saveNote,
      menuSections,menuOrder,setSectionOrder,setSectionPhoto,setItemOrder,
      staff,addStaff,updateStaff,deleteStaff,payStaff,reactivateStaff,
      warnings,addWarning,deleteWarning,
      stockQty,setStockQty,
      fetchRange,exportAll,importAll,
      isOutOfStock:(id)=>!!stock[id],
    }}>
      {children}
    </Ctx.Provider>
  );
}
export function useAdmin(){const c=useContext(Ctx);if(!c)throw new Error("useAdmin outside AdminProvider");return c;}
