<script lang="ts">
	import { group, lift } from '@orchardlabs/ui/motion';
	import { Button, FilePicker, Icon, GithubMark, type IconComponent } from '@orchardlabs/ui';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { apiFetch, selectedOrganization, toasts, uploadsEnabled } from '$lib/stores';
	import { Container, Database, ArrowRight, Image as ImageIcon, ImagePlus } from '@lucide/svelte';
	import { springHover, motionStagger, springPop } from '$lib/utils/motion.svelte';

	const orgSlug = $derived($page.params.orgSlug);
	const selectedOrgId = $derived($selectedOrganization?.id ?? '');

	const ICON_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
	const BANNER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

	let name = $state('');
	let submitting = $state(false);
	let nameInput = $state<HTMLInputElement | null>(null);

	let iconInput = $state<HTMLInputElement | null>(null);
	let bannerInput = $state<HTMLInputElement | null>(null);
	let iconFile = $state<File | null>(null);
	let bannerFile = $state<File | null>(null);
	let iconPreview = $state('');
	let bannerPreview = $state('');

	const glowSrc = $derived(bannerPreview || iconPreview);

	type ResourceType = 'github' | 'image' | 'database';
	let selected = $state<ResourceType | null>(null);
	const resources: Array<{
		id: ResourceType;
		label: string;
		desc: string;
		icon: IconComponent;
		color: string;
	}> = [
		{
			id: 'github',
			label: 'GitHub repository',
			desc: 'Build from a repo',
			icon: GithubMark,
			color: '#6e5494'
		},
		{
			id: 'image',
			label: 'Docker image',
			desc: 'Deploy a container',
			icon: Container,
			color: '#2496ed'
		},
		{
			id: 'database',
			label: 'Database',
			desc: 'Managed Postgres',
			icon: Database,
			color: '#f59e0b'
		}
	];

	onMount(() => nameInput?.focus());

	function pickFile(e: Event, types: string[], maxMb: number, set: (f: File, url: string) => void) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		if (!types.includes(file.type)) {
			toasts.add({
				title: 'Invalid file type',
				description: 'Use JPEG, PNG, GIF or WebP',
				color: 'error'
			});
			input.value = '';
			return;
		}
		if (file.size > maxMb * 1024 * 1024) {
			toasts.add({ title: 'File too large', description: `Max ${maxMb}MB`, color: 'error' });
			input.value = '';
			return;
		}
		set(file, URL.createObjectURL(file));
	}

	async function uploadAsset(projectId: string, file: File, path: 'icon' | 'background-image') {
		const fd = new FormData();
		fd.append('file', file);
		const res = await apiFetch(`/apiv1/projects/${projectId}/${path}`, {
			method: 'POST',
			body: fd
		});
		if (!res.ok) throw new Error();
	}

	async function submit() {
		const trimmed = name.trim();
		if (!trimmed || submitting) return;
		submitting = true;
		try {
			const res = await apiFetch('/apiv1/projects', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: trimmed, organizationId: selectedOrgId })
			});
			if (!res.ok) {
				const d = await res.json().catch(() => ({}));
				throw new Error(d.message || "Couldn't create project");
			}
			const proj = await res.json();
			try {
				if (iconFile) await uploadAsset(proj.id, iconFile, 'icon');
				if (bannerFile) await uploadAsset(proj.id, bannerFile, 'background-image');
			} catch {
				toasts.add({ title: 'Project created, but an image upload failed', color: 'error' });
			}
			const base = `/${orgSlug}/projects/${proj.slug}`;
			if (selected === 'github') goto(`${base}/deployments/new?source=github`);
			else if (selected === 'image') goto(`${base}/deployments/new?source=image`);
			else if (selected === 'database') goto(`${base}/databases/new`);
			else goto(base);
		} catch (e) {
			toasts.add({
				title: e instanceof Error ? e.message : "Couldn't create project",
				color: 'error'
			});
			submitting = false;
		}
	}
</script>

<div class="np-page">
	{#if glowSrc}
		{#key glowSrc}
			<div class="np-glow" aria-hidden="true">
				<div
					class="np-glow-layer np-glow-layer--1"
					style="background-image: url({JSON.stringify(glowSrc)});"
				></div>
				<div
					class="np-glow-layer np-glow-layer--2"
					style="background-image: url({JSON.stringify(glowSrc)});"
				></div>
				<div
					class="np-glow-layer np-glow-layer--3"
					style="background-image: url({JSON.stringify(glowSrc)});"
				></div>
				<div class="np-glow-fade"></div>
			</div>
		{/key}
	{/if}
	<form
		class="np-form"
		class:np-form--raised={glowSrc}
		onsubmit={(e) => {
			e.preventDefault();
			submit();
		}}
	>
		<div class="np-head" {@attach motionStagger({ index: 0, from: { y: 14 } })}>
			<button
				type="button"
				class="np-banner"
				style={bannerPreview ? `background-image: url(${bannerPreview})` : ''}
				disabled={!$uploadsEnabled}
				onclick={() => bannerInput?.click()}
				{@attach springPop(() => !!bannerPreview)}
			>
				{#if !bannerPreview && $uploadsEnabled}
					<Icon icon={ImageIcon} text="body" />
					<span>Add a banner</span>
				{/if}
			</button>
			<div class="np-id">
				<button
					type="button"
					class="np-icon-edit"
					disabled={!$uploadsEnabled}
					onclick={() => iconInput?.click()}
					{@attach springPop(() => !!iconPreview)}
				>
					{#if iconPreview}
						<img src={iconPreview} alt="" />
					{:else}
						<Icon icon={ImagePlus} box={64} />
					{/if}
				</button>
				<input
					bind:this={nameInput}
					bind:value={name}
					class="np-name"
					placeholder="Project name"
					autocomplete="off"
					spellcheck="false"
				/>
			</div>
		</div>

		<FilePicker
			bind:element={bannerInput}
			accept="image/jpeg,image/png,image/webp"
			onchange={(e) =>
				pickFile(e, BANNER_TYPES, 8, (f, url) => {
					bannerFile = f;
					bannerPreview = url;
				})}
		/>
		<FilePicker
			bind:element={iconInput}
			accept="image/jpeg,image/png,image/gif,image/webp"
			onchange={(e) =>
				pickFile(e, ICON_TYPES, 2, (f, url) => {
					iconFile = f;
					iconPreview = url;
				})}
		/>

		<div class="np-starter">
			<span class="np-starter-label" {@attach motionStagger({ index: 1, from: { y: 10 } })}
				>Start with</span
			>
			<div class="np-grid" {@attach group('dim')}>
				{#each resources as r, i (r.id)}
					{@const Mark = r.icon}
					<button
						type="button"
						class="np-card"
						class:np-card--on={selected === r.id}
						onclick={() => (selected = selected === r.id ? null : r.id)}
						{@attach motionStagger({ index: 2 + i, from: { y: 12 } })}
						{@attach lift('card')}
					>
						<div
							data-tile
							class="np-cicon"
							style="background: color-mix(in srgb, {r.color} 12%, transparent);"
							{@attach springPop(() => selected === r.id)}
						>
							<Icon icon={Mark} text="body" style="color: {r.color}" />
						</div>
						<span class="np-clabel">{r.label}</span>
						<span class="np-cdesc">{r.desc}</span>
					</button>
				{/each}
			</div>
		</div>

		<Button
			variant="primary"
			type="submit"
			class="np-submit"
			disabled={!name.trim() || submitting}
			loading={submitting}
			{@attach motionStagger({ index: 5, from: { y: 10 } })}
			{@attach springHover()}
		>
			{#if !submitting}
				{selected ? 'Continue' : 'Create project'} <Icon icon={ArrowRight} text="body" />
			{/if}
		</Button>
	</form>
</div>

<style>
	.np-page {
		position: relative;
		min-height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-12) var(--page-gutter);
		overflow: hidden;
	}

	.np-glow {
		position: absolute;
		inset: -10%;
		pointer-events: none;
		overflow: hidden;
		z-index: 0;
		transform-origin: 50% 50%;
		transition:
			opacity var(--fade-long) var(--curve-out),
			transform var(--spring-bounce-duration) var(--spring-bounce);
		contain: layout style paint;
	}
	@starting-style {
		.np-glow {
			opacity: 0;
			transform: scale(calc(1 - 0.1 * var(--motion-move)));
		}
	}

	.np-glow-layer {
		position: absolute;
		inset: -40%;
		background-size: cover;
		background-position: center;
		filter: blur(100px) saturate(1.55);
		will-change: transform;
		transform-origin: 50% 50%;
		contain: strict;
	}
	.np-glow-layer--1 {
		transform: scale(2) rotate(0deg);
		animation: np-spin-a 32s linear infinite;
		opacity: 0.5;
	}
	.np-glow-layer--2 {
		transform: scale(2.5) translate(8%, -6%) rotate(70deg);
		animation: np-spin-b 48s linear infinite;
		opacity: 0.3;
	}
	.np-glow-layer--3 {
		transform: scale(3) translate(-10%, 9%) rotate(140deg);
		animation: np-spin-c 64s linear infinite;
		opacity: 0.22;
	}
	.np-glow-fade {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(72% 68% at 50% 50%, rgba(0, 0, 0, 0) 0%, var(--bg-app) 84%),
			linear-gradient(
				180deg,
				var(--bg-app) 0%,
				rgba(0, 0, 0, 0) 18%,
				rgba(0, 0, 0, 0) 82%,
				var(--bg-app) 100%
			);
	}
	@keyframes np-spin-a {
		from {
			transform: scale(2) rotate(0deg);
		}
		to {
			transform: scale(2) rotate(360deg);
		}
	}
	@keyframes np-spin-b {
		from {
			transform: scale(2.5) translate(8%, -6%) rotate(70deg);
		}
		to {
			transform: scale(2.5) translate(8%, -6%) rotate(430deg);
		}
	}
	@keyframes np-spin-c {
		from {
			transform: scale(3) translate(-10%, 9%) rotate(140deg);
		}
		to {
			transform: scale(3) translate(-10%, 9%) rotate(-220deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.np-glow-layer--1,
		.np-glow-layer--2,
		.np-glow-layer--3 {
			animation: none;
		}
	}

	.np-form {
		position: relative;
		z-index: 1;
		width: 100%;
		max-width: 32rem;
		display: flex;
		flex-direction: column;
		gap: var(--gap-group);
		padding: var(--card-pad-lg);
		border: 1px solid transparent;
		transition:
			background var(--fade-color) var(--curve-out),
			border-color var(--fade-color) var(--curve-out),
			box-shadow var(--fade-color) var(--curve-out);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
	}

	.np-form--raised {
		background: var(--bg-raised);
		border-color: var(--border-default);
		box-shadow: var(--shadow-overlay);
	}

	.np-head {
		display: flex;
		flex-direction: column;
	}

	.np-banner {
		width: 100%;
		height: 7rem;
		background: color-mix(in srgb, var(--center-channel-color) 4%, transparent);
		background-size: cover;
		background-position: center;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--gap-related);
		color: var(--surface-muted);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: var(--weight-semibold);
		cursor: pointer;
		transition:
			background-color var(--fade-color) var(--curve-out),
			color var(--fade-color) var(--curve-out);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		border: 0;
		background: color-mix(in oklab, var(--ink) 5%, transparent);
	}

	@media (hover: hover) and (pointer: fine) {
		.np-banner:hover {
			background: color-mix(in oklab, var(--ink) 8%, transparent);
			color: var(--center-channel-color);
		}
	}

	.np-id {
		display: flex;
		align-items: center;
		gap: var(--gap-card);
		margin: calc(var(--space-6) * -1) 0 0 var(--space-5);
		padding-right: var(--space-5);
	}

	.np-icon-edit {
		flex-shrink: 0;
		width: 4rem;
		height: 4rem;
		border-radius: calc(var(--radius-panel) * var(--corner-scale));
		corner-shape: var(--corner);
		border: 3px solid var(--bg-app);
		background: color-mix(in srgb, var(--center-channel-color) 6%, var(--bg-app));
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--surface-muted);
		cursor: pointer;
		overflow: hidden;
		transition: color var(--fade-color) var(--curve-out);
	}

	@media (hover: hover) and (pointer: fine) {
		.np-icon-edit:hover {
			color: var(--center-channel-color);
		}
	}

	.np-icon-edit img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.np-name {
		flex: 1;
		min-width: 0;
		align-self: flex-end;
		border: none;
		border-bottom: 1px solid var(--border-default);
		background: transparent;
		color: var(--center-channel-color);
		font-size: var(--text-title-2);
		line-height: var(--lh-title-2);
		font-weight: var(--weight-semibold);
		letter-spacing: var(--track-title-2);
		padding: var(--space-1) var(--space-1);
		transition: border-color var(--fade-color) var(--curve-out);
	}

	.np-name::placeholder {
		color: var(--surface-muted);
		opacity: 0.55;
	}

	.np-name:focus-visible {
		outline: var(--focus-ring-width) solid var(--focus-ring-color);
		outline-offset: 0;
		border-bottom-color: transparent;
	}

	.np-starter {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
	}

	.np-starter-label {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		font-weight: var(--weight-semibold);
		color: var(--surface-muted);
	}

	.np-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--gap-related);
	}

	.np-card {
		--motion-also: box-shadow var(--fade-color) var(--curve-out);
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--gap-related);
		text-align: left;
		cursor: pointer;
		border: 0;
		padding: var(--card-pad);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
	}

	.np-card--on {
		background: color-mix(in oklab, var(--accent-solid) 12%, var(--bg-surface));
	}

	@media (hover: hover) and (pointer: fine) {
		.np-card--on:hover {
			background: color-mix(in oklab, var(--accent-solid) 16%, var(--bg-surface));
		}
	}

	.np-cicon {
		width: 2rem;
		height: 2rem;
		border-radius: calc(var(--radius-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.np-clabel {
		font-size: var(--text-caption);
		font-weight: var(--weight-semibold);
		color: var(--center-channel-color);
		line-height: 1.2;
	}

	.np-cdesc {
		font-size: var(--text-micro);
		color: var(--surface-muted);
		line-height: 1.2;
	}

	.np-submit {
		align-self: flex-end;
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
	}

	@media (max-width: 540px) {
		.np-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
