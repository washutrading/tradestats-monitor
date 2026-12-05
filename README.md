# tradestats-monitor

External monitor for [tradestats.dev](https://tradestats.dev). A GitHub Actions workflow runs every 5 minutes, outside Cloudflare, and makes five read-only checks:

| Check | What it requests |
|---|---|
| `home` | `GET /` |
| `catalog` | `GET /api/v1/get_catalog` (also records each country's latest month) |
| `mcp` | `POST /mcp` (MCP `initialize`) |
| `data` | `GET /api/v1/get_item_summary?reporter=JP&flow=import&code=850760` |
| `pages` | `GET /en/compare/` |

The result is posted to `https://tradestats.dev/status/report` and shown at <https://tradestats.dev/status> (current state, observed uptime, data freshness, incidents).

**This is a record of what was observed, not a service level agreement.** No availability is promised; see the [Pricing](https://tradestats.dev/pricing) and [Terms](https://tradestats.dev/terms) pages.

The repository holds no secrets. The workflow reads one repository secret, `STATUS_TOKEN`, that authorises the report. `keepalive.yml` makes one empty commit a month so GitHub does not disable the schedule after 60 days without activity.

Operated by Washu Trading LLC. Contact: data@washutrading.com
