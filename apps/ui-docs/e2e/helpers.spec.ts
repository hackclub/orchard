import { expect, test } from '@playwright/test';
import { everyMode, expectAllFocusable } from './helpers';

const page = (css: string) => `<style>
  button, input { outline: none; box-shadow: none; }
  [role=row] { position: relative; }
  [role=row]::after { content: ''; opacity: 0; transition: opacity 0.1s; }
  ${css}
</style>
<div role="row"><button>Row</button><span>web</span></div>
<label><input type="radio" name="plan" /><span class="dot">Plan</span></label>`;

const ROW = '[role=row]:has(:focus-visible)::after { opacity: 1; }';
const DOT = ':focus-visible ~ .dot { box-shadow: 0 0 0 3px red; }';

test('focus shown by the row or beside the control counts', everyMode, async ({ page: tab }) => {
  await tab.setContent(page(ROW + DOT));
  await expectAllFocusable(tab);
});

test('a control that shows no focus anywhere is reported', everyMode, async ({ page: tab }) => {
  await tab.setContent(page(ROW));
  await expect(expectAllFocusable(tab)).rejects.toThrow('<input> : no visible focus indicator');
  await tab.setContent(page(DOT));
  await expect(expectAllFocusable(tab)).rejects.toThrow('<button> Row: no visible focus indicator');
});
