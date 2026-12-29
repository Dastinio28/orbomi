// Company accounts against the Firebase emulators, with the rules of this repo: who can join, read, write, and who cannot.   node tools/company-test.js
"use strict";
const { createCompany, parseInvite, fmtInvite } = require("../company.js");
const { emulators } = require("./emulators.js"), { checker } = require("./app-rig.js");
const T = checker(), check = T.check;
(async () => {
  const E = await emulators(), ROOT = "projects/demo-orbomi/databases/(default)/documents/";
  let clock = 0; const pc = () => { let s = null; const logs = []; const c = createCompany({ load: () => s, save: (x) => { s = x; }, enc: (x) => "enc:" + x, dec: (x) => x.slice(4), emu: E, log: (m) => logs.push(m), now: () => Date.now() + clock }); return { ...c, state: () => s, logs }; };
  // a request made by hand, as someone who would not use the app
  const idOf = async (c) => (await (await fetch("http://" + E.auth + "/securetoken.googleapis.com/v1/token?key=x", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(c.state().key.slice(4)) })).json()).id_token;
  const stranger = async () => (await (await fetch("http://" + E.auth + "/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{\"returnSecureToken\":true}" })).json());
  const read = async (id, p) => (await fetch("http://" + E.fs + "/v1/" + ROOT + p, { headers: id ? { Authorization: "Bearer " + id } : {} })).status;
  const S = (v) => ({ stringValue: v }), I = (v) => ({ integerValue: String(v) });
  const commit = async (id, writes) => (await fetch("http://" + E.fs + "/v1/" + ROOT.slice(0, -1) + ":commit", { method: "POST", headers: { "Content-Type": "application/json", ...(id ? { Authorization: "Bearer " + id } : {}) }, body: JSON.stringify({ writes }) })).status;
  const doc = (p, fields) => ({ update: { name: ROOT + p, fields } });

  /* ---- starting, inviting, joining ---- */
  const ceo = pc(); check("a company needs two names", !(await ceo.create("", "Claire")).ok);
  check("started", (await ceo.create("Harborline", "Claire Fontaine")).ok, ceo.logs.join()); let v = ceo.view(); const org = v.id;
  check("its founder leads it", v.name === "Harborline" && v.me.name === "Claire Fontaine" && v.me.role === "leadership" && v.owner === v.uid);
  check("the key of the account is kept encrypted", /^enc:/.test(ceo.state().key));
  const im = await ceo.invite({ name: "Ines Duarte", role: "manager", manager: v.uid }); check("an invitation, to copy", im.ok && !!parseInvite(im.code) && fmtInvite(parseInvite(im.code).org, parseInvite(im.code).code) === im.code, im.code);
  const ines = pc(); check("a wrong code is refused", !(await ines.join("hello")).ok); check("Ines joins, as the invitation says", (await ines.join(im.code)).ok && ines.view().me.role === "manager" && ines.view().me.name === "Ines Duarte", ines.logs.join());
  const again = pc(), r2 = await again.join(im.code); check("an invitation works once", !r2.ok && !again.view(), r2.error);
  await ceo.refresh(); const add = async (name, role, manager) => { const c = pc(), i = await ceo.invite({ name, role, manager }); const j = await c.join(i.code); if (!j.ok) throw new Error(name + " " + j.error + " " + c.logs.join()); return c; };
  const [nadia, tom] = [await add("Nadia Karim", "employee", ines.view().uid), await add("Tom Becker", "employee", "")]; for (const c of [ceo, ines, nadia, tom]) await c.refresh();
  check("people come by name", ceo.view().members.map((m) => m.name).join() === "Claire Fontaine,Ines Duarte,Nadia Karim,Tom Becker");
  check("an employee invites nobody", !(await nadia.invite({ name: "X", role: "leadership" })).ok);

  /* ---- who reads whose work ---- */
  const W = (n) => ({ v: 1, t: Date.now(), wf: [{ id: "a", name: n }], res: [{ w: "a", t: 1, v: "ok", vt: 2 }], com: [] });
  check("each one shares their own work", (await Promise.all([ceo.push(W("c")), ines.push(W("i")), nadia.push(W("n")), tom.push(W("t"))])).every(Boolean), nadia.logs.join());
  const got = async (c) => Object.values(await c.pull()).map((w) => w.wf[0].name).sort().join("");
  check("the leadership reads everyone", (await got(ceo)) === "int"); check("a manager reads the people who answer to them", (await got(ines)) === "n"); check("an employee reads nobody", (await got(nadia)) === "" && nadia.view().mine.length === 1);
  const u = { ceo: ceo.view().uid, ines: ines.view().uid, nadia: nadia.view().uid, tom: tom.view().uid }, n = await idOf(nadia), i = await idOf(ines), s = await stranger();
  const P = (x) => "orgs/" + org + "/" + x;
  check("rules: an employee can't read a colleague, nor their manager", (await read(n, P("work/" + u.tom))) === 403 && (await read(n, P("work/" + u.ines))) === 403); check("rules: their own part, yes", (await read(n, P("work/" + u.nadia))) === 200);
  check("rules: a manager can't read someone else's people", (await read(i, P("work/" + u.tom))) === 403 && (await read(i, P("work/" + u.nadia))) === 200);
  check("rules: nobody lists the work", (await read(await idOf(ceo), P("work"))) === 403);
  check("rules: a stranger reads nothing", (await Promise.all(["work/" + u.nadia, "members", "members/" + u.nadia].map((x) => read(s.idToken, P(x))).concat([read(s.idToken, "orgs/" + org), read(null, "orgs/" + org), read(null, P("members")), read(s.idToken, "orgs")]))).every((x) => x === 403));

  /* ---- who writes what ---- */
  const person = (name, role, manager, invite = "") => ({ name: S(name), role: S(role), manager: S(manager), joined: I(Date.now()), invite: S(invite) });
  check("rules: nobody promotes themselves", (await commit(n, [doc(P("members/" + u.nadia), person("Nadia Karim", "leadership", ""))])) === 403);
  check("rules: a stranger can't walk in", (await commit(s.idToken, [doc(P("members/" + s.localId), person("Eve", "employee", ""))])) === 403 && (await commit(s.idToken, [doc(P("members/" + s.localId), person("Eve", "leadership", ""))])) === 403);
  { const inv = parseInvite((await ceo.invite({ name: "Paul Lambert", role: "employee", manager: "" })).code), gone = { delete: ROOT + P("invites/" + inv.code) };
    check("rules: an invitation gives the name and the role it was made with, no other", (await commit(s.idToken, [doc(P("members/" + s.localId), person("Paul Lambert", "leadership", "", inv.code)), gone])) === 403 && (await commit(s.idToken, [doc(P("members/" + s.localId), person("Eve", "employee", "", inv.code)), gone])) === 403);
    check("rules: it can't be kept for a second use", (await commit(s.idToken, [doc(P("members/" + s.localId), person("Paul Lambert", "employee", "", inv.code))])) === 403); }
  { const l = await idOf(ceo), code = "a".repeat(24), old = Date.now() - 15 * 864e5; await commit(l, [doc(P("invites/" + code), { name: S("Late"), role: S("employee"), manager: S(""), created: I(old), by: S(u.ceo) })]); const late = pc(), r = await late.join(fmtInvite(org, code)); check("after 14 days, an invitation is over", !r.ok && !late.view(), r.error); }
  check("rules: nobody writes in someone else's name, not even the leadership", (await commit(await idOf(ceo), [doc(P("work/" + u.nadia), { data: S("{}"), v: I(1) })])) === 403 && (await commit(n, [doc(P("work/" + u.tom), { data: S("{}"), v: I(1) })])) === 403);
  check("rules: only the two fields, and not too long", (await commit(n, [doc(P("work/" + u.nadia), { data: S("{}"), v: I(1), screen: S("x") })])) === 403 && (await commit(n, [doc(P("work/" + u.nadia), { data: S("x".repeat(300001)), v: I(1) })])) === 403);
  check("rules: a company needs its founder in it", (await commit(s.idToken, [doc("orgs/" + "b".repeat(20), { name: S("Ghost"), owner: S(s.localId), created: I(1), v: I(1) })])) === 403);
  check("rules: the older doors are unchanged", (await read(null, "teams")) === 403 && (await read(null, "spaces")) === 403 && (await read(null, "teams/" + "c".repeat(24))) === 404);

  /* ---- roles change, people leave ---- */
  check("a new role", (await ceo.setMember(u.tom, { manager: u.ines })).ok); await ines.refresh(); check("Ines now reads Tom too", (await got(ines)) === "nt");
  check("the founder stays in the leadership", !(await ceo.setMember(u.ceo, { role: "employee" })).ok && (await commit(await idOf(ceo), [doc(P("members/" + u.ceo), person("Claire Fontaine", "employee", ""))])) === 403);
  check("an employee removes nobody", !(await nadia.remove(u.tom)).ok); check("Tom leaves, what he shared goes with him", (await tom.leave()).ok && !tom.view() && (await read(await idOf(ceo), P("work/" + u.tom))) === 404); await ceo.refresh(); check("he left the list", ceo.view().members.length === 3);
  check("Nadia is removed", (await ceo.remove(u.nadia)).ok); await nadia.refresh(); check("her Orbomi knows it, and reads nothing more", !nadia.view() && (await read(n, P("members"))) === 403);
  clock = 2 * 3600000; check("an hour later the account signs in again on its own", (await ceo.push(W("again"))) === true, ceo.logs.slice(-1).join());
  E.stop(); process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
