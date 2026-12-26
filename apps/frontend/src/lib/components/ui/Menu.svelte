<script lang="ts">
	import './overlay-motion';
	import { Menu, type MenuProps } from '@orchardlabs/ui';

	let { open = $bindable(false), ...rest }: MenuProps = $props();
</script>

<Menu bind:open {...rest} />
