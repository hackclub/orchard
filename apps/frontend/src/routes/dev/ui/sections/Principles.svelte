<script lang="ts">
	import { Card } from '@orchardlabs/ui';

	const CONSTITUTION = [
		{
			rule: 'One way to do each thing',
			detail: 'Every need maps to exactly one component.'
		},
		{
			rule: 'One representation per entity',
			detail:
				'Deployments, databases and jobs always render through EntityRow. Everything else is progressive disclosure.'
		},
		{
			rule: 'Spend novelty on deploy moments and project identity',
			detail: 'Aura and toasts get the flourish. Everything else is quiet on purpose.'
		},
		{
			rule: 'Every word earns its place',
			detail: 'Cut copy that does not change what someone does or knows. Never tone it down.'
		}
	];
</script>

<Card title="Constitution" description="Four rules. Every screen follows all of them.">
	<ol class="rules">
		{#each CONSTITUTION as item, i (item.rule)}
			<li class="rule">
				<span class="num">{i + 1}</span>
				<span class="flex min-w-0 flex-col gap-1">
					<span class="text-body font-medium text-fg">{item.rule}</span>
					<span class="text-callout text-muted">{item.detail}</span>
				</span>
			</li>
		{/each}
	</ol>
</Card>

<style>
	.rules {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.rule {
		display: grid;
		grid-template-columns: 1.5rem minmax(0, 1fr);
		gap: var(--gap-row);
		align-items: baseline;
	}
	.num {
		color: var(--text-faint);
		font-size: var(--text-callout);
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
		text-align: right;
	}
</style>
