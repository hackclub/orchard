import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('processor and memory use warn at 80% and turn red at the limit, everywhere', () => {
	const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
	assert.match(read('./limit-tone.ts'), /capacityTone\(ratio, 0\.8, 1\)/);
	for (const path of [
		'../components/deployment/UsageCard.svelte',
		'../components/deployment/observe/MetricsView.svelte',
		'../../routes/[orgSlug=orgSlug]/usage/+page.svelte'
	]) {
		const source = read(path);
		assert.match(source, /limitTone\(/, path);
		assert.doesNotMatch(source, />= 0\.\d+ \? '(?:error|warning)'/, path);
	}
});
