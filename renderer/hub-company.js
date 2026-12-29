/* The Company page: joining or starting one, who is in it and in which role, what leaves this PC. Desktop only.
   The data comes from company.js (main process); hub.js lends its helpers through window.OrbomiHub. */
(function () {
"use strict";
const H = window.OrbomiHub; if (!H || H.WEB || !H.api.companyGet) return;
const { $, $$, api, toast, say, react, copy } = H;
const ROLE = { employee: "Employee", manager: "Manager", leadership: "Leadership" };
const ROLE_SAY = { employee: "sees their own work", manager: "sees the people who answer to them", leadership: "sees everyone" };
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
const opt = (v, t, on) => { const o = el("option", "", t); o.value = v; o.selected = !!on; return o; };
let CO = null;

const lead = () => !!(CO && CO.me && CO.me.role === "leadership");
const chiefs = (not) => CO.members.filter((m) => m.role !== "employee" && m.uid !== not);
const nameOf = (uid) => ((CO && CO.members.find((m) => m.uid === uid)) || {}).name || "";
function managers(sel, uid, cur) { sel.textContent = ""; sel.append(opt("", "Answers to nobody", !cur)); for (const m of chiefs(uid)) sel.append(opt(m.uid, "Answers to " + m.name, m.uid === cur)); }

function paint(c) {
  CO = c; if (!c) return;
  const inside = !!c.me; $("#co-out").hidden = inside; $("#co-in").hidden = !inside;
  $("#co-title").textContent = inside ? c.name : "Your company"; $("#co-demo").hidden = !c.demo; if (!inside) return;
  $("#co-n").textContent = "People"; $("#co-count").textContent = "You: " + c.me.name + ", " + ROLE[c.me.role].toLowerCase();
  const ul = $("#co-list"); if (ul.contains(document.activeElement) && document.activeElement.tagName === "SELECT") document.activeElement.blur();
  ul.textContent = "";
  for (const m of c.members) {                                             // by name: there is no other order
    const li = el("li"); li.dataset.uid = m.uid; const t = el("div", "co-p"); t.append(el("b", "", m.name + (m.uid === c.uid ? " (you)" : "")));
    if (!lead()) t.append(el("small", "", ROLE[m.role] + (m.manager ? ", answers to " + nameOf(m.manager) : "")));
    li.append(t);
    if (lead()) {
      const r = el("select"); r.setAttribute("aria-label", "Role of " + m.name); for (const k in ROLE) r.append(opt(k, ROLE[k], k === m.role)); r.disabled = m.uid === c.owner; r.title = ROLE[m.role] + ": " + ROLE_SAY[m.role];
      const g = el("select"); g.setAttribute("aria-label", "Who " + m.name + " answers to"); managers(g, m.uid, m.manager);
      const set = async (d, back) => { const a = await api.companyMember(m.uid, d).catch(() => null); if (a && a.ok) toast("Saved"); else { toast((a && a.error) || "That didn't work. Try again."); back(); } };
      r.addEventListener("change", () => set({ role: r.value }, () => { r.value = m.role; })); g.addEventListener("change", () => set({ manager: g.value }, () => { g.value = m.manager; }));
      li.append(r, g);
      if (m.uid !== c.owner && m.uid !== c.uid) { const x = el("button", "link soft", "Remove"); x.type = "button"; let sure = false; x.addEventListener("click", async () => { if (!sure) { sure = true; x.textContent = "Remove, with what they shared?"; setTimeout(() => { sure = false; x.textContent = "Remove"; }, 4000); return; } const a = await api.companyRemove(m.uid).catch(() => null); toast(a && a.ok ? m.name + " is out of the company." : (a && a.error) || "That didn't work. Try again."); }); li.append(x); }
      else li.append(el("span"));
    }
    ul.append(li);
  }
  ul.classList.toggle("edit", lead()); $("#co-inv").hidden = !lead(); $("#co-leave").hidden = c.uid === c.owner || c.demo;
  if (lead() && !$("#co-who").value) { const r = $("#co-role"); r.textContent = ""; for (const k in ROLE) r.append(opt(k, ROLE[k] + ": " + ROLE_SAY[k], k === "employee")); managers($("#co-mgr"), "", c.uid); }
}
const busy = async (b, f) => { b.disabled = true; const r = await f().catch(() => null); b.disabled = false; return r || { ok: false, error: "That didn't work. Try again." }; };
$("#co-join").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#co-err").textContent = ""; const r = await busy($("#co-join button"), () => api.companyJoin($("#co-code").value));
  if (!r.ok) { $("#co-err").textContent = r.error; return; }
  $("#co-code").value = ""; react("fait", 1500); say("You're in. Here's what they see, and what they don't.");
});
$("#co-new").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#co-err").textContent = ""; const r = await busy($("#co-new button"), () => api.companyCreate($("#co-name").value, $("#co-me").value));
  if (!r.ok) { $("#co-err").textContent = r.error; return; } react("fait", 1500); say("Your company is open. Invite the first person.");
});
$("#co-inv").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#co-err2").textContent = ""; $("#co-made").hidden = true; const r = await busy($("#co-inv button"), () => api.companyInvite({ name: $("#co-who").value, role: $("#co-role").value, manager: $("#co-mgr").value }));
  if (!r.ok) { $("#co-err2").textContent = r.error; return; }
  $("#co-made p").textContent = "Send this to " + r.name + ". It works once, for 14 days, under that name."; $("#co-made-c").value = r.code; $("#co-made").hidden = false; $("#co-who").value = "";
});
$("#co-copy").addEventListener("click", () => copy($("#co-made-c").value, "Copied. Send it to the person it was made for."));
{ let sure = false; const b = $("#co-leave"); b.addEventListener("click", async () => { if (!sure) { sure = true; b.textContent = "Leave, and erase what you shared?"; setTimeout(() => { sure = false; b.textContent = "Leave the company"; }, 4000); return; } const r = await api.companyLeave().catch(() => null); if (r && r.ok) say("You're out. Your workflows stay on this PC."); else toast((r && r.error) || "That didn't work. Try again."); }); }
$(".co-raw").addEventListener("toggle", async (e) => { if (e.target.open) $("#co-raw").textContent = await api.companyShared().catch(() => ""); });

api.onCompany((c) => H.company(c));
H.co = { paint };
if (H.me()) paint(H.me());
Object.assign(window.__hubTest, { company: () => CO });
})();
