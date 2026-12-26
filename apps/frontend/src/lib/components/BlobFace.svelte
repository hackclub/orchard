<script lang="ts">
	import { Blobatar } from '@blobatar/svelte';
	import { AVATAR_OPTIONS, avatarSeed, moodPose, type AvatarUser, type Mood } from '$lib/avatar';

	let {
		user = undefined,
		seed = undefined,
		mood = 'idle',
		alive = false,
		size = undefined,
		alt = '',
		class: className = ''
	}: {
		user?: AvatarUser | null;
		seed?: string;
		mood?: Mood;
		alive?: boolean | 'always';
		size?: number;
		alt?: string;
		class?: string;
	} = $props();

	const name = $derived(seed || avatarSeed(user));
	const expression = $derived(moodPose(mood));
	const cls = $derived(className ? `ui-avatar ${className}` : 'ui-avatar');
</script>

{#if alive}
	<Blobatar
		{name}
		{...AVATAR_OPTIONS}
		animate={alive === 'always' ? 'always' : 'hover'}
		{expression}
		{size}
		title={alt || undefined}
		class={cls}
	/>
{:else}
	<Blobatar {name} {...AVATAR_OPTIONS} {expression} {size} {alt} class={cls} />
{/if}
