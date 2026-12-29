<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { presence } from '$lib/utils/transitions';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { selectedOrganization, apiFetch, toasts } from '$lib/stores';
	import { Card } from '@orchardlabs/ui';
	import { Loader2, Building2, FolderKanban } from 'lucide-svelte';

	const orgSlug = $derived($page.params.orgSlug);

	let name = $state('');
	let slug = $state('');
	let description = $state('');
	let submitting = $state(false);
	let error = $state<string | null>(null);
	let autoSlug = $state(true);

	const selectedOrgId = $derived($selectedOrganization?.id ?? '');
	const selectedOrgName = $derived($selectedOrganization?.name ?? '');

	// Auto-generate slug from name
	$effect(() => {
		if (autoSlug && name) {
			slug = name
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/^-|-$/g, '');
		}
	});

	function handleSlugInput() {
		autoSlug = false;
	}

	async function submit() {
		if (!name.trim()) {
			error = 'Enter a workspace name';
			return;
		}

		if (!slug.trim()) {
			error = 'Enter a workspace slug';
			return;
		}

		if (!selectedOrgId) {
			error = 'Select an organization';
			return;
		}

		submitting = true;
		error = null;

		try {
			const response = await apiFetch('/apiv1/workspaces', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					name: name.trim(),
					slug: slug.trim(),
					description: description.trim() || undefined,
					organizationId: selectedOrgId
				})
			});

			const data = await response.json().catch(() => ({}));

			if (!response.ok) {
				throw new Error(data.message || "Couldn't create workspace");
			}

			const workspace = data;

			toasts.add({
				title: 'Workspace created',
				description: `${workspace.name} created`,
				color: 'success'
			});

			goto(`/${orgSlug}/workspaces/${workspace.slug}`);
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't create workspace";
		} finally {
			submitting = false;
		}
	}
</script>

<div class="nw-page">
	<div class="nw-header">
		<div class="nw-header-icon">
			<FolderKanban class="h-6 w-6" />
		</div>
		<div>
			<h1 class="nw-title">New workspace</h1>
			<p class="nw-subtitle">Organize your projects and deployments.</p>
		</div>
	</div>

	<Card padding="lg">
		{#if error}
			<Reveal>
				<div class="nw-error">{error}</div>
			</Reveal>
		{/if}

		<div class="nw-form">
			<div class="nw-field">
				<span class="nw-label">Organization</span>
				<div class="nw-org-display">
					<Building2 class="h-4 w-4 shrink-0" />
					<span>{selectedOrgName || 'No organization selected'}</span>
				</div>
			</div>

			<div class="nw-field">
				<label for="name" class="nw-label">Name</label>
				<input
					id="name"
					type="text"
					bind:value={name}
					placeholder="My Workspace"
					class="nw-input"
				/>
			</div>

			<div class="nw-field">
				<label for="slug" class="nw-label">Slug</label>
				<input
					id="slug"
					type="text"
					bind:value={slug}
					oninput={handleSlugInput}
					placeholder="my-workspace"
					class="nw-input nw-input-mono"
				/>
				<p class="nw-hint">Used in URLs and the namespace name</p>
			</div>

			{#if $selectedOrganization && slug}
				<div in:presence out:presence class="nw-preview">
					<span class="nw-preview-label">Namespace</span>
					<code class="nw-preview-value">{$selectedOrganization.slug}-{slug}</code>
				</div>
			{/if}

			<div class="nw-field">
				<label for="description" class="nw-label">
					Description
					<span class="nw-optional">optional</span>
				</label>
				<textarea
					id="description"
					bind:value={description}
					placeholder="A brief description of this workspace"
					rows="2"
					class="nw-input"></textarea>
			</div>
		</div>

		<div class="nw-actions">
			<button class="nw-btn nw-btn-secondary" onclick={() => window.history.back()}>
				Cancel
			</button>
			<button class="nw-btn nw-btn-primary" onclick={submit} disabled={submitting}>
				{#if submitting}
					<Loader2 class="h-4 w-4 animate-spin" />
				{/if}
				Create workspace
			</button>
		</div>
	</Card>
</div>

<style>
	.nw-page {
		--page-w: 32rem;
		max-width: var(--page-w);
		margin: 0 max(0px, round(down, (100% - var(--page-w)) / 2, var(--space-1)));
		padding: var(--space-8);
		min-height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	.nw-header {
		display: flex;
		align-items: center;
		gap: var(--gap-card);
		margin-bottom: var(--space-8);
	}

	.nw-header-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 3rem;
		height: 3rem;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--sidebar-text-active-border) 10%, transparent);
		color: var(--sidebar-text-active-border);
		flex-shrink: 0;
	}

	.nw-title {
		font-size: var(--text-title-3);
		font-weight: 700;
		color: var(--center-channel-color);
		margin: 0;
		letter-spacing: -0.011em;
		line-height: 1.2;
	}

	.nw-subtitle {
		font-size: var(--text-callout);
		color: var(--surface-muted);
		margin: var(--space-1) 0 0;
		line-height: 1.4;
	}

	.nw-error {
		padding: var(--space-3) var(--space-4);
		border-radius: calc(var(--radius-control) * var(--corner-scale));
		corner-shape: var(--corner);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		background-color: color-mix(in srgb, var(--error-text-color) 10%, transparent);
		color: var(--error-text-color);
		border: 1px solid color-mix(in srgb, var(--error-text-color) 25%, transparent);
		margin-bottom: var(--space-4);
	}

	.nw-form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-group);
	}

	/* Field: clear spacing between label/input groups */
	.nw-field {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
		position: relative;
	}

	.nw-label {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: 600;
		color: var(--surface-muted);
		display: flex;
		align-items: center;
		gap: var(--gap-related);
	}

	.nw-optional {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		font-weight: 400;
		color: color-mix(in srgb, var(--surface-muted) 60%, transparent);
	}

	.nw-hint {
		font-size: var(--text-caption);
		color: color-mix(in srgb, var(--surface-muted) 75%, transparent);
		margin: 0;
		line-height: 1.4;
	}

	.nw-input {
		width: 100%;
		padding: var(--space-2) var(--space-3);
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		border: 1px solid var(--surface-border);
		background-color: var(--bg-app);
		color: var(--center-channel-color);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		transition: border-color var(--fade-color) var(--curve-out);
		resize: none;
	}

	.nw-input::placeholder {
		color: var(--surface-muted);
	}

	.nw-input:focus {
		outline: none;
		border-color: var(--sidebar-text-active-border);
	}

	.nw-input-mono {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
	}

	.nw-org-display {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		padding: var(--space-2) var(--space-3);
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--surface-border) 30%, transparent);
		color: var(--center-channel-color);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
	}

	.nw-preview {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
		padding: var(--space-3) var(--space-3);
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--surface-border) 30%, transparent);
	}

	.nw-preview-label {
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		font-weight: 600;
		color: var(--surface-muted);
		white-space: nowrap;
	}

	.nw-preview-value {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-family: inherit;
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		color: var(--sidebar-text-active-border);
	}

	.nw-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--gap-row);
		margin-top: var(--space-6);
		padding-top: var(--space-6);
		border-top: 1px solid color-mix(in srgb, var(--surface-border) 60%, transparent);
	}

	/* Buttons: primary/secondary hierarchy */
	.nw-btn {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
		padding: var(--space-2) var(--space-4);
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: 600;
		border: none;
		cursor: pointer;
		transition:
			transform var(--spring-lift-duration) var(--spring-lift),
			background-color var(--fade-color) var(--curve-out),
			border-color var(--fade-color) var(--curve-out),
			color var(--fade-color) var(--curve-out),
			box-shadow var(--fade-color) var(--curve-out),
			opacity var(--fade-in) var(--curve-out);
		white-space: nowrap;
	}

	.nw-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.nw-btn-primary {
		background-color: var(--sidebar-text-active-border);
		color: #fff;
		box-shadow: var(--elev-1);
	}

	@media (hover: hover) and (pointer: fine) {
		.nw-btn-primary:hover:not(:disabled) {
			opacity: 0.95;
			transform: translateY(calc(var(--lift-rise-control) * var(--motion-move) * -1));
			box-shadow: var(--elev-2);
		}
	}

	.nw-btn-primary:active:not(:disabled) {
		transform: scale(calc(1 + (var(--press-scale-control) - 1) * var(--motion-move)));
		transition-duration: var(--spring-press-duration);
		transition-timing-function: var(--spring-press);
		box-shadow: var(--elev-1);
	}

	.nw-btn-secondary {
		background-color: transparent;
		color: var(--surface-muted);
		border: 1px solid var(--surface-border);
	}

	@media (hover: hover) and (pointer: fine) {
		.nw-btn-secondary:hover:not(:disabled) {
			background-color: var(--control-hover-bg);
			color: var(--center-channel-color);
			border-color: color-mix(in srgb, var(--surface-border) 60%, var(--center-channel-color));
		}
	}
</style>
