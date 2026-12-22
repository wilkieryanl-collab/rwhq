# Subscription cutter

A private claude.ai artifact that lists recurring charges, groups overlaps, and opens each vendor's cancel page in one click.

- `index.html`: layout and styles. `app.js`: everything else, no build step.
- Records live in the artifact's private per-user database, never in this repo. This repo is public, so keep it that way.
- Capabilities the artifact declares: `db`, `user`, `sample`, and `mcp` for Gmail (`search_threads`, `get_message`, both read-only).
- Opened outside Claude (for example on GitHub Pages) it shows no data.
- Cancel links are the `VENDORS` table in `app.js`. They are never taken from email content.
