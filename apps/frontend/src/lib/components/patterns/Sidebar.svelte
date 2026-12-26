<script lang="ts">
	import type { Snippet } from 'svelte';
	import { on } from 'svelte/events';
	import { NavItem, Sidebar, StatusDot } from '@orchardlabs/ui';
	import AppIcon from '$lib/components/ui/AppIcon.svelte';
	import type { SidebarItem, SidebarSection } from './sidebar';

	let {
		org,
		user,
		sections = [],
		onSearch = undefined,
		liquid = false,
		collapsed = $bindable(false),
		onToggle = undefined,
		orgMenu = undefined,
		userMenu = undefined,
		userAvatar = undefined,
		userBadge = 0,
		children = undefined
	}: {
		org: { name: string; plan?: string; avatar?: string | null };
		user: { handle: string; avatar?: string | null };
		sections?: SidebarSection[];
		onSearch?: () => void;
		liquid?: boolean;
		collapsed?: boolean;
		onToggle?: () => void;
		orgMenu?: Snippet;
		userMenu?: Snippet;
		userAvatar?: Snippet;
		userBadge?: number;
		children?: Snippet;
	} = $props();

	const uid = $props.id();
	const hasTiles = $derived(sections.some((section) => section.tiles));

	function toggle() {
		if (onToggle) onToggle();
		else collapsed = !collapsed;
	}

	function reachable(menu: HTMLElement) {
		const flyout = menu.closest<HTMLElement>('[popover]');
		if (!flyout) return;
		return on(flyout, 'toggle', () => {
			for (const item of menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')) {
				item.tabIndex = 0;
			}
		});
	}

	const tipOf = (item: SidebarItem) =>
		collapsed
			? [item.label, item.count, item.status?.label].filter((part) => part !== undefined).join(', ')
			: undefined;
</script>

<svelte:window
	onkeydown={(e) => {
		if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.code === 'Backslash') {
			e.preventDefault();
			toggle();
		}
	}}
/>

{#snippet withAppIcons()}
	{#each sections as section, s (s)}
		{#if section.label}
			<p class="heading" class:heading--rail={collapsed} id="{uid}-{s}">
				<span>{section.label}</span>
			</p>
		{/if}
		<ul class="items" aria-labelledby={section.label ? `${uid}-${s}` : undefined}>
			{#each section.items as item, i (`${item.href}-${i}`)}
				<li>
					{#if section.tiles}
						<NavItem
							href={item.href}
							label={item.label}
							active={item.active}
							count={item.count}
							tooltip={tipOf(item)}
							{collapsed}
						>
							{#snippet leading()}
								<span class="app">
									<AppIcon name={item.label} size="sm" />
									{#if item.status}
										<span class="state"><StatusDot meta={item.status} size={7} /></span>
									{/if}
								</span>
							{/snippet}
						</NavItem>
					{:else}
						<NavItem
							href={item.href}
							label={item.label}
							icon={item.icon}
							active={item.active}
							count={item.count}
							tooltip={tipOf(item)}
							{collapsed}
						/>
					{/if}
				</li>
			{/each}
		</ul>
	{/each}
{/snippet}

{#snippet orgItems()}
	<div role="menu" aria-label={org.name} {@attach reachable}>{@render orgMenu?.()}</div>
{/snippet}

{#snippet userItems()}
	<div role="menu" aria-label="@{user.handle}" {@attach reachable}>{@render userMenu?.()}</div>
{/snippet}

<Sidebar
	{org}
	{user}
	{sections}
	{onSearch}
	{liquid}
	bind:collapsed
	{onToggle}
	orgMenu={orgMenu ? orgItems : undefined}
	userMenu={userMenu ? userItems : undefined}
	{userAvatar}
	{userBadge}
	children={children ?? (hasTiles && !liquid ? withAppIcons : undefined)}
/>

<style>
	[role='menu'] {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		border-radius: var(--float-item-r);
	}
	.heading {
		position: relative;
		flex-shrink: 0;
		height: 2.5rem;
		margin: 0;
		padding: 1.125rem 0.5rem 0.375rem;
		color: var(--text-muted);
		font-size: var(--text-caption);
		font-weight: var(--weight-medium);
		line-height: 1rem;
	}
	.heading--rail span {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.heading--rail::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 0.5rem;
		width: calc(var(--nav-row-h, 2.25rem) - 1rem);
		height: 1px;
		background: var(--border-strong);
	}
	.items {
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		gap: 0.125rem;
		margin: 0 0 0 -0.375rem;
		padding: 0 0 0 0.375rem;
		background: linear-gradient(var(--border-strong), var(--border-strong)) 0 0.5rem / 1px
			calc(100% - 1rem) no-repeat;
		list-style: none;
	}
	li {
		position: relative;
	}
	li:has(:global([aria-current]))::before {
		content: '';
		position: absolute;
		top: 0.5rem;
		bottom: 0.5rem;
		left: calc(-0.375rem - 1px);
		width: 3px;
		border-radius: var(--radius-pill);
		background: var(--accent);
	}
	.app {
		position: relative;
		display: grid;
		place-items: center;
	}
	.state {
		position: absolute;
		right: -0.1875rem;
		bottom: -0.1875rem;
		display: flex;
		padding: 2px;
		border-radius: 50%;
		background: var(--bg-sunken);
	}
</style>
