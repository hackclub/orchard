<script lang="ts">
  import { MenuItem, resourceStatus, ItemRow, List } from '@orchardlabs/ui';
  import { Box, Database, Timer } from 'lucide-svelte';

  const items = [
    {
      name: 'storefront',
      icon: Box,
      status: resourceStatus('running'),
      address: 'shop.example.com',
      detail: 'main',
      meta: '4m ago'
    },
    {
      name: 'orders-primary',
      icon: Database,
      status: resourceStatus('running'),
      detail: 'Postgres 17',
      meta: '1h ago'
    },
    {
      name: 'cron-sync',
      icon: Timer,
      status: resourceStatus('failed'),
      detail: 'Every day at 02:00',
      meta: '9h ago'
    }
  ];
</script>

<div class="w-full max-w-lg">
  <List label="Resources">
    {#each items as item (item.name)}
      <ItemRow {...item} href="#{item.name}">
        {#snippet menu()}
          <MenuItem>Rename</MenuItem>
          <MenuItem danger>Delete</MenuItem>
        {/snippet}
      </ItemRow>
    {/each}
  </List>
</div>
