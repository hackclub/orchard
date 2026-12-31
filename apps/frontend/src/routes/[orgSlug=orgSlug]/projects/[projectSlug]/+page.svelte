<script lang="ts">
	import { carries } from '$lib/utils/shared-parts';
	import {
		Alert,
		Button,
		EmptyState,
		EnvVarEditor,
		ListRow,
		SectionTitle,
		Menu,
		MenuItem,
		Skeleton,
		Tabs,
		resourceStatus,
		List,
		SearchField,
		Breadcrumbs,
		AppIcon,
		Grid,
		GridCell,
		PageHeader,
		PageLayout,
		statusMeta,
		Swap,
		type ProjectSpotlightItem,
		ProjectBackdrop,
		RecentBuilds,
		Icon
	} from '@orchardlabs/ui';
	import { projectMark } from '$lib/components/patterns/ProjectMark.svelte';
	import { recentBuilds, sampleBuilds } from '$lib/components/patterns/builds';
	import { settled } from '$lib/utils/view-transition';
	import { goto, onNavigate } from '$app/navigation';
	import { decorativeMotion } from '$lib/utils/motion.svelte';
	import { holdAmbient } from '@orchardlabs/ui';
	import { page } from '$app/stores';
	import { onDestroy, untrack } from 'svelte';
	import GraftCards from '$lib/grafts/GraftCards.svelte';
	import { createQuery } from '@tanstack/svelte-query';
	import { apiFetch, toasts, subscribeOrgEvents, sseStatusFor, user } from '$lib/stores';
	import { queryClient } from '$lib/query';
	import type { PageData } from './$types';
	import {
		Boxes,
		Ellipsis,
		ExternalLink,
		Flag,
		Layers,
		Palette,
		Plus,
		RotateCw
	} from '@lucide/svelte';
	import DeletedDatabases from '$lib/components/database/DeletedDatabases.svelte';
	import InviteLinkModal from '$lib/components/InviteLinkModal.svelte';
	import { Avatar } from '$lib/components/ui';
	import EntityRow from '$lib/components/patterns/EntityRow.svelte';
	import { fetchAnomalies } from '$lib/components/anomalies/anomalies';
	import type { FailingApp } from '$lib/components/patterns/failing';
	import { EnvironmentSwitcher } from '$lib/components/environment';
	import { buildsQueryOptions } from '$lib/queries/overview';
	import { toBuildItems } from '$lib/components/org-dashboard/build-items';
	import { IMG_ICONS, favUrl, knownIcon } from '$lib/components/org-dashboard/helpers.svelte';
	import type { ActiveBuild, RecentBuild } from '$lib/components/org-dashboard';
	import { ingressUrl } from '$lib/ingress-url';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import { projectGradientEnabled } from '$lib/stores';

	import {
		ProjectSettingsTab,
		ComposeTab,
		TemplatesTab,
		MembersTab,
		CustomizeModal,
		TransferOwnershipModal,
		MoveToOrgModal,
		TransferBanner,
		ProjectSecurityTab,
		type ProjectTab
	} from '$lib/components/project';
	import { SharedVarsEditor } from '$lib/components/environment';
	import { environmentsQueryOptions } from '$lib/queries/environments';
	import type {
		Project,
		Deployment,
		ProjectMember,
		TemplateInstanceSummary,
		DatabaseSummary,
		ComposeStackSummary,
		OrgMember,
		PendingInvitation
	} from '$lib/components/project';

	const SAMPLE_APPS: Deployment[] = ['web', 'worker', 'api', 'docs', 'admin'].map((name) => ({
		id: `sample-${name}`,
		name: `${name}-service`,
		status: 'running',
		replicas: 1,
		githubRepo: 'https://github.com/example/app',
		githubBranch: 'main'
	}));
	const SAMPLE_VARIABLES = ['DATABASE_URL', 'API_URL', 'LOG_LEVEL'].map((key) => ({
		key,
		value: 'sample',
		secret: false
	}));
	const SAMPLE_MEMBERS = ['One Member', 'Two Member', 'Three Member'].map((name, i) => ({
		name,
		email: `member${i}@example.com`
	}));
	const SAMPLE_SPOTLIGHT: ProjectSpotlightItem[] = [
		{
			id: 'sample',
			name: 'Project name',
			href: '',
			owner: 'Organization',
			status: 'All running',
			tone: 'success'
		}
	];

	let { data } = $props<{ data: PageData }>();
	const orgSlug = $derived(data.orgSlug);
	const projectSlug = $derived(data.projectSlug);

	let project = $state<Project | null>(null);
	const canEdit = $derived(project?.currentUserRole?.canEdit ?? false);
	const canManageMembers = $derived(project?.currentUserRole?.canManageMembers ?? false);
	const canDelete = $derived(project?.currentUserRole?.canDelete ?? false);
	const canTransferOwnership = $derived(project?.currentUserRole?.canTransferOwnership ?? false);
	const canMoveToOrg = $derived(canTransferOwnership || canDelete);
	let templateInstances = $state<TemplateInstanceSummary[]>([]);
	let databases = $state<DatabaseSummary[]>([]);
	let loading = $state(true);
	let deleting = $state(false);
	let error = $state<string | null>(null);
	let showDeleteModal = $state(false);
	let deploymentSearch = $state('');
	let searchBox = $state<HTMLElement>();
	let projectMembers = $state<ProjectMember[]>([]);
	let pendingInvitations = $state<PendingInvitation[]>([]);
	let revokingInviteId = $state<string | null>(null);
	let addingMember = $state(false);
	let favFailed = $state<Set<string>>(new Set());
	let showCustomize = $state(false);
	let removingMemberId = $state<string | null>(null);
	let updatingMemberId = $state<string | null>(null);
	let showTransferModal = $state(false);
	let showMoveModal = $state(false);
	let requestingTransfer = $state(false);
	let respondingToTransfer = $state<'accept' | 'decline' | 'cancel' | null>(null);
	const pendingTransfer = $derived(project?.pendingTransfer ?? null);
	const viewerIsTransferRecipient = $derived(
		!!pendingTransfer && !!$user?.id && pendingTransfer.to.id === $user.id
	);
	const PROJECT_TABS: ProjectTab[] = [
		'resources',
		'variables',
		'compose',
		'templates',
		'members',
		'security',
		'settings'
	];
	function tabFromUrl(url: URL): ProjectTab {
		const t = url.searchParams.get('tab');
		return t && (PROJECT_TABS as string[]).includes(t) ? (t as ProjectTab) : 'resources';
	}
	const activeTab = $derived(tabFromUrl($page.url));

	let heroMorph = 0;
	onNavigate((nav) => {
		if (!nav.from || !nav.to || nav.from.url.pathname !== nav.to.url.pathname) return;
		const wasOverview = tabFromUrl(nav.from.url) === 'resources';
		if (wasOverview === (tabFromUrl(nav.to.url) === 'resources')) return;
		if (!document.startViewTransition || !decorativeMotion()) return;
		const html = document.documentElement;
		const token = ++heroMorph;
		html.classList.add('vt-hero');
		html.classList.toggle('vt-hero--shrink', wasOverview);
		holdAmbient(900);
		return new Promise((resolve) => {
			const vt = document.startViewTransition(async () => {
				resolve();
				await nav.complete;
			});
			settled(vt).finally(() => {
				if (token === heroMorph) html.classList.remove('vt-hero', 'vt-hero--shrink');
			});
		});
	});
	function gotoTab(tab: ProjectTab) {
		const url = new URL(window.location.href);
		if (tab === 'resources') url.searchParams.delete('tab');
		else url.searchParams.set('tab', tab);
		if (url.href === window.location.href) return;
		void goto(url, { replaceState: true, keepFocus: true, noScroll: true });
	}
	let memberSearch = $state('');

	// Compose stacks: keyed by project id so SSE-driven project refetches
	// don't re-trigger this request (staleTime gates background refetches).
	const composeQuery = createQuery(() => {
		const projectId = project?.id;
		return {
			queryKey: ['compose-stacks', projectId ?? ''],
			enabled: !!projectId,
			queryFn: async () => {
				const response = await apiFetch(`/apiv1/projects/${projectId}/compose-stacks`);
				if (!response.ok) throw new Error("Couldn't load compose stacks");
				return response.json() as Promise<ComposeStackSummary[]>;
			},
			staleTime: 30_000
		};
	});
	const composeStacks = $derived<ComposeStackSummary[]>(composeQuery.data ?? []);
	const composeStacksLoading = $derived(!!project?.id && composeQuery.isPending);
	const stackOf = $derived(
		new Map(composeStacks.flatMap((s) => (s.deployments ?? []).map((d) => [d.id, s.name] as const)))
	);
	const templateOf = $derived(
		new Map(
			templateInstances.map(
				(ti) => [ti.id, { name: ti.template.displayName, instance: ti.name }] as const
			)
		)
	);

	let orgMembers = $state<OrgMember[]>([]);
	let orgMembersLoaded = false;

	async function ensureOrgMembersLoaded() {
		if (orgMembersLoaded || !project) return;
		orgMembersLoaded = true;
		try {
			const res = await apiFetch(`/apiv1/organizations/${project.organization?.id ?? ''}/members`);
			if (res.ok) orgMembers = await res.json();
		} catch {
			orgMembersLoaded = false;
		}
	}

	const availableOrgMembers = $derived.by(() => {
		const existingUserIds = new Set(projectMembers.map((m) => m.user.id));
		return orgMembers.filter((m) => !existingUserIds.has(m.user.id));
	});

	const filteredOrgMembers = $derived.by(() => {
		const query = memberSearch.trim().toLowerCase();
		if (!query) return availableOrgMembers;
		return availableOrgMembers.filter((m) => {
			const name = `${m.user.firstName ?? ''} ${m.user.lastName ?? ''}`.toLowerCase();
			return name.includes(query) || m.user.email.toLowerCase().includes(query);
		});
	});

	let selectedEnvId = $state('');
	const projectEnvQuery = createQuery(() => ({
		...environmentsQueryOptions(project?.id ?? ''),
		enabled: !!project?.id
	}));
	const selectedEnvObj = $derived(
		(projectEnvQuery.data ?? []).find((e: any) => e.id === selectedEnvId) ?? null
	);
	const selectedEnvName = $derived(selectedEnvObj?.name ?? '');

	let filteredDeployments = $derived.by(() => {
		const deployments = project?.deployments ?? [];
		const query = deploymentSearch.trim().toLowerCase();
		if (!query) return deployments;
		return deployments.filter((deployment) => {
			const name = deployment.name?.toLowerCase() ?? '';
			const displayName = deployment.displayName?.toLowerCase() ?? '';
			const status = deployment.status?.toLowerCase() ?? '';
			const image = deployment.image?.toLowerCase() ?? '';
			return (
				name.includes(query) ||
				displayName.includes(query) ||
				status.includes(query) ||
				image.includes(query)
			);
		});
	});

	// Scope resources to the selected environment. A row matches when its
	// environmentId equals the selected env; rows without an environmentId
	// (legacy/unmigrated) fall into the default env only, never every env.
	const selectedEnvIsDefault = $derived(selectedEnvObj?.isDefault ?? false);
	function matchesEnv(row: { environmentId?: string | null }): boolean {
		if (!selectedEnvId) return true;
		return row.environmentId === selectedEnvId || (!row.environmentId && selectedEnvIsDefault);
	}

	let envFilteredDeployments = $derived.by(() => filteredDeployments.filter(matchesEnv));
	let envFilteredDatabases = $derived.by(() => databases.filter(matchesEnv));
	const checkpointable = $derived(
		envFilteredDatabases.filter((d) => d.mode === 'cnpg' && d.status === 'ready').length
	);
	let checkpointing = $state(false);

	async function checkpointAll() {
		if (!project || checkpointing) return;
		checkpointing = true;
		try {
			const res = await apiFetch('/apiv1/checkpoints', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(
					selectedEnvId ? { environmentId: selectedEnvId } : { projectId: project.id }
				)
			});
			const data = await res.json().catch(() => null);
			if (!res.ok) throw new Error(data?.message || "Couldn't take checkpoints");
			const n = data?.checkpoints?.length ?? 0;
			toasts.add({
				title:
					n === 0
						? 'No databases to checkpoint'
						: `${n} ${n === 1 ? 'checkpoint' : 'checkpoints'} taken`,
				description:
					n === 0
						? undefined
						: `Every database in ${selectedEnvName || project.name} can go back to this moment.`,
				color: n === 0 ? 'info' : 'success'
			});
		} catch (e) {
			toasts.add({
				title: "Couldn't take checkpoints",
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			checkpointing = false;
		}
	}
	async function fetchProject() {
		await queryClient.invalidateQueries({ queryKey: ['project-detail', orgSlug, projectSlug] });
	}

	function applyProjectData(p: any) {
		project = p;
		projectMembers = p.members ?? [];
		pendingInvitations = p.pendingInvitations ?? [];
		templateInstances = p.templateInstances ?? [];
		databases = p.databases ?? [];
	}

	let lastSyncedNamespace: string | null = null;
	async function syncNamespace() {
		if (!project?.namespace) return;
		if (project.namespace === lastSyncedNamespace) return;
		lastSyncedNamespace = project.namespace;
		try {
			// The server exposes sync as GET (kubernetes.controller.ts): a POST
			// here 404s and the namespace never syncs.
			await apiFetch(`/apiv1/sync/${project.namespace}`);
			// Refresh through the query (coalesced) instead of a second full
			// project GET that could race and overwrite fresher data.
			scheduleProjectRefetch();
		} catch (e) {
			console.error('Failed to sync namespace:', e);
		}
	}

	async function deleteProject() {
		if (!project) return;
		const deletedId = project.id;
		deleting = true;
		try {
			const response = await apiFetch(`/apiv1/projects/${deletedId}`, {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ confirmName: project.name })
			});
			if (!response.ok) {
				let errorMessage = "Couldn't delete project";
				try {
					const errorData = await response.json();
					if (errorData.message) errorMessage = errorData.message;
					else if (errorData.error) errorMessage = errorData.error;
				} catch {
					if (response.status === 403)
						errorMessage = "You don't have permission to delete this project.";
					else if (response.status === 404) errorMessage = 'Project not found';
				}
				throw new Error(errorMessage);
			}
			toasts.add({
				title: 'Project deleted',
				description: `${project.name} deleted`,
				color: 'success'
			});
			queryClient.setQueryData(
				['overview', orgSlug],
				(prev: { projects?: { id: string }[] } | undefined) =>
					prev
						? { ...prev, projects: (prev.projects ?? []).filter((p) => p.id !== deletedId) }
						: prev
			);
			queryClient.invalidateQueries({ queryKey: ['overview', orgSlug] });
			queryClient.invalidateQueries({ queryKey: ['builds', orgSlug] });
			goto(`/${orgSlug}`);
		} catch (e) {
			toasts.add({
				title: "Couldn't delete project",
				description: e instanceof Error ? e.message : "Couldn't delete project",
				color: 'error'
			});
		} finally {
			deleting = false;
		}
	}

	let inviteLinks = $state<{ email: string; link: string }[]>([]);
	let inviteEmailFailed = $state(false);

	async function addMembers(emails: string[], role: 'admin' | 'member' | 'viewer') {
		if (!project || emails.length === 0) return false;
		addingMember = true;
		let added = 0;
		let invited = 0;
		let needsOrgAdmin = 0;
		let emailFailed = 0;
		const links: { email: string; link: string }[] = [];
		const failed: string[] = [];
		for (const email of emails) {
			try {
				const response = await apiFetch(`/apiv1/projects/${project.id}/members`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ email, role })
				});
				if (!response.ok) throw new Error();
				const result = await response.json().catch(() => ({}));
				if (result.invited) {
					invited++;
					if (result.invitation?.emailFailed) emailFailed++;
					if (result.invitation?.inviteLink) {
						links.push({ email, link: result.invitation.inviteLink });
					} else if (result.invitation?.delivery === 'link') {
						needsOrgAdmin++;
					}
				} else added++;
			} catch {
				failed.push(email);
			}
		}
		addingMember = false;
		if (added || invited) {
			const parts = [
				added ? `${added} added` : '',
				invited ? `${invited} invited as ${invited === 1 ? 'a guest' : 'guests'}` : ''
			].filter(Boolean);
			toasts.add({ title: parts.join(', '), color: 'success' });
			await fetchProject();
		}
		inviteEmailFailed = emailFailed > 0;
		inviteLinks = links;
		if (needsOrgAdmin) {
			toasts.add({
				title: 'Ask an organization admin for the invite link',
				description: emailFailed
					? "The invitation email didn't send. They can create a link in Organization settings."
					: "This instance can't send email. They can create it in Organization settings.",
				color: 'warning'
			});
		}
		if (failed.length) {
			toasts.add({
				title: `Couldn't add ${failed.join(', ')}`,
				color: 'error'
			});
		}
		memberSearch = '';
		return failed.length === 0;
	}

	async function updateMemberRole(memberId: string, role: string, prevRole: string) {
		if (!project || role === prevRole) return;
		updatingMemberId = memberId;
		try {
			const response = await apiFetch(`/apiv1/projects/${project.id}/members/${memberId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ role })
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't update role");
			}
			toasts.add({ title: 'Role updated', color: 'success' });
			await fetchProject();
		} catch (e) {
			toasts.add({
				title: "Couldn't update role",
				description: e instanceof Error ? e.message : "Couldn't update role",
				color: 'error'
			});
			await fetchProject();
		} finally {
			updatingMemberId = null;
		}
	}

	async function removeMember(memberId: string) {
		if (!project) return;
		removingMemberId = memberId;
		try {
			const response = await apiFetch(`/apiv1/projects/${project.id}/members/${memberId}`, {
				method: 'DELETE'
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't remove member");
			}
			toasts.add({ title: 'Member removed', color: 'success' });
			await fetchProject();
		} catch (e) {
			toasts.add({
				title: "Couldn't remove member",
				description: e instanceof Error ? e.message : "Couldn't remove member",
				color: 'error'
			});
		} finally {
			removingMemberId = null;
		}
	}

	async function requestTransfer(userId: string) {
		if (!project) return;
		requestingTransfer = true;
		try {
			const response = await apiFetch(`/apiv1/projects/${project.id}/transfer-request`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ userId })
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't request the transfer");
			}
			showTransferModal = false;
			toasts.add({
				title: 'Transfer requested',
				description: 'Ownership moves once they accept',
				color: 'success'
			});
			await fetchProject();
		} catch (e) {
			toasts.add({
				title: "Couldn't request the transfer",
				description: e instanceof Error ? e.message : "Couldn't request the transfer",
				color: 'error'
			});
		} finally {
			requestingTransfer = false;
		}
	}

	async function cancelTransfer() {
		if (!project) return;
		respondingToTransfer = 'cancel';
		try {
			const response = await apiFetch(`/apiv1/projects/${project.id}/transfer-request`, {
				method: 'DELETE'
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't cancel the transfer");
			}
			toasts.add({ title: 'Transfer canceled', color: 'success' });
			await fetchProject();
		} catch (e) {
			toasts.add({
				title: "Couldn't cancel the transfer",
				description: e instanceof Error ? e.message : "Couldn't cancel the transfer",
				color: 'error'
			});
		} finally {
			respondingToTransfer = null;
		}
	}

	async function respondToTransfer(action: 'accept' | 'decline') {
		const transfer = project?.pendingTransfer;
		if (!transfer) return;
		respondingToTransfer = action;
		try {
			const response = await apiFetch(`/apiv1/project-transfers/${transfer.id}/${action}`, {
				method: 'POST'
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || `Couldn't ${action} the transfer`);
			}
			if (action === 'accept') {
				const result = await response.json().catch(() => ({}));
				toasts.add({
					title: 'You now own this project',
					description: result.promotedToAdmin ? "You're now a project admin" : undefined,
					color: 'success'
				});
			} else {
				toasts.add({ title: 'Transfer declined', color: 'success' });
			}
			await fetchProject();
		} catch (e) {
			toasts.add({
				title: `Couldn't ${action} the transfer`,
				description: e instanceof Error ? e.message : `Couldn't ${action} the transfer`,
				color: 'error'
			});
		} finally {
			respondingToTransfer = null;
		}
	}

	async function revokeInvitation(invitationId: string) {
		if (!project) return;
		revokingInviteId = invitationId;
		try {
			const response = await apiFetch(`/apiv1/projects/${project.id}/invitations/${invitationId}`, {
				method: 'DELETE'
			});
			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't revoke invitation");
			}
			toasts.add({ title: 'Invitation revoked', color: 'success' });
			await fetchProject();
		} catch (e) {
			toasts.add({
				title: "Couldn't revoke invitation",
				description: e instanceof Error ? e.message : "Couldn't revoke invitation",
				color: 'error'
			});
		} finally {
			revokingInviteId = null;
		}
	}

	async function handleCustomizeSave(payload: Record<string, string | null>) {
		if (!project) return;
		if (Object.keys(payload).length > 0) {
			const res = await apiFetch(`/apiv1/projects/${project.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});
			if (!res.ok) {
				const d = await res.json().catch(() => ({}));
				throw new Error(d.message || "Couldn't save");
			}
			const updated = await res.json();
			project = {
				...project,
				name: updated.name,
				description: updated.description,
				icon: updated.icon,
				backgroundImage: updated.backgroundImage
			};
		}
		toasts.add({ title: 'Project updated', color: 'success' });
	}

	async function handleIconUpload(file: File): Promise<string | null> {
		if (!project) return null;
		const fd = new FormData();
		fd.append('file', file);
		try {
			const res = await apiFetch(`/apiv1/projects/${project.id}/icon`, {
				method: 'POST',
				body: fd
			});
			if (!res.ok) {
				const d = await res.json().catch(() => ({}));
				toasts.add({
					title: 'Upload failed',
					description: d.message || 'Upload failed',
					color: 'error'
				});
				return null;
			}
			const updated = await res.json();
			project = { ...project, icon: updated.icon };
			toasts.add({ title: 'Icon uploaded', color: 'success' });
			return updated.icon;
		} catch (error) {
			toasts.add({
				title: 'Upload failed',
				description: error instanceof Error ? error.message : 'Upload failed',
				color: 'error'
			});
			return null;
		}
	}

	async function handleBgUpload(file: File): Promise<string | null> {
		if (!project) return null;
		const fd = new FormData();
		fd.append('file', file);
		try {
			const res = await apiFetch(`/apiv1/projects/${project.id}/background-image`, {
				method: 'POST',
				body: fd
			});
			if (!res.ok) {
				const d = await res.json().catch(() => ({}));
				toasts.add({
					title: 'Upload failed',
					description: d.message || 'Upload failed',
					color: 'error'
				});
				return null;
			}
			const updated = await res.json();
			project = { ...project, backgroundImage: updated.backgroundImage };
			toasts.add({ title: 'Background uploaded', color: 'success' });
			return updated.backgroundImage;
		} catch (error) {
			toasts.add({
				title: 'Upload failed',
				description: error instanceof Error ? error.message : 'Upload failed',
				color: 'error'
			});
			return null;
		}
	}

	let sseStatusValue = $state<'connecting' | 'connected' | 'disconnected'>('connecting');
	const sseDisconnected = $derived(sseStatusValue === 'disconnected');
	const orgId = $derived(project?.organization?.id ?? null);

	// Coalesce SSE bursts (a single deploy emits many pod/deployment events in
	// quick succession) into one refetch instead of N concurrent full reloads.
	let refetchTimer: ReturnType<typeof setTimeout> | null = null;
	function scheduleProjectRefetch() {
		if (refetchTimer) return;
		refetchTimer = setTimeout(() => {
			refetchTimer = null;
			queryClient.invalidateQueries({ queryKey: ['project-detail', orgSlug, projectSlug] });
			queryClient.invalidateQueries({ queryKey: ['anomalies', 'project'] });
		}, 350);
	}

	const TRANSIENT_DEPLOYMENT_STATUSES = new Set(['scaling', 'restarting', 'pending', 'unhealthy']);
	const projectQuery = createQuery(() => ({
		queryKey: ['project-detail', orgSlug, projectSlug],
		queryFn: async () => {
			const res = await apiFetch(`/apiv1/projects/by-slugs/${orgSlug}/${projectSlug}`);
			if (!res.ok) {
				if (res.status === 404) throw new Error('Project not found');
				if (res.status === 403) throw new Error('Access denied');
				throw new Error(`The server answered ${res.status}.`);
			}
			return res.json();
		},
		refetchInterval: (() => {
			const transient = (project?.deployments ?? []).some(
				(d: Deployment) =>
					TRANSIENT_DEPLOYMENT_STATUSES.has((d.status ?? '').toLowerCase()) ||
					(d.buildStatus ?? '').toLowerCase() === 'building'
			);
			const sseUp = sseStatusValue === 'connected';
			if (transient) return sseUp ? 15_000 : 4_000;
			if (!sseUp) return 10_000;
			return false;
		})(),
		refetchIntervalInBackground: false
	}));

	// Reset page state when navigating between projects so the skeleton shows
	// instead of the previous project's data.
	let loadedSlug: string | null = null;
	let lastQueryData: unknown = null;
	$effect(() => {
		const slug = projectSlug;
		untrack(() => {
			if (loadedSlug !== null && loadedSlug !== slug) {
				lastQueryData = null;
				error = null;
				loading = true;
				project = null;
				projectMembers = [];
				pendingInvitations = [];
				templateInstances = [];
				databases = [];
				lastSyncedNamespace = null;
			}
			loadedSlug = slug;
		});
	});

	// Apply query data to local state (latest-wins: TanStack never resolves a
	// stale response after a newer one, so cards do not flicker to "Pending"
	// under bursts of invalidations).
	$effect(() => {
		const qData = projectQuery.data;
		const qError = projectQuery.error;
		const qPending = projectQuery.isPending;
		untrack(() => {
			if (qPending && !lastQueryData) return; // initial load: keep skeleton
			if (qError && !qData) {
				error = qError instanceof Error ? qError.message : "Couldn't load project";
				loading = false;
				return;
			}
			if (!qData || qData === lastQueryData) return;
			lastQueryData = qData;
			applyProjectData(qData);
			loading = false;
			error = null;
			if (qData?.namespace) syncNamespace();
		});
	});

	// Subscribe to org SSE once the org is known; re-runs only if orgId changes.
	$effect(() => {
		const id = orgId;
		if (!id) return;
		const unsubStatus = sseStatusFor(id).subscribe((v) => (sseStatusValue = v));
		const unsubEvents = subscribeOrgEvents(id, (ev) => {
			if (ev.type === 'deployment.metrics' || ev.type === 'heartbeat') return;
			if (
				ev.projectId === project?.id ||
				ev.type === 'project.changed' ||
				ev.type === 'membership.changed'
			) {
				scheduleProjectRefetch();
			}
		});
		return () => {
			unsubStatus();
			unsubEvents();
		};
	});

	const TAB_LABEL: Record<ProjectTab, string> = {
		resources: 'Overview',
		variables: 'Variables',
		compose: 'Compose',
		templates: 'Templates',
		members: 'Members',
		security: 'Security',
		settings: 'Settings'
	};
	const showSettings = $derived(canDelete || canTransferOwnership || canMoveToOrg || canEdit);
	const tabs = $derived(
		PROJECT_TABS.filter(
			(t) =>
				(t !== 'settings' || showSettings) &&
				(t !== 'templates' || templateInstances.length > 0 || activeTab === 'templates') &&
				(t !== 'security' || databases.some((d) => d.mode === 'cnpg') || activeTab === 'security')
		).map((t) => ({
			id: t,
			label: TAB_LABEL[t],
			count:
				t === 'resources'
					? envFilteredDeployments.length + envFilteredDatabases.length
					: t === 'compose'
						? composeStacks.length || undefined
						: t === 'templates'
							? templateInstances.length || undefined
							: t === 'members'
								? projectMembers.length
								: undefined
		}))
	);

	function depIcon(d: Deployment) {
		if (d.icon) return d.icon;
		const known = knownIcon(d.image);
		if (known) return known;
		if (favFailed.has(d.id)) return null;
		const host = d.ingresses?.[0]?.host;
		return host ? favUrl(host.split('/')[0]) : null;
	}

	function depDetail(d: Deployment) {
		const host = d.ingresses?.[0]?.host;
		const branch = d.githubBranch;
		return [host, branch].filter(Boolean).join(' · ') || d.image || undefined;
	}

	function depUpdatedAt(d: Deployment) {
		const h = d.imageHistory?.[0];
		return (
			(d as { updatedAt?: string }).updatedAt ?? h?.buildCompletedAt ?? h?.buildStartedAt ?? null
		);
	}

	const anomaliesQuery = createQuery(() => ({
		queryKey: ['anomalies', 'project', project?.id ?? ''],
		enabled: !!project?.id,
		queryFn: () => fetchAnomalies({ kind: 'project', id: project!.id }),
		refetchInterval: 60_000
	}));

	const attention = $derived.by<FailingApp[]>(() => {
		const deps = project?.deployments ?? [];
		const iconFor = (id: string) => {
			const d = deps.find((x) => x.id === id);
			return d ? depIcon(d) : null;
		};
		const anomalies = anomaliesQuery.data ?? [];
		const covered = new Set(anomalies.map((a) => a.resource.id));
		return [
			...anomalies.map((a) => ({
				label: a.resource.name,
				href: a.href,
				reason: a.title.replace(/^[a-z]/, (c) => c.toUpperCase()),
				kind: a.resource.kind,
				icon: a.resource.kind === 'deployment' ? iconFor(a.resource.id) : IMG_ICONS.postgres
			})),
			...deps
				.filter((d) => !covered.has(d.id))
				.filter((d) => resourceStatus(d.status, d.buildStatus).kind === 'error')
				.map((d) => ({
					label: d.displayName || d.name,
					href: `/${orgSlug}/deployments/${d.id}`,
					reason: resourceStatus(d.status, d.buildStatus).label,
					kind: 'deployment' as const,
					icon: depIcon(d)
				}))
		];
	});

	const heroStatus = $derived.by(() => {
		const deps = project?.deployments ?? [];
		const kinds = deps.map((d) => resourceStatus(d.status, d.buildStatus).kind);
		const errors = deps.filter((_, i) => kinds[i] === 'error');
		if (errors.length === 1) {
			const d = errors[0];
			return {
				tone: 'error' as const,
				label: `${d.displayName || d.name} is ${resourceStatus(d.status, d.buildStatus).label.toLowerCase()}`
			};
		}
		if (errors.length > 1)
			return { tone: 'error' as const, label: `${errors.length} apps need attention` };
		const building = kinds.filter((k) => k === 'progress' || k === 'warning').length;
		if (building) return { tone: 'progress' as const, label: `${building} building` };
		if (!deps.length && !databases.length)
			return { tone: 'neutral' as const, label: 'Nothing deployed yet' };
		return { tone: 'success' as const, label: 'All running' };
	});

	const visitUrl = $derived.by(() => {
		const ing = (project?.deployments ?? []).flatMap((d) => d.ingresses ?? [])[0];
		return ing ? ingressUrl(ing) : null;
	});

	const spotlight = $derived<ProjectSpotlightItem[]>(
		project
			? [
					{
						id: project.id,
						name: project.name,
						description: project.description,
						href: `/${orgSlug}/projects/${project.slug}`,
						url: visitUrl,
						image: project.icon ?? null,
						background: project.backgroundImage ?? null,
						owner: project.organization?.name,
						status: heroStatus.label,
						tone: heroStatus.tone
					}
				]
			: []
	);

	const buildsQuery = createQuery(() => ({
		...buildsQueryOptions(orgSlug ?? ''),
		enabled: !!orgSlug && !!project
	}));
	const projectDeploymentIds = $derived(new Set((project?.deployments ?? []).map((d) => d.id)));
	const builds = $derived(
		toBuildItems(
			(buildsQuery.data?.active ?? []) as ActiveBuild[],
			(buildsQuery.data?.recent ?? []) as RecentBuild[],
			{
				orgSlug: orgSlug ?? '',
				failedFav: favFailed,
				only: (id) => projectDeploymentIds.has(id)
			}
		).slice(0, 6)
	);

	async function restart(d: Deployment) {
		const res = await apiFetch(`/apiv1/deployments/${d.id}/restart`, { method: 'POST' });
		if (res.ok) {
			toasts.add({ title: `Restarting ${d.displayName || d.name}`, color: 'success' });
			scheduleProjectRefetch();
		} else toasts.add({ title: 'Restart failed', color: 'error' });
	}

	function copyUrl(d: Deployment) {
		const ing = d.ingresses?.[0];
		if (!ing) return;
		navigator.clipboard.writeText(ingressUrl(ing));
		toasts.add({ title: 'URL copied', color: 'success' });
	}

	onDestroy(() => {
		if (refetchTimer) clearTimeout(refetchTimer);
	});
</script>

<svelte:head><title>{project?.name ?? 'Project'}</title></svelte:head>

{#if project?.backgroundImage && $projectGradientEnabled}
	<div class="backdrop" aria-hidden="true">
		<ProjectBackdrop name={project.name} image={project.backgroundImage} />
	</div>
{/if}

{#snippet failures()}
	{#if attention.length}
		<Alert tone="error">
			<span class="failing">
				{#each attention as app (app.href)}
					<span class="failed">
						<a class="failed-name" href={app.href}>{app.label}</a>
						<span class="failed-reason">{app.reason}</span>
					</span>
				{/each}
			</span>
			{#snippet actions()}
				{#if attention.length === 1}
					<Button size="sm" variant="secondary" href={attention[0].href}>Open</Button>
				{/if}
			{/snippet}
		</Alert>
	{/if}
{/snippet}

{#snippet sections(list: { id: ProjectTab; label: string; count?: number }[])}
	<div class="bar">
		<Tabs label="Project sections" tabs={list} value={activeTab} onchange={(v) => gotoTab(v)} />
	</div>
{/snippet}

{#snippet deploymentRow(d: Deployment)}
	<EntityRow
		presence={!deploymentSearch}
		kind="deployment"
		name={d.displayName || d.name}
		status={resourceStatus(d.status, d.buildStatus)}
		image={depIcon(d)}
		detail={depDetail(d)}
		updatedAt={depUpdatedAt(d)}
		stack={stackOf.get(d.id)}
		template={d.templateInstanceId ? templateOf.get(d.templateInstanceId) : undefined}
		href="/{orgSlug}/deployments/{d.id}"
	>
		{#snippet actions()}
			<Menu placement="bottom-end">
				{#snippet trigger(props)}
					<Button {...props} size="sm" variant="ghost" icon={Ellipsis} label="Actions" />
				{/snippet}
				{#if d.ingresses?.[0]}
					<MenuItem icon={ExternalLink} href={ingressUrl(d.ingresses[0])} target="_blank"
						>Visit</MenuItem
					>
					<MenuItem onclick={() => copyUrl(d)}>Copy URL</MenuItem>
				{/if}
				<MenuItem icon={RotateCw} onclick={() => restart(d)}>Restart</MenuItem>
				<MenuItem href="/{orgSlug}/deployments/{d.id}?tab=deploys">View deploys</MenuItem>
			</Menu>
		{/snippet}
	</EntityRow>
{/snippet}

{#if loading}
	<PageLayout>
		{#snippet header()}
			<span class="sr-only" role="status">Loading project</span>
			<Skeleton>
				<PageHeader
					title={SAMPLE_SPOTLIGHT[0].name}
					description={SAMPLE_SPOTLIGHT[0].owner}
					status={statusMeta('success', 'All running')}
				>
					{#snippet icon()}<AppIcon name="Project" kind="project" size="md" />{/snippet}
					{#snippet actions()}
						<Button variant="primary" icon={Plus} href="/{orgSlug}/new">New app</Button>
					{/snippet}
				</PageHeader>
			</Skeleton>
			{@render sections(tabs.map(({ id, label }) => ({ id, label })))}
		{/snippet}
		{#if activeTab === 'compose'}
			<ComposeTab
				{canEdit}
				composeStacks={[]}
				composeStacksLoading
				orgSlug={orgSlug ?? ''}
				projectSlug={projectSlug ?? ''}
			/>
		{:else if activeTab === 'variables'}
			<div class="overview">
				<div class="filters filters--end">
					<Skeleton width="9rem" height="var(--control-md)" rounded="var(--radius-control)" />
				</div>
				<SectionTitle size="md" title="Shared variables" />
				<Skeleton
					><EnvVarEditor stack={false} rows={SAMPLE_VARIABLES} mode="grid" secrets /></Skeleton
				>
			</div>
		{:else if activeTab === 'security'}
			<ProjectSecurityTab projectId="" {orgSlug} />
		{:else if activeTab === 'members'}
			<div class="overview">
				<SectionTitle size="md" title="Members" />
				<Skeleton>
					<List label="Members">
						{#each SAMPLE_MEMBERS as m (m.email)}
							<ListRow title={m.name} subtitle={m.email} pinned>
								{#snippet leading()}<Avatar
										user={{ firstName: m.name, email: m.email }}
										size={32}
									/>{/snippet}
							</ListRow>
						{/each}
					</List>
				</Skeleton>
			</div>
		{:else}
			<Grid align="start">
				<GridCell span={activeTab === 'resources' ? 8 : 12} sm={6}>
					<div class="main">
						{#if activeTab === 'resources'}
							<div class="filters">
								<div class="search">
									<SearchField placeholder="Search" bind:value={deploymentSearch} />
								</div>
								<Skeleton width="9rem" height="var(--control-md)" rounded="var(--radius-control)" />
							</div>
						{/if}
						<Skeleton>
							<List label="Resources">
								{#each SAMPLE_APPS as d (d.id)}
									{@render deploymentRow(d)}
								{/each}
							</List>
						</Skeleton>
					</div>
				</GridCell>
				{#if activeTab === 'resources'}
					<GridCell span={4} sm={6}>
						<Skeleton>
							<RecentBuilds
								builds={sampleBuilds(resourceStatus('running'), ['web'])}
								meta="Today"
								mark={projectMark}
							/>
						</Skeleton>
					</GridCell>
				{/if}
			</Grid>
		{/if}
	</PageLayout>
{:else if error || !project}
	<PageLayout>
		{#snippet header()}<PageHeader title="Project" />{/snippet}
		<EmptyState
			kind="error"
			title="Couldn't load this project"
			description={error ?? 'Project not found'}
			onretry={fetchProject}
		/>
	</PageLayout>
{:else}
	{@const failed = activeTab === 'resources' && attention.length > 0}
	{@const shown = project}
	<PageLayout>
		{#snippet header()}
			<div
				class="title"
				{@attach carries(`/${orgSlug}/projects/${projectSlug}`, {
					icon: '.icon > *',
					name: 'h1'
				})}
			>
				<PageHeader
					title={shown.name}
					description={[shown.organization?.name, shown.description].filter(Boolean).join(' · ') ||
						undefined}
					status={failed && heroStatus.tone === 'error'
						? undefined
						: statusMeta(heroStatus.tone, heroStatus.label, heroStatus.tone === 'progress')}
					collapseLabel="Project actions"
				>
					{#snippet icon()}
						<AppIcon name={shown.name} kind="project" icon={shown.icon ?? null} size="md" />
					{/snippet}
					{#snippet actions()}
						{#if canEdit}
							<Button
								variant="ghost"
								icon={Palette}
								label="Customize"
								onclick={() => (showCustomize = true)}
							/>
						{/if}
						{#if visitUrl}
							<Button icon={ExternalLink} href={visitUrl} target="_blank">Visit</Button>
						{/if}
						<Button variant="primary" icon={Plus} href="/{orgSlug}/new?projectSlug={projectSlug}">
							New app
						</Button>
					{/snippet}
				</PageHeader>
			</div>
			{@render sections(tabs)}
		{/snippet}

		<div class="body">
			{#if sseDisconnected}
				<Alert tone="warning" title="Live updates offline">
					Reconnecting. What you see may be out of date.
					{#snippet actions()}
						<Button variant="secondary" size="sm" onclick={() => location.reload()}>Reload</Button>
					{/snippet}
				</Alert>
			{/if}

			{#if pendingTransfer && $user}
				<TransferBanner
					transfer={pendingTransfer}
					isRecipient={viewerIsTransferRecipient}
					canCancel={canTransferOwnership}
					accepting={respondingToTransfer === 'accept'}
					declining={respondingToTransfer === 'decline'}
					canceling={respondingToTransfer === 'cancel'}
					onaccept={() => respondToTransfer('accept')}
					ondecline={() => respondToTransfer('decline')}
					oncancel={cancelTransfer}
				/>
			{/if}

			<Swap key={activeTab}>
				{#if activeTab === 'resources'}
					<div class="overview">
						{@render failures()}
						<Grid align="start">
							<GridCell span={builds.length ? 8 : 12} sm={6}>
								<div class="main">
									<div class="filters" bind:this={searchBox}>
										<div class="search">
											<SearchField placeholder="Search" bind:value={deploymentSearch} />
										</div>
										<EnvironmentSwitcher
											projectId={project.id}
											placement="bottom-end"
											bind:selectedEnvId
										/>
										{#if canEdit && checkpointable > 0}
											<Menu placement="bottom-end">
												{#snippet trigger(props)}
													<Button
														{...props}
														variant="ghost"
														icon={Ellipsis}
														label="More actions"
														loading={checkpointing}
													/>
												{/snippet}
												<MenuItem
													icon={Flag}
													description={`A restore point for ${checkpointable === 1 ? 'the database' : `all ${checkpointable} databases`} in ${selectedEnvName || 'this project'}`}
													onclick={checkpointAll}
												>
													Checkpoint all databases
												</MenuItem>
											</Menu>
										{/if}
									</div>
									{#if envFilteredDeployments.length || envFilteredDatabases.length}
										<List label="Resources">
											{#each envFilteredDeployments as d (d.id)}
												{@render deploymentRow(d)}
											{/each}
											{#each envFilteredDatabases as db (db.id)}
												<EntityRow
													presence={!deploymentSearch}
													kind="database"
													name={db.name}
													status={resourceStatus(db.status)}
													image={IMG_ICONS.postgres}
													detail={db.mode ? `${db.dbName} · ${db.mode}` : db.dbName}
													updatedAt={db.createdAt}
													template={db.templateInstanceId
														? templateOf.get(db.templateInstanceId)
														: undefined}
													href="/{orgSlug}/databases/{db.id}"
												/>
											{/each}
										</List>
									{:else if deploymentSearch.trim()}
										<EmptyState
											kind="filtered"
											title="No resources match “{deploymentSearch.trim()}”"
											clearLabel="Clear search"
											onclear={() => {
												deploymentSearch = '';
												searchBox?.querySelector('input')?.focus();
											}}
										/>
									{:else}
										<EmptyState
											title={selectedEnvName
												? `Nothing in ${selectedEnvName} yet`
												: 'Nothing deployed yet'}
										>
											{#snippet icon()}<Icon icon={Boxes} />{/snippet}
											{#if canEdit}
												<Button
													variant="primary"
													icon={Plus}
													href="/{orgSlug}/new?projectSlug={projectSlug}">New app</Button
												>
											{/if}
										</EmptyState>
									{/if}
									<DeletedDatabases
										projectId={project.id}
										orgSlug={orgSlug ?? ''}
										matches={matchesEnv}
										{canEdit}
										onrestored={fetchProject}
									/>
									{#if orgId}
										<GraftCards
											slot="project.overview.cards"
											props={{
												orgId,
												orgSlug: orgSlug ?? '',
												projectId: project.id,
												projectSlug: project.slug
											}}
										/>
									{/if}
								</div>
							</GridCell>
							{#if builds.length}
								<GridCell span={4} sm={6}>
									<RecentBuilds builds={recentBuilds(builds)} meta="Today" mark={projectMark} />
								</GridCell>
							{/if}
						</Grid>
					</div>
				{:else if activeTab === 'variables'}
					<div class="overview">
						<div class="filters filters--end" bind:this={searchBox}>
							<EnvironmentSwitcher
								projectId={project.id}
								placement="bottom-end"
								bind:selectedEnvId
							/>
						</div>
						{#if selectedEnvId}
							<SharedVarsEditor environmentId={selectedEnvId} envName={selectedEnvName} />
						{:else}
							<EmptyState
								title="No environment selected"
								description="Pick one to edit its variables."
							>
								{#snippet icon()}<Icon icon={Layers} />{/snippet}
							</EmptyState>
						{/if}
					</div>
				{:else if activeTab === 'compose' && composeQuery.isError && !composeQuery.data}
					<EmptyState
						kind="error"
						title="Couldn't load compose stacks"
						onretry={() => composeQuery.refetch()}
					/>
				{:else if activeTab === 'compose'}
					<ComposeTab
						{canEdit}
						{composeStacks}
						{composeStacksLoading}
						orgSlug={orgSlug ?? ''}
						projectSlug={projectSlug ?? ''}
					/>
				{:else if activeTab === 'templates'}
					<TemplatesTab
						{canEdit}
						instances={templateInstances}
						deployments={project.deployments ?? []}
						{databases}
						orgSlug={orgSlug ?? ''}
						projectSlug={projectSlug ?? ''}
					/>
				{:else if activeTab === 'members'}
					<InviteLinkModal bind:links={inviteLinks} emailFailed={inviteEmailFailed} />
					<MembersTab
						{projectMembers}
						{pendingInvitations}
						{canManageMembers}
						{canEdit}
						{canTransferOwnership}
						transferPending={!!pendingTransfer}
						ownerId={project.ownerId ?? null}
						bind:memberSearch
						{filteredOrgMembers}
						{addingMember}
						{removingMemberId}
						{updatingMemberId}
						{revokingInviteId}
						onAddMembers={addMembers}
						onUpdateMemberRole={updateMemberRole}
						onRemoveMember={removeMember}
						onRevokeInvitation={revokeInvitation}
						onEnsureOrgMembersLoaded={ensureOrgMembersLoaded}
						onTransferOwnership={() => (showTransferModal = true)}
					/>
				{:else if activeTab === 'security'}
					<ProjectSecurityTab projectId={project?.id ?? ''} {orgSlug} {canEdit} />
				{:else if activeTab === 'settings'}
					<ProjectSettingsTab
						projectId={project?.id ?? ''}
						{canEdit}
						{canDelete}
						{canTransferOwnership}
						{canMoveToOrg}
						transferPending={!!pendingTransfer}
						{deleting}
						onDelete={() => (showDeleteModal = true)}
						onTransferOwnership={() => (showTransferModal = true)}
						onMoveToOrg={() => (showMoveModal = true)}
					/>
				{/if}
			</Swap>
		</div>
	</PageLayout>
{/if}

{#if project}
	<ConfirmModal
		bind:open={showDeleteModal}
		title={`Delete "${project.name}"?`}
		description="This <strong>permanently deletes the project</strong> and everything in every one of its environments: apps, databases with their data and backups, domains, jobs and container images. You can't undo this."
		html
		confirmText={project.name}
		confirmLabel="Delete project forever"
		onconfirm={deleteProject}
		oncancel={() => {}}
	/>

	<TransferOwnershipModal
		bind:open={showTransferModal}
		projectName={project.name}
		{projectMembers}
		ownerId={project.ownerId ?? null}
		submitting={requestingTransfer}
		onrequest={requestTransfer}
	/>

	<MoveToOrgModal
		bind:open={showMoveModal}
		projectId={project.id}
		projectName={project.name}
		currentSlug={project.slug}
		currentOrgId={project.organization?.id ?? ''}
	/>

	<CustomizeModal
		{project}
		bind:open={showCustomize}
		onSave={handleCustomizeSave}
		onIconUpload={handleIconUpload}
		onBgUpload={handleBgUpload}
	/>
{/if}

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		--backdrop-veil: linear-gradient(
			to bottom,
			color-mix(in oklab, var(--bg-app) 84%, transparent) 0%,
			color-mix(in oklab, var(--bg-app) 90%, transparent) 22%,
			color-mix(in oklab, var(--bg-app) 96%, transparent) 42%,
			var(--bg-app) 70%
		);
	}
	.title,
	.bar {
		position: relative;
		display: flex;
		min-width: 0;
	}
	:global(html.vt-hero::view-transition-group(*)) {
		animation-duration: var(--spring-glide-duration);
		animation-timing-function: var(--spring-glide);
	}
	:global(html.vt-hero::view-transition-old(root)) {
		display: none;
	}
	:global(html.vt-hero::view-transition-new(root)) {
		animation: none;
	}
	.body,
	.overview {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: var(--gap-card);
		min-width: 0;
	}
	.main {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		min-width: 0;
	}
	.filters {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		min-width: 0;
	}
	.filters--end {
		justify-content: flex-end;
	}
	.search {
		flex: 1;
		min-width: 0;
	}
	.failing {
		display: flex;
		flex-wrap: wrap;
		gap: var(--gap-hint) var(--gap-field);
		min-width: 0;
	}
	.failed {
		display: inline-flex;
		align-items: baseline;
		gap: var(--gap-related);
		min-width: 0;
	}
	.failed-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-default);
		font-weight: var(--weight-medium);
		text-decoration: none;
	}
	.failed-reason {
		color: var(--text-muted);
	}
</style>
