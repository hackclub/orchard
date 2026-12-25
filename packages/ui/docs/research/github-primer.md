# GitHub Primer

Read 2026-12-25.

Token values come from the primer/primitives repository. The guessed address for a separate target-size page led to the Primer homepage, so target sizes come from the component docs and tokens.

## Focus

- The focus outline is 2px solid in the accent color, drawn 2px inside the edge. ([Focus tokens](https://github.com/primer/primitives/blob/main/src/tokens/component/focus.json5))
- The browser's indicator is never removed without a replacement that meets contrast in light, dark and high-contrast themes. ([Focus management](https://primer.style/accessibility/design-guidance/focus-management/))

## Control sizes and targets

- Controls are 24, 28, 32, 40 or 48px high, and 32px is the medium size. ([Size tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/size/size.json5))
- Side padding is 8px on the smallest control and 12px on the others. ([Size tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/size/size.json5))
- Buttons and menu items have a target of at least 24 by 24px, whatever their content. ([Button](https://github.com/primer/design/blob/main/content/components/button.mdx))
- On touch screens the minimum target is 44px. ([Coarse pointer tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/size/size-coarse.json5))
- Controls sit 8px apart with a mouse, and 12 to 16px apart on touch. ([Coarse pointer tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/size/size-coarse.json5))

## Radius and spacing

- Radius is 6px by default, for inputs and cards, and 12px for dialogs. ([Radius tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/size/radius.json5))
- A 3px radius is only for elements under 16px high; full rounding is for avatars and pills. ([Radius tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/size/radius.json5))
- The base scale is 2, 4, 6, 8, then steps of 4 up to 48, then 64, 80, 96, 112 and 128px. ([Base sizes](https://github.com/primer/primitives/blob/main/src/tokens/base/size/size.json5))
- Stacks use 8, 16 or 24px of padding and gap. ([Size tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/size/size.json5))

## Typography

- Body text is 16 or 14px at a 1.5 line height, and 12px at 1.625. ([Typography tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/typography/typography.json5))
- Titles are semibold: 32px at 1.5, 20px at 1.625, 16px at 1.5. ([Typography tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/typography/typography.json5))
- Lines run to about 80 characters at most. ([Typography](https://primer.style/product/getting-started/foundations/typography/))

## Motion

- 100ms for hover and focus, 200ms for state changes, 300ms for things entering. ([Motion tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/motion/motion.json5))
- 300ms is the ceiling for interface motion, and nothing in the interface passes 500ms. ([Motion tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/motion/motion.json5))
- Enters take 300ms and ease out; exits take 200ms and ease in. ([Motion tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/motion/motion.json5))
- Linear easing is only for constant motion, such as a spinner. ([Motion tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/motion/motion.json5))

## Contrast

- Text has at least 4.5:1, or 3:1 when large by the WCAG definition. ([Color considerations](https://primer.style/accessibility/design-guidance/color-considerations/))
- An input's border has 3:1 against its surroundings; without a border, its fill does. ([Color considerations](https://primer.style/accessibility/design-guidance/color-considerations/))
- A checkbox's selected state and any meaningful icon have 3:1. ([Color considerations](https://primer.style/accessibility/design-guidance/color-considerations/))
- High-contrast themes aim for 7:1 on most text and controls. ([Color usage](https://primer.style/product/getting-started/foundations/color-usage/))
- A link inside text is underlined, or has 3:1 against the words around it. ([Links](https://github.com/primer/design/blob/main/content/guides/accessibility/links.mdx))

## Loading and empty states

- Under 1 second, show nothing; from 1 to 3 seconds, show an indeterminate indicator. ([Loading](https://primer.style/product/ui-patterns/loading/))
- From 3 to 10 seconds, show real progress if possible; past 10 seconds, also move the work to the background. ([Loading](https://primer.style/product/ui-patterns/loading/))
- Loading indicators keep moving under reduced motion, but subtly, so the page doesn't look frozen. ([Loading](https://primer.style/product/ui-patterns/loading/))
- An empty state has a title, optional short text, one primary action and at most a text link below it. ([Empty states](https://primer.style/product/ui-patterns/empty-states/))

## Writing

- Labels and buttons are in sentence case, start with an imperative verb where they act, and have no punctuation. ([Content](https://primer.style/product/getting-started/foundations/content/))
- Errors are specific, never blame the reader or joke, and rarely apologize. ([Content](https://primer.style/product/getting-started/foundations/content/))
- Feedback repeats the word on the control that caused it: "transfer" stays "transfer". ([Content](https://primer.style/product/getting-started/foundations/content/))

## What we take

- Control heights near 24, 28, 32 and 40px, with a 44px target on touch. ([Size tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/size/size.json5))
- A 300ms ceiling, with exits at 200ms. ([Motion tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/motion/motion.json5))
- 3:1 on input borders and selected states. ([Color considerations](https://primer.style/accessibility/design-guidance/color-considerations/))
- The loading thresholds at 1, 3 and 10 seconds. ([Loading](https://primer.style/product/ui-patterns/loading/))
- Under reduced motion, loading indicators stay visible and calm down. ([Loading](https://primer.style/product/ui-patterns/loading/))
- Feedback reuses the control's own verb. ([Content](https://primer.style/product/getting-started/foundations/content/))
