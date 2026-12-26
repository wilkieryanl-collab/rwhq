// What a household watches, where it is, and which TV subscriptions that makes necessary.
// Listings checked December 24, 2026. Shows and games move, so the app can look a title up again.
const NAMES = { disney: 'Disney+', hulu: 'Hulu', hbo: 'HBO Max', netflix: 'Netflix', peacock: 'Peacock', prime: 'Prime Video', paramount: 'Paramount+', appletv: 'Apple TV', espn: 'ESPN', espnplus: 'ESPN+ games', abc: 'ABC', cbs: 'CBS', fox: 'FOX', nbc: 'NBC', foxone: 'FOX One', tnt: 'TNT or TBS', usa: 'USA Network', nfln: 'NFL Network', sec: 'SEC Network', acc: 'ACC Network', btn: 'Big Ten Network', golf: 'Golf Channel', pbs: 'PBS Kids (free)', youtube: 'YouTube (free)' };
// "a|b" means either one will do. "~" marks a few games only: worth showing, not worth paying for on its own.
const CAT = {
  kids: { 'Bluey': 'disney', 'Spidey and His Amazing Friends': 'disney', 'Mickey Mouse': 'disney', 'Puppy Dog Pals': 'disney', 'Frozen': 'disney', 'Pixar movies': 'disney', 'Paw Patrol': 'paramount', 'Peppa Pig': 'netflix|paramount', 'Cocomelon': 'netflix', 'Ms Rachel': 'netflix|youtube', "Gabby's Dollhouse": 'netflix', 'Sesame Street': 'netflix|pbs', 'KPop Demon Hunters': 'netflix', 'Daniel Tiger': 'pbs', 'SpongeBob': 'paramount', 'Blippi': 'hulu|peacock|youtube', 'Numberblocks': 'netflix', 'Octonauts': 'netflix', 'Curious George': 'peacock', 'Minions movies': 'peacock', 'Dog Man': 'peacock', 'Super Mario Galaxy Movie': 'peacock', 'Teen Titans Go': 'hbo|netflix', 'Harry Potter': 'hbo', 'Minecraft movie': 'hbo' },
  us: { 'The Pitt': 'hbo', 'The White Lotus': 'hbo', 'House of the Dragon': 'hbo', 'The Bear': 'hulu', 'Paradise': 'hulu', 'Only Murders in the Building': 'hulu', "Grey's Anatomy": 'hulu|netflix', 'Stranger Things': 'netflix', 'Bridgerton': 'netflix', 'Black Doves': 'netflix', 'Landman': 'paramount', 'Survivor': 'paramount|cbs', 'Yellowstone': 'peacock', 'Love Island USA': 'peacock', 'The Traitors': 'peacock', 'Severance': 'appletv', 'Ted Lasso': 'appletv', 'Reacher': 'prime', 'Fallout': 'prime', 'Marvel and Star Wars': 'disney' },
  sport: { 'NFL': ['cbs|paramount', 'fox|foxone', 'nbc|peacock', 'abc|espn', 'prime', '~netflix'], 'SEC football': ['abc|espn', 'sec'], 'ACC football': ['abc|espn', 'acc'], 'Big Ten football': ['fox|foxone', 'btn', 'cbs|paramount', 'nbc|peacock'], 'Big 12 football': ['abc|espn', 'fox|foxone', '~tnt|hbo'], 'College Football Playoff': ['abc|espn', 'tnt|hbo'], 'College basketball': ['abc|espn', 'cbs|paramount', 'fox|foxone', '~tnt|hbo'], 'March Madness': ['cbs|paramount', 'tnt|hbo'], 'NBA': ['abc|espn', 'nbc|peacock', 'prime', '~peacock'], 'MLB': ['fox|foxone', 'abc|espn', 'nbc|peacock', '~tnt', '~appletv'], 'NHL': ['abc|espn', 'tnt|hbo'], 'Golf': ['cbs|paramount', 'nbc|peacock', '~golf'], 'NASCAR': ['fox|foxone', 'tnt', 'usa', 'prime'], 'Formula 1': ['appletv'], 'MLS': ['appletv'], 'Premier League': ['nbc|peacock', 'usa|peacock'], 'Champions League': ['paramount'], 'WNBA': ['abc|espn', 'nbc|peacock', '~prime'], 'UFC': ['paramount'] }
};
const HISTORY = {
  netflix: ['Netflix', 'https://www.netflix.com/viewingactivity', 'Opens your full list. Pick each profile.'],
  prime: ['Prime Video', 'https://www.primevideo.com/settings/watch-history', 'Opens your full list. Works in a browser, not the app.'],
  hulu: ['Hulu', 'https://www.hulu.com/', 'On Home, find Keep Watching, then All Watch History.'],
  disney: ['Disney+', 'https://www.disneyplus.com/', "No history page. Open each child's profile and look at Continue Watching."],
  hbo: ['HBO Max', 'https://play.hbomax.com/', 'Profile, then My Stuff, then Continue Watching. It clears after 90 days.'],
  peacock: ['Peacock', 'https://www.peacocktv.com/', 'Look at Continue Watching on Home.'],
  paramount: ['Paramount+', 'https://www.paramountplus.com/', 'Look at Keep Watching on Home, in each profile.'],
  espn: ['Fubo', 'https://www.fubo.tv/', 'Look at Continue Watching, and My Stuff for recordings.'],
  appletv: ['Apple TV', 'https://tv.apple.com/', 'Look at Continue Watching.']
};
const watchDone = a => ['kids', 'us', 'sport'].every(k => a.done?.[k]) && (a.ans?.ads === 'yes' || a.ans?.ads === 'no');
const join = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
const some = (l, n = 4) => l.length > n ? join([...l.slice(0, n), `${l.length - n} more`]) : join(l);
/* ---------- what the adults' list means ----------
   A show on it has been seen and liked: it teaches their style and never keeps a service by itself.
   w.now = still watching, w.want = wants to watch. Neither set (all older entries) = seen and liked.
   about.shows[keyOf(title)] = { state: over | returning | unknown, next, end, when, sure, on, note, url, src, at }.
   next is the first episode, end the day every episode is out (the same day when it all comes at once). */
const keyOf = t => String(t ?? '').toLowerCase().replace(/['’‘`]/g, '').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'x';
const goodDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const plusDays = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
const todayIso = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dayText = (s, today = todayIso()) => goodDay(s) ? new Date(s).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(s.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) }) : '';
const infoOf = (about, w) => about.shows?.[keyOf(w.t)] || null;
const MONTH = 30; // one paid month
// The new season as a time-limited need: from the day every episode is out, for one month.
function seasonOf(about, w, today = todayIso()) {
  const i = w.who === 'us' ? infoOf(about, w) : null; if (i?.state !== 'returning') return null;
  const start = goodDay(i.end) ? i.end : null, until = start && plusDays(start, MONTH);
  return { i, start, until, now: !!start && today >= start && today <= until, past: !!start && today > until };
}
// need = kids and sport. now, season and want last a while. taste asks for nothing.
function kindOf(w, about, today) { return w.who !== 'us' ? 'need' : w.now ? 'now' : w.want ? 'want' : seasonOf(about, w, today)?.now ? 'season' : 'taste'; }
// The homes of one title: a show needs any one of its homes, a league needs a channel for each package of games.
function homesOf(w, on) {
  const l = [].concat(on || w.on || []), all = w.who === 'sport' ? CAT.sport[w.t] || l : l.length ? [l.join('|')] : [];
  return all.map(k => ({ t: w.t, sport: w.who === 'sport', minor: k[0] === '~', any: k.replace('~', '').split('|') }));
}
// What a title needs today, which is nothing for a show that is only liked.
function needsOf(w, about = {}, today = todayIso()) {
  const kind = kindOf(w, about, today); if (kind === 'taste') return [];
  const s = kind === 'season' ? seasonOf(about, w, today) : null;
  return homesOf(w, s?.i.on && [s.i.on]).map(n => ({ ...n, kind, ...(s && { until: s.until }) }));
}
/** Returns {says: Map(subId -> {v, line, over, only, temp, until}), plan, missing, relies, where}. cost(sub) is its monthly price. */
function weighTV(subs, about, cost, today = todayIso()) {
  // Wanting no ads only matters for shows: live sport carries ads everywhere.
  const adsOk = about.ans?.ads !== 'no', has = (s, k, sport) => s.gives?.[k] != null && (adsOk || sport || s.gives[k] !== 'ads');
  const got = (s, n) => n.any.some(k => has(s, k, n.sport)), free = n => n.any.some(k => k === 'pbs' || k === 'youtube');
  const tv = subs.filter(s => s.gives && s.group === 'tv'), other = subs.filter(s => s.gives && s.group !== 'tv' && s.on);
  const watch = about.watch || [], asks = watch.flatMap(w => needsOf(w, about, today)), firm = asks.filter(n => n.kind !== 'want'), wants = asks.filter(n => n.kind === 'want'), live = tv.filter(s => s.on);
  const must = firm.filter(n => !n.minor && !free(n) && !other.some(s => got(s, n)) && live.some(s => got(s, n)));
  // Cheapest set of the subscriptions already paid for that still covers everything. Few enough to try them all.
  const pool = live.filter(s => s.pin !== 'keep').slice(0, 12), fixed = live.filter(s => !pool.includes(s)); let best = live, low = Infinity;
  for (let m = 0; m < 1 << pool.length; m++) { const set = [...fixed, ...pool.filter((_, i) => m >> i & 1)]; if (!must.every(n => set.some(s => got(s, n)))) continue; const c = set.reduce((t, s) => t + cost(s) + .001, 0); if (c < low) { low = c; best = set; } }
  const done = watchDone(about), says = new Map(), uniq = l => [...new Set(l)];
  const label = n => n.sport ? `${n.t} on ${n.any.map(k => NAMES[k]).join(' or ')}` : n.t;

  // One service at a time for the adults. Anything kept for the kids or sport is there anyway. Beyond that, only one is kept, and the rest wait their turn.
  const own = s => must.filter(n => got(s, n) && !best.some(x => x !== s && got(x, n)));
  const brief = best.filter(s => own(s).length && own(s).every(n => n.kind !== 'need') && s.pin !== 'keep'), steady = [...best.filter(s => !brief.includes(s)), ...other];
  const ready = wants.filter(n => free(n) || [...best, ...other].some(s => got(s, n))), steps = []; let open = wants.filter(n => !ready.includes(n));
  while (open.length) {
    const paid = live.filter(s => !best.includes(s)).map(s => ({ name: s.name, sub: s, paid: true, cost: cost(s), hits: open.filter(n => got(s, n)) })).filter(c => c.hits.length);
    const c = (paid.length ? paid.filter(c => !steps.some(x => x.sub === c.sub)) : uniq(open.flatMap(n => n.any)).map(k => ({ name: NAMES[k] || k, k, paid: false, cost: 0, hits: open.filter(n => n.any.includes(k)) }))).sort((a, b) => b.hits.length - a.hits.length || a.cost - b.cost || a.name.localeCompare(b.name))[0];
    if (!c) break; steps.push({ name: c.name, sub: c.sub, paid: c.paid, titles: uniq(c.hits.map(n => n.t)) }); open = open.filter(n => !c.hits.includes(n));
  }
  if (!brief.length && !ready.length && steps[0]?.sub) best = [...best, steps[0].sub];
  const first = brief.length ? join(brief.map(s => s.name)) : ready.length ? 'what you already have' : steps[0]?.name || '';
  const waiting = wants.filter(n => !free(n) && !ready.includes(n) && !best.some(s => got(s, n))), needs = asks.filter(n => !waiting.includes(n));
  const plan = { brief: brief.map(s => ({ name: s.name, now: uniq(own(s).filter(n => n.kind === 'now').map(n => n.t)), season: uniq(own(s).filter(n => n.kind === 'season').map(n => n.t)), until: own(s).map(n => n.until).filter(Boolean).sort().at(-1) || null })), ready: ready.map(n => ({ t: n.t, on: [...best, ...other].find(s => got(s, n))?.name || n.any.filter(k => k === 'pbs' || k === 'youtube').map(k => NAMES[k]).join(' or ') })), steps: steps.map(({ sub, ...x }) => x) };

  // New seasons still ahead on a service, soonest first.
  const ahead = s => watch.map(w => ({ w, x: seasonOf(about, w, today) })).filter(({ w, x }) => x && !x.now && !x.past && homesOf(w, x.i.on && [x.i.on]).some(n => got(s, n))).sort((a, b) => (a.x.start || '9') < (b.x.start || '9') ? -1 : 1);
  const later = s => {
    const l = ahead(s), d = l.find(o => o.x.start), rest = l.filter(o => o !== d).map(o => o.w.t); if (!l.length) return '';
    return (d ? ` ${d.w.t} is back ${dayText(d.x.i.next || d.x.start, today)}. ${d.x.i.next === d.x.start ? 'It all comes out that day' : `Every episode is out ${dayText(d.x.start, today)}`}, so pay for one month then.` : '') + (rest.length ? ` ${some(rest, 3)} ${rest.length === 1 ? 'has' : 'have'} more on the way, with no full date yet.` : '');
  };
  const unsure = s => { const l = watch.filter(w => w.who === 'us' && !w.now && !w.want && !['over', 'returning'].includes(infoOf(about, w)?.state) && homesOf(w).some(n => got(s, n))).map(w => w.t); return l.length ? ` I have not confirmed if ${some(l, 3)} ${l.length === 1 ? 'has' : 'have'} more seasons coming.` : ''; };

  for (const s of tv) {
    const rest = [...(done ? best : live).filter(x => x !== s), ...other], mine = needs.filter(n => got(s, n)), only = mine.filter(n => !free(n) && !rest.some(x => got(x, n)));
    const heavy = only.filter(n => !n.minor), over = [], temp = heavy.length > 0 && heavy.every(n => n.kind !== 'need');
    for (const n of mine.filter(n => !only.includes(n))) {
      const x = rest.find(x => got(x, n)), also = x ? x.name : n.any.filter(k => k === 'pbs' || k === 'youtube').map(k => NAMES[k]).join(' and '), k = x && n.any.find(k => has(x, k, n.sport)), diff = !n.sport && x?.gives[k] === 'ads' && n.any.some(k => has(s, k) && s.gives[k] !== 'ads') ? 'The other copy has ads.' : '';
      const e = over.find(o => o.also === also && o.diff === diff); e ? e.l.push(label(n)) : over.push({ also, diff, l: [label(n)] });
    }
    const keep = best.includes(s), head = done ? '' : 'So far: ', titles = k => uniq(heavy.filter(n => n.kind === k).map(n => n.t));
    const hl = uniq(heavy.map(label)), one = hl.length === 1, only2 = !heavy.length && only.length, wait = uniq(waiting.filter(n => got(s, n)).map(n => n.t));
    const until = temp && heavy.every(n => n.kind === 'season') ? heavy.map(n => n.until).sort().at(-1) : null;
    const brief1 = [titles('now').length && `you are still watching ${some(titles('now'), 3)} here`, titles('season').length && `the new season of ${some(titles('season'), 3)} is all out here`, titles('want').length && `you want to watch ${some(titles('want'), 3)} here`].filter(Boolean);
    const extra = later(s) + unsure(s);
    let line = temp ? `${head}${join(brief1)}, and nothing else ${done ? 'you would keep' : 'you pay for'} has ${one ? 'it' : 'them'}. ${until ? `Cancel by ${dayText(until, today)}.` : 'Cancel when you have finished.'}`
      : hl.length ? `${head}${some(hl, 3)} ${one ? 'is' : 'are'} on your list, and nothing else ${done ? 'you would keep' : 'you pay for'} has ${one ? 'it' : 'them'}.`
      : !done && s.why ? s.why
      : only2 ? `${head}the only thing you need here is ${some(uniq(only.map(label)))}, and that is just a few games.${extra}`
      : wait.length ? `${head}save ${some(wait, 3)} for later. Finish ${first} first, then pay for this for a month.${extra}`
      : !mine.length ? `${head}nothing on your watch list needs ${s.name} right now.${extra}` : `${head}everything you need here is also in something else you pay for.${extra}`;
    // Someone is signing in, so an empty list more likely means a forgotten show than a dead subscription.
    const doubt = done && s.inUse && !heavy.length && !wait.length && !mine.some(n => !n.minor); if (doubt) line = `Nothing you need right now is here, but someone signed in lately. Ask what they watch before you cancel.${extra}`;
    says.set(s.id, { v: doubt ? 'check' : done ? (heavy.length ? 'keep' : keep && s.pin === 'keep' ? 'keep' : 'cut') : s.verdict === 'cut' ? 'check' : s.verdict || 'check', temp: done && temp, until: done ? until : null, line: line[0].toUpperCase() + line.slice(1), over: over.slice(0, 5).map(o => ({ what: some(uniq(o.l)), also: o.also, diff: o.diff })), only: [...uniq(only.map(n => label(n) + (n.minor ? ' (a few games)' : ''))).slice(0, 5), ...(s.lose || [])] });
  }
  const all = [...live, ...other];
  // What on the list would be lost with a membership that is not itself a TV plan, such as Walmart+ carrying Paramount+.
  const relies = s => uniq(needs.filter(n => !n.minor && !free(n) && got(s, n) && !all.some(x => x.id !== s.id && !(x.rides && x.rides === s.id) && got(x, n))).map(label));
  // The steady subscription a title will be on anyway, once the list is settled.
  const steadyFor = (w, on) => done ? steady.find(s => homesOf(w, on && [on]).some(n => got(s, n)))?.name || '' : '';
  return { says, best, relies, plan, steadyFor, missing: uniq(firm.filter(n => !free(n) && !all.some(s => got(s, n))).map(n => label(n) + (n.minor ? ' (a few games)' : ''))), where: w => { const l = homesOf(w); return { on: uniq(l.flatMap(n => all.filter(s => got(s, n)).map(s => s.name))), gone: l.length && l.every(n => !free(n) && !all.some(s => got(s, n))), homes: uniq(l.flatMap(n => n.any.map(k => NAMES[k]))) }; } };
}

/* ---------- new seasons and new shows: reading what Claude found ---------- */
const plainText = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').replace(/\s*[—–]\s*/g, ', ').trim().slice(0, n) : '';
// A fact counts only with a page the search really returned. An address that was only written into the answer is not a source.
function sourceFor(url, src, title) {
  const flat = u => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? { h: x.hostname.replace(/^(www|m)\./, ''), p: x.pathname.replace(/\/$/, '') } : null; } catch { return null; } };
  const u = flat(url); if (!u) return null; const l = (src || []).map(s => ({ s, f: flat(s?.url) })).filter(x => x.f), words = keyOf(title);
  const hit = l.find(x => x.f.h === u.h && x.f.p === u.p) || l.find(x => x.f.h === u.h && keyOf(x.f.p + ' ' + (x.s.title || '')).includes(words));
  return hit ? { url: hit.s.url, src: hit.f.h } : null;
}
function readShow(x, title, src, today = todayIso()) {
  const s = sourceFor(x?.url, src, title), note = plainText(x?.note, 160);
  if (!s || !['over', 'returning'].includes(x?.state)) return { state: 'unknown', at: today, ...(s && { ...s, note }) };
  const out = { state: x.state, at: today, ...s, ...(note && { note }) }; if (x.state === 'over') return out;
  const far = plusDays(today, 1100), ok = d => goodDay(d) && d <= far && d >= plusDays(today, -400) ? d : null, sure = x.sure === true;
  let next = sure ? ok(x.next) : null, end = sure ? ok(x.end) : null; if (end && (!next || end < next)) end = null;
  if ((end || next) && (end || plusDays(next, 90)) < plusDays(today, -MONTH)) next = end = null; // a season from the past is not the next one
  return { ...out, sure, next, end, when: next ? '' : plainText(x.when, 60), ...(x.final === true && { final: true }), on: x.on in NAMES ? x.on : null };
}
function readPicks(list, about, src, today = todayIso()) {
  const liked = new Map((about.watch || []).filter(w => w.who === 'us' && !w.want).map(w => [keyOf(w.t), w.t])), skip = new Set([...(about.watch || []).map(w => keyOf(w.t)), ...(about.nope || []).map(keyOf)]), out = [];
  for (const x of Array.isArray(list) ? list : []) {
    const t = plainText(x?.t, 80), k = keyOf(t), on = (Array.isArray(x?.on) ? x.on : []).filter(k => k in NAMES), why = plainText(x?.why, 180), like = liked.get(keyOf(x?.like));
    if (!t || skip.has(k) || !on.length || !why || !like) continue; skip.add(k); out.push({ t, on, like, why, at: today, ...(sourceFor(x.url, src, t) || {}) });
  }
  return out.slice(0, 12);
}
if (typeof module !== 'undefined') module.exports = { weighTV, CAT, NAMES, watchDone, keyOf, seasonOf, kindOf, needsOf, readShow, readPicks, sourceFor, dayText, plusDays };
