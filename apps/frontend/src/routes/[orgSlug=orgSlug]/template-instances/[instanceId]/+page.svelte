<script lang="ts">
	import {
		Button,
		EmptyState,
		Menu,
		MenuItem,
		MenuSeparator,
		Card,
		Skeleton,
		StatusBadge,
		resourceStatus,
		List,
		ListRow,
		AvatarEdit,
		SettingRow,
		SettingsList,
		ResourceHeader,
		Breadcrumbs,
		IconTile,
		RelativeTime,
		ActionRow,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onDestroy, onMount } from 'svelte';
	import { apiFetch, toasts, selectedOrganization, subscribeOrgEvents } from '$lib/stores';
	import {
		ArrowUpRight,
		Copy,
		Ellipsis,
		LayoutTemplate,
		Lock,
		Pencil,
		Trash2
	} from '@lucide/svelte';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import RenameModal from '$lib/components/RenameModal.svelte';
	import EntityRow from '$lib/components/patterns/EntityRow.svelte';
	import ResourceTile from '$lib/components/patterns/ResourceTile.svelte';
	import { IMG_ICONS, favUrl, knownIcon } from '$lib/components/org-dashboard/helpers.svelte';

	interface ParameterDef {
		name: string;
		displayName: string;
		type: 'string' | 'number' | 'boolean' | 'select' | 'secret';
		options?: { label: string; value: string }[];
	}

	interface InstanceIngress {
		id: string;
		name: string;
		host: string;
		path: string;
		url?: string;
		deploymentId?: string | null;
	}

	interface TemplateInstance {
		id: string;
		name: string;
		status: string;
		projectId: string;
		parameters: Record<string, unknown> | null;
		parameterDefs?: ParameterDef[];
		createdAt: string;
		project?: { id: string; name: string; slug: string } | null;
		template: {
			id: string;
			name: string;
			displayName: string;
			icon?: string | null;
			category?: string;
		};
		deployments: {
			id: string;
			name: string;
			displayName?: string | null;
			status: string;
			buildStatus?: string;
			icon?: string | null;
			image?: string;
		}[];
		databases: { id: string; name: string; status: string; dbName: string }[];
		ingresses: InstanceIngress[];
	}

	type ParamRow = { key: string; label: string; value: string | null; mono: boolean };

	const SAMPLE: TemplateInstance = {
		id: 'sample',
		name: 'sample-template',
		status: 'running',
		projectId: 'sample',
		parameters: { name: 'sample', size: 'small', region: 'default' },
		createdAt: new Date(Date.now() - 86_400_000).toISOString(),
		project: { id: 'sample', name: 'Project', slug: 'sample' },
		template: { id: 'sample', name: 'sample', displayName: 'Sample' },
		deployments: [
			{ id: 'sample', name: 'sample-app', status: 'running', image: 'example/sample:latest' }
		],
		databases: [{ id: 'sample', name: 'sample-db', status: 'ready', dbName: 'sample' }],
		ingresses: [
			{
				id: 'sample',
				name: 'sample',
				host: 'sample.example.com',
				path: '/',
				url: 'https://sample.example.com',
				deploymentId: null
			}
		]
	};

	let instance = $state<TemplateInstance | null>(null);
	let loadError = $state<string | null>(null);
	let deleting = $state(false);
	let deleteOpen = $state(false);
	let renameOpen = $state(false);
	let renaming = $state(false);
	let iconFailed = $state(false);

	const orgSlug = $derived($page.params.orgSlug);
	const instanceId = $derived($page.params.instanceId);

	const shown = $derived(instance ?? SAMPLE);
	const projectHref = $derived(shown.project ? `/${orgSlug}/projects/${shown.project.slug}` : null);
	const visitUrl = $derived(shown.ingresses.find((i) => i.url)?.url ?? null);
	const appName = $derived(new Map(shown.deployments.map((d) => [d.id, d.displayName || d.name])));

	const params = $derived.by((): ParamRow[] => {
		if (!shown.parameters) return [];
		const values = shown.parameters;
		const defs = new Map((shown.parameterDefs ?? []).map((d) => [d.name, d]));
		const order = [
			...(shown.parameterDefs ?? []).map((d) => d.name).filter((k) => k in values),
			...Object.keys(values).filter((k) => !defs.has(k))
		];
		return order.map((key) => {
			const def = defs.get(key);
			const raw = values[key];
			const hidden = def?.type === 'secret' || raw === null || raw === undefined;
			return {
				key,
				label: def?.displayName || humanize(key),
				value: hidden ? null : display(raw, def),
				mono: !hidden && def?.type !== 'boolean' && def?.type !== 'select'
			};
		});
	});

	function humanize(key: string) {
		const words = key
			.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
			.replace(/[_\-.]+/g, ' ')
			.trim()
			.toLowerCase();
		return words.charAt(0).toUpperCase() + words.slice(1);
	}

	function display(raw: unknown, def: ParameterDef | undefined) {
		if (typeof raw === 'boolean') return raw ? 'On' : 'Off';
		const text = typeof raw === 'object' ? JSON.stringify(raw) : String(raw);
		if (def?.type === 'select') return def.options?.find((o) => o.value === text)?.label ?? text;
		return text;
	}

	function depIcon(d: TemplateInstance['deployments'][number]) {
		if (d.icon) return d.icon;
		const known = knownIcon(d.image);
		if (known) return known;
		const host = shown.ingresses.find((i) => i.deploymentId === d.id)?.host;
		return host ? favUrl(host.split('/')[0]) : null;
	}

	function address(ing: InstanceIngress) {
		return `${ing.host}${ing.path && ing.path !== '/' ? ing.path : ''}`;
	}

	function plural(n: number, one: string, many: string) {
		return `${n} ${n === 1 ? one : many}`;
	}

	const contents = $derived.by(() => {
		const parts = [
			shown.deployments.length && plural(shown.deployments.length, 'app', 'apps'),
			shown.databases.length && plural(shown.databases.length, 'database', 'databases'),
			shown.ingresses.length && plural(shown.ingresses.length, 'domain', 'domains')
		].filter(Boolean) as string[];
		if (parts.length < 2) return parts[0] ?? '';
		return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
	});

	const resourceTotal = $derived(
		shown.deployments.length + shown.databases.length + shown.ingresses.length
	);

	async function failure(response: Response, fallback: string) {
		const data = await response.json().catch(() => ({}));
		return new Error(data.message || fallback);
	}

	async function fetchInstance() {
		try {
			const response = await apiFetch(`/apiv1/template-instances/${instanceId}`);
			if (!response.ok) throw await failure(response, 'Template not found');
			instance = await response.json();
			loadError = null;
		} catch (e) {
			if (!instance) loadError = e instanceof Error ? e.message : 'Template not found';
		}
	}

	async function rename(name: string) {
		renaming = true;
		try {
			const response = await apiFetch(`/apiv1/template-instances/${instanceId}/name`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name })
			});
			if (!response.ok) throw await failure(response, 'Rename failed');
			instance = await response.json();
			renameOpen = false;
			toasts.add({ title: 'Renamed', color: 'success' });
		} catch (e) {
			toasts.add({
				title: 'Rename failed',
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			renaming = false;
		}
	}

	async function remove() {
		if (!instance) return;
		deleting = true;
		try {
			const response = await apiFetch(`/apiv1/template-instances/${instanceId}`, {
				method: 'DELETE'
			});
			if (!response.ok) throw await failure(response, 'Delete failed');
			toasts.add({ title: `${instance.name} deleted`, color: 'success' });
			if (projectHref) goto(projectHref);
			else history.back();
		} catch (e) {
			toasts.add({
				title: 'Delete failed',
				description: e instanceof Error ? e.message : undefined,
				color: 'error'
			});
		} finally {
			deleting = false;
		}
	}

	async function copy(text: string) {
		await navigator.clipboard.writeText(text);
		toasts.add({ title: 'Copied', description: text, color: 'success' });
	}

	let unsub: (() => void) | null = null;
	let subscribedOrgId: string | null = null;
	let refreshTimer: ReturnType<typeof setTimeout> | null = null;
	let pollTimer: ReturnType<typeof setInterval> | null = null;

	$effect(() => {
		const id = $selectedOrganization?.id ?? null;
		if (!id || id === subscribedOrgId) return;
		subscribedOrgId = id;
		unsub?.();
		unsub = subscribeOrgEvents(id, (ev) => {
			if (
				ev.type !== 'deployment.changed' &&
				ev.type !== 'database.changed' &&
				ev.type !== 'project.changed'
			)
				return;
			if (instance && ev.projectId && ev.projectId !== instance.projectId) return;
			if (refreshTimer) return;
			refreshTimer = setTimeout(() => {
				refreshTimer = null;
				fetchInstance();
			}, 500);
		});
	});

	$effect(() => {
		const status = instance?.status?.toLowerCase();
		const inFlight = status === 'provisioning' || status === 'pending' || status === 'deploying';
		if (inFlight && !pollTimer) {
			pollTimer = setInterval(fetchInstance, 10_000);
		} else if (!inFlight && pollTimer) {
			clearInterval(pollTimer);
			pollTimer = null;
		}
	});

	onDestroy(() => {
		unsub?.();
		if (refreshTimer) clearTimeout(refreshTimer);
		if (pollTimer) clearInterval(pollTimer);
	});

	onMount(fetchInstance);
</script>

<svelte:head><title>{instance?.name ?? 'Template'}</title></svelte:head>

{#snippet crumbs(instance: TemplateInstance)}
	<Breadcrumbs
		crumbs={[
			{ label: 'Home', href: `/${orgSlug}` },
			...(instance.project && projectHref
				? [{ label: instance.project.name, href: `${projectHref}?tab=templates` }]
				: []),
			{ label: instance.name }
		]}
	/>
{/snippet}

{#snippet header(instance: TemplateInstance)}
	<ResourceHeader title={instance.name}>
		{#snippet leading()}
			<AvatarEdit
				label={instance.template.displayName}
				size={56}
				editable={false}
				onchange={() => {}}
			>
				<IconTile
					src={iconFailed ? null : (instance.template.icon ?? null)}
					alt=""
					tint="var(--bg-raised)"
					onerror={() => (iconFailed = true)}
				>
					{#snippet fallback()}<Icon icon={LayoutTemplate} box={56} class="glyph" />{/snippet}
				</IconTile>
			</AvatarEdit>
		{/snippet}
		{#snippet badges()}<StatusBadge meta={resourceStatus(instance.status)} />{/snippet}
		{#snippet actions()}
			{#if visitUrl}
				<Button
					variant="secondary"
					iconRight={ArrowUpRight}
					href={visitUrl}
					target="_blank"
					rel="noopener noreferrer">Visit</Button
				>
			{/if}
			<Menu placement="bottom-end">
				{#snippet trigger(props)}
					<Button {...props} variant="ghost" icon={Ellipsis} label="More actions" />
				{/snippet}
				<MenuItem icon={Pencil} onclick={() => (renameOpen = true)}>Rename</MenuItem>
				<MenuSeparator />
				<MenuItem icon={Trash2} danger disabled={deleting} onclick={() => (deleteOpen = true)}
					>Delete everything</MenuItem
				>
			</Menu>
		{/snippet}
		{#snippet facts()}
			<span class="fact"
				><Icon icon={LayoutTemplate} text="footnote" />{instance.template.displayName} template</span
			>
			{#if contents}<span>{contents}</span>{/if}
			<span>Deployed <RelativeTime date={instance.createdAt} /></span>
		{/snippet}
	</ResourceHeader>
{/snippet}

{#snippet body(instance: TemplateInstance)}
	<div class="ti-body">
		<div class="ti-main">
			{#if resourceTotal}
				<Card title="Resources">
					<List inset={false} label="Resources">
						{#each instance.deployments as dep (dep.id)}
							<EntityRow
								presence
								flush
								kind="deployment"
								name={dep.displayName || dep.name}
								status={resourceStatus(dep.status, dep.buildStatus)}
								image={depIcon(dep)}
								detail={dep.image}
								href="/{orgSlug}/deployments/{dep.id}"
							/>
						{/each}
						{#each instance.databases as db (db.id)}
							<EntityRow
								presence
								flush
								kind="database"
								name={db.name}
								status={resourceStatus(db.status)}
								image={IMG_ICONS.postgres}
								detail={db.dbName}
								href="/{orgSlug}/databases/{db.id}"
							/>
						{/each}
						{#each instance.ingresses as ing (ing.id)}
							{@const target = ing.deploymentId ? appName.get(ing.deploymentId) : undefined}
							<ListRow
								flush
								pinned
								title={address(ing)}
								subtitle={target ? `Goes to ${target}` : undefined}
							>
								{#snippet leading()}<ResourceTile kind="domain" />{/snippet}
								{#snippet actions()}
									{#if ing.url}
										<span class="acts">
											<Button
												variant="ghost"
												size="sm"
												icon={Copy}
												label="Copy link to {ing.host}"
												onclick={() => copy(ing.url!)}
											/>
											<Button
												variant="ghost"
												size="sm"
												icon={ArrowUpRight}
												label="Open {ing.host}"
												href={ing.url}
												target="_blank"
												rel="noopener noreferrer"
											/>
										</span>
									{/if}
								{/snippet}
							</ListRow>
						{/each}
					</List>
				</Card>
			{/if}

			<Card title="Danger zone" tone="danger">
				<SettingsList>
					<ActionRow label="Delete {instance.name}">
						<Button
							variant="danger"
							size="sm"
							loading={deleting}
							onclick={() => (deleteOpen = true)}>Delete everything</Button
						>
					</ActionRow>
				</SettingsList>
			</Card>
		</div>

		{#if params.length}
			<Card title="Parameters">
				<SettingsList label="Parameters">
					{#each params as p (p.key)}
						<SettingRow label={p.label}>
							{#if p.value === null}
								<span class="hidden-value"><Icon icon={Lock} text="footnote" />Hidden</span>
							{:else if p.value === ''}
								<span class="empty-value">Not set</span>
							{:else}
								<span class="value" class:value--mono={p.mono} {@attach tip(() => p.value)}
									>{p.value}</span
								>
							{/if}
						</SettingRow>
					{/each}
				</SettingsList>
			</Card>
		{/if}
	</div>
{/snippet}

<div class="ti-page page-measure">
	{#if instance}
		{@render crumbs(instance)}
		{@render header(instance)}
		{@render body(instance)}
	{:else if loadError}
		<EmptyState
			kind="error"
			title="Couldn't load this template"
			description={loadError}
			onretry={fetchInstance}
		/>
	{:else}
		<span class="sr-only" role="status">Loading template</span>
		<Skeleton>{@render crumbs(SAMPLE)}</Skeleton>
		<Skeleton>{@render header(SAMPLE)}</Skeleton>
		<Skeleton>{@render body(SAMPLE)}</Skeleton>
	{/if}
</div>

{#if instance}
	<ConfirmModal
		bind:open={deleteOpen}
		title="Delete {instance.name}?"
		description={contents
			? `Its ${contents} ${resourceTotal === 1 ? 'is' : 'are'} deleted with it. You can't undo this.`
			: "You can't undo this."}
		confirmLabel="Delete everything"
		confirmText={instance.name}
		onconfirm={remove}
		oncancel={() => {}}
	/>
	<RenameModal
		bind:open={renameOpen}
		title="Rename {instance.template.displayName}"
		value={instance.name}
		saving={renaming}
		onSave={rename}
	/>
{/if}

<style>
	.ti-page {
		--section-r: var(--radius-card);
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
		--page-w: var(--page-wide);
		padding: var(--space-6) var(--page-gutter);
	}
	.ti-body {
		display: grid;
		grid-template-columns: minmax(0, 1.618fr) minmax(21rem, 1fr);
		align-items: start;
		gap: var(--gap-card);
	}
	.ti-main {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
		min-width: 0;
	}
	@media (max-width: 64rem) {
		.ti-body {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.ti-page :global(.glyph) {
		color: var(--text-muted);
	}
	.fact {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
	}
	.acts {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
	}
	.value {
		display: block;
		max-width: 14rem;
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-default);
		font-size: var(--text-callout);
	}
	.value--mono {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-footnote);
	}
	.hidden-value {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
		color: var(--text-muted);
		font-size: var(--text-callout);
	}
	.empty-value {
		color: var(--text-faint);
		font-size: var(--text-callout);
	}
</style>
