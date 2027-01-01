import { measure } from './measure.ts';
import { MAIN, startMain } from './run.ts';
import { capture, key, readArea, toLines, writeRecorded } from './session.ts';

const say = (line) => process.stdout.write(`${line}\n`);

const area = process.argv[2];
if (!area) {
	console.error('usage: node apps/frontend/tests/look/parity/record.mjs <area>');
	process.exit(1);
}

const { screens } = await readArea(area);
const recorded = { commit: MAIN, screens: {} };
if (screens.length) {
	const main = await startMain();
	try {
		const taken = await capture(main.port, screens, measure);
		for (const screen of screens) {
			const mine = taken
				.filter((one) => one.screen === screen.name)
				.toSorted((a, b) => b.width - a.width || b.scheme.localeCompare(a.scheme));
			recorded.screens[screen.name] = Object.fromEntries(
				mine.map(({ width, scheme, result }) => [key(width, scheme), toLines(result)])
			);
		}
	} finally {
		await main.stop();
	}
}
await writeRecorded(area, recorded);
say(`recorded ${screens.length} screens of ${area} from main at ${MAIN.slice(0, 9)}`);
