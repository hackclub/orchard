# BoardUI

Read 2026-12-25.

A React and Tailwind design system for dashboards and agent interfaces, built on React Aria.

## Tokens

- Two color tiers: raw palette first, then tokens named by purpose; components read only the second. ([Color](https://www.boardui.com/components/color))
- Dark mode remaps the same purpose tokens, so components carry no dark overrides. ([Color](https://www.boardui.com/components/color))
- A text style sets size, line height, tracking and weight together; color is set apart from it. ([Typography](https://www.boardui.com/components/typography))
- UI text is 14/20, dense text 13/18, captions 12/16 and 11/15. ([Typography](https://www.boardui.com/components/typography))
- Headings step 16/22, 20/26, 24/34 and 32/44, with display sizes up to 64/80. ([Typography](https://www.boardui.com/components/typography))
- Only the two caption sizes add tracking: 0.15 px at 12 and 0.2 px at 11. ([Typography](https://www.boardui.com/components/typography))
- Radii in the stylesheet run 2, 4, 6, 8, 10, 12, 16, 20, 24 and 32 px. ([Button](https://www.boardui.com/components/button))

## Components

- Buttons are 36, 32 and 24 px high with 20, 18 and 14 px icons. ([Button](https://www.boardui.com/components/button))
- Four button variants cover everything: primary, secondary, ghost and danger. ([Button](https://www.boardui.com/components/button))
- An icon-only button without an accessible name is a type error. ([Button](https://www.boardui.com/components/button))
- Buttons and fields change state over 150 ms. ([Button](https://www.boardui.com/components/button))
- A tooltip has 12 px and 14 px sizes, flips when there is no room, opens on hover and focus, and closes on Escape. ([Tooltip](https://www.boardui.com/components/tooltip))

## Docs presentation

- The color page tables each token with its class, light value and dark value. ([Color](https://www.boardui.com/components/color))
- The type page shows every style as a live specimen beside its metrics and its use. ([Typography](https://www.boardui.com/components/typography))
- A component page has one section per axis (variants, sizes, icons, disabled), each with its own demo and snippet. ([Button](https://www.boardui.com/components/button))
- An on-this-page rail marks the current section, and the page copies as Markdown. ([Button](https://www.boardui.com/components/button), [Tooltip](https://www.boardui.com/components/tooltip))

## What we take

- Text styles as one token that sets size, line height, tracking and weight.
- Icon size tied to button size.
- An accessible name on icon buttons enforced by types.
- Token pages that show light and dark values side by side.
