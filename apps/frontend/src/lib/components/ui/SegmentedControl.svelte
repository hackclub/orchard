<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/SegmentedControl.svelte';
	import type { SegmentedControlProps } from '@orchardlabs/ui/contracts';

	let { value = $bindable(''), ...rest }: SegmentedControlProps = $props();
</script>

<Library bind:value {...rest} />
