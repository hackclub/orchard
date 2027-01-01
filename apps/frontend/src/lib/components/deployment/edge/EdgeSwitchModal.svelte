<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { Alert, Button, Dialog, DnsRecord, StepRail, Swap } from '@orchardlabs/ui';
	import { EdgeProviderMark, ModalIntro, Stack } from '$lib/components/ui';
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

	let last = $state<EdgeDomain | null>(untrack(() => domain));
	let content = $state<HTMLElement | null>(null);

	$effect(() => {
		if (domain) last = domain;
		else if (untrack(() => open)) open = false;
	});

	const shown = $derived(domain ?? last);
	const stage = $derived(shown ? switchStage(shown, to) : 'confirm');
	const move = $derived(shown?.move ?? null);
	const records = $derived(shown ? switchRecords(shown, stage) : []);
	const steps = $derived(shown ? switchSteps(shown, to, stage) : []);
	const title = $derived(switchTitle(stage, to, records.length));
	const where = $derived(move ? switchWhere(move, stage) : null);
	const lock = $derived(stage === 'confirm' ? shown?.lock !== 'off' : !!move?.unlocked);

	const lost = (within: Element) => {
		const active = document.activeElement;
		return !active || active === document.body || !within.contains(active);
	};

	let stageBefore = untrack(() => stage);
	$effect(() => {
		const now = stage;
		if (now === stageBefore) return;
		stageBefore = now;
		if (!untrack(() => open)) return;
		void tick().then(() => {
			const dialog = content?.closest('dialog');
			if (!dialog?.open || !lost(dialog)) return;
			const buttons = dialog.querySelectorAll<HTMLElement>(
				'.ui-modal-footer button:not(:disabled)'
			);
			(buttons[buttons.length - 1] ?? dialog).focus({ preventScroll: true });
		});
	});

	let pressed: Element | null = null;
	let wasSaving = untrack(() => saving);
	$effect.pre(() => {
		const now = saving;
		if (now === wasSaving) return;
		wasSaving = now;
		if (now) {
			pressed = document.activeElement;
			return;
		}
		const from = pressed;
		pressed = null;
		if (!untrack(() => open)) return;
		void tick().then(() => {
			const dialog = content?.closest('dialog');
			if (!dialog?.open) return;
			const active = document.activeElement;
			if (!lost(dialog) && !active?.matches(':disabled')) return;
			const buttons = dialog.querySelectorAll<HTMLElement>(
				'.ui-modal-footer button:not(:disabled)'
			);
			const back =
				from instanceof HTMLElement && dialog.contains(from) && !from.matches(':disabled')
					? from
					: (buttons[buttons.length - 1] ?? dialog);
			back.focus({ preventScroll: true });
		});
	});

	let wasOpen = untrack(() => open);
	$effect(() => {
		const now = open;
		if (now === wasOpen) return;
		wasOpen = now;
		const id = untrack(() => shown?.ingressId);
		if (now || !id) return;
		void tick().then(() => {
			const active = document.activeElement;
			if (active && active !== document.body && !active.closest('dialog')) return;
			document
				.querySelector<HTMLElement>(`[data-edge-actions="${CSS.escape(id)}"] button:not(:disabled)`)
				?.focus({ preventScroll: true });
		});
	});
</script>

{#snippet mark()}<EdgeProviderMark provider={to} size={to === 'cloudflare' ? 22 : 20} />{/snippet}

<Dialog bind:open size="lg" closable={false} dismissable={!saving} labelledby="{uid}-title">
	{#if shown}
		<div bind:this={content}>
			<Swap key={stage}>
				<Stack gap="lg">
					<ModalIntro
						id="{uid}-title"
						{mark}
						tone="neutral"
						{title}
						description={where ?? shown.host}
					/>
					{#if stage === 'confirm'}
						<p class="how">
							{SERVED_BY[shown.provider]} keeps serving visitors until you change DNS and the old record
							expires.
						</p>
					{/if}
					{#if records.length > 0}
						<DnsRecord {records} label="Records for {shown.host}" />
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
		</div>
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
</Dialog>

<style>
	.how {
		color: var(--text-muted);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		text-wrap: pretty;
	}
</style>
