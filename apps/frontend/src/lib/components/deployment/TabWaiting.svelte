<script lang="ts">
	import { Card, EnvVarEditor, Skeleton } from '@orchardlabs/ui';
	import type { Deployment, Pod } from '$lib/types/deployment';
	import DomainsCard from './network/DomainsCard.svelte';
	import FilesTab from './FilesTab.svelte';
	import HistoryTab from './HistoryTab.svelte';
	import ObserveTab from './ObserveTab.svelte';
	import OverviewWaiting from './OverviewWaiting.svelte';
	import SecurityTab from './SecurityTab.svelte';

	let { tab, observeView = 'metrics' }: { tab: string; observeView?: string } = $props();

	const PODS: Pod[] = [{ name: 'sample', status: 'ready' }];
	const DOMAINS = ['app.example.com', 'www.example.com', 'api.example.com'].map((host) => ({
		id: `sample-${host}`,
		name: host,
		host,
		path: '/',
		tlsEnabled: true
	}));
	const APP: Deployment = {
		id: '',
		name: '',
		status: 'running',
		replicas: 1,
		availableReplicas: 1,
		ingresses: DOMAINS
	};
	const VARIABLES = ['DATABASE_URL', 'API_URL', 'LOG_LEVEL'].map((key) => ({
		key,
		value: 'sample',
		secret: false
	}));
	const noop = () => {};
</script>

{#if tab === 'overview'}
	<OverviewWaiting />
{:else if tab === 'variables'}
	<Card title="Environment variables">
		<Skeleton><EnvVarEditor stack={false} rows={VARIABLES} mode="grid" secrets /></Skeleton>
	</Card>
{:else if tab === 'deploys'}
	<HistoryTab deployment={APP} onOpenLogModal={noop} onRollback={noop} onViewBuildLogs={noop} />
{:else if tab === 'observe'}
	<ObserveTab deployment={APP} active={false} activeTab={observeView} />
{:else if tab === 'files'}
	<FilesTab deploymentId="" namespace="" pods={PODS} />
{:else if tab === 'network'}
	<Skeleton>
		<DomainsCard
			domains={DOMAINS}
			appDomain=""
			portOf={() => null}
			canAdd={false}
			canProtect={false}
			canEditRedirect={false}
			deletingIngressId={null}
			sharedWith={() => null}
			onAdd={noop}
			onProtection={noop}
			onRedirect={noop}
			onDns={noop}
			onRemove={noop}
		/>
	</Skeleton>
{:else if tab === 'security'}
	<SecurityTab deploymentId="" hasDomains active={false} />
{/if}
