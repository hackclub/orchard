<script lang="ts" module>
	import { AppIcon } from '@orchardlabs/ui';

	export { projectMark };
</script>

{#snippet projectMark(
	item: { title: string; context?: string; image?: string | null },
	size: 'sm' | 'md'
)}
	<AppIcon name={item.context ?? item.title} kind="project" icon={item.image} {size} />
{/snippet}
