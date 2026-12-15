<script lang="ts">
	import { untrack } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { Button, FormActions, SectionCard, Textarea } from '$lib/components/ui';

	const MAX = 20000;

	let {
		endpoint,
		notes = null,
		onSaved
	}: {
		endpoint: string;
		notes?: string | null;
		onSaved?: (updated: Record<string, unknown>) => void;
	} = $props();

	let value = $state('');
	let baseline = $state('');
	let saving = $state(false);

	$effect(() => {
		const next = notes ?? '';
		untrack(() => {
			if (value.trim() === baseline.trim()) value = next;
			baseline = next;
		});
	});

	const dirty = $derived(value.trim() !== baseline.trim());

	async function save() {
		saving = true;
		const sent = value;
		try {
			const res = await apiFetch(endpoint, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ notes: sent })
			});
			if (!res.ok) {
				const err = await res.json().catch(() => ({}));
				throw new Error(err.message || "Couldn't save notes");
			}
			const updated = await res.json().catch(() => null);
			const saved = updated && typeof updated.notes === 'string' ? updated.notes : sent.trim();
			if (value.trim() === sent.trim()) value = saved;
			baseline = saved;
			if (updated) onSaved?.(updated);
			toasts.add({ title: 'Notes saved', color: 'success' });
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
		}
	}
</script>

<SectionCard title="Notes">
	<Textarea
		bind:value
		rows={6}
		autoGrow
		maxRows={24}
		maxlength={MAX}
		counter
		placeholder="How this is deployed, for your team and agents"
		aria-label="Notes"
	/>
	<FormActions>
		<Button variant="ghost" size="sm" disabled={!dirty || saving} onclick={() => (value = baseline)}
			>Discard</Button
		>
		<Button size="sm" disabled={!dirty} loading={saving} onclick={save}>Save notes</Button>
	</FormActions>
</SectionCard>
