{
const $ = id => document.getElementById(id);
const AUTO = 15 * 6e4, DAILY = 250, GAP = 2500, CHASE_DAYS = 45, DAY = 864e5, PAGE = 30;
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

let db, mcp, sample, comments, brokers = [], me = null, running = false, stopped = false, shown = PAGE, loaded = false, show = "all", kept = {};
let synced = 0, checked = 0; try { checked = +localStorage.getItem("checked") || 0; } catch {}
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
const clock = t => new Date(t).toLocaleString(undefined, { ...(new Date(t).toDateString() === new Date().toDateString() ? {} : { month: "short", day: "numeric" }), hour: "numeric", minute: "2-digit" });
const stamp = () => say("fresh", synced ? `Updated ${clock(synced)}.` + (checked ? ` Gmail checked ${clock(checked)}.` : "") : "");
const plural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

const st = b => req.get(b.id)?.state || "new";
const LABEL = { new: "", sending: "Sending", sent: "Asked", unsure: "Not sure it sent", failed: "Email didn't go through", replied: "Replied", need: "Needs you", done: "Done", skipped: "Skipped" };
const isNew = b => !b.form && st(b) === "new";
const inFlight = b => ["sent", "sending", "unsure", "replied", "need", "skipped"].includes(st(b));
const needy = b => ["need", "failed"].includes(st(b)), withClaude = b => needy(b) && !!req.get(b.id).help;
const sentToday = () => [...req.values()].filter(r => r.at && Date.now() - r.at < DAY).length;
const nextRoom = () => Math.min(...[...req.values()].filter(r => r.at && Date.now() - r.at < DAY).map(r => r.at)) + DAY;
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
  $("dlg").showModal(); $("dlg").scrollTop = 0; // focus lands on the button, but the top says what you are agreeing to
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
      if (chase ? !late(b) : !(again ? ["new", "failed", "need", "done"] : ["new", "failed"]).includes(st(b))) continue;
      const before = now ? { ...now } : null;
      say("say", `Asking ${b.names[0].replace(/\.$/, "")}. ${ok + bad + 1} of ${queue.length}. Keep this page open.`); $("bar").style.width = `${(ok + bad) / queue.length * 100}%`;
      await write(b, { state: "sending", at: Date.now(), listing: listing || now?.listing || "" });
      const m = letter(b, listing || now?.listing, chase);
      try {
        const r = await mcp.callTool("Gmail", "send_message", { to: [b.email], subject: m.subject, body: m.body, ...(chase && before?.thread ? { replyThreadId: before.thread } : {}) });
        let p = r?.payload; if (typeof p === "string") { try { p = JSON.parse(p); } catch { p = {}; } }
        await write(b, { state: "sent", at: Date.now(), thread: p?.threadId || before?.thread || "", asks: (before?.asks || 0) + 1, note: "", form: "", bounced: false, ask: "", reply: null, own: false, pick: "", risk: "", payoff: "", phone: false, help: 0 });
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
  running = false; $("bar").style.width = "0";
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
    return el("li", { className: "item" }, el("span", {}, el("b", {}, url ? link(f.site, url, "") : f.site), el("small", { textContent: [(f.shows || []).join(", "), f.sure === "likely" ? "Probably you" : "Might be you"].filter(Boolean).join(". ") }), el("small", { textContent: hostOf(url) })), acts);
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
const DAEMON = /mailer-daemon|postmaster/;
const PORTALS = ["onetrust.com"]; // form hosts many companies use
const HELPDESK = /\.(zendesk\.com|atlassian\.net|freshdesk\.com)$/;
// Just the company's own words: no markup, and nothing quoted from the request it answers.
const own = s => { const t = String(s || "").replace(/<(style|title|script)\b[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|div|td)>|<br\s*\/?>/gi, "\n\n").replace(/<\/?[a-z][a-z0-9]*(\s[^<>]*)?\/?>|<mailto:[^>]*>/gi, " "), i = t.search(/>?\s*Please delete all the personal\s+information you hold/i); return (i < 0 ? t : t.slice(0, i)).replace(/\n\s*\n/g, "\u2029").replace(/[^\S\u2029]+/g, " ").trim(); };
const sentences = t => t.replace(/<?https?:\/\/[^\s<>]+>?/g, " (link) ").split(/(?<=[.!?])\s+|\u2029/).map(x => x.trim()).filter(Boolean);
const BLOCKED = /\b(not|cannot|can't|don't|unable to|no longer)\b.{0,50}\b(process|processed|accept|accepted|monitored|handle|handled|exercise|made through)\b/i;
const TODO = /\b(submit|submitted|resubmit|complete|fill|use|using|visit|follow)\b.{0,140}(\bforms?\b|webform|portal|link below|opt.?out|self-service|instructions|\(link\))|requests? (must|can|should|may) be (submitted|made)|please (\w+ )?(forward|resubmit|verify|confirm)|respond to this email with|click (here|the (link|button))/i;
const NOT_YET = /\bif (we|further|additional|it|your)\b|\bwe (may|might)\b|no further action|may also be (submitted|made)|for more information|to learn more|privacy policy at|can be found in|future requests|help center|frequently asked|^.{0,20}if you have submitted/i;
const GONE = /\b(have|has|was|were) (been )?(processed|completed|fulfilled) your (deletion|delete|removal|erasure|request to (delete|erase|remove|opt[- ]out))|\b(we|we've) (completed|fulfilled|processed) your (deletion |removal |opt-out )?request to (delete|erase|remove|opt[- ]out)|\byour (deletion |removal |opt-out )?request( to [\w -]{3,30})? (has|have) been (processed and )?(completed|fulfilled)|\b(has|have) been (successfully |permanently )?(deleted|removed|suppressed|erased|redacted|opted out)|\b(we|was|were) (deleted|removed|erased)\b|\b(no|not any) (matching )?(records?|data|information|profile)( \w+){0,3} (found|matching|about you|on you)|(unable to|did not|didn't|could not|couldn't) (locate|find)/i;
const LINK = /\b(verify|confirm)\b.{0,60}\b(email|owner|identity|request)\b/i; // a link to click, which anything they send afterwards makes old news
const IDLE = /\bno (further |additional )?action (is )?(required|necessary|needed)/i;
// Ad companies that hold no names, only a phone's advertising ID. An iPhone never shows that ID, and has none once tracking is off.
const ADID = /\b(only|must|without|necessary|need)\b.{0,120}\b(advertising id|maid\b|device id)|\b(advertising id\w*|maid|device id)\b.{0,60}\b(necessary|required)/i;
const ADS = { own: true, pick: "skip", ask: "They don't know you by name, only by your phone's ad ID, which an iPhone doesn't show you.", risk: "Low, but you'd be tying your name to that ID.", payoff: "Low. On an iPhone, turning off Allow Apps to Request to Track (Settings, Privacy & Security, Tracking) removes the ID for every app at once." };
function judge(from, t) {
  if (DAEMON.test(from)) return "failed";
  const all = sentences(t);
  const idle = all.some(x => IDLE.test(x));
  if (all.some(x => (BLOCKED.test(x) && !idle) || (TODO.test(x) && !NOT_YET.test(x)))) return "need";
  if (all.some(x => GONE.test(x) && !/\b(if|once|when|whether|after|until|may|confirm that)\b/i.test(x))) return "done";
  return "replied";
}
// The form a reply points to, but only on the company's own site or a known form host.
function formIn(b, from, t) {
  const homes = [...b.sites, b.email.split("@")[1], from.split("@")[1], ...PORTALS].filter(h => h && !HELPDESK.test("." + h) && !/^(gmail|outlook|yahoo)\./.test(h));
  const urls = (String(t).match(/https:\/\/[^\s<>"')\]]+/g) || []).map(u => safeUrl(u.replace(/[.,;]+$/, ""))).filter(u => u && homes.some(h => under(hostOf(u), h)));
  return urls.find(u => /removal|remove|opt-?_?out|suppress|dsar|web-?form|privacy-?re(quest|sponse)|data-subject|consumer-|rights|requests/i.test(new URL(u).pathname)) || "";
}
async function check() {
  if ($("check").disabled) return;
  if (!mcp) { say("checksay", "Gmail isn't available here. Open this page in Claude with Gmail connected."); return; }
  $("check").disabled = true; say("checksay", "Reading replies in Gmail.");
  const RANK = { replied: 1, failed: 2, need: 3, done: 4 };
  const threads = new Map(), best = new Map();
  const collect = async (query, pages) => {
    let token;
    for (let i = 0; i < pages; i++) {
      const p = await gmail(query, token);
      for (const t of p.threads || []) threads.set(t.id, t);
      token = p.nextPageToken; if (!token) break;
    }
  };
  try {
    const asked = brokers.filter(b => req.has(b.id) && st(b) !== "new");
    if (!asked.length) { say("checksay", "Nothing has been sent yet."); return; }
    // Was an uncertain send really sent?
    for (const b of asked.filter(b => st(b) === "unsure" || (st(b) === "sending" && Date.now() - req.get(b.id).at > 3e5))) {
      const hit = (await gmail(`in:sent to:${b.email} subject:"my personal data"`)).threads?.[0];
      if (hit) await write(b, { state: "sent", thread: hit.id }); else { await db.doc("requests/" + b.id).delete(); req.delete(b.id); }
    }
    const open = asked.filter(b => req.has(b.id) && !["done", "skipped"].includes(st(b))), mailHost = b => b.email.split("@")[1];
    const byThread = new Map(open.filter(b => req.get(b.id).thread).map(b => [req.get(b.id).thread, b]));
    const since = new Date(Math.min(...open.map(b => req.get(b.id).at || Date.now())) - DAY), d = `${since.getFullYear()}/${since.getMonth() + 1}/${since.getDate()}`;
    // Replies come back in the same thread, in a new one, from a help desk, or as a bounce.
    await collect(`subject:"my personal data" after:${d}`, 40);
    await collect(`from:(mailer-daemon OR postmaster) after:${d}`, 4);
    const about = '{privacy delete deletion "your request" "personal information" "opt out"}';
    await collect(`from:(zendesk.com OR atlassian.net OR freshdesk.com) after:${d} ${about}`, 4);
    const hosted = open.filter(b => !/^(gmail|outlook|yahoo)\./.test(mailHost(b)));
    for (let i = 0; i < hosted.length; i += 20) {
      say("checksay", `Looking for replies in Gmail. ${Math.min(i + 20, hosted.length)} of ${hosted.length} companies.`);
      const hosts = [...new Set(hosted.slice(i, i + 20).flatMap(b => [mailHost(b), ...b.sites.slice(0, 2)]))];
      await collect(`from:(${hosts.join(" OR ")}) after:${d} ${about} -category:promotions`, 2);
    }
    const owner = (m, t) => {
      const from = addr(m.sender), h = from.split("@")[1] || "", subject = plain(m.subject).toLowerCase();
      return byThread.get(t.id) || open.find(b => subject.includes(`my personal data (${b.names[0].toLowerCase()})`))
        || open.find(b => under(h, mailHost(b)) || b.sites.some(s => under(h, s)))
        || (HELPDESK.test(h) ? open.find(b => b.sites.some(s => [s.split(".").at(-2), s.replace(/\W/g, "")].includes(h.split(".")[0].replace(/\W/g, "")))) : null);
    };
    const mine = m => m.labelIds?.includes("SENT") || same(addr(m.sender), me.email);
    const fresh = (b, m) => { const r = req.get(b.id), t = Date.parse(m.date) || 0; return t > (r.seen || 0) && t >= (r.at || 0) - 6e4; };
    const list = [...threads.values()].filter(t => { const m = t.messages?.at(-1); if (!m || !addr(m.sender) || mine(m)) return false; if (DAEMON.test(m.sender)) return true; const b = owner(m, t); return b && fresh(b, m); });
    for (const [i, t] of list.entries()) {
      say("checksay", `Reading reply ${i + 1} of ${list.length}.`);
      // The preview stops before the part that matters, so read the whole message.
      const full = text(await mcp.callTool("Gmail", "get_thread", { threadId: t.id }, { cache: false }));
      for (const m of full.messages || []) {
        const from = addr(m.sender); if (!from || mine(m)) continue;
        const raw = String(m.plaintextBody || plain(m.snippet)), bounced = DAEMON.test(from);
        const b = bounced ? byThread.get(t.id) || open.find(b => raw.toLowerCase().includes(b.email)) : owner(m, t);
        if (!b || !fresh(b, m)) continue;
        const words = own(raw), state = judge(from, words), at = Date.parse(m.date), old = best.get(b);
        const hit = { state, at, bounced, note: bounced ? `${b.email} doesn't take email any more.` : noteFrom(words, state), mail: safeUrl(t.viewUrl || m.viewUrl), form: formIn(b, from, raw) };
        hit.link = state === "need" && LINK.test(hit.note);
        hit.ads = state === "need" && sentences(words).some(x => ADID.test(x));
        if (old && hit.link && old.at > at) continue;
        if (!old || (old.link && at > old.at) || RANK[state] > RANK[old.state] || (state === old.state && at > old.at)) best.set(b, { ...hit, at: Math.max(at, old?.at || 0) }); else old.at = Math.max(at, old.at);
      }
    }
    for (const [b, { at, ...hit }] of best) {
      // "We got your email" must not hide an earlier "please use our form".
      if (hit.state === "replied" && ["need", "failed"].includes(st(b)) && !req.get(b.id).link || settled(req.get(b.id), hit)) await write(b, { seen: at }); else await write(b, { ...hit, seen: at, ask: "", reply: null, own: false, pick: "", risk: "", payoff: "", phone: false, help: 0, ...(hit.ads ? ADS : {}) });
    }
    const n = best.size, need = [...best].filter(([, h]) => h.state === "need").length, fin = [...best].filter(([, h]) => h.state === "done").length;
    say("checksay", n ? `${plural(n, "company", "companies")} replied.` + (need ? ` ${need} ${need === 1 ? "needs" : "need"} something from you.` : "") + (fin ? ` ${fin} done.` : "") : "No new replies. Companies often take up to 45 days.");
    checked = Date.now(); try { localStorage.setItem("checked", checked); } catch {}
  } catch (e) { say("checksay", why(e)); }
  finally { $("check").disabled = false; draw(); stamp(); }
}
// A form that was sent, and a step already worked out, outlive the next stock reply. Only "it's done" or a link to click changes them.
const settled = (r, hit) => hit.state !== "done" && !hit.link && (r.state !== "need" && /\bsubmitted [A-Z][a-z]{2} \d/.test(r.note || "") || r.state === "need" && hit.state === "need" && !!r.ask);
// The sentence that decided it, which says more than "Thank you for contacting us".
function noteFrom(t, state) {
  const all = sentences(t), hit = state === "need" ? all.find(x => BLOCKED.test(x)) || all.find(x => TODO.test(x) && !NOT_YET.test(x)) : state === "done" ? all.find(x => GONE.test(x)) : all.find(x => /will be (deleted|removed|redacted|suppressed)|within .{0,20}days/i.test(x));
  return (hit || t.replace(/\u2029/g, " ")).replace(/\s*\(link\)\s*/g, " ").trim().slice(0, 220);
}

/* ---------- drawing ---------- */
const mark = (b, state) => write(b, { state }).then(draw, () => say("say", "Couldn't save that. Try again."));
const KIND = b => needy(b) ? "need" : st(b) === "done" ? "done" : inFlight(b) ? "asked" : "";
function brokerRow(b, withNote) {
  const s = st(b), r = req.get(b.id);
  return el("li", {}, el("button", { className: "co", onclick: () => open(b) }, el("i", { className: "dot " + KIND(b) }),
    el("span", {}, el("b", { textContent: b.names[0] }), el("small", { textContent: withNote && r?.note || b.sites.slice(0, 3).join(", ") })),
    el("span", { className: "st", textContent: LABEL[s] + (r?.at && s === "sent" ? " " + when(r.at) : "") })));
}
// Everything about one company, and everything you can do about it.
function open(b) {
  const s = st(b), r = req.get(b.id), acts = [], p = t => el("p", { textContent: t }), act = (textContent, fn, cls = "", disabled = false) => acts.push(el("button", { className: cls, textContent, disabled, onclick: () => { $("sheet").close(); fn(); } }));
  $("sname").textContent = b.names.join(", "); $("ssites").textContent = b.sites.join(", ");
  $("sfacts").replaceChildren(...[
    LABEL[s] && p(LABEL[s] + (r?.at ? (s === "sent" ? " " : ". Asked ") + when(r.at) : "") + "."), r && (needy(b) ? p(wants(b)) : r.note && p(r.note)),
    b.done && p(`Honored ${b.done.toLocaleString()} deletion requests in 2024.`), b.flags.length && p(`They say they handle: ${b.flags.join(", ")}.`),
  ].filter(Boolean));
  if (b.moved && s === "need" && (r?.asks || 0) < 2) act("Send to the right address", () => one(b, "", true), "go", running);
  if ((s === "new" || (s === "failed" && !r?.bounced)) && !b.form) act(s === "failed" ? "Try again" : "Ask them to delete me", () => one(b), "go", running);
  if (needy(b)) act("See what they need", () => { location.hash = "#needs"; }, "go");
  if (r?.mail) acts.push(link("Open their email", r.mail));
  if (b.form && s === "new" || needy(b)) { const u = safeUrl(r?.form) || safeUrl(b.optout); if (u) acts.push(link("Open their form", u)); }
  if (["need", "replied", "sent"].includes(s) || (b.form && s === "new")) act("Mark as done", () => mark(b, "done"));
  if (s === "skipped") act("Bring it back", () => mark(b, "need"));
  if (s === "done") act("Undo", () => r?.asks ? mark(b, "sent") : db.doc("requests/" + b.id).delete().then(() => { req.delete(b.id); draw(); }));
  act("Close", () => {}, "quiet");
  $("sacts").replaceChildren(...acts); $("sheet").showModal();
}
// What a company wants, in plain words. Claude writes r.ask after reading the email; until then, work it out.
function wants(b) {
  const r = req.get(b.id);
  if (r.ask) return r.ask;
  if (r.bounced) return "The email address they list doesn't work, so this has to go through their website.";
  if (st(b) === "failed") return "Gmail couldn't send this one.";
  return (safeUrl(r.form) ? "They only take requests on their own form." : "They answered and want something more.") + (r.note ? ` They wrote: "${r.note}"` : "");
}
// pick is "do" or "skip". Whatever it says gets the main button. phone: the job is a setting on their phone, not a form.
function needRow(b) {
  const r = req.get(b.id), acts = el("div", { className: "acts" }), more = el("div", { className: "row" }), mine = withClaude(b), skip = r.pick === "skip", form = safeUrl(r.form) || (r.mail && !r.bounced && !r.own ? "" : safeUrl(b.optout));
  const small = (textContent, onclick) => more.append(el("button", { className: "quiet", textContent, onclick }));
  const main = (textContent, onclick, disabled = false) => acts.append(el("button", { className: skip ? "" : "go", textContent, disabled, onclick }));
  if (skip) acts.append(el("button", { className: "go", textContent: "Skip it", onclick: () => mark(b, "skipped") }));
  if (mine) small("Take it back", () => write(b, { help: 0 }).then(() => { say("needsay", ""); draw(); }, oops));
  else {
    // own: it wants something private, so it is never handed over
    if (r.phone) main("I've done it", () => mark(b, "done"));
    else if (r.reply?.to) main("Answer them", () => answer(b));
    else if (st(b) === "failed" && !r.bounced) main("Try again", () => one(b), running);
    else if (!r.own && !skip) main("Let Claude do it", e => hand([b], e.currentTarget));
    if (form && !r.phone && !(r.reply?.to && !r.form)) acts.append(link(skip ? "Do it anyway" : "Do it myself", form, r.own && !skip && !r.reply?.to ? "btn go" : "btn"));
    if (safeUrl(r.mail)) more.append(link("Open email", r.mail, "btn quiet"));
  }
  if (!r.phone || mine) small("Done", () => mark(b, "done"));
  if (!mine && !skip) small("Skip", () => mark(b, "skipped"));
  acts.append(more);
  const why = (k, v) => v ? [el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v }))] : [];
  return el("li", { className: "need" }, el("div", {}, el("h3", { textContent: b.names[0] }), el("small", { textContent: b.sites.slice(0, 2).join(", ") }),
    ...(["do", "skip"].includes(r.pick) ? [el("p", { className: "pick" }, "Claude's pick: ", el("b", { textContent: skip ? "Skip" : "Do it" }))] : []), el("p", { textContent: wants(b) }),
    ...(r.risk || r.payoff ? [el("dl", { className: "why" }, ...why("Risk", r.risk), ...why("Payoff", r.payoff))] : [])), acts);
}
const oops = () => say("needsay", "Couldn't save that. Try again.");
// Hands companies to the Claude chat that looks after this page, as a comment on it.
async function hand(list, at) {
  if (!list.length) return;
  const names = list.map(b => b.names[0]).join(", ");
  at.disabled = true; say("needsay", "Asking Claude.");
  let sent = false, no = "";
  try {
    if (await comments?.canSendToClaude() === "available") {
      await comments.sendToClaude({ anchor: await comments.anchorFor($("needh")), text: `Please take care of ${list.length === 1 ? "this company" : "these companies"} for me: ${names}. Do everything you can, and only come back to me for what has to be me.`.slice(0, 1200) });
      sent = true;
    }
  } catch (e) { no = e?.code || ""; }
  if (no === "consent_required") { at.disabled = false; say("needsay", "Nothing was sent. Tap the button again and choose Allow so this page can message Claude."); return; }
  try { for (const b of list) await write(b, { help: Date.now() }); } catch { at.disabled = false; oops(); return; }
  draw();
  say("needsay", sent ? `Claude has ${list.length === 1 ? names : `all ${list.length}`}. It will only come back for things that have to be you, like a captcha or an ID.`
    : `Saved to Claude's list, but I couldn't reach Claude from here. Open your Delete My Data chat and say "work my list".`);
}
// Answers a company's question in the same Gmail thread.
async function answer(b) {
  const r = req.get(b.id), q = r.reply, box = $("da");
  const body = () => `Hello,\n\n${q.intro || "Here is what you asked for:"}\n${box.value.trim()}\n\nPlease go ahead with my deletion request.\n\nThank you,\n${me.name}`;
  box.value = ""; $("dtl").firstChild.textContent = q.label; $("dtl").hidden = false;
  const show = () => { $("dp").textContent = `To: ${q.to}\n\n${body()}`; $("dy").disabled = !box.value.trim(); };
  box.oninput = show;
  const wait = ask(`Answer ${b.names[0]}?`, "This goes from your Gmail, in the same conversation.", " ", "Send"); show();
  const yes = await wait; $("dtl").hidden = true; $("dy").disabled = false; box.oninput = null;
  if (!yes || !box.value.trim()) return;
  if (!mcp) { say("needsay", "Gmail isn't available here. Open this page in Claude with Gmail connected."); return; }
  say("needsay", "Sending.");
  try { await mcp.callTool("Gmail", "send_message", { to: [q.to], subject: `Re: ${letter(b).subject}`, body: body(), replyThreadId: r.thread }); }
  catch (e) { say("needsay", NEVER_RAN.has(e?.code) || e?.code === "tool_error" ? why(e) : "Lost touch with Gmail. Check your Sent mail before trying again."); return; }
  try { await write(b, { state: "sent", at: Date.now(), ask: "", reply: null, own: false, pick: "", risk: "", payoff: "", phone: false, help: 0, note: "You answered their question." }); say("needsay", `${b.names[0]} has your answer.`); } catch { oops(); }
  draw();
}
function drawNeeds() {
  const all = brokers.filter(needy), yours = all.filter(b => !withClaude(b)), theirs = all.filter(withClaude), easy = yours.filter(b => !req.get(b.id).reply && !req.get(b.id).own && req.get(b.id).pick !== "skip" && !(st(b) === "failed" && !req.get(b.id).bounced));
  $("needh").textContent = yours.length ? `${plural(yours.length, "company needs", "companies need")} you` : "You're all caught up";
  $("neednote").hidden = !yours.length;
  $("needlist").replaceChildren(...(yours.length ? yours.map(needRow) : [el("li", { className: "empty" }, "If a company wants something from you, it shows up here.")]));
  $("handall").hidden = easy.length < 2; $("handall").textContent = `Let Claude do ${easy.length === yours.length ? "all" : "the other"} ${easy.length}`; $("handall").disabled = false;
  $("handall").onclick = e => hand(easy, e.currentTarget);
  $("claudebox").hidden = !theirs.length; $("claudeh").textContent = `Claude has ${theirs.length}`; $("claudelist").replaceChildren(...theirs.map(needRow));
  $("badge").hidden = !yours.length; $("badge").textContent = yours.length;
}
const SHOW = {
  all: ["All", () => true], people: ["People search", b => b.people], new: ["Not asked", b => st(b) === "new"],
  wait: ["Waiting", b => ["sent", "sending", "unsure", "replied"].includes(st(b))], need: ["Needs you", b => needy(b)], done: ["Done", b => st(b) === "done"], skipped: ["Skipped", b => st(b) === "skipped"],
};
const pick = k => { show = k; shown = PAGE; drawList(); };
function drawList() {
  const q = $("q").value.trim().toLowerCase(), all = brokers.filter(b => (!q || (b.names.join(" ") + " " + b.sites.join(" ")).toLowerCase().includes(q)) && SHOW[show][1](b));
  const chips = Object.entries(SHOW).map(([k, [name, test]]) => [k, name, brokers.filter(test).length]).filter(([k, , n]) => n || k === show);
  if ($("chips").children.length !== chips.length) $("chips").replaceChildren(...chips.map(([k]) => el("button", { onclick: () => pick(k) })));
  chips.forEach(([k, name, n], i) => { const c = $("chips").children[i]; c.onclick = () => pick(k); c.setAttribute("aria-pressed", k === show); c.replaceChildren(name, el("span", { textContent: n })); });
  $("list").replaceChildren(...(all.length ? all.slice(0, shown).map(b => brokerRow(b)) : [el("li", { className: "empty" }, el("b", { textContent: "Nothing here" }), q ? "Try a shorter search." : "Companies show up here as things change.")]));
  $("more").hidden = all.length <= shown; $("more").textContent = `Show more (${all.length - Math.min(shown, all.length)} left)`;
}
function drawForms() {
  $("formlist").replaceChildren(...FORMS.map(([name, look, form, mac, tip]) => {
    const id = "form-" + name.toLowerCase().replace(/[^a-z]+/g, "-"), done = req.get(id)?.state === "done";
    const flip = () => (done ? db.doc("requests/" + id).delete().then(() => req.delete(id)) : db.doc("requests/" + id).set({ state: "done", at: 0 }).then(() => req.set(id, { state: "done", at: 0 }))).then(draw, () => say("say", "Couldn't save that. Try again."));
    return el("li", { className: "item" }, el("span", {}, el("b", { textContent: name }), mac ? el("small", { textContent: "RW HQ on your Mac also tries this one, so check there first" }) : tip ? el("small", { textContent: tip }) : ""),
      el("span", { className: "row" }, done ? el("span", { className: "st", textContent: "Done" }) : link("Look me up", look), done || look === form ? "" : link("Open form", form), el("button", { textContent: done ? "Undo" : "Mark done", onclick: flip })));
  }));
}
function draw() {
  if (!brokers.length || !loaded || !me) return;
  $("wall").replaceChildren(...brokers.map(b => el("i", { className: st(b) === "done" ? "done" : inFlight(b) ? "asked" : "", title: b.names[0] })));
  const count = f => brokers.filter(f).length, done = count(b => st(b) === "done"), asked = count(inFlight) + done, left = count(isNew), room = Math.max(0, DAILY - sentToday()), n = Math.min(left, room);
  const need = count(b => needy(b) && !withClaude(b)), waiting = count(SHOW.wait[1]), old = count(late);
  $("title").replaceChildren(...(asked ? [el("b", { textContent: asked }), " ", el("span", { textContent: `of ${brokers.length} companies asked to delete you` })] : [`${brokers.length} companies trade in people's data. Get out of them.`]));
  $("lead").textContent = !left ? "Every company has been asked. Now it's their turn." : asked ? `${left} to go, up to ${DAILY} a day so Gmail doesn't block you.`
    : `One tap emails a deletion request to each one from your Gmail, ${DAILY} a day so Gmail doesn't block you.` + (LAW.has(me.state) ? "" : ` ${me.state} has no general privacy law that forces them to agree, though many delete for anyone who asks.`);
  if (me.state === "California") $("lead").append(" You also have a faster way: ", el("a", { href: "https://privacy.ca.gov/drop/", target: "_blank", rel: "noopener noreferrer", style: "color:#fff", textContent: "the state's DROP tool" }), " asks every registered broker at once.");
  $("blast").textContent = running ? "Sending" : left && !n ? `More from ${clock(nextRoom())}` : left ? `Delete me from ${asked ? "the next" : "the first"} ${n}` : "Everyone's been asked";
  $("blast").disabled = running || !n; $("stop").hidden = !running; $("hush").hidden = running; $("edit").disabled = running;
  $("see").hidden = !need; $("see").textContent = `See the ${need === 1 ? "one" : need} that ${need === 1 ? "needs" : "need"} you`;
  const stat = (n, name, go, cls = "") => el("button", { className: cls, onclick: go }, el("b", { textContent: n }), name), list = k => () => { pick(k); location.hash = "#companies"; };
  $("stats").replaceChildren(stat(need, "Needs you", () => { location.hash = "#needs"; }, need ? "hot" : ""), stat(waiting, "Waiting", list("wait")), stat(done, "Done", list("done")));
  $("chase").hidden = !old; $("chase").textContent = `Remind ${plural(old, "company", "companies")} that never answered`; $("chase").disabled = running;
  const news = brokers.filter(b => ["replied", "done"].includes(st(b)) && req.get(b.id).seen).sort((a, b) => req.get(b.id).seen - req.get(a.id).seen).slice(0, 8);
  $("replies").replaceChildren(...(news.length ? news.map(b => brokerRow(b, true)) : [el("li", { className: "empty" }, "Replies land here. Companies often take up to 45 days.")]));
  $("me").textContent = me.name.split(" ").map(x => x[0]).filter((_, i, a) => !i || i === a.length - 1).join("").toUpperCase();
  $("mine").replaceChildren(...[["Name", me.name], ["Gmail", me.email], ["City", me.city], ["State", me.state]].map(([k, v]) => el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v }))));
  drawNeeds(); drawFinds(); drawForms(); drawList();
}
function edit(on) {
  $("setup").hidden = $("who").hidden = !on; $("setup").classList.remove("busy"); $("main").hidden = $("tabs").hidden = $("me").hidden = on;
  if (on) {
    $("hello").hidden = false; $("hello").textContent = me?.name ? "Your details" : "Get your personal data deleted";
    $("intro").textContent = "Enter the details companies need to find your record. That's all they'll get.";
    for (const k of FIELDS) $(k).value = kept.form?.[k] ?? me?.[k] ?? "";
    kept.form = null; scrollTo(0, 0);
  } else { draw(); view(); }
}
const FIELDS = ["name", "email", "city", "state"], VIEWS = ["home", "needs", "companies", "protect", "account"];
let at = "";
function view() {
  const h = location.hash.slice(1), now = VIEWS.includes(h) ? h : "home";
  for (const v of VIEWS) $("v-" + v).hidden = v !== now;
  for (const a of $("tabs").children) if (a.hash === "#" + now) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  if (at !== now) scrollTo(0, 0);
  at = now;
}

/* ---------- start ---------- */
$("state").append(el("option", { value: "", textContent: "Choose" }), ...STATES.map(s => el("option", { value: s, textContent: s })));
$("extras").append(...EXTRAS.map(([t, d, u, a]) => el("li", { className: "item" }, el("span", {}, el("b", { textContent: t }), el("small", { textContent: d })), link(a, u))));
$("who").onsubmit = async e => {
  e.preventDefault(); $("save").disabled = true;
  const clean = k => $(k).value.replace(/\s+/g, " ").trim(), next = { ...me, name: clean("name"), email: clean("email"), city: clean("city"), state: $("state").value };
  try { await db.doc("app/me").set(next); me = next; edit(false); } catch { $("intro").textContent = "Couldn't save that. Try again."; }
  $("save").disabled = false;
};
$("blast").onclick = blast; $("stop").onclick = () => { stopped = true; say("say", "Stopping after this one."); };
$("see").onclick = () => { location.hash = "#needs"; }; $("hush").onclick = () => say("say", "");
$("sheet").onclick = e => { if (e.target === $("sheet")) $("sheet").close(); }; addEventListener("hashchange", view);
$("edit").onclick = () => edit(true); $("scan").onclick = scan; $("check").onclick = check; $("chase").onclick = chase;
$("q").oninput = () => { shown = PAGE; drawList(); };
// An update reloads the page, so put back what was being typed.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ q: $("q").value, show, form: $("who").hidden ? null : Object.fromEntries(FIELDS.map(k => [k, $(k).value])) }));
hot?.ready?.(d => { kept = d || {}; if (kept.q) $("q").value = kept.q; if (SHOW[kept.show]) show = kept.show; if (loaded && kept.form) edit(true); });
$("more").onclick = () => { shown += 60; drawList(); };
addEventListener("claude:export", e => e.detail.setRows("#list", brokers.map(b => ({ Company: b.names.join(", "), Sites: b.sites.join(", "), Status: LABEL[st(b)] || "Not asked", Email: b.email, "Opt-out page": b.optout }))));

(async () => {
  try { brokers = await (await fetch("brokers.json")).json(); } catch { $("intro").textContent = "Couldn't load the company list. Close this and open it again."; return; }
  const stuck = t => { $("setup").hidden = false; $("intro").textContent = t; };
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
  use("sample").then(x => { sample = x; }); use("comments").then(x => { comments = x; });
  const gotMcp = use("mcp").then(x => { mcp = x; });
  db = await use("db");
  if (!db) { stuck("Open this page in Claude to use it. It needs your Claude account to save progress and send from your Gmail."); return; }
  const slow = setTimeout(() => { if (!loaded) stuck("Still trying to reach your saved progress."); }, 10000);
  let gotMe = false, gotReq = false, offs = [], lastOpen = 0;
  // Each time the page is opened or brought back: newest saved progress, then new replies.
  const autoCheck = async () => {
    await gotMcp;
    if (mcp && loaded && me && !running && !document.hidden && req.size && Date.now() - checked > AUTO) check();
  };
  const ready = () => { if (gotMe && gotReq && !loaded) { loaded = true; clearTimeout(slow); edit(!(me?.name && me.city && me.state && me.email) || !!kept.form); autoCheck(); } };
  const dead = () => { clearTimeout(slow); const t = "Lost the connection to your saved progress. Close this and open it again."; if (loaded) say("say", t); else stuck(t); $("blast").disabled = true; };
  const fill = (map, s) => { map.clear(); for (const d of s.docs) map.set(d.id, d.data()); };
  // Only trust snapshots the store has confirmed, so nobody is asked twice from a stale copy.
  const listen = () => {
    for (const off of offs) if (typeof off === "function") off();
    offs = [
      db.doc("app/me").onSnapshot(s => { if (s.metadata.fromCache) return; me = s.exists ? { ...s.data() } : null; gotMe = true; ready(); if (loaded && $("who").hidden && me) draw(); }, dead),
      db.collection("requests").limit(1000).onSnapshot(s => { if (s.metadata.fromCache || running) return; fill(req, s); gotReq = true; synced = Date.now(); ready(); stamp(); if (loaded && me && $("who").hidden) draw(); }, dead),
      db.collection("finds").limit(300).onSnapshot(s => { if (s.metadata.fromCache) return; fill(finds, s); if (loaded && me && $("who").hidden) drawFinds(); }, () => {}),
    ];
  };
  const back = () => { if (document.hidden || running || Date.now() - lastOpen < 2000) return; lastOpen = Date.now(); listen(); if (loaded) autoCheck(); };
  document.addEventListener("visibilitychange", back);
  addEventListener("pageshow", e => { if (e.persisted) back(); });
  lastOpen = Date.now(); listen();
})();
}
