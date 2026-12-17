<script lang="ts">
	import { onMount } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import {
		ActionRow,
		Button,
		EmptyState,
		RadioGroup,
		SectionCard,
		SectionTitle,
		Skeleton,
		Switch
	} from '$lib/components/ui';
	import { errorMessage } from './recovery';
	import type { DatabaseDetail } from './types';

	type Replication = {
		mode: 'async' | 'preferred' | 'required';
		failoverQuorum: boolean | null;
		instances: number;
		affinity: {
			enablePodAntiAffinity: boolean;
			podAntiAffinityType: string;
			topologyKey: string;
		} | null;
	};
	type Change = { mode?: string; podAntiAffinityType?: string; failoverQuorum?: boolean };

	let {
		database,
		resourcesHref
	}: {
		database: DatabaseDetail;
		resourcesHref: string;
	} = $props();

	let replication = $state<Replication | null>(null);
	let pending = $state<Change | null>(null);
	let failed = $state(false);

	const single = $derived((replication?.instances ?? database.replicas ?? 1) < 2);
	const affinity = $derived(replication?.affinity);
	function selectedAffinity(affinity: Replication['affinity']) {
		return affinity?.enablePodAntiAffinity && affinity.topologyKey === 'kubernetes.io/hostname'
			? affinity.podAntiAffinityType
			: '';
	}

	const options = $derived([
		{
			value: 'async',
			label: 'Async',
			description: replication?.failoverQuorum
				? 'Turns off failover quorum. A failover can lose the last moments of writes.'
				: 'A failover can lose the last moments of writes.'
		},
		{
			value: 'preferred',
			label: 'Preferred',
			description: single
				? 'Needs a second instance.'
				: 'Each synchronous commit waits for a standby while one is healthy.',
			disabled: single
		},
		{
			value: 'required',
			label: 'Required',
			description: single
				? 'Needs a second instance.'
				: 'Each synchronous commit waits for a standby and blocks if none is reachable.',
			disabled: single
		}
	]);

	const affinityOptions = [
		{
			value: 'preferred',
			label: 'Preferred',
			description: 'Run instances on different nodes when possible.'
		},
		{
			value: 'required',
			label: 'Required',
			description: 'Each instance needs a separate node. Without one, it stays Pending.'
		}
	];

	async function load() {
		failed = false;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/replication`);
			if (!res.ok) throw new Error();
			replication = await res.json();
		} catch {
			failed = true;
		}
	}

	async function save(change: Change) {
		if (!replication || pending) return;
		pending = change;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/replication`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(change)
			});
			if (!res.ok) throw new Error(await errorMessage(res, "Couldn't save"));
			const saved: Replication = await res.json();
			if (
				!options.some((option) => option.value === saved.mode) ||
				(change.mode !== undefined && saved.mode !== change.mode) ||
				(change.failoverQuorum !== undefined && saved.failoverQuorum !== change.failoverQuorum) ||
				(change.podAntiAffinityType &&
					selectedAffinity(saved.affinity) !== change.podAntiAffinityType)
			) {
				throw new Error(
					'Orchard could not confirm the change. Reload the database to check its settings.'
				);
			}
			replication = saved;
			toasts.add({ title: 'High availability saved', color: 'success' });
		} catch (e) {
			toasts.add({
				title: "Couldn't change high availability",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			pending = null;
		}
	}

	onMount(load);
</script>

<SectionCard title="High availability">
	{#if failed}
		<EmptyState title="Couldn't load high availability settings">
			<Button variant="secondary" onclick={load}>Try again</Button>
		</EmptyState>
	{:else if !replication}
		<div class="placeholder">
			<Skeleton height="2.75rem" />
			<Skeleton height="2.75rem" />
			<Skeleton height="2.75rem" />
		</div>
	{:else}
		<div class="body">
			<SectionTitle title="Replication mode" />
			<RadioGroup
				label="When a write counts as saved"
				{options}
				value={pending?.mode ?? replication.mode}
				disabled={!!pending}
				onchange={(mode) => save({ mode })}
			/>
			{#if single}
				<p class="note">
					This database runs one instance. <a href={resourcesHref}>Add a standby</a> to wait for it.
				</p>
			{/if}
			{#if replication.failoverQuorum != null}
				<ActionRow
					label="Failover quorum"
					hint={replication.mode === 'async'
						? 'Choose Preferred or Required to enable failover quorum.'
						: 'Automatic failover waits until CloudNativePG can confirm the standby has all synchronous commits.'}
				>
					<Switch
						label="Failover quorum"
						checked={pending?.failoverQuorum ?? replication.failoverQuorum}
						disabled={!!pending || single || replication.mode === 'async'}
						onchange={(failoverQuorum) => save({ failoverQuorum })}
					/>
				</ActionRow>
			{/if}
			<SectionTitle title="Pod anti-affinity" />
			{#if affinity}
				{#if !affinity.enablePodAntiAffinity}
					<p class="note">Pod anti-affinity is off. Choosing a rule turns it on.</p>
				{/if}
				{#if affinity.topologyKey !== 'kubernetes.io/hostname'}
					<p class="note">
						The configured rule uses <code>{affinity.topologyKey}</code>. Choosing a rule here
						changes the topology key to <code>kubernetes.io/hostname</code>.
					</p>
				{/if}
				<RadioGroup
					label="Pod anti-affinity"
					options={affinityOptions}
					value={pending?.podAntiAffinityType ?? selectedAffinity(affinity)}
					disabled={!!pending}
					onchange={(podAntiAffinityType) => save({ podAntiAffinityType })}
				/>
				<p class="note">Changing pod anti-affinity can restart instances.</p>
			{:else}
				<p class="note">Pod anti-affinity is unavailable.</p>
			{/if}
		</div>
	{/if}
</SectionCard>

<style>
	.body,
	.placeholder {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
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
