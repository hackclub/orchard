<script lang="ts" module>
  export type View = 'filled' | 'loading' | 'empty' | 'error';
</script>

<script lang="ts">
  import { getContext } from 'svelte';
  import {
    Button,
    NavItem,
    SegmentedControl,
    Sheet,
    Sidebar,
    ToastViewport,
    type SheetProps
  } from '@orchardlabs/ui';

  let {
    page,
    uses,
    view = $bindable('filled'),
    collapsed = $bindable(false),
    children
  }: {
    page: string;
    uses: string;
    view?: View;
    collapsed?: boolean;
    children: SheetProps['children'];
  } = $props();

  const embedded = getContext<boolean | undefined>('embedded');
  let menuOpen = $state(false);

  const views = [
    { value: 'filled', label: 'Filled' },
    { value: 'loading', label: 'Loading' },
    { value: 'empty', label: 'Empty' },
    { value: 'error', label: 'Error' }
  ];
  const items = $derived(
    [
      { label: 'Apps', href: '/examples/dashboard' },
      { label: 'Databases', href: '/examples/databases' },
      { label: 'Settings', href: '/examples/settings' }
    ].map((item) => ({ ...item, active: item.label === page }))
  );
</script>

<svelte:head>
  {#if !embedded}<title>{page} example · Orchard UI</title>{/if}
</svelte:head>

<div class="flex flex-col gap-4">
  {#if !embedded}
    <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <p class="min-w-0 text-callout text-balance text-muted">
        Example data. Built from {uses}.
      </p>
      <SegmentedControl
        label="Screen state"
        options={views}
        value={view}
        onchange={(value) => (view = value as View)}
      />
    </div>
  {/if}

  <div class="@container min-w-0">
    <div
      class="flex bg-app {embedded ? 'min-h-166' : 'min-h-180 rounded-panel border border-edge'}"
    >
      <div class="hidden shrink-0 overflow-hidden rounded-l-panel @3xl:block">
        <Sidebar
          label="Example"
          org={{ name: 'Riverside Community Kitchen', plan: 'Team' }}
          user={{ handle: 'marlowe' }}
          sections={[{ tiles: true, items }]}
          bind:collapsed
        />
      </div>
      <div class="flex min-w-0 flex-1 flex-col">
        <div
          class="flex items-center justify-between gap-3 border-b border-edge px-4 py-2 @3xl:hidden"
        >
          <span class="min-w-0 text-callout font-medium">Riverside Community Kitchen</span>
          <Button variant="ghost" aria-haspopup="dialog" onclick={() => (menuOpen = true)}>
            Menu
          </Button>
        </div>
        <div class="flex min-w-0 flex-1 flex-col gap-6 p-4 @3xl:p-6">
          {@render children()}
        </div>
      </div>
    </div>
  </div>
</div>

<Sheet bind:open={menuOpen} title="Riverside Community Kitchen" side="left" size="sm">
  <nav aria-label="Example" class="flex flex-col gap-1">
    {#each items as item (item.href)}
      <NavItem {...item} onclick={() => (menuOpen = false)} />
    {/each}
  </nav>
</Sheet>

<ToastViewport />
