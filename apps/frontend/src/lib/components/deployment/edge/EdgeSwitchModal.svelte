<script lang="ts">
	import {
		Alert,
		Button,
		DnsRecord,
		EdgeProviderMark,
		Modal,
		ModalIntro,
		Stack,
		StepRail,
		Swap
	} from '$lib/components/ui';
	import type { EdgeDomain, EdgeProvider } from './edge-api';
	import {
		SERVED_BY,
		switchRecords,
		switchStage,
		switchSteps,
		switchTitle,
		switchWhere
	} from './edge-switch';

	let {
		open = $bindable(false),
		domain,
		to,
		saving = false,
		onStart,
		onCancel,
		onSkip
	}: {
		open: boolean;
		domain: EdgeDomain | null;
		to: EdgeProvider;
		saving?: boolean;
		onStart: () => void;
		onCancel: () => void;
		onSkip: () => void;
	} = $props();

	const uid = $props.id();

	const stage = $derived(domain ? switchStage(domain, to) : 'confirm');
	const move = $derived(domain?.move ?? null);
	const records = $derived(domain ? switchRecords(domain, stage) : []);
	const steps = $derived(domain ? switchSteps(domain, to, stage) : []);
	const title = $derived(switchTitle(stage, to, records.length));
	const where = $derived(move ? switchWhere(move, stage) : null);
	const lock = $derived(stage === 'confirm' ? domain?.lock !== 'off' : !!move?.unlocked);
</script>

{#snippet mark()}<EdgeProviderMark provider={to} size={to === 'cloudflare' ? 22 : 20} />{/snippet}

<Modal bind:open size="lg" closable={false} dismissable={!saving} labelledby="{uid}-title">
	{#if domain}
		<Swap key={stage}>
			<Stack gap="lg">
				<ModalIntro
					id="{uid}-title"
					{mark}
					tone="neutral"
					{title}
					description={where ?? domain.host}
				/>
				{#if stage === 'confirm'}
					<p class="how">
						{SERVED_BY[domain.provider]} keeps serving visitors until you change DNS and the old record
						expires.
					</p>
				{/if}
				{#if records.length > 0}
					<DnsRecord {records} label="Records for {domain.host}" />
				{/if}
				{#if stage === 'dns' && move?.issue}
					<Alert tone="warning">{move.issue}</Alert>
				{/if}
				{#if stage !== 'confirm' && stage !== 'done'}
					<StepRail {steps} label="Switch steps" />
				{/if}
				{#if lock && stage !== 'done'}
					<Alert tone="info"
						>{stage === 'confirm'
							? 'The lock turns off until the switch finishes.'
							: 'The lock is off until the switch finishes.'}</Alert
					>
				{/if}
				{#if move?.canSkip}
					<Alert tone="warning">
						Visitors can see errors if you change DNS before this check passes.
						{#snippet actions()}
							<Button variant="secondary" size="sm" loading={saving} onclick={onSkip}
								>Skip this check</Button
							>
						{/snippet}
					</Alert>
				{/if}
			</Stack>
		</Swap>
	{/if}
	{#snippet footer()}
		{#if stage === 'confirm'}
			<Button variant="ghost" disabled={saving} onclick={() => (open = false)}>Cancel</Button>
			<Button variant="primary" loading={saving} onclick={onStart}>Start switch</Button>
		{:else if stage === 'done'}
			<Button variant="primary" onclick={() => (open = false)}>Done</Button>
		{:else}
			<Button variant="ghost" loading={saving} onclick={onCancel}
				>{stage === 'wait' ? 'Switch back' : 'Cancel switch'}</Button
			>
			<Button variant="secondary" onclick={() => (open = false)}>Close</Button>
		{/if}
	{/snippet}
</Modal>

<style>
	.how {
		color: var(--text-muted);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		text-wrap: pretty;
	}
</style>
