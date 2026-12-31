<script lang="ts">
	import {
		Ellipsis,
		Mail,
		MessageSquare,
		Plus,
		Send,
		SlidersHorizontal,
		Trash2,
		Webhook
	} from '@lucide/svelte';
	import {
		Badge,
		Button,
		Card,
		Dialog,
		Dropdown,
		EmptyState,
		Field,
		Input,
		Menu,
		MenuItem,
		SegmentedControl,
		Skeleton,
		Switch,
		List,
		ListRow,
		SettingRow,
		SettingsList,
		ToneTile,
		Icon,
		SlackMark,
		type IconComponent
	} from '@orchardlabs/ui';
	import { ModalIntro } from '$lib/components/ui';
	import { formatRelativeTime } from '$lib/utils/format';
	import { emailEnabled, toasts } from '$lib/stores';
	import {
		addDestination,
		clearScopeSettings,
		deleteDestination,
		fetchDestinations,
		fetchUserSettings,
		saveGlobalSettings,
		setDestinationEnabled,
		testDestination
	} from '$lib/components/notifications/api';
	import {
		CATEGORY_LABELS,
		CATEGORY_OPTIONS,
		settingLabel,
		type NotificationCategory,
		type SettingValue,
		CORE_CATEGORIES,
		registerExtensionCategories,
		type UserDestination,
		type UserSettings
	} from '$lib/components/notifications/types';

	let { index: _index = 0 }: { index?: number } = $props();

	const uid = $props.id();

	const CATEGORIES: NotificationCategory[] = $derived([
		...CORE_CATEGORIES,
		...registerExtensionCategories(settings?.extensionCategories)
	]);

	const DEST_META: Record<string, { label: string; icon: IconComponent }> = {
		email: { label: 'Email', icon: Mail },
		slack: { label: 'Slack', icon: SlackMark },
		discord: { label: 'Discord', icon: MessageSquare }
	};

	const SAMPLE_SETTINGS: UserSettings = {
		global: Object.fromEntries(
			CORE_CATEGORIES.map((category) => [category, 'subscribed' as const])
		) as UserSettings['global'],
		defaultValue: 'subscribed',
		overrides: [
			{
				scopeType: 'project',
				scopeId: 'sample',
				values: { deploys: 'always' },
				label: 'Storefront',
				context: null,
				orgSlug: null,
				missing: false
			}
		]
	};

	const SAMPLE_DESTINATIONS: UserDestination[] = [
		{
			id: 'sample',
			type: 'email',
			config: {},
			enabled: true,
			consecutiveFailures: 0,
			circuitOpenUntil: null,
			lastSuccessAt: '2026-01-01T00:00:00Z',
			lastErrorAt: null,
			lastError: null
		}
	];

	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let settings = $state<UserSettings | null>(null);
	let destinations = $state<UserDestination[]>([]);
	let savingCategory = $state<NotificationCategory | null>(null);
	let busyId = $state<string | null>(null);
	let clearingKey = $state<string | null>(null);
	let addOpen = $state(false);
	let addType = $state('slack');
	let addUrl = $state('');
	let adding = $state(false);

	async function load() {
		loading = true;
		loadError = null;
		try {
			[settings, destinations] = await Promise.all([fetchUserSettings(), fetchDestinations()]);
		} catch (e) {
			loadError = e instanceof Error ? e.message : null;
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		void load();
	});

	async function choose(category: NotificationCategory, value: SettingValue) {
		if (savingCategory || !settings) return;
		const previous = settings.global[category];
		if (previous === value) return;
		savingCategory = category;
		settings.global[category] = value;
		try {
			settings = await saveGlobalSettings({ [category]: value });
		} catch (e) {
			if (settings) settings.global[category] = previous;
			toasts.add({
				title: "Couldn't save that",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			savingCategory = null;
		}
	}

	function overrideKey(override: UserSettings['overrides'][number]) {
		return `${override.scopeType}:${override.scopeId}`;
	}

	async function clearOverride(override: UserSettings['overrides'][number]) {
		const key = overrideKey(override);
		if (clearingKey) return;
		clearingKey = key;
		try {
			await clearScopeSettings(override.scopeType, override.scopeId);
			settings = await fetchUserSettings();
		} catch (e) {
			toasts.add({
				title: "Couldn't clear that override",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			clearingKey = null;
		}
	}

	async function toggleDestination(dest: UserDestination) {
		if (busyId) return;
		busyId = dest.id;
		try {
			await setDestinationEnabled(dest.id, !dest.enabled);
			destinations = await fetchDestinations();
		} catch (e) {
			toasts.add({
				title: "Couldn't update that",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			busyId = null;
		}
	}

	async function removeDestination(dest: UserDestination) {
		if (busyId) return;
		busyId = dest.id;
		try {
			await deleteDestination(dest.id);
			destinations = destinations.filter((d) => d.id !== dest.id);
		} catch (e) {
			toasts.add({
				title: "Couldn't remove that",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			busyId = null;
		}
	}

	async function test(dest: UserDestination) {
		if (busyId) return;
		busyId = dest.id;
		try {
			const result = await testDestination(dest.id);
			if (result.success) toasts.add({ title: 'Test sent', color: 'success' });
			else throw new Error(result.error || 'Test delivery failed');
		} catch (e) {
			toasts.add({
				title: 'Test failed',
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			busyId = null;
			destinations = await fetchDestinations().catch(() => destinations);
		}
	}

	function openAdd() {
		addType = 'slack';
		addUrl = '';
		addOpen = true;
	}

	async function submitDestination() {
		if (!addUrl.trim() || adding) return;
		adding = true;
		try {
			await addDestination(addType, addUrl.trim());
			addOpen = false;
			addUrl = '';
			destinations = await fetchDestinations();
			toasts.add({ title: 'Delivery method added', color: 'success' });
		} catch (e) {
			toasts.add({
				title: "Couldn't add that",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			adding = false;
		}
	}

	function overrideSummary(override: UserSettings['overrides'][number]): string {
		const values = Object.entries(override.values).map(([category, value]) => {
			const key = category as NotificationCategory;
			const label = CATEGORY_LABELS[key] ?? category;
			const choice = settingLabel(key, value as SettingValue)?.label ?? String(value);
			return `${choice} for ${label.toLowerCase()}`;
		});
		return [override.context ? `In ${override.context}` : null, ...values]
			.filter(Boolean)
			.join(' · ');
	}

	function scopeLabel(scopeType: string) {
		return scopeType.charAt(0).toUpperCase() + scopeType.slice(1);
	}

	function emailUnavailable(dest: UserDestination): boolean {
		return dest.type === 'email' && !$emailEnabled;
	}

	function destStatus(dest: UserDestination): string | undefined {
		if (emailUnavailable(dest)) return "This instance can't send email";
		if (dest.circuitOpenUntil && new Date(dest.circuitOpenUntil).getTime() > Date.now()) {
			return `Paused until ${formatRelativeTime(new Date(dest.circuitOpenUntil))}`;
		}
		if (dest.consecutiveFailures > 0 && dest.lastErrorAt) {
			return `Failing since ${formatRelativeTime(new Date(dest.lastErrorAt))}`;
		}
		if (dest.lastSuccessAt) {
			return `Last delivered ${formatRelativeTime(new Date(dest.lastSuccessAt))}`;
		}
		return dest.enabled ? undefined : 'Off';
	}

	const webhookCount = $derived(destinations.filter((d) => d.type !== 'email').length);
</script>

{#snippet defaults(from: UserSettings)}
	<SettingsList label="Your defaults">
		{#each CATEGORIES as category (category)}
			{@const current = from.global[category]}
			<SettingRow label={CATEGORY_LABELS[category]} hint={settingLabel(category, current).hint}>
				<SegmentedControl
					label={CATEGORY_LABELS[category]}
					value={current}
					options={CATEGORY_OPTIONS[category].map((option) => ({
						value: option,
						label: settingLabel(category, option).label,
						hint: settingLabel(category, option).hint,
						disabled: savingCategory === category
					}))}
					onchange={(v) => choose(category, v as SettingValue)}
				/>
			</SettingRow>
		{/each}
	</SettingsList>
{/snippet}

{#snippet methods(list: UserDestination[])}
	<List inset={false} label="Delivery methods">
		{#each list as dest (dest.id)}
			{@const meta = DEST_META[dest.type]}
			<ListRow flush pinned presence title={meta.label} subtitle={destStatus(dest)}>
				{#snippet leading()}
					<ToneTile size={32}><Icon icon={meta.icon} /></ToneTile>
				{/snippet}
				{#snippet actions()}
					<Switch
						label={dest.enabled ? `Turn off ${meta.label}` : `Turn on ${meta.label}`}
						bind:checked={() => dest.enabled, () => toggleDestination(dest)}
						disabled={busyId === dest.id || (emailUnavailable(dest) && !dest.enabled)}
					/>
					<Menu>
						{#snippet trigger(props)}
							<Button
								{...props}
								size="sm"
								variant="ghost"
								icon={Ellipsis}
								label={`More for ${meta.label}`}
								loading={busyId === dest.id}
							/>
						{/snippet}
						<MenuItem icon={Send} onclick={() => test(dest)}>Send a test</MenuItem>
						{#if dest.type !== 'email'}
							<MenuItem icon={Trash2} danger onclick={() => removeDestination(dest)}
								>Remove</MenuItem
							>
						{/if}
					</Menu>
				{/snippet}
			</ListRow>
		{/each}
	</List>
{/snippet}

{#snippet overrides(list: UserSettings['overrides'])}
	<List inset={false} label="Overrides">
		{#each list as override (overrideKey(override))}
			{@const key = overrideKey(override)}
			<ListRow
				flush
				presence
				pinned={clearingKey === key}
				title={override.label}
				subtitle={overrideSummary(override)}
			>
				{#snippet titleSuffix()}
					<Badge>{scopeLabel(override.scopeType)}</Badge>
					{#if override.missing}<Badge>Deleted</Badge>{/if}
				{/snippet}
				{#snippet actions()}
					<Button
						variant="ghost"
						size="sm"
						loading={clearingKey === key}
						onclick={() => clearOverride(override)}>Clear</Button
					>
				{/snippet}
			</ListRow>
		{/each}
	</List>
{/snippet}

{#if !loading && !settings}
	<Card title="Your defaults">
		<EmptyState
			size="sm"
			kind="error"
			title="Couldn't load your notification settings"
			description={loadError ?? undefined}
			onretry={load}
		/>
	</Card>
{:else}
	{@const shown = loading ? null : settings}
	<Card
		title="Your defaults"
		description="Applies everywhere unless you override it on a project or app. Team channels your organization set up are separate."
	>
		{#if shown}
			{@render defaults(shown)}
		{:else}
			<Skeleton>{@render defaults(SAMPLE_SETTINGS)}</Skeleton>
		{/if}
	</Card>

	<Card
		title="Where they go"
		description="Nothing is sent until you turn one on. Your account email plus up to three Slack or Discord webhooks."
	>
		{#snippet actions()}
			{#if loading || webhookCount < 3}
				<Button size="sm" icon={Plus} disabled={loading} onclick={openAdd}>Add webhook</Button>
			{/if}
		{/snippet}
		{#if !shown}
			<Skeleton>{@render methods(SAMPLE_DESTINATIONS)}</Skeleton>
		{:else if destinations.length}
			{@render methods(destinations)}
		{/if}
	</Card>

	<Card title="Overrides" description="Everywhere you have changed your defaults.">
		{#if !shown}
			<Skeleton>{@render overrides(SAMPLE_SETTINGS.overrides)}</Skeleton>
		{:else if shown.overrides.length}
			{@render overrides(shown.overrides)}
		{:else}
			<EmptyState size="sm" title="No overrides yet" description="Your defaults apply everywhere.">
				{#snippet icon()}<Icon icon={SlidersHorizontal} />{/snippet}
			</EmptyState>
		{/if}
	</Card>
{/if}

<Dialog bind:open={addOpen} size="sm" closable={false} dismissable labelledby="{uid}-title">
	<form
		class="form"
		onsubmit={(e) => {
			e.preventDefault();
			submitDestination();
		}}
	>
		<ModalIntro id="{uid}-title" icon={Webhook} title="Add a personal webhook" />
		<Field label="Service" for="{uid}-type">
			<Dropdown
				id="{uid}-type"
				size="lg"
				bind:value={addType}
				options={[
					{ value: 'slack', label: 'Slack' },
					{ value: 'discord', label: 'Discord' }
				]}
			/>
		</Field>
		<Field label="Webhook URL" for="{uid}-url">
			<Input
				id="{uid}-url"
				size="lg"
				mono
				bind:value={addUrl}
				autocomplete="off"
				spellcheck={false}
				placeholder={addType === 'slack'
					? 'https://hooks.slack.com/services/…'
					: 'https://discord.com/api/webhooks/…'}
			/>
		</Field>
	</form>
	{#snippet footer()}
		<Button variant="ghost" shape="capsule" disabled={adding} onclick={() => (addOpen = false)}
			>Cancel</Button
		>
		<Button
			variant="primary"
			shape="capsule"
			loading={adding}
			disabled={!addUrl.trim()}
			onclick={submitDestination}>Add webhook</Button
		>
	{/snippet}
</Dialog>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
</style>
