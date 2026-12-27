export type CountKey =
	| 'hexColors'
	| 'legacyTokens'
	| 'legacyClasses'
	| 'statusTextFills'
	| 'rawControls';

export type Counts = Record<CountKey, number>;
export type PerFile = Record<string, Counts>;
export type ScanOptions = { root?: string; extensions?: string[] };

export const FRONTEND_ROOT: string;
export const REPO_ROOT: string;
export const COUNT_KEYS: readonly CountKey[];

export function isLibraryFile(file: string): boolean;
export function countHex(content: string): number;
export function countLegacyTokens(content: string): number;
export function countStatusTextFills(content: string): number;
export function countLegacyClasses(content: string): number;
export function countRawControls(content: string): number;
export function scanSource(content: string, file?: string): Counts;
export function scanPaths(paths: string | string[], options?: ScanOptions): PerFile;
export function totals(perFile: PerFile, prefix?: string): Counts;
export function scanTotals(paths: string | string[], options?: ScanOptions): Record<string, Counts>;
