<script lang="ts">
	import NavItem from '@orchardlabs/ui/components/navigation/NavItem.svelte';
	import type { NavItemProps } from '@orchardlabs/ui/contracts';

	let props: NavItemProps = $props();
</script>

<NavItem {...props} />
