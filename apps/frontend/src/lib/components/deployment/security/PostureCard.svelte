<script lang="ts">
	import {
		Button,
		EmptyState,
		Skeleton,
		StatusDot,
		statusMeta,
		Widget,
		List,
		ListRow,
		SeverityMeter,
		tip
	} from '@orchardlabs/ui';
	import { imageTag } from '../deployment-helpers';
	import type { PostureFinding, PostureKind } from './security-api';

	let {
		findings,
		failed = false,
		onRetry = undefined
	}: {
		findings: PostureFinding[] | null;
		failed?: boolean;
		onRetry?: () => void;
	} = $props();

	const SAMPLE: PostureFinding[] = [
		{ kind: 'plain-secret', severity: 'high', subjects: ['SAMPLE_KEY'] },
		{ kind: 'mutable-tag', severity: 'low', subjects: ['sample:latest'] }
	];

	const COPY: Record<PostureKind, { title: string; action: string; href: string }> = {
		'plain-secret': {
			title: 'Secrets in plain variables',
			action: 'Variables',
			href: '?tab=variables'
		},
		'no-tls': { title: 'Served over plain HTTP', action: 'Network', href: '?tab=network' },
		'mutable-tag': {
			title: 'Image tag can change',
			action: 'Source',
			href: '?tab=settings&s=source'
		}
	};

	const clear = statusMeta('success', 'Nothing to flag');

	function subjectsOf(finding: PostureFinding) {
		if (finding.kind !== 'mutable-tag') return finding.subjects.join(', ');
		return finding.subjects.map((ref) => imageTag(ref) ?? 'latest').join(', ');
	}
</script>

{#snippet head()}{/snippet}

{#snippet list(findings: PostureFinding[])}
	<List inset={false} label="Configuration findings">
		{#each findings as finding (finding.kind)}
			{@const copy = COPY[finding.kind]}
			<ListRow title={copy.title} flush pinned>
				{#snippet subtitle()}<span class="subjects" {@attach tip(() => finding.subjects.join(', '))}
						>{subjectsOf(finding)}</span
					>{/snippet}
				{#snippet leading()}<SeverityMeter severity={finding.severity} />{/snippet}
				{#snippet actions()}
					<Button variant="ghost" size="sm" href={copy.href}>{copy.action}</Button>
				{/snippet}
			</ListRow>
		{/each}
	</List>
{/snippet}

<Widget title="Configuration" meta={head} class="posture">
	{#if failed}
		<EmptyState size="sm" kind="error" title="Couldn't load configuration" onretry={onRetry} />
	{:else if findings === null}
		<span class="sr-only" role="status">Loading configuration</span>
		<Skeleton>{@render list(SAMPLE)}</Skeleton>
	{:else if findings.length === 0}
		<div class="clear">
			<StatusDot meta={clear} />
			<span>{clear.label}</span>
		</div>
	{:else}
		{@render list(findings)}
	{/if}
</Widget>

<style>
	.clear {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
		color: var(--text-muted);
		font-size: var(--text-callout);
	}
	.clear span {
		text-box: trim-both cap alphabetic;
	}
	.subjects {
		display: block;
		overflow: hidden;
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-caption);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global(.posture [role='listitem']:first-child) {
		padding-top: 0;
	}
	:global(.posture [role='listitem']:last-child) {
		padding-bottom: 0;
	}
</style>
