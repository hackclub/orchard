<script lang="ts">
	import { onMount } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { Card, ToggleRow, EmptyState } from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';

	interface Setting {
		enabled: boolean;
		dbValue: boolean;
		envOverride: boolean | null;
	}

	const HINT = 'Users can assign workloads to any user-selectable pool. Off, only superadmins can.';

	const SAMPLE: Setting = { enabled: true, dbValue: true, envOverride: null };

	let setting = $state<Setting | null>(null);
	let failed = $state<string | null>(null);
	let saving = false;

	async function load() {
		failed = null;
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/userspace-scheduling');
			if (!res.ok) throw new Error(`The server answered ${res.status}.`);
			setting = await res.json();
		} catch (e) {
			failed = e instanceof Error ? e.message : 'Request failed';
		}
	}

	async function apply(next: boolean) {
		if (!setting || setting.envOverride !== null || saving) return;
		const previous = setting;
		saving = true;
		setting = { ...setting, dbValue: next };
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/userspace-scheduling', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ enabled: next })
			});
			if (!res.ok) throw new Error("Couldn't save");
			setting = await res.json();
			toasts.add({
				title: next ? 'Userspace scheduling on' : 'Userspace scheduling off',
				color: 'success'
			});
		} catch (e) {
			setting = previous;
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
		}
	}

	onMount(load);
</script>

<Card title="Userspace scheduling">
	<DataPane data={setting} sample={SAMPLE} error={failed} label="Loading userspace scheduling">
		{#snippet children(shown)}
			{#if shown.envOverride !== null}
				<ToggleRow
					checked={shown.envOverride}
					label="Let users pick a node pool"
					hint="Pinned by USERSPACE_NODE_SCHEDULING. Unset it to control this here."
					disabled
				/>
			{:else}
				<ToggleRow
					bind:checked={() => shown.dbValue, (v) => void apply(v)}
					label="Let users pick a node pool"
					hint={HINT}
				/>
			{/if}
		{/snippet}
		{#snippet errorMessage()}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load this setting"
				description={failed ?? undefined}
				onretry={load}
			/>
		{/snippet}
	</DataPane>
</Card>
