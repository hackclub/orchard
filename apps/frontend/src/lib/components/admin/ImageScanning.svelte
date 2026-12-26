<script lang="ts">
	import { onMount } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { Badge, Card, Radio } from '@orchardlabs/ui';
	import { SettingRow, SettingsList } from '$lib/components/ui';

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

	let state = $state<State | null>(null);
	let saving = $state(false);
	let picked = $state<string>('off');

	const options = $derived(
		(state?.options ?? []).map((o) => ({
			value: o.value,
			label: COPY[o.value].label,
			description: o.available
				? COPY[o.value].description
				: (o.reason ?? COPY[o.value].description),
			disabled: !o.available || saving
		}))
	);

	async function load() {
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/image-scanning');
			if (!res.ok) return;
			state = await res.json();
			picked = state?.value ?? 'off';
		} catch {
			state = null;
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

{#if state}
	<Card
		title="Image scanning"
		description="Checks each app's image for known vulnerabilities and shows them on its Security tab."
	>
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
	</Card>
{/if}
