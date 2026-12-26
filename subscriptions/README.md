# Subscription cutter

A private claude.ai artifact that lists recurring charges, groups overlaps, and opens each vendor's cancel page in one click.

- `index.html`: layout and styles. `watch.js`: which show, league or channel is on which service, and which TV plans a watch list makes necessary. `logos.js`: service marks from Simple Icons (CC0). `app.js`: everything else. No build step.
- Three tabs. Next shows one thing at a time (`deck()` builds the queue: unfinished cancellations, ready cuts, questions by yearly amount, then maybes). TV holds the watch list. All has the list, the overlap grids and the bills.
- Pink is only for a cancellation the app advises. Everything else gets a quiet "Cancel it anyway".
- A verdict comes from, in order: the owner's own choice, the watch list, answers to questions, then the record's `verdict` and `why`. Nothing is called a cut while its question is open.
- Record kinds: `sub`, `group` (with `jobs`, what each member covers), `ask` (a question whose options set verdicts), `about` (watch list and answers), `guide`, `meta`.
- A `sub` with `rides` stops when the membership it names stops, so a membership is never advised as a cut while something riding on it is needed. `switched` on a sub marks a bundled service as activated. `about.later` holds what was put off for a week.
- Listings in `watch.js` carry the date they were checked. Recheck them when TV rights or streaming homes move.
- Records live in the artifact's private per-user database, never in this repo. This repo is public, so keep it that way.
- Capabilities the artifact declares: `db`, `user`, `sample` (with web search and images), `comments` (the "Have Claude" buttons post a comment to Claude, only on a tap), and `mcp` for Gmail (`search_threads`, `get_message`, both read-only).
- Opened outside Claude it reads and saves through `data`, relative to the page, on whatever server hosts it. With no such server it shows no data.
  - `GET data` returns `{"docs":[{"id":"sub-x","data":{...}}]}`.
  - `PATCH data/<id>` merges the top-level fields sent (a `null` is stored as null). `PUT data/<id>` replaces or creates. `DELETE data/<id>` removes. Any 2xx is success.
  - Keep that store outside this repo, reachable only by its owner, and accept writes only from the same origin.
- Serve the page with a trailing slash, since every path is relative. The Gmail check is hidden outside Claude.
- Cancel links are the `VENDORS` table in `app.js`. They are never taken from email content.
