import { createElement, Fragment, useEffect, useRef } from "react";
import { festivalById, decorList } from "../lib/festivals";
import { readCfg } from "../lib/festivalCfg";

// The parent owns home-page and modal visibility.
// Mshauri runs, zooms, moonwalks, hops or dances, in either direction.
// Tanzanian days and world festivals: a banner above him, mane colours of the event, themed trail.
// The look starts 7 days before the event (banner counts the days) and ends after its last day.
const FIRST_RUN = 5000;
const RUN_EVERY = 30000;
const TRAIL_MS = 1050;
const ASSET = `${import.meta.env.BASE_URL || "/"}mshauri-gallop.webp`;
const COLORS = ["#FFD66B", "#71D9FF", "#FFFFFF"];
const MOVES = {
  gallop:   { ms: 12500 },
  zoom:     { ms: 8000 },
  moonwalk: { ms: 15000 },
  hop:      { ms: 13000 },
  dance:    { ms: 15000 },
};
const MOVE_KEYS = Object.keys(MOVES);
const smooth = k => k * k * (3 - 2 * k);
let lastMove = "";

// Blue mane in the artwork sits at about hue 205. Turn the event colours into hue-rotate targets.
function hueOf(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < .12) return null; // white / grey: no hue
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = Math.round(h * 60); return h < 0 ? h + 360 : h;
}
function maneHues(colors) {
  const hs = colors.map(hueOf).filter(h => h !== null).map(h => ((h - 205 + 540) % 360) - 180);
  return hs.length ? hs : null;
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// Preview helpers for the owner:  ?festival=christmas  ?move=dance  (both optional)
function previewParams() {
  try {
    const q = new URLSearchParams(window.location.search);
    return { festival: q.get("festival"), move: q.get("move") };
  } catch { return {}; }
}

export default function Mascot({ onTap }) {
  const hostRef = useRef(null);
  const tapRef = useRef(onTap);
  tapRef.current = onTap;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false, timer = 0, raf = 0, running = false;
    let asset = null, ready = false, failed = false, generation = 0;
    let stars = [], actor = null, sprite = null, bubble = null;
    let hues = null, direction = 1, move = "gallop", dur = 7500, uc = .5, fest = null, glyphs = null, colors = COLORS;
    let start = 0, lastEmit = 0, lastU = 0;

    function stop() {
      running = false;
      cancelAnimationFrame(raf);
      host.style.display = "none";
      host.replaceChildren();
      stars = [];
      actor = sprite = bubble = null;
    }

    function clearSchedule() {
      clearTimeout(timer);
      timer = 0;
      generation++;
    }

    function load() {
      if (ready) return Promise.resolve(true);
      if (failed) return Promise.resolve(false);
      if (asset) return asset.promise;
      const image = new Image();
      image.decoding = "async";
      const promise = new Promise(resolve => {
        image.onload = () => {
          ready = image.naturalWidth > 0;
          failed = !ready;
          resolve(ready);
        };
        image.onerror = () => { failed = true; resolve(false); };
      });
      asset = { image, promise };
      image.src = ASSET;
      return promise;
    }

    function emit(x, y, now, vx, vy) {
      if (stars.length >= 34) return;
      const el = document.createElement("span");
      el.textContent = pick(glyphs);
      const size = 9 + Math.random() * 11;
      Object.assign(el.style, {
        position: "absolute", left: "0", top: "0", lineHeight: "1",
        fontSize: `${size}px`, color: pick(colors),
        pointerEvents: "none", userSelect: "none",
        textShadow: "0 0 2px rgba(18,47,78,.7)",
        transform: `translate3d(${x}px,${y}px,0)`, opacity: "0.95",
      });
      host.insertBefore(el, actor);
      stars.push({ el, x, y, born: now, vx, vy });
    }

    // Returns where Mshauri is along his path (u: 0..1), how high he hops, tilt, and which way he faces.
    function pose(p, elapsed) {
      let u = p, lift = 0, rot = 0, face = 1;
      if (move === "zoom") { u = smooth(p) * .35 + p * .65; }
      else if (move === "moonwalk") { face = -1; lift = Math.sin(elapsed / 230) * 2; }
      else if (move === "hop") { lift = Math.abs(Math.sin(Math.PI * p * 6)) * 34; rot = -Math.cos(Math.PI * p * 6) * 5; }
      else if (move === "dance") {
        if (p < .22) u = smooth(p / .22) * uc;
        else if (p < .78) {
          u = uc;
          const t = elapsed - dur * .22;
          lift = Math.abs(Math.sin(t / 240)) * 22;
          rot = Math.sin(t / 480) * 10;
          face = Math.sin(t / 1100 * Math.PI) >= 0 ? 1 : -1;
        } else u = uc + (1 - uc) * smooth((p - .78) / .22);
      }
      return { u, lift, rot, face };
    }

    function frame(now) {
      if (disposed || !running || motion.matches || document.hidden) { stop(); return; }
      const elapsed = now - start;
      const w = host.clientWidth;
      const h = host.clientHeight;
      const sw = actor.offsetWidth;
      const sh = actor.offsetHeight;
      const p = Math.min(elapsed / dur, 1);
      const o = pose(p, elapsed);
      const track = -sw - 8 + (w + 2 * sw + 16) * o.u;
      const x = direction === 1 ? track : w - sw - track;
      const face = direction * o.face;
      const y = h - sh - 3 - o.lift;
      actor.style.transform = `translate3d(${x}px,${y}px,0) rotate(${o.rot * direction}deg)`;
      sprite.style.transform = `scaleX(${face})`;
      if (hues) {
        // the mane drifts through the event colours
        const seg = elapsed / 1600, i = Math.floor(seg) % hues.length, j = (i + 1) % hues.length;
        const k = smooth(seg - Math.floor(seg));
        let dlt = hues[j] - hues[i]; if (dlt > 180) dlt -= 360; if (dlt < -180) dlt += 360;
        sprite.style.filter = `hue-rotate(${Math.round(hues[i] + dlt * k)}deg) saturate(1.15)`;
      }
      const moving = Math.abs(o.u - lastU) > 0.0004;
      lastU = o.u;
      if (p < 1 && now - lastEmit >= (move === "dance" && !moving ? 110 : 75)) {
        lastEmit = now;
        if (move === "dance" && !moving) {
          // sparkle burst around the dancer
          const sx = x + sw * (.15 + Math.random() * .7), sy = y + sh * (.1 + Math.random() * .6);
          if (sx > 0 && sx < w) emit(sx, sy, now, (Math.random() - .5) * 60, -18 - Math.random() * 40);
        } else {
          const back = o.face * direction === 1 ? (direction === 1 ? .12 : .88) : (direction === 1 ? .88 : .12);
          const tailX = x + sw * back;
          if (tailX > 0 && tailX < w) {
            const vx = -direction * (12 + Math.random() * 28);
            emit(tailX, y + sh * (.61 + Math.random() * .18), now, vx, -12 - Math.random() * 25);
            if (Math.random() > .5) emit(tailX, y + sh * .82, now, vx, -10 - Math.random() * 20);
          }
        }
      }
      stars = stars.filter(s => {
        const age = now - s.born;
        const k = age / TRAIL_MS;
        if (k >= 1) { s.el.remove(); return false; }
        s.el.style.opacity = String((1 - k) * .95);
        s.el.style.transform = `translate3d(${s.x + s.vx * age / 1000}px,${s.y + s.vy * age / 1000}px,0) rotate(${k * 90}deg) scale(${1 - k * .45})`;
        return true;
      });
      if (elapsed >= dur + TRAIL_MS) { stop(); return; }
      raf = requestAnimationFrame(frame);
    }

    async function run(ticket, forced) {
      if (disposed || motion.matches || document.hidden || running || failed) return;
      try {
        if (!await load() || disposed || ticket !== generation || motion.matches || document.hidden || running) return;
        const pv = { ...previewParams(), ...(forced || {}) };
        fest = pv.festival === "none" ? null : (pv.festival ? festivalById(pv.festival, Number(pv.days) || 0) : (decorList(readCfg())[0] || null));
        hues = fest ? maneHues(fest.colors) : null;
        glyphs = fest ? ["✦", "✧", ...fest.trail, ...fest.trail] : ["✦", "✧", "✦"];
        colors = fest ? fest.colors : COLORS;
        move = MOVES[pv.move] ? pv.move : pick(MOVE_KEYS.filter(k => k !== lastMove));
        lastMove = move;
        dur = MOVES[move].ms;
        uc = .3 + Math.random() * .4;
        direction = Math.random() < .5 ? 1 : -1;

        actor = document.createElement("div");
        Object.assign(actor.style, {
          position: "absolute", top: "0", left: "0", width: "clamp(112px, 33vw, 175px)",
          pointerEvents: "auto", cursor: "pointer", userSelect: "none", transformOrigin: "50% 90%",
          transform: "translate3d(-1000px,0,0)", willChange: "transform", touchAction: "manipulation",
        });
        // Tap Mshauri -> offers / rewards page
        actor.addEventListener("click", () => { if (tapRef.current) tapRef.current(); });
        sprite = asset.image;
        sprite.alt = "";
        sprite.draggable = false;
        sprite.setAttribute("aria-hidden", "true");
        Object.assign(sprite.style, {
          position: "static", top: "", left: "", width: "100%", height: "auto", display: "block",
          pointerEvents: "none", userSelect: "none", transform: `scaleX(${direction})`, filter: "none",
        });
        actor.appendChild(sprite);
        bubble = null; lastU = 0;
        host.appendChild(actor);
        host.style.display = "block";
                if (fest) {
          bubble = document.createElement("div");
          const en = Math.random() < .35;
          bubble.textContent = fest.onDay || fest.season
            ? `${fest.hat} ${en ? fest.greetEn : fest.greetSw}`
            : (en ? `${fest.en} in ${fest.daysLeft} day${fest.daysLeft > 1 ? "s" : ""}` : `${fest.sw}: siku ${fest.daysLeft}`);
          const c = fest.colors, band = c.length > 1 ? `linear-gradient(90deg,${c.join(",")})` : c[0];
          Object.assign(bubble.style, {
            position: "absolute", left: "50%", top: "-24px", transform: "translateX(-50%)",
            whiteSpace: "nowrap", font: "800 11px/1 system-ui, sans-serif", color: "#122F4E",
            background: `linear-gradient(#fff,#fff) padding-box, ${band} border-box`,
            border: "2.5px solid transparent", borderRadius: "6px",
            padding: "3px 9px", boxShadow: "0 2px 6px rgba(0,0,0,.3)", pointerEvents: "none",
          });
          actor.appendChild(bubble);
        }
        running = true;
        start = performance.now();
        lastEmit = 0;
        raf = requestAnimationFrame(frame);
      } catch { stop(); }
    }

    function schedule(delay) {
      clearSchedule();
      if (disposed || motion.matches || document.hidden || failed) return;
      timer = window.setTimeout(() => {
        // Schedule first; run's ticket belongs to the new schedule generation.
        schedule(RUN_EVERY);
        void run(generation);
      }, delay);
    }

    function visibilityChanged() {
      clearSchedule();
      stop();
      if (!motion.matches && !document.hidden) schedule(FIRST_RUN);
    }

    // Owner preview: window.dispatchEvent(new CustomEvent("jlb-unicorn",{detail:{festival:"christmas",move:"dance"}}))
    function manual(e) { stop(); void run(generation, e && e.detail); }

    document.addEventListener("visibilitychange", visibilityChanged);
    window.addEventListener("jlb-unicorn", manual);
    if (motion.addEventListener) motion.addEventListener("change", visibilityChanged);
    else motion.addListener(visibilityChanged);
    schedule(previewParams().festival || previewParams().move ? 1500 : FIRST_RUN);
    return () => {
      disposed = true;
      clearSchedule();
      stop();
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.removeEventListener("jlb-unicorn", manual);
      if (motion.removeEventListener) motion.removeEventListener("change", visibilityChanged);
      else motion.removeListener(visibilityChanged);
      if (asset) { asset.image.onload = null; asset.image.onerror = null; }
    };
  }, []);

  // NOTE: the position lives in a CSS class, NOT in the inline style. /improvements.css paints any
  // fixed div whose inline style contains the word "bottom" as the navy bottom-nav bar (that was the
  // "blue banner" bug), so the inline style must never contain it.
  const css = ".jlb-unicorn-host{position:fixed;left:0;right:0;bottom:calc(58px + env(safe-area-inset-bottom, 0px));height:clamp(136px,calc(34vw + 26px),201px);z-index:45;pointer-events:none;overflow:hidden;background:transparent;user-select:none}";
  return createElement(Fragment, null,
    createElement("style", null, css),
    createElement("div", {
      ref: hostRef,
      className: "jlb-unicorn-host",
      "aria-hidden": true,
      style: { display: "none" },
    }));
}
