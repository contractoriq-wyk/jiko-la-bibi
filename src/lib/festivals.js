// Festival calendar for the Mshauri unicorn: Tanzania first, then world festivals.
// Curated list (no US-only holidays). Each event shows for the 7 days BEFORE it and through its last day,
// then the next event takes over, or he goes back to normal.
// Moveable lunar / lunisolar dates are approximate (moon sighting can shift them by a day).
const D = (y, m, d) => Date.UTC(y, m - 1, d);
const DAY = 86400000;
export const LEAD_DAYS = 7;

function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return D(y, mo, da);
}

// Moveable dates [year, month, day] of the first day.
const T = {
  cny:      [[2026, 2, 17], [2027, 2, 6], [2028, 1, 26], [2029, 2, 13]],
  ramadan:  [[2026, 2, 18], [2027, 2, 8], [2028, 1, 28], [2029, 1, 16]],
  eidFitr:  [[2026, 3, 20], [2027, 3, 9], [2028, 2, 26], [2029, 2, 14]],
  eidAdha:  [[2026, 5, 27], [2027, 5, 16], [2028, 5, 5], [2029, 4, 24]],
  maulid:   [[2026, 8, 25], [2027, 8, 14], [2028, 8, 3], [2029, 7, 24]],
  diwali:   [[2026, 11, 8], [2027, 10, 29], [2028, 10, 17], [2029, 11, 5]],
  hanukkah: [[2026, 12, 4], [2027, 12, 25], [2028, 12, 13], [2029, 12, 2]],
};
const fromTable = (key) => y => (T[key].find(r => r[0] === y) || null) && D(...T[key].find(r => r[0] === y));

const TZ = ["#1EB53A", "#FCD116", "#00A3DD"];
// priority 2 = Tanzanian public holiday / main festival (wins over world events), 1 = world festival
// start(y) -> UTC day number; days = how many days it lasts
const E = (id, pr, days, start, hat, sw, en, greetSw, greetEn, colors, trail) =>
  ({ id, priority: pr, days, start, sw, en, greetSw, greetEn, colors, trail, hat });
const fixed = (m, d) => y => D(y, m, d);

export const FESTIVALS = [
  E("newyear", 2, 1, fixed(1, 1), "🎆", "Mwaka Mpya", "New Year", "Heri ya Mwaka Mpya!", "Happy New Year!", ["#FFD66B", "#FFFFFF", "#71D9FF"], ["🎆", "🎉", "✨"]),
  E("zanzibar", 2, 1, fixed(1, 12), "🇹🇿", "Mapinduzi ya Zanzibar", "Zanzibar Revolution Day", "Heri ya Mapinduzi!", "Zanzibar Revolution Day", TZ, ["🌴", "✦"]),
  E("valentine", 1, 1, fixed(2, 14), "💖", "Siku ya Wapendanao", "Valentine's Day", "Siku ya Wapendanao!", "Happy Valentine's Day!", ["#FF7BAC", "#FF5C5C", "#FFFFFF"], ["💖", "💗", "✦"]),
  E("cny", 1, 3, y => fromTable("cny")(y), "🧧", "Mwaka Mpya wa Kichina", "Lunar New Year", "Heri ya Mwaka Mpya wa Kichina!", "Happy Lunar New Year!", ["#FF5C5C", "#FFD66B"], ["🧧", "🏮", "✦"]),
  E("ramadan", 1, 30, y => fromTable("ramadan")(y), "🌙", "Ramadhani", "Ramadan", "Ramadhani Kareem!", "Ramadan Kareem!", ["#FFD66B", "#9EE493", "#FFFFFF"], ["🌙", "⭐", "✦"]),
  E("womens", 1, 1, fixed(3, 8), "🌸", "Siku ya Wanawake", "Women's Day", "Siku ya Wanawake Duniani!", "Happy Women's Day!", ["#C77DFF", "#FF9ECD", "#FFFFFF"], ["🌸", "💜", "✦"]),
  E("eidfitr", 2, 3, y => fromTable("eidFitr")(y), "🌙", "Idd el Fitr", "Eid al-Fitr", "Idd Mubarak!", "Eid Mubarak!", ["#FFD66B", "#3BB54A", "#FFFFFF"], ["🌙", "⭐", "✦"]),
  E("karume", 2, 1, fixed(4, 7), "🇹🇿", "Siku ya Karume", "Karume Day", "Heri ya Siku ya Karume!", "Karume Day", TZ, ["🌴", "✦"]),
  E("easter", 2, 4, y => easter(y) - 2 * DAY, "🐣", "Pasaka", "Easter", "Heri ya Pasaka!", "Happy Easter!", ["#FFD66B", "#FF9ECD", "#9EE493"], ["🐣", "🌷", "✦"]),
  E("earth", 1, 1, fixed(4, 22), "🌍", "Siku ya Dunia", "Earth Day", "Siku ya Dunia!", "Happy Earth Day!", ["#3BB54A", "#00A3DD"], ["🌿", "🍃", "✦"]),
  E("union", 2, 1, fixed(4, 26), "🇹🇿", "Siku ya Muungano", "Union Day", "Heri ya Muungano!", "Union Day", TZ, ["🇹🇿", "✦"]),
  E("workers", 2, 1, fixed(5, 1), "🛠️", "Siku ya Wafanyakazi", "Workers' Day", "Heri ya Siku ya Wafanyakazi!", "Happy Workers' Day!", ["#FFD66B", "#00A3DD"], ["🛠️", "👏", "✦"]),
  E("africa", 1, 1, fixed(5, 25), "🌍", "Siku ya Afrika", "Africa Day", "Heri ya Siku ya Afrika!", "Happy Africa Day!", ["#1EB53A", "#FCD116", "#FF5C5C"], ["🌍", "✦"]),
  E("eidadha", 2, 3, y => fromTable("eidAdha")(y), "🌙", "Idd el Hajj", "Eid al-Adha", "Idd el Hajj Njema!", "Eid al-Adha Mubarak!", ["#FFD66B", "#3BB54A", "#FFFFFF"], ["🌙", "⭐", "✦"]),
  E("environment", 1, 1, fixed(6, 5), "🌱", "Siku ya Mazingira", "World Environment Day", "Siku ya Mazingira Duniani!", "World Environment Day", ["#3BB54A", "#00A3DD"], ["🌱", "🍃", "✦"]),
  E("sabasaba", 2, 1, fixed(7, 7), "🇹🇿", "Saba Saba · Siku ya Kiswahili", "Saba Saba · Kiswahili Day", "Heri ya Saba Saba!", "Saba Saba · Kiswahili Day", TZ, ["🇹🇿", "✦"]),
  E("nanenane", 2, 1, fixed(8, 8), "🌾", "Nane Nane", "Nane Nane", "Heri ya Nane Nane!", "Nane Nane (Farmers' Day)", ["#FCD116", "#1EB53A"], ["🌾", "🌽", "✦"]),
  E("maulid", 2, 1, y => fromTable("maulid")(y), "🌙", "Maulid", "Maulid", "Maulid Njema!", "Happy Maulid!", ["#3BB54A", "#FFFFFF", "#FFD66B"], ["🌙", "✦"]),
  E("nyerere", 2, 1, fixed(10, 14), "🇹🇿", "Siku ya Nyerere", "Nyerere Day", "Siku ya Mwalimu Nyerere!", "Nyerere Day", TZ, ["🇹🇿", "✦"]),
  E("diwali", 1, 2, y => fromTable("diwali")(y), "🪔", "Diwali", "Diwali", "Diwali Njema!", "Happy Diwali!", ["#FF9F40", "#FFD66B", "#FF5C5C"], ["🪔", "✨", "🎆"]),
  E("uhuru", 2, 1, fixed(12, 9), "🇹🇿", "Siku ya Uhuru", "Independence Day", "Heri ya Uhuru!", "Tanzania Independence Day", TZ, ["🇹🇿", "🎉", "✦"]),
  E("hanukkah", 1, 8, y => fromTable("hanukkah")(y), "🕎", "Hanukkah", "Hanukkah", "Hanukkah Njema!", "Happy Hanukkah!", ["#00A3DD", "#FFFFFF"], ["🕎", "⭐", "✦"]),
  E("christmas", 2, 2, fixed(12, 25), "🎄", "Krismasi", "Christmas", "Heri ya Krismasi!", "Merry Christmas!", ["#FF5C5C", "#3BB54A", "#FFFFFF"], ["❄️", "🎄", "✦"]),
];

// Which event is on stage on a given day? Returns {...event, daysLeft, onDay, endsAt} or null (normal unicorn).
// Window = `lead` days before the first day through the last day. Higher priority wins, then the soonest.
// opts.maxDays skips long events (used for discounts, so a month-long Ramadan never runs a month-long offer).
// Today's calendar date in Dar es Salaam (the business day), as a local-midnight Date. Every festival check uses this, never the phone's own date.
export function darToday() {
  try {
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-").map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  } catch { return new Date(); }
}

export function darISO() {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
  catch { return new Date().toISOString().slice(0, 10); }
}

export function festivalFor(date = darToday(), opts = {}) {
  const lead = opts.lead == null ? LEAD_DAYS : opts.lead;
  const y = date.getFullYear();
  const today = D(y, date.getMonth() + 1, date.getDate());
  let best = null;
  for (const f of FESTIVALS) {
    if (opts.maxDays && f.days > opts.maxDays) continue;
    for (const yy of [y, y + 1]) {
      let s; try { s = f.start(yy); } catch { s = null; }
      if (!s) continue;
      const e = s + (f.days - 1) * DAY;
      if (today < s - lead * DAY || today > e) continue;
      const onDay = today >= s;
      const cand = { ...f, onDay, daysLeft: onDay ? 0 : Math.round((s - today) / DAY), endsAt: e, _s: s };
      if (!best || cand.priority > best.priority || (cand.priority === best.priority && cand._s < best._s)) best = cand;
    }
  }
  return best;
}

// Festival discount window: 72 hours (3 days) before the event through its last day, short events only.
export const OFFER_LEAD_DAYS = 3;
export const OFFER_MAX_DAYS = 4;
export const offerFor = (date = darToday()) => festivalFor(date, { lead: OFFER_LEAD_DAYS, maxDays: OFFER_MAX_DAYS });

// The next (or current) discount window, for the owner's screen: {f, from, to} as UTC day numbers.
export function nextOffer(date = darToday()) {
  const base = D(date.getFullYear(), date.getMonth() + 1, date.getDate());
  for (let i = 0; i < 400; i++) {
    const t = base + i * DAY, d = new Date(t);
    const f = offerFor(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    if (f) return { f, from: t, to: f.endsAt, now: i === 0 };
  }
  return null;
}
export const fmtDay = (t, lang = "sw") => new Date(t).toLocaleDateString(lang === "sw" ? "sw-TZ" : "en-US", { day: "numeric", month: "short", timeZone: "UTC" });
// Owner preview: ?festival=uhuru shows it as "on the day"; ?festival=uhuru&days=5 shows the countdown.
// Real timing of a festival, for ones the owner switched on by hand: happening today, coming within a month, or just "season" (already past / far away)
export function festivalNow(id) {
  const f = FESTIVALS.find(x => x.id === id);
  if (!f) return null;
  const d = darToday();
  const y = d.getFullYear();
  const today = D(y, d.getMonth() + 1, d.getDate());
  let upcoming = null;
  for (const yy of [y - 1, y, y + 1]) {
    let st; try { st = f.start(yy); } catch { st = null; }
    if (!st) continue;
    const e = st + (f.days - 1) * DAY;
    if (today >= st && today <= e) return { ...f, onDay: true, daysLeft: 0 };
    if (st > today && (upcoming === null || st < upcoming)) upcoming = st;
  }
  const left = upcoming === null ? null : Math.round((upcoming - today) / DAY);
  if (left !== null && left <= 30) return { ...f, onDay: false, daysLeft: left };
  return { ...f, onDay: false, daysLeft: 0, season: true };
}

export function festivalById(id, daysLeft = 0) {
  const f = FESTIVALS.find(x => x.id === id);
  return f ? { ...f, onDay: !daysLeft, daysLeft } : null;
}

// Festivals the customer site decorates right now: those the owner switched on (until their date) plus whatever the calendar says (3 days before).
export function decorList(cfg) {
  const c = cfg || { mode: "auto" };
  if (c.mode === "off") return [];
  const out = [];
  const today = darISO();
  let list = Array.isArray(c.list) ? c.list : [];
  if (c.mode && c.mode !== "auto" && c.mode !== "on") list = [{ id: c.mode, until: c.until || null }, ...list]; // older single-festival setting
  if (c.mode !== "auto") {
    for (const it of list) {
      if (!it || !it.id || (it.until && today > it.until) || out.some(x => x.id === it.id)) continue;
      const f = festivalNow(it.id);
      if (f) out.push({ ...f, forced: true });
    }
  }
  const a = offerFor();
  if (a && !out.some(x => x.id === a.id)) out.push(a);
  return out.slice(0, 3);
}
export const decorFor = (cfg) => decorList(cfg)[0] || null;
