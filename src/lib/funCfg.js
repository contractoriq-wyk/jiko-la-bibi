// Which Burudani features are switched on. Stored in site_flags.fun_cfg (jsonb) and edited in Msimamizi → Burudani.
// Missing column / offline / no row = everything on, so nothing disappears by accident.
import { useEffect, useState } from "react";

export const FUN_DEFAULT = { tab: true, dj: true, sports: true, other: true, kids: true, banner: true, wakala: true };
let cache = null, inflight = null;
const subs = new Set();
const merge = (v) => ({ ...FUN_DEFAULT, ...(v && typeof v === "object" ? Object.fromEntries(Object.keys(FUN_DEFAULT).filter((k) => typeof v[k] === "boolean").map((k) => [k, v[k]])) : {}) });

export function setFunCfg(v) { cache = merge(v); subs.forEach((f) => f(cache)); }

async function load() {
  if (!inflight) {
    inflight = (async () => {
      try {
        const { supabase } = await import("./supabase");
        if (!supabase) return FUN_DEFAULT;
        const { data, error } = await supabase.from("site_flags").select("fun_cfg").eq("id", "main").maybeSingle();
        return error || !data ? FUN_DEFAULT : merge(data.fun_cfg);
      } catch (e) { return FUN_DEFAULT; }
    })().then((c) => { cache = c; inflight = null; subs.forEach((f) => f(c)); return c; });
  }
  return inflight;
}

export function useFunCfg() {
  const [c, setC] = useState(cache || FUN_DEFAULT);
  useEffect(() => {
    subs.add(setC);
    if (!cache) load();
    return () => { subs.delete(setC); };
  }, []);
  return c;
}
