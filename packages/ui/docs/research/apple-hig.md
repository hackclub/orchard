# Apple Human Interface Guidelines

Read 2026-12-25.

Sizes are in points, as Apple gives them; ratios marked "derived" are our arithmetic on Apple's figures. The pages read give no motion durations, easing curves, focus ring width or offset, web margins or spacing grid, so those rules need another source.

## Layout

- Align related items on shared edges and use indentation only for items that belong to the one above. ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout))
- Show grouping with space, a container shape or a separator line. ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout))
- Hide secondary choices behind a disclosure, menu or nested view when a screen gets crowded. ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout))
- Pick a layout from the space available, not the device type, and keep every function when the space shrinks. ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout))
- Let rows and containers grow in height, and side-by-side items stack, when text gets larger. ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout))

## Typography

- Text on macOS defaults to 13 pt and never goes below 10 pt; on iOS and iPadOS it is 17 pt and 11 pt. ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- macOS size/line height: large title 26/32, title 1 22/26, title 2 17/22, title 3 15/20, headline and body 13/16, callout 12/15, subheadline 11/14, footnote and captions 10/13. ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- iOS size/line height at the default setting: large title 34/41, title 1 28/34, title 2 22/28, title 3 20/25, headline and body 17/22, callout 16/21, subhead 15/20, footnote 13/18, captions 12/16 and 11/13. ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- Line height is a ratio of about 1.18 to 1.33 across the macOS steps (derived), and body text on iOS is about 1.29 (derived). ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- On macOS the headline has the same 13/16 metrics as body and stands out by weight alone. ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- Emphasis on macOS is bold for the large title and titles 1 and 2, and semibold for title 3, body, callout and subheadline. ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- San Francisco on macOS is tracked by size: +12/1000 em at 10 pt, 0 at 12, -6 at 13, -26 at 17, -12 at 22, +8 at 26. ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- Stay with regular, medium, semibold and bold; avoid the thin and light weights, above all at small sizes. ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- Don't tighten line height where three or more lines of text show; loosen it for wide columns and long passages. ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- Keep truncation to a minimum as text grows, and give people a way to read whatever is cut. ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography))

## Color

- Give one color one meaning: the color of interactive text must not also style plain text. ([Color](https://developer.apple.com/design/human-interface-guidelines/color))
- Define every custom color for light and dark, plus a clearly stronger increased-contrast variant of each. ([Color](https://developer.apple.com/design/human-interface-guidelines/color))
- Name colors by purpose and use them only for it: a separator color is never a text color, a label color never a background. ([Color](https://developer.apple.com/design/human-interface-guidelines/color))
- Back up any state or meaning shown in color with text or a shape. ([Color](https://developer.apple.com/design/human-interface-guidelines/color))
- Emphasize the primary action with a colored background, not colored text, and don't fill several controls at once. ([Color](https://developer.apple.com/design/human-interface-guidelines/color))
- iOS uses three background levels: the view, a group in it, and a group inside that group. ([Color](https://developer.apple.com/design/human-interface-guidelines/color))

## Accessibility

- Contrast is at least 4.5:1 for text up to 17 pt, and 3:1 for 18 pt text or bold text, checked separately in light and dark. ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))
- Controls on macOS default to 28x28 pt with a 20x20 pt minimum; on iOS and iPadOS, 44x44 and 28x28. ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))
- Leave about 12 pt of padding around controls that have a visible bezel, and about 24 pt around the edges of those without. ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))
- Text can be enlarged by at least 200 percent. ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))
- Everything works from the keyboard alone, without taking over system shortcuts. ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))
- Prefer an explicit dismiss to views that close themselves on a timer. ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))

## Motion

- With reduced motion on, cut automatic and repeating animation, swap movement on any axis for a fade, damp spring bounce and don't animate blur. ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))
- Never let motion be the only carrier of a message. ([Motion](https://developer.apple.com/design/human-interface-guidelines/motion))
- Keep feedback animation brief, and leave frequent interactions without added motion. ([Motion](https://developer.apple.com/design/human-interface-guidelines/motion))
- Don't make people wait for an animation; it can be interrupted. ([Motion](https://developer.apple.com/design/human-interface-guidelines/motion))
- A view leaves along the same path it came in on. ([Motion](https://developer.apple.com/design/human-interface-guidelines/motion))

## Buttons and loading

- A button's hit region is at least 44x44 pt as a general rule, which is stricter than the macOS control sizes on the Accessibility page. ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons))
- Use one or two prominent buttons per view, and mark the preferred one by style, never by size. ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons))
- Every custom button has a pressed state, and a destructive button never gets the primary role. ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons))
- Show a slow action's progress inside its button, optionally with a label for the work under way. ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons))
- Show placeholders right away while content loads; use a determinate indicator when the duration is known and an indeterminate one when it isn't. ([Loading](https://developer.apple.com/design/human-interface-guidelines/loading))

## Alerts

- Interrupt only for uncommon actions that can't be undone, not for information or for common undoable deletes. ([Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts))
- An alert has a specific title of at most two lines, optional short text and at most three buttons of one or two words. ([Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts))
- The default button is trailing in a row or top in a stack; Cancel is leading or bottom, is always called Cancel, is never the default, and Escape does the same. ([Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts))

## Writing

- Start button and link labels with a verb, and name a link's destination. ([Writing](https://developer.apple.com/design/human-interface-guidelines/writing))
- Choose one capitalization style per element type and keep it; Apple's own pages differ, with title style on Buttons and sentence style on Alerts. ([Writing](https://developer.apple.com/design/human-interface-guidelines/writing), [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts))
- Place an error next to its cause and state the fix, without blame, interjections or "we". ([Writing](https://developer.apple.com/design/human-interface-guidelines/writing))
- An empty screen offers the next action as a button or link, and holds nothing people will need later. ([Writing](https://developer.apple.com/design/human-interface-guidelines/writing))

## What we take

- Contrast tests on every text pair in both themes: 4.5:1 by default, 3:1 only for large or bold text.
- Control heights around 28 with a hard floor of 20 for pointer use, growing to a 44 hit area on touch.
- A dense type scale near the macOS steps, with 13 as the interface default and nothing under 10.
- Tighter line height for single-line interface text, looser for anything that runs to three lines.
- Reduced motion replaces movement with a fade and stops repeating animation.
- One filled primary button per view, same-size buttons in a row, and a pressed state on all of them.
