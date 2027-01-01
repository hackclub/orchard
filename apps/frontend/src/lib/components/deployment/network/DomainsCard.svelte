<script lang="ts">
	import {
		ArrowRightLeft,
		ArrowUpRight,
		Copy,
		CornerUpRight,
		Ellipsis,
		Globe,
		PenLine,
		Plus,
		Server,
		Shield,
		ShieldCheck,
		Trash2
	} from '@lucide/svelte';
	import {
		Badge,
		Button,
		EmptyState,
		Menu,
		MenuItem,
		MenuSeparator,
		StatusDot,
		Tooltip,
		edgeHealthStatus,
		statusMeta,
		Widget,
		List,
		ListRow,
		ToneTile,
		Icon
	} from '@orchardlabs/ui';
	import { edgeSwitchStatus } from '$lib/components/ui';
	import { formatRelativeTime } from '$lib/utils/format';
	import EdgeMenuItems from '../edge/EdgeMenuItems.svelte';
	import EdgeProviderPicker from '../edge/EdgeProviderPicker.svelte';
	import type { EdgeDomain } from '../edge/edge-api';
	import { domainHealth } from '../edge/edge-health';
	import { switchNeedsYou, switchingTo } from '../edge/edge-switch';
	import type { EdgeNetwork } from '../edge/edge-network.svelte';
	import { ingressUrl } from '$lib/ingress-url';
	import { toasts } from '$lib/stores';
	import { PROTECTION_LABELS, certificateMeta, protectionOf, redirectLabel } from './network';

	let {
		domains,
		appDomain,
		portOf,
		canAdd,
		canProtect,
		canEditRedirect,
		deletingIngressId,
		sharedWith,
		edge = null,
		onAdd,
		onProtection,
		onRedirect,
		onDns,
		onMove = undefined,
		onRemove
	}: {
		domains: any[];
		appDomain: string;
		portOf: (ingress: any) => number | null;
		canAdd: boolean;
		canProtect: boolean;
		canEditRedirect: boolean;
		deletingIngressId: string | null;
		sharedWith: (ingress: any) => string | null;
		edge?: EdgeNetwork | null;
		onAdd: () => void;
		onProtection: (ingress: any) => void;
		onRedirect: (ingress: any) => void;
		onDns: (ingress: any) => void;
		onMove?: (ingress: any) => void;
		onRemove: (ingress: any) => void;
	} = $props();

	const live = statusMeta('success', 'Live');

	const edgeDomains = $derived(
		new Map<string, EdgeDomain>((edge?.data?.domains ?? []).map((d) => [d.ingressId, d]))
	);

	function edgeTip(d: EdgeDomain, detail: string | null) {
		const at = d.probe?.at ?? d.checkedAt;
		return [detail, at ? `Checked ${formatRelativeTime(new Date(at))}` : null]
			.filter((p): p is string => !!p)
			.map((p) => p.replace(/\.$/, ''))
			.join('. ');
	}

	function isCustom(ingress: any) {
		return !appDomain || !String(ingress.host).endsWith(`.${appDomain}`);
	}

	function title(ingress: any) {
		return `${ingress.host}${ingress.path && ingress.path !== '/' ? ingress.path : ''}`;
	}

	async function copy(text: string) {
		await navigator.clipboard.writeText(text);
		toasts.add({ title: 'Copied', description: text, color: 'success' });
	}
</script>

<Widget title="Domains">
	{#snippet meta()}
		{#if canAdd}
			<Button variant="ghost" size="sm" icon={Plus} onclick={onAdd}>Add domain</Button>
		{/if}
	{/snippet}

	{#if domains.length === 0}
		<EmptyState size="sm" title="No domains yet">
			{#snippet icon()}<Globe />{/snippet}
		</EmptyState>
	{:else}
		<List inset={false} label="Domains">
			{#each domains as ingress (ingress.id)}
				{@const status = ingress.redirectTarget ? null : (certificateMeta(ingress) ?? live)}
				{@const port = portOf(ingress)}
				{@const shared = sharedWith(ingress)}
				{@const protection = protectionOf(ingress)}
				{@const d = edgeDomains.get(ingress.id) ?? null}
				{@const health = d ? domainHealth(d) : null}
				<ListRow flush pinned presence title={title(ingress)}>
					{#snippet titleSuffix()}
						{#if d?.rulesPaused}<Badge tone="warning">Rules paused</Badge>{/if}
					{/snippet}
					{#snippet leading()}
						{#if ingress.redirectTarget}
							<ToneTile tone="neutral" solid size={32}><Icon icon={CornerUpRight} /></ToneTile>
						{:else}
							<ToneTile tone="info" solid size={32}><Icon icon={Globe} /></ToneTile>
						{/if}
					{/snippet}
					{#snippet subtitle()}
						<span class="sub">
							{#if ingress.redirectTarget}
								<span>Redirects to {redirectLabel(ingress)}</span>
							{:else if status}
								<StatusDot meta={status} /><span>{status.label}</span>
							{/if}
							{#if port}
								<span class="sep">·</span>
								<span class="to"><Icon icon={Server} text="micro" />Port {port}</span>
							{/if}
							{#if shared}<span class="sep">·</span><span>{shared}</span>{/if}
							{#if d?.move}
								<span class="sep">·</span>
								<StatusDot meta={edgeSwitchStatus(d.move.phase, switchNeedsYou(d.move))} /><span
									>{switchingTo(d.provider)}</span
								>
							{:else if d && health && health.state !== 'direct' && health.state !== 'ok'}
								{@const meta = edgeHealthStatus(health.state)}
								<span class="sep">·</span>
								<Tooltip text={edgeTip(d, health.detail) || meta.label} placement="bottom">
									<span class="edge"><StatusDot {meta} /><span>{meta.label}</span></span>
								</Tooltip>
							{/if}
						</span>
					{/snippet}
					{#snippet actions()}
						<span class="acts" data-edge-actions={ingress.id}>
							{#if d?.move && edge}
								<Button variant="secondary" size="sm" onclick={() => edge?.showSwitch(d)}
									>{switchNeedsYou(d.move) ? 'Finish switch' : 'View switch'}</Button
								>
							{:else if d && edge}
								<EdgeProviderPicker
									domain={d}
									provider={edge.providerOf(d)}
									disabled={edge.busyId === d.ingressId}
									onchoose={(next) => edge.choose(d, next)}
								/>
							{/if}
							{#if !ingress.redirectTarget && canProtect}
								{#if protection === 'none'}
									<Button
										variant="secondary"
										size="sm"
										icon={Shield}
										onclick={() => onProtection(ingress)}>Add protection</Button
									>
								{:else}
									<button
										type="button"
										class="guard"
										data-lift="control"
										onclick={() => onProtection(ingress)}
									>
										<Badge tone="success"
											><Icon icon={ShieldCheck} text="micro" weight="medium" />{PROTECTION_LABELS[
												protection
											]}</Badge
										>
									</button>
								{/if}
							{/if}
							<span class="pair">
								<Button
									variant="ghost"
									size="sm"
									icon={ArrowUpRight}
									label="Open {ingress.host}"
									href={ingressUrl(ingress)}
									target="_blank"
									rel="noopener noreferrer"
								/>
								<Menu placement="bottom-end">
									{#snippet trigger(props)}
										<Button
											{...props}
											variant="ghost"
											size="sm"
											icon={Ellipsis}
											label="{ingress.host} actions"
											loading={deletingIngressId === ingress.id ||
												(!!d && (edge?.busyId === d.ingressId || edge?.checkingId === d.ingressId))}
										/>
									{/snippet}
									<MenuItem icon={Copy} onclick={() => copy(ingressUrl(ingress))}
										>Copy link</MenuItem
									>
									{#if ingress.redirectTarget && canEditRedirect}
										<MenuItem icon={PenLine} onclick={() => onRedirect(ingress)}
											>Edit redirect…</MenuItem
										>
									{/if}
									{#if isCustom(ingress)}
										<MenuItem icon={Globe} onclick={() => onDns(ingress)}>DNS setup…</MenuItem>
									{/if}
									{#if !ingress.redirectTarget && onMove}
										<MenuItem icon={ArrowRightLeft} onclick={() => onMove(ingress)}
											>Move to another app…</MenuItem
										>
									{/if}
									{#if d && edge}
										<MenuSeparator />
										<EdgeMenuItems domain={d} {edge} />
									{/if}
									<MenuSeparator />
									<MenuItem icon={Trash2} danger onclick={() => onRemove(ingress)}
										>Remove domain</MenuItem
									>
								</Menu>
							</span>
						</span>
					{/snippet}
				</ListRow>
			{/each}
		</List>
	{/if}
</Widget>

<style>
	.sub {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
		min-width: 0;
	}
	.sep {
		color: var(--text-faint);
	}
	.to {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		min-width: 0;
		align-items: center;
		gap: var(--space-1);
	}
	.pair {
		display: inline-flex;
		gap: var(--space-1);
		margin-right: calc(var(--space-2) * -1);
	}
	.edge {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
		pointer-events: auto;
	}
	.guard {
		display: inline-flex;
		margin-right: var(--space-1);
		padding: 0;
		border: none;
		border-radius: var(--radius-pill);
		background: none;
		cursor: pointer;
	}
</style>
