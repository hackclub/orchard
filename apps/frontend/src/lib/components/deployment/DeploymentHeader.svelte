<script lang="ts">
	import ResourceTile from '$lib/components/patterns/ResourceTile.svelte';
	import { sharedPart } from '$lib/utils/shared-parts';
	import type { Snippet } from 'svelte';
	import {
		Ellipsis,
		FolderInput,
		GitCommitHorizontal,
		Globe,
		ImagePlus,
		Loader2,
		Pencil,
		Square,
		Trash2
	} from '@lucide/svelte';
	import { Play, RefreshCw } from '@lucide/svelte';
	import { motionStagger, springCollapse } from '$lib/utils/motion.svelte';
	import { formatRelativeTime } from '$lib/utils/format';
	import { ingressUrl } from '$lib/ingress-url';
	import {
		Badge,
		Button,
		type DotStep,
		Menu,
		MenuItem,
		MenuSeparator,
		StatusBadge,
		type StatusMeta,
		Tooltip,
		statusMeta,
		tip,
		Icon,
		GithubMark
	} from '@orchardlabs/ui';
	import { headerVerdict } from './verdict';
	import { releaseLink } from './observe/permalink';
	import { page } from '$app/stores';

	let {
		deployment,
		headerCollapsed,
		deploymentStatusChip,
		buildStatusChip = null,
		deployChip = null,
		debugChips = [],
		repoUrl,
		rebuilding,
		restarting,
		stopped,
		stopping,
		starting,
		deleting,
		actionAnim,
		_isBuilding,
		onRebuild,
		onRestart,
		onStop,
		onStart,
		onRename,
		onMove,
		onChangePicture,
		uploadingPicture = false,
		onShowDeleteModal,
		onTriggerActionAnim,
		onViewBuildLogs,
		_commitLead,
		_commitLeadMono,
		_activeBuild,
		_buildFailed,
		branch,
		canEdit = true,
		canStop = true,
		setup = undefined,
		crumbs = undefined,
		sample = false
	}: {
		deployment: any;
		headerCollapsed: boolean;
		deploymentStatusChip: StatusMeta;
		buildStatusChip?: StatusMeta | null;
		deployChip?: { meta: StatusMeta; tone?: 'deploy'; steps?: DotStep[] } | null;
		debugChips?: StatusMeta[];
		repoUrl: string | undefined;
		rebuilding: boolean;
		restarting: boolean;
		stopped: boolean;
		stopping: boolean;
		starting: boolean;
		deleting: boolean;
		actionAnim: Record<string, boolean>;
		_isBuilding: boolean;
		onRebuild: () => void;
		onRestart: () => void;
		onStop: () => void;
		onStart: () => void;
		onRename?: () => void;
		onMove?: () => void;
		onChangePicture?: () => void;
		uploadingPicture?: boolean;
		onShowDeleteModal: () => void;
		onTriggerActionAnim: (id: string) => void;
		onViewBuildLogs: () => void;
		_commitLead: string | null;
		_commitLeadMono: boolean;
		_activeBuild: any;
		_buildFailed: boolean;
		branch: string | undefined;
		canEdit?: boolean;
		canStop?: boolean;
		setup?: Snippet;
		crumbs?: Snippet;
		sample?: boolean;
	} = $props();

	const pendingPush = $derived(deployment?.pendingPush ?? null);
	const heldPushes = $derived(
		pendingPush ? `${pendingPush.count} push${pendingPush.count === 1 ? '' : 'es'} since` : null
	);
	const heldPushTitle = $derived(
		pendingPush
			? `${pendingPush.sha.slice(0, 7)} on ${pendingPush.branch}${pendingPush.message ? `: ${pendingPush.message.split('\n')[0]}` : ''}`
			: undefined
	);

	const repoLabel = $derived(
		deployment?.githubRepo
			? deployment.githubRepo.replace('https://github.com/', '').replace(/\.git$/, '')
			: null
	);
	const commitUrl = $derived(
		deployment?.githubRepo && _activeBuild?.commitSha
			? `${deployment.githubRepo.replace(/\.git$/, '')}/commit/${_activeBuild.commitSha}`
			: null
	);
	const when = $derived(
		_activeBuild
			? `Deployed ${formatRelativeTime(new Date(_activeBuild.createdAt))}${
					_activeBuild.triggerType === 'manual' && _activeBuild.triggeredBy
						? ` by @${_activeBuild.triggeredBy.username}`
						: ''
				}`
			: null
	);
	const verdictChip = $derived.by(() => {
		const label = headerVerdict(deployment.latestVerdict, Date.now());
		return label ? statusMeta('warning', label) : null;
	});
	const verdictHref = $derived(
		verdictChip && deployment.latestVerdict?.imageHistoryId
			? releaseLink($page.url, deployment.latestVerdict.imageHistoryId)
			: null
	);
	const primaryDomain = $derived(deployment.ingresses?.[0] ?? null);
	const extraDomains = $derived(Math.max(0, (deployment.ingresses?.length ?? 0) - 1));
	const shortSha = $derived(_activeBuild?.commitSha ? _activeBuild.commitSha.slice(0, 7) : null);
	const sourceTitle = $derived(
		[repoLabel, _commitLead && repoLabel ? `“${_commitLead}”` : null].filter(Boolean).join('  ') ||
			'Source'
	);
</script>

{#snippet identity()}
	<div class="dh-identity">
		<ResourceTile
			kind="deployment"
			image={deployment.icon}
			href={sample ? undefined : $page.url.pathname}
		/>
		<h1
			class="dh-name"
			{@attach tip(() => deployment.displayName || deployment.name)}
			{@attach !sample && sharedPart('name', $page.url.pathname)}
		>
			{deployment.displayName || deployment.name}
		</h1>
		<StatusBadge meta={deploymentStatusChip} />
		{#if stopped && heldPushes}
			<span class="dh-held-chip" {@attach tip(() => heldPushTitle)}>{heldPushes}</span>
		{/if}
		{#if buildStatusChip}
			<StatusBadge meta={buildStatusChip} />
		{/if}
		{#if deployChip}
			<StatusBadge meta={deployChip.meta} tone={deployChip.tone} steps={deployChip.steps} />
		{:else if verdictChip && verdictHref}
			<a class="dh-verdict" data-lift="control" href={verdictHref} data-sveltekit-noscroll>
				<StatusBadge meta={verdictChip} />
			</a>
		{:else if verdictChip}
			<StatusBadge meta={verdictChip} />
		{/if}
		{#if deployment.environment}
			<Badge>{deployment.environment.name}</Badge>
		{/if}
		{#each debugChips as chip (chip.label)}
			<StatusBadge meta={chip} />
		{/each}
	</div>
{/snippet}

{#snippet actions()}
	<div class="dh-actions">
		{#if setup && canEdit}<div class="dh-setup">{@render setup()}</div>{/if}
		{#if !canEdit}
			{#if canStop && !stopped}
				<Button variant="secondary" icon={Square} loading={stopping} onclick={onStop}>Stop</Button>
			{/if}
		{:else if stopped}
			<Button variant="primary" onclick={onStart} disabled={starting || _isBuilding}>
				{#if starting}<Icon icon={Loader2} text="body" class="animate-spin" />{:else}<Icon
						icon={Play}
						text="body"
					/>{/if}
				<span>{pendingPush ? 'Build and start' : 'Start'}</span>
			</Button>
		{:else}
			<Button
				variant="secondary"
				onclick={onRestart}
				disabled={restarting || stopping}
				onmouseenter={() => onTriggerActionAnim('restart')}
			>
				{#if restarting}<Icon icon={Loader2} text="body" class="animate-spin" />{:else}<Icon
						icon={Play}
						text="body"
					/>{/if}
				<span>Restart</span>
			</Button>
			{#if repoUrl}
				<Button
					variant="primary"
					onclick={onRebuild}
					disabled={rebuilding || _isBuilding}
					onmouseenter={() => onTriggerActionAnim('redeploy')}
				>
					{#if rebuilding}<Icon icon={Loader2} text="body" class="animate-spin" />{:else}<Icon
							icon={RefreshCw}
							text="body"
						/>{/if}
					<span>Redeploy</span>
				</Button>
			{/if}
		{/if}
		{#if canEdit}
			<Menu placement="bottom-end">
				{#snippet trigger(props)}
					<Button {...props} variant="ghost" icon={Ellipsis} label="More actions" />
				{/snippet}
				{#if stopped && repoUrl}
					<MenuItem icon={RefreshCw} disabled={rebuilding || _isBuilding} onclick={onRebuild}
						>Deploy and start</MenuItem
					>
				{/if}
				{#if !stopped}
					<MenuItem icon={Square} disabled={stopping || restarting} onclick={onStop}>Stop</MenuItem>
				{/if}
				{#if onRename}
					<MenuItem icon={Pencil} onclick={onRename}>Rename</MenuItem>
				{/if}
				{#if onMove}
					<MenuItem icon={FolderInput} onclick={onMove}>Move to project</MenuItem>
				{/if}
				{#if onChangePicture}
					<MenuItem icon={ImagePlus} disabled={uploadingPicture} onclick={onChangePicture}>
						{uploadingPicture
							? 'Uploading picture…'
							: deployment.icon
								? 'Change app picture'
								: 'Add app picture'}
					</MenuItem>
				{/if}
				<MenuSeparator />
				<MenuItem icon={Trash2} danger disabled={deleting} onclick={onShowDeleteModal}>
					Delete app
				</MenuItem>
			</Menu>
		{/if}
	</div>
{/snippet}

{#snippet domain()}
	{#if primaryDomain}
		<span class="dh-address">
			<a
				class="dh-domain"
				data-lift="text"
				href={ingressUrl(primaryDomain)}
				target="_blank"
				rel="noopener noreferrer"
			>
				<Icon icon={Globe} text="footnote" />
				<span class="dh-domain-host" {@attach tip(() => primaryDomain.host)}
					>{primaryDomain.host}</span
				>
			</a>
			{#if extraDomains}
				<Menu placement="bottom-start">
					{#snippet trigger(props)}
						<button
							{...props}
							type="button"
							class="dh-more-domains"
							aria-label="{extraDomains} more {extraDomains === 1 ? 'domain' : 'domains'}"
							>+{extraDomains}</button
						>
					{/snippet}
					{#each (deployment.ingresses ?? []).slice(1) as ingress (ingress.host + ingress.path)}
						<MenuItem
							icon={Globe}
							href={ingressUrl(ingress)}
							target="_blank"
							rel="noopener noreferrer">{ingress.host}</MenuItem
						>
					{/each}
				</Menu>
			{/if}
		</span>
	{/if}
{/snippet}

{#snippet facts()}
	<div class="dh-facts">
		{@render domain()}
		{#if repoLabel || _commitLead}
			<Tooltip text={sourceTitle} delay={200}>
				<a
					class="dh-source"
					data-lift="text"
					href={commitUrl ?? deployment.githubRepo?.replace(/\.git$/, '') ?? undefined}
					target="_blank"
					rel="noopener noreferrer"
				>
					{#if repoLabel}<Icon icon={GithubMark} text="footnote" />{/if}
					{#if _activeBuild?.branch || branch}
						<span class="dh-mono dh-branch">{_activeBuild?.branch || branch}</span>
					{/if}
					{#if shortSha}
						<Icon icon={GitCommitHorizontal} text="footnote" />
						<span class="dh-mono">{shortSha}</span>
					{:else if _commitLead && !repoLabel}
						<span class="dh-mono dh-image" {@attach tip(() => _commitLead)}>{_commitLead}</span>
					{/if}
				</a>
			</Tooltip>
		{/if}
		{#if when}<span class="dh-when">{when}</span>{/if}
		{#if _buildFailed && (deployment.buildLogs || deployment.buildError)}
			<Button variant="ghost" size="sm" onclick={onViewBuildLogs}>View deployment logs</Button>
		{/if}
	</div>
{/snippet}

<div class="dh-lead">
	{#if crumbs}{@render crumbs()}{/if}
	<section
		class="dh-card"
		data-surface="card"
		{@attach !sample && motionStagger({ index: 0, from: { y: 14 } })}
	>
		<div class="dh-top">
			{@render identity()}
			{@render actions()}
		</div>
		<div class="dh-body" {@attach springCollapse(() => headerCollapsed)}>
			<div class="dh-body-inner">{@render facts()}</div>
		</div>
	</section>
</div>

<style>
	.dh-lead {
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		min-width: 0;
	}
	.dh-card {
		min-width: 0;
		padding: var(--space-4) var(--inset-card);
		border-radius: calc(var(--section-r, var(--radius-card)) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
	}
	.dh-body-inner {
		padding-top: var(--space-2);
	}
	.dh-address {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
		min-width: 0;
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
	}
	.dh-facts {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--gap-related) var(--gap-group);
		min-width: 0;
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
	}
	.dh-domain,
	.dh-source {
		display: inline-flex;
		align-items: center;
		min-height: var(--lh-callout);
		gap: var(--gap-related);
		min-width: 0;
		max-width: 100%;
		text-decoration: none;
	}
	.dh-domain {
		color: var(--text-default);
		font-weight: var(--weight-medium);
	}
	.dh-domain :global(svg),
	.dh-source :global(svg) {
		flex-shrink: 0;
		color: var(--text-faint);
	}
	@media (hover: hover) and (pointer: fine) {
		.dh-domain:hover .dh-domain-host {
			text-decoration: underline;
			text-underline-offset: 0.2em;
		}
	}
	.dh-domain-host {
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-box: trim-both cap alphabetic;
	}
	.dh-more-domains {
		padding: 2px var(--space-2);
		margin-block: -2px;
		margin-left: calc(var(--space-1) * -1);
		border: none;
		border-radius: var(--radius-pill);
		background: none;
		color: var(--text-muted);
		font: inherit;
		font-variation-settings: 'ROND' var(--rond);
		font-weight: var(--weight-regular);
		cursor: pointer;
		transition: background-color var(--fade-in) var(--curve-out);
	}
	.dh-more-domains:is(:focus-visible, [aria-expanded='true']) {
		background: var(--bg-hover);
		color: var(--text-default);
	}
	@media (hover: hover) and (pointer: fine) {
		.dh-more-domains:hover {
			background: var(--bg-hover);
			color: var(--text-default);
		}
	}
	.dh-source {
		color: var(--text-muted);
	}
	@media (hover: hover) and (pointer: fine) {
		.dh-source:hover {
			color: var(--text-default);
		}
	}
	.dh-mono {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-footnote);
		text-box: trim-both cap alphabetic;
	}
	.dh-source .dh-mono + :global(svg) {
		margin-left: var(--space-2);
	}
	.dh-branch,
	.dh-image {
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.dh-image {
		max-width: 18rem;
	}
	.dh-when {
		color: var(--text-faint);
	}
	.dh-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--gap-row) var(--gap-card);
		flex-wrap: wrap;
		min-width: 0;
	}
	.dh-identity {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
		flex-wrap: wrap;
		min-width: 0;
		flex: 1 1 auto;
	}
	.dh-name {
		font-size: var(--text-title-1);
		line-height: var(--lh-title-1);
		letter-spacing: var(--track-title);
		font-weight: var(--weight-semibold);
		color: var(--text-default);
		margin: 0;
		min-width: 0;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.dh-actions {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		flex-shrink: 0;
	}
	.dh-setup:not(:has(*)) {
		display: none;
	}
	.dh-body {
		min-width: 0;
		overflow: hidden;
	}
	@media (max-width: 640px) {
		.dh-actions {
			width: 100%;
			flex-wrap: wrap;
			justify-content: flex-start;
		}
		.dh-setup {
			order: 1;
		}
	}
	.dh-verdict {
		display: inline-flex;
		border-radius: var(--radius-pill);
		color: inherit;
		text-decoration: none;
		--motion-also: opacity var(--fade-in) var(--curve-out);
	}
	@media (hover: hover) and (pointer: fine) {
		.dh-verdict:hover {
			opacity: 0.8;
		}
	}
	.dh-held-chip {
		display: inline-flex;
		align-items: center;
		height: 1.375rem;
		padding: 0 var(--control-pad-sm);
		border-radius: var(--radius-pill);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		font-weight: var(--weight-semibold);
		color: var(--text-muted);
		background: color-mix(in srgb, var(--ink) 6%, transparent);
		cursor: default;
	}
</style>
