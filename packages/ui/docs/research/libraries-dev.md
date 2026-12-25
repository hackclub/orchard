# Libraries.dev

Read 2026-12-25.

A set of open-source effect libraries for AI interfaces, by the maker of Transitions.dev.

## Waiting states

- Show no effect for a wait under 2 s. ([Orbs reference](https://libraries.dev/llms/thinking-orbs.md))
- Put the indicator beside text that names the activity. ([Orbs reference](https://libraries.dev/llms/thinking-orbs.md))
- Known progress gets a progress bar and a loading page gets skeletons, not an activity indicator. ([Orbs reference](https://libraries.dev/llms/thinking-orbs.md))
- Animate one active step at a time, never a crowd. ([Orbs reference](https://libraries.dev/llms/thinking-orbs.md))
- Draw the 20 px and 64 px sizes separately instead of scaling one. ([Orbs reference](https://libraries.dev/llms/thinking-orbs.md))

## Motion

- Steps in the stylesheet: 80 ms micro, 150 quick, 250 fast, 350 medium, 400 slow, 500 very slow, with a 40 ms stagger. ([Thinking orbs](https://libraries.dev/orbs))
- Dropdowns open in 250 ms and close in 150; a resize takes 300. ([Thinking orbs](https://libraries.dev/orbs))
- Smooth moves use (.22,1,.36,1); overshoot has its own named curves. ([Thinking orbs](https://libraries.dev/orbs))

## Accessibility

- Reduced motion turns a change into an instant one. ([Accessibility](https://libraries.dev/accessibility))
- State is also in the markup or text, and decorative layers are hidden from screen readers. ([Accessibility](https://libraries.dev/accessibility))
- An effect wraps an element without changing what the element is. ([Accessibility](https://libraries.dev/accessibility))
- Loops pause when they are off screen. ([Accessibility](https://libraries.dev/accessibility))

## Docs presentation

- The example grid shows every state live, next to the label it would have in a product. ([Thinking orbs](https://libraries.dev/orbs))
- The playground has state, size and level controls, and its snippet lists only the settings changed from the default. ([Thinking orbs](https://libraries.dev/orbs))
- A theme set to auto reads the nearest themed parent, then the system, and updates live. ([Orbs reference](https://libraries.dev/llms/thinking-orbs.md))
- Previous and next arrows sit beside the title. ([Thinking orbs](https://libraries.dev/orbs))

## What we take

- Which waiting indicator to use, decided by length and by whether progress is known.
- Loops that stop off screen and under reduced motion.
- Snippets that show only the props that differ from the default.
- A state gallery at the top of a component page.
