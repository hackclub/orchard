<script lang="ts">
	import { tick } from 'svelte';
	import { PenLine } from '@lucide/svelte';
	import {
		Button,
		Dialog,
		DialogIntro,
		Field,
		Input,
		type IconComponent,
		ToneTile,
		Icon
	} from '@orchardlabs/ui';

	let {
		open = $bindable(false),
		title = 'Rename',
		label = 'Name',
		value = '',
		placeholder = 'Name',
		saving = false,
		icon = PenLine,
		actionLabel = 'Rename',
		mono = false,
		validate = undefined,
		error = null,
		onSave
	}: {
		open?: boolean;
		title?: string;
		label?: string;
		value?: string;
		placeholder?: string;
		saving?: boolean;
		icon?: IconComponent;
		actionLabel?: string;
		mono?: boolean;
		validate?: (name: string) => string | null;
		error?: string | null;
		onSave: (name: string) => void;
	} = $props();

	const uid = $props.id();
	const Glyph = $derived(icon);
	let name = $state('');

	$effect(() => {
		if (open) {
			name = value;
			touched = false;
		}
	});

	const next = $derived(name.trim());
	let touched = $state(false);
	let editedSinceError = $state(false);

	$effect(() => {
		void error;
		editedSinceError = false;
	});

	const shownError = $derived(editedSinceError ? null : error);
	const problem = $derived(validate && touched ? validate(name) : null);
	const canSave = $derived(!!next && next !== value && !(validate && validate(name)));

	function focusOnOpen(el: HTMLInputElement) {
		void tick().then(() => {
			el.focus();
			const dot = mono ? el.value.lastIndexOf('.') : -1;
			if (dot > 0) el.setSelectionRange(0, dot);
			else el.select();
		});
	}

	function submit() {
		if (canSave && !saving) onSave(next);
	}
</script>

<Dialog bind:open size="sm" closable={false} dismissable labelledby="{uid}-title">
	<form
		class="form"
		onsubmit={(e) => {
			e.preventDefault();
			submit();
		}}
	>
		<DialogIntro id="{uid}-title" {title}>
			{#snippet media()}
				<ToneTile tone="accent" size={44}
					><Icon icon={Glyph} text="title-3" weight="regular" /></ToneTile
				>
			{/snippet}
		</DialogIntro>
		<Field {label} for="{uid}-input" error={problem ?? shownError}>
			<Input
				id="{uid}-input"
				bind:value={name}
				{placeholder}
				{mono}
				error={!!(problem ?? shownError)}
				autocomplete="off"
				spellcheck={false}
				oninput={() => {
					touched = true;
					editedSinceError = true;
				}}
				{@attach focusOnOpen}
			/>
		</Field>
	</form>
	{#snippet footer()}
		<Button variant="ghost" disabled={saving} onclick={() => (open = false)}>Cancel</Button>
		<Button variant="primary" loading={saving} disabled={!canSave} onclick={submit}
			>{actionLabel}</Button
		>
	{/snippet}
</Dialog>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
</style>
