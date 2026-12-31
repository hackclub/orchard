<script lang="ts">
	import { Icon } from '@orchardlabs/ui';
	// This route only ever redirects (see +page.server.ts); the markup exists
	// so SvelteKit has something to render if a redirect is ever skipped.
	import { Loader2 } from '@lucide/svelte';
</script>

<div class="sso-redirect">
	<Icon icon={Loader2} text="title-3" weight="regular" class="animate-spin" />
	<p>Taking you to your sign-in page…</p>
</div>

<style>
	.sso-redirect {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--gap-row);
		color: var(--text-muted);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
	}
</style>
