import type { DetectedApp } from './deployment-helpers';

type Score = {
	file: string;
	name: string;
	ports: number[];
	resources: { name: string; type: string }[];
	domain: string | null;
	warnings: string[];
};

export type Detection = {
	buildType: 'dockerfile' | 'railpack';
	dockerfilePath: string | null;
	dockerfiles: string[];
	stages: string[];
	ports?: number[];
	env?: { key: string; value: string }[];
	framework: string | null;
	apps?: DetectedApp[];
	score?: Score | null;
	rootDirectory?: string | null;
};

const DOCKERFILE = 'Dockerfile';

export class RepositoryBuild {
	buildType = $state<'dockerfile' | 'railpack'>('dockerfile');
	buildTypeTouched = false;
	detectedFramework = $state<string | null>(null);
	detectedApps = $state<DetectedApp[]>([]);
	detectedScore = $state<Score | null>(null);
	rootDirectory = $state('');
	rootDirectoryTouched = false;
	installCommand = $state('');
	buildCommand = $state('');
	startCommand = $state('');
	outputDirectory = $state('');
	buildSettingsTouched = $state(false);
	dockerfiles = $state<string[]>([]);
	dockerfilePath = $state(DOCKERFILE);
	dockerfileStages = $state<string[]>([]);
	selectedStage = $state('');
	loadingDockerfiles = $state(false);
	loadingStages = $state(false);
	ports: number[] = [];
	env: { key: string; value: string }[] = [];

	#found = false;
	#fromRoot = $state<boolean | null>(null);

	get buildFromRoot() {
		return (
			this.#fromRoot ??
			this.dockerfilePath
				.trim()
				.replace(/^\.?\//, '')
				.includes('/')
		);
	}

	set buildFromRoot(on: boolean) {
		this.#fromRoot = on;
	}

	useApp(app: DetectedApp | undefined) {
		this.detectedFramework = app?.framework ?? this.detectedFramework;
		this.installCommand = app?.installCommand ?? '';
		this.buildCommand = app?.buildCommand ?? '';
		this.startCommand = app?.startCommand ?? '';
		this.outputDirectory = app?.outputDirectory ?? '';
	}

	pickApp(app: DetectedApp) {
		this.rootDirectory = app.dir;
		this.rootDirectoryTouched = true;
		if (!this.buildSettingsTouched) this.useApp(app);
	}

	detected(found: Detection) {
		this.#found = true;
		this.dockerfiles = found.dockerfiles;
		this.detectedFramework = found.framework;
		this.detectedApps = found.apps ?? [];
		this.detectedScore = found.score ?? null;
		if (!this.buildTypeTouched) this.buildType = found.buildType;
		if (!this.rootDirectoryTouched) this.rootDirectory = found.rootDirectory ?? '';
		if (!this.buildSettingsTouched) {
			this.useApp(this.detectedApps.find((app) => app.dir === this.rootDirectory));
		}
		if (found.buildType === 'dockerfile' && found.dockerfilePath) {
			this.dockerfilePath = found.dockerfilePath;
			this.dockerfileStages = found.stages;
			this.selectedStage = '';
		}
		this.ports = found.ports ?? [];
		this.env = found.env ?? [];
	}

	forgetDockerfile() {
		this.dockerfiles = [];
		this.dockerfilePath = DOCKERFILE;
		this.dockerfileStages = [];
		this.selectedStage = '';
		this.#fromRoot = null;
	}

	forget() {
		if (!this.#found) return false;
		this.#found = false;
		if (this.dockerfiles.includes(this.dockerfilePath)) this.forgetDockerfile();
		this.dockerfiles = [];
		this.detectedApps = [];
		this.detectedScore = null;
		this.rootDirectory = '';
		this.rootDirectoryTouched = false;
		if (!this.buildTypeTouched) {
			this.buildType = 'dockerfile';
			this.detectedFramework = null;
		}
		if (!this.buildSettingsTouched) this.useApp(undefined);
		this.ports = [];
		this.env = [];
		return true;
	}
}
