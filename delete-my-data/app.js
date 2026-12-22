{
const $ = id => document.getElementById(id);
const DAILY = 100, GAP = 2500, CHASE_DAYS = 45, DAY = 864e5, PAGE = 30;
const STATES = "Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,District of Columbia,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming".split(",");
// General consumer privacy laws in force, December 2026.
const LAW = new Set("California,Virginia,Colorado,Connecticut,Utah,Texas,Oregon,Montana,Iowa,Delaware,New Hampshire,Nebraska,New Jersey,Tennessee,Minnesota,Maryland,Indiana,Kentucky,Rhode Island".split(","));
// Not in the registry (or no public email there). mac: RW HQ on the owner's Mac also has a recipe for it.
const FORMS = [
  ["PeopleSearchNow", "https://www.peoplesearchnow.com/", "https://www.peoplesearchnow.com/opt-out", 1],
  ["USA People Search", "https://www.usa-people-search.com/", "https://www.usa-people-search.com/removal", 1],
  ["SearchPeopleFree", "https://www.searchpeoplefree.com/", "https://www.searchpeoplefree.com/opt-out", 1],
  ["That's Them", "https://thatsthem.com/", "https://thatsthem.com/optout", 0, "The Spokeo email should cover this one, so wait for that reply first"],
  ["Radaris", "https://radaris.com/", "https://radaris.com/control-privacy"],
  ["SmartBackgroundChecks", "https://www.smartbackgroundchecks.com/", "https://www.smartbackgroundchecks.com/optout"],
  ["National Public Data", "https://nationalpublicdata.com/search", "https://nationalpublicdata.com/optout.html"],
  ["Veripages", "https://veripages.com/", "https://veripages.com/inner/control-privacy"],
  ["Clustal", "https://www.clustal.org/", "https://www.clustal.org/privacy-control"],
  ["PrivateEye", "https://www.privateeye.com/", "https://www.privateeye.com/removal"],
  ["VoterRecords", "https://voterrecords.com/", "https://voterrecords.com/"],
];
const EXTRAS = [
  ["Google's Results about you", "Google watches for your phone, address and email in search and lets you remove results.", "https://myactivity.google.com/results-about-you", "Turn it on"],
  ["Stop prescreened credit offers", "Ends the sale of your credit file for card and insurance mailers.", "https://www.optoutprescreen.com/", "Opt out"],
  ["Freeze your credit", "Stops anyone opening accounts with data that already leaked. Do Equifax, Experian and TransUnion.", "https://consumer.ftc.gov/articles/credit-freezes-and-fraud-alerts", "See how"],
];

let db, mcp, sample, brokers = [], me = null, running = false, stopped = false, shown = PAGE, loaded = false;
const req = new Map(), finds = new Map(), tab = (() => { // survives a reload, so the page doesn't lock itself out of its own sending lease
  const fresh = Math.random().toString(36).slice(2);
  try { const old = sessionStorage.getItem("tab"); if (old) return old; sessionStorage.setItem("tab", fresh); } catch {}
  return fresh;
})();

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null && k !== "")); return n; };
const link = (text, href, cls = "btn") => el("a", { className: cls, textContent: text, href, target: "_blank", rel: "noopener noreferrer" });
const safeUrl = u => { try { const x = new URL(String(u)); return x.protocol === "https:" ? x.href : ""; } catch { return ""; } };
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const under = (h, site) => h === site || h.endsWith("." + site);
const say = (id, text) => { $(id).textContent = text || ""; $(id).hidden = !text; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const when = t => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const plural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

const st = b => req.get(b.id)?.state || "new";
const LABEL = { new: "", sending: "Sending", sent: "Asked", unsure: "Not sure it sent", failed: "Email didn't go through", replied: "Replied", need: "Needs you", done: "Done" };
const isNew = b => !b.form && st(b) === "new";
const inFlight = b => ["sent", "sending", "unsure", "replied", "need"].includes(st(b));
const sentToday = () => [...req.values()].filter(r => r.at && Date.now() - r.at < DAY).length;
const late = b => ["sent"].includes(st(b)) && Date.now() - (req.get(b.id).at || 0) > CHASE_DAYS * DAY;

function letter(b, listing, chase) {
  const law = LAW.has(me.state) ? `I live in ${me.state} and I'm making this request under ${me.state}'s consumer privacy law.`
    : "Please handle this under your privacy policy and any law that applies to you.";
  const many = b.names.length > 1 ? ` This covers ${b.names.join(", ")}.` : "";
  return {
    subject: `${chase ? "Second request: delete" : "Delete"} my personal data (${b.names[0]})`,
    body: [
      "Hello,",
      chase ? "I wrote to you more than 45 days ago and haven't had an answer. Please delete all the personal information you hold about me, and stop selling or sharing it." + many
        : "Please delete all the personal information you hold about me, and stop selling or sharing it." + many,
      `Name: ${me.name}\nCity and state: ${me.city}, ${me.state}\nEmail: ${me.email}` + (listing ? `\nPage showing my details: ${listing}` : ""),
      law,
      "Please also keep me on your suppression list so I'm not added again, and pass this request to anyone you sold or shared my data with.",
      "Reply to this email when it's done. If you're refusing, please tell me why. These details are only for finding my record, so please don't use them for anything else.",
      `Thank you,\n${me.name}`,
    ].join("\n\n"),
  };
}

function ask(title, note, text, yes) {
  $("dt").textContent = title; $("dn").textContent = note; $("dp").textContent = text; $("dy").textContent = yes;
  $("dlg").showModal();
  return new Promise(res => {
    const end = v => { $("dy").onclick = $("dx").onclick = $("dlg").oncancel = null; $("dlg").close(); res(v); };
    $("dy").onclick = () => end(true); $("dx").onclick = () => end(false); $("dlg").oncancel = () => end(false);
  });
}

const write = async (b, data) => { const next = { ...req.get(b.id), ...data }; await db.doc("requests/" + b.id).set(next); req.set(b.id, next); };
const NEVER_RAN = new Set(["approval_required", "consent_required", "not_granted", "needs_reauth", "server_not_connected", "server_not_found", "selection_required", "blocked_by_policy", "self_only", "not_in_manifest", "bad_request", "transform_error", "capability_disabled", "capability_removed", "rate_limited", "held_export"]);
const why = e => ({
  approval_required: "Gmail needs your OK to send. Press the button again and choose Allow. If you're offered \"always allow\", that saves you a tap for every company.",
  consent_required: "Allow Gmail for this page, then press the button again.",
  not_granted: "This page isn't allowed to use Gmail yet. Reload it and allow Gmail.",
  needs_reauth: "Gmail needs you to sign in again in Claude's connector settings.",
  server_not_connected: "Gmail isn't connected. Connect it in Claude's connector settings, then come back.",
  blocked_by_policy: "Sending is turned off for Gmail in your connector settings.",
}[e?.code] || (NEVER_RAN.has(e?.code) ? "Gmail refused that. Try again in a few minutes." : "Lost touch with Gmail partway through."));

async function send(queue, { chase = false, listing = "", again = false } = {}) {
  if (running || !queue.length) return;
  if (!mcp) { say("say", "Gmail isn't available here. Open this page in Claude with Gmail connected."); return; }
  running = true; stopped = false; draw();
  let ok = 0, bad = 0, streak = [], msg = "";
  const undo = async (b, before) => { if (before) { await db.doc("requests/" + b.id).set(before); req.set(b.id, before); } else { await db.doc("requests/" + b.id).delete(); req.delete(b.id); } };
  try {
    for (const b of queue) {
      if (stopped) { msg = "Stopped."; break; }
      const lease = await db.doc("app/sender").acquire({ holder: tab, ttlMs: 180000 });
      if (!lease.acquired) { msg = "Already sending from another open copy of this page."; break; }
      // Fresh read, so a request made on another device is never sent twice.
      const now = (await db.doc("requests/" + b.id).get()).data();
      if (now) req.set(b.id, now); else req.delete(b.id);
      if (chase ? !late(b) : !(again ? ["new", "failed", "done"] : ["new", "failed"]).includes(st(b))) continue;
      const before = now ? { ...now } : null;
      say("say", `Asking ${b.names[0]}. ${ok + bad + 1} of ${queue.length}. Keep this page open.`);
      await write(b, { state: "sending", at: Date.now(), listing: listing || now?.listing || "" });
      const m = letter(b, listing || now?.listing, chase);
      try {
        const r = await mcp.callTool("Gmail", "send_message", { to: [b.email], subject: m.subject, body: m.body, ...(chase && before?.thread ? { replyThreadId: before.thread } : {}) });
        let p = r?.payload; if (typeof p === "string") { try { p = JSON.parse(p); } catch { p = {}; } }
        await write(b, { state: "sent", at: Date.now(), thread: p?.threadId || before?.thread || "", asks: (before?.asks || 0) + 1, note: "" });
        ok++; streak = [];
      } catch (e) {
        if (NEVER_RAN.has(e?.code)) {
          await undo(b, before); msg = why(e); break;
        }
        if (e?.code === "tool_error") {
          await write(b, { state: "failed", at: 0 }); bad++; streak.push([b, before]);
          // Three in a row is Gmail's limit, not three bad addresses, so put them back in the queue.
          if (streak.length >= 3) { for (const x of streak) await undo(...x); bad -= streak.length; msg = "Gmail turned down three in a row, so I stopped. You may have hit its daily limit. Try again tomorrow."; break; }
        } else { await write(b, { state: "unsure" }).catch(() => {}); msg = why(e) + " \"Check replies\" will work out whether the last one went."; break; }
      }
      draw();
      if (b !== queue.at(-1)) await wait(GAP);
    }
  } catch { msg = "Couldn't save your progress, so I stopped sending."; }
  running = false;
  const sum = ok || bad ? `Asked ${plural(ok, "company", "companies")}.` + (bad ? ` ${bad} didn't go through.` : "") : "";
  say("say", [sum, msg].filter(Boolean).join(" ") || "Those were already asked.");
  draw();
}

async function blast() {
  const room = Math.max(0, DAILY - sentToday());
  const queue = brokers.filter(isNew).slice(0, room);
  if (!queue.length) return;
  if (!me.agreed) {
    const m = letter(queue[0]);
    const yes = await ask(`Send ${plural(queue.length, "email", "emails")} from your Gmail?`,
      `Each company gets its own email like this one. It shares your name, city, state and email with them, because they can't find your record without it.`,
      `To: ${queue[0].email}\nSubject: ${m.subject}\n\n${m.body}`, `Send ${queue.length}`);
    if (!yes) return;
    me = { ...me, agreed: Date.now() };
    await db.doc("app/me").set(me).catch(() => {});
  }
  send(queue);
}
async function one(b, listing = "", again = false) {
  const m = letter(b, listing);
  if (await ask(`Ask ${b.names[0]} to delete you?`, "This goes from your Gmail.", `To: ${b.email}\nSubject: ${m.subject}\n\n${m.body}`, "Send")) send([b], { listing, again });
}
async function chase() {
  const queue = brokers.filter(late).slice(0, Math.max(0, DAILY - sentToday()));
  if (!queue.length) return;
  const m = letter(queue[0], "", true);
  if (await ask(`Send ${plural(queue.length, "reminder", "reminders")}?`, "These companies haven't answered in 45 days.", `To: ${queue[0].email}\nSubject: ${m.subject}\n\n${m.body}`, `Send ${queue.length}`)) send(queue, { chase: true });
}

/* ---------- finding pages ---------- */
const brokerFor = h => brokers.find(b => b.sites.some(s => under(h, s)));
async function scan() {
  $("scan").disabled = true; say("scansay", "Searching. This can take a couple of minutes.");
  try {
    const lim = await sample?.limits().catch(() => null);
    if (!lim?.webSearch) { say("scansay", "Web search isn't available here. Use the Google searches below instead."); return; }
    const got = await sample.json(`I'm ${me.name} and I live in ${me.city}, ${me.state}. I'm looking for web pages that expose MY OWN personal details so I can have them removed. Search the web for my name with my city or state, and for my name on people-search sites (Spokeo, Whitepages, TruePeopleSearch, FastPeopleSearch, Radaris, Nuwber, BeenVerified, MyLife, ClustrMaps and similar), and in public records and old profiles.
Only include pages that really appear in your search results. Never guess or build a URL. Leave out pages clearly about someone else with the same name, and leave out the sites' home pages.
Reply with only a JSON array, at most 25 items, like:
[{"url":"https://...","site":"Example","shows":["home address","phone"],"sure":"likely"}]
"shows" lists kinds of detail, never the details themselves. "sure" is "likely" if name and place both match, otherwise "maybe". If nothing is found reply [].`, { webSearch: true, cache: false });
    let n = 0;
    for (const g of Array.isArray(got) ? got.slice(0, 25) : []) {
      const url = safeUrl(g?.url); if (!url || [...finds.values()].some(f => f.url === url && f.state !== "gone")) continue; // a page marked gone that turns up again is a new listing
      const id = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url)))].slice(0, 8).map(x => x.toString(16).padStart(2, "0")).join("");
      const doc = { url, site: String(g.site || hostOf(url)).slice(0, 60), shows: (Array.isArray(g.shows) ? g.shows : []).slice(0, 6).map(s => String(s).slice(0, 40)), sure: g.sure === "likely" ? "likely" : "maybe", state: "open", at: Date.now() };
      await db.doc("finds/" + id).set(doc); finds.set(id, doc); n++;
    }
    say("scansay", n ? `Found ${plural(n, "new page", "new pages")}. Check each one is really you.` : "No new pages turned up. Search engines miss many people-search listings, so ask those companies anyway.");
    drawFinds();
  } catch (e) {
    say("scansay", e?.code === "rate_limited" ? "You've hit your Claude usage limit. Try again later." : ["not_granted", "sampling_disabled", "capability_disabled"].includes(e?.code) ? "This page isn't allowed to ask Claude. Use the Google searches below instead." : "The search didn't finish. Try again.");
  } finally { $("scan").disabled = false; }
}
const setFind = async (id, state) => { const d = { ...finds.get(id), state }; await db.doc("finds/" + id).set(d); finds.set(id, d); drawFinds(); };
function drawFinds() {
  const open = [...finds].filter(([, f]) => f.state === "open").sort((a, b) => (a[1].sure > b[1].sure) - (a[1].sure < b[1].sure));
  $("finds").hidden = !open.length;
  $("finds").replaceChildren(...open.map(([id, f]) => {
    const url = safeUrl(f.url), b = brokerFor(hostOf(url)), acts = el("span", { className: "row" });
    if (b && !b.form && ["new", "failed"].includes(st(b))) acts.append(el("button", { className: "go", textContent: "Delete", onclick: () => one(b, url) }));
    else if (b && !b.form && st(b) === "done" && f.at > (req.get(b.id).at || 0)) acts.append(el("button", { className: "go", textContent: "Delete again", onclick: () => one(b, url, true) }));
    else if (b && st(b) !== "new") acts.append(el("span", { className: "st", textContent: LABEL[st(b)] }));
    else if (b) acts.append(link("Open opt-out form", b.optout));
    else {
      const known = FORMS.find(x => under(hostOf(url), hostOf(x[1])));
      acts.append(link(known ? "Open opt-out form" : "Hide from Google", known ? known[2] : "https://support.google.com/websearch/answer/12719076"));
    }
    acts.append(el("button", { textContent: "Gone", onclick: () => setFind(id, "gone") }), el("button", { textContent: "Not me", onclick: () => setFind(id, "notme") }));
    return el("li", {}, el("span", {}, el("b", {}, url ? link(f.site, url, "") : f.site), el("small", { textContent: [(f.shows || []).join(", "), f.sure === "likely" ? "Probably you" : "Might be you"].filter(Boolean).join(". ") }), el("small", { textContent: hostOf(url) })), acts);
  }));
  const q = s => "https://www.google.com/search?q=" + encodeURIComponent(s);
  $("look").replaceChildren("Or search Google yourself: ", link("name and city", q(`"${me.name}" "${me.city}"`), ""), ", ", link("address and phone listings", q(`"${me.name}" ${me.state} address phone relatives`), ""), ", ", link("your email", q(`"${me.email}"`), ""), ".");
}

/* ---------- replies ---------- */
const text = r => { let p = r?.payload; if (typeof p === "string") { try { p = JSON.parse(p); } catch { p = {}; } } return p || {}; };
const gmail = async (query, pageToken) => text(await mcp.callTool("Gmail", "search_threads", { query, pageSize: 50, view: "THREAD_VIEW_SUMMARY", ...(pageToken ? { pageToken } : {}) }, { cache: false }));
const addr = s => { const m = String(typeof s === "object" && s ? s.email || s.address || "" : s || "").toLowerCase().match(/[^\s<>"]+@[^\s<>"]+/); return m ? m[0] : ""; };
const plain = s => new DOMParser().parseFromString(String(s || ""), "text/html").body.textContent; // Gmail encodes snippets
const same = (a, b) => { const k = x => { const [u, h] = x.toLowerCase().split("@"); return (h === "gmail.com" ? u.replace(/\./g, "") : u) + "@" + h; }; return k(a) === k(b); };
function judge(from, t) {
  if (/mailer-daemon|postmaster/.test(from)) return "failed";
  if (/verif(y|ication)|confirm (your|this|that)|click (here|the|on)|additional information|more information|complete the|fill (in|out)|web ?form|identity/i.test(t)) return "need";
  if (/(has|have) been (deleted|removed|suppressed|erased|opted out)|(no|not|any) (matching )?(record|data|information)s? (was |were )?(found|matching|about|on you)|unable to (locate|find)|(did not|didn't|could not|couldn't) (find|locate)/i.test(t)) return "done";
  return "replied";
}
async function check() {
  if (!mcp) { say("checksay", "Gmail isn't available here. Open this page in Claude with Gmail connected."); return; }
  $("check").disabled = true; say("checksay", "Reading replies in Gmail.");
  let n = 0;
  const take = async (b, msg, t) => {
    const from = addr(msg.sender), when = Date.parse(msg.date) || 0, r = req.get(b.id);
    if (!r || r.state === "done" || !from || msg.labelIds?.includes("SENT") || same(from, me.email) || (r.seen || 0) >= when) return;
    const snip = plain(msg.snippet), words = `${(msg.subject || "").replace(/^.*my personal data \(.*$/, "")} ${snip}`;
    await write(b, { state: judge(from, words), note: (snip || msg.subject || "").slice(0, 220), mail: safeUrl(t.viewUrl || msg.viewUrl), seen: when });
    n++;
  };
  try {
    const asked = brokers.filter(b => req.has(b.id) && st(b) !== "new");
    if (!asked.length) { say("checksay", "Nothing has been sent yet."); return; }
    // Was an uncertain send really sent?
    for (const b of asked.filter(b => st(b) === "unsure" || (st(b) === "sending" && Date.now() - req.get(b.id).at > 3e5))) {
      const hit = (await gmail(`in:sent to:${b.email} subject:"my personal data"`)).threads?.[0];
      if (hit) await write(b, { state: "sent", thread: hit.id }); else { await db.doc("requests/" + b.id).delete(); req.delete(b.id); }
    }
    const byThread = new Map(asked.filter(b => req.get(b.id)?.thread).map(b => [req.get(b.id).thread, b]));
    let token;
    for (let i = 0; i < 40; i++) {
      const p = await gmail('subject:"my personal data" newer_than:1y', token);
      for (const t of p.threads || []) { const b = byThread.get(t.id), m = t.messages?.at(-1); if (b && m) await take(b, m, t); }
      token = p.nextPageToken; if (!token) break;
    }
    // Ticket systems often answer in a new thread, so look by the company's own domain as well.
    const since = new Date(Math.min(...asked.map(b => req.get(b.id)?.at || Date.now())) - DAY), d = `${since.getFullYear()}/${since.getMonth() + 1}/${since.getDate()}`;
    const mailHost = b => b.email.split("@")[1], open = asked.filter(b => req.has(b.id) && st(b) !== "done" && !/^(gmail|outlook|yahoo)\./.test(mailHost(b)));
    for (let i = 0; i < open.length; i += 20) {
      say("checksay", `Reading replies in Gmail. ${Math.min(i + 20, open.length)} of ${open.length} companies.`);
      const part = open.slice(i, i + 20), hosts = [...new Set(part.flatMap(b => [mailHost(b), ...b.sites.slice(0, 2)]))];
      const p = await gmail(`from:(${hosts.join(" OR ")}) after:${d} {privacy delete deletion "your request" "personal information" "opt out"} -category:promotions`);
      for (const t of p.threads || []) {
        const m = t.messages?.at(-1); if (!m || byThread.has(t.id)) continue;
        const h = addr(m.sender).split("@")[1] || "", b = part.find(b => under(h, mailHost(b)) || b.sites.some(s => under(h, s)));
        if (b && Date.parse(m.date) >= (req.get(b.id)?.at || 0) - 6e4) await take(b, m, t);
      }
    }
    say("checksay", n ? `${plural(n, "new reply", "new replies")}.` : "No new replies. Companies often take up to 45 days.");
  } catch (e) { say("checksay", why(e)); }
  finally { $("check").disabled = false; draw(); }
}

/* ---------- drawing ---------- */
const mark = (b, state) => write(b, { state }).then(draw, () => say("say", "Couldn't save that. Try again."));
function brokerRow(b, withNote) {
  const s = st(b), r = req.get(b.id), acts = el("span", { className: "row" });
  if (LABEL[s]) acts.append(el("span", { className: "st", textContent: LABEL[s] + (r?.at && s === "sent" ? " " + when(r.at) : "") }));
  if (r?.mail && ["need", "replied", "failed"].includes(s)) acts.append(link("Open email", r.mail));
  if ((s === "new" || s === "failed") && !b.form) acts.append(el("button", { textContent: s === "failed" ? "Try again" : "Delete", disabled: running, onclick: () => one(b) }));
  if (b.form && s === "new" || s === "failed" || s === "need") { const u = safeUrl(b.optout); if (u) acts.append(link("Open form", u)); }
  if (["need", "replied", "sent"].includes(s) || (b.form && s === "new")) acts.append(el("button", { textContent: "Mark done", onclick: () => mark(b, "done") }));
  if (s === "done") acts.append(el("button", { textContent: "Undo", onclick: () => r?.asks ? mark(b, "sent") : db.doc("requests/" + b.id).delete().then(() => { req.delete(b.id); draw(); }) }));
  const facts = [b.flags.join(", "), b.done ? `Honored ${b.done.toLocaleString()} deletion requests in 2024` : ""].filter(Boolean).join(". ");
  return el("li", {}, el("span", {}, el("b", { textContent: b.names.join(", ") }), el("small", { textContent: b.sites.slice(0, 4).join(", ") }),
    el("small", { textContent: withNote ? r?.note || "" : facts && facts[0].toUpperCase() + facts.slice(1) })), acts);
}
function filtered() {
  const q = $("q").value.trim().toLowerCase(), f = $("f").value;
  return brokers.filter(b => (!q || (b.names.join(" ") + " " + b.sites.join(" ")).toLowerCase().includes(q)) &&
    ({ all: true, people: b.people, new: st(b) === "new", wait: ["sent", "sending", "unsure", "replied"].includes(st(b)), need: ["need", "failed"].includes(st(b)), done: st(b) === "done" })[f]);
}
function drawList() {
  const all = filtered();
  $("list").replaceChildren(...(all.length ? all.slice(0, shown).map(b => brokerRow(b)) : [el("li", {}, "Nothing matches.")]));
  $("more").hidden = all.length <= shown; $("more").textContent = `Show more (${all.length - Math.min(shown, all.length)} left)`;
}
function drawForms() {
  $("formlist").replaceChildren(...FORMS.map(([name, look, form, mac, tip]) => {
    const id = "form-" + name.toLowerCase().replace(/[^a-z]+/g, "-"), done = req.get(id)?.state === "done";
    const flip = () => (done ? db.doc("requests/" + id).delete().then(() => req.delete(id)) : db.doc("requests/" + id).set({ state: "done", at: 0 }).then(() => req.set(id, { state: "done", at: 0 }))).then(draw, () => say("say", "Couldn't save that. Try again."));
    return el("li", {}, el("span", {}, el("b", { textContent: name }), mac ? el("small", { textContent: "RW HQ on your Mac also tries this one, so check there first" }) : tip ? el("small", { textContent: tip }) : ""),
      el("span", { className: "row" }, done ? el("span", { className: "st", textContent: "Done" }) : link("Look me up", look), done || look === form ? "" : link("Open form", form), el("button", { textContent: done ? "Undo" : "Mark done", onclick: flip })));
  }));
}
function draw() {
  if (!brokers.length) return;
  $("wall").replaceChildren(...brokers.map(b => el("i", { className: st(b) === "done" ? "done" : inFlight(b) ? "asked" : "", title: b.names[0] })));
  if (!loaded || !me) return;
  const asked = brokers.filter(b => inFlight(b) || st(b) === "done").length, left = brokers.filter(isNew).length, room = Math.max(0, DAILY - sentToday()), n = Math.min(left, room);
  const need = brokers.filter(b => ["need", "failed"].includes(st(b))), rep = brokers.filter(b => st(b) === "replied"), old = brokers.filter(late).length;
  $("title").textContent = asked ? `${asked} of ${brokers.length} asked to delete you` : `${brokers.length} places trade in people's data. Get out of them.`;
  $("lead").textContent = asked ? [need.length ? `${plural(need.length, "company needs", "companies need")} something from you.` : "", `${brokers.filter(b => st(b) === "done").length} done.`].filter(Boolean).join(" ")
    : `One tap emails a deletion request to each one from your Gmail, ${DAILY} a day so Gmail doesn't block you.` + (LAW.has(me.state) ? "" : ` ${me.state} has no general privacy law that forces them to agree, though many delete for anyone who asks.`);
  if (me.state === "California") $("lead").append(" You also have a faster way: ", link("the state's DROP tool", "https://privacy.ca.gov/drop/", ""), " asks every registered broker at once.");
  $("blast").textContent = running ? "Sending" : left && !n ? "More tomorrow" : left ? `Delete me from ${asked ? "the next" : "the first"} ${n}` : "Everyone's been asked";
  $("blast").disabled = running || !n; $("stop").hidden = !running; $("edit").disabled = running;
  $("chase").hidden = !old; $("chase").textContent = `Remind ${plural(old, "company", "companies")} that never answered`; $("chase").disabled = running;
  $("replies").hidden = !(need.length + rep.length); $("replies").replaceChildren(...[...need, ...rep].slice(0, 100).map(b => brokerRow(b, true)));
  drawFinds(); drawForms(); drawList();
}
function edit(on) {
  $("who").hidden = !on; $("main").hidden = $("rest").hidden = on;
  if (on) {
    $("title").textContent = "Get your personal data deleted";
    $("lead").textContent = "Enter the details companies need to find your record. That's all they'll get.";
    for (const k of ["name", "email", "city", "state"]) $(k).value = me?.[k] || "";
  } else draw();
}

/* ---------- start ---------- */
$("state").append(el("option", { value: "", textContent: "Choose" }), ...STATES.map(s => el("option", { value: s, textContent: s })));
$("extras").append(...EXTRAS.map(([t, d, u, a]) => el("li", {}, el("span", {}, el("b", { textContent: t }), el("small", { textContent: d })), link(a, u))));
$("who").onsubmit = async e => {
  e.preventDefault(); $("save").disabled = true;
  const clean = k => $(k).value.replace(/\s+/g, " ").trim(), next = { ...me, name: clean("name"), email: clean("email"), city: clean("city"), state: $("state").value };
  try { await db.doc("app/me").set(next); me = next; edit(false); } catch { $("lead").textContent = "Couldn't save that. Try again."; }
  $("save").disabled = false;
};
$("blast").onclick = blast; $("stop").onclick = () => { stopped = true; say("say", "Stopping after this one."); };
$("edit").onclick = () => edit(true); $("scan").onclick = scan; $("check").onclick = check; $("chase").onclick = chase;
$("q").oninput = $("f").onchange = () => { shown = PAGE; drawList(); };
$("more").onclick = () => { shown += 60; drawList(); };
addEventListener("claude:export", e => e.detail.setRows("#list", brokers.map(b => ({ Company: b.names.join(", "), Sites: b.sites.join(", "), Status: LABEL[st(b)] || "Not asked", Email: b.email, "Opt-out page": b.optout }))));

(async () => {
  try { brokers = await (await fetch("brokers.json")).json(); } catch { $("lead").textContent = "Couldn't load the company list. Reload the page."; return; }
  draw();
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
  use("mcp").then(x => { mcp = x; }); use("sample").then(x => { sample = x; });
  db = await use("db");
  if (!db) { $("lead").textContent = "Open this page in Claude to use it. It needs your Claude account to save progress and send from your Gmail."; return; }
  const slow = setTimeout(() => { if (!loaded) $("lead").textContent = "Still trying to reach your saved progress."; }, 10000);
  let gotMe = false, gotReq = false;
  const ready = () => { if (gotMe && gotReq && !loaded) { loaded = true; clearTimeout(slow); edit(!(me?.name && me.city && me.state && me.email)); } };
  const dead = () => { clearTimeout(slow); $("lead").textContent = "Lost the connection to your saved progress. Reload the page."; $("blast").disabled = true; };
  // Only trust snapshots the store has confirmed, so nobody is asked twice from a stale copy.
  db.doc("app/me").onSnapshot(s => { if (s.metadata.fromCache) return; me = s.exists ? { ...s.data() } : null; gotMe = true; ready(); if (loaded && $("who").hidden && me) draw(); }, dead);
  const fill = (map, s) => { map.clear(); for (const d of s.docs) map.set(d.id, d.data()); };
  db.collection("requests").limit(1000).onSnapshot(s => { if (s.metadata.fromCache || running) return; fill(req, s); gotReq = true; ready(); if (loaded && me && $("who").hidden) draw(); }, dead);
  db.collection("finds").limit(300).onSnapshot(s => { if (s.metadata.fromCache) return; fill(finds, s); if (loaded && me && $("who").hidden) drawFinds(); }, () => {});
})();
}
