<script lang="ts">
	import { swap } from '$lib/utils/transitions';
	import { onMount } from 'svelte';
	import { telemetry, toasts, type TelemetryState } from '$lib/stores';
	import {
		Badge,
		Card,
		ToggleRow,
		Disclosure,
		SettingRow,
		SettingsList,
		EmptyState
	} from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';
	import { TELEMETRY_SENT, TELEMETRY_NEVER, TELEMETRY_DOCS_URL } from '$lib/telemetry';
	import TelemetryPayload from '$lib/components/telemetry/TelemetryPayload.svelte';

	const SAMPLE: TelemetryState = {
		enabled: true,
		consent: 'granted',
		envOverride: null,
		needsAnswer: false,
		destination: ''
	};

	let saving = $state(false);
	let retrying = $state(false);
	let showPayload = $state(false);

	async function toggle() {
		if (!$telemetry || $telemetry.envOverride !== null) return;
		saving = true;
		const next = !$telemetry.enabled;
		try {
			await telemetry.answer(next);
			toasts.add({
				title: next ? 'Sharing anonymous reports' : 'No longer sharing reports',
				color: 'success'
			});
		} catch (e) {
			void telemetry.reload();
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
		}
	}

	async function retry() {
		retrying = true;
		await telemetry.reload();
		retrying = false;
	}

	onMount(() => {
		void telemetry.reload();
	});
</script>

<Card
	title="Anonymous usage reports"
	description="A short daily report to the Orchard team about which features are in use and which crashes to fix first."
>
	<div class="report">
		<DataPane
			data={$telemetry}
			sample={SAMPLE}
			error={$telemetry === null && !retrying}
			label="Loading the report setting"
		>
			{#snippet children(report)}
				<SettingsList>
					{#if report.envOverride !== null}
						<SettingRow label="Share anonymous reports">
							{#snippet hint()}
								Pinned to <code>{report.envOverride ? 'on' : 'off'}</code> by the
								<code>ORCHARD_TELEMETRY</code> environment variable. Unset it to control this here.
							{/snippet}
							<Badge>env override</Badge>
						</SettingRow>
					{:else}
						<ToggleRow
							checked={report.enabled}
							label="Share anonymous reports"
							hint={report.consent === null ? 'Not decided yet, so nothing is sent.' : undefined}
							disabled={saving}
							onchange={toggle}
						/>
					{/if}
				</SettingsList>
			{/snippet}
			{#snippet errorMessage()}
				<EmptyState kind="error" size="sm" title="Couldn't load this setting" onretry={retry} />
			{/snippet}
		</DataPane>

		<ul class="sent">
			{#each TELEMETRY_SENT as item (item)}
				<li>{item}</li>
			{/each}
		</ul>
		<p class="never">
			{TELEMETRY_NEVER}
			<a class="never-link" href={TELEMETRY_DOCS_URL} target="_blank" rel="noreferrer"
				>See what is sent</a
			>
		</p>

		<Disclosure title="See the exact report" bind:open={showPayload}>
			{#if showPayload}
				<div class="payload" out:swap>
					<TelemetryPayload />
				</div>
			{/if}
		</Disclosure>
	</div>
</Card>

<style>
	.report {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
	.sent {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
		padding-left: var(--space-4);
		list-style: disc;
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--text-muted);
	}
	.never {
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--text-muted);
	}
	.payload {
		padding: var(--card-pad-sm);
		border-radius: calc((var(--radius-card) - var(--card-pad)) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-sunken);
		color: var(--text-default);
	}
	.never-link {
		color: var(--text-link);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
</style>
