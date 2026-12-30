// A missing RPC is not authorization. Only a positive owner check can fall back.
// Returns {role, why}. `why` is a short code shown on the locked screen so a lockout can be diagnosed (do not remove).
async function adminCheck(client){
  const owner=async()=>{const r=await client.rpc('is_admin');if(!r.error&&r.data===true)return {role:'owner',why:''};return {role:'blocked',why:r.error?'error: '+String(r.error.code||r.error.message||'is_admin').slice(0,40):'reply: is_admin='+String(r.data)};};
  const {data,error}=await client.rpc('my_role');
  if(!error){if(data==='manager')return {role:'manager',why:''};if(data==='owner')return owner();return {role:'blocked',why:'reply: '+String(data).slice(0,40)};}
  if(!['PGRST202','42883'].includes(String(error.code)))return {role:'blocked',why:'error: '+String(error.code||error.message||'my_role').slice(0,40)};
  return owner();
}
export async function verifyAdminRoleWhy(client){
  if(!client)return {role:'blocked',why:'error: no connection'};
  try{return await adminCheck(client);}catch(e){return {role:'blocked',why:'error: '+String(e&&e.message||'network').slice(0,40)};}
}
export async function verifyAdminRole(client){return (await verifyAdminRoleWhy(client)).role;}
export async function confirmedRow(query){const {data,error}=await query.select('*').maybeSingle();if(error||!data)throw error||new Error('Write denied or row no longer exists');return data;}
export function validPositive(n){return Number.isSafeInteger(Number(n))&&Number(n)>0&&Number(n)<=2147483647;}
export function validBusinessDate(d,today){return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2026-05-06'&&d<=today&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;}
// Idempotent insert: an ambiguous network retry with the same key returns the
// original confirmed row, never a second ledger entry. Changed payload conflicts.
export async function insertLedgerRow(client,table,body,key){
  if(!key)throw new Error('Missing entry key');
  const {data,error}=await client.from(table).insert({...body,entry_key_v149a:key}).select('*').maybeSingle();
  if(!error&&data)return data;
  if(error?.code!=='23505')throw error||new Error('Write not confirmed');
  const {data:old,error:readError}=await client.from(table).select('*').eq('entry_key_v149a',key).maybeSingle();if(readError||!old)throw readError||new Error('Existing entry cannot be verified');
  const same=(a,b)=>typeof a==='object'&&a!==null&&typeof b==='object'&&b!==null?Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>same(a[k],b[k])):String(a)===String(b);
  if(!Object.keys(body).every(k=>same(old[k],body[k])))throw new Error('Existing entry differs; review the ledger before retrying');
  return old;
}
export function retryKey(map,body){const sig=JSON.stringify(body);if(!map.has(sig))map.set(sig,crypto.randomUUID());return {sig,key:map.get(sig)};}
