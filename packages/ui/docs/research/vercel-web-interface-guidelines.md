# Vercel Web Interface Guidelines

Read 2026-12-25.

Read on the guidelines page and in the README of its public repository. The copy rules sit in a section the source itself marks as Vercel's own preference, not a universal rule.

## Focus and keyboard

- Every flow can be completed with the keyboard, following the WAI-ARIA patterns. ([Interactions](https://vercel.com/design/guidelines))
- Every focusable element shows a visible ring on `:focus-visible`; grouped controls use `:focus-within`. ([Interactions](https://vercel.com/design/guidelines))
- Sticky headers, footers and overlays never cover the focused element. ([Interactions](https://vercel.com/design/guidelines))
- Overlays trap focus while open and hand it back on close. ([Interactions](https://vercel.com/design/guidelines))

## Targets and input

- A control drawn smaller than 24px still gets a hit area of at least 24px; on mobile the minimum is 44px. ([Interactions](https://vercel.com/design/guidelines))
- Input text is at least 16px on mobile, so iOS doesn't zoom on focus. ([Interactions](https://vercel.com/design/guidelines))
- A checkbox or radio and its label form one target with no dead gap. ([Forms](https://vercel.com/design/guidelines))
- Every drag or swipe also works by click and by keyboard, unless the gesture is essential. ([Interactions](https://vercel.com/design/guidelines))
- Navigation is an `<a>`, never a button or a div. ([Interactions](https://vercel.com/design/guidelines))
- Modals and drawers contain their overscroll. ([Interactions](https://vercel.com/design/guidelines))

## Loading and feedback

- A busy button shows an indicator and keeps its original label. ([Interactions](https://vercel.com/design/guidelines))
- Spinners and skeletons wait about 150 to 300ms before appearing, then stay at least about 300 to 500ms. ([Interactions](https://vercel.com/design/guidelines))
- Skeletons have the final content's exact shape, so nothing shifts. ([Content](https://vercel.com/design/guidelines))
- Destructive actions ask for confirmation or offer Undo. ([Interactions](https://vercel.com/design/guidelines))
- Toasts and inline validation are announced through a polite live region. ([Interactions](https://vercel.com/design/guidelines))
- The first tooltip in a group is delayed; its neighbours then open at once. ([Interactions](https://vercel.com/design/guidelines))

## Motion

- Anything that moves has a reduced-motion variant. ([Animations](https://vercel.com/design/guidelines))
- Animate `transform` and `opacity`, not `width`, `height`, `top` or `left`. ([Animations](https://vercel.com/design/guidelines))
- List the animated properties; `transition: all` is never used. ([Animations](https://vercel.com/design/guidelines))
- User input can interrupt an animation, and motion starts from the element that caused it. ([Animations](https://vercel.com/design/guidelines))
- Automatic motion running over 5 seconds beside other content can be paused, stopped or hidden. ([Animations](https://vercel.com/design/guidelines))

## Forms

- Submit stays enabled until submission starts, then is disabled with a spinner while the request runs. ([Forms](https://vercel.com/design/guidelines))
- Errors sit next to their field, and a failed submit focuses the first one. ([Forms](https://vercel.com/design/guidelines))
- A placeholder is an example value ending in an ellipsis, never the only label. ([Forms](https://vercel.com/design/guidelines))

## Visual design and content

- A nested corner radius is no larger than its parent's, and the curves are concentric. ([Design](https://vercel.com/design/guidelines))
- Shadows have at least two layers, one ambient and one direct, paired with a semi-transparent border. ([Design](https://vercel.com/design/guidelines))
- Hover, active and focus states have more contrast than the resting state. ([Design](https://vercel.com/design/guidelines))
- Contrast is better judged with APCA than with WCAG 2. ([Design](https://vercel.com/design/guidelines))
- Status is never carried by color alone. ([Content](https://vercel.com/design/guidelines))
- Numbers meant for comparison use tabular figures. ([Content](https://vercel.com/design/guidelines))
- Empty, sparse, dense and error states are all designed, and each offers a next step. ([Content](https://vercel.com/design/guidelines))

## Copy

- Headings and buttons use Title Case in the product, sentence case on marketing pages. ([Copywriting](https://github.com/vercel-labs/web-interface-guidelines#copywriting))
- An error says how to get out of it, not just what broke. ([Copywriting](https://github.com/vercel-labs/web-interface-guidelines#copywriting))

## What we take

- Hit areas: 24px minimum, 44px on touch. ([Interactions](https://vercel.com/design/guidelines))
- Loading: a show delay plus a minimum visible time, and the label stays. ([Interactions](https://vercel.com/design/guidelines))
- Motion: `transform` and `opacity` only, no `transition: all`, always a reduced variant. ([Animations](https://vercel.com/design/guidelines))
- Nested corners: child no larger than parent, concentric. ([Design](https://vercel.com/design/guidelines))
- States gain contrast from rest to hover to active. ([Design](https://vercel.com/design/guidelines))
- Not taken: Title Case, which Carbon, Primer and Material all advise against. ([Copywriting](https://github.com/vercel-labs/web-interface-guidelines#copywriting))
