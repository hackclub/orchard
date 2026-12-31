<script lang="ts">
	import {
		Card,
		EmptyState,
		SegmentedControl,
		Skeleton,
		SettingRow,
		SettingsList
	} from '@orchardlabs/ui';
	import { toasts } from '$lib/stores';
	import { fetchScopeSettings, saveScopeSettings } from './api';
	import {
		CATEGORY_LABELS,
		CATEGORY_OPTIONS,
		categoriesForScope,
		settingLabel,
		type NotificationCategory,
		type NotificationScopeType,
		type ScopeSettings,
		type SettingValue
	} from './types';

	const INHERIT = 'inherit';

	let {
		organizationId,
		scopeType,
		scopeId
	}: {
		organizationId: string;
		scopeType: NotificationScopeType;
		scopeId: string;
	} = $props();

	let loading = $state(true);
	let saving = $state<NotificationCategory | null>(null);
	let settings = $state<ScopeSettings | null>(null);

	const SAMPLE: ScopeSettings['categories'][NotificationCategory] = {
		value: 'subscribed',
		source: 'default',
		own: false
	};

	let loadError = $state('');

	const categories = $derived(categoriesForScope(scopeType));

	async function load() {
		loading = true;
		try {
			settings = await fetchScopeSettings(organizationId, scopeType, scopeId);
		} catch (e) {
			loadError = e instanceof Error ? e.message : '';
			if (settings)
				toasts.add({
					title: "Couldn't load your notification settings",
					description: loadError,
					color: 'error'
				});
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		if (organizationId && scopeId) void load();
	});

	async function choose(category: NotificationCategory, value: SettingValue | null) {
		if (saving) return;
		saving = category;
		try {
			await saveScopeSettings(organizationId, scopeType, scopeId, { [category]: value });
			await load();
		} catch (e) {
			toasts.add({
				title: "Couldn't save that",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			saving = null;
		}
	}

	function inheritedFrom(source: string): string {
		if (source === 'default') return 'the Orchard default';
		if (source === 'global') return 'your account default';
		if (source === 'org') return 'your setting for this organization';
		return `your setting for this ${source}`;
	}

	function options(category: NotificationCategory) {
		return [
			{ value: INHERIT, label: 'Default', disabled: saving === category },
			...(CATEGORY_OPTIONS[category] ?? ['always', 'subscribed', 'never']).map((option) => ({
				value: option,
				label: settingLabel(category, option).label,
				hint: settingLabel(category, option).hint,
				disabled: saving === category
			}))
		];
	}

	function hint(
		category: NotificationCategory,
		state: ScopeSettings['categories'][NotificationCategory] | undefined
	): string | undefined {
		if (!state) return undefined;
		const choice = settingLabel(category, state.value);
		return state.own ? choice.hint : `${choice.label}, from ${inheritedFrom(state.source)}`;
	}
</script>

{#snippet rows(from: ScopeSettings['categories'] | undefined)}
	<SettingsList label="Your notifications">
		{#each categories as category (category)}
			{@const state = from ? from[category] : SAMPLE}
			<SettingRow label={CATEGORY_LABELS[category]} hint={hint(category, state)}>
				<SegmentedControl
					size="sm"
					label={CATEGORY_LABELS[category]}
					value={state?.own ? state.value : INHERIT}
					options={options(category)}
					onchange={(v) => choose(category, v === INHERIT ? null : (v as SettingValue))}
				/>
			</SettingRow>
		{/each}
	</SettingsList>
{/snippet}

<Card title="Your notifications">
	{#if settings}
		{@render rows(settings.categories ?? {})}
	{:else if loading}
		<Skeleton>{@render rows(undefined)}</Skeleton>
	{:else}
		<EmptyState
			size="sm"
			kind="error"
			title="Couldn't load your notification settings"
			description={loadError}
			onretry={load}
		/>
	{/if}
</Card>
