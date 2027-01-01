<script lang="ts">
	import { resize } from '@orchardlabs/ui/motion';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { Button, SetupStep } from '@orchardlabs/ui';
	import { Pending } from './pending.svelte';
	import { telemetry } from '$lib/stores';
	import { presence } from '$lib/utils/transitions';
	import SettingCommand from './SettingCommand.svelte';
	import { settingChanges, type SettingChange, type SettingChanges } from './setting-changes';
	import type { SetupOverview, SetupOverviewItem } from './setup-overview';

	let {
		overview,
		onDone
	}: {
		overview: SetupOverview | null;
		onDone: (href?: string) => Promise<void> | void;
	} = $props();

	const leaving = new Pending();

	const items = $derived(overview?.items ?? []);
	const changes = $derived(settingChanges(overview));
	const email = $derived<SetupOverviewItem | null>(
		changes.letsencrypt
			? {
					id: 'letsencrypt',
					title: changes.letsencrypt.title,
					value: 'On the server',
					state: 'configured',
					detail: null,
					href: '/admin/networking'
				}
			: null
	);
	const opened = $state<Record<string, boolean>>({});

	function changeFor(item: SetupOverviewItem): SettingChange | undefined {
		if (item.id === 'mcp' && overview?.mcp.deployed && !overview.mcp.enabled) return undefined;
		return changes[item.id as keyof SettingChanges];
	}

	function change(item: SetupOverviewItem) {
		if (changeFor(item)) {
			opened[item.id] = !opened[item.id];
			return;
		}
		onDone(item.href);
	}

	const url = $derived(typeof window === 'undefined' ? '' : window.location.origin);
	const reports = $derived<SetupOverviewItem | null>(
		$telemetry
			? {
					id: 'telemetry',
					title: 'Usage reports',
					value: $telemetry.enabled ? 'On' : 'Off',
					state: $telemetry.enabled ? 'configured' : 'off',
					detail: null,
					href: '/admin/instance'
				}
			: null
	);
	const all = $derived([...items, ...(email ? [email] : []), ...(reports ? [reports] : [])]);
	const ready = $derived(all.filter((item) => item.state === 'configured'));
	const open = $derived(all.filter((item) => item.state !== 'configured'));

	const moves = rowMotion();
</script>

{#snippet command(item: SetupOverviewItem)}
	{@const setting = changeFor(item)}
	{#if setting && opened[item.id]}
		<div class="command" in:presence out:presence>
			<SettingCommand change={setting} />
		</div>
	{/if}
{/snippet}

<SetupStep title="You're set" address={url}>
	{#if open.length > 0}
		<h3>Skipped or not set</h3>
		<ul {@attach moves.reflow} {@attach resize()}>
			{#each open as item (item.id)}
				<li in:moves.arrive out:moves.depart>
					<div class="row">
						<span class="name">{item.title}</span>
						<span class="state">{item.state === 'skipped' ? 'Skipped' : item.value}</span>
						<Button
							variant="ghost"
							size="sm"
							aria-expanded={changeFor(item) ? !!opened[item.id] : undefined}
							onclick={() => change(item)}
						>
							Change
						</Button>
					</div>
					{#if item.detail}
						<p class="detail">{item.detail}</p>
					{/if}
					{@render command(item)}
				</li>
			{/each}
		</ul>
	{/if}

	{#if ready.length > 0}
		<h3>Configured</h3>
		<ul {@attach moves.reflow} {@attach resize()}>
			{#each ready as item (item.id)}
				<li in:moves.arrive out:moves.depart>
					<div class="row">
						<span class="name">{item.title}</span>
						<span class="state">{item.value}</span>
						<Button
							variant="ghost"
							size="sm"
							aria-expanded={changeFor(item) ? !!opened[item.id] : undefined}
							onclick={() => change(item)}
						>
							Change
						</Button>
					</div>
					{@render command(item)}
				</li>
			{/each}
		</ul>
	{/if}

	{#snippet actions()}
		<Button
			variant="primary"
			size="lg"
			shape="capsule"
			loading={leaving.active}
			onclick={() => leaving.run(() => onDone())}
		>
			Go to Orchard
		</Button>
	{/snippet}
</SetupStep>

<style>
	h3 {
		margin: var(--space-5) 0 var(--space-1);
		text-align: left;
		font-size: var(--text-footnote);
		font-weight: var(--weight-semibold);
		color: var(--setup-ink-faint);
	}

	ul {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
		text-align: left;
	}

	li {
		padding: var(--space-1) 0;
		border-top: 1px solid var(--border-default);
	}

	.row {
		margin-right: calc(var(--space-3) * -1);
		display: flex;
		align-items: baseline;
		gap: var(--gap-related);
		font-size: var(--text-callout);
		line-height: 1.4;
	}

	.name {
		flex: none;
		font-weight: var(--weight-medium);
		color: var(--setup-ink);
	}

	.state {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-align: right;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--setup-ink-soft);
	}

	.command {
		--change-ink: var(--setup-ink-faint);
		--change-ink-strong: var(--setup-ink-soft);
		padding-top: var(--space-2);
	}

	.detail {
		max-width: none;
		margin: var(--space-1) 0 0;
		font-size: var(--text-footnote);
		line-height: 1.4;
		color: var(--setup-ink-faint);
	}
</style>
