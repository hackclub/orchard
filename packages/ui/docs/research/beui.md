# beUI

Read 2026-12-25.

Animated React components to copy into a project, with a written guide to motion decisions.

## Motion

- Decide by how often it happens, why it moves, how it should feel, and what replaces it under reduced motion. ([Motion patterns](https://beui.dev/docs/motion-patterns))
- The more often an action repeats, the closer to instant it should be. ([Motion patterns](https://beui.dev/docs/motion-patterns))
- Ranges: press 100-160 ms, tooltip and popover 125-200, dropdown and select 150-250, modal and drawer 200-500. ([Motion patterns](https://beui.dev/docs/motion-patterns))
- Stay under 300 ms unless there is a reason not to. ([Motion patterns](https://beui.dev/docs/motion-patterns))
- Ease out for entrances, ease in and out for moves on screen, linear for progress, springs for gestures. ([Motion patterns](https://beui.dev/docs/motion-patterns))
- Press scales to 0.97; a content reveal lifts by 8 px. ([Motion patterns](https://beui.dev/docs/motion-patterns))
- When small content swaps, the old leaves faster than the new arrives, over a few pixels. ([Motion patterns](https://beui.dev/docs/motion-patterns))
- When a container and its label both change, the shape moves first and the label follows. ([Motion patterns](https://beui.dev/docs/motion-patterns))
- Reduced motion keeps opacity and color, and drops travel, scale, parallax and overshoot. ([Motion patterns](https://beui.dev/docs/motion-patterns))
- Decorative hover motion runs only where the pointer can truly hover. ([Motion patterns](https://beui.dev/docs/motion-patterns))

## Components

- A tooltip waits on hover but shows at once on keyboard focus. ([Tooltip](https://beui.dev/components/motion/tooltip))
- In a toolbar the first label waits (300 ms in the demo), the next open instantly, and a click hides the label until the pointer leaves. ([Tooltip](https://beui.dev/components/motion/tooltip))
- A tooltip can serve as the accessible name of an icon-only button. ([Tooltip](https://beui.dev/components/motion/tooltip))

## Docs presentation

- Each variant or use has its own preview card, with its code collapsed below. ([Button](https://beui.dev/components/motion/button), [Tooltip](https://beui.dev/components/motion/tooltip))
- The demo itself says how to operate it, including the key that dismisses it. ([Tooltip](https://beui.dev/components/motion/tooltip))
- Props are listed per exported part, with type, default and description. ([Tooltip](https://beui.dev/components/motion/tooltip))
- Install switches between CLI and manual, then by package manager. ([Button](https://beui.dev/components/motion/button), [Tooltip](https://beui.dev/components/motion/tooltip))

## What we take

- Motion ranges per kind of surface, as checkable limits.
- Tooltip timing as a group: first waits, neighbors don't, focus never does.
- Hover motion only behind a pointer check.
- One preview card per use, with a one-line hint on how to operate it.
