<script lang="ts">
  import { Card, MenuItem, MenuSeparator, HoverActions } from '@orchardlabs/ui';
  import { ExternalLink, FileText, Pencil, RotateCw, Trash2 } from 'lucide-svelte';

  const actions = [
    { label: 'View logs', icon: FileText },
    { label: 'Redeploy', icon: RotateCw },
    { label: 'Visit site', icon: ExternalLink, href: '#visit' }
  ];
</script>

{#snippet menu()}
  <MenuItem icon={Pencil}>Rename</MenuItem>
  <MenuSeparator />
  <MenuItem icon={Trash2} danger>Delete app</MenuItem>
{/snippet}

<div class="grid w-full max-w-xs gap-3">
  <div class="relative">
    <Card>
      <p class="text-headline text-fg">storefront</p>
      <p class="mt-1 text-callout text-muted">Deployed 4 minutes ago</p>
    </Card>
    <HoverActions {actions} {menu} label="Actions for storefront" pinned />
  </div>
  <div class="relative">
    <Card>
      <p class="text-headline text-fg">checkout-api</p>
      <p class="mt-1 text-callout text-muted">Deployed yesterday</p>
    </Card>
    <HoverActions {actions} {menu} label="Actions for checkout-api" />
  </div>
</div>
