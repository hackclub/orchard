# Guard findings

The guard suite finds 15 elements that break a check, in 17 places. Every place is a line in `apps/ui-docs/tests/guards/known.txt`: check, page, selector, how many, widths, schemes. Fix one, then delete its lines.

Elements are listed once here, with the pages they are on and the numbers from the first.

| Check               | What it means                                            | Elements | Places |
| ------------------- | -------------------------------------------------------- | -------- | ------ |
| `painted-overflow`  | Text runs past the painted shape it sits on              | 0        | 0      |
| `curve-clearance`   | Content sits closer than 4px to a rounded outline        | 1        | 1      |
| `concentric-corner` | A corner does not follow the corner around it            | 0        | 0      |
| `stub-truncation`   | Text is cut to a stub                                    | 0        | 0      |
| `stray-outline`     | A thin outline has a colour outside the border token     | 2        | 2      |
| `overlap`           | Two texts or controls overlap                            | 0        | 0      |
| `dead-space`        | A card is left empty at the bottom                       | 0        | 0      |
| `offscreen-layer`   | A floating layer leaves the viewport                     | 0        | 0      |
| `pointer-ring`      | A focus ring stays after a click                         | 0        | 0      |
| `keyboard-ring`     | Keyboard focus shows no ring, or an accent one           | 0        | 0      |
| `double-highlight`  | More than one item looks selected or hovered             | 1        | 1      |
| `motion-speed`      | A layer pops, opens past 260ms or closes past 180ms      | 0        | 0      |
| `motion-origin`     | A layer opens away from its trigger                      | 0        | 0      |
| `long-motion`       | A transition or animation runs over 400ms                | 0        | 0      |
| `icon-circle`       | The hover fill of an icon button is not a centred circle | 0        | 0      |
| `double-edge`       | Two drawn edges run within 6px of each other             | 9        | 10     |
| `uneven-padding`    | The gaps on two sides of a card differ by more than 4px  | 2        | 3      |
| `hover-shift`       | A neighbour changes when a row is hovered                | 0        | 0      |
| `tooltip-anchor`    | A tooltip is not beside its trigger                      | 0        | 0      |
| `below-fold`        | The first heading beside a sub-nav starts below 600px    | 0        | 0      |
| `edge-inset`        | Content touches the edge of the viewport                 | 0        | 0      |

## Content sits closer than 4px to a rounded outline

- `div.sample > span.schedule > span.words`: "Yearly on January 1 at 02:15 America/Arg" is 2.7px from the curve of figure > div.sample > span.schedule (320 dark). On /components/jobs/schedule-badge.

## A thin outline has a colour outside the border token

- `div.auth > div.stage > div.sheet`: 1px ring in rgba(235, 235, 235, 0.10), the border token is rgba(36, 36, 39, 1.00) (1024 dark). On /components/shell/auth-shell.
- `div.auth.auth--hero > div.stage > div.sheet`: 1px ring in rgba(235, 235, 235, 0.10), the border token is rgba(36, 36, 39, 1.00) (320 dark). On /components/shell/auth-shell.

## More than one item looks selected or hovered

- `div.sample > div.flex.w-full > nav.bar.bar--collapsed`: 5 items stay highlighted 600ms after a click (1440 light). On /components/navigation/sidebar.

## Two drawn edges run within 6px of each other

- `div.min-w-0.flex-1 > label.search.ui-textbox > kbd.end.kbd`: 1px ring rgba(36, 36, 39, 1.00) runs 6px from the 1px ring rgba(237, 237, 237, 0.17) of div.flex.min-w-0 > div.min-w-0.flex-1 > label.search.ui-textbox (320 dark). On /screens/your-apps, /screens/your-apps loading.
- `div.sample > label.search.ui-textbox > kbd.end.kbd`: 1px ring rgba(36, 36, 39, 1.00) runs 6px from the 1px ring rgba(237, 237, 237, 0.17) of figure > div.sample > label.search.ui-textbox (320 dark). On /components/pickers/search-field.
- `div.w-full.max-w-60 > label.search.ui-textbox > kbd.end.kbd`: 1px ring rgba(36, 36, 39, 1.00) runs 6px from the 1px ring rgba(237, 237, 237, 0.17) of div.layer.sheet > div.w-full.max-w-60 > label.search.ui-textbox (320 dark). On /components/pickers/search-field.
- `div.field.ui-field > div.ui-tags.ui-textbox > span.tag`: 1px ring rgba(36, 36, 39, 1.00) runs 4px from the 1px ring rgba(237, 237, 237, 0.17) of div.sample > div.field.ui-field > div.ui-tags.ui-textbox (320 dark). On /components/pickers/tag-input.
- `div.sample > div.ui-tags.ui-textbox > span.tag`: 1px ring rgba(36, 36, 39, 1.00) runs 4px from the 1px ring rgba(237, 237, 237, 0.17) of figure > div.sample > div.ui-tags.ui-textbox (320 dark). On /components/pickers/tag-input.
- `div.w-full.max-w-60 > div.ui-tags.ui-textbox > span.tag`: 1px ring rgba(36, 36, 39, 1.00) runs 4px from the 1px ring rgba(237, 237, 237, 0.17) of div.layer.sheet > div.w-full.max-w-60 > div.ui-tags.ui-textbox (320 dark). On /components/pickers/tag-input.
- `div.w-full.min-w-0 > div.ui-tags.ui-textbox > span.tag`: 1px ring rgba(36, 36, 39, 1.00) runs 4px from the 1px ring rgba(237, 237, 237, 0.17) of div.sample > div.w-full.min-w-0 > div.ui-tags.ui-textbox (320 dark). On /components/pickers/tag-input.
- `div.stage > div.wheel > span.node.node--lead`: 4px ring rgba(29, 29, 31, 1.00) runs 5.9px from the 1px ring rgba(36, 36, 39, 1.00) of div.picker > div.stage > div.wheel (320 dark). On /components/settings/theme-picker.
- `main.content > div.top > header.topbar`: 1px ring rgba(36, 36, 39, 1.00) runs 6px from the 1px ring rgba(36, 36, 39, 1.00) of div.sample > div.room > div.stage.rounded-card (320 dark). On /components/shell/app-frame.

## The gaps on two sides of a card differ by more than 4px

- `div.grid.grid--stretch > div.cell.cell--fill > section.widget`: 20px at the top and 214px at the bottom (320 dark). On /screens/app, /screens/database loading.
- `div.columns > div.main > section.section.section--default`: 12px at the top and 154px at the bottom (1024 dark). On /screens/user-settings.

## Not tried

- On each page, at most two of the same kind of button, menu, row or tooltip are tried: the first and the last.
- Parts every component page repeats (contents list, code bar, arrows, props and keyboard tables) are tried on the Card page. The app sidebar is tried on the Your apps screen. They are still measured everywhere.
- The docs site's own header, sidebar and phone menu are on every page and are tried once, as `docs chrome` in the list: rows, menus, tooltips, buttons and the sidebar highlight at 1440px, tooltips and menus at 320px, and the phone menu, opened at 320px, all in light. They are measured on the introduction, on the component page with the longest title and on the Organization settings screen, and not on the other pages.
- Menus and tooltips are opened at 320px, and again at 1440px when they are near an edge or new there, in light.
- Dark is measured at 1440, 1024, 375 and 320px. The loading, empty and error states of a screen are measured at 1440, 768 and 320px, in light.
- These sit under another element, so a pointer cannot reach them:
  - /stress/alerts, tooltips at 320: `div.note.note--error > p.text > span.hint`
  - /stress/island, tooltips at 320: `span.cell.face-cell > span.face-text > span.face-app.face-app--running`, `span.face-text > span.cell.face-step > span.face-phase`, `span.cell.face-cell > span.face-text > span.face-app.face-app--error`
  - /stress/cards, tooltips at 320: `div.top > div.text > span.name`, `div.top > div.text > span.detail`, `div.bottom > span.status > span.dot.dot--success`, `div.bottom > span.reading > span`, `div.bottom > span.status > span.dot.dot--neutral`, `div.title > a.name > span.words`, `article.card > div.about > p.description`, `div.about > div.meta > span.project`
  - /stress/lists, tooltips at 320: `span.tile.tile--md > span.dot > span.dot.dot--success`, `div.subtitle > span.facts > span.clip.address`, `div.subtitle > span.facts > span.clip.detail`, `div.end > div.trailing > span.fact`, `span.tile.tile--md > span.dot > span.dot.dot--error`
  - /stress/lists, tooltips at 1440: `span.tile.tile--md > span.dot > span.dot.dot--success`, `div.text > div.title-line > span.title`, `div.subtitle > span.facts > span.clip.address`, `div.subtitle > span.facts > span.clip.detail`, `div.end > div.trailing > span.fact`, `span.tile.tile--md > span.dot > span.dot.dot--error`
  - /stress/cards, tooltips at 1440: `div.top > div.text > span.name`, `div.top > div.text > span.detail`, `div.bottom > span.status > span.dot.dot--success`, `article.card > div.about > p.description`, `div.about > div.meta > span.project`
  - /stress/controls, tooltips at 320: `div.flex.max-w-48 > span.sb.sb--subtle > span.dot.dot--success`
  - /stress/controls, tooltips at 1440: `div.flex.max-w-48 > span.sb.sb--subtle > span.dot.dot--success`
  - /stress/empty, tooltips at 1440: `header.head > div.actions > span.tip.ui-surface`
  - docs chrome, tooltips at 1440: `nav.bar.bar--drawer > div.top > div.head`
  - /components/lists/item-tile, tooltips at 320: `span.tile.tile--md > span.dot > span.dot.dot--success`, `span.tile.tile--md > span.dot > span.dot.dot--progress`, `span.tile.tile--md > span.dot > span.dot.dot--error`, `span.tile.tile--lg > span.dot > span.dot.dot--neutral`
  - /components/metrics/range-picker, tooltips at 1440: `div.sample > div.picker > span.tip.ui-surface`
  - /components/overlays/menu, tooltips at 1440: `figure > div.sample > span.tip.ui-surface`
  - /components/lists/list, tooltips at 320: `div.text > div.title-line > span.title`, `div.text > div.subtitle > span.subtitle-text`, `div.end > div.trailing > span.fact`
  - /screens/project, tooltips at 320: `p.status.status--error > span.status-dot > span.dot.dot--error`, `button.trigger.ui-control > span.leading > span.dot.dot--success`, `span.tile.tile--md > span.dot > span.dot.dot--error`, `div.text > div.title-line > span.title`, `div.subtitle > span.facts > span.clip.address`, `div.subtitle > span.facts > span.clip.detail`, `span.flex.items-center > span.min-w-18.text-right > time.rt`, `span.tile.tile--md > span.dot > span.dot.dot--success`
  - /screens/project, tooltips at 1440: `div.title-line > span.tags > span.tag`, `span.live-text > span.live-state > span.faint.project`
  - /components/settings/step-rail, tooltips at 320: `li.step > span.dot > span.dot.dot--success`, `ol.rail > li.step > span.label`, `li.step > span.dot > span.dot.dot--progress`, `li.step > span.dot > span.dot.dot--info`, `li.step > span.dot > span.dot.dot--error`, `li.step > span.dot > span.dot.dot--neutral`, `li.step.step--select > span.dot > span.dot.dot--success`, `ol.rail > li.step.step--select > span.label`
  - /components/lists/list-row, tooltips at 320: `div.text > div.subtitle > span.subtitle-text`, `div.end > div.trailing > span.fact`, `div.row.row--interactive > div.face > button.hit`, `div.text > div.title-line > span.ui-badge.ui-badge--info`
  - /components/lists/list-row, buttons and fields: `div.row.row--interactive > div.face > button.hit`
  - /foundations/themes, tooltips at 320: `div.trailing > span.sb.sb--subtle > span.dot.dot--success`, `div.trailing > span.sb.sb--subtle > span.dot.dot--progress`, `div.trailing > span.sb.sb--subtle > span.dot.dot--error`
  - /components/activity/activity-group, tooltips at 320: `div.ui-arow.motion-echo > div.ui-arow-tile > span.dot.dot--success`, `div.ui-arow.motion-echo > div.ui-arow-tile > span.dot.dot--error`
  - /components/content/card, rows: `div.body > ul.mt-2.grid > li`, `table.keys > thead.sr-only > tr`
  - /components/shell/project-spotlight, tooltips at 320: `p.status.status--error > span.status-dot > span.dot.dot--error`, `p.status.status--success > span.status-dot > span.dot.dot--success`, `p.status.status--progress > span.status-dot > span.dot.dot--progress`, `div.side.layer--on > a.open > span.open-label`
  - /components/activity/activity-row, tooltips at 320: `div.ui-arow.motion-echo > div.ui-arow-tile > span.dot.dot--success`, `div.ui-arow.motion-echo > div.ui-arow-tile > span.dot.dot--progress`, `div.ui-arow.motion-echo > div.ui-arow-tile > span.dot.dot--error`, `div.ui-arow.motion-echo > div.ui-arow-tile > span.dot.dot--neutral`
  - /components/jobs/step-pipeline, tooltips at 1440: `div.row > div.tools > span.tip.ui-surface`
  - /screens/usage, tooltips at 320: `div.row > span.dot > span.dot.dot--success`, `div.row > span.dot > span.dot.dot--error`, `div.row > span.dot > span.dot.dot--neutral`
  - /components/jobs/step-pipeline, buttons and fields: `div.grid.w-full > div > button.button.ui-control`
  - /components/overlays/tooltip, tooltips at 320: `div.layer.sheet > div.flex.pb-8 > div.tip.ui-grow`
  - /logs, buttons and fields: `span.toggle > span.anchor > button.button.ui-control`, `div.log > div.frame > button.rail`
  - /components/activity/alert-stack, tooltips at 320: `div.note.note--error > p.text > span.hint`, `div.note.note--warning > p.text > span.hint`
  - /screens/your-apps, tooltips at 320: `span.text > span.status.status--narrow > span.dot.dot--progress`, `div.top > div.text > span.name`, `div.top > div.text > span.detail`, `div.bottom > span.status > span.dot.dot--success`, `div.bottom > span.status > span.dot.dot--progress`, `span.text > span.status.status--narrow > span.dot.dot--error`, `span.text > span.status.status--narrow > span.dot.dot--success`
  - /screens/your-apps, tooltips at 1440: `div.actions > a.button.ui-control > span.label`, `header.head.head--open > span.status > span.dot.dot--progress`, `header.head > span.status.status--loud > span.dot.dot--error`, `header.head > span.status > span.dot.dot--success`, `span.live-top > span.live-text > span.live-app`, `span.live-text > span.live-state > span.faint.project`, `a.live.live--success > span.live-foot > span.live-msg`, `a.row > span.row-when > time`
  - /components/shell/resource-header, tooltips at 320: `div.rh-identity > span.sb.sb--subtle > span.dot.dot--success`, `div.rh-identity > span.sb.sb--subtle > span.dot.dot--progress`, `div.rh-identity > span.sb.sb--subtle > span.dot.dot--error`
  - /components/metrics/time-chart, tooltips at 1440: `div.range > div.picker > span.tip.ui-surface`
  - /motion, tooltips at 320: `span.status > span.sb.sb--plain > span.dot.dot--success`, `span.status > span.sb.sb--plain > span.dot.dot--progress`
  - /components/content/status-badge, tooltips at 320: `div.flex.flex-wrap > span.sb.sb--subtle > span.dot.dot--success`, `div.flex.flex-wrap > span.sb.sb--subtle > span.dot.dot--progress`, `div.flex.flex-wrap > span.sb.sb--subtle > span.dot.dot--error`, `div.flex.flex-wrap > span.sb.sb--plain > span.dot.dot--success`, `div.flex.flex-wrap > span.sb.sb--subtle > span.dot.dot--warning`, `div.flex.flex-wrap > span.sb.sb--plain > span.dot.dot--warning`, `div.flex.flex-wrap > span.sb.sb--plain > span.dot.dot--error`, `div.flex.flex-wrap > span.sb.sb--subtle > span.dot.dot--info`, `div.flex.flex-wrap > span.sb.sb--plain > span.dot.dot--info`, `div.flex.flex-wrap > span.sb.sb--subtle > span.dot.dot--neutral`, `div.flex.flex-wrap > span.sb.sb--plain > span.dot.dot--neutral`, `div.flex.flex-wrap > span.sb.sb--plain > span.dot.dot--progress`, `div.flex.flex-wrap > span.sb.sb--subtle > span.dot.dot--deploy`, `div.flex.flex-wrap > span.sb.sb--plain > span.dot.dot--deploy`, `div.sample > span.sb.sb--subtle > span.dot.dot--deploy`, `div.flex.w-full > span.sb.sb--subtle > span.dot.dot--warning`
  - /components/shell/setup-checklist, tooltips at 320: `div.text > div.title-line > span.title`, `div.text > div.subtitle > span.subtitle-text`
  - /components/activity/island-pill, tooltips at 320: `div.grid.w-full > button.pill.pill--ok > span.dot.dot--success`, `div.grid.w-full > button.pill.pill--warn > span.dot.dot--warning`, `div.grid.w-full > button.pill.pill--bad > span.dot.dot--error`, `div.sample > button.pill.pill--ok > span.dot.dot--success`, `div.sample > button.pill.pill--warn > span.dot.dot--warning`, `div.sample > button.pill.pill--bad > span.dot.dot--error`
  - /components/content/status-dot, tooltips at 320: `ul.grid.gap-3 > li.flex.items-center > span.dot.dot--success`, `ul.grid.gap-3 > li.flex.items-center > span.dot.dot--progress`, `ul.grid.gap-3 > li.flex.items-center > span.dot.dot--error`, `figure > div.sample > span.dot.dot--success`, `figure > div.sample > span.dot.dot--warning`, `figure > div.sample > span.dot.dot--error`, `figure > div.sample > span.dot.dot--info`, `figure > div.sample > span.dot.dot--neutral`, `div.sample > div.flex.px-2 > span.dot.dot--progress`, `div.sample > div.flex.px-2 > span.dot.dot--deploy`, `div.sample > div.flex.gap-8 > span.dot.dot--progress`, `div.sample > div.flex.gap-8 > span.dot.dot--error`, `div.sample > div.flex.items-center > span.dot.dot--success`, `div.sample > div.flex.w-full > span.dot.dot--success`
  - /components/lists/disclosure, buttons and fields: `div.body > div.field.ui-field > input.control.ui-textbox`
  - /screens/app, tooltips at 320: `div.rh-identity > span.sb.sb--subtle > span.dot.dot--success`, `span.flex.min-w-0 > span.sb.sb--plain > span.dot.dot--success`
  - /screens/app, buttons and fields: `div.head > div.tabs.tabs--pill > button.nudge.nudge--end`, `div.meta > div.stepper.stepper--sm > button.step`, `div.stepper.stepper--sm > span.field > input.num`, `ul.flex.flex-col > li.border-edge > button.my-1.flex`
  - /components/activity/island-sheet, tooltips at 320: `div.flex.items-center > span.sb.sb--subtle > span.dot.dot--success`, `div.flex.items-center > span.sb.sb--subtle > span.dot.dot--warning`, `div.flex.items-center > span.sb.sb--subtle > span.dot.dot--error`, `div.relative.h-42 > button.pill.pill--ok > span.dot.dot--success`
  - /components/activity/island-sheet, tooltips at 1440: `div.flex.items-center > span.ml-auto.flex > span.tip.ui-surface`
  - /components/lists/hover-actions, tooltips at 320: `div.top > div.text > span.name`, `div.top > div.text > span.detail`, `div.bottom > span.status > span.dot.dot--success`, `div.text > div.title-line > span.title`, `div.end > div.trailing > span.fact`
  - /components/lists/hover-actions, tooltips at 1440: `div.fan.fan--corner > span.item > span.tip.ui-surface`
  - /screens/database, tooltips at 320: `div.rh-identity > span.sb.sb--subtle > span.dot.dot--success`, `div.meta > span.inline-flex.items-center > span.dot.dot--success`, `div.row > span.dot > span.dot.dot--success`
  - /screens/database, tooltips at 1440: `div.meta > span.inline-flex.items-center > span.dot.dot--success`, `div.row > span.text > span.detail`
  - /components/jobs/job-card, tooltips at 320: `div.title > span.status > span.sb.sb--subtle`, `span.status > span.sb.sb--subtle > span.dot.dot--success`, `div.about > div.meta > span.project`, `article.card > div.about > p.description`, `span.status > span.sb.sb--subtle > span.dot.dot--error`, `article.card.card--linked > div.about > p.description`, `div.title > a.name > span.words`
  - /components/lists/item-card, tooltips at 320: `div.top > div.text > span.name`, `div.top > div.text > span.detail`, `div.bottom > span.status > span.dot.dot--success`, `div.bottom > span.status > span.dot.dot--neutral`, `div.bottom > span.status > span.dot.dot--progress`, `div.bottom > span.status > span.dot.dot--warning`, `div.bottom > span.reading > span`
  - /components/lists/item-card, tooltips at 1440: `div.fan.fan--corner > span.item > span.tip.ui-surface`
  - /components/data/console, tooltips at 320: `div.float > div.island.island--notice > span.dot.dot--warning`
  - /screens/job, tooltips at 320: `div.actions > span.sb.sb--plain > span.dot.dot--success`
  - /components/activity/live-island, tooltips at 320: `span.cell.face-cell > span.face-text > span.face-app.face-app--running`, `span.face-text > span.cell.face-step > span.face-phase`, `span.cell.face-cell > span.face-text > span.face-app.face-app--success`, `span.cell.face-cell > span.face-text > span.face-app.face-app--error`
  - /components/data/console, buttons and fields: `div.tools > span.wrap.ui-control > button.trigger.ui-control`, `div.row > div.tools > button.button.ui-control`, `div.log > div.frame > button.rail`
  - /components/navigation/table, tooltips at 320: `td.td > span.sb.sb--plain > span.dot.dot--success`, `td.td > span.sb.sb--plain > span.dot.dot--error`, `td.td > span.sb.sb--plain > span.dot.dot--neutral`, `tr.tr.tr--row > td.td > span.dot.dot--success`
  - /components/shell/shelf, tooltips at 320: `span.caption-top > span.when > time.rt`
  - /screens/jobs, tooltips at 320: `div.text > div.title-line > span.title`, `div.text > div.title-line > span.sb.sb--plain`, `div.title-line > span.sb.sb--plain > span.dot.dot--error`, `div.text > div.subtitle > span.subtitle-text`, `ul.strip.strip--brief > li > span.bar.bar--ok`, `ul.strip.strip--brief > li > span.bar.bar--fail`, `div.title-line > span.sb.sb--plain > span.dot.dot--success`
  - /components/lists/item-group, tooltips at 320: `span.text > span.status.status--narrow > span.dot.dot--success`, `a.line.line--interactive > span.dot > span.dot.dot--success`, `span.text > span.status.status--narrow > span.dot.dot--error`, `div.top > div.text > span.name`, `div.top > div.text > span.detail`, `div.bottom > span.status > span.dot.dot--success`, `div.bottom > span.status.status--error > span.dot.dot--error`, `span.tile.tile--md > span.dot > span.dot.dot--success`, `div.text > div.title-line > span.title`, `div.subtitle > span.facts > span.clip.detail`, `div.end > div.trailing > span.fact`, `span.tile.tile--md > span.dot > span.dot.dot--error`, `a.line.line--interactive > span.dot > span.dot.dot--error`, `span.text > span.status.status--narrow > span.dot.dot--progress`
  - /components/lists/item-group, tooltips at 1440: `header.head.head--open > span.status > span.dot.dot--success`, `header.head.head--open > span.status.status--loud > span.dot.dot--error`, `header.head > span.status > span.dot.dot--progress`, `header.head > span.status.status--loud > span.dot.dot--error`
  - /components/navigation/tabs, buttons and fields: `div.w-full.min-w-0 > div.tabs.tabs--pill > button.nudge.nudge--end`
  - /components/metrics/metric-group, tooltips at 1440: `div.range > div.picker > span.tip.ui-surface`
  - /components/shell/spotlight-search, buttons and fields: `div.slot > div.bar.carry > input.field`
  - /components/data/log-viewer, buttons and fields: `div.log > div.frame > button.rail`, `div.grid.grid-cols-1 > div.flex.flex-wrap > button.button.ui-control`, `div.log.log--nowrap > div.frame > button.rail`, `span.filters.filters--on > span.anchor > button.button.ui-control`, `div.bar.toolbar > div.chips > button.chip`, `div.empty.empty--md > div.action > button.button.ui-control`, `figure > div.sample > button.button.ui-control`
  - /components/lists/item-label, tooltips at 320: `span.detail > span.sb.sb--plain > span.dot.dot--success`
  - /screens/logs, tooltips at 320: `div.rh-identity > span.sb.sb--subtle > span.dot.dot--success`
  - /components/metrics/metric-panel, tooltips at 1440: `div.grid.w-full > div.picker > span.tip.ui-surface`
  - /components/lists/item-line, tooltips at 320: `a.line.line--interactive > span.dot > span.dot.dot--success`, `a.line.line--interactive > span.dot > span.dot.dot--error`, `a.line.line--interactive > span.dot > span.dot.dot--progress`, `div.line > span.dot > span.dot.dot--neutral`
  - /components/activity/notifier, tooltips at 320: `span.head-row > span.head-text > span.head-sub.line`, `div.live-top > span.who > span.context.line`
  - /components/activity/notifier, buttons and fields: `div.notifier.notifier--inline > div.faces > button.face.bud-face`
  - /components/metrics/overview, tooltips at 1440: `header.head > div.actions > span.tip.ui-surface`
  - /components/lists/item-row, tooltips at 320: `span.tile.tile--md > span.dot > span.dot.dot--success`, `div.text > div.title-line > span.title`, `div.subtitle > span.facts > span.clip.address`, `div.subtitle > span.facts > span.clip.detail`, `div.end > div.trailing > span.fact`, `span.tile.tile--md > span.dot > span.dot.dot--error`, `span.tile.tile--md > span.dot > span.dot.dot--progress`, `span.tile.tile--md > span.dot > span.dot.dot--warning`, `span.tile.tile--md > span.dot > span.dot.dot--neutral`
  - /components/lists/item-row, tooltips at 1440: `div.title-line > span.tags > span.tag`, `span.tags > span.tag > span.clip`
  - /components/activity/recent-builds, tooltips at 320: `span.live-text > span.live-state > span.faint.project`
  - /screens/new-app, tooltips at 320: `span.leading > span.grid.size-4 > span.dot.dot--success`
  - /components/settings/check-list, tooltips at 320: `div.row > span.dot > span.dot.dot--success`, `div.row > span.dot > span.dot.dot--warning`, `div.row > span.dot > span.dot.dot--error`, `div.row > span.text > span.detail`, `div.row > span.dot > span.dot.dot--neutral`, `a.row.row--link > span.dot > span.dot.dot--success`, `a.row.row--link > span.dot > span.dot.dot--warning`, `a.row.row--link > span.dot > span.dot.dot--error`, `div.row > span.dot > span.dot.dot--progress`
