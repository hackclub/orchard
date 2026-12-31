<script lang="ts">
	import { ArrowUpRight, FlaskConical } from '@lucide/svelte';
	import type { EarlyAccessFeature } from '$lib/posthog';
	import {
		Button,
		Card,
		EmptyState,
		Skeleton,
		Switch,
		SettingRow,
		SettingsList,
		Icon
	} from '@orchardlabs/ui';

	let {
		earlyAccessFeatures,
		earlyAccessLoading,
		earlyAccessEnrollment,
		togglingFeature,
		onToggleFeature,
		index: _index = 0
	}: {
		earlyAccessFeatures: EarlyAccessFeature[];
		earlyAccessLoading: boolean;
		earlyAccessEnrollment: Record<string, boolean>;
		togglingFeature: string | null;
		onToggleFeature: (feature: EarlyAccessFeature) => void;
		index?: number;
	} = $props();

	const SAMPLE: EarlyAccessFeature[] = ['Preview apps', 'Log search', 'Cost reports'].map(
		(name) => ({
			name,
			description: 'Try it before everyone else',
			stage: 'beta',
			documentationUrl: null,
			flagKey: name
		})
	);

	function stageLabel(stage: string) {
		return stage ? stage.charAt(0).toUpperCase() + stage.slice(1) : '';
	}
</script>

{#snippet features(list: EarlyAccessFeature[])}
	<SettingsList label="Early access features">
		{#each list as feature (feature.flagKey)}
			{@const stage = stageLabel(feature.stage)}
			<SettingRow
				label={feature.name}
				hint={[stage, feature.description].filter(Boolean).join(' · ')}
			>
				{#if feature.documentationUrl}
					<Button
						variant="ghost"
						size="sm"
						iconRight={ArrowUpRight}
						href={feature.documentationUrl}
						target="_blank"
						rel="noopener noreferrer">Docs</Button
					>
				{/if}
				<Switch
					label={feature.name}
					bind:checked={
						() => earlyAccessEnrollment[feature.flagKey] ?? false, () => onToggleFeature(feature)
					}
					disabled={togglingFeature === feature.flagKey}
				/>
			</SettingRow>
		{/each}
	</SettingsList>
{/snippet}

<Card title="Early access" description="Features still in development. Expect rough edges.">
	{#if earlyAccessLoading}
		<Skeleton>{@render features(SAMPLE)}</Skeleton>
	{:else if earlyAccessFeatures.length === 0}
		<EmptyState size="sm" title="No early access features">
			{#snippet icon()}<Icon icon={FlaskConical} />{/snippet}
		</EmptyState>
	{:else}
		{@render features(earlyAccessFeatures)}
	{/if}
</Card>
