<script lang="ts">
	import { onMount } from 'svelte';
	import { apiFetch, instanceFeatures, toasts } from '$lib/stores';
	import { Alert, Badge, Button, Card, Radio, EmptyState } from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';

	type Routing = 'all' | 'per_app' | 'off' | 'flag';

	interface State {
		value: Routing;
		dbValue: Routing | null;
		fallback: Routing;
		available: boolean;
		flagConfigured?: boolean;
	}

	const DOCS_URL = 'https://docs.orchard.hackclub.com/operate/fast-builder/';

	const ORDER: Routing[] = ['all', 'per_app', 'off', 'flag'];

	const COPY: Record<Routing, { label: string; description: string; saved: string }> = {
		all: {
			label: 'All builds',
			description:
				"Every app uses the fast builder unless it's switched off in the app's settings.",
			saved: 'Every app uses the fast builder'
		},
		per_app: {
			label: 'Only apps that opt in',
			description:
				'Apps use the standard builder unless the fast builder is turned on in their settings.',
			saved: 'Only apps that opt in use the fast builder'
		},
		off: {
			label: 'Off',
			description:
				'Every build uses the standard builder, even apps that turned the fast builder on.',
			saved: 'Fast builder off'
		},
		flag: {
			label: 'PostHog flag',
			description: 'Auto follows the firecracker-builder feature flag.',
			saved: 'Fast builder follows the feature flag'
		}
	};

	const SAMPLE: State = { value: 'all', dbValue: null, fallback: 'all', available: true };

	let state = $state<State | null>(null);
	let failed: string | null = $state(null);
	let saving = $state(false);
	let picked = $state<string>('all');

	const options = $derived(
		ORDER.filter(
			(r) => r !== 'flag' || state?.value === 'flag' || state?.flagConfigured === true
		).map((r) => ({
			value: r,
			label: COPY[r].label,
			description: COPY[r].description,
			disabled: saving
		}))
	);

	async function load() {
		failed = null;
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/fast-builder');
			if (!res.ok) throw new Error(`The server answered ${res.status}.`);
			state = await res.json();
			picked = state?.value ?? 'flag';
		} catch (e) {
			failed = e instanceof Error ? e.message : 'Request failed';
		}
	}

	async function save(next: Routing | null) {
		if (!state) return;
		saving = true;
		try {
			const res = await apiFetch('/apiv1/admin/instance-settings/fast-builder', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ value: next })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body?.message || "Couldn't save");
			state = body;
			picked = body.value;
			await instanceFeatures.load(true);
			toasts.add({ title: COPY[body.value as Routing].saved, color: 'success' });
		} catch (e) {
			picked = state.value;
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
		}
	}

	function choose(next: string) {
		if (!state || next === state.value) return;
		void save(next as Routing);
	}

	onMount(load);
</script>

<Card title="Fast builder" description="Choose which apps build with the fast builder.">
	<DataPane data={state} sample={SAMPLE} error={failed} label="Loading the fast builder setting">
		{#snippet children(state)}
			<div class="body">
				{#if !state.available}
					<Alert tone="info" title="Fast builder hosts aren't running">
						Every build uses the standard builder until they are. Run
						<code>orchardctl fast-builder enable</code> on the server to start them.
						{#snippet actions()}
							<Button
								size="sm"
								variant="ghost"
								href={DOCS_URL}
								target="_blank"
								rel="noopener noreferrer"
							>
								Read the guide
							</Button>
						{/snippet}
					</Alert>
				{/if}
				<Radio
					label="Fast builder routing"
					variant="cards"
					columns={options.length === 4 ? 2 : 3}
					{options}
					bind:value={picked}
					onchange={choose}
				>
					{#snippet extra(opt)}
						{#if opt.value === state?.fallback}
							<Badge>Default</Badge>
						{/if}
					{/snippet}
				</Radio>
				{#if state.dbValue !== null}
					<div class="reset">
						<Button size="sm" variant="ghost" disabled={saving} onclick={() => save(null)}>
							Use the default
						</Button>
					</div>
				{/if}
			</div>
		{/snippet}
		{#snippet errorMessage()}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load the fast builder setting"
				description={failed ?? undefined}
				onretry={load}
			/>
		{/snippet}
	</DataPane>
</Card>

<style>
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}

	.reset {
		display: flex;
		justify-content: flex-end;
	}
</style>
