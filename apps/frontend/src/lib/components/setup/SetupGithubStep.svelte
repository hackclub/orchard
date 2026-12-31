<script lang="ts">
	import { Button, Field, Input, SetupStep } from '@orchardlabs/ui';
	import { Pending } from './pending.svelte';
	import { onMount } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import { createGithubApp } from '$lib/queries/github';

	let {
		onDone,
		onSkip
	}: { onDone: () => Promise<void> | void; onSkip: () => Promise<void> | void } = $props();

	type Status = {
		configured: boolean;
		slug: string | null;
		lockedFields: string[];
		installUrl: string | null;
	};

	const uid = $props.id();
	const continuing = new Pending();

	let status = $state<Status | null>(null);
	let organization = $state('');
	let creating = $state(false);
	let loading = $state(true);

	const locked = $derived((status?.lockedFields.length ?? 0) > 0);

	onMount(async () => {
		try {
			const response = await apiFetch('/apiv1/setup/github-app/status');
			if (response.ok) status = await response.json();
		} catch {
			status = null;
		} finally {
			loading = false;
		}
	});

	async function create() {
		creating = true;
		try {
			await createGithubApp(organization, '/setup');
		} catch (e) {
			toasts.add({
				title: e instanceof Error ? e.message : "Couldn't create the GitHub App",
				color: 'error'
			});
			creating = false;
		}
	}
</script>

{#snippet created()}
	Created as <b class="gh-slug">{status?.slug ?? 'your App'}</b>. Install it on the accounts whose
	repositories you want to deploy.
{/snippet}

{#if loading}
	<SetupStep title="Connect GitHub" busy />
{:else if status?.configured}
	<SetupStep title="GitHub is connected" text={created}>
		{#snippet actions()}
			{#if status?.installUrl}
				<Button
					variant="primary"
					size="lg"
					shape="capsule"
					href={status.installUrl}
					target="_blank"
					rel="noreferrer"
				>
					Install the App
				</Button>
			{/if}
			<Button
				variant="ghost"
				size="lg"
				shape="capsule"
				loading={continuing.active}
				onclick={() => continuing.run(onDone)}
			>
				Continue
			</Button>
		{/snippet}
	</SetupStep>
{:else if locked}
	<SetupStep
		title="Connect GitHub"
		text="Environment variables set the GitHub App on this instance, so you have nothing to create."
	>
		{#snippet actions()}
			<Button
				variant="primary"
				size="lg"
				shape="capsule"
				loading={continuing.active}
				onclick={() => continuing.run(onDone)}
			>
				Continue
			</Button>
		{/snippet}
	</SetupStep>
{:else}
	<SetupStep
		title="Connect GitHub"
		text="Create a GitHub App in one click. Without it, private repositories and rebuilds on push don't work. Public repositories still deploy."
		fields
	>
		<Field
			label="GitHub organization"
			for="{uid}-org"
			hint="Leave it blank to create the App on your personal account."
		>
			<Input
				id="{uid}-org"
				size="lg"
				bind:value={organization}
				autocomplete="off"
				spellcheck="false"
			/>
		</Field>

		{#snippet actions()}
			<Button
				variant="primary"
				size="lg"
				shape="capsule"
				loading={creating}
				disabled={continuing.active}
				onclick={create}
			>
				Create GitHub App
			</Button>
			<Button
				variant="ghost"
				size="lg"
				shape="capsule"
				loading={continuing.active}
				disabled={creating}
				onclick={() => continuing.run(onSkip)}
			>
				Skip for now
			</Button>
		{/snippet}
	</SetupStep>
{/if}

<style>
	.gh-slug {
		color: var(--setup-crimson);
		font-weight: var(--weight-medium);
	}
</style>
