import type { LogLevel } from '$lib/utils/log-lines';

export const ERROR_LEVELS = [
	'ERROR',
	'FATAL',
	'CRITICAL',
	'ALERT',
	'EMERGENCY',
	'PANIC',
	'DPANIC'
] as const;

const CLASSES = new Map<string, LogLevel>([
	['TRACE', 'debug'],
	['DEBUG', 'debug'],
	['INFO', 'info'],
	['WARN', 'warn'],
	['WARNING', 'warn'],
	...ERROR_LEVELS.map((level) => [level, 'error'] as [string, LogLevel])
]);

export function levelOf(level: string | null | undefined): LogLevel | undefined {
	return level ? CLASSES.get(level.trim().toUpperCase()) : undefined;
}
