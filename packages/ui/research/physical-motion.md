# Physical motion

Decision: which springs the library uses, what each one is for, and how things leave, stack and turn around.

Read on 2026-12-29. "Seen" is the time until a move is within 5% of its end. Our own numbers come from simulating the spring, not from the formulas.

## Recommendation

| Kind of motion                         | Spring   | Response | Bounce | Seen   | Over the end |
| -------------------------------------- | -------- | -------- | ------ | ------ | ------------ |
| Something leaves, or refits in place   | `smooth` | 0.3      | 0      | 227 ms | 0%           |
| A small control, a menu                | `snappy` | 0.24     | 0.15   | 141 ms | 0.6%         |
| A celebration, once                    | `bouncy` | 0.34     | 0.3    | 157 ms | 4.6%         |
| A large surface grows out of its place | `expand` | 0.42     | 0.25   | 209 ms | 2.8%         |

- What grows or lands overshoots a little. What leaves does not, because nobody watches it arrive.
- The larger the surface, the slower the spring. Apple's defaults are slower still, about 0.5. Ours are shorter because this is a tool people use all day.
- A sheet pulled from the edge of the window keeps a bounce of 0.1. A larger one would open a gap at the edge.
- Every spring starts with the position and the speed the thing already has.
- Things leave toward somewhere: the edge they came from, the direction they were thrown, or the gap their neighbours close. They fade late, once most of the way is behind them.

## The physics

A mass on a spring with a damper follows `m·x″ + c·x′ + k·x = 0`. With a mass of 1, two numbers people can reason about give the other two:

- stiffness `k = (2π / response)²`
- damping `c = 4π · ζ / response`, where ζ is the damping ratio
- bounce `= 1 − ζ`

| Damping ratio | Name              | What it looks like                       |
| ------------- | ----------------- | ---------------------------------------- |
| below 1       | Underdamped       | Passes the end and comes back            |
| 1             | Critically damped | The fastest way there without passing it |
| above 1       | Overdamped        | Slows down early and crawls in           |

From rest, the overshoot is `e^(−πζ / √(1 − ζ²))`: 2.8% at 0.75, 4.6% at 0.7 and 9.5% at 0.6.

A bezier maps time to progress. It has no place for a speed, so turning it around starts again from zero and the thing visibly stops. A spring's state is a position and a speed. Change the target and both stay, so the thing slows, turns and comes back, as a real one would.

CSS can't do that by itself. A `linear()` curve made from a spring looks right from rest, but a transition that is turned around starts the curve again at zero speed. So `peek` reads the speed before the change, and `carryOn` replaces the frames of the new transition with a spring that starts at that speed.

## Apple

### Fluid interfaces

[Designing Fluid Interfaces, WWDC18](https://developer.apple.com/videos/play/wwdc2018/803/)

- Describe a spring with damping and response, not with mass and stiffness.
- Start at 100% damping. Go to about 80% when the gesture itself has momentum, as when Now Playing is thrown away.
- Everything can be caught and turned around at any moment.
- Where something ends is decided by where it would come to rest, not by where the finger let go.
- Past a limit, things resist more and more instead of stopping dead.
- Things leave the way they came, so people know where to find them.

Momentum projection is `speed / 1000 · d / (1 − d)`, with the speed in px/s and `d` the share kept each millisecond. Scrolling uses 0.998. We use 0.99, so a throw reaches 99 ms ahead.

### Springs by duration and bounce

[Animate with springs, WWDC23](https://developer.apple.com/videos/play/wwdc2023/10158/)

- Duration and bounce replace the older pair. The mass is 1 and stiffness is `(2π / duration)²`.
- Bounce goes from −1 to 1. Above 0 is bouncy, 0 is smooth and below 0 is flattened.
- 0 suits most things, about 0.15 adds a little life, 0.3 is clearly bouncy, and past 0.4 is too much for an interface.

[SwiftUI's presets](https://developer.apple.com/documentation/swiftui/animation):

| Preset               | Duration or response | Bounce or damping |
| -------------------- | -------------------- | ----------------- |
| `.smooth`            | 0.5                  | bounce 0          |
| `.snappy`            | 0.5                  | bounce 0.15       |
| `.bouncy`            | 0.5                  | bounce 0.3        |
| `.spring`            | 0.5                  | damping 0.825     |
| `.interactiveSpring` | 0.15                 | damping 0.86      |

### In iOS

Apple publishes no numbers for these. The notes are about behaviour.

| Where          | What happens                                                                                     | What we take                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Notifications  | They stack with the newest in front, spread on a tap, and leave to the side they were swiped to  | Toasts stack and spread. Alerts and notifier rows leave sideways, neighbours close up |
| Dynamic Island | One shape stretches from pill to card. Its content fades and sharpens inside                     | The notifier is one shape with a speed on each side, and its content follows it       |
| App Store card | The card itself grows into the page, passes its size a little and settles. It can be pulled back | `expand` for `shared`, dialogs and the notifier                                       |
| Control Center | A held control grows from where it is, and the ones around it step back                          | Popovers start at 0.72 of their size at the button                                    |

## On the web

| Library                                                                                                             | Default                                                  | Note                                                                      |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Motion](https://github.com/motiondivision/motion/blob/main/packages/motion-dom/src/animation/generators/spring.ts) | stiffness 100, damping 10, mass 1; or 800 ms, bounce 0.3 | `visualDuration` 0.3 is the time until it looks done, like our "seen"     |
| [react-spring](https://react-spring.dev/common/configs)                                                             | tension 170, friction 26                                 | gentle 120/14, wobbly 180/12, stiff 210/20, slow 280/60, molasses 280/120 |
| [Sonner](https://github.com/emilkowalski/sonner)                                                                    | 400 ms transitions                                       | 3 toasts shown, 14 px gap, each one behind 5% smaller; gone in 200 ms     |

Sonner dismisses past 45 px, or at more than 0.11 px/ms. We project instead, so a short fast flick and a long slow drag both count, and a drag that turns back at the end does not.

## Clipping

A row that flies out of a scrolling list is cut at the edge of the list, and every overflow container on the way up does the same. Moving the element elsewhere in the page loses its inherited styles and its pointer capture. The browser's top layer has neither problem: `showPopover()` draws the same element above the page, and no ancestor clips, fades or transforms it. `loft` does that and pins the element where it was drawn.

## Left out

- A bounce on exits. It makes something that is leaving look undecided.
- Motion blur and squash. They cost a repaint on each frame.
- One duration for everything. A short move at that length feels slow and a long one feels thrown.
