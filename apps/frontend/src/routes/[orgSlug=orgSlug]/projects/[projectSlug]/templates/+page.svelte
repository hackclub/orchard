<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { group, lift } from '@orchardlabs/ui/motion';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { Button, Input, Badge, EmptyState, Skeleton, tip } from '@orchardlabs/ui';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { apiFetch, toasts } from '$lib/stores';
	import {
		ArrowLeft,
		Search,
		LayoutTemplate,
		Database,
		Globe,
		Server,
		Bot,
		Plus,
		Trash2
	} from 'lucide-svelte';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';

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
	let loading = $state(true);
	let error = $state<string | null>(null);
	let search = $state('');
	let selectedCategory = $state<string | null>(null);
	let showDeleteModal = $state(false);
	let templateToDelete = $state<Template | null>(null);
	let deleting = $state(false);

	const orgSlug = $derived($page.params.orgSlug);
	const projectSlug = $derived($page.params.projectSlug);

	const categories = $derived(() => {
		const cats = new Set<string>();
		for (const t of templates) {
			if (t.category) cats.add(t.category);
		}
		return Array.from(cats).sort();
	});

	const filteredTemplates = $derived.by(() => {
		let result = templates;
		if (selectedCategory) {
			result = result.filter((t) => t.category === selectedCategory);
		}
		const q = search.trim().toLowerCase();
		if (q) {
			result = result.filter(
				(t) =>
					t.displayName.toLowerCase().includes(q) ||
					t.description?.toLowerCase().includes(q) ||
					t.tags.some((tag) => tag.toLowerCase().includes(q))
			);
		}
		return result;
	});

	function formatCategory(cat: string): string {
		if (cat.length <= 3) return cat.toUpperCase();
		return cat.charAt(0).toUpperCase() + cat.slice(1);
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
			case 'slack':
			case 'bot':
				return Bot;
			default:
				return LayoutTemplate;
		}
	}

	function getCategoryTone(category?: string): 'success' | 'warning' | 'info' | 'neutral' {
		switch (category) {
			case 'cms':
			case 'backend':
				return 'info';
			case 'frontend':
				return 'success';
			case 'database':
				return 'warning';
			default:
				return 'neutral';
		}
	}

	async function fetchTemplates() {
		loading = true;
		try {
			const response = await apiFetch('/apiv1/templates');
			if (!response.ok) throw new Error("Couldn't load templates");
			templates = await response.json();
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't load templates";
		} finally {
			loading = false;
		}
	}

	function confirmDelete(template: Template, event: MouseEvent) {
		event.preventDefault();
		event.stopPropagation();
		templateToDelete = template;
		showDeleteModal = true;
	}

	async function deleteTemplate() {
		if (!templateToDelete) return;
		deleting = true;
		try {
			const response = await apiFetch(`/apiv1/templates/${templateToDelete.id}`, {
				method: 'DELETE'
			});
			if (!response.ok) {
				let msg = "Couldn't delete template";
				try {
					const data = await response.json();
					if (data.message) msg = data.message;
				} catch {}
				throw new Error(msg);
			}
			toasts.add({
				title: 'Template deleted',
				description: `${templateToDelete.displayName} deleted`,
				color: 'success'
			});
			templates = templates.filter((t) => t.id !== templateToDelete!.id);
		} catch (e) {
			toasts.add({
				title: "Couldn't delete template",
				description: e instanceof Error ? e.message : "Couldn't delete template",
				color: 'error'
			});
		} finally {
			deleting = false;
			templateToDelete = null;
		}
	}

	onMount(fetchTemplates);

	const moves = rowMotion(() => search);
</script>

<div class="tpl-page">
	{#if error}
		<div class="tpl-error">{error}</div>
	{/if}

	{#if loading}
		<div class="tpl-skel-back"><Skeleton width="6rem" height="0.8125rem" rounded="0.25rem" /></div>
		<div class="tpl-header">
			<div class="tpl-header-info">
				<div class="tpl-skel-title">
					<Skeleton width="10rem" height="1.5rem" rounded="0.25rem" />
				</div>
				<Skeleton width="24rem" height="0.875rem" rounded="0.25rem" />
			</div>
			<div class="tpl-header-actions">
				<Skeleton width="7rem" height="2rem" rounded="0.5rem" />
			</div>
		</div>
		<div class="tpl-filters">
			<Skeleton width="100%" height="2.25rem" rounded="0.5rem" />
			<div class="tpl-skel-chips">
				{#each Array(4) as _, i (i)}
					<Skeleton width="4rem" height="1.75rem" rounded="var(--radius-control-sm)" />
				{/each}
			</div>
		</div>
		<div class="tpl-grid">
			{#each Array(6) as _, i (i)}
				<div class="tpl-card tpl-card--skel">
					<div class="tpl-card-top">
						<Skeleton width="2.75rem" height="2.75rem" rounded="0.75rem" />
						<Skeleton width="3.5rem" height="1.25rem" rounded="var(--radius-control-sm)" />
					</div>
					<div class="tpl-card-body">
						<Skeleton width="60%" height="0.9375rem" rounded="0.25rem" />
						<Skeleton width="90%" height="0.8125rem" rounded="0.25rem" />
						<Skeleton width="70%" height="0.8125rem" rounded="0.25rem" />
					</div>
					<div class="tpl-card-tags">
						{#each Array(3) as _, j (j)}
							<Skeleton width="3rem" height="1.125rem" rounded="0.25rem" />
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{:else}
		<button onclick={() => goto(`/${orgSlug}/projects/${projectSlug}`)} class="tpl-back">
			<ArrowLeft class="h-4 w-4" />
			Back to project
		</button>

		<div class="tpl-header">
			<div class="tpl-header-info">
				<h1 class="tpl-title">Templates</h1>
				<p class="tpl-subtitle">Deploy preconfigured app stacks.</p>
			</div>
			<div class="tpl-header-actions">
				<Button variant="primary" href="/{orgSlug}/projects/{projectSlug}/templates/new">
					<Plus class="h-4 w-4" />
					Create template
				</Button>
			</div>
		</div>

		<div class="tpl-section-header">
			<h2 class="tpl-section-title">Browse templates</h2>
			<div class="tpl-toolbar">
				<div class="tpl-search-wrap">
					<Search class="h-4 w-4 tpl-search-icon" />
					<Input
						type="search"
						placeholder="Search templates"
						class="tpl-search"
						bind:value={search}
					/>
				</div>
			</div>
		</div>

		<div class="tpl-categories">
			<button
				class="tpl-cat-btn"
				class:tpl-cat-active={!selectedCategory}
				onclick={() => (selectedCategory = null)}
			>
				All
			</button>
			{#each categories() as cat (cat)}
				<button
					class="tpl-cat-btn"
					class:tpl-cat-active={selectedCategory === cat}
					onclick={() => (selectedCategory = selectedCategory === cat ? null : cat)}
				>
					{formatCategory(cat)}
				</button>
			{/each}
		</div>

		{#if filteredTemplates.length === 0}
			<Reveal still={moves.still}>
				<EmptyState title="No templates found">
					{#snippet icon()}<LayoutTemplate size={28} />{/snippet}
				</EmptyState>
			</Reveal>
		{:else}
			<Reveal still={moves.still}>
				<div class="tpl-grid" {@attach moves.reflow} {@attach group('dim')}>
					{#each filteredTemplates as template (template.id)}
						{@const Icon = getIconForTemplate(template.icon)}
						<a
							in:moves.arrive
							out:moves.depart
							{@attach lift('card')}
							href="/{orgSlug}/projects/{projectSlug}/templates/deploy/{template.id}"
							class="tpl-card"
						>
							<div class="tpl-card-top">
								<div class="tpl-card-icon">
									<Icon class="h-5 w-5" />
								</div>
								<div class="tpl-card-top-right">
									{#if template.category}
										<Badge tone={getCategoryTone(template.category)}
											>{formatCategory(template.category)}</Badge
										>
									{/if}
									{#if !template.isBuiltIn}
										<button
											class="tpl-card-delete"
											onclick={(e) => confirmDelete(template, e)}
											{@attach tip('Delete template')}
										>
											<Trash2 class="h-3.5 w-3.5" />
										</button>
									{/if}
								</div>
							</div>
							<div class="tpl-card-body">
								<span class="tpl-card-name" {@attach tip(() => template.displayName)}
									>{template.displayName}</span
								>
								{#if template.description}
									<p class="tpl-card-desc">{template.description}</p>
								{/if}
							</div>
							{#if template.tags.length}
								<div class="tpl-card-tags">
									{#each template.tags.slice(0, 4) as tag (tag)}
										<span class="tpl-card-tag" {@attach tip(() => tag)}>{tag}</span>
									{/each}
								</div>
							{/if}
						</a>
					{/each}
				</div>
			</Reveal>
		{/if}
	{/if}
</div>

{#if templateToDelete}
	<ConfirmModal
		bind:open={showDeleteModal}
		title={`Delete "${templateToDelete.displayName}"?`}
		description="This permanently <strong>deletes this template</strong>. Existing instances keep running, but you can't deploy from it again."
		html
		confirmLabel="Delete template"
		onconfirm={deleteTemplate}
		oncancel={() => (templateToDelete = null)}
	/>
{/if}

<style>
	.tpl-page {
		--page-w: 52rem;
		max-width: var(--page-w);
		margin: 0 max(0px, round(down, (100% - var(--page-w)) / 2, var(--space-1)));
		padding: var(--space-10) var(--page-gutter) var(--space-12);
	}

	.tpl-back {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--surface-muted);
		background: none;
		border: none;
		cursor: pointer;
		padding: 0;
		margin-bottom: var(--space-4);
		transition: color var(--fade-color) var(--curve-out);
	}

	@media (hover: hover) and (pointer: fine) {
		.tpl-back:hover {
			color: var(--center-channel-color);
		}
	}

	.tpl-skel-back {
		margin-bottom: var(--space-4);
	}
	.tpl-skel-title {
		margin-bottom: var(--space-2);
	}
	.tpl-skel-chips {
		display: flex;
		gap: var(--gap-related);
	}

	.tpl-header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--gap-card);
		margin-bottom: var(--space-6);
	}

	.tpl-header-info {
		flex: 1;
		min-width: 0;
	}

	.tpl-header-actions {
		display: flex;
		gap: var(--gap-related);
		flex-shrink: 0;
	}

	.tpl-title {
		font-size: var(--text-title-3);
		line-height: var(--lh-title-3);
		font-weight: 700;
		letter-spacing: -0.011em;
		color: var(--center-channel-color);
		margin: 0;
	}

	.tpl-subtitle {
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		color: var(--surface-muted);
		margin: var(--space-1) 0 0;
	}

	.tpl-section-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--gap-card);
		margin-bottom: var(--space-3);
		flex-wrap: wrap;
	}

	.tpl-section-title {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: 600;
		color: var(--text-default);
		margin: 0;
	}

	.tpl-toolbar {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
	}

	.tpl-error {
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

	.tpl-filters {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		margin-bottom: var(--space-6);
	}

	.tpl-search-wrap {
		position: relative;
		width: 14rem;
	}

	.tpl-search-wrap :global(.tpl-search-icon) {
		position: absolute;
		left: 0.75rem;
		top: 50%;
		transform: translateY(-50%);
		color: var(--surface-muted);
		pointer-events: none;
		z-index: 1;
	}

	.tpl-search-wrap :global(.tpl-search) {
		padding: var(--space-2) var(--space-3) var(--space-2) var(--space-10);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
	}

	.tpl-categories {
		display: flex;
		flex-wrap: wrap;
		gap: var(--gap-related);
		margin-bottom: var(--space-4);
	}

	.tpl-cat-btn {
		padding: var(--space-1) var(--space-3);
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		font-weight: 600;
		border: 1px solid var(--surface-border);
		background: transparent;
		color: var(--surface-muted);
		cursor: pointer;
		text-transform: capitalize;
		transition:
			background-color var(--fade-color) var(--curve-out),
			border-color var(--fade-color) var(--curve-out),
			color var(--fade-color) var(--curve-out),
			box-shadow var(--fade-color) var(--curve-out),
			opacity var(--fade-color) var(--curve-out);
	}

	@media (hover: hover) and (pointer: fine) {
		.tpl-cat-btn:hover {
			border-color: var(--center-channel-color);
			color: var(--center-channel-color);
		}
	}

	.tpl-cat-active {
		background-color: var(--sidebar-text-active-border);
		border-color: var(--sidebar-text-active-border);
		color: var(--button-color);
	}

	@media (hover: hover) and (pointer: fine) {
		.tpl-cat-active:hover {
			color: var(--button-color);
		}
	}

	.tpl-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(18rem, 100%), 1fr));
		gap: var(--gap-row);
	}

	.tpl-card {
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
	}

	.tpl-card--skel {
		pointer-events: none;
	}

	.tpl-card-top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
	}

	.tpl-card-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: calc(var(--radius-control) * var(--corner-scale));
		corner-shape: var(--corner);
		flex-shrink: 0;
		background-color: color-mix(in srgb, var(--sidebar-text-active-border) 12%, transparent);
		color: var(--sidebar-text-active-border);
	}

	.tpl-card-body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
		min-width: 0;
	}

	.tpl-card-name {
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: var(--text-body);
		line-height: var(--lh-body);
		font-weight: 600;
		color: var(--center-channel-color);
	}

	.tpl-card-top-right {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
	}

	.tpl-card-delete {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: calc(var(--radius-mark) * var(--corner-scale));
		corner-shape: var(--corner);
		border: none;
		background: none;
		color: var(--surface-muted);
		cursor: pointer;
		opacity: 0;
		transition:
			opacity var(--fade-in) var(--curve-out),
			color var(--fade-color) var(--curve-out),
			background-color var(--fade-color) var(--curve-out);
	}

	@media (hover: hover) and (pointer: fine) {
		.tpl-card:hover .tpl-card-delete {
			opacity: 1;
		}
	}

	@media (hover: hover) and (pointer: fine) {
		.tpl-card-delete:hover {
			color: var(--error-text-color);
			background-color: color-mix(in srgb, var(--error-text-color) 12%, transparent);
		}
	}

	.tpl-card-desc {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--surface-muted);
		margin: 0;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}

	.tpl-card-tags {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
		margin-top: auto;
	}

	.tpl-card-tag {
		max-width: 100%;
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		padding: 1px var(--space-2);
		border-radius: calc(var(--radius-mark) * var(--corner-scale));
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--surface-border) 50%, transparent);
		color: var(--surface-muted);
	}
</style>
