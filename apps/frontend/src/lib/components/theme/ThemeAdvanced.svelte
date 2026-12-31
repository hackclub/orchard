<script lang="ts">
	import { Pin, RotateCcw } from '@lucide/svelte';
	import { Button, ColorField } from '@orchardlabs/ui';
	import {
		composeColors,
		themeColorCategories,
		themeStore,
		type SimpleThemeColors
	} from '$lib/stores/theme';

	type ColorKey = keyof SimpleThemeColors;
	type Pair = { with: ColorKey; role: 'background' | 'text' };

	const PAIRS: Partial<Record<ColorKey, Pair>> = {
		accent: { with: 'accentForeground', role: 'text' },
		accentForeground: { with: 'accent', role: 'background' },
		background: { with: 'foreground', role: 'text' },
		card: { with: 'foreground', role: 'text' },
		foreground: { with: 'background', role: 'background' },
		muted: { with: 'background', role: 'background' },
		sidebarBackground: { with: 'sidebarForeground', role: 'text' },
		sidebarForeground: { with: 'sidebarBackground', role: 'background' }
	};

	const activeScheme = themeStore.scheme;

	const state = $derived($themeStore);
	const generated = $derived(composeColors(state.spec, $activeScheme, {}).simple);
	const overrideCount = $derived(Object.keys(state.overrides).length);

	function currentValue(key: ColorKey) {
		return state.overrides[key] ?? generated[key];
	}
</script>

<div class="adv">
	<div class="adv-head">
		<p class="adv-note">Colors you set here are pinned and stop following the wheel.</p>
		<Button
			variant="ghost"
			size="sm"
			icon={RotateCcw}
			disabled={overrideCount === 0}
			onclick={() => themeStore.clearOverrides()}>Reset all</Button
		>
	</div>

	{#each themeColorCategories as category (category.name)}
		<section class="adv-group" aria-label={category.name}>
			<h4 class="adv-group-title">{category.name}</h4>
			<div class="adv-grid">
				{#each category.colors as entry (entry.key)}
					{@const key = entry.key as ColorKey}
					{@const pair = PAIRS[key]}
					{@const pinned = state.overrides[key] !== undefined}
					<div class="adv-cell">
						<div class="adv-field">
							<ColorField
								label={entry.label}
								description={entry.description}
								value={currentValue(key)}
								against={pair && currentValue(pair.with)}
								againstRole={pair?.role}
								onchange={(value) => themeStore.setOverride(key, value)}
							/>
						</div>
						{#if pinned}
							<Button
								variant="ghost"
								size="sm"
								icon={Pin}
								label={`Unpin ${entry.label}`}
								onclick={() => themeStore.setOverride(key, null)}
							/>
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/each}
</div>

<style>
	.adv {
		display: flex;
		flex-direction: column;
		gap: var(--gap-group);
	}

	.adv-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--gap-row);
	}

	.adv-note {
		margin: 0;
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--text-muted);
	}

	.adv-group {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
	}

	.adv-group-title {
		margin: 0;
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		font-weight: var(--weight-medium);
		color: var(--text-muted);
	}

	.adv-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(21rem, 1fr));
		gap: var(--gap-card) var(--gap-group);
	}

	.adv-cell {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		min-width: 0;
	}

	.adv-field {
		flex: 1 1 auto;
		min-width: 0;
	}
</style>
