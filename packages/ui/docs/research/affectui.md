# affectUI

Read 2026-12-25.

A React UI kit with one file per component, no dependencies, and a documented token set.

## Motion

- Five steps, each with a job: 120 ms hover and press, 160 fades and tooltips, 220 menus and popovers, 320 larger panels, 420 list entrances. ([Motion](https://www.affectui.com/design-system/motion))
- Anything a person waits on stays under a quarter second, and exits are a little faster. ([Motion](https://www.affectui.com/design-system/motion))
- The main curve is (.22,1,.36,1); the overshooting one is for a small pop, never for travel across the screen. ([Motion](https://www.affectui.com/design-system/motion))
- List entrances stagger by 30-60 ms and rise 4 px. ([Motion](https://www.affectui.com/design-system/motion))
- At most one eye-catching motion per component. ([Motion](https://www.affectui.com/design-system/motion))
- Reduced motion removes movement, allows a fade at most, and stops loops. ([Motion](https://www.affectui.com/design-system/motion))

## Tokens

- Focus is one 2 px outline, keyboard only, 2 px outside, or 2 px inside where it would be cut off; text fields strengthen their edge instead. ([Focus](https://www.affectui.com/design-system/focus))
- Radii are 5, 7 and 10 px. ([Radius](https://www.affectui.com/design-system/radius))
- Spacing is 2, 4, 6, 8, 12, 16 and 24 px, each with a named use. ([Spacing](https://www.affectui.com/design-system/spacing))
- Dialogs and popovers use the browser's top layer, so the page has no z-index race. ([Layers](https://www.affectui.com/design-system/layers))

## Components

- A loading button keeps its label, swaps its icon for a spinner and stays focusable. ([Button](https://www.affectui.com/components/button))
- A tooltip waits 500 ms, shows at once on focus, and opens instantly on a neighbor within 300 ms. ([Tooltip](https://www.affectui.com/components/tooltip))
- A tooltip never holds anything essential, since touch never shows it. ([Tooltip](https://www.affectui.com/components/tooltip))
- Skeletons appear only after 150 ms and are skipped for waits under about 300 ms. ([Full docs text](https://www.affectui.com/llms-full.txt))

## Docs presentation

- The token overview is a grid of small visual tiles, one per group. ([Design system](https://www.affectui.com/design-system))
- Each motion token is a row with its name, use and value, and plays when hovered. ([Motion](https://www.affectui.com/design-system/motion))
- A component demo is one stage with labeled rows for styles, sizes and states, plus its own theme switch and replay. ([Button](https://www.affectui.com/components/button))

## What we take

- A named job for each duration and spacing step, not only a number.
- Focus ring 2 px wide at a 2 px offset, inset where clipped.
- Native dialog and popover for layering.
- Token pages that play or draw the token.
