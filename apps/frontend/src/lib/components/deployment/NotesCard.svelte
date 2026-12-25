<script lang="ts">
	import { Button, FormActions, SectionCard, Textarea } from '$lib/components/ui';
	import { apiFetch, toasts } from '$lib/stores';

	const MAX = 10000;

	let {
		deployment,
		canEdit = true,
		onUpdated
	}: {
		deployment: { id: string; notes?: string | null };
		canEdit?: boolean;
		onUpdated?: (updated: any) => void;
	} = $props();

	const saved = $derived(deployment.notes ?? '');
	let draft = $state<string | null>(null);
	let saving = $state(false);

	const value = $derived(draft ?? saved);
	const dirty = $derived(draft !== null && draft !== saved);

	async function save() {
		if (!dirty || saving) return;
		saving = true;
		try {
			const response = await apiFetch(`/apiv1/deployments/${deployment.id}/notes`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ notes: value })
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't save notes");
			}
			onUpdated?.(await response.json());
			draft = null;
			toasts.add({ title: 'Notes saved', color: 'success' });
		} catch (e) {
			toasts.add({
				title: "Couldn't save notes",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			saving = false;
		}
	}
</script>

<SectionCard title="Notes">
	<div class="nc-body">
		<Textarea
			{value}
			oninput={(e: Event) => (draft = (e.currentTarget as HTMLTextAreaElement).value)}
			rows={8}
			autoGrow
			maxRows={24}
			maxlength={MAX}
			counter
			disabled={!canEdit}
			placeholder="How this app is deployed and run"
			aria-label="Deployment notes"
		/>
		{#if canEdit}
			<FormActions>
				<Button variant="ghost" onclick={() => (draft = null)} disabled={!dirty || saving}>
					Discard
				</Button>
				<Button variant="primary" onclick={save} loading={saving} disabled={!dirty}>Save</Button>
			</FormActions>
		{/if}
	</div>
</SectionCard>

<style>
	.nc-body {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
</style>
