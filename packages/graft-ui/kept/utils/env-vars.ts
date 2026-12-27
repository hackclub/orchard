const SECRET_KEY_RE =
	/(SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|API_KEY|_KEY$|DATABASE_URL|DSN|CREDENTIALS?)/i;
const PUBLIC_BUNDLE_PREFIX_RE =
	/^(NEXT_PUBLIC_|VITE_|PUBLIC_|REACT_APP_|EXPO_PUBLIC_|NUXT_PUBLIC_|GATSBY_)/i;

export function looksSecretKey(key: string): boolean {
	const trimmed = key.trim();
	if (!trimmed || PUBLIC_BUNDLE_PREFIX_RE.test(trimmed)) return false;
	return SECRET_KEY_RE.test(trimmed);
}

export function rawToEnvVars(raw: string): { key: string; value: string }[] {
	const lines = raw.split('\n');
	const parsed: { key: string; value: string }[] = [];
	for (const line of lines) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;
		const equalIndex = trimmed.indexOf('=');
		if (equalIndex === -1) continue;
		const key = trimmed.substring(0, equalIndex).trim();
		const value = trimmed.substring(equalIndex + 1).trim();
		if (key) parsed.push({ key, value });
	}
	return parsed;
}

export function envVarsToRaw(vars: { key: string; value: string }[]): string {
	return vars
		.filter((e) => e.key.trim())
		.map((e) => `${e.key}=${e.value}`)
		.join('\n');
}
