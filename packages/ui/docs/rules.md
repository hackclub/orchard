# Design rules

The tokens meet these rules with the [refined look](../README.md#refined-look) on. The defaults keep Orchard's values, and some of those miss a rule: [token-changes.md](token-changes.md) lists them.

Cite a rule by its ID, for example `R-FOCUS-1`. **[tested]** means `test/rules.test.ts` checks it on the refined tokens. The other rules are checked in review.

Sources link to the notes in `research/`, where every rule has its original URL. The rules marked Orchard come from its own design guide.

Terms used below:

- **Grounds**: `--bg-app`, `--bg-surface`, `--bg-raised`, `--bg-sunken`, `--bg-hover` and `--bg-active`.
- **Resting grounds**: `--bg-app`, `--bg-surface` and `--bg-raised`.
- **Visible time**: how long a spring takes to stay within 5% of its target. The settle time in `springs.css` is longer, because the tail is too small to see.

## Layout

- **R-LAYOUT-1** Highlights never touch. Where one row can be selected while another is hovered, keep at least 4px between rows. Example: sidebar rows with `gap-1`. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-2** A block shares one text column: every line in it starts at the same x. Status dots and their labels line up down a list. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-3** Padding is the same on all sides of a card, and at least 1.5 times the gap between the things inside it. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-4** A card title sits 12px above its content. A list right under a title starts with a rule. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-5** No bordered card inside a bordered card. Nest only raised cards in a sunken tray. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-6** Size to content. A one-line note gets a one-line card. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-7** A fact sits on the thing it describes, never as a loose caption under a toolbar. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-8** In a one-column form every label sits above a full-width control. Label and control share a row only in a settings list. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-9** A group title in a menu or sidebar sits 8px above its first row, twice the 4px between rows, and about 28px below the group before it. Example: "Foundations" over "Introduction". ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Emphasis

- **R-EMPHASIS-1** A screen gets one or two semibold things: its title, and anything that is wrong. Names, section titles and healthy states are medium or regular. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-2** One primary button per view. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-3** Color means something. Red is broken, amber is in progress, green is healthy. The accent marks the primary action and the current place. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-4** Glass is for menus, popovers, toasts and the command palette only. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-5** Show status in words, and put actions for a repeated item on hover and on keyboard focus. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-6** One thing always looks the same. An app, a database or a job uses one row design everywhere. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Behavior

- **R-BEHAVIOR-1** Every action shows its result. If the change is somewhere else, go there. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-BEHAVIOR-2** Everything wrong on a page is in one stack of alerts, and what is not critical can be dismissed. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-BEHAVIOR-3** In a chart zero is drawn, and a missing value is a gap. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Color and contrast

- **R-COLOR-1** [tested] Default, muted, faint and link text has at least 4.5:1 on every ground, in light and dark. ([Apple](research/apple-hig.md), [Primer](research/github-primer.md), [Carbon](research/ibm-carbon.md))
- **R-COLOR-2** [tested] Status text has at least 4.5:1 on its own tint and on the resting grounds. ([Primer](research/github-primer.md))
- **R-COLOR-3** [tested] Status dots, icons and fills have at least 3:1 on the resting grounds. Amber can't reach it and stay amber, so it always sits next to text or an icon. ([Carbon](research/ibm-carbon.md))
- **R-COLOR-4** [tested] White text sits on `--{hue}-solid`, never on `--status-*-solid`, and has at least 4.5:1. ([Primer](research/github-primer.md))
- **R-COLOR-5** [tested] With high contrast on, `--border-strong` has at least 3:1 on every ground. ([Apple](research/apple-hig.md), [Carbon](research/ibm-carbon.md))
- **R-COLOR-6** Color never carries a state alone. Example: a red dot has "Failed" beside it. ([Vercel](research/vercel-web-interface-guidelines.md), [Apple](research/apple-hig.md))
- **R-COLOR-7** [tested] Neutral text steps get stronger in order: 8 faint, 9 muted, 10 default. ([Geist](research/vercel-geist.md))
- **R-COLOR-8** Use a token for its named purpose only. Example: a border token is never a text color. ([Apple](research/apple-hig.md))
- **R-COLOR-9** [tested] With high contrast on, faint text has at least 4.5:1 on every ground and is never weaker than with it off, in themes with pinned colors too. ([Apple](research/apple-hig.md))

## Focus

- **R-FOCUS-1** [tested] The ring is 2px wide at a 2px offset. Fields can use the 3px `--focus-ring` with no offset. ([Geist](research/vercel-geist.md), [UI Arc](research/uiarc.md), [AffectUI](research/affectui.md))
- **R-FOCUS-2** [tested] The ring has at least 3:1 on every ground, in light and dark, for any accent hue. ([Primer](research/github-primer.md), [Carbon](research/ibm-carbon.md))
- **R-FOCUS-3** Where a parent clips or scrolls, draw the ring 2px inside. Example: `outline-offset: -2px` on sidebar rows. ([UI Arc](research/uiarc.md), [AffectUI](research/affectui.md))
- **R-FOCUS-4** Show the ring on `:focus-visible`. Never remove an outline without a replacement. ([Vercel](research/vercel-web-interface-guidelines.md), [Primer](research/github-primer.md))
- **R-FOCUS-5** An overlay keeps focus inside while open and returns it to its trigger on close. ([Vercel](research/vercel-web-interface-guidelines.md))

## Hit targets and size

- **R-SIZE-1** [tested] Controls are 28, 32 or 40px high: `--control-sm`, `--control-md`, `--control-lg`. The default is 32. ([Primer](research/github-primer.md), [Carbon](research/ibm-carbon.md))
- **R-SIZE-2** The hit area is at least 24 by 24px with a mouse and 44 by 44px on touch. Pad smaller controls out invisibly. ([Vercel](research/vercel-web-interface-guidelines.md), [Primer](research/github-primer.md))
- **R-SIZE-3** Buttons in one group have the same height. Mark the main one by style, not size. ([Carbon](research/ibm-carbon.md), [Apple](research/apple-hig.md))
- **R-SIZE-4** Field text is at least 16px on phones, so iOS doesn't zoom. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-SIZE-5** A control keeps its width when its state changes. Example: "Save" and its spinner take the same space. ([Bencho](research/bencho.md))

## Type

- **R-TYPE-1** [tested] Use the named steps only: 56, 32, 24, 20, 17, 15, 14, 13, 12 and 11px. Body is 14. 56 is for the one heading on a landing page. ([Carbon](research/ibm-carbon.md), [Geist](research/vercel-geist.md))
- **R-TYPE-2** [tested] Nothing is smaller than 11px. ([Apple](research/apple-hig.md))
- **R-TYPE-3** [tested] Line height is 1.33 to 1.5 times the size up to 15px, and 1.2 to 1.35 times above that. ([Material](research/material-3.md), [Carbon](research/ibm-carbon.md))
- **R-TYPE-4** [tested] The Tailwind text utilities and the `--text-*` and `--lh-*` tokens hold the same sizes and line heights.
- **R-TYPE-5** Numbers that change or are compared use `tabular-nums`. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-TYPE-6** Long text wraps at about 80 characters. ([Primer](research/github-primer.md))

## Spacing and density

- **R-SPACE-1** [tested] Gaps and padding are multiples of 4px. Inside a control, 2 and 6px are allowed. Tokens: `--space-1` to `--space-16`. ([Geist](research/vercel-geist.md), [Primer](research/github-primer.md))
- **R-SPACE-2** Controls sit 8px apart, and at least 12px apart on touch. ([Primer](research/github-primer.md))
- **R-SPACE-3** Table and list rows are 32, 36, 40 or 48px high, and one list uses one height. ([Carbon](research/ibm-carbon.md))
- **R-SPACE-4** Separate groups with space first, then a hairline, then a card. ([Apple](research/apple-hig.md))

## Radius

- **R-RADIUS-1** [tested] Radius strictly grows with size: control 8, 10 and 12, card 14, panel 18, widget 22, sheet 28px. ([Geist](research/vercel-geist.md), [Material](research/material-3.md))
- **R-RADIUS-2** A nested corner is the outer radius minus the padding, never larger than its parent. Example: a panel of 18 with 6px padding has rows of 12. ([Material](research/material-3.md), [Vercel](research/vercel-web-interface-guidelines.md))
- **R-RADIUS-3** [tested] A control's radius is less than half its height, so it never turns into a pill. Only a toast, a switch and a progress bar are pills. Only a status dot, a radio and a spinner are circles.
- **R-RADIUS-4** Every other corner is a squircle. Write `border-radius: calc(var(--radius-card) * var(--corner-scale))` with `corner-shape: var(--corner)`, or use `rounded-card`, which does both. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-RADIUS-5** The same height has the same radius, whatever the component. A 16px mark has 5, a 20 to 24px mark 6, a 28px control 8, a 32 to 36px control 10 and a 40px control 12. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Motion

- **R-MOTION-1** [tested] Press, hover and fades take at most 160ms. Tokens: `press`, `--dur-fast`, `--fade-in`, `--fade-out`. ([Carbon](research/ibm-carbon.md), [beUI](research/beui.md))
- **R-MOTION-2** [tested] Menus, popovers, tooltips and small moves take 120 to 250ms. Tokens: `settle`, `pop`, `snap`, `morph`, `glide`, `--dur-base`. ([beUI](research/beui.md), [Geist](research/vercel-geist.md))
- **R-MOTION-3** [tested] Panels and dialogs take 180 to 320ms. Tokens: `glide`, scaled by the distance it travels, and `--fade-long`. ([Geist](research/vercel-geist.md), [Transitions.dev](research/transitions-dev.md))
- **R-MOTION-4** [tested] Nothing takes more than 500ms, a full-screen move included. Token: `cinematic`. ([Primer](research/github-primer.md))
- **R-MOTION-5** [tested] Leaving is faster than entering. ([Material](research/material-3.md), [UI Arc](research/uiarc.md))
- **R-MOTION-6** [tested] Springs overshoot by at most 2%. Only `bouncy` goes further, up to 10%, and never shows state. Exits don't overshoot. ([UI Arc](research/uiarc.md), [AffectUI](research/affectui.md))
- **R-MOTION-7** Longer moves take longer, but not in proportion. Example: pass the distance to `pace` in the frontend's motion helpers. ([Material](research/material-3.md), [Carbon](research/ibm-carbon.md))
- **R-MOTION-8** Animate `transform` and `opacity`. Never use `transition: all`. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-MOTION-9** New input interrupts motion, and nothing waits for an animation to end. ([Apple](research/apple-hig.md), [Vercel](research/vercel-web-interface-guidelines.md))
- **R-MOTION-10** Name a curve from [motion.md](motion.md). Never write a raw duration, `cubic-bezier`, stiffness or damping for something people interact with. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-11** Move what the person caused: something opens, leaves, reorders, resizes or is pressed. What the server caused changes at once. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-12** Typing, live search results, focus rings and values that change under repeated input never animate. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-13** Every entrance has an exit. A row that is removed fades, then its space closes. Nothing vanishes and nothing jumps. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-14** A menu, dropdown or popover opens from the side it is attached to, on `snap`, and closes back toward it. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-15** The highlight inside an open menu is instant. The selection in tabs and segmented controls glides. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-16** When content swaps, the old leaves at once, the new rises in on `glide`, and the container changes height with it. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-17** A press scales a control to 0.96, a row to 0.98 and a card to 0.99. A popover trigger and a menu row only change tint. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-18** The first render is still. Only an arrival screen, like sign in, staggers its parts in. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Reduced motion

- **R-REDUCED-1** [tested] Every duration token has a reduced value, under both `prefers-reduced-motion` and `html.motion-reduce`. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-REDUCED-2** [tested] A reduced duration is at most 150ms and never longer than the full one. ([UI Arc](research/uiarc.md))
- **R-REDUCED-3** [tested] Reduced springs use a plain ease with no overshoot. ([beUI](research/beui.md))
- **R-REDUCED-4** Movement becomes a short fade, and the end state is the same. ([Apple](research/apple-hig.md), [Material](research/material-3.md))
- **R-REDUCED-5** Decorative loops stop. Spinners and progress keep moving, so the page doesn't look frozen. ([Primer](research/github-primer.md))

## Loading

- **R-LOAD-1** A spinner or skeleton appears after 300ms and then stays at least 500ms. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-LOAD-2** Past 3 seconds, show real progress. Past 10, let people leave while it runs. ([Primer](research/github-primer.md))
- **R-LOAD-3** A skeleton has the size and shape of the final content, so nothing shifts. ([Vercel](research/vercel-web-interface-guidelines.md), [Geist](research/vercel-geist.md))
- **R-LOAD-4** Only content gets a skeleton. Buttons, fields, menus and toasts don't. ([Carbon](research/ibm-carbon.md))
- **R-LOAD-5** A busy button keeps its label and focus, shows a spinner and sets `aria-busy`. ([Vercel](research/vercel-web-interface-guidelines.md), [UI Arc](research/uiarc.md))

## Empty states

- **R-EMPTY-1** An empty state has a title of at most 6 words, 1 or 2 sentences and one primary action. Example: "No databases yet", "Create a database to connect it to your apps.", "Create database". ([itsbatu](research/itsbatu-ux-writing.md), [Primer](research/github-primer.md))
- **R-EMPTY-2** An empty search quotes what was typed and offers to clear it. Example: "No apps match "blog"" with "Clear search". ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))

## Errors

- **R-ERROR-1** An error says what happened, then how to fix it, in at most 2 sentences and 140 characters. Example: "The build ran out of memory. Raise the limit to 2 GB and deploy again." ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))
- **R-ERROR-2** Codes and raw output go on a quieter line below that can be copied, never in the message. ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))
- **R-ERROR-3** A field error sits under its field and states what is needed. Example: "Use lowercase letters, numbers and hyphens." ([Vercel](research/vercel-web-interface-guidelines.md), [itsbatu](research/itsbatu-ux-writing.md))
- **R-ERROR-4** An error stays until it's fixed or dismissed. Failed submits focus the first bad field. ([Apple](research/apple-hig.md), [Vercel](research/vercel-web-interface-guidelines.md))

## Dialogs and toasts

- **R-DIALOG-1** Ask only before something that can't be undone. Anything else happens at once and offers Undo. ([itsbatu](research/itsbatu-ux-writing.md), [Apple](research/apple-hig.md))
- **R-DIALOG-2** The title names the action and the item, and the button repeats its verb. Example: "Delete blog-api" with "Delete app". ([Geist](research/vercel-geist.md), [itsbatu](research/itsbatu-ux-writing.md))
- **R-DIALOG-3** A destructive dialog focuses Cancel first, and Escape cancels. ([Geist](research/vercel-geist.md), [Apple](research/apple-hig.md))
- **R-TOAST-1** A toast is one sentence of at most 64 characters: the thing, then what happened. Example: "Domain added". ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))
- **R-TOAST-2** Undo stays at least 5 seconds and waits while hovered or focused. ([Geist](research/vercel-geist.md), [UI Stacks](research/uistacks.md))

## Writing

- **R-WRITE-1** Use sentence case everywhere; only proper names keep capitals. Example: "Add domain", not "Add Domain". ([Carbon](research/ibm-carbon.md), [Primer](research/github-primer.md))
- **R-WRITE-2** A button is a verb and its object, in at most 4 words and 24 characters. Example: "Create app", not "Submit". Cancel, Close, Done, Next and Back can stand alone. ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))
- **R-WRITE-3** No "please", "sorry", "oops" or "successfully". ([Carbon](research/ibm-carbon.md), [Geist](research/vercel-geist.md))
- **R-WRITE-4** A title is never a question. Example: "Delete app", not "Are you sure?". ([Geist](research/vercel-geist.md), [itsbatu](research/itsbatu-ux-writing.md))
- **R-WRITE-5** One thing has one name everywhere. Delete is permanent; remove only takes something out of a list. ([itsbatu](research/itsbatu-ux-writing.md))
- **R-WRITE-6** A placeholder is an example value, never the label. ([Vercel](research/vercel-web-interface-guidelines.md), [itsbatu](research/itsbatu-ux-writing.md))
- **R-WRITE-7** Leave room for labels to grow by 35%, so translations don't get cut. ([itsbatu](research/itsbatu-ux-writing.md))
- **R-WRITE-8** No text that says what people already know. Keep a subtitle, hint or caption only if someone would do something different after reading it. Example: "Sidebar" needs no "Moves between the main places in an app" under it. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Component docs

- **R-DOCS-1** Every component page has the same sections in the same order. ([UI Arc](research/uiarc.md))
- **R-DOCS-2** Interactive components list their keys in a table. ([UI Stacks](research/uistacks.md))
- **R-DOCS-3** Motion demos have a replay control and plain content. ([Transitions.dev](research/transitions-dev.md))
- **R-DOCS-4** Token pages show the light and dark values side by side. ([BoardUI](research/boardui.md))
