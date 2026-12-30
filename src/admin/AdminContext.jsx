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
    try{if(await verifyAdminRole(supabase)!=="owner")throw new Error("Owner permission not verified");await confirmedRow(supabase.from("business_settings").update({include_staff_costs:next,updated_at:new Date().toISOString()}).eq("id","main"));setIncludeStaffCosts(next);}catch(e){note(false,"Setting not confirmed: "+e.message);}
  }
  // Revenue Trend "full 7-day week" vs "operating days only" view — synced like everything
  // else so every device shows the same true-to-life trend, not a per-device preference.
  const [showFullWeek,setShowFullWeek]=useState(true);
  const [closedWeekday,setClosedWeekday]=useState(0); // 0=Sunday (JS getDay convention)
  async function toggleShowFullWeek(){
    const next = !showFullWeek;
    setShowFullWeek(next);
    if(supabase){
      try { await supabase.from("business_settings").update({show_full_week:next, updated_at:new Date().toISOString()}).eq("id","main"); }
      catch(e){ console.warn("Toggle full-week setting failed:", e); }
    }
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
      if(data){setCustomItems(data.map(c=>({id:c.id,sw:c.sw,en:c.en,pr:c.pr,ph:c.ph,em:c.em,sectionName:c.section_name})));}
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

  async function setStockQty(itemId,qty){
    const q=parseInt(qty)||0;
    setStockQtyState(prev=>({...prev,[itemId]:q}));
    if(supabase){
      try { await supabase.from("stock_quantities").upsert({item_id:itemId,qty:q,updated_at:new Date().toISOString()},{onConflict:"item_id"}); }
      catch(e){ console.warn("Stock qty save failed:", e); }
    }
  }
  const GOAL_COL={daily:"daily_goal",weekly:"weekly_goal",monthly:"monthly_goal"};
  async function setGoal(type,amount){
    const next={...goals,[type]:parseInt(amount)||0};
    setGoalsState(next);
    if(supabase){
      try { await supabase.from("business_settings").update({[GOAL_COL[type]]:next[type], updated_at:new Date().toISOString()}).eq("id","main"); }
      catch(e){ console.warn("Goal save failed:", e); }
    }
  }
  async function setCompassTarget(ratio){
    const next={...goals,compassTarget:parseFloat(ratio)||0};
    setGoalsState(next);
    if(supabase){
      try { await supabase.from("business_settings").update({compass_target:next.compassTarget, updated_at:new Date().toISOString()}).eq("id","main"); }
      catch(e){ console.warn("Compass target save failed:", e); }
    }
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
  async function toggleStock(id){const v=!stock[id],next={...stock,[id]:v};setStock(next);save("jiko-stock",next);if(supabase) await supabase.from("stock_status").upsert({item_id:id,out_of_stock:v,updated_at:new Date().toISOString()},{onConflict:"item_id"});}
  async function setCost(itemId,cost){try{await requireRole();if(!Number.isSafeInteger(Number(cost))||Number(cost)<0||Number(cost)>2147483647)throw new Error("Invalid cost");await confirmedRow(supabase.from("item_costs").upsert({item_id:itemId,cost_per_unit:cost,updated_at:new Date().toISOString()},{onConflict:"item_id"}));setItemCosts(p=>({...p,[itemId]:cost}));note(true,"Gharama imehifadhiwa / Item cost saved");return true;}catch(e){note(false,"Item cost not confirmed: "+e.message);return false;}}

  /* ─── STAFF / WAFANYAKAZI ─── */
  async function addStaff(member){
    const localId = "tmp_" + Date.now();
    const optimistic = {...member, id:localId, active:true};
    setStaff(prev => {
      const next = [...prev, optimistic];
      save("jiko-staff", next);
      return next;
    });
    if(!supabase){ note(true,"✓ "+member.name+" ameongezwa kwa Waajiriwa / added to Staff"); return true; }
    try {
      const {data,error} = await supabase.from("staff_members").insert({
        name: member.name,
        role: member.role || "",
        type: member.type || "long_term",
        monthly_salary: parseInt(member.monthly_salary) || 0,
        phone: member.phone || "",
        notes: member.notes || "",
        active: true
      }).select().single();
      if(error||!data) throw (error||new Error("no row returned"));
      setStaff(prev => {
        const next = prev.map(s => s.id === localId ? data : s);
        save("jiko-staff", next);
        return next;
      });
      note(true,"✓ "+member.name+" ameongezwa kwa Waajiriwa / added to Staff");
      return true;
    } catch(e){
      console.warn("Staff add failed:", e);
      // do NOT keep a ghost row that exists only on this phone — take it back out and say why
      setStaff(prev => { const next = prev.filter(s => s.id !== localId); save("jiko-staff", next); return next; });
      note(false,"✗ "+member.name+" HAJAWEKWA kwa Waajiriwa / was NOT added — "+((e&&e.message)||"hitilafu / error")+". Jaribu tena au toka na uingie tena. / Try again, or sign out and in.");
      return false;
    }
  }
  async function updateStaff(id, updates){
    let before=null;
    setStaff(prev => {
      before = prev.find(s => s.id === id) || null;
      const next = prev.map(s => s.id === id ? {...s, ...updates} : s);
      save("jiko-staff", next);
      return next;
    });
    if(supabase){
      try {
        const {error} = await supabase.from("staff_members").update({...updates, updated_at: new Date().toISOString()}).eq("id", id);
        if(error) throw error;
      } catch(e){
        console.warn("Staff update failed:", e);
        if(before) setStaff(prev => { const next = prev.map(s => s.id === id ? before : s); save("jiko-staff", next); return next; });
        note(false,"✗ Mabadiliko hayakuhifadhiwa / Change was NOT saved — "+((e&&e.message)||"error"));
      }
    }
  }
  async function setStaffActive(id, active, okMsg){
    let before=null;
    setStaff(prev => {
      before = prev.find(s => s.id === id) || null;
      const next = prev.map(s => s.id === id ? {...s, active} : s);
      save("jiko-staff", next);
      return next;
    });
    if(supabase){
      try {
        const {error} = await supabase.from("staff_members").update({active, updated_at: new Date().toISOString()}).eq("id", id);
        if(error) throw error;
        if(okMsg) note(true,okMsg);
      } catch(e){
        console.warn("Staff active change failed:", e);
        if(before) setStaff(prev => { const next = prev.map(s => s.id === id ? before : s); save("jiko-staff", next); return next; });
        note(false,"✗ Haikuhifadhiwa / NOT saved — "+((e&&e.message)||"error"));
      }
    } else if(okMsg) note(true,okMsg);
  }
  // Soft-delete: mark inactive but KEEP in list so employment history (incl. warnings) is preserved
  async function deleteStaff(id){ await setStaffActive(id,false); }
  async function reactivateStaff(id){ await setStaffActive(id,true,"✓ Amerudishwa kazini / Re-hired — yupo kwenye Waajiriwa tena / back in Staff"); }
  async function payStaff(staffMember, amount, date, period){
    const desc = staffMember.name + (period ? " — " + period : "");
    await recordCost("staff", desc, amount, date, "daily");
  }

  /* ─── STAFF WARNINGS / MAONYO — verbal or written policy violation records ─── */
  async function addWarning(staffId, staffName, type, reason, date){
    const localId = "tmp_"+Date.now();
    const rec = {id:localId, staff_id:staffId, staff_name:staffName, type:type||"verbal", reason:reason||"", warning_date:date||todayStr()};
    setWarnings(prev => {
      const next = [rec, ...prev];
      save("jiko-warnings", next);
      return next;
    });
    if(supabase){
      try {
        const {data} = await supabase.from("staff_warnings").insert({
          staff_id: staffId, staff_name: staffName, type: type||"verbal", reason: reason||"", warning_date: date||todayStr()
        }).select().single();
        if(data) setWarnings(prev => {
          const next = prev.map(w => w.id===localId ? data : w);
          save("jiko-warnings", next);
          return next;
        });
      } catch(e){ console.warn("Add warning failed:", e); }
    }
  }
  async function deleteWarning(id){
    setWarnings(prev => {
      const next = prev.filter(w=>w.id!==id);
      save("jiko-warnings", next);
      return next;
    });
    if(supabase){
      try { await supabase.from("staff_warnings").delete().eq("id", id); }
      catch(e){ console.warn("Delete warning failed:", e); }
    }
  }

  /* ─── CUSTOM MENU ITEMS (added from Msimamizi) ─── */
  async function addCustomItem(item){
    const id = "custom_" + Date.now();
    const rec = {id, sw:item.sw, en:item.en||"", pr:item.pr, ph:item.ph||null, em:item.em||"🍽️", section_name:item.sectionName||"Bidhaa Mpya / Specials", active:true};
    const totTxt=String(item.tot==null?"":item.tot).trim();   // "" = default tot price; "0" = no tot
    if(totTxt!=="") rec.tot_pr=totTxt;
    const next=[...customItems,{...item,id,sectionName:rec.section_name}];
    setCustomItems(next);
    save("jiko-custom-items",next);
    if(supabase){
      try { let {error}=await supabase.from("custom_menu_items").insert(rec); if(error&&/tot_pr/.test(String(error.message||""))){ const {tot_pr,...rest}=rec; const r2=await supabase.from("custom_menu_items").insert(rest); error=r2.error; if(!error) note(false,"⚠ Toti haikuhifadhiwa — endesha migration_toti.sql kwenye Supabase / Tot price not saved — run migration_toti.sql in Supabase"); } if(error) throw error; note(true,"✓ Imehifadhiwa kwenye tovuti / Saved to the website"); } catch(e){ console.warn("Custom item cloud save failed:", e); note(false,"✗ Haikuhifadhiwa kwenye tovuti — ingia tena kisha jaribu / NOT saved to the website — sign in again and retry"); }
    }
  }
  async function deleteCustomItem(id){
    const next=customItems.filter(c=>c.id!==id);
    setCustomItems(next);
    save("jiko-custom-items",next);
    if(supabase){
      try { await supabase.from("custom_menu_items").delete().eq("id",id); } catch(e){ console.warn("Custom item cloud delete failed:", e); }
    }
  }
  async function updateCustomItem(id,updates){
    const next=customItems.map(c=>c.id===id?{...c,...updates}:c);
    setCustomItems(next);
    save("jiko-custom-items",next);
    if(supabase){
      const sbUpdate = {};
      if(updates.sw)sbUpdate.sw=updates.sw;
      if(updates.en)sbUpdate.en=updates.en;
      if(updates.pr)sbUpdate.pr=updates.pr;
      if(updates.ph!==undefined)sbUpdate.ph=updates.ph;
      if(updates.em)sbUpdate.em=updates.em;
      if(updates.sectionName)sbUpdate.section_name=updates.sectionName;
      if(updates.tot!==undefined)sbUpdate.tot_pr=String(updates.tot).trim()===""?null:String(updates.tot).trim();
      sbUpdate.updated_at = new Date().toISOString();
      try {
        let {data,error}=await supabase.from("custom_menu_items").update(sbUpdate).eq("id",id).select("id");
        if(error&&/tot_pr/.test(String(error.message||""))){ const {tot_pr,...rest}=sbUpdate; const r2=await supabase.from("custom_menu_items").update(rest).eq("id",id).select("id"); data=r2.data; error=r2.error; if(!error) note(false,"⚠ Toti haikuhifadhiwa — endesha migration_toti.sql kwenye Supabase / Tot price not saved — run migration_toti.sql in Supabase"); }
        if(error) throw error;
        if(!data||!data.length){   // row missing in the cloud (or blocked) — write the whole item so the website gets it
          const it=next.find(c=>c.id===id)||{};
          const full={id,sw:it.sw,en:it.en||"",pr:it.pr,ph:it.ph||null,em:it.em||"🍽️",section_name:it.sectionName||"Bidhaa Mpya / Specials",active:true,updated_at:new Date().toISOString()};
          if(String(it.tot==null?"":it.tot).trim()!=="" && !("tot_pr" in sbUpdate && false)) full.tot_pr=String(it.tot).trim();
          const r=await supabase.from("custom_menu_items").upsert(full,{onConflict:"id"}).select("id");
          if(r.error) throw r.error; if(!r.data||!r.data.length) throw new Error("not-saved");
        }
        note(true,"✓ Imehifadhiwa kwenye tovuti / Saved to the website");
      } catch(e){ console.warn("Custom item cloud update failed:", e); note(false,"✗ Haikuhifadhiwa kwenye tovuti — ingia tena kisha jaribu / NOT saved to the website — sign in again and retry"); }
    }
  }

  /* ─── BUILT-IN MENU EDITS (rename / remove / restore) ─── */
  async function editMenuItem(id,patch){
    const cur=menuEdits[id]||{hidden:false,sw:"",en:"",em:"",ph:""};
    const merged={...cur,...patch};
    setMenuEdits(prev=>({...prev,[id]:merged}));
    if(supabase){
      try{ const {error}=await supabase.from("menu_item_edits").upsert({item_id:id,hidden:!!merged.hidden,sw:merged.sw||null,en:merged.en||null,em:merged.em||null,ph:merged.ph||null,updated_at:new Date().toISOString()},{onConflict:"item_id"}).select("item_id"); if(error) throw error; note(true,"✓ Imehifadhiwa kwenye tovuti / Saved to the website"); }
      catch(e){ console.warn("Menu edit save failed:", e); note(false,"✗ Haikuhifadhiwa kwenye tovuti — ingia tena kisha jaribu / NOT saved to the website — sign in again and retry"); }
    }
  }
  async function resetMenuItem(id){
    setMenuEdits(prev=>{const n={...prev};delete n[id];return n;});
    if(supabase){
      try{ await supabase.from("menu_item_edits").delete().eq("item_id",id); }
      catch(e){ console.warn("Menu edit reset failed:", e); }
    }
  }

  /* ─── MENU LAYOUT: section order, section photo, item order ─── */
  async function setSectionOrder(keys){
    setMenuSections(prev=>{const n={...prev};keys.forEach((k,i)=>{n[k]={photo:"",...(n[k]||{}),sort_order:i};});return n;});
    if(supabase){
      try{ await supabase.from("menu_sections").upsert(keys.map((k,i)=>({key:k,sort_order:i,updated_at:new Date().toISOString()})),{onConflict:"key"}); }
      catch(e){ console.warn("Section order save failed:", e); }
    }
  }
  async function setSectionPhoto(key,url){
    setMenuSections(prev=>({...prev,[key]:{sort_order:null,...(prev[key]||{}),photo:url||""}}));
    if(supabase){
      try{ const {error}=await supabase.from("menu_sections").upsert({key,photo:url||null,updated_at:new Date().toISOString()},{onConflict:"key"}).select("key"); if(error) throw error; note(true,"✓ Imehifadhiwa kwenye tovuti / Saved to the website"); }
      catch(e){ console.warn("Section photo save failed:", e); note(false,"✗ Haikuhifadhiwa kwenye tovuti — ingia tena kisha jaribu / NOT saved to the website — sign in again and retry"); }
    }
  }
  async function setItemOrder(ids){
    setMenuOrder(prev=>{const n={...prev};ids.forEach((id,i)=>{n[id]=i;});return n;});
    if(supabase){
      try{ await supabase.from("menu_order").upsert(ids.map((id,i)=>({item_id:id,pos:i,updated_at:new Date().toISOString()})),{onConflict:"item_id"}); }
      catch(e){ console.warn("Item order save failed:", e); }
    }
  }

  /* ─── CUSTOMER ORDERS ─── */
  async function addOrder(o){
    const rec={customer_name:o.customer||"Customer",customer_phone:o.phone||"",items:o.items||"",total:parseInt(o.total)||0,service:o.service||"pickup",notes:o.notes||"",status:o.status||"pending",source:o.source||"manual"};
    if(supabase){const{data}=await supabase.from("customer_orders").insert(rec).select().single();if(data)setOrders(prev=>[data,...prev]);}
    else setOrders(prev=>[{...rec,id:Date.now(),created_at:new Date().toISOString()},...prev]);
  }
  async function updateOrderStatus(id,status){
    setOrders(prev=>prev.map(o=>o.id===id?{...o,status}:o));
    if(supabase) await supabase.from("customer_orders").update({status,updated_at:new Date().toISOString()}).eq("id",id);
  }
  async function deleteOrder(id){setOrders(prev=>prev.filter(o=>o.id!==id));if(supabase) await supabase.from("customer_orders").delete().eq("id",id);}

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
      setGoal,setCompassTarget,recordSale,recordCost,refreshPurchaseCosts,deleteCost,deleteSale,updateSale,updateCost,
      includeStaffCosts,toggleIncludeStaffCosts,
      showFullWeek,toggleShowFullWeek,closedWeekday,
      overridePrice,toggleStock,setCost,addOrder,updateOrderStatus,deleteOrder,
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
