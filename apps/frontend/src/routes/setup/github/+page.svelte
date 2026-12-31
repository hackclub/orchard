<script lang="ts">
	import { Stack } from '$lib/components/ui';
	import Reveal from '$lib/components/Reveal.svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { ExternalLink, Lock } from '@lucide/svelte';
	import { isSignedIn, isSuperAdmin, apiFetch, toasts } from '$lib/stores';
	import {
		Alert,
		Button,
		Card,
		EmptyState,
		Field,
		Input,
		Skeleton,
		Icon,
		GithubMark
	} from '@orchardlabs/ui';

	interface Status {
		configured: boolean;
		slug: string | null;
		appId: string | null;
		lockedFields: string[];
		installUrl: string | null;
	}

	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let status = $state<Status | null>(null);
	let organization = $state('');
	let creating = $state(false);
	let error = $state<string | null>(null);

	const locked = $derived((status?.lockedFields.length ?? 0) > 0);

	onMount(async () => {
		if (!$isSignedIn) {
			goto('/', { replaceState: true });
			return;
		}

		error = $page.url.searchParams.get('error');
		if ($page.url.searchParams.get('created')) {
			toasts.add({ title: 'GitHub App created', color: 'success' });
		}

		await refresh();
	});

	async function refresh() {
		loading = true;
		loadError = null;
		try {
			const response = await apiFetch('/apiv1/setup/github-app/status');
			if (!response.ok) throw new Error("The server didn't answer as expected.");
			status = await response.json();
		} catch (e) {
			status = null;
			loadError = e instanceof Error ? e.message : "The server couldn't be reached.";
		} finally {
			loading = false;
		}
	}

	async function createApp() {
		creating = true;
		error = null;
		try {
			const response = await apiFetch('/apiv1/setup/github-app/manifest', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ organization: organization.trim() || undefined })
			});
			if (!response.ok) throw new Error("Couldn't create the GitHub App");

			const { postUrl, manifest, state } = await response.json();

			const form = document.createElement('form');
			form.method = 'POST';
			form.action = `${postUrl}?state=${encodeURIComponent(state)}`;

			const field = document.createElement('input');
			field.type = 'hidden';
			field.name = 'manifest';
			field.value = manifest;

			form.appendChild(field);
			document.body.appendChild(form);
			form.submit();
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't create the GitHub App";
			creating = false;
		}
	}

	async function disconnect() {
		try {
			const response = await apiFetch('/apiv1/setup/github-app', { method: 'DELETE' });
			if (!response.ok) throw new Error("Couldn't disconnect");
			toasts.add({ title: 'GitHub App disconnected', color: 'success' });
			await refresh();
		} catch (e) {
			toasts.add({
				title: e instanceof Error ? e.message : "Couldn't disconnect",
				color: 'error'
			});
		}
	}
</script>

{#snippet form(id: string | undefined)}
	<div class="github-form">
		<Field
			label="GitHub organization"
			hint="Leave blank to create the App on your personal account."
			for={id}
		>
			<Input
				{id}
				bind:value={organization}
				placeholder="my-org"
				autocomplete="off"
				spellcheck="false"
			/>
		</Field>
		<div class="github-actions">
			<Button variant="primary" loading={creating} onclick={createApp}>
				<Icon icon={GithubMark} text="body" />
				Create GitHub App
			</Button>
		</div>
	</div>
{/snippet}

<svelte:head><title>Connect GitHub</title></svelte:head>

<div class="github-setup">
	{#if loading}
		<Card
			size="md"
			title="Connect GitHub"
			description="Orchard deploys from GitHub through its own GitHub App. Create it here."
		>
			<Skeleton>{@render form(undefined)}</Skeleton>
		</Card>
	{:else if !$isSuperAdmin}
		<Card size="md" title="Connect GitHub">
			<Alert tone="info" title="Superadmin only">
				Ask a superadmin to connect this instance to GitHub.
			</Alert>
		</Card>
	{:else}
		<div>
			<Card
				size="md"
				title="Connect GitHub"
				description="Orchard deploys from GitHub through its own GitHub App. Create it here."
			>
				<Stack gap="md">
					{#if error}
						<Reveal>
							<Alert tone="error" title="Couldn't connect GitHub">{error}</Alert>
						</Reveal>
					{/if}

					{#if loadError}
						<EmptyState
							size="sm"
							kind="error"
							title="Couldn't load the GitHub App"
							description={loadError}
							onretry={refresh}
						/>
					{:else if status?.configured}
						<Alert tone="success" title={status.slug ? `Connected as ${status.slug}` : 'Connected'}>
							App ID {status.appId}. Install it on the accounts whose repositories you want to
							deploy.
						</Alert>

						{#if locked}
							<div class="github-locked">
								<Icon icon={Lock} text="footnote" />
								<span>Set by environment variables, so you can't change it here.</span>
							</div>
						{/if}

						<div class="github-actions">
							{#if !locked}
								<Button variant="danger" onclick={disconnect}>Disconnect</Button>
							{/if}
							{#if status.installUrl}
								<Button
									variant="secondary"
									href={status.installUrl}
									target="_blank"
									rel="noreferrer"
								>
									<Icon icon={GithubMark} text="body" />
									Install the App
									<Icon icon={ExternalLink} text="footnote" />
								</Button>
							{/if}
							<Button variant="primary" onclick={() => goto('/setup')}>Continue</Button>
						</div>
					{:else}
						{@render form('github-org')}
					{/if}
				</Stack>
			</Card>
		</div>
	{/if}
</div>

<style>
	.github-setup {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 100dvh;
		padding: var(--space-8) var(--space-4);
	}

	.github-setup > div,
	.github-setup > :global(section) {
		width: 100%;
		max-width: 32rem;
	}

	.github-form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}

	.github-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--gap-related);
	}

	.github-form > .github-actions {
		margin-top: var(--space-4);
	}

	.github-locked {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		font-size: var(--text-callout);
		color: var(--text-faint);
	}
</style>
