<script lang="ts">
	import { onMount } from 'svelte';
	import { apiFetch, instanceFeatures, toasts } from '$lib/stores';
	import { Badge, Card, ToggleRow, SettingRow, SettingsList, EmptyState } from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';
	import SettingCommand from '$lib/components/setup/SettingCommand.svelte';
	import type { SettingChange } from '$lib/components/setup/setting-changes';

	let { change = undefined }: { change?: SettingChange } = $props();

	interface State {
		enabled: boolean;
		dbValue: boolean;
		envOverride: boolean | null;
	}

	const SAMPLE: State = { enabled: true, dbValue: true, envOverride: null };

	let state = $state<State | null>(null);
	let failed: string | null = $state(null);
	let saving = $state(false);

	async function load() {
		failed = null;
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/mcp');
			if (!res.ok) throw new Error(`The server answered ${res.status}.`);
			state = await res.json();
		} catch (e) {
			failed = e instanceof Error ? e.message : 'Request failed';
		}
	}

	async function toggle() {
		if (!state || state.envOverride !== null) return;
		saving = true;
		const next = !state.dbValue;
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/mcp', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ enabled: next })
			});
			if (!res.ok) throw new Error("Couldn't save");
			state = await res.json();
			await instanceFeatures.load(true);
			toasts.add({ title: next ? 'MCP on' : 'MCP off', color: 'success' });
		} catch (e) {
			if (state) state = { ...state };
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
		}
	}

	onMount(load);
</script>

<Card
	title="Model Context Protocol"
	description="Lets AI assistants manage apps, databases and networking through the same API the dashboard uses."
>
	<DataPane data={state} sample={SAMPLE} error={failed} label="Loading the MCP setting">
		{#snippet children(state)}
			<SettingsList>
				{#if state.envOverride !== null}
					<SettingRow label="Accept MCP connections">
						{#snippet hint()}
							Pinned to <code>{state?.envOverride ? 'on' : 'off'}</code> by the
							<code>MCP_ENABLED</code> environment variable, which the chart sets when
							<code>mcp.enabled</code> is false. MCP stays off until you turn it back on.
						{/snippet}
						<Badge>env override</Badge>
					</SettingRow>
					{#if change && state.envOverride === false}
						<div>
							<SettingCommand {change} />
						</div>
					{/if}
				{:else}
					<ToggleRow
						checked={state.dbValue}
						label="Accept MCP connections"
						hint="Off refuses every request to the MCP server and hides the setup instructions."
						disabled={saving}
						onchange={toggle}
					/>
				{/if}
			</SettingsList>
		{/snippet}
		{#snippet errorMessage()}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load the MCP setting"
				description={failed ?? undefined}
				onretry={load}
			/>
		{/snippet}
	</DataPane>
</Card>
