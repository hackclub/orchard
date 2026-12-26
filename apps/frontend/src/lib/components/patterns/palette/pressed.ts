const KEY_CODES: Record<string, string> = {
	',': 'Comma',
	'.': 'Period',
	'/': 'Slash',
	';': 'Semicolon',
	'[': 'BracketLeft',
	']': 'BracketRight',
	'↵': 'Enter',
	'⌫': 'Backspace'
};

function codeOf(key: string): string {
	if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
	if (/^\d$/.test(key)) return `Digit${key}`;
	return KEY_CODES[key] ?? key;
}

type Press = Pick<KeyboardEvent, 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'code'>;

export function pressed(shortcut: string, e: Press): boolean {
	const keys: string[] = shortcut.match(/[⌘⇧⌥⌃]|[^⌘⇧⌥⌃]+/g) ?? [];
	const main = keys.filter((key) => !'⌘⇧⌥⌃'.includes(key));
	if (main.length !== 1) return false;
	const meta = keys.includes('⌘');
	return (
		(meta ? e.metaKey || e.ctrlKey : !e.metaKey) &&
		e.shiftKey === keys.includes('⇧') &&
		e.altKey === keys.includes('⌥') &&
		(meta || e.ctrlKey === keys.includes('⌃')) &&
		e.code === codeOf(main[0])
	);
}
