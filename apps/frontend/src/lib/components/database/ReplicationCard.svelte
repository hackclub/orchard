<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { Card, EmptyState, Radio, Skeleton } from '@orchardlabs/ui';
	import { errorMessage } from './recovery';
	import type { DatabaseDetail } from './types';

	type Mode = 'async' | 'preferred' | 'required';

	let {
		database,
		resourcesHref
	}: {
		database: DatabaseDetail;
		resourcesHref: string;
	} = $props();

	let mode = $state<Mode | null>(null);
	let failed = $state(false);
	let instances = $state(untrack(() => database.replicas ?? 1));
	let saving = $state(false);

	const single = $derived(instances < 2);

	const options = $derived([
		{
			value: 'async',
			label: 'Async',
			description: 'A failover can lose the last moments of writes.'
		},
		{
			value: 'preferred',
			label: 'Preferred',
			description: single
				? 'Needs a second instance.'
				: 'Each commit waits for a standby while one is healthy.',
			disabled: single
		},
		{
			value: 'required',
			label: 'Required',
			description: single
				? 'Needs a second instance.'
				: 'No acknowledged write is ever lost, but writes stop if no standby is reachable.',
			disabled: single
		}
	]);

	async function load() {
		if (!database.id) return;
		failed = false;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/replication`);
			if (!res.ok) throw new Error();
			const data = await res.json();
			mode = data.mode;
			instances = data.instances ?? database.replicas ?? 1;
		} catch {
			failed = true;
		}
	}

	async function pick(next: string) {
		const previous = mode;
		if (next === previous) return;
		mode = next as Mode;
		saving = true;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/replication`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ mode: next })
			});
			if (!res.ok) throw new Error(await errorMessage(res, "Couldn't save"));
			const data = await res.json();
			mode = data.mode;
			instances = data.instances ?? instances;
			toasts.add({ title: 'High availability saved', color: 'success' });
		} catch (e) {
			mode = previous;
			toasts.add({
				title: "Couldn't change high availability",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			saving = false;
		}
	}

	onMount(load);
</script>

{#snippet choices(value: Mode)}
	<div class="body">
		<Radio
			label="When a write counts as saved"
			{options}
			{value}
			disabled={saving}
			onchange={pick}
		/>
		{#if single}
			<p class="note">
				This database runs one instance. <a href={resourcesHref}>Add a standby</a> to wait for it.
			</p>
		{/if}
	</div>
{/snippet}

<Card title="High availability">
	{#if failed && mode === null}
		<EmptyState kind="error" size="sm" title="Couldn't load high availability" onretry={load} />
	{:else if mode === null}
		<span class="sr-only" role="status">Loading high availability</span>
		<Skeleton>{@render choices('async')}</Skeleton>
	{:else}
		{@render choices(mode)}
	{/if}
</Card>

<style>
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
	}
	.note {
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--text-muted);
	}
	.note a {
		color: var(--text-link);
	}
</style>
