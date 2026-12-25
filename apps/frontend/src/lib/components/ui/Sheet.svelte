<script lang="ts">
	import './overlay-motion';
	import { Sheet, type SheetProps } from '@orchardlabs/ui';

	let { open = $bindable(false), ...rest }: SheetProps = $props();
</script>

<Sheet bind:open {...rest} />
