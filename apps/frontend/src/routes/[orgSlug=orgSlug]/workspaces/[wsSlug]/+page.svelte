<script lang="ts">
	import { sharedPart } from '$lib/utils/shared-parts';
	import Reveal from '$lib/components/Reveal.svelte';
	import { group, lift } from '@orchardlabs/ui/motion';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { backdrop, fromTrigger } from '$lib/utils/transitions';
	import {
		Breadcrumbs,
		Button,
		Combobox,
		Dropdown,
		EmptyState,
		Skeleton,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { onDestroy, onMount } from 'svelte';
	import { apiFetch, user, toasts, selectedOrganization, subscribeOrgEvents } from '$lib/stores';
	import { mergeAttrs } from 'melt';
	import { SpatialMenu } from 'melt/builders';
	import {
		Plus,
		FolderKanban,
		Calendar,
		User,
		Trash2,
		UserPlus,
		LogOut,
		Check,
		X,
		Users
	} from '@lucide/svelte';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';

	interface Project {
		id: string;
		name: string;
		slug: string;
		description?: string;
		repositoryUrl?: string;
		_count?: {
			deployments: number;
		};
		members?: Member[];
	}

	interface Member {
		id: string;
		role: {
			name: string;
		};
		user: {
			id: string;
			firstName?: string;
			lastName?: string;
			email: string;
			imageUrl?: string;
		};
	}

	interface Workspace {
		id: string;
		name: string;
		slug: string;
		description?: string;
		createdAt: string;
		createdBy?: {
			firstName?: string;
			lastName?: string;
			email: string;
		};
		projects?: Project[];
		members?: Member[];
		organization?: {
			id: string;
			name: string;
			slug: string;
		};
	}

	interface OrgMember {
		id: string;
		userId: string;
		role: 'owner' | 'admin' | 'member' | 'guest';
		user: {
			id: string;
			email: string;
			firstName?: string;
			lastName?: string;
			imageUrl?: string;
		};
	}

	const SAMPLE_PROJECTS: Project[] = [1, 2, 3, 4].map((n) => ({
		id: `sample-${n}`,
		name: 'Project name',
		slug: `sample-${n}`,
		description: 'What this project is for',
		_count: { deployments: 3 }
	}));
	const SAMPLE_MEMBERS: Member[] = [1, 2, 3].map((n) => ({
		id: `sample-${n}`,
		role: { name: 'member' },
		user: { id: `sample-${n}`, firstName: 'Member', email: 'member@example.com' }
	}));
	const SAMPLE: Workspace = {
		id: 'sample',
		name: 'Workspace name',
		slug: 'sample',
		createdAt: new Date().toISOString(),
		createdBy: { firstName: 'Member', email: 'member@example.com' },
		projects: SAMPLE_PROJECTS,
		members: SAMPLE_MEMBERS
	};

	const projectMenu = new SpatialMenu<Project>({
		wrap: true,
		crossAxis: true
	});

	let workspace = $state<Workspace | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let projectSearch = $state('');
	let searchInput = $state<HTMLInputElement>();
	let deleteError = $state<string | null>(null);
	let deletingWorkspace = $state(false);
	let orgMembers = $state<OrgMember[]>([]);
	let loadingOrgMembers = $state(false);
	let orgMembersFailed = $state(false);
	let showInviteDialog = $state(false);
	let selectedUserId = $state<string>('');
	let selectedRoleId = $state<string>('');
	let inviting = $state(false);
	let joining = $state(false);
	let leaving = $state(false);
	let showLeaveModal = $state(false);
	let showDeleteWorkspaceModal = $state(false);
	let roles = $state<Array<{ id: string; name: string }>>([]);
	let currentOrgMembership = $state<OrgMember | null>(null);

	const availableMembers = $derived(
		orgMembers.filter((om) => !workspace?.members?.some((m) => m.user.id === om.user.id))
	);
	const currentUserId = $derived($user?.id);
	const currentUserMember = $derived.by(() => {
		if (!workspace || !currentUserId) return null;
		return workspace.members?.find((m) => m.user.id === currentUserId);
	});
	const isWorkspaceAdmin = $derived(currentUserMember?.role?.name === 'admin');
	const isOrgAdminOrOwner = $derived(
		currentOrgMembership &&
			(currentOrgMembership.role === 'owner' || currentOrgMembership.role === 'admin')
	);
	const canManageMembers = $derived(isWorkspaceAdmin || isOrgAdminOrOwner);
	const isMember = $derived(!!currentUserMember);

	let filteredProjects = $derived.by(() => {
		const list = workspace?.projects ?? [];
		const query = projectSearch.trim().toLowerCase();
		if (!query) return list;
		return list.filter((project) => {
			const name = project.name.toLowerCase();
			const slugMatch = project.slug.toLowerCase();
			const description = project.description?.toLowerCase() ?? '';
			return name.includes(query) || slugMatch.includes(query) || description.includes(query);
		});
	});

	const wsSlug = $derived($page.params.wsSlug);
	const orgSlug = $derived($page.params.orgSlug);

	async function fetchWorkspace() {
		if (!workspace) loading = true;
		error = null;

		try {
			const response = await apiFetch(`/apiv1/workspaces/slug/${wsSlug}`);
			if (!response.ok) {
				throw new Error("Couldn't load workspace");
			}
			workspace = await response.json();

			// If workspace has a project with the same slug, redirect to the project page
			// This merges the workspace/project abstraction for the user
			const matchingProject = workspace?.projects?.find((p) => p.slug === wsSlug);
			if (matchingProject) {
				goto(`/${orgSlug}/workspaces/${wsSlug}/projects/${matchingProject.slug}`, {
					replaceState: true
				});
				return;
			}

			// If workspace has exactly one project, redirect to it
			if (workspace?.projects?.length === 1) {
				goto(`/${orgSlug}/workspaces/${wsSlug}/projects/${workspace.projects[0].slug}`, {
					replaceState: true
				});
				return;
			}
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't load workspace";
		} finally {
			loading = false;
		}
	}

	async function fetchRoles() {
		try {
			const response = await apiFetch('/apiv1/workspaces/roles');
			if (response.ok) {
				roles = await response.json();
			}
		} catch (e) {
			console.error('Failed to fetch roles:', e);
		}
	}

	async function fetchOrgMembers() {
		if (!workspace?.organization?.id) return;

		loadingOrgMembers = true;
		orgMembersFailed = false;
		try {
			const response = await apiFetch(`/apiv1/organizations/${workspace.organization.id}/members`);
			if (response.ok) {
				orgMembers = await response.json();
			} else {
				orgMembersFailed = true;
				console.error('Failed to fetch org members:', response.status, await response.text());
			}
		} catch (e) {
			orgMembersFailed = true;
			console.error('Failed to fetch org members:', e);
		} finally {
			loadingOrgMembers = false;
		}
	}

	async function fetchCurrentOrgMembership() {
		if (!workspace?.organization?.id) return;

		try {
			const response = await apiFetch(
				`/apiv1/organizations/${workspace.organization.id}/members/me`
			);
			if (response.ok) {
				currentOrgMembership = await response.json();
			}
		} catch (e) {
			console.error('Failed to fetch current org membership:', e);
		}
	}

	async function addMember() {
		if (!workspace || !selectedUserId || !selectedRoleId || inviting) return;

		inviting = true;
		try {
			const response = await apiFetch(`/apiv1/workspaces/${workspace.id}/members`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					userId: selectedUserId,
					roleId: selectedRoleId
				})
			});

			if (!response.ok) {
				const data = await response.json();
				throw new Error(data.message || "Couldn't add member");
			}

			toasts.add({
				title: 'Member added',
				color: 'success'
			});

			showInviteDialog = false;
			selectedUserId = '';
			selectedRoleId = '';
			fetchWorkspace();
		} catch (e) {
			toasts.add({
				title: "Couldn't add member",
				description: e instanceof Error ? e.message : "Couldn't add member",
				color: 'error'
			});
		} finally {
			inviting = false;
		}
	}

	async function joinWorkspace() {
		if (!workspace || joining) return;

		joining = true;
		try {
			const response = await apiFetch(`/apiv1/workspaces/${workspace.id}/join`, {
				method: 'POST'
			});

			if (!response.ok) {
				const data = await response.json();
				const errorMessage = data.message || "Couldn't join workspace";

				if (errorMessage.includes('already a member')) {
					toasts.add({
						title: 'Already a member',
						description: 'Refreshing workspace…',
						color: 'info'
					});
					await fetchWorkspace();
					return;
				}

				throw new Error(errorMessage);
			}

			toasts.add({
				title: 'Joined workspace',
				color: 'success'
			});

			await fetchWorkspace();
		} catch (e) {
			toasts.add({
				title: "Couldn't join workspace",
				description: e instanceof Error ? e.message : "Couldn't join workspace",
				color: 'error'
			});
		} finally {
			joining = false;
		}
	}

	async function leaveWorkspace() {
		if (!workspace || leaving) return;

		leaving = true;
		try {
			const response = await apiFetch(`/apiv1/workspaces/${workspace.id}/leave`, {
				method: 'POST'
			});

			if (!response.ok) {
				const data = await response.json();
				throw new Error(data.message || "Couldn't leave workspace");
			}

			toasts.add({
				title: 'Left workspace',
				color: 'success'
			});

			goto(`/${orgSlug}`);
		} catch (e) {
			toasts.add({
				title: "Couldn't leave workspace",
				description: e instanceof Error ? e.message : "Couldn't leave workspace",
				color: 'error'
			});
		} finally {
			leaving = false;
		}
	}

	let unsub: (() => void) | null = null;
	let subscribedOrgId: string | null = null;
	let refreshTimer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		const id = $selectedOrganization?.id ?? null;
		if (!id || id === subscribedOrgId) return;
		subscribedOrgId = id;
		unsub?.();
		unsub = subscribeOrgEvents(id, (ev) => {
			if (ev.type === 'deployment.metrics' || ev.type === 'heartbeat') return;
			if (refreshTimer) return;
			refreshTimer = setTimeout(() => {
				refreshTimer = null;
				fetchWorkspace();
			}, 2000);
		});
	});

	onDestroy(() => {
		unsub?.();
		if (refreshTimer) clearTimeout(refreshTimer);
	});

	async function load() {
		await user.fetchUser();
		await fetchWorkspace();
		await fetchRoles();
		await fetchCurrentOrgMembership();
	}

	onMount(load);

	function openProject(projectSlug: string) {
		return goto(`/${orgSlug}/workspaces/${wsSlug}/projects/${projectSlug}`);
	}

	function handleProjectClick(event: MouseEvent, projectSlug: string) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
			return;
		}

		event.preventDefault();
		openProject(projectSlug);
	}

	async function deleteWorkspace() {
		if (!workspace || deletingWorkspace) return;

		deletingWorkspace = true;
		deleteError = null;

		try {
			const response = await apiFetch(`/apiv1/workspaces/${workspace.id}`, {
				method: 'DELETE'
			});

			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't delete workspace");
			}

			goto(`/${orgSlug}`);
		} catch (e) {
			deleteError = e instanceof Error ? e.message : "Couldn't delete workspace";
		} finally {
			deletingWorkspace = false;
		}
	}

	const moves = rowMotion(() => projectSearch);
</script>

{#snippet stats(workspace: Workspace)}
	<div class="ws-stats">
		<div class="ws-stat">
			<Icon icon={FolderKanban} text="body" />
			<span class="ws-stat-value">{workspace.projects?.length ?? 0}</span>
			<span class="ws-stat-label">Projects</span>
		</div>
		<div class="ws-stat">
			<Icon icon={Users} text="body" />
			<span class="ws-stat-value">{workspace.members?.length ?? 0}</span>
			<span class="ws-stat-label">Members</span>
		</div>
		<div class="ws-stat">
			<Icon icon={Calendar} text="body" />
			<span class="ws-stat-label">{new Date(workspace.createdAt).toLocaleDateString()}</span>
		</div>
		{#if workspace.createdBy}
			<div class="ws-stat">
				<Icon icon={User} text="body" />
				<span class="ws-stat-label"
					>by {workspace.createdBy.firstName || workspace.createdBy.email}</span
				>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet projectCard(project: Project)}
	<div class="ws-project-card-top">
		<div class="ws-project-icon">
			<Icon icon={FolderKanban} box={48} />
		</div>
		<div class="ws-project-deploy-badge">
			<span class="ws-project-deploy-count">
				{project._count?.deployments ?? 0}
			</span>
			<span>apps</span>
		</div>
	</div>
	<div class="ws-project-card-body">
		<span
			class="ws-project-name"
			{@attach sharedPart('name', `/${orgSlug}/workspaces/${wsSlug}/projects/${project.slug}`)}
			>{project.name}</span
		>
		{#if project.description}
			<span class="ws-project-desc">{project.description}</span>
		{/if}
	</div>
{/snippet}

{#snippet person(member: Member)}
	{#if member.user.imageUrl}
		<img
			src={member.user.imageUrl}
			alt={member.user.firstName || member.user.email}
			class="ws-team-avatar"
		/>
	{:else}
		<div class="ws-team-avatar-fallback">
			{member.user.firstName?.[0] || member.user.email[0].toUpperCase()}
		</div>
	{/if}
	<span class="ws-team-name">{member.user.firstName || member.user.email.split('@')[0]}</span>
	<span class="ws-team-role">{member.role.name}</span>
{/snippet}

<div class="ws-page page-measure">
	{#if error && workspace}
		<div class="ws-error">{error}</div>
	{/if}

	{#if loading}
		<span class="sr-only" role="status">Loading workspace</span>
		<Skeleton class="mb-4">
			<Breadcrumbs crumbs={[{ label: 'Home', href: `/${orgSlug}` }, { label: SAMPLE.name }]} />
		</Skeleton>
		<div class="ws-header">
			<Skeleton>
				<div class="ws-header-top">
					<div class="ws-header-info"><p class="ws-title">{SAMPLE.name}</p></div>
					<Button variant="danger" icon={Trash2}>Delete</Button>
				</div>
			</Skeleton>
		</div>
		<Skeleton>{@render stats(SAMPLE)}</Skeleton>
		<div class="ws-projects-header">
			<h2 class="ws-section-title">Projects</h2>
			<div class="ws-projects-toolbar">
				<Button variant="primary" icon={Plus} href="/{orgSlug}/workspaces/{wsSlug}/projects/new"
					>New project</Button
				>
			</div>
		</div>
		<Skeleton>
			<div class="ws-project-grid">
				{#each SAMPLE_PROJECTS as project (project.id)}
					<div class="ws-project-card">{@render projectCard(project)}</div>
				{/each}
			</div>
			<div class="ws-team">
				<div class="ws-team-header">
					<p class="ws-team-title"><Icon icon={Users} text="footnote" />Team (3)</p>
					<div class="ws-team-actions">
						<Button variant="secondary" size="sm" icon={UserPlus}>Add</Button>
					</div>
				</div>
				<div class="ws-team-avatars">
					{#each SAMPLE_MEMBERS as member (member.id)}
						<div class="ws-team-member">{@render person(member)}</div>
					{/each}
				</div>
			</div>
		</Skeleton>
	{:else if error && !workspace}
		<EmptyState kind="error" title="Couldn't load this workspace" onretry={load} />
	{:else if workspace}
		<div class="mb-4">
			<Breadcrumbs crumbs={[{ label: 'Home', href: `/${orgSlug}` }, { label: workspace.name }]} />
		</div>

		<div class="ws-header">
			<div class="ws-header-top">
				<div class="ws-header-info">
					<h1 class="ws-title" {@attach sharedPart('name', `/${orgSlug}/workspaces/${wsSlug}`)}>
						{workspace.name}
					</h1>
					{#if workspace.description}
						<p class="ws-description">{workspace.description}</p>
					{/if}
				</div>
				{#if canManageMembers}
					<Button
						variant="danger"
						loading={deletingWorkspace}
						icon={Trash2}
						onclick={() => {
							showDeleteWorkspaceModal = true;
						}}>Delete</Button
					>
				{/if}
			</div>
			{#if deleteError}
				<Reveal>
					<div class="ws-error" style="margin-top: var(--space-3);">{deleteError}</div>
				</Reveal>
			{/if}
		</div>

		{@render stats(workspace)}

		<div class="ws-projects-header">
			<h2 class="ws-section-title">Projects</h2>
			<div class="ws-projects-toolbar">
				{#if workspace.projects?.length}
					<div class="ws-project-search-bar" {...projectMenu.root}>
						<input
							type="search"
							placeholder="Search projects"
							class="ws-search-input"
							bind:value={projectSearch}
							bind:this={searchInput}
							{...projectMenu.input}
						/>
					</div>
				{/if}
				<Button variant="primary" icon={Plus} href="/{orgSlug}/workspaces/{wsSlug}/projects/new"
					>New project</Button
				>
			</div>
		</div>

		{#if !workspace.projects?.length}
			<Reveal still={moves.still}>
				<div class="mb-6">
					<EmptyState title="No projects yet">
						{#snippet icon()}<Icon icon={FolderKanban} />{/snippet}
						<Button variant="primary" icon={Plus} href="/{orgSlug}/workspaces/{wsSlug}/projects/new"
							>Create project</Button
						>
					</EmptyState>
				</div>
			</Reveal>
		{:else if filteredProjects.length}
			<Reveal still={moves.still}>
				<div class="ws-project-grid" {@attach moves.reflow} {@attach group('dim')}>
					{#each filteredProjects as project (project.id)}
						{@const href = `/${orgSlug}/workspaces/${wsSlug}/projects/${project.slug}`}
						{@const item = projectMenu.getItem(project, {
							onSelect: () => openProject(project.slug)
						})}
						<a
							in:moves.arrive
							out:moves.depart
							{@attach lift('card')}
							class="ws-project-card"
							class:is-highlighted={item.highlighted}
							{...mergeAttrs(item.attrs, {
								href,
								onclick: (event: Event) => handleProjectClick(event as MouseEvent, project.slug)
							})}
						>
							{@render projectCard(project)}
						</a>
					{/each}
				</div>
			</Reveal>
		{:else}
			<Reveal still={moves.still}>
				<div class="mb-6">
					<EmptyState
						kind="filtered"
						title="No projects match “{projectSearch.trim()}”"
						clearLabel="Clear search"
						onclear={() => {
							projectSearch = '';
							searchInput?.focus();
						}}
					/>
				</div>
			</Reveal>
		{/if}

		<div class="ws-team">
			<div class="ws-team-header">
				<h3 class="ws-team-title">
					<Icon icon={Users} text="footnote" />
					Team ({workspace.members?.length ?? 0})
				</h3>
				<div class="ws-team-actions">
					{#if $user && currentUserId}
						{#if !isMember}
							<Button
								variant="primary"
								size="sm"
								loading={joining}
								icon={Check}
								onclick={joinWorkspace}>Join</Button
							>
						{:else if !isWorkspaceAdmin}
							<Button
								variant="ghost"
								size="sm"
								loading={leaving}
								icon={LogOut}
								onclick={() => {
									showLeaveModal = true;
								}}>Leave</Button
							>
						{/if}
					{/if}
					{#if canManageMembers}
						<Button
							variant="secondary"
							size="sm"
							icon={UserPlus}
							onclick={() => {
								showInviteDialog = true;
								fetchOrgMembers();
							}}>Add</Button
						>
					{/if}
				</div>
			</div>

			{#if workspace.members?.length}
				<div class="ws-team-avatars">
					{#each workspace.members as member (member.user.id)}
						<div
							class="ws-team-member"
							{@attach tip(
								() =>
									`${member.user.firstName || ''} ${member.user.lastName || ''} (${
										member.role.name
									})`
							)}
						>
							{@render person(member)}
						</div>
					{/each}
				</div>
			{:else}
				<EmptyState size="sm" title="No members yet">
					{#snippet icon()}<Icon icon={Users} />{/snippet}
				</EmptyState>
			{/if}
		</div>
	{/if}
</div>

{#if showInviteDialog}
	<div
		class="ws-dialog-overlay"
		in:backdrop
		out:backdrop
		onclick={(e) => {
			if (e.target === e.currentTarget) showInviteDialog = false;
		}}
		role="dialog"
		aria-modal="true"
	>
		<div class="ws-dialog" data-material="thick" in:fromTrigger out:fromTrigger>
			<div class="ws-dialog-header">
				<h2>Add member</h2>
				<Button
					variant="ghost"
					icon={X}
					label="Close"
					onclick={() => {
						showInviteDialog = false;
						selectedUserId = '';
						selectedRoleId = '';
					}}
				/>
			</div>

			<div class="ws-dialog-body">
				<div class="ws-field">
					<label class="ws-label">Organization member</label>
					{#if orgMembersFailed && !loadingOrgMembers}
						<EmptyState
							size="sm"
							kind="error"
							title="Couldn't load organization members"
							onretry={fetchOrgMembers}
						/>
					{:else if !loadingOrgMembers && availableMembers.length === 0}
						<EmptyState
							size="sm"
							title="No one left to add"
							description="Every organization member is already in this workspace."
						>
							{#snippet icon()}<Icon icon={Users} />{/snippet}
						</EmptyState>
					{:else}
						<Combobox
							bind:value={selectedUserId}
							loading={loadingOrgMembers}
							disabled={inviting}
							placeholder="Select a member"
							label="Organization member"
							options={availableMembers.map((orgMember) => {
								const name = [orgMember.user.firstName, orgMember.user.lastName]
									.filter(Boolean)
									.join(' ');
								return {
									value: orgMember.user.id,
									label: name || orgMember.user.email,
									description: name ? orgMember.user.email : undefined
								};
							})}
						/>
					{/if}
				</div>

				<div class="ws-field">
					<label class="ws-label">Role</label>
					<Dropdown
						bind:value={selectedRoleId}
						disabled={inviting}
						placeholder="Select a role"
						ariaLabel="Role"
						options={roles.map((role) => ({ value: role.id, label: role.name }))}
					/>
				</div>

				<div class="ws-dialog-actions">
					<Button
						variant="secondary"
						onclick={() => {
							showInviteDialog = false;
							selectedUserId = '';
							selectedRoleId = '';
						}}
						disabled={inviting}>Cancel</Button
					>
					<Button
						variant="primary"
						loading={inviting}
						icon={UserPlus}
						onclick={addMember}
						disabled={!selectedUserId || !selectedRoleId || inviting}>Add member</Button
					>
				</div>
			</div>
		</div>
	</div>
{/if}

{#if workspace}
	<ConfirmModal
		bind:open={showLeaveModal}
		title="Leave this workspace?"
		description="You need a new <strong>invitation</strong> to rejoin this workspace."
		html
		confirmLabel="Leave"
		danger={false}
		onconfirm={leaveWorkspace}
		oncancel={() => {}}
	/>
	<ConfirmModal
		bind:open={showDeleteWorkspaceModal}
		title={`Delete "${workspace.name}"?`}
		description="This permanently <strong>deletes this workspace</strong> and all its projects, apps, databases and domains. You can't undo this."
		html
		confirmLabel="Delete workspace"
		onconfirm={deleteWorkspace}
		oncancel={() => {}}
	/>
{/if}

<style>
	.ws-page {
		--page-w: 52rem;
		padding: var(--space-10) var(--page-gutter) var(--space-12);
	}

	.ws-error {
		padding: var(--space-3) var(--space-4);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		background-color: color-mix(in srgb, var(--error-text-color) 10%, transparent);
		color: var(--error-text-color);
		border: 0;
		margin-bottom: var(--space-6);
	}

	.ws-header {
		margin-bottom: var(--space-6);
	}

	.ws-header-top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--gap-card);
	}

	.ws-header-info {
		flex: 1;
		min-width: 0;
	}

	.ws-title {
		width: fit-content;
		max-width: 100%;
		font-size: var(--text-title-3);
		line-height: var(--lh-title-3);
		font-weight: var(--weight-semibold);
		letter-spacing: var(--track-title-3);
		color: var(--center-channel-color);
		margin: 0;
	}

	.ws-description {
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--surface-muted);
		margin: var(--space-1) 0 0;
	}

	.ws-stats {
		display: flex;
		flex-wrap: wrap;
		gap: var(--gap-related);
		margin-bottom: var(--space-6);
	}

	.ws-stat {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-control);
		corner-shape: var(--corner-capsule);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--surface-muted);
		background-color: color-mix(in srgb, var(--surface-border) 40%, transparent);
	}

	.ws-stat-value {
		font-weight: var(--weight-semibold);
		color: var(--center-channel-color);
	}

	.ws-projects-header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--gap-card);
		margin-bottom: var(--space-4);
	}

	.ws-section-title {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: var(--weight-semibold);
		color: var(--surface-muted);
		margin: 0;
	}

	.ws-projects-toolbar {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		min-width: 0;
		align-items: center;
		gap: var(--gap-related);
	}

	.ws-project-search-bar {
		flex: 0 1 14rem;
		min-width: 0;
	}

	.ws-search-input {
		width: 100%;
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-pill);
		corner-shape: var(--corner-capsule);
		border: 1px solid var(--control-edge);
		background-color: var(--bg-app);
		color: var(--center-channel-color);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
	}

	.ws-search-input::placeholder {
		color: var(--surface-muted);
	}

	.ws-search-input:focus-visible {
		outline: var(--focus-ring-width) solid var(--focus-ring-color);
		outline-offset: 0;
		border-color: transparent;
	}

	.ws-project-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
		gap: var(--gap-row);
		margin-bottom: var(--space-6);
	}

	.ws-project-card {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		padding: var(--card-pad);
		text-decoration: none;
		color: var(--center-channel-color);
		cursor: pointer;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
		--motion-also: box-shadow var(--fade-color) var(--curve-out);
	}

	.ws-project-card.is-highlighted {
		box-shadow: var(--shadow-floating);
	}

	.ws-project-card-top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
	}

	.ws-project-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 3rem;
		height: 3rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		mask: var(--squircle);
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--sidebar-text-active-border) 12%, transparent);
		color: var(--sidebar-text-active-border);
		flex-shrink: 0;
	}

	.ws-project-deploy-badge {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--surface-muted);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--radius-pill);
		background-color: color-mix(in srgb, var(--surface-border) 40%, transparent);
	}

	.ws-project-deploy-count {
		font-weight: var(--weight-semibold);
		color: var(--center-channel-color);
	}

	.ws-project-card-body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
	}

	.ws-project-name {
		width: fit-content;
		max-width: 100%;
		font-size: var(--text-body);
		line-height: var(--lh-body);
		font-weight: var(--weight-semibold);
		color: var(--center-channel-color);
	}

	.ws-project-desc {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--surface-muted);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.ws-team {
		margin-top: var(--space-2);
		padding: var(--card-pad);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
	}

	.ws-team-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--space-3);
	}

	.ws-team-title {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		font-weight: var(--weight-semibold);
		color: var(--surface-muted);
		margin: 0;
	}

	.ws-team-actions {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
	}

	.ws-team-avatars {
		display: flex;
		flex-wrap: wrap;
		gap: var(--gap-related);
	}

	.ws-team-member {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		padding: var(--space-1) var(--space-2) var(--space-1) var(--space-1);
		border-radius: var(--radius-pill);
		background-color: color-mix(in srgb, var(--surface-border) 35%, transparent);
		transition: background-color var(--fade-color) var(--curve-out);
		cursor: default;
	}

	@media (hover: hover) and (pointer: fine) {
		.ws-team-member:hover {
			background-color: color-mix(in srgb, var(--surface-border) 55%, transparent);
		}
	}

	.ws-team-avatar {
		width: 1.375rem;
		height: 1.375rem;
		border-radius: 50%;
		object-fit: cover;
		flex-shrink: 0;
	}

	.ws-team-avatar-fallback {
		width: 1.375rem;
		height: 1.375rem;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		font-weight: var(--weight-semibold);
		background-color: color-mix(in srgb, var(--surface-border) 80%, var(--bg-app));
		color: var(--center-channel-color);
		flex-shrink: 0;
	}

	.ws-team-name {
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		font-weight: var(--weight-semibold);
		color: var(--center-channel-color);
	}

	.ws-team-role {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		color: var(--surface-muted);
		text-transform: capitalize;
	}

	.ws-dialog-overlay {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: rgba(0, 0, 0, 0.5);
		padding: var(--card-pad);
	}

	.ws-dialog {
		width: 100%;
		max-width: 28rem;
		color: var(--center-channel-color);
		border-radius: calc(var(--radius-sheet) * var(--corner-scale));
		corner-shape: var(--corner);
		box-shadow: var(--shadow-overlay);
	}

	.ws-dialog-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--card-pad);
		border-bottom: 1px solid var(--border-default);
		font-weight: var(--weight-semibold);
	}

	.ws-dialog-body {
		padding: var(--card-pad);
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}

	.ws-dialog-actions {
		display: flex;
		gap: var(--gap-related);
		justify-content: flex-end;
		padding-top: var(--space-2);
	}

	.ws-field {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
	}

	.ws-label {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: var(--weight-semibold);
		color: var(--center-channel-color);
	}
</style>
