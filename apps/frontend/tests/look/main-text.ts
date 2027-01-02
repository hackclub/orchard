import type { Finding } from '../../../../packages/ui/audit/contrast';

const CLASSIC_LIGHT_EXACT: Record<string, string> = {
	'#7a6f70': 'muted text',
	'#81807f': 'faint text',
	'#12b886': 'success text',
	'#e8820c': 'warning text',
	'#d53044': 'error text'
};
const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const painted = (color: string, named: string) =>
	channels(color).every((value, at) => Math.abs(value - channels(named)[at]) <= 1);
export const mainsOwn = ({ theme, color }: Finding) =>
	theme === 'light' && Object.keys(CLASSIC_LIGHT_EXACT).some((named) => painted(color, named));
