import type { PublicStatusPage } from '../../src/lib/components/status/status-page.ts';
import type { MockContext } from '../plugin.ts';
import { notFound, reply, type Router } from '../router.ts';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const DAYS_SHOWN = 30;
const PASSWORD = 'orchard';

const organization = { id: 'org-northwind', name: 'Northwind', slug: 'northwind' };

function statusPage(now: number): PublicStatusPage {
	const at = (ago: number) => new Date(now - ago).toISOString();
	const days = (worst: Record<number, 'degraded' | 'down' | 'none'> = {}) =>
		Array.from({ length: DAYS_SHOWN }, (_, index) => ({
			day: at((DAYS_SHOWN - 1 - index) * DAY).slice(0, 10),
			status: worst[index] ?? ('operational' as const)
		}));
	return {
		slug: organization.slug,
		title: 'Northwind status',
		description: 'Uptime for the Northwind store and its API.',
		organization: organization.name,
		overall: 'degraded',
		updatedAt: at(0),
		components: [
			{
				id: 'store',
				kind: 'deployment',
				name: 'store',
				status: 'operational',
				detail: null,
				since: null,
				uptime: 99.98,
				days: days({ 0: 'none', 1: 'none', 17: 'degraded' })
			},
			{
				id: 'api',
				kind: 'deployment',
				name: 'api',
				status: 'degraded',
				detail: '1 of 3 instances is not ready',
				since: at(24 * MINUTE),
				uptime: 99.41,
				days: days({ 12: 'down', 29: 'degraded' })
			},
			{
				id: 'orders',
				kind: 'database',
				name: 'orders',
				status: 'operational',
				detail: null,
				since: null,
				uptime: 100,
				days: days()
			}
		],
		incidents: [
			{ componentId: 'api', componentName: 'api', startedAt: at(24 * MINUTE), endedAt: null },
			{
				componentId: 'api',
				componentName: 'api',
				startedAt: at(17 * DAY),
				endedAt: at(17 * DAY - 95 * MINUTE)
			}
		]
	};
}

export function authRoutes(r: Router, { store }: MockContext) {
	r.get('/status/:slug', ({ params }) =>
		params.slug === organization.slug ? statusPage(Date.now()) : notFound()
	);
	r.get('/invitations/:token', ({ params }) =>
		params.token === organization.slug
			? {
					email: (store.me() ?? store.state.users[0]).email,
					next: 'sign_up',
					role: 'admin',
					expiresAt: new Date(Date.now() + 7 * DAY).toISOString(),
					organization
				}
			: notFound('This invitation was not found.')
	);
	r.get('/auth/protect/info', ({ query }) =>
		query.get('ingressId') === 'store'
			? { host: 'store.northwind.example', protectionMode: 'password', turnstileSiteKey: null }
			: notFound()
	);
	r.post('/auth/protect/exchange/password', ({ body }) =>
		body?.password === PASSWORD
			? { redirectUrl: body.returnTo }
			: reply(403, { statusCode: 403, message: 'Wrong password' })
	);
}
