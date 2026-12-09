import { isIP } from 'node:net';
import type { Handle, RequestEvent } from '@sveltejs/kit';

const RELAY = '/relay';
const API_HOST = 'us.i.posthog.com';
const ASSET_HOST = 'us-assets.i.posthog.com';
const UPSTREAM_TIMEOUT_MS = 10_000;
const REMOTE_CONFIG = /^\/array\/[\w-]+\/config(\.js)?$/;
const STATIC_ASSET = /^\/static\/[\w./-]+\.js$/;
const API_PATH = /^\/(e|s|i\/v0\/e|flags|decide)\/?$/;
const BLOCKLISTED_ENDPOINT = /"\/i\/v0\/e\/"/g;
const MAPPED_IPV4 = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;
const ALLOW = 'GET, POST, OPTIONS';
const REQUEST_HEADERS = [
	'accept',
	'accept-language',
	'content-type',
	'content-encoding',
	'user-agent',
	'origin',
	'if-none-match',
	'if-modified-since'
];
const RESPONSE_HEADERS = [
	'content-type',
	'cache-control',
	'etag',
	'last-modified',
	'vary',
	'retry-after'
];

type Route = { host: string; methods: readonly string[] };

function route(path: string): Route | null {
	if (API_PATH.test(path)) return { host: API_HOST, methods: ['GET', 'POST'] };
	if (REMOTE_CONFIG.test(path) || (STATIC_ASSET.test(path) && !path.includes('..'))) {
		return { host: ASSET_HOST, methods: ['GET'] };
	}
	return null;
}

function pick(source: Headers, names: readonly string[]): Headers {
	const headers = new Headers();
	for (const name of names) {
		const value = source.get(name);
		if (value !== null) headers.set(name, value);
	}
	return headers;
}

function clientAddress(event: RequestEvent): string | null {
	const raw = event.request.headers.get('x-real-ip')?.trim();
	if (!raw) return null;
	const address = MAPPED_IPV4.exec(raw)?.[1] ?? raw;
	return isIP(address) ? address : null;
}

async function relay(event: RequestEvent): Promise<Response> {
	const path = event.url.pathname.slice(RELAY.length) || '/';
	const method = event.request.method;
	const target = route(path);
	if (!target) return new Response(null, { status: 404 });
	if (method === 'OPTIONS') return new Response(null, { status: 204, headers: { allow: ALLOW } });
	if (!target.methods.includes(method)) {
		return new Response(null, { status: 405, headers: { allow: target.methods.join(', ') } });
	}

	const headers = pick(event.request.headers, REQUEST_HEADERS);
	const address = clientAddress(event);
	if (address) headers.set('x-forwarded-for', address);

	const hasBody = method === 'POST';
	const upstream = await fetch(`https://${target.host}${path}${event.url.search}`, {
		method,
		headers,
		body: hasBody ? event.request.body : undefined,
		duplex: hasBody ? 'half' : undefined,
		redirect: 'manual',
		signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
	} as RequestInit);

	const responseHeaders = pick(upstream.headers, RESPONSE_HEADERS);

	if (upstream.ok && REMOTE_CONFIG.test(path)) {
		const body = (await upstream.text()).replace(BLOCKLISTED_ENDPOINT, '"/e/"');
		return new Response(body, { status: upstream.status, headers: responseHeaders });
	}
	return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export const handle: Handle = async ({ event, resolve }) => {
	const { pathname } = event.url;
	if (pathname === RELAY || pathname.startsWith(`${RELAY}/`)) {
		try {
			return await relay(event);
		} catch (error) {
			const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
			return new Response(null, { status: timedOut ? 504 : 502 });
		}
	}
	return resolve(event);
};
