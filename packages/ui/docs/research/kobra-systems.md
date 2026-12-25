# Kobra

Read 2026-12-25.

A React component library installed through shadcn, documented as a three-pane workbench.

## Style

- The base is neutral gray; color means something, and the status hues share one lightness. ([House style](https://kobra.systems/llms.txt))
- Body text is 14 px and secondary text 13, in two weights, with headings rarely above 20. ([House style](https://kobra.systems/llms.txt))
- Text lines stay around 60 characters. ([House style](https://kobra.systems/llms.txt))
- One radius family has a 10 px base and 4 px steps, and nested corners stay concentric. ([House style](https://kobra.systems/llms.txt))
- An edge is one hairline, or a ring at about 10% opacity, before any shadow. ([House style](https://kobra.systems/llms.txt))
- There is one focus ring, 3 px at 50%, and its color clears 3:1. ([House style](https://kobra.systems/llms.txt))

## Motion

- Entrances take 150-250 ms on (.23,1,.32,1); exits are shorter on (.4,0,.6,1). ([House style](https://kobra.systems/llms.txt))
- Only transform, opacity and filter move. ([House style](https://kobra.systems/llms.txt))
- Press scales the surface to about 0.99 while the label holds still. ([House style](https://kobra.systems/llms.txt))

## States

- A busy button keeps its word and isn't disabled. ([House style](https://kobra.systems/llms.txt))
- A skeleton has the size of what replaces it, and an empty state names the next step. ([House style](https://kobra.systems/llms.txt))
- Numbers that change use tabular figures. ([House style](https://kobra.systems/llms.txt))

## Docs presentation

- Nav on the left, a full-height stage in the middle, and an inspector on the right. ([Button](https://kobra.systems/components/button), [Input OTP](https://kobra.systems/components/input-otp), [Toast](https://kobra.systems/components/toast))
- The inspector puts live controls directly above the props table, so trying and reading happen together. ([Button](https://kobra.systems/components/button))
- Code opens in a drawer under the stage, one tab per file, with replay and copy. ([Button](https://kobra.systems/components/button))
- The toast demo has one button per state: message, action, promise, success, error, warning, info. ([Toast](https://kobra.systems/components/toast))
- Search in the nav opens with a single key. ([Button](https://kobra.systems/components/button))

## What we take

- Playground controls directly above the props they change.
- Status colors matched in lightness, so none shouts louder.
- One trigger per state for things that only appear on an event, like toasts.
- Skeletons sized to the real content.
