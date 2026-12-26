import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const src = resolve(import.meta.dirname, '../..');
const plainColour = /^(?:(?:color-mix|oklch|oklab|rgba?|hsla?|var)\(.*\)|#[\da-f]{3,8}|[a-z]+)$/is;

test('--focus-ring overrides are plain colours, except the one setup already had', () => {
	const overrides = globSync('**/*.{css,svelte}', { cwd: src }).flatMap((file) =>
		[...readFileSync(join(src, file), 'utf8').matchAll(/--focus-ring(?:-color)?:\s*([^;}]+)/g)].map(
			([, value]) => ({ file, value: value.trim() })
		)
	);
	assert.deepEqual(
		overrides.filter(({ value }) => !plainColour.test(value)),
		[
			{
				file: 'lib/components/setup/setup-step.css',
				value: '0 0 0 3px color-mix(in oklab, var(--setup-crimson) 28%, transparent)'
			}
		]
	);
});
