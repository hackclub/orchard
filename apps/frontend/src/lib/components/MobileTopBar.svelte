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
			--topbar-space: calc(var(--bar-height) + max(var(--space-2), env(safe-area-inset-top, 0px)));
			position: relative;
			z-index: 30;
			display: block;
			flex-shrink: 0;
			height: var(--topbar-space);
			pointer-events: none;
		}
		.topbar-slot > :global(.topbar) {
			pointer-events: auto;
		}
		.topbar-slot + :global(.app-main) {
			--topbar-space: calc(var(--bar-height) + max(var(--space-2), env(safe-area-inset-top, 0px)));
			margin-top: calc(var(--topbar-space) * -1);
			padding-top: var(--topbar-space);
			scroll-padding-top: var(--topbar-space);
		}
	}
</style>
