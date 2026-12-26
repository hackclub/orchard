<script lang="ts">
	import './overlay-motion';
	import { Popover, type PopoverProps } from '@orchardlabs/ui';

	let { open = $bindable(false), ...rest }: PopoverProps = $props();
</script>

<Popover bind:open {...rest} />
