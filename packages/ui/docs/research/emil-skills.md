# Emil Kowalski's skills

Read 2026-12-27, at commit `3ee2f065beba5b627beba0217d79d17b9c2a8423`. MIT.

Skills that teach an agent to build and check interface motion and detail. These are the patterns and numbers, in our words. The rules they led to are in [DESIGN.md](../../DESIGN.md).

## apple-design

- A spring has a damping and a response. The default is no overshoot with a response of 0.3 to 0.4. ([apple-design](https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md))
- Bounce, at a damping near 0.8, only follows a throw. ([apple-design](https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md))
- A drag begins after about 10 px, follows 1:1, and resists past the edge with a constant of 0.55. ([apple-design](https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md))
- Answer on pointer down, and let the person take hold of a thing while it moves. ([apple-design](https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md))

## emil-design-eng

- How often something happens decides whether it moves. Shortcuts used hundreds of times a day don't. ([emil-design-eng](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md))
- Interface motion stays under 300 ms. Modals and drawers can take 200 to 500. ([emil-design-eng](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md))
- Press is a scale of 0.95 to 0.98. Entrances start at 0.9 or above with a fade, never at 0. ([emil-design-eng](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md))
- Popovers grow from their trigger. Modals stay centered. ([emil-design-eng](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md))
- State uses transitions with `@starting-style`, because keyframes start over when interrupted. ([emil-design-eng](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md))

## choreograph

- Each part of a scene is the lead, a support, decoration or still. There is one lead. ([choreograph](https://github.com/emilkowalski/skills/blob/main/skills/choreograph/SKILL.md))
- Staggers step 30 to 80 ms and end within 300. ([choreograph](https://github.com/emilkowalski/skills/blob/main/skills/choreograph/SKILL.md))
- What leaves stops taking space at once, so the rest can move while it fades. ([choreograph](https://github.com/emilkowalski/skills/blob/main/skills/choreograph/SKILL.md))

## improve-animations

- Interrupt each move at 30% and at 70%, and toggle it 5 times in a second. ([improve-animations](https://github.com/emilkowalski/skills/blob/main/skills/improve-animations/SKILL.md))
- State changes on the click, never when the animation ends. ([improve-animations](https://github.com/emilkowalski/skills/blob/main/skills/improve-animations/SKILL.md))
- A closing overlay takes no clicks from its first frame, and one that stays in the page is hidden once closed. ([improve-animations](https://github.com/emilkowalski/skills/blob/main/skills/improve-animations/SKILL.md))
- A container that changes height takes 150 to 270 ms, by how far it goes. ([improve-animations](https://github.com/emilkowalski/skills/blob/main/skills/improve-animations/SKILL.md))

## animation-vocabulary

- One agreed word for each effect, so a request like "stagger" or "origin" means one thing. ([animation-vocabulary](https://github.com/emilkowalski/skills/blob/main/skills/animation-vocabulary/SKILL.md))

## gestures

- A drag dismisses at 40 to 50% of its travel, or above 500 px/s. ([gestures](https://github.com/emilkowalski/skills/blob/main/skills/gestures/SKILL.md))
- A rest of more than 50 ms before release counts as no speed. ([gestures](https://github.com/emilkowalski/skills/blob/main/skills/gestures/SKILL.md))

## fix-layout-shift

- Load every page slowly, on a phone and a desktop width, and find what moves on its own. ([fix-layout-shift](https://github.com/emilkowalski/skills/blob/main/skills/fix-layout-shift/SKILL.md))
- A skeleton line is as tall as the line height, and has every line the real row has. ([catalog](https://github.com/emilkowalski/skills/blob/main/skills/fix-layout-shift/CATALOG.md))
- Old rows stay while new ones load, and table columns have fixed widths. ([catalog](https://github.com/emilkowalski/skills/blob/main/skills/fix-layout-shift/CATALOG.md))

## break-ui

- Fill the screen with the worst real content: very long and two letter names, no name, right-to-left text, long emails and file names, 0 items and thousands. ([catalog](https://github.com/emilkowalski/skills/blob/main/skills/break-ui/CATALOG.md))

## ui-research

- Measure what others ship, say how each number is known, and end with one recommendation. ([ui-research](https://github.com/emilkowalski/skills/blob/main/skills/ui-research/SKILL.md))

## Cheatsheets

- Dates replace "days ago" after a week, changing numbers are tabular, lines stop at 65 characters, large headings tighten by 0.02em, and plurals come from the browser. ([UI](https://github.com/emilkowalski/skills/blob/main/ui-cheatsheet.md))
- Move only transform and opacity, name each property, keep animated blur under 20 px, and draw only the visible rows of a long list. ([Performance](https://github.com/emilkowalski/skills/blob/main/performance-cheatsheet.md))

## What we take

- The interruption test, for every move a person can start.
- Transitions for two-state changes, springs in script for throws and shared parts.
- A stagger with a total, at the short end: 30 ms steps and 150 ms in all.
- Worst-case content and slow loading as part of every screen check.

## Where we differ

- Dialogs grow from what opened them, because the whole design does.
- Surfaces opened by a shortcut still move, but take typing from the first frame.
- Resistance past an edge is Apple's 0.55, not 0.2.
- Cards and controls lift on hover. improve-animations would cut that to a color change, so our lift stays at 2 px and 2%, can be reversed at any point, and needs a real pointer.
