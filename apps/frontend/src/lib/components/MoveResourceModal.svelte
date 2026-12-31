<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { FolderInput } from '@lucide/svelte';
	import { Stack } from '$lib/components/ui';
	import {
		Alert,
		Button,
		Dropdown,
		EmptyState,
		Field,
		Input,
		Dialog,
		Skeleton,
		type DropdownOption
	} from '@orchardlabs/ui';
	import { apiFetch } from '$lib/stores/api';
	import { toasts } from '$lib/stores';

	export type MoveResourceType = 'deployment' | 'database' | 'job' | 'compose_stack';

	interface ProjectOption {
		id: string;
		name: string;
		slug: string;
	}

	interface EnvironmentOption {
		id: string;
		name: string;
		slug: string;
		isDefault?: boolean;
	}

	interface MovePreviewItem {
		kind: string;
		label: string;
		detail?: string;
	}

	interface MoveWarning {
		code: string;
		title: string;
		detail: string;
	}

	interface MovePreview {
		proposedName: string;
		nameCollision: boolean;
		blockers: string[];
		warnings: MoveWarning[];
		items?: MovePreviewItem[];
	}

	const SAMPLE_PROJECT: DropdownOption[] = [{ value: 'sample', label: 'Storefront' }];

	const SAMPLE_ITEMS: MovePreviewItem[] = [
		{ kind: 'app', label: 'App settings', detail: '1 app' },
		{ kind: 'env', label: 'Environment variables', detail: '12 variables' },
		{ kind: 'domain', label: 'Domains', detail: '2 domains' }
	];

	const ROUTE_PREFIX: Record<MoveResourceType, string> = {
		deployment: 'deployments',
		database: 'databases',
		job: 'jobs',
		compose_stack: 'compose-stacks'
	};

	const TYPE_LABEL: Record<MoveResourceType, string> = {
		deployment: 'app',
		database: 'database',
		job: 'job',
		compose_stack: 'compose stack'
	};

	let {
		open = $bindable(false),
		resourceType,
		resourceId,
		resourceName,
		organizationId,
		currentProjectId,
		currentEnvironmentId = null,
		onmoved
	}: {
		open?: boolean;
		resourceType: MoveResourceType;
		resourceId: string;
		resourceName: string;
		organizationId: string;
		currentProjectId: string;
		currentEnvironmentId?: string | null;
		onmoved?: (result: any) => void | Promise<void>;
	} = $props();

	const uid = $props.id();
	const projectFieldId = `${uid}-project`;
	const envFieldId = `${uid}-env`;
	const nameFieldId = `${uid}-name`;

	let projects = $state<ProjectOption[]>([]);
	let loadingProjects = $state(false);
	let projectsError = $state<string | null>(null);
	let environments = $state<EnvironmentOption[]>([]);
	let loadingEnvs = $state(false);

	let selectedProjectId = $state('');
	let selectedEnvId = $state('');
	let customName = $state('');

	let preview = $state<MovePreview | null>(null);
	let loadingPreview = $state(false);
	let previewError = $state<string | null>(null);
	let submitting = $state(false);
	let submitError = $state<string | null>(null);

	let wasOpen = false;
	let loadedEnvProjectId = '';
	let previewSeq = 0;

	const label = $derived(TYPE_LABEL[resourceType]);
	const supportsEnv = $derived(resourceType !== 'job');

	const candidateProjects = $derived(
		resourceType === 'job' ? projects.filter((p) => p.id !== currentProjectId) : projects
	);

	const projectOptions = $derived<DropdownOption[]>(
		candidateProjects.map((p) => ({
			value: p.id,
			label: p.name,
			description: p.id === currentProjectId ? `${p.slug} (current)` : p.slug
		}))
	);

	const candidateEnvs = $derived(
		selectedProjectId === currentProjectId && currentEnvironmentId
			? environments.filter((e) => e.id !== currentEnvironmentId)
			: environments
	);

	const envOptions = $derived<DropdownOption[]>(
		candidateEnvs.map((e) => ({
			value: e.id,
			label: e.name,
			description: e.slug
		}))
	);

	const showEnvPicker = $derived(
		supportsEnv &&
			Boolean(selectedProjectId) &&
			(candidateEnvs.length > 1 || selectedProjectId === currentProjectId)
	);

	const canSubmit = $derived(
		Boolean(selectedProjectId) &&
			(!supportsEnv || !showEnvPicker || Boolean(selectedEnvId)) &&
			!loadingPreview &&
			!submitting &&
			preview !== null &&
			preview.blockers.length === 0
	);

	async function loadProjects() {
		loadingProjects = true;
		projectsError = null;
		try {
			const res = await apiFetch(`/apiv1/projects?orgId=${encodeURIComponent(organizationId)}`);
			if (!res.ok) throw new Error("Couldn't load projects");
			const list = (await res.json()) as ProjectOption[];
			projects = Array.isArray(list) ? list : [];
			const firstOther = projects.find((p) => p.id !== currentProjectId);
			if (firstOther) {
				selectedProjectId = firstOther.id;
			} else if (supportsEnv && projects.length > 0) {
				selectedProjectId = projects[0].id;
			} else {
				selectedProjectId = '';
			}
		} catch (e: any) {
			projectsError = e?.message || "Couldn't load projects";
		} finally {
			loadingProjects = false;
		}
	}

	async function loadEnvironments(projectId: string) {
		if (!supportsEnv || !projectId) {
			environments = [];
			selectedEnvId = '';
			return;
		}
		loadingEnvs = true;
		try {
			const res = await apiFetch(`/apiv1/projects/${encodeURIComponent(projectId)}/environments`);
			if (!res.ok) {
				environments = [];
				selectedEnvId = '';
				return;
			}
			const list = (await res.json()) as EnvironmentOption[];
			environments = Array.isArray(list) ? list : [];
			const pool =
				projectId === currentProjectId && currentEnvironmentId
					? environments.filter((e) => e.id !== currentEnvironmentId)
					: environments;
			const def = pool.find((e) => e.isDefault) ?? pool[0];
			selectedEnvId = def?.id ?? '';
		} finally {
			loadingEnvs = false;
		}
	}

	async function fetchPreview(projectId: string, envId: string, name: string) {
		const seq = ++previewSeq;
		if (!projectId || (supportsEnv && projectId === currentProjectId && !envId)) {
			preview = null;
			previewError = null;
			return;
		}
		loadingPreview = true;
		previewError = null;
		try {
			const params = new URLSearchParams({ destinationProjectId: projectId });
			if (supportsEnv && envId) params.set('destinationEnvironmentId', envId);
			if (name.trim() && name.trim() !== resourceName) params.set('name', name.trim());
			const res = await apiFetch(
				`/apiv1/${ROUTE_PREFIX[resourceType]}/${encodeURIComponent(resourceId)}/move/preview?${params.toString()}`
			);
			if (seq !== previewSeq) return;
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				preview = null;
				previewError = data?.message || 'Could not preview this move';
				return;
			}
			preview = data as MovePreview;
		} catch (e: any) {
			if (seq !== previewSeq) return;
			preview = null;
			previewError = e?.message || 'Could not preview this move';
		} finally {
			if (seq === previewSeq) loadingPreview = false;
		}
	}

	async function submitMove() {
		if (!canSubmit) return;
		submitting = true;
		submitError = null;
		try {
			const body: Record<string, string> = { destinationProjectId: selectedProjectId };
			if (supportsEnv && selectedEnvId) body.destinationEnvironmentId = selectedEnvId;
			if (customName.trim() && customName.trim() !== resourceName) {
				body.name = customName.trim();
			}
			const res = await apiFetch(
				`/apiv1/${ROUTE_PREFIX[resourceType]}/${encodeURIComponent(resourceId)}/move`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(body)
				}
			);
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				submitError = data?.message || `Failed to move ${label}`;
				return;
			}
			open = false;
			if (data.pending) {
				const destination = projects.find((p) => p.id === selectedProjectId)?.name;
				toasts.add({
					title: `Moving ${resourceName}`,
					description: `It keeps running here until it's ready in ${destination ?? 'the new project'}.`,
					color: 'info'
				});
				return;
			}
			await onmoved?.(data);
		} catch (e: any) {
			submitError = e?.message || `Failed to move ${label}`;
		} finally {
			submitting = false;
		}
	}

	$effect(() => {
		if (open && !wasOpen) {
			wasOpen = true;
			customName = resourceName;
			preview = null;
			previewError = null;
			submitError = null;
			loadedEnvProjectId = '';
			void loadProjects();
		} else if (!open && wasOpen) {
			wasOpen = false;
			selectedProjectId = '';
			selectedEnvId = '';
			environments = [];
			preview = null;
			previewError = null;
			submitError = null;
			loadedEnvProjectId = '';
		}
	});

	$effect(() => {
		if (!open || !selectedProjectId) return;
		if (supportsEnv && selectedProjectId !== loadedEnvProjectId) {
			loadedEnvProjectId = selectedProjectId;
			void loadEnvironments(selectedProjectId);
		}
	});

	$effect(() => {
		if (!open || !selectedProjectId || loadingEnvs) return;
		const pid = selectedProjectId;
		const eid = selectedEnvId;
		const n = customName;
		const timer = setTimeout(() => {
			void fetchPreview(pid, eid, n);
		}, 120);
		return () => clearTimeout(timer);
	});
</script>

{#snippet summary(items: MovePreviewItem[])}
	<div class="move-summary">
		<div class="move-summary-head">Included in this move</div>
		<ul class="move-items">
			{#each items as item (`${item.kind}:${item.label}`)}
				<li class="move-item">
					<span class="move-item-label">{item.label}</span>
					{#if item.detail}
						<span class="move-item-detail">{item.detail}</span>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
{/snippet}

<Dialog bind:open size="md" title="Move {label} to another project">
	<Stack gap="md">
		{#if loadingProjects}
			<Skeleton>
				<Stack gap="md">
					<Field label="Destination project">
						<Dropdown value="sample" options={SAMPLE_PROJECT} size="lg" />
					</Field>
					<Field label="Name in destination">
						<Input value={resourceName} />
					</Field>
					{@render summary(SAMPLE_ITEMS)}
				</Stack>
			</Skeleton>
		{:else if projectsError}
			<EmptyState
				size="sm"
				kind="error"
				title="Couldn't load projects"
				description={projectsError}
				onretry={loadProjects}
			/>
		{:else if candidateProjects.length === 0}
			<Alert tone="info">
				Create another project in this organization before moving {resourceName}.
			</Alert>
		{:else}
			<Field label="Destination project" for={projectFieldId}>
				<Dropdown
					id={projectFieldId}
					bind:value={selectedProjectId}
					options={projectOptions}
					size="lg"
					placeholder="Choose a project"
				/>
			</Field>

			{#if showEnvPicker}
				{#if candidateEnvs.length > 0}
					<Field label="Environment" for={envFieldId}>
						<Dropdown
							id={envFieldId}
							bind:value={selectedEnvId}
							options={envOptions}
							size="lg"
							placeholder="Choose an environment"
						/>
					</Field>
				{:else}
					<Alert tone="info">
						This project only has one environment. Pick another project to move {resourceName}.
					</Alert>
				{/if}
			{/if}

			<Field label="Name in destination" for={nameFieldId}>
				<Input id={nameFieldId} bind:value={customName} placeholder={resourceName} />
			</Field>

			{#if loadingPreview}
				<Skeleton>
					{@render summary(preview?.items?.length ? preview.items : SAMPLE_ITEMS)}
				</Skeleton>
			{:else if previewError}
				<Alert tone="error">{previewError}</Alert>
			{:else if preview}
				{#if preview.blockers.length > 0}
					<Alert tone="error" title="Cannot move right now">
						<ul class="move-list">
							{#each preview.blockers as blocker (blocker)}
								<li>{blocker}</li>
							{/each}
						</ul>
					</Alert>
				{/if}

				{#if preview.items && preview.items.length > 0}
					{@render summary(preview.items)}
				{/if}

				{#each preview.warnings as warning (warning.code)}
					<Alert tone="warning" title={warning.title}>{warning.detail}</Alert>
				{/each}
			{/if}

			{#if submitError}
				<Reveal>
					<Alert tone="error">{submitError}</Alert>
				</Reveal>
			{/if}
		{/if}
	</Stack>

	{#snippet footer()}
		<Button variant="ghost" onclick={() => (open = false)}>Cancel</Button>
		<Button
			variant="primary"
			icon={FolderInput}
			loading={submitting}
			disabled={!canSubmit}
			onclick={submitMove}
		>
			Move {label}
		</Button>
	{/snippet}
</Dialog>

<style>
	.move-list {
		margin: 0;
		padding-left: var(--space-4);
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
	}

	.move-summary {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
		padding: var(--card-pad);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-sunken);
		box-shadow: var(--shadow-raised);
	}

	.move-summary-head {
		font-size: var(--text-caption);
		font-weight: var(--weight-semibold);
		color: var(--text-muted);
	}

	.move-items {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
		max-height: 7.5rem;
		overflow-y: auto;
	}

	.move-item {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--gap-row);
		font-size: var(--text-callout);
	}

	.move-item-label {
		color: var(--text-default);
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.move-item-detail {
		color: var(--text-muted);
		font-size: var(--text-caption);
		text-align: right;
		flex-shrink: 0;
	}
</style>
