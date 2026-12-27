<script lang="ts">
  import { MenuItem, MenuSeparator, resourceStatus, ItemCard } from '@orchardlabs/ui';
  import { Box, ExternalLink, FileText, RotateCw } from 'lucide-svelte';
</script>

<div class="w-full max-w-sm">
  <ItemCard
    name="storefront"
    icon={Box}
    status={resourceStatus('running')}
    detail="shop.example.com"
    value="3 replicas"
    meta="4m ago"
    href="#storefront"
    actions={[
      { label: 'View logs', icon: FileText, href: '#logs' },
      { label: 'Redeploy', icon: RotateCw },
      { label: 'Visit site', icon: ExternalLink, href: '#visit' }
    ]}
  >
    {#snippet menu()}
      <MenuItem>Rename</MenuItem>
      <MenuSeparator />
      <MenuItem danger>Delete app</MenuItem>
    {/snippet}
  </ItemCard>
</div>
