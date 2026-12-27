<script lang="ts">
	import { TopBar } from '@orchardlabs/ui';
	import { mobileNavOpen, selectedOrganization } from '$lib/stores';

	let { scrolled = false }: { scrolled?: boolean } = $props();
</script>

<div class="topbar-slot">
	<TopBar
		org={{
			name: $selectedOrganization?.name ?? 'Orchard',
			avatar: $selectedOrganization?.avatarUrl
		}}
		{scrolled}
		onMenu={() => mobileNavOpen.open()}
		onSearch={() => window.dispatchEvent(new CustomEvent('open-quick-search'))}
	/>
</div>

<style>
	.topbar-slot {
		display: none;
	}
	@media (max-width: 899px) {
		.topbar-slot {
			display: contents;
		}
	}
</style>
