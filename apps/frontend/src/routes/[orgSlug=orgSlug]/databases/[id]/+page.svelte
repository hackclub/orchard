<script lang="ts">
	import NotesCard from '$lib/components/NotesCard.svelte';
	import { visitOrder, type VisitOrder } from '$lib/utils/visit-order';
	import { presence, swap } from '$lib/utils/transitions';
	import '$lib/components/database/database.css';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import { loadTerminalTabs, saveTerminalTabs, terminalTabsKey } from '$lib/terminal/tabs-store';
	import {
		apiFetch,
		toasts,
		selectedOrganization,
		subscribeOrgEvents,
		sseStatusFor
	} from '$lib/stores';
	import type { PageData } from './$types';
	import {
		Alert,
		Button,
		Card,
		ConfirmDialog,
		Dialog,
		EmptyState,
		Grid,
		GridCell,
		PageLayout,
		Skeleton,
		Switch,
		Tabs,
		SecretString,
		SettingsColumns,
		SettingsRail,
		SettingsList,
		Breadcrumbs,
		ActionRow,
		Icon
	} from '@orchardlabs/ui';
	import MoveResourceModal from '$lib/components/MoveResourceModal.svelte';
	import {
		Activity,
		Archive,
		Copy,
		Cpu,
		LayoutGrid,
		Pause,
		Pencil,
		Play,
		Settings as SettingsIcon,
		ShieldCheck,
		UserRound,
		Waypoints
	} from '@lucide/svelte';
	import DatabaseProvisioning from '$lib/components/DatabaseProvisioning.svelte';
	import ResourceLimits from '$lib/components/ResourceLimits.svelte';
	import DatabaseConnect from '$lib/components/database/DatabaseConnect.svelte';
	import PublicAddressLine from '$lib/components/deployment/network/PublicAddressLine.svelte';
	import DatabaseHealth from '$lib/components/database/DatabaseHealth.svelte';
	import DatabaseActivity from '$lib/components/database/DatabaseActivity.svelte';
	import DatabaseObserve from '$lib/components/database/DatabaseObserve.svelte';
	import ProtectionCard from '$lib/components/database/ProtectionCard.svelte';
	import PoolerCard from '$lib/components/database/PoolerCard.svelte';
	import ReplicationCard from '$lib/components/database/ReplicationCard.svelte';
	import UsersCard from '$lib/components/database/UsersCard.svelte';
	import VersionCard from '$lib/components/database/VersionCard.svelte';
	import {
		BackupsTab,
		TerminalTab,
		ExtensionsTab,
		SettingsTab,
		DatabaseHeader,
		DeleteModal,
		DatabaseAlerts,
		QueriesTab,
		ReplicasCard,
		StorageCard
	} from '$lib/components/database';
	import { errorMessage } from '$lib/components/database/recovery';
	import RenameModal from '$lib/components/RenameModal.svelte';
	import type {
		DatabaseDetail,
		Backup,
		ExtInfo,
		TerminalTab as TerminalTabType
	} from '$lib/components/database';

	const SCHEDULE_PRESETS = [
		{ id: 'hourly', label: 'Every hour', cron: '0 * * * *', description: 'Top of every hour' },
		{
			id: 'every6h',
			label: 'Every 6 hours',
			cron: '0 */6 * * *',
			description: 'Midnight, 6am, noon, 6pm (UTC)'
		},
		{ id: 'daily', label: 'Daily at 2am UTC', cron: '0 2 * * *', description: 'Once per day' },
		{
			id: 'weekly',
			label: 'Weekly (Sun 2am UTC)',
			cron: '0 2 * * 0',
			description: 'Once per week'
		},
		{ id: 'custom', label: 'Custom cron…', cron: '', description: '' }
	] as const;

	const EXTENSION_CATALOG: Array<{ name: string; description: string; requiresPreload?: boolean }> =
		[
			{
				name: 'pg_stat_statements',
				description: 'Track execution statistics for SQL statements',
				requiresPreload: true
			},
			{ name: 'pgcrypto', description: 'Cryptographic functions' },
			{ name: 'uuid-ossp', description: 'Generate UUIDs' },
			{ name: 'hstore', description: 'Key/value pair storage' },
			{ name: 'citext', description: 'Case-insensitive text type' },
			{ name: 'pg_trgm', description: 'Trigram matching / fuzzy search' },
			{ name: 'btree_gin', description: 'B-tree support for GIN indexes' },
			{ name: 'btree_gist', description: 'B-tree support for GiST indexes' },
			{ name: 'unaccent', description: 'Remove accents from text' },
			{ name: 'tablefunc', description: 'crosstab & other table functions' },
			{ name: 'ltree', description: 'Hierarchical tree-like data type' },
			{ name: 'pg_buffercache', description: 'Inspect the buffer cache' }
		];

	const PARAM_SCHEMA = [
		{
			key: 'max_connections',
			label: 'Max connections',
			kind: 'int' as const,
			min: 10,
			max: 500,
			defaultValue: '100',
			requiresRestart: true,
			help: 'Maximum concurrent client connections. Restart required.'
		},
		{
			key: 'shared_buffers',
			label: 'Shared buffers',
			kind: 'memory' as const,
			defaultValue: '',
			requiresRestart: true,
			autoSized: true,
			help: "Memory reserved for caching shared data, taken from this database's memory limit before anything else runs. Restart required."
		},
		{
			key: 'work_mem',
			label: 'Work memory',
			kind: 'memory' as const,
			defaultValue: '4MB',
			help: 'Memory per sort/hash operation.'
		},
		{
			key: 'maintenance_work_mem',
			label: 'Maintenance work memory',
			kind: 'memory' as const,
			defaultValue: '64MB',
			help: 'Memory for VACUUM, CREATE INDEX, etc.'
		},
		{
			key: 'effective_cache_size',
			label: 'Effective cache size',
			kind: 'memory' as const,
			defaultValue: '4GB',
			help: 'Planner hint for OS page cache size.'
		},
		{
			key: 'log_min_duration_statement',
			label: 'Slow query log (ms)',
			kind: 'int' as const,
			min: -1,
			max: 600000,
			defaultValue: '-1',
			help: 'Log statements slower than this (ms). -1 disables.'
		},
		{
			key: 'statement_timeout',
			label: 'Statement timeout (ms)',
			kind: 'int' as const,
			min: 0,
			max: 3600000,
			defaultValue: '0',
			help: 'Abort any statement taking longer than this (ms). 0 disables.'
		},
		{
			key: 'idle_in_transaction_session_timeout',
			label: 'Idle-in-transaction timeout (ms)',
			kind: 'int' as const,
			min: 0,
			max: 3600000,
			defaultValue: '0',
			help: 'Terminate sessions idle inside a transaction. 0 disables.'
		},
		{
			key: 'synchronous_commit',
			label: 'Synchronous commit',
			kind: 'string' as const,
			enum: ['on', 'off', 'local', 'remote_write', 'remote_apply'],
			defaultValue: 'on',
			help: 'Wait for WAL flush before acknowledging. Off is faster, less durable.'
		}
	];

	const MAX_BACKUPS = 10;

	let { data } = $props<{ data: PageData }>();
	const dbId = $derived(data.dbId);
	const orgSlug = $derived($page.params.orgSlug);

	const SAMPLE: DatabaseDetail = {
		id: '',
		name: 'postgres',
		dbName: 'sample',
		dbUser: 'sample',
		dbPassword: null,
		host: 'sample',
		port: 5432,
		status: 'ready',
		mode: 'cnpg',
		pgMajor: 17,
		storageSize: '10Gi',
		replicas: 2,
		backupsEnabled: true,
		connectionString: '',
		internalHost: '',
		createdAt: '2025-01-01T00:00:00.000Z',
		pods: [
			{
				name: 'sample-database-1',
				role: 'primary',
				containerStatuses: [{ name: 'postgres', ready: true, restartCount: 0 }]
			},
			{
				name: 'sample-database-2',
				role: 'replica',
				containerStatuses: [{ name: 'postgres', ready: true, restartCount: 0 }]
			}
		],
		liveStatus: {
			exists: true,
			ready: true,
			verdict: 'healthy',
			size: '42 MB',
			connections: 8,
			volume: { usedBytes: 1_073_741_824, capacityBytes: 10_737_418_240, percent: 10 },
			lastSuccessfulBackup: new Date(Date.now() - 7_200_000).toISOString()
		}
	};

	let database = $state<DatabaseDetail | null>(null);
	let loading = $state(true);
	let deleting = $state(false);
	let renameOpen = $state(false);
	let showMoveModal = $state(false);
	let renaming = $state(false);
	let error = $state<string | null>(null);
	let showPassword = $state(false);
	let showConnectionString = $state(false);
	let showPublicConnectionString = $state(false);
	let copiedField = $state<string | null>(null);

	let backups = $state<Backup[]>([]);
	let backupsLoading = $state(false);
	let backupsLoaded = $state(false);
	let backupsError = $state<string | null>(null);
	let creatingBackup = $state(false);
	let restoringBackupId = $state<string | null>(null);
	let togglingPublic = $state(false);

	let scheduleCron = $state<string>('');
	let schedulePreset = $state<string>('none');
	let scheduleCustomCron = $state<string>('');
	let scheduleLoaded = $state(false);
	let scheduleSaving = $state(false);

	let extensions = $state<ExtInfo[]>([]);
	let preloadedExts = $state<string[]>([]);
	let extensionsError = $state<string | null>(null);
	let extensionsLoading = $state(false);
	let extensionsLoaded = $state(false);
	let extensionSearch = $state('');
	let busyExtension = $state<string | null>(null);

	let settings = $state<Record<string, string>>({});
	let settingsLoading = $state(false);
	let settingsError = $state<string | null>(null);
	let settingsLoaded = $state(false);
	let settingsSaving = $state(false);
	let settingsDirty = $state(false);
	let settingsAdvisories = $state<{ key: string; message: string }[]>([]);
	let settingsDrift = $state<Record<string, string | null>>({});
	let settingsLoadedValues = $state<Record<string, string>>({});

	let logs = $state('');
	let logsLoading = $state(false);
	let logsError = $state<string | null>(null);
	let logsFrom = '';
	let logsAsked = 0;
	let logsShown = 0;
	let tailLines = $state(200);
	let logsRef = $state<HTMLPreElement | null>(null);
	let activeConsoleTab = $state<string>('logs');
	let logsPodName = $state<string>('');
	let logsPrevious = $state(false);
	let killedList = $state<
		{
			entryId: string;
			pod: string;
			container: string;
			reason: string;
			exitCode: number | null;
			finishedAt: string | null;
		}[]
	>([]);
	let killedLoading = $state(false);
	let killedError = $state<string | null>(null);
	let killedLogsFailed = $state<string[]>([]);
	let killedFetched = $state(false);
	let killedLogs = $state<Record<string, string>>({});
	let killedLogsLoading = $state<string | null>(null);
	let expandedKilled = $state<string | null>(null);
	let terminalTabs = $state<TerminalTabType[]>([]);
	let terminalCounter = 0;
	let restoredTabsFor: string | null = null;
	let consoleExpanded = $state(false);

	let showDeleteModal = $state(false);
	let deleteCountdownActive = $state(false);
	let deleteCountdown = $state(10);
	let deleteTimerInterval = $state<ReturnType<typeof setInterval> | null>(null);
	let deleteProgress = $derived(((10 - deleteCountdown) / 10) * 100);

	let resourceCpuMilli = $state<number | null>(null);
	let resourceMemoryBytes = $state<number | null>(null);
	let resourcesDirty = $state(false);
	let savingResources = $state(false);
	let storageSizeDraft = $state('');
	let storageDirty = $state(false);
	let expandingStorage = $state(false);
	let storageWarning = $state<string | null>(null);

	// Replicas. `replicasDirty` guards the same way `resourcesDirty` does: a
	// silent refetch must not snap the slider back while an edit is pending.
	let scaleReplicas = $state(1);
	let replicasDirty = $state(false);
	let savingReplicas = $state(false);

	type DbTab = 'overview' | 'backups' | 'observe' | 'security' | 'settings';
	const TABS = [
		{ id: 'overview' as const, label: 'Overview', icon: LayoutGrid },
		{ id: 'backups' as const, label: 'Backups', icon: Archive },
		{ id: 'observe' as const, label: 'Observe', icon: Activity },
		{ id: 'security' as const, label: 'Security', icon: ShieldCheck },
		{ id: 'settings' as const, label: 'Settings', icon: SettingsIcon }
	];
	const LEGACY_TABS: Record<string, [DbTab, string?]> = {
		connection: ['overview'],
		terminal: ['overview'],
		metrics: ['observe'],
		queries: ['observe'],
		resources: ['settings', 'resources'],
		extensions: ['settings', 'extensions'],
		version: ['security']
	};
	const SETTINGS_SECTIONS = [
		'general',
		'resources',
		'protection',
		'availability',
		'pooler',
		'users',
		'parameters',
		'extensions',
		'network',
		'notes',
		'danger'
	] as const;

	function routeFrom(url: URL): { tab: DbTab; section: string } {
		const asked = url.searchParams.get('tab') ?? 'overview';
		const raw = asked === 'settings' && url.searchParams.get('s') === 'version' ? 'version' : asked;
		const legacy = LEGACY_TABS[raw];
		const tab: DbTab = legacy
			? legacy[0]
			: TABS.some((t) => t.id === raw)
				? (raw as DbTab)
				: 'overview';
		const s = url.searchParams.get('s');
		const section =
			s && (SETTINGS_SECTIONS as readonly string[]).includes(s) ? s : (legacy?.[1] ?? 'general');
		return { tab, section };
	}

	const route = $derived(routeFrom($page.url));
	const activeTab = $derived(route.tab);
	const settingsSection = $derived(route.section);

	function hrefFor(tab: DbTab, section?: string) {
		const url = new URL($page.url);
		if (tab === 'overview') url.searchParams.delete('tab');
		else url.searchParams.set('tab', tab);
		if (tab === 'settings' && section && section !== 'general') url.searchParams.set('s', section);
		else url.searchParams.delete('s');
		return url.pathname + url.search;
	}

	const SETTINGS_RAIL = $derived([
		{
			label: 'Database',
			items: [
				{ id: 'general', label: 'General', href: hrefFor('settings', 'general') },
				{ id: 'resources', label: 'Resources', href: hrefFor('settings', 'resources') },
				{ id: 'protection', label: 'Protection', href: hrefFor('settings', 'protection') },
				{ id: 'network', label: 'Public access', href: hrefFor('settings', 'network') },
				{ id: 'notes', label: 'Notes', href: hrefFor('settings', 'notes') }
			]
		},
		{
			label: 'Postgres',
			items: [
				{
					id: 'availability',
					label: 'High availability',
					href: hrefFor('settings', 'availability')
				},
				{ id: 'pooler', label: 'Connection pooler', href: hrefFor('settings', 'pooler') },
				{ id: 'users', label: 'Users', href: hrefFor('settings', 'users') },
				{ id: 'parameters', label: 'Parameters', href: hrefFor('settings', 'parameters') },
				{ id: 'extensions', label: 'Extensions', href: hrefFor('settings', 'extensions') }
			]
		},
		{
			label: 'Admin',
			items: [{ id: 'danger', label: 'Danger zone', href: hrefFor('settings', 'danger') }]
		}
	]);

	function gotoTab(tab: DbTab, section?: string) {
		goto(hrefFor(tab, section), { replaceState: true, keepFocus: true, noScroll: true });
	}

	let terminalVisited = $state(false);
	let connectOpen = $state(false);
	let showDisablePublicModal = $state(false);
	let observeView = $state<'metrics' | 'queries'>('metrics');
	$effect(() => {
		if (activeTab === 'overview') terminalVisited = true;
	});

	interface QueryStatsPayload {
		installed: boolean;
		queries: import('$lib/components/database/QueriesTab.svelte').QueryStat[];
	}
	let queryStats = $state<QueryStatsPayload | null>(null);
	let queryStatsLoading = $state(false);
	let queryStatsError = $state<string | null>(null);
	let queryStatsRefreshing = $state(false);
	let queryStatsResetting = $state(false);
	let queryStatsEnabling = $state(false);
	let querySearch = $state('');
	let showResetStatsModal = $state(false);
	let stoppingDb = $state(false);
	let startingDb = $state(false);
	let restartingDb = $state(false);
	let showStopModal = $state(false);
	let showRestartModal = $state(false);

	const dbStopped = $derived(
		database?.liveStatus?.phase === 'hibernated' || database?.status === 'stopped'
	);
	const dbUnhealthy = $derived.by(() => {
		const ls = database?.liveStatus;
		return !!(
			(ls?.message &&
				/oomkilled|out of memory|crashloopbackoff|back-?off|error/i.test(ls.message)) ||
			(ls?.exists !== false && ls?.ready === false && database?.status === 'ready')
		);
	});

	let heldOrder: VisitOrder | null = null;
	const overviewBlocks = $derived.by(() => {
		heldOrder = visitOrder(heldOrder, database?.id, database?.liveStatus ? dbUnhealthy : undefined);
		return heldOrder?.failing ? (['console', 'cards'] as const) : (['cards', 'console'] as const);
	});

	async function lifecycleAction(kind: 'stop' | 'start' | 'restart') {
		if (kind === 'stop') stoppingDb = true;
		else if (kind === 'start') startingDb = true;
		else restartingDb = true;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}/${kind}`, { method: 'POST' });
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || `Couldn't ${kind} database`);
			}
			toasts.add({
				title:
					kind === 'stop'
						? 'Database stopping'
						: kind === 'start'
							? 'Database starting'
							: 'Database restarting',
				color: 'success'
			});
			await fetchDatabase(true);
			void fetchLive();
		} catch (e) {
			toasts.add({
				title: `Couldn't ${kind} database`,
				description: e instanceof Error ? e.message : `Couldn't ${kind} database`,
				color: 'error'
			});
		} finally {
			stoppingDb = false;
			startingDb = false;
			restartingDb = false;
		}
	}

	async function fetchQueryStats(silent = false) {
		if (silent) queryStatsRefreshing = true;
		else queryStatsLoading = true;
		queryStatsError = null;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}/query-stats`);
			if (!response.ok) throw new Error(await errorMessage(response, 'Try again in a moment.'));
			queryStats = await response.json();
		} catch (e) {
			queryStatsError = e instanceof Error ? e.message : 'Try again in a moment.';
		} finally {
			queryStatsLoading = false;
			queryStatsRefreshing = false;
		}
	}

	async function resetQueryStats() {
		queryStatsResetting = true;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}/query-stats/reset`, {
				method: 'POST'
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't reset statistics");
			}
			toasts.add({ title: 'Statistics reset', color: 'success' });
			await fetchQueryStats(true);
		} catch (e) {
			toasts.add({
				title: "Couldn't reset statistics",
				description: e instanceof Error ? e.message : "Couldn't reset statistics",
				color: 'error'
			});
		} finally {
			queryStatsResetting = false;
		}
	}

	async function enableQueryStats() {
		queryStatsEnabling = true;
		try {
			await installExtension('pg_stat_statements', true);
			await fetchQueryStats(true);
		} finally {
			queryStatsEnabling = false;
		}
	}

	let dbSseUnsub: (() => void) | null = null;

	// Live updates ride the org SSE bus (redis streams). Polling is the
	// fallback and the drift-catcher: fast cadence while the bus is
	// disconnected, slow cadence while it is healthy so size/connection
	// stats stay fresh (they never emit bus events).
	let sseState = $state<'connecting' | 'connected' | 'disconnected'>('connecting');
	$effect(() => {
		const orgId = $selectedOrganization?.id;
		if (!orgId) return;
		const unsub = sseStatusFor(orgId).subscribe((v) => (sseState = v));
		return unsub;
	});

	$effect(() => {
		if (!database) return;
		const degraded = sseState !== 'connected';
		const interval = setInterval(
			() => {
				if (document.hidden) return;
				if (degraded) {
					fetchDatabase(true);
				} else {
					void fetchLive();
				}
			},
			degraded ? 10_000 : 30_000
		);
		return () => clearInterval(interval);
	});

	const publicPending = $derived(
		!!database?.publicEnabled && database?.publicStatus?.state === 'pending'
	);
	$effect(() => {
		if (!publicPending) return;
		const interval = setInterval(() => {
			if (!document.hidden) void fetchLive();
		}, 5_000);
		return () => clearInterval(interval);
	});

	let filteredExtensions = $derived.by(() => {
		const q = extensionSearch.trim().toLowerCase();
		const byName = new Map<string, ExtInfo>();
		for (const e of extensions) byName.set(e.name, e);
		const merged: Array<
			ExtInfo & { description?: string; requiresPreload?: boolean; featured?: boolean }
		> = [];
		for (const c of EXTENSION_CATALOG) {
			const live = byName.get(c.name);
			if (!live) continue;
			merged.push({
				...live,
				description: c.description,
				requiresPreload: c.requiresPreload,
				featured: true
			});
			byName.delete(c.name);
		}
		for (const e of byName.values()) {
			merged.push({ ...e, description: e.comment });
		}
		if (!q) return merged;
		return merged.filter(
			(e) => e.name.toLowerCase().includes(q) || (e.description || '').toLowerCase().includes(q)
		);
	});

	$effect(() => {
		if (
			activeTab === 'settings' &&
			settingsSection === 'extensions' &&
			database?.mode === 'cnpg' &&
			!extensionsLoaded &&
			!extensionsLoading &&
			!extensionsError
		) {
			fetchExtensions();
		}
		if (
			(activeTab === 'overview' ||
				activeTab === 'observe' ||
				(activeTab === 'settings' && settingsSection === 'parameters')) &&
			database?.mode === 'cnpg' &&
			!settingsLoaded &&
			!settingsLoading &&
			!settingsError
		) {
			fetchSettings();
		}
		if (activeTab === 'backups' && database?.mode === 'cnpg' && !scheduleLoaded) {
			fetchSchedule();
		}
		if (
			activeTab === 'observe' &&
			observeView === 'queries' &&
			database?.mode === 'cnpg' &&
			!queryStats &&
			!queryStatsLoading &&
			!queryStatsRefreshing &&
			!queryStatsError
		) {
			fetchQueryStats();
		}
	});

	$effect(() => {
		if (activeTab === 'overview' && activeConsoleTab === 'logs' && database?.pods?.[0]?.name) {
			untrack(() => fetchLogs());
		}
		if (activeTab === 'overview' && activeConsoleTab === 'killed' && !killedFetched) {
			untrack(fetchKilled);
		}
	});

	async function fetchDatabase(silent = false) {
		if (!silent) loading = true;
		if (!silent) error = null;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}?fast=1`);
			if (!response.ok) throw new Error("Couldn't load database");
			const incoming = await response.json();
			database = {
				...incoming,
				liveStatus:
					incoming?.liveStatus ??
					(database?.id === incoming?.id ? database?.liveStatus : undefined),
				pods: incoming?.pods?.length ? incoming.pods : (database?.pods ?? []),
				publicStatus:
					incoming?.publicStatus !== undefined
						? incoming.publicStatus
						: incoming?.publicEnabled &&
							  database?.publicEnabled &&
							  incoming?.publicPort === database?.publicPort
							? database?.publicStatus
							: null
			};
			error = null;
			if (database?.backupsEnabled) fetchBackups();
			if (!resourcesDirty) {
				resourceCpuMilli = database?.cpuRequestMilli ?? null;
				resourceMemoryBytes =
					database?.memoryRequestBytes != null ? Number(database.memoryRequestBytes) : null;
			}
			if (!replicasDirty) {
				scaleReplicas = Math.max(1, database?.replicas ?? 1);
			}
			if (!storageDirty) {
				storageSizeDraft = database?.storageSize ?? '';
			}
		} catch (e) {
			if (!silent) error = e instanceof Error ? e.message : "Couldn't load database";
		} finally {
			if (!silent) loading = false;
		}
		void fetchLive();
	}

	let liveInFlight = false;

	function mergeLiveStatus(
		prev: DatabaseDetail['liveStatus'] | undefined,
		next: DatabaseDetail['liveStatus'] | undefined
	): DatabaseDetail['liveStatus'] | undefined {
		if (!next) return prev;
		if (!prev) return next;
		return {
			...next,
			verdict: next.verdict ?? prev.verdict,
			verdictReasons: next.verdictReasons ?? prev.verdictReasons,
			size: next.size ?? prev.size,
			connections: next.connections ?? prev.connections,
			statsAt: next.statsAt ?? prev.statsAt
		};
	}

	const STATS_STALE_MS = 90_000;
	const statsStale = $derived.by(() => {
		const at = database?.liveStatus?.statsAt;
		if (!at) return !!database?.liveStatus && database.liveStatus.size == null;
		return Date.now() - Date.parse(at) > STATS_STALE_MS;
	});
	const statsAgo = $derived.by(() => {
		const at = database?.liveStatus?.statsAt;
		if (!at) return '';
		const s = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 1000));
		if (s < 60) return `${s}s ago`;
		const m = Math.round(s / 60);
		return m < 60 ? `${m}m ago` : `${Math.round(m / 60)}h ago`;
	});

	const DB_DOWN_CONFIRM_MS = 60_000;
	const dbErrorNow = $derived(
		database?.mode === 'cnpg' && database?.status === 'error' && !database?.liveStatus?.ready
	);
	let dbErrorConfirmed = $state(false);
	let dbErrorTimer: ReturnType<typeof setTimeout> | null = null;
	$effect(() => {
		if (dbErrorNow) {
			dbErrorTimer ??= setTimeout(() => {
				dbErrorTimer = null;
				dbErrorConfirmed = true;
			}, DB_DOWN_CONFIRM_MS);
		} else {
			if (dbErrorTimer) {
				clearTimeout(dbErrorTimer);
				dbErrorTimer = null;
			}
			dbErrorConfirmed = false;
		}
		return () => {
			if (dbErrorTimer) {
				clearTimeout(dbErrorTimer);
				dbErrorTimer = null;
			}
		};
	});

	async function fetchLive() {
		if (liveInFlight || !database) return;
		liveInFlight = true;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}/live`);
			if (!response.ok) return;
			const live = await response.json();
			if (!database) return;
			database.liveStatus = mergeLiveStatus(database.liveStatus, live.liveStatus);
			database.pods = live.pods;
			if (live.status) database.status = live.status;
			if ('publicStatus' in live) database.publicStatus = live.publicStatus;
		} catch {
			return;
		} finally {
			liveInFlight = false;
		}
	}

	async function saveResources() {
		if (!database) return;
		savingResources = true;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/resources`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					cpuRequestMilli: resourceCpuMilli,
					memoryRequestBytes: resourceMemoryBytes
				})
			});
			if (!res.ok) {
				const data = await res.json().catch(() => null);
				throw new Error(data?.message || "Couldn't update resources");
			}
			toasts.add({
				title: 'Resources updated',
				description: 'The database restarts with the new values.',
				color: 'success'
			});
			resourcesDirty = false;
			await fetchDatabase(true);
		} catch (e) {
			toasts.add({
				title: "Couldn't update resources",
				description: e instanceof Error ? e.message : "Couldn't update resources",
				color: 'error'
			});
		} finally {
			savingResources = false;
		}
	}

	const MIB = 1024 * 1024;
	const memoryBytes = $derived(
		database?.memoryRequestBytes != null
			? Number(database.memoryRequestBytes)
			: orgDefaultMemoryBytes
	);
	const memoryUpgradeBytes = $derived.by(() => {
		if (!memoryBytes) return null;
		const next = memoryBytes < 512 * MIB ? 512 * MIB : memoryBytes * 2;
		if (effectiveMemLimit != null && next > effectiveMemLimit) return null;
		return next;
	});
	let upgradingMemory = $state(false);

	async function upgradeMemory() {
		if (!database || !memoryUpgradeBytes) return;
		const toBytes = memoryUpgradeBytes;
		upgradingMemory = true;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/resources`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					cpuRequestMilli: database.cpuRequestMilli ?? null,
					memoryRequestBytes: toBytes
				})
			});
			if (!res.ok) {
				const data = await res.json().catch(() => null);
				throw new Error(data?.message || "Couldn't raise memory");
			}
			toasts.add({
				title: `Memory raised to ${toBytes >= 1024 * MIB ? `${toBytes / (1024 * MIB)} GiB` : `${toBytes / MIB} MiB`}`,
				description: 'It restarts once with the new size.',
				color: 'success'
			});
			resourcesDirty = false;
			await fetchDatabase(true);
		} catch (e) {
			toasts.add({
				title: "Couldn't raise memory",
				description: e instanceof Error ? e.message : "Couldn't raise memory",
				color: 'error'
			});
		} finally {
			upgradingMemory = false;
		}
	}

	async function expandStorage() {
		if (!database) return;
		expandingStorage = true;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/storage`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ storageSize: storageSizeDraft.trim() })
			});
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message || "Couldn't expand storage");
			const expandedTo = payload?.storageSize ?? storageSizeDraft.trim();
			database.storageSize = expandedTo;
			storageSizeDraft = expandedTo;
			storageDirty = false;
			storageWarning = payload?.warning ?? null;
			toasts.add({
				title: 'Storage expansion started',
				description: `Volumes are growing to ${expandedTo}.`,
				color: 'success'
			});
			await fetchDatabase(true);
		} catch (e) {
			toasts.add({
				title: "Couldn't expand storage",
				description: e instanceof Error ? e.message : "Couldn't expand storage",
				color: 'error'
			});
		} finally {
			expandingStorage = false;
		}
	}

	async function scaleDatabase() {
		if (!database) return;
		savingReplicas = true;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/replicas`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ replicas: scaleReplicas })
			});
			if (!res.ok) {
				const data = await res.json().catch(() => null);
				throw new Error(data?.message || "Couldn't scale database");
			}
			toasts.add({
				title: `Scaling to ${scaleReplicas}`,
				description:
					scaleReplicas === 1
						? 'Orchard is removing read replicas.'
						: "New replicas copy the primary before they're ready.",
				color: 'success'
			});
			replicasDirty = false;
			await fetchDatabase(true);
		} catch (e) {
			toasts.add({
				title: "Couldn't scale database",
				description: e instanceof Error ? e.message : "Couldn't scale database",
				color: 'error'
			});
		} finally {
			savingReplicas = false;
		}
	}

	async function fetchBackups() {
		if (!backupsLoaded && !backupsError) backupsLoading = true;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}/backups`);
			if (!response.ok) throw new Error(await errorMessage(response, 'Try again in a moment.'));
			backups = await response.json();
			backupsLoaded = true;
			backupsError = null;
		} catch (e) {
			if (!backupsLoaded) {
				backupsError = e instanceof Error ? e.message : 'Try again in a moment.';
			}
		} finally {
			backupsLoading = false;
		}
	}

	async function createBackup() {
		creatingBackup = true;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}/backups`, {
				method: 'POST',
				body: JSON.stringify({ type: 'full' }),
				headers: { 'Content-Type': 'application/json' }
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't create backup");
			}
			toasts.add({
				title: 'Backup started',
				description: 'Your backup is running in the background',
				color: 'success'
			});
			await fetchBackups();
		} catch (e) {
			toasts.add({
				title: "Couldn't create backup",
				description: e instanceof Error ? e.message : "Couldn't create backup",
				color: 'error'
			});
		} finally {
			creatingBackup = false;
		}
	}

	async function restoreBackup(backup: Backup) {
		restoringBackupId = backup.id;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}/restore`, {
				method: 'POST',
				body: JSON.stringify({ backupId: backup.id }),
				headers: { 'Content-Type': 'application/json' }
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't restore");
			}
			toasts.add({
				title: 'Restore started',
				description: 'The database restores shortly',
				color: 'success'
			});
			await fetchDatabase();
		} catch (e) {
			toasts.add({
				title: "Couldn't restore",
				description: e instanceof Error ? e.message : "Couldn't restore",
				color: 'error'
			});
		} finally {
			restoringBackupId = null;
		}
	}

	async function fetchSchedule() {
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/backup-schedule`);
			if (r.ok) {
				const data = await r.json();
				scheduleCron = data.cron || '';
				if (scheduleCron) {
					const preset = SCHEDULE_PRESETS.find((p) => p.cron === scheduleCron);
					schedulePreset = preset ? preset.id : 'custom';
					if (schedulePreset === 'custom') scheduleCustomCron = scheduleCron;
				} else {
					schedulePreset = 'none';
				}
			}
		} finally {
			scheduleLoaded = true;
		}
	}

	async function saveSchedule() {
		let cron = '';
		if (schedulePreset === 'none') {
			scheduleSaving = true;
			try {
				const r = await apiFetch(`/apiv1/databases/${dbId}/backup-schedule`, { method: 'DELETE' });
				if (r.ok) {
					scheduleCron = '';
					toasts.add({ title: 'Schedule cleared', color: 'success' });
				} else {
					toasts.add({ title: "Couldn't clear schedule", color: 'error' });
				}
			} finally {
				scheduleSaving = false;
			}
			return;
		}
		if (schedulePreset === 'custom') {
			cron = scheduleCustomCron.trim();
		} else {
			const preset = SCHEDULE_PRESETS.find((p) => p.id === schedulePreset);
			cron = preset?.cron || '';
		}
		if (!cron) {
			toasts.add({ title: 'Enter a cron expression', color: 'error' });
			return;
		}

		scheduleSaving = true;
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/backup-schedule`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ cron })
			});
			const data = await r.json().catch(() => ({}));
			if (!r.ok) {
				toasts.add({
					title: "Couldn't save schedule",
					description: data.message || 'Try again.',
					color: 'error'
				});
			} else {
				scheduleCron = data.cron || cron;
				toasts.add({
					title: 'Schedule saved',
					description: `Backups run on: ${scheduleCron}`,
					color: 'success'
				});
			}
		} finally {
			scheduleSaving = false;
		}
	}

	function resetPublicSwitch() {
		if (database) database = { ...database };
	}

	async function enablePublic() {
		if (!database) return;
		togglingPublic = true;
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/public`, { method: 'POST' });
			const data = await r.json().catch(() => ({}));
			if (!r.ok) {
				toasts.add({
					title: "Couldn't turn on public access",
					description: data.message || 'Try again.',
					color: 'error'
				});
				return;
			}
			toasts.add({
				title: 'Public access on',
				description: `${data.host}:${data.port}`,
				color: 'success'
			});
			await fetchDatabase(true);
		} catch {
			toasts.add({
				title: "Couldn't turn on public access",
				description: 'Try again.',
				color: 'error'
			});
		} finally {
			resetPublicSwitch();
			togglingPublic = false;
		}
	}

	async function resolvePublicConnection() {
		const r = await apiFetch(`/apiv1/databases/${dbId}/connection?reveal=true`);
		if (!r.ok) return null;
		const data = await r.json().catch(() => null);
		return data?.publicConnectionString ?? null;
	}

	async function disablePublic() {
		if (!database) return;
		togglingPublic = true;
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/public`, { method: 'DELETE' });
			if (!r.ok) {
				const data = await r.json().catch(() => ({}));
				toasts.add({
					title: "Couldn't turn off public access",
					description: data.message || 'Try again.',
					color: 'error'
				});
				return;
			}
			toasts.add({ title: 'Public access off', color: 'success' });
			await fetchDatabase(true);
		} catch {
			toasts.add({
				title: "Couldn't turn off public access",
				description: 'Try again.',
				color: 'error'
			});
		} finally {
			resetPublicSwitch();
			togglingPublic = false;
		}
	}

	async function fetchExtensions() {
		if (!extensionsLoaded) extensionsLoading = true;
		extensionsError = null;
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/extensions`);
			if (!r.ok) throw new Error(await errorMessage(r, 'Try again in a moment.'));
			const data = await r.json();
			extensions = data.extensions || [];
			preloadedExts = data.sharedPreloadLibraries || [];
			extensionsLoaded = true;
		} catch (e) {
			if (!extensionsLoaded) {
				extensionsError = e instanceof Error ? e.message : 'Try again in a moment.';
			}
		} finally {
			extensionsLoading = false;
		}
	}

	async function installExtension(name: string, addToPreload: boolean) {
		busyExtension = name;
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/extensions`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name, addToPreload })
			});
			const data = await r.json().catch(() => ({}));
			if (!r.ok || !data.success) {
				toasts.add({
					title: 'Install failed',
					description: data.output || data.message || 'Try again.',
					color: 'error'
				});
			} else {
				toasts.add({
					title: `${name} installed`,
					description: data.preloadAdded
						? 'Added to shared_preload_libraries. Restart required.'
						: 'Extension is ready to use',
					color: 'success'
				});
				await fetchExtensions();
			}
		} finally {
			busyExtension = null;
		}
	}

	async function uninstallExtension(name: string, removeFromPreload: boolean) {
		busyExtension = name;
		try {
			const qs = removeFromPreload ? '?removeFromPreload=true' : '';
			const r = await apiFetch(
				`/apiv1/databases/${dbId}/extensions/${encodeURIComponent(name)}${qs}`,
				{ method: 'DELETE' }
			);
			const data = await r.json().catch(() => ({}));
			if (!r.ok || !data.success) {
				toasts.add({
					title: 'Uninstall failed',
					description: data.output || data.message || 'Try again.',
					color: 'error'
				});
			} else {
				toasts.add({ title: `${name} removed`, color: 'success' });
				await fetchExtensions();
			}
		} finally {
			busyExtension = null;
		}
	}

	async function fetchSettings() {
		if (!settingsLoaded) settingsLoading = true;
		settingsError = null;
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/settings`);
			if (!r.ok) throw new Error(await errorMessage(r, 'Try again in a moment.'));
			const data = await r.json();
			settings = { ...(data.parameters || {}) };
			settingsLoadedValues = { ...settings };
			settingsAdvisories = data.advisories || [];
			settingsDrift = data.drift || {};
			settingsDirty = false;
			settingsLoaded = true;
		} catch (e) {
			if (!settingsLoaded) {
				settingsError = e instanceof Error ? e.message : 'Try again in a moment.';
			}
		} finally {
			settingsLoading = false;
		}
	}

	function paramValue(key: string): string {
		const meta = PARAM_SCHEMA.find((p) => p.key === key);
		return settings[key] ?? meta?.defaultValue ?? '';
	}

	function setParam(key: string, v: string) {
		settings = { ...settings, [key]: v };
		settingsDirty = true;
	}

	async function saveSettings() {
		settingsSaving = true;
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/settings`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ parameters: settings })
			});
			const data = await r.json().catch(() => ({}));
			if (!r.ok) {
				toasts.add({
					title: 'Save failed',
					description: data.message || 'Try again.',
					color: 'error'
				});
			} else {
				toasts.add({ title: 'Settings saved', color: 'success' });
				settings = { ...(data.parameters || {}) };
				settingsLoadedValues = { ...settings };
				settingsAdvisories = data.advisories || [];
				settingsDirty = false;
			}
		} finally {
			settingsSaving = false;
		}
	}

	async function fetchLogs(again = false): Promise<boolean | void> {
		if (!database?.namespace) return;
		const podName = logsPodName || database.liveStatus?.currentPrimary || database.pods?.[0]?.name;
		if (!podName) return;
		const previous = logsPrevious;
		const from = `${database.namespace}/${podName}/${previous}`;
		const turn = ++logsAsked;
		if (from !== logsFrom) {
			logsFrom = from;
			logs = '';
			logsError = null;
			logsLoading = true;
		} else if (again) logsLoading = true;
		const stale = () => from !== logsFrom || turn < logsShown;
		try {
			const params = new URLSearchParams({
				namespace: database.namespace,
				container: 'postgres',
				tailLines: String(tailLines)
			});
			if (previous) params.set('previous', 'true');
			const r = await apiFetch(`/apiv1/pods/${podName}/logs?${params}`);
			if (r.ok) {
				const data = await r.json();
				if (stale()) return;
				logs =
					data.logs ||
					(data.noPreviousLogs
						? "No previous container to read. This pod hasn't restarted since it was created."
						: '');
				logsError = null;
				requestAnimationFrame(() => {
					if (logsRef) logsRef.scrollTop = logsRef.scrollHeight;
				});
			} else {
				const message = await errorMessage(r, 'Try again in a moment.');
				if (stale()) return;
				logsError = message;
				return false;
			}
		} catch {
			if (stale()) return;
			logsError = 'Try again in a moment.';
			return false;
		} finally {
			if (!stale()) {
				logsShown = turn;
				logsLoading = false;
			}
		}
	}

	async function fetchKilled() {
		killedLoading = true;
		killedError = null;
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/killed-containers`);
			if (!r.ok) throw new Error(await errorMessage(r, 'Try again in a moment.'));
			killedList = await r.json();
		} catch (e) {
			killedError = e instanceof Error ? e.message : 'Try again in a moment.';
		} finally {
			killedLoading = false;
			killedFetched = true;
		}
	}

	async function toggleKilled(entryId: string) {
		if (expandedKilled === entryId) {
			expandedKilled = null;
			return;
		}
		expandedKilled = entryId;
		if (killedLogs[entryId] === undefined) await fetchKilledLogs(entryId);
	}

	async function fetchKilledLogs(entryId: string) {
		killedLogsFailed = killedLogsFailed.filter((id) => id !== entryId);
		killedLogsLoading = entryId;
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/killed-containers/${entryId}/logs`);
			if (!r.ok) throw new Error();
			killedLogs = { ...killedLogs, [entryId]: (await r.json()).logs ?? '' };
		} catch {
			killedLogsFailed = [...killedLogsFailed, entryId];
		} finally {
			killedLogsLoading = null;
		}
	}

	function podShortName(name: string): string {
		const parts = name.split('-');
		return parts.length > 2 ? parts.slice(-2).join('-') : name;
	}

	$effect(() => {
		const id = dbId;
		if (!id || restoredTabsFor === id) return;
		restoredTabsFor = id;
		const storedTabs = loadTerminalTabs(terminalTabsKey('database', id));
		if (!storedTabs) return;
		terminalTabs = storedTabs.tabs.map((t) => ({ ...t }));
		activeConsoleTab = storedTabs.active;
		terminalCounter = storedTabs.counter;
		terminalVisited = true;
	});

	$effect(() => {
		const id = dbId;
		const tabsSnapshot = terminalTabs
			.filter((t) => !t.ephemeral)
			.map((t) => ({
				id: t.id,
				podName: t.podName,
				container: t.container,
				label: t.label,
				title: t.title,
				sessionHandle: t.sessionHandle
			}));
		const active = activeConsoleTab;
		if (!id || restoredTabsFor !== id) return;
		saveTerminalTabs(terminalTabsKey('database', id), {
			tabs: tabsSnapshot,
			active,
			counter: terminalCounter
		});
	});

	let sqlShellOpening = $state(false);

	async function openSqlShell() {
		if (sqlShellOpening) return;
		sqlShellOpening = true;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}/shell`, { method: 'POST' });
			const data = await response.json().catch(() => ({}));
			if (!response.ok) throw new Error(data.message || "Couldn't open a SQL shell");
			terminalCounter++;
			const id = `term-${Date.now()}-${terminalCounter}`;
			terminalTabs = [
				...terminalTabs,
				{
					id,
					podName: data.pod,
					container: data.container,
					label: `SQL ${terminalCounter}`,
					ephemeral: true
				}
			];
			activeConsoleTab = id;
		} catch (e) {
			toasts.add({
				title: "Couldn't open a SQL shell",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			sqlShellOpening = false;
		}
	}

	function setTerminalTitle(id: string, title: string) {
		const tab = terminalTabs.find((t) => t.id === id);
		if (tab) tab.title = title.trim().slice(0, 80);
	}

	function setTerminalSession(id: string, handle: string) {
		const tab = terminalTabs.find((t) => t.id === id);
		if (tab) tab.sessionHandle = handle;
	}

	function setTerminalBell(id: string) {
		const tab = terminalTabs.find((t) => t.id === id);
		if (tab && activeConsoleTab !== id) tab.bell = true;
	}

	function closeTerminalTab(id: string) {
		const closing = terminalTabs.find((t) => t.id === id);
		if (closing?.ephemeral) {
			void apiFetch(`/apiv1/databases/${dbId}/shell/${encodeURIComponent(closing.podName)}`, {
				method: 'DELETE'
			}).catch(() => {});
		}
		terminalTabs = terminalTabs.filter((t) => t.id !== id);
		if (activeConsoleTab === id) {
			activeConsoleTab =
				terminalTabs.length > 0 ? terminalTabs[terminalTabs.length - 1].id : 'logs';
		}
	}

	function openDeleteModal() {
		if (!database || database.deletionProtection) return;
		showDeleteModal = true;
		deleteCountdownActive = false;
		deleteCountdown = 10;
	}

	function startDeleteCountdown() {
		deleteCountdownActive = true;
		deleteCountdown = 10;
		deleteTimerInterval = setInterval(() => {
			deleteCountdown -= 1;
			if (deleteCountdown <= 0) {
				clearInterval(deleteTimerInterval!);
				deleteTimerInterval = null;
				executeDelete();
			}
		}, 1000);
	}

	function cancelDelete() {
		showDeleteModal = false;
		deleteCountdownActive = false;
		if (deleteTimerInterval) {
			clearInterval(deleteTimerInterval);
			deleteTimerInterval = null;
		}
		deleteCountdown = 10;
	}

	async function executeDelete() {
		if (!database) return;
		if (deleteTimerInterval) {
			clearInterval(deleteTimerInterval);
			deleteTimerInterval = null;
		}
		showDeleteModal = false;
		deleteCountdownActive = false;
		deleting = true;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}`, { method: 'DELETE' });
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't delete database");
			}
			const result = await response.json().catch(() => ({}));
			const until = result?.recoverableUntil
				? new Date(result.recoverableUntil).toLocaleDateString(undefined, {
						month: 'short',
						day: 'numeric'
					})
				: null;
			toasts.add({
				title: `${database.name} deleted`,
				description: until
					? `Bring it back from the project until ${until}.`
					: "It had no backup, so it can't be brought back.",
				color: 'success'
			});
			const ws = database.project?.workspace;
			if (ws) {
				goto(`/${orgSlug}/workspaces/${ws.slug}/projects/${database.project!.slug}`);
			} else if (database.project?.slug) {
				goto(`/${orgSlug}/projects/${database.project.slug}`);
			} else {
				goto(`/${orgSlug}`);
			}
		} catch (e) {
			toasts.add({
				title: "Couldn't delete",
				description: e instanceof Error ? e.message : "Couldn't delete",
				color: 'error'
			});
		} finally {
			deleting = false;
		}
	}

	async function renameDatabase(name: string) {
		if (!database) return;
		renaming = true;
		try {
			const response = await apiFetch(`/apiv1/databases/${dbId}/name`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name })
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't rename");
			}
			const updated = await response.json();
			database.name = updated.name;
			renameOpen = false;
			toasts.add({ title: 'Database renamed', color: 'success' });
		} catch (e) {
			toasts.add({
				title: "Couldn't rename",
				description: e instanceof Error ? e.message : "Couldn't rename",
				color: 'error'
			});
		} finally {
			renaming = false;
		}
	}

	function copyToClipboard(text: string, field: string) {
		navigator.clipboard.writeText(text);
		copiedField = field;
		setTimeout(() => {
			copiedField = null;
		}, 2000);
	}

	function formatBytes(bytes: number | null): string {
		if (!bytes) return '-';
		const units = ['B', 'KB', 'MB', 'GB', 'TB'];
		let n = bytes;
		let i = 0;
		while (n >= 1024 && i < units.length - 1) {
			n /= 1024;
			i++;
		}
		return `${n.toFixed(1)} ${units[i]}`;
	}

	function formatDate(s: string): string {
		return new Date(s).toLocaleString();
	}

	function podStateLabel(): { label: string; kind: 'ready' | 'pending' | 'error' } {
		const ls = database?.liveStatus;
		if (!ls) return { label: 'Unknown', kind: 'pending' };
		if (!ls.exists) return { label: 'Not deployed', kind: 'error' };
		if (database?.status === 'restoring') return { label: 'Restoring', kind: 'pending' };
		if (ls.ready) return { label: 'Running', kind: 'ready' };
		if (ls.message) {
			const m = ls.message.toLowerCase();
			if (m.includes('crash') || m.includes('error') || m.includes('backoff'))
				return { label: ls.message, kind: 'error' };
			return { label: ls.message, kind: 'pending' };
		}
		if (ls.phase === 'Running') return { label: 'Starting', kind: 'pending' };
		return { label: ls.phase || 'Pending', kind: 'pending' };
	}

	async function fetchQuota() {
		const orgId = $selectedOrganization?.id;
		if (!orgId) return;
		try {
			const res = await apiFetch(`/apiv1/organizations/${orgId}/quota/me`);
			if (res.ok) {
				const q = await res.json();
				orgDefaultCpuMilli = q.org?.defaultPodCpuMilli ?? null;
				orgDefaultMemoryBytes = q.org?.defaultPodMemoryBytes ?? null;
				effectiveCpuLimit = q.effectiveLimit?.cpuMilli ?? null;
				effectiveMemLimit = q.effectiveLimit?.memoryBytes ?? null;
			}
		} catch {
			/* ignore */
		}
	}

	// Org resource defaults/limits
	let orgDefaultCpuMilli = $state<number | null>(null);
	let orgDefaultMemoryBytes = $state<number | null>(null);
	let effectiveCpuLimit = $state<number | null>(null);
	let effectiveMemLimit = $state<number | null>(null);

	onMount(() => {
		data.databasePromise
			.then((seed: any) => {
				if (!database && seed) {
					database = seed;
					loading = false;
					if (database?.backupsEnabled) fetchBackups();
					resourceCpuMilli = database?.cpuRequestMilli ?? null;
					resourceMemoryBytes =
						database?.memoryRequestBytes != null ? Number(database.memoryRequestBytes) : null;
					scaleReplicas = Math.max(1, seed.replicas ?? 1);
					storageSizeDraft = seed.storageSize ?? '';
				}
			})
			.catch(() => {});
		fetchDatabase();
		fetchQuota();
		const orgIdForSse = $selectedOrganization?.id;
		if (orgIdForSse) {
			dbSseUnsub = subscribeOrgEvents(orgIdForSse, (ev) => {
				if (ev.id === dbId) {
					fetchDatabase(true);
					if (database?.backupsEnabled) fetchBackups();
					if (ev.type === 'database.changed') {
						if (extensionsLoaded) fetchExtensions();
						if (scheduleLoaded) fetchSchedule();
						if (settingsLoaded && !settingsDirty) fetchSettings();
					}
				}
			});
		}
		return () => {
			dbSseUnsub?.();
		};
	});
</script>

{#snippet tabBar()}
	<div class="db-tabs-bar">
		<Tabs
			variant="pill"
			class="capsule"
			label="Database sections"
			tabs={TABS}
			value={activeTab}
			onchange={(v) => gotoTab(v as DbTab)}
		/>
	</div>
{/snippet}

{#snippet facts(database: DatabaseDetail)}
	<Card title="General">
		<SettingsList>
			<ActionRow label="Name" hint={database.name}>
				<Button size="sm" icon={Pencil} onclick={() => (renameOpen = true)}>Rename</Button>
			</ActionRow>
			<ActionRow
				label="Engine"
				hint={database.pgMajor ? `Postgres ${database.pgMajor}` : 'Postgres'}
			>
				<span></span>
			</ActionRow>
			<ActionRow label="Database and user" hint={`${database.dbName} · ${database.dbUser}`}>
				<span></span>
			</ActionRow>
		</SettingsList>
	</Card>
{/snippet}

{#snippet network(database: DatabaseDetail)}
	<Card title="Public access">
		<SettingsList>
			<ActionRow
				label="Reachable from the internet"
				hint={database.publicEnabled
					? `On port ${database.publicPort ?? ''}. Anyone with the password can connect.`
					: 'Off. Only apps in this project can connect.'}
			>
				<Switch
					label="Public access"
					checked={!!database.publicEnabled}
					disabled={togglingPublic || database.mode !== 'cnpg'}
					onchange={(on) => (on ? enablePublic() : (showDisablePublicModal = true))}
				/>
			</ActionRow>
		</SettingsList>
		{#if database.publicEnabled && (database.publicStatus?.state === 'pending' || database.publicStatus?.state === 'failed')}
			<div in:presence out:presence class="public-address">
				<PublicAddressLine address={null} status={database.publicStatus} />
			</div>
		{:else if database.publicEnabled && database.publicConnectionString}
			<div class="public-address">
				<SecretString
					masked={database.publicConnectionString}
					resolve={resolvePublicConnection}
					label="Public connection string"
				/>
			</div>
		{/if}
	</Card>
{/snippet}

{#snippet danger(database: DatabaseDetail)}
	<Card title="Danger zone" tone="danger">
		<SettingsList>
			{#if dbStopped}
				<ActionRow label="Start this database" hint="Apps reconnect once it is ready.">
					<Button
						size="sm"
						icon={Play}
						loading={startingDb}
						onclick={() => lifecycleAction('start')}>Start</Button
					>
				</ActionRow>
			{:else}
				<ActionRow
					label="Stop this database"
					hint="Apps lose their connection until you start it again. Data stays on disk."
				>
					<Button size="sm" icon={Pause} loading={stoppingDb} onclick={() => (showStopModal = true)}
						>Stop</Button
					>
				</ActionRow>
			{/if}
			<ActionRow
				label="Move this database"
				hint="Move to another project or environment in this organization."
			>
				<Button size="sm" variant="secondary" onclick={() => (showMoveModal = true)}>
					Move database
				</Button>
			</ActionRow>
			<ActionRow
				label="Delete this database"
				hint={database.deletionProtection
					? 'Deletion protection is on. Turn it off in Protection to delete.'
					: 'Kept for 30 days in Recently deleted on the project, then removed with its backups.'}
			>
				<Button
					variant="danger"
					size="sm"
					loading={deleting}
					disabled={!!database.deletionProtection}
					onclick={openDeleteModal}>Delete database</Button
				>
			</ActionRow>
		</SettingsList>
	</Card>
{/snippet}

{#snippet settingsWaiting()}
	{#if settingsSection === 'resources'}
		<Skeleton>
			<div class="db-stack">
				<ResourceLimits
					entity={SAMPLE}
					resourceCpuMilli={null}
					resourceMemoryBytes={null}
					{orgDefaultCpuMilli}
					{orgDefaultMemoryBytes}
					resourcesDirty={false}
					savingResources={false}
					onSaveResources={() => {}}
				/>
				<StorageCard
					database={SAMPLE}
					value={SAMPLE.storageSize ?? ''}
					dirty={false}
					warning={null}
					saving={false}
					onExpand={() => {}}
				/>
				<ReplicasCard
					database={SAMPLE}
					replicas={2}
					replicasDirty={false}
					saving={false}
					onScale={() => {}}
				/>
			</div>
		</Skeleton>
	{:else if settingsSection === 'protection'}
		<Skeleton><ProtectionCard database={SAMPLE} onchanged={() => {}} /></Skeleton>
	{:else if settingsSection === 'availability'}
		<ReplicationCard database={SAMPLE} resourcesHref={hrefFor('settings', 'resources')} />
	{:else if settingsSection === 'pooler'}
		<PoolerCard database={SAMPLE} />
	{:else if settingsSection === 'users'}
		<UsersCard database={SAMPLE} />
	{:else if settingsSection === 'parameters'}
		<SettingsTab
			database={SAMPLE}
			paramSchema={PARAM_SCHEMA}
			settingsLoaded={false}
			settingsSaving={false}
			settingsDirty={false}
			onFetchSettings={() => {}}
			onSaveSettings={() => {}}
			{paramValue}
			{setParam}
		/>
	{:else if settingsSection === 'extensions'}
		<ExtensionsTab
			database={SAMPLE}
			filteredExtensions={[]}
			preloadedExts={[]}
			extensionsLoading
			extensionSearch=""
			busyExtension={null}
			onFetchExtensions={() => {}}
			onInstallExtension={() => {}}
			onUninstallExtension={() => {}}
		/>
	{:else if settingsSection === 'network'}
		<Skeleton>{@render network(SAMPLE)}</Skeleton>
	{:else if settingsSection === 'danger'}
		<Skeleton>{@render danger(SAMPLE)}</Skeleton>
	{:else}
		<Skeleton>{@render facts(SAMPLE)}</Skeleton>
	{/if}
{/snippet}

{#snippet head()}
	{#if loading}
		<Skeleton>
			<Breadcrumbs crumbs={[{ label: 'Home' }, { label: 'Project' }, { label: SAMPLE.name }]} />
		</Skeleton>
		<Skeleton>
			<DatabaseHeader
				database={SAMPLE}
				placeholder
				deleting={false}
				onOpenDeleteModal={() => {}}
				onConnect={() => {}}
			/>
		</Skeleton>
		{@render tabBar()}
	{:else if database}
		<Breadcrumbs
			crumbs={[
				{ label: 'Home', href: `/${orgSlug}` },
				...(database.project
					? [
							{
								label: database.project.name || database.project.slug,
								href: `/${orgSlug}/projects/${database.project.slug}`
							}
						]
					: []),
				{ label: database.name }
			]}
		/>
		<DatabaseHeader
			{database}
			{deleting}
			onOpenDeleteModal={openDeleteModal}
			onRename={() => (renameOpen = true)}
			onMove={() => (showMoveModal = true)}
			stopped={dbStopped}
			stopping={stoppingDb}
			starting={startingDb}
			restarting={restartingDb}
			onStop={() => (showStopModal = true)}
			onStart={() => lifecycleAction('start')}
			onRestart={() => (showRestartModal = true)}
			onConnect={database.status === 'ready' ? () => (connectOpen = true) : undefined}
			statusOverride={dbStopped
				? 'stopped'
				: database.status === 'restarting' || database.status === 'upgrading'
					? undefined
					: dbUnhealthy
						? 'unhealthy'
						: undefined}
		/>
		{@render tabBar()}
	{/if}
{/snippet}

<PageLayout header={loading || (!error && database) ? head : undefined}>
	{#if loading}
		<span class="sr-only" role="status">Loading database</span>
		{#if activeTab === 'overview'}
			<div class="db-overview">
				<Grid>
					<GridCell span={8} sm={6} fill>
						<DatabaseActivity databaseId="" observeHref={hrefFor('observe')} />
					</GridCell>
					<GridCell span={4} sm={6} class="db-side">
						<Skeleton>
							<DatabaseHealth
								database={SAMPLE}
								placeholder
								maxConnections={100}
								backupsHref={hrefFor('backups')}
								settingsHref={hrefFor('settings', 'resources')}
							/>
						</Skeleton>
					</GridCell>
				</Grid>
				<section class="db-console" aria-label="Console" inert>
					<TerminalTab
						database={{ ...SAMPLE, pods: [] }}
						visible={false}
						logs=""
						logsLoading
						logsRef={null}
						activeConsoleTab="logs"
						terminalTabs={[]}
						consoleExpanded={false}
						tailLines={200}
						onFetchLogs={() => {}}
						onOpenSqlShell={() => {}}
						onCloseTerminalTab={() => {}}
						{podShortName}
					/>
				</section>
			</div>
		{:else if activeTab === 'settings'}
			<section class="db-panel">
				<SettingsColumns
					>{#snippet rail()}<SettingsRail
							groups={SETTINGS_RAIL}
							activeId={settingsSection}
							label="Database settings"
						/>{/snippet}
					<div class="db-stack" inert>{@render settingsWaiting()}</div>
				</SettingsColumns>
			</section>
		{:else if activeTab === 'backups'}
			<section class="db-panel" inert>
				<BackupsTab
					database={SAMPLE}
					orgSlug={orgSlug ?? ''}
					backups={[]}
					backupsLoading
					creatingBackup={false}
					restoringBackupId={null}
					schedulePreset="none"
					scheduleCustomCron=""
					scheduleCron=""
					scheduleLoaded={false}
					scheduleSaving={false}
					maxBackups={MAX_BACKUPS}
					schedulePresets={[...SCHEDULE_PRESETS]}
					onCreateBackup={() => {}}
					onRestoreBackup={() => {}}
					onSaveSchedule={() => {}}
					{formatBytes}
					{formatDate}
				/>
			</section>
		{:else if activeTab === 'observe'}
			<section class="db-panel db-stack" inert>
				<DatabaseObserve
					database={SAMPLE}
					view={observeView}
					active={false}
					stats={null}
					refreshing={false}
					resetting={false}
					enabling={false}
					querySearch=""
					onRefresh={() => {}}
					onReset={() => {}}
					onEnable={() => {}}
				/>
			</section>
		{:else}
			<section class="db-panel db-stack" inert>
				<VersionCard database={SAMPLE} onupgrade={() => {}} />
			</section>
		{/if}
	{:else if error}
		<EmptyState
			kind="error"
			title="Couldn't load this database"
			description={error === "Couldn't load database" ? undefined : error}
			onretry={() => fetchDatabase()}
		/>
	{:else if database}
		<DatabaseAlerts
			{database}
			{memoryBytes}
			memoryUpgrade={memoryUpgradeBytes
				? { toBytes: memoryUpgradeBytes, busy: upgradingMemory, run: upgradeMemory }
				: null}
			onGoToBackups={() => gotoTab('backups')}
			onGoToResources={() => gotoTab('settings', 'resources')}
			onViewLogs={() => {
				gotoTab('overview');
				activeConsoleTab = 'logs';
			}}
		/>

		{#if database.mode === 'cnpg' && (database.status === 'provisioning' || database.status === 'restoring' || dbErrorConfirmed)}
			<DatabaseProvisioning {dbId} dbName={database.name} onDone={() => fetchDatabase(true)} />
		{:else}
			{#if terminalVisited}
				<div class="db-overview" hidden={activeTab !== 'overview'}>
					{#each overviewBlocks as block (block)}
						{#if block === 'cards'}
							{#if database.mode !== 'shared'}
								<Grid>
									<GridCell span={8} sm={6} fill>
										<DatabaseActivity databaseId={database.id} observeHref={hrefFor('observe')} />
									</GridCell>
									<GridCell span={4} sm={6} class="db-side">
										<DatabaseHealth
											{database}
											maxConnections={settingsLoaded
												? Number(paramValue('max_connections')) || null
												: null}
											backupsHref={hrefFor('backups')}
											versionHref={hrefFor('security')}
											settingsHref={hrefFor('settings', 'resources')}
										/>
									</GridCell>
								</Grid>
							{/if}
						{:else}
							<section
								class="db-console"
								class:db-console--alone={database.mode === 'shared'}
								aria-label="Console"
							>
								<TerminalTab
									{database}
									visible={activeTab === 'overview'}
									{logs}
									{logsLoading}
									{logsError}
									bind:logsRef
									bind:activeConsoleTab
									bind:terminalTabs
									bind:consoleExpanded
									bind:tailLines
									bind:logsPodName
									bind:logsPrevious
									{killedList}
									killedLoading={killedLoading || !killedFetched}
									{killedLogs}
									{killedLogsLoading}
									{killedLogsFailed}
									{killedError}
									onRetryKilledLogs={fetchKilledLogs}
									{expandedKilled}
									onFetchLogs={() => fetchLogs()}
									onRetryLogs={() => fetchLogs(true)}
									onFetchKilled={fetchKilled}
									onToggleKilled={toggleKilled}
									onOpenSqlShell={openSqlShell}
									{sqlShellOpening}
									onCloseTerminalTab={closeTerminalTab}
									onTerminalTitle={setTerminalTitle}
									onTerminalBell={setTerminalBell}
									onTerminalSession={setTerminalSession}
									{podShortName}
								/>
							</section>
						{/if}
					{/each}
				</div>
			{/if}

			{#if activeTab === 'backups'}
				<section in:swap class="db-panel">
					<BackupsTab
						{database}
						{orgSlug}
						{backups}
						{backupsLoading}
						{backupsError}
						onRetryBackups={() => {
							backupsError = null;
							fetchBackups();
						}}
						{creatingBackup}
						{restoringBackupId}
						bind:schedulePreset
						bind:scheduleCustomCron
						{scheduleCron}
						{scheduleLoaded}
						{scheduleSaving}
						maxBackups={MAX_BACKUPS}
						schedulePresets={[...SCHEDULE_PRESETS]}
						onCreateBackup={createBackup}
						onRestoreBackup={restoreBackup}
						onRestoreConfirmed={restoreBackup}
						onSaveSchedule={saveSchedule}
						onRecoveryChanged={() => fetchDatabase(true)}
						{formatBytes}
						{formatDate}
					/>
				</section>
			{:else if activeTab === 'observe'}
				<section in:swap class="db-panel db-stack">
					<DatabaseObserve
						{database}
						bind:view={observeView}
						active={activeTab === 'observe'}
						defaultCpuMilli={orgDefaultCpuMilli}
						defaultMemoryBytes={orgDefaultMemoryBytes}
						maxConnections={settingsLoaded ? Number(paramValue('max_connections')) || null : null}
						stats={queryStats}
						statsError={queryStatsError}
						refreshing={queryStatsRefreshing}
						resetting={queryStatsResetting}
						enabling={queryStatsEnabling}
						bind:querySearch
						onRefresh={() => fetchQueryStats(true)}
						onReset={() => (showResetStatsModal = true)}
						onEnable={enableQueryStats}
					/>
				</section>
			{:else if activeTab === 'security'}
				<section in:swap class="db-panel db-stack">
					{#if database.mode === 'cnpg'}
						<VersionCard
							{database}
							onupgrade={() => {
								fetchDatabase(true);
								gotoTab('backups');
							}}
							onupdated={() => fetchDatabase(true)}
						/>
					{:else}
						<EmptyState title="Security reports need a dedicated database">
							{#snippet icon()}<Icon icon={ShieldCheck} />{/snippet}
						</EmptyState>
					{/if}
				</section>
			{:else if activeTab === 'settings'}
				<section in:swap class="db-panel">
					<SettingsColumns
						>{#snippet rail()}<SettingsRail
								groups={SETTINGS_RAIL}
								activeId={settingsSection}
								label="Database settings"
							/>{/snippet}
						<div class="db-stack">
							{#if settingsSection === 'general'}
								{@render facts(database)}
							{:else if settingsSection === 'resources'}
								{#if database.mode === 'shared'}
									<EmptyState
										title="Resources need a dedicated database"
										description="A shared database runs on capacity Orchard manages."
									>
										{#snippet icon()}<Icon icon={Cpu} />{/snippet}
									</EmptyState>
								{:else}
									<ResourceLimits
										entity={database}
										bind:resourceCpuMilli
										bind:resourceMemoryBytes
										{orgDefaultCpuMilli}
										{orgDefaultMemoryBytes}
										{effectiveCpuLimit}
										{effectiveMemLimit}
										bind:resourcesDirty
										{savingResources}
										onSaveResources={saveResources}
									/>
									{#if database.mode === 'cnpg'}
										<StorageCard
											{database}
											bind:value={storageSizeDraft}
											bind:dirty={storageDirty}
											saving={expandingStorage}
											warning={storageWarning}
											onExpand={expandStorage}
										/>
										<ReplicasCard
											{database}
											bind:replicas={scaleReplicas}
											bind:replicasDirty
											saving={savingReplicas}
											onScale={scaleDatabase}
										/>
									{/if}
								{/if}
							{:else if settingsSection === 'protection'}
								<ProtectionCard
									{database}
									onchanged={(next) => {
										if (!database) return;
										database.deletionProtection = next.deletionProtection;
										database.ddlCheckpoints = next.ddlCheckpoints;
										database.restoreTests = next.restoreTests;
									}}
								/>
							{:else if settingsSection === 'availability'}
								{#if database.mode === 'cnpg'}
									<ReplicationCard {database} resourcesHref={hrefFor('settings', 'resources')} />
								{:else}
									<EmptyState title="High availability needs a dedicated database">
										{#snippet icon()}<Icon icon={Copy} />{/snippet}
									</EmptyState>
								{/if}
							{:else if settingsSection === 'pooler'}
								{#if database.mode === 'cnpg'}
									<PoolerCard
										{database}
										onchanged={(p) => {
											if (database) database.poolerEnabled = p.enabled;
										}}
									/>
								{:else}
									<EmptyState title="The pooler needs a dedicated database">
										{#snippet icon()}<Icon icon={Waypoints} />{/snippet}
									</EmptyState>
								{/if}
							{:else if settingsSection === 'users'}
								{#if database.mode === 'cnpg'}
									<UsersCard {database} />
								{:else}
									<EmptyState title="Users need a dedicated database">
										{#snippet icon()}<Icon icon={UserRound} />{/snippet}
									</EmptyState>
								{/if}
							{:else if settingsSection === 'parameters'}
								<SettingsTab
									{database}
									paramSchema={PARAM_SCHEMA}
									{settingsError}
									{settingsLoaded}
									{settingsSaving}
									{settingsDirty}
									{settingsAdvisories}
									{settingsDrift}
									onFetchSettings={() => {
										settingsLoaded = false;
										fetchSettings();
									}}
									onSaveSettings={saveSettings}
									savedValues={settingsLoadedValues}
									onDiscardSettings={fetchSettings}
									{paramValue}
									{setParam}
								/>
							{:else if settingsSection === 'extensions'}
								<ExtensionsTab
									{database}
									{filteredExtensions}
									{preloadedExts}
									extensionsLoading={!extensionsLoaded && !extensionsError}
									{extensionsError}
									bind:extensionSearch
									{busyExtension}
									onFetchExtensions={fetchExtensions}
									onInstallExtension={installExtension}
									onUninstallExtension={uninstallExtension}
								/>
							{:else if settingsSection === 'network'}
								{@render network(database)}
							{:else if settingsSection === 'notes'}
								<NotesCard
									endpoint={`/apiv1/databases/${database.id}/notes`}
									notes={database.notes ?? null}
									onSaved={(updated) => {
										if (database) database.notes = (updated.notes as string | null) ?? null;
									}}
								/>
							{:else if settingsSection === 'danger'}
								{@render danger(database)}
							{/if}
						</div>
					</SettingsColumns>
				</section>
			{/if}
		{/if}
	{/if}
</PageLayout>

{#if database}
	<Dialog bind:open={connectOpen} title="Connect to {database.name}" size="md">
		<DatabaseConnect
			{database}
			settingsHref={hrefFor('settings', 'network')}
			onnavigate={() => (connectOpen = false)}
			onenablepublic={enablePublic}
			enabling={togglingPublic}
		/>
	</Dialog>
	<RenameModal
		bind:open={renameOpen}
		title="Rename database"
		value={database.name}
		saving={renaming}
		onSave={renameDatabase}
	/>
	{#if ($selectedOrganization?.id ?? database.project?.organization?.id) && (database.projectId ?? database.project?.id)}
		<MoveResourceModal
			bind:open={showMoveModal}
			resourceType="database"
			resourceId={database.id}
			resourceName={database.name}
			organizationId={$selectedOrganization?.id ?? database.project.organization.id}
			currentProjectId={database.projectId ?? database.project.id}
			currentEnvironmentId={database.environmentId ?? null}
			onmoved={(op) => {
				toasts.add({
					color: 'success',
					title:
						op?.status === 'succeeded'
							? `Moved ${database.name} to another project`
							: `Started moving ${database.name} to another project`
				});
				void fetchDatabase(true);
			}}
		/>
	{/if}
{/if}

<ConfirmDialog
	bind:open={showDisablePublicModal}
	title="Turn off public access?"
	description="Clients connecting over the public address are disconnected. Apps in this project keep working."
	confirmLabel="Turn off"
	onconfirm={disablePublic}
	oncancel={resetPublicSwitch}
/>

<ConfirmDialog
	bind:open={showStopModal}
	title="Stop this database?"
	description="Apps using it will lose their connection until you start it again. Your data stays on disk."
	confirmLabel="Stop database"
	onconfirm={() => lifecycleAction('stop')}
	oncancel={() => {}}
/>

<ConfirmDialog
	bind:open={showRestartModal}
	title="Restart this database?"
	description="Instances restart one at a time. Expect a brief interruption while connections fail over."
	confirmLabel="Restart"
	danger={false}
	onconfirm={() => lifecycleAction('restart')}
	oncancel={() => {}}
/>

<ConfirmDialog
	bind:open={showResetStatsModal}
	title="Reset query statistics?"
	description="All recorded query timings and counts start over from zero. This doesn't affect your data or running queries."
	confirmLabel="Reset statistics"
	danger={false}
	onconfirm={resetQueryStats}
	oncancel={() => {}}
/>

{#if showDeleteModal && database}
	<DeleteModal
		databaseName={database.name}
		recoverable={!!database.liveStatus?.lastSuccessfulBackup ||
			backups.some((b) => b.status === 'completed')}
		{deleteCountdownActive}
		{deleteCountdown}
		{deleteProgress}
		onStartDeleteCountdown={startDeleteCountdown}
		onCancelDelete={cancelDelete}
	/>
{/if}

<style>
	.public-address {
		padding-top: var(--space-3);
	}
	.db-overview {
		--section-r: var(--radius-card);
		display: flex;
		flex-direction: column;
		gap: var(--gap-card);
		min-width: 0;
	}
	.db-overview[hidden] {
		display: none;
	}
	.db-overview :global(.db-side > .widget:last-child) {
		flex: 1 1 auto;
	}
	.db-console {
		display: flex;
		flex-direction: column;
		height: 28rem;
		min-width: 0;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		overflow: clip;
	}
	.db-console--alone {
		height: max(26rem, calc(100dvh - 14rem));
	}
	.db-console > :global(*) {
		flex: 1 1 auto;
		min-height: 0;
	}
	.db-panel {
		--section-r: var(--radius-card);
		min-width: 0;
	}
	.db-stack {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		min-width: 0;
	}
</style>
