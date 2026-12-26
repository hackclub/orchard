<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/Select.svelte';
	import type { SelectProps } from '@orchardlabs/ui/contracts';

	let { value = $bindable(''), ...rest }: SelectProps = $props();
</script>

<Library bind:value {...rest} />
