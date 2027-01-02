import type { Finding } from '../../../../packages/ui/audit/contrast';
import { contrastRatio, mixHex } from '../../../../packages/ui/src/tokens/color';
import { PRESS_WASH } from '../../../../packages/ui/src/tokens/scales';

const CLASSIC_LIGHT_EXACT: Record<string, string> = {
	'#7a6f70': 'muted text',
	'#81807f': 'faint text',
	'#12b886': 'success text',
	'#e8820c': 'warning text',
	'#d53044': 'error text'
};
const INK = '#241d1e';
const CONTROL_FILL = '#e7e6e4';
const WASHED = ['hover', 'pressed'];
const SLACK = 0.05;

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const painted = (color: string, named: string) =>
	channels(color).every((value, at) => Math.abs(value - channels(named)[at]) <= 1);
const darkestGround = (state: string) =>
	WASHED.includes(state) ? mixHex(INK, CONTROL_FILL, PRESS_WASH) : CONTROL_FILL;

export const mainsOwn = ({ theme, color, ratio, state }: Finding) =>
	theme === 'light' &&
	Object.keys(CLASSIC_LIGHT_EXACT).some(
		(named) => painted(color, named) && ratio >= contrastRatio(named, darkestGround(state)) - SLACK
	);
