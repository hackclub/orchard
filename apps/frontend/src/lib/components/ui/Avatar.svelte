<script lang="ts" module>
	const noAttachment = () => {};
</script>

<script lang="ts">
	import { Blobatar } from '@blobatar/svelte';
	import type { GazeAttachment } from '@blobatar/svelte/gaze';
	import Avatar from '@orchardlabs/ui/components/content/Avatar.svelte';
	import { AVATAR_OPTIONS, avatarSeed, moodPose, type AvatarUser, type Mood } from '$lib/avatar';

	let {
		user,
		seed = undefined,
		mood = 'idle',
		alive = false,
		eyes = undefined,
		size = undefined,
		shape = 'person',
		alt = '',
		class: klass = '',
		style = undefined,
		loading = undefined
	}: {
		user?: AvatarUser | null;
		seed?: string;
		mood?: Mood;
		alive?: boolean | 'always';
		eyes?: GazeAttachment;
		size?: number;
		shape?: 'person' | 'organization';
		alt?: string;
		class?: string;
		style?: string;
		loading?: 'eager' | 'lazy';
	} = $props();

	const name = $derived(seed || avatarSeed(user));
	const expression = $derived(moodPose(mood));
	const animate = $derived(alive === 'always' ? 'always' : alive ? 'hover' : false);
</script>

<Avatar {user} {seed} {size} {shape} {alt} class={klass} {style} {loading}>
	{#snippet fallback(cls)}
		{#if animate}
			<Blobatar
				{name}
				{...AVATAR_OPTIONS}
				{animate}
				{expression}
				{size}
				title={alt || undefined}
				class={cls}
				{style}
				{@attach eyes ?? noAttachment}
			/>
		{:else}
			<Blobatar
				{name}
				{...AVATAR_OPTIONS}
				{expression}
				{size}
				{alt}
				class={cls}
				{style}
				{loading}
			/>
		{/if}
	{/snippet}
</Avatar>
