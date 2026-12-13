/* vulqen.web.app: Vulqen is now Orbomi. This page clears the old offline copy, carries what this browser kept
   (tasks, settings, the sync link) to orbomi.web.app in the address fragment (never sent to any server), and goes there. */
(async () => {
  try {
    if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
  } catch (_) {}
  let raw = null;
  try { raw = localStorage.getItem("vulqen.web.v1") || localStorage.getItem("veyra.web.v1"); } catch (_) {}
  let hash = location.hash.replace(/^#/, "");
  if (raw) {
    const b = btoa(unescape(encodeURIComponent(raw))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    hash = (hash ? hash + "&" : "") + "import=" + b;
  }
  location.replace("https://orbomi.web.app" + location.pathname + location.search + (hash ? "#" + hash : ""));
})();
