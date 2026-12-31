<script lang="ts">
	import { onMount } from 'svelte';
	import { Play } from '@lucide/svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import {
		Badge,
		Button,
		Card,
		StatusBadge,
		statusMeta,
		ToggleRow,
		SettingRow,
		SettingsList,
		EmptyState
	} from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';

	type Key = 'ddlCheckpoints' | 'restoreDrills' | 'pluginMigration' | 'poolerByDefault';

	interface Toggle {
		enabled: boolean;
		dbValue: boolean;
		envOverride: boolean | null;
		unavailable?: string;
	}

	interface Migration {
		enabled: boolean;
		pluginInstalled: boolean;
		halted: string | null;
		migrated: number;
		remaining: number;
	}

	const ROWS: { key: Key; label: string; hint: string; env: string }[] = [
		{
			key: 'ddlCheckpoints',
			label: 'Checkpoint before drops',
			hint: 'Every database takes a restore point before any DROP runs. Each database can opt out.',
			env: 'DB_DDL_CHECKPOINTS'
		},
		{
			key: 'restoreDrills',
			label: 'Weekly restore tests',
			hint: 'Every database with backups is restored into a throwaway copy once a week and checked.',
			env: 'DB_RESTORE_DRILLS'
		},
		{
			key: 'pluginMigration',
			label: 'Move backups to the Barman Cloud plugin',
			hint: 'Moves a few databases every 10 minutes, keeps their old backups restorable, and stops if one stops archiving.',
			env: 'CNPG_BARMAN_PLUGIN_MIGRATE'
		},
		{
			key: 'poolerByDefault',
			label: 'Connection pooler for new small databases',
			hint: 'New databases with 1 GB of memory or less start with a connection pooler.',
			env: 'DB_POOLER_BY_DEFAULT'
		}
	];

	const ON: Toggle = { enabled: true, dbValue: true, envOverride: null };
	const SAMPLE: Record<Key, Toggle> = {
		ddlCheckpoints: ON,
		restoreDrills: ON,
		pluginMigration: ON,
		poolerByDefault: ON
	};
	const SAMPLE_MIGRATION: Migration = {
		enabled: true,
		pluginInstalled: true,
		halted: null,
		migrated: 12,
		remaining: 0
	};

	let state = $state<Record<Key, Toggle> | null>(null);
	let failed: string | null = $state(null);
	let migration = $state<Migration | null>(null);
	let saving = $state<Key | null>(null);
	let resuming = $state(false);

	async function load() {
		failed = null;
		try {
			const [s, m] = await Promise.all([
				apiFetch('/apiv1/admin/instance-settings/databases'),
				apiFetch('/apiv1/admin/databases/plugin-migration')
			]);
			if (!s.ok) throw new Error(`The server answered ${s.status}.`);
			if (m.ok) migration = await m.json();
			state = await s.json();
		} catch (e) {
			failed = e instanceof Error ? e.message : 'Request failed';
		}
	}

	async function toggle(key: Key) {
		if (!state || state[key].envOverride !== null) return;
		saving = key;
		const next = !state[key].dbValue;
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/databases', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ toggle: key, enabled: next })
			});
			if (!res.ok) throw new Error("Couldn't save");
			state = await res.json();
			if (key === 'pluginMigration') {
				const m = await apiFetch('/apiv1/admin/databases/plugin-migration');
				if (m.ok) migration = await m.json();
			}
			const label = ROWS.find((r) => r.key === key)?.label ?? 'Setting';
			toasts.add({ title: `${label} ${next ? 'on' : 'off'}`, color: 'success' });
		} catch (e) {
			if (state) state = { ...state, [key]: { ...state[key] } };
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = null;
		}
	}

	async function resume() {
		resuming = true;
		try {
			const res = await apiFetch('/apiv1/admin/databases/plugin-migration/resume', {
				method: 'POST'
			});
			if (!res.ok) throw new Error("Couldn't resume the migration");
			migration = await res.json();
			toasts.add({ title: 'Migration resumed', color: 'success' });
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			resuming = false;
		}
	}

	const progress = $derived(state ? migration : SAMPLE_MIGRATION);
	const migrationMeta = $derived.by(() => {
		if (!progress) return null;
		if (!progress.pluginInstalled) return statusMeta('warning', 'Plugin not installed');
		if (progress.halted) return statusMeta('error', 'Halted');
		if (progress.remaining === 0) return statusMeta('success', 'Done');
		if (!progress.enabled) return statusMeta('neutral', 'Off');
		return statusMeta('progress', 'Moving', true);
	});

	onMount(load);
</script>

<Card title="Databases">
	<DataPane data={state} sample={SAMPLE} error={failed} label="Loading database settings">
		{#snippet children(state)}
			<SettingsList>
				{#each ROWS as row (row.key)}
					{@const t = state[row.key]}
					{#if t.envOverride !== null}
						<SettingRow label={row.label}>
							{#snippet hint()}
								Pinned {t.envOverride ? 'on' : 'off'} by <code>{row.env}</code>. Unset it to control
								this here.
							{/snippet}
							<Badge>env override</Badge>
						</SettingRow>
					{:else}
						<ToggleRow
							checked={t.dbValue && !t.unavailable}
							label={row.label}
							hint={t.unavailable ?? row.hint}
							disabled={saving === row.key || !!t.unavailable}
							onchange={() => toggle(row.key)}
						/>
					{/if}
					{#if row.key === 'pluginMigration' && progress && migrationMeta}
						<SettingRow
							label="{progress.migrated} of {progress.migrated +
								progress.remaining} databases moved"
							hint={progress.halted ?? undefined}
						>
							<StatusBadge meta={migrationMeta} variant="plain" />
							{#if progress.halted}
								<Button size="sm" icon={Play} loading={resuming} onclick={resume}>Resume</Button>
							{/if}
						</SettingRow>
					{/if}
				{/each}
			</SettingsList>
		{/snippet}
		{#snippet errorMessage()}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load database settings"
				description={failed ?? undefined}
				onretry={load}
			/>
		{/snippet}
	</DataPane>
</Card>
