# ECU Atlas

**Offline automotive ECU schema explorer and CSV/JSON comparison workbench.**

![ECU Atlas Workbench Interface](assets/ecu-atlas-preview.png)

**Experimental ECU data explorer · v0.1.0**

An interactive automotive ECU data explorer and comparison tool with local dataset import, filtering and technical specification comparison.

> The bundled 16-profile dataset is synthetic. It describes no real manufacturer, ECU, vehicle fitment, product specification, price, recommendation or commercial availability. ECU Atlas is a research/workbench interface, not tuning or repair advice.

[Live demonstration](https://elitoow.github.io/ecu-atlas/) · [Português brasileiro](README.pt-BR.md)

## Run locally

Open `index.html` in a current browser. The application and bundled demo work without a server or external services. Imports remain in memory in the current tab and are not uploaded. Use **Restore synthetic demo** to clear the imported dataset.

## Features

- Search manufacturer, ECU model and technical values; filter by field knowledge and sequential cylinder limit.
- Sort by manufacturer/model, documented field count or imported price. Price groups remain in their original currencies; budget filtering requires one explicitly selected currency and never converts values.
- Compare up to four profiles, inspect all 63 technical fields and export visible rows to CSV.
- Import local CSV or schema-versioned JSON. Unknown scalar columns are retained and identified; malformed or duplicate records are rejected.
- Explicitly distinguish **Present**, **Absent**, **Not documented** and **Documented value**. Unknown is not treated as absent.
- Optional budget filter appears only when imported records have prices; demo profiles have none.

See [DATA_FORMAT.md](docs/DATA_FORMAT.md), [provenance and rights](docs/PROVENANCE_AND_LICENSE.md), [security audit](docs/SECURITY_AUDIT.md) and [test matrix](docs/TEST_MATRIX.md).

## Privacy and safety

This is a static, local-first browser application. Dataset files are read using the browser File API, validated in memory and never sent to a service. Imported values are rendered as text. CSV export quotes values and prefixes formula-leading cells to reduce spreadsheet formula execution risk. Imports are still untrusted user content; review exports before sharing.

The public demo contains synthetic profiles only. Historical workbooks, historical 25-entry shortlist and prices, third-party brochures, and materials with uncertain redistribution rights are excluded. The historical 153-profile database remains private and does not accompany this distribution. Imported files remain in the browser. See the provenance and security notes before importing or sharing data.

## Development

Requires Node.js 22 or later for tests. Playwright is a development-only dependency; the application has no runtime package dependencies.

```sh
npm ci
npm test
```

The site supports repository subpaths such as `/ecu-atlas/`. CI runs on pushes and pull requests. GitHub Pages deployment is a separate manual workflow.

## Release status

MIT applies to the newly prepared application code and the explicitly synthetic demonstration data in this repository. It does not apply to user-imported datasets or the private historical database. This is not an official manufacturer catalog, current commercial source, or certified compatibility tool. Authorship and historical source provenance have documented limitations.

## Project History

- **Public release:** repository created 2026-12-01.
- **Lineage:** Original development dates are not verified; the repository creation date is the only verified date.
- **Last verified push:** 2026-12-16. Status: experimental.
- **Development and AI assistance:** Most code was generated with AI coding assistants (including Codex, ChatGPT and Claude) under the owner's direction; some parts were written by the owner. Line-by-line authorship is not claimed. Owner's contribution: requirements, technical direction, domain knowledge, testing, quality evaluation, integration and decisions.

## Português

Leia [README.pt-BR.md](README.pt-BR.md) para a documentação em português.
