<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { growRows, rowMotion } from '$lib/utils/rows.svelte';
	import { swap } from '$lib/utils/transitions';
	import { Button, Dropdown, Field, Input, Breadcrumbs } from '@orchardlabs/ui';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { apiFetch, toasts, buildBasePath } from '$lib/stores';
	import {
		LayoutTemplate,
		Plus,
		Trash2,
		Code,
		SlidersHorizontal,
		ChevronDown
	} from 'lucide-svelte';

	type ParamType = 'string' | 'number' | 'boolean' | 'select';
	type ResourceType = 'deployment' | 'database' | 'ingress';

	interface ParamOption {
		id: number;
		label: string;
		value: string;
	}

	interface Param {
		id: number;
		name: string;
		displayName: string;
		description: string;
		type: ParamType;
		default: string;
		required: boolean;
		placeholder: string;
		validationPattern: string;
		validationMessage: string;
		validationMin: string;
		validationMax: string;
		options: ParamOption[];
	}

	interface EnvVar {
		id: number;
		key: string;
		value: string;
	}

	interface Port {
		id: number;
		name: string;
		containerPort: number;
		servicePort: number;
		protocol: string;
	}

	interface Route {
		id: number;
		path: string;
		serviceName: string;
		servicePort: number;
	}

	interface Resource {
		id: number;
		name: string;
		type: ResourceType;
		expanded: boolean;
		// database
		dbName: string;
		// deployment
		image: string;
		replicas: string;
		ports: Port[];
		env: EnvVar[];
		// ingress
		host: string;
		tlsEnabled: boolean;
		routes: Route[];
	}

	const orgSlug = $derived($page.params.orgSlug ?? '');
	const projectSlug = $derived($page.params.projectSlug ?? '');
	const wsSlug = $derived($page.params.wsSlug);
	const basePath = $derived(buildBasePath({ orgSlug, projectSlug, wsSlug }));

	let mode = $state<'visual' | 'yaml'>('visual');
	let saving = $state(false);
	let error = $state<string | null>(null);

	let metaName = $state('my-template');
	let metaDisplayName = $state('My Template');
	let metaDescription = $state('');
	let metaIcon = $state('');
	let metaVersion = $state('1.0.0');
	let metaCategory = $state('');
	let metaTags = $state('');

	let parameters = $state<Param[]>([]);
	let resources = $state<Resource[]>([]);

	let yamlContent = $state(exampleYaml());

	function exampleYaml(): string {
		return `apiVersion: leaf/v1
kind: Template
metadata:
  name: my-template
  displayName: My Template
  description: A custom template
  icon: server
  version: "1.0.0"
  category: backend
  tags: ["custom"]

parameters:
  - name: app-name
    displayName: App Name
    description: Name for the application
    type: string
    default: my-app
    required: true
    validation:
      pattern: "^[a-z][a-z0-9-]{1,58}[a-z0-9]$"
      message: Must be lowercase alphanumeric with hyphens, 3-60 chars

  - name: image
    displayName: Docker Image
    description: Docker image to deploy
    type: string
    required: true
    placeholder: "registry/image:tag"

  - name: port
    displayName: App Port
    type: number
    default: 3000
    validation:
      min: 1
      max: 65535

  - name: replicas
    displayName: Replicas
    type: number
    default: 1
    validation:
      min: 1
      max: 10

  - name: domain
    displayName: Domain
    description: Public domain for the application
    type: string
    required: true
    placeholder: "app.example.com"

  - name: enable-tls
    displayName: Enable HTTPS
    type: boolean
    default: true

resources:
  - name: app
    type: deployment
    config:
      name: "{{ params.app-name }}"
      image: "{{ params.image }}"
      replicas: "{{ params.replicas }}"
      ports:
        - name: http
          containerPort: "{{ params.port }}"
          servicePort: "{{ params.port }}"
          protocol: TCP
      env:
        - key: PORT
          value: "{{ params.port }}"
        - key: NODE_ENV
          value: production

  - name: ingress
    type: ingress
    config:
      host: "{{ params.domain }}"
      tlsEnabled: "{{ params.enable-tls }}"
      routes:
        - path: /
          serviceName: "{{ resources.app.serviceName }}"
          servicePort: "{{ params.port }}"
`;
	}

	const moves = rowMotion();
	let rowCount = 0;
	const newId = () => rowCount++;

	const without = <Row extends { id: number }>(rows: Row[], row: Row) =>
		rows.filter(({ id }) => id !== row.id);

	function addParameter() {
		parameters = [
			...parameters,
			{
				id: newId(),
				name: '',
				displayName: '',
				description: '',
				type: 'string',
				default: '',
				required: false,
				placeholder: '',
				validationPattern: '',
				validationMessage: '',
				validationMin: '',
				validationMax: '',
				options: []
			}
		];
	}

	function addOption(param: Param) {
		param.options = [...param.options, { id: newId(), label: '', value: '' }];
	}

	function addResource() {
		resources = [
			...resources,
			{
				id: newId(),
				name: '',
				type: 'deployment',
				expanded: true,
				dbName: '',
				image: '',
				replicas: '1',
				ports: [
					{ id: newId(), name: 'http', containerPort: 3000, servicePort: 3000, protocol: 'TCP' }
				],
				env: [],
				host: '',
				tlsEnabled: true,
				routes: [{ id: newId(), path: '/', serviceName: '', servicePort: 80 }]
			}
		];
	}

	function addEnvVar(res: Resource) {
		res.env = [...res.env, { id: newId(), key: '', value: '' }];
	}

	function addPort(res: Resource) {
		res.ports = [
			...res.ports,
			{ id: newId(), name: '', containerPort: 8080, servicePort: 8080, protocol: 'TCP' }
		];
	}

	function addRoute(res: Resource) {
		res.routes = [...res.routes, { id: newId(), path: '/', serviceName: '', servicePort: 80 }];
	}

	function visualToYaml(): string {
		const lines: string[] = [];
		lines.push('apiVersion: leaf/v1');
		lines.push('kind: Template');
		lines.push('metadata:');
		lines.push(`  name: ${metaName}`);
		lines.push(`  displayName: ${metaDisplayName}`);
		if (metaDescription) lines.push(`  description: ${metaDescription}`);
		if (metaIcon) lines.push(`  icon: ${metaIcon}`);
		lines.push(`  version: "${metaVersion}"`);
		if (metaCategory) lines.push(`  category: ${metaCategory}`);
		if (metaTags.trim()) {
			const tags = metaTags
				.split(',')
				.map((t) => t.trim())
				.filter(Boolean);
			lines.push(`  tags: [${tags.map((t) => `"${t}"`).join(', ')}]`);
		}

		if (parameters.length > 0) {
			lines.push('');
			lines.push('parameters:');
			for (const p of parameters) {
				lines.push(`  - name: ${p.name}`);
				lines.push(`    displayName: ${p.displayName || p.name}`);
				if (p.description) lines.push(`    description: ${p.description}`);
				lines.push(`    type: ${p.type}`);
				if (p.default) lines.push(`    default: ${p.type === 'string' ? p.default : p.default}`);
				if (p.required) lines.push(`    required: true`);
				if (p.placeholder) lines.push(`    placeholder: "${p.placeholder}"`);
				if (
					(p.type === 'string' && p.validationPattern) ||
					(p.type === 'number' && (p.validationMin || p.validationMax))
				) {
					lines.push('    validation:');
					if (p.type === 'string' && p.validationPattern) {
						lines.push(`      pattern: "${p.validationPattern}"`);
						if (p.validationMessage) lines.push(`      message: ${p.validationMessage}`);
					}
					if (p.type === 'number') {
						if (p.validationMin) lines.push(`      min: ${p.validationMin}`);
						if (p.validationMax) lines.push(`      max: ${p.validationMax}`);
					}
				}
				if (p.type === 'select' && p.options.length > 0) {
					lines.push('    options:');
					for (const o of p.options) {
						lines.push(`      - label: "${o.label}"`);
						lines.push(`        value: "${o.value}"`);
					}
				}
			}
		}

		if (resources.length > 0) {
			lines.push('');
			lines.push('resources:');
			for (const r of resources) {
				lines.push(`  - name: ${r.name}`);
				lines.push(`    type: ${r.type}`);
				lines.push('    config:');
				switch (r.type) {
					case 'database':
						lines.push(`      name: "${r.dbName}"`);
						break;
					case 'deployment':
						lines.push(`      name: "${r.name}"`);
						lines.push(`      image: "${r.image}"`);
						lines.push(`      replicas: ${r.replicas}`);
						if (r.ports.length > 0) {
							lines.push('      ports:');
							for (const port of r.ports) {
								lines.push(`        - name: ${port.name}`);
								lines.push(`          containerPort: ${port.containerPort}`);
								lines.push(`          servicePort: ${port.servicePort}`);
								lines.push(`          protocol: ${port.protocol}`);
							}
						}
						if (r.env.length > 0) {
							lines.push('      env:');
							for (const e of r.env) {
								lines.push(`        - key: ${e.key}`);
								lines.push(`          value: "${e.value}"`);
							}
						}
						break;
					case 'ingress':
						lines.push(`      host: "${r.host}"`);
						lines.push(`      tlsEnabled: ${r.tlsEnabled}`);
						if (r.routes.length > 0) {
							lines.push('      routes:');
							for (const route of r.routes) {
								lines.push(`        - path: ${route.path}`);
								lines.push(`          serviceName: "${route.serviceName}"`);
								lines.push(`          servicePort: ${route.servicePort}`);
							}
						}
						break;
				}
			}
		}

		lines.push('');
		return lines.join('\n');
	}

	function switchToYaml() {
		if (mode === 'visual' && (parameters.length > 0 || resources.length > 0)) {
			yamlContent = visualToYaml();
		}
		mode = 'yaml';
	}

	function switchToVisual() {
		mode = 'visual';
	}

	async function save() {
		saving = true;
		error = null;

		try {
			const yaml = mode === 'yaml' ? yamlContent : visualToYaml();

			const response = await apiFetch('/apiv1/templates', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ yaml })
			});

			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || "Couldn't create template");
			}

			toasts.add({
				title: 'Template created',
				description: 'Your custom template is now available',
				color: 'success'
			});

			goto(`${basePath}/templates`);
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't create template";
		} finally {
			saving = false;
		}
	}
</script>

<div class="nt-page">
	<div class="mb-4">
		<Breadcrumbs
			crumbs={[
				{ label: 'Home', href: `/${orgSlug}` },
				{ label: 'Templates', href: `${basePath}/templates` },
				{ label: 'New template' }
			]}
		/>
	</div>

	<div class="nt-header">
		<LayoutTemplate class="h-6 w-6" style="color: var(--sidebar-text-active-border)" />
		<div>
			<h1 class="nt-title">New template</h1>
			<p class="nt-subtitle">Create a reusable app template</p>
		</div>
	</div>

	<div class="nt-mode-toggle">
		<button class="nt-mode-btn" class:nt-mode-active={mode === 'visual'} onclick={switchToVisual}>
			<SlidersHorizontal class="h-4 w-4" />
			Visual editor
		</button>
		<button class="nt-mode-btn" class:nt-mode-active={mode === 'yaml'} onclick={switchToYaml}>
			<Code class="h-4 w-4" />
			YAML editor
		</button>
	</div>

	{#if error}
		<Reveal>
			<div class="nt-error">{error}</div>
		</Reveal>
	{/if}

	{#if mode === 'yaml'}
		<div in:swap class="nt-yaml-section">
			<p class="nt-yaml-hint">
				Write your template YAML directly. See the
				<button
					class="nt-link"
					onclick={() => {
						yamlContent = exampleYaml();
					}}
				>
					example template
				</button>
				for reference.
			</p>
			<textarea class="nt-yaml-editor" bind:value={yamlContent} spellcheck="false" rows="30"
			></textarea>
		</div>
	{:else}
		<div in:swap class="nt-visual">
			<section class="nt-section">
				<h2 class="nt-section-title">Metadata</h2>
				<div class="nt-grid-2">
					<Field label="Name *" for="meta-name" hint="Unique identifier (lowercase, hyphens)">
						<Input id="meta-name" bind:value={metaName} placeholder="my-template" />
					</Field>
					<Field label="Display name *" for="meta-display">
						<Input id="meta-display" bind:value={metaDisplayName} placeholder="My Template" />
					</Field>
				</div>
				<Field label="Description" for="meta-desc">
					<Input
						id="meta-desc"
						bind:value={metaDescription}
						placeholder="What this template does"
					/>
				</Field>
				<div class="nt-grid-3">
					<Field label="Icon" for="meta-icon">
						<Dropdown
							id="meta-icon"
							bind:value={metaIcon}
							options={[
								{ value: '', label: 'None' },
								{ value: 'server', label: 'Server' },
								{ value: 'database', label: 'Database' },
								{ value: 'globe', label: 'Globe' },
								{ value: 'nodejs', label: 'Node.js' },
								{ value: 'wordpress', label: 'WordPress' },
								{ value: 'ghost', label: 'Ghost' }
							]}
						/>
					</Field>
					<Field label="Category" for="meta-cat">
						<Dropdown
							id="meta-cat"
							bind:value={metaCategory}
							options={[
								{ value: '', label: 'None' },
								{ value: 'backend', label: 'Backend' },
								{ value: 'frontend', label: 'Frontend' },
								{ value: 'cms', label: 'CMS' },
								{ value: 'database', label: 'Database' }
							]}
						/>
					</Field>
					<Field label="Version" for="meta-version">
						<Input id="meta-version" bind:value={metaVersion} placeholder="1.0.0" />
					</Field>
				</div>
				<Field label="Tags" for="meta-tags">
					<Input
						id="meta-tags"
						bind:value={metaTags}
						placeholder="nodejs, api, postgres (comma-separated)"
					/>
				</Field>
			</section>

			<section class="nt-section">
				<div class="nt-section-header">
					<h2 class="nt-section-title">Parameters</h2>
					<Button variant="secondary" size="sm" onclick={addParameter}>
						<Plus class="h-3.5 w-3.5" />
						Add
					</Button>
				</div>
				<p class="nt-section-desc">
					Parameters let users customize the template at deploy time. Use <code
						>{'{{ params.name }}'}</code
					> to reference them in resources.
				</p>

				{#if parameters.length}
					<Reveal>
						<div class="nt-list" {@attach moves.reflow} {@attach growRows}>
							{#each parameters as param, i (param.id)}
								<div class="nt-param-card" in:moves.arrive out:moves.depart>
									<div class="nt-param-header">
										<span class="nt-param-num">#{i + 1}</span>
										<input
											type="text"
											class="nt-input nt-input-sm"
											bind:value={param.name}
											placeholder="param-name"
										/>
										<button
											class="nt-remove-btn"
											onclick={() => (parameters = without(parameters, param))}
										>
											<Trash2 class="h-3.5 w-3.5" />
										</button>
									</div>
									<div class="nt-grid-2">
										<div class="nt-field">
											<label class="nt-label-sm">Display name</label>
											<input
												type="text"
												class="nt-input nt-input-sm"
												bind:value={param.displayName}
												placeholder="Display name"
											/>
										</div>
										<div class="nt-field">
											<label class="nt-label-sm">Type</label>
											<Dropdown
												size="sm"
												bind:value={param.type}
												options={[
													{ value: 'string', label: 'String' },
													{ value: 'number', label: 'Number' },
													{ value: 'boolean', label: 'Boolean' },
													{ value: 'select', label: 'Select' }
												]}
											/>
										</div>
									</div>
									<div class="nt-field">
										<label class="nt-label-sm">Description</label>
										<input
											type="text"
											class="nt-input nt-input-sm"
											bind:value={param.description}
											placeholder="Help text for this parameter"
										/>
									</div>
									<div class="nt-grid-3">
										<div class="nt-field">
											<label class="nt-label-sm">Default</label>
											<input
												type="text"
												class="nt-input nt-input-sm"
												bind:value={param.default}
												placeholder="Default value"
											/>
										</div>
										<div class="nt-field">
											<label class="nt-label-sm">Placeholder</label>
											<input
												type="text"
												class="nt-input nt-input-sm"
												bind:value={param.placeholder}
												placeholder="Hint text"
											/>
										</div>
										<div class="nt-field nt-field-check">
											<label class="nt-check-label">
												<input type="checkbox" bind:checked={param.required} />
												Required
											</label>
										</div>
									</div>

									<div class="nt-kind">
										{#if param.type === 'string'}
											<Reveal>
												<div class="nt-fields">
													<div class="nt-grid-2">
														<div class="nt-field">
															<label class="nt-label-sm">Validation pattern</label>
															<input
																type="text"
																class="nt-input nt-input-sm nt-input-mono"
																bind:value={param.validationPattern}
																placeholder="^[a-z][a-z0-9-]+$"
															/>
														</div>
														<div class="nt-field">
															<label class="nt-label-sm">Validation message</label>
															<input
																type="text"
																class="nt-input nt-input-sm"
																bind:value={param.validationMessage}
																placeholder="Error message"
															/>
														</div>
													</div>
												</div>
											</Reveal>
										{:else if param.type === 'number'}
											<Reveal>
												<div class="nt-fields">
													<div class="nt-grid-2">
														<div class="nt-field">
															<label class="nt-label-sm">Min</label>
															<input
																type="text"
																class="nt-input nt-input-sm"
																bind:value={param.validationMin}
																placeholder="0"
															/>
														</div>
														<div class="nt-field">
															<label class="nt-label-sm">Max</label>
															<input
																type="text"
																class="nt-input nt-input-sm"
																bind:value={param.validationMax}
																placeholder="100"
															/>
														</div>
													</div>
												</div>
											</Reveal>
										{:else if param.type === 'select'}
											<Reveal>
												<div class="nt-fields">
													<div class="nt-options">
														<label class="nt-label-sm">Options</label>
														{#if param.options.length}
															<Reveal>
																<div class="nt-rows" {@attach moves.reflow} {@attach growRows}>
																	{#each param.options as opt (opt.id)}
																		<div class="nt-option-row" in:moves.arrive out:moves.depart>
																			<input
																				type="text"
																				class="nt-input nt-input-sm"
																				bind:value={opt.label}
																				placeholder="Label"
																			/>
																			<input
																				type="text"
																				class="nt-input nt-input-sm"
																				bind:value={opt.value}
																				placeholder="Value"
																			/>
																			<button
																				class="nt-remove-btn-sm"
																				onclick={() =>
																					(param.options = without(param.options, opt))}
																			>
																				<Trash2 class="h-3 w-3" />
																			</button>
																		</div>
																	{/each}
																</div>
															</Reveal>
														{/if}
														<Button variant="secondary" size="sm" onclick={() => addOption(param)}>
															<Plus class="h-3 w-3" /> Add option
														</Button>
													</div>
												</div>
											</Reveal>
										{/if}
									</div>
								</div>
							{/each}
						</div>
					</Reveal>
				{:else}
					<Reveal>
						<div class="nt-empty-inline">No parameters yet</div>
					</Reveal>
				{/if}
			</section>

			<section class="nt-section">
				<div class="nt-section-header">
					<h2 class="nt-section-title">Resources</h2>
					<Button variant="secondary" size="sm" onclick={addResource}>
						<Plus class="h-3.5 w-3.5" />
						Add
					</Button>
				</div>
				<p class="nt-section-desc">
					Orchard creates resources when you deploy. Use <code>{'{{ resources.name.field }}'}</code> to
					reference other resources. Order matters: resources can only reference resources listed above
					them.
				</p>

				{#if resources.length}
					<Reveal>
						<div class="nt-list" {@attach moves.reflow} {@attach growRows}>
							{#each resources as res (res.id)}
								<div class="nt-res-card" in:moves.arrive out:moves.depart>
									<div class="nt-res-header">
										<button
											class="nt-collapse-btn"
											aria-expanded={res.expanded}
											onclick={() => (res.expanded = !res.expanded)}
										>
											<ChevronDown class="h-4 w-4" />
										</button>
										<input
											type="text"
											class="nt-input nt-input-sm"
											bind:value={res.name}
											placeholder="resource-name"
										/>
										<div class="nt-res-type">
											<Dropdown
												size="sm"
												bind:value={res.type}
												options={[
													{ value: 'deployment', label: 'App' },
													{ value: 'database', label: 'Database' },
													{ value: 'ingress', label: 'Domain' }
												]}
											/>
										</div>
										<button
											class="nt-remove-btn"
											onclick={() => (resources = without(resources, res))}
										>
											<Trash2 class="h-3.5 w-3.5" />
										</button>
									</div>

									{#if res.expanded}
										<Reveal>
											<div class="nt-res-body">
												<div class="nt-kind">
													{#if res.type === 'database'}
														<Reveal>
															<div class="nt-fields">
																<div class="nt-field">
																	<label class="nt-label-sm">Database name</label>
																	<input
																		type="text"
																		class="nt-input nt-input-sm"
																		bind:value={res.dbName}
																		placeholder={'{{ params.app-name }}-db'}
																	/>
																	<p class="nt-hint">Supports interpolation</p>
																</div>
																<div class="nt-res-context">
																	<span class="nt-label-sm">Available in context:</span>
																	<code>id</code> <code>host</code> <code>port</code>
																	<code>dbName</code>
																	<code>dbUser</code> <code>dbPassword</code>
																	<code>connectionString</code>
																</div>
															</div>
														</Reveal>
													{:else if res.type === 'deployment'}
														<Reveal>
															<div class="nt-fields">
																<div class="nt-grid-2">
																	<div class="nt-field">
																		<label class="nt-label-sm">Image</label>
																		<input
																			type="text"
																			class="nt-input nt-input-sm"
																			bind:value={res.image}
																			placeholder={'{{ params.image }}'}
																		/>
																	</div>
																	<div class="nt-field">
																		<label class="nt-label-sm">Replicas</label>
																		<input
																			type="text"
																			class="nt-input nt-input-sm"
																			bind:value={res.replicas}
																			placeholder="1"
																		/>
																	</div>
																</div>

																<div class="nt-sub-section">
																	<div class="nt-sub-header">
																		<span class="nt-label-sm">Ports</span>
																		<Button
																			variant="secondary"
																			size="sm"
																			onclick={() => addPort(res)}
																		>
																			<Plus class="h-3 w-3" /> Add
																		</Button>
																	</div>
																	{#if res.ports.length}
																		<Reveal>
																			<div
																				class="nt-rows"
																				{@attach moves.reflow}
																				{@attach growRows}
																			>
																				{#each res.ports as port (port.id)}
																					<div class="nt-port-row" in:moves.arrive out:moves.depart>
																						<input
																							type="text"
																							class="nt-input nt-input-xs"
																							bind:value={port.name}
																							placeholder="name"
																						/>
																						<input
																							type="number"
																							class="nt-input nt-input-xs"
																							bind:value={port.containerPort}
																							placeholder="container"
																						/>
																						<input
																							type="number"
																							class="nt-input nt-input-xs"
																							bind:value={port.servicePort}
																							placeholder="service"
																						/>
																						<div class="nt-port-protocol">
																							<Dropdown
																								size="sm"
																								bind:value={port.protocol}
																								options={[
																									{ value: 'TCP', label: 'TCP' },
																									{ value: 'UDP', label: 'UDP' }
																								]}
																							/>
																						</div>
																						<button
																							class="nt-remove-btn-sm"
																							onclick={() => (res.ports = without(res.ports, port))}
																						>
																							<Trash2 class="h-3 w-3" />
																						</button>
																					</div>
																				{/each}
																			</div>
																		</Reveal>
																	{/if}
																</div>

																<div class="nt-sub-section">
																	<div class="nt-sub-header">
																		<span class="nt-label-sm">Environment variables</span>
																		<Button
																			variant="secondary"
																			size="sm"
																			onclick={() => addEnvVar(res)}
																		>
																			<Plus class="h-3 w-3" /> Add
																		</Button>
																	</div>
																	{#if res.env.length}
																		<Reveal>
																			<div
																				class="nt-rows"
																				{@attach moves.reflow}
																				{@attach growRows}
																			>
																				{#each res.env as env (env.id)}
																					<div class="nt-env-row" in:moves.arrive out:moves.depart>
																						<input
																							type="text"
																							class="nt-input nt-input-sm nt-input-mono"
																							bind:value={env.key}
																							placeholder="KEY"
																						/>
																						<input
																							type="text"
																							class="nt-input nt-input-sm"
																							bind:value={env.value}
																							placeholder={'value or {{ params.x }}'}
																						/>
																						<button
																							class="nt-remove-btn-sm"
																							onclick={() => (res.env = without(res.env, env))}
																						>
																							<Trash2 class="h-3 w-3" />
																						</button>
																					</div>
																				{/each}
																			</div>
																		</Reveal>
																	{/if}
																</div>

																<div class="nt-res-context">
																	<span class="nt-label-sm">Available in context:</span>
																	<code>id</code> <code>serviceName</code>
																</div>
															</div>
														</Reveal>
													{:else if res.type === 'ingress'}
														<Reveal>
															<div class="nt-fields">
																<div class="nt-grid-2">
																	<div class="nt-field">
																		<label class="nt-label-sm">Host</label>
																		<input
																			type="text"
																			class="nt-input nt-input-sm"
																			bind:value={res.host}
																			placeholder={'{{ params.domain }}'}
																		/>
																	</div>
																	<div
																		class="nt-field nt-field-check"
																		style="padding-top: var(--space-5)"
																	>
																		<label class="nt-check-label">
																			<input type="checkbox" bind:checked={res.tlsEnabled} />
																			TLS enabled
																		</label>
																	</div>
																</div>

																<div class="nt-sub-section">
																	<div class="nt-sub-header">
																		<span class="nt-label-sm">Routes</span>
																		<Button
																			variant="secondary"
																			size="sm"
																			onclick={() => addRoute(res)}
																		>
																			<Plus class="h-3 w-3" /> Add
																		</Button>
																	</div>
																	{#if res.routes.length}
																		<Reveal>
																			<div
																				class="nt-rows"
																				{@attach moves.reflow}
																				{@attach growRows}
																			>
																				{#each res.routes as route (route.id)}
																					<div
																						class="nt-route-row"
																						in:moves.arrive
																						out:moves.depart
																					>
																						<input
																							type="text"
																							class="nt-input nt-input-sm"
																							bind:value={route.path}
																							placeholder="/"
																							style="max-width: 5rem"
																						/>
																						<input
																							type="text"
																							class="nt-input nt-input-sm"
																							bind:value={route.serviceName}
																							placeholder={'{{ resources.app.serviceName }}'}
																						/>
																						<input
																							type="number"
																							class="nt-input nt-input-sm"
																							bind:value={route.servicePort}
																							placeholder="80"
																							style="max-width: 5rem"
																						/>
																						<button
																							class="nt-remove-btn-sm"
																							onclick={() =>
																								(res.routes = without(res.routes, route))}
																						>
																							<Trash2 class="h-3 w-3" />
																						</button>
																					</div>
																				{/each}
																			</div>
																		</Reveal>
																	{/if}
																</div>

																<div class="nt-res-context">
																	<span class="nt-label-sm">Available in context:</span>
																	<code>id</code> <code>host</code>
																</div>
															</div>
														</Reveal>
													{/if}
												</div>
											</div>
										</Reveal>
									{/if}
								</div>
							{/each}
						</div>
					</Reveal>
				{:else}
					<Reveal>
						<div class="nt-empty-inline">No resources yet. Add at least one resource.</div>
					</Reveal>
				{/if}
			</section>
		</div>
	{/if}

	<div class="nt-actions">
		<Button variant="primary" onclick={save} loading={saving}>
			{#if !saving}<LayoutTemplate class="h-4 w-4" />{/if}
			Create template
		</Button>
	</div>
</div>

<style>
	.nt-page {
		max-width: 48rem;
		margin: 0 auto;
		padding: var(--space-10) var(--page-gutter) var(--space-16);
	}

	.nt-header {
		display: flex;
		align-items: flex-start;
		gap: var(--gap-row);
		margin-bottom: var(--space-8);
	}
	.nt-title {
		font-size: var(--text-title-3);
		line-height: var(--lh-title-3);
		font-weight: 700;
		color: var(--center-channel-color);
		margin: 0;
		letter-spacing: -0.011em;
	}
	.nt-subtitle {
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--surface-muted);
		margin: var(--space-1) 0 0;
	}

	.nt-mode-toggle {
		display: flex;
		gap: 0;
		margin-bottom: var(--space-6);
		border: 1px solid var(--surface-border);
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		overflow: hidden;
		width: fit-content;
	}
	.nt-mode-btn {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		padding: var(--space-2) var(--space-4);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: 600;
		border: none;
		background: transparent;
		color: var(--surface-muted);
		cursor: pointer;
		transition:
			background-color var(--fade-color) var(--curve-out),
			border-color var(--fade-color) var(--curve-out),
			color var(--fade-color) var(--curve-out),
			box-shadow var(--fade-color) var(--curve-out),
			opacity var(--fade-color) var(--curve-out);
	}
	.nt-mode-btn:not(:last-child) {
		border-right: 1px solid var(--surface-border);
	}
	.nt-mode-active {
		background-color: var(--sidebar-text-active-border);
		color: var(--button-color);
	}

	.nt-error {
		padding: var(--space-3) var(--space-4);
		border-radius: calc(var(--radius-control) * var(--corner-scale));
		corner-shape: var(--corner);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		background-color: color-mix(in srgb, var(--error-text-color) 10%, transparent);
		color: var(--error-text-color);
		border: 1px solid color-mix(in srgb, var(--error-text-color) 25%, transparent);
		margin-bottom: var(--space-6);
	}

	.nt-yaml-section {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
	}
	.nt-yaml-hint {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--surface-muted);
		margin: 0;
	}
	.nt-link {
		background: none;
		border: none;
		color: var(--sidebar-text-active-border);
		cursor: pointer;
		font-size: inherit;
		padding: 0;
		text-decoration: underline;
	}
	.nt-yaml-editor {
		width: 100%;
		min-height: 500px;
		padding: var(--card-pad);
		border-radius: calc(var(--radius-control) * var(--corner-scale));
		corner-shape: var(--corner);
		border: 1px solid var(--surface-border);
		background-color: var(--bg-app);
		color: var(--center-channel-color);
		font-family: var(--font-mono);
		font-size: var(--text-footnote);
		line-height: 1.6;
		resize: vertical;
		tab-size: 2;
	}
	.nt-yaml-editor:focus {
		outline: none;
		border-color: var(--sidebar-text-active-border);
	}

	.nt-visual {
		display: flex;
		flex-direction: column;
		gap: var(--gap-group);
	}

	.nt-section {
		padding: var(--card-pad);
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
	}
	.nt-section-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.nt-section-title {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: 600;
		text-transform: uppercase;
		font-feature-settings: var(--font-features-caps);
		--rond: var(--rond-caps);
		letter-spacing: 0.05em;
		color: var(--surface-muted);
		margin: 0;
	}
	.nt-section-desc {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--surface-muted);
		margin: calc(var(--space-2) * -1) 0 0;
	}
	.nt-section-desc code {
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		padding: 2px var(--space-2);
		border-radius: calc(var(--radius-mark) * var(--corner-scale));
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--surface-border) 50%, transparent);
	}

	.nt-field {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
	}
	.nt-field-check {
		justify-content: center;
	}
	.nt-label-sm {
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		font-weight: 600;
		color: var(--surface-muted);
	}
	.nt-hint {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		color: var(--surface-muted);
		margin: 0;
	}

	.nt-input {
		min-width: 0;
		padding: var(--space-2) var(--space-3);
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		border: 1px solid var(--surface-border);
		background-color: var(--bg-app);
		color: var(--center-channel-color);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
	}
	.nt-input:focus {
		outline: none;
		border-color: var(--sidebar-text-active-border);
	}
	.nt-input-sm {
		padding: var(--space-2) var(--space-3);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
	}
	.nt-input-xs {
		padding: var(--space-1) var(--space-2);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
	}
	.nt-input-mono {
		font-family: var(--font-mono);
	}
	.nt-res-type {
		width: 10rem;
		flex-shrink: 0;
	}
	.nt-port-protocol {
		width: 5.5rem;
		flex-shrink: 0;
	}

	.nt-check-label {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--center-channel-color);
		cursor: pointer;
	}

	.nt-grid-2 {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--gap-row);
	}
	.nt-grid-3 {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--gap-row);
	}

	.nt-list {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		overflow-clip-margin: var(--space-4);
	}
	.nt-rows,
	.nt-fields {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
	}
	.nt-rows {
		overflow-clip-margin: var(--space-1);
	}
	.nt-fields {
		gap: var(--gap-row);
	}

	.nt-kind {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: start;
	}
	.nt-kind > :global(*) {
		grid-area: 1 / 1;
	}
	.nt-param-card > .nt-kind {
		margin-top: calc(var(--gap-row) * -1);
	}
	.nt-param-card > .nt-kind .nt-fields {
		padding-top: var(--gap-row);
	}

	.nt-param-card {
		padding: var(--card-pad);
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-sunken);
		box-shadow: var(--shadow-raised);
	}
	.nt-param-header {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
	}
	.nt-param-num {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		font-weight: 600;
		color: var(--surface-muted);
		min-width: 1.5rem;
	}

	.nt-res-card {
		overflow: hidden;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-sunken);
		box-shadow: var(--shadow-raised);
	}
	.nt-res-header {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		padding: var(--space-3) var(--space-4);
		background-color: color-mix(in srgb, var(--surface-border) 20%, transparent);
	}
	.nt-res-body {
		padding: var(--card-pad);
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		border-top: 1px solid var(--surface-border);
	}
	.nt-res-context {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--gap-related);
		padding: var(--space-2) var(--space-3);
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--surface-border) 30%, transparent);
	}
	.nt-res-context code {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		padding: 1px var(--space-2);
		border-radius: calc(var(--radius-mark) * var(--corner-scale));
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--surface-border) 50%, transparent);
		color: var(--center-channel-color);
	}

	.nt-sub-section {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
	}
	.nt-sub-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.nt-env-row,
	.nt-port-row,
	.nt-route-row,
	.nt-option-row {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
	}
	.nt-env-row > input:first-child {
		max-width: 12rem;
	}

	.nt-remove-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: calc(var(--radius-mark) * var(--corner-scale));
		corner-shape: var(--corner);
		border: none;
		background: transparent;
		color: var(--surface-muted);
		cursor: pointer;
		flex-shrink: 0;
		transition:
			background-color var(--fade-color) var(--curve-out),
			border-color var(--fade-color) var(--curve-out),
			color var(--fade-color) var(--curve-out),
			box-shadow var(--fade-color) var(--curve-out),
			opacity var(--fade-color) var(--curve-out);
	}
	.nt-remove-btn:hover {
		background-color: color-mix(in srgb, var(--error-text-color) 12%, transparent);
		color: var(--error-text-color);
	}

	.nt-remove-btn-sm {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: calc(var(--radius-mark) * var(--corner-scale));
		corner-shape: var(--corner);
		border: none;
		background: transparent;
		color: var(--surface-muted);
		cursor: pointer;
		flex-shrink: 0;
	}
	.nt-remove-btn-sm:hover {
		color: var(--error-text-color);
	}

	.nt-collapse-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.5rem;
		height: 1.5rem;
		border: none;
		background: transparent;
		color: var(--surface-muted);
		cursor: pointer;
		flex-shrink: 0;
	}
	.nt-collapse-btn > :global(svg) {
		transition: rotate var(--spring-snap-duration) var(--spring-snap);
	}
	.nt-collapse-btn[aria-expanded='true'] > :global(svg) {
		rotate: 180deg;
	}

	.nt-empty-inline {
		text-align: center;
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--surface-muted);
		padding: var(--card-pad);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		border: 1px dashed var(--border-strong);
	}

	.nt-options {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
	}

	.nt-actions {
		margin-top: var(--space-6);
		padding-top: var(--space-5);
		border-top: 1px solid var(--surface-border);
	}

	@media (max-width: 640px) {
		.nt-grid-2,
		.nt-grid-3 {
			grid-template-columns: minmax(0, 1fr);
		}
		.nt-res-type {
			width: 6.5rem;
		}
		.nt-param-header > .nt-input,
		.nt-res-header > .nt-input {
			flex: 1 1 0;
		}
		.nt-env-row,
		.nt-port-row,
		.nt-route-row,
		.nt-option-row {
			flex-wrap: wrap;
		}
		.nt-env-row > .nt-input,
		.nt-port-row > .nt-input,
		.nt-route-row > .nt-input,
		.nt-option-row > .nt-input {
			flex: 1 1 5rem;
			max-width: none;
		}
	}
</style>
