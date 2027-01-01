import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectPreloads } from './preloads';

test('no asset goes in the Link header, however many a page has', () => {
	const preloads = collectPreloads();
	for (const type of ['js', 'css', 'font', 'asset'] as const) {
		for (let i = 0; i < 200; i++) {
			assert.equal(preloads.preload({ type, path: `../_app/${type}/${i}` }), false);
		}
	}
});

test('scripts are preloaded from the page, once each', () => {
	const preloads = collectPreloads();
	preloads.preload({ type: 'js', path: '../_app/a.js' });
	preloads.preload({ type: 'js', path: '../_app/a.js' });
	preloads.preload({ type: 'js', path: '../_app/b".js' });
	preloads.preload({ type: 'css', path: '../_app/a.css' });
	assert.equal(
		preloads.tags(),
		'<link rel="modulepreload" href="../_app/a.js"><link rel="modulepreload" href="../_app/b%22.js">'
	);
});
