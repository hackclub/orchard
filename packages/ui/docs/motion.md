# Motion

The rules are in [DESIGN.md](../DESIGN.md#1-animation) and [rules.md](rules.md#motion). This page lists the curves, the kit, and where each piece goes. Every component uses the kit. Don't write a second version of a piece it has.

## Curves

Each curve is a spring: its response in seconds, and its damping, where 1 has no overshoot. In CSS a curve is `var(--spring-snap)` with `var(--spring-snap-duration)`, and its exit is `var(--spring-snap-exit)` with `var(--spring-snap-exit-duration)`. An exit has 0.65 of the response and no bounce. Fades use `--fade-in`, `--fade-out`, `--fade-long` and `--fade-color` with `--curve-out` or `--curve-in`.

| Name        | Response | Damping | Use for                                                       |
| ----------- | -------- | ------- | ------------------------------------------------------------- |
| `press`     | 0.12     | 1       | Press down and release                                        |
| `settle`    | 0.17     | 1       | Collapsing, removing, closing a gap                           |
| `track`     | 0.18     | 1       | A slider thumb under a held key                               |
| `snap`      | 0.22     | 0.88    | Menus, popovers, selects, tooltips, the command palette       |
| `pop`       | 0.24     | 0.78    | Small things that appear: rows, badges, check marks           |
| `glide`     | 0.28     | 0.92    | Position and size: indicators, reorder, height, shared parts  |
| `lift`      | 0.3      | 0.86    | Keyboard focus lift. Hover has no spring                      |
| `morph`     | 0.3      | 1       | Content that changes while the layout stays. Never overshoots |
| `bounce`    | 0.3      | 0.8     | Layout that changes: toasts, a button into a field            |
| `sheet`     | 0.36     | 0.9     | Dialogs and sheets                                            |
| `bouncy`    | 0.32     | 0.6     | A one-off celebration, never state                            |
| `cinematic` | 0.7      | 0.86    | A full-screen move seen once                                  |

## The kit

Everything is exported from `@orchardlabs/ui` and from `@orchardlabs/ui/motion`. A piece is used with `{@attach}`, except `arrive`, `depart` and `reveal`, which are Svelte transitions, and `carryShared`, which is a navigation callback. The CSS is in `src/motion/interaction.css` and comes with `tokens.css`.

| Piece         | When to use it                                                                                             | Usage                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `lift`        | A surface that is one target: `control`, `text`, `row`, `tile` or `card`. Hover and keyboard focus lift it | `<a href={app.href} {@attach lift('card')}>`                                   |
| `press`       | Something that is pressed but does not lift. `tint` is for what opens an overlay, and for menu rows        | `<button {@attach press('control')}>`                                          |
| `group`       | 2 to 12 cards or tiles: `dim` steps the others back from the one in use                                    | `<ul {@attach group('dim')}>`                                                  |
| `group`       | A sidebar, tab bar, segmented control or toolbar: `plate` puts one highlight on the row in use             | `<nav {@attach group('plate', { rows: 'a' })}>`                                |
| `group`       | A stack of avatars: `part` moves the neighbors aside                                                       | `<ul {@attach group('part')}>`                                                 |
| `grow`        | A menu, popover, tooltip, dialog or sheet: it starts at what opened it and goes back there                 | `{@attach grow({ open: () => open, trigger: () => button, kind: 'popover' })}` |
| `arrive`      | A row or card added to a keyed list                                                                        | `<li in:arrive out:depart>`                                                    |
| `depart`      | A row or card removed from a keyed list. It gives up its space at once                                     | `<li in:arrive out:depart>`                                                    |
| `reflow`      | The list itself: siblings move to their new places when one arrives, leaves or changes order               | `<ul {@attach reflow()}>`                                                      |
| `stagger`     | A group that arrives as one scene, once on a screen                                                        | `<ul {@attach stagger()}>`                                                     |
| `resize`      | The one container whose size follows its content                                                           | `<div {@attach resize()}>`                                                     |
| `morph`       | One place whose content changes: old and new cross-fade, and the size settles                              | `<span {@attach morph(() => status)}>`                                         |
| `indicator`   | The mark of the selected item in a segmented control, tab bar or sidebar. It goes to the new one           | `<span class="mark" {@attach indicator(() => items[value])}></span>`           |
| `reveal`      | One line that opens in place, such as a validation error                                                   | `<p transition:reveal>`                                                        |
| `shared`      | The same thing in two views: it travels from one to the other                                              | `<img {@attach shared(`icon-${app.id}`)}>`                                     |
| `carryShared` | Once in the layout, so `shared` parts travel and the page cross-fades                                      | `onNavigate(carryShared)`                                                      |

How each piece behaves:

- `lift` takes its scale, rise, shadow and press from its kind. A card or tile never grows more than 4 px on a side. The ring comes with it on `:focus-visible`. The element needs a corner radius and must not clip: the lifted shadow is drawn on `::after`, and `::before` holds the wash and keeps the hit area still. Clip an inner element instead.
- Hover ends when the pointer leaves: 140 ms in on `--hover-in`, 120 ms out on `--hover-out`, no spring and no delay. Nothing follows the pointer. Use the same two tokens for a hover style of your own, inside `@media (hover: hover) and (pointer: fine)`.
- `press` on its own brings the ring and a wash on `:focus-visible`. It is part of `lift`: add `press('tint')` to a lifted element that opens an overlay. A `tint` trigger with `aria-expanded="true"` keeps a wash while its overlay is open.
- `group('dim')` waits 80 ms before it dims, so a passing pointer changes nothing, and comes back at once. `{ media: true }` is for tiles without text. A group of more than 12 dims nothing. An `li` is a wrapper: the element inside it is the one in use. A disabled element, alone or inside its `li`, never dims and never makes the others dim.
- `group('plate')` draws the highlight, so rows keep a clear background. `rows` is a selector for the rows when they are not the direct children. It measures in the group's own pixels, so it fits inside a panel that is still growing. The highlight jumps to the row in use and leaves with the pointer.
- `grow` reads `kind` for its spring and origin. `menu`, `popover` and `tooltip` open on `snap`, `dialog` and `sheet` on `sheet`. The origin is the trigger's center for `popover`, `dialog` and `sheet`, and its nearest edge or corner for `menu` and `tooltip`. Without a trigger, or with one that is gone or off screen, it uses its own center. `edge` slides the panel in from that edge instead, on `sheet` whatever its kind: pass `bottom` for a sheet, and for a popover, below 768 px. `onclosed` runs when it has left, which is when to call `hidePopover()` or `close()`.
- `depart` takes the row out of the flow, `reflow` closes the gap 50 ms later, and a new row arrives 50 ms after its gap opens. Both start from the opacity and scale the row has, so a row removed while it arrives, or brought back while it leaves, turns around where it is. A row removed, put back and removed again is taken out of the flow each time. Rows removed in one update each stay where they were drawn. Put `resize` on the same list when something sits below it.
- `resize` animates height: on `morph` when only the content changes, on `glide` when something is added and on `settle` when something is removed. `{ change: 'content' }` or `{ change: 'layout' }` says which when it can't tell. It follows its own height too, so a disclosure body can switch between `height: 0` and `auto` in CSS and stay in the page, `inert` while closed. When a row leaves with `depart` it waits the same 50 ms and closes on `settle`, in step with `reflow`, so the last row is never cut off. `{ axis: 'both' }` adds width for a panel that fits its content. A change of the window is never animated.
- `shared` parts travel on a spring that can be turned around mid-way. At most 3 travel at once. If one end is missing or off screen, the page only cross-fades. `carryShared` cross-fades the page body alone, in 110 ms: `main`, or the element `{ page }` returns. Pass the smallest element that changes, `onNavigate((navigation) => carryShared(navigation, { page: () => list }))`: a very tall page is slow for the browser to draw twice. The fade is cut to the part of that element nothing covers, so the sidebar and a sticky top bar stay as they are. It is a view transition where the browser has `view-transition-class`, and a fade of the new page where it doesn't. At most 24 parts on screen are carried as layers, one per key, and a part that stays mounted keeps its own layer so it does not dip. If the page is fully covered, say by a dialog, the fade is not cut. Text inside the page body is redrawn a little softer for those 110 ms.
- To animate a property of your own on a kit element, name it in `--motion-also`, as in `--motion-also: background-color var(--fade-color) var(--curve-out)`.
- `indicator` goes on an empty, absolutely placed element inside a positioned track, and draws nothing itself. It has `data-on` while an item is selected. `{ stick: true }` is for a list that scrolls or folds, where the mark must stay on its row. `{ exact: true }` keeps the fractions of a pixel, for a track whose items don't start on whole pixels. With reduced motion it jumps and fades in.
- `reveal` is for a single line. A keyed list uses `arrive`, `depart` and `reflow`.

For a component of your own that these don't cover: `drive` runs a spring you can turn around, `springTiming` and `springProgress` give a spring to `animate` or a Svelte transition, `motionLevel` says `full`, `reduced` or `off`, `pace` slows a long move, `freezePage` holds the page still, and `growOrigin`, `liftScale`, `dims` and `staggerDelay` are the numbers behind the pieces above.

Everything can be interrupted: a state change is a CSS transition that starts from the current value, and what travels is a spring that keeps its speed.

With `motion-reduce`, `motion-off` or `prefers-reduced-motion`, `--motion-move` is 0: nothing scales, moves or glides. Hover, focus and press still answer with the shadow, the ring and a wash, neighbors still dim, and what arrives or leaves fades.

The interaction tokens are generated with the curves, from `src/tokens/springs.ts`: `--lift-scale-*`, `--lift-rise-*`, `--lift-shadow-*`, `--press-scale-*`, `--hover-in`, `--hover-out`, `--neighbor-dim`, `--neighbor-scale`, `--neighbor-shift`, `--neighbor-grace`, `--stagger-step`, `--stagger-cap`, `--grow-start` and `--arrive-start`.

## What moves

| Interaction                                                | Motion                                                                                    |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Menu, dropdown, popover, search picker, combobox           | `grow` on `snap`, from 0.9 at its trigger, and back to it                                 |
| Dialog, sheet                                              | `grow` on `sheet`, from 0.9 at what opened it. Below 768 px a sheet rises from the bottom |
| Highlight inside an open menu or listbox                   | instant, it follows pointer and keys and a spring would trail them                        |
| Selection moving (segmented control, tabs)                 | the indicator moves on `glide` to the new item, labels recolour                           |
| Content swap (tab panel, segmented content, source switch) | old and new crossfade in place with a 3 px blur, a changed size settles on `morph`        |
| Hover on a card, tile, row or control                      | `lift`: scale, rise and shadow by kind, 140 ms in and 120 ms out, no spring               |
| Keyboard focus on a card, tile, row or control             | the ring at once, then the same `lift` on the `lift` spring                               |
| Other cards in a small group                               | `group('dim')` steps them back to 0.99 and 92%, after 80ms                                |
| Hover highlight in a sidebar, tab bar or toolbar           | `group('plate')` marks the row in use, with no travel                                     |
| Row the user adds (env var, port, volume, member)          | space opens on `glide`, content arrives on `pop` 50ms behind it                           |
| Row the user removes                                       | content leaves on `pop`'s exit, space closes on `settle` 50ms behind it                   |
| Rows change order                                          | each row moves from its old place on `glide`                                              |
| The same thing on two pages                                | `shared` carries it on `glide`, the page cross-fades                                      |
| Disclosure, collapsible section                            | height on `glide`, chevron rotates on `snap`, collapsed body is inert                     |
| Card or panel resizing after a user action                 | `resize`: height on `morph` or `glide`, clipped                                           |
| Validation error                                           | text instant; its line opens and closes like a row; hint to error swaps in place          |
| Press on buttons, segments, steppers, checkboxes, cards    | `press` scale: 0.96 controls, 0.98 rows, 0.99 cards                                       |
| Press on popover triggers, disclosure summary, menu rows   | tint only. The popover measures its trigger, and menu rows close on release               |
| Switch, checkbox, radio                                    | the thumb moves on `glide`, the mark appears on `pop`                                     |
| Toast, `Notifier`, `LiveIsland`                            | `bounce` for the shape, `morph` for the content inside it                                 |
| Progress, capacity and phase bars                          | the fill grows on `glide`; with no value yet, a dimmed segment travels                    |
| Counts, percentages and elapsed time that update           | `NumberRoll`: only the digits that changed cross-fade in place                            |
| Status, build steps, pods, rows arriving from the cluster  | as if the person did it, but only while nobody is on that list. Logs are instant          |
| Typing: filtering a list, search results, live validation  | instant. Rows never stagger per keystroke and the panel resizes without a spring          |
| Focus ring                                                 | instant                                                                                   |
| Repeated input (stepper clicks, arrow keys through tabs)   | the value is instant, only the indicator moves                                            |
| Spinner in a trigger or button                             | instant swap with the chevron or label                                                    |
| Skeleton to content                                        | the skeleton fades in late so fast loads never show it, and cross-fades to the content    |
| First render of anything                                   | still; only a group that arrives as a scene uses `stagger`                                |
