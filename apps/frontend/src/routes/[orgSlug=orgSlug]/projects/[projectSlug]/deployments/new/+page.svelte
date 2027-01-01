<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import {
		Alert,
		Badge,
		Button,
		Dropdown,
		Field,
		GitHostMark,
		Input,
		MenuItem,
		MenuSeparator,
		Card,
		SegmentedControl,
		EmptyState,
		Skeleton,
		Switch,
		ToggleRow,
		Disclosure,
		Divider,
		SearchPicker,
		EnvVarEditor,
		FieldGrid,
		FormActions,
		FrameworkIcon,
		Stepper,
		gitHostOf,
		rawToEnvVars,
		type DropdownOption,
		Breadcrumbs,
		PageHeader,
		PageLayout,
		Grid,
		GridCell,
		Swap,
		FilePicker,
		Icon,
		GithubMark
	} from '@orchardlabs/ui';
	import { Avatar, DisclosureGroup, RowList, Stack } from '$lib/components/ui';
	import { parseRepoInput } from '$lib/utils/repo-input';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import {
		apiFetch,
		toasts,
		isSuperAdmin,
		fetchProjectContext,
		buildBasePath,
		selectedOrganization,
		instanceFeatures,
		type ProjectContext
	} from '$lib/stores';
	import {
		BookMarked,
		Container,
		GitBranch,
		Globe,
		Lock,
		Network,
		Plus,
		Radio,
		ShieldCheck,
		ImagePlus
	} from '@lucide/svelte';
	import ProjectSwitcher from '$lib/components/ProjectSwitcher.svelte';
	import { EnvironmentSwitcher } from '$lib/components/environment';
	import RepositoryFields, {
		type RepositorySource
	} from '$lib/components/deployment/RepositoryFields.svelte';
	import { GitSource, type GitSelection } from '$lib/components/deployment/git-source.svelte';
	import {
		fetchGitConnections,
		type GitConnection
	} from '$lib/components/user-settings/git-connections';
	import {
		RepositoryBuild,
		type Detection
	} from '$lib/components/deployment/repository-build.svelte';
	import { findProjectByName } from '$lib/components/deployment/project-match';
	import { createQuery } from '@tanstack/svelte-query';
	import { queryClient } from '$lib/query';
	import {
		defaultAccount,
		githubStatusQueryOptions,
		installationSettingsUrl,
		rememberAccount,
		repoSearchQueryOptions,
		RepoSearchError,
		type GitHubInstallationSummary
	} from '$lib/queries/github';
	import ResourcePicker, {
		quotaMeQuery,
		resourcesNote as describeResources
	} from '$lib/components/ResourcePicker.svelte';
	import { isDatabaseImage } from '$lib/presets';
	import ResourceList from '$lib/components/patterns/ResourceList.svelte';
	import {
		frameworkLabel,
		appDirLabel,
		FRAMEWORK_CHOICES,
		FRAMEWORK_PRESETS,
		isMutableTag
	} from '$lib/components/deployment/deployment-helpers';

	const DOCKERFILE_OPTION = '__dockerfile';
	const FRAMEWORK_OPTIONS = [
		{ value: DOCKERFILE_OPTION, label: 'Dockerfile' },
		...FRAMEWORK_CHOICES.map((fw) => ({ value: fw, label: frameworkLabel(fw) ?? fw }))
	];
	const SOURCE_OPTIONS = [
		{ value: 'image', label: 'Image', icon: Container },
		{ value: 'github', label: 'GitHub', icon: GithubMark },
		{ value: 'git', label: 'Git', icon: GitBranch }
	];
	const REACH_OPTIONS: DropdownOption[] = [
		{
			value: 'link',
			label: 'Private link',
			description: 'HTTPS, behind Orchard sign-in',
			icon: ShieldCheck
		},
		{
			value: 'public-link',
			label: 'Public link',
			description: 'HTTPS, open to anyone',
			icon: Globe
		},
		{
			value: 'port',
			label: 'Public port',
			description: 'TCP or UDP on a public port',
			icon: Radio
		},
		{
			value: 'internal',
			label: 'Internal',
			description: 'Only apps in this project',
			icon: Network
		}
	];
	const REACH_LABEL = Object.fromEntries(REACH_OPTIONS.map((o) => [o.value, o.label]));
	const isLink = (reach: string) => reach === 'link' || reach === 'public-link';
	const PROTOCOL_OPTIONS = [
		{ value: 'TCP', label: 'TCP' },
		{ value: 'UDP', label: 'UDP' }
	];
	const ENV_MODE_OPTIONS = [
		{ value: 'grid', label: 'Editor' },
		{ value: 'raw', label: 'Raw' }
	];

	interface Repository {
		id: number;
		full_name: string;
		clone_url: string;
		default_branch: string;
		private: boolean;
	}

	type Reach = 'link' | 'public-link' | 'port' | 'internal';

	let rowSeq = 0;

	type PortRow = {
		id: number;
		name: string;
		containerPort: number;
		servicePort: number;
		protocol: string;
		reach: Reach;
	};

	function portRow(port: number, index: number): PortRow {
		return {
			id: ++rowSeq,
			name: `port-${index + 1}`,
			containerPort: port,
			servicePort: port,
			protocol: 'TCP',
			reach: index === 0 ? 'link' : 'internal'
		};
	}

	const DEFAULT_PORT = 80;
	const IMAGE_DETECT_DEBOUNCE_MS = 600;
	const MAX_HINT_PORTS = 6;

	type ImagePorts = {
		port: number | null;
		ports: { port: number; protocol: string }[];
	};

	interface Branch {
		name: string;
		protected: boolean;
		default?: boolean;
	}

	let project = $state<ProjectContext | null>(null);
	let loading = $state(true);
	let submitting = $state(false);
	let error = $state<string | null>(null);
	let formError = $state<string | null>(null);
	let pendingProjectName = $state<string | null>(null);
	let seededPendingProject = false;

	const initialSource = $derived(
		$page.url.searchParams.get('source') === 'github'
			? ('github' as const)
			: $page.url.searchParams.get('source') === 'git'
				? ('git' as const)
				: ('image' as const)
	);
	let deploymentSource = $state<'image' | 'github' | 'git'>('image');
	let gitSelection = $state<GitSelection | null>(null);
	let git = $state.raw<GitSource | null>(null);
	let knownConnections = $state.raw<GitConnection[] | null>(null);
	let selectedEnvId = $state($page.url.searchParams.get('env') ?? '');
	let githubLinked = $state<boolean | null>(null);
	let installations = $state<GitHubInstallationSummary[]>([]);
	let githubAppInstallUrl = $state<string | null>(null);
	let branches = $state<Branch[]>([]);
	let loadingBranches = $state(false);
	let detectRun = 0;
	let branchRun = 0;
	const githubBuild = new RepositoryBuild();
	const gitBuild = new RepositoryBuild();
	const build = $derived(deploymentSource === 'git' ? gitBuild : githubBuild);

	let selectedRepo = $state<Repository | null>(null);
	let selectedBranch = $state<Branch | null>(null);
	let repoSearch = $state('');
	let repoQuery = $state('');
	let branchSearch = $state('');
	let dockerfileInputTimeout: ReturnType<typeof setTimeout> | null = null;

	let name = $state('');
	let appIconFile = $state<File | null>(null);
	let appIconPreview = $state('');
	let appIconInput = $state<HTMLInputElement | null>(null);
	let image = $state('');
	let imagePullPolicy = $state<'Always' | 'IfNotPresent' | 'auto'>('auto');
	let imageStartCommand = $state('');
	let repoUrl = $state('');
	let branch = $state('');
	let replicas = $state(1);
	let resourceCpuMilli = $state<number | null>(null);
	let resourceMemoryBytes = $state<number | null>(null);
	let ports = $state<PortRow[]>([portRow(DEFAULT_PORT, 0)]);
	let portsManuallyEdited = $state(false);
	let imagePorts = $state<ImagePorts | null>(null);
	let appliedImagePort: number | null = null;
	const imagePortCache = new Map<string, ImagePorts>();
	let envVars = $state<{ key: string; value: string; secret?: boolean }[]>([
		{ key: '', value: '' }
	]);
	let envsManuallyEdited = $state(false);
	let buildWithDepot = $state(false);
	let envViewMode = $state<'grid' | 'raw'>('grid');
	let envRawText = $state('');
	let volumes = $state<
		Array<{
			id: number;
			name: string;
			type: 'pvc' | 'hostPath' | 'emptyDir';
			mountPath: string;
			pvcName?: string;
			hostPath?: string;
			readOnly: boolean;
		}>
	>([]);

	const projectSlug = $derived($page.params.projectSlug ?? '');
	const orgSlug = $derived($page.params.orgSlug ?? '');
	const wsSlug = $derived($page.params.wsSlug);
	const basePath = $derived(buildBasePath({ orgSlug, projectSlug, wsSlug }));

	async function fetchProjectData() {
		loading = true;
		error = null;

		try {
			project = await fetchProjectContext({ orgSlug, projectSlug, wsSlug });
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't load project";
		} finally {
			loading = false;
		}
	}

	async function checkGitHubStatus() {
		const installEarly = apiFetch('/apiv1/github/app/install').catch(() => null);
		try {
			const status = await queryClient.fetchQuery(githubStatusQueryOptions());
			githubLinked = !!status.linked && !status.tokenExpired;
			installations = status.installations ?? [];
			if (!selectedAccount) selectedAccount = defaultAccount(installations);
		} catch (e) {
			console.error('Failed to check GitHub status:', e);
			githubLinked = false;
		}
		try {
			const installRes = await installEarly;
			if (installRes?.ok) {
				const data = await installRes.json();
				githubAppInstallUrl = data.url;
			}
		} catch (e) {
			console.error('Failed to check GitHub status:', e);
		}
	}

	async function fetchBranches(repo: Repository) {
		const run = ++branchRun;
		detectRun++;
		githubBuild.loadingDockerfiles = false;
		loadingBranches = true;
		branches = [];
		selectedBranch = null;
		branch = repo.default_branch ?? '';
		branchSearch = branch;
		githubBuild.forgetDockerfile();

		if (repo.default_branch) fetchDockerfiles(repo, repo.default_branch);

		try {
			const [owner, repoName] = repo.full_name.split('/');
			const response = await apiFetch(`/apiv1/github/repositories/${owner}/${repoName}/branches`);
			if (response.ok) {
				const listed: Branch[] = await response.json();
				if (run !== branchRun) return;
				branches = listed;
				const defaultBranch = branches.find((b) => b.name === repo.default_branch);
				if (defaultBranch) {
					selectedBranch = defaultBranch;
					branch = defaultBranch.name;
					branchSearch = defaultBranch.name;
					if (!repo.default_branch) fetchDockerfiles(repo, defaultBranch.name);
				}
			}
		} catch (e) {
			console.error('Failed to fetch branches:', e);
		} finally {
			if (run === branchRun) loadingBranches = false;
		}
	}

	const frameworkValue = $derived.by(() => {
		if (build.buildType === 'dockerfile') return DOCKERFILE_OPTION;
		const fw = build.detectedFramework ?? 'node';
		return FRAMEWORK_OPTIONS.some((o) => o.value === fw) ? fw : 'node';
	});

	const rootDirectoryOptions = $derived(
		build.detectedApps.map((app) => ({
			value: app.dir,
			label: appDirLabel(app.dir),
			description: frameworkLabel(app.framework) ?? undefined
		}))
	);

	function frameworkOfDir(dir: string): string | null {
		return build.detectedApps.find((a) => a.dir === dir)?.framework ?? null;
	}

	function onFrameworkPicked(value: string) {
		build.buildTypeTouched = true;
		if (value === DOCKERFILE_OPTION) {
			build.buildType = 'dockerfile';
			if (!build.dockerfilePath.trim()) {
				build.dockerfilePath = build.dockerfiles[0] ?? 'Dockerfile';
			}
			return;
		}
		build.buildType = 'railpack';
		build.detectedFramework = value;
		const preset = FRAMEWORK_PRESETS[value];
		if (preset && !build.buildSettingsTouched) {
			build.outputDirectory = preset.outputDirectory ?? '';
			build.ports = [preset.port];
			showFound(build);
		}
	}

	function showFound(from: RepositoryBuild) {
		if (from !== build || !isRepoSource) return;
		if (from.ports.length > 0 && !portsManuallyEdited) {
			ports = from.ports.map((p, i) => portRow(p, i));
		}
		if (from.env.length > 0 && !envsManuallyEdited) {
			envVars = from.env.map((e) => ({ key: e.key, value: e.value }));
		}
	}

	function clearFound() {
		if (!portsManuallyEdited) ports = [portRow(DEFAULT_PORT, 0)];
		if (!envsManuallyEdited) envVars = [{ key: '', value: '' }];
	}

	function switchSource(next: typeof deploymentSource) {
		if (next === deploymentSource) return;
		deploymentSource = next;
		appliedImagePort = null;
		clearFound();
		showFound(build);
	}

	function applyDetection(to: RepositoryBuild, found: Detection) {
		to.detected(found);
		showFound(to);
	}

	function selectGit(selection: GitSelection | null) {
		gitSelection = selection;
		if (selection) {
			if (!nameTouched && !name.trim()) name = selection.repoPath.split('/').pop() ?? '';
			return;
		}
		if (gitBuild.forget()) clearFound();
	}

	async function fetchDockerfiles(repo: Pick<Repository, 'full_name'>, branchName: string) {
		const run = ++detectRun;
		githubBuild.loadingDockerfiles = true;
		githubBuild.dockerfiles = [];

		try {
			const [owner, repoName] = repo.full_name.split('/');
			const response = await apiFetch(
				`/apiv1/github/repositories/${owner}/${repoName}/detect?branch=${encodeURIComponent(branchName)}`
			);
			if (!response.ok || run !== detectRun) return;
			const found: Detection = await response.json();
			if (run === detectRun) applyDetection(githubBuild, found);
		} catch (e) {
			console.error('Failed to detect repo config:', e);
		} finally {
			if (run === detectRun) githubBuild.loadingDockerfiles = false;
		}
	}

	function getOwnerRepo(): { owner: string; repo: string } | null {
		if (deploymentSource !== 'github') return null;
		if (selectedRepo) {
			const [owner, repo] = selectedRepo.full_name.split('/');
			return { owner, repo };
		}
		const parsed = parseRepoInput(repoSearch.trim());
		if (parsed) return { owner: parsed.owner, repo: parsed.repo };
		return null;
	}

	function handleDockerfileInput(value: string) {
		build.dockerfilePath = value;

		if (dockerfileInputTimeout) {
			clearTimeout(dockerfileInputTimeout);
		}

		const ownerRepo = getOwnerRepo();
		if (ownerRepo && branch && value.trim()) {
			dockerfileInputTimeout = setTimeout(() => {
				fetchDockerfileInfo(ownerRepo.owner, ownerRepo.repo, branch, value);
			}, 500);
		} else {
			build.dockerfileStages = [];
			build.selectedStage = '';
		}
	}

	function selectDockerfile(df: string) {
		build.dockerfilePath = df;
		const ownerRepo = getOwnerRepo();
		if (ownerRepo && branch) {
			fetchDockerfileInfo(ownerRepo.owner, ownerRepo.repo, branch, df);
		} else {
			build.dockerfileStages = [];
			build.selectedStage = '';
		}
	}

	async function fetchDockerfileInfo(
		owner: string,
		repo: string,
		branchName: string,
		dockerfile: string
	) {
		if (!dockerfile) return;

		const run = detectRun;
		githubBuild.loadingStages = true;

		try {
			const response = await apiFetch(
				`/apiv1/github/repositories/${owner}/${repo}/dockerfile-info?dockerfilePath=${encodeURIComponent(dockerfile)}&branch=${encodeURIComponent(branchName)}`
			);
			if (response.ok) {
				const info: {
					exposedPorts: number[];
					envVars: { key: string; value: string }[];
					stages: string[];
				} = await response.json();

				if (run !== detectRun || githubBuild.dockerfilePath !== dockerfile) return;
				githubBuild.dockerfileStages = info.stages;
				githubBuild.selectedStage = '';
				if (info.exposedPorts.length > 0) githubBuild.ports = info.exposedPorts;
				if (info.envVars.length > 0) githubBuild.env = info.envVars;
				showFound(githubBuild);
			}
		} catch (e) {
			console.error('Failed to fetch Dockerfile info:', e);
		} finally {
			githubBuild.loadingStages = false;
		}
	}

	const imagePortScope = $derived(
		project?.id
			? `projects/${project.id}`
			: $selectedOrganization?.id
				? `organizations/${$selectedOrganization.id}`
				: null
	);

	const imagePortHint = $derived.by(() => {
		const exposed = imagePorts?.ports ?? [];
		if (exposed.length === 0) return undefined;
		const labels = exposed
			.slice(0, MAX_HINT_PORTS)
			.map((p) => (p.protocol === 'tcp' ? `${p.port}` : `${p.port}/${p.protocol}`));
		const more =
			exposed.length > MAX_HINT_PORTS ? ` and ${exposed.length - MAX_HINT_PORTS} more` : '';
		const list = `${labels.join(', ')}${more}`;
		if (portsManuallyEdited || imagePorts?.port == null) return `Image exposes ${list}`;
		return exposed.length === 1
			? `Port set to ${imagePorts.port} from the image`
			: `Port set to ${imagePorts.port}. Image exposes ${list}`;
	});

	function looksLikeImageRef(value: string) {
		return /^[A-Za-z0-9][A-Za-z0-9._\-/:@]*[A-Za-z0-9_]$/.test(value);
	}

	function setOnlyPort(port: number) {
		const first = ports[0] ?? portRow(port, 0);
		ports = [{ ...first, name: 'port-1', containerPort: port, servicePort: port }];
	}

	function applyImagePorts(detected: ImagePorts | null) {
		imagePorts = detected;
		if (portsManuallyEdited) return;
		if (detected?.port != null) {
			if (ports.length !== 1 || ports[0]?.containerPort !== detected.port) {
				setOnlyPort(detected.port);
			}
			appliedImagePort = detected.port;
			return;
		}
		if (appliedImagePort === null) return;
		if (ports.length === 1 && ports[0]?.containerPort === appliedImagePort) {
			setOnlyPort(DEFAULT_PORT);
		}
		appliedImagePort = null;
	}

	async function fetchImagePorts(
		scope: string,
		ref: string,
		signal: AbortSignal
	): Promise<ImagePorts | null> {
		const cached = imagePortCache.get(ref);
		if (cached) return cached;
		try {
			const response = await apiFetch(
				`/apiv1/${scope}/image-ports?image=${encodeURIComponent(ref)}`,
				{ signal }
			);
			if (!response.ok) return null;
			const detected: ImagePorts = await response.json();
			if (detected.port != null) imagePortCache.set(ref, detected);
			return detected;
		} catch {
			return null;
		}
	}

	$effect(() => {
		const ref = deploymentSource === 'image' ? image.trim() : '';
		const scope = imagePortScope;
		const controller = new AbortController();
		const timer = setTimeout(async () => {
			const detected =
				scope && looksLikeImageRef(ref)
					? await fetchImagePorts(scope, ref, controller.signal)
					: null;
			if (!controller.signal.aborted) applyImagePorts(detected);
		}, IMAGE_DETECT_DEBOUNCE_MS);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	let nameTouched = false;

	function suggestName(repoFullName: string) {
		if (nameTouched || name) return;
		const repoName = repoFullName.split('/').pop() ?? '';
		name = repoName
			.toLowerCase()
			.replace(/[^a-z0-9-]+/g, '-')
			.replace(/^-+|-+$/g, '');
	}

	function selectAccount(login: string) {
		selectedAccount = login;
		rememberAccount(login);
	}

	function selectRepo(repo: Repository) {
		selectedAccount = repo.full_name.split('/')[0];
		rememberAccount(selectedAccount);
		selectedRepo = repo;
		repoUrl = repo.clone_url;
		repoSearch = repo.full_name;
		suggestName(repo.full_name);
		fetchBranches(repo);
	}

	function confirmManualRepo(parsed: { owner: string; repo: string; url: string }) {
		selectedRepo = null;
		selectedAccount = parsed.owner;
		repoSearch = `${parsed.owner}/${parsed.repo}`;
		repoUrl = parsed.url;
		suggestName(`${parsed.owner}/${parsed.repo}`);
		fetchBranchesManual(parsed.owner, parsed.repo);
	}

	function clearRepoSelection() {
		selectedRepo = null;
		repoUrl = '';
		repoSearch = '';
		branches = [];
		selectedBranch = null;
		branch = '';
		branchSearch = '';
		branchRun++;
		detectRun++;
		loadingBranches = false;
		githubBuild.loadingDockerfiles = false;
		githubBuild.forgetDockerfile();
	}

	async function fetchBranchesManual(owner: string, repoName: string) {
		const run = ++branchRun;
		detectRun++;
		githubBuild.loadingDockerfiles = false;
		loadingBranches = true;
		branches = [];
		selectedBranch = null;
		branch = '';
		branchSearch = branch;
		githubBuild.forgetDockerfile();

		try {
			const response = await apiFetch(`/apiv1/github/repositories/${owner}/${repoName}/branches`);
			if (response.ok) {
				const listed: Branch[] = await response.json();
				if (run !== branchRun) return;
				branches = listed;
				if (branches.length > 0) {
					const defaultBranch =
						branches.find((b) => b.default) ??
						branches.find((b) => b.name === 'main') ??
						branches.find((b) => b.name === 'master') ??
						branches[0];
					selectedBranch = defaultBranch;
					branch = defaultBranch.name;
					branchSearch = defaultBranch.name;
					detectForBranch(defaultBranch.name);
				}
			}
		} catch (e) {
			console.error('Failed to fetch branches:', e);
		} finally {
			if (run === branchRun) loadingBranches = false;
		}
	}

	function detectForBranch(branchName: string) {
		const fullName = selectedRepo?.full_name ?? repoSearch;
		if (fullName) fetchDockerfiles({ full_name: fullName }, branchName);
	}

	function selectBranch(b: Branch) {
		selectedBranch = b;
		branch = b.name;
		branchSearch = b.name;
		detectForBranch(b.name);
	}

	function useCustomBranch(name: string) {
		selectedBranch = null;
		branch = name;
		branchSearch = name;
		detectForBranch(name);
	}

	function addPort() {
		portsManuallyEdited = true;
		ports = [...ports, portRow(ports.length === 0 ? 80 : 8080, ports.length)];
	}

	function setProtocol(index: number, protocol: string) {
		portsManuallyEdited = true;
		const port = ports[index];
		port.protocol = protocol;
		if (protocol === 'UDP' && isLink(port.reach)) port.reach = 'internal';
	}

	function reachOptions(protocol: string): DropdownOption[] {
		return protocol === 'UDP'
			? REACH_OPTIONS.map((o) => (isLink(o.value) ? { ...o, disabled: true } : o))
			: REACH_OPTIONS;
	}

	function removePort(index: number) {
		portsManuallyEdited = true;
		if (ports.length > 1) {
			ports = ports.filter((_, i) => i !== index);
		}
	}

	function addVolume() {
		volumes = [
			...volumes,
			{ id: ++rowSeq, name: '', type: 'pvc', mountPath: '', pvcName: '', readOnly: false }
		];
	}

	function removeVolume(index: number) {
		volumes = volumes.filter((_, i) => i !== index);
	}

	async function createPendingProject(): Promise<{
		id: string;
		name: string;
		slug: string;
	} | null> {
		const orgId = $selectedOrganization?.id;
		if (!orgId) {
			formError = 'No organization selected';
			return null;
		}
		const listing = await apiFetch(`/apiv1/projects?orgId=${orgId}`);
		if (!listing.ok) throw new Error("Couldn't load your projects");
		const existing = findProjectByName<{ id: string; name: string; slug: string }>(
			await listing.json(),
			pendingProjectName
		);
		if (existing) return existing;
		const res = await apiFetch('/apiv1/projects', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ organizationId: orgId, name: pendingProjectName })
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) {
			throw new Error(data?.message || "Couldn't create project");
		}
		return data;
	}

	async function submit() {
		if (!project && !pendingProjectName) {
			formError = 'Project not loaded';
			return;
		}

		if (!name.trim()) {
			formError = 'Enter an app name';
			return;
		}

		if (deploymentSource === 'image' && !image.trim()) {
			formError = 'Enter a Docker image';
			return;
		}

		if (deploymentSource === 'git' && !gitSelection) {
			formError = 'Choose a repository and branch';
			return;
		}
		if (deploymentSource === 'github' && !repoUrl.trim()) {
			formError = 'Choose a repository';
			return;
		}
		if (deploymentSource === 'github' && !branch.trim()) {
			formError = 'Choose a branch';
			return;
		}
		if (deploymentSource === 'github' || deploymentSource === 'git') {
			if (build.buildType === 'dockerfile' && !build.dockerfilePath.trim()) {
				formError = 'Enter the Dockerfile path';
				return;
			}
		}

		const validPorts = ports
			.filter((p) => p.containerPort > 0)
			.map((p, i) => ({
				name: `port-${i + 1}`,
				containerPort: Number(p.containerPort),
				servicePort: Number(p.containerPort),
				protocol: p.protocol,
				reach: p.reach
			}));

		if (validPorts.length === 0) {
			formError = 'Add at least one valid port';
			return;
		}

		const secretKeys = new Set(envVars.filter((e) => e.secret).map((e) => e.key.trim()));
		const envSource = envViewMode === 'raw' ? rawToEnvVars(envRawText) : envVars;
		const validEnv = envSource
			.filter((e) => e.key.trim())
			.map((e) => ({
				key: e.key.trim(),
				value: e.value,
				secret: secretKeys.has(e.key.trim())
			}));

		const validVolumes = volumes
			.filter((v) => v.pvcName?.trim() && v.mountPath.trim())
			.map((v) => ({
				name: v.pvcName!.trim(),
				type: 'pvc' as const,
				mountPath: v.mountPath.trim(),
				readOnly: v.readOnly,
				pvcName: v.pvcName!.trim()
			}));

		submitting = true;
		formError = null;

		try {
			let targetProjectId = project?.id;
			if (pendingProjectName) {
				const created = await createPendingProject();
				if (!created) {
					submitting = false;
					return;
				}
				targetProjectId = created.id;
				project = {
					...(project ?? {}),
					id: created.id,
					name: created.name,
					slug: created.slug
				} as ProjectContext;
				pendingProjectName = null;
			}

			if (!targetProjectId) {
				throw new Error('Project not available');
			}

			const endpoint =
				deploymentSource === 'github' || deploymentSource === 'git'
					? `/apiv1/projects/${targetProjectId}/deployments/from-github`
					: `/apiv1/projects/${targetProjectId}/deployments`;

			const body: Record<string, unknown> = {
				name: name.trim(),
				replicas,
				ports: validPorts,
				env: validEnv,
				exposePublic: validPorts.some((p) => p.reach === 'port'),
				autoUrl: validPorts.some((p) => isLink(p.reach)),
				volumes: validVolumes,
				cpuRequestMilli: resourceCpuMilli,
				memoryRequestBytes: resourceMemoryBytes
			};

			if (selectedEnvId) body.environmentId = selectedEnvId;

			if (deploymentSource === 'git') {
				if (!gitSelection) throw new Error('Choose a repository and branch');
				body.gitConnectionId = gitSelection.connectionId;
				body.externalRepoId = gitSelection.externalRepoId;
			}
			if (deploymentSource === 'github' || deploymentSource === 'git') {
				body.repoUrl = deploymentSource === 'git' ? gitSelection!.repoUrl : repoUrl;
				body.branch = deploymentSource === 'git' ? gitSelection!.branch : branch;
				body.buildType = build.buildType;
				body.buildWithDepot = buildWithDepot;
				if (build.buildType === 'railpack') {
					if (build.rootDirectory) body.rootDirectory = build.rootDirectory;
					if (build.detectedFramework) body.framework = build.detectedFramework;
					if (build.installCommand.trim()) body.installCommand = build.installCommand.trim();
					if (build.buildCommand.trim()) body.buildCommand = build.buildCommand.trim();
					if (build.outputDirectory.trim()) body.outputDirectory = build.outputDirectory.trim();
					if (build.startCommand.trim() && !build.outputDirectory.trim()) {
						body.startCommand = build.startCommand.trim();
					}
				}
				if (build.buildType === 'dockerfile') {
					body.dockerfilePath = build.dockerfilePath;
					body.buildFromRoot = build.buildFromRoot;
					if (build.selectedStage) {
						body.target = build.selectedStage;
					}
				}
			} else {
				body.image = image.trim();
				if (imageStartCommand.trim()) body.startCommand = imageStartCommand.trim();
				if (imagePullPolicy !== 'auto') body.imagePullPolicy = imagePullPolicy;
			}

			const response = await apiFetch(endpoint, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});

			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't create app");
			}

			const deployment = await response.json();
			if (appIconFile) {
				const form = new FormData();
				form.append('file', appIconFile);
				const iconResponse = await apiFetch(`/apiv1/deployments/${deployment.id}/icon`, {
					method: 'POST',
					body: form
				});
				if (!iconResponse.ok) {
					toasts.add({ title: "App created, but its picture couldn't be saved", color: 'error' });
				}
			}

			toasts.add({
				title: 'App created',
				description:
					deploymentSource === 'image' ? 'Provisioning started' : 'Building from the repository',
				color: 'success'
			});

			if (deploymentSource !== 'image') {
				goto(`/${orgSlug}/deployments/${deployment.id}/progress`);
			} else {
				goto(`/${orgSlug}/deployments/${deployment.id}`);
			}
		} catch (e) {
			formError = e instanceof Error ? e.message : "Couldn't create app";
		} finally {
			submitting = false;
		}
	}

	onMount(() => {
		deploymentSource = initialSource;
		checkGitHubStatus();
	});

	let preloading: Promise<void> | undefined;
	function preloadConnections() {
		if (knownConnections || git) return;
		preloading ??= fetchGitConnections()
			.then((connections) => {
				knownConnections ??= connections;
			})
			.catch(() => {})
			.finally(() => (preloading = undefined));
	}

	$effect(() => {
		orgSlug;
		projectSlug;
		wsSlug;
		if (orgSlug && projectSlug) {
			fetchProjectData();
			return;
		}
		if (!seededPendingProject) {
			seededPendingProject = true;
			pendingProjectName = $page.url.searchParams.get('project');
		}
		loading = false;
	});

	let selectedAccount = $state<string | null>(null);
	let debouncedQuery = $state('');

	$effect(() => {
		const typed = repoQuery.trim();
		if (!typed) {
			debouncedQuery = '';
			return;
		}
		const timer = setTimeout(() => (debouncedQuery = typed), 200);
		return () => clearTimeout(timer);
	});

	const accounts = $derived(installations.map((i) => ({ login: i.accountLogin })));
	const searchInstallation = $derived(
		installations.find((i) => i.accountLogin === selectedAccount) ??
			installations.find((i) => i.accountLogin === defaultAccount(installations)) ??
			null
	);
	const searchTarget = $derived.by(() => {
		const parsed = parseRepoInput(debouncedQuery);
		if (parsed) {
			const owner = installations.find(
				(i) => i.accountLogin.toLowerCase() === parsed.owner.toLowerCase()
			);
			return owner ? { account: owner.accountLogin, q: parsed.repo } : null;
		}
		return searchInstallation
			? { account: searchInstallation.accountLogin, q: debouncedQuery }
			: null;
	});
	const targetInstallation = $derived(
		installations.find((i) => i.accountLogin === searchTarget?.account) ?? null
	);
	const repoResults = createQuery(() => {
		const options = repoSearchQueryOptions(searchTarget?.account ?? '', searchTarget?.q ?? '');
		return {
			...options,
			enabled: deploymentSource === 'github' && githubLinked === true && !!searchTarget,
			placeholderData: (
				previous: Awaited<ReturnType<typeof options.queryFn>> | undefined,
				previousQuery?: { queryKey: readonly unknown[] }
			) => (previousQuery?.queryKey[1] === options.queryKey[1] ? previous : undefined)
		};
	});

	function matchesTyped(fullName: string, typed: string) {
		const parsed = parseRepoInput(typed);
		const name = fullName.toLowerCase();
		if (parsed) return name.startsWith(`${parsed.owner}/${parsed.repo}`.toLowerCase());
		const words = (name.split('/')[1] ?? name).split(/[^a-z0-9]+/);
		return typed
			.toLowerCase()
			.split(/[^a-z0-9]+/)
			.filter(Boolean)
			.every((term) => words.some((word) => word.startsWith(term)));
	}

	const typedQuery = $derived(repoQuery.trim());
	const repoSettled = $derived(!repoResults.isPlaceholderData && typedQuery === debouncedQuery);
	const repoSearching = $derived(
		!!typedQuery && !!searchTarget && (!repoSettled || repoResults.isFetching)
	);
	const reposLoading = $derived(
		githubLinked === null || (!repoResults.data && repoResults.isFetching)
	);
	const searchError = $derived(
		repoResults.error instanceof RepoSearchError
			? repoResults.error
			: repoResults.error
				? new RepoSearchError("Couldn't search your repositories.", null, null)
				: null
	);
	const listedRepos = $derived.by((): Repository[] => {
		const found = searchTarget ? (repoResults.data?.repositories ?? []) : [];
		const list =
			repoSettled || !typedQuery
				? found
				: found.filter((r) => matchesTyped(r.full_name, typedQuery));
		if (
			!typedQuery &&
			selectedRepo &&
			selectedRepo.full_name.split('/')[0] === searchTarget?.account &&
			!list.some((r) => r.full_name === selectedRepo?.full_name)
		) {
			return [selectedRepo, ...list];
		}
		return list;
	});
	const parsedRepoInput = $derived(parseRepoInput(repoQuery.trim()));
	const parsedRepoIsListed = $derived(
		!!parsedRepoInput &&
			listedRepos.some(
				(r) =>
					r.full_name.toLowerCase() ===
					`${parsedRepoInput.owner}/${parsedRepoInput.repo}`.toLowerCase()
			)
	);
	const repoOptions = $derived<DropdownOption[]>(
		listedRepos.map((r) => {
			const [owner, repoName] = r.full_name.split('/');
			return { value: r.full_name, label: owner === selectedAccount ? repoName : r.full_name };
		})
	);
	const repoValue = $derived(selectedRepo?.full_name ?? (repoUrl ? repoSearch : ''));
	const branchOptions = $derived<DropdownOption[]>([
		...(branch && !branches.some((b) => b.name === branch)
			? [{ value: branch, label: branch }]
			: []),
		...branches.map((b) => ({ value: b.name, label: b.name }))
	]);
	const defaultBranch = $derived(selectedRepo?.default_branch ?? null);

	function pickRepoByName(fullName: string) {
		const repo = listedRepos.find((r) => r.full_name === fullName);
		if (repo) {
			selectRepo(repo);
			return;
		}
		const parsed = parseRepoInput(fullName);
		if (parsed) confirmManualRepo(parsed);
	}

	function pickBranchByName(name: string) {
		const match = branches.find((b) => b.name === name);
		if (match) selectBranch(match);
		else useCustomBranch(name);
	}

	const isRepoSource = $derived(deploymentSource === 'github' || deploymentSource === 'git');
	const hasRepo = $derived(
		deploymentSource === 'git' ? !!gitSelection : !!(selectedRepo || repoUrl)
	);
	const appName = $derived(name.trim() || 'app');
	const stageOptions = $derived<DropdownOption[]>([
		{ value: '', label: 'Final stage' },
		...build.dockerfileStages.map((st) => ({ value: st, label: st, mono: true }))
	]);
	const dockerfileOptions = $derived<DropdownOption[]>(
		build.dockerfiles.map((df) => ({ value: df, label: df }))
	);
	const envCount = $derived(
		(envViewMode === 'raw' ? rawToEnvVars(envRawText) : envVars).filter((e) => e.key.trim()).length
	);
	const buildNote = $derived(
		build.buildType === 'dockerfile'
			? `${build.dockerfilePath || 'Dockerfile'}${build.selectedStage ? `, ${build.selectedStage}` : ''}`
			: build.buildSettingsTouched
				? 'Custom commands'
				: 'Detected'
	);
	const quotaMe = createQuery(() => quotaMeQuery($selectedOrganization?.id ?? null));
	const podKind = $derived(
		deploymentSource === 'image' && isDatabaseImage(image) ? 'database' : 'app'
	);
	const resourcesNote = $derived(
		$instanceFeatures.resourceLimits === 'off'
			? 'No limits'
			: describeResources(
					resourceCpuMilli,
					resourceMemoryBytes,
					quotaMe.data?.newAppDefaults?.[podKind]
				)
	);
	$effect(() => {
		if (deploymentSource !== 'git') return;
		const source = new GitSource(
			selectGit,
			(detected) => applyDetection(gitBuild, detected as Detection),
			untrack(() => knownConnections)
		);
		git = source;
		untrack(() => source.load());
		return () => {
			if (source.loaded) knownConnections = source.connections;
			source.stop();
			git = null;
			gitSelection = null;
			gitBuild.forget();
		};
	});

	const picture = (login: string) => ({
		username: login,
		imageUrl: `https://github.com/${login}.png?size=40`
	});

	const githubRepository = $derived<RepositorySource>({
		owner: {
			name: 'GitHub account',
			value: selectedAccount,
			placeholder: 'Account',
			leading: selectedAccount ? accountMark : undefined,
			menu: accountMenu
		},
		query: repoQuery,
		onquery: (query) => (repoQuery = query),
		repository: {
			value: repoValue,
			options: repoOptions,
			filter: false,
			loading: reposLoading || (repoSearching && listedRepos.length === 0),
			searching: repoSearching,
			searchPlaceholder: 'Search, or paste owner/repo',
			creatable: !!parsedRepoInput && !parsedRepoIsListed,
			createLabel: () =>
				parsedRepoInput ? `Use ${parsedRepoInput.owner}/${parsedRepoInput.repo}` : '',
			onchange: pickRepoByName,
			onclear: clearRepoSelection,
			trailing: lock,
			optionLeading: repoGlyph,
			empty: repoEmpty
		},
		branch: {
			value: branch,
			options: branchOptions,
			loading: loadingBranches,
			disabled: !hasRepo,
			onchange: pickBranchByName,
			onclear: () => {
				selectedBranch = null;
				branch = '';
			},
			trailing: defaultTag
		}
	});

	function gitRepository(source: GitSource | null): RepositorySource {
		const connection = source?.connection;
		const typed = source?.query.trim() ?? '';
		return {
			owner: {
				name: 'Git provider',
				value: connection?.name,
				placeholder: 'Provider',
				loading: !source?.loaded,
				leading: connection ? hostMark : undefined,
				menu: providerMenu
			},
			query: source?.query ?? '',
			onquery: (query) => source && (source.query = query),
			repository: {
				value: source?.selected?.id ?? source?.path ?? '',
				options: source?.repoOptions ?? [],
				loading: source?.loadingRepos,
				disabled: !connection,
				searchPlaceholder: 'Search or paste a URL',
				creatable: /^https?:\/\//.test(typed),
				createLabel: () => 'Use this URL',
				oncreate: (url) => source?.typeUrl(url),
				onchange: (id) => source?.pickRepo(id),
				onclear: () => source?.clear(),
				trailing: gitLock,
				optionLeading: repoGlyph
			},
			url:
				connection && !connection.canList
					? {
							value: source!.url,
							placeholder: `https://${connection.host}/team/app`,
							oninput: (url) => source!.typeUrl(url)
						}
					: undefined,
			branch: {
				value: source?.branch ?? '',
				options: source?.branchOptions ?? [],
				loading: source?.loadingBranches || source?.detecting,
				disabled: !source?.path,
				onchange: (name) => source?.setBranch(name)
			}
		};
	}

	const repositorySource = $derived(
		deploymentSource === 'git' ? gitRepository(git) : githubRepository
	);
	const unlinked = $derived(
		deploymentSource === 'git' && !!git?.loaded && git.connections.length === 0
	);

	const created = $derived([
		{
			name: appName,
			type: 'deployment' as const,
			note:
				deploymentSource === 'image'
					? 'Image'
					: build.buildType === 'dockerfile'
						? 'Dockerfile'
						: (frameworkLabel(build.detectedFramework) ?? 'App')
		},
		...ports
			.filter((p) => p.containerPort > 0 && p.reach !== 'internal')
			.map((p) => ({
				name: `Port ${p.containerPort}`,
				type: 'ingress' as const,
				note: REACH_LABEL[p.reach]
			})),
		...volumes
			.filter((v) => v.pvcName?.trim())
			.map((v) => ({ name: v.pvcName!.trim(), type: 'volume' as const }))
	]);
</script>

{#snippet lock(option: DropdownOption)}
	{#if listedRepos.find((r) => r.full_name === option.value)?.private}
		<Icon icon={Lock} text="footnote" class="text-faint" aria-label="Private" />
	{/if}
{/snippet}

{#snippet gitLock(option: DropdownOption)}
	{#if git?.repos.find((r) => r.id === option.value)?.private}
		<Icon icon={Lock} text="footnote" class="text-faint" aria-label="Private" />
	{/if}
{/snippet}

{#snippet accountMark()}
	{#if selectedAccount}<Avatar user={picture(selectedAccount)} size={20} />{/if}
{/snippet}

{#snippet accountMenu()}
	{#each accounts as { login } (login)}
		<MenuItem
			onclick={() => selectAccount(login)}
			aria-current={login === selectedAccount ? 'true' : undefined}
		>
			{#snippet leading()}<Avatar user={picture(login)} />{/snippet}
			{login}
		</MenuItem>
	{:else}
		<MenuItem disabled>No connected accounts yet</MenuItem>
	{/each}
	{#if githubAppInstallUrl}
		<MenuSeparator />
		<MenuItem icon={Plus} href={githubAppInstallUrl} target="_blank" rel="noopener noreferrer">
			Add GitHub account
		</MenuItem>
	{/if}
{/snippet}

{#snippet hostMark()}
	{#if git?.connection}
		<GitHostMark host={gitHostOf(git.connection.provider, git.connection.host)} />
	{/if}
{/snippet}

{#snippet providerMenu()}
	{#each git?.connections ?? [] as c (c.id)}
		<MenuItem
			plain
			checked={c.id === git?.connectionId}
			description={c.host}
			onclick={() => git?.pickConnection(c.id)}
		>
			{#snippet leading()}<GitHostMark host={gitHostOf(c.provider, c.host)} />{/snippet}
			{c.name}
		</MenuItem>
	{/each}
	<MenuSeparator />
	<MenuItem icon={Plus} href="/user/settings?section=git">Link a provider</MenuItem>
{/snippet}

{#snippet repoGlyph()}
	<Icon icon={BookMarked} text="body" class="text-muted" />
{/snippet}

{#snippet defaultTag(option: DropdownOption)}
	{#if option.value === defaultBranch}<Badge>Default</Badge>{/if}
{/snippet}

{#snippet repoEmpty(typed: string)}
	{#if searchError}
		<EmptyState
			size="sm"
			kind="error"
			title="Couldn't load repositories"
			description={searchError.message}
		>
			{#if searchError.code === 'github_reconnect'}
				<Button variant="secondary" size="sm" href="/user/settings">Connect GitHub</Button>
			{/if}
		</EmptyState>
	{:else}
		<EmptyState
			size="sm"
			kind={typed ? 'filtered' : 'empty'}
			title={typed
				? `No repositories match “${typed}”`
				: `No repositories on ${searchTarget?.account ?? 'this account'}`}
		>
			{#if targetInstallation}
				<Button
					variant="secondary"
					size="sm"
					href={installationSettingsUrl(targetInstallation)}
					target="_blank"
					rel="noopener noreferrer">Configure on GitHub</Button
				>
			{/if}
		</EmptyState>
	{/if}
{/snippet}

<svelte:head><title>New app</title></svelte:head>

<PageLayout>
	{#snippet header()}
		<Breadcrumbs
			crumbs={[
				{ label: 'Home', href: `/${orgSlug}` },
				{
					label: 'New',
					href: `/${orgSlug}/new${projectSlug ? `?projectSlug=${projectSlug}` : ''}`
				},
				{ label: 'App' }
			]}
		/>
		<PageHeader title="New app" />
	{/snippet}

	{#if error}
		<EmptyState
			kind="error"
			title="Couldn't load this project"
			description={error}
			onretry={fetchProjectData}
		/>
	{:else if loading || project || pendingProjectName}
		<Grid>
			<GridCell span={8} sm={6}>
				<form
					novalidate
					onsubmit={(e) => {
						e.preventDefault();
						submit();
					}}
				>
					<Stack gap="lg">
						<Card title="Source">
							{#snippet actions()}
								<div
									class="contents"
									onpointerenter={preloadConnections}
									onfocusin={preloadConnections}
								>
									<SegmentedControl
										label="Source"
										size="sm"
										options={SOURCE_OPTIONS}
										bind:value={
											() => deploymentSource, (v) => switchSource(v as typeof deploymentSource)
										}
									/>
								</div>
							{/snippet}

							<Stack gap="md">
								<Swap
									key={deploymentSource === 'image'
										? 'image'
										: git?.failed
											? 'failed'
											: unlinked
												? 'unlinked'
												: 'repository'}
								>
									<Stack gap="md">
										{#if deploymentSource === 'image'}
											<Field label="Image" hint={imagePortHint}>
												<Input
													bind:value={image}
													size="lg"
													placeholder="ghcr.io/org/app:latest"
													mono
													icon={Container}
												/>
											</Field>
										{:else if git?.failed}
											<EmptyState
												size="sm"
												kind="error"
												title="Couldn't load git providers"
												onretry={() => git?.load()}
											/>
										{:else if unlinked}
											<Alert tone="info" title="No git providers linked">
												Link GitLab, Gitea, Codeberg, Bitbucket or any git host in
												<a href="/user/settings?section=git">your settings</a>.
											</Alert>
										{:else}
											{#if deploymentSource === 'github' && githubLinked === false}
												<Alert tone="warning" title="GitHub not connected">
													Paste owner/repo into the repository search to deploy a public repo.
													{#snippet actions()}
														<Button variant="secondary" size="sm" href="/user/settings"
															>Connect GitHub</Button
														>
													{/snippet}
												</Alert>
											{:else if deploymentSource === 'github' && githubLinked && installations.length === 0}
												<Alert
													tone="warning"
													title="Install the GitHub App to list your repositories"
												>
													{#snippet actions()}
														{#if githubAppInstallUrl}
															<Button
																variant="secondary"
																size="sm"
																href={githubAppInstallUrl}
																target="_blank">Install</Button
															>
														{/if}
													{/snippet}
												</Alert>
											{/if}
											<RepositoryFields source={repositorySource} />
										{/if}
									</Stack>
								</Swap>

								<div class="app-name-picture">
									<Field label="Name" for="nd-name">
										<Input
											id="nd-name"
											size="lg"
											bind:value={name}
											oninput={() => (nameTouched = true)}
											placeholder="app-name"
											mono
										/>
									</Field>
									<FilePicker
										bind:element={appIconInput}
										accept="image/jpeg,image/png,image/gif,image/webp"
										onchange={(event) => {
											const file = (event.currentTarget as HTMLInputElement).files?.[0];
											if (file && file.size <= 2 * 1024 * 1024) {
												appIconFile = file;
												appIconPreview = URL.createObjectURL(file);
											} else if (file) {
												toasts.add({ title: 'Use an image under 2 MB', color: 'error' });
											}
										}}
									/>
									<Button
										variant="secondary"
										size="lg"
										type="button"
										class="app-picture"
										onclick={() => appIconInput?.click()}
									>
										{#snippet leading()}
											{#if appIconPreview}<img src={appIconPreview} alt="" />{:else}<Icon
													icon={ImagePlus}
													text="body"
													weight="medium"
												/>{/if}
										{/snippet}
										{appIconFile ? 'Change app picture' : 'Add app picture'}
									</Button>
								</div>

								{#if isRepoSource}
									<Field label="Build with">
										<Dropdown
											size="lg"
											value={frameworkValue}
											options={FRAMEWORK_OPTIONS}
											onchange={onFrameworkPicked}
											loading={build.loadingDockerfiles}
											ariaLabel="Build with"
										>
											{#snippet icon(value)}
												<FrameworkIcon
													framework={value === DOCKERFILE_OPTION ? 'dockerfile' : value}
												/>
											{/snippet}
										</Dropdown>
									</Field>
									{#if build.buildType === 'railpack' && build.detectedApps.length > 1}
										<Reveal>
											<Field label="App in this repository">
												<Dropdown
													size="lg"
													mono
													ariaLabel="App in this repository"
													value={build.rootDirectory}
													options={rootDirectoryOptions}
													onchange={(dir) => {
														const app = build.detectedApps.find((a) => a.dir === dir);
														if (app) build.pickApp(app);
													}}
												>
													{#snippet icon(dir)}<FrameworkIcon
															framework={frameworkOfDir(dir)}
														/>{/snippet}
												</Dropdown>
											</Field>
										</Reveal>
									{/if}
								{/if}

								<Divider />

								{#if isRepoSource}
									<Disclosure title="Build and output settings" note={buildNote}>
										{#if build.buildType === 'dockerfile'}
											<Reveal>
												<Stack gap="md">
													<FieldGrid ratio="golden">
														<Field label="Dockerfile">
															{#if build.dockerfiles.length > 1}
																<SearchPicker
																	size="lg"
																	block
																	mono
																	value={build.dockerfilePath}
																	options={dockerfileOptions}
																	searchPlaceholder="Search or type a path"
																	creatable
																	createLabel={(q) => `Use ${q}`}
																	onchange={selectDockerfile}
																/>
															{:else}
																<Input
																	size="lg"
																	value={build.dockerfilePath}
																	oninput={(e: Event) =>
																		handleDockerfileInput(
																			(e.currentTarget as HTMLInputElement).value
																		)}
																	placeholder="Dockerfile"
																	mono
																/>
															{/if}
														</Field>
														<Field label="Stage">
															<Dropdown
																size="lg"
																bind:value={build.selectedStage}
																options={stageOptions}
																loading={build.loadingStages}
																ariaLabel="Stage"
															/>
														</Field>
													</FieldGrid>
													<ToggleRow
														bind:checked={build.buildFromRoot}
														label="Build from the repository root"
														hint="For a Dockerfile that copies files from outside its own folder."
													/>
												</Stack>
											</Reveal>
										{:else}
											<Reveal>
												<FieldGrid ratio="golden">
													<Field label="Install command">
														<Input
															size="lg"
															value={build.installCommand}
															oninput={(e: Event) => {
																build.installCommand = (e.currentTarget as HTMLInputElement).value;
																build.buildSettingsTouched = true;
															}}
															placeholder="Detected"
															mono
														/>
													</Field>
													<Field label="Build command">
														<Input
															size="lg"
															value={build.buildCommand}
															oninput={(e: Event) => {
																build.buildCommand = (e.currentTarget as HTMLInputElement).value;
																build.buildSettingsTouched = true;
															}}
															placeholder="Detected"
															mono
														/>
													</Field>
													<Field label="Start command">
														<Input
															size="lg"
															value={build.startCommand}
															oninput={(e: Event) => {
																build.startCommand = (e.currentTarget as HTMLInputElement).value;
																build.buildSettingsTouched = true;
															}}
															placeholder={build.outputDirectory
																? 'Not used for a static site'
																: 'Detected'}
															disabled={Boolean(build.outputDirectory)}
															mono
														/>
													</Field>
													<Field label="Output directory" hint="Serves the files as a static site.">
														<Input
															size="lg"
															value={build.outputDirectory}
															oninput={(e: Event) => {
																build.outputDirectory = (e.currentTarget as HTMLInputElement).value;
																build.buildSettingsTouched = true;
															}}
															placeholder="Detected"
															mono
														/>
													</Field>
												</FieldGrid>
											</Reveal>
										{/if}
									</Disclosure>
								{:else}
									<Disclosure
										title="Run settings"
										note={imageStartCommand.trim() ? 'Custom command' : 'Image defaults'}
									>
										<Field label="Start command">
											<Input
												size="lg"
												bind:value={imageStartCommand}
												placeholder="Image default"
												mono
											/>
										</Field>
										<Field
											label="Pull policy"
											hint={imagePullPolicy === 'auto'
												? isMutableTag(image)
													? 'This tag can move, so every start re-pulls it.'
													: 'Pinned tags reuse the copy already on the node.'
												: imagePullPolicy === 'Always'
													? 'Every start fetches the image again.'
													: 'Starts reuse the copy already on the node.'}
										>
											<SegmentedControl
												label="Image pull policy"
												bind:value={imagePullPolicy}
												options={[
													{ value: 'auto', label: 'Automatic' },
													{ value: 'IfNotPresent', label: 'Use cached' },
													{ value: 'Always', label: 'Always re-pull' }
												]}
											/>
										</Field>
										{#if imagePullPolicy === 'IfNotPresent' && isMutableTag(image)}
											<Reveal>
												<Alert tone="warning" title="This tag can move">
													A new push to this tag doesn't appear on restart. Automatic handles this.
												</Alert>
											</Reveal>
										{/if}
									</Disclosure>
								{/if}

								{#if build.detectedScore && isRepoSource}
									<Alert tone="info" title="Configured by {build.detectedScore.file}">
										{#if build.detectedScore.resources.filter((r) => r.type === 'postgres').length > 0}
											Provisions {build.detectedScore.resources
												.filter((r) => r.type === 'postgres')
												.map((r) => `Postgres “${r.name}”`)
												.join(', ')} and connects it.
										{/if}
										{#if build.detectedScore.ports.length > 0}
											Ports {build.detectedScore.ports.join(', ')}.
										{/if}
										{#if build.detectedScore.domain}
											Routes {build.detectedScore.domain}.
										{/if}
										{#if build.detectedScore.warnings.length > 0}
											<p class="text-warning">{build.detectedScore.warnings[0]}</p>
										{/if}
									</Alert>
								{/if}
							</Stack>
						</Card>

						<Card title="Environment variables">
							{#snippet actions()}
								<SegmentedControl
									label="Editor mode"
									size="sm"
									options={ENV_MODE_OPTIONS}
									bind:value={() => envViewMode, (v) => (envViewMode = v as typeof envViewMode)}
									onchange={() => (envsManuallyEdited = true)}
								/>
							{/snippet}
							<EnvVarEditor
								stack={false}
								bind:rows={envVars}
								bind:mode={envViewMode}
								bind:raw={envRawText}
								secrets
								minRows={1}
								onedit={() => (envsManuallyEdited = true)}
							/>
						</Card>

						<Card title="Networking">
							<RowList
								label="Ports"
								items={ports}
								key={(p) => p.id}
								columns={[
									{ label: 'Port', width: '8rem' },
									{ label: 'Protocol', width: '5.25rem' },
									{ label: 'Reach' }
								]}
								addLabel="Add port"
								onadd={addPort}
								onremove={removePort}
								removeLabel={(p) => `Remove port ${p.containerPort}`}
								minRows={1}
							>
								{#snippet row(port, index)}
									<Input
										type="number"
										bind:value={port.containerPort}
										oninput={() => (portsManuallyEdited = true)}
										min="1"
										placeholder="80"
										aria-label="Port"
										mono
									/>
									<SegmentedControl
										label="Protocol"
										size="sm"
										options={PROTOCOL_OPTIONS}
										bind:value={() => port.protocol, (v) => setProtocol(index, v)}
									/>
									<Dropdown
										bind:value={() => port.reach, (v) => (port.reach = v as Reach)}
										options={reachOptions(port.protocol)}
										ariaLabel="Reach for port {port.containerPort}"
									/>
								{/snippet}
							</RowList>
						</Card>

						<Card title="Advanced">
							<DisclosureGroup>
								<Disclosure
									title="Storage"
									note={volumes.length
										? `${volumes.length} ${volumes.length === 1 ? 'volume' : 'volumes'}`
										: 'None'}
								>
									<RowList
										label="Volumes"
										items={volumes}
										key={(v) => v.id}
										columns={[
											{ label: 'Name' },
											{ label: 'Mount path' },
											{ label: 'Read-only', width: '4rem' }
										]}
										addLabel="Add volume"
										onadd={addVolume}
										onremove={removeVolume}
										removeLabel={(v) => `Remove ${v.pvcName || 'volume'}`}
									>
										{#snippet row(volume)}
											<Input
												bind:value={volume.pvcName}
												placeholder="data"
												aria-label="Volume name"
											/>
											<Input
												bind:value={volume.mountPath}
												placeholder="/data"
												aria-label="Mount path"
												mono
											/>
											<Switch bind:checked={volume.readOnly} label="Read-only" />
										{/snippet}
									</RowList>
								</Disclosure>

								<Disclosure title="Resources" note={resourcesNote}>
									<ResourcePicker
										bind:cpuMilli={resourceCpuMilli}
										bind:memoryBytes={resourceMemoryBytes}
										kind={podKind}
										newApp
									/>
								</Disclosure>

								<Disclosure
									title="Scaling"
									note={`${replicas} ${replicas === 1 ? 'replica' : 'replicas'}`}
								>
									<Field label="Replicas" layout="row">
										<Stepper bind:value={replicas} min={1} max={20} label="Replicas" />
									</Field>
									{#if $isSuperAdmin && isRepoSource && $instanceFeatures.superBuilds}
										<ToggleRow bind:checked={buildWithDepot} label="Orchard's super builds" />
									{/if}
								</Disclosure>
							</DisclosureGroup>
						</Card>

						{#if formError}
							<Reveal>
								<Alert tone="error">{formError}</Alert>
							</Reveal>
						{/if}

						<FormActions>
							<Button variant="ghost" href={basePath}>Cancel</Button>
							<Button
								variant="primary"
								size="lg"
								type="submit"
								loading={submitting}
								disabled={loading}>Deploy</Button
							>
						</FormActions>
					</Stack>
				</form>
			</GridCell>
			<GridCell span={4} sm={6}>
				<aside class="contents">
					<Stack sticky>
						<Card title="Deploy into">
							<Stack gap="sm">
								<ProjectSwitcher
									block
									currentProjectName={project?.name || projectSlug}
									pathSuffix={`/deployments/new?source=${deploymentSource}`}
									{pendingProjectName}
									onPendingProjectChange={(n) => (pendingProjectName = n)}
								/>
								{#if project?.id && !pendingProjectName}
									<EnvironmentSwitcher block projectId={project.id} bind:selectedEnvId />
								{:else if loading && !pendingProjectName}
									<span class="sr-only" role="status">Loading project</span>
									<Skeleton height="var(--control-md)" rounded="var(--radius-control)" />
								{/if}
							</Stack>
						</Card>
						<Card title="What gets created">
							<ResourceList items={created} />
						</Card>
					</Stack>
				</aside>
			</GridCell>
		</Grid>
	{/if}
</PageLayout>

<style>
	.app-name-picture {
		display: grid;
		grid-template-columns: minmax(0, 1fr) max-content;
		align-items: end;
		gap: var(--gap-row);
	}
	:global(.app-picture img) {
		width: 2rem;
		height: 2rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		mask: var(--squircle);
		corner-shape: var(--corner);
		object-fit: cover;
	}
</style>
