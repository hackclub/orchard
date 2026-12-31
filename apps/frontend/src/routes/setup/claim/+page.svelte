<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { ShieldCheck, Loader2 } from '@lucide/svelte';
	import { user, isSignedIn, isSuperAdmin, apiFetch, toasts } from '$lib/stores';
	import { Alert, Button, Card, Field, Input, Icon } from '@orchardlabs/ui';
	import { motionStagger } from '$lib/utils/motion.svelte';

	type State = 'checking' | 'ready' | 'claimed' | 'unavailable';

	let state = $state<State>('checking');
	let token = $state('');
	let email = $state('');
	let submitting = $state(false);
	let error = $state<string | null>(null);

	const signedOut = $derived(!$isSignedIn);

	onMount(async () => {
		token = $page.url.searchParams.get('token') ?? '';

		if ($isSignedIn && $isSuperAdmin) {
			state = 'claimed';
			return;
		}

		try {
			const response = await apiFetch('/apiv1/setup/status');
			const data = response.ok ? await response.json() : { claimable: false };
			state = data.claimable ? 'ready' : 'unavailable';
		} catch {
			state = 'unavailable';
		}
	});

	async function claim(event: SubmitEvent) {
		event.preventDefault();
		if (!token.trim() || submitting) return;

		if (signedOut && !email.trim()) return;

		submitting = true;
		error = null;
		try {
			const endpoint = signedOut ? '/apiv1/setup/bootstrap' : '/apiv1/setup/claim';
			const payload = signedOut
				? { token: token.trim(), email: email.trim() }
				: { token: token.trim() };
			const response = await apiFetch(endpoint, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			if (!response.ok) {
				const body = await response.json().catch(() => ({}));
				throw new Error(body.message || "That setup token isn't valid");
			}

			await user.fetchUser();
			state = 'claimed';
			toasts.add({ title: "You're now the superadmin of this instance", color: 'success' });
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't claim this instance";
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head><title>Claim this instance</title></svelte:head>

<div class="claim-page">
	{#if state === 'checking'}
		<div class="claim-loading" data-motion="progress">
			<Icon icon={Loader2} text="title-3" weight="regular" class="animate-spin" />
		</div>
	{:else}
		<div class="claim-card" {@attach motionStagger({ index: 0 })}>
			<Card
				size="md"
				title="Claim this instance"
				description="The first person to redeem the setup token becomes the superadmin."
			>
				{#if state === 'claimed'}
					<Alert tone="success" title="This instance is yours">
						Orchard created an organization for you. Finish setup to start deploying.
					</Alert>
					<div class="claim-actions">
						<Button variant="primary" href="/setup">Set up your instance</Button>
					</div>
				{:else if state === 'unavailable'}
					<Alert tone="info" title="Nothing to claim">
						This instance already has a superadmin. Ask them for access.
					</Alert>
					<div class="claim-actions">
						<Button href="/">Back to dashboard</Button>
					</div>
				{:else}
					<form class="claim-form" onsubmit={claim}>
						{#if signedOut}
							<Field
								label="Your email"
								hint="Becomes the superadmin account. No confirmation email is sent."
								for="claim-email"
							>
								<Input
									id="claim-email"
									type="email"
									bind:value={email}
									placeholder="you@example.com"
									autocomplete="email"
								/>
							</Field>
						{/if}
						<Field
							label="Setup token"
							hint="Find it in the server logs, or run `orchard-claim` on the server."
							{error}
							for="claim-token"
						>
							<Input
								id="claim-token"
								bind:value={token}
								error={Boolean(error)}
								placeholder="Paste your setup token"
								autocomplete="off"
								spellcheck="false"
							/>
						</Field>
						<div class="claim-actions">
							<Button
								type="submit"
								variant="primary"
								loading={submitting}
								disabled={!token.trim() || (signedOut && !email.trim())}
							>
								<Icon icon={ShieldCheck} text="body" />
								Claim instance
							</Button>
						</div>
					</form>
				{/if}
			</Card>
		</div>
	{/if}
</div>

<style>
	.claim-page {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 100dvh;
		padding: var(--space-8) var(--space-4);
	}

	.claim-card {
		width: 100%;
		max-width: 27rem;
	}

	.claim-loading {
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--text-muted);
	}

	.claim-form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}

	.claim-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--gap-related);
		margin-top: var(--space-4);
	}
</style>
