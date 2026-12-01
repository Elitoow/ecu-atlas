# Changelog

## v0.1.0-experimental — 2026-11-30

- Prepared the local-first ECU Atlas application from the audited public C.05 candidate.
- Retained 16 fictional, AI-assisted demonstration profiles; no private historical records or prices are distributed.
- Added local CSV/JSON import validation, scalar custom fields, search, filtering, sorting, technical details, comparison, currency-aware budgeting and CSV export.
- Fixed semantic CSV round-trips for all 63 technical fields, typed/custom fields, formula guards, notes, identifiers, Unicode and multiline values.
- Defined deterministic notes namespaces and rejected conflicting aliases instead of silently overwriting them.
- Kept price values in their original currency; no exchange-rate conversion or remote service is used.
- Added Node.js and Chromium regression coverage, immutable GitHub Actions pins, bilingual docs and a manually dispatched Pages workflow.
- Applied MIT only to the newly prepared application code and synthetic demonstration data; the private historical database remains excluded and unlicensed by this release.
