/* The person's AI workflows in the app: the suggestion above the board, the form that names one, the Workflows tab and its sheet.
   The data comes from work.js (main process); hub.js lends its helpers through window.OrbomiHub. Desktop only. */
(function () {
"use strict";
const H = window.OrbomiHub; if (!H || H.WEB || !H.api.workGet) return;
const { $, $$, api, toast, say, react, esc, ago, logoHtml, srcName } = H;
let W = { owner: "", list: [] }, sel = null, showing = false, sugId = null, form = null;
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
const btn = (cls, text, run) => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", run); return b; };
const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
const byId = (id) => W.list.find((w) => w.id === id) || null;
const srcLogo = (s) => logoHtml(s === "run" ? "cli" : s, "", srcName(s));

/* ---------- the suggestion: the same request came back a third time ---------- */
function suggest(items) {
  const box = $("#wf-sug"), L = items.filter((c) => { const k = c.wf || c.work; return k && k.sug; });
  const c = L[0]; box.hidden = !c; if (!c) { sugId = null; box.textContent = ""; return; }
  const n = (c.wf || c.work).sug, sig = c.id + "|" + n + "|" + c.title;
  if (sugId === sig) return; sugId = sig; box.textContent = "";
  box.insertAdjacentHTML("beforeend", '<span class="lw">' + srcLogo(c.src) + "</span>");
  const t = el("p"); t.append("“" + (c.title || c.name) + "” came back ", el("b", "", n + " times"), " in 30 days.");
  const acts = el("div", "wf-sa");
  acts.append(btn("btn primary", "Make it a workflow", () => openForm(c)), btn("btn ghost", "No thanks", async () => { await api.workDecline(c.id); sugId = null; say("I won't ask again for that one."); }));
  box.append(t, acts);
}

/* ---------- the form ---------- */
function openForm(c) {
  form = c; const src = srcName(c.src);
  $("#wf-from").textContent = [src, c.project].filter(Boolean).join(" · ");
  $("#wf-name").value = String(c.title || c.name || "").slice(0, 60);
  $("#wf-out").value = ""; $("#wf-owner").value = W.owner || ""; $("#wf-check").value = ""; $("#wf-err").textContent = "";
  $("#wf-new").hidden = false; setTimeout(() => { $("#wf-name").focus(); $("#wf-name").select(); }, 60);
}
const closeForm = () => { $("#wf-new").hidden = true; form = null; };
$(".wf-card").addEventListener("submit", async (e) => {
  e.preventDefault(); if (!form) return;
  const b = $("#wf-go"); b.disabled = true;
  const r = await api.workCreate({ conv: form.id, name: $("#wf-name").value, produces: $("#wf-out").value, owner: $("#wf-owner").value, checkedBy: $("#wf-check").value }).catch(() => null);
  b.disabled = false;
  if (!r || !r.ok) { $("#wf-err").textContent = (r && r.error) || "That didn't work. Try again."; return; }
  const name = $("#wf-name").value.trim(); closeForm(); sel = r.id; H.tab("workflows"); react("fait", 1500); say("“" + name + "” has its place now.");
});
$("#wf-cancel").addEventListener("click", closeForm);
$("#wf-new").addEventListener("pointerdown", (e) => { if (e.target === $("#wf-new")) closeForm(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#wf-new").hidden) closeForm(); });

/* ---------- the Workflows tab: a plain list, most recent first. Nothing to draw, nothing to wire ---------- */
function meta(w) { return [w.project || srcName(w.src), plural(w.runs, "run") + " in 30 days", w.running ? "running now" : w.last ? "last " + ago(w.last) : ""].filter(Boolean).join(" · "); }
function show(on) {
  showing = on; $("#cv-h").textContent = on ? "Workflows" : "Conversations"; $("#cv-wfs").hidden = !on; $(".cv-filter").hidden = on;
  if (!on) return false;
  $("#cv-board").hidden = true; $("#cv-projects").hidden = true; $("#ag-legend").hidden = true; $("#cv-readall").hidden = true;
  $("#cv-pane").classList.remove("empty"); $("#cv-pane").parentElement.classList.remove("empty");
  paint(); return true;
}
function paint() {
  const box = $("#cv-wfs"); box.textContent = "";
  if (!byId(sel)) sel = W.list.length ? W.list[0].id : null;
  if (!W.list.length) {
    box.append(el("p", "cv-none", "No workflow yet. When the same request comes back a third time in 30 days, Orbomi offers to make it one. You can also start from any conversation on the board."));
  }
  for (const w of W.list) {
    const b = btn("wfr" + (w.id === sel ? " sel" : ""), "", () => { sel = w.id; paint(); }); b.dataset.id = w.id; b.setAttribute("aria-pressed", String(w.id === sel));
    b.innerHTML = '<span class="lw">' + srcLogo(w.src) + '</span><span class="tx"><b></b><small></small></span><span class="wf-by"></span>';
    $("b", b).textContent = w.name; $("small", b).textContent = meta(w); $(".wf-by", b).textContent = w.owner;
    box.append(b);
  }
  card();
}
function card() {
  const box = $("#cv-sheet"), w = byId(sel); box.hidden = !w; if (!w) return;
  if (box.contains(document.activeElement) && document.activeElement.tagName === "INPUT" && box.dataset.wf === w.id) return;   // someone is typing in it
  box.textContent = ""; box.dataset.wf = w.id;
  const head = el("header", "sh-h"); head.innerHTML = '<span class="lw">' + srcLogo(w.src) + "</span><div><h2></h2><small></small></div>";
  $("h2", head).textContent = w.name; $("small", head).textContent = [srcName(w.src), w.project].filter(Boolean).join(" · ");
  box.append(head);
  const f = el("div", "wf-fields");
  for (const [k, label, ph] of [["name", "Name", ""], ["produces", "What it produces", "Not said yet"], ["owner", "Who answers for it", "Not said yet"], ["checkedBy", "Who checks the result", "Not said yet"]]) {
    const id = "wfe-" + k, l = el("label", "", label), i = el("input"); l.htmlFor = id; i.id = id; i.value = w[k] || ""; i.placeholder = ph; i.maxLength = k === "produces" ? 80 : k === "name" ? 60 : 40;
    i.addEventListener("keydown", (e) => { if (e.key === "Enter") i.blur(); });
    i.addEventListener("change", async () => { const r = await api.workUpdate(w.id, { [k]: i.value }).catch(() => null); if (r && r.ok) toast("Saved"); else { i.value = w[k] || ""; if (r && r.error) toast(r.error); } });
    f.append(l, i);
  }
  box.append(f);
  box.append(el("h3", "wf-h", w.results.length ? "Last runs" : "No run yet"));
  if (w.results.length) {
    const ul = el("ul", "wf-runs");
    for (const r of w.results.slice(0, 8)) {
      const li = el("li"), d = new Date(r.t);
      li.innerHTML = window.VQStates.ico(r.st); li.append(el("b", "", window.VQStates.word[r.st]), el("span", "", d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })));
      ul.append(li);
    }
    box.append(ul);
  }
  const acts = el("div", "sh-acts"); let sure = false;
  const rm = btn("link soft", "Remove this workflow", async () => {
    if (!sure) { sure = true; rm.textContent = "Remove it and its history?"; setTimeout(() => { sure = false; rm.textContent = "Remove this workflow"; }, 4000); return; }
    await api.workRemove(w.id); sel = null; say("Removed. Your conversations stay where they are.");
  });
  acts.append(rm); box.append(acts);
}

/* ---------- the sheet of one conversation: its workflow, or a way to make one ---------- */
function sheet(c, box) {
  delete box.dataset.wf;
  const k = c.wf || c.work, acts = $(".sh-acts", box); if (!acts) return;
  if (k && k.id) {
    const p = el("p", "wf-tag"); p.append("Run of ", btn("link", k.name, () => { sel = k.id; H.tab("workflows"); }), btn("link soft", "Not this one", async () => { await api.workDetach(c.id); say("Taken out. My mistake."); }));
    acts.before(p);
  } else if (c.title || c.agentOnly) acts.append(btn("btn ghost", "Make it a workflow", () => openForm(c)));
}

api.onWork((v) => { if (!v || !Array.isArray(v.list)) return; W = v; if (showing) paint(); });
H.work = { suggest, show, sheet, form: openForm, load: (d) => { if (d && d.work) W = d.work; }, open: (id) => { if (id) sel = id; H.go("agents"); H.tab("workflows"); } };
if (H.data.work) { W = H.data.work; H.renderConvs(); }                    // hub.js may have its data before this file is read
Object.assign(window.__hubTest, {
  work: () => ({ list: W.list, showing, sel, sug: $("#wf-sug").hidden ? "" : $("#wf-sug p").textContent, rows: $$("#cv-wfs .wfr b").map((b) => b.textContent), form: !$("#wf-new").hidden })
});
})();
