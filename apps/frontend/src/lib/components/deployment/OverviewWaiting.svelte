<script lang="ts">
	import { Console, Skeleton } from '@orchardlabs/ui';
	import { LogViewer } from '$lib/components/ui';
	import type { Pod } from '$lib/types/deployment';
	import ErrorsCard from './ErrorsCard.svelte';
	import PodsList from './PodsList.svelte';
	import UsageCard from './UsageCard.svelte';
	import { UsageHistory } from './usage-history.svelte';

	const SAMPLE: Pod[] = ['sample-7d9f-abcde', 'sample-7d9f-fghij'].map((name) => ({
		name,
		status: 'ready',
		startTime: new Date(Date.now() - 86_400_000).toISOString(),
		restartCount: 0,
		containers: [{ name: 'app', image: 'app', ready: true }]
	}));
	const history = new UsageHistory();
	let podSheet = $state(0);
	const noop = () => {};
</script>

<div class="overview-board">
	<div class="main">
		<Console
			tabs={[{ id: 'logs', label: 'Logs' }]}
			value="logs"
			height="auto"
			class="console-panel"
		>
			<LogViewer toolbar filename="logs" lines={[]} loading />
		</Console>
	</div>
	<div class="side" style:--pods-sheet="{podSheet}px">
		<div class="pods-waiting">
			<Skeleton>
				<PodsList
					bind:sheetHeight={podSheet}
					deploymentId=""
					pods={SAMPLE}
					warnings={[]}
					replicas={SAMPLE.length}
					scaleReplicas={SAMPLE.length}
					scaling={false}
					drift={null}
					selectedPod=""
					podLabel={(name) => name.slice(-5)}
					podHref={() => ''}
					onScale={noop}
					onChange={noop}
					onSelect={noop}
					onCrashLogs={noop}
					onShell={noop}
					onDelete={noop}
					onSimulated={noop}
				/>
			</Skeleton>
		</div>
		<div class="usage-waiting">
			<Skeleton>
				<UsageCard
					cpu={0.1}
					mem={128}
					cpuLimit={1}
					memLimit={256}
					cpuRatio={0.1}
					memRatio={0.5}
					{history}
					onopen={noop}
				/>
			</Skeleton>
		</div>
		<ErrorsCard deploymentId="" onopen={noop} />
	</div>
</div>

<style>
	.overview-board {
		display: grid;
		grid-template-columns: minmax(0, 1.618fr) minmax(21rem, 1fr);
		gap: var(--gap-card);
		height: 100%;
		min-height: 0;
	}
	.main {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		min-width: 0;
		min-height: 0;
	}
	.main > :global(.console-panel) {
		flex: 1 1 0;
		min-height: 14rem;
	}
	.main > :global(.console-panel) {
		border-color: color-mix(in srgb, var(--border-default) 50%, transparent);
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		min-width: 0;
	}
	.pods-waiting {
		flex: 0 0 auto;
	}
	.pods-waiting :global(.pods) {
		min-height: var(--pods-sheet);
		max-height: max(var(--pods-sheet), 18rem);
	}
	.usage-waiting {
		flex: 0 0 auto;
	}
	.side > :global(.errors) {
		flex: 1 1 0;
		min-height: var(--row-list-lg);
		container: errors / size;
	}

	@media (max-width: 64rem) {
		.overview-board {
			grid-template-columns: minmax(0, 1fr);
			height: auto;
		}
		.main > :global(.console-panel) {
			flex: none;
			height: 32rem !important;
		}
	}
</style>
