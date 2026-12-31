<script lang="ts">
	import { safeHttpUrl } from '$lib/utils/html';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { ArrowUpRight, CircleArrowUp, ShieldCheck } from '@lucide/svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import {
		Alert,
		Button,
		Card,
		ConfirmDialog,
		EmptyState,
		Skeleton,
		Table,
		type TableColumn,
		SeverityMeter,
		SectionTitle,
		SettingsList,
		RelativeTime,
		ActionRow,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { formatRelativeTime } from '$lib/utils/format';
	import UpgradeSheet from './UpgradeSheet.svelte';
	import { monthYear, severityOf, upgradeMajors } from './versions';
	import type { DatabaseDetail, DatabaseOperation, DatabaseSecurity, Vulnerability } from './types';

	let {
		database,
		onupgrade,
		onupdated = undefined
	}: {
		database: DatabaseDetail;
		onupgrade: (op: DatabaseOperation) => void;
		onupdated?: () => void;
	} = $props();

	let security = $state<DatabaseSecurity | null>(null);
	let failed = $state(false);
	let sheetOpen = $state(false);
	let confirmMinor = $state(false);
	let updating = $state(false);

	const orgSettingsHref = $derived(`/${$page.params.orgSlug}/settings?tab=database`);

	async function load() {
		if (!database.id) return;
		failed = false;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/security`);
			if (!res.ok) throw new Error();
			security = await res.json();
		} catch {
			failed = true;
		}
	}

	onMount(load);

	const sample = $derived<DatabaseSecurity>({
		running: null,
		major: database.pgMajor ?? 17,
		minor: null,
		latestMinor: null,
		supported: true,
		eolDate: '2099-11-01',
		endOfLifeSoon: false,
		vulnerabilities: [],
		highestScore: null,
		action: 'none',
		image: null,
		minorUpdate: null,
		autoUpdate: { enabled: true, organization: true, instance: true },
		upgrades: [],
		advisoriesFetchedAt: null
	});
	const facts = $derived(security ?? sample);

	const upgrading = $derived(database.status === 'upgrading');
	const newest = $derived(upgradeMajors(facts).at(-1) ?? null);
	const busy = $derived(upgrading || database.status !== 'ready');

	const autoLine = $derived.by(() => {
		const a = facts.autoUpdate;
		if (!a) return '';
		if (!a.instance) return 'Turned off for this whole instance by its operator.';
		if (a.enabled)
			return 'On for this organization. Orchard applies them a few at a time each morning (UTC).';
		return 'Off for this organization. Nothing changes until someone updates it here, or an org admin turns them on.';
	});

	async function applyMinor() {
		confirmMinor = false;
		if (!security?.minorUpdate) return;
		updating = true;
		try {
			const res = await apiFetch(`/apiv1/databases/${database.id}/minor-update`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'Idempotency-Key': crypto.randomUUID()
				},
				body: '{}'
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body.message || "Couldn't start the update");
			toasts.add({
				title: `Updating ${database.name} to Postgres ${body.to ?? security.minorUpdate.to}`,
				description: 'Instances restart one at a time, replicas first.',
				color: 'success'
			});
			onupdated?.();
			await load();
		} catch (e) {
			toasts.add({
				title: "Couldn't update",
				description: e instanceof Error ? e.message : "Couldn't start the update",
				color: 'error'
			});
		} finally {
			updating = false;
		}
	}
	const ended = $derived(
		facts.supported === false || (!!facts.eolDate && Date.parse(facts.eolDate) < Date.now())
	);

	const supportLine = $derived.by(() => {
		if (ended)
			return facts.eolDate
				? `No security fixes since ${monthYear(facts.eolDate)}`
				: 'No longer supported';
		if (facts.eolDate) return `Supported until ${monthYear(facts.eolDate)}`;
		return facts.supported ? 'Supported' : 'Support unknown';
	});

	const fixedByMinor = $derived(
		facts.minorUpdate ? facts.vulnerabilities.filter((v) => !!v.fixedInVersion).length : 0
	);

	const sorted = $derived(
		[...facts.vulnerabilities].sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
	);

	const columns: TableColumn<Vulnerability>[] = [
		{
			id: 'severity',
			label: 'Severity',
			width: '9rem',
			sortable: true,
			sortValue: (v) => v.score ?? -1
		},
		{ id: 'cve', label: 'Vulnerability', width: 'minmax(0, 1fr)', sortable: true },
		{ id: 'component', label: 'Component', width: 'minmax(7rem, 0.3fr)', sortable: true },
		{
			id: 'fix',
			label: 'Fixed in',
			width: 'minmax(6rem, 0.25fr)',
			sortable: true,
			sortValue: (v) => v.fixedInVersion ?? 'zzz'
		}
	];

	function started(op: DatabaseOperation) {
		toasts.add({
			title: `Upgrading ${database.name}`,
			description: 'Follow it in Backups. It is offline only during the upgrade step.',
			color: 'success'
		});
		onupgrade(op);
	}
</script>

{#snippet details(security: DatabaseSecurity)}
	<div class="body">
		{#if ended}
			<Alert tone="error" title={`Postgres ${security.major} no longer gets security fixes`}>
				{newest
					? `Upgrade to Postgres ${newest} to keep getting them.`
					: 'Move the data to a database on a supported version.'}
			</Alert>
		{:else if security.endOfLifeSoon}
			<Alert
				tone="warning"
				title={`Postgres ${security.major} support ends ${monthYear(security.eolDate)}`}
			>
				{newest ? `Upgrade to Postgres ${newest} before then.` : 'Plan a move before then.'}
			</Alert>
		{/if}
		<SettingsList>
			<ActionRow label={`Postgres ${security.running ?? security.major}`} hint={supportLine}>
				{#if newest}
					<Button
						size="sm"
						icon={CircleArrowUp}
						disabled={upgrading}
						onclick={() => (sheetOpen = true)}
					>
						{upgrading ? 'Upgrading' : `Upgrade to Postgres ${newest}`}
					</Button>
				{:else}
					<span></span>
				{/if}
			</ActionRow>
			{#if security.minorUpdate}
				<ActionRow
					label={`Postgres ${security.minorUpdate.to} is available`}
					hint={security.minorUpdate.blocked
						? security.minorUpdate.blocked
						: fixedByMinor
							? `Fixes ${fixedByMinor === security.vulnerabilities.length ? 'every vulnerability' : `${fixedByMinor} of the vulnerabilities`} below. Instances restart one at a time, replicas first.`
							: 'Bug and security fixes only. Instances restart one at a time, replicas first.'}
				>
					{#if security.minorUpdate.blocked}
						<span></span>
					{:else}
						<Button
							size="sm"
							variant={newest ? 'secondary' : 'primary'}
							icon={CircleArrowUp}
							disabled={busy || updating}
							loading={updating}
							onclick={() => (confirmMinor = true)}
						>
							Update to {security.minorUpdate.to}
						</Button>
					{/if}
				</ActionRow>
			{/if}
			<ActionRow label="Automatic minor updates" hint={autoLine}>
				{#if !security.autoUpdate?.enabled && security.autoUpdate?.instance}
					<Button size="sm" variant="ghost" href={orgSettingsHref}>Organization settings</Button>
				{:else}
					<span></span>
				{/if}
			</ActionRow>
			{#if sorted.length === 0}
				<ActionRow
					label="No known vulnerabilities"
					hint={security.advisoriesFetchedAt
						? `Checked against postgresql.org ${formatRelativeTime(new Date(security.advisoriesFetchedAt))}`
						: 'Checked against postgresql.org'}
				>
					<span class="clear"><Icon icon={ShieldCheck} text="body" /></span>
				</ActionRow>
			{/if}
		</SettingsList>
	</div>
{/snippet}

<Card title="Version and security">
	{#if failed && !security}
		<EmptyState kind="error" size="sm" title="Couldn't load version details" onretry={load} />
	{:else if !security}
		<span class="sr-only" role="status">Loading version details</span>
		<Skeleton>{@render details(sample)}</Skeleton>
	{:else}
		{@render details(security)}
	{/if}
</Card>

{#if security && sorted.length > 0}
	<section class="vulns" aria-label="Known vulnerabilities">
		<SectionTitle title="Known vulnerabilities" size="md" count={sorted.length}>
			{#snippet actions()}
				{#if security?.advisoriesFetchedAt}
					<span class="checked"
						>From postgresql.org, checked <RelativeTime date={security.advisoriesFetchedAt} /></span
					>
				{/if}
			{/snippet}
		</SectionTitle>
		<Table {columns} rows={sorted} rowKey={(v) => v.cve} label="Known vulnerabilities">
			{#snippet cell(v, col)}
				{#if col.id === 'severity'}
					<span class="sev">
						<SeverityMeter severity={severityOf(v.score)} label />
						{#if v.score != null}<span class="score">{v.score.toFixed(1)}</span>{/if}
					</span>
				{:else if col.id === 'cve'}
					<div class="ident">
						<a class="cve" href={safeHttpUrl(v.url)} target="_blank" rel="noopener noreferrer"
							>{v.cve}<Icon icon={ArrowUpRight} text="micro" /></a
						>
						<span class="desc" {@attach tip(() => v.description)}>{v.description}</span>
					</div>
				{:else if col.id === 'component'}
					<span class="muted">{v.component}</span>
				{:else if v.fixedInVersion}
					<span class="version">{v.fixedInVersion}</span>
				{:else}
					<span class="nofix">Upgrade to fix</span>
				{/if}
			{/snippet}
		</Table>
	</section>
{/if}

{#if security && newest}
	<UpgradeSheet bind:open={sheetOpen} {database} {security} onstarted={started} />
{/if}

{#if security?.minorUpdate && !security.minorUpdate.blocked}
	<ConfirmDialog
		bind:open={confirmMinor}
		title={`Update ${database.name} to Postgres ${security.minorUpdate.to}?`}
		description={database.replicas && database.replicas > 1
			? 'CNPG restarts the replicas first, then switches over to one and restarts the old primary. Connections drop briefly during the switchover.'
			: 'The database restarts once on the new release. Connections drop for the few seconds it takes to come back.'}
		confirmLabel="Update"
		danger={false}
		onconfirm={applyMinor}
		oncancel={() => (confirmMinor = false)}
	/>
{/if}

<style>
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
	.vulns {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		min-width: 0;
		margin-top: var(--space-2);
	}
	.clear {
		display: inline-flex;
		color: var(--status-success);
	}
	.checked {
		font-size: var(--text-caption);
		color: var(--text-faint);
	}
	.sev {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
	}
	.score {
		font-size: var(--text-caption);
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
	}
	.ident {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
		min-width: 0;
		padding-block: var(--space-3);
	}
	.cve {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		width: fit-content;
		color: var(--text-default);
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-callout);
		text-decoration: none;
	}
	@media (hover: hover) and (pointer: fine) {
		.cve:hover {
			text-decoration: underline;
			text-underline-offset: 0.2em;
		}
	}
	.cve :global(svg) {
		color: var(--text-faint);
	}
	.desc {
		display: -webkit-box;
		overflow: hidden;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--text-muted);
	}
	.muted {
		font-size: var(--text-callout);
		color: var(--text-muted);
	}
	.version {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-callout);
		color: var(--text-default);
	}
	.nofix {
		font-size: var(--text-callout);
		color: var(--status-warning);
	}
</style>
