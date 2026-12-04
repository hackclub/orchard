const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

export function otpTokenHeader(code: string, pageUrl: string): string | null {
  if (!/^[A-Za-z0-9]+$/.test(code)) return null;
  let url: URL;
  try {
    url = new URL(pageUrl);
  } catch {
    return null;
  }
  if (url.username || url.password) return null;
  const loopback = LOOPBACK.has(url.hostname) || url.hostname.endsWith('.localhost');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) return null;
  return `"${code}"; origin="${url.origin}"`;
}
