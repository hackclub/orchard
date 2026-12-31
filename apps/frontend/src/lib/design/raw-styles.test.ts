import test from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FRONTEND_ROOT, STYLE_KEYS, rawStyles, scanStyles } from '../../../scripts/design-scan.mjs';

const FILES = globSync('src/**/*.{svelte,css}', { cwd: FRONTEND_ROOT }).sort();

for (const key of STYLE_KEYS) {
	test(`no orchard style sets ${key}`, () => {
		assert.ok(FILES.length > 200);
		const found = FILES.flatMap((file) =>
			rawStyles(readFileSync(join(FRONTEND_ROOT, file), 'utf8'), file)
				.filter((raw) => raw.key === key)
				.map((raw) => `${file}: ${raw.prop}: ${raw.value}`)
		);
		assert.deepEqual(found, []);
	});
}

const count = (key: (typeof STYLE_KEYS)[number], source: string, file = 'X.svelte') =>
	scanStyles(source, file)[key];

test('raw values are found in styles, attributes, classes and transitions', () => {
	assert.equal(count('rawRadii', '.a { border-radius: 9px; }', 'a.css'), 1);
	assert.equal(count('rawRadii', '<style>.a { border-top-left-radius: 0.6rem; }</style>'), 1);
	assert.equal(count('rawSpacing', '<style>.a { padding: 0.75rem var(--gap-row); }</style>'), 1);
	assert.equal(count('rawSpacing', '<p style="gap: 10px">Hi</p>'), 1);
	assert.equal(count('rawDurations', '<style>.a { transition: opacity 200ms ease; }</style>'), 1);
	assert.equal(count('rawDurations', '<p transition:fade={{ duration: 150 }}>Hi</p>'), 1);
});

test('raw values are found in style expressions', () => {
	const bar =
		'<div style={`width: ${value}%; transition: width var(--dur-fast) linear; color: ${on ? "red" : "blue"};`}></div>';
	assert.equal(count('rawDurations', bar), 1);
	assert.equal(count('rawSpacing', "<p style={open ? 'gap: 10px' : 'gap: 12px'}>Hi</p>"), 2);
	assert.equal(count('rawSpacing', "<p style=\"color: red; {open ? 'gap: 10px' : ''}\">Hi</p>"), 1);
	assert.equal(
		count('rawSpacing', "<p style={`color: red; ${open ? 'gap: 10px' : ''}`}>Hi</p>"),
		1
	);
	assert.equal(
		count('rawSpacing', "<p style:gap={size === '9px' ? '10px' : 'var(--space-2)'}>Hi</p>"),
		1
	);
});

test('values set at run time pass', () => {
	const source = '<p style={`height: ${size}px; gap: ${gap}px; padding: ${pad}`}>Hi</p>';
	assert.deepEqual(scanStyles(source, 'X.svelte'), {
		rawRadii: 0,
		rawSpacing: 0,
		rawSizes: 0,
		rawDurations: 0,
		rawType: 0
	});
});

test('spacing classes are read only from class values', () => {
	assert.equal(count('rawSpacing', '<path d="m-9 0 9 9" />'), 0);
	assert.equal(count('rawSpacing', '<p title="gap-7">Set gap-7 or p-9</p>'), 0);
	assert.equal(count('rawSpacing', "<p class=\"gap-7 {open ? 'p-9' : ''}\">Hi</p>"), 2);
	assert.equal(count('rawSpacing', "<p class={['m-9', open && 'gap-7']}>Hi</p>"), 2);
	assert.equal(count('rawSpacing', '<p class:p-9={open}>Hi</p>'), 1);
	assert.equal(count('rawSpacing', '<Menu triggerClass="gap-[7px]" />'), 1);
});

test('text in quotes does not hide later rules', () => {
	const css = `.a::before { content: "("; } .b::after { content: '};\\''; } .c { border-radius: 9px; gap: 10px; }`;
	assert.equal(count('rawRadii', css, 'a.css'), 1);
	assert.equal(count('rawSpacing', css, 'a.css'), 1);
});

test('a live loop does not excuse the animations listed beside it', () => {
	const css = '.a { animation: spin 1s linear infinite, enter 200ms ease; }';
	assert.equal(count('rawDurations', css, 'a.css'), 1);
	assert.equal(count('rawDurations', '.a { animation: spin 1s linear infinite; }', 'a.css'), 0);
});

test('a control is a capsule and a surface is a soft squircle, never the other way round', () => {
	const css = (radius: string, shape = '') =>
		count('rawRadii', `.a { border-radius: ${radius}; ${shape} }`, 'a.css');
	const scaled = (name: string) => `calc(var(--radius-${name}) * var(--corner-scale))`;
	const capsule = 'corner-shape: var(--corner-capsule);';
	const surface = 'corner-shape: var(--corner);';
	for (const name of ['mark', 'mark-sm', 'control', 'control-lg', 'switch', 'strip']) {
		assert.equal(css(`var(--radius-${name})`, capsule), 0, name);
		assert.equal(css(`var(--radius-${name})`), 1, name);
		assert.equal(css(`var(--radius-${name})`, surface), 1, name);
		assert.equal(css(scaled(name), surface), 1, name);
	}
	for (const name of ['card', 'panel', 'sheet', 'tile-md', 'check']) {
		assert.equal(css(scaled(name), surface), 0, name);
		assert.equal(css(scaled(name)), 1, name);
		assert.equal(css(scaled(name), capsule), 1, name);
		assert.equal(css(`var(--radius-${name})`), 1, name);
	}
	assert.equal(css('var(--radius-pill)'), 0);
});

test('an icon box is a tile, and only a control or a dot is a circle', () => {
	const css = (rest: string, selector = '.a') =>
		count(
			'rawRadii',
			`${selector} { border-radius: var(--radius-control); corner-shape: var(--corner-capsule); ${rest} }`,
			'a.css'
		);
	assert.equal(css('width: 2.25rem; height: 2.25rem; background: var(--accent-subtle);'), 1);
	assert.equal(css('width: 28px; height: 28px;'), 1);
	assert.equal(css('width: 2.25rem; height: 2.25rem; cursor: pointer;'), 0);
	assert.equal(css('width: 2.25rem; height: 2.25rem;', '.close-btn'), 0);
	assert.equal(css('width: 0.625rem; height: 0.625rem;'), 0);
	assert.equal(css('width: 4rem; height: 1.25rem;'), 0);
	const bone =
		'<i style="width: 2rem; height: 2rem; border-radius: var(--radius-control); corner-shape: var(--corner-capsule);"></i>';
	assert.equal(count('rawRadii', bone), 1);
});

test('a box that holds several lines never takes a capsule corner', () => {
	const css = (rest: string, radius = 'control') =>
		count(
			'rawRadii',
			`.a { border-radius: var(--radius-${radius}); corner-shape: var(--corner-capsule); ${rest} }`,
			'a.css'
		);
	assert.equal(css('display: flex; flex-direction: column; padding: var(--space-2);'), 1);
	assert.equal(css('flex-direction: column; cursor: pointer;', 'mark'), 1);
	assert.equal(css('white-space: pre-wrap; padding: var(--space-2);', 'mark'), 1);
	assert.equal(css('padding: var(--space-3) var(--space-4);'), 1);
	assert.equal(css('padding: var(--card-pad);'), 1);
	assert.equal(css('padding: var(--space-3); cursor: pointer;'), 1);
	assert.equal(css('padding: var(--space-2) var(--space-3); white-space: nowrap;'), 0);
	assert.equal(css('padding: 0 var(--space-4);'), 0);
});

test('a mark radius stops at 24 px, and a taller control takes the control radius', () => {
	const css = (rest: string, radius = 'mark') =>
		count(
			'rawRadii',
			`.close-btn { border-radius: var(--radius-${radius}); corner-shape: var(--corner-capsule); ${rest} }`,
			'a.css'
		);
	assert.equal(css('width: 1.5rem; height: 1.5rem;'), 0);
	assert.equal(css('min-height: 1.5rem;', 'mark-sm'), 0);
	assert.equal(css('width: 1.75rem; height: 1.75rem;'), 1);
	assert.equal(css('min-height: var(--control-sm);'), 1);
	assert.equal(css('height: var(--control-md);', 'mark-sm'), 1);
	assert.equal(css('width: 1.75rem; height: 1.75rem;', 'control'), 0);
	assert.equal(css('min-height: var(--control-sm);', 'control'), 0);
});

test('a wrapper follows the text area or icon tile inside it', () => {
	const box = (inner: string, corner: string) =>
		count(
			'rawRadii',
			`<div class="a" ondrop={(e) => drop(e)}>
				${inner}
			</div><style>.a { ${corner} }</style>`
		);
	const capsule = 'border-radius: var(--radius-control); corner-shape: var(--corner-capsule);';
	const surface =
		'border-radius: calc(var(--radius-panel) * var(--corner-scale)); corner-shape: var(--corner);';
	for (const inner of [
		'<Textarea rows={8} />',
		'<textarea></textarea>',
		'<ToneTile size={32} />'
	]) {
		assert.equal(box(inner, capsule), 1, inner);
		assert.equal(box(inner, surface), 0, inner);
	}
	assert.equal(box('<Input />', capsule), 0);
});

test('negative times and important sizes are found', () => {
	assert.equal(count('rawDurations', '.a { animation-delay: -200ms; }', 'a.css'), 1);
	assert.equal(count('rawDurations', '.a { animation-delay: var(--wait-200ms); }', 'a.css'), 0);
	assert.equal(count('rawDurations', '<p in:fade={{ delay: -150 }}>Hi</p>'), 1);
	assert.equal(count('rawSizes', '.a { height: 32px !important; }', 'a.css'), 1);
	assert.equal(count('rawSizes', '.a { width: 32px; height: 32px !important; }', 'a.css'), 0);
});

test('tokens, hairlines and live loops pass', () => {
	const source = `<style>
		.a {
			margin: -1px 0 0;
			padding: var(--space-3) var(--gap-row);
			border-radius: calc(var(--radius-card) * var(--corner-scale));
			corner-shape: var(--corner);
			transition: opacity var(--fade-in) var(--curve-out);
			animation: spin 0.8s linear infinite;
		}
	</style>`;
	assert.deepEqual(scanStyles(source, 'X.svelte'), {
		rawRadii: 0,
		rawSpacing: 0,
		rawSizes: 0,
		rawDurations: 0,
		rawType: 0
	});
});
