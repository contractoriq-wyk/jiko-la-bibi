// Presenter Mode privacy: shows people as "First L." (first name + last initial) anywhere on screen.
// Works by rewriting visible text, so every Msimamizi tab is covered without touching each one.
// Original text is remembered and put back the moment Presenter Mode is switched off.
export function shortName(n) {
  const p = String(n || "").trim().split(/\s+/).filter(Boolean);
  if (p.length < 2) return p[0] || "";
  return p[0] + " " + p[p.length - 1].charAt(0).toUpperCase() + ".";
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function startNameMask(names, root = document.body) {
  const uniq = [...new Set((names || []).map((n) => String(n || "").trim()).filter((n) => /\S\s+\S/.test(n)))].sort((a, b) => b.length - a.length);
  if (!uniq.length || !root) return () => {};
  const map = new Map(uniq.map((n) => [n.toLowerCase(), shortName(n)]));
  const re = new RegExp(uniq.map((n) => esc(n).replace(/\s+/g, "\\s+")).join("|"), "gi");
  const orig = new WeakMap();
  const touched = new Set();
  const maskNode = (tn) => {
    const cur = tn.nodeValue;
    if (!cur) return;
    re.lastIndex = 0;
    if (!re.test(cur)) return;
    re.lastIndex = 0;
    const next = cur.replace(re, (m) => map.get(m.replace(/\s+/g, " ").toLowerCase()) || m);
    if (next !== cur) { if (!orig.has(tn)) orig.set(tn, cur); touched.add(tn); tn.nodeValue = next; }
  };
  const walk = (el) => {
    if (!el) return;
    if (el.nodeType === 3) { maskNode(el); return; }
    if (el.nodeType !== 1) return;
    const tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA" || tag === "INPUT") return;
    for (let c = el.firstChild; c; c = c.nextSibling) walk(c);
  };
  let busy = false;
  const mo = new MutationObserver((muts) => {
    if (busy) return;
    busy = true;
    try { muts.forEach((m) => { if (m.type === "characterData") maskNode(m.target); else m.addedNodes.forEach(walk); }); } finally { busy = false; }
  });
  walk(root);
  mo.observe(root, { childList: true, subtree: true, characterData: true });
  return () => {
    mo.disconnect();
    touched.forEach((tn) => { const o = orig.get(tn); if (o != null && tn.isConnected) tn.nodeValue = o; });
  };
}
