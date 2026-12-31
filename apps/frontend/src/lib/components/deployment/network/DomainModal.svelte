<script lang="ts">
	import { Stack } from '$lib/components/ui';
	import Reveal from '$lib/components/Reveal.svelte';
	import { swap } from '$lib/utils/transitions';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { tick, untrack } from 'svelte';
	import { Globe, Link, Shuffle } from '@lucide/svelte';
	import {
		Alert,
		Badge,
		Button,
		Dialog,
		Dropdown,
		Field,
		Input,
		SegmentedControl,
		ToggleRow,
		Disclosure,
		FieldGrid,
		Swap
	} from '@orchardlabs/ui';
	import { ModalIntro } from '$lib/components/ui';
	import DnsSetup from './DnsSetup.svelte';
	import { REDIRECT_STATUS_OPTIONS, type DnsCheck } from './network';

	type ProjectRoute = {
		host: string;
		path?: string;
		deploymentId?: string | null;
		deploymentName?: string;
	};

	let {
		open = $bindable(false),
		host = $bindable(),
		path = $bindable(),
		tls = $bindable(),
		serviceKey = $bindable(),
		routing = $bindable(),
		redirectTarget = $bindable(),
		redirectStatus = $bindable(),
		advanced = $bindable(),
		deploymentId,
		projectRoutes,
		appDomain,
		creating,
		error,
		serviceOptions,
		normalizedHost,
		normalizedPath,
		onCreate,
		onReset,
		onGenerate,
		onCheckDns = undefined
	}: {
		open: boolean;
		host: string;
		path: string;
		tls: boolean;
		serviceKey: string;
		routing: 'service' | 'redirect';
		redirectTarget: string;
		redirectStatus: string;
		advanced: boolean;
		deploymentId: string;
		projectRoutes: ProjectRoute[];
		appDomain: string;
		creating: boolean;
		error: string | null;
		serviceOptions: Array<{ key: string; label: string; serviceName: string; port: number }>;
		normalizedHost: string;
		normalizedPath: string;
		onCreate: () => Promise<boolean>;
		onReset: () => void;
		onGenerate: () => void;
		onCheckDns?: (domain: string) => Promise<DnsCheck>;
	} = $props();

	const uid = $props.id();

	let step = $state<'address' | 'dns'>('address');
	let created = $state('');
	let wasOpen = false;

	$effect(() => {
		const isOpen = open;
		if (isOpen && !wasOpen) {
			step = 'address';
			created = '';
			if (appDomain && !host) onGenerate();
		}
		wasOpen = isOpen;
	});

	const onAppDomain = $derived(!!appDomain && normalizedHost.endsWith(`.${appDomain}`));
	const address = $derived(host + (path && path !== '/' ? path : ''));
	const portLabel = $derived(serviceOptions.find((o) => o.key === serviceKey)?.label ?? '');
	const portOptions = $derived(serviceOptions.map((o) => ({ value: o.key, label: o.label })));
	const choosePort = $derived(routing === 'service' && serviceOptions.length > 1);
	const needsPort = $derived(routing === 'service' && serviceOptions.length === 0);

	const sharedRoutes = $derived(
		normalizedHost
			? projectRoutes
					.filter((r) => r.host === normalizedHost)
					.map((r) => ({
						path: r.path || '/',
						name: r.deploymentId === deploymentId ? 'This app' : (r.deploymentName ?? 'Another app')
					}))
					.sort((a, b) => a.path.localeCompare(b.path))
			: []
	);
	const taken = $derived(
		routing === 'redirect'
			? sharedRoutes.length > 0
			: sharedRoutes.some((r) => r.path === normalizedPath)
	);
	const routeMap = $derived(
		sharedRoutes.length > 0 && routing === 'service' && !taken
			? [...sharedRoutes, { path: normalizedPath, name: 'This app', fresh: true }].sort((a, b) =>
					a.path.localeCompare(b.path)
				)
			: sharedRoutes.map((r) => ({ ...r, fresh: false }))
	);
	const advancedNote = $derived([tls ? '' : 'HTTP only'].filter(Boolean).join(' · ') || undefined);
	const canCreate = $derived(
		!creating &&
			!!normalizedHost &&
			(routing === 'service' ? !!serviceKey : !!redirectTarget.trim()) &&
			!taken
	);

	let draft = $state('');

	function parse(value: string) {
		const clean = value.trim().replace(/^[a-z]+:\/\//i, '');
		const slash = clean.indexOf('/');
		return {
			host: (slash === -1 ? clean : clean.slice(0, slash)).toLowerCase(),
			path: slash === -1 ? '/' : clean.slice(slash) || '/'
		};
	}

	$effect(() => {
		const next = { host, path: path || '/' };
		untrack(() => {
			const current = parse(draft);
			if (current.host !== next.host || current.path !== next.path) draft = address;
		});
	});

	function setAddress(value: string) {
		draft = value;
		const next = parse(value);
		host = next.host;
		path = next.path;
		if (appDomain && next.host.endsWith(`.${appDomain}`)) tls = true;
	}

	function routeLabel(route: { name: string; fresh: boolean; path: string }) {
		if (route.fresh) return 'This app';
		if (taken && route.path === normalizedPath)
			return `Taken by ${route.name === 'This app' ? 'this app' : route.name}`;
		return route.name;
	}

	function close() {
		open = false;
		onReset();
	}

	async function submit() {
		if (!canCreate) return;
		const target = normalizedHost;
		const custom = !onAppDomain && routing === 'service';
		const ok = await onCreate();
		if (!ok) return;
		if (custom) {
			created = target;
			step = 'dns';
		} else {
			close();
		}
	}

	function focusOnOpen(el: HTMLInputElement) {
		void tick().then(() => {
			el.focus();
			el.select();
		});
	}

	const moves = rowMotion();
</script>

<Dialog bind:open size="md" closable={false} dismissable labelledby="{uid}-title" onclose={onReset}>
	<Swap key={step}>
		{#if step === 'dns'}
			<div in:swap class="form">
				<ModalIntro
					id="{uid}-title"
					icon={Globe}
					tone="info"
					solid
					title="Set up DNS"
					description={created}
				/>
				<DnsSetup host={created} watch {onCheckDns} />
			</div>
		{:else}
			<form
				class="form"
				onsubmit={(e) => {
					e.preventDefault();
					submit();
				}}
			>
				<ModalIntro id="{uid}-title" icon={Globe} tone="info" solid title="Add a domain" />

				<div class="address">
					<Input
						id="{uid}-host"
						aria-label="Domain"
						placeholder="app.example.com"
						size="lg"
						icon={Link}
						autocomplete="off"
						spellcheck={false}
						bind:value={() => draft, setAddress}
						{@attach focusOnOpen}
					/>
					{#if appDomain}
						<Button
							variant="secondary"
							icon={Shuffle}
							label="Suggest a name on {appDomain}"
							onclick={onGenerate}
						/>
					{/if}
				</div>

				{#if routeMap.length > 0}
					<Reveal>
						<div class="routes" aria-label="Paths on {normalizedHost}" {@attach moves.reflow}>
							{#each routeMap as route (route.path + route.name)}
								<div
									in:moves.arrive
									out:moves.depart
									class="route"
									class:route--fresh={route.fresh}
									class:route--taken={taken && route.path === normalizedPath}
								>
									<span class="route-path">{route.path}</span>
									<span class="route-app"
										>{routeLabel(route)}{#if route.fresh}<Badge>New</Badge>{/if}</span
									>
								</div>
							{/each}
						</div>
					</Reveal>
				{/if}

				<SegmentedControl
					label="What the domain does"
					grow
					value={routing}
					onchange={(next) => (routing = next === 'redirect' ? 'redirect' : 'service')}
					options={[
						{ value: 'service', label: 'Point to this app' },
						{ value: 'redirect', label: 'Redirect' }
					]}
				/>

				{#if choosePort}
					<Field label="Port">
						<Dropdown bind:value={serviceKey} options={portOptions} ariaLabel="Port" />
					</Field>
				{/if}

				{#if routing === 'redirect'}
					<FieldGrid>
						<Field label="Redirect to" for="{uid}-target">
							<Input
								id="{uid}-target"
								placeholder="example.com"
								autocomplete="off"
								spellcheck={false}
								bind:value={redirectTarget}
							/>
						</Field>
						<Field label="Status">
							<Dropdown
								bind:value={redirectStatus}
								options={REDIRECT_STATUS_OPTIONS}
								ariaLabel="Redirect status"
							/>
						</Field>
					</FieldGrid>
				{/if}

				<Disclosure title="Advanced" note={advancedNote} bind:open={advanced}>
					<ToggleRow label="HTTPS" bind:checked={tls} disabled={onAppDomain} />
				</Disclosure>

				{#if needsPort}
					<Alert tone="info">Add a port first so the domain has somewhere to send traffic.</Alert>
				{:else if taken && routing === 'redirect'}
					<Alert tone="error"
						>{normalizedHost} already serves apps. Remove them to redirect it.</Alert
					>
				{/if}

				{#if error?.startsWith('Prove you own') && normalizedHost}
					<Reveal>
						<Stack gap="md">
							<Alert tone="warning"
								>Add these records to prove you own {normalizedHost}, then add the domain again.</Alert
							>
							<DnsSetup host={normalizedHost} {onCheckDns} />
						</Stack>
					</Reveal>
				{:else if error}
					<Reveal>
						<Alert tone="error">{error}</Alert>
					</Reveal>
				{/if}
			</form>
		{/if}
	</Swap>
	{#snippet footer()}
		{#if step === 'dns'}
			<Button variant="primary" onclick={close}>Done</Button>
		{:else}
			<Button variant="ghost" disabled={creating} onclick={close}>Cancel</Button>
			<Button variant="primary" loading={creating} disabled={!canCreate} onclick={submit}
				>Add domain</Button
			>
		{/if}
	{/snippet}
</Dialog>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--gap-group);
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}
	.address {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
	}
	.address > :global(.wrap) {
		flex: 1;
	}
	.routes {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		column-gap: var(--gap-group);
		margin-top: calc(var(--space-3) * -1);
		padding: var(--space-1) 0;
	}
	.route {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		align-items: baseline;
		padding-block: var(--space-1);
		color: var(--text-muted);
		font-size: var(--text-callout);
	}
	.route:not(:first-child) {
		box-shadow: inset 0 1px 0 var(--border-default);
	}
	.route-path {
		color: var(--text-default);
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-footnote);
	}
	.route-app {
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.route-app {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
	}
	.route--fresh .route-path,
	.route--fresh .route-app {
		color: var(--text-default);
		font-weight: var(--weight-medium);
	}
	.route--taken .route-path,
	.route--taken .route-app {
		color: var(--status-error);
	}
</style>
