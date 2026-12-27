# Apple: materials, focus and grouped lists

Read 2026-12-27.

What Apple's guidelines say about translucent surfaces, the way tvOS shows focus, and grouped lists. It adds to [apple-hig.md](apple-hig.md). The rules it led to are in [DESIGN.md](../../DESIGN.md).

## Materials

- Liquid Glass is a layer for controls and navigation that floats over the content. It isn't for the content itself, and too much of it distracts. ([Materials](https://developer.apple.com/design/human-interface-guidelines/materials))
- Regular glass blurs and adjusts what is behind it so text stays readable. The clear kind is for bright media, and wants a dark layer of about 35% behind it. ([Materials](https://developer.apple.com/design/human-interface-guidelines/materials))
- The older materials, ultra-thin to thick, separate things inside the content. Thicker gives better contrast, thinner keeps more of the context. ([Materials](https://developer.apple.com/design/human-interface-guidelines/materials))
- Text on a material uses vibrant label colors, in levels. The weakest level isn't for thin materials. ([Materials](https://developer.apple.com/design/human-interface-guidelines/materials))
- Content fades and blurs as it scrolls under a bar, which replaces a solid bar background. ([Materials](https://developer.apple.com/design/human-interface-guidelines/materials))
- Apple publishes no blur, saturation or tint values.

## tvOS focus

- An item has five states: unfocused, focused, highlighted, selected and unavailable. ([Focus and selection](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection))
- The focused item stands out by height, light and movement together. ([Focus and selection](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection))
- Focus never moves unless the person moves it. ([Focus and selection](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection))
- Macs and iPads use a ring for fields and a highlight for lists. ([Focus and selection](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection))
- A layered picture has 2 to 5 layers with a solid one at the back, and its shift is barely noticed. The front layer needs a margin, because it can be cropped as it moves. ([Images](https://developer.apple.com/design/human-interface-guidelines/images))
- A focused table row grows a little and can get round corners. ([Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables))
- Tiles sit 40 pt apart sideways and at least 100 pt apart downwards. The screen keeps 60 pt free at top and bottom and 80 pt at the sides. ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout))
- The picture sizes for the Top Shelf imply that a focused poster grows by 9 to 14%. This is our sum, Apple doesn't state it. ([Top Shelf](https://developer.apple.com/design/human-interface-guidelines/top-shelf))
- Apple publishes no tilt angle and no size for the highlight.
- With a pointer, the lift effect is a scale, a shadow, a highlight and a slight parallax. Hit areas that touch keep it from flickering. ([Pointing devices](https://developer.apple.com/design/human-interface-guidelines/pointing-devices))

## Grouped lists

- The grouped style separates rows with a header, a footer and extra space. ([Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables))
- A row that navigates keeps its highlight. A row that is a choice flashes, then shows a check mark. ([Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables))
- Three background levels exist for grouped content. ([Color](https://developer.apple.com/design/human-interface-guidelines/color))
- Apple doesn't publish the inset, radius or row height of an inset group. Ours are our own.

## Measured for our tokens

Each row is the lowest tint that keeps 4.5:1 over every backdrop, on a grid of 125 colors across sRGB. The tint is `#fffbfb` in light and `#241919` in dark.

| Text                                | Light     | Dark      |
| ----------------------------------- | --------- | --------- |
| Default                             | 53%       | 65%       |
| Default, on an 11% wash             | 59%       | 72%       |
| Muted                               | 78%       | 88%       |
| Faint                               | 90%       | 95%       |
| Link and status                     | 85 to 91% | 77 to 79% |
| Softer text mixed half with default | 64 to 69% | 71 to 79% |
| The same, on an 11% wash            | 70 to 76% | 79 to 88% |
| Focus ring in the accent, at 3:1    | 70%       | 68%       |

- A surface at full tint contrast for faint text is nearly solid, so mixing the softer text half way to the default is what lets the blur show.
- Fading a card to 85% over the page takes faint text from 5.7:1 to 4.1:1 in light. At 92% it stays at 4.8:1, and at 4.6:1 in dark.
- A white highlight of 4% over dark text areas leaves faint text at 4.7:1. At 6% it falls to 4.4:1.
- `corner-shape` works in Chromium from version 139, and not in Safari or Firefox. ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/corner-shape))

## What we take

- Four materials, with glass for navigation and overlays only.
- Tints set by the worst backdrop, and proven by a check.
- Lift, light and a small shift for tiles with pictures; a ring and a quiet lift for everything else.
- The size of the TV effect cut to 2%, since a desk is much closer than a sofa.
- Grouped lists with inset lines, for settings and details.
