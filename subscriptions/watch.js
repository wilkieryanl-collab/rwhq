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
// What one watched thing needs: a show needs any one of its homes, a league needs a channel for each package of games.
function needsOf(w) {
  const on = w.who === 'sport' ? CAT.sport[w.t] || (w.on || []) : [].concat(w.on || []).length ? [[].concat(w.on).join('|')] : [];
  return on.map(k => ({ t: w.t, sport: w.who === 'sport', minor: k[0] === '~', any: k.replace('~', '').split('|') }));
}
/** Returns {says: Map(subId -> {v, line, over, only}), missing, rows}. cost(sub) is its monthly price. */
function weighTV(subs, about, cost) {
  // Wanting no ads only matters for shows: live sport carries ads everywhere.
  const adsOk = about.ans?.ads !== 'no', has = (s, k, sport) => s.gives?.[k] != null && (adsOk || sport || s.gives[k] !== 'ads');
  const got = (s, n) => n.any.some(k => has(s, k, n.sport)), free = n => n.any.some(k => k === 'pbs' || k === 'youtube');
  const tv = subs.filter(s => s.gives && s.group === 'tv'), other = subs.filter(s => s.gives && s.group !== 'tv' && s.on);
  const needs = (about.watch || []).flatMap(needsOf), live = tv.filter(s => s.on);
  const must = needs.filter(n => !n.minor && !free(n) && !other.some(s => got(s, n)) && live.some(s => got(s, n)));
  // Cheapest set of the subscriptions already paid for that still covers everything. Few enough to try them all.
  const pool = live.filter(s => s.pin !== 'keep').slice(0, 12), fixed = live.filter(s => !pool.includes(s)); let best = live, low = Infinity;
  for (let m = 0; m < 1 << pool.length; m++) { const set = [...fixed, ...pool.filter((_, i) => m >> i & 1)]; if (!must.every(n => set.some(s => got(s, n)))) continue; const c = set.reduce((t, s) => t + cost(s) + .001, 0); if (c < low) { low = c; best = set; } }
  const done = watchDone(about), says = new Map(), uniq = l => [...new Set(l)];
  const label = n => n.sport ? `${n.t} on ${n.any.map(k => NAMES[k]).join(' or ')}` : n.t;
  for (const s of tv) {
    const rest = [...(watchDone(about) ? best : live).filter(x => x !== s), ...other], mine = needs.filter(n => got(s, n)), only = mine.filter(n => !free(n) && !rest.some(x => got(x, n)));
    const heavy = only.filter(n => !n.minor), over = [];
    for (const n of mine.filter(n => !only.includes(n))) {
      const x = rest.find(x => got(x, n)), also = x ? x.name : n.any.filter(k => k === 'pbs' || k === 'youtube').map(k => NAMES[k]).join(' and '), k = x && n.any.find(k => has(x, k, n.sport)), diff = !n.sport && x?.gives[k] === 'ads' && n.any.some(k => has(s, k) && s.gives[k] !== 'ads') ? 'The other copy has ads.' : '';
      const e = over.find(o => o.also === also && o.diff === diff); e ? e.l.push(label(n)) : over.push({ also, diff, l: [label(n)] });
    }
    const keep = best.includes(s), head = done ? '' : 'So far: ';
    const hl = uniq(heavy.map(label)), one = hl.length === 1, only2 = !heavy.length && only.length;
    let line = hl.length ? `${head}${some(hl, 3)} ${one ? 'is' : 'are'} on your list, and nothing else ${done ? 'you would keep' : 'you pay for'} has ${one ? 'it' : 'them'}.`
      : !done && s.why ? s.why
      : only2 ? `${head}the only thing you need here is ${some(uniq(only.map(label)))}, and that is just a few games.`
      : !mine.length ? `${head}nothing on your watch list needs ${s.name}.` : `${head}everything on your watch list that is here is also in something else you pay for.`;
    // Someone is signing in, so an empty list more likely means a forgotten show than a dead subscription.
    const doubt = done && s.inUse && !heavy.length && !mine.some(n => !n.minor); if (doubt) line = `Nothing on your watch list is here, but someone signed in lately. Ask what they watch before you cancel.`;
    says.set(s.id, { v: doubt ? 'check' : done ? (heavy.length ? 'keep' : keep && s.pin === 'keep' ? 'keep' : s.on || !heavy.length ? 'cut' : 'check') : s.verdict === 'cut' ? 'check' : s.verdict || 'check', line: line[0].toUpperCase() + line.slice(1), over: over.slice(0, 5).map(o => ({ what: some(uniq(o.l)), also: o.also, diff: o.diff })), only: [...uniq(only.map(n => label(n) + (n.minor ? ' (a few games)' : ''))).slice(0, 5), ...(done ? s.lose || [] : s.lose || [])] });
  }
  const all = [...live, ...other];
  // What on the list would be lost with a membership that is not itself a TV plan, such as Walmart+ carrying Paramount+.
  const relies = s => uniq(needs.filter(n => !n.minor && !free(n) && got(s, n) && !all.some(x => x.id !== s.id && !(x.rides && x.rides === s.id) && got(x, n))).map(label));
  return { says, best, relies, missing: uniq(needs.filter(n => !free(n) && !all.some(s => got(s, n))).map(n => label(n) + (n.minor ? ' (a few games)' : ''))), where: w => { const l = needsOf(w); return { on: uniq(l.flatMap(n => all.filter(s => got(s, n)).map(s => s.name))), gone: l.length && l.every(n => !free(n) && !all.some(s => got(s, n))), homes: uniq(l.flatMap(n => n.any.map(k => NAMES[k]))) }; } };
}
if (typeof module !== 'undefined') module.exports = { weighTV, CAT, NAMES, watchDone };
