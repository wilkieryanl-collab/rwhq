# Subscription cutter

A private claude.ai artifact that lists recurring charges, groups overlaps, and opens each vendor's cancel page in one click.

- `index.html`: layout and styles. `app.js`: everything else, no build step.
- Records live in the artifact's private per-user database, never in this repo. This repo is public, so keep it that way.
- Capabilities the artifact declares: `db`, `user`, `sample`, `comments` (the "Have Claude" buttons post a comment to Claude, only on a tap), and `mcp` for Gmail (`search_threads`, `get_message`, both read-only).
- Opened outside Claude it reads and saves through `data`, relative to the page, on whatever server hosts it. With no such server it shows no data.
  - `GET data` returns `{"docs":[{"id":"sub-x","data":{...}}]}`.
  - `PATCH data/<id>` merges the top-level fields sent (a `null` is stored as null). `PUT data/<id>` replaces or creates. `DELETE data/<id>` removes. Any 2xx is success.
  - Keep that store outside this repo, reachable only by its owner, and accept writes only from the same origin.
- Serve the page with a trailing slash, since every path is relative. The Gmail check is hidden outside Claude.
- Cancel links are the `VENDORS` table in `app.js`. They are never taken from email content.
