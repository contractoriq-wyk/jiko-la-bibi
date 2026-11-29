import { createElement, Fragment, useEffect, useRef } from "react";

// Drop-in replacement. The parent owns home-page and modal visibility.
const FIRST_RUN = 5000;
const RUN_EVERY = 30000;
const CROSS_MS = 7500;
const TRAIL_MS = 1050;
const ASSET = `${import.meta.env.BASE_URL || "/"}mshauri-gallop.webp`;
const COLORS = ["#FFD66B", "#71D9FF", "#FFFFFF"];
let nextDirection = 1;

export default function Mascot({ goMenu }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false, timer = 0, raf = 0, running = false;
    let asset = null, ready = false, failed = false, generation = 0;
    let stars = [], sprite = null, direction = 1;
    let start = 0, lastEmit = 0;

    function stop() {
      running = false;
      cancelAnimationFrame(raf);
      host.style.display = "none";
      host.replaceChildren();
      stars = [];
      sprite = null;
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

    function emit(x, y, now) {
      if (stars.length >= 32) return;
      const el = document.createElement("span");
      el.textContent = Math.random() > .45 ? "✦" : "✧";
      const size = 8 + Math.random() * 11;
      Object.assign(el.style, {
        position: "absolute", left: "0", top: "0", lineHeight: "1",
        fontSize: `${size}px`, color: COLORS[Math.floor(Math.random() * COLORS.length)],
        pointerEvents: "none", userSelect: "none",
        textShadow: "0 0 2px rgba(18,47,78,.7)",
        transform: `translate3d(${x}px,${y}px,0)`, opacity: "0.95",
      });
      host.insertBefore(el, sprite);
      stars.push({ el, x, y, born: now, vx: -direction * (12 + Math.random()*28), vy: -12-Math.random()*25 });
    }

    function frame(now) {
      if (disposed || !running || motion.matches || document.hidden) { stop(); return; }
      const elapsed = now - start;
      const w = host.clientWidth;
      const h = host.clientHeight;
      const sw = sprite.offsetWidth;
      const sh = sprite.offsetHeight;
      const p = Math.min(elapsed / CROSS_MS, 1);
      const left = -sw - 8 + (w + 2 * sw + 16) * p;
      const x = direction === 1 ? left : w - sw - left;
      const y = h - sh - 3;
      sprite.style.transform = `translate3d(${x}px,${y}px,0) scaleX(${direction})`;
      if (elapsed < CROSS_MS && now - lastEmit >= 75) {
        lastEmit = now;
        const tailX = x + sw * (direction === 1 ? .12 : .88);
        if (tailX > 0 && tailX < w) {
          emit(tailX, y + sh * (.61 + Math.random() * .18), now);
          if (Math.random() > .5) emit(tailX, y + sh * .82, now);
        }
      }
      stars = stars.filter(s => {
        const age = now - s.born;
        const k = age / TRAIL_MS;
        if (k >= 1) { s.el.remove(); return false; }
        s.el.style.opacity = String((1-k)*.95);
        s.el.style.transform = `translate3d(${s.x+s.vx*age/1000}px,${s.y+s.vy*age/1000}px,0) rotate(${k*90}deg) scale(${1-k*.45})`;
        return true;
      });
      if (elapsed >= CROSS_MS + TRAIL_MS) { stop(); return; }
      raf = requestAnimationFrame(frame);
    }

    async function run(ticket) {
      if (disposed || motion.matches || document.hidden || running || failed) return;
      try {
        if (!await load() || disposed || ticket !== generation || motion.matches || document.hidden || running) return;
        sprite = asset.image;
        sprite.alt = "";
        sprite.draggable = false;
        sprite.setAttribute("aria-hidden", "true");
        Object.assign(sprite.style, {
          position: "absolute", top: "0", left: "0", width: "clamp(132px, 43vw, 220px)",
          height: "auto", display: "block", pointerEvents: "none", userSelect: "none",
          transform: "translate3d(-1000px,0,0)",
        });
        host.appendChild(sprite);
        host.style.display = "block";
        direction = nextDirection;
        nextDirection *= -1;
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

    document.addEventListener("visibilitychange", visibilityChanged);
    if (motion.addEventListener) motion.addEventListener("change", visibilityChanged);
    else motion.addListener(visibilityChanged);
    schedule(FIRST_RUN);
    return () => {
      disposed = true;
      clearSchedule();
      stop();
      document.removeEventListener("visibilitychange", visibilityChanged);
      if (motion.removeEventListener) motion.removeEventListener("change", visibilityChanged);
      else motion.removeListener(visibilityChanged);
      if (asset) { asset.image.onload = null; asset.image.onerror = null; }
    };
  }, []);

  // NOTE: the position lives in a CSS class, NOT in the inline style. /improvements.css paints any
  // fixed div whose inline style contains the word "bottom" as the navy bottom-nav bar (that was the
  // "blue banner" bug), so the inline style must never contain it.
  const css = ".jlb-unicorn-host{position:fixed;left:0;right:0;bottom:calc(58px + env(safe-area-inset-bottom, 0px));height:clamp(110px,34vw,175px);z-index:45;pointer-events:none;overflow:hidden;background:transparent;user-select:none}";
  return createElement(Fragment, null,
    createElement("style", null, css),
    createElement("div", {
      ref: hostRef,
      className: "jlb-unicorn-host",
      "aria-hidden": true,
      style: { display: "none" },
    }));
}
