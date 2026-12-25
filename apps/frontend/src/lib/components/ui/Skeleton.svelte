<script lang="ts">
	import Skeleton from '@orchardlabs/ui/components/content/Skeleton.svelte';
	import type { SkeletonProps } from '@orchardlabs/ui/contracts';

	let props: SkeletonProps = $props();
</script>

<Skeleton {...props} />
