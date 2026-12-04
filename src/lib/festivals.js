// Festival calendar for the Mshauri unicorn. Uses the visitor's own calendar date.
// Moveable lunar/lunisolar dates are approximate (moon sighting can shift them by a day).
const D = (y, m, d) => Date.UTC(y, m - 1, d);
const DAY = 86400000;

// [year, month, day, lengthInDays]
const CNY = [[2026, 2, 17, 3], [2027, 2, 6, 3], [2028, 1, 26, 3], [2029, 2, 13, 3]];
const RAMADAN = [[2026, 2, 18, 30], [2027, 2, 8, 30], [2028, 1, 28, 29], [2029, 1, 16, 30]];
const EID_FITR = [[2026, 3, 20, 3], [2027, 3, 9, 3], [2028, 2, 26, 3], [2029, 2, 14, 3]];
const EID_ADHA = [[2026, 5, 27, 3], [2027, 5, 16, 3], [2028, 5, 5, 3], [2029, 4, 24, 3]];
const DIWALI = [[2026, 11, 8, 2], [2027, 10, 29, 2], [2028, 10, 17, 2], [2029, 11, 5, 2]];
const HANUKKAH = [[2026, 12, 4, 8], [2027, 12, 25, 8], [2028, 12, 13, 8], [2029, 12, 2, 8]];

function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return D(y, mo, da);
}
// nth weekday (0=Sun) of a month; n=-1 means last
function nth(y, m, wd, n) {
  if (n > 0) {
    const first = new Date(D(y, m, 1)).getUTCDay();
    return D(y, m, 1 + ((wd - first + 7) % 7) + (n - 1) * 7);
  }
  const last = new Date(D(y, m + 1, 0)).getUTCDate();
  const lw = new Date(D(y, m, last)).getUTCDay();
  return D(y, m, last - ((lw - wd + 7) % 7));
}
const inTable = (tbl, y, t) => tbl.some(([ty, m, d, len]) => ty === y || ty === y - 1 ? (t >= D(ty, m, d) && t < D(ty, m, d) + len * DAY) : false);

// id, English name, Swahili/English greetings, head item, trail emoji, trail colours, matcher(y,m,d,t)
const F = (id, name, sw, en, hat, trail, colors, test) => ({ id, name, sw, en, hat, trail, colors, test });
const md = (m, d) => (y, mm, dd) => mm === m && dd === d;
const range = (m1, d1, m2, d2) => (y, m, d, t) => t >= D(y, m1, d1) && t <= D(y, m2, d2);

export const FESTIVALS = [
  F("newyear", "New Year", "Heri ya Mwaka Mpya! 🎆", "Happy New Year! 🎆", "🎩", ["🎆", "🎉", "✨"], ["#FFD66B", "#FFFFFF", "#71D9FF"], (y, m, d) => (m === 12 && d === 31) || (m === 1 && d === 1)),
  F("mlk", "MLK Day", "Siku ya Dkt. King ✊🏿", "MLK Day ✊🏿", "✊🏿", ["✦", "🕊️"], ["#FFFFFF", "#FFD66B"], (y, m, d, t) => t === nth(y, 1, 1, 3)),
  F("zanzibar", "Zanzibar Revolution Day", "Mapinduzi Matukufu! 🇹🇿", "Zanzibar Revolution Day 🇹🇿", "🇹🇿", ["✦", "🌴"], ["#1EB53A", "#FCD116", "#00A3DD"], md(1, 12)),
  F("valentine", "Valentine's Day", "Siku ya Wapendanao! 💖", "Happy Valentine's Day! 💖", "💘", ["💖", "💗", "✦"], ["#FF7BAC", "#FFFFFF"], md(2, 14)),
  F("womens", "Women's Day", "Siku ya Wanawake! 🌸", "Happy Women's Day! 🌸", "🌸", ["🌸", "💜", "✦"], ["#C77DFF", "#FFFFFF"], md(3, 8)),
  F("stpat", "St Patrick's Day", "Siku ya St Patrick! 🍀", "Happy St Patrick's Day! 🍀", "🍀", ["🍀", "✦"], ["#3BB54A", "#FFD66B"], md(3, 17)),
  F("easter", "Easter", "Heri ya Pasaka! 🐣", "Happy Easter! 🐣", "🐰", ["🐣", "🥚", "🌷"], ["#FFD66B", "#FF9ECD", "#9EE493"], (y, m, d, t) => t === easter(y)),
  F("karume", "Karume Day", "Siku ya Karume 🇹🇿", "Karume Day 🇹🇿", "🇹🇿", ["✦", "🌴"], ["#1EB53A", "#FCD116", "#00A3DD"], md(4, 7)),
  F("earth", "Earth Day", "Siku ya Dunia! 🌍", "Happy Earth Day! 🌍", "🌍", ["🌿", "🍃", "✦"], ["#3BB54A", "#71D9FF"], md(4, 22)),
  F("union", "Union Day", "Siku ya Muungano! 🇹🇿", "Union Day 🇹🇿", "🇹🇿", ["✦", "🇹🇿"], ["#1EB53A", "#FCD116", "#00A3DD"], md(4, 26)),
  F("workers", "Workers' Day", "Siku ya Wafanyakazi! 🛠️", "Happy Workers' Day! 🛠️", "🛠️", ["✦", "👏"], ["#FFD66B", "#71D9FF"], md(5, 1)),
  F("mothers", "Mother's Day", "Heri ya Siku ya Mama! 💐", "Happy Mother's Day! 💐", "💐", ["💐", "🌷", "💖"], ["#FF9ECD", "#FFFFFF"], (y, m, d, t) => t === nth(y, 5, 0, 2)),
  F("memorial", "Memorial Day", "Siku ya Kumbukumbu 🇺🇸", "Memorial Day 🇺🇸", "🇺🇸", ["✦", "⭐"], ["#FF5C5C", "#FFFFFF", "#6FA8FF"], (y, m, d, t) => t === nth(y, 5, 1, -1)),
  F("environment", "World Environment Day", "Siku ya Mazingira! 🌱", "World Environment Day 🌱", "🌱", ["🌱", "🍃", "✦"], ["#3BB54A", "#71D9FF"], md(6, 5)),
  F("juneteenth", "Juneteenth", "Juneteenth ✊🏿", "Happy Juneteenth ✊🏿", "✊🏿", ["✦", "⭐"], ["#FF5C5C", "#FFD66B", "#1EB53A"], md(6, 19)),
  F("fathers", "Father's Day", "Heri ya Siku ya Baba! 👔", "Happy Father's Day! 👔", "👔", ["⭐", "✦"], ["#71D9FF", "#FFD66B"], (y, m, d, t) => t === nth(y, 6, 0, 3)),
  F("july4", "4th of July", "Heri ya Julai 4! 🎆", "Happy 4th of July! 🎆", "🇺🇸", ["🎆", "⭐", "✦"], ["#FF5C5C", "#FFFFFF", "#6FA8FF"], md(7, 4)),
  F("sabasaba", "Saba Saba", "Heri ya Saba Saba! 🇹🇿", "Saba Saba Day 🇹🇿", "🇹🇿", ["✦", "🇹🇿"], ["#1EB53A", "#FCD116", "#00A3DD"], md(7, 7)),
  F("nanenane", "Nane Nane", "Heri ya Nane Nane! 🌾", "Nane Nane (Farmers' Day) 🌾", "🌾", ["🌾", "🌽", "✦"], ["#FFD66B", "#3BB54A"], md(8, 8)),
  F("labor", "Labor Day", "Heri ya Labor Day! 🛠️", "Happy Labor Day! 🛠️", "🛠️", ["✦", "⭐"], ["#FF5C5C", "#FFFFFF", "#6FA8FF"], (y, m, d, t) => t === nth(y, 9, 1, 1)),
  F("nyerere", "Nyerere Day", "Siku ya Nyerere 🇹🇿", "Nyerere Day 🇹🇿", "🇹🇿", ["✦", "🇹🇿"], ["#1EB53A", "#FCD116", "#00A3DD"], md(10, 14)),
  F("halloween", "Halloween", "Heri ya Halloween! 🎃", "Happy Halloween! 🎃", "🎃", ["🎃", "🦇", "👻"], ["#FF9F40", "#C77DFF", "#FFFFFF"], range(10, 29, 10, 31)),
  F("veterans", "Veterans Day", "Siku ya Maveterani 🇺🇸", "Veterans Day 🇺🇸", "🇺🇸", ["✦", "⭐"], ["#FF5C5C", "#FFFFFF", "#6FA8FF"], md(11, 11)),
  F("thanksgiving", "Thanksgiving", "Heri ya Shukrani! 🦃", "Happy Thanksgiving! 🦃", "🦃", ["🍂", "🍁", "🌽"], ["#FF9F40", "#C97B3E", "#FFD66B"], (y, m, d, t) => t === nth(y, 11, 4, 4)),
  F("uhuru", "Independence Day (Tanzania)", "Heri ya Uhuru! 🇹🇿", "Tanzania Independence Day 🇹🇿", "🇹🇿", ["✦", "🇹🇿", "🎉"], ["#1EB53A", "#FCD116", "#00A3DD"], md(12, 9)),
  F("hanukkah", "Hanukkah", "Hanukkah Njema! 🕎", "Happy Hanukkah! 🕎", "🕎", ["✦", "🕎", "⭐"], ["#6FA8FF", "#FFFFFF"], (y, m, d, t) => inTable(HANUKKAH, y, t)),
  F("christmas", "Christmas", "Heri ya Krismasi! 🎄", "Merry Christmas! 🎄", "🎄", ["❄️", "🎄", "✦"], ["#FF5C5C", "#FFFFFF", "#3BB54A"], range(12, 21, 12, 25)),
  F("kwanzaa", "Kwanzaa", "Heri ya Kwanzaa! 🕯️", "Happy Kwanzaa! 🕯️", "🕯️", ["✦", "🕯️"], ["#FF5C5C", "#1EB53A", "#FFFFFF"], range(12, 26, 12, 30)),
  F("eid", "Eid", "Eid Mubarak! 🌙", "Eid Mubarak! 🌙", "🌙", ["🌙", "⭐", "✦"], ["#FFD66B", "#FFFFFF"], (y, m, d, t) => inTable(EID_FITR, y, t) || inTable(EID_ADHA, y, t)),
  F("diwali", "Diwali", "Diwali Njema! 🪔", "Happy Diwali! 🪔", "🪔", ["🪔", "✨", "🎆"], ["#FF9F40", "#FFD66B"], (y, m, d, t) => inTable(DIWALI, y, t)),
  F("cny", "Lunar New Year", "Heri ya Mwaka Mpya wa Kichina! 🧧", "Happy Lunar New Year! 🧧", "🧧", ["🧧", "🏮", "✦"], ["#FF5C5C", "#FFD66B"], (y, m, d, t) => inTable(CNY, y, t)),
  F("ramadan", "Ramadan", "Ramadhani Kareem! 🌙", "Ramadan Kareem! 🌙", "🌙", ["🌙", "⭐", "✦"], ["#FFD66B", "#FFFFFF"], (y, m, d, t) => inTable(RAMADAN, y, t)),
  F("blackhistory", "Black History Month", "Mwezi wa Historia ya Weusi ✊🏿", "Black History Month ✊🏿", "✊🏿", ["✦", "⭐"], ["#FF5C5C", "#FFD66B", "#1EB53A"], (y, m) => m === 2),
];

export function festivalFor(date = new Date()) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  const t = D(y, m, d);
  for (const f of FESTIVALS) { try { if (f.test(y, m, d, t)) return f; } catch { /* skip */ } }
  return null;
}
export const festivalById = id => FESTIVALS.find(f => f.id === id) || null;
