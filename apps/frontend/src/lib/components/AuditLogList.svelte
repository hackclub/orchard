<script lang="ts">
	import { untrack } from 'svelte';
	import { apiFetch, toasts, selectedOrganization, subscribeOrgEvents } from '$lib/stores';
	import { History, RefreshCw } from '@lucide/svelte';
	import { Avatar } from '$lib/components/ui';
	import {
		Button,
		Card,
		EmptyState,
		Skeleton,
		List,
		ListRow,
		RelativeTime,
		SearchField,
		tip,
		Icon
	} from '@orchardlabs/ui';

	interface Props {
		scope: 'global' | { organizationId: string } | { deploymentId: string } | null;
		title?: string;
	}

	let { scope, title = 'Audit log' }: Props = $props();

	interface Actor {
		id: string;
		email: string;
		username?: string;
		firstName?: string | null;
		lastName?: string | null;
		imageUrl?: string | null;
	}
	interface Entry {
		id: string;
		createdAt: string;
		action: string;
		actorUserId: string | null;
		actorEmail: string | null;
		organizationId: string | null;
		projectId: string | null;
		deploymentId: string | null;
		targetType: string | null;
		targetId: string | null;
		targetLabel: string | null;
		metadata: Record<string, unknown> | null;
		actor: Actor | null;
	}

	let entries = $state<Entry[]>([]);
	let loading = $state(true);
	let loadingMore = $state(false);
	let nextCursor = $state<string | null>(null);
	let loadError = $state<string | null>(null);
	let actionFilter = $state('');
	let asked = $state('');
	let latest = 0;
	let filterBox = $state<HTMLElement>();

	const SAMPLE: Entry[] = [
		'deployment.created',
		'member.role_changed',
		'database.updated',
		'project.created',
		'deployment.restarted',
		'member.invited'
	].map((action, i) => ({
		id: String(i),
		createdAt: new Date().toISOString(),
		action,
		actorUserId: null,
		actorEmail: 'someone@example.com',
		organizationId: null,
		projectId: null,
		deploymentId: null,
		targetType: null,
		targetId: null,
		targetLabel: 'storefront',
		metadata: null,
		actor: null
	}));

	const source = $derived(scope ? JSON.stringify(scope) : null);

	function endpoint(): string {
		if (!scope) return '';
		if (scope === 'global') return '/apiv1/audit-logs/global';
		if ('organizationId' in scope) return `/apiv1/audit-logs/organization/${scope.organizationId}`;
		return `/apiv1/audit-logs/deployment/${scope.deploymentId}`;
	}

	async function load(reset = false) {
		if (!scope) return;
		const turn = ++latest;
		const filter = actionFilter.trim();
		if (reset) {
			if (!entries.length) loading = true;
			loadingMore = false;
			nextCursor = null;
		} else {
			loadingMore = true;
		}
		try {
			const params = new URLSearchParams({ limit: '50' });
			if (!reset && nextCursor) params.set('cursor', nextCursor);
			if (filter) params.set('action', filter);
			const res = await apiFetch(`${endpoint()}?${params}`);
			if (!res.ok) {
				const body = await res.json().catch(() => ({}));
				throw new Error(body.message || "Couldn't load audit logs");
			}
			const data = await res.json();
			if (turn !== latest) return;
			entries = reset ? data.entries : [...entries, ...data.entries];
			nextCursor = data.nextCursor;
			asked = filter;
			loadError = null;
		} catch (e) {
			if (turn !== latest) return;
			const message = e instanceof Error ? e.message : "Couldn't load audit logs";
			if (entries.length)
				toasts.add({
					title: "Couldn't load audit logs",
					description: message,
					color: 'error'
				});
			else loadError = message;
		} finally {
			if (turn === latest) {
				loading = false;
				loadingMore = false;
			}
		}
	}

	function startOver() {
		latest++;
		entries = [];
		nextCursor = null;
		loadError = null;
		asked = '';
		loading = true;
		loadingMore = false;
		void load(true);
	}

	function actorName(entry: Entry): string {
		if (!entry.actor) return entry.actorEmail || 'System';
		const fn = [entry.actor.firstName, entry.actor.lastName].filter(Boolean).join(' ');
		return fn || entry.actor.username || entry.actor.email;
	}

	function formatAction(action: string): string {
		return action
			.split('.')
			.map((p) => p.replace(/_/g, ' '))
			.join(' › ');
	}

	function formatMetadata(meta: Record<string, unknown> | null): string {
		if (!meta) return '';
		const parts: string[] = [];
		for (const [key, value] of Object.entries(meta)) {
			if (Array.isArray(value) && value.length === 2) {
				parts.push(`${key}: ${formatVal(value[0])} → ${formatVal(value[1])}`);
			} else if (value !== null && value !== undefined && value !== '') {
				parts.push(`${key}: ${formatVal(value)}`);
			}
		}
		return parts.join(' · ');
	}

	function formatVal(v: unknown): string {
		if (v === null) return '∅';
		if (typeof v === 'string') {
			if (/^[0-9a-f]{32,}$/i.test(v)) return v.slice(0, 7);
			return v.length > 60 ? v.slice(0, 60) + '…' : v;
		}
		return String(v);
	}

	function entryTitle(entry: Entry): string {
		const action = formatAction(entry.action);
		return entry.targetLabel ? `${action} · ${entry.targetLabel}` : action;
	}

	let searchTimer: ReturnType<typeof setTimeout> | null = null;
	function onFilterInput() {
		if (searchTimer) clearTimeout(searchTimer);
		searchTimer = setTimeout(() => scope && load(true), 300);
	}

	function clearFilter() {
		actionFilter = '';
		filterBox?.querySelector('input')?.focus();
		void load(true);
	}

	$effect(() => {
		void source;
		untrack(startOver);
	});

	function matchesScope(payload: { deploymentId?: string | null } | undefined): boolean {
		if (!scope) return false;
		if (scope === 'global' || 'organizationId' in scope) return true;
		return payload?.deploymentId === scope.deploymentId;
	}

	let liveTimer: ReturnType<typeof setTimeout> | null = null;
	$effect(() => {
		const orgId = $selectedOrganization?.id ?? null;
		if (!orgId) return;
		return subscribeOrgEvents(orgId, (ev) => {
			if (ev.type !== 'audit.created' || !matchesScope(ev.payload)) return;
			if (liveTimer) clearTimeout(liveTimer);
			liveTimer = setTimeout(() => {
				liveTimer = null;
				void load(true);
			}, 400);
		});
	});
</script>

{#snippet rows(list: Entry[])}
	<List inset={false} label={title}>
		{#each list as entry (entry.id)}
			<ListRow flush title={entryTitle(entry)}>
				{#snippet leading()}
					<Avatar
						user={entry.actor}
						seed={entry.actor ? undefined : (entry.actorEmail ?? 'system')}
						size={28}
					/>
				{/snippet}
				{#snippet subtitle()}
					{@const meta = formatMetadata(entry.metadata)}
					<span class="who" {@attach tip(() => actorName(entry))}>{actorName(entry)}</span>
					{#if meta}<span class="meta" {@attach tip(() => meta)}>· {meta}</span>{/if}
				{/snippet}
				{#snippet trailing()}<RelativeTime date={entry.createdAt} />{/snippet}
			</ListRow>
		{/each}
	</List>
{/snippet}

<Card {title} description="Last 180 days">
	{#snippet actions()}
		<div class="filter" bind:this={filterBox}>
			<SearchField
				size="sm"
				bind:value={actionFilter}
				oninput={onFilterInput}
				placeholder="Filter by action"
			/>
		</div>
		<Button
			variant="ghost"
			size="sm"
			icon={RefreshCw}
			label="Refresh audit log"
			disabled={!scope}
			onclick={() => load(true)}
		/>
	{/snippet}

	{#if loading}
		<Skeleton>{@render rows(SAMPLE)}</Skeleton>
	{:else if loadError}
		<EmptyState
			size="sm"
			kind="error"
			title="Couldn't load audit logs"
			description={loadError}
			onretry={() => load(true)}
		/>
	{:else if entries.length === 0 && asked}
		<EmptyState
			size="sm"
			kind="filtered"
			title="No entries match “{asked}”"
			clearLabel="Clear search"
			onclear={clearFilter}
		/>
	{:else if entries.length === 0}
		<EmptyState size="sm" title="No activity yet">
			{#snippet icon()}<Icon icon={History} />{/snippet}
		</EmptyState>
	{:else}
		{@render rows(entries)}
		{#if nextCursor}
			<div class="more">
				<Button variant="ghost" size="sm" loading={loadingMore} onclick={() => load(false)}>
					Load more
				</Button>
			</div>
		{/if}
	{/if}
</Card>

<style>
	.filter {
		width: 16rem;
	}
	.who,
	.meta {
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.meta {
		flex-shrink: 100;
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
	}
	.more {
		display: flex;
		justify-content: center;
		padding-top: var(--space-2);
	}
</style>
