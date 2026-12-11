/* Punguza picha / Crop photo — shared by /mauzo (staff) and Msimamizi > Kikasha.
   JLBCrop.open(file) -> Promise<dataURL | null>   (null = cancelled)
   The person drags a box around the page only; the part inside is sharpened/enlarged and returned as a JPEG. */
(function () {
  if (window.JLBCrop) return;
  function el(tag, css, html) { var d = document.createElement(tag); if (css) d.style.cssText = css; if (html) d.innerHTML = html; return d; }
  function open(file, opt) {
    opt = opt || {};
    var maxSide = opt.maxSide || 2200, quality = opt.quality || 0.85;
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("img")); };
      img.onload = function () { build(img); };
      img.src = url;
      function build(src) {
        var W = src.naturalWidth, H = src.naturalHeight;
        var r = { x: 0.03, y: 0.03, w: 0.94, h: 0.94 };
        var ov = el("div", "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:#0B1F45;display:flex;flex-direction:column;font-family:Arial,sans-serif;color:#fff");
        ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Punguza picha / Crop photo");
        var head = el("div", "padding:10px 14px;font-size:15px;line-height:1.35", "<b>Zunguka ukurasa tu</b> — buruta pembe za dhahabu.<br><span style=\"opacity:.9;font-size:13px\">Drag the gold corners so only the page is inside, then tap Soma.</span>");
        var stage = el("div", "flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:6px;touch-action:none;overflow:hidden");
        var box = el("div", "position:relative;line-height:0;touch-action:none;overflow:hidden");
        var im = el("img", "display:block;max-width:calc(100vw - 12px);max-height:calc(100vh - 200px);user-select:none;-webkit-user-select:none;pointer-events:none");
        im.src = src.src; im.alt = "Picha ya ukurasa"; im.draggable = false;
        var rect = el("div", "position:absolute;border:2px solid #D4AF37;box-shadow:0 0 0 9999px rgba(0,0,0,.6);box-sizing:border-box;cursor:move;touch-action:none");
        var corners = ["nw", "ne", "sw", "se"].map(function (k) {
          var h = el("div", "position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;touch-action:none;display:flex;align-items:center;justify-content:center");
          h.appendChild(el("div", "width:20px;height:20px;border-radius:50%;background:#D4AF37;border:2px solid #fff"));
          h.dataset.k = k; rect.appendChild(h); return h;
        });
        box.appendChild(im); box.appendChild(rect); stage.appendChild(box);
        var foot = el("div", "display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:#0a1a3a");
        function btn(txt, bg, fn) { var b = el("button", "flex:1;padding:15px 8px;border:0;border-radius:12px;font-size:15px;font-weight:800;color:#fff;background:" + bg + ";font-family:Arial,sans-serif;cursor:pointer", txt); b.type = "button"; b.onclick = fn; return b; }
        var bAll = btn("Picha nzima<br><span style=\"font-weight:400;font-size:11px\">Whole photo</span>", "#667085", function () { done(true); });
        var bCut = btn("✂ Soma<br><span style=\"font-weight:400;font-size:11px\">Read this part</span>", "#0F766E", function () { done(false); });
        var bNo = btn("Ghairi", "#B42318", function () { close(null); });
        bNo.style.flex = "0 0 78px";
        foot.appendChild(bAll); foot.appendChild(bCut); foot.appendChild(bNo);
        ov.appendChild(head); ov.appendChild(stage); ov.appendChild(foot);
        document.body.appendChild(ov);

        function layout() {
          var w = im.clientWidth, h = im.clientHeight;
          rect.style.left = r.x * w + "px"; rect.style.top = r.y * h + "px"; rect.style.width = r.w * w + "px"; rect.style.height = r.h * h + "px";
          corners.forEach(function (c) { var k = c.dataset.k; c.style.left = (k.indexOf("e") >= 0 ? "100%" : "0%"); c.style.top = (k.indexOf("s") >= 0 ? "100%" : "0%"); });
        }
        im.onload = layout; layout(); setTimeout(layout, 60); window.addEventListener("resize", layout);
        var MIN = 0.08;
        function drag(target, mode) {
          target.addEventListener("pointerdown", function (e) {
            e.preventDefault(); e.stopPropagation();
            var w = im.clientWidth, h = im.clientHeight, sx = e.clientX, sy = e.clientY, o = { x: r.x, y: r.y, w: r.w, h: r.h };
            try { target.setPointerCapture(e.pointerId); } catch (x) {}
            function mv(ev) {
              var dx = (ev.clientX - sx) / w, dy = (ev.clientY - sy) / h, n = { x: o.x, y: o.y, w: o.w, h: o.h };
              if (mode === "move") { n.x = Math.min(1 - o.w, Math.max(0, o.x + dx)); n.y = Math.min(1 - o.h, Math.max(0, o.y + dy)); }
              else {
                if (mode.indexOf("w") >= 0) { var nx = Math.min(o.x + o.w - MIN, Math.max(0, o.x + dx)); n.w = o.x + o.w - nx; n.x = nx; }
                if (mode.indexOf("e") >= 0) { n.w = Math.min(1 - o.x, Math.max(MIN, o.w + dx)); }
                if (mode.indexOf("n") >= 0) { var ny = Math.min(o.y + o.h - MIN, Math.max(0, o.y + dy)); n.h = o.y + o.h - ny; n.y = ny; }
                if (mode.indexOf("s") >= 0) { n.h = Math.min(1 - o.y, Math.max(MIN, o.h + dy)); }
              }
              r = n; layout();
            }
            function up() { target.removeEventListener("pointermove", mv); target.removeEventListener("pointerup", up); target.removeEventListener("pointercancel", up); }
            target.addEventListener("pointermove", mv); target.addEventListener("pointerup", up); target.addEventListener("pointercancel", up);
          });
        }
        drag(rect, "move"); corners.forEach(function (c) { drag(c, c.dataset.k); });

        function close(v) { window.removeEventListener("resize", layout); if (ov.parentNode) ov.parentNode.removeChild(ov); URL.revokeObjectURL(url); resolve(v); }
        function done(whole) {
          var sx = whole ? 0 : r.x * W, sy = whole ? 0 : r.y * H, sw = whole ? W : r.w * W, sh = whole ? H : r.h * H;
          var sc = Math.min(2, maxSide / Math.max(sw, sh));            // enlarge small crops up to 2x, never beyond maxSide
          var cw = Math.max(1, Math.round(sw * sc)), ch = Math.max(1, Math.round(sh * sc));
          var c = document.createElement("canvas"); c.width = cw; c.height = ch;
          var ctx = c.getContext("2d"); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
          ctx.drawImage(src, sx, sy, sw, sh, 0, 0, cw, ch);
          var out = c.toDataURL("image/jpeg", quality), q2 = quality, lim = opt.maxChars || 1450000;
          while (out.length > lim && q2 > 0.45) { q2 -= 0.1; out = c.toDataURL("image/jpeg", q2); }   // keep it small enough to send on mobile data
          close(out);
        }
      }
    });
  }
  window.JLBCrop = { open: open };
})();
