<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { onMount } from 'svelte';
	import { apiFetch, instanceFeatures, toasts } from '$lib/stores';
	import {
		Badge,
		Button,
		Card,
		Input,
		ToggleRow,
		FormActions,
		SettingRow,
		SettingsList,
		EmptyState
	} from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';

	interface Toggle {
		enabled: boolean;
		dbValue: boolean;
		envOverride: boolean | null;
	}

	interface Range {
		min: number;
		max: number;
	}

	interface State {
		keep: Toggle;
		choice: Toggle;
		clientIp: Toggle;
		range: {
			value: Range;
			dbValue: Range | null;
			envOverride: Range | null;
			pinned: boolean;
			default: Range;
		};
	}

	const url = '/apiv1/admin/instance-settings/public-ports';

	const ON: Toggle = { enabled: true, dbValue: true, envOverride: null };
	const RANGE: Range = { min: 30000, max: 32767 };
	const SAMPLE: State = {
		keep: ON,
		choice: ON,
		clientIp: ON,
		range: { value: RANGE, dbValue: null, envOverride: null, pinned: false, default: RANGE }
	};

	let state = $state<State | null>(null);
	let failed: string | null = $state(null);
	let saving = $state(false);
	let minText = $state(String(RANGE.min));
	let maxText = $state(String(RANGE.max));

	function seed(next: State) {
		state = next;
		minText = String(next.range.value.min);
		maxText = String(next.range.value.max);
	}

	function parsePort(text: string): number | null {
		const trimmed = text.trim();
		if (!/^\d+$/.test(trimmed)) return null;
		const n = Number(trimmed);
		return n >= 1 && n <= 65535 ? n : null;
	}

	const loaded = $derived(state !== null);

	const rangeError = $derived.by(() => {
		const min = parsePort(minText);
		const max = parsePort(maxText);
		if (min === null || max === null) return 'Use whole numbers from 1 to 65535.';
		if (min > max) return 'The first port has to be lower than the second.';
		return null;
	});

	const dirty = $derived(
		!!state &&
			(minText.trim() !== String(state.range.value.min) ||
				maxText.trim() !== String(state.range.value.max))
	);

	const outsideDefault = $derived.by(() => {
		if (!state) return false;
		const min = parsePort(minText) ?? state.range.value.min;
		const max = parsePort(maxText) ?? state.range.value.max;
		return min < state.range.default.min || max > state.range.default.max;
	});

	async function load() {
		failed = null;
		try {
			const res = await apiFetch(url);
			if (!res.ok) throw new Error(`The server answered ${res.status}.`);
			seed(await res.json());
		} catch (e) {
			failed = e instanceof Error ? e.message : 'Request failed';
		}
	}

	async function patch(body: Record<string, unknown>, title: string) {
		saving = true;
		try {
			const res = await apiFetch(url, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});
			if (!res.ok) {
				const data = await res.json().catch(() => ({}));
				throw new Error(data?.message || "Couldn't save");
			}
			seed(await res.json());
			instanceFeatures.load(true).catch(() => undefined);
			toasts.add({ title, color: 'success' });
		} catch (e) {
			if (state) state = { ...state };
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
		}
	}

	function toggleKeep() {
		if (!state || state.keep.envOverride !== null) return;
		const next = !state.keep.dbValue;
		patch({ keep: next }, next ? 'Ports keep their numbers' : 'Ports get a new number each time');
	}

	function toggleChoice() {
		if (!state || state.choice.envOverride !== null) return;
		const next = !state.choice.dbValue;
		patch(
			{ choice: next },
			next ? 'People can choose port numbers' : 'Port numbers are picked for people'
		);
	}

	function toggleClientIp() {
		if (!state || state.clientIp.envOverride !== null) return;
		const next = !state.clientIp.dbValue;
		patch(
			{ clientIp: next },
			next ? 'Ports can keep client addresses' : 'Ports no longer keep client addresses'
		);
	}

	function saveRange() {
		if (rangeError) return;
		patch(
			{ range: { min: parsePort(minText), max: parsePort(maxText) } },
			`Allowed range is ${parsePort(minText)}-${parsePort(maxText)}`
		);
	}

	onMount(load);
</script>

{#snippet pinned(name: string, value: boolean)}
	Pinned to <code>{value ? 'on' : 'off'}</code> by the <code>{name}</code> environment variable.
{/snippet}

<Card title="Public ports">
	<DataPane data={state} sample={SAMPLE} error={failed} label="Loading public port settings">
		{#snippet children(state)}
			<div class="body">
				<SettingsList>
					{#if state.keep.envOverride !== null}
						<SettingRow label="Keep port numbers">
							{#snippet hint()}{@render pinned(
									'PUBLIC_PORT_KEEP',
									!!state?.keep.envOverride
								)}{/snippet}
							<Badge>env override</Badge>
						</SettingRow>
					{:else}
						<ToggleRow
							checked={state.keep.dbValue}
							label="Keep port numbers"
							hint="A port keeps its number while public access is off, and gets it back when it's turned on again. Kept numbers count toward each organization's public port limit."
							disabled={saving}
							onchange={toggleKeep}
						/>
					{/if}
					{#if state.choice.envOverride !== null}
						<SettingRow label="Let people choose port numbers">
							{#snippet hint()}{@render pinned(
									'PUBLIC_PORT_CHOICE',
									!!state?.choice.envOverride
								)}{/snippet}
							<Badge>env override</Badge>
						</SettingRow>
					{:else}
						<ToggleRow
							checked={state.choice.dbValue}
							label="Let people choose port numbers"
							hint="People can pick the number when they make a port public."
							disabled={saving}
							onchange={toggleChoice}
						/>
					{/if}
					{#if state.clientIp.envOverride !== null}
						<SettingRow label="Let ports keep client addresses">
							{#snippet hint()}{@render pinned(
									'PUBLIC_PORT_CLIENT_IP',
									!!state?.clientIp.envOverride
								)}{/snippet}
							<Badge>env override</Badge>
						</SettingRow>
					{:else}
						<ToggleRow
							checked={state.clientIp.dbValue}
							label="Let ports keep client addresses"
							hint="Apps can see who connects to their public ports. Turn on only when the load balancer sends a port's traffic to the node running the app."
							disabled={saving}
							onchange={toggleClientIp}
						/>
					{/if}
					{#if state.choice.enabled}
						<Reveal row>
							{#if state.range.pinned}
								<SettingRow label="Allowed range">
									{#snippet hint()}
										Pinned to <code>{state?.range.value.min}-{state?.range.value.max}</code> by the
										<code>PUBLIC_PORT_RANGE</code> environment variable.
									{/snippet}
									<Badge>env override</Badge>
								</SettingRow>
							{:else}
								<SettingRow label="Allowed range" for={loaded ? 'public-port-min' : undefined}>
									{#snippet hint()}
										{#if rangeError}
											<span class="error">{rangeError}</span>
										{:else}
											<span class:warn={outsideDefault}>
												Ports outside {state?.range.default.min}-{state?.range.default.max} can collide
												with services on the server. Well-known ones such as SSH and the Kubernetes API
												are refused.
											</span>
										{/if}
									{/snippet}
									<div class="range">
										<Input
											id={loaded ? 'public-port-min' : undefined}
											inputmode="numeric"
											size="sm"
											mono
											aria-label="Lowest port"
											error={!!rangeError}
											bind:value={minText}
										/>
										<span class="to">to</span>
										<Input
											inputmode="numeric"
											size="sm"
											mono
											aria-label="Highest port"
											error={!!rangeError}
											bind:value={maxText}
										/>
									</div>
								</SettingRow>
							{/if}
						</Reveal>
					{/if}
				</SettingsList>
				{#if dirty && !state.range.pinned && state.choice.enabled}
					<Reveal>
						<FormActions>
							<Button variant="ghost" disabled={saving} onclick={() => seed(state)}>Discard</Button>
							<Button
								variant="primary"
								loading={saving}
								disabled={!!rangeError}
								onclick={saveRange}
							>
								Save
							</Button>
						</FormActions>
					</Reveal>
				{/if}
			</div>
		{/snippet}
		{#snippet errorMessage()}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load public port settings"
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
	.range {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		width: 14rem;
	}
	.to {
		color: var(--text-muted);
		font-size: var(--text-callout);
	}
	.error {
		color: var(--status-error);
	}
	.warn {
		color: var(--status-warning);
	}
</style>
