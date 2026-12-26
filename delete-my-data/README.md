# Delete my data

A private page that emails deletion requests to registered data brokers from the owner's Gmail, searches the web for pages showing their details, and tracks the replies.

Anything a company wants from the owner is shown one card at a time, deadlines first and then the quickest. Claude is offered every form (as a comment on the artifact, through `comments`) and the owner only does what's left, such as a captcha or a code. Every change can be undone from the message at the bottom.

Claude reads the replies through `sample`. The patterns in `app.js` are only the fallback.

Fields on a `requests` record that Claude sets: `state` (`done` with `how`: `deleted`, `optout` or `none`; `refused`; `need`), `ask`, `last` (`captcha`, `code`, `link`, `sign`, `id`, `answer`, `phone`), `own` (Claude has done all it can), `tab` (filled in and open in Chrome on the owner's Mac), `due`, `prog` (what Claude is doing), `filed` (when a web form went in), `pick`, `risk`, `payoff`, and `help` (when Claude got it, 0 when it's the owner's).

- `index.html`, `app.js`: the page. It runs as a Claude artifact and uses its `db`, `mcp` (Gmail) and `sample` (web search) capabilities. Opened anywhere else, it only shows the company list.
- `brokers.json`: 603 brokers grouped into 578 contact addresses. Generated, so don't edit it by hand.
- `build_brokers.py`: rebuilds `brokers.json` from the [California data broker registry](https://cppa.ca.gov/data_broker_registry/) CSV. The current file uses the 2026-09-01 snapshot from [delistmydata/ca-data-broker-registry](https://github.com/delistmydata/ca-data-broker-registry).
- `logo.svg`, `logo.png`: the logo. `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` and `manifest.webmanifest` are for a home screen install.

No personal details belong in this folder: this repository is public. They live in the artifact's own database.

Form links draw on Yael Grauer's [Big Ass Data Broker Opt-Out List](https://github.com/yaelwrites/Big-Ass-Data-Broker-Opt-Out-List) (CC BY-NC-SA).
