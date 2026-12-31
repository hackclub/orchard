# Patterns

Which component to use when, and how to put components together. [rules.md](rules.md) covers how each one looks, moves and reads; its IDs are cited here. [AGENTS.md](../AGENTS.md) has the component table and layouts to copy.

Cite a rule by its ID, for example `R-PICK-1`. Every rule links its source. In these the number is our own, because the source gives none or a different one: R-PICK-11, R-PICK-12, R-PICK-13, R-PICK-14, R-PICK-25, R-COMPOSE-2, R-COMPOSE-6, R-COMPOSE-10, R-COMPOSE-14, R-COMPOSE-15, R-COMPOSE-23, R-COMPOSE-29.

## Choices and settings

- **R-PICK-1** Use `ToggleRow` when the change applies the moment it's flipped, and `Checkbox` when it waits for a button. Example: "Weekly summary" in settings is a `ToggleRow`; "Also restore the database" in a rollback dialog is a `Checkbox`. ([Primer](https://primer.style/product/components/toggle-switch/guidelines/), [Cloudscape](https://cloudscape.design/patterns/general/selection/))
- **R-PICK-2** If flipping it needs a confirmation, it isn't a switch: use a `Button` that opens a `ConfirmDialog`. Example: "Turn off backups". ([Carbon](https://carbondesignsystem.com/components/toggle/usage/))
- **R-PICK-3** Use `Radio` with a `description` on both options when "off" needs explaining too. Example: "Public: anyone with the link can open it" and "Private: only members can open it". ([Cloudscape](https://cloudscape.design/components/toggle/))
- **R-PICK-4** Several answers at once: `Checkbox` for 2 to 7 options, with an `indeterminate` parent if they can all be ticked together. From 8, use `MultiSelect`, which puts the checkboxes in a popover with a search field on top. Example: 5 alert types are checkboxes, 30 apps go in a `MultiSelect`. ([Cloudscape](https://cloudscape.design/patterns/general/selection/))
- **R-PICK-5** One answer in a form: `Radio` for 2 to 5 options people compare, otherwise `Dropdown`. Use `variant="cards"` only when every option has a `description`. Example: 3 plans with prices are cards, 12 regions are a dropdown. ([Apple](https://developer.apple.com/design/human-interface-guidelines/toggles), [Cloudscape](https://cloudscape.design/components/tiles/))
- **R-PICK-6** Use `SegmentedControl` for 2 to 5 options of 1 or 2 words that change what's on screen at once. With more options or longer names use `Dropdown`, and in a form with a save button use `Radio`. Example: "1 hour", "1 day", "1 week" over a chart. ([Primer](https://primer.style/product/components/segmented-control/guidelines/), [Geist](https://vercel.com/geist/switch))
- **R-PICK-7** `Dropdown` picks a value and shows it afterward. `Menu` runs a command and keeps its own label. Example: "Region: Helsinki" is a dropdown, "Export as CSV" is in a menu. ([Apple](https://developer.apple.com/design/human-interface-guidelines/pop-up-buttons), [Cloudscape](https://cloudscape.design/components/button-dropdown/))

## Views and navigation

- **R-PICK-8** If the same item can appear under two choices, use `SegmentedControl`; if it never can, use `Tabs`. Example: "All" and "Failing" are segments, "Logs" and "Settings" are tabs. ([Carbon](https://carbondesignsystem.com/components/tabs/usage/))
- **R-PICK-9** Use 2 to 6 `Tabs`, one level deep. For a seventh, merge two or make them pages in the `Sidebar`; a choice inside a tab is a `SegmentedControl`. ([Apple](https://developer.apple.com/design/human-interface-guidelines/tab-views), [Cloudscape](https://cloudscape.design/components/tabs/))
- **R-PICK-10** If it opens an address, give it an `href`, even when it looks like a button. If it changes something, use a `Button` with `onclick`, never a text link. Example: "Build log" is a link, "Restart app" is a button. ([Cloudscape](https://cloudscape.design/components/button/), [Geist](https://vercel.com/geist/button))

## Dialog, sheet, popover, menu or page

- **R-PICK-11** Use `Dialog` for one decision, or to create something with 1 to 4 fields, in one column with no tabs. Example: "Create app" with a name and a description. ([Cloudscape](https://cloudscape.design/patterns/resource-management/create/), [Primer](https://primer.style/product/components/dialog/guidelines/))
- **R-PICK-12** Use `Sheet` to read or edit an existing row, or to create something with 5 to 10 fields. Primer keeps forms out of side sheets; we allow them because people keep their place in the list. Example: a click on a task opens "Edit task". ([Geist](https://vercel.com/geist/sheet), [Cloudscape](https://cloudscape.design/patterns/resource-management/create/sub-resource-create/))
- **R-PICK-13** Use a page when it has tabs or steps, has more than 10 fields, or people will send each other the link. ([Primer](https://primer.style/product/components/dialog/guidelines/), [Apple](https://developer.apple.com/design/human-interface-guidelines/modality))
- **R-PICK-14** Use `Popover` for one small job with at most 3 controls, where a click outside loses nothing. Never put a warning in one. Example: a date range for a chart. ([Apple](https://developer.apple.com/design/human-interface-guidelines/popovers))
- **R-PICK-15** In a row, show a single action as a `Button` and put 2 or more in a `Menu`. Apple wants 3 before using a menu; our rows are too narrow for two labels. ([Geist](https://vercel.com/geist/button), [Apple](https://developer.apple.com/design/human-interface-guidelines/pull-down-buttons))
- **R-PICK-16** Only a `ConfirmDialog` may open on top of a `Dialog` or `Sheet`. Close the first one before opening anything else. ([Apple](https://developer.apple.com/design/human-interface-guidelines/modality), [Cloudscape](https://cloudscape.design/components/modal/))

## Status and messages

- **R-PICK-17** Use `StatusBadge` for what the system changes by itself and `Badge` for what stays until someone edits it. Example: "Running" is a status, "Owner" is a badge. ([Cloudscape](https://cloudscape.design/components/badge/))
- **R-PICK-18** In rows, give a `StatusBadge` `variant="plain"`, so a failure isn't lost among tinted pills. Use `StatusDot` with a `label` only where the word can't fit, like a collapsed `Sidebar`. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md), [Cloudscape](https://cloudscape.design/components/status-indicator/))
- **R-PICK-19** Use `Alert` for what is still true and a toast for what is over. Example: "Backups are failing" is an alert, "Backup restored" is a toast. ([Geist](https://vercel.com/geist/note), [Geist](https://vercel.com/geist/toast))
- **R-PICK-20** Skip the success toast when the result is already in view. Example: a flipped `ToggleRow` or a new row in the list needs none; "Changes saved" does. ([Primer](https://primer.style/product/ui-patterns/notification-messaging/))
- **R-PICK-21** If someone has to fix it, a toast isn't enough: add an `Alert` or a failed status that stays, with the next step. Example: the toast says "Build failed" and the row keeps "Failed" and a link to the log. ([Geist](https://vercel.com/geist/toast))
- **R-PICK-22** An error about one field goes in that `Field`'s `error`. An error about the whole form goes in an `Alert` above its buttons, and the form keeps what was typed. Example: "This name is taken" and "You've reached 10 apps". ([Cloudscape](https://cloudscape.design/patterns/general/errors/validation/), [Primer](https://primer.style/product/ui-patterns/saving/))

## Table, list or cards

- **R-PICK-23** Use `Table` when people compare 2 or more facts across the rows, or sort them. Example: apps with their status, requests and memory. ([Cloudscape](https://cloudscape.design/patterns/resource-management/view/), [Geist](https://vercel.com/geist/table))
- **R-PICK-24** Use a divided list in a `Card` when a row is a name, one line of detail and at most 2 controls, and nobody compares the rows. Example: members, each with a role `Dropdown`. ([Geist](https://vercel.com/geist/entity))
- **R-PICK-25** Use one `Card` per item only for 8 or fewer items that each show a picture or a chart. Cards that hold only text become a `Table`. ([Cloudscape](https://cloudscape.design/patterns/resource-management/view/))

## Buttons

- **R-PICK-26** `primary` is for the action the view exists for, `secondary` for the others, and `ghost` for actions repeated in rows and toolbars. Don't put `tinted` beside `primary`: both use the accent. ([Carbon](https://carbondesignsystem.com/components/button/usage/), [Apple](https://developer.apple.com/design/human-interface-guidelines/buttons))
- **R-PICK-27** Use `variant="danger"` only for the button that does the damage, in a `ConfirmDialog` or a `Card` with `tone="danger"`. Elsewhere the way in is a `MenuItem` with `danger`. ([Carbon](https://carbondesignsystem.com/patterns/common-actions/), [Apple](https://developer.apple.com/design/human-interface-guidelines/pull-down-buttons))
- **R-PICK-28** Use `IconButton` only for close, search, copy, refresh, previous, next and more. Every other action shows its words. Example: a rocket icon alone doesn't say "Deploy". ([Primer](https://primer.style/product/components/icon-button/guidelines/))
- **R-PICK-29** Hide an action the person can never use. Disable one they can unlock, and say how in visible text beside it. Example: "Add a payment method to create a second database." ([Cloudscape](https://cloudscape.design/patterns/general/disabled-and-read-only-states/))

## Confirm or undo

- **R-PICK-30** If the app can put it back, do it at once with an Undo toast (R-DIALOG-1, R-TOAST-2). If people do it daily and it can't be put back, build the undo before adding a dialog. ([Apple](https://developer.apple.com/design/human-interface-guidelines/alerts), [Primer](https://primer.style/product/components/confirmation-dialog/guidelines/))
- **R-PICK-31** Add `confirmText` when it deletes people's data or takes other things with it. For any other permanent loss, a plain `ConfirmDialog` is enough. Example: type the name to delete a database, not to delete an old access token. ([Cloudscape](https://cloudscape.design/patterns/resource-management/delete/))
- **R-PICK-32** Ask before closing a form only if something was typed, and name the loss. Example: "Discard changes". ([Cloudscape](https://cloudscape.design/patterns/general/unsaved-changes/))

## Waiting

- **R-PICK-33** Use `Skeleton` only the first time content loads. On a refresh or a new filter, keep the old content until the new one arrives. ([Carbon](https://carbondesignsystem.com/patterns/loading/))
- **R-PICK-34** Use `loading` on the `Button` that was pressed, `Progress` when it takes over 3 seconds (R-LOAD-2), and `Spinner` only for a short wait whose result has no known shape. Choose before it starts: never swap a `Spinner` for a `Progress` halfway. ([Geist](https://vercel.com/geist/spinner), [Apple](https://developer.apple.com/design/human-interface-guidelines/progress-indicators))

## Tooltip or text

- **R-PICK-35** Use a tooltip only to name an `IconButton` or add a detail people can do without, in at most 80 characters. What they need to finish goes in `hint`, because touch has no hover. ([Primer](https://primer.style/product/components/tooltip/guidelines/), [Apple](https://developer.apple.com/design/human-interface-guidelines/offering-help))

## Page anatomy

- **R-COMPOSE-1** Every route is one `Page` in the `AppFrame`. Stack it in this order: its title and `actions`, `Tabs`, alerts with errors first, filter bar, content. Leave out what you don't need, but never reorder. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md), [Cloudscape](https://cloudscape.design/components/alert/))
- **R-COMPOSE-2** `Page` holds at most 3 actions, left to right: a `Menu` for the rest, one secondary button or the `Dropdown` that sets the period for the whole page, then the primary one at the right edge. ([Cloudscape](https://cloudscape.design/components/header/), [Cloudscape](https://cloudscape.design/patterns/general/actions/global-actions/))
- **R-COMPOSE-3** On a detail page the title is the thing's own name, `Breadcrumbs` in `eyebrow` lead back to the list it came from, and its state and other facts go in `meta`. Example: "menu-planner" under "Apps", not "App details". ([Cloudscape](https://cloudscape.design/patterns/resource-management/details/))
- **R-COMPOSE-4** Pick the page width by content: `--page-narrow` for forms and settings, `--page-default` for lists and details, `--page-wide` for a side column, a wide table or logs. ([Orchard guide](../AGENTS.md), [Cloudscape](https://cloudscape.design/patterns/resource-management/create/single-page-create/))
- **R-COMPOSE-5** Space grows with each level: 8px between controls, 12px from a card title to its content, 16px between fields and cards, 24px between groups, 48px between sections with their own title. If two levels look the same, raise the outer one. ([Orchard guide](../AGENTS.md), [Cloudscape](https://cloudscape.design/foundation/visual-foundation/spacing/))
- **R-COMPOSE-6** A screen carries at most 3 loud things: its title, its primary button and whatever is wrong. When a fourth appears, make it `ghost`, `plain` or muted. ([Apple](https://developer.apple.com/design/human-interface-guidelines/buttons), [Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Cards

- **R-COMPOSE-7** One `Card` covers one subject. On a page with 2 or more, each has a noun as its `title`, except the danger card, which names its action. Example: "Storage", not "Manage your storage". ([Cloudscape](https://cloudscape.design/components/container/))
- **R-COMPOSE-8** Every `Card` on a page has the same `padding`: `md`. Use `lg` only for a card of `Metric`s, and `none` only when what's inside brings its own. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-COMPOSE-9** A `Card` with `href` or `onclick` has no buttons, links or fields inside. If it needs one, make its title the link instead. ([Cloudscape](https://cloudscape.design/components/tiles/))
- **R-COMPOSE-10** `actions` on a `Card` act on what's in it, at most 2 and never `primary`. `footer` holds the buttons that finish it. Example: "Add domain" in `actions`, "Save changes" in `footer`. ([Cloudscape](https://cloudscape.design/patterns/general/actions/incontext-actions/))

## Where buttons go

- **R-COMPOSE-11** Buttons that finish something sit at the bottom right, Cancel first and the action last. Primer puts them on the left on pages; we use one place for pages, dialogs, sheets and cards. ([Apple](https://developer.apple.com/design/human-interface-guidelines/alerts), [Primer](https://primer.style/product/ui-patterns/saving/))
- **R-COMPOSE-12** A destructive action comes last: after a `MenuSeparator` in a menu, in the last `Card` on a settings page. It never sits next to the primary button of a page. ([Cloudscape](https://cloudscape.design/components/button-dropdown/), [Geist](https://vercel.com/geist/menu))
- **R-COMPOSE-13** Keep a `Menu` to 10 items in at most 3 groups, most used first, with an `icon` on every item or on none. Past 10, move the rare ones to a settings page. ([Geist](https://vercel.com/geist/menu), [Apple](https://developer.apple.com/design/human-interface-guidelines/context-menus), [Primer](https://primer.style/product/components/action-menu/guidelines/))

## Forms

- **R-COMPOSE-14** Use one column, with `width="short"` when a value has at most 10 characters. Two fields share a row only when they are one value in two parts. Example: "From port" and "To port". ([Primer](https://primer.style/product/ui-patterns/forms/))
- **R-COMPOSE-15** From 6 fields, split them into titled cards of 2 to 5. A field that depends on a choice appears right under that choice. ([Cloudscape](https://cloudscape.design/patterns/resource-management/create/single-page-create/), [Primer](https://primer.style/product/ui-patterns/forms/))
- **R-COMPOSE-16** A create form asks only for what has no good default. The rest becomes settings afterward. Example: ask for the app's name and leave its memory at 512 MB. ([Cloudscape](https://cloudscape.design/patterns/resource-management/create/single-page-create/))
- **R-COMPOSE-17** Leave the submit button enabled while fields are wrong, check on submit, then recheck those fields as people type. It may be disabled only while a settings form has no changes. ([Cloudscape](https://cloudscape.design/patterns/general/errors/validation/), [Primer](https://primer.style/product/ui-patterns/forms/))

## Settings

- **R-COMPOSE-18** A `Card` either applies at once or has a save button, never both. Example: a name field and a `ToggleRow` go in separate cards. ([Primer](https://primer.style/product/ui-patterns/saving/))
- **R-COMPOSE-19** With 2 or more save buttons on a page, they are all `secondary`, and each saves only its own card. ([Primer](https://primer.style/product/ui-patterns/saving/))
- **R-COMPOSE-20** A `ToggleRow` label names what is true when it's on and never changes. If the change fails, flip it back and say so in a toast. Example: "Weekly summary", not "Turn on weekly summary". ([Geist](https://vercel.com/geist/toggle), [Cloudscape](https://cloudscape.design/components/toggle/))

## Lists and filters

- **R-COMPOSE-21** Order columns: name, status, other facts, then numbers with `numeric`, then `actions`. Order by what people look for, so a day's schedule starts with the time. ([Apple](https://developer.apple.com/design/human-interface-guidelines/layout))
- **R-COMPOSE-22** A click on a row opens it, so don't add a "View" button. Everything else goes in that row's `actions`. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md), [Carbon](https://carbondesignsystem.com/components/data-table/usage/))
- **R-COMPOSE-23** Add a filter bar from 10 items, in one row: search `Input`, one `SegmentedControl`, at most 2 `Dropdown`s, and a "Filters" `Popover` for the rest. Filters apply as they change, and a `ghost` "Clear" shows at the end only while something is filtered. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md), [Carbon](https://carbondesignsystem.com/patterns/filtering/))

## Detail pages

- **R-COMPOSE-24** Show everything on one page until people do 2 separate jobs there, then add `Tabs`, one job each. Never put things people compare in different tabs. Example: CPU and memory charts share a page. ([Cloudscape](https://cloudscape.design/patterns/resource-management/details/), [Cloudscape](https://cloudscape.design/patterns/resource-management/details/details-page-with-tabs/))
- **R-COMPOSE-25** A side column holds facts and links people can do without. The main column holds what they came to change, never the other way around. ([Cloudscape](https://cloudscape.design/patterns/general/secondary-panels/))

## Empty, loading and broken

- **R-COMPOSE-26** Only the part that failed shows an error: an `EmptyState` with `kind="error"` and `onretry` in its place, titled "Couldn't load apps". Never word a failed load like an empty one, because people would think their things are gone. An `Alert` is for a failed action, or when the old content stays. ([Primer](https://primer.style/product/ui-patterns/degraded-experiences/), [Cloudscape](https://cloudscape.design/patterns/general/empty-states/))
- **R-COMPOSE-27** With nothing created yet, the primary button moves from the `Page` into the `EmptyState`. With filters on, the only button there is a `secondary` one that clears them. ([Cloudscape](https://cloudscape.design/patterns/general/empty-states/), [Geist](https://vercel.com/geist/empty-state))

## Phones

- **R-COMPOSE-28** Below 900px, `AppFrame` slides its `Sidebar` in from the left when `open` is set. Don't build a second menu in a `Sheet`. Below 768px every `Popover` opens as a sheet from the bottom edge by itself, and the `Dropdown`s of a filter bar move into one behind a "Filters" button. ([Orchard guide](../AGENTS.md), [Apple](https://developer.apple.com/design/human-interface-guidelines/popovers))
- **R-COMPOSE-29** At 1024px and below a side column goes under the main one. Below 768px a `Table` keeps 2 or 3 columns: give the others `from`. What's hidden stays one tap away in the row's `Sheet` or page. ([Apple](https://developer.apple.com/design/human-interface-guidelines/layout))
- **R-COMPOSE-30** If a `SegmentedControl` doesn't fit on one line, use a `Dropdown` there. Never wrap or scroll it. ([Primer](https://primer.style/product/components/segmented-control/guidelines/))
