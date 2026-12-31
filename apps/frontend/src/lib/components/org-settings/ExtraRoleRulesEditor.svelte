<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { resize } from '@orchardlabs/ui/motion';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { Plus, ShieldCheck, Trash2 } from '@lucide/svelte';
	import {
		Alert,
		Button,
		Card,
		EmptyState,
		Input,
		Skeleton,
		FormActions,
		Icon
	} from '@orchardlabs/ui';
	import { apiFetch, toasts } from '$lib/stores';

	const ROLE = 'security_manager';
	const SAMPLE = ['platform-security', 'security-leads'].map((value) => ({ key: value, value }));

	let {
		baseUrl,
		providerName,
		readonly = false
	}: { baseUrl: string; providerName: string; readonly?: boolean } = $props();

	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let rows = $state<{ key: string; value: string }[]>([]);
	let saved = $state('[]');
	let saving = $state(false);
	let saveError = $state<string | null>(null);
	let counter = 0;

	const values = $derived(rows.map((r) => r.value.trim()));
	const dirty = $derived(JSON.stringify(values) !== saved);
	const incomplete = $derived(values.some((v) => !v));
	const duplicate = $derived(values.find((v, i) => v && values.indexOf(v) !== i) ?? null);

	$effect(() => {
		void load(baseUrl);
	});

	function row(value: string) {
		counter += 1;
		return { key: `row-${counter}`, value };
	}

	function addRow() {
		rows = [...rows, row('')];
	}

	function show(rules: { value: string }[]) {
		rows = rules.map((r) => row(r.value));
		saved = JSON.stringify(rules.map((r) => r.value));
	}

	async function load(url: string) {
		loading = true;
		loadError = null;
		try {
			const res = await apiFetch(`${url}/extra-role-rules`);
			if (!res.ok) throw new Error("Couldn't load the security manager groups");
			show((await res.json()).rules);
		} catch (e) {
			loadError = e instanceof Error ? e.message : "Couldn't load the security manager groups";
		} finally {
			loading = false;
		}
	}

	async function save() {
		if (saving || incomplete || duplicate) return;
		saving = true;
		saveError = null;
		try {
			const res = await apiFetch(`${baseUrl}/extra-role-rules`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ rules: values.map((value) => ({ value, role: ROLE })) })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data.message || "Couldn't save the security manager groups");
			show(data.rules);
			toasts.add({ title: 'Security manager groups saved', color: 'success' });
		} catch (e) {
			saveError = e instanceof Error ? e.message : "Couldn't save the security manager groups";
		} finally {
			saving = false;
		}
	}

	const moves = rowMotion();
</script>

{#snippet groups(list: typeof rows)}
	<ul class="rules" aria-label="Security manager groups" {@attach moves.reflow} {@attach resize()}>
		{#each list as item (item.key)}
			<li in:moves.arrive out:moves.depart class="rule">
				<Input
					bind:value={item.value}
					placeholder="Group name"
					aria-label="Group name"
					autocomplete="off"
					spellcheck={false}
					disabled={readonly}
				/>
				{#if !readonly}
					<Button
						variant="ghost"
						size="sm"
						icon={Trash2}
						label="Remove {item.value || 'this group'}"
						onclick={() => (rows = rows.filter((r) => r.key !== item.key))}
					/>
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<Card
	title="Security managers"
	description="Members in these {providerName} groups become security managers when they sign in. Removing a group takes the role away and signs those people out."
>
	{#snippet actions()}
		{#if !readonly && (loading || rows.length)}
			<Button size="sm" shape="capsule" icon={Plus} disabled={loading} onclick={addRow}>
				Add group
			</Button>
		{/if}
	{/snippet}

	{#if loading}
		<Skeleton>{@render groups(SAMPLE)}</Skeleton>
	{:else if loadError}
		<EmptyState
			size="sm"
			kind="error"
			title="Couldn't load security manager groups"
			onretry={() => load(baseUrl)}
		/>
	{:else}
		{#if rows.length}
			<Reveal>
				{@render groups(rows)}
			</Reveal>
		{:else}
			<Reveal>
				<EmptyState
					size="sm"
					title="No groups yet"
					description="Owners pick security managers on the Members tab."
				>
					{#snippet icon()}<Icon icon={ShieldCheck} />{/snippet}
					{#if !readonly}
						<Button size="sm" icon={Plus} onclick={addRow}>Add group</Button>
					{/if}
				</EmptyState>
			</Reveal>
		{/if}
		{#if duplicate}
			<Reveal>
				<div class="notice"><Alert tone="error">“{duplicate}” is listed twice.</Alert></div>
			</Reveal>
		{/if}
		{#if saveError}
			<Reveal>
				<div class="notice"><Alert tone="error">{saveError}</Alert></div>
			</Reveal>
		{/if}
		{#if !readonly && (rows.length || dirty)}
			<Reveal>
				<div class="save">
					<FormActions>
						<Button variant="ghost" disabled={!dirty || saving} onclick={() => load(baseUrl)}
							>Discard</Button
						>
						<Button
							variant="primary"
							loading={saving}
							disabled={!dirty || incomplete || !!duplicate}
							onclick={save}>Save groups</Button
						>
					</FormActions>
				</div>
			</Reveal>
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
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--gap-related);
	}
	.notice,
	.save {
		margin-top: var(--space-4);
	}
</style>
