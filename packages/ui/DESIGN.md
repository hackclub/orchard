# Design

The rules `@orchardlabs/ui`, its docs site and Orchard are built from. The look is Apple TV and iOS on a desktop web app: springs, surfaces that answer each other, continuous corners, one strict spacing grid, and materials where the interface floats.

Cite a rule by its id, for example `R-LIFT-1`. Where this file and [rules.md](docs/rules.md) disagree, this file wins. Behavior in Orchard doesn't change, only how it looks and moves.

Parts 1 and 2 are the rules. Part 3 says where each one came from. Numbers marked "ours" are our own decision, because the source gives no number or one meant for another device.

# Part 1. The four priorities

Work in this order: animation, interaction, curvature, spacing. A screen that misses one of these isn't ready for a material or a glow.

## 1. Animation

### Springs

Response is in seconds. Damping 1 has no overshoot. "Seen" is the time until the move is within 5% of its end, measured by simulating the spring.

| Id          | Spring      | Response | Damping | Seen   | Overshoot | Use for                                                                                    |
| ----------- | ----------- | -------- | ------- | ------ | --------- | ------------------------------------------------------------------------------------------ |
| R-SPRING-1  | `press`     | 0.08     | 1       | 61 ms  | 0%        | Press down and release                                                                     |
| R-SPRING-2  | `settle`    | 0.18     | 1       | 137 ms | 0%        | Collapsing, removing, closing a gap                                                        |
| R-SPRING-3  | `track`     | 0.16     | 1       | 122 ms | 0%        | A slider thumb under a held key. Never hover                                               |
| R-SPRING-4  | `snap`      | 0.2      | 0.88    | 124 ms | 0.2%      | Menus, selects, tooltips, the command palette                                              |
| R-SPRING-5  | `pop`       | 0.22     | 0.82    | 123 ms | 1.1%      | Small things that appear: rows, badges, check marks                                        |
| R-SPRING-6  | `glide`     | 0.24     | 0.84    | 139 ms | 0.8%      | Position and size: indicators, reorder, height                                             |
| R-SPRING-7  | `lift`      | 0.22     | 0.86    | 132 ms | 0.4%      | Keyboard focus lift, and the neighbors' answer to it. Never hover                          |
| R-SPRING-8  | `bounce`    | 0.2      | 0.86    | 120 ms | 0.5%      | Layout that changes: toasts, popovers, a button into a field                               |
| R-SPRING-9  | `sheet`     | 0.32     | 0.92    | 212 ms | 0%        | A sheet that comes from an edge of the window. An overshoot would open a gap there         |
| R-SPRING-10 | `bouncy`    | 0.24     | 0.8     | 130 ms | 1.5%      | A one-off celebration, never state. At most one on a screen                                |
| R-SPRING-11 | `cinematic` | 0.34     | 0.88    | 210 ms | 0%        | A full-screen move seen once, such as sign in to first app                                 |
| R-SPRING-17 | `morph`     | 0.24     | 1       | 182 ms | 0%        | A box that fits new content while the layout stays. New                                    |
| R-SPRING-18 | `expand`    | 0.42     | 0.75    | 209 ms | 2.8%      | A large surface that grows out of what opened it: dialogs, the notifier card, shared cards |

| Id          | Rule                                                | Number or example                                                                                                                                                                                                  |
| ----------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-SPRING-12 | An exit is its entrance made faster, with no bounce | Response x 0.6, damping 1. `snap` leaves on 0.12, `sheet` on 0.192. Something that travels away keeps the whole response of `settle` or `smooth`, so the path is seen                                              |
| R-SPRING-13 | A long move gets a slower spring, but only a little | Response x 1 up to 240 px, x 1.25 from 720 px, linear between. `glide` ends at 0.3. `cinematic` stays at 0.34                                                                                                      |
| R-SPRING-14 | Opacity and color use fades, not springs            | In 100 ms, out 80 ms, long 220 ms for a scrim. Color on hover 100 ms                                                                                                                                               |
| R-SPRING-15 | Nothing a person sees takes more than 320 ms        | The longest are `sheet` and `cinematic`, at rest within 320 ms. A menu opens in about 190 ms and closes in 120 ms. Spinners and live progress are the exception, since they show work                              |
| R-SPRING-16 | Name the spring, never write its values             | `var(--spring-lift)` with `var(--spring-lift-duration)`, not `cubic-bezier(...)` or `200ms`                                                                                                                        |
| R-SPRING-19 | Four springs carry the feel                         | `smooth` 0.3 with bounce 0 for what leaves or refits. `snappy` 0.24 with 0.15 for small controls. `bouncy` 0.34 with 0.3 for a celebration. `expand` 0.42 with 0.25 for a large surface. Bounce is 1 minus damping |
| R-SPRING-20 | The larger the surface, the slower the spring       | A menu is seen in 141 ms and a dialog in 209 ms. Only what grows or lands overshoots, by 3% at most                                                                                                                |

### Morph or bounce

Ask one question before animating a change: does the layout change?

| Id        | Rule                                                         | Number or example                                                                                                                            |
| --------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| R-MORPH-1 | The layout stays and only the content changes: morph         | Old and new cross-fade in place with a 3 px blur. No scale, no translate, no entrance. Switching the deploy source from GitHub to Git        |
| R-MORPH-2 | A box that has to fit new content settles on `morph`         | Damping 1, seen in 227 ms, 0% over. The width of a picker when "hackclub" becomes "GitLab"                                                   |
| R-MORPH-3 | The layout changes: bounce                                   | Something appears, leaves, is added, removed, expands or moves. `bounce` for a shape, `pop` for a small part, `glide` for a position         |
| R-MORPH-4 | Key content by what it is, not by which tab is open          | Two tabs with the same fields share one set of fields and change their values. A field that is still there afterwards is never mounted again |
| R-MORPH-5 | A selection indicator slides, the content next to it doesn't | The pill of a segmented control travels on `glide` while the panel morphs                                                                    |
| R-MORPH-6 | Say which one it is                                          | `morph(() => value)`, `<Swap change="content">` or `<Swap change="layout">`, `resize({ change })`, `in:arrive={{ change: 'content' }}`       |

### What moves

| Id        | Change                                             | Motion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-MOVE-1  | An element appears (overlays: R-GROW-1)            | Opacity 0 to 1 on the 110 ms fade, scale 0.94 to 1, from 12 px toward the gap it fills, on `pop`. Never from scale 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| R-MOVE-2  | An element leaves                                  | It goes somewhere. A row shrinks to 0.86 and slips up to 48 px into the gap on `settle`, and fades only after 40% of the way. A dismissed notification or alert flies past the window edge on `smooth`. It takes no clicks from its first frame, and no space either, except in a list (R-MOVE-4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| R-MOVE-3  | A row is added                                     | The gap opens on `glide`, the row arrives on `pop` 50 ms later. Rows below move, they don't jump                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| R-MOVE-4  | A row is removed                                   | The row leaves as in R-MOVE-2, the gap closes on `settle` 50 ms later, each neighbor 8 ms after the one before, 4 steps at most                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| R-MOVE-5  | Rows change order                                  | Each row moves from its old place on `glide`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| R-MOVE-6  | A container changes size                           | Height or width on `glide`, clipped, on that one container. Everything else moves with `transform`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| R-MOVE-7  | Content is swapped, such as a tab or a form source | Old and new cross-fade in place with a 3 px blur. Nothing moves or scales, and a container whose size differs settles on `morph` (R-MORPH-1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| R-MOVE-8  | Selection moves                                    | One indicator travels on `glide`. Two items never fade in and out separately                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| R-MOVE-9  | A label or icon changes in place                   | Cross-fade of 200 ms with a 3 px blur. If the width has to change it settles on `morph`, with no overshoot                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| R-MOVE-10 | The server changes a list                          | Rows follow R-MOVE-3 to R-MOVE-5, or the list cross-fades once if more than 6 change. Inserts, removals and reorders wait while a row in that list is pressed. While one is hovered or focused, they wait until that ends or 3 s pass with no pointer movement or key press in the list. Then they apply together. For 300 ms after that, a pointer press on a row that moved under a still pointer does nothing. Moving the pointer ends this guard early, and keyboard activation is not affected. So a click aimed before the change never lands on another row within those 300 ms. Meanwhile a status inside a row still shows at once, by R-MOVE-9, and a row already removed on the server says so and its actions are disabled. If the focused row goes, focus follows R-TV-7 |
| R-MOVE-11 | A number changes on its own                        | Only the digits that differ cross-fade, in 110 ms and in place, at most once a second. Changes in between are skipped and the latest value wins, so the number is never more than 1 s old. It doesn't roll or count up                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| R-MOVE-12 | Content replaces a skeleton                        | Cross-fade of 110 ms with 0 px of movement, because both have the same size                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| R-MOVE-13 | A page opens inside the app                        | Page body fades in 110 ms, shared parts travel ([shared elements](#shared-elements)), sidebar and top bar stay still                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| R-MOVE-14 | A disclosure opens                                 | Height on `glide`, chevron turns 90 degrees on `snap`, the closed body is `inert`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| R-MOVE-15 | A list keeps changing                              | Changes from the server are gathered and applied at most once a second. After 3 seconds in a row with changes, rows stop moving: the list cross-fades to its latest state every 5 s, until 1 s passes with no change. The wait in R-MOVE-10, which ends after 3 s without input, comes first. What the person does to the list is never held back                                                                                                                                                                                                                                                                                                                                                                                                                                     |

### Interruption

| Id             | Rule                                                            | Number or example                                                                                                                                                                                                                               |
| -------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-INTERRUPT-1  | Everything a person can start, they can reverse mid-way         | Hover, press, focus, open, close, select, expand, reorder, drag. Test at 30% and at 70%, and toggle 5 times in 1 s                                                                                                                              |
| R-INTERRUPT-2  | Two-state changes use CSS transitions with a `linear()` spring  | They start again from the current value. Entry values come from `@starting-style`                                                                                                                                                               |
| R-INTERRUPT-3  | A move that is turned around keeps its speed                    | The new spring starts with the current position and velocity. In CSS, `peek` before the change and `carryOn` after it. In JavaScript, `flight` or `drive`. New data that leaves a target where it was changes nothing                           |
| R-INTERRUPT-4  | No `@keyframes` on interactive state                            | Keyframes are for the 3 loops only: spinner, live progress, skeleton                                                                                                                                                                            |
| R-INTERRUPT-5  | State and focus change on the input, never when a move ends     | A menu takes arrow keys on its first frame. A closing overlay has `pointer-events: none` on its first frame                                                                                                                                     |
| R-INTERRUPT-6  | A surface opened from the keyboard still moves, and never waits | Ctrl+K opens on `snap`, seen in 136 ms, and the first letter typed at 0 ms lands in the field                                                                                                                                                   |
| R-INTERRUPT-7  | A drag follows the pointer exactly                              | 1:1 after 10 px of travel (R-INSTANT-9). Past an edge, resistance 0.55                                                                                                                                                                          |
| R-INTERRUPT-8  | A drag dismisses by speed and direction first, then by distance | 500 px/s or more toward the closing edge closes it from any distance. 500 px/s or more the other way always keeps it open, even past 40%. Below 500 px/s, it closes from 40% of the travel. A pause over 50 ms before release counts as speed 0 |
| R-INTERRUPT-9  | List the properties that move                                   | `transition: transform, opacity`, never `transition: all`                                                                                                                                                                                       |
| R-INTERRUPT-10 | A swipe throws                                                  | `swipe` projects where the item would come to rest, speed x 99 ms, and dismisses past 30% of its size, or of 300 px if it is larger. Below that it springs back. A direction it can't go in gives 48 px at most                                 |
| R-INTERRUPT-11 | Nothing that moves is cut off                                   | `loft` lifts a swiped or dismissed item into the top layer where it was drawn, so no scrolling parent clips it. A container that closes on a leaving row stops clipping until the row is gone                                                   |

### Stagger

| Id          | Rule                                             | Number or example                                                                                                                        |
| ----------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| R-STAGGER-1 | Step and cap                                     | 30 ms between items, at most 5 steps, so 150 ms in total. Item 7 and later arrive with item 6                                            |
| R-STAGGER-2 | Each item rises a little                         | 4 px with a 110 ms fade                                                                                                                  |
| R-STAGGER-3 | Only groups that arrive as a scene are staggered | Sign in, an empty first run, a group of cards the person just opened. One staggered group on a screen                                    |
| R-STAGGER-4 | Never staggered                                  | Menu rows, command palette results, table rows, tab content, and every exit. The 8 ms ripple of neighbors closing a gap is not a stagger |

### What stays instant

This list is closed. Anything else that changes without a move is a bug.

| Id           | Instant                                                                           | Why                                                                                                                       |
| ------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| R-INSTANT-1  | The focus ring                                                                    | It answers "where am I" on every Tab. A 100 ms fade trails held keys. The lift moves                                      |
| R-INSTANT-2  | Text as typed, the caret, and results filtered by each letter                     | Motion would run up to 10 times a second under the person's eyes                                                          |
| R-INSTANT-3  | The highlight inside an open menu, list box or palette                            | It follows arrow keys and pointer, and a spring always lags one row behind                                                |
| R-INSTANT-4  | A value under repeated input: a stepper held down, the figures in a chart tooltip | The number must be right on every frame. Its thumb or bar can glide, a cross-hair can't                                   |
| R-INSTANT-5  | Log and terminal lines                                                            | They can arrive at 100 a second. "Jump to latest" is the part that moves                                                  |
| R-INSTANT-6  | The first paint of a page load                                                    | There is no earlier state to move from. A delay only makes the page slower                                                |
| R-INSTANT-7  | Theme, accent and contrast changes                                                | Hundreds of colors fading at once look like a fault, and pass through unreadable pairs                                    |
| R-INSTANT-8  | Chart points that arrive more than once a second                                  | A slide on `glide` is seen in 185 ms, so at 5 a second it would never finish and the line would lag the data (R-CHART-10) |
| R-INSTANT-9  | What a finger or pointer holds: scroll, drag, slider thumb, panel edge            | It must be where the finger is. Rows drawn as a long list scrolls (R-STATE-6) count as scroll                             |
| R-INSTANT-10 | Layout while the window or the text size changes                                  | The size changes on every frame, and a spring would run behind the window edge                                            |
| R-INSTANT-11 | Size and position with reduced motion                                             | R-CALM-2. The content still fades in                                                                                      |

### Reduced motion

| Id       | Rule                                                     | Number or example                                                                                                                                                                |
| -------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-CALM-1 | Only a cross-fade is left                                | In 90 ms, out 90 ms, and 150 ms where content swaps in place. Hover 90 ms both ways. Scale 1, translate 0, stagger 0                                                             |
| R-CALM-2 | Size and position changes jump, and the content fades in | A disclosure opens at full height and its body fades in 90 ms                                                                                                                    |
| R-CALM-3 | Hover, focus and press still answer                      | By tint, shadow and ring. A press is an 11% wash, not a scale of 0.96                                                                                                            |
| R-CALM-4 | Neighbors dim but don't shrink                           | Opacity as in R-NEIGHBOR-1, scale 1. With high contrast on too, neighbors don't change at all: opacity 1, scale 1. The hovered card still shows its shadow and `--border-strong` |
| R-CALM-5 | Work in progress keeps moving                            | Spinners and progress bars. Placeholders keep their tint and drop the sweep                                                                                                      |
| R-CALM-6 | Direct drags still follow the pointer                    | 1:1, then a 90 ms fade to the end state instead of a throw                                                                                                                       |
| R-CALM-7 | Both switches mean the same                              | `prefers-reduced-motion: reduce` and `html.motion-reduce`                                                                                                                        |

## 2. How elements interact

### Lift

Hover and keyboard focus answer the same way. Focus adds the ring.

| Id        | Kind                                                                                       | Scale                     | Shadow                      | Press |
| --------- | ------------------------------------------------------------------------------------------ | ------------------------- | --------------------------- | ----- |
| R-LIFT-1  | Card or tile that is one target                                                            | 1.015, capped by R-LIFT-7 | level 1 to level 2          | 0.98  |
| R-LIFT-2  | Tile with media                                                                            | As a card                 | level 1 to level 2          | 0.98  |
| R-LIFT-3  | Standalone control: button, switch, checkbox                                               | 1                         | none, its fill              | 0.96  |
| R-LIFT-4  | Row in a list or settings group                                                            | 1                         | none, 7% wash               | 0.98  |
| R-LIFT-5  | Row in a menu, table or palette; popover trigger                                           | 1                         | none, 7% wash               | Tint  |
| R-LIFT-6  | Text field, select field, slider track                                                     | 1                         | none, stronger edge         | None  |
| R-LIFT-14 | Item in a sidebar, tab bar, segmented control or toolbar group, or a button inside a field | 1                         | none, a 7% wash on the item | Tint  |

| Id        | Rule                                                    | Number or example                                                                                                                                                                                                                                            |
| --------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-LIFT-7  | A lift never grows more than 4 px on a side             | scale = min(1.015, 1 + 8 / longest side). 240 px wide: 1.015. 400 px: 1.015. 800 px: 1.01                                                                                                                                                                    |
| R-LIFT-8  | The center stays where it was                           | It grows from `transform-origin: center`, with no rise, and the shadow is as wide on every side. An e2e test measures the center before and after: under 1 px                                                                                                |
| R-LIFT-9  | Hover effects need a real pointer                       | Every `:hover` rule sits in `@media (hover: hover) and (pointer: fine)`, and a unit test fails on one that does not. What a hover reveals is shown under the exact opposite, `@media not ((hover: hover) and (pointer: fine))`. On touch there is press only |
| R-LIFT-10 | A card that holds fields or several targets stays still | A settings card with 3 toggles never lifts, its rows do. An app card that opens the app lifts                                                                                                                                                                |
| R-LIFT-11 | The shadow fades, it isn't recalculated                 | The level 2 shadow sits on its own layer and goes from opacity 0 to 1 with the lift                                                                                                                                                                          |
| R-LIFT-12 | Leave room for the lift                                 | 16 px between cards takes 4 px of growth from each and leaves 8. A clipping parent has 8 px of padding                                                                                                                                                       |
| R-LIFT-13 | Disabled things don't lift or press                     | They keep their place at scale 1, with a reason in visible text beside them. Only a disabled form control dims, as R-COLOR-10 says                                                                                                                           |
| R-LIFT-15 | Hover ends when the pointer leaves                      | In 140 ms (`--hover-in`), out 120 ms (`--hover-out`), both on `--curve-out`. No spring, no bounce, no delay on the way out. 200 ms after leaving, transform and shadow are at rest                                                                           |
| R-LIFT-16 | Nothing follows the pointer                             | No tilt, no parallax, no light at the pointer, no magnetic pull, and no highlight that travels between items. Hover is a lift or a tint, in place                                                                                                            |

### Press

| Id        | Rule                                                  | Number or example                                                                                                     |
| --------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| R-PRESS-1 | Press replaces the lift                               | A lifted card goes from 1.015 to 0.98 on `press`, and back when it ends. A hover returns on `--curve-out` (R-LIFT-15) |
| R-PRESS-2 | Press shows on pointer down, the action runs on click | Seen in 91 ms. Sliding off before release cancels both                                                                |
| R-PRESS-3 | What opens an overlay answers with tint only          | 11% wash. The overlay is placed from its box, so the box must not change                                              |
| R-PRESS-4 | A trigger stays pressed while its overlay is open     | 7% wash until the overlay has closed                                                                                  |

### Neighbors

| Id           | Rule                                                                                   | Number or example                                                                                                                                                                                                                                                            |
| ------------ | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-NEIGHBOR-1 | Other cards in the group step back                                                     | Scale 0.99, opacity 0.92 with text, 0.85 for media only, in 140 ms. At 0.85 faint text drops to 4.1:1, at 0.92 it holds 4.6:1. In high contrast the opacity stays 1, because muted text at 7:1 would fall below it. The scale and the hovered card's shadow carry the effect |
| R-NEIGHBOR-2 | They wait, so a passing pointer changes nothing                                        | 80 ms before the group dims                                                                                                                                                                                                                                                  |
| R-NEIGHBOR-3 | The group comes back at once                                                           | No grace: the moment the pointer leaves, the others return in 120 ms                                                                                                                                                                                                         |
| R-NEIGHBOR-4 | It is for small groups of cards and tiles                                              | 2 to 12 siblings. A list, a table and a larger grid dim nothing                                                                                                                                                                                                              |
| R-NEIGHBOR-5 | In a sidebar, tab bar, segmented control or toolbar group the highlight is on one item | The 7% wash appears on the item under the pointer and leaves with it. It never glides between items. Items have a rise of 0, no scale and still labels, and a press is an 11% wash. Keyboard focus shows the ring at 0 ms plus the same highlight                            |
| R-NEIGHBOR-6 | In a stack of avatars the neighbors part                                               | The hovered one stays, the next ones move 4 px away, then 2 px, then 0                                                                                                                                                                                                       |
| R-NEIGHBOR-7 | A group of tooltips acts as one                                                        | First opens after 500 ms, the next within 300 ms opens at 0 ms and glides across                                                                                                                                                                                             |
| R-NEIGHBOR-8 | Hovering one series quiets the others                                                  | Other lines and bars go to 30% opacity in 140 ms, and so does their legend. The 3:1 of R-TONE-4 then holds for the one being read. In high contrast the others stay at 100% and the hovered line goes from 2 to 3 px                                                         |

### Overlays

| Id       | Overlay                                                               | Starts at       | Origin                               | In       | Material |
| -------- | --------------------------------------------------------------------- | --------------- | ------------------------------------ | -------- | -------- |
| R-GROW-1 | Menu, select, combobox                                                | 0.9, opacity 0  | The trigger's nearest edge or corner | `snap`   | Regular  |
| R-GROW-2 | Popover from 768 px                                                   | 0.72, opacity 0 | The center of the trigger            | `bounce` | Regular  |
| R-GROW-3 | Tooltip                                                               | 0.9, opacity 0  | The trigger's nearest edge           | `snap`   | Regular  |
| R-GROW-4 | Dialog at any width, sheet from 768 px except the sidebar (R-GROW-16) | 0.84, opacity 0 | The center of what opened it         | `expand` | Thick    |
| R-GROW-5 | Sheet below 768 px, except the sidebar (R-GROW-16)                    | 100% down       | The bottom edge, since it is dragged | `sheet`  | Thick    |
| R-GROW-6 | Command palette                                                       | 0.9, opacity 0  | Its own center, or its button        | `snap`   | Regular  |
| R-GROW-7 | Toast                                                                 | Past the edge   | The screen edge it sits on           | `bounce` | Regular  |

| Id        | Rule                                                                         | Number or example                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-GROW-8  | It goes back where it came from                                              | Same origin, to the scale it started at, on the exit of its spring. If the trigger is gone or off screen, use its own center. A sheet that came from an edge leaves by that edge                                                                                                                                                                                                                                                                                                                                                      |
| R-GROW-9  | It sits close to its trigger                                                 | 8 px away, at least 8 px from the window edge. It flips side before it shrinks                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| R-GROW-10 | The page behind a dialog steps back                                          | Scrim of black at 40% in light, 60% in dark, over 260 ms. The page doesn't scale                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| R-GROW-11 | One popover and one dialog at a time                                         | A second step swaps the content and the panel resizes on `glide`. Of dialogs, sheets and popovers, only a confirmation can sit over a sheet or dialog. Menus, selects, comboboxes and tooltips still open at their trigger there. All of these are solid `--bg-raised` (R-MATERIAL-9)                                                                                                                                                                                                                                                 |
| R-GROW-12 | From 768 px a sheet floats, except the sidebar (R-GROW-16)                   | 8 px from the window edges with radius 36, 480 px wide. Dialogs are 400 px, or 560 px with a form                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| R-GROW-13 | Below 768 px a dialog keeps a gutter                                         | Width is the visual viewport minus 16 px on each side: 358 px at 390. Height is at most the visual viewport minus 32 px, and the body scrolls inside while the title and buttons stay, unless R-GROW-17 applies. It is placed in the visual viewport too, R-GROW-18. It starts at 0.84 and opacity 0 from the center of what opened it, on `sheet`, with radius 28 and 16 px padding. The command palette takes only the width and the maximum height, and keeps its spring and origin from R-GROW-6, radius 18 and 6 px menu padding |
| R-GROW-14 | Below 768 px a popover becomes a sheet                                       | It opens as R-GROW-5, from the bottom edge on `sheet`, not from its trigger. Opened from inside a sheet or dialog, it swaps the content there instead (R-GROW-11). Menus, selects, comboboxes and tooltips stay at their trigger, at least 8 px from the window edge                                                                                                                                                                                                                                                                  |
| R-GROW-15 | A sheet below 768 px sits on the bottom edge, except the sidebar (R-GROW-16) | Full width, at most the visual viewport minus 48 px high, radius 36 on the top two corners, 16 px padding. The body scrolls inside, or the whole sheet does, as in R-GROW-17. It is placed in the visual viewport too, R-GROW-18                                                                                                                                                                                                                                                                                                      |
| R-GROW-16 | A sidebar that becomes a sheet comes from its own side                       | At any width: 256 px wide, full height, from 100% off the left edge on `sheet`, thick, radius 36 on the two right corners. Below 900 px in Orchard, below 1024 in the docs                                                                                                                                                                                                                                                                                                                                                            |
| R-GROW-17 | The buttons can always be reached                                            | When the title and buttons leave less than 96 px for the body, the whole dialog or sheet scrolls, not only the body. An 80 character name at 200% text is the test. It applies at every width, so to dialogs from 768 px too, with the maximum height of R-GROW-13                                                                                                                                                                                                                                                                    |
| R-GROW-18 | The on-screen keyboard covers nothing in use                                 | In R-GROW-13 and R-GROW-15 the viewport is the visual viewport, for size and for position. When the keyboard opens, the dialog or sheet moves and shrinks into what is left, so the focused field and the buttons stay above it                                                                                                                                                                                                                                                                                                       |
| R-GROW-19 | Toasts stack                                                                 | At rest the newest is in front, each one behind it 10 px higher and 6% smaller. Pointing at the stack, focusing it or tapping it spreads them with 12 px between. `stacked={false}` keeps them spread                                                                                                                                                                                                                                                                                                                                 |

### Shared elements

| Id         | From                                    | To                         | What travels                              |
| ---------- | --------------------------------------- | -------------------------- | ----------------------------------------- |
| R-SHARED-1 | App card or row                         | App page                   | Icon, name and status mark                |
| R-SHARED-2 | Job, build or deployment row            | Its page or sheet          | Status mark and title                     |
| R-SHARED-3 | Any page                                | A page in the same sidebar | The sidebar highlight                     |
| R-SHARED-4 | A tab or segment                        | Its neighbor               | The indicator                             |
| R-SHARED-5 | Thumbnail or chart card                 | Full view                  | The picture or plot, with its corners     |
| R-SHARED-6 | Docs gallery card                       | Component page             | The live preview, into the stage          |
| R-SHARED-7 | Button that turns into a field or toast | The field or toast         | The surface, on `bounce`; the label fades |

| Id          | Rule                                                    | Number or example                                                                                           |
| ----------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| R-SHARED-8  | At most 3 shared parts travel together                  | Icon, name, status. The rest fades as in R-MOVE-13                                                          |
| R-SHARED-9  | They travel on `glide`, paced by distance, and return   | At most 231 ms. Back runs the same path                                                                     |
| R-SHARED-10 | Measure and move with `transform`, not View Transitions | A view transition can't be retargeted. A click at 50% of the way must turn the part around from where it is |
| R-SHARED-11 | If one end is off screen or missing, only fade          | Opening an app from a link has no card, so the page fades in 110 ms                                         |

## 3. Curvature

### Radii

The role gives the radius. Controls are round, containers are modest.

| Role                                                                            | Radius           | Token                                                  |
| ------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------ |
| Pill: button, segmented control, tabs, search, chip, badge, switch, live island | Half the height  | `--radius-control`, `--radius-switch`, `--radius-mark` |
| Circle: icon button, dot, radio, person                                         | 50%              | None                                                   |
| Floating: menu, popover, palette                                                | 14               | `--radius-float`, `--radius-palette`                   |
| Modal: dialog, sheet                                                            | 20               | `--radius-sheet`                                       |
| Container: card, strip                                                          | 12               | `--radius-card`, `--radius-strip`                      |
| Data: table, list, code, log, form field                                        | 10               | `--radius-data`, `--radius-field`                      |
| Highlight: hovered or selected row, nav row                                     | 6                | `--radius-row`                                         |
| None: full-width region, divider, chart plot                                    | 0                | None                                                   |
| Squircle: app, project and organization icon                                    | Follows the size | `--squircle`                                           |

The [Corners](/corners) page in the docs draws the curve.

| Id         | Thing                                                       | Size          | Radius     | Token                                                         |
| ---------- | ----------------------------------------------------------- | ------------- | ---------- | ------------------------------------------------------------- |
| R-CURVE-1  | Mark, key cap                                               | 16 px         | 8          | `--radius-mark-sm`                                            |
| R-CURVE-2  | Mark, badge, tag, chip                                      | 20 to 24 px   | 12         | `--radius-mark`                                               |
| R-CURVE-3  | Small control                                               | 28 px         | 14         | `--radius-control-sm`                                         |
| R-CURVE-4  | Control                                                     | 32 to 40 px   | 20         | `--radius-control`                                            |
| R-CURVE-5  | Large control, any control on touch                         | 42 to 44 px   | 22         | `--radius-control-lg`                                         |
| R-CURVE-6  | Card, chart card, alert with a title and text, widget       | Any           | 12         | `--radius-card`                                               |
| R-CURVE-7  | Menu, popover, palette, choice card                         | Any           | 14         | `--radius-panel`, `--radius-float`, `--radius-palette`        |
| R-CURVE-8  | Icon tile, 0.225 x its size, the ratio of an app icon       | 20, 28, 44 px | 5, 6, 10   | `--radius-tile` with `--squircle`                             |
| R-CURVE-9  | Dialog, sheet                                               | Any           | 20         | `--radius-sheet`                                              |
| R-CURVE-19 | Switcher: segmented control, tabs, their thumb              | 28, 32, 40 px | 14, 18, 22 | `--radius-switch-sm`, `--radius-switch`, `--radius-switch-lg` |
| R-CURVE-20 | Strip: one-line alert or command, shelf                     | 44 to 46 px   | 12         | `--radius-strip`                                              |
| R-CURVE-17 | Tooltip, one line high                                      | 28 px         | 14         | `--radius-control-sm`                                         |
| R-CURVE-21 | Checkbox. The one square mark, so it never reads as a radio | 16 px         | 5          | `--radius-check`                                              |

### Concentric corners

| Id         | Rule                                                                                 | Number or example                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-CURVE-10 | Closer to its parent's corner than the parent's radius, a surface follows the parent | inner = max(6, outer - inset). The inset is the smaller of the two distances to the corner. `--radius-inner` carries it to whatever sits inside. This wins over the size table, except for a control up to 56 px high: it stays a capsule, and an icon tile keeps R-CURVE-8                                                                                                                                                        |
| R-CURVE-11 | Further in, it keeps the radius of its own size                                      | Never rounder than its parent                                                                                                                                                                                                                                                                                                                                                                                                      |
| R-CURVE-12 | A surface has the continuous corner of an app icon                                   | `corner-shape: superellipse(1.8)` with the radius x 1.58, from `--corner` and `--corner-scale`. It stays within 0.015 of the radius of the app icon outline. In CSS `superellipse(1)` is a plain round corner. Borders, rings, outlines and shadows follow it                                                                                                                                                                      |
| R-CURVE-13 | Every browser draws the same size of corner                                          | Without `corner-shape`: `--corner: round`, `--corner-scale: 1`. Both cut the corner by the same amount at 45 degrees. An icon tile takes `mask: var(--squircle)`, which every browser draws. No mask on a surface, since it cuts off the shadow and the focus ring                                                                                                                                                                 |
| R-CURVE-14 | Subtract first, scale last                                                           | Row in a menu: calc((14px - 6px) * 1.58) = 12.6 px, not 14 x 1.58 - 6 = 16.1                                                                                                                                                                                                                                                                                                                                                       |
| R-CURVE-15 | A control is a capsule, a thumb or a dot is a circle                                 | The radius is at least half the height, with `corner-shape: var(--corner-capsule)`, which is `round`: any squircle flattens the ends. Never square, never half round. Exempt: icon tile, checkbox, an icon button that is not a capsule, which is a rounded square of 8, 10 or 12 px, a form field, which takes `--radius-field` or 8 px when small, code and pictures. The reticle reports the rest as `square`, up to 44 px high |
| R-CURVE-16 | The ring, the wash and the shadow follow the corner                                  | A ring 2 px out from a radius of 20 has 22                                                                                                                                                                                                                                                                                                                                                                                         |
| R-CURVE-18 | No component sets a radius of its own                                                | `border-radius` takes a token, `inherit`, 0 or 50%. A test fails on any other value in `packages/ui` and `apps/ui-docs`. `check:design` also fails when a capsule token has the surface corner, or a surface token the capsule one                                                                                                                                                                                                 |

Worked examples for R-CURVE-10 and R-CURVE-11:

| Parent            | Inset | Child                   | Radius              |
| ----------------- | ----- | ----------------------- | ------------------- |
| Menu, 24          | 6 px  | Row, 36 px              | Half its height, 18 |
| Switcher, 18      | 2 px  | Thumb, 28 px            | Half its height, 14 |
| Card, 28          | 20 px | Panel or well inside it | 28 - 20 = 8         |
| Card, 28          | 8 px  | Card inside a tray      | 28 - 8 = 20         |
| Card, 28          | 4 px  | Row highlight           | 28 - 4 = 24         |
| Sheet, 36         | 24 px | Code block              | 36 - 24 = 12        |
| Field, 20         | 8 px  | Key cap, 16 px          | Half its height, 8  |
| Preview frame, 36 | 8 px  | Stage, 28               | 36 - 8 = 28         |

## 4. Spacing

### The grid

| Id      | Rule                                        | Number or example                                                                                         |
| ------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| R-GAP-1 | Every gap is one of ten steps               | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, as `--space-1` to `--space-16`                                      |
| R-GAP-2 | Three things are off the grid               | 1 px lines, 2 px inside a segmented control and around rings, and main's 6, 10, 13, 14 and 18 in controls |
| R-GAP-3 | One relationship has one gap, on every page | The table below. If two gaps seem to fit, the things have two relationships                               |
| R-GAP-4 | A gap grows with every step outward         | 8 inside a group, 16 between fields, 24 between groups, 48 between sections                               |
| R-GAP-5 | The parent sets the gap                     | `gap` on the container, no margin on children. Negative margin only for R-OPTICAL-2 and R-OPTICAL-3       |

| Id       | Relationship                                                   | Gap                                                                                                                   |
| -------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| R-GAP-6  | Icon to label inside a control                                 | 8, or 6 in a 28 px control                                                                                            |
| R-GAP-7  | Title to its own subtitle, field to its hint or error          | 4                                                                                                                     |
| R-GAP-8  | Related items: buttons in a row, badges                        | 8                                                                                                                     |
| R-GAP-9  | Leading icon or avatar to text in a row, card title to content | 12                                                                                                                    |
| R-GAP-10 | Field to field, card to card in a grid                         | 16                                                                                                                    |
| R-GAP-11 | Group to group, form to its buttons                            | 24                                                                                                                    |
| R-GAP-12 | Page title to first content                                    | 16 on an app screen, from `PageLayout` (R-COMPOSE-13). 32 (`--gap-page-title`) on a docs or reading page, from `Page` |
| R-GAP-13 | Section to section                                             | 48                                                                                                                    |
| R-GAP-14 | Last content to the end of the page                            | 64                                                                                                                    |
| R-GAP-15 | Between separate targets on touch                              | At least 12                                                                                                           |

### Sizes

| Id           | Thing                        | Size                                                                                                                                                                                                                                                                                                                                                    |
| ------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-MEASURE-1  | Control height               | 28, 32 or 40. Default 32. On touch the target is 44 whatever the look                                                                                                                                                                                                                                                                                   |
| R-MEASURE-2  | Control side padding         | 10 at 28, 13 at 32, 18 at 40                                                                                                                                                                                                                                                                                                                            |
| R-MEASURE-3  | Card padding                 | 16 on all four sides, for every card (`--card-pad`), never under what its radius needs (R-INSET-3). 24 for dialogs and sheets. Compact keeps it, because the corner sets it                                                                                                                                                                             |
| R-MEASURE-4  | Row height                   | 36 in menus and sidebars, 44 in tables, 52 in lists, 56 with two lines or a control. 44 or more on touch. A compact `PageLayout` uses 32, 32, 36 and 48 (R-COMPOSE-27)                                                                                                                                                                                  |
| R-MEASURE-5  | Sidebar                      | 256 wide, 8 padding, so rows are 240. Collapsed 52, which is a 36 row plus 8 on each side                                                                                                                                                                                                                                                               |
| R-MEASURE-6  | Top bar                      | 48 high, 32 px controls, 8 between them                                                                                                                                                                                                                                                                                                                 |
| R-MEASURE-7  | Page gutter                  | 16 from 390, 24 from 768, 32 from 1280                                                                                                                                                                                                                                                                                                                  |
| R-MEASURE-8  | Content width                | App screens use one grid up to 1344 (R-COMPOSE-1), and 768 for a form on its own (R-COMPOSE-4). Reading pages keep 704 (`--page-narrow`, 768 in the docs app's own column), 1024 (`--page-default`) and 1344 (`--page-wide`) from `Page`                                                                                                                |
| R-MEASURE-9  | Line length                  | At most 65ch for running text                                                                                                                                                                                                                                                                                                                           |
| R-MEASURE-10 | Card grid                    | Columns of at least 240 with 16 between, filling the row, only for up to 8 units with a picture or a chart, such as the Cards view of Your apps. Every other row of cards uses a split from R-COMPOSE-2                                                                                                                                                 |
| R-MEASURE-11 | Icon                         | 1.15 times the text beside it, to the nearest even pixel: 12 with micro, 14 with footnote and callout, 16 with body, 18 with headline, 20, 24 and 28 with the titles. Alone in a box, 12 in 20, 16 in 28 and in controls, 20 in 40 and 44, 24 in 48, at stroke 2. Stroke 2 beside 450, 2.25 beside 550, 2.5 beside 650, on the 24 grid. Drawn by `Icon` |
| R-MEASURE-12 | Smallest target with a mouse | 24 by 24, padded out invisibly, and targets never overlap                                                                                                                                                                                                                                                                                               |
| R-MEASURE-13 | Row header with an icon      | 44 px tile, 32 px controls, 12 above and below, 20 at the sides: 68 high. Small: 28 px tile, 32 px controls, 8 of padding, 48 high                                                                                                                                                                                                                      |
| R-MEASURE-14 | Icon tile                    | 20, 28 or 44, nothing between                                                                                                                                                                                                                                                                                                                           |
| R-MEASURE-15 | Divider inside a card        | Edge to edge. Never inset, so a header, a row and a footer all end at the same line                                                                                                                                                                                                                                                                     |
| R-MEASURE-16 | Resource card                | 16 px padding and 12 px between sections, one StatusBadge 8 px after the name. Metrics use `repeat(auto-fill, 64px)`, 12 px gaps, on one baseline. Destructive actions live only in the overflow menu                                                                                                                                                   |
| R-MEASURE-17 | Nothing meets or is cut      | Two texts, or a text and a control, never overlap or touch, and no text is clipped without an ellipsis, at 1440, 1024, 768 and 390                                                                                                                                                                                                                      |

### Inset and corners

A rounder corner needs a deeper inset, or the content sits on the curve. The inset comes from the radius, so it follows when `radiusScale` changes.

`inset = max(floor, radius x 0.6, rounded up to the 4 px step)`

| Id        | Surface                                | Radius x 0.6 | Inset | Token           |
| --------- | -------------------------------------- | ------------ | ----- | --------------- |
| R-INSET-1 | Strip, toast, 12                       | 7.2          | 14    | `--inset-strip` |
| R-INSET-2 | Panel, popover, menu text, 14          | 8.4          | 12    | `--inset-panel` |
| R-INSET-3 | Card, metric, widget, list, island, 12 | 7.2          | 16    | `--inset-card`  |
| R-INSET-4 | Dialog, sheet, 20                      | 12           | 24    | `--inset-sheet` |

| Id        | Rule                                   | Number or example                                                                                                                     |
| --------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| R-INSET-5 | What sits in a corner clears the curve | At least 4 px between the corner of the content and the arc. An e2e test measures it on every component, for each radius of 12 and up |
| R-INSET-6 | What is inside stays concentric        | Its radius is the outer radius minus the inset, at least 6: 14 - 6 = 8, 20 - 8 = 12                                                   |
| R-INSET-7 | A capsule is a control, not a surface  | Its text starts at `--control-pad`                                                                                                    |

### Optical alignment

To check these, turn on the reticle with ⌥⇧G or the button in the docs top bar. It draws the 4 px grid, the page column and the text lines, and shows the box, padding, gap and radius of what the pointer is on. A radius that breaks R-CURVE-10 is marked in red. Any app can use it: `import { Reticle } from '@orchardlabs/ui/reticle'`.

| Id           | Rule                                                          | Number or example                                                                                                                    |
| ------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| R-OPTICAL-1  | An icon lines up with the capitals, not the line box          | Center a 16 px icon on the cap height of a 14 px label. Correct by up to 1 px, measured on a screenshot at 200%                      |
| R-OPTICAL-2  | An icon-only button hangs so its glyph meets the text edge    | Margin of (button - icon) / 2: -8 for 16 in 32, -6 for 16 in 28, -10 for 20 in 40. Only without a resting fill                       |
| R-OPTICAL-3  | A borderless text button hangs by its padding                 | -13 at 32 px, so "Back" starts where the title starts                                                                                |
| R-OPTICAL-4  | Title, text and list text share one left edge                 | In a card the header, every row's text and the footer start at 16. A status line starts where its title starts, dot included         |
| R-OPTICAL-5  | Numbers that change or are compared are tabular               | `tabular-nums` and right-aligned: 9.80, 12.40, 108.00                                                                                |
| R-OPTICAL-6  | The side with an icon gets less padding                       | A 32 px button with a leading icon: 10 left, 13 right                                                                                |
| R-OPTICAL-7  | Lopsided glyphs move toward their weight                      | A play triangle of 16 px sits 1 px to the right in a circle                                                                          |
| R-OPTICAL-8  | With two lines, the icon belongs to the first                 | A 16 px icon beside 14/20 text starts 2 px down, not at the middle of the block                                                      |
| R-OPTICAL-9  | A dot beside text is centered on the x-height                 | 8 px in a 12 px box, 4 px from the label. The live ring fills the same 12 px box, so nothing moves or hangs out when a deploy starts |
| R-OPTICAL-10 | A title and its status are one block                          | 17/22 over 13/18 is 40, 4 under the 44 px tile, so the block is centered on the tile and they share a center line                    |
| R-OPTICAL-11 | Everything in one row shares a control size and a center line | Chevron, buttons and menu are 32 px boxes. The first starts and the last ends 12 px from the edge                                    |

# Part 2. The rest

## Composition

How a screen is put together. Tokens and components make the parts; these rules place them. The numbers come from [the composition research](research/design-systems.md), and the layout components in `src/components/layout` carry them, so a screen never sets a width, a gutter or a column of its own.

### Page grid

| Id          | Rule                         | Number or example                                                                                                                                                                                                              |
| ----------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-COMPOSE-1 | One grid                     | `PageLayout` and `Grid`: 12 columns, 16 between, inside the page gutter (R-MEASURE-7), at most 1344 wide and centred beyond that. One left edge for title, tabs and content                                                    |
| R-COMPOSE-2 | Five splits                  | 12, 8+4, 6+6, 4+4+4 and 5+7. Settings use 3+7 and leave 2 empty. Nothing else                                                                                                                                                  |
| R-COMPOSE-3 | The grid follows its own box | `Grid` reads its width, not the window's. From 960: the spans as written. 720 to 959: 12 columns, `md` may change a span. 480 to 719: 6 columns, a span of 3, 4 or 6 takes half and the rest a full row. Under 480: one column |
| R-COMPOSE-4 | Forms keep a measure         | `PageLayout width="form"`: 768 for a form or running text on its own                                                                                                                                                           |
| R-COMPOSE-5 | Data first                   | The first row, chart or value starts at most 160 from the top of the app, or 200 with a second row of tabs. Title and actions share one row of 32, then tabs. No card around a title                                           |
| R-COMPOSE-6 | One title size               | 24/30 on every app screen, from `PageHeader`. 32 is kept for the hero value                                                                                                                                                    |

At 1440 with the sidebar open the content is 1120 wide and a column is 79. An 8+4 split is 741 and 363.

### Focal point

| Id           | Rule                       | Number or example                                                                                                                                                                                                                                                |
| ------------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-COMPOSE-7  | One hero                   | Exactly one per screen: a 32/38 value with its chart (`StatGroup size="hero"`), the main list, or the chosen item beside its list. It takes 7 or more columns and comes first in reading order. Settings and forms have none                                     |
| R-COMPOSE-8  | A failure comes first      | When something is failing, its alert or its log takes the first row, above the hero                                                                                                                                                                              |
| R-COMPOSE-9  | A value outranks its label | The value is larger or heavier than its label. The unit is 13 or smaller and muted: "214" at 20 semibold, "/s" at 13 muted                                                                                                                                       |
| R-COMPOSE-10 | One lead per group         | In a card with several values one leads at 20/26 and at most two support it at 13/18, muted, each with its meter or line: three values in all. A fourth value becomes a table or one chart with a legend. The lead is never repeated among the supporting values |
| R-COMPOSE-11 | Secondary data is muted    | Ages, ids, units, counts and healthy states use `--text-muted` at regular weight. Names are medium. Only what is wrong takes a status hue                                                                                                                        |
| R-COMPOSE-12 | A fact appears once        | One place, one unit. "52% of 4 GB", never "2.1 GB, 52%, 4 GB". A count that repeats the length of the list under it goes                                                                                                                                         |

### Groups and rhythm

| Id           | Rule                   | Number or example                                                                                                                                         |
| ------------ | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-COMPOSE-13 | Distance groups        | 8 inside a group, 12 from a section title to its content, 16 between cards and from the title row to the content, 24 between groups (R-GAP-8 to R-GAP-11) |
| R-COMPOSE-14 | Peers share a baseline | Cards in one row have one header height, 28, so their charts start at the same y. A header never wraps                                                    |
| R-COMPOSE-15 | Rows of one height     | A list uses one row height from top to bottom: 36 for a one-line resource row (`ItemLine`, `--row-menu`), 44 in a table, 52 in a list, 56 with two lines  |

### Card or open section

`Section` is a title with the content it names, as one landmark. `SectionTitle` is only the heading, for a group inside a form or a panel whose content is laid out by something else. `PageLayout` is the column of an app screen. `Page` stays for docs and reading pages, which have a 32 title and their own widths.

| Id           | Use                | When                                                                                                                     |
| ------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| R-COMPOSE-16 | `Card` or `Widget` | One unit with at least two facts or a chart: a chart, a set of limits, a bill, a form group                              |
| R-COMPOSE-17 | `Section`, open    | Anything that can grow: a list or a table under a title. The list is the only container. A title alone never gets a card |
| R-COMPOSE-18 | Neither            | The title row, tabs, filters and a one-line fact sit on the page                                                         |
| R-COMPOSE-19 | Never              | A card in a card, a card for each row of a list, or four equal tiles that open a page                                    |

### Numbers as shapes

A value that isn't there never looks like a calm zero. `StatGroup` has the states: loading keeps the box and shows placeholders, nothing yet says so in words ("No data yet"), a real zero is "0", a failed load says "Couldn't load" with "Try again", and a stale value turns muted with "as of 23:41". The chart's box keeps its height in all of them.

| Id           | Question                      | Shape                                                                                                                                                                                               |
| ------------ | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-COMPOSE-20 | How close to the limit is it? | A meter under or beside the value, 4 high. Neutral to 80%, amber to 90%, red above: `capacityTone`, the same in `StatGroup`, `Ring` and `CapacityList`. A screen whose limits differ passes its own |
| R-COMPOSE-21 | Is it going up?               | `Sparkline` beside the value, 24 high, 16 in a 32 row                                                                                                                                               |
| R-COMPOSE-22 | Which is the largest?         | `TopList` or `CapacityList`: bars on one scale, sorted                                                                                                                                              |
| R-COMPOSE-23 | Has it been fine?             | A strip of equal ticks, newest at the right, grey unless one failed (`RunHistoryStrip`)                                                                                                             |
| R-COMPOSE-24 | When does it go wrong?        | A heat strip, 18 high, one line per item, at most 5 steps of one hue (`HeatmapChart`)                                                                                                               |
| R-COMPOSE-25 | Is it up?                     | An 8 dot and a word (`StatusBadge`). Never a dot alone                                                                                                                                              |
| R-COMPOSE-26 | How many shapes?              | At least one shape for every three numbers on a screen. A count under 10 that nothing depends on is words in a sentence                                                                             |

### Density

| Part                 | Comfortable, default | Compact |
| -------------------- | -------------------- | ------- |
| Table row and header | 44                   | 32      |
| List row             | 52                   | 36      |
| Two-line row         | 56                   | 48      |
| Menu and sidebar row | 36                   | 32      |
| Card padding         | 16                   | 16      |
| Log line             | 18                   | 18      |

| Id           | Rule                           | Number or example                                                                                                                                                                                                                                            |
| ------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-COMPOSE-27 | One setting                    | One choice for the whole app: `data-layout-density="compact"` on `<html>`, set from the person's remembered preference. Comfortable is the default. `PageLayout density` overrides it for one screen. About 18 table rows fit in 900 px, and 23 when compact |
| R-COMPOSE-28 | Compact keeps type and padding | Row heights change. Text keeps its size, and card padding stays 16 because it comes from the corner (R-INSET-3). Use R-TEXT-18 only for a view that also needs smaller type                                                                                  |
| R-COMPOSE-29 | Touch ignores it               | With a coarse pointer every row stays 44 or more                                                                                                                                                                                                             |
| R-COMPOSE-30 | Denser never means smaller     | To show more, lower the row or turn numbers into shapes. Never go under 12 for text people read                                                                                                                                                              |

## Type

One face, Allo, drawn from one variable file as on Orchard's main. Weights are 450, 550 and 650 in light, 20 less in dark. A style sets size, line height, tracking and weight together, and each is the value main has. The family, the measurements and the reason for each choice are in [Typography](research/typography.md).

| Id       | Style       | Size/line | Tracking | Weight   | Token             | Use for                                                                                      |
| -------- | ----------- | --------- | -------- | -------- | ----------------- | -------------------------------------------------------------------------------------------- |
| R-TEXT-1 | Large title | 32/38     | -0.012em | Semibold | `--text-display`  | The hero value of an app screen (R-COMPOSE-7), and the title of a docs or reading page, once |
| R-TEXT-2 | Title 1     | 24/30     | -0.01em  | Semibold | `--text-title-1`  | The title of every app screen (R-COMPOSE-6)                                                  |
| R-TEXT-3 | Title 2     | 20/26     | -0.008em | Semibold | `--text-title-2`  | A dialog, sheet or docs section                                                              |
| R-TEXT-4 | Title 3     | 17/22     | -0.006em | Semibold | `--text-title-3`  | A page section                                                                               |
| R-TEXT-5 | Headline    | 15/20     | -0.012em | Semibold | `--text-headline` | A card title                                                                                 |
| R-TEXT-6 | Body        | 14/20     | -0.006em | Regular  | `--text-body`     | Text, controls, rows                                                                         |
| R-TEXT-7 | Callout     | 13/18     | 0        | Regular  | `--text-callout`  | Tables, second lines, code                                                                   |
| R-TEXT-8 | Footnote    | 13/18     | 0        | Regular  | `--text-footnote` | Hints, group headers, chart labels                                                           |
| R-TEXT-9 | Caption     | 11/14     | 0        | Regular  | `--text-micro`    | Badges, key caps, axis ticks                                                                 |

| Id        | Rule                                                  | Number or example                                                                                                                                                                            |
| --------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-TEXT-10 | Every existing token name keeps working               | `--text-caption` is 12/16, one step under footnote. `--text-hero` stays 56/68, for a landing page only                                                                                       |
| R-TEXT-11 | Footnote is the size of main                          | `--text-footnote` is 13/18, as on Orchard's main. `--text-caption` is the 12 under it                                                                                                        |
| R-TEXT-12 | Weight makes order before size does                   | An item's name is 14 medium over 13 regular muted. At most 3 styles in one card                                                                                                              |
| R-TEXT-13 | Fields use 16 px on touch                             | iOS zooms the page into anything smaller                                                                                                                                                     |
| R-TEXT-14 | Text can grow to 200%                                 | Sizes and heights in rem. At 200% nothing is cut off and nothing overlaps                                                                                                                    |
| R-TEXT-15 | Titles wrap evenly, long names cut in the right place | `text-wrap: balance`. A path, an id or a long name on one line keeps both ends: `build-7f3…c91`. The cut never splits a visible character (grapheme), so 👩🏽‍💻 stays whole or goes              |
| R-TEXT-16 | Tracking tightens as size grows                       | From -0.006em at 14 to -0.012em at 32 and -0.035em at 56, 0 under 14. Never on ids or code. Another typeface overrides `--track-at-32` and the rest, one per size, and both densities follow |
| R-TEXT-17 | A role has its own tokens                             | `--text-nav`, `--lh-nav`, `--track-nav` and `--wt-nav` for a sidebar item. No size, weight or tracking is written as a number                                                                |
| R-TEXT-18 | A dense view goes down one step                       | `data-density="compact"` on the view: body 13/20, table 13/20, title 2 17/24. Nothing goes under 11                                                                                          |
| R-TEXT-19 | Numbers that stack or change are tabular              | Tables, metrics and badges: `--font-features-figures`                                                                                                                                        |
| R-TEXT-20 | Ids are Allo, code is mono                            | `--font-features-ident` tells I, l, 1, O and 0 apart. JetBrains Mono is for logs, terminals, editors and diffs                                                                               |
| R-TEXT-21 | The font swaps in when it arrives                     | Text shows from the first paint in the system font. Allo is one variable file with `font-display: swap`, as on main, so it replaces the fallback as soon as it loads                         |

The roles, and what they use. Roundness is `--rond-*`.

| Id        | Role          | Regular | Compact | Weight   | Token               | Roundness   | Features  |
| --------- | ------------- | ------- | ------- | -------- | ------------------- | ----------- | --------- |
| R-TEXT-22 | Subhead       | 13/18   | 12/16   | Medium   | `--text-subhead`    | body, 50    | None      |
| R-TEXT-23 | Button        | 14/20   | 13/20   | Medium   | `--text-button`     | control, 85 | None      |
| R-TEXT-24 | Label         | 13/18   | 12/16   | Medium   | `--text-label`      | label, 50   | None      |
| R-TEXT-25 | Sidebar item  | 14/20   | 13/20   | Medium   | `--text-nav`        | control, 85 | None      |
| R-TEXT-26 | Table heading | 12/16   | 11/16   | Medium   | `--text-table-head` | body, 50    | None      |
| R-TEXT-27 | Table cell    | 14/20   | 13/20   | Regular  | `--text-table`      | data, 30    | `figures` |
| R-TEXT-28 | Metric        | 20/26   | 17/24   | Semibold | `--text-metric`     | data, 30    | `figures` |
| R-TEXT-29 | Identifier    | 13/18   | 12/16   | Regular  | `--text-ident`      | ident, 10   | `ident`   |
| R-TEXT-30 | Badge         | 12/16   | 11/16   | Medium   | `--text-badge`      | data, 30    | `figures` |
| R-TEXT-31 | Key cap       | 12/16   | 11/16   | Medium   | `--text-kbd`        | control, 85 | `caps`    |

## Elevation

The shadows are the ones on Orchard's main. A resting surface is ringed by one 1 px line in `--border-default`, a floating one by `--material-glass-edge`. Shadows are black. The values in brackets are for dark.

| Id       | Level       | Shadow under the edge                                                 | Ground                                                                              | Used by                              |
| -------- | ----------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------ |
| R-ELEV-1 | 0, page     | None, and no edge                                                     | `--bg-app`                                                                          | Page, sunken trays                   |
| R-ELEV-2 | 1, resting  | 0 1px 2px at 4% (30%), `--shadow-raised`                              | `--elev-bg-1`                                                                       | Cards, grouped lists, sidebar        |
| R-ELEV-3 | 2, lifted   | 0 1px 2px at 4%, 0 4px 12px at 4%, `--shadow-lifted`                  | `--elev-bg-2`                                                                       | Hovered or focused card, dragged row |
| R-ELEV-4 | 3, floating | 0 4px 12px at 6%, 0 12px 32px at 8% (30%, 40%), `--shadow-floating`   | `--elev-bg-3`, or main's glass `--material-glass-bg` on menus, popovers and pickers | Menus, popovers, tooltips, toasts    |
| R-ELEV-5 | 4, modal    | 0 12px 24px at 10%, 0 32px 64px at 14% (40%, 50%), `--shadow-overlay` | `--bg-raised`, solid as on main                                                     | Dialogs, sheets, command palette     |

| Id       | Rule                            | Number or example                                                                                                                                                                                                                         |
| -------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-ELEV-6 | In dark, higher is also lighter | Page `#120d0d`, card `#1e1818`, popover `#2a2424`: about 5% lightness each                                                                                                                                                                |
| R-ELEV-7 | One step at a time              | A hovered card goes from 1 to 2, never to 3. No card inside a card                                                                                                                                                                        |
| R-ELEV-8 | One ring, nothing lit           | A surface has its fill, one 1 px ring and its shadow, never a second border. Menus, popovers, dialogs and the palette keep main's half-pixel top highlight, `--on-solid` at 10% to 14%. High contrast draws the ring in `--border-strong` |
| R-ELEV-9 | A press lowers it               | Hover goes from level 1 to 2, press back to 1 with the scale of its kind: a card 0.98, a row 0.98 (R-LIFT-1, R-LIFT-4). Neither adds light                                                                                                |

### Depth

Depth is main's. A card sits on `--shadow-raised` and lifts to `--shadow-lifted` (R-ELEV-3). The plain `Card` is main's: hovered or focused it keeps its size and goes to `--shadow-floating`, the one exception to R-LIFT-1 and R-ELEV-7, while item and job cards lift as those rules say, glass has `--shadow-glass`, `--bevel-glass` and `--rim-glass`, a filled control may carry `--solid-sheen` and `--solid-edge`, and the chosen sidebar row has `--nav-active-bg` and `--nav-active-shadow`. A unit test checks that every depth, shadow and elevation token a component reads exists.

The small physical controls also have `--depth-*`:

| Id        | Where                                                           | Tokens                                                  |
| --------- | --------------------------------------------------------------- | ------------------------------------------------------- |
| R-DEPTH-1 | `Switch`                                                        | `--depth-well`, `--depth-knob`, `--depth-knob-fill`     |
| R-DEPTH-2 | `Slider`                                                        | `--depth-recessed`, `--depth-knob`, `--depth-knob-fill` |
| R-DEPTH-3 | `SegmentedControl`, `Tabs` as pills, the switch on a docs frame | `--depth-recessed`, `--depth-raised`, `--depth-sheen`   |
| R-DEPTH-4 | `Stepper`, the reference for a small physical control           | `--depth-recessed`, `--depth-raised`, `--depth-sheen`   |
| R-DEPTH-5 | `ParamField`, for the fields and selects inside it              | `--depth-recessed`, `--depth-raised`, `--depth-sheen`   |

| Token                                   | Light                                                           | Dark                              |
| --------------------------------------- | --------------------------------------------------------------- | --------------------------------- |
| `--depth-raised`                        | Hairline, lit top line, 0 1px 1px at 5%, 0 1px 3px at 6%        | Lit line at 10%, 0 1px 2px at 20% |
| `--depth-knob` with `--depth-knob-fill` | White to `rgb(241 241 243)`, 0 1px 1px at 12%, 0 2px 5px at 20% | White to `rgb(228 228 231)`       |
| `--depth-recessed`                      | Inset 0 1px 2px at 8%                                           | Inset 0 1px 2px at 22%            |
| `--depth-well`                          | Inset 0 1px 2px at 14%                                          | The same                          |
| `--depth-sheen`                         | White at 50% to 0, over the ground                              | White at 4.5% to 0                |

| Id        | Rule                           | Number or example                                                                          |
| --------- | ------------------------------ | ------------------------------------------------------------------------------------------ |
| R-DEPTH-6 | An unchecked box is a ring     | `--ring-open`, 1.5 px in `--control-ring`, 2 px on hover. Checked it is a flat accent fill |
| R-DEPTH-7 | Pressing dims, it doesn't sink | A button goes to 90% opacity (`--press-dim`) and scale 0.96 (R-BUTTON-6)                   |
| R-DEPTH-8 | Nothing depends on depth alone | High contrast adds `--border-strong` edges                                                 |

### Buttons

Buttons take their text, weight and padding from main: 14 px medium at 32 high, with `--control-pad` 13 at each end. The ground of each style is below.

| Id         | Style                         | Ground                    | Text        | Hover                                            |
| ---------- | ----------------------------- | ------------------------- | ----------- | ------------------------------------------------ |
| R-BUTTON-1 | Filled, `primary`             | `--accent-solid`          | White       | `--accent-solid-hover`                           |
| R-BUTTON-2 | Gray, `secondary`             | Label color at 8%         | Label color | 12%                                              |
| R-BUTTON-3 | Tinted, `tinted` and `danger` | Accent at 14%, red at 12% | Accent, red | 19%, 18%                                         |
| R-BUTTON-4 | Plain, `ghost`                | None                      | Muted       | Label color. An icon alone also gets a 7% ground |

| Id         | Rule                                                   | Number or example                                                                                                                                                                                      |
| ---------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-BUTTON-5 | Text is medium at every size                           | 14 px at 32 high, 13 at 28, 15 at 40, tracked -0.005em (`--track-control`)                                                                                                                             |
| R-BUTTON-6 | Pressed is dimmed and slightly smaller                 | 80% opacity and scale 0.96. Colored text turns to the main text color, so it stays at 4.5:1. A filled button dims to 85% and a selected toggle to 95%, so the label stays at 4.5:1 and the edge at 3:1 |
| R-BUTTON-7 | Corners are a capsule, an icon button a rounded square | R-CURVE-1                                                                                                                                                                                              |

## Materials

The tint is `--neutral-raised`, and in dark thick and chrome take `--neutral-surface`, the ground of a card. Tint strengths are the lowest that keep 4.5:1 over any backdrop, computed over a grid of the whole sRGB cube, for the text each material allows. The light tint is `#fffbfb` and the dark ones `#2a2424` and `#1e1818`. Saturation is 150% in dark, so a bright picture doesn't glow through.

| Id           | Material | Blur  | Saturation | Tint light | Tint dark | Edge                                | Goes on                                                                                                                                                                                                                                                               |
| ------------ | -------- | ----- | ---------- | ---------- | --------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-MATERIAL-1 | Thin     | 12 px | 180%       | 60%        | 76%       | None                                | A label or control over one picture shown large                                                                                                                                                                                                                       |
| R-MATERIAL-2 | Regular  | 20 px | 180%       | 78%        | 88%       | None                                | A floating surface of your own. Menus, popovers and pickers draw main's glass instead (`--material-glass-bg`, 16 px blur, 78% light, 82% dark; pickers are solid in a dialog and all of them in high contrast); tooltips, toasts and the palette are solid as on main |
| R-MATERIAL-3 | Thick    | 32 px | 180%       | 92%        | 92%       | None                                | A thick surface of your own. Dialogs and sheets are solid `--bg-raised` as on main                                                                                                                                                                                    |
| R-MATERIAL-4 | Chrome   | 24 px | 180%       | 78%        | 84%       | 1 px on the content side, ink at 9% | Sidebar, top bar                                                                                                                                                                                                                                                      |

| Id            | Rule                                                                | Number or example                                                                                                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-MATERIAL-5  | On regular and chrome, softer text is mixed half way to the default | Muted, faint, link and status text = 50% own color, 50% `--text-default`, mixed in oklab. At full strength muted needs 88% in dark and faint 95%                                                                                                                                   |
| R-MATERIAL-6  | On thin, only `--text-default`                                      | Its ring is `--text-default` too, because the accent needs a tint of 70%                                                                                                                                                                                                           |
| R-MATERIAL-7  | On thick, all text keeps its color at rest                          | Worst case is green in light, which needs 91%. On a hovered or pressed row use R-MATERIAL-5                                                                                                                                                                                        |
| R-MATERIAL-8  | Washes on a material are `--ink`                                    | 7% hover, 11% press. The tints above hold 4.5:1 under both                                                                                                                                                                                                                         |
| R-MATERIAL-9  | One layer of blur deep                                              | What sits inside a material is a wash or a solid fill. What opens from a dialog or sheet, whether a menu, select, combobox, tooltip or confirmation, is solid `--bg-raised`                                                                                                        |
| R-MATERIAL-10 | At most 4 blurred surfaces on a screen                              | Sidebar, top bar, one overlay, one toast stack. A thin label counts toward the 4, and turns solid if it would be the fifth. Cards, tables and pages are never blurred                                                                                                              |
| R-MATERIAL-11 | The blur itself doesn't animate                                     | The surface fades and scales with its blur at full strength                                                                                                                                                                                                                        |
| R-MATERIAL-12 | Content scrolls under the chrome                                    | Over the last 16 px it fades out. The edge line fades in over 110 ms after 1 px of scroll                                                                                                                                                                                          |
| R-MATERIAL-13 | Solid when asked, or when blur isn't supported                      | High contrast or reduced transparency: `--bg-raised` at 100%, no blur, 1 px `--border-strong`. Without `backdrop-filter`: the same fill with the normal edge                                                                                                                       |
| R-MATERIAL-14 | An automated check proves it, in every theme                        | Every text tone and mark each material allows, over a grid of backdrops. If a custom theme fails, its tint goes up in steps of 2 points, to 100% at most. If text still fails on the solid fill, the check fails and names the theme, the tone and the ratio: "Moss, muted, 4.1:1" |
| R-MATERIAL-15 | Labels that repeat over pictures have no blur                       | In a media grid each label is on solid `--bg-raised`. 12 tiles with a thin label would be 12 blurred surfaces                                                                                                                                                                      |
| R-MATERIAL-16 | Dots, icons, bars and dials on a material use its mark tones        | `--status-*-mark`, `--progress-*` and `--progress-edge`, set by `data-material`. On regular in light the solid green has 2.1:1 at worst and the mark 3.3:1. On a hovered or pressed row text tones are mixed half way, as in R-MATERIAL-5                                          |

## Moving art

`Aura` lays four turning copies of a picture over each other, twists them and blurs the result. It follows [Apple Music's web player](https://www.aadishv.dev/music). Its numbers come from the script that page links.

| Id       | Part                | Apple Music on the web                    | Ours                                     | Why                                                                                                               |
| -------- | ------------------- | ----------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| R-AURA-1 | Copies              | 4, at 125%, 80%, 50% and 25% of the width | 4, at 170%, 100%, 60% and 32%            | Kept from Orchard. 170% covers the corners at every angle                                                         |
| R-AURA-2 | Turning, per second | 0.09, 0.24, 0.18 and 0.12 rad             | 0.066, 0.084, 0.108 and 0.138 rad        | Kept. Slower, because text sits on it                                                                             |
| R-AURA-3 | Circling            | Two small copies, 25% out                 | Two small copies, 16% and 22% out        | Kept                                                                                                              |
| R-AURA-4 | Twist               | 3.25 rad                                  | 3.2 rad within 62% of the field          | Kept                                                                                                              |
| R-AURA-5 | Blur                | Five passes: 5, 10, 20, 40 and 80 px      | One, reaching 7.8% of the field each way | Same reach. 13 samples across and 13 down replace a 7 by 7 grid, whose gaps drew faint stripes over busy pictures |
| R-AURA-6 | Saturation          | Raised                                    | 127%                                     | Kept                                                                                                              |
| R-AURA-7 | Frames              | 15 a second                               | 30 a second                              | Kept                                                                                                              |

| Id        | Rule                               | Number or example                                                                                                                                         |
| --------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-AURA-8  | Draw small, then enlarge           | The field is 128 by 128 px, down from 256. The canvas has 0.5 px for each CSS px at any screen density, and at most 1024 px on its long side              |
| R-AURA-9  | Look the same as before            | Against the earlier shader the mean difference is at most 1.4 of 255, over 5 sizes and 3 moments                                                          |
| R-AURA-10 | One WebGL context for the page     | 6 auras used 6 contexts, and now share 1                                                                                                                  |
| R-AURA-11 | Stop when nobody sees it           | Off screen, in a hidden tab and with reduced motion it holds one frame                                                                                    |
| R-AURA-12 | Never a flat fill                  | A picture that can't be read, or takes over 1.5 s, gives way to the colours of the name. Without WebGL2 the same layers are drawn once, blurred and still |
| R-AURA-13 | A new picture or theme cross-fades | 260 ms, or 110 ms with reduced motion                                                                                                                     |

## Focus

| Id     | Rule                                            | Number or example                                                                                                                                                                                                                                                                                                                                                  |
| ------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-TV-1 | The ring                                        | 2 px, 2 px outside, solid `--focus-ring-color`, on `:focus-visible`. 2 px inside where a parent clips                                                                                                                                                                                                                                                              |
| R-TV-2 | Ring and lift together                          | Tab to a card: ring at 0 ms, then scale 1.015 on `lift`. The ring moves with the card. In a sidebar, tab bar, segmented control or toolbar group it is ring and highlight (R-NEIGHBOR-5)                                                                                                                                                                           |
| R-TV-3 | No specular highlight                           | tvOS lights the focused tile where the finger is. With a mouse that reads as sticky, so the lift and its shadow carry the effect                                                                                                                                                                                                                                   |
| R-TV-4 | No tilt and no parallax                         | A picture sits still in its frame. Ours                                                                                                                                                                                                                                                                                                                            |
| R-TV-5 | Focus lifts on `lift`, hover on `--curve-out`   | A key press is one step, so it can spring. A pointer passes by, so it can not                                                                                                                                                                                                                                                                                      |
| R-TV-6 | At most 3 layers                                | Background, picture, scrim. The caption sits below, flat                                                                                                                                                                                                                                                                                                           |
| R-TV-7 | Focus moves only when the person moves it       | Opening and closing an overlay and submitting a form with an error count as asking for it. When the focused row is removed, by the person or by the server, focus goes to the next row, else the one before. When no row is left, it goes to the empty state's action if there is one, else to the list container with `tabindex="-1"`, never to the document body |
| R-TV-8 | A focused element is never hidden               | `scroll-margin` of 64 px at the top: 48 for the bar and 16 of air                                                                                                                                                                                                                                                                                                  |
| R-TV-9 | Focused, selected and hovered can be told apart | Focused has the ring, selected has the accent icon and an 8% fill, 12% in dark, hovered has a 7% wash                                                                                                                                                                                                                                                              |

## Color

| Id       | Text or mark                                                      | Light and dark                                                                                                                                                                                                                                                                                                                                                                                                                        | High contrast                                |
| -------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| R-TONE-1 | `--text-default`                                                  | 7:1 on grounds, 4.5:1 on materials                                                                                                                                                                                                                                                                                                                                                                                                    | 7:1                                          |
| R-TONE-2 | `--text-muted`                                                    | 4.5:1                                                                                                                                                                                                                                                                                                                                                                                                                                 | 7:1                                          |
| R-TONE-3 | `--text-faint`, link and status text                              | 4.5:1                                                                                                                                                                                                                                                                                                                                                                                                                                 | 4.5:1                                        |
| R-TONE-4 | Status dots, meaningful icons, chart marks, ring                  | 3:1                                                                                                                                                                                                                                                                                                                                                                                                                                   | 3:1                                          |
| R-TONE-5 | An unchecked box, radio or switch, and the ring of a selected row | 3:1 with `--control-well`, `--control-ring` and `--mark-ring`. A field, button or segment at rest has no dark stroke: a fill of ink at 6%, and at most a hairline of ink at 11%, `--control-edge`. A text field still has 1.3:1 against its ground, so it never vanishes, and 3:1 when it is invalid. WCAG 1.4.11 asks 3:1 only of what is needed to identify a control, and a field is identified by its label, value or placeholder | 3:1 with `--border-strong`, on every control |
| R-TONE-6 | White text on a solid fill                                        | 4.5:1 on `--{hue}-solid`                                                                                                                                                                                                                                                                                                                                                                                                              | 4.5:1                                        |

| Id        | Rule                                                               | Number or example                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-TONE-7  | The targets hold on every ground and material                      | `--bg-app`, `--bg-surface`, `--bg-raised`, `--bg-sunken`, and the 4 materials with the text each allows: 8 grounds x 2 modes                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| R-TONE-8  | Color has one meaning                                              | Red broken, amber in progress, green healthy, blue information, accent the main action and current place                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| R-TONE-9  | Color is never alone                                               | A red dot has "Failed" beside it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| R-TONE-10 | Color goes on fills and icons before text                          | A failed row has 1 red icon and default text, not a red row                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| R-TONE-11 | Dark is chosen, not flipped                                        | Error text is `#b1282b` in light and `#e8ada7` in dark                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| R-TONE-12 | Test high contrast, reduced transparency and dark together         | 2 x 2 x 2 = 8 combinations                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| R-TONE-13 | Amber marks reach 3:1 too                                          | `--status-warning-solid` leans to `--amber-9` in light. Next to it there is still text: a dot with "Building"                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| R-TONE-14 | Contrast is measured on what is drawn                              | Each letter, icon, status dot, focus ring and control edge against the pixels around it, at its worst point, in every variant and state, light and dark: 4.5:1 for text, 3:1 for the rest. A text field at rest needs 1.3:1, because its label, value or placeholder identifies it (R-TONE-5). An invalid field, and any field in high contrast, needs 3:1. A status dot on a picture sits on a black disc, `--dot-ground`. No `opacity` on text to dim it: disabled text is `--text-faint`. The one exception is a neighbor stepping back at 0.92 (R-NEIGHBOR-1), which still holds 4.5:1 |
| R-TONE-15 | An overlay belongs to the theme it opened in                       | It stays inside its opener in the DOM. One that must move to the body calls `followTheme`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| R-TONE-16 | A selected or highlighted row has a second cue                     | `--mark-edge`, a ring of the accent at 3:1, a check mark or a heavier weight. The wash alone is 1.2:1. Navigation, tabs and segments use the weight and the raised shadow, and `.ui-held` keeps the bold width free so nothing shifts. A segment with only icons has the ring. Navigation adds the ring in high contrast                                                                                                                                                                                                                                                                   |
| R-TONE-17 | Disabled is quiet but legible                                      | Disabled text is `--text-faint`. `--opacity-disabled`, 60%, is only for swatches, sliders and other marks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| R-TONE-18 | Text and marks over a picture use the `--on-media` tokens          | They sit on `--media-veil`, and focus is `--on-media` with a dark ring around it: put `data-on-media` on the part over the picture                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| R-TONE-19 | Pixels decide, not only tokens                                     | `pnpm --filter ui-docs test:contrast` measures every page, state, surface and overlay in 4 looks, and fails on any miss                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| R-TONE-20 | A sample of a color is measured by its verdict                     | The "Aa" in `ColorPanel` has `data-audit-sample` and is skipped. That one element only: the ratio and verdict beside it are measured                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| R-TONE-21 | An area with its own theme sets `data-scheme`, never single tokens | `data-scheme="light"` redeclares every color, material and shadow. Pinning only the text colors left a light menu with a dark surface at 1.5:1                                                                                                                                                                                                                                                                                                                                                                                                                                             |

## Themes

A theme is one to three colors on a wheel, a blend and a grain (`ThemeSpec`). Light and dark both come from it. The page `/foundations/themes` in the docs shows every one.

| Theme            | Colors, by hue | Blend | Grain |
| ---------------- | -------------- | ----- | ----- |
| Orchard, default | 20             | 14%   | 0     |
| Paper            | 55, muted      | 50%   | 20%   |
| Cream            | 24, 204        | 55%   | 14%   |
| Sunset           | 12, 132, 252   | 60%   | 8%    |
| Orchid           | 312, 72, 192   | 60%   | 0     |
| Lagoon           | 196, 16        | 50%   | 0     |
| Forest           | 148, 328       | 48%   | 10%   |
| Midnight         | 252, 72        | 40%   | 0     |
| Electric         | 178, 298, 58   | 45%   | 0     |
| Slate            | 245, faint     | 45%   | 0     |
| Mono             | None           | 0     | 16%   |

Five Classic themes, `tokens/legacy.ts`, are twelve fixed colors each: Light and Cream in light, Dark, Midnight and Electric in dark. They paint exactly as they did, so some of their muted, status and accent button text is below 4.5:1 until high contrast is on. The contrast tests list each of those pairs by name, and measure every one in high contrast. `data-pinned` marks an area with fixed colors: the browser tests skip it in normal contrast only.

`sharpenScales` in `tokens/high-contrast.ts` makes the high contrast colors. `paletteVars(spec, scheme, palette, 'high')` calls it, for orchard and for the docs samples alike.

`darkLevels` in `tokens/dark.ts` makes every dark ground, text and line from the page color and, when someone picked one, the card color.

| Id        | Rule                                    | Number or example                                                                                                                                                                        |
| --------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-THEME-1 | Higher is lighter                       | Lightness 0.165 for the page, 0.218 for a card, 0.268 for a popover, in every theme                                                                                                      |
| R-THEME-2 | A picked page moves everything above it | On `#2a2a2a` a card is `#373737`. Above a page darker than 0.165, a card stays at 0.218. The steps shrink above a page lighter than 0.395, so no ground passes 0.55 and text keeps 4.5:1 |
| R-THEME-3 | Grounds are nearly gray                 | Chroma up to 0.034 at full blend, never above 0.045                                                                                                                                      |
| R-THEME-4 | Text has three steps                    | Lightness 0.948 for the label, 0.785 for muted, 0.7 for faint                                                                                                                            |
| R-THEME-5 | A separator is the label color, thinned | 12%, so it shows the same on a page, a card and a popover                                                                                                                                |
| R-THEME-6 | Accents are calmer in dark              | 80% of the chroma that light gives the same color                                                                                                                                        |
| R-THEME-7 | A picture or aura is shaded before text | `--aura-shade` is the page at 45% in dark, and `--backdrop-veil` starts at 60% in light, 68% in dark                                                                                     |
| R-THEME-8 | A picked color is painted exactly       | High contrast is the one exception: it moves text, lines, status colors and the accent fill until they read                                                                              |

**Orchard is the default in light and dark.** It has one color and no grain, and the least tint of the themes with color, so a screen full of numbers stays quiet and the only strong color is the action. Its red is close to the error red, so an error always has an icon or a word too.

### Gradients

The aura behind a project is the one gradient behind content. The wheel and chips in the theme picker only preview colors. The project's name picks one of six mixes, `PALETTES` in `Aura.svelte`. Its colors are steps 4 to 7 of the theme's scales, so they follow the theme, light and dark. An uploaded picture replaces it.

| Mix | Colors             |
| --- | ------------------ |
| 1   | Red, amber, accent |
| 2   | Blue, green, blue  |
| 3   | Green, blue, green |
| 4   | Amber, red, amber  |
| 5   | Blue, accent, blue |
| 6   | Accent, amber, red |

## Grouped lists and inset cards

| Id           | Rule                                               | Number or example                                                                                    |
| ------------ | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| R-GROUPED-1  | Settings and details are grouped lists             | One level 1 card, radius 28, rows of 48, or 56 with a control or second line. The numbers are ours   |
| R-GROUPED-2  | The page shows around it                           | Inset by the page gutter: 16, 24 or 32                                                               |
| R-GROUPED-3  | Lines between rows run edge to edge                | 1 px, the full width of the card (R-MEASURE-15). None after the last row                             |
| R-GROUPED-4  | Row contents                                       | 28 px icon tile with radius 10, 12 gap, label, then value in muted, then a switch or a 16 px chevron |
| R-GROUPED-5  | The hover wash is inset, so two never touch        | 4 px from each edge of the row, radius 28 - 4 = 24 in a card. Lines beside it fade out in 90 ms      |
| R-GROUPED-6  | Header above, footer below                         | Footnote style, muted, 8 px from the card, in line with the row text                                 |
| R-GROUPED-7  | A chevron goes somewhere, a check mark is a choice | Domain row: chevron. Region choice: check mark on 1 row, no chevrons                                 |
| R-GROUPED-8  | 1 to 8 rows in a group                             | More than 8 becomes its own page or a table                                                          |
| R-GROUPED-9  | Danger is its own last group                       | One row, "Delete app", in error text                                                                 |
| R-GROUPED-10 | Below 768 px the group keeps its inset and stacks  | 16 px gutter. A field goes under its label, a switch stays on the right                              |

## Code and logs

| Id       | Rule                                              | Number or example                                                                                                                                                                                                                                                           |
| -------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-CODE-1 | Main's hues in light, and the rest is text color  | Light: violet keywords, green strings, amber numbers, pink literals, blue keys and tags, each `--syntax-mix` (62%) hue and the rest `--console-text`; green is 53% and amber 48% to reach 4.5:1 on every line tint. Dark keeps two hues: blue and green at 80% status color |
| R-CODE-2 | Every syntax color is readable on every line tint | 4.5:1 at least, on the code background and on all 5 tints, in light, dark and high contrast. Tested in `contrast.test.ts`                                                                                                                                                   |
| R-CODE-3 | Code is one size everywhere                       | 12/20 in JetBrains Mono, `--code-size` and `--code-line`, in code blocks and in logs                                                                                                                                                                                        |
| R-CODE-4 | The header is a tint with no divider              | 36 high: a 28 px button with 4 px around it. Background `--console-quiet`, ink at 4%                                                                                                                                                                                        |
| R-CODE-5 | The title and the code start on one line          | The ink of the file icon is within 1 px of the first character                                                                                                                                                                                                              |
| R-CODE-6 | An edge fades only when there is more past it     | 32 px on the sides, 16 px at the top and bottom. Code that fits has no fade                                                                                                                                                                                                 |
| R-CODE-7 | A marked line is blue, never the accent           | Marked `--status-info` at 9%, added green at 10%, removed red at 9%, each with a 2 px edge. Added and removed also have a + or a −                                                                                                                                          |
| R-CODE-8 | Copy always shows                                 | With no title, the buttons sit on the code background at the top right, 8 px in, centered on a block of one line                                                                                                                                                            |
| R-LOG-1  | Console, log viewer and step logs are one design  | One bar, one row and one background. A test compares their sizes on the Logs page                                                                                                                                                                                           |
| R-LOG-2  | One bar with controls of one height               | 44 high: 28 px controls, 8 px inset, 4 px between buttons. The frame is a card, 28. Its controls are capsules of 14                                                                                                                                                         |
| R-LOG-3  | What does not fit goes in the More menu           | At 390 wide: the field, filters, More and expand stay                                                                                                                                                                                                                       |
| R-LOG-4  | Lines scroll under the bar                        | The bar is the regular material, R-MATERIAL-2. Its 1 px edge fades in over 110 ms after 1 px of scroll                                                                                                                                                                      |
| R-LOG-5  | A log rests on a whole line                       | While it follows the end, no line crosses the bottom edge of the bar. The rest of the height, 0 to 19 px, goes below the last line                                                                                                                                          |
| R-LOG-6  | Columns keep their order and width                | Number, time, level, source, text, 12 px apart. The time is 8 characters and the level badge 32 px, also when a line has no level                                                                                                                                           |
| R-LOG-7  | A long line wraps under its own text              | It breaks at a space or after / , ; and a value keeps its unit: `30 s` never splits                                                                                                                                                                                         |
| R-LOG-8  | Pills over the lines share one stack              | Selected lines above, the notice below, 8 px apart and 12 px from the bottom                                                                                                                                                                                                |
| R-LOG-9  | Terminal colors keep their hue and stay readable  | 256 and full colors get lighter or darker per theme to reach 4.5:1 on every row, also a selected one. A fill is a 25% tint and its text is `--console-text`. Tested in `contrast.test.ts`                                                                                   |

## Charts

| Id         | Rule                                     | Number or example                                                                                                                                                              |
| ---------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-CHART-1  | Series colors, light, in this order      | `#1f6fd0`, `#c95a10`, `#0f8a78`, `#8a5ad8`, `#b07d00`, `#c93d78`                                                                                                               |
| R-CHART-2  | Series colors, dark, in this order       | `#3e8dec`, `#e0702a`, `#12a890`, `#9d7bea`, `#c98f1a`, `#e05590`                                                                                                               |
| R-CHART-3  | A series keeps its color                 | Hiding CPU doesn't repaint memory. A 7th series goes into "Other", which is always last: `#504647` in light, `#b8abab` in dark. Both are neutral and above 3:1 on every ground |
| R-CHART-4  | Marks are thin                           | Lines 2 px, bars up to 24 px with a 4 px round top and a square base, dots 8 px, 2 px between fills, area at 10%                                                               |
| R-CHART-5  | The grid is quiet                        | At most 5 solid lines of 1 px. A limit is dashed 6/4 at 1.5 px and has a label                                                                                                 |
| R-CHART-6  | One axis, and bars start at 0            | CPU and memory are 2 charts. Ticks are 0, 25, 50 or 0, 20, 40                                                                                                                  |
| R-CHART-7  | Text uses text colors                    | Labels in muted footnote, ticks in faint caption, a color mark beside them                                                                                                     |
| R-CHART-8  | Name the series                          | A legend from 2 series, direct labels up to 4                                                                                                                                  |
| R-CHART-9  | The whole plot answers the pointer       | A cross-hair jumps to the nearest point, with one tooltip for every series. Its figures change at once (R-INSTANT-4). Arrow keys do the same                                   |
| R-CHART-10 | A change of range moves                  | Lines and bars go to their new shape on `glide`. New live points slide in up to once a second. Faster than that they are instant (R-INSTANT-8)                                 |
| R-CHART-11 | The first draw is quick                  | The plot fades in 110 ms. No line that draws itself for 1 s                                                                                                                    |
| R-CHART-12 | Missing data is a gap, and zero is drawn | No line across 5 missing minutes                                                                                                                                               |
| R-CHART-13 | The main fact is in words                | "Memory 412 MB, limit 512 MB" above the plot, and a table of the values one click away                                                                                         |
| R-CHART-14 | The plot shares the card's left edge     | Axis labels start at the card padding, 12                                                                                                                                      |
| R-CHART-15 | Heights                                  | 24 for a sparkline, 160 in a card, 280 on its own page                                                                                                                         |
| R-CHART-16 | Nothing touches or crosses a clip edge   | 12 px inside the plot: half the widest stroke plus the largest marker. First, last, 0 and peak are whole. End labels move in, a tooltip flips or stops 8 px from the window    |

Both color sets pass the palette check for lightness, chroma, color blindness and 3:1 on `#fffafa` and `#1e1818`.

## Loading, empty and real content

| Id         | Rule                                                  | Number or example                                                                                                                                                                                                                                                                              |
| ---------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-STATE-1  | Loading never moves the layout                        | Layout shift of exactly 0 while data, pictures and fonts arrive, on a slow line, at 1440 and 390. Pictures have width and height, table columns have fixed widths, controls that come and go keep their space. A live list that gains or loses rows is the exception, and it follows R-MOVE-10 |
| R-STATE-2  | A placeholder is the real component                   | `Skeleton` around the component with sample data, or its own `loading`. Every line, radius and row height comes from what replaces it. Plain `width` and `height` only for one block of a fixed size                                                                                           |
| R-STATE-3  | Old results stay while new ones load                  | Sorting a table keeps its rows. A quiet progress mark appears after 300 ms                                                                                                                                                                                                                     |
| R-STATE-4  | Test with the worst content                           | "Jo", a 64 character email, 0 items, 1 item, 1,284 members, a missing name, an 80 character app name with spaces and one without, a Japanese name (山田太郎), an Arabic name (ليلى حداد) and one with emoji (👩🏽‍💻 Priya)                                                                         |
| R-STATE-5  | Test with things going wrong                          | Slow by 3 s, failed, offline, no permission, submitted twice                                                                                                                                                                                                                                   |
| R-STATE-6  | Long lists draw only what's in view                   | From 200 rows, and log views always                                                                                                                                                                                                                                                            |
| R-STATE-7  | A bar names what it shows                             | With a value the label is what is measured, like "Usage this week". "Loading usage" is only for a bar whose length is unknown                                                                                                                                                                  |
| R-STATE-8  | A font swaps in once, when it arrives                 | Text shows from the first paint in the system font. Allo and JetBrains Mono are `font-display: swap`, as on main, and replace it when they load                                                                                                                                                |
| R-STATE-9  | One shimmer for the whole page                        | Every placeholder shows the same soft band, as wide as the window, passing all of them together every 2.8 s. Colors are `--shimmer-base` and `--shimmer-sheen`, taken from the surface. No component draws its own                                                                             |
| R-STATE-10 | An empty, filtered or failed place is an `EmptyState` | A lucide icon, a title that names the thing, at most one line, and the action that fixes it: create it, clear the filters, or try again. A failed load says "Couldn't load apps", never "No apps"                                                                                              |

## Docs layout

| Id        | Rule                                    | Number or example                                                                                                                                                                         |
| --------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-PAGE-1  | Three columns                           | Sidebar 256, content 768, contents list 208, 48 between them. The contents list shows from 1440, the sidebar becomes a sheet below 1024                                                   |
| R-PAGE-2  | The component comes first               | Title, then the live stage, all within the first 720 px. One line goes between them only when it says something the name doesn't, as in R-COPY-12                                         |
| R-PAGE-3  | The stage                               | At least 320 high, 32 padding, on `--bg-app`. The frame is concentric with the cards in it: 36 outside, 8 padding, 28 for the stage. On phones 240 high, no frame, 8 padding, 28 + 8 = 36 |
| R-PAGE-4  | The stage can be changed                | One control for each prop, up to 6, plus light and dark, width and replay in its bar                                                                                                      |
| R-PAGE-5  | Sections in one order                   | Stage, use, variants, states, keys, good fit and poor fit, props, related: 8 in all, and empty ones are left out                                                                          |
| R-PAGE-6  | Good fit and poor fit are short lists   | 2 to 4 lines each. A poor fit names what to use instead                                                                                                                                   |
| R-PAGE-7  | Snippets are ready to paste             | Real import, real values, at most 20 lines, and the props now set on the stage                                                                                                            |
| R-PAGE-8  | Overlays are open in their example      | A tooltip page shows one open tooltip at rest                                                                                                                                             |
| R-PAGE-9  | The docs follow every rule in this file | Its chrome is R-MATERIAL-4, its gallery cards lift as in R-LIFT-1                                                                                                                         |
| R-PAGE-10 | Loops stop off screen                   | At most 1 moving preview in view in the gallery, and it plays on hover or focus                                                                                                           |

## Writing

| Id        | Rule                                             | Number or example                                                                                                                                                                                                                                                                                                                                                                |
| --------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-COPY-1  | Sentence case                                    | "Add domain"                                                                                                                                                                                                                                                                                                                                                                     |
| R-COPY-2  | A button is a verb and its object                | 1 to 4 words, up to 24 characters: "Create app". Cancel, Close, Done, Next and Back can stand alone                                                                                                                                                                                                                                                                              |
| R-COPY-3  | A title names the thing or the action            | Up to 8 words and 48 characters without the inserted name, never a question: "Delete blog-api". A long name wraps in a dialog title and keeps both ends on one line elsewhere. An unbroken name wraps anywhere (`overflow-wrap: anywhere`), so it stays inside a 358 px dialog. A destructive dialog always shows the full name, in the title or the body, even at 80 characters |
| R-COPY-4  | An error says what happened and what to do       | Up to 2 sentences and 140 characters: "Port 80 is in use. Choose another port." An error under a field can say only what is needed: "Use lowercase letters."                                                                                                                                                                                                                     |
| R-COPY-5  | A toast is one short sentence                    | Up to 10 words and 64 characters without the inserted name: "Domain added"                                                                                                                                                                                                                                                                                                       |
| R-COPY-6  | An empty state has a title and one action        | Title of up to 6 words without what the person typed: "No apps yet", then "Create app". Add 1 sentence only when it says something those two don't: "Backups start once a database exists."                                                                                                                                                                                      |
| R-COPY-7  | A tooltip adds a name or a key                   | Up to 80 characters: "Search, Ctrl+K". Nothing that's needed to go on                                                                                                                                                                                                                                                                                                            |
| R-COPY-8  | Sentences are short                              | Under 20 words                                                                                                                                                                                                                                                                                                                                                                   |
| R-COPY-9  | Numbers are digits, with a space before the unit | "8 apps", "10 MB"                                                                                                                                                                                                                                                                                                                                                                |
| R-COPY-10 | Plurals are real                                 | "1 app", "2 apps", through `Intl.PluralRules`, never "app(s)"                                                                                                                                                                                                                                                                                                                    |
| R-COPY-11 | Times are relative, then dates                   | "5 min ago" up to 7 days, then "20 Dec 2026", with the full time in a tooltip                                                                                                                                                                                                                                                                                                    |
| R-COPY-12 | Leave out text that changes nothing              | No line under "Domains" that says it lists domains: 0 subtitles by default                                                                                                                                                                                                                                                                                                       |

# Part 3. Sources

What each source gave us, as patterns only. None of their code, text or art is in the library. Longer notes are in [docs/research](docs/research). Everything was read by 2026-12-27.

## Apple Human Interface Guidelines

Materials, focus and grouped lists have their own note: [apple-materials-focus.md](docs/research/apple-materials-focus.md).

### Layout

Read: [Layout](https://developer.apple.com/design/human-interface-guidelines/layout).

| Rule taken                    | Number or example                                                             | Became                |
| ----------------------------- | ----------------------------------------------------------------------------- | --------------------- |
| Group with space before lines | 24 between groups, a hairline only between rows                               | R-GAP-11, R-GROUPED-3 |
| Content runs under the bars   | The page scrolls below a 48 px bar                                            | R-MATERIAL-12         |
| Leave room around controls    | Apple suggests about 12 pt with an edge and 24 pt without. On touch we use 12 | R-GAP-15              |

### Typography

Read: [Typography](https://developer.apple.com/design/human-interface-guidelines/typography).

| Rule taken                               | Number or example                                                                                                   | Became               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Named styles from large title to caption | 11 styles on iOS, 34/41 to 11/13. We keep 9, sized near macOS, 32/38 to 11/14                                       | R-TEXT-1 to R-TEXT-9 |
| Tracking depends on size                 | SF is tighter as it grows to 17 pt, then changes face. Allo has one face, so it keeps tightening, to -0.012em at 32 | R-TEXT-1             |
| Smallest sizes                           | 11 pt on iOS, 10 on macOS. Ours is 11                                                                               | R-TEXT-9             |
| Text enlarges to 200%                    | A 14 px row label at 28 px is not cut off                                                                           | R-TEXT-14            |

### Color and dark mode

Read: [Color](https://developer.apple.com/design/human-interface-guidelines/color), [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode).

| Rule taken                                           | Number or example                              | Became    |
| ---------------------------------------------------- | ---------------------------------------------- | --------- |
| Colors are named by purpose and chosen for each mode | Error is `#b1282b` in light, `#e8ada7` in dark | R-TONE-11 |
| Dark has base and raised grounds                     | `#1e1818`, then `#2a2424`                      | R-ELEV-6  |
| Color goes behind symbols, sparingly                 | 1 red icon in a failed row                     | R-TONE-10 |

### Accessibility

Read: [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility).

| Rule taken                 | Number or example                                                   | Became                    |
| -------------------------- | ------------------------------------------------------------------- | ------------------------- |
| Contrast                   | 4.5:1 up to 17 pt, 3:1 from 18 pt or bold. We use 4.5 at every size | R-TONE-1 to R-TONE-3      |
| Targets                    | 44 pt on iOS, 28 on macOS                                           | R-MEASURE-1, R-MEASURE-12 |
| Not by color alone         | A red dot with "Failed"                                             | R-TONE-9                  |
| Test the settings together | High contrast with reduced transparency, in both modes              | R-TONE-12                 |

### Materials

Read: [Materials](https://developer.apple.com/design/human-interface-guidelines/materials).

| Rule taken                                        | Number or example                                         | Became                       |
| ------------------------------------------------- | --------------------------------------------------------- | ---------------------------- |
| Glass is for the layer of controls and navigation | 4 blurred surfaces at most, never cards                   | R-MATERIAL-10, R-MATERIAL-15 |
| Thicker for more text, thinner for more context   | 92% for a dialog, 60% for a label on one large picture    | R-MATERIAL-1 to R-MATERIAL-4 |
| Text on a material is more vivid                  | 50% own color, 50% default                                | R-MATERIAL-5                 |
| No glass on glass                                 | A menu, a tooltip or a confirmation from a sheet is solid | R-MATERIAL-9                 |
| A soft scroll edge instead of a solid bar         | 16 px fade                                                | R-MATERIAL-12                |

### Motion

Read: [Motion](https://developer.apple.com/design/human-interface-guidelines/motion).

| Rule taken                                     | Number or example             | Became        |
| ---------------------------------------------- | ----------------------------- | ------------- |
| Brief, and it never makes people wait          | Input works at 0 ms           | R-INTERRUPT-5 |
| Things leave the way they came                 | Same origin, back to 0.9      | R-GROW-8      |
| Reduced motion means fades, no depth or bounce | 90 ms cross-fade              | R-CALM-1      |
| Blur doesn't animate with motion reduced       | We never animate it: 0 frames | R-MATERIAL-11 |

### Focus, selection and tvOS

Read: [Focus and selection](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection), [Designing for tvOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-tvos), [Images](https://developer.apple.com/design/human-interface-guidelines/images).

A TV poster grows by 9 to 14% because it is seen from across a room. At a desk 2% reads as the same gesture, so we took the behavior and not the size.

| Rule taken                                 | Number or example                                                 | Became           |
| ------------------------------------------ | ----------------------------------------------------------------- | ---------------- |
| The focused item lifts                     | Scale 1.015. No light and no travel                               | R-LIFT-1, R-TV-3 |
| The others step back                       | Opacity 0.92 and scale 0.99, or scale alone in high contrast      | R-NEIGHBOR-1     |
| Pictures are layers that shift a little    | Not with a mouse. A picture sits still                            | R-TV-4, R-TV-6   |
| Leave room so a lifted item covers nothing | 40 pt between tiles on TV, 16 px at a desk                        | R-LIFT-12        |
| A ring for fields, a highlight for lists   | 2 px ring, 7% wash                                                | R-LIFT-6, R-TV-9 |
| Never move focus without the person        | Only when the focused row is removed, by the person or the server | R-TV-7           |

### Pointing devices

Read: [Pointing devices](https://developer.apple.com/design/human-interface-guidelines/pointing-devices).

| Rule taken                                        | Number or example                                                     | Became                            |
| ------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------- |
| Lift means scale and shadow together              | A card and a tile change both, a control and a row only change ground | R-LIFT-1, R-TV-3                  |
| Hit areas touch, so the highlight doesn't flicker | One item always has it, and it changes at once                        | R-NEIGHBOR-5, R-LIFT-14, R-LIFT-8 |

### Lists, boxes and collections

Read: [Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables), [Boxes](https://developer.apple.com/design/human-interface-guidelines/boxes), [Collections](https://developer.apple.com/design/human-interface-guidelines/collections).

| Rule taken                                | Number or example                    | Became                   |
| ----------------------------------------- | ------------------------------------ | ------------------------ |
| Grouped style with header and footer      | Header 8 px above, footer 8 px below | R-GROUPED-1, R-GROUPED-6 |
| A chevron navigates, a check mark selects | 1 check mark in a group of choices   | R-GROUPED-7              |
| No box inside a box                       | 0 cards inside a card                | R-ELEV-7                 |
| Insert, delete and reorder are animated   | `glide`, then `pop` after 50 ms      | R-MOVE-3 to R-MOVE-5     |
| Shorten long names in the middle          | `build-7f3…c91`                      | R-TEXT-15                |

### Buttons, menus and popovers

Read: [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [Menus](https://developer.apple.com/design/human-interface-guidelines/menus), [Popovers](https://developer.apple.com/design/human-interface-guidelines/popovers), [Toggles](https://developer.apple.com/design/human-interface-guidelines/toggles).

| Rule taken                                             | Number or example                  | Became              |
| ------------------------------------------------------ | ---------------------------------- | ------------------- |
| Every button has a pressed state                       | 0.96, seen in 91 ms                | R-LIFT-3, R-PRESS-2 |
| One popover at a time, and its size change is animated | `glide` between steps              | R-GROW-11           |
| On a small screen a popover becomes a sheet            | Below 768 px, from the bottom edge | R-GROW-14           |
| Buttons in a group share a height                      | Style marks the main one, all 32   | R-SIZE-3            |

### Sheets, sidebars and toolbars

Read: [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars), [Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars).

| Rule taken                                        | Number or example                                                                                                   | Became                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| One sheet at a time                               | Of dialogs, sheets and popovers, only a confirmation goes over it. Menus and tooltips still open from it, all solid | R-GROW-11                 |
| The sidebar floats over content and can be hidden | 256 open, 52 collapsed                                                                                              | R-MEASURE-5, R-MATERIAL-4 |
| The toolbar holds few things                      | 32 px controls in 48                                                                                                | R-MEASURE-6               |

### Charts

Read: [Charts](https://developer.apple.com/design/human-interface-guidelines/charts), [Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data).

| Rule taken                                | Number or example             | Became     |
| ----------------------------------------- | ----------------------------- | ---------- |
| Bars start at 0, on familiar steps        | 0, 25, 50                     | R-CHART-6  |
| The whole plot is the target              | Nearest point, one tooltip    | R-CHART-9  |
| Say the main point in words               | "Memory 412 MB, limit 512 MB" | R-CHART-13 |
| Line the chart up with the text around it | 12 px                         | R-CHART-14 |

### Writing

Read: [Writing](https://developer.apple.com/design/human-interface-guidelines/writing).

| Rule taken                      | Number or example      | Became    |
| ------------------------------- | ---------------------- | --------- |
| Say what to do next in an error | "Choose another port." | R-COPY-4  |
| Leave out words that don't help | 0 subtitles by default | R-COPY-12 |
| Empty screens help people start | "Create app"           | R-COPY-6  |

## Vercel

### Web interface guidelines

Read: [Guidelines](https://vercel.com/design/guidelines), [our note](docs/research/vercel-web-interface-guidelines.md).

Left out: Title Case, `&` for "and", and APCA, since the AA targets are in WCAG ratios.

| Rule taken                                          | Number or example                | Became                  |
| --------------------------------------------------- | -------------------------------- | ----------------------- |
| Motion can be interrupted and starts at the trigger | Tested at 30% and 70%            | R-INTERRUPT-1, R-GROW-1 |
| Never `transition: all`                             | `transform, opacity`             | R-INTERRUPT-9           |
| Nested corners are concentric                       | 28 - 20 = 8                      | R-CURVE-10              |
| Two shadows and a see-through edge                  | Level 2 has 2 shadows and 1 edge | R-ELEV-3                |
| Align by eye                                        | Up to 1 px                       | R-OPTICAL-1             |
| Targets of 24, or 44 on phones, and 16 px fields    | Padded out invisibly             | R-MEASURE-12, R-TEXT-13 |
| The first tooltip waits, the next doesn't           | 500 ms, then 0                   | R-NEIGHBOR-7            |
| Hover and focus have more contrast than rest        | 7% wash, 11% on press            | R-MATERIAL-8            |
| Sticky bars never cover focus                       | 64 px scroll margin              | R-TV-8                  |
| A space before the unit                             | "10 MB"                          | R-COPY-9                |

### Geist

Read: [Geist](https://vercel.com/geist), [our note](docs/research/vercel-geist.md).

| Rule taken                              | Number or example | Became                 |
| --------------------------------------- | ----------------- | ---------------------- |
| A type style sets everything at once    | 14/20, 0, 450     | R-TEXT-6               |
| Radius grows with the surface           | 20, 24, 28, 36    | R-CURVE-1 to R-CURVE-9 |
| The title names the action and the item | "Delete blog-api" | R-COPY-3               |

## The eleven sites

### uiarc.dev

Read: [UI Arc](https://uiarc.dev), [our note](docs/research/uiarc.md).

| Rule taken                                  | Number or example                               | Became             |
| ------------------------------------------- | ----------------------------------------------- | ------------------ |
| Stagger is short and capped                 | Theirs is 35 ms under 400. Ours is 30 under 150 | R-STAGGER-1        |
| Nested corners have a floor                 | 6, as theirs                                    | R-CURVE-10         |
| Gaps grow outward                           | 16, 24, then 32 to 48                           | R-GAP-4            |
| Icon sizes and stroke                       | 12 to 28 with the text, stroke 2 to 2.5         | R-MEASURE-11       |
| What an overlay hangs on answers with color | 11% wash                                        | R-PRESS-3          |
| Docs in three columns, in one order         | 256, 768, 208                                   | R-PAGE-1, R-PAGE-5 |

### transitions.dev

Read: [Transitions.dev](https://transitions.dev), [our note](docs/research/transitions-dev.md).

| Rule taken                          | Number or example                                 | Became         |
| ----------------------------------- | ------------------------------------------------- | -------------- |
| Closing is much faster than opening | Theirs is 250 and 150 ms. Ours is response x 0.65 | R-SPRING-12    |
| Avatars part around the hovered one | Up 4 px, falling off by about half each           | R-NEIGHBOR-6   |
| Tilt has a perspective and a light  | We use neither                                    | R-TV-3, R-TV-4 |
| Swapped content moves a little      | Ours stays in place and keeps their 3 px blur     | R-MOVE-7       |
| Demos replay                        | Replay in the stage bar                           | R-PAGE-4       |

### beui.dev

Read: [beUI](https://beui.dev), [our note](docs/research/beui.md).

| Rule taken                             | Number or example                     | Became       |
| -------------------------------------- | ------------------------------------- | ------------ |
| A shape changes first, the label after | Width on `bounce`, label fades 110 ms | R-SHARED-7   |
| New content rises 8 px                 | Only when the layout changes too      | R-MORPH-3    |
| Tooltips in a group share one surface  | Glides within 300 ms                  | R-NEIGHBOR-7 |

### boardui.com

Read: [Board UI](https://www.boardui.com), [our note](docs/research/boardui.md).

| Rule taken                                   | Number or example                          | Became               |
| -------------------------------------------- | ------------------------------------------ | -------------------- |
| One text style, one token                    | Size, line, tracking, weight               | R-TEXT-1 to R-TEXT-9 |
| Icon size follows control size               | 16 in 32, 20 in 40                         | R-MEASURE-11         |
| Smallest text gets a little tracking         | Theirs is 0.2 px at 11, ours 0, as on main | R-TEXT-9             |
| Token pages show light and dark side by side | 2 columns of values                        | R-DOCS-4             |

### bencho.dev

Read: [Bencho](https://bencho.dev), [our note](docs/research/bencho.md).

| Rule taken                         | Number or example                          | Became      |
| ---------------------------------- | ------------------------------------------ | ----------- |
| A state change keeps the width     | A chip swaps plus for tick in the same box | R-MOVE-9    |
| The stage's controls are the props | Up to 6                                    | R-PAGE-4    |
| Slow in, fast out                  | Exits have no stagger                      | R-STAGGER-4 |

### libraries.dev

Read: [Libraries.dev](https://libraries.dev), [our note](docs/research/libraries-dev.md).

| Rule taken                         | Number or example          | Became    |
| ---------------------------------- | -------------------------- | --------- |
| One moving thing at a time         | 1 preview in view          | R-PAGE-10 |
| Loops stop off screen              | 0 running out of view      | R-PAGE-10 |
| The snippet shows what was changed | Props now set on the stage | R-PAGE-7  |

### evilcharts.com

Read: [Evil Charts](https://evilcharts.com), [our note](docs/research/evilcharts.md).

Left out: the 1 s line that draws itself (R-CHART-11), glow and patterns.

| Rule taken                           | Number or example            | Became       |
| ------------------------------------ | ---------------------------- | ------------ |
| One series stands out, the rest fade | 30% in 140 ms, theirs is 200 | R-NEIGHBOR-8 |
| A tooltip is open in the docs        | 1 at rest                    | R-PAGE-8     |
| Series have a fixed name and color   | CPU stays blue               | R-CHART-3    |

### affectui.com

Read: [AffectUI](https://www.affectui.com), [our note](docs/research/affectui.md).

| Rule taken                    | Number or example      | Became                   |
| ----------------------------- | ---------------------- | ------------------------ |
| List items rise a little      | 4 px, 30 ms apart      | R-STAGGER-1, R-STAGGER-2 |
| Tooltip delay and grace       | 500 ms and 300 ms      | R-NEIGHBOR-7             |
| At most one eye-catching move | 1 `bouncy` on a screen | R-SPRING-10              |

### kobra.systems

Read: [Kobra](https://kobra.systems), [our note](docs/research/kobra-systems.md).

| Rule taken                             | Number or example             | Became             |
| -------------------------------------- | ----------------------------- | ------------------ |
| The edge is a hairline at about 10%    | None                          | R-MATERIAL-2       |
| A large surface presses less           | 0.98                          | R-LIFT-1           |
| Small text, few sizes                  | 14 and 13 do most of the work | R-TEXT-6, R-TEXT-7 |
| A busy button keeps its word and focus | "Save" with a spinner         | R-LOAD-5           |

### itsbatu.com/skills/ux-writing

Read: [UX writing](https://itsbatu.com/skills/ux-writing), [our note](docs/research/itsbatu-ux-writing.md).

| Rule taken                   | Number or example                                                                       | Became               |
| ---------------------------- | --------------------------------------------------------------------------------------- | -------------------- |
| Limits for each kind of text | Button 24, title 48, toast 64, tooltip 80, error 140 characters, without inserted names | R-COPY-2 to R-COPY-7 |
| Short sentences              | Under 20 words                                                                          | R-COPY-8             |
| Room for translation         | 35% longer                                                                              | R-WRITE-7            |
| Undo stays long enough       | 5 s or more                                                                             | R-TOAST-2            |

### uistacks.dev

Read: [UI Stacks](https://uistacks.dev), [our note](docs/research/uistacks.md).

| Rule taken                               | Number or example                          | Became    |
| ---------------------------------------- | ------------------------------------------ | --------- |
| Good fit and poor fit                    | 2 to 4 lines each                          | R-PAGE-6  |
| Keys in a table                          | Key, then what it does: 2 columns          | R-DOCS-2  |
| A stage bar with width, theme and replay | 4 switches                                 | R-PAGE-4  |
| Undo waits while hovered or focused      | 5 s, and the timer stops under the pointer | R-TOAST-2 |

## Composition research

[research/design-systems.md](research/design-systems.md) measured Linear, Vercel, GitHub, Stripe, Atlassian, Carbon, Railway, Render, Fly.io, Coolify and Apple's own apps, and counted what people praise and complain about.

| What it found                                           | Evidence                                                              | Our rule                     |
| ------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------- |
| 12 columns and 16 between                               | Atlassian. 1344 is our widest page                                    | R-COMPOSE-1, R-COMPOSE-2     |
| Whitespace before data is the top complaint             | 38 against 2 on Hacker News                                           | R-COMPOSE-5                  |
| A screen that works has one thing that is clearly first | Railway usage, Stocks, App Store Connect                              | R-COMPOSE-7                  |
| Value over label, unit smaller                          | Apple's charting guidance, Coolify (20 over 11)                       | R-COMPOSE-9, R-COMPOSE-10    |
| Lists in one container, cards for unlike units          | GitHub, Linear. "Cards in cards", 9 against 4                         | R-COMPOSE-16 to R-COMPOSE-19 |
| Shapes answer a question each                           | Vercel, Coolify, Railway. Orchard's Nodes page: 34 numbers, 14 meters | R-COMPOSE-20 to R-COMPOSE-26 |
| Compact lowers rows, not type                           | Carbon. No measured product shrinks type to fit more                  | R-COMPOSE-27 to R-COMPOSE-30 |

## Emil Kowalski's skills

Read at commit `3ee2f06` of [emilkowalski/skills](https://github.com/emilkowalski/skills), MIT. The longer note is [emil-skills.md](docs/research/emil-skills.md).

### apple-design

Read: [apple-design](https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md).

| Rule taken                                | Number or example                                                                                                                                                                                                                       | Became                    |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Springs are named by response and damping | Damping 1 unless there was momentum. We allow 0.86 to 0.92 for most moves, at most 0.5% over, `pop` at 0.78 and `bounce` at 0.8 for small things and shape changes, at most 2% over, and `bouncy` at 0.6 for a one-off celebration only | R-SPRING-1 to R-SPRING-11 |
| A throw keeps its speed                   | The spring starts at the release speed                                                                                                                                                                                                  | R-INTERRUPT-3             |
| Drag starts late and resists at the end   | 10 px, 0.55                                                                                                                                                                                                                             | R-INTERRUPT-7             |
| Answer on pointer down                    | 91 ms                                                                                                                                                                                                                                   | R-PRESS-2                 |

### emil-design-eng

Read: [emil-design-eng](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md).

Two differences. The skill leaves modals centered, and ours grow from their trigger (R-GROW-4). The skill doesn't animate keyboard actions, and ours move without making anyone wait (R-INTERRUPT-6).

| Rule taken                          | Number or example                                                    | Became                 |
| ----------------------------------- | -------------------------------------------------------------------- | ---------------------- |
| Press is a small scale              | Theirs is 0.97 in a range of 0.95 to 0.98. Ours is 0.96 for controls | R-LIFT-3               |
| Never from scale 0                  | Overlays from 0.9, elements from 0.96                                | R-MOVE-1, R-GROW-1     |
| Transitions, with `@starting-style` | Starts again from the current value                                  | R-INTERRUPT-2          |
| Hover only with a mouse             | `(hover: hover) and (pointer: fine)`                                 | R-LIFT-9               |
| Under 300 ms for the interface      | Menus are seen in 136, sheets in 230                                 | R-SPRING-4, R-SPRING-9 |

### choreograph

Read: [choreograph](https://github.com/emilkowalski/skills/blob/main/skills/choreograph/SKILL.md).

| Rule taken                             | Number or example                  | Became             |
| -------------------------------------- | ---------------------------------- | ------------------ |
| One lead, and the rest support it      | At most 3 shared parts travel      | R-SHARED-8         |
| Parts overlap in time                  | The row starts 50 ms after its gap | R-MOVE-3           |
| Stagger has a total                    | 30 ms x 5 = 150                    | R-STAGGER-1        |
| What leaves gives up its space at once | The gap closes 50 ms later         | R-MOVE-2, R-MOVE-4 |

### improve-animations

Read: [improve-animations](https://github.com/emilkowalski/skills/blob/main/skills/improve-animations/SKILL.md).

| Rule taken                      | Number or example        | Became        |
| ------------------------------- | ------------------------ | ------------- |
| Interrupt it to test it         | 30%, 70%, 5 times in 1 s | R-INTERRUPT-1 |
| A closing thing takes no clicks | From frame 1             | R-INTERRUPT-5 |
| Size changes are the exception  | 1 container at a time    | R-MOVE-6      |
| Keyframes don't belong on state | 3 loops only             | R-INTERRUPT-4 |

### animation-vocabulary

Read: [animation-vocabulary](https://github.com/emilkowalski/skills/blob/main/skills/animation-vocabulary/SKILL.md).

| Rule taken                   | Number or example                                                                                 | Became      |
| ---------------------------- | ------------------------------------------------------------------------------------------------- | ----------- |
| One word for each effect     | Lift, press, stagger, shared element, cross-fade, morph, parallax are used here in one sense each | R-SPRING-16 |
| Origin is part of the effect | The trigger's nearest edge                                                                        | R-GROW-1    |

### gestures

Read: [gestures](https://github.com/emilkowalski/skills/blob/main/skills/gestures/SKILL.md).

| Rule taken                            | Number or example                                                                                 | Became        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------- |
| Dismiss by distance or speed          | 500 px/s toward the edge closes, the same the other way keeps it open, and 40% decides below that | R-INTERRUPT-8 |
| A pause before letting go is no throw | 50 ms                                                                                             | R-INTERRUPT-8 |
| Resistance past the edge              | Theirs is about 0.2, we use Apple's 0.55                                                          | R-INTERRUPT-7 |

### fix-layout-shift

Read: [fix-layout-shift](https://github.com/emilkowalski/skills/blob/main/skills/fix-layout-shift/SKILL.md).

| Rule taken                        | Number or example                                                 | Became    |
| --------------------------------- | ----------------------------------------------------------------- | --------- |
| Reserve the space                 | Width and height on pictures, fixed columns. Live lists are apart | R-STATE-1 |
| A skeleton is as tall as the line | 20 px box for 14/20 text                                          | R-STATE-2 |
| Keep old rows while loading       | 0 empty flashes when sorting                                      | R-STATE-3 |

### break-ui

Read: [break-ui](https://github.com/emilkowalski/skills/blob/main/skills/break-ui/SKILL.md).

| Rule taken            | Number or example                                                           | Became    |
| --------------------- | --------------------------------------------------------------------------- | --------- |
| Use the worst names   | "Jo", a 64 character email, 1,284 members, Japanese, Arabic and emoji names | R-STATE-4 |
| Use the worst moments | 3 s delay, failure, double submit                                           | R-STATE-5 |

### ui-research

Read: [ui-research](https://github.com/emilkowalski/skills/blob/main/skills/ui-research/SKILL.md).

| Rule taken                      | Number or example                                                  | Became                |
| ------------------------------- | ------------------------------------------------------------------ | --------------------- |
| Measure, and say how it's known | Tints and springs here are computed, and guesses are marked "ours" | R-MATERIAL-14, R-TV-4 |
| End with one answer             | 1 gap for each relationship                                        | R-GAP-3               |

### ui-cheatsheet.md

Read: [ui-cheatsheet.md](https://github.com/emilkowalski/skills/blob/main/ui-cheatsheet.md).

| Rule taken           | Number or example                                                  | Became      |
| -------------------- | ------------------------------------------------------------------ | ----------- |
| Dates after a week   | "20 Dec 2026"                                                      | R-COPY-11   |
| Tabular numbers      | 9.80 over 12.40                                                    | R-OPTICAL-5 |
| Tight large headings | Theirs is -0.02em, ours -0.012em at 32, on top of the optical size | R-TEXT-1    |
| Line length          | 65ch                                                               | R-MEASURE-9 |
| Real plurals         | "1 member"                                                         | R-COPY-10   |

### performance-cheatsheet.md

Read: [performance-cheatsheet.md](https://github.com/emilkowalski/skills/blob/main/performance-cheatsheet.md).

| Rule taken                          | Number or example                          | Became        |
| ----------------------------------- | ------------------------------------------ | ------------- |
| Move only `transform` and `opacity` | One container may change size              | R-MOVE-6      |
| Keep animated blur small            | Theirs is under 20 px. Ours never animates | R-MATERIAL-11 |
| Name the properties that move       | `transform, opacity`                       | R-INTERRUPT-9 |
| Draw only the rows in view          | From 200 rows                              | R-STATE-6     |
