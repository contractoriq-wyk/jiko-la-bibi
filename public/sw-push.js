/* Jiko La Bibi — phone alerts (web push). Shows break reminders and "forgot to clock out" alerts, even when the app is closed. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "Jiko La Bibi", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Jiko La Bibi", {
    body: d.body || "", tag: d.tag || "jlb", renotify: true, requireInteraction: true,
    icon: "/logo-192.png", badge: "/logo-192.png", vibrate: [250, 120, 250, 120, 500],
    data: { url: d.url || "/kazi" }
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var u = (e.notification.data && e.notification.data.url) || "/kazi";
  var deep = u.indexOf("open=") !== -1;   // owner alerts that must land on a specific screen (e.g. /?open=leo)
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (deep) {
        if ("focus" in c) return c.focus().then(function (w) { return (w || c).navigate(u); }).catch(function () { return self.clients.openWindow(u); });
      } else if (c.url.indexOf(u.split("?")[0]) !== -1 && "focus" in c) return c.focus();
    }
    return self.clients.openWindow(u);
  }));
});
