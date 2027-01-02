import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const src = resolve(import.meta.dirname, '../..');
const plainColour = /^(?:(?:color-mix|oklch|oklab|rgba?|hsla?|var)\(.*\)|#[\da-f]{3,8}|[a-z]+)$/is;

test('--focus-ring overrides are plain colours', () => {
	const overrides = globSync('**/*.{css,svelte}', { cwd: src }).flatMap((file) =>
		[...readFileSync(join(src, file), 'utf8').matchAll(/--focus-ring(?:-color)?:\s*([^;}]+)/g)].map(
			([, value]) => ({ file, value: value.trim() })
		)
	);
	assert.deepEqual(
		overrides.filter(({ value }) => !plainColour.test(value)),
		[]
	);
});

const rule = (selector: string) => {
	const css = readFileSync(join(src, 'app.css'), 'utf8');
	const found = css.match(new RegExp(`^${selector.replaceAll('.', '\\.')} \\{([^}]*)\\}`, 'm'));
	assert.ok(found, `${selector} has a rule`);
	return Object.fromEntries(
		found[1]
			.split(';')
			.map((line) => line.split(/:(.*)/s).map((part) => part?.trim()))
			.filter(([name]) => name)
	);
};

for (const selector of ['.ui-select:focus-visible', '.input:focus-visible'])
	test(`${selector} shows one neutral ring and no second edge`, () => {
		const focused = rule(selector);
		assert.equal(focused['border-color'], 'transparent');
		assert.equal(focused.outline, 'var(--focus-ring-width) solid var(--focus-ring-color)');
		assert.equal(focused['outline-offset'], '0');
		assert.equal(focused['box-shadow'], undefined);
	});

test('the focus ring colour is neutral in every scheme', () => {
	const tokens = ['semantic.css', 'materials.css']
		.map((file) => readFileSync(resolve(src, '../../../packages/ui/src/tokens', file), 'utf8'))
		.join('\n');
	const rings = [...tokens.matchAll(/--focus-ring:\s*([^;]+);/g)].map(([, value]) => value);
	assert.ok(rings.length > 0);
	assert.deepEqual(
		rings.filter((value) => /accent|button|primary|red|blue|green|amber/.test(value)),
		[]
	);
});
