<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    AppFrame,
    Avatar,
    CommandPalette,
    IconTile,
    MenuHeader,
    MenuItem,
    MenuSeparator,
    Sidebar,
    ToastViewport,
    TopBar
  } from '@orchardlabs/ui';
  import {
    Box,
    Database,
    Gauge,
    Layers,
    LogOut,
    Plus,
    Settings,
    Sprout,
    Timer,
    Users
  } from 'lucide-svelte';

  let {
    active,
    backdrop,
    children
  }: { active?: 'apps' | 'jobs' | 'usage'; backdrop?: Snippet; children: Snippet } = $props();

  let width = $state(0);
  let choice = $state<boolean>();
  const collapsed = $derived(choice ?? (width > 0 && width < 1100));
  let menuOpen = $state(false);
  let searchOpen = $state(false);

  const org = { name: 'YSWS', plan: 'Enterprise', avatar: '/screens/org.webp' };
  const user = { name: 'Alfie Doe', email: 'alfd@example.test', imageUrl: '/screens/alfd.webp' };

  const sections = $derived([
    {
      label: 'Platform',
      items: [
        {
          label: 'Your apps',
          href: '/screens/your-apps',
          icon: Sprout,
          active: active === 'apps'
        },
        { label: 'Jobs', href: '/screens/jobs', icon: Timer, active: active === 'jobs' },
        { label: 'Usage', href: '/screens/usage', icon: Gauge, active: active === 'usage' }
      ]
    }
  ]);

  const groups = [
    {
      label: 'Projects',
      items: [
        { id: '/screens/project', label: 'terra', icon: Layers },
        { id: '/screens/app', label: 'web', icon: Box },
        { id: '/screens/database', label: 'postgres', icon: Database },
        { id: '/screens/job', label: 'weekly-digest', icon: Timer }
      ]
    },
    {
      label: 'Go to',
      items: [
        { id: '/screens/new-app', label: 'New app', icon: Plus },
        { id: '/screens/members', label: 'Members', icon: Users },
        { id: '/screens/org-settings', label: 'Organization settings', icon: Settings }
      ]
    }
  ];

  function open(href: string) {
    searchOpen = false;
    location.assign(href);
  }
</script>

{#snippet face()}<Avatar {user} />{/snippet}

<div class="h-full" bind:clientWidth={width}>
  <AppFrame {collapsed} {backdrop} bind:open={menuOpen}>
    {#snippet sidebar()}
      <Sidebar
        label="Orchard"
        {org}
        user={{ handle: 'alfd' }}
        {sections}
        onSearch={() => {
          menuOpen = false;
          searchOpen = true;
        }}
        userAvatar={face}
        bind:collapsed={() => collapsed, (next) => (choice = next)}
      >
        {#snippet orgMenu()}
          <MenuHeader title={org.name} subtitle={org.plan}>
            {#snippet media()}<IconTile src={org.avatar} />{/snippet}
          </MenuHeader>
          <MenuItem icon={Settings} href="/screens/org-settings">Organization settings</MenuItem>
          <MenuItem icon={Users} href="/screens/members">Members</MenuItem>
        {/snippet}
        {#snippet userMenu()}
          <MenuHeader title={user.name} subtitle={user.email}>
            {#snippet media()}<Avatar {user} size={32} />{/snippet}
          </MenuHeader>
          <MenuItem icon={Settings} href="/screens/user-settings">Account settings</MenuItem>
          <MenuSeparator />
          <MenuItem icon={LogOut} danger href="/screens/sign-in">Sign out</MenuItem>
        {/snippet}
      </Sidebar>
    {/snippet}
    {#snippet topbar(scrolled)}
      <TopBar
        {org}
        {scrolled}
        onMenu={() => (menuOpen = true)}
        onSearch={() => (searchOpen = true)}
      />
    {/snippet}
    {@render children()}
  </AppFrame>
</div>

<CommandPalette
  bind:open={searchOpen}
  shortcut={null}
  label="Search Orchard"
  placeholder="terra"
  {groups}
  oncommand={open}
/>

<ToastViewport />
