<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/Switch.svelte';
	import type { SwitchProps } from '@orchardlabs/ui/contracts';

	let { checked = $bindable(false), ...rest }: SwitchProps = $props();
</script>

<Library bind:checked {...rest} />
