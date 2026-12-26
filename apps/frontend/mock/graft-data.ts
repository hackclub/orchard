import { ago, uid } from './ids.ts';

const person = (username: string) => ({ id: uid(`user:${username}`), username, imageUrl: null });

const picture = (label: string, hue: number) =>
	`data:image/svg+xml,${encodeURIComponent(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><rect width="640" height="400" fill="hsl(${hue} 45% 88%)"/><rect x="40" y="40" width="560" height="48" rx="8" fill="hsl(${hue} 45% 70%)"/><rect x="40" y="112" width="360" height="248" rx="8" fill="hsl(${hue} 45% 78%)"/><text x="60" y="72" font-family="sans-serif" font-size="22" fill="hsl(${hue} 45% 25%)">${label}</text></svg>`
	)}`;

const CATEGORIES = [
	{ slug: 'bugs', name: 'Bugs', emoji: '🐛', description: 'Something broke' },
	{ slug: 'ideas', name: 'Ideas', emoji: '💡', description: 'What to build next' },
	{ slug: 'questions', name: 'Questions', emoji: '💬', description: 'Ask how something works' }
];

interface ThreadSeed {
	title: string;
	body: string;
	author: string;
	category: string;
	status: string;
	priority: string;
	scope: string;
	minutes: number;
	votes: number;
	myVote?: boolean;
	pinned?: boolean;
	locked?: boolean;
	images?: string[];
	replies?: { author: string; body: string; minutes: number; images?: string[] }[];
}

const THREADS: ThreadSeed[] = [
	{
		title: 'Build logs stop streaming after about a minute',
		body: 'On long builds the log pane freezes near the one minute mark and only catches up after a reload.\n\nSteps:\n1. Deploy an app whose install step takes a while\n2. Keep the build page open\n3. The last line stays the same until you refresh\n\nIt happens in Chrome and Firefox, on two different networks.',
		author: 'kai',
		category: 'bugs',
		status: 'in-progress',
		priority: 'high',
		scope: 'platform',
		minutes: 60 * 30,
		votes: 18,
		myVote: true,
		pinned: true,
		images: [picture('Build 214', 210), picture('After reload', 24)],
		replies: [
			{
				author: 'olive',
				body: 'Same here on flavortown. The network tab shows the stream closing with no error.',
				minutes: 60 * 28
			},
			{
				author: 'alfd',
				body: 'Found it: the proxy closes idle streams after 60 seconds. A heartbeat is on its way.',
				minutes: 60 * 20
			},
			{
				author: 'maxw',
				body: 'Until then, this keeps mine open:\n\norchard logs web --follow --reconnect',
				minutes: 95,
				images: [picture('Terminal', 140)]
			}
		]
	},
	{
		title: 'Keep the preview database when a pull request is reopened',
		body: 'Closing a pull request deletes its preview database. If someone reopens it an hour later the preview comes back empty.',
		author: 'olive',
		category: 'ideas',
		status: 'will-fix',
		priority: 'medium',
		scope: 'platform',
		minutes: 60 * 9,
		votes: 11,
		replies: [
			{ author: 'dld', body: 'A day of grace would cover most of ours.', minutes: 60 * 7 },
			{ author: 'kai', body: '+1', minutes: 60 * 5 }
		]
	},
	{
		title: 'orchard deploy exits 0 when the health check never passes',
		body: 'Our release script carries on as if the rollout worked.',
		author: 'maxw',
		category: 'bugs',
		status: 'acknowledged',
		priority: 'urgent',
		scope: 'cli',
		minutes: 50,
		votes: 7
	},
	{
		title: 'How do I point two apps at the same Redis without sharing the password in plain text?',
		body: 'Both apps are in the same project but in different environments.',
		author: 'dld',
		category: 'questions',
		status: 'open',
		priority: 'none',
		scope: 'other',
		minutes: 12,
		votes: 1
	},
	{
		title: 'Let agents read deployment logs over MCP',
		body: 'Reading a build is already possible. Runtime logs would close the loop.',
		author: 'kai',
		category: 'ideas',
		status: 'fixed',
		priority: 'low',
		scope: 'mcp',
		minutes: 60 * 24 * 6,
		votes: 23,
		locked: true,
		replies: [{ author: 'alfd', body: 'Shipped in 1.41.', minutes: 60 * 24 * 4 }]
	},
	{
		title: 'Bring back the old sidebar',
		body: 'I liked having every project listed at once.',
		author: 'olive',
		category: 'ideas',
		status: 'wont-fix',
		priority: 'none',
		scope: 'platform',
		minutes: 60 * 24 * 45,
		votes: 2
	}
];

export function forumData() {
	const threads = THREADS.map((seed, index) => {
		const { slug, name, emoji } = CATEGORIES.find((category) => category.slug === seed.category)!;
		const id = uid(`forum:thread:${index}`);
		return {
			id,
			number: index + 1,
			title: seed.title,
			snippet: seed.body.replace(/\s+/g, ' ').slice(0, 160),
			body: seed.body,
			status: seed.status,
			priority: seed.priority,
			scope: seed.scope,
			images: seed.images ?? [],
			pinned: seed.pinned ?? false,
			locked: seed.locked ?? false,
			createdAt: ago(seed.minutes),
			lastActivityAt: ago(seed.replies?.at(-1)?.minutes ?? seed.minutes),
			author: person(seed.author),
			category: { slug, name, emoji },
			votes: seed.votes,
			myVote: seed.myVote ?? false,
			replies: (seed.replies ?? []).map((reply, at) => ({
				id: uid(`forum:reply:${index}:${at}`),
				body: reply.body,
				images: reply.images ?? [],
				createdAt: ago(reply.minutes),
				author: person(reply.author)
			}))
		};
	});
	const categories = CATEGORIES.map((category) => ({
		...category,
		id: uid(`forum:category:${category.slug}`)
	}));
	return { categories, threads };
}

export interface MockAnnouncement {
	id: string;
	body: string;
	tone: string;
	createdAt: string;
	expiresAt: string | null;
	author: string | null;
}

export function announcementData(): MockAnnouncement[] {
	return [
		{
			id: uid('announcement:maintenance'),
			body: 'The database hosts restart on Saturday between 10:00 and 11:00 UTC. Apps with a replica stay up; single instance databases are away for about two minutes.',
			tone: 'warning',
			createdAt: ago(60 * 3),
			expiresAt: ago(-60 * 72),
			author: 'alfd'
		},
		{
			id: uid('announcement:builds'),
			body: 'Builds now reuse layers across branches.',
			tone: 'success',
			createdAt: ago(60 * 26),
			expiresAt: null,
			author: 'kai'
		},
		{
			id: uid('announcement:office-hours'),
			body: 'Office hours moved to Thursdays at 16:00 UTC.',
			tone: 'info',
			createdAt: ago(60 * 24 * 5),
			expiresAt: null,
			author: null
		}
	];
}

export function agentChat(session: { id: string; title: string }, minutes: number) {
	const at = (left: number) => Date.now() - left * 60_000;
	const model = { providerID: 'anthropic', modelID: 'claude-sonnet-4-5', agent: 'build' };
	const user = (id: string, left: number, text: string) => ({
		info: { id, sessionID: session.id, role: 'user', time: { created: at(left) } },
		parts: [{ id: `${id}_1`, sessionID: session.id, messageID: id, type: 'text', text }]
	});
	const assistant = (
		id: string,
		left: number,
		took: number,
		cost: number,
		parts: Record<string, unknown>[]
	) => ({
		info: {
			id,
			sessionID: session.id,
			role: 'assistant',
			time: { created: at(left), completed: at(left - took) },
			cost,
			tokens: { input: 18_400, output: 2_150, reasoning: 640, cache: { read: 41_200, write: 0 } },
			...model
		},
		parts: parts.map((part, index) => ({
			id: `${id}_${index}`,
			sessionID: session.id,
			messageID: id,
			time: { start: at(left), end: at(left - took / 2) },
			...part
		}))
	});
	const tool = (name: string, input: Record<string, string>, output: string) => ({
		type: 'tool',
		tool: name,
		callID: `call_${name}`,
		state: { status: 'completed', input, output }
	});
	const messages = [
		user(
			'msg_u1',
			minutes,
			'Logging in on app.orchard.my bounces me back to the login page forever. Can you find out why and fix it?'
		),
		assistant('msg_a1', minutes, 2, 0.12, [
			{
				type: 'reasoning',
				text: 'The callback sets the cookie on one host and the app reads it on another, so I should check its domain first.'
			},
			tool(
				'grep',
				{ pattern: "cookie\\('session'", path: 'apps/server/src' },
				'auth/auth.controller.ts:15'
			),
			tool(
				'edit',
				{
					filePath: 'apps/server/src/auth/auth.controller.ts',
					oldString: "res.cookie('session', token, { sameSite: 'lax' });",
					newString:
						"res.cookie('session', token, {\n  domain: process.env.COOKIE_DOMAIN,\n  sameSite: 'lax',\n  secure: true\n});"
				},
				'Edited'
			),
			tool('bash', { command: 'pnpm test auth' }, 'Tests  14 passed (14)'),
			{
				type: 'text',
				text: 'The session cookie was scoped to `app.orchard.my`, but the login callback lands on `orchard.my`.\n\n- The cookie now uses the **parent domain**\n- A new test covers logging in across both hosts\n\n```ts\ndomain: process.env.COOKIE_DOMAIN\n```'
			}
		]),
		user('msg_u3', minutes / 2, 'Nice. Now make the callback keep returnTo.'),
		assistant('msg_a3', minutes / 2, 1, 0.05, [
			tool(
				'read',
				{ filePath: 'apps/server/src/auth/oauth-state.ts' },
				'export function sign() {}'
			),
			{
				type: 'text',
				text: 'Done. `readReturnTo(state)` checks that the path is on the same origin before redirecting.'
			}
		])
	];
	const info = {
		...session,
		directory: '/persist/home/orchard',
		time: { created: at(minutes), updated: at(minutes / 2 - 1) }
	};
	return { info, messages };
}
