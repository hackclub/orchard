# Design brief

Orchard is where people deploy and run their apps. The interface is calm, quick and a little warm: a pale surface, one accent, round corners, and nothing on screen that does not help someone do the next thing.

## Look and feel

- Surfaces are quiet: app background, then surface, then raised, then sheet. Depth comes from the surface step and a soft shadow, not from borders everywhere.
- One accent (a warm red-orange by default) marks the primary action, the current place and links. Status colors (red, amber, green, blue) mean status and nothing else.
- Corners grow with size. A control is small and tight, a card rounder, a panel or sheet rounder still. Use the radius tokens, never a literal.
- Type is Allo for text and JetBrains Mono for code, ids and terminals. Few sizes, medium weight for emphasis.
- Motion is short and springy, and respects reduced motion.
- One grid. Every screen sits on the same page width and gutters, and spacing steps come from the scale.
- Light and dark are equals. Every screen is checked in both.

## Interface rules

1. No kicker lines: no small caps label above a title.
2. No tinted icon circles. An icon stands on its own.
3. Corners grow with size.
4. One grid for every screen.
5. Every control has a label or a tooltip. Icon-only buttons get both an accessible name and a tooltip.
6. Titles are never questions. "Your apps", not "What are you building?".
7. No walls of text. One short line of help, then the control.
8. No hex colors in components. Use semantic tokens.
9. No made-up data in the app. Empty states say what to do.

## Shared layout rules

- Every page has a title row: the title on the left, the page's primary action on the right. One primary button per view.
- Content sits in the page container, centered, with the shared gutter. Lists and tables take the full container width.
- Sections are separated by spacing and a heading, not stacked boxes. Use a card only when the content is a unit someone acts on.
- Forms are one column, label above the field, help under it, actions at the bottom right.
- At phone width the page is one column, the nav moves into a sheet or tab bar, and nothing scrolls sideways.
- Tables become stacked rows at phone width.
- Every screen needs a loading, empty, error and filled state.

## Docs app (`apps/ui-docs`)

The docs app is where designers and agents see every component and example screen, built only from the package's tokens.

- Left: the nav, grouped by forms, overlays, content, navigation, with the Orchard screens above them. Components are built from the route files, so a new page appears by existing.
- Top: the light/dark toggle and the accent control, which retints everything on the page live.
- Each component page: a title, one line of what it is for, live states in a grid (default, hover, focus, disabled, loading, error as they apply), then copyable usage.
- Each screen page: one full Orchard screen, with a switch for its loading, empty and error states and its code to copy.

## Screens

The screens copy Orchard's own pages, with the same layout and made-up data, so a change to a component is seen in context before it ships and an agent can start from a finished page.

- **Inside the app**: your apps, project, app, logs, database, jobs, one job, usage, members, organization settings and user settings, all in one shell with the sidebar.
- **On their own**: new app, sign in and setup.
