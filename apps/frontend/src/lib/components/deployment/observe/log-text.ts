const ISO = String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z`;
const LEADING_ISO = new RegExp(String.raw`^${ISO} ?(?:${ISO}[ \t]*)*`, 'gm');

export function stripLeadingTime(line: string): string {
	return (
		line
			.replace(LEADING_ISO, '')
			// oxlint-disable-next-line no-control-regex
			.replace(/^(?:\x1b\[[0-9;]*m|\s)*\d{1,2}:\d{2}:\d{2}(?:[.,]\d{1,6})?\s+/, '')
	);
}
