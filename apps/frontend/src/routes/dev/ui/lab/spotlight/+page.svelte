<script lang="ts">
	import { ProjectSpotlight } from '@orchardlabs/ui';
	import DevBar from '../../DevBar.svelte';
	import { SPOTLIGHT as items } from '../../home-fixtures';
</script>

<div class="lab">
	<section class="slot">
		<h1 class="label">Spotlight</h1>
		<ProjectSpotlight {items} variant="spotlight" />
	</section>
	<section class="slot">
		<h1 class="label">Spotlight, no art</h1>
		<ProjectSpotlight items={[items[1]]} variant="spotlight" />
	</section>
	<section class="slot">
		<h1 class="label">Banner</h1>
		<ProjectSpotlight {items} variant="banner" />
	</section>
</div>

<DevBar />

<style>
	.lab {
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		max-width: var(--page-wide);
		margin: 0 auto;
		padding: var(--space-8) var(--space-8) var(--space-16);
	}
	.slot {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
	}
	.label {
		color: var(--text-muted);
		font-size: var(--text-callout);
		font-weight: var(--weight-medium);
	}
</style>
