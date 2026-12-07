// Opening hours (Dar es Salaam, UTC+3 all year, no daylight saving): 12:00 – 23:00
export const OPEN_H = 12, CLOSE_H = 23, TZ_OFFSET_H = 3;

// now = Date (or ms). Returns { open, secsLeft, target (Date of next open/close), pct (0-100 of the open period used) }
export function bizStatus(now = Date.now()) {
  const ms = +now;
  const s = Math.floor(((ms / 1000) + TZ_OFFSET_H * 3600) % 86400); // seconds since midnight, Dar time
  const o = OPEN_H * 3600, c = CLOSE_H * 3600;
  const open = s >= o && s < c;
  const secsLeft = open ? c - s : (s < o ? o - s : 86400 - s + o);
  const pct = open ? Math.round(((s - o) / (c - o)) * 100) : 0;
  return { open, secsLeft, target: new Date(ms + secsLeft * 1000), pct };
}

export function hms(secs) {
  const v = Math.max(0, Math.floor(secs));
  const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), x = v % 60;
  const p = n => String(n).padStart(2, "0");
  return p(h) + ":" + p(m) + ":" + p(x);
}
