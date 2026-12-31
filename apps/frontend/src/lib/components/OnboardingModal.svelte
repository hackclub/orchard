<script lang="ts">
	import { swap } from '$lib/utils/transitions';
	import { user, showOnboarding, lastAcceptedOrganization, apiFetch, toasts } from '$lib/stores';
	import { Loader2, User, PartyPopper, ArrowRight, Check, Link2 } from '@lucide/svelte';
	import { Avatar } from '$lib/components/ui';
	import { Dialog, Button, Field, Input, tip, Icon, GithubMark } from '@orchardlabs/ui';

	type Step = 'profile' | 'github' | 'welcome';

	let currentStep = $state<Step>('profile');
	let firstName = $state($user?.firstName || '');
	let lastName = $state($user?.lastName || '');
	let saving = $state(false);
	let githubLinked = $state(false);
	// See InvitationWelcome: without an App there is no client id to send.
	let githubAvailable = $state(true);
	let checkingGithub = $state(true);
	let githubUsername = $state<string | null>(null);

	const isOpen = $derived($showOnboarding);
	const organization = $derived($lastAcceptedOrganization);
	const currentUser = $derived($user);

	$effect(() => {
		if (isOpen && currentStep === 'github') {
			checkGitHubStatus();
		}
	});

	$effect(() => {
		if (currentUser) {
			firstName = currentUser.firstName || '';
			lastName = currentUser.lastName || '';
		}
	});

	async function checkGitHubStatus() {
		checkingGithub = true;
		try {
			const response = await apiFetch('/apiv1/github/status');
			if (response.ok) {
				const data = await response.json();
				githubLinked = data.linked;
				githubAvailable = data.appConfigured !== false;
				githubUsername = data.username || null;
			}
		} catch (e) {
			console.error('Failed to check GitHub status:', e);
		} finally {
			checkingGithub = false;
		}
	}

	async function handleProfileSave() {
		saving = true;

		try {
			const response = await apiFetch('/apiv1/auth/me', {
				method: 'PATCH',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					firstName: firstName.trim() || undefined,
					lastName: lastName.trim() || undefined
				})
			});

			if (!response.ok) {
				throw new Error("Couldn't update profile");
			}

			const updatedUser = await response.json();

			user.set({
				...$user,
				...updatedUser
			});

			toasts.add({
				title: 'Profile updated',
				color: 'success'
			});

			currentStep = 'github';
			await checkGitHubStatus();
		} catch (e) {
			toasts.add({
				title: "Couldn't update profile",
				description: e instanceof Error ? e.message : "Couldn't update profile",
				color: 'error'
			});
		} finally {
			saving = false;
		}
	}

	function handleProfileSkip() {
		currentStep = 'github';
		checkGitHubStatus();
	}

	function handleLinkGithub() {
		window.location.href = '/apiv1/github/link';
	}

	function handleGithubSkip() {
		currentStep = 'welcome';
	}

	function handleGithubNext() {
		currentStep = 'welcome';
	}

	function handleComplete() {
		showOnboarding.hide();
	}

	const steps: { key: Step; label: string }[] = [
		{ key: 'profile', label: 'Profile' },
		{ key: 'github', label: 'GitHub' },
		{ key: 'welcome', label: 'Welcome' }
	];

	function getStepIndex(step: Step): number {
		return steps.findIndex((s) => s.key === step);
	}
</script>

<Dialog open={isOpen} closable={false} size="lg">
	<div>
		<div
			class="flex items-center justify-center gap-2 border-b p-4"
			style="border-color: var(--border-default);"
		>
			{#each steps as step, i (step.key)}
				<div class="flex items-center gap-2">
					<div
						class="flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors"
						class:bg-primary-600={getStepIndex(currentStep) >= i}
						class:text-on-accent={getStepIndex(currentStep) >= i}
						style={getStepIndex(currentStep) < i
							? 'background-color: var(--control-bg); color: var(--text-muted);'
							: ''}
					>
						{#if getStepIndex(currentStep) > i}
							<Icon icon={Check} text="body" />
						{:else}
							{i + 1}
						{/if}
					</div>
					{#if i < steps.length - 1}
						<div
							class="h-0.5 w-8 transition-colors"
							class:bg-primary-600={getStepIndex(currentStep) > i}
							style={getStepIndex(currentStep) <= i
								? 'background-color: var(--border-default);'
								: ''}
						></div>
					{/if}
				</div>
			{/each}
		</div>

		<div class="p-6">
			{#if currentStep === 'profile'}
				<div in:swap>
					<div class="mb-6 text-center">
						<div
							class="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 dark:bg-primary-900/30"
						>
							<Icon icon={User} text="title-1" weight="regular" class="text-primary-600" />
						</div>
						<h2 class="text-xl font-semibold" style="color: var(--text-default);">
							Confirm your profile
						</h2>
						<p class="mt-1" style="color: var(--text-muted);">Make sure your name looks right</p>
					</div>

					<div class="space-y-4">
						<div class="flex gap-4">
							<div class="flex-1">
								<Field label="First name" for="first-name">
									<Input id="first-name" bind:value={firstName} placeholder="First name" />
								</Field>
							</div>
							<div class="flex-1">
								<Field label="Last name" for="last-name">
									<Input id="last-name" bind:value={lastName} placeholder="Last name" />
								</Field>
							</div>
						</div>

						{#if currentUser}
							<div
								class="flex items-center gap-4 rounded-xl p-4"
								style="background-color: var(--control-bg);"
							>
								<Avatar
									user={currentUser}
									alive="always"
									mood={saving ? 'thinking' : 'idle'}
									alt="Profile"
									class="h-14 w-14 rounded-2xl object-cover ring-2 ring-[var(--border-default)]"
								/>
								<div class="min-w-0">
									<p class="font-medium" style="color: var(--text-default);">
										{firstName || currentUser.firstName || 'Your'}
										{lastName || currentUser.lastName || 'Name'}
									</p>
									<p
										class="truncate text-sm"
										style="color: var(--text-muted);"
										{@attach tip(() => currentUser.email)}
									>
										{currentUser.email}
									</p>
								</div>
							</div>
						{/if}
					</div>

					<div class="mt-6 flex gap-3">
						<Button variant="secondary" class="flex-1" onclick={handleProfileSkip}>Skip</Button>
						<Button variant="primary" class="flex-1" onclick={handleProfileSave} loading={saving}>
							Continue
							<Icon icon={ArrowRight} text="body" />
						</Button>
					</div>
				</div>
			{:else if currentStep === 'github'}
				<div in:swap>
					<div class="mb-6 text-center">
						<div
							class="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-900 dark:bg-white"
						>
							<Icon
								icon={GithubMark}
								text="title-1"
								weight="regular"
								class="text-white dark:text-gray-900"
							/>
						</div>
						<h2 class="text-xl font-semibold" style="color: var(--text-default);">
							Connect GitHub
						</h2>
						<p class="mt-1" style="color: var(--text-muted);">
							Deploy directly from your repositories
						</p>
					</div>

					{#if checkingGithub}
						<div class="flex justify-center py-8">
							<Icon
								icon={Loader2}
								text="display"
								weight="regular"
								class="animate-spin text-primary-600"
							/>
						</div>
					{:else if githubLinked}
						<div class="rounded-card bg-sunken p-4 shadow-[var(--shadow-raised)]">
							<div class="flex items-center gap-3">
								<div
									class="flex h-10 w-10 items-center justify-center rounded-full"
									style="background-color: color-mix(in srgb, var(--online-indicator) 15%, transparent);"
								>
									<Icon
										icon={Check}
										text="title-3"
										weight="regular"
										style="color: var(--success-muted);"
									/>
								</div>
								<div>
									<p class="font-medium" style="color: var(--text-default);">GitHub connected</p>
									{#if githubUsername}
										<p class="text-sm" style="color: var(--text-muted);">
											@{githubUsername}
										</p>
									{/if}
								</div>
							</div>
						</div>

						<div class="mt-6">
							<Button variant="primary" class="w-full" onclick={handleGithubNext}>
								Continue
								<Icon icon={ArrowRight} text="body" />
							</Button>
						</div>
					{:else}
						<div class="space-y-4">
							<div class="rounded-card border border-dashed border-edge-strong p-4 text-center">
								<Icon
									icon={GithubMark}
									text="display"
									weight="regular"
									class="mx-auto"
									style="color: var(--text-muted);"
								/>
								<p class="mt-3 text-sm" style="color: var(--text-muted);">
									Sign in with GitHub to deploy from your repositories. You can deploy any
									repository your GitHub account can see.
								</p>
							</div>

							<div class="rounded-card bg-sunken p-4 shadow-[var(--shadow-raised)]">
								<p class="text-sm font-medium" style="color: var(--text-default);">
									With GitHub you can:
								</p>
								<ul class="mt-2 list-disc pl-4 text-sm" style="color: var(--text-muted);">
									<li>Deploy directly from your repositories</li>
									<li>Auto-build images from commits</li>
									<li>View deployment history with commit info</li>
								</ul>
							</div>
						</div>

						<div class="mt-6 flex gap-3">
							<Button variant="secondary" class="flex-1" onclick={handleGithubSkip}>
								{githubAvailable ? 'Skip for now' : 'Continue'}
							</Button>
							<Button
								variant="primary"
								class="flex-1"
								disabled={!githubAvailable}
								onclick={handleLinkGithub}
							>
								<Icon icon={Link2} text="body" />
								Connect GitHub
							</Button>
						</div>
					{/if}
				</div>
			{:else if currentStep === 'welcome'}
				<div in:swap>
					<div class="text-center">
						<div
							class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-100 dark:bg-primary-900/30"
						>
							<Icon icon={PartyPopper} text="display" weight="regular" class="text-primary-600" />
						</div>
						<h2 class="text-2xl font-bold" style="color: var(--text-default);">You're all set</h2>
						{#if organization}
							<p class="mt-2" style="color: var(--text-muted);">
								Welcome to <strong>{organization.name}</strong>. You're ready to start deploying.
							</p>
						{:else}
							<p class="mt-2" style="color: var(--text-muted);">
								You're ready to start using Orchard.
							</p>
						{/if}

						<div class="mt-8 rounded-card bg-sunken p-4 shadow-[var(--shadow-raised)] text-left">
							<p class="text-sm font-medium" style="color: var(--text-default);">To get started:</p>
							<ul class="mt-2 space-y-2 text-sm" style="color: var(--text-muted);">
								<li class="flex items-start gap-2">
									<span
										class="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-600 text-xs text-on-accent"
										>1</span
									>
									Create a project to organize your apps
								</li>
								<li class="flex items-start gap-2">
									<span
										class="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-600 text-xs text-on-accent"
										>2</span
									>
									Add an app and configure it
								</li>
								<li class="flex items-start gap-2">
									<span
										class="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-600 text-xs text-on-accent"
										>3</span
									>
									Deploy and watch your app go live
								</li>
							</ul>
						</div>

						<Button variant="primary" class="mt-6 w-full" onclick={handleComplete}>
							Get started
							<Icon icon={ArrowRight} text="body" />
						</Button>
					</div>
				</div>
			{/if}
		</div>
	</div>
</Dialog>
