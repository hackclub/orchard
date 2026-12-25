# Transitions.dev

Read 2026-12-25.

A library of small UI transitions given as CSS and React, each with its own tokens and a reduced-motion guard.

## Motion

- One curve, (.22,1,.36,1), is shared by most recipes. ([Modal](https://transitions.dev/transitions/modal-open-close.md), [Menu dropdown](https://transitions.dev/transitions/menu-dropdown.md), [Toast](https://transitions.dev/transitions/toast-open-close.md), [Tabs](https://transitions.dev/transitions/tabs-sliding.md))
- A modal opens in 250 ms and closes in 150 ms, scaling from 0.96. ([Modal](https://transitions.dev/transitions/modal-open-close.md))
- A menu opens in 250 ms from scale 0.97 at its trigger's corner, and closes in 150 ms to only 0.99. ([Menu dropdown](https://transitions.dev/transitions/menu-dropdown.md))
- A tooltip waits 80 ms, enters in 150 ms and leaves in 50 ms; the wait applies to showing only. ([Tooltip](https://transitions.dev/transitions/tooltip-open-close.md))
- Moving between neighboring triggers slides the open tooltip across in 160 ms with no new wait. ([Tooltip](https://transitions.dev/transitions/tooltip-open-close.md))
- A toast enters in 350 ms over 16 px and leaves in 250 ms. ([Toast](https://transitions.dev/transitions/toast-open-close.md))
- The selected-tab pill slides in 250 ms. ([Tabs](https://transitions.dev/transitions/tabs-sliding.md))
- An accordion takes 250 ms both ways, with its chevron on the same timing. ([Accordion](https://transitions.dev/transitions/accordion.md))
- An error shake moves 6 px in legs of 80 and 60 ms, and the message stays 3 s before the border fades back over 280 ms. ([Error shake](https://transitions.dev/transitions/error-state-shake.md))
- A skeleton pulses to half opacity over 1 s, then content fades in over 400 ms; going back to the skeleton is instant. ([Skeleton](https://transitions.dev/transitions/skeleton-loader-and-reveal.md))

## Reduced motion and accessibility

- Each recipe turns its transition off under reduced motion while the result still happens. ([Accessibility](https://transitions.dev/detail.html?doc=accessibility), [Modal](https://transitions.dev/transitions/modal-open-close.md))
- State lives in the markup and text, never in movement alone. ([Accessibility](https://transitions.dev/detail.html?doc=accessibility))
- Stay with properties the compositor can handle, and use will-change sparingly. ([Accessibility](https://transitions.dev/detail.html?doc=accessibility))

## Docs presentation

- Preview, CSS and React tabs share one stage, so the demo and code sit in the same place. ([Modal page](https://transitions.dev/detail.html?t=modal-open-close))
- Every demo has a labeled button that plays it again. ([Modal page](https://transitions.dev/detail.html?t=modal-open-close))
- Demos hold plain placeholder shapes, so the motion is the subject. ([Library](https://transitions.dev/library.html), [Modal page](https://transitions.dev/detail.html?t=modal-open-close))
- The library page filters by category chips with counts, and each card runs live. ([Library](https://transitions.dev/library.html))

## What we take

- Open 250 / close 150 as the overlay pair, on one shared curve.
- Tooltip delay on show only; no delay when moving to a neighbor.
- A replay control on every motion demo, over neutral content.
- An error message that stays until fixed, not one that times out after 3 s as here.
