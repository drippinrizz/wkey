# drops/

One manifest per monthly drop, named `<slug>.json` (e.g. `december-2026.json`). Each lists the storefront
product slugs in that drop and their availability windows. Generated and consumed by
`scripts/new-drop.mjs`; see [docs/DROPS.md](../docs/DROPS.md) for the full flow.

Scaffold writes a manifest here; you edit the `products` array by hand; `--apply` reads it back. Checked
in so the history of each drop is reviewable. Email lists written with `--audience --out` can land here
too (e.g. `december-2026-emails.txt`) but hold recipient addresses, so keep those out of version control.

Example (`december-2026.json`):

```json
{
  "slug": "december-2026",
  "name": "December 2026 Drop",
  "theme": "Winter neon",
  "startsAt": "2026-12-01T00:00:00.000Z",
  "endsAt": "2027-01-01T00:00:00.000Z",
  "products": [
    { "product": "cyberpunk-overlay-pack", "availableFrom": null, "availableUntil": null, "sort": 0 }
  ]
}
```
