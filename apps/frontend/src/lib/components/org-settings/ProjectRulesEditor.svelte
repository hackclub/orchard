<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { resize } from '@orchardlabs/ui/motion';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { FolderKey, Plus, Trash2 } from '@lucide/svelte';
	import {
		Alert,
		Button,
		Card,
		EmptyState,
		Input,
		Select,
		Skeleton,
		FormActions,
		Icon
	} from '@orchardlabs/ui';
	import { apiFetch, toasts } from '$lib/stores';

	interface ProjectChoice {
		id: string;
		name: string;
		group?: string;
	}

	interface Row {
		key: string;
		value: string;
		projectId: string;
		role: 'viewer' | 'member' | 'admin';
	}

	let {
		baseUrl,
		providerName,
		projects,
		readonly = false
	}: {
		baseUrl: string;
		providerName: string;
		projects: ProjectChoice[];
		readonly?: boolean;
	} = $props();

	const ROLES = [
		{ value: 'viewer', label: 'Viewer' },
		{ value: 'member', label: 'Member' },
		{ value: 'admin', label: 'Admin' }
	] as const;

	const SAMPLE: Row[] = ['engineering', 'platform-team'].map((value) => ({
		key: value,
		value,
		projectId: '',
		role: 'member'
	}));

	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let rows = $state<Row[]>([]);
	let saved = $state('');
	let saving = $state(false);
	let saveError = $state<string | null>(null);
	let counter = 0;

	const payload = (list: Row[]) =>
		list
			.filter((r) => r.value.trim() && r.projectId)
			.map((r) => ({ value: r.value.trim(), projectId: r.projectId, role: r.role }));
	const dirty = $derived(JSON.stringify(payload(rows)) !== saved);
	const incomplete = $derived(rows.some((r) => !r.value.trim() || !r.projectId));
	const duplicate = $derived.by(() => {
		const seen = new Set<string>();
		for (const r of rows) {
			const key = `${r.projectId}\u0000${r.value.trim()}`;
			if (r.value.trim() && seen.has(key)) return r.value.trim();
			seen.add(key);
		}
		return null;
	});

	$effect(() => {
		void load(baseUrl);
	});

	function key() {
		counter += 1;
		return `row-${counter}`;
	}

	async function load(url: string) {
		loading = true;
		loadError = null;
		try {
			const res = await apiFetch(`${url}/project-rules`);
			if (!res.ok) throw new Error("Couldn't load the project rules");
			const data = (await res.json()) as Array<{
				value: string;
				projectId: string;
				role: { name: Row['role'] };
			}>;
			rows = data.map((r) => ({
				key: key(),
				value: r.value,
				projectId: r.projectId,
				role: r.role.name
			}));
			saved = JSON.stringify(payload(rows));
		} catch (e) {
			loadError = e instanceof Error ? e.message : "Couldn't load the project rules";
		} finally {
			loading = false;
		}
	}

	async function save() {
		if (saving || incomplete || duplicate) return;
		saving = true;
		saveError = null;
		try {
			const res = await apiFetch(`${baseUrl}/project-rules`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ rules: payload(rows) })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data.message || "Couldn't save the project rules");
			saved = JSON.stringify(payload(rows));
			toasts.add({ title: 'Project rules saved', color: 'success' });
		} catch (e) {
			saveError = e instanceof Error ? e.message : "Couldn't save the project rules";
		} finally {
			saving = false;
		}
	}

	function addRow() {
		rows = [...rows, { key: key(), value: '', projectId: projects[0]?.id ?? '', role: 'member' }];
	}

	const moves = rowMotion();
</script>

{#snippet rules(list: Row[])}
	<ul class="rules" aria-label="Project rules" {@attach moves.reflow} {@attach resize()}>
		{#each list as row (row.key)}
			<li in:moves.arrive out:moves.depart class="rule">
				<Input
					bind:value={row.value}
					placeholder="Group name"
					aria-label="Group name"
					autocomplete="off"
					spellcheck={false}
					disabled={readonly}
				/>
				<Select bind:value={row.projectId} aria-label="Project" disabled={readonly}>
					<option value="" disabled>Choose a project</option>
					{#each projects as project (project.id)}
						<option value={project.id}
							>{project.group ? `${project.group} / ${project.name}` : project.name}</option
						>
					{/each}
				</Select>
				<Select bind:value={row.role} aria-label="Project role" disabled={readonly}>
					{#each ROLES as option (option.value)}
						<option value={option.value}>{option.label}</option>
					{/each}
				</Select>
				{#if !readonly}
					<Button
						variant="ghost"
						size="sm"
						icon={Trash2}
						label="Remove rule for {row.value || 'this group'}"
						onclick={() => (rows = rows.filter((r) => r.key !== row.key))}
					/>
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<Card
	title="Project access"
	description="Give people in a {providerName} group a role on a project. It only applies to people who are already in the project's organization, and never changes access someone was given by hand."
>
	{#snippet actions()}
		{#if !readonly && (loading || rows.length)}
			<Button
				size="sm"
				shape="capsule"
				icon={Plus}
				disabled={loading || projects.length === 0}
				onclick={addRow}
			>
				Add rule
			</Button>
		{/if}
	{/snippet}

	{#if loading}
		<Skeleton>{@render rules(SAMPLE)}</Skeleton>
	{:else if loadError}
		<EmptyState
			size="sm"
			kind="error"
			title="Couldn't load project rules"
			onretry={() => load(baseUrl)}
		/>
	{:else}
		{#if rows.length}
			<Reveal>
				{@render rules(rows)}
			</Reveal>
		{:else}
			<Reveal>
				<EmptyState
					size="sm"
					title={projects.length ? 'No project rules yet' : 'No projects yet'}
					description={projects.length
						? 'Project access stays as admins set it by hand.'
						: 'Create a project to map groups to it.'}
				>
					{#snippet icon()}<Icon icon={FolderKey} />{/snippet}
					{#if !readonly && projects.length}
						<Button size="sm" icon={Plus} onclick={addRow}>Add rule</Button>
					{/if}
				</EmptyState>
			</Reveal>
		{/if}
		{#if duplicate}
			<Reveal>
				<div class="notice">
					<Alert tone="error">“{duplicate}” appears twice for the same project.</Alert>
				</div>
			</Reveal>
		{/if}
		{#if saveError}
			<Reveal>
				<div class="notice"><Alert tone="error">{saveError}</Alert></div>
			</Reveal>
		{/if}
		{#if !readonly}
			<div class="save">
				<FormActions>
					<Button variant="ghost" disabled={!dirty || saving} onclick={() => load(baseUrl)}
						>Discard</Button
					>
					<Button
						variant="primary"
						loading={saving}
						disabled={!dirty || incomplete || !!duplicate}
						onclick={save}>Save rules</Button
					>
				</FormActions>
			</div>
		{/if}
	{/if}
</Card>

<style>
	.rules {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.rule {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 8rem auto;
		align-items: center;
		gap: var(--gap-related);
	}
	.notice,
	.save {
		margin-top: var(--space-4);
	}
</style>
