import {verifyAdminRole} from "./adminIntegrity";
export const amount151d=v=>typeof v==="string"&&/^\d{1,10}$/.test(v.trim())&&Number(v)<=1000000000?Number(v):null;
const number=v=>v===null||v===undefined||String(v).trim()===""||!Number.isFinite(Number(v))?null:Number(v);
export function receiptComparison(source,cash,digital){
  const c=amount151d(cash),d=amount151d(digital),gross=number(source?.gross),sc=number(source?.cash),sd=number(source?.digital);
  const validGross=gross!==null&&number(source?.invalid_count)===0&&number(source?.sales_count)!==null;
  const validSplit=number(source?.split_count)===1&&sc!==null&&sd!==null&&sc>=0&&sd>=0;
  const actual=c===null||d===null?null:c+d;
  const cashDiff=validSplit&&c!==null?c-sc:null,digitalDiff=validSplit&&d!==null?d-sd:null,totalDiff=validGross&&actual!==null?actual-gross:null;
  const status=actual===null?"incomplete":!validGross||!validSplit||!(number(source?.sales_count)>0)?"review":cashDiff===0&&digitalDiff===0&&totalDiff===0?"match":"difference";
  return {actual,cashDiff,digitalDiff,totalDiff,gross:validGross?gross:null,cash:validSplit?sc:null,digital:validSplit?sd:null,status};
}
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
export const sameSnapshot=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
async function owner(client,check){if(!client||await check(client)!=="owner")throw Error("Owner permission not verified");}
export async function readReview(client,kind,key=null,check=verifyAdminRole){await owner(client,check);const {data,error}=await client.rpc("ops_read_v151d",{p_kind:kind,p_key:key});if(error||!Array.isArray(data)||data.some(r=>r.kind!==kind||(key!==null&&r.record_key!==key)||!Number.isInteger(r.revision)||!r.payload))throw error||Error("Records unavailable");return data;}
export async function readPaymentSource(client,day,check=verifyAdminRole){await owner(client,check);const {data,error}=await client.rpc("ops_payment_source_v151d",{p_day:day});if(error||!data||!Object.hasOwn(data,"sales_count")||!Object.hasOwn(data,"split_count"))throw error||Error("Source unavailable");return data;}
export async function saveReview(client,kind,key,revision,payload,source=null,check=verifyAdminRole){await owner(client,check);const {data,error}=await client.rpc("ops_save_v151d",{p_kind:kind,p_key:key,p_revision:revision,p_payload:payload,p_source:source});if(error||!data||data.kind!==kind||data.record_key!==key||data.revision!==revision+1||!sameSnapshot(data.payload,payload)||!sameSnapshot(data.source,source))throw error||Error("Save not confirmed; reload before retrying");return data;}
