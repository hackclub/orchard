<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import {
		Alert,
		Badge,
		Button,
		Card,
		EmptyState,
		Skeleton,
		FormActions,
		ParamField,
		matchesPattern,
		paramProblem,
		type ParamDef,
		Breadcrumbs,
		Page,
		ProductHeader
	} from '@orchardlabs/ui';
	import { Stack } from '$lib/components/ui';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { env } from '$env/dynamic/public';
	import { apiFetch, toasts, fetchProjectContext } from '$lib/stores';
	import ProjectSwitcher from '$lib/components/ProjectSwitcher.svelte';
	import ResourcePicker from '$lib/components/ResourcePicker.svelte';
	import { templateParam } from '$lib/utils/template-params';
	import ResourceList from '$lib/components/patterns/ResourceList.svelte';
	import { templateCategory } from '$lib/utils/template-categories';

	interface ResourceSummary {
		name: string;
		type: 'deployment' | 'database' | 'ingress';
		cpuMilli: number | null;
		memoryBytes: number | null;
	}

	interface TemplateDetail {
		id: string;
		name: string;
		displayName: string;
		description?: string;
		icon?: string;
		version: string;
		category?: string;
		tags: string[];
		parameters: ParamDef[];
		resources: ResourceSummary[];
	}

	type Sizes = Record<string, { cpuMilli: number | null; memoryBytes: number | null }>;

	const SAMPLE: TemplateDetail = {
		id: 'sample',
		name: 'sample',
		displayName: 'Template',
		description: 'What this template sets up for you',
		version: '1.0.0',
		tags: ['sample', 'example'],
		parameters: [
			{ name: 'appName', displayName: 'App name', type: 'string', required: true },
			{ name: 'host', displayName: 'Domain', type: 'string', required: true }
		],
		resources: [{ name: 'app', type: 'deployment', cpuMilli: 250, memoryBytes: 536_870_912 }]
	};
	const sampleValues = $state<Record<string, any>>({ appName: '', host: '' });
	const sampleSizes = $state<Sizes>({ app: { cpuMilli: null, memoryBytes: null } });

	let template = $state<TemplateDetail | null>(null);
	let project = $state<{ id: string; name: string } | null>(null);
	let loading = $state(true);
	let deploying = $state(false);
	let error = $state<string | null>(null);
	let paramValues = $state<Record<string, any>>({});
	let sizes = $state<Sizes>({});

	const ready = $derived(!loading && !!template);
	const shown = $derived(ready && template ? template : SAMPLE);
	const orgSlug = $derived($page.params.orgSlug ?? '');
	const projectSlug = $derived($page.params.projectSlug ?? '');
	const wsSlug = $derived($page.params.wsSlug);
	const templateId = $derived($page.params.templateId ?? '');

	const APP_DOMAIN = env.PUBLIC_APP_DOMAIN ?? '';

	function isDomainParam(param: ParamDef): boolean {
		if (param.type !== 'string') return false;
		const tokens = param.name.split(/(?=[A-Z])|[_\s-]/).map((t) => t.toLowerCase());
		return tokens.some((t) => t === 'domain' || t === 'host' || t === 'hostname');
	}

	function isNameParam(param: ParamDef): boolean {
		if (param.type !== 'string') return false;
		if (isDomainParam(param)) return false;
		const tokens = param.name.split(/(?=[A-Z])|[_\s-]/).map((t) => t.toLowerCase());
		return tokens.some((t) => t === 'name');
	}

	function slugify(value: string): string {
		return value
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+/, '')
			.substring(0, 60)
			.replace(/-+$/, '');
	}

	function normalizeNameParam(param: ParamDef) {
		if (!isNameParam(param)) return;
		const raw = paramValues[param.name];
		if (typeof raw !== 'string' || !raw.trim()) return;
		const pattern = param.validation?.pattern;
		if (!pattern) return;
		if (matchesPattern(pattern, raw) !== false) return;
		const slug = slugify(raw);
		if (slug && matchesPattern(pattern, slug)) paramValues[param.name] = slug;
	}

	const appNameValue = $derived.by(() => {
		const nameParam = template?.parameters.find((p) => /name/i.test(p.name) && p.type === 'string');
		const v = nameParam ? paramValues[nameParam.name] : '';
		return typeof v === 'string' ? v.trim() : '';
	});

	const suggestedDomain = $derived(
		appNameValue && APP_DOMAIN
			? `${appNameValue
					.toLowerCase()
					.replace(/[^a-z0-9-]+/g, '-')
					.replace(/^-+|-+$/g, '')}.${APP_DOMAIN}`
			: null
	);

	let touched = $state<Record<string, boolean>>({});

	const ORDER = { string: 0, select: 1, number: 2, boolean: 3, secret: 4 } as const;
	const settings = $derived(
		shown.parameters
			.filter((p) => p.type !== 'secret')
			.map(templateParam)
			.toSorted((a, b) => ORDER[a.type] - ORDER[b.type])
	);
	const secrets = $derived(shown.parameters.filter((p) => p.type === 'secret').map(templateParam));

	const problems = $derived(
		Object.fromEntries(
			(template?.parameters ?? []).map((p) => [p.name, paramProblem(p, paramValues[p.name])])
		)
	);
	const blocked = $derived(Object.values(problems).some(Boolean));
	const sized = $derived(shown.resources.filter((r) => r.type !== 'ingress'));

	async function fetchTemplate() {
		try {
			const tplRes = await apiFetch(`/apiv1/templates/${templateId}`);
			if (!tplRes.ok) throw new Error("Couldn't load template");
			template = await tplRes.json();

			for (const param of template!.parameters) {
				if (param.default !== undefined) {
					paramValues[param.name] = param.default;
				} else if (param.type === 'boolean') {
					paramValues[param.name] = false;
				} else {
					paramValues[param.name] = '';
				}
			}
			for (const resource of template!.resources) {
				if (resource.type !== 'ingress') {
					sizes[resource.name] = { cpuMilli: null, memoryBytes: null };
				}
			}
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't load template";
		}
	}

	async function fetchProject() {
		try {
			project = await fetchProjectContext({ orgSlug, projectSlug, wsSlug });
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't load project";
		}
	}

	async function fetchData() {
		loading = true;
		error = null;
		await Promise.all([fetchTemplate(), fetchProject()]);
		loading = false;
	}

	async function deploy() {
		if (!project || !template) return;
		touched = Object.fromEntries(template.parameters.map((p) => [p.name, true]));
		if (blocked) return;

		deploying = true;
		error = null;

		try {
			const response = await apiFetch(`/apiv1/projects/${project.id}/template-instances`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					templateId: template.id,
					parameters: paramValues,
					resourceOverrides: Object.fromEntries(
						Object.entries(sizes).map(([name, size]) => [
							name,
							{ cpuRequestMilli: size.cpuMilli, memoryRequestBytes: size.memoryBytes }
						])
					)
				})
			});

			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't deploy template");
			}

			const instance = await response.json();

			toasts.add({
				title: 'Template deployed',
				description: `${template.displayName} is deployed`,
				color: 'success'
			});

			goto(`/${orgSlug}/template-instances/${instance.id}`);
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't deploy template";
		} finally {
			deploying = false;
		}
	}

	onMount(fetchData);

	let didInit = $state(false);
	$effect(() => {
		orgSlug;
		projectSlug;
		wsSlug;
		if (!didInit) {
			didInit = true;
			return;
		}
		if (orgSlug && projectSlug) {
			fetchProject();
		}
	});
</script>

<svelte:head><title>Deploy {template?.displayName ?? 'template'}</title></svelte:head>

{#snippet crumbs()}
	<Breadcrumbs
		crumbs={[
			{ label: 'Home', href: `/${orgSlug}` },
			{ label: 'New', href: `/${orgSlug}/new?projectSlug=${projectSlug}` },
			{ label: template?.displayName ?? 'Template' }
		]}
	/>
{/snippet}

{#snippet intro(tpl: TemplateDetail)}
	<ProductHeader
		title={tpl.displayName}
		eyebrow={templateCategory(tpl.category)}
		description={tpl.description}
		icon={tpl.icon}
	>
		{#snippet meta()}
			<Badge>v{tpl.version}</Badge>
			{#each tpl.tags.slice(0, 3) as tag (tag)}<Badge>{tag}</Badge>{/each}
		{/snippet}
	</ProductHeader>
{/snippet}

{#snippet fields(values: Record<string, any>, picked: Sizes)}
	{#if settings.length}
		<Card title="Configure">
			<Stack gap="lg">
				{#each settings as param (param.name)}
					<ParamField
						{param}
						bind:value={values[param.name]}
						error={touched[param.name] ? problems[param.name] : null}
						disabled={deploying}
						suggestion={isDomainParam(param) ? suggestedDomain : null}
						onblur={() => {
							normalizeNameParam(param);
							touched[param.name] = true;
						}}
					/>
				{/each}
			</Stack>
		</Card>
	{/if}

	{#if secrets.length}
		<Card
			title="Secrets"
			description="Leave them empty and Orchard generates strong values on deploy."
		>
			<Stack gap="lg">
				{#each secrets as param (param.name)}
					<ParamField {param} bind:value={values[param.name]} disabled={deploying} />
				{/each}
			</Stack>
		</Card>
	{/if}

	<Card title="Resources">
		<Stack gap="lg">
			{#each sized as resource (resource.name)}
				<div class="sized">
					{#if sized.length > 1}
						<ResourceList items={[resource]} />
					{/if}
					<ResourcePicker
						defaultLabel="Recommended"
						kind={resource.type === 'database' ? 'database' : 'app'}
						defaultCpuMilli={resource.cpuMilli}
						defaultMemoryBytes={resource.memoryBytes}
						bind:cpuMilli={picked[resource.name].cpuMilli}
						bind:memoryBytes={picked[resource.name].memoryBytes}
						disabled={deploying}
					/>
				</div>
			{/each}
		</Stack>
	</Card>
{/snippet}

{#snippet submit(tpl: TemplateDetail)}
	<Button variant="primary" size="lg" type="submit" loading={deploying}>
		Deploy {tpl.displayName}
	</Button>
{/snippet}

{#if ready || loading}
	{@const tpl = shown}
	<Page title={template?.displayName ?? 'Deploy template'} width="default">
		{#snippet header()}{@render crumbs()}{/snippet}
		{#snippet aside()}
			<Stack sticky>
				<Card title="Deploy into">
					<ProjectSwitcher
						currentProjectName={project?.name || projectSlug}
						pathSuffix={`/templates/deploy/${templateId}`}
					/>
				</Card>
				<Card title="What gets created">
					{#if ready}
						<ResourceList items={tpl.resources} />
					{:else}
						<Skeleton><ResourceList items={tpl.resources} /></Skeleton>
					{/if}
				</Card>
			</Stack>
		{/snippet}

		<form
			id="deploy-template"
			class="form"
			novalidate
			onsubmit={(e) => {
				e.preventDefault();
				deploy();
			}}
		>
			{#if ready}{@render intro(tpl)}{:else}<Skeleton>{@render intro(tpl)}</Skeleton>{/if}
			{#if error}
				<Reveal>
					<Alert tone="error">{error}</Alert>
				</Reveal>
			{/if}

			{#if ready}
				{@render fields(paramValues, sizes)}
			{:else}
				<Skeleton><div class="form">{@render fields(sampleValues, sampleSizes)}</div></Skeleton>
			{/if}

			<FormActions>
				<Button variant="ghost" href={`/${orgSlug}/new?projectSlug=${projectSlug}`}>Cancel</Button>
				{#if ready}{@render submit(tpl)}{:else}<Skeleton>{@render submit(tpl)}</Skeleton>{/if}
			</FormActions>
		</form>
	</Page>
{:else}
	<Page title="Deploy template" width="narrow">
		<EmptyState
			kind="error"
			title="Couldn't load this template"
			description="It may have been removed."
			onretry={fetchData}
		/>
	</Page>
{/if}

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-group);
	}
	.sized {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
	}
</style>
