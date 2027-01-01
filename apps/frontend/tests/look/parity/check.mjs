import { check, describe, SCHEMES, WIDTHS } from './compare.ts';
import { measure } from './measure.ts';
import { MAIN, startBranch } from './run.ts';
import { AREAS, capture, fromLines, key, readArea, readRecorded } from './session.ts';

const say = (line) => process.stdout.write(`${line}\n`);

const areas = process.argv[2] ? [process.argv[2]] : AREAS;
const loaded = await Promise.all(
	areas.map(async (area) => ({ area, ...(await readArea(area)), recorded: readRecorded(area) }))
);
const problems = [];
const ready = [];

for (const { area, screens, allow, recorded } of loaded) {
	const again = `run node apps/frontend/tests/look/parity/record.mjs ${area}`;
	const stale = Object.keys(recorded.screens).filter(
		(name) => !screens.some((screen) => screen.name === name)
	);
	const missing = screens.filter((screen) =>
		WIDTHS.some((width) =>
			SCHEMES.some((scheme) => !recorded.screens[screen.name]?.[key(width, scheme)])
		)
	);
	for (const name of stale)
		problems.push(`${area}: ${name} is recorded but is not a screen, ${again}`);
	for (const { name } of missing) problems.push(`${area}: ${name} is not recorded, ${again}`);
	if (screens.length && recorded.commit !== MAIN)
		problems.push(
			`${area}: recorded from ${recorded.commit}, but main.json pins ${MAIN}, ${again}`
		);
	const names = screens.map(({ name }) => name);
	for (const name of new Set(names.filter((name, at) => names.indexOf(name) !== at)))
		problems.push(`${area}: two screens are called ${name}`);
	ready.push({
		area,
		recorded,
		allow: allow.filter((one) => !missing.some((screen) => screen.name === one.screen)),
		screens: screens.filter((one) => !missing.includes(one))
	});
}

const screens = ready.flatMap(({ area, screens }) =>
	screens.map((screen) => ({ ...screen, name: `${area}/${screen.name}` }))
);
let found = [];
if (screens.length) {
	const branch = await startBranch();
	try {
		const taken = await capture(branch.port, screens, measure);
		for (const { area, allow, recorded } of ready) {
			const runs = taken
				.filter(({ screen }) => screen.startsWith(`${area}/`))
				.map(({ screen, width, scheme, result }) => {
					const name = screen.slice(area.length + 1);
					const main = fromLines(recorded.screens[name][key(width, scheme)]);
					return { screen: name, width, scheme, main, branch: result };
				})
				.toSorted(
					(a, b) =>
						a.screen.localeCompare(b.screen) ||
						b.width - a.width ||
						b.scheme.localeCompare(a.scheme)
				);
			found.push(...check(runs, allow).map((one) => ({ ...one, screen: `${area}/${one.screen}` })));
		}
	} finally {
		await branch.stop();
	}
}

for (const problem of problems) say(problem);
for (const difference of found) say(describe(difference));
const total = problems.length + found.length;
const count = (many, one) => `${many} ${one}${many === 1 ? '' : 's'}`;
const checked = `${count(screens.length, 'screen')} in ${count(areas.length, 'area')}`;
say(
	total
		? `parity: ${count(total, 'difference')} from main in ${checked}`
		: `parity: ${checked}, nothing differs from main`
);
process.exit(total ? 1 : 0);
