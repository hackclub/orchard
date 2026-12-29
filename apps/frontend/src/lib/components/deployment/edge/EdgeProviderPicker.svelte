<script lang="ts">
	import { Menu, MenuItem, SelectTrigger } from '@orchardlabs/ui';
	import { EdgeProviderMark } from '$lib/components/ui';
	import { EDGE_PROVIDERS, type EdgeDomain, type EdgeProvider } from './edge-api';
	import { PROVIDER_NAMES } from './edge-health';

	let {
		domain,
		provider,
		disabled = false,
		onchoose
	}: {
		domain: EdgeDomain;
		provider: EdgeProvider;
		disabled?: boolean;
		onchoose: (next: EdgeProvider) => void;
	} = $props();
</script>

<span class="pick">
	<Menu placement="bottom-end" width={256}>
		{#snippet trigger(props, open)}
			<SelectTrigger
				{...props}
				block
				size="sm"
				{open}
				{disabled}
				value={PROVIDER_NAMES[provider]}
				aria-label="Provider for {domain.host}: {PROVIDER_NAMES[provider]}"
			>
				{#snippet leading()}<EdgeProviderMark {provider} size={14} />{/snippet}
			</SelectTrigger>
		{/snippet}
		{#each EDGE_PROVIDERS as p (p)}
			{@const option = domain.options[p]}
			<MenuItem
				plain
				checked={provider === p}
				disabled={!option.allowed}
				description={option.allowed ? undefined : (option.blockedReason ?? undefined)}
				wrap
				onclick={() => p !== provider && onchoose(p)}
			>
				{#snippet leading()}<EdgeProviderMark provider={p} />{/snippet}
				{PROVIDER_NAMES[p]}
			</MenuItem>
		{/each}
	</Menu>
</span>

<style>
	.pick {
		display: block;
		flex: 1 1 5.75rem;
		max-width: 8.5rem;
		min-width: 5.75rem;
	}
</style>
