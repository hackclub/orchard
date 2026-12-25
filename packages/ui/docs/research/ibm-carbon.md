# IBM Carbon

Read 2026-12-25.

The list of recommended action labels is loaded by a script and could not be read; only its introduction was. The writing rules come from the website's repository, because the old writing-style page now redirects to a short overview.

## Motion

- 70ms for button and toggle feedback, 110ms for fades. ([Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview))
- 150ms for small expansions and short moves, 240ms for expansions and toasts. ([Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview))
- 400ms for large expansions and important notifications, 700ms for dimming the background. ([Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview))
- Duration grows with distance and size, but not in proportion. ([Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview))
- Productive motion is for getting tasks done; expressive motion is kept for rare, significant moments. ([Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview))
- Productive curves: standard (0.2, 0, 0.38, 0.9), entrance (0, 0, 0.38, 0.9), exit (0.2, 0, 1, 0.9). ([Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview))
- Expressive curves: standard (0.4, 0.14, 0.3, 1), entrance (0, 0, 0.3, 1), exit (0.4, 0.14, 1, 1). ([Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview))
- Staggered items follow each other by 20ms, and the whole sequence ends within 500ms. ([Choreography](https://www.carbondesignsystem.com/building-blocks/foundations/motion/choreography))

## Spacing and grid

- The spacing scale is 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96 and 160px. ([Spacing](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview))
- The grid counts in 8px units; breakpoints are 320, 672, 1056, 1312 and 1584px. ([2x Grid](https://www.carbondesignsystem.com/building-blocks/foundations/2x-grid/overview))

## Sizes and radius

- Buttons are 24, 32, 40 or 48px high, and one group never mixes sizes. ([Button](https://www.carbondesignsystem.com/building-blocks/core/components/button/specifications))
- Text inputs are 32, 40 or 48px high. ([Text input](https://www.carbondesignsystem.com/building-blocks/core/components/text-input/specifications))
- Table rows are 24, 32, 40, 48 or 64px high, and the header row matches the body rows. ([Data table](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/specifications))
- Interactive icons have a touch target of at least 44px, padded out if needed. ([Icons](https://www.carbondesignsystem.com/building-blocks/foundations/icons/guidelines))
- Radius steps are 0, 2 (tags), 4 (inputs, cards), 8 (panels, modals), 16, 24 and full. ([Layout tokens](https://github.com/carbon-design-system/carbon/blob/main/packages/layout/tokens/layout.tokens.json))

## Type

- Product screens use a 14px base; editorial pages use 16px. ([Type sets](https://www.carbondesignsystem.com/building-blocks/foundations/typography/type-sets))
- Labels and helper text are 12px on a 16px line. ([Type sets](https://www.carbondesignsystem.com/building-blocks/foundations/typography/type-sets))
- 14px body text has a line height of 1.29 in components and 1.43 in longer passages. ([Type styles](https://github.com/carbon-design-system/carbon/blob/main/packages/type/src/styles.ts))
- Heading line height falls with size: 1.43 at 14px, 1.5 at 16px, 1.4 at 20px, 1.29 at 28px, 1.25 at 32px. ([Type styles](https://github.com/carbon-design-system/carbon/blob/main/packages/type/src/styles.ts))

## Focus and contrast

- The standard focus outline is 2px solid, drawn 2px inside the edge. ([Focus outline](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/utilities/_focus-outline.scss))
- Text has at least 4.5:1; large text, from 24px regular or 19px semibold, has at least 3:1. ([Color accessibility](https://www.carbondesignsystem.com/building-blocks/foundations/accessibility/color))
- Component boundaries and state indicators have at least 3:1 against what they touch. ([Color accessibility](https://www.carbondesignsystem.com/building-blocks/foundations/accessibility/color))

## Empty and loading

- An empty state has a positively worded title, a body giving the next action and one primary action; anything secondary is a link below. ([Empty states](https://www.carbondesignsystem.com/building-blocks/core/patterns/empty-states))
- When several empty states can show at once, their buttons drop to a quieter style. ([Empty states](https://www.carbondesignsystem.com/building-blocks/core/patterns/empty-states))
- Skeletons stand in for containers and data for a few seconds at most, not for buttons, inputs or toggles. ([Loading](https://www.carbondesignsystem.com/building-blocks/core/patterns/loading))
- Toasts, menus and modals never appear as skeletons, though content inside a modal can. ([Loading](https://www.carbondesignsystem.com/building-blocks/core/patterns/loading))

## Buttons and writing

- One primary button per screen, not counting the header, a modal or a side panel. ([Button guidelines](https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines))
- All interface text is in sentence case, never title case or all caps. ([Writing style](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/guidelines/content/writing-style.mdx))
- Leave out "please" and "thank you", and address the reader as "you". ([Writing style](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/guidelines/content/writing-style.mdx))
- At most one exclamation mark per screen, and only for good news. ([Writing style](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/guidelines/content/writing-style.mdx))

## What we take

- Motion steps tied to distance, starting near 70 to 110ms for feedback. ([Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview))
- 14px as the product base size, with a looser line height once text wraps. ([Type sets](https://www.carbondesignsystem.com/building-blocks/foundations/typography/type-sets))
- 3:1 for control boundaries and state indicators. ([Color accessibility](https://www.carbondesignsystem.com/building-blocks/foundations/accessibility/color))
- One size per button group, one primary per screen. ([Button guidelines](https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines))
- Skeletons for containers and data only. ([Loading](https://www.carbondesignsystem.com/building-blocks/core/patterns/loading))
- Sentence case and no "please". ([Writing style](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/guidelines/content/writing-style.mdx))
