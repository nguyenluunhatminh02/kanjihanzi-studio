# hanzi-writer-data — stroke data source

| Field                         | Value                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Name**                      | hanzi-writer-data                                                                                       |
| **URL (package)**             | https://github.com/chanind/hanzi-writer-data                                                            |
| **URL (npm)**                 | https://www.npmjs.com/package/hanzi-writer-data                                                         |
| **URL (upstream extraction)** | https://github.com/skishore/makemeahanzi (Make Me A Hanzi)                                              |
| **License**                   | Arphic Public License (ARPHICPL) — see `ARPHICPL.TXT` in this directory                                 |
| **License URL**               | https://github.com/chanind/hanzi-writer-data/blob/master/ARPHICPL.TXT                                   |
| **Copyright**                 | Arphic Technology Co., Ltd. (original fonts, 1999); stroke data extracted by Make Me A Hanzi (skishore) |
| **Version**                   | 2.0.1 (npm dist-tag `latest` at ingest time)                                                            |
| **Date ingested**             | 2026-12-13                                                                                              |

## Scope

Per-character JSON files for every glyph listed in
`packages/stroke-data/seed/zh/index.json` (132 characters: 122 Simplified,
10 Traditional). Files are named `U+XXXX.json` and are byte-identical copies
of the corresponding `<glyph>.json` from the npm tarball
`hanzi-writer-data-2.0.1.tgz`.

Each file has the hanzi-writer shape:

```json
{
  "strokes": ["M ... Q ...", "..."],
  "medians": [[[x, y], ...], ...]
}
```

- `strokes` — SVG path outlines per stroke, in a 1024×1024 grid.
- `medians` — directional centerlines per stroke (same grid); used as the
  internal `centerline` with `directionVerified: true`.

## License note (important)

The original ingestion brief referred to `https://github.com/skishore/hanzi-writer-data`
as MIT-licensed. That repository does not exist (HTTP 404). The maintained
data package is **chanind/hanzi-writer-data**, and its license is the
**Arphic Public License**, not MIT: the stroke data was extracted from
Arphic Technology fonts by the Make Me A Hanzi project. The Hanzi Writer
_library_ is MIT; the _data_ is licensed separately under ARPHICPL.

`ARPHICPL.TXT` is retained unaltered here as required by that license.
Do not re-label this data as MIT.

## Conversion

See `packages/stroke-data/src/import/adapters/hanziwriter.adapter.ts`
and `packages/stroke-data/scripts/ingest-hanziwriter.ts`.
