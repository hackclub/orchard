import test from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, type AST } from 'svelte/compiler';
import { FRONTEND_ROOT } from '../../../scripts/design-scan.mjs';

const OWN_MARGINS = new Set([
	'src/lib/components/deployment/build/BuildTerminal.svelte',
	'src/routes/[orgSlug=orgSlug]/workspaces/[wsSlug]/projects/[projectSlug]/+page.svelte'
]);
const EASED = /<Reveal\b|:presence\b/;

type Element = AST.Component | AST.RegularElement;
type Found = { node: Element; parent: Element | null };

function elements(source: string): Found[] {
	const found: Found[] = [];
	const walk = (value: unknown, parent: Element | null) => {
		if (!value || typeof value !== 'object') return;
		if (Array.isArray(value)) return value.forEach((item) => walk(item, parent));
		const node = value as Element;
		const element = node.type === 'Component' || node.type === 'RegularElement';
		if (element) found.push({ node, parent });
		for (const [key, child] of Object.entries(node)) {
			if (key !== 'metadata') walk(child, element ? node : parent);
		}
	};
	walk(parse(source, { modern: true }).fragment, null);
	return found;
}

const contents = (node: Element) =>
	node.fragment.nodes.filter(
		(child) => child.type !== 'Comment' && !(child.type === 'Text' && !child.data.trim())
	);
const opening = (source: string, node: Element) =>
	source.slice(node.start, node.fragment.nodes[0]?.start ?? node.end);

const crowded = (source: string) =>
	elements(source).filter(({ node }) => node.name === 'Reveal' && contents(node).length > 1).length;

const jumping = (source: string) =>
	elements(source).filter(
		({ node, parent }) =>
			parent &&
			/class="[^"]*\bspace-y-/.test(opening(source, parent)) &&
			(node.name === 'Reveal' || /\s(?:in|out|transition):presence\b/.test(opening(source, node)))
	).length;

const files = globSync('src/**/*.svelte', { cwd: FRONTEND_ROOT })
	.map((file) => [file, readFileSync(join(FRONTEND_ROOT, file), 'utf8')] as const)
	.filter(([, source]) => EASED.test(source));

test('a Reveal holds one child, so its siblings keep their gap', () => {
	assert.ok(files.length > 40);
	assert.equal(crowded('<Reveal><p>One</p><p>Two</p></Reveal>'), 1);
	assert.equal(crowded('<Reveal><Stack><p>One</p><p>Two</p></Stack></Reveal>'), 0);
	const found = files.filter(([file, source]) => !OWN_MARGINS.has(file) && crowded(source));
	assert.deepEqual(
		found.map(([file]) => file),
		[]
	);
});

test('content that eases in is spaced by a gap, not by margins that jump', () => {
	assert.equal(jumping('<div class="space-y-4">{#if a}<Reveal>Hi</Reveal>{/if}</div>'), 1);
	assert.equal(jumping('<div class="space-y-4">{#if a}<p in:presence>Hi</p>{/if}</div>'), 1);
	assert.equal(jumping('<div class="flex flex-col gap-4"><Reveal>Hi</Reveal></div>'), 0);
	assert.deepEqual(
		files.filter(([, source]) => jumping(source)).map(([file]) => file),
		[]
	);
});
