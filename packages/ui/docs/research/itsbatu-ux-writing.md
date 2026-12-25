# UX writing skill, Batuhan Karasakal

Read 2026-12-25.

Read on the skill page, its SKILL.md, and the budget constants in its linter script.

## Buttons and links

- A label is a verb plus the thing it acts on, in 1 to 4 words and at most 24 characters. ([The moments](https://www.itsbatu.com/skills/ux-writing/))
- Generic confirmations such as OK, Yes and Submit are out; Cancel, Close, Done, Next and Back can stand alone. ([The moments](https://www.itsbatu.com/skills/ux-writing/))
- Leave room for translation: German and Finnish run about 30 to 35 percent longer, so stretch strings by 35 percent and check that nothing truncates. ([The numbers](https://www.itsbatu.com/skills/ux-writing/), [SKILL.md](https://www.itsbatu.com/skills/ux-writing/files/SKILL.md))

## Dialogs and undo

- Confirm only what is both destructive and permanent; anything reversible happens at once and offers Undo for 5 to 8 seconds. ([The moments](https://www.itsbatu.com/skills/ux-writing/))
- A confirmation title names the action and the item in at most 8 words, never asks whether the person is sure, and the confirming button repeats its verb. ([The moments](https://www.itsbatu.com/skills/ux-writing/))
- The body takes at most 2 sentences: what else is lost and for whom, then that it can't be undone. ([The moments](https://www.itsbatu.com/skills/ux-writing/))

## Errors

- An error is at most 2 sentences and 140 characters: what happened, then how to fix it. ([The moments](https://www.itsbatu.com/skills/ux-writing/))
- Codes go on a quieter second line, and raw server or exception text is never the message. ([The style](https://www.itsbatu.com/skills/ux-writing/), [SKILL.md](https://www.itsbatu.com/skills/ux-writing/files/SKILL.md))
- A field error is one sentence that states what is needed, with an example, and no word that faults the person. ([The moments](https://www.itsbatu.com/skills/ux-writing/))

## Empty, waiting and done

- An empty state has a title of at most 6 words, 1 or 2 sentences on what belongs there, and a single primary action. ([The moments](https://www.itsbatu.com/skills/ux-writing/))
- An empty filter result quotes what didn't match and offers to clear the filters. ([The moments](https://www.itsbatu.com/skills/ux-writing/))
- A toast is one sentence of at most 10 words and 64 characters: the thing, a past-tense verb, then the place. ([The moments](https://www.itsbatu.com/skills/ux-writing/), [ux-writing.js](https://www.itsbatu.com/skills/ux-writing/files/scripts/ux-writing.js))
- Waiting text is one line with the work and the real count so far. ([The moments](https://www.itsbatu.com/skills/ux-writing/))

## Style

- Sentence case for buttons, titles, menus, tabs, labels and placeholders; only proper names keep capitals. ([The style](https://www.itsbatu.com/skills/ux-writing/))
- "Please" never appears in a control and at most once in a flow; an exclamation mark appears at most once per screen, only for success. ([The numbers](https://www.itsbatu.com/skills/ux-writing/))
- Sentences stay under 20 words at reading grade 8 or lower, with the meaning in the first two words. ([The numbers](https://www.itsbatu.com/skills/ux-writing/))
- Counts are numerals, and plurals come from plural rules rather than a bracketed s. ([The style](https://www.itsbatu.com/skills/ux-writing/))
- One concept has one name everywhere; delete is permanent, remove takes out of a container, archive can be undone. ([The style](https://www.itsbatu.com/skills/ux-writing/))
- A placeholder shows an example and never replaces the label or gives an instruction. ([The style](https://www.itsbatu.com/skills/ux-writing/))
- The linter also caps titles at 48 characters, labels at 4 words and 32 characters, tooltips at 14 words and 80 characters, and placeholders at 5 words and 32 characters. ([ux-writing.js](https://www.itsbatu.com/skills/ux-writing/files/scripts/ux-writing.js))

## What we take

- Buttons: verb and thing, 4 words and 24 characters at most, sentence case, no "please", with 35 percent room to grow.
- The confirm dialog takes an item name and a verb, and uses that verb in both title and button.
- Errors: 2 sentences and 140 characters, with a separate quiet slot for the code.
- Empty states: short title, 1 or 2 sentences, one primary action, and a separate form for filtered lists.
- Toasts: 64 characters, with Undo available for at least 5 seconds when the action can be reversed.
