import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanPaths, scanSource, scanTotals } from '../../../scripts/design-scan.mjs';

const dirty = `<script>const x = '<button>';</script>
<button class="btn btn-primary">Go</button>
<input class="input" />
<select></select><textarea></textarea>
<div style="color: #fff; background: var(--surface-bg)">
<style>.a { background: var(--status-error); border: 1px solid #aabbcc; }</style>
</div>`;

test('counts every kind of debt in a screen', () => {
	assert.deepEqual(scanSource(dirty, 'src/routes/x/+page.svelte'), {
		hexColors: 2,
		legacyTokens: 1,
		legacyClasses: 3,
		statusTextFills: 1,
		rawControls: 4
	});
});

test('ignores the library itself', () => {
	const counts = scanSource(dirty, 'apps/frontend/src/lib/components/ui/Button.svelte');
	assert.equal(counts.rawControls, 0);
	assert.equal(counts.legacyClasses, 0);
	assert.equal(scanSource(dirty, 'packages/ui/src/components/forms/X.svelte').rawControls, 0);
});

test('reports a count per path', () => {
	const root = mkdtempSync(join(tmpdir(), 'scan-'));
	mkdirSync(join(root, 'a', 'b'), { recursive: true });
	mkdirSync(join(root, 'c'));
	writeFileSync(join(root, 'a', 'b', 'One.svelte'), dirty);
	writeFileSync(join(root, 'c', 'Two.svelte'), '<button>ok</button>');
	const files = scanPaths(['a', 'c'], { root });
	assert.deepEqual(Object.keys(files).sort(), ['a/b/One.svelte', 'c/Two.svelte']);
	const totals = scanTotals(['a', 'c'], { root });
	assert.equal(totals.a.rawControls, 4);
	assert.equal(totals.c.rawControls, 1);
	assert.equal(totals.c.hexColors, 0);
});
