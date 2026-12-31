# Typography

Decision: Allo for the interface, with one size, line, weight, tracking, roundness and set of features for each role. JetBrains Mono only for code.

Read on 2026-12-31. F is read from our font file, M is measured in Chromium or with HarfBuzz, D is documented by the source. See it live on [the specimen page](../../../apps/ui-docs/src/routes/foundations/typography/+page.svelte).

## Recommendation

| Part         | What we do                                                                                                                              |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Optical size | Leave it automatic. It already tightens big text, so tracking on titles is about half of what a font without it needs                   |
| Weight       | Three weights, 450, 550 and 650, and 20 less in dark. Order comes from weight before size                                               |
| Roundness    | Says what a thing is: nearly sharp for ids and numbers, friendly for text, round for controls                                           |
| Figures      | Tabular wherever numbers stack, change or are compared. Proportional in sentences                                                       |
| Identifiers  | Allo with clear letter shapes and a slashed zero                                                                                        |
| Code         | JetBrains Mono, only where text has to line up character by character                                                                   |
| Dense views  | `data-density="compact"` moves every role down one step. Nothing goes under 11 px                                                       |
| Loading      | One preloaded file with the common characters. Text shows at once, and a font that comes late waits for the next load, so nothing moves |

## The family

| Fact        | Value                                                                                                       |     |
| ----------- | ----------------------------------------------------------------------------------------------------------- | --- |
| Source      | [joshpuckett/allo](https://github.com/joshpuckett/allo), [allo.joshpuckett.me](https://allo.joshpuckett.me) | D   |
| Made from   | Inter 4.2                                                                                                   | D   |
| Licence     | SIL Open Font License 1.1                                                                                   | F   |
| Our version | 1.100. The newest is 1.2.5                                                                                  | F D |
| Characters  | 560, in 732 glyphs: Latin, Vietnamese, currency, arrows and interface symbols                               | F   |
| Heights     | 2048 units, ascent 1984, descent -494, x-height 1118, capitals 1490                                         | F   |

### Axes

| Axis         | Range      | Default | What it does                                                                                                   |
| ------------ | ---------- | ------- | -------------------------------------------------------------------------------------------------------------- |
| `wght`       | 100 to 900 | 400     | Nine named weights: Thin, Extra Light, Light, Regular, Medium, Semi Bold, Bold, Extra Bold, Black              |
| `opsz`       | 9 to 32    | 14      | Small at 9, Text at 14, Display at 32. The browser sets it from the font size. Below 14 only the spacing opens |
| `ROND`       | 0 to 100   | 50      | Sharp at 0, Friendly at 50, Round at 100. Ends of strokes and corners only                                     |
| Width `wdth` | None       |         | There is no condensed or expanded cut. A tight column needs a smaller step or fewer characters                 |
| Slant `slnt` | None       |         | Obliques are separate files                                                                                    |

Obliques are drawn at 9 degrees and not slanted by the browser. We ship Light, Regular, Medium, Semi Bold and Bold; the source has all nine weights. They have no optical size or roundness.

### Features

| Tag                         | Does                                            | Where we use it                          |
| --------------------------- | ----------------------------------------------- | ---------------------------------------- |
| `tnum`                      | Every figure has the same width                 | Tables, metrics, badges, ids             |
| `zero`                      | Slashed zero                                    | Ids                                      |
| `ss02`                      | Serifs on I, tail on l, foot on 1, slashed zero | Ids                                      |
| `case`                      | Brackets, dashes and @ rise to the capitals     | Key caps, capitals                       |
| `calt`                      | The same rise, only beside capitals             | Everywhere, on by default                |
| `clig`                      | `->` becomes an arrow                           | On by default, off in ids                |
| `liga`                      | One crossbar through ff, tt and ft              | On by default                            |
| `frac`                      | 1/2 becomes a fraction                          | Only an amount written as a fraction     |
| `sups` `subs` `numr` `dnom` | Raised, lowered and fraction figures            | Not used                                 |
| `ss01`                      | Single-story a                                  | Not used. It gets close to o at 12 px    |
| `ss03`                      | Open 4, 6 and 9                                 | Not used. The closed forms suit the text |
| `cv01` `cv02` `cv03` `cv04` | One part of `ss02` each                         | Not used alone                           |
| `cv05`                      | Dotted zero                                     | Not used. A dot fills in at 11 px        |
| `kern` `mark` `mkmk` `ccmp` | Pair spacing and accents                        | On by default                            |
| `ss04` `ss05` `locl`        | Broken-bar currency, round dots, local forms    | Newer than our file                      |

There is no `lnum` or `onum`. Figures are always lining, and proportional until `tnum` is on.

Letter spacing other than 0 turns `liga` and `clig` off in every browser. Body, callout, footnote and ids have none, so they keep the features they ask for.

## What we measured

| Question                            | Result                                                                                                                          |     |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --- |
| How much does optical size tighten? | Width against the size 14 drawing: 1.023 at 11 px, 1.014 at 12, 1.006 at 13, 0.982 at 17, 0.964 at 20, 0.940 at 24, 0.893 at 32 | M   |
| Does roundness change the width?    | By 0.17% at most, so a label can round on press and nothing moves                                                               | M   |
| Does weight change the width?       | About 2% from regular to semibold. A selected item must keep its weight, or reserve the room                                    | M   |
| How wide is Allo next to Arial?     | 1.05 at regular, 1.06 at medium, and the same as Arial Bold at semibold                                                         | M   |
| What does the roundness axis cost?  | A file fixed at one roundness is about 94 KB, against 242 KB. The roles need the axis                                           | M   |

The old titles had both the optical size and the tracking of a font without one: -0.022em on top of 10.7% at 32 px. The new tracking is about half.

SF gives each size its own tracking and Inter tightens with size too. Allo does most of that on its own axis, so what is left for tracking is small and still grows with the size.

## Roles

Sizes are px, shown as size/line.

| Role          | Regular | Compact | Weight   | Tracking | Roundness        | Features                        | Why                                                                                                |
| ------------- | ------- | ------- | -------- | -------- | ---------------- | ------------------------------- | -------------------------------------------------------------------------------------------------- |
| Large title   | 32/40   | 24/32   | Semibold | -0.014em | 70               | None                            | Once on a page. The Display drawing is at its full size here                                       |
| Title 1       | 24/32   | 20/28   | Semibold | -0.011em | 70               | None                            | A resource name. Tight enough to read as one word shape                                            |
| Title 2       | 20/28   | 17/24   | Semibold | -0.008em | 70               | None                            | A dialog or section                                                                                |
| Title 3       | 17/24   | 15/20   | Semibold | -0.005em | 70               | None                            | 3 px over body is the least that reads as a title                                                  |
| Headline      | 15/20   | 14/20   | Semibold | -0.003em | 70               | None                            | A card title. Same line as body, so a row keeps its rhythm                                         |
| Body          | 14/20   | 13/20   | Regular  | 0        | 50               | None                            | The size the Text drawing is made for, so it needs nothing                                         |
| Callout       | 13/20   | 12/16   | Regular  | 0        | 50               | None                            | Second lines. Same line as body, so they mix in one row                                            |
| Subhead       | 13/20   | 12/16   | Medium   | 0        | 50               | None                            | Heads a small group. Weight sets it apart, not size                                                |
| Footnote      | 12/16   | 11/16   | Regular  | 0        | 50               | None                            | Hints. Optical size already opens the spacing                                                      |
| Caption       | 12/16   | 11/16   | Regular  | 0        | 50               | None                            | Chart and image labels                                                                             |
| Button        | 15/20   | 14/20   | Semibold | -0.003em | 85               | None                            | Semibold holds on a filled ground. Small is 13/20, large 17/24                                     |
| Label         | 13/20   | 12/16   | Medium   | 0        | 50               | None                            | Above a field. Lighter than a title, stronger than its hint                                        |
| Sidebar item  | 14/20   | 13/20   | Medium   | 0        | 85, 100 selected | None                            | One weight in both states, so selecting moves nothing. Roundness and ground show the choice        |
| Table heading | 12/16   | 11/16   | Medium   | 0        | 50               | None                            | Under the cells in size, over them in weight                                                       |
| Table cell    | 13/20   | 12/16   | Regular  | 0        | 30               | `tnum`                          | Digits line up down a column                                                                       |
| Metric        | 20/28   | 17/24   | Semibold | -0.008em | 30               | `tnum`                          | A live number keeps its width as it counts                                                         |
| Identifier    | 13/20   | 12/16   | Regular  | 0        | 10               | `ss02` `zero` `tnum`, no `clig` | I, l, 1, O and 0 are read out and typed. Allo is narrower than mono and matches the text beside it |
| Badge         | 11/16   | 11/16   | Medium   | +0.01em  | 30               | `tnum`                          | The floor. Medium and a little air keep it legible on a tint                                       |
| Key cap       | 11/16   | 11/16   | Medium   | +0.01em  | 85               | `case`                          | ⌘, ⌥ and ⇧ are drawn in Allo, so they match the letters                                            |
| Code          | 13/20   | 12/16   | Regular  | 0        | None             | None                            | JetBrains Mono. Logs, terminals, editors, diffs                                                    |

Dark takes 20 off each weight, because light text on a dark ground spreads. A panel with `data-scheme="dark"` does the same inside a light page.

Touch fields stay at 16 px in both densities. iOS zooms into anything smaller.

## Loading

| Part        | What we do                                                                                                                   | Why                                                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Files       | Core, 242 KB, has 116 characters. Extended, 368 KB, has the other 444. The whole font, 690 KB, is only for weights under 400 | An English page downloads a third of what it did                                                                            |
| Preload     | Core only                                                                                                                    | Everything else waits until a character needs it                                                                            |
| Display     | `optional` for Allo and JetBrains Mono, `swap` for the typefaces someone can pick                                            | Text is never missing, and a late file never changes a page someone is reading. A font picked to read better always arrives |
| Fallback    | Arial or a font with its widths, in three weight ranges, scaled to 105%, 106% and 100%                                       | The old one was one range at 93%, about 12% too narrow                                                                      |
| Picked live | Orchard loads the font again when someone picks Allo or Mono                                                                 | A browser keeps a late optional font off until the next load, even once the file is there                                   |
| Code        | JetBrains Mono is fetched when the page is idle                                                                              | The first log or terminal someone opens already has it                                                                      |

To cut the files again after an update of the font, run `subset-allo.py` in `packages/ui/scripts`. It needs `fonttools` and `brotli`, and fails when the character ranges in `fonts.css` don't match.

## Open

- Android has no font with Arial's widths, so a late load there shows Roboto unscaled. The late font still waits, so nothing switches.
- Version 1.2.5 adds round dots and local forms. Nothing we use changes, so the update can wait.
