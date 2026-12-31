<script lang="ts">
	import { onMount } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { Badge, Card, Radio, SettingRow, SettingsList, EmptyState } from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';

	type Scanner = 'off' | 'harbor' | 'trivy';

	interface State {
		value: Scanner;
		dbValue: Scanner | null;
		defaultValue?: Scanner;
		envOverride: Scanner | null;
		options: { value: Scanner; available: boolean; reason: string | null }[];
	}

	const COPY: Record<Scanner, { label: string; description: string }> = {
		off: { label: 'Off', description: 'No image is scanned. Configuration checks still run.' },
		harbor: {
			label: 'Harbor',
			description: "Read results from Harbor's own scanner. Covers images Orchard builds."
		},
		trivy: {
			label: 'Orchard scanner',
			description: 'Scan with the bundled Trivy server. Covers built and external images.'
		}
	};

	const SAMPLE: State = {
		value: 'off',
		dbValue: 'off',
		envOverride: null,
		options: [
			{ value: 'off', available: true, reason: null },
			{ value: 'harbor', available: true, reason: null },
			{ value: 'trivy', available: true, reason: null }
		]
	};

	let state = $state<State | null>(null);
	let failed: string | null = $state(null);
	let saving = $state(false);
	let picked = $state<string>('off');

	const options = $derived(
		(state ?? SAMPLE).options.map((o) => ({
			value: o.value,
			label: COPY[o.value].label,
			description: o.available
				? COPY[o.value].description
				: (o.reason ?? COPY[o.value].description),
			disabled: !o.available || saving
		}))
	);

	async function load() {
		failed = null;
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/image-scanning');
			if (!res.ok) throw new Error(`The server answered ${res.status}.`);
			state = await res.json();
			picked = state?.value ?? 'off';
		} catch (e) {
			failed = e instanceof Error ? e.message : 'Request failed';
		}
	}

	async function choose(next: string) {
		if (!state || state.envOverride !== null || next === state.dbValue) return;
		if (state.dbValue === null && next === state.value) return;
		saving = true;
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/image-scanning', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ value: next })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body?.message || "Couldn't save");
			state = body;
			picked = body.value;
			toasts.add({
				title:
					next === 'off' ? 'Image scanning off' : `Scanning with ${COPY[next as Scanner].label}`,
				color: 'success'
			});
		} catch (e) {
			picked = state.value;
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
		}
	}

	onMount(load);
</script>

<Card
	title="Image scanning"
	description="Checks each app's image for known vulnerabilities and shows them on its Security tab."
>
	<DataPane data={state} sample={SAMPLE} error={failed} label="Loading image scanning">
		{#snippet children(state)}
			{#if state.envOverride !== null}
				<SettingsList>
					<SettingRow label="Scanner">
						{#snippet hint()}
							Pinned to <code>{state?.envOverride}</code> by the <code>IMAGE_SCANNER</code> environment
							variable. Unset it to choose here.
						{/snippet}
						<Badge>env override</Badge>
					</SettingRow>
				</SettingsList>
			{:else}
				<Radio
					label="Scanner"
					variant="cards"
					columns={3}
					{options}
					bind:value={picked}
					onchange={choose}
				/>
			{/if}
		{/snippet}
		{#snippet errorMessage()}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load image scanning"
				description={failed ?? undefined}
				onretry={load}
			/>
		{/snippet}
	</DataPane>
</Card>
