# Bencho

Read 2026-12-25.

A collection of live, tunable React blocks and small interactions.

## Component craft

- A chip that gets chosen swaps its plus for a tick and fills with color at the same width, so nothing around it moves. ([Filter chips](https://bencho.dev/blocks/filter-chips))
- Secrets are revealed by holding, by pointer or by Space or Enter, and hide the moment you let go. ([Key reveal](https://bencho.dev/blocks/key-reveal))
- The first and last four characters of a key stay visible, so it can be recognized while hidden. ([Key reveal](https://bencho.dev/blocks/key-reveal))
- A bar strip can be scrubbed with the pointer or arrow keys, and its legend spells each color out with a count. ([Block index](https://bencho.dev/llms.txt))

## Motion

- Slow in, instant out: letters appear 35 ms apart, and hiding has no animation. ([Key reveal](https://bencho.dev/blocks/key-reveal))
- The curve (.22,1,.36,1) recurs across the blocks' styles. ([Home](https://bencho.dev/))
- The stylesheet carries reduced-motion overrides block by block instead of a single global switch. ([Home](https://bencho.dev/))

## Docs presentation

- A block page is a large stage with a panel of controls on its right. ([Filter chips](https://bencho.dev/blocks/filter-chips), [Key reveal](https://bencho.dev/blocks/key-reveal))
- Controls match the kind of value: a menu for options, a slider for levels, each showing its current value and unit. ([Filter chips](https://bencho.dev/blocks/filter-chips), [Key reveal](https://bencho.dev/blocks/key-reveal))
- The controls are the props: the table below lists the same names with type, default, meaning and allowed range. ([Key reveal](https://bencho.dev/blocks/key-reveal), [Filter chips](https://bencho.dev/blocks/filter-chips))
- Preview and Code switch in place above the stage; play, save and copy link sit in its corner. ([Filter chips](https://bencho.dev/blocks/filter-chips))
- The docs are one page of short numbered steps: take the code, install, add tokens once, render. ([Docs](https://bencho.dev/docs))

## Theming

- Blocks never name a color; they read a few CSS variables. ([Docs](https://bencho.dev/docs))
- Theme follows the system unless an attribute on any parent sets it. ([Docs](https://bencho.dev/docs))

## What we take

- Playground controls generated from the same list as the props table.
- State changes that keep the control's width.
- Hold to reveal, instant hide, with keyboard support, for secrets.
- Theme set on any parent, so one preview can be dark on a light page.
