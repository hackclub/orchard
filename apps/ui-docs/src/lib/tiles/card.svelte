<script lang="ts">
  import { Badge, Button, Card } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-sm">
  <Card size="sm" title="Domains">
    {#snippet actions()}<Badge tone="success">1 live</Badge>{/snippet}
    <p class="truncate text-body text-fg">shop.example.com</p>
    {#snippet footer()}<Button size="sm">Add domain</Button>{/snippet}
  </Card>
</div>
