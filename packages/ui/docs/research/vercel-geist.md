# Vercel Geist

Read 2026-12-25.

Guidance comes from the page text. Pixel values for type, spacing, focus and motion come from the stylesheets those pages load, so they describe the live site and may change without notice. The 48, 56 and 64px heading values were not read.

## Typography

- Headings are semibold and tighten as they grow, as size/line height: 14/20, 16/24, 20/26, 24/32, 32/40, 40/48, 72/72. ([Typography](https://vercel.com/geist/typography))
- Heading letter spacing runs from -0.28px at 14px to -0.96px at 24px and -2.4px at 40px. ([Typography](https://vercel.com/geist/typography))
- Labels, for single lines: 12/16, 13/16, 14/20, 16/20, 18/20, 20/32. ([Typography](https://vercel.com/geist/typography))
- Copy, for wrapping text: 13/18, 14/20, 16/24, 18/28, 20/36, 24/36. ([Typography](https://vercel.com/geist/typography))
- Button text is medium weight: 12/16, 14/20, 16/20. ([Typography](https://vercel.com/geist/typography))
- 14px is the everyday size for both labels and copy; 13px mono pairs with a 14px label. ([Typography](https://vercel.com/geist/typography))

## Color

- Each scale has fixed jobs: 1 to 3 component background at rest, hover, active; 4 to 6 the same for borders. ([Colors](https://vercel.com/geist/colors))
- Steps 7 and 8 are high-contrast backgrounds, 9 is secondary text and icons, 10 is primary text. ([Colors](https://vercel.com/geist/colors))

## Radius and elevation

- Base and small surfaces and tooltips have a 6px radius. ([Materials](https://vercel.com/geist/materials))
- Medium and large surfaces, menus and modals have a 12px radius; fullscreen surfaces have 16px. ([Materials](https://vercel.com/geist/materials))
- Use the lowest elevation that still reads, and never put two materials on one element. ([Materials](https://vercel.com/geist/materials))
- Check elevation in both themes, because shadows read weaker on dark. ([Materials](https://vercel.com/geist/materials))

## Focus, size and spacing

- The focus ring is a 2px gap in the background color followed by a 2px ring. ([Button](https://vercel.com/geist/button))
- A focused input darkens its 1px border and adds a 4px translucent halo. ([Input](https://vercel.com/geist/input))
- Form controls are 32, 36 or 40px high; text is 14px, or 16px in the large size. ([Input](https://vercel.com/geist/input))
- Spacing sits on a 4px base: 4, 8, 12, 16, 24, 32, 40, 64, 96, 128, 192, 256. ([Introduction](https://vercel.com/geist/introduction))

## Motion

- Popovers take 200ms; overlays take 300ms and scale up from 0.96. ([Modal](https://vercel.com/geist/modal))
- Buttons change state over 150ms. ([Button](https://vercel.com/geist/button))

## Components

- A loading button stays focusable and announces that it's busy. ([Button](https://vercel.com/geist/button))
- Button labels are a verb plus a noun; Submit, OK and Confirm are out. ([Button](https://vercel.com/geist/button))
- An empty state has one primary action and at most one secondary. ([Empty state](https://vercel.com/geist/empty-state))
- An empty search result quotes what the person typed. ([Empty state](https://vercel.com/geist/empty-state))
- System errors carry a copyable ID; validation and permission errors don't need one. ([Error](https://vercel.com/geist/error))
- Error copy states what happened, then the way out, with no apology and no jokes. ([Error](https://vercel.com/geist/error))
- A skeleton matches the final size and holds nothing focusable. ([Skeleton](https://vercel.com/geist/skeleton))
- Spinners suit single actions of roughly 1 to 3 seconds. ([Spinner](https://vercel.com/geist/spinner))
- Validation names the field and the limit, ends with a period and skips "please". ([Input](https://vercel.com/geist/input))
- A modal title is a statement, never a question, and its primary button repeats the title's verb. ([Modal](https://vercel.com/geist/modal))
- Destructive modals focus Cancel first. ([Modal](https://vercel.com/geist/modal))
- A completion toast is a noun plus a past participle, without "successfully" or a final period. ([Toast](https://vercel.com/geist/toast))
- Undo stays available for 5 to 10 seconds. ([Toast](https://vercel.com/geist/toast))
- Tooltips open after about 150ms on hover, also open on focus, and close with Escape. ([Tooltip](https://vercel.com/geist/tooltip))

## What we take

- A 2px ring with a 2px gap, so focus reads on any surface. ([Button](https://vercel.com/geist/button))
- Two line heights per size: tight for single-line labels, looser for wrapping copy. ([Typography](https://vercel.com/geist/typography))
- Radius grows by surface: 6px small, 12px floating, 16px fullscreen. ([Materials](https://vercel.com/geist/materials))
- Overlay motion of 200ms for popovers and 300ms for modals. ([Modal](https://vercel.com/geist/modal))
- The dialog and toast wording rules, in sentence case instead of Geist's Title Case. ([Toast](https://vercel.com/geist/toast))
