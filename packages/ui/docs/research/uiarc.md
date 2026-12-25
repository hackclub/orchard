# Arc (uiarc.dev)

Read 2026-12-25.

A React component and block library installed as source, with written design, motion, accessibility and copy guides.

## Motion

- Duration steps are 80 ms instant, 120 exit, 140 fast, 180 standard and 280 considered. ([Motion guide](https://uiarc.dev/r/skills/arc/motion.md))
- Exits are quicker than entrances, and every animation can be interrupted midway. ([Motion guide](https://uiarc.dev/r/skills/arc/motion.md))
- Curves in the stylesheet: enter (.16,1,.3,1), standard (.22,1,.36,1), exit (.7,0,.84,0), on-screen moves (.65,0,.35,1). ([Button](https://uiarc.dev/components/button))
- Anything that reports state never overshoots; bounce is kept for playful moments. ([Motion guide](https://uiarc.dev/r/skills/arc/motion.md))
- Move only transform and opacity; animate size only when the size itself carries information. ([Motion guide](https://uiarc.dev/r/skills/arc/motion.md))
- Press scales a control to about 0.97, except one that anchors a popup, which answers with color so the popup doesn't shift. ([Motion guide](https://uiarc.dev/r/skills/arc/motion.md))
- Stagger list items by 35 ms and keep the whole sequence under about 400 ms. ([Motion guide](https://uiarc.dev/r/skills/arc/motion.md))
- Reduced motion keeps the end state, focus and feedback, and drops travel, loops, parallax and autoplay; the duration tokens go to 0. ([Motion guide](https://uiarc.dev/r/skills/arc/motion.md), [Button](https://uiarc.dev/components/button))

## Components

- Type steps are 12, 13, 15, 17, 20, 22, 28, 34 and 40 px, in weights 400 and 500 only. ([Design guide](https://uiarc.dev/r/skills/arc/design.md))
- Controls are 32, 38 and 42 px high, growing to 44 px for touch on phones; radii are 14 for controls, 20 for panels and 24 for surfaces. ([Design guide](https://uiarc.dev/r/skills/arc/design.md))
- A nested radius is the outer radius minus the padding, never under 6 px. ([Design guide](https://uiarc.dev/r/skills/arc/design.md))
- Only floating layers get a shadow; resting cards use a border. ([Design guide](https://uiarc.dev/r/skills/arc/design.md))
- Keyboard focus is a 2 px outline at a 2 px offset, drawn 2 px inside where a container would clip it; pointer focus shows none. ([Accessibility guide](https://uiarc.dev/r/skills/arc/accessibility.md))
- A loading button is marked busy rather than disabled, so it keeps focus. ([Button](https://uiarc.dev/components/button), [Accessibility guide](https://uiarc.dev/r/skills/arc/accessibility.md))
- A destructive confirmation names the object and the consequence. ([Copy guide](https://uiarc.dev/r/skills/arc/copy.md))

## Docs presentation

- Three columns: searchable nav, content, and an on-this-page rail, with previous and next at the top. ([Button](https://uiarc.dev/components/button))
- The preview has Preview and Code tabs plus fit, phone-width and full-screen views. ([Button](https://uiarc.dev/components/button), [Dialog](https://uiarc.dev/components/dialog))
- Every page has the same section order, including keyboard, accessibility and motion sections after the props table. ([Button](https://uiarc.dev/components/button), [Dialog](https://uiarc.dev/components/dialog))
- The section on when not to use a component names the sibling to use instead. ([Button](https://uiarc.dev/components/button))

## What we take

- A short duration scale where exit is its own, faster step.
- Radius by containment: outer minus padding, with a floor.
- Busy instead of disabled while loading, so focus stays.
- One fixed section order on every docs page, with a pointer to the better sibling.
