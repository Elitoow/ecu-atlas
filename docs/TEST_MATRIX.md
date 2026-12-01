# Test matrix

| Area | Automated evidence | Coverage |
|---|---|---|
| Existing data core and demo | `npm run test:node` | Historical candidate checks plus schema, demo, validation, duplicates and import behavior |
| CSV semantic round-trip | `tests/data-core.test.cjs` | All 63 technical columns, custom values, types, Unicode, quoting, multiline, unknowns, formula guard, notes, IDs, prices and duplicates |
| JSON alias conflicts | `tests/data-core.test.cjs` | Equal alias consolidation and rejection of divergent values |
| Currency handling | `tests/data-core.test.cjs`, `tests/browser.test.cjs` | Currency preserved; price groups remain separate; budget requires explicit currency |
| Browser workflow | `npm run test:browser` | Chromium import, search, filter, detail, comparison, CSV re-import, formula safety, demo restore and responsive view under `/ecu-atlas/` |
| Offline / network | `tests/browser.test.cjs` | Local `file://` asset load and same-origin-only requests in the browser run |
| Integrity | `npm run test:integrity` | JavaScript syntax, required local assets, no remote application dependencies, license, action SHA pins and synthetic-only demo |

Run the full suite with `npm ci && npm test`. GitHub CI executes Node and Chromium suites separately. CI results are not represented as passing until the workflow run completes.
