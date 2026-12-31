<script lang="ts">
	import { Button, Card, Dialog, SettingsList, ActionRow, Skeleton } from '@orchardlabs/ui';
	import SettingCommand from '$lib/components/setup/SettingCommand.svelte';
	import { settingChanges, type SettingChange } from '$lib/components/setup/setting-changes';
	import type { SetupOverview } from '$lib/components/setup/setup-overview';

	let { overview, loading = false }: { overview: SetupOverview | null; loading?: boolean } =
		$props();

	const SAMPLE: SetupOverview = {
		installer: true,
		mode: 'public',
		dashboardUrl: 'https://orchard.example.com',
		appDomain: 'apps.example.com',
		publicIp: null,
		cname: null,
		certIssuer: null,
		locked: { publicIp: false, cname: false, appDomain: false, email: false, limits: false },
		mcp: { deployed: true, enabled: true, url: 'https://mcp.example.com', locked: false },
		emailConfigured: false,
		certificate: { state: 'ready', host: null, message: null },
		skipped: [],
		items: ['dashboard', 'apps', 'mcp'].map((id) => ({
			id,
			title: id,
			value: `${id}.example.com`,
			state: 'configured',
			detail: null,
			href: ''
		}))
	};

	const shown = $derived(overview ?? (loading ? SAMPLE : null));

	const changes = $derived(settingChanges(shown));
	const valueOf = (id: string) => shown?.items.find((item) => item.id === id)?.value ?? null;
	const rows = $derived(
		[
			{ change: changes.dashboard, value: valueOf('dashboard') },
			{ change: changes.apps, value: valueOf('apps') },
			{ change: changes.mcp, value: valueOf('mcp') },
			{ change: changes.letsencrypt, value: null }
		].filter((row): row is { change: SettingChange; value: string | null } => !!row.change)
	);

	let open = $state<SettingChange | null>(null);
	let showing = $state(false);

	function show(change: SettingChange) {
		open = change;
		showing = true;
	}
</script>

{#snippet list()}
	<SettingsList label="Addresses">
		{#each rows as row (row.change.title)}
			<ActionRow label={row.change.title} hint={row.value}>
				<Button variant="secondary" size="sm" onclick={() => show(row.change)}>Change</Button>
			</ActionRow>
		{/each}
	</SettingsList>
{/snippet}

{#if rows.length > 0}
	<Card
		title="Addresses"
		description={!overview
			? '\u00a0'
			: overview.installer
				? 'Change these with a command on the server.'
				: 'Change these in your Helm values.'}
	>
		{#if overview}
			{@render list()}
		{:else}
			<span class="sr-only" role="status">Loading the addresses</span>
			<Skeleton>{@render list()}</Skeleton>
		{/if}
	</Card>

	<Dialog bind:open={showing} title={open?.title ?? ''}>
		{#if open}
			<SettingCommand change={open} />
		{/if}
	</Dialog>
{/if}
