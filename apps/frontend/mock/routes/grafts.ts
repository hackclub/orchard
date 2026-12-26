import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { openStream } from '../events.ts';
import { agentChat, announcementData, forumData } from '../graft-data.ts';
import { ago, freshId } from '../ids.ts';
import type { MockContext } from '../plugin.ts';
import { notFound, STREAMING, type Router } from '../router.ts';

const DEMO = '../../../../grafts/greenhouse/ui/src/components/greenhouse/demo/data.ts';

export function servedGrafts(): string[] {
	const root = process.env.ORCHARD_GRAFTS_DIR;
	if (!root || !existsSync(root)) return [];
	return readdirSync(root).filter((id) => existsSync(join(root, id, 'graft.json')));
}

function forumRoutes(r: Router, { store }: MockContext) {
	const { categories, threads } = forumData();
	const find = (id: string) => threads.find((thread) => thread.id === id);
	const row = ({ body: _body, replies, ...thread }: (typeof threads)[number]) => ({
		...thread,
		replyCount: replies.length
	});
	const me = () => {
		const user = store.me()!;
		return { id: user.id, username: user.username, imageUrl: null };
	};

	r.get('/forum/categories', () =>
		categories.map((category) => ({
			...category,
			threadCount: threads.filter((thread) => thread.category.slug === category.slug).length
		}))
	);
	r.get('/forum/threads', ({ query }) =>
		threads
			.filter((t) => !query.get('category') || t.category.slug === query.get('category'))
			.filter((t) => !query.get('status') || t.status === query.get('status'))
			.filter((t) => !query.get('scope') || t.scope === query.get('scope'))
			.sort((a, b) =>
				query.get('sort') === 'top'
					? b.votes - a.votes
					: Number(b.pinned) - Number(a.pinned) || b.lastActivityAt.localeCompare(a.lastActivityAt)
			)
			.map(row)
	);
	r.get('/forum/threads/:id', ({ params }) => {
		const thread = find(params.id);
		return thread ? { ...row(thread), body: thread.body, replies: thread.replies } : notFound();
	});
	for (const [method, myVote] of [
		['post', true],
		['delete', false]
	] as const) {
		r[method]('/forum/threads/:id/vote', ({ params }) => {
			const thread = find(params.id);
			if (!thread) return notFound();
			if (thread.myVote !== myVote) thread.votes += myVote ? 1 : -1;
			thread.myVote = myVote;
			return { votes: thread.votes, myVote };
		});
	}
	for (const field of ['status', 'priority', 'pinned', 'locked'] as const) {
		r.patch(`/forum/threads/:id/${field}`, ({ params, body }) => {
			const thread = find(params.id);
			if (!thread) return notFound();
			Object.assign(thread, { [field]: body[field] });
			return row(thread);
		});
	}
	r.post('/forum/threads', ({ body }) => {
		const { slug, name, emoji } =
			categories.find((category) => category.slug === body.categorySlug) ?? categories[0];
		const thread = {
			id: freshId(),
			number: threads.length + 1,
			title: body.title,
			snippet: body.body.slice(0, 160),
			body: body.body,
			status: 'open',
			priority: 'none',
			scope: body.scope,
			images: body.images ?? [],
			pinned: false,
			locked: false,
			createdAt: ago(0),
			lastActivityAt: ago(0),
			author: me(),
			category: { slug, name, emoji },
			votes: 0,
			myVote: false,
			replies: []
		};
		threads.push(thread);
		return row(thread);
	});
	r.delete('/forum/threads/:id', ({ params }) => {
		const at = threads.findIndex((thread) => thread.id === params.id);
		if (at === -1) return notFound();
		threads.splice(at, 1);
		return { ok: true };
	});
	r.post('/forum/threads/:id/replies', ({ params, body }) => {
		const thread = find(params.id);
		if (!thread) return notFound();
		const reply = {
			id: freshId(),
			body: body.body,
			images: body.images ?? [],
			createdAt: ago(0),
			author: me()
		};
		thread.replies.push(reply);
		return reply;
	});
	r.delete('/forum/threads/:id/replies/:reply', ({ params }) => {
		const thread = find(params.id);
		if (!thread) return notFound();
		thread.replies = thread.replies.filter((reply) => reply.id !== params.reply);
		return { ok: true };
	});
}

function announcementRoutes(r: Router, { store }: MockContext) {
	const items = announcementData();
	r.get('/announcements/announcements', () => items);
	r.post('/announcements/announcements', ({ body }) => {
		const item = {
			id: freshId(),
			body: body.body,
			tone: body.tone,
			createdAt: ago(0),
			expiresAt: body.expiresInHours ? ago(-60 * body.expiresInHours) : null,
			author: store.me()!.username
		};
		items.unshift(item);
		return item;
	});
	r.delete('/announcements/announcements/:id', ({ params }) => {
		const at = items.findIndex((item) => item.id === params.id);
		if (at !== -1) items.splice(at, 1);
		return { removed: at !== -1 };
	});
}

function greenhouseRoutes(r: Router, { store }: MockContext) {
	const greenhouse = createRequire(import.meta.url)(DEMO);
	const list = greenhouse.list();
	const sessions = greenhouse.sessions();
	const chat = agentChat({ id: sessions[0].opencodeSessionId, title: sessions[0].title }, 40);
	const limits = new Map<string, number | null>(
		store.state.users.map((user, index) => [user.id, [null, 5, 10, null, 0][index % 5]])
	);

	r.get('/sandboxes', () => list);
	r.get('/sandboxes/credentials', () => ({ claude: true, openai: false, aiGateway: true }));
	r.get(
		'/sandboxes/:id',
		({ params }) =>
			list.sandboxes.find((sandbox: { id: string }) => sandbox.id === params.id) ?? notFound()
	);
	r.get('/sandboxes/:id/boot', () => ({ phase: 'ready', ready: true, label: 'Ready' }));
	r.get('/sandboxes/:id/connect', () => ({
		sshHost: 'orchard-leaf-box',
		user: 'dev',
		sshReady: true
	}));
	r.get('/sandboxes/:id/links', () => ({ links: greenhouse.projectLinks }));
	r.get('/sandboxes/:id/share-links', () => ({ links: greenhouse.shareLinks }));
	r.get('/sandboxes/:id/members', () => ({ ...greenhouse.members, myRole: 'owner' }));
	r.get('/sandboxes/:id/repos', ({ params }) => ({
		repos: params.id === 'sbx-leaf' ? greenhouse.repos : []
	}));
	r.get('/sandboxes/:id/sessions', ({ params }) => ({
		sessions: params.id === 'sbx-leaf' ? sessions : []
	}));
	r.get('/sandboxes/:id/changes', () => greenhouse.changes);
	r.get('/sandboxes/:id/checks', () => greenhouse.checks);
	r.get('/sandboxes/:id/comments', () => ({ comments: [] }));
	r.get('/sandboxes/:id/git/identity', () => ({
		name: greenhouse.SEB.name,
		email: 'seb@example.com',
		githubLogin: 'seb',
		githubLinked: true,
		canCommit: true,
		canPush: true
	}));
	r.get('/sandboxes/:id/ports', () => ({ previewPorts: [3000, 5173], ports: [] }));
	r.get('/sandboxes/:id/scripts', () => ({
		setup: 'pnpm install',
		run: 'pnpm dev',
		ports: [5173],
		setupState: 'done',
		running: true,
		commands: [{ id: 'dev', label: 'Dev server', icon: 'globe', running: true }]
	}));
	r.get('/sandboxes/:id/opencode/file', ({ query }) => greenhouse.dir(query.get('path') ?? ''));
	r.get('/sandboxes/:id/sessions/:sid/chats', ({ params }) => {
		const session = sessions.find(({ id }: { id: string }) => id === params.sid);
		if (!session) return notFound();
		const { opencodeSessionId: id, title, createdAt } = session;
		return { chats: id ? [{ id, title, createdAt }] : [] };
	});
	r.get('/sandboxes/:id/sessions/:sid/agent-chats', () => ({ chats: [] }));
	r.get('/sandboxes/:id/sessions/:sid/comments', () => ({ comments: [] }));
	r.get('/sandboxes/:id/sessions/:sid/authors', () => ({ authors: { msg_u3: greenhouse.ALEX } }));
	r.get('/sandboxes/:id/agents', () => ({ available: false, probing: false, agents: [] }));
	r.get('/sandboxes/:id/agent/usage', () => ({ available: false, reason: 'no_token' }));
	r.get('/sandboxes/:id/opencode/doc', () => ({}));
	r.get('/sandboxes/:id/opencode/config/providers', () => ({
		providers: [
			{
				id: 'anthropic',
				name: 'Anthropic',
				models: { 'claude-sonnet-4-5': { name: 'Claude Sonnet 4.5', limit: { context: 200_000 } } }
			}
		]
	}));
	for (const path of ['agent', 'command', 'permission', 'question'])
		r.get(`/sandboxes/:id/opencode/${path}`, () => []);
	r.get('/sandboxes/:id/opencode/global/event', ({ res }) => {
		openStream(res);
		return STREAMING;
	});
	r.get('/sandboxes/:id/opencode/session', () => [chat.info]);
	r.get('/sandboxes/:id/opencode/session/status', () => ({}));
	r.get('/sandboxes/:id/opencode/session/:chat', ({ params }) =>
		params.chat === chat.info.id ? chat.info : notFound()
	);
	r.get('/sandboxes/:id/opencode/session/:chat/message', ({ params }) =>
		params.chat === chat.info.id ? chat.messages : []
	);
	r.get('/me/context', () => ({ items: [] }));
	r.get('/ssh-identities', () => ({
		identities: [
			{
				id: 'laptop',
				name: 'laptop',
				publicKey: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIMockKeyLaptop4f2c alfd@laptop',
				createdAt: ago(60 * 24 * 90)
			},
			{
				id: 'studio',
				name: 'studio-desktop',
				publicKey: 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQMockKeyStudio9b1d alfd@studio',
				createdAt: ago(60 * 24 * 8)
			}
		]
	}));
	r.get('/users/me/integrations', () => ({
		integrations: [
			{ provider: 'github', account: 'alfd', linkedAt: ago(60 * 24 * 60) },
			{ provider: 'linear', account: 'Hack Club', linkedAt: ago(60 * 24 * 20) }
		]
	}));
	r.get('/users/me/integrations/linear', () => ({ connected: true, workspaceName: 'Hack Club' }));
	r.get('/integrations/linear/issues', () => ({
		connected: true,
		issues: greenhouse.linearIssues
	}));
	r.post('/integrations/slack/link/preview', () => ({
		teamId: 'T0123ABCD',
		slackUserId: 'U04ALFD',
		slackUserName: 'alfd',
		teamDomain: 'hackclub',
		expiresAt: ago(-9)
	}));
	r.post('/integrations/slack/link', () => ({ connected: true, teamId: 'T0123ABCD' }));
	r.get('/greenhouse/admin/limits', ({ query }) => {
		const term = query.get('search')?.toLowerCase() ?? '';
		const users = store.state.users
			.filter((user) => `${user.username} ${user.email}`.toLowerCase().includes(term))
			.map(({ id, username, email }) => ({
				id,
				username,
				email,
				imageUrl: null,
				maxSandboxes: limits.get(id) ?? null
			}));
		return { users, total: users.length };
	});
	r.put('/greenhouse/admin/limits/:id', ({ params, body }) => {
		limits.set(params.id, body.maxSandboxes);
		return { ok: true };
	});
	r.get('/share/sandbox', () => greenhouse.shareView);
	r.get('/share/sandbox/sessions/:sid/transcript', () => greenhouse.shareTranscript);
	r.get('/share/sandbox/sessions/:sid/changes', () => greenhouse.changes);
	r.get('/share/sandbox/sessions/:sid/diff', () => ({
		diff: greenhouse.shareDiff,
		truncated: false
	}));
}

const ROUTES: Record<string, (router: Router, ctx: MockContext) => void> = {
	forum: forumRoutes,
	announcements: announcementRoutes,
	greenhouse: greenhouseRoutes
};

export function graftRoutes(r: Router, ctx: MockContext) {
	const served = servedGrafts();
	r.get('/grafts', () => served.map((id) => ({ id })));
	for (const id of served) ROUTES[id]?.(r, ctx);
}
