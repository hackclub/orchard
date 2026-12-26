<script lang="ts">
	import './home-page.css';
	import AuthShell from '$lib/components/patterns/AuthShell.svelte';
	import { Alert, Button, Card, EmptyState, Input, Metric } from '@orchardlabs/ui';
	import { SignInFlow } from '$lib/components/login';
	import type { LoginProvider, DiscoveredOrg } from '$lib/components/login';
	import { page } from '$app/stores';
	import { dev } from '$app/environment';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { takeReturnTo } from '$lib/utils/url-secrets';
	import { get } from 'svelte/store';
	import {
		user,
		isSignedIn,
		apiFetch,
		selectedOrganization,
		organizations,
		toasts,
		pendingInvitations,
		showPendingInvitationsModal,
		authConfig
	} from '$lib/stores';
	import type { User } from '$lib/stores';
	import {
		Plus,
		Users,
		FolderKanban,
		Rocket,
		Database,
		Globe,
		ArrowRight,
		Search,
		Sparkles
	} from 'lucide-svelte';

	interface Workspace {
		id: string;
		name: string;
		slug: string;
		description?: string;
		organizationId: string;
		organization?: { slug: string };
		members?: unknown[];
		projects?: unknown[];
		_count?: {
			members: number;
			projects: number;
		};
		createdAt: string;
	}

	let workspaces = $state<Workspace[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);

	let deploymentCount = $state(0);
	let databaseCount = $state(0);
	let ingressCount = $state(0);

	let greeting = $derived.by(() => {
		const hour = new Date().getHours();
		if (hour < 12) return 'Good morning';
		if (hour < 18) return 'Good afternoon';
		return 'Good evening';
	});

	let userName = $derived.by(() => {
		const u = $user;
		if (!u) return '';
		return u.firstName || u.name || u.username || u.email?.split('@')[0] || '';
	});
	let bloom = $state(false);
	let landed = $state(false);
	let landing = $state(false);

	// Sign-in options come from the API: instance-wide identity providers an
	// admin configured, plus the env-configured one when there is one. Nothing
	// about which providers exist is baked into this page.
	let providers = $state<LoginProvider[]>([]);
	let providersLoaded = $state(false);
	let loginEmail = $state('');
	let loginCode = $state('');
	let discovered = $state<DiscoveredOrg | null>(null);
	let ssoEnforced = $state<boolean | null>(null);

	const emailAccess = $derived(
		ssoEnforced === false || (providersLoaded && !providers.length)
			? 'open'
			: ssoEnforced
				? 'tucked'
				: 'loading'
	);

	async function fetchProviders() {
		try {
			const res = await apiFetch('/apiv1/sso/providers');
			if (res.ok) providers = await res.json();
		} catch {
			providers = [];
		} finally {
			providersLoaded = true;
		}
	}

	/**
	 * Work-email routing: if the address belongs to an org running its own
	 * IdP, hand the sign-in over to that org's login page instead of emailing
	 * a code that its enforcement policy would reject anyway.
	 */
	async function routeToOrgSso(email: string): Promise<boolean> {
		try {
			const res = await apiFetch('/apiv1/sso/discover', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email })
			});
			if (!res.ok) return false;
			const data = await res.json();
			if (!data?.organization) return false;
			discovered = data.organization as DiscoveredOrg;
			if (discovered.enforced) {
				await goto(discovered.loginUrl);
				return true;
			}
			return false;
		} catch {
			return false;
		}
	}

	async function fetchWorkspaces() {
		loading = true;
		error = null;

		try {
			const [wsRes, depRes, dbRes, ingRes] = await Promise.all([
				apiFetch('/apiv1/projects'),
				apiFetch('/apiv1/deployments').catch(() => null),
				apiFetch('/apiv1/databases').catch(() => null),
				apiFetch('/apiv1/ingresses').catch(() => null)
			]);

			if (!wsRes.ok) {
				throw new Error("Couldn't load workspaces");
			}
			workspaces = await wsRes.json();

			if (depRes?.ok) {
				const deps = await depRes.json();
				deploymentCount = Array.isArray(deps) ? deps.length : 0;
			}
			if (dbRes?.ok) {
				const dbs = await dbRes.json();
				databaseCount = Array.isArray(dbs) ? dbs.length : 0;
			}
			if (ingRes?.ok) {
				const ings = await ingRes.json();
				ingressCount = Array.isArray(ings) ? ings.length : 0;
			}
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't load workspaces";
		} finally {
			loading = false;
		}
	}

	// Filter workspaces by selected organization
	let organizationWorkspaces = $derived.by(() => {
		if (!$selectedOrganization) return workspaces;
		return workspaces.filter((w) => w.organizationId === $selectedOrganization.id);
	});

	let searchQuery = $state('');

	let filteredWorkspaces = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();
		if (!query) return organizationWorkspaces;
		return organizationWorkspaces.filter((workspace) => {
			const name = workspace.name.toLowerCase();
			const slug = workspace.slug.toLowerCase();
			const description = workspace.description?.toLowerCase() ?? '';
			return name.includes(query) || slug.includes(query) || description.includes(query);
		});
	});

	function projectPath(project: Workspace) {
		const orgSlug = project.organization?.slug ?? $selectedOrganization?.slug;
		return orgSlug ? `/${orgSlug}/projects/${project.slug}` : '/';
	}

	function handleWorkspaceClick(event: MouseEvent, project: Workspace) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
			return;
		}

		event.preventDefault();
		goto(projectPath(project));
	}

	async function enterDashboard() {
		if (!organizations.getDefaultSlug()) await refreshUserContext(true);
		const slug = organizations.getDefaultSlug();
		if (slug) {
			await goto(`/${slug}`, { replaceState: true });
			return;
		}
		await fetchWorkspaces();
	}

	onMount(() => {
		if ($isSignedIn) {
			if ($user?.setupCompleted === false) {
				goto('/setup', { replaceState: true });
				return;
			}
			void enterDashboard();
		} else {
			loading = false;
			fetchProviders();
			authConfig
				.load()
				.then((config) => {
					ssoEnforced = config.ssoEnforced;
				})
				.catch(() => {
					ssoEnforced = false;
				});

			// A link minted by `orchardctl login` on the host lands here with
			// both halves in the query string; redeeming it is the panel's job.
			const params = new URLSearchParams(window.location.search);
			const linkEmail = params.get('email');
			const linkCode = params.get('code');
			if (linkEmail && linkCode) {
				loginEmail = linkEmail;
				loginCode = linkCode;
				history.replaceState(null, '', window.location.pathname);
			}
		}
	});

	async function refreshUserContext(skipUserFetch = false) {
		if (!skipUserFetch) {
			await user.fetchUser();
		}

		if (get(isSignedIn)) {
			try {
				const response = await apiFetch('/apiv1/organizations/user');
				if (response.ok) {
					const orgs = await response.json();
					organizations.set(orgs);
					organizations.initializeSelected();
				}
			} catch (err) {
				console.error('Failed to refresh organizations after sign-in', err);
			}
		}
	}

	async function handlePostAuth(message: string, signedInUser?: User, settle?: Promise<void>) {
		landing = true;
		try {
			await finishSignIn(message, signedInUser, settle);
		} finally {
			landing = false;
		}
	}

	async function finishSignIn(message: string, signedInUser?: User, settle?: Promise<void>) {
		if (signedInUser) {
			user.set(signedInUser);
		}

		await refreshUserContext(Boolean(signedInUser));

		if (get(isSignedIn)) {
			const currentUser = get(user);

			await settle;
			if (currentUser?.setupCompleted === false) {
				await goto('/setup', { replaceState: true });
				return;
			}

			const back = takeReturnTo();
			if (back) {
				toasts.add({ title: message, color: 'success' });
				await goto(back, { replaceState: true });
				return;
			}

			const pending = await pendingInvitations.fetchPending();
			if (pending.length > 0) {
				showPendingInvitationsModal.show();
			}

			const slug = organizations.getDefaultSlug();
			if (slug) {
				toasts.add({ title: message, color: 'success' });
				await goto(`/${slug}`, { replaceState: true });
				return;
			}
		}

		toasts.add({
			title: message,
			color: 'success'
		});
	}

	const stats = $derived([
		{ label: 'Projects', value: organizationWorkspaces.length, icon: FolderKanban },
		{ label: 'Apps', value: deploymentCount, icon: Rocket },
		{ label: 'Databases', value: databaseCount, icon: Database },
		{ label: 'Domains', value: ingressCount, icon: Globe }
	]);
</script>

<svelte:head>
	{#if !$isSignedIn}<title>Sign in to Orchard</title>{/if}
</svelte:head>

{#snippet orgHint()}
	{#if discovered}
		<Button variant="ghost" size="sm" href={discovered.loginUrl}>
			Sign in through {discovered.name} instead
		</Button>
	{/if}
{/snippet}

{#if !$isSignedIn || landing}
	<AuthShell {bloom} {landed} guides={dev && $page.url.searchParams.has('guides')}>
		{#snippet wordmark()}
			<img src="/logo/logofulldm.svg" alt="Orchard" />
		{/snippet}
		{#snippet headline()}sign in to <em class="logotype">Orchard</em>.{/snippet}
		<SignInFlow
			title="Sign in"
			subtitle={$page.url.host}
			{providers}
			{providersLoaded}
			{emailAccess}
			revealLabel="Sign in as an administrator"
			policy="This instance requires single sign-on."
			bind:email={loginEmail}
			bind:bloom
			bind:landed
			initialCode={loginCode}
			onAuthenticated={handlePostAuth}
			onSsoRedirect={routeToOrgSso}
			aside={discovered && !discovered.enforced ? orgHint : undefined}
		/>
	</AuthShell>
{:else}
	<div class="hp">
		<div class="hp-grid-bg"></div>
		<div class="hp-topbar">
			<div>
				<h1 class="hp-greeting">{greeting}{userName ? `, ${userName}` : ''}</h1>
			</div>
			{#if $selectedOrganization}
				<Button variant="primary" icon={Plus} href={`/${$selectedOrganization.slug}/new`}>
					New app
				</Button>
			{/if}
		</div>

		{#if error}
			<div class="hp-error"><Alert tone="error" title={error} /></div>
		{/if}

		{#if loading}
			<div class="hp-stats">
				{#each Array(4) as _, i (i)}
					<Card>
						<div class="hp-stat">
							<div class="hp-bone" style="width: 2.25rem; height: 2.25rem;"></div>
							<div class="hp-bone" style="width: 4rem; height: 2rem;"></div>
						</div>
					</Card>
				{/each}
			</div>
			<div class="hp-grid">
				{#each Array(4) as _, i (i)}
					<Card padding="lg">
						<div class="hp-card">
							<div class="hp-card-top">
								<div class="hp-bone hp-bone--icon"></div>
							</div>
							<div class="hp-card-body">
								<div class="hp-bone hp-bone--title"></div>
								<div class="hp-bone hp-bone--desc"></div>
							</div>
							<div class="hp-card-footer">
								<div class="hp-bone hp-bone--badge"></div>
								<div class="hp-bone hp-bone--badge"></div>
							</div>
						</div>
					</Card>
				{/each}
			</div>
		{:else}
			<div class="hp-stats">
				{#each stats as stat (stat.label)}
					<Card>
						<div class="hp-stat">
							<span class="hp-stat-icon"><stat.icon size={18} /></span>
							<Metric label={stat.label} value={stat.value} size="sm" />
						</div>
					</Card>
				{/each}
			</div>

			<div class="hp-section">
				<div class="hp-section-header">
					<h2 class="hp-section-title">Projects</h2>
					{#if organizationWorkspaces.length > 3}
						<div class="hp-search">
							<Input
								type="search"
								icon={Search}
								placeholder="Filter"
								label="Filter projects"
								bind:value={searchQuery}
							/>
						</div>
					{/if}
				</div>

				{#if !organizationWorkspaces.length}
					<EmptyState
						title={$selectedOrganization
							? 'Deploy your first app'
							: "You aren't in an organization yet"}
						description={$selectedOrganization
							? 'Projects keep your apps, databases and team together.'
							: 'Ask an administrator to invite you to one.'}
					>
						{#snippet icon()}<Sparkles size={22} />{/snippet}
						{#if $selectedOrganization}
							<Button variant="primary" icon={Plus} href={`/${$selectedOrganization.slug}/new`}>
								New app
							</Button>
						{/if}
					</EmptyState>
				{:else if filteredWorkspaces.length}
					<div class="hp-grid">
						{#each filteredWorkspaces as workspace (workspace.id)}
							<Card
								href={projectPath(workspace)}
								onclick={(event) => handleWorkspaceClick(event, workspace)}
								padding="lg"
							>
								<div class="hp-card">
									<div class="hp-card-top">
										<div class="hp-card-icon">
											<FolderKanban size={18} />
										</div>
										<div class="hp-card-arrow">
											<ArrowRight size={14} />
										</div>
									</div>
									<div class="hp-card-body">
										<span class="hp-card-name" title={workspace.name}>{workspace.name}</span>
										{#if workspace.description}
											<span class="hp-card-desc">{workspace.description}</span>
										{/if}
									</div>
									<div class="hp-card-footer">
										<span class="hp-card-count">
											<FolderKanban size={11} />
											{workspace._count?.projects ?? workspace.projects?.length ?? 0}
										</span>
										<span class="hp-card-count">
											<Users size={11} />
											{workspace._count?.members ?? workspace.members?.length ?? 0}
										</span>
									</div>
								</div>
							</Card>
						{/each}
					</div>
				{:else}
					<EmptyState title={`No projects match “${searchQuery}”`} />
				{/if}
			</div>
		{/if}
	</div>
{/if}
