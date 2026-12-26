<script lang="ts">
  import { Badge, Button, Card } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-sm">
  <Card title="Custom domains" description="Where this app answers.">
    {#snippet actions()}<Badge tone="success">2 live</Badge>{/snippet}
    <ul class="grid gap-1.5 text-body text-fg">
      <li>shop.example.com</li>
      <li>www.shop.example.com</li>
    </ul>
    {#snippet footer()}<Button size="sm">Add domain</Button>{/snippet}
  </Card>
</div>
