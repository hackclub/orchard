<script lang="ts">
  import { List, ListRow } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const DOMAINS = [
    { name: 'shop.example.com', use: 'Production', checked: '2m ago' },
    { name: 'preview.shop.example.com', use: 'Preview', checked: '1h ago' },
    { name: 'old-shop.example.com', use: 'Redirects to shop.example.com', checked: '3d ago' }
  ];
  const domains = $derived(DOMAINS.filter((_, i) => turn % 2 === 0 || i !== 1));
</script>

<div class="w-full max-w-md">
  <List label="Domains">
    {#each domains as domain (domain.name)}
      <ListRow
        title={domain.name}
        subtitle={domain.use}
        trailing={domain.checked}
        href="#{domain.name}"
      />
    {/each}
  </List>
</div>
