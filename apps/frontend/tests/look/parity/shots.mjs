import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fitHeight } from '../app.ts';
import { MAIN, startBranch, startMain } from './run.ts';
import { capture, launch, readArea } from './session.ts';

const say = (line) => process.stdout.write(`${line}\n`);

const area = process.argv[2];
if (!area) {
	console.error('usage: node apps/frontend/tests/look/parity/shots.mjs <area>');
	process.exit(1);
}
const SHOTS =
	process.env.TESSEL_SHOTS ?? resolve(import.meta.dirname, '../../../test-results/parity-shots');
const GAP = 24;
const PAPER = { light: ['#f2f2f4', '#1d1d1f'], dark: ['#161618', '#f2f2f4'] };

const picture = async (page) => {
	await fitHeight(page);
	return (await page.screenshot({ animations: 'disabled' })).toString('base64');
};

function side(label, image, width) {
	return `<figure><figcaption>${label}</figcaption><img width="${width}" src="data:image/png;base64,${image}"></figure>`;
}

function sheet({ screen, width, scheme }, main, branch) {
	const [paper, ink] = PAPER[scheme];
	return `<!doctype html><style>
		body { margin: 0; padding: ${GAP}px; background: ${paper}; color: ${ink}; font: 500 15px/1.4 system-ui, sans-serif; width: max-content; }
		h1 { margin: 0 0 ${GAP}px; font: inherit; font-size: 20px; font-weight: 600; }
		main { display: flex; gap: ${GAP}px; align-items: flex-start; }
		figure { margin: 0; }
		figcaption { margin-bottom: 8px; }
		img { display: block; border-radius: 8px; }
	</style>
	<h1>${area} / ${screen}, ${width}px, ${scheme}</h1>
	<main>${side(`main at ${MAIN.slice(0, 9)}`, main, width)}${side('this branch', branch, width)}</main>`;
}

const { screens } = await readArea(area);
if (!screens.length) {
	say(`${area} has no screens yet`);
	process.exit(0);
}

mkdirSync(SHOTS, { recursive: true });
const [main, branch] = await Promise.all([startMain(), startBranch()]);
let saved = 0;
try {
	const there = await capture(main.port, screens, picture);
	const here = await capture(branch.port, screens, picture);
	const browser = await launch();
	try {
		const page = await browser.newPage();
		for (const shot of there) {
			const twin = here.find(
				(one) =>
					one.screen === shot.screen && one.width === shot.width && one.scheme === shot.scheme
			);
			await page.setViewportSize({ width: shot.width * 2 + GAP * 3, height: 900 });
			await page.setContent(sheet(shot, shot.result, twin.result), { waitUntil: 'load' });
			const name = `parity-${area}-${shot.screen}-${shot.width}-${shot.scheme}`.replaceAll(
				/[^\w-]+/g,
				'-'
			);
			await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
			saved++;
		}
	} finally {
		await browser.close();
	}
} finally {
	await Promise.all([main.stop(), branch.stop()]);
}
say(`saved ${saved} side-by-side images of ${area} to ${SHOTS}`);
