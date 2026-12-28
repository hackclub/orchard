<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { apiFetch, instanceFeatures, toasts } from '$lib/stores';
	import { SectionCard, SettingRow, SettingsList, SwatchPicker } from '$lib/components/ui';
	import ColorField from '$lib/components/ui/ColorField.svelte';
	import { ICON_COLORS, versionedIconUrl } from '$lib/instance-icon';
	import { env } from '$env/dynamic/public';

	interface State {
		value: string;
		dbValue: string | null;
		default: string;
	}

	const url = '/apiv1/admin/instance-settings/icon';
	const iconUrl = `${env.PUBLIC_API_BASE || ''}/apiv1/instance/icons/android-chrome-192x192.png`;

	let state = $state<State | null>(null);
	let draft = $state('');
	let timer: ReturnType<typeof setTimeout> | null = null;
	let latest = 0;

	async function load() {
		try {
			const res = await apiFetch(url);
			if (!res.ok) return;
			state = await res.json();
			draft = state?.value ?? '';
		} catch {
			state = null;
		}
	}

	function pick(color: string) {
		draft = color;
		if (timer) clearTimeout(timer);
		timer = setTimeout(save, 400);
	}

	async function save() {
		timer = null;
		if (!state || draft === state.value) return;
		const request = ++latest;
		try {
			const res = await apiFetch(url, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ color: draft === state.default ? null : draft })
			});
			if (!res.ok) throw new Error("Couldn't save");
			const saved: State = await res.json();
			if (request !== latest) return;
			state = saved;
			await instanceFeatures.load(true);
			toasts.add({ title: 'Icon color saved', color: 'success' });
		} catch (e) {
			if (request !== latest) return;
			if (state && !timer) draft = state.value;
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		}
	}

	onMount(load);
	onDestroy(() => {
		if (!timer) return;
		clearTimeout(timer);
		void save();
	});
</script>

{#if state}
	<SectionCard
		title="Browser tab icon"
		description="Give each instance its own color so you can tell pinned tabs apart. Everyone on this instance sees it."
	>
		<SettingsList>
			<SettingRow label="Color">
				<div class="choice">
					<SwatchPicker label="Icon color" options={ICON_COLORS} value={draft} onchange={pick} />
					<img
						class="preview"
						src={versionedIconUrl(iconUrl, state.value)}
						alt="Current tab icon"
					/>
				</div>
			</SettingRow>
			<ColorField label="Custom color" value={draft} onchange={pick} />
		</SettingsList>
	</SectionCard>
{/if}

<style>
	.choice {
		display: flex;
		align-items: center;
		gap: var(--space-4);
	}
	.preview {
		width: 2rem;
		height: 2rem;
		flex-shrink: 0;
		border-radius: var(--radius-xs);
	}
</style>
