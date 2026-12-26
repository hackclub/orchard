<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/Radio.svelte';
	import type { RadioProps } from '@orchardlabs/ui/contracts';

	let { value = $bindable(''), ...rest }: RadioProps = $props();
</script>

<Library bind:value {...rest} />
