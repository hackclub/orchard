<script lang="ts">
	import { untrack } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { Alert, Button, FormActions, SectionCard, Textarea } from '$lib/components/ui';
	import {
		conflicted,
		isDirty,
		keepMine,
		loadLatest,
		newDraft,
		previousFor,
		receive,
		saved
	} from '$lib/notes-draft';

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

	let draft = $state(untrack(() => newDraft(notes)));
	let focused = $state(false);
	let saving = $state(false);

	$effect(() => {
		const incoming = notes;
		untrack(() => {
			draft = receive(draft, incoming, focused);
		});
	});

	const dirty = $derived(isDirty(draft));

	async function save() {
		saving = true;
		const sent = draft.value;
		try {
			const res = await apiFetch(endpoint, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ notes: sent, previous: previousFor(draft) })
			});
			if (res.status === 409) {
				const body = await res.json().catch(() => ({}));
				draft = conflicted(draft, typeof body.notes === 'string' ? body.notes : null);
				return;
			}
			if (!res.ok) {
				const err = await res.json().catch(() => ({}));
				throw new Error(err.message || "Couldn't save notes");
			}
			const updated = await res.json().catch(() => null);
			draft = saved(
				draft,
				sent,
				updated && typeof updated.notes === 'string' ? updated.notes : null
			);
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
	<div class="notes">
		{#if draft.changed}
			<Alert tone="warning" title="Notes changed since you opened them">
				<div class="notes-actions">
					<Button variant="secondary" size="sm" onclick={() => (draft = loadLatest(draft))}
						>Load latest</Button
					>
					<Button variant="ghost" size="sm" onclick={() => (draft = keepMine(draft))}
						>Keep mine</Button
					>
				</div>
			</Alert>
		{/if}
		<Textarea
			bind:value={draft.value}
			rows={6}
			autoGrow
			maxRows={24}
			maxlength={MAX}
			counter
			placeholder="How this is deployed, for your team and agents"
			aria-label="Notes"
			onfocus={() => (focused = true)}
			onblur={() => (focused = false)}
		/>
		<FormActions>
			<Button
				variant="ghost"
				size="sm"
				disabled={!dirty || saving}
				onclick={() => (draft = { ...draft, value: draft.baseline, changed: false })}
				>Discard</Button
			>
			<Button size="sm" disabled={!dirty || draft.changed} loading={saving} onclick={save}
				>Save notes</Button
			>
		</FormActions>
	</div>
</SectionCard>

<style>
	.notes {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.notes-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
</style>
