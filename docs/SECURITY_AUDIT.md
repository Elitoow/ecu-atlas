# Security and privacy review

## Data flow

The app has no backend, service worker, analytics, API, remote fonts, libraries or network fetch. It loads local relative CSS/JS/demo assets. Imported files use `File.text()` and are processed in memory in the active tab. Restoring the demo drops the reference to imported records. The user can still choose to export a CSV locally.

## Input validation

- JSON requires `{ "format": "ecu-atlas-dataset", "schemaVersion": 1, "records": [...] }`.
- CSV requires a header row and matching cell counts; accepted delimiters are comma, semicolon and tab.
- Required identity fields are non-empty text `brand` and `model`; records must be unique by normalized brand/model and ID.
- Values must be scalar text, boolean, finite number or null. Limits: 5 MiB, 5,000 records, 128 CSV columns, 2,000 chars per text value.
- Unknown scalar fields are retained under `custom` with warnings. Arrays/objects in technical values are rejected.
- Formula-leading exported values (`=`, `+`, `-`, `@`, including leading whitespace) are prefixed with an apostrophe, and CSV quotes are escaped. Exported CSV includes a reserved `__ecu_atlas_types` map so ECU Atlas can distinguish this protective prefix from original text on re-import; never modify that column by hand. Other spreadsheet software may display the protective prefix.
- Aliases that converge on a metadata/spec/custom field are consolidated only when normalized values are equal. Divergent values produce a row-level error; they never silently overwrite one another.
- General notes use `notes` / `meta.notes`; the technical Portuguese `Observações` field uses `specs.notes`. Both survive together.
- Price currency is preserved as an uppercase three-letter code. Sorting groups by currency and budget filtering requires an explicit currency selection; no exchange service or conversion is used.

## Rendering and residual risk

Imported strings enter the interface through `textContent` or text nodes; imported HTML is never parsed or executed. No inline event attributes are created. JSON does not select a script or URL. CSV formula neutralization reduces common spreadsheet formula execution but cannot guarantee identical handling by every spreadsheet application; inspect exports before use. External links in imported data are displayed as text and are not made clickable. Browser tests verified same-origin requests and detected no telemetry or external requests in the application flow.

The app is designed for offline operation, but browser download behavior and local file access remain browser-controlled. This is a client-side utility, not a malware scanner or a guarantee that a user's browser is free from extensions or injected code.
