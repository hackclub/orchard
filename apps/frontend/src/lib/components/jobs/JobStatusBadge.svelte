<script lang="ts">
	import type { RunStatus } from '$lib/types/jobs';
	import { StatusBadge, runStatus } from '@orchardlabs/ui';

	let { status }: { status: RunStatus } = $props();
</script>

<StatusBadge meta={runStatus(status)} />
