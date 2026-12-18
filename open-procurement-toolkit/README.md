# TenderScope Open Procurement Toolkit

Early developer preview (0.1.0). A small, dependency-free JavaScript toolkit for
normalizing procurement BOQs and identifying evidence gaps. Runs locally in Node.js
22+, without an account, API key, database or network requests.

## Quick start

From the repository root:

```sh
cd open-procurement-toolkit
npm test
node example.mjs
```

## API

- `parseCSV(text)`: comma-separated text with quoted fields, embedded newlines,
  escaped quotes and UTF-8 BOM; rejects duplicate headers and malformed rows.
  Headers are case-insensitive; blank records are ignored.
- `normalizeBOQ(csv, mapping)`: map source column names to id, description,
  quantity and unit. Quantities must be plain positive decimal numbers;
  invalid quantities remain null or are flagged by validation. sourceRow is
  the 1-based data-record index, not a physical file line number.
- `verifyBOQ(items, expectedCount)`: check independent expected item count,
  duplicate IDs, required fields and quantities. A structurally valid result
  does not mean the BOQ is authoritative or technically compliant.
- `extractGeMReferences(text)`: find GeM bid reference candidates and character
  offsets in already-extracted text. No PDF decoding, OCR, or live lookup.
- `reviewEvidence(requirements, evidence)`: identify missing evidence links;
  a linked quote only signals availability for human review, never compliance.
  Each evidence entry needs requirementId, source, locator and quote.

The normalized item shape is {id, description, quantity, unit, sourceRow}.
The caller must independently verify official item count, source provenance,
evidence accuracy and the original tender. This tool does not interpret laws,
award eligibility or certify products. It does not scrape GeM or submit bids.
Examples are synthetic; no buyer or vendor information is bundled.

## Contributing

Issues and small pull requests with synthetic or redistributable fixtures are
welcome. Describe the input format and expected output; add a regression test.
Never submit credentials, personal data, private bid documents or proprietary
catalogues. Avoid inflated adoption claims. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence and scope

MIT applies only to the newly authored software and documentation in this
directory. It does not relicense any parent repository content, TenderScope
backend, database, trade marks or third-party material. No npm registry
publication or independent adoption is claimed at this stage.
