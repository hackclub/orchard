<script lang="ts">
	import { Icon } from '@orchardlabs/ui';
	import { page } from '$app/stores';
	import { CheckCircle2, AlertCircle } from '@lucide/svelte';

	let errorParam = $derived($page.url.searchParams.get('error'));
	let ok = $derived(!errorParam);

	let message = $derived.by(() => {
		switch (errorParam) {
			case null:
			case '':
				return 'Your token was sent to the CLI. You can close this tab and return to your terminal.';
			case 'access_denied':
				return "Authorization canceled. Orchard didn't send anything to the CLI.";
			case 'state_mismatch':
				return "Orchard couldn't verify the request, so it didn't send a token. Run the sign-in command again.";
			default:
				return 'Sign-in failed. Run the command again.';
		}
	});
</script>

<svelte:head>
	<title>{ok ? 'Signed in' : 'Sign-in failed'} · Orchard CLI</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center" style="background-color: var(--bg-app);">
	<div class="text-center" style="max-width: 26rem; padding: 0 var(--space-6);">
		<img src="/logo/logoiconcolor.svg" alt="Orchard" class="mx-auto mb-6 h-12 w-12" />
		{#if ok}
			<div
				class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full"
				style="background-color: var(--control-bg);"
			>
				<Icon
					icon={CheckCircle2}
					text="title-2"
					weight="regular"
					style="color: var(--online-indicator);"
				/>
			</div>
			<h1 class="mb-2 text-xl font-semibold" style="color: var(--text-default);">
				You're signed in
			</h1>
		{:else}
			<div
				class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30"
			>
				<Icon
					icon={AlertCircle}
					text="title-2"
					weight="regular"
					class="text-red-600 dark:text-red-400"
				/>
			</div>
			<h1 class="mb-2 text-xl font-semibold" style="color: var(--text-default);">Sign-in failed</h1>
		{/if}
		<p class="mb-4" style="color: var(--surface-muted);">{message}</p>
	</div>
</div>
