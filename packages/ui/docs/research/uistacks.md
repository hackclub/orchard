# UI Stacks

Read 2026-12-25.

A large set of animated React components, blocks and templates.

## Accessibility

- The page reports counts, not promises: 581 of 620 components show visible focus and 609 respond to reduced motion. ([Accessibility](https://uistacks.dev/docs/accessibility))
- It also lists what remains the job of whoever uses the components. ([Accessibility](https://uistacks.dev/docs/accessibility))
- Reduced motion jumps to the end state and stops loops. ([Accessibility](https://uistacks.dev/docs/accessibility))

## Theming

- Every color and shadow is a variable, and a theme is one block of CSS. ([Theming](https://uistacks.dev/docs/theming))
- Names follow roles: three text levels, three surface levels, and each status with a soft and a text form. ([Theming](https://uistacks.dev/docs/theming))
- Dark is one class that works on any parent. ([Theming](https://uistacks.dev/docs/theming))
- The appearance picker gives back the CSS for what was picked. ([Theming](https://uistacks.dev/docs/theming))

## Components

- A tooltip opens after 300 ms, stays open while the pointer is on it, closes on Escape, and doesn't open from a mouse click. ([Tooltip](https://uistacks.dev/components/tooltip))
- The tooltip has a one-line size and a card up to 240 px wide, and can show a shortcut as keys. ([Tooltip](https://uistacks.dev/components/tooltip))
- A hover card opens after 500 ms and gives 200 ms to reach it. ([Full docs text](https://uistacks.dev/llms-full.txt))
- Toasts last 4 s with 3 visible; an undo stays 6 s, and hover or focus holds it. ([Full docs text](https://uistacks.dev/llms-full.txt))
- Hold to confirm fills in about a second, and letting go early, leaving or Escape cancels it. ([Full docs text](https://uistacks.dev/llms-full.txt))

## Docs presentation

- When to use is two short lists, good fit and poor fit, and the second names the alternative. ([Tooltip](https://uistacks.dev/components/tooltip), [Frosting chatbox](https://uistacks.dev/components/frosting-chatbox))
- Keyboard behavior is a two-column table: key, and what it does. ([Tooltip](https://uistacks.dev/components/tooltip))
- The stage toolbar has Preview and Code, look, desktop or phone width, full screen, replay and theme. ([Tooltip](https://uistacks.dev/components/tooltip), [Frosting chatbox](https://uistacks.dev/components/frosting-chatbox))
- The nav groups components by job and shows a count for each group. ([Tooltip](https://uistacks.dev/components/tooltip))

## What we take

- A test that counts focus and reduced-motion coverage, so the claim stays true.
- A key table on every interactive component page.
- Undo that waits while hovered or focused.
- Preview width and theme switches on the stage, separate from the page's own.
