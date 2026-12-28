import type { DropdownOption } from '@orchardlabs/ui';
import {
	detectGitRepo,
	fetchGitBranches,
	fetchGitConnections,
	fetchGitRepos,
	repoPathOn,
	type GitBranch,
	type GitConnection,
	type GitRepo
} from '$lib/components/user-settings/git-connections';

export type GitSelection = {
	connectionId: string;
	repoUrl: string;
	repoPath: string;
	branch: string;
	externalRepoId: string | null;
};

const TYPING = 400;

export class GitSource {
	connections = $state<GitConnection[]>([]);
	loaded = $state(false);
	failed = $state(false);
	connectionId = $state('');
	repos = $state<GitRepo[]>([]);
	loadingRepos = $state(false);
	query = $state('');
	url = $state('');
	selected = $state<GitRepo | null>(null);
	branches = $state<GitBranch[]>([]);
	loadingBranches = $state(false);
	branch = $state('');
	detecting = $state(false);

	connection = $derived(this.connections.find((c) => c.id === this.connectionId) ?? null);
	repoOptions = $derived<DropdownOption[]>(
		this.repos.map((r) => ({ value: r.id, label: r.fullName }))
	);
	branchOptions = $derived<DropdownOption[]>(
		this.branches.map((b) => ({ value: b.name, label: b.name }))
	);
	path = $derived(
		this.connection
			? this.selected
				? this.selected.fullName
				: repoPathOn(this.connection, this.url)
			: null
	);

	#repoRun = 0;
	#branchRun = 0;
	#detectRun = 0;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#onSelect: (selection: GitSelection | null) => void;
	#onDetect: (detected: Record<string, unknown>) => void;

	constructor(
		onSelect: (selection: GitSelection | null) => void,
		onDetect: (detected: Record<string, unknown>) => void,
		known: GitConnection[] | null
	) {
		this.#onSelect = onSelect;
		this.#onDetect = onDetect;
		if (known?.length) {
			this.connections = known;
			this.loaded = true;
		}
	}

	async load() {
		if (this.connections[0]) this.pickConnection(this.connections[0].id);
		try {
			this.connections = await fetchGitConnections();
			this.failed = false;
			if (!this.connection && this.connections[0]) this.pickConnection(this.connections[0].id);
		} catch {
			this.failed = this.connections.length === 0;
		} finally {
			this.loaded = true;
		}
	}

	stop() {
		this.#forget();
		this.#repoRun++;
		this.#onSelect = () => {};
		this.#onDetect = () => {};
	}

	async pickConnection(id: string) {
		this.connectionId = id;
		this.repos = [];
		this.clear();
		const c = this.connections.find((x) => x.id === id);
		const run = ++this.#repoRun;
		this.loadingRepos = !!c?.canList;
		if (!c?.canList) return;
		const repos = await fetchGitRepos(id).catch(() => []);
		if (run !== this.#repoRun) return;
		this.repos = repos;
		this.loadingRepos = false;
	}

	async pickRepo(id: string) {
		const repo = this.repos.find((r) => r.id === id);
		if (!repo) return;
		this.selected = repo;
		this.url = repo.url;
		this.query = repo.fullName;
		await this.#loadBranches(repo.fullName, repo.defaultBranch);
	}

	setBranch(name: string) {
		this.branch = name;
		this.#emit();
		this.#detect();
	}

	typeUrl(text: string) {
		this.#forget();
		this.url = text;
		this.selected = null;
		this.#onSelect(null);
		this.#timer = setTimeout(() => {
			const path = this.connection && repoPathOn(this.connection, this.url);
			if (path) this.#loadBranches(path, null);
		}, TYPING);
	}

	clear() {
		this.#forget();
		this.selected = null;
		this.url = '';
		this.query = '';
		this.branches = [];
		this.branch = '';
		this.#onSelect(null);
	}

	#forget() {
		clearTimeout(this.#timer);
		this.#branchRun++;
		this.#detectRun++;
		this.loadingBranches = false;
		this.detecting = false;
	}

	async #loadBranches(path: string, preferred: string | null) {
		if (!this.connection) return;
		this.#forget();
		const run = this.#branchRun;
		this.loadingBranches = this.connection.canList;
		this.branches = [];
		this.branch = '';
		this.#onSelect(null);
		const branches = this.connection.canList
			? await fetchGitBranches(this.connection.id, path).catch(() => [])
			: [];
		if (run !== this.#branchRun) return;
		this.branches = branches;
		this.loadingBranches = false;
		const named = (name: string | null) => this.branches.find((b) => b.name === name)?.name;
		this.setBranch(
			named(preferred) ||
				this.branches.find((b) => b.name === 'main' || b.name === 'master')?.name ||
				this.branches[0]?.name ||
				preferred ||
				'main'
		);
	}

	#emit() {
		if (!this.connection || !this.path || !this.branch) {
			this.#onSelect(null);
			return;
		}
		this.#onSelect({
			connectionId: this.connection.id,
			repoUrl: this.selected?.url ?? this.url.trim().replace(/\.git$/, ''),
			repoPath: this.path,
			branch: this.branch,
			externalRepoId: this.selected?.id ?? null
		});
	}

	async #detect() {
		if (!this.connection?.canList || !this.path || !this.branch) return;
		const run = ++this.#detectRun;
		this.detecting = true;
		try {
			const detected = await detectGitRepo(this.connection.id, this.path, this.branch);
			if (run === this.#detectRun) this.#onDetect(detected);
		} catch {
			return;
		} finally {
			if (run === this.#detectRun) this.detecting = false;
		}
	}
}
