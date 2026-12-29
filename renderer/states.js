/* One legend everywhere: the same words, colours and marks for an AI agent's state on Orbomi's ring,
   on her Agents card, in the app, in her bubbles, in Windows notifications and on the tray badge.
   Working (indigo, turning), Needs you (amber, !), Done (green, check), Failed (red, cross),
   Unknown (grey, ?): it stopped without an end, or nothing was heard for 15 minutes. Never guessed to be one of the others. */
(function () {
  "use strict";
  const word = { run: "Working", wait: "Needs you", done: "Done", err: "Failed", idle: "Unknown" };
  const col = { run: "#7C8CF0", wait: "#F2A93B", done: "#3FBF8F", err: "#E5534B", idle: "#B7BCD6" };
  const mark = {
    run: '<path d="M10 5.4a4.6 4.6 0 1 0 4.6 4.6" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>',
    wait: '<path d="M10 5.2v5.6" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/><circle cx="10" cy="14.3" r="1.25" fill="#fff"/>',
    done: '<path d="M6 10.3l2.7 2.7 5.4-5.6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    err: '<path d="M7 7l6 6M13 7l-6 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
    idle: '<path d="M7.7 7.9a2.4 2.4 0 1 1 3.5 2.1c-.8.4-1.2.8-1.2 1.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.4" r="1.15" fill="#fff"/>'
  };
  const group = (s) => (word[s] ? s : "run");
  function ico(s, cls) {
    const k = word[s] ? s : "run";
    return '<svg class="st-ico st-' + k + (cls ? " " + cls : "") + '" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9.2" fill="' + col[k] + '"/>' + mark[k] + "</svg>";
  }
  // "for 3 min", "1 h 05": how long an agent has been in its state
  function since(t) {
    const m = Math.max(0, Math.floor((Date.now() - t) / 60000));
    return m < 1 ? "just now" : m < 60 ? m + " min" : Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0");
  }
  // its number when the same app has several agents at once ("Claude Code 2"), the app's name alone otherwise
  const num = (a) => (a && /^\d+$/.test(a.tag || "") ? a.tag : "");
  const who = (a) => (a ? a.name + (num(a) ? " " + num(a) : "") : "");
  /* What the person did with the result of a workflow: Checked (sent as it is), Fixed (corrected first), Tossed (not used).
     Three plain facts, no good or bad one: no red, no number. The same row in her bubble, on her card and in the app. */
  const verdict = { ok: "Checked", fix: "Fixed", toss: "Tossed" };
  const vtip = { ok: "I read it, it's good", fix: "I corrected it first", toss: "I didn't use it" };
  const vmark = {
    ok: '<path d="M5.4 10.4l3 3 6.2-6.6"/>',
    fix: '<path d="M5.6 14.4l.6-2.7 6.4-6.4a1.2 1.2 0 0 1 1.7 0l.4.4a1.2 1.2 0 0 1 0 1.7l-6.4 6.4z"/>',
    toss: '<path d="M5.4 6.8h9.2M8.2 6.6V5.4h3.6v1.2M6.6 6.8l.6 8h5.6l.6-8"/>'
  };
  const vico = (k) => (vmark[k] ? '<svg class="v-ico v-' + k + '" viewBox="0 0 20 20" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + vmark[k] + "</g></svg>" : "");
  // r: { id, open, v }. Dim until the result was opened. pick(v, button) keeps the answer.
  function verdictRow(r, pick) {
    const box = document.createElement("div"); box.className = "vd" + (r.v ? " said" : ""); box.setAttribute("role", "group"); box.setAttribute("aria-label", "What did you do with this result?");
    box.dataset.r = r.id;
    for (const k of Object.keys(verdict)) {
      const b = document.createElement("button"); b.type = "button"; b.className = "vd-b v-" + k + (r.v === k ? " on" : ""); b.dataset.v = k;
      b.innerHTML = vico(k) + "<span></span>"; b.querySelector("span").textContent = verdict[k];
      b.setAttribute("aria-pressed", String(r.v === k)); b.disabled = !r.open; b.title = r.open ? vtip[k] : "Open it first";
      b.addEventListener("click", (e) => { e.stopPropagation(); if (r.v !== k) pick(k, b); });
      box.append(b);
    }
    // Tab reaches the row; the arrows move inside it, 1 2 3 answer
    box.addEventListener("keydown", (e) => {
      const L = [...box.querySelectorAll("button")], i = L.indexOf(document.activeElement); if (i < 0 || L[0].disabled) return;
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1 }[e.key];
      if (n !== undefined) { e.preventDefault(); L[(n + 3) % 3].focus(); }
      else if (/^[123]$/.test(e.key) && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); L[e.key - 1].click(); }
    });
    return box;
  }
  // how long it lasted: "40 s", "25 min", "2 h 10", "3 days"
  function span(ms) {
    const s = Math.round((ms || 0) / 1000), m = Math.round(s / 60);
    return s < 60 ? s + " s" : m < 60 ? m + " min" : m < 48 * 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : "") : Math.round(m / 1440) + " days";
  }
  // who repaired it, when, and how long it had been failing: "you, 14 Dec, down 25 min"
  const fixBy = (f) => (f.by || "you") + ", " + new Date(f.t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + ", down " + span(f.down);
  window.VQStates = { word, col, span, fixBy, ico, group, since, num, who, verdict, vico, verdictRow, order: ["wait", "err", "idle", "run", "done"] };
})();
