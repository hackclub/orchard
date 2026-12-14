<script lang="ts">
	import { untrack } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { Button, FormActions, SectionCard, Textarea } from '$lib/components/ui';

	const MAX = 20000;

	let {
		deploymentId,
		notes = null,
		onSaved
	}: {
		deploymentId: string;
		notes?: string | null;
		onSaved?: (updated: Record<string, unknown>) => void;
	} = $props();

	let value = $state('');
	let saving = $state(false);

	$effect(() => {
		const next = notes ?? '';
		untrack(() => {
			value = next;
		});
	});

	const dirty = $derived(value.trim() !== (notes ?? '').trim());

	async function save() {
		saving = true;
		try {
			const res = await apiFetch(`/apiv1/deployments/${deploymentId}/notes`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ notes: value })
			});
			if (!res.ok) {
				const err = await res.json().catch(() => ({}));
				throw new Error(err.message || "Couldn't save notes");
			}
			const updated = await res.json().catch(() => null);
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
		placeholder="How this app is deployed, for your team and agents"
		aria-label="Notes"
	/>
	<FormActions>
		<Button
			variant="ghost"
			size="sm"
			disabled={!dirty || saving}
			onclick={() => (value = notes ?? '')}>Discard</Button
		>
		<Button size="sm" disabled={!dirty} loading={saving} onclick={save}>Save notes</Button>
	</FormActions>
</SectionCard>
