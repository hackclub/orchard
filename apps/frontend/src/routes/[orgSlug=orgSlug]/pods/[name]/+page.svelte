<script lang="ts">
	import { press } from '@orchardlabs/ui/motion';
	import { page } from '$app/stores';
	import { onMount, onDestroy, untrack } from 'svelte';
	import { apiFetch, toasts, selectedOrganization, subscribeOrgEvents } from '$lib/stores';
	import { RefreshCw, MoreVertical, Trash2, Terminal } from '@lucide/svelte';
	import {
		Alert,
		Button,
		Dropdown,
		EmptyState,
		Menu,
		MenuItem,
		PageHeader,
		Skeleton,
		StatusBadge,
		StatusDot,
		podStatus,
		statusMeta,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { LogViewer } from '$lib/components/ui';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import { PodLogSource } from '$lib/utils/log-sources.svelte';
	import { errorMessage } from '$lib/components/database/recovery';
	import { formatRelativeTime } from '$lib/utils/format';
	import type { PageData } from './$types';

	interface ContainerStatus {
		name: string;
		ready: boolean;
		restartCount?: number;
	}

	interface PodContainer {
		name: string;
		image: string;
	}

	interface Pod {
		metadata: {
			name: string;
			namespace: string;
		};
		spec: {
			containers: PodContainer[];
		};
		status: {
			phase: string;
			podIP?: string;
			hostIP?: string;
			startTime?: string;
			containerStatuses?: ContainerStatus[];
		};
	}

	const TRY_AGAIN = 'Try again in a moment.';

	let pod = $state<Pod | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let selectedContainer = $state<string>('');
	let live = $state(false);
	let scrolledUp = $state(false);
	let showDeleteModal = $state(false);
	let deleting = $state(false);

	let { data } = $props<{ data: PageData }>();
	const podName = $derived(data.podName);
	const orgSlug = $derived($page.params.orgSlug);
	const namespace = $derived(data.namespace);
	let podSseUnsub: (() => void) | null = null;

	const logSource = new PodLogSource({
		podName: () => podName,
		namespace: () => namespace,
		container: () => selectedContainer,
		restarts: () =>
			pod?.status?.containerStatuses?.find((s) => s.name === selectedContainer)?.restartCount ?? 0
	});

	const sample = $derived<Pod>({
		metadata: { name: podName, namespace },
		spec: { containers: [{ name: 'app', image: 'registry.example.com/team/app:4f9c21e' }] },
		status: {
			phase: 'Running',
			podIP: '10.42.0.128',
			hostIP: '192.168.1.12',
			startTime: new Date(Date.now() - 7_200_000).toISOString()
		}
	});

	function show(next: Pod) {
		pod = next;
		error = null;
		if (!selectedContainer) selectedContainer = next.spec?.containers?.[0]?.name ?? '';
	}

	async function fetchPodDetails({
		silent = false,
		seeded
	}: { silent?: boolean; seeded?: Promise<void> } = {}) {
		if (!silent) loading = true;
		try {
			const response = await apiFetch(`/apiv1/pods/${podName}?namespace=${namespace}`);
			if (!response.ok) throw new Error(await errorMessage(response, TRY_AGAIN));
			show(await response.json());
		} catch (e) {
			await seeded;
			if (!silent && !(seeded && pod)) error = e instanceof Error ? e.message : TRY_AGAIN;
		} finally {
			if (!silent) loading = false;
		}
	}

	async function deletePod() {
		if (deleting) return;
		deleting = true;
		try {
			const res = await apiFetch(`/apiv1/pods/${podName}?namespace=${namespace}`, {
				method: 'DELETE'
			});
			if (!res.ok) {
				const d = await res.json().catch(() => ({}));
				throw new Error(d.message || "Couldn't delete pod");
			}
			toasts.add({
				title: 'Pod deleted',
				description: 'Kubernetes starts a replacement',
				color: 'success'
			});
			window.history.back();
		} catch (e) {
			toasts.add({
				title: "Couldn't delete pod",
				description: e instanceof Error ? e.message : "Couldn't delete pod",
				color: 'error'
			});
		} finally {
			deleting = false;
		}
	}

	$effect(() => {
		const container = selectedContainer;
		if (!container) return;
		untrack(() => {
			logSource.clear();
			logSource.refresh();
		});
	});

	$effect(() => {
		if (!live || !selectedContainer) return;
		const handle = setInterval(() => {
			if (document.hidden) return;
			logSource.refresh(true);
		}, 3000);
		return () => clearInterval(handle);
	});

	onMount(() => {
		const seeded = data.podPromise.then(
			(seed: Pod) => {
				if (!pod) show(seed);
			},
			() => {}
		);
		fetchPodDetails({ seeded });
		const orgIdForSse = $selectedOrganization?.id;
		if (orgIdForSse) {
			podSseUnsub = subscribeOrgEvents(orgIdForSse, (ev) => {
				if (ev.type === 'pod.changed' || ev.type === 'deployment.changed') {
					fetchPodDetails({ silent: true });
				}
			});
		}
	});

	onDestroy(() => podSseUnsub?.());
</script>

{#snippet details(pod: Pod, waiting: boolean)}
	{@const containers = pod.spec.containers ?? []}
	{@const image = containers.length === 1 ? containers[0].image : null}
	<PageHeader
		back={{ label: 'Back', onclick: () => window.history.back() }}
		title={pod.metadata.name}
		mono
		collapse={false}
		class="mb-6"
	>
		{#snippet badge()}<StatusBadge meta={podStatus(pod.status.phase)} />{/snippet}
		{#snippet meta()}
			<span>{pod.metadata.namespace}</span>
			{#if pod.status.startTime}
				<span class="meta-sep">&middot;</span>
				<span
					{@attach tip(
						() => pod.status.startTime && new Date(pod.status.startTime).toLocaleString()
					)}
				>
					started {formatRelativeTime(new Date(pod.status.startTime))}
				</span>
			{/if}
			{#if pod.status.podIP}
				<span class="meta-sep">&middot;</span>
				<span class="type-ident">{pod.status.podIP}</span>
			{/if}
			{#if pod.status.hostIP}
				<span class="type-ident">&rarr; node {pod.status.hostIP}</span>
			{/if}
			{#if image}
				<span class="meta-sep">&middot;</span>
				<span class="type-ident truncate" {@attach tip(() => image)}>{image}</span>
			{/if}
		{/snippet}
		{#snippet actions()}
			<Button
				variant="secondary"
				size="sm"
				icon={RefreshCw}
				loading={loading && !waiting}
				onclick={() => fetchPodDetails()}
			>
				Refresh
			</Button>
			<Menu placement="bottom-end">
				{#snippet trigger(attrs, _open)}
					<Button variant="ghost" size="sm" aria-label="More actions" {...attrs}>
						<Icon icon={MoreVertical} text="body" />
					</Button>
				{/snippet}
				<MenuItem onclick={() => (showDeleteModal = true)}>
					<Icon icon={Trash2} text="footnote" /> Delete pod
				</MenuItem>
			</Menu>
		{/snippet}
	</PageHeader>

	{#if !waiting && error}
		<div class="mb-6">
			<Alert tone="error" title="Couldn't refresh pod details">{error}</Alert>
		</div>
	{/if}

	{#if containers.length > 1}
		<div class="pod-containers">
			{#each containers as container (container.name)}
				{@const cs = pod.status.containerStatuses?.find((s) => s.name === container.name)}
				<button
					type="button"
					class="pod-container-row"
					{@attach press('row')}
					class:pod-container-row--active={selectedContainer === container.name}
					onclick={() => (selectedContainer = container.name)}
				>
					<StatusDot
						meta={statusMeta(cs?.ready ? 'success' : 'error', cs?.ready ? 'Ready' : 'Not ready')}
						size={8}
					/>
					<span class="pod-container-name">{container.name}</span>
					<span class="pod-container-image" {@attach tip(() => container.image)}
						>{container.image}</span
					>
				</button>
			{/each}
		</div>
	{/if}

	<div class="pod-logs">
		<div class="pod-logs-toolbar">
			{#if containers.length > 1}
				<div class="pod-logs-container">
					<Dropdown
						bind:value={selectedContainer}
						ariaLabel="Container"
						options={containers.map((container) => ({
							value: container.name,
							label: container.name
						}))}
					/>
				</div>
			{/if}
			<div class="flex-1"></div>
			<Button variant={live ? 'primary' : 'secondary'} size="sm" onclick={() => (live = !live)}>
				Live
			</Button>
			<Button
				variant="secondary"
				size="sm"
				onclick={() => logSource.refresh()}
				loading={logSource.loading}
				aria-label="Refresh logs"
			>
				{#if !logSource.loading}
					<Icon icon={RefreshCw} text="body" />
				{/if}
			</Button>
		</div>
		<LogViewer
			surface="dark"
			toolbar
			filename={podName}
			lines={logSource.lines}
			loading={waiting || logSource.loading}
			loadingMore={logSource.loadingMore}
			error={logSource.error}
			onretry={() => logSource.refresh()}
			atStart={logSource.atStart}
			earlierFailed={logSource.earlierFailed}
			bind:scrolledUp
			onLoadEarlier={() => logSource.loadEarlier()}
		>
			{#snippet empty()}
				<EmptyState size="sm" title="No output yet">
					{#snippet icon()}<Icon icon={Terminal} />{/snippet}
				</EmptyState>
			{/snippet}
		</LogViewer>
	</div>
{/snippet}

<div class="page-measure [--page-w:64rem] px-(--page-gutter) py-6">
	{#if pod}
		{@render details(pod, false)}
	{:else if loading}
		<span class="sr-only" role="status">Loading pod details</span>
		<Skeleton>{@render details(sample, true)}</Skeleton>
	{:else}
		<EmptyState
			kind="error"
			title="Couldn't load pod details"
			description={error ?? undefined}
			onretry={() => fetchPodDetails()}
		/>
	{/if}
</div>

<ConfirmModal
	bind:open={showDeleteModal}
	title="Delete pod"
	description="The pod stops, and Kubernetes starts a replacement."
	confirmLabel="Delete pod"
	onconfirm={deletePod}
	oncancel={() => {}}
/>

<style>
	.meta-sep {
		opacity: 0.5;
	}

	.pod-containers {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
		margin-bottom: var(--space-4);
	}

	.pod-container-row {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-control);
		corner-shape: var(--corner-capsule);
		border: none;
		background: none;
		text-align: start;
		cursor: pointer;
		min-width: 0;
		--motion-also: background-color var(--fade-color) var(--curve-out);
	}

	@media (hover: hover) and (pointer: fine) {
		.pod-container-row:hover {
			background-color: var(--bg-hover);
		}
	}

	.pod-container-row--active {
		background-color: var(--accent-subtle);
	}

	.pod-container-name {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: var(--weight-semibold);
		color: var(--text-default);
		flex-shrink: 0;
	}

	.pod-container-image {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		min-width: 0;
	}

	.pod-logs {
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	.pod-logs-toolbar {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		margin-bottom: var(--space-3);
	}

	.pod-logs-container {
		width: 14rem;
		min-width: 0;
	}

	.pod-logs :global(.lv--dark) {
		flex: none;
		height: min(62vh, 40rem);
	}
</style>
