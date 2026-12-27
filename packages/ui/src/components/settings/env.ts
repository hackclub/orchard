const SECRET_KEY =
  /(SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|API_KEY|_KEY$|DATABASE_URL|DSN|CREDENTIALS?)/i;
const PUBLIC_PREFIX = /^(NEXT_PUBLIC_|VITE_|PUBLIC_|REACT_APP_|EXPO_PUBLIC_|NUXT_PUBLIC_|GATSBY_)/i;

export function looksSecretKey(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed || PUBLIC_PREFIX.test(trimmed)) return false;
  return SECRET_KEY.test(trimmed);
}

export function rawToEnvVars(raw: string): { key: string; value: string }[] {
  const parsed: { key: string; value: string }[] = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const at = trimmed.indexOf('=');
    if (at === -1) continue;
    const key = trimmed.slice(0, at).trim();
    if (key) parsed.push({ key, value: trimmed.slice(at + 1).trim() });
  }
  return parsed;
}

export function envVarsToRaw(vars: { key: string; value: string }[]): string {
  return vars
    .filter((entry) => entry.key.trim())
    .map((entry) => `${entry.key}=${entry.value}`)
    .join('\n');
}
