<script lang="ts">
	import { Stack } from '$lib/components/ui';
	import { swap } from '$lib/utils/transitions';
	import Reveal from '$lib/components/Reveal.svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import {
		user,
		isSignedIn,
		apiFetch,
		toasts,
		organizations,
		pendingInvitations,
		showOnboarding
	} from '$lib/stores';
	import type { User } from '$lib/stores';
	import { Building2, UserPlus, LogOut } from '@lucide/svelte';
	import {
		Alert,
		Badge,
		Button,
		Card,
		EmptyState,
		Field,
		Input,
		Skeleton,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { rememberReturnTo } from '$lib/utils/url-secrets';
	import { passkeyErrorMessage, passkeysSupported, registerPasskey } from '$lib/utils/passkey';
	import { setOwnPassword } from '$lib/utils/set-password';

	const MIN_PASSWORD_LENGTH = 12;
	let signedUp = $state<User | null>(null);

	interface InvitationDetails {
		email?: string;
		next?: 'sign_up' | 'sign_in' | 'sso' | 'closed';
		role: 'owner' | 'admin' | 'member' | 'guest';
		expiresAt: string;
		organization: {
			id: string;
			name: string;
			slug: string;
			avatarUrl?: string;
		};
	}

	const SAMPLE: InvitationDetails = {
		email: 'you@example.com',
		role: 'member',
		expiresAt: '2026-01-01T00:00:00Z',
		organization: { id: 'sample', name: 'Acme', slug: 'acme' }
	};

	let loading = $state(true);
	let invitation = $state<InvitationDetails | null>(null);
	let error = $state<string | null>(null);
	let retryable = $state(false);
	let accepting = $state(false);
	let declining = $state(false);
	let emailMismatch = $state(false);
	let showLogoutWarning = $state(false);
	let password = $state('');
	let confirm = $state('');
	let signUpError = $state<string | null>(null);
	let signingUp = $state<'password' | 'passkey' | null>(null);
	let passkeyAvailable = $state(false);
	let needsPassword = $state(false);

	const token = $derived($page.params.token);

	function getRoleTone(role: string): 'warning' | 'info' | 'neutral' {
		switch (role) {
			case 'owner':
				return 'warning';
			case 'admin':
				return 'info';
			default:
				return 'neutral';
		}
	}

	async function fetchInvitation() {
		loading = true;
		error = null;
		retryable = false;

		try {
			const response = await apiFetch(`/apiv1/invitations/${token}`);

			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				if (response.status === 404) {
					error = 'This invitation link is invalid or has already been used.';
				} else if (response.status === 400) {
					error = data?.message || 'This invitation has expired.';
				} else {
					error = data?.message || "The server didn't answer as expected.";
					retryable = true;
				}
				return;
			}

			invitation = await response.json();

			if ($isSignedIn && $user && invitation?.email) {
				emailMismatch = $user.email?.toLowerCase() !== invitation.email.toLowerCase();
			}
		} catch {
			error = "The server couldn't be reached.";
			retryable = true;
		} finally {
			loading = false;
		}
	}

	async function handleAccept() {
		if (!invitation || accepting) return;

		accepting = true;

		try {
			await pendingInvitations.accept(token);

			const orgsResponse = await apiFetch('/apiv1/organizations/user');
			if (orgsResponse.ok) {
				const orgs = await orgsResponse.json();
				organizations.set(orgs);
				organizations.initializeSelected();
			}

			toasts.add({
				title: 'Invitation accepted',
				description: `You joined ${invitation.organization.name}`,
				color: 'success'
			});

			showOnboarding.show();

			goto('/');
		} catch (e) {
			toasts.add({
				title: "Couldn't accept invitation",
				description: e instanceof Error ? e.message : "Couldn't accept invitation",
				color: 'error'
			});
		} finally {
			accepting = false;
		}
	}

	async function handleDecline() {
		if (!invitation || declining) return;

		declining = true;

		try {
			await pendingInvitations.decline(token);

			const orgsResponse = await apiFetch('/apiv1/organizations/user');
			if (orgsResponse.ok) {
				const orgs = await orgsResponse.json();
				organizations.set(orgs);

				if (orgs.length === 0) {
					// User has no orgs, show logout warning
					showLogoutWarning = true;
					declining = false;
					return;
				}
			}

			toasts.add({
				title: 'Invitation declined',
				color: 'success'
			});

			goto('/');
		} catch (e) {
			toasts.add({
				title: "Couldn't decline invitation",
				description: e instanceof Error ? e.message : "Couldn't decline invitation",
				color: 'error'
			});
		} finally {
			declining = false;
		}
	}

	function handleLogout() {
		user.signOut();
	}

	function handleSignIn() {
		rememberReturnTo(window.location.pathname);
		goto('/');
	}

	async function enterAfterSignUp(signedInUser: User) {
		user.set(signedInUser);
		const orgsResponse = await apiFetch('/apiv1/organizations/user');
		if (orgsResponse.ok) {
			organizations.set(await orgsResponse.json());
			organizations.initializeSelected();
		}
		await goto(signedInUser.setupCompleted === false ? '/setup' : '/', { replaceState: true });
	}

	async function signUp(body: { password: string } | { passkey: true }): Promise<User> {
		const response = await apiFetch(`/apiv1/invitations/${token}/sign-up`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body)
		});
		const data = await response.json().catch(() => ({}));
		if (!response.ok) throw new Error(data?.message || "Couldn't create your account.");
		return data.user;
	}

	async function signUpWithPassword() {
		if (signingUp) return;
		signUpError = null;
		if (password.length < MIN_PASSWORD_LENGTH) {
			signUpError = `A password needs at least ${MIN_PASSWORD_LENGTH} characters.`;
			return;
		}
		if (password !== confirm) {
			signUpError = "The passwords don't match.";
			return;
		}
		signingUp = 'password';
		try {
			if (needsPassword) {
				await setOwnPassword(password);
				await enterAfterSignUp(signedUp as User);
				return;
			}
			await enterAfterSignUp(await signUp({ password }));
		} catch (e) {
			signUpError = e instanceof Error ? e.message : "Couldn't create your account.";
		} finally {
			signingUp = null;
		}
	}

	async function signUpWithPasskey() {
		if (signingUp) return;
		signUpError = null;
		signingUp = 'passkey';
		try {
			signedUp = await signUp({ passkey: true });
		} catch (e) {
			signUpError = e instanceof Error ? e.message : "Couldn't create your account.";
			signingUp = null;
			return;
		}
		try {
			await registerPasskey();
			await enterAfterSignUp(signedUp);
		} catch (e) {
			needsPassword = true;
			signUpError = `${passkeyErrorMessage(e)} You joined, but you need a way to sign in again. Set a password.`;
		} finally {
			signingUp = null;
		}
	}

	onMount(() => {
		passkeyAvailable = passkeysSupported() && window.isSecureContext;
		fetchInvitation();
	});
</script>

{#snippet heading(invitation: InvitationDetails)}
	<div class="border-b p-6 text-center" style="border-color: var(--surface-border);">
		<div
			class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-100 dark:bg-primary-900/30"
		>
			{#if invitation.organization.avatarUrl}
				<img
					src={invitation.organization.avatarUrl}
					alt={invitation.organization.name}
					class="h-16 w-16 rounded-2xl object-cover"
				/>
			{:else}
				<Icon icon={Building2} box={64} class="text-primary-600" />
			{/if}
		</div>
		<h1 class="text-title-2 font-semibold" style="color: var(--text-default);">
			You're invited to join
		</h1>
		<h2 class="mt-1 text-title-1 font-semibold wrap-anywhere" style="color: var(--text-default);">
			{invitation.organization.name}
		</h2>
	</div>
{/snippet}

{#snippet facts(invitation: InvitationDetails)}
	<div
		class="flex items-center justify-between gap-4 rounded-card bg-sunken p-4 shadow-[var(--shadow-raised)]"
	>
		<div class="min-w-0">
			<p class="text-caption font-medium" style="color: var(--surface-muted);">Role</p>
			<span class="inline-block capitalize">
				<Badge tone={getRoleTone(invitation.role)}>{invitation.role}</Badge>
			</span>
		</div>
		{#if invitation.email}
			<div class="min-w-0 text-right">
				<p class="text-caption font-medium" style="color: var(--surface-muted);">Email</p>
				<p
					class="font-medium truncate"
					style="color: var(--text-default);"
					{@attach tip(() => invitation.email)}
				>
					{invitation.email}
				</p>
			</div>
		{/if}
	</div>
{/snippet}

<div
	class="flex min-h-screen items-center justify-center p-6"
	style="background-color: var(--bg-app);"
>
	<div class="w-full max-w-md">
		<div class="mb-8 text-center">
			<img src="/logo/logocompact.svg" alt="Orchard" class="mx-auto h-8 logo-light" />
			<img src="/logo/logocompactdm.svg" alt="Orchard" class="mx-auto h-8 logo-dark" />
		</div>
		{#if loading}
			<p class="sr-only" role="status">Loading invitation</p>
			<Card padding="none">
				<Skeleton>
					{@render heading(SAMPLE)}
					<div class="flex flex-col gap-(--gap-card) p-6">
						{@render facts(SAMPLE)}
						<div class="flex gap-3">
							<Button variant="secondary" class="flex-1">Decline</Button>
							<Button variant="primary" class="flex-1">Accept invitation</Button>
						</div>
					</div>
				</Skeleton>
			</Card>
		{:else if error}
			<Card padding="none">
				<EmptyState
					kind="error"
					title={retryable ? "Couldn't load the invitation" : "This invitation can't be used"}
					description={error}
					onretry={retryable ? fetchInvitation : undefined}
				>
					<Button href="/">Back to dashboard</Button>
				</EmptyState>
			</Card>
		{:else if showLogoutWarning}<div in:swap>
				<Card padding="lg"
					><div class="text-center">
						<div
							class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full"
							style="background-color: var(--warning-bg);"
						>
							<Icon icon={LogOut} box={48} style="color: var(--warning-text);" />
						</div>
						<h1 class="mb-2 text-title-2 font-semibold" style="color: var(--text-default);">
							No organization access
						</h1>
						<p class="mb-6" style="color: var(--surface-muted);">
							You need an organization to use Orchard. You declined this invitation, so Orchard will
							sign you out.
						</p>
						<Button variant="primary" class="w-full" onclick={handleLogout}>
							<Icon icon={LogOut} text="body" />
							Sign out
						</Button>
					</div></Card
				>
			</div>
		{:else if invitation}
			<Card padding="none">
				{@render heading(invitation)}

				<div class="flex flex-col gap-(--gap-card) p-6">
					{@render facts(invitation)}

					{#if needsPassword || (!$isSignedIn && invitation.next === 'sign_up')}
						<Reveal>
							<form
								class="flex flex-col gap-(--gap-row)"
								onsubmit={(e) => {
									e.preventDefault();
									signUpWithPassword();
								}}
							>
								{#if signUpError}
									<Reveal>
										<Alert tone="error">{signUpError}</Alert>
									</Reveal>
								{/if}
								<Field label="Password" for="invite-password" hint="At least 12 characters.">
									<Input
										id="invite-password"
										type="password"
										autocomplete="new-password"
										bind:value={password}
									/>
								</Field>
								<Field label="Confirm password" for="invite-password-confirm">
									<Input
										id="invite-password-confirm"
										type="password"
										autocomplete="new-password"
										bind:value={confirm}
									/>
								</Field>
								<Button
									type="submit"
									variant="primary"
									class="w-full"
									loading={signingUp === 'password'}
									disabled={signingUp !== null}
								>
									{needsPassword ? 'Set password' : 'Join with a password'}
								</Button>
								{#if passkeyAvailable && !needsPassword}
									<Button
										variant="secondary"
										class="w-full"
										onclick={signUpWithPasskey}
										loading={signingUp === 'passkey'}
										disabled={signingUp !== null}
									>
										Join with a passkey
									</Button>
								{/if}
							</form>
						</Reveal>
					{:else if !$isSignedIn && invitation.next === 'sso'}
						<Reveal>
							<Stack gap="md">
								<Alert tone="info"
									>This organization requires single sign-on. Sign in with it to join.</Alert
								>
								<Button variant="primary" class="w-full" onclick={handleSignIn}
									>Go to sign in</Button
								>
							</Stack>
						</Reveal>
					{:else if !$isSignedIn && invitation.next === 'closed'}
						<Reveal>
							<Alert tone="warning">
								This instance doesn't allow new accounts. Ask an admin to change the signup mode.
							</Alert>
						</Reveal>
					{:else if !$isSignedIn}
						<Reveal>
							<Stack gap="md">
								<div class="rounded-card border border-dashed border-edge-strong p-4 text-center">
									<Icon icon={UserPlus} box={64} class="mx-auto text-primary-600" />
									<p class="mt-2 text-body wrap-anywhere" style="color: var(--surface-muted);">
										{#if invitation.email}
											Sign in with <strong>{invitation.email}</strong> to accept this invitation.
										{:else}
											Sign in with the invited email address to accept this invitation.
										{/if}
									</p>
								</div>
								<Button variant="primary" class="w-full" onclick={handleSignIn}>
									Sign in to accept
								</Button>
							</Stack>
						</Reveal>
					{:else if emailMismatch}
						<Reveal>
							<Stack gap="md">
								<Alert tone="warning">
									This invitation was sent to <strong>{invitation.email}</strong>, but you're signed
									in as
									<strong>{$user?.email}</strong>. Sign in with the correct email to accept it.
								</Alert>
								<Button variant="secondary" class="w-full" onclick={() => user.signOut()}>
									Sign out and use a different account
								</Button>
							</Stack>
						</Reveal>
					{:else}
						<Reveal>
							<!-- Can accept -->
							<div class="flex gap-3">
								<Button
									variant="secondary"
									class="flex-1"
									onclick={handleDecline}
									loading={declining}
									disabled={accepting}
								>
									Decline
								</Button>
								<Button
									variant="primary"
									class="flex-1"
									onclick={handleAccept}
									loading={accepting}
									disabled={declining}
								>
									Accept invitation
								</Button>
							</div>
						</Reveal>
					{/if}
				</div>
			</Card>
		{/if}
	</div>
</div>
