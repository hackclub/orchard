<script lang="ts" module>
	export type ResourceKind = 'deployment' | 'database' | 'job' | 'ingress' | 'volume';
	export type ResourceListItem = { name: string; type: ResourceKind; note?: string };
</script>

<script lang="ts">
	import { AppIcon, ToneTile, Icon } from '@orchardlabs/ui';
	import { Globe, HardDrive } from '@lucide/svelte';

	let { items }: { items: ResourceListItem[] } = $props();

	const KIND: Record<ResourceKind, string> = {
		deployment: 'App',
		database: 'Database',
		job: 'Job',
		ingress: 'Public URL',
		volume: 'Storage'
	};
</script>

<ul class="resources">
	{#each items as item (`${item.type}:${item.name}`)}
		<li class="row">
			{#if item.type === 'ingress'}
				<ToneTile tone="info" size={24}><Icon icon={Globe} text="footnote" /></ToneTile>
			{:else if item.type === 'volume'}
				<ToneTile tone="neutral" size={24}><Icon icon={HardDrive} text="footnote" /></ToneTile>
			{:else}
				<AppIcon name={item.name} kind={item.type} size="sm" />
			{/if}
			<span class="name">{item.name}</span>
			<span class="kind">{item.note ?? KIND[item.type]}</span>
		</li>
	{/each}
</ul>

<style>
	.resources {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.row {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
		min-width: 0;
	}
	.row :global(.ui-tone-tile) {
		--tile-r: var(--radius-mark);
	}
	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-size: var(--text-body);
		line-height: var(--lh-body);
		font-weight: var(--weight-medium);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.kind {
		flex-shrink: 0;
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--text-muted);
	}
</style>
