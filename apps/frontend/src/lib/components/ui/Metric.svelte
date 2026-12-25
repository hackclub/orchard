<script lang="ts">
	import Metric from '@orchardlabs/ui/components/content/Metric.svelte';
	import type { MetricProps } from '@orchardlabs/ui/contracts';

	let props: MetricProps = $props();
</script>

<Metric {...props} />
