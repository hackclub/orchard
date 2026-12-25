<script lang="ts">
	import './overlay-motion';
	import { Dropdown, type DropdownProps } from '@orchardlabs/ui';

	let { value = $bindable(''), ...rest }: DropdownProps = $props();
</script>

<Dropdown bind:value {...rest} />
