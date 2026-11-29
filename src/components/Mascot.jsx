// Mshauri — a full 3D unicorn that gallops across the front store twice a minute,
// leaving a trail of stars. It never blocks taps (pointer-events: none), so the menu,
// buttons and cart always work underneath it. three.js is loaded lazily on the home page.
import { useEffect, useRef } from "react";

const RUN_EVERY_MS = 30000;   // 2 per minute
const FIRST_RUN_MS = 5000;
const CROSS_SECONDS = 7.5;
const BAND_H = 230;
const RAINBOW = [0xFF4D6D, 0xFF9F1C, 0xFFD60A, 0x52D681, 0x2EC4F1, 0x6C63FF, 0xC77DFF];
const STAR_COLORS = [0xF5B800, 0xFF5FA2, 0x2EC4F1, 0x9B6BFF, 0xFFD60A, 0xFFFFFF];

export default function Mascot() {
  const hostRef = useRef(null);

  useEffect(() => {
    let reduce = false;
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    if (reduce) return undefined;

    let dead = false, T = null, renderer = null, raf = 0, running = false, timer = 0, runCount = 0;
    let scene, camera, uni, body, legs = [], mane = [], tail = [], hornTip, stars = [], starTex;
    let W = 4.8, state = null, last = 0;

    const sizeNow = () => {
      const host = hostRef.current; if (!host || !renderer) return;
      const w = host.clientWidth || window.innerWidth, h = BAND_H;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const hh = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z; // visible height at z=0
      W = hh * camera.aspect;
    };

    const build = (THREE) => {
      T = THREE;
      const host = hostRef.current;
      const canvas = document.createElement("canvas");
      canvas.style.cssText = "width:100%;height:100%;display:block;pointer-events:none;";
      host.appendChild(canvas);
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);
      scene = new T.Scene();
      camera = new T.PerspectiveCamera(28, 1.5, 0.1, 60);
      camera.position.set(0, 1.5, 8.2);
      camera.lookAt(0, 1.5, 0);

      scene.add(new T.HemisphereLight(0xffffff, 0xffc4e4, 1.05));
      const sun = new T.DirectionalLight(0xfff0d6, 1.7); sun.position.set(3, 5, 4); scene.add(sun);
      const rim = new T.DirectionalLight(0xb5d5ff, 0.9); rim.position.set(-3, 3, -3); scene.add(rim);

      const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.0, ...o });
      const white = mat(0xF6F0FF, { emissive: 0x2a2540, roughness: 0.5 });
      const pink = mat(0xFF9EC4, { roughness: 0.6 });
      const dark = mat(0x1a1530, { roughness: 0.3 });
      const gold = mat(0xFFD34D, { roughness: 0.28, metalness: 0.65, emissive: 0x6a4300 });
      const goldDeep = mat(0xE0A400, { roughness: 0.3, metalness: 0.7, emissive: 0x4a2c00 });

      uni = new T.Group(); scene.add(uni);
      body = new T.Group(); body.position.y = 1.1; uni.add(body);
      const Y = (y) => y - 1.1;
      const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };

      // torso, chest, rump
      const torso = add(body, new T.CapsuleGeometry(0.36, 0.8, 8, 20), white, 0, 0, 0); torso.rotation.z = Math.PI / 2;
      add(body, new T.SphereGeometry(0.4, 20, 16), white, -0.5, Y(1.14), 0);
      add(body, new T.SphereGeometry(0.38, 20, 16), white, 0.5, Y(1.12), 0);
      // neck
      const neck = add(body, new T.CapsuleGeometry(0.19, 0.5, 8, 16), white, 0.8, Y(1.65), 0); neck.rotation.z = -0.6;

      // head
      const head = new T.Group(); head.position.set(1.0, Y(1.98), 0); head.rotation.z = -0.55; body.add(head);
      const skull = add(head, new T.SphereGeometry(0.24, 20, 16), white, 0.08, 0, 0); skull.scale.set(1.15, 0.92, 0.85);
      const muzzle = add(head, new T.SphereGeometry(0.16, 18, 14), white, 0.34, -0.07, 0); muzzle.scale.set(1.3, 0.85, 0.8);
      [-1, 1].forEach((s) => {
        add(head, new T.SphereGeometry(0.03, 8, 8), pink, 0.5, -0.03, s * 0.07);
        const eye = add(head, new T.SphereGeometry(0.05, 12, 12), dark, 0.18, 0.07, s * 0.17); eye.scale.set(1, 1.15, 0.7);
        add(head, new T.SphereGeometry(0.014, 8, 8), mat(0xffffff, { emissive: 0xffffff }), 0.205, 0.095, s * 0.2);
        const ear = add(head, new T.ConeGeometry(0.06, 0.2, 10), white, -0.04, 0.27, s * 0.1); ear.rotation.z = 0.2; ear.rotation.x = s * -0.2;
        add(head, new T.SphereGeometry(0.05, 10, 10), mat(0xFF8FBE, { transparent: true, opacity: 0.55 }), 0.2, -0.03, s * 0.16);
      });
      // horn (gold, spiral rings)
      const horn = new T.Group(); horn.position.set(0.14, 0.2, 0); horn.rotation.z = 0.1; head.add(horn);
      add(horn, new T.ConeGeometry(0.07, 0.72, 14), gold, 0, 0.36, 0);
      for (let i = 0; i < 6; i++) { const r = 0.062 - i * 0.009; const ring = add(horn, new T.TorusGeometry(Math.max(r, 0.012), 0.012, 6, 14), goldDeep, 0, 0.09 + i * 0.1, 0); ring.rotation.x = Math.PI / 2 + 0.35; }
      hornTip = new T.Group(); hornTip.position.set(0, 0.74, 0); horn.add(hornTip);
      // forelock
      [0, 1].forEach((i) => add(head, new T.SphereGeometry(0.075 - i * 0.015, 10, 10), mat(RAINBOW[(i * 3 + 2) % 7], { roughness: 0.5 }), 0.12 - i * 0.03, 0.21 - i * 0.07, 0));

      // legs (hip -> knee -> hoof)
      const mkLeg = (x, z, off) => {
        const hip = new T.Group(); hip.position.set(x, Y(1.0), z); body.add(hip);
        add(hip, new T.CapsuleGeometry(0.095, 0.38, 6, 12), white, 0, -0.25, 0);
        const knee = new T.Group(); knee.position.y = -0.5; hip.add(knee);
        add(knee, new T.CapsuleGeometry(0.068, 0.3, 6, 12), white, 0, -0.24, 0);
        add(knee, new T.CylinderGeometry(0.078, 0.095, 0.1, 12), gold, 0, -0.47, 0);
        legs.push({ hip, knee, off, front: x > 0 });
      };
      mkLeg(0.5, 0.2, 0); mkLeg(0.5, -0.2, 0.55); mkLeg(-0.55, 0.2, Math.PI); mkLeg(-0.55, -0.2, Math.PI + 0.55);

      // rainbow mane along the neck
      for (let i = 0; i < 10; i++) {
        const m = add(body, new T.SphereGeometry(0.115 - i * 0.006, 12, 10), mat(RAINBOW[i % 7], { roughness: 0.45 }));
        mane.push(m);
      }
      // rainbow tail
      for (let i = 0; i < 11; i++) {
        const m = add(body, new T.SphereGeometry(0.14 - i * 0.006, 12, 10), mat(RAINBOW[(10 - i) % 7], { roughness: 0.45 }));
        tail.push(m);
      }

      // star texture
      const c = document.createElement("canvas"); c.width = c.height = 64;
      const g = c.getContext("2d");
      const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30); grad.addColorStop(0, "rgba(255,255,255,.9)"); grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.strokeStyle = "rgba(60,30,90,.55)"; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 22, a = -Math.PI / 2 + (i * Math.PI) / 5; g[i ? "lineTo" : "moveTo"](32 + r * Math.cos(a), 32 + r * Math.sin(a)); }
      g.closePath(); g.fill(); g.stroke();
      starTex = new T.CanvasTexture(c); starTex.colorSpace = T.SRGBColorSpace;
      for (let i = 0; i < 70; i++) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: starTex, color: STAR_COLORS[i % STAR_COLORS.length], transparent: true, depthWrite: false }));
        sp.visible = false; scene.add(sp); stars.push({ sp, life: 0, max: 1, vx: 0, vy: 0, spin: 0, sz: 0.2 });
      }
      sizeNow();
    };

    const emit = (x, y, z, big) => {
      const s = stars.find((q) => q.life <= 0); if (!s) return;
      s.life = s.max = 1.0 + Math.random() * 0.9; s.sz = (big ? 0.3 : 0.2) + Math.random() * 0.16;
      s.vx = (Math.random() - 0.5) * 0.5 - state.dir * 0.35; s.vy = 0.15 + Math.random() * 0.55; s.spin = (Math.random() - 0.5) * 6;
      s.sp.position.set(x + (Math.random() - 0.5) * 0.15, y, z + (Math.random() - 0.5) * 0.3); s.sp.material.rotation = Math.random() * 6;
      s.sp.material.color.setHex(STAR_COLORS[(Math.random() * STAR_COLORS.length) | 0]); s.sp.visible = true;
    };

    const frame = (now) => {
      if (dead || !running) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      const s = state; s.t += dt;
      const p = Math.min(s.t / CROSS_SECONDS, 1);
      const span = W + 3.4;
      const x = s.dir * (-span / 2 + span * p);
      const ph = s.t * 9.5;

      // optional leap
      let jump = 0;
      if (s.t > s.jumpAt && s.t < s.jumpAt + 0.95) { const u = (s.t - s.jumpAt) / 0.95; jump = Math.sin(Math.PI * u); }
      uni.position.set(x, jump * 0.85, 0);
      uni.rotation.y = (s.dir > 0 ? -0.38 : Math.PI + 0.38) + Math.sin(s.t * 1.7) * 0.07;
      body.position.y = 1.1 + Math.abs(Math.sin(ph)) * 0.07;
      body.rotation.z = Math.sin(ph * 2) * 0.03 - jump * 0.22;
      legs.forEach((l) => {
        const a = ph + l.off;
        const tuck = jump * 0.9;
        l.hip.rotation.z = (l.front ? 1 : 1) * (0.72 * Math.sin(a)) * (1 - jump * 0.5) + (l.front ? 0.5 : -0.4) * jump;
        l.knee.rotation.z = -0.95 * Math.max(0, Math.cos(a)) - tuck * (l.front ? 1.0 : 0.7);
      });
      const tt = s.t;
      mane.forEach((m, i) => {
        const f = i / (mane.length - 1);
        const bx = 0.58 + (1.02 - 0.58) * (1 - f) - 0.16, by = 1.35 + (2.02 - 1.35) * (1 - f) + 0.1;
        const w = Math.sin(tt * 8 - i * 0.7);
        m.position.set(bx - f * 0.0 - 0.04 - Math.abs(w) * 0.05 * (0.4 + f), by - 1.1 + Math.cos(tt * 7 - i * 0.7) * 0.04, (i % 2 ? 1 : -1) * 0.06 + w * 0.03);
      });
      tail.forEach((m, i) => {
        const f = i / (tail.length - 1);
        m.position.set(-0.9 - i * 0.115, 1.38 - 1.1 - i * 0.085 + Math.sin(tt * 8 - i * 0.6) * 0.09 * f, Math.sin(tt * 5.5 - i * 0.5) * 0.12 * f);
      });

      // star trail
      s.acc += dt;
      while (s.acc > 0.035) {
        s.acc -= 0.035;
        const tp = tail[tail.length - 1].getWorldPosition(new T.Vector3());
        emit(tp.x, tp.y, tp.z, true);
        if (Math.random() < 0.5) { const h = hornTip.getWorldPosition(new T.Vector3()); emit(h.x, h.y, h.z, false); }
        const lg = legs[(Math.random() * 4) | 0].knee.getWorldPosition(new T.Vector3()); if (Math.random() < 0.45) emit(lg.x, Math.max(lg.y - 0.3, 0.1), lg.z, false);
      }
      stars.forEach((q) => {
        if (q.life <= 0) return;
        q.life -= dt; if (q.life <= 0) { q.sp.visible = false; return; }
        const k = q.life / q.max;
        q.sp.position.x += q.vx * dt; q.sp.position.y += q.vy * dt; q.vy -= 0.25 * dt;
        q.sp.material.rotation += q.spin * dt;
        const tw = 0.75 + 0.25 * Math.sin((q.life + q.sz * 9) * 22);
        const sc = q.sz * (0.35 + 0.65 * Math.sin(Math.min(1, k * 1.4) * Math.PI / 2 + 0.01)) * tw;
        q.sp.scale.set(sc, sc, 1); q.sp.material.opacity = Math.min(1, k * 1.8);
      });

      renderer.render(scene, camera);
      if (p >= 1 && stars.every((q) => q.life <= 0)) stop();
    };

    const stop = () => {
      running = false; cancelAnimationFrame(raf);
      const host = hostRef.current; if (host) host.style.display = "none";
      stars.forEach((q) => { q.life = 0; q.sp.visible = false; });
    };

    const run = () => {
      if (dead || running || !T) return;
      const host = hostRef.current; if (!host) return;
      host.style.display = "block"; sizeNow();
      runCount += 1;
      state = { t: 0, dir: runCount % 2 ? 1 : -1, acc: 0, jumpAt: 2.6 + Math.random() * 2.2 };
      running = true; last = performance.now(); raf = requestAnimationFrame(frame);
    };

    const schedule = (ms) => {
      timer = window.setTimeout(() => {
        if (dead) return;
        if (!document.hidden) run();
        schedule(RUN_EVERY_MS);
      }, ms);
    };

    const onNow = () => run();
    const onResize = () => { if (renderer) sizeNow(); };
    window.addEventListener("jlb-unicorn", onNow);
    window.addEventListener("resize", onResize);

    import("../vendor/three-lite.js").then((THREE) => {
      if (dead) return;
      try { build(THREE); } catch (e) { return; }   // no WebGL → quietly skip, site is unaffected
      schedule(FIRST_RUN_MS);
    }).catch(() => {});

    return () => {
      dead = true; clearTimeout(timer); cancelAnimationFrame(raf);
      window.removeEventListener("jlb-unicorn", onNow);
      window.removeEventListener("resize", onResize);
      try {
        stars.forEach((q) => q.sp.material.dispose());
        if (starTex) starTex.dispose();
        if (scene) scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); });
        if (renderer) { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); }
        const host = hostRef.current; if (host) host.innerHTML = "";
      } catch (e) {}
    };
  }, []);

  return (
    <div ref={hostRef} aria-hidden="true" style={{
      display: "none", position: "fixed", left: 0, right: 0, bottom: "calc(58px + env(safe-area-inset-bottom, 0px))",
      height: BAND_H, zIndex: 45, pointerEvents: "none",
      filter: "drop-shadow(0 0 1px rgba(11,31,69,.85)) drop-shadow(0 4px 5px rgba(11,31,69,.28))",
    }} />
  );
}
