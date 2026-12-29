"use strict";
/* A company in Orbomi: named accounts and three roles (employee, manager, leadership).
   A person joins with an invitation made for them, used once: no e-mail, no password. The account lives on their PC
   (anonymous Firebase sign-in, its key encrypted by Windows). Documents, all under orgs/{org} (see firestore.rules):
     members/{uid}   a name, a role, who they answer to. Everyone in the company can read them
     invites/{code}  gone as soon as it was used
     work/{uid}      what one person shares: the names of their workflows, what they did with each result (checked, fixed, tossed)
                     and when. Read by that person, their manager and the leadership; written by that person only
   Nothing else leaves the PC: no screen, no keyboard, no active time, no window title, no conversation and not even its title.
   The anonymous team totals (team.js, teams/{code}) are something else and stay as they are. */
const crypto = require("crypto");
const { PROJECT, KEY } = require("./team.js");

const LIVE = false;                          // true once firestore.rules is deployed and anonymous sign-in is on: until then only the tests and the demo show it
const ROLES = ["employee", "manager", "leadership"];
const ABC = "abcdefghijkmnpqrstuvwxyz23456789";
const rand = (n) => { let s = ""; while (s.length < n) for (const b of crypto.randomBytes(n)) if (b < 256 - (256 % ABC.length) && s.length < n) s += ABC[b % ABC.length]; return s; };
const cut = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const byName = (a, b) => a.name.localeCompare(b.name);             // the only order people are ever shown in

function parseInvite(s) {
  const c = String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return /^[a-z0-9]{44}$/.test(c) ? { org: c.slice(0, 20), code: c.slice(20) } : null;
}
const fmtInvite = (org, code) => (org + code).match(/.{1,4}/g).join("-");

/* plain JS <-> Firestore REST values (strings and integers are all we need) */
const pack = (o) => { const f = {}; for (const k in o) f[k] = typeof o[k] === "number" ? { integerValue: String(Math.round(o[k])) } : { stringValue: String(o[k]) }; return f; };
const unpack = (f) => { const o = {}; for (const k in f || {}) o[k] = "integerValue" in f[k] ? Number(f[k].integerValue) : "stringValue" in f[k] ? f[k].stringValue : null; return o; };

class Refused extends Error { constructor(m, status) { super(m); this.status = status; } }

/* opts: load() and save(state) for what is kept on this PC, enc/dec (Windows encryption), emu { fs, auth } for the tests, log */
function createCompany(opts) {
  const log = opts.log || (() => {}), now = opts.now || Date.now, emu = opts.emu || null;
  const FS = (emu ? "http://" + emu.fs : "https://firestore.googleapis.com") + "/v1/", ROOT = "projects/" + ((emu && emu.project) || PROJECT) + "/databases/(default)/documents/";
  const AUTH = emu ? "http://" + emu.auth + "/identitytoolkit.googleapis.com" : "https://identitytoolkit.googleapis.com";
  const TOKEN = emu ? "http://" + emu.auth + "/securetoken.googleapis.com" : "https://securetoken.googleapis.com";
  let C = opts.load() || null, tok = null, lastPush = "";
  const keep = () => opts.save(C);

  async function http(url, o = {}) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
    try {
      const r = await fetch(url, { cache: "no-store", ...o, signal: ac.signal });
      const j = await r.json().catch(() => null);
      if (r.ok) return j;
      if (r.status === 404) return null;
      const m = (j && j.error && (j.error.message || j.error.status)) || "HTTP " + r.status;
      throw r.status === 400 || r.status === 401 || r.status === 403 ? new Refused(m, r.status) : new Error(m);
    } finally { clearTimeout(t); }
  }
  const json = (body) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  async function signIn(rt) {                                         // rt: the key of an account that exists; nothing: a new one
    if (!rt) { const j = await http(AUTH + "/v1/accounts:signUp?key=" + KEY, json({ returnSecureToken: true })); return { uid: j.localId, id: j.idToken, rt: j.refreshToken, exp: now() + Number(j.expiresIn || 3600) * 1000 }; }
    const j = await http(TOKEN + "/v1/token?key=" + KEY, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(rt) });
    return { uid: j.user_id, id: j.id_token, rt: j.refresh_token, exp: now() + Number(j.expires_in || 3600) * 1000 };
  }
  async function token() {
    if (tok && tok.exp - now() > 120000) return tok;
    if (!C) throw new Error("no account");
    tok = await signIn(opts.dec(C.key));
    return tok;
  }
  const auth = async (o = {}, t) => ({ ...o, headers: { ...(o.headers || {}), Authorization: "Bearer " + (t || await token()).id } });
  const get = async (p, t) => { const d = await http(FS + ROOT + p, await auth({}, t)); return d ? unpack(d.fields) : null; };
  const put = (p, o, not) => ({ update: { name: ROOT + p, fields: pack(o) }, ...(not ? { currentDocument: { exists: false } } : {}) });
  const commit = async (writes, t) => http(FS + ROOT.replace(/\/$/, ":commit"), await auth(json({ writes }), t));
  const say = (e, refused) => { log("company: " + e.message); return { ok: false, error: e instanceof Refused ? refused : "Can't reach Orbomi's servers right now. Try again in a moment." }; };

  /* ---------- starting a company, joining one ---------- */
  async function create(name, me) {
    if (C && !C.off) return { ok: false, error: "You already belong to a company." };
    name = cut(name, 60); me = cut(me, 60); if (!name || !me) return { ok: false, error: "The company's name and yours, please." };
    try {
      const t = await signIn(), org = rand(20), at = now();
      await commit([put("orgs/" + org, { name, owner: t.uid, created: at, v: 1 }, true), put("orgs/" + org + "/members/" + t.uid, { name: me, role: "leadership", manager: "", joined: at, invite: "" }, true)], t);
      enter(t, org); await refresh(); return { ok: true };
    } catch (e) { return say(e, "Orbomi's servers refused. Update Orbomi and try again."); }
  }
  async function join(text) {
    if (C && !C.off) return { ok: false, error: "You already belong to a company." };
    const p = parseInvite(text); if (!p) return { ok: false, error: "That doesn't look like an invitation. Paste the whole code." };
    try {
      const t = await signIn(), inv = await get("orgs/" + p.org + "/invites/" + p.code, t);
      if (!inv) return { ok: false, error: "This invitation was already used, or taken back. Ask for a new one." };
      await commit([put("orgs/" + p.org + "/members/" + t.uid, { name: inv.name, role: inv.role, manager: inv.manager, joined: now(), invite: p.code }, true), { delete: ROOT + "orgs/" + p.org + "/invites/" + p.code }], t);
      enter(t, p.org); await refresh(); return { ok: true };
    } catch (e) { return say(e, "This invitation is no longer valid. Ask for a new one."); }
  }
  function enter(t, org) { tok = t; C = { org, uid: t.uid, key: opts.enc(t.rt), name: "", owner: "", members: [], at: 0 }; lastPush = ""; keep(); }
  function out() { C = null; tok = null; lastPush = ""; keep(); }

  // the door is closed: removed from the company, most often. Nothing is shown or sent any more, and the names go; the key stays, in case it was the server's mistake
  function shut() { const was = !C.off; log("company: no longer a member"); C.off = true; C.members = []; lastPush = ""; keep(); return was; }

  // the company, its people and my own role, as the server knows them now
  async function refresh() {
    if (!C) return false;
    try {
      const o = await get("orgs/" + C.org); if (!o) return shut();
      const L = []; let page = "";
      do { const j = await http(FS + ROOT + "orgs/" + C.org + "/members?pageSize=300" + (page ? "&pageToken=" + encodeURIComponent(page) : ""), await auth()); for (const d of (j && j.documents) || []) L.push({ uid: d.name.split("/").pop(), ...unpack(d.fields) }); page = (j && j.nextPageToken) || ""; } while (page);
      const was = JSON.stringify([C.name, C.owner, C.members, !!C.off]);
      delete C.off; C.name = o.name; C.owner = o.owner; C.members = L.sort(byName); C.at = now(); keep();
      return JSON.stringify([C.name, C.owner, C.members, false]) !== was;
    } catch (e) {
      if (e instanceof Refused && (e.status === 403 || /USER_NOT_FOUND|USER_DISABLED|TOKEN_EXPIRED/.test(e.message))) return shut();
      log("company: " + e.message); return false;
    }
  }
  const me = () => (C && C.members.find((m) => m.uid === C.uid)) || null;
  const lead = () => (me() || {}).role === "leadership";

  /* ---------- the leadership decides who is in, and in which role ---------- */
  async function invite(d) {
    if (!lead()) return { ok: false, error: "Only the leadership invites people." };
    const name = cut(d && d.name, 60), role = d && d.role, manager = cleanManager(d && d.manager); if (!name) return { ok: false, error: "Who is it for?" };
    if (!ROLES.includes(role)) return { ok: false, error: "Pick a role." };
    try { const code = rand(24); await commit([put("orgs/" + C.org + "/invites/" + code, { name, role, manager, created: now(), by: C.uid }, true)]); return { ok: true, code: fmtInvite(C.org, code), name }; }
    catch (e) { return say(e, "Your role changed: only the leadership invites people."); }
  }
  const cleanManager = (uid) => (C && C.members.some((m) => m.uid === uid && m.role !== "employee") ? uid : "");
  async function setMember(uid, d) {
    const m = C && C.members.find((x) => x.uid === uid); if (!m || !lead()) return { ok: false, error: "Only the leadership changes roles." };
    const role = ROLES.includes(d && d.role) ? d.role : m.role; if (uid === C.owner && role !== "leadership") return { ok: false, error: m.name + " started the company and stays in the leadership." };
    const manager = d && "manager" in d ? cleanManager(d.manager === uid ? "" : d.manager) : m.manager;
    try { await commit([put("orgs/" + C.org + "/members/" + uid, { name: m.name, role, manager, joined: m.joined, invite: m.invite || "" })]); await refresh(); return { ok: true }; }
    catch (e) { return say(e, "Only the leadership changes roles."); }
  }
  async function remove(uid) {
    if (!C) return { ok: false }; const mine = uid === C.uid; if (!mine && !lead()) return { ok: false, error: "Only the leadership removes people." };
    if (uid === C.owner) return { ok: false, error: "The company was started with this account: it stays." };
    // what they shared goes with them
    try { await commit([{ delete: ROOT + "orgs/" + C.org + "/work/" + uid }, { delete: ROOT + "orgs/" + C.org + "/members/" + uid }]); if (mine) out(); else await refresh(); return { ok: true }; }
    catch (e) { return say(e, "Only the leadership removes people."); }
  }

  /* ---------- what each person shares ---------- */
  async function push(work) {
    if (!C || C.off) return false;
    const { t, ...rest } = work, s = JSON.stringify(rest); if (s === lastPush) return true;                // nothing new to say
    try { await commit([put("orgs/" + C.org + "/work/" + C.uid, { data: JSON.stringify(work), v: now() })]); lastPush = s; return true; }
    catch (e) { if (e instanceof Refused) await refresh(); log("company: push " + e.message); return false; }
  }
  // the people whose work I may read: mine, those who answer to me, everyone for the leadership
  const mine = () => { const m = me(); return !m ? [] : C.members.filter((x) => x.uid === C.uid || m.role === "leadership" || (m.role === "manager" && x.manager === C.uid)); };
  async function pull() {
    const L = mine().filter((m) => m.uid !== C.uid), res = {};
    let i = 0; const one = async () => { while (i < L.length) { const m = L[i++]; try { const d = await get("orgs/" + C.org + "/work/" + m.uid); if (d && d.data) res[m.uid] = JSON.parse(d.data); } catch (e) { log("company: read " + e.message); } } };
    await Promise.all([1, 2, 3, 4, 5, 6].map(one)); return res;
  }
  const view = () => (C && !C.off ? { id: C.org, name: C.name, owner: C.owner, uid: C.uid, me: me(), members: C.members.map(({ uid, name, role, manager }) => ({ uid, name, role, manager })), mine: mine().map((m) => m.uid) } : null);
  return { create, join, leave: () => remove(C && C.uid), refresh, invite, setMember, remove, push, pull, view };
}
module.exports = { createCompany, parseInvite, fmtInvite, ROLES, LIVE, byName };
