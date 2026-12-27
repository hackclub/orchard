<script lang="ts">
	import {
		Plus,
		Ellipsis,
		ExternalLink,
		RotateCw,
		GitBranch,
		GitCommitHorizontal,
		Globe,
		Lock
	} from 'lucide-svelte';
	import Page from '$lib/components/ui/Page.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import { Card as Panel, Metric } from '@orchardlabs/ui';
	import Input from '$lib/components/ui/Input.svelte';
	import Field from '$lib/components/ui/Field.svelte';
	import Dropdown from '$lib/components/ui/Dropdown.svelte';
	import ToggleRow from '$lib/components/ui/ToggleRow.svelte';
	import SegmentedControl from '$lib/components/ui/SegmentedControl.svelte';
	import Tabs from '$lib/components/ui/Tabs.svelte';
	import List from '$lib/components/ui/List.svelte';
	import ListRow from '$lib/components/ui/ListRow.svelte';
	import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
	import StatusDot from '$lib/components/ui/StatusDot.svelte';
	import RelativeTime from '$lib/components/ui/RelativeTime.svelte';
	import CopyButton from '$lib/components/ui/CopyButton.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Menu from '$lib/components/ui/Menu.svelte';
	import MenuItem from '$lib/components/ui/MenuItem.svelte';
	import EntityRow from '$lib/components/patterns/EntityRow.svelte';
	import { resourceStatus } from '$lib/components/ui/status';
	import DevBar from '../DevBar.svelte';
	import HomeScreen from './HomeScreen.svelte';
	import ExperimentsPanel from './ExperimentsPanel.svelte';
	import { exp } from './experiments.svelte';
	import CommandPalette from '$lib/components/patterns/CommandPalette.svelte';
	import { PALETTE_ITEMS, paletteActions } from '../palette-fixtures';
	import { toasts, toastLook } from '$lib/stores/toast';
	import AppFrame from '$lib/components/patterns/AppFrame.svelte';
	import Sidebar from '$lib/components/patterns/Sidebar.svelte';
	import SectionTitle from '$lib/components/ui/SectionTitle.svelte';
	import Sparkline from '$lib/components/ui/Sparkline.svelte';
	import MetaList from '$lib/components/ui/MetaList.svelte';
	import ProjectSpotlight from '$lib/components/patterns/ProjectSpotlight.svelte';
	import Shelf from '$lib/components/patterns/Shelf.svelte';
	import { SPOTLIGHT, TEMPLATE_SHELVES } from '../home-fixtures';
	import ProjectBackdrop from '$lib/components/patterns/ProjectBackdrop.svelte';
	import { PROJECTS, BUILDS, SIDEBAR, BUILD_FEED } from '../fixtures';
	import RecentBuilds from '$lib/components/patterns/RecentBuilds.svelte';
	import NeedsAttention from '$lib/components/patterns/NeedsAttention.svelte';

	let screen = $state('home');
	let tab = $state<'overview' | 'logs' | 'metrics' | 'env' | 'settings'>('overview');
	let range = $state('day');
	let appName = $state('hackclub-site');
	let branch = $state('main');
	let autoDeploy = $state(true);
	let previews = $state(false);
	let protectPreviews = $state(true);

	const spark = [12, 18, 14, 22, 30, 26, 34, 28, 40, 36, 44, 38, 46, 52, 48, 56];
	let paletteOpen = $state(false);
	$effect(() => {
		toastLook.set(exp.toastShape as 'tab' | 'capsule' | 'light');
		return () => toastLook.set('capsule');
	});
	const SIDE_KEY = 'orchard-dev-sidebar-collapsed';
	let sideCollapsed = $state(
		typeof localStorage !== 'undefined' && localStorage.getItem(SIDE_KEY) === '1'
	);
	$effect(() => {
		localStorage.setItem(SIDE_KEY, sideCollapsed ? '1' : '0');
	});
	let sideHost = $state<HTMLElement>();
	const paletteOrigin = () =>
		sideHost?.querySelector('input[type="search"]')?.closest('label') ?? null;
	const actions = paletteActions((text) => () => toasts.add({ color: 'info', title: text }));

	const sections = $derived(SIDEBAR.sections(screen === 'settings' ? 'settings' : 'apps'));
</script>

<div class="switcher">
	<SegmentedControl
		label="Screen"
		bind:value={screen}
		options={[
			{ value: 'home', label: 'Org home' },
			{ value: 'project', label: 'Project' },
			{ value: 'new', label: 'New' },
			{ value: 'deployment', label: 'Deployment' },
			{ value: 'settings', label: 'Settings' }
		]}
	/>
</div>

<AppFrame collapsed={sideCollapsed}>
	{#snippet sidebar()}
		<div class="side-host" bind:this={sideHost}>
			<Sidebar
				org={SIDEBAR.org}
				user={SIDEBAR.user}
				{sections}
				liquid={exp.liquidNav === 'on'}
				bind:collapsed={sideCollapsed}
				onSearch={() => (paletteOpen = true)}
			/>
		</div>
	{/snippet}
	{#snippet backdrop()}
		{#if screen === 'project'}<ProjectBackdrop name="terra" image={PROJECTS[1].background} />{/if}
	{/snippet}
	{#if screen === 'home'}
		<HomeScreen />
	{:else if screen === 'project'}
		<Page title="terra" width="wide">
			{#snippet hero()}
				<div class="spotlight-wrap">
					<ProjectSpotlight
						items={[SPOTLIGHT[0]]}
						variant="spotlight"
						primary={{ label: 'New app', icon: Plus }}
					/>
				</div>
			{/snippet}
			{#snippet aside()}
				<div class="flex flex-col gap-4">
					<NeedsAttention items={SIDEBAR.failing} />
					<RecentBuilds builds={BUILD_FEED} />
				</div>
			{/snippet}
			<List label="Resources">
				{#each PROJECTS[0].entities.concat(PROJECTS[1].entities) as e (e.name)}
					<EntityRow {...e} href="#" />
				{/each}
			</List>
		</Page>
	{:else if screen === 'new'}
		<Page title="New project" width="wide">
			{#snippet actions()}
				<Button icon={GitBranch}>Import a repository</Button>
				<Button>Deploy an image</Button>
			{/snippet}
			<div class="shelves">
				{#each TEMPLATE_SHELVES as shelf (shelf.title)}
					<Shelf title={shelf.title} items={shelf.items} seeAllHref="#" />
				{/each}
			</div>
		</Page>
	{:else if screen === 'deployment'}
		<Page title="worker" width="wide">
			{#snippet eyebrow()}arcade-leaderboard{/snippet}
			{#snippet actions()}
				<Button iconRight={ExternalLink}>Visit</Button>
				<Button variant="primary" icon={RotateCw}>Redeploy</Button>
				<Menu>
					{#snippet trigger(props)}<Button {...props} icon={Ellipsis} label="More" />{/snippet}
					<MenuItem>Restart</MenuItem>
					<MenuItem>Roll back</MenuItem>
					<MenuItem danger>Delete deployment</MenuItem>
				</Menu>
			{/snippet}

			<div class="flex flex-col gap-4">
				<MetaList
					items={[
						{ icon: Globe, label: 'worker-arcade-leaderboard.orchard.my', href: '#' },
						{ icon: GitBranch, label: 'main' },
						{ icon: GitCommitHorizontal, label: '9c41e0b', mono: true },
						{ label: 'Deployed 12m ago' }
					]}
				>
					{#snippet leading()}<StatusBadge meta={resourceStatus('crashing')} />{/snippet}
				</MetaList>
				<Tabs
					bind:value={tab}
					tabs={[
						{ id: 'overview', label: 'Overview' },
						{ id: 'logs', label: 'Logs' },
						{ id: 'metrics', label: 'Metrics' },
						{ id: 'env', label: 'Environment' },
						{ id: 'settings', label: 'Settings' }
					]}
				/>
			</div>

			<Alert tone="error" title="worker keeps running out of memory">
				It was killed 4 times in the last hour at 512 MB. Raise the limit or reduce memory use.
				{#snippet actions()}<Button size="sm">Raise to 1 GB</Button>{/snippet}
			</Alert>

			<SectionTitle title="Usage" size="md">
				{#snippet actions()}
					<SegmentedControl
						label="Range"
						size="sm"
						bind:value={range}
						options={[
							{ value: 'hour', label: '1h' },
							{ value: 'day', label: '24h' },
							{ value: 'week', label: '7d' }
						]}
					/>
				{/snippet}
			</SectionTitle>
			<div class="grid grid-cols-4 gap-3">
				<Card><Metric label="CPU" value="0.18" unit="cores" detail="of 0.5" /></Card>
				<Card
					><Metric label="Memory" value="508" unit="MB" detail="99% of 512 MB" tone="error" /></Card
				>
				<Card>
					<Metric label="Requests" value="3.1k" detail="last 24h">
						{#snippet chart()}<Sparkline values={spark} label="Requests over 24 hours" />{/snippet}
					</Metric>
				</Card>
				<Card><Metric label="Replicas" value="0/1" detail="restarting" tone="warning" /></Card>
			</div>

			<div class="grid grid-cols-2 gap-6">
				<Panel title="Latest build" flush>
					{#snippet actions()}<Button size="sm" variant="ghost">All builds</Button>{/snippet}
					<List inset={false}>
						{#each BUILDS.slice(0, 3) as b (b.id)}
							<ListRow title={b.commit} href="#">
								{#snippet leading()}<StatusDot meta={b.status} />{/snippet}
								{#snippet subtitle()}{b.name} · 41s{/snippet}
								{#snippet trailing()}<RelativeTime date={b.at} />{/snippet}
							</ListRow>
						{/each}
					</List>
				</Panel>
				<Panel title="Domains" flush>
					{#snippet actions()}<Button size="sm" variant="ghost" icon={Plus}>Add</Button>{/snippet}
					<List inset={false}>
						<ListRow title="worker-arcade-leaderboard.orchard.my">
							{#snippet leading()}<Globe size={16} class="text-muted" />{/snippet}
							{#snippet subtitle()}Orchard domain · TLS{/snippet}
							{#snippet actions()}<CopyButton
									value="worker-arcade-leaderboard.orchard.my"
								/>{/snippet}
						</ListRow>
						<ListRow title="leaderboard.hackclub.com">
							{#snippet leading()}<Lock size={16} class="text-muted" />{/snippet}
							{#snippet titleSuffix()}<Badge tone="warning">DNS pending</Badge>{/snippet}
							{#snippet subtitle()}CNAME to edge.orchard.my{/snippet}
						</ListRow>
					</List>
				</Panel>
			</div>
		</Page>
	{:else}
		<Page title="Settings" description="hackclub-site / web" width="narrow">
			<Panel title="General">
				<div class="flex flex-col gap-4">
					<Field label="Name" hint="Used in the URL and the CLI." for="s-name">
						<Input id="s-name" bind:value={appName} />
					</Field>
					<Field label="Production branch" for="s-branch">
						<Dropdown
							id="s-branch"
							bind:value={branch}
							options={[
								{ value: 'main', label: 'main' },
								{ value: 'production', label: 'production' }
							]}
						/>
					</Field>
				</div>
				{#snippet footer()}<Button variant="primary" size="sm">Save</Button>{/snippet}
			</Panel>

			<Panel title="Git">
				<div class="flex flex-col gap-4">
					<ToggleRow
						label="Deploy on push"
						hint="Every push to main builds and ships."
						bind:checked={autoDeploy}
					/>
					<ToggleRow
						label="Preview deployments"
						hint="Each pull request gets its own URL."
						bind:checked={previews}
					/>
					<ToggleRow
						label="Protect previews"
						hint="Only org members can open preview URLs."
						bind:checked={protectPreviews}
						disabled={!previews}
					/>
				</div>
			</Panel>

			<Panel
				title="Danger zone"
				description="Deleting web stops every replica and frees its domains."
			>
				{#snippet footer()}<Button variant="danger" size="sm">Delete web</Button>{/snippet}
			</Panel>
		</Page>
	{/if}
</AppFrame>

<CommandPalette bind:open={paletteOpen} origin={paletteOrigin} items={PALETTE_ITEMS} {actions} />

<DevBar />
{#if screen === 'home'}<ExperimentsPanel />{/if}

<style>
	.side-host {
		height: 100%;
	}
	.spotlight-wrap {
		max-width: calc(var(--page-wide) + 4rem);
		margin: 0 auto;
		padding: 2rem 2rem 1.5rem;
	}
	.shelves {
		display: flex;
		flex-direction: column;
		gap: 2.5rem;
	}
	.switcher {
		display: flex;
		gap: 0.5rem;
		position: fixed;
		bottom: 1.375rem;
		left: 1rem;
		z-index: var(--z-nav);
	}
</style>
