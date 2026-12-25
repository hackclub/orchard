<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/ToggleRow.svelte';
	import type { ToggleRowProps } from '@orchardlabs/ui/contracts';

	let { checked = $bindable(false), ...rest }: ToggleRowProps = $props();
</script>

<Library bind:checked {...rest} />
