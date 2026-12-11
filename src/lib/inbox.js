// ============================================================
//  KIKASHA CHA MAUZO — helpers (no screen code here, so it can be tested alone)
//  1) turn a handwritten note's lines into menu items (matchLine)
//  2) page total check
//  3) shrink a phone photo before sending (compressImage)
// ============================================================

const STOP = new Set(["na", "ya", "wa", "la", "ni", "kwa", "za", "cha", "vya", "a", "the", "of", "and", "pc", "pcs", "moja"]);
const SIZE = new Set(["ndogo", "kubwa", "kubwg", "lite", "large", "lemon", "lager"]);

export const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Spellings staff really use → the spelling the menu uses
const FIX = {
  gian: "gin", gen: "gin", jin: "gin", kenyagi: "konyagi", makongoro: "kongoro", kongoro: "kongoro", makange: "makange", konyaji: "konyagi", konyagy: "konyagi", "k-vant": "kvant", kvant: "kvant",
  pepsi: "pepsi", coca: "coca", coka: "coca", cola: "coca", koka: "coca",
  kilimanjaro: "kilimanjaro", kilimanjaru: "kilimanjaro", kilimanjalo: "kilimanjaro", kili: "kilimanjaro",
  serengeti: "serengeti", serengeti_: "serengeti", castle: "castle", kasri: "castle", safari: "safari", safar: "safari",
  mboga: "mboga", mbogamboga: "mboga", maharagwe: "maharage", chapatti: "chapati", chapat: "chapati", chapa: "chapati",
  wali: "wali", ugali: "ugali", samaki: "samaki", nyama: "nyama", kuku: "kuku",
  lita: "lita", utu: "lite", lute: "lite", litte: "lite", lete: "lite",
};

function tokens(s) {
  return norm(s).split(" ").filter(Boolean).map((t) => FIX[t] || t);
}

// 1 edit apart (insert / delete / replace) for tokens of 5+ letters
function near(a, b) {
  if (a === b) return true;
  if (a.length === 4 && b.length === 4) { let d = 0, ok = true; for (let i = 0; i < 4; i++) if (a[i] !== b[i]) { d++; if (!("aeiou".includes(a[i]) && "aeiou".includes(b[i])) || i === 0) ok = false; } return d === 1 && ok; }
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1 || (a.length < 5 && a[0] !== b[0])) return false;
  let i = 0, j = 0, miss = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++miss > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return miss + (a.length - i) + (b.length - j) <= 1;
}
const same = (a, b) => a === b || near(a, b) || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));

// Is the note line a toti (shot)? "konyagi toti", "tot konyagi", "toti K-vant"
export function stripToti(name) {
  const t = tokens(name);
  const hasTot = t.some((x) => x === "toti" || x === "tot" || x === "totti");
  return { isTot: hasTot, text: t.filter((x) => x !== "toti" && x !== "tot" && x !== "totti").join(" ") };
}

// "(Deliver)", "delivery", "dine in" written next to a name = how it was sold, not part of the item name
export function splitQual(name) {
  let svc = "";
  const clean = String(name || "").replace(/\(([^)]*)\)/g, (_, inner) => {
    const t = norm(inner);
    if (/^(deliver|delivery|deli)/.test(t)) { svc = "delivery"; return " "; }
    if (/^(pickup|pick up|kuchukua|take ?away)/.test(t)) { svc = "pickup"; return " "; }
    if (/^(dine|kula hapa|hapa)/.test(t)) { svc = "dinein"; return " "; }
    return " " + inner + " ";
  }).replace(/\s+/g, " ").trim();
  return { name: clean, svc };
}

// score every menu item against a handwritten name; best first
function scoreAll(text, items, price) {
  const a = [...new Set(tokens(text).filter((t) => !STOP.has(t) && t.length >= 3))];
  if (!a.length) return [];
  const out = [];
  for (const it of items) {
    const b = [...new Set(tokens((it.sw || "") + " " + (it.en || "")).filter((t) => !STOP.has(t) && t.length >= 3))];
    const bs = tokens(it.sw || "").filter((t) => !STOP.has(t) && t.length >= 3);
    if (!b.length) continue;
    let hit = 0;
    for (const t of a) if (b.some((u) => same(t, u))) hit++;
    const sa = a.filter((t) => t === "ndogo" || t === "kubwa" || t === "kubwg").map((t) => (t === "kubwg" ? "kubwa" : t));
    const sb = b.filter((t) => t === "ndogo" || t === "kubwa");
    const sizeBad = sa.length && sb.length && !sa.some((t) => sb.includes(t));
    const cover = hit / a.length;
    const extra = bs.length ? Math.min(1, hit / bs.length) : 0;
    let score = cover * 0.75 + extra * 0.25;
    if (sizeBad) score -= 0.35;
    if (price && hit > 0 && (it.prices || [it.price]).some((x) => Number(x) === Number(price))) score += 0.12;   // the written price agrees with the menu price
    if (hit > 0 && score > 0) out.push({ item: it, score });
  }
  return out.sort((x, y) => y.score - x.score);
}

// The few most likely items for a written name (for one-tap buttons)
export function suggest(rawName, items, aliases = {}, n = 4, price = 0) {
  const { name } = splitQual(rawName);
  const { text } = stripToti(name);
  const list = scoreAll(text, items, price).filter((x) => x.score >= 0.2).slice(0, n).map((x) => x.item);
  const al = aliases[norm(rawName)] || aliases[norm(name)];
  const pre = al ? items.find((x) => x.id === al) : null;
  return pre ? [pre, ...list.filter((x) => x.id !== pre.id)].slice(0, n) : list;
}

// items: [{id, sw, en, section, price, tot, sectionName}]
// aliases: { "wali nyama": "plate-wali" }
// returns { item|null, score, serve: "bottle"|"tot", why: "alias"|"name"|"guess"|"none" }
export function matchLine(rawName, items, aliases = {}, price = 0) {
  const q = splitQual(rawName);
  const { isTot, text } = stripToti(q.name);
  const key = norm(rawName), key2 = norm(q.name);
  const serveOf = (item) => (isTot && item && Number(item.tot) !== 0 && /pombe|gin|spirit|konyagi|vodka|whisky|brandy/i.test((item.sectionName || "") + " " + (item.sw || "") + " " + (item.en || "")) ? "tot" : (isTot ? "tot" : "bottle"));
  const al = aliases[key] || aliases[key2];
  if (al) {
    const it = items.find((x) => x.id === al);
    if (it) return { item: it, score: 1, serve: serveOf(it), why: "alias" };
  }
  const ranked = scoreAll(text, items, price);
  const best = ranked[0];
  if (!best || best.score < 0.45) return { item: null, score: best ? best.score : 0, serve: isTot ? "tot" : "bottle", why: "none" };
  // two different items tie for the top spot: we are only guessing
  const tie = ranked[1] && ranked[1].score >= best.score - 0.02;
  return { item: best.item, score: best.score, serve: serveOf(best.item), why: best.score >= 0.8 && !tie ? "name" : "guess" };
}

// Turn what the reader returned into review rows the owner can fix
export function buildReview(read, items, aliases = {}, getPrice = (it) => it.price || 0) {
  const lines = (Array.isArray(read && read.lines) ? read.lines : []).map((l, i) => {
    const qty = toNum(l.qty);
    const unitW = toNum(l.unit_price) || (toNum(l.qty) && toNum(l.amount) ? Math.round(toNum(l.amount) / toNum(l.qty)) : 0);
    const m = matchLine(l.name, items, aliases, unitW);
    const q = splitQual(l.name);
    const sugg = suggest(l.name, items, aliases, 4, unitW).filter((x) => !m.item || x.id !== m.item.id).map((x) => x.id);
    const menuPrice = m.item ? (m.serve === "tot" && Number(m.item.tot) > 0 ? Number(m.item.tot) : getPrice(m.item)) : 0;
    const unit = toNum(l.unit_price) || (qty && toNum(l.amount) ? Math.round(toNum(l.amount) / qty) : menuPrice);
    const amount = toNum(l.amount) || Math.round(qty * unit);
    return {
      k: i, svc: q.svc, sugg, raw: String(l.name || "").trim(), qty: qty || 1, unit, amount, section: l.section || "",
      itemId: m.item ? m.item.id : "", serve: m.serve, score: m.score, why: m.why, menuPrice,
      off: m.item && menuPrice && unit && menuPrice !== unit,
      mathBad: qty && unit && toNum(l.amount) && Math.abs(qty * unit - toNum(l.amount)) > Math.max(5, unit * 0.02),
    };
  });
  const spending = (Array.isArray(read && read.spending) ? read.spending : []).map((s, i) => ({ k: i, desc: String(s.desc || "").trim(), amount: toNum(s.amount), cat: guessCostCat(s.desc) })).filter((s) => s.desc || s.amount);
  return { date: read && read.date || "", lines, spending, writtenTotal: toNum(read && read.written_total), lipa: toNum(read && read.lipa), mkononi: toNum(read && read.mkononi), notes: String(read && read.notes || "") };
}

export function toNum(v) {
  if (v == null || v === "") return 0;
  if (typeof v === "number") return isFinite(v) ? v : 0;
  const s = String(v).replace(/½/g, ".5").replace(/[, ]/g, "");
  if (/^\d+\/\d+$/.test(s)) { const [a, b] = s.split("/").map(Number); return b ? a / b : 0; }
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
}

export function guessCostCat(desc) {
  const d = norm(desc);
  if (/sukari|sabuni|unga|mafuta|nyama|mboga|nyanya|vitunguu|chumvi|mchele|samaki|kuku|mayai|maziwa|chai|hamira|ndizi|viazi/.test(d)) return "ingredients";
  if (/gesi|mkaa|kuni|gas/.test(d)) return "gas";
  if (/usafi|ufagio|jiki|dawa|mop/.test(d)) return "other";
  return "other";
}

export const sumLines = (lines) => lines.reduce((a, l) => a + Math.round((Number(l.qty) || 0) * (Number(l.unit) || 0)), 0);

// Shrink a phone photo so it uploads fast on mobile data (about 150–400 KB). Returns a data URL.
export async function compressImage(file, maxSide = 2200, quality = 0.8) {
  const bmp = await (typeof createImageBitmap === "function" ? createImageBitmap(file).catch(() => null) : null);
  let w, h, draw;
  if (bmp) { w = bmp.width; h = bmp.height; draw = (ctx, cw, ch) => ctx.drawImage(bmp, 0, 0, cw, ch); }
  else {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    w = img.naturalWidth; h = img.naturalHeight; draw = (ctx, cw, ch) => ctx.drawImage(img, 0, 0, cw, ch);
  }
  const sc = Math.min(1, maxSide / Math.max(w, h));
  const cw = Math.round(w * sc), ch = Math.round(h * sc);
  const c = document.createElement("canvas");
  c.width = cw; c.height = ch;
  draw(c.getContext("2d"), cw, ch);
  return c.toDataURL("image/jpeg", quality);
}

// Stock the restaurant BOUGHT (manunuzi): drinks go to the bulk drink categories the reports already use
export function guessBulkCat(name) {
  const d = norm(name);
  if (/konyagi|k vant|kvant|smart|gin|vodka|whisky|whiskey|brandy|rum|valeur|chubby|amarula|pombe kali|spirit/.test(d)) return "bulk_spirits";
  if (/serengeti|castle|safari|kilimanjaro|tusker|heineken|windhoek|bia|lager|lite|kubwa|crate/.test(d)) return "bulk_beer";
  if (/soda|maji|coca|pepsi|fanta|sprite|malta|juice|mazoezi|energy|azam|mirinda|novida/.test(d)) return "bulk_cold_drinks";
  if (/mchele|unga|mafuta|sukari|nyama|samaki|kuku|mboga|nyanya|vitunguu|chumvi|maharage|mayai|viazi|ndizi|ngano/.test(d)) return "bulk_ingredients";
  return "bulk_other";
}
export function buildPurchases(read) {
  const rows = (Array.isArray(read && read.purchases) ? read.purchases : []).map((l, i) => {
    const qty = toNum(l.qty) || 1;
    const amount = toNum(l.amount) || Math.round(qty * toNum(l.unit_price));
    const unit = toNum(l.unit_price) || (qty ? Math.round(amount / qty) : 0);
    return { k: i, raw: String(l.name || "").trim(), qty, unit, amount: Math.round(qty * unit) || amount, cat: guessBulkCat(l.name), mathBad: !!(toNum(l.amount) && toNum(l.unit_price) && Math.abs(qty * toNum(l.unit_price) - toNum(l.amount)) > Math.max(5, toNum(l.unit_price) * 0.02)) };
  });
  const spending = (Array.isArray(read && read.spending) ? read.spending : []).map((s, i) => ({ k: i, desc: String(s.desc || "").trim(), amount: toNum(s.amount), cat: guessCostCat(s.desc) })).filter((x) => x.desc || x.amount);
  return { purchases: rows, spending, writtenTotal: toNum(read && read.written_total), notes: String(read && read.notes || "") };
}
export const sumPurchases = (rows) => rows.reduce((a, l) => a + Math.round((Number(l.qty) || 0) * (Number(l.unit) || 0)), 0);
