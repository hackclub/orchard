<script lang="ts">
	import { Pencil } from '@lucide/svelte';
	import { Avatar as AvatarBuilder } from 'melt/builders';
	import {
		Button,
		Dialog,
		Field,
		Input,
		Textarea,
		AvatarEdit,
		ResourceHeader,
		Badge,
		Skeleton,
		tip
	} from '@orchardlabs/ui';
	import { uploadsEnabled } from '$lib/stores/instance-features';

	interface Organization {
		id: string;
		name: string;
		slug: string;
		description?: string;
		avatarUrl?: string;
		plan?: string | null;
		members?: unknown[];
	}

	let {
		organization,
		organizationSlug,
		currentUserRole,
		canEditOrg,
		pendingInvites = 0,
		isEditing = $bindable(false),
		editingName = $bindable(''),
		editingDescription = $bindable(''),
		updating,
		uploadingAvatar,
		deletingAvatar,
		onStartEditing,
		onCancelEditing,
		onSave,
		onUploadAvatar,
		loading = false,
		onDeleteAvatar
	}: {
		organization: Organization;
		organizationSlug: string;
		currentUserRole: string | null;
		canEditOrg: boolean;
		pendingInvites?: number;
		isEditing: boolean;
		editingName: string;
		editingDescription: string;
		updating: boolean;
		uploadingAvatar: boolean;
		deletingAvatar: boolean;
		loading?: boolean;
		onStartEditing: () => void;
		onCancelEditing: () => void;
		onSave: () => void;
		onUploadAvatar: (event: Event) => void;
		onDeleteAvatar: () => void;
	} = $props();

	function formatRole(role: string) {
		if (role === 'security_manager') return 'Security manager';
		return role.charAt(0).toUpperCase() + role.slice(1);
	}

	const orgAvatar = new AvatarBuilder({
		src: () => organization?.avatarUrl,
		delayMs: 120
	});

	const memberCount = $derived(organization.members?.length ?? 0);

	let aboutOpen = $state(false);
	let aboutCut = $state(false);
	function measureAbout(node: HTMLElement) {
		const read = () => {
			if (!aboutOpen) aboutCut = node.scrollHeight > node.clientHeight + 1;
		};
		const watch = new ResizeObserver(read);
		watch.observe(node);
		read();
		return () => watch.disconnect();
	}
</script>

<ResourceHeader title={organization.name}>
	{#snippet leading()}
		<AvatarEdit
			label="Change organization logo"
			size={32}
			editable={canEditOrg && $uploadsEnabled && !loading}
			busy={uploadingAvatar || deletingAvatar}
			removable={!!organization.avatarUrl}
			onchange={onUploadAvatar}
			onremove={onDeleteAvatar}
		>
			<img {...orgAvatar.image} alt={organization.name} class="logo" />
			<span {...orgAvatar.fallback} class="letter">{organization.name[0]}</span>
		</AvatarEdit>
	{/snippet}
	{#snippet badges()}
		{#if organization.plan}<Badge>{formatRole(organization.plan)} plan</Badge>{/if}
	{/snippet}
	{#snippet actions()}
		{#if canEditOrg}
			<Button variant="secondary" icon={Pencil} disabled={loading} onclick={onStartEditing}
				>Edit</Button
			>
		{/if}
	{/snippet}
	{#snippet facts()}
		<div class="facts">
			<span class="mono">{organization.slug}</span>
			{#if organization.description}
				<span
					class="about"
					class:about--open={aboutOpen}
					{@attach measureAbout}
					{@attach tip(() => (aboutCut && !aboutOpen ? organization.description : undefined))}
					>{organization.description}</span
				>
				{#if aboutCut || aboutOpen}
					<span class="more">
						<Button
							variant="ghost"
							size="sm"
							aria-expanded={aboutOpen}
							onclick={() => (aboutOpen = !aboutOpen)}
						>
							{aboutOpen ? 'Show less' : 'Show more'}
						</Button>
					</span>
				{/if}
			{/if}
			<span>{formatRole(currentUserRole || 'member')}</span>
			{#if loading}
				<Skeleton width="4.5rem" height="1lh" />
			{:else}
				<a data-lift="text" href={`/${organizationSlug}/settings?tab=members`}
					>{memberCount} member{memberCount === 1 ? '' : 's'}</a
				>
			{/if}
			{#if pendingInvites > 0}
				<a data-lift="text" href={`/${organizationSlug}/settings?tab=members`}
					>{pendingInvites} pending invite{pendingInvites === 1 ? '' : 's'}</a
				>
			{/if}
		</div>
	{/snippet}
</ResourceHeader>

<Dialog bind:open={isEditing} size="sm" title="Edit organization" onclose={onCancelEditing}>
	<div class="form">
		<Field label="Name" for="oh-org-name">
			<Input id="oh-org-name" name="name" bind:value={editingName} />
		</Field>
		<Field label="Description" for="oh-org-desc">
			<Textarea id="oh-org-desc" name="description" rows={2} bind:value={editingDescription} />
		</Field>
	</div>
	{#snippet footer()}
		<Button variant="ghost" onclick={onCancelEditing}>Cancel</Button>
		<Button variant="primary" onclick={onSave} loading={updating}>Save</Button>
	{/snippet}
</Dialog>

<style>
	.logo,
	.letter {
		grid-area: 1 / 1;
		object-fit: cover;
	}
	.letter {
		display: grid;
		place-items: center;
		font-size: var(--text-callout);
		font-weight: var(--weight-semibold);
		color: var(--text-muted);
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-1) var(--space-4);
		min-width: 0;
	}
	.about {
		display: -webkit-box;
		min-width: 0;
		overflow: hidden;
		overflow-wrap: anywhere;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	.more {
		display: flex;
		margin-inline-start: calc(var(--space-2) * -1);
	}
	.about--open {
		-webkit-line-clamp: none;
		line-clamp: none;
	}
	.mono {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-footnote);
	}
	a {
		color: inherit;
		text-decoration: underline;
		text-decoration-color: var(--border-default);
		text-underline-offset: 2px;
	}
	@media (hover: hover) and (pointer: fine) {
		a:hover {
			color: var(--text-default);
		}
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
</style>
