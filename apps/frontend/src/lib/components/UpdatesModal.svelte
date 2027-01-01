<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import { Sparkles, Waves, Activity, BellRing, Gauge, Rocket, ShieldCheck } from '@lucide/svelte';
	import { page } from '$app/stores';
	import { isSignedIn, isSuperAdmin, showOnboarding, telemetry, user } from '$lib/stores';
	import { unseenUpdate, markUpdateSeen } from '$lib/stores/updates';
	import { Dialog, Button, AsciiVine, Icon } from '@orchardlabs/ui';
	import { motionStagger } from '$lib/utils/motion.svelte';
	import type { Update } from '$lib/updates';

	const icons: Record<string, Component> = {
		sparkles: Sparkles,
		motion: Waves,
		observe: Activity,
		bell: BellRing,
		gauge: Gauge,
		rocket: Rocket,
		shield: ShieldCheck
	};

	const quietRoutes = ['/setup', '/invite', '/oauth', '/sso', '/cli', '/mcp', '/auth/protect'];

	let mounted = $state(false);
	let open = $state(false);
	let update = $state<Update | null>(null);
	let presented = false;

	onMount(() => {
		mounted = true;
	});

	$effect(() => {
		if (!mounted || !$isSignedIn || $showOnboarding || presented) return;
		// A new account has an empty seenUpdates, so the newest release note
		// fires the moment it signs in. "Here is what changed" is noise to
		// someone who has not used the product yet, and on a fresh instance it
		// lands on top of the setup they are in the middle of.
		if ($user?.setupCompleted === false) return;
		if (quietRoutes.some((route) => $page.url.pathname.startsWith(route))) return;
		if ($isSuperAdmin && ($telemetry === undefined || $telemetry?.needsAnswer)) return;
		const next = $unseenUpdate;
		if (!next) return;
		presented = true;
		update = next;
		open = true;
	});

	const published = $derived.by(() => {
		if (!update?.date) return '';
		const parsed = new Date(`${update.date}T00:00:00`);
		if (Number.isNaN(parsed.getTime())) return '';
		return parsed.toLocaleDateString(undefined, {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});
	});

	function dismiss() {
		open = false;
		if (update) void markUpdateSeen(update.id);
	}
</script>

{#snippet sheetFooter()}
	<div class="sheet-footer">
		<Button variant="primary" onclick={dismiss}>Continue</Button>
	</div>
{/snippet}

{#if update}
	<Dialog
		bind:open
		size="md"
		align="viewport"
		closable={false}
		dismissable
		onclose={dismiss}
		footer={sheetFooter}
	>
		<div class="sheet">
			<div class="sheet-hero">
				<AsciiVine class="sheet-vine" seed={23} band={[0.25, 0.7]} />
				<div class="sheet-mark">
					<img src="/logo/logoiconcolor.svg" alt="" class="logo-light" />
					<img src="/logo/logoicondm.svg" alt="" class="logo-dark" />
				</div>
			</div>

			<div class="sheet-head">
				<div class="sheet-meta">
					<span class="sheet-tag">{update.tag}</span>
					{#if published}<span class="sheet-date">{published}</span>{/if}
				</div>
				<h2 class="sheet-title">{update.title}</h2>
				{#if update.summary}
					<p class="sheet-summary">{update.summary}</p>
				{/if}
			</div>

			{#if update.intro}
				<div class="sheet-intro">{@html update.intro}</div>
			{/if}

			<ul class="sheet-features">
				{#each update.sections as section, i (section.title)}
					{@const Mark = icons[section.icon] ?? Sparkles}
					<li class="feature" {@attach motionStagger({ index: i })}>
						<span class="feature-icon"><Icon icon={Mark} text="body" /></span>
						<div class="feature-text">
							<h3 class="feature-title">{section.title}</h3>
							<div class="feature-desc">{@html section.html}</div>
						</div>
					</li>
				{/each}
			</ul>
		</div>
	</Dialog>
{/if}

<style>
	.sheet {
		margin: calc(var(--space-4) * -1) calc(var(--space-5) * -1) 0;
		padding: 0 var(--space-6);
	}

	.sheet-hero {
		position: relative;
		height: 8rem;
		margin: 0 calc(var(--space-6) * -1) var(--space-5);
		overflow: hidden;
		background: var(--bg-sunken);
		border-bottom: 1px solid var(--border-default);
		border-top-left-radius: calc(var(--radius-panel) * var(--corner-scale));
		border-top-right-radius: calc(var(--radius-panel) * var(--corner-scale));
		corner-shape: var(--corner);
	}
	.sheet-hero :global(.sheet-vine) {
		width: 100%;
		height: 100%;
	}
	.sheet-mark {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 2.75rem;
		height: 2.75rem;
		filter: drop-shadow(0 1px 6px rgb(0 0 0 / 0.16));
		transform: translate(-50%, -50%);
	}
	.sheet-mark img {
		width: 100%;
		height: 100%;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		mask: var(--squircle);
		corner-shape: var(--corner);
	}

	.sheet-head {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--gap-related);
		text-align: center;
	}
	.sheet-meta {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
	}
	.sheet-tag {
		display: inline-flex;
		align-items: center;
		height: 1.25rem;
		padding: 0 var(--control-pad-sm);
		border-radius: var(--radius-control);
		corner-shape: var(--corner-capsule);
		background: var(--accent-solid);
		color: var(--text-on-accent);
		font-size: var(--text-micro);
		font-weight: var(--weight-semibold);
	}
	.sheet-date {
		font-size: var(--text-caption);
		color: var(--text-faint);
	}
	.sheet-title {
		font-size: var(--text-title-2);
		font-weight: var(--weight-semibold);
		letter-spacing: var(--track-title-2);
		line-height: 1.15;
		color: var(--text-default);
	}
	.sheet-summary {
		max-width: 22rem;
		font-size: var(--text-footnote);
		line-height: 1.5;
		color: var(--text-muted);
	}

	.sheet-intro {
		margin-top: var(--space-4);
		font-size: var(--text-footnote);
		line-height: 1.55;
		color: var(--text-muted);
	}

	.sheet-features {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		margin: var(--space-6) 0 0;
		padding: 0;
	}
	.feature {
		display: flex;
		align-items: flex-start;
		gap: var(--gap-row);
	}
	.feature-icon {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		mask: var(--squircle);
		corner-shape: var(--corner);
		background: var(--accent-subtle);
		color: var(--accent);
	}
	.feature-text {
		min-width: 0;
		padding-top: 2px;
	}
	.feature-title {
		font-size: var(--text-callout);
		font-weight: var(--weight-semibold);
		color: var(--text-default);
	}
	.feature-desc {
		margin-top: 2px;
		font-size: var(--text-footnote);
		line-height: 1.45;
		color: var(--text-muted);
	}
	.feature-desc :global(p) {
		margin: 0;
	}
	.feature-desc :global(p + p) {
		margin-top: var(--space-2);
	}
	.feature-desc :global(strong) {
		color: var(--text-default);
		font-weight: var(--weight-semibold);
	}
	.feature-desc :global(a) {
		color: var(--text-link);
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.sheet-footer {
		display: flex;
		width: 100%;
		padding-top: var(--space-5);
	}
	.sheet-footer :global(button) {
		flex: 1;
		justify-content: center;
		padding-block: var(--space-2);
	}
</style>
