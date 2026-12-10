// Owner control of festival decorations (Msimamizi → Tovuti → Mapambo ya Sikukuu).
//   mode "auto" = by calendar (3 days before, short festivals only)
//   mode "off"  = no decorations at all
//   mode <id>   = keep that festival's decorations on until `until` (Dar es Salaam date, empty = until switched off)
// Stored in Supabase site_flags (festival_mode, festival_until). Before the SQL is run, or offline, everything stays automatic.
const KEY = "jlb-fest-cfg";
const AUTO = { mode: "auto", until: null, list: [] };

export function readCfg() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || "null");
    if (c && typeof c.mode === "string") return { mode: c.mode, until: c.until || null, list: Array.isArray(c.list) ? c.list : [] };
  } catch { /* ignore */ }
  return AUTO;
}

export async function loadFestivalCfg() {
  try {
    const mod = await import("./supabase");
    if (!mod.supabase) return readCfg();
    let q = await mod.supabase.from("site_flags").select("festival_mode,festival_until,festival_list").eq("id", "main").maybeSingle();
    if (q.error) q = await mod.supabase.from("site_flags").select("festival_mode,festival_until").eq("id", "main").maybeSingle();
    const data = q.data;
    if (q.error || !data) return readCfg();
    const cfg = { mode: data.festival_mode || "auto", until: data.festival_until || null, list: Array.isArray(data.festival_list) ? data.festival_list : [] };
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* ignore */ }
    return cfg;
  } catch {
    return readCfg();
  }
}
