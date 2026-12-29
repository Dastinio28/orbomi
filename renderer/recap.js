/* The recap of a focus: what was kept for its end and what came through, each with its reason.
   Pure rules, no window needed (tools/recap-test.js). It lives in memory only: never written, never sent,
   gone when Orbomi closes, when the person clears it, or an hour after the focus. */
(function (root) {
  "use strict";
  const KEEP = 60 * 60000, MAX = 60;
  // during a focus, only these get through at once. Everything else waits for its end.
  const THROUGH = { wait: "Came through: it needed your decision", event: "Came through: it was about to start", verdict: "Came through: you had just opened it" };
  const WHY = {
    done: "Kept: a finished turn can wait", err: "Kept: a failure can wait for the end", unk: "Kept: it stopped without a result, nothing says it needs you",
    stuck: "Kept: a colleague's question can wait for the end", mail: "Kept: mail can wait", away: "Kept: it was already over"
  };
  const why = (kind) => THROUGH[kind] || WHY[kind] || "Kept: it can wait for the end";
  const isThrough = (kind) => Object.prototype.hasOwnProperty.call(THROUGH, kind);
  const slot = (x) => (isThrough(x.kind) ? "t|" : "k|") + (x.key || x.kind + ":" + x.text);
  // the same agent finishing three times is one row that says 3; a question and a result are never merged
  function add(list, x) {
    const k = slot(x), i = list.findIndex((y) => slot(y) === k), was = i >= 0 ? list.splice(i, 1)[0] : null;
    list.push(Object.assign({}, x, { n: (was && was.kind === x.kind ? was.n : 0) + (x.n || 1), t: x.t }));
    if (list.length > MAX) list.splice(0, list.length - MAX);
    return list;
  }
  // rows for the card. live(id): what the agent is doing now, or null when it has left
  function rows(list, live) {
    const out = [];
    for (const x of list) {
      const a = x.aid ? live(x.aid) : null;
      if (x.kind === "done" && a && a.state === "done" && a.seen) continue;                 // opened meanwhile: nothing to recap
      const now = !a ? "" : x.kind === "wait" ? (a.state === "wait" ? "still waiting for you" : "no longer waiting") : a.state === "wait" ? "now needs you" : a.state === "run" ? "working again" : "";
      out.push({ kind: x.kind, key: x.key, aid: x.aid || "", conv: x.conv || "", text: x.text, brand: x.brand || "", t: x.t, n: x.n || 1, through: isThrough(x.kind), why: why(x.kind), now, open: x.kind === "wait" && !!a && a.state === "wait", action: x.action || null });
    }
    return out.sort((p, q) => (q.open - p.open) || (p.through - q.through) || (p.t - q.t));
  }
  const W = { done: ["agent finished", "agents finished"], err: ["agent failed", "agents failed"], unk: ["agent stopped", "agents stopped"], mail: ["email", "emails"] };
  // "2 agents finished, 1 email", and the question still open first
  function line(L) {
    const open = L.filter((r) => r.open).length, kept = L.filter((r) => !r.through), c = {}, parts = [];
    for (const r of kept) { const k = W[r.kind] ? r.kind : "other"; c[k] = (c[k] || 0) + (k === "mail" ? r.n : 1); }
    if (open) parts.push(open + (open > 1 ? " agents still need you" : " agent still needs you"));
    for (const k of ["err", "done", "unk", "mail"]) if (c[k]) parts.push(c[k] + " " + W[k][c[k] > 1 ? 1 : 0]);
    if (c.other) parts.push(c.other + " other" + (c.other > 1 ? "s" : ""));
    return parts.join(", ");
  }
  const api = { KEEP, add, rows, line, why, isThrough };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.VQRecap = api;
})(typeof window !== "undefined" ? window : globalThis);
