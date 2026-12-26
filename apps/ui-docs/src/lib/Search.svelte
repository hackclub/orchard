<script lang="ts">
  import { goto } from '$app/navigation';
  import { CommandPalette } from '@orchardlabs/ui';
  import { Moon, Palette, Sun } from 'lucide-svelte';
  import { componentGroups, examples } from './nav';
  import { PRESETS, theme } from './theme.svelte';

  let { open = $bindable(false) }: { open?: boolean } = $props();

  const row = (item: { href: string; title: string }) => ({ id: item.href, label: item.title });
  const groups = [
    ...componentGroups.map((group) => ({ label: group.title, items: group.items.map(row) })),
    ...(examples.length ? [{ label: 'Examples', items: examples.map(row) }] : []),
    {
      label: 'Pages',
      items: [
        { id: '/', label: 'Overview' },
        { id: '/tokens', label: 'Tokens' }
      ]
    }
  ];
  const actions = $derived([
    {
      id: 'scheme',
      label: theme.dark ? 'Switch to light theme' : 'Switch to dark theme',
      icon: theme.dark ? Sun : Moon,
      keywords: ['theme', 'dark', 'light'],
      run: () => theme.toggleScheme()
    },
    ...PRESETS.map((preset) => ({
      id: `accent-${preset.name}`,
      label: `${preset.name} accent`,
      icon: Palette,
      keywords: ['accent', 'colour', 'color'],
      run: () => theme.setHue(preset.hue)
    }))
  ]);
</script>

<CommandPalette
  bind:open
  {groups}
  {actions}
  limit={99}
  label="Search components"
  placeholder="Search components"
  oncommand={(href) => goto(href)}
/>
