<script lang="ts">
	import { ListRow, RelativeTime, tip, Icon } from '@orchardlabs/ui';
	import type { Snippet } from 'svelte';
	import { Layers, LayoutTemplate } from '@lucide/svelte';
	import { carriesTitle } from '$lib/utils/shared-parts';
	import ResourceTile from './ResourceTile.svelte';
	import type { StatusMeta } from '@orchardlabs/ui';

	let {
		kind,
		name,
		status,
		href,
		url = undefined,
		detail = undefined,
		updatedAt = undefined,
		image = undefined,
		actions = undefined,
		stack = undefined,
		template = undefined,
		flush = false,
		presence = false
	}: {
		kind: 'deployment' | 'database' | 'job';
		name: string;
		status: StatusMeta;
		href: string;
		url?: string;
		detail?: string;
		updatedAt?: string | null;
		image?: string | null;
		actions?: Snippet;
		stack?: string;
		template?: { name: string; instance: string };
		flush?: boolean;
		presence?: boolean;
	} = $props();

	const quiet = $derived(status.kind === 'success' || status.kind === 'neutral');
</script>

<ListRow title={name} {href} {actions} {presence} {flush}>
	{#snippet leading()}
		<span class="lead" {@attach carriesTitle(href)}
			><ResourceTile {kind} {image} {status} {href} /></span
		>
	{/snippet}
	{#snippet titleSuffix()}
		{#if stack || template}
			<span class="tags" data-allow-clip>
				<span class="peg" aria-hidden="true"></span>
				{#if stack}
					<span class="stack" {@attach tip(() => `Part of the ${stack} compose stack`)}
						><Icon icon={Layers} text="micro" weight="medium" /><span class="stack-name"
							>{stack}</span
						></span
					>
				{/if}
				{#if template}
					<span
						class="stack"
						{@attach tip(
							() => `Part of ${template.instance}, made from the ${template.name} template`
						)}
						><Icon icon={LayoutTemplate} text="micro" weight="medium" /><span class="stack-name"
							>{template.name}</span
						></span
					>
				{/if}
			</span>
		{/if}
		{#if !quiet}<span class="state state--{status.kind}">{status.label}</span>{/if}
	{/snippet}
	{#snippet subtitle()}
		{#if url}<span class="url" {@attach tip(() => url)}>{url}</span>{/if}
		{#if url && detail}<span aria-hidden="true">·</span>{/if}
		{#if detail}<span class="detail" {@attach tip(() => detail)}>{detail}</span>{/if}
	{/snippet}
	{#snippet trailing()}
		{#if updatedAt}<RelativeTime date={updatedAt} />{/if}
	{/snippet}
</ListRow>

<style>
	.lead {
		display: contents;
	}
	.state {
		font-size: var(--text-caption);
		font-weight: var(--weight-medium);
	}
	.state--error {
		color: var(--status-error);
	}
	.state--warning {
		color: var(--status-warning);
	}
	.state--progress {
		color: var(--status-progress);
	}
	.state--info {
		color: var(--status-info);
	}
	.url {
		flex-shrink: 1;
		min-width: 3rem;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.detail {
		flex-shrink: 10;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.tags {
		display: flex;
		flex: 0 9999 auto;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 var(--gap-related);
		min-width: 0;
		height: 1.125rem;
		overflow: clip;
	}
	.peg {
		width: 0;
		height: 1.125rem;
		margin-inline-end: calc(var(--gap-related) * -1);
	}
	.stack {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		flex: none;
		max-width: 10rem;
		height: 1.125rem;
		padding: 0 var(--control-pad-sm);
		border-radius: var(--radius-pill);
		background: var(--bg-active);
		color: var(--text-muted);
		font-size: var(--text-caption);
		font-weight: var(--weight-medium);
		white-space: nowrap;
	}
	.stack :global(svg) {
		flex-shrink: 0;
	}
	.stack-name {
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
	}
</style>
