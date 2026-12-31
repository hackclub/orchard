<script lang="ts">
	import { Icon, GithubMark } from '@orchardlabs/ui';
	import { group, lift } from '@orchardlabs/ui/motion';
	import { backdrop, fromTrigger } from '$lib/utils/transitions';
	import { goto } from '$app/navigation';
	import {
		X,
		Container,
		Database,
		Globe,
		Search,
		LayoutTemplate,
		Server,
		FileText
	} from '@lucide/svelte';
	import { apiFetch } from '$lib/stores';

	interface Props {
		open: boolean;
		orgSlug: string;
		projectSlug: string;
		/** Environment the resource should be created in (the one the user is viewing). */
		selectedEnvId?: string;
	}

	let { open = $bindable(false), orgSlug, projectSlug, selectedEnvId = '' }: Props = $props();

	function withEnv(path: string): string {
		if (!selectedEnvId) return path;
		return `${path}${path.includes('?') ? '&' : '?'}env=${encodeURIComponent(selectedEnvId)}`;
	}

	interface Template {
		id: string;
		name: string;
		displayName: string;
		description?: string;
		icon?: string;
		version: string;
		category?: string;
		tags: string[];
		isBuiltIn: boolean;
	}

	let templates = $state<Template[]>([]);
	let loadingTemplates = $state(false);
	let search = $state('');

	const basePath = $derived(`/${orgSlug}/projects/${projectSlug}`);

	const quickActions = [
		{
			id: 'deployment-github',
			label: 'GitHub repository',
			description: 'Build and deploy from a GitHub repo',
			icon: GithubMark,
			color: '#6e5494'
		},
		{
			id: 'deployment-image',
			label: 'Docker image',
			description: 'Deploy a container image',
			icon: Container,
			color: '#2496ed'
		},
		{
			id: 'compose-stack',
			label: 'Compose from GitHub',
			description: 'Deploy a docker-compose.yml from a repository',
			icon: FileText,
			color: '#0db7ed'
		},
		{
			id: 'database',
			label: 'Database',
			description: 'Create a managed database',
			icon: Database,
			color: '#f59e0b'
		}
	];

	const filteredTemplates = $derived.by(() => {
		const q = search.trim().toLowerCase();
		if (!q) return templates;
		return templates.filter(
			(t) =>
				t.displayName.toLowerCase().includes(q) ||
				t.description?.toLowerCase().includes(q) ||
				t.tags.some((tag) => tag.toLowerCase().includes(q))
		);
	});

	const filteredActions = $derived.by(() => {
		const q = search.trim().toLowerCase();
		if (!q) return quickActions;
		return quickActions.filter(
			(a) => a.label.toLowerCase().includes(q) || a.description.toLowerCase().includes(q)
		);
	});

	function getCategoryColor(category?: string) {
		switch (category) {
			case 'cms':
				return '#8b5cf6';
			case 'backend':
				return '#3b82f6';
			case 'frontend':
				return '#22c55e';
			case 'database':
				return '#f59e0b';
			default:
				return 'var(--text-muted)';
		}
	}

	function getIconForTemplate(icon?: string) {
		switch (icon) {
			case 'wordpress':
			case 'ghost':
			case 'nodejs':
				return Server;
			case 'database':
				return Database;
			case 'globe':
				return Globe;
			default:
				return LayoutTemplate;
		}
	}

	function navigateToNew(type: string) {
		open = false;
		switch (type) {
			case 'deployment-github':
				goto(withEnv(`${basePath}/deployments/new?source=github`));
				break;
			case 'deployment-image':
				goto(withEnv(`${basePath}/deployments/new?source=image`));
				break;
			case 'database':
				goto(withEnv(`${basePath}/databases/new`));
				break;
			case 'compose-stack':
				goto(withEnv(`${basePath}/compose-stacks/new`));
				break;
		}
	}

	function navigateToTemplate(templateId: string) {
		open = false;
		goto(`${basePath}/templates/deploy/${templateId}`);
	}

	async function fetchTemplates() {
		loadingTemplates = true;
		try {
			const response = await apiFetch('/apiv1/templates');
			if (response.ok) {
				templates = await response.json();
			}
		} catch {
			/* silent */
		} finally {
			loadingTemplates = false;
		}
	}

	$effect(() => {
		if (open && templates.length === 0 && !loadingTemplates) {
			fetchTemplates();
		}
	});

	let searchInput = $state<HTMLInputElement | null>(null);

	$effect(() => {
		if (open) {
			search = '';
			setTimeout(() => searchInput?.focus(), 50);
		}
	});
</script>

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
	<div class="nr-overlay" in:backdrop out:backdrop onclick={() => (open = false)}>
		<div
			class="nr-modal"
			data-material="thick"
			in:fromTrigger
			out:fromTrigger
			onclick={(e) => e.stopPropagation()}
		>
			<div class="nr-header">
				<h2 class="nr-title">Create new resource</h2>
				<button class="nr-close" onclick={() => (open = false)}>
					<Icon icon={X} text="body" />
				</button>
			</div>

			<div class="nr-search-wrap">
				<Icon icon={Search} text="body" class="nr-search-icon" />
				<input
					bind:this={searchInput}
					type="search"
					placeholder="Search resources and templates"
					class="nr-search"
					bind:value={search}
				/>
			</div>

			<div class="nr-body">
				{#if filteredActions.length > 0}
					<div class="nr-section">
						<h3 class="nr-section-title">Quick start</h3>
						<div class="nr-quick-grid" {@attach group('dim')}>
							{#each filteredActions as action (action.id)}
								{@const Mark = action.icon}
								<button
									class="nr-quick-card"
									{@attach lift('card')}
									onclick={() => navigateToNew(action.id)}
								>
									<div
										class="nr-quick-icon"
										style="background-color: color-mix(in srgb, {action.color} 12%, transparent)"
									>
										<Icon
											icon={Mark}
											text="title-3"
											weight="regular"
											style="color: {action.color}"
										/>
									</div>
									<div class="nr-quick-info">
										<span class="nr-quick-label">{action.label}</span>
										<span class="nr-quick-desc">{action.description}</span>
									</div>
								</button>
							{/each}
						</div>
					</div>
				{/if}

				<div class="nr-section">
					<div class="nr-section-header">
						<h3 class="nr-section-title">Templates</h3>
						<button
							class="nr-browse-link"
							onclick={() => {
								open = false;
								goto(`${basePath}/templates`);
							}}
						>
							Browse all
						</button>
					</div>

					{#if loadingTemplates}
						<div class="nr-tpl-grid" {@attach group('dim')}>
							{#each Array(4) as _, i (i)}
								<div class="nr-tpl-card nr-tpl-skeleton">
									<div
										class="nr-bone"
										style="width: 2.25rem; height: 2.25rem; border-radius: calc(var(--radius-tile) * var(--corner-scale)); corner-shape: var(--corner); flex-shrink: 0;"
									></div>
									<div
										style="flex: 1; display: flex; flex-direction: column; gap: var(--gap-hint);"
									>
										<div class="nr-bone" style="height: 0.8125rem; width: 60%;"></div>
										<div class="nr-bone" style="height: 0.6875rem; width: 80%;"></div>
									</div>
								</div>
							{/each}
						</div>
					{:else if filteredTemplates.length === 0}
						<div class="nr-tpl-empty">
							<Icon
								icon={LayoutTemplate}
								text="title-2"
								weight="regular"
								style="color: var(--text-muted)"
							/>
							<span
								>{search.trim() ? 'No templates match your search' : 'No templates available'}</span
							>
						</div>
					{:else}
						<div class="nr-tpl-grid" {@attach group('dim')}>
							{#each filteredTemplates as template (template.id)}
								{@const Mark = getIconForTemplate(template.icon)}
								<button
									class="nr-tpl-card"
									{@attach lift('card')}
									onclick={() => navigateToTemplate(template.id)}
								>
									<div
										class="nr-tpl-icon"
										style="background-color: color-mix(in srgb, {getCategoryColor(
											template.category
										)} 12%, transparent)"
									>
										<Icon
											icon={Mark}
											text="body"
											style="color: {getCategoryColor(template.category)}"
										/>
									</div>
									<div class="nr-tpl-info">
										<span class="nr-tpl-name">{template.displayName}</span>
										{#if template.description}
											<span class="nr-tpl-desc">{template.description}</span>
										{/if}
									</div>
									{#if template.category}
										<span
											class="nr-tpl-badge"
											style="background-color: color-mix(in srgb, {getCategoryColor(
												template.category
											)} 15%, transparent); color: {getCategoryColor(template.category)}"
										>
											{template.category}
										</span>
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.nr-overlay {
		position: fixed;
		inset: 0;
		background-color: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: flex-start;
		justify-content: center;
		z-index: 1000;
		padding: var(--space-16) var(--space-4) var(--space-4);
	}

	.nr-modal {
		width: 100%;
		max-width: 38rem;
		max-height: 80vh;
		display: flex;
		flex-direction: column;
		border-radius: calc(var(--radius-sheet) * var(--corner-scale));
		corner-shape: var(--corner);
		box-shadow: var(--shadow-overlay);
	}

	.nr-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-5) var(--space-6) 0;
	}

	.nr-title {
		font-size: var(--text-headline);
		line-height: var(--lh-headline);
		font-weight: 600;
		color: var(--text-default);
		margin: 0;
	}

	.nr-close {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: var(--radius-control);
		corner-shape: var(--corner-capsule);
		border: none;
		background: none;
		color: var(--text-muted);
		cursor: pointer;
		transition:
			color var(--fade-color) var(--curve-out),
			background-color var(--fade-color) var(--curve-out);
	}

	@media (hover: hover) and (pointer: fine) {
		.nr-close:hover {
			color: var(--text-default);
			background-color: color-mix(in srgb, var(--border-default) 50%, transparent);
		}
	}

	.nr-search-wrap {
		position: relative;
		padding: var(--space-3) var(--space-6);
	}

	.nr-search-wrap :global(.nr-search-icon) {
		position: absolute;
		left: 2.25rem;
		top: 50%;
		transform: translateY(-50%);
		color: var(--text-muted);
		pointer-events: none;
	}

	.nr-search {
		width: 100%;
		padding: var(--space-2) var(--space-3) var(--space-2) var(--space-10);
		border-radius: var(--radius-control);
		corner-shape: var(--corner-capsule);
		border: 1px solid var(--border-default);
		background-color: var(--bg-app);
		color: var(--text-default);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
	}

	.nr-search::placeholder {
		color: var(--text-muted);
	}

	.nr-search:focus {
		outline: none;
		border-color: var(--color-primary-500);
	}

	.nr-body {
		overflow-y: auto;
		padding: 0 var(--space-6) var(--space-6);
	}

	.nr-section {
		margin-top: var(--space-4);
	}

	.nr-section-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.nr-section-title {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		font-weight: 600;
		color: var(--text-muted);
		margin: 0 0 var(--space-3);
	}

	.nr-browse-link {
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--color-primary-500);
		background: none;
		border: none;
		cursor: pointer;
		padding: 0;
		margin-bottom: var(--space-3);
	}

	@media (hover: hover) and (pointer: fine) {
		.nr-browse-link:hover {
			text-decoration: underline;
		}
	}

	.nr-quick-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: var(--gap-related);
	}

	@media (max-width: 480px) {
		.nr-quick-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	.nr-quick-card {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
		cursor: pointer;
		text-align: left;
		padding: var(--card-pad);
		border: 0;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-sunken);
		box-shadow: var(--shadow-raised);
	}

	.nr-quick-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		corner-shape: var(--corner);
		flex-shrink: 0;
	}

	.nr-quick-info {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
	}

	.nr-quick-label {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: 600;
		color: var(--text-default);
	}

	.nr-quick-desc {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		color: var(--text-muted);
	}

	.nr-tpl-grid {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
	}

	.nr-tpl-card {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
		padding: var(--space-3) var(--space-3);
		border: 1px solid transparent;
		border-radius: calc(var(--radius-panel) * var(--corner-scale));
		corner-shape: var(--corner);
		background: none;
		cursor: pointer;
		transition:
			background-color var(--fade-color) var(--curve-out),
			border-color var(--fade-color) var(--curve-out);
		text-align: left;
		width: 100%;
	}

	@media (hover: hover) and (pointer: fine) {
		.nr-tpl-card:hover {
			background-color: color-mix(in srgb, var(--border-default) 30%, transparent);
			border-color: var(--border-default);
		}
	}

	.nr-tpl-skeleton {
		pointer-events: none;
	}

	.nr-bone {
		background: linear-gradient(
			90deg,
			var(--skeleton-base) 25%,
			var(--skeleton-sheen) 50%,
			var(--skeleton-base) 75%
		);
		background-size: 200% 100%;
		animation: nr-shimmer 1.5s ease-in-out infinite;
		border-radius: var(--radius-mark);
		corner-shape: var(--corner-capsule);
	}

	@keyframes nr-shimmer {
		0% {
			background-position: -200% 0;
		}
		100% {
			background-position: 200% 0;
		}
	}

	.nr-tpl-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		corner-shape: var(--corner);
		flex-shrink: 0;
	}

	.nr-tpl-info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
	}

	.nr-tpl-name {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: 600;
		color: var(--text-default);
	}

	.nr-tpl-desc {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		color: var(--text-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.nr-tpl-badge {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		font-weight: 600;
		padding: 1px var(--space-2);
		border-radius: var(--radius-pill);
		text-transform: capitalize;
		flex-shrink: 0;
	}

	.nr-tpl-empty {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		padding: var(--card-pad-lg);
		justify-content: center;
		color: var(--text-muted);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
	}
</style>
