<script lang="ts">
	import { sharedPart } from '$lib/utils/shared-parts';
	import Reveal from '$lib/components/Reveal.svelte';
	import { presence } from '$lib/utils/transitions';
	import { group, lift } from '@orchardlabs/ui/motion';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { Button, Input, EmptyState, Skeleton, Icon } from '@orchardlabs/ui';
	import { page } from '$app/stores';
	import { onDestroy, onMount } from 'svelte';
	import { apiFetch, selectedOrganization, toasts, subscribeOrgEvents } from '$lib/stores';
	import { Plus, Users, Boxes, ArrowRight, Trash2 } from '@lucide/svelte';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';

	const orgSlug = $derived($page.params.orgSlug);

	interface Workspace {
		id: string;
		name: string;
		slug: string;
		description?: string;
		createdAt: string;
		_count?: { projects: number; members: number };
		members?: Array<{
			id: string;
			user: { firstName?: string; lastName?: string; email: string; imageUrl?: string };
		}>;
		projects?: Array<{ id: string; name: string; slug: string }>;
	}

	const SAMPLE: Workspace[] = [1, 2, 3].map((n) => ({
		id: `sample-${n}`,
		name: 'Workspace name',
		slug: `sample-${n}`,
		description: 'What this workspace is for',
		createdAt: ''
	}));

	let workspaces = $state<Workspace[]>([]);
	let loading = $state(true);
	let failed = $state(false);
	let creating = $state(false);
	let newName = $state('');
	let showCreate = $state(false);
	let deleteTarget = $state<Workspace | null>(null);
	let deleting = $state(false);

	function toSlug(n: string) {
		return n
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '');
	}

	async function fetchWorkspaces() {
		if (!workspaces.length) loading = true;
		try {
			const res = await apiFetch('/apiv1/workspaces');
			if (!res.ok) throw new Error();
			let all = await res.json();
			const orgId = $selectedOrganization?.id;
			if (orgId) all = all.filter((w: any) => w.organizationId === orgId);

			// Fetch details for member/project counts
			const detailed = await Promise.all(
				all.map(async (ws: any) => {
					try {
						const r = await apiFetch(`/apiv1/workspaces/slug/${ws.slug}`);
						return r.ok ? await r.json() : ws;
					} catch {
						return ws;
					}
				})
			);

			workspaces = detailed;
			failed = false;
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	async function createWorkspace() {
		const name = newName.trim();
		if (!name || creating) return;
		creating = true;
		try {
			const slug = toSlug(name);
			const orgId = $selectedOrganization?.id;

			const wsRes = await apiFetch('/apiv1/workspaces', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name, slug, organizationId: orgId })
			});
			if (!wsRes.ok) {
				const d = await wsRes.json().catch(() => ({}));
				throw new Error(d.message || "Couldn't create");
			}
			const ws = await wsRes.json();

			const projectRes = await apiFetch('/apiv1/projects', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name, slug, workspaceId: ws.id })
			});
			if (!projectRes.ok) {
				const d = await projectRes.json().catch(() => ({}));
				fetchWorkspaces();
				throw new Error(d.message || `Created the workspace, but couldn't create its project`);
			}

			toasts.add({ title: `Created "${name}"`, color: 'success' });
			newName = '';
			showCreate = false;
			fetchWorkspaces();
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : "Couldn't create", color: 'error' });
		} finally {
			creating = false;
		}
	}

	async function deleteWorkspace() {
		if (!deleteTarget || deleting) return;
		deleting = true;
		try {
			const res = await apiFetch(`/apiv1/workspaces/${deleteTarget.id}?force=true`, {
				method: 'DELETE'
			});
			if (!res.ok) {
				const d = await res.json().catch(() => ({}));
				throw new Error(d.message || "Couldn't delete");
			}
			toasts.add({ title: `Deleted "${deleteTarget.name}"`, color: 'success' });
			deleteTarget = null;
			fetchWorkspaces();
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : "Couldn't delete", color: 'error' });
		} finally {
			deleting = false;
		}
	}

	let unsub: (() => void) | null = null;
	let subscribedOrgId: string | null = null;
	let refreshTimer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		const id = $selectedOrganization?.id ?? null;
		if (!id || id === subscribedOrgId) return;
		subscribedOrgId = id;
		unsub?.();
		unsub = subscribeOrgEvents(id, (ev) => {
			if (ev.type === 'deployment.metrics' || ev.type === 'heartbeat') return;
			if (refreshTimer) return;
			refreshTimer = setTimeout(() => {
				refreshTimer = null;
				fetchWorkspaces();
			}, 2000);
		});
	});

	onDestroy(() => {
		unsub?.();
		if (refreshTimer) clearTimeout(refreshTimer);
	});

	onMount(fetchWorkspaces);

	const moves = rowMotion();
</script>

{#snippet card(ws: Workspace)}
	<div class="ws-card-top">
		<div class="ws-card-icon"><Icon icon={Boxes} text="body" /></div>
		<div class="ws-card-info">
			<span class="ws-card-name" {@attach sharedPart('name', `/${orgSlug}/workspaces/${ws.slug}`)}
				>{ws.name}</span
			>
			{#if ws.description}
				<span class="ws-card-desc">{ws.description}</span>
			{/if}
		</div>
		<button
			class="ws-card-del"
			onclick={(e) => {
				e.preventDefault();
				e.stopPropagation();
				deleteTarget = ws;
			}}
			aria-label="Delete"
		>
			<Icon icon={Trash2} text="footnote" />
		</button>
	</div>
	<div class="ws-card-foot">
		<span class="ws-card-stat"
			><Icon icon={Users} text="micro" /> {ws.members?.length ?? 0} members</span
		>
		<span class="ws-card-stat">{ws.projects?.length ?? 0} projects</span>
		<Icon icon={ArrowRight} text="footnote" class="ws-card-arrow" />
	</div>
{/snippet}

<div class="pg page-measure">
	<div class="pg-head">
		<div>
			<h1 class="pg-title">Workspaces</h1>
			<p class="pg-sub">Manage your workspaces and their members.</p>
		</div>
		<Button variant="primary" onclick={() => (showCreate = true)}>
			<Icon icon={Plus} text="body" /> New workspace
		</Button>
	</div>

	{#if showCreate}
		<div in:presence out:presence class="create-bar">
			<div class="create-input-wrap">
				<Input
					type="text"
					placeholder="Workspace name"
					bind:value={newName}
					onkeydown={(e: KeyboardEvent) => {
						if (e.key === 'Enter') createWorkspace();
						if (e.key === 'Escape') {
							showCreate = false;
							newName = '';
						}
					}}
				/>
			</div>
			<Button
				variant="primary"
				size="sm"
				onclick={createWorkspace}
				loading={creating}
				disabled={!newName.trim()}
			>
				Create
			</Button>
			<Button
				variant="ghost"
				size="sm"
				onclick={() => {
					showCreate = false;
					newName = '';
				}}>Cancel</Button
			>
		</div>
	{/if}

	{#if loading}
		<span class="sr-only" role="status">Loading workspaces</span>
		<Skeleton>
			<div class="ws-grid">
				{#each SAMPLE as ws (ws.id)}
					<div class="ws-card">{@render card(ws)}</div>
				{/each}
			</div>
		</Skeleton>
	{:else}
		{#if failed && workspaces.length === 0}
			<Reveal>
				<EmptyState kind="error" title="Couldn't load workspaces" onretry={fetchWorkspaces} />
			</Reveal>
		{:else if workspaces.length === 0}
			<Reveal>
				<EmptyState title="No workspaces yet">
					{#snippet icon()}<Icon icon={Boxes} />{/snippet}
					<Button variant="primary" icon={Plus} onclick={() => (showCreate = true)}
						>Create workspace</Button
					>
				</EmptyState>
			</Reveal>
		{:else}
			<Reveal>
				<div class="ws-grid" {@attach moves.reflow} {@attach group('dim')}>
					{#each workspaces as ws (ws.id)}
						<a
							in:moves.arrive
							out:moves.depart
							{@attach lift('card')}
							href="/{orgSlug}/workspaces/{ws.slug}"
							class="ws-card"
						>
							{@render card(ws)}
						</a>
					{/each}
				</div>
			</Reveal>
		{/if}
	{/if}
</div>

{#if deleteTarget}
	<ConfirmModal
		bind:open={
			() => !!deleteTarget,
			(v) => {
				if (!v) deleteTarget = null;
			}
		}
		title={`Delete "${deleteTarget.name}"?`}
		description="This permanently deletes this workspace and all its projects, apps, databases and domains. You can't undo this."
		confirmLabel="Delete workspace"
		onconfirm={deleteWorkspace}
		oncancel={() => (deleteTarget = null)}
	/>
{/if}

<style>
	.pg {
		--page-w: 52rem;
		padding: var(--space-10) var(--page-gutter) var(--space-16);
	}
	.pg-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--gap-card);
		margin-bottom: var(--space-8);
	}
	.pg-title {
		font-size: var(--text-title-2);
		line-height: var(--lh-title-2);
		font-weight: var(--weight-semibold);
		color: var(--center-channel-color);
		margin: 0;
	}
	.pg-sub {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--surface-muted);
		margin: var(--space-1) 0 0;
	}

	.create-bar {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		margin-bottom: var(--space-6);
		padding: var(--card-pad);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
	}
	.create-input-wrap {
		flex: 1;
		min-width: 0;
	}

	.ws-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
		gap: var(--gap-row);
	}

	.ws-card {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		padding: var(--card-pad);
		text-decoration: none;
		color: var(--center-channel-color);
		cursor: pointer;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
	}

	.ws-card-top {
		display: flex;
		align-items: flex-start;
		gap: var(--gap-row);
	}
	.ws-card-icon {
		width: 2rem;
		height: 2rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		mask: var(--squircle);
		corner-shape: var(--corner);
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: color-mix(in srgb, var(--sidebar-text-active-border) 10%, transparent);
		color: var(--sidebar-text-active-border);
	}
	.ws-card-info {
		flex: 1;
		min-width: 0;
	}
	.ws-card-name {
		width: fit-content;
		max-width: 100%;
		display: block;
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		font-weight: var(--weight-semibold);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.ws-card-desc {
		display: block;
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		color: var(--surface-muted);
		margin-top: 2px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.ws-card-del {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: var(--radius-mark);
		corner-shape: var(--corner-capsule);
		border: none;
		background: none;
		color: var(--surface-muted);
		cursor: pointer;
		opacity: 0;
		transition:
			background-color var(--fade-color) var(--curve-out),
			border-color var(--fade-color) var(--curve-out),
			color var(--fade-color) var(--curve-out),
			box-shadow var(--fade-color) var(--curve-out),
			opacity var(--fade-color) var(--curve-out);
		flex-shrink: 0;
	}
	@media (hover: hover) and (pointer: fine) {
		.ws-card:hover .ws-card-del {
			opacity: 1;
		}
	}
	@media (hover: hover) and (pointer: fine) {
		.ws-card-del:hover {
			color: var(--error-text-color);
			background: color-mix(in srgb, var(--error-text-color) 10%, transparent);
		}
	}

	.ws-card-foot {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
	}
	.ws-card-stat {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		color: var(--surface-muted);
	}
	:global(.ws-card-arrow) {
		margin-left: auto;
		color: var(--surface-muted);
		opacity: 0;
		transition: opacity var(--fade-in) var(--curve-out);
	}
	@media (hover: hover) and (pointer: fine) {
		.ws-card:hover :global(.ws-card-arrow) {
			opacity: 1;
		}
	}
</style>
