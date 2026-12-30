import { LOCAL_ZONE, localFee } from "./storefrontActions";
// ============================================================
//  DELIVERY — fixed-fee zones paid by the customer to a boda rider.
//  Settings live in Supabase site_flags (edited in Msimamizi → Tovuti).
//  If the SQL has not been run (or the network fails) delivery still works
//  the old way: the customer types an address and the fee is agreed by phone.
// ============================================================
const DEFAULTS = { on: true, zones: [], riders: [], note: "", localFee:1000, ready: false };
let cache = null, cacheAt=0;

export async function loadDelivery() {
  if (cache && Date.now()-cacheAt<30000) return cache;
  try {
    const mod = await import("./supabase");
    const supabase = mod.supabase;
    if (!supabase) return DEFAULTS;
    let { data, error } = await supabase
      .from("site_flags").select("delivery_on,delivery_zones,delivery_note,local_delivery_fee").eq("id", "main").maybeSingle();
    if(error){({data,error}=await supabase.from("site_flags").select("delivery_on,delivery_zones,delivery_note").eq("id","main").maybeSingle());}
    if(error||!data)return DEFAULTS;
    cacheAt=Date.now();
    cache = {
      on: data.delivery_on !== false,
      zones: [{name:LOCAL_ZONE,fee:localFee(data.local_delivery_fee)},...cleanZones(data.delivery_zones).filter(z=>z.name!==LOCAL_ZONE)],
      localFee:localFee(data.local_delivery_fee),
      riders: [],
      note: data.delivery_note || "",
      ready: true,
    };
    return cache;
  } catch (e) {
    return DEFAULTS;
  }
}

export function cleanZones(z) {
  if (!Array.isArray(z)) return [];
  return z
    .map((x) => ({ name: String((x && x.name) || "").trim().slice(0, 60), fee: Math.max(0, Math.round(Number(x && x.fee) || 0)) }))
    .filter((x) => x.name)
    .slice(0, 12);
}

// Notes text saved with the order, so Msimamizi can read it back without a database change.
export function deliveryNote(zone, fee, address) {
  const p = [];
  if (zone) p.push("Zone: " + zone);
  if (zone) p.push("Fee: " + (Number(fee) || 0));
  if (address) p.push("Address: " + address);
  return p.join(" · ");
}

export function parseDelivery(notes) {
  const n = String(notes || "");
  const m = (k) => { const r = n.match(new RegExp(k + ":\\s*([^·]+)")); return r ? r[1].trim() : ""; };
  return { zone: m("Zone"), fee: Number(m("Fee")) || 0, address: m("Address") };
}
