<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { Alert, Button, Card, FormActions, Swap, Textarea, Tooltip } from '@orchardlabs/ui';
	import Reveal from '$lib/components/Reveal.svelte';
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
	let editing = $state(false);
	let saving = $state(false);
	let root = $state<HTMLElement | null>(null);

	$effect(() => {
		const incoming = notes;
		untrack(() => {
			draft = receive(draft, incoming, editing);
		});
	});

	const dirty = $derived(isDirty(draft));
	const nearLimit = $derived(draft.value.length >= MAX * 0.9);
	const text = $derived(draft.baseline.trim());
	const view = $derived(editing ? 'edit' : text ? 'text' : 'empty');

	async function edit() {
		editing = true;
		await tick();
		const area = root?.querySelector('textarea');
		area?.focus();
		area?.setSelectionRange(area.value.length, area.value.length);
	}

	async function handBack() {
		await tick();
		const active = document.activeElement;
		if (active && active !== document.body && !root?.contains(active)) return;
		root?.querySelector<HTMLElement>('.notes-open button')?.focus({ preventScroll: true });
	}

	const adrift = () => {
		const active = document.activeElement;
		return !active || active === document.body || active.matches(':disabled');
	};

	async function regain(prefer: 'area' | 'save', always = false) {
		await tick();
		if (!editing || (!always && !adrift())) return;
		const area = root?.querySelector<HTMLElement>('textarea');
		const again = root?.querySelector<HTMLElement>('.notes-save button:not(:disabled)');
		((prefer === 'save' && again) || area)?.focus({ preventScroll: true });
	}

	function settle(next: typeof draft) {
		draft = next;
		void regain('area', true);
	}

	function cancel() {
		if (saving) return;
		draft = newDraft(draft.remote);
		editing = false;
		void handBack();
	}

	async function save() {
		if (saving || !dirty || draft.changed) return;
		saving = true;
		let lands: 'area' | 'save' | null = 'save';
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
				lands = 'area';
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
			editing = false;
			lands = null;
			void handBack();
			if (updated) onSaved?.(updated);
			toasts.add({ title: 'Notes saved', color: 'success' });
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : 'Request failed', color: 'error' });
		} finally {
			saving = false;
			if (lands) void regain(lands);
		}
	}

	function onAreaKey(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			cancel();
		} else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
			e.preventDefault();
			save();
		}
	}

	function onWindowKey(e: KeyboardEvent) {
		if (editing || e.defaultPrevented || e.key.toLowerCase() !== 'e') return;
		if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
		const el = e.target as HTMLElement | null;
		if (el?.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return;
		e.preventDefault();
		edit();
	}
</script>

<svelte:window onkeydown={onWindowKey} />

<div bind:this={root}>
	<Card title="Notes">
		{#snippet actions()}
			{#if !editing && text}
				<span class="notes-open">
					<Tooltip text="Edit notes" shortcut="E">
						<Button variant="secondary" size="sm" onclick={edit}>Edit</Button>
					</Tooltip>
				</span>
			{/if}
		{/snippet}
		<Swap key={view}>
			{#if view === 'edit'}
				<div class="notes" class:notes--conflict={draft.changed}>
					{#if draft.changed}
						<Reveal>
							<div class="notes">
								<Alert tone="warning" title="Notes changed since you opened them">
									Someone saved a newer version. The box below is your draft.
									<div class="notes-actions">
										<Button variant="secondary" size="sm" onclick={() => settle(loadLatest(draft))}
											>Load latest</Button
										>
										<Button variant="secondary" size="sm" onclick={() => settle(keepMine(draft))}
											>Keep mine</Button
										>
									</div>
								</Alert>
								<p class="notes-label">Latest saved</p>
								<div class="notes-text notes-text--latest">{draft.remote.trim() || 'Empty'}</div>
								<p class="notes-label">Your draft</p>
							</div>
						</Reveal>
					{/if}
					<Textarea
						bind:value={draft.value}
						rows={5}
						autoGrow
						maxRows={24}
						maxlength={MAX}
						placeholder="How this is deployed, for your team and agents"
						aria-label="Notes"
						onkeydown={onAreaKey}
					/>
					<FormActions hint={nearLimit ? `${draft.value.length}/${MAX}` : undefined}>
						<Button variant="secondary" size="sm" disabled={saving} onclick={cancel}>Cancel</Button>
						<span class="notes-save">
							<Tooltip text="Save notes" shortcut="⌘↵">
								<Button
									variant="primary"
									size="sm"
									disabled={!dirty || draft.changed}
									loading={saving}
									onclick={save}>Save</Button
								>
							</Tooltip>
						</span>
					</FormActions>
				</div>
			{:else if view === 'text'}
				<div class="notes-text">{text}</div>
			{:else}
				<div class="notes-empty">
					<span>No notes yet</span>
					<span class="notes-open">
						<Tooltip text="Add notes" shortcut="E">
							<Button variant="secondary" size="sm" onclick={edit}>Add</Button>
						</Tooltip>
					</span>
				</div>
			{/if}
		</Swap>
	</Card>
</div>

<style>
	.notes {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
	.notes-actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin-top: var(--space-2);
	}
	.notes-open,
	.notes-save {
		display: contents;
	}
	.notes-label {
		margin: var(--space-1) 0 calc(var(--space-1) * -1.5);
		font-size: var(--text-caption);
		color: var(--text-muted);
	}
	.notes-text {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		max-height: 28rem;
		overflow-y: auto;
		font-size: var(--text-body);
		line-height: var(--lh-body);
		color: var(--text-default);
	}
	.notes-text--latest {
		max-height: 10rem;
		padding: var(--space-2) calc(var(--space-3) - 1px);
		border-radius: calc(var(--radius-field) * var(--corner-scale));
		corner-shape: var(--corner);
		background: color-mix(in oklab, var(--amber-solid) 7%, transparent);
	}
	.notes-empty {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		color: var(--text-muted);
		font-size: var(--text-body);
	}
	.notes--conflict :global(textarea:focus-visible) {
		box-shadow:
			inset 0 0 0 1px var(--amber-solid),
			0 0 0 3.5px color-mix(in oklab, var(--amber-solid) 22%, transparent);
	}
</style>
