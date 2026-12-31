<script lang="ts">
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { onMount } from 'svelte';
	import { apiFetch, instanceFeatures, toasts } from '$lib/stores';
	import {
		Alert,
		Badge,
		Button,
		Card,
		Dialog,
		Field,
		Input,
		ToggleRow,
		FieldGrid,
		SettingRow,
		SettingsList,
		EmptyState
	} from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';
	import {
		formatCpu,
		formatMemory,
		parseCpu,
		parseMemory
	} from '$lib/components/ResourcePicker.svelte';
	import SettingCommand from '$lib/components/setup/SettingCommand.svelte';
	import type { SettingChange } from '$lib/components/setup/setting-changes';

	let { change = undefined }: { change?: SettingChange } = $props();

	const MIB = 1024 ** 2;
	const MIN_MEMORY_BYTES = 64 * MIB;
	const MIN_CPU_MILLI = 50;
	const DISMISSED_KEY = 'orchard:resource-limits-notice-dismissed';

	type Mode = 'on' | 'off';
	type Org = {
		id: string;
		name: string;
		defaultPodCpuMilli: number | null;
		defaultPodMemoryBytes: number | null;
	};
	interface State {
		value: Mode;
		dbValue: Mode | null;
		envOverride: Mode | null;
		affected: { apps: number; databases: number };
		stale: { apps: number; databases: number } | null;
		fallback: Record<'app' | 'database', { cpuMilli: number; memoryBytes: number }>;
		organizations: Org[];
	}
	type Draft = { memory: string; cpu: string };

	const SAMPLE: State = {
		value: 'on',
		dbValue: 'on',
		envOverride: null,
		affected: { apps: 0, databases: 0 },
		stale: { apps: 0, databases: 0 },
		fallback: {
			app: { cpuMilli: 1000, memoryBytes: 512 * MIB },
			database: { cpuMilli: 1000, memoryBytes: 1024 * MIB }
		},
		organizations: []
	};

	let state = $state<State | null>(null);
	let failed: string | null = $state(null);
	let saving = $state(false);
	let dialog = $state<Mode | null>(null);
	let drafts = $state<Record<string, Draft>>({});
	let attempted = $state(false);
	let dismissed = $state<string | null>(null);
	let toggled = $state(true);

	$effect(() => {
		if (state && dialog === null) toggled = state.value === 'on';
	});

	const memoryBytes = (draft: Draft) => (draft.memory.trim() ? parseMemory(draft.memory) : null);
	const cpuMilli = (draft: Draft) => (draft.cpu.trim() ? parseCpu(draft.cpu) : null);

	function memoryError(draft: Draft | undefined): string | null {
		if (!draft || !draft.memory.trim()) return null;
		const bytes = parseMemory(draft.memory);
		return bytes !== null && bytes >= MIN_MEMORY_BYTES
			? null
			: 'Enter at least 64 MB, for example 512 MB.';
	}

	function cpuError(draft: Draft | undefined): string | null {
		if (!draft || !draft.cpu.trim()) return null;
		const milli = parseCpu(draft.cpu);
		return milli !== null && milli >= MIN_CPU_MILLI
			? null
			: 'Enter at least 0.05 CPU, for example 0.5.';
	}

	const invalid = $derived(
		Object.values(drafts).some((draft) => memoryError(draft) || cpuError(draft))
	);

	function plural(count: number, one: string, many: string) {
		return `${count} ${count === 1 ? one : many}`;
	}

	function workloads(counts: { apps: number; databases: number }) {
		const parts = [];
		if (counts.apps > 0) parts.push(plural(counts.apps, 'app', 'apps'));
		if (counts.databases > 0) parts.push(plural(counts.databases, 'database', 'databases'));
		return parts.join(' and ');
	}

	const fallbackHint = $derived(
		state
			? `Blank uses ${formatMemory(state.fallback.app.memoryBytes)} and ${formatCpu(state.fallback.app.cpuMilli)} for apps, and ${formatMemory(state.fallback.database.memoryBytes)} and ${formatCpu(state.fallback.database.cpuMilli)} for databases. A database never gets less than 512 MB.`
			: ''
	);

	const affectedText = $derived(state ? workloads(state.affected) : '');

	const notice = $derived.by(() => {
		if (!state || dismissed === state.value) return null;
		const running = state.value === 'off' ? 'with limits' : 'without limits';
		const result = state.value === 'off' ? 'remove the limits' : 'apply the limits';
		if (state.stale === null) {
			return `Apps and databases that haven't restarted since this change still run with the old setting. Restart them to ${result}.`;
		}
		const list = workloads(state.stale);
		if (!list) return null;
		const verb = state.stale.apps + state.stale.databases === 1 ? 'is' : 'are';
		return `${list} ${verb} still running ${running}. Restart them to ${result}.`;
	});

	async function load() {
		failed = null;
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/resource-limits');
			if (!res.ok) throw new Error(`The server answered ${res.status}.`);
			state = await res.json();
		} catch (e) {
			failed = e instanceof Error ? e.message : 'Request failed';
		}
	}

	function openDialog(next: Mode) {
		if (!state || state.envOverride !== null) return;
		attempted = false;
		if (next === 'on') {
			drafts = Object.fromEntries(
				state.organizations.map((org) => [
					org.id,
					{
						memory: org.defaultPodMemoryBytes ? formatMemory(org.defaultPodMemoryBytes) : '',
						cpu: org.defaultPodCpuMilli ? String(org.defaultPodCpuMilli / 1000) : ''
					}
				])
			);
		}
		dialog = next;
	}

	async function saveDefaults() {
		if (!state) return;
		for (const org of state.organizations) {
			const draft = drafts[org.id];
			if (!draft) continue;
			const memory = memoryBytes(draft);
			const cpu = cpuMilli(draft);
			if (memory === org.defaultPodMemoryBytes && cpu === org.defaultPodCpuMilli) continue;
			const res = await apiFetch(`/apiv1/admin/organizations/${org.id}/quota`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ defaultPodMemoryBytes: memory, defaultPodCpuMilli: cpu })
			});
			if (!res.ok) {
				const body = await res.json().catch(() => ({}));
				throw new Error(body?.message || `Couldn't save the defaults for ${org.name}`);
			}
		}
	}

	async function confirm() {
		if (!dialog || saving) return;
		attempted = true;
		if (dialog === 'on' && invalid) return;
		const next = dialog;
		saving = true;
		try {
			if (next === 'on') await saveDefaults();
			const res = await apiFetch('/apiv1/admin/instance-settings/resource-limits', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ value: next })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body?.message || "Couldn't save");
			state = body;
			dismissed = null;
			localStorage.removeItem(DISMISSED_KEY);
			dialog = null;
			await instanceFeatures.load(true);
			toasts.add({
				title: next === 'on' ? 'Resource limits on' : 'Resource limits off',
				color: 'success'
			});
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
		}
	}

	function dismiss() {
		if (!state) return;
		dismissed = state.value;
		localStorage.setItem(DISMISSED_KEY, state.value);
	}

	onMount(() => {
		dismissed = localStorage.getItem(DISMISSED_KEY);
		void load();
	});

	const moves = rowMotion();
</script>

<Card
	title="Resource limits"
	description="Choose whether apps and databases are held to a limit on this server."
>
	<DataPane data={state} sample={SAMPLE} error={failed} label="Loading resource limits">
		{#snippet children(state)}
			<div class="body">
				<SettingsList>
					{#if state.envOverride !== null}
						<SettingRow label="Limit apps and databases">
							{#snippet hint()}
								Pinned to <code>{state?.envOverride}</code> by the
								<code>INSTANCE_RESOURCE_LIMITS</code> environment variable.
							{/snippet}
							<Badge>env override</Badge>
						</SettingRow>
						{#if change}
							<div>
								<SettingCommand {change} />
							</div>
						{/if}
					{:else}
						<ToggleRow
							bind:checked={toggled}
							label="Limit apps and databases"
							hint={state.value === 'on'
								? 'Apps and databases get their own limits or the organization default.'
								: "Apps and databases can use all of this server's resources."}
							disabled={saving}
							onchange={() => openDialog(state?.value === 'on' ? 'off' : 'on')}
						/>
					{/if}
				</SettingsList>
				{#if notice}
					<Alert tone="info" title="Restart to apply">
						{notice}
						{#snippet actions()}
							<Button size="sm" variant="ghost" onclick={dismiss}>Dismiss</Button>
						{/snippet}
					</Alert>
				{/if}
			</div>
		{/snippet}
		{#snippet errorMessage()}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load resource limits"
				description={failed ?? undefined}
				onretry={load}
			/>
		{/snippet}
	</DataPane>
</Card>

{#if state}
	<Dialog
		bind:open={
			() => dialog === 'off',
			(v) => {
				if (!v && dialog === 'off') dialog = null;
			}
		}
		title="Turn off resource limits?"
	>
		<p class="copy">
			Existing apps and databases keep their current limits until they restart, then run without
			limits. To apply it now, restart them.
		</p>
		<p class="copy">One app can use up the whole server while limits are off.</p>
		{#snippet footer()}
			<Button variant="ghost" disabled={saving} onclick={() => (dialog = null)}>Cancel</Button>
			<Button variant="primary" loading={saving} onclick={confirm}>Turn off limits</Button>
		{/snippet}
	</Dialog>

	<Dialog
		bind:open={
			() => dialog === 'on',
			(v) => {
				if (!v && dialog === 'on') dialog = null;
			}
		}
		title="Turn on resource limits?"
		size="lg"
	>
		<div class="on">
			<Alert tone="warning" title="Apps may be killed for using too much memory">
				Every app and database without its own limits gets the organization default at its next
				restart. If its organization or project has a cap, a pod that the cluster replaces before
				then gets the default at that point. Apps using more than that may be killed for memory.
				Nothing restarts now.
				{#if affectedText}
					This affects {affectedText}.
				{/if}
			</Alert>

			<p class="hint">{fallbackHint}</p>

			<div class="orgs" {@attach moves.reflow}>
				{#each state.organizations as org (org.id)}
					<div in:moves.arrive out:moves.depart class="org">
						{#if state.organizations.length > 1}
							<p class="org-name">{org.name}</p>
						{/if}
						<FieldGrid>
							<Field
								label="Default memory limit"
								for="limit-memory-{org.id}"
								error={attempted ? memoryError(drafts[org.id]) : null}
							>
								<Input
									id="limit-memory-{org.id}"
									placeholder={formatMemory(state.fallback.app.memoryBytes)}
									bind:value={drafts[org.id].memory}
								/>
							</Field>
							<Field
								label="Default CPU limit"
								for="limit-cpu-{org.id}"
								error={attempted ? cpuError(drafts[org.id]) : null}
							>
								<Input
									id="limit-cpu-{org.id}"
									placeholder={String(state.fallback.app.cpuMilli / 1000)}
									bind:value={drafts[org.id].cpu}
								/>
							</Field>
						</FieldGrid>
					</div>
				{/each}
			</div>
		</div>
		{#snippet footer()}
			<Button variant="ghost" disabled={saving} onclick={() => (dialog = null)}>Cancel</Button>
			<Button variant="primary" loading={saving} onclick={confirm}>Turn on limits</Button>
		{/snippet}
	</Dialog>
{/if}

<style>
	.body,
	.on {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
	.copy {
		font-size: var(--text-body);
		color: var(--text-default);
	}
	.copy + .copy {
		margin-top: var(--space-2);
		color: var(--text-muted);
	}
	.hint {
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--text-muted);
	}
	.orgs {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		max-height: 22rem;
		overflow-y: auto;
	}
	.org-name {
		margin-bottom: var(--space-2);
		font-size: var(--text-body);
		font-weight: var(--weight-medium);
		color: var(--text-default);
	}
</style>
