<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { Button, SetupStep } from '@orchardlabs/ui';
	import { telemetry, toasts } from '$lib/stores';
	import {
		TELEMETRY_PITCH,
		TELEMETRY_SENT,
		TELEMETRY_NEVER,
		TELEMETRY_DOCS_URL
	} from '$lib/telemetry';
	import TelemetryPayload from '$lib/components/telemetry/TelemetryPayload.svelte';

	let { onDone }: { onDone: () => Promise<void> | void } = $props();

	let saving = $state<boolean | null>(null);
	let showPayload = $state(false);

	async function answer(enabled: boolean) {
		if (saving !== null) return;
		saving = enabled;
		try {
			await telemetry.answer(enabled);
			await onDone();
		} catch (e) {
			toasts.add({
				title: e instanceof Error ? e.message : "Couldn't save your choice",
				color: 'error'
			});
		} finally {
			saving = null;
		}
	}
</script>

<SetupStep title="Help improve Orchard" text={TELEMETRY_PITCH}>
	<ul class="tele-list">
		{#each TELEMETRY_SENT as item (item)}
			<li>{item}</li>
		{/each}
	</ul>
	<p class="tele-never">
		{TELEMETRY_NEVER}
		<a class="tele-never-link" href={TELEMETRY_DOCS_URL} target="_blank" rel="noreferrer"
			>See what is sent</a
		>
	</p>

	<div class="tele-peek">
		<Button variant="ghost" size="sm" onclick={() => (showPayload = !showPayload)}>
			{showPayload ? 'Hide the report' : 'See the exact report'}
		</Button>
	</div>
	{#if showPayload}
		<Reveal>
			<TelemetryPayload class="tele-payload" />
		</Reveal>
	{/if}

	{#snippet actions()}
		<Button
			variant="primary"
			size="lg"
			shape="capsule"
			loading={saving === true}
			disabled={saving === false}
			onclick={() => answer(true)}
		>
			Share anonymous reports
		</Button>
		<Button
			variant="ghost"
			size="lg"
			shape="capsule"
			loading={saving === false}
			disabled={saving === true}
			onclick={() => answer(false)}
		>
			Don't share
		</Button>
	{/snippet}
</SetupStep>

<style>
	.tele-list {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
		margin: 0;
		padding-left: var(--space-4);
		list-style: disc;
		text-align: left;
		font-size: var(--text-callout);
		line-height: 1.45;
		color: var(--setup-ink-soft);
	}

	.tele-list li::marker {
		color: var(--setup-crimson);
	}

	.tele-never {
		max-width: none;
		margin-top: var(--space-4);
		text-align: left;
		font-size: var(--text-footnote);
		color: var(--setup-ink-faint);
	}

	.tele-peek {
		margin-top: var(--space-2);
	}

	:global(.tele-payload) {
		margin-top: var(--space-3);
		padding: var(--space-3) var(--space-3);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		border: 1px solid var(--setup-line);
		background: rgba(255, 255, 255, 0.55);
		color: var(--setup-ink);
	}
	.tele-never-link {
		color: var(--text-link);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
</style>
