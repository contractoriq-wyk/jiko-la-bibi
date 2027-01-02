// V152: read-only customer and product evidence. No ledger writes or inferred visit counts.
import {verifyAdminRole} from "./adminIntegrity.js";
import {shiftDay} from "./reportingCalendar.js";

export function customerKey(value){
  const raw=String(value??"").trim();
  if(!/^[+\d\s().-]+$/.test(raw))return null;
  let digits=raw.replace(/\D/g,"");
  if(digits.startsWith("00"))digits=digits.slice(2);
  if(/^0[67]\d{8}$/.test(digits))digits="255"+digits.slice(1);
  else if(/^[67]\d{8}$/.test(digits))digits="255"+digits;
  return /^255[67]\d{8}$/.test(digits)?digits:null;
}
export function orderEvidence(rows){
  const statuses={done:0,pending:0,other:0},customers=new Map(),services=new Map();
  let missingPhone=0;
  for(const r of rows){
    const s=r.status==="done"?"done":r.status==="pending"?"pending":"other";
    statuses[s]++;
    if(s!=="done")continue;
    const service=["pickup","delivery","dinein","dine-in","dine_in","events"].includes(r.service)?r.service.replace(/[-_]/g,""):"other";
    services.set(service,(services.get(service)||0)+1);
    const key=customerKey(r.customer_phone);
    if(!key){missingPhone++;continue;}
    customers.set(key,(customers.get(key)||0)+1);
  }
  const repeats=[...customers.values()].filter(n=>n>=2).length;
  return {total:rows.length,...statuses,identified:customers.size,repeats,missingPhone,repeatRate:customers.size?Math.round(100*repeats/customers.size):null,completion:rows.length?Math.round(100*statuses.done/rows.length):null,services:Object.fromEntries(services)};
}
const number=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))?Number(v):null;
export function productEvidence(rows,catalog){
  const groups=new Map(),active=new Map(catalog.filter(c=>!c.hidden).map(c=>[String(c.id),c.name]));
  let invalid=0,unmatched=0;
  for(const r of rows){
    const id=r.item_id==null?"":String(r.item_id),q=number(r.quantity),rev=number(r.total_price);
    if(!id||!active.has(id)){unmatched++;continue;}
    let p=groups.get(id);
    if(!p){p={id,name:active.get(id),units:0,revenue:0,records:0,invalid:false};groups.set(id,p);}
    p.records++;
    if(q===null||rev===null||q===0||(q>0&&rev<0)||(q<0&&rev>0)){p.invalid=true;invalid++;continue;}
    p.units+=q;p.revenue+=rev;
  }
  const valid=[...groups.values()].filter(p=>!p.invalid&&p.units>0);
  const top=[...valid].sort((a,b)=>b.units-a.units||b.revenue-a.revenue||a.name.localeCompare(b.name)).slice(0,5);
  const low=[...valid].sort((a,b)=>a.units-b.units||a.revenue-b.revenue||a.name.localeCompare(b.name)).slice(0,5);
  return {top,low,observed:valid.length,invalid,unmatched,unrecorded:[...active].filter(([id])=>!groups.has(id)).length,active:active.size};
}
export function loyaltyEvidence(rows,goal){
  const valid=Number.isInteger(goal)&&goal>=3&&goal<=20;
  let ready=0,near=0,redeemed=0,invalid=0;
  for(const r of rows){
    const stamps=number(r.stamps),used=number(r.redeemed);
    if(!Number.isSafeInteger(stamps)||stamps<0||!Number.isSafeInteger(used)||used<0){invalid++;continue;}
    if(valid&&stamps>=goal)ready++;
    if(valid&&stamps===goal-1)near++;
    redeemed+=used;
  }
  return {cards:rows.length,ready:valid?ready:null,near:valid?near:null,redeemed,invalid,goal:valid?goal:null};
}
// Exact count plus ordered pages: no silent 100/1000-row cutoff, or partial result on error.
// A concurrent change can still alter a non-transactional read; retry to reconcile.
export async function readGrowthPages(makeQuery,orderColumns,key){
  const rows=[],seen=new Set();let expected=null;
  for(let offset=0;;){
    let q=makeQuery();
    for(const col of orderColumns)q=q.order(col,{ascending:true});
    const {data,error,count}=await q.range(offset,offset+499);
    if(error||!Array.isArray(data)||!Number.isSafeInteger(count)||count<0)throw new Error("Records unavailable");
    if(expected===null)expected=count;
    if(expected!==count||rows.length+data.length>expected||(!data.length&&rows.length<expected))throw new Error("Records changed; refresh");
    for(const row of data){
      const id=row[key];if(id==null||seen.has(String(id)))throw new Error("Incomplete or duplicate records");
      seen.add(String(id));rows.push(row);
    }
    if(rows.length===expected)return rows;
    offset+=data.length;
  }
}
export async function loadGrowth(client,range,catalog){
  if(await verifyAdminRole(client)!=="owner")throw new Error("Owner access required");
  const start=new Date(range.start+"T00:00:00+03:00").toISOString();
  const end=new Date(shiftDay(range.end,1)+"T00:00:00+03:00").toISOString();
  const orders=async()=>orderEvidence(await readGrowthPages(()=>client.from("customer_orders").select("id,customer_phone,status,service,created_at",{count:"exact"}).gte("created_at",start).lt("created_at",end),["created_at","id"],"id"));
  const products=async()=>productEvidence(await readGrowthPages(()=>client.from("sales").select("id,sale_date,item_id,quantity,total_price",{count:"exact"}).gte("sale_date",range.start).lte("sale_date",range.end),["sale_date","id"],"id"),catalog);
  const rewards=async()=>{
    const {data,error}=await client.from("site_flags").select("stamp_goal").eq("id","main").maybeSingle();
    if(error)throw new Error("Reward settings unavailable");
    const cards=await readGrowthPages(()=>client.from("stamp_cards").select("phone,stamps,redeemed",{count:"exact"}),["phone"],"phone");
    return loyaltyEvidence(cards,Number(data?.stamp_goal));
  };
  const results=await Promise.allSettled([orders(),products(),rewards()]);
  return Object.fromEntries(["orders","products","rewards"].map((key,i)=>[key,results[i].status==="fulfilled"?results[i].value:null]));
}
