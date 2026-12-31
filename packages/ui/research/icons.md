# Icons

Decision: which icon set orchard uses everywhere, and how an icon gets its size and stroke.

Read and measured on 2026-12-31. Licences and counts are from the published packages, widths are measured on Allo in Chromium.

## Recommendation

**Lucide, at its own 2 px stroke, through one `Icon`.** Package `@lucide/svelte`, pinned to 1.96.0.

- It has an icon for all 22 of orchard's subjects.
- At 16 px its line is 1.33 px. Allo at 14 px regular is 1.34 px. No other set lands that close without changing its stroke.
- The stroke is one number, so it follows Allo's weight. Phosphor and Remix are filled outlines and can only jump between fixed weights.
- Every end and join is round, and each icon is one clear shape at 14 px.
- An extra icon costs 0.13 kB. Only what a page imports is shipped.

Hugeicons is the runner-up. Its squarer corners are closer to orchard's cards, but it draws more inside each icon: the ticks on Database, the stand on Globe and the speed lines on Timer close up at 14 px. An extra icon also costs 2.6 times as much. Look again if icons are ever used mostly at 24 px or larger.

![Nine sets beside Allo at 16, 14 and 24 px, light and dark](assets/icons-compare.webp)

A dashed red box is a subject the set has no icon for. In each block the first two rows are 16 px beside 14 px text, the third is 14 px beside 12 px text and the fourth is 24 px.

## The sets

| Set        | Icons | Missing, of 22 | Line at 16 px | Stroke can follow the text | Joins                   | Licence    | Svelte 5 package                |
| ---------- | ----- | -------------- | ------------- | -------------------------- | ----------------------- | ---------- | ------------------------------- |
| Lucide     | 2540  | 0              | 1.33          | Yes                        | Round                   | ISC        | `@lucide/svelte`, its own       |
| Phosphor   | 1512  | 0              | 1, bold 1.5   | No, six fixed weights      | Round                   | MIT        | `phosphor-svelte`, by others    |
| Tabler     | 5808  | 0              | 1.33          | Yes                        | Round, tighter corners  | MIT        | `@tabler/icons-svelte`, its own |
| Heroicons  | 324   | 5              | 1             | Yes                        | Round                   | MIT        | None of its own                 |
| Radix      | 342   | 8              | About 1       | No                         | Square, on a 15 px grid | MIT        | `radix-icons-svelte`, by others |
| Iconoir    | 1383  | 1              | 1             | Yes                        | Round                   | MIT        | None of its own                 |
| Remix      | 1539  | 0              | 1.33          | No                         | Square ends             | Apache-2.0 | `svelte-remixicon`, by others   |
| Hugeicons  | 6114  | 0              | 1             | Yes                        | Round, squircle corners | MIT, free  | `@hugeicons/svelte`, its own    |
| SF Symbols | -     | -              | -             | Yes, nine weights          | Round                   | Apple only | None                            |

- Heroicons has no Branch, Commit, Network, Webhook or Volume. Radix has no Database, Branch, Network, Webhook, Volume, Secret, Terminal or Folder. Iconoir has no Webhook.
- SF Symbols is the reference for how an icon should sit with its text, not a candidate. Its licence keeps it to apps on Apple's systems, so it isn't on the sheet. What we take from it: the icon's size and weight come from the text style.
- The 22 subjects: Deploy, Database, Job, Branch, Commit, Container, Stack, Logs, Metrics, Chart, Network, Domain, Webhook, Server, Volume, Secret, Terminal, Settings, Delete, Warning, Folder, Box.

## Stroke against Allo

The upright of a capital I in Allo, as a share of the text size:

| Weight        | Stem  | At 14 px | Lucide stroke | Drawn at 16 px |
| ------------- | ----- | -------- | ------------- | -------------- |
| Regular, 450  | 0.096 | 1.34     | 2             | 1.33           |
| Medium, 550   | 0.118 | 1.65     | 2.25          | 1.5            |
| Semibold, 650 | 0.139 | 1.95     | 2.5           | 1.67           |
| Display, 800  | 0.174 | 2.44     | 2.875         | 1.92           |

The icon matches at regular and gains less than the text above it. A 1.95 px line fills the gaps in Container and Stack at 16 px.

![The finalists at other strokes](assets/icons-strokes.webp)

At 1.75 px, which some screens used before, Lucide is 1.17 px beside 1.34 px text and looks lighter than its label. Hugeicons needs 2 px to match, and that is where its details close up.

## Size

`size = text × 1.15, to the nearest 2 px`. Whole even sizes keep the lines sharp and let the icon centre exactly in its row.

| Text style                 | Text   | Icon |
| -------------------------- | ------ | ---- |
| micro                      | 11     | 12   |
| caption, footnote, callout | 12, 13 | 14   |
| body                       | 14     | 16   |
| headline                   | 15     | 18   |
| title-3                    | 17     | 20   |
| title-2                    | 20     | 24   |
| title-1                    | 24     | 28   |
| display                    | 32     | 36   |
| hero                       | 56     | 64   |

An icon with no words beside it is sized by the box it stands in: 12 in 20, 16 in 28, 20 in 44, 24 in 48, 28 in 56 and 36 in 64. Its stroke stays 2.

Allo's capitals sit within 0.003 of the text size of the middle of the line, so an icon centred in the row is centred on the words. Inside a sentence `inline` moves it to the middle of the capitals.

## Size of the app

What a page downloads for its icons, minified and gzipped, with Svelte left out:

| Set       | First icon | 16 icons | Each extra icon |
| --------- | ---------- | -------- | --------------- |
| Tabler    | 1.0 kB     | 2.7 kB   | 0.11 kB         |
| Lucide    | 2.1 kB     | 4.1 kB   | 0.13 kB         |
| Hugeicons | 1.5 kB     | 6.6 kB   | 0.34 kB         |
| Phosphor  | 2.7 kB     | 17.8 kB  | 1.01 kB         |

Phosphor ships all six weights of every icon.

All of orchard's client JavaScript, production build:

|        | Files | Minified  | Gzip      | Brotli    |
| ------ | ----- | --------- | --------- | --------- |
| Before | 274   | 4,030,952 | 1,337,386 | 1,233,150 |
| After  | 269   | 4,015,498 | 1,335,363 | 1,231,336 |

2 kB less gzipped. `@jis3r/icons` is gone from the app, and with it the few icons that moved on hover.

## Watch out for

- `lucide-svelte` is deprecated in favour of `@lucide/svelte`.
- `@lucide/svelte` 1.97.0 can't be imported: its exports name files that aren't in the package. Check the next release before moving the pin.
- Lucide 1.x has no brand icons. `GithubMark` and `SlackMark` are ours.
- `pnpm lint` fails on an import from any other icon package in `packages/ui` and `apps/frontend`.
- Grafts still use `lucide-svelte` and `@jis3r/icons`, and the docs components still use `lucide-svelte`.
