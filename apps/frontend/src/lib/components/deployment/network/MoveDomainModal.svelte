<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { AppWindow, ArrowRightLeft } from '@lucide/svelte';
	import {
		Alert,
		Button,
		Dialog,
		Dropdown,
		type DropdownOption,
		EmptyState,
		Field,
		Skeleton,
		Icon
	} from '@orchardlabs/ui';
	import { Stack } from '$lib/components/ui';
	import { apiFetch } from '$lib/stores/api';

	interface DeploymentChoice {
		id: string;
		name: string;
		displayName?: string | null;
		project?: { id: string; name: string; slug: string } | null;
	}

	type PreviewItem = { kind: string; label: string; detail?: string };

	interface DomainMovePreview {
		blockers: string[];
		warnings: { code: string; title: string; detail: string }[];
		items?: PreviewItem[];
		destinationDeployment?: {
			id: string;
			name: string;
			serviceName: string | null;
			servicePort: number | null;
		};
	}

	let {
		open = $bindable(false),
		ingress = null,
		organizationId,
		currentDeploymentId,
		onmoved
	}: {
		open?: boolean;
		ingress: { id: string; host: string; path?: string | null } | null;
		organizationId: string;
		currentDeploymentId: string;
		onmoved?: (result: any) => void | Promise<void>;
	} = $props();

	const SAMPLE: PreviewItem[] = [
		{ kind: 'sample', label: 'Route', detail: 'app.example.com' },
		{ kind: 'sample', label: 'Certificate', detail: 'Kept as it is' }
	];

	const depFieldId = $props.id();

	let deployments = $state<DeploymentChoice[]>([]);
	let loadingList = $state(false);
	let selectedDeploymentId = $state('');
	let preview = $state<DomainMovePreview | null>(null);
	let loadingPreview = $state(false);
	let error = $state<string | null>(null);
	let listError = $state<string | null>(null);
	let submitting = $state(false);

	let wasOpen = false;
	let previewSeq = 0;

	const candidates = $derived(deployments.filter((d) => d.id !== currentDeploymentId));
	const options = $derived<DropdownOption[]>(
		candidates.map((d) => ({
			value: d.id,
			label: d.displayName || d.name,
			description: d.project?.name || undefined
		}))
	);

	const canSubmit = $derived(
		Boolean(ingress && selectedDeploymentId) &&
			!loadingPreview &&
			!submitting &&
			preview !== null &&
			preview.blockers.length === 0
	);

	async function loadDeployments() {
		loadingList = true;
		listError = null;
		try {
			const res = await apiFetch(`/apiv1/deployments?orgId=${encodeURIComponent(organizationId)}`);
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const list = (await res.json()) as DeploymentChoice[];
			deployments = Array.isArray(list) ? list : [];
			const first = deployments.find((d) => d.id !== currentDeploymentId);
			selectedDeploymentId = first?.id ?? '';
		} catch (e: any) {
			listError = e?.message || 'No connection';
		} finally {
			loadingList = false;
		}
	}

	async function fetchPreview(ingressId: string, depId: string) {
		const seq = ++previewSeq;
		loadingPreview = true;
		error = null;
		try {
			const params = new URLSearchParams({ destinationDeploymentId: depId });
			const res = await apiFetch(
				`/apiv1/ingresses/${encodeURIComponent(ingressId)}/move/preview?${params.toString()}`
			);
			if (seq !== previewSeq) return;
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				preview = null;
				error = data?.message || 'Could not preview domain move';
				return;
			}
			preview = data as DomainMovePreview;
		} catch (e: any) {
			if (seq !== previewSeq) return;
			preview = null;
			error = e?.message || 'Could not preview domain move';
		} finally {
			if (seq === previewSeq) loadingPreview = false;
		}
	}

	async function submit() {
		if (!canSubmit || !ingress) return;
		submitting = true;
		error = null;
		try {
			const res = await apiFetch(`/apiv1/ingresses/${encodeURIComponent(ingress.id)}/move`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ destinationDeploymentId: selectedDeploymentId })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				error = data?.message || 'Could not move domain';
				return;
			}
			open = false;
			await onmoved?.(data);
		} catch (e: any) {
			error = e?.message || 'Could not move domain';
		} finally {
			submitting = false;
		}
	}

	$effect(() => {
		if (open && !wasOpen) {
			wasOpen = true;
			preview = null;
			error = null;
			void loadDeployments();
		} else if (!open && wasOpen) {
			wasOpen = false;
			selectedDeploymentId = '';
			preview = null;
			error = null;
		}
	});

	$effect(() => {
		if (!open || !ingress?.id || !selectedDeploymentId) return;
		void fetchPreview(ingress.id, selectedDeploymentId);
	});
</script>

{#snippet destination()}
	<Field label="Destination app" for={depFieldId}>
		<Dropdown
			id={depFieldId}
			bind:value={selectedDeploymentId}
			{options}
			size="lg"
			placeholder="Choose an app"
		/>
	</Field>
{/snippet}

{#snippet summary(items: PreviewItem[])}
	<div class="dm-summary">
		{#each items as item (`${item.kind}:${item.label}`)}
			<div class="dm-row">
				<span class="dm-label">{item.label}</span>
				{#if item.detail}
					<span class="dm-detail">{item.detail}</span>
				{/if}
			</div>
		{/each}
	</div>
{/snippet}

<Dialog bind:open size="md" title="Move domain">
	<Stack gap="md">
		{#if ingress}
			<p class="text-callout text-muted">
				Point {ingress.host}{ingress.path && ingress.path !== '/' ? ingress.path : ''} at another app
				with no routing gap.
			</p>
		{/if}

		{#if loadingList}
			<span class="sr-only" role="status">Loading apps</span>
			<Skeleton>
				<Stack gap="md">
					{@render destination()}
					{@render summary(SAMPLE)}
				</Stack>
			</Skeleton>
		{:else if listError}
			<EmptyState
				size="sm"
				kind="error"
				title="Couldn't load apps"
				description={listError}
				onretry={loadDeployments}
			/>
		{:else if candidates.length === 0}
			<EmptyState
				size="sm"
				title="No other apps yet"
				description="A domain can move to another app in this organization."
			>
				{#snippet icon()}<Icon icon={AppWindow} />{/snippet}
			</EmptyState>
		{:else}
			{@render destination()}

			{#if loadingPreview}
				<span class="sr-only" role="status">Checking route</span>
				<Skeleton>{@render summary(SAMPLE)}</Skeleton>
			{:else if preview}
				{#if preview.blockers.length > 0}
					<Alert tone="error" title="Cannot move domain">
						{#each preview.blockers as blocker (blocker)}
							<div>{blocker}</div>
						{/each}
					</Alert>
				{/if}
				{#if preview.items && preview.items.length > 0}
					{@render summary(preview.items)}
				{/if}
			{/if}
		{/if}

		{#if error}
			<Reveal>
				<Alert tone="error">{error}</Alert>
			</Reveal>
		{/if}
	</Stack>

	{#snippet footer()}
		<Button variant="ghost" onclick={() => (open = false)}>Cancel</Button>
		<Button
			variant="primary"
			icon={ArrowRightLeft}
			loading={submitting}
			disabled={!canSubmit}
			onclick={submit}
		>
			Move domain
		</Button>
	{/snippet}
</Dialog>

<style>
	.dm-summary {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
		padding: var(--card-pad);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-sunken);
		box-shadow: var(--shadow-raised);
	}

	.dm-row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--gap-row);
		font-size: var(--text-callout);
		color: var(--text-default);
	}

	.dm-label {
		flex-shrink: 0;
	}

	.dm-detail {
		color: var(--text-muted);
		font-size: var(--text-caption);
		text-align: right;
	}
</style>
