# Motion

The rules are in [DESIGN.md](../DESIGN.md#1-animation) and [rules.md](rules.md#motion). This page lists the curves, the kit, and where each piece goes. New work uses the kit. The components that shipped before it still carry their own motion and move over one at a time.

## Curves

Each curve is a spring: its response in seconds, and its damping, where 1 has no overshoot. In CSS a curve is `var(--spring-snap)` with `var(--spring-snap-duration)`, and its exit is `var(--spring-snap-exit)` with `var(--spring-snap-exit-duration)`. An exit has 0.65 of the response and no bounce. Fades use `--fade-in`, `--fade-out`, `--fade-long` and `--fade-color` with `--curve-out` or `--curve-in`.

| Name        | Response | Damping | Use for                                                       |
| ----------- | -------- | ------- | ------------------------------------------------------------- |
| `press`     | 0.12     | 1       | Press down and release                                        |
| `settle`    | 0.17     | 1       | Collapsing, removing, closing a gap                           |
| `track`     | 0.18     | 1       | Parallax and highlights that follow the pointer               |
| `snap`      | 0.22     | 0.88    | Menus, popovers, selects, tooltips, the command palette       |
| `pop`       | 0.24     | 0.78    | Small things that appear: rows, badges, check marks           |
| `glide`     | 0.28     | 0.92    | Position and size: indicators, reorder, height, shared parts  |
| `lift`      | 0.3      | 0.86    | Hover and focus lift, and the neighbors' answer               |
| `morph`     | 0.3      | 1       | Content that changes while the layout stays. Never overshoots |
| `bounce`    | 0.3      | 0.8     | Layout that changes: toasts, a button into a field            |
| `sheet`     | 0.36     | 0.9     | Dialogs and sheets                                            |
| `bouncy`    | 0.32     | 0.6     | A one-off celebration, never state                            |
| `cinematic` | 0.7      | 0.86    | A full-screen move seen once                                  |

## The kit

Everything is exported from `@orchardlabs/ui` and from `@orchardlabs/ui/motion`. A piece is used with `{@attach}`, except `arrive` and `depart`, which are Svelte transitions. The CSS is in `src/motion/interaction.css` and comes with `tokens.css`.

| Piece         | When to use it                                                                                      | Usage                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `lift`        | A surface that is one target: `control`, `row`, `tile` or `card`. Hover and keyboard focus lift it  | `<a href={app.href} {@attach lift('card')}>`                                   |
| `lift`, tiles | A tile or card with a picture: a highlight follows the pointer and the picture tilts                | `{@attach lift('tile', { specular: true, tilt: true })}`                       |
| `press`       | Something that is pressed but does not lift. `tint` is for what opens an overlay, and for menu rows | `<button {@attach press('control')}>`                                          |
| `group`       | 2 to 12 cards or tiles: `dim` steps the others back from the one in use                             | `<ul {@attach group('dim')}>`                                                  |
| `group`       | A sidebar, tab bar, segmented control or toolbar: `plate` glides one highlight between the rows     | `<nav {@attach group('plate', { rows: 'a' })}>`                                |
| `group`       | A stack of avatars: `part` moves the neighbors aside                                                | `<ul {@attach group('part')}>`                                                 |
| `grow`        | A menu, popover, tooltip, dialog or sheet: it starts at what opened it and goes back there          | `{@attach grow({ open: () => open, trigger: () => button, kind: 'popover' })}` |
| `arrive`      | A row or card added to a keyed list                                                                 | `<li in:arrive out:depart>`                                                    |
| `depart`      | A row or card removed from a keyed list. It gives up its space at once                              | `<li in:arrive out:depart>`                                                    |
| `reflow`      | The list itself: siblings move to their new places when one arrives, leaves or changes order        | `<ul {@attach reflow()}>`                                                      |
| `stagger`     | A group that arrives as one scene, once on a screen                                                 | `<ul {@attach stagger()}>`                                                     |
| `resize`      | The one container whose size follows its content                                                    | `<div {@attach resize()}>`                                                     |
| `shared`      | The same thing in two views: it travels from one to the other                                       | `<img {@attach shared(`icon-${app.id}`)}>`                                     |
| `carryShared` | Once in the layout, so `shared` parts travel and the page cross-fades                               | `onNavigate(carryShared)`                                                      |

How each piece behaves:

- `lift` takes its scale, rise, shadow and press from its kind. A card or tile never grows more than 4 px on a side. The ring comes with it on `:focus-visible`. The element needs a corner radius and must not clip: the lifted shadow is drawn on `::after`, and `::before` holds the wash and keeps the hit area still. Clip an inner element instead.
- `specular` and `tilt` need a mouse or pen. A disabled or `aria-disabled="true"` element does neither, and one disabled under the pointer goes back to rest. Mark the picture frame `data-lift-media` and the picture inside it `data-lift-picture`. Text stays outside the frame.
- `press` is part of `lift`. Add `press('tint')` to a lifted element that opens an overlay. A `tint` trigger with `aria-expanded="true"` keeps a wash while its overlay is open.
- `group('dim')` waits 80 ms before it dims and holds for 80 ms after the pointer leaves a child, so crossing a gap changes nothing. `{ media: true }` is for tiles without text. A group of more than 12 dims nothing. An `li` is a wrapper: the element inside it is the one in use. A disabled element, alone or inside its `li`, never dims and never makes the others dim.
- `group('plate')` draws the highlight, so rows keep a clear background. `rows` is a selector for the rows when they are not the direct children. It measures in the group's own pixels, so it fits inside a panel that is still growing. Inside an open menu, list box or palette pass `{ glide: false }`: the highlight then jumps to the row with no fade, because a spring would trail the arrow keys.
- `grow` reads `kind` for its spring and origin. `menu`, `popover` and `tooltip` open on `snap`, `dialog` and `sheet` on `sheet`. The origin is the trigger's center for `popover`, `dialog` and `sheet`, and its nearest edge or corner for `menu` and `tooltip`. Without a trigger, or with one that is gone or off screen, it uses its own center. `edge` slides the panel in from that edge instead, on `sheet` whatever its kind: pass `bottom` for a sheet, and for a popover, below 768 px. `onclosed` runs when it has left, which is when to call `hidePopover()` or `close()`.
- `depart` takes the row out of the flow, `reflow` closes the gap 50 ms later, and a new row arrives 50 ms after its gap opens. Both start from the opacity and scale the row has, so a row removed while it arrives, or brought back while it leaves, turns around where it is. A row removed, put back and removed again is taken out of the flow each time. Rows removed in one update each stay where they were drawn. Put `resize` on the same list when something sits below it.
- `resize` animates height on `glide`. It follows its own height too, so a disclosure body can switch between `height: 0` and `auto` in CSS and stay in the page, `inert` while closed. When a row leaves with `depart` it waits the same 50 ms and closes on `settle`, in step with `reflow`, so the last row is never cut off. `{ axis: 'both' }` adds width for a panel that fits its content. A change of the window is never animated.
- `shared` parts travel on a spring that can be turned around mid-way. At most 3 travel at once. If one end is missing or off screen, the page only cross-fades. `carryShared` cross-fades the page body alone, in 110 ms: `main`, or the element `{ page }` returns. Pass the smallest element that changes, `onNavigate((navigation) => carryShared(navigation, { page: () => list }))`: a very tall page is slow for the browser to draw twice. The fade is cut to the part of that element nothing covers, so the sidebar and a sticky top bar stay as they are. It is a view transition where the browser has `view-transition-class`, and a fade of the new page where it doesn't. At most 24 parts on screen are carried as layers, one per key, and a part that stays mounted keeps its own layer so it does not dip. If the page is fully covered, say by a dialog, the fade is not cut. Text inside the page body is redrawn a little softer for those 110 ms.
- To animate a property of your own on a kit element, name it in `--motion-also`, as in `--motion-also: background-color var(--fade-color) var(--curve-out)`.
- `reveal` from the same module opens one line in place, such as a validation error. A keyed list uses `arrive`, `depart` and `reflow`.

Everything can be interrupted: a state change is a CSS transition that starts from the current value, and what follows the pointer or travels is a spring that keeps its speed.

With `motion-reduce`, `motion-off` or `prefers-reduced-motion`, `--motion-move` is 0: nothing scales, moves, tilts or glides. Hover, focus and press still answer with the shadow, the ring and a wash, neighbors still dim, and what arrives or leaves fades.

The interaction tokens are generated with the curves, from `src/tokens/springs.ts`: `--lift-scale-*`, `--lift-rise-*`, `--lift-shadow-*`, `--press-scale-*`, `--neighbor-dim`, `--neighbor-scale`, `--neighbor-shift`, `--neighbor-grace`, `--stagger-step`, `--stagger-cap`, `--grow-start` and `--arrive-start`.

## What moves

| Interaction                                                | Motion                                                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Menu, dropdown, popover, search picker, combobox           | `grow` on `snap`, from 0.9 at its trigger, and back to it                                   |
| Dialog, sheet                                              | `grow` on `sheet`, from 0.9 at what opened it. Below 768 px a sheet rises from the bottom   |
| Highlight inside an open menu or listbox                   | instant, it follows pointer and keys and a spring would trail them                          |
| Selection moving (segmented control, tabs)                 | the indicator moves on `glide` to the new item, labels recolour                             |
| Content swap (tab panel, segmented content, source switch) | old content leaves at once, new rises in on `glide`, the container morphs height on `glide` |
| Hover or keyboard focus on a card, tile, row or control    | `lift` on `lift`: scale, rise and shadow by kind, and the ring on focus                     |
| Other cards in a small group                               | `group('dim')` steps them back to 0.99 and 92% on `lift`, after 80ms                        |
| Hover highlight in a sidebar, tab bar or toolbar           | `group('plate')` moves one highlight on `glide`                                             |
| Row the user adds (env var, port, volume, member)          | space opens on `glide`, content arrives on `pop` 50ms behind it                             |
| Row the user removes                                       | content leaves on `pop`'s exit, space closes on `settle` 50ms behind it                     |
| Rows change order                                          | each row moves from its old place on `glide`                                                |
| The same thing on two pages                                | `shared` carries it on `glide`, the page cross-fades                                        |
| Disclosure, collapsible section                            | height on `glide`, chevron rotates on `snap`, collapsed body is inert                       |
| Card or panel resizing after a user action                 | `resize`: height on `glide`, clipped                                                        |
| Validation error                                           | text instant; its line opens and closes like a row; hint to error swaps in place            |
| Press on buttons, segments, steppers, checkboxes, cards    | `press` scale: 0.96 controls, 0.98 rows, 0.99 cards                                         |
| Press on popover triggers, disclosure summary, menu rows   | tint only. The popover measures its trigger, and menu rows close on release                 |
| Switch, checkbox, radio                                    | the thumb moves on `glide`, the mark appears on `pop`                                       |
| Toast, `Notifier`, `LiveIsland`                            | `morph`                                                                                     |
| Progress bars, rings and phase bars                        | `glide`, with a short flash when full                                                       |
| Status icon in `LiveIsland`                                | `bouncy` in, `settle` out                                                                   |
| Status, build steps, pods, rows arriving from the cluster  | instant, then a short fading trail                                                          |
| Typing: filtering a list, search results, live validation  | instant. Rows never stagger per keystroke and the panel resizes without a spring            |
| Focus ring                                                 | instant                                                                                     |
| Repeated input (stepper clicks, arrow keys through tabs)   | the value is instant, only the indicator moves                                              |
| Spinner in a trigger or button                             | instant swap with the chevron or label                                                      |
| Skeleton to content                                        | the skeleton fades in late so fast loads never show it; content replaces it instantly       |
| First render of anything                                   | still; only a group that arrives as a scene uses `stagger`                                  |
