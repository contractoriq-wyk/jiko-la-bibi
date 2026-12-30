// V149a — one accounting basis for all owner reports. Purchases are cash spending,
// never added a second time to estimated COGS. No historic ledger is rewritten.
export const INVENTORY_CATEGORIES=new Set(['ingredients','bulk_ingredients','bulk_cold_drinks','bulk_beer','bulk_spirits']);
export const isInventoryPurchase=c=>INVENTORY_CATEGORIES.has(typeof c==='string'?c:c?.category);
export const expenseGroup=c=>c==='staff'?'staff':isInventoryPurchase(c)?'goods':'operations';
export const validCost=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
export function unitCostForSale(r,configured={}){
  // A stored null explicitly means no configured cost at the time of entry.
  const has=Object.prototype.hasOwnProperty.call(r,'cost_snapshot_v149a');
  const v=has?r.cost_snapshot_v149a:configured[r.item_id];
  return validCost(v)?Number(v):null;
}
export const saleCost=(r,configured)=> (unitCostForSale(r,configured)??0)*Number(r.quantity||0);
export function costGroups(costs=[],item=0,includeStaff=true){
  const g={goods:Number(item||0),staff:0,operations:0,purchases:0,item:Number(item||0),cashSpending:0,staffPaid:0};
  for(const c of costs){const n=Number(c.amount||0),k=expenseGroup(c.category);g.cashSpending+=n;if(k==='staff')g.staffPaid+=n;if(k==='goods')g.purchases+=n;else if(k!=='staff'||includeStaff)g[k]+=n;}
  return {...g,total:g.goods+g.staff+g.operations};
}
export function financeTotals(sales=[],costs=[],itemCosts={},includeStaff=true){
  const gross=sales.reduce((a,r)=>a+Number(r.total_price||0),0),item=sales.reduce((a,r)=>a+saleCost(r,itemCosts),0);
  const g=costGroups(costs,item,includeStaff),included=costs.filter(c=>includeStaff||c.category!=='staff');
  const missing=sales.filter(r=>unitCostForSale(r,itemCosts)===null).length;
  const legacy=sales.filter(r=>!Object.prototype.hasOwnProperty.call(r,'cost_snapshot_v149a')).length;
  return {...g,gross,item,overhead:g.staff+g.operations,totalCost:g.total,net:gross-g.total,included,missing,legacy,cashSurplus:gross-g.cashSpending};
}
export const FINANCE_FORMULA='Faida ya makadirio = mauzo − gharama za bidhaa zilizouzwa − uendeshaji − malipo ya wafanyakazi (ikiwa yamejumuishwa). / Estimated profit = sales − estimated COGS − operations − included staff pay. Inventory purchases are shown separately. Older sales use current configured costs; missing costs may overstate profit. Recorded cash surplus assumes sales collected and expenses paid.';
export function mergeRows(old,rows){const by=new Map(old.map(r=>[String(r.id),r]));for(const r of rows)by.set(String(r.id),r);return [...by.values()];}
export const replaceRange=(old,rows,key,start,end)=>mergeRows(old.filter(r=>r[key]<start||r[key]>end),rows);
export async function pageRows(client,table,key,start,end,columns='*'){
  const rows=[];for(let offset=0;;offset+=500){const {data,error}=await client.from(table).select(columns).gte(key,start).lte(key,end).order(key,{ascending:true}).order('id',{ascending:true}).range(offset,offset+499);if(error||!Array.isArray(data))throw error||new Error('Incomplete '+table+' read');rows.push(...data);if(data.length<500)return rows;}
}
export async function attachSaleCosts(client,rows){
  const ids=[...new Set(rows.filter(r=>r.id!=null&&r.item_id!=null).map(r=>String(r.id)))];if(!ids.length)return rows;
  const snapshots=new Map();for(let i=0;i<ids.length;i+=100){const {data,error}=await client.from('sale_cost_snapshots_v149a').select('sale_id,unit_cost').in('sale_id',ids.slice(i,i+100));if(error)throw error;for(const r of data||[])snapshots.set(String(r.sale_id),r.unit_cost);}
  return rows.map(r=>snapshots.has(String(r.id))?{...r,cost_snapshot_v149a:snapshots.get(String(r.id))}:r);
}
