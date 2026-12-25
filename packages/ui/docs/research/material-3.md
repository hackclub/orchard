# Material 3

Read 2026-12-25.

Sizes are in dp, read here as CSS px. The easing and duration page says components have moved to a spring-based system; durations are still used for transitions, so the timings below are the older of the two systems.

## Motion durations

- Short steps are 50, 100, 150 and 200ms; medium steps are 250, 300, 350 and 400ms. ([Motion tokens](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md))
- Long steps are 450, 500, 550 and 600ms; extra-long steps are 700, 800, 900 and 1000ms. ([Motion tokens](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md))
- Duration grows with the area covered: about 200ms for a small area, 500ms for a large one. ([Applying easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration))
- Exits are shorter than enters, because leaving needs less attention than what comes next. ([Applying easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration))
- Standard set: 300ms on screen, 250ms entering, 200ms leaving. ([Applying easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration))
- Emphasized set: 500ms on screen, 400ms entering, 200ms leaving. ([Applying easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration))
- In the web components a dialog opens in 500ms and closes in 150ms. ([Dialog animations](https://github.com/material-components/material-web/blob/main/dialog/internal/animations.ts))

## Easing

- Standard is (0.2, 0, 0, 1), standard decelerate (0, 0, 0, 1), standard accelerate (0.3, 0, 1, 1). ([Motion tokens](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md))
- Emphasized decelerate is (0.05, 0.7, 0.1, 1) and emphasized accelerate (0.3, 0, 0.8, 0.15). ([Motion tokens](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md))
- Elements entering decelerate; elements leaving for good accelerate. ([Applying easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration))
- Something that can be brought back, like a drawer, leaves on the emphasized curve and settles just off screen. ([Applying easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration))

## Reduced motion

- With reduced motion on, slides and scales give way to subtle fades. ([Transitions](https://m3.material.io/styles/motion/transitions/applying-transitions))
- The focus ring's animation is switched off under reduced motion, and the ring stays. ([Focus ring styles](https://github.com/material-components/material-web/blob/main/focus/internal/_focus-ring.scss))

## Shape

- The corner scale is 0, 4, 8, 12, 16, 20, 28, 32, 48 and full. ([Corner radius scale](https://m3.material.io/styles/shape/corner-radius-scale))
- Nested corners subtract the padding: a 48dp outer corner with 14dp of padding gives 34dp inside. ([Corner radius scale](https://m3.material.io/styles/shape/corner-radius-scale))

## Type

- Display is 57/64, 45/52, 36/44; headline is 32/40, 28/36, 24/32. ([Type tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-typescale.scss))
- Title is 22/28, 16/24, 14/20; body is 16/24, 14/20, 12/16. ([Type tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-typescale.scss))
- Labels are 14/20, 12/16 and 11/16. ([Type tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-typescale.scss))

## States

- A state is a translucent layer of the content color: hover 8%, focus 10%, press 10%, drag 16%. ([State layers](https://m3.material.io/foundations/interaction/states/state-layers))
- The web token file still has 12% for focus and press, so the page and the code disagree. ([State tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-state.scss))

## Targets

- Touch targets are at least 48 by 48dp, even around a 24dp icon. ([Structure](https://m3.material.io/foundations/designing/structure))
- Pointer targets are at least 44 by 44dp. ([Structure](https://m3.material.io/foundations/designing/structure))

## Focus and contrast

- The focus ring is 3px wide and sits 2px outside the element, or flush when drawn inward. ([Focus ring tokens](https://github.com/material-components/material-web/blob/main/tokens/_md-comp-focus-ring.scss))
- Small text has at least 4.5:1 against its background; large text has at least 3:1. ([Color contrast](https://m3.material.io/foundations/designing/color-contrast))
- Buttons placed side by side each have 3:1 between their container and the background. ([Color contrast](https://m3.material.io/foundations/designing/color-contrast))

## What we take

- Exits run at about half to four fifths of the enter time. ([Applying easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration))
- Duration follows the area moved, not the component's name. ([Applying easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration))
- Decelerate in, accelerate out. ([Applying easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration))
- Inner radius is the outer radius minus the padding. ([Corner radius scale](https://m3.material.io/styles/shape/corner-radius-scale))
- Reduced motion swaps movement for a short fade. ([Transitions](https://m3.material.io/styles/motion/transitions/applying-transitions))
- Not taken: 500ms overlays, which run past Primer's 300ms ceiling for interface motion. ([Dialog animations](https://github.com/material-components/material-web/blob/main/dialog/internal/animations.ts))
