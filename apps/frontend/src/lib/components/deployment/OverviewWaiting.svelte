<script lang="ts">
	import { Console, Grid, GridCell, Skeleton } from '@orchardlabs/ui';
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

<div class="overview-board" style:--pods-sheet="{podSheet}px">
	<Grid>
		<GridCell span={8} md={7} sm={6} fill>
			<ErrorsCard deploymentId="" onopen={noop} />
		</GridCell>
		<GridCell span={4} md={5} sm={6} fill>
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
		</GridCell>
		<GridCell span={8} md={7} sm={6} class="main">
			<Console
				tabs={[{ id: 'logs', label: 'Logs' }]}
				value="logs"
				height="auto"
				class="console-panel"
			>
				<LogViewer toolbar filename="logs" lines={[]} loading />
			</Console>
		</GridCell>
		<GridCell span={4} md={5} sm={6} class="side">
			<Skeleton class="pods-waiting">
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
		</GridCell>
	</Grid>
</div>
