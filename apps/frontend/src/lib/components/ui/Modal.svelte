<script lang="ts">
	import './overlay-motion';
	import { Dialog, type DialogProps } from '@orchardlabs/ui';

	let { open = $bindable(false), ...rest }: DialogProps = $props();
</script>

<Dialog bind:open {...rest} />
